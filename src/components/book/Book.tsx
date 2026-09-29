"use client";

/**
 * ============================================================================
 *  BOOK — the page-turning engine
 * ============================================================================
 *
 *  The whole site is this one component: no vertical scroll, only pages.
 *  Desktop (wide and landscape) shows a two-page spread; anything else shows
 *  one page filling the screen exactly (100dvh × 100vw).
 *
 *  SOFT PAPER, NOT CARDBOARD
 *  ---------------------------------------------------------------------------
 *  A page is not rotated as a rigid board. It is FOLDED, the way paper
 *  behaves when you lift its corner: the corner C travels to a point P, and
 *  the fold line is the perpendicular bisector of C→P. Everything follows
 *  from that one line —
 *
 *    front   the page you are leaving, CLIPPED to the part of the sheet on
 *            the spine side of the fold (clip-path polygon);
 *    back    the page you are reaching, drawn as the lifted flap: the
 *            sheet's far side REFLECTED across the fold (one affine matrix),
 *            clipped to the flap;
 *    curl    a gradient on the flap, dark at the crease and catching light
 *            just beyond it — that is what reads as the paper bending;
 *    shadow  a soft gradient thrown by the flap onto the page it uncovers.
 *
 *  P moves along an arc — the corner rises as it crosses and settles as it
 *  lands — or follows the reader's finger exactly while dragging, released
 *  into a spring that carries the flick's velocity. It is the technique the
 *  soft-page book libraries use, written here so every page stays a live
 *  React element (links, reels, the WebGL frontispiece keep working and are
 *  never re-mounted). Per frame it writes one transform and one clip-path
 *  to two elements: no layout, no React render.
 *
 *  CLOSING THE BOOK
 *  ---------------------------------------------------------------------------
 *  Turning past the colophon closes the book the way a real one closes at
 *  its end: the last leaf and the back board beneath it are one block, so
 *  they lift TOGETHER at the fore-edge (the right), hinge on the spine and
 *  fall over onto the pages on the left — the one RIGID motion in the book,
 *  because boards do not bend. Past the vertical the leaf's face hides and
 *  the outside of the back board takes over. On a phone, whose single page
 *  has its spine at the screen's left edge, the book slides right and draws
 *  back as it closes so the board lands in view. The desk jolts, and
 *  EndScene takes over: the book lying back-board up beside a portal.
 *
 *  INPUT — all of it ends in the same turn:
 *    wheel / trackpad   one turn per gesture (inertia ignored)
 *    drag / swipe       the fold follows the finger
 *    tap                on the outer fifth of a page (not on a link or image)
 *    keys               ← → PageUp PageDown Space Home End
 *
 *  DOM: every page is rendered (crawlers and find-in-page see the book).
 *  Off-screen pages are display:none; the pages one turn away are
 *  visibility:hidden so their images are decoded before a turn reveals them.
 * ============================================================================
 */

import * as React from "react";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  animate,
  frame,
  motion,
  useAnimationControls,
  useMotionValue,
  useReducedMotion,
} from "motion/react";

import dynamic from "next/dynamic";

import Bookmark from "@/components/book/Bookmark";
import ChapterCorners from "@/components/book/ChapterCorners";
import { registerDarkOverlay, registerLightOverlay, setDeskPaused, setLampLevel, useLampLevels } from "@/components/book/DeskScene";
import EndScene from "@/components/book/EndScene";
import PageFrame, { toRoman, type PageSide } from "@/components/book/PageFrame";
import { PAGES, type BookTarget, type PageCtx } from "@/components/book/pages";
import Rune from "@/components/mystic/Rune";
import { CHAPTER_RUNES } from "@/config/bookContent";
import { NAV_LINKS, type ChapterId } from "@/config/navigation";
import { useDict, useLang, useLangReady } from "@/i18n/language";
import { fmt, localDigits } from "@/i18n/types";

/* The real desk under the book: WebGL, client-only. Until it loads (or if
   WebGL is unavailable) the CSS .desk-wood photograph shows instead. */
const DeskScene = dynamic(() => import("@/components/book/DeskScene"), { ssr: false });

/** No WebGL, or the GPU gives up: drop the desk canvas and keep the book.
    The CSS .desk-wood photograph underneath is the fallback. */
class DeskBoundary extends React.Component<{ children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: Error) {
    console.warn("[Book] desk scene unavailable, using the flat desk:", error.message);
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

/* ---------------------------------------------------------------------------
 * CONSTANTS
 * ------------------------------------------------------------------------ */

const N = PAGES.length;

/** Two-page spread only where two readable pages actually fit side by side. */
const SPREAD_QUERY = "(min-width: 900px) and (min-aspect-ratio: 1/1)";

const WHEEL_STEP = 60;
const WHEEL_QUIET_MS = 220;

const DRAG_SLOP = 10;
const FLICK_PX_PER_MS = 0.45;

/** How high the corner rises mid-turn, as a share of page height. */
const LIFT = 0.22;
const TURN_SECONDS = 1.05;
const TURN_EASE = [0.4, 0, 0.2, 1] as const;

/** Closing: lifted with a hand, then gravity — slow off the desk, fast down. */
const SLAM_SECONDS = 0.85;
const SLAM_EASE = [0.5, 0.05, 0.85, 0.5] as const;
/** The back board's overhang around the pages, carried by the lifting leaf
    (an outer shadow only paints outside the leaf, never over it). */
const RIM = "0.9rem";
const LEATHER = "#2e140b";
const SPREAD_RIM = [`${RIM} 0 0 ${LEATHER}`, `0 ${RIM} 0 ${LEATHER}`, `0 -${RIM} 0 ${LEATHER}`, `${RIM} ${RIM} 0 ${LEATHER}`, `${RIM} -${RIM} 0 ${LEATHER}`].join(", ");
const SINGLE_RIM = "0 0 0 3px #1c0c06";

/** First page (0-based) of every jump target. */
const ANCHORS = PAGES.reduce(
  (acc, page, i) => {
    if (page.anchor) acc[page.anchor] = i;
    return acc;
  },
  { cover: 0 } as Record<BookTarget, number>,
);

/** The chapter a page belongs to — null for front and back matter. */
function chapterOf(page: number): ChapterId | null {
  if (page >= (ANCHORS.contact ?? N)) return null;
  let found: ChapterId | null = null;
  for (const l of NAV_LINKS) {
    if (page >= (ANCHORS[l.chapter] ?? N)) found = l.chapter;
  }
  return found;
}

/* ---------------------------------------------------------------------------
 * LAYOUT MODE
 * ------------------------------------------------------------------------ */

function subscribeSpread(onChange: () => void) {
  const mq = window.matchMedia(SPREAD_QUERY);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

function useSpread() {
  return useSyncExternalStore(
    subscribeSpread,
    () => window.matchMedia(SPREAD_QUERY).matches,
    () => false,
  );
}

/* ---------------------------------------------------------------------------
 * THE FOLD — pure geometry, in the turning page's own pixel coordinates
 * (origin at its top-left, the spine along x = 0)
 * ------------------------------------------------------------------------ */

type Pt = [number, number];

/** Keep the paper from tearing: a corner cannot travel further from the
    spine than the page is wide, nor further from the far spine corner than
    the page's diagonal. */
function constrain(p: Pt, W: number, H: number, cy: number): Pt {
  let [x, y] = p;
  const near: Pt = [0, cy];
  let dx = x - near[0];
  let dy = y - near[1];
  let d = Math.hypot(dx, dy);
  if (d > W) {
    x = near[0] + (dx * W) / d;
    y = near[1] + (dy * W) / d;
  }
  const far: Pt = [0, H - cy];
  const diag = Math.hypot(W, H);
  dx = x - far[0];
  dy = y - far[1];
  d = Math.hypot(dx, dy);
  if (d > diag) {
    x = far[0] + (dx * diag) / d;
    y = far[1] + (dy * diag) / d;
  }
  return [x, y];
}

/** A gradient strip laid along a line: its left edge on the line through q,
    extending in direction m. For a strip whose transform-origin is its
    top-left corner. */
function stripTransform(q: Pt, m: Pt, length: number) {
  const angle = Math.atan2(m[1], m[0]);
  return `translate(${q[0].toFixed(1)}px, ${q[1].toFixed(1)}px) rotate(${angle}rad) translate(0px, ${(-length / 2).toFixed(1)}px)`;
}

/*
 * TRANSFORMS ONLY — why the fold is built from rotated frames, not clip-path
 * ---------------------------------------------------------------------------
 * Changing a clip-path every frame makes the browser repaint the whole page
 * it clips — text, photographs and all — 60 times a second. On a phone that
 * is the difference between a turn that glides and one that stutters.
 *
 * So each page lives inside a CLIP FRAME (overflow: hidden) that holds a
 * LEAF (the page itself). To clip the page to the half-plane on the spine
 * side of the fold, the frame is made huge, rotated so one of its edges lies
 * exactly on the fold line, and the leaf inside is counter-rotated so the
 * page stays where it is. Every frame then changes nothing but transforms,
 * which the compositor applies to already-painted layers: no repaint.
 *
 * The flap needs the same half-plane (the reflection of the lifted corner
 * lands on the spine side of the fold), so it uses the same frame transform
 * with its reflection matrix appended to the leaf.
 */

interface FoldEls {
  /** The page being left: its clip frame and leaf. */
  frontClip: HTMLElement | null;
  frontLeaf: HTMLElement | null;
  /** The flap: the page being reached (spread) or the blank paper back. */
  backClip: HTMLElement | null;
  backLeaf: HTMLElement | null;
  curl: HTMLElement | null;
  shadow: HTMLElement | null;
}

const px2 = (v: number) => `${v.toFixed(2)}px`;

/** Size a clip frame to the huge square and point it along the fold. */
function setFrame(clip: HTMLElement, S: number, M: Pt, angle: number) {
  clip.style.width = px2(S);
  clip.style.height = px2(S);
  clip.style.transform = `translate(${px2(M[0])}, ${px2(M[1])}) rotate(${angle}rad) translate(0px, ${px2(-S / 2)})`;
}

/** The inverse of setFrame, so the leaf sits back in page coordinates. */
function leafBase(S: number, M: Pt, angle: number) {
  return `translate(0px, ${px2(S / 2)}) rotate(${-angle}rad) translate(${px2(-M[0])}, ${px2(-M[1])})`;
}

/** Draw one frame of the fold. */
function drawFold(els: FoldEls, W: number, H: number, cy: number, raw: Pt) {
  const { frontClip, frontLeaf, backClip, backLeaf, curl, shadow } = els;
  const C: Pt = [W, cy];
  const P = constrain(raw, W, H, cy);
  const dx = P[0] - C[0];
  const dy = P[1] - C[1];
  const len = Math.hypot(dx, dy);

  for (const leaf of [frontLeaf, backLeaf]) {
    if (leaf) {
      leaf.style.width = px2(W);
      leaf.style.height = px2(H);
    }
  }

  if (len < 0.5) {
    if (frontClip) clearFrame(frontClip);
    if (frontLeaf) frontLeaf.style.transform = "";
    if (backClip) backClip.style.transform = "scale(0)";
    if (shadow) shadow.style.opacity = "0";
    return;
  }

  const n: Pt = [dx / len, dy / len];
  const M: Pt = [(C[0] + P[0]) / 2, (C[1] + P[1]) / 2];
  /* The frame's +x axis points along n: the spine side of the fold. */
  const angle = Math.atan2(n[1], n[0]);
  const S = Math.hypot(W, H) * 4;
  const base = leafBase(S, M, angle);

  /* FRONT: the part of the sheet still lying flat. */
  if (frontClip && frontLeaf) {
    setFrame(frontClip, S, M, angle);
    frontLeaf.style.transform = base;
  }

  /* BACK: the flap. Reflection across the fold (I − 2nnᵀ) composed with the
     mirror that turns the sheet's far side the right way round — then the
     same half-plane frame as the front. */
  if (backClip && backLeaf) {
    const [nx, ny] = n;
    const a = -(1 - 2 * nx * nx);
    const b = 2 * nx * ny;
    const c = -2 * nx * ny;
    const d = 1 - 2 * ny * ny;
    const mn = 2 * (M[0] * nx + M[1] * ny);
    const e = W * (1 - 2 * nx * nx) + mn * nx;
    const f = -2 * W * nx * ny + mn * ny;
    setFrame(backClip, S, M, angle);
    backLeaf.style.transform = `${base} matrix(${a}, ${b}, ${c}, ${d}, ${e}, ${f})`;
  }

  /* How far through the turn — 0 lying flat, 1 fully over. */
  const progress = Math.min(Math.max(-dx / (2 * W), 0), 1);
  const bend = Math.sin(Math.PI * Math.min(progress * 1.15, 1));
  const diag = Math.hypot(W, H) * 2;

  /* CURL on the flap, in the back page's own coordinates: from the crease
     into the flap. */
  if (curl) {
    const width = Math.max(len * 0.55, 24);
    curl.style.width = px2(width);
    curl.style.height = px2(diag);
    curl.style.transform = stripTransform([W - M[0], M[1]], [n[0], -n[1]], diag);
    curl.style.opacity = String(0.35 + 0.65 * bend);
  }

  /* SHADOW the flap throws on the page it uncovers. */
  if (shadow) {
    const width = Math.max(len * 0.45, 20);
    shadow.style.width = px2(width);
    shadow.style.height = px2(diag);
    shadow.style.transform = stripTransform(M, [-n[0], -n[1]], diag);
    shadow.style.opacity = String(0.9 * bend);
  }
}

function clearFrame(clip: HTMLElement) {
  clip.style.width = "";
  clip.style.height = "";
  clip.style.transform = "";
}

/** Back to rest: frame the size of the page, leaf untransformed. */
function clearFold(section: HTMLElement | null) {
  if (!section) return;
  section.style.transform = "";
  section.style.transformOrigin = "";
  const clip = section.firstElementChild as HTMLElement | null;
  const leaf = clip?.firstElementChild as HTMLElement | null;
  if (clip) clearFrame(clip);
  if (leaf) {
    leaf.style.transform = "";
    leaf.style.width = "";
    leaf.style.height = "";
  }
}

/* ---------------------------------------------------------------------------
 * ROLES — where each page is right now
 * ------------------------------------------------------------------------ */

type Role = "left" | "right" | "front" | "back" | "single" | "under" | "preload" | "none";

interface Turn {
  a: number;
  b: number;
  forward: boolean;
  toPage: number;
  /** Turning the top corner rather than the bottom one. */
  top: boolean;
}

function assignRoles(spread: boolean, unit: number, turn: Turn | null): Map<number, Role> {
  const roles = new Map<number, Role>();
  const set = (i: number, role: Role) => {
    if (i >= 0 && i < N) roles.set(i, role);
  };
  if (spread) {
    if (turn) {
      set(2 * turn.a - 1, "left");
      set(2 * turn.b, "right");
      set(2 * turn.a, "front");
      set(2 * turn.b - 1, "back");
    } else {
      [2 * unit - 3, 2 * unit - 2, 2 * unit + 1, 2 * unit + 2].forEach((i) => set(i, "preload"));
      set(2 * unit - 1, "left");
      set(2 * unit, "right");
    }
  } else if (turn) {
    set(turn.b, "under");
    set(turn.a, "front");
  } else {
    set(unit - 1, "preload");
    set(unit + 1, "preload");
    set(unit, "single");
  }
  return roles;
}

/* ---------------------------------------------------------------------------
 * ONE PAGE ON THE STAGE
 * ------------------------------------------------------------------------ */

/* Memoised: when a turn begins, only the pages whose role changed render
   again — not all of them in the frame the animation starts. */
const PageSlot = React.memo(function PageSlot({
  index,
  role,
  spread,
  ctx,
  slotRef,
}: {
  index: number;
  role: Role;
  spread: boolean;
  ctx: PageCtx;
  slotRef: (el: HTMLElement | null) => void;
}) {
  const page = PAGES[index]!;
  const side: PageSide = spread ? (index % 2 === 0 ? "right" : "left") : "single";
  /* Front and back both sit in the right-hand slot: the back is reflected
     out of it by its matrix. */
  const onRight = role === "right" || role === "front" || role === "back";
  const shown = role !== "none" && role !== "preload";
  const z = role === "back" ? 25 : role === "front" ? 20 : 10;
  const turning = role === "front" || role === "back";

  /* Transforms are NEVER set here — the fold writes them imperatively on the
     clip frame and leaf, and React must not fight it for them. */
  const style: CSSProperties = {
    left: spread && onRight ? "50%" : 0,
    width: spread ? "50%" : "100%",
    display: role === "none" ? "none" : undefined,
    visibility: role === "preload" ? "hidden" : undefined,
    zIndex: z,
  };

  const n = index + 1;
  return (
    <section
      ref={slotRef}
      aria-label={fmt(ctx.t.ui.page, { n: localDigits(n, ctx.lang) })}
      aria-hidden={!shown}
      inert={!shown}
      className="absolute top-0 h-full"
      style={style}
    >
      {/* Clip frame > leaf — see "TRANSFORMS ONLY" above drawFold. */}
      <div data-clip className={`absolute top-0 left-0 h-full w-full origin-top-left overflow-hidden ${turning ? "will-change-transform" : ""}`}>
      <div data-leaf className={`absolute top-0 left-0 h-full w-full origin-top-left ${turning ? "will-change-transform" : ""}`}>
      <PageFrame
        side={side}
        folio={ctx.lang === "my" ? localDigits(n, "my") : toRoman(n)}
        pageLabel={fmt(ctx.t.ui.page, { n: localDigits(n, ctx.lang) })}
        head={page.head?.(ctx.t)}
        bleed={page.bleed}
        tone={page.tone}
      >
        {page.render({ ...ctx, active: role !== "none", shown })}
      </PageFrame>
      {/* The crease's curl — positioned by drawFold while this is the flap. */}
      <div
        aria-hidden="true"
        data-curl
        className="page-curl pointer-events-none absolute top-0 left-0 origin-top-left opacity-0"
      />
      </div>
      </div>
    </section>
  );
});

/** The lamps, for keyboards and screen readers: the same wicks the reader
    can turn on the desk. Its own component, so dragging a lamp re-renders
    these two sliders and not the whole book. */
function LampSliders() {
  const t = useDict();
  const lampLevels = useLampLevels();
  return (
    <fieldset className="sr-only">
      <legend>{t.ui.lamps}</legend>
      {([0, 1] as const).map((i) => (
        <label key={i}>
          {i === 0 ? t.ui.lampLeft : t.ui.lampRight}
          <input
            type="range"
            min={0}
            max={100}
            value={Math.round(lampLevels[i] * 100)}
            onChange={(e) => setLampLevel(i, Number(e.target.value) / 100)}
          />
        </label>
      ))}
    </fieldset>
  );
}

/* ---------------------------------------------------------------------------
 * THE BOOK
 * ------------------------------------------------------------------------ */

export default function Book({ start = "cover" }: { start?: BookTarget }) {
  const spread = useSpread();
  const reduceMotion = useReducedMotion() ?? false;
  const t = useDict();
  const lang = useLang();
  useLangReady();

  const [page, setPage] = useState(() => ANCHORS[start] ?? 0);
  const [turn, setTurn] = useState<Turn | null>(null);
  const [turned, setTurned] = useState(false);
  const [closing, setClosing] = useState(false);
  const [closed, setClosed] = useState(false);
  const busy = useRef(false);
  const stageRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const slots = useRef(new Map<number, HTMLElement>());
  const shadowRef = useRef<HTMLDivElement>(null);
  const paperBackRef = useRef<HTMLDivElement>(null);
  const paperCurlRef = useRef<HTMLDivElement>(null);
  const turnRef = useRef<Turn | null>(null);
  const deskControls = useAnimationControls();
  const lightRef = useRef<HTMLDivElement>(null);
  const darkRef = useRef<HTMLDivElement>(null);
  useEffect(() => registerLightOverlay(lightRef.current), []);
  useEffect(() => registerDarkOverlay(darkRef.current), []);

  const unitOf = useCallback((p: number) => (spread ? Math.floor((p + 1) / 2) : p), [spread]);
  const unit = unitOf(page);
  const lastUnit = unitOf(N - 1);

  /* The corner's position, in the turning page's coordinates. */
  const px = useMotionValue(0);
  const py = useMotionValue(0);
  /* The slam's angle. The colophon itself rides the board over, so the
     reader sees the last page swing shut, not a stand-in. */
  const slamRot = useMotionValue(0);

  /* ---------------- drawing ---------------- */

  const pageSize = useCallback(() => {
    const stage = stageRef.current;
    const W = stage ? stage.clientWidth / (spread ? 2 : 1) : 1;
    const H = stage ? stage.clientHeight : 1;
    return { W, H };
  }, [spread]);

  const draw = useCallback(() => {
    const tr = turnRef.current;
    if (!tr) return;
    const front = slots.current.get(spread ? 2 * tr.a : tr.a) ?? null;
    const back = spread ? (slots.current.get(2 * tr.b - 1) ?? null) : paperBackRef.current;
    const frontClip = (front?.firstElementChild as HTMLElement | null) ?? null;
    const backClip = (back?.firstElementChild as HTMLElement | null) ?? null;
    const backLeaf = (backClip?.firstElementChild as HTMLElement | null) ?? null;
    const curl = spread ? (backLeaf?.querySelector<HTMLElement>("[data-curl]") ?? null) : paperCurlRef.current;
    const { W, H } = pageSize();
    drawFold(
      {
        frontClip,
        frontLeaf: (frontClip?.firstElementChild as HTMLElement | null) ?? null,
        backClip,
        backLeaf,
        curl,
        shadow: shadowRef.current,
      },
      W,
      H,
      tr.top ? 0 : H,
      [px.get(), py.get()],
    );
  }, [pageSize, px, py, spread]);

  /* Redraw whenever the corner moves — batched into Motion's render step,
     so it lands in the same frame the values changed. */
  useEffect(() => {
    const schedule = () => frame.render(draw);
    const offX = px.on("change", schedule);
    const offY = py.on("change", schedule);
    return () => {
      offX();
      offY();
    };
  }, [draw, px, py]);

  /* A turn's first frame is drawn BEFORE paint, so the incoming flap never
     flashes unfolded; and when it ends, every inline fold style is cleared
     before the settled roles paint. */
  useLayoutEffect(() => {
    turnRef.current = turn;
    /* The WebGL desk holds still while a page turns: the GPU belongs to the
       paper for that second. Nobody sees a flame pause for one turn. */
    setDeskPaused(Boolean(turn));
    if (turn) {
      draw();
      return;
    }
    slots.current.forEach((el) => {
      clearFold(el);
      const curl = el.querySelector<HTMLElement>("[data-curl]");
      if (curl) curl.style.opacity = "0";
    });
    clearFold(paperBackRef.current);
    if (shadowRef.current) shadowRef.current.style.opacity = "0";
  }, [turn, draw]);

  /* ---------------- turning ---------------- */

  const begin = useCallback(
    (toPage: number, top = false): Turn | null => {
      if (busy.current) return null;
      const target = Math.min(Math.max(toPage, 0), N - 1);
      const to = unitOf(target);
      if (to === unit) {
        setPage(target);
        return null;
      }
      if (reduceMotion) {
        setPage(target);
        setTurned(true);
        return null;
      }
      busy.current = true;
      const forward = to > unit;
      const next: Turn = { a: Math.min(unit, to), b: Math.max(unit, to), forward, toPage: target, top };
      const { W, H } = pageSize();
      /* The corner starts where the turn begins: at rest (forward), or
         already over on the far side (backward). */
      px.jump(forward ? W : -W);
      py.jump(top ? 0 : H);
      setTurn(next);
      return next;
    },
    [pageSize, px, py, reduceMotion, unit, unitOf],
  );

  const finish = useCallback((tr: Turn, complete: boolean) => {
    if (complete) {
      setPage(tr.toPage);
      setTurned(true);
    }
    setTurn(null);
    busy.current = false;
  }, []);

  /** A whole turn, as if by hand: the corner rises, crosses, and settles. */
  const play = useCallback(
    (tr: Turn) => {
      const { W, H } = pageSize();
      const cy = tr.top ? 0 : H;
      const lift = (tr.top ? 1 : -1) * LIFT * H;
      const [x0, x1] = tr.forward ? [W, -W] : [-W, W];
      void Promise.all([
        animate(px, [x0, x1], { duration: TURN_SECONDS, ease: TURN_EASE }),
        animate(py, [cy, cy + lift, cy], { duration: TURN_SECONDS, ease: "easeInOut" }),
      ]).then(() => finish(tr, true));
    },
    [finish, pageSize, px, py],
  );

  /** Release after a drag: complete or fall back, carrying the flick. */
  const release = useCallback(
    (tr: Turn, complete: boolean, vx: number, vy: number) => {
      const { W, H } = pageSize();
      const endX = complete === tr.forward ? -W : W;
      const spring = { type: "spring" as const, stiffness: 120, damping: 20, restDelta: 0.5 };
      void Promise.all([
        animate(px, endX, { ...spring, velocity: vx }),
        animate(py, tr.top ? 0 : H, { ...spring, velocity: vy }),
      ]).then(() => finish(tr, complete));
    },
    [finish, pageSize, px, py],
  );

  const goToPage = useCallback(
    (p: number) => {
      const tr = begin(p);
      if (tr) play(tr);
    },
    [begin, play],
  );

  /* ---------------- closing the book ---------------- */

  const onSlammed = useCallback(async () => {
    /* The thud: the board lands on the left, the desk jolts and settles. */
    await deskControls.start({
      x: [0, -6, 4, -2, 1, 0],
      y: [0, 5, -3, 1.5, 0, 0],
      transition: { duration: 0.42, ease: "easeOut" },
    });
    setClosing(false);
    setClosed(true);
    busy.current = false;
  }, [deskControls]);

  const slam = useCallback(() => {
    if (busy.current || closed) return;
    if (reduceMotion) {
      setClosed(true);
      return;
    }
    busy.current = true;
    setClosing(true);
    /* The last page is on the right (a spread's recto, or a phone's lone
       page): hinge on its spine edge, the left. rotateY runs 0 → −180, so
       the fore-edge rises toward the reader and comes down on the left. */
    const lastPage = slots.current.get(N - 1);
    if (lastPage) {
      lastPage.style.transformOrigin = "left center";
      lastPage.style.backfaceVisibility = "hidden";
      lastPage.style.boxShadow = spread ? SPREAD_RIM : SINGLE_RIM;
    }
    const off = slamRot.on("change", (r) => {
      if (lastPage) lastPage.style.transform = `rotateY(${r}deg)`;
    });
    slamRot.jump(0);
    const body = bodyRef.current;
    void Promise.all([
      animate(slamRot, -180, { duration: SLAM_SECONDS, ease: SLAM_EASE }),
      /* Phone: slide the spine toward the middle and draw back, so the
         board lands on screen. */
      !spread && body
        ? animate(body, { x: ["0%", "62%"], scale: [1, 0.62] }, { duration: SLAM_SECONDS, ease: "easeInOut" })
        : null,
    ]).then(() => {
      off();
      /* The leaf stays turned over through the thud and while the book is
         shut (reopen lays it flat again), or it would pop back on the right. */
      void onSlammed();
    });
  }, [closed, onSlammed, reduceMotion, slamRot, spread]);


  const reopen = useCallback((at: number) => {
    if (bodyRef.current) bodyRef.current.style.transform = "";
    const lastPage = slots.current.get(N - 1) ?? null;
    clearFold(lastPage);
    if (lastPage) {
      lastPage.style.backfaceVisibility = "";
      lastPage.style.boxShadow = "";
    }
    setClosed(false);
    setPage(at);
  }, []);

  /* ---------------- navigation ---------------- */

  const pageAtUnit = useCallback((u: number) => (spread ? Math.min(2 * u, N - 1) : u), [spread]);
  const next = useCallback(() => {
    if (closed) return;
    if (unit < lastUnit) goToPage(pageAtUnit(unit + 1));
    else slam();
  }, [closed, goToPage, lastUnit, pageAtUnit, slam, unit]);
  const prev = useCallback(() => {
    if (closed) {
      reopen(N - 1);
      return;
    }
    if (unit > 0) goToPage(pageAtUnit(unit - 1));
  }, [closed, goToPage, pageAtUnit, reopen, unit]);

  /* The pages' context changes only with the language: links inside a page
     reach the latest goToPage through a ref, so a turn does not re-render
     every page. */
  const goToRef = useRef(goToPage);
  useEffect(() => {
    goToRef.current = goToPage;
  }, [goToPage]);
  const ctx = useMemo<PageCtx>(
    () => ({
      goTo: (target) => goToRef.current(ANCHORS[target] ?? 0),
      pageOf: (target) => (ANCHORS[target] ?? 0) + 1,
      active: true,
      shown: true,
      t,
      lang,
    }),
    [lang, t],
  );

  /* ---------------- wheel & keys ---------------- */

  useEffect(() => {
    const introOpen = () =>
      document.documentElement.dataset.book !== "open" && Boolean(document.querySelector(".book-intro"));
    let acc = 0;
    let lastEvent = 0;
    let locked = false;

    const onWheel = (e: WheelEvent) => {
      /* A horizontal two-finger swipe would otherwise navigate the browser
         back. Nothing on the page scrolls, so nothing is lost. */
      e.preventDefault();
      if (introOpen()) return;
      const now = performance.now();
      const quiet = now - lastEvent > WHEEL_QUIET_MS;
      lastEvent = now;
      if (quiet) {
        acc = 0;
        locked = false;
      }
      /* One turn per gesture: trackpad inertia keeps firing long after the
         fingers lift, and must not turn three more pages. */
      if (locked || busy.current) return;
      acc += Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (Math.abs(acc) >= WHEEL_STEP) {
        if (acc > 0) next();
        else prev();
        acc = 0;
        locked = true;
      }
    };

    const onKey = (e: KeyboardEvent) => {
      if (introOpen() || e.defaultPrevented) return;
      const el = e.target as HTMLElement | null;
      if (el?.closest("input, textarea, select, [contenteditable]")) return;
      const key = e.key;
      if (key === "ArrowRight" || key === "PageDown" || (key === " " && !el?.closest("button, a, [role=button]"))) {
        e.preventDefault();
        next();
      } else if (key === "ArrowLeft" || key === "PageUp") {
        e.preventDefault();
        prev();
      } else if (key === "Home") {
        e.preventDefault();
        if (closed) reopen(0);
        else goToPage(0);
      } else if (key === "End") {
        e.preventDefault();
        if (!closed) goToPage(N - 1);
      }
    };

    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("keydown", onKey);
    };
  }, [closed, goToPage, next, prev, reopen]);

  /* ---------------- drag, swipe & tap ---------------- */

  const drag = useRef<{
    id: number;
    x: number;
    y: number;
    lastX: number;
    lastY: number;
    lastT: number;
    vx: number;
    vy: number;
    turn: Turn | null;
    moved: boolean;
  } | null>(null);
  /* When a drag ended — the click a mouse fires straight after it must not
     also count as a tap. A timestamp, not a flag: a touch swipe fires no
     click at all, and a flag would swallow the reader's next real tap. */
  const dragEndedAt = useRef(0);

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (busy.current || (e.pointerType === "mouse" && e.button !== 0)) return;
    const now = performance.now();
    drag.current = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      lastX: e.clientX,
      lastY: e.clientY,
      lastT: now,
      vx: 0,
      vy: 0,
      turn: null,
      moved: false,
    };
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    const now = performance.now();
    if (now > d.lastT) {
      d.vx = (e.clientX - d.lastX) / (now - d.lastT);
      d.vy = (e.clientY - d.lastY) / (now - d.lastT);
      d.lastX = e.clientX;
      d.lastY = e.clientY;
      d.lastT = now;
    }

    if (!d.moved) {
      if (Math.abs(dx) < DRAG_SLOP || Math.abs(dx) < Math.abs(dy)) return;
      d.moved = true;
      const forward = dx < 0;
      if (forward && unit >= lastUnit) {
        slam();
        return;
      }
      if (!forward && unit <= 0) return;
      /* Grab the corner nearest the finger: the top half turns the top one. */
      const rect = stageRef.current?.getBoundingClientRect();
      const top = rect ? d.y - rect.top < rect.height / 2 : false;
      d.turn = begin(pageAtUnit(unit + (forward ? 1 : -1)), top);
      if (d.turn) e.currentTarget.setPointerCapture(e.pointerId);
    }

    const tr = d.turn;
    if (!tr) return;
    const { W, H } = pageSize();
    /* The corner follows the finger from wherever the turn began. */
    px.set((tr.forward ? W : -W) + dx);
    py.set((tr.top ? 0 : H) + dy);
  };

  const endDrag = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    if (d.moved) dragEndedAt.current = performance.now();
    const tr = d.turn;
    if (!tr) return;
    const crossed = tr.forward ? px.get() < 0 : px.get() > 0;
    const flick = tr.forward ? d.vx < -FLICK_PX_PER_MS : d.vx > FLICK_PX_PER_MS;
    const cancelled = e.type === "pointercancel";
    release(tr, !cancelled && (crossed || flick), d.vx * 1000, d.vy * 1000);
  };

  /* A tap on the outer fifth of a page turns it — like a paper book's
     corner. Links, buttons, media and photographs keep their own clicks. */
  const onClickCapture = (e: React.MouseEvent<HTMLDivElement>) => {
    if (performance.now() - dragEndedAt.current < 250) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    const target = e.target as HTMLElement;
    if (target.closest("a, button, video, [data-no-turn]")) return;
    const stage = stageRef.current;
    if (!stage) return;
    const r = stage.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    if (x > 0.8) next();
    else if (x < 0.2) prev();
  };

  /* ---------------- render ---------------- */

  const roles = assignRoles(spread, unit, turn);
  const leftPage = turn ? 2 * turn.a - 1 : 2 * unit - 1;
  const rightPage = turn ? 2 * turn.b : 2 * unit;
  const chapter = closed ? null : chapterOf(page);
  /* The light on the paper lies flat on the stage: while the book closes it
     must not hang in the air where the lifted leaf used to be. */
  const overlayStyle: CSSProperties | undefined = closing ? (spread ? { right: "50%" } : { display: "none" }) : undefined;
  /* One ref callback per page for the life of the book: a fresh one each
     render would defeat PageSlot's memo. */
  const slotRefs = useMemo(
    () =>
      PAGES.map((_, i) => (el: HTMLElement | null) => {
        if (el) slots.current.set(i, el);
        else slots.current.delete(i);
      }),
    [],
  );

  return (
    <div id="main" lang={lang} className="book-root desk-wood fixed inset-0 h-dvh w-screen overflow-hidden">
      <DeskBoundary>
        <DeskScene
          mode={closed ? "closed" : "book"}
          chapter={chapter}
          onReadAgain={() => reopen(0)}
          onLastPage={() => reopen(N - 1)}
        />
      </DeskBoundary>
      <h1 className="sr-only">{t.intro.titleLines.join(" ")}</h1>

      {/* The layer the book sits in ignores the pointer, so taps in the desk
          margins reach the WebGL lamps beneath; the book itself takes them. */}
      <motion.div
        animate={deskControls}
        className={`pointer-events-none relative z-10 flex h-full w-full justify-center ${spread ? "items-center" : "items-start pt-3"}`}
      >
        <div
          ref={bodyRef}
          data-desk-caster="book"
          data-desk-hold={closing ? "true" : undefined}
          className={`book-body pointer-events-auto relative ${spread ? "book-board" : "book-board-single"} ${closing ? "is-closing" : ""}`}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onClickCapture={onClickCapture}
          style={{ touchAction: "pinch-zoom", visibility: closed ? "hidden" : undefined }}
        >
          {/* Closing: the front half of the leather stays on the desk; the
              back half has lifted away with the last leaf. */}
          {closing && spread ? (
            <div aria-hidden="true" className="book-board-half pointer-events-none absolute inset-y-0 left-0 w-1/2" />
          ) : null}
          {/* Phone: a sliver of the facing page, curving into the gutter. */}
          {!spread ? (
            <div aria-hidden="true" className="book-facing-sliver pointer-events-none absolute inset-y-0 left-0 w-[var(--sliver)]" />
          ) : null}
          <div
            ref={stageRef}
            className={`relative ${spread ? "book-stage-spread" : "book-stage-single"}`}
            /* On a phone the spine is the stage's left edge: look along it. */
            style={{ perspective: "2600px", perspectiveOrigin: spread ? undefined : "0% 50%" }}
          >
            {/* Phone, closing: the facing page the board comes down on,
                revealed as the book slides over. */}
            {closing && !spread ? (
              <div aria-hidden="true" className="book-page page-left absolute inset-y-0 right-full w-full" style={{ zIndex: 5 }}>
                <div className="page-gutter pointer-events-none absolute inset-y-0" />
              </div>
            ) : null}
            {spread && leftPage < 0 ? (
              <div aria-hidden="true" className="book-endpaper absolute inset-y-0 left-0 w-1/2" />
            ) : null}
            {spread && rightPage >= N ? (
              <div aria-hidden="true" className="book-endpaper absolute inset-y-0 right-0 w-1/2" />
            ) : null}

            {PAGES.map((p, i) => (
              <PageSlot
                key={p.key}
                index={i}
                role={roles.get(i) ?? "none"}
                spread={spread}
                ctx={ctx}
                slotRef={slotRefs[i]!}
              />
            ))}

            {/* The shadow the flap throws on the page it uncovers. Clipped to
                the turning page's footprint, beneath the front and the flap. */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-0 h-full overflow-hidden"
              style={{ left: spread ? "50%" : 0, width: spread ? "50%" : "100%", zIndex: 15 }}
            >
              <div ref={shadowRef} className="page-cast-shadow absolute top-0 left-0 origin-top-left opacity-0" />
            </div>

            {/* A phone page has no page behind it: its flap shows the blank
                back of the paper. */}
            {!spread ? (
              <div
                ref={paperBackRef}
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
                style={{ zIndex: 25, display: turn ? undefined : "none" }}
              >
                <div className="absolute top-0 left-0 h-full w-full origin-top-left overflow-hidden will-change-transform" style={{ transform: "scale(0)" }}>
                  <div className="book-paper-back absolute top-0 left-0 h-full w-full origin-top-left will-change-transform">
                    <div ref={paperCurlRef} className="page-curl absolute top-0 left-0 origin-top-left opacity-0" />
                  </div>
                </div>
              </div>
            ) : null}

            {/* The slam: the outside of the back board, hinged on the spine and
                turning with the last leaf. It faces away until the swing
                passes the vertical, then takes over from the leaf. Rigid —
                boards do not bend. */}
            {closing ? (
              <motion.div
                aria-hidden="true"
                className="absolute"
                style={{
                  left: spread ? "50%" : 0,
                  top: spread ? `-${RIM}` : 0,
                  bottom: spread ? `-${RIM}` : 0,
                  width: spread ? `calc(50% + ${RIM})` : "100%",
                  zIndex: 40,
                  transformOrigin: "left center",
                  transformStyle: "preserve-3d",
                  rotateY: slamRot,
                }}
              >
                {/* Mirrored by rotateY(180deg): its rounded corners are the
                    fore-edge, which lands on the far left. */}
                <div
                  className="book-leather absolute inset-0 rounded-l-md"
                  style={{ backfaceVisibility: "hidden", transform: "rotateY(180deg)" }}
                />
              </motion.div>
            ) : null}

            {spread ? (
              <div aria-hidden="true" className="book-spine pointer-events-none absolute inset-y-0 left-1/2 z-30" />
            ) : (
              <div aria-hidden="true" className="book-spine-single pointer-events-none absolute inset-y-0 left-0 z-30" />
            )}

            {/* Candlelight on the paper: warm from the candles' corners,
                falling away into the dark — its strength follows the same
                flicker as the WebGL flames (registerLightOverlay). */}
            <div aria-hidden="true" className="book-room-dark pointer-events-none absolute inset-0 z-[33]" style={overlayStyle} />
            {/* The room as the lamps are turned down: opacity from DeskScene. */}
            <div ref={darkRef} aria-hidden="true" className="pointer-events-none absolute inset-0 z-[33] bg-black opacity-0" style={overlayStyle} />
            <div ref={lightRef} aria-hidden="true" className="book-candlelight pointer-events-none absolute inset-0 z-[34]" style={overlayStyle} />

            <ChapterCorners chapter={chapter} spread={spread} />
          </div>

          {/* The ribbon bookmark: the language, changed where you are. */}
          {!closing ? <Bookmark spread={spread} /> : null}

          {/* Thumb index: a tab per chapter on the fore-edge. */}
          {spread && !closing ? (
            <nav aria-label={t.ui.contents} className="absolute top-[8%] -right-[2.4rem] z-40 flex flex-col gap-2">
              {NAV_LINKS.map((l) => {
                const here = chapter === l.chapter;
                const at = (ANCHORS[l.chapter] ?? 0) + 1;
                return (
                  <button
                    key={l.chapter}
                    type="button"
                    onClick={() => goToPage(ANCHORS[l.chapter] ?? 0)}
                    title={t.chapters[l.chapter].label}
                    aria-label={`${t.chapters[l.chapter].label} — ${fmt(t.ui.page, { n: localDigits(at, lang) })}`}
                    aria-current={here ? "true" : undefined}
                    className={`book-tab group flex h-11 w-10 items-center justify-center rounded-r-md transition-transform ${
                      here ? "translate-x-1" : "hover:translate-x-1"
                    }`}
                  >
                    <Rune
                      name={CHAPTER_RUNES[l.chapter]}
                      className={`h-5 w-3 ${here ? "text-ember-glow rune-glow" : "text-ember/70 group-hover:text-ember-glow"}`}
                    />
                  </button>
                );
              })}
            </nav>
          ) : null}
        </div>
      </motion.div>

      {/* ---------------- controls ---------------- */}
      {!closed ? (
        <>
          <div className="book-chrome pointer-events-none fixed inset-x-0 bottom-0 z-50 flex items-center justify-between px-3 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:px-6">
            <button
              type="button"
              onClick={prev}
              disabled={unit <= 0}
              aria-label={t.ui.prev}
              className="book-control pointer-events-auto"
            >
              ‹
            </button>
            {spread ? (
              <button
                type="button"
                onClick={() => goToPage(ANCHORS.contents ?? 0)}
                className="book-control font-epic pointer-events-auto px-5 text-[0.62rem] tracking-[0.26em] uppercase"
              >
                {t.ui.contents}
              </button>
            ) : null}
            <button type="button" onClick={next} aria-label={t.ui.next} className="book-control pointer-events-auto">
              ›
            </button>
          </div>

          {!spread ? (
            <button
              type="button"
              onClick={() => goToPage(ANCHORS.contents ?? 0)}
              aria-label={t.ui.contents}
              className="book-control book-chrome fixed top-[max(0.5rem,env(safe-area-inset-top))] right-3 z-50 text-base"
            >
              ☰
            </button>
          ) : null}

          {spread && !turned ? (
            <p
              aria-hidden="true"
              className="book-chrome font-epic text-ember/70 ember-breathe pointer-events-none fixed inset-x-0 top-4 z-50 text-center text-[0.55rem] tracking-[0.3em] uppercase"
            >
              {t.ui.hint}
            </p>
          ) : null}
        </>
      ) : null}

      {closed ? <EndScene onReadAgain={() => reopen(0)} onLastPage={() => reopen(N - 1)} /> : null}

      <LampSliders />

      <p aria-live="polite" className="sr-only">
        {turn || closed ? "" : fmt(t.ui.pageOf, { n: localDigits(page + 1, lang), total: localDigits(N, lang) })}
      </p>
    </div>
  );
}

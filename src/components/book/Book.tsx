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
 *  WHY NOT react-pageflip
 *  ---------------------------------------------------------------------------
 *  It moves page DOM nodes around outside React and has not been updated for
 *  React 19. Here every page is rendered ONCE, with a stable key, and is never
 *  re-parented: a turn only changes the transform on the page elements that
 *  are turning. That matters for the frontispiece's WebGL canvas and for the
 *  reels — re-mounting them on every turn would re-create a GPU context each
 *  time, which is exactly the kind of churn that crashed the site before.
 *
 *  HOW A TURN IS DRAWN
 *  ---------------------------------------------------------------------------
 *  A turning leaf is two pages back to back, hinged on the spine:
 *
 *      front  rotateY(r)                                  (the page you leave)
 *      back   rotateY(r) translateX(100%) rotateY(180deg) (the page you reach)
 *
 *  with transform-origin on the spine and backface-visibility hidden, driven
 *  by ONE motion value r (0 → −180 forward, −180 → 0 backward). The back
 *  page's extra "translateX(100%) rotateY(180deg)" mirrors it into the same
 *  footprint facing the other way, so at r = −180 it lands exactly where the
 *  left page sits, readable. Shading on both faces and on the pages beneath
 *  is derived from the same r. Only transform and opacity ever change, so a
 *  turn is composited entirely on the GPU: 60 FPS on phones.
 *
 *  A jump (the contents page, the thumb-index tabs) is still ONE turn: the
 *  leaf's back and the page revealed beneath are simply the target's pages.
 *
 *  INPUT — all of it ends in the same turn:
 *    wheel / trackpad   accumulated, one turn per gesture (inertia ignored)
 *    drag / swipe       the leaf follows the finger; released past a third
 *                       of the way, or flicked, it completes with a spring
 *                       carrying the flick's velocity — otherwise it falls back
 *    tap                on the outer fifth of a page (not on a link)
 *    keys               ← → PageUp PageDown Space Home End
 *
 *  WHAT IS IN THE DOM
 *  ---------------------------------------------------------------------------
 *  Every page is rendered, so crawlers and screen-reader "find" see the whole
 *  book. Pages that are not on screen are display:none — their images do not
 *  load and their reels never start. The pages one turn away in each
 *  direction are kept visibility:hidden instead, so their images are already
 *  decoded when a turn reveals them.
 * ============================================================================
 */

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
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
  type MotionValue,
} from "motion/react";

import PageFrame, { type PageSide } from "@/components/book/PageFrame";
import { PAGES, type BookTarget, type PageCtx } from "@/components/book/pages";
import Rune from "@/components/mystic/Rune";
import { ARTIFACTS } from "@/config/journal";
import { NAV_LINKS } from "@/config/navigation";

/* ---------------------------------------------------------------------------
 * CONSTANTS
 * ------------------------------------------------------------------------ */

const N = PAGES.length;

/** Two-page spread only where two readable pages actually fit side by side. */
const SPREAD_QUERY = "(min-width: 900px) and (min-aspect-ratio: 1/1)";

/** Wheel distance that turns one page, and the quiet that ends a gesture. */
const WHEEL_STEP = 60;
const WHEEL_QUIET_MS = 220;

/** Drag: pixels before a gesture counts, and how far/fast completes a turn. */
const DRAG_SLOP = 10;
const DRAG_COMPLETE = 0.33;
const FLICK_PX_PER_MS = 0.45;

const TURN_TWEEN = { duration: 0.85, ease: [0.45, 0.05, 0.25, 1] } as const;
const TURN_SPRING = { type: "spring", stiffness: 110, damping: 19, restDelta: 0.4 } as const;

/** First page (0-based) of every jump target. */
const ANCHORS = PAGES.reduce(
  (acc, page, i) => {
    if (page.anchor) acc[page.anchor] = i;
    return acc;
  },
  { cover: 0 } as Record<BookTarget, number>,
);

/* ---------------------------------------------------------------------------
 * LAYOUT MODE
 * ------------------------------------------------------------------------ */

function subscribeSpread(onChange: () => void) {
  const mq = window.matchMedia(SPREAD_QUERY);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

/** Server and first paint assume a phone; the client corrects on hydration. */
function useSpread() {
  return useSyncExternalStore(
    subscribeSpread,
    () => window.matchMedia(SPREAD_QUERY).matches,
    () => false,
  );
}

/* ---------------------------------------------------------------------------
 * ROLES — where each page is right now
 * ------------------------------------------------------------------------ */

type Role =
  | "left" //      static, left of the spine
  | "right" //     static, right of the spine
  | "front" //     turning leaf, the face you are leaving
  | "back" //      turning leaf, the face you are reaching
  | "single" //    static, alone on a phone
  | "under" //     phone: the page revealed beneath a turning leaf
  | "preload" //   one turn away: invisible, but its images load
  | "none"; //     display:none

/** A turn between two "units" — spreads on desktop, pages on a phone. */
interface Turn {
  /** The lower and higher unit. The leaf always hinges between them. */
  a: number;
  b: number;
  forward: boolean;
  /** The page to settle on when the turn completes. */
  toPage: number;
}

function assignRoles(
  spread: boolean,
  unit: number,
  turn: Turn | null,
): Map<number, Role> {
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
      [2 * unit - 3, 2 * unit - 2, 2 * unit + 1, 2 * unit + 2].forEach((i) =>
        set(i, "preload"),
      );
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

function PageSlot({
  index,
  role,
  spread,
  transform,
  shade,
  ctx,
}: {
  index: number;
  role: Role;
  spread: boolean;
  transform: MotionValue<string>;
  shade: MotionValue<number>;
  ctx: PageCtx;
}) {
  const page = PAGES[index]!;
  /* In a spread a page's side never changes: even pages are rectos (right),
     odd pages versos (left). Fixed, so the frame never re-renders mid-turn. */
  const side: PageSide = spread ? (index % 2 === 0 ? "right" : "left") : "single";
  const onRight = role === "right" || role === "front" || role === "back";
  const shown = role !== "none" && role !== "preload";
  const turning = role === "front" || role === "back";

  const style: CSSProperties = {
    left: spread && onRight ? "50%" : 0,
    width: spread ? "50%" : "100%",
    display: role === "none" ? "none" : undefined,
    visibility: role === "preload" ? "hidden" : undefined,
    zIndex: turning ? 20 : 10,
    backfaceVisibility: turning ? "hidden" : undefined,
    WebkitBackfaceVisibility: turning ? "hidden" : undefined,
  };

  return (
    <motion.section
      aria-label={`Page ${index + 1}`}
      aria-hidden={!shown}
      inert={!shown}
      className="absolute top-0 h-full origin-left"
      style={{ ...style, transform }}
    >
      <PageFrame side={side} number={index + 1} head={page.head} bleed={page.bleed}>
        {page.render({ ...ctx, active: role !== "none" })}
      </PageFrame>
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-black"
        style={{ opacity: shade }}
      />
    </motion.section>
  );
}

/* ---------------------------------------------------------------------------
 * THE BOOK
 * ------------------------------------------------------------------------ */

export default function Book({ start = "cover" }: { start?: BookTarget }) {
  const spread = useSpread();
  const reduceMotion = useReducedMotion() ?? false;

  const [page, setPage] = useState(() => ANCHORS[start] ?? 0);
  const [turn, setTurn] = useState<Turn | null>(null);
  const [turned, setTurned] = useState(false);
  const busy = useRef(false);
  const stageRef = useRef<HTMLDivElement>(null);

  const unitOf = useCallback(
    (p: number) => (spread ? Math.floor((p + 1) / 2) : p),
    [spread],
  );
  const unit = unitOf(page);
  const lastUnit = unitOf(N - 1);

  /* ---------------- motion ---------------- */

  const rot = useMotionValue(0);
  const none = useMotionValue("none");
  const frontT = useTransform(rot, (r) => `rotateY(${r}deg)`);
  const backT = useTransform(
    rot,
    (r) => `rotateY(${r}deg) translateX(100%) rotateY(180deg)`,
  );
  /* Light: a face darkens as it tilts away from the lamp; the page being
     uncovered starts in the leaf's shadow; the page being covered dims. */
  const frontShade = useTransform(rot, [0, -90, -180], [0, 0.5, 0.7]);
  const backShade = useTransform(rot, [0, -90, -180], [0.7, 0.45, 0]);
  const revealShade = useTransform(rot, [0, -180], [0.6, 0]);
  const coverShade = useTransform(rot, [0, -180], [0, 0.35]);
  const noShade = useMotionValue(0);

  /* Back to rest only after React has committed the settled roles, so the
     leaf can never flash at 0° over the new page for a frame. */
  useLayoutEffect(() => {
    if (!turn) rot.set(0);
  }, [turn, rot]);

  /* ---------------- turning ---------------- */

  const begin = useCallback(
    (toPage: number): Turn | null => {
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
      const next: Turn = {
        a: Math.min(unit, to),
        b: Math.max(unit, to),
        forward,
        toPage: target,
      };
      rot.set(forward ? 0 : -180);
      setTurn(next);
      return next;
    },
    [reduceMotion, rot, unit, unitOf],
  );

  const settle = useCallback(
    (t: Turn, complete: boolean, velocity = 0) => {
      const end = complete === t.forward ? -180 : 0;
      const options = velocity
        ? { ...TURN_SPRING, velocity }
        : complete
          ? TURN_TWEEN
          : { duration: 0.35, ease: "easeOut" as const };
      void animate(rot, end, options).then(() => {
        if (complete) {
          setPage(t.toPage);
          setTurned(true);
        }
        setTurn(null);
        busy.current = false;
      });
    },
    [rot],
  );

  const goToPage = useCallback(
    (p: number) => {
      const t = begin(p);
      if (t) settle(t, true);
    },
    [begin, settle],
  );

  /* The page you land on when turning one unit forward / back. */
  const pageAtUnit = useCallback(
    (u: number) => (spread ? Math.min(2 * u, N - 1) : u),
    [spread],
  );
  const next = useCallback(() => {
    if (unit < lastUnit) goToPage(pageAtUnit(unit + 1));
  }, [goToPage, lastUnit, pageAtUnit, unit]);
  const prev = useCallback(() => {
    if (unit > 0) goToPage(pageAtUnit(unit - 1));
  }, [goToPage, pageAtUnit, unit]);

  const ctx = useMemo<PageCtx>(
    () => ({
      goTo: (target) => goToPage(ANCHORS[target] ?? 0),
      pageOf: (target) => (ANCHORS[target] ?? 0) + 1,
      active: true,
    }),
    [goToPage],
  );

  /* ---------------- wheel & keys ---------------- */

  const introOpen = () =>
    document.documentElement.dataset.book !== "open" &&
    Boolean(document.querySelector(".book-intro"));

  useEffect(() => {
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
      if (key === "ArrowRight" || key === "PageDown" || (key === " " && !el?.closest("button, a"))) {
        e.preventDefault();
        next();
      } else if (key === "ArrowLeft" || key === "PageUp") {
        e.preventDefault();
        prev();
      } else if (key === "Home") {
        e.preventDefault();
        goToPage(0);
      } else if (key === "End") {
        e.preventDefault();
        goToPage(N - 1);
      }
    };

    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("keydown", onKey);
    };
  }, [goToPage, next, prev]);

  /* ---------------- drag, swipe & tap ---------------- */

  const drag = useRef<{
    id: number;
    x: number;
    y: number;
    t: number;
    lastX: number;
    lastT: number;
    vx: number;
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
      t: now,
      lastX: e.clientX,
      lastT: now,
      vx: 0,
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
      d.lastX = e.clientX;
      d.lastT = now;
    }

    if (!d.moved) {
      if (Math.abs(dx) < DRAG_SLOP || Math.abs(dx) < Math.abs(dy)) return;
      d.moved = true;
      const forward = dx < 0;
      if (forward ? unit >= lastUnit : unit <= 0) return;
      d.turn = begin(pageAtUnit(unit + (forward ? 1 : -1)));
      if (d.turn) e.currentTarget.setPointerCapture(e.pointerId);
    }

    const t = d.turn;
    const stage = stageRef.current;
    if (!t || !stage) return;
    /* One page-width of travel is a full turn. */
    const width = stage.clientWidth / (spread ? 2 : 1);
    const progress = Math.min(Math.max(Math.abs(dx) / width, 0), 1);
    rot.set(t.forward ? -180 * progress : -180 + 180 * progress);
  };

  const endDrag = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;

    if (d.moved) dragEndedAt.current = performance.now();
    const t = d.turn;
    if (!t) return;

    const stage = stageRef.current;
    const width = (stage?.clientWidth ?? 1) / (spread ? 2 : 1);
    const progress = Math.abs(e.clientX - d.x) / width;
    const flick = t.forward ? d.vx < -FLICK_PX_PER_MS : d.vx > FLICK_PX_PER_MS;
    const complete = progress > DRAG_COMPLETE || flick;
    /* Finger speed (px/ms) → rotation speed (deg/s) for the spring. */
    const degPerSec = (d.vx * 1000 * 180) / width;
    settle(t, complete, e.type === "pointercancel" ? 0 : degPerSec || 0.001);
  };

  /* A tap on the outer fifth of a page turns it — like a paper book's
     corner. Links, buttons and media inside the page keep their own clicks. */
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

  const motionFor = (role: Role) => {
    switch (role) {
      case "front":
        return { transform: frontT, shade: frontShade };
      case "back":
        return { transform: backT, shade: backShade };
      case "right":
      case "under":
        return { transform: none, shade: turn ? revealShade : noShade };
      case "left":
        return { transform: none, shade: turn ? coverShade : noShade };
      default:
        return { transform: none, shade: noShade };
    }
  };

  /* Empty sides of a spread (inside the front and back boards). */
  const leftPage = turn ? 2 * turn.a - 1 : 2 * unit - 1;
  const rightPage = turn ? 2 * turn.b : 2 * unit;
  const currentChapter = NAV_LINKS.reduce<string | null>(
    (found, l) => (page >= (ANCHORS[l.chapter] ?? N) ? l.chapter : found),
    null,
  );

  return (
    <div
      id="main"
      className="book-desk fixed inset-0 flex h-dvh w-screen items-center justify-center overflow-hidden"
    >
      <h1 className="sr-only">A Mastery Journey of Myo Thant</h1>

      <div
        className={`relative ${spread ? "book-board" : ""}`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onClickCapture={onClickCapture}
        style={{ touchAction: "pinch-zoom" }}
      >
        <div
          ref={stageRef}
          className={`relative ${spread ? "book-stage-spread" : "book-stage-single"}`}
          style={{ perspective: spread ? "2600px" : "1800px" }}
        >
          {spread && leftPage < 0 ? (
            <div aria-hidden="true" className="book-endpaper absolute inset-y-0 left-0 w-1/2" />
          ) : null}
          {spread && rightPage >= N ? (
            <div aria-hidden="true" className="book-endpaper absolute inset-y-0 right-0 w-1/2" />
          ) : null}

          {PAGES.map((p, i) => {
            const role = roles.get(i) ?? "none";
            const m = motionFor(role);
            return (
              <PageSlot
                key={p.key}
                index={i}
                role={role}
                spread={spread}
                transform={m.transform}
                shade={m.shade}
                ctx={ctx}
              />
            );
          })}

          {/* A phone page has no page behind it on the spine side — show the
              blank back of the paper as it swings away. */}
          {!spread && turn ? (
            <motion.div
              aria-hidden="true"
              className="book-paper-back absolute inset-0 origin-left"
              style={{
                transform: backT,
                zIndex: 20,
                backfaceVisibility: "hidden",
                WebkitBackfaceVisibility: "hidden",
              }}
            />
          ) : null}

          {spread ? <div aria-hidden="true" className="book-spine pointer-events-none absolute inset-y-0 left-1/2 z-30" /> : null}
        </div>

        {/* Thumb index: a tab per chapter on the fore-edge. */}
        {spread ? (
          <nav aria-label="Chapters" className="absolute top-[8%] -right-[2.4rem] z-40 flex flex-col gap-2">
            {NAV_LINKS.map((l) => {
              const rune = l.chapter === "about" ? "isa" : ARTIFACTS[l.chapter].rune;
              const here = currentChapter === l.chapter;
              return (
                <button
                  key={l.chapter}
                  type="button"
                  onClick={() => goToPage(ANCHORS[l.chapter] ?? 0)}
                  title={l.label}
                  aria-label={`${l.label} — page ${(ANCHORS[l.chapter] ?? 0) + 1}`}
                  aria-current={here ? "true" : undefined}
                  className={`book-tab group flex h-11 w-10 items-center justify-center rounded-r-md transition-transform ${
                    here ? "translate-x-1" : "hover:translate-x-1"
                  }`}
                >
                  <Rune
                    name={rune}
                    className={`h-5 w-3 ${here ? "text-ember-glow rune-glow" : "text-ember/70 group-hover:text-ember-glow"}`}
                  />
                </button>
              );
            })}
          </nav>
        ) : null}
      </div>

      {/* ---------------- controls ----------------
          Desktop: under the book. Phone: prev / next in the bottom corners
          (clear of the centred folio) and Contents as a small top corner. */}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex items-center justify-between px-3 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:px-6">
        <button
          type="button"
          onClick={prev}
          disabled={unit <= 0}
          aria-label="Previous page"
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
            Contents
          </button>
        ) : null}
        <button
          type="button"
          onClick={next}
          disabled={unit >= lastUnit}
          aria-label="Next page"
          className="book-control pointer-events-auto"
        >
          ›
        </button>
      </div>

      {!spread ? (
        <button
          type="button"
          onClick={() => goToPage(ANCHORS.contents ?? 0)}
          aria-label="Contents"
          className="book-control fixed top-[max(0.5rem,env(safe-area-inset-top))] right-3 z-50 text-base"
        >
          ☰
        </button>
      ) : null}

      {spread && !turned ? (
        <p
          aria-hidden="true"
          className="font-epic text-ember/70 ember-breathe pointer-events-none fixed inset-x-0 top-4 z-50 text-center text-[0.55rem] tracking-[0.3em] uppercase"
        >
          Swipe · scroll · or tap the edge to turn
        </p>
      ) : null}

      <p aria-live="polite" className="sr-only">
        {turn ? "" : `Page ${page + 1} of ${N}`}
      </p>
    </div>
  );
}

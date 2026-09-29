"use client";

/**
 * ============================================================================
 *  DESK SCENE — the real table the book lies on
 * ============================================================================
 *
 *  A WebGL scene behind every other layer.
 *
 *    desk     physically based wood — photographed albedo, normal and
 *             roughness maps (Poly Haven "wood_table_worn", CC0)
 *    lamps    two antique kerosene hurricane lamps (Poly Haven "Lantern_01",
 *             CC0 scan). Each has a flame inside its glass and a warm point
 *             light that casts real shadows — the brass frame throws its bars
 *             across the wood. THEY ARE INTERACTIVE: click a lamp to put it
 *             out or light it; drag it (or its brass wick knob) up or down to
 *             turn the wick up or down. The whole room — desk, shadows, the
 *             light on the HTML pages — follows (lamp store below).
 *    props    scanned objects per chapter (Poly Haven, CC0; Draco + WebP):
 *             notebook & pocket watch, carved elephant & magnifier, bust &
 *             statue, compass & runes glowing in the wood, goblets in fog.
 *             On a spread they stand in the margins beside a lamp; on a
 *             phone they stand on the strip of desk below the page.
 *    ending   when the book is shut, the camera pulls back and up to the
 *             eye of someone seated at the desk (first-person), the book lies
 *             closed as a real leather object, an ancient sandstone archway
 *             rises from the desk — its gate is the link to the developer
 *             website — and two torn scraps of paper inked "read again" and
 *             "last page" lie in front of you.
 *
 *  The book's pages stay HTML above this canvas (live links, reels, text).
 *  The lamps drive two overlays on them — warm light, and the dark of a room
 *  whose lamps are turned down — so pages and desk share the same flames.
 *
 *  SCALE. From above, the camera is placed so one world unit on the desk is
 *  one CSS pixel: HTML book and WebGL desk share coordinates. Real sizes in
 *  metres convert through `ppm` (pixels per metre, from the book: a page is
 *  30 cm tall).
 *
 *  PERFORMANCE. The canvas renders on demand, paced by FrameDriver: every
 *  display frame on a desktop, every other one on a phone (flames need no
 *  more than 30 fps), and not at all while a page turns (setDeskPaused) so
 *  the paper has the GPU to itself. Point-light shadows cost six extra
 *  renders per lamp, and nothing that casts them moves fast, so they are
 *  redrawn every third rendered frame. While the book is being animated
 *  (the intro's dive, a phone's closing) the desk holds its layout instead
 *  of rebuilding itself around a moving target. Phones render at 1× with
 *  smaller shadow maps and one shadow-casting lamp; a desktop drops to 1×
 *  if it cannot keep up.
 * ============================================================================
 */

import * as React from "react";
import { Suspense, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { Billboard, PerformanceMonitor, PerspectiveCamera, useGLTF, useTexture } from "@react-three/drei";
import {
  AdditiveBlending,
  CanvasTexture,
  Color,
  DoubleSide,
  ExtrudeGeometry,
  MathUtils,
  MeshStandardMaterial,
  PCFShadowMap,
  PlaneGeometry,
  RepeatWrapping,
  SRGBColorSpace,
  Shape,
  Vector3,
  type Group,
  type Material,
  type Object3D,
  type Mesh,
  type MeshBasicMaterial,
  type PerspectiveCamera as PerspectiveCameraImpl,
  type PointLight,
  type ShaderMaterial,
  type Texture,
} from "three";

import { setPortalReady } from "@/components/book/portalStore";
import { RUNES } from "@/components/mystic/Rune";
import { VEGVISIR_PATHS } from "@/components/mystic/Vegvisir";
import { DEVELOPER_PORTAL, type ChapterId } from "@/config/navigation";
import { useDict, useLang } from "@/i18n/language";

/* ---------------------------------------------------------------------------
 * CONSTANTS
 * ------------------------------------------------------------------------ */

const MODEL = (name: string) => `/models/desk/v1/${name}.glb`;
const DRACO = "/draco/";

/* A long lens from above: tall objects near the screen edge are pushed
   outward by perspective much less than with a wide one. */
const FOV_TOP = 12;
/** A page is this tall in real life — the yardstick for every prop. */
const PAGE_METRES = 0.3;
/** Props are drawn a little under life size so they fit the desk margins. */
const PROP_SCALE = 0.72;
const LAMP_COLOR = new Color("#ffa75a");

export type DeskMode = "intro" | "book" | "closed";

/* ---------------------------------------------------------------------------
 * STORES — pause, lamps, page overlays
 * ------------------------------------------------------------------------ */

let paused = false;
const pauseListeners = new Set<(p: boolean) => void>();

/** Stop rendering the desk (while a page turns); resume when false. */
export function setDeskPaused(p: boolean) {
  if (p === paused) return;
  paused = p;
  pauseListeners.forEach((fn) => fn(p));
}

/** Target wick levels of the two lamps, 0 (out) to 1 (full). */
let lampTargets: readonly [number, number] = [1, 1];
const lampListeners = new Set<() => void>();

export function setLampLevel(index: 0 | 1, level: number) {
  const next: [number, number] = [lampTargets[0], lampTargets[1]];
  next[index] = MathUtils.clamp(level, 0, 1);
  lampTargets = next;
  lampListeners.forEach((fn) => fn());
}

function subscribeLamps(fn: () => void) {
  lampListeners.add(fn);
  return () => {
    lampListeners.delete(fn);
  };
}

/** The lamps' target levels — for the accessible sliders in the HTML. */
export function useLampLevels() {
  return useSyncExternalStore(subscribeLamps, () => lampTargets, () => lampTargets);
}

const lightOverlays = new Set<HTMLElement>();
const darkOverlays = new Set<HTMLElement>();

/* The last values written, so an unchanged value is never written again. */
let lastWarm = "";
let lastDark = "";

/** Let an HTML element's opacity follow the lamps' warm light. */
export function registerLightOverlay(el: HTMLElement | null) {
  if (!el) return () => {};
  lastWarm = "";
  lightOverlays.add(el);
  return () => {
    lightOverlays.delete(el);
  };
}

/** Let an HTML element darken as the lamps are turned down. */
export function registerDarkOverlay(el: HTMLElement | null) {
  if (!el) return () => {};
  lastDark = "";
  darkOverlays.add(el);
  return () => {
    darkOverlays.delete(el);
  };
}

/** Current (animated) lamp levels, shared by the lamps in the frame loop. */
const lampLive: [number, number] = [1, 1];

/** Ease a lamp's wick toward its target; returns the new level. */
function stepLamp(index: 0 | 1, dt: number) {
  const target = lampTargets[index];
  lampLive[index] += (target - lampLive[index]) * Math.min(1, dt * 3.5);
  return lampLive[index];
}

/** A lamp's glass globe glows with its flame. */
function glowGlass(materials: readonly MeshStandardMaterial[], intensity: number) {
  for (const g of materials) g.emissiveIntensity = intensity;
}

/** Write the room's light and dark onto the HTML page overlays — in steps
    of 1/50, and only when the step changes: each write re-composites the
    blended layer over the whole page. */
function paintOverlays(f: number) {
  const avg = (lampLive[0] + lampLive[1]) / 2;
  const warm = (Math.round(avg * (0.7 + 0.3 * f) * 50) / 50).toFixed(2);
  const dark = (Math.round((1 - avg) * 0.78 * 50) / 50).toFixed(2);
  if (warm !== lastWarm) {
    lastWarm = warm;
    lightOverlays.forEach((el) => (el.style.opacity = warm));
  }
  if (dark !== lastDark) {
    lastDark = dark;
    darkOverlays.forEach((el) => (el.style.opacity = dark));
  }
}

/** Layered sines — cheap, smooth, never repeating in a way the eye catches.
    A kerosene flame behind glass is steadier than a candle's. */
function flicker(t: number, seed: number) {
  const base =
    0.72 +
    0.1 * Math.sin(t * 5.3 + seed) +
    0.06 * Math.sin(t * 11.7 + seed * 2.1) +
    0.04 * Math.sin(t * 19.1 + seed * 3.7);
  return MathUtils.clamp(base, 0.4, 1);
}

/* ---------------------------------------------------------------------------
 * LAYOUT — where the book is on screen
 * ------------------------------------------------------------------------ */

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

const PRIORITY: Record<string, number> = { intro: 3, book: 1 };

/** A caster marked data-desk-hold is mid-animation (the intro diving into
    the page, a phone's book drawing back as it closes): keep the layout
    the desk already has rather than rebuild lamps and desk every few
    frames around a moving target. */
function held() {
  return document.querySelector('[data-desk-caster][data-desk-hold="true"]') !== null;
}

function readCaster(): Rect | null {
  let best: { rect: Rect; p: number } | null = null;
  document.querySelectorAll<HTMLElement>("[data-desk-caster]").forEach((el) => {
    /* Hidden casters count too: the open book is laid out (just hidden)
       under the intro, and the desk must already know where it will be. */
    const r = el.getBoundingClientRect();
    if (r.width < 4 || r.height < 4) return;
    const p = PRIORITY[el.dataset.deskCaster ?? ""] ?? 0;
    if (!best || p > best.p) best = { rect: { x: r.left, y: r.top, w: r.width, h: r.height }, p };
  });
  return best ? (best as { rect: Rect }).rect : null;
}

/** Screen pixels (top-left origin) → world units on the desk (centred, y up). */
function toWorld(px: number, py: number, size: { width: number; height: number }) {
  return [px - size.width / 2, size.height / 2 - py] as const;
}

/** The book's rect on screen, and pixels-per-metre from the last time an
    open (or closed-intro) book was measured — the ending has no HTML book
    to measure, so it keeps the scale the reader last saw. */
function useCasterRect(closed: boolean) {
  /* Measured on the very first render, not a few frames in: anything placed
     from a guessed rect would visibly jump once the real one arrived. */
  const [first] = useState(readCaster);
  const [rect, setRect] = useState<Rect | null>(first);
  const [lastPpm, setLastPpm] = useState(() => (first ? MathUtils.clamp(first.h / PAGE_METRES, 1400, 3600) : 2400));
  const last = useRef<Rect | null>(first);
  const tick = useRef(0);
  useFrame(() => {
    tick.current = (tick.current + 1) % 6;
    if (tick.current !== 0 || held()) return;
    const r = readCaster();
    const l = last.current;
    const moved =
      !r !== !l ||
      (r && l && (Math.abs(r.x - l.x) > 1 || Math.abs(r.y - l.y) > 1 || Math.abs(r.w - l.w) > 1 || Math.abs(r.h - l.h) > 1));
    if (moved) {
      last.current = r;
      setRect(r);
      if (r && !closed) setLastPpm(MathUtils.clamp(r.h / PAGE_METRES, 1400, 3600));
    }
  });
  return { rect, lastPpm };
}

const isPhone = () => typeof window !== "undefined" && Math.min(window.innerWidth, window.innerHeight) < 700;

/* ---------------------------------------------------------------------------
 * FRAME PACING — see PERFORMANCE above
 * ------------------------------------------------------------------------ */

function FrameDriver({ phone }: { phone: boolean }) {
  const invalidate = useThree((s) => s.invalidate);
  const get = useThree((s) => s.get);
  useEffect(() => {
    /* The renderer is three.js's, configured imperatively (read through the
       store, not held as React state). */
    const { gl } = get();
    gl.shadowMap.autoUpdate = false;
    gl.shadowMap.needsUpdate = true;
    let raf = 0;
    let n = 0;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      if (paused) return;
      n += 1;
      if (phone && n % 2 === 1) return;
      if (n % (phone ? 6 : 3) === 0) gl.shadowMap.needsUpdate = true;
      invalidate();
    };
    raf = requestAnimationFrame(tick);
    /* Coming back from a page turn, redraw the shadows at once. */
    const onPause = (p: boolean) => {
      if (!p) gl.shadowMap.needsUpdate = true;
    };
    pauseListeners.add(onPause);
    return () => {
      cancelAnimationFrame(raf);
      pauseListeners.delete(onPause);
    };
  }, [get, invalidate, phone]);
  return null;
}

/* ---------------------------------------------------------------------------
 * CAMERA — straight down while reading; first-person when the book is shut
 * ------------------------------------------------------------------------ */

function CameraRig({ mode, ppm, portrait }: { mode: DeskMode; ppm: number; portrait: boolean }) {
  const cam = useRef<PerspectiveCameraImpl>(null);
  const size = useThree((s) => s.size);
  const k = useRef(mode === "closed" ? 1 : 0);
  const look = useMemo(() => new Vector3(), []);
  const up = useMemo(() => new Vector3(), []);

  useFrame((_, dt) => {
    const c = cam.current;
    if (!c) return;
    /* Ease toward first-person when shut, back to overhead when reopened. */
    const target = mode === "closed" ? 1 : 0;
    k.current = MathUtils.clamp(k.current + Math.sign(target - k.current) * (dt / 2.4), 0, 1);
    const e = k.current < 0.5 ? 4 * k.current ** 3 : 1 - (-2 * k.current + 2) ** 3 / 2;

    const dTop = size.height / 2 / Math.tan(MathUtils.degToRad(FOV_TOP / 2));
    const m = ppm;
    /* Seated at the desk: back from the book and up, looking down at it. */
    const fpv = portrait
      ? { pos: [0, -0.92 * m, 0.62 * m], look: [0, 0.07 * m, 0.02 * m], fov: 40 }
      : { pos: [0, -0.78 * m, 0.46 * m], look: [0, 0.07 * m, 0.02 * m], fov: 34 };

    c.position.set(
      MathUtils.lerp(0, fpv.pos[0]!, e),
      MathUtils.lerp(0, fpv.pos[1]!, e),
      MathUtils.lerp(dTop, fpv.pos[2]!, e),
    );
    look.set(0, MathUtils.lerp(0, fpv.look[1]!, e), MathUtils.lerp(0, fpv.look[2]!, e));
    up.set(0, 1 - e, e).normalize();
    c.up.copy(up);
    c.fov = MathUtils.lerp(FOV_TOP, fpv.fov, e);
    c.near = Math.min(dTop * 0.2, 0.02 * m);
    c.far = Math.max(dTop * 2, 8 * m);
    c.lookAt(look);
    c.updateProjectionMatrix();
  });

  return <PerspectiveCamera ref={cam} makeDefault fov={FOV_TOP} position={[0, 0, 2000]} />;
}

/* ---------------------------------------------------------------------------
 * THE DESK
 * ------------------------------------------------------------------------ */

function Desk({ ppm, big }: { ppm: number; big: boolean }) {
  const size = useThree((s) => s.size);
  const hi = size.width * (typeof window !== "undefined" ? window.devicePixelRatio : 1) > 1600 && !isPhone();
  const k = hi ? "2k" : "1k";
  const [map, normalMap, roughnessMap] = useTexture([
    `/textures/v1/desk_diff_${k}.jpg`,
    `/textures/v1/desk_nor_gl_${k}.jpg`,
    `/textures/v1/desk_rough_${k}.jpg`,
  ]);
  /* Overhead the desk only has to fill the screen; in first-person its far
     side is in view, so the table grows (and fog takes the far end). */
  const w = big ? 5 * ppm : size.width * 1.4;
  const h = big ? 5 * ppm : size.height * 1.4;
  const tile = 1.1 * ppm;
  const repeat: [number, number] = [w / tile, h / tile];

  return (
    <mesh receiveShadow>
      <planeGeometry args={[w, h]} />
      <meshStandardMaterial
        map={map}
        map-colorSpace={SRGBColorSpace}
        map-wrapS={RepeatWrapping}
        map-wrapT={RepeatWrapping}
        map-repeat={repeat}
        map-anisotropy={4}
        normalMap={normalMap}
        normalMap-wrapS={RepeatWrapping}
        normalMap-wrapT={RepeatWrapping}
        normalMap-repeat={repeat}
        normalScale={[1.2, 1.2]}
        roughnessMap={roughnessMap}
        roughnessMap-wrapS={RepeatWrapping}
        roughnessMap-wrapT={RepeatWrapping}
        roughnessMap-repeat={repeat}
        roughness={0.9}
        metalness={0}
        color="#7c6450"
      />
    </mesh>
  );
}

/** The open book's footprint: invisible, but it casts the book's shadow. */
function BookShadow({ rect, ppm }: { rect: Rect; ppm: number }) {
  const size = useThree((s) => s.size);
  const [x, y] = toWorld(rect.x + rect.w / 2, rect.y + rect.h / 2, size);
  const thick = 0.035 * ppm;
  return (
    <mesh position={[x, y, thick / 2]} castShadow>
      <boxGeometry args={[rect.w * 0.98, rect.h * 0.98, thick]} />
      <meshBasicMaterial colorWrite={false} depthWrite={false} />
    </mesh>
  );
}

/* ---------------------------------------------------------------------------
 * A MODEL, placed on the desk
 * ------------------------------------------------------------------------ */

/** No transmission anywhere on the desk. Any visible transmissive material
    makes three.js re-render the whole opaque scene into an extra target
    EVERY FRAME (and compile a second variant of every shader for it). The
    scans carry it where it buys nothing — the lantern's brass is metal, and
    metal does not transmit — so it is turned off; true glass (the
    magnifier's lens) becomes plain transparent glass instead. */
function withoutTransmission(mat: Material): Material {
  const m = mat as MeshStandardMaterial & { transmission?: number };
  if (!m.transmission) return mat;
  const glassy = mat.transparent;
  const c = m.clone() as MeshStandardMaterial & { transmission: number };
  c.transmission = 0;
  if (glassy) {
    c.opacity = 0.22;
    c.roughness = 0.05;
    c.depthWrite = false;
  }
  return c;
}

function Prop({
  name,
  x,
  y,
  ppm,
  scale = 1,
  spin = 0,
  flat = false,
  shown = true,
}: {
  name: string;
  x: number;
  y: number;
  ppm: number;
  scale?: number;
  /** Rotation about the desk's normal, in degrees. */
  spin?: number;
  /** Modelled standing but meant to lie on the desk (magnifier, watch). */
  flat?: boolean;
  /** Mounted ahead of its chapter (see WARM-UP), hidden until then. */
  shown?: boolean;
}) {
  const { scene } = useGLTF(MODEL(name), DRACO);
  const object = useMemo(() => {
    const clone = scene.clone(true);
    clone.traverse((o) => {
      const m = o as Mesh;
      if (m.isMesh) {
        m.castShadow = true;
        m.receiveShadow = true;
        m.material = Array.isArray(m.material) ? m.material.map(withoutTransmission) : withoutTransmission(m.material);
      }
    });
    return clone;
  }, [scene]);
  const s = ppm * PROP_SCALE * scale;
  return (
    <group position={[x, y, 0]} rotation={[0, 0, MathUtils.degToRad(spin)]} visible={shown}>
      {/* Models are Y-up; the desk's up is +Z. */}
      <group rotation={[flat ? 0 : Math.PI / 2, 0, 0]} scale={s}>
        <primitive object={object} />
      </group>
    </group>
  );
}

/* ---------------------------------------------------------------------------
 * FLAME — a teardrop of light that wobbles
 * ------------------------------------------------------------------------ */

const QUAD_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const FLAME_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uSeed;
  uniform float uPower;
  varying vec2 vUv;
  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float t = uTime * 6.0 + uSeed;
    p.x += sin(p.y * 3.0 + t) * 0.07 * (p.y + 1.0);
    float body = 1.0 - smoothstep(0.0, 1.0, length(vec2(p.x * 2.2, (p.y + 0.35) * (p.y > -0.35 ? 0.9 : 2.2))));
    float core = 1.0 - smoothstep(0.0, 0.55, length(vec2(p.x * 3.2, (p.y + 0.45) * 1.6)));
    vec3 col = mix(vec3(1.0, 0.5, 0.12), vec3(1.0, 0.88, 0.6), core);
    col = mix(col, vec3(0.35, 0.55, 1.0), smoothstep(-0.55, -0.85, p.y) * 0.5);
    float a = clamp(body * 1.4, 0.0, 1.0) * uPower;
    gl_FragColor = vec4(col * a, a);
  }
`;

const GLOW_FRAG = /* glsl */ `
  uniform float uPower;
  varying vec2 vUv;
  void main() {
    float d = length(vUv * 2.0 - 1.0);
    float a = pow(max(0.0, 1.0 - d), 2.2) * 0.7 * uPower;
    gl_FragColor = vec4(vec3(1.0, 0.62, 0.3) * a, a);
  }
`;

/* ---------------------------------------------------------------------------
 * KEROSENE LAMP — interactive
 * ------------------------------------------------------------------------ */

function Lamp({
  index,
  x,
  y,
  ppm,
  scale,
  castShadow,
}: {
  index: 0 | 1;
  x: number;
  y: number;
  ppm: number;
  scale: number;
  castShadow: boolean;
}) {
  const { scene } = useGLTF(MODEL("lantern_01"), DRACO);
  const light = useRef<PointLight>(null);
  const flameMat = useRef<ShaderMaterial>(null);
  const glowMat = useRef<ShaderMaterial>(null);
  const knob = useRef<Mesh>(null);
  /* Lit from dark when the lamp first appears: the flame and its light
     swell up over most of a second, like a wick catching. */
  const ignite = useRef(0);
  const seed = index === 0 ? 1.3 : 3.9;
  const u = ppm * PROP_SCALE * scale;
  /* The flame sits in the globe, above the fuel tank. */
  const flameZ = 0.115 * u;
  /* Tuned so the desk is warmly lit within ~30 cm and dark by ~70 cm —
     enough to read the grain, the props and the cover's tooling. */
  const base = 0.078 * ppm * ppm * Math.max(scale, 0.35);

  /* Each lamp owns its glass material, so its globe can glow on its own. */
  const { object, glass } = useMemo(() => {
    const clone = scene.clone(true);
    const glasses: MeshStandardMaterial[] = [];
    clone.traverse((o) => {
      const m = o as Mesh;
      if (!m.isMesh) return;
      const mat = withoutTransmission(m.material as Material);
      m.material = mat;
      if (mat.name.toLowerCase().includes("glass")) {
        const g = (mat as MeshStandardMaterial).clone();
        g.emissive = new Color("#ff9a4a");
        g.emissiveIntensity = 0;
        m.material = g;
        glasses.push(g);
        /* Glass passes the flame's light: it must not shadow it. */
        m.castShadow = false;
      } else {
        /* The brass frame throws its bars across the desk. */
        m.castShadow = true;
      }
      m.receiveShadow = true;
    });
    return { object: clone, glass: glasses };
  }, [scene]);

  /* Handed to the frame loop through a ref: React owns the memo, the loop
     only reads it. */
  const glassRef = useRef<MeshStandardMaterial[]>([]);
  useEffect(() => {
    glassRef.current = glass;
  }, [glass]);

  useFrame(({ clock }, dt) => {
    /* The wick follows its target smoothly — turned, not switched. */
    ignite.current = Math.min(1, ignite.current + dt / 0.9);
    const lit = ignite.current * ignite.current * (3 - 2 * ignite.current);
    const level = stepLamp(index, dt) * lit;
    const t = clock.elapsedTime;
    const f = flicker(t, seed);
    /* The light flickers but holds still: a moving light would need its
       shadows redrawn every frame. */
    if (light.current) light.current.intensity = base * level * (0.82 + 0.18 * f);
    if (flameMat.current) {
      flameMat.current.uniforms.uTime!.value = t;
      flameMat.current.uniforms.uPower!.value = Math.min(1, level * 1.4) * (0.8 + 0.2 * f);
    }
    if (glowMat.current) glowMat.current.uniforms.uPower!.value = level * (0.7 + 0.3 * f);
    glowGlass(glassRef.current, 0.35 * level * f);
    if (knob.current) knob.current.rotation.y = lampLive[index] * Math.PI * 1.5;

    /* Lamp 0 reports for the room: the HTML overlays follow both lamps. */
    if (index === 0) paintOverlays(f);
  });

  /* Click: out / alight. Drag up or down on the lamp or its knob: the wick. */
  const drag = useRef<{ y: number; start: number; moved: boolean } | null>(null);
  const onDown = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    (e.target as unknown as Element).setPointerCapture?.(e.pointerId);
    drag.current = { y: e.clientY, start: lampTargets[index], moved: false };
    document.body.style.cursor = "grabbing";
  };
  const onMove = (e: ThreeEvent<PointerEvent>) => {
    const d = drag.current;
    if (!d) return;
    const dy = d.y - e.clientY;
    if (Math.abs(dy) > 6) d.moved = true;
    if (d.moved) setLampLevel(index, d.start + dy / 180);
  };
  const onUp = (e: ThreeEvent<PointerEvent>) => {
    const d = drag.current;
    drag.current = null;
    (e.target as unknown as Element).releasePointerCapture?.(e.pointerId);
    document.body.style.cursor = "grab";
    if (d && !d.moved) setLampLevel(index, lampTargets[index] > 0.05 ? 0 : 1);
  };

  const phone = isPhone();
  return (
    <group
      position={[x, y, 0]}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerOver={() => (document.body.style.cursor = "grab")}
      onPointerOut={() => (document.body.style.cursor = "")}
    >
      <group rotation={[Math.PI / 2, 0, 0]} scale={u}>
        <primitive object={object} />
      </group>
      {/* The brass wick knob on the side of the tank. */}
      <mesh ref={knob} position={[0.055 * u, -0.01 * u, 0.03 * u]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.012 * u, 0.012 * u, 0.012 * u, 16]} />
        <meshStandardMaterial color="#b88a3a" metalness={0.9} roughness={0.35} />
      </mesh>
      <pointLight
        ref={light}
        color={LAMP_COLOR}
        decay={2}
        distance={0}
        castShadow={castShadow}
        shadow-mapSize-width={phone ? 512 : 1024}
        shadow-mapSize-height={phone ? 512 : 1024}
        shadow-bias={-0.002}
        shadow-normalBias={0.002 * ppm}
        /* The shadow camera's range in world units — which here are pixels.
           Left at three.js's default (0.5–500) it would cut the lamp's
           shadows off 500 px away and leave dark artifacts past that. */
        shadow-camera-near={0.01 * ppm}
        shadow-camera-far={3 * ppm}
        position={[0, 0, flameZ]}
      />
      <Billboard position={[0, 0, flameZ]}>
        <mesh position={[0, 0.006 * u, 0]}>
          <planeGeometry args={[0.018 * u, 0.04 * u]} />
          <shaderMaterial
            ref={flameMat}
            vertexShader={QUAD_VERT}
            fragmentShader={FLAME_FRAG}
            uniforms={{ uTime: { value: 0 }, uSeed: { value: seed }, uPower: { value: 1 } }}
            transparent
            depthWrite={false}
            blending={AdditiveBlending}
          />
        </mesh>
        <mesh>
          <planeGeometry args={[0.24 * u, 0.24 * u]} />
          <shaderMaterial
            ref={glowMat}
            vertexShader={QUAD_VERT}
            fragmentShader={GLOW_FRAG}
            uniforms={{ uPower: { value: 1 } }}
            transparent
            depthWrite={false}
            blending={AdditiveBlending}
          />
        </mesh>
      </Billboard>
    </group>
  );
}

/* ---------------------------------------------------------------------------
 * TECH — runes cut into the desk, glowing
 * ------------------------------------------------------------------------ */

function useRuneTexture(name: keyof typeof RUNES) {
  return useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 96;
    c.height = 160;
    const ctx = c.getContext("2d")!;
    ctx.scale(4, 4);
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 2.2;
    ctx.lineCap = "round";
    ctx.shadowColor = "#fff";
    ctx.shadowBlur = 6;
    ctx.stroke(new Path2D(RUNES[name]));
    const tex = new CanvasTexture(c);
    tex.colorSpace = SRGBColorSpace;
    return tex;
  }, [name]);
}

function GlowRune({
  name,
  x,
  y,
  size,
  phase,
  shown,
}: {
  name: keyof typeof RUNES;
  x: number;
  y: number;
  size: number;
  phase: number;
  shown: boolean;
}) {
  const tex = useRuneTexture(name);
  const mat = useRef<MeshBasicMaterial>(null);
  useFrame(({ clock }) => {
    if (mat.current) mat.current.opacity = 0.3 + 0.7 * Math.max(0, Math.sin(clock.elapsedTime * 1.4 - phase)) ** 2;
  });
  return (
    <mesh position={[x, y, 0.5]} visible={shown}>
      <planeGeometry args={[size * 0.6, size]} />
      <meshBasicMaterial ref={mat} map={tex} color="#8ff0d8" transparent depthWrite={false} blending={AdditiveBlending} />
    </mesh>
  );
}

/** The one coloured light of the room — ALWAYS in the scene, dark unless
    something glows (the Tech chapter's runes, the gate at the end). Three.js
    compiles every material for the number of lights present, so a light
    that came and went would recompile the whole desk mid-turn; this one
    only moves and changes strength. `at` is its world position (z is its
    height, which sets its reach). */
function AccentLight({ at, strength = 1 }: { at: readonly [number, number, number] | null; strength?: number }) {
  const light = useRef<PointLight>(null);
  useFrame(({ clock }) => {
    if (!light.current) return;
    const z = at ? at[2] : 0;
    light.current.intensity = at ? strength * z * z * (0.6 + 0.4 * Math.sin(clock.elapsedTime * 1.4)) : 0;
  });
  return <pointLight ref={light} position={at ? [at[0], at[1], at[2]] : [0, 0, 1]} color="#5fd4b0" decay={2} distance={0} />;
}

/* ---------------------------------------------------------------------------
 * FORTUNE — fog drifting across the desk
 * ------------------------------------------------------------------------ */

const NOISE = /* glsl */ `
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
  }
  float fbm(vec2 p) {
    float v = 0.0, a = 0.5;
    for (int i = 0; i < 5; i++) { v += a * noise(p); p *= 2.0; a *= 0.5; }
    return v;
  }
`;

const FOG_FRAG = /* glsl */ `
  uniform float uTime;
  varying vec2 vUv;
  ${NOISE}
  void main() {
    vec2 p = vUv * vec2(3.0, 2.0);
    float n = fbm(p + vec2(uTime * 0.05, uTime * 0.02) + fbm(p * 1.5 - uTime * 0.03));
    float edge = smoothstep(0.0, 0.25, vUv.x) * smoothstep(1.0, 0.75, vUv.x) * smoothstep(0.0, 0.3, vUv.y) * smoothstep(1.0, 0.6, vUv.y);
    float a = smoothstep(0.35, 0.85, n) * edge * 0.42;
    gl_FragColor = vec4(vec3(0.62, 0.6, 0.66) * a, a);
  }
`;

function Fog({ shown }: { shown: boolean }) {
  const size = useThree((s) => s.size);
  const mat = useRef<ShaderMaterial>(null);
  useFrame(({ clock }) => {
    if (mat.current) mat.current.uniforms.uTime!.value = clock.elapsedTime;
  });
  return (
    <mesh position={[0, 0, 4]} visible={shown}>
      <planeGeometry args={[size.width * 1.2, size.height * 1.1]} />
      <shaderMaterial
        ref={mat}
        vertexShader={QUAD_VERT}
        fragmentShader={FOG_FRAG}
        uniforms={{ uTime: { value: 0 } }}
        transparent
        depthWrite={false}
      />
    </mesh>
  );
}

/* ---------------------------------------------------------------------------
 * THE ENDING — closed book, stone archway, torn paper
 * ------------------------------------------------------------------------ */

/** Ease an object up out of the desk `delay` seconds after it becomes
    active; flat and hidden while it is not. */
function useRise(active: boolean, delay: number, seconds = 1.3) {
  const group = useRef<Group>(null);
  const t0 = useRef<number | null>(null);
  useFrame(({ clock }) => {
    if (!group.current) return;
    if (!active) {
      t0.current = null;
      group.current.visible = false;
      return;
    }
    if (t0.current === null) t0.current = clock.elapsedTime;
    const k = MathUtils.clamp((clock.elapsedTime - t0.current - delay) / seconds, 0, 1);
    const e = 1 - (1 - k) ** 3;
    group.current.scale.set(1, 1, Math.max(e, 0.001));
    group.current.visible = k > 0;
  });
  return group;
}

/** The book, shut at its end: the back board swung over to the left, so it
    lies back-board up with its spine on the RIGHT and the fore-edge on the
    left. A leather slab with page edges, raised bands on the spine and the
    Vegvísir tooled in gold on the board. */
function ClosedBook({ x, y, m, shown }: { x: number; y: number; m: number; shown: boolean }) {
  const [leather, leatherNormal] = useTexture(["/textures/v1/leather_1k.jpg", "/textures/v1/leather_nor_gl_1k.jpg"]);
  const W = 0.215 * m;
  const H = 0.3 * m;
  const D = 0.045 * m;

  const { materials, emblem } = useMemo(() => {
    const tooled = document.createElement("canvas");
    tooled.width = 512;
    tooled.height = 716;
    const g = tooled.getContext("2d")!;
    g.strokeStyle = "#d9b45a";
    g.lineWidth = 3;
    g.strokeRect(30, 30, 452, 656);
    g.lineWidth = 1.5;
    g.strokeRect(44, 44, 424, 628);
    /* The Vegvísir, from the same path data as the cover's SVG. */
    const k = 1.35;
    g.save();
    g.translate(256 - 100 * k, 358 - 100 * k);
    g.scale(k, k);
    g.lineWidth = 3.4;
    g.lineCap = "round";
    g.lineJoin = "round";
    g.shadowColor = "#ffb347";
    g.shadowBlur = 10;
    for (const [d, deg] of VEGVISIR_PATHS) {
      g.save();
      g.translate(100, 100);
      g.rotate(MathUtils.degToRad(deg));
      g.translate(-100, -100);
      g.stroke(new Path2D(d));
      g.restore();
    }
    g.restore();
    const emblemTex = new CanvasTexture(tooled);
    emblemTex.colorSpace = SRGBColorSpace;

    const edge = document.createElement("canvas");
    edge.width = 16;
    edge.height = 256;
    const e = edge.getContext("2d")!;
    for (let i = 0; i < 256; i += 2) {
      e.fillStyle = i % 4 === 0 ? "#cdb888" : "#9c865a";
      e.fillRect(0, i, 16, 2);
    }
    const edgeTex = new CanvasTexture(edge);
    edgeTex.colorSpace = SRGBColorSpace;

    const hide = new MeshStandardMaterial({ map: leather, normalMap: leatherNormal, color: "#7a4a30", roughness: 0.62 });
    const pages = new MeshStandardMaterial({ map: edgeTex, color: "#e8d7b0", roughness: 0.9 });
    /* Box faces: +x spine, −x fore-edge, +y head, −y foot, +z back board
       (facing up), −z front board (on the desk). */
    return {
      materials: [hide, pages, pages, pages, hide, hide],
      emblem: new MeshStandardMaterial({
        map: emblemTex,
        transparent: true,
        metalness: 1,
        roughness: 0.35,
        color: "#f0c96a",
        /* The tooling holds a little of its own glow. */
        emissive: new Color("#ff9a3c"),
        emissiveMap: emblemTex,
        emissiveIntensity: 0.4,
      }),
    };
  }, [leather, leatherNormal]);

  return (
    <group position={[x, y, D / 2]} rotation={[0, 0, MathUtils.degToRad(9)]} visible={shown}>
      <mesh castShadow receiveShadow material={materials}>
        <boxGeometry args={[W, H, D]} />
      </mesh>
      <mesh position={[0, 0, D / 2 + 0.3]} material={emblem}>
        <planeGeometry args={[W * 0.92, H * 0.92]} />
      </mesh>
      {/* Raised bands across the spine. */}
      {[-0.36, -0.18, 0.18, 0.36].map((f) => (
        <mesh key={f} position={[W / 2 + 0.0012 * m, f * H, 0]} castShadow>
          <boxGeometry args={[0.003 * m, 0.007 * m, D * 0.96]} />
          <meshStandardMaterial color="#8a5a22" metalness={0.8} roughness={0.4} />
        </mesh>
      ))}
    </group>
  );
}

const PORTAL_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uHover;
  varying vec2 vUv;
  ${NOISE}
  void main() {
    vec2 uv = vUv;
    /* An arched opening: a rectangle with a round top. */
    vec2 q = vec2((uv.x - 0.5) * 2.0, uv.y);
    float shape = uv.y < 0.72 ? step(abs(q.x), 1.0) : step(length(vec2(q.x, (uv.y - 0.72) / 0.28)), 1.0);
    if (shape < 0.5) discard;
    vec2 d = uv - vec2(0.5, 0.55);
    float r = length(d * vec2(1.0, 0.55));
    float a = atan(d.y, d.x);
    float swirl = fbm(vec2(a * 1.6 + uTime * 0.6 - r * 6.0, r * 5.0 - uTime * 0.4));
    vec3 teal = vec3(0.37, 0.83, 0.69);
    vec3 gold = vec3(0.94, 0.79, 0.42);
    vec3 col = mix(teal * 0.4, teal * 1.4, swirl);
    col = mix(col, gold, smoothstep(0.7, 0.95, swirl) * 0.5);
    col += vec3(1.0) * pow(max(0.0, 1.0 - r * 2.4), 3.0) * (0.8 + 0.6 * uHover);
    gl_FragColor = vec4(col * (0.85 + 0.4 * uHover), 1.0);
  }
`;

/* Dimensions of the arch, in metres (its group is scaled by m). */
const ARCH = { pillarW: 0.042, depth: 0.06, springAt: 0.2, inner: 0.055, outer: 0.097 } as const;
const { pillarW, depth, springAt, inner, outer } = ARCH;

/** An ancient sandstone archway, cut block by block, its gate alight. */
function StoneArch({ x, y, m, active, onEnter }: { x: number; y: number; m: number; active: boolean; onEnter: () => void }) {
  const [map, normalMap, roughnessMap] = useTexture([
    "/textures/v1/stone_diff_1k.jpg",
    "/textures/v1/stone_nor_gl_1k.jpg",
    "/textures/v1/stone_rough_1k.jpg",
  ]);
  const rise = useRise(active, 0.9);
  const portal = useRef<ShaderMaterial>(null);
  const hover = useRef(0);
  const hoverTarget = useRef(0);

  const { blocks, voussoirs, stone, archStone } = useMemo(() => {
    const clone = (t: Texture, r: number) => {
      const c = t.clone();
      c.wrapS = c.wrapT = RepeatWrapping;
      c.repeat.set(r, r);
      c.needsUpdate = true;
      return c;
    };
    const makeStone = (r: number) => {
      const mapC = clone(map, r);
      mapC.colorSpace = SRGBColorSpace;
      return new MeshStandardMaterial({
        map: mapC,
        normalMap: clone(normalMap, r),
        roughnessMap: clone(roughnessMap, r),
        color: "#b8a48a",
        roughness: 1,
      });
    };
    /* Pillars: blocks of slightly different size, set a hair off true —
       dressed stone, laid by hand, weathered. */
    const heights = [0.052, 0.048, 0.05, 0.05];
    const list: { pos: [number, number, number]; size: [number, number, number]; rot: number }[] = [];
    for (const side of [-1, 1]) {
      let z = 0.012;
      heights.forEach((h, i) => {
        const jitter = ((i * 37 + (side + 1) * 11) % 7) / 7 - 0.5;
        list.push({
          pos: [side * (inner + pillarW / 2), 0, z + h / 2],
          size: [pillarW * (0.97 + 0.04 * jitter), depth * (0.96 + 0.05 * jitter), h - 0.002],
          rot: jitter * 0.03,
        });
        z += h;
      });
    }
    /* Voussoirs: seven wedges on a semicircle, extruded through the depth. */
    const wedges: ExtrudeGeometry[] = [];
    const count = 7;
    for (let i = 0; i < count; i += 1) {
      const a0 = Math.PI - (i / count) * Math.PI;
      const a1 = Math.PI - ((i + 1) / count) * Math.PI;
      const gap = 0.012;
      const s = new Shape();
      s.moveTo(Math.cos(a0 - gap) * inner, Math.sin(a0 - gap) * inner);
      s.absarc(0, 0, inner, a0 - gap, a1 + gap, true);
      s.lineTo(Math.cos(a1 + gap) * outer, Math.sin(a1 + gap) * outer);
      s.absarc(0, 0, outer, a1 + gap, a0 - gap, false);
      s.closePath();
      const geo = new ExtrudeGeometry(s, {
        depth,
        bevelEnabled: true,
        bevelSize: 0.002,
        bevelThickness: 0.002,
        bevelSegments: 1,
        curveSegments: 6,
      });
      geo.translate(0, 0, -depth / 2);
      wedges.push(geo);
    }
    /* Box faces map 0..1; the extruded wedges map in metres, so their
       texture repeats many times over to the same grain size. */
    return { blocks: list, voussoirs: wedges, stone: makeStone(1), archStone: makeStone(14) };
  }, [map, normalMap, roughnessMap]);

  /* The HTML ending shows its "summoning" spinner until the gate is out. */
  useEffect(() => {
    if (!active) setPortalReady(false);
  }, [active]);
  useEffect(() => () => setPortalReady(false), []);

  useFrame(({ clock }, dt) => {
    if (!active) return;
    if ((rise.current?.scale.z ?? 0) > 0.5) setPortalReady(true);
    hover.current += (hoverTarget.current - hover.current) * Math.min(1, dt * 6);
    if (portal.current) {
      portal.current.uniforms.uTime!.value = clock.elapsedTime;
      portal.current.uniforms.uHover!.value = hover.current;
    }
  });

  const handlers = {
    onClick: (e: ThreeEvent<MouseEvent>) => {
      if (!active) return;
      e.stopPropagation();
      onEnter();
    },
    onPointerOver: () => {
      if (!active) return;
      hoverTarget.current = 1;
      document.body.style.cursor = "pointer";
    },
    onPointerOut: () => {
      if (!active) return;
      hoverTarget.current = 0;
      document.body.style.cursor = "";
    },
  };

  return (
    <group position={[x, y, 0]} rotation={[0, 0, MathUtils.degToRad(-8)]} scale={m}>
      <group ref={rise}>
        {/* The plinth it stands on. */}
        <mesh position={[0, 0, 0.006]} castShadow receiveShadow material={stone}>
          <boxGeometry args={[(inner + pillarW) * 2 + 0.03, depth + 0.03, 0.012]} />
        </mesh>
        {blocks.map((b, i) => (
          <mesh key={i} position={b.pos} rotation={[0, 0, b.rot]} castShadow receiveShadow material={stone} {...handlers}>
            <boxGeometry args={b.size} />
          </mesh>
        ))}
        {/* The arch, standing up: shapes are drawn in XY, so turn XY → XZ. */}
        <group position={[0, 0, springAt + 0.012]} rotation={[Math.PI / 2, 0, 0]}>
          {voussoirs.map((g, i) => (
            <mesh key={i} geometry={g} castShadow receiveShadow material={archStone} {...handlers} />
          ))}
        </group>
        {/* The gate: the way through to the developer website. */}
        <mesh position={[0, 0, (springAt + 0.012 + inner) / 2 + 0.006]} rotation={[Math.PI / 2, 0, 0]} {...handlers}>
          <planeGeometry args={[inner * 2, springAt + inner + 0.004]} />
          <shaderMaterial
            ref={portal}
            vertexShader={QUAD_VERT}
            fragmentShader={PORTAL_FRAG}
            uniforms={{ uTime: { value: 0 }, uHover: { value: 0 } }}
            side={DoubleSide}
          />
        </mesh>
      </group>
      {/* The gate's light on the stones and the desk is the room's
          AccentLight (Scene), moved here while the book is shut. */}
    </group>
  );
}

/* Torn-paper scraps: the outline is torn by a seeded random walk, so every
   scrap is ragged but the same on every visit. */
function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/** `family` is a CSS font-family list; `style` goes BEFORE the size in the
    canvas font shorthand ("italic 64px …") or the whole value is rejected. */
function useScrapTexture(text: string, style: string, family: string, paper: Texture, seed: number) {
  const [tex, setTex] = useState<CanvasTexture | null>(null);
  useEffect(() => {
    let alive = true;
    void document.fonts.ready.then(() => {
      if (!alive) return;
      const c = document.createElement("canvas");
      c.width = 640;
      c.height = 360;
      const g = c.getContext("2d")!;
      const rnd = seeded(seed);
      /* Tear the outline. */
      const pts: [number, number][] = [];
      const edge = (x0: number, y0: number, x1: number, y1: number, steps: number, amp: number) => {
        for (let i = 0; i < steps; i += 1) {
          const k = i / steps;
          const nx = y1 - y0;
          const ny = x0 - x1;
          const len = Math.hypot(nx, ny);
          const off = (rnd() - 0.5) * amp;
          pts.push([x0 + (x1 - x0) * k + (nx / len) * off, y0 + (y1 - y0) * k + (ny / len) * off]);
        }
      };
      edge(24, 30, 616, 22, 40, 22);
      edge(616, 22, 608, 336, 22, 26);
      edge(608, 336, 30, 342, 40, 22);
      edge(30, 342, 24, 30, 22, 26);
      g.save();
      g.beginPath();
      pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.closePath();
      g.clip();
      g.drawImage(paper.image as CanvasImageSource, rnd() * 200, rnd() * 200, 640, 360, 0, 0, 640, 360);
      /* Age it: darker toward the torn edge. */
      const grad = g.createRadialGradient(320, 180, 60, 320, 180, 360);
      grad.addColorStop(0, "rgba(70,40,15,0)");
      grad.addColorStop(1, "rgba(50,25,8,0.7)");
      g.fillStyle = grad;
      g.fillRect(0, 0, 640, 360);
      /* The ink: iron-gall brown-black. */
      g.fillStyle = "rgba(22,10,4,0.95)";
      g.textAlign = "center";
      g.textBaseline = "middle";
      let size = 72;
      const setFont = () => (g.font = `${style} ${size}px ${family}`.trim());
      setFont();
      while (g.measureText(text).width > 540 && size > 26) {
        size -= 2;
        setFont();
      }
      g.translate(320, 190);
      g.rotate((rnd() - 0.5) * 0.04);
      g.fillText(text, 0, 0);
      g.restore();
      const t = new CanvasTexture(c);
      t.colorSpace = SRGBColorSpace;
      setTex(t);
    });
    return () => {
      alive = false;
    };
  }, [text, style, family, paper, seed]);
  return tex;
}

function Scrap({
  x,
  y,
  m,
  spin,
  text,
  seed,
  active,
  onPress,
}: {
  x: number;
  y: number;
  m: number;
  spin: number;
  text: string;
  seed: number;
  active: boolean;
  onPress: () => void;
}) {
  const paper = useTexture("/textures/v1/paper_1k.jpg");
  const lang = useLang();
  /* The fonts the page itself uses: next/font exposes their real family
     names as CSS variables on <html>. */
  const family = useMemo(() => {
    const css = getComputedStyle(document.documentElement);
    return lang === "my"
      ? css.getPropertyValue("--font-myanmar").trim() || "sans-serif"
      : css.getPropertyValue("--font-cormorant").trim() || "Georgia, serif";
  }, [lang]);
  /* Myanmar has no italic; English is set in italic, as a hand writes. */
  const tex = useScrapTexture(text, lang === "my" ? "" : "italic", family, paper, seed);
  const lift = useRef<Group>(null);
  const target = useRef(0);
  const rise = useRise(active, 1.6, 0.6);
  /* The sheet appears only once its inked texture is drawn: warm it then. */
  useWarmCompile(lift, tex);

  /* A sheet that has been folded and lies not quite flat. */
  const geometry = useMemo(() => {
    const g = new PlaneGeometry(0.12, 0.0675, 12, 6);
    const pos = g.attributes.position!;
    for (let i = 0; i < pos.count; i += 1) {
      const px = pos.getX(i);
      const py = pos.getY(i);
      /* Always above the wood: a wave that dips below zero sinks part of
         the sheet INTO the desk, which then shows through it. */
      pos.setZ(i, 0.0008 + 0.0008 * (1 + Math.cos(px * 40)) + 0.0015 * (py / 0.0675) ** 2);
    }
    g.computeVertexNormals();
    return g;
  }, []);

  useFrame((_, dt) => {
    if (lift.current) {
      const z = lift.current.position.z;
      lift.current.position.z = z + (target.current * 0.012 - z) * Math.min(1, dt * 8);
    }
  });

  if (!tex) return null;
  return (
    <group position={[x, y, 0]} rotation={[0, 0, MathUtils.degToRad(spin)]} scale={m}>
      <group ref={rise}>
        <group ref={lift} position={[0, 0, 0.001]}>
          {/* Casts, but does not receive: a scrap lying in the book's shadow
              would be physically right and impossible to read. */}
          <mesh
            geometry={geometry}
            castShadow
            onClick={(e) => {
              if (!active) return;
              e.stopPropagation();
              onPress();
            }}
            onPointerOver={() => {
              if (!active) return;
              target.current = 1;
              document.body.style.cursor = "pointer";
            }}
            onPointerOut={() => {
              if (!active) return;
              target.current = 0;
              document.body.style.cursor = "";
            }}
          >
            {/* A touch of the lamps' glow held in the paper, so the ink reads
                even at the dark front edge of the desk. */}
            <meshStandardMaterial
              map={tex}
              emissiveMap={tex}
              emissive="#5a3a1c"
              emissiveIntensity={0.9}
              alphaTest={0.5}
              transparent
              roughness={0.95}
              side={DoubleSide}
            />
          </mesh>
        </group>
      </group>
    </group>
  );
}

/* ---------------------------------------------------------------------------
 * WARM-UP — no loading or shader compiling in the middle of a page turn
 * ---------------------------------------------------------------------------
 * A chapter's objects, the first time they appear, would have to download
 * and compile their shaders — a stall of 50 ms or more in the frame a page
 * starts to turn. So once the page is idle, EVERYTHING the desk will ever
 * show is mounted (hidden) and compiled in the background: showing it later
 * only flips `visible`. Each piece compiles itself as it finishes loading
 * (Warmed). The light count and fog never change (AccentLight, the
 * permanent fog), so what is compiled stays valid.
 * ------------------------------------------------------------------------ */

/** True a few seconds after the desk first appears, once the page is idle. */
function useWarm() {
  const [warm, setWarm] = useState(false);
  useEffect(() => {
    let idle = 0;
    const timer = window.setTimeout(() => {
      if ("requestIdleCallback" in window) idle = window.requestIdleCallback(() => setWarm(true), { timeout: 3000 });
      else setWarm(true);
    }, 2500);
    return () => {
      window.clearTimeout(timer);
      if (idle) window.cancelIdleCallback(idle);
    };
  }, []);
  return warm;
}

/** Compile the materials under `ref` — hidden or not — without blocking
    (KHR_parallel_shader_compile), against the room's real lights and fog,
    as soon as they exist. Rerun when `key` changes (a texture that arrives
    late brings its material with it). */
function useWarmCompile(ref: React.RefObject<Object3D | null>, key?: unknown) {
  const get = useThree((s) => s.get);
  useEffect(() => {
    const object = ref.current;
    if (!object) return;
    const { gl, scene, camera } = get();
    void gl.compileAsync(object, camera, scene).catch(() => {});
  }, [get, ref, key]);
}

/** A piece of the desk that compiles itself the moment it has loaded. */
function Warmed({ children }: { children: ReactNode }) {
  const group = useRef<Group>(null);
  useWarmCompile(group);
  return <group ref={group}>{children}</group>;
}

/* ---------------------------------------------------------------------------
 * THE SCENE
 * ------------------------------------------------------------------------ */

/** Ignore anything that fails to load: a missing prop must never take the
    desk down with it. */
class Quiet extends React.Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: Error) {
    console.error("[DeskScene]", error);
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

interface SceneProps {
  mode: DeskMode;
  chapter: ChapterId | null;
  onReadAgain: () => void;
  onLastPage: () => void;
}

function xy(p: readonly [number, number]) {
  return { x: p[0], y: p[1] };
}

function Scene({ mode, chapter, onReadAgain, onLastPage }: SceneProps) {
  const size = useThree((s) => s.size);
  const t = useDict();
  const closed = mode === "closed";
  const { rect, lastPpm } = useCasterRect(closed);
  const phone = isPhone();
  const portrait = size.height > size.width;

  /* Pixels per metre from the book; remembered for the ending, when there
     is no HTML book on screen to measure. */
  const ppm = closed ? lastPpm : rect ? MathUtils.clamp(rect.h / PAGE_METRES, 1400, 3600) : lastPpm;
  const u = ppm * PROP_SCALE;
  const W = (px: number, py: number) => toWorld(px, py, size);
  const warm = useWarm();

  const r: Rect = rect ?? { x: size.width * 0.2, y: size.height * 0.1, w: size.width * 0.6, h: size.height * 0.8 };
  const L = r.x;
  const R = r.x + r.w;
  const T = r.y;
  /* A phone: the page fills the width and leaves a strip of desk below. */
  const strip = !closed && r.w > size.width * 0.8;

  const props: ReactNode[] = [];
  /* Each piece suspends on its own: the gate must not wait on a scrap's
     font, nor a scrap on the gate's stone. */
  const add = (key: string, node: ReactNode) =>
    props.push(
      <Quiet key={key}>
        <Suspense fallback={null}>
          <Warmed>{node}</Warmed>
        </Suspense>
      </Quiet>,
    );

  let lamps: { x: number; y: number; scale: number }[];
  /* Largest footprint a prop may have, in px. */
  let fit = 60;
  let slotA: readonly [number, number] = [0, 0];
  let slotB: readonly [number, number] = [0, 0];

  if (!closed && strip) {
    const top = r.y + r.h;
    const h = Math.max(size.height - top, 40);
    const cy = top + h * 0.5;
    fit = Math.min(h * 0.82, size.width * 0.2);
    /* Lamps a size smaller than the props on the strip: it is the chapter's
       objects the reader should notice here. */
    const lampScale = Math.min(1, (fit * 0.72) / (0.12 * u));
    lamps = [
      { ...xy(W(size.width * 0.09, cy)), scale: lampScale },
      { ...xy(W(size.width * 0.91, cy)), scale: lampScale },
    ];
    fit = Math.min(fit * 1.15, size.width * 0.26);
    slotA = W(size.width * 0.34, cy);
    slotB = W(size.width * 0.66, cy);
  } else if (!closed) {
    const leftX = MathUtils.clamp(L * 0.5, size.width * 0.05, L);
    const rightX = MathUtils.clamp(R + (size.width - R) * 0.5, R, size.width * 0.95);
    const room = Math.min(L, size.width - R);
    fit = Math.max(room * 1.1, 60);
    const lampScale = Math.min(1, fit / (0.14 * u));
    lamps = [
      { ...xy(W(leftX, T + r.h * 0.74)), scale: lampScale },
      { ...xy(W(rightX, T + r.h * 0.74)), scale: lampScale },
    ];
    slotA = W(leftX, T + r.h * 0.34);
    slotB = W(rightX, T + r.h * 0.42);
  } else {
    /* First-person: a lamp to either side of the reader, near enough to
       light the book, the gate and the scraps of paper in front. A portrait
       phone sees a narrow slice of desk, so everything draws in. */
    const m = ppm;
    lamps = portrait
      ? [
          { x: -0.11 * m, y: 0.07 * m, scale: 0.8 / PROP_SCALE },
          { x: 0.115 * m, y: 0.2 * m, scale: 0.8 / PROP_SCALE },
        ]
      : [
          { x: -0.3 * m, y: -0.04 * m, scale: 1 / PROP_SCALE },
          { x: 0.33 * m, y: 0.04 * m, scale: 1 / PROP_SCALE },
        ];
  }
  const sized = (metres: number) => Math.min(1, fit / (metres * u));

  /* Each chapter's objects are mounted when the chapter is reached — or,
     once the desk is warm, all of them, hidden, so none compiles or loads
     mid-turn (WARM-UP below). */
  const on = (ch: ChapterId) => mode === "book" && chapter === ch;
  const mount = (ch: ChapterId) => warm || on(ch);

  if (mount("about")) {
    add("notebook", <Prop name="binder_notebook" x={slotA[0]} y={slotA[1]} ppm={ppm} spin={82} scale={sized(0.2)} shown={on("about")} />);
    add("watch", <Prop name="vintage_pocket_watch" x={slotB[0]} y={slotB[1]} ppm={ppm} flat spin={-24} scale={Math.min(1.4, sized(0.07))} shown={on("about")} />);
  }
  if (mount("adventure")) {
    add("elephant", <Prop name="carved_wooden_elephant" x={slotA[0]} y={slotA[1]} ppm={ppm} spin={-30} scale={Math.min(1.6, sized(0.11))} shown={on("adventure")} />);
    add("magnifier", <Prop name="magnifying_glass_01" x={slotB[0]} y={slotB[1]} ppm={ppm} flat spin={-20} scale={sized(0.14)} shown={on("adventure")} />);
  }
  if (mount("art")) {
    add("bust", <Prop name="marble_bust_01" x={slotA[0]} y={slotA[1]} ppm={ppm} scale={Math.min(0.42, sized(0.3))} spin={20} shown={on("art")} />);
    add("statue", <Prop name="gothic_statue" x={slotB[0]} y={slotB[1]} ppm={ppm} scale={Math.min(0.14, sized(1.6))} spin={-15} shown={on("art")} />);
  }
  let accent: readonly [number, number, number] | null = null;
  let accentStrength = 1;
  if (mount("tech")) {
    const shown = on("tech");
    add("compass", <Prop name="seadogs_compass" x={slotB[0]} y={slotB[1]} ppm={ppm} scale={Math.min(1.6, sized(0.16))} spin={-20} shown={shown} />);
    const runes: (keyof typeof RUNES)[] = ["raidho", "kenaz", "gebo", "dagaz", "perthro", "ansuz"];
    if (strip) {
      runes.slice(0, 3).forEach((name, i) => {
        add(`rune-${name}`, <GlowRune name={name} x={slotA[0] + (i - 1) * fit * 0.4} y={slotA[1]} size={fit * 0.5} phase={i * 0.6} shown={shown} />);
      });
    } else {
      const leftX = MathUtils.clamp(L * 0.5, size.width * 0.05, L);
      runes.forEach((name, i) => {
        const p = W(leftX, T + r.h * (0.14 + i * 0.075));
        add(`rune-${name}`, <GlowRune name={name} x={p[0]} y={p[1]} size={Math.min(0.05 * u, fit * 0.55)} phase={i * 0.6} shown={shown} />);
      });
    }
    if (shown) accent = [slotA[0], slotA[1], (strip ? 0.1 : 0.12) * u];
  }
  if (mount("fortune")) {
    add("goblets", <Prop name="brass_goblets" x={slotA[0]} y={slotA[1]} ppm={ppm} scale={Math.min(0.7, sized(0.45))} spin={100} shown={on("fortune")} />);
    add("fog", <Fog shown={on("fortune")} />);
  }

  if (warm || closed) {
    const m = ppm;
    const book = portrait ? [-0.045 * m, -0.02 * m] : [-0.13 * m, 0];
    const arch = portrait ? [0.05 * m, 0.14 * m] : [0.15 * m, 0.08 * m];
    const scraps = portrait
      ? [
          [-0.05 * m, -0.215 * m, 7],
          [0.055 * m, -0.235 * m, -5],
        ]
      : [
          [-0.1 * m, -0.165 * m, 6],
          [0.07 * m, -0.18 * m, -4],
        ];
    add("closed-book", <ClosedBook x={book[0]!} y={book[1]!} m={m} shown={closed} />);
    add(
      "arch",
      <StoneArch
        x={arch[0]!}
        y={arch[1]!}
        m={m}
        active={closed}
        onEnter={() => window.open(DEVELOPER_PORTAL.href, "_blank", "noopener,noreferrer")}
      />,
    );
    add("scrap-again", <Scrap x={scraps[0]![0]!} y={scraps[0]![1]!} spin={scraps[0]![2]!} m={m} text={t.closed.readAgain} seed={11} active={closed} onPress={onReadAgain} />);
    add("scrap-last", <Scrap x={scraps[1]![0]!} y={scraps[1]![1]!} spin={scraps[1]![2]!} m={m} text={t.closed.lastPage} seed={29} active={closed} onPress={onLastPage} />);
    /* The gate's glow: a little in front of the arch, turned with it. */
    if (closed) {
      const a = MathUtils.degToRad(-8);
      accent = [arch[0]! + 0.05 * m * Math.sin(a), arch[1]! - 0.05 * m * Math.cos(a), 0.12 * m];
      accentStrength = 1.4;
    }
  }

  return (
    <>
      <FrameDriver phone={phone} />
      <CameraRig mode={mode} ppm={ppm} portrait={portrait} />
      {/* Fog only matters in the ending, but it is always attached — pushed
          out of reach overhead — because adding it later would recompile
          every material in the room. */}
      <fog attach="fog" args={["#050302", closed ? 0.7 * ppm : 1e9, closed ? 2.2 * ppm : 2e9]} />
      <AccentLight at={accent} strength={accentStrength} />
      {/* A dark room, but not a black one: a little bounce off the walls
          keeps the far wood and the book's edges readable. */}
      <ambientLight intensity={0.045} color="#9a8474" />
      <hemisphereLight args={["#3a2e3c", "#1c1008", 0.07]} />
      <Suspense fallback={null}>
        <Desk ppm={ppm} big={closed} />
      </Suspense>
      {rect && !closed ? <BookShadow rect={rect} ppm={ppm} /> : null}
      {/* No lamps until the book has been measured (or the book is shut and
          the ending lays them out): they appear where they belong, never
          somewhere else first. */}
      <Quiet>
        <Suspense fallback={null}>
          {(rect || closed ? lamps : []).map((l, i) => (
            <Lamp
              key={i}
              index={i as 0 | 1}
              x={l.x}
              y={l.y}
              ppm={ppm}
              scale={l.scale}
              castShadow={i === 0 || !phone}
            />
          ))}
        </Suspense>
      </Quiet>
      <Suspense fallback={null}>{props}</Suspense>
    </>
  );
}

export default function DeskScene(props: SceneProps) {
  const phone = isPhone();
  const [dpr, setDpr] = useState(() => (phone ? 1 : Math.min(1.5, typeof window !== "undefined" ? window.devicePixelRatio : 1)));
  return (
    <Canvas
      className="desk-canvas"
      style={{ position: "fixed", inset: 0, zIndex: 0 }}
      frameloop="demand"
      dpr={dpr}
      shadows={{ type: PCFShadowMap }}
      gl={{ antialias: !phone, alpha: false, powerPreference: "default" }}
      camera={{ fov: FOV_TOP, position: [0, 0, 2000] }}
      onCreated={({ gl }) => {
        gl.setClearColor("#050302");
        /* A touch over neutral exposure: the lamps' falloff reaches further
           before it sinks into the dark. */
        gl.toneMappingExposure = 1.22;
      }}
    >
      {/* A desktop GPU that cannot hold the frame rate renders at 1×. (Not
          on phones: they already run at 1× and deliberately at 30 fps.) */}
      {phone ? null : <PerformanceMonitor onDecline={() => setDpr(1)} />}
      <Scene {...props} />
    </Canvas>
  );
}

/* Warm the cache for the always-present pieces — and, once the page is
   idle, for the ending's stone, leather and paper, so the gate is not held
   up downloading them when the book is shut. */
if (typeof window !== "undefined") {
  useGLTF.preload(MODEL("lantern_01"), DRACO);
  const warm = () =>
    useTexture.preload([
      "/textures/v1/stone_diff_1k.jpg",
      "/textures/v1/stone_nor_gl_1k.jpg",
      "/textures/v1/stone_rough_1k.jpg",
      "/textures/v1/leather_1k.jpg",
      "/textures/v1/leather_nor_gl_1k.jpg",
      "/textures/v1/paper_1k.jpg",
    ]);
  if ("requestIdleCallback" in window) window.requestIdleCallback(warm, { timeout: 6000 });
  else setTimeout(warm, 3000);
}

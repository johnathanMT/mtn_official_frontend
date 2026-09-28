"use client";

/**
 * ============================================================================
 *  DESK SCENE — the real table the book lies on
 * ============================================================================
 *
 *  A WebGL flat-lay, shot from straight above, behind every other layer:
 *
 *    desk     a physically based wood surface — photographed albedo, normal
 *             and roughness maps (Poly Haven "wood_table_worn", CC0)
 *    light    candles: scanned wooden candlesticks (Poly Haven, CC0), a wax
 *             candle, a shader flame, and a warm point light each. The
 *             lights flicker from layered noise and the flame jitters, so the
 *             shadows they cast breathe the way candle shadows do. The room
 *             has almost no ambient light: it is dark except where they reach.
 *    shadow   an invisible slab the exact size of the book on screen casts
 *             a real soft shadow onto the wood, as does every prop.
 *    props    scanned objects per chapter (Poly Haven, CC0; Draco + WebP in
 *             public/models/desk/v1): notebook and pocket watch, magnifier
 *             and lantern, bust and statue, compass with runes cut into the
 *             desk glowing, goblets in drifting fog.
 *
 *  The book itself stays HTML above this canvas — its pages are live (links,
 *  reels, text you can select). To tie the two together, the candle flicker
 *  computed here also drives the warm light overlay on the pages
 *  (registerLightOverlay), so book and desk are lit by the same flames.
 *
 *  SCALE. The camera looks straight down with a long lens (fov 18°), placed
 *  so that one world unit on the desk is exactly one CSS pixel — the HTML
 *  book and the WebGL desk share a coordinate system. Real-world sizes
 *  (metres) are converted with `ppm`, pixels per metre, derived from the
 *  book's height on screen: a page is 30 cm.
 * ============================================================================
 */

import * as React from "react";
import { Suspense, useMemo, useRef, useState, type ReactNode } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Billboard, PerspectiveCamera, useGLTF, useTexture } from "@react-three/drei";
import {
  AdditiveBlending,
  CanvasTexture,
  Color,
  MathUtils,
  PCFShadowMap,
  RepeatWrapping,
  SRGBColorSpace,
  type Group,
  type MeshBasicMaterial,
  type Mesh,
  type PointLight,
  type ShaderMaterial,
} from "three";

import { RUNES } from "@/components/mystic/Rune";
import type { ChapterId } from "@/config/navigation";

/* ---------------------------------------------------------------------------
 * CONSTANTS
 * ------------------------------------------------------------------------ */

const MODEL = (name: string) => `/models/desk/v1/${name}.glb`;
const DRACO = "/draco/";

/* A long lens: tall objects near the screen edge are pushed outward by
   perspective much less than with a wide one, so candle flames stay where
   they are placed instead of sliding off the edge of the screen. */
const FOV = 12;
/** A page is this tall in real life — the yardstick for every prop. */
const PAGE_METRES = 0.3;
/** Props are drawn a little under life size so they fit the desk margins. */
const PROP_SCALE = 0.72;
const CANDLE_COLOR = new Color("#ff9446");
const CANDLE_SCALE = 0.62;

export type DeskMode = "intro" | "book" | "closed";

/* ---------------------------------------------------------------------------
 * LIGHT BUS — the flicker, shared with the HTML page overlay
 * ------------------------------------------------------------------------ */

const overlays = new Set<HTMLElement>();

/** Let an HTML element's opacity follow the candle flicker. */
export function registerLightOverlay(el: HTMLElement | null) {
  if (!el) return () => {};
  overlays.add(el);
  return () => overlays.delete(el);
}

/** Layered sines — cheap, smooth, never repeating in a way the eye catches. */
function flicker(t: number, seed: number) {
  const base =
    0.62 +
    0.16 * Math.sin(t * 7.3 + seed) +
    0.09 * Math.sin(t * 13.7 + seed * 2.1) +
    0.05 * Math.sin(t * 23.1 + seed * 3.7);
  /* An occasional gust: a sharper dip every few seconds. */
  const gust = Math.max(0, Math.sin(t * 0.9 + seed * 5)) ** 12 * 0.25;
  return MathUtils.clamp(base - gust, 0.2, 1);
}

/* ---------------------------------------------------------------------------
 * LAYOUT — where the book (or the closed book) is on screen
 * ------------------------------------------------------------------------ */

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

const PRIORITY: Record<string, number> = { intro: 3, end: 2, book: 1 };

/** The visible element marked data-desk-caster with the highest priority. */
function readCaster(): Rect | null {
  let best: { rect: Rect; p: number } | null = null;
  document.querySelectorAll<HTMLElement>("[data-desk-caster]").forEach((el) => {
    const r = el.getBoundingClientRect();
    if (r.width < 4 || r.height < 4) return;
    if (getComputedStyle(el).visibility === "hidden") return;
    const p = PRIORITY[el.dataset.deskCaster ?? ""] ?? 0;
    if (!best || p > best.p) best = { rect: { x: r.left, y: r.top, w: r.width, h: r.height }, p };
  });
  return best ? (best as { rect: Rect }).rect : null;
}

/** Screen pixels (top-left origin) → world units on the desk (centred, y up). */
function toWorld(px: number, py: number, size: { width: number; height: number }) {
  return [px - size.width / 2, size.height / 2 - py] as const;
}

function useCasterRect() {
  const [rect, setRect] = useState<Rect | null>(null);
  const last = useRef<Rect | null>(null);
  const tick = useRef(0);
  useFrame(() => {
    /* Every few frames is plenty — and cheap: one rect read. */
    tick.current = (tick.current + 1) % 6;
    if (tick.current !== 0) return;
    const r = readCaster();
    const l = last.current;
    const moved =
      !r !== !l ||
      (r && l && (Math.abs(r.x - l.x) > 1 || Math.abs(r.y - l.y) > 1 || Math.abs(r.w - l.w) > 1 || Math.abs(r.h - l.h) > 1));
    if (moved) {
      last.current = r;
      setRect(r);
    }
  });
  return rect;
}

/* ---------------------------------------------------------------------------
 * CAMERA — straight down, one unit = one CSS pixel at the desk
 * ------------------------------------------------------------------------ */

function Rig() {
  const size = useThree((s) => s.size);
  const d = size.height / 2 / Math.tan(MathUtils.degToRad(FOV / 2));
  /* Looking straight down −Z from the desk's centre, screen-up = +Y. */
  return <PerspectiveCamera makeDefault fov={FOV} near={d * 0.2} far={d * 2} position={[0, 0, d]} />;
}

/* ---------------------------------------------------------------------------
 * THE DESK
 * ------------------------------------------------------------------------ */

function Desk({ ppm }: { ppm: number }) {
  const size = useThree((s) => s.size);
  const hi = size.width * (typeof window !== "undefined" ? window.devicePixelRatio : 1) > 1600;
  const k = hi ? "2k" : "1k";
  const [map, normalMap, roughnessMap] = useTexture([
    `/textures/v1/desk_diff_${k}.jpg`,
    `/textures/v1/desk_nor_gl_${k}.jpg`,
    `/textures/v1/desk_rough_${k}.jpg`,
  ]);
  const w = size.width * 1.4;
  const h = size.height * 1.4;
  /* One texture tile covers ~1.1 m of real table. Tiling is set through
     R3F's pierced props (map-repeat …) so React owns the mutation. */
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
        color="#6f5a48"
      />
    </mesh>
  );
}

/** The book's footprint: invisible, but it casts the book's shadow. */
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

function Prop({
  name,
  x,
  y,
  ppm,
  scale = 1,
  spin = 0,
  flat = false,
  castShadow = true,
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
  /** Candlesticks do not: their dish would ring their own flame in shadow. */
  castShadow?: boolean;
}) {
  const { scene } = useGLTF(MODEL(name), DRACO);
  const object = useMemo(() => {
    const clone = scene.clone(true);
    clone.traverse((o) => {
      const m = o as Mesh;
      if (m.isMesh) {
        m.castShadow = castShadow;
        m.receiveShadow = true;
      }
    });
    return clone;
  }, [scene, castShadow]);
  const s = ppm * PROP_SCALE * scale;
  return (
    <group position={[x, y, 0]} rotation={[0, 0, MathUtils.degToRad(spin)]}>
      {/* Models are Y-up; the desk's up is +Z (toward the camera). */}
      <group rotation={[flat ? 0 : Math.PI / 2, 0, 0]} scale={s}>
        <primitive object={object} />
      </group>
    </group>
  );
}

/* ---------------------------------------------------------------------------
 * CANDLE — scanned candlestick, wax candle, shader flame, flickering light
 * ------------------------------------------------------------------------ */

const FLAME_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

/* A teardrop of light: white-hot core, orange body, a faint blue root; its
   outline wobbles with time so no two frames are the same flame. */
const FLAME_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uSeed;
  uniform float uPower;
  varying vec2 vUv;
  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float t = uTime * 6.0 + uSeed;
    p.x += sin(p.y * 3.0 + t) * 0.08 * (p.y + 1.0);
    float body = 1.0 - smoothstep(0.0, 1.0, length(vec2(p.x * 2.2, (p.y + 0.35) * (p.y > -0.35 ? 0.9 : 2.2))));
    float core = 1.0 - smoothstep(0.0, 0.55, length(vec2(p.x * 3.2, (p.y + 0.45) * 1.6)));
    vec3 col = mix(vec3(1.0, 0.45, 0.1), vec3(1.0, 0.85, 0.55), core);
    col = mix(col, vec3(0.35, 0.55, 1.0), smoothstep(-0.55, -0.85, p.y) * 0.6);
    float a = clamp(body * 1.4, 0.0, 1.0) * uPower;
    gl_FragColor = vec4(col * a, a);
  }
`;

const GLOW_FRAG = /* glsl */ `
  uniform float uPower;
  varying vec2 vUv;
  void main() {
    float d = length(vUv * 2.0 - 1.0);
    float a = pow(max(0.0, 1.0 - d), 2.2) * 0.8 * uPower;
    gl_FragColor = vec4(vec3(1.0, 0.62, 0.28) * a, a);
  }
`;

function Candle({
  x,
  y,
  ppm,
  seed,
  castShadow,
}: {
  x: number;
  y: number;
  ppm: number;
  seed: number;
  castShadow: boolean;
}) {
  const light = useRef<PointLight>(null);
  const flame = useRef<Group>(null);
  const flameMat = useRef<ShaderMaterial>(null);
  const glowMat = useRef<ShaderMaterial>(null);
  /* The candlestick is drawn a little smaller than the other props: from
     straight above, its wide base would otherwise dominate the margin. */
  const u = ppm * PROP_SCALE * CANDLE_SCALE;
  const holder = 0.22 * u;
  const wax = 0.075 * u;
  const flameZ = holder + wax + 0.012 * u;
  /* Physically based falloff (1/r²) in pixel units, so intensity scales with
     ppm². Tuned so the desk is lit warmly within ~25 cm of a flame and has
     sunk to near-black by ~60 cm — one candle's worth of room. */
  const base = 0.06 * ppm * ppm;

  const uniforms = useMemo(
    () => ({
      flame: { uTime: { value: 0 }, uSeed: { value: seed }, uPower: { value: 1 } },
      glow: { uPower: { value: 1 } },
    }),
    [seed],
  );

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const f = flicker(t, seed);
    if (light.current) {
      light.current.intensity = base * (0.55 + 0.45 * f);
      /* The flame sways; its light — and every shadow — sways with it. */
      light.current.position.set(Math.sin(t * 2.3 + seed) * 0.004 * u, Math.cos(t * 1.7 + seed) * 0.004 * u, flameZ);
    }
    if (flame.current) flame.current.scale.set(1, 0.85 + 0.25 * f, 1);
    const fm = flameMat.current;
    if (fm) {
      fm.uniforms.uTime!.value = t;
      fm.uniforms.uPower!.value = 0.75 + 0.25 * f;
    }
    if (glowMat.current) glowMat.current.uniforms.uPower!.value = 0.6 + 0.4 * f;
    if (seed === 1) {
      const o = String(0.7 + 0.3 * f);
      overlays.forEach((el) => (el.style.opacity = o));
    }
  });

  return (
    <group position={[x, y, 0]}>
      <Prop name="wooden_candlestick" x={0} y={0} ppm={ppm} scale={CANDLE_SCALE} castShadow={false} />
      {/* The candle: beeswax, a little translucent-looking at the top. */}
      <mesh position={[0, 0, holder + wax / 2]} rotation={[Math.PI / 2, 0, 0]} receiveShadow>
        <cylinderGeometry args={[0.011 * u, 0.012 * u, wax, 24]} />
        <meshStandardMaterial color="#e9d9b5" roughness={0.55} emissive="#ff8a3a" emissiveIntensity={0.12} />
      </mesh>
      <pointLight
        ref={light}
        color={CANDLE_COLOR}
        decay={2}
        distance={0}
        castShadow={castShadow}
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-bias={-0.002}
        shadow-radius={6}
        position={[0, 0, flameZ]}
      />
      <Billboard position={[0, 0, flameZ]}>
        <group ref={flame}>
          <mesh position={[0, 0.02 * u, 0]}>
            <planeGeometry args={[0.032 * u, 0.075 * u]} />
            <shaderMaterial
              ref={flameMat}
              vertexShader={FLAME_VERT}
              fragmentShader={FLAME_FRAG}
              uniforms={uniforms.flame}
              transparent
              depthWrite={false}
              blending={AdditiveBlending}
            />
          </mesh>
        </group>
        <mesh>
          <planeGeometry args={[0.26 * u, 0.26 * u]} />
          <shaderMaterial
            ref={glowMat}
            vertexShader={FLAME_VERT}
            fragmentShader={GLOW_FRAG}
            uniforms={uniforms.glow}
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

function GlowRune({ name, x, y, size, phase }: { name: keyof typeof RUNES; x: number; y: number; size: number; phase: number }) {
  const tex = useRuneTexture(name);
  const mat = useRef<MeshBasicMaterial>(null);
  useFrame(({ clock }) => {
    if (mat.current) mat.current.opacity = 0.35 + 0.65 * Math.max(0, Math.sin(clock.elapsedTime * 1.4 - phase)) ** 2;
  });
  return (
    <mesh position={[x, y, 0.5]}>
      <planeGeometry args={[size * 0.6, size]} />
      <meshBasicMaterial
        ref={mat}
        map={tex}
        color="#8ff0d8"
        transparent
        depthWrite={false}
        blending={AdditiveBlending}
      />
    </mesh>
  );
}

function RuneLight({ x, y, z }: { x: number; y: number; z: number }) {
  const light = useRef<PointLight>(null);
  useFrame(({ clock }) => {
    if (light.current) light.current.intensity = z * z * (0.6 + 0.4 * Math.sin(clock.elapsedTime * 1.4));
  });
  return <pointLight ref={light} position={[x, y, z]} color="#5fd4b0" decay={2} distance={0} />;
}

/* ---------------------------------------------------------------------------
 * FORTUNE — fog drifting across the desk
 * ------------------------------------------------------------------------ */

const FOG_FRAG = /* glsl */ `
  uniform float uTime;
  varying vec2 vUv;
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
  void main() {
    vec2 p = vUv * vec2(3.0, 2.0);
    float n = fbm(p + vec2(uTime * 0.05, uTime * 0.02) + fbm(p * 1.5 - uTime * 0.03));
    float edge = smoothstep(0.0, 0.25, vUv.x) * smoothstep(1.0, 0.75, vUv.x) * smoothstep(0.0, 0.3, vUv.y) * smoothstep(1.0, 0.6, vUv.y);
    float a = smoothstep(0.35, 0.85, n) * edge * 0.42;
    gl_FragColor = vec4(vec3(0.62, 0.6, 0.66) * a, a);
  }
`;

function Fog() {
  const size = useThree((s) => s.size);
  const uniforms = useMemo(() => ({ uTime: { value: 0 } }), []);
  const mat = useRef<ShaderMaterial>(null);
  useFrame(({ clock }) => {
    if (mat.current) mat.current.uniforms.uTime!.value = clock.elapsedTime;
  });
  return (
    <mesh position={[0, 0, 4]}>
      <planeGeometry args={[size.width * 1.2, size.height * 1.1]} />
      <shaderMaterial
        ref={mat}
        vertexShader={FLAME_VERT}
        fragmentShader={FOG_FRAG}
        uniforms={uniforms}
        transparent
        depthWrite={false}
      />
    </mesh>
  );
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

function Scene({ mode, chapter }: { mode: DeskMode; chapter: ChapterId | null }) {
  const size = useThree((s) => s.size);
  const rect = useCasterRect();
  const r: Rect = rect ?? { x: size.width * 0.2, y: size.height * 0.1, w: size.width * 0.6, h: size.height * 0.8 };

  /* Pixels per metre from the book: in the intro and at the end the rect is
     the closed book (one page wide), in the book it is the open spread. */
  const ppm = MathUtils.clamp(r.h / PAGE_METRES, 1400, 3600);
  const u = ppm * PROP_SCALE;
  const W = (px: number, py: number) => toWorld(px, py, size);

  const L = r.x;
  const R = r.x + r.w;
  const T = r.y;

  /* Everything is placed in the margins actually visible around the book —
     measured on screen, not assumed — so nothing slides off the edge. */
  const leftX = MathUtils.clamp(L * 0.5, size.width * 0.05, L);
  const rightX = MathUtils.clamp(R + (size.width - R) * 0.5, R, size.width * 0.95);
  const room = Math.min(L, size.width - R);
  /* How big a prop may be, in "u" (its native metres × u = px): about the
     width of the margin. */
  const fit = Math.max(room * 1.1, 60);

  /* Two candles in front of the book, one in each margin, low down: warm
     light rakes up across the pages and throws the book's shadow away. */
  const c1 = W(leftX, T + r.h * 0.74);
  const c2 = W(rightX, T + r.h * 0.74);
  /* Each prop stands just above its candle, like a still life — close
     enough to the flame to be lit by it. */
  const slotA = (dy = 0) => W(leftX, T + r.h * (0.34 + dy));
  const slotB = (dy = 0) => W(rightX, T + r.h * (0.42 + dy));
  /* Scale for a prop whose widest footprint is `metres`, so it fits `fit`. */
  const sized = (metres: number) => Math.min(1, fit / (metres * u));

  const props: ReactNode[] = [];
  const add = (key: string, node: ReactNode) => props.push(<Quiet key={key}>{node}</Quiet>);

  if (mode === "book" && chapter === "about") {
    const a = slotA();
    const b = slotB();
    add("notebook", <Prop name="binder_notebook" x={a[0]} y={a[1]} ppm={ppm} spin={82} scale={sized(0.2)} />);
    add("watch", <Prop name="vintage_pocket_watch" x={b[0]} y={b[1]} ppm={ppm} flat spin={-24} scale={Math.min(1.4, sized(0.07))} />);
  }
  if (mode === "book" && chapter === "adventure") {
    const a = slotA();
    const b = slotB();
    add("lantern", <Prop name="lantern_01" x={a[0]} y={a[1]} ppm={ppm} scale={sized(0.13)} />);
    add("magnifier", <Prop name="magnifying_glass_01" x={b[0]} y={b[1]} ppm={ppm} flat spin={-20} scale={sized(0.14)} />);
  }
  if (mode === "book" && chapter === "art") {
    const a = slotA();
    const b = slotB();
    add("bust", <Prop name="marble_bust_01" x={a[0]} y={a[1]} ppm={ppm} scale={Math.min(0.42, sized(0.3))} spin={20} />);
    add("statue", <Prop name="gothic_statue" x={b[0]} y={b[1]} ppm={ppm} scale={Math.min(0.14, sized(1.6))} spin={-15} />);
  }
  if (mode === "book" && chapter === "tech") {
    const a = slotB();
    add("compass", <Prop name="seadogs_compass" x={a[0]} y={a[1]} ppm={ppm} scale={Math.min(1.6, sized(0.16))} spin={-20} />);
    const runes: (keyof typeof RUNES)[] = ["raidho", "kenaz", "gebo", "dagaz", "perthro", "ansuz"];
    runes.forEach((name, i) => {
      const p = W(leftX, T + r.h * (0.14 + i * 0.075));
      add(`rune-${name}`, <GlowRune name={name} x={p[0]} y={p[1]} size={Math.min(0.05 * u, fit * 0.55)} phase={i * 0.6} />);
    });
    const l = W(leftX, T + r.h * 0.34);
    add("rune-light", <RuneLight x={l[0]} y={l[1]} z={0.12 * u} />);
  }
  if (mode === "book" && chapter === "fortune") {
    const a = slotA();
    add("goblets", <Prop name="brass_goblets" x={a[0]} y={a[1]} ppm={ppm} scale={Math.min(0.7, sized(0.45))} spin={100} />);
    add("fog", <Fog />);
  }
  if (mode === "closed") {
    /* The portal's light spilling across the desk. */
    const p = size.width > size.height ? W(size.width * 0.7, size.height * 0.5) : W(size.width * 0.5, size.height * 0.72);
    add("portal-light", <RuneLight x={p[0]} y={p[1]} z={0.25 * u} />);
  }

  return (
    <>
      <Rig />
      {/* A dark room: almost nothing but the candles. */}
      <ambientLight intensity={0.018} color="#8a7a70" />
      <hemisphereLight args={["#2a2230", "#120a06", 0.025]} />
      <Suspense fallback={null}>
        <Desk ppm={ppm} />
      </Suspense>
      {rect ? <BookShadow rect={rect} ppm={ppm} /> : null}
      <Quiet>
        <Suspense fallback={null}>
          <Candle x={c1[0]} y={c1[1]} ppm={ppm} seed={1} castShadow />
          <Candle x={c2[0]} y={c2[1]} ppm={ppm} seed={2.7} castShadow={false} />
        </Suspense>
      </Quiet>
      <Suspense fallback={null}>{props}</Suspense>
    </>
  );
}

export default function DeskScene({ mode, chapter }: { mode: DeskMode; chapter: ChapterId | null }) {
  return (
    <Canvas
      className="desk-canvas"
      style={{ position: "fixed", inset: 0, zIndex: 0, pointerEvents: "none" }}
      dpr={[1, 1.5]}
      shadows={{ type: PCFShadowMap }}
      gl={{ antialias: true, alpha: false, powerPreference: "default" }}
      camera={{ fov: FOV, position: [0, 0, 2000] }}
      onCreated={({ gl }) => {
        gl.setClearColor("#050302");
      }}
    >
      <Scene mode={mode} chapter={chapter} />
    </Canvas>
  );
}

/* Warm the cache for the always-present pieces. */
if (typeof window !== "undefined") {
  useGLTF.preload(MODEL("wooden_candlestick"), DRACO);
}

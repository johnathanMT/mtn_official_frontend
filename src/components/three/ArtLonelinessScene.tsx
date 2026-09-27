"use client";

/**
 * ============================================================================
 *  ART — LONELINESS SCENE  ·  solitude, expanse, melancholy hope
 * ============================================================================
 *
 *  A vast desert that shears off into a calm, apparently endless sea. Dry
 *  trees stitch the waterline. Inland, one mountain. At the largest tree a
 *  figure so small it is almost a mark on the sand — loneliness as scale.
 *
 *  Day: moody blue, a large sun, drifting clouds, kites leaving the tree
 *  for the horizon, butterflies. Night: near-black sky, dense stars, a cool
 *  moon, sage fireflies. Kites vanish after dusk.
 *
 *  One unit is one metre. useGrounded() scales every GLB to a target height.
 *  Props stand on duneHeight(), not y=0. Each model is fenced with Suspense
 *  and an error boundary. Day/night starts from local time; the overlay
 *  toggle overrides it, and the change plays as a sunset / moonrise.
 *
 *  PERFORMANCE CONTRACT
 *    - A quality tier is picked once from the device (QUALITY below). Phones
 *      and low-core machines get a lighter shadow map, fewer stars and a
 *      coarser desert; PerformanceMonitor then trims DPR live if FPS sags.
 *    - The render loop stops whenever the canvas is off screen.
 *    - Only the tree, figure and raft cast shadows. They land on SandShadows,
 *      a shadow-only skin laid over the dunes, because the desert's custom
 *      shader cannot receive shadows itself.
 *
 *  INPUT CONTRACT — the canvas must never trap page scroll.
 *    - Mouse: drag always orbits; the wheel only zooms after a click inside
 *      the scene, and stops again when the pointer leaves.
 *    - Touch: the canvas is inert until "Explore" is tapped, so a finger
 *      swiping down the page scrolls the page.
 * ============================================================================
 */

import * as React from "react";
import {
  Suspense,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import {
  Float,
  OrbitControls,
  PerformanceMonitor,
  PerspectiveCamera,
  Sky,
  Sparkles,
  Stars,
  useGLTF,
  useProgress,
} from "@react-three/drei";
import {
  ACESFilmicToneMapping,
  AdditiveBlending,
  Box3,
  Color,
  DoubleSide,
  Group,
  InstancedMesh,
  MathUtils,
  Object3D,
  PlaneGeometry,
  UniformsLib,
  UniformsUtils,
  Vector3,
  type AmbientLight,
  type BoxGeometry,
  type Mesh,
  type DirectionalLight,
  type FogExp2,
  type PerspectiveCamera as ThreePerspectiveCamera,
  type PointLight,
  ShaderMaterial,
  type ShaderMaterialParameters,
  type ShadowMaterial,
} from "three";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Moon, Sun } from "lucide-react";
import { MEDIA } from "@/config/mediaControl";

/* ===========================================================================
 * ASSETS — all local, Draco-compressed, under public/models/art/v1/
 * ======================================================================== */

/** Self-hosted Draco decoder — see public/draco/. Every model needs it. */
const DRACO_PATH = "/draco/";

const ASSETS = MEDIA.artScene;

/* ===========================================================================
 * QUALITY TIER — decided once, from the device, before the first frame
 * ======================================================================== */

type Quality = {
  /** DPR range PerformanceMonitor may move within. */
  dpr: readonly [number, number];
  shadowMap: number;
  /** Must divide DESERT_SPAN evenly enough to keep SandShadows on-lattice. */
  desertSegments: number;
  stars: number;
  motes: number;
  sparkles: number;
  /** Drifting mist banks. Each is one large transparent quad — overdraw. */
  mist: number;
};

const QUALITY: Record<"low" | "high", Quality> = {
  /* Phones render at 2–3× DPR natively; 1.5 is already sharp at arm's
     length and is roughly half the fill cost of 2. */
  low: { dpr: [1, 1.5], shadowMap: 1024, desertSegments: 160, stars: 5000, motes: 90, sparkles: 90, mist: 4 },
  high: { dpr: [1, 2], shadowMap: 2048, desertSegments: 280, stars: 12000, motes: 140, sparkles: 160, mist: 8 },
};

function detectQuality(): Quality {
  if (typeof window === "undefined") return QUALITY.high;
  const coarse = window.matchMedia("(pointer: coarse)").matches;
  const cores = navigator.hardwareConcurrency ?? 8;
  /* Chromium-only; undefined elsewhere, which falls through to "enough". */
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8;
  return coarse || cores <= 4 || memory <= 4 ? QUALITY.low : QUALITY.high;
}

/* ===========================================================================
 * THE WORLD — one unit is one metre
 * ======================================================================== */

/**
 * Scale is the story. The hero tree is 18 m; the figure is 62 cm — a mark
 * on the sand, not a character you could walk up to. The mountain is a
 * 160 m massif so the desert still has a vanishing point.
 */
const TREE_H = 18;
const FIGURE_H = 0.62;
const MOUNTAIN_H = 160;
const SUN_H = 32;
const MOON_H = 24;
const CLOUD_H = 9;
const KITE_H = 1.9;
/** Visible from the opening camera: a small boat, not a splinter. */
const RAFT_H = 2.6;

/** Sand at x > 0, sea at x < 0. The sea plane is oversized so fog, not
    geometry, is what ends the world. */
const SHORE = 0;
const DESERT_SPAN = 640;
const SEA_SPAN = 2400;
const SEA_Y = -0.25;

/**
 * Seconds for a full day→night (or back) change. Long enough to read as a
 * sunset — the sun visibly sinks into the sea — short enough that the toggle
 * still feels like it answered.
 */
const TRANSITION_S = 3.6;

/** Local civil day: 06:00 inclusive through 18:00 exclusive. */
function isLocalDaytime(date = new Date()) {
  const hour = date.getHours();
  return hour >= 6 && hour < 18;
}

/* ===========================================================================
 * GROUND SAMPLER — declared above every caller, ON PURPOSE
 *
 * duneHeight() is a line-for-line port of duneField() in DESERT_VERT. The two
 * MUST stay in step: change a frequency in one and you must change it in the
 * other, or props float and sink. It is duplicated rather than shared because
 * one of them has to be GLSL.
 *
 * ORDER MATTERS. TREE_POS / FIGURE_POS / MOUNTAIN_POS below all call onSand()
 * at MODULE SCOPE. A `function` declaration hoists so the call resolves, but
 * SHORE_FLOOR_TS is a `const` — hoisted into the temporal dead zone, not
 * initialised. Declared after its callers this throws on module evaluation,
 * and TypeScript does not catch it.
 * ======================================================================== */

/** Same value as SHORE_FLOOR in DESERT_VERT. */
const SHORE_FLOOR_TS = 0.28;

function smoothstep(edge0: number, edge1: number, x: number) {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Height of the sand at a world (x, z).
 *
 * Rescaled for the compact world: the old field ran to about 7 m of relief
 * over 200 m wavelengths, which was fine to look at from a fixed camera and
 * unwalkable on foot. This is ~1.8 m of relief over 15–70 m, so the ground
 * rolls under you instead of blocking you.
 */
function duneHeight(x: number, z: number) {
  const inland = smoothstep(0, 14, x);
  const base = 0.3 + smoothstep(0, 26, x) * 0.9;
  const a = Math.sin(x * 0.09 + z * 0.05) * 1.05;
  const b = Math.sin(x * 0.21 - z * 0.16) * 0.5;
  const c = Math.sin(x * 0.47 + z * 0.39) * 0.18;
  const berm = Math.exp(-Math.pow((x - 2.5) / 3, 2)) * 0.45;
  const h = base + (a + b + c) * inland + berm;
  const nearShore = 1 - smoothstep(22, 44, x);
  /* mix(h, max(h, SHORE_FLOOR), nearShore) */
  return h + (Math.max(h, SHORE_FLOOR_TS) - h) * nearShore;
}

/** Stand a prop on the sand at (x, z). `sink` beds it in. */
function onSand(x: number, z: number, sink = 0): [number, number, number] {
  return [x, duneHeight(x, z) - sink, z];
}

/* ===========================================================================
 * PLACEMENT — sea in the foreground, desert vanishing inland
 * ======================================================================== */

/** Orbit the shoreline: raft on the water, figure on the sand, trees behind. */
const ORBIT_TARGET: [number, number, number] = [7.2, 3.5, 2.6];
/** Opening camera: out over the water, looking back at the beach. */
const CAMERA_POS: [number, number, number] = [-16, 8, 12];
const CAMERA_POS_MOBILE: [number, number, number] = [-11, 6.5, 9];

/** Largest dry tree on the waterline. The figure stands in its shade. */
const TREE_POS = onSand(8.5, 2, 0.18);
const FIGURE_POS = onSand(6.9, 3.35, 0.02);

/**
 * On the water at the beach, in front of the bike. Grounded models sit on
 * their min.y, so y is the sea plane plus a hair of keel in the swell.
 */
const RAFT_POS: [number, number, number] = [-1.85, SEA_Y + 0.1, FIGURE_POS[2]];

/** Further barren trees along the same coast — a line, not a grove.
    Sink beds the roots into the sand so they read as planted, not hovering. */
const COAST_TREES = [
  { x: 6.2, z: 16, h: 0.62, rot: 1.8, sink: 0.16 },
  { x: 11.5, z: -11, h: 0.74, rot: 2.6, sink: 0.18 },
  { x: 5.0, z: -24, h: 0.52, rot: 4.1, sink: 0.14 },
  { x: 14.0, z: 28, h: 0.44, rot: 0.7, sink: 0.12 },
  { x: 9.5, z: -38, h: 0.68, rot: 5.2, sink: 0.16 },
  { x: 17.5, z: -6, h: 0.38, rot: 3.3, sink: 0.12 },
  { x: 7.8, z: 42, h: 0.5, rot: 1.15, sink: 0.14 },
  { x: 12.2, z: -52, h: 0.58, rot: 2.05, sink: 0.15 },
];

/** Far inland, solitary, large enough to own the horizon. */
const MOUNTAIN_POS = onSand(310, -28, 12);

/** Sun and moon hang over the sea so they read as the light of the world,
    not as ornaments parked behind the mountain. */
const SUN_POS = new Vector3(-92, 58, -48);
const MOON_POS = new Vector3(-78, 62, -36);

const CLOUDS = [
  { pos: [-24, 36, -22] as const, h: 1.6, speed: 0.22 },
  { pos: [18, 42, 14] as const, h: 2.2, speed: 0.16 },
  { pos: [-48, 34, 28] as const, h: 1.3, speed: 0.28 },
  { pos: [40, 48, -40] as const, h: 1.8, speed: 0.14 },
  { pos: [-8, 38, 46] as const, h: 1.1, speed: 0.2 },
];

/** Kites leave the hero tree and travel seaward (negative x). */
const KITE_COUNT = 7;

/* ===========================================================================
 * PALETTES
 * ======================================================================== */

/**
 * Day is not bright. It is storm-light on an old coast: a low gold sun behind
 * a slate haze, sand the colour of wet parchment, water that looks deep. The
 * mystery survives noon — the world never fully shows itself.
 */
const DAY = {
  fog: new Color("#4d6676"),
  fogDensity: 0.0056,
  sand: new Color("#86704f"),
  sandShadow: new Color("#43362a"),
  seaDeep: new Color("#0b1e2a"),
  seaShallow: new Color("#1f4152"),
  seaSky: new Color("#3b5566"),
  key: new Color("#ffd9a0"),
  keyIntensity: 2.25,
  ambient: new Color("#5b7385"),
  ambientIntensity: 0.52,
} as const;

/**
 * Night is a black field with a single cool moon. Sand keeps a bruise of
 * indigo so the dunes do not vanish into the void; the key is #dbeafe and
 * the ambient is kept mean so shadows go long.
 */
const NIGHT = {
  fog: new Color("#010407"),
  fogDensity: 0.0046,
  sand: new Color("#1c1730"),
  sandShadow: new Color("#07050f"),
  seaDeep: new Color("#020510"),
  seaShallow: new Color("#0c1830"),
  seaSky: new Color("#000000"),
  key: new Color("#dbeafe"),
  keyIntensity: 2.4,
  ambient: new Color("#12182a"),
  ambientIntensity: 0.2,
} as const;

const GLOW_SAGE = new Color("#9caf88");
const GLOW_AMBER = new Color("#e8dc7a");

/* Bioluminescent spores, not butterflies: jade, sea-glass and a little gold
   leaf. Faint against the haze by day; at night they are the light. */
const DAY_MOTE_HEX = ["#5fd4b0", "#9ff5da", "#7fd8e8", "#c9a24a", "#b8f0c8"] as const;
const NIGHT_MOTE_HEX = ["#9ff5da", "#5fd4b0", "#f0c96a", "#7fe0ff"] as const;

/* ===========================================================================
 * LIVE STATE
 *
 * Module-level because the animation loop writes it every frame and this
 * project's lint forbids both mutating a hook's return value and reading
 * ref.current during render. The trade is that the component is a SINGLETON —
 * two on one page would share a clock. Fine for a page hero.
 * ======================================================================== */

type Uniform<T> = { value: T };

/**
 * UniformsLib.fog is NOT optional. A raw shaderMaterial with `fog` set does
 * not get three's fog uniforms for free the way MeshStandardMaterial does, but
 * the renderer still writes fogColor.value every frame — so without them you
 * get a TypeError per frame per material and the terrain silently vanishes.
 */
function withFog<T extends Record<string, Uniform<unknown>>>(own: T) {
  return UniformsUtils.merge([UniformsLib.fog, own]) as T &
    Record<string, Uniform<unknown>>;
}

const STATE = {
  /** Linear 0→1 progress toward night. Clock advances it at a fixed rate. */
  ramp: isLocalDaytime() ? 0 : 1,
  /** 0 = full day, 1 = full night — `ramp` eased. Everything reads this. */
  phase: isLocalDaytime() ? 0 : 1,
  /** Written by the overlay toggle; Clock damps `phase` toward this. */
  night: !isLocalDaytime(),
  /** A waymark the overlay asked the camera to fly to. Explorer consumes it. */
  request: null as null | { id: WaypointId; seconds: number },
  desert: withFog({
    uSand: { value: DAY.sand.clone() },
    uShadow: { value: DAY.sandShadow.clone() },
    uLight: { value: 1 },
    uSunDir: { value: SUN_POS.clone().normalize() },
  }),
  sea: withFog({
    uTime: { value: 0 },
    /** Bioluminescence: a trace by day, a lit tide line by night. */
    uGlow: { value: 0 },
    uDeep: { value: DAY.seaDeep.clone() },
    uShallow: { value: DAY.seaShallow.clone() },
    uSky: { value: DAY.seaSky.clone() },
  }),
};

/**
 * A ShaderMaterial that uses EXACTLY the uniforms object it is given.
 *
 * Why not <shaderMaterial uniforms={...} />: since R3F 9.7, applyProps copies
 * a `uniforms` prop into fresh `{ ...uniform }` objects ("stable target
 * reference"). The frame loops below mutate STATE.desert / STATE.sea / each
 * mist bank's uniforms — through the prop, those writes landed on objects the
 * GPU never reads, and the sea, the sand's day/night tint and the mist were
 * all frozen at their first-frame values. Built here and attached with
 * <primitive attach="material">, the object we write IS the object three
 * uploads, whatever R3F does with props.
 */
function useShaderMaterial(
  vertexShader: string,
  fragmentShader: string,
  uniforms: Record<string, Uniform<unknown>>,
  extra: Omit<ShaderMaterialParameters, "vertexShader" | "fragmentShader" | "uniforms"> = {},
) {
  const [material] = useState(
    () => new ShaderMaterial({ vertexShader, fragmentShader, uniforms, ...extra }),
  );
  useEffect(() => () => material.dispose(), [material]);
  return material;
}

/** Reused every frame so the render loop allocates nothing. */
const SCRATCH = {
  colour: new Color(),
  ambient: new Color(),
  dayFog: DAY.fog.clone(),
  nightFog: NIGHT.fog.clone(),
  dummy: new Object3D(),
};

/** Deterministic PRNG — the lint bans Math.random during render, and a scene
    whose particles reshuffle every remount cannot be art-directed anyway. */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ===========================================================================
 * MODEL LOADING
 * ======================================================================== */

/**
 * Shadow casting is opt-in. Every caster is drawn a second time into the
 * shadow map, and the sky bodies are worse than wasted: they sit on the key
 * light itself, so a casting sun can blot a disc of shadow over the beach.
 */
function useGrounded(url: string, targetHeight: number, castShadow = false) {
  const { scene } = useGLTF(url, DRACO_PATH, true);

  return useMemo(() => {
    /* useGLTF caches by URL and hands every caller the SAME object3d — four
       trees off one URL would be one tree teleporting between four places. */
    const object = scene.clone(true);
    object.traverse((child) => {
      const mesh = child as { isMesh?: boolean; castShadow?: boolean; receiveShadow?: boolean };
      if (mesh.isMesh) {
        mesh.castShadow = castShadow;
        mesh.receiveShadow = castShadow;
      }
    });
    object.updateWorldMatrix(true, true);
    const box = new Box3().setFromObject(object);
    const size = box.getSize(new Vector3());
    const centre = box.getCenter(new Vector3());
    const height = Number.isFinite(size.y) ? Math.max(size.y, 1e-4) : 1;
    const minY = Number.isFinite(box.min.y) ? box.min.y : 0;

    return {
      object,
      scale: targetHeight / height,
      offset: new Vector3(-centre.x, -minY, -centre.z),
    };
  }, [scene, targetHeight, castShadow]);
}

class AssetBoundary extends React.Component<
  { label: string; children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: Error) {
    console.error(
      `[ArtScene] "${this.props.label}" failed to load — the scene continues without it.`,
      error,
    );
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}

function GroundedModel({
  url,
  targetHeight,
  position,
  rotationY = 0,
  visible = true,
  castShadow = false,
}: {
  url: string;
  targetHeight: number;
  position: readonly [number, number, number];
  rotationY?: number;
  visible?: boolean;
  castShadow?: boolean;
}) {
  const { object, scale, offset } = useGrounded(url, targetHeight, castShadow);

  return (
    <group
      position={position as unknown as [number, number, number]}
      rotation={[0, rotationY, 0]}
      visible={visible}
    >
      <group position={offset.clone().multiplyScalar(scale)} scale={scale}>
        <primitive object={object} />
      </group>
    </group>
  );
}

/** Suspense + error boundary + grounding, in one wrapper. */
function Prop(
  props: React.ComponentProps<typeof GroundedModel> & { label: string },
) {
  const { label, url, targetHeight, ...rest } = props;
  return (
    <AssetBoundary key={`${label}:${url}:${targetHeight}`} label={label}>
      <Suspense fallback={null}>
        <GroundedModel url={url} targetHeight={targetHeight} {...rest} />
      </Suspense>
    </AssetBoundary>
  );
}

/* ===========================================================================
 * TERRAIN SHADER
 * ======================================================================== */

const DESERT_VERT = /* glsl */ `
  #include <fog_pars_vertex>

  varying float vHeight;
  varying vec2  vUv2;
  varying vec3  vNormalW;

  /* Must equal SHORE_FLOOR_TS in the TypeScript above. */
  const float SHORE_FLOOR = 0.28;

  float duneField(vec2 p) {
    float inland = smoothstep(0.0, 14.0, p.x);
    float base = 0.3 + smoothstep(0.0, 26.0, p.x) * 0.9;
    float a = sin(p.x * 0.09 + p.y * 0.05) * 1.05;
    float b = sin(p.x * 0.21 - p.y * 0.16) * 0.5;
    float c = sin(p.x * 0.47 + p.y * 0.39) * 0.18;
    float berm = exp(-pow((p.x - 2.5) / 3.0, 2.0)) * 0.45;
    float h = base + (a + b + c) * inland + berm;
    /* Clamp above the swell's crest wherever the sea plane reaches, or the
       water climbs over the sand and strands lagoons in the dunes. */
    float nearShore = 1.0 - smoothstep(22.0, 44.0, p.x);
    return mix(h, max(h, SHORE_FLOOR), nearShore);
  }

  /* Analytic normal by sampling twice more and crossing the tangents, built
     in WORLD space so the plane's -90 degree rotation cannot flip a sign. */
  vec3 duneNormalWorld(vec2 w) {
    float e = 0.35;
    float h  = duneField(w);
    float hx = duneField(w + vec2(e, 0.0));
    float hz = duneField(w + vec2(0.0, e));
    return normalize(cross(vec3(0.0, hz - h, e), vec3(e, hx - h, 0.0)));
  }

  void main() {
    vec3 p = position;
    /* WORLD coordinates. The mesh is offset along x so its edge lands on the
       shoreline, so local x is NOT world x — feeding local x to smoothstep
       switches the dune field off across the whole near half. */
    vec3 wp = (modelMatrix * vec4(position, 1.0)).xyz;
    vec2 world = vec2(wp.x, wp.z);

    float h = duneField(world);
    p.z += h;
    vHeight = h;
    vUv2 = world;
    vNormalW = duneNormalWorld(world);

    vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    #include <fog_vertex>
  }
`;

const DESERT_FRAG = /* glsl */ `
  #include <fog_pars_fragment>

  uniform vec3  uSand;
  uniform vec3  uShadow;
  uniform float uLight;
  uniform vec3  uSunDir;

  varying float vHeight;
  varying vec2  vUv2;
  varying vec3  vNormalW;

  void main() {
    /* Biased so FLAT sand sits near the top of the range. Centred on zero,
       every unmodulated stretch resolves to the shadow colour and the desert
       reads as mud. */
    float crest = smoothstep(-1.0, 1.4, vHeight);
    vec3 sand = mix(uShadow, uSand, crest);

    float wet = 1.0 - smoothstep(0.0, 3.0, vUv2.x);
    sand = mix(sand, sand * 0.78, wet * 0.7);

    /* Generous ambient floor: full Lambert would black out every slope facing
       away from the key light, and the sky is a light source here too. */
    vec3 n = normalize(vNormalW);
    float lambert = 0.58 + 0.42 * max(dot(n, normalize(uSunDir)), 0.0);

    gl_FragColor = vec4(sand * lambert * uLight, 1.0);

    /* Same tail as three's own materials: tone-map like the GLBs standing
       on this surface, then encode linear → sRGB. Without these the palette
       hex values (linear inside three) were written out raw — every colour
       displayed far darker than chosen. */
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }
`;

function Desert({ segments }: { segments: number }) {
  const material = useShaderMaterial(DESERT_VERT, DESERT_FRAG, STATE.desert, {
    fog: true,
  });

  useFrame(() => {
    const t = STATE.phase;
    const u = STATE.desert;
    (u.uSand.value as Color).copy(DAY.sand).lerp(NIGHT.sand, t);
    (u.uShadow.value as Color).copy(DAY.sandShadow).lerp(NIGHT.sandShadow, t);
    u.uLight.value = MathUtils.lerp(1, 0.55, t);
    (u.uSunDir.value as Vector3)
      .copy(t < 0.5 ? SUN_POS : MOON_POS)
      .normalize();
  });

  return (
    <mesh
      rotation={[-Math.PI / 2, 0, 0]}
      position={[SHORE + DESERT_SPAN / 2, 0, 0]}
      receiveShadow
    >
      <planeGeometry args={[DESERT_SPAN, DESERT_SPAN, segments, segments]} />
      <primitive object={material} attach="material" />
    </mesh>
  );
}

/* ===========================================================================
 * SAND SHADOWS
 *
 * The desert is a raw ShaderMaterial with no shadow-map chunks, so it cannot
 * receive shadows — the figure and trees used to stand on sand that ignored
 * them. Rather than hand-port three's shadow GLSL (which shifts between
 * releases), this lays a shadow-only skin over the beach.
 *
 * The skin is cut from the SAME vertex lattice as the desert plane and
 * displaced on the CPU by duneHeight(), so its triangles coincide with the
 * desert's exactly — a finer or offset grid would dip under the sand wherever
 * the dunes are concave. polygonOffset then settles the depth tie.
 * ======================================================================== */

/** World rectangle the skin covers: beach, every coast tree, the raft's
    waterline. A shadow falling outside it is simply not drawn. */
const SHADOW_SKIN = { x1: 60, z0: -70, z1: 60 } as const;

function SandShadows({ segments }: { segments: number }) {
  const material = useRef<ShadowMaterial>(null);

  const geometry = useMemo(() => {
    const step = DESERT_SPAN / segments;
    /* The desert plane spans world x [SHORE, SHORE+SPAN], z [-SPAN/2, SPAN/2]. */
    const cols = Math.ceil(SHADOW_SKIN.x1 / step);
    const row0 = Math.floor((SHADOW_SKIN.z0 + DESERT_SPAN / 2) / step);
    const rows = Math.ceil((SHADOW_SKIN.z1 + DESERT_SPAN / 2) / step) - row0;
    const width = cols * step;
    const depth = rows * step;

    const g = new PlaneGeometry(width, depth, cols, rows);
    /* Same rotation as the desert mesh, so the triangle diagonals match. */
    g.rotateX(-Math.PI / 2);
    g.translate(SHORE + width / 2, 0, -DESERT_SPAN / 2 + row0 * step + depth / 2);

    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      pos.setY(i, duneHeight(pos.getX(i), pos.getZ(i)));
    }
    g.computeVertexNormals();
    g.computeBoundingSphere();
    return g;
  }, [segments]);

  useEffect(() => () => geometry.dispose(), [geometry]);

  useFrame(() => {
    /* Moonlight shadows are real but fainter. */
    if (material.current) {
      material.current.opacity = MathUtils.lerp(0.36, 0.26, STATE.phase);
    }
  });

  return (
    <mesh geometry={geometry} receiveShadow>
      <shadowMaterial
        ref={material}
        transparent
        depthWrite={false}
        polygonOffset
        polygonOffsetFactor={-1}
        polygonOffsetUnits={-4}
      />
    </mesh>
  );
}

/* ===========================================================================
 * THE SEA
 * ======================================================================== */

const SEA_VERT = /* glsl */ `
  #include <fog_pars_vertex>

  uniform float uTime;

  varying float vSwell;
  varying vec3  vWorld;

  void main() {
    vec3 p = position;
    vec2 world = vec2(p.x, p.y);

    /* Deliberately small: a calm sea. Visible chop would fight the mood, and
       at eye level any real amplitude would also poke through the beach. */
    float s =
      sin(world.y * 0.09 + uTime * 0.5) * 0.09 +
      sin(world.x * 0.06 - uTime * 0.31) * 0.06;

    p.z += s;
    vSwell = s;

    vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
    vWorld = (modelMatrix * vec4(p, 1.0)).xyz;
    gl_Position = projectionMatrix * mvPosition;

    #include <fog_vertex>
  }
`;

const SEA_FRAG = /* glsl */ `
  #include <fog_pars_fragment>

  uniform vec3 uDeep;
  uniform vec3 uShallow;
  uniform vec3 uSky;
  uniform float uTime;
  uniform float uGlow;

  varying float vSwell;
  varying vec3  vWorld;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  void main() {
    /* Grazing angles reflect the sky, steep angles show the water's colour.
       This one term is most of what makes a flat plane read as water. */
    vec3 viewDir = normalize(cameraPosition - vWorld);
    float fresnel = pow(1.0 - clamp(viewDir.y, 0.0, 1.0), 3.0);

    vec3 water = mix(uDeep, uShallow, smoothstep(-0.12, 0.12, vSwell));
    vec3 col = mix(water, uSky, fresnel * 0.85);

    float surf = 1.0 - smoothstep(0.0, 2.5, abs(vWorld.x));
    col = mix(col, uSky, surf * 0.3);

    /* BIOLUMINESCENCE. Where the water breaks on the sand, drifting
       patches of jade light up and fade — organic noise, not a pattern —
       and further out, rare single sparks answer from below. Added before
       tone mapping and fog, so the night and the distance both keep it
       quiet. */
    const vec3 JADE = vec3(0.30, 0.95, 0.78);
    float tide = 1.0 - smoothstep(0.0, 2.6, abs(vWorld.x));
    vec2 drift = vec2(vWorld.x * 0.9, vWorld.z * 0.28) + vec2(0.0, uTime * 0.22);
    float patches = noise(drift) * 0.6 + noise(drift * 2.7 + 11.0) * 0.4;
    col += JADE * tide * smoothstep(0.52, 0.9, patches) * uGlow * 0.55;

    vec2 grid = vWorld.xz * 0.7;
    float seed = hash(floor(grid));
    float blink = smoothstep(0.7, 1.0, sin(uTime * (0.5 + seed * 1.3) + seed * 40.0));
    /* A soft point at the heart of a rare cell — never the cell's square. */
    float dot = 1.0 - smoothstep(0.0, 0.16, length(fract(grid) - 0.5));
    col += JADE * step(0.994, seed) * blink * dot * uGlow * 1.6;

    gl_FragColor = vec4(col, 1.0);

    /* Same tail as three's own materials: tone-map like the GLBs standing
       on this surface, then encode linear → sRGB. Without these the palette
       hex values (linear inside three) were written out raw — every colour
       displayed far darker than chosen. */
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }
`;

function Sea() {
  const material = useShaderMaterial(SEA_VERT, SEA_FRAG, STATE.sea, {
    fog: true,
    side: DoubleSide,
  });

  useFrame((state) => {
    const t = STATE.phase;
    const u = STATE.sea;
    u.uTime.value = state.clock.elapsedTime;
    (u.uDeep.value as Color).copy(DAY.seaDeep).lerp(NIGHT.seaDeep, t);
    (u.uShallow.value as Color).copy(DAY.seaShallow).lerp(NIGHT.seaShallow, t);
    (u.uSky.value as Color).copy(DAY.seaSky).lerp(NIGHT.seaSky, t);
    u.uGlow.value = MathUtils.lerp(0.06, 1, t);
  });

  return (
    <mesh
      rotation={[-Math.PI / 2, 0, 0]}
      position={[SHORE - SEA_SPAN / 2 + 8, SEA_Y, 0]}
    >
      <planeGeometry args={[SEA_SPAN, SEA_SPAN, 96, 96]} />
      <primitive object={material} attach="material" />
    </mesh>
  );
}

/* ===========================================================================
 * DAY / NIGHT CLOCK
 * ======================================================================== */

/**
 * Chases STATE.night. Real time (and the overlay button) only write the
 * boolean; this is what actually crossfades fog, water, sand and lights.
 */
function Clock() {
  const fog = useRef<FogExp2>(null);
  const background = useRef<Color>(null);

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const target = STATE.night ? 1 : 0;
    const step = delta / TRANSITION_S;
    STATE.ramp =
      target > STATE.ramp
        ? Math.min(target, STATE.ramp + step)
        : Math.max(target, STATE.ramp - step);
    /* Ease in AND out — an exponential damp lurches off the mark and then
       crawls, which reads as a UI tween rather than a sky changing. */
    STATE.phase = smoothstep(0, 1, STATE.ramp);

    if (fog.current) {
      fog.current.color
        .copy(SCRATCH.dayFog)
        .lerp(SCRATCH.nightFog, STATE.phase);
      fog.current.density = MathUtils.lerp(
        DAY.fogDensity,
        NIGHT.fogDensity,
        STATE.phase,
      );
      background.current?.copy(fog.current.color);
    }
  });

  return (
    <>
      <fogExp2
        ref={fog}
        attach="fog"
        args={[
          STATE.night ? NIGHT.fog : DAY.fog,
          STATE.night ? NIGHT.fogDensity : DAY.fogDensity,
        ]}
      />
      <color
        ref={background}
        attach="background"
        args={[STATE.night ? NIGHT.fog : DAY.fog]}
      />
    </>
  );
}

/* ===========================================================================
 * ORBIT — 360° look-around, no walking
 * ======================================================================== */

/**
 * `enabled` and `zoom` come from the page-level input contract (see the file
 * header): they are how the canvas avoids swallowing page scroll.
 */
function DioramaControls({ enabled, zoom }: { enabled: boolean; zoom: boolean }) {
  const width = useThree((s) => s.size.width);
  const mobile = width < 768;

  return (
    <OrbitControls
      makeDefault
      enabled={enabled}
      enableDamping
      /* A touch heavier on phones: a flick should glide to rest, not stop. */
      dampingFactor={mobile ? 0.06 : 0.048}
      enableRotate
      enableZoom={zoom}
      enablePan={!mobile}
      /* Full yaw so you can walk a circle around the beach. Polar stays
         above the sand so the camera cannot flip under the world. */
      minAzimuthAngle={-Infinity}
      maxAzimuthAngle={Infinity}
      minPolarAngle={0.08}
      maxPolarAngle={Math.PI / 2 - 0.04}
      /* Close enough to kneel beside the 62 cm figure (the Wanderer
         waymark), far enough to take in the 160 m massif. */
      minDistance={2.2}
      maxDistance={mobile ? 220 : 320}
      target={ORBIT_TARGET}
      rotateSpeed={mobile ? 0.85 : 1.05}
      zoomSpeed={mobile ? 0.75 : 1}
      autoRotate={false}
    />
  );
}

/**
 * Closer, wider shot on small screens so the raft and figure stay in frame
 * without requiring a pinch-zoom. Mutates a camera we own, not useThree().
 */
function Shot({ intro }: { intro: boolean }) {
  const width = useThree((s) => s.size.width);
  const mobile = width < 768;
  const camera = useRef<ThreePerspectiveCamera>(null);
  /* With the intro, the camera waits far out at sea behind the curtain and
     Explorer brings it in; without it, it starts on the beach. */
  const pos = intro ? INTRO_POS : mobile ? CAMERA_POS_MOBILE : CAMERA_POS;

  useLayoutEffect(() => {
    const cam = camera.current;
    if (!cam) return;
    cam.lookAt(ORBIT_TARGET[0], ORBIT_TARGET[1], ORBIT_TARGET[2]);
  }, [mobile]);

  return (
    <PerspectiveCamera
      ref={camera}
      makeDefault
      fov={mobile ? 56 : 42}
      position={pos}
      near={0.15}
      far={3200}
    />
  );
}

/* ===========================================================================
 * EXPLORER — the establishing shot, and flights between waymarks
 *
 * The overlay writes STATE.request; this consumes it and flies the camera
 * AND the orbit target together along a smootherstep curve, lifted into an
 * arc so the path passes over the world rather than through it. The moment
 * the visitor grabs the scene (OrbitControls "start"), any flight is dropped
 * — the explorer's hand always wins over the tour.
 * ======================================================================== */

type Vec3 = readonly [number, number, number];

/** Behind the curtain: low over the water, far out at sea. */
const INTRO_POS: Vec3 = [-92, 11, 58];
const INTRO_SECONDS = 7.5;
const FLIGHT_SECONDS = 3.4;

export const WAYPOINTS = [
  { id: "overlook", label: "The Overlook", pos: CAMERA_POS, target: ORBIT_TARGET },
  {
    id: "wanderer",
    label: "The Wanderer",
    pos: [FIGURE_POS[0] - 3.4, FIGURE_POS[1] + 1.1, FIGURE_POS[2] + 2.4],
    target: [FIGURE_POS[0], FIGURE_POS[1] + 0.35, FIGURE_POS[2]],
  },
  {
    id: "tree",
    label: "The Old Tree",
    pos: [TREE_POS[0] - 15, TREE_POS[1] + 12, TREE_POS[2] + 11],
    target: [TREE_POS[0], TREE_POS[1] + 8, TREE_POS[2]],
  },
  {
    id: "raft",
    label: "The Raft",
    pos: [RAFT_POS[0] - 5.5, 2.4, RAFT_POS[2] + 5],
    target: [RAFT_POS[0], RAFT_POS[1] + 0.9, RAFT_POS[2]],
  },
  {
    id: "mountain",
    label: "The Far Mountain",
    pos: [120, 46, -12],
    target: [MOUNTAIN_POS[0], 36, MOUNTAIN_POS[2]],
  },
] as const satisfies readonly { id: string; label: string; pos: Vec3; target: Vec3 }[];

export type WaypointId = (typeof WAYPOINTS)[number]["id"];

type Flight = {
  t: number;
  seconds: number;
  arc: number;
  fromPos: Vector3;
  toPos: Vector3;
  fromTarget: Vector3;
  toTarget: Vector3;
};

/** Just the parts of drei's OrbitControls this needs. */
type OrbitLike = {
  target: Vector3;
  addEventListener: (type: "start", fn: () => void) => void;
  removeEventListener: (type: "start", fn: () => void) => void;
};

const smootherstep = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

/** Module-level so event handlers can ask for a flight without mutating
    anything the React Compiler considers render state. */
function requestFlight(id: WaypointId, seconds: number) {
  STATE.request = { id, seconds };
}

function Explorer({ reduceMotion }: { reduceMotion: boolean }) {
  const controls = useThree((s) => s.controls) as unknown as OrbitLike | null;
  const flight = useRef<Flight | null>(null);

  useEffect(() => {
    if (!controls) return;
    const abandon = () => {
      flight.current = null;
      STATE.request = null;
    };
    controls.addEventListener("start", abandon);
    return () => controls.removeEventListener("start", abandon);
  }, [controls]);

  /* Camera and controls come from the frame's own state, not from a hook's
     return value — this project's lint forbids mutating those. */
  useFrame((state, rawDelta) => {
    const camera = state.camera;
    const controls = state.controls as unknown as OrbitLike | null;
    const mobile = state.size.width < 768;
    const ask = STATE.request;
    if (ask && controls) {
      STATE.request = null;
      const wp = WAYPOINTS.find((w) => w.id === ask.id);
      if (wp) {
        const to = new Vector3(
          ...(wp.id === "overlook" && mobile ? CAMERA_POS_MOBILE : wp.pos),
        );
        const from = camera.position.clone();
        flight.current = {
          t: 0,
          seconds: reduceMotion ? 0.001 : ask.seconds,
          arc: Math.min(14, from.distanceTo(to) * 0.12),
          fromPos: from,
          toPos: to,
          fromTarget: controls.target.clone(),
          toTarget: new Vector3(...wp.target),
        };
      }
    }

    const f = flight.current;
    if (!f || !controls) return;
    f.t = Math.min(1, f.t + Math.min(rawDelta, 0.05) / f.seconds);
    const k = smootherstep(f.t);
    camera.position.lerpVectors(f.fromPos, f.toPos, k);
    camera.position.y += Math.sin(Math.PI * k) * f.arc;
    controls.target.lerpVectors(f.fromTarget, f.toTarget, k);
    camera.lookAt(controls.target);
    if (f.t >= 1) flight.current = null;
  });

  return null;
}

/* ===========================================================================
 * MIST — banks of sea-fog drifting along the coast
 *
 * Not raymarched volumetrics (that is a phone's whole frame budget). Each
 * bank is one camera-facing quad with a soft noise body — but it answers the
 * light: looking toward the sun or moon brightens it, the forward scattering
 * that makes real haze glow around a low sun. Colour and glow follow the
 * day/night phase with everything else, and scene fog still swallows the far
 * banks, so they sit IN the atmosphere rather than on top of it.
 * ======================================================================== */

const MIST_VERT = /* glsl */ `
  #include <fog_pars_vertex>

  varying vec2 vUv;
  varying vec3 vWorld;

  void main() {
    vUv = uv;
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    vec4 mvPosition = viewMatrix * world;
    gl_Position = projectionMatrix * mvPosition;

    #include <fog_vertex>
  }
`;

const MIST_FRAG = /* glsl */ `
  #include <fog_pars_fragment>

  uniform vec3  uColor;
  uniform vec3  uLight;
  uniform vec3  uSunDir;
  uniform float uTime;
  uniform float uOpacity;
  uniform float uSeed;

  varying vec2 vUv;
  varying vec3 vWorld;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  void main() {
    /* A long, low body — wider than tall — that frays at every edge. */
    vec2 c = vUv - 0.5;
    /* 1 - smoothstep(lo, hi), never smoothstep(hi, lo): GLSL leaves
       smoothstep undefined when edge0 >= edge1, and some GPUs (SwiftShader,
       several mobile drivers) really do return 0 there. */
    float body = 1.0 - smoothstep(0.04, 0.5, length(c * vec2(1.0, 1.9)));
    vec2 q = vUv * vec2(3.2, 1.3) + vec2(uTime * 0.014 + uSeed, uSeed * 0.37);
    float n = noise(q) * 0.62 + noise(q * 2.4 + 7.0) * 0.38;
    float alpha = body * smoothstep(0.12, 0.72, n) * uOpacity;

    vec3 viewDir = normalize(vWorld - cameraPosition);
    float scatter = pow(max(dot(viewDir, uSunDir), 0.0), 6.0);

    gl_FragColor = vec4(uColor + uLight * scatter, alpha);

    /* Same tail as three's own materials: tone-map like the GLBs standing
       on this surface, then encode linear → sRGB. Without these the palette
       hex values (linear inside three) were written out raw — every colour
       displayed far darker than chosen. */
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }
`;

/* Day: a cool pale grey that reads against warm sand. Night: a deep teal
   that has caught a little of the sea's bioluminescence. */
const MIST_DAY = new Color("#b4c2c9");
const MIST_NIGHT = new Color("#123b3d");
/** Banks drift along the coast (z) and wrap inside this half-span. */
const MIST_SPAN = 64;

function MistBanks({ count }: { count: number }) {
  const meshes = useRef<(Mesh | null)[]>([]);

  const banks = useMemo(() => {
    const r = rng(0x3157);
    /* Sea-fog hugs the ground and passes IN FRONT of things. Banks that sat
       high and far were seen almost entirely against the sky — the same
       haze colour as the sky — and so were invisible. These are low, sit on
       the dune height wherever they drift, and live between the viewer and
       the trees. */
    return Array.from({ length: count }, () => ({
      x: -6 + r() * 34,
      z: -MIST_SPAN + r() * MIST_SPAN * 2,
      /** Height of the bank's centre above the sand under it. */
      lift: 0.9 + r() * 1.1,
      w: 18 + r() * 22,
      h: 4 + r() * 3,
      speed: 0.25 + r() * 0.45,
      /* Built here, not via <shaderMaterial uniforms>: see useShaderMaterial. */
      material: new ShaderMaterial({
        vertexShader: MIST_VERT,
        fragmentShader: MIST_FRAG,
        uniforms: withFog({
          uColor: { value: new Color() },
          uLight: { value: new Color() },
          uSunDir: { value: new Vector3() },
          uTime: { value: 0 },
          uOpacity: { value: 0 },
          uSeed: { value: r() * 10 },
        }),
        transparent: true,
        depthWrite: false,
        fog: true,
      }),
    }));
  }, [count]);

  useEffect(() => () => banks.forEach((b) => b.material.dispose()), [banks]);

  useFrame((state) => {
    const cam = state.camera.position;
    const p = STATE.phase;
    const t = state.clock.elapsedTime;

    banks.forEach((b, i) => {
      const mesh = meshes.current[i];
      if (!mesh) return;
      const span = MIST_SPAN * 2;
      const z = ((((b.z + t * b.speed + MIST_SPAN) % span) + span) % span) - MIST_SPAN;
      /* Over water the "ground" is the sea; the bank never sinks into it. */
      const ground = b.x > 0 ? duneHeight(b.x, z) : SEA_Y;
      mesh.position.set(b.x, ground + b.lift, z);
      /* Yaw-only billboard: always broadside to the viewer, never tilting. */
      mesh.rotation.y = Math.atan2(cam.x - b.x, cam.z - z);

      const u = b.material.uniforms;
      (u.uColor.value as Color).copy(MIST_DAY).lerp(MIST_NIGHT, p);
      (u.uLight.value as Color)
        .copy(DAY.key)
        .lerp(NIGHT.key, p)
        .multiplyScalar(MathUtils.lerp(0.55, 0.22, p));
      (u.uSunDir.value as Vector3).copy(p < 0.5 ? SUN_POS : MOON_POS).normalize();
      u.uTime.value = t;
      /* Thicker at night, and faded out near the wrap so no bank pops. */
      const edge = 1 - smoothstep(MIST_SPAN - 16, MIST_SPAN, Math.abs(z));
      u.uOpacity.value = MathUtils.lerp(0.5, 0.6, p) * edge;
    });
  });

  return (
    <>
      {banks.map((b, i) => (
        <mesh
          key={i}
          ref={(el) => {
            meshes.current[i] = el;
          }}
          renderOrder={2}
        >
          <planeGeometry args={[b.w, b.h]} />
          <primitive object={b.material} attach="material" />
        </mesh>
      ))}
    </>
  );
}

/* ===========================================================================
 * LIGHTING
 * ======================================================================== */

/**
 * The shadow camera is framed on the beach, not the world. It used to span
 * 280 m from 1 m to 520 m of depth: at 2048² that is 14 cm per texel (the
 * figure is 62 cm), and a -0.0006 bias over 519 m of depth is 31 cm of
 * peter-panning. ±60 m around the orbit target, 20–260 m deep, fixes both.
 */
const SHADOW_HALF = 60;

function SceneLights({ shadowMap }: { shadowMap: number }) {
  const ambient = useRef<AmbientLight>(null);
  const key = useRef<DirectionalLight>(null);
  const sage = useRef<PointLight>(null);
  const amber = useRef<PointLight>(null);
  const raftGlow = useRef<PointLight>(null);

  /* A DirectionalLight aims at `target`, which defaults to the origin and is
     not in the scene graph — so its matrix must be updated by hand. */
  useLayoutEffect(() => {
    const light = key.current;
    if (!light) return;
    light.target.position.set(...ORBIT_TARGET);
    light.target.updateMatrixWorld();
  }, []);

  useFrame(() => {
    const t = STATE.phase;

    if (ambient.current) {
      ambient.current.color.copy(DAY.ambient).lerp(NIGHT.ambient, t);
      ambient.current.intensity = MathUtils.lerp(
        DAY.ambientIntensity,
        NIGHT.ambientIntensity,
        t,
      );
    }

    if (key.current) {
      key.current.color.copy(DAY.key).lerp(NIGHT.key, t);
      key.current.intensity = MathUtils.lerp(
        DAY.keyIntensity,
        NIGHT.keyIntensity,
        t,
      );
      /* The key light travels with whichever body is in the sky. */
      key.current.position.copy(SUN_POS).lerp(MOON_POS, t);
    }

    /* Sage and amber are night-only. Squared so they ease in with dusk. */
    const glow = t * t;
    if (sage.current) sage.current.intensity = glow * 14;
    if (amber.current) amber.current.intensity = glow * 18;
    if (raftGlow.current) raftGlow.current.intensity = glow * 10;
  });

  return (
    <>
      <ambientLight ref={ambient} />
      <directionalLight
        ref={key}
        castShadow
        shadow-mapSize={[shadowMap, shadowMap]}
        shadow-camera-left={-SHADOW_HALF}
        shadow-camera-right={SHADOW_HALF}
        shadow-camera-top={SHADOW_HALF}
        shadow-camera-bottom={-SHADOW_HALF}
        shadow-camera-near={20}
        shadow-camera-far={260}
        shadow-bias={-0.0003}
        shadow-normalBias={0.03}
      />

      {/* Night-only pools of sage and amber around the trees — firefly light,
          not carnival neon. */}
      <pointLight
        ref={sage}
        position={[TREE_POS[0] - 2, TREE_POS[1] + 3.4, TREE_POS[2] + 1.5]}
        color={GLOW_SAGE}
        distance={28}
        decay={2}
      />
      <pointLight
        ref={amber}
        position={[TREE_POS[0] + 4, TREE_POS[1] + 2.2, TREE_POS[2] - 4]}
        color={GLOW_AMBER}
        distance={24}
        decay={2}
      />
      <pointLight
        ref={raftGlow}
        position={[RAFT_POS[0], RAFT_POS[1] + 1.1, RAFT_POS[2]]}
        color={GLOW_AMBER}
        distance={14}
        decay={2}
      />
    </>
  );
}

/* ===========================================================================
 * KITES — rise from the hero tree and travel toward the sea horizon.
 * Hidden at night: letting go is a daylight act.
 * ======================================================================== */

function Kites() {
  const { object, scale, offset } = useGrounded(ASSETS.kites, KITE_H);
  const group = useRef<Group>(null);

  const kites = useMemo(() => {
    const r = rng(0x1e5c);
    return Array.from({ length: KITE_COUNT }, (_, i) => ({
      node: object.clone(true),
      phase: i / KITE_COUNT,
      /* Seconds to cross from the tree to the far water. */
      duration: 28 + r() * 18,
      lift: TREE_H * (0.55 + r() * 0.5),
      driftZ: (r() - 0.5) * 36,
      spin: 0.35 + r() * 0.55,
    }));
  }, [object]);

  useFrame((state) => {
    const node = group.current;
    if (!node) return;
    const t = state.clock.elapsedTime;
    /* Day visibility. Soft so they dissolve rather than pop. */
    const day = 1 - STATE.phase;
    const show = day > 0.06;

    node.children.forEach((child, i) => {
      const k = kites[i];
      if (!k) return;
      child.visible = show;
      if (!show) return;

      const life = ((t + k.phase * k.duration) % k.duration) / k.duration;
      const ease = 1 - Math.pow(1 - life, 1.35);
      child.position.set(
        TREE_POS[0] - 1 - ease * 95,
        TREE_POS[1] + 2.2 + k.lift * ease + Math.sin(t * 0.7 + i) * 0.8,
        TREE_POS[2] + k.driftZ * ease + Math.sin(t * 0.25 + i) * 1.4,
      );
      child.rotation.set(
        Math.sin(t * k.spin + i) * 0.35,
        Math.PI * 0.5 + ease * 0.4,
        Math.sin(t * k.spin * 1.3 + i) * 0.45,
      );
      child.scale.setScalar(scale * day * (0.85 + life * 0.4));
    });
  });

  return (
    <group ref={group}>
      {kites.map((k, i) => (
        <group key={i} position={offset.clone().multiplyScalar(scale)}>
          <primitive object={k.node} />
        </group>
      ))}
    </group>
  );
}

/* ===========================================================================
 * MOTES — butterflies by day, fireflies by night
 * ======================================================================== */

function Motes({ count }: { count: number }) {
  const mesh = useRef<InstancedMesh>(null);

  const seeds = useMemo(() => {
    const r = rng(0x5eed);
    const anchors = [
      { x: TREE_POS[0], z: TREE_POS[2] },
      ...COAST_TREES.map((t) => ({ x: t.x, z: t.z })),
    ];
    return Array.from({ length: count }, () => {
      const anchor = anchors[Math.floor(r() * anchors.length)] ?? anchors[0];
      const dayHex = DAY_MOTE_HEX[Math.floor(r() * DAY_MOTE_HEX.length)] ?? "#f4a4b8";
      const nightHex =
        NIGHT_MOTE_HEX[Math.floor(r() * NIGHT_MOTE_HEX.length)] ?? "#9caf88";
      return {
        origin: new Vector3(
          anchor.x + (r() - 0.5) * 12,
          duneHeight(anchor.x, anchor.z) + 0.5 + r() * TREE_H * 0.7,
          anchor.z + (r() - 0.5) * 12,
        ),
        radius: 0.5 + r() * 2.2,
        speed: 0.22 + r() * 0.7,
        drift: r() * Math.PI * 2,
        bob: 0.3 + r() * 0.9,
        day: new Color(dayHex),
        night: new Color(nightHex),
      };
    });
  }, [count]);

  useFrame((state) => {
    const node = mesh.current;
    if (!node) return;

    const t = state.clock.elapsedTime;
    const p = STATE.phase;
    const { dummy, colour } = SCRATCH;

    seeds.forEach((s, i) => {
      const a = s.drift + t * s.speed;
      dummy.position.set(
        s.origin.x + Math.cos(a) * s.radius,
        /* Butterflies flit; fireflies drift. The two frequencies blend by phase. */
        s.origin.y +
          Math.sin(t * (2.6 - p * 2.1) + s.drift) * s.bob * (1 - p * 0.45),
        s.origin.z + Math.sin(a * 1.3) * s.radius,
      );
      dummy.scale.setScalar(MathUtils.lerp(0.055, 0.08, p));
      dummy.rotation.set(0, a, Math.sin(t * 6 + i) * 0.7 * (1 - p));
      dummy.updateMatrix();
      node.setMatrixAt(i, dummy.matrix);
      colour.copy(s.day).lerp(s.night, p);
      node.setColorAt(i, colour);
    });

    node.instanceMatrix.needsUpdate = true;
    if (node.instanceColor) node.instanceColor.needsUpdate = true;
  });

  return (
    <instancedMesh
      ref={mesh}
      key={count}
      args={[undefined, undefined, count]}
      frustumCulled={false}
    >
      <sphereGeometry args={[1, 6, 6]} />
      {/* Additive, so the night pass glows without a bloom pass. */}
      <meshBasicMaterial
        transparent
        opacity={0.95}
        blending={AdditiveBlending}
        depthWrite={false}
        toneMapped={false}
      />
    </instancedMesh>
  );
}

/* ===========================================================================
 * SKY — day and night, crossfaded by opacity where possible
 * ======================================================================== */

/** Where the bodies go when they set: fully below the sea plane. Grounded
    models hang from their min.y, so "below" means lower than their height. */
const SUN_SET_Y = SEA_Y - SUN_H - 2;
const MOON_SET_Y = SEA_Y - MOON_H - 2;

/** Sky-shader sun direction — a constant so R3F applies it exactly once and
    never stomps the per-frame dusk written below. */
/* Low — about 8° over the sea — whatever the sun model's height. A high sun
   in haze bleaches the dome white; a low one keeps the zenith dark and lays
   a band of gold along the horizon: storm-light, the whole day long. */
const SKY_SUN = [SUN_POS.x / 14, 1.05, SUN_POS.z / 14] as const;
/** Just under the horizon: the shader's afterglow, not full black. */
const SKY_SUN_DUSK_Y = -0.6;

function SkyLayer({ stars }: { stars: number }) {
  const [isNight, setIsNight] = useState(() => STATE.phase > 0.5);
  const sky = useRef<Mesh<BoxGeometry, ShaderMaterial>>(null);
  const sun = useRef<Group>(null);
  const moon = useRef<Group>(null);

  /* The swap between <Sky> and <Stars> still happens on a coarse boolean —
     both are expensive to rebuild — but it now lands in the dark: the first
     half of the change sets the sun into the sea and drags the sky shader's
     own sun below the horizon with it, so by the swap the dome is already
     dusk. The second half raises the moon out of the water. */
  useFrame(() => {
    const p = STATE.phase;
    const night = p > 0.5;
    if (night !== isNight) setIsNight(night);

    const dusk = smoothstep(0, 0.5, p);
    const rise = smoothstep(0.5, 1, p);

    if (sun.current) {
      sun.current.position.y = MathUtils.lerp(SUN_POS.y, SUN_SET_Y, dusk);
      sun.current.visible = dusk < 0.999;
    }
    if (moon.current) {
      moon.current.position.y = MathUtils.lerp(MOON_SET_Y, MOON_POS.y, rise);
      moon.current.visible = rise > 0.001;
    }

    const sunUniform = sky.current?.material.uniforms.sunPosition?.value as
      | Vector3
      | undefined;
    sunUniform?.set(
      SKY_SUN[0],
      MathUtils.lerp(SKY_SUN[1], SKY_SUN_DUSK_Y, dusk),
      SKY_SUN[2],
    );
  });

  return (
    <>
      {!isNight && (
        <Sky
          ref={sky}
          distance={9000}
          sunPosition={SKY_SUN as unknown as [number, number, number]}
          /* Haze over clarity: more particulate, less clean blue — a sky
             that keeps something back. */
          turbidity={7}
          rayleigh={1.2}
          mieCoefficient={0.009}
          mieDirectionalG={0.86}
        />
      )}

      {isNight && (
        <Stars
          radius={420}
          depth={140}
          count={stars}
          factor={5.5}
          saturation={0.15}
          fade
          speed={0.25}
        />
      )}

      <group ref={sun} position={[SUN_POS.x, SUN_POS.y, SUN_POS.z]}>
        <Prop label="sun" url={ASSETS.sun} targetHeight={SUN_H} position={[0, 0, 0]} />
      </group>
      <group ref={moon} position={[MOON_POS.x, MOON_SET_Y, MOON_POS.z]}>
        <Prop label="moon" url={ASSETS.moon} targetHeight={MOON_H} position={[0, 0, 0]} />
      </group>
    </>
  );
}

/** Daylight clouds that crawl toward the sea and dissolve after dusk. */
function DriftCloud({
  pos,
  h,
  speed,
  index,
}: {
  pos: readonly [number, number, number];
  h: number;
  speed: number;
  index: number;
}) {
  const wrap = useRef<Group>(null);

  useFrame((state) => {
    const node = wrap.current;
    if (!node) return;
    const day = 1 - STATE.phase;
    node.visible = day > 0.1;
    const travel = 70;
    const x = pos[0] - ((state.clock.elapsedTime * speed * 2.4 + index * 11) % travel);
    node.position.set(x, pos[1], pos[2]);
  });

  return (
    <group ref={wrap} position={pos as unknown as [number, number, number]}>
      <Float
        speed={speed}
        rotationIntensity={0.04}
        floatIntensity={1.2}
        floatingRange={[-1.4, 1.4]}
      >
        <Prop
          label={`cloud ${index + 1}`}
          url={ASSETS.cloud}
          targetHeight={CLOUD_H * h}
          position={[0, 0, 0]}
        />
      </Float>
    </group>
  );
}

/** Sage sparkles among the trees — night only. */
function NightHaze({ count }: { count: number }) {
  const [isNight, setIsNight] = useState(() => STATE.phase > 0.5);

  useFrame(() => {
    const night = STATE.phase > 0.45;
    if (night !== isNight) setIsNight(night);
  });

  if (!isNight) return null;

  return (
    <Sparkles
      count={count}
      scale={[40, 14, 40]}
      position={[TREE_POS[0], TREE_POS[1] + 5, TREE_POS[2]]}
      size={2.4}
      speed={0.22}
      opacity={0.7}
      color="#c5d4a0"
    />
  );
}

/** Raft sits on the sea at the beach and rides the swell. */
function RaftOnWater() {
  const wrap = useRef<Group>(null);

  useFrame((state) => {
    const node = wrap.current;
    if (!node) return;
    const t = state.clock.elapsedTime;
    node.position.y = RAFT_POS[1] + Math.sin(t * 0.55) * 0.05;
    node.rotation.z = Math.sin(t * 0.42) * 0.02;
    node.rotation.x = Math.cos(t * 0.31) * 0.014;
  });

  return (
    <group ref={wrap} position={RAFT_POS}>
      <Prop
        label="raft"
        url={ASSETS.raft}
        targetHeight={RAFT_H}
        position={[0, 0, 0]}
        rotationY={1.15}
        castShadow
      />
    </group>
  );
}

/* ===========================================================================
 * SCENE
 * ======================================================================== */

function Scene({
  quality,
  controlsEnabled,
  zoom,
  intro,
  reduceMotion,
}: {
  quality: Quality;
  controlsEnabled: boolean;
  zoom: boolean;
  intro: boolean;
  reduceMotion: boolean;
}) {
  return (
    <>
      <Clock />
      <Shot intro={intro} />
      <SceneLights shadowMap={quality.shadowMap} />
      <SkyLayer stars={quality.stars} />

      <Desert segments={quality.desertSegments} />
      <SandShadows segments={quality.desertSegments} />
      <Sea />

      {/* ---------- INLAND: THE SOLITARY MOUNTAIN ---------- */}
      <Prop
        label="desert mountain"
        url={ASSETS.mountain}
        targetHeight={MOUNTAIN_H}
        position={MOUNTAIN_POS}
        rotationY={0.85}
      />

      {/* ---------- BEACH WATER: THE RAFT ---------- */}
      <RaftOnWater />

      {/* ---------- COAST: THE DRY TREES + THE TINY FIGURE ---------- */}
      <Prop
        label="dry tree (hero)"
        url={ASSETS.tree}
        targetHeight={TREE_H}
        position={TREE_POS}
        rotationY={0.35}
        castShadow
      />
      <Prop
        label="figure"
        url={ASSETS.figure}
        targetHeight={FIGURE_H}
        position={FIGURE_POS}
        rotationY={-0.7}
        castShadow
      />

      {/* The simplified export: these are 7–13 m and seen from 20 m+, where
          the hero tree's twig-tip detail is sub-pixel. */}
      {COAST_TREES.map((t, i) => (
        <Prop
          key={i}
          label={`dry tree ${i + 2}`}
          url={ASSETS.treeFar}
          targetHeight={TREE_H * t.h}
          position={onSand(t.x, t.z, t.sink)}
          rotationY={t.rot}
          castShadow
        />
      ))}

      {/* ---------- CLOUDS — daylight only, drifting toward the sea ---------- */}
      {CLOUDS.map((c, i) => (
        <DriftCloud key={i} {...c} index={i} />
      ))}

      {/* ---------- KITES ---------- */}
      <AssetBoundary key="kites-grounded" label="kites">
        <Suspense fallback={null}>
          <Kites />
        </Suspense>
      </AssetBoundary>

      <Motes count={quality.motes} />

      <NightHaze count={quality.sparkles} />

      <MistBanks count={quality.mist} />

      <DioramaControls enabled={controlsEnabled} zoom={zoom} />
      <Explorer reduceMotion={reduceMotion} />
    </>
  );
}

/* ===========================================================================
 * PAGE-LEVEL BOUNDARY
 * ======================================================================== */

class SceneBoundary extends React.Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: Error) {
    console.error("[ArtScene] scene failed:", error);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div
        className="flex h-full w-full flex-col items-center justify-center gap-4 bg-[#0d0725] px-6 text-center"
        role="alert"
      >
        <p className="font-sans text-[0.6rem] tracking-[0.28em] text-white/40 uppercase">
          The coast is not available right now
        </p>
        <button
          type="button"
          onClick={() => this.setState({ failed: false })}
          className="min-h-11 rounded-full border-2 border-[#f6efe2] bg-[#f6efe2] px-5 font-sans text-[0.68rem] tracking-[0.22em] text-black uppercase"
        >
          Try again
        </button>
      </div>
    );
  }
}

/* ===========================================================================
 * OVERLAY — the DOM layer over the canvas
 * ======================================================================== */

const POEM = [
  "Footprints fade in the whispering sand,",
  "Where the dry wood meets the endless sea.",
  "Sun and moon dance hand in hand,",
  "In this silent world, meant just for me.",
] as const;

/** The scale the whole piece rests on, set like a film slate. */
const SLATE = [
  ["Figure", "0.62 m"],
  ["Tree", "18 m"],
  ["Mountain", "160 m"],
] as const;

const CREAM = "#f6efe2";
/** Long, soft deceleration — a camera settling, not a UI snapping. */
const EASE_CINEMA = [0.22, 1, 0.36, 1] as const;

/**
 * Black cover over the canvas until the models are in, so the scene is
 * revealed whole instead of assembling itself tree by tree. Lives in the DOM,
 * not inside the Canvas, so it is plain HTML the browser paints immediately.
 */
function Curtain({
  lifted,
  progress,
  reduceMotion,
}: {
  lifted: boolean;
  progress: number;
  reduceMotion: boolean;
}) {
  return (
    <AnimatePresence>
      {!lifted && (
        <motion.div
          key="curtain"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduceMotion ? 0.2 : 1.8, ease: EASE_CINEMA }}
          className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center gap-5 bg-[#05070f]"
          role="status"
          aria-live="polite"
        >
          <span className="font-sans text-[0.58rem] tracking-[0.5em] text-[#f6efe2]/45 uppercase">
            Crossing
          </span>
          <span className="relative block h-px w-40 overflow-hidden bg-[#f6efe2]/12 sm:w-56">
            <span
              className="absolute inset-y-0 left-0 bg-[#f6efe2]/80 transition-[width] duration-700 ease-out"
              style={{ width: `${Math.max(2, progress)}%` }}
            />
          </span>
          <span className="font-display text-sm text-[#f6efe2]/55 tabular-nums">
            {Math.round(progress)}%
          </span>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function SkyToggle({
  isNight,
  onChange,
}: {
  isNight: boolean;
  onChange: (night: boolean) => void;
}) {
  const modes = [
    { night: false, label: "Day", Icon: Sun },
    { night: true, label: "Night", Icon: Moon },
  ] as const;

  return (
    <div
      role="group"
      aria-label="Time of day"
      className="absolute top-[max(1rem,env(safe-area-inset-top))] right-[max(0.75rem,env(safe-area-inset-right))] z-30 flex flex-col items-stretch gap-1 rounded-2xl border-2 border-[#f6efe2] bg-black/75 p-1.5 shadow-[0_18px_50px_rgba(0,0,0,0.6)] backdrop-blur-md sm:top-6 sm:right-6 sm:p-2"
    >
      <p className="px-2 pt-1 text-center font-sans text-[0.56rem] tracking-[0.36em] text-[#f6efe2]/80 uppercase sm:text-[0.6rem]">
        Sky
      </p>
      <div className="flex">
        {modes.map(({ night, label, Icon }) => {
          const active = night === isNight;
          return (
            <button
              key={label}
              type="button"
              onClick={() => onChange(night)}
              aria-pressed={active}
              className={`relative isolate flex min-h-12 min-w-20 items-center justify-center gap-2 rounded-xl px-4 font-sans text-[0.7rem] tracking-[0.22em] uppercase transition-colors duration-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f6efe2] sm:min-w-24 sm:text-[0.74rem] ${
                active ? "text-black" : "text-[#f6efe2]/65 hover:text-[#f6efe2]"
              }`}
            >
              {/* One pill that glides between the two — the switch reads as
                  a single object moving, like the sky it controls. */}
              {active && (
                <motion.span
                  layoutId="art-sky-pill"
                  className="absolute inset-0 -z-10 rounded-xl bg-[#f6efe2]"
                  transition={{ type: "spring", stiffness: 360, damping: 34 }}
                />
              )}
              <Icon aria-hidden="true" className="size-3.5" strokeWidth={1.6} />
              {label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ===========================================================================
 * PUBLIC COMPONENT
 * ======================================================================== */

export interface ArtLonelinessSceneProps {
  className?: string;
}

export default function ArtLonelinessScene({
  className = "h-[86svh] w-full",
}: ArtLonelinessSceneProps) {
  const reduceMotion = useReducedMotion() ?? false;
  const host = useRef<HTMLDivElement>(null);

  /* Decided once. `ssr: false` in the mount means window always exists. */
  const [quality] = useState(detectQuality);
  const [coarse] = useState(() => window.matchMedia("(pointer: coarse)").matches);
  /* The establishing shot is motion for its own sake — skip it entirely when
     the visitor has asked for less. Decided once, before the first frame. */
  const [intro] = useState(
    () => !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [waypoint, setWaypoint] = useState<WaypointId>("overlook");
  const [dpr, setDpr] = useState(() => (quality.dpr[0] + quality.dpr[1]) / 2);

  const [isNight, setIsNight] = useState(() => {
    const night = !isLocalDaytime();
    STATE.night = night;
    STATE.ramp = night ? 1 : 0;
    STATE.phase = night ? 1 : 0;
    return night;
  });

  /** Off screen → the render loop stops. Nobody watches a sunset they
      scrolled past, and a phone should not pay for it. */
  const [onScreen, setOnScreen] = useState(true);
  /** Mouse: wheel-zoom is live. Touch: the canvas takes gestures at all. */
  const [engaged, setEngaged] = useState(false);

  /* Curtain latch. Set during render (React's sanctioned pattern for state
     derived from a changing input) so it never flickers back down when a
     late cloud starts loading after the reveal. */
  const { active, progress } = useProgress();
  const [lifted, setLifted] = useState(false);
  if (!lifted && !active && progress >= 100) setLifted(true);

  /* The curtain lifts → the camera comes in from the sea. */
  useEffect(() => {
    if (lifted && intro) requestFlight("overlook", INTRO_SECONDS);
  }, [lifted, intro]);

  const flyTo = (id: WaypointId) => {
    requestFlight(id, FLIGHT_SECONDS);
    setWaypoint(id);
  };

  useEffect(() => {
    /* A model that hangs forever must not hold the whole scene hostage. */
    const id = window.setTimeout(() => setLifted(true), 15000);
    return () => window.clearTimeout(id);
  }, []);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        const visible = entry?.isIntersecting ?? true;
        setOnScreen(visible);
        if (!visible) setEngaged(false);
      },
      { rootMargin: "160px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!engaged) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setEngaged(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [engaged]);

  const setSky = (night: boolean) => {
    STATE.night = night;
    setIsNight(night);
  };

  /* On touch, while exploring, the verse and slate step aside for the view. */
  const hideCopy = coarse && engaged;
  const [dprMin, dprMax] = quality.dpr;

  return (
    <div
      ref={host}
      className={`relative isolate overflow-hidden bg-[#05070f] ${className}`}
      onPointerDown={coarse ? undefined : () => setEngaged(true)}
      onPointerLeave={coarse ? undefined : () => setEngaged(false)}
    >
      <SceneBoundary key="art-diorama-v4">
        <Canvas
          dpr={dpr}
          frameloop={onScreen ? "always" : "never"}
          shadows="percentage"
          gl={{
            antialias: true,
            alpha: false,
            powerPreference: "high-performance",
            toneMapping: ACESFilmicToneMapping,
            toneMappingExposure: 0.94,
          }}
          /* Inline style, not a class: R3F writes pointer-events inline on
             this div, and inline beats any utility class. */
          style={{
            pointerEvents: coarse && !engaged ? "none" : "auto",
            touchAction: "none",
          }}
          className="h-full w-full"
        >
          <PerformanceMonitor
            flipflops={3}
            onChange={({ factor }) =>
              setDpr(Math.round(MathUtils.lerp(dprMin, dprMax, factor) * 10) / 10)
            }
            onFallback={() => setDpr(dprMin)}
          />
          <Suspense fallback={null}>
            <Scene
              quality={quality}
              controlsEnabled={!coarse || engaged}
              zoom={engaged}
              intro={intro}
              reduceMotion={reduceMotion}
            />
          </Suspense>
        </Canvas>
      </SceneBoundary>

      {/* ---------- ATMOSPHERE: vignette + a scrim under the verse ---------- */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-10 bg-[radial-gradient(ellipse_at_50%_42%,transparent_52%,rgba(3,4,10,0.5)_100%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-[46%] bg-gradient-to-t from-black/60 via-black/20 to-transparent"
      />

      {/* ---------- THE VERSE — revealed a line at a time after the curtain ---------- */}
      <motion.div
        className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex justify-center px-5 pb-[max(1.5rem,calc(env(safe-area-inset-bottom)+1rem))] sm:px-6 sm:pb-16 lg:pb-20"
        animate={{ opacity: hideCopy ? 0 : 1 }}
        transition={{ duration: 0.6, ease: EASE_CINEMA }}
      >
        <blockquote className="max-w-lg text-center">
          <p
            className="font-display text-[clamp(0.86rem,3.5vw,1.4rem)] leading-[1.8] font-normal tracking-[0.012em] text-balance italic sm:leading-[1.9]"
            style={{
              color: CREAM,
              textShadow: "0 1px 12px rgba(0,0,0,0.55)",
            }}
          >
            {POEM.map((line, i) => (
              <motion.span
                key={line}
                className="block"
                initial={reduceMotion ? false : { opacity: 0, y: 14, filter: "blur(6px)" }}
                animate={
                  lifted || reduceMotion
                    ? { opacity: 1, y: 0, filter: "blur(0px)" }
                    : undefined
                }
                transition={{ duration: 1.6, delay: 0.6 + i * 0.6, ease: EASE_CINEMA }}
              >
                {line}
              </motion.span>
            ))}
          </p>
        </blockquote>
      </motion.div>

      {/* ---------- SCALE SLATE — the proportion the piece is about ---------- */}
      <motion.dl
        className="pointer-events-none absolute bottom-20 left-10 z-10 hidden flex-col gap-2 border-l border-[#f6efe2]/25 pl-4 lg:flex"
        initial={reduceMotion ? false : { opacity: 0 }}
        animate={lifted || reduceMotion ? { opacity: hideCopy ? 0 : 1 } : undefined}
        transition={{ duration: 1.4, delay: 3.2, ease: EASE_CINEMA }}
      >
        {SLATE.map(([name, size]) => (
          <div key={name} className="flex items-baseline gap-3">
            <dt className="w-20 font-sans text-[0.55rem] tracking-[0.34em] text-[#f6efe2]/45 uppercase">
              {name}
            </dt>
            <dd className="font-display text-sm text-[#f6efe2]/80 italic tabular-nums">
              {size}
            </dd>
          </div>
        ))}
      </motion.dl>

      {/* ---------- HOW TO LOOK — hint on mouse, a real control on touch ---------- */}
      <div className="absolute top-[max(1rem,env(safe-area-inset-top))] left-[max(0.75rem,env(safe-area-inset-left))] z-30 sm:top-6 sm:left-6">
        {coarse ? (
          <button
            type="button"
            onClick={() => setEngaged((v) => !v)}
            aria-pressed={engaged}
            className={`flex min-h-12 items-center gap-2 rounded-full border-2 border-[#f6efe2] px-5 font-sans text-[0.68rem] tracking-[0.24em] uppercase shadow-[0_18px_50px_rgba(0,0,0,0.6)] backdrop-blur-md transition-colors duration-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f6efe2] ${
              engaged ? "bg-[#f6efe2] text-black" : "bg-black/75 text-[#f6efe2]"
            }`}
          >
            {engaged ? "Done" : "Explore"}
          </button>
        ) : (
          <p
            aria-live="polite"
            className="rounded-full bg-black/35 px-4 py-2 font-sans text-[0.56rem] tracking-[0.32em] text-[#f6efe2]/60 uppercase backdrop-blur-sm"
          >
            {engaged ? "Scroll to zoom · Esc to release" : "Drag to look · Click to zoom"}
          </p>
        )}
      </div>

      {/* ---------- WAYMARKS — fly the camera through the world ----------
          Desktop: a column on the left edge. Touch: a row along the bottom,
          only while exploring, so it never covers the verse. */}
      {(!coarse || engaged) && (
        <nav
          aria-label="Waymarks"
          className={
            coarse
              ? "absolute inset-x-0 bottom-0 z-30 overflow-x-auto px-[max(0.75rem,env(safe-area-inset-left))] pb-[max(1rem,calc(env(safe-area-inset-bottom)+0.5rem))]"
              : "absolute top-1/2 left-6 z-30 -translate-y-1/2"
          }
        >
          <ul className={coarse ? "flex w-max gap-2" : "flex flex-col gap-1"}>
            {WAYPOINTS.map((w) => {
              const here = w.id === waypoint;
              return (
                <li key={w.id}>
                  <button
                    type="button"
                    onClick={() => flyTo(w.id)}
                    aria-current={here ? "location" : undefined}
                    className={`group flex min-h-11 items-center gap-3 rounded-full px-3 font-epic text-[0.62rem] tracking-[0.26em] whitespace-nowrap uppercase transition-colors duration-500 focus-visible:outline-2 focus-visible:outline-[#f6efe2] ${
                      coarse ? "bg-black/60 backdrop-blur-md" : ""
                    } ${here ? "text-[#9ff5da]" : "text-[#f6efe2]/55 hover:text-[#f6efe2]"}`}
                  >
                    <span
                      aria-hidden="true"
                      className={`size-1.5 rotate-45 border transition-all duration-500 ${
                        here
                          ? "border-[#9ff5da] bg-[#9ff5da] shadow-[0_0_10px_2px_rgb(95_212_176/0.7)]"
                          : "border-[#f6efe2]/50 group-hover:border-[#f6efe2]"
                      }`}
                    />
                    <span className={here ? "[text-shadow:0_0_12px_rgb(159_245_218/0.6)]" : undefined}>
                      {w.label}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>
      )}

      <SkyToggle isNight={isNight} onChange={setSky} />

      <Curtain lifted={lifted} progress={progress} reduceMotion={reduceMotion} />
    </div>
  );
}

/* ---------------------------------------------------------------------------
 * PREFETCH — the ground-level models only. The sky bodies and clouds arrive
 * during the first cycle and are not needed for the opening frame. This runs
 * when the chunk loads, which ArtLonelinessMount delays until the section is
 * near the viewport — so it never competes with the hero image for bandwidth.
 * ------------------------------------------------------------------------ */

useGLTF.preload(ASSETS.tree, DRACO_PATH, true);
useGLTF.preload(ASSETS.treeFar, DRACO_PATH, true);
useGLTF.preload(ASSETS.mountain, DRACO_PATH, true);
useGLTF.preload(ASSETS.figure, DRACO_PATH, true);
useGLTF.preload(ASSETS.raft, DRACO_PATH, true);

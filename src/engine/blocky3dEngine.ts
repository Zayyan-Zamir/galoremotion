import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import type {
  CameraMotion,
  CharacterArchetype,
  CharacterPreset,
  SceneItem,
  SceneMood,
  VisualStyle,
} from "../types/motion";

export type BlockyEnvId =
  | "ruang_tamu"
  | "teras"
  | "kamar"
  | "dapur"
  | "jalan"
  | "gang"
  | "kantor"
  | "studio"
  | "kelas"
  | "warung"
  | "sekolah"
  | "pos_ronda";
export type BlockyMoodId =
  | "day"
  | "interior"
  | "golden"
  | "overcast"
  | "dream"
  | "dusk"
  | "night"
  | "dark"
  | "eerie"
  | "paper";

export type BlockyCameraShot =
  | "medium"
  | "full"
  | "closeup"
  | "extreme"
  | "wide"
  | "low_angle"
  | "over_shoulder"
  | "crash"
  | "shake"
  | "orbit"
  | "push"
  | "pull"
  | "pan_left"
  | "pan_right";

export type BlockyExpression =
  | "normal"
  | "bicara"
  | "kaget"
  | "marah"
  | "sedih"
  | "senang"
  | "curiga"
  | "tidur"
  | "panik"
  | "malu"
  | "bangga"
  | "bingung"
  | "mengantuk"
  | "sinis"
  | "jijik"
  | "terharu";

export type BlockyAction =
  | "idle"
  | "bicara"
  | "berjalan"
  | "berlari"
  | "kaget"
  | "marah"
  | "sedih"
  | "tertawa"
  | "berpikir"
  | "nunjuk"
  | "main_hp"
  | "duduk"
  | "melambai"
  | "jempol"
  | "tepuk_tangan"
  | "angkat_bahu"
  | "joget"
  | "mengangguk"
  | "geleng"
  | "tutup_muka"
  | "sujud_lelah"
  | "merayakan"
  | "mengendap";

export type BlockyPropId =
  | "none"
  | "hp"
  | "uang"
  | "mangkok"
  | "sapu"
  | "buku"
  | "laptop"
  | "kopi"
  | "kado"
  | "mic"
  | "sepeda"
  | "motor"
  | "mobil"
  | "gerobak"
  | "paket"
  | "belanjaan"
  | "bola"
  | "payung"
  | "galon"
  | "kunci"
  | "helm";

export type BlockyRoleId =
  | "hero"
  | "ibu"
  | "ayah"
  | "kakak"
  | "dino"
  | "teman";

export interface BlockyActorSpec {
  id?: string;
  role?: BlockyRoleId | string;
  archetype?: CharacterArchetype | "dino_kostum";
  name?: string;
  x?: number;
  z?: number;
  rotY?: number;
  scale?: number;
  action?: BlockyAction | string;
  expression?: BlockyExpression | string;
  prop?: BlockyPropId | string;
  shirtColor?: string;
  pantsColor?: string;
  skinColor?: string;
  hairColor?: string;
  uniform?: "none" | "sd" | "smp" | "sma";
  backpack?: boolean | string;
  bike?: boolean | "normal" | "flat" | "rusty" | "rusty_flat";
  helmet?: boolean | string;
  vehicle?: "none" | "sepeda" | "motor" | "ojol" | "mobil" | "gerobak";
  vehicleFlat?: boolean;
  vehicleColor?: string;
}

export interface BlockyDirectorInput {
  environment?: BlockyEnvId | string;
  mood?: BlockyMoodId | string;
  camera?: BlockyCameraShot | CameraMotion | string;
  actors?: BlockyActorSpec[];
  accentColor?: string;
  secondaryColor?: string;
  cameraFocusX?: number;
  cameraFocusY?: number;
  cameraFocusZ?: number;
  speakingActorIndex?: number;
}

export interface BlockyRenderContext {
  scene: SceneItem;
  allScenes?: SceneItem[];
  sceneIndex: number;
  progress: number;
  globalTime: number;
  style: VisualStyle;
  accentColor: string;
  character?: CharacterPreset;
  director?: BlockyDirectorInput;
}

// Reusable scratch math objects (zero GC in render loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();

interface EngineSingleton {
  renderer: THREE.WebGLRenderer;
  glCanvas: HTMLCanvasElement;
  isSoftwareGl: boolean;
  maxAnisotropy: number;
  envMap: THREE.Texture;
  contextLost: boolean;
  lastInitAttemptMs: number;
  scene: THREE.Scene;
  hemiLight: THREE.HemisphereLight;
  keyLight: THREE.DirectionalLight;
  rimLight: THREE.DirectionalLight;
  camera: THREE.PerspectiveCamera;
  actorsGroup: THREE.Group;
  envCache: Map<string, { group: THREE.Group; animatedBars: { mesh: THREE.Mesh; phase: number }[] }>;
  activeEnvKey: string;
  geoCache: Map<string, THREE.BufferGeometry>;
  matCache: Map<string, THREE.Material>;
  texCache: Map<string, THREE.CanvasTexture>;
  toonGradientTex: THREE.DataTexture;
  inkOutlineMat: THREE.ShaderMaterial;
  inkOutlineThinMat: THREE.ShaderMaterial;
  faceTexPool: {
    canvas: HTMLCanvasElement;
    ctx: CanvasRenderingContext2D;
    tex: THREE.CanvasTexture;
    lastKey: string;
  }[];
  contactShadowTex: THREE.CanvasTexture;
}

// 9 pastel cel-shaded diorama mood palettes (sky, fog, light, shadow & vignette)
interface MoodConfig {
  sky: string;
  fogColor: string;
  fogNear: number;
  fogFar: number;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  keyColor: string;
  keyIntensity: number;
  keyPos: [number, number, number];
  rimIntensity: number;
  vignette: number;
  gradeTint: string | null;
  legacyStageMood: "paper" | "dusk" | "night";
}

const MOOD_PRESETS: Record<Exclude<BlockyMoodId, "paper">, MoodConfig> = {
  day: {
    sky: "#98D4F5",
    fogColor: "#D8EEF4",
    fogNear: 11,
    fogFar: 28,
    hemiSky: "#E8F6FF",
    hemiGround: "#C9B093",
    hemiIntensity: 1.38,
    keyColor: "#FFF6DE",
    keyIntensity: 1.55,
    keyPos: [-3.8, 6.4, 5.2],
    rimIntensity: 0.42,
    vignette: 0.16,
    gradeTint: null,
    legacyStageMood: "paper",
  },
  interior: {
    sky: "#E8D9B8",
    fogColor: "#E6DCC8",
    fogNear: 11,
    fogFar: 27,
    hemiSky: "#FFF4E0",
    hemiGround: "#B89A78",
    hemiIntensity: 1.35,
    keyColor: "#FFF1C4",
    keyIntensity: 1.55,
    keyPos: [-3.4, 5.8, 5.6],
    rimIntensity: 0.36,
    vignette: 0.22,
    gradeTint: "rgba(255, 241, 200, 0.04)",
    legacyStageMood: "paper",
  },
  golden: {
    sky: "#F5B87F",
    fogColor: "#F7CF9C",
    fogNear: 9.5,
    fogFar: 24,
    hemiSky: "#FFE4B5",
    hemiGround: "#A3858F",
    hemiIntensity: 1.28,
    keyColor: "#FFD494",
    keyIntensity: 1.72,
    keyPos: [-5.4, 4.2, 4.8],
    rimIntensity: 0.55,
    vignette: 0.26,
    gradeTint: "rgba(255, 196, 128, 0.07)",
    legacyStageMood: "dusk",
  },
  overcast: {
    sky: "#ADC3CF",
    fogColor: "#CFD9DE",
    fogNear: 8.5,
    fogFar: 22,
    hemiSky: "#DCE6EC",
    hemiGround: "#8E96A3",
    hemiIntensity: 1.4,
    keyColor: "#EEF3F7",
    keyIntensity: 1.05,
    keyPos: [-2.6, 7.2, 4.8],
    rimIntensity: 0.28,
    vignette: 0.28,
    gradeTint: "rgba(180, 200, 214, 0.06)",
    legacyStageMood: "paper",
  },
  dream: {
    sky: "#D4C2F5",
    fogColor: "#F1D9EE",
    fogNear: 9,
    fogFar: 24,
    hemiSky: "#F7E6FA",
    hemiGround: "#9E84B8",
    hemiIntensity: 1.38,
    keyColor: "#FFEAF8",
    keyIntensity: 1.45,
    keyPos: [-2.8, 6.2, 5.4],
    rimIntensity: 0.6,
    vignette: 0.2,
    gradeTint: "rgba(232, 180, 255, 0.07)",
    legacyStageMood: "paper",
  },
  dusk: {
    sky: "#6D629C",
    fogColor: "#B38BA5",
    fogNear: 8.5,
    fogFar: 22,
    hemiSky: "#EFA79B",
    hemiGround: "#5D4F7A",
    hemiIntensity: 1.02,
    keyColor: "#FFC29E",
    keyIntensity: 1.48,
    keyPos: [-5.2, 3.6, 4.6],
    rimIntensity: 0.62,
    vignette: 0.36,
    gradeTint: "rgba(218, 128, 146, 0.06)",
    legacyStageMood: "dusk",
  },
  night: {
    sky: "#23305C",
    fogColor: "#334374",
    fogNear: 8,
    fogFar: 22,
    hemiSky: "#7D95D6",
    hemiGround: "#2C3152",
    hemiIntensity: 0.92,
    keyColor: "#C8E2FF",
    keyIntensity: 1.25,
    keyPos: [3.6, 6.2, 5.0],
    rimIntensity: 0.72,
    vignette: 0.48,
    gradeTint: "rgba(92, 120, 200, 0.07)",
    legacyStageMood: "night",
  },
  dark: {
    sky: "#151A2E",
    fogColor: "#1B2238",
    fogNear: 6.5,
    fogFar: 18,
    hemiSky: "#6B7AA8",
    hemiGround: "#1E2236",
    hemiIntensity: 0.78,
    keyColor: "#FFE8C4",
    keyIntensity: 1.28,
    keyPos: [2.8, 5.0, 4.8],
    rimIntensity: 0.68,
    vignette: 0.6,
    gradeTint: "rgba(20, 26, 48, 0.12)",
    legacyStageMood: "night",
  },
  eerie: {
    sky: "#1E352B",
    fogColor: "#2E4A3E",
    fogNear: 6.5,
    fogFar: 18,
    hemiSky: "#84C2A6",
    hemiGround: "#253833",
    hemiIntensity: 0.88,
    keyColor: "#CCF8DE",
    keyIntensity: 1.22,
    keyPos: [3.0, 5.6, 4.8],
    rimIntensity: 0.68,
    vignette: 0.54,
    gradeTint: "rgba(70, 150, 118, 0.08)",
    legacyStageMood: "night",
  },
};

function resolveMoodConfig(moodId: string): { id: Exclude<BlockyMoodId, "paper">; cfg: MoodConfig } {
  const key = moodId.toLowerCase();
  if (key === "paper") return { id: "day", cfg: MOOD_PRESETS.day };
  if (key in MOOD_PRESETS) {
    const id = key as Exclude<BlockyMoodId, "paper">;
    return { id, cfg: MOOD_PRESETS[id] };
  }
  return { id: "day", cfg: MOOD_PRESETS.day };
}

function createToonGradientMap(): THREE.DataTexture {
  // Soft 3-step creamy pastel cel ramp: bright warm shadow floor (~71%), smooth midtone (~88%), crisp highlight (100%)
  const data = new Uint8Array([
    182, 182, 182, 255,
    224, 224, 224, 255,
    255, 255, 255, 255,
  ]);
  const tex = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

const INK_OUTLINE_HEX = "#3A2418";

function createInkOutlineShaderMat(thickness: number): THREE.ShaderMaterial {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(INK_OUTLINE_HEX) },
      uThickness: { value: thickness },
    },
    vertexShader: /* glsl */ `
      uniform float uThickness;
      void main() {
        vec3 extruded = position + normalize(normal) * uThickness;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(extruded, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      void main() {
        gl_FragColor = vec4(uColor, 1.0);
      }
    `,
    side: THREE.BackSide,
    depthWrite: true,
  });
  mat.userData.shared = true;
  mat.userData.isInkOutline = true;
  return mat;
}

function attachInkOutlines(eng: EngineSingleton, root: THREE.Object3D, thin = false): void {
  const targets: THREE.Mesh[] = [];
  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    if (obj.userData?.isInkOutline || obj.userData?.skipOutline) return;
    if (obj.geometry instanceof THREE.PlaneGeometry) return;
    const mat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
    if (mat && "transparent" in mat && mat.transparent) return;
    targets.push(obj);
  });

  for (const mesh of targets) {
    const useThin = thin || Boolean(mesh.userData?.thinOutline);
    const hull = new THREE.Mesh(
      mesh.geometry,
      useThin ? eng.inkOutlineThinMat : eng.inkOutlineMat
    );
    hull.userData.isInkOutline = true;
    mesh.add(hull);
  }
}

let engineSingleton: EngineSingleton | null = null;
let webglUnavailable = false;
let lastEngineRetryMs = 0;

function detectSoftwareWebGl(): boolean {
  if (typeof document === "undefined") return true;
  try {
    const probe = document.createElement("canvas");
    const gl = probe.getContext("webgl2") || probe.getContext("webgl");
    if (!gl) return true;
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || "");
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const g = c.getContext("2d");
  if (g) {
    const grad = g.createRadialGradient(64, 64, 6, 64, 64, 60);
    grad.addColorStop(0, "rgba(58, 36, 24, 0.36)");
    grad.addColorStop(0.58, "rgba(58, 36, 24, 0.16)");
    grad.addColorStop(1, "rgba(58, 36, 24, 0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function disposeEngine(eng: EngineSingleton) {
  try {
    eng.envCache.forEach(({ group }) => {
      group.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          if (obj.geometry instanceof THREE.PlaneGeometry && !obj.userData?.cachedGeo) obj.geometry.dispose();
          if (obj.material instanceof THREE.Material && obj.material.userData?.disposePerFrame) {
            obj.material.dispose();
          }
        }
      });
    });
    eng.envCache.clear();
    eng.geoCache.forEach((g) => g.dispose());
    eng.geoCache.clear();
    eng.matCache.forEach((m) => m.dispose());
    eng.matCache.clear();
    eng.texCache.forEach((t) => t.dispose());
    eng.texCache.clear();
    eng.faceTexPool.forEach((slot) => slot.tex.dispose());
    eng.faceTexPool.length = 0;
    eng.contactShadowTex.dispose();
    eng.toonGradientTex.dispose();
    eng.inkOutlineMat.dispose();
    eng.inkOutlineThinMat.dispose();
    eng.envMap.dispose();
    eng.keyLight.shadow.map?.dispose();
    eng.renderer.dispose();
  } catch {
    // ignore cleanup errors
  }
}

function getEngine(): EngineSingleton | null {
  if (webglUnavailable || typeof document === "undefined") return null;
  if (engineSingleton) {
    if (!engineSingleton.contextLost) return engineSingleton;
    const now = performance.now();
    if (now - lastEngineRetryMs < 1200) return null;
    lastEngineRetryMs = now;
    disposeEngine(engineSingleton);
    engineSingleton = null;
  }

  try {
    const isSoftwareGl = detectSoftwareWebGl();
    const glCanvas = document.createElement("canvas");
    const renderer = new THREE.WebGLRenderer({
      canvas: glCanvas,
      antialias: !isSoftwareGl,
      alpha: false,
      powerPreference: "high-performance",
      preserveDrawingBuffer: true,
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.setPixelRatio(1);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envMap = pmremGenerator.fromScene(roomEnv, 0.04).texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy() || 1);

    // Persistent scene, lights (single reusable shadow map -> zero VRAM leak!), camera, and actors group
    const scene = new THREE.Scene();
    scene.environment = envMap;

    const hemiLight = new THREE.HemisphereLight("#E0F2FE", "#78350F", 1.05);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight("#FFFBEB", 1.85);
    keyLight.position.set(4.5, 7.5, 5.5);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(512, 512);
      keyLight.shadow.camera.left = -6;
      keyLight.shadow.camera.right = 6;
      keyLight.shadow.camera.top = 6;
      keyLight.shadow.camera.bottom = -6;
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 22;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight("#FACC15", 0.9);
    rimLight.position.set(-4.5, 4.2, -4.5);
    scene.add(rimLight);

    const actorsGroup = new THREE.Group();
    scene.add(actorsGroup);

    const camera = new THREE.PerspectiveCamera(40, 9 / 16, 0.1, 60);

    const singleton: EngineSingleton = {
      renderer,
      glCanvas,
      isSoftwareGl,
      maxAnisotropy,
      envMap,
      contextLost: false,
      lastInitAttemptMs: performance.now(),
      scene,
      hemiLight,
      keyLight,
      rimLight,
      camera,
      actorsGroup,
      envCache: new Map(),
      activeEnvKey: "",
      geoCache: new Map(),
      matCache: new Map(),
      texCache: new Map(),
      toonGradientTex: createToonGradientMap(),
      inkOutlineMat: createInkOutlineShaderMat(0.0145),
      inkOutlineThinMat: createInkOutlineShaderMat(0.0085),
      faceTexPool: [],
      contactShadowTex: createContactShadowTexture(),
    };

    glCanvas.addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
      singleton.contextLost = true;
    });
    glCanvas.addEventListener("webglcontextrestored", () => {
      singleton.contextLost = false;
    });

    engineSingleton = singleton;
    return singleton;
  } catch {
    webglUnavailable = true;
    return null;
  }
}

function getBeveledBoxGeometry(
  eng: EngineSingleton,
  w: number,
  h: number,
  d: number,
  bevel = 0.035
): THREE.BufferGeometry {
  const b = Math.min(bevel, w * 0.18, h * 0.18, d * 0.18);
  const key = `bev:${w.toFixed(3)}:${h.toFixed(3)}:${d.toFixed(3)}:${b.toFixed(3)}`;
  const cached = eng.geoCache.get(key);
  if (cached) return cached;

  const iw = Math.max(0.02, w - b * 2);
  const ih = Math.max(0.02, h - b * 2);
  const id = Math.max(0.02, d - b * 2);

  const shape = new THREE.Shape();
  const hw = iw / 2;
  const hh = ih / 2;
  shape.moveTo(-hw, -hh);
  shape.lineTo(hw, -hh);
  shape.lineTo(hw, hh);
  shape.lineTo(-hw, hh);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: id,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: b,
    bevelThickness: b,
  });
  geo.center();
  geo.computeVertexNormals();
  eng.geoCache.set(key, geo);
  return geo;
}

function getBoxGeometry(
  eng: EngineSingleton,
  w: number,
  h: number,
  d: number
): THREE.BufferGeometry {
  const key = `box:${w.toFixed(3)}:${h.toFixed(3)}:${d.toFixed(3)}`;
  const cached = eng.geoCache.get(key);
  if (cached) return cached;
  const geo = new THREE.BoxGeometry(w, h, d);
  eng.geoCache.set(key, geo);
  return geo;
}

function getCylinderGeometry(
  eng: EngineSingleton,
  rTop: number,
  rBot: number,
  h: number,
  seg = 12
): THREE.BufferGeometry {
  const key = `cyl:${rTop.toFixed(3)}:${rBot.toFixed(3)}:${h.toFixed(3)}:${seg}`;
  const cached = eng.geoCache.get(key);
  if (cached) return cached;
  const geo = new THREE.CylinderGeometry(rTop, rBot, h, seg);
  eng.geoCache.set(key, geo);
  return geo;
}

function getRoundedPillowGeometry(
  eng: EngineSingleton,
  w: number,
  h: number,
  d: number,
  power = 0.44,
  taperBottom = 1.0,
  bellyBulge = 0.0
): THREE.BufferGeometry {
  const key = `pil:${w.toFixed(3)}:${h.toFixed(3)}:${d.toFixed(3)}:${power.toFixed(2)}:${taperBottom.toFixed(2)}:${bellyBulge.toFixed(2)}`;
  const cached = eng.geoCache.get(key);
  if (cached) return cached;

  // Single seamless SphereGeometry deformed into a super-ellipsoid so normals stay 100% continuous (no outline cracks!)
  const geo = new THREE.SphereGeometry(1, 22, 16);
  const pos = geo.attributes.position;
  const hw = w * 0.5;
  const hh = h * 0.5;
  const hd = d * 0.5;

  const sp = (v: number, p: number) => Math.sign(v) * Math.pow(Math.abs(v), p);

  for (let i = 0; i < pos.count; i++) {
    const x0 = pos.getX(i);
    const y0 = pos.getY(i);
    const z0 = pos.getZ(i);
    let sx = sp(x0, power) * hw;
    const sy = sp(y0, power) * hh;
    let sz = sp(z0, power) * hd;

    // Normalized vertical coordinate (-1 bottom .. +1 top)
    const yn = sy / Math.max(0.001, hh);
    // Optional gentle chin/shoulder taper
    const taper = taperBottom !== 1.0 ? 1.0 + (taperBottom - 1.0) * Math.max(0, -yn) * 0.65 : 1.0;
    // Optional cute chibi belly fullness peaking around lower torso
    const belly = bellyBulge !== 0 ? 1.0 + bellyBulge * Math.exp(-Math.pow((yn + 0.18) / 0.55, 2)) : 1.0;

    sx *= taper * belly;
    sz *= taper * belly;
    if (bellyBulge !== 0 && z0 > 0) {
      sz += bellyBulge * hd * 0.28 * z0 * Math.exp(-Math.pow((yn + 0.22) / 0.5, 2));
    }

    pos.setXYZ(i, sx, sy, sz);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  eng.geoCache.set(key, geo);
  return geo;
}

function getCurvedFaceGeometry(
  eng: EngineSingleton,
  w: number,
  h: number,
  bowX: number,
  bowY = 0.015
): THREE.BufferGeometry {
  const key = `cface:${w.toFixed(3)}:${h.toFixed(3)}:${bowX.toFixed(3)}:${bowY.toFixed(3)}`;
  const cached = eng.geoCache.get(key);
  if (cached) return cached;

  const geo = new THREE.PlaneGeometry(w, h, 8, 6);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const nx = x / (w * 0.5 || 1);
    const ny = y / (h * 0.5 || 1);
    const z = -(nx * nx) * bowX - (ny * ny) * bowY;
    pos.setZ(i, z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  eng.geoCache.set(key, geo);
  return geo;
}

function getClothTexture(
  eng: EngineSingleton,
  colorHex: string,
  hasPocket = false,
  centerStripeHex?: string
): THREE.CanvasTexture {
  const key = `cloth:${colorHex}:${hasPocket ? 1 : 0}:${centerStripeHex || ""}`;
  const cached = eng.texCache.get(key);
  if (cached) return cached;

  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const g = c.getContext("2d");
  if (g) {
    g.fillStyle = colorHex;
    g.fillRect(0, 0, 256, 256);

    // Gentle matte vertical cloth softness
    const grad = g.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, "rgba(255,255,255,0.08)");
    grad.addColorStop(0.55, "rgba(255,255,255,0)");
    grad.addColorStop(1, "rgba(58,36,24,0.10)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 256, 256);

    // Subtle hand-drawn horizontal fabric crease lines
    g.strokeStyle = "rgba(58,36,24,0.16)";
    g.lineWidth = 3;
    g.lineCap = "round";
    for (const fy of [82, 136, 192]) {
      g.beginPath();
      g.moveTo(26, fy);
      g.quadraticCurveTo(128, fy + 10, 230, fy - 2);
      g.stroke();
    }

    if (centerStripeHex) {
      g.fillStyle = centerStripeHex;
      g.fillRect(108, 42, 40, 178);
    }

    if (hasPocket) {
      g.strokeStyle = "rgba(58,36,24,0.22)";
      g.lineWidth = 3;
      g.beginPath();
      g.roundRect(148, 92, 44, 48, 8);
      g.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = eng.maxAnisotropy;
  tex.needsUpdate = true;
  eng.texCache.set(key, tex);
  return tex;
}

function getMaterial(
  eng: EngineSingleton,
  colorHex: string,
  _roughness = 0.72,
  _metalness = 0.04,
  emissiveHex?: string,
  emissiveIntensity = 0
): THREE.MeshToonMaterial {
  const key = `toon:${colorHex}:${emissiveHex || ""}:${emissiveIntensity.toFixed(2)}`;
  const cached = eng.matCache.get(key);
  if (cached instanceof THREE.MeshToonMaterial) return cached;
  const mat = new THREE.MeshToonMaterial({
    color: colorHex,
    gradientMap: eng.toonGradientTex,
    ...(emissiveHex
      ? { emissive: emissiveHex, emissiveIntensity }
      : {}),
  });
  mat.userData.shared = true;
  eng.matCache.set(key, mat);
  return mat;
}

function getClothMaterial(
  eng: EngineSingleton,
  colorHex: string,
  hasPocket = false,
  centerStripeHex?: string
): THREE.MeshToonMaterial {
  const key = `tooncloth:${colorHex}:${hasPocket ? 1 : 0}:${centerStripeHex || ""}`;
  const cached = eng.matCache.get(key);
  if (cached instanceof THREE.MeshToonMaterial) return cached;
  const tex = getClothTexture(eng, colorHex, hasPocket, centerStripeHex);
  const mat = new THREE.MeshToonMaterial({
    map: tex,
    gradientMap: eng.toonGradientTex,
  });
  mat.userData.shared = true;
  eng.matCache.set(key, mat);
  return mat;
}

// === Raka Character Sheet Assets (© ZAV | Kacaurus Final) ===
function getRakaQuiltTexture(
  eng: EngineSingleton,
  colorHex: string,
  variant: "torso" | "sleeve"
): THREE.CanvasTexture {
  const key = `rakaquilt:${variant}:${colorHex}`;
  const cached = eng.texCache.get(key);
  if (cached) return cached;

  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const g = c.getContext("2d");
  if (g) {
    g.fillStyle = colorHex;
    g.fillRect(0, 0, 512, 512);

    // Flat matte cloth subtle vertical shading (low noise per sheet spec)
    const grad = g.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, "rgba(255,255,255,0.08)");
    grad.addColorStop(0.55, "rgba(255,255,255,0)");
    grad.addColorStop(1, "rgba(42,27,20,0.12)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 512, 512);

    // Horizontal puffy quilt roll seam lines (matches engine_build.print)
    g.strokeStyle = "rgba(58,36,24,0.34)";
    g.lineWidth = variant === "torso" ? 5 : 4;
    g.lineCap = "round";
    const ys = variant === "torso" ? [142, 226, 316, 404] : [165, 290, 395];
    for (const fy of ys) {
      g.beginPath();
      g.moveTo(0, fy);
      g.quadraticCurveTo(128, fy + 10, 256, fy + 2);
      g.quadraticCurveTo(384, fy - 6, 512, fy);
      g.stroke();

      // Soft highlight ridge right below seam for puffy quilt feel
      g.strokeStyle = "rgba(255,255,255,0.14)";
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(0, fy + 6);
      g.quadraticCurveTo(128, fy + 16, 256, fy + 8);
      g.quadraticCurveTo(384, fy, 512, fy + 6);
      g.stroke();
      g.strokeStyle = "rgba(58,36,24,0.34)";
      g.lineWidth = variant === "torso" ? 5 : 4;
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = eng.maxAnisotropy;
  tex.needsUpdate = true;
  eng.texCache.set(key, tex);
  return tex;
}

function getRakaQuiltMaterial(
  eng: EngineSingleton,
  colorHex: string,
  variant: "torso" | "sleeve"
): THREE.MeshToonMaterial {
  const key = `toonraka:${variant}:${colorHex}`;
  const cached = eng.matCache.get(key);
  if (cached instanceof THREE.MeshToonMaterial) return cached;
  const mat = new THREE.MeshToonMaterial({
    map: getRakaQuiltTexture(eng, colorHex, variant),
    gradientMap: eng.toonGradientTex,
  });
  mat.userData.shared = true;
  eng.matCache.set(key, mat);
  return mat;
}

function getRakaDecalMaterial(
  eng: EngineSingleton,
  kind: "back_emblem" | "sleeve_emblem" | "front_seam"
): THREE.MeshBasicMaterial {
  const key = `rakadecal:${kind}`;
  const cached = eng.matCache.get(key);
  if (cached instanceof THREE.MeshBasicMaterial) return cached;

  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const g = c.getContext("2d");
  if (g) {
    g.clearRect(0, 0, 256, 256);
    if (kind === "back_emblem") {
      // Exact octagon + crosshair back emblem (#4a3023)
      const cx = 128;
      const cy = 128;
      const r = 74;
      g.fillStyle = "rgba(95,94,102,0.45)";
      g.beginPath();
      for (let i = 0; i < 8; i++) {
        const ang = (Math.PI / 4) * i + Math.PI / 8;
        const px = cx + Math.cos(ang) * r;
        const py = cy + Math.sin(ang) * r;
        if (i === 0) g.moveTo(px, py);
        else g.lineTo(px, py);
      }
      g.closePath();
      g.fill();
      g.strokeStyle = "#4A3023";
      g.lineWidth = 14;
      g.lineJoin = "round";
      g.stroke();

      g.lineWidth = 11;
      g.lineCap = "round";
      g.beginPath();
      g.moveTo(cx, cy - 52);
      g.lineTo(cx, cy + 52);
      g.moveTo(cx - 48, cy);
      g.lineTo(cx + 48, cy);
      g.stroke();
    } else if (kind === "sleeve_emblem") {
      // Round-hex swirl emblem (#55525c) on outer hoodie sleeves
      const cx = 128;
      const cy = 128;
      const r = 82;
      g.fillStyle = "rgba(85,82,92,0.32)";
      g.beginPath();
      for (let i = 0; i < 6; i++) {
        const ang = (Math.PI / 3) * i;
        const px = cx + Math.cos(ang) * r;
        const py = cy + Math.sin(ang) * r;
        if (i === 0) g.moveTo(px, py);
        else g.lineTo(px, py);
      }
      g.closePath();
      g.fill();
      g.strokeStyle = "#4A4650";
      g.lineWidth = 14;
      g.lineJoin = "round";
      g.stroke();

      // Inner swirl cross
      g.strokeStyle = "#4A4650";
      g.lineWidth = 12;
      g.lineCap = "round";
      g.beginPath();
      g.arc(cx, cy, 38, 0, Math.PI * 1.45);
      g.stroke();
      g.beginPath();
      g.moveTo(cx - 40, cy);
      g.lineTo(cx + 40, cy);
      g.moveTo(cx, cy - 40);
      g.lineTo(cx, cy + 40);
      g.stroke();
    } else {
      // Curved front hoodie pocket seam matching engine_build.print
      g.strokeStyle = "rgba(58,36,24,0.42)";
      g.lineWidth = 8;
      g.lineCap = "round";
      g.beginPath();
      g.moveTo(22, 82);
      g.bezierCurveTo(66, 98, 76, 152, 128, 176);
      g.bezierCurveTo(180, 152, 190, 98, 234, 82);
      g.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = eng.maxAnisotropy;
  tex.needsUpdate = true;
  eng.texCache.set(key, tex);

  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  mat.userData.shared = true;
  eng.matCache.set(key, mat);
  return mat;
}

function addRakaExactHair(eng: EngineSingleton, headMount: THREE.Group, hairHex: string) {
  const hairMat = getMaterial(eng, hairHex, 0.78, 0.01);
  const deg = Math.PI / 180;
  // Exact 12-block flat-top square hair + 6 jagged fringe blocks + 3 tiny tufts from character_8a91ddb1.json
  const sx = 1.62;
  const sy = 1.48;
  const sz = 1.60;
  const yBase = 0.215;

  const addBlock = (
    w: number,
    h: number,
    d: number,
    px: number,
    py: number,
    pz: number,
    rx = 0,
    ry = 0,
    rz = 0,
    power = 0.28,
    thin = false
  ) => {
    const m = new THREE.Mesh(
      getRoundedPillowGeometry(eng, w, h, d, power),
      hairMat
    );
    m.position.set(px, py, pz);
    m.rotation.set(rx * deg, ry * deg, rz * deg);
    m.castShadow = true;
    if (thin) m.userData.thinOutline = true;
    headMount.add(m);
  };

  // hair_block_1: flat-top square cap
  addBlock(0.525 * sx, 0.17 * sy, 0.48 * sz, 0, (0.44 - yBase) * sy, 0, 0, 0, 0, 0.24);
  // hair_block_2: solid back block
  addBlock(0.52 * sx, 0.36 * sy, 0.15 * sz, 0, (0.33 - yBase) * sy, -0.175 * sz, 0, 0, 0, 0.26);
  // hair_block_3: mirrored left & right sideburns
  addBlock(0.05 * sx, 0.17 * sy, 0.31 * sz, 0.243 * sx, (0.325 - yBase) * sy, -0.06 * sz, 0, 0, 0, 0.30);
  addBlock(0.05 * sx, 0.17 * sy, 0.31 * sz, -0.243 * sx, (0.325 - yBase) * sy, -0.06 * sz, 0, 0, 0, 0.30);

  // hair_block_4..9: 6 jagged alternating-tilt fringe blocks across the forehead
  const fringe: [number, number, number, number, number, number, number][] = [
    [0.115, 0.10, 0.075, -0.20, 0.329, 0.205, 9],
    [0.105, 0.10, 0.075, -0.115, 0.349, 0.205, -9],
    [0.12, 0.10, 0.075, -0.03, 0.334, 0.205, 9],
    [0.11, 0.10, 0.075, 0.06, 0.354, 0.205, -9],
    [0.095, 0.10, 0.075, 0.135, 0.32, 0.205, 9],
    [0.11, 0.10, 0.075, 0.21, 0.349, 0.205, -9],
  ];
  for (const [bw, bh, bd, bx, by, bz, rzd] of fringe) {
    addBlock(bw * sx, bh * sy, bd * sz, bx * sx, (by - yBase) * sy, bz * sz, 0, 0, rzd, 0.32, true);
  }

  // hair_block_10..12: 3 signature tiny tufts on top of the flat-top crown
  addBlock(0.085 * sx, 0.07 * sy, 0.075 * sz, -0.01 * sx, (0.54 - yBase) * sy, 0, 6, 0, 17, 0.42, true);
  addBlock(0.085 * sx, 0.07 * sy, 0.075 * sz, 0.07 * sx, (0.54 - yBase) * sy, 0.02 * sz, 6, 17, -20, 0.42, true);
  addBlock(0.085 * sx, 0.07 * sy, 0.075 * sz, 0.02 * sx, (0.54 - yBase) * sy, -0.06 * sz, 6, 34, 6, 0.42, true);
}

function getTileFloorTexture(
  eng: EngineSingleton,
  baseHex: string,
  lineHex: string,
  repeatX = 10,
  repeatY = 10,
  styleType: "tile" | "wood" | "road" = "tile"
): THREE.CanvasTexture {
  const key = `floor:${styleType}:${baseHex}:${lineHex}:${repeatX}:${repeatY}`;
  const cached = eng.texCache.get(key);
  if (cached) return cached;

  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const g = c.getContext("2d");
  if (g) {
    g.fillStyle = baseHex;
    g.fillRect(0, 0, 256, 256);

    if (styleType === "wood") {
      g.fillStyle = lineHex;
      for (let y = 0; y < 256; y += 64) {
        g.fillRect(0, y, 256, 3);
        const off = (y / 64) % 2 === 0 ? 0 : 128;
        g.fillRect(off, y, 3, 64);
      }
      g.fillStyle = "rgba(255,255,255,0.04)";
      for (let i = 0; i < 16; i++) {
        g.fillRect((i * 47) % 256, (i * 29) % 256, 48, 2);
      }
    } else if (styleType === "road") {
      g.fillStyle = "rgba(255,255,255,0.05)";
      for (let i = 0; i < 40; i++) {
        g.fillRect((i * 53) % 256, (i * 79) % 256, 4, 4);
      }
    } else {
      g.strokeStyle = lineHex;
      g.lineWidth = 4;
      g.strokeRect(2, 2, 124, 124);
      g.strokeRect(130, 2, 124, 124);
      g.strokeRect(2, 130, 124, 124);
      g.strokeRect(130, 130, 124, 124);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = eng.maxAnisotropy;
  tex.needsUpdate = true;
  eng.texCache.set(key, tex);
  return tex;
}

function getFaceTextureSlot(eng: EngineSingleton, slotIndex: number) {
  while (eng.faceTexPool.length <= slotIndex) {
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext("2d")!;
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = eng.maxAnisotropy;
    eng.faceTexPool.push({ canvas, ctx, tex, lastKey: "" });
  }
  return eng.faceTexPool[slotIndex];
}

function drawBlockyFaceToCanvas(
  slot: ReturnType<typeof getFaceTextureSlot>,
  _skinHex: string,
  expression: BlockyExpression,
  mouthOpen: number,
  blinkAmt: number,
  gazeX: number,
  actorStyle: { role?: string; isFemale?: boolean; hasMustache?: boolean } = {}
) {
  const styleKey = `${actorStyle.role || ""}|${actorStyle.isFemale ? 1 : 0}|${actorStyle.hasMustache ? 1 : 0}`;
  const key = `chibi|${expression}|${Math.round(mouthOpen * 10)}|${Math.round(blinkAmt * 10)}|${Math.round(gazeX * 10)}|${styleKey}`;
  if (slot.lastKey === key) return;
  slot.lastKey = key;

  const { ctx, tex } = slot;
  // Transparent decal layer so the smooth rounded 3D head skin shows through with ZERO seam!
  ctx.clearRect(0, 0, 256, 256);

  const eyeY = 122;
  const leftEyeX = 86;
  const rightEyeX = 170;
  const pxOff = gazeX * 7;
  const ink = "#2A1B14";

  // Soft warm coral-peach oval cheek blush tucked directly beneath both eyes
  const blushAlpha = expression === "malu" ? 0.56 : actorStyle.isFemale ? 0.42 : 0.30;
  ctx.fillStyle = `rgba(242, 126, 92, ${blushAlpha})`;
  ctx.beginPath();
  ctx.ellipse(leftEyeX - 24, eyeY + 26, expression === "malu" ? 24 : 18, expression === "malu" ? 13 : 10, 0, 0, Math.PI * 2);
  ctx.ellipse(rightEyeX + 24, eyeY + 26, expression === "malu" ? 24 : 18, expression === "malu" ? 13 : 10, 0, 0, Math.PI * 2);
  ctx.fill();

  // Delicate thin warm-brown eyebrows (minimalist chibi style, never heavy boxy bars)
  ctx.strokeStyle = ink;
  ctx.lineWidth = 5.5;
  ctx.lineCap = "round";
  const drawBrow = (cx: number, cy: number, tilt: number, arch = 0, len = 18) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(tilt);
    ctx.beginPath();
    ctx.moveTo(-len, 0);
    ctx.quadraticCurveTo(0, arch, len, 0);
    ctx.stroke();
    ctx.restore();
  };

  if (expression === "marah") {
    drawBrow(leftEyeX, eyeY - 36, 0.34, 2, 19);
    drawBrow(rightEyeX, eyeY - 36, -0.34, 2, 19);
    // Tiny comic anger mark on forehead
    ctx.save();
    ctx.translate(212, 62);
    ctx.strokeStyle = "#EF4444";
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(-11, -3); ctx.quadraticCurveTo(-3, -3, -3, -11);
    ctx.moveTo(11, -3); ctx.quadraticCurveTo(3, -3, 3, -11);
    ctx.moveTo(-11, 3); ctx.quadraticCurveTo(-3, 3, -3, 11);
    ctx.moveTo(11, 3); ctx.quadraticCurveTo(3, 3, 3, 11);
    ctx.stroke();
    ctx.restore();
  } else if (expression === "sedih" || expression === "terharu") {
    drawBrow(leftEyeX, eyeY - 34, -0.28, -4, 17);
    drawBrow(rightEyeX, eyeY - 34, 0.28, -4, 17);
  } else if (expression === "kaget" || expression === "panik") {
    drawBrow(leftEyeX, eyeY - 48, -0.14, -7, 17);
    drawBrow(rightEyeX, eyeY - 48, 0.14, -7, 17);
    // Cute cartoon sweatdrop(s)
    const drops = expression === "panik" ? [[34, 70], [222, 68]] : [[220, 72]];
    for (const [sx, sy] of drops) {
      ctx.fillStyle = "#5CC8F5";
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(sx + 11, sy + 18, sx, sy + 28);
      ctx.quadraticCurveTo(sx - 11, sy + 18, sx, sy);
      ctx.fill();
      ctx.fillStyle = "#E0F2FE";
      ctx.beginPath();
      ctx.arc(sx - 3, sy + 17, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (expression === "curiga" || expression === "sinis") {
    drawBrow(leftEyeX, eyeY - 32, 0.08, 0, 17);
    drawBrow(rightEyeX, eyeY - 41, -0.18, -4, 17);
  } else if (expression === "bingung") {
    drawBrow(leftEyeX, eyeY - 32, 0.14, 0, 16);
    drawBrow(rightEyeX, eyeY - 45, -0.22, -5, 16);
  } else if (expression === "bangga") {
    drawBrow(leftEyeX, eyeY - 40, -0.12, -5, 17);
    drawBrow(rightEyeX, eyeY - 40, 0.12, -5, 17);
  } else if (expression === "malu") {
    drawBrow(leftEyeX, eyeY - 34, -0.18, -3, 15);
    drawBrow(rightEyeX, eyeY - 34, 0.18, -3, 15);
  } else if (expression === "jijik") {
    drawBrow(leftEyeX, eyeY - 31, 0.25, 3, 17);
    drawBrow(rightEyeX, eyeY - 31, -0.25, 3, 17);
  } else if (expression === "tidur" || expression === "mengantuk") {
    drawBrow(leftEyeX, eyeY - 32, 0, -2, 15);
    drawBrow(rightEyeX, eyeY - 32, 0, -2, 15);
  } else {
    // Calm subtle friendly brows (barely arched, thin & clean)
    drawBrow(leftEyeX, eyeY - 37, 0, -4, 14);
    drawBrow(rightEyeX, eyeY - 37, 0, -4, 14);
  }

  // Iconic chibi eyes: tall smooth dark vertical ovals with crisp white specular oval (NO harsh box sclera!)
  if (expression === "tidur" || blinkAmt > 0.85) {
    ctx.strokeStyle = ink;
    ctx.lineWidth = 7.5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(leftEyeX - 15, eyeY + 2);
    ctx.quadraticCurveTo(leftEyeX, eyeY + 10, leftEyeX + 15, eyeY + 2);
    ctx.moveTo(rightEyeX - 15, eyeY + 2);
    ctx.quadraticCurveTo(rightEyeX, eyeY + 10, rightEyeX + 15, eyeY + 2);
    ctx.stroke();
  } else if (expression === "terharu") {
    ctx.strokeStyle = ink;
    ctx.lineWidth = 8.5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(leftEyeX - 16, eyeY + 6);
    ctx.quadraticCurveTo(leftEyeX, eyeY - 14, leftEyeX + 16, eyeY + 6);
    ctx.moveTo(rightEyeX - 16, eyeY + 6);
    ctx.quadraticCurveTo(rightEyeX, eyeY - 14, rightEyeX + 16, eyeY + 6);
    ctx.stroke();
    ctx.fillStyle = "#5CC8F5";
    ctx.beginPath();
    ctx.ellipse(leftEyeX - 10, eyeY + 18, 4.5, 8, 0, 0, Math.PI * 2);
    ctx.ellipse(rightEyeX + 10, eyeY + 18, 4.5, 8, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (expression === "senang" || expression === "bangga") {
    // Cheerful OPEN glossy eyes so happy characters look awake, warm, and alive (never sleepy/closed!)
    const rx = 15;
    const ry = expression === "senang" ? 21.5 : 19.5;
    [leftEyeX, rightEyeX].forEach((ex) => {
      ctx.fillStyle = ink;
      ctx.beginPath();
      ctx.ellipse(ex + pxOff, eyeY - 1, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath();
      ctx.ellipse(ex + pxOff - 4.4, eyeY - ry * 0.36, 5.1, 7.6, -0.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.8)";
      ctx.beginPath();
      ctx.arc(ex + pxOff + 4.8, eyeY + ry * 0.32, 2.5, 0, Math.PI * 2);
      ctx.fill();
      if (actorStyle.isFemale) {
        ctx.strokeStyle = ink;
        ctx.lineWidth = 4.2;
        ctx.lineCap = "round";
        const dir = ex === leftEyeX ? -1 : 1;
        ctx.beginPath();
        ctx.moveTo(ex + pxOff + dir * (rx - 2), eyeY - ry * 0.62);
        ctx.lineTo(ex + pxOff + dir * (rx + 7), eyeY - ry * 0.85);
        ctx.stroke();
      }
    });
  } else if (expression === "curiga" || expression === "sinis" || expression === "mengantuk") {
    // Half-lidded deadpan oval eyes (classic dry-comedy expression!)
    [leftEyeX, rightEyeX].forEach((ex) => {
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(ex + pxOff, eyeY + 2, 16, 17, 0, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = ink;
      ctx.beginPath();
      ctx.ellipse(ex + pxOff, eyeY + 6, 14, 15, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath();
      ctx.ellipse(ex + pxOff - 4, eyeY + 3, 4.2, 5.2, -0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      // Flat top eyelid line
      ctx.strokeStyle = ink;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(ex - 18, eyeY - 3);
      ctx.lineTo(ex + 18, eyeY - 3);
      ctx.stroke();
    });
  } else if (expression === "kaget" || expression === "panik") {
    // Wide surprised white oval ring with tiny crisp dark pupil dot
    [leftEyeX, rightEyeX].forEach((ex) => {
      ctx.fillStyle = "#FFFFFF";
      ctx.strokeStyle = ink;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.ellipse(ex, eyeY, 19, 25, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = ink;
      ctx.beginPath();
      ctx.ellipse(ex + pxOff * 0.5, eyeY, 7.5, 9.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath();
      ctx.arc(ex + pxOff * 0.5 - 2.5, eyeY - 3.5, 2.5, 0, Math.PI * 2);
      ctx.fill();
    });
  } else {
    // Signature cute tall glossy black/warm-ink vertical oval eyes
    const rx = 14.5;
    const ry = expression === "jijik" ? 15 : 22.5;
    [leftEyeX, rightEyeX].forEach((ex) => {
      ctx.fillStyle = ink;
      ctx.beginPath();
      ctx.ellipse(ex + pxOff, eyeY, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();

      // Primary upper-left glossy white oval highlight
      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath();
      ctx.ellipse(ex + pxOff - 4.2, eyeY - ry * 0.34, 4.6, 7.2, -0.18, 0, Math.PI * 2);
      ctx.fill();

      // Soft tiny secondary catchlight dot near bottom-right
      ctx.fillStyle = "rgba(255,255,255,0.72)";
      ctx.beginPath();
      ctx.arc(ex + pxOff + 4.5, eyeY + ry * 0.36, 2.2, 0, Math.PI * 2);
      ctx.fill();

      // Delicate upper eyelash flick for female characters
      if (actorStyle.isFemale) {
        ctx.strokeStyle = ink;
        ctx.lineWidth = 4.2;
        ctx.lineCap = "round";
        const dir = ex === leftEyeX ? -1 : 1;
        ctx.beginPath();
        ctx.moveTo(ex + pxOff + dir * (rx - 2), eyeY - ry * 0.62);
        ctx.lineTo(ex + pxOff + dir * (rx + 7), eyeY - ry * 0.85);
        ctx.stroke();
      }
    });

    if (expression === "sedih") {
      ctx.fillStyle = "#5CC8F5";
      ctx.beginPath();
      ctx.ellipse(leftEyeX - 8, eyeY + ry + 6, 4.5, 8, 0, 0, Math.PI * 2);
      ctx.ellipse(rightEyeX + 8, eyeY + ry + 6, 4.5, 8, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Optional neat curved mustache for Bapak / Om roles
  if (actorStyle.hasMustache) {
    ctx.fillStyle = "#2A1F1B";
    ctx.beginPath();
    ctx.moveTo(128, 156);
    ctx.quadraticCurveTo(106, 154, 96, 168);
    ctx.quadraticCurveTo(112, 168, 128, 164);
    ctx.quadraticCurveTo(144, 168, 160, 168);
    ctx.quadraticCurveTo(150, 154, 128, 156);
    ctx.fill();
  }

  // Tiny centered adorable mouth (clean simple lines/small ovals — never giant blocks!)
  const mouthY = actorStyle.hasMustache ? 182 : 170;
  ctx.strokeStyle = ink;
  ctx.fillStyle = ink;
  ctx.lineCap = "round";

  if (expression === "kaget" || expression === "panik") {
    ctx.beginPath();
    ctx.ellipse(128, mouthY + 2, 11, 14 + mouthOpen * 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#E86D7C";
    ctx.beginPath();
    ctx.ellipse(128, mouthY + 9, 7, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (expression === "marah") {
    const mh = 12 + mouthOpen * 10;
    ctx.beginPath();
    ctx.roundRect(108, mouthY - mh / 2, 40, mh, 7);
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.roundRect(112, mouthY - mh / 2 + 2, 32, 4.5, 2);
    ctx.fill();
  } else if (expression === "sedih" || expression === "jijik") {
    ctx.lineWidth = 5.5;
    ctx.beginPath();
    ctx.moveTo(114, mouthY + 7);
    ctx.quadraticCurveTo(128, mouthY - 4, 142, mouthY + 7);
    ctx.stroke();
  } else if (expression === "senang" || expression === "bangga" || expression === "terharu") {
    const mh = 15 + mouthOpen * 8;
    ctx.beginPath();
    ctx.roundRect(110, mouthY - 4, 36, mh, [4, 4, 14, 14]);
    ctx.fill();
    ctx.fillStyle = "#E86D7C";
    ctx.beginPath();
    ctx.ellipse(128, mouthY + mh - 9, 10, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (expression === "bicara" || mouthOpen > 0.12) {
    const mh = Math.max(6, Math.round(7 + mouthOpen * 14));
    const mw = Math.round(18 + mouthOpen * 12);
    ctx.beginPath();
    ctx.ellipse(128, mouthY + 2, mw * 0.5, mh * 0.58, 0, 0, Math.PI * 2);
    ctx.fill();
    if (mh > 10) {
      ctx.fillStyle = "#E86D7C";
      ctx.beginPath();
      ctx.ellipse(128, mouthY + mh * 0.25, mw * 0.28, 3.8, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (expression === "curiga" || expression === "sinis" || expression === "bingung") {
    ctx.lineWidth = 5.2;
    ctx.beginPath();
    ctx.moveTo(116, mouthY + 2);
    ctx.quadraticCurveTo(128, mouthY - 1, 138, mouthY - (expression === "sinis" ? 4 : 0));
    ctx.stroke();
  } else {
    // Classic cute tiny centered smile curve
    ctx.lineWidth = 5.6;
    ctx.beginPath();
    ctx.moveTo(117, mouthY - 1);
    ctx.quadraticCurveTo(128, mouthY + 8, 139, mouthY - 1);
    ctx.stroke();
  }

  tex.needsUpdate = true;
}

interface ActorRig {
  root: THREE.Group;
  hips: THREE.Group;
  torso: THREE.Group;
  headPivot: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  rightHandMount: THREE.Group;
}

function addBlockyHeadgear(
  eng: EngineSingleton,
  headPivot: THREE.Group,
  archetype: CharacterArchetype | "dino_kostum",
  hairHex: string,
  shirtHex: string
) {
  const hairMat = getMaterial(eng, hairHex, 0.72, 0.02);
  const accentMat = getMaterial(eng, shirtHex, 0.72, 0.02);

  if (archetype === "dino_kostum") {
    const dinoGreen = getMaterial(eng, "#49B65B", 0.72, 0.02);
    const spikeYellow = getMaterial(eng, "#F7C948", 0.72, 0.02);
    const toothWhite = getMaterial(eng, "#FFF9EE", 0.72, 0.02);

    const hoodTop = new THREE.Mesh(getRoundedPillowGeometry(eng, 0.86, 0.28, 0.82, 0.42), dinoGreen);
    hoodTop.position.set(0, 0.31, -0.02);
    hoodTop.castShadow = true;
    headPivot.add(hoodTop);

    for (let i = -1; i <= 1; i++) {
      const tooth = new THREE.Mesh(getRoundedPillowGeometry(eng, 0.1, 0.09, 0.08, 0.55), toothWhite);
      tooth.userData.thinOutline = true;
      tooth.position.set(i * 0.2, 0.21, 0.35);
      headPivot.add(tooth);
    }

    const hoodBack = new THREE.Mesh(getRoundedPillowGeometry(eng, 0.84, 0.72, 0.28, 0.42), dinoGreen);
    hoodBack.position.set(0, 0.02, -0.29);
    hoodBack.castShadow = true;
    headPivot.add(hoodBack);

    const sideL = new THREE.Mesh(getRoundedPillowGeometry(eng, 0.14, 0.62, 0.64, 0.45), dinoGreen);
    sideL.position.set(-0.37, 0.02, -0.04);
    const sideR = new THREE.Mesh(getRoundedPillowGeometry(eng, 0.14, 0.62, 0.64, 0.45), dinoGreen);
    sideR.position.set(0.37, 0.02, -0.04);
    headPivot.add(sideL, sideR);

    for (let i = 0; i < 4; i++) {
      const spike = new THREE.Mesh(getRoundedPillowGeometry(eng, 0.14, 0.18, 0.14, 0.6), spikeYellow);
      spike.userData.thinOutline = true;
      spike.position.set(0, 0.44 - i * 0.08, 0.16 - i * 0.19);
      headPivot.add(spike);
    }
    return;
  }

  if (archetype === "cowok_muslim") {
    const peci = new THREE.Mesh(getRoundedPillowGeometry(eng, 0.78, 0.26, 0.74, 0.36), hairMat);
    peci.position.set(0, 0.31, -0.01);
    peci.castShadow = true;
    const goldBand = new THREE.Mesh(getRoundedPillowGeometry(eng, 0.79, 0.055, 0.75, 0.36), getMaterial(eng, "#F6C945", 0.5, 0.2));
    goldBand.userData.thinOutline = true;
    goldBand.position.set(0, 0.22, -0.01);
    headPivot.add(peci, goldBand);
    return;
  }

  if (archetype === "cewek_berhijab" || archetype === "cewek_bercadar") {
    // Soft tall rounded headscarf dome wrapping seamlessly around the chibi head
    const ciput = new THREE.Mesh(getRoundedPillowGeometry(eng, 0.72, 0.12, 0.24, 0.55), getMaterial(eng, "#2E2523", 0.75, 0.02));
    ciput.userData.thinOutline = true;
    ciput.position.set(0, 0.26, 0.24);
    headPivot.add(ciput);

    const hijabDome = new THREE.Mesh(getRoundedPillowGeometry(eng, 0.88, 0.34, 0.82, 0.52), hairMat);
    hijabDome.position.set(0, 0.28, -0.03);
    hijabDome.castShadow = true;
    headPivot.add(hijabDome);

    const hijabBack = new THREE.Mesh(getRoundedPillowGeometry(eng, 0.88, 0.86, 0.34, 0.48), hairMat);
    hijabBack.position.set(0, -0.04, -0.27);
    hijabBack.castShadow = true;
    headPivot.add(hijabBack);

    const sideL = new THREE.Mesh(getRoundedPillowGeometry(eng, 0.16, 0.72, 0.62, 0.48), hairMat);
    sideL.position.set(-0.37, -0.01, -0.05);
    const sideR = new THREE.Mesh(getRoundedPillowGeometry(eng, 0.16, 0.72, 0.62, 0.48), hairMat);
    sideR.position.set(0.37, -0.01, -0.05);
    headPivot.add(sideL, sideR);

    const chinWrap = new THREE.Mesh(getRoundedPillowGeometry(eng, 0.78, 0.18, 0.34, 0.58), hairMat);
    chinWrap.position.set(0, -0.31, 0.14);
    headPivot.add(chinWrap);

    if (archetype === "cewek_bercadar") {
      const niqab = new THREE.Mesh(getRoundedPillowGeometry(eng, 0.72, 0.24, 0.14, 0.5), hairMat);
      niqab.position.set(0, -0.14, 0.33);
      headPivot.add(niqab);
    }
    return;
  }

  if (archetype === "cewek_biasa") {
    const hairTop = new THREE.Mesh(getRoundedPillowGeometry(eng, 0.86, 0.3, 0.8, 0.42), hairMat);
    hairTop.position.set(0, 0.3, -0.02);
    hairTop.castShadow = true;
    const hairBack = new THREE.Mesh(getRoundedPillowGeometry(eng, 0.86, 0.9, 0.3, 0.44), hairMat);
    hairBack.position.set(0, -0.06, -0.27);
    hairBack.castShadow = true;
    const bang = new THREE.Mesh(getRoundedPillowGeometry(eng, 0.74, 0.2, 0.22, 0.46), hairMat);
    bang.position.set(0, 0.23, 0.27);
    const clip = new THREE.Mesh(getRoundedPillowGeometry(eng, 0.13, 0.055, 0.06, 0.5), getMaterial(eng, "#F7C948", 0.5, 0.1));
    clip.userData.thinOutline = true;
    clip.position.set(-0.24, 0.25, 0.37);
    clip.rotation.z = 0.22;
    headPivot.add(hairTop, hairBack, bang, clip);
    return;
  }

  if (archetype === "cewek_modis") {
    // Cute rounded bob + double mini-pigtail puffs on the sides
    const hairTop = new THREE.Mesh(getRoundedPillowGeometry(eng, 0.84, 0.28, 0.78, 0.42), hairMat);
    hairTop.position.set(0, 0.29, -0.02);
    hairTop.castShadow = true;
    const hairBack = new THREE.Mesh(getRoundedPillowGeometry(eng, 0.82, 0.56, 0.28, 0.42), hairMat);
    hairBack.position.set(0, 0.06, -0.27);
    const bang = new THREE.Mesh(getRoundedPillowGeometry(eng, 0.7, 0.18, 0.2, 0.48), hairMat);
    bang.position.set(0, 0.22, 0.27);

    const puffGeo = getRoundedPillowGeometry(eng, 0.24, 0.22, 0.22, 0.72);
    const puffL = new THREE.Mesh(puffGeo, hairMat);
    puffL.position.set(-0.46, 0.16, -0.06);
    const puffR = new THREE.Mesh(puffGeo, hairMat);
    puffR.position.set(0.46, 0.16, -0.06);
    const tieL = new THREE.Mesh(getRoundedPillowGeometry(eng, 0.1, 0.1, 0.1, 0.75), accentMat);
    tieL.userData.thinOutline = true;
    tieL.position.set(-0.37, 0.16, -0.06);
    const tieR = new THREE.Mesh(getRoundedPillowGeometry(eng, 0.1, 0.1, 0.1, 0.75), accentMat);
    tieR.userData.thinOutline = true;
    tieR.position.set(0.37, 0.16, -0.06);
    headPivot.add(hairTop, hairBack, bang, puffL, puffR, tieL, tieR);
    return;
  }

  if (archetype === "cowok_berjaket") {
    const hairTop = new THREE.Mesh(getRoundedPillowGeometry(eng, 0.84, 0.28, 0.78, 0.38), hairMat);
    hairTop.position.set(0, 0.3, -0.02);
    hairTop.castShadow = true;
    const hairBack = new THREE.Mesh(getRoundedPillowGeometry(eng, 0.82, 0.56, 0.28, 0.38), hairMat);
    hairBack.position.set(0, 0.08, -0.27);
    const sideL = new THREE.Mesh(getRoundedPillowGeometry(eng, 0.12, 0.34, 0.44, 0.42), hairMat);
    sideL.position.set(-0.37, 0.12, -0.08);
    const sideR = new THREE.Mesh(getRoundedPillowGeometry(eng, 0.12, 0.34, 0.44, 0.42), hairMat);
    sideR.position.set(0.37, 0.12, -0.08);
    // Soft jagged fringe chunks
    const f1 = new THREE.Mesh(getRoundedPillowGeometry(eng, 0.22, 0.16, 0.18, 0.46), hairMat);
    f1.position.set(-0.22, 0.22, 0.29);
    f1.rotation.z = 0.16;
    const f2 = new THREE.Mesh(getRoundedPillowGeometry(eng, 0.22, 0.14, 0.18, 0.46), hairMat);
    f2.position.set(0.02, 0.24, 0.29);
    f2.rotation.z = -0.14;
    const f3 = new THREE.Mesh(getRoundedPillowGeometry(eng, 0.2, 0.15, 0.18, 0.46), hairMat);
    f3.position.set(0.24, 0.21, 0.29);
    f3.rotation.z = 0.12;
    headPivot.add(hairTop, hairBack, sideL, sideR, f1, f2, f3);
    return;
  }

  // Signature rounded flat-top chibi hair block with chunky parted fringe & playful mini top tufts
  const hairTop = new THREE.Mesh(getRoundedPillowGeometry(eng, 0.85, 0.3, 0.79, 0.34), hairMat);
  hairTop.position.set(0, 0.31, -0.02);
  hairTop.castShadow = true;
  const hairBack = new THREE.Mesh(getRoundedPillowGeometry(eng, 0.84, 0.58, 0.28, 0.36), hairMat);
  hairBack.position.set(0, 0.09, -0.27);
  hairBack.castShadow = true;
  const sideL = new THREE.Mesh(getRoundedPillowGeometry(eng, 0.12, 0.36, 0.46, 0.42), hairMat);
  sideL.position.set(-0.37, 0.13, -0.08);
  const sideR = new THREE.Mesh(getRoundedPillowGeometry(eng, 0.12, 0.36, 0.46, 0.42), hairMat);
  sideR.position.set(0.37, 0.13, -0.08);

  const fringeL = new THREE.Mesh(getRoundedPillowGeometry(eng, 0.23, 0.16, 0.17, 0.46), hairMat);
  fringeL.position.set(-0.22, 0.22, 0.29);
  fringeL.rotation.z = 0.15;
  const fringeM = new THREE.Mesh(getRoundedPillowGeometry(eng, 0.2, 0.14, 0.16, 0.46), hairMat);
  fringeM.position.set(0.0, 0.245, 0.29);
  fringeM.rotation.z = -0.15;
  const fringeR = new THREE.Mesh(getRoundedPillowGeometry(eng, 0.22, 0.15, 0.17, 0.46), hairMat);
  fringeR.position.set(0.22, 0.22, 0.29);
  fringeR.rotation.z = 0.14;
  headPivot.add(hairTop, hairBack, sideL, sideR, fringeL, fringeM, fringeR);

  // Cute tiny rounded tufts on top for lively chibi silhouette
  const tuft1 = new THREE.Mesh(getRoundedPillowGeometry(eng, 0.14, 0.14, 0.12, 0.65), hairMat);
  tuft1.userData.thinOutline = true;
  tuft1.position.set(0.03, 0.44, 0.02);
  tuft1.rotation.z = -0.25;
  const tuft2 = new THREE.Mesh(getRoundedPillowGeometry(eng, 0.11, 0.11, 0.1, 0.65), hairMat);
  tuft2.userData.thinOutline = true;
  tuft2.position.set(-0.08, 0.42, 0.01);
  tuft2.rotation.z = 0.35;
  headPivot.add(tuft1, tuft2);
}

function buildPropMesh(eng: EngineSingleton, prop: BlockyPropId): THREE.Group | null {
  if (prop === "none") return null;
  const g = new THREE.Group();

  if (prop === "hp") {
    const body = new THREE.Mesh(
      getBeveledBoxGeometry(eng, 0.18, 0.32, 0.04, 0.01),
      getMaterial(eng, "#1E293B", 0.35, 0.4)
    );
    const screen = new THREE.Mesh(
      getBoxGeometry(eng, 0.14, 0.26, 0.015),
      getMaterial(eng, "#38BDF8", 0.2, 0.1, "#38BDF8", 1.35)
    );
    screen.position.z = 0.022;
    g.add(body, screen);
  } else if (prop === "uang") {
    const stack = new THREE.Mesh(
      getBeveledBoxGeometry(eng, 0.26, 0.1, 0.16, 0.015),
      getMaterial(eng, "#22C55E", 0.65, 0.05)
    );
    const band = new THREE.Mesh(
      getBoxGeometry(eng, 0.08, 0.11, 0.17),
      getMaterial(eng, "#FACC15", 0.5, 0.1)
    );
    g.add(stack, band);
  } else if (prop === "mangkok") {
    const bowl = new THREE.Mesh(
      getCylinderGeometry(eng, 0.22, 0.13, 0.16, 12),
      getMaterial(eng, "#F8FAFC", 0.32, 0.05)
    );
    const soup = new THREE.Mesh(
      getCylinderGeometry(eng, 0.19, 0.19, 0.04, 12),
      getMaterial(eng, "#EF4444", 0.25, 0.05)
    );
    soup.position.y = 0.065;
    g.add(bowl, soup);
  } else if (prop === "sapu") {
    const stick = new THREE.Mesh(
      getCylinderGeometry(eng, 0.03, 0.03, 1.35, 8),
      getMaterial(eng, "#B45309", 0.72, 0.05)
    );
    stick.position.y = 0.32;
    const head = new THREE.Mesh(
      getBeveledBoxGeometry(eng, 0.34, 0.2, 0.1, 0.02),
      getMaterial(eng, "#F59E0B", 0.85, 0.02)
    );
    head.position.y = -0.35;
    g.add(stick, head);
  } else if (prop === "buku") {
    const cover = new THREE.Mesh(
      getBeveledBoxGeometry(eng, 0.26, 0.34, 0.08, 0.015),
      getMaterial(eng, "#2563EB", 0.65, 0.05)
    );
    const pages = new THREE.Mesh(
      getBoxGeometry(eng, 0.23, 0.3, 0.06),
      getMaterial(eng, "#F8FAFC", 0.85, 0.02)
    );
    pages.position.x = 0.02;
    g.add(cover, pages);
  } else if (prop === "laptop") {
    const base = new THREE.Mesh(
      getBeveledBoxGeometry(eng, 0.44, 0.04, 0.3, 0.01),
      getMaterial(eng, "#94A3B8", 0.3, 0.6)
    );
    const lid = new THREE.Mesh(
      getBeveledBoxGeometry(eng, 0.44, 0.28, 0.03, 0.01),
      getMaterial(eng, "#64748B", 0.3, 0.6)
    );
    lid.position.set(0, 0.15, -0.14);
    lid.rotation.x = -0.18;
    const screen = new THREE.Mesh(
      getBoxGeometry(eng, 0.38, 0.22, 0.012),
      getMaterial(eng, "#38BDF8", 0.2, 0.1, "#38BDF8", 0.9)
    );
    screen.position.set(0, 0.15, -0.125);
    screen.rotation.x = -0.18;
    g.add(base, lid, screen);
  } else if (prop === "kopi") {
    const cup = new THREE.Mesh(
      getCylinderGeometry(eng, 0.1, 0.08, 0.22, 12),
      getMaterial(eng, "#F8FAFC", 0.35, 0.05)
    );
    const sleeve = new THREE.Mesh(
      getCylinderGeometry(eng, 0.098, 0.09, 0.09, 12),
      getMaterial(eng, "#92400E", 0.82, 0.02)
    );
    g.add(cup, sleeve);
  } else if (prop === "kado") {
    const box = new THREE.Mesh(
      getBeveledBoxGeometry(eng, 0.3, 0.28, 0.3, 0.02),
      getMaterial(eng, "#F43F5E", 0.5, 0.05)
    );
    const ribbon = new THREE.Mesh(
      getBoxGeometry(eng, 0.32, 0.06, 0.32),
      getMaterial(eng, "#FACC15", 0.35, 0.2)
    );
    g.add(box, ribbon);
  } else if (prop === "mic") {
    const handle = new THREE.Mesh(
      getCylinderGeometry(eng, 0.035, 0.028, 0.24, 10),
      getMaterial(eng, "#1E293B", 0.45, 0.5)
    );
    const head = new THREE.Mesh(
      getBeveledBoxGeometry(eng, 0.11, 0.11, 0.11, 0.03),
      getMaterial(eng, "#CBD5E1", 0.25, 0.75)
    );
    head.position.y = 0.16;
    g.add(handle, head);
  } else if (prop === "sepeda") {
    return buildBlockyBicycle(eng, { frameColor: "#0F766E", isRusty: true, isFlat: false, wheelSpin: 0 });
  } else if (prop === "motor") {
    return buildBlockyMotorbike(eng, { bodyColor: "#DC2626", isOjol: false, isFlat: false, wheelSpin: 0 });
  } else if (prop === "mobil") {
    return buildBlockyCar(eng, { bodyColor: "#38BDF8", wheelSpin: 0 });
  } else if (prop === "gerobak") {
    return buildBlockyCart(eng, { awningColor: "#DC2626" });
  } else if (prop === "paket") {
    // Classic COD cardboard parcel with packing tape & white shipping label
    const box = new THREE.Mesh(
      getBeveledBoxGeometry(eng, 0.36, 0.28, 0.28, 0.02),
      getMaterial(eng, "#C89B6E", 0.86, 0.02)
    );
    const tape = new THREE.Mesh(
      getBoxGeometry(eng, 0.37, 0.29, 0.055),
      getMaterial(eng, "#A16207", 0.62, 0.04)
    );
    const tapeCross = new THREE.Mesh(
      getBoxGeometry(eng, 0.055, 0.04, 0.29),
      getMaterial(eng, "#A16207", 0.62, 0.04)
    );
    tapeCross.position.y = 0.132;
    const label = new THREE.Mesh(
      getBoxGeometry(eng, 0.15, 0.1, 0.015),
      getMaterial(eng, "#F8FAFC", 0.85, 0.02)
    );
    label.userData.skipOutline = true;
    label.position.set(0.06, 0.03, 0.142);
    g.add(box, tape, tapeCross, label);
  } else if (prop === "belanjaan") {
    // Grocery plastic bag / tote with peeking veggies & bread
    const bag = new THREE.Mesh(
      getRoundedPillowGeometry(eng, 0.32, 0.34, 0.22, 0.36),
      getMaterial(eng, "#EF4444", 0.68, 0.04)
    );
    const handleL = new THREE.Mesh(
      getBeveledBoxGeometry(eng, 0.04, 0.16, 0.04, 0.01),
      getMaterial(eng, "#FCA5A5", 0.72, 0.02)
    );
    handleL.position.set(-0.08, 0.2, 0);
    const handleR = handleL.clone();
    handleR.position.x = 0.08;
    const greens = new THREE.Mesh(
      getRoundedPillowGeometry(eng, 0.14, 0.18, 0.12, 0.6),
      getMaterial(eng, "#22C55E", 0.78, 0.02)
    );
    greens.position.set(-0.06, 0.2, 0.02);
    const baguette = new THREE.Mesh(
      getCylinderGeometry(eng, 0.045, 0.045, 0.26, 8),
      getMaterial(eng, "#D97706", 0.82, 0.02)
    );
    baguette.position.set(0.08, 0.22, -0.02);
    baguette.rotation.z = -0.25;
    g.add(bag, handleL, handleR, greens, baguette);
  } else if (prop === "bola") {
    const ballKey = "prop:bola";
    let ballGeo = eng.geoCache.get(ballKey);
    if (!ballGeo) {
      ballGeo = new THREE.SphereGeometry(0.19, 14, 12);
      eng.geoCache.set(ballKey, ballGeo);
    }
    const ball = new THREE.Mesh(
      ballGeo,
      getMaterial(eng, "#F8FAFC", 0.55, 0.04)
    );
    const patchMat = getMaterial(eng, "#0F172A", 0.65, 0.05);
    const offsets: [number, number, number][] = [
      [0, 0.15, 0.09],
      [0.14, 0.04, 0.09],
      [-0.14, 0.04, 0.09],
      [0, -0.1, 0.14],
    ];
    offsets.forEach(([px, py, pz]) => {
      const p = new THREE.Mesh(getRoundedPillowGeometry(eng, 0.08, 0.08, 0.04, 0.65), patchMat);
      p.userData.skipOutline = true;
      p.position.set(px, py, pz);
      ball.add(p);
    });
    g.add(ball);
  } else if (prop === "payung") {
    const pole = new THREE.Mesh(
      getCylinderGeometry(eng, 0.02, 0.02, 0.78, 8),
      getMaterial(eng, "#78350F", 0.7, 0.1)
    );
    pole.position.y = 0.26;
    const canopyKey = "prop:payung_canopy";
    let canopyGeo = eng.geoCache.get(canopyKey);
    if (!canopyGeo) {
      canopyGeo = new THREE.ConeGeometry(0.54, 0.28, 10);
      eng.geoCache.set(canopyKey, canopyGeo);
    }
    const canopy = new THREE.Mesh(
      canopyGeo,
      getMaterial(eng, "#38BDF8", 0.45, 0.05)
    );
    canopy.position.y = 0.64;
    const tip = new THREE.Mesh(
      getCylinderGeometry(eng, 0.015, 0.024, 0.1, 6),
      getMaterial(eng, "#FACC15", 0.35, 0.6)
    );
    tip.position.y = 0.81;
    const handle = new THREE.Mesh(
      getBeveledBoxGeometry(eng, 0.11, 0.04, 0.04, 0.015),
      getMaterial(eng, "#78350F", 0.7, 0.1)
    );
    handle.position.set(-0.045, -0.12, 0);
    g.add(pole, canopy, tip, handle);
  } else if (prop === "galon") {
    // Iconic Indonesian translucent aqua-blue water gallon jug!
    const body = new THREE.Mesh(
      getCylinderGeometry(eng, 0.19, 0.19, 0.42, 12),
      getMaterial(eng, "#0EA5E9", 0.25, 0.08, "#38BDF8", 0.22)
    );
    const shoulder = new THREE.Mesh(
      getCylinderGeometry(eng, 0.08, 0.19, 0.12, 12),
      getMaterial(eng, "#0EA5E9", 0.25, 0.08, "#38BDF8", 0.22)
    );
    shoulder.position.y = 0.27;
    const cap = new THREE.Mesh(
      getCylinderGeometry(eng, 0.065, 0.065, 0.07, 10),
      getMaterial(eng, "#1D4ED8", 0.45, 0.1)
    );
    cap.position.y = 0.35;
    const rib = new THREE.Mesh(
      getCylinderGeometry(eng, 0.198, 0.198, 0.05, 12),
      getMaterial(eng, "#7DD3FC", 0.28, 0.06)
    );
    rib.position.y = 0.06;
    g.add(body, shoulder, cap, rib);
  } else if (prop === "kunci") {
    const fob = new THREE.Mesh(
      getRoundedPillowGeometry(eng, 0.11, 0.15, 0.04, 0.45),
      getMaterial(eng, "#1E293B", 0.45, 0.25)
    );
    const blade = new THREE.Mesh(
      getBoxGeometry(eng, 0.032, 0.16, 0.015),
      getMaterial(eng, "#CBD5E1", 0.25, 0.85)
    );
    blade.position.y = -0.14;
    const tag = new THREE.Mesh(
      getBeveledBoxGeometry(eng, 0.08, 0.08, 0.02, 0.01),
      getMaterial(eng, "#FACC15", 0.4, 0.3)
    );
    tag.position.set(0.06, 0.08, 0.01);
    g.add(fob, blade, tag);
  } else if (prop === "helm") {
    const shell = new THREE.Mesh(
      getRoundedPillowGeometry(eng, 0.32, 0.26, 0.34, 0.68),
      getMaterial(eng, "#16A34A", 0.32, 0.15)
    );
    const visor = new THREE.Mesh(
      getRoundedPillowGeometry(eng, 0.31, 0.11, 0.1, 0.45),
      getMaterial(eng, "#0F172A", 0.16, 0.35)
    );
    visor.position.set(0, -0.02, 0.15);
    g.add(shell, visor);
  }

  return g;
}

function buildBlockyBicycle(
  eng: EngineSingleton,
  opts: { frameColor?: string; isRusty?: boolean; isFlat?: boolean; wheelSpin?: number; hideKickstand?: boolean; rattleAmt?: number } = {}
): THREE.Group {
  const bike = new THREE.Group();
  const isRusty = Boolean(opts.isRusty);
  const isFlat = Boolean(opts.isFlat);
  const spin = opts.wheelSpin ?? 0;

  const tireMat = getMaterial(eng, "#1C1917", 0.92, 0.04);
  const rimMat = getMaterial(eng, isRusty ? "#8C6D62" : "#CBD5E1", isRusty ? 0.65 : 0.28, isRusty ? 0.35 : 0.78);
  const frameMat = getMaterial(eng, opts.frameColor || (isRusty ? "#5C3D2E" : "#0F766E"), isRusty ? 0.76 : 0.42, isRusty ? 0.28 : 0.45);
  const barMat = getMaterial(eng, isRusty ? "#8C4A2F" : "#E2E8F0", isRusty ? 0.68 : 0.25, isRusty ? 0.42 : 0.85);
  const leatherMat = getMaterial(eng, "#5C3A21", 0.78, 0.05);
  const bellMat = getMaterial(eng, "#FACC15", 0.28, 0.82);

  // Cached wheel geometries (oriented in X-Y plane, riding along +X or -X; we build along Z-forward so X is axle)
  const tireKey = "bike:tire";
  let tireGeo = eng.geoCache.get(tireKey);
  if (!tireGeo) {
    tireGeo = new THREE.TorusGeometry(0.32, 0.055, 8, 22);
    tireGeo.rotateY(Math.PI / 2);
    eng.geoCache.set(tireKey, tireGeo);
  }
  const rimKey = "bike:rim";
  let rimGeo = eng.geoCache.get(rimKey);
  if (!rimGeo) {
    rimGeo = new THREE.TorusGeometry(0.26, 0.022, 6, 20);
    rimGeo.rotateY(Math.PI / 2);
    eng.geoCache.set(rimKey, rimGeo);
  }

  const makeWheel = (wz: number, flatRear: boolean) => {
    const wg = new THREE.Group();
    const radius = flatRear ? 0.22 : 0.37;
    wg.position.set(0, radius, wz);
    if (flatRear) wg.scale.set(1, 0.58, 1.12);
    wg.rotation.x = spin;

    const tire = new THREE.Mesh(tireGeo!, tireMat);
    tire.castShadow = true;
    const rim = new THREE.Mesh(rimGeo!, rimMat);
    const hub = new THREE.Mesh(getCylinderGeometry(eng, 0.045, 0.045, 0.12, 8), rimMat);
    hub.rotation.z = Math.PI / 2;
    wg.add(tire, rim, hub);
    for (let i = 0; i < 6; i++) {
      const sp = new THREE.Mesh(getBoxGeometry(eng, 0.014, 0.5, 0.014), rimMat);
      sp.userData.skipOutline = true;
      sp.rotation.x = (i * Math.PI) / 6;
      wg.add(sp);
    }
    return wg;
  };

  // Wheels positioned along Z (+Z front, -Z rear) so bike naturally faces same direction as actor!
  const frontWheel = makeWheel(0.56, false);
  const rearWheel = makeWheel(-0.56, isFlat);
  bike.add(frontWheel, rearWheel);

  const frameBody = new THREE.Group();
  if (isFlat) {
    // Tilt rear frame noticeably down when rear tire is flat!
    frameBody.rotation.x = -0.14;
    frameBody.position.y = -0.06;
  }

  const addTube = (p1: [number, number, number], p2: [number, number, number], r: number, mat: THREE.Material) => {
    const v1 = new THREE.Vector3(...p1);
    const v2 = new THREE.Vector3(...p2);
    const len = v1.distanceTo(v2);
    const mesh = new THREE.Mesh(getCylinderGeometry(eng, r, r, len, 8), mat);
    mesh.position.copy(v1).add(v2).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v2.clone().sub(v1).normalize());
    mesh.castShadow = true;
    frameBody.add(mesh);
  };

  // Classic Indonesian vintage ontel double-bar frame
  addTube([0, 0.37, -0.56], [0, 0.38, -0.04], 0.028, frameMat); // chainstay
  addTube([0, 0.37, -0.56], [0, 0.84, -0.18], 0.025, frameMat); // seatstay
  addTube([0, 0.38, -0.04], [0, 0.92, -0.2], 0.032, frameMat); // seat tube
  addTube([0, 0.38, -0.04], [0, 0.82, 0.42], 0.032, frameMat); // down tube
  addTube([0, 0.82, -0.18], [0, 0.84, 0.42], 0.028, frameMat); // top tube 1 (ontel style)
  addTube([0, 0.72, -0.14], [0, 0.74, 0.39], 0.024, frameMat); // top tube 2 (ontel style)
  addTube([0, 0.37, 0.56], [0, 0.96, 0.4], 0.03, frameMat); // front fork
  addTube([0, 0.92, 0.4], [0, 1.12, 0.36], 0.026, barMat); // handlebar stem

  // Wide vintage handlebars + rubber grips + brass bicycle bell + headlamp
  addTube([-0.32, 1.1, 0.24], [0, 1.12, 0.36], 0.022, barMat);
  addTube([0.32, 1.1, 0.24], [0, 1.12, 0.36], 0.022, barMat);
  const gripL = new THREE.Mesh(getCylinderGeometry(eng, 0.03, 0.03, 0.14, 8), tireMat);
  gripL.rotation.x = Math.PI / 2;
  gripL.position.set(-0.34, 1.09, 0.19);
  const gripR = gripL.clone();
  gripR.position.x = 0.34;
  const bell = new THREE.Mesh(getRoundedPillowGeometry(eng, 0.09, 0.065, 0.09, 0.82), bellMat);
  bell.userData.skipOutline = true;
  bell.position.set(0.18, 1.15, 0.32);
  const headlamp = new THREE.Mesh(
    getCylinderGeometry(eng, 0.075, 0.06, 0.11, 10),
    getMaterial(eng, "#FEF08A", 0.22, 0.3, "#FACC15", 0.45)
  );
  headlamp.rotation.x = Math.PI / 2;
  headlamp.position.set(0, 0.82, 0.5);

  // Vintage leather saddle + rear luggage rack + chain guard
  const saddle = new THREE.Mesh(getRoundedPillowGeometry(eng, 0.22, 0.09, 0.32, 0.62), leatherMat);
  saddle.position.set(0, 0.96, -0.22);
  saddle.castShadow = true;
  const rack = new THREE.Mesh(getBeveledBoxGeometry(eng, 0.22, 0.04, 0.48, 0.01), barMat);
  rack.position.set(0, 0.78, -0.58);
  const chainGuard = new THREE.Mesh(getBeveledBoxGeometry(eng, 0.06, 0.16, 0.58, 0.02), frameMat);
  chainGuard.position.set(0.08, 0.38, -0.28);

  // Pedals crankset rotating with wheel spin
  const crank = new THREE.Group();
  crank.position.set(0, 0.38, -0.04);
  crank.rotation.x = spin * 0.85;
  const pArmL = new THREE.Mesh(getBoxGeometry(eng, 0.03, 0.18, 0.03), rimMat);
  pArmL.position.set(-0.1, 0.08, 0);
  const pArmR = new THREE.Mesh(getBoxGeometry(eng, 0.03, 0.18, 0.03), rimMat);
  pArmR.position.set(0.1, -0.08, 0);
  const padL = new THREE.Mesh(getBoxGeometry(eng, 0.11, 0.03, 0.07), tireMat);
  padL.position.set(-0.15, 0.16, 0);
  const padR = padL.clone();
  padR.position.set(0.15, -0.16, 0);
  crank.add(pArmL, pArmR, padL, padR);

  // Kickstand resting down flush on the alley floor (tucked away when actively riding!)
  if (!opts.hideKickstand) {
    addTube([0.05, 0.36, -0.24], [0.24, 0.02, -0.28], 0.016, barMat);
  }

  if (opts.rattleAmt) {
    frameBody.rotation.z = opts.rattleAmt;
  }

  frameBody.add(gripL, gripR, bell, headlamp, saddle, rack, chainGuard, crank);
  bike.add(frameBody);

  // Ground contact shadow beneath bicycle
  const bikeShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(0.95, 1.8),
    new THREE.MeshBasicMaterial({
      map: eng.contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.5,
    })
  );
  bikeShadow.rotation.x = -Math.PI / 2;
  bikeShadow.position.y = 0.012;
  bikeShadow.userData.skipOutline = true;
  bike.add(bikeShadow);

  return bike;
}

function buildBlockyMotorbike(
  eng: EngineSingleton,
  opts: { bodyColor?: string; isOjol?: boolean; isFlat?: boolean; wheelSpin?: number; hideKickstand?: boolean } = {}
): THREE.Group {
  const moto = new THREE.Group();
  const isOjol = Boolean(opts.isOjol);
  const isFlat = Boolean(opts.isFlat);
  const spin = opts.wheelSpin ?? 0;
  const paintHex = opts.bodyColor || (isOjol ? "#16A34A" : "#DC2626");

  const bodyMat = getMaterial(eng, paintHex, 0.32, 0.22);
  const trimMat = getMaterial(eng, "#1E293B", 0.72, 0.08);
  const metalMat = getMaterial(eng, "#CBD5E1", 0.26, 0.82);
  const tireMat = getMaterial(eng, "#171717", 0.92, 0.04);
  const seatMat = getMaterial(eng, "#27272A", 0.84, 0.04);
  const headlampMat = getMaterial(eng, "#FEF9C3", 0.18, 0.1, "#FACC15", 1.35);
  const tailLampMat = getMaterial(eng, "#EF4444", 0.28, 0.1, "#EF4444", 0.95);

  const tireKey = "moto:tire";
  let tireGeo = eng.geoCache.get(tireKey);
  if (!tireGeo) {
    tireGeo = new THREE.TorusGeometry(0.24, 0.085, 8, 20);
    tireGeo.rotateY(Math.PI / 2);
    eng.geoCache.set(tireKey, tireGeo);
  }
  const rimKey = "moto:rim";
  let rimGeo = eng.geoCache.get(rimKey);
  if (!rimGeo) {
    rimGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.11, 10);
    rimGeo.rotateZ(Math.PI / 2);
    eng.geoCache.set(rimKey, rimGeo);
  }

  const makeMotoWheel = (wz: number, flatRear: boolean) => {
    const wg = new THREE.Group();
    const ry = flatRear ? 0.21 : 0.32;
    wg.position.set(0, ry, wz);
    if (flatRear) wg.scale.set(1.08, 0.62, 1.12);
    wg.rotation.x = spin;

    const tire = new THREE.Mesh(tireGeo!, tireMat);
    tire.castShadow = true;
    const rim = new THREE.Mesh(rimGeo!, metalMat);
    wg.add(tire, rim);
    for (let i = 0; i < 3; i++) {
      const spoke = new THREE.Mesh(getBoxGeometry(eng, 0.09, 0.31, 0.04), trimMat);
      spoke.userData.skipOutline = true;
      spoke.rotation.x = (i * Math.PI) / 3;
      wg.add(spoke);
    }
    return wg;
  };

  moto.add(makeMotoWheel(0.62, false), makeMotoWheel(-0.62, isFlat));

  const chassis = new THREE.Group();
  if (isFlat) {
    chassis.rotation.x = -0.11;
    chassis.position.y = -0.05;
  }

  // Scooter footboard & lower deck
  const deck = new THREE.Mesh(getBeveledBoxGeometry(eng, 0.44, 0.16, 0.88, 0.03), trimMat);
  deck.position.set(0, 0.38, 0.02);
  deck.castShadow = true;

  // Sculpted front legshield fairing (matic look!)
  const frontFairing = new THREE.Mesh(getRoundedPillowGeometry(eng, 0.48, 0.68, 0.34, 0.34), bodyMat);
  frontFairing.position.set(0, 0.69, 0.48);
  frontFairing.rotation.x = -0.22;
  frontFairing.castShadow = true;

  // Front fender
  const fender = new THREE.Mesh(getRoundedPillowGeometry(eng, 0.24, 0.14, 0.42, 0.45), bodyMat);
  fender.position.set(0, 0.56, 0.66);

  // Rear side body panels + seat
  const rearBody = new THREE.Mesh(getRoundedPillowGeometry(eng, 0.5, 0.42, 0.86, 0.34), bodyMat);
  rearBody.position.set(0, 0.62, -0.44);
  rearBody.castShadow = true;
  const seat = new THREE.Mesh(getRoundedPillowGeometry(eng, 0.42, 0.15, 0.78, 0.42), seatMat);
  seat.position.set(0, 0.87, -0.34);
  seat.castShadow = true;

  // Headlight, tail light, license plates
  const headlamp = new THREE.Mesh(getRoundedPillowGeometry(eng, 0.24, 0.16, 0.1, 0.45), headlampMat);
  headlamp.position.set(0, 0.86, 0.64);
  const tailLamp = new THREE.Mesh(getBoxGeometry(eng, 0.22, 0.1, 0.08), tailLampMat);
  tailLamp.position.set(0, 0.72, -0.88);
  const plateRear = new THREE.Mesh(getBoxGeometry(eng, 0.22, 0.12, 0.03), trimMat);
  plateRear.position.set(0, 0.52, -0.9);
  plateRear.userData.skipOutline = true;

  // Handlebars, grips & twin rearview mirrors
  const barCover = new THREE.Mesh(getRoundedPillowGeometry(eng, 0.36, 0.18, 0.2, 0.38), bodyMat);
  barCover.position.set(0, 1.07, 0.4);
  const handle = new THREE.Mesh(getCylinderGeometry(eng, 0.035, 0.035, 0.76, 8), trimMat);
  handle.rotation.z = Math.PI / 2;
  handle.position.set(0, 1.08, 0.36);
  const mirrorL = new THREE.Mesh(getBeveledBoxGeometry(eng, 0.14, 0.09, 0.04, 0.015), trimMat);
  mirrorL.position.set(-0.34, 1.24, 0.38);
  const mirrorR = mirrorL.clone();
  mirrorR.position.x = 0.34;
  const stemL = new THREE.Mesh(getCylinderGeometry(eng, 0.012, 0.012, 0.16, 6), metalMat);
  stemL.position.set(-0.28, 1.16, 0.38);
  const stemR = stemL.clone();
  stemR.position.x = 0.28;

  // Exhaust muffler + kickstand (tucked away when actively riding!)
  const exhaust = new THREE.Mesh(getCylinderGeometry(eng, 0.065, 0.055, 0.62, 10), metalMat);
  exhaust.rotation.x = Math.PI / 2 + 0.12;
  exhaust.position.set(0.3, 0.34, -0.46);
  chassis.add(
    deck, frontFairing, fender, rearBody, seat, headlamp, tailLamp,
    plateRear, barCover, handle, mirrorL, mirrorR, stemL, stemR, exhaust
  );
  if (!opts.hideKickstand) {
    const stand = new THREE.Mesh(getCylinderGeometry(eng, 0.018, 0.018, 0.42, 6), metalMat);
    stand.position.set(-0.22, 0.21, -0.05);
    stand.rotation.z = -0.35;
    chassis.add(stand);
  }

  // Optional Ojol green courier top box!
  if (isOjol) {
    const rack = new THREE.Mesh(getBoxGeometry(eng, 0.36, 0.05, 0.28), trimMat);
    rack.position.set(0, 0.9, -0.84);
    const box = new THREE.Mesh(getRoundedPillowGeometry(eng, 0.46, 0.42, 0.42, 0.26), getMaterial(eng, "#15803D", 0.52, 0.08));
    box.position.set(0, 1.12, -0.86);
    box.castShadow = true;
    const stripe = new THREE.Mesh(getBoxGeometry(eng, 0.48, 0.07, 0.44), getMaterial(eng, "#F8FAFC", 0.6, 0.05));
    stripe.userData.skipOutline = true;
    stripe.position.set(0, 1.14, -0.86);
    chassis.add(rack, box, stripe);
  }

  moto.add(chassis);

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.05, 2.05),
    new THREE.MeshBasicMaterial({
      map: eng.contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.52,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.012;
  shadow.userData.skipOutline = true;
  moto.add(shadow);

  return moto;
}

function buildBlockyCar(
  eng: EngineSingleton,
  opts: { bodyColor?: string; wheelSpin?: number } = {}
): THREE.Group {
  const car = new THREE.Group();
  const spin = opts.wheelSpin ?? 0;
  const bodyMat = getMaterial(eng, opts.bodyColor || "#38BDF8", 0.3, 0.25);
  const glassMat = getMaterial(eng, "#0F172A", 0.14, 0.45);
  const trimMat = getMaterial(eng, "#334155", 0.72, 0.12);
  const tireMat = getMaterial(eng, "#171717", 0.92, 0.04);
  const rimMat = getMaterial(eng, "#E2E8F0", 0.25, 0.85);

  const lower = new THREE.Mesh(getRoundedPillowGeometry(eng, 1.65, 0.68, 3.1, 0.22), bodyMat);
  lower.position.y = 0.68;
  lower.castShadow = true;
  lower.receiveShadow = true;

  const cabin = new THREE.Mesh(getRoundedPillowGeometry(eng, 1.46, 0.68, 1.85, 0.26), bodyMat);
  cabin.position.set(0, 1.24, -0.18);
  cabin.castShadow = true;

  // Windshield & rear/side windows
  const windshield = new THREE.Mesh(getBeveledBoxGeometry(eng, 1.28, 0.46, 0.1, 0.02), glassMat);
  windshield.position.set(0, 1.24, 0.74);
  windshield.rotation.x = -0.22;
  const rearWin = new THREE.Mesh(getBeveledBoxGeometry(eng, 1.22, 0.42, 0.1, 0.02), glassMat);
  rearWin.position.set(0, 1.24, -1.08);
  rearWin.rotation.x = 0.18;
  const sideWinL = new THREE.Mesh(getBoxGeometry(eng, 0.06, 0.4, 1.38), glassMat);
  sideWinL.position.set(-0.72, 1.24, -0.18);
  sideWinL.userData.skipOutline = true;
  const sideWinR = sideWinL.clone();
  sideWinR.position.x = 0.72;

  // Bumpers, headlights, taillights
  const bumperF = new THREE.Mesh(getBeveledBoxGeometry(eng, 1.68, 0.18, 0.22, 0.03), trimMat);
  bumperF.position.set(0, 0.42, 1.5);
  const bumperR = bumperF.clone();
  bumperR.position.z = -1.5;

  const headMat = getMaterial(eng, "#FEF08A", 0.2, 0.1, "#FACC15", 1.2);
  const hlL = new THREE.Mesh(getBeveledBoxGeometry(eng, 0.34, 0.18, 0.1, 0.02), headMat);
  hlL.position.set(-0.52, 0.76, 1.54);
  const hlR = hlL.clone();
  hlR.position.x = 0.52;

  const tailMat = getMaterial(eng, "#EF4444", 0.28, 0.1, "#EF4444", 0.9);
  const tlL = new THREE.Mesh(getBoxGeometry(eng, 0.36, 0.16, 0.08), tailMat);
  tlL.position.set(-0.52, 0.76, -1.54);
  const tlR = tlL.clone();
  tlR.position.x = 0.52;

  car.add(lower, cabin, windshield, rearWin, sideWinL, sideWinR, bumperF, bumperR, hlL, hlR, tlL, tlR);

  // 4 Wheels
  const wheelCoords: [number, number][] = [
    [-0.82, 0.95],
    [0.82, 0.95],
    [-0.82, -0.95],
    [0.82, -0.95],
  ];
  wheelCoords.forEach(([wx, wz]) => {
    const wg = new THREE.Group();
    wg.position.set(wx, 0.34, wz);
    wg.rotation.x = spin;
    const tire = new THREE.Mesh(getCylinderGeometry(eng, 0.34, 0.34, 0.24, 14), tireMat);
    tire.rotation.z = Math.PI / 2;
    tire.castShadow = true;
    const rim = new THREE.Mesh(getCylinderGeometry(eng, 0.19, 0.19, 0.26, 10), rimMat);
    rim.rotation.z = Math.PI / 2;
    wg.add(tire, rim);
    car.add(wg);
  });

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.35, 3.85),
    new THREE.MeshBasicMaterial({
      map: eng.contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.5,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.012;
  shadow.userData.skipOutline = true;
  car.add(shadow);

  return car;
}

function buildBlockyCart(
  eng: EngineSingleton,
  opts: { awningColor?: string } = {}
): THREE.Group {
  const cart = new THREE.Group();
  const woodMat = getMaterial(eng, "#92400E", 0.82, 0.03);
  const darkWoodMat = getMaterial(eng, "#5C3A21", 0.85, 0.02);
  const metalMat = getMaterial(eng, "#CBD5E1", 0.28, 0.78);
  const glassMat = getMaterial(eng, "#BAE6FD", 0.18, 0.15, "#7DD3FC", 0.22);
  const awningMat = getMaterial(eng, opts.awningColor || "#DC2626", 0.65, 0.04);

  // Lower wooden counter body
  const base = new THREE.Mesh(getBeveledBoxGeometry(eng, 1.55, 0.86, 0.86, 0.03), woodMat);
  base.position.set(0, 0.84, 0);
  base.castShadow = true;

  // Glass display case on top
  const glassCase = new THREE.Mesh(getBeveledBoxGeometry(eng, 0.96, 0.64, 0.74, 0.02), glassMat);
  glassCase.position.set(-0.24, 1.58, 0);
  const pot = new THREE.Mesh(getCylinderGeometry(eng, 0.22, 0.2, 0.34, 12), metalMat);
  pot.position.set(0.46, 1.44, 0);
  const potLid = new THREE.Mesh(getCylinderGeometry(eng, 0.24, 0.24, 0.05, 12), metalMat);
  potLid.position.set(0.46, 1.63, 0);

  // Corner roof posts + bright tarpaulin canopy + red street-food banner strip
  [
    [-0.72, -0.38],
    [0.72, -0.38],
    [-0.72, 0.38],
    [0.72, 0.38],
  ].forEach(([px, pz]) => {
    const post = new THREE.Mesh(getBoxGeometry(eng, 0.07, 1.0, 0.07), darkWoodMat);
    post.position.set(px, 1.76, pz);
    cart.add(post);
  });
  const roof = new THREE.Mesh(getBeveledBoxGeometry(eng, 1.88, 0.14, 1.18, 0.03), awningMat);
  roof.position.set(0, 2.28, 0);
  roof.castShadow = true;
  const banner = new THREE.Mesh(getBoxGeometry(eng, 1.58, 0.26, 0.05), getMaterial(eng, "#FACC15", 0.55, 0.05));
  banner.position.set(0, 1.06, 0.44);
  banner.userData.skipOutline = true;

  // Big cart wheels + push handles
  [-0.5, 0.5].forEach((wx) => {
    const w = new THREE.Mesh(getCylinderGeometry(eng, 0.38, 0.38, 0.1, 14), darkWoodMat);
    w.rotation.x = Math.PI / 2;
    w.position.set(wx, 0.38, 0.46);
    w.castShadow = true;
    const wBack = w.clone();
    wBack.position.z = -0.46;
    cart.add(w, wBack);
  });
  const handle = new THREE.Mesh(getCylinderGeometry(eng, 0.035, 0.035, 0.88, 8), darkWoodMat);
  handle.rotation.x = Math.PI / 2;
  handle.position.set(0.92, 1.18, 0);

  cart.add(base, glassCase, pot, potLid, roof, banner, handle);

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.15, 1.4),
    new THREE.MeshBasicMaterial({
      map: eng.contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.48,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.012;
  shadow.userData.skipOutline = true;
  cart.add(shadow);

  return cart;
}

function addBlockyHelmet(eng: EngineSingleton, headPivot: THREE.Group, helmetColor: string) {
  // Snug rounded half-face / ojol helmet shell with tinted visor & side vents
  const shellMat = getMaterial(eng, helmetColor, 0.28, 0.18);
  const visorMat = getMaterial(eng, "#0F172A", 0.14, 0.45);
  const rimMat = getMaterial(eng, "#1E293B", 0.72, 0.08);

  const shell = new THREE.Mesh(getRoundedPillowGeometry(eng, 0.92, 0.56, 0.84, 0.56), shellMat);
  shell.position.set(0, 0.5, -0.02);
  shell.castShadow = true;

  const rim = new THREE.Mesh(getRoundedPillowGeometry(eng, 0.95, 0.11, 0.87, 0.44), rimMat);
  rim.userData.thinOutline = true;
  rim.position.set(0, 0.26, -0.02);

  // Curved dark tinted front visor peeking slightly forward above eyes
  const visor = new THREE.Mesh(getRoundedPillowGeometry(eng, 0.82, 0.2, 0.14, 0.42), visorMat);
  visor.userData.skipOutline = true;
  visor.position.set(0, 0.34, 0.36);
  visor.rotation.x = 0.14;

  // Center white racing stripe for classic scooter/ojol readability
  const stripe = new THREE.Mesh(getRoundedPillowGeometry(eng, 0.16, 0.52, 0.8, 0.48), getMaterial(eng, "#F8FAFC", 0.42, 0.08));
  stripe.userData.skipOutline = true;
  stripe.position.set(0, 0.54, -0.03);

  headPivot.add(shell, rim, visor, stripe);
}

function buildBlockyActor(
  eng: EngineSingleton,
  actor: BlockyActorSpec,
  faceSlotIdx: number,
  mouthOpen: number,
  blinkAmt: number,
  gazeX: number
): ActorRig {
  const root = new THREE.Group();
  const hips = new THREE.Group();
  hips.position.y = 0.50; // Short stubby 1:2 chibi legs sit flush at y = 0
  root.add(hips);

  const uniformMode = actor.uniform || "none";
  const isUniform = uniformMode !== "none";
  const skinHex = actor.skinColor || "#EDA968";
  const shirtHex = isUniform ? "#F8FAFC" : actor.shirtColor || "#8FA0B0";
  const pantsHex =
    uniformMode === "sd"
      ? "#B91C1C"
      : uniformMode === "smp"
        ? "#1E3A8A"
        : uniformMode === "sma"
          ? "#64748B"
          : actor.pantsColor || "#2A2422";
  const hairHex = actor.hairColor || "#2B241F";
  const archetype: CharacterArchetype | "dino_kostum" = actor.archetype || "cowok_biasa";

  const roleLower = String(actor.role || "").toLowerCase();
  const isFemale =
    archetype === "cewek_biasa" ||
    archetype === "cewek_modis" ||
    archetype === "cewek_berhijab" ||
    archetype === "cewek_bercadar" ||
    /\b(ibu|bu|mama|mamah|bunda|emak|tante|nenek|umi|bulek|kakak|mbak|teh|neng|rani|siti|dina|cewek)\b/.test(roleLower);
  const isDad = !isFemale && /\b(ayah|bapak|pak|darmo|abah|papa|om|kakek|haji|ustadz|ustad|rt|rw|mandor|juragan)\b/.test(roleLower);

  const isRaka =
    !isFemale &&
    !isDad &&
    (actor.id === "blocky_3d_cowok_santai" || /\braka\b/.test(roleLower));
  const isRakaOutfit = isRaka && !isUniform;

  // Soft warm contact shadow disc grounded at y = 0.014
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(1.38, 1.38),
    new THREE.MeshBasicMaterial({
      map: eng.contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.72,
    })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.014;
  root.add(shadowPlane);

  const shirtCenterStripe = !isUniform && archetype === "cowok_berjaket" ? "#E14434" : undefined;
  const shirtMat = isRakaOutfit
    ? getRakaQuiltMaterial(eng, shirtHex, "torso")
    : getClothMaterial(eng, shirtHex, !isUniform && !isFemale && archetype !== "cowok_berjaket" && archetype !== "dino_kostum", shirtCenterStripe);
  const sleeveMat = isRakaOutfit
    ? getRakaQuiltMaterial(eng, shirtHex, "sleeve")
    : getMaterial(eng, shirtHex, 0.72, 0.02);
  const shirtSolidMat = getMaterial(eng, shirtHex, 0.72, 0.02);
  const pantsMat = getMaterial(eng, pantsHex, 0.76, 0.02);
  const skinMat = getMaterial(eng, skinHex, 0.72, 0.02);
  const soleMat = getMaterial(eng, isUniform ? "#18181B" : "#232A5C", 0.76, 0.02);
  const strapMat = getMaterial(eng, "#F4EFE6", 0.72, 0.02);
  const useSandals = !isUniform && (isRaka || (!isDad && archetype !== "cowok_muslim" && archetype !== "cewek_berhijab" && archetype !== "cewek_bercadar"));

  // Short chunky rounded chibi legs + soft rounded feet/sandals
  const makeLeg = (xOffset: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(xOffset, 0, 0);

    // Upper short/pants cuff wrapping thigh
    const thigh = new THREE.Mesh(
      getRoundedPillowGeometry(eng, 0.28, 0.22, 0.29, 0.56),
      pantsMat
    );
    thigh.position.y = -0.09;
    thigh.castShadow = true;
    pivot.add(thigh);

    // Lower rounded leg (skin for sandals/shorts, pants for long pants)
    const calf = new THREE.Mesh(
      getRoundedPillowGeometry(eng, 0.23, 0.28, 0.24, 0.62),
      useSandals ? skinMat : pantsMat
    );
    calf.position.y = -0.29;
    calf.castShadow = true;
    pivot.add(calf);

    // Plump rounded stubby foot resting cleanly on thin sole at y = -0.50 (world y = 0)
    const foot = new THREE.Mesh(
      getRoundedPillowGeometry(eng, 0.27, 0.16, 0.36, 0.64),
      useSandals ? skinMat : strapMat
    );
    foot.position.set(0, -0.40, 0.055);
    foot.castShadow = true;
    pivot.add(foot);

    const sole = new THREE.Mesh(
      getRoundedPillowGeometry(eng, 0.29, 0.06, 0.39, 0.52),
      soleMat
    );
    sole.userData.thinOutline = true;
    sole.position.set(0, -0.475, 0.055);
    pivot.add(sole);

    if (useSandals) {
      if (isRaka) {
        // Signature white V-strap sandal matching Raka LEG & SANDAL DETAIL
        const strapGeo = getRoundedPillowGeometry(eng, 0.042, 0.042, 0.24, 0.58);
        const strapL = new THREE.Mesh(strapGeo, strapMat);
        strapL.userData.thinOutline = true;
        strapL.position.set(-0.072, -0.37, 0.105);
        strapL.rotation.set(0.32, 0.54, 0.08);
        const strapR = new THREE.Mesh(strapGeo, strapMat);
        strapR.userData.thinOutline = true;
        strapR.position.set(0.072, -0.37, 0.105);
        strapR.rotation.set(0.32, -0.54, -0.08);
        // Subtle toe split seam at front of foot
        const toeLine = new THREE.Mesh(
          getBoxGeometry(eng, 0.016, 0.09, 0.04),
          getMaterial(eng, "#5B3B28", 0.8, 0)
        );
        toeLine.userData.skipOutline = true;
        toeLine.position.set(0, -0.415, 0.225);
        pivot.add(strapL, strapR, toeLine);
      } else {
        const strap = new THREE.Mesh(
          getRoundedPillowGeometry(eng, 0.285, 0.05, 0.09, 0.6),
          strapMat
        );
        strap.userData.thinOutline = true;
        strap.position.set(0, -0.37, 0.085);
        pivot.add(strap);
      }
    }

    return pivot;
  };

  const leftLegPivot = makeLeg(-0.175);
  const rightLegPivot = makeLeg(0.175);
  hips.add(leftLegPivot, rightLegPivot);

  // Chubby puffy pear-shaped chibi torso (wider/fuller at lower belly, soft rounded shoulders!)
  const torso = new THREE.Group();
  torso.position.y = 0.0;
  hips.add(torso);

  const torsoW = isFemale ? 0.68 : isDad ? 0.80 : isRaka ? 0.78 : 0.74;
  const torsoD = isFemale ? 0.48 : isDad ? 0.58 : isRaka ? 0.56 : 0.52;
  const torsoMesh = new THREE.Mesh(
    getRoundedPillowGeometry(eng, torsoW, 0.68, torsoD, isRaka ? 0.46 : 0.5, 1.0, isDad ? 0.18 : isRaka ? 0.16 : 0.12),
    shirtMat
  );
  torsoMesh.position.y = 0.31;
  torsoMesh.castShadow = true;
  torsoMesh.receiveShadow = true;
  torso.add(torsoMesh);

  // Raka signature outfit details: vertical red chest stripe, curved front seam, octagon back emblem
  if (isRakaOutfit) {
    // Curved front hoodie pocket seam decal (hugging lower belly surface z ≈ 0.337)
    const frontSeam = new THREE.Mesh(
      getCurvedFaceGeometry(eng, torsoW * 0.78, 0.30, 0.05, 0.014),
      getRakaDecalMaterial(eng, "front_seam")
    );
    frontSeam.userData.skipOutline = true;
    frontSeam.userData.cachedGeo = true;
    frontSeam.position.set(0, 0.23, 0.348);
    torso.add(frontSeam);

    // Iconic single vertical red stripe down center chest (#e9321f with dark red border)
    const redBorder = new THREE.Mesh(
      getRoundedPillowGeometry(eng, 0.132, 0.495, 0.068, 0.24),
      getMaterial(eng, "#8C1D12", 0.72, 0.02)
    );
    redBorder.userData.skipOutline = true;
    redBorder.position.set(0, 0.295, 0.308);
    redBorder.rotation.x = -0.09;
    const redStripe = new THREE.Mesh(
      getRoundedPillowGeometry(eng, 0.112, 0.478, 0.072, 0.22),
      getMaterial(eng, "#E9321F", 0.72, 0.02)
    );
    redStripe.userData.skipOutline = true;
    redStripe.position.set(0, 0.295, 0.312);
    redStripe.rotation.x = -0.09;
    torso.add(redBorder, redStripe);

    // Iconic octagon crosshair emblem on back of hoodie (back surface z ≈ -0.320)
    const backEmblem = new THREE.Mesh(
      getCurvedFaceGeometry(eng, 0.22, 0.22, 0.018, 0.01),
      getRakaDecalMaterial(eng, "back_emblem")
    );
    backEmblem.userData.skipOutline = true;
    backEmblem.userData.cachedGeo = true;
    backEmblem.position.set(0, 0.31, -0.332);
    backEmblem.rotation.y = Math.PI;
    torso.add(backEmblem);
  }

  // Simple clean collar rim (no heavy Lego belt/buckle!)
  if (archetype !== "cewek_berhijab" && archetype !== "cewek_bercadar") {
    const collar = new THREE.Mesh(
      getRoundedPillowGeometry(eng, isRaka ? 0.44 : 0.38, isRaka ? 0.11 : 0.09, isRaka ? 0.38 : 0.32, 0.66),
      archetype === "cowok_muslim" ? getMaterial(eng, "#F8F6F0", 0.72, 0.02) : shirtSolidMat
    );
    collar.userData.thinOutline = true;
    collar.position.set(0, 0.61, 0.01);
    torso.add(collar);
  }

  // Archetype-specific soft clean details
  if (isUniform) {
    // Crisp Indonesian school uniform: collar flaps, tie, pocket badge & waist belt!
    const tieHex = uniformMode === "sd" ? "#DC2626" : uniformMode === "smp" ? "#1D4ED8" : "#475569";
    const tieMat = getMaterial(eng, tieHex, 0.65, 0.04);
    const collarMat = getMaterial(eng, "#FFFFFF", 0.68, 0.02);

    const flapL = new THREE.Mesh(getBeveledBoxGeometry(eng, 0.16, 0.09, 0.06, 0.015), collarMat);
    flapL.userData.thinOutline = true;
    flapL.position.set(-0.11, 0.56, torsoD * 0.48);
    flapL.rotation.z = -0.35;
    const flapR = flapL.clone();
    flapR.position.x = 0.11;
    flapR.rotation.z = 0.35;

    const tieKnot = new THREE.Mesh(getBeveledBoxGeometry(eng, 0.09, 0.08, 0.06, 0.015), tieMat);
    tieKnot.userData.skipOutline = true;
    tieKnot.position.set(0, 0.52, torsoD * 0.51);
    const tieTail = new THREE.Mesh(getBeveledBoxGeometry(eng, 0.095, 0.32, 0.055, 0.012), tieMat);
    tieTail.userData.thinOutline = true;
    tieTail.position.set(0, 0.34, torsoD * 0.53);

    const pocketBadge = new THREE.Mesh(getBoxGeometry(eng, 0.12, 0.1, 0.04), tieMat);
    pocketBadge.userData.skipOutline = true;
    pocketBadge.position.set(-0.19, 0.39, torsoD * 0.51);

    const belt = new THREE.Mesh(getBeveledBoxGeometry(eng, torsoW * 1.02, 0.075, torsoD * 1.01, 0.018), getMaterial(eng, "#1F2937", 0.62, 0.18));
    belt.userData.thinOutline = true;
    belt.position.set(0, 0.06, 0.0);
    const buckle = new THREE.Mesh(getBoxGeometry(eng, 0.12, 0.085, 0.06), getMaterial(eng, "#CBD5E1", 0.3, 0.8));
    buckle.userData.skipOutline = true;
    buckle.position.set(0, 0.06, torsoD * 0.52);

    torso.add(flapL, flapR, tieKnot, tieTail, pocketBadge, belt, buckle);
  }

  // Optional cute chunky 3D school backpack strapped cleanly to the back!
  if (actor.backpack) {
    const bpColor = typeof actor.backpack === "string" && actor.backpack.startsWith("#") ? actor.backpack : "#1D4ED8";
    const bpMain = new THREE.Mesh(getRoundedPillowGeometry(eng, 0.52, 0.56, 0.24, 0.38), getMaterial(eng, bpColor, 0.72, 0.04));
    bpMain.position.set(0, 0.34, -torsoD * 0.5 - 0.12);
    bpMain.castShadow = true;
    const bpPocket = new THREE.Mesh(getRoundedPillowGeometry(eng, 0.38, 0.26, 0.12, 0.34), getMaterial(eng, "#0F172A", 0.76, 0.04));
    bpPocket.userData.thinOutline = true;
    bpPocket.position.set(0, 0.23, -torsoD * 0.5 - 0.24);
    const bpStrapL = new THREE.Mesh(getBeveledBoxGeometry(eng, 0.09, 0.44, 0.09, 0.02), getMaterial(eng, bpColor, 0.72, 0.04));
    bpStrapL.userData.skipOutline = true;
    bpStrapL.position.set(-0.22, 0.38, torsoD * 0.46);
    const bpStrapR = bpStrapL.clone();
    bpStrapR.position.x = 0.22;
    const bpFlap = new THREE.Mesh(getBoxGeometry(eng, 0.1, 0.05, 0.05), getMaterial(eng, "#FACC15", 0.38, 0.4));
    bpFlap.userData.skipOutline = true;
    bpFlap.position.set(0, 0.36, -torsoD * 0.5 - 0.28);
    torso.add(bpMain, bpPocket, bpStrapL, bpStrapR, bpFlap);
  }

  if (archetype === "dino_kostum") {
    const belly = new THREE.Mesh(
      getRoundedPillowGeometry(eng, 0.46, 0.44, 0.12, 0.62),
      getMaterial(eng, "#FEF08A", 0.72, 0.02)
    );
    belly.userData.thinOutline = true;
    belly.position.set(0, 0.27, torsoD * 0.49);
    const tail = new THREE.Mesh(
      getRoundedPillowGeometry(eng, 0.24, 0.24, 0.44, 0.68),
      shirtSolidMat
    );
    tail.position.set(0, 0.14, -torsoD * 0.7);
    tail.rotation.x = -0.26;
    torso.add(belly, tail);
  } else if (archetype === "cewek_berhijab" || archetype === "cewek_bercadar") {
    // Flowing rounded headscarf cape draping neatly over chest & shoulders
    const drape = new THREE.Mesh(
      getRoundedPillowGeometry(eng, torsoW * 0.92, 0.38, torsoD * 0.9, 0.56, 0.85, 0.08),
      getMaterial(eng, hairHex, 0.72, 0.02)
    );
    drape.position.set(0, 0.47, 0.04);
    torso.add(drape);
  } else if (archetype === "cowok_muslim") {
    const placket = new THREE.Mesh(
      getRoundedPillowGeometry(eng, 0.11, 0.36, 0.05, 0.46),
      getMaterial(eng, "#EDE7DC", 0.72, 0.02)
    );
    placket.userData.thinOutline = true;
    placket.position.set(0, 0.42, torsoD * 0.51);
    torso.add(placket);
  }

  // Head pivot sits snugly on top of the shoulders (almost ZERO neck!)
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.58, 0.01);
  torso.add(headPivot);

  const headW = 0.78;
  const headH = 0.70;
  const headD = 0.66;
  const headMesh = new THREE.Mesh(
    getRoundedPillowGeometry(eng, headW, headH, headD, 0.44, 0.86),
    skinMat
  );
  headMesh.position.y = 0.34;
  headMesh.castShadow = true;
  headMesh.receiveShadow = true;
  headPivot.add(headMesh);

  // Small rounded flattened oval ears placed low on both sides
  const earGeo = getRoundedPillowGeometry(eng, 0.11, 0.19, 0.14, 0.78);
  const earL = new THREE.Mesh(earGeo, skinMat);
  earL.userData.thinOutline = true;
  earL.position.set(-headW * 0.48, 0.27, -0.02);
  const earR = new THREE.Mesh(earGeo, skinMat);
  earR.userData.thinOutline = true;
  earR.position.set(headW * 0.48, 0.27, -0.02);
  headPivot.add(earL, earR);

  // Transparent curved chibi face decal hugging the smooth rounded front face (ZERO rectangular seam!)
  const faceSlot = getFaceTextureSlot(eng, faceSlotIdx);
  const rawExpr = String(actor.expression || "normal").toLowerCase();
  const allowedExprs = new Set<BlockyExpression>([
    "normal", "bicara", "kaget", "marah", "sedih", "senang", "curiga", "tidur",
    "panik", "malu", "bangga", "bingung", "mengantuk", "sinis", "jijik", "terharu",
  ]);
  const validExpr: BlockyExpression = allowedExprs.has(rawExpr as BlockyExpression)
    ? (rawExpr as BlockyExpression)
    : "normal";

  drawBlockyFaceToCanvas(faceSlot, skinHex, validExpr, mouthOpen, blinkAmt, gazeX, {
    role: roleLower,
    isFemale,
    hasMustache: isDad,
  });

  const faceDecalMat = new THREE.MeshBasicMaterial({
    map: faceSlot.tex,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  faceDecalMat.userData.disposePerFrame = true;
  const faceDecal = new THREE.Mesh(getCurvedFaceGeometry(eng, 0.62, 0.56, 0.055, 0.02), faceDecalMat);
  faceDecal.userData.skipOutline = true;
  faceDecal.userData.cachedGeo = true;
  faceDecal.position.set(0, 0.30, headD * 0.5 + 0.014);
  headPivot.add(faceDecal);

  // Thin circular wire-rim round glasses for Bapak / Om roles (matches cute chibi aesthetic!)
  if (isDad) {
    const rimMat = getMaterial(eng, "#2A1B14", 0.5, 0.2);
    const ringKey = "ring:dad_glasses";
    let ringGeo = eng.geoCache.get(ringKey);
    if (!ringGeo) {
      ringGeo = new THREE.TorusGeometry(0.115, 0.014, 8, 20);
      eng.geoCache.set(ringKey, ringGeo);
    }
    const ringL = new THREE.Mesh(ringGeo, rimMat);
    ringL.userData.skipOutline = true;
    ringL.position.set(-0.125, 0.33, headD * 0.5 + 0.026);
    const ringR = new THREE.Mesh(ringGeo, rimMat);
    ringR.userData.skipOutline = true;
    ringR.position.set(0.125, 0.33, headD * 0.5 + 0.026);
    const bridge = new THREE.Mesh(getBoxGeometry(eng, 0.04, 0.018, 0.018), rimMat);
    bridge.userData.skipOutline = true;
    bridge.position.set(0, 0.335, headD * 0.5 + 0.026);
    const templeL = new THREE.Mesh(getBoxGeometry(eng, 0.016, 0.016, 0.34), rimMat);
    templeL.userData.skipOutline = true;
    templeL.position.set(-0.245, 0.33, headD * 0.26);
    const templeR = new THREE.Mesh(getBoxGeometry(eng, 0.016, 0.016, 0.34), rimMat);
    templeR.userData.skipOutline = true;
    templeR.position.set(0.245, 0.33, headD * 0.26);
    headPivot.add(ringL, ringR, bridge, templeL, templeR);
  }

  // Hair / Headgear mounted on head center
  const headgearMount = new THREE.Group();
  headgearMount.position.y = 0.34;
  headPivot.add(headgearMount);
  if (actor.helmet) {
    const helmHex =
      typeof actor.helmet === "string" && actor.helmet.startsWith("#")
        ? actor.helmet
        : actor.vehicle === "ojol"
          ? "#16A34A"
          : "#DC2626";
    addBlockyHelmet(eng, headPivot, helmHex);
  } else if (isRaka) {
    addRakaExactHair(eng, headgearMount, hairHex);
  } else {
    addBlockyHeadgear(eng, headgearMount, archetype, hairHex, shirtHex);
  }

  // Seamless rounded chunky chibi arms with soft rounded mitt hands (NO fingers, NO watch, NO boxy cuff!)
  const makeArm = (xOffset: number, side: -1 | 1, attachMount: boolean) => {
    const pivot = new THREE.Group();
    pivot.position.set(xOffset, 0.51, 0);

    const isShortSleeve = !isRakaOutfit && (archetype === "cowok_biasa" || archetype === "cowok_modis" || isUniform);
    const sleeveW = isRakaOutfit ? 0.265 : 0.24;
    const sleeve = new THREE.Mesh(
      getRoundedPillowGeometry(eng, sleeveW, isShortSleeve ? 0.28 : 0.44, sleeveW, isRakaOutfit ? 0.58 : 0.72),
      sleeveMat
    );
    sleeve.position.y = isShortSleeve ? -0.10 : -0.18;
    sleeve.castShadow = true;
    pivot.add(sleeve);

    if (isRakaOutfit) {
      // Iconic round-hex swirl emblems on both upper & lower outer hoodie sleeve (matching sheet!)
      const emblemGeo = getCurvedFaceGeometry(eng, 0.115, 0.115, 0.012, 0.008);
      const emblemMat = getRakaDecalMaterial(eng, "sleeve_emblem");
      const upperEmblem = new THREE.Mesh(emblemGeo, emblemMat);
      upperEmblem.userData.skipOutline = true;
      upperEmblem.userData.cachedGeo = true;
      upperEmblem.position.set(side * (sleeveW * 0.5 + 0.010), -0.095, 0.01);
      upperEmblem.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;

      const lowerEmblem = new THREE.Mesh(emblemGeo, emblemMat);
      lowerEmblem.userData.skipOutline = true;
      lowerEmblem.userData.cachedGeo = true;
      lowerEmblem.position.set(side * (sleeveW * 0.5 + 0.010), -0.275, 0.01);
      lowerEmblem.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
      pivot.add(upperEmblem, lowerEmblem);
    }

    if (isShortSleeve) {
      const forearm = new THREE.Mesh(
        getRoundedPillowGeometry(eng, 0.21, 0.26, 0.21, 0.74),
        skinMat
      );
      forearm.position.y = -0.28;
      forearm.castShadow = true;
      pivot.add(forearm);
    }

    // Soft rounded plump mitt hand fused smoothly at arm tip
    const hand = new THREE.Mesh(
      getRoundedPillowGeometry(eng, 0.22, 0.21, 0.21, 0.78),
      skinMat
    );
    hand.position.y = -0.44;
    hand.castShadow = true;
    pivot.add(hand);

    const mount = new THREE.Group();
    if (attachMount) {
      mount.position.set(0, -0.42, 0.09);
      pivot.add(mount);
    }

    return { pivot, mount };
  };

  const armX = torsoW * 0.5 + 0.04;
  const leftArm = makeArm(-armX, -1, false);
  const rightArm = makeArm(armX, 1, true);
  torso.add(leftArm.pivot, rightArm.pivot);

  const propId: BlockyPropId =
    actor.action === "naik_sepeda" || actor.action === "naik_motor"
      ? "none"
      : ((actor.prop as BlockyPropId) || "none");
  const propMesh = buildPropMesh(eng, propId);
  if (propMesh) {
    rightArm.mount.add(propMesh);
  }

  // Uniform normal-extruded warm dark-brown comic ink contour around every rounded mesh!
  attachInkOutlines(eng, root, false);

  return {
    root,
    hips,
    torso,
    headPivot,
    leftArmPivot: leftArm.pivot,
    rightArmPivot: rightArm.pivot,
    leftLegPivot,
    rightLegPivot,
    rightHandMount: rightArm.mount,
  };
}

function poseBlockyActor(
  rig: ActorRig,
  rawAction: string,
  t: number,
  dur: number,
  seed: number
) {
  const action = rawAction.toLowerCase().trim();
  const phase = t + seed * 1.7;
  const p = Math.min(1, Math.max(0, t / Math.max(1, dur)));
  const baseY = 0.50;

  // Reset full rig to cute friendly A-pose rest stance.
  // NOTE (Three.js XYZ Euler on hanging limb (0, -L, 0)):
  //   x'' = +L * sin(rz)  => leftArm (-X side): rz < 0 swings OUTWARD, rz > 0 swings INWARD
  //                          rightArm (+X side): rz > 0 swings OUTWARD, rz < 0 swings INWARD
  //   z'' = -L * cos(rz) * sin(rx) => rx < 0 swings FORWARD (toward camera), rx > 0 swings BACK
  rig.hips.position.set(0, baseY, 0);
  rig.hips.rotation.set(0, 0, 0);
  rig.torso.rotation.set(0, 0, 0);
  rig.headPivot.rotation.set(0, 0, 0);
  rig.leftArmPivot.rotation.set(0, 0, -0.22);
  rig.rightArmPivot.rotation.set(0, 0, 0.22);
  rig.leftLegPivot.rotation.set(0, 0, 0);
  rig.rightLegPivot.rotation.set(0, 0, 0);

  if (action === "berjalan" || action === "jalan" || action === "walk" || action === "melangkah") {
    const stride = Math.sin(phase * 6.8);
    rig.leftLegPivot.rotation.x = stride * 0.62;
    rig.rightLegPivot.rotation.x = -stride * 0.62;
    rig.leftArmPivot.rotation.set(-stride * 0.58, 0, -0.2);
    rig.rightArmPivot.rotation.set(stride * 0.58, 0, 0.2);
    rig.hips.position.y = baseY + Math.abs(stride) * 0.065;
    rig.torso.rotation.x = 0.07;
    rig.torso.rotation.y = -stride * 0.08;
    rig.headPivot.rotation.y = Math.sin(phase * 2.2) * 0.09;
  } else if (action === "berjalan_lesu") {
    const stride = Math.sin(phase * 4.2);
    rig.leftLegPivot.rotation.x = stride * 0.36;
    rig.rightLegPivot.rotation.x = -stride * 0.36;
    rig.leftArmPivot.rotation.set(-0.14 - stride * 0.2, 0, -0.14);
    rig.rightArmPivot.rotation.set(-0.14 + stride * 0.2, 0, 0.14);
    rig.hips.position.y = baseY - 0.04 + Math.abs(stride) * 0.025;
    rig.torso.rotation.x = 0.22;
    rig.headPivot.rotation.x = 0.28;
    rig.headPivot.rotation.z = Math.sin(phase * 2.1) * 0.05;
  } else if (action === "berjalan_percaya_diri") {
    const stride = Math.sin(phase * 7.2);
    rig.leftLegPivot.rotation.x = stride * 0.68;
    rig.rightLegPivot.rotation.x = -stride * 0.68;
    rig.leftArmPivot.rotation.set(-stride * 0.66, 0, -0.32);
    rig.rightArmPivot.rotation.set(stride * 0.66, 0, 0.32);
    rig.hips.position.y = baseY + Math.abs(stride) * 0.08;
    rig.torso.rotation.x = -0.06;
    rig.torso.rotation.y = -stride * 0.12;
    rig.headPivot.rotation.x = -0.08;
  } else if (action === "berlari" || action === "lari" || action === "run" || action === "kabur") {
    const stride = Math.sin(phase * 12.2);
    rig.leftLegPivot.rotation.x = stride * 0.96;
    rig.rightLegPivot.rotation.x = -stride * 0.96;
    rig.leftArmPivot.rotation.set(-stride * 0.95, 0, -0.26);
    rig.rightArmPivot.rotation.set(stride * 0.95, 0, 0.26);
    rig.hips.position.y = baseY + Math.abs(stride) * 0.16;
    rig.torso.rotation.x = 0.28;
    rig.headPivot.rotation.x = -0.18;
  } else if (action === "mengendap" || action === "mengendap_endap" || action === "sneak") {
    const step = Math.sin(phase * 5.8);
    rig.hips.position.y = baseY - 0.1 + Math.abs(step) * 0.035;
    rig.torso.rotation.x = 0.26;
    rig.headPivot.rotation.x = -0.12;
    rig.headPivot.rotation.y = Math.sin(phase * 2.8) * 0.2;
    rig.leftLegPivot.rotation.x = step * 0.48 - 0.22;
    rig.rightLegPivot.rotation.x = -step * 0.48 - 0.22;
    rig.leftArmPivot.rotation.set(-0.92 + step * 0.15, 0, -0.34);
    rig.rightArmPivot.rotation.set(-0.92 - step * 0.15, 0, 0.34);
  } else if (action === "memanjat") {
    const climb = Math.sin(phase * 7.5);
    rig.hips.position.y = baseY + 0.08 + Math.abs(climb) * 0.06;
    rig.torso.rotation.x = 0.18;
    rig.headPivot.rotation.x = -0.26;
    rig.leftArmPivot.rotation.set(-2.15 + climb * 0.65, 0, -0.25);
    rig.rightArmPivot.rotation.set(-2.15 - climb * 0.65, 0, 0.25);
    rig.leftLegPivot.rotation.x = -0.55 - climb * 0.45;
    rig.rightLegPivot.rotation.x = -0.55 + climb * 0.45;
  } else if (action === "naik_sepeda") {
    // Seated flush ON the vintage ontel saddle, hands gripping wide handlebars, legs pumping pedals!
    const pedal = Math.sin(phase * 8.5);
    const bounce = Math.abs(Math.sin(phase * 8.5)) * 0.018;
    rig.hips.position.y = 0.96 + bounce;
    rig.torso.rotation.x = 0.32;
    rig.torso.rotation.z = Math.sin(phase * 8.5) * 0.03;
    rig.headPivot.rotation.x = -0.24;
    rig.leftArmPivot.rotation.set(-0.95 + pedal * 0.04, 0, 0.16);
    rig.rightArmPivot.rotation.set(-0.95 - pedal * 0.04, 0, -0.16);
    rig.leftLegPivot.rotation.set(-0.46 + pedal * 0.34, 0, -0.10);
    rig.rightLegPivot.rotation.set(-0.46 - pedal * 0.34, 0, 0.10);
  } else if (action === "naik_motor") {
    // Seated comfortably ON the matic scooter seat, hands gripping handlebars, feet resting on footboard
    const idleVib = Math.sin(phase * 18) * 0.008;
    rig.hips.position.y = 0.94 + idleVib;
    rig.torso.rotation.x = 0.22;
    rig.headPivot.rotation.x = -0.16;
    rig.leftArmPivot.rotation.set(-1.06, 0, 0.14);
    rig.rightArmPivot.rotation.set(-1.06, 0, -0.14);
    rig.leftLegPivot.rotation.set(-0.58, 0, -0.14);
    rig.rightLegPivot.rotation.set(-0.58, 0, 0.14);
  } else if (action === "kaget" || action === "syok" || action === "shocked" || action === "startle" || action === "panik") {
    const burst = Math.exp(-Math.max(0, t - 0.12) * 2.2);
    const jump = Math.abs(Math.sin(phase * 5.2)) * 0.22;
    rig.hips.position.y = baseY + jump;
    rig.torso.rotation.x = -0.18;
    rig.headPivot.rotation.x = -0.14;
    rig.headPivot.rotation.z = Math.sin(phase * 22) * 0.07 * (0.4 + burst * 0.6);
    rig.leftArmPivot.rotation.set(-2.18, 0, -0.58);
    rig.rightArmPivot.rotation.set(-2.18, 0, 0.58);
    rig.leftLegPivot.rotation.z = -0.18;
    rig.rightLegPivot.rotation.z = 0.18;
  } else if (action === "berteriak") {
    const shake = Math.sin(phase * 20) * 0.04;
    rig.hips.position.y = baseY + Math.abs(Math.sin(phase * 7)) * 0.05;
    rig.torso.rotation.x = -0.12;
    rig.headPivot.rotation.x = -0.24;
    rig.headPivot.rotation.z = shake;
    rig.leftArmPivot.rotation.set(-1.95, 0, 0.26);
    rig.rightArmPivot.rotation.set(-1.95, 0, -0.26);
  } else if (action === "takut" || action === "gemetar" || action === "scared" || action === "tremble" || action === "gugup") {
    const shiver = Math.sin(phase * 32) * 0.045;
    rig.hips.position.y = baseY - 0.05;
    rig.hips.rotation.z = shiver;
    rig.torso.rotation.x = 0.14;
    rig.headPivot.rotation.z = shiver * 1.4;
    rig.headPivot.rotation.x = 0.12;
    rig.leftArmPivot.rotation.set(-1.28, 0, 0.36);
    rig.rightArmPivot.rotation.set(-1.28, 0, -0.36);
    rig.leftLegPivot.rotation.x = -0.14;
    rig.rightLegPivot.rotation.x = -0.14;
  } else if (action === "marah" || action === "mengomel" || action === "angry" || action === "teriak") {
    const jab = Math.sin(phase * 11) * 0.24;
    rig.torso.rotation.x = 0.16;
    rig.torso.rotation.z = Math.sin(phase * 15) * 0.05;
    rig.headPivot.rotation.y = Math.sin(phase * 10) * 0.12;
    rig.rightArmPivot.rotation.set(-1.45 + jab, 0, 0.24);
    rig.leftArmPivot.rotation.set(-0.35, 0, -0.62);
    rig.hips.position.y = baseY + Math.abs(Math.sin(phase * 8)) * 0.045;
  } else if (
    action === "sedih" ||
    action === "lemas" ||
    action === "lesu" ||
    action === "sad" ||
    action === "cry" ||
    action === "nangis" ||
    action === "slump" ||
    action === "menghela_napas" ||
    action === "kelelahan"
  ) {
    const isCry = action === "cry" || action === "nangis";
    const sigh = Math.sin(phase * (isCry ? 9 : 2.6));
    rig.hips.position.y = baseY - (action === "kelelahan" ? 0.1 : 0.05) + sigh * 0.025;
    rig.torso.rotation.x = action === "kelelahan" ? 0.34 : 0.22;
    rig.headPivot.rotation.x = 0.3 + Math.abs(sigh) * 0.08;
    rig.headPivot.rotation.z = Math.sin(phase * 1.8) * 0.06;
    if (isCry) {
      rig.leftArmPivot.rotation.set(-1.82, 0, 0.34);
      rig.rightArmPivot.rotation.set(-1.82, 0, -0.34);
    } else if (action === "kelelahan") {
      rig.leftArmPivot.rotation.set(-0.45, 0, -0.22);
      rig.rightArmPivot.rotation.set(-0.45, 0, 0.22);
    } else {
      rig.leftArmPivot.rotation.set(0.18, 0, -0.14);
      rig.rightArmPivot.rotation.set(0.18, 0, 0.14);
    }
  } else if (
    action === "tertawa" ||
    action === "girang" ||
    action === "laugh" ||
    action === "cheer" ||
    action === "bersorak" ||
    action === "lompat" ||
    action === "jump" ||
    action === "hop" ||
    action === "melompat_girang" ||
    action === "kepalkan_tangan"
  ) {
    const isJump = action === "lompat" || action === "jump" || action === "hop" || action === "melompat_girang";
    const bounce = Math.abs(Math.sin(phase * (isJump ? 7.8 : 9.2))) * (isJump ? 0.3 : 0.14);
    rig.hips.position.y = baseY + bounce;
    rig.torso.rotation.x = action === "tertawa" ? -0.16 : -0.08;
    rig.headPivot.rotation.x = -0.18 + Math.sin(phase * 13) * 0.08;
    if (action === "kepalkan_tangan") {
      rig.rightArmPivot.rotation.set(-2.55 + Math.sin(phase * 9) * 0.18, 0, 0.32);
      rig.leftArmPivot.rotation.set(-0.22, 0, -0.58);
    } else {
      rig.leftArmPivot.rotation.set(-2.35 + Math.sin(phase * 10) * 0.24, 0, -0.48);
      rig.rightArmPivot.rotation.set(-2.35 - Math.sin(phase * 10) * 0.24, 0, 0.48);
    }
    if (isJump) {
      rig.leftLegPivot.rotation.x = -0.32;
      rig.rightLegPivot.rotation.x = 0.28;
    }
  } else if (action === "merentangkan_tangan") {
    rig.hips.position.y = baseY + Math.sin(phase * 3) * 0.03;
    rig.torso.rotation.x = -0.06;
    rig.headPivot.rotation.x = -0.08;
    rig.leftArmPivot.rotation.set(-0.25, 0, -1.42);
    rig.rightArmPivot.rotation.set(-0.25, 0, 1.42);
  } else if (action === "berpikir" || action === "bingung" || action === "think" || action === "curious") {
    rig.headPivot.rotation.z = 0.18 + Math.sin(phase * 2.2) * 0.04;
    rig.headPivot.rotation.y = Math.sin(phase * 1.8) * 0.12;
    rig.rightArmPivot.rotation.set(-1.62, 0, -0.28);
    rig.leftArmPivot.rotation.set(-0.68, 0, 0.24);
  } else if (action === "menggaruk_kepala" || action === "garuk_kepala") {
    rig.headPivot.rotation.z = 0.16;
    rig.headPivot.rotation.x = 0.08;
    rig.rightArmPivot.rotation.set(-2.4 + Math.sin(phase * 13) * 0.14, 0, -0.36);
    rig.leftArmPivot.rotation.set(-0.18, 0, -0.28);
  } else if (action === "memegang_kepala") {
    rig.headPivot.rotation.x = 0.18;
    rig.headPivot.rotation.z = Math.sin(phase * 6) * 0.06;
    rig.leftArmPivot.rotation.set(-2.22, 0, 0.28);
    rig.rightArmPivot.rotation.set(-2.22, 0, -0.28);
  } else if (action === "menepuk_dahi" || action === "facepalm") {
    rig.headPivot.rotation.x = 0.22;
    rig.rightArmPivot.rotation.set(-2.02, 0, -0.32);
    rig.leftArmPivot.rotation.set(-0.16, 0, -0.26);
  } else if (action === "tutup_muka" || action === "menutup_muka") {
    rig.headPivot.rotation.x = 0.18;
    rig.leftArmPivot.rotation.set(-1.92, 0, 0.34);
    rig.rightArmPivot.rotation.set(-1.92, 0, -0.34);
  } else if (action === "mengusap_keringat") {
    rig.torso.rotation.x = 0.08;
    rig.headPivot.rotation.x = 0.12;
    rig.rightArmPivot.rotation.set(-2.05, 0, -0.24 + Math.sin(phase * 8) * 0.28);
    rig.leftArmPivot.rotation.set(0.05, 0, -0.28);
  } else if (action === "kepanasan") {
    rig.headPivot.rotation.x = -0.08;
    rig.torso.rotation.z = Math.sin(phase * 6) * 0.04;
    rig.rightArmPivot.rotation.set(-1.55, 0, 0.36 + Math.sin(phase * 15) * 0.28);
    rig.leftArmPivot.rotation.set(-1.25, 0, -0.45);
  } else if (action === "menguap") {
    rig.torso.rotation.x = -0.08;
    rig.headPivot.rotation.x = -0.22 + Math.sin(phase * 2.5) * 0.08;
    rig.rightArmPivot.rotation.set(-1.72, 0, -0.32);
    rig.leftArmPivot.rotation.set(-2.28, 0, -0.38);
  } else if (action === "peregangan") {
    const stretch = Math.sin(phase * 2.6);
    rig.hips.position.y = baseY + Math.max(0, stretch) * 0.04;
    rig.torso.rotation.z = stretch * 0.16;
    rig.torso.rotation.x = -0.08;
    rig.leftArmPivot.rotation.set(-2.65, 0, -0.22);
    rig.rightArmPivot.rotation.set(-2.65, 0, 0.22);
  } else if (
    action === "nunjuk" ||
    action === "menunjuk" ||
    action === "menunjuk_penonton" ||
    action === "point" ||
    action === "reach"
  ) {
    rig.torso.rotation.y = action === "menunjuk_penonton" ? 0 : -0.2;
    rig.rightArmPivot.rotation.set(-1.54 + Math.sin(phase * 5.2) * 0.08, 0, action === "menunjuk_penonton" ? -0.1 : 0.18);
    rig.leftArmPivot.rotation.set(0.08, 0, -0.3);
  } else if (action === "menunjuk_papan" || action === "telunjuk_ke_atas" || action === "meraih_ke_atas" || action === "menangkap_atas") {
    rig.headPivot.rotation.x = -0.22;
    if (action === "menangkap_atas") {
      rig.leftArmPivot.rotation.set(-2.45 + Math.sin(phase * 6) * 0.15, 0, -0.28);
      rig.rightArmPivot.rotation.set(-2.45 + Math.sin(phase * 6) * 0.15, 0, 0.28);
    } else {
      rig.torso.rotation.y = -0.14;
      rig.rightArmPivot.rotation.set(-2.42 + Math.sin(phase * 4.5) * 0.08, 0, 0.34);
      rig.leftArmPivot.rotation.set(0.05, 0, -0.26);
    }
  } else if (action === "menunjuk_bawah") {
    rig.torso.rotation.x = 0.18;
    rig.headPivot.rotation.x = 0.26;
    rig.rightArmPivot.rotation.set(-0.62 + Math.sin(phase * 5) * 0.08, 0, 0.14);
    rig.leftArmPivot.rotation.set(0, 0, -0.28);
  } else if (
    action === "pegang" ||
    action === "memegang" ||
    action === "membawa_kardus" ||
    action === "hold" ||
    action === "pick" ||
    action === "give" ||
    action === "put" ||
    action === "swap" ||
    action === "menyerahkan" ||
    action === "menyerahkan_kado" ||
    action === "terima" ||
    action === "kasih" ||
    action === "mengulurkan_tangan" ||
    action === "tangan_ke_depan" ||
    action === "menadahkan_dua_tangan"
  ) {
    const isCarryWalk = action === "membawa_kardus";
    const push = action === "give" || action === "menyerahkan" || action === "menyerahkan_kado" || action === "kasih" || action === "mengulurkan_tangan"
      ? 0.28 + Math.sin(phase * 3.2) * 0.14
      : 0;
    if (isCarryWalk) {
      const stride = Math.sin(phase * 6);
      rig.leftLegPivot.rotation.x = stride * 0.5;
      rig.rightLegPivot.rotation.x = -stride * 0.5;
      rig.hips.position.y = baseY + Math.abs(stride) * 0.05;
    }
    rig.torso.rotation.x = 0.06 + push * 0.2;
    rig.rightArmPivot.rotation.set(-1.18 - push * 0.32, 0, -0.2);
    rig.leftArmPivot.rotation.set(-1.18 - push * 0.32, 0, 0.2);
  } else if (action === "main_hp" || action === "type" || action === "mengetik" || action === "membaca_buku" || action === "mencatat_papan" || action === "menghitung_uang" || action === "menghitung_jari") {
    rig.headPivot.rotation.x = 0.28 + Math.sin(phase * 3) * 0.04;
    const wiggle = action === "type" || action === "mengetik" || action === "menghitung_uang" || action === "menghitung_jari" || action === "mencatat_papan"
      ? Math.sin(phase * 14) * 0.09
      : 0;
    rig.rightArmPivot.rotation.set(-1.18 + wiggle, 0, -0.28);
    rig.leftArmPivot.rotation.set(-1.12 - wiggle, 0, 0.24);
  } else if (action === "menelepon") {
    rig.headPivot.rotation.z = -0.14;
    rig.headPivot.rotation.y = Math.sin(phase * 2.5) * 0.1;
    rig.rightArmPivot.rotation.set(-1.95, 0, -0.28);
    rig.leftArmPivot.rotation.set(-0.2, 0, -0.28);
  } else if (action === "swafoto") {
    rig.torso.rotation.y = -0.18;
    rig.headPivot.rotation.z = 0.12;
    rig.rightArmPivot.rotation.set(-1.82, 0, 0.36);
    rig.leftArmPivot.rotation.set(-1.25, 0, -0.45);
  } else if (action === "memotret") {
    rig.torso.rotation.x = 0.05;
    rig.headPivot.rotation.x = 0.08;
    rig.rightArmPivot.rotation.set(-1.55, 0, -0.32);
    rig.leftArmPivot.rotation.set(-1.52, 0, 0.32);
  } else if (action === "melihat_jam") {
    rig.headPivot.rotation.x = 0.26;
    rig.headPivot.rotation.y = -0.18;
    rig.leftArmPivot.rotation.set(-1.28, 0, 0.42);
    rig.rightArmPivot.rotation.set(-0.1, 0, 0.24);
  } else if (action === "makan" || action === "eat" || action === "minum" || action === "minum_gelas") {
    const sip = Math.sin(phase * 5.2) * 0.22;
    rig.headPivot.rotation.x = -0.12 + sip * 0.45;
    rig.rightArmPivot.rotation.set(-1.72 + sip, 0, -0.26);
    rig.leftArmPivot.rotation.set(-0.4, 0, -0.2);
  } else if (action === "bernyanyi_mic") {
    rig.hips.position.y = baseY + Math.abs(Math.sin(phase * 6)) * 0.05;
    rig.torso.rotation.z = Math.sin(phase * 3) * 0.09;
    rig.headPivot.rotation.x = -0.14;
    rig.rightArmPivot.rotation.set(-1.62 + Math.sin(phase * 6) * 0.1, 0, -0.26);
    rig.leftArmPivot.rotation.set(-0.95, 0, -0.68);
  } else if (action === "main_gitar") {
    rig.torso.rotation.y = -0.18;
    rig.torso.rotation.z = Math.sin(phase * 5) * 0.06;
    rig.leftArmPivot.rotation.set(-1.15, 0, -0.25);
    rig.rightArmPivot.rotation.set(-0.92 + Math.sin(phase * 14) * 0.22, 0, -0.34);
  } else if (action === "mengetuk" || action === "knock" || action === "memukul_palu") {
    const knock = Math.sin(phase * 12) * 0.48;
    rig.torso.rotation.x = 0.1;
    rig.rightArmPivot.rotation.set(-1.58 + knock, 0, 0.1);
    rig.leftArmPivot.rotation.set(-0.3, 0, -0.28);
  } else if (action === "menggali_sekop" || action === "menyapu") {
    const sweep = Math.sin(phase * 6.5) * 0.36;
    rig.torso.rotation.x = 0.2;
    rig.torso.rotation.y = sweep * 0.6;
    rig.leftArmPivot.rotation.set(-0.98 + sweep * 0.4, 0, 0.22);
    rig.rightArmPivot.rotation.set(-0.78 - sweep * 0.4, 0, -0.22);
  } else if (action === "angkat_barbel") {
    const lift = (Math.sin(phase * 3.5) + 1) * 0.5;
    rig.hips.position.y = baseY - (1 - lift) * 0.08;
    rig.leftArmPivot.rotation.set(-1.3 - lift * 1.45, 0, -0.58);
    rig.rightArmPivot.rotation.set(-1.3 - lift * 1.45, 0, 0.58);
  } else if (action === "angkat_dumbbell" || action === "pamer_otot" || action === "tinju_tarik_bawah") {
    const curl = Math.sin(phase * 5.2);
    rig.torso.rotation.x = -0.05;
    rig.leftArmPivot.rotation.set(-1.45 - curl * 0.45, 0, -0.78);
    rig.rightArmPivot.rotation.set(-1.45 + (action === "angkat_dumbbell" ? curl : -curl) * 0.45, 0, 0.78);
  } else if (action === "meninju_bergantian") {
    const punch = Math.sin(phase * 12);
    rig.torso.rotation.y = -punch * 0.26;
    rig.leftArmPivot.rotation.set(-1.45 - Math.max(0, punch) * 0.35, 0, 0.14);
    rig.rightArmPivot.rotation.set(-1.45 - Math.max(0, -punch) * 0.35, 0, -0.14);
  } else if (action === "menendang_depan") {
    const kick = (Math.sin(phase * 5.5) + 1) * 0.5;
    rig.torso.rotation.x = -0.14 * kick;
    rig.rightLegPivot.rotation.x = -1.25 * kick - 0.15;
    rig.leftLegPivot.rotation.x = 0.14 * kick;
    rig.leftArmPivot.rotation.set(-0.5, 0, -0.58);
    rig.rightArmPivot.rotation.set(0.35, 0, 0.58);
  } else if (action === "memancing") {
    rig.torso.rotation.x = -0.05;
    rig.rightArmPivot.rotation.set(-1.25 + Math.sin(phase * 2.5) * 0.15, 0, 0.08);
    rig.leftArmPivot.rotation.set(-0.98, 0, 0.28);
  } else if (action === "memasak_panci" || action === "menyiram_tanaman" || action === "menyorot_senter" || action === "memakai_kaca_pembesar" || action === "membawa_payung" || action === "mengecat_roller") {
    const sway = Math.sin(phase * 5.2) * 0.18;
    rig.torso.rotation.x = action === "memakai_kaca_pembesar" || action === "menyiram_tanaman" ? 0.18 : 0.06;
    if (action === "membawa_payung") {
      rig.rightArmPivot.rotation.set(-1.95, 0, 0.36);
    } else if (action === "mengecat_roller") {
      rig.rightArmPivot.rotation.set(-1.55 + sway * 2.2, 0, 0.12);
    } else if (action === "memasak_panci") {
      rig.rightArmPivot.rotation.set(-1.18 + sway, 0, -0.22);
      rig.leftArmPivot.rotation.set(-1.08, 0, 0.22);
    } else {
      rig.rightArmPivot.rotation.set(-1.38 + sway, 0, -0.14);
    }
  } else if (action === "berkacak_pinggang" || action === "tangan_di_pinggang" || action === "hands_on_hips" || action === "flex" || action === "bangga") {
    rig.torso.rotation.x = -0.08;
    rig.headPivot.rotation.x = -0.08;
    rig.hips.position.y = baseY + Math.sin(phase * 2.8) * 0.025;
    rig.leftArmPivot.rotation.set(-0.18, 0, -0.68);
    rig.rightArmPivot.rotation.set(-0.18, 0, 0.68);
  } else if (action === "melipat_tangan" || action === "memeluk_diri") {
    rig.torso.rotation.x = action === "memeluk_diri" ? 0.1 : -0.04;
    rig.leftArmPivot.rotation.set(-1.08, 0, 0.56);
    rig.rightArmPivot.rotation.set(-1.08, 0, -0.56);
  } else if (action === "tangan_belakang_punggung") {
    rig.torso.rotation.x = -0.04;
    rig.leftArmPivot.rotation.set(0.68, 0, 0.26);
    rig.rightArmPivot.rotation.set(0.68, 0, -0.26);
  } else if (action === "tangan_di_saku") {
    rig.leftArmPivot.rotation.set(-0.15, 0, 0.12);
    rig.rightArmPivot.rotation.set(-0.15, 0, -0.12);
    rig.headPivot.rotation.z = 0.08;
  } else if (action === "tangan_di_dada") {
    rig.headPivot.rotation.x = 0.08;
    rig.rightArmPivot.rotation.set(-1.18, 0, -0.44);
    rig.leftArmPivot.rotation.set(0.05, 0, -0.22);
  } else if (action === "tangan_hati") {
    rig.leftArmPivot.rotation.set(-1.82, 0, 0.44);
    rig.rightArmPivot.rotation.set(-1.82, 0, -0.44);
    rig.headPivot.rotation.z = 0.08;
  } else if (action === "tangan_di_telinga") {
    rig.headPivot.rotation.z = -0.12;
    rig.rightArmPivot.rotation.set(-1.82, 0, 0.26);
  } else if (action === "tangan_di_atas_mata") {
    rig.headPivot.rotation.x = -0.1;
    rig.headPivot.rotation.y = Math.sin(phase * 2.2) * 0.28;
    rig.rightArmPivot.rotation.set(-2.02, 0, -0.32);
    rig.leftArmPivot.rotation.set(-0.2, 0, -0.58);
  } else if (action === "menatap_langit") {
    rig.torso.rotation.x = -0.12;
    rig.headPivot.rotation.x = -0.42;
    rig.leftArmPivot.rotation.set(0.28, 0, -0.28);
    rig.rightArmPivot.rotation.set(0.28, 0, 0.28);
  } else if (
    action === "duduk" ||
    action === "sit" ||
    action === "duduk_berpikir" ||
    action === "duduk_sedih" ||
    action === "tertidur_duduk" ||
    action === "duduk_laptop_samping" ||
    action === "duduk_laptop_depan" ||
    action === "duduk_bersila" ||
    action === "duduk_tasyahud"
  ) {
    rig.hips.position.y = 0.24;
    rig.leftLegPivot.rotation.x = -1.48;
    rig.rightLegPivot.rotation.x = -1.48;
    if (action === "duduk_bersila") {
      rig.leftLegPivot.rotation.z = -0.38;
      rig.rightLegPivot.rotation.z = 0.38;
      rig.leftArmPivot.rotation.set(-0.58, 0, 0.14);
      rig.rightArmPivot.rotation.set(-0.58, 0, -0.14);
    } else if (action === "duduk_berpikir") {
      rig.torso.rotation.x = 0.12;
      rig.headPivot.rotation.z = 0.14;
      rig.rightArmPivot.rotation.set(-1.62, 0, -0.28);
      rig.leftArmPivot.rotation.set(-0.55, 0, 0.18);
    } else if (action === "duduk_sedih") {
      rig.torso.rotation.x = 0.28;
      rig.headPivot.rotation.x = 0.32;
      rig.leftArmPivot.rotation.set(-0.22, 0, -0.12);
      rig.rightArmPivot.rotation.set(-0.22, 0, 0.12);
    } else if (action === "tertidur_duduk") {
      rig.torso.rotation.x = 0.2;
      rig.headPivot.rotation.x = 0.38;
      rig.headPivot.rotation.z = 0.22 + Math.sin(phase * 1.4) * 0.06;
      rig.leftArmPivot.rotation.set(-0.35, 0, -0.1);
      rig.rightArmPivot.rotation.set(-0.35, 0, 0.1);
    } else if (action === "duduk_laptop_samping" || action === "duduk_laptop_depan") {
      const type = Math.sin(phase * 16) * 0.08;
      rig.torso.rotation.x = 0.1;
      rig.headPivot.rotation.x = 0.2;
      rig.leftArmPivot.rotation.set(-1.05 + type, 0, 0.2);
      rig.rightArmPivot.rotation.set(-1.05 - type, 0, -0.2);
    } else {
      rig.torso.rotation.x = 0.04;
      rig.leftArmPivot.rotation.set(-0.48, 0, -0.16);
      rig.rightArmPivot.rotation.set(-0.48, 0, 0.16);
    }
  } else if (action === "tidur_kasur" || action === "berbaring_melamun") {
    rig.hips.position.set(0, 0.36, 0.34);
    rig.hips.rotation.x = -1.48;
    if (action === "berbaring_melamun") {
      rig.leftArmPivot.rotation.set(-2.25, 0, -0.32);
      rig.rightArmPivot.rotation.set(-2.25, 0, 0.32);
    } else {
      rig.leftArmPivot.rotation.set(0, 0, -0.18);
      rig.rightArmPivot.rotation.set(0, 0, 0.18);
    }
  } else if (action === "jongkok" || action === "crouch") {
    rig.hips.position.y = 0.28;
    rig.leftLegPivot.rotation.x = -1.08;
    rig.rightLegPivot.rotation.x = -1.08;
    rig.torso.rotation.x = 0.28;
    rig.headPivot.rotation.x = -0.2;
    rig.leftArmPivot.rotation.set(-0.62, 0, -0.22);
    rig.rightArmPivot.rotation.set(-0.62, 0, 0.22);
  } else if (action === "berlutut_satu_kaki") {
    rig.hips.position.y = 0.32;
    rig.leftLegPivot.rotation.x = -1.15;
    rig.rightLegPivot.rotation.x = 0.52;
    rig.torso.rotation.x = 0.12;
    rig.leftArmPivot.rotation.set(-0.68, 0, -0.18);
    rig.rightArmPivot.rotation.set(-0.68, 0, 0.18);
  } else if (action === "berdoa") {
    rig.headPivot.rotation.x = 0.16;
    rig.leftArmPivot.rotation.set(-1.32, 0, 0.28);
    rig.rightArmPivot.rotation.set(-1.32, 0, -0.28);
  } else if (action === "takbir_sholat") {
    rig.leftArmPivot.rotation.set(-1.85, 0, -0.28);
    rig.rightArmPivot.rotation.set(-1.85, 0, 0.28);
  } else if (action === "ruku_sholat") {
    rig.hips.position.y = 0.48;
    rig.torso.rotation.x = 1.24;
    rig.headPivot.rotation.x = -0.1;
    rig.leftArmPivot.rotation.set(-0.18, 0, -0.12);
    rig.rightArmPivot.rotation.set(-0.18, 0, 0.12);
  } else if (action === "sujud_sholat") {
    rig.hips.position.y = 0.22;
    rig.leftLegPivot.rotation.x = -1.48;
    rig.rightLegPivot.rotation.x = -1.48;
    rig.torso.rotation.x = 1.28;
    rig.headPivot.rotation.x = 0.2;
    rig.leftArmPivot.rotation.set(-2.0, 0, 0.18);
    rig.rightArmPivot.rotation.set(-2.0, 0, -0.18);
  } else if (action === "melambai" || action === "wave" || action === "memanggil_tangan") {
    rig.rightArmPivot.rotation.set(-2.45, 0, 0.46 + Math.sin(phase * 10) * 0.34);
    rig.leftArmPivot.rotation.set(0.06, 0, -0.26);
    rig.headPivot.rotation.z = -0.09;
    rig.hips.position.y = baseY + Math.abs(Math.sin(phase * 4.2)) * 0.045;
  } else if (action === "jempol" || action === "acungkan_jempol" || action === "tanda_ok" || action === "tanda_damai" || action === "salute" || action === "hormat" || action === "mempersilakan") {
    rig.torso.rotation.y = action === "mempersilakan" ? -0.18 : -0.1;
    if (action === "salute" || action === "hormat") {
      rig.rightArmPivot.rotation.set(-2.12, 0, -0.28);
    } else if (action === "mempersilakan") {
      rig.rightArmPivot.rotation.set(-1.12, 0, 0.52);
    } else {
      rig.rightArmPivot.rotation.set(-1.42, 0, 0.28);
    }
    rig.headPivot.rotation.z = -0.06;
    rig.hips.position.y = baseY + Math.abs(Math.sin(phase * 3.6)) * 0.03;
  } else if (action === "tepuk_tangan" || action === "bertepuk_tangan" || action === "clap") {
    const clap = Math.sin(phase * 14) * 0.22;
    rig.rightArmPivot.rotation.set(-1.28, 0, -0.34 - clap);
    rig.leftArmPivot.rotation.set(-1.28, 0, 0.34 + clap);
    rig.hips.position.y = baseY + Math.abs(Math.sin(phase * 7)) * 0.045;
  } else if (action === "angkat_bahu" || action === "shrug") {
    rig.leftArmPivot.rotation.set(-0.48, 0, -0.78);
    rig.rightArmPivot.rotation.set(-0.48, 0, 0.78);
    rig.headPivot.rotation.z = 0.16;
  } else if (action === "joget" || action === "berjoget" || action === "merayakan" || action === "dance" || action === "menikmati_musik") {
    const bounce = Math.abs(Math.sin(phase * 8.6)) * 0.14;
    rig.hips.position.y = baseY + bounce;
    rig.torso.rotation.z = Math.sin(phase * 4.5) * 0.14;
    rig.headPivot.rotation.z = -Math.sin(phase * 4.5) * 0.16;
    rig.leftArmPivot.rotation.set(-2.1 + Math.sin(phase * 9) * 0.45, 0, -0.52);
    rig.rightArmPivot.rotation.set(-2.1 - Math.sin(phase * 9) * 0.45, 0, 0.52);
  } else if (action === "mengangguk" || action === "mengangguk_setuju" || action === "nod") {
    rig.headPivot.rotation.x = Math.sin(phase * 8.5) * 0.28;
    rig.hips.position.y = baseY + Math.sin(phase * 2.5) * 0.025;
  } else if (action === "geleng" || action === "shake_head") {
    rig.headPivot.rotation.y = Math.sin(phase * 9) * 0.34;
    rig.hips.position.y = baseY + Math.sin(phase * 2.5) * 0.02;
  } else if (action === "look_around" || action === "menoleh" || action === "celingak") {
    rig.headPivot.rotation.y = Math.sin(phase * 3.1) * 0.46;
    rig.torso.rotation.y = Math.sin(phase * 1.8) * 0.14;
  } else if (action === "shh" || action === "bisik" || action === "berbisik" || action === "telunjuk_di_mulut") {
    rig.torso.rotation.x = 0.1;
    rig.rightArmPivot.rotation.set(-1.78, 0, -0.26);
    rig.leftArmPivot.rotation.set(-0.25, 0, -0.32);
    rig.headPivot.rotation.y = Math.sin(phase * 2.5) * 0.1;
  } else if (action === "sujud_lelah" || action === "bow" || action === "membungkuk") {
    rig.hips.position.y = baseY - 0.08;
    rig.torso.rotation.x = 0.48;
    rig.headPivot.rotation.x = 0.22;
    rig.leftArmPivot.rotation.set(0.16, 0, -0.22);
    rig.rightArmPivot.rotation.set(0.16, 0, 0.22);
  } else if (action === "push" || action === "pull" || action === "mendorong" || action === "mendorong_benda" || action === "menarik" || action === "menarik_tali") {
    const isPull = action === "pull" || action === "menarik" || action === "menarik_tali";
    const effort = Math.sin(phase * 7) * 0.16;
    rig.torso.rotation.x = (isPull ? -0.24 : 0.26) + effort * 0.4;
    rig.leftLegPivot.rotation.x = isPull ? -0.38 : 0.34;
    rig.rightLegPivot.rotation.x = isPull ? 0.32 : -0.34;
    rig.leftArmPivot.rotation.set(-1.45 + effort, 0, 0.14);
    rig.rightArmPivot.rotation.set(-1.45 + effort, 0, -0.14);
  } else if (action === "throw" || action === "lempar" || action === "melempar_bola") {
    const swing = Math.sin(phase * 5.2);
    rig.torso.rotation.y = -0.3 * swing;
    rig.rightArmPivot.rotation.set(-1.65 - swing * 0.95, 0, 0.32);
    rig.leftArmPivot.rotation.set(-0.6, 0, -0.36);
  } else if (action === "bicara" || action === "menjelaskan_dua_tangan") {
    rig.torso.rotation.y = Math.sin(phase * 3.1) * 0.08;
    rig.headPivot.rotation.x = Math.sin(phase * 6.5) * 0.06;
    rig.headPivot.rotation.y = Math.sin(phase * 2.4) * 0.1;
    rig.rightArmPivot.rotation.set(-0.92 + Math.sin(phase * 6) * 0.32, 0, 0.34);
    rig.leftArmPivot.rotation.set(-0.78 + Math.cos(phase * 5) * 0.28, 0, -0.34);
  } else {
    // lively idle breathing
    rig.hips.position.y = baseY + Math.sin(phase * 2.5) * 0.022;
    rig.headPivot.rotation.y = Math.sin(phase * 1.4) * 0.08;
    rig.leftArmPivot.rotation.set(Math.sin(phase * 2.2) * 0.05, 0, -0.22);
    rig.rightArmPivot.rotation.set(-Math.sin(phase * 2.2) * 0.05, 0, 0.22);
  }
}

function buildEnvironmentSet(
  eng: EngineSingleton,
  env: BlockyEnvId,
  mood: "paper" | "dusk" | "night",
  accentColor: string,
  secondaryColor: string,
  t: number
): THREE.Group {
  const g = new THREE.Group();
  const isNight = mood === "night";
  const isDusk = mood === "dusk";

  const addDetailedHouse = (
    hx: number,
    hz: number,
    w: number,
    h: number,
    d: number,
    wallHex: string,
    roofHex: string,
    rotY: number,
    opts?: { hasAwning?: boolean; awningColor?: string; hasGate?: boolean; idx?: number }
  ) => {
    const house = new THREE.Group();
    house.position.set(hx, 0, hz);
    house.rotation.y = rotY;

    // Concrete foundation plinth grounded cleanly at y = 0
    const plinth = new THREE.Mesh(
      getBeveledBoxGeometry(eng, w + 0.16, 0.24, d + 0.16, 0.02),
      getMaterial(eng, isNight ? "#475569" : "#A8A29E", 0.88, 0.02)
    );
    plinth.position.y = 0.12;
    plinth.receiveShadow = true;

    const body = new THREE.Mesh(
      getBeveledBoxGeometry(eng, w, h, d, 0.04),
      getMaterial(eng, wallHex, 0.82, 0.02)
    );
    body.position.y = h / 2 + 0.2;
    body.castShadow = true;
    body.receiveShadow = true;

    // Pitched tiled gable roof (4-sided pyramid prism scaled wide for unmistakable Indonesian rooftop silhouette)
    const roofGeoKey = `roof:${w.toFixed(1)}:${d.toFixed(1)}`;
    let roofGeo = eng.geoCache.get(roofGeoKey);
    if (!roofGeo) {
      roofGeo = new THREE.ConeGeometry(Math.max(w, d) * 0.72, 1.35, 4);
      roofGeo.rotateY(Math.PI / 4);
      roofGeo.scale((w + 0.65) / (Math.max(w, d) * 1.01), 1, (d + 0.65) / (Math.max(w, d) * 1.01));
      eng.geoCache.set(roofGeoKey, roofGeo);
    }
    const roof = new THREE.Mesh(roofGeo, getMaterial(eng, roofHex, 0.74, 0.04));
    roof.position.y = h + 0.86;
    roof.castShadow = true;

    // Eaves fascia board
    const eave = new THREE.Mesh(
      getBeveledBoxGeometry(eng, w + 0.56, 0.16, d + 0.56, 0.02),
      getMaterial(eng, isNight ? "#334155" : "#57534E", 0.8, 0.05)
    );
    eave.position.y = h + 0.22;

    // Front wooden door with frame & knob
    const doorFrame = new THREE.Mesh(
      getBoxGeometry(eng, 0.92, 1.62, 0.08),
      getMaterial(eng, "#5C4033", 0.84, 0.04)
    );
    doorFrame.position.set(-w * 0.2, 1.0, d * 0.5 + 0.02);
    const door = new THREE.Mesh(
      getBeveledBoxGeometry(eng, 0.78, 1.5, 0.09, 0.015),
      getMaterial(eng, "#92400E", 0.72, 0.04)
    );
    door.position.set(-w * 0.2, 0.96, d * 0.5 + 0.04);
    const knob = new THREE.Mesh(
      getRoundedPillowGeometry(eng, 0.07, 0.07, 0.07, 0.8),
      getMaterial(eng, "#FACC15", 0.3, 0.8)
    );
    knob.userData.skipOutline = true;
    knob.position.set(-w * 0.2 + 0.24, 0.92, d * 0.5 + 0.11);

    // Paneled window with frame & divider slats
    const winFrame = new THREE.Mesh(
      getBoxGeometry(eng, 1.04, 0.92, 0.08),
      getMaterial(eng, "#F8FAFC", 0.72, 0.04)
    );
    winFrame.position.set(w * 0.22, h * 0.56 + 0.2, d * 0.5 + 0.02);
    const winGlass = new THREE.Mesh(
      getBoxGeometry(eng, 0.86, 0.74, 0.09),
      isNight
        ? getMaterial(eng, "#FDE047", 0.28, 0.08, "#FACC15", 1.15)
        : getMaterial(eng, "#60A5FA", 0.22, 0.18)
    );
    winGlass.position.set(w * 0.22, h * 0.56 + 0.2, d * 0.5 + 0.04);
    const winCrossH = new THREE.Mesh(
      getBoxGeometry(eng, 0.88, 0.06, 0.1),
      getMaterial(eng, "#F8FAFC", 0.7, 0.04)
    );
    winCrossH.position.set(w * 0.22, h * 0.56 + 0.2, d * 0.5 + 0.05);
    const winCrossV = new THREE.Mesh(
      getBoxGeometry(eng, 0.06, 0.76, 0.1),
      getMaterial(eng, "#F8FAFC", 0.7, 0.04)
    );
    winCrossV.position.set(w * 0.22, h * 0.56 + 0.2, d * 0.5 + 0.05);

    house.add(plinth, body, eave, roof, doorFrame, door, knob, winFrame, winGlass, winCrossH, winCrossV);

    // Optional porch awning / warung canopy
    if (opts?.hasAwning) {
      const awning = new THREE.Mesh(
        getBeveledBoxGeometry(eng, w * 0.88, 0.12, 1.05, 0.02),
        getMaterial(eng, opts.awningColor || "#EF4444", 0.74, 0.04)
      );
      awning.position.set(0, 2.02, d * 0.5 + 0.5);
      awning.rotation.x = 0.2;
      awning.castShadow = true;
      house.add(awning);
    }

    // Optional low front brick/concrete fence + potted plant
    if (opts?.hasGate !== false) {
      const fenceWall = new THREE.Mesh(
        getBeveledBoxGeometry(eng, w + 0.1, 0.88, 0.18, 0.02),
        getMaterial(eng, isNight ? "#475569" : "#E7E5E4", 0.86, 0.02)
      );
      fenceWall.position.set(0, 0.44, d * 0.5 + 1.05);
      fenceWall.castShadow = true;
      fenceWall.receiveShadow = true;
      const cap = new THREE.Mesh(
        getBoxGeometry(eng, w + 0.22, 0.1, 0.26),
        getMaterial(eng, roofHex, 0.78, 0.03)
      );
      cap.position.set(0, 0.9, d * 0.5 + 1.05);
      // Potted shrub beside fence
      const pot = new THREE.Mesh(
        getCylinderGeometry(eng, 0.24, 0.16, 0.34, 8),
        getMaterial(eng, "#B45309", 0.86, 0.02)
      );
      pot.position.set(w * 0.36, 0.17, d * 0.5 + 1.38);
      const bush = new THREE.Mesh(
        getRoundedPillowGeometry(eng, 0.54, 0.48, 0.52, 0.65),
        getMaterial(eng, (opts?.idx ?? 0) % 2 === 0 ? "#16A34A" : "#22C55E", 0.8, 0.02)
      );
      bush.position.set(w * 0.36, 0.54, d * 0.5 + 1.38);
      bush.castShadow = true;
      house.add(fenceWall, cap, pot, bush);
      if ((opts?.idx ?? 0) % 2 === 0) {
        const flower = new THREE.Mesh(
          getRoundedPillowGeometry(eng, 0.22, 0.18, 0.22, 0.75),
          getMaterial(eng, "#F43F5E", 0.65, 0.02)
        );
        flower.userData.skipOutline = true;
        flower.position.set(w * 0.36 + 0.1, 0.68, d * 0.5 + 1.48);
        house.add(flower);
      }
    }

    g.add(house);
  };

  if (env === "gang") {
    // Authentic narrow Indonesian neighborhood alley (gang sempit) with houses flanking LEFT & RIGHT!
    const grassTex = getTileFloorTexture(
      eng,
      isNight ? "#143D2E" : isDusk ? "#2F6B48" : "#4ADE80",
      isNight ? "#0E2D22" : "#22C55E",
      18,
      18,
      "tile"
    );
    const grassMat = new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.92, metalness: 0.02 });
    grassMat.userData.disposePerFrame = true;
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(48, 56), grassMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    g.add(ground);

    // Narrow asphalt/paving alley strip running straight down the scene toward the horizon
    const alleyTex = getTileFloorTexture(
      eng,
      isNight ? "#334155" : "#78716C",
      isNight ? "#1E293B" : "#57534E",
      6,
      18,
      "tile"
    );
    const alleyMat = new THREE.MeshStandardMaterial({ map: alleyTex, roughness: 0.88 });
    alleyMat.userData.disposePerFrame = true;
    const alley = new THREE.Mesh(getBoxGeometry(eng, 4.1, 0.04, 38), alleyMat);
    alley.position.set(0, 0.02, -8);
    alley.receiveShadow = true;
    g.add(alley);

    // Concrete drainage curbs flanking both sides of the narrow alley
    const curbMat = getMaterial(eng, isNight ? "#475569" : "#D6D3D1", 0.86, 0.02);
    const curbL = new THREE.Mesh(getBoxGeometry(eng, 0.42, 0.12, 38), curbMat);
    curbL.position.set(-2.22, 0.06, -8);
    const curbR = new THREE.Mesh(getBoxGeometry(eng, 0.42, 0.12, 38), curbMat);
    curbR.position.set(2.22, 0.06, -8);
    g.add(curbL, curbR);

    // Flanking rows of cozy Indonesian houses LEFT & RIGHT (4 per side for unmistakable deep gang perspective!)
    const leftPalette = [
      { wall: "#FEF3C7", roof: "#C2410C", h: 3.0, awning: true, ac: "#0284C7" },
      { wall: "#DCFCE7", roof: "#0F766E", h: 2.8, awning: false, ac: "#EF4444" },
      { wall: "#FFEDD5", roof: "#B91C1C", h: 3.2, awning: true, ac: "#16A34A" },
      { wall: "#E0F2FE", roof: "#334155", h: 2.9, awning: false, ac: "#F59E0B" },
    ];
    const rightPalette = [
      { wall: "#E0F2FE", roof: "#1D4ED8", h: 3.1, awning: true, ac: "#EF4444" },
      { wall: "#FEE2E2", roof: "#9A3412", h: 2.9, awning: false, ac: "#2563EB" },
      { wall: "#ECFCCB", roof: "#15803D", h: 3.3, awning: true, ac: "#D97706" },
      { wall: "#FEF9C3", roof: "#7C2D12", h: 2.75, awning: false, ac: "#0EA5E9" },
    ];
    leftPalette.forEach((hp, i) => {
      addDetailedHouse(-4.75, 0.6 - i * 4.9, 4.3, hp.h, 3.0, hp.wall, hp.roof, Math.PI / 2, {
        hasAwning: hp.awning,
        awningColor: hp.ac,
        hasGate: true,
        idx: i,
      });
    });
    rightPalette.forEach((hp, i) => {
      addDetailedHouse(4.75, 0.2 - i * 4.9, 4.3, hp.h, 3.0, hp.wall, hp.roof, -Math.PI / 2, {
        hasAwning: hp.awning,
        awningColor: hp.ac,
        hasGate: true,
        idx: i + 1,
      });
    });

    // Distant neighborhood horizon houses + tropical trees closing the alley end naturally
    addDetailedHouse(-1.4, -20.5, 4.6, 3.2, 3.0, "#FEF3C7", "#C2410C", 0.08, { hasAwning: true, awningColor: "#2563EB", hasGate: false, idx: 2 });
    addDetailedHouse(3.2, -21.2, 4.2, 2.9, 3.0, "#DBEAFE", "#0F766E", -0.06, { hasGate: false, idx: 3 });

    const treeSpots: [number, number][] = [[-2.7, -14.8], [2.8, -16.8], [-5.2, -19.2], [5.8, -18.5]];
    treeSpots.forEach(([tx, tz], idx) => {
      const tree = new THREE.Group();
      tree.position.set(tx, 0, tz);
      const trunk = new THREE.Mesh(getBeveledBoxGeometry(eng, 0.42, 2.1, 0.42, 0.03), getMaterial(eng, "#78350F", 0.88, 0.02));
      trunk.position.y = 1.05;
      trunk.castShadow = true;
      const crown1 = new THREE.Mesh(getRoundedPillowGeometry(eng, 2.1, 1.5, 2.1, 0.62), getMaterial(eng, idx % 2 === 0 ? "#16A34A" : "#22C55E", 0.78, 0.02));
      crown1.position.y = 2.65;
      crown1.castShadow = true;
      const crown2 = new THREE.Mesh(getRoundedPillowGeometry(eng, 1.4, 1.0, 1.4, 0.62), getMaterial(eng, "#4ADE80", 0.78, 0.02));
      crown2.position.y = 3.55;
      tree.add(trunk, crown1, crown2);
      g.add(tree);
    });

    // Overhead utility poles + sagging power cables crisscrossing the gang (iconic Indonesian detail!)
    const poleMat = getMaterial(eng, "#334155", 0.45, 0.6);
    const cableMat = getMaterial(eng, "#1F2937", 0.65, 0.3);
    [-2.1, -9.8].forEach((pz, pIdx) => {
      const side = pIdx % 2 === 0 ? -1 : 1;
      const pole = new THREE.Mesh(getCylinderGeometry(eng, 0.08, 0.1, 4.4, 8), poleMat);
      pole.position.set(side * 2.18, 2.2, pz);
      pole.castShadow = true;
      const arm = new THREE.Mesh(getBoxGeometry(eng, 0.85, 0.07, 0.07), poleMat);
      arm.position.set(side * 1.78, 4.0, pz);
      const lampBulb = new THREE.Mesh(
        getBeveledBoxGeometry(eng, 0.24, 0.14, 0.2, 0.02),
        getMaterial(eng, "#FEF08A", 0.2, 0.1, "#FACC15", isNight || isDusk ? 1.8 : 0.25)
      );
      lampBulb.position.set(side * 1.44, 3.92, pz);
      g.add(pole, arm, lampBulb);

      // Cross-alley sagging cable tube
      const wireCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-2.22, 4.2, pz),
        new THREE.Vector3(0, 3.72, pz + 0.2),
        new THREE.Vector3(2.22, 4.18, pz - 0.15),
      ]);
      const wire = new THREE.Mesh(new THREE.TubeGeometry(wireCurve, 12, 0.022, 4, false), cableMat);
      wire.userData.skipOutline = true;
      g.add(wire);
    });

    // Small Indonesian morning gang props: wooden bench on left edge + blue water gallon by porch
    const bench = new THREE.Group();
    bench.position.set(-2.08, 0.12, -4.1);
    const seat = new THREE.Mesh(getBeveledBoxGeometry(eng, 0.56, 0.09, 1.55, 0.015), getMaterial(eng, "#92400E", 0.78, 0.03));
    seat.position.y = 0.42;
    const legA = new THREE.Mesh(getBoxGeometry(eng, 0.48, 0.42, 0.12), getMaterial(eng, "#78350F", 0.82, 0.03));
    legA.position.set(0, 0.21, -0.58);
    const legB = legA.clone();
    legB.position.z = 0.58;
    bench.add(seat, legA, legB);
    g.add(bench);

    return g;
  }

  if (env === "jalan") {
    // Outdoor extended ground + sidewalk + road + trees + detailed pitched-roof houses + streetlamp
    const grassTex = getTileFloorTexture(
      eng,
      isNight ? "#143D2E" : isDusk ? "#2F6B48" : "#4ADE80",
      isNight ? "#0E2D22" : "#22C55E",
      18,
      18,
      "tile"
    );
    const grassMat = new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.9, metalness: 0.02 });
    grassMat.userData.disposePerFrame = true;
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(42, 42), grassMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    g.add(ground);

    const roadTex = getTileFloorTexture(eng, "#1E293B", "#334155", 8, 8, "road");
    const roadMat = new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.88 });
    roadMat.userData.disposePerFrame = true;
    const road = new THREE.Mesh(getBoxGeometry(eng, 28, 0.04, 4.6), roadMat);
    road.position.set(0, 0.02, 1.1);
    road.receiveShadow = true;
    g.add(road);

    // Road dashed center line
    const lineMat = getMaterial(eng, "#FACC15", 0.6, 0.05);
    for (let x = -12; x <= 12; x += 2.4) {
      const dash = new THREE.Mesh(getBoxGeometry(eng, 1.2, 0.045, 0.16), lineMat);
      dash.position.set(x, 0.025, 1.1);
      g.add(dash);
    }

    // Sidewalk curb
    const sidewalk = new THREE.Mesh(
      getBoxGeometry(eng, 28, 0.12, 3.2),
      getMaterial(eng, isNight ? "#475569" : "#CBD5E1", 0.78, 0.04)
    );
    sidewalk.position.set(0, 0.06, -2.1);
    sidewalk.receiveShadow = true;
    g.add(sidewalk);

    // Blocky Trees (3-part rounded composite each)
    const treePositions: [number, number, number][] = [
      [-5.6, 0, -4.4],
      [5.8, 0, -4.6],
      [-8.4, 0, -6.2],
      [8.6, 0, -5.8],
      [0.1, 0, -7.2],
    ];
    treePositions.forEach(([tx, ty, tz], idx) => {
      const tree = new THREE.Group();
      tree.position.set(tx, ty, tz);
      const trunk = new THREE.Mesh(
        getBeveledBoxGeometry(eng, 0.45, 1.7, 0.45, 0.03),
        getMaterial(eng, "#78350F", 0.88, 0.02)
      );
      trunk.position.y = 0.85;
      trunk.castShadow = true;
      const leaves1 = new THREE.Mesh(
        getRoundedPillowGeometry(eng, 1.8, 1.25, 1.8, 0.62),
        getMaterial(eng, idx % 2 === 0 ? "#16A34A" : "#22C55E", 0.76, 0.02)
      );
      leaves1.position.y = 2.1;
      leaves1.castShadow = true;
      const leaves2 = new THREE.Mesh(
        getRoundedPillowGeometry(eng, 1.2, 0.85, 1.2, 0.62),
        getMaterial(eng, "#4ADE80", 0.76, 0.02)
      );
      leaves2.position.y = 2.9;
      tree.add(trunk, leaves1, leaves2);
      g.add(tree);
    });

    // Detailed Indonesian houses with pitched tiled roofs, doors, awnings, fences & potted plants
    addDetailedHouse(-3.4, -7.2, 3.8, 2.75, 2.8, "#FEF3C7", "#C2410C", 0, { hasAwning: true, awningColor: "#DC2626", hasGate: true, idx: 0 });
    addDetailedHouse(3.2, -7.5, 4.1, 3.0, 2.8, "#DBEAFE", "#1D4ED8", 0, { hasAwning: true, awningColor: "#0EA5E9", hasGate: true, idx: 1 });
    addDetailedHouse(-8.4, -7.8, 3.6, 2.6, 2.6, "#DCFCE7", "#0F766E", 0, { hasGate: true, idx: 2 });
    addDetailedHouse(8.4, -7.6, 3.6, 2.85, 2.6, "#FFEDD5", "#9A3412", 0, { hasGate: true, idx: 3 });

    // Streetlamp & utility pole
    const lamp = new THREE.Group();
    lamp.position.set(2.4, 0.12, -1.6);
    const pole = new THREE.Mesh(
      getCylinderGeometry(eng, 0.07, 0.09, 3.5, 8),
      getMaterial(eng, "#334155", 0.4, 0.65)
    );
    pole.position.y = 1.75;
    const arm = new THREE.Mesh(
      getBoxGeometry(eng, 0.75, 0.08, 0.08),
      getMaterial(eng, "#334155", 0.4, 0.65)
    );
    arm.position.set(-0.32, 3.42, 0);
    const bulb = new THREE.Mesh(
      getBeveledBoxGeometry(eng, 0.26, 0.16, 0.24, 0.02),
      getMaterial(eng, "#FEF08A", 0.2, 0.1, "#FACC15", isNight || isDusk ? 1.8 : 0.3)
    );
    bulb.position.set(-0.6, 3.32, 0);
    lamp.add(pole, arm, bulb);
    g.add(lamp);

    return g;
  }

  if (env === "teras") {
    // Cozy Indonesian house front terrace (teras rumah) — ideal for COD/paket/kurir/tetangga scenes!
    const tileTex = getTileFloorTexture(
      eng,
      isNight ? "#473A32" : "#F3E5D0",
      isNight ? "#332922" : "#DFC5A4",
      10,
      10,
      "tile"
    );
    const porchFloorMat = new THREE.MeshStandardMaterial({ map: tileTex, roughness: 0.72, metalness: 0.03 });
    porchFloorMat.userData.disposePerFrame = true;
    const porchFloor = new THREE.Mesh(new THREE.PlaneGeometry(22, 22), porchFloorMat);
    porchFloor.rotation.x = -Math.PI / 2;
    porchFloor.receiveShadow = true;
    g.add(porchFloor);

    // Subtle front yard grass strip beyond the terrace edge
    const yard = new THREE.Mesh(
      getBoxGeometry(eng, 24, 0.04, 8),
      getMaterial(eng, isNight ? "#143D2E" : isDusk ? "#35734E" : "#6EE787", 0.9, 0.02)
    );
    yard.position.set(0, 0.02, -5.8);
    yard.receiveShadow = true;
    g.add(yard);

    // Warm cream/pastel stucco house front facade behind actors
    const houseWallMat = getMaterial(eng, isNight ? "#31364A" : isDusk ? "#F6DFC6" : "#FFF6E5", 0.88, 0.02);
    const backWall = new THREE.Mesh(getBoxGeometry(eng, 14.5, 8.6, 0.35), houseWallMat);
    backWall.position.set(0, 4.3, -3.15);
    backWall.receiveShadow = true;
    g.add(backWall);

    // Lower terracotta/stone wainscot trim along the bottom of the house wall
    const trimMat = getMaterial(eng, isNight ? "#4B423D" : "#D9A97E", 0.82, 0.03);
    const wainscot = new THREE.Mesh(getBoxGeometry(eng, 14.5, 0.95, 0.42), trimMat);
    wainscot.position.set(0, 0.475, -3.12);
    wainscot.receiveShadow = true;
    g.add(wainscot);

    // Soft side walls enclosing the porch cleanly on wide/pan shots
    const sideL = new THREE.Mesh(getBoxGeometry(eng, 0.3, 8.6, 14), houseWallMat);
    sideL.position.set(-5.8, 4.3, 2.8);
    sideL.receiveShadow = true;
    const sideR = new THREE.Mesh(getBoxGeometry(eng, 0.3, 8.6, 14), houseWallMat);
    sideR.position.set(5.8, 4.3, 2.8);
    sideR.receiveShadow = true;
    g.add(sideL, sideR);

    // Cozy wooden front door + brass handle + welcome mat
    const doorFrame = new THREE.Mesh(
      getBeveledBoxGeometry(eng, 1.85, 3.0, 0.16, 0.02),
      getMaterial(eng, "#F8FAFC", 0.65, 0.04)
    );
    doorFrame.position.set(0, 1.5, -2.96);
    const door = new THREE.Mesh(
      getBeveledBoxGeometry(eng, 1.58, 2.82, 0.1, 0.02),
      getMaterial(eng, "#9A5B36", 0.72, 0.05)
    );
    door.position.set(0, 1.41, -2.92);
    const doorGlass = new THREE.Mesh(
      getBoxGeometry(eng, 0.9, 0.52, 0.06),
      getMaterial(eng, isNight ? "#FDE047" : "#BAE6FD", 0.25, 0.1, isNight ? "#FACC15" : "#7DD3FC", isNight ? 0.95 : 0.35)
    );
    doorGlass.position.set(0, 2.25, -2.86);
    const knob = new THREE.Mesh(
      getRoundedPillowGeometry(eng, 0.12, 0.12, 0.12, 0.9),
      getMaterial(eng, "#FACC15", 0.28, 0.72)
    );
    knob.position.set(0.56, 1.32, -2.83);
    const welcomeMat = new THREE.Mesh(
      getBeveledBoxGeometry(eng, 1.65, 0.045, 0.85, 0.015),
      getMaterial(eng, "#B45309", 0.92, 0.02)
    );
    welcomeMat.position.set(0, 0.023, -2.18);
    welcomeMat.receiveShadow = true;
    g.add(doorFrame, door, doorGlass, knob, welcomeMat);

    // Front house window with curtains + warm glass
    const winFrame = new THREE.Mesh(
      getBeveledBoxGeometry(eng, 1.75, 1.45, 0.14, 0.02),
      getMaterial(eng, "#FFFFFF", 0.55, 0.04)
    );
    winFrame.position.set(-2.55, 2.2, -2.95);
    const winPaneColor = isNight ? "#FEF08A" : isDusk ? "#FDBA74" : "#93C5FD";
    const winPane = new THREE.Mesh(
      getBoxGeometry(eng, 1.45, 1.15, 0.06),
      getMaterial(eng, winPaneColor, 0.22, 0.1, winPaneColor, isNight ? 0.95 : 0.45)
    );
    winPane.position.set(-2.55, 2.2, -2.89);
    const winSill = new THREE.Mesh(
      getBeveledBoxGeometry(eng, 1.9, 0.12, 0.28, 0.02),
      getMaterial(eng, "#D9A97E", 0.75, 0.03)
    );
    winSill.position.set(-2.55, 1.44, -2.86);
    g.add(winFrame, winPane, winSill);

    // Warm wall sconce lamp right beside the door
    const sconceBase = new THREE.Mesh(
      getBeveledBoxGeometry(eng, 0.24, 0.34, 0.16, 0.02),
      getMaterial(eng, "#3A2418", 0.5, 0.4)
    );
    sconceBase.position.set(1.38, 2.25, -2.9);
    const sconceBulb = new THREE.Mesh(
      getRoundedPillowGeometry(eng, 0.2, 0.22, 0.2, 0.8),
      getMaterial(eng, "#FEF3C7", 0.2, 0.05, "#FDE047", isNight || isDusk ? 1.8 : 0.35)
    );
    sconceBulb.position.set(1.38, 2.25, -2.74);
    g.add(sconceBase, sconceBulb);

    // Sloping porch canopy / awning framing the top of the frame warmly
    const awning = new THREE.Mesh(
      getBeveledBoxGeometry(eng, 13.0, 0.38, 2.6, 0.05),
      getMaterial(eng, isNight ? "#5B3126" : "#DC6B4A", 0.78, 0.04)
    );
    awning.position.set(0, 4.15, -2.1);
    awning.rotation.x = 0.22;
    g.add(awning);

    // Two cozy porch columns supporting the awning
    const pillarMat = getMaterial(eng, isNight ? "#475569" : "#FFFFFF", 0.72, 0.04);
    [-3.75, 3.75].forEach((px) => {
      const pillar = new THREE.Mesh(getBeveledBoxGeometry(eng, 0.38, 4.1, 0.38, 0.03), pillarMat);
      pillar.position.set(px, 2.05, -0.95);
      pillar.receiveShadow = true;
      const plinth = new THREE.Mesh(getBeveledBoxGeometry(eng, 0.52, 0.55, 0.52, 0.03), trimMat);
      plinth.position.set(px, 0.275, -0.95);
      g.add(pillar, plinth);
    });

    // Potted green plants flanking the porch doorway
    [-1.75, 2.25].forEach((px) => {
      const pot = new THREE.Mesh(
        getCylinderGeometry(eng, 0.32, 0.23, 0.48, 12),
        getMaterial(eng, "#C26D4A", 0.85, 0.02)
      );
      pot.position.set(px, 0.24, -2.35);
      const bush1 = new THREE.Mesh(
        getRoundedPillowGeometry(eng, 0.62, 0.55, 0.58, 0.85),
        getMaterial(eng, isNight ? "#1E4D37" : "#4ADE80", 0.8, 0.02)
      );
      bush1.position.set(px, 0.68, -2.35);
      const bush2 = new THREE.Mesh(
        getRoundedPillowGeometry(eng, 0.42, 0.4, 0.4, 0.85),
        getMaterial(eng, isNight ? "#166534" : "#22C55E", 0.8, 0.02)
      );
      bush2.position.set(px + 0.14, 0.98, -2.3);
      g.add(pot, bush1, bush2);
    });

    // Cute neat parcel boxes sitting off to the right side of the porch (subtle storytelling prop!)
    const box1 = new THREE.Mesh(
      getBeveledBoxGeometry(eng, 0.56, 0.42, 0.48, 0.03),
      getMaterial(eng, "#D4A373", 0.88, 0.02)
    );
    box1.position.set(2.95, 0.21, -2.15);
    box1.rotation.y = -0.22;
    const tape1 = new THREE.Mesh(
      getBoxGeometry(eng, 0.58, 0.06, 0.1),
      getMaterial(eng, "#FEF08A", 0.6, 0.02)
    );
    tape1.position.set(2.95, 0.43, -2.15);
    tape1.rotation.y = -0.22;
    const mailBox = new THREE.Mesh(
      getBeveledBoxGeometry(eng, 0.46, 0.34, 0.22, 0.025),
      getMaterial(eng, "#3B82F6", 0.62, 0.18)
    );
    mailBox.position.set(2.35, 1.85, -2.92);
    g.add(box1, tape1, mailBox);

    return g;
  }

  if (env === "studio") {
    const floorTex = getTileFloorTexture(eng, "#0F172A", "#1E293B", 10, 10, "tile");
    const studioFloorMat = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.35, metalness: 0.15 });
    studioFloorMat.userData.disposePerFrame = true;
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 24),
      studioFloorMat
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    g.add(floor);

    const podium = new THREE.Mesh(
      getCylinderGeometry(eng, 2.2, 2.4, 0.22, 24),
      getMaterial(eng, "#1E293B", 0.3, 0.35)
    );
    podium.position.set(0, 0.11, -0.2);
    podium.receiveShadow = true;
    const rim = new THREE.Mesh(
      getCylinderGeometry(eng, 2.26, 2.26, 0.06, 24),
      getMaterial(eng, accentColor, 0.25, 0.2, accentColor, 1.1)
    );
    rim.position.set(0, 0.2, -0.2);
    g.add(podium, rim);

    // Floating glowing light panels in back
    for (let i = -2; i <= 2; i++) {
      if (i === 0) continue;
      const bar = new THREE.Mesh(
        getBeveledBoxGeometry(eng, 0.18, 2.8, 0.18, 0.02),
        getMaterial(
          eng,
          i % 2 === 0 ? accentColor : secondaryColor,
          0.25,
          0.2,
          i % 2 === 0 ? accentColor : secondaryColor,
          0.95
        )
      );
      bar.position.set(i * 1.15, 1.65 + Math.sin(t * 1.5 + i) * 0.08, -2.8);
      bar.userData.studioBarPhase = i;
      g.add(bar);
    }
    return g;
  }

  if (env === "sekolah") {
    // Indonesian school courtyard, blue-white brick gate, school facade & fluttering Merah-Putih flag
    const yardTex = getTileFloorTexture(eng, isNight ? "#334155" : "#E2E8F0", isNight ? "#1E293B" : "#CBD5E1", 12, 12, "tile");
    const yardMat = new THREE.MeshStandardMaterial({ map: yardTex, roughness: 0.88, metalness: 0.02 });
    yardMat.userData.disposePerFrame = true;
    const yard = new THREE.Mesh(new THREE.PlaneGeometry(44, 44), yardMat);
    yard.rotation.x = -Math.PI / 2;
    yard.receiveShadow = true;
    g.add(yard);

    // School main building with pitched terracotta roof & arched portico
    const bldg = new THREE.Mesh(
      getBeveledBoxGeometry(eng, 11.8, 3.6, 3.4, 0.04),
      getMaterial(eng, isNight ? "#475569" : "#FEF3C7", 0.82, 0.02)
    );
    bldg.position.set(0, 1.8, -6.8);
    bldg.castShadow = true;
    bldg.receiveShadow = true;
    const schoolRoof = new THREE.Mesh(
      getBeveledBoxGeometry(eng, 12.6, 0.8, 4.1, 0.04),
      getMaterial(eng, "#B91C1C", 0.74, 0.04)
    );
    schoolRoof.position.set(0, 3.9, -6.8);
    schoolRoof.castShadow = true;
    const fascia = new THREE.Mesh(
      getBoxGeometry(eng, 12.4, 0.22, 3.9),
      getMaterial(eng, "#1D4ED8", 0.65, 0.05)
    );
    fascia.position.set(0, 3.48, -6.78);
    // School double wooden entrance door & signboard
    const sDoor = new THREE.Mesh(getBoxGeometry(eng, 1.65, 2.25, 0.14), getMaterial(eng, "#78350F", 0.78, 0.04));
    sDoor.position.set(0, 1.12, -5.06);
    const signBoard = new THREE.Mesh(
      getBeveledBoxGeometry(eng, 3.8, 0.56, 0.12, 0.02),
      getMaterial(eng, "#1D4ED8", 0.55, 0.08)
    );
    signBoard.position.set(0, 2.86, -4.98);
    const signStripe = new THREE.Mesh(
      getBoxGeometry(eng, 3.3, 0.18, 0.04),
      getMaterial(eng, "#FACC15", 0.5, 0.1)
    );
    signStripe.userData.skipOutline = true;
    signStripe.position.set(0, 2.86, -4.9);
    g.add(bldg, schoolRoof, fascia, sDoor, signBoard, signStripe);

    // Classroom windows along the facade
    [-3.8, -2.0, 2.0, 3.8].forEach((wx) => {
      const wf = new THREE.Mesh(getBeveledBoxGeometry(eng, 1.22, 1.18, 0.12, 0.02), getMaterial(eng, "#F8FAFC", 0.6, 0.04));
      wf.position.set(wx, 1.9, -5.06);
      const wg = new THREE.Mesh(
        getBoxGeometry(eng, 1.0, 0.96, 0.06),
        getMaterial(eng, isNight ? "#1E293B" : "#7DD3FC", 0.2, 0.2, isNight ? "#FACC15" : "#38BDF8", isNight ? 0.55 : 0.35)
      );
      wg.position.set(wx, 1.9, -5.02);
      g.add(wf, wg);
    });

    // School front fence pillars & open iron gate framing the courtyard
    [-3.4, 3.4].forEach((px) => {
      const pillar = new THREE.Mesh(getBeveledBoxGeometry(eng, 0.68, 2.05, 0.68, 0.03), getMaterial(eng, "#1E40AF", 0.72, 0.05));
      pillar.position.set(px, 1.02, -2.6);
      pillar.castShadow = true;
      const cap = new THREE.Mesh(getBeveledBoxGeometry(eng, 0.82, 0.18, 0.82, 0.02), getMaterial(eng, "#F8FAFC", 0.65, 0.04));
      cap.position.set(px, 2.1, -2.6);
      const lowWall = new THREE.Mesh(getBoxGeometry(eng, 4.4, 1.15, 0.32), getMaterial(eng, "#F8FAFC", 0.8, 0.02));
      lowWall.position.set(px < 0 ? -5.8 : 5.8, 0.57, -2.6);
      g.add(pillar, cap, lowWall);

      // Open gate leaf swung inward cleanly
      const gate = new THREE.Group();
      gate.position.set(px + (px < 0 ? 0.32 : -0.32), 0, -2.6);
      gate.rotation.y = px < 0 ? 1.15 : -1.15;
      const gMat = getMaterial(eng, "#334155", 0.4, 0.65);
      for (let b = 0; b < 5; b++) {
        const bar = new THREE.Mesh(getCylinderGeometry(eng, 0.025, 0.025, 1.65, 6), gMat);
        bar.position.set((px < 0 ? 1 : -1) * (0.2 + b * 0.28), 0.9, 0);
        gate.add(bar);
      }
      const railT = new THREE.Mesh(getBoxGeometry(eng, 1.5, 0.06, 0.06), gMat);
      railT.position.set((px < 0 ? 1 : -1) * 0.76, 1.65, 0);
      const railB = railT.clone();
      railB.position.y = 0.28;
      gate.add(railT, railB);
      g.add(gate);
    });

    // Tall flagpole with Indonesian Merah-Putih flag
    const flagPole = new THREE.Mesh(getCylinderGeometry(eng, 0.045, 0.06, 4.9, 8), getMaterial(eng, "#E2E8F0", 0.3, 0.75));
    flagPole.position.set(-2.35, 2.45, -3.7);
    const flagRed = new THREE.Mesh(getBoxGeometry(eng, 1.05, 0.34, 0.03), getMaterial(eng, "#DC2626", 0.78, 0.02));
    flagRed.position.set(-1.82, 4.56, -3.7);
    const flagWhite = new THREE.Mesh(getBoxGeometry(eng, 1.05, 0.34, 0.03), getMaterial(eng, "#F8FAFC", 0.78, 0.02));
    flagWhite.position.set(-1.82, 4.22, -3.7);
    g.add(flagPole, flagRed, flagWhite);

    // Flanking shade trees
    [[-5.8, -3.6], [5.8, -3.8]].forEach(([tx, tz]) => {
      const trunk = new THREE.Mesh(getBeveledBoxGeometry(eng, 0.42, 1.65, 0.42, 0.03), getMaterial(eng, "#78350F", 0.88, 0.02));
      trunk.position.set(tx, 0.82, tz);
      trunk.castShadow = true;
      const crown = new THREE.Mesh(getRoundedPillowGeometry(eng, 1.9, 1.35, 1.9, 0.65), getMaterial(eng, "#16A34A", 0.76, 0.02));
      crown.position.set(tx, 2.25, tz);
      crown.castShadow = true;
      g.add(trunk, crown);
    });

    return g;
  }

  if (env === "warung") {
    // Classic Indonesian warung / angkringan / warkop outdoor dining spot
    const pTex = getTileFloorTexture(eng, isNight ? "#334155" : "#CBD5E1", isNight ? "#1E293B" : "#94A3B8", 12, 12, "tile");
    const pMat = new THREE.MeshStandardMaterial({ map: pTex, roughness: 0.9, metalness: 0.02 });
    pMat.userData.disposePerFrame = true;
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(42, 42), pMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    g.add(ground);

    // Main warung stall structure with open serving counter & bright spanduk banner
    const backWall = new THREE.Mesh(getBoxGeometry(eng, 6.8, 3.3, 0.25), getMaterial(eng, isNight ? "#334155" : "#FEF9C3", 0.85, 0.02));
    backWall.position.set(0, 1.65, -3.5);
    backWall.receiveShadow = true;
    const roof = new THREE.Mesh(getBeveledBoxGeometry(eng, 7.6, 0.24, 3.6, 0.03), getMaterial(eng, "#15803D", 0.7, 0.08));
    roof.position.set(0, 3.45, -2.05);
    roof.rotation.x = 0.14;
    roof.castShadow = true;

    // Colorful hanging awning banner
    const banner = new THREE.Mesh(getBeveledBoxGeometry(eng, 6.9, 0.72, 0.08, 0.02), getMaterial(eng, "#FACC15", 0.55, 0.04));
    banner.position.set(0, 2.95, -0.45);
    const bannerStripe = new THREE.Mesh(getBoxGeometry(eng, 6.5, 0.26, 0.04), getMaterial(eng, "#DC2626", 0.55, 0.04));
    bannerStripe.userData.skipOutline = true;
    bannerStripe.position.set(0, 2.95, -0.39);
    g.add(backWall, roof, banner, bannerStripe);

    // Support timber posts
    [-3.15, 3.15].forEach((px) => {
      const post = new THREE.Mesh(getBoxGeometry(eng, 0.18, 3.25, 0.18), getMaterial(eng, "#78350F", 0.82, 0.03));
      post.position.set(px, 1.62, -0.55);
      post.castShadow = true;
      g.add(post);
    });

    // Long wooden eating counter + glass display cabinet (etalase warteg!)
    const counter = new THREE.Mesh(getBeveledBoxGeometry(eng, 4.8, 0.96, 1.0, 0.03), getMaterial(eng, "#92400E", 0.8, 0.03));
    counter.position.set(-0.3, 0.48, -2.2);
    counter.castShadow = true;
    const etalase = new THREE.Mesh(
      getBeveledBoxGeometry(eng, 1.85, 0.76, 0.72, 0.02),
      getMaterial(eng, "#BAE6FD", 0.18, 0.15, "#7DD3FC", 0.25)
    );
    etalase.position.set(-1.3, 1.34, -2.2);
    // Warm hanging pendant light bulbs under canopy
    [-1.7, 0, 1.7].forEach((lx) => {
      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.11, 10, 8),
        getMaterial(eng, "#FEF08A", 0.2, 0.1, "#FACC15", isNight || isDusk ? 2.1 : 0.7)
      );
      bulb.position.set(lx, 2.52, -1.2);
      g.add(bulb);
    });

    // Colorful plastic stools (bangku plastik baso!)
    const stoolColors = ["#EF4444", "#2563EB", "#16A34A", "#F59E0B"];
    [-1.9, -0.6, 0.7, 2.0].forEach((sx, i) => {
      const stool = new THREE.Mesh(getBeveledBoxGeometry(eng, 0.44, 0.46, 0.44, 0.03), getMaterial(eng, stoolColors[i % stoolColors.length], 0.45, 0.05));
      stool.position.set(sx, 0.23, -1.0);
      stool.castShadow = true;
      g.add(stool);
    });

    // Wall shelf with instant noodle packs & drink bottles
    const shelf = new THREE.Mesh(getBoxGeometry(eng, 3.8, 0.12, 0.36), getMaterial(eng, "#78350F", 0.8, 0.03));
    shelf.position.set(0.6, 1.9, -3.25);
    g.add(counter, etalase, shelf);
    for (let i = 0; i < 6; i++) {
      const pack = new THREE.Mesh(
        getBoxGeometry(eng, 0.32, 0.36, 0.22),
        getMaterial(eng, i % 2 === 0 ? "#EF4444" : "#FACC15", 0.6, 0.05)
      );
      pack.position.set(-0.9 + i * 0.56, 2.14, -3.25);
      g.add(pack);
    }

    // Small background trees flanking the stall
    [[-5.2, -4.4], [5.4, -4.2]].forEach(([tx, tz]) => {
      const tr = new THREE.Mesh(getBeveledBoxGeometry(eng, 0.4, 1.5, 0.4, 0.03), getMaterial(eng, "#78350F", 0.88, 0.02));
      tr.position.set(tx, 0.75, tz);
      const lf = new THREE.Mesh(getRoundedPillowGeometry(eng, 1.75, 1.2, 1.75, 0.62), getMaterial(eng, "#22C55E", 0.76, 0.02));
      lf.position.set(tx, 2.0, tz);
      g.add(tr, lf);
    });

    return g;
  }

  if (env === "pos_ronda") {
    // Iconic Indonesian neighborhood watch shelter (pos ronda / gardu)
    const groundTex = getTileFloorTexture(eng, isNight ? "#1E293B" : "#94A3B8", isNight ? "#0F172A" : "#64748B", 12, 12, "road");
    const gMat = new THREE.MeshStandardMaterial({ map: groundTex, roughness: 0.9, metalness: 0.02 });
    gMat.userData.disposePerFrame = true;
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(42, 42), gMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    g.add(ground);

    // Raised wooden sitting deck & back half-wall
    const deck = new THREE.Mesh(getBeveledBoxGeometry(eng, 4.4, 0.46, 2.6, 0.03), getMaterial(eng, "#92400E", 0.84, 0.03));
    deck.position.set(0, 0.23, -2.1);
    deck.castShadow = true;
    deck.receiveShadow = true;
    const backRail = new THREE.Mesh(getBeveledBoxGeometry(eng, 4.3, 1.05, 0.16, 0.02), getMaterial(eng, "#78350F", 0.82, 0.02));
    backRail.position.set(0, 0.92, -3.28);

    // Four timber corner posts + pitched terracotta tile roof
    [
      [-1.98, -3.2],
      [1.98, -3.2],
      [-1.98, -0.98],
      [1.98, -0.98],
    ].forEach(([px, pz]) => {
      const post = new THREE.Mesh(getBoxGeometry(eng, 0.18, 2.85, 0.18), getMaterial(eng, "#5C3A21", 0.85, 0.02));
      post.position.set(px, 1.42, pz);
      post.castShadow = true;
      g.add(post);
    });
    const roofGeoKey = "roof:pos_ronda";
    let roofGeo = eng.geoCache.get(roofGeoKey);
    if (!roofGeo) {
      roofGeo = new THREE.ConeGeometry(3.6, 1.35, 4);
      roofGeo.rotateY(Math.PI / 4);
      roofGeo.scale(1.1, 1, 0.78);
      eng.geoCache.set(roofGeoKey, roofGeo);
    }
    const roof = new THREE.Mesh(roofGeo, getMaterial(eng, "#B45309", 0.76, 0.04));
    roof.position.set(0, 3.35, -2.1);
    roof.castShadow = true;

    // Hanging bamboo kentongan drum + warm hanging yellow lamp
    const kentongan = new THREE.Mesh(getCylinderGeometry(eng, 0.14, 0.14, 0.76, 10), getMaterial(eng, "#CA8A04", 0.76, 0.04));
    kentongan.position.set(2.26, 2.0, -0.98);
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 10, 8),
      getMaterial(eng, "#FEF08A", 0.2, 0.1, "#FACC15", isNight || isDusk ? 2.4 : 0.8)
    );
    bulb.position.set(0, 2.55, -1.7);

    // Small side table with coffee thermos & flanking neighborhood houses
    const sTable = new THREE.Mesh(getBeveledBoxGeometry(eng, 0.9, 0.42, 0.65, 0.02), getMaterial(eng, "#5C3A21", 0.82, 0.02));
    sTable.position.set(0, 0.66, -2.0);
    const thermos = new THREE.Mesh(getCylinderGeometry(eng, 0.09, 0.1, 0.34, 10), getMaterial(eng, "#DC2626", 0.35, 0.3));
    thermos.position.set(0.16, 1.04, -2.0);
    g.add(deck, backRail, roof, kentongan, bulb, sTable, thermos);

    addDetailedHouse(-5.8, -6.2, 3.8, 2.6, 2.8, "#FEF3C7", "#C2410C", 0.18, { hasGate: true, idx: 0 });
    addDetailedHouse(5.8, -6.4, 3.8, 2.75, 2.8, "#DBEAFE", "#1D4ED8", -0.18, { hasGate: true, idx: 1 });
    return g;
  }

  if (env === "kelas") {
    // Bright Indonesian school classroom with green chalkboard, student desks, clock & windows
    const tileTex = getTileFloorTexture(eng, isNight ? "#334155" : "#FEF3C7", isNight ? "#1E293B" : "#FDE68A", 10, 10, "tile");
    const floorMat = new THREE.MeshStandardMaterial({ map: tileTex, roughness: 0.64, metalness: 0.04 });
    floorMat.userData.disposePerFrame = true;
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(24, 24), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    g.add(floor);

    const wallMat = getMaterial(eng, isNight ? "#1E293B" : "#ECFDF5", 0.85, 0.02);
    const backWall = new THREE.Mesh(getBoxGeometry(eng, 18, 9.0, 0.25), wallMat);
    backWall.position.set(0, 4.5, -3.5);
    backWall.receiveShadow = true;
    const sideWallL = new THREE.Mesh(getBoxGeometry(eng, 0.25, 9.0, 16), wallMat);
    sideWallL.position.set(-5.8, 4.5, 3.5);
    const sideWallR = new THREE.Mesh(getBoxGeometry(eng, 0.25, 9.0, 16), wallMat);
    sideWallR.position.set(5.8, 4.5, 3.5);
    const dado = new THREE.Mesh(getBoxGeometry(eng, 18, 1.15, 0.28), getMaterial(eng, isNight ? "#334155" : "#A7F3D0", 0.78, 0.02));
    dado.position.set(0, 0.57, -3.44);
    g.add(backWall, sideWallL, sideWallR, dado);

    // Classic green chalkboard with wooden frame, chalk tray & eraser
    const boardFrame = new THREE.Mesh(getBeveledBoxGeometry(eng, 4.4, 1.95, 0.12, 0.02), getMaterial(eng, "#92400E", 0.74, 0.04));
    boardFrame.position.set(0, 2.38, -3.32);
    const boardSurface = new THREE.Mesh(getBoxGeometry(eng, 4.05, 1.62, 0.08), getMaterial(eng, "#14532D", 0.88, 0.02));
    boardSurface.position.set(0, 2.38, -3.27);
    const tray = new THREE.Mesh(getBoxGeometry(eng, 3.6, 0.08, 0.18), getMaterial(eng, "#78350F", 0.78, 0.04));
    tray.position.set(0, 1.44, -3.22);
    // Wall clock & Garuda/poster frame above board
    const clock = new THREE.Mesh(getCylinderGeometry(eng, 0.28, 0.28, 0.08, 16), getMaterial(eng, "#F8FAFC", 0.4, 0.1));
    clock.rotation.x = Math.PI / 2;
    clock.position.set(0, 3.72, -3.28);
    const poster = new THREE.Mesh(getBeveledBoxGeometry(eng, 0.88, 1.08, 0.06, 0.02), getMaterial(eng, "#FACC15", 0.65, 0.04));
    poster.position.set(2.95, 2.55, -3.32);
    g.add(boardFrame, boardSurface, tray, clock, poster);

    // Sunny left side window glow
    const winFrame = new THREE.Mesh(getBeveledBoxGeometry(eng, 0.14, 1.9, 3.2, 0.02), getMaterial(eng, "#F8FAFC", 0.6, 0.04));
    winFrame.position.set(-5.65, 2.45, -1.2);
    const winPane = new THREE.Mesh(
      getBoxGeometry(eng, 0.08, 1.65, 2.85),
      getMaterial(eng, isNight ? "#1E293B" : "#7DD3FC", 0.2, 0.1, isNight ? "#334155" : "#BAE6FD", 0.65)
    );
    winPane.position.set(-5.62, 2.45, -1.2);
    g.add(winFrame, winPane);

    // Wooden student desks & chairs in back row (out of actor lane so nobody clips!)
    const deskMat = getMaterial(eng, "#B45309", 0.78, 0.03);
    const legMat = getMaterial(eng, "#475569", 0.55, 0.45);
    [-2.15, 2.15].forEach((dx) => {
      const top = new THREE.Mesh(getBeveledBoxGeometry(eng, 1.45, 0.1, 0.76, 0.02), deskMat);
      top.position.set(dx, 0.9, -2.05);
      top.castShadow = true;
      const legL = new THREE.Mesh(getBoxGeometry(eng, 0.08, 0.88, 0.62), legMat);
      legL.position.set(dx - 0.58, 0.44, -2.05);
      const legR = legL.clone();
      legR.position.x = dx + 0.58;
      const chair = new THREE.Mesh(getBeveledBoxGeometry(eng, 0.52, 0.5, 0.48, 0.02), deskMat);
      chair.position.set(dx, 0.25, -1.35);
      g.add(top, legL, legR, chair);
    });

    return g;
  }

  // Indoor architectural set (ruang_tamu | kamar | dapur | kantor)
  const wallColor =
    env === "kamar"
      ? isNight ? "#1E293B" : "#E0E7FF"
      : env === "dapur"
        ? isNight ? "#1F2937" : "#FEF3C7"
        : env === "kantor"
          ? isNight ? "#0F172A" : "#E2E8F0"
          : isNight ? "#1E2238" : "#FEF6E4";

  const floorTex = getTileFloorTexture(
    eng,
    env === "dapur" ? "#E2E8F0" : isNight ? "#332924" : "#D9A978",
    env === "dapur" ? "#CBD5E1" : isNight ? "#211A16" : "#B88454",
    8,
    8,
    env === "dapur" ? "tile" : "wood"
  );

  const indoorFloorMat = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.62, metalness: 0.04 });
  indoorFloorMat.userData.disposePerFrame = true;
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 24),
    indoorFloorMat
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  g.add(floor);

  const wallMat = getMaterial(eng, wallColor, 0.85, 0.02);
  const backWall = new THREE.Mesh(getBoxGeometry(eng, 18, 9.0, 0.25), wallMat);
  backWall.position.set(0, 4.5, -3.4);
  backWall.receiveShadow = true;
  g.add(backWall);

  const sideWallL = new THREE.Mesh(getBoxGeometry(eng, 0.25, 9.0, 16), wallMat);
  sideWallL.position.set(-5.8, 4.5, 3.5);
  sideWallL.receiveShadow = true;
  g.add(sideWallL);

  const sideWallR = new THREE.Mesh(getBoxGeometry(eng, 0.25, 9.0, 16), wallMat);
  sideWallR.position.set(5.8, 4.5, 3.5);
  sideWallR.receiveShadow = true;
  g.add(sideWallR);

  const baseboardMat = getMaterial(eng, isNight ? "#334155" : "#F8FAFC", 0.6, 0.05);
  const baseboard = new THREE.Mesh(getBoxGeometry(eng, 18, 0.22, 0.3), baseboardMat);
  baseboard.position.set(0, 0.11, -3.37);
  g.add(baseboard);

  // Window with day/dusk/night sky pane on back wall
  const windowPaneColor = isNight ? "#1E1B4B" : isDusk ? "#FB923C" : "#7DD3FC";
  const winFrame = new THREE.Mesh(
    getBeveledBoxGeometry(eng, 2.2, 1.65, 0.14, 0.02),
    getMaterial(eng, "#FFFFFF", 0.5, 0.05)
  );
  winFrame.position.set(-1.7, 2.55, -3.26);
  const winGlass = new THREE.Mesh(
    getBoxGeometry(eng, 1.9, 1.35, 0.06),
    getMaterial(eng, windowPaneColor, 0.2, 0.1, windowPaneColor, isNight ? 0.35 : 0.7)
  );
  winGlass.position.set(-1.7, 2.55, -3.2);
  g.add(winFrame, winGlass);

  if (env === "kamar") {
    // Cozy bed on right/back + study desk with glowing laptop
    const bedFrame = new THREE.Mesh(
      getBeveledBoxGeometry(eng, 2.3, 0.45, 2.8, 0.03),
      getMaterial(eng, "#78350F", 0.75, 0.04)
    );
    bedFrame.position.set(2.1, 0.22, -1.8);
    bedFrame.castShadow = true;
    const mattress = new THREE.Mesh(
      getBeveledBoxGeometry(eng, 2.15, 0.34, 2.6, 0.04),
      getMaterial(eng, "#F8FAFC", 0.85, 0.02)
    );
    mattress.position.set(2.1, 0.56, -1.8);
    const blanket = new THREE.Mesh(
      getBeveledBoxGeometry(eng, 2.18, 0.36, 1.7, 0.04),
      getMaterial(eng, accentColor, 0.82, 0.02)
    );
    blanket.position.set(2.1, 0.57, -1.3);
    const pillow = new THREE.Mesh(
      getBeveledBoxGeometry(eng, 1.3, 0.22, 0.55, 0.05),
      getMaterial(eng, "#E0F2FE", 0.88, 0.01)
    );
    pillow.position.set(2.1, 0.82, -2.7);
    g.add(bedFrame, mattress, blanket, pillow);

    // Desk + laptop on left
    const desk = new THREE.Mesh(
      getBeveledBoxGeometry(eng, 1.8, 0.9, 0.9, 0.025),
      getMaterial(eng, "#B45309", 0.7, 0.05)
    );
    desk.position.set(-2.1, 0.45, -2.2);
    desk.castShadow = true;
    const laptop = buildPropMesh(eng, "laptop");
    if (laptop) {
      laptop.position.set(-2.1, 0.93, -2.2);
      g.add(laptop);
    }
    g.add(desk);
  } else if (env === "dapur") {
    // Kitchen counter + stove + pot + fridge
    const counter = new THREE.Mesh(
      getBeveledBoxGeometry(eng, 3.8, 1.05, 1.05, 0.03),
      getMaterial(eng, "#F1F5F9", 0.55, 0.06)
    );
    counter.position.set(-0.6, 0.52, -2.4);
    counter.castShadow = true;
    const topSlab = new THREE.Mesh(
      getBeveledBoxGeometry(eng, 3.92, 0.1, 1.12, 0.02),
      getMaterial(eng, "#334155", 0.3, 0.2)
    );
    topSlab.position.set(-0.6, 1.08, -2.4);
    const stovePlate = new THREE.Mesh(
      getBoxGeometry(eng, 0.95, 0.06, 0.75),
      getMaterial(eng, "#0F172A", 0.35, 0.5)
    );
    stovePlate.position.set(-1.3, 1.15, -2.38);
    const pot = new THREE.Mesh(
      getCylinderGeometry(eng, 0.26, 0.24, 0.24, 14),
      getMaterial(eng, "#CBD5E1", 0.25, 0.78)
    );
    pot.position.set(-1.3, 1.29, -2.38);

    const fridge = new THREE.Mesh(
      getBeveledBoxGeometry(eng, 1.2, 2.6, 1.1, 0.04),
      getMaterial(eng, secondaryColor, 0.35, 0.2)
    );
    fridge.position.set(2.3, 1.3, -2.4);
    fridge.castShadow = true;
    g.add(counter, topSlab, stovePlate, pot, fridge);
  } else if (env === "kantor") {
    const desk = new THREE.Mesh(
      getBeveledBoxGeometry(eng, 2.8, 0.92, 1.1, 0.03),
      getMaterial(eng, "#94A3B8", 0.45, 0.25)
    );
    desk.position.set(0, 0.46, -1.9);
    desk.castShadow = true;
    const monitor = new THREE.Mesh(
      getBeveledBoxGeometry(eng, 1.15, 0.72, 0.08, 0.02),
      getMaterial(eng, "#0F172A", 0.3, 0.4)
    );
    monitor.position.set(0.35, 1.38, -2.15);
    const screen = new THREE.Mesh(
      getBoxGeometry(eng, 1.04, 0.6, 0.02),
      getMaterial(eng, "#38BDF8", 0.2, 0.1, "#38BDF8", 0.95)
    );
    screen.position.set(0.35, 1.38, -2.1);
    const board = new THREE.Mesh(
      getBeveledBoxGeometry(eng, 2.4, 1.3, 0.08, 0.02),
      getMaterial(eng, "#FFFFFF", 0.55, 0.05)
    );
    board.position.set(1.7, 2.45, -3.26);
    g.add(desk, monitor, screen, board);
  } else {
    // ruang_tamu: Sofa + rug + coffee table + warm floor lamp + framed art
    const rug = new THREE.Mesh(
      getBeveledBoxGeometry(eng, 4.4, 0.04, 3.0, 0.02),
      getMaterial(eng, secondaryColor, 0.92, 0.01)
    );
    rug.position.set(0.2, 0.02, -0.35);
    rug.receiveShadow = true;

    const sofaBase = new THREE.Mesh(
      getBeveledBoxGeometry(eng, 3.1, 0.62, 1.15, 0.04),
      getMaterial(eng, accentColor, 0.85, 0.02)
    );
    sofaBase.position.set(0.45, 0.32, -2.25);
    sofaBase.castShadow = true;
    const sofaBack = new THREE.Mesh(
      getBeveledBoxGeometry(eng, 3.1, 0.85, 0.32, 0.04),
      getMaterial(eng, accentColor, 0.85, 0.02)
    );
    sofaBack.position.set(0.45, 0.84, -2.7);
    const armL = new THREE.Mesh(
      getBeveledBoxGeometry(eng, 0.3, 0.78, 1.15, 0.03),
      getMaterial(eng, accentColor, 0.85, 0.02)
    );
    armL.position.set(-1.05, 0.52, -2.25);
    const armR = armL.clone();
    armR.position.x = 1.95;

    // Warm standing lamp in corner
    const lampStem = new THREE.Mesh(
      getCylinderGeometry(eng, 0.05, 0.06, 2.2, 8),
      getMaterial(eng, "#1E293B", 0.4, 0.6)
    );
    lampStem.position.set(2.8, 1.1, -2.5);
    const lampShade = new THREE.Mesh(
      getCylinderGeometry(eng, 0.24, 0.38, 0.45, 12),
      getMaterial(eng, "#FEF3C7", 0.5, 0.05, "#FDE047", isNight ? 1.5 : 0.45)
    );
    lampShade.position.set(2.8, 2.35, -2.5);

    const frame = new THREE.Mesh(
      getBeveledBoxGeometry(eng, 1.35, 0.95, 0.08, 0.02),
      getMaterial(eng, "#78350F", 0.6, 0.1)
    );
    frame.position.set(1.25, 2.55, -3.26);
    const art = new THREE.Mesh(
      getBoxGeometry(eng, 1.1, 0.7, 0.03),
      getMaterial(eng, accentColor, 0.7, 0.05)
    );
    art.position.set(1.25, 2.55, -3.21);

    g.add(rug, sofaBase, sofaBack, armL, armR, lampStem, lampShade, frame, art);
  }

  return g;
}

function getSceneText(sc: SceneItem): string {
  return `${sc.headline || ""} ${sc.narasi || ""} ${sc.visualAction || ""} ${sc.visualCue || ""}`.toLowerCase();
}

function detectExplicitEnvironment(text: string): BlockyEnvId | null {
  // Prioritize narrow Indonesian neighborhood alley (gang) for gang / school-commute / bicycle stories!
  if (
    /\b(gang|gang sempit|gang sepi|lorong|perumahan|kampung|berangkat sekolah|ke sekolah|perjalanan.*sekolah|pulang sekolah|sepeda ontel|ontel|sepeda tua|gowes|digowes|ban kempes|tambal ban)\b/.test(
      text
    )
  ) {
    return "gang";
  }
  // School classroom interior
  if (/\b(di|ke|dalam)\s+(kelas|ruang kelas)\b|\b(papan tulis|bangku sekolah|guru mengajar|jam pelajaran|absen kelas|ulangan di kelas)\b/.test(text)) {
    return "kelas";
  }
  // School courtyard / front gate
  if (/\b(gerbang sekolah|halaman sekolah|depan sekolah|lapangan sekolah|upacara|tiang bendera|parkiran sekolah)\b/.test(text)) {
    return "sekolah";
  }
  // Indonesian warung / angkringan / warkop / street-food stall
  if (/\b(warung|warteg|angkringan|warkop|warung kopi|kedai|tukang bakso|mie ayam|gorengan|gerobak|kantin|makan di warung)\b/.test(text)) {
    return "warung";
  }
  // Neighborhood watch post (pos ronda / gardu)
  if (/\b(pos ronda|gardu|ronda malam|siskamling|kentongan|nongkrong di pos)\b/.test(text)) {
    return "pos_ronda";
  }
  // Prioritize front terrace / porch for COD, parcel delivery, courier, and front-of-house stories!
  if (
    /\b(paket|cod|kurir|kardus|antar paket|terima paket|ongkir|resi|checkout|depan rumah|teras|teras rumah|pagar|bel rumah|ketok pintu|halaman rumah|kotak surat)\b/.test(
      text
    )
  ) {
    return "teras";
  }
  if (/\b(di|ke|dalam)\s+(kamar|kamar tidur|kamarnya|tempat tidur)\b|\b(kasur|selimut|bantal|bangun tidur|tiduran di kasur)\b/.test(text)) {
    return "kamar";
  }
  if (/\b(di|ke|dalam)\s+(dapur|dapurnya|ruang makan)\b|\b(kompor|panci|kulkas|wajan|memasak|masak di dapur|bikin mie|bikin seblak)\b/.test(text)) {
    return "dapur";
  }
  if (/\b(di|ke|dalam)\s+(kantor|kantornya|kampus|ruang rapat|ruang kerja)\b|\b(meja kerja|lembur di kantor|rapat kantor|deadline kantor)\b/.test(text)) {
    return "kantor";
  }
  if (/\b(di|ke)\s+(jalan|jalanan|pasar|taman|halte|trotoar)\b|\b(naik motor|sepeda motor|motor matic|ojol|naik mobil|pinggir jalan|di jalan raya|jalan kaki ke)\b/.test(text)) {
    return "jalan";
  }
  if (/\b(di|ke|dalam)\s+(rumah|ruang tamu|ruangan|ruang tengah|kos|kost|kontrakan)\b|\b(sofa|televisi|karpet|ruang tamu)\b/.test(text)) {
    return "ruang_tamu";
  }
  return null;
}

const RELOCATION_VERB_RE =
  /\b(pindah ke|masuk ke|keluar ke|berangkat ke|menuju ke|tiba di|sampai di|ganti lokasi|pergi ke)\b/;

const PRESENT_TIME_SHIFT_RE =
  /\b(keesokan paginya|besok paginya|hari sudah malam|malam pun tiba|listrik tiba-tiba mati|lampu tiba-tiba padam|hujan deras mulai turun|suasana jadi gelap gulita|matahari mulai terbenam)\b/;

function resolveConsistentEnvironment(
  allScenes: SceneItem[] | undefined,
  sceneIndex: number,
  currentScene: SceneItem,
  explicitRawEnv: string
): BlockyEnvId {
  const validEnvs: BlockyEnvId[] = [
    "ruang_tamu",
    "teras",
    "kamar",
    "dapur",
    "jalan",
    "gang",
    "kantor",
    "studio",
    "kelas",
    "warung",
    "sekolah",
    "pos_ronda",
  ];
  const isValidExplicit = validEnvs.includes(explicitRawEnv as BlockyEnvId);

  // Build story-level counts across all scenes so the entire video shares one logical primary setting
  const counts: Record<BlockyEnvId, number> = {
    ruang_tamu: 0,
    teras: 0,
    kamar: 0,
    dapur: 0,
    jalan: 0,
    gang: 0,
    kantor: 0,
    studio: 0,
    kelas: 0,
    warung: 0,
    sekolah: 0,
    pos_ronda: 0,
  };
  let firstExplicit: BlockyEnvId | null = null;
  if (allScenes && allScenes.length > 0) {
    for (let i = 0; i < allScenes.length; i++) {
      const det = detectExplicitEnvironment(getSceneText(allScenes[i]));
      if (det) {
        counts[det] += 1;
        if (!firstExplicit) firstExplicit = det;
      }
    }
  } else {
    const det = detectExplicitEnvironment(getSceneText(currentScene));
    if (det) {
      counts[det] = 1;
      firstExplicit = det;
    }
  }

  let anchor: BlockyEnvId = firstExplicit || "ruang_tamu";
  let bestCount = firstExplicit ? counts[firstExplicit] : 0;
  validEnvs.forEach((k) => {
    // Give "teras" a slight tie-breaker when a parcel/COD story also casually mentions "rumah"
    const score = counts[k] + (k === "teras" && counts.teras > 0 ? 0.5 : 0);
    const bestScore = bestCount + (anchor === "teras" && counts.teras > 0 ? 0.5 : 0);
    if (score > bestScore) {
      bestCount = counts[k];
      anchor = k;
    }
  });

  // Single-scene preview: allow valid explicit director env (still upgrading "jalan" -> "teras" for parcel stories)
  if (!allScenes || allScenes.length <= 1) {
    if (isValidExplicit) {
      if (explicitRawEnv === "jalan" && counts.teras > 0) return "teras";
      if (explicitRawEnv === "studio" && anchor !== "studio" && bestCount > 0) return anchor;
      return explicitRawEnv as BlockyEnvId;
    }
    return anchor;
  }

  // Multi-scene story: LOCK to anchor across the whole video.
  // Only relocate when the narration explicitly says characters physically moved to another location!
  let activeEnv: BlockyEnvId = anchor;
  const targetIdx = Math.min(Math.max(0, sceneIndex), allScenes.length - 1);
  for (let i = 1; i <= targetIdx; i++) {
    const scText = getSceneText(allScenes[i]);
    if (RELOCATION_VERB_RE.test(scText)) {
      const det = detectExplicitEnvironment(scText);
      if (det) {
        activeEnv = det === "jalan" && counts.teras > 0 ? "teras" : det;
      }
    }
  }

  // Also ignore random per-scene @advanced environment jumps unless the current scene literally narrates moving there
  const curText = getSceneText(currentScene);
  if (isValidExplicit && RELOCATION_VERB_RE.test(curText)) {
    const detCur = detectExplicitEnvironment(curText);
    if (detCur && detCur === explicitRawEnv) {
      return detCur === "jalan" && counts.teras > 0 ? "teras" : detCur;
    }
  }

  return activeEnv;
}

function detectExplicitMood(text: string): Exclude<BlockyMoodId, "paper"> | null {
  // Ignore past-tense references like "semalam", "sampai tengah malam", "kemarin malam" so dialogue doesn't turn daytime black!
  const cleaned = text
    .replace(/\b(semalam|kemarin malam|tadi malam|sampai tengah malam|hingga tengah malam|tiap malam|setiap malam|nanti malam)\b/g, " ")
    .replace(/\s+/g, " ");
  if (/\b(horor|hantu|setan|listrik mati|lampu padam|seram|misteri gelap)\b/.test(cleaned)) return "dark";
  if (/\b(hutan angker|angker|kabut tebal|berhantu)\b/.test(cleaned)) return "eerie";
  if (/\b(malam hari ini|suasana malam|gelap gulita|larut malam di luar|hari sudah malam|malam pun tiba)\b/.test(cleaned)) return "night";
  if (/\b(saat magrib|menjelang magrib|petang hari)\b/.test(cleaned)) return "dusk";
  if (/\b(sore hari ini|matahari terbenam|langit senja)\b/.test(cleaned)) return "golden";
  if (/\b(hujan deras turun|hujan deras mulai turun|cuaca mendung|sedang gerimis|badai besar)\b/.test(cleaned)) return "overcast";
  if (/\b(sedang bermimpi|alam mimpi|dunia khayalan)\b/.test(cleaned)) return "dream";
  return null;
}

function resolveConsistentMood(
  allScenes: SceneItem[] | undefined,
  sceneIndex: number,
  currentScene: SceneItem,
  environment: BlockyEnvId,
  rawMood: string
): Exclude<BlockyMoodId, "paper"> {
  const defaultMood: Exclude<BlockyMoodId, "paper"> =
    environment === "jalan" ||
    environment === "gang" ||
    environment === "teras" ||
    environment === "sekolah" ||
    environment === "warung" ||
    environment === "pos_ronda"
      ? "day"
      : "interior";

  // COMPLETELY IGNORE cycling sc.sceneMood ("paper" -> "dusk" -> "night" generated by script/SRT pipelines!)
  // so 3D Blocky stays brightly & consistently lit across the whole video.
  if (!allScenes || allScenes.length <= 1) {
    const detCur = detectExplicitMood(getSceneText(currentScene));
    if (detCur) return detCur;
    const explicitMoods: BlockyMoodId[] = [
      "day", "interior", "golden", "overcast", "dream", "dusk", "night", "dark", "eerie",
    ];
    if (rawMood !== "auto" && rawMood !== "paper" && explicitMoods.includes(rawMood as BlockyMoodId)) {
      if (rawMood === "night" || rawMood === "dark" || rawMood === "golden" || rawMood === "dusk") {
        return defaultMood;
      }
      return resolveMoodConfig(rawMood).id;
    }
    return defaultMood;
  }

  // Only start in a dark/eerie/night mood if the MAJORITY of scenes genuinely describe that mood
  const moodCounts = new Map<Exclude<BlockyMoodId, "paper">, number>();
  for (let i = 0; i < allScenes.length; i++) {
    const det = detectExplicitMood(getSceneText(allScenes[i]));
    if (det) {
      moodCounts.set(det, (moodCounts.get(det) || 0) + 1);
    }
  }
  let anchorMood: Exclude<BlockyMoodId, "paper"> = defaultMood;
  let topCount = 0;
  moodCounts.forEach((count, id) => {
    if (count > topCount) {
      topCount = count;
      anchorMood = id;
    }
  });
  if (topCount < Math.max(2, Math.ceil(allScenes.length * 0.5))) {
    anchorMood = defaultMood;
  }

  // Only shift lighting mid-video on an explicit present-tense time/weather shift in narration
  let activeMood: Exclude<BlockyMoodId, "paper"> = anchorMood;
  const targetIdx = Math.min(Math.max(0, sceneIndex), allScenes.length - 1);
  for (let i = 1; i <= targetIdx; i++) {
    const scText = getSceneText(allScenes[i]);
    if (PRESENT_TIME_SHIFT_RE.test(scText)) {
      const det = detectExplicitMood(scText);
      if (det) activeMood = det;
    }
  }
  return activeMood;
}

type SpeakerRoleCategory = "dad" | "mom" | "courier_or_bro" | "sis" | "kid" | "hero";

interface StoryCastEntry {
  id?: string;
  key: string;
  displayName: string;
  tokens: string[];
  category: SpeakerRoleCategory;
  orderIndex: number;
  archetype: CharacterArchetype | "dino_kostum";
  shirtColor: string;
  pantsColor: string;
  skinColor: string;
  hairColor: string;
}

const TITLE_STOPWORDS = new Set([
  "pak", "bapak", "bu", "ibu", "bang", "abang", "mas", "kang", "mang",
  "kak", "kakak", "mbak", "teh", "neng", "om", "tante", "dik", "adik",
  "dek", "dedek", "haji", "hj", "ustadz", "ustad", "si", "sang",
]);

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function normalizeSpeakerKey(name: string): string {
  return String(name || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function classifySpeakerRole(name: string): SpeakerRoleCategory {
  const n = normalizeSpeakerKey(name);
  if (!n) return "hero";
  if (/\b(bu|ibu|mama|mamah|emak|bunda|tante|nenek|umi|bulek)\b/.test(n)) return "mom";
  if (/\b(pak|bapak|ayah|abah|papa|om|kakek|haji|ustadz|ustad|rt|rw|mandor|juragan|darmo)\b/.test(n)) return "dad";
  if (/\b(adik|dek|dedek|bocil|dino|bocah|cilik)\b/.test(n)) return "kid";
  if (/\b(kak|kakak|mbak|teh|neng|cewek|rani|dina|siti|sari|dewi|maya|putri|nina|lisa)\b/.test(n)) return "sis";
  if (/\b(bang|abang|babang|mas|kang|mang|kurir|ojek|ojol|satpam|tukang|driver|ujang|asep|supri|joni|agus|slamet)\b/.test(n)) return "courier_or_bro";
  return "hero";
}

function buildStoryCastRegistry(
  allScenes: SceneItem[] | undefined,
  primaryCharacter: BlockyRenderContext["character"],
  fallbackSpeakerRaw: string
): Map<string, StoryCastEntry> {
  const registry = new Map<string, StoryCastEntry>();
  const rawNames: string[] = [];
  if (allScenes && allScenes.length > 0) {
    for (let i = 0; i < allScenes.length; i++) {
      const sp = String(allScenes[i]?.speakerName || "").trim();
      if (sp) rawNames.push(sp);
    }
  }
  if (fallbackSpeakerRaw && fallbackSpeakerRaw.trim()) {
    rawNames.push(fallbackSpeakerRaw.trim());
  }

  const dadShirts = ["#EA580C", "#B45309", "#F8FAFC", "#0F766E"];
  const momShirts = ["#EC4899", "#A855F7", "#E11D48", "#0D9488"];
  const broShirts = ["#16A34A", "#D97706", "#2563EB", "#DC2626"];
  const sisShirts = ["#F59E0B", "#EC4899", "#8B5CF6", "#06B6D4"];
  const kidShirts = ["#22C55E", "#84CC16", "#F97316"];
  const heroShirts = [
    primaryCharacter?.primaryColor || "#8F9199",
    "#EF4444",
    "#10B981",
    "#8B5CF6",
    "#F59E0B",
  ];

  const catCounts: Record<SpeakerRoleCategory, number> = {
    dad: 0,
    mom: 0,
    courier_or_bro: 0,
    sis: 0,
    kid: 0,
    hero: 0,
  };

  let orderIdx = 0;
  for (const raw of rawNames) {
    const key = normalizeSpeakerKey(raw);
    if (!key || registry.has(key)) continue;
    // Ignore generic narrator-only labels so they don't spawn a phantom extra person
    if (key === "narator" || key === "narrator" || key === "vo" || key === "voice over" || key === "suara") {
      continue;
    }

    const category = classifySpeakerRole(raw);
    const cIdx = catCounts[category]++;
    const usePrimary =
      category === "hero" && cIdx === 0 && Boolean(primaryCharacter);
    const isNamedRaka = /\braka\b/.test(key);

    let id: string | undefined;
    let archetype: CharacterArchetype | "dino_kostum" = "cowok_biasa";
    let shirtColor = heroShirts[cIdx % heroShirts.length];
    let pantsColor = "#1E293B";
    let skinColor = primaryCharacter?.skinColor || "#F3C6A5";
    let hairColor = "#1E1B18";

    if (isNamedRaka) {
      id = "blocky_3d_cowok_santai";
      archetype = "cowok_biasa";
      shirtColor = "#8F9199";
      pantsColor = "#26211F";
      skinColor = "#EAA35A";
      hairColor = "#2B241F";
    } else if (usePrimary && primaryCharacter) {
      id = primaryCharacter.id;
      archetype = primaryCharacter.archetype;
      shirtColor = primaryCharacter.primaryColor;
      pantsColor = primaryCharacter.secondaryColor;
      skinColor = primaryCharacter.skinColor;
      hairColor = primaryCharacter.hairOrHeadwearColor || "#1E1B18";
    } else if (category === "dad") {
      archetype = "cowok_muslim";
      shirtColor = dadShirts[cIdx % dadShirts.length];
      pantsColor = "#1E293B";
      hairColor = "#1E1B18";
    } else if (category === "mom") {
      archetype = "cewek_berhijab";
      shirtColor = momShirts[cIdx % momShirts.length];
      pantsColor = "#4C1D95";
      hairColor = "#F43F5E";
    } else if (category === "courier_or_bro") {
      archetype = "cowok_berjaket";
      shirtColor = broShirts[cIdx % broShirts.length];
      pantsColor = "#0F172A";
      hairColor = "#1E1B18";
    } else if (category === "sis") {
      archetype = "cewek_modis";
      shirtColor = sisShirts[cIdx % sisShirts.length];
      pantsColor = "#1E293B";
      hairColor = "#3B241A";
    } else if (category === "kid") {
      archetype = "dino_kostum";
      shirtColor = kidShirts[cIdx % kidShirts.length];
      pantsColor = "#16A34A";
      hairColor = "#1E1B18";
    }

    registry.set(key, {
      id,
      key,
      displayName: raw,
      tokens: key.split(" ").filter(Boolean),
      category,
      orderIndex: orderIdx++,
      archetype,
      shirtColor,
      pantsColor,
      skinColor,
      hairColor,
    });
  }

  return registry;
}

function matchActorToSpeaker(actor: BlockyActorSpec, speakerName: string): number {
  const spKey = normalizeSpeakerKey(speakerName);
  const roleKey = normalizeSpeakerKey(String(actor.role || ""));
  if (!spKey) return 0;
  if (roleKey && roleKey === spKey) return 100;

  const spTokens = spKey.split(" ").filter(Boolean);
  const roleTokens = roleKey ? roleKey.split(" ").filter(Boolean) : [];

  // Shared distinctive proper-name token (e.g., "darmo", "ujang", "reno")
  const spDistinct = spTokens.filter((t) => !TITLE_STOPWORDS.has(t) && t.length >= 2);
  const roleDistinct = roleTokens.filter((t) => !TITLE_STOPWORDS.has(t) && t.length >= 2);
  if (spDistinct.some((t) => roleDistinct.includes(t))) return 80;

  // Same role category (e.g., speaker "Pak Darmo" matches AI actor role "bapak"/"ayah"; "Bang Ujang" matches "kurir")
  const spCat = classifySpeakerRole(spKey);
  const roleCat = classifySpeakerRole(roleKey);
  if (spCat !== "hero" && spCat === roleCat) return 40;

  // Soft match: "teman"/"sahabat"/"tetangga" actor matches courier_or_bro speaker only if no dedicated actor matched higher
  if (
    spCat === "courier_or_bro" &&
    /\b(teman|sahabat|tetangga|warga|sobat|kawan|bro|sohib|dito|budi|andi|reza)\b/.test(roleKey)
  ) {
    return 20;
  }

  // Regular/protagonist speaker matches "hero" / "protagonis" / "utama" / default unnamed actor
  if (
    spCat === "hero" &&
    (!roleKey || /\b(hero|utama|protagonis|aku|saya|gue|gw|kamu|tokoh)\b/.test(roleKey))
  ) {
    return 25;
  }

  return 0;
}

function inferFromScene(
  ctx: BlockyRenderContext,
  isPortrait = true
): Required<BlockyDirectorInput> & { actors: BlockyActorSpec[] } {
  const { scene, allScenes, sceneIndex, style, accentColor, character, director } = ctx;
  const text = getSceneText(scene);

  // 1. Resolve Environment with story-level anchor & carryover (prevents random indoor <-> outdoor jumping!)
  const rawEnv = String(director?.environment || "").toLowerCase();
  const environment = resolveConsistentEnvironment(allScenes, sceneIndex, scene, rawEnv);

  // 2. Resolve Mood consistently across scenes (prevents erratic day -> golden -> night -> day flashing!)
  const rawMood = String(director?.mood || scene.sceneMood || "auto").toLowerCase();
  const mood = resolveConsistentMood(allScenes, sceneIndex, scene, environment, rawMood);

  // 3. Resolve Hero Action & Expression & Prop accurately from scene.characterPose + visualAction + narasi
  const rawPosePreset = String(scene.characterPose || "").toLowerCase().trim();
  const poseHint = `${rawPosePreset && rawPosePreset !== "auto" ? rawPosePreset.replace(/_/g, " ") : ""} ${scene.visualAction || ""} ${text}`.toLowerCase();
  let heroAction: string = "bicara";
  let heroExpr: BlockyExpression = "bicara";
  let heroProp: BlockyPropId = "none";

  const hasExplicitPreset = Boolean(rawPosePreset && rawPosePreset !== "auto");
  if (hasExplicitPreset) {
    heroAction = rawPosePreset === "berdiri" ? "idle" : rawPosePreset;
  }

  // Story-level theme detection upfront so riding scenes mount actor cleanly onto bicycle/motorbike!
  const fullStoryText = (
    allScenes && allScenes.length > 0
      ? allScenes.map(getSceneText).join(" ")
      : text
  ).toLowerCase();
  const isBikeStory =
    /\b(sepeda ontel|ontel|gowes|digowes|menggowes|rantai|bel sepeda|naik sepeda|menaiki sepeda|sepeda tua|sepeda)\b/.test(
      fullStoryText
    ) && !/\bsepeda motor\b/.test(fullStoryText);
  const isMotorStory =
    /\b(sepeda motor|naik motor|motor matic|motornya|driver ojol|ojol|gojek|grab|beat|vario|nmax|scoopy|bonceng|helm|knalpot)\b/.test(
      fullStoryText
    );
  const isStoppedBesideVehicle =
    /\b(berhenti|turun dari|nuntun|menuntun|ban kempes|ban bocor|tambal|parkir|berdiri di samping|jalan kaki|kempis)\b/.test(
      text
    );
  const wantsRideBike =
    !isStoppedBesideVehicle &&
    (/\b(naik sepeda|naik ontel|menaiki sepeda|mengayuh|menggowes|kayuh|gowes|digowes|kretek|muter.*sepeda|berangkat.*sepeda|pulang.*sepeda|melaju.*sepeda)\b/.test(
      poseHint
    ) ||
      (isBikeStory &&
        /\b(berangkat|melaju|muter|jalan|bel sepeda|kring|menyusul|dari belakang|ke sekolah|pulang)\b/.test(text)));
  const wantsRideMotor =
    !isStoppedBesideVehicle &&
    (/\b(naik motor|mengendarai motor|bawa motor|gas motor|ngebut|bonceng|melaju.*motor|berangkat.*motor|pulang.*motor)\b/.test(
      poseHint
    ) ||
      (isMotorStory &&
        /\b(berangkat|melaju|muter|jalan|klakson|ke sekolah|ke kantor|pulang)\b/.test(text)));

  if (/\b(tutup muka|menutup muka|facepalm|menepuk dahi|tepok jidat|malu banget)\b/.test(poseHint)) {
    if (!hasExplicitPreset) heroAction = "tutup_muka";
    heroExpr = "malu";
  } else if (/\b(berkacak pinggang|tangan di pinggang|hands on hips|nyebelin|sombong)\b/.test(poseHint)) {
    if (!hasExplicitPreset) heroAction = "berkacak_pinggang";
    heroExpr = "bangga";
  } else if (/\b(angkat bahu|shrug|gak tau|entah|masa bodo)\b/.test(poseHint)) {
    if (!hasExplicitPreset) heroAction = "angkat_bahu";
    heroExpr = "bingung";
  } else if (/\b(gemetar|takut|merinding|ngeri|seram|ketakutan|tremble|scared)\b/.test(poseHint)) {
    if (!hasExplicitPreset) heroAction = "takut";
    heroExpr = "panik";
  } else if (/\b(kaget|syok|panik|astaga|waduh|terkejut|melongo|anjir|buset|shock)\b/.test(poseHint)) {
    if (!hasExplicitPreset) heroAction = "kaget";
    heroExpr = "kaget";
  } else if (/\b(marah|kesal|ngamuk|teriak|omelan|emosi|geram|bentak|sebel|angry)\b/.test(poseHint)) {
    if (!hasExplicitPreset) heroAction = "marah";
    heroExpr = "marah";
  } else if (/\b(nangis|menangis|air mata|cry)\b/.test(poseHint)) {
    if (!hasExplicitPreset) heroAction = "nangis";
    heroExpr = "sedih";
  } else if (/\b(sedih|kecewa|gagal|lemas|capek|pusing|menghela napas|sad)\b/.test(poseHint)) {
    if (!hasExplicitPreset) heroAction = "sedih";
    heroExpr = "sedih";
  } else if (/\b(tepuk tangan|bertepuk|applause|clap)\b/.test(poseHint)) {
    if (!hasExplicitPreset) heroAction = "tepuk_tangan";
    heroExpr = "senang";
  } else if (/\b(melompat|lompat|loncat|jump|hop)\b/.test(poseHint)) {
    if (!hasExplicitPreset) heroAction = "lompat";
    heroExpr = "senang";
  } else if (/\b(ketawa|tertawa|ngakak|senang|hore|berhasil|cuan|girang|bersorak|laugh)\b/.test(poseHint)) {
    if (!hasExplicitPreset) heroAction = "tertawa";
    heroExpr = "senang";
  } else if (/\b(melambai|dadah|halo|hai|permisi|wave)\b/.test(poseHint)) {
    if (!hasExplicitPreset) heroAction = "melambai";
    heroExpr = "senang";
  } else if (/\b(jempol|mantap|oke banget|sip|keren)\b/.test(poseHint)) {
    if (!hasExplicitPreset) heroAction = "jempol";
    heroExpr = "bangga";
  } else if (/\b(geleng|bukan|enggak|tidak mau|menolak|shake head)\b/.test(poseHint)) {
    if (!hasExplicitPreset) heroAction = "geleng";
    heroExpr = "curiga";
  } else if (/\b(angguk|mengangguk|setuju|iya bener|nod)\b/.test(poseHint)) {
    if (!hasExplicitPreset) heroAction = "mengangguk";
    heroExpr = "senang";
  } else if (/\b(mengendap|pelan pelan|sembunyi|sneak)\b/.test(poseHint)) {
    if (!hasExplicitPreset) heroAction = "mengendap";
    heroExpr = "curiga";
  } else if (/\b(duduk|sit)\b/.test(poseHint)) {
    if (!hasExplicitPreset) heroAction = "duduk";
    heroExpr = "normal";
  } else if (/\b(jongkok|crouch)\b/.test(poseHint)) {
    if (!hasExplicitPreset) heroAction = "jongkok";
    heroExpr = "curiga";
  } else if (/\b(ketuk|mengetuk|tok tok|knock)\b/.test(poseHint)) {
    if (!hasExplicitPreset) heroAction = "mengetuk";
    heroExpr = "curiga";
  } else if (/\b(lari|berlari|kabur|kejar|buru-buru|run)\b/.test(poseHint)) {
    if (!hasExplicitPreset) heroAction = "berlari";
    heroExpr = "kaget";
  } else if (/\b(jalan|berjalan|melangkah|pulang|pergi|walk)\b/.test(poseHint)) {
    if (!hasExplicitPreset) heroAction = "berjalan";
    heroExpr = "normal";
  } else if (/\b(serahkan|kasih|menerima|terima paket|ambil paket|pegang|membawa|bawa kardus|give|hold)\b/.test(poseHint)) {
    if (!hasExplicitPreset) heroAction = "pegang";
    heroExpr = "bicara";
  } else if (/\b(bisik|berbisik|rahasia|ssst|shh)\b/.test(poseHint)) {
    if (!hasExplicitPreset) heroAction = "bisik";
    heroExpr = "curiga";
  } else if (/\b(makan|minum|seruput|nyemil|suap|eat)\b/.test(poseHint)) {
    if (!hasExplicitPreset) heroAction = "makan";
    heroExpr = "senang";
  } else if (/\b(main hp|scroll|chat|wa|tiktok|notif|telepon|hape|hp)\b/.test(poseHint)) {
    if (!hasExplicitPreset) heroAction = "main_hp";
    heroExpr = "curiga";
    heroProp = "hp";
  } else if (/\b(garuk kepala|pusing mikir|bingung banget)\b/.test(poseHint)) {
    if (!hasExplicitPreset) heroAction = "garuk_kepala";
    heroExpr = "bingung";
  } else if (/\b(celingak|menoleh|mencari|lihat sekitar|look around)\b/.test(poseHint)) {
    if (!hasExplicitPreset) heroAction = "menoleh";
    heroExpr = "curiga";
  } else if (/\b(pikir|berpikir|bingung|curiga|aneh|misteri|kenapa|heran|think)\b/.test(poseHint)) {
    if (!hasExplicitPreset) heroAction = "berpikir";
    heroExpr = "curiga";
  } else if (/\b(nunjuk|menunjuk|tunjuk|lihat tuh|itu dia|point)\b/.test(poseHint)) {
    if (!hasExplicitPreset) heroAction = "nunjuk";
    heroExpr = "bicara";
  }

  // Tight, story-accurate prop inference — never attach random books/phones during walking/biking/clock scenes!
  if (heroProp === "none") {
    if (/\b(pegang uang|bawa uang|hitung uang|bayar uang|keluarkan uang|duit|dompet|kembalian)\b/.test(text)) heroProp = "uang";
    else if (/\b(mangkok|makan seblak|makan bakso|makan mie)\b/.test(text)) heroProp = "mangkok";
    else if (/\b(menyapu|bawa sapu|sapu halaman)\b/.test(text)) heroProp = "sapu";
    else if (/\b(minum kopi|gelas kopi|cangkir teh|minum teh)\b/.test(text)) heroProp = "kopi";
    else if (/\b(baca buku|pegang buku|bawa buku|buka buku)\b/.test(text)) heroProp = "buku";
    else if (/\b(paket|kardus|cod|kurir|antar paket|terima paket|kotak paket)\b/.test(text)) heroProp = "paket";
    else if (/\b(belanja|kresek|kantong belanja|sayuran|bawa belanjaan)\b/.test(text)) heroProp = "belanjaan";
    else if (/\b(galon|aqua|angkat galon|bawa galon)\b/.test(text)) heroProp = "galon";
    else if (/\b(payung|hujan|gerimis|kehujanan)\b/.test(text)) heroProp = "payung";
    else if (/\b(bola|sepak bola|futsal|tendang bola|main bola)\b/.test(text)) heroProp = "bola";
    else if (/\b(kunci|kunci motor|kunci rumah|gantungan kunci)\b/.test(text)) heroProp = "kunci";
    else if (/\b(pegang kado|bawa kado|hadiah)\b/.test(text)) heroProp = "kado";
    else if (/\b(main hp|pegang hp|lihat hp|cek hp|buka hp|telepon|chat di hp)\b/.test(text)) heroProp = "hp";
  }
  // Avoid weird floating book/phone when character is clearly riding/biking/driving/cheering/waving/checking wrist
  if (/\b(sepeda|ontel|gowes|digowes|motor|matic|ojol|mobil|jam enam|jam tujuh|jam delapan|gerbang|melambai|kaget|tutup muka)\b/.test(text)) {
    if (heroProp === "buku" || heroProp === "hp") heroProp = "none";
  }

  // Story-level uniform/car/cart detection (isBikeStory & isMotorStory already resolved above)
  const isSchoolStory =
    /\b(sekolah|berangkat sekolah|ke sekolah|pulang sekolah|ketua kelas|teman sekelas|anak kelas|gerbang|seragam|ujian|guru|murid|siswa|smp|sma|sd)\b/.test(
      fullStoryText
    );
  const detectedUniform: "sd" | "smp" | "sma" =
    /\b(sd|merah putih|bocil)\b/.test(fullStoryText)
      ? "sd"
      : /\b(sma|smk|putih abu)\b/.test(fullStoryText)
        ? "sma"
        : "smp";
  const isOjolStory = /\b(ojol|gojek|grab|ojek online|driver)\b/.test(fullStoryText);
  const isCarStory = /\b(mobil|nyetir|setir|sedan|angkot|taksi|suv|parkir mobil)\b/.test(fullStoryText);
  const isCartStory = /\b(gerobak|tukang bakso|mie ayam|gorengan|ketoprak|siomay|nasi goreng gerobak)\b/.test(fullStoryText);
  const isRustyBikeStory = /\b(ontel|tua|berkarat|karat|kretek)\b/.test(fullStoryText);
  const flatAlreadyOccurred = (() => {
    if (!isBikeStory && !isMotorStory) return false;
    if (!allScenes || allScenes.length === 0) return /\b(kempes|bocor|nuntun|tambal)\b/.test(text);
    for (let i = 0; i <= Math.min(sceneIndex, allScenes.length - 1); i++) {
      const sTxt = getSceneText(allScenes[i]);
      if (/\b(sudah ditambal|udah ditambal|normal lagi)\b/.test(sTxt)) return false;
      if (/\b(kempes|bocor|nuntun)\b/.test(sTxt)) return true;
    }
    return false;
  })();

  if (!hasExplicitPreset) {
    if (wantsRideBike && !flatAlreadyOccurred) {
      heroAction = "naik_sepeda";
      if (heroExpr === "normal") heroExpr = "senang";
    } else if (wantsRideMotor && !flatAlreadyOccurred) {
      heroAction = "naik_motor";
      if (heroExpr === "normal") heroExpr = "senang";
    }
  }

  // 4. Story-level Cast Registry & Guaranteed Speaker-to-Character Matching
  const speakerRaw = String(scene.speakerName || "").trim();
  const speakerKey = normalizeSpeakerKey(speakerRaw);
  const castRegistry = buildStoryCastRegistry(allScenes, character, speakerRaw);
  let resolvedSpeakingIdx = 0;

  let actors: BlockyActorSpec[];
  if (Array.isArray(director?.actors) && director.actors.length > 0) {
    actors = director.actors.map((a, idx) => {
      const roleStr = String(a.role || "").trim();
      const roleCat = classifySpeakerRole(roleStr);
      // Match actor against locked storyCastRegistry so colors/hair stay consistent across scenes
      let regEntry: StoryCastEntry | undefined;
      let regBestScore = 0;
      castRegistry.forEach((entry) => {
        const sc = matchActorToSpeaker(a, entry.displayName);
        if (sc > regBestScore) {
          regBestScore = sc;
          regEntry = entry;
        }
      });
      const fallbackArchetype: CharacterArchetype | "dino_kostum" =
        regEntry?.archetype ||
        (idx === 0 && character ? character.archetype : undefined) ||
        (roleCat === "mom"
          ? "cewek_berhijab"
          : roleCat === "dad"
            ? "cowok_muslim"
            : roleCat === "courier_or_bro"
              ? "cowok_berjaket"
              : roleCat === "sis"
                ? "cewek_modis"
                : roleCat === "kid"
                  ? "dino_kostum"
                  : "cowok_biasa");
      return {
        ...a,
        id: a.id || regEntry?.id || (idx === 0 && character?.id === "blocky_3d_cowok_santai" ? character.id : undefined),
        role: roleStr || regEntry?.displayName || (idx === 0 ? "hero" : `teman_${idx}`),
        archetype: a.archetype || fallbackArchetype,
        shirtColor:
          a.shirtColor ||
          regEntry?.shirtColor ||
          (idx === 0 && character ? character.primaryColor : undefined) ||
          (roleCat === "mom" ? "#EC4899" : roleCat === "dad" ? "#EA580C" : roleCat === "courier_or_bro" ? "#16A34A" : roleCat === "kid" ? "#22C55E" : "#0EA5E9"),
        pantsColor:
          a.pantsColor ||
          regEntry?.pantsColor ||
          (idx === 0 && character ? character.secondaryColor : undefined) ||
          "#1E293B",
        skinColor:
          a.skinColor ||
          regEntry?.skinColor ||
          (idx === 0 && character ? character.skinColor : undefined) ||
          "#F3C6A5",
        hairColor:
          a.hairColor ||
          regEntry?.hairColor ||
          (idx === 0 && character ? character.hairOrHeadwearColor : undefined) ||
          (roleCat === "mom" ? "#F43F5E" : "#1E1B18"),
      };
    });

    if (speakerKey) {
      // NEVER blindly trust hardcoded director.speakingActorIndex: 0!
      // Always match the active VO/subtitle speakerName against the actors on screen.
      let bestIdx = -1;
      let bestScore = 0;
      actors.forEach((a, idx) => {
        const sc = matchActorToSpeaker(a, speakerRaw);
        if (sc > bestScore) {
          bestScore = sc;
          bestIdx = idx;
        }
      });

      if (bestIdx >= 0 && bestScore > 0) {
        resolvedSpeakingIdx = bestIdx;
      } else {
        // AI @advanced code didn't even include the active speaker in frame — inject locked cast profile!
        const spEntry = castRegistry.get(speakerKey);
        const injectedActor: BlockyActorSpec = spEntry
          ? {
              id: spEntry.id,
              role: spEntry.displayName,
              archetype: spEntry.archetype,
              shirtColor: spEntry.shirtColor,
              pantsColor: spEntry.pantsColor,
              skinColor: spEntry.skinColor,
              hairColor: spEntry.hairColor,
              action: heroAction === "berpikir" ? "bicara" : heroAction,
              expression: heroExpr === "normal" ? "bicara" : heroExpr,
              prop: heroProp,
            }
          : {
              role: speakerRaw,
              archetype: classifySpeakerRole(speakerRaw) === "dad" ? "cowok_muslim" : classifySpeakerRole(speakerRaw) === "mom" ? "cewek_berhijab" : "cowok_berjaket",
              shirtColor: classifySpeakerRole(speakerRaw) === "dad" ? "#EA580C" : classifySpeakerRole(speakerRaw) === "mom" ? "#EC4899" : "#16A34A",
              pantsColor: "#1E293B",
              skinColor: "#F3C6A5",
              hairColor: "#1E1B18",
              action: "bicara",
              expression: "bicara",
              prop: "none",
            };
        if (actors.length < 3) {
          actors.push(injectedActor);
          resolvedSpeakingIdx = actors.length - 1;
        } else {
          // Keep slot 0 (usually protagonist) and swap slot 2 for the actual active speaker
          actors[2] = injectedActor;
          resolvedSpeakingIdx = 2;
        }
      }
    } else if (
      typeof director?.speakingActorIndex === "number" &&
      director.speakingActorIndex >= 0 &&
      director.speakingActorIndex < actors.length
    ) {
      resolvedSpeakingIdx = director.speakingActorIndex;
    }

    // Keep left/right continuity across scenes by sorting actors via canonical castRegistry order
    if (actors.length >= 2 && castRegistry.size > 0) {
      const speakerRef = actors[resolvedSpeakingIdx];
      const getOrder = (a: BlockyActorSpec, fallbackIdx: number): number => {
        let bestOrder = 100 + fallbackIdx;
        let bestSc = 0;
        castRegistry.forEach((entry) => {
          const sc = matchActorToSpeaker(a, entry.displayName);
          if (sc > bestSc) {
            bestSc = sc;
            bestOrder = entry.orderIndex;
          }
        });
        return bestOrder;
      };
      actors = actors
        .map((a, idx) => ({ a, ord: getOrder(a, idx) }))
        .sort((x, y) => x.ord - y.ord)
        .map((item) => item.a);
      const newIdx = actors.indexOf(speakerRef);
      if (newIdx >= 0) resolvedSpeakingIdx = newIdx;
    }
  } else if (castRegistry.size > 0 && speakerKey && castRegistry.has(speakerKey)) {
    // Smart auto-cast powered by storyCastRegistry: speaker on screen ALWAYS matches VO + subtitle!
    const activeEntry = castRegistry.get(speakerKey)!;
    const selectedEntries = new Map<string, StoryCastEntry>();
    selectedEntries.set(activeEntry.key, activeEntry);

    // Add any other registered speakers explicitly mentioned in the current scene text
    const sceneTextLower = text.toLowerCase();
    castRegistry.forEach((entry) => {
      if (selectedEntries.size >= 3) return;
      if (selectedEntries.has(entry.key)) return;
      const tokens = entry.tokens.filter((t) => !TITLE_STOPWORDS.has(t) && t.length >= 3);
      const fullRegex = new RegExp(`\\b${escapeRegex(entry.key)}\\b`, "i");
      const tokenHit = tokens.some((tok) => new RegExp(`\\b${escapeRegex(tok)}\\b`, "i").test(sceneTextLower));
      if (fullRegex.test(sceneTextLower) || tokenHit) {
        selectedEntries.set(entry.key, entry);
      }
    });

    // If only the speaker is selected in a multi-character story, include their conversation partner (prev/next speaker)
    if (selectedEntries.size === 1 && castRegistry.size > 1 && allScenes && allScenes.length > 1) {
      const neighborOffsets = [-1, 1, -2, 2];
      for (const off of neighborOffsets) {
        const ni = sceneIndex + off;
        if (ni < 0 || ni >= allScenes.length) continue;
        const nKey = normalizeSpeakerKey(String(allScenes[ni]?.speakerName || ""));
        if (nKey && nKey !== activeEntry.key && castRegistry.has(nKey)) {
          selectedEntries.set(nKey, castRegistry.get(nKey)!);
          break;
        }
      }
      // Fallback: pick the first other speaker in the story
      if (selectedEntries.size === 1) {
        for (const entry of castRegistry.values()) {
          if (entry.key !== activeEntry.key) {
            selectedEntries.set(entry.key, entry);
            break;
          }
        }
      }
    }

    const orderedEntries = Array.from(selectedEntries.values()).sort((a, b) => a.orderIndex - b.orderIndex);
    actors = orderedEntries.map((entry) => {
      const isSp = entry.key === activeEntry.key;
      const spAction: BlockyAction | string =
        heroAction === "berpikir" ? "bicara" : heroAction;
      return {
        id: entry.id,
        role: entry.displayName,
        archetype: entry.archetype,
        shirtColor: entry.shirtColor,
        pantsColor: entry.pantsColor,
        skinColor: entry.skinColor,
        hairColor: entry.hairColor,
        x: 0,
        z: 0.14,
        rotY: 0.12,
        action: isSp ? spAction : "idle",
        expression: isSp ? (heroExpr === "normal" ? "bicara" : heroExpr) : heroExpr === "kaget" ? "kaget" : "curiga",
        prop: isSp ? heroProp : entry.category === "dad" ? "kopi" : "none",
      };
    });
    resolvedSpeakingIdx = Math.max(
      0,
      orderedEntries.findIndex((e) => e.key === activeEntry.key)
    );
  } else {
    // Legacy auto-cast fallback (when no speakerName exists anywhere in the script)
    const heroRoleFromPreset: BlockyRoleId =
      character?.id === "blocky_3d_ibu"
        ? "ibu"
        : character?.id === "blocky_3d_bapak"
          ? "ayah"
          : character?.archetype === "dino_kostum"
            ? "dino"
            : character?.id === "blocky_3d_cewek_modis"
              ? "kakak"
              : "hero";

    const heroActor: BlockyActorSpec = {
      id: character?.id,
      role: heroRoleFromPreset,
      archetype: character?.archetype || "cowok_biasa",
      shirtColor: character?.primaryColor || "#0EA5E9",
      pantsColor: character?.secondaryColor || "#1E293B",
      skinColor: character?.skinColor || "#F3C6A5",
      hairColor: character?.hairOrHeadwearColor || "#1E1B18",
      x: 0,
      z: 0.2,
      rotY: 0.14,
      action: heroAction,
      expression: heroExpr,
      prop: heroProp,
    };

    const speakerLower = speakerRaw.toLowerCase();
    const mentionsMom = /\b(ibu|bu|mama|mamah|emak|bunda|tante|nenek)\b/.test(text) || /\b(ibu|bu|mama|mamah|emak|bunda|tante|nenek)\b/.test(speakerLower);
    const mentionsDad = /\b(ayah|bapak|pak|darmo|abah|papa|om|kakek|haji|ustadz)\b/.test(text) || /\b(ayah|bapak|pak|darmo|abah|papa|om|kakek|haji|ustadz)\b/.test(speakerLower);
    const mentionsDino = /\b(dino|kostum|adik|bocil)\b/.test(text) || /\b(dino|adik|bocil)\b/.test(speakerLower);
    const mentionsSis = /\b(kakak|kak|mbak|rani|dina|cewek|teman|sahabat|dito|bos|bang|mas|kang|mang|kurir|ojek|satpam|ujang)\b/.test(text) || /\b(kakak|kak|mbak|rani|dina|teman|dito|bos|bang|mas|kang|mang|kurir|ojek|satpam|ujang)\b/.test(speakerLower);

    const isMomSpeaker = /\b(ibu|bu|mama|mamah|emak|bunda|tante|nenek)\b/.test(speakerLower);
    const isDadSpeaker = /\b(ayah|bapak|pak|darmo|abah|papa|om|kakek|haji|ustadz)\b/.test(speakerLower);
    const isDinoSpeaker = /\b(dino|adik|bocil)\b/.test(speakerLower);
    const isSisSpeaker = /\b(kakak|kak|mbak|rani|dina|teman|dito|bos|bang|mas|kang|mang|kurir|ojek|satpam|ujang)\b/.test(speakerLower);

    const cast: BlockyActorSpec[] = [heroActor];
    if (mentionsMom) {
      cast.push({
        role: isMomSpeaker && speakerRaw ? speakerRaw : "ibu",
        archetype: "cewek_berhijab",
        shirtColor: "#EC4899",
        pantsColor: "#4C1D95",
        hairColor: "#F43F5E",
        action: isMomSpeaker ? (heroAction === "marah" ? "marah" : "bicara") : "berpikir",
        expression: isMomSpeaker ? (heroExpr === "normal" ? "bicara" : heroExpr) : "curiga",
        prop: /\bmasak|dapur|sapu\b/.test(text) ? "sapu" : "none",
      });
      if (isMomSpeaker) resolvedSpeakingIdx = cast.length - 1;
    }
    if (mentionsDad && cast.length < 3) {
      cast.push({
        role: isDadSpeaker && speakerRaw ? speakerRaw : "ayah",
        archetype: "cowok_muslim",
        shirtColor: "#EA580C",
        pantsColor: "#1E293B",
        hairColor: "#111827",
        action: isDadSpeaker ? (heroAction === "kaget" ? "kaget" : "bicara") : "berpikir",
        expression: isDadSpeaker ? (heroExpr === "normal" ? "bicara" : heroExpr) : "curiga",
        prop: "kopi",
      });
      if (isDadSpeaker) resolvedSpeakingIdx = cast.length - 1;
    }
    if (mentionsDino && cast.length < 3) {
      cast.push({
        role: isDinoSpeaker && speakerRaw ? speakerRaw : "dino",
        archetype: "dino_kostum",
        shirtColor: "#22C55E",
        pantsColor: "#16A34A",
        action: isDinoSpeaker ? "bicara" : heroAction === "kaget" ? "tertawa" : "melambai",
        expression: isDinoSpeaker ? (heroExpr === "normal" ? "bicara" : heroExpr) : "senang",
      });
      if (isDinoSpeaker) resolvedSpeakingIdx = cast.length - 1;
    }
    if (mentionsSis && cast.length < 3) {
      const isMaleFriend = /\b(dito|bos|budi|andi|reza|bang|mas|kang|mang|kurir|ojek|satpam|ujang)\b/.test(`${text} ${speakerLower}`);
      cast.push({
        role: isSisSpeaker && speakerRaw ? speakerRaw : isMaleFriend ? "kurir" : "kakak",
        archetype: isMaleFriend ? "cowok_berjaket" : "cewek_modis",
        shirtColor: isMaleFriend ? "#16A34A" : "#F59E0B",
        pantsColor: "#0F172A",
        hairColor: "#3B241A",
        action: isSisSpeaker ? "bicara" : "idle",
        expression: isSisSpeaker ? (heroExpr === "normal" ? "bicara" : heroExpr) : "senang",
      });
      if (isSisSpeaker) resolvedSpeakingIdx = cast.length - 1;
    }

    if (speakerRaw && resolvedSpeakingIdx > 0) {
      heroActor.action =
        heroAction === "kaget" ||
        heroAction === "sedih" ||
        heroAction === "naik_sepeda" ||
        heroAction === "naik_motor"
          ? heroAction
          : "idle";
      heroActor.expression = heroExpr === "kaget" || heroExpr === "sedih" || heroExpr === "marah" ? heroExpr : "curiga";
    } else if (speakerRaw && resolvedSpeakingIdx === 0 && heroActor.action === "idle") {
      heroActor.action = "bicara";
      heroActor.expression = heroExpr === "normal" ? "bicara" : heroExpr;
    }
    actors = cast;
  }

  // Strictly guarantee ONLY the active speaker talks; non-speakers never flap mouths or hold "bicara" pose!
  if (actors.length > 0) {
    resolvedSpeakingIdx = Math.min(Math.max(0, resolvedSpeakingIdx), actors.length - 1);
    actors.forEach((a, idx) => {
      if (idx === resolvedSpeakingIdx) {
        if (speakerRaw && (a.action === "idle" || a.action === "berpikir" || !a.action)) {
          a.action = "bicara";
        }
        if (speakerRaw && (!a.expression || a.expression === "normal")) {
          a.expression = "bicara";
        }
      } else {
        // Contextual listener reaction poses so non-speaking actors feel alive in the scene!
        if (a.action === "bicara" || !a.action || a.action === "idle") {
          if (heroAction === "marah") {
            a.action = "takut";
            a.expression = "panik";
          } else if (heroAction === "kaget" || heroAction === "takut") {
            a.action = "berpikir";
            a.expression = "bingung";
          } else if (heroAction === "tertawa" || heroAction === "lompat" || heroAction === "tepuk_tangan") {
            a.action = "mengangguk";
            a.expression = "senang";
          } else {
            a.action = "idle";
            if (!a.expression || a.expression === "bicara") a.expression = "curiga";
          }
        }
        if (a.expression === "bicara") a.expression = "curiga";
      }
    });
  }

  // Enforce clean non-overlapping separation AND conversational facing-each-other rotY for ALL 2+ actor scenes
  // (including AI @advanced director.actors where actors sometimes overlap or face the same side!)
  const anyActorHasVehicle = isBikeStory || isMotorStory || isCarStory || isCartStory || actors.some((a) => Boolean(a.bike || (a.vehicle && a.vehicle !== "none")));
  if (actors.length === 1) {
    if (
      (actors[0].action === "naik_sepeda" || actors[0].action === "naik_motor" || wantsRideBike || wantsRideMotor) &&
      Math.abs(actors[0].rotY ?? 0) < 0.35
    ) {
      // Crisp 3/4 side-front angle when riding solo so BOTH full bike profile & character face read clearly!
      actors[0].rotY = sceneIndex % 2 === 0 ? 0.62 : -0.62;
    }
  } else if (actors.length === 2) {
    const minSep = anyActorHasVehicle ? (isPortrait ? 1.85 : 2.38) : isPortrait ? 1.56 : 2.12;
    const ax0 = Number.isFinite(actors[0].x) ? Number(actors[0].x) : -minSep * 0.5;
    const ax1 = Number.isFinite(actors[1].x) ? Number(actors[1].x) : minSep * 0.5;
    const leftIdx = ax0 <= ax1 ? 0 : 1;
    const rightIdx = leftIdx === 0 ? 1 : 0;
    const mid = (ax0 + ax1) * 0.5;
    const halfGap = Math.max(minSep * 0.5, Math.abs(ax1 - ax0) * 0.5);
    actors[leftIdx].x = mid - halfGap;
    actors[rightIdx].x = mid + halfGap;
    // Keep Z close so shadows don't drape across partner's face
    actors[leftIdx].z = 0.12;
    actors[rightIdx].z = 0.08;
    // Force crisp conversational 3/4 facing-each-other angles so 2 characters genuinely talk to each other!
    actors[leftIdx].rotY = isPortrait ? 0.68 : 0.72;
    actors[rightIdx].rotY = isPortrait ? -0.68 : -0.72;
  } else if (actors.length >= 3) {
    const spread = isPortrait ? 1.18 : 1.52;
    const order = [0, 1, 2].sort(
      (i, j) => (Number(actors[i].x) || 0) - (Number(actors[j].x) || 0)
    );
    actors[order[0]].x = -spread;
    actors[order[0]].z = 0.18;
    actors[order[0]].rotY = isPortrait ? 0.58 : 0.64;
    actors[order[1]].x = 0;
    actors[order[1]].z = -0.46;
    actors[order[1]].rotY =
      resolvedSpeakingIdx === order[0]
        ? -0.28
        : resolvedSpeakingIdx === order[2]
          ? 0.28
          : 0;
    actors[order[2]].x = spread;
    actors[order[2]].z = 0.18;
    actors[order[2]].rotY = isPortrait ? -0.58 : -0.64;
  }

  // Apply automatic school uniform, backpack, helmet & vehicles (bicycle, motorbike/ojol, car, cart) when the story calls for them!
  const isOutdoorScene =
    environment === "jalan" ||
    environment === "gang" ||
    environment === "teras" ||
    environment === "sekolah" ||
    environment === "warung" ||
    environment === "pos_ronda";
  if (isSchoolStory || isBikeStory || isMotorStory || isCarStory || isCartStory) {
    const bpColors = ["#1D4ED8", "#0F766E", "#DC2626"];
    actors.forEach((a, idx) => {
      const cat = classifySpeakerRole(String(a.role || ""));
      const isAdult = cat === "dad" || cat === "mom" || cat === "courier_or_bro";
      if (isSchoolStory && !isAdult) {
        if (!a.uniform || a.uniform === "none") a.uniform = detectedUniform;
        if (a.backpack === undefined) a.backpack = bpColors[idx % bpColors.length];
      }
      if (isOutdoorScene) {
        if (isBikeStory && a.bike === undefined && (!a.vehicle || a.vehicle === "none")) {
          const isHeroBike = idx === 0;
          const bikeMode: "normal" | "flat" | "rusty" | "rusty_flat" =
            isHeroBike && flatAlreadyOccurred
              ? isRustyBikeStory
                ? "rusty_flat"
                : "flat"
              : isRustyBikeStory
                ? "rusty"
                : "normal";
          a.bike = bikeMode;
        } else if (isMotorStory && (!a.vehicle || a.vehicle === "none") && idx === 0) {
          a.vehicle = isOjolStory ? "ojol" : "motor";
          if (flatAlreadyOccurred) a.vehicleFlat = true;
          if (a.helmet === undefined) a.helmet = isOjolStory ? "#16A34A" : "#DC2626";
        } else if (isCarStory && (!a.vehicle || a.vehicle === "none") && idx === 0) {
          a.vehicle = "mobil";
        } else if (isCartStory && (!a.vehicle || a.vehicle === "none") && idx === 0) {
          a.vehicle = "gerobak";
        }
        // Always mount hero ON the bicycle / motorbike whenever the script describes actively riding (even if bike was preset)
        if (idx === 0 && !flatAlreadyOccurred) {
          const canOverride = !a.action || a.action === "idle" || a.action === "bicara" || a.action === "berjalan" || a.action === "berlari";
          if (wantsRideBike && (a.bike || a.vehicle === "sepeda") && canOverride) {
            a.action = "naik_sepeda";
          } else if (wantsRideMotor && (a.vehicle === "motor" || a.vehicle === "ojol") && canOverride) {
            a.action = "naik_motor";
          }
        }
      }
      // Keep hand clear when actively riding/driving/pushing vehicles
      if ((isBikeStory || isMotorStory || isCarStory) && (a.prop === "buku" || a.prop === "hp")) {
        a.prop = "none";
      }
    });
  }

  // 5. Camera framing — ALWAYS prefer wide for multi-actor short-story scenes so nobody clips or overlaps!
  const rawCam = String(director?.camera || scene.camera || "auto").toLowerCase();
  let cameraShot: BlockyCameraShot = actors.length > 1 ? "wide" : sceneIndex % 2 === 0 ? "wide" : "full";
  if (actors.length > 1) {
    // Keep multi-character frames cleanly wide/full so all actors + background read without cropping
    if (rawCam === "shake") cameraShot = "shake";
    else if (rawCam === "pan_left" || rawCam === "pan-left") cameraShot = "pan_left";
    else if (rawCam === "pan_right" || rawCam === "pan-right") cameraShot = "pan_right";
    else cameraShot = "wide";
  } else if (rawCam === "closeup" || rawCam === "crash") {
    cameraShot = rawCam === "crash" ? "crash" : "closeup";
  } else if (rawCam === "extreme") {
    cameraShot = "extreme";
  } else if (rawCam === "wide" || rawCam === "pull") cameraShot = "wide";
  else if (rawCam === "full") cameraShot = "full";
  else if (rawCam === "medium") cameraShot = "medium";
  else if (rawCam === "over_shoulder") cameraShot = "over_shoulder";
  else if (rawCam === "low_angle" || rawCam === "tilt-up") cameraShot = "low_angle";
  else if (rawCam === "shake") cameraShot = "shake";
  else if (rawCam === "orbit") cameraShot = "orbit";
  else if (rawCam === "pan_left" || rawCam === "pan-left") cameraShot = "pan_left";
  else if (rawCam === "pan_right" || rawCam === "pan-right") cameraShot = "pan_right";
  else if (rawCam === "push") cameraShot = "push";
  else if (heroAction === "kaget" || heroAction === "marah") cameraShot = actors.length > 1 ? "full" : "medium";
  else if (sceneIndex % 3 === 1) cameraShot = "medium";

  return {
    environment,
    mood,
    camera: cameraShot,
    actors,
    accentColor: director?.accentColor || accentColor || style.accentColor || "#FACC15",
    secondaryColor: director?.secondaryColor || style.secondaryColor || "#22C55E",
    cameraFocusX: director?.cameraFocusX ?? 0,
    cameraFocusY: director?.cameraFocusY ?? 1.04,
    cameraFocusZ: director?.cameraFocusZ ?? 0.1,
    speakingActorIndex: resolvedSpeakingIdx,
  };
}

export function renderBlocky3dFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  renderData: BlockyRenderContext
): boolean {
  const eng = getEngine();
  if (!eng || eng.contextLost) return false;

  const { progress, globalTime, sceneIndex } = renderData;
  const t = Math.max(0, progress) * Math.max(1, Number(renderData.scene.durationSec) || 4);
  const dur = Math.max(1, Number(renderData.scene.durationSec) || 4);

  // Target WebGL canvas dimensions (capped for software WebGL, crisp 1080x1920 on hardware GPU)
  const maxDim = eng.isSoftwareGl ? 640 : 1280;
  const scaleDown = Math.max(w, h) > maxDim ? maxDim / Math.max(w, h) : 1;
  const rw = Math.max(160, Math.round(w * scaleDown));
  const rh = Math.max(160, Math.round(h * scaleDown));

  const aspect = rw / rh;
  const isPortrait = aspect < 0.85;
  const spec = inferFromScene(renderData, isPortrait);

  if (eng.glCanvas.width !== rw || eng.glCanvas.height !== rh) {
    eng.renderer.setSize(rw, rh, false);
  }

  const threeScene = eng.scene;
  const { id: resolvedMoodId, cfg: moodCfg } = resolveMoodConfig(spec.mood);

  if (!(threeScene.background instanceof THREE.Color)) {
    threeScene.background = new THREE.Color(moodCfg.sky);
  } else {
    threeScene.background.set(moodCfg.sky);
  }
  const isWideOutdoorEnv =
    spec.environment === "jalan" ||
    spec.environment === "gang" ||
    spec.environment === "sekolah" ||
    spec.environment === "warung" ||
    spec.environment === "pos_ronda";
  const fogNear = isWideOutdoorEnv ? moodCfg.fogNear + 2 : moodCfg.fogNear;
  const fogFar = isWideOutdoorEnv ? moodCfg.fogFar + 10 : moodCfg.fogFar;
  if (!(threeScene.fog instanceof THREE.Fog)) {
    threeScene.fog = new THREE.Fog(moodCfg.fogColor, fogNear, fogFar);
  } else {
    threeScene.fog.color.set(moodCfg.fogColor);
    threeScene.fog.near = fogNear;
    threeScene.fog.far = fogFar;
  }

  // Soft 3-step cel-shaded pastel diorama lighting rig
  eng.hemiLight.color.set(moodCfg.hemiSky);
  eng.hemiLight.groundColor.set(moodCfg.hemiGround);
  eng.hemiLight.intensity = moodCfg.hemiIntensity;

  eng.keyLight.color.set(moodCfg.keyColor);
  eng.keyLight.intensity = moodCfg.keyIntensity;
  eng.keyLight.position.set(moodCfg.keyPos[0], moodCfg.keyPos[1], moodCfg.keyPos[2]);

  eng.rimLight.color.set(resolvedMoodId === "day" || resolvedMoodId === "interior" ? "#FFF7E6" : spec.accentColor);
  eng.rimLight.intensity = moodCfg.rimIntensity;

  // Reuse cached environment stage per (env | legacyMood | accent | secondary)
  const envKey = `${spec.environment}|${moodCfg.legacyStageMood}|${spec.accentColor}|${spec.secondaryColor}`;
  if (eng.activeEnvKey !== envKey) {
    if (eng.activeEnvKey) {
      const prevEnv = eng.envCache.get(eng.activeEnvKey);
      if (prevEnv) prevEnv.group.visible = false;
    }
    let envEntry = eng.envCache.get(envKey);
    if (!envEntry) {
      // Keep cache small (max 8 environment presets) to stay lean on memory
      if (eng.envCache.size >= 8) {
        const oldestKey = eng.envCache.keys().next().value;
        if (oldestKey) {
          const oldEntry = eng.envCache.get(oldestKey);
          if (oldEntry) {
            threeScene.remove(oldEntry.group);
            oldEntry.group.traverse((obj) => {
              if (obj instanceof THREE.Mesh) {
                if (obj.geometry instanceof THREE.PlaneGeometry && !obj.userData?.cachedGeo) obj.geometry.dispose();
                if (obj.material instanceof THREE.Material && obj.material.userData?.disposePerFrame) {
                  obj.material.dispose();
                }
              }
            });
          }
          eng.envCache.delete(oldestKey);
        }
      }
      const group = buildEnvironmentSet(
        eng,
        spec.environment as BlockyEnvId,
        moodCfg.legacyStageMood,
        spec.accentColor,
        spec.secondaryColor,
        globalTime
      );
      const animatedBars: { mesh: THREE.Mesh; phase: number }[] = [];
      group.traverse((obj) => {
        if (obj instanceof THREE.Mesh && typeof obj.userData?.studioBarPhase === "number") {
          animatedBars.push({ mesh: obj, phase: obj.userData.studioBarPhase });
        }
      });
      threeScene.add(group);
      envEntry = { group, animatedBars };
      eng.envCache.set(envKey, envEntry);
    }
    envEntry.group.visible = true;
    eng.activeEnvKey = envKey;
  }

  // Animate dynamic studio light bars without rebuilding the environment
  const activeEnv = eng.envCache.get(eng.activeEnvKey);
  if (activeEnv && activeEnv.animatedBars.length > 0) {
    for (let i = 0; i < activeEnv.animatedBars.length; i++) {
      const b = activeEnv.animatedBars[i];
      b.mesh.position.y = 1.65 + Math.sin(globalTime * 1.5 + b.phase) * 0.08;
    }
  }

  // Build and pose actors inside reusable actorsGroup
  const actorsGroup = eng.actorsGroup;
  const actors = spec.actors.slice(0, 3);
  // Crisp brief natural blink (only flashes ~1–2 frames every ~4s, never sleepy long closes!)
  const blinkWave = Math.sin(globalTime * 1.65 + sceneIndex * 2.3);
  const blinkAmt = blinkWave > 0.988 ? 1 : 0;

  const sceneTextLower = getSceneText(renderData.scene);
  const isMovingScene = /\b(muter|berangkat|jalan|berjalan|lari|berlari|gowes|digowes|melangkah|menuju|pulang|pergi)\b/.test(sceneTextLower);
  const isFriendArriving =
    actors.length >= 2 &&
    /\b(tiba-tiba|datang|muncul|dari belakang|menyusul|ternyata itu|bel sepeda)\b/.test(sceneTextLower);

  actors.forEach((actorSpec, idx) => {
    const hasDialogueSpeaker = Boolean(renderData.scene.speakerName?.trim());
    const isSpeaking =
      idx === spec.speakingActorIndex &&
      (hasDialogueSpeaker ||
        actorSpec.action === "bicara" ||
        actorSpec.action === "marah" ||
        actorSpec.expression === "bicara");
    const mouthOpen = isSpeaking ? Math.abs(Math.sin(globalTime * 14.5 + idx)) * 0.9 : 0;
    const avgGroupX =
      actors.length > 0
        ? actors.reduce((sum, a) => sum + (a.x ?? 0), 0) / actors.length
        : 0;
    const ax = actorSpec.x ?? 0;
    const gazeX =
      actors.length > 1
        ? ax < avgGroupX - 0.15
          ? 0.45
          : ax > avgGroupX + 0.15
            ? -0.45
            : Math.sin(globalTime * 1.4 + idx) * 0.16
        : Math.sin(globalTime * 1.3 + idx) * 0.18;

    // Smooth walk-in / ride-in entry for newly arriving 2nd/3rd character (eliminates abrupt pop-in!)
    const enterEase =
      isFriendArriving && idx > 0
        ? 1 - Math.pow(1 - Math.min(1, progress / 0.36), 3)
        : 1;
    const entrySlideX =
      isFriendArriving && idx > 0
        ? (ax >= 0 ? 1 : -1) * (1 - enterEase) * 2.35
        : 0;
    const finalX = ax + entrySlideX;
    const finalZ = actorSpec.z ?? 0;

    const rig = buildBlockyActor(eng, actorSpec, idx, mouthOpen, blinkAmt, gazeX);
    const sc = actorSpec.scale ?? 1;
    const rideRotY = actorSpec.rotY ?? 0.62;
    rig.root.scale.set(sc, sc, sc);

    const vehicleType = actorSpec.vehicle && actorSpec.vehicle !== "none" ? actorSpec.vehicle : null;
    const hasBike = Boolean(actorSpec.bike || vehicleType === "sepeda");
    const hasMotor = vehicleType === "motor" || vehicleType === "ojol";

    const activeAction =
      isFriendArriving && idx > 0 && enterEase < 0.92
        ? hasBike
          ? "naik_sepeda"
          : hasMotor
            ? "naik_motor"
            : "berjalan"
        : String(actorSpec.action || "idle");
    const activeActionLower = activeAction.toLowerCase().trim();
    const isRidingThisBike = activeActionLower === "naik_sepeda" && hasBike;
    const isRidingThisMotor = activeActionLower === "naik_motor" && hasMotor;

    // Gentle forward cruise drift when solo rider is actively pedaling / cruising
    const cruiseDrift =
      actors.length === 1 && (isRidingThisBike || isRidingThisMotor)
        ? (Math.min(1, Math.max(0, progress)) - 0.5) * 0.42
        : 0;
    const baseRideX = finalX + Math.sin(rideRotY) * cruiseDrift;
    const baseRideZ = finalZ + Math.cos(rideRotY) * cruiseDrift;

    if (isRidingThisBike) {
      const bScale = (actors.length > 1 ? 1.02 : 1.08) * sc;
      const bikeMode = typeof actorSpec.bike === "string" ? actorSpec.bike : actorSpec.vehicleFlat ? "flat" : "normal";
      const isFlat = bikeMode === "flat" || bikeMode === "rusty_flat";
      const isRusty = bikeMode === "rusty" || bikeMode === "rusty_flat";
      const phase = t + (sceneIndex * 3 + idx) * 1.7;
      const wheelSpin = !isFlat ? phase * 8.5 : 0;
      const rattleAmt = isRusty && !isFlat ? Math.sin(phase * 26) * 0.032 : 0;

      const bikeMesh = buildBlockyBicycle(eng, {
        frameColor: actorSpec.vehicleColor || (idx === 0 ? "#0F766E" : "#7C2D12"),
        isRusty,
        isFlat,
        wheelSpin,
        hideKickstand: true,
        rattleAmt,
      });
      bikeMesh.position.set(baseRideX, 0, baseRideZ);
      bikeMesh.rotation.y = rideRotY;
      bikeMesh.scale.set(bScale, bScale, bScale);
      actorsGroup.add(bikeMesh);

      // Mount actor cleanly ON the leather saddle so hands grip handlebars & feet pump pedals!
      const saddleLocalZ = -0.22 * bScale;
      rig.root.position.set(
        baseRideX + Math.sin(rideRotY) * saddleLocalZ,
        isFlat ? -0.09 * sc : 0,
        baseRideZ + Math.cos(rideRotY) * saddleLocalZ
      );
      rig.root.rotation.y = rideRotY;
      poseBlockyActor(rig, "naik_sepeda", t, dur, sceneIndex * 3 + idx);
      actorsGroup.add(rig.root);
    } else if (isRidingThisMotor) {
      const mScale = (actors.length > 1 ? 1.02 : 1.08) * sc;
      const wheelSpin = !actorSpec.vehicleFlat ? (t + (sceneIndex * 3 + idx) * 1.7) * 9.5 : 0;
      const motoMesh = buildBlockyMotorbike(eng, {
        bodyColor: actorSpec.vehicleColor || (vehicleType === "ojol" ? "#16A34A" : idx === 0 ? "#DC2626" : "#2563EB"),
        isOjol: vehicleType === "ojol",
        isFlat: Boolean(actorSpec.vehicleFlat),
        wheelSpin,
        hideKickstand: true,
      });
      motoMesh.position.set(baseRideX, 0, baseRideZ);
      motoMesh.rotation.y = rideRotY;
      motoMesh.scale.set(mScale, mScale, mScale);
      actorsGroup.add(motoMesh);

      // Mount actor cleanly ON the rider part of the scooter seat so hands grip handlebars & feet rest on footboard!
      const seatLocalZ = -0.14 * mScale;
      rig.root.position.set(
        baseRideX + Math.sin(rideRotY) * seatLocalZ,
        actorSpec.vehicleFlat ? -0.06 * sc : 0,
        baseRideZ + Math.cos(rideRotY) * seatLocalZ
      );
      rig.root.rotation.y = rideRotY;
      poseBlockyActor(rig, "naik_motor", t, dur, sceneIndex * 3 + idx);
      actorsGroup.add(rig.root);
    } else {
      rig.root.position.set(finalX, 0, finalZ);
      rig.root.rotation.y = actorSpec.rotY ?? 0;
      poseBlockyActor(rig, activeAction, t, dur, sceneIndex * 3 + idx);
      actorsGroup.add(rig.root);

      // Parked / stopped / beside-character vehicle mounting (when not actively riding it)
      if (hasMotor) {
        const wheelSpin =
          !actorSpec.vehicleFlat && (isMovingScene || (isFriendArriving && idx > 0 && enterEase < 0.95))
            ? globalTime * 8.5 + idx
            : 0;
        const motoMesh = buildBlockyMotorbike(eng, {
          bodyColor: actorSpec.vehicleColor || (vehicleType === "ojol" ? "#16A34A" : idx === 0 ? "#DC2626" : "#2563EB"),
          isOjol: vehicleType === "ojol",
          isFlat: Boolean(actorSpec.vehicleFlat),
          wheelSpin,
        });
        const sideSign = actors.length > 1 ? (ax < avgGroupX ? -1 : 1) : 1;
        motoMesh.position.set(finalX + sideSign * 1.12, 0, finalZ - 0.62);
        motoMesh.rotation.y = sideSign > 0 ? Math.PI * 0.44 : -Math.PI * 0.44;
        const mScale = actors.length > 1 ? 0.94 : 1.05;
        motoMesh.scale.set(mScale, mScale, mScale);
        actorsGroup.add(motoMesh);
      } else if (vehicleType === "mobil") {
        const wheelSpin = isMovingScene ? globalTime * 6.5 : 0;
        const carMesh = buildBlockyCar(eng, {
          bodyColor: actorSpec.vehicleColor || "#38BDF8",
          wheelSpin,
        });
        const sideSign = actors.length > 1 ? (ax < avgGroupX ? -1 : 1) : 1;
        carMesh.position.set(finalX + sideSign * 1.75, 0, finalZ - 1.55);
        carMesh.rotation.y = sideSign > 0 ? Math.PI * 0.42 : -Math.PI * 0.42;
        carMesh.scale.set(0.84, 0.84, 0.84);
        actorsGroup.add(carMesh);
      } else if (vehicleType === "gerobak") {
        const cartMesh = buildBlockyCart(eng, {
          awningColor: actorSpec.vehicleColor || "#DC2626",
        });
        const sideSign = actors.length > 1 ? (ax < avgGroupX ? -1 : 1) : 1;
        cartMesh.position.set(finalX + sideSign * 1.48, 0, finalZ - 0.95);
        cartMesh.rotation.y = sideSign > 0 ? -0.26 : 0.26;
        cartMesh.scale.set(0.86, 0.86, 0.86);
        actorsGroup.add(cartMesh);
      } else if (hasBike) {
        const bikeMode = typeof actorSpec.bike === "string" ? actorSpec.bike : actorSpec.vehicleFlat ? "flat" : "normal";
        const isFlat = bikeMode === "flat" || bikeMode === "rusty_flat";
        const isRusty = bikeMode === "rusty" || bikeMode === "rusty_flat";
        const wheelSpin =
          !isFlat && (isMovingScene || (isFriendArriving && idx > 0 && enterEase < 0.95))
            ? globalTime * 6.5 + idx
            : 0;
        const bikeMesh = buildBlockyBicycle(eng, {
          frameColor: actorSpec.vehicleColor || (idx === 0 ? "#0F766E" : "#7C2D12"),
          isRusty,
          isFlat,
          wheelSpin,
        });
        const sideSign = actors.length > 1 ? (ax < avgGroupX ? -1 : 1) : 1;
        bikeMesh.position.set(finalX + sideSign * 0.98, 0, finalZ - 0.56);
        bikeMesh.rotation.y = sideSign > 0 ? Math.PI * 0.44 : -Math.PI * 0.44;
        const bScale = actors.length > 1 ? 0.96 : 1.06;
        bikeMesh.scale.set(bScale, bScale, bScale);
        actorsGroup.add(bikeMesh);
      }
    }
  });

  // Dynamic Camera framing based on aspect ratio + shot type (wider baseline so backgrounds read clearly!)
  const fov = isPortrait ? 48 : 42;
  const cam = eng.camera;
  if (cam.fov !== fov || Math.abs(cam.aspect - aspect) > 0.001) {
    cam.fov = fov;
    cam.aspect = aspect;
    cam.updateProjectionMatrix();
  }

  // Compute exact horizontal bounds across all actors (including vehicles) to guarantee nobody ever clips out of frame
  let minActorX = Infinity;
  let maxActorX = -Infinity;
  let avgActorZ = 0;
  actors.forEach((a) => {
    const ax = a.x ?? 0;
    const az = a.z ?? 0;
    const sc = a.scale ?? 1;
    const hasVeh = Boolean(a.bike || (a.vehicle && a.vehicle !== "none"));
    const halfBodyW = (a.vehicle === "mobil" ? 1.45 : hasVeh ? 0.98 : 0.7) * sc;
    minActorX = Math.min(minActorX, ax - halfBodyW);
    maxActorX = Math.max(maxActorX, ax + halfBodyW);
    avgActorZ += az;
  });
  const hasActors = actors.length > 0 && Number.isFinite(minActorX);
  const actorMidX = hasActors ? (minActorX + maxActorX) * 0.5 : spec.cameraFocusX;
  const actorSpanHalf = hasActors ? (maxActorX - minActorX) * 0.5 : 0.72;
  const actorMidZ = hasActors ? avgActorZ / actors.length : spec.cameraFocusZ;

  const fx = actors.length > 1 ? actorMidX : spec.cameraFocusX;
  const fy = spec.cameraFocusY;
  const fz = actors.length > 1 ? actorMidZ : spec.cameraFocusZ;

  // Entry smooth push
  const p = Math.min(1, Math.max(0, progress));
  const ease = 1 - Math.pow(1 - p, 3);

  const shot = spec.camera;
  if (shot === "closeup") {
    const heroX = actors[0]?.x ?? 0;
    const heroZ = actors[0]?.z ?? 0;
    cam.position.set(heroX + 0.35 - ease * 0.18, 1.48, heroZ + (isPortrait ? 3.7 : 3.2) - ease * 0.25);
    _v2.set(heroX, 1.24, heroZ);
  } else if (shot === "crash") {
    const heroX = actors[0]?.x ?? 0;
    const heroZ = actors[0]?.z ?? 0;
    const snap = Math.min(1, p * 4);
    const snapEase = 1 - Math.pow(1 - snap, 3);
    cam.position.set(heroX + 0.2, 1.48, heroZ + ((isPortrait ? 4.9 : 4.2) - snapEase * 1.25));
    _v2.set(heroX, 1.22, heroZ);
  } else if (shot === "wide") {
    // Lively cinematic wide choreography: gentle dolly-in + sweeping lateral arc + subtle breathing elevation
    const sweepDir = sceneIndex % 2 === 0 ? 1 : -1;
    const arcX = sweepDir * (-0.92 + ease * 1.84) + Math.sin(globalTime * 0.9) * 0.12;
    const dollyZ = (isPortrait ? 6.95 : 6.15) - ease * (sceneIndex % 3 === 1 ? 0.65 : -0.35);
    const liftY = 1.92 + Math.sin(ease * Math.PI) * 0.22 + (sceneIndex % 3 === 2 ? -0.18 : 0.08);
    cam.position.set(fx + arcX, liftY, fz + dollyZ);
    _v2.set(fx + sweepDir * (-0.1 + ease * 0.2), 0.9, fz - 0.42);
  } else if (shot === "low_angle") {
    cam.position.set(fx + (0.6 - ease * 0.35), 0.72, fz + (isPortrait ? 4.8 : 4.2));
    _v2.set(fx, 1.16, fz);
  } else if (shot === "over_shoulder") {
    cam.position.set(fx + (-1.45 + ease * 0.4), 1.66, fz + (isPortrait ? 4.8 : 4.1) - ease * 0.25);
    _v2.set(fx + 0.28, 1.08, fz);
  } else if (shot === "orbit") {
    const ang = -0.32 + ease * 0.64;
    const dist = isPortrait ? 5.6 : 4.9;
    cam.position.set(fx + Math.sin(ang) * dist, 1.72, fz + Math.cos(ang) * dist);
    _v2.set(fx, 0.94, fz);
  } else if (shot === "shake") {
    const sx = Math.sin(globalTime * 42) * 0.08;
    const sy = Math.cos(globalTime * 36) * 0.07;
    cam.position.set(fx + 0.18 + sx, 1.64 + sy, fz + (isPortrait ? 5.4 : 4.7));
    _v2.set(fx + sx * 0.5, 0.92 + sy * 0.5, fz);
  } else if (shot === "full") {
    cam.position.set(fx + (-0.35 + ease * 0.45), 1.76, fz + (isPortrait ? 5.8 : 5.1));
    _v2.set(fx, 0.88, fz);
  } else if (shot === "extreme") {
    const heroX = actors[0]?.x ?? 0;
    const heroZ = actors[0]?.z ?? 0;
    cam.position.set(heroX + 0.14, 1.46, heroZ + (isPortrait ? 3.05 : 2.65) - ease * 0.15);
    _v2.set(heroX, 1.28, heroZ);
  } else if (shot === "push") {
    cam.position.set(fx + 0.16, 1.68, fz + (isPortrait ? 5.7 : 5.0) - ease * 0.85);
    _v2.set(fx, 0.92, fz);
  } else if (shot === "pull") {
    cam.position.set(fx - 0.16, 1.74, fz + (isPortrait ? 4.6 : 4.1) + ease * 1.15);
    _v2.set(fx, 0.90, fz);
  } else if (shot === "pan_left") {
    cam.position.set(fx + (0.75 - ease * 1.5), 1.72, fz + (isPortrait ? 5.7 : 5.0));
    _v2.set(fx + (0.14 - ease * 0.28), 0.92, fz);
  } else if (shot === "pan_right") {
    cam.position.set(fx + (-0.75 + ease * 1.5), 1.72, fz + (isPortrait ? 5.7 : 5.0));
    _v2.set(fx + (-0.14 + ease * 0.28), 0.92, fz);
  } else {
    // medium-wide sitcom framing (shows background clearly + faces in upper safe zone above subtitles)
    const pan = (sceneIndex % 2 === 0 ? 1 : -1) * (ease - 0.5) * 0.45;
    cam.position.set(fx + pan, 1.68, fz + (isPortrait ? 5.1 : 4.5) - ease * 0.28);
    _v2.set(fx, fy - 0.12, fz);
  }

  // Safe-fit auto-pullback: guarantee ALL characters stay comfortably inside frame with visible background margins
  const hwFactor = Math.tan(THREE.MathUtils.degToRad(fov * 0.5)) * aspect;
  const padMult = actors.length >= 3 ? 1.24 : actors.length === 2 ? 1.32 : 1.50;
  const minFitDist = (actorSpanHalf * padMult) / Math.max(0.18, hwFactor);
  const dx = cam.position.x - _v2.x;
  const dz = cam.position.z - _v2.z;
  const horizDist = Math.hypot(dx, dz) || 0.001;
  if (horizDist < minFitDist) {
    const scaleOut = minFitDist / horizDist;
    cam.position.x = _v2.x + dx * scaleOut;
    cam.position.z = _v2.z + dz * scaleOut;
    // Gently lift camera a touch as it pulls back so floor shadows and upper wall remain balanced
    cam.position.y = Math.max(cam.position.y, 1.55 + Math.max(0, minFitDist - 4.5) * 0.11);
  }

  // Keep fog pushed behind the camera pullback so wide/multi-actor frames stay crisp & colorful
  if (threeScene.fog instanceof THREE.Fog) {
    const fogPull = Math.max(0, Math.hypot(cam.position.x - _v2.x, cam.position.z - _v2.z) - 4.5);
    threeScene.fog.near = fogNear + fogPull;
    threeScene.fog.far = fogFar + fogPull * 1.4;
  }

  _v1.copy(cam.position);
  cam.lookAt(_v2);

  let ok = false;
  try {
    eng.renderer.render(threeScene, cam);
    if (!eng.contextLost) {
      // Blit rendered WebGL frame directly onto caller's 2D Canvas
      ctx.drawImage(eng.glCanvas, 0, 0, w, h);

      // Soft cel-shaded diorama grade tint & mood-adaptive vignette (zero grain)
      if (moodCfg.gradeTint) {
        ctx.save();
        ctx.fillStyle = moodCfg.gradeTint;
        ctx.fillRect(0, 0, w, h);
        ctx.restore();
      }
      if (moodCfg.vignette > 0.05) {
        ctx.save();
        const rMax = Math.hypot(w, h) * 0.62;
        const vg = ctx.createRadialGradient(w * 0.5, h * 0.44, rMax * 0.42, w * 0.5, h * 0.5, rMax);
        vg.addColorStop(0, "rgba(26, 20, 32, 0)");
        vg.addColorStop(1, `rgba(26, 20, 32, ${Math.min(0.68, moodCfg.vignette).toFixed(2)})`);
        ctx.fillStyle = vg;
        ctx.fillRect(0, 0, w, h);
        ctx.restore();
      }
      ok = true;
    }
  } catch {
    ok = false;
  } finally {
    // Cleanly clear temporary actor rigs & dispose ONLY inline per-frame materials/geometries
    actorsGroup.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        if (obj.userData?.isInkOutline) return;
        if (obj.geometry instanceof THREE.PlaneGeometry && !obj.userData?.cachedGeo) {
          obj.geometry.dispose();
        }
        if (Array.isArray(obj.material)) {
          // index 4 is the per-actor faceMeshToonMaterial (shares cached faceSlot.tex)
          obj.material[4]?.dispose();
        } else if (obj.material instanceof THREE.MeshBasicMaterial && !obj.material.userData?.shared) {
          obj.material.dispose();
        } else if (obj.material instanceof THREE.Material && obj.material.userData?.disposePerFrame) {
          obj.material.dispose();
        }
      }
    });
    actorsGroup.clear();
  }

  return ok;
}

/**
 * Renders a crisp standalone 3D Blocky character portrait/demo thumbnail
 * directly onto a caller-provided 2D canvas context.
 */
export function renderBlocky3dCharacterThumb(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  character: CharacterPreset,
  globalTime = 0.35,
  options?: {
    action?: BlockyAction | string;
    expression?: BlockyExpression;
    prop?: BlockyPropId | string;
    background?: "studio" | "warm";
  }
): boolean {
  if (w < 8 || h < 8) return false;
  const eng = getEngine();
  if (!eng || eng.contextLost) return false;

  const rw = Math.max(96, Math.min(512, Math.round(w)));
  const rh = Math.max(96, Math.min(512, Math.round(h)));
  if (eng.glCanvas.width !== rw || eng.glCanvas.height !== rh) {
    eng.renderer.setSize(rw, rh, false);
  }

  const threeScene = eng.scene;
  const prevBg = threeScene.background;
  const prevFog = threeScene.fog;
  const prevActiveEnv = eng.activeEnvKey ? eng.envCache.get(eng.activeEnvKey) : undefined;
  if (prevActiveEnv) prevActiveEnv.group.visible = false;

  const bgHex = options?.background === "warm" ? "#262133" : "#10213A";
  threeScene.background = new THREE.Color(bgHex);
  threeScene.fog = null;

  eng.hemiLight.intensity = 1.25;
  eng.keyLight.intensity = 1.45;
  eng.rimLight.intensity = 0.85;

  const role: BlockyRoleId =
    character.id === "blocky_3d_ibu"
      ? "ibu"
      : character.id === "blocky_3d_bapak"
        ? "ayah"
        : character.archetype === "dino_kostum"
          ? "dino"
          : character.id === "blocky_3d_cewek_modis"
            ? "kakak"
            : "hero";

  const action: string = options?.action || "melambai";
  const actionLower = action.toLowerCase();
  const expr: BlockyExpression = options?.expression || "senang";
  const prop: string =
    options?.prop !== undefined
      ? options.prop
      : role === "ayah" && (actionLower === "berdiri" || actionLower === "idle" || actionLower === "bicara")
        ? "kopi"
        : "none";

  // Show side-angled silhouette clearly for locomotion, seated, kicking, bowing & lying poses
  const isSidePose =
    /^(berjalan|berjalan_lesu|berjalan_percaya_diri|berlari|mengendap_endap|memanjat|naik_sepeda|duduk_laptop_samping|menendang_depan|mendorong_benda|menarik_tali|ruku_sholat|sujud_sholat|membungkuk|tidur_kasur|berbaring_melamun)$/.test(
      actionLower
    );

  const actorSpec: BlockyActorSpec = {
    id: character.id,
    role: character.id === "blocky_3d_cowok_santai" ? "raka" : role,
    archetype: character.archetype,
    shirtColor: character.primaryColor,
    pantsColor: character.secondaryColor,
    skinColor: character.skinColor,
    hairColor: character.hairOrHeadwearColor || "#1E1B18",
    x: 0,
    z: 0,
    rotY: isSidePose ? 0.82 : 0.22 + Math.sin(globalTime * 1.1) * 0.14,
    action,
    expression: expr,
    prop,
  };

  const actorsGroup = eng.actorsGroup;
  const rig = buildBlockyActor(eng, actorSpec, 0, actionLower === "bicara" || actionLower === "berteriak" ? Math.abs(Math.sin(globalTime * 11)) * 0.7 : 0, 0, 0.12);
  const thumbRotY = actorSpec.rotY ?? 0.22;
  if (actionLower === "naik_sepeda") {
    const bikeMesh = buildBlockyBicycle(eng, {
      frameColor: "#0F766E",
      isRusty: false,
      isFlat: false,
      wheelSpin: globalTime * 8.5,
      hideKickstand: true,
    });
    bikeMesh.position.set(0, 0, 0);
    bikeMesh.rotation.y = thumbRotY;
    bikeMesh.scale.set(1.06, 1.06, 1.06);
    actorsGroup.add(bikeMesh);
    const saddleZ = -0.22 * 1.06;
    rig.root.position.set(Math.sin(thumbRotY) * saddleZ, 0, Math.cos(thumbRotY) * saddleZ);
  } else {
    rig.root.position.set(0, 0, 0);
  }
  rig.root.rotation.y = thumbRotY;
  poseBlockyActor(rig, action, globalTime, 2.4, 0);
  actorsGroup.add(rig.root);

  const aspect = rw / rh;
  const cam = eng.camera;
  cam.fov = 38;
  cam.aspect = aspect;
  cam.updateProjectionMatrix();
  const wideForPose = /^(merentangkan_tangan|melompat_girang|kaget|bersorak|tidur_kasur|berbaring_melamun|sujud_sholat|ruku_sholat|peregangan|angkat_barbel|menendang_depan|naik_sepeda)$/.test(actionLower);
  const camDist = (aspect < 0.9 ? 3.55 : 3.05) + (wideForPose ? 0.55 : 0);
  cam.position.set(0.24, actionLower === "naik_sepeda" ? 1.38 : isSidePose ? 1.12 : 1.24, camDist);
  cam.lookAt(0, actionLower === "naik_sepeda" ? 1.04 : isSidePose ? 0.86 : 0.98, 0);

  let ok = false;
  try {
    eng.renderer.render(threeScene, cam);
    if (!eng.contextLost) {
      ctx.drawImage(eng.glCanvas, 0, 0, w, h);
      ok = true;
    }
  } catch {
    ok = false;
  } finally {
    actorsGroup.traverse((obj: THREE.Object3D) => {
      if (obj instanceof THREE.Mesh) {
        if (obj.userData?.isInkOutline) return;
        if (obj.geometry instanceof THREE.PlaneGeometry && !obj.userData?.cachedGeo) {
          obj.geometry.dispose();
        }
        if (Array.isArray(obj.material)) {
          obj.material[4]?.dispose();
        } else if (obj.material instanceof THREE.MeshBasicMaterial && !obj.material.userData?.shared) {
          obj.material.dispose();
        } else if (obj.material instanceof THREE.Material && obj.material.userData?.disposePerFrame) {
          obj.material.dispose();
        }
      }
    });
    actorsGroup.clear();
    threeScene.background = prevBg;
    threeScene.fog = prevFog;
    if (prevActiveEnv) prevActiveEnv.group.visible = true;
  }

  return ok;
}


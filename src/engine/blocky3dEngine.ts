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

export type BlockyEnvId = "ruang_tamu" | "kamar" | "dapur" | "jalan" | "kantor" | "studio";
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
  | "mic";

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
  inkOutlineMat: THREE.MeshBasicMaterial;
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
  // 3-step soft cel shading: warm shadow floor (~66%), crisp midtone (~85%), bright highlight (100%)
  const data = new Uint8Array([
    168, 168, 168, 255,
    218, 218, 218, 255,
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

function attachInkOutlines(eng: EngineSingleton, root: THREE.Object3D, thickness = 0.026): void {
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
    const geo = mesh.geometry;
    if (!geo.boundingBox) geo.computeBoundingBox();
    const box = geo.boundingBox;
    if (!box) continue;
    const sx = Math.max(0.06, box.max.x - box.min.x);
    const sy = Math.max(0.06, box.max.y - box.min.y);
    const sz = Math.max(0.06, box.max.z - box.min.z);
    // Slightly thinner contour on tiny accessories so shapes stay crisp
    const localThick = Math.min(thickness, Math.min(sx, sy, sz) * 0.14);
    const hull = new THREE.Mesh(geo, eng.inkOutlineMat);
    hull.userData.isInkOutline = true;
    hull.scale.set(1 + (localThick * 2) / sx, 1 + (localThick * 2) / sy, 1 + (localThick * 2) / sz);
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
          if (obj.geometry instanceof THREE.PlaneGeometry) obj.geometry.dispose();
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
      inkOutlineMat: Object.assign(
        new THREE.MeshBasicMaterial({
          color: INK_OUTLINE_HEX,
          side: THREE.BackSide,
        }),
        { userData: { shared: true, isInkOutline: true } }
      ),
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
  skinHex: string,
  expression: BlockyExpression,
  mouthOpen: number,
  blinkAmt: number,
  gazeX: number,
  actorStyle: { role?: string; isFemale?: boolean; hasMustache?: boolean } = {}
) {
  const styleKey = `${actorStyle.role || ""}|${actorStyle.isFemale ? 1 : 0}|${actorStyle.hasMustache ? 1 : 0}`;
  const key = `${skinHex}|${expression}|${Math.round(mouthOpen * 10)}|${Math.round(blinkAmt * 10)}|${Math.round(gazeX * 10)}|${styleKey}`;
  if (slot.lastKey === key) return;
  slot.lastKey = key;

  const { ctx, tex } = slot;
  ctx.fillStyle = skinHex;
  ctx.fillRect(0, 0, 256, 256);

  // Soft vertical studio face shading for vinyl-toy depth
  const shadeGrad = ctx.createLinearGradient(0, 0, 0, 256);
  shadeGrad.addColorStop(0, "rgba(255, 255, 255, 0.14)");
  shadeGrad.addColorStop(0.55, "rgba(255, 255, 255, 0)");
  shadeGrad.addColorStop(1, "rgba(15, 23, 42, 0.14)");
  ctx.fillStyle = shadeGrad;
  ctx.fillRect(0, 0, 256, 256);

  // Warm soft cheek blush + tiny comic highlight ticks
  ctx.fillStyle = actorStyle.isFemale ? "rgba(244, 114, 150, 0.34)" : "rgba(244, 114, 130, 0.22)";
  ctx.beginPath();
  ctx.ellipse(44, 144, 22, 12, 0, 0, Math.PI * 2);
  ctx.ellipse(212, 144, 22, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(255, 255, 255, 0.28)";
  ctx.fillRect(36, 138, 6, 4);
  ctx.fillRect(204, 138, 6, 4);

  // Subtle rounded nose bridge shading
  ctx.fillStyle = "rgba(90, 48, 30, 0.18)";
  ctx.beginPath();
  ctx.roundRect(118, 122, 20, 14, 6);
  ctx.fill();
  ctx.fillStyle = "rgba(255, 255, 255, 0.2)";
  ctx.fillRect(122, 124, 6, 4);

  const eyeY = 104;
  const leftEyeX = 76;
  const rightEyeX = 180;

  // Contoured expressive eyebrows
  ctx.fillStyle = "#1E1B18";
  ctx.fillStyle = INK_OUTLINE_HEX;
  ctx.strokeStyle = INK_OUTLINE_HEX;
  ctx.lineCap = "round";
  if (expression === "marah") {
    ctx.save();
    ctx.translate(leftEyeX, eyeY - 35);
    ctx.rotate(0.32);
    ctx.beginPath();
    ctx.roundRect(-27, -7, 54, 13, 5);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(rightEyeX, eyeY - 35);
    ctx.rotate(-0.32);
    ctx.beginPath();
    ctx.roundRect(-27, -7, 54, 13, 5);
    ctx.fill();
    ctx.restore();

    // Comic forehead anger vein (💢)
    ctx.save();
    ctx.translate(212, 42);
    ctx.strokeStyle = "#EF4444";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-14, -4);
    ctx.quadraticCurveTo(-4, -4, -4, -14);
    ctx.moveTo(14, -4);
    ctx.quadraticCurveTo(4, -4, 4, -14);
    ctx.moveTo(-14, 4);
    ctx.quadraticCurveTo(-4, 4, -4, 14);
    ctx.moveTo(14, 4);
    ctx.quadraticCurveTo(4, 4, 4, 14);
    ctx.stroke();
    ctx.restore();
  } else if (expression === "sedih") {
    ctx.save();
    ctx.translate(leftEyeX, eyeY - 34);
    ctx.rotate(-0.26);
    ctx.beginPath();
    ctx.roundRect(-24, -5.5, 48, 11, 5);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(rightEyeX, eyeY - 34);
    ctx.rotate(0.26);
    ctx.beginPath();
    ctx.roundRect(-24, -5.5, 48, 11, 5);
    ctx.fill();
    ctx.restore();
  } else if (expression === "kaget") {
    ctx.beginPath();
    ctx.roundRect(leftEyeX - 24, eyeY - 54, 48, 11, 5);
    ctx.roundRect(rightEyeX - 24, eyeY - 54, 48, 11, 5);
    ctx.fill();
    // Comic blue sweatdrop
    ctx.fillStyle = "#38BDF8";
    ctx.beginPath();
    ctx.moveTo(222, 46);
    ctx.quadraticCurveTo(238, 72, 222, 86);
    ctx.quadraticCurveTo(206, 72, 222, 46);
    ctx.fill();
    ctx.fillStyle = "#E0F2FE";
    ctx.beginPath();
    ctx.arc(217, 70, 3.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (expression === "curiga") {
    // Asymmetric skeptical brows
    ctx.beginPath();
    ctx.roundRect(leftEyeX - 22, eyeY - 29, 44, 10, 5);
    ctx.fill();
    ctx.save();
    ctx.translate(rightEyeX, eyeY - 40);
    ctx.rotate(-0.18);
    ctx.beginPath();
    ctx.roundRect(-24, -5.5, 48, 11, 5);
    ctx.fill();
    ctx.restore();
    // Tiny nervous sweatdrop
    ctx.fillStyle = "#7DD3FC";
    ctx.beginPath();
    ctx.moveTo(32, 52);
    ctx.quadraticCurveTo(42, 70, 32, 80);
    ctx.quadraticCurveTo(22, 70, 32, 52);
    ctx.fill();
  } else if (expression === "panik") {
    ctx.save();
    ctx.translate(leftEyeX, eyeY - 46);
    ctx.rotate(-0.34);
    ctx.beginPath();
    ctx.roundRect(-24, -5.5, 48, 11, 5);
    ctx.fill();
    ctx.restore();
    ctx.save();
    ctx.translate(rightEyeX, eyeY - 46);
    ctx.rotate(0.34);
    ctx.beginPath();
    ctx.roundRect(-24, -5.5, 48, 11, 5);
    ctx.fill();
    ctx.restore();
    // Double panic sweatdrops
    ctx.fillStyle = "#5CC8F5";
    [[30, 56], [224, 50]].forEach(([sx, sy]) => {
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(sx + 12, sy + 20, sx, sy + 32);
      ctx.quadraticCurveTo(sx - 12, sy + 20, sx, sy);
      ctx.fill();
    });
  } else if (expression === "malu") {
    ctx.save();
    ctx.translate(leftEyeX, eyeY - 34);
    ctx.rotate(-0.18);
    ctx.beginPath();
    ctx.roundRect(-20, -4.5, 40, 9, 4);
    ctx.fill();
    ctx.restore();
    ctx.save();
    ctx.translate(rightEyeX, eyeY - 34);
    ctx.rotate(0.18);
    ctx.beginPath();
    ctx.roundRect(-20, -4.5, 40, 9, 4);
    ctx.fill();
    ctx.restore();
    // Extra warm rosy cheeks
    ctx.fillStyle = "rgba(240, 110, 128, 0.55)";
    ctx.beginPath();
    ctx.ellipse(leftEyeX - 18, eyeY + 34, 24, 13, 0, 0, Math.PI * 2);
    ctx.ellipse(rightEyeX + 18, eyeY + 34, 24, 13, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (expression === "bangga" || expression === "sinis") {
    ctx.beginPath();
    ctx.roundRect(leftEyeX - 22, eyeY - 36, 44, 10, 5);
    ctx.fill();
    ctx.save();
    ctx.translate(rightEyeX, eyeY - 40);
    ctx.rotate(-0.2);
    ctx.beginPath();
    ctx.roundRect(-24, -5.5, 48, 11, 5);
    ctx.fill();
    ctx.restore();
  } else if (expression === "bingung") {
    ctx.save();
    ctx.translate(leftEyeX, eyeY - 30);
    ctx.rotate(0.12);
    ctx.beginPath();
    ctx.roundRect(-22, -5, 44, 10, 5);
    ctx.fill();
    ctx.restore();
    ctx.save();
    ctx.translate(rightEyeX, eyeY - 46);
    ctx.rotate(-0.22);
    ctx.beginPath();
    ctx.roundRect(-22, -5, 44, 10, 5);
    ctx.fill();
    ctx.restore();
  } else {
    ctx.beginPath();
    ctx.roundRect(leftEyeX - 22, eyeY - 38, 44, 10, 5);
    ctx.roundRect(rightEyeX - 22, eyeY - 38, 44, 10, 5);
    ctx.fill();
  }

  // Expressive layered eyes
  if (expression === "tidur" || expression === "mengantuk" || blinkAmt > 0.72) {
    ctx.strokeStyle = INK_OUTLINE_HEX;
    ctx.lineWidth = 9;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(leftEyeX - 20, eyeY + 2);
    ctx.quadraticCurveTo(leftEyeX, eyeY + 10, leftEyeX + 20, eyeY + 2);
    ctx.moveTo(rightEyeX - 20, eyeY + 2);
    ctx.quadraticCurveTo(rightEyeX, eyeY + 10, rightEyeX + 20, eyeY + 2);
    ctx.stroke();
  } else if (expression === "senang" || expression === "terharu") {
    ctx.strokeStyle = INK_OUTLINE_HEX;
    ctx.lineWidth = 11;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(leftEyeX - 20, eyeY + 10);
    ctx.quadraticCurveTo(leftEyeX, eyeY - 14, leftEyeX + 20, eyeY + 10);
    ctx.moveTo(rightEyeX - 20, eyeY + 10);
    ctx.quadraticCurveTo(rightEyeX, eyeY - 14, rightEyeX + 20, eyeY + 10);
    ctx.stroke();
    // Cute golden twinkle stars near cheeks
    ctx.fillStyle = "#FACC15";
    [
      [34, 62],
      [224, 62],
    ].forEach(([sx, sy]) => {
      ctx.beginPath();
      ctx.moveTo(sx, sy - 10);
      ctx.lineTo(sx + 3, sy - 3);
      ctx.lineTo(sx + 10, sy);
      ctx.lineTo(sx + 3, sy + 3);
      ctx.lineTo(sx, sy + 10);
      ctx.lineTo(sx - 3, sy + 3);
      ctx.lineTo(sx - 10, sy);
      ctx.lineTo(sx - 3, sy - 3);
      ctx.closePath();
      ctx.fill();
    });
  } else {
    const eyeH = expression === "kaget" || expression === "panik" ? 50 : expression === "curiga" || expression === "sinis" ? 22 : 38;
    const eyeW = expression === "kaget" || expression === "panik" ? 42 : 38;
    const eyeTop = eyeY - eyeH / 2;

    // Rounded sclera + soft border outline
    ctx.fillStyle = "#FFFFFF";
    ctx.strokeStyle = "#1E1B18";
    ctx.lineWidth = 4;
    [leftEyeX, rightEyeX].forEach((ex) => {
      ctx.beginPath();
      ctx.roundRect(ex - eyeW / 2, eyeTop, eyeW, eyeH, 10);
      ctx.fill();
      // Soft upper eyelid shadow
      ctx.fillStyle = "rgba(15, 23, 42, 0.14)";
      ctx.fillRect(ex - eyeW / 2 + 2, eyeTop, eyeW - 4, 6);
      ctx.fillStyle = "#FFFFFF";
      ctx.stroke();
    });

    // Dual-tone iris + dark pupil
    const pupW = expression === "kaget" ? 13 : 22;
    const pupH = expression === "kaget" ? 15 : Math.min(eyeH - 4, 26);
    const pxOff = gazeX * 7;
    [leftEyeX, rightEyeX].forEach((ex) => {
      ctx.fillStyle = "#27272A";
      ctx.beginPath();
      ctx.roundRect(ex - pupW / 2 + pxOff, eyeY - pupH / 2, pupW, pupH, 6);
      ctx.fill();

      // Lower iris shine tint
      ctx.fillStyle = expression === "marah" ? "#7F1D1D" : "#334155";
      ctx.beginPath();
      ctx.roundRect(ex - pupW / 2 + pxOff + 3, eyeY + pupH * 0.12, Math.max(4, pupW - 6), Math.max(4, pupH * 0.3), 3);
      ctx.fill();

      // Double glossy catchlights
      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath();
      ctx.arc(ex - pupW / 2 + pxOff + 5, eyeY - pupH / 2 + 6, 4.2, 0, Math.PI * 2);
      ctx.arc(ex + pupW / 2 + pxOff - 5, eyeY + pupH / 2 - 5, 2.2, 0, Math.PI * 2);
      ctx.fill();
    });

    // Feminine lash flicks for clear gender contrast
    if (actorStyle.isFemale) {
      ctx.strokeStyle = "#18181B";
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(leftEyeX - eyeW / 2, eyeTop + 5);
      ctx.lineTo(leftEyeX - eyeW / 2 - 8, eyeTop - 2);
      ctx.moveTo(rightEyeX + eyeW / 2, eyeTop + 5);
      ctx.lineTo(rightEyeX + eyeW / 2 + 8, eyeTop - 2);
      ctx.stroke();
    }

    if (expression === "sedih") {
      // Shimmering tear drops
      ctx.fillStyle = "#38BDF8";
      ctx.beginPath();
      ctx.ellipse(leftEyeX - 10, eyeTop + eyeH + 9, 5, 9, 0, 0, Math.PI * 2);
      ctx.ellipse(rightEyeX + 10, eyeTop + eyeH + 9, 5, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#E0F2FE";
      ctx.fillRect(leftEyeX - 12, eyeTop + eyeH + 4, 3, 4);
      ctx.fillRect(rightEyeX + 8, eyeTop + eyeH + 4, 3, 4);
    }
  }

  // Optional classic Bapak mustache
  if (actorStyle.hasMustache) {
    ctx.fillStyle = "#1F2937";
    ctx.beginPath();
    ctx.roundRect(92, 149, 72, 13, 6);
    ctx.fill();
  }

  // Expressive rounded comedy mouths with teeth & tongue depth
  const mouthY = actorStyle.hasMustache ? 182 : 176;
  ctx.fillStyle = INK_OUTLINE_HEX;
  if (expression === "kaget" || expression === "panik") {
    ctx.beginPath();
    ctx.roundRect(104, mouthY - 22, 48, 52, 18);
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.roundRect(112, mouthY - 19, 32, 9, 4);
    ctx.fill();
    ctx.fillStyle = "#F43F5E";
    ctx.beginPath();
    ctx.ellipse(128, mouthY + 18, 16, 8, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (expression === "marah") {
    const mh = 22 + mouthOpen * 18;
    ctx.beginPath();
    ctx.roundRect(88, mouthY - mh / 2, 80, mh, 10);
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.roundRect(95, mouthY - mh / 2 + 3, 66, 9, 4);
    ctx.fill();
    ctx.fillStyle = "#FB7185";
    ctx.beginPath();
    ctx.roundRect(102, mouthY + mh / 2 - 10, 52, 7, 3);
    ctx.fill();
  } else if (expression === "sedih") {
    ctx.strokeStyle = "#18181B";
    ctx.lineWidth = 9;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(96, mouthY + 14);
    ctx.quadraticCurveTo(128, mouthY - 6, 160, mouthY + 14);
    ctx.stroke();
  } else if (expression === "senang") {
    const mh = 30 + mouthOpen * 12;
    ctx.beginPath();
    ctx.roundRect(90, mouthY - 10, 76, mh, [6, 6, 22, 22]);
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.roundRect(96, mouthY - 7, 64, 9, 3);
    ctx.fill();
    ctx.fillStyle = "#FB7185";
    ctx.beginPath();
    ctx.ellipse(128, mouthY + mh - 18, 22, 8, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (expression === "bicara" || mouthOpen > 0.12) {
    const mh = Math.round(12 + mouthOpen * 26);
    const mw = Math.round(48 + mouthOpen * 20);
    ctx.beginPath();
    ctx.roundRect(128 - mw / 2, mouthY - mh / 2, mw, mh, 10);
    ctx.fill();
    if (mh > 14) {
      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath();
      ctx.roundRect(128 - mw / 2 + 6, mouthY - mh / 2 + 2, mw - 12, 7, 3);
      ctx.fill();
    }
    if (mh > 20) {
      ctx.fillStyle = "#FB7185";
      ctx.beginPath();
      ctx.ellipse(128, mouthY + mh / 2 - 6, mw * 0.3, 6, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (expression === "curiga" || expression === "bingung" || expression === "sinis" || expression === "jijik") {
    ctx.strokeStyle = INK_OUTLINE_HEX;
    ctx.lineWidth = 8;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(100, mouthY + (expression === "jijik" ? 6 : 4));
    ctx.lineTo(154, mouthY - (expression === "sinis" ? 6 : 2));
    ctx.stroke();
  } else {
    // Warm friendly rounded smile
    ctx.strokeStyle = "#18181B";
    ctx.lineWidth = 8.5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(96, mouthY - 3);
    ctx.quadraticCurveTo(128, mouthY + 14, 160, mouthY - 3);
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
  const hairMat = getMaterial(eng, hairHex, 0.52, 0.06);
  const accentMat = getMaterial(eng, shirtHex, 0.65, 0.05);

  if (archetype === "dino_kostum") {
    const dinoGreen = getMaterial(eng, "#22C55E", 0.62, 0.04);
    const spikeYellow = getMaterial(eng, "#FACC15", 0.42, 0.06);
    const toothWhite = getMaterial(eng, "#F8FAFC", 0.4, 0.05);
    const hoodTop = new THREE.Mesh(getBeveledBoxGeometry(eng, 0.74, 0.18, 0.72, 0.035), dinoGreen);
    hoodTop.position.set(0, 0.34, -0.01);
    hoodTop.castShadow = true;
    headPivot.add(hoodTop);

    // Cute tiny dino visor teeth along top rim
    for (let i = -1; i <= 1; i++) {
      const tooth = new THREE.Mesh(getBeveledBoxGeometry(eng, 0.08, 0.06, 0.06, 0.01), toothWhite);
      tooth.position.set(i * 0.18, 0.25, 0.33);
      headPivot.add(tooth);
    }

    const hoodBack = new THREE.Mesh(getBeveledBoxGeometry(eng, 0.72, 0.64, 0.15, 0.03), dinoGreen);
    hoodBack.position.set(0, 0.05, -0.32);
    hoodBack.castShadow = true;
    headPivot.add(hoodBack);

    const earL = new THREE.Mesh(getBeveledBoxGeometry(eng, 0.11, 0.6, 0.64, 0.025), dinoGreen);
    earL.position.set(-0.35, 0.04, -0.02);
    const earR = new THREE.Mesh(getBeveledBoxGeometry(eng, 0.11, 0.6, 0.64, 0.025), dinoGreen);
    earR.position.set(0.35, 0.04, -0.02);
    headPivot.add(earL, earR);

    for (let i = 0; i < 4; i++) {
      const spike = new THREE.Mesh(getBeveledBoxGeometry(eng, 0.12, 0.17, 0.14, 0.025), spikeYellow);
      spike.position.set(0, 0.45 - i * 0.07, 0.18 - i * 0.18);
      headPivot.add(spike);
    }
    return;
  }

  if (archetype === "cowok_muslim") {
    const peci = new THREE.Mesh(getBeveledBoxGeometry(eng, 0.67, 0.22, 0.67, 0.028), hairMat);
    peci.position.set(0, 0.33, 0);
    peci.castShadow = true;
    headPivot.add(peci);
    // Gold woven accent band on peci
    const goldBand = new THREE.Mesh(
      getBoxGeometry(eng, 0.68, 0.035, 0.68),
      getMaterial(eng, "#FACC15", 0.35, 0.55)
    );
    goldBand.position.set(0, 0.255, 0);
    headPivot.add(goldBand);
    return;
  }

  if (archetype === "cewek_berhijab" || archetype === "cewek_bercadar") {
    const ciputMat = getMaterial(eng, "#0F172A", 0.72, 0.03);
    const ciput = new THREE.Mesh(getBeveledBoxGeometry(eng, 0.64, 0.09, 0.2, 0.015), ciputMat);
    ciput.position.set(0, 0.255, 0.24);
    headPivot.add(ciput);

    const hijabTop = new THREE.Mesh(getBeveledBoxGeometry(eng, 0.72, 0.17, 0.72, 0.035), hairMat);
    hijabTop.position.set(0, 0.33, -0.01);
    hijabTop.castShadow = true;
    headPivot.add(hijabTop);

    const hijabBack = new THREE.Mesh(getBeveledBoxGeometry(eng, 0.72, 0.78, 0.18, 0.035), hairMat);
    hijabBack.position.set(0, -0.02, -0.3);
    hijabBack.castShadow = true;
    headPivot.add(hijabBack);

    const sideL = new THREE.Mesh(getBeveledBoxGeometry(eng, 0.12, 0.7, 0.6, 0.03), hairMat);
    sideL.position.set(-0.34, 0.0, -0.03);
    const sideR = new THREE.Mesh(getBeveledBoxGeometry(eng, 0.12, 0.7, 0.6, 0.03), hairMat);
    sideR.position.set(0.34, 0.0, -0.03);
    headPivot.add(sideL, sideR);

    const chinWrap = new THREE.Mesh(getBeveledBoxGeometry(eng, 0.66, 0.15, 0.26, 0.025), hairMat);
    chinWrap.position.set(0, -0.31, 0.18);
    headPivot.add(chinWrap);

    // Tiny gold brooch pin at chin fold
    const brooch = new THREE.Mesh(
      getBeveledBoxGeometry(eng, 0.075, 0.075, 0.04, 0.015),
      getMaterial(eng, "#FACC15", 0.28, 0.8)
    );
    brooch.position.set(0, -0.31, 0.32);
    headPivot.add(brooch);

    if (archetype === "cewek_bercadar") {
      const niqab = new THREE.Mesh(getBeveledBoxGeometry(eng, 0.64, 0.24, 0.08, 0.02), hairMat);
      niqab.position.set(0, -0.14, 0.32);
      headPivot.add(niqab);
    }
    return;
  }

  if (archetype === "cewek_biasa") {
    const hairTop = new THREE.Mesh(getBeveledBoxGeometry(eng, 0.7, 0.17, 0.7, 0.035), hairMat);
    hairTop.position.set(0, 0.33, -0.01);
    hairTop.castShadow = true;
    headPivot.add(hairTop);

    const hairBack = new THREE.Mesh(getBeveledBoxGeometry(eng, 0.7, 0.92, 0.18, 0.035), hairMat);
    hairBack.position.set(0, -0.08, -0.3);
    hairBack.castShadow = true;
    headPivot.add(hairBack);

    const bangL = new THREE.Mesh(getBeveledBoxGeometry(eng, 0.2, 0.3, 0.13, 0.025), hairMat);
    bangL.position.set(-0.23, 0.2, 0.295);
    const bangR = new THREE.Mesh(getBeveledBoxGeometry(eng, 0.2, 0.3, 0.13, 0.025), hairMat);
    bangR.position.set(0.23, 0.2, 0.295);
    const midBang = new THREE.Mesh(getBeveledBoxGeometry(eng, 0.22, 0.16, 0.12, 0.02), hairMat);
    midBang.position.set(0.02, 0.24, 0.295);
    // Cute side hairpin matching shirt accent
    const clip = new THREE.Mesh(
      getBeveledBoxGeometry(eng, 0.12, 0.045, 0.05, 0.01),
      getMaterial(eng, "#FACC15", 0.35, 0.3)
    );
    clip.position.set(-0.22, 0.25, 0.36);
    clip.rotation.z = 0.2;
    headPivot.add(bangL, bangR, midBang, clip);
    return;
  }

  if (archetype === "cewek_modis") {
    const hairTop = new THREE.Mesh(getBeveledBoxGeometry(eng, 0.69, 0.16, 0.69, 0.035), hairMat);
    hairTop.position.set(0, 0.32, -0.01);
    headPivot.add(hairTop);

    const bun = new THREE.Mesh(getBeveledBoxGeometry(eng, 0.3, 0.25, 0.3, 0.05), hairMat);
    bun.position.set(0, 0.49, -0.14);
    bun.castShadow = true;
    headPivot.add(bun);

    const hairTie = new THREE.Mesh(getBeveledBoxGeometry(eng, 0.32, 0.07, 0.32, 0.015), accentMat);
    hairTie.position.set(0, 0.41, -0.14);
    const sideLockL = new THREE.Mesh(getBeveledBoxGeometry(eng, 0.11, 0.36, 0.11, 0.02), hairMat);
    sideLockL.position.set(-0.29, 0.08, 0.26);
    const sideLockR = new THREE.Mesh(getBeveledBoxGeometry(eng, 0.11, 0.36, 0.11, 0.02), hairMat);
    sideLockR.position.set(0.29, 0.08, 0.26);
    headPivot.add(hairTie, sideLockL, sideLockR);
    return;
  }

  if (archetype === "cowok_berjaket") {
    const hoodTop = new THREE.Mesh(getBeveledBoxGeometry(eng, 0.72, 0.18, 0.7, 0.035), accentMat);
    hoodTop.position.set(0, 0.33, -0.03);
    hoodTop.castShadow = true;
    const hoodTrim = new THREE.Mesh(getBoxGeometry(eng, 0.72, 0.04, 0.08), getMaterial(eng, "#F8FAFC", 0.55, 0.05));
    hoodTrim.position.set(0, 0.26, 0.31);
    const bang = new THREE.Mesh(getBeveledBoxGeometry(eng, 0.48, 0.13, 0.14, 0.025), hairMat);
    bang.position.set(0, 0.23, 0.3);
    headPivot.add(hoodTop, hoodTrim, bang);
    return;
  }

  // cowok_biasa / cowok_modis layered blocky hair + sculpted jambul & side fade
  const hairTop = new THREE.Mesh(getBeveledBoxGeometry(eng, 0.7, 0.18, 0.7, 0.035), hairMat);
  hairTop.position.set(0, 0.33, -0.02);
  hairTop.castShadow = true;
  headPivot.add(hairTop);

  const hairBack = new THREE.Mesh(getBeveledBoxGeometry(eng, 0.68, 0.44, 0.16, 0.025), hairMat);
  hairBack.position.set(0, 0.14, -0.3);
  headPivot.add(hairBack);

  const sideFadeL = new THREE.Mesh(getBeveledBoxGeometry(eng, 0.08, 0.26, 0.24, 0.015), hairMat);
  sideFadeL.position.set(-0.32, 0.18, 0.1);
  const sideFadeR = new THREE.Mesh(getBeveledBoxGeometry(eng, 0.08, 0.26, 0.24, 0.015), hairMat);
  sideFadeR.position.set(0.32, 0.18, 0.1);
  headPivot.add(sideFadeL, sideFadeR);

  const jambul = new THREE.Mesh(
    getBeveledBoxGeometry(eng, archetype === "cowok_modis" ? 0.44 : 0.38, archetype === "cowok_modis" ? 0.2 : 0.13, 0.25, 0.035),
    hairMat
  );
  jambul.position.set(0.06, 0.39, 0.23);
  jambul.rotation.z = -0.12;
  headPivot.add(jambul);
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
  }

  return g;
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
  hips.position.y = 0.72; // Leg height sits flush at y = 0
  root.add(hips);

  const skinHex = actor.skinColor || "#F3C6A5";
  const shirtHex = actor.shirtColor || "#0EA5E9";
  const pantsHex = actor.pantsColor || "#1E293B";
  const hairHex = actor.hairColor || "#1E1B18";
  const archetype: CharacterArchetype | "dino_kostum" = actor.archetype || "cowok_biasa";

  // Contact shadow disc grounded at y = 0.014
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(1.35, 1.35),
    new THREE.MeshBasicMaterial({
      map: eng.contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.75,
    })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.014;
  root.add(shadowPlane);

  const shirtMat = getMaterial(eng, shirtHex, 0.72, 0.04);
  const pantsMat = getMaterial(eng, pantsHex, 0.82, 0.03);
  const shoeMat = getMaterial(eng, "#F8FAFC", 0.45, 0.08);
  const soleMat = getMaterial(eng, "#0F172A", 0.75, 0.05);
  const skinMat = getMaterial(eng, skinHex, 0.56, 0.02);

  // Legs (left & right with hip pivots)
  const makeLeg = (xOffset: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(xOffset, 0, 0);

    const legMesh = new THREE.Mesh(
      getBeveledBoxGeometry(eng, 0.25, 0.56, 0.26, 0.025),
      pantsMat
    );
    legMesh.position.y = -0.28;
    legMesh.castShadow = true;
    legMesh.receiveShadow = true;
    pivot.add(legMesh);

    const shoe = new THREE.Mesh(
      getBeveledBoxGeometry(eng, 0.27, 0.14, 0.36, 0.025),
      shoeMat
    );
    shoe.position.set(0, -0.61, 0.045);
    shoe.castShadow = true;
    pivot.add(shoe);

    // Sneaker colored accent stripe + toe cap + lace bar
    const shoeAccent = new THREE.Mesh(
      getBoxGeometry(eng, 0.28, 0.045, 0.14),
      shirtMat
    );
    shoeAccent.position.set(0, -0.61, 0.06);
    pivot.add(shoeAccent);

    const laceBar = new THREE.Mesh(
      getBoxGeometry(eng, 0.16, 0.025, 0.1),
      getMaterial(eng, "#CBD5E1", 0.5, 0.05)
    );
    laceBar.position.set(0, -0.535, 0.09);
    pivot.add(laceBar);

    const sole = new THREE.Mesh(
      getBoxGeometry(eng, 0.285, 0.045, 0.37),
      soleMat
    );
    sole.position.set(0, -0.69, 0.045);
    pivot.add(sole);

    return pivot;
  };

  const leftLegPivot = makeLeg(-0.155);
  const rightLegPivot = makeLeg(0.155);
  hips.add(leftLegPivot, rightLegPivot);

  const roleLower = String(actor.role || "").toLowerCase();
  const isFemale =
    archetype === "cewek_biasa" ||
    archetype === "cewek_modis" ||
    archetype === "cewek_berhijab" ||
    archetype === "cewek_bercadar" ||
    /ibu|mama|mamah|bunda|kakak|rani|siti|dina|cewek/.test(roleLower);
  const isDad = /ayah|bapak|abah|papa|om/.test(roleLower);

  // Torso group
  const torso = new THREE.Group();
  torso.position.y = 0.02;
  hips.add(torso);

  const torsoMesh = new THREE.Mesh(
    getBeveledBoxGeometry(eng, 0.62, 0.7, 0.35, 0.04),
    shirtMat
  );
  torsoMesh.position.y = 0.35;
  torsoMesh.castShadow = true;
  torsoMesh.receiveShadow = true;
  torso.add(torsoMesh);

  // Layered collar & belt buckle
  const collarMat = getMaterial(eng, archetype === "cowok_muslim" ? "#F8FAFC" : "#FFFFFF", 0.5, 0.06);
  const collar = new THREE.Mesh(
    getBeveledBoxGeometry(eng, 0.34, 0.085, 0.37, 0.018),
    collarMat
  );
  collar.position.set(0, 0.68, 0.01);
  torso.add(collar);

  const belt = new THREE.Mesh(
    getBoxGeometry(eng, 0.635, 0.072, 0.365),
    getMaterial(eng, "#0F172A", 0.45, 0.25)
  );
  belt.position.set(0, 0.04, 0);
  const buckle = new THREE.Mesh(
    getBeveledBoxGeometry(eng, 0.13, 0.082, 0.045, 0.01),
    getMaterial(eng, "#FACC15", 0.28, 0.8)
  );
  buckle.position.set(0, 0.04, 0.178);
  torso.add(belt, buckle);

  // Archetype-specific rich torso layering (sitcom quality!)
  if (archetype === "dino_kostum") {
    const belly = new THREE.Mesh(
      getBeveledBoxGeometry(eng, 0.42, 0.5, 0.06, 0.025),
      getMaterial(eng, "#FEF08A", 0.68, 0.03)
    );
    belly.position.set(0, 0.34, 0.16);
    torso.add(belly);
    for (let i = 0; i < 3; i++) {
      const rib = new THREE.Mesh(
        getBoxGeometry(eng, 0.34, 0.025, 0.07),
        getMaterial(eng, "#EAB308", 0.6, 0.05)
      );
      rib.position.set(0, 0.22 + i * 0.12, 0.165);
      torso.add(rib);
    }

    const tail = new THREE.Mesh(
      getBeveledBoxGeometry(eng, 0.22, 0.22, 0.44, 0.035),
      shirtMat
    );
    tail.position.set(0, 0.16, -0.34);
    tail.rotation.x = -0.32;
    torso.add(tail);
  } else if (archetype === "cowok_berjaket") {
    const cordMat = getMaterial(eng, "#F8FAFC", 0.5, 0.05);
    const cordL = new THREE.Mesh(getCylinderGeometry(eng, 0.016, 0.016, 0.22, 8), cordMat);
    cordL.position.set(-0.08, 0.54, 0.185);
    const cordR = new THREE.Mesh(getCylinderGeometry(eng, 0.016, 0.016, 0.2, 8), cordMat);
    cordR.position.set(0.08, 0.55, 0.185);
    const pocket = new THREE.Mesh(
      getBeveledBoxGeometry(eng, 0.38, 0.19, 0.05, 0.015),
      shirtMat
    );
    pocket.position.set(0, 0.21, 0.175);
    const zipper = new THREE.Mesh(
      getBoxGeometry(eng, 0.03, 0.58, 0.025),
      getMaterial(eng, "#CBD5E1", 0.3, 0.7)
    );
    zipper.position.set(0, 0.36, 0.178);
    torso.add(cordL, cordR, pocket, zipper);
  } else if (archetype === "cowok_muslim") {
    const placket = new THREE.Mesh(
      getBoxGeometry(eng, 0.1, 0.44, 0.03),
      getMaterial(eng, "#E2E8F0", 0.5, 0.05)
    );
    placket.position.set(0, 0.46, 0.175);
    torso.add(placket);
    for (let i = 0; i < 3; i++) {
      const btn = new THREE.Mesh(
        getBeveledBoxGeometry(eng, 0.032, 0.032, 0.03, 0.008),
        getMaterial(eng, "#0F172A", 0.4, 0.3)
      );
      btn.position.set(0, 0.56 - i * 0.12, 0.185);
      torso.add(btn);
    }
    const chestPocket = new THREE.Mesh(
      getBeveledBoxGeometry(eng, 0.14, 0.12, 0.03, 0.01),
      getMaterial(eng, "#CBD5E1", 0.5, 0.08)
    );
    chestPocket.position.set(0.16, 0.48, 0.172);
    torso.add(chestPocket);
  } else if (archetype === "cewek_berhijab" || archetype === "cewek_bercadar") {
    // Draped hijab chest layer matching hairColor
    const drape = new THREE.Mesh(
      getBeveledBoxGeometry(eng, 0.56, 0.28, 0.12, 0.03),
      getMaterial(eng, hairHex, 0.56, 0.04)
    );
    drape.position.set(0, 0.55, 0.155);
    torso.add(drape);
    // Homey sitcom apron for Ibu role
    if (/ibu|mama|mamah|bunda/.test(roleLower)) {
      const apron = new THREE.Mesh(
        getBeveledBoxGeometry(eng, 0.42, 0.46, 0.04, 0.015),
        getMaterial(eng, "#FEF3C7", 0.72, 0.02)
      );
      apron.position.set(0, 0.27, 0.178);
      const apronPocket = new THREE.Mesh(
        getBeveledBoxGeometry(eng, 0.24, 0.13, 0.03, 0.01),
        getMaterial(eng, "#FDE68A", 0.7, 0.02)
      );
      apronPocket.position.set(0, 0.21, 0.195);
      torso.add(apron, apronPocket);
    }
  } else {
    // Crisp tee/shirt chest badge + side pocket detail
    const chestPatch = new THREE.Mesh(
      getBeveledBoxGeometry(eng, 0.15, 0.12, 0.03, 0.01),
      getMaterial(eng, "#FACC15", 0.45, 0.12)
    );
    chestPatch.position.set(0.15, 0.49, 0.175);
    const hemStripe = new THREE.Mesh(
      getBoxGeometry(eng, 0.63, 0.055, 0.36),
      getMaterial(eng, "#FFFFFF", 0.55, 0.05)
    );
    hemStripe.position.set(0, 0.14, 0);
    torso.add(chestPatch, hemStripe);
  }

  // Head pivot + dynamic CanvasTexture face
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.72, 0);
  torso.add(headPivot);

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

  const faceMat = new THREE.MeshToonMaterial({
    map: faceSlot.tex,
    gradientMap: eng.toonGradientTex,
  });

  // Cube head with face on +Z face (material index 4 on BoxGeometry)
  const headMaterials = [skinMat, skinMat, skinMat, skinMat, faceMat, skinMat];
  const headMesh = new THREE.Mesh(getBoxGeometry(eng, 0.62, 0.58, 0.6), headMaterials);
  headMesh.position.y = 0.31;
  headMesh.castShadow = true;
  headMesh.receiveShadow = true;
  headPivot.add(headMesh);

  // Subtle blocky ears for depth
  const earL = new THREE.Mesh(getBeveledBoxGeometry(eng, 0.065, 0.16, 0.14, 0.015), skinMat);
  earL.position.set(-0.32, 0.29, 0);
  const earR = new THREE.Mesh(getBeveledBoxGeometry(eng, 0.065, 0.16, 0.14, 0.015), skinMat);
  earR.position.set(0.32, 0.29, 0);
  headPivot.add(earL, earR);

  // Signature comedy glasses for Bapak / Om roles
  if (isDad) {
    const frameMat = getMaterial(eng, "#0F172A", 0.3, 0.6);
    const frameL = new THREE.Mesh(getBoxGeometry(eng, 0.18, 0.13, 0.03), frameMat);
    frameL.position.set(-0.135, 0.355, 0.312);
    const frameR = new THREE.Mesh(getBoxGeometry(eng, 0.18, 0.13, 0.03), frameMat);
    frameR.position.set(0.135, 0.355, 0.312);
    const glassMat = new THREE.MeshStandardMaterial({
      color: "#E0F2FE",
      transparent: true,
      opacity: 0.38,
      roughness: 0.12,
      metalness: 0.2,
    });
    const lensL = new THREE.Mesh(getBoxGeometry(eng, 0.135, 0.09, 0.035), glassMat);
    lensL.position.set(-0.135, 0.355, 0.316);
    const lensR = new THREE.Mesh(getBoxGeometry(eng, 0.135, 0.09, 0.035), glassMat);
    lensR.position.set(0.135, 0.355, 0.316);
    const bridge = new THREE.Mesh(getBoxGeometry(eng, 0.1, 0.025, 0.03), frameMat);
    bridge.position.set(0, 0.36, 0.314);
    headPivot.add(frameL, frameR, lensL, lensR, bridge);
  }

  // Hair / Headgear group mounted on head center
  const headgearMount = new THREE.Group();
  headgearMount.position.y = 0.31;
  headPivot.add(headgearMount);
  addBlockyHeadgear(eng, headgearMount, archetype, hairHex, shirtHex);

  // Arms with cuff trim & wristwatch detail
  const makeArm = (xOffset: number, attachMount: boolean) => {
    const pivot = new THREE.Group();
    pivot.position.set(xOffset, 0.62, 0);

    const sleeve = new THREE.Mesh(
      getBeveledBoxGeometry(eng, 0.21, 0.42, 0.22, 0.028),
      shirtMat
    );
    sleeve.position.y = -0.18;
    sleeve.castShadow = true;
    pivot.add(sleeve);

    // Subtle sleeve cuff trim
    const cuff = new THREE.Mesh(
      getBoxGeometry(eng, 0.22, 0.045, 0.23),
      getMaterial(eng, "#F8FAFC", 0.55, 0.05)
    );
    cuff.position.y = -0.35;
    pivot.add(cuff);

    const hand = new THREE.Mesh(
      getBeveledBoxGeometry(eng, 0.185, 0.19, 0.19, 0.028),
      skinMat
    );
    hand.position.y = -0.47;
    hand.castShadow = true;
    pivot.add(hand);

    // Wristwatch on left arm for lively daily-life vibe
    if (!attachMount) {
      const watchStrap = new THREE.Mesh(
        getBoxGeometry(eng, 0.198, 0.04, 0.205),
        getMaterial(eng, "#1E293B", 0.35, 0.5)
      );
      watchStrap.position.y = -0.405;
      const watchFace = new THREE.Mesh(
        getBoxGeometry(eng, 0.07, 0.055, 0.03),
        getMaterial(eng, "#38BDF8", 0.25, 0.4, "#38BDF8", 0.4)
      );
      watchFace.position.set(0, -0.405, 0.105);
      pivot.add(watchStrap, watchFace);
    }

    const mount = new THREE.Group();
    if (attachMount) {
      mount.position.set(0, -0.52, 0.14);
      pivot.add(mount);
    }

    return { pivot, mount };
  };

  const leftArm = makeArm(-0.44, false);
  const rightArm = makeArm(0.44, true);
  torso.add(leftArm.pivot, rightArm.pivot);

  const propId = (actor.prop as BlockyPropId) || "none";
  const propMesh = buildPropMesh(eng, propId);
  if (propMesh) {
    rightArm.mount.add(propMesh);
  }

  // Crisp pastel cel-shaded brown ink contour around all solid actor & prop parts
  attachInkOutlines(eng, root, 0.026);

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
  const action = rawAction.toLowerCase();
  const phase = t + seed * 1.7;
  const p = Math.min(1, Math.max(0, t / Math.max(1, dur)));

  // Reset base transforms
  rig.hips.position.y = 0.72;
  rig.hips.rotation.set(0, 0, 0);
  rig.torso.rotation.set(0, 0, 0);
  rig.headPivot.rotation.set(0, 0, 0);
  rig.leftArmPivot.rotation.set(0, 0, 0.08);
  rig.rightArmPivot.rotation.set(0, 0, -0.08);
  rig.leftLegPivot.rotation.set(0, 0, 0);
  rig.rightLegPivot.rotation.set(0, 0, 0);

  if (action === "berjalan" || action === "jalan") {
    const stride = Math.sin(phase * 6.5);
    rig.leftLegPivot.rotation.x = stride * 0.55;
    rig.rightLegPivot.rotation.x = -stride * 0.55;
    rig.leftArmPivot.rotation.x = -stride * 0.45;
    rig.rightArmPivot.rotation.x = stride * 0.45;
    rig.hips.position.y = 0.72 + Math.abs(stride) * 0.06;
    rig.torso.rotation.x = 0.06;
    rig.headPivot.rotation.y = Math.sin(phase * 2.2) * 0.08;
  } else if (action === "berlari" || action === "lari") {
    const stride = Math.sin(phase * 12);
    rig.leftLegPivot.rotation.x = stride * 0.85;
    rig.rightLegPivot.rotation.x = -stride * 0.85;
    rig.leftArmPivot.rotation.x = -stride * 0.85;
    rig.rightArmPivot.rotation.x = stride * 0.85;
    rig.hips.position.y = 0.72 + Math.abs(stride) * 0.14;
    rig.torso.rotation.x = 0.24;
    rig.headPivot.rotation.x = -0.14;
  } else if (action === "kaget" || action === "syok") {
    const burst = Math.exp(-Math.max(0, t - 0.15) * 3.5);
    const jump = Math.sin(Math.min(1, p * 3.2) * Math.PI) * 0.34;
    rig.hips.position.y = 0.72 + jump;
    rig.torso.rotation.x = -0.22 * (0.4 + burst * 0.6);
    rig.headPivot.rotation.x = -0.18;
    rig.headPivot.rotation.z = Math.sin(phase * 24) * 0.06 * burst;
    rig.leftArmPivot.rotation.x = -2.25;
    rig.leftArmPivot.rotation.z = 0.42;
    rig.rightArmPivot.rotation.x = -2.25;
    rig.rightArmPivot.rotation.z = -0.42;
  } else if (action === "marah" || action === "mengomel") {
    const jab = Math.sin(phase * 11) * 0.24;
    rig.torso.rotation.x = 0.16;
    rig.torso.rotation.z = Math.sin(phase * 15) * 0.04;
    rig.headPivot.rotation.y = Math.sin(phase * 10) * 0.12;
    rig.rightArmPivot.rotation.x = -1.45 + jab;
    rig.rightArmPivot.rotation.z = -0.18;
    rig.leftArmPivot.rotation.x = -0.5 + Math.cos(phase * 9) * 0.2;
    rig.leftArmPivot.rotation.z = 0.28;
    rig.hips.position.y = 0.72 + Math.abs(Math.sin(phase * 8)) * 0.04;
  } else if (action === "sedih" || action === "lemas") {
    rig.hips.position.y = 0.68;
    rig.torso.rotation.x = 0.22;
    rig.headPivot.rotation.x = 0.32;
    rig.headPivot.rotation.z = Math.sin(phase * 1.8) * 0.06;
    rig.leftArmPivot.rotation.x = 0.15;
    rig.rightArmPivot.rotation.x = 0.15;
  } else if (action === "tertawa" || action === "girang") {
    const bounce = Math.abs(Math.sin(phase * 8.5)) * 0.18;
    rig.hips.position.y = 0.72 + bounce;
    rig.torso.rotation.x = -0.12;
    rig.headPivot.rotation.x = -0.22 + Math.sin(phase * 14) * 0.08;
    rig.leftArmPivot.rotation.x = -2.4 + Math.sin(phase * 10) * 0.3;
    rig.leftArmPivot.rotation.z = 0.4;
    rig.rightArmPivot.rotation.x = -2.4 - Math.sin(phase * 10) * 0.3;
    rig.rightArmPivot.rotation.z = -0.4;
  } else if (action === "berpikir" || action === "bingung") {
    rig.headPivot.rotation.z = 0.18 + Math.sin(phase * 2) * 0.04;
    rig.headPivot.rotation.y = Math.sin(phase * 1.6) * 0.1;
    rig.rightArmPivot.rotation.x = -1.65;
    rig.rightArmPivot.rotation.z = 0.35;
    rig.leftArmPivot.rotation.x = -0.35;
    rig.leftArmPivot.rotation.z = -0.22;
  } else if (action === "nunjuk") {
    rig.torso.rotation.y = -0.18;
    rig.rightArmPivot.rotation.x = -1.52 + Math.sin(phase * 5) * 0.08;
    rig.rightArmPivot.rotation.z = -0.05;
    rig.leftArmPivot.rotation.z = 0.18;
  } else if (action === "main_hp") {
    rig.headPivot.rotation.x = 0.28 + Math.sin(phase * 3) * 0.04;
    rig.rightArmPivot.rotation.x = -1.05;
    rig.rightArmPivot.rotation.z = 0.25;
    rig.leftArmPivot.rotation.x = -0.95;
    rig.leftArmPivot.rotation.z = -0.22;
  } else if (action === "duduk") {
    rig.hips.position.y = 0.42;
    rig.leftLegPivot.rotation.x = -1.35;
    rig.rightLegPivot.rotation.x = -1.35;
    rig.torso.rotation.x = 0.06;
    rig.leftArmPivot.rotation.x = -0.55;
    rig.rightArmPivot.rotation.x = -0.55;
  } else if (action === "melambai") {
    rig.rightArmPivot.rotation.x = -2.55;
    rig.rightArmPivot.rotation.z = -0.45 + Math.sin(phase * 10) * 0.38;
    rig.headPivot.rotation.z = -0.08;
    rig.hips.position.y = 0.72 + Math.abs(Math.sin(phase * 4)) * 0.05;
  } else if (action === "jempol") {
    rig.torso.rotation.y = -0.14;
    rig.rightArmPivot.rotation.x = -1.25;
    rig.rightArmPivot.rotation.z = -0.15;
    rig.headPivot.rotation.z = -0.06;
    rig.hips.position.y = 0.72 + Math.abs(Math.sin(phase * 3.5)) * 0.03;
  } else if (action === "tepuk_tangan") {
    const clap = Math.sin(phase * 14) * 0.25;
    rig.rightArmPivot.rotation.x = -1.15;
    rig.rightArmPivot.rotation.z = 0.42 + clap;
    rig.leftArmPivot.rotation.x = -1.15;
    rig.leftArmPivot.rotation.z = -0.42 - clap;
    rig.hips.position.y = 0.72 + Math.abs(Math.sin(phase * 7)) * 0.05;
  } else if (action === "angkat_bahu") {
    rig.leftArmPivot.rotation.x = -0.5;
    rig.leftArmPivot.rotation.z = 0.65;
    rig.rightArmPivot.rotation.x = -0.5;
    rig.rightArmPivot.rotation.z = -0.65;
    rig.headPivot.rotation.z = 0.16;
  } else if (action === "joget" || action === "merayakan") {
    const bounce = Math.abs(Math.sin(phase * 9)) * 0.16;
    rig.hips.position.y = 0.72 + bounce;
    rig.torso.rotation.z = Math.sin(phase * 4.5) * 0.12;
    rig.leftArmPivot.rotation.x = -2.25 + Math.sin(phase * 9) * 0.35;
    rig.leftArmPivot.rotation.z = 0.35;
    rig.rightArmPivot.rotation.x = -2.25 - Math.sin(phase * 9) * 0.35;
    rig.rightArmPivot.rotation.z = -0.35;
  } else if (action === "mengangguk") {
    rig.headPivot.rotation.x = Math.sin(phase * 8) * 0.24;
    rig.hips.position.y = 0.72 + Math.sin(phase * 2.5) * 0.02;
  } else if (action === "geleng") {
    rig.headPivot.rotation.y = Math.sin(phase * 9) * 0.34;
    rig.hips.position.y = 0.72 + Math.sin(phase * 2.5) * 0.02;
  } else if (action === "tutup_muka") {
    rig.headPivot.rotation.x = 0.22;
    rig.leftArmPivot.rotation.x = -1.95;
    rig.leftArmPivot.rotation.z = -0.34;
    rig.rightArmPivot.rotation.x = -1.95;
    rig.rightArmPivot.rotation.z = 0.34;
  } else if (action === "sujud_lelah") {
    rig.hips.position.y = 0.56;
    rig.torso.rotation.x = 0.32;
    rig.headPivot.rotation.x = 0.28;
    rig.leftArmPivot.rotation.x = 0.18;
    rig.rightArmPivot.rotation.x = 0.18;
  } else if (action === "mengendap") {
    const step = Math.sin(phase * 6);
    rig.hips.position.y = 0.62 + Math.abs(step) * 0.04;
    rig.torso.rotation.x = 0.22;
    rig.leftLegPivot.rotation.x = step * 0.4;
    rig.rightLegPivot.rotation.x = -step * 0.4;
    rig.leftArmPivot.rotation.x = -0.65;
    rig.rightArmPivot.rotation.x = -0.65;
  } else if (action === "bicara") {
    rig.torso.rotation.y = Math.sin(phase * 3.1) * 0.08;
    rig.headPivot.rotation.x = Math.sin(phase * 6.5) * 0.07;
    rig.headPivot.rotation.y = Math.sin(phase * 2.4) * 0.1;
    rig.rightArmPivot.rotation.x = -0.75 + Math.sin(phase * 6) * 0.32;
    rig.rightArmPivot.rotation.z = -0.22;
    rig.leftArmPivot.rotation.x = -0.42 + Math.cos(phase * 5) * 0.22;
    rig.leftArmPivot.rotation.z = 0.18;
  } else {
    // idle
    rig.hips.position.y = 0.72 + Math.sin(phase * 2.5) * 0.025;
    rig.headPivot.rotation.y = Math.sin(phase * 1.4) * 0.09;
    rig.leftArmPivot.rotation.x = Math.sin(phase * 2.2) * 0.06;
    rig.rightArmPivot.rotation.x = -Math.sin(phase * 2.2) * 0.06;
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

  if (env === "jalan") {
    // Outdoor extended ground + sidewalk + road + trees + streetlamp + distant blocks (no boxed walls!)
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
    const road = new THREE.Mesh(
      getBoxGeometry(eng, 26, 0.04, 4.6),
      roadMat
    );
    road.position.set(0, 0.02, 1.1);
    road.receiveShadow = true;
    g.add(road);

    // Road dashed center line
    const lineMat = getMaterial(eng, "#FACC15", 0.6, 0.05);
    for (let x = -10; x <= 10; x += 2.4) {
      const dash = new THREE.Mesh(getBoxGeometry(eng, 1.2, 0.045, 0.16), lineMat);
      dash.position.set(x, 0.025, 1.1);
      g.add(dash);
    }

    // Sidewalk curb
    const sidewalk = new THREE.Mesh(
      getBoxGeometry(eng, 26, 0.12, 3.2),
      getMaterial(eng, isNight ? "#475569" : "#CBD5E1", 0.78, 0.04)
    );
    sidewalk.position.set(0, 0.06, -2.1);
    sidewalk.receiveShadow = true;
    g.add(sidewalk);

    // Blocky Trees (3-part composite each)
    const treePositions: [number, number, number][] = [
      [-4.2, 0, -4.4],
      [4.5, 0, -4.8],
      [-7.4, 0, -6.2],
      [7.2, 0, -5.8],
    ];
    treePositions.forEach(([tx, ty, tz], idx) => {
      const tree = new THREE.Group();
      tree.position.set(tx, ty, tz);
      const trunk = new THREE.Mesh(
        getBeveledBoxGeometry(eng, 0.45, 1.6, 0.45, 0.03),
        getMaterial(eng, "#78350F", 0.88, 0.02)
      );
      trunk.position.y = 0.8;
      trunk.castShadow = true;
      const leaves1 = new THREE.Mesh(
        getBeveledBoxGeometry(eng, 1.65, 1.1, 1.65, 0.06),
        getMaterial(eng, idx % 2 === 0 ? "#16A34A" : "#22C55E", 0.76, 0.02)
      );
      leaves1.position.y = 2.0;
      leaves1.castShadow = true;
      const leaves2 = new THREE.Mesh(
        getBeveledBoxGeometry(eng, 1.1, 0.75, 1.1, 0.05),
        getMaterial(eng, "#4ADE80", 0.76, 0.02)
      );
      leaves2.position.y = 2.75;
      tree.add(trunk, leaves1, leaves2);
      g.add(tree);
    });

    // Blocky Houses in background
    const houseSpecs = [
      { x: -3.2, z: -7.5, w: 3.2, h: 2.6, wall: "#FEF3C7", roof: "#EF4444" },
      { x: 2.9, z: -8.2, w: 3.6, h: 3.0, wall: "#DBEAFE", roof: "#2563EB" },
    ];
    houseSpecs.forEach((hs) => {
      const house = new THREE.Group();
      house.position.set(hs.x, 0, hs.z);
      const body = new THREE.Mesh(
        getBeveledBoxGeometry(eng, hs.w, hs.h, 2.6, 0.04),
        getMaterial(eng, hs.wall, 0.8, 0.03)
      );
      body.position.y = hs.h / 2;
      body.castShadow = true;
      const roof = new THREE.Mesh(
        getBeveledBoxGeometry(eng, hs.w + 0.4, 0.55, 3.0, 0.04),
        getMaterial(eng, hs.roof, 0.7, 0.06)
      );
      roof.position.y = hs.h + 0.25;
      const winMat = isNight
        ? getMaterial(eng, "#FDE047", 0.3, 0.1, "#FACC15", 1.2)
        : getMaterial(eng, "#38BDF8", 0.25, 0.2);
      const win = new THREE.Mesh(getBoxGeometry(eng, 0.85, 0.75, 0.08), winMat);
      win.position.set(0, hs.h * 0.55, 1.31);
      house.add(body, roof, win);
      g.add(house);
    });

    // Streetlamp
    const lamp = new THREE.Group();
    lamp.position.set(2.4, 0.12, -1.6);
    const pole = new THREE.Mesh(
      getCylinderGeometry(eng, 0.07, 0.09, 3.4, 8),
      getMaterial(eng, "#334155", 0.4, 0.65)
    );
    pole.position.y = 1.7;
    const arm = new THREE.Mesh(
      getBoxGeometry(eng, 0.7, 0.08, 0.08),
      getMaterial(eng, "#334155", 0.4, 0.65)
    );
    arm.position.set(-0.3, 3.35, 0);
    const bulb = new THREE.Mesh(
      getBeveledBoxGeometry(eng, 0.26, 0.16, 0.24, 0.02),
      getMaterial(eng, "#FEF08A", 0.2, 0.1, "#FACC15", isNight || isDusk ? 1.8 : 0.3)
    );
    bulb.position.set(-0.56, 3.25, 0);
    lamp.add(pole, arm, bulb);
    g.add(lamp);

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
    new THREE.PlaneGeometry(18, 18),
    indoorFloorMat
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  g.add(floor);

  const wallMat = getMaterial(eng, wallColor, 0.85, 0.02);
  const backWall = new THREE.Mesh(getBoxGeometry(eng, 14, 6.2, 0.25), wallMat);
  backWall.position.set(0, 3.1, -3.4);
  backWall.receiveShadow = true;
  g.add(backWall);

  const sideWallL = new THREE.Mesh(getBoxGeometry(eng, 0.25, 6.2, 12), wallMat);
  sideWallL.position.set(-5.2, 3.1, 1.5);
  sideWallL.receiveShadow = true;
  g.add(sideWallL);

  const baseboardMat = getMaterial(eng, isNight ? "#334155" : "#F8FAFC", 0.6, 0.05);
  const baseboard = new THREE.Mesh(getBoxGeometry(eng, 14, 0.22, 0.3), baseboardMat);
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

function inferFromScene(ctx: BlockyRenderContext): Required<BlockyDirectorInput> & { actors: BlockyActorSpec[] } {
  const { scene, sceneIndex, style, accentColor, character, director } = ctx;
  const text = `${scene.headline || ""} ${scene.narasi || ""} ${scene.visualAction || ""} ${scene.visualCue || ""}`.toLowerCase();

  // 1. Resolve Mood (supports 9 pastel diorama moods + Indonesian keyword inference)
  const rawMood = String(director?.mood || scene.sceneMood || "auto").toLowerCase();
  const explicitMoods: BlockyMoodId[] = [
    "day", "interior", "golden", "overcast", "dream", "dusk", "night", "dark", "eerie", "paper",
  ];
  let mood: Exclude<BlockyMoodId, "paper">;
  if (rawMood !== "auto" && explicitMoods.includes(rawMood as BlockyMoodId)) {
    mood = resolveMoodConfig(rawMood).id;
  } else if (/\bhoror|hantu|setan|listrik mati|seram|misteri gelap\b/.test(text)) {
    mood = "dark";
  } else if (/\bhutan|angker|kabut|misteri\b/.test(text)) {
    mood = "eerie";
  } else if (/\bmalam|gelap|jam 2|tengah malam|begadang\b/.test(text)) {
    mood = "night";
  } else if (/\bsore|senja|nostalgia|haru|pulang\b/.test(text)) {
    mood = "golden";
  } else if (/\bmagrib|petang\b/.test(text)) {
    mood = "dusk";
  } else if (/\bhujan|mendung|gerimis\b/.test(text)) {
    mood = "overcast";
  } else if (/\bmimpi|ajaib|khayal|kenangan\b/.test(text)) {
    mood = "dream";
  } else {
    mood = sceneIndex % 4 === 3 ? "golden" : "day";
  }

  // 2. Resolve Environment
  const rawEnv = String(director?.environment || "").toLowerCase();
  let environment: BlockyEnvId = "ruang_tamu";
  if (rawEnv === "kamar" || rawEnv === "dapur" || rawEnv === "jalan" || rawEnv === "kantor" || rawEnv === "studio" || rawEnv === "ruang_tamu") {
    environment = rawEnv as BlockyEnvId;
  } else if (/\bkamar|tidur|kasur|selimut|bangun\b/.test(text)) {
    environment = "kamar";
  } else if (/\bdapur|masak|seblak|mie|makan|kompor|panci|kulkas|warung\b/.test(text)) {
    environment = "dapur";
  } else if (/\bjalan|luar|tetangga|motor|sekolah|pasar|hujan|lari|kabur|gang\b/.test(text)) {
    environment = "jalan";
  } else if (/\bkantor|kerja|laptop|deadline|tugas|kampus|kuliah|boss|rapat\b/.test(text)) {
    environment = "kantor";
  } else if (sceneIndex % 3 === 1 && /\bdata|tips|rahasia|fakta\b/.test(text)) {
    environment = "studio";
  }

  // 3. Resolve Hero Action & Expression & Prop
  const poseHint = `${scene.characterPose || ""} ${text}`;
  let heroAction: BlockyAction = "bicara";
  let heroExpr: BlockyExpression = "bicara";
  let heroProp: BlockyPropId = "none";

  if (/\bkaget|syok|panik|astaga|waduh|terkejut|melongo|anjir|buset\b/.test(poseHint)) {
    heroAction = "kaget";
    heroExpr = "kaget";
  } else if (/\bmarah|kesal|ngamuk|teriak|omelan|emosi|geram\b/.test(poseHint)) {
    heroAction = "marah";
    heroExpr = "marah";
  } else if (/\bsedih|nangis|kecewa|gagal|lemas|capek|pusing\b/.test(poseHint)) {
    heroAction = "sedih";
    heroExpr = "sedih";
  } else if (/\bketawa|tertawa|ngakak|senang|hore|berhasil|cuan|girang\b/.test(poseHint)) {
    heroAction = "tertawa";
    heroExpr = "senang";
  } else if (/\blari|kabur|kejar|buru-buru\b/.test(poseHint)) {
    heroAction = "berlari";
    heroExpr = "kaget";
  } else if (/\bjalan|melangkah|pulang|pergi\b/.test(poseHint)) {
    heroAction = "berjalan";
    heroExpr = "normal";
  } else if (/\bmain hp|scroll|chat|wa|tiktok|notif|telepon|hp\b/.test(poseHint)) {
    heroAction = "main_hp";
    heroExpr = "curiga";
    heroProp = "hp";
  } else if (/\bpikir|bingung|curiga|aneh|misteri|kenapa\b/.test(poseHint)) {
    heroAction = "berpikir";
    heroExpr = "curiga";
  } else if (/\bnunjuk|tunjuk|lihat\b/.test(poseHint)) {
    heroAction = "nunjuk";
    heroExpr = "bicara";
  }

  if (heroProp === "none") {
    if (/\buang|rupiah|gaji|dompet|cuan|bayar|duit\b/.test(text)) heroProp = "uang";
    else if (/\bseblak|bakso|makan|mie|mangkok|lapar\b/.test(text)) heroProp = "mangkok";
    else if (/\bsapu|bersih|beberes\b/.test(text)) heroProp = "sapu";
    else if (/\bkopi|teh|minum|gelas\b/.test(text)) heroProp = "kopi";
    else if (/\bbuku|belajar|tugas|ujian\b/.test(text)) heroProp = "buku";
    else if (/\bkado|hadiah|paket\b/.test(text)) heroProp = "kado";
    else if (/\bhape|hp|chat|notif\b/.test(text)) heroProp = "hp";
  }

  // 4. Actors list (either from explicit AI director or smart multi-character auto-cast driven by speakerName)
  const speakerRaw = String(scene.speakerName || "").trim();
  const speakerLower = speakerRaw.toLowerCase();
  let autoSpeakingIdx = 0;

  let actors: BlockyActorSpec[];
  if (Array.isArray(director?.actors) && director.actors.length > 0) {
    actors = director.actors.map((a, idx) => ({
      ...a,
      archetype:
        a.archetype ||
        (idx === 0 && character ? character.archetype : undefined) ||
        (a.role === "ibu" || a.role === "mamah"
          ? "cewek_berhijab"
          : a.role === "ayah" || a.role === "bapak" || a.role === "abah"
            ? "cowok_muslim"
            : a.role === "kakak"
              ? "cewek_modis"
              : a.role === "dino"
                ? "dino_kostum"
                : "cowok_biasa"),
      shirtColor:
        a.shirtColor ||
        (idx === 0 && character ? character.primaryColor : undefined) ||
        (a.role === "ibu" ? "#EC4899" : a.role === "ayah" ? "#F8FAFC" : a.role === "dino" ? "#22C55E" : "#0EA5E9"),
      pantsColor:
        a.pantsColor ||
        (idx === 0 && character ? character.secondaryColor : undefined) ||
        "#1E293B",
      skinColor:
        a.skinColor ||
        (idx === 0 && character ? character.skinColor : undefined) ||
        "#F3C6A5",
      hairColor:
        a.hairColor ||
        (idx === 0 && character ? character.hairOrHeadwearColor : undefined) ||
        (a.role === "ibu" ? "#F43F5E" : "#1E1B18"),
    }));
  } else {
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

    const mentionsMom = /\bibu|mama|mamah|emak|bunda\b/.test(text) || /\bibu|mama|mamah|emak|bunda\b/.test(speakerLower);
    const mentionsDad = /\bayah|bapak|abah|papa|om\b/.test(text) || /\bayah|bapak|abah|papa|om\b/.test(speakerLower);
    const mentionsDino = /\bdino|kostum|adik|bocil\b/.test(text) || /\bdino|adik|bocil\b/.test(speakerLower);
    const mentionsSis = /\bkakak|kak|mbak|rani|dina|cewek|teman|sahabat|dito|bos\b/.test(text) || /\bkakak|kak|mbak|rani|dina|teman|dito|bos\b/.test(speakerLower);

    const isMomSpeaker = /\bibu|mama|mamah|emak|bunda\b/.test(speakerLower);
    const isDadSpeaker = /\bayah|bapak|abah|papa|om\b/.test(speakerLower);
    const isDinoSpeaker = /\bdino|adik|bocil\b/.test(speakerLower);
    const isSisSpeaker = /\bkakak|kak|mbak|rani|dina|teman|dito|bos\b/.test(speakerLower);

    const cast: BlockyActorSpec[] = [heroActor];
    if (mentionsMom) {
      cast.push({
        role: "ibu",
        archetype: "cewek_berhijab",
        shirtColor: "#EC4899",
        pantsColor: "#4C1D95",
        hairColor: "#F43F5E",
        action: isMomSpeaker ? (heroAction === "marah" ? "marah" : "bicara") : "berpikir",
        expression: isMomSpeaker ? (heroExpr === "normal" ? "bicara" : heroExpr) : "curiga",
        prop: /\bmasak|dapur|sapu\b/.test(text) ? "sapu" : "none",
      });
      if (isMomSpeaker) autoSpeakingIdx = cast.length - 1;
    }
    if (mentionsDad && cast.length < 3) {
      cast.push({
        role: "ayah",
        archetype: "cowok_muslim",
        shirtColor: "#F8FAFC",
        pantsColor: "#1E293B",
        hairColor: "#111827",
        action: isDadSpeaker ? (heroAction === "kaget" ? "kaget" : "bicara") : "berpikir",
        expression: isDadSpeaker ? (heroExpr === "normal" ? "bicara" : heroExpr) : "curiga",
        prop: "kopi",
      });
      if (isDadSpeaker) autoSpeakingIdx = cast.length - 1;
    }
    if (mentionsDino && cast.length < 3) {
      cast.push({
        role: "dino",
        archetype: "dino_kostum",
        shirtColor: "#22C55E",
        pantsColor: "#16A34A",
        action: isDinoSpeaker ? "bicara" : heroAction === "kaget" ? "tertawa" : "melambai",
        expression: isDinoSpeaker ? (heroExpr === "normal" ? "bicara" : heroExpr) : "senang",
      });
      if (isDinoSpeaker) autoSpeakingIdx = cast.length - 1;
    }
    if (mentionsSis && cast.length < 3) {
      const isMaleFriend = /\bdito|bos|budi|andi|reza\b/.test(`${text} ${speakerLower}`);
      cast.push({
        role: isMaleFriend ? "teman" : "kakak",
        archetype: isMaleFriend ? "cowok_berjaket" : "cewek_modis",
        shirtColor: "#F59E0B",
        pantsColor: "#0F172A",
        hairColor: "#3B241A",
        action: isSisSpeaker ? "bicara" : "idle",
        expression: isSisSpeaker ? (heroExpr === "normal" ? "bicara" : heroExpr) : "senang",
      });
      if (isSisSpeaker) autoSpeakingIdx = cast.length - 1;
    }

    // If a non-hero speaker speaks, let hero react subtly instead of also talking
    if (speakerRaw && autoSpeakingIdx > 0) {
      heroActor.action = heroAction === "kaget" || heroAction === "sedih" ? heroAction : "idle";
      heroActor.expression = heroExpr === "kaget" || heroExpr === "sedih" || heroExpr === "marah" ? heroExpr : "curiga";
    } else if (speakerRaw && autoSpeakingIdx === 0 && heroActor.action === "idle") {
      heroActor.action = "bicara";
      heroActor.expression = heroExpr === "normal" ? "bicara" : heroExpr;
    }

    // Stage spacing cleanly for 1, 2, or 3 sitcom actors
    if (cast.length === 2) {
      cast[0].x = -0.78;
      cast[0].z = 0.24;
      cast[0].rotY = 0.56;
      cast[1].x = 0.78;
      cast[1].z = 0.08;
      cast[1].rotY = -0.58;
    } else if (cast.length >= 3) {
      cast[0].x = -1.1;
      cast[0].z = 0.16;
      cast[0].rotY = 0.62;
      cast[1].x = 0;
      cast[1].z = -0.35;
      cast[1].rotY = 0;
      cast[2].x = 1.1;
      cast[2].z = 0.16;
      cast[2].rotY = -0.62;
    }
    actors = cast;
  }

  // 5. Camera framing
  const rawCam = String(director?.camera || scene.camera || "auto").toLowerCase();
  let cameraShot: BlockyCameraShot = "medium";
  if (rawCam === "closeup" || rawCam === "crash") cameraShot = rawCam === "crash" ? "crash" : "closeup";
  else if (rawCam === "wide" || rawCam === "pull") cameraShot = "wide";
  else if (rawCam === "over_shoulder") cameraShot = "over_shoulder";
  else if (rawCam === "low_angle" || rawCam === "tilt-up") cameraShot = "low_angle";
  else if (rawCam === "shake") cameraShot = "shake";
  else if (rawCam === "orbit") cameraShot = "orbit";
  else if (heroAction === "kaget" || heroAction === "marah") cameraShot = "closeup";
  else if (actors.length > 1 && sceneIndex % 2 === 1) cameraShot = "over_shoulder";
  else if (sceneIndex % 3 === 2) cameraShot = "wide";

  return {
    environment,
    mood,
    camera: cameraShot,
    actors,
    accentColor: director?.accentColor || accentColor || style.accentColor || "#FACC15",
    secondaryColor: director?.secondaryColor || style.secondaryColor || "#22C55E",
    cameraFocusX: director?.cameraFocusX ?? 0,
    cameraFocusY: director?.cameraFocusY ?? 1.28,
    cameraFocusZ: director?.cameraFocusZ ?? 0.1,
    speakingActorIndex: director?.speakingActorIndex ?? autoSpeakingIdx,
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
  const spec = inferFromScene(renderData);
  const t = Math.max(0, progress) * Math.max(1, Number(renderData.scene.durationSec) || 4);
  const dur = Math.max(1, Number(renderData.scene.durationSec) || 4);

  // Target WebGL canvas dimensions (capped for software WebGL, crisp 1080x1920 on hardware GPU)
  const maxDim = eng.isSoftwareGl ? 640 : 1280;
  const scaleDown = Math.max(w, h) > maxDim ? maxDim / Math.max(w, h) : 1;
  const rw = Math.max(160, Math.round(w * scaleDown));
  const rh = Math.max(160, Math.round(h * scaleDown));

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
  const fogNear = spec.environment === "jalan" ? moodCfg.fogNear - 1 : moodCfg.fogNear;
  const fogFar = spec.environment === "jalan" ? moodCfg.fogFar - 2 : moodCfg.fogFar;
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
                if (obj.geometry instanceof THREE.PlaneGeometry) obj.geometry.dispose();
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
  const blinkWave = Math.sin(globalTime * 2.1 + sceneIndex);
  const blinkAmt = blinkWave > 0.97 ? 1 : 0;

  actors.forEach((actorSpec, idx) => {
    const hasDialogueSpeaker = Boolean(renderData.scene.speakerName?.trim());
    const isSpeaking =
      idx === spec.speakingActorIndex &&
      (hasDialogueSpeaker ||
        actorSpec.action === "bicara" ||
        actorSpec.action === "marah" ||
        actorSpec.expression === "bicara");
    const mouthOpen = isSpeaking ? Math.abs(Math.sin(globalTime * 14.5 + idx)) * 0.9 : 0;
    const gazeX =
      actors.length > 1
        ? idx === 0
          ? 0.35
          : idx === actors.length - 1
            ? -0.35
            : Math.sin(globalTime * 1.4 + idx) * 0.25
        : Math.sin(globalTime * 1.3 + idx) * 0.25;

    const rig = buildBlockyActor(eng, actorSpec, idx, mouthOpen, blinkAmt, gazeX);
    rig.root.position.set(actorSpec.x ?? 0, 0, actorSpec.z ?? 0);
    rig.root.rotation.y = actorSpec.rotY ?? 0;
    const sc = actorSpec.scale ?? 1;
    rig.root.scale.set(sc, sc, sc);

    poseBlockyActor(rig, String(actorSpec.action || "idle"), t, dur, sceneIndex * 3 + idx);
    actorsGroup.add(rig.root);
  });

  // Dynamic Camera framing based on aspect ratio + shot type
  const aspect = rw / rh;
  const isPortrait = aspect < 0.85;
  const fov = isPortrait ? 44 : 38;
  const cam = eng.camera;
  if (cam.fov !== fov || Math.abs(cam.aspect - aspect) > 0.001) {
    cam.fov = fov;
    cam.aspect = aspect;
    cam.updateProjectionMatrix();
  }

  const fx = spec.cameraFocusX;
  const fy = spec.cameraFocusY;
  const fz = spec.cameraFocusZ;

  // Entry smooth push
  const p = Math.min(1, Math.max(0, progress));
  const ease = 1 - Math.pow(1 - p, 3);

  const shot = spec.camera;
  if (shot === "closeup") {
    const heroX = actors[0]?.x ?? 0;
    const heroZ = actors[0]?.z ?? 0;
    cam.position.set(heroX + 0.35 - ease * 0.2, 1.62, heroZ + 2.35 - ease * 0.32);
    _v2.set(heroX, 1.46, heroZ);
  } else if (shot === "crash") {
    const heroX = actors[0]?.x ?? 0;
    const heroZ = actors[0]?.z ?? 0;
    const snap = Math.min(1, p * 4);
    const snapEase = 1 - Math.pow(1 - snap, 3);
    cam.position.set(heroX + 0.2, 1.58, heroZ + (3.8 - snapEase * 1.65));
    _v2.set(heroX, 1.44, heroZ);
  } else if (shot === "wide") {
    cam.position.set(-1.1 + ease * 1.4, 2.35, isPortrait ? 5.6 : 4.9);
    _v2.set(fx, 1.15, fz - 0.3);
  } else if (shot === "low_angle") {
    cam.position.set(0.75 - ease * 0.4, 0.68, isPortrait ? 3.5 : 3.1);
    _v2.set(fx, 1.42, fz);
  } else if (shot === "over_shoulder") {
    cam.position.set(-1.85 + ease * 0.45, 1.82, 2.85 - ease * 0.25);
    _v2.set(0.45, 1.38, 0.05);
  } else if (shot === "orbit") {
    const ang = -0.35 + ease * 0.7;
    const dist = isPortrait ? 4.35 : 3.85;
    cam.position.set(Math.sin(ang) * dist, 1.78, Math.cos(ang) * dist);
    _v2.set(fx, fy, fz);
  } else if (shot === "shake") {
    const sx = Math.sin(globalTime * 42) * 0.085;
    const sy = Math.cos(globalTime * 36) * 0.075;
    cam.position.set(0.25 + sx, 1.66 + sy, isPortrait ? 3.65 : 3.25);
    _v2.set(fx + sx * 0.5, fy + sy * 0.5, fz);
  } else if (shot === "full") {
    cam.position.set(-0.35 + ease * 0.45, 1.55, isPortrait ? 4.9 : 4.25);
    _v2.set(fx, 1.05, fz);
  } else if (shot === "extreme") {
    const heroX = actors[0]?.x ?? 0;
    const heroZ = actors[0]?.z ?? 0;
    cam.position.set(heroX + 0.14, 1.62, heroZ + 1.72 - ease * 0.12);
    _v2.set(heroX, 1.5, heroZ);
  } else if (shot === "push") {
    cam.position.set(0.18, 1.64, (isPortrait ? 4.45 : 3.9) - ease * 0.95);
    _v2.set(fx, fy, fz);
  } else if (shot === "pull") {
    cam.position.set(-0.18, 1.72, (isPortrait ? 3.25 : 2.85) + ease * 1.15);
    _v2.set(fx, fy, fz);
  } else if (shot === "pan_left") {
    cam.position.set(0.95 - ease * 1.9, 1.66, isPortrait ? 4.15 : 3.6);
    _v2.set(fx + (0.25 - ease * 0.5), fy, fz);
  } else if (shot === "pan_right") {
    cam.position.set(-0.95 + ease * 1.9, 1.66, isPortrait ? 4.15 : 3.6);
    _v2.set(fx + (-0.25 + ease * 0.5), fy, fz);
  } else {
    // medium lively comedy framing (faces kept in upper safe zone above subtitles)
    const pan = (sceneIndex % 2 === 0 ? 1 : -1) * (ease - 0.5) * 0.55;
    cam.position.set(pan, 1.68, (isPortrait ? 4.25 : 3.65) - ease * 0.35);
    _v2.set(fx, fy - 0.08, fz);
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
        if (obj.geometry instanceof THREE.PlaneGeometry) {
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
    action?: BlockyAction;
    expression?: BlockyExpression;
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

  const action: BlockyAction = options?.action || "melambai";
  const expr: BlockyExpression = options?.expression || "senang";
  const actorSpec: BlockyActorSpec = {
    role,
    archetype: character.archetype,
    shirtColor: character.primaryColor,
    pantsColor: character.secondaryColor,
    skinColor: character.skinColor,
    hairColor: character.hairOrHeadwearColor || "#1E1B18",
    x: 0,
    z: 0,
    rotY: 0.24 + Math.sin(globalTime * 1.1) * 0.14,
    action,
    expression: expr,
    prop: role === "ayah" ? "kopi" : role === "ibu" ? "none" : "none",
  };

  const actorsGroup = eng.actorsGroup;
  const rig = buildBlockyActor(eng, actorSpec, 0, action === "bicara" ? Math.abs(Math.sin(globalTime * 11)) * 0.7 : 0, 0, 0.12);
  rig.root.position.set(0, 0, 0);
  rig.root.rotation.y = actorSpec.rotY ?? 0.22;
  poseBlockyActor(rig, action, globalTime, 2.4, 0);
  actorsGroup.add(rig.root);

  const aspect = rw / rh;
  const cam = eng.camera;
  cam.fov = 36;
  cam.aspect = aspect;
  cam.updateProjectionMatrix();
  cam.position.set(0.28, 1.38, aspect < 0.9 ? 3.5 : 2.95);
  cam.lookAt(0, 1.06, 0);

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
        if (obj.geometry instanceof THREE.PlaneGeometry) {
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


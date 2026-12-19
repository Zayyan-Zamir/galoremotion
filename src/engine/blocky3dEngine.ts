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
export type BlockyCameraShot =
  | "medium"
  | "closeup"
  | "wide"
  | "low_angle"
  | "over_shoulder"
  | "crash"
  | "shake"
  | "orbit";

export type BlockyExpression =
  | "normal"
  | "bicara"
  | "kaget"
  | "marah"
  | "sedih"
  | "senang"
  | "curiga"
  | "tidur";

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
  | "melambai";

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
  mood?: "paper" | "dusk" | "night" | string;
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
  matCache: Map<string, THREE.MeshStandardMaterial>;
  texCache: Map<string, THREE.CanvasTexture>;
  faceTexPool: {
    canvas: HTMLCanvasElement;
    ctx: CanvasRenderingContext2D;
    tex: THREE.CanvasTexture;
    lastKey: string;
  }[];
  contactShadowTex: THREE.CanvasTexture;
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
    grad.addColorStop(0, "rgba(10, 14, 24, 0.58)");
    grad.addColorStop(0.55, "rgba(10, 14, 24, 0.24)");
    grad.addColorStop(1, "rgba(10, 14, 24, 0)");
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
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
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
  roughness = 0.68,
  metalness = 0.04,
  emissiveHex?: string,
  emissiveIntensity = 0
): THREE.MeshStandardMaterial {
  const key = `mat:${colorHex}:${roughness.toFixed(2)}:${metalness.toFixed(2)}:${emissiveHex || ""}:${emissiveIntensity.toFixed(2)}`;
  const cached = eng.matCache.get(key);
  if (cached) return cached;
  const mat = new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness,
    metalness,
    ...(emissiveHex
      ? { emissive: emissiveHex, emissiveIntensity }
      : {}),
  });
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
  gazeX: number
) {
  const key = `${skinHex}|${expression}|${Math.round(mouthOpen * 10)}|${Math.round(blinkAmt * 10)}|${Math.round(gazeX * 10)}`;
  if (slot.lastKey === key) return;
  slot.lastKey = key;

  const { ctx, tex } = slot;
  ctx.fillStyle = skinHex;
  ctx.fillRect(0, 0, 256, 256);

  // Warm cheek blush for lively comedy look
  ctx.fillStyle = "rgba(244, 114, 130, 0.22)";
  ctx.fillRect(26, 138, 36, 20);
  ctx.fillRect(194, 138, 36, 20);

  const eyeY = 104;
  const leftEyeX = 76;
  const rightEyeX = 180;

  // Eyebrows
  ctx.fillStyle = "#1E1B18";
  if (expression === "marah") {
    ctx.save();
    ctx.translate(leftEyeX, eyeY - 34);
    ctx.rotate(0.28);
    ctx.fillRect(-24, -6, 48, 12);
    ctx.restore();

    ctx.save();
    ctx.translate(rightEyeX, eyeY - 34);
    ctx.rotate(-0.28);
    ctx.fillRect(-24, -6, 48, 12);
    ctx.restore();
  } else if (expression === "sedih") {
    ctx.save();
    ctx.translate(leftEyeX, eyeY - 32);
    ctx.rotate(-0.22);
    ctx.fillRect(-22, -5, 44, 10);
    ctx.restore();

    ctx.save();
    ctx.translate(rightEyeX, eyeY - 32);
    ctx.rotate(0.22);
    ctx.fillRect(-22, -5, 44, 10);
    ctx.restore();
  } else if (expression === "kaget") {
    ctx.fillRect(leftEyeX - 22, eyeY - 48, 44, 10);
    ctx.fillRect(rightEyeX - 22, eyeY - 48, 44, 10);
  } else {
    ctx.fillRect(leftEyeX - 20, eyeY - 36, 40, 9);
    ctx.fillRect(rightEyeX - 20, eyeY - 36, 40, 9);
  }

  // Eyes
  if (expression === "tidur" || blinkAmt > 0.72) {
    ctx.fillStyle = "#18181B";
    ctx.fillRect(leftEyeX - 20, eyeY, 40, 8);
    ctx.fillRect(rightEyeX - 20, eyeY, 40, 8);
  } else if (expression === "senang") {
    ctx.strokeStyle = "#18181B";
    ctx.lineWidth = 10;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(leftEyeX - 18, eyeY + 8);
    ctx.lineTo(leftEyeX, eyeY - 10);
    ctx.lineTo(leftEyeX + 18, eyeY + 8);
    ctx.moveTo(rightEyeX - 18, eyeY + 8);
    ctx.lineTo(rightEyeX, eyeY - 10);
    ctx.lineTo(rightEyeX + 18, eyeY + 8);
    ctx.stroke();
  } else {
    const eyeH = expression === "kaget" ? 44 : expression === "curiga" ? 20 : 34;
    const eyeW = expression === "kaget" ? 36 : 32;
    const eyeTop = eyeY - eyeH / 2;

    // Eye white
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(leftEyeX - eyeW / 2, eyeTop, eyeW, eyeH);
    ctx.fillRect(rightEyeX - eyeW / 2, eyeTop, eyeW, eyeH);

    // Pupils
    const pupW = expression === "kaget" ? 14 : 18;
    const pupH = expression === "kaget" ? 16 : Math.min(eyeH - 2, 24);
    const pxOff = gazeX * 6;
    ctx.fillStyle = "#111827";
    ctx.fillRect(leftEyeX - pupW / 2 + pxOff, eyeY - pupH / 2, pupW, pupH);
    ctx.fillRect(rightEyeX - pupW / 2 + pxOff, eyeY - pupH / 2, pupW, pupH);

    // Gloss catchlight
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(leftEyeX - pupW / 2 + pxOff + 3, eyeY - pupH / 2 + 3, 6, 6);
    ctx.fillRect(rightEyeX - pupW / 2 + pxOff + 3, eyeY - pupH / 2 + 3, 6, 6);

    if (expression === "sedih") {
      // Tear glint
      ctx.fillStyle = "#38BDF8";
      ctx.fillRect(leftEyeX - 12, eyeTop + eyeH + 2, 10, 14);
      ctx.fillRect(rightEyeX + 2, eyeTop + eyeH + 2, 10, 14);
    }
  }

  // Mouth
  const mouthY = 176;
  ctx.fillStyle = "#18181B";
  if (expression === "kaget") {
    ctx.fillRect(108, mouthY - 18, 40, 44);
    ctx.fillStyle = "#EF4444";
    ctx.fillRect(116, mouthY + 10, 24, 10);
  } else if (expression === "marah") {
    const mh = 18 + mouthOpen * 16;
    ctx.fillRect(92, mouthY - mh / 2, 72, mh);
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(98, mouthY - mh / 2 + 2, 60, 7);
    ctx.fillStyle = "#F87171";
    ctx.fillRect(104, mouthY + mh / 2 - 8, 48, 6);
  } else if (expression === "sedih") {
    ctx.fillRect(100, mouthY + 4, 56, 9);
    ctx.fillRect(94, mouthY + 10, 10, 9);
    ctx.fillRect(152, mouthY + 10, 10, 9);
  } else if (expression === "senang") {
    ctx.fillRect(94, mouthY - 8, 68, 28 + mouthOpen * 10);
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(100, mouthY - 5, 56, 9);
    ctx.fillStyle = "#F43F5E";
    ctx.fillRect(108, mouthY + 8, 40, 10);
  } else if (expression === "bicara" || mouthOpen > 0.15) {
    const mh = Math.round(10 + mouthOpen * 22);
    const mw = Math.round(44 + mouthOpen * 16);
    ctx.fillRect(128 - mw / 2, mouthY - mh / 2, mw, mh);
    if (mh > 16) {
      ctx.fillStyle = "#FB7185";
      ctx.fillRect(128 - mw / 2 + 8, mouthY + mh / 2 - 8, mw - 16, 6);
    }
  } else if (expression === "curiga") {
    ctx.fillRect(104, mouthY, 44, 8);
  } else {
    // Relaxed friendly blocky smile
    ctx.fillRect(102, mouthY, 52, 8);
    ctx.fillRect(94, mouthY - 6, 10, 8);
    ctx.fillRect(152, mouthY - 6, 10, 8);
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
    const dinoGreen = getMaterial(eng, "#22C55E", 0.65, 0.04);
    const spikeYellow = getMaterial(eng, "#FACC15", 0.45, 0.06);
    // Hood rim + dorsal spikes (super cute mascot costume vibe!)
    const hoodTop = new THREE.Mesh(getBeveledBoxGeometry(eng, 0.72, 0.16, 0.7, 0.03), dinoGreen);
    hoodTop.position.set(0, 0.34, -0.02);
    hoodTop.castShadow = true;
    headPivot.add(hoodTop);

    const hoodBack = new THREE.Mesh(getBeveledBoxGeometry(eng, 0.72, 0.62, 0.14, 0.03), dinoGreen);
    hoodBack.position.set(0, 0.06, -0.32);
    hoodBack.castShadow = true;
    headPivot.add(hoodBack);

    const earL = new THREE.Mesh(getBeveledBoxGeometry(eng, 0.1, 0.58, 0.62, 0.02), dinoGreen);
    earL.position.set(-0.34, 0.05, -0.03);
    headPivot.add(earL);

    const earR = new THREE.Mesh(getBeveledBoxGeometry(eng, 0.1, 0.58, 0.62, 0.02), dinoGreen);
    earR.position.set(0.34, 0.05, -0.03);
    headPivot.add(earR);

    for (let i = 0; i < 3; i++) {
      const spike = new THREE.Mesh(getBeveledBoxGeometry(eng, 0.12, 0.16, 0.14, 0.02), spikeYellow);
      spike.position.set(0, 0.44 - i * 0.04, 0.14 - i * 0.22);
      headPivot.add(spike);
    }
    return;
  }

  if (archetype === "cowok_muslim") {
    const peci = new THREE.Mesh(getBeveledBoxGeometry(eng, 0.66, 0.2, 0.66, 0.025), hairMat);
    peci.position.set(0, 0.33, 0);
    peci.castShadow = true;
    headPivot.add(peci);
    return;
  }

  if (archetype === "cewek_berhijab" || archetype === "cewek_bercadar") {
    const hijabTop = new THREE.Mesh(getBeveledBoxGeometry(eng, 0.7, 0.15, 0.7, 0.03), hairMat);
    hijabTop.position.set(0, 0.32, -0.01);
    hijabTop.castShadow = true;
    headPivot.add(hijabTop);

    const hijabBack = new THREE.Mesh(getBeveledBoxGeometry(eng, 0.7, 0.72, 0.16, 0.03), hairMat);
    hijabBack.position.set(0, 0.01, -0.3);
    hijabBack.castShadow = true;
    headPivot.add(hijabBack);

    const sideL = new THREE.Mesh(getBeveledBoxGeometry(eng, 0.11, 0.66, 0.58, 0.025), hairMat);
    sideL.position.set(-0.33, 0.02, -0.04);
    headPivot.add(sideL);

    const sideR = new THREE.Mesh(getBeveledBoxGeometry(eng, 0.11, 0.66, 0.58, 0.025), hairMat);
    sideR.position.set(0.33, 0.02, -0.04);
    headPivot.add(sideR);

    const chinWrap = new THREE.Mesh(getBeveledBoxGeometry(eng, 0.64, 0.14, 0.24, 0.02), hairMat);
    chinWrap.position.set(0, -0.31, 0.18);
    headPivot.add(chinWrap);

    if (archetype === "cewek_bercadar") {
      const niqab = new THREE.Mesh(getBeveledBoxGeometry(eng, 0.64, 0.24, 0.08, 0.02), hairMat);
      niqab.position.set(0, -0.14, 0.32);
      headPivot.add(niqab);
    }
    return;
  }

  if (archetype === "cewek_biasa") {
    const hairTop = new THREE.Mesh(getBeveledBoxGeometry(eng, 0.68, 0.15, 0.68, 0.03), hairMat);
    hairTop.position.set(0, 0.32, -0.01);
    hairTop.castShadow = true;
    headPivot.add(hairTop);

    const hairBack = new THREE.Mesh(getBeveledBoxGeometry(eng, 0.68, 0.88, 0.16, 0.03), hairMat);
    hairBack.position.set(0, -0.06, -0.3);
    hairBack.castShadow = true;
    headPivot.add(hairBack);

    const bangL = new THREE.Mesh(getBeveledBoxGeometry(eng, 0.18, 0.28, 0.12, 0.02), hairMat);
    bangL.position.set(-0.24, 0.2, 0.3);
    headPivot.add(bangL);

    const bangR = new THREE.Mesh(getBeveledBoxGeometry(eng, 0.18, 0.28, 0.12, 0.02), hairMat);
    bangR.position.set(0.24, 0.2, 0.3);
    headPivot.add(bangR);
    return;
  }

  if (archetype === "cewek_modis") {
    const hairTop = new THREE.Mesh(getBeveledBoxGeometry(eng, 0.68, 0.14, 0.68, 0.03), hairMat);
    hairTop.position.set(0, 0.32, -0.01);
    headPivot.add(hairTop);

    const bun = new THREE.Mesh(getBeveledBoxGeometry(eng, 0.28, 0.24, 0.28, 0.04), hairMat);
    bun.position.set(0, 0.48, -0.14);
    bun.castShadow = true;
    headPivot.add(bun);

    const hairTie = new THREE.Mesh(getBeveledBoxGeometry(eng, 0.3, 0.06, 0.3, 0.01), accentMat);
    hairTie.position.set(0, 0.41, -0.14);
    headPivot.add(hairTie);
    return;
  }

  if (archetype === "cowok_berjaket") {
    // Hoodie hood cap
    const hoodTop = new THREE.Mesh(getBeveledBoxGeometry(eng, 0.7, 0.16, 0.68, 0.03), accentMat);
    hoodTop.position.set(0, 0.33, -0.03);
    hoodTop.castShadow = true;
    headPivot.add(hoodTop);

    const bang = new THREE.Mesh(getBeveledBoxGeometry(eng, 0.46, 0.12, 0.14, 0.02), hairMat);
    bang.position.set(0, 0.24, 0.3);
    headPivot.add(bang);
    return;
  }

  // cowok_biasa / cowok_modis / default layered blocky hair + jambul
  const hairTop = new THREE.Mesh(getBeveledBoxGeometry(eng, 0.68, 0.16, 0.68, 0.03), hairMat);
  hairTop.position.set(0, 0.32, -0.02);
  hairTop.castShadow = true;
  headPivot.add(hairTop);

  const hairBack = new THREE.Mesh(getBeveledBoxGeometry(eng, 0.66, 0.42, 0.14, 0.02), hairMat);
  hairBack.position.set(0, 0.14, -0.3);
  headPivot.add(hairBack);

  const jambul = new THREE.Mesh(
    getBeveledBoxGeometry(eng, archetype === "cowok_modis" ? 0.42 : 0.36, archetype === "cowok_modis" ? 0.18 : 0.12, 0.22, 0.03),
    hairMat
  );
  jambul.position.set(0.06, 0.38, 0.22);
  jambul.rotation.z = -0.1;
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
      getBeveledBoxGeometry(eng, 0.27, 0.14, 0.34, 0.025),
      shoeMat
    );
    shoe.position.set(0, -0.61, 0.035);
    shoe.castShadow = true;
    pivot.add(shoe);

    const sole = new THREE.Mesh(
      getBoxGeometry(eng, 0.28, 0.04, 0.35),
      soleMat
    );
    sole.position.set(0, -0.69, 0.035);
    pivot.add(sole);

    return pivot;
  };

  const leftLegPivot = makeLeg(-0.155);
  const rightLegPivot = makeLeg(0.155);
  hips.add(leftLegPivot, rightLegPivot);

  // Torso group
  const torso = new THREE.Group();
  torso.position.y = 0.02;
  hips.add(torso);

  const torsoMesh = new THREE.Mesh(
    getBeveledBoxGeometry(eng, 0.62, 0.7, 0.34, 0.035),
    shirtMat
  );
  torsoMesh.position.y = 0.35;
  torsoMesh.castShadow = true;
  torsoMesh.receiveShadow = true;
  torso.add(torsoMesh);

  // Collar / hoodie stripe accent so torso has 3 silhouette parts!
  const collarMat = getMaterial(eng, archetype === "cowok_muslim" ? "#E2E8F0" : "#FFFFFF", 0.55, 0.05);
  const collar = new THREE.Mesh(
    getBeveledBoxGeometry(eng, 0.32, 0.08, 0.36, 0.015),
    collarMat
  );
  collar.position.set(0, 0.68, 0.01);
  torso.add(collar);

  const belt = new THREE.Mesh(
    getBoxGeometry(eng, 0.63, 0.07, 0.35),
    getMaterial(eng, "#0F172A", 0.5, 0.2)
  );
  belt.position.set(0, 0.04, 0);
  torso.add(belt);

  if (archetype === "dino_kostum") {
    const belly = new THREE.Mesh(
      getBeveledBoxGeometry(eng, 0.4, 0.48, 0.06, 0.02),
      getMaterial(eng, "#FEF08A", 0.68, 0.03)
    );
    belly.position.set(0, 0.34, 0.16);
    torso.add(belly);

    const tail = new THREE.Mesh(
      getBeveledBoxGeometry(eng, 0.2, 0.2, 0.42, 0.03),
      shirtMat
    );
    tail.position.set(0, 0.16, -0.32);
    tail.rotation.x = -0.3;
    torso.add(tail);
  }

  // Head pivot + dynamic CanvasTexture face
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.72, 0);
  torso.add(headPivot);

  const faceSlot = getFaceTextureSlot(eng, faceSlotIdx);
  const rawExpr = String(actor.expression || "normal").toLowerCase();
  const validExpr: BlockyExpression =
    rawExpr === "kaget" ||
    rawExpr === "marah" ||
    rawExpr === "sedih" ||
    rawExpr === "senang" ||
    rawExpr === "curiga" ||
    rawExpr === "tidur" ||
    rawExpr === "bicara"
      ? (rawExpr as BlockyExpression)
      : "normal";

  drawBlockyFaceToCanvas(faceSlot, skinHex, validExpr, mouthOpen, blinkAmt, gazeX);

  const faceMat = new THREE.MeshStandardMaterial({
    map: faceSlot.tex,
    roughness: 0.52,
    metalness: 0.02,
  });

  // Cube head with face on +Z face (material index 4 on BoxGeometry)
  const headMaterials = [skinMat, skinMat, skinMat, skinMat, faceMat, skinMat];
  const headMesh = new THREE.Mesh(getBoxGeometry(eng, 0.62, 0.58, 0.6), headMaterials);
  headMesh.position.y = 0.31;
  headMesh.castShadow = true;
  headMesh.receiveShadow = true;
  headPivot.add(headMesh);

  // Subtle blocky ears for depth
  const earMat = skinMat;
  const earL = new THREE.Mesh(getBeveledBoxGeometry(eng, 0.06, 0.16, 0.14, 0.015), earMat);
  earL.position.set(-0.32, 0.29, 0);
  const earR = new THREE.Mesh(getBeveledBoxGeometry(eng, 0.06, 0.16, 0.14, 0.015), earMat);
  earR.position.set(0.32, 0.29, 0);
  headPivot.add(earL, earR);

  // Hair / Headgear group mounted on head center
  const headgearMount = new THREE.Group();
  headgearMount.position.y = 0.31;
  headPivot.add(headgearMount);
  addBlockyHeadgear(eng, headgearMount, archetype, hairHex, shirtHex);

  // Arms
  const makeArm = (xOffset: number, attachMount: boolean) => {
    const pivot = new THREE.Group();
    pivot.position.set(xOffset, 0.62, 0);

    const sleeve = new THREE.Mesh(
      getBeveledBoxGeometry(eng, 0.21, 0.42, 0.22, 0.025),
      shirtMat
    );
    sleeve.position.y = -0.18;
    sleeve.castShadow = true;
    pivot.add(sleeve);

    const hand = new THREE.Mesh(
      getBeveledBoxGeometry(eng, 0.18, 0.19, 0.19, 0.025),
      skinMat
    );
    hand.position.y = -0.47;
    hand.castShadow = true;
    pivot.add(hand);

    let mount = new THREE.Group();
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

  // 1. Resolve Mood
  const rawMood = String(director?.mood || scene.sceneMood || "auto").toLowerCase();
  const mood: "paper" | "dusk" | "night" =
    rawMood === "night" || /\bmalam|gelap|horor|hantu|jam 2|tengah malam|begadang|listrik mati\b/.test(text)
      ? "night"
      : rawMood === "dusk" || /\bsore|senja|magrib|pulang\b/.test(text)
        ? "dusk"
        : rawMood === "paper"
          ? "paper"
          : sceneIndex % 4 === 3
            ? "dusk"
            : "paper";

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

  // 4. Actors list (either from explicit AI director or smart auto-cast)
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
    const heroActor: BlockyActorSpec = {
      role: "hero",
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

    const mentionsMom = /\bibu|mama|mamah|emak|bunda\b/.test(text);
    const mentionsDad = /\bayah|bapak|abah|papa\b/.test(text);
    const mentionsDino = /\bdino|kostum|adik|bocil\b/.test(text);
    const mentionsSis = /\bkakak|kak|mbak|cewek|teman|sahabat|bos\b/.test(text);

    if (mentionsMom || mentionsDad || mentionsDino || mentionsSis) {
      heroActor.x = -0.78;
      heroActor.z = 0.25;
      heroActor.rotY = 0.55;

      const partner: BlockyActorSpec = mentionsDino
        ? {
            role: "dino",
            archetype: "dino_kostum",
            shirtColor: "#22C55E",
            pantsColor: "#16A34A",
            x: 0.78,
            z: 0.05,
            rotY: -0.58,
            action: heroAction === "kaget" ? "tertawa" : "melambai",
            expression: "senang",
          }
        : mentionsMom
          ? {
              role: "ibu",
              archetype: "cewek_berhijab",
              shirtColor: "#EC4899",
              pantsColor: "#4C1D95",
              hairColor: "#F43F5E",
              x: 0.78,
              z: 0.05,
              rotY: -0.62,
              action: /\bmarah|omel|tanya\b/.test(text) ? "marah" : "bicara",
              expression: /\bmarah|omel\b/.test(text) ? "marah" : "curiga",
              prop: /\bmasak|dapur|sapu\b/.test(text) ? "sapu" : "none",
            }
          : mentionsDad
            ? {
                role: "ayah",
                archetype: "cowok_muslim",
                shirtColor: "#F8FAFC",
                pantsColor: "#1E293B",
                hairColor: "#111827",
                x: 0.78,
                z: 0.05,
                rotY: -0.62,
                action: "berpikir",
                expression: "curiga",
                prop: "kopi",
              }
            : {
                role: "teman",
                archetype: "cewek_modis",
                shirtColor: "#F59E0B",
                pantsColor: "#0F172A",
                hairColor: "#3B241A",
                x: 0.78,
                z: 0.05,
                rotY: -0.58,
                action: "bicara",
                expression: "senang",
              };

      actors = [heroActor, partner];
    } else {
      actors = [heroActor];
    }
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
    speakingActorIndex: director?.speakingActorIndex ?? 0,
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

  const skyColor =
    spec.mood === "night"
      ? "#0B1120"
      : spec.mood === "dusk"
        ? "#FDBA74"
        : "#7DD3FC";
  if (!(threeScene.background instanceof THREE.Color)) {
    threeScene.background = new THREE.Color(skyColor);
  } else {
    threeScene.background.set(skyColor);
  }
  const fogNear = spec.environment === "jalan" ? 9 : 11;
  const fogFar = spec.environment === "jalan" ? 25 : 28;
  if (!(threeScene.fog instanceof THREE.Fog)) {
    threeScene.fog = new THREE.Fog(skyColor, fogNear, fogFar);
  } else {
    threeScene.fog.color.set(skyColor);
    threeScene.fog.near = fogNear;
    threeScene.fog.far = fogFar;
  }

  // Update persistent three-point studio lights
  const hemiSky = spec.mood === "night" ? "#6366F1" : spec.mood === "dusk" ? "#FDE047" : "#E0F2FE";
  const hemiGround = spec.mood === "night" ? "#1E1B4B" : "#78350F";
  eng.hemiLight.color.set(hemiSky);
  eng.hemiLight.groundColor.set(hemiGround);
  eng.hemiLight.intensity = spec.mood === "night" ? 0.75 : 1.05;

  const keyColor = spec.mood === "night" ? "#93C5FD" : spec.mood === "dusk" ? "#FDBA74" : "#FFFBEB";
  eng.keyLight.color.set(keyColor);
  eng.keyLight.intensity = spec.mood === "night" ? 1.45 : 1.85;

  eng.rimLight.color.set(spec.accentColor);
  eng.rimLight.intensity = 0.9;

  // Reuse cached environment stage per (env | mood | accent | secondary)
  const envKey = `${spec.environment}|${spec.mood}|${spec.accentColor}|${spec.secondaryColor}`;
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
        spec.mood as "paper" | "dusk" | "night",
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
    const isSpeaking =
      idx === spec.speakingActorIndex &&
      (actorSpec.action === "bicara" ||
        actorSpec.action === "marah" ||
        actorSpec.expression === "bicara");
    const mouthOpen = isSpeaking ? Math.abs(Math.sin(globalTime * 13.5 + idx)) * 0.85 : 0;
    const gazeX =
      actors.length > 1
        ? idx === 0
          ? 0.35
          : -0.35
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
  } else {
    // medium lively comedy framing
    const pan = (sceneIndex % 2 === 0 ? 1 : -1) * (ease - 0.5) * 0.55;
    cam.position.set(pan, 1.68, (isPortrait ? 4.25 : 3.65) - ease * 0.35);
    _v2.set(fx, fy, fz);
  }

  _v1.copy(cam.position);
  cam.lookAt(_v2);

  let ok = false;
  try {
    eng.renderer.render(threeScene, cam);
    if (!eng.contextLost) {
      // Blit rendered WebGL frame directly onto caller's 2D Canvas
      ctx.drawImage(eng.glCanvas, 0, 0, w, h);
      ok = true;
    }
  } catch {
    ok = false;
  } finally {
    // Cleanly clear temporary actor rigs & dispose ONLY inline per-frame materials/geometries
    actorsGroup.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        if (obj.geometry instanceof THREE.PlaneGeometry) {
          obj.geometry.dispose();
        }
        if (Array.isArray(obj.material)) {
          // index 4 is the per-actor faceMeshStandardMaterial (shares cached faceSlot.tex)
          obj.material[4]?.dispose();
        } else if (obj.material instanceof THREE.MeshBasicMaterial) {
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

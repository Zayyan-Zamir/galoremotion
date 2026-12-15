const W = 1080;
const H = 1920;
const END = 8;
const TWO_PI = Math.PI * 2;

const INK = "#161B33";
const NAVY_SHADOW = "#21294A";
const NAVY_MID = "#2F3B69";
const MAGENTA_GLOW = "#FF4D8D";
const MAGENTA_DEEP = "#C92A6D";
const PEACH_SUN = "#FF9E7D";
const GOLD_LIGHT = "#FDE68A";
const GOLD_WARM = "#FBBF24";
const SEA_CYAN = "#38BDF8";
const SEA_DEEP = "#0284C7";
const SEA_SHADOW = "#0C4A6E";
const CEL_WHITE = "#F8FAFC";
const TRAIN_CREAM = "#FFFBEB";
const TRAIN_CREAM_SHAD = "#CBD5E1";
const TRAIN_TEAL = "#0EA5E9";
const TRAIN_TEAL_SHAD = "#0369A1";
const CRIMSON_SIGNAL = "#FF2A55";

function hash1(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp = (v: number, min: number, max: number) =>
  v < min ? min : v > max ? max : v;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smoothstep = (e0: number, e1: number, x: number) => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};
const easeInCubic = (x: number) => {
  const t = clamp(x, 0, 1);
  return t * t * t;
};
const easeOutCubic = (x: number) => 1 - Math.pow(1 - clamp(x, 0, 1), 3);
const easeInOutCubic = (x: number) => {
  const t = clamp(x, 0, 1);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
};

interface TwilightStar {
  x: number;
  y: number;
  size: number;
  phase: number;
  freq: number;
  isCross: boolean;
}

interface WindPetal {
  x0: number;
  y0: number;
  vx: number;
  vy: number;
  size: number;
  rot0: number;
  rotSpeed: number;
  phase: number;
  isGold: boolean;
}

interface CelSpeedline {
  x: number;
  y: number;
  len: number;
  thick: number;
  isCyan: boolean;
  seed: number;
}

let cachedGrainTile: HTMLCanvasElement | null = null;
let cachedSkyBackdrop: HTMLCanvasElement | null = null;
let cachedStars: TwilightStar[] | null = null;
let cachedPetals: WindPetal[] | null = null;
let cachedSpeedlines: CelSpeedline[] | null = null;

function getGrainPattern(ctx: CanvasRenderingContext2D): CanvasPattern | string {
  if (typeof document === "undefined") return "rgba(0,0,0,0)";
  if (!cachedGrainTile) {
    const oc = document.createElement("canvas");
    oc.width = 256;
    oc.height = 256;
    const gctx = oc.getContext("2d");
    if (!gctx) return "rgba(0,0,0,0)";
    const rng = mulberry32(19950916);
    const img = gctx.createImageData(256, 256);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const v = rng();
      const lum = v > 0.5 ? 255 : 18;
      d[i] = lum;
      d[i + 1] = lum;
      d[i + 2] = lum + 12;
      d[i + 3] = Math.floor(5 + v * 9);
    }
    gctx.putImageData(img, 0, 0);
    cachedGrainTile = oc;
  }
  return ctx.createPattern(cachedGrainTile, "repeat") || "rgba(0,0,0,0)";
}

function getSkyBackdrop(): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;
  if (cachedSkyBackdrop) return cachedSkyBackdrop;

  const sky = document.createElement("canvas");
  sky.width = W + 160;
  sky.height = 1150;
  const sctx = sky.getContext("2d");
  if (!sctx) return null;

  const sw = sky.width;
  const sh = sky.height;

  const skyGrad = sctx.createLinearGradient(0, 0, 0, sh);
  skyGrad.addColorStop(0.0, "#161B33");
  skyGrad.addColorStop(0.28, "#21294A");
  skyGrad.addColorStop(0.55, "#5B2C6F");
  skyGrad.addColorStop(0.78, MAGENTA_GLOW);
  skyGrad.addColorStop(0.93, PEACH_SUN);
  skyGrad.addColorStop(1.0, GOLD_LIGHT);
  sctx.fillStyle = skyGrad;
  sctx.fillRect(0, 0, sw, sh);

  const sunX = sw * 0.72;
  const sunY = sh * 0.9;
  const sunGlow = sctx.createRadialGradient(sunX, sunY, 12, sunX, sunY, 420);
  sunGlow.addColorStop(0, "rgba(255, 251, 235, 0.95)");
  sunGlow.addColorStop(0.18, "rgba(253, 230, 138, 0.72)");
  sunGlow.addColorStop(0.48, "rgba(255, 77, 141, 0.34)");
  sunGlow.addColorStop(1, "rgba(255, 77, 141, 0)");
  sctx.fillStyle = sunGlow;
  sctx.fillRect(0, 0, sw, sh);

  const drawGouacheCloudCluster = (
    cx: number,
    cy: number,
    puffs: { x: number; y: number; r: number; shadow: boolean }[]
  ) => {
    sctx.fillStyle = "#FFC4D6";
    sctx.beginPath();
    for (let i = 0; i < puffs.length; i++) {
      const p = puffs[i];
      sctx.moveTo(cx + p.x + 8 + p.r, cy + p.y - 8);
      sctx.arc(cx + p.x + 8, cy + p.y - 8, p.r * 1.02, 0, TWO_PI);
    }
    sctx.fill();

    const bodyGrad = sctx.createLinearGradient(cx, cy - 260, cx, cy + 160);
    bodyGrad.addColorStop(0, "#FFA6C9");
    bodyGrad.addColorStop(0.5, MAGENTA_GLOW);
    bodyGrad.addColorStop(1, MAGENTA_DEEP);
    sctx.fillStyle = bodyGrad;
    sctx.beginPath();
    for (let i = 0; i < puffs.length; i++) {
      const p = puffs[i];
      sctx.moveTo(cx + p.x + p.r, cy + p.y);
      sctx.arc(cx + p.x, cy + p.y, p.r, 0, TWO_PI);
    }
    sctx.fill();

    sctx.fillStyle = "#3B2854";
    sctx.beginPath();
    for (let i = 0; i < puffs.length; i++) {
      const p = puffs[i];
      if (p.shadow) {
        sctx.moveTo(cx + p.x - 10 + p.r * 0.88, cy + p.y + 18);
        sctx.arc(cx + p.x - 10, cy + p.y + 18, p.r * 0.88, 0, TWO_PI);
      }
    }
    sctx.fill();
  };

  drawGouacheCloudCluster(320, 620, [
    { x: 0, y: -230, r: 95, shadow: false },
    { x: -75, y: -155, r: 105, shadow: false },
    { x: 78, y: -145, r: 112, shadow: false },
    { x: -135, y: -55, r: 120, shadow: true },
    { x: 0, y: -45, r: 135, shadow: true },
    { x: 130, y: -35, r: 118, shadow: false },
    { x: -175, y: 65, r: 130, shadow: true },
    { x: -35, y: 75, r: 145, shadow: true },
    { x: 115, y: 70, r: 135, shadow: true },
    { x: 235, y: 95, r: 110, shadow: true },
  ]);

  drawGouacheCloudCluster(880, 790, [
    { x: -120, y: -35, r: 78, shadow: false },
    { x: -20, y: -65, r: 96, shadow: false },
    { x: 95, y: -40, r: 85, shadow: false },
    { x: -160, y: 30, r: 88, shadow: true },
    { x: -30, y: 35, r: 102, shadow: true },
    { x: 105, y: 30, r: 94, shadow: true },
    { x: 210, y: 45, r: 82, shadow: true },
  ]);

  cachedSkyBackdrop = sky;
  return cachedSkyBackdrop;
}

function getStars(): TwilightStar[] {
  if (cachedStars) return cachedStars;
  const rng = mulberry32(19950401);
  const arr: TwilightStar[] = [];
  for (let i = 0; i < 65; i++) {
    arr.push({
      x: rng() * W,
      y: 45 + rng() * 440,
      size: 1.5 + rng() * 3.0,
      phase: rng() * TWO_PI,
      freq: 1 + Math.floor(rng() * 3),
      isCross: rng() > 0.72,
    });
  }
  cachedStars = arr;
  return cachedStars;
}

function getPetals(): WindPetal[] {
  if (cachedPetals) return cachedPetals;
  const rng = mulberry32(951216);
  const arr: WindPetal[] = [];
  for (let i = 0; i < 38; i++) {
    arr.push({
      x0: rng() * (W + 240),
      y0: 360 + rng() * 1240,
      vx: -(180 + rng() * 240),
      vy: 35 + rng() * 75,
      size: 7 + rng() * 9,
      rot0: rng() * TWO_PI,
      rotSpeed: (rng() > 0.5 ? 1 : -1) * (2 + rng() * 4),
      phase: rng() * TWO_PI,
      isGold: rng() > 0.74,
    });
  }
  cachedPetals = arr;
  return cachedPetals;
}

function getSpeedlines(): CelSpeedline[] {
  if (cachedSpeedlines) return cachedSpeedlines;
  const rng = mulberry32(778899);
  const arr: CelSpeedline[] = [];
  for (let i = 0; i < 64; i++) {
    const isTopOrBottom = i % 2 === 0;
    arr.push({
      x: isTopOrBottom ? rng() * W : rng() > 0.5 ? rng() * 160 : W - rng() * 160,
      y: isTopOrBottom ? (rng() > 0.5 ? rng() * 340 : H - rng() * 380) : rng() * H,
      len: 260 + rng() * 520,
      thick: 2 + rng() * 5.5,
      isCyan: rng() > 0.55,
      seed: i,
    });
  }
  cachedSpeedlines = arr;
  return cachedSpeedlines;
}

function drawAnamorphicFlare(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  streakWidth: number,
  intensity: number,
  coreCol: string,
  streakCol: string
): void {
  if (intensity <= 0.01) return;
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha = clamp(intensity, 0, 1);

  const rad = ctx.createRadialGradient(x, y, 2, x, y, radius);
  rad.addColorStop(0, "#FFFFFF");
  rad.addColorStop(0.22, coreCol);
  rad.addColorStop(0.6, streakCol);
  rad.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = rad;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, TWO_PI);
  ctx.fill();

  const hGrad = ctx.createLinearGradient(x - streakWidth, y, x + streakWidth, y);
  hGrad.addColorStop(0, "rgba(56, 189, 248, 0)");
  hGrad.addColorStop(0.32, streakCol);
  hGrad.addColorStop(0.5, "#FFFFFF");
  hGrad.addColorStop(0.68, streakCol);
  hGrad.addColorStop(1, "rgba(56, 189, 248, 0)");

  ctx.fillStyle = hGrad;
  ctx.beginPath();
  ctx.moveTo(x - streakWidth, y);
  ctx.quadraticCurveTo(x, y - 9, x + streakWidth, y);
  ctx.quadraticCurveTo(x, y + 9, x - streakWidth, y);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = "#FFFFFF";
  ctx.lineWidth = 2.5;
  const starR = radius * 0.48;
  ctx.beginPath();
  ctx.moveTo(x - starR * 1.6, y);
  ctx.lineTo(x + starR * 1.6, y);
  ctx.moveTo(x, y - starR);
  ctx.lineTo(x, y + starR);
  ctx.stroke();

  ctx.restore();
}

function drawSkyAndCoastalSea(
  ctx: CanvasRenderingContext2D,
  tau: number,
  st12: number
): void {
  const phase = (tau / END) * TWO_PI;
  const horizonY = 1040;

  const skyShiftX = -40 + Math.sin(phase) * 28;
  const sky = getSkyBackdrop();
  if (sky) {
    ctx.drawImage(sky, skyShiftX, 0);
  }

  const twilightStars = getStars();
  const starBoost = 0.65 + 0.35 * Math.cos(phase);
  ctx.save();
  for (let i = 0; i < twilightStars.length; i++) {
    const s = twilightStars[i];
    const tw = 0.45 + 0.55 * Math.sin(phase * s.freq + s.phase);
    const alpha = clamp(tw * starBoost, 0, 1);
    ctx.fillStyle = `rgba(255, 251, 235, ${alpha.toFixed(3)})`;
    if (s.isCross && alpha > 0.65) {
      const r = s.size * 2.4;
      ctx.beginPath();
      ctx.moveTo(s.x - r, s.y);
      ctx.lineTo(s.x + r, s.y);
      ctx.moveTo(s.x, s.y - r);
      ctx.lineTo(s.x, s.y + r);
      ctx.strokeStyle = `rgba(253, 230, 138, ${(alpha * 0.85).toFixed(3)})`;
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.size * 0.65, 0, TWO_PI);
    ctx.fill();
  }
  ctx.restore();

  ctx.fillStyle = NAVY_SHADOW;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-20, horizonY);
  ctx.lineTo(290, horizonY);
  ctx.quadraticCurveTo(220, horizonY - 22, 130, horizonY - 34);
  ctx.quadraticCurveTo(45, horizonY - 46, -20, horizonY - 42);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  const seaH = 390;
  const seaGrad = ctx.createLinearGradient(0, horizonY, 0, horizonY + seaH);
  seaGrad.addColorStop(0.0, "#7DD3FC");
  seaGrad.addColorStop(0.22, SEA_CYAN);
  seaGrad.addColorStop(0.68, SEA_DEEP);
  seaGrad.addColorStop(1.0, SEA_SHADOW);
  ctx.fillStyle = seaGrad;
  ctx.fillRect(-20, horizonY, W + 40, seaH);

  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(-20, horizonY);
  ctx.lineTo(W + 20, horizonY);
  ctx.stroke();

  const sunPathX = 740 + skyShiftX * 0.5;
  const waveRows = 22;
  for (let r = 0; r < waveRows; r++) {
    const v = r / waveRows;
    const wy = horizonY + 8 + Math.pow(v, 1.35) * 320;
    const rowStep = Math.floor(st12 * 12);

    ctx.fillStyle = r % 2 === 0 ? "rgba(12, 74, 110, 0.36)" : "rgba(56, 189, 248, 0.25)";
    const segCount = 6;
    for (let c = 0; c < segCount; c++) {
      const wx = ((c * 210 + rowStep * 18 + r * 47) % (W + 220)) - 110;
      const ww = 75 + hash1(r * 13 + c) * 95;
      const wh = 2.5 + v * 5.5;
      ctx.fillRect(wx, wy, ww, wh);
    }

    const sparkleSpan = 60 + v * 190;
    const glintX = sunPathX + Math.sin(rowStep * 1.7 + r * 2.3) * sparkleSpan * 0.55;
    const glintW = 24 + (1 - v) * 44 + Math.cos(rowStep * 2.1 + r) * 14;
    ctx.fillStyle = r < 8 ? GOLD_LIGHT : MAGENTA_GLOW;
    ctx.globalAlpha = 0.78 - v * 0.35;
    ctx.fillRect(glintX - glintW * 0.5, wy - 1, glintW, 3 + v * 3);
    ctx.globalAlpha = 1;
  }
}

function drawTracksAndCatenary(
  ctx: CanvasRenderingContext2D,
  tau: number,
  trainPassGlow: number
): void {
  const phase = (tau / END) * TWO_PI;
  const trackTopY = 1235;
  const trackBotY = 1430;

  const ballastGrad = ctx.createLinearGradient(0, trackTopY, 0, trackBotY);
  ballastGrad.addColorStop(0, "#1E2542");
  ballastGrad.addColorStop(1, "#14192E");
  ctx.fillStyle = ballastGrad;
  ctx.fillRect(-20, trackTopY, W + 40, trackBotY - trackTopY);

  ctx.fillStyle = NAVY_MID;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.fillRect(-20, trackTopY - 22, W + 40, 26);
  ctx.strokeRect(-20, trackTopY - 22, W + 40, 26);

  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-20, trackTopY - 56);
  ctx.lineTo(W + 20, trackTopY - 56);
  ctx.moveTo(-20, trackTopY - 38);
  ctx.lineTo(W + 20, trackTopY - 38);
  for (let px = 40; px < W; px += 120) {
    ctx.moveTo(px, trackTopY - 62);
    ctx.lineTo(px, trackTopY - 22);
  }
  ctx.stroke();

  ctx.fillStyle = "#283052";
  for (let sx = -10; sx < W + 20; sx += 36) {
    ctx.fillRect(sx, trackTopY + 34, 18, 128);
  }

  const railYs = [trackTopY + 56, trackTopY + 132];
  for (let i = 0; i < railYs.length; i++) {
    const ry = railYs[i];
    ctx.fillStyle = "#64748B";
    ctx.fillRect(-20, ry - 4, W + 40, 8);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(-20, ry - 4, W + 40, 8);

    ctx.fillStyle = trainPassGlow > 0.05 ? GOLD_WARM : "#93C5FD";
    ctx.globalAlpha = 0.55 + trainPassGlow * 0.45;
    ctx.fillRect(-20, ry - 3, W + 40, 3);
    ctx.globalAlpha = 1;
  }

  const poleXs = [155, 895];
  const wireSway = Math.sin(phase * 2) * 7;
  for (let p = 0; p < poleXs.length; p++) {
    const px = poleXs[p];
    ctx.fillStyle = NAVY_SHADOW;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.fillRect(px - 10, 260, 20, trackTopY - 260);
    ctx.strokeRect(px - 10, 260, 20, trackTopY - 260);

    ctx.fillStyle = NAVY_MID;
    ctx.beginPath();
    ctx.moveTo(px - 16, 460);
    ctx.lineTo(px + 95, 460);
    ctx.lineTo(px + 95, 474);
    ctx.lineTo(px - 16, 474);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(px + 10, 525);
    ctx.lineTo(px + 72, 474);
    ctx.stroke();
  }

  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-40, 445);
  ctx.quadraticCurveTo(155, 468, 525, 488 + wireSway);
  ctx.quadraticCurveTo(895, 468, W + 40, 445);

  ctx.moveTo(-40, 495);
  ctx.quadraticCurveTo(155, 512, 525, 524 + wireSway * 0.8);
  ctx.quadraticCurveTo(895, 512, W + 40, 495);
  ctx.stroke();
}

function drawCommuterTrain(ctx: CanvasRenderingContext2D, tau: number): number {
  if (tau < 2.62 || tau > 7.58) return 0;

  let passIntensity = 0;

  if (tau >= 2.62 && tau <= 3.65) {
    const u = easeInCubic((tau - 2.62) / 1.0);
    const tx = lerp(960, 650, u);
    const ty = lerp(1195, 1280, u);
    const sc = lerp(0.16, 1.05, u);

    ctx.save();
    ctx.translate(tx, ty);
    ctx.scale(sc, sc);

    ctx.fillStyle = TRAIN_CREAM_SHAD;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.roundRect(-135, -240, 270, 240, [34, 34, 10, 10]);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = TRAIN_CREAM;
    ctx.beginPath();
    ctx.roundRect(-125, -234, 175, 228, [30, 12, 6, 8]);
    ctx.fill();

    ctx.fillStyle = TRAIN_TEAL;
    ctx.fillRect(-133, -108, 266, 46);
    ctx.strokeRect(-133, -108, 266, 46);

    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.roundRect(-108, -206, 94, 76, 10);
    ctx.roundRect(14, -206, 94, 76, 10);
    ctx.fill();

    ctx.fillStyle = "rgba(56, 189, 248, 0.35)";
    ctx.beginPath();
    ctx.moveTo(-98, -200);
    ctx.lineTo(-65, -200);
    ctx.lineTo(-92, -136);
    ctx.lineTo(-104, -136);
    ctx.closePath();
    ctx.fill();

    const hlPositions: [number, number][] = [
      [-84, -42],
      [84, -42],
    ];
    for (const [hx, hy] of hlPositions) {
      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath();
      ctx.arc(hx, hy, 18, 0, TWO_PI);
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();

    const flareAlpha = smoothstep(2.65, 3.1, tau) * (1 - smoothstep(3.52, 3.65, tau));
    const flareSpan = lerp(240, 820, u);
    drawAnamorphicFlare(
      ctx,
      tx - 84 * sc,
      ty - 42 * sc,
      lerp(65, 210, u),
      flareSpan,
      flareAlpha,
      GOLD_LIGHT,
      "rgba(56, 189, 248, 0.72)"
    );
    drawAnamorphicFlare(
      ctx,
      tx + 84 * sc,
      ty - 42 * sc,
      lerp(65, 210, u),
      flareSpan,
      flareAlpha,
      GOLD_LIGHT,
      "rgba(255, 77, 141, 0.65)"
    );
  }

  if (tau >= 3.55 && tau <= 6.25) {
    const u = (tau - 3.55) / 2.7;
    passIntensity = smoothstep(3.55, 3.85, tau) * (1 - smoothstep(5.95, 6.25, tau));

    const trainFrontX = lerp(1420, -3450, u);
    const trainBaseY = 1326;
    const carW = 920;
    const carH = 345;
    const carGap = 24;
    const numCars = 4;

    ctx.save();
    const vibY = Math.sin(tau * 55) * 2.5 * passIntensity;
    ctx.translate(0, vibY);

    for (let c = 0; c < numCars; c++) {
      const cx = trainFrontX + c * (carW + carGap);
      if (cx > W + 120 || cx + carW < -120) continue;

      ctx.fillStyle = TRAIN_CREAM;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 5;
      ctx.beginPath();
      if (c === 0) {
        ctx.roundRect(cx, trainBaseY - carH, carW, carH, [42, 8, 6, 12]);
      } else {
        ctx.roundRect(cx, trainBaseY - carH, carW, carH, 8);
      }
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = TRAIN_CREAM_SHAD;
      ctx.fillRect(cx + 4, trainBaseY - 78, carW - 8, 74);

      ctx.fillStyle = TRAIN_TEAL;
      ctx.fillRect(cx + 3, trainBaseY - 148, carW - 6, 54);
      ctx.strokeRect(cx + 3, trainBaseY - 148, carW - 6, 54);

      ctx.fillStyle = MAGENTA_GLOW;
      ctx.fillRect(cx + 3, trainBaseY - 94, carW - 6, 14);

      ctx.fillStyle = NAVY_MID;
      ctx.fillRect(cx + 160, trainBaseY - carH - 22, 180, 22);
      ctx.strokeRect(cx + 160, trainBaseY - carH - 22, 180, 22);
      ctx.fillRect(cx + 560, trainBaseY - carH - 22, 180, 22);
      ctx.strokeRect(cx + 560, trainBaseY - carH - 22, 180, 22);

      const winSlots = [95, 220, 425, 550, 745];
      for (let w = 0; w < winSlots.length; w++) {
        const wx = cx + winSlots[w];
        const wy = trainBaseY - 292;
        const ww = 104;
        const wh = 114;

        const wGrad = ctx.createLinearGradient(wx, wy, wx, wy + wh);
        wGrad.addColorStop(0, "#FFFBEB");
        wGrad.addColorStop(0.55, GOLD_LIGHT);
        wGrad.addColorStop(1, GOLD_WARM);
        ctx.fillStyle = wGrad;
        ctx.beginPath();
        ctx.roundRect(wx, wy, ww, wh, 12);
        ctx.fill();

        if ((c + w) % 2 === 0) {
          ctx.fillStyle = "rgba(22, 27, 51, 0.42)";
          ctx.beginPath();
          ctx.arc(wx + ww * 0.48, wy + 52, 16, 0, TWO_PI);
          ctx.roundRect(wx + ww * 0.24, wy + 70, ww * 0.48, 44, [12, 12, 0, 0]);
          ctx.fill();
        }

        ctx.strokeStyle = INK;
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.roundRect(wx, wy, ww, wh, 12);
        ctx.stroke();
      }

      const doorSlots = [338, 662];
      for (let d = 0; d < doorSlots.length; d++) {
        const dx = cx + doorSlots[d];
        const dy = trainBaseY - 296;
        ctx.fillStyle = TRAIN_CREAM_SHAD;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 4;
        ctx.fillRect(dx, dy, 72, 245);
        ctx.strokeRect(dx, dy, 72, 245);

        ctx.fillStyle = GOLD_LIGHT;
        ctx.fillRect(dx + 12, dy + 16, 48, 96);
        ctx.strokeRect(dx + 12, dy + 16, 48, 96);
      }

      if (c === 0) {
        ctx.fillStyle = "#FFFFFF";
        ctx.beginPath();
        ctx.arc(cx + 28, trainBaseY - 52, 16, 0, TWO_PI);
        ctx.fill();
        ctx.stroke();
      }
      if (c === numCars - 1) {
        const tailX = cx + carW - 28;
        const tailY = trainBaseY - 52;
        ctx.fillStyle = CRIMSON_SIGNAL;
        ctx.beginPath();
        ctx.arc(tailX, tailY, 15, 0, TWO_PI);
        ctx.fill();
        ctx.stroke();
      }
    }

    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const trackGlow = ctx.createLinearGradient(0, trainBaseY - 20, 0, trainBaseY + 75);
    trackGlow.addColorStop(0, `rgba(253, 230, 138, ${(0.36 * passIntensity).toFixed(3)})`);
    trackGlow.addColorStop(1, "rgba(251, 191, 36, 0)");
    ctx.fillStyle = trackGlow;
    ctx.fillRect(0, trainBaseY - 20, W, 95);
    ctx.restore();

    ctx.restore();
  }

  if (tau >= 6.15 && tau <= 7.55) {
    const u = easeOutCubic((tau - 6.15) / 1.4);
    const rx = lerp(280, 140, u);
    const ry = lerp(1265, 1185, u);
    const sc = lerp(0.55, 0.08, u);
    const fade = 1 - smoothstep(7.1, 7.55, tau);

    ctx.save();
    ctx.globalAlpha = fade;
    ctx.translate(rx, ry);
    ctx.scale(sc, sc);

    ctx.fillStyle = NAVY_SHADOW;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.roundRect(-120, -220, 240, 220, [28, 28, 8, 8]);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = TRAIN_TEAL_SHAD;
    ctx.fillRect(-118, -98, 236, 40);

    ctx.fillStyle = CRIMSON_SIGNAL;
    ctx.beginPath();
    ctx.arc(-74, -38, 16, 0, TWO_PI);
    ctx.arc(74, -38, 16, 0, TWO_PI);
    ctx.fill();

    ctx.restore();

    const tailGlow = (1 - u * 0.65) * fade;
    drawAnamorphicFlare(
      ctx,
      rx - 74 * sc,
      ry - 38 * sc,
      lerp(95, 28, u),
      lerp(360, 90, u),
      tailGlow,
      "#FDA4AF",
      "rgba(255, 42, 85, 0.72)"
    );
    drawAnamorphicFlare(
      ctx,
      rx + 74 * sc,
      ry - 38 * sc,
      lerp(95, 28, u),
      lerp(360, 90, u),
      tailGlow,
      "#FDA4AF",
      "rgba(255, 42, 85, 0.72)"
    );
  }

  return passIntensity;
}

function drawFacelessCommuter(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  st12: number,
  trainPassGlow: number
): void {
  const windPhase = (st12 / END) * TWO_PI * 6;
  const gustBoost = 1 + trainPassGlow * 1.35;
  const headBob = Math.sin(windPhase * 0.5) * 2.5;
  const scarfWave1 = Math.sin(windPhase) * 26 * gustBoost;
  const scarfWave2 = Math.cos(windPhase * 1.5 - 0.6) * 34 * gustBoost;
  const coatFlutter = Math.sin(windPhase + 0.8) * 18 * gustBoost;

  ctx.save();
  ctx.translate(x, y);

  ctx.fillStyle = "rgba(10, 13, 24, 0.55)";
  ctx.beginPath();
  ctx.ellipse(0, 0, 78, 18, 0, 0, TWO_PI);
  ctx.fill();

  const rimColor = trainPassGlow > 0.15 ? GOLD_LIGHT : MAGENTA_GLOW;

  ctx.fillStyle = NAVY_SHADOW;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-26, -155);
  ctx.lineTo(-4, -155);
  ctx.lineTo(-10, -14);
  ctx.lineTo(-32, -14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(4, -155);
  ctx.lineTo(28, -155);
  ctx.lineTo(34, -14);
  ctx.lineTo(10, -14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.roundRect(-38, -18, 34, 18, 8);
  ctx.roundRect(6, -18, 36, 18, 8);
  ctx.fill();

  ctx.save();
  ctx.translate(-12, -296 + headBob);

  ctx.fillStyle = MAGENTA_DEEP;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(
    -75,
    -18 + scarfWave1 * 0.7,
    -155,
    22 + scarfWave2 * 0.8,
    -225 - trainPassGlow * 45,
    -8 + scarfWave1
  );
  ctx.lineTo(-218 - trainPassGlow * 45, 24 + scarfWave1);
  ctx.bezierCurveTo(
    -148,
    52 + scarfWave2 * 0.8,
    -68,
    12 + scarfWave1 * 0.7,
    0,
    24
  );
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = MAGENTA_GLOW;
  ctx.beginPath();
  ctx.moveTo(6, 4);
  ctx.bezierCurveTo(
    -85,
    -34 + scarfWave1,
    -175,
    14 + scarfWave2,
    -255 - trainPassGlow * 55,
    -24 + scarfWave1 * 1.1
  );
  ctx.lineTo(-246 - trainPassGlow * 55, 12 + scarfWave1 * 1.1);
  ctx.bezierCurveTo(
    -165,
    48 + scarfWave2,
    -78,
    4 + scarfWave1,
    4,
    30
  );
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = rimColor;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(2, 6);
  ctx.bezierCurveTo(
    -85,
    -31 + scarfWave1,
    -175,
    17 + scarfWave2,
    -252 - trainPassGlow * 55,
    -21 + scarfWave1 * 1.1
  );
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.translate(0, headBob);

  ctx.fillStyle = NAVY_SHADOW;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(-34, -296);
  ctx.lineTo(34, -296);
  ctx.lineTo(46 + coatFlutter * 0.35, -148);
  ctx.quadraticCurveTo(
    0,
    -142 + coatFlutter * 0.25,
    -52 - coatFlutter * 0.85,
    -144 + coatFlutter * 0.3
  );
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = rimColor;
  ctx.beginPath();
  ctx.moveTo(24, -294);
  ctx.lineTo(34, -294);
  ctx.lineTo(44 + coatFlutter * 0.35, -150);
  ctx.lineTo(32 + coatFlutter * 0.3, -150);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = INK;
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(-26, -294);
  ctx.lineTo(32, -172);
  ctx.stroke();
  ctx.strokeStyle = "#64748B";
  ctx.lineWidth = 5;
  ctx.stroke();

  ctx.fillStyle = NAVY_SHADOW;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-34, -290);
  ctx.quadraticCurveTo(-52 - coatFlutter * 0.3, -225, -42 - coatFlutter * 0.4, -168);
  ctx.lineTo(-26 - coatFlutter * 0.3, -168);
  ctx.quadraticCurveTo(-32, -225, -24, -284);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(32, -290);
  ctx.quadraticCurveTo(54, -245, 22, -214);
  ctx.lineTo(14, -228);
  ctx.quadraticCurveTo(36, -248, 22, -284);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = MAGENTA_GLOW;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(-26, -310, 52, 24, 10);
  ctx.fill();
  ctx.stroke();

  ctx.save();
  ctx.translate(2, -342);
  ctx.rotate(-0.05 + Math.sin(windPhase * 0.5) * 0.025);

  ctx.fillStyle = "#F5D0C5";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(4, 2, 24, 30, -0.08, 0, TWO_PI);
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.ellipse(4, 2, 24, 30, -0.08, 0, TWO_PI);
  ctx.clip();
  ctx.fillStyle = "#C08497";
  ctx.fillRect(-26, -32, 32, 68);
  ctx.restore();

  ctx.beginPath();
  ctx.ellipse(4, 2, 24, 30, -0.08, 0, TWO_PI);
  ctx.stroke();

  const hairFlutter = Math.sin(windPhase + 0.4) * 7 * gustBoost;
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.moveTo(26, -8);
  ctx.quadraticCurveTo(32, -36, 0, -38);
  ctx.quadraticCurveTo(-34, -36, -36, -4);
  ctx.quadraticCurveTo(-44 - hairFlutter, 16, -26 - hairFlutter * 0.6, 26);
  ctx.quadraticCurveTo(-18, 12, -16, -4);
  ctx.quadraticCurveTo(-4, -14, 14, -14);
  ctx.quadraticCurveTo(22, -12, 26, -8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = rimColor;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, -4, 32, -Math.PI * 0.72, -Math.PI * 0.12);
  ctx.stroke();

  ctx.restore();
  ctx.restore();
  ctx.restore();
}

function drawStationPlatformAndCommuter(
  ctx: CanvasRenderingContext2D,
  tau: number,
  st12: number,
  trainPassGlow: number
): void {
  const platTopY = 1412;

  const deckGrad = ctx.createLinearGradient(0, platTopY, 0, H);
  deckGrad.addColorStop(0, "#334155");
  deckGrad.addColorStop(0.25, NAVY_MID);
  deckGrad.addColorStop(1, INK);
  ctx.fillStyle = deckGrad;
  ctx.fillRect(-20, platTopY, W + 40, H - platTopY + 20);

  if (trainPassGlow > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const pGlow = ctx.createLinearGradient(0, platTopY, 0, platTopY + 180);
    pGlow.addColorStop(0, `rgba(253, 230, 138, ${(0.28 * trainPassGlow).toFixed(3)})`);
    pGlow.addColorStop(1, "rgba(251, 191, 36, 0)");
    ctx.fillStyle = pGlow;
    ctx.fillRect(-20, platTopY, W + 40, 180);
    ctx.restore();
  }

  ctx.fillStyle = trainPassGlow > 0.1 ? GOLD_LIGHT : "#CBD5E1";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4.5;
  ctx.fillRect(-20, platTopY, W + 40, 26);
  ctx.strokeRect(-20, platTopY, W + 40, 26);

  ctx.fillStyle = "#FACC15";
  ctx.fillRect(-20, platTopY + 46, W + 40, 28);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.strokeRect(-20, platTopY + 46, W + 40, 28);
  ctx.fillStyle = "#CA8A04";
  for (let bx = 12; bx < W; bx += 28) {
    ctx.beginPath();
    ctx.arc(bx, platTopY + 55, 3, 0, TWO_PI);
    ctx.arc(bx + 14, platTopY + 65, 3, 0, TWO_PI);
    ctx.fill();
  }

  const signX = 215;
  const signBaseY = platTopY + 150;

  ctx.fillStyle = NAVY_SHADOW;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.fillRect(signX - 75, signBaseY - 290, 12, 290);
  ctx.strokeRect(signX - 75, signBaseY - 290, 12, 290);
  ctx.fillRect(signX + 63, signBaseY - 290, 12, 290);
  ctx.strokeRect(signX + 63, signBaseY - 290, 12, 290);

  ctx.fillStyle = CEL_WHITE;
  ctx.beginPath();
  ctx.roundRect(signX - 108, signBaseY - 360, 216, 108, 10);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = SEA_DEEP;
  ctx.fillRect(signX - 105, signBaseY - 357, 210, 26);
  ctx.fillStyle = MAGENTA_GLOW;
  ctx.fillRect(signX - 92, signBaseY - 278, 184, 12);

  ctx.fillStyle = "#92400E";
  ctx.fillRect(signX - 125, signBaseY - 68, 250, 18);
  ctx.strokeRect(signX - 125, signBaseY - 68, 250, 18);
  ctx.fillStyle = "#B45309";
  ctx.fillRect(signX - 125, signBaseY - 112, 250, 22);
  ctx.strokeRect(signX - 125, signBaseY - 112, 250, 22);
  ctx.fillStyle = INK;
  ctx.fillRect(signX - 105, signBaseY - 50, 14, 50);
  ctx.fillRect(signX + 91, signBaseY - 50, 14, 50);

  const sigX = 885;
  const sigBaseY = platTopY + 135;

  ctx.fillStyle = "#FACC15";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4.5;
  ctx.fillRect(sigX - 14, sigBaseY - 470, 28, 470);
  ctx.strokeRect(sigX - 14, sigBaseY - 470, 28, 470);
  ctx.fillStyle = INK;
  for (let sy = sigBaseY - 440; sy < sigBaseY - 20; sy += 56) {
    ctx.beginPath();
    ctx.moveTo(sigX - 14, sy);
    ctx.lineTo(sigX + 14, sy + 24);
    ctx.lineTo(sigX + 14, sy + 44);
    ctx.lineTo(sigX - 14, sy + 20);
    ctx.closePath();
    ctx.fill();
  }

  ctx.save();
  ctx.translate(sigX, sigBaseY - 430);
  for (const ang of [-0.48, 0.48]) {
    ctx.save();
    ctx.rotate(ang);
    ctx.fillStyle = CEL_WHITE;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.fillRect(-78, -14, 156, 28);
    ctx.strokeRect(-78, -14, 156, 28);
    ctx.restore();
  }
  ctx.restore();

  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.roundRect(sigX - 76, sigBaseY - 348, 152, 68, 22);
  ctx.fill();

  const signalActive = tau >= 2.35 && tau <= 6.35;
  const blinkStep = Math.floor(tau * 6) % 2;
  const leftLampOn = signalActive && blinkStep === 0;
  const rightLampOn = signalActive && blinkStep === 1;

  const lamps = [
    { x: sigX - 38, y: sigBaseY - 314, on: leftLampOn },
    { x: sigX + 38, y: sigBaseY - 314, on: rightLampOn },
  ];
  for (let l = 0; l < lamps.length; l++) {
    const lp = lamps[l];
    ctx.fillStyle = lp.on ? CRIMSON_SIGNAL : "#451A2B";
    ctx.beginPath();
    ctx.arc(lp.x, lp.y, 22, 0, TWO_PI);
    ctx.fill();
    ctx.strokeStyle = "#334155";
    ctx.lineWidth = 3;
    ctx.stroke();

    if (lp.on) {
      drawAnamorphicFlare(
        ctx,
        lp.x,
        lp.y,
        115,
        320,
        0.95,
        "#FDA4AF",
        "rgba(255, 42, 85, 0.8)"
      );
    }
  }

  drawFacelessCommuter(ctx, 565, platTopY + 195, st12, trainPassGlow);
}

function drawWindPetals(
  ctx: CanvasRenderingContext2D,
  st12: number,
  trainPassGlow: number
): void {
  const uLoop = st12 / END;
  const gustScale = 1 + trainPassGlow * 1.4;
  const windPetals = getPetals();

  ctx.save();
  for (let i = 0; i < windPetals.length; i++) {
    const p = windPetals[i];
    const rawX = p.x0 + p.vx * END * uLoop * gustScale;
    const x = ((((rawX + 120) % (W + 240)) + (W + 240)) % (W + 240)) - 120;
    const rawY = p.y0 + p.vy * END * uLoop + Math.sin(uLoop * TWO_PI * 3 + p.phase) * 28;
    const y = ((((rawY - 340) % 1320) + 1320) % 1320) + 340;
    const rot = p.rot0 + uLoop * TWO_PI * Math.round(p.rotSpeed);

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);

    ctx.fillStyle = p.isGold ? GOLD_LIGHT : "#FBCFE8";
    ctx.strokeStyle = p.isGold ? GOLD_WARM : MAGENTA_GLOW;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, -p.size);
    ctx.quadraticCurveTo(p.size * 0.85, 0, 0, p.size);
    ctx.quadraticCurveTo(-p.size * 0.85, 0, 0, -p.size);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }
  ctx.restore();
}

function drawCelSpeedlines(ctx: CanvasRenderingContext2D, tau: number): void {
  const appIn = smoothstep(2.45, 2.75, tau);
  const passOut = 1 - smoothstep(5.85, 6.25, tau);
  const alpha = clamp(appIn * passOut, 0, 1);
  if (alpha <= 0.01) return;

  const step24 = Math.floor(tau * 24);
  const celSpeedlines = getSpeedlines();

  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha = alpha * 0.65;

  for (let i = 0; i < celSpeedlines.length; i++) {
    const sl = celSpeedlines[i];
    const shift = ((step24 * 170 + sl.seed * 83) % (W + 400)) - 200;
    const sx = sl.x - shift * 0.5;
    ctx.strokeStyle = sl.isCyan ? SEA_CYAN : MAGENTA_GLOW;
    ctx.lineWidth = sl.thick;
    ctx.beginPath();
    ctx.moveTo(sx, sl.y);
    ctx.lineTo(sx + sl.len, sl.y);
    ctx.stroke();
  }
  ctx.restore();
}

function drawCelluloidPostProcessing(
  ctx: CanvasRenderingContext2D,
  trainPassGlow: number
): void {
  const grainPattern = getGrainPattern(ctx);
  ctx.save();
  ctx.fillStyle = grainPattern;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();

  const vig = ctx.createRadialGradient(W * 0.5, H * 0.5, 480, W * 0.5, H * 0.5, 1180);
  vig.addColorStop(0, "rgba(255, 77, 141, 0)");
  vig.addColorStop(0.75, `rgba(255, 77, 141, ${(0.05 + trainPassGlow * 0.06).toFixed(3)})`);
  vig.addColorStop(1, "rgba(10, 13, 24, 0.46)");
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);
}

export function renderCelanimeShowcase(
  targetCtx: CanvasRenderingContext2D,
  w: number,
  h: number,
  elapsedSec: number
): void {
  const safeT = Number.isFinite(elapsedSec) ? elapsedSec : 0;
  const tau = ((safeT % END) + END) % END;
  const st12 = Math.floor(tau * 12) / 12;

  const zoomIn = easeInOutCubic(smoothstep(2.45, 3.45, tau));
  const zoomOut = easeInOutCubic(smoothstep(6.2, 7.85, tau));
  const camZoom = 1 + zoomIn * (1 - zoomOut) * 0.055;
  const camPanX = -zoomIn * (1 - zoomOut) * 28;
  const camPanY = -zoomIn * (1 - zoomOut) * 32;

  targetCtx.save();
  targetCtx.clearRect(0, 0, w, h);

  const scale = Math.max(w / W, h / H);
  const dx = (w - W * scale) * 0.5;
  const dy = (h - H * scale) * 0.5;
  targetCtx.translate(dx, dy);
  targetCtx.scale(scale, scale);

  targetCtx.save();
  targetCtx.translate(W * 0.5 + camPanX, H * 0.5 + camPanY);
  targetCtx.scale(camZoom, camZoom);
  targetCtx.translate(-W * 0.5, -H * 0.5);

  drawSkyAndCoastalSea(targetCtx, tau, st12);

  const previewPassGlow =
    smoothstep(3.55, 3.85, tau) * (1 - smoothstep(5.95, 6.25, tau));
  drawTracksAndCatenary(targetCtx, tau, previewPassGlow);

  const trainPassGlow = drawCommuterTrain(targetCtx, tau);

  drawStationPlatformAndCommuter(targetCtx, tau, st12, trainPassGlow);
  drawWindPetals(targetCtx, st12, trainPassGlow);
  drawCelSpeedlines(targetCtx, tau);

  targetCtx.restore();

  drawCelluloidPostProcessing(targetCtx, trainPassGlow);

  targetCtx.restore();
}

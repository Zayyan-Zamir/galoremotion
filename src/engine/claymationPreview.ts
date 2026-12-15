// Faithful port of morning_coffee_rush_2d_handcrafted_claymation_diorama.html
// 1080x1920, 12fps stop-motion, 8s loop

const W = 1080;
const H = 1920;
const DURATION = 8.0;
const FPS = 12;

const PAL = {
  CREAM_LIGHT: "#EFE5D5",
  CREAM_MID: "#E2D2BA",
  CREAM_SHADE: "#C9B496",
  MORNING_GOLD: "#FFF3D6",
  MORNING_GLOW: "#FFE5A8",
  TERRACOTTA: "#E06D44",
  TERRA_LIGHT: "#F08E69",
  TERRA_DARK: "#A84624",
  TEAL: "#2E7D8C",
  TEAL_LIGHT: "#4FA3B3",
  TEAL_DARK: "#1B525E",
  COFFEE_DARK: "#3B2212",
  COFFEE_RICH: "#5C3A21",
  WOOD_MID: "#7A5032",
  WOOD_LIGHT: "#9B6B46",
  GOLD: "#F2B04E",
  GOLD_LIGHT: "#FFD485",
  GOLD_DARK: "#BD7E22",
  PEACH_LIGHT: "#F5C8A8",
  PEACH_MID: "#E6A882",
  PEACH_DARK: "#BD7C58",
  STEAM_LIGHT: "#FFFDF9",
  STEAM_SHADE: "#D8CBB8",
  SHADOW: "#261E1A",
} as const;

function hash1(n: number): number {
  let x = Math.imul((n | 0) ^ 0x9e3779b9, 0x85ebca6b);
  x ^= x >>> 13;
  x = Math.imul(x, 0xc2b2ae35);
  x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
}

function hash2(a: number, b: number): number {
  return hash1(Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263));
}

function snoise(seedA: number, seedB: number): number {
  return hash2(seedA, seedB) * 2 - 1;
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function easeOutBack(x: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

interface Pt {
  x: number;
  y: number;
}

function traceOrganicLoop(ctx: CanvasRenderingContext2D, pts: Pt[]) {
  const n = pts.length;
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    if (i === 0) ctx.moveTo(p1.x, p1.y);
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, p2.x, p2.y);
  }
  ctx.closePath();
}

function makeClayBlobPoints(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  segments: number,
  frameIndex: number,
  objId: number,
  wobbleAmp = 2.6,
  pinchBottom = 0
): Pt[] {
  const pts: Pt[] = [];
  for (let i = 0; i < segments; i++) {
    const ang = (i / segments) * Math.PI * 2;
    const cosA = Math.cos(ang);
    const sinA = Math.sin(ang);
    const widthMod = 1 + pinchBottom * sinA;
    const staticSculpt = snoise(objId * 31 + i * 7, 101) * (wobbleAmp * 1.15);
    const frameWobble = snoise(objId * 31 + i * 7, frameIndex * 13 + 17) * wobbleAmp;
    const rModX = rx * widthMod + staticSculpt + frameWobble;
    const rModY = ry + staticSculpt * 0.8 + frameWobble * 0.8;
    pts.push({
      x: cx + cosA * rModX,
      y: cy + sinA * rModY,
    });
  }
  return pts;
}

function drawContactShadow(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  alpha = 0.22
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1, ry / Math.max(1, rx));
  const grad = ctx.createRadialGradient(0, 0, rx * 0.1, 0, 0, rx);
  grad.addColorStop(0, `rgba(38, 30, 26, ${alpha})`);
  grad.addColorStop(0.6, `rgba(38, 30, 26, ${alpha * 0.55})`);
  grad.addColorStop(1, "rgba(38, 30, 26, 0)");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, rx, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawFingerprintTexture(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  frameIndex: number,
  seed: number,
  alpha = 0.085
) {
  ctx.save();
  ctx.clip();
  const shiftX = snoise(seed, frameIndex) * 4;
  const shiftY = snoise(seed + 5, frameIndex) * 4;
  const rot = 0.38 + snoise(seed + 11, frameIndex) * 0.08;
  ctx.translate(cx + shiftX, cy + shiftY);
  ctx.rotate(rot);
  ctx.lineWidth = 2.2;
  const step = 11;
  const maxR = radius * 1.35;
  for (let r = 14; r < maxR; r += step) {
    ctx.strokeStyle = `rgba(255, 248, 235, ${alpha})`;
    ctx.beginPath();
    ctx.arc(0, 0, r, -0.85, 0.85);
    ctx.stroke();

    ctx.strokeStyle = `rgba(38, 30, 26, ${alpha * 0.9})`;
    ctx.beginPath();
    ctx.arc(0, 2.5, r, -0.8, 0.8);
    ctx.stroke();
  }
  ctx.restore();
}

interface BlobOpts {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  colLight: string;
  colMid: string;
  colDark: string;
  frameIndex: number;
  objId: number;
  segments?: number;
  wobble?: number;
  pinch?: number;
  fingerprint?: boolean;
  fpAlpha?: number;
  rimAlpha?: number;
}

function drawClayBlob(ctx: CanvasRenderingContext2D, opts: BlobOpts) {
  const {
    cx,
    cy,
    rx,
    ry,
    colLight,
    colMid,
    colDark,
    frameIndex,
    objId,
    segments = 14,
    wobble = 2.4,
    pinch = 0,
    fingerprint = true,
    fpAlpha = 0.08,
    rimAlpha = 0.36,
  } = opts;
  const pts = makeClayBlobPoints(cx, cy, rx, ry, segments, frameIndex, objId, wobble, pinch);
  traceOrganicLoop(ctx, pts);
  const maxR = Math.max(rx, ry) * 1.35;
  const lx = cx + rx * 0.34;
  const ly = cy - ry * 0.36;
  const grad = ctx.createRadialGradient(lx, ly, maxR * 0.08, cx - rx * 0.12, cy + ry * 0.15, maxR);
  grad.addColorStop(0, colLight);
  grad.addColorStop(0.55, colMid);
  grad.addColorStop(1, colDark);
  ctx.fillStyle = grad;
  ctx.fill();

  if (fingerprint) {
    drawFingerprintTexture(ctx, cx - rx * 0.1, cy + ry * 0.05, Math.max(rx, ry), frameIndex, objId * 19, fpAlpha);
  }

  ctx.save();
  traceOrganicLoop(ctx, pts);
  ctx.clip();
  ctx.strokeStyle = `rgba(255, 248, 235, ${rimAlpha})`;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.ellipse(cx - 2, cy + 2, rx * 0.97, ry * 0.97, 0, -Math.PI * 0.45, Math.PI * 0.12);
  ctx.stroke();

  ctx.strokeStyle = "rgba(38, 30, 26, 0.16)";
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.ellipse(cx + 3, cy - 3, rx * 0.98, ry * 0.98, 0, Math.PI * 0.55, Math.PI * 1.15);
  ctx.stroke();
  ctx.restore();
}

interface BoxOpts {
  x: number;
  y: number;
  w: number;
  h: number;
  r?: number;
  colLight: string;
  colMid: string;
  colDark: string;
  frameIndex: number;
  objId: number;
  wobble?: number;
  fingerprint?: boolean;
  fpAlpha?: number;
}

function drawClayRoundedBox(ctx: CanvasRenderingContext2D, opts: BoxOpts) {
  const {
    x,
    y,
    w,
    h,
    r = 24,
    colLight,
    colMid,
    colDark,
    frameIndex,
    objId,
    wobble = 2.0,
    fingerprint = true,
    fpAlpha = 0.06,
  } = opts;
  const pts: Pt[] = [];
  const stepsPerSide = 4;
  for (let i = 0; i <= stepsPerSide; i++) {
    const u = i / stepsPerSide;
    pts.push({
      x: lerp(x + r, x + w - r, u) + snoise(objId + i, frameIndex) * wobble,
      y: y + snoise(objId + i + 50, frameIndex) * wobble,
    });
  }
  for (let i = 0; i <= stepsPerSide; i++) {
    const u = i / stepsPerSide;
    pts.push({
      x: x + w + snoise(objId + i + 100, frameIndex) * wobble,
      y: lerp(y + r, y + h - r, u) + snoise(objId + i + 150, frameIndex) * wobble,
    });
  }
  for (let i = 0; i <= stepsPerSide; i++) {
    const u = i / stepsPerSide;
    pts.push({
      x: lerp(x + w - r, x + r, u) + snoise(objId + i + 200, frameIndex) * wobble,
      y: y + h + snoise(objId + i + 250, frameIndex) * wobble,
    });
  }
  for (let i = 0; i <= stepsPerSide; i++) {
    const u = i / stepsPerSide;
    pts.push({
      x: x + snoise(objId + i + 300, frameIndex) * wobble,
      y: lerp(y + h - r, y + r, u) + snoise(objId + i + 350, frameIndex) * wobble,
    });
  }

  traceOrganicLoop(ctx, pts);
  const grad = ctx.createLinearGradient(x + w, y, x, y + h);
  grad.addColorStop(0, colLight);
  grad.addColorStop(0.5, colMid);
  grad.addColorStop(1, colDark);
  ctx.fillStyle = grad;
  ctx.fill();

  if (fingerprint) {
    drawFingerprintTexture(ctx, x + w * 0.5, y + h * 0.5, Math.max(w, h) * 0.5, frameIndex, objId * 23, fpAlpha);
  }

  ctx.save();
  traceOrganicLoop(ctx, pts);
  ctx.clip();
  ctx.strokeStyle = "rgba(255, 248, 235, 0.34)";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(x + 8, y + 3);
  ctx.lineTo(x + w - 8, y + 3);
  ctx.stroke();
  ctx.strokeStyle = "rgba(38, 30, 26, 0.18)";
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(x + 6, y + h - 3);
  ctx.lineTo(x + w - 6, y + h - 3);
  ctx.stroke();
  ctx.restore();
}

function drawWindowsillPlant(ctx: CanvasRenderingContext2D, px: number, py: number, st: number, frameIndex: number) {
  const sway = Math.sin((st / DURATION) * Math.PI * 4) * 0.14;
  drawContactShadow(ctx, px, py + 2, 54, 14, 0.25);
  const leafAngles = [-0.45 + sway, 0.02 + sway * 1.2, 0.48 + sway * 0.9];
  const leafLens = [68, 82, 64];
  for (let i = 0; i < 3; i++) {
    ctx.save();
    ctx.translate(px + (i - 1) * 14, py - 58);
    ctx.rotate(leafAngles[i]);
    drawClayBlob(ctx, {
      cx: 0,
      cy: -leafLens[i] * 0.5,
      rx: 18,
      ry: leafLens[i] * 0.55,
      colLight: PAL.TEAL_LIGHT,
      colMid: PAL.TEAL,
      colDark: PAL.TEAL_DARK,
      frameIndex,
      objId: 20 + i,
      wobble: 1.8,
      fingerprint: true,
      fpAlpha: 0.07,
    });
    ctx.restore();
  }
  drawClayBlob(ctx, {
    cx: px,
    cy: py - 32,
    rx: 42,
    ry: 34,
    colLight: PAL.TERRA_LIGHT,
    colMid: PAL.TERRACOTTA,
    colDark: PAL.TERRA_DARK,
    frameIndex,
    objId: 24,
    wobble: 1.8,
    pinch: -0.14,
  });
  drawClayRoundedBox(ctx, {
    x: px - 48,
    y: py - 68,
    w: 96,
    h: 20,
    r: 10,
    colLight: PAL.TERRA_LIGHT,
    colMid: PAL.TERRACOTTA,
    colDark: PAL.TERRA_DARK,
    frameIndex,
    objId: 25,
    wobble: 1.5,
    fingerprint: false,
  });
}

function drawSpiceShelf(ctx: CanvasRenderingContext2D, sx: number, sy: number, frameIndex: number) {
  drawContactShadow(ctx, sx + 155, sy + 28, 175, 22, 0.22);
  drawContactShadow(ctx, sx + 62, sy - 2, 36, 10, 0.22);
  drawClayBlob(ctx, { cx: sx + 62, cy: sy - 46, rx: 34, ry: 46, colLight: PAL.TEAL_LIGHT, colMid: PAL.TEAL, colDark: PAL.TEAL_DARK, frameIndex, objId: 31, wobble: 1.6 });
  drawClayRoundedBox(ctx, { x: sx + 38, y: sy - 98, w: 48, h: 16, r: 8, colLight: PAL.WOOD_LIGHT, colMid: PAL.WOOD_MID, colDark: PAL.COFFEE_DARK, frameIndex, objId: 32, wobble: 1.2, fingerprint: false });

  drawContactShadow(ctx, sx + 155, sy - 2, 38, 10, 0.22);
  drawClayBlob(ctx, { cx: sx + 155, cy: sy - 56, rx: 36, ry: 56, colLight: PAL.TERRA_LIGHT, colMid: PAL.TERRACOTTA, colDark: PAL.TERRA_DARK, frameIndex, objId: 33, wobble: 1.6 });
  drawClayRoundedBox(ctx, { x: sx + 130, y: sy - 118, w: 50, h: 16, r: 8, colLight: PAL.GOLD_LIGHT, colMid: PAL.GOLD, colDark: PAL.GOLD_DARK, frameIndex, objId: 34, wobble: 1.2, fingerprint: false });

  drawContactShadow(ctx, sx + 248, sy - 2, 34, 10, 0.22);
  drawClayBlob(ctx, { cx: sx + 248, cy: sy - 42, rx: 32, ry: 42, colLight: PAL.CREAM_LIGHT, colMid: PAL.CREAM_MID, colDark: PAL.CREAM_SHADE, frameIndex, objId: 35, wobble: 1.6 });
  drawClayRoundedBox(ctx, { x: sx + 225, y: sy - 90, w: 46, h: 15, r: 7, colLight: PAL.TERRACOTTA, colMid: PAL.TERRA_DARK, colDark: PAL.COFFEE_DARK, frameIndex, objId: 36, wobble: 1.2, fingerprint: false });

  drawClayRoundedBox(ctx, { x: sx, y: sy - 4, w: 310, h: 32, r: 14, colLight: PAL.WOOD_LIGHT, colMid: PAL.WOOD_MID, colDark: PAL.COFFEE_DARK, frameIndex, objId: 30, wobble: 1.8 });
}

function drawPlasticineWallClock(ctx: CanvasRenderingContext2D, cx: number, cy: number, st: number, frameIndex: number) {
  const isRinging = st >= 2.2 && st <= 3.5;
  let sx = 1;
  let sy = 1;
  let rot = 0;
  let bounceY = 0;
  if (isRinging) {
    const ringPhase = (st - 2.2) * Math.PI * 16;
    const decay = 1 - smoothstep(2.9, 3.5, st);
    const pulse = Math.sin(ringPhase) * decay;
    sx = 1 + pulse * 0.14;
    sy = 1 - pulse * 0.12;
    rot = Math.cos(ringPhase * 0.5) * 0.16 * decay;
    bounceY = -Math.abs(Math.sin(ringPhase * 0.5)) * 18 * decay;
  }

  ctx.save();
  ctx.translate(cx, cy + bounceY);
  ctx.rotate(rot);
  ctx.scale(sx, sy);

  drawContactShadow(ctx, 0, 16, 126, 126, 0.24);
  drawClayBlob(ctx, { cx: -78, cy: -98, rx: 32, ry: 24, colLight: PAL.TERRA_LIGHT, colMid: PAL.TERRACOTTA, colDark: PAL.TERRA_DARK, frameIndex, objId: 41, wobble: 1.8, fingerprint: false });
  drawClayBlob(ctx, { cx: 78, cy: -98, rx: 32, ry: 24, colLight: PAL.TERRA_LIGHT, colMid: PAL.TERRACOTTA, colDark: PAL.TERRA_DARK, frameIndex, objId: 42, wobble: 1.8, fingerprint: false });
  drawClayBlob(ctx, { cx: 0, cy: 0, rx: 118, ry: 118, colLight: PAL.GOLD_LIGHT, colMid: PAL.GOLD, colDark: PAL.GOLD_DARK, frameIndex, objId: 40, segments: 18, wobble: 2.5, fpAlpha: 0.09 });
  drawClayBlob(ctx, { cx: 0, cy: 0, rx: 92, ry: 92, colLight: PAL.STEAM_LIGHT, colMid: PAL.CREAM_LIGHT, colDark: PAL.CREAM_MID, frameIndex, objId: 43, segments: 16, wobble: 1.8, fpAlpha: 0.06 });

  for (let h = 0; h < 12; h++) {
    const a = (h / 12) * Math.PI * 2 - Math.PI * 0.5;
    const dist = 72;
    const dotR = h % 3 === 0 ? 7.5 : 4.5;
    drawClayBlob(ctx, {
      cx: Math.cos(a) * dist,
      cy: Math.sin(a) * dist,
      rx: dotR,
      ry: dotR,
      colLight: h % 3 === 0 ? PAL.TERRACOTTA : PAL.WOOD_LIGHT,
      colMid: h % 3 === 0 ? PAL.TERRA_DARK : PAL.WOOD_MID,
      colDark: PAL.COFFEE_DARK,
      frameIndex,
      objId: 45 + h,
      segments: 8,
      wobble: 0.8,
      fingerprint: false,
    });
  }

  const tickProg = smoothstep(0.0, 2.15, st);
  const hourVal = lerp(7.6, 8.25, tickProg);
  const minVal = lerp(36, 75, tickProg);
  const hourAngle = ((hourVal % 12) / 12) * Math.PI * 2 - Math.PI * 0.5;
  const minAngle = ((minVal % 60) / 60) * Math.PI * 2 - Math.PI * 0.5;

  ctx.save();
  ctx.rotate(minAngle);
  drawClayRoundedBox(ctx, { x: -5, y: -6, w: 66, h: 12, r: 6, colLight: PAL.TEAL_LIGHT, colMid: PAL.TEAL, colDark: PAL.TEAL_DARK, frameIndex, objId: 58, wobble: 1.0, fingerprint: false });
  ctx.restore();

  ctx.save();
  ctx.rotate(hourAngle);
  drawClayRoundedBox(ctx, { x: -5, y: -7, w: 46, h: 14, r: 7, colLight: PAL.TERRA_LIGHT, colMid: PAL.TERRACOTTA, colDark: PAL.TERRA_DARK, frameIndex, objId: 59, wobble: 1.0, fingerprint: false });
  ctx.restore();

  drawClayBlob(ctx, { cx: 0, cy: 0, rx: 12, ry: 12, colLight: PAL.GOLD_LIGHT, colMid: PAL.GOLD, colDark: PAL.GOLD_DARK, frameIndex, objId: 60, segments: 10, wobble: 1.0, fingerprint: false });

  if (isRinging) {
    const waveVis = Math.sin((st - 2.2) * Math.PI * 12);
    for (const side of [-1, 1]) {
      for (let w = 0; w < 2; w++) {
        if (w === 1 && waveVis < 0) continue;
        const rad = 136 + w * 28;
        ctx.strokeStyle = w === 0 ? PAL.TERRACOTTA : PAL.GOLD;
        ctx.lineWidth = 10;
        ctx.lineCap = "round";
        ctx.beginPath();
        const baseA = side === -1 ? Math.PI * 1.18 : -Math.PI * 0.35;
        ctx.arc(0, -15, rad, baseA, baseA + 0.52);
        ctx.stroke();
      }
    }
  }
  ctx.restore();
}

function drawKitchenBackground(ctx: CanvasRenderingContext2D, st: number, frameIndex: number) {
  const wallGrad = ctx.createRadialGradient(W * 0.62, H * 0.28, 120, W * 0.5, H * 0.45, H * 0.85);
  wallGrad.addColorStop(0, PAL.MORNING_GOLD);
  wallGrad.addColorStop(0.45, PAL.CREAM_LIGHT);
  wallGrad.addColorStop(0.85, PAL.CREAM_MID);
  wallGrad.addColorStop(1, PAL.CREAM_SHADE);
  ctx.fillStyle = wallGrad;
  ctx.fillRect(0, 0, W, H);

  for (let i = 0; i < 16; i++) {
    const px = hash1(i * 41 + 3) * W;
    const py = hash1(i * 67 + 9) * (H * 0.72);
    const pr = 90 + hash1(i * 19) * 140;
    const pGrad = ctx.createRadialGradient(px, py, 10, px, py, pr);
    pGrad.addColorStop(0, "rgba(255, 248, 235, 0.14)");
    pGrad.addColorStop(1, "rgba(255, 248, 235, 0)");
    ctx.fillStyle = pGrad;
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();
  }

  const winX = 110;
  const winY = 230;
  const winW = 470;
  const winH = 620;

  drawContactShadow(ctx, winX + winW * 0.5, winY + winH * 0.52, winW * 0.56, winH * 0.54, 0.24);
  drawClayRoundedBox(ctx, { x: winX - 24, y: winY - 24, w: winW + 48, h: winH + 48, r: 46, colLight: PAL.WOOD_LIGHT, colMid: PAL.WOOD_MID, colDark: PAL.COFFEE_RICH, frameIndex, objId: 10, wobble: 2.0 });

  const loopWarmth = smoothstep(7.2, 8.0, st) * 0.18 + smoothstep(0.0, 1.0, 1 - st) * 0.18;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(winX, winY, winW, winH, 32);
  ctx.clip();

  const skyGrad = ctx.createLinearGradient(winX, winY, winX + winW * 0.4, winY + winH);
  skyGrad.addColorStop(0, "#FFF7DF");
  skyGrad.addColorStop(0.5, PAL.MORNING_GLOW);
  skyGrad.addColorStop(1, "#F7D399");
  ctx.fillStyle = skyGrad;
  ctx.fillRect(winX, winY, winW, winH);

  const sunX = winX + 345;
  const sunY = winY + 145 + Math.sin((st / DURATION) * Math.PI * 2) * 10;
  const sunGrad = ctx.createRadialGradient(sunX, sunY, 15, sunX, sunY, 165);
  sunGrad.addColorStop(0, "rgba(255, 253, 242, 0.95)");
  sunGrad.addColorStop(0.4, `rgba(242, 176, 78, ${0.42 + loopWarmth})`);
  sunGrad.addColorStop(1, "rgba(242, 176, 78, 0)");
  ctx.fillStyle = sunGrad;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 165, 0, Math.PI * 2);
  ctx.fill();

  drawClayBlob(ctx, { cx: winX + 140, cy: winY + 540, rx: 250, ry: 130, colLight: "#E5C69B", colMid: "#D4AE7E", colDark: "#BA9263", frameIndex, objId: 11, wobble: 1.5, fingerprint: false, rimAlpha: 0.2 });
  drawClayBlob(ctx, { cx: winX + 360, cy: winY + 565, rx: 230, ry: 120, colLight: "#DCBA8E", colMid: "#C9A172", colDark: "#AD8456", frameIndex, objId: 12, wobble: 1.5, fingerprint: false, rimAlpha: 0.2 });

  const mistGrad = ctx.createLinearGradient(winX, winY + winH * 0.45, winX, winY + winH);
  mistGrad.addColorStop(0, "rgba(255, 248, 232, 0.12)");
  mistGrad.addColorStop(1, "rgba(255, 244, 222, 0.65)");
  ctx.fillStyle = mistGrad;
  ctx.fillRect(winX, winY + winH * 0.4, winW, winH * 0.6);

  drawClayRoundedBox(ctx, { x: winX + winW * 0.5 - 14, y: winY - 10, w: 28, h: winH + 20, r: 10, colLight: PAL.WOOD_LIGHT, colMid: PAL.WOOD_MID, colDark: PAL.COFFEE_RICH, frameIndex, objId: 13, wobble: 1.4, fingerprint: false });
  drawClayRoundedBox(ctx, { x: winX - 10, y: winY + winH * 0.52 - 14, w: winW + 20, h: 28, r: 10, colLight: PAL.WOOD_LIGHT, colMid: PAL.WOOD_MID, colDark: PAL.COFFEE_RICH, frameIndex, objId: 14, wobble: 1.4, fingerprint: false });
  ctx.restore();

  drawContactShadow(ctx, winX + winW * 0.5, winY + winH + 34, winW * 0.6, 26, 0.26);
  drawClayRoundedBox(ctx, { x: winX - 42, y: winY + winH + 6, w: winW + 84, h: 42, r: 18, colLight: PAL.WOOD_LIGHT, colMid: PAL.WOOD_MID, colDark: PAL.COFFEE_DARK, frameIndex, objId: 15, wobble: 2.0 });

  drawWindowsillPlant(ctx, winX + 86, winY + winH + 6, st, frameIndex);
  drawSpiceShelf(ctx, 660, 560, frameIndex);
  drawPlasticineWallClock(ctx, 825, 315, st, frameIndex);
}

function drawClayArm(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  hx: number,
  hy: number,
  frameIndex: number,
  objId: number,
  isFront: boolean,
  thumbsUp: boolean
) {
  const midX = (sx + hx) * 0.5 - 12;
  const midY = (sy + hy) * 0.5 + 28;
  ctx.save();
  ctx.lineCap = "round";

  ctx.strokeStyle = "rgba(38, 30, 26, 0.22)";
  ctx.lineWidth = 48;
  ctx.beginPath();
  ctx.moveTo(sx, sy + 6);
  ctx.quadraticCurveTo(midX, midY + 6, hx, hy + 6);
  ctx.stroke();

  const armGrad = ctx.createLinearGradient(sx, sy, hx, hy);
  armGrad.addColorStop(0, PAL.TERRACOTTA);
  armGrad.addColorStop(1, isFront ? PAL.TERRA_LIGHT : PAL.TERRA_DARK);
  ctx.strokeStyle = armGrad;
  ctx.lineWidth = 44;
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.quadraticCurveTo(midX, midY, hx, hy);
  ctx.stroke();

  drawClayBlob(ctx, { cx: hx - (hx - midX) * 0.14, cy: hy - (hy - midY) * 0.14, rx: 24, ry: 22, colLight: PAL.STEAM_LIGHT, colMid: PAL.CREAM_LIGHT, colDark: PAL.CREAM_MID, frameIndex, objId: objId + 1, segments: 10, wobble: 1.5, fingerprint: false });
  drawClayBlob(ctx, { cx: hx, cy: hy, rx: 25, ry: 23, colLight: PAL.PEACH_LIGHT, colMid: PAL.PEACH_MID, colDark: PAL.PEACH_DARK, frameIndex, objId: objId + 2, segments: 12, wobble: 1.6, fingerprint: false });

  if (thumbsUp) {
    drawClayBlob(ctx, { cx: hx + 4, cy: hy - 30, rx: 11, ry: 20, colLight: PAL.PEACH_LIGHT, colMid: PAL.PEACH_MID, colDark: PAL.PEACH_DARK, frameIndex, objId: objId + 3, segments: 10, wobble: 1.4, fingerprint: false });
  }
  ctx.restore();
}

function drawFacelessCharacter(ctx: CanvasRenderingContext2D, st: number, frameIndex: number) {
  let torsoX = 365;
  const torsoY = 1230;
  let torsoTilt = 0.24;
  let stretchX = 1.0;
  let stretchY = 1.0;

  let headOffsetX = 68;
  let headOffsetY = -175;
  let headTilt = 0.42;

  let rightHandTarget = { x: 645, y: 1295 };
  let leftHandTarget = { x: 465, y: 1325 };

  let holdingMoka = false;
  let holdingMug = false;
  let hasSatchel = false;
  let thumbsUp = false;
  let jumpOffsetY = 0;

  if (st < 2.2) {
    const breathe = Math.sin((st / 2.2) * Math.PI * 2);
    const droop = smoothstep(0.0, 1.8, st);
    torsoTilt = lerp(0.2, 0.31, droop) + breathe * 0.02;
    headTilt = lerp(0.32, 0.52, droop) + breathe * 0.03;
    headOffsetX = lerp(58, 84, droop);
    headOffsetY = lerp(-182, -162, droop) + breathe * 4;
    stretchX = 1.03;
    stretchY = 0.97;
    const stirAngle = st * Math.PI * 2.2;
    rightHandTarget = { x: 645 + Math.cos(stirAngle) * 14, y: 1280 + Math.sin(stirAngle) * 6 };
    leftHandTarget = { x: 450, y: 1332 };
  } else if (st < 3.5) {
    const u = (st - 2.2) / 1.3;
    const shockPop = easeOutBack(clamp(u * 2.4, 0, 1));
    const bounce = Math.sin(u * Math.PI * 4) * Math.exp(-u * 2.8);
    torsoX = lerp(365, 295, shockPop);
    torsoTilt = lerp(0.31, -0.22, shockPop) - bounce * 0.08;
    stretchX = 1 - bounce * 0.16;
    stretchY = 1 + bounce * 0.22;
    headOffsetX = lerp(84, -36, shockPop);
    headOffsetY = lerp(-162, -218, shockPop) - Math.abs(bounce) * 28;
    headTilt = lerp(0.52, -0.34, shockPop);
    leftHandTarget = { x: 205 - bounce * 20, y: 1090 - shockPop * 75 - bounce * 30 };
    rightHandTarget = { x: 420 + bounce * 25, y: 1065 - shockPop * 85 - bounce * 30 };
  } else if (st < 4.75) {
    const u = (st - 3.5) / 1.25;
    const reach = smoothstep(0.0, 0.3, u);
    torsoX = lerp(295, 370, reach);
    torsoTilt = lerp(-0.22, 0.14, reach);
    stretchX = 1.02;
    stretchY = 0.99;
    headOffsetX = lerp(-36, 46, reach);
    headOffsetY = lerp(-218, -196, reach);
    headTilt = lerp(-0.34, 0.22, reach);
    holdingMoka = true;
    const pourWave = Math.sin(u * Math.PI * 4) * 5;
    leftHandTarget = { x: 545, y: 1125 + pourWave };
    rightHandTarget = { x: 605, y: 1155 + pourWave };
  } else if (st < 5.35) {
    const u = (st - 4.75) / 0.6;
    const gulpArc = Math.sin(u * Math.PI);
    torsoX = 360;
    torsoTilt = lerp(0.14, -0.14, gulpArc);
    stretchX = 1 - gulpArc * 0.06;
    stretchY = 1 + gulpArc * 0.08;
    headOffsetX = lerp(46, -18, gulpArc);
    headOffsetY = lerp(-196, -214, gulpArc);
    headTilt = lerp(0.22, -0.36, gulpArc);
    holdingMug = true;
    rightHandTarget = { x: lerp(645, 435, gulpArc), y: lerp(1310, 1085, gulpArc) };
    leftHandTarget = { x: lerp(545, 415, gulpArc), y: lerp(1125, 1110, gulpArc) };
  } else if (st < 6.25) {
    const u = (st - 5.35) / 0.9;
    const jumpArc = Math.sin(u * Math.PI);
    jumpOffsetY = -jumpArc * 235;
    const airStretch = Math.sin(u * Math.PI);
    stretchX = 1 - airStretch * 0.14;
    stretchY = 1 + airStretch * 0.19;
    torsoX = lerp(360, 325, u);
    torsoTilt = -0.05;
    headOffsetX = -8;
    headOffsetY = -215 - airStretch * 16;
    headTilt = -0.14;
    leftHandTarget = { x: 195, y: 915 + jumpOffsetY };
    rightHandTarget = { x: 455, y: 905 + jumpOffsetY };
  } else {
    const u = (st - 6.25) / 1.75;
    const landImpact = Math.exp(-u * 7.5) * Math.cos(u * Math.PI * 5);
    const loopEase = smoothstep(0.68, 1.0, u);
    hasSatchel = true;
    thumbsUp = u < 0.78;
    torsoX = lerp(325, 365, loopEase);
    torsoTilt = lerp(-0.04, 0.2, loopEase);
    stretchX = 1 + landImpact * 0.14;
    stretchY = 1 - landImpact * 0.12;
    headOffsetX = lerp(-6, 58, loopEase);
    headOffsetY = lerp(-212, -182, loopEase) + landImpact * 14;
    headTilt = lerp(-0.08, 0.32, loopEase);
    leftHandTarget = { x: lerp(240, 445, loopEase), y: lerp(1195, 1320, loopEase) };
    rightHandTarget = { x: lerp(495, 645, loopEase), y: lerp(1095, 1280, loopEase) };
  }

  drawClayArm(ctx, torsoX - 55, torsoY - 85 + jumpOffsetY, leftHandTarget.x, leftHandTarget.y, frameIndex, 101, false, false);

  ctx.save();
  ctx.translate(torsoX, torsoY + jumpOffsetY);
  ctx.rotate(torsoTilt);
  ctx.scale(stretchX, stretchY);

  drawContactShadow(ctx, 0, 40, 145, 160, 0.22);
  drawClayBlob(ctx, { cx: 0, cy: -45, rx: 122, ry: 158, colLight: PAL.TERRA_LIGHT, colMid: PAL.TERRACOTTA, colDark: PAL.TERRA_DARK, frameIndex, objId: 100, segments: 16, wobble: 2.8, pinch: 0.16, fpAlpha: 0.08 });

  const torsoPts = makeClayBlobPoints(0, -45, 122, 158, 16, frameIndex, 100, 2.8, 0.16);
  ctx.save();
  traceOrganicLoop(ctx, torsoPts);
  ctx.clip();
  for (let s = -140; s <= 90; s += 48) {
    ctx.fillStyle = "rgba(239, 229, 213, 0.85)";
    ctx.beginPath();
    ctx.ellipse(0, s, 145, 11, 0.04, 0, Math.PI * 2);
    ctx.fill();
  }
  drawClayBlob(ctx, { cx: 18, cy: -165, rx: 56, ry: 62, colLight: PAL.STEAM_LIGHT, colMid: PAL.CREAM_LIGHT, colDark: PAL.CREAM_MID, frameIndex, objId: 105, wobble: 1.8, fingerprint: false });
  if (hasSatchel) {
    ctx.strokeStyle = PAL.COFFEE_DARK;
    ctx.lineWidth = 28;
    ctx.beginPath();
    ctx.moveTo(-85, -185);
    ctx.quadraticCurveTo(10, -55, 95, 75);
    ctx.stroke();
    ctx.strokeStyle = PAL.GOLD;
    ctx.lineWidth = 22;
    ctx.beginPath();
    ctx.moveTo(-85, -187);
    ctx.quadraticCurveTo(10, -57, 95, 73);
    ctx.stroke();
  }
  ctx.restore();

  if (hasSatchel) {
    drawClayRoundedBox(ctx, { x: 38, y: 12, w: 112, h: 96, r: 26, colLight: PAL.WOOD_LIGHT, colMid: PAL.WOOD_MID, colDark: PAL.COFFEE_DARK, frameIndex, objId: 109, wobble: 2.2 });
    drawClayBlob(ctx, { cx: 94, cy: 56, rx: 16, ry: 16, colLight: PAL.GOLD_LIGHT, colMid: PAL.GOLD, colDark: PAL.GOLD_DARK, frameIndex, objId: 110, segments: 10, wobble: 1.2, fingerprint: false });
  }

  ctx.save();
  ctx.translate(headOffsetX, headOffsetY);
  ctx.rotate(headTilt);
  drawContactShadow(ctx, 0, 62, 56, 20, 0.24);
  drawClayBlob(ctx, { cx: 0, cy: 0, rx: 76, ry: 84, colLight: PAL.PEACH_LIGHT, colMid: PAL.PEACH_MID, colDark: PAL.PEACH_DARK, frameIndex, objId: 102, segments: 18, wobble: 2.2, pinch: 0.05, fpAlpha: 0.075, rimAlpha: 0.42 });
  drawClayBlob(ctx, { cx: -14, cy: -54, rx: 68, ry: 42, colLight: PAL.WOOD_MID, colMid: PAL.COFFEE_RICH, colDark: PAL.COFFEE_DARK, frameIndex, objId: 103, segments: 14, wobble: 2.4, fpAlpha: 0.08 });
  drawClayBlob(ctx, { cx: -8, cy: -92, rx: 24, ry: 16, colLight: PAL.WOOD_MID, colMid: PAL.COFFEE_RICH, colDark: PAL.COFFEE_DARK, frameIndex, objId: 104, segments: 10, wobble: 2.0, fingerprint: false });
  ctx.restore();
  ctx.restore();

  drawClayArm(ctx, torsoX + 42, torsoY - 78 + jumpOffsetY, rightHandTarget.x, rightHandTarget.y, frameIndex, 106, true, thumbsUp);

  return { holdingMoka, holdingMug };
}

function drawMokaPot(ctx: CanvasRenderingContext2D, mx: number, my: number, rot: number, frameIndex: number) {
  ctx.save();
  ctx.translate(mx, my);
  ctx.rotate(rot);
  drawClayRoundedBox(ctx, { x: 42, y: -148, w: 36, h: 88, r: 16, colLight: PAL.WOOD_MID, colMid: PAL.COFFEE_RICH, colDark: PAL.COFFEE_DARK, frameIndex, objId: 215, wobble: 1.5, fingerprint: false });
  drawClayBlob(ctx, { cx: 0, cy: -42, rx: 56, ry: 46, colLight: PAL.TERRA_LIGHT, colMid: PAL.TERRACOTTA, colDark: PAL.TERRA_DARK, frameIndex, objId: 211, segments: 12, wobble: 2.0, pinch: 0.14 });
  drawClayRoundedBox(ctx, { x: -46, y: -94, w: 92, h: 18, r: 9, colLight: PAL.GOLD_LIGHT, colMid: PAL.GOLD, colDark: PAL.GOLD_DARK, frameIndex, objId: 212, wobble: 1.4, fingerprint: false });
  drawClayBlob(ctx, { cx: 0, cy: -142, rx: 50, ry: 52, colLight: PAL.STEAM_LIGHT, colMid: PAL.CREAM_LIGHT, colDark: PAL.CREAM_MID, frameIndex, objId: 213, segments: 12, wobble: 2.0, pinch: -0.12 });
  drawClayBlob(ctx, { cx: -52, cy: -168, rx: 20, ry: 14, colLight: PAL.STEAM_LIGHT, colMid: PAL.CREAM_LIGHT, colDark: PAL.CREAM_MID, frameIndex, objId: 216, segments: 8, wobble: 1.4, fingerprint: false });
  drawClayBlob(ctx, { cx: 0, cy: -192, rx: 46, ry: 14, colLight: PAL.TERRA_LIGHT, colMid: PAL.TERRACOTTA, colDark: PAL.TERRA_DARK, frameIndex, objId: 214, segments: 10, wobble: 1.4, fingerprint: false });
  drawClayBlob(ctx, { cx: 0, cy: -210, rx: 14, ry: 12, colLight: PAL.GOLD_LIGHT, colMid: PAL.GOLD, colDark: PAL.GOLD_DARK, frameIndex, objId: 217, segments: 8, wobble: 1.0, fingerprint: false });
  ctx.restore();
}

function drawCoffeeStream(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, thickness: number, frameIndex: number) {
  const wobble = snoise(301, frameIndex) * 8;
  const cpX = lerp(x0, x1, 0.35) + wobble;
  const cpY = lerp(y0, y1, 0.45);
  ctx.save();
  ctx.lineCap = "round";
  ctx.strokeStyle = PAL.COFFEE_RICH;
  ctx.lineWidth = thickness;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo(cpX, cpY, x1, y1);
  ctx.stroke();

  ctx.strokeStyle = "rgba(255, 243, 214, 0.55)";
  ctx.lineWidth = Math.max(3, thickness * 0.26);
  ctx.beginPath();
  ctx.moveTo(x0 + 3, y0);
  ctx.quadraticCurveTo(cpX + 3, cpY, x1 + 3, y1);
  ctx.stroke();

  drawClayBlob(ctx, { cx: x1 - 14, cy: y1 - 8, rx: 7, ry: 7, colLight: PAL.WOOD_LIGHT, colMid: PAL.COFFEE_RICH, colDark: PAL.COFFEE_DARK, frameIndex, objId: 302, segments: 8, wobble: 1.5, fingerprint: false });
  ctx.restore();
}

function drawTealMug(
  ctx: CanvasRenderingContext2D,
  mx: number,
  my: number,
  rot: number,
  fillLevel: number,
  showSpoon: boolean,
  st: number,
  frameIndex: number
) {
  ctx.save();
  ctx.translate(mx, my);
  ctx.rotate(rot);

  if (showSpoon) {
    const stirX = Math.cos(st * Math.PI * 2.2) * 10;
    ctx.save();
    ctx.translate(stirX, -98);
    ctx.rotate(0.24);
    drawClayRoundedBox(ctx, { x: -6, y: -46, w: 12, h: 72, r: 6, colLight: PAL.GOLD_LIGHT, colMid: PAL.GOLD, colDark: PAL.GOLD_DARK, frameIndex, objId: 225, wobble: 1.0, fingerprint: false });
    ctx.restore();
  }

  ctx.strokeStyle = PAL.TEAL_DARK;
  ctx.lineWidth = 22;
  ctx.beginPath();
  ctx.arc(54, -52, 28, -Math.PI * 0.45, Math.PI * 0.45);
  ctx.stroke();

  ctx.strokeStyle = PAL.TEAL_LIGHT;
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(54, -54, 28, -Math.PI * 0.4, Math.PI * 0.35);
  ctx.stroke();

  drawClayBlob(ctx, { cx: 0, cy: -54, rx: 62, ry: 58, colLight: PAL.TEAL_LIGHT, colMid: PAL.TEAL, colDark: PAL.TEAL_DARK, frameIndex, objId: 220, segments: 14, wobble: 2.0, pinch: -0.06, fpAlpha: 0.08 });
  drawClayBlob(ctx, { cx: 0, cy: -102, rx: 56, ry: 16, colLight: PAL.STEAM_LIGHT, colMid: PAL.CREAM_LIGHT, colDark: PAL.CREAM_SHADE, frameIndex, objId: 221, segments: 12, wobble: 1.4, fingerprint: false });

  if (fillLevel > 0.1) {
    const coffeeRx = lerp(34, 48, fillLevel);
    const coffeeRy = lerp(8, 12, fillLevel);
    drawClayBlob(ctx, { cx: 0, cy: -100 + (1 - fillLevel) * 6, rx: coffeeRx, ry: coffeeRy, colLight: PAL.WOOD_MID, colMid: PAL.COFFEE_RICH, colDark: PAL.COFFEE_DARK, frameIndex, objId: 222, segments: 10, wobble: 1.2, fingerprint: false });
  }
  ctx.restore();
}

function drawTableAndProps(
  ctx: CanvasRenderingContext2D,
  st: number,
  frameIndex: number,
  charState: { holdingMoka: boolean; holdingMug: boolean }
) {
  const tableTopY = 1350;
  ctx.fillStyle = "rgba(38, 30, 26, 0.35)";
  ctx.fillRect(0, tableTopY + 110, W, H - (tableTopY + 110));

  drawClayRoundedBox(ctx, { x: -24, y: tableTopY, w: W + 48, h: H - tableTopY + 30, r: 36, colLight: PAL.WOOD_LIGHT, colMid: PAL.WOOD_MID, colDark: PAL.COFFEE_DARK, frameIndex, objId: 200, wobble: 2.2, fpAlpha: 0.05 });

  ctx.save();
  ctx.strokeStyle = "rgba(59, 34, 18, 0.28)";
  ctx.lineWidth = 5;
  for (let g = 0; g < 6; g++) {
    const gy = tableTopY + 55 + g * 85;
    ctx.beginPath();
    ctx.moveTo(20, gy);
    ctx.bezierCurveTo(320, gy - 14, 720, gy + 16, W - 20, gy - 6);
    ctx.stroke();
  }
  ctx.restore();

  if (st < 6.25) {
    const satchelX = 915;
    const satchelY = tableTopY + 25;
    drawContactShadow(ctx, satchelX, satchelY + 55, 95, 24, 0.3);
    drawClayRoundedBox(ctx, { x: satchelX - 75, y: satchelY - 45, w: 145, h: 105, r: 26, colLight: PAL.WOOD_LIGHT, colMid: PAL.WOOD_MID, colDark: PAL.COFFEE_DARK, frameIndex, objId: 205, wobble: 2.0 });
    drawClayBlob(ctx, { cx: satchelX - 4, cy: satchelY + 8, rx: 18, ry: 16, colLight: PAL.GOLD_LIGHT, colMid: PAL.GOLD, colDark: PAL.GOLD_DARK, frameIndex, objId: 206, segments: 10, wobble: 1.2, fingerprint: false });
  }

  let mokaX = 795;
  let mokaY = tableTopY + 12;
  let mokaRot = 0;

  if (st >= 2.2 && st < 3.5) {
    const rattle = Math.sin((st - 2.2) * Math.PI * 24);
    mokaX += rattle * 7;
    mokaY -= Math.abs(rattle) * 8;
    mokaRot = rattle * 0.08;
  } else if (charState.holdingMoka) {
    const u = (st - 3.5) / 1.25;
    const lift = smoothstep(0.0, 0.25, u) * (1 - smoothstep(0.85, 1.0, u));
    mokaX = lerp(795, 575, lift);
    mokaY = lerp(tableTopY + 12, 1130, lift);
    mokaRot = lerp(0, -0.78, lift);
  }

  drawContactShadow(ctx, 795, tableTopY + 18, 76, 20, 0.3);
  drawClayBlob(ctx, { cx: 795, cy: tableTopY + 14, rx: 66, ry: 16, colLight: PAL.TERRA_LIGHT, colMid: PAL.TERRACOTTA, colDark: PAL.TERRA_DARK, frameIndex, objId: 210, segments: 12, wobble: 1.5, fingerprint: false });
  drawMokaPot(ctx, mokaX, mokaY, mokaRot, frameIndex);

  if (st >= 3.75 && st <= 4.68) {
    const pourU = (st - 3.75) / 0.93;
    const streamThick = Math.sin(pourU * Math.PI) * 18 + 6;
    drawCoffeeStream(ctx, 512, 1138, 650, tableTopY - 38, streamThick, frameIndex);
  }

  let mugX = 650;
  let mugY = tableTopY + 28;
  let mugRot = 0;
  if (charState.holdingMug) {
    const u = (st - 4.75) / 0.6;
    const gulpArc = Math.sin(u * Math.PI);
    mugX = lerp(650, 445, gulpArc);
    mugY = lerp(tableTopY + 28, 1085, gulpArc);
    mugRot = lerp(0, -0.45, gulpArc);
  } else {
    drawContactShadow(ctx, mugX, mugY + 8, 78, 22, 0.32);
  }
  const fillLevel = st < 3.8 ? 0.08 : st < 4.65 ? lerp(0.08, 0.92, (st - 3.8) / 0.85) : st < 5.1 ? 0.92 : 0.62;
  drawTealMug(ctx, mugX, mugY, mugRot, fillLevel, st < 2.2, st, frameIndex);
}

function drawSculptedClayStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  rot: number,
  isGold: boolean,
  frameIndex: number,
  objId: number
) {
  if (radius <= 1) return;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  const pts: Pt[] = [];
  const spikes = 5;
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? radius : radius * 0.48;
    const a = (i / (spikes * 2)) * Math.PI * 2 - Math.PI * 0.5;
    const wob = snoise(objId + i, frameIndex) * 1.6;
    pts.push({ x: Math.cos(a) * (r + wob), y: Math.sin(a) * (r + wob) });
  }
  traceOrganicLoop(ctx, pts);
  const grad = ctx.createRadialGradient(radius * 0.25, -radius * 0.25, 2, 0, 0, radius * 1.2);
  if (isGold) {
    grad.addColorStop(0, PAL.GOLD_LIGHT);
    grad.addColorStop(0.6, PAL.GOLD);
    grad.addColorStop(1, PAL.GOLD_DARK);
  } else {
    grad.addColorStop(0, PAL.TERRA_LIGHT);
    grad.addColorStop(0.6, PAL.TERRACOTTA);
    grad.addColorStop(1, PAL.TERRA_DARK);
  }
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.restore();
}

function drawClaySteamAndParticles(ctx: CanvasRenderingContext2D, st: number, frameIndex: number) {
  const mokaSteamActive = st >= 2.2 && st <= 4.8;
  const mugSteamActive = st >= 4.4 || st < 2.2;

  if (mokaSteamActive) {
    for (let i = 0; i < 6; i++) {
      const cycle = ((st - 2.2) * 1.4 + i * 0.24) % 1.4;
      const u = cycle / 1.4;
      const baseX = st >= 3.5 ? 565 : 755;
      const baseY = st >= 3.5 ? 970 : 1140;
      const sx = baseX + Math.sin(u * Math.PI * 2 + i) * 26 - u * 20;
      const sy = baseY - u * 240;
      const sr = Math.sin(u * Math.PI) * 28 + 6;
      drawClayBlob(ctx, { cx: sx, cy: sy, rx: sr, ry: sr * 0.92, colLight: PAL.STEAM_LIGHT, colMid: "#F2ECE1", colDark: PAL.STEAM_SHADE, frameIndex, objId: 400 + i, segments: 10, wobble: 2.2, fingerprint: false, rimAlpha: 0.45 });
    }
  }

  if (mugSteamActive) {
    for (let i = 0; i < 4; i++) {
      const cycle = (st * 0.85 + i * 0.35) % 1.4;
      const u = cycle / 1.4;
      const sx = 648 + Math.sin(u * Math.PI * 2 + i * 1.7) * 22;
      const sy = 1235 - u * 195;
      const sr = Math.sin(u * Math.PI) * (st >= 4.5 ? 24 : 15) + 4;
      drawClayBlob(ctx, { cx: sx, cy: sy, rx: sr, ry: sr * 0.9, colLight: PAL.STEAM_LIGHT, colMid: "#F2ECE1", colDark: PAL.STEAM_SHADE, frameIndex, objId: 420 + i, segments: 10, wobble: 1.8, fingerprint: false, rimAlpha: 0.4 });
    }
  }

  if (st >= 4.55 && st <= 6.65) {
    const burstT = st - 4.55;
    for (let i = 0; i < 14; i++) {
      const spawn = hash1(i * 17 + 5) * 0.65;
      const localT = burstT - spawn;
      if (localT < 0 || localT > 1.45) continue;
      const u = localT / 1.45;
      const angle = -Math.PI * (0.18 + hash1(i * 29 + 11) * 0.64);
      const speed = 260 + hash1(i * 43 + 3) * 260;
      const originX = 635 + snoise(i, 9) * 40;
      const originY = 1210;
      const px = originX + Math.cos(angle) * speed * u;
      const py = originY + Math.sin(angle) * speed * u + 120 * u * u;
      const sc = Math.sin(u * Math.PI) * (0.75 + hash1(i * 13) * 0.55);
      drawSculptedClayStar(ctx, px, py, 28 * sc, u * 2.4 + i, i % 3 !== 0, frameIndex, 500 + i);
    }
  }

  ctx.save();
  const beamGrad = ctx.createLinearGradient(240, 260, 860, 1480);
  beamGrad.addColorStop(0, "rgba(255, 243, 214, 0.24)");
  beamGrad.addColorStop(0.6, "rgba(242, 176, 78, 0.10)");
  beamGrad.addColorStop(1, "rgba(242, 176, 78, 0)");
  ctx.fillStyle = beamGrad;
  ctx.beginPath();
  ctx.moveTo(150, 260);
  ctx.lineTo(540, 260);
  ctx.lineTo(980, 1520);
  ctx.lineTo(420, 1520);
  ctx.closePath();
  ctx.fill();

  for (let m = 0; m < 18; m++) {
    const phase = (st / DURATION) * Math.PI * 2;
    const baseX = 220 + hash1(m * 37 + 1) * 620;
    const baseY = 320 + hash1(m * 53 + 7) * 1020;
    const mx = baseX + Math.sin(phase + m * 1.3) * 22;
    const my = baseY + Math.cos(phase + m * 0.9) * 18;
    const mr = 3 + hash1(m * 19) * 4.5;
    const alpha = 0.28 + 0.22 * Math.sin(phase * 2 + m);
    ctx.fillStyle = `rgba(255, 248, 224, ${alpha})`;
    ctx.beginPath();
    ctx.arc(mx, my, mr, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function renderClaymationShowcase(
  targetCtx: CanvasRenderingContext2D,
  w: number,
  h: number,
  elapsedSec: number
) {
  const safeT = Number.isFinite(elapsedSec) ? elapsedSec : 0;
  const wrappedT = ((safeT % DURATION) + DURATION) % DURATION;
  const frameIndex = Math.floor(wrappedT * FPS);
  const st = frameIndex / FPS;

  targetCtx.save();
  targetCtx.clearRect(0, 0, w, h);
  const scale = Math.max(w / W, h / H);
  const dx = (w - W * scale) * 0.5;
  const dy = (h - H * scale) * 0.5;
  targetCtx.translate(dx, dy);
  targetCtx.scale(scale, scale);

  drawKitchenBackground(targetCtx, st, frameIndex);
  const charState = drawFacelessCharacter(targetCtx, st, frameIndex);
  drawTableAndProps(targetCtx, st, frameIndex, charState);
  drawClaySteamAndParticles(targetCtx, st, frameIndex);

  const vig = targetCtx.createRadialGradient(W * 0.5, H * 0.5, W * 0.42, W * 0.5, H * 0.5, H * 0.68);
  vig.addColorStop(0, "rgba(38, 30, 26, 0)");
  vig.addColorStop(1, "rgba(38, 30, 26, 0.22)");
  targetCtx.fillStyle = vig;
  targetCtx.fillRect(0, 0, W, H);
  targetCtx.restore();
}

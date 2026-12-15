// Faithful port of Sobekan_Kertas_349e79f6.html
// "Kucing Kertas Mencari Bintang Jatuh di Kamar Malam" — 1080x1920, 10fps stop-motion, 8s loop

const W = 1080;
const H = 1920;
const DURATION = 8;
const FPS = 10;

const PAL = {
  creamWarm: "#F3EBD8",
  creamBright: "#FBF6E9",
  charcoal: "#2B2A2E",
  terracotta: "#E07A3F",
  indigoMid: "#2D4468",
  indigoDeep: "#26365A",
  goldFoil: "#F2B04E",
  paperWhite: "#FFFFFF",
} as const;

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash1(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function hash2(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothstep(e0: number, e1: number, x: number): number {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

function easeOutBack(t: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

let cachedWashiPattern: CanvasPattern | null = null;

function getWashiPattern(ctx: CanvasRenderingContext2D): CanvasPattern | null {
  if (cachedWashiPattern) return cachedWashiPattern;
  if (typeof document === "undefined") return null;

  const washiCanvas = document.createElement("canvas");
  washiCanvas.width = 256;
  washiCanvas.height = 256;
  const wCtx = washiCanvas.getContext("2d");
  if (!wCtx) return null;

  const rng = mulberry32(90210);
  for (let i = 0; i < 420; i++) {
    const x = rng() * 256;
    const y = rng() * 256;
    const r = 4 + rng() * 16;
    wCtx.fillStyle = rng() > 0.5 ? "rgba(255,255,255,0.035)" : "rgba(43,42,46,0.025)";
    wCtx.beginPath();
    wCtx.arc(x, y, r, 0, Math.PI * 2);
    wCtx.fill();
  }

  for (let i = 0; i < 260; i++) {
    const x = rng() * 256;
    const y = rng() * 256;
    const len = 10 + rng() * 34;
    const ang = rng() * Math.PI * 2;
    const bend = (rng() - 0.5) * 14;
    const mx = x + Math.cos(ang) * (len * 0.5) - Math.sin(ang) * bend;
    const my = y + Math.sin(ang) * (len * 0.5) + Math.cos(ang) * bend;
    const ex = x + Math.cos(ang) * len;
    const ey = y + Math.sin(ang) * len;

    wCtx.strokeStyle = rng() > 0.35 ? "rgba(251,246,233,0.16)" : "rgba(43,42,46,0.06)";
    wCtx.lineWidth = 0.6 + rng() * 0.9;
    wCtx.beginPath();
    wCtx.moveTo(x, y);
    wCtx.quadraticCurveTo(mx, my, ex, ey);
    wCtx.stroke();
  }

  cachedWashiPattern = ctx.createPattern(washiCanvas, "repeat");
  return cachedWashiPattern;
}

type Pt = [number, number];

interface Crease {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  width?: number;
  shadow?: string;
  light?: string;
}

interface TornPieceOpts {
  points: Pt[];
  fill: string;
  seed?: number;
  jagAmp?: number;
  stepLen?: number;
  deckleWidth?: number;
  deckleColor?: string;
  shadowBlur?: number;
  shadowOffsetX?: number;
  shadowOffsetY?: number;
  shadowColor?: string;
  creases?: Crease[];
  applyTexture?: boolean;
}

function buildTornPolygon(
  points: Pt[],
  closed: boolean,
  seed: number,
  jagAmp: number,
  stepLen: number
): Pt[] {
  const torn: Pt[] = [];
  const count = closed ? points.length : points.length - 1;
  for (let i = 0; i < count; i++) {
    const p1 = points[i];
    const p2 = points[(i + 1) % points.length];
    const dx = p2[0] - p1[0];
    const dy = p2[1] - p1[1];
    const dist = Math.hypot(dx, dy);
    const steps = Math.max(1, Math.round(dist / stepLen));
    const nx = dist > 0 ? -dy / dist : 0;
    const ny = dist > 0 ? dx / dist : 0;

    for (let s = 0; s < steps; s++) {
      const u = s / steps;
      const bx = p1[0] + dx * u;
      const by = p1[1] + dy * u;
      const cornerTaper = Math.sin(u * Math.PI);
      const h1 = hash2(seed + i * 31.7, s * 17.3) - 0.5;
      const h2 = hash2(seed + i * 59.1, s * 23.9) - 0.5;
      const offset = (h1 * 0.7 + h2 * 0.3) * jagAmp * (0.35 + 0.65 * cornerTaper);
      torn.push([bx + nx * offset, by + ny * offset]);
    }
  }
  if (!closed) {
    torn.push([points[points.length - 1][0], points[points.length - 1][1]]);
  }
  return torn;
}

function tracePath(ctx: CanvasRenderingContext2D, pts: Pt[], closed: boolean) {
  if (!pts.length) return;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(pts[i][0], pts[i][1]);
  }
  if (closed) ctx.closePath();
}

function drawTornPiece(
  ctx: CanvasRenderingContext2D,
  washiPattern: CanvasPattern | null,
  opts: TornPieceOpts
) {
  const {
    points,
    fill,
    seed = 1,
    jagAmp = 4.5,
    stepLen = 14,
    deckleWidth = 4.2,
    deckleColor = PAL.creamBright,
    shadowBlur = 12,
    shadowOffsetX = 4,
    shadowOffsetY = 8,
    shadowColor = "rgba(28, 25, 32, 0.28)",
    creases = [],
    applyTexture = true,
  } = opts;

  const torn = buildTornPolygon(points, true, seed, jagAmp, stepLen);

  ctx.save();
  if (shadowBlur > 0 || shadowOffsetX !== 0 || shadowOffsetY !== 0) {
    ctx.save();
    ctx.shadowColor = shadowColor;
    ctx.shadowBlur = shadowBlur;
    ctx.shadowOffsetX = shadowOffsetX;
    ctx.shadowOffsetY = shadowOffsetY;
    tracePath(ctx, torn, true);
    ctx.fillStyle = deckleWidth > 0 ? deckleColor : fill;
    ctx.fill();
    ctx.restore();
  }

  if (deckleWidth > 0) {
    tracePath(ctx, torn, true);
    ctx.lineJoin = "round";
    ctx.lineWidth = deckleWidth;
    ctx.strokeStyle = deckleColor;
    ctx.stroke();
  }

  tracePath(ctx, torn, true);
  ctx.fillStyle = fill;
  ctx.fill();

  ctx.clip();

  if (applyTexture && washiPattern) {
    ctx.fillStyle = washiPattern;
    ctx.fillRect(-200, -200, W + 400, H + 400);
  }

  for (let c = 0; c < creases.length; c++) {
    const cr = creases[c];
    ctx.strokeStyle = cr.shadow || "rgba(38, 54, 90, 0.22)";
    ctx.lineWidth = cr.width || 4;
    ctx.beginPath();
    ctx.moveTo(cr.x1 + 2, cr.y1 + 2);
    ctx.lineTo(cr.x2 + 2, cr.y2 + 2);
    ctx.stroke();

    ctx.strokeStyle = cr.light || "rgba(251, 246, 233, 0.42)";
    ctx.lineWidth = (cr.width || 4) * 0.65;
    ctx.beginPath();
    ctx.moveTo(cr.x1 - 1.5, cr.y1 - 1.5);
    ctx.lineTo(cr.x2 - 1.5, cr.y2 - 1.5);
    ctx.stroke();
  }

  ctx.restore();
}

function makeEllipsePoints(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  segments: number,
  seed: number
): Pt[] {
  const pts: Pt[] = [];
  for (let i = 0; i < segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    const rJitter = 0.94 + hash2(seed, i * 11.3) * 0.12;
    pts.push([cx + Math.cos(a) * rx * rJitter, cy + Math.sin(a) * ry * rJitter]);
  }
  return pts;
}

function makeStarPoints(
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  rot: number,
  seed: number
): Pt[] {
  const pts: Pt[] = [];
  for (let i = 0; i < 10; i++) {
    const a = rot + (i * Math.PI) / 5 - Math.PI / 2;
    const baseR = i % 2 === 0 ? outerR : innerR;
    const r = baseR * (0.9 + hash2(seed, i * 19.7) * 0.2);
    pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  return pts;
}

function drawNightWindowWorld(
  ctx: CanvasRenderingContext2D,
  washiPattern: CanvasPattern | null,
  winX: number,
  winY: number,
  winW: number,
  winH: number,
  st: number
) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(winX, winY, winW, winH);
  ctx.clip();

  ctx.fillStyle = PAL.indigoDeep;
  ctx.fillRect(winX, winY, winW, winH);

  drawTornPiece(ctx, washiPattern, {
    points: [
      [winX - 20, winY - 20],
      [winX + winW + 20, winY - 20],
      [winX + winW + 20, winY + 340],
      [winX - 20, winY + 380],
    ],
    fill: PAL.indigoMid,
    seed: 101,
    jagAmp: 6,
    stepLen: 18,
    deckleWidth: 3.5,
    shadowBlur: 10,
    creases: [{ x1: winX + 80, y1: winY + 120, x2: winX + 420, y2: winY + 190, width: 3 }],
  });

  if (washiPattern) {
    ctx.fillStyle = washiPattern;
    ctx.fillRect(winX, winY, winW, winH);
  }

  const moonX = winX + 145;
  const moonY = winY + 150 + Math.sin((st / DURATION) * Math.PI * 2) * 5;
  drawTornPiece(ctx, washiPattern, {
    points: [
      [moonX - 18, moonY - 54],
      [moonX + 26, moonY - 42],
      [moonX + 46, moonY - 4],
      [moonX + 34, moonY + 42],
      [moonX - 12, moonY + 56],
      [moonX + 10, moonY + 24],
      [moonX + 12, moonY - 18],
    ],
    fill: PAL.goldFoil,
    seed: 202,
    jagAmp: 3.5,
    stepLen: 10,
    deckleWidth: 3.8,
    shadowBlur: 14,
    creases: [{ x1: moonX + 12, y1: moonY - 18, x2: moonX + 44, y2: moonY - 2, width: 3 }],
  });

  const bgStars = [
    { x: winX + 290, y: winY + 115, r: 16, ph: 0.2 },
    { x: winX + 485, y: winY + 95, r: 21, ph: 1.4 },
    { x: winX + 575, y: winY + 215, r: 15, ph: 2.7 },
    { x: winX + 375, y: winY + 240, r: 18, ph: 3.9 },
    { x: winX + 230, y: winY + 285, r: 13, ph: 5.1 },
    { x: winX + 530, y: winY + 340, r: 17, ph: 0.9 },
    { x: winX + 115, y: winY + 325, r: 14, ph: 4.2 },
  ];

  for (let i = 0; i < bgStars.length; i++) {
    const s = bgStars[i];
    const pulse = 0.82 + 0.24 * Math.sin((st / DURATION) * Math.PI * 4 + s.ph);
    const rot = Math.sin((st / DURATION) * Math.PI * 2 + s.ph) * 0.14;
    drawTornPiece(ctx, washiPattern, {
      points: makeStarPoints(s.x, s.y, s.r * pulse, s.r * 0.44 * pulse, rot, 300 + i * 13),
      fill: i % 2 === 0 ? PAL.goldFoil : PAL.creamBright,
      seed: 300 + i * 13,
      jagAmp: 2.2,
      stepLen: 8,
      deckleWidth: 2.5,
      shadowBlur: 8,
    });
  }

  const cloudDrift = Math.sin((st / DURATION) * Math.PI * 2) * 14;
  drawTornPiece(ctx, washiPattern, {
    points: [
      [winX + 390 + cloudDrift, winY + 295],
      [winX + 435 + cloudDrift, winY + 262],
      [winX + 495 + cloudDrift, winY + 258],
      [winX + 545 + cloudDrift, winY + 275],
      [winX + 595 + cloudDrift, winY + 272],
      [winX + 635 + cloudDrift, winY + 302],
      [winX + 615 + cloudDrift, winY + 326],
      [winX + 405 + cloudDrift, winY + 324],
    ],
    fill: PAL.creamWarm,
    seed: 401,
    jagAmp: 3.8,
    stepLen: 12,
    deckleWidth: 3.5,
    shadowBlur: 10,
    creases: [
      { x1: winX + 495 + cloudDrift, y1: winY + 258, x2: winX + 485 + cloudDrift, y2: winY + 325, width: 3 },
      { x1: winX + 545 + cloudDrift, y1: winY + 275, x2: winX + 560 + cloudDrift, y2: winY + 325, width: 2.5 },
    ],
  });

  drawTornPiece(ctx, washiPattern, {
    points: [
      [winX + 55 - cloudDrift * 0.8, winY + 425],
      [winX + 105 - cloudDrift * 0.8, winY + 395],
      [winX + 170 - cloudDrift * 0.8, winY + 402],
      [winX + 215 - cloudDrift * 0.8, winY + 428],
      [winX + 195 - cloudDrift * 0.8, winY + 448],
      [winX + 65 - cloudDrift * 0.8, winY + 446],
    ],
    fill: PAL.creamBright,
    seed: 402,
    jagAmp: 3.4,
    stepLen: 12,
    deckleWidth: 3.2,
    shadowBlur: 9,
    creases: [{ x1: winX + 115 - cloudDrift * 0.8, y1: winY + 397, x2: winX + 125 - cloudDrift * 0.8, y2: winY + 447, width: 2.8 }],
  });

  drawTornPiece(ctx, washiPattern, {
    points: [
      [winX - 20, winY + winH + 20],
      [winX - 20, winY + 620],
      [winX + 185, winY + 515],
      [winX + 410, winY + 605],
      [winX + 585, winY + 530],
      [winX + winW + 20, winY + 585],
      [winX + winW + 20, winY + winH + 20],
    ],
    fill: PAL.indigoMid,
    seed: 501,
    jagAmp: 5.5,
    stepLen: 16,
    deckleWidth: 4,
    shadowBlur: 14,
    creases: [
      { x1: winX + 185, y1: winY + 515, x2: winX + 150, y2: winY + 760, width: 4.5 },
      { x1: winX + 585, y1: winY + 530, x2: winX + 550, y2: winY + 760, width: 4.5 },
    ],
  });

  const h1x = winX + 130;
  const h1y = winY + 575;
  drawTornPiece(ctx, washiPattern, {
    points: [
      [h1x, h1y],
      [h1x + 56, h1y - 6],
      [h1x + 58, h1y + 48],
      [h1x - 2, h1y + 50],
    ],
    fill: PAL.creamWarm,
    seed: 511,
    jagAmp: 2.2,
    stepLen: 10,
    deckleWidth: 2.8,
    creases: [{ x1: h1x + 28, y1: h1y - 3, x2: h1x + 28, y2: h1y + 49, width: 2.5 }],
  });
  drawTornPiece(ctx, washiPattern, {
    points: [
      [h1x - 10, h1y + 3],
      [h1x + 28, h1y - 34],
      [h1x + 68, h1y - 2],
    ],
    fill: PAL.terracotta,
    seed: 512,
    jagAmp: 2.4,
    stepLen: 9,
    deckleWidth: 2.8,
    creases: [{ x1: h1x + 28, y1: h1y - 34, x2: h1x + 28, y2: h1y + 1, width: 2.5 }],
  });
  drawTornPiece(ctx, washiPattern, {
    points: [
      [h1x + 12, h1y + 14],
      [h1x + 24, h1y + 14],
      [h1x + 24, h1y + 28],
      [h1x + 12, h1y + 28],
    ],
    fill: PAL.goldFoil,
    seed: 513,
    jagAmp: 1.2,
    stepLen: 6,
    deckleWidth: 1.5,
    shadowBlur: 2,
  });

  drawTornPiece(ctx, washiPattern, {
    points: [
      [winX - 20, winY + winH + 20],
      [winX - 20, winY + 710],
      [winX + 140, winY + 660],
      [winX + 350, winY + 585],
      [winX + 540, winY + 675],
      [winX + winW + 20, winY + 645],
      [winX + winW + 20, winY + winH + 20],
    ],
    fill: PAL.charcoal,
    seed: 502,
    jagAmp: 5.5,
    stepLen: 15,
    deckleWidth: 4.2,
    shadowBlur: 16,
    creases: [
      {
        x1: winX + 350,
        y1: winY + 585,
        x2: winX + 315,
        y2: winY + 860,
        width: 5,
        light: "rgba(251, 246, 233, 0.28)",
        shadow: "rgba(15, 14, 18, 0.5)",
      },
    ],
  });

  const h2x = winX + 430;
  const h2y = winY + 635;
  drawTornPiece(ctx, washiPattern, {
    points: [
      [h2x, h2y],
      [h2x + 68, h2y + 4],
      [h2x + 65, h2y + 62],
      [h2x - 3, h2y + 58],
    ],
    fill: PAL.creamBright,
    seed: 521,
    jagAmp: 2.4,
    stepLen: 10,
    deckleWidth: 3,
    creases: [{ x1: h2x + 34, y1: h2y + 2, x2: h2x + 32, y2: h2y + 60, width: 2.5 }],
  });
  drawTornPiece(ctx, washiPattern, {
    points: [
      [h2x - 12, h2y + 2],
      [h2x + 34, h2y - 38],
      [h2x + 78, h2y + 6],
    ],
    fill: PAL.terracotta,
    seed: 522,
    jagAmp: 2.5,
    stepLen: 9,
    deckleWidth: 3,
    creases: [{ x1: h2x + 34, y1: h2y - 38, x2: h2x + 34, y2: h2y + 4, width: 2.5 }],
  });
  drawTornPiece(ctx, washiPattern, {
    points: [
      [h2x + 42, h2y + 18],
      [h2x + 56, h2y + 19],
      [h2x + 55, h2y + 35],
      [h2x + 41, h2y + 34],
    ],
    fill: PAL.goldFoil,
    seed: 523,
    jagAmp: 1.2,
    stepLen: 6,
    deckleWidth: 1.5,
    shadowBlur: 2,
  });

  ctx.restore();
}

function drawShootingStar(
  ctx: CanvasRenderingContext2D,
  washiPattern: CanvasPattern | null,
  x: number,
  y: number,
  angle: number,
  scale: number,
  ribbonLen: number,
  seedOffset: number
) {
  if (scale <= 0.01) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);

  const tailPts: Pt[] = [
    [0, -14],
    [-ribbonLen * 0.35, -22],
    [-ribbonLen * 0.72, -10],
    [-ribbonLen, -18],
    [-ribbonLen * 0.88, 0],
    [-ribbonLen * 0.96, 15],
    [-ribbonLen * 0.6, 8],
    [-ribbonLen * 0.28, 20],
    [0, 14],
  ];

  drawTornPiece(ctx, washiPattern, {
    points: tailPts,
    fill: PAL.goldFoil,
    seed: 700 + seedOffset,
    jagAmp: 4.5,
    stepLen: 14,
    deckleWidth: 3.8,
    shadowBlur: 12,
    creases: [{ x1: -8, y1: 0, x2: -ribbonLen * 0.88, y2: 0, width: 3.5 }],
  });

  drawTornPiece(ctx, washiPattern, {
    points: [
      [-6, -6],
      [-ribbonLen * 0.55, -8],
      [-ribbonLen * 0.78, 0],
      [-ribbonLen * 0.5, 7],
      [-6, 6],
    ],
    fill: PAL.creamBright,
    seed: 710 + seedOffset,
    jagAmp: 2.5,
    stepLen: 12,
    deckleWidth: 2,
    shadowBlur: 4,
  });

  drawTornPiece(ctx, washiPattern, {
    points: makeStarPoints(0, 0, 36, 16, 0.2, 720 + seedOffset),
    fill: PAL.goldFoil,
    seed: 720 + seedOffset,
    jagAmp: 3.2,
    stepLen: 9,
    deckleWidth: 4.2,
    shadowBlur: 14,
    creases: [
      { x1: -28, y1: -10, x2: 28, y2: 10, width: 3 },
      { x1: -10, y1: 28, x2: 10, y2: -28, width: 3 },
    ],
  });

  ctx.restore();
}

interface CatState {
  x: number;
  y: number;
  scaleX: number;
  scaleY: number;
  bodyTilt: number;
  headTilt: number;
  earPerk: number;
  tailAngle: number;
  tailCurl: number;
  backArch: number;
  armMode: "seated" | "startled" | "reaching" | "hugging";
  armReach: number;
  heldStarScale: number;
  frameIdx: number;
}

function drawPaperCat(
  ctx: CanvasRenderingContext2D,
  washiPattern: CanvasPattern | null,
  state: CatState
) {
  const {
    x,
    y,
    scaleX = 1,
    scaleY = 1,
    bodyTilt = 0,
    headTilt = 0,
    earPerk = 0,
    tailAngle = 0,
    tailCurl = 0,
    backArch = 0,
    armMode = "seated",
    armReach = 0,
    heldStarScale = 0,
    frameIdx = 0,
  } = state;

  const jitterX = (hash1(frameIdx * 13.1) - 0.5) * 2.2;
  const jitterY = (hash1(frameIdx * 29.7) - 0.5) * 2.2;

  ctx.save();
  ctx.translate(x + jitterX, y + jitterY);
  ctx.scale(scaleX, scaleY);

  ctx.save();
  ctx.translate(-48, -32);
  ctx.rotate(tailAngle);
  const tc = tailCurl * 26;
  drawTornPiece(ctx, washiPattern, {
    points: [
      [0, -14],
      [-55, -28 - tc * 0.3],
      [-115, -62 - tc * 0.7],
      [-155, -118 - tc],
      [-132, -138 - tc],
      [-92, -88 - tc * 0.6],
      [-38, -46 - tc * 0.2],
      [6, -2],
    ],
    fill: PAL.terracotta,
    seed: 801,
    jagAmp: 3.8,
    stepLen: 12,
    deckleWidth: 4.2,
    shadowBlur: 12,
    creases: [{ x1: -2, y1: -8, x2: -142, y2: -126 - tc, width: 3.5 }],
  });
  drawTornPiece(ctx, washiPattern, {
    points: [
      [-115, -62 - tc * 0.7],
      [-155, -118 - tc],
      [-132, -138 - tc],
      [-95, -90 - tc * 0.6],
    ],
    fill: PAL.creamBright,
    seed: 802,
    jagAmp: 2.8,
    stepLen: 10,
    deckleWidth: 3,
    shadowBlur: 4,
  });
  ctx.restore();

  ctx.save();
  ctx.rotate(bodyTilt);

  const archOffset = backArch * 18;
  drawTornPiece(ctx, washiPattern, {
    points: [
      [-56, 0],
      [-64 - archOffset, -68],
      [-42 - archOffset * 0.5, -148],
      [40, -148],
      [58, -68],
      [54, 0],
    ],
    fill: PAL.terracotta,
    seed: 810,
    jagAmp: 4.2,
    stepLen: 13,
    deckleWidth: 4.5,
    shadowBlur: 16,
    creases: [
      { x1: 0, y1: -146, x2: -4, y2: -2, width: 4.5 },
      { x1: -58, y1: -72, x2: 52, y2: -72, width: 3 },
    ],
  });

  drawTornPiece(ctx, washiPattern, {
    points: [
      [-22, -138],
      [24, -138],
      [32, -62],
      [0, -44],
      [-28, -64],
    ],
    fill: PAL.creamBright,
    seed: 811,
    jagAmp: 3,
    stepLen: 11,
    deckleWidth: 3.2,
    shadowBlur: 6,
    creases: [{ x1: 1, y1: -136, x2: 0, y2: -46, width: 3 }],
  });

  drawTornPiece(ctx, washiPattern, {
    points: [
      [-48, -14],
      [-14, -18],
      [-10, 6],
      [-52, 6],
    ],
    fill: PAL.creamBright,
    seed: 812,
    jagAmp: 2.4,
    stepLen: 9,
    deckleWidth: 3.2,
  });
  drawTornPiece(ctx, washiPattern, {
    points: [
      [14, -18],
      [48, -14],
      [52, 6],
      [10, 6],
    ],
    fill: PAL.creamBright,
    seed: 813,
    jagAmp: 2.4,
    stepLen: 9,
    deckleWidth: 3.2,
  });

  ctx.save();
  ctx.translate(4, -162);
  ctx.rotate(headTilt);

  const earSpread = earPerk * 0.18;
  ctx.save();
  ctx.translate(-38, -36);
  ctx.rotate(-0.18 - earSpread);
  drawTornPiece(ctx, washiPattern, {
    points: [
      [-24, 16],
      [-12, -52],
      [26, 8],
    ],
    fill: PAL.terracotta,
    seed: 820,
    jagAmp: 3,
    stepLen: 10,
    deckleWidth: 4,
    creases: [{ x1: -12, y1: -50, x2: 0, y2: 12, width: 3 }],
  });
  drawTornPiece(ctx, washiPattern, {
    points: [
      [-13, 8],
      [-8, -32],
      [12, 4],
    ],
    fill: PAL.creamBright,
    seed: 821,
    jagAmp: 2,
    stepLen: 8,
    deckleWidth: 2,
    shadowBlur: 2,
  });
  ctx.restore();

  ctx.save();
  ctx.translate(38, -36);
  ctx.rotate(0.18 + earSpread);
  drawTornPiece(ctx, washiPattern, {
    points: [
      [-26, 8],
      [12, -52],
      [24, 16],
    ],
    fill: PAL.terracotta,
    seed: 822,
    jagAmp: 3,
    stepLen: 10,
    deckleWidth: 4,
    creases: [{ x1: 12, y1: -50, x2: 0, y2: 12, width: 3 }],
  });
  drawTornPiece(ctx, washiPattern, {
    points: [
      [-12, 4],
      [8, -32],
      [13, 8],
    ],
    fill: PAL.creamBright,
    seed: 823,
    jagAmp: 2,
    stepLen: 8,
    deckleWidth: 2,
    shadowBlur: 2,
  });
  ctx.restore();

  drawTornPiece(ctx, washiPattern, {
    points: [
      [-58, -34],
      [0, -48],
      [58, -34],
      [68, 8],
      [36, 42],
      [-36, 42],
      [-68, 8],
    ],
    fill: PAL.terracotta,
    seed: 825,
    jagAmp: 3.8,
    stepLen: 12,
    deckleWidth: 4.5,
    shadowBlur: 14,
    creases: [
      { x1: 0, y1: -46, x2: 0, y2: 40, width: 4 },
      { x1: -64, y1: 6, x2: 64, y2: 6, width: 3 },
    ],
  });

  drawTornPiece(ctx, washiPattern, {
    points: [
      [-62, 6],
      [-32, 16],
      [-34, 39],
    ],
    fill: PAL.creamWarm,
    seed: 826,
    jagAmp: 2,
    stepLen: 8,
    deckleWidth: 2,
    shadowBlur: 2,
  });
  drawTornPiece(ctx, washiPattern, {
    points: [
      [62, 6],
      [32, 16],
      [34, 39],
    ],
    fill: PAL.creamWarm,
    seed: 827,
    jagAmp: 2,
    stepLen: 8,
    deckleWidth: 2,
    shadowBlur: 2,
  });

  ctx.restore();

  if (armMode === "seated") {
    drawTornPiece(ctx, washiPattern, {
      points: [
        [-28, -96],
        [-10, -96],
        [-8, -16],
        [-32, -16],
      ],
      fill: PAL.terracotta,
      seed: 830,
      jagAmp: 2.6,
      stepLen: 10,
      deckleWidth: 3.5,
      creases: [{ x1: -19, y1: -94, x2: -19, y2: -18, width: 2.5 }],
    });
    drawTornPiece(ctx, washiPattern, {
      points: [
        [10, -96],
        [28, -96],
        [32, -16],
        [8, -16],
      ],
      fill: PAL.terracotta,
      seed: 831,
      jagAmp: 2.6,
      stepLen: 10,
      deckleWidth: 3.5,
      creases: [{ x1: 19, y1: -94, x2: 19, y2: -18, width: 2.5 }],
    });
  } else if (armMode === "startled") {
    drawTornPiece(ctx, washiPattern, {
      points: [
        [-44, -106],
        [-96, -158],
        [-82, -174],
        [-32, -120],
      ],
      fill: PAL.terracotta,
      seed: 832,
      jagAmp: 3,
      stepLen: 10,
      deckleWidth: 3.8,
    });
    drawTornPiece(ctx, washiPattern, {
      points: [
        [44, -106],
        [96, -158],
        [82, -174],
        [32, -120],
      ],
      fill: PAL.terracotta,
      seed: 833,
      jagAmp: 3,
      stepLen: 10,
      deckleWidth: 3.8,
    });
  } else if (armMode === "reaching") {
    const reachAng = -0.65 + armReach * 0.25;
    ctx.save();
    ctx.translate(22, -112);
    ctx.rotate(reachAng);

    drawTornPiece(ctx, washiPattern, {
      points: [
        [-12, -6],
        [185, -5],
        [185, 5],
        [-12, 6],
      ],
      fill: PAL.charcoal,
      seed: 840,
      jagAmp: 2.2,
      stepLen: 12,
      deckleWidth: 3,
      creases: [{ x1: 0, y1: 0, x2: 180, y2: 0, width: 2 }],
    });

    drawTornPiece(ctx, washiPattern, {
      points: [
        [182, -8],
        [220, -48],
        [275, -42],
        [298, 2],
        [272, 46],
        [216, 48],
        [182, 8],
      ],
      fill: "rgba(251, 246, 233, 0.78)",
      seed: 841,
      jagAmp: 3.6,
      stepLen: 11,
      deckleWidth: 4.5,
      deckleColor: PAL.creamBright,
      creases: [
        { x1: 185, y1: 0, x2: 294, y2: 2, width: 2.5 },
        { x1: 235, y1: -44, x2: 242, y2: 45, width: 2.5 },
      ],
    });

    drawTornPiece(ctx, washiPattern, {
      points: [
        [180, -10],
        [205, -46],
        [216, -42],
        [192, 0],
        [216, 42],
        [205, 46],
        [180, 10],
      ],
      fill: PAL.terracotta,
      seed: 842,
      jagAmp: 2.5,
      stepLen: 9,
      deckleWidth: 2.8,
    });

    drawTornPiece(ctx, washiPattern, {
      points: [
        [-18, -14],
        [14, -14],
        [14, 14],
        [-18, 14],
      ],
      fill: PAL.terracotta,
      seed: 843,
      jagAmp: 2.5,
      stepLen: 8,
      deckleWidth: 3.4,
    });
    drawTornPiece(ctx, washiPattern, {
      points: [
        [28, -13],
        [56, -13],
        [56, 13],
        [28, 13],
      ],
      fill: PAL.creamBright,
      seed: 844,
      jagAmp: 2.4,
      stepLen: 8,
      deckleWidth: 3,
    });

    ctx.restore();
  } else if (armMode === "hugging") {
    const pulse = 1 + Math.sin((frameIdx / FPS) * Math.PI * 3) * 0.06;
    if (heldStarScale > 0.01) {
      drawTornPiece(ctx, washiPattern, {
        points: makeStarPoints(
          0,
          -84,
          38 * heldStarScale * pulse,
          18 * heldStarScale * pulse,
          0.15,
          850
        ),
        fill: PAL.goldFoil,
        seed: 850,
        jagAmp: 3.2,
        stepLen: 9,
        deckleWidth: 4.2,
        shadowBlur: 14,
        creases: [
          { x1: -26, y1: -84, x2: 26, y2: -84, width: 3 },
          { x1: 0, y1: -110, x2: 0, y2: -58, width: 3 },
        ],
      });
    }

    drawTornPiece(ctx, washiPattern, {
      points: [
        [-54, -104],
        [-14, -92],
        [-16, -68],
        [-56, -78],
      ],
      fill: PAL.terracotta,
      seed: 851,
      jagAmp: 2.8,
      stepLen: 9,
      deckleWidth: 3.6,
    });
    drawTornPiece(ctx, washiPattern, {
      points: [
        [54, -104],
        [14, -92],
        [16, -68],
        [56, -78],
      ],
      fill: PAL.terracotta,
      seed: 852,
      jagAmp: 2.8,
      stepLen: 9,
      deckleWidth: 3.6,
    });
  }

  ctx.restore();
  ctx.restore();
}

function drawWindowCasements(
  ctx: CanvasRenderingContext2D,
  washiPattern: CanvasPattern | null,
  winX: number,
  winY: number,
  winW: number,
  winH: number,
  openAmt: number
) {
  const halfW = winW * 0.5;
  const leafW = Math.max(36, halfW * Math.cos(openAmt * 1.18));
  const swingLift = openAmt * 38;

  drawTornPiece(ctx, washiPattern, {
    points: [
      [winX, winY],
      [winX + leafW, winY - swingLift],
      [winX + leafW, winY + winH + swingLift],
      [winX, winY + winH],
    ],
    fill: "rgba(251, 246, 233, 0.22)",
    seed: 610,
    jagAmp: 3,
    stepLen: 14,
    deckleWidth: 4,
    shadowBlur: 14,
  });

  const fThick = 20 * Math.max(0.45, Math.cos(openAmt * 0.9));
  drawTornPiece(ctx, washiPattern, {
    points: [
      [winX, winY],
      [winX + leafW, winY - swingLift],
      [winX + leafW, winY - swingLift + 22],
      [winX, winY + 22],
    ],
    fill: PAL.creamBright,
    seed: 611,
    jagAmp: 2.5,
    stepLen: 12,
    deckleWidth: 3,
  });
  drawTornPiece(ctx, washiPattern, {
    points: [
      [winX, winY + winH - 22],
      [winX + leafW, winY + winH + swingLift - 22],
      [winX + leafW, winY + winH + swingLift],
      [winX, winY + winH],
    ],
    fill: PAL.creamBright,
    seed: 612,
    jagAmp: 2.5,
    stepLen: 12,
    deckleWidth: 3,
  });
  drawTornPiece(ctx, washiPattern, {
    points: [
      [winX + leafW - fThick, winY - swingLift],
      [winX + leafW, winY - swingLift],
      [winX + leafW, winY + winH + swingLift],
      [winX + leafW - fThick, winY + winH + swingLift],
    ],
    fill: PAL.creamBright,
    seed: 613,
    jagAmp: 2.5,
    stepLen: 12,
    deckleWidth: 3,
  });
  drawTornPiece(ctx, washiPattern, {
    points: [
      [winX, winY + winH * 0.48],
      [winX + leafW, winY + winH * 0.48],
      [winX + leafW, winY + winH * 0.48 + 16],
      [winX, winY + winH * 0.48 + 16],
    ],
    fill: PAL.creamBright,
    seed: 614,
    jagAmp: 2.2,
    stepLen: 12,
    deckleWidth: 2.5,
  });

  const rxRight = winX + winW;
  const rxInner = rxRight - leafW;
  drawTornPiece(ctx, washiPattern, {
    points: [
      [rxInner, winY - swingLift],
      [rxRight, winY],
      [rxRight, winY + winH],
      [rxInner, winY + winH + swingLift],
    ],
    fill: "rgba(251, 246, 233, 0.22)",
    seed: 620,
    jagAmp: 3,
    stepLen: 14,
    deckleWidth: 4,
    shadowBlur: 14,
  });
  drawTornPiece(ctx, washiPattern, {
    points: [
      [rxInner, winY - swingLift],
      [rxRight, winY],
      [rxRight, winY + 22],
      [rxInner, winY - swingLift + 22],
    ],
    fill: PAL.creamBright,
    seed: 621,
    jagAmp: 2.5,
    stepLen: 12,
    deckleWidth: 3,
  });
  drawTornPiece(ctx, washiPattern, {
    points: [
      [rxInner, winY + winH + swingLift - 22],
      [rxRight, winY + winH - 22],
      [rxRight, winY + winH],
      [rxInner, winY + winH + swingLift],
    ],
    fill: PAL.creamBright,
    seed: 622,
    jagAmp: 2.5,
    stepLen: 12,
    deckleWidth: 3,
  });
  drawTornPiece(ctx, washiPattern, {
    points: [
      [rxInner, winY - swingLift],
      [rxInner + fThick, winY - swingLift],
      [rxInner + fThick, winY + winH + swingLift],
      [rxInner, winY + winH + swingLift],
    ],
    fill: PAL.creamBright,
    seed: 623,
    jagAmp: 2.5,
    stepLen: 12,
    deckleWidth: 3,
  });
  drawTornPiece(ctx, washiPattern, {
    points: [
      [rxInner, winY + winH * 0.48],
      [rxRight, winY + winH * 0.48],
      [rxRight, winY + winH * 0.48 + 16],
      [rxInner, winY + winH * 0.48 + 16],
    ],
    fill: PAL.creamBright,
    seed: 624,
    jagAmp: 2.2,
    stepLen: 12,
    deckleWidth: 2.5,
  });
}

function drawPaperConfetti(
  ctx: CanvasRenderingContext2D,
  washiPattern: CanvasPattern | null,
  st: number
) {
  const burstStart = 4.65;
  if (st < burstStart) return;

  const elapsed = st - burstStart;
  const originX = 635;
  const originY = 675;
  const colors = [PAL.terracotta, PAL.goldFoil, PAL.creamBright, PAL.indigoMid];

  const loopFade = 1 - smoothstep(7.2, 8.0, st);
  if (loopFade <= 0.02) return;

  ctx.save();
  ctx.globalAlpha = loopFade;

  const count = 44;
  for (let i = 0; i < count; i++) {
    const r1 = hash1(i * 17.3 + 5.1);
    const r2 = hash1(i * 31.9 + 9.7);
    const r3 = hash1(i * 47.1 + 2.3);
    const r4 = hash1(i * 61.7 + 8.9);

    const burstAng = -Math.PI * 0.92 + r1 * Math.PI * 1.15;
    const burstSpeed = 240 + r2 * 460;
    const drag = 1 - Math.exp(-elapsed * 2.1);

    const vx = Math.cos(burstAng) * burstSpeed * 0.48 * drag;
    const vy = Math.sin(burstAng) * burstSpeed * 0.42 * drag;
    const driftFall = elapsed * elapsed * (48 + r3 * 42);
    const sway = Math.sin(elapsed * (3.2 + r4 * 2.5) + i) * (24 + r1 * 28);

    const px = originX + vx + sway;
    const py = originY + vy + driftFall;

    if (py > H + 60) continue;

    const rot = r4 * Math.PI * 2 + elapsed * (2.5 + r2 * 4) * (i % 2 === 0 ? 1 : -1);
    const flipScale = Math.cos(elapsed * (4 + r3 * 4) + i * 1.7);
    const col = colors[i % colors.length];
    const size = 14 + r3 * 12;

    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(rot);
    ctx.scale(1, Math.max(0.28, Math.abs(flipScale)));

    if (i % 3 === 0) {
      drawTornPiece(ctx, washiPattern, {
        points: makeStarPoints(0, 0, size, size * 0.45, 0, 900 + i),
        fill: col,
        seed: 900 + i,
        jagAmp: 1.8,
        stepLen: 7,
        deckleWidth: 2,
        shadowBlur: 5,
        applyTexture: false,
      });
    } else if (i % 3 === 1) {
      drawTornPiece(ctx, washiPattern, {
        points: [
          [-size, size * 0.7],
          [0, -size],
          [size, size * 0.7],
        ],
        fill: col,
        seed: 900 + i,
        jagAmp: 2,
        stepLen: 8,
        deckleWidth: 2.2,
        shadowBlur: 5,
        creases: [{ x1: 0, y1: -size, x2: 0, y2: size * 0.7, width: 2 }],
        applyTexture: false,
      });
    } else {
      drawTornPiece(ctx, washiPattern, {
        points: [
          [-size * 1.1, -size * 0.45],
          [size * 0.9, -size * 0.55],
          [size * 1.1, size * 0.45],
          [-size * 0.9, size * 0.55],
        ],
        fill: col,
        seed: 900 + i,
        jagAmp: 2,
        stepLen: 8,
        deckleWidth: 2.2,
        shadowBlur: 5,
        creases: [{ x1: 0, y1: -size * 0.5, x2: 0, y2: size * 0.5, width: 2 }],
        applyTexture: false,
      });
    }

    ctx.restore();
  }

  ctx.restore();
}

export function renderSobekanShowcase(
  targetCtx: CanvasRenderingContext2D,
  w: number,
  h: number,
  elapsedSec: number
) {
  const washiPattern = getWashiPattern(targetCtx);
  const safeT = Number.isFinite(elapsedSec) ? elapsedSec : 0;
  const wrappedT = ((safeT % DURATION) + DURATION) % DURATION;
  const st = Math.floor(wrappedT * FPS) / FPS;
  const frameIdx = Math.round(st * FPS);

  targetCtx.save();
  targetCtx.clearRect(0, 0, w, h);
  const scale = Math.max(w / W, h / H);
  const dx = (w - W * scale) * 0.5;
  const dy = (h - H * scale) * 0.5;
  targetCtx.translate(dx, dy);
  targetCtx.scale(scale, scale);

  targetCtx.fillStyle = PAL.creamWarm;
  targetCtx.fillRect(0, 0, W, H);

  drawTornPiece(targetCtx, washiPattern, {
    points: [
      [-20, 1280],
      [W + 20, 1272],
      [W + 20, H + 20],
      [-20, H + 20],
    ],
    fill: PAL.creamBright,
    seed: 11,
    jagAmp: 5,
    stepLen: 20,
    deckleWidth: 4,
    shadowBlur: 12,
    creases: [
      { x1: 260, y1: 1280, x2: 260, y2: 1620, width: 3 },
      { x1: 820, y1: 1276, x2: 820, y2: 1620, width: 3 },
    ],
  });

  drawTornPiece(targetCtx, washiPattern, {
    points: [
      [-20, 1595],
      [W + 20, 1590],
      [W + 20, H + 20],
      [-20, H + 20],
    ],
    fill: PAL.indigoMid,
    seed: 12,
    jagAmp: 5.5,
    stepLen: 18,
    deckleWidth: 4.5,
    shadowBlur: 16,
    creases: [
      { x1: 0, y1: 1715, x2: W, y2: 1712, width: 4 },
      { x1: 0, y1: 1825, x2: W, y2: 1828, width: 4 },
    ],
  });

  drawTornPiece(targetCtx, washiPattern, {
    points: [
      [140, 1685],
      [940, 1682],
      [1015, 1855],
      [65, 1860],
    ],
    fill: PAL.terracotta,
    seed: 13,
    jagAmp: 5,
    stepLen: 16,
    deckleWidth: 4.5,
    shadowBlur: 14,
    creases: [
      { x1: 210, y1: 1715, x2: 870, y2: 1713, width: 3.5 },
      { x1: 150, y1: 1825, x2: 930, y2: 1827, width: 3.5 },
    ],
  });

  const winX = 210;
  const winY = 230;
  const winW = 660;
  const winH = 850;

  drawTornPiece(targetCtx, washiPattern, {
    points: [
      [winX - 28, winY - 28],
      [winX + winW + 28, winY - 28],
      [winX + winW + 28, winY + winH + 28],
      [winX - 28, winY + winH + 28],
    ],
    fill: PAL.charcoal,
    seed: 20,
    jagAmp: 4.5,
    stepLen: 16,
    deckleWidth: 4.5,
    shadowBlur: 18,
  });

  drawNightWindowWorld(targetCtx, washiPattern, winX, winY, winW, winH, st);

  if (st >= 2.5 && st <= 4.75) {
    const starU = clamp((st - 2.5) / 2.15, 0, 1);
    const starX = lerp(845, 625, starU);
    const starY = lerp(285, 680, starU);
    const starScale =
      st < 4.65 ? smoothstep(2.5, 2.75, st) : 1 - smoothstep(4.65, 4.75, st);
    const ribbonLen = lerp(195, 250, Math.sin(starU * Math.PI));
    drawShootingStar(targetCtx, washiPattern, starX, starY, -0.58, starScale, ribbonLen, frameIdx);
  }

  const winOpen = smoothstep(3.7, 4.35, st) * (1 - smoothstep(6.25, 7.15, st));
  drawWindowCasements(targetCtx, washiPattern, winX, winY, winW, winH, winOpen);

  const curtainSway = Math.sin((st / DURATION) * Math.PI * 2) * 8 + winOpen * 26;

  drawTornPiece(targetCtx, washiPattern, {
    points: [
      [135, 195],
      [255, 195],
      [245 - curtainSway * 0.4, 650],
      [270 - curtainSway, 1140],
      [125 - curtainSway * 0.5, 1145],
      [142, 650],
    ],
    fill: PAL.creamBright,
    seed: 31,
    jagAmp: 4.5,
    stepLen: 16,
    deckleWidth: 4.2,
    shadowBlur: 16,
    creases: [
      { x1: 175, y1: 198, x2: 168 - curtainSway * 0.6, y2: 1142, width: 4 },
      { x1: 215, y1: 198, x2: 218 - curtainSway * 0.8, y2: 1140, width: 4 },
    ],
  });

  drawTornPiece(targetCtx, washiPattern, {
    points: [
      [825, 195],
      [945, 195],
      [938, 650],
      [955 + curtainSway * 0.5, 1145],
      [810 + curtainSway, 1140],
      [835 + curtainSway * 0.4, 650],
    ],
    fill: PAL.creamBright,
    seed: 32,
    jagAmp: 4.5,
    stepLen: 16,
    deckleWidth: 4.2,
    shadowBlur: 16,
    creases: [
      { x1: 865, y1: 198, x2: 862 + curtainSway * 0.8, y2: 1140, width: 4 },
      { x1: 905, y1: 198, x2: 912 + curtainSway * 0.6, y2: 1142, width: 4 },
    ],
  });

  drawTornPiece(targetCtx, washiPattern, {
    points: [
      [105, 182],
      [975, 182],
      [975, 204],
      [105, 204],
    ],
    fill: PAL.charcoal,
    seed: 33,
    jagAmp: 2.5,
    stepLen: 18,
    deckleWidth: 3.5,
    shadowBlur: 10,
  });
  drawTornPiece(targetCtx, washiPattern, {
    points: makeEllipsePoints(102, 193, 20, 20, 10, 34),
    fill: PAL.terracotta,
    seed: 34,
    jagAmp: 2.5,
    stepLen: 8,
    deckleWidth: 3,
  });
  drawTornPiece(targetCtx, washiPattern, {
    points: makeEllipsePoints(978, 193, 20, 20, 10, 35),
    fill: PAL.terracotta,
    seed: 35,
    jagAmp: 2.5,
    stepLen: 8,
    deckleWidth: 3,
  });

  drawTornPiece(targetCtx, washiPattern, {
    points: [
      [165, 1072],
      [915, 1072],
      [922, 1114],
      [158, 1114],
    ],
    fill: PAL.creamBright,
    seed: 36,
    jagAmp: 3.8,
    stepLen: 16,
    deckleWidth: 4.2,
    shadowBlur: 16,
    creases: [{ x1: 165, y1: 1092, x2: 915, y2: 1092, width: 3.5 }],
  });

  const chairX = 330;
  const chairSeatY = 1390;
  drawTornPiece(targetCtx, washiPattern, {
    points: [
      [chairX - 95, 1155],
      [chairX - 68, 1155],
      [chairX - 62, 1655],
      [chairX - 90, 1655],
    ],
    fill: PAL.charcoal,
    seed: 41,
    jagAmp: 3,
    stepLen: 14,
    deckleWidth: 3.8,
    creases: [{ x1: chairX - 80, y1: 1160, x2: chairX - 76, y2: 1650, width: 3 }],
  });
  drawTornPiece(targetCtx, washiPattern, {
    points: [
      [chairX - 88, 1185],
      [chairX + 75, 1190],
      [chairX + 75, 1235],
      [chairX - 88, 1230],
    ],
    fill: PAL.charcoal,
    seed: 42,
    jagAmp: 3,
    stepLen: 14,
    deckleWidth: 3.5,
  });
  drawTornPiece(targetCtx, washiPattern, {
    points: [
      [chairX - 86, 1275],
      [chairX + 70, 1278],
      [chairX + 70, 1315],
      [chairX - 86, 1312],
    ],
    fill: PAL.charcoal,
    seed: 43,
    jagAmp: 2.8,
    stepLen: 14,
    deckleWidth: 3.5,
  });
  drawTornPiece(targetCtx, washiPattern, {
    points: [
      [chairX + 68, chairSeatY + 10],
      [chairX + 96, chairSeatY + 10],
      [chairX + 102, 1655],
      [chairX + 74, 1655],
    ],
    fill: PAL.charcoal,
    seed: 44,
    jagAmp: 3,
    stepLen: 14,
    deckleWidth: 3.8,
  });
  drawTornPiece(targetCtx, washiPattern, {
    points: [
      [chairX - 102, chairSeatY - 12],
      [chairX + 108, chairSeatY - 8],
      [chairX + 112, chairSeatY + 28],
      [chairX - 105, chairSeatY + 26],
    ],
    fill: PAL.terracotta,
    seed: 45,
    jagAmp: 3.5,
    stepLen: 14,
    deckleWidth: 4,
    creases: [{ x1: chairX - 96, y1: chairSeatY + 6, x2: chairX + 104, y2: chairSeatY + 8, width: 3 }],
  });

  const landImpact = Math.exp(-Math.pow((st - 6.32) * 5.5, 2)) * 0.24;
  const cushScaleX = 1 + landImpact * 0.85;
  const cushScaleY = 1 - landImpact;

  targetCtx.save();
  targetCtx.translate(715, 1630);
  targetCtx.scale(cushScaleX, cushScaleY);
  drawTornPiece(targetCtx, washiPattern, {
    points: [
      [-145, -18],
      [-115, -72],
      [0, -84],
      [115, -72],
      [145, -18],
      [128, 24],
      [-128, 24],
    ],
    fill: PAL.creamBright,
    seed: 51,
    jagAmp: 4.5,
    stepLen: 14,
    deckleWidth: 4.5,
    shadowBlur: 16,
    creases: [
      { x1: -115, y1: -70, x2: 115, y2: -70, width: 3.5 },
      { x1: 0, y1: -82, x2: 0, y2: 20, width: 3 },
    ],
  });
  drawTornPiece(targetCtx, washiPattern, {
    points: makeStarPoints(-138, -14, 16, 7, 0.3, 52),
    fill: PAL.goldFoil,
    seed: 52,
    jagAmp: 2,
    stepLen: 7,
    deckleWidth: 2.5,
  });
  drawTornPiece(targetCtx, washiPattern, {
    points: makeStarPoints(138, -14, 16, 7, -0.3, 53),
    fill: PAL.goldFoil,
    seed: 53,
    jagAmp: 2,
    stepLen: 7,
    deckleWidth: 2.5,
  });
  targetCtx.restore();

  const catState: CatState = {
    x: chairX + 5,
    y: chairSeatY - 8,
    scaleX: 1,
    scaleY: 1,
    bodyTilt: 0.04,
    headTilt: -0.22,
    earPerk: 0,
    tailAngle: 0,
    tailCurl: 0,
    backArch: 0,
    armMode: "seated",
    armReach: 0,
    heldStarScale: 0,
    frameIdx,
  };

  if (st < 2.5) {
    const sway = Math.sin((st / 2.5) * Math.PI * 2);
    catState.x = chairX + 8;
    catState.y = chairSeatY - 8 + Math.abs(sway) * 2;
    catState.bodyTilt = 0.04 + sway * 0.02;
    catState.headTilt = -0.24 + Math.sin((st / 2.5) * Math.PI * 4) * 0.04;
    catState.earPerk = 0.1 + sway * 0.08;
    catState.tailAngle = sway * 0.28;
    catState.tailCurl = 0.25 + sway * 0.15;
    catState.armMode = "seated";
  } else if (st < 3.8) {
    const u = (st - 2.5) / 1.3;
    const jumpArc = Math.sin(clamp(u, 0, 1) * Math.PI);
    const squash = u < 0.2 ? 1 - u * 0.7 : 1 + jumpArc * 0.12;
    catState.x = lerp(chairX + 8, 435, smoothstep(0.15, 1.0, u));
    catState.y = chairSeatY - 8 - jumpArc * 235;
    catState.scaleX = 2 - squash;
    catState.scaleY = squash;
    catState.bodyTilt = -0.12 + jumpArc * 0.22;
    catState.headTilt = -0.32;
    catState.earPerk = 1.0;
    catState.backArch = 0.85;
    catState.tailAngle = -0.45 + Math.sin(u * Math.PI * 3) * 0.45;
    catState.tailCurl = -0.3;
    catState.armMode = "startled";
  } else if (st < 6.2) {
    const u = (st - 3.8) / 2.4;
    const hover = Math.sin(u * Math.PI * 2) * 14;
    const scoop = Math.exp(-Math.pow((st - 4.65) * 4.5, 2));
    catState.x = lerp(435, 515, smoothstep(0, 0.35, u)) + scoop * 28;
    catState.y = lerp(1160, 1085, smoothstep(0, 0.3, u)) + hover - scoop * 35;
    catState.scaleX = 1 - scoop * 0.08;
    catState.scaleY = 1 + scoop * 0.1;
    catState.bodyTilt = 0.22 + scoop * 0.14;
    catState.headTilt = -0.18;
    catState.earPerk = 0.9;
    catState.backArch = 0.3;
    catState.tailAngle = -0.25 + Math.sin(u * Math.PI * 4) * 0.25;
    catState.tailCurl = 0.4;
    catState.armMode = "reaching";
    catState.armReach = -0.3 + scoop * 1.15;
  } else {
    const u = (st - 6.2) / 1.8;
    if (u < 0.72) {
      const landU = clamp(u / 0.25, 0, 1);
      const dropY = lerp(1095, 1562, easeOutBack(landU));
      const landSquash = Math.exp(-Math.pow((st - 6.32) * 6, 2)) * 0.18;
      const cuddleSway = Math.sin(u * Math.PI * 3) * 0.05;

      catState.x = lerp(515, 712, smoothstep(0, 0.22, u));
      catState.y = dropY;
      catState.scaleX = 1 + landSquash;
      catState.scaleY = 1 - landSquash;
      catState.bodyTilt = cuddleSway;
      catState.headTilt = 0.14 + cuddleSway * 1.4;
      catState.earPerk = 0.45;
      catState.tailAngle = 0.2 + Math.sin(u * Math.PI * 4) * 0.22;
      catState.tailCurl = 0.65;
      catState.armMode = "hugging";
      catState.heldStarScale = smoothstep(0.05, 0.22, u);
    } else {
      const hopU = (u - 0.72) / 0.28;
      const hopArc = Math.sin(hopU * Math.PI);
      catState.x = lerp(712, chairX + 8, smoothstep(0, 1, hopU));
      catState.y = lerp(1562, chairSeatY - 8, smoothstep(0, 1, hopU)) - hopArc * 195;
      catState.bodyTilt = lerp(0, 0.04, hopU) - hopArc * 0.14;
      catState.headTilt = lerp(0.14, -0.24, smoothstep(0, 1, hopU));
      catState.earPerk = lerp(0.45, 0.1, hopU);
      catState.tailAngle = lerp(0.2, 0, hopU) + hopArc * 0.25;
      catState.tailCurl = lerp(0.65, 0.25, hopU);
      catState.armMode = hopU < 0.55 ? "hugging" : "seated";
      catState.heldStarScale = 1 - smoothstep(0.1, 0.6, hopU);
    }
  }

  drawPaperCat(targetCtx, washiPattern, catState);
  drawPaperConfetti(targetCtx, washiPattern, st);

  targetCtx.save();
  const vig = targetCtx.createRadialGradient(W * 0.5, H * 0.46, W * 0.35, W * 0.5, H * 0.5, H * 0.68);
  vig.addColorStop(0, "rgba(251, 246, 233, 0)");
  vig.addColorStop(1, "rgba(43, 42, 46, 0.14)");
  targetCtx.fillStyle = vig;
  targetCtx.fillRect(0, 0, W, H);
  targetCtx.restore();

  targetCtx.restore();
}

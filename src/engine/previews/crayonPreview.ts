const W = 1080;
const H = 1920;
const END = 8;
const TWO_PI = Math.PI * 2;

const COL_PAPER_CREAM = "#FFFBEB";
const COL_PAPER_WARM = "#FEF3C7";
const COL_INK = "#1E293B";
const COL_ORANGE = "#FB923C";
const COL_ORANGE_DEEP = "#EA580C";
const COL_SKY_BLUE = "#38BDF8";
const COL_SUN_YELLOW = "#FACC15";
const COL_SUN_GOLD = "#F59E0B";
const COL_MEADOW_LIGHT = "#4ADE80";
const COL_MEADOW_DARK = "#22C55E";
const COL_CORAL = "#F87171";
const COL_LAVENDER = "#A78BFA";
const COL_WHITE_WAX = "#FFFFFF";
const COL_WOOD_BROWN = "#B45309";

function hash1(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp = (v: number, min: number, max: number): number =>
  v < min ? min : v > max ? max : v;
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const smoothstep = (e0: number, e1: number, x: number): number => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};
const easeInOutCubic = (x: number): number => {
  const t = clamp(x, 0, 1);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
};

interface MeadowFlower {
  x: number;
  yOff: number;
  stemH: number;
  petalCol: string;
  phase: number;
  size: number;
}

interface WaxCrayonOptions {
  bounds: { x: number; y: number; w: number; h: number };
  fillColor: string;
  secondaryColor?: string | null;
  strokeColor?: string;
  strokeWidth?: number;
  hatchSpacing?: number;
  hatchThickness?: number;
  angle?: number;
  seed?: number;
  stepIdx?: number;
}

interface BalloonSpec {
  id: number;
  bx: number;
  by: number;
  rx: number;
  ry: number;
  rot: number;
  stripes: string[];
  seed: number;
}

let cachedPaperGrainCanvas: HTMLCanvasElement | null = null;
let cachedMeadowFlowers: MeadowFlower[] | null = null;

function getPaperGrainCanvas(): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;
  if (cachedPaperGrainCanvas) return cachedPaperGrainCanvas;

  const paperGrainCanvas = document.createElement("canvas");
  paperGrainCanvas.width = W;
  paperGrainCanvas.height = H;
  const pctx = paperGrainCanvas.getContext("2d");
  if (!pctx) return null;

  const rng = mulberry32(20260412);

  for (let i = 0; i < 7200; i++) {
    const x = rng() * W;
    const y = rng() * H;
    const r = 0.8 + rng() * 2.1;
    const isLight = rng() > 0.46;
    pctx.fillStyle = isLight
      ? `rgba(255, 255, 255, ${(0.18 + rng() * 0.24).toFixed(3)})`
      : `rgba(180, 162, 130, ${(0.055 + rng() * 0.075).toFixed(3)})`;
    pctx.beginPath();
    pctx.arc(x, y, r, 0, TWO_PI);
    pctx.fill();
  }

  pctx.strokeStyle = "rgba(30, 41, 59, 0.14)";
  pctx.lineWidth = 2.5;
  pctx.setLineDash([14, 10]);
  pctx.beginPath();
  pctx.moveTo(46, 24);
  pctx.lineTo(46, H - 24);
  pctx.stroke();
  pctx.setLineDash([]);

  const vig = pctx.createRadialGradient(W * 0.5, H * 0.5, 420, W * 0.5, H * 0.5, 1180);
  vig.addColorStop(0, "rgba(255, 251, 235, 0)");
  vig.addColorStop(1, "rgba(217, 198, 165, 0.24)");
  pctx.fillStyle = vig;
  pctx.fillRect(0, 0, W, H);

  cachedPaperGrainCanvas = paperGrainCanvas;
  return cachedPaperGrainCanvas;
}

function getMeadowFlowers(): MeadowFlower[] {
  if (cachedMeadowFlowers) return cachedMeadowFlowers;

  const rng = mulberry32(551133);
  const colors = [COL_CORAL, COL_SUN_YELLOW, COL_LAVENDER, COL_ORANGE, COL_SKY_BLUE];
  const list: MeadowFlower[] = [];
  for (let i = 0; i < 24; i++) {
    list.push({
      x: 65 + (i / 23) * (W - 130) + (rng() - 0.5) * 26,
      yOff: 18 + rng() * 145,
      stemH: 26 + rng() * 28,
      petalCol: colors[i % colors.length],
      phase: rng() * TWO_PI,
      size: 11 + rng() * 6,
    });
  }
  cachedMeadowFlowers = list;
  return cachedMeadowFlowers;
}

const COTTON_CLOUDS = [
  { x: 220, y: 340, scale: 1.05, driftX: 28, seed: 101 },
  { x: 820, y: 520, scale: 0.92, driftX: -34, seed: 202 },
  { x: 280, y: 760, scale: 1.18, driftX: 40, seed: 303 },
  { x: 790, y: 980, scale: 0.96, driftX: -26, seed: 404 },
  { x: 240, y: 1180, scale: 0.85, driftX: 22, seed: 505 },
];

const CRAYON_BIRDS = [
  { x0: 140, y0: 460, vx: 68, span: 36, flapOff: 0.0 },
  { x0: 235, y0: 425, vx: 64, span: 28, flapOff: 1.4 },
  { x0: 890, y0: 680, vx: -72, span: 34, flapOff: 2.3 },
  { x0: 190, y0: 880, vx: 62, span: 32, flapOff: 0.8 },
];

function fillAndOutlineWaxCrayon(ctx: CanvasRenderingContext2D, opts: WaxCrayonOptions): void {
  const {
    bounds,
    fillColor,
    secondaryColor = null,
    strokeColor = COL_INK,
    strokeWidth = 5.5,
    hatchSpacing = 11,
    hatchThickness = 7.5,
    angle = -0.58,
    seed = 1,
    stepIdx = 0,
  } = opts;

  ctx.save();
  ctx.clip();

  ctx.fillStyle = fillColor;
  ctx.globalAlpha = 0.28;
  ctx.fillRect(bounds.x - 20, bounds.y - 20, bounds.w + 40, bounds.h + 40);

  const cx = bounds.x + bounds.w * 0.5;
  const cy = bounds.y + bounds.h * 0.5;
  const diag = Math.hypot(bounds.w, bounds.h) + 60;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);

  ctx.lineCap = "round";
  const count = Math.ceil(diag / hatchSpacing);
  for (let i = -count; i <= count; i++) {
    const yPos = i * hatchSpacing;
    const hSeed = seed * 37 + i * 13 + (stepIdx % 3) * 7;
    const jitterY = (hash1(hSeed) - 0.5) * 3.4;
    const jitterLen = (hash1(hSeed + 3) - 0.5) * 28;
    const alpha = 0.62 + hash1(hSeed + 5) * 0.34;
    const thick = hatchThickness * (0.68 + hash1(hSeed + 9) * 0.52);

    ctx.strokeStyle = secondaryColor && i % 4 === 0 ? secondaryColor : fillColor;
    ctx.globalAlpha = alpha;
    ctx.lineWidth = thick;

    ctx.beginPath();
    ctx.moveTo(-diag * 0.55 + jitterLen, yPos + jitterY);
    ctx.quadraticCurveTo(0, yPos - jitterY * 0.8, diag * 0.55 - jitterLen, yPos + jitterY * 1.1);
    ctx.stroke();

    if (i % 2 === 0) {
      const crumbX = (hash1(hSeed + 17) - 0.5) * diag * 0.7;
      ctx.fillStyle = COL_PAPER_CREAM;
      ctx.globalAlpha = 0.55;
      ctx.fillRect(crumbX, yPos + thick * 0.45, 5, 2.5);
    }
  }
  ctx.restore();
  ctx.restore();

  if (strokeWidth > 0 && strokeColor) {
    ctx.save();
    ctx.strokeStyle = strokeColor;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";

    ctx.globalAlpha = 0.92;
    ctx.lineWidth = strokeWidth;
    ctx.stroke();

    ctx.globalAlpha = 0.42;
    ctx.lineWidth = strokeWidth * 0.65;
    const jx = (hash1(seed + stepIdx * 11) - 0.5) * 3.2;
    const jy = (hash1(seed + stepIdx * 19) - 0.5) * 3.2;
    ctx.translate(jx, jy);
    ctx.stroke();
    ctx.restore();
  }
}

function drawCrayonStroke(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color: string,
  width: number,
  seed: number,
  stepIdx: number
): void {
  const mx = (x1 + x2) * 0.5 + (hash1(seed + stepIdx * 7) - 0.5) * 10;
  const my = (y1 + y2) * 0.5 + (hash1(seed + stepIdx * 13) - 0.5) * 10;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineCap = "round";
  ctx.lineWidth = width;
  ctx.globalAlpha = 0.92;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.quadraticCurveTo(mx, my, x2, y2);
  ctx.stroke();

  ctx.globalAlpha = 0.45;
  ctx.lineWidth = width * 0.55;
  ctx.beginPath();
  ctx.moveTo(x1 + 2, y1 - 1.5);
  ctx.quadraticCurveTo(mx - 2, my + 2, x2 + 1.5, y2 - 1);
  ctx.stroke();
  ctx.restore();
}

function drawRadiantCrayonSun(
  ctx: CanvasRenderingContext2D,
  st12: number,
  altitudeU: number
): void {
  const phase = (st12 / END) * TWO_PI;
  const stepIdx = Math.round(st12 * 12);
  const sunX = 875;
  const sunY = 235 - altitudeU * 25;
  const sunR = 86;

  ctx.save();
  ctx.translate(sunX, sunY);

  ctx.save();
  ctx.strokeStyle = COL_SUN_YELLOW;
  ctx.lineWidth = 4;
  ctx.globalAlpha = 0.35;
  ctx.setLineDash([16, 14]);
  ctx.beginPath();
  ctx.arc(0, 0, sunR + 58 + Math.sin(phase * 2) * 5, 0, TWO_PI);
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.rotate(phase * 0.5);
  const rayCount = 14;
  for (let i = 0; i < rayCount; i++) {
    const ang = (i / rayCount) * TWO_PI;
    const isLong = i % 2 === 0;
    const rStart = sunR + 14;
    const rEnd = sunR + (isLong ? 66 : 44) + Math.sin(phase * 3 + i) * 6;

    ctx.save();
    ctx.rotate(ang);
    const wave = Math.sin(phase * 2 + i * 1.3) * 8;
    ctx.strokeStyle = isLong ? COL_SUN_GOLD : COL_ORANGE;
    ctx.lineWidth = isLong ? 8 : 6;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(rStart, 0);
    ctx.quadraticCurveTo((rStart + rEnd) * 0.5, wave, rEnd, 0);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();

  ctx.beginPath();
  const lobes = 24;
  for (let i = 0; i <= lobes; i++) {
    const a = (i / lobes) * TWO_PI;
    const wob = sunR + Math.sin(a * 5 + stepIdx * 1.1) * 2.4;
    const px = Math.cos(a) * wob;
    const py = Math.sin(a) * wob;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();

  fillAndOutlineWaxCrayon(ctx, {
    bounds: { x: -sunR - 6, y: -sunR - 6, w: (sunR + 6) * 2, h: (sunR + 6) * 2 },
    fillColor: COL_SUN_YELLOW,
    secondaryColor: COL_ORANGE,
    strokeColor: COL_INK,
    strokeWidth: 6,
    hatchSpacing: 9,
    hatchThickness: 8,
    angle: -0.45,
    seed: 77,
    stepIdx,
  });

  ctx.strokeStyle = COL_ORANGE_DEEP;
  ctx.lineWidth = 4;
  ctx.globalAlpha = 0.65;
  ctx.setLineDash([12, 9]);
  ctx.beginPath();
  ctx.arc(0, 0, sunR * 0.62, 0, TWO_PI);
  ctx.stroke();

  ctx.restore();
}

function drawCottonCloud(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  stepIdx: number,
  seed: number
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  const puffs = [
    { x: -78, y: 12, r: 46 },
    { x: -34, y: -22, r: 58 },
    { x: 28, y: -18, r: 54 },
    { x: 78, y: 10, r: 44 },
    { x: 0, y: 18, r: 52 },
  ];

  ctx.beginPath();
  ctx.moveTo(-118, 44);
  ctx.quadraticCurveTo(-132, 12, -104, -12);
  ctx.quadraticCurveTo(-92, -62, -36, -68);
  ctx.quadraticCurveTo(4, -84, 48, -60);
  ctx.quadraticCurveTo(106, -54, 114, -8);
  ctx.quadraticCurveTo(132, 18, 110, 44);
  ctx.quadraticCurveTo(0, 54, -118, 44);
  ctx.closePath();

  fillAndOutlineWaxCrayon(ctx, {
    bounds: { x: -135, y: -85, w: 270, h: 145 },
    fillColor: COL_WHITE_WAX,
    secondaryColor: "#BAE6FD",
    strokeColor: COL_INK,
    strokeWidth: 5,
    hatchSpacing: 11,
    hatchThickness: 8.5,
    angle: -0.52,
    seed,
    stepIdx,
  });

  ctx.strokeStyle = COL_SKY_BLUE;
  ctx.lineWidth = 4.5;
  ctx.lineCap = "round";
  ctx.globalAlpha = 0.55;
  for (let i = 0; i < puffs.length; i++) {
    const p = puffs[i];
    ctx.beginPath();
    ctx.arc(p.x, p.y + 12, p.r * 0.55, 0.25, Math.PI - 0.25);
    ctx.stroke();
  }

  ctx.restore();
}

function drawCrayonBird(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  span: number,
  flapPhase: number
): void {
  const wingY = Math.sin(flapPhase) * (span * 0.45);
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = COL_INK;
  ctx.lineWidth = 5.5;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  ctx.beginPath();
  ctx.moveTo(-span, wingY);
  ctx.quadraticCurveTo(-span * 0.45, -span * 0.35 + wingY * 0.3, 0, 4);
  ctx.quadraticCurveTo(span * 0.45, -span * 0.35 + wingY * 0.3, span, wingY);
  ctx.stroke();

  ctx.strokeStyle = COL_SKY_BLUE;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-span * 0.7, wingY * 0.8 + 4);
  ctx.quadraticCurveTo(0, -4, span * 0.7, wingY * 0.8 + 4);
  ctx.stroke();

  ctx.restore();
}

function drawWindSpirals(ctx: CanvasRenderingContext2D, st12: number): void {
  const windIn = smoothstep(2.4, 2.75, st12);
  const windOut = 1 - smoothstep(3.55, 4.1, st12);
  const alpha = clamp(windIn * windOut, 0, 1);
  if (alpha <= 0.01) return;

  const prog = clamp((st12 - 2.4) / 1.7, 0, 1);
  const stepIdx = Math.round(st12 * 12);

  const gusts = [
    { yBase: 1220, xStart: -80, xEnd: 940, rLoop: 42, seed: 801 },
    { yBase: 1460, xStart: 40, xEnd: 1120, rLoop: 50, seed: 802 },
    { yBase: 980, xStart: -120, xEnd: 880, rLoop: 36, seed: 803 },
  ];

  ctx.save();
  ctx.globalAlpha = alpha * 0.9;
  ctx.lineCap = "round";

  for (let g = 0; g < gusts.length; g++) {
    const gu = gusts[g];
    const headX = lerp(gu.xStart, gu.xEnd, prog);
    const tailX = headX - 360;
    const loopX = lerp(tailX, headX, 0.62);
    const loopY = gu.yBase - 24;

    ctx.strokeStyle = COL_SKY_BLUE;
    ctx.lineWidth = 8.5;
    ctx.beginPath();
    ctx.moveTo(tailX, gu.yBase + 16);
    ctx.quadraticCurveTo((tailX + loopX) * 0.5, gu.yBase + 26, loopX, loopY + gu.rLoop);
    ctx.bezierCurveTo(
      loopX + gu.rLoop * 1.35,
      loopY + gu.rLoop,
      loopX + gu.rLoop * 1.35,
      loopY - gu.rLoop,
      loopX,
      loopY - gu.rLoop
    );
    ctx.bezierCurveTo(
      loopX - gu.rLoop * 1.15,
      loopY - gu.rLoop,
      loopX - gu.rLoop * 1.15,
      loopY + gu.rLoop * 0.65,
      loopX + 18,
      loopY + gu.rLoop * 0.45
    );
    ctx.quadraticCurveTo((loopX + headX) * 0.5, gu.yBase - 12, headX, gu.yBase - 22);
    ctx.stroke();

    drawCrayonStroke(
      ctx,
      tailX + 40,
      gu.yBase + 28,
      headX - 30,
      gu.yBase - 8,
      COL_INK,
      3.5,
      gu.seed,
      stepIdx
    );
  }

  ctx.restore();
}

function drawMeadowAndFlowers(
  ctx: CanvasRenderingContext2D,
  st12: number,
  groundTopY: number,
  windGust: number
): void {
  if (groundTopY > H + 120) return;

  const phase = (st12 / END) * TWO_PI;
  const stepIdx = Math.round(st12 * 12);
  const meadowFlowers = getMeadowFlowers();

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-40, H + 40);
  ctx.lineTo(-40, groundTopY + 35);
  ctx.quadraticCurveTo(320, groundTopY - 75, 680, groundTopY + 10);
  ctx.quadraticCurveTo(920, groundTopY + 60, W + 40, groundTopY - 25);
  ctx.lineTo(W + 40, H + 40);
  ctx.closePath();

  fillAndOutlineWaxCrayon(ctx, {
    bounds: { x: -40, y: groundTopY - 80, w: W + 80, h: H - groundTopY + 120 },
    fillColor: COL_MEADOW_LIGHT,
    secondaryColor: "#86EFAC",
    strokeColor: COL_INK,
    strokeWidth: 5.5,
    hatchSpacing: 13,
    hatchThickness: 9,
    angle: -0.42,
    seed: 311,
    stepIdx,
  });
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-40, H + 40);
  ctx.lineTo(-40, groundTopY + 65);
  ctx.quadraticCurveTo(280, groundTopY + 18, 560, groundTopY + 42);
  ctx.quadraticCurveTo(840, groundTopY + 66, W + 40, groundTopY + 28);
  ctx.lineTo(W + 40, H + 40);
  ctx.closePath();

  fillAndOutlineWaxCrayon(ctx, {
    bounds: { x: -40, y: groundTopY + 15, w: W + 80, h: H - groundTopY + 40 },
    fillColor: COL_MEADOW_DARK,
    secondaryColor: COL_MEADOW_LIGHT,
    strokeColor: COL_INK,
    strokeWidth: 6.5,
    hatchSpacing: 12,
    hatchThickness: 9.5,
    angle: -0.62,
    seed: 319,
    stepIdx,
  });
  ctx.restore();

  for (let i = 0; i < meadowFlowers.length; i++) {
    const fl = meadowFlowers[i];
    const fx = fl.x;
    const fy = groundTopY + 45 + fl.yOff;
    if (fy > H + 30) continue;

    const sway = Math.sin(phase * 3 + fl.phase) * (8 + windGust * 22);

    drawCrayonStroke(ctx, fx, fy, fx - 12 + sway * 0.4, fy - 22, COL_INK, 4, 400 + i, stepIdx);
    drawCrayonStroke(
      ctx,
      fx,
      fy,
      fx + 14 + sway * 0.4,
      fy - 20,
      COL_MEADOW_LIGHT,
      4.5,
      450 + i,
      stepIdx
    );

    const headX = fx + sway;
    const headY = fy - fl.stemH;
    drawCrayonStroke(ctx, fx, fy, headX, headY, COL_INK, 4.5, 500 + i, stepIdx);

    ctx.save();
    ctx.translate(headX, headY);
    ctx.fillStyle = fl.petalCol;
    ctx.strokeStyle = COL_INK;
    ctx.lineWidth = 3;
    for (let p = 0; p < 5; p++) {
      const pa = (p / 5) * TWO_PI + phase * 0.5;
      ctx.beginPath();
      ctx.arc(
        Math.cos(pa) * fl.size * 0.75,
        Math.sin(pa) * fl.size * 0.75,
        fl.size * 0.55,
        0,
        TWO_PI
      );
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = COL_SUN_YELLOW;
    ctx.beginPath();
    ctx.arc(0, 0, fl.size * 0.42, 0, TWO_PI);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

function drawRainbowCrayonBalloon(
  ctx: CanvasRenderingContext2D,
  bl: BalloonSpec,
  stepIdx: number
): void {
  ctx.save();
  ctx.translate(bl.bx, bl.by);
  ctx.rotate(bl.rot);

  const rx = bl.rx;
  const ry = bl.ry;

  function traceTeardropEnvelope(): void {
    ctx.beginPath();
    ctx.moveTo(0, -ry);
    ctx.bezierCurveTo(rx * 1.18, -ry, rx * 1.15, ry * 0.22, rx * 0.26, ry * 0.96);
    ctx.lineTo(-rx * 0.26, ry * 0.96);
    ctx.bezierCurveTo(-rx * 1.15, ry * 0.22, -rx * 1.18, -ry, 0, -ry);
    ctx.closePath();
  }

  ctx.save();
  traceTeardropEnvelope();
  ctx.clip();

  const numStripes = bl.stripes.length;
  const totalW = rx * 2.3;
  const stripeW = totalW / numStripes;

  for (let s = 0; s < numStripes; s++) {
    const sx = -totalW * 0.5 + s * stripeW;
    ctx.save();
    ctx.beginPath();
    ctx.rect(sx - 2, -ry - 10, stripeW + 4, ry * 2.1 + 20);
    ctx.closePath();

    fillAndOutlineWaxCrayon(ctx, {
      bounds: { x: sx, y: -ry, w: stripeW, h: ry * 2.1 },
      fillColor: bl.stripes[s],
      strokeColor: COL_INK,
      strokeWidth: 3.5,
      hatchSpacing: 10,
      hatchThickness: 7.5,
      angle: -0.55 + (s % 2) * 0.2,
      seed: bl.seed + s * 17,
      stepIdx,
    });
    ctx.restore();
  }
  ctx.restore();

  traceTeardropEnvelope();
  ctx.strokeStyle = COL_INK;
  ctx.lineWidth = 6;
  ctx.lineJoin = "round";
  ctx.stroke();

  ctx.beginPath();
  ctx.roundRect(-rx * 0.28, ry * 0.94, rx * 0.56, 18, 6);
  fillAndOutlineWaxCrayon(ctx, {
    bounds: { x: -rx * 0.3, y: ry * 0.92, w: rx * 0.6, h: 24 },
    fillColor: COL_WOOD_BROWN,
    secondaryColor: COL_ORANGE,
    strokeColor: COL_INK,
    strokeWidth: 4.5,
    hatchSpacing: 8,
    hatchThickness: 6,
    angle: -0.3,
    seed: bl.seed + 99,
    stepIdx,
  });

  ctx.restore();
}

function drawTinyCrayonCottage(
  ctx: CanvasRenderingContext2D,
  st12: number,
  stepIdx: number
): void {
  const phase = (st12 / END) * TWO_PI;

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(54, -225, 34, 68, 5);
  fillAndOutlineWaxCrayon(ctx, {
    bounds: { x: 50, y: -230, w: 42, h: 76 },
    fillColor: COL_CORAL,
    secondaryColor: COL_ORANGE_DEEP,
    strokeColor: COL_INK,
    strokeWidth: 5,
    hatchSpacing: 9,
    hatchThickness: 6.5,
    angle: -0.45,
    seed: 701,
    stepIdx,
  });

  for (let p = 0; p < 3; p++) {
    const puffU = (st12 * 0.55 + p * 0.33) % 1;
    const px = 72 + Math.sin(phase * 2 + p * 2) * 14 + puffU * 18;
    const py = -242 - puffU * 75;
    const pr = 9 + puffU * 11;
    ctx.save();
    ctx.globalAlpha = (1 - puffU) * 0.75;
    ctx.strokeStyle = COL_INK;
    ctx.lineWidth = 3.5;
    ctx.fillStyle = COL_WHITE_WAX;
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, TWO_PI);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-104, 0);
  ctx.lineTo(-104, -125);
  ctx.lineTo(0, -205);
  ctx.lineTo(104, -125);
  ctx.lineTo(104, 0);
  ctx.closePath();

  fillAndOutlineWaxCrayon(ctx, {
    bounds: { x: -110, y: -210, w: 220, h: 215 },
    fillColor: "#FDE68A",
    secondaryColor: COL_WHITE_WAX,
    strokeColor: COL_INK,
    strokeWidth: 6.5,
    hatchSpacing: 11,
    hatchThickness: 8,
    angle: -0.52,
    seed: 702,
    stepIdx,
  });
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-132, -112);
  ctx.lineTo(0, -228);
  ctx.lineTo(132, -112);
  ctx.lineTo(116, -94);
  ctx.lineTo(0, -196);
  ctx.lineTo(-116, -94);
  ctx.closePath();

  fillAndOutlineWaxCrayon(ctx, {
    bounds: { x: -136, y: -232, w: 272, h: 145 },
    fillColor: COL_ORANGE,
    secondaryColor: COL_ORANGE_DEEP,
    strokeColor: COL_INK,
    strokeWidth: 6.5,
    hatchSpacing: 10,
    hatchThickness: 8,
    angle: -0.58,
    seed: 703,
    stepIdx,
  });
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-58, 0);
  ctx.lineTo(-58, -68);
  ctx.arc(-32, -68, 26, Math.PI, 0);
  ctx.lineTo(-6, 0);
  ctx.closePath();

  fillAndOutlineWaxCrayon(ctx, {
    bounds: { x: -62, y: -98, w: 60, h: 102 },
    fillColor: COL_WOOD_BROWN,
    secondaryColor: COL_ORANGE,
    strokeColor: COL_INK,
    strokeWidth: 5,
    hatchSpacing: 9,
    hatchThickness: 6.5,
    angle: 0.35,
    seed: 704,
    stepIdx,
  });

  ctx.fillStyle = COL_SUN_YELLOW;
  ctx.beginPath();
  ctx.arc(-16, -42, 4.5, 0, TWO_PI);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(18, -88, 56, 54, 8);
  fillAndOutlineWaxCrayon(ctx, {
    bounds: { x: 14, y: -92, w: 64, h: 62 },
    fillColor: COL_SUN_YELLOW,
    secondaryColor: COL_WHITE_WAX,
    strokeColor: COL_INK,
    strokeWidth: 5,
    hatchSpacing: 9,
    hatchThickness: 6.5,
    angle: -0.45,
    seed: 705,
    stepIdx,
  });

  drawCrayonStroke(ctx, 46, -88, 46, -34, COL_INK, 4, 706, stepIdx);
  drawCrayonStroke(ctx, 18, -61, 74, -61, COL_INK, 4, 707, stepIdx);
  ctx.restore();

  ctx.save();
  ctx.fillStyle = COL_INK;
  ctx.globalAlpha = 0.22;
  ctx.beginPath();
  ctx.ellipse(0, 6, 114, 14, 0, 0, TWO_PI);
  ctx.fill();
  ctx.restore();
}

function drawCottageAndBalloons(
  ctx: CanvasRenderingContext2D,
  st12: number,
  houseX: number,
  houseY: number,
  tensionU: number,
  inflateU: number,
  altitudeU: number
): void {
  const phase = (st12 / END) * TWO_PI;
  const stepIdx = Math.round(st12 * 12);
  const houseTilt = Math.sin(phase * 2) * 0.045 * altitudeU;

  ctx.save();
  ctx.translate(houseX, houseY);
  ctx.rotate(houseTilt);

  const anchorX = 0;
  const anchorY = -226;

  const balloons: BalloonSpec[] = [
    {
      id: 0,
      bx: -195 - tensionU * 14,
      by: -555 - tensionU * 26 + Math.sin(phase * 2) * 14,
      rx: 92 * inflateU,
      ry: 112 * inflateU,
      rot: -0.14 + Math.sin(phase * 2) * 0.04,
      stripes: [COL_CORAL, COL_SUN_YELLOW, COL_SKY_BLUE, COL_LAVENDER],
      seed: 601,
    },
    {
      id: 1,
      bx: 0,
      by: -655 - tensionU * 34 + Math.cos(phase * 2) * 12,
      rx: 114 * inflateU,
      ry: 138 * inflateU,
      rot: Math.sin(phase * 2 + 1.1) * 0.035,
      stripes: [COL_ORANGE, COL_SUN_YELLOW, COL_MEADOW_LIGHT, COL_SKY_BLUE, COL_CORAL],
      seed: 602,
    },
    {
      id: 2,
      bx: 195 + tensionU * 14,
      by: -550 - tensionU * 26 + Math.sin(phase * 2 + 2.1) * 14,
      rx: 92 * inflateU,
      ry: 112 * inflateU,
      rot: 0.14 - Math.sin(phase * 2) * 0.04,
      stripes: [COL_LAVENDER, COL_SKY_BLUE, COL_MEADOW_LIGHT, COL_ORANGE],
      seed: 603,
    },
  ];

  for (let b = 0; b < balloons.length; b++) {
    const bl = balloons[b];
    const neckX = bl.bx - Math.sin(bl.rot) * (bl.ry + 18);
    const neckY = bl.by + Math.cos(bl.rot) * (bl.ry + 18);

    const slack = (1 - tensionU) * 18 * (b === 0 ? -1 : b === 2 ? 1 : 0.4);
    const midX = (anchorX + neckX) * 0.5 + slack;
    const midY = (anchorY + neckY) * 0.5 + Math.abs(slack) * 0.35;

    ctx.save();
    ctx.strokeStyle = COL_INK;
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(anchorX, anchorY);
    ctx.quadraticCurveTo(midX, midY, neckX, neckY);
    ctx.stroke();

    ctx.strokeStyle = COL_ORANGE;
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.6;
    ctx.stroke();
    ctx.restore();
  }

  for (let b = 0; b < balloons.length; b++) {
    drawRainbowCrayonBalloon(ctx, balloons[b], stepIdx);
  }

  drawTinyCrayonCottage(ctx, st12, stepIdx);

  ctx.restore();
}

export function renderCrayonShowcase(
  targetCtx: CanvasRenderingContext2D,
  w: number,
  h: number,
  elapsedSec: number
): void {
  const safeT = Number.isFinite(elapsedSec) ? elapsedSec : 0;
  const tau = ((safeT % END) + END) % END;
  const st12 = Math.floor(tau * 12) / 12;
  const stepIdx = Math.round(st12 * 12);
  const phase = (st12 / END) * TWO_PI;

  const tensionU = smoothstep(2.35, 3.05, st12) * (1 - smoothstep(6.35, 7.35, st12));
  const liftUp = easeInOutCubic(smoothstep(2.95, 4.15, st12));
  const landDown = easeInOutCubic(smoothstep(6.05, 7.65, st12));
  const altitudeU = clamp(liftUp * (1 - landDown), 0, 1);

  const preSwell = smoothstep(1.8, 3.1, st12) * 0.12;
  const descentDeflate =
    smoothstep(6.0, 6.9, st12) * (1 - smoothstep(7.2, 7.95, st12)) * 0.14;
  const inflateU = 1.0 + preSwell - descentDeflate + Math.sin(phase * 2) * 0.025;

  const exciteWindow = smoothstep(2.65, 2.85, st12) * (1 - smoothstep(3.05, 3.3, st12));
  const jitterX = Math.sin(stepIdx * 2.7) * 7 * exciteWindow;

  targetCtx.save();
  targetCtx.clearRect(0, 0, w, h);

  const scale = Math.max(w / W, h / H);
  const dx = (w - W * scale) * 0.5;
  const dy = (h - H * scale) * 0.5;
  targetCtx.translate(dx, dy);
  targetCtx.scale(scale, scale);

  const bgGrad = targetCtx.createLinearGradient(0, 0, 0, H);
  if (altitudeU > 0.01) {
    bgGrad.addColorStop(0.0, "#E0F2FE");
    bgGrad.addColorStop(0.55, "#F0F9FF");
    bgGrad.addColorStop(1.0, COL_PAPER_CREAM);
  } else {
    bgGrad.addColorStop(0.0, COL_PAPER_CREAM);
    bgGrad.addColorStop(1.0, COL_PAPER_WARM);
  }
  targetCtx.fillStyle = COL_PAPER_CREAM;
  targetCtx.fillRect(0, 0, W, H);

  targetCtx.save();
  targetCtx.globalAlpha = altitudeU;
  targetCtx.fillStyle = bgGrad;
  targetCtx.fillRect(0, 0, W, H);
  targetCtx.restore();

  if (altitudeU < 0.99) {
    targetCtx.save();
    targetCtx.globalAlpha = 1 - altitudeU;
    const warmGrad = targetCtx.createLinearGradient(0, 0, 0, H);
    warmGrad.addColorStop(0.0, COL_PAPER_CREAM);
    warmGrad.addColorStop(1.0, COL_PAPER_WARM);
    targetCtx.fillStyle = warmGrad;
    targetCtx.fillRect(0, 0, W, H);
    targetCtx.restore();
  }

  drawRadiantCrayonSun(targetCtx, st12, altitudeU);

  const cloudParallaxY = altitudeU * 480;
  for (let c = 0; c < COTTON_CLOUDS.length; c++) {
    const cl = COTTON_CLOUDS[c];
    const cx = cl.x + Math.sin(phase + c * 1.3) * cl.driftX;
    const cy = cl.y + cloudParallaxY * (0.65 + (c % 3) * 0.25);
    if (cy > -140 && cy < H + 140) {
      drawCottonCloud(targetCtx, cx, cy, cl.scale, stepIdx, cl.seed);
    }
  }

  const birdParallaxY = altitudeU * 420;
  for (let b = 0; b < CRAYON_BIRDS.length; b++) {
    const bd = CRAYON_BIRDS[b];
    const bx =
      ((((bd.x0 + bd.vx * st12 + 120) % (W + 240)) + (W + 240)) % (W + 240)) - 120;
    const by = bd.y0 + birdParallaxY + Math.sin(phase * 2 + bd.flapOff) * 18;
    if (by > -60 && by < H + 60) {
      drawCrayonBird(targetCtx, bx, by, bd.span, phase * 8 + bd.flapOff);
    }
  }

  const groundBaseY = 1615;
  const groundTopY = groundBaseY + altitudeU * 520;
  const windGust = smoothstep(2.4, 2.8, st12) * (1 - smoothstep(3.6, 4.2, st12));
  drawMeadowAndFlowers(targetCtx, st12, groundTopY, windGust);

  drawWindSpirals(targetCtx, st12);

  const houseGroundY = groundBaseY + 46;
  const houseSkyY = 1140 + Math.sin(phase * 2) * 26;
  const houseX = 540 + jitterX + Math.sin(phase) * 34 * altitudeU;
  const houseY = lerp(houseGroundY, houseSkyY, altitudeU);

  drawCottageAndBalloons(targetCtx, st12, houseX, houseY, tensionU, inflateU, altitudeU);

  const paperGrainCanvas = getPaperGrainCanvas();
  if (paperGrainCanvas) {
    targetCtx.drawImage(paperGrainCanvas, 0, 0);
  }

  targetCtx.restore();
}

const W = 1080;
const H = 1920;
const END = 8;
const TWO_PI = Math.PI * 2;

const COL_YELLOW = "#FEF08A";
const COL_YELLOW_DEEP = "#FDE047";
const COL_INK = "#18181B";
const COL_WHITE = "#FFFFFF";
const COL_MAGENTA = "#EC4899";
const COL_BLUE = "#2563EB";
const COL_CYAN = "#38BDF8";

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
const easeOutCubic = (x: number) => 1 - Math.pow(1 - clamp(x, 0, 1), 3);
const easeInOutCubic = (x: number) => {
  const t = clamp(x, 0, 1);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
};
const easeOutBack = (x: number) => {
  const t = clamp(x, 0, 1);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};

interface MangaPatterns {
  patBlueDots: CanvasPattern | null;
  patBlueDense: CanvasPattern | null;
  patMagentaDots: CanvasPattern | null;
  patYellowDots: CanvasPattern | null;
}

interface Speedline {
  angle: number;
  innerR: number;
  length: number;
  thickness: number;
  isMagenta: boolean;
  isBlue: boolean;
  pulseOffset: number;
}

interface PanelShard {
  ox: number;
  oy: number;
  vx: number;
  vy: number;
  rot0: number;
  vRot: number;
  pts: [number, number][];
  fill: string;
}

interface SkylineBuilding {
  x: number;
  w: number;
  h: number;
  hasAntenna: boolean;
  antennaH: number;
  windowCols: number;
  windowRows: number;
  tone: "blue" | "light";
}

let cachedPatterns: MangaPatterns | null = null;
let cachedSpeedlines: Speedline[] | null = null;
let cachedShards: PanelShard[] | null = null;
let cachedSkyline: SkylineBuilding[] | null = null;

function createHalftonePattern(
  ctx: CanvasRenderingContext2D,
  dotColor: string,
  spacing: number,
  dotRadius: number
): CanvasPattern | null {
  const tile = document.createElement("canvas");
  tile.width = spacing * 2;
  tile.height = spacing * 2;
  const tctx = tile.getContext("2d");
  if (!tctx) return null;
  tctx.fillStyle = dotColor;
  const pts: [number, number][] = [
    [spacing * 0.5, spacing * 0.5],
    [spacing * 1.5, spacing * 0.5],
    [spacing, spacing * 1.5],
    [0, spacing * 1.5],
    [spacing * 2, spacing * 1.5],
  ];
  for (let i = 0; i < pts.length; i++) {
    tctx.beginPath();
    tctx.arc(pts[i][0], pts[i][1], dotRadius, 0, TWO_PI);
    tctx.fill();
  }
  return ctx.createPattern(tile, "repeat");
}

function getPatterns(ctx: CanvasRenderingContext2D): MangaPatterns {
  if (typeof document === "undefined") {
    return {
      patBlueDots: null,
      patBlueDense: null,
      patMagentaDots: null,
      patYellowDots: null,
    };
  }
  if (cachedPatterns) return cachedPatterns;
  cachedPatterns = {
    patBlueDots: createHalftonePattern(ctx, "rgba(37, 99, 235, 0.24)", 16, 3.6),
    patBlueDense: createHalftonePattern(
      ctx,
      "rgba(37, 99, 235, 0.42)",
      14,
      4.4
    ),
    patMagentaDots: createHalftonePattern(
      ctx,
      "rgba(236, 72, 153, 0.26)",
      16,
      3.8
    ),
    patYellowDots: createHalftonePattern(
      ctx,
      "rgba(217, 119, 6, 0.18)",
      18,
      3.4
    ),
  };
  return cachedPatterns;
}

function getSpeedlines(): Speedline[] {
  if (cachedSpeedlines) return cachedSpeedlines;
  const rng = mulberry32(20260808);
  const arr: Speedline[] = [];
  for (let i = 0; i < 140; i++) {
    arr.push({
      angle: (i / 140) * TWO_PI + (rng() - 0.5) * 0.03,
      innerR: 130 + rng() * 260,
      length: 480 + rng() * 760,
      thickness: 2.5 + rng() * 9.5,
      isMagenta: rng() > 0.42,
      isBlue: rng() < 0.22,
      pulseOffset: rng() * TWO_PI,
    });
  }
  cachedSpeedlines = arr;
  return cachedSpeedlines;
}

function getPanelShards(): PanelShard[] {
  if (cachedShards) return cachedShards;
  const rng = mulberry32(918273);
  const arr: PanelShard[] = [];
  for (let i = 0; i < 22; i++) {
    const ang = (i / 22) * TWO_PI + (rng() - 0.5) * 0.22;
    const speed = 340 + rng() * 680;
    const size = 26 + rng() * 54;
    const pts: [number, number][] = [];
    const sides = 3 + Math.floor(rng() * 2);
    for (let v = 0; v < sides; v++) {
      const va = (v / sides) * TWO_PI + (rng() - 0.5) * 0.4;
      const vr = size * (0.65 + rng() * 0.55);
      pts.push([Math.cos(va) * vr, Math.sin(va) * vr]);
    }
    arr.push({
      ox: 540 + Math.cos(ang) * (70 + rng() * 140),
      oy: 920 + Math.sin(ang) * (70 + rng() * 140),
      vx: Math.cos(ang) * speed,
      vy: Math.sin(ang) * speed - 120,
      rot0: rng() * TWO_PI,
      vRot: (rng() - 0.5) * 14,
      pts,
      fill: i % 3 === 0 ? COL_MAGENTA : i % 3 === 1 ? COL_BLUE : COL_WHITE,
    });
  }
  cachedShards = arr;
  return cachedShards;
}

function getSkyline(): SkylineBuilding[] {
  if (cachedSkyline) return cachedSkyline;
  const rng = mulberry32(551199);
  const arr: SkylineBuilding[] = [];
  let x = -40;
  while (x < W + 80) {
    const w = 78 + Math.floor(rng() * 72);
    const h = 190 + Math.floor(rng() * 280);
    arr.push({
      x,
      w,
      h,
      hasAntenna: rng() > 0.62,
      antennaH: 30 + rng() * 45,
      windowCols: 2 + Math.floor(rng() * 3),
      windowRows: 4 + Math.floor(rng() * 5),
      tone: rng() > 0.5 ? "blue" : "light",
    });
    x += w - 8;
  }
  cachedSkyline = arr;
  return cachedSkyline;
}

function tracePoly(ctx: CanvasRenderingContext2D, pts: [number, number][]) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(pts[i][0], pts[i][1]);
  }
  ctx.closePath();
}

function drawComicPanel(
  ctx: CanvasRenderingContext2D,
  pts: [number, number][],
  fillStyle: string,
  overlayPattern: CanvasPattern | null,
  borderWidth = 9,
  shadowOffset = 14
) {
  ctx.save();
  ctx.save();
  ctx.translate(shadowOffset, shadowOffset);
  tracePoly(ctx, pts);
  ctx.fillStyle = COL_INK;
  ctx.fill();
  ctx.restore();

  tracePoly(ctx, pts);
  ctx.fillStyle = fillStyle;
  ctx.fill();

  if (overlayPattern) {
    tracePoly(ctx, pts);
    ctx.fillStyle = overlayPattern;
    ctx.fill();
  }

  tracePoly(ctx, pts);
  ctx.strokeStyle = COL_INK;
  ctx.lineWidth = borderWidth;
  ctx.lineJoin = "miter";
  ctx.miterLimit = 6;
  ctx.stroke();
  ctx.restore();
}

function drawCitySkyline(
  ctx: CanvasRenderingContext2D,
  patBlueDots: CanvasPattern | null,
  baseY: number,
  scaleY: number,
  shiftX: number,
  accentCol: string
) {
  const skylineBuildings = getSkyline();
  ctx.save();
  for (let i = 0; i < skylineBuildings.length; i++) {
    const b = skylineBuildings[i];
    const bx = (((b.x + shiftX) % (W + 160)) + (W + 160)) % (W + 160) - 80;
    const bh = b.h * scaleY;
    const by = baseY - bh;

    ctx.fillStyle = b.tone === "blue" ? "#DBEAFE" : "#EFF6FF";
    ctx.fillRect(bx, by, b.w, bh + 120);

    if (patBlueDots) {
      ctx.fillStyle = patBlueDots;
      ctx.fillRect(bx + b.w * 0.45, by, b.w * 0.55, bh + 120);
    }

    ctx.strokeStyle = COL_INK;
    ctx.lineWidth = 4;
    ctx.strokeRect(bx, by, b.w, bh + 120);

    if (b.hasAntenna) {
      ctx.beginPath();
      ctx.moveTo(bx + b.w * 0.5, by);
      ctx.lineTo(bx + b.w * 0.5, by - b.antennaH * scaleY);
      ctx.stroke();
    }

    const padX = 12;
    const padY = 16;
    const cellW = (b.w - padX * 2) / b.windowCols;
    const cellH = Math.min(26 * scaleY, (bh - padY * 2) / b.windowRows);
    for (let r = 0; r < b.windowRows; r++) {
      for (let c = 0; c < b.windowCols; c++) {
        const wx = bx + padX + c * cellW + 3;
        const wy = by + padY + r * cellH + 3;
        if (wy + cellH - 6 < baseY) {
          ctx.fillStyle = (r + c + i) % 4 === 0 ? accentCol : COL_INK;
          ctx.fillRect(
            wx,
            wy,
            Math.max(4, cellW - 7),
            Math.max(4, cellH - 7)
          );
        }
      }
    }
  }
  ctx.restore();
}

function drawMangaSpeedlines(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  innerScale: number,
  intensity: number,
  tau: number
) {
  if (intensity <= 0.01) return;
  const speedlines = getSpeedlines();
  const jitterFrame = Math.floor(tau * 24);
  ctx.save();
  ctx.translate(cx, cy);

  for (let i = 0; i < speedlines.length; i++) {
    const sl = speedlines[i];
    const pulse = 0.78 + 0.22 * Math.sin(jitterFrame * 1.9 + sl.pulseOffset);
    const r0 = sl.innerR * innerScale * pulse;
    const r1 = r0 + sl.length * (0.65 + 0.35 * intensity);
    const halfAng = (sl.thickness / Math.max(180, r0)) * 0.5 * intensity;

    ctx.fillStyle = sl.isMagenta
      ? COL_MAGENTA
      : sl.isBlue
        ? COL_BLUE
        : COL_INK;
    ctx.globalAlpha = clamp(intensity * (sl.isMagenta ? 0.92 : 0.85), 0, 1);

    ctx.beginPath();
    ctx.moveTo(Math.cos(sl.angle) * r0, Math.sin(sl.angle) * r0);
    ctx.lineTo(
      Math.cos(sl.angle - halfAng) * r1,
      Math.sin(sl.angle - halfAng) * r1
    );
    ctx.lineTo(
      Math.cos(sl.angle + halfAng) * r1,
      Math.sin(sl.angle + halfAng) * r1
    );
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawActionStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  outerR: number,
  innerR: number,
  rot: number,
  fillCol: string
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);

  ctx.save();
  ctx.translate(6, 6);
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (i / 8) * TWO_PI;
    if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fillStyle = COL_INK;
  ctx.fill();
  ctx.restore();

  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (i / 8) * TWO_PI;
    if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fillStyle = fillCol;
  ctx.fill();
  ctx.strokeStyle = COL_INK;
  ctx.lineWidth = 5;
  ctx.stroke();

  ctx.restore();
}

function drawWhooshBurst(
  ctx: CanvasRenderingContext2D,
  patMagentaDots: CanvasPattern | null,
  x: number,
  y: number,
  scale: number,
  rot: number,
  tau: number
) {
  if (scale <= 0.01) return;
  const vib = Math.sin(tau * 38) * 3;
  ctx.save();
  ctx.translate(x + vib, y - vib * 0.5);
  ctx.rotate(rot);
  ctx.scale(scale, scale);

  const spikes = 18;
  const rx = 255;
  const ry = 118;

  const traceBurst = (ox: number, oy: number) => {
    ctx.beginPath();
    for (let i = 0; i < spikes * 2; i++) {
      const a = (i / (spikes * 2)) * TWO_PI;
      const isTip = i % 2 === 0;
      const radScale = isTip ? 1.0 + 0.14 * Math.sin(i * 2.3) : 0.72;
      const px = ox + Math.cos(a) * rx * radScale;
      const py = oy + Math.sin(a) * ry * radScale;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  };

  traceBurst(12, 12);
  ctx.fillStyle = COL_INK;
  ctx.fill();

  traceBurst(0, 0);
  ctx.fillStyle = COL_WHITE;
  ctx.fill();
  if (patMagentaDots) {
    ctx.fillStyle = patMagentaDots;
    ctx.fill();
  }
  ctx.strokeStyle = COL_INK;
  ctx.lineWidth = 8;
  ctx.stroke();

  ctx.save();
  ctx.scale(0.86, 0.82);
  traceBurst(0, 0);
  ctx.strokeStyle = COL_MAGENTA;
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.restore();

  ctx.font = "900 84px 'Arial Black', Impact, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  ctx.fillStyle = COL_INK;
  ctx.fillText("WHOOSH!", 6, 8);
  ctx.fillStyle = COL_CYAN;
  ctx.fillText("WHOOSH!", -3, -3);

  const txtGrad = ctx.createLinearGradient(0, -40, 0, 40);
  txtGrad.addColorStop(0, COL_YELLOW_DEEP);
  txtGrad.addColorStop(0.55, COL_MAGENTA);
  txtGrad.addColorStop(1, "#BE185D");
  ctx.fillStyle = txtGrad;
  ctx.fillText("WHOOSH!", 0, 0);

  ctx.strokeStyle = COL_INK;
  ctx.lineWidth = 4.5;
  ctx.strokeText("WHOOSH!", 0, 0);

  ctx.restore();
}

function drawSneakerZoomPanel(
  ctx: CanvasRenderingContext2D,
  pats: MangaPatterns,
  tau: number,
  popScale: number,
  compressAmt: number
) {
  if (popScale <= 0.01) return;

  const panelPts: [number, number][] = [
    [56, 560],
    [515, 515],
    [485, 965],
    [48, 920],
  ];
  const cx = 276;
  const cy = 740;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(popScale, popScale);
  ctx.translate(-cx, -cy);

  drawComicPanel(ctx, panelPts, COL_WHITE, pats.patBlueDots, 9, 14);

  ctx.save();
  tracePoly(ctx, panelPts);
  ctx.clip();

  drawMangaSpeedlines(ctx, 285, 795, 0.45, 0.72 + compressAmt * 0.25, tau);

  ctx.fillStyle = "#E2E8F0";
  ctx.strokeStyle = COL_INK;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(20, 815);
  ctx.lineTo(395, 815);
  ctx.lineTo(420, 990);
  ctx.lineTo(20, 990);
  ctx.closePath();
  ctx.fill();
  if (pats.patBlueDense) {
    ctx.fillStyle = pats.patBlueDense;
    ctx.fill();
  }
  ctx.stroke();

  ctx.strokeStyle = COL_WHITE;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(30, 823);
  ctx.lineTo(388, 823);
  ctx.stroke();

  const squashY = 1 - compressAmt * 0.22;
  const stretchX = 1 + compressAmt * 0.16;
  const soleY = 812;

  ctx.save();
  ctx.translate(255, soleY);
  ctx.scale(stretchX, squashY);
  ctx.rotate(-0.06 - compressAmt * 0.08);

  ctx.fillStyle = COL_INK;
  ctx.beginPath();
  ctx.moveTo(-75, -185);
  ctx.lineTo(-10, -185);
  ctx.lineTo(5, -95);
  ctx.lineTo(-85, -95);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = COL_BLUE;
  ctx.strokeStyle = COL_INK;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(-92, -105);
  ctx.lineTo(-2, -105);
  ctx.quadraticCurveTo(36, -68, 118, -42);
  ctx.quadraticCurveTo(136, -24, 126, -12);
  ctx.lineTo(-96, -12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = COL_MAGENTA;
  ctx.beginPath();
  ctx.moveTo(-62, -72);
  ctx.lineTo(45, -42);
  ctx.lineTo(22, -24);
  ctx.lineTo(-74, -50);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = COL_WHITE;
  ctx.beginPath();
  ctx.moveTo(-102, -16);
  ctx.lineTo(132, -16);
  ctx.quadraticCurveTo(138, 4, 118, 4);
  ctx.lineTo(-98, 4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.restore();

  ctx.strokeStyle = COL_MAGENTA;
  ctx.lineWidth = 5;
  for (let k = 0; k < 3; k++) {
    const arcY = 835 + k * 14;
    ctx.beginPath();
    ctx.moveTo(155 - k * 14, arcY);
    ctx.lineTo(355 + k * 14, arcY);
    ctx.stroke();
  }

  ctx.fillStyle = COL_YELLOW_DEEP;
  ctx.strokeStyle = COL_INK;
  ctx.lineWidth = 5;
  ctx.fillRect(68, 566, 174, 46);
  ctx.strokeRect(68, 566, 174, 46);
  ctx.fillStyle = COL_INK;
  ctx.font = "900 26px 'Arial Black', Impact, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("TENSION!", 155, 590);

  ctx.restore();
  ctx.restore();
}

interface RunnerOpts {
  x: number;
  y: number;
  scale?: number;
  bodyAngle?: number;
  poseMode?: "crouch" | "launch" | "flip" | "land";
  posePhase?: number;
  scarfWave?: number;
}

function drawLimb(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  ang1: number,
  len1: number,
  ang2: number,
  len2: number,
  w1: number,
  w2: number,
  fillCol: string,
  shoeCol: string | null = null
) {
  const jx = x0 + Math.sin(ang1) * len1;
  const jy = y0 + Math.cos(ang1) * len1;
  const ex = jx + Math.sin(ang1 + ang2) * len2;
  const ey = jy + Math.cos(ang1 + ang2) * len2;

  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  ctx.strokeStyle = COL_INK;
  ctx.lineWidth = w1 + 10;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(jx, jy);
  ctx.stroke();

  ctx.strokeStyle = fillCol;
  ctx.lineWidth = w1;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(jx, jy);
  ctx.stroke();

  ctx.strokeStyle = COL_INK;
  ctx.lineWidth = w2 + 10;
  ctx.beginPath();
  ctx.moveTo(jx, jy);
  ctx.lineTo(ex, ey);
  ctx.stroke();

  ctx.strokeStyle = fillCol;
  ctx.lineWidth = w2;
  ctx.beginPath();
  ctx.moveTo(jx, jy);
  ctx.lineTo(ex, ey);
  ctx.stroke();

  if (shoeCol) {
    ctx.save();
    ctx.translate(ex, ey);
    ctx.rotate(-(ang1 + ang2) * 0.45);
    ctx.fillStyle = shoeCol;
    ctx.strokeStyle = COL_INK;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.roundRect(-12, -8, 42, 18, 7);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else {
    ctx.fillStyle = COL_INK;
    ctx.beginPath();
    ctx.arc(ex, ey, w2 * 0.55 + 2, 0, TWO_PI);
    ctx.fill();
  }

  ctx.restore();
}

function drawFacelessRunner(ctx: CanvasRenderingContext2D, opts: RunnerOpts) {
  const {
    x,
    y,
    scale = 1,
    bodyAngle = 0,
    poseMode = "crouch",
    posePhase = 0,
    scarfWave = 0,
  } = opts;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.rotate(bodyAngle);

  let torsoLean = 0.55;
  let hipY = 0;
  let frontThigh = 0.65;
  let frontKnee = 1.65;
  let backThigh = -0.35;
  let backKnee = 1.45;
  let frontArm = -0.5;
  let frontElbow = -0.9;
  let backArm = 1.1;
  let backElbow = -0.8;
  let headTilt = -0.25;

  if (poseMode === "crouch") {
    const coil = posePhase;
    hipY = coil * 24;
    torsoLean = 0.62 + coil * 0.28;
    frontThigh = 0.72 + coil * 0.35;
    frontKnee = 1.72 + coil * 0.42;
    backThigh = -0.28 + coil * 0.25;
    backKnee = 1.55 + coil * 0.35;
    frontArm = -0.35 - coil * 0.25;
    backArm = 1.15 + coil * 0.35;
    headTilt = -0.38 - coil * 0.15;
  } else if (poseMode === "launch") {
    torsoLean = -0.18;
    hipY = -12;
    frontThigh = -0.65;
    frontKnee = 0.85;
    backThigh = 0.55;
    backKnee = 0.32;
    frontArm = -2.25;
    frontElbow = -0.35;
    backArm = 0.65;
    backElbow = -0.4;
    headTilt = -0.3;
  } else if (poseMode === "flip") {
    const tuck = Math.sin(posePhase * Math.PI);
    torsoLean = 0.35 + tuck * 0.45;
    frontThigh = 0.45 + tuck * 0.85;
    frontKnee = 1.1 + tuck * 1.15;
    backThigh = 0.15 + tuck * 0.75;
    backKnee = 0.95 + tuck * 1.1;
    frontArm = 0.4 + tuck * 0.8;
    frontElbow = -1.2 - tuck * 0.6;
    backArm = 0.7 + tuck * 0.6;
    backElbow = -1.1;
    headTilt = 0.25 + tuck * 0.35;
  } else if (poseMode === "land") {
    const impact = posePhase;
    hipY = impact * 28;
    torsoLean = 0.52 + impact * 0.42;
    frontThigh = 0.68 + impact * 0.38;
    frontKnee = 1.65 + impact * 0.45;
    backThigh = -0.45 - impact * 0.2;
    backKnee = 1.35 + impact * 0.3;
    frontArm = 0.55 + impact * 0.45;
    frontElbow = -0.25;
    backArm = 1.25 + impact * 0.3;
    backElbow = -0.65;
    headTilt = -0.22 - impact * 0.18;
  }

  ctx.save();
  ctx.translate(0, hipY);

  const shoulderX = Math.sin(torsoLean) * 76;
  const shoulderY = -Math.cos(torsoLean) * 76;

  drawLimb(
    ctx,
    shoulderX,
    shoulderY,
    backArm,
    54,
    backElbow,
    50,
    18,
    15,
    "#27272A"
  );
  drawLimb(ctx, 0, 0, backThigh, 64, backKnee, 62, 24, 18, "#18181B", COL_BLUE);

  ctx.save();
  ctx.translate(shoulderX - 6, shoulderY + 6);
  for (let r = 0; r < 2; r++) {
    const phaseOff = r * 1.4;
    const len = r === 0 ? 135 : 105;
    const w1 = Math.sin(scarfWave + phaseOff) * 26;
    const w2 = Math.cos(scarfWave * 1.3 + phaseOff) * 34;

    ctx.fillStyle = r === 0 ? COL_MAGENTA : COL_CYAN;
    ctx.strokeStyle = COL_INK;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(0, -6 + r * 6);
    ctx.bezierCurveTo(
      -len * 0.35,
      -24 + w1,
      -len * 0.72,
      18 + w2,
      -len,
      -8 + w1 * 0.8
    );
    ctx.lineTo(-len + 10, 12 + w1 * 0.8);
    ctx.bezierCurveTo(
      -len * 0.68,
      34 + w2,
      -len * 0.32,
      -6 + w1,
      0,
      8 + r * 6
    );
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();

  ctx.save();
  ctx.rotate(torsoLean);
  ctx.fillStyle = "#18181B";
  ctx.strokeStyle = COL_INK;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(-22, 6);
  ctx.lineTo(-28, -82);
  ctx.lineTo(28, -82);
  ctx.lineTo(20, 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = COL_BLUE;
  ctx.beginPath();
  ctx.moveTo(-12, -78);
  ctx.lineTo(14, -78);
  ctx.lineTo(8, -22);
  ctx.lineTo(-10, -22);
  ctx.closePath();
  ctx.fill();

  ctx.translate(4, -92);
  ctx.rotate(headTilt);

  ctx.fillStyle = "#18181B";
  ctx.strokeStyle = COL_INK;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(0, -14, 34, Math.PI * 0.65, Math.PI * 2.25);
  ctx.quadraticCurveTo(36, 12, 14, 18);
  ctx.lineTo(-26, 16);
  ctx.quadraticCurveTo(-40, 2, -28, -24);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  const faceGrad = ctx.createLinearGradient(-10, -34, 28, 12);
  faceGrad.addColorStop(0, "#E2E8F0");
  faceGrad.addColorStop(0.65, "#94A3B8");
  faceGrad.addColorStop(1, "#38BDF8");
  ctx.fillStyle = faceGrad;
  ctx.beginPath();
  ctx.ellipse(9, -11, 18, 23, -0.15, 0, TWO_PI);
  ctx.fill();
  ctx.strokeStyle = COL_INK;
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.restore();

  drawLimb(
    ctx,
    0,
    0,
    frontThigh,
    66,
    frontKnee,
    64,
    26,
    19,
    "#27272A",
    COL_MAGENTA
  );
  drawLimb(
    ctx,
    shoulderX,
    shoulderY,
    frontArm,
    56,
    frontElbow,
    52,
    20,
    16,
    "#3F3F46"
  );

  ctx.restore();
  ctx.restore();
}

function drawComicDustPuffs(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  progress: number
) {
  if (progress <= 0.01 || progress >= 1) return;
  const alpha = 1 - smoothstep(0.55, 1.0, progress);
  const expand = easeOutCubic(progress);

  const puffs = [
    { dx: -135, dy: -18, r: 44, col: COL_WHITE },
    { dx: -85, dy: -42, r: 56, col: COL_WHITE },
    { dx: -25, dy: -22, r: 38, col: COL_CYAN },
    { dx: 45, dy: -26, r: 42, col: COL_WHITE },
    { dx: 110, dy: -45, r: 58, col: COL_WHITE },
    { dx: 165, dy: -16, r: 40, col: COL_MAGENTA },
  ];

  ctx.save();
  ctx.globalAlpha = alpha;
  for (let i = 0; i < puffs.length; i++) {
    const p = puffs[i];
    const px = cx + p.dx * (0.35 + expand * 0.95);
    const py = cy + p.dy * (0.3 + expand * 0.85) - expand * 18;
    const pr = p.r * (0.4 + expand * 0.75) * (1 - progress * 0.35);

    ctx.fillStyle = COL_INK;
    ctx.beginPath();
    ctx.arc(px + 6, py + 6, pr, 0, TWO_PI);
    ctx.fill();

    ctx.fillStyle = p.col;
    ctx.strokeStyle = COL_INK;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, TWO_PI);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

export function renderMangapopShowcase(
  targetCtx: CanvasRenderingContext2D,
  w: number,
  h: number,
  elapsedSec: number
): void {
  const safeT = Number.isFinite(elapsedSec) ? elapsedSec : 0;
  const tau = ((safeT % END) + END) % END;

  targetCtx.save();
  targetCtx.clearRect(0, 0, w, h);

  const scale = Math.max(w / W, h / H);
  const dx = (w - W * scale) * 0.5;
  const dy = (h - H * scale) * 0.5;
  targetCtx.translate(dx, dy);
  targetCtx.scale(scale, scale);

  const pats = getPatterns(targetCtx);
  const panelShards = getPanelShards();

  targetCtx.fillStyle = COL_YELLOW;
  targetCtx.fillRect(0, 0, W, H);
  if (pats.patYellowDots) {
    targetCtx.fillStyle = pats.patYellowDots;
    targetCtx.fillRect(0, 0, W, H);
  }

  targetCtx.strokeStyle = COL_INK;
  targetCtx.lineWidth = 10;
  targetCtx.strokeRect(24, 24, W - 48, H - 48);

  const zoomPop =
    easeOutBack(smoothstep(0.15, 0.75, tau)) *
    (1 - smoothstep(2.25, 2.65, tau));
  const crouchCoil = smoothstep(0.0, 2.3, tau);
  const shatterProg = clamp((tau - 2.4) / 1.15, 0, 1);
  const burstIntensity =
    smoothstep(2.35, 2.75, tau) * (1 - smoothstep(5.8, 6.5, tau));
  const airFlight =
    smoothstep(2.45, 3.1, tau) * (1 - smoothstep(6.0, 6.45, tau));
  const whooshScale =
    easeOutBack(smoothstep(3.35, 3.85, tau)) *
    (1 - smoothstep(5.75, 6.2, tau));
  const dustProg = clamp((tau - 6.2) / 1.15, 0, 1);

  const topPanelPts: [number, number][] = [
    [52, 56],
    [1028, 56],
    [1028, 535],
    [52, 625],
  ];
  drawComicPanel(targetCtx, topPanelPts, COL_WHITE, pats.patBlueDots, 9, 14);

  targetCtx.save();
  tracePoly(targetCtx, topPanelPts);
  targetCtx.clip();

  drawCitySkyline(targetCtx, pats.patBlueDots, 530, 0.88, -tau * 22, COL_CYAN);

  targetCtx.fillStyle = "#CBD5E1";
  targetCtx.strokeStyle = COL_INK;
  targetCtx.lineWidth = 8;
  targetCtx.beginPath();
  targetCtx.moveTo(30, 440);
  targetCtx.lineTo(445, 440);
  targetCtx.lineTo(445, 650);
  targetCtx.lineTo(30, 650);
  targetCtx.closePath();
  targetCtx.fill();
  if (pats.patBlueDense) {
    targetCtx.fillStyle = pats.patBlueDense;
    targetCtx.fill();
  }
  targetCtx.stroke();

  targetCtx.strokeStyle = COL_BLUE;
  targetCtx.lineWidth = 6;
  targetCtx.beginPath();
  targetCtx.moveTo(45, 448);
  targetCtx.lineTo(438, 448);
  targetCtx.stroke();

  if (tau < 2.85) {
    const launchFade = 1 - smoothstep(2.45, 2.85, tau);
    const launchLift = smoothstep(2.35, 2.85, tau) * 160;
    targetCtx.save();
    targetCtx.globalAlpha = launchFade;
    drawFacelessRunner(targetCtx, {
      x: 345 + launchLift * 0.65,
      y: 434 - launchLift,
      scale: 1.05,
      poseMode: tau < 2.38 ? "crouch" : "launch",
      posePhase: crouchCoil,
      scarfWave: tau * 7,
    });
    targetCtx.restore();
  }
  targetCtx.restore();

  const centerShrink = shatterProg > 0 ? smoothstep(2.4, 2.7, tau) : 0;
  const centerPanelPts: [number, number][] = [
    [52, 665],
    [1028, 575],
    [1028, 1285],
    [52, 1375],
  ];

  if (centerShrink < 0.95) {
    targetCtx.save();
    targetCtx.globalAlpha = 1 - centerShrink;
    drawComicPanel(
      targetCtx,
      centerPanelPts,
      COL_WHITE,
      pats.patMagentaDots,
      9,
      14
    );
    targetCtx.restore();
  }

  drawMangaSpeedlines(
    targetCtx,
    540,
    960,
    lerp(1.15, 0.65, burstIntensity),
    Math.max(0.22, burstIntensity),
    tau
  );

  if (shatterProg > 0 && shatterProg < 1) {
    const sAlpha = 1 - smoothstep(0.65, 1.0, shatterProg);
    targetCtx.save();
    targetCtx.globalAlpha = sAlpha;
    for (let i = 0; i < panelShards.length; i++) {
      const sh = panelShards[i];
      const sx = sh.ox + sh.vx * shatterProg;
      const sy =
        sh.oy + sh.vy * shatterProg + 260 * shatterProg * shatterProg;
      const srot = sh.rot0 + sh.vRot * shatterProg;

      targetCtx.save();
      targetCtx.translate(sx, sy);
      targetCtx.rotate(srot);

      targetCtx.save();
      targetCtx.translate(7, 7);
      tracePoly(targetCtx, sh.pts);
      targetCtx.fillStyle = COL_INK;
      targetCtx.fill();
      targetCtx.restore();

      tracePoly(targetCtx, sh.pts);
      targetCtx.fillStyle = sh.fill;
      targetCtx.fill();
      targetCtx.strokeStyle = COL_INK;
      targetCtx.lineWidth = 6;
      targetCtx.stroke();
      targetCtx.restore();
    }
    targetCtx.restore();
  }

  const bottomPanelPts: [number, number][] = [
    [52, 1415],
    [1028, 1325],
    [1028, 1864],
    [52, 1864],
  ];
  drawComicPanel(targetCtx, bottomPanelPts, COL_WHITE, pats.patBlueDots, 9, 14);

  targetCtx.save();
  tracePoly(targetCtx, bottomPanelPts);
  targetCtx.clip();

  drawCitySkyline(
    targetCtx,
    pats.patBlueDots,
    1840,
    0.92,
    -tau * 28 - 180,
    COL_MAGENTA
  );

  targetCtx.fillStyle = "#CBD5E1";
  targetCtx.strokeStyle = COL_INK;
  targetCtx.lineWidth = 8;
  targetCtx.beginPath();
  targetCtx.moveTo(520, 1715);
  targetCtx.lineTo(1050, 1715);
  targetCtx.lineTo(1050, 1890);
  targetCtx.lineTo(485, 1890);
  targetCtx.closePath();
  targetCtx.fill();
  if (pats.patBlueDense) {
    targetCtx.fillStyle = pats.patBlueDense;
    targetCtx.fill();
  }
  targetCtx.stroke();

  targetCtx.strokeStyle = COL_MAGENTA;
  targetCtx.lineWidth = 6;
  targetCtx.beginPath();
  targetCtx.moveTo(526, 1723);
  targetCtx.lineTo(1035, 1723);
  targetCtx.stroke();

  if (tau >= 3.2 && tau <= 6.35) {
    const shadowU = clamp((tau - 3.2) / 3.05, 0, 1);
    const shX = lerp(555, 765, shadowU);
    const shScale = lerp(0.45, 1.05, shadowU);
    targetCtx.save();
    targetCtx.translate(shX, 1714);
    targetCtx.scale(shScale, 0.24 * shScale);
    targetCtx.fillStyle = "rgba(24, 24, 27, 0.35)";
    targetCtx.beginPath();
    targetCtx.arc(0, 0, 95, 0, TWO_PI);
    targetCtx.fill();
    if (pats.patBlueDense) {
      targetCtx.fillStyle = pats.patBlueDense;
      targetCtx.fill();
    }
    targetCtx.restore();
  }

  if (tau >= 6.15) {
    const dropIn = easeOutCubic(clamp((tau - 6.15) / 0.28, 0, 1));
    const settle = clamp((tau - 6.35) / 1.1, 0, 1);
    const rx = lerp(710, 775, easeOutCubic(clamp((tau - 6.15) / 0.85, 0, 1)));
    const ry = lerp(1520, 1708, dropIn);

    drawFacelessRunner(targetCtx, {
      x: rx,
      y: ry,
      scale: 1.18,
      bodyAngle: lerp(-0.35, 0, dropIn),
      poseMode: "land",
      posePhase: 1 - settle * 0.72,
      scarfWave: tau * 7,
    });

    drawComicDustPuffs(targetCtx, 765, 1712, dustProg);
  }

  targetCtx.restore();

  drawSneakerZoomPanel(targetCtx, pats, tau, zoomPop, crouchCoil);

  drawWhooshBurst(
    targetCtx,
    pats.patMagentaDots,
    375 + Math.sin((tau - 3.4) * 2) * 18,
    890 - (tau - 3.4) * 24,
    whooshScale,
    -0.14,
    tau
  );

  if (airFlight > 0.02) {
    const starDefs = [
      { x: 165, y: 420, r: 52, col: COL_YELLOW_DEEP, spd: 2.2 },
      { x: 910, y: 540, r: 64, col: COL_CYAN, spd: -2.8 },
      { x: 150, y: 1180, r: 58, col: COL_MAGENTA, spd: 3.1 },
      { x: 925, y: 1220, r: 48, col: COL_YELLOW_DEEP, spd: -2.4 },
      { x: 830, y: 820, r: 42, col: COL_WHITE, spd: 3.6 },
    ];
    for (let s = 0; s < starDefs.length; s++) {
      const st = starDefs[s];
      const twinkle = 0.65 + 0.35 * Math.sin(tau * 14 + s * 1.9);
      drawActionStar(
        targetCtx,
        st.x,
        st.y,
        st.r * airFlight * twinkle,
        st.r * 0.34 * airFlight * twinkle,
        tau * st.spd + s,
        st.col
      );
    }
  }

  if (tau >= 2.4 && tau <= 6.24) {
    const flightU = clamp((tau - 2.4) / 3.84, 0, 1);
    const arcX = lerp(370, 715, flightU) + Math.sin(flightU * Math.PI) * 145;
    const baseLineY = lerp(420, 1520, Math.pow(flightU, 1.38));
    const parabolaLift = Math.sin(flightU * Math.PI) * 460;
    const arcY = baseLineY - parabolaLift;

    const flipU = smoothstep(3.15, 5.85, tau);
    const somersaultAngle = -0.35 + flipU * TWO_PI;
    const airScale = 1.15 + Math.sin(flightU * Math.PI) * 0.34;

    for (let ghost = 2; ghost >= 1; ghost--) {
      const gU = clamp(flightU - ghost * 0.032, 0, 1);
      const gx = lerp(370, 715, gU) + Math.sin(gU * Math.PI) * 145;
      const gy =
        lerp(420, 1520, Math.pow(gU, 1.38)) - Math.sin(gU * Math.PI) * 460;
      const gFlip = smoothstep(3.15, 5.85, 2.4 + gU * 3.84);
      targetCtx.save();
      targetCtx.globalAlpha = ghost === 1 ? 0.24 : 0.12;
      drawFacelessRunner(targetCtx, {
        x: gx,
        y: gy,
        scale: airScale * (1 - ghost * 0.04),
        bodyAngle: -0.35 + gFlip * TWO_PI,
        poseMode: gU < 0.22 ? "launch" : "flip",
        posePhase: gFlip,
        scarfWave: tau * 12 - ghost,
      });
      targetCtx.restore();
    }

    drawFacelessRunner(targetCtx, {
      x: arcX,
      y: arcY,
      scale: airScale,
      bodyAngle: somersaultAngle,
      poseMode: flightU < 0.22 ? "launch" : "flip",
      posePhase: flipU,
      scarfWave: tau * 12,
    });
  }

  let wipeProgress = 0;
  if (tau > 7.45) {
    wipeProgress = easeInOutCubic((tau - 7.45) / 0.55);
  } else if (tau < 0.35) {
    wipeProgress = 1 - easeOutCubic(tau / 0.35);
  }

  if (wipeProgress > 0.002) {
    const halfSpan = W * 0.65 * wipeProgress;
    targetCtx.save();
    targetCtx.fillStyle = COL_YELLOW;
    targetCtx.strokeStyle = COL_INK;
    targetCtx.lineWidth = 10;
    targetCtx.beginPath();
    targetCtx.moveTo(-40, -40);
    targetCtx.lineTo(halfSpan + 80, -40);
    targetCtx.lineTo(halfSpan - 80, H + 40);
    targetCtx.lineTo(-40, H + 40);
    targetCtx.closePath();
    targetCtx.fill();
    targetCtx.stroke();

    targetCtx.beginPath();
    targetCtx.moveTo(W + 40, -40);
    targetCtx.lineTo(W - halfSpan + 80, -40);
    targetCtx.lineTo(W - halfSpan - 80, H + 40);
    targetCtx.lineTo(W + 40, H + 40);
    targetCtx.closePath();
    targetCtx.fill();
    targetCtx.stroke();
    targetCtx.restore();
  }

  targetCtx.restore();
}

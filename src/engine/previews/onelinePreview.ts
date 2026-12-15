const W = 1080;
const H = 1920;
const END = 8;
const TAU = Math.PI * 2;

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
const easeInOutCubic = (x: number) => {
  const t = clamp(x, 0, 1);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
};
const easeOutCubic = (x: number) => 1 - Math.pow(1 - clamp(x, 0, 1), 3);

type LineTag =
  | "bean"
  | "cup"
  | "steam"
  | "human"
  | "cloud"
  | "wingL"
  | "wingR"
  | "birdBody"
  | "returnArc";

interface RawSegment {
  p0: [number, number];
  p1: [number, number];
  p2: [number, number];
  p3: [number, number];
  tag: LineTag;
  w: number;
}

interface SampledPoint {
  x: number;
  y: number;
  dist: number;
  tag: LineTag;
  weight: number;
  s: number;
}

let cachedPaperCanvas: HTMLCanvasElement | null = null;
let cachedBasePoints: SampledPoint[] | null = null;

function getPaperCanvas(): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;
  if (cachedPaperCanvas) return cachedPaperCanvas;

  const paperCanvas = document.createElement("canvas");
  paperCanvas.width = W;
  paperCanvas.height = H;
  const pctx = paperCanvas.getContext("2d");
  if (!pctx) return null;

  const rng = mulberry32(20260416);

  const baseGrad = pctx.createLinearGradient(0, 0, W, H);
  baseGrad.addColorStop(0, "#FCFBF8");
  baseGrad.addColorStop(0.5, "#FAF8F4");
  baseGrad.addColorStop(1, "#F5F1E8");
  pctx.fillStyle = baseGrad;
  pctx.fillRect(0, 0, W, H);

  const vig = pctx.createRadialGradient(
    W * 0.5,
    H * 0.48,
    320,
    W * 0.5,
    H * 0.5,
    1180
  );
  vig.addColorStop(0, "rgba(250, 248, 244, 0)");
  vig.addColorStop(1, "rgba(226, 217, 200, 0.42)");
  pctx.fillStyle = vig;
  pctx.fillRect(0, 0, W, H);

  for (let i = 0; i < 4200; i++) {
    const x = rng() * W;
    const y = rng() * H;
    const r = 0.6 + rng() * 1.4;
    const warm = rng() > 0.45;
    pctx.fillStyle = warm
      ? `rgba(196, 182, 160, ${(0.04 + rng() * 0.06).toFixed(3)})`
      : `rgba(255, 255, 255, ${(0.12 + rng() * 0.16).toFixed(3)})`;
    pctx.beginPath();
    pctx.arc(x, y, r, 0, TAU);
    pctx.fill();
  }

  pctx.lineCap = "round";
  for (let i = 0; i < 360; i++) {
    const x = rng() * W;
    const y = rng() * H;
    const ang = rng() * TAU;
    const len = 8 + rng() * 24;
    const bend = (rng() - 0.5) * 8;
    const mx = x + Math.cos(ang) * (len * 0.5) - Math.sin(ang) * bend;
    const my = y + Math.sin(ang) * (len * 0.5) + Math.cos(ang) * bend;
    const ex = x + Math.cos(ang) * len;
    const ey = y + Math.sin(ang) * len;
    pctx.strokeStyle =
      rng() > 0.5 ? "rgba(185, 170, 148, 0.085)" : "rgba(255, 253, 249, 0.25)";
    pctx.lineWidth = 0.8 + rng() * 0.9;
    pctx.beginPath();
    pctx.moveTo(x, y);
    pctx.quadraticCurveTo(mx, my, ex, ey);
    pctx.stroke();
  }

  cachedPaperCanvas = paperCanvas;
  return cachedPaperCanvas;
}

function evalCubic(
  p0: [number, number],
  p1: [number, number],
  p2: [number, number],
  p3: [number, number],
  u: number
) {
  const inv = 1 - u;
  const inv2 = inv * inv;
  const u2 = u * u;
  const b0 = inv2 * inv;
  const b1 = 3 * inv2 * u;
  const b2 = 3 * inv * u2;
  const b3 = u2 * u;
  return {
    x: b0 * p0[0] + b1 * p1[0] + b2 * p2[0] + b3 * p3[0],
    y: b0 * p0[1] + b1 * p1[1] + b2 * p2[1] + b3 * p3[1],
  };
}

const RAW_SEGMENTS: RawSegment[] = [
  { p0: [536, 1546], p1: [484, 1538], p2: [474, 1466], p3: [516, 1430], tag: "bean", w: 1.05 },
  { p0: [516, 1430], p1: [554, 1398], p2: [604, 1434], p3: [592, 1492], tag: "bean", w: 1.15 },
  { p0: [592, 1492], p1: [584, 1528], p2: [558, 1548], p3: [536, 1546], tag: "bean", w: 1.0 },
  { p0: [536, 1546], p1: [524, 1512], p2: [558, 1474], p3: [544, 1424], tag: "bean", w: 0.9 },

  { p0: [544, 1424], p1: [536, 1390], p2: [415, 1384], p3: [382, 1364], tag: "cup", w: 0.95 },
  { p0: [382, 1364], p1: [364, 1352], p2: [430, 1344], p3: [540, 1344], tag: "cup", w: 1.15 },
  { p0: [540, 1344], p1: [646, 1344], p2: [708, 1352], p3: [688, 1364], tag: "cup", w: 1.05 },
  { p0: [688, 1364], p1: [656, 1378], p2: [648, 1298], p3: [652, 1206], tag: "cup", w: 1.15 },
  { p0: [652, 1206], p1: [718, 1202], p2: [722, 1296], p3: [648, 1292], tag: "cup", w: 1.0 },
  { p0: [648, 1292], p1: [646, 1244], p2: [656, 1196], p3: [644, 1192], tag: "cup", w: 0.9 },
  { p0: [644, 1192], p1: [586, 1180], p2: [494, 1180], p3: [436, 1192], tag: "cup", w: 1.05 },
  { p0: [436, 1192], p1: [426, 1262], p2: [444, 1336], p3: [538, 1342], tag: "cup", w: 1.2 },
  { p0: [538, 1342], p1: [614, 1340], p2: [634, 1272], p3: [626, 1206], tag: "cup", w: 0.85 },
  { p0: [626, 1206], p1: [584, 1216], p2: [502, 1216], p3: [462, 1204], tag: "cup", w: 0.85 },

  { p0: [462, 1204], p1: [442, 1152], p2: [524, 1134], p3: [506, 1082], tag: "steam", w: 0.9 },
  { p0: [506, 1082], p1: [490, 1036], p2: [432, 1054], p3: [446, 1012], tag: "steam", w: 0.85 },
  { p0: [446, 1012], p1: [460, 972], p2: [528, 968], p3: [504, 916], tag: "steam", w: 0.92 },

  { p0: [504, 916], p1: [480, 874], p2: [364, 948], p3: [358, 1072], tag: "human", w: 1.05 },
  { p0: [358, 1072], p1: [352, 1188], p2: [378, 1316], p3: [434, 1324], tag: "human", w: 1.15 },
  { p0: [434, 1324], p1: [466, 1328], p2: [472, 1304], p3: [440, 1296], tag: "human", w: 0.9 },
  { p0: [440, 1296], p1: [474, 1294], p2: [476, 1272], p3: [438, 1268], tag: "human", w: 0.88 },
  { p0: [438, 1268], p1: [392, 1262], p2: [388, 1120], p3: [416, 1016], tag: "human", w: 1.05 },
  { p0: [416, 1016], p1: [432, 956], p2: [468, 926], p3: [462, 888], tag: "human", w: 1.18 },
  { p0: [462, 888], p1: [458, 864], p2: [472, 846], p3: [456, 822], tag: "human", w: 1.12 },
  { p0: [456, 822], p1: [438, 794], p2: [426, 748], p3: [382, 728], tag: "human", w: 1.22 },
  { p0: [382, 728], p1: [318, 702], p2: [268, 764], p3: [294, 846], tag: "human", w: 1.1 },
  { p0: [294, 846], p1: [314, 908], p2: [358, 878], p3: [344, 796], tag: "human", w: 0.92 },

  { p0: [344, 796], p1: [330, 712], p2: [368, 636], p3: [446, 616], tag: "cloud", w: 0.95 },
  { p0: [446, 616], p1: [516, 598], p2: [528, 654], p3: [476, 658], tag: "cloud", w: 0.88 },
  { p0: [476, 658], p1: [428, 662], p2: [442, 578], p3: [522, 548], tag: "cloud", w: 0.96 },

  { p0: [522, 548], p1: [476, 488], p2: [356, 396], p3: [262, 344], tag: "wingL", w: 1.25 },
  { p0: [262, 344], p1: [338, 418], p2: [432, 474], p3: [518, 488], tag: "wingL", w: 1.15 },
  { p0: [518, 488], p1: [548, 492], p2: [566, 456], p3: [596, 444], tag: "birdBody", w: 1.2 },
  { p0: [596, 444], p1: [574, 464], p2: [576, 482], p3: [604, 494], tag: "birdBody", w: 1.05 },
  { p0: [604, 494], p1: [684, 434], p2: [776, 354], p3: [856, 312], tag: "wingR", w: 1.28 },
  { p0: [856, 312], p1: [792, 392], p2: [704, 468], p3: [612, 518], tag: "wingR", w: 1.12 },
  { p0: [612, 518], p1: [568, 540], p2: [524, 572], p3: [484, 608], tag: "birdBody", w: 1.0 },
  { p0: [484, 608], p1: [534, 588], p2: [586, 566], p3: [636, 564], tag: "birdBody", w: 0.95 },

  { p0: [636, 564], p1: [768, 562], p2: [854, 780], p3: [834, 1040], tag: "returnArc", w: 0.92 },
  { p0: [834, 1040], p1: [814, 1300], p2: [724, 1528], p3: [536, 1546], tag: "returnArc", w: 1.02 },
];

function getBasePoints(): SampledPoint[] {
  if (cachedBasePoints) return cachedBasePoints;
  const SAMPLES_PER_SEG = 36;
  const pts: SampledPoint[] = [];
  let totalLen = 0;
  let prevX = RAW_SEGMENTS[0].p0[0];
  let prevY = RAW_SEGMENTS[0].p0[1];

  for (let s = 0; s < RAW_SEGMENTS.length; s++) {
    const seg = RAW_SEGMENTS[s];
    const prevW = s > 0 ? RAW_SEGMENTS[s - 1].w : seg.w;
    const nextW = s < RAW_SEGMENTS.length - 1 ? RAW_SEGMENTS[s + 1].w : seg.w;
    const startStep = s === 0 ? 0 : 1;

    for (let k = startStep; k <= SAMPLES_PER_SEG; k++) {
      const u = k / SAMPLES_PER_SEG;
      const pt = evalCubic(seg.p0, seg.p1, seg.p2, seg.p3, u);
      const segDist = Math.hypot(pt.x - prevX, pt.y - prevY);
      totalLen += segDist;

      const wBlend =
        u < 0.5
          ? lerp(prevW, seg.w, u * 2)
          : lerp(seg.w, nextW, (u - 0.5) * 2);

      pts.push({
        x: pt.x,
        y: pt.y,
        dist: totalLen,
        tag: seg.tag,
        weight: wBlend,
        s: 0,
      });

      prevX = pt.x;
      prevY = pt.y;
    }
  }

  for (let i = 0; i < pts.length; i++) {
    pts[i].s = totalLen > 0 ? pts[i].dist / totalLen : 0;
  }

  cachedBasePoints = pts;
  return cachedBasePoints;
}

function getAnimatedPoint(pt: SampledPoint, t: number) {
  const phase = (t / END) * TAU;
  let x = pt.x;
  let y = pt.y;

  const breathY = Math.sin(phase) * 5;
  y += breathY;

  if (pt.tag === "steam") {
    const hFactor = clamp((1204 - pt.y) / 290, 0, 1);
    x += Math.sin(phase * 2 + pt.y * 0.025) * 11 * hFactor;
    y += Math.cos(phase * 2 + pt.x * 0.02) * 3 * hFactor;
  } else if (pt.tag === "human") {
    const headFactor = clamp((1050 - pt.y) / 340, 0, 1);
    x += Math.sin(phase - 0.5) * 5 * headFactor;
    y += Math.cos(phase - 0.5) * 3 * headFactor;
  } else if (pt.tag === "cloud") {
    x += Math.sin(phase + 0.4) * 7;
    y += Math.cos(phase * 2) * 4;
  } else if (
    pt.tag === "wingL" ||
    pt.tag === "wingR" ||
    pt.tag === "birdBody"
  ) {
    const hoverY = Math.sin(phase * 2 - 0.8) * 12;
    const hoverX = Math.cos(phase - 0.4) * 8;
    y += hoverY;
    x += hoverX;

    const shoulderX = 562;
    const shoulderY = 492;
    const flapWave = Math.sin(phase * 4 - 0.6);

    if (pt.tag === "wingL") {
      const span = clamp((shoulderX - pt.x) / 300, 0, 1);
      const bend = Math.pow(span, 1.45);
      y += flapWave * 68 * bend - Math.abs(flapWave) * 10 * bend;
      x += Math.abs(flapWave) * 18 * bend;
    } else if (pt.tag === "wingR") {
      const span = clamp((pt.x - shoulderX) / 294, 0, 1);
      const bend = Math.pow(span, 1.45);
      y += flapWave * 74 * bend - Math.abs(flapWave) * 10 * bend;
      x -= Math.abs(flapWave) * 20 * bend;
    } else {
      const bodyDist = Math.hypot(pt.x - shoulderX, pt.y - shoulderY) / 120;
      y -= flapWave * 7 * clamp(bodyDist, 0, 1);
    }
  } else if (pt.tag === "returnArc") {
    const arcFactor = clamp((1546 - pt.y) / 982, 0, 1);
    const smoothBridge = arcFactor * arcFactor * (3 - 2 * arcFactor);
    const hoverY = Math.sin(phase * 2 - 0.8) * 12;
    const hoverX = Math.cos(phase - 0.4) * 8;
    x +=
      hoverX * smoothBridge +
      Math.sin(phase * 2 + pt.y * 0.008) *
        8 *
        Math.sin(arcFactor * Math.PI);
    y += hoverY * smoothBridge;
  }

  return { x, y, weight: pt.weight, s: pt.s };
}

function drawOrganicAmberWashes(ctx: CanvasRenderingContext2D, t: number) {
  const phase = (t / END) * TAU;
  const birdPhaseShift =
    smoothstep(3.4, 5.2, t) * (1 - smoothstep(6.5, 7.9, t));

  const blobs = [
    {
      cx: 585 + Math.cos(phase) * 34,
      cy: lerp(460, 415, birdPhaseShift) + Math.sin(phase) * 26,
      rx: lerp(185, 255, birdPhaseShift),
      ry: lerp(165, 225, birdPhaseShift),
      rot: phase * 0.5 + 0.3,
      alpha: lerp(0.065, 0.13, birdPhaseShift),
      seed: 11,
      color: "217, 119, 6",
    },
    {
      cx: 410 + Math.sin(phase + 1.1) * 28,
      cy: 910 + Math.cos(phase + 0.7) * 32,
      rx: 235,
      ry: 280,
      rot: -phase * 0.5 + 0.8,
      alpha: 0.095,
      seed: 27,
      color: "217, 119, 6",
    },
    {
      cx: 545 + Math.cos(phase + 2.2) * 24,
      cy: 1355 + Math.sin(phase + 1.6) * 20,
      rx: 215,
      ry: 175,
      rot: phase * 0.5 - 0.5,
      alpha: 0.105,
      seed: 43,
      color: "194, 98, 12",
    },
    {
      cx: 720 + Math.sin(phase * 2) * 30,
      cy: lerp(680, 560, birdPhaseShift) + Math.cos(phase) * 24,
      rx: 120,
      ry: 110,
      rot: -phase,
      alpha: 0.075,
      seed: 59,
      color: "234, 138, 30",
    },
  ];

  ctx.save();
  for (let b = 0; b < blobs.length; b++) {
    const blob = blobs[b];
    ctx.save();
    ctx.translate(blob.cx, blob.cy);
    ctx.rotate(blob.rot);

    for (let layer = 0; layer < 2; layer++) {
      const scale = layer === 0 ? 1.06 : 0.84;
      const layerAlpha = layer === 0 ? blob.alpha * 0.55 : blob.alpha * 0.75;
      const pts: { x: number; y: number }[] = [];
      const lobes = 12;

      for (let i = 0; i < lobes; i++) {
        const ang = (i / lobes) * TAU;
        const wobble =
          1 +
          0.11 * Math.sin(ang * 3 + phase + blob.seed) +
          0.07 * Math.cos(ang * 2 - phase * 2 + blob.seed * 0.7);
        pts.push({
          x: Math.cos(ang) * blob.rx * scale * wobble,
          y: Math.sin(ang) * blob.ry * scale * wobble,
        });
      }

      ctx.fillStyle = `rgba(${blob.color}, ${layerAlpha.toFixed(4)})`;
      ctx.beginPath();
      for (let i = 0; i < lobes; i++) {
        const curr = pts[i];
        const next = pts[(i + 1) % lobes];
        const midX = (curr.x + next.x) * 0.5;
        const midY = (curr.y + next.y) * 0.5;
        if (i === 0) {
          const prev = pts[lobes - 1];
          ctx.moveTo((prev.x + curr.x) * 0.5, (prev.y + curr.y) * 0.5);
        }
        ctx.quadraticCurveTo(curr.x, curr.y, midX, midY);
      }
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();
  }
  ctx.restore();
}

function getStrokeWindow(t: number) {
  let sStart = 0.0;
  let sEnd = 0.04;

  if (t < 2.5) {
    const u = easeInOutCubic(t / 2.5);
    sEnd = lerp(0.04, 0.43, u);
  } else if (t < 3.8) {
    const u = easeInOutCubic((t - 2.5) / 1.3);
    sEnd = lerp(0.43, 0.62, u);
  } else if (t < 6.4) {
    const drawBird = easeOutCubic(clamp((t - 3.8) / 1.35, 0, 1));
    sEnd = lerp(0.62, 0.89, drawBird);
  } else if (t < 7.05) {
    const u = easeInOutCubic((t - 6.4) / 0.65);
    sEnd = lerp(0.89, 1.0, u);
  } else {
    const u = easeInOutCubic((t - 7.05) / 0.95);
    sStart = lerp(0.0, 0.96, u);
    sEnd = 1.0;
  }

  return { sStart, sEnd };
}

function drawContinuousOneLine(
  ctx: CanvasRenderingContext2D,
  t: number,
  sStart: number,
  sEnd: number
) {
  if (sEnd <= sStart + 0.0005) return;

  const basePoints = getBasePoints();
  const activePts: { x: number; y: number; weight: number; s: number }[] = [];
  const total = basePoints.length;

  for (let i = 0; i < total; i++) {
    const bp = basePoints[i];
    if (bp.s >= sStart && bp.s <= sEnd) {
      activePts.push(getAnimatedPoint(bp, t));
    }
  }

  if (activePts.length < 2) return;

  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  ctx.strokeStyle = "rgba(28, 25, 23, 0.075)";
  ctx.lineWidth = 7.5;
  ctx.beginPath();
  ctx.moveTo(activePts[0].x + 3, activePts[0].y + 5);
  for (let i = 1; i < activePts.length - 1; i++) {
    const xc = (activePts[i].x + activePts[i + 1].x) * 0.5 + 3;
    const yc = (activePts[i].y + activePts[i + 1].y) * 0.5 + 5;
    ctx.quadraticCurveTo(activePts[i].x + 3, activePts[i].y + 5, xc, yc);
  }
  const lastP = activePts[activePts.length - 1];
  ctx.lineTo(lastP.x + 3, lastP.y + 5);
  ctx.stroke();

  ctx.strokeStyle = "#1C1917";
  ctx.lineWidth = 5.4;
  ctx.beginPath();
  ctx.moveTo(activePts[0].x, activePts[0].y);
  for (let i = 1; i < activePts.length - 1; i++) {
    const xc = (activePts[i].x + activePts[i + 1].x) * 0.5;
    const yc = (activePts[i].y + activePts[i + 1].y) * 0.5;
    ctx.quadraticCurveTo(activePts[i].x, activePts[i].y, xc, yc);
  }
  ctx.lineTo(lastP.x, lastP.y);
  ctx.stroke();

  ctx.strokeStyle = "rgba(28, 25, 23, 0.45)";
  ctx.lineWidth = 7.2;
  let inHeavy = false;
  ctx.beginPath();
  for (let i = 0; i < activePts.length - 1; i++) {
    const p0 = activePts[i];
    const p1 = activePts[i + 1];
    if (p0.weight > 1.08) {
      if (!inHeavy) {
        ctx.moveTo(p0.x, p0.y);
        inHeavy = true;
      }
      ctx.lineTo(p1.x, p1.y);
    } else {
      inHeavy = false;
    }
  }
  ctx.stroke();

  const tip = t < 7.05 ? lastP : activePts[0];
  ctx.fillStyle = "#1C1917";
  ctx.beginPath();
  ctx.arc(tip.x, tip.y, 4.2, 0, TAU);
  ctx.fill();

  const nibHalo = ctx.createRadialGradient(
    tip.x,
    tip.y,
    2,
    tip.x,
    tip.y,
    26
  );
  nibHalo.addColorStop(0, "rgba(217, 119, 6, 0.26)");
  nibHalo.addColorStop(1, "rgba(217, 119, 6, 0)");
  ctx.fillStyle = nibHalo;
  ctx.beginPath();
  ctx.arc(tip.x, tip.y, 26, 0, TAU);
  ctx.fill();

  ctx.restore();
}

export function renderOnelineShowcase(
  targetCtx: CanvasRenderingContext2D,
  w: number,
  h: number,
  elapsedSec: number
): void {
  const safeT = Number.isFinite(elapsedSec) ? elapsedSec : 0;
  const t = ((safeT % END) + END) % END;

  targetCtx.save();
  targetCtx.clearRect(0, 0, w, h);

  const scale = Math.max(w / W, h / H);
  const dx = (w - W * scale) * 0.5;
  const dy = (h - H * scale) * 0.5;
  targetCtx.translate(dx, dy);
  targetCtx.scale(scale, scale);

  const paperCanvas = getPaperCanvas();
  if (paperCanvas) {
    targetCtx.drawImage(paperCanvas, 0, 0);
  } else {
    targetCtx.fillStyle = "#FAF8F4";
    targetCtx.fillRect(0, 0, W, H);
  }

  drawOrganicAmberWashes(targetCtx, t);
  const { sStart, sEnd } = getStrokeWindow(t);
  drawContinuousOneLine(targetCtx, t, sStart, sEnd);

  targetCtx.restore();
}

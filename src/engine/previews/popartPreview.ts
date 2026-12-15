// Faithful port of pop_art_sunburst_d0278763.html
// "Secangkir Espresso Pagi" — Pop Art Sunburst Comic, 1080x1920, 24fps snappy, 8s loop

const W = 1080;
const H = 1920;
const DURATION = 8;
const FPS = 24;

const COL = {
  cream: "#FFF3D1",
  yellow: "#FACC15",
  red: "#EF4444",
  white: "#FFFFFF",
  ink: "#111827",
  coffeeDark: "#3B1E10",
  coffeeMid: "#6F3B1E",
  coffeeCrema: "#C87D44",
} as const;

function hash32(n: number): number {
  let h = (n ^ 0x9e3779b9) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}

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

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function easeOutBack(x: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

function easeInCubic(x: number): number {
  return x * x * x;
}

function easeInOutCubic(x: number): number {
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

interface Halftones {
  halftonePattern: CanvasPattern | null;
  redHalftonePattern: CanvasPattern | null;
}

let cachedHalftones: Halftones | null = null;

function getHalftones(ctx: CanvasRenderingContext2D): Halftones {
  if (cachedHalftones) return cachedHalftones;
  if (typeof document === "undefined") {
    return { halftonePattern: null, redHalftonePattern: null };
  }

  const halftoneCanvas = document.createElement("canvas");
  halftoneCanvas.width = 24;
  halftoneCanvas.height = 24;
  const hCtx = halftoneCanvas.getContext("2d");
  if (hCtx) {
    hCtx.fillStyle = COL.ink;
    hCtx.beginPath();
    hCtx.arc(6, 6, 3.1, 0, Math.PI * 2);
    hCtx.arc(18, 18, 3.1, 0, Math.PI * 2);
    hCtx.fill();
  }

  const redHalftoneCanvas = document.createElement("canvas");
  redHalftoneCanvas.width = 22;
  redHalftoneCanvas.height = 22;
  const rhCtx = redHalftoneCanvas.getContext("2d");
  if (rhCtx) {
    rhCtx.fillStyle = COL.red;
    rhCtx.beginPath();
    rhCtx.arc(5.5, 5.5, 2.8, 0, Math.PI * 2);
    rhCtx.arc(16.5, 16.5, 2.8, 0, Math.PI * 2);
    rhCtx.fill();
  }

  cachedHalftones = {
    halftonePattern: ctx.createPattern(halftoneCanvas, "repeat"),
    redHalftonePattern: ctx.createPattern(redHalftoneCanvas, "repeat"),
  };
  return cachedHalftones;
}

function drawCornerHalftones(ctx: CanvasRenderingContext2D, invertMode: boolean) {
  const corners = [
    { cx: 56, cy: 56 },
    { cx: W - 56, cy: 56 },
    { cx: 56, cy: H - 56 },
    { cx: W - 56, cy: H - 56 },
  ];
  const spacing = 24;
  const maxDist = 360;
  ctx.fillStyle = invertMode ? COL.white : COL.ink;

  for (let c = 0; c < corners.length; c++) {
    const { cx, cy } = corners[c];
    const xStart = cx < W / 2 ? 48 : W - 48 - maxDist;
    const yStart = cy < H / 2 ? 48 : H - 48 - maxDist;
    for (let x = xStart; x <= xStart + maxDist; x += spacing) {
      for (let y = yStart; y <= yStart + maxDist; y += spacing) {
        const dist = Math.hypot(x - cx, y - cy);
        if (dist < maxDist) {
          const r = clamp((1 - dist / maxDist) * 7.5, 1.2, 7.5);
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }
}

function drawSunburst(
  ctx: CanvasRenderingContext2D,
  st: number,
  mode: "sleepy" | "impact1" | "impact2" | "energetic"
) {
  const cx = W * 0.5;
  const cy = H * 0.54;
  const numRays = 24;
  const stepAngle = (Math.PI * 2) / numRays;
  const baseRot = (st / DURATION) * (stepAngle * 4);
  const radius = 1400;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(baseRot);

  for (let i = 0; i < numRays; i++) {
    const a0 = i * stepAngle;
    const a1 = a0 + stepAngle;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a0) * radius, Math.sin(a0) * radius);
    ctx.lineTo(Math.cos(a1) * radius, Math.sin(a1) * radius);
    ctx.closePath();

    if (mode === "impact1") {
      ctx.fillStyle = i % 2 === 0 ? COL.ink : COL.white;
    } else if (mode === "impact2") {
      ctx.fillStyle = i % 2 === 0 ? COL.red : COL.yellow;
    } else if (mode === "energetic") {
      ctx.fillStyle = i % 2 === 0 ? COL.yellow : COL.red;
    } else {
      ctx.fillStyle = i % 2 === 0 ? COL.cream : COL.yellow;
    }
    ctx.fill();

    if (mode === "energetic" || mode === "impact2") {
      ctx.lineWidth = 4;
      ctx.strokeStyle = COL.ink;
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawComicTable(
  ctx: CanvasRenderingContext2D,
  halftones: Halftones,
  tableY: number,
  bounceOffset: number,
  invertMode: boolean
) {
  const topY = tableY + bounceOffset;

  ctx.fillStyle = invertMode ? COL.red : COL.ink;
  ctx.fillRect(40, topY + 28, W - 80, H - topY);

  ctx.fillStyle = invertMode ? COL.white : COL.cream;
  ctx.fillRect(40, topY, W - 80, H - topY);

  ctx.save();
  ctx.beginPath();
  ctx.rect(40, topY + 46, W - 80, H - topY);
  const pat = invertMode ? halftones.redHalftonePattern : halftones.halftonePattern;
  if (pat) {
    ctx.fillStyle = pat;
    ctx.fill();
  }
  ctx.restore();

  ctx.fillStyle = invertMode ? COL.yellow : COL.red;
  ctx.fillRect(40, topY, W - 80, 34);

  ctx.lineWidth = 8;
  ctx.strokeStyle = COL.ink;
  ctx.strokeRect(40, topY, W - 80, H - topY + 20);
  ctx.beginPath();
  ctx.moveTo(40, topY + 34);
  ctx.lineTo(W - 40, topY + 34);
  ctx.stroke();
}

function drawStarburst(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  points: number,
  rot: number,
  fill: string,
  stroke: string,
  shadowOffset: number
) {
  function traceStar(ox: number, oy: number) {
    ctx.beginPath();
    const total = points * 2;
    for (let i = 0; i < total; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const ang = rot + (i * Math.PI) / points;
      const px = cx + ox + Math.cos(ang) * r;
      const py = cy + oy + Math.sin(ang) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }

  if (shadowOffset > 0) {
    traceStar(shadowOffset, shadowOffset);
    ctx.fillStyle = COL.ink;
    ctx.fill();
  }

  traceStar(0, 0);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 8;
  ctx.lineJoin = "miter";
  ctx.strokeStyle = stroke;
  ctx.stroke();
}

function drawEspressoCup(
  ctx: CanvasRenderingContext2D,
  halftones: Halftones,
  opts: {
    x: number;
    y: number;
    scaleX: number;
    scaleY: number;
    tilt: number;
    cupFill: string;
    saucerFill: string;
    invertMode: boolean;
    energyLevel: number;
  }
) {
  const { x, y, scaleX, scaleY, tilt, cupFill, saucerFill, invertMode, energyLevel } = opts;

  const shadowScale = clamp(1 - Math.max(0, (1240 - y) / 500), 0.35, 1.05);
  ctx.save();
  ctx.translate(x + 14, 1266);
  ctx.scale(shadowScale, shadowScale);
  ctx.fillStyle = COL.ink;
  ctx.beginPath();
  ctx.ellipse(0, 0, 210, 34, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.scale(scaleX, scaleY);

  const inkCol = COL.ink;
  const mainCup = invertMode ? COL.white : cupFill;
  const mainSaucer = invertMode ? COL.yellow : saucerFill;

  ctx.fillStyle = inkCol;
  ctx.beginPath();
  ctx.ellipse(14, 14, 215, 48, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = mainSaucer;
  ctx.beginPath();
  ctx.ellipse(0, 0, 215, 48, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 8;
  ctx.strokeStyle = inkCol;
  ctx.stroke();

  ctx.fillStyle = COL.cream;
  ctx.beginPath();
  ctx.ellipse(0, -4, 132, 24, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.stroke();

  ctx.save();
  ctx.lineWidth = 34;
  ctx.lineCap = "round";
  ctx.strokeStyle = inkCol;
  ctx.beginPath();
  ctx.arc(146, -112, 56, -Math.PI * 0.48, Math.PI * 0.48);
  ctx.stroke();

  ctx.lineWidth = 38;
  ctx.strokeStyle = inkCol;
  ctx.beginPath();
  ctx.arc(134, -122, 56, -Math.PI * 0.48, Math.PI * 0.48);
  ctx.stroke();

  ctx.lineWidth = 22;
  ctx.strokeStyle = mainCup;
  ctx.beginPath();
  ctx.arc(134, -122, 56, -Math.PI * 0.48, Math.PI * 0.48);
  ctx.stroke();
  ctx.restore();

  function traceCupBody(ox: number, oy: number) {
    ctx.beginPath();
    ctx.moveTo(-148 + ox, -210 + oy);
    ctx.lineTo(148 + ox, -210 + oy);
    ctx.bezierCurveTo(148 + ox, -52 + oy, 98 + ox, -6 + oy, 0 + ox, -6 + oy);
    ctx.bezierCurveTo(-98 + ox, -6 + oy, -148 + ox, -52 + oy, -148 + ox, -210 + oy);
    ctx.closePath();
  }

  traceCupBody(16, 14);
  ctx.fillStyle = inkCol;
  ctx.fill();

  traceCupBody(0, 0);
  ctx.fillStyle = mainCup;
  ctx.fill();

  ctx.save();
  traceCupBody(0, 0);
  ctx.clip();
  if (halftones.halftonePattern) {
    ctx.fillStyle = halftones.halftonePattern;
    ctx.beginPath();
    ctx.moveTo(35, -220);
    ctx.lineTo(165, -220);
    ctx.lineTo(165, 10);
    ctx.lineTo(10, 10);
    ctx.bezierCurveTo(60, -65, 65, -140, 35, -220);
    ctx.closePath();
    ctx.fill();
  }

  ctx.fillStyle = COL.white;
  ctx.beginPath();
  ctx.roundRect(-116, -182, 26, 112, 13);
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = inkCol;
  ctx.stroke();

  ctx.fillStyle = energyLevel > 0.5 ? COL.yellow : COL.cream;
  ctx.fillRect(-155, -118, 310, 26);
  ctx.lineWidth = 6;
  ctx.strokeStyle = inkCol;
  ctx.strokeRect(-155, -118, 310, 26);
  ctx.restore();

  traceCupBody(0, 0);
  ctx.lineWidth = 8;
  ctx.strokeStyle = inkCol;
  ctx.stroke();

  ctx.fillStyle = COL.white;
  ctx.beginPath();
  ctx.ellipse(0, -210, 148, 34, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 8;
  ctx.strokeStyle = inkCol;
  ctx.stroke();

  ctx.fillStyle = COL.coffeeDark;
  ctx.beginPath();
  ctx.ellipse(0, -206, 130, 25, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = COL.coffeeCrema;
  ctx.beginPath();
  ctx.ellipse(-12, -205, 96, 15, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.lineWidth = 5;
  ctx.strokeStyle = inkCol;
  ctx.beginPath();
  ctx.ellipse(0, -206, 130, 25, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();
}

function drawSleepySteam(
  ctx: CanvasRenderingContext2D,
  st: number,
  alpha: number,
  baseX: number,
  baseY: number
) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = alpha;

  const drift = Math.sin(st * Math.PI * 2) * 14;
  const bob = Math.cos(st * Math.PI * 2) * 10;
  const cx = baseX + drift;
  const cy = baseY + bob;

  function traceSteamQ(ox: number, oy: number) {
    ctx.beginPath();
    ctx.moveTo(cx - 28 + ox, cy - 95 + oy);
    ctx.bezierCurveTo(cx - 45 + ox, cy - 165 + oy, cx + 55 + ox, cy - 175 + oy, cx + 55 + ox, cy - 105 + oy);
    ctx.bezierCurveTo(cx + 55 + ox, cy - 62 + oy, cx + 6 + ox, cy - 58 + oy, cx + 8 + ox, cy - 22 + oy);
    ctx.lineTo(cx - 18 + ox, cy - 22 + oy);
    ctx.bezierCurveTo(cx - 22 + ox, cy - 68 + oy, cx + 24 + ox, cy - 72 + oy, cx + 24 + ox, cy - 104 + oy);
    ctx.bezierCurveTo(cx + 24 + ox, cy - 134 + oy, cx - 10 + ox, cy - 132 + oy, cx - 6 + ox, cy - 95 + oy);
    ctx.closePath();
  }

  traceSteamQ(9, 9);
  ctx.fillStyle = COL.ink;
  ctx.fill();

  traceSteamQ(0, 0);
  ctx.fillStyle = COL.white;
  ctx.fill();
  ctx.lineWidth = 7;
  ctx.lineJoin = "round";
  ctx.strokeStyle = COL.ink;
  ctx.stroke();

  ctx.fillStyle = COL.ink;
  ctx.beginPath();
  ctx.arc(cx + 4, cy + 20, 17, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = COL.white;
  ctx.beginPath();
  ctx.arc(cx - 4, cy + 13, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 7;
  ctx.strokeStyle = COL.ink;
  ctx.stroke();

  const puffY = cy - 195 - ((st * 35) % 45);
  ctx.fillStyle = COL.white;
  ctx.beginPath();
  ctx.arc(cx + 68, puffY, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.stroke();

  ctx.restore();
}

function drawGiantCoffeeBean(
  ctx: CanvasRenderingContext2D,
  halftones: Halftones,
  x: number,
  y: number,
  rot: number,
  scale: number
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(scale, scale);

  ctx.fillStyle = COL.ink;
  ctx.beginPath();
  ctx.ellipse(18, 18, 125, 168, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = COL.coffeeMid;
  ctx.beginPath();
  ctx.ellipse(0, 0, 125, 168, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, 0, 125, 168, 0, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = COL.coffeeDark;
  ctx.beginPath();
  ctx.ellipse(42, 10, 115, 168, 0, 0, Math.PI * 2);
  ctx.fill();

  if (halftones.halftonePattern) {
    ctx.fillStyle = halftones.halftonePattern;
    ctx.beginPath();
    ctx.ellipse(65, 15, 100, 168, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = COL.yellow;
  ctx.beginPath();
  ctx.ellipse(-62, -55, 22, 54, -0.32, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = COL.ink;
  ctx.stroke();
  ctx.restore();

  ctx.lineWidth = 9;
  ctx.strokeStyle = COL.ink;
  ctx.beginPath();
  ctx.ellipse(0, 0, 125, 168, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineCap = "round";
  ctx.lineWidth = 14;
  ctx.strokeStyle = COL.ink;
  ctx.beginPath();
  ctx.moveTo(-8, -142);
  ctx.bezierCurveTo(-48, -48, 48, 48, 8, 142);
  ctx.stroke();

  ctx.lineWidth = 6;
  ctx.strokeStyle = COL.coffeeCrema;
  ctx.beginPath();
  ctx.moveTo(-14, -140);
  ctx.bezierCurveTo(-54, -48, 42, 48, 2, 140);
  ctx.stroke();

  ctx.restore();
}

function drawComicCallout(
  ctx: CanvasRenderingContext2D,
  halftones: Halftones,
  opts: {
    x: number;
    y: number;
    text: string;
    scale: number;
    rot: number;
    bgCol: string;
    textCol: string;
    points: number;
  }
) {
  const { x, y, text, scale, rot, bgCol, textCol, points } = opts;
  if (scale <= 0.01) return;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(scale, scale);

  const rx = text.length > 4 ? 225 : 195;
  const ry = 118;

  function traceJaggedBubble(ox: number, oy: number) {
    ctx.beginPath();
    const total = points * 2;
    for (let i = 0; i < total; i++) {
      const mult = i % 2 === 0 ? 1.18 : 0.84;
      const ang = (i * Math.PI) / points;
      const px = ox + Math.cos(ang) * rx * mult;
      const py = oy + Math.sin(ang) * ry * mult;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }

  traceJaggedBubble(14, 14);
  ctx.fillStyle = COL.ink;
  ctx.fill();

  traceJaggedBubble(0, 0);
  ctx.fillStyle = bgCol;
  ctx.fill();

  ctx.save();
  traceJaggedBubble(0, 0);
  ctx.clip();
  if (halftones.redHalftonePattern) {
    ctx.fillStyle = halftones.redHalftonePattern;
    ctx.globalAlpha = 0.35;
    ctx.fillRect(-rx * 1.3, 15, rx * 2.6, ry * 1.2);
  }
  ctx.restore();

  traceJaggedBubble(0, 0);
  ctx.lineWidth = 8;
  ctx.lineJoin = "miter";
  ctx.strokeStyle = COL.ink;
  ctx.stroke();

  ctx.font = '900 84px "Impact", "Arial Black", sans-serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  ctx.fillStyle = COL.ink;
  ctx.fillText(text, 7, 9);

  ctx.lineWidth = 10;
  ctx.strokeStyle = COL.ink;
  ctx.strokeText(text, 0, 2);

  ctx.fillStyle = textCol;
  ctx.fillText(text, 0, 2);

  ctx.restore();
}

function drawLightningBolt(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  rot: number
) {
  if (scale <= 0.01) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(scale, scale);

  const pts = [
    [-16, -78],
    [34, -78],
    [4, -12],
    [44, -12],
    [-26, 82],
    [-6, 12],
    [-44, 12],
  ];

  function traceBolt(ox: number, oy: number) {
    ctx.beginPath();
    for (let i = 0; i < pts.length; i++) {
      const px = pts[i][0] + ox;
      const py = pts[i][1] + oy;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }

  traceBolt(10, 10);
  ctx.fillStyle = COL.ink;
  ctx.fill();

  traceBolt(0, 0);
  ctx.fillStyle = COL.yellow;
  ctx.fill();
  ctx.lineWidth = 7;
  ctx.lineJoin = "miter";
  ctx.strokeStyle = COL.ink;
  ctx.stroke();

  ctx.restore();
}

function drawCoffeeDrop(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  rot: number
) {
  if (scale <= 0.01) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(scale, scale);

  function traceDrop(ox: number, oy: number) {
    ctx.beginPath();
    ctx.moveTo(0 + ox, -44 + oy);
    ctx.bezierCurveTo(30 + ox, -6 + oy, 34 + ox, 36 + oy, 0 + ox, 40 + oy);
    ctx.bezierCurveTo(-34 + ox, 36 + oy, -30 + ox, -6 + oy, 0 + ox, -44 + oy);
    ctx.closePath();
  }

  traceDrop(8, 8);
  ctx.fillStyle = COL.ink;
  ctx.fill();

  traceDrop(0, 0);
  ctx.fillStyle = COL.coffeeMid;
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = COL.ink;
  ctx.stroke();

  ctx.fillStyle = COL.white;
  ctx.beginPath();
  ctx.arc(-9, 12, 6, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawFourPointStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  rot: number,
  color: string
) {
  if (size <= 1) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);

  const inner = size * 0.28;
  function traceStar(ox: number, oy: number) {
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const r = i % 2 === 0 ? size : inner;
      const a = (i * Math.PI) / 4;
      const px = ox + Math.cos(a) * r;
      const py = oy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }

  traceStar(7, 7);
  ctx.fillStyle = COL.ink;
  ctx.fill();

  traceStar(0, 0);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.lineJoin = "miter";
  ctx.strokeStyle = COL.ink;
  ctx.stroke();

  ctx.restore();
}

function drawSpeedLines(
  ctx: CanvasRenderingContext2D,
  alpha: number,
  radialMode: boolean,
  cx: number,
  cy: number
) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = COL.ink;
  ctx.lineCap = "round";

  if (radialMode) {
    const rng = mulberry32(hash32(901));
    for (let i = 0; i < 28; i++) {
      const ang = (i / 28) * Math.PI * 2 + rng() * 0.1;
      const r0 = 330 + rng() * 140;
      const r1 = 880 + rng() * 200;
      ctx.lineWidth = 5 + rng() * 6;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang) * r0, cy + Math.sin(ang) * r0);
      ctx.lineTo(cx + Math.cos(ang) * r1, cy + Math.sin(ang) * r1);
      ctx.stroke();
    }
  } else {
    const xs = [150, 240, 340, 740, 840, 930];
    for (let i = 0; i < xs.length; i++) {
      ctx.lineWidth = i % 2 === 0 ? 8 : 5;
      ctx.beginPath();
      ctx.moveTo(xs[i], 140 + (i % 3) * 90);
      ctx.lineTo(xs[i], 760 + (i % 2) * 140);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawComicFrame(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = COL.cream;
  ctx.fillRect(0, 0, W, 38);
  ctx.fillRect(0, H - 38, W, 38);
  ctx.fillRect(0, 0, 38, H);
  ctx.fillRect(W - 38, 0, 38, H);

  ctx.lineWidth = 10;
  ctx.strokeStyle = COL.ink;
  ctx.strokeRect(38, 38, W - 76, H - 76);

  ctx.lineWidth = 4;
  ctx.strokeRect(24, 24, W - 48, H - 48);
}

export function renderPopartShowcase(
  targetCtx: CanvasRenderingContext2D,
  w: number,
  h: number,
  elapsedSec: number
) {
  const halftones = getHalftones(targetCtx);
  const safeT = Number.isFinite(elapsedSec) ? elapsedSec : 0;
  const wrappedT = ((safeT % DURATION) + DURATION) % DURATION;
  const frameIdx = Math.floor(wrappedT * FPS);
  const st = frameIdx / FPS;

  const rng = mulberry32(hash32(frameIdx + 1337));
  const baseCupX = W * 0.5;
  const baseCupY = 1236;

  const isImpact1 = st >= 2.85 && st < 2.94;
  const isImpact2 = st >= 2.94 && st < 3.04;
  const isEnergetic = st >= 3.04 && st < 6.45;

  let bgMode: "sleepy" | "impact1" | "impact2" | "energetic" = "sleepy";
  if (isImpact1) bgMode = "impact1";
  else if (isImpact2) bgMode = "impact2";
  else if (isEnergetic) bgMode = "energetic";

  targetCtx.save();
  targetCtx.clearRect(0, 0, w, h);
  const scale = Math.max(w / W, h / H);
  const dx = (w - W * scale) * 0.5;
  const dy = (h - H * scale) * 0.5;
  targetCtx.translate(dx, dy);
  targetCtx.scale(scale, scale);

  drawSunburst(targetCtx, st, bgMode);
  drawCornerHalftones(targetCtx, isImpact1);

  let tableBounce = 0;
  if (st >= 2.85 && st < 3.4) {
    const k = (st - 2.85) / 0.55;
    tableBounce = Math.sin(k * Math.PI * 3) * (1 - k) * 26;
  }
  drawComicTable(targetCtx, halftones, 1250, tableBounce, isImpact1);

  if (st >= 2.94 && st < 6.65) {
    let burstScale = 1;
    if (st < 3.4) {
      burstScale = easeOutBack(clamp((st - 2.94) / 0.46, 0, 1));
    } else if (st > 6.0) {
      burstScale = 1 - easeInCubic(clamp((st - 6.0) / 0.65, 0, 1));
    }
    const pulse = 1 + Math.sin((st - 3.4) * Math.PI * 4) * 0.06;
    const rot = (st - 2.94) * 0.45;

    drawStarburst(
      targetCtx,
      baseCupX,
      1040,
      510 * burstScale * pulse,
      315 * burstScale * pulse,
      16,
      rot,
      COL.red,
      COL.ink,
      16
    );
    drawStarburst(
      targetCtx,
      baseCupX,
      1040,
      385 * burstScale * pulse,
      235 * burstScale * pulse,
      16,
      -rot * 1.4,
      COL.yellow,
      COL.ink,
      0
    );
  }

  if (st >= 2.5 && st < 2.88) {
    drawSpeedLines(targetCtx, 0.75, false, baseCupX, 600);
  } else if (st >= 3.0 && st < 6.0) {
    const fadeOut = st > 5.4 ? 1 - (st - 5.4) / 0.6 : 1;
    drawSpeedLines(targetCtx, 0.55 * fadeOut, true, baseCupX, 1040);
  }

  let cupX = baseCupX;
  let cupY = baseCupY;
  let scaleX = 1;
  let scaleY = 1;
  let tilt = 0;
  let energyLevel = 0;
  let steamAlpha = 0;

  if (st < 2.5) {
    const sway = Math.sin((st / 2.5) * Math.PI * 2);
    const shiver = Math.sin(st * Math.PI * 16) * 2.5;
    cupX = baseCupX + shiver;
    tilt = sway * 0.055;
    scaleX = 1.03 + Math.abs(sway) * 0.025;
    scaleY = 0.96 - Math.abs(sway) * 0.025;
    steamAlpha = clamp(st / 0.35, 0.45, 1.0);
  } else if (st < 2.85) {
    const p = (st - 2.5) / 0.35;
    cupX = baseCupX + (rng() - 0.5) * 14 * p;
    scaleX = 1.05 + p * 0.06;
    scaleY = 0.95 - p * 0.06;
    steamAlpha = 1 - p;
  } else if (st < 3.4) {
    const p = (st - 2.85) / 0.55;
    energyLevel = clamp(p * 1.5, 0, 1);
    if (p < 0.28) {
      const sq = p / 0.28;
      scaleX = lerp(1.36, 1.28, sq);
      scaleY = lerp(0.68, 0.74, sq);
      cupY = baseCupY + 18;
    } else {
      const reb = easeOutBack((p - 0.28) / 0.72);
      scaleX = lerp(1.28, 0.92, reb);
      scaleY = lerp(0.74, 1.14, reb);
      cupY = baseCupY - reb * 95;
      tilt = Math.sin(reb * Math.PI) * -0.08;
    }
  } else if (st < 6.2) {
    energyLevel = 1;
    const phase = ((st - 3.4) / 2.8) * Math.PI * 8;
    const bounce = Math.abs(Math.sin(phase));
    const dir = Math.cos(phase * 0.5) >= 0 ? 1 : -1;
    cupY = baseCupY - bounce * 145;
    tilt = Math.sin(phase * 0.5) * 0.11;
    scaleX = lerp(1.12, 0.9, bounce);
    scaleY = lerp(0.88, 1.13, bounce);
    cupX = baseCupX + dir * bounce * 16;
  } else {
    const p = (st - 6.2) / 1.8;
    energyLevel = clamp(1 - p * 1.3, 0, 1);
    if (p < 0.25) {
      const land = p / 0.25;
      const sq = Math.sin(land * Math.PI);
      cupY = baseCupY;
      scaleX = 1 + sq * 0.2;
      scaleY = 1 - sq * 0.18;
    } else {
      const settle = easeInOutCubic((p - 0.25) / 0.75);
      cupY = baseCupY;
      scaleX = lerp(1.0, 1.03, settle);
      scaleY = lerp(1.0, 0.96, settle);
      steamAlpha = clamp((p - 0.45) / 0.55, 0, 0.45);
    }
  }

  drawSleepySteam(targetCtx, st, steamAlpha, cupX + 10, cupY - 265);

  drawEspressoCup(targetCtx, halftones, {
    x: cupX,
    y: cupY,
    scaleX,
    scaleY,
    tilt,
    cupFill: energyLevel > 0.4 ? COL.red : "#F97316",
    saucerFill: COL.white,
    invertMode: isImpact1,
    energyLevel,
  });

  if (st >= 2.48 && st < 2.94) {
    const p = clamp((st - 2.48) / 0.42, 0, 1);
    const fall = easeInCubic(p);
    const beanY = lerp(-240, baseCupY - 190, fall);
    const beanRot = lerp(-0.45, 0.12, fall);
    const stretchY = 1 + fall * 0.24;
    const stretchX = 1 - fall * 0.14;

    targetCtx.save();
    targetCtx.translate(baseCupX, beanY);
    targetCtx.scale(stretchX, stretchY);
    drawGiantCoffeeBean(targetCtx, halftones, 0, 0, beanRot, 1.05);
    targetCtx.restore();
  }

  if (st >= 2.98 && st < 6.75) {
    let radialProgress = 1;
    if (st < 3.45) {
      radialProgress = easeOutBack(clamp((st - 2.98) / 0.47, 0, 1));
    } else if (st > 6.15) {
      radialProgress = 1 - easeInCubic(clamp((st - 6.15) / 0.6, 0, 1));
    }

    const dropCount = 8;
    for (let i = 0; i < dropCount; i++) {
      const seed = hash32(200 + i);
      const rGen = mulberry32(seed);
      const baseAng = -Math.PI * 0.92 + (i / (dropCount - 1)) * Math.PI * 0.84;
      const maxDist = 370 + rGen() * 210;
      const bob = Math.sin(st * Math.PI * 3 + i) * 18;
      const dist = maxDist * radialProgress + bob * radialProgress;
      const dxDrop = baseCupX + Math.cos(baseAng) * dist;
      const dyDrop = 1030 + Math.sin(baseAng) * dist * 1.15;
      const dropScale = (0.75 + rGen() * 0.45) * radialProgress;

      drawCoffeeDrop(targetCtx, dxDrop, dyDrop, dropScale, baseAng + Math.PI * 0.5);
    }

    const boltSpecs = [
      { ang: -2.55, dist: 430, rot: -0.35, sc: 1.05 },
      { ang: -0.58, dist: 440, rot: 0.35, sc: 1.05 },
      { ang: -2.95, dist: 460, rot: -0.65, sc: 0.85 },
      { ang: -0.18, dist: 460, rot: 0.65, sc: 0.85 },
      { ang: -1.92, dist: 520, rot: -0.15, sc: 0.9 },
      { ang: -1.22, dist: 520, rot: 0.15, sc: 0.9 },
    ];

    for (let i = 0; i < boltSpecs.length; i++) {
      const b = boltSpecs[i];
      const jitter = Math.sin(st * Math.PI * 6 + i * 2) * 14 * radialProgress;
      const bx = baseCupX + Math.cos(b.ang) * (b.dist * radialProgress + jitter);
      const by = 1040 + Math.sin(b.ang) * (b.dist * radialProgress + jitter);
      drawLightningBolt(targetCtx, bx, by, b.sc * radialProgress, b.rot);
    }
  }

  if (st >= 3.35 && st < 6.35) {
    let powScale = 1;
    if (st < 3.7) {
      powScale = easeOutBack(clamp((st - 3.35) / 0.35, 0, 1));
    } else if (st > 5.95) {
      powScale = 1 - easeInCubic(clamp((st - 5.95) / 0.4, 0, 1));
    }
    const powWobble = Math.sin((st - 3.35) * Math.PI * 4) * 0.05;

    drawComicCallout(targetCtx, halftones, {
      x: 295,
      y: 430 + Math.sin(st * Math.PI * 3) * 10,
      text: "POW!",
      scale: powScale,
      rot: -0.14 + powWobble,
      bgCol: COL.yellow,
      textCol: COL.red,
      points: 14,
    });

    if (st >= 3.65 && st < 6.35) {
      let freshScale = 1;
      if (st < 4.0) {
        freshScale = easeOutBack(clamp((st - 3.65) / 0.35, 0, 1));
      } else if (st > 5.95) {
        freshScale = 1 - easeInCubic(clamp((st - 5.95) / 0.4, 0, 1));
      }
      const freshWobble = Math.cos((st - 3.65) * Math.PI * 4) * 0.05;

      drawComicCallout(targetCtx, halftones, {
        x: 775,
        y: 620 + Math.cos(st * Math.PI * 3) * 10,
        text: "FRESH!",
        scale: freshScale,
        rot: 0.12 + freshWobble,
        bgCol: COL.white,
        textCol: COL.red,
        points: 16,
      });
    }
  }

  if (st >= 6.2 && st < 7.85) {
    const starProgress = (st - 6.2) / 1.65;
    const starEnv = Math.sin(starProgress * Math.PI);
    const stars = [
      { x: 250, y: 980, maxR: 54, rot: 0.2, col: COL.yellow },
      { x: 830, y: 950, maxR: 60, rot: -0.25, col: COL.white },
      { x: 320, y: 1150, maxR: 38, rot: 0.4, col: COL.white },
      { x: 770, y: 1130, maxR: 42, rot: -0.3, col: COL.yellow },
    ];
    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      const twinkle = 0.75 + 0.25 * Math.sin(st * Math.PI * 8 + i);
      drawFourPointStar(targetCtx, s.x, s.y, s.maxR * starEnv * twinkle, s.rot + st * 0.5, s.col);
    }
  }

  drawComicFrame(targetCtx);
  targetCtx.restore();
}

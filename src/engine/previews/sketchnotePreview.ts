const W = 1080;
const H = 1920;
const END = 8;
const TWO_PI = Math.PI * 2;

const COL_PAPER = "#FAFAF5";
const COL_PAPER_BACK = "#F1EFE6";
const COL_RULE_LINE = "#CBD5E1";
const COL_MARGIN_RED = "#F87171";
const COL_SLATE_INK = "#1E293B";
const COL_GEL_BLUE = "#2563EB";
const COL_HILITE_YELLOW = "rgba(250, 204, 21, 0.44)";
const COL_HILITE_AMBER = "rgba(245, 158, 11, 0.34)";
const COL_HILITE_TEAL = "rgba(16, 185, 129, 0.38)";
const COL_HILITE_CYAN = "rgba(6, 182, 212, 0.28)";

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
const easeOutCubic = (x: number) => 1 - Math.pow(1 - clamp(x, 0, 1), 3);
const easeInOutCubic = (x: number) => {
  const t = clamp(x, 0, 1);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
};
const easeOutBack = (x: number) => {
  const t = clamp(x, 0, 1);
  const c1 = 1.5;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};

let cachedNotebookBase: HTMLCanvasElement | null = null;
let cachedWorkCanvas: HTMLCanvasElement | null = null;
let cachedSnapCanvas: HTMLCanvasElement | null = null;

function getNotebookBase(): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;
  if (cachedNotebookBase) return cachedNotebookBase;

  const notebookBase = document.createElement("canvas");
  notebookBase.width = W;
  notebookBase.height = H;
  const nctx = notebookBase.getContext("2d");
  if (!nctx) return null;

  const rng = mulberry32(20260901);

  const baseGrad = nctx.createLinearGradient(0, 0, W, H);
  baseGrad.addColorStop(0, "#FCFBF7");
  baseGrad.addColorStop(0.55, COL_PAPER);
  baseGrad.addColorStop(1, "#F4F2E8");
  nctx.fillStyle = baseGrad;
  nctx.fillRect(0, 0, W, H);

  for (let i = 0; i < 6500; i++) {
    const x = rng() * W;
    const y = rng() * H;
    const r = 0.6 + rng() * 1.6;
    nctx.fillStyle =
      rng() > 0.5
        ? `rgba(255, 255, 255, ${(0.18 + rng() * 0.22).toFixed(3)})`
        : `rgba(148, 163, 184, ${(0.03 + rng() * 0.045).toFixed(3)})`;
    nctx.beginPath();
    nctx.arc(x, y, r, 0, TWO_PI);
    nctx.fill();
  }

  const topHeaderY = 175;
  const lineSpacing = 48;
  nctx.strokeStyle = COL_RULE_LINE;
  nctx.lineWidth = 2;
  for (let y = topHeaderY; y < H - 40; y += lineSpacing) {
    nctx.beginPath();
    nctx.moveTo(118, y);
    nctx.lineTo(W - 36, y);
    nctx.stroke();
  }

  nctx.strokeStyle = COL_MARGIN_RED;
  nctx.lineWidth = 2.4;
  nctx.beginPath();
  nctx.moveTo(168, 0);
  nctx.lineTo(168, H);
  nctx.stroke();

  nctx.strokeStyle = "rgba(248, 113, 113, 0.45)";
  nctx.lineWidth = 1.4;
  nctx.beginPath();
  nctx.moveTo(175, 0);
  nctx.lineTo(175, H);
  nctx.stroke();

  const holeStartY = 88;
  const holeStepY = 76;
  for (let hy = holeStartY; hy < H - 50; hy += holeStepY) {
    const hx = 74;

    nctx.fillStyle = "#334155";
    nctx.beginPath();
    nctx.arc(hx, hy, 14, 0, TWO_PI);
    nctx.fill();

    nctx.strokeStyle = "#94A3B8";
    nctx.lineWidth = 2;
    nctx.stroke();

    for (const dy of [-5, 5]) {
      const wireGrad = nctx.createLinearGradient(
        0,
        hy + dy - 6,
        hx + 6,
        hy + dy + 6
      );
      wireGrad.addColorStop(0, "#475569");
      wireGrad.addColorStop(0.45, "#CBD5E1");
      wireGrad.addColorStop(0.75, "#64748B");
      wireGrad.addColorStop(1, "#1E293B");

      nctx.strokeStyle = wireGrad;
      nctx.lineWidth = 5.5;
      nctx.lineCap = "round";
      nctx.beginPath();
      nctx.moveTo(-8, hy + dy - 8);
      nctx.bezierCurveTo(26, hy + dy - 16, 62, hy + dy - 10, hx + 2, hy + dy);
      nctx.stroke();
    }
  }

  const bindShadow = nctx.createLinearGradient(0, 0, 125, 0);
  bindShadow.addColorStop(0, "rgba(15, 23, 42, 0.14)");
  bindShadow.addColorStop(0.55, "rgba(15, 23, 42, 0.04)");
  bindShadow.addColorStop(1, "rgba(15, 23, 42, 0)");
  nctx.fillStyle = bindShadow;
  nctx.fillRect(0, 0, 125, H);

  cachedNotebookBase = notebookBase;
  return cachedNotebookBase;
}

function getWorkCanvases(): {
  work: HTMLCanvasElement;
  snap: HTMLCanvasElement;
} | null {
  if (typeof document === "undefined") return null;
  if (!cachedWorkCanvas) {
    cachedWorkCanvas = document.createElement("canvas");
    cachedWorkCanvas.width = W;
    cachedWorkCanvas.height = H;
  }
  if (!cachedSnapCanvas) {
    cachedSnapCanvas = document.createElement("canvas");
    cachedSnapCanvas.width = W;
    cachedSnapCanvas.height = H;
  }
  return { work: cachedWorkCanvas, snap: cachedSnapCanvas };
}

interface SketchOpts {
  color?: string;
  width?: number;
  seed?: number;
  wobble?: number;
  doublePass?: boolean;
}

function drawSketchPolyline(
  ctx: CanvasRenderingContext2D,
  pts: [number, number][],
  prog: number,
  opts: SketchOpts = {}
): void {
  const p = clamp(prog, 0, 1);
  if (p <= 0.002 || pts.length < 2) return;

  const {
    color = COL_SLATE_INK,
    width = 5,
    seed = 1,
    wobble = 1.6,
    doublePass = true,
  } = opts;

  const cum = [0];
  let totalLen = 0;
  for (let i = 1; i < pts.length; i++) {
    totalLen += Math.hypot(
      pts[i][0] - pts[i - 1][0],
      pts[i][1] - pts[i - 1][1]
    );
    cum.push(totalLen);
  }
  if (totalLen <= 0.001) return;
  const targetLen = totalLen * p;

  const tracePartial = (passOffset: number) => {
    ctx.beginPath();
    const jx0 = (hash1(seed + passOffset * 13) - 0.5) * wobble;
    const jy0 = (hash1(seed + passOffset * 29) - 0.5) * wobble;
    ctx.moveTo(pts[0][0] + jx0, pts[0][1] + jy0);

    for (let i = 1; i < pts.length; i++) {
      const jx = (hash1(seed + i * 7 + passOffset * 17) - 0.5) * wobble;
      const jy = (hash1(seed + i * 11 + passOffset * 23) - 0.5) * wobble;
      if (cum[i] <= targetLen) {
        ctx.lineTo(pts[i][0] + jx, pts[i][1] + jy);
      } else {
        const segLen = cum[i] - cum[i - 1];
        const localU = segLen > 0 ? (targetLen - cum[i - 1]) / segLen : 0;
        const ix = lerp(pts[i - 1][0], pts[i][0], localU) + jx;
        const iy = lerp(pts[i - 1][1], pts[i][1], localU) + jy;
        ctx.lineTo(ix, iy);
        break;
      }
    }
  };

  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  ctx.globalAlpha = 0.94;
  ctx.lineWidth = width;
  tracePartial(0);
  ctx.stroke();

  if (doublePass) {
    ctx.globalAlpha = 0.36;
    ctx.lineWidth = width * 0.62;
    tracePartial(1);
    ctx.stroke();
  }
  ctx.restore();
}

function sampleArcPoints(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  startAng: number,
  endAng: number,
  steps = 36
): [number, number][] {
  const pts: [number, number][] = [];
  for (let i = 0; i <= steps; i++) {
    const a = lerp(startAng, endAng, i / steps);
    pts.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
  }
  return pts;
}

interface HiliteOpts {
  fillMain?: string;
  fillEdge?: string;
  slant?: number;
  waveAmp?: number;
  seed?: number;
}

function drawHighlighterSweep(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  prog: number,
  opts: HiliteOpts = {}
): void {
  const p = clamp(prog, 0, 1);
  if (p <= 0.005) return;

  const {
    fillMain = COL_HILITE_YELLOW,
    fillEdge = COL_HILITE_AMBER,
    slant = 14,
    waveAmp = 2.2,
    seed = 10,
  } = opts;

  const curW = width * p;
  const x1 = x;
  const x2 = x + curW;
  const topY = y - height * 0.5;
  const botY = y + height * 0.5;
  const midY = y + (hash1(seed) - 0.5) * waveAmp;

  ctx.save();
  ctx.globalCompositeOperation = "multiply";

  ctx.fillStyle = fillMain;
  ctx.beginPath();
  ctx.moveTo(x1 + slant, topY);
  ctx.quadraticCurveTo(
    (x1 + x2) * 0.5 + slant,
    midY - height * 0.5,
    x2 + slant,
    topY + 1.5
  );
  ctx.lineTo(x2 - slant, botY + 1.5);
  ctx.quadraticCurveTo(
    (x1 + x2) * 0.5 - slant,
    midY + height * 0.5,
    x1 - slant,
    botY
  );
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = fillEdge;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x1 + slant, topY + 1);
  ctx.lineTo(x2 + slant, topY + 2);
  ctx.moveTo(x1 - slant, botY - 1);
  ctx.lineTo(x2 - slant, botY);
  ctx.stroke();

  ctx.fillStyle = fillEdge;
  ctx.beginPath();
  ctx.moveTo(x2 + slant - 7, topY + 1.5);
  ctx.lineTo(x2 + slant, topY + 1.5);
  ctx.lineTo(x2 - slant, botY + 1.5);
  ctx.lineTo(x2 - slant - 7, botY + 1.5);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

function drawHighlighterCheckmark(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  prog: number
): void {
  const p = clamp(prog, 0, 1);
  if (p <= 0.005) return;

  const p0: [number, number] = [cx - size * 0.55, cy + size * 0.02];
  const p1: [number, number] = [cx - size * 0.14, cy + size * 0.44];
  const p2: [number, number] = [cx + size * 0.68, cy - size * 0.48];

  ctx.save();
  ctx.globalCompositeOperation = "multiply";
  ctx.lineCap = "butt";
  ctx.lineJoin = "round";

  const traceCheck = (widthScale: number) => {
    ctx.beginPath();
    ctx.moveTo(p0[0], p0[1]);
    if (p <= 0.38) {
      const u = p / 0.38;
      ctx.lineTo(lerp(p0[0], p1[0], u), lerp(p0[1], p1[1], u));
    } else {
      const u = (p - 0.38) / 0.62;
      ctx.lineTo(p1[0], p1[1]);
      ctx.lineTo(lerp(p1[0], p2[0], u), lerp(p1[1], p2[1], u));
    }
    ctx.lineWidth = size * 0.34 * widthScale;
    ctx.stroke();
  };

  ctx.strokeStyle = COL_HILITE_TEAL;
  traceCheck(1.0);

  ctx.strokeStyle = COL_HILITE_CYAN;
  traceCheck(0.68);
  ctx.restore();
}

function drawSketchStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  rot: number,
  scale: number,
  color: string,
  withYellowHalo = true
): void {
  if (scale <= 0.01) return;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.scale(scale, scale);

  if (withYellowHalo) {
    ctx.save();
    ctx.globalCompositeOperation = "multiply";
    ctx.fillStyle = COL_HILITE_YELLOW;
    ctx.beginPath();
    ctx.arc(0, 0, outerR * 1.15, 0, TWO_PI);
    ctx.fill();
    ctx.restore();
  }

  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.beginPath();
  const spikes = 4;
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? outerR : outerR * 0.34;
    const a = (i / (spikes * 2)) * TWO_PI;
    if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.stroke();

  ctx.restore();
}

function drawHeaderAndMarginDoodles(
  ctx: CanvasRenderingContext2D,
  tau: number
): void {
  const phase = (tau / END) * TWO_PI;

  ctx.save();
  ctx.fillStyle = COL_GEL_BLUE;
  ctx.font = "700 26px 'Trebuchet MS', 'Comic Sans MS', sans-serif";
  ctx.textAlign = "right";
  ctx.fillText("SESI PAGI • 07:30 WIB", W - 56, 86);

  drawSketchPolyline(
    ctx,
    [
      [W - 355, 98],
      [W - 52, 98],
    ],
    1,
    { color: COL_GEL_BLUE, width: 3, seed: 5, doublePass: false }
  );
  ctx.restore();

  const titleHilite = easeOutCubic(smoothstep(1.35, 2.15, tau));
  drawHighlighterSweep(ctx, 228, 224, 765, 56, titleHilite, {
    fillMain: COL_HILITE_YELLOW,
    fillEdge: COL_HILITE_AMBER,
    seed: 12,
  });

  ctx.save();
  ctx.fillStyle = COL_SLATE_INK;
  ctx.font = "900 50px 'Trebuchet MS', 'Arial Rounded MT Bold', sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("3 RAHASIA ", 220, 238);

  ctx.fillStyle = COL_GEL_BLUE;
  ctx.fillText("OTAK FOKUS CEPAT", 488, 238);

  ctx.fillStyle = COL_SLATE_INK;
  ctx.font = "italic 700 34px 'Trebuchet MS', Georgia, serif";
  ctx.fillText("Catatan Visual Pagi", 224, 294);
  ctx.restore();

  const headLineProg = clamp(0.45 + smoothstep(0.0, 0.85, tau) * 0.55, 0, 1);
  drawSketchPolyline(
    ctx,
    [
      [218, 312],
      [610, 310],
      [990, 314],
    ],
    headLineProg,
    { color: COL_SLATE_INK, width: 5, seed: 21 }
  );
  drawSketchPolyline(
    ctx,
    [
      [226, 323],
      [590, 321],
      [975, 325],
    ],
    headLineProg,
    { color: COL_GEL_BLUE, width: 3, seed: 22, doublePass: false }
  );

  const marginBreathe = Math.sin(phase * 2) * 3;
  ctx.save();
  ctx.translate(142, 460 + marginBreathe);
  ctx.strokeStyle = "rgba(37, 99, 235, 0.42)";
  ctx.lineWidth = 2.6;
  ctx.lineCap = "round";
  ctx.beginPath();
  for (let a = 0; a < Math.PI * 5; a += 0.25) {
    const r = a * 1.15;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (a === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();
  ctx.restore();

  drawSketchStar(
    ctx,
    142,
    1180 - marginBreathe,
    14,
    phase * 0.5,
    1,
    COL_GEL_BLUE,
    false
  );
}

function drawIdeaLightbulbAndHourglass(
  ctx: CanvasRenderingContext2D,
  tau: number
): void {
  const phase = (tau / END) * TWO_PI;

  const bulbProg = clamp(0.18 + smoothstep(0.0, 1.45, tau) * 0.82, 0, 1);
  const glassProg = smoothstep(0.45, 1.95, tau);
  const labelProg = smoothstep(1.65, 2.25, tau);
  const labelHilite = easeOutCubic(smoothstep(1.85, 2.48, tau));

  const bx = 425;
  const by = 520;

  const bulbFillAlpha = smoothstep(1.15, 1.75, tau);
  if (bulbFillAlpha > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = "multiply";
    ctx.fillStyle = `rgba(250, 204, 21, ${(0.36 * bulbFillAlpha).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(bx, by - 25, 74, 0, TWO_PI);
    ctx.fill();
    ctx.restore();
  }

  const bulbOutline: [number, number][] = [
    [bx - 36, by + 62],
    [bx - 42, by + 35],
    [bx - 74, by + 4],
    [bx - 82, by - 32],
    [bx - 64, by - 74],
    [bx - 24, by - 98],
    [bx + 24, by - 98],
    [bx + 64, by - 74],
    [bx + 82, by - 32],
    [bx + 74, by + 4],
    [bx + 42, by + 35],
    [bx + 36, by + 62],
  ];
  drawSketchPolyline(ctx, bulbOutline, clamp(bulbProg * 1.4, 0, 1), {
    color: COL_SLATE_INK,
    width: 6,
    seed: 101,
  });

  const filamentProg = clamp((bulbProg - 0.35) / 0.45, 0, 1);
  drawSketchPolyline(
    ctx,
    [
      [bx - 18, by + 58],
      [bx - 18, by + 6],
      [bx - 28, by - 12],
      [bx - 12, by - 24],
      [bx, by - 10],
      [bx + 12, by - 24],
      [bx + 28, by - 12],
      [bx + 18, by + 6],
      [bx + 18, by + 58],
    ],
    filamentProg,
    { color: COL_GEL_BLUE, width: 4.5, seed: 102 }
  );

  const baseProg = clamp((bulbProg - 0.65) / 0.35, 0, 1);
  for (let r = 0; r < 3; r++) {
    const ry = by + 70 + r * 14;
    drawSketchPolyline(
      ctx,
      [
        [bx - 32 + r * 2, ry],
        [bx + 32 - r * 2, ry - 3],
      ],
      baseProg,
      { color: COL_SLATE_INK, width: 5, seed: 110 + r }
    );
  }
  drawSketchPolyline(
    ctx,
    [
      [bx - 18, by + 110],
      [bx, by + 122],
      [bx + 18, by + 110],
    ],
    baseProg,
    { color: COL_SLATE_INK, width: 5, seed: 115 }
  );

  const rayProg = clamp((bulbProg - 0.72) / 0.28, 0, 1);
  if (rayProg > 0.01) {
    const rayAngles = [-2.55, -2.05, -1.57, -1.08, -0.58];
    for (let i = 0; i < rayAngles.length; i++) {
      const a = rayAngles[i];
      const pulse = 1 + Math.sin(phase * 3 + i) * 0.08;
      const r0 = 104;
      const r1 = (132 + (i % 2) * 14) * pulse;
      drawSketchPolyline(
        ctx,
        [
          [bx + Math.cos(a) * r0, by - 24 + Math.sin(a) * r0],
          [bx + Math.cos(a) * r1, by - 24 + Math.sin(a) * r1],
        ],
        rayProg,
        {
          color: i % 2 === 0 ? COL_GEL_BLUE : COL_SLATE_INK,
          width: 4.5,
          seed: 120 + i,
        }
      );
    }
  }

  const hx = 765;
  const hy = 530;

  drawSketchPolyline(
    ctx,
    [
      [hx - 68, hy - 102],
      [hx + 68, hy - 102],
      [hx + 68, hy - 88],
      [hx - 68, hy - 88],
      [hx - 68, hy - 102],
    ],
    clamp(glassProg * 2.2, 0, 1),
    { color: COL_SLATE_INK, width: 5.5, seed: 201 }
  );
  drawSketchPolyline(
    ctx,
    [
      [hx - 68, hy + 88],
      [hx + 68, hy + 88],
      [hx + 68, hy + 102],
      [hx - 68, hy + 102],
      [hx - 68, hy + 88],
    ],
    clamp((glassProg - 0.2) * 2.2, 0, 1),
    { color: COL_SLATE_INK, width: 5.5, seed: 202 }
  );

  drawSketchPolyline(
    ctx,
    [
      [hx - 54, hy - 88],
      [hx - 52, hy - 44],
      [hx - 10, hy - 4],
      [hx - 10, hy + 4],
      [hx - 52, hy + 44],
      [hx - 54, hy + 88],
    ],
    clamp((glassProg - 0.25) / 0.55, 0, 1),
    { color: COL_SLATE_INK, width: 5.5, seed: 203 }
  );
  drawSketchPolyline(
    ctx,
    [
      [hx + 54, hy - 88],
      [hx + 52, hy - 44],
      [hx + 10, hy - 4],
      [hx + 10, hy + 4],
      [hx + 52, hy + 44],
      [hx + 54, hy + 88],
    ],
    clamp((glassProg - 0.3) / 0.55, 0, 1),
    { color: COL_SLATE_INK, width: 5.5, seed: 204 }
  );

  const sandAlpha = clamp((glassProg - 0.55) / 0.45, 0, 1);
  if (sandAlpha > 0.01) {
    const sandShift = (tau / END) * 16;
    ctx.save();
    ctx.globalCompositeOperation = "multiply";
    ctx.globalAlpha = sandAlpha;

    ctx.fillStyle = COL_HILITE_YELLOW;
    ctx.beginPath();
    ctx.moveTo(hx - 40, hy - 46 + sandShift * 0.4);
    ctx.lineTo(hx + 40, hy - 46 + sandShift * 0.4);
    ctx.lineTo(hx + 6, hy - 4);
    ctx.lineTo(hx - 6, hy - 4);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(hx - 48, hy + 86);
    ctx.quadraticCurveTo(hx, hy + 42 - sandShift * 0.4, hx + 48, hy + 86);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    drawSketchPolyline(
      ctx,
      [
        [hx, hy - 2],
        [hx, hy + 68],
      ],
      1,
      { color: COL_GEL_BLUE, width: 3.5, seed: 208, doublePass: false }
    );
  }

  drawSketchPolyline(
    ctx,
    [
      [425, 668],
      [435, 695],
      [595, 702],
      [755, 695],
      [765, 668],
    ],
    labelProg,
    { color: COL_GEL_BLUE, width: 4.5, seed: 220 }
  );

  drawHighlighterSweep(ctx, 465, 744, 260, 42, labelHilite, {
    fillMain: COL_HILITE_YELLOW,
    fillEdge: COL_HILITE_AMBER,
    seed: 225,
  });

  if (labelProg > 0.15) {
    ctx.save();
    ctx.globalAlpha = smoothstep(0.15, 0.65, labelProg);
    ctx.fillStyle = COL_SLATE_INK;
    ctx.font = "900 34px 'Trebuchet MS', 'Arial Rounded MT Bold', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("RITME FOKUS", 595, 755);
    ctx.restore();
  }
}

function drawBranchingArrowsAndThreeSecrets(
  ctx: CanvasRenderingContext2D,
  tau: number
): void {
  const phase = (tau / END) * TWO_PI;

  const trunkProg = smoothstep(2.45, 2.95, tau);
  drawSketchPolyline(
    ctx,
    [
      [595, 776],
      [593, 835],
      [310, 868],
      [305, 922],
    ],
    trunkProg,
    { color: COL_GEL_BLUE, width: 6, seed: 301 }
  );

  if (trunkProg > 0.85) {
    const ah = (trunkProg - 0.85) / 0.15;
    drawSketchPolyline(
      ctx,
      [
        [288, 904],
        [305, 924],
        [324, 905],
      ],
      ah,
      { color: COL_GEL_BLUE, width: 5.5, seed: 302 }
    );
  }

  const branch2Prog = smoothstep(2.8, 3.2, tau);
  drawSketchPolyline(
    ctx,
    [
      [305, 1045],
      [305, 1082],
      [305, 1118],
    ],
    branch2Prog,
    { color: COL_GEL_BLUE, width: 5.5, seed: 303 }
  );
  if (branch2Prog > 0.78) {
    const ah2 = (branch2Prog - 0.78) / 0.22;
    drawSketchPolyline(
      ctx,
      [
        [290, 1102],
        [305, 1120],
        [320, 1102],
      ],
      ah2,
      { color: COL_GEL_BLUE, width: 5, seed: 304 }
    );
  }

  const branch3Prog = smoothstep(3.1, 3.55, tau);
  drawSketchPolyline(
    ctx,
    [
      [305, 1242],
      [305, 1278],
      [305, 1314],
    ],
    branch3Prog,
    { color: COL_GEL_BLUE, width: 5.5, seed: 305 }
  );
  if (branch3Prog > 0.78) {
    const ah3 = (branch3Prog - 0.78) / 0.22;
    drawSketchPolyline(
      ctx,
      [
        [290, 1298],
        [305, 1316],
        [320, 1298],
      ],
      ah3,
      { color: COL_GEL_BLUE, width: 5, seed: 306 }
    );
  }

  const items = [
    {
      id: 1,
      y: 985,
      title: "1. Fokus 25m",
      sub: "Satu tugas tanpa distraksi",
      revealStart: 2.65,
      checkStart: 3.65,
      seed: 410,
    },
    {
      id: 2,
      y: 1180,
      title: "2. Jeda 5m",
      sub: "Tarik napas & istirahatkan mata",
      revealStart: 2.95,
      checkStart: 4.15,
      seed: 420,
    },
    {
      id: 3,
      y: 1375,
      title: "3. Ulangi",
      sub: "Bangun momentum 3 siklus",
      revealStart: 3.25,
      checkStart: 4.65,
      seed: 430,
    },
  ];

  for (let idx = 0; idx < items.length; idx++) {
    const it = items[idx];
    const itemProg = smoothstep(it.revealStart, it.revealStart + 0.55, tau);
    const loopProg = smoothstep(it.revealStart + 0.25, it.revealStart + 0.75, tau);
    const checkProg = easeOutCubic(
      smoothstep(it.checkStart, it.checkStart + 0.45, tau)
    );

    if (itemProg <= 0.01) continue;

    const loopPts = sampleArcPoints(
      305,
      it.y,
      56,
      48,
      -Math.PI * 0.65,
      Math.PI * 1.48,
      32
    );
    drawSketchPolyline(ctx, loopPts, loopProg, {
      color: COL_GEL_BLUE,
      width: 4.5,
      seed: it.seed + 1,
      wobble: 2.2,
    });

    if (it.id === 1) {
      const dialPts = sampleArcPoints(305, it.y + 4, 30, 30, 0, TWO_PI, 24);
      drawSketchPolyline(ctx, dialPts, itemProg, {
        color: COL_SLATE_INK,
        width: 4.5,
        seed: 412,
      });
      drawSketchPolyline(
        ctx,
        [
          [305, it.y - 26],
          [305, it.y - 35],
          [295, it.y - 35],
          [315, it.y - 35],
        ],
        itemProg,
        { color: COL_SLATE_INK, width: 4, seed: 413 }
      );
      drawSketchPolyline(
        ctx,
        [
          [305, it.y + 4],
          [305, it.y - 14],
          [320, it.y + 4],
        ],
        itemProg,
        { color: COL_GEL_BLUE, width: 4.5, seed: 414 }
      );
    } else if (it.id === 2) {
      drawSketchPolyline(
        ctx,
        [
          [282, it.y - 8],
          [324, it.y - 8],
          [320, it.y + 22],
          [286, it.y + 22],
          [282, it.y - 8],
        ],
        itemProg,
        { color: COL_SLATE_INK, width: 4.5, seed: 422 }
      );
      drawSketchPolyline(
        ctx,
        [
          [324, it.y - 2],
          [335, it.y + 4],
          [322, it.y + 14],
        ],
        itemProg,
        { color: COL_SLATE_INK, width: 4, seed: 423 }
      );
      drawSketchPolyline(
        ctx,
        [
          [276, it.y + 27],
          [330, it.y + 27],
        ],
        itemProg,
        { color: COL_SLATE_INK, width: 4, seed: 424 }
      );
      const steamSway = Math.sin(phase * 3) * 3;
      drawSketchPolyline(
        ctx,
        [
          [295, it.y - 14],
          [292 + steamSway, it.y - 24],
          [297 - steamSway, it.y - 33],
        ],
        itemProg,
        { color: COL_GEL_BLUE, width: 3.5, seed: 425, doublePass: false }
      );
      drawSketchPolyline(
        ctx,
        [
          [311, it.y - 14],
          [308 + steamSway, it.y - 24],
          [313 - steamSway, it.y - 33],
        ],
        itemProg,
        { color: COL_GEL_BLUE, width: 3.5, seed: 426, doublePass: false }
      );
    } else if (it.id === 3) {
      const arcTop = sampleArcPoints(
        305,
        it.y,
        28,
        28,
        -Math.PI * 0.85,
        Math.PI * 0.05,
        18
      );
      const arcBot = sampleArcPoints(
        305,
        it.y,
        28,
        28,
        Math.PI * 0.15,
        Math.PI * 1.05,
        18
      );
      drawSketchPolyline(ctx, arcTop, itemProg, {
        color: COL_SLATE_INK,
        width: 4.5,
        seed: 432,
      });
      drawSketchPolyline(ctx, arcBot, itemProg, {
        color: COL_GEL_BLUE,
        width: 4.5,
        seed: 433,
      });
      drawSketchPolyline(
        ctx,
        [
          [324, it.y - 8],
          [333, it.y + 3],
          [340, it.y - 9],
        ],
        itemProg,
        { color: COL_SLATE_INK, width: 4, seed: 434 }
      );
      drawSketchPolyline(
        ctx,
        [
          [286, it.y + 8],
          [277, it.y - 3],
          [270, it.y + 9],
        ],
        itemProg,
        { color: COL_GEL_BLUE, width: 4, seed: 435 }
      );
    }

    drawHighlighterSweep(ctx, 392, it.y - 8, 340, 42, itemProg, {
      fillMain: COL_HILITE_YELLOW,
      fillEdge: COL_HILITE_AMBER,
      seed: it.seed + 5,
    });

    ctx.save();
    ctx.globalAlpha = itemProg;
    ctx.fillStyle = COL_SLATE_INK;
    ctx.font = "900 42px 'Trebuchet MS', 'Arial Rounded MT Bold', sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(it.title, 396, it.y + 4);

    ctx.fillStyle = "#475569";
    ctx.font = "italic 600 28px 'Trebuchet MS', Georgia, serif";
    ctx.fillText(it.sub, 400, it.y + 42);
    ctx.restore();

    drawHighlighterCheckmark(ctx, 880, it.y - 2, 68, checkProg);
  }
}

function drawSpinningCrownStarsAndMemoryCurve(
  ctx: CanvasRenderingContext2D,
  tau: number
): void {
  const phase = (tau / END) * TWO_PI;

  const starPop = easeOutBack(smoothstep(3.65, 4.25, tau));
  if (starPop > 0.01) {
    const stars = [
      { x: 280, y: 415, r: 26, spd: 2.2, col: COL_GEL_BLUE },
      { x: 565, y: 392, r: 30, spd: -2.6, col: COL_SLATE_INK },
      { x: 255, y: 530, r: 22, spd: 3.0, col: COL_SLATE_INK },
      { x: 585, y: 505, r: 24, spd: -2.1, col: COL_GEL_BLUE },
    ];
    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      const twinkle = 0.82 + 0.18 * Math.sin(phase * 4 + i * 1.7);
      drawSketchStar(
        ctx,
        s.x,
        s.y,
        s.r * twinkle,
        tau * s.spd + i,
        starPop,
        s.col,
        true
      );
    }
  }

  const axisProg = smoothstep(3.95, 4.55, tau);
  const curveProg = easeInOutCubic(smoothstep(4.35, 5.85, tau));

  if (axisProg <= 0.01) return;

  const originX = 245;
  const originY = 1765;
  const axisW = 720;
  const axisH = 235;

  drawSketchPolyline(
    ctx,
    [
      [originX, originY - axisH],
      [originX, originY],
      [originX + axisW, originY],
    ],
    axisProg,
    { color: COL_SLATE_INK, width: 5, seed: 501 }
  );

  if (axisProg > 0.8) {
    const ah = (axisProg - 0.8) / 0.2;
    drawSketchPolyline(
      ctx,
      [
        [originX - 12, originY - axisH + 16],
        [originX, originY - axisH],
        [originX + 12, originY - axisH + 16],
      ],
      ah,
      { color: COL_SLATE_INK, width: 4.5, seed: 502 }
    );
    drawSketchPolyline(
      ctx,
      [
        [originX + axisW - 16, originY - 12],
        [originX + axisW, originY],
        [originX + axisW - 16, originY + 12],
      ],
      ah,
      { color: COL_SLATE_INK, width: 4.5, seed: 503 }
    );
  }

  ctx.save();
  ctx.globalAlpha = axisProg;
  ctx.fillStyle = COL_SLATE_INK;
  ctx.font = "900 28px 'Trebuchet MS', 'Arial Rounded MT Bold', sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("DAYA INGAT & FOKUS ↑", originX + 24, originY - axisH + 16);

  ctx.fillStyle = "#475569";
  ctx.font = "700 24px 'Trebuchet MS', sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("Sesi 1", originX + 170, originY + 36);
  ctx.fillText("Sesi 2", originX + 410, originY + 36);
  ctx.fillText("Sesi 3", originX + 640, originY + 36);
  ctx.restore();

  const curvePts: [number, number][] = [
    [originX + 18, originY - 22],
    [originX + 110, originY - 82],
    [originX + 170, originY - 72],
    [originX + 260, originY - 135],
    [originX + 410, originY - 126],
    [originX + 515, originY - 195],
    [originX + 645, originY - 218],
  ];

  if (curveProg > 0.02) {
    drawSketchPolyline(ctx, curvePts, curveProg, {
      color: COL_HILITE_YELLOW,
      width: 24,
      seed: 510,
      wobble: 1,
      doublePass: false,
    });
  }

  drawSketchPolyline(ctx, curvePts, curveProg, {
    color: COL_GEL_BLUE,
    width: 7,
    seed: 511,
    wobble: 1.4,
  });

  const milestones = [
    { idx: 2, threshold: 0.34 },
    { idx: 4, threshold: 0.68 },
    { idx: 6, threshold: 0.96 },
  ];
  for (let m = 0; m < milestones.length; m++) {
    const ms = milestones[m];
    if (curveProg >= ms.threshold) {
      const pt = curvePts[ms.idx];
      ctx.save();
      ctx.fillStyle = m === 2 ? COL_GEL_BLUE : COL_SLATE_INK;
      ctx.beginPath();
      ctx.arc(pt[0], pt[1], m === 2 ? 10 : 7.5, 0, TWO_PI);
      ctx.fill();
      ctx.restore();

      if (m === 2) {
        const peakSpin = smoothstep(5.65, 6.15, tau);
        drawSketchStar(
          ctx,
          pt[0] + 34,
          pt[1] - 18,
          26,
          tau * 2.5,
          peakSpin,
          COL_GEL_BLUE,
          true
        );
      }
    }
  }
}

function drawPageTurnReset(
  ctx: CanvasRenderingContext2D,
  workCanvas: HTMLCanvasElement,
  snapCanvas: HTMLCanvasElement,
  notebookBase: HTMLCanvasElement,
  tau: number
): void {
  if (tau < 6.2) return;

  const u = easeInOutCubic(clamp((tau - 6.2) / 1.8, 0, 1));
  if (u <= 0.001) return;

  const sctx = snapCanvas.getContext("2d");
  if (!sctx) return;
  sctx.clearRect(0, 0, W, H);
  sctx.drawImage(workCanvas, 0, 0);

  const maxDiag = W + H + 120;
  const d = u * maxDiag;

  const pRight = { x: W, y: H - d };
  const pBottom = { x: W - d, y: H };

  ctx.clearRect(0, 0, W, H);

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(pRight.x, pRight.y);
  ctx.lineTo(W, H);
  ctx.lineTo(pBottom.x, pBottom.y);
  ctx.closePath();
  ctx.clip();

  ctx.drawImage(notebookBase, 0, 0);

  const underShadow = ctx.createLinearGradient(
    pRight.x - d * 0.25,
    pRight.y + d * 0.25,
    pRight.x + d * 0.15,
    pRight.y + d * 0.65
  );
  underShadow.addColorStop(0, "rgba(15, 23, 42, 0.28)");
  underShadow.addColorStop(0.45, "rgba(15, 23, 42, 0.08)");
  underShadow.addColorStop(1, "rgba(15, 23, 42, 0)");
  ctx.fillStyle = underShadow;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(W, 0);
  ctx.lineTo(pRight.x, pRight.y);
  ctx.lineTo(pBottom.x, pBottom.y);
  ctx.lineTo(0, H);
  ctx.closePath();
  ctx.clip();
  ctx.drawImage(snapCanvas, 0, 0);
  ctx.restore();

  const tipX = W - d;
  const tipY = H - d;

  if (u < 0.995) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(pRight.x, pRight.y);
    ctx.quadraticCurveTo(
      lerp(pRight.x, tipX, 0.52) - 18,
      lerp(pRight.y, tipY, 0.52) - 18,
      tipX,
      tipY
    );
    ctx.quadraticCurveTo(
      lerp(tipX, pBottom.x, 0.48) - 18,
      lerp(tipY, pBottom.y, 0.48) - 18,
      pBottom.x,
      pBottom.y
    );
    ctx.closePath();

    const foldGrad = ctx.createLinearGradient(
      (pRight.x + pBottom.x) * 0.5,
      (pRight.y + pBottom.y) * 0.5,
      tipX,
      tipY
    );
    foldGrad.addColorStop(0.0, "#E2E0D5");
    foldGrad.addColorStop(0.22, "#FFFFFF");
    foldGrad.addColorStop(0.55, COL_PAPER_BACK);
    foldGrad.addColorStop(1.0, "#DCD9CC");

    ctx.shadowColor = "rgba(15, 23, 42, 0.25)";
    ctx.shadowBlur = 24;
    ctx.shadowOffsetX = -10;
    ctx.shadowOffsetY = -10;
    ctx.fillStyle = foldGrad;
    ctx.fill();

    ctx.shadowBlur = 0;
    ctx.strokeStyle = "rgba(148, 163, 184, 0.65)";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }
}

export function renderSketchnoteShowcase(
  targetCtx: CanvasRenderingContext2D,
  w: number,
  h: number,
  elapsedSec: number
): void {
  const safeT = Number.isFinite(elapsedSec) ? elapsedSec : 0;
  const tau = ((safeT % END) + END) % END;

  const notebookBase = getNotebookBase();
  const canvases = getWorkCanvases();
  if (!notebookBase || !canvases) return;

  const wctx = canvases.work.getContext("2d");
  if (!wctx) return;

  wctx.clearRect(0, 0, W, H);
  wctx.drawImage(notebookBase, 0, 0);

  drawHeaderAndMarginDoodles(wctx, tau);
  drawIdeaLightbulbAndHourglass(wctx, tau);
  drawBranchingArrowsAndThreeSecrets(wctx, tau);
  drawSpinningCrownStarsAndMemoryCurve(wctx, tau);
  drawPageTurnReset(wctx, canvases.work, canvases.snap, notebookBase, tau);

  targetCtx.save();
  targetCtx.clearRect(0, 0, w, h);

  const scale = Math.max(w / W, h / H);
  const dx = (w - W * scale) * 0.5;
  const dy = (h - H * scale) * 0.5;
  targetCtx.translate(dx, dy);
  targetCtx.scale(scale, scale);
  targetCtx.drawImage(canvases.work, 0, 0);

  targetCtx.restore();
}

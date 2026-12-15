const W = 1080;
const H = 1920;
const CX = 540;
const CY = 960;
const END = 8;
const TWO_PI = Math.PI * 2;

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

interface Splatter {
  x: number;
  y: number;
  r: number;
  type: number;
  baseAlpha: number;
  pulsePhase: number;
}

interface Firefly {
  x0: number;
  y0: number;
  riseHeight: number;
  swayAmp: number;
  swayFreq: number;
  phase: number;
  r: number;
  isGold: boolean;
  delay: number;
}

let cachedPaperCanvas: HTMLCanvasElement | null = null;
let cachedSplatters: Splatter[] | null = null;
let cachedFireflies: Firefly[] | null = null;

function getPaperCanvas(): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;
  if (cachedPaperCanvas) return cachedPaperCanvas;

  const paperCanvas = document.createElement("canvas");
  paperCanvas.width = W;
  paperCanvas.height = H;
  const pctx = paperCanvas.getContext("2d");
  if (!pctx) return null;

  const rng = mulberry32(20261216);

  const baseGrad = pctx.createLinearGradient(0, 0, W, H);
  baseGrad.addColorStop(0, "#FCF9F3");
  baseGrad.addColorStop(0.5, "#FBF8F1");
  baseGrad.addColorStop(1, "#F6F0E4");
  pctx.fillStyle = baseGrad;
  pctx.fillRect(0, 0, W, H);

  const vig = pctx.createRadialGradient(CX, CY, 340, CX, CY, 1180);
  vig.addColorStop(0, "rgba(251, 248, 241, 0)");
  vig.addColorStop(0.75, "rgba(243, 232, 212, 0.25)");
  vig.addColorStop(1, "rgba(229, 212, 186, 0.48)");
  pctx.fillStyle = vig;
  pctx.fillRect(0, 0, W, H);

  for (let i = 0; i < 6500; i++) {
    const x = rng() * W;
    const y = rng() * H;
    const r = 0.7 + rng() * 1.9;
    const isHighlight = rng() > 0.52;
    pctx.fillStyle = isHighlight
      ? `rgba(255, 255, 255, ${(0.16 + rng() * 0.22).toFixed(3)})`
      : `rgba(205, 190, 168, ${(0.045 + rng() * 0.065).toFixed(3)})`;
    pctx.beginPath();
    pctx.arc(x, y, r, 0, TWO_PI);
    pctx.fill();
  }

  pctx.lineCap = "round";
  for (let i = 0; i < 420; i++) {
    const x = rng() * W;
    const y = rng() * H;
    const ang = rng() * TWO_PI;
    const len = 10 + rng() * 28;
    const curve = (rng() - 0.5) * 10;
    const mx = x + Math.cos(ang) * len * 0.5 - Math.sin(ang) * curve;
    const my = y + Math.sin(ang) * len * 0.5 + Math.cos(ang) * curve;
    const ex = x + Math.cos(ang) * len;
    const ey = y + Math.sin(ang) * len;
    pctx.strokeStyle =
      rng() > 0.5
        ? "rgba(198, 182, 158, 0.09)"
        : "rgba(255, 255, 255, 0.26)";
    pctx.lineWidth = 0.8 + rng() * 1.1;
    pctx.beginPath();
    pctx.moveTo(x, y);
    pctx.quadraticCurveTo(mx, my, ex, ey);
    pctx.stroke();
  }

  for (let i = 0; i < 95; i++) {
    const x = rng() * W;
    const y = rng() * H;
    const r = 1.2 + rng() * 3.8;
    const kind = i % 3;
    pctx.fillStyle =
      kind === 0
        ? "rgba(13, 148, 136, 0.07)"
        : kind === 1
          ? "rgba(244, 114, 182, 0.08)"
          : "rgba(245, 158, 11, 0.08)";
    pctx.beginPath();
    pctx.arc(x, y, r, 0, TWO_PI);
    pctx.fill();
  }

  cachedPaperCanvas = paperCanvas;
  return cachedPaperCanvas;
}

function getPondSplatters(): Splatter[] {
  if (cachedSplatters) return cachedSplatters;
  const rng = mulberry32(449912);
  const arr: Splatter[] = [];
  for (let i = 0; i < 84; i++) {
    const ang = rng() * TWO_PI;
    const dist = 210 + rng() * 440;
    arr.push({
      x: CX + Math.cos(ang) * dist,
      y: CY + Math.sin(ang) * dist * 1.25,
      r: 2.2 + rng() * 8.5,
      type: i % 4,
      baseAlpha: 0.14 + rng() * 0.24,
      pulsePhase: rng() * TWO_PI,
    });
  }
  cachedSplatters = arr;
  return cachedSplatters;
}

function getPigmentFireflies(): Firefly[] {
  if (cachedFireflies) return cachedFireflies;
  const rng = mulberry32(773319);
  const arr: Firefly[] = [];
  for (let i = 0; i < 48; i++) {
    arr.push({
      x0: CX + (rng() - 0.5) * 760,
      y0: 460 + rng() * 1120,
      riseHeight: 280 + rng() * 420,
      swayAmp: 22 + rng() * 58,
      swayFreq: 1 + Math.floor(rng() * 2),
      phase: rng() * TWO_PI,
      r: 4 + rng() * 11,
      isGold: rng() > 0.44,
      delay: rng() * 0.9,
    });
  }
  cachedFireflies = arr;
  return cachedFireflies;
}

function traceOrganicBlob(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  rot: number,
  seed: number,
  wobbleAmp: number,
  lobes = 14
) {
  const pts: { x: number; y: number }[] = [];
  for (let i = 0; i < lobes; i++) {
    const a = (i / lobes) * TWO_PI;
    const n1 = Math.sin(a * 3 + hash1(seed + i * 1.7) * TWO_PI) * wobbleAmp;
    const n2 =
      Math.cos(a * 2 - hash1(seed * 2.3 + i) * TWO_PI) * (wobbleAmp * 0.65);
    const scale = 1 + n1 + n2;
    const lx = Math.cos(a) * rx * scale;
    const ly = Math.sin(a) * ry * scale;
    const wx = cx + lx * Math.cos(rot) - ly * Math.sin(rot);
    const wy = cy + lx * Math.sin(rot) + ly * Math.cos(rot);
    pts.push({ x: wx, y: wy });
  }

  ctx.beginPath();
  for (let i = 0; i < lobes; i++) {
    const curr = pts[i];
    const next = pts[(i + 1) % lobes];
    const mx = (curr.x + next.x) * 0.5;
    const my = (curr.y + next.y) * 0.5;
    if (i === 0) {
      const prev = pts[lobes - 1];
      ctx.moveTo((prev.x + curr.x) * 0.5, (prev.y + curr.y) * 0.5);
    }
    ctx.quadraticCurveTo(curr.x, curr.y, mx, my);
  }
  ctx.closePath();
}

interface BloomOpts {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  rot?: number;
  innerRgb: [number, number, number];
  outerRgb: [number, number, number];
  rimRgb: [number, number, number];
  alpha?: number;
  seed?: number;
  wobble?: number;
  layers?: number;
}

function drawWatercolorBloom(ctx: CanvasRenderingContext2D, opts: BloomOpts) {
  const {
    cx,
    cy,
    rx,
    ry,
    rot = 0,
    innerRgb,
    outerRgb,
    rimRgb,
    alpha = 0.22,
    seed = 1,
    wobble = 0.11,
    layers = 4,
  } = opts;

  ctx.save();
  for (let l = 0; l < layers; l++) {
    const frac = l / Math.max(1, layers - 1);
    const ox = (hash1(seed + l * 19) - 0.5) * rx * 0.08;
    const oy = (hash1(seed + l * 31) - 0.5) * ry * 0.08;
    const sRx = rx * lerp(1.04, 0.82, frac);
    const sRy = ry * lerp(1.04, 0.82, frac);
    const layerRot = rot + (hash1(seed + l * 43) - 0.5) * 0.25;

    traceOrganicBlob(
      ctx,
      cx + ox,
      cy + oy,
      sRx,
      sRy,
      layerRot,
      seed + l * 7,
      wobble,
      16
    );

    const maxR = Math.max(sRx, sRy);
    const grad = ctx.createRadialGradient(
      cx + ox - sRx * 0.12,
      cy + oy - sRy * 0.12,
      maxR * 0.05,
      cx + ox,
      cy + oy,
      maxR * 1.05
    );
    const layerAlpha = alpha * (l === 0 ? 0.65 : 0.85);
    grad.addColorStop(
      0,
      `rgba(${innerRgb[0]}, ${innerRgb[1]}, ${innerRgb[2]}, ${(layerAlpha * 1.15).toFixed(4)})`
    );
    grad.addColorStop(
      0.68,
      `rgba(${outerRgb[0]}, ${outerRgb[1]}, ${outerRgb[2]}, ${(layerAlpha * 0.88).toFixed(4)})`
    );
    grad.addColorStop(
      1,
      `rgba(${rimRgb[0]}, ${rimRgb[1]}, ${rimRgb[2]}, ${(layerAlpha * 1.05).toFixed(4)})`
    );

    ctx.fillStyle = grad;
    ctx.fill();

    if (l === 0 || l === layers - 1) {
      ctx.strokeStyle = `rgba(${rimRgb[0]}, ${rimRgb[1]}, ${rimRgb[2]}, ${(alpha * 0.55).toFixed(4)})`;
      ctx.lineWidth = l === 0 ? 2.4 : 1.5;
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawPondAndDroplet(ctx: CanvasRenderingContext2D, tau: number) {
  const phase = (tau / END) * TWO_PI;
  const bloomGrow = smoothstep(0.32, 2.55, tau);
  const bloomSettle = 1 - smoothstep(6.2, 7.95, tau);
  const pondBloom =
    lerp(0.82, 1.04, bloomGrow * bloomSettle) + Math.sin(phase) * 0.015;

  drawWatercolorBloom(ctx, {
    cx: CX + Math.sin(phase) * 10,
    cy: CY + Math.cos(phase) * 12,
    rx: 430 * pondBloom,
    ry: 560 * pondBloom,
    rot: Math.sin(phase) * 0.04,
    innerRgb: [45, 212, 191],
    outerRgb: [13, 148, 136],
    rimRgb: [17, 94, 89],
    alpha: 0.21,
    seed: 101,
    wobble: 0.095,
    layers: 4,
  });

  drawWatercolorBloom(ctx, {
    cx: CX - 32 + Math.cos(phase + 0.8) * 12,
    cy: CY + 45 + Math.sin(phase + 0.8) * 14,
    rx: 350 * pondBloom,
    ry: 490 * pondBloom,
    rot: -0.14 + Math.cos(phase) * 0.03,
    innerRgb: [94, 234, 212],
    outerRgb: [13, 148, 136],
    rimRgb: [15, 118, 110],
    alpha: 0.16,
    seed: 207,
    wobble: 0.12,
    layers: 3,
  });

  const sunPulse = 0.85 + 0.15 * Math.sin(phase * 2);
  drawWatercolorBloom(ctx, {
    cx: CX + 45 + Math.sin(phase) * 18,
    cy: CY - 85 + Math.cos(phase) * 16,
    rx: 255 * pondBloom * sunPulse,
    ry: 310 * pondBloom * sunPulse,
    rot: 0.22,
    innerRgb: [253, 230, 138],
    outerRgb: [245, 158, 11],
    rimRgb: [217, 119, 6],
    alpha: 0.15,
    seed: 313,
    wobble: 0.13,
    layers: 3,
  });

  const pondSplatters = getPondSplatters();
  ctx.save();
  for (let i = 0; i < pondSplatters.length; i++) {
    const sp = pondSplatters[i];
    const sx =
      CX + (sp.x - CX) * pondBloom + Math.sin(phase + sp.pulsePhase) * 4;
    const sy =
      CY + (sp.y - CY) * pondBloom + Math.cos(phase + sp.pulsePhase) * 4;
    const a =
      sp.baseAlpha * (0.75 + 0.25 * Math.sin(phase * 2 + sp.pulsePhase));
    const col =
      sp.type === 0
        ? `rgba(13, 148, 136, ${a.toFixed(3)})`
        : sp.type === 1
          ? `rgba(244, 114, 182, ${a.toFixed(3)})`
          : sp.type === 2
            ? `rgba(245, 158, 11, ${(a * 1.1).toFixed(3)})`
            : `rgba(251, 113, 133, ${a.toFixed(3)})`;
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(sx, sy, sp.r, 0, TWO_PI);
    ctx.fill();
  }
  ctx.restore();

  if (tau < 0.48) {
    const dropU = clamp(tau / 0.45, 0, 1);
    const dropY = lerp(690, CY, dropU * dropU);
    const dropAlpha = 1 - smoothstep(0.38, 0.48, tau);
    ctx.save();
    ctx.globalAlpha = dropAlpha;
    const dGrad = ctx.createRadialGradient(
      CX - 4,
      dropY - 6,
      2,
      CX,
      dropY,
      22
    );
    dGrad.addColorStop(0, "rgba(253, 230, 138, 0.95)");
    dGrad.addColorStop(0.5, "rgba(45, 212, 191, 0.85)");
    dGrad.addColorStop(1, "rgba(13, 148, 136, 0.3)");
    ctx.fillStyle = dGrad;
    ctx.beginPath();
    ctx.moveTo(CX, dropY - 26);
    ctx.bezierCurveTo(
      CX + 16,
      dropY - 4,
      CX + 18,
      dropY + 18,
      CX,
      dropY + 18
    );
    ctx.bezierCurveTo(
      CX - 18,
      dropY + 18,
      CX - 16,
      dropY - 4,
      CX,
      dropY - 26
    );
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  const rippleStarts = [0.35, 0.85, 1.35, 6.85];
  ctx.save();
  for (let r = 0; r < rippleStarts.length; r++) {
    let dt = tau - rippleStarts[r];
    if (dt < 0) dt += END;
    if (dt >= 0 && dt <= 2.4) {
      const prog = dt / 2.4;
      const eased = easeOutCubic(prog);
      const rRx = 26 + eased * 370;
      const rRy = 32 + eased * 450;
      const rAlpha = (1 - prog) * (1 - prog) * 0.32;

      traceOrganicBlob(
        ctx,
        CX,
        CY,
        rRx,
        rRy,
        phase * 0.2 + r,
        500 + r * 17,
        0.045,
        24
      );
      ctx.strokeStyle =
        r % 2 === 0
          ? `rgba(17, 94, 89, ${rAlpha.toFixed(3)})`
          : `rgba(245, 158, 11, ${(rAlpha * 0.95).toFixed(3)})`;
      ctx.lineWidth = lerp(4.5, 1.2, prog);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawLilypads(ctx: CanvasRenderingContext2D, tau: number) {
  const phase = (tau / END) * TWO_PI;
  const pads = [
    { bx: CX - 245, by: CY - 240, r: 96, notchAng: 0.65, seed: 11 },
    { bx: CX + 255, by: CY - 165, r: 84, notchAng: 2.35, seed: 23 },
    { bx: CX - 220, by: CY + 275, r: 108, notchAng: -0.85, seed: 37 },
    { bx: CX + 235, by: CY + 255, r: 88, notchAng: 3.75, seed: 51 },
  ];

  ctx.save();
  for (let i = 0; i < pads.length; i++) {
    const p = pads[i];
    const px = p.bx + Math.sin(phase + i * 1.5) * 14;
    const py = p.by + Math.cos(phase + i * 1.2) * 12;
    const rot = p.notchAng + Math.sin(phase + i) * 0.08;

    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(rot);

    for (let l = 0; l < 3; l++) {
      const rad = p.r * lerp(1.03, 0.85, l / 2);
      const ox = (hash1(p.seed + l * 7) - 0.5) * 8;
      const oy = (hash1(p.seed + l * 13) - 0.5) * 8;

      ctx.beginPath();
      ctx.moveTo(ox, oy);
      const steps = 20;
      const startA = 0.24;
      const endA = TWO_PI - 0.24;
      for (let s = 0; s <= steps; s++) {
        const a = lerp(startA, endA, s / steps);
        const wob = 1 + 0.06 * Math.sin(a * 4 + p.seed + l);
        const vx = ox + Math.cos(a) * rad * wob;
        const vy = oy + Math.sin(a) * rad * 0.92 * wob;
        ctx.lineTo(vx, vy);
      }
      ctx.closePath();

      const pGrad = ctx.createRadialGradient(ox, oy, 6, ox, oy, rad);
      pGrad.addColorStop(0, "rgba(167, 243, 208, 0.34)");
      pGrad.addColorStop(0.65, "rgba(52, 211, 153, 0.26)");
      pGrad.addColorStop(1, "rgba(5, 150, 105, 0.32)");
      ctx.fillStyle = pGrad;
      ctx.fill();

      if (l === 0) {
        ctx.strokeStyle = "rgba(6, 95, 70, 0.22)";
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }

    ctx.strokeStyle = "rgba(236, 253, 245, 0.35)";
    ctx.lineWidth = 1.4;
    for (let v = 0; v < 6; v++) {
      const va = lerp(0.55, TWO_PI - 0.55, v / 5);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(va) * p.r * 0.78, Math.sin(va) * p.r * 0.72);
      ctx.stroke();
    }

    ctx.restore();
  }
  ctx.restore();
}

interface KoiStyle {
  angleOffset: number;
  swimPhase: number;
  baseRgb: [number, number, number];
  spotRgb: [number, number, number];
  rimRgb: [number, number, number];
  finRgb: [number, number, number];
}

function drawSingleWatercolorKoi(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  heading: number,
  scale: number,
  alpha: number,
  tau: number,
  style: KoiStyle
) {
  ctx.save();
  ctx.globalAlpha = alpha * 0.92;
  ctx.translate(x, y);
  ctx.rotate(heading);
  ctx.scale(scale, scale);

  const wiggleFreq = tau * 7.5 + style.swimPhase;
  const spine: { x: number; y: number; w: number; u: number }[] = [];
  const segs = 18;
  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const sx = lerp(72, -116, u);
    const amp = Math.pow(u, 1.55) * 24;
    const sy = Math.sin(wiggleFreq - u * 4.4) * amp;

    let halfW = 0;
    if (u < 0.28) {
      halfW = Math.sin((u / 0.28) * Math.PI * 0.5) * 26;
    } else if (u < 0.72) {
      halfW = lerp(26, 6, (u - 0.28) / 0.44);
    } else {
      const tailU = (u - 0.72) / 0.28;
      halfW = lerp(6, 30, Math.sin(tailU * Math.PI * 0.65));
    }

    spine.push({ x: sx, y: sy, w: halfW, u });
  }

  const finFlap = Math.sin(wiggleFreq - 0.8) * 0.25;
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(28, side * 18);
    ctx.rotate(side * (0.55 + finFlap));

    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-14, side * 34, -44, side * 42, -56, side * 18);
    ctx.bezierCurveTo(-40, side * 8, -18, side * 4, 0, 0);
    ctx.closePath();

    ctx.fillStyle = `rgba(${style.finRgb[0]}, ${style.finRgb[1]}, ${style.finRgb[2]}, 0.34)`;
    ctx.fill();
    ctx.strokeStyle = `rgba(${style.rimRgb[0]}, ${style.rimRgb[1]}, ${style.rimRgb[2]}, 0.20)`;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();
  }

  for (let pass = 0; pass < 2; pass++) {
    const wScale = pass === 0 ? 1.05 : 0.88;
    const yOff = pass === 0 ? 0 : 1.5;

    ctx.beginPath();
    for (let i = 0; i <= segs; i++) {
      const p = spine[i];
      const px = p.x;
      const py = p.y + yOff - p.w * wScale;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    const tailMid = spine[segs];
    ctx.lineTo(tailMid.x + 12, tailMid.y + yOff);
    for (let i = segs; i >= 0; i--) {
      const p = spine[i];
      const px = p.x;
      const py = p.y + yOff + p.w * wScale;
      ctx.lineTo(px, py);
    }
    ctx.closePath();

    const bodyGrad = ctx.createLinearGradient(72, 0, -116, 0);
    bodyGrad.addColorStop(
      0,
      `rgba(${style.baseRgb[0]}, ${style.baseRgb[1]}, ${style.baseRgb[2]}, 0.72)`
    );
    bodyGrad.addColorStop(
      0.55,
      `rgba(${style.spotRgb[0]}, ${style.spotRgb[1]}, ${style.spotRgb[2]}, 0.56)`
    );
    bodyGrad.addColorStop(
      1,
      `rgba(${style.finRgb[0]}, ${style.finRgb[1]}, ${style.finRgb[2]}, 0.32)`
    );
    ctx.fillStyle = bodyGrad;
    ctx.fill();

    if (pass === 0) {
      ctx.strokeStyle = `rgba(${style.rimRgb[0]}, ${style.rimRgb[1]}, ${style.rimRgb[2]}, 0.24)`;
      ctx.lineWidth = 1.8;
      ctx.stroke();
    }
  }

  const patches = [
    { idx: 3, rx: 18, ry: 13 },
    { idx: 7, rx: 22, ry: 12 },
    { idx: 11, rx: 14, ry: 8 },
  ];
  for (let pt = 0; pt < patches.length; pt++) {
    const sp = spine[patches[pt].idx];
    traceOrganicBlob(
      ctx,
      sp.x,
      sp.y,
      patches[pt].rx,
      patches[pt].ry,
      0.2 * pt,
      900 + pt * 13,
      0.14,
      10
    );
    ctx.fillStyle = `rgba(${style.spotRgb[0]}, ${style.spotRgb[1]}, ${style.spotRgb[2]}, 0.48)`;
    ctx.fill();
  }

  ctx.strokeStyle = `rgba(${style.rimRgb[0]}, ${style.rimRgb[1]}, ${style.rimRgb[2]}, 0.28)`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 4; i <= 13; i++) {
    const p = spine[i];
    if (i === 4) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  }
  ctx.stroke();

  ctx.restore();
}

function drawKoiPair(ctx: CanvasRenderingContext2D, tau: number) {
  const emerge = easeOutCubic(smoothstep(2.35, 3.05, tau));
  const dive = easeInOutCubic(smoothstep(6.35, 7.65, tau));
  const visibility = clamp(emerge * (1 - dive), 0, 1);

  if (visibility <= 0.005) return;

  const swimSpan = smoothstep(2.2, 7.8, tau);
  const baseOrbit = swimSpan * Math.PI * 2.35 - 0.6;
  const orbitRx = lerp(95, 255, emerge) * lerp(1.0, 0.38, dive);
  const orbitRy = lerp(115, 325, emerge) * lerp(1.0, 0.38, dive);
  const koiScale = lerp(0.55, 1.0, emerge) * lerp(1.0, 0.52, dive);

  const kois: KoiStyle[] = [
    {
      angleOffset: 0,
      swimPhase: 0,
      baseRgb: [251, 207, 232],
      spotRgb: [244, 114, 182],
      rimRgb: [219, 39, 119],
      finRgb: [249, 168, 212],
    },
    {
      angleOffset: Math.PI,
      swimPhase: 2.1,
      baseRgb: [253, 186, 116],
      spotRgb: [249, 115, 22],
      rimRgb: [225, 29, 72],
      finRgb: [251, 113, 133],
    },
  ];

  for (let k = 0; k < kois.length; k++) {
    const koi = kois[k];
    const theta = baseOrbit + koi.angleOffset;
    const kx = CX + Math.cos(theta) * orbitRx;
    const ky = CY + Math.sin(theta) * orbitRy;

    const tx = -Math.sin(theta) * orbitRx;
    const ty = Math.cos(theta) * orbitRy;
    const heading = Math.atan2(ty, tx);

    for (let rp = 1; rp <= 3; rp++) {
      const lagTheta = theta - rp * 0.26;
      const rxPos = CX + Math.cos(lagTheta) * orbitRx;
      const ryPos = CY + Math.sin(lagTheta) * orbitRy;
      const ringR = (18 + rp * 24) * koiScale;
      const ringAlpha = visibility * (0.28 - rp * 0.07);

      if (ringAlpha > 0.01) {
        ctx.save();
        traceOrganicBlob(
          ctx,
          rxPos,
          ryPos,
          ringR,
          ringR * 0.88,
          lagTheta,
          800 + k * 50 + rp,
          0.06,
          18
        );
        ctx.strokeStyle = `rgba(17, 94, 89, ${ringAlpha.toFixed(3)})`;
        ctx.lineWidth = 2.2 - rp * 0.4;
        ctx.stroke();
        ctx.restore();
      }
    }

    drawSingleWatercolorKoi(
      ctx,
      kx,
      ky,
      heading,
      koiScale,
      visibility,
      tau,
      koi
    );
  }
}

function drawLotusPetal(
  ctx: CanvasRenderingContext2D,
  angle: number,
  length: number,
  width: number,
  innerCol: string,
  outerCol: string,
  rimCol: string,
  seed: number
) {
  ctx.save();
  ctx.rotate(angle);

  for (let pass = 0; pass < 2; pass++) {
    const sL = length * (pass === 0 ? 1.02 : 0.88);
    const sW = width * (pass === 0 ? 1.03 : 0.86);
    const wob = (hash1(seed + pass * 11) - 0.5) * 3;

    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(
      -sW * 0.65,
      -sL * 0.32,
      -sW * 0.55 + wob,
      -sL * 0.78,
      0,
      -sL
    );
    ctx.bezierCurveTo(
      sW * 0.55 + wob,
      -sL * 0.78,
      sW * 0.65,
      -sL * 0.32,
      0,
      0
    );
    ctx.closePath();

    const pGrad = ctx.createLinearGradient(0, 0, 0, -sL);
    pGrad.addColorStop(0, innerCol);
    pGrad.addColorStop(0.68, outerCol);
    pGrad.addColorStop(1, rimCol);
    ctx.fillStyle = pGrad;
    ctx.fill();

    if (pass === 0) {
      ctx.strokeStyle = rimCol;
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
  }

  ctx.restore();
}

function drawLotusBlossom(ctx: CanvasRenderingContext2D, tau: number) {
  const phase = (tau / END) * TWO_PI;
  const openEase = easeInOutCubic(smoothstep(3.75, 5.25, tau));
  const closeEase = easeInOutCubic(smoothstep(6.45, 7.85, tau));
  const bloom = clamp(openEase * (1 - closeEase), 0, 1);

  const floatX = Math.sin(phase) * 5;
  const floatY = Math.cos(phase) * 6;

  ctx.save();
  ctx.translate(CX + floatX, CY + floatY);

  const auraR = lerp(52, 165, bloom);
  const aura = ctx.createRadialGradient(0, 0, 8, 0, 0, auraR);
  aura.addColorStop(
    0,
    `rgba(253, 230, 138, ${(0.28 + bloom * 0.24).toFixed(3)})`
  );
  aura.addColorStop(
    0.55,
    `rgba(244, 114, 182, ${(0.18 + bloom * 0.16).toFixed(3)})`
  );
  aura.addColorStop(1, "rgba(13, 148, 136, 0)");
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, 0, auraR, 0, TWO_PI);
  ctx.fill();

  const outerCount = 10;
  const outerLen = lerp(42, 128, bloom);
  const outerWid = lerp(24, 62, bloom);
  for (let i = 0; i < outerCount; i++) {
    const ang = (i / outerCount) * TWO_PI + Math.sin(phase + i) * 0.03;
    drawLotusPetal(
      ctx,
      ang,
      outerLen,
      outerWid,
      "rgba(253, 230, 138, 0.36)",
      "rgba(244, 114, 182, 0.42)",
      "rgba(219, 39, 119, 0.26)",
      100 + i * 7
    );
  }

  const midCount = 8;
  const midLen = lerp(34, 98, bloom);
  const midWid = lerp(20, 50, bloom);
  for (let i = 0; i < midCount; i++) {
    const ang = ((i + 0.5) / midCount) * TWO_PI - Math.sin(phase + i) * 0.03;
    drawLotusPetal(
      ctx,
      ang,
      midLen,
      midWid,
      "rgba(254, 240, 138, 0.44)",
      "rgba(251, 207, 232, 0.55)",
      "rgba(244, 114, 182, 0.32)",
      200 + i * 11
    );
  }

  const innerCount = 6;
  const innerLen = lerp(24, 66, bloom);
  const innerWid = lerp(16, 36, bloom);
  for (let i = 0; i < innerCount; i++) {
    const ang = (i / innerCount) * TWO_PI + 0.26;
    drawLotusPetal(
      ctx,
      ang,
      innerLen,
      innerWid,
      "rgba(255, 251, 235, 0.65)",
      "rgba(253, 230, 138, 0.58)",
      "rgba(245, 158, 11, 0.30)",
      300 + i * 13
    );
  }

  const coreR = lerp(12, 26, bloom);
  const coreGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, coreR);
  coreGrad.addColorStop(0, "rgba(254, 243, 199, 0.92)");
  coreGrad.addColorStop(0.55, "rgba(245, 158, 11, 0.78)");
  coreGrad.addColorStop(1, "rgba(217, 119, 6, 0.25)");
  ctx.fillStyle = coreGrad;
  ctx.beginPath();
  ctx.arc(0, 0, coreR, 0, TWO_PI);
  ctx.fill();

  if (bloom > 0.15) {
    const pollenCount = 12;
    for (let p = 0; p < pollenCount; p++) {
      const pa = (p / pollenCount) * TWO_PI + phase;
      const pr = coreR * (1.15 + 0.25 * Math.sin(p * 2.1));
      ctx.fillStyle = `rgba(245, 158, 11, ${(bloom * 0.65).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(Math.cos(pa) * pr, Math.sin(pa) * pr, 2.6, 0, TWO_PI);
      ctx.fill();
    }
  }

  ctx.restore();
}

function drawPigmentFireflies(ctx: CanvasRenderingContext2D, tau: number) {
  const riseIn = smoothstep(3.75, 4.45, tau);
  const fadeOut = 1 - smoothstep(6.45, 7.65, tau);
  const env = clamp(riseIn * fadeOut, 0, 1);

  if (env <= 0.005) return;

  const phase = (tau / END) * TWO_PI;
  const driftProg = clamp((tau - 3.75) / 3.9, 0, 1);
  const pigmentFireflies = getPigmentFireflies();

  ctx.save();
  for (let i = 0; i < pigmentFireflies.length; i++) {
    const f = pigmentFireflies[i];
    const localU = clamp((driftProg - f.delay * 0.25) / 0.75, 0, 1);
    if (localU <= 0.01) continue;

    const fy = f.y0 - easeOutCubic(localU) * f.riseHeight;
    const fx = f.x0 + Math.sin(phase * f.swayFreq + f.phase) * f.swayAmp;
    const twinkle = 0.65 + 0.35 * Math.sin(phase * 3 + f.phase * 2);
    const alpha = env * Math.sin(localU * Math.PI) * twinkle * 0.68;

    if (alpha <= 0.01) continue;

    const haloR = f.r * 2.6;
    const grad = ctx.createRadialGradient(fx, fy, 1, fx, fy, haloR);
    if (f.isGold) {
      grad.addColorStop(
        0,
        `rgba(253, 230, 138, ${(alpha * 1.1).toFixed(3)})`
      );
      grad.addColorStop(
        0.5,
        `rgba(245, 158, 11, ${(alpha * 0.65).toFixed(3)})`
      );
      grad.addColorStop(1, "rgba(245, 158, 11, 0)");
    } else {
      grad.addColorStop(
        0,
        `rgba(251, 207, 232, ${(alpha * 1.1).toFixed(3)})`
      );
      grad.addColorStop(
        0.5,
        `rgba(244, 114, 182, ${(alpha * 0.65).toFixed(3)})`
      );
      grad.addColorStop(1, "rgba(244, 114, 182, 0)");
    }

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(fx, fy, haloR, 0, TWO_PI);
    ctx.fill();

    ctx.fillStyle = f.isGold
      ? `rgba(217, 119, 6, ${(alpha * 0.55).toFixed(3)})`
      : `rgba(219, 39, 119, ${(alpha * 0.48).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(fx, fy, f.r * 0.48, 0, TWO_PI);
    ctx.fill();
  }
  ctx.restore();
}

function drawTwilightPerimeterWash(ctx: CanvasRenderingContext2D, tau: number) {
  let twilightAlpha = 0;
  if (tau >= 6.35) {
    const inW = smoothstep(6.35, 7.35, tau);
    const outW = 1 - smoothstep(7.45, 8.0, tau);
    twilightAlpha = inW * outW;
  }

  if (twilightAlpha <= 0.005) return;

  ctx.save();
  ctx.globalAlpha = twilightAlpha;

  drawWatercolorBloom(ctx, {
    cx: 120,
    cy: 220,
    rx: 460,
    ry: 520,
    rot: 0.35,
    innerRgb: [253, 164, 175],
    outerRgb: [192, 132, 252],
    rimRgb: [147, 51, 234],
    alpha: 0.18,
    seed: 611,
    wobble: 0.14,
    layers: 3,
  });

  drawWatercolorBloom(ctx, {
    cx: W - 120,
    cy: H - 220,
    rx: 480,
    ry: 540,
    rot: -0.4,
    innerRgb: [253, 186, 116],
    outerRgb: [244, 114, 182],
    rimRgb: [192, 132, 252],
    alpha: 0.18,
    seed: 719,
    wobble: 0.14,
    layers: 3,
  });

  const edgeGrad = ctx.createRadialGradient(CX, CY, 420, CX, CY, 1150);
  edgeGrad.addColorStop(0, "rgba(251, 248, 241, 0)");
  edgeGrad.addColorStop(0.65, "rgba(253, 164, 175, 0.14)");
  edgeGrad.addColorStop(1, "rgba(192, 132, 252, 0.26)");
  ctx.fillStyle = edgeGrad;
  ctx.fillRect(0, 0, W, H);

  ctx.restore();
}

export function renderWatercolorShowcase(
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

  const paperCanvas = getPaperCanvas();
  if (paperCanvas) {
    targetCtx.drawImage(paperCanvas, 0, 0);
  } else {
    targetCtx.fillStyle = "#FBF8F1";
    targetCtx.fillRect(0, 0, W, H);
  }

  drawPondAndDroplet(targetCtx, tau);
  drawLilypads(targetCtx, tau);
  drawKoiPair(targetCtx, tau);
  drawLotusBlossom(targetCtx, tau);
  drawPigmentFireflies(targetCtx, tau);
  drawTwilightPerimeterWash(targetCtx, tau);

  targetCtx.restore();
}

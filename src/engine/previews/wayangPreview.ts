const W = 1080;
const H = 1920;
const CX = 540;
const CY = 920;
const END = 8;
const TWO_PI = Math.PI * 2;

const COL_KELIR_DARK = "#24110B";
const COL_KELIR_WARM = "#381B12";
const COL_LEATHER_INK = "#160905";
const COL_LEATHER_MID = "#2B130B";
const COL_GOLD = "#F59E0B";
const COL_GOLD_BRIGHT = "#FBBF24";
const COL_GOLD_LIGHT = "#FDE68A";
const COL_AMBER_GLOW = "#EA580C";
const COL_SAGA_RED = "#EF4444";
const COL_SAGA_DEEP = "#991B1B";

function hash2d(x: number, y: number): number {
  const h = Math.sin(x * 127.1 + y * 311.7 + 74.7) * 43758.5453123;
  return h - Math.floor(h);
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
const easeOutCubic = (x: number): number => 1 - Math.pow(1 - clamp(x, 0, 1), 3);
const easeInOutCubic = (x: number): number => {
  const t = clamp(x, 0, 1);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
};

interface Ember {
  x0: number;
  y0: number;
  riseDist: number;
  swayAmp: number;
  swayCycles: number;
  phase: number;
  r: number;
  isSaga: boolean;
  alphaBase: number;
}

interface BlencongState {
  lx: number;
  ly: number;
  swayX: number;
  flicker: number;
}

interface WayangBirdStyle {
  id: number;
  phaseOff: number;
  xCenter: number;
  orbitRx: number;
  orbitRy: number;
  yOffset: number;
  primaryRim: string;
  accentCol: string;
}

let cachedKelirCanvas: HTMLCanvasElement | null = null;
let cachedEmbers: Ember[] | null = null;

function getKelirCanvas(): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;
  if (cachedKelirCanvas) return cachedKelirCanvas;

  const kelirCanvas = document.createElement("canvas");
  kelirCanvas.width = W;
  kelirCanvas.height = H;
  const kctx = kelirCanvas.getContext("2d");
  if (!kctx) return null;

  const rng = mulberry32(20260817);

  const baseGrad = kctx.createRadialGradient(CX, CY, 120, CX, CY, 1180);
  baseGrad.addColorStop(0.0, "#462216");
  baseGrad.addColorStop(0.45, COL_KELIR_WARM);
  baseGrad.addColorStop(1.0, COL_KELIR_DARK);
  kctx.fillStyle = baseGrad;
  kctx.fillRect(0, 0, W, H);

  kctx.lineWidth = 1;
  for (let y = 0; y < H; y += 6) {
    const alpha = 0.025 + hash2d(0, y) * 0.035;
    kctx.strokeStyle =
      y % 12 === 0
        ? `rgba(253, 230, 138, ${alpha.toFixed(3)})`
        : `rgba(18, 8, 5, ${(alpha * 1.4).toFixed(3)})`;
    kctx.beginPath();
    kctx.moveTo(0, y);
    kctx.lineTo(W, y);
    kctx.stroke();
  }
  for (let x = 0; x < W; x += 6) {
    const alpha = 0.02 + hash2d(x, 0) * 0.03;
    kctx.strokeStyle =
      x % 12 === 0
        ? `rgba(245, 158, 11, ${alpha.toFixed(3)})`
        : `rgba(18, 8, 5, ${(alpha * 1.3).toFixed(3)})`;
    kctx.beginPath();
    kctx.moveTo(x, 0);
    kctx.lineTo(x, H);
    kctx.stroke();
  }

  for (let i = 0; i < 4200; i++) {
    const fx = rng() * W;
    const fy = rng() * H;
    const fr = 0.8 + rng() * 1.8;
    kctx.fillStyle =
      rng() > 0.48
        ? `rgba(251, 191, 36, ${(0.018 + rng() * 0.028).toFixed(3)})`
        : `rgba(14, 6, 3, ${(0.04 + rng() * 0.05).toFixed(3)})`;
    kctx.beginPath();
    kctx.arc(fx, fy, fr, 0, TWO_PI);
    kctx.fill();
  }

  cachedKelirCanvas = kelirCanvas;
  return cachedKelirCanvas;
}

function getEmbers(): Ember[] {
  if (cachedEmbers) return cachedEmbers;

  const rng = mulberry32(884422);
  const list: Ember[] = [];
  for (let i = 0; i < 68; i++) {
    list.push({
      x0: 90 + rng() * (W - 180),
      y0: rng() * H,
      riseDist: 380 + rng() * 680,
      swayAmp: 18 + rng() * 52,
      swayCycles: 1 + Math.floor(rng() * 3),
      phase: rng() * TWO_PI,
      r: 1.8 + rng() * 4.6,
      isSaga: rng() > 0.72,
      alphaBase: 0.35 + rng() * 0.55,
    });
  }
  cachedEmbers = list;
  return cachedEmbers;
}

function drawBlencongBacklight(
  ctx: CanvasRenderingContext2D,
  tau: number,
  openFactor: number
): BlencongState {
  const phase = (tau / END) * TWO_PI;

  const swayX = Math.sin(phase * 2) * 38 + Math.cos(phase * 3) * 12;
  const swayY = Math.cos(phase * 2) * 14;
  const flicker = 0.94 + 0.06 * Math.sin(phase * 5 + 0.6) + 0.03 * Math.cos(phase * 8);

  const lx = CX + swayX;
  const ly = CY - 40 + swayY;

  const bloomScale = (1.0 + openFactor * 0.32) * flicker;

  ctx.save();
  ctx.globalCompositeOperation = "lighter";

  const outerGrad = ctx.createRadialGradient(lx, ly, 40, lx, ly, 920 * bloomScale);
  outerGrad.addColorStop(0.0, "rgba(253, 230, 138, 0.52)");
  outerGrad.addColorStop(0.24, "rgba(245, 158, 11, 0.38)");
  outerGrad.addColorStop(0.58, "rgba(234, 88, 12, 0.16)");
  outerGrad.addColorStop(1.0, "rgba(36, 17, 11, 0)");
  ctx.fillStyle = outerGrad;
  ctx.fillRect(0, 0, W, H);

  const rayCount = 16;
  for (let i = 0; i < rayCount; i++) {
    const baseAng = (i / rayCount) * TWO_PI + Math.sin(phase * 2) * 0.06;
    const rayPulse = 0.55 + 0.45 * Math.sin(phase * 3 + i * 1.7);
    const rayLen = (540 + (i % 3) * 140) * bloomScale;
    const halfSpread = 0.045 + (i % 2) * 0.025;

    const rGrad = ctx.createRadialGradient(lx, ly, 20, lx, ly, rayLen);
    rGrad.addColorStop(0, `rgba(253, 230, 138, ${(0.14 * rayPulse).toFixed(3)})`);
    rGrad.addColorStop(0.6, `rgba(245, 158, 11, ${(0.06 * rayPulse).toFixed(3)})`);
    rGrad.addColorStop(1, "rgba(245, 158, 11, 0)");

    ctx.fillStyle = rGrad;
    ctx.beginPath();
    ctx.moveTo(lx, ly);
    ctx.lineTo(
      lx + Math.cos(baseAng - halfSpread) * rayLen,
      ly + Math.sin(baseAng - halfSpread) * rayLen
    );
    ctx.lineTo(
      lx + Math.cos(baseAng + halfSpread) * rayLen,
      ly + Math.sin(baseAng + halfSpread) * rayLen
    );
    ctx.closePath();
    ctx.fill();
  }

  const coreGrad = ctx.createRadialGradient(lx, ly, 8, lx, ly, 240 * bloomScale);
  coreGrad.addColorStop(0.0, "rgba(255, 251, 235, 0.72)");
  coreGrad.addColorStop(0.35, "rgba(251, 191, 36, 0.45)");
  coreGrad.addColorStop(1.0, "rgba(245, 158, 11, 0)");
  ctx.fillStyle = coreGrad;
  ctx.beginPath();
  ctx.arc(lx, ly, 240 * bloomScale, 0, TWO_PI);
  ctx.fill();

  ctx.restore();

  const ringStarts = [2.62, 2.95, 3.28];
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (let r = 0; r < ringStarts.length; r++) {
    const dt = tau - ringStarts[r];
    if (dt >= 0 && dt <= 1.85) {
      const u = dt / 1.85;
      const eased = easeOutCubic(u);
      const rad = 70 + eased * 640;
      const alpha = (1 - u) * (1 - u) * 0.46;

      ctx.strokeStyle =
        r === 1
          ? `rgba(239, 68, 68, ${(alpha * 0.85).toFixed(3)})`
          : `rgba(251, 191, 36, ${alpha.toFixed(3)})`;
      ctx.lineWidth = lerp(8, 1.5, u);
      ctx.beginPath();
      ctx.arc(lx, ly, rad, 0, TWO_PI);
      ctx.stroke();
    }
  }
  ctx.restore();

  return { lx, ly, swayX, flicker };
}

function drawMegaMendungClouds(
  ctx: CanvasRenderingContext2D,
  tau: number,
  openFactor: number
): void {
  const phase = (tau / END) * TWO_PI;
  const slideOut = openFactor * 165;
  const floatY = Math.sin(phase * 2) * 10;

  function renderCloudBank(side: number): void {
    const baseX = side === -1 ? 150 - slideOut : W - 150 + slideOut;
    const baseY = 660 + floatY * side;

    ctx.save();
    ctx.translate(baseX, baseY);
    ctx.scale(side, 1);

    const tiers = [
      { ox: 0, oy: 0, sc: 1.05, fill: COL_LEATHER_INK, rim: COL_GOLD_BRIGHT, accent: COL_SAGA_RED },
      { ox: 42, oy: 74, sc: 0.84, fill: COL_LEATHER_MID, rim: COL_GOLD, accent: COL_GOLD_LIGHT },
      { ox: -18, oy: -66, sc: 0.72, fill: COL_LEATHER_INK, rim: COL_SAGA_RED, accent: COL_GOLD_BRIGHT },
    ];

    for (let t = 0; t < tiers.length; t++) {
      const tr = tiers[t];
      ctx.save();
      ctx.translate(tr.ox, tr.oy);
      ctx.scale(tr.sc, tr.sc);

      ctx.beginPath();
      ctx.moveTo(-190, 26);
      ctx.bezierCurveTo(-190, -28, -125, -48, -72, -32);
      ctx.bezierCurveTo(-45, -72, 28, -76, 66, -38);
      ctx.bezierCurveTo(118, -52, 168, -14, 152, 24);
      ctx.bezierCurveTo(138, 52, 86, 46, 74, 22);
      ctx.bezierCurveTo(42, 48, -22, 48, -56, 24);
      ctx.bezierCurveTo(-96, 54, -190, 56, -190, 26);
      ctx.closePath();

      ctx.shadowColor = "rgba(245, 158, 11, 0.45)";
      ctx.shadowBlur = 18;
      ctx.fillStyle = tr.fill;
      ctx.fill();
      ctx.shadowBlur = 0;

      ctx.strokeStyle = tr.rim;
      ctx.lineWidth = 4;
      ctx.stroke();

      ctx.strokeStyle = tr.accent;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-148, 18);
      ctx.bezierCurveTo(-142, -14, -95, -26, -58, -12);
      ctx.bezierCurveTo(-32, -44, 22, -46, 50, -16);
      ctx.bezierCurveTo(88, -26, 122, -4, 112, 16);
      ctx.stroke();

      const dots: [number, number, number][] = [
        [-112, 8, 5.5],
        [-55, -2, 6.5],
        [6, -16, 7.5],
        [66, -2, 6.0],
        [106, 10, 4.5],
      ];
      ctx.fillStyle = COL_GOLD_LIGHT;
      for (let d = 0; d < dots.length; d++) {
        ctx.beginPath();
        ctx.arc(dots[d][0], dots[d][1], dots[d][2], 0, TWO_PI);
        ctx.fill();
      }

      ctx.restore();
    }

    ctx.restore();
  }

  renderCloudBank(-1);
  renderCloudBank(1);
}

function traceGununganSilhouette(
  ctx: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  halfW: number,
  totalH: number
): void {
  const tiers = 11;
  ctx.beginPath();
  ctx.moveTo(ox - halfW * 0.72, oy);
  ctx.lineTo(ox + halfW * 0.72, oy);

  for (let i = 0; i < tiers; i++) {
    const u0 = i / tiers;
    const u1 = (i + 1) / tiers;
    const y0 = oy - u0 * totalH;
    const y1 = oy - u1 * totalH;
    const w0 = halfW * Math.sin(Math.pow(1 - u0, 0.78) * Math.PI * 0.52) * (1 - u0 * 0.18);
    const w1 = halfW * Math.sin(Math.pow(1 - u1, 0.78) * Math.PI * 0.52) * (1 - u1 * 0.18);
    const bulge = (1 - u0 * 0.65) * 28;

    const cpX = ox + Math.max(w0, w1) + bulge;
    const cpY = (y0 + y1) * 0.5 + 8;
    ctx.quadraticCurveTo(cpX, cpY, ox + w1, y1);
  }

  ctx.lineTo(ox, oy - totalH - 22);

  for (let i = tiers - 1; i >= 0; i--) {
    const u1 = (i + 1) / tiers;
    const u0 = i / tiers;
    const y1 = oy - u1 * totalH;
    const y0 = oy - u0 * totalH;
    const w1 = halfW * Math.sin(Math.pow(1 - u1, 0.78) * Math.PI * 0.52) * (1 - u1 * 0.18);
    const w0 = halfW * Math.sin(Math.pow(1 - u0, 0.78) * Math.PI * 0.52) * (1 - u0 * 0.18);
    const bulge = (1 - u0 * 0.65) * 28;

    const cpX = ox - Math.max(w0, w1) - bulge;
    const cpY = (y0 + y1) * 0.5 + 8;
    ctx.quadraticCurveTo(cpX, cpY, ox - w0, y0);
  }

  ctx.closePath();
}

function drawGununganInteriorFiligree(ctx: CanvasRenderingContext2D, halfW: number): void {
  ctx.fillStyle = COL_SAGA_DEEP;
  ctx.strokeStyle = COL_GOLD_BRIGHT;
  ctx.lineWidth = 3.5;

  ctx.beginPath();
  ctx.roundRect(-220, -145, 440, 125, 10);
  ctx.fill();
  ctx.stroke();

  const gateGrad = ctx.createLinearGradient(0, -340, 0, -145);
  gateGrad.addColorStop(0, COL_GOLD_LIGHT);
  gateGrad.addColorStop(0.5, COL_GOLD);
  gateGrad.addColorStop(1, COL_AMBER_GLOW);
  ctx.fillStyle = gateGrad;
  ctx.beginPath();
  ctx.moveTo(-64, -145);
  ctx.lineTo(-64, -275);
  ctx.quadraticCurveTo(0, -345, 64, -275);
  ctx.lineTo(64, -145);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = COL_GOLD_LIGHT;
  ctx.lineWidth = 4;
  ctx.stroke();

  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side, 1);
    ctx.fillStyle = COL_LEATHER_MID;
    ctx.strokeStyle = COL_GOLD;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(74, -145);
    ctx.lineTo(74, -310);
    ctx.lineTo(155, -280);
    ctx.lineTo(175, -145);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = COL_SAGA_RED;
    ctx.beginPath();
    ctx.moveTo(118, -245);
    ctx.lineTo(138, -220);
    ctx.lineTo(118, -195);
    ctx.lineTo(98, -220);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  ctx.strokeStyle = COL_GOLD_BRIGHT;
  ctx.lineWidth = 10;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(0, -330);
  ctx.lineTo(0, -960);
  ctx.stroke();

  ctx.strokeStyle = COL_SAGA_RED;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, -340);
  ctx.lineTo(0, -950);
  ctx.stroke();

  const branchLevels = [
    { y: -420, span: 235, curl: 48 },
    { y: -545, span: 205, curl: 44 },
    { y: -670, span: 168, curl: 38 },
    { y: -790, span: 125, curl: 32 },
    { y: -900, span: 78, curl: 24 },
  ];

  for (let b = 0; b < branchLevels.length; b++) {
    const br = branchLevels[b];
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side, 1);

      ctx.strokeStyle = COL_GOLD_BRIGHT;
      ctx.lineWidth = 6.5 - b * 0.6;
      ctx.beginPath();
      ctx.moveTo(0, br.y);
      ctx.bezierCurveTo(
        br.span * 0.45,
        br.y - 12,
        br.span * 0.85,
        br.y - br.curl * 1.4,
        br.span,
        br.y - br.curl * 0.3
      );
      ctx.arc(br.span - 16, br.y - br.curl * 0.3, 16, 0, Math.PI * 1.45);
      ctx.stroke();

      const leafX = br.span * 0.56;
      const leafY = br.y - 26;
      ctx.fillStyle = COL_GOLD_LIGHT;
      ctx.beginPath();
      ctx.ellipse(leafX, leafY, 15 - b * 1.4, 8 - b * 0.6, -0.45, 0, TWO_PI);
      ctx.fill();

      ctx.fillStyle = COL_SAGA_RED;
      ctx.beginPath();
      ctx.arc(br.span * 0.82, br.y - br.curl * 0.85, 8.5 - b * 0.8, 0, TWO_PI);
      ctx.fill();

      ctx.restore();
    }
  }

  ctx.fillStyle = COL_GOLD_LIGHT;
  for (let p = 1; p <= 9; p++) {
    const u = p / 10;
    const py = -160 - u * 880;
    const pw =
      halfW * 0.72 * Math.sin(Math.pow(1 - u, 0.78) * Math.PI * 0.52) * (1 - u * 0.18);
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(side * pw, py, 5.2, 0, TWO_PI);
      ctx.fill();
    }
  }

  const sunY = -730;
  ctx.save();
  ctx.translate(0, sunY);
  ctx.fillStyle = COL_SAGA_RED;
  ctx.strokeStyle = COL_GOLD_LIGHT;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(0, 0, 34, 0, TWO_PI);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = COL_GOLD_LIGHT;
  ctx.beginPath();
  ctx.arc(0, 0, 16, 0, TWO_PI);
  ctx.fill();
  ctx.restore();
}

function drawCarvedGunungan(
  ctx: CanvasRenderingContext2D,
  tau: number,
  blencong: BlencongState,
  openFactor: number
): void {
  const phase = (tau / END) * TWO_PI;

  const idleBreath = Math.sin(phase * 2) * 0.012 * (1 - openFactor);
  const idleSway = Math.sin(phase) * 0.018 * (1 - openFactor);

  const pivotX = CX - openFactor * 265;
  const pivotY = 1615 + openFactor * 95;
  const rotAngle = idleSway - openFactor * 0.56;
  const scaleVal = (1.0 + idleBreath) * lerp(1.0, 0.78, openFactor);

  const shadowShiftX = -(blencong.swayX * 1.45);
  ctx.save();
  ctx.translate(pivotX + shadowShiftX, pivotY);
  ctx.rotate(rotAngle * 1.06);
  ctx.scale(scaleVal * 1.08, scaleVal * 1.06);
  traceGununganSilhouette(ctx, 0, 0, 410, 1140);
  ctx.fillStyle = "rgba(18, 7, 4, 0.58)";
  ctx.shadowColor = "rgba(245, 158, 11, 0.55)";
  ctx.shadowBlur = 42;
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(pivotX, pivotY);
  ctx.rotate(rotAngle);
  ctx.scale(scaleVal, scaleVal);

  const gWidth = 410;
  const gHeight = 1140;

  ctx.save();
  traceGununganSilhouette(ctx, 0, 0, gWidth, gHeight);
  ctx.shadowColor = COL_GOLD_BRIGHT;
  ctx.shadowBlur = 32;
  ctx.strokeStyle = COL_GOLD_LIGHT;
  ctx.lineWidth = 7;
  ctx.stroke();
  ctx.restore();

  traceGununganSilhouette(ctx, 0, 0, gWidth, gHeight);
  const leatherGrad = ctx.createLinearGradient(0, -gHeight, 0, 0);
  leatherGrad.addColorStop(0.0, "#1C0B06");
  leatherGrad.addColorStop(0.5, COL_LEATHER_INK);
  leatherGrad.addColorStop(1.0, "#291109");
  ctx.fillStyle = leatherGrad;
  ctx.fill();

  ctx.strokeStyle = COL_GOLD;
  ctx.lineWidth = 4.5;
  ctx.stroke();

  ctx.save();
  ctx.scale(0.93, 0.95);
  traceGununganSilhouette(ctx, 0, -18, gWidth, gHeight);
  ctx.strokeStyle = COL_SAGA_RED;
  ctx.lineWidth = 2.8;
  ctx.stroke();
  ctx.restore();

  drawGununganInteriorFiligree(ctx, gWidth);

  ctx.fillStyle = "#3F2014";
  ctx.strokeStyle = COL_GOLD;
  ctx.lineWidth = 3;
  ctx.fillRect(-10, -24, 20, 145);
  ctx.strokeRect(-10, -24, 20, 145);

  ctx.restore();
}

function drawBirdTrailRibbon(
  ctx: CanvasRenderingContext2D,
  bx: number,
  by: number,
  alpha: number
): void {
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha = alpha * 0.45;
  const grad = ctx.createRadialGradient(bx, by + 35, 6, bx, by + 35, 145);
  grad.addColorStop(0, "rgba(253, 230, 138, 0.65)");
  grad.addColorStop(0.5, "rgba(245, 158, 11, 0.25)");
  grad.addColorStop(1, "rgba(239, 68, 68, 0)");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(bx, by + 35, 145, 0, TWO_PI);
  ctx.fill();
  ctx.restore();
}

function drawSingleCarvedBird(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  tilt: number,
  scale: number,
  wingFlap: number,
  alpha: number,
  style: WayangBirdStyle,
  tau: number
): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.scale(scale, scale);

  ctx.shadowColor = "rgba(251, 191, 36, 0.6)";
  ctx.shadowBlur = 22;

  const plumeAngles = [-0.46, -0.23, 0, 0.23, 0.46];
  for (let p = 0; p < plumeAngles.length; p++) {
    const pAng = plumeAngles[p] + Math.sin(tau * 6 + p) * 0.05;
    const pLen = p === 2 ? 215 : p % 2 === 1 ? 188 : 155;

    ctx.save();
    ctx.translate(0, 26);
    ctx.rotate(pAng);

    ctx.fillStyle = COL_LEATHER_INK;
    ctx.strokeStyle = style.primaryRim;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-18, pLen * 0.55, 0, pLen);
    ctx.quadraticCurveTo(18, pLen * 0.55, 0, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = style.accentCol;
    ctx.beginPath();
    ctx.arc(0, pLen - 22, 10, 0, TWO_PI);
    ctx.fill();

    ctx.fillStyle = COL_GOLD_LIGHT;
    ctx.beginPath();
    ctx.arc(0, pLen - 22, 4.5, 0, TWO_PI);
    ctx.fill();

    ctx.restore();
  }

  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(side * 16, -12);
    ctx.scale(side, 1);
    ctx.rotate(-0.22 + wingFlap * 0.34);

    ctx.fillStyle = COL_LEATHER_INK;
    ctx.strokeStyle = style.primaryRim;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(55, -78, 145, -92, 215, -48);
    ctx.quadraticCurveTo(185, -18, 198, 6);
    ctx.quadraticCurveTo(155, 16, 162, 38);
    ctx.quadraticCurveTo(112, 36, 108, 54);
    ctx.quadraticCurveTo(52, 42, 0, 28);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = style.accentCol;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(14, 4);
    ctx.quadraticCurveTo(95, -45, 182, -32);
    ctx.moveTo(16, 14);
    ctx.quadraticCurveTo(85, -14, 154, 4);
    ctx.stroke();

    ctx.fillStyle = COL_GOLD_LIGHT;
    const holes: [number, number, number][] = [
      [58, -24, 6],
      [98, -32, 7],
      [138, -26, 5.5],
      [82, -2, 5],
    ];
    for (let h = 0; h < holes.length; h++) {
      ctx.beginPath();
      ctx.arc(holes[h][0], holes[h][1], holes[h][2], 0, TWO_PI);
      ctx.fill();
    }

    ctx.restore();
  }

  ctx.fillStyle = COL_LEATHER_INK;
  ctx.strokeStyle = style.primaryRim;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, -82);
  ctx.quadraticCurveTo(22, -62, 16, -34);
  ctx.quadraticCurveTo(26, 0, 14, 34);
  ctx.lineTo(-14, 34);
  ctx.quadraticCurveTo(-26, 0, -16, -34);
  ctx.quadraticCurveTo(-22, -62, 0, -82);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  for (const cAng of [-0.35, 0, 0.35]) {
    ctx.save();
    ctx.translate(0, -76);
    ctx.rotate(cAng);
    ctx.strokeStyle = style.primaryRim;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -26);
    ctx.stroke();
    ctx.fillStyle = style.accentCol;
    ctx.beginPath();
    ctx.arc(0, -28, 4.5, 0, TWO_PI);
    ctx.fill();
    ctx.restore();
  }

  ctx.fillStyle = COL_GOLD_LIGHT;
  ctx.beginPath();
  ctx.arc(0, -8, 7, 0, TWO_PI);
  ctx.fill();

  ctx.restore();
}

function drawDancingWayangBirds(ctx: CanvasRenderingContext2D, tau: number): void {
  if (tau < 3.68 || tau > 7.18) return;

  const enterU = easeOutCubic(smoothstep(3.68, 4.35, tau));
  const exitU = easeInOutCubic(smoothstep(6.22, 7.15, tau));
  const alpha = clamp(enterU * (1 - smoothstep(6.85, 7.18, tau)), 0, 1);

  if (alpha <= 0.005) return;

  const danceU = clamp((tau - 3.68) / 3.45, 0, 1);
  const spiralAngle = danceU * TWO_PI * 1.35;
  const baseRiseY = lerp(1280, 440, easeInOutCubic(danceU));

  const birds: WayangBirdStyle[] = [
    {
      id: 0,
      phaseOff: 0,
      xCenter: CX - 40 - exitU * 540,
      orbitRx: lerp(90, 235, enterU) + exitU * 140,
      orbitRy: 85,
      yOffset: -25,
      primaryRim: COL_GOLD_BRIGHT,
      accentCol: COL_SAGA_RED,
    },
    {
      id: 1,
      phaseOff: Math.PI,
      xCenter: CX + 40 + exitU * 540,
      orbitRx: lerp(90, 235, enterU) + exitU * 140,
      orbitRy: 85,
      yOffset: 35,
      primaryRim: COL_GOLD_LIGHT,
      accentCol: COL_GOLD,
    },
  ];

  for (let b = 0; b < birds.length; b++) {
    const bd = birds[b];
    const ang = spiralAngle + bd.phaseOff;
    const bx = bd.xCenter + Math.cos(ang) * bd.orbitRx;
    const by = baseRiseY + bd.yOffset + Math.sin(ang) * bd.orbitRy;

    const vx = -Math.sin(ang) * bd.orbitRx + (bd.id === 0 ? -exitU * 420 : exitU * 420);
    const vy = -240 + Math.cos(ang) * bd.orbitRy;
    const heading = Math.atan2(vy, vx) + Math.PI * 0.5;
    const wingFlap = Math.sin(tau * 10.5 + bd.id * 1.8);
    const scale = lerp(0.58, 0.96, enterU) * lerp(1.0, 0.85, exitU);

    drawBirdTrailRibbon(ctx, bx, by, alpha);
    drawSingleCarvedBird(ctx, bx, by, heading * 0.42, scale, wingFlap, alpha, bd, tau);
  }
}

function drawRisingEmbers(
  ctx: CanvasRenderingContext2D,
  tau: number,
  openFactor: number
): void {
  const uLoop = tau / END;
  const intensity = 0.72 + openFactor * 0.28;
  const embers = getEmbers();

  ctx.save();
  ctx.globalCompositeOperation = "lighter";

  for (let i = 0; i < embers.length; i++) {
    const e = embers[i];
    const rawY = e.y0 - uLoop * e.riseDist * 2;
    const y = ((rawY % H) + H) % H;
    const x = e.x0 + Math.sin(uLoop * TWO_PI * e.swayCycles + e.phase) * e.swayAmp;

    const edgeFade = smoothstep(40, 220, y) * (1 - smoothstep(H - 220, H - 40, y));
    const twinkle = 0.55 + 0.45 * Math.sin(uLoop * TWO_PI * 4 + e.phase * 2);
    const alpha = clamp(e.alphaBase * edgeFade * twinkle * intensity, 0, 1);

    if (alpha <= 0.01) continue;

    const glowR = e.r * 3.6;
    const grad = ctx.createRadialGradient(x, y, 0.5, x, y, glowR);
    if (e.isSaga) {
      grad.addColorStop(0, `rgba(253, 230, 138, ${alpha.toFixed(3)})`);
      grad.addColorStop(0.45, `rgba(239, 68, 68, ${(alpha * 0.75).toFixed(3)})`);
      grad.addColorStop(1, "rgba(239, 68, 68, 0)");
    } else {
      grad.addColorStop(0, `rgba(255, 251, 235, ${alpha.toFixed(3)})`);
      grad.addColorStop(0.45, `rgba(245, 158, 11, ${(alpha * 0.8).toFixed(3)})`);
      grad.addColorStop(1, "rgba(234, 88, 12, 0)");
    }

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, glowR, 0, TWO_PI);
    ctx.fill();
  }

  ctx.restore();
}

function drawNusantaraKelirFrame(ctx: CanvasRenderingContext2D, tau: number): void {
  const phase = (tau / END) * TWO_PI;

  ctx.save();
  ctx.strokeStyle = COL_LEATHER_INK;
  ctx.lineWidth = 44;
  ctx.strokeRect(0, 0, W, H);

  ctx.strokeStyle = COL_GOLD;
  ctx.lineWidth = 4;
  ctx.strokeRect(24, 24, W - 48, H - 48);

  ctx.strokeStyle = COL_SAGA_RED;
  ctx.lineWidth = 2.5;
  ctx.strokeRect(34, 34, W - 68, H - 68);

  const baseY = 1612;
  const baseGrad = ctx.createLinearGradient(0, baseY, 0, H);
  baseGrad.addColorStop(0, COL_LEATHER_INK);
  baseGrad.addColorStop(0.4, "#1C0B06");
  baseGrad.addColorStop(1, "#0E0503");
  ctx.fillStyle = baseGrad;
  ctx.fillRect(22, baseY, W - 44, H - baseY - 22);

  ctx.strokeStyle = COL_GOLD_BRIGHT;
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(24, baseY);
  ctx.lineTo(W - 24, baseY);
  ctx.stroke();

  for (let kx = 90; kx <= W - 90; kx += 90) {
    ctx.fillStyle = kx % 180 === 0 ? COL_GOLD : COL_SAGA_RED;
    ctx.beginPath();
    ctx.moveTo(kx, baseY + 26);
    ctx.lineTo(kx + 14, baseY + 40);
    ctx.lineTo(kx, baseY + 54);
    ctx.lineTo(kx - 14, baseY + 40);
    ctx.closePath();
    ctx.fill();
  }

  const corners = [
    { x: 34, y: 34, sx: 1, sy: 1 },
    { x: W - 34, y: 34, sx: -1, sy: 1 },
    { x: 34, y: H - 34, sx: 1, sy: -1 },
    { x: W - 34, y: H - 34, sx: -1, sy: -1 },
  ];
  for (let c = 0; c < corners.length; c++) {
    const cn = corners[c];
    ctx.save();
    ctx.translate(cn.x, cn.y);
    ctx.scale(cn.sx, cn.sy);

    ctx.fillStyle = COL_LEATHER_INK;
    ctx.strokeStyle = COL_GOLD_BRIGHT;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(135, 0);
    ctx.quadraticCurveTo(85, 22, 68, 68);
    ctx.quadraticCurveTo(22, 85, 0, 135);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = COL_SAGA_RED;
    ctx.beginPath();
    ctx.arc(34, 34, 11, 0, TWO_PI);
    ctx.fill();
    ctx.strokeStyle = COL_GOLD_LIGHT;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.restore();
  }

  const lampSway = Math.sin(phase * 2) * 14;
  ctx.save();
  ctx.translate(CX + lampSway, 34);
  ctx.strokeStyle = COL_GOLD;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, 74);
  ctx.stroke();

  ctx.fillStyle = COL_LEATHER_INK;
  ctx.strokeStyle = COL_GOLD_BRIGHT;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(-42, 74);
  ctx.lineTo(42, 74);
  ctx.lineTo(26, 106);
  ctx.lineTo(-26, 106);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = COL_GOLD_LIGHT;
  ctx.beginPath();
  ctx.moveTo(0, 134);
  ctx.quadraticCurveTo(13, 116, 0, 106);
  ctx.quadraticCurveTo(-13, 116, 0, 134);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.restore();
}

export function renderWayangShowcase(
  targetCtx: CanvasRenderingContext2D,
  w: number,
  h: number,
  elapsedSec: number
): void {
  const safeT = Number.isFinite(elapsedSec) ? elapsedSec : 0;
  const tau = ((safeT % END) + END) % END;

  const openEase = easeInOutCubic(smoothstep(2.55, 3.75, tau));
  const closeEase = easeInOutCubic(smoothstep(6.3, 7.65, tau));
  const openFactor = clamp(openEase * (1 - closeEase), 0, 1);

  targetCtx.save();
  targetCtx.clearRect(0, 0, w, h);

  const scale = Math.max(w / W, h / H);
  const dx = (w - W * scale) * 0.5;
  const dy = (h - H * scale) * 0.5;
  targetCtx.translate(dx, dy);
  targetCtx.scale(scale, scale);

  const kelirCanvas = getKelirCanvas();
  if (kelirCanvas) {
    targetCtx.drawImage(kelirCanvas, 0, 0);
  } else {
    targetCtx.fillStyle = COL_KELIR_DARK;
    targetCtx.fillRect(0, 0, W, H);
  }

  const blencong = drawBlencongBacklight(targetCtx, tau, openFactor);
  drawMegaMendungClouds(targetCtx, tau, openFactor);
  drawDancingWayangBirds(targetCtx, tau);
  drawCarvedGunungan(targetCtx, tau, blencong, openFactor);
  drawRisingEmbers(targetCtx, tau, openFactor);
  drawNusantaraKelirFrame(targetCtx, tau);

  targetCtx.restore();
}

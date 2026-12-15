const W = 1080;
const H = 1920;
const END = 8;
const TAU = Math.PI * 2;

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function easeInOutSine(t: number): number {
  return 0.5 - 0.5 * Math.cos(Math.PI * clamp(t, 0, 1));
}

interface Firefly {
  layer: number;
  x0: number;
  y0: number;
  rise: number;
  swayAmp: number;
  phase: number;
  r: number;
  goldMix: number;
}

let cachedPaperCanvas: HTMLCanvasElement | null = null;
let cachedFireflies: Firefly[] | null = null;

function getPaperPattern(ctx: CanvasRenderingContext2D): CanvasPattern | string {
  if (typeof document === "undefined") return "rgba(0,0,0,0)";
  if (!cachedPaperCanvas) {
    const oc = document.createElement("canvas");
    oc.width = 256;
    oc.height = 256;
    const g = oc.getContext("2d");
    if (!g) return "rgba(0,0,0,0)";
    const rng = mulberry32(202609);

    for (let i = 0; i < 900; i++) {
      g.fillStyle = rng() > 0.5 ? "rgba(255,255,255,0.025)" : "rgba(0,0,0,0.035)";
      g.fillRect(rng() * 256, rng() * 256, 2, 2);
    }
    cachedPaperCanvas = oc;
  }
  return ctx.createPattern(cachedPaperCanvas, "repeat") || "rgba(0,0,0,0)";
}

function getFireflies(): Firefly[] {
  if (cachedFireflies) return cachedFireflies;
  const rng = mulberry32(202610);
  const arr: Firefly[] = [];
  for (let i = 0; i < 140; i++) {
    arr.push({
      layer: i % 3,
      x0: 80 + rng() * (W - 160),
      y0: 550 + rng() * 1150,
      rise: 140 + rng() * 240,
      swayAmp: 12 + rng() * 28,
      phase: rng() * TAU,
      r: 2.2 + rng() * 4.2,
      goldMix: rng(),
    });
  }
  cachedFireflies = arr;
  return cachedFireflies;
}

function drawPaperPineTree(
  ctx: CanvasRenderingContext2D,
  cx: number,
  baseY: number,
  height: number,
  width: number
): void {
  ctx.moveTo(cx, baseY - height);
  const tiers = 5;
  for (let i = 1; i <= tiers; i++) {
    const ty = lerp(baseY - height, baseY - height * 0.14, i / tiers);
    const tw = width * 0.5 * (0.28 + 0.72 * (i / tiers));
    ctx.lineTo(cx + tw, ty);
    ctx.lineTo(cx + tw * 0.52, ty - height * 0.045);
  }
  ctx.lineTo(cx + width * 0.12, baseY);
  ctx.lineTo(cx - width * 0.12, baseY);
  for (let i = tiers; i >= 1; i--) {
    const ty = lerp(baseY - height, baseY - height * 0.14, i / tiers);
    const tw = width * 0.5 * (0.28 + 0.72 * (i / tiers));
    ctx.lineTo(cx - tw * 0.52, ty - height * 0.045);
    ctx.lineTo(cx - tw, ty);
  }
  ctx.closePath();
}

function renderPaperLayer(
  ctx: CanvasRenderingContext2D,
  buildPathFn: () => void,
  fillCol: string,
  rimCol: string,
  rimAlpha: number,
  paperPattern: CanvasPattern | string
): void {
  ctx.save();
  ctx.shadowColor = "rgba(4, 9, 18, 0.78)";
  ctx.shadowBlur = 28;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 10;

  ctx.fillStyle = fillCol;
  ctx.beginPath();
  buildPathFn();
  ctx.fill("evenodd");

  ctx.shadowColor = "transparent";
  ctx.save();
  ctx.clip("evenodd");
  ctx.fillStyle = paperPattern;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();

  ctx.strokeStyle = rimCol;
  ctx.globalAlpha = rimAlpha;
  ctx.lineWidth = 2.6;
  ctx.stroke();
  ctx.restore();
}

function drawFireflies(
  ctx: CanvasRenderingContext2D,
  layerIdx: number,
  t: number,
  warmth: number
): void {
  const phase = (t / END) * TAU;
  const fireflies = getFireflies();
  for (let i = 0; i < fireflies.length; i++) {
    const f = fireflies[i];
    if (f.layer !== layerIdx) continue;
    const cycle = (t / END + f.phase / TAU) % 1;
    const y = f.y0 - cycle * f.rise;
    const x = f.x0 + Math.sin(phase * 2 + f.phase) * f.swayAmp;
    const fade = Math.sin(cycle * Math.PI);
    const alpha = fade * lerp(0.32, 0.95, warmth);

    if (alpha <= 0.02) continue;
    const col =
      f.goldMix > 0.25 ? `rgba(253, 230, 138, ${alpha})` : `rgba(56, 189, 248, ${alpha})`;
    ctx.save();
    ctx.fillStyle = col;
    ctx.shadowColor = f.goldMix > 0.25 ? "#fde68a" : "#38bdf8";
    ctx.shadowBlur = f.r * 4.5;
    ctx.beginPath();
    ctx.arc(x, y, f.r, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
}

function drawSilhouetteStag(
  ctx: CanvasRenderingContext2D,
  cx: number,
  baseY: number,
  headLift: number,
  rimAlpha: number
): void {
  ctx.save();
  ctx.translate(cx, baseY);

  ctx.shadowColor = "rgba(4, 9, 18, 0.72)";
  ctx.shadowBlur = 22;
  ctx.shadowOffsetY = 8;

  ctx.fillStyle = "#0f1d2e";
  ctx.strokeStyle = `rgba(253, 230, 138, ${0.45 + rimAlpha * 0.45})`;
  ctx.lineWidth = 2.8;
  ctx.lineJoin = "round";

  ctx.beginPath();
  ctx.moveTo(-58, 0);
  ctx.lineTo(-46, -92);
  ctx.quadraticCurveTo(-75, -135, -62, -168);
  ctx.quadraticCurveTo(-15, -178, 38, -172);
  ctx.quadraticCurveTo(66, -150, 56, -104);
  ctx.lineTo(62, 0);
  ctx.lineTo(48, 0);
  ctx.lineTo(42, -96);
  ctx.quadraticCurveTo(0, -104, -32, -100);
  ctx.lineTo(-42, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.save();
  ctx.translate(42, -162);
  ctx.rotate(-0.24 * headLift);

  ctx.beginPath();
  ctx.moveTo(-16, 10);
  ctx.quadraticCurveTo(-4, -55, 8, -96);
  ctx.quadraticCurveTo(22, -108, 48, -96);
  ctx.quadraticCurveTo(54, -88, 44, -80);
  ctx.quadraticCurveTo(22, -76, 16, -64);
  ctx.quadraticCurveTo(18, -25, 16, 14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.lineWidth = 5.5;
  ctx.lineCap = "round";
  ctx.strokeStyle = "#0f1d2e";
  ctx.beginPath();
  ctx.moveTo(10, -96);
  ctx.quadraticCurveTo(-6, -155, -34, -196);
  ctx.moveTo(-2, -134);
  ctx.quadraticCurveTo(20, -162, 24, -184);
  ctx.moveTo(-18, -166);
  ctx.quadraticCurveTo(-44, -174, -56, -192);
  ctx.moveTo(-22, -176);
  ctx.quadraticCurveTo(-12, -205, -24, -226);
  ctx.stroke();

  ctx.lineWidth = 2;
  ctx.strokeStyle = `rgba(253, 230, 138, ${0.42 + rimAlpha * 0.45})`;
  ctx.stroke();

  ctx.restore();
  ctx.restore();
}

export function renderLightboxShowcase(
  targetCtx: CanvasRenderingContext2D,
  w: number,
  h: number,
  elapsedSec: number
): void {
  const safeT = Number.isFinite(elapsedSec) ? elapsedSec : 0;
  const wrappedT = ((safeT % END) + END) % END;
  const phase = (wrappedT / END) * TAU;

  let warmth = 0.25;
  if (wrappedT >= 2.6 && wrappedT < 3.8) {
    warmth = lerp(0.25, 1.0, easeInOutSine((wrappedT - 2.6) / 1.2));
  } else if (wrappedT >= 3.8 && wrappedT < 6.4) {
    warmth = lerp(1.0, 0.85, (wrappedT - 3.8) / 2.6);
  } else if (wrappedT >= 6.4) {
    warmth = lerp(0.85, 0.25, easeInOutSine((wrappedT - 6.4) / 1.6));
  }

  let headLift = 0;
  if (wrappedT >= 3.7 && wrappedT < 4.6) {
    headLift = easeInOutSine((wrappedT - 3.7) / 0.9);
  } else if (wrappedT >= 4.6 && wrappedT < 6.1) {
    headLift = 1.0;
  } else if (wrappedT >= 6.1 && wrappedT < 7.2) {
    headLift = 1.0 - easeInOutSine((wrappedT - 6.1) / 1.1);
  }

  const parallax = Math.sin(phase) * 14 + headLift * 18;

  targetCtx.save();
  targetCtx.clearRect(0, 0, w, h);

  const scale = Math.max(w / W, h / H);
  const dx = (w - W * scale) * 0.5;
  const dy = (h - H * scale) * 0.5;
  targetCtx.translate(dx, dy);
  targetCtx.scale(scale, scale);

  const paperPattern = getPaperPattern(targetCtx);

  const bgGrad = targetCtx.createRadialGradient(W * 0.5, 640, 40, W * 0.5, 760, 1280);
  bgGrad.addColorStop(0.0, "#fef3c7");
  bgGrad.addColorStop(0.22, "#fde68a");
  bgGrad.addColorStop(0.55, warmth > 0.5 ? "#5ea4c9" : "#38bdf8");
  bgGrad.addColorStop(1.0, "#1a2e46");
  targetCtx.fillStyle = bgGrad;
  targetCtx.fillRect(0, 0, W, H);

  if (warmth > 0.3) {
    targetCtx.save();
    const aurAlpha = clamp((warmth - 0.3) * 0.7, 0, 0.55);
    const aurGrad = targetCtx.createLinearGradient(0, 260, W, 860);
    aurGrad.addColorStop(0, `rgba(56, 189, 248, ${aurAlpha})`);
    aurGrad.addColorStop(0.5, `rgba(253, 230, 138, ${aurAlpha * 0.9})`);
    aurGrad.addColorStop(1, `rgba(56, 189, 248, ${aurAlpha * 0.5})`);
    targetCtx.fillStyle = aurGrad;
    targetCtx.beginPath();
    targetCtx.moveTo(0, 680);
    for (let x = 0; x <= W; x += 40) {
      const y = 470 + Math.sin(x * 0.006 + phase * 2) * 85 + Math.cos(x * 0.011 - phase) * 40;
      targetCtx.lineTo(x, y);
    }
    targetCtx.lineTo(W, 840);
    targetCtx.lineTo(0, 840);
    targetCtx.closePath();
    targetCtx.fill();
    targetCtx.restore();
  }

  const moonX = W * 0.5;
  const moonY = 585;
  const moonR = 148 + warmth * 12;
  targetCtx.save();
  targetCtx.shadowColor = "#fde68a";
  targetCtx.shadowBlur = 70 + warmth * 60;
  targetCtx.fillStyle = "#fef9c3";
  targetCtx.beginPath();
  targetCtx.arc(moonX, moonY, moonR, 0, TAU);
  targetCtx.fill();
  targetCtx.restore();

  renderPaperLayer(
    targetCtx,
    () => {
      targetCtx.moveTo(0, H);
      targetCtx.lineTo(0, 1140);
      targetCtx.quadraticCurveTo(280, 1040, 540, 1120);
      targetCtx.quadraticCurveTo(820, 1200, W, 1080);
      targetCtx.lineTo(W, H);
      targetCtx.closePath();
      drawPaperPineTree(targetCtx, 210, 1120, 320, 140);
      drawPaperPineTree(targetCtx, 330, 1135, 250, 110);
      drawPaperPineTree(targetCtx, 780, 1140, 340, 150);
      drawPaperPineTree(targetCtx, 900, 1115, 270, 120);
    },
    "#264466",
    "#bae6fd",
    0.35 + warmth * 0.25,
    paperPattern
  );

  drawFireflies(targetCtx, 0, wrappedT, warmth);

  renderPaperLayer(
    targetCtx,
    () => {
      targetCtx.moveTo(0, H);
      targetCtx.lineTo(0, 1270);
      targetCtx.quadraticCurveTo(260, 1210, 540, 1285);
      targetCtx.quadraticCurveTo(840, 1340, W, 1230);
      targetCtx.lineTo(W, H);
      targetCtx.closePath();
      drawPaperPineTree(targetCtx, 140 + parallax * 0.2, 1290, 460, 190);
      drawPaperPineTree(targetCtx, 290 + parallax * 0.2, 1280, 350, 150);
      drawPaperPineTree(targetCtx, 820 + parallax * 0.2, 1300, 440, 185);
      drawPaperPineTree(targetCtx, 965 + parallax * 0.2, 1270, 390, 165);
    },
    "#1c334d",
    "#fde68a",
    0.32 + warmth * 0.42,
    paperPattern
  );

  renderPaperLayer(
    targetCtx,
    () => {
      targetCtx.moveTo(0, H);
      targetCtx.lineTo(0, 1450);
      targetCtx.quadraticCurveTo(340, 1375, 560, 1410);
      targetCtx.quadraticCurveTo(820, 1445, W, 1480);
      targetCtx.lineTo(W, H);
      targetCtx.closePath();
      drawPaperPineTree(targetCtx, 110 + parallax * 0.35, 1460, 540, 220);
      drawPaperPineTree(targetCtx, 970 + parallax * 0.35, 1490, 520, 215);
    },
    "#15273d",
    "#fde68a",
    0.4 + warmth * 0.45,
    paperPattern
  );

  drawSilhouetteStag(targetCtx, 525, 1408, headLift, warmth);

  drawFireflies(targetCtx, 1, wrappedT, warmth);

  renderPaperLayer(
    targetCtx,
    () => {
      targetCtx.moveTo(0, H);
      targetCtx.lineTo(0, 1610);
      targetCtx.quadraticCurveTo(220, 1550, 410, 1650);
      targetCtx.quadraticCurveTo(640, 1740, 860, 1620);
      targetCtx.quadraticCurveTo(980, 1560, W, 1630);
      targetCtx.lineTo(W, H);
      targetCtx.closePath();
      drawPaperPineTree(targetCtx, 65 + parallax * 0.6, 1640, 620, 260);
      drawPaperPineTree(targetCtx, 1015 + parallax * 0.6, 1660, 640, 270);
    },
    "#101f33",
    "#38bdf8",
    0.28 + warmth * 0.35,
    paperPattern
  );

  drawFireflies(targetCtx, 2, wrappedT, warmth);

  renderPaperLayer(
    targetCtx,
    () => {
      targetCtx.moveTo(0, 0);
      targetCtx.lineTo(W, 0);
      targetCtx.lineTo(W, H);
      targetCtx.lineTo(0, H);
      targetCtx.closePath();

      targetCtx.moveTo(115, 220);
      targetCtx.bezierCurveTo(280, 105 + parallax * 0.3, 800, 105 - parallax * 0.3, 965, 220);
      targetCtx.bezierCurveTo(1035, 390, 1020, 1480, 975, 1745);
      targetCtx.bezierCurveTo(790, 1815, 290, 1815, 105, 1745);
      targetCtx.bezierCurveTo(60, 1480, 45, 390, 115, 220);
      targetCtx.closePath();
    },
    "#0a1422",
    "#38bdf8",
    0.3 + warmth * 0.28,
    paperPattern
  );

  renderPaperLayer(
    targetCtx,
    () => {
      const px = parallax;
      targetCtx.moveTo(0, 180);
      targetCtx.quadraticCurveTo(160 + px, 235, 285 + px, 295);
      targetCtx.quadraticCurveTo(210 + px, 325, 130 + px, 280);
      targetCtx.quadraticCurveTo(65 + px * 0.5, 270, 0, 310);
      targetCtx.closePath();

      targetCtx.moveTo(W, 240);
      targetCtx.quadraticCurveTo(W - 180 + px, 290, W - 300 + px, 360);
      targetCtx.quadraticCurveTo(W - 210 + px, 385, W - 120 + px, 340);
      targetCtx.quadraticCurveTo(W - 55 + px * 0.5, 330, W, 370);
      targetCtx.closePath();
    },
    "#08101c",
    "#fde68a",
    0.25 + warmth * 0.35,
    paperPattern
  );

  targetCtx.restore();
}

const W = 1080;
const H = 1920;
const END = 8;
const TWO_PI = Math.PI * 2;

const COL_BG_DEEP = "#111215";
const COL_BG_DESK = "#1B1D22";
const COL_SILVER_BRIGHT = "#F4F4F5";
const COL_SILVER_MUTED = "#A1A1AA";
const COL_AMBER_EVIDENCE = "#F59E0B";
const COL_AMBER_LIGHT = "#FCD34D";
const COL_CRIMSON = "#EF4444";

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
  const c1 = 1.45;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};

interface DustMote {
  x0: number;
  y0: number;
  driftX: number;
  driftY: number;
  r: number;
  phase: number;
  freq: number;
  isAmber: boolean;
}

interface FlashlightState {
  x: number;
  y: number;
  radius: number;
  intensity: number;
}

let cachedMapCanvas: HTMLCanvasElement | null = null;
let cachedGrainCanvas: HTMLCanvasElement | null = null;
let cachedDustMotes: DustMote[] | null = null;

function getMapCanvas(): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;
  if (cachedMapCanvas) return cachedMapCanvas;

  const mapCanvas = document.createElement("canvas");
  mapCanvas.width = W;
  mapCanvas.height = H;
  const mctx = mapCanvas.getContext("2d");
  if (!mctx) return null;
  const rng = mulberry32(3140314);

  const bgGrad = mctx.createRadialGradient(
    W * 0.5,
    H * 0.52,
    160,
    W * 0.5,
    H * 0.52,
    1180
  );
  bgGrad.addColorStop(0.0, "#22252C");
  bgGrad.addColorStop(0.55, COL_BG_DESK);
  bgGrad.addColorStop(1.0, COL_BG_DEEP);
  mctx.fillStyle = bgGrad;
  mctx.fillRect(0, 0, W, H);

  mctx.strokeStyle = "rgba(161, 161, 170, 0.085)";
  mctx.lineWidth = 1.5;
  const gridStep = 90;
  for (let x = 90; x < W; x += gridStep) {
    mctx.beginPath();
    mctx.moveTo(x, 120);
    mctx.lineTo(x, H - 120);
    mctx.stroke();
  }
  for (let y = 180; y < H - 90; y += gridStep) {
    mctx.beginPath();
    mctx.moveTo(60, y);
    mctx.lineTo(W - 60, y);
    mctx.stroke();
  }

  mctx.strokeStyle = "rgba(244, 244, 245, 0.14)";
  mctx.lineWidth = 1.5;
  for (let x = 180; x < W - 90; x += 180) {
    for (let y = 270; y < H - 180; y += 180) {
      mctx.beginPath();
      mctx.moveTo(x - 8, y);
      mctx.lineTo(x + 8, y);
      mctx.moveTo(x, y - 8);
      mctx.lineTo(x, y + 8);
      mctx.stroke();
    }
  }

  mctx.save();
  mctx.beginPath();
  mctx.moveTo(60, 260);
  mctx.lineTo(540, 260);
  mctx.bezierCurveTo(510, 420, 420, 510, 470, 660);
  mctx.bezierCurveTo(520, 790, 690, 810, 735, 915);
  mctx.bezierCurveTo(755, 965, 665, 1020, 575, 1045);
  mctx.bezierCurveTo(465, 1075, 390, 1185, 435, 1320);
  mctx.bezierCurveTo(475, 1440, 380, 1590, 260, 1690);
  mctx.lineTo(60, 1690);
  mctx.closePath();

  mctx.fillStyle = "rgba(39, 39, 42, 0.72)";
  mctx.fill();
  mctx.strokeStyle = "rgba(244, 244, 245, 0.34)";
  mctx.lineWidth = 3;
  mctx.stroke();

  for (let ring = 1; ring <= 3; ring++) {
    mctx.save();
    mctx.translate(-ring * 52, ring * 26);
    mctx.strokeStyle = `rgba(161, 161, 170, ${(0.22 - ring * 0.04).toFixed(2)})`;
    mctx.lineWidth = 1.6;
    mctx.setLineDash([10, 8]);
    mctx.stroke();
    mctx.restore();
  }
  mctx.restore();

  for (let b = 1; b <= 4; b++) {
    mctx.save();
    mctx.strokeStyle = `rgba(161, 161, 170, ${(0.18 - b * 0.03).toFixed(2)})`;
    mctx.lineWidth = 1.5;
    mctx.setLineDash([6, 10]);
    mctx.beginPath();
    mctx.ellipse(
      735,
      920,
      70 + b * 68,
      120 + b * 92,
      0.25,
      -Math.PI * 0.65,
      Math.PI * 0.72
    );
    mctx.stroke();
    mctx.restore();
  }

  mctx.save();
  mctx.translate(855, 1480);
  mctx.strokeStyle = "rgba(244, 244, 245, 0.24)";
  mctx.lineWidth = 2;
  mctx.beginPath();
  mctx.arc(0, 0, 76, 0, TWO_PI);
  mctx.arc(0, 0, 62, 0, TWO_PI);
  mctx.stroke();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TWO_PI;
    const r = i % 2 === 0 ? 86 : 54;
    mctx.beginPath();
    mctx.moveTo(0, 0);
    mctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    mctx.stroke();
  }
  mctx.fillStyle = "rgba(244, 244, 245, 0.42)";
  mctx.font = "bold 20px 'Courier New', monospace";
  mctx.textAlign = "center";
  mctx.fillText("N", 0, -94);
  mctx.restore();

  mctx.fillStyle = "rgba(161, 161, 170, 0.28)";
  mctx.font = "bold 20px 'Courier New', monospace";
  mctx.textAlign = "left";
  mctx.fillText("SEKTOR MARITIM 07-B // SELAT UTARA", 95, 295);
  mctx.fillText('06°14\'22"S  106°49\'08"E', 95, 325);
  mctx.fillText("KEDALAMAN: 42M", 755, 1140);
  mctx.fillText("ARUS BARAT 14 KT", 740, 1265);

  mctx.strokeStyle = "rgba(255, 255, 255, 0.045)";
  mctx.lineWidth = 2;
  mctx.beginPath();
  mctx.moveTo(0, 640);
  mctx.lineTo(W, 640);
  mctx.moveTo(0, 1280);
  mctx.lineTo(W, 1280);
  mctx.moveTo(540, 0);
  mctx.lineTo(540, H);
  mctx.stroke();

  for (let i = 0; i < 180; i++) {
    const sx = rng() * W;
    const sy = rng() * H;
    const sr = 1 + rng() * 3.5;
    mctx.fillStyle =
      rng() > 0.5 ? "rgba(244, 244, 245, 0.03)" : "rgba(9, 10, 12, 0.14)";
    mctx.beginPath();
    mctx.arc(sx, sy, sr, 0, TWO_PI);
    mctx.fill();
  }

  cachedMapCanvas = mapCanvas;
  return cachedMapCanvas;
}

function getGrainPattern(ctx: CanvasRenderingContext2D): CanvasPattern | string {
  if (typeof document === "undefined") return "rgba(0,0,0,0)";
  if (!cachedGrainCanvas) {
    const gc = document.createElement("canvas");
    gc.width = 256;
    gc.height = 256;
    const gctx = gc.getContext("2d");
    if (!gctx) return "rgba(0,0,0,0)";
    const rng = mulberry32(998877);
    const img = gctx.createImageData(256, 256);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const v = rng();
      const lum = v > 0.5 ? 244 : 18;
      d[i] = lum;
      d[i + 1] = lum;
      d[i + 2] = lum;
      d[i + 3] = Math.floor(8 + v * 14);
    }
    gctx.putImageData(img, 0, 0);
    cachedGrainCanvas = gc;
  }
  return ctx.createPattern(cachedGrainCanvas, "repeat") || "rgba(0,0,0,0)";
}

function getDustMotes(): DustMote[] {
  if (cachedDustMotes) return cachedDustMotes;
  const rng = mulberry32(441122);
  const arr: DustMote[] = [];
  for (let i = 0; i < 64; i++) {
    arr.push({
      x0: 80 + rng() * (W - 160),
      y0: 140 + rng() * (H - 280),
      driftX: (rng() - 0.5) * 95,
      driftY: -(45 + rng() * 110),
      r: 1.5 + rng() * 3.8,
      phase: rng() * TWO_PI,
      freq: 1 + Math.floor(rng() * 3),
      isAmber: rng() > 0.72,
    });
  }
  cachedDustMotes = arr;
  return cachedDustMotes;
}

const EVIDENCE_PINS = [
  {
    id: "BUKTI A",
    x: 725,
    y: 915,
    label: "MERCUSUAR TANJUNG KELAM",
    sub: "LAMPU PADAM 03:14:00",
  },
  {
    id: "BUKTI B",
    x: 345,
    y: 1215,
    label: "DERMAGA PELABUHAN TUA",
    sub: "FOTO ARSIP #14-B",
  },
  {
    id: "BUKTI C",
    x: 390,
    y: 665,
    label: "STASIUN RELAI RADIO",
    sub: "SINYAL TERPUTUS",
  },
];

function drawHarborPolaroid(ctx: CanvasRenderingContext2D): void {
  const px = 275;
  const py = 1365;
  const rot = -0.11;

  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(rot);

  ctx.fillStyle = "rgba(0, 0, 0, 0.68)";
  ctx.fillRect(-156, -184, 336, 402);

  const frameGrad = ctx.createLinearGradient(-165, -195, 165, 195);
  frameGrad.addColorStop(0, "#E4E4E7");
  frameGrad.addColorStop(0.55, "#D4D4D8");
  frameGrad.addColorStop(1, "#A1A1AA");
  ctx.fillStyle = frameGrad;
  ctx.fillRect(-165, -195, 330, 395);

  ctx.strokeStyle = "#52525B";
  ctx.lineWidth = 2;
  ctx.strokeRect(-165, -195, 330, 395);

  ctx.save();
  ctx.beginPath();
  ctx.rect(-142, -172, 284, 284);
  ctx.clip();

  const photoSky = ctx.createLinearGradient(0, -172, 0, 112);
  photoSky.addColorStop(0, "#18181B");
  photoSky.addColorStop(0.55, "#3F3F46");
  photoSky.addColorStop(0.62, "#27272A");
  photoSky.addColorStop(1, "#09090B");
  ctx.fillStyle = photoSky;
  ctx.fillRect(-142, -172, 284, 284);

  ctx.fillStyle = "rgba(244, 244, 245, 0.25)";
  for (let w = 0; w < 10; w++) {
    const wy = 14 + w * 9;
    const ww = 95 - w * 6;
    ctx.fillRect(42 - ww * 0.5, wy, ww, 2.2);
  }

  ctx.fillStyle = "#18181B";
  ctx.fillRect(-142, 24, 200, 14);
  for (let p = -125; p <= 45; p += 34) {
    ctx.fillRect(p, 38, 10, 74);
  }
  ctx.fillRect(28, 8, 14, 16);

  ctx.fillStyle = "#09090B";
  ctx.beginPath();
  ctx.moveTo(45, 16);
  ctx.lineTo(142, 16);
  ctx.lineTo(142, 4);
  ctx.lineTo(75, 4);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#D4D4D8";
  ctx.beginPath();
  ctx.moveTo(86, 4);
  ctx.lineTo(92, -92);
  ctx.lineTo(108, -92);
  ctx.lineTo(114, 4);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#18181B";
  ctx.fillRect(88, -32, 24, 16);
  ctx.fillRect(90, -68, 20, 14);

  ctx.fillRect(87, -108, 26, 16);
  ctx.beginPath();
  ctx.arc(100, -108, 13, Math.PI, 0);
  ctx.fill();

  ctx.strokeStyle = "rgba(244, 244, 245, 0.14)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-95, -160);
  ctx.lineTo(-82, 95);
  ctx.moveTo(60, -140);
  ctx.lineTo(54, 80);
  ctx.stroke();

  ctx.restore();

  ctx.fillStyle = "#18181B";
  ctx.font = "bold 21px 'Courier New', monospace";
  ctx.textAlign = "left";
  ctx.fillText("DERMAGA TIMUR • 03:11 WIB", -138, 146);
  ctx.fillStyle = "#52525B";
  ctx.font = "bold 17px 'Courier New', monospace";
  ctx.fillText("ARSIP #14-B // KONDISI GELAP", -138, 174);

  ctx.save();
  ctx.translate(-118, -192);
  ctx.rotate(-0.28);
  ctx.fillStyle = "rgba(245, 158, 11, 0.34)";
  ctx.fillRect(-44, -14, 88, 28);
  ctx.restore();

  ctx.restore();
}

function drawMechanicalArchiveClock(ctx: CanvasRenderingContext2D, tau: number): void {
  const cx = 540;
  const cy = 345;

  const flipU = clamp((tau - 2.5) / 0.45, 0, 1);
  const redFlash = smoothstep(2.5, 2.62, tau) * (1 - smoothstep(2.75, 3.25, tau));
  const snapKick =
    flipU > 0.5 && flipU < 1.0
      ? Math.sin((flipU - 0.5) * Math.PI * 2) * 5
      : 0;

  ctx.save();
  ctx.translate(cx, cy + snapKick);

  ctx.fillStyle = "rgba(0, 0, 0, 0.72)";
  ctx.beginPath();
  ctx.roundRect(-248, -96, 512, 204, 18);
  ctx.fill();

  const caseGrad = ctx.createLinearGradient(0, -105, 0, 105);
  caseGrad.addColorStop(0, "#27272A");
  caseGrad.addColorStop(0.5, "#18181B");
  caseGrad.addColorStop(1, "#09090B");
  ctx.fillStyle = caseGrad;
  ctx.strokeStyle = redFlash > 0.05 ? COL_CRIMSON : "#52525B";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(-255, -105, 510, 200, 18);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = COL_SILVER_MUTED;
  ctx.font = "bold 17px 'Courier New', monospace";
  ctx.textAlign = "center";
  ctx.fillText("KRONOMETER KRONOLOGI KEJADIAN", 0, -76);

  const drawFlapUnit = (
    fx: number,
    textTop: string,
    textBot: string,
    isCrimson: boolean
  ) => {
    ctx.save();
    ctx.translate(fx, 12);

    ctx.fillStyle = "#111215";
    ctx.strokeStyle = "#3F3F46";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(-86, -66, 172, 132, 10);
    ctx.fill();
    ctx.stroke();

    ctx.save();
    ctx.beginPath();
    ctx.rect(-84, -64, 168, 62);
    ctx.clip();
    ctx.fillStyle = isCrimson ? COL_CRIMSON : COL_SILVER_BRIGHT;
    ctx.font = "900 104px 'Courier New', monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(textTop, 0, 4);
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.rect(-84, 2, 168, 62);
    ctx.clip();
    ctx.fillStyle = isCrimson ? COL_CRIMSON : COL_SILVER_BRIGHT;
    ctx.font = "900 104px 'Courier New', monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(textBot, 0, 4);
    ctx.restore();

    ctx.fillStyle = "#09090B";
    ctx.fillRect(-88, -2.5, 176, 5);
    ctx.fillStyle = "#71717A";
    ctx.fillRect(-92, -6, 8, 12);
    ctx.fillRect(84, -6, 8, 12);

    ctx.restore();
  };

  const isAlarmActive = tau >= 2.68 && tau <= 6.8;
  drawFlapUnit(-118, "03", "03", isAlarmActive);

  const colonOn = Math.floor(tau * 2) % 2 === 0 || isAlarmActive;
  ctx.fillStyle = isAlarmActive
    ? COL_CRIMSON
    : colonOn
      ? COL_AMBER_EVIDENCE
      : "#3F3F46";
  ctx.beginPath();
  ctx.arc(0, -12, 8, 0, TWO_PI);
  ctx.arc(0, 34, 8, 0, TWO_PI);
  ctx.fill();

  const currentMin = flipU < 0.5 ? "13" : "14";
  drawFlapUnit(118, currentMin, currentMin, isAlarmActive);

  if (flipU > 0.01 && flipU < 0.99) {
    const flapScaleY = Math.cos(flipU * Math.PI);
    const showNewFace = flipU >= 0.5;
    const flapDigit = showNewFace ? "14" : "13";

    ctx.save();
    ctx.translate(118, 12);
    ctx.scale(1, flapScaleY);

    ctx.fillStyle = showNewFace ? "#1F1416" : "#18181B";
    ctx.strokeStyle = COL_CRIMSON;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(-84, -64, 168, 64, [10, 10, 0, 0]);
    ctx.fill();
    ctx.stroke();

    ctx.save();
    ctx.beginPath();
    ctx.rect(-84, -64, 168, 62);
    ctx.clip();
    ctx.fillStyle = showNewFace ? COL_CRIMSON : COL_SILVER_BRIGHT;
    ctx.font = "900 104px 'Courier New', monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(flapDigit, 0, 4);
    ctx.restore();

    ctx.restore();
  }

  if (redFlash > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const rGrad = ctx.createRadialGradient(0, 0, 40, 0, 0, 380);
    rGrad.addColorStop(0, `rgba(239, 68, 68, ${(0.45 * redFlash).toFixed(3)})`);
    rGrad.addColorStop(1, "rgba(239, 68, 68, 0)");
    ctx.fillStyle = rGrad;
    ctx.fillRect(-380, -240, 760, 480);
    ctx.restore();
  }

  ctx.restore();
}

function drawEvidencePinsAndCrimsonStrings(
  ctx: CanvasRenderingContext2D,
  tau: number,
  lightPos: FlashlightState,
  lightIntensity: number
): void {
  const stringDraw = easeOutCubic(smoothstep(2.65, 3.45, tau));
  const stringFade = 1 - smoothstep(6.35, 7.25, tau);
  const stringAlpha = clamp(stringDraw * stringFade, 0, 1);

  if (stringAlpha > 0.01) {
    const segments = [
      [EVIDENCE_PINS[0], EVIDENCE_PINS[1]],
      [EVIDENCE_PINS[1], EVIDENCE_PINS[2]],
      [EVIDENCE_PINS[2], EVIDENCE_PINS[0]],
    ];

    ctx.save();
    ctx.lineCap = "round";

    for (let s = 0; s < segments.length; s++) {
      const pA = segments[s][0];
      const pB = segments[s][1];
      const segU = clamp(stringDraw * 3 - s * 0.75, 0, 1);
      if (segU <= 0.01) continue;

      const endX = lerp(pA.x, pB.x, segU);
      const endY = lerp(pA.y, pB.y, segU);
      const twang =
        segU > 0.85 && tau < 3.65
          ? Math.sin((tau - 2.65) * 48 + s) * 4 * (1 - (tau - 2.65))
          : 0;
      const midX = (pA.x + endX) * 0.5 + twang;
      const midY = (pA.y + endY) * 0.5 + twang;

      ctx.save();
      ctx.globalAlpha = stringAlpha * 0.65;
      ctx.strokeStyle = "#09090B";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(pA.x + 8, pA.y + 12);
      ctx.quadraticCurveTo(midX + 8, midY + 12, endX + 8, endY + 12);
      ctx.stroke();
      ctx.restore();

      ctx.save();
      ctx.globalAlpha = stringAlpha;
      ctx.shadowColor = "rgba(239, 68, 68, 0.7)";
      ctx.shadowBlur = 12;
      ctx.strokeStyle = COL_CRIMSON;
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(pA.x, pA.y);
      ctx.quadraticCurveTo(midX, midY, endX, endY);
      ctx.stroke();

      ctx.strokeStyle = "#FCA5A5";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(pA.x, pA.y);
      ctx.quadraticCurveTo(midX, midY, endX, endY);
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }

  for (let i = 0; i < EVIDENCE_PINS.length; i++) {
    const pin = EVIDENCE_PINS[i];
    const distToBeam = Math.hypot(pin.x - lightPos.x, pin.y - lightPos.y);
    const beamLit = clamp(1 - distToBeam / 480, 0.25, 1) * lightIntensity;
    const activeBoost =
      i === 0 ? 1.0 : clamp(beamLit + stringAlpha * 0.7, 0.35, 1);

    ctx.save();
    ctx.translate(pin.x, pin.y);

    if (i === 0) {
      const pulseR = 32 + ((tau * 28) % 38);
      const pulseA = (1 - (pulseR - 32) / 38) * 0.65 * activeBoost;
      ctx.strokeStyle = `rgba(245, 158, 11, ${pulseA.toFixed(3)})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, pulseR, 0, TWO_PI);
      ctx.stroke();
    }

    ctx.fillStyle = "rgba(0, 0, 0, 0.75)";
    ctx.beginPath();
    ctx.ellipse(9, 13, 13, 8, 0.3, 0, TWO_PI);
    ctx.fill();

    ctx.strokeStyle = COL_SILVER_BRIGHT;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(5, -14);
    ctx.stroke();

    const headGrad = ctx.createRadialGradient(2, -20, 2, 5, -16, 16);
    headGrad.addColorStop(0, COL_AMBER_LIGHT);
    headGrad.addColorStop(0.6, COL_AMBER_EVIDENCE);
    headGrad.addColorStop(1, "#B45309");
    ctx.fillStyle = headGrad;
    ctx.beginPath();
    ctx.arc(5, -16, 15, 0, TWO_PI);
    ctx.fill();
    ctx.strokeStyle = "#18181B";
    ctx.lineWidth = 2.5;
    ctx.stroke();

    const tagX = i === 0 ? -345 : 26;
    const tagY = i === 0 ? -48 : -28;
    const tagW = i === 0 ? 322 : 292;
    const tagH = 62;

    ctx.save();
    ctx.globalAlpha = clamp(activeBoost * 1.15, 0.3, 1);

    ctx.strokeStyle = i === 0 ? COL_AMBER_EVIDENCE : COL_SILVER_MUTED;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(i === 0 ? tagX + tagW : tagX, tagY + 18);
    ctx.stroke();

    ctx.fillStyle = "rgba(17, 18, 21, 0.9)";
    ctx.strokeStyle = i === 0 ? COL_AMBER_EVIDENCE : "#52525B";
    ctx.lineWidth = 2;
    ctx.fillRect(tagX, tagY, tagW, tagH);
    ctx.strokeRect(tagX, tagY, tagW, tagH);

    ctx.fillStyle = i === 0 ? COL_AMBER_EVIDENCE : COL_CRIMSON;
    ctx.fillRect(tagX, tagY, 7, tagH);

    ctx.fillStyle = COL_SILVER_BRIGHT;
    ctx.font = "bold 20px 'Courier New', monospace";
    ctx.textAlign = "left";
    ctx.fillText(pin.label, tagX + 16, tagY + 25);

    ctx.fillStyle = i === 0 ? COL_AMBER_LIGHT : COL_SILVER_MUTED;
    ctx.font = "bold 17px 'Courier New', monospace";
    ctx.fillText(pin.sub, tagX + 16, tagY + 49);

    ctx.restore();
    ctx.restore();
  }
}

function drawClassifiedDossierAndRadioGraph(
  ctx: CanvasRenderingContext2D,
  tau: number
): void {
  const glideIn = easeOutCubic(smoothstep(3.55, 4.35, tau));
  const glideOut = easeInOutCubic(smoothstep(6.05, 6.85, tau));
  const presence = clamp(glideIn * (1 - glideOut), 0, 1);

  if (presence <= 0.005) return;

  const driftPhase = (tau - 3.6) * 1.4;
  const parallaxX = Math.sin(driftPhase) * 18;
  const parallaxY = Math.cos(driftPhase * 0.85) * 14;

  const cardX = lerp(-360, 425, glideIn) - glideOut * 780 + parallaxX;
  const cardY = 860 + parallaxY;
  const cardRot = lerp(-0.18, -0.045, glideIn) - glideOut * 0.14;
  const cardScale = lerp(0.84, 1.03, presence);

  ctx.save();
  ctx.globalAlpha = clamp(presence * 1.25, 0, 1);
  ctx.translate(cardX, cardY);
  ctx.rotate(cardRot);
  ctx.scale(cardScale, cardScale);

  ctx.fillStyle = "rgba(0, 0, 0, 0.82)";
  ctx.beginPath();
  ctx.roundRect(-270, -195, 560, 410, 8);
  ctx.fill();

  const docGrad = ctx.createLinearGradient(-280, -210, 280, 210);
  docGrad.addColorStop(0, "#E4E4E7");
  docGrad.addColorStop(0.6, "#D4D4D8");
  docGrad.addColorStop(1, "#A1A1AA");
  ctx.fillStyle = docGrad;
  ctx.strokeStyle = "#3F3F46";
  ctx.lineWidth = 3;

  ctx.beginPath();
  ctx.moveTo(-280, -210);
  ctx.lineTo(-90, -210);
  ctx.lineTo(-65, -184);
  ctx.lineTo(280, -184);
  ctx.lineTo(280, 200);
  ctx.lineTo(-280, 200);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#18181B";
  ctx.font = "bold 17px 'Courier New', monospace";
  ctx.textAlign = "left";
  ctx.fillText("BERKAS #TK-0314", -262, -191);

  ctx.fillStyle = "#18181B";
  ctx.font = "bold 25px 'Courier New', monospace";
  ctx.fillText("LAPORAN INVESTIGASI MERCUSUAR", -252, -142);

  ctx.fillStyle = "#3F3F46";
  ctx.font = "bold 19px 'Courier New', monospace";
  ctx.fillText("LOKASI : TANJUNG KELAM (SEKTOR 07)", -252, -104);
  ctx.fillText("STATUS : LISTRIK UTAMA & CADANGAN MATI", -252, -74);
  ctx.fillText("WAKTU  : 03:14:00 WIB (SERENTAK)", -252, -44);

  ctx.fillStyle = "#18181B";
  ctx.fillRect(-252, -18, 220, 20);
  ctx.fillRect(-16, -18, 175, 20);
  ctx.fillRect(-252, 12, 310, 20);

  ctx.strokeStyle = "#52525B";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(215, -202, 24, 58, 12);
  ctx.stroke();

  const stampSlam = easeOutBack(smoothstep(3.95, 4.35, tau));
  if (stampSlam > 0.01) {
    ctx.save();
    ctx.translate(15, 112);
    ctx.rotate(-0.14);
    const sScale = lerp(1.65, 1.0, stampSlam);
    ctx.scale(sScale, sScale);
    ctx.globalAlpha = stampSlam * 0.92;

    ctx.strokeStyle = COL_CRIMSON;
    ctx.lineWidth = 7;
    ctx.strokeRect(-195, -42, 390, 84);
    ctx.lineWidth = 2.5;
    ctx.strokeRect(-186, -34, 372, 68);

    ctx.fillStyle = COL_CRIMSON;
    ctx.font = "900 54px 'Courier New', monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("CLASSIFIED", 0, 3);
    ctx.restore();
  }

  ctx.restore();

  const waveX = lerp(1440, 625, glideIn) + glideOut * 780 - parallaxX * 1.25;
  const waveY = 1320 - parallaxY * 1.1;
  const waveRot = lerp(0.14, 0.035, glideIn) + glideOut * 0.12;
  const waveScale = lerp(0.86, 1.04, presence);

  ctx.save();
  ctx.globalAlpha = clamp(presence * 1.25, 0, 1);
  ctx.translate(waveX, waveY);
  ctx.rotate(waveRot);
  ctx.scale(waveScale, waveScale);

  ctx.fillStyle = "rgba(0, 0, 0, 0.85)";
  ctx.beginPath();
  ctx.roundRect(-295, -165, 610, 350, 10);
  ctx.fill();

  ctx.fillStyle = "#111215";
  ctx.strokeStyle = COL_AMBER_EVIDENCE;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(-305, -175, 610, 350, 10);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#1B1D22";
  ctx.fillRect(-302, -172, 604, 44);
  ctx.fillStyle = COL_AMBER_LIGHT;
  ctx.font = "bold 20px 'Courier New', monospace";
  ctx.textAlign = "left";
  ctx.fillText("TELEMETRI FREKUENSI SUAR • 156.8 MHz", -284, -144);

  const gx0 = -275;
  const gy0 = -105;
  const gw = 550;
  const gh = 215;

  ctx.strokeStyle = "rgba(161, 161, 170, 0.16)";
  ctx.lineWidth = 1.2;
  for (let x = gx0; x <= gx0 + gw; x += 55) {
    ctx.beginPath();
    ctx.moveTo(x, gy0);
    ctx.lineTo(x, gy0 + gh);
    ctx.stroke();
  }
  for (let y = gy0; y <= gy0 + gh; y += 43) {
    ctx.beginPath();
    ctx.moveTo(gx0, y);
    ctx.lineTo(gx0 + gw, y);
    ctx.stroke();
  }

  const cutoffX = gx0 + gw * 0.64;
  const midY = gy0 + gh * 0.5;

  ctx.save();
  ctx.strokeStyle = COL_CRIMSON;
  ctx.lineWidth = 2.5;
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ctx.moveTo(cutoffX, gy0);
  ctx.lineTo(cutoffX, gy0 + gh);
  ctx.stroke();
  ctx.restore();

  const traceProg = smoothstep(3.85, 4.95, tau);
  const traceEndX = lerp(gx0, gx0 + gw, traceProg);

  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  const activeEnd = Math.min(traceEndX, cutoffX);
  if (activeEnd > gx0 + 2) {
    ctx.shadowColor = "rgba(245, 158, 11, 0.75)";
    ctx.shadowBlur = 12;
    ctx.strokeStyle = COL_AMBER_LIGHT;
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (let sx = gx0; sx <= activeEnd; sx += 4) {
      const u = (sx - gx0) / gw;
      const spike =
        sx > cutoffX - 28 ? Math.sin((sx - cutoffX) * 0.45) * 78 : 0;
      const wave =
        Math.sin(u * 42 - tau * 12) * 34 +
        Math.cos(u * 95 + tau * 18) * 16 +
        spike;
      const sy = midY + wave;
      if (sx === gx0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.stroke();
  }

  if (traceEndX > cutoffX) {
    ctx.shadowColor = "rgba(239, 68, 68, 0.85)";
    ctx.shadowBlur = 14;
    ctx.strokeStyle = COL_CRIMSON;
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(cutoffX, midY);
    ctx.lineTo(traceEndX, midY);
    ctx.stroke();

    ctx.fillStyle = COL_CRIMSON;
    ctx.beginPath();
    ctx.arc(traceEndX, midY, 6.5, 0, TWO_PI);
    ctx.fill();
  }
  ctx.restore();

  ctx.fillStyle = COL_SILVER_MUTED;
  ctx.font = "bold 18px 'Courier New', monospace";
  ctx.textAlign = "left";
  ctx.fillText("03:13:45", gx0, gy0 + gh + 32);

  ctx.fillStyle = COL_CRIMSON;
  ctx.textAlign = "center";
  ctx.fillText("▼ 03:14:00 (TERPUTUS)", cutoffX, gy0 + gh + 32);

  ctx.restore();
}

function computeFlashlightState(tau: number): FlashlightState {
  const phase = (tau / END) * TWO_PI;

  const sweepX = 520 + Math.sin(phase - 0.5) * 235;
  const sweepY = 1040 - Math.cos(phase) * 220;

  const expandMid = smoothstep(2.4, 3.4, tau) * (1 - smoothstep(6.2, 7.6, tau));
  const endDim = 1 - smoothstep(6.3, 7.85, tau) * 0.42;
  const startRise = 0.58 + smoothstep(0.0, 0.75, tau) * 0.42;

  const intensity = clamp(startRise * endDim, 0.45, 1.0);
  const beamRadius = lerp(430, 680, expandMid) * lerp(0.84, 1.0, intensity);

  return { x: sweepX, y: sweepY, radius: beamRadius, intensity };
}

function drawFlashlightIlluminationAndDust(
  ctx: CanvasRenderingContext2D,
  tau: number,
  light: FlashlightState
): void {
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  const poolGrad = ctx.createRadialGradient(
    light.x,
    light.y,
    20,
    light.x,
    light.y,
    light.radius
  );
  poolGrad.addColorStop(
    0.0,
    `rgba(254, 243, 199, ${(0.2 * light.intensity).toFixed(3)})`
  );
  poolGrad.addColorStop(
    0.45,
    `rgba(244, 244, 245, ${(0.1 * light.intensity).toFixed(3)})`
  );
  poolGrad.addColorStop(1.0, "rgba(17, 18, 21, 0)");
  ctx.fillStyle = poolGrad;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();

  const uLoop = tau / END;
  const dustMotes = getDustMotes();
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < dustMotes.length; i++) {
    const d = dustMotes[i];
    const dx = (((d.x0 + d.driftX * Math.sin(uLoop * TWO_PI + d.phase)) % W) + W) % W;
    const dy = (((d.y0 + d.driftY * uLoop * 2) % H) + H) % H;

    const distToBeam = Math.hypot(dx - light.x, dy - light.y);
    const inBeam = clamp(1 - distToBeam / (light.radius * 1.15), 0.08, 1);
    const twinkle = 0.5 + 0.5 * Math.sin(uLoop * TWO_PI * d.freq * 2 + d.phase);
    const alpha = inBeam * twinkle * 0.65 * light.intensity;

    if (alpha <= 0.015) continue;

    ctx.fillStyle = d.isAmber
      ? `rgba(252, 211, 77, ${alpha.toFixed(3)})`
      : `rgba(244, 244, 245, ${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(dx, dy, d.r, 0, TWO_PI);
    ctx.fill();
  }
  ctx.restore();

  ctx.save();
  const shadowMask = ctx.createRadialGradient(
    light.x,
    light.y,
    light.radius * 0.42,
    light.x,
    light.y,
    light.radius * 1.48
  );
  shadowMask.addColorStop(0.0, "rgba(9, 10, 12, 0)");
  shadowMask.addColorStop(
    0.65,
    `rgba(9, 10, 12, ${(0.52 + (1 - light.intensity) * 0.22).toFixed(3)})`
  );
  shadowMask.addColorStop(
    1.0,
    `rgba(9, 10, 12, ${(0.84 + (1 - light.intensity) * 0.12).toFixed(3)})`
  );
  ctx.fillStyle = shadowMask;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

function drawDocumentaryHudAndPost(
  ctx: CanvasRenderingContext2D,
  tau: number
): void {
  const vig = ctx.createRadialGradient(
    W * 0.5,
    H * 0.5,
    420,
    W * 0.5,
    H * 0.5,
    1160
  );
  vig.addColorStop(0, "rgba(0, 0, 0, 0)");
  vig.addColorStop(0.72, "rgba(9, 10, 12, 0.35)");
  vig.addColorStop(1, "rgba(0, 0, 0, 0.85)");
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);

  const grainPattern = getGrainPattern(ctx);
  const gx = Math.floor(hash1(Math.floor(tau * 24) * 17) * 256);
  const gy = Math.floor(hash1(Math.floor(tau * 24) * 31) * 256);
  ctx.save();
  ctx.translate(gx, gy);
  ctx.fillStyle = grainPattern;
  ctx.fillRect(-256, -256, W + 512, H + 512);
  ctx.restore();

  const pad = 44;
  const brk = 46;
  ctx.save();
  ctx.strokeStyle = "rgba(244, 244, 245, 0.55)";
  ctx.lineWidth = 3;

  ctx.beginPath();
  ctx.moveTo(pad, pad + brk);
  ctx.lineTo(pad, pad);
  ctx.lineTo(pad + brk, pad);
  ctx.moveTo(W - pad - brk, pad);
  ctx.lineTo(W - pad, pad);
  ctx.lineTo(W - pad, pad + brk);
  ctx.moveTo(pad, H - pad - brk);
  ctx.lineTo(pad, H - pad);
  ctx.lineTo(pad + brk, H - pad);
  ctx.moveTo(W - pad - brk, H - pad);
  ctx.lineTo(W - pad, H - pad);
  ctx.lineTo(W - pad, H - pad - brk);
  ctx.stroke();

  const recBlink = Math.sin(tau * Math.PI * 2) > -0.25;
  ctx.fillStyle = "rgba(17, 18, 21, 0.78)";
  ctx.strokeStyle = "rgba(244, 244, 245, 0.28)";
  ctx.lineWidth = 2;
  ctx.fillRect(68, 66, 336, 48);
  ctx.strokeRect(68, 66, 336, 48);

  if (recBlink) {
    ctx.fillStyle = COL_CRIMSON;
    ctx.beginPath();
    ctx.arc(96, 90, 9, 0, TWO_PI);
    ctx.fill();
  }

  ctx.fillStyle = COL_SILVER_BRIGHT;
  ctx.font = "bold 24px 'Courier New', monospace";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText("REC   03:14:00", 118, 91);

  ctx.fillStyle = COL_SILVER_MUTED;
  ctx.font = "bold 22px 'Courier New', monospace";
  ctx.textAlign = "right";
  ctx.fillText("KASUS // TK-1998-0314", W - 72, 91);

  ctx.fillStyle = "rgba(17, 18, 21, 0.82)";
  ctx.fillRect(68, H - 122, W - 136, 56);
  ctx.strokeStyle = "rgba(245, 158, 11, 0.45)";
  ctx.strokeRect(68, H - 122, W - 136, 56);

  ctx.fillStyle = COL_AMBER_EVIDENCE;
  ctx.font = "bold 21px 'Courier New', monospace";
  ctx.textAlign = "left";
  ctx.fillText("ARSIP MISTERI:", 88, H - 93);

  ctx.fillStyle = COL_SILVER_BRIGHT;
  ctx.fillText("MENGAPA LAMPU MERCUSUAR PADAM 03:14?", 280, H - 93);

  ctx.restore();
}

export function renderMinidocShowcase(
  targetCtx: CanvasRenderingContext2D,
  w: number,
  h: number,
  elapsedSec: number
): void {
  const safeT = Number.isFinite(elapsedSec) ? elapsedSec : 0;
  const tau = ((safeT % END) + END) % END;

  const snapPulse =
    smoothstep(2.5, 2.65, tau) * (1 - smoothstep(2.75, 3.25, tau));
  const camScale = 1 + snapPulse * 0.016;

  targetCtx.save();
  targetCtx.clearRect(0, 0, w, h);

  const scale = Math.max(w / W, h / H);
  const dx = (w - W * scale) * 0.5;
  const dy = (h - H * scale) * 0.5;
  targetCtx.translate(dx, dy);
  targetCtx.scale(scale, scale);

  targetCtx.save();
  targetCtx.translate(W * 0.5, H * 0.5);
  targetCtx.scale(camScale, camScale);
  targetCtx.translate(-W * 0.5, -H * 0.5);

  const light = computeFlashlightState(tau);

  const mapCanvas = getMapCanvas();
  if (mapCanvas) {
    targetCtx.drawImage(mapCanvas, 0, 0);
  } else {
    targetCtx.fillStyle = COL_BG_DEEP;
    targetCtx.fillRect(0, 0, W, H);
  }

  drawHarborPolaroid(targetCtx);
  drawMechanicalArchiveClock(targetCtx, tau);
  drawEvidencePinsAndCrimsonStrings(targetCtx, tau, light, light.intensity);
  drawFlashlightIlluminationAndDust(targetCtx, tau, light);
  drawClassifiedDossierAndRadioGraph(targetCtx, tau);

  targetCtx.restore();

  drawDocumentaryHudAndPost(targetCtx, tau);

  targetCtx.restore();
}

const W = 1080;
const H = 1920;
const END = 8;

interface GullItem {
  startT: number;
  dur: number;
  y0: number;
  arcH: number;
  scale: number;
  flapFreq: number;
  phase: number;
}

interface CloudItem {
  x0: number;
  y: number;
  scale: number;
  drift: number;
  phase: number;
}

interface LighthouseInfo {
  lx: number;
  ly: number;
  beamIntensity: number;
}

interface PaperCutAssets {
  paperGrainPattern: CanvasPattern | null;
  gulls: GullItem[];
  clouds: CloudItem[];
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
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

function smoothstep(t: number): number {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
}

function easeInOutCubic(t: number): number {
  const x = clamp(t, 0, 1);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

let cachedAssets: PaperCutAssets | null = null;

function getAssets(ctx: CanvasRenderingContext2D): PaperCutAssets {
  if (cachedAssets) return cachedAssets;

  const rng = mulberry32(7731);
  let paperGrainPattern: CanvasPattern | null = null;

  if (typeof document !== "undefined") {
    const oc = document.createElement("canvas");
    oc.width = 256;
    oc.height = 256;
    const g = oc.getContext("2d");
    if (g) {
      for (let i = 0; i < 1600; i++) {
        g.fillStyle =
          rng() > 0.5 ? "rgba(255,255,255,0.06)" : "rgba(20,30,30,0.05)";
        g.fillRect(rng() * 256, rng() * 256, 2, 2);
      }
      g.strokeStyle = "rgba(255,250,240,0.06)";
      g.lineWidth = 0.8;
      for (let i = 0; i < 140; i++) {
        const x = rng() * 256;
        const y = rng() * 256;
        const a = rng() * Math.PI * 2;
        const l = 5 + rng() * 12;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
        g.stroke();
      }
      paperGrainPattern = ctx.createPattern(oc, "repeat");
    }
  } else {
    for (let i = 0; i < 1600 * 3 + 140 * 4; i++) rng();
  }

  const gulls: GullItem[] = [];
  for (let i = 0; i < 7; i++) {
    gulls.push({
      startT: 2.25 + i * 0.24,
      dur: 2.35 + rng() * 0.45,
      y0: 540 + (rng() - 0.5) * 180,
      arcH: 45 + rng() * 55,
      scale: 0.62 + rng() * 0.52,
      flapFreq: 7.5 + rng() * 3.5,
      phase: rng() * Math.PI * 2
    });
  }

  const clouds: CloudItem[] = [
    { x0: 260, y: 315, scale: 1.0, drift: 48, phase: 0.3 },
    { x0: 760, y: 265, scale: 0.85, drift: -42, phase: 1.8 },
    { x0: 510, y: 425, scale: 0.72, drift: 34, phase: 3.4 }
  ];

  cachedAssets = { paperGrainPattern, gulls, clouds };
  return cachedAssets;
}

function fillPaperShape(
  ctx: CanvasRenderingContext2D,
  paperGrainPattern: CanvasPattern | null,
  pathFn: (g: CanvasRenderingContext2D) => void,
  fillStyle: string,
  shadowBlur = 32,
  shadowOffY = 12,
  shadowAlpha = 0.26
): void {
  ctx.save();
  ctx.shadowColor = `rgba(6, 26, 28, ${shadowAlpha})`;
  ctx.shadowBlur = shadowBlur;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = shadowOffY;
  ctx.fillStyle = fillStyle;
  ctx.beginPath();
  pathFn(ctx);
  ctx.fill();

  ctx.shadowColor = "transparent";
  ctx.clip();
  if (paperGrainPattern) {
    ctx.fillStyle = paperGrainPattern;
    ctx.fillRect(0, 0, W, H);
  }
  ctx.restore();
}

function drawPaperCloud(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.shadowColor = "rgba(130, 62, 32, 0.16)";
  ctx.shadowBlur = 22;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 10;
  ctx.fillStyle = "#fff9f2";
  ctx.beginPath();
  ctx.moveTo(-110, 26);
  ctx.arc(-68, 8, 34, Math.PI * 0.5, Math.PI * 1.65);
  ctx.arc(-18, -10, 48, Math.PI * 1.05, Math.PI * 1.92);
  ctx.arc(46, -2, 38, Math.PI * 1.15, Math.PI * 1.98);
  ctx.arc(86, 12, 24, Math.PI * 1.25, Math.PI * 0.5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawSkySunAndGulls(
  ctx: CanvasRenderingContext2D,
  assets: PaperCutAssets,
  t: number,
  loopPhase: number
): void {
  const { paperGrainPattern, gulls, clouds } = assets;
  const skyGrad = ctx.createLinearGradient(0, 0, 0, 1250);
  skyGrad.addColorStop(0, "#fff5eb");
  skyGrad.addColorStop(0.55, "#ffe8d2");
  skyGrad.addColorStop(1, "#fbd1b0");
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, W, H);
  if (paperGrainPattern) {
    ctx.fillStyle = paperGrainPattern;
    ctx.fillRect(0, 0, W, H);
  }

  const sunX = 485;
  const sunY = 585 + Math.sin(loopPhase) * 10;

  fillPaperShape(
    ctx,
    paperGrainPattern,
    (g) => {
      g.arc(sunX, sunY, 315, 0, Math.PI * 2);
    },
    "#fde0c4",
    28,
    8,
    0.12
  );

  fillPaperShape(
    ctx,
    paperGrainPattern,
    (g) => {
      g.arc(sunX, sunY, 245, 0, Math.PI * 2);
    },
    "#f9be93",
    26,
    10,
    0.16
  );

  fillPaperShape(
    ctx,
    paperGrainPattern,
    (g) => {
      g.arc(sunX, sunY, 178, 0, Math.PI * 2);
    },
    "#e85d2a",
    32,
    14,
    0.28
  );

  for (let i = 0; i < clouds.length; i++) {
    const c = clouds[i];
    const cx = c.x0 + Math.sin(loopPhase + c.phase) * c.drift;
    const cy = c.y + Math.cos(loopPhase + c.phase) * 8;
    drawPaperCloud(ctx, cx, cy, c.scale);
  }

  for (let i = 0; i < gulls.length; i++) {
    const gull = gulls[i];
    const age = t - gull.startT;
    if (age < 0 || age > gull.dur) continue;
    const u = age / gull.dur;
    const gx = lerp(140, 960, u);
    const gy = gull.y0 - Math.sin(u * Math.PI) * gull.arcH;
    const flap = Math.sin(age * gull.flapFreq + gull.phase);
    const alpha = u < 0.12 ? u / 0.12 : u > 0.85 ? (1 - u) / 0.15 : 1;

    ctx.save();
    ctx.globalAlpha = clamp(alpha, 0, 1);
    ctx.translate(gx, gy);
    ctx.scale(gull.scale, gull.scale);
    ctx.shadowColor = "rgba(40, 18, 10, 0.25)";
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 6;
    ctx.fillStyle = "#fffaf5";

    const tipY = -22 * flap;
    ctx.beginPath();
    ctx.moveTo(0, 6);
    ctx.quadraticCurveTo(-22, -16 + tipY * 0.5, -52, tipY);
    ctx.quadraticCurveTo(-24, -4 + tipY * 0.3, 0, 15);
    ctx.quadraticCurveTo(24, -4 + tipY * 0.3, 52, tipY);
    ctx.quadraticCurveTo(22, -16 + tipY * 0.5, 0, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function drawHillsAndLighthouse(
  ctx: CanvasRenderingContext2D,
  paperGrainPattern: CanvasPattern | null,
  t: number
): LighthouseInfo {
  fillPaperShape(
    ctx,
    paperGrainPattern,
    (g) => {
      g.moveTo(0, H);
      g.lineTo(0, 920);
      g.bezierCurveTo(180, 770, 340, 810, 520, 915);
      g.bezierCurveTo(700, 1010, 860, 800, W, 865);
      g.lineTo(W, H);
      g.closePath();
    },
    "#56b8aa",
    34,
    -8,
    0.22
  );

  fillPaperShape(
    ctx,
    paperGrainPattern,
    (g) => {
      g.moveTo(0, H);
      g.lineTo(0, 995);
      g.bezierCurveTo(210, 955, 390, 1085, 620, 1020);
      g.bezierCurveTo(790, 972, 920, 885, W, 935);
      g.lineTo(W, H);
      g.closePath();
    },
    "#1ea694",
    38,
    -10,
    0.28
  );

  fillPaperShape(
    ctx,
    paperGrainPattern,
    (g) => {
      g.moveTo(610, H);
      g.lineTo(610, 1185);
      g.bezierCurveTo(645, 1105, 710, 1042, 795, 1032);
      g.bezierCurveTo(885, 1020, 975, 1038, W, 1058);
      g.lineTo(W, H);
      g.closePath();
    },
    "#0f8f7d",
    42,
    -10,
    0.34
  );

  const lx = 810;
  const ly = 1038;

  ctx.save();
  ctx.translate(lx, ly);

  ctx.shadowColor = "rgba(6, 26, 28, 0.34)";
  ctx.shadowBlur = 24;
  ctx.shadowOffsetX = -8;
  ctx.shadowOffsetY = 10;

  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.moveTo(-42, 12);
  ctx.lineTo(-28, -198);
  ctx.lineTo(28, -198);
  ctx.lineTo(42, 12);
  ctx.closePath();
  ctx.fill();

  ctx.shadowColor = "transparent";

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-42, 12);
  ctx.lineTo(-28, -198);
  ctx.lineTo(28, -198);
  ctx.lineTo(42, 12);
  ctx.closePath();
  ctx.clip();

  ctx.fillStyle = "#e85d2a";
  ctx.fillRect(-50, -152, 100, 38);
  ctx.fillRect(-50, -76, 100, 38);

  ctx.fillStyle = "rgba(15, 45, 48, 0.10)";
  ctx.fillRect(0, -210, 60, 230);
  ctx.restore();

  ctx.fillStyle = "#0a5e54";
  ctx.beginPath();
  ctx.roundRect(-38, -208, 76, 14, 4);
  ctx.fill();

  const beamIntensity =
    t < 3.6
      ? 0.18
      : t < 4.1
        ? lerp(0.18, 1.0, smoothstep((t - 3.6) / 0.5))
        : t < 6.2
          ? 1.0
          : t < 6.9
            ? lerp(1.0, 0.18, smoothstep((t - 6.2) / 0.7))
            : 0.18;

  ctx.fillStyle = beamIntensity > 0.5 ? "#fff3c4" : "#fde2c4";
  ctx.fillRect(-20, -244, 40, 36);

  ctx.fillStyle = "#e85d2a";
  ctx.beginPath();
  ctx.moveTo(-30, -244);
  ctx.lineTo(0, -278);
  ctx.lineTo(30, -244);
  ctx.closePath();
  ctx.fill();

  const lampGlow = ctx.createRadialGradient(
    0,
    -226,
    4,
    0,
    -226,
    65 * beamIntensity + 18
  );
  lampGlow.addColorStop(0, `rgba(255, 248, 210, ${0.95 * beamIntensity})`);
  lampGlow.addColorStop(1, "rgba(255, 210, 120, 0)");
  ctx.fillStyle = lampGlow;
  ctx.beginPath();
  ctx.arc(0, -226, 85, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  return { lx, ly: ly - 226, beamIntensity };
}

function drawLighthouseBeam(ctx: CanvasRenderingContext2D, t: number, lh: LighthouseInfo): void {
  if (lh.beamIntensity < 0.05) return;

  const sweepU = clamp((t - 3.7) / 2.9, 0, 1);
  const sweepAngle = Math.PI * 0.98 - Math.sin(sweepU * Math.PI) * 0.56;
  const beamLen = 960;
  const spread = 0.21;

  ctx.save();
  ctx.translate(lh.lx, lh.ly);
  ctx.rotate(sweepAngle);

  const bGrad = ctx.createLinearGradient(0, 0, beamLen, 0);
  bGrad.addColorStop(0, `rgba(255, 245, 210, ${0.58 * lh.beamIntensity})`);
  bGrad.addColorStop(0.55, `rgba(255, 224, 155, ${0.28 * lh.beamIntensity})`);
  bGrad.addColorStop(1, "rgba(255, 224, 155, 0)");

  ctx.fillStyle = bGrad;
  ctx.beginPath();
  ctx.moveTo(0, -10);
  ctx.lineTo(beamLen, -Math.tan(spread) * beamLen);
  ctx.lineTo(beamLen, Math.tan(spread) * beamLen);
  ctx.lineTo(0, 10);
  ctx.closePath();
  ctx.fill();

  const innerGrad = ctx.createLinearGradient(0, 0, beamLen * 0.85, 0);
  innerGrad.addColorStop(0, `rgba(255, 252, 235, ${0.42 * lh.beamIntensity})`);
  innerGrad.addColorStop(1, "rgba(255, 252, 235, 0)");
  ctx.fillStyle = innerGrad;
  ctx.beginPath();
  ctx.moveTo(0, -5);
  ctx.lineTo(beamLen * 0.85, -Math.tan(spread * 0.45) * beamLen * 0.85);
  ctx.lineTo(beamLen * 0.85, Math.tan(spread * 0.45) * beamLen * 0.85);
  ctx.lineTo(0, 5);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

function getMidWaveY(x: number, t: number, waveLift: number): number {
  const p1 = (t / END) * Math.PI * 2 * 2;
  const base = 1320 - waveLift * 145;
  const swellBump = waveLift * 55 * Math.exp(-Math.pow((x - 460) / 260, 2));
  return (
    base -
    swellBump +
    Math.sin(x * 0.0085 - p1) * (34 + waveLift * 18) +
    Math.cos(x * 0.017 + p1 * 0.5) * 12
  );
}

function drawWaveLayer(
  ctx: CanvasRenderingContext2D,
  paperGrainPattern: CanvasPattern | null,
  yFn: (x: number) => number,
  color: string,
  shadowBlur: number,
  shadowAlpha: number,
  highlightAlpha = 0.25
): void {
  fillPaperShape(
    ctx,
    paperGrainPattern,
    (g) => {
      g.moveTo(0, H);
      g.lineTo(0, yFn(0));
      for (let x = 20; x <= W; x += 20) {
        g.lineTo(x, yFn(x));
      }
      g.lineTo(W, H);
      g.closePath();
    },
    color,
    shadowBlur,
    -12,
    shadowAlpha
  );

  ctx.save();
  ctx.strokeStyle = `rgba(255, 248, 238, ${highlightAlpha})`;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(0, yFn(0) + 1.5);
  for (let x = 20; x <= W; x += 20) {
    ctx.lineTo(x, yFn(x) + 1.5);
  }
  ctx.stroke();
  ctx.restore();
}

function drawOrigamiBoat(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  scale: number
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);

  ctx.shadowColor = "rgba(6, 28, 30, 0.34)";
  ctx.shadowBlur = 22;
  ctx.shadowOffsetX = 4;
  ctx.shadowOffsetY = 14;

  ctx.fillStyle = "#f5efe6";
  ctx.beginPath();
  ctx.moveTo(-64, 4);
  ctx.lineTo(4, -126);
  ctx.lineTo(68, 4);
  ctx.closePath();
  ctx.fill();

  ctx.shadowColor = "transparent";

  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.moveTo(-64, 4);
  ctx.lineTo(4, -126);
  ctx.lineTo(4, 4);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.moveTo(-124, -14);
  ctx.lineTo(-22, -4);
  ctx.lineTo(0, 42);
  ctx.lineTo(-82, 42);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#eae2d7";
  ctx.beginPath();
  ctx.moveTo(128, -14);
  ctx.lineTo(24, -4);
  ctx.lineTo(0, 42);
  ctx.lineTo(86, 42);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#faf6f0";
  ctx.beginPath();
  ctx.moveTo(-22, -4);
  ctx.lineTo(0, -24);
  ctx.lineTo(24, -4);
  ctx.lineTo(0, 42);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

function drawPaperLotus(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  sway: number,
  glowBoost: number
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(sway);
  ctx.scale(scale, scale);

  ctx.shadowColor = "rgba(6, 26, 28, 0.34)";
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 8;

  ctx.fillStyle = "#148575";
  ctx.beginPath();
  ctx.ellipse(0, 12, 68, 18, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowColor = "transparent";

  const outerCol = glowBoost > 0.3 ? "#ff9e7d" : "#f28b6b";
  for (const ang of [-0.95, -0.45, 0.45, 0.95]) {
    ctx.save();
    ctx.rotate(ang);
    ctx.fillStyle = outerCol;
    ctx.beginPath();
    ctx.moveTo(0, 8);
    ctx.quadraticCurveTo(-18, -22, 0, -52);
    ctx.quadraticCurveTo(18, -22, 0, 8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  for (const ang of [-0.55, 0, 0.55]) {
    ctx.save();
    ctx.rotate(ang);
    ctx.fillStyle = ang === 0 ? "#ffffff" : "#fff0e3";
    ctx.beginPath();
    ctx.moveTo(0, 6);
    ctx.quadraticCurveTo(-14, -20, 0, -44);
    ctx.quadraticCurveTo(14, -20, 0, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  ctx.fillStyle = "#f5a623";
  ctx.beginPath();
  ctx.arc(0, -6, 7, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawWavesBoatAndLotuses(
  ctx: CanvasRenderingContext2D,
  paperGrainPattern: CanvasPattern | null,
  t: number,
  loopPhase: number,
  lh: LighthouseInfo
): void {
  let waveLift = 0;
  if (t >= 2.35 && t <= 4.35) {
    waveLift = Math.sin(clamp((t - 2.35) / 2.0, 0, 1) * Math.PI);
    waveLift = waveLift * waveLift;
  }

  drawWaveLayer(
    ctx,
    paperGrainPattern,
    (x) =>
      1215 +
      Math.sin(x * 0.0075 + loopPhase * 2) * 28 +
      Math.cos(x * 0.014 - loopPhase) * 10,
    "#17a995",
    38,
    0.3,
    0.28
  );

  const uBoat = t / END;
  const boatX = lerp(95, 1140, easeInOutCubic(uBoat * 0.92 + uBoat * 0.08));
  const yL = getMidWaveY(boatX - 24, t, waveLift);
  const yR = getMidWaveY(boatX + 24, t, waveLift);
  const boatY = (yL + yR) * 0.5 - 24;
  const boatAngle = Math.atan2(yR - yL, 48) * 0.92;

  drawOrigamiBoat(ctx, boatX, boatY, boatAngle, 1.08);

  drawWaveLayer(
    ctx,
    paperGrainPattern,
    (x) => getMidWaveY(x, t, waveLift),
    "#0f9d8a",
    42,
    0.34,
    0.32
  );

  drawLighthouseBeam(ctx, t, lh);

  const frontWaveFn = (x: number) =>
    1455 +
    Math.sin(x * 0.009 + loopPhase * 2 + 1.4) * 30 +
    Math.cos(x * 0.019 - loopPhase * 2) * 10;
  drawWaveLayer(ctx, paperGrainPattern, frontWaveFn, "#0b7a6c", 44, 0.38, 0.22);

  const sway1 = Math.sin(loopPhase * 2) * 0.09;
  const sway2 = Math.cos(loopPhase * 2 + 0.8) * 0.09;
  drawPaperLotus(ctx, 238, frontWaveFn(238) + 62, 1.05, sway1, lh.beamIntensity);
  drawPaperLotus(ctx, 358, frontWaveFn(358) + 98, 0.78, -sway2, lh.beamIntensity);
  drawPaperLotus(ctx, 835, frontWaveFn(835) + 74, 0.95, sway2, lh.beamIntensity);

  drawWaveLayer(
    ctx,
    paperGrainPattern,
    (x) => 1610 + Math.sin(x * 0.011 - loopPhase * 2 + 0.6) * 22,
    "#095e55",
    40,
    0.42,
    0.14
  );
}

function drawTunnelCutoutLayer(
  ctx: CanvasRenderingContext2D,
  paperGrainPattern: CanvasPattern | null,
  innerPathFn: (g: CanvasRenderingContext2D) => void,
  color: string,
  shadowBlur: number,
  shadowAlpha: number
): void {
  ctx.save();
  ctx.shadowColor = `rgba(3, 14, 15, ${shadowAlpha})`;
  ctx.shadowBlur = shadowBlur;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 10;
  ctx.fillStyle = color;

  ctx.beginPath();
  ctx.rect(-40, -40, W + 80, H + 80);
  innerPathFn(ctx);
  ctx.fill("evenodd");

  ctx.shadowColor = "transparent";
  ctx.clip("evenodd");
  if (paperGrainPattern) {
    ctx.fillStyle = paperGrainPattern;
    ctx.fillRect(0, 0, W, H);
  }
  ctx.restore();
}

function drawForegroundPaperCave(
  ctx: CanvasRenderingContext2D,
  paperGrainPattern: CanvasPattern | null,
  loopPhase: number
): void {
  const breath = Math.sin(loopPhase) * 5;

  drawTunnelCutoutLayer(
    ctx,
    paperGrainPattern,
    (g) => {
      g.moveTo(145, 1795);
      g.bezierCurveTo(86, 1440, 72, 950, 124, 540);
      g.bezierCurveTo(172, 198, 362, 122 + breath, 545, 130 + breath);
      g.bezierCurveTo(775, 140 + breath, 926, 268, 968, 595);
      g.bezierCurveTo(1012, 950, 990, 1450, 938, 1795);
      g.bezierCurveTo(720, 1735, 360, 1735, 145, 1795);
      g.closePath();
    },
    "#0c4f4b",
    42,
    0.46
  );

  drawTunnelCutoutLayer(
    ctx,
    paperGrainPattern,
    (g) => {
      g.moveTo(76, 1885);
      g.bezierCurveTo(32, 1480, 22, 940, 68, 495);
      g.bezierCurveTo(114, 128, 330, 56 + breath * 0.6, 545, 62 + breath * 0.6);
      g.bezierCurveTo(800, 70 + breath * 0.6, 976, 210, 1022, 560);
      g.bezierCurveTo(1062, 940, 1046, 1490, 1004, 1885);
      g.bezierCurveTo(750, 1815, 330, 1815, 76, 1885);
      g.closePath();
    },
    "#072e2f",
    52,
    0.58
  );
}

export function renderPapercutShowcase(
  targetCtx: CanvasRenderingContext2D,
  w: number,
  h: number,
  elapsedSec: number
): void {
  const safeT = Number.isFinite(elapsedSec) ? elapsedSec : 0;
  const wrappedT = ((safeT % END) + END) % END;
  const loopPhase = (wrappedT / END) * Math.PI * 2;

  targetCtx.save();
  targetCtx.clearRect(0, 0, w, h);
  const scale = Math.max(w / W, h / H);
  const dx = (w - W * scale) * 0.5;
  const dy = (h - H * scale) * 0.5;
  targetCtx.translate(dx, dy);
  targetCtx.scale(scale, scale);

  const assets = getAssets(targetCtx);

  drawSkySunAndGulls(targetCtx, assets, wrappedT, loopPhase);
  const lh = drawHillsAndLighthouse(targetCtx, assets.paperGrainPattern, wrappedT);
  drawWavesBoatAndLotuses(
    targetCtx,
    assets.paperGrainPattern,
    wrappedT,
    loopPhase,
    lh
  );
  drawForegroundPaperCave(targetCtx, assets.paperGrainPattern, loopPhase);

  targetCtx.restore();
}

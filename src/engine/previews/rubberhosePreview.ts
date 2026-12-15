const W = 1080;
const H = 1920;
const FPS = 16;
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

function hashInt(n: number): number {
  let x = (n ^ 0x9e3779b9) >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b) >>> 0;
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35) >>> 0;
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function easeOutCubic(t: number): number {
  const u = 1 - clamp(t, 0, 1);
  return 1 - u * u * u;
}

function easeInOutCubic(t: number): number {
  const x = clamp(t, 0, 1);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

let cachedGrainCanvas: HTMLCanvasElement | null = null;

function getGrainPattern(ctx: CanvasRenderingContext2D): CanvasPattern | string {
  if (typeof document === "undefined") return "rgba(0,0,0,0)";
  if (!cachedGrainCanvas) {
    const oc = document.createElement("canvas");
    oc.width = 256;
    oc.height = 256;
    const g = oc.getContext("2d");
    if (!g) return "rgba(0,0,0,0)";
    const rng = mulberry32(193008);

    for (let i = 0; i < 2400; i++) {
      g.fillStyle = rng() > 0.5 ? "rgba(30, 27, 24, 0.08)" : "rgba(255, 248, 235, 0.11)";
      g.fillRect(rng() * 256, rng() * 256, 2 + rng() * 2, 2 + rng() * 2);
    }
    cachedGrainCanvas = oc;
  }
  return ctx.createPattern(cachedGrainCanvas, "repeat") || "rgba(0,0,0,0)";
}

function drawWhiteGlove(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  ang: number,
  sc = 1
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.scale(sc, sc);
  ctx.fillStyle = "#fff8eb";
  ctx.strokeStyle = "#1e1b18";
  ctx.lineWidth = 6;
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.ellipse(0, 0, 22, 18, 0, 0, TAU);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(16, -8, 9, -0.8, 1.4);
  ctx.fill();
  ctx.stroke();

  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(-6, -7);
  ctx.lineTo(4, -5);
  ctx.moveTo(-6, 0);
  ctx.lineTo(5, 0);
  ctx.moveTo(-6, 7);
  ctx.lineTo(4, 5);
  ctx.stroke();
  ctx.restore();
}

function drawRubberShoe(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  ang: number,
  flip = 1
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.scale(flip, 1);
  ctx.fillStyle = "#1e1b18";
  ctx.strokeStyle = "#1e1b18";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.ellipse(10, 0, 28, 15, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = "#fff8eb";
  ctx.beginPath();
  ctx.ellipse(18, -5, 8, 4, -0.3, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function drawRubberLimb(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  cx: number,
  cy: number,
  x2: number,
  y2: number,
  width = 14
): void {
  ctx.save();
  ctx.strokeStyle = "#1e1b18";
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.quadraticCurveTo(cx, cy, x2, y2);
  ctx.stroke();
  ctx.restore();
}

function drawRetroKitchen(ctx: CanvasRenderingContext2D, propSway: number): void {
  ctx.fillStyle = "#efe4ce";
  ctx.fillRect(0, 0, W, 1260);

  ctx.strokeStyle = "#cbb998";
  ctx.lineWidth = 4;
  for (let x = 90; x < W; x += 180) {
    ctx.beginPath();
    ctx.moveTo(x, 820);
    ctx.lineTo(x, 1260);
    ctx.stroke();
  }
  ctx.fillStyle = "#d9c8a9";
  ctx.fillRect(0, 810, W, 24);
  ctx.strokeStyle = "#1e1b18";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(0, 810);
  ctx.lineTo(W, 810);
  ctx.moveTo(0, 834);
  ctx.lineTo(W, 834);
  ctx.stroke();

  ctx.save();
  ctx.fillStyle = "#fff8eb";
  ctx.strokeStyle = "#1e1b18";
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.roundRect(80, 140, 260, 310, [130, 130, 10, 10]);
  ctx.fill();
  ctx.stroke();
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(210, 140);
  ctx.lineTo(210, 450);
  ctx.moveTo(80, 300);
  ctx.lineTo(340, 300);
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.fillStyle = "#ca8a04";
  ctx.strokeStyle = "#1e1b18";
  ctx.lineWidth = 7;
  ctx.fillRect(420, 480, 560, 28);
  ctx.strokeRect(420, 480, 560, 28);

  const plateXs = [510, 680];
  for (let i = 0; i < plateXs.length; i++) {
    ctx.save();
    ctx.translate(plateXs[i], 480);
    ctx.rotate(propSway * 0.18 * (i === 0 ? 1 : -1));
    ctx.fillStyle = "#fff8eb";
    ctx.strokeStyle = "#1e1b18";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(0, -68, 66, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = "#d9483b";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, -68, 44, 0, TAU);
    ctx.stroke();
    ctx.restore();
  }

  const spoonXs = [830, 905];
  for (let i = 0; i < spoonXs.length; i++) {
    ctx.save();
    ctx.translate(spoonXs[i], 480);
    ctx.rotate(propSway * 0.24 * (i === 0 ? -1 : 1));
    ctx.fillStyle = "#fff8eb";
    ctx.strokeStyle = "#1e1b18";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.roundRect(-7, -110, 14, 110, 7);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, -125, 22, 30, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();

  const floorY = 1260;
  const rows = 8;
  const cols = 10;
  const rowH = (H - floorY) / rows;
  for (let r = 0; r < rows; r++) {
    const y0 = floorY + r * rowH;
    for (let c = 0; c < cols; c++) {
      const isDark = (r + c) % 2 === 0;
      ctx.fillStyle = isDark ? "#1e1b18" : "#e2d3b5";
      ctx.fillRect(c * (W / cols), y0, W / cols + 1, rowH + 1);
    }
  }
  ctx.strokeStyle = "#1e1b18";
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(0, floorY);
  ctx.lineTo(W, floorY);
  ctx.stroke();
}

function drawRetroOven(ctx: CanvasRenderingContext2D, t: number): void {
  let wobble = 0;
  if (t >= 2.3 && t < 3.05) {
    wobble = Math.sin((t - 2.3) * 28) * 0.08 * (1 - (t - 2.3) / 0.75);
  }
  let doorOpen = 0;
  if (t >= 2.85 && t < 3.25) {
    doorOpen = easeOutCubic((t - 2.85) / 0.4);
  } else if (t >= 3.25 && t < 4.4) {
    doorOpen = 1;
  } else if (t >= 4.4 && t < 5.0) {
    doorOpen = 1 - easeInOutCubic((t - 4.4) / 0.6);
  }

  ctx.save();
  ctx.translate(840, 1270);
  ctx.scale(1 + wobble * 1.4, 1 - wobble * 1.2);
  ctx.rotate(wobble * 0.6);

  ctx.fillStyle = "rgba(30, 27, 24, 0.25)";
  ctx.beginPath();
  ctx.ellipse(0, 10, 175, 26, 0, 0, TAU);
  ctx.fill();

  ctx.fillStyle = "#fff8eb";
  ctx.strokeStyle = "#1e1b18";
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.roundRect(-165, -420, 330, 420, 22);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#ca8a04";
  ctx.fillRect(-165, -420, 330, 74);
  ctx.strokeRect(-165, -420, 330, 74);
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = "#1e1b18";
    ctx.beginPath();
    ctx.arc(-90 + i * 90, -383, 16, 0, TAU);
    ctx.fill();
  }

  ctx.fillStyle = "#1e1b18";
  ctx.beginPath();
  ctx.roundRect(-125, -310, 250, 240, 14);
  ctx.fill();

  if (doorOpen > 0.05) {
    ctx.fillStyle = `rgba(217, 72, 59, ${0.45 * doorOpen})`;
    ctx.fillRect(-115, -300, 230, 220);
  }

  ctx.save();
  ctx.translate(0, -70);
  ctx.scale(1, 1 - doorOpen * 0.72);
  ctx.fillStyle = "#e2d3b5";
  ctx.strokeStyle = "#1e1b18";
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.roundRect(-125, -240, 250, 240, 14);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#1e1b18";
  ctx.fillRect(-85, -190, 170, 110);
  ctx.fillStyle = "#d9483b";
  ctx.fillRect(-90, -225, 180, 18);
  ctx.strokeRect(-90, -225, 180, 18);
  ctx.restore();

  ctx.restore();
}

function drawTeapot(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  squashX: number,
  squashY: number,
  lean: number,
  armL: number,
  armR: number,
  tapFoot: number,
  bowAmt: number
): void {
  ctx.save();
  ctx.translate(x, y);

  ctx.fillStyle = "rgba(30, 27, 24, 0.25)";
  ctx.beginPath();
  ctx.ellipse(0, 118, 105 * squashX, 22, 0, 0, TAU);
  ctx.fill();

  const lLift = Math.max(0, tapFoot) * 28;
  const rLift = Math.max(0, -tapFoot) * 28;
  drawRubberLimb(ctx, -36, 30, -55, 75, -48, 108 - lLift, 15);
  drawRubberLimb(ctx, 36, 30, 55, 75, 48, 108 - rLift, 15);
  drawRubberShoe(ctx, -48, 110 - lLift, -tapFoot * 0.25, -1);
  drawRubberShoe(ctx, 48, 110 - rLift, tapFoot * 0.25, 1);

  ctx.save();
  ctx.translate(0, bowAmt * 24);
  ctx.rotate(lean + bowAmt * 0.35);
  ctx.scale(squashX, squashY);

  ctx.fillStyle = "#ca8a04";
  ctx.strokeStyle = "#1e1b18";
  ctx.lineWidth = 8;
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(85, -10);
  ctx.quadraticCurveTo(145, -25, 150, -85);
  ctx.lineTo(126, -85);
  ctx.quadraticCurveTo(118, -45, 78, -45);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(-96, -24, 46, Math.PI * 0.5, Math.PI * 1.5);
  ctx.lineWidth = 18;
  ctx.strokeStyle = "#1e1b18";
  ctx.stroke();
  ctx.lineWidth = 8;
  ctx.strokeStyle = "#ca8a04";
  ctx.stroke();

  ctx.fillStyle = "#ca8a04";
  ctx.strokeStyle = "#1e1b18";
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.ellipse(0, -24, 96, 82, 0, 0, TAU);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#fff8eb";
  ctx.beginPath();
  ctx.ellipse(-42, -52, 24, 14, -0.5, 0, TAU);
  ctx.fill();

  ctx.fillStyle = "#d9483b";
  ctx.beginPath();
  ctx.ellipse(0, -102, 54, 18, 0, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, -124, 16, 0, TAU);
  ctx.fill();
  ctx.stroke();

  drawRubberLimb(ctx, -86, -26, -135, -10 + armL * 40, -145, armL * 55, 14);
  drawWhiteGlove(ctx, -145, armL * 55, armL * 0.5, 1);

  drawRubberLimb(ctx, 86, -26, 135, -10 + armR * 40, 145, armR * 55, 14);
  drawWhiteGlove(ctx, 145, armR * 55, armR * 0.5, 1);

  ctx.restore();
  ctx.restore();
}

function drawRedPie(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  squashX: number,
  squashY: number,
  lean: number,
  armL: number,
  armR: number,
  tapFoot: number,
  bowAmt: number,
  steamPhase: number
): void {
  ctx.save();
  ctx.translate(x, y);

  ctx.fillStyle = "rgba(30, 27, 24, 0.25)";
  ctx.beginPath();
  ctx.ellipse(0, 112, 95 * squashX, 20, 0, 0, TAU);
  ctx.fill();

  const lLift = Math.max(0, tapFoot) * 24;
  const rLift = Math.max(0, -tapFoot) * 24;
  drawRubberLimb(ctx, -34, 24, -48, 68, -42, 102 - lLift, 14);
  drawRubberLimb(ctx, 34, 24, 48, 68, 42, 102 - rLift, 14);
  drawRubberShoe(ctx, -42, 104 - lLift, -tapFoot * 0.25, -1);
  drawRubberShoe(ctx, 42, 104 - rLift, tapFoot * 0.25, 1);

  ctx.save();
  ctx.translate(0, bowAmt * 22);
  ctx.rotate(lean - bowAmt * 0.35);
  ctx.scale(squashX, squashY);

  ctx.fillStyle = "#fff8eb";
  ctx.strokeStyle = "#1e1b18";
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(-90, -16);
  ctx.lineTo(90, -16);
  ctx.lineTo(68, 32);
  ctx.lineTo(-68, 32);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#d9483b";
  ctx.beginPath();
  ctx.ellipse(0, -24, 88, 48, 0, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#ca8a04";
  for (let cx = -76; cx <= 76; cx += 25) {
    ctx.beginPath();
    ctx.arc(cx, -18, 14, 0, TAU);
    ctx.fill();
    ctx.stroke();
  }

  const sOff = Math.sin(steamPhase) * 6;
  ctx.fillStyle = "#fff8eb";
  ctx.beginPath();
  ctx.arc(-18, -88 + sOff, 22, 0, TAU);
  ctx.arc(16, -92 - sOff, 24, 0, TAU);
  ctx.arc(0, -108 + sOff * 0.5, 26, 0, TAU);
  ctx.fill();
  ctx.stroke();

  drawRubberLimb(ctx, -78, -4, -125, 10 + armL * 35, -135, armL * 50, 14);
  drawWhiteGlove(ctx, -135, armL * 50, armL * 0.4, 0.95);

  drawRubberLimb(ctx, 78, -4, 125, 10 + armR * 35, 135, armR * 50, 14);
  drawWhiteGlove(ctx, 135, armR * 50, armR * 0.4, 0.95);

  ctx.restore();
  ctx.restore();
}

function drawMusicNotes(ctx: CanvasRenderingContext2D, t: number): void {
  if (t > 6.6) return;
  const notes = [
    { x0: 210, y0: 960, phase: 0.0, col: "#1e1b18" },
    { x0: 360, y0: 880, phase: 1.3, col: "#d9483b" },
    { x0: 540, y0: 920, phase: 2.5, col: "#1e1b18" },
    { x0: 690, y0: 860, phase: 3.7, col: "#ca8a04" },
  ];
  for (let i = 0; i < notes.length; i++) {
    const n = notes[i];
    const bob = Math.sin(t * 7 + n.phase) * 28;
    const rot = Math.sin(t * 4 + n.phase) * 0.25;
    ctx.save();
    ctx.translate(n.x0, n.y0 + bob);
    ctx.rotate(rot);
    ctx.fillStyle = n.col;
    ctx.strokeStyle = n.col;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.ellipse(-10, 18, 16, 12, -0.35, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(4, 16);
    ctx.lineTo(4, -34);
    ctx.quadraticCurveTo(26, -24, 24, -4);
    ctx.stroke();
    ctx.restore();
  }
}

function drawVintageFilmOverlay(
  ctx: CanvasRenderingContext2D,
  frameIdx: number,
  t: number,
  grainPattern: CanvasPattern | string
): void {
  ctx.save();
  ctx.translate((hashInt(frameIdx * 17) * 200) | 0, (hashInt(frameIdx * 31) * 200) | 0);
  ctx.fillStyle = grainPattern;
  ctx.fillRect(-256, -256, W + 512, H + 512);
  ctx.restore();

  ctx.save();
  ctx.strokeStyle = "rgba(30, 27, 24, 0.22)";
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    if (hashInt(frameIdx * 13 + i) > 0.45) {
      const sx = hashInt(frameIdx * 71 + i * 19) * W;
      ctx.beginPath();
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx + (hashInt(frameIdx + i) - 0.5) * 6, H);
      ctx.stroke();
    }
  }
  ctx.restore();

  const flicker =
    0.035 * Math.sin(frameIdx * 2.7) + 0.02 * (hashInt(frameIdx * 97) - 0.5);
  if (flicker > 0) {
    ctx.fillStyle = `rgba(255, 248, 235, ${flicker})`;
    ctx.fillRect(0, 0, W, H);
  } else {
    ctx.fillStyle = `rgba(30, 27, 24, ${-flicker})`;
    ctx.fillRect(0, 0, W, H);
  }

  const vig = ctx.createRadialGradient(W * 0.5, H * 0.5, 420, W * 0.5, H * 0.5, 1180);
  vig.addColorStop(0, "rgba(30, 27, 24, 0)");
  vig.addColorStop(0.75, "rgba(30, 27, 24, 0.18)");
  vig.addColorStop(1, "rgba(20, 18, 16, 0.72)");
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);

  let irisRadius = 1400;
  if (t >= 6.9 && t < 7.45) {
    irisRadius = lerp(1400, 75, easeInOutCubic((t - 6.9) / 0.55));
  } else if (t >= 7.45) {
    irisRadius = lerp(75, 1400, easeOutCubic((t - 7.45) / 0.55));
  }
  if (irisRadius < 1380) {
    ctx.save();
    ctx.fillStyle = "#141210";
    ctx.beginPath();
    ctx.rect(0, 0, W, H);
    ctx.arc(W * 0.5, H * 0.58, irisRadius, 0, TAU, true);
    ctx.fill();
    ctx.restore();
  }
}

export function renderRubberhoseShowcase(
  targetCtx: CanvasRenderingContext2D,
  w: number,
  h: number,
  elapsedSec: number
): void {
  const safeT = Number.isFinite(elapsedSec) ? elapsedSec : 0;
  const wrappedT = ((safeT % END) + END) % END;
  const frameIdx = Math.floor(wrappedT * FPS) % (END * FPS);
  const qt = frameIdx / FPS;

  targetCtx.save();
  targetCtx.clearRect(0, 0, w, h);

  const scale = Math.max(w / W, h / H);
  const dx = (w - W * scale) * 0.5;
  const dy = (h - H * scale) * 0.5;
  targetCtx.translate(dx, dy);
  targetCtx.scale(scale, scale);

  const grainPattern = getGrainPattern(targetCtx);

  let propSway = 0;
  if (qt >= 3.6 && qt < 6.3) {
    propSway = Math.sin((qt - 3.6) * 7.5);
  }

  drawRetroKitchen(targetCtx, propSway);
  drawRetroOven(targetCtx, qt);
  drawMusicNotes(targetCtx, qt);

  const beat = Math.sin(qt * Math.PI * 4);
  const sqY = 1 + beat * 0.08;
  const sqX = 1 - beat * 0.06;

  let tx = 360;
  let ty = 1390;
  const tLean = beat * 0.08;
  let tArmL = Math.sin(qt * 8) * 0.4;
  let tArmR = Math.cos(qt * 8) * 0.4;
  let tBow = 0;

  let showPie = false;
  let px = 670;
  let py = 1405;
  let pSqX = sqX;
  let pSqY = sqY;
  const pLean = -beat * 0.08;
  let pArmL = -0.3;
  let pArmR = 0.3;
  let pBow = 0;

  if (qt >= 2.95 && qt < 3.6) {
    showPie = true;
    const u = (qt - 2.95) / 0.65;
    px = lerp(840, 670, easeOutCubic(u));
    py = lerp(1120, 1405, u) - Math.sin(u * Math.PI) * 190;
    pSqX = 1 - Math.sin(u * Math.PI) * 0.16;
    pSqY = 1 + Math.sin(u * Math.PI) * 0.18;
  } else if (qt >= 3.6 && qt < 6.2) {
    showPie = true;
    const spin = Math.sin((qt - 3.6) * 4.5);
    tx = 420 + spin * 55;
    px = 660 - spin * 55;
    ty = 1390 - Math.abs(Math.sin((qt - 3.6) * 7)) * 45;
    py = 1405 - Math.abs(Math.cos((qt - 3.6) * 7)) * 45;
    tArmR = -0.15;
    pArmL = -0.15;
    tArmL = -0.8 + Math.sin(qt * 10) * 0.3;
    pArmR = -0.8 + Math.cos(qt * 10) * 0.3;
  } else if (qt >= 6.2) {
    showPie = qt < 7.45;
    const bowU = qt < 6.9 ? Math.sin(clamp((qt - 6.2) / 0.7, 0, 1) * Math.PI) : 0;
    tBow = bowU;
    pBow = bowU;
    tx = lerp(420, 360, clamp((qt - 6.2) / 0.8, 0, 1));
    px = 670;
  }

  drawTeapot(targetCtx, tx, ty, sqX, sqY, tLean, tArmL, tArmR, beat, tBow);
  if (showPie) {
    drawRedPie(targetCtx, px, py, pSqX, pSqY, pLean, pArmL, pArmR, -beat, pBow, qt * 6);
  }

  drawVintageFilmOverlay(targetCtx, frameIdx, qt, grainPattern);

  targetCtx.restore();
}

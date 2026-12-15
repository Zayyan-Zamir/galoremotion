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

interface Droplet {
  spawn: number;
  dur: number;
  x0: number;
  y0: number;
  vx: number;
  vy: number;
  g: number;
  scale: number;
  rot0: number;
}

let cachedPaperCanvas: HTMLCanvasElement | null = null;
let cachedDroplets: Droplet[] | null = null;

function getPaperPattern(ctx: CanvasRenderingContext2D): CanvasPattern | string {
  if (typeof document === "undefined") return "#efe5cf";
  if (!cachedPaperCanvas) {
    const oc = document.createElement("canvas");
    oc.width = 256;
    oc.height = 256;
    const g = oc.getContext("2d");
    if (!g) return "#efe5cf";
    const rng = mulberry32(183108);

    g.fillStyle = "#efe5cf";
    g.fillRect(0, 0, 256, 256);

    for (let y = 0; y < 256; y += 3) {
      g.fillStyle = rng() > 0.5 ? "rgba(29, 36, 50, 0.024)" : "rgba(250, 243, 227, 0.16)";
      g.fillRect(0, y, 256, 1.5);
    }
    for (let i = 0; i < 480; i++) {
      const x = rng() * 256;
      const y = rng() * 256;
      const len = 4 + rng() * 14;
      const ang = (rng() - 0.5) * 0.4;
      g.strokeStyle = rng() > 0.45 ? "rgba(130, 110, 82, 0.08)" : "rgba(250, 243, 227, 0.22)";
      g.lineWidth = 0.9;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
      g.stroke();
    }
    cachedPaperCanvas = oc;
  }
  return ctx.createPattern(cachedPaperCanvas, "repeat") || "#efe5cf";
}

function getDroplets(): Droplet[] {
  if (cachedDroplets) return cachedDroplets;
  const rng = mulberry32(183109);
  const arr: Droplet[] = [];
  for (let i = 0; i < 24; i++) {
    arr.push({
      spawn: 3.55 + (i / 24) * 1.15,
      dur: 2.1 + rng() * 0.65,
      x0: 190 + rng() * 250,
      y0: 820 + rng() * 210,
      vx: 110 + rng() * 240,
      vy: -190 - rng() * 180,
      g: 230,
      scale: 0.7 + rng() * 0.65,
      rot0: (rng() - 0.5) * 0.8,
    });
  }
  cachedDroplets = arr;
  return cachedDroplets;
}

function drawUkiyoeCloud(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  sc: number
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(sc, sc);
  ctx.fillStyle = "#faf3e3";
  ctx.strokeStyle = "#1d2432";
  ctx.lineWidth = 4.5;
  ctx.lineJoin = "round";

  ctx.beginPath();
  ctx.moveTo(-150, 20);
  ctx.bezierCurveTo(-175, -18, -110, -45, -75, -24);
  ctx.bezierCurveTo(-55, -72, 25, -74, 52, -28);
  ctx.bezierCurveTo(95, -52, 165, -26, 152, 18);
  ctx.bezierCurveTo(160, 44, 110, 48, 72, 36);
  ctx.bezierCurveTo(28, 52, -45, 50, -82, 36);
  ctx.bezierCurveTo(-125, 48, -165, 38, -150, 20);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.arc(-40, 2, 20, Math.PI * 0.2, Math.PI * 1.55);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(46, 0, 17, Math.PI * 1.3, Math.PI * 0.3);
  ctx.stroke();

  ctx.restore();
}

function drawSkyAndSun(
  ctx: CanvasRenderingContext2D,
  t: number,
  pad: number,
  paperPattern: CanvasPattern | string
): void {
  const innerW = W - pad * 2;
  const skyH = 1120;

  const skyGrad = ctx.createLinearGradient(0, pad, 0, pad + skyH);
  skyGrad.addColorStop(0.0, "#1e3a5f");
  skyGrad.addColorStop(0.42, "#3b5d85");
  skyGrad.addColorStop(0.76, "#c7c9bc");
  skyGrad.addColorStop(1.0, "#faf3e3");
  ctx.fillStyle = skyGrad;
  ctx.fillRect(pad, pad, innerW, skyH);

  ctx.save();
  ctx.globalAlpha = 0.22;
  ctx.fillStyle = paperPattern;
  ctx.fillRect(pad, pad, innerW, skyH);
  ctx.restore();

  const sunX = 760;
  const sunY = 435 + Math.sin((t / END) * TAU) * 8;
  const sunR = 136;

  const halo = ctx.createRadialGradient(sunX, sunY, sunR * 0.85, sunX, sunY, sunR * 1.55);
  halo.addColorStop(0, "rgba(250, 243, 227, 0.34)");
  halo.addColorStop(1, "rgba(250, 243, 227, 0)");
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunR * 1.55, 0, TAU);
  ctx.fill();

  ctx.fillStyle = "#c23b2b";
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunR, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = "#1d2432";
  ctx.lineWidth = 4;
  ctx.stroke();

  const cloudDrift = Math.sin((t / END) * TAU) * 26;
  drawUkiyoeCloud(ctx, 210 + cloudDrift, 300, 1.05);
  drawUkiyoeCloud(ctx, 790 - cloudDrift * 0.8, 635, 0.88);
}

function drawSnowMountain(ctx: CanvasRenderingContext2D, pad: number): void {
  const baseY = 1135;
  const peakX = 760;
  const peakY = 760;

  ctx.save();
  ctx.fillStyle = "#294366";
  ctx.strokeStyle = "#1d2432";
  ctx.lineWidth = 5.5;
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(310, baseY);
  ctx.quadraticCurveTo(590, 1020, peakX - 38, peakY + 12);
  ctx.lineTo(peakX + 38, peakY + 12);
  ctx.quadraticCurveTo(920, 1010, W - pad, baseY);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#faf3e3";
  ctx.beginPath();
  ctx.moveTo(peakX - 38, peakY + 12);
  ctx.lineTo(peakX + 38, peakY + 12);
  ctx.quadraticCurveTo(peakX + 95, peakY + 75, peakX + 148, peakY + 130);
  ctx.lineTo(peakX + 102, peakY + 108);
  ctx.lineTo(peakX + 76, peakY + 146);
  ctx.lineTo(peakX + 26, peakY + 112);
  ctx.lineTo(peakX - 8, peakY + 150);
  ctx.lineTo(peakX - 52, peakY + 110);
  ctx.lineTo(peakX - 96, peakY + 138);
  ctx.lineTo(peakX - 134, peakY + 106);
  ctx.quadraticCurveTo(peakX - 82, peakY + 62, peakX - 38, peakY + 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawInkCranes(ctx: CanvasRenderingContext2D, t: number): void {
  if (t < 3.65 || t > 6.6) return;
  const cranes = [
    { delay: 0.0, y0: 475, sc: 1.0, speed: 1.0 },
    { delay: 0.28, y0: 540, sc: 0.84, speed: 0.94 },
    { delay: 0.52, y0: 425, sc: 0.72, speed: 1.06 },
  ];

  for (let i = 0; i < cranes.length; i++) {
    const c = cranes[i];
    const u = clamp((t - 3.7 - c.delay) / 2.25, 0, 1);
    if (u <= 0 || u >= 1) continue;

    const x = lerp(1040, 80, u * c.speed);
    const y = c.y0 - Math.sin(u * Math.PI) * 55 + Math.sin(u * 14 + i) * 8;
    const flap = Math.sin(u * 20 + i * 1.7);

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(c.sc, c.sc);
    ctx.strokeStyle = "#1d2432";
    ctx.fillStyle = "#faf3e3";
    ctx.lineWidth = 4;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";

    ctx.beginPath();
    ctx.moveTo(28, 4);
    ctx.quadraticCurveTo(0, -10, -32, 0);
    ctx.lineTo(-48, -6);
    ctx.stroke();

    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(24, 4);
    ctx.lineTo(54, 12);
    ctx.stroke();

    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(-4, -2);
    ctx.quadraticCurveTo(6, -34 * flap - 14, 24, -40 * flap - 18);
    ctx.quadraticCurveTo(10, -12 * flap, -4, -2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#c23b2b";
    ctx.beginPath();
    ctx.arc(-38, -3, 3.5, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
}

function getSeaY(x: number, t: number, swellAmp: number): number {
  const phase = (t / END) * TAU;
  return (
    1235 +
    Math.sin(x * 0.0085 - phase * 2) * (24 + swellAmp * 16) +
    Math.cos(x * 0.014 + phase) * 12
  );
}

function drawBackWaves(
  ctx: CanvasRenderingContext2D,
  t: number,
  pad: number,
  swellAmp: number
): void {
  const phase = (t / END) * TAU;

  ctx.save();
  ctx.fillStyle = "#294c7a";
  ctx.strokeStyle = "#1d2432";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(pad, H - pad);
  ctx.lineTo(pad, 1130);
  for (let x = pad; x <= W - pad; x += 24) {
    const y = 1135 + Math.sin(x * 0.011 + phase) * 14;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(W - pad, H - pad);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#1e3a5f";
  ctx.beginPath();
  ctx.moveTo(pad, H - pad);
  for (let x = pad; x <= W - pad; x += 20) {
    ctx.lineTo(x, getSeaY(x, t, swellAmp));
  }
  ctx.lineTo(W - pad, H - pad);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = "#faf3e3";
  ctx.lineWidth = 2.6;
  ctx.globalAlpha = 0.45;
  for (let k = 0; k < 4; k++) {
    ctx.beginPath();
    for (let x = pad + 10; x <= W - pad - 10; x += 28) {
      const y = getSeaY(x, t, swellAmp) + 42 + k * 34;
      if (x === pad + 10) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.restore();
}

function drawWoodenBoat(
  ctx: CanvasRenderingContext2D,
  t: number,
  swellAmp: number
): void {
  const phase = (t / END) * TAU;
  const bx = 565 + Math.sin(phase) * 38 - swellAmp * 55;
  const byLeft = getSeaY(bx - 90, t, swellAmp);
  const byRight = getSeaY(bx + 90, t, swellAmp);
  const by = (byLeft + byRight) * 0.5 - swellAmp * 92;
  const tilt = Math.atan2(byRight - byLeft, 180) - swellAmp * 0.22;

  ctx.save();
  ctx.translate(bx, by);
  ctx.rotate(tilt);

  ctx.fillStyle = "#c28b4e";
  ctx.strokeStyle = "#1d2432";
  ctx.lineWidth = 5;
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(-135, -18);
  ctx.quadraticCurveTo(-90, 34, 0, 34);
  ctx.quadraticCurveTo(95, 34, 145, -24);
  ctx.lineTo(118, -6);
  ctx.lineTo(-108, -4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#8b5a2b";
  ctx.beginPath();
  ctx.moveTo(-105, 8);
  ctx.quadraticCurveTo(0, 28, 112, 6);
  ctx.quadraticCurveTo(90, 32, 0, 32);
  ctx.quadraticCurveTo(-85, 32, -105, 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  const rowOsc = Math.sin(phase * 3);
  ctx.save();
  ctx.translate(-12, -10);
  ctx.rotate(rowOsc * 0.08);

  ctx.fillStyle = "#1e3a5f";
  ctx.beginPath();
  ctx.moveTo(-18, 4);
  ctx.lineTo(-14, -36);
  ctx.lineTo(16, -34);
  ctx.lineTo(20, 4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#efe5cf";
  ctx.beginPath();
  ctx.arc(2, -46, 11, 0, TAU);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#d4a359";
  ctx.beginPath();
  ctx.moveTo(-26, -48);
  ctx.lineTo(3, -68);
  ctx.lineTo(30, -48);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = "#1d2432";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(8, -22);
  ctx.lineTo(52 + rowOsc * 12, 36);
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

function drawGreatLeftWave(
  ctx: CanvasRenderingContext2D,
  t: number,
  pad: number,
  swellAmp: number
): void {
  const phase = (t / END) * TAU;
  const waveRise = 40 + swellAmp * 355;
  const baseSea = 1365;
  const crestY = baseSea - waveRise;

  ctx.save();
  ctx.fillStyle = "#1e3a5f";
  ctx.strokeStyle = "#1d2432";
  ctx.lineWidth = 6;
  ctx.lineJoin = "round";

  ctx.beginPath();
  ctx.moveTo(pad, H - pad);
  ctx.lineTo(pad, crestY + 120);
  ctx.bezierCurveTo(
    pad + 60,
    crestY - 120,
    260 + swellAmp * 110,
    crestY - 140,
    360 + swellAmp * 150,
    crestY - 20
  );
  ctx.bezierCurveTo(
    275 + swellAmp * 110,
    crestY + 35,
    270 + swellAmp * 70,
    crestY + 165,
    460,
    baseSea + 20
  );
  ctx.bezierCurveTo(
    640,
    baseSea - 25 + Math.sin(phase * 2) * 18,
    860,
    baseSea + 40,
    W - pad,
    baseSea - 10
  );
  ctx.lineTo(W - pad, H - pad);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = "#476e9c";
  ctx.lineWidth = 4;
  for (let i = 0; i < 4; i++) {
    const off = i * 32;
    ctx.beginPath();
    ctx.moveTo(pad + 24, crestY + 150 + off);
    ctx.quadraticCurveTo(
      210 + swellAmp * 60,
      crestY + 25 + off,
      320 + swellAmp * 115,
      crestY + 15 + off * 0.4
    );
    ctx.stroke();
  }

  const crestX = 355 + swellAmp * 145;
  ctx.fillStyle = "#faf3e3";
  ctx.strokeStyle = "#1d2432";
  ctx.lineWidth = 4.5;

  const fingers = [
    { dx: -95, dy: -62, r: 26, ang: -0.4 },
    { dx: -48, dy: -46, r: 28, ang: -0.1 },
    { dx: -2, dy: -22, r: 30, ang: 0.25 },
    { dx: 34, dy: 12, r: 24, ang: 0.55 },
    { dx: 18, dy: 48, r: 20, ang: 0.85 },
  ];
  for (let i = 0; i < fingers.length; i++) {
    const f = fingers[i];
    ctx.save();
    ctx.translate(crestX + f.dx, crestY + f.dy);
    ctx.rotate(f.ang);
    ctx.beginPath();
    ctx.moveTo(-f.r, 0);
    ctx.quadraticCurveTo(0, -f.r * 1.15, f.r * 1.15, -f.r * 0.15);
    ctx.quadraticCurveTo(f.r * 0.45, f.r * 0.65, -f.r, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  ctx.fillStyle = "#162c49";
  ctx.strokeStyle = "#1d2432";
  ctx.lineWidth = 5.5;
  ctx.beginPath();
  ctx.moveTo(pad, H - pad);
  for (let x = pad; x <= W - pad; x += 24) {
    const y = 1585 + Math.sin(x * 0.009 + phase * 2) * (26 + swellAmp * 18);
    ctx.lineTo(x, y);
  }
  ctx.lineTo(W - pad, H - pad);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#faf3e3";
  ctx.lineWidth = 3.5;
  for (let x = pad + 40; x < W - pad - 40; x += 95) {
    const y = 1585 + Math.sin(x * 0.009 + phase * 2) * (26 + swellAmp * 18);
    ctx.beginPath();
    ctx.arc(x, y + 4, 16, Math.PI, 0);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function drawPetalDroplets(ctx: CanvasRenderingContext2D, t: number): void {
  const droplets = getDroplets();
  for (let i = 0; i < droplets.length; i++) {
    const d = droplets[i];
    const age = t - d.spawn;
    if (age <= 0 || age >= d.dur) continue;
    const u = age / d.dur;
    const x = d.x0 + d.vx * age;
    const y = d.y0 + d.vy * age + 0.5 * d.g * age * age;
    const alpha = u < 0.12 ? u / 0.12 : u > 0.78 ? (1 - u) / 0.22 : 1;

    ctx.save();
    ctx.globalAlpha = clamp(alpha, 0, 1);
    ctx.translate(x, y);
    ctx.rotate(d.rot0 + age * 0.9);
    ctx.scale(d.scale, d.scale);

    ctx.fillStyle = "#faf3e3";
    ctx.strokeStyle = "#1d2432";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.quadraticCurveTo(11, 2, 0, 14);
    ctx.quadraticCurveTo(-11, 2, 0, -14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

function drawWoodblockFrameAndHanko(
  ctx: CanvasRenderingContext2D,
  pad: number,
  paperPattern: CanvasPattern | string
): void {
  ctx.fillStyle = paperPattern;
  ctx.fillRect(0, 0, W, pad);
  ctx.fillRect(0, H - pad, W, pad);
  ctx.fillRect(0, 0, pad, H);
  ctx.fillRect(W - pad, 0, pad, H);

  ctx.strokeStyle = "#1d2432";
  ctx.lineWidth = 10;
  ctx.strokeRect(pad, pad, W - pad * 2, H - pad * 2);

  ctx.lineWidth = 3;
  ctx.strokeRect(pad - 12, pad - 12, W - (pad - 12) * 2, H - (pad - 12) * 2);

  const cx = pad + 32;
  const cy = pad + 32;
  ctx.fillStyle = "#faf3e3";
  ctx.strokeStyle = "#1d2432";
  ctx.lineWidth = 4;
  ctx.fillRect(cx, cy, 62, 230);
  ctx.strokeRect(cx, cy, 62, 230);
  ctx.fillStyle = "#c23b2b";
  ctx.fillRect(cx + 8, cy + 8, 46, 36);

  ctx.strokeStyle = "#1d2432";
  ctx.lineWidth = 3.5;
  for (let k = 0; k < 4; k++) {
    const ky = cy + 72 + k * 38;
    ctx.beginPath();
    ctx.moveTo(cx + 16, ky);
    ctx.lineTo(cx + 46, ky);
    ctx.moveTo(cx + 31, ky - 10);
    ctx.lineTo(cx + 31, ky + 12);
    ctx.stroke();
  }

  const hx = W - pad - 118;
  const hy = H - pad - 118;
  const hs = 86;
  ctx.save();
  ctx.fillStyle = "#c23b2b";
  ctx.fillRect(hx, hy, hs, hs);
  ctx.strokeStyle = "#faf3e3";
  ctx.lineWidth = 4;
  ctx.strokeRect(hx + 7, hy + 7, hs - 14, hs - 14);

  ctx.lineWidth = 4.2;
  ctx.beginPath();
  ctx.moveTo(hx + 22, hy + 26);
  ctx.lineTo(hx + 64, hy + 26);
  ctx.moveTo(hx + 43, hy + 18);
  ctx.lineTo(hx + 43, hy + 68);
  ctx.moveTo(hx + 22, hy + 46);
  ctx.lineTo(hx + 64, hy + 46);
  ctx.moveTo(hx + 26, hy + 62);
  ctx.lineTo(hx + 60, hy + 62);
  ctx.stroke();
  ctx.restore();
}

export function renderUkiyoeShowcase(
  targetCtx: CanvasRenderingContext2D,
  w: number,
  h: number,
  elapsedSec: number
): void {
  const safeT = Number.isFinite(elapsedSec) ? elapsedSec : 0;
  const wrappedT = ((safeT % END) + END) % END;
  const pad = 44;

  let swellAmp = 0.12;
  if (wrappedT >= 2.6 && wrappedT < 3.8) {
    swellAmp = lerp(0.12, 1.0, easeInOutSine((wrappedT - 2.6) / 1.2));
  } else if (wrappedT >= 3.8 && wrappedT < 6.4) {
    swellAmp = lerp(1.0, 0.85, (wrappedT - 3.8) / 2.6);
  } else if (wrappedT >= 6.4) {
    swellAmp = lerp(0.85, 0.12, easeInOutSine((wrappedT - 6.4) / 1.6));
  }

  targetCtx.save();
  targetCtx.clearRect(0, 0, w, h);

  const scale = Math.max(w / W, h / H);
  const dx = (w - W * scale) * 0.5;
  const dy = (h - H * scale) * 0.5;
  targetCtx.translate(dx, dy);
  targetCtx.scale(scale, scale);

  const paperPattern = getPaperPattern(targetCtx);

  drawSkyAndSun(targetCtx, wrappedT, pad, paperPattern);
  drawSnowMountain(targetCtx, pad);
  drawInkCranes(targetCtx, wrappedT);
  drawBackWaves(targetCtx, wrappedT, pad, swellAmp);
  drawWoodenBoat(targetCtx, wrappedT, swellAmp);
  drawGreatLeftWave(targetCtx, wrappedT, pad, swellAmp);
  drawPetalDroplets(targetCtx, wrappedT);
  drawWoodblockFrameAndHanko(targetCtx, pad, paperPattern);

  targetCtx.restore();
}

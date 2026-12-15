const W = 1080;
const H = 1920;
const END = 8;
const HORIZON_Y = 1030;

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

function smoothstep(t: number): number {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
}

function easeOutBack(t: number): number {
  const x = clamp(t, 0, 1);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

function getTurbo(t: number): number {
  if (t < 2.6) return 0;
  if (t < 3.4) return 0.5 - 0.5 * Math.cos((Math.PI * (t - 2.6)) / 0.8);
  if (t < 6.3) return 1;
  if (t < 7.3) return 0.5 + 0.5 * Math.cos((Math.PI * (t - 6.3)) / 1.0);
  return 0;
}

function getGridPhase(t: number): number {
  let area = t;
  if (t > 2.6) {
    const a = Math.min(t, 3.4) - 2.6;
    area += 0.5 * a - (0.8 / (2 * Math.PI)) * Math.sin((Math.PI * a) / 0.8);
  }
  if (t > 3.4) {
    area += Math.min(t, 6.3) - 3.4;
  }
  if (t > 6.3) {
    const b = Math.min(t, 7.3) - 6.3;
    area += 0.5 * b + (1.0 / (2 * Math.PI)) * Math.sin((Math.PI * b) / 1.0);
  }
  return (24 / 11.8) * area;
}

interface RetroStar {
  x: number;
  y: number;
  r: number;
  twinkleFreq: number;
  phase: number;
  tint: string;
}

let cachedStars: RetroStar[] | null = null;
let cachedScanlinePattern: CanvasPattern | null = null;

function getStars(): RetroStar[] {
  if (cachedStars) return cachedStars;
  const rng = mulberry32(198408);
  const stars: RetroStar[] = [];
  for (let i = 0; i < 85; i++) {
    const x = rng() * W;
    const y = 30 + rng() * (HORIZON_Y - 110);
    stars.push({
      x,
      y,
      r: 1.4 + rng() * 2.6,
      twinkleFreq: 2 + Math.floor(rng() * 4),
      phase: rng() * Math.PI * 2,
      tint: i % 5 === 0 ? "#7dd3fc" : i % 7 === 0 ? "#f9a8d4" : "#ffffff",
    });
  }
  cachedStars = stars;
  return cachedStars;
}

function getScanlinePattern(
  ctx: CanvasRenderingContext2D
): CanvasPattern | null {
  if (typeof document === "undefined") return null;
  if (cachedScanlinePattern) return cachedScanlinePattern;

  const sc = document.createElement("canvas");
  sc.width = 4;
  sc.height = 4;
  const sg = sc.getContext("2d");
  if (!sg) return null;

  sg.fillStyle = "rgba(0, 0, 0, 0)";
  sg.fillRect(0, 0, 4, 2);
  sg.fillStyle = "rgba(8, 2, 16, 0.20)";
  sg.fillRect(0, 2, 4, 2);
  cachedScanlinePattern = ctx.createPattern(sc, "repeat");
  return cachedScanlinePattern;
}

function drawSkyAndStars(
  ctx: CanvasRenderingContext2D,
  t: number,
  turbo: number
) {
  const sky = ctx.createLinearGradient(0, 0, 0, HORIZON_Y + 40);
  sky.addColorStop(0, "#1f122b");
  sky.addColorStop(0.55, "#2e1a42");
  sky.addColorStop(0.86, "#541e4f");
  sky.addColorStop(1, "#9d2457");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, HORIZON_Y + 40);

  const stars = getStars();
  const loopPhase = (t / END) * Math.PI * 2;
  const cx = W * 0.5;
  const cy = HORIZON_Y - 120;

  for (let i = 0; i < stars.length; i++) {
    const s = stars[i];
    const tw = 0.45 + 0.55 * Math.sin(loopPhase * s.twinkleFreq + s.phase);

    if (turbo > 0.04) {
      const dx = s.x - cx;
      const dy = s.y - cy;
      const dist = Math.hypot(dx, dy) || 1;
      const streakLen = turbo * (22 + (dist / 650) * 82);
      const nx = dx / dist;
      const ny = dy / dist;

      ctx.save();
      ctx.strokeStyle = s.tint;
      ctx.globalAlpha = clamp(tw * (0.45 + turbo * 0.55), 0, 1);
      ctx.lineWidth = s.r * 1.15;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(s.x + nx * streakLen, s.y + ny * streakLen);
      ctx.stroke();
      ctx.restore();
    } else {
      ctx.save();
      ctx.fillStyle = s.tint;
      ctx.globalAlpha = tw;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}

function drawSynthwaveSun(
  ctx: CanvasRenderingContext2D,
  t: number,
  bassPulse: number,
  musicMix: number
) {
  const sx = W * 0.5;
  const sy = 815;
  const baseR = 268;
  const r = baseR + bassPulse * 14 * musicMix;

  ctx.save();

  const halo = ctx.createRadialGradient(sx, sy, r * 0.5, sx, sy, r * 2.15);
  halo.addColorStop(
    0,
    `rgba(255, 122, 47, ${0.42 + bassPulse * 0.2 * musicMix})`
  );
  halo.addColorStop(
    0.45,
    `rgba(244, 63, 94, ${0.26 + bassPulse * 0.14 * musicMix})`
  );
  halo.addColorStop(1, "rgba(46, 26, 66, 0)");
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(sx, sy, r * 2.15, 0, Math.PI * 2);
  ctx.fill();

  if (musicMix > 0.02) {
    for (let k = 0; k < 2; k++) {
      const ringPhase = (t * 1.25 + k * 0.5) % 1;
      const rr = r + ringPhase * 185;
      const alpha = (1 - smoothstep(ringPhase)) * 0.65 * musicMix;
      ctx.save();
      ctx.strokeStyle = k === 0 ? "#ff7a2f" : "#f43f5e";
      ctx.globalAlpha = alpha;
      ctx.lineWidth = lerp(7, 2, ringPhase);
      ctx.beginPath();
      ctx.arc(sx, sy, rr, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  ctx.save();
  ctx.beginPath();
  ctx.arc(sx, sy, r, 0, Math.PI * 2);
  ctx.clip();

  const sunGrad = ctx.createLinearGradient(sx, sy - r, sx, sy + r);
  sunGrad.addColorStop(0, "#ffd166");
  sunGrad.addColorStop(0.28, "#ff7a2f");
  sunGrad.addColorStop(0.72, "#f43f5e");
  sunGrad.addColorStop(1, "#9d174d");
  ctx.fillStyle = sunGrad;
  ctx.fillRect(sx - r, sy - r, r * 2, r * 2);

  const slices = [
    { y: 12, h: 6 },
    { y: 46, h: 10 },
    { y: 84, h: 14 },
    { y: 126, h: 18 },
    { y: 170, h: 22 },
    { y: 216, h: 26 },
  ];
  ctx.fillStyle = "#3b1847";
  for (let i = 0; i < slices.length; i++) {
    ctx.fillRect(sx - r - 10, sy + slices[i].y, r * 2 + 20, slices[i].h);
  }
  ctx.restore();

  ctx.restore();
}

function drawMountains(ctx: CanvasRenderingContext2D) {
  const drawRange = (
    pts: [number, number][],
    fillCol: string,
    strokeCol: string,
    glowBlur: number
  ) => {
    ctx.save();
    ctx.fillStyle = fillCol;
    ctx.beginPath();
    ctx.moveTo(pts[0][0], HORIZON_Y + 4);
    for (const [x, y] of pts) ctx.lineTo(x, y);
    ctx.lineTo(pts[pts.length - 1][0], HORIZON_Y + 4);
    ctx.closePath();
    ctx.fill();

    ctx.shadowColor = strokeCol;
    ctx.shadowBlur = glowBlur;
    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = 3.5;
    ctx.lineJoin = "miter";
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.strokeStyle = "rgba(244, 63, 94, 0.25)";
    ctx.lineWidth = 1.5;
    for (let i = 1; i < pts.length - 1; i += 2) {
      ctx.beginPath();
      ctx.moveTo(pts[i][0], pts[i][1]);
      ctx.lineTo(pts[i][0] + (pts[i][0] < W * 0.5 ? 42 : -42), HORIZON_Y);
      ctx.stroke();
    }
    ctx.restore();
  };

  drawRange(
    [
      [-10, 960],
      [70, 880],
      [165, 935],
      [275, 840],
      [385, 955],
      [470, HORIZON_Y],
    ],
    "#170a24",
    "#f43f5e",
    14
  );

  drawRange(
    [
      [615, HORIZON_Y],
      [715, 945],
      [820, 835],
      [925, 925],
      [1015, 870],
      [1090, 955],
    ],
    "#170a24",
    "#f43f5e",
    14
  );
}

function drawNeonGrid(
  ctx: CanvasRenderingContext2D,
  gridPhase: number,
  turbo: number
) {
  const ground = ctx.createLinearGradient(0, HORIZON_Y, 0, H);
  ground.addColorStop(0, "#240f36");
  ground.addColorStop(0.25, "#180a26");
  ground.addColorStop(1, "#0e0617");
  ctx.fillStyle = ground;
  ctx.fillRect(0, HORIZON_Y, W, H - HORIZON_Y);

  const vpX = W * 0.5;
  const vpY = HORIZON_Y;
  const gridH = H - HORIZON_Y;

  ctx.save();
  ctx.shadowColor = "#f43f5e";
  ctx.shadowBlur = 24;
  ctx.strokeStyle = "#ff7a2f";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(0, vpY);
  ctx.lineTo(W, vpY);
  ctx.stroke();
  ctx.restore();

  ctx.save();
  for (let i = -9; i <= 9; i++) {
    const isRoadEdge = Math.abs(i) === 2;
    const bottomX = vpX + i * 210;
    ctx.strokeStyle = isRoadEdge ? "#22d3ee" : "rgba(244, 63, 94, 0.58)";
    ctx.lineWidth = isRoadEdge ? 4.5 : 2.5;
    ctx.shadowColor = isRoadEdge ? "#22d3ee" : "#f43f5e";
    ctx.shadowBlur = isRoadEdge ? 14 : 6;
    ctx.beginPath();
    ctx.moveTo(vpX, vpY);
    ctx.lineTo(bottomX, H);
    ctx.stroke();
  }

  const frac = gridPhase - Math.floor(gridPhase);
  const numRows = 16;
  for (let i = 0; i < numRows; i++) {
    const u = (i + frac) / numRows;
    const y = vpY + Math.pow(u, 2.35) * gridH;
    const alpha = clamp(u * 1.4, 0.12, 0.92);

    ctx.strokeStyle =
      turbo > 0.2
        ? `rgba(244, 63, 94, ${alpha})`
        : `rgba(217, 70, 239, ${alpha * 0.85})`;
    ctx.lineWidth = lerp(1.5, 5.0, u * u);
    ctx.shadowColor = "#f43f5e";
    ctx.shadowBlur = u > 0.5 ? 10 : 3;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }

  ctx.strokeStyle = "rgba(255, 122, 47, 0.65)";
  ctx.lineWidth = 4;
  ctx.shadowBlur = 10;
  for (let i = 0; i < numRows; i++) {
    const u0 = (i + frac) / numRows;
    const u1 = Math.min(1, (i + frac + 0.45) / numRows);
    const y0 = vpY + Math.pow(u0, 2.35) * gridH;
    const y1 = vpY + Math.pow(u1, 2.35) * gridH;
    ctx.beginPath();
    ctx.moveTo(vpX, y0);
    ctx.lineTo(vpX, y1);
    ctx.stroke();
  }
  ctx.restore();
}

function drawFloatingRetroIcons(
  ctx: CanvasRenderingContext2D,
  t: number,
  musicMix: number,
  bassPulse: number
) {
  if (musicMix <= 0.01) return;

  const sc = lerp(0.72, 1.0, clamp(musicMix, 0, 1.05));
  const bob1 = Math.sin(t * 3.2) * 12;
  const bob2 = Math.cos(t * 3.2) * 12;

  ctx.save();
  ctx.globalAlpha = clamp(musicMix * 1.25, 0, 1);
  ctx.translate(210, 390 + bob1);
  ctx.rotate(-0.11 + Math.sin(t * 2.2) * 0.03);
  ctx.scale(sc, sc);

  ctx.shadowColor = "#22d3ee";
  ctx.shadowBlur = 22;

  ctx.fillStyle = "rgba(26, 14, 42, 0.92)";
  ctx.strokeStyle = "#22d3ee";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(-122, -78, 244, 156, 16);
  ctx.fill();
  ctx.stroke();

  ctx.shadowBlur = 0;
  ctx.fillStyle = "#ff7a2f";
  ctx.beginPath();
  ctx.roundRect(-102, -58, 204, 84, 8);
  ctx.fill();

  ctx.fillStyle = "#1f122b";
  ctx.beginPath();
  ctx.roundRect(-80, -34, 160, 44, 22);
  ctx.fill();

  for (const rx of [-44, 44]) {
    ctx.save();
    ctx.translate(rx, -12);
    ctx.rotate(t * 4.5);
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 16, 0, Math.PI * 2);
    ctx.stroke();
    for (let k = 0; k < 3; k++) {
      const a = (k * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * 14, Math.sin(a) * 14);
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.fillStyle = "#3b1d5a";
  ctx.strokeStyle = "#f43f5e";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-78, 78);
  ctx.lineTo(-64, 44);
  ctx.lineTo(64, 44);
  ctx.lineTo(78, 78);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.globalAlpha = clamp(musicMix * 1.25, 0, 1);
  ctx.translate(868, 405 + bob2);
  ctx.rotate(0.08);
  ctx.scale(sc, sc);

  ctx.shadowColor = "#ff7a2f";
  ctx.shadowBlur = 22;
  ctx.fillStyle = "rgba(26, 14, 42, 0.85)";
  ctx.strokeStyle = "#ff7a2f";
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.roundRect(-118, -82, 236, 164, 18);
  ctx.fill();
  ctx.stroke();

  const numBars = 7;
  const barW = 20;
  const gap = 10;
  const totalW = numBars * barW + (numBars - 1) * gap;
  const startX = -totalW / 2;

  for (let i = 0; i < numBars; i++) {
    const wave = 0.32 + 0.45 * Math.abs(Math.sin(t * 7.5 + i * 0.95));
    const bh = clamp((wave + bassPulse * 0.42) * 122, 20, 126);
    const bx = startX + i * (barW + gap);
    const by = 60 - bh;

    const eqGrad = ctx.createLinearGradient(0, by, 0, 60);
    eqGrad.addColorStop(0, "#ffd166");
    eqGrad.addColorStop(0.5, "#ff7a2f");
    eqGrad.addColorStop(1, "#f43f5e");
    ctx.fillStyle = eqGrad;
    ctx.beginPath();
    ctx.roundRect(bx, by, barW, bh, 5);
    ctx.fill();
  }
  ctx.restore();
}

function drawSportsCar(
  ctx: CanvasRenderingContext2D,
  t: number,
  turbo: number
) {
  const loopPhase = (t / END) * Math.PI * 2;
  const swayX =
    Math.sin(loopPhase * 2) * 14 + Math.sin(t * 28) * (turbo * 3.5);
  const bounceY =
    Math.sin(loopPhase * 4) * 5 + Math.cos(t * 34) * (turbo * 2.5);
  const carX = W * 0.5 + swayX;
  const carY = 1495 - turbo * 38 + bounceY;
  const carScale = 1.0 + turbo * 0.045;

  ctx.save();
  ctx.translate(carX, carY);
  ctx.scale(carScale, carScale);

  for (const side of [-1, 1]) {
    const trailGrad = ctx.createLinearGradient(
      side * 126,
      20,
      side * 168,
      390
    );
    trailGrad.addColorStop(0, "rgba(255, 30, 66, 0.65)");
    trailGrad.addColorStop(0.55, "rgba(244, 63, 94, 0.22)");
    trailGrad.addColorStop(1, "rgba(244, 63, 94, 0)");
    ctx.fillStyle = trailGrad;
    ctx.beginPath();
    ctx.moveTo(side * 96, 18);
    ctx.lineTo(side * 158, 18);
    ctx.lineTo(side * 225, 390);
    ctx.lineTo(side * 112, 390);
    ctx.closePath();
    ctx.fill();
  }

  const underGrad = ctx.createRadialGradient(0, 96, 40, 0, 96, 250);
  underGrad.addColorStop(
    0,
    turbo > 0.2 ? "rgba(34, 211, 238, 0.42)" : "rgba(244, 63, 94, 0.35)"
  );
  underGrad.addColorStop(1, "rgba(14, 6, 23, 0)");
  ctx.fillStyle = underGrad;
  ctx.beginPath();
  ctx.ellipse(0, 98, 250, 48, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#0c0612";
  ctx.beginPath();
  ctx.roundRect(-206, 36, 72, 82, 14);
  ctx.roundRect(134, 36, 72, 82, 14);
  ctx.fill();

  if (turbo > 0.02) {
    for (const exX of [-78, 78]) {
      const flLen =
        (110 + 210 * turbo) * (0.9 + 0.1 * Math.sin(t * 58 + exX));
      const flW = 24 + 14 * turbo;

      const fGrad = ctx.createLinearGradient(exX, 74, exX, 74 + flLen);
      fGrad.addColorStop(0, "#ffffff");
      fGrad.addColorStop(0.28, "#22d3ee");
      fGrad.addColorStop(0.68, "#ff7a2f");
      fGrad.addColorStop(1, "rgba(255, 122, 47, 0)");

      ctx.save();
      ctx.shadowColor = "#22d3ee";
      ctx.shadowBlur = 24;
      ctx.fillStyle = fGrad;
      ctx.beginPath();
      ctx.moveTo(exX - flW, 74);
      ctx.quadraticCurveTo(
        exX - flW * 0.6,
        74 + flLen * 0.55,
        exX,
        74 + flLen
      );
      ctx.quadraticCurveTo(
        exX + flW * 0.6,
        74 + flLen * 0.55,
        exX + flW,
        74
      );
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  const bodyGrad = ctx.createLinearGradient(0, -108, 0, 86);
  bodyGrad.addColorStop(0, "#581c87");
  bodyGrad.addColorStop(0.45, "#3b0764");
  bodyGrad.addColorStop(1, "#1e0836");

  ctx.fillStyle = bodyGrad;
  ctx.strokeStyle = "#f43f5e";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-212, 8);
  ctx.lineTo(-194, -36);
  ctx.lineTo(194, -36);
  ctx.lineTo(212, 8);
  ctx.lineTo(198, 78);
  ctx.lineTo(-198, 78);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#240c3d";
  ctx.strokeStyle = "#c026d3";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-152, -36);
  ctx.lineTo(-108, -112);
  ctx.lineTo(108, -112);
  ctx.lineTo(152, -36);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = "rgba(244, 63, 94, 0.55)";
  ctx.lineWidth = 3;
  for (let ly = -96; ly <= -52; ly += 14) {
    const halfW = lerp(94, 134, (ly + 112) / 76);
    ctx.beginPath();
    ctx.moveTo(-halfW, ly);
    ctx.lineTo(halfW, ly);
    ctx.stroke();
  }

  ctx.fillStyle = "#4c1d95";
  ctx.strokeStyle = "#22d3ee";
  ctx.lineWidth = 2.5;
  ctx.fillRect(-135, -54, 18, 22);
  ctx.fillRect(117, -54, 18, 22);
  ctx.beginPath();
  ctx.roundRect(-216, -68, 432, 18, 6);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#140621";
  ctx.fillRect(-186, -12, 372, 42);

  ctx.save();
  ctx.shadowColor = "#ff1e42";
  ctx.shadowBlur = 28;
  ctx.fillStyle = "#ff1e42";
  ctx.beginPath();
  ctx.roundRect(-176, -4, 118, 26, 6);
  ctx.roundRect(58, -4, 118, 26, 6);
  ctx.fill();

  ctx.fillStyle = "#ffccd5";
  ctx.beginPath();
  ctx.roundRect(-168, 3, 102, 10, 4);
  ctx.roundRect(66, 3, 102, 10, 4);
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = "#1f122b";
  ctx.strokeStyle = "#ff7a2f";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(-44, -2, 88, 32, 5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#ffd166";
  ctx.font = '800 20px "Courier New", monospace';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("1984", 0, 15);

  ctx.fillStyle = "#0f0718";
  ctx.strokeStyle = "#94a3b8";
  ctx.lineWidth = 3;
  for (const exX of [-78, 78]) {
    ctx.beginPath();
    ctx.arc(exX, 66, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

function drawCRTOverlay(
  ctx: CanvasRenderingContext2D,
  scanlinePattern: CanvasPattern | null
) {
  if (scanlinePattern) {
    ctx.fillStyle = scanlinePattern;
    ctx.fillRect(0, 0, W, H);
  }

  const vig = ctx.createRadialGradient(
    W * 0.5,
    H * 0.5,
    420,
    W * 0.5,
    H * 0.5,
    1180
  );
  vig.addColorStop(0, "rgba(0, 0, 0, 0)");
  vig.addColorStop(1, "rgba(10, 3, 20, 0.52)");
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);
}

export function renderRetroShowcase(
  targetCtx: CanvasRenderingContext2D,
  w: number,
  h: number,
  elapsedSec: number
): void {
  const safeT = Number.isFinite(elapsedSec) ? elapsedSec : 0;
  const wrappedT = ((safeT % END) + END) % END;

  targetCtx.save();
  targetCtx.clearRect(0, 0, w, h);

  const scale = Math.max(w / W, h / H);
  const dx = (w - W * scale) * 0.5;
  const dy = (h - H * scale) * 0.5;
  targetCtx.translate(dx, dy);
  targetCtx.scale(scale, scale);

  const scanlinePattern = getScanlinePattern(targetCtx);

  const turbo = getTurbo(wrappedT);
  const gridPhase = getGridPhase(wrappedT);

  let musicMix = 0;
  if (wrappedT >= 3.65 && wrappedT < 4.15) {
    musicMix = easeOutBack((wrappedT - 3.65) / 0.5);
  } else if (wrappedT >= 4.15 && wrappedT < 6.05) {
    musicMix = 1;
  } else if (wrappedT >= 6.05 && wrappedT < 6.55) {
    musicMix = 1 - smoothstep((wrappedT - 6.05) / 0.5);
  }

  const bassPulse = Math.pow(
    Math.abs(Math.sin(wrappedT * Math.PI * 2.5)),
    5
  );

  drawSkyAndStars(targetCtx, wrappedT, turbo);
  drawSynthwaveSun(targetCtx, wrappedT, bassPulse, musicMix);
  drawMountains(targetCtx);
  drawFloatingRetroIcons(targetCtx, wrappedT, musicMix, bassPulse);
  drawNeonGrid(targetCtx, gridPhase, turbo);
  drawSportsCar(targetCtx, wrappedT, turbo);
  drawCRTOverlay(targetCtx, scanlinePattern);

  targetCtx.restore();
}

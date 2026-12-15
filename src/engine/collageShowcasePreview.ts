// Faithful port of morning_garden_mixed_media_collage_animation.html
// 1080x1920, 8fps stop-motion, 8s loop

const W = 1080;
const H = 1920;
const END = 8;
const FPS = 8;

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash1(n: number): number {
  let x = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

function hash2(a: number, b: number): number {
  return hash1((a * 374761393 + b * 668265263) | 0);
}

function jitter(frameIdx: number, id: number, amp: number): number {
  return (hash2(frameIdx + 23, id * 89 + 19) - 0.5) * 2 * amp;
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

function easeInOutQuad(t: number): number {
  const x = clamp(t, 0, 1);
  return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
}

function easeOutBack(t: number): number {
  const x = clamp(t, 0, 1);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const oc = document.createElement("canvas");
  oc.width = w;
  oc.height = h;
  return oc;
}

interface FloatingItem {
  kind: "butterfly" | "petal";
  patIdx: number;
  spawn: number;
  x0: number;
  y0: number;
  vx?: number;
  vy: number;
  swayAmp?: number;
  swayFreq?: number;
  rot0?: number;
  size: number;
  phase: number;
  id: number;
}

interface CollageAssets {
  skyTop: CanvasPattern;
  skyMid: CanvasPattern;
  skyWarm: CanvasPattern;
  hillBack: CanvasPattern;
  lawnGreen: CanvasPattern;
  soilDark: CanvasPattern;
  pathStone: CanvasPattern;
  newsprint: CanvasPattern;
  newsprintShade: CanvasPattern;
  hatStraw: CanvasPattern;
  overallsSage: CanvasPattern;
  shirtCream: CanvasPattern;
  skinPaper: CanvasPattern;
  bootsTerra: CanvasPattern;
  canYellow: CanvasPattern;
  leafGreen: CanvasPattern;
  leafDark: CanvasPattern;
  wrapping: CanvasPattern[];
  sunPhoto: HTMLCanvasElement;
  torn: {
    skyBandMid: number[][];
    skyBandLow: number[][];
    backHill: number[][];
    midLawn: number[][];
    frontPath: number[][];
  };
  floating: FloatingItem[];
  charBuf: HTMLCanvasElement;
  stickerBuf: HTMLCanvasElement;
}

let cachedAssets: CollageAssets | null = null;

function buildPaperPattern(
  ctx: CanvasRenderingContext2D,
  baseColor: string,
  speckleDark: string,
  speckleLight: string,
  fiberColor: string,
  seed: number
): CanvasPattern {
  const oc = makeCanvas(256, 256);
  const g = oc.getContext("2d")!;
  const rng = mulberry32(seed);
  g.fillStyle = baseColor;
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 85; i++) {
    const x = rng() * 256;
    const y = rng() * 256;
    const r = 10 + rng() * 26;
    g.fillStyle = rng() > 0.5 ? speckleLight : speckleDark;
    g.globalAlpha = 0.05 + rng() * 0.05;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }
  for (let i = 0; i < 850; i++) {
    g.fillStyle = rng() > 0.5 ? speckleLight : speckleDark;
    g.globalAlpha = 0.07 + rng() * 0.09;
    g.fillRect(rng() * 256, rng() * 256, 1.5, 1.5);
  }
  g.strokeStyle = fiberColor;
  g.lineWidth = 0.85;
  for (let i = 0; i < 120; i++) {
    g.globalAlpha = 0.09 + rng() * 0.12;
    const x = rng() * 256;
    const y = rng() * 256;
    const ang = rng() * Math.PI * 2;
    const len = 4 + rng() * 14;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    g.stroke();
  }
  g.globalAlpha = 1;
  return ctx.createPattern(oc, "repeat")!;
}

function buildNewsprintPattern(
  ctx: CanvasRenderingContext2D,
  bgColor: string,
  inkColor: string,
  accentColor: string,
  seed: number
): CanvasPattern {
  const oc = makeCanvas(320, 320);
  const g = oc.getContext("2d")!;
  const rng = mulberry32(seed);
  g.fillStyle = bgColor;
  g.fillRect(0, 0, 320, 320);
  for (let i = 0; i < 120; i++) {
    g.fillStyle = rng() > 0.5 ? "#c9bfa8" : "#efe7d4";
    g.globalAlpha = 0.07;
    g.fillRect(rng() * 320, rng() * 320, 12 + rng() * 24, 12 + rng() * 24);
  }
  const colW = 92;
  const colX = [12, 114, 216];
  g.strokeStyle = inkColor;
  g.globalAlpha = 0.28;
  g.lineWidth = 1;
  for (let c = 1; c < 3; c++) {
    const lx = colX[c] - 6;
    g.beginPath();
    g.moveTo(lx, 0);
    g.lineTo(lx, 320);
    g.stroke();
  }
  for (let c = 0; c < 3; c++) {
    let y = 10 + Math.floor(rng() * 10);
    while (y < 312) {
      if (rng() < 0.14 && y < 270) {
        g.globalAlpha = 0.55;
        g.fillStyle = accentColor;
        g.fillRect(colX[c], y, colW * (0.65 + rng() * 0.3), 7);
        y += 10;
        g.fillRect(colX[c], y, colW * (0.45 + rng() * 0.4), 5);
        y += 11;
      } else {
        g.globalAlpha = 0.34 + rng() * 0.14;
        g.fillStyle = inkColor;
        let x = colX[c];
        const maxX = colX[c] + colW - (rng() < 0.2 ? 22 : 2);
        while (x < maxX - 5) {
          const ww = Math.min(4 + rng() * 14, maxX - x);
          g.fillRect(x, y, ww, 2.2);
          x += ww + 2.5 + rng() * 2;
        }
        y += 6.2;
        if (rng() < 0.08) y += 5;
      }
    }
  }
  for (let i = 0; i < 400; i++) {
    g.fillStyle = inkColor;
    g.globalAlpha = 0.06;
    g.fillRect(rng() * 320, rng() * 320, 1.5, 1.5);
  }
  g.globalAlpha = 1;
  return ctx.createPattern(oc, "repeat")!;
}

function buildWrappingPatterns(ctx: CanvasRenderingContext2D): CanvasPattern[] {
  const patterns: CanvasPattern[] = [];

  // 0: Crimson red with cream polka dots
  {
    const oc = makeCanvas(64, 64);
    const g = oc.getContext("2d")!;
    g.fillStyle = "#e0354b";
    g.fillRect(0, 0, 64, 64);
    g.fillStyle = "#fff3dc";
    for (const [x, y] of [[16, 16], [48, 16], [32, 48], [0, 48], [64, 48]]) {
      g.beginPath();
      g.arc(x, y, 7, 0, Math.PI * 2);
      g.fill();
    }
    patterns.push(ctx.createPattern(oc, "repeat")!);
  }
  // 1: Hot pink & coral stripes
  {
    const oc = makeCanvas(64, 64);
    const g = oc.getContext("2d")!;
    g.fillStyle = "#ff5b8c";
    g.fillRect(0, 0, 64, 64);
    g.strokeStyle = "#ffd166";
    g.lineWidth = 10;
    for (let i = -64; i <= 128; i += 24) {
      g.beginPath();
      g.moveTo(i, 0);
      g.lineTo(i + 64, 64);
      g.stroke();
    }
    g.strokeStyle = "#fff5f7";
    g.lineWidth = 3;
    for (let i = -52; i <= 128; i += 24) {
      g.beginPath();
      g.moveTo(i, 0);
      g.lineTo(i + 64, 64);
      g.stroke();
    }
    patterns.push(ctx.createPattern(oc, "repeat")!);
  }
  // 2: Marigold & red tartan
  {
    const oc = makeCanvas(64, 64);
    const g = oc.getContext("2d")!;
    g.fillStyle = "#f4a261";
    g.fillRect(0, 0, 64, 64);
    g.fillStyle = "rgba(214, 40, 57, 0.62)";
    g.fillRect(0, 12, 64, 16);
    g.fillRect(12, 0, 16, 64);
    g.fillStyle = "rgba(38, 70, 83, 0.42)";
    g.fillRect(0, 44, 64, 8);
    g.fillRect(44, 0, 8, 64);
    g.strokeStyle = "#fff8e8";
    g.lineWidth = 2;
    g.strokeRect(12, 12, 16, 16);
    patterns.push(ctx.createPattern(oc, "repeat")!);
  }
  // 3: Turquoise with white starbursts & gold dots
  {
    const oc = makeCanvas(64, 64);
    const g = oc.getContext("2d")!;
    g.fillStyle = "#2ec4b6";
    g.fillRect(0, 0, 64, 64);
    g.strokeStyle = "#ffffff";
    g.lineWidth = 2.2;
    const drawStar = (cx: number, cy: number, r: number) => {
      for (let k = 0; k < 4; k++) {
        const a = (k * Math.PI) / 4;
        g.beginPath();
        g.moveTo(cx - Math.cos(a) * r, cy - Math.sin(a) * r);
        g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
        g.stroke();
      }
    };
    drawStar(18, 18, 8);
    drawStar(50, 48, 8);
    g.fillStyle = "#ffbe0b";
    g.beginPath();
    g.arc(50, 16, 4.5, 0, Math.PI * 2);
    g.arc(16, 50, 4.5, 0, Math.PI * 2);
    g.fill();
    patterns.push(ctx.createPattern(oc, "repeat")!);
  }
  // 4: Lavender & butter-yellow chevron
  {
    const oc = makeCanvas(64, 64);
    const g = oc.getContext("2d")!;
    g.fillStyle = "#8b5cf6";
    g.fillRect(0, 0, 64, 64);
    g.strokeStyle = "#ffd166";
    g.lineWidth = 7;
    for (let y = -16; y <= 80; y += 22) {
      g.beginPath();
      g.moveTo(0, y + 10);
      g.lineTo(16, y);
      g.lineTo(32, y + 10);
      g.lineTo(48, y);
      g.lineTo(64, y + 10);
      g.stroke();
    }
    patterns.push(ctx.createPattern(oc, "repeat")!);
  }
  return patterns;
}

function buildHalftoneSunPhoto(): HTMLCanvasElement {
  const ww = 420;
  const wh = 340;
  const oc = makeCanvas(ww, wh);
  const g = oc.getContext("2d")!;

  const grad = g.createLinearGradient(0, 0, 0, wh);
  grad.addColorStop(0, "#4f9ec4");
  grad.addColorStop(0.55, "#8ecae6");
  grad.addColorStop(0.85, "#f9d89c");
  grad.addColorStop(1, "#f4a261");
  g.fillStyle = grad;
  g.fillRect(0, 0, ww, wh);

  const sx = 290;
  const sy = 125;
  const sGlow = g.createRadialGradient(sx, sy, 18, sx, sy, 155);
  sGlow.addColorStop(0, "rgba(255, 248, 210, 0.95)");
  sGlow.addColorStop(0.45, "rgba(255, 224, 130, 0.45)");
  sGlow.addColorStop(1, "rgba(255, 210, 110, 0)");
  g.fillStyle = sGlow;
  g.beginPath();
  g.arc(sx, sy, 155, 0, Math.PI * 2);
  g.fill();

  g.fillStyle = "#fff5cc";
  g.beginPath();
  g.arc(sx, sy, 52, 0, Math.PI * 2);
  g.fill();

  g.fillStyle = "#4e7c64";
  g.beginPath();
  g.moveTo(0, wh);
  g.lineTo(0, wh - 75);
  g.quadraticCurveTo(110, wh - 125, 240, wh - 78);
  g.quadraticCurveTo(340, wh - 42, ww, wh - 92);
  g.lineTo(ww, wh);
  g.closePath();
  g.fill();

  const drawCloud = (cx: number, cy: number, s: number) => {
    g.fillStyle = "rgba(255, 250, 240, 0.82)";
    g.beginPath();
    g.arc(cx, cy, 28 * s, 0, Math.PI * 2);
    g.arc(cx + 28 * s, cy - 8 * s, 32 * s, 0, Math.PI * 2);
    g.arc(cx + 58 * s, cy, 24 * s, 0, Math.PI * 2);
    g.fill();
  };
  drawCloud(68, 96, 1.0);
  drawCloud(148, 178, 0.72);

  g.save();
  g.translate(ww / 2, wh / 2);
  g.rotate(0.26);
  const spacing = 8.5;
  for (let y = -wh; y < wh; y += spacing) {
    for (let x = -ww; x < ww; x += spacing) {
      const ny = (y + wh / 2) / wh;
      const dotR = 1.2 + Math.sin(ny * Math.PI) * 1.15;
      g.fillStyle = "rgba(24, 52, 78, 0.20)";
      g.beginPath();
      g.arc(x, y, dotR, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "rgba(255, 140, 80, 0.08)";
      g.beginPath();
      g.arc(x + 2, y + 1.5, dotR * 0.7, 0, Math.PI * 2);
      g.fill();
    }
  }
  g.restore();

  const sheen = g.createLinearGradient(0, 0, ww, wh);
  sheen.addColorStop(0, "rgba(255,255,255,0.16)");
  sheen.addColorStop(0.45, "rgba(255,255,255,0)");
  sheen.addColorStop(1, "rgba(255,255,255,0.08)");
  g.fillStyle = sheen;
  g.fillRect(0, 0, ww, wh);

  return oc;
}

function buildTornPaths() {
  const makeTornEdge = (x0: number, y0: number, x1: number, y1: number, steps: number, jagAmp: number, seed: number) => {
    const rng = mulberry32(seed);
    const pts: number[][] = [];
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const off = i === 0 || i === steps ? 0 : (rng() - 0.5) * 2 * jagAmp;
      pts.push([x0 + dx * u + nx * off, y0 + dy * u + ny * off]);
    }
    return pts;
  };
  const makeTornWave = (yBase: number, amp: number, freq: number, steps: number, jagAmp: number, seed: number) => {
    const rng = mulberry32(seed);
    const pts: number[][] = [];
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const x = u * W;
      const wave = Math.sin(u * Math.PI * freq + 0.4) * amp;
      const jag = i === 0 || i === steps ? 0 : (rng() - 0.5) * 2 * jagAmp;
      pts.push([x, yBase + wave + jag]);
    }
    return pts;
  };
  return {
    skyBandMid: makeTornEdge(0, 440, W, 385, 48, 12, 101),
    skyBandLow: makeTornEdge(0, 770, W, 730, 48, 11, 102),
    backHill: makeTornWave(960, 58, 1.3, 46, 12, 103),
    midLawn: makeTornWave(1240, 32, 1.1, 46, 10, 104),
    frontPath: makeTornEdge(0, 1595, W, 1575, 48, 10, 105),
  };
}

function getCollageAssets(ctx: CanvasRenderingContext2D): CollageAssets {
  if (cachedAssets) return cachedAssets;

  const rng = mulberry32(5521);
  const floating: FloatingItem[] = [];
  for (let i = 0; i < 6; i++) {
    floating.push({
      kind: "butterfly",
      patIdx: i % 5,
      spawn: 3.8 + i * 0.35,
      x0: 210 + rng() * 340,
      y0: 1180 + rng() * 140,
      vx: (rng() - 0.35) * 180,
      vy: -170 - rng() * 130,
      size: 24 + rng() * 14,
      phase: rng() * Math.PI * 2,
      id: 2000 + i,
    });
  }
  for (let i = 0; i < 34; i++) {
    floating.push({
      kind: "petal",
      patIdx: i % 5,
      spawn: 4.4 + rng() * 2.6,
      x0: 60 + rng() * 960,
      y0: -60 - rng() * 180,
      vy: 210 + rng() * 180,
      swayAmp: 28 + rng() * 44,
      swayFreq: 1.4 + rng() * 2.0,
      phase: rng() * Math.PI * 2,
      rot0: (rng() - 0.5) * 1.4,
      size: 16 + rng() * 16,
      id: 3000 + i,
    });
  }

  cachedAssets = {
    skyTop: buildPaperPattern(ctx, "#88bdd4", "#699fb8", "#a9d6e8", "#cce8f2", 11),
    skyMid: buildPaperPattern(ctx, "#cbe3e8", "#a9cad1", "#e4f2f5", "#f5fafb", 22),
    skyWarm: buildPaperPattern(ctx, "#f2e6cc", "#d9caa7", "#faf3e3", "#fffaf0", 33),
    hillBack: buildPaperPattern(ctx, "#68946e", "#4b7350", "#87b38d", "#a6cca9", 44),
    lawnGreen: buildPaperPattern(ctx, "#4d8055", "#345e3b", "#6ba374", "#8bc294", 55),
    soilDark: buildPaperPattern(ctx, "#4a3528", "#2e1f16", "#694d3b", "#876550", 66),
    pathStone: buildPaperPattern(ctx, "#b8a995", "#91826e", "#d6c8b6", "#ebe1d3", 77),
    newsprint: buildNewsprintPattern(ctx, "#e8e0ce", "#2b2824", "#1d1b18", 88),
    newsprintShade: buildNewsprintPattern(ctx, "#c4baa4", "#24211d", "#141210", 99),
    hatStraw: buildPaperPattern(ctx, "#e6be6c", "#bd9442", "#f7d894", "#fff0c4", 121),
    overallsSage: buildPaperPattern(ctx, "#3b7a6c", "#235247", "#589e8e", "#7ec2b2", 132),
    shirtCream: buildPaperPattern(ctx, "#f2e8d5", "#cfc3ad", "#fff8eb", "#ffffff", 143),
    skinPaper: buildPaperPattern(ctx, "#e8bc96", "#c9976f", "#fad6b6", "#ffead6", 154),
    bootsTerra: buildPaperPattern(ctx, "#c9583c", "#943822", "#e6785c", "#f79c84", 165),
    canYellow: buildPaperPattern(ctx, "#f4b942", "#c78d1c", "#ffd478", "#ffebb8", 176),
    leafGreen: buildPaperPattern(ctx, "#3d8f52", "#235e32", "#5cb573", "#84d99a", 187),
    leafDark: buildPaperPattern(ctx, "#2a663b", "#184224", "#408a55", "#62ab76", 198),
    wrapping: buildWrappingPatterns(ctx),
    sunPhoto: buildHalftoneSunPhoto(),
    torn: buildTornPaths(),
    floating,
    charBuf: makeCanvas(820, 1120),
    stickerBuf: makeCanvas(820, 1120),
  };
  return cachedAssets;
}

function drawTornPolygon(
  g: CanvasRenderingContext2D,
  pts: number[][],
  fillStyle: string | CanvasPattern,
  tornWhiteEdge = true,
  shadowBlur = 14
) {
  g.save();
  g.shadowColor = "rgba(20, 28, 22, 0.34)";
  g.shadowBlur = shadowBlur;
  g.shadowOffsetX = 3;
  g.shadowOffsetY = 5;

  if (tornWhiteEdge) {
    g.beginPath();
    g.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
    g.closePath();
    g.strokeStyle = "#f5f0e4";
    g.lineWidth = 7;
    g.lineJoin = "round";
    g.stroke();
  }

  g.shadowColor = "transparent";
  g.beginPath();
  g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
  g.closePath();
  g.fillStyle = fillStyle;
  g.fill();
  g.restore();
}

function drawMaskingTape(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, angle: number, seed: number) {
  const rng = mulberry32(seed);
  g.save();
  g.translate(x, y);
  g.rotate(angle);
  g.shadowColor = "rgba(0,0,0,0.22)";
  g.shadowBlur = 5;
  g.shadowOffsetX = 2;
  g.shadowOffsetY = 3;

  g.beginPath();
  g.moveTo(-w / 2, -h / 2);
  g.lineTo(w / 2, -h / 2);
  const teeth = 6;
  for (let i = 1; i <= teeth; i++) {
    const ty = -h / 2 + (h * i) / teeth;
    const tx = w / 2 + (i % 2 === 0 ? -4 : 3) * (0.6 + rng() * 0.6);
    g.lineTo(tx, ty);
  }
  g.lineTo(-w / 2, h / 2);
  for (let i = teeth - 1; i >= 0; i--) {
    const ty = -h / 2 + (h * i) / teeth;
    const tx = -w / 2 + (i % 2 === 0 ? 4 : -3) * (0.6 + rng() * 0.6);
    g.lineTo(tx, ty);
  }
  g.closePath();

  g.fillStyle = "rgba(238, 226, 186, 0.80)";
  g.fill();
  g.strokeStyle = "rgba(190, 175, 134, 0.48)";
  g.lineWidth = 1;
  g.stroke();

  g.shadowColor = "transparent";
  g.strokeStyle = "rgba(255, 250, 232, 0.35)";
  g.lineWidth = 1;
  for (let i = -2; i <= 2; i++) {
    g.beginPath();
    g.moveTo(-w / 2 + 6, i * (h * 0.16));
    g.lineTo(w / 2 - 6, i * (h * 0.16));
    g.stroke();
  }
  g.restore();
}

function drawNewspaperFence(g: CanvasRenderingContext2D, tex: CollageAssets, frameIdx: number) {
  g.save();
  g.translate(jitter(frameIdx, 30, 1.2), jitter(frameIdx, 31, 1.2));
  g.fillStyle = tex.newsprintShade;
  g.strokeStyle = "#2b2620";
  g.lineWidth = 3;
  g.fillRect(0, 1045, W, 24);
  g.strokeRect(0, 1045, W, 24);
  g.fillRect(0, 1165, W, 24);
  g.strokeRect(0, 1165, W, 24);

  for (let x = 22; x < W; x += 96) {
    const tilt = (hash1(x * 13) - 0.5) * 0.05;
    g.save();
    g.translate(x + 30, 1110);
    g.rotate(tilt);
    g.shadowColor = "rgba(0,0,0,0.28)";
    g.shadowBlur = 8;
    g.shadowOffsetX = 3;
    g.shadowOffsetY = 4;

    g.beginPath();
    g.moveTo(-30, 145);
    g.lineTo(-30, -105);
    g.lineTo(0, -142);
    g.lineTo(30, -105);
    g.lineTo(30, 145);
    g.closePath();

    g.strokeStyle = "#f5f0e4";
    g.lineWidth = 5;
    g.stroke();
    g.shadowColor = "transparent";
    g.fillStyle = tex.newsprint;
    g.fill();
    g.strokeStyle = "#2b2620";
    g.lineWidth = 2.5;
    g.stroke();
    g.restore();
  }
  drawMaskingTape(g, 990, 1055, 76, 22, 0.35, 710);
  g.restore();
}

function drawSkyAndBackdrop(ctx: CanvasRenderingContext2D, tex: CollageAssets, frameIdx: number, qt: number) {
  ctx.fillStyle = tex.skyTop;
  ctx.fillRect(0, 0, W, H);

  ctx.save();
  ctx.translate(jitter(frameIdx, 1, 1.4), jitter(frameIdx, 2, 1.4));

  drawTornPolygon(ctx, [...tex.torn.skyBandMid, [W, H], [0, H]], tex.skyMid, true, 12);
  drawTornPolygon(ctx, [...tex.torn.skyBandLow, [W, H], [0, H]], tex.skyWarm, true, 12);

  const drawPaperCloud = (bx: number, by: number, sc: number, id: number) => {
    const cx = ((bx + qt * 22) % (W + 320)) - 160;
    const cy = by + Math.sin(qt * 1.4 + id) * 6;
    ctx.save();
    ctx.translate(cx + jitter(frameIdx, id, 1.8), cy + jitter(frameIdx, id + 1, 1.8));
    ctx.scale(sc, sc);
    ctx.shadowColor = "rgba(40, 60, 75, 0.22)";
    ctx.shadowBlur = 10;
    ctx.shadowOffsetX = 3;
    ctx.shadowOffsetY = 5;
    ctx.fillStyle = "#faf6ec";
    ctx.beginPath();
    ctx.arc(-55, 8, 36, 0, Math.PI * 2);
    ctx.arc(-10, -12, 48, 0, Math.PI * 2);
    ctx.arc(46, -4, 42, 0, Math.PI * 2);
    ctx.arc(82, 14, 28, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };
  drawPaperCloud(160, 210, 0.95, 10);
  drawPaperCloud(820, 490, 0.85, 12);

  // Halftone sun photo taped to top-left sky
  ctx.save();
  const wx = 84 + jitter(frameIdx, 20, 1.6);
  const wy = 98 + jitter(frameIdx, 21, 1.6);
  ctx.translate(wx + 210, wy + 170);
  ctx.rotate(-0.035 + jitter(frameIdx, 22, 0.008));
  ctx.translate(-210, -170);

  ctx.shadowColor = "rgba(20, 30, 35, 0.40)";
  ctx.shadowBlur = 16;
  ctx.shadowOffsetX = 5;
  ctx.shadowOffsetY = 8;
  ctx.fillStyle = "#f7f3e8";
  ctx.fillRect(-10, -10, 440, 360);
  ctx.shadowColor = "transparent";
  ctx.drawImage(tex.sunPhoto, 0, 0);

  ctx.save();
  ctx.translate(290, 125);
  ctx.rotate(frameIdx * 0.06);
  ctx.strokeStyle = "rgba(255, 248, 210, 0.65)";
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 64, Math.sin(a) * 64);
    ctx.lineTo(Math.cos(a) * 86, Math.sin(a) * 86);
    ctx.stroke();
  }
  ctx.restore();

  drawMaskingTape(ctx, 2, -2, 88, 26, -0.55, 701);
  drawMaskingTape(ctx, 418, 4, 86, 26, 0.52, 702);
  drawMaskingTape(ctx, 8, 338, 84, 24, 0.45, 703);
  ctx.restore();

  // Taped botanical note card (top right)
  ctx.save();
  ctx.translate(840 + jitter(frameIdx, 25, 1.6), 245 + jitter(frameIdx, 26, 1.6));
  ctx.rotate(0.07 + jitter(frameIdx, 27, 0.01));
  ctx.shadowColor = "rgba(0,0,0,0.32)";
  ctx.shadowBlur = 12;
  ctx.shadowOffsetX = 4;
  ctx.shadowOffsetY = 6;
  ctx.fillStyle = tex.newsprint;
  ctx.fillRect(-95, -110, 190, 220);
  ctx.shadowColor = "transparent";
  ctx.fillStyle = "#eef5e9";
  ctx.fillRect(-75, -88, 150, 115);
  ctx.fillStyle = tex.leafGreen;
  ctx.beginPath();
  ctx.ellipse(0, -32, 26, 44, 0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#faf6ec";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-10, 8);
  ctx.lineTo(10, -70);
  ctx.stroke();
  drawMaskingTape(ctx, -68, -104, 72, 22, -0.45, 704);
  drawMaskingTape(ctx, 68, 102, 68, 22, -0.35, 705);
  ctx.restore();

  drawTornPolygon(ctx, [...tex.torn.backHill, [W, H], [0, H]], tex.hillBack, true, 14);
  drawNewspaperFence(ctx, tex, frameIdx);
  drawTornPolygon(ctx, [...tex.torn.midLawn, [W, H], [0, H]], tex.lawnGreen, true, 14);
  drawTornPolygon(ctx, [...tex.torn.frontPath, [W, H], [0, H]], tex.pathStone, true, 14);
  ctx.restore();
}

function drawWrappingFlower(
  g: CanvasRenderingContext2D,
  tex: CollageAssets,
  x: number,
  y: number,
  stemH: number,
  bloomScale: number,
  patIdx: number,
  sway: number,
  frameIdx: number,
  id: number
) {
  g.save();
  g.translate(x, y);
  const topX = Math.sin(sway) * stemH * 0.25;
  const topY = -stemH;

  g.strokeStyle = "#f5f0e4";
  g.lineWidth = 15;
  g.lineCap = "round";
  g.beginPath();
  g.moveTo(0, 0);
  g.quadraticCurveTo(topX * 0.4, topY * 0.5, topX, topY);
  g.stroke();

  g.strokeStyle = "#2f7a44";
  g.lineWidth = 9;
  g.beginPath();
  g.moveTo(0, 0);
  g.quadraticCurveTo(topX * 0.4, topY * 0.5, topX, topY);
  g.stroke();

  const drawLeaf = (lx: number, ly: number, ang: number, sc: number) => {
    g.save();
    g.translate(lx, ly);
    g.rotate(ang);
    g.scale(sc, sc);
    g.beginPath();
    g.moveTo(0, 0);
    g.quadraticCurveTo(-24, -36, 0, -76);
    g.quadraticCurveTo(24, -36, 0, 0);
    g.closePath();
    g.strokeStyle = "#f5f0e4";
    g.lineWidth = 5;
    g.stroke();
    g.fillStyle = tex.leafGreen;
    g.fill();
    g.restore();
  };

  const leafSc = clamp(stemH / 160, 0.4, 1.05);
  drawLeaf(topX * 0.35, topY * 0.42, -0.85 + sway * 0.6, leafSc);
  drawLeaf(topX * 0.52, topY * 0.58, 0.82 + sway * 0.6, leafSc * 0.92);

  g.save();
  g.translate(topX + jitter(frameIdx, id, 1.5), topY + jitter(frameIdx, id + 1, 1.5));
  g.rotate(sway * 0.5);

  if (bloomScale < 0.08) {
    g.strokeStyle = "#f5f0e4";
    g.lineWidth = 5;
    g.fillStyle = tex.wrapping[patIdx % tex.wrapping.length];
    g.beginPath();
    g.ellipse(0, -14, 16, 24, 0, 0, Math.PI * 2);
    g.stroke();
    g.fill();

    g.fillStyle = tex.leafDark;
    g.beginPath();
    g.moveTo(-18, -6);
    g.quadraticCurveTo(0, 12, 18, -6);
    g.quadraticCurveTo(0, -24, -18, -6);
    g.fill();
  } else {
    g.scale(bloomScale, bloomScale);
    g.shadowColor = "rgba(0,0,0,0.34)";
    g.shadowBlur = 12;
    g.shadowOffsetX = 4;
    g.shadowOffsetY = 6;
    const petals = 6;
    for (let i = 0; i < petals; i++) {
      const a = (i / petals) * Math.PI * 2 + frameIdx * 0.015;
      g.save();
      g.rotate(a);
      g.fillStyle = "#faf6ec";
      g.beginPath();
      g.ellipse(0, -48, 30, 44, 0, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
    g.shadowColor = "transparent";
    for (let i = 0; i < petals; i++) {
      const a = (i / petals) * Math.PI * 2 + frameIdx * 0.015;
      g.save();
      g.rotate(a);
      g.fillStyle = tex.wrapping[patIdx % tex.wrapping.length];
      g.beginPath();
      g.ellipse(0, -48, 24, 38, 0, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = "rgba(255,255,255,0.35)";
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(0, -22);
      g.lineTo(0, -68);
      g.stroke();
      g.restore();
    }
    g.fillStyle = "#faf6ec";
    g.beginPath();
    g.arc(0, 0, 28, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#ffbe0b";
    g.beginPath();
    g.arc(0, 0, 23, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#b5651d";
    for (let d = 0; d < 6; d++) {
      const a = (d / 6) * Math.PI * 2;
      g.beginPath();
      g.arc(Math.cos(a) * 10, Math.sin(a) * 10, 3, 0, Math.PI * 2);
      g.fill();
    }
  }
  g.restore();
  g.restore();
}

function drawGardenBedAndPlants(ctx: CanvasRenderingContext2D, tex: CollageAssets, frameIdx: number, qt: number) {
  ctx.save();
  ctx.translate(jitter(frameIdx, 40, 1.5), jitter(frameIdx, 41, 1.5));

  ctx.save();
  ctx.fillStyle = tex.soilDark;
  ctx.beginPath();
  ctx.ellipse(325, 1380, 275, 42, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const bushLeaves: [number, number, number, number, CanvasPattern][] = [
    [115, 1375, -0.7, 1.0, tex.leafDark],
    [195, 1370, -0.25, 1.15, tex.leafGreen],
    [290, 1372, 0.1, 1.2, tex.leafDark],
    [395, 1370, 0.35, 1.15, tex.leafGreen],
    [485, 1375, 0.72, 1.0, tex.leafDark],
  ];
  for (let i = 0; i < bushLeaves.length; i++) {
    const [bx, by, ang, sc, pat] = bushLeaves[i];
    const sw = Math.sin(qt * 2.5 + i) * 0.08;
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(ang + sw);
    ctx.scale(sc, sc);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-36, -65, 0, -135);
    ctx.quadraticCurveTo(36, -65, 0, 0);
    ctx.closePath();
    ctx.strokeStyle = "#f5f0e4";
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.fillStyle = pat;
    ctx.fill();
    ctx.restore();
  }

  const flowers = [
    { x: 165, baseH: 82, maxH: 255, startT: 3.1, pat: 1, id: 201 },
    { x: 275, baseH: 95, maxH: 345, startT: 3.0, pat: 0, id: 202 },
    { x: 392, baseH: 85, maxH: 295, startT: 3.45, pat: 2, id: 203 },
    { x: 492, baseH: 72, maxH: 220, startT: 3.8, pat: 3, id: 204 },
  ];
  for (let i = 0; i < flowers.length; i++) {
    const fl = flowers[i];
    const growU = clamp((qt - fl.startT) / 1.15, 0, 1);
    const stemH = lerp(fl.baseH, fl.maxH, easeOutCubic(growU));
    const bloomU = clamp((qt - (fl.startT + 0.55)) / 0.75, 0, 1);
    const bloomScale = bloomU <= 0 ? 0 : easeOutBack(bloomU) * (i === 1 ? 1.15 : 0.92);
    const sway = Math.sin(qt * 2.8 + i * 1.1) * 0.12;
    drawWrappingFlower(ctx, tex, fl.x, 1385, stemH, bloomScale, fl.pat, sway, frameIdx, fl.id);
  }

  drawTornPolygon(
    ctx,
    [[52, 1382], [602, 1388], [592, 1565], [62, 1558]],
    tex.newsprint,
    true,
    16
  );

  ctx.strokeStyle = "#2b2620";
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(56, 1442);
  ctx.lineTo(598, 1448);
  ctx.moveTo(59, 1502);
  ctx.lineTo(595, 1508);
  ctx.stroke();

  ctx.fillStyle = tex.newsprintShade;
  ctx.fillRect(42, 1366, 572, 26);
  ctx.strokeStyle = "#2b2620";
  ctx.lineWidth = 3;
  ctx.strokeRect(42, 1366, 572, 26);

  drawMaskingTape(ctx, 56, 1384, 78, 24, -0.48, 720);
  drawMaskingTape(ctx, 588, 1545, 76, 24, -0.42, 721);

  ctx.save();
  ctx.translate(108, 1622);
  ctx.shadowColor = "rgba(0,0,0,0.35)";
  ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.moveTo(-40, -64);
  ctx.lineTo(40, -64);
  ctx.lineTo(29, 0);
  ctx.lineTo(-29, 0);
  ctx.closePath();
  ctx.strokeStyle = "#f5f0e4";
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.shadowColor = "transparent";
  ctx.fillStyle = tex.bootsTerra;
  ctx.fill();
  ctx.fillRect(-46, -78, 92, 18);
  ctx.restore();
  ctx.restore();
}

function drawWateringCan(g: CanvasRenderingContext2D, tex: CollageAssets, tilt: number) {
  g.save();
  g.rotate(tilt);

  g.strokeStyle = "#24201b";
  g.lineWidth = 18;
  g.lineCap = "round";
  g.beginPath();
  g.moveTo(-44, 10);
  g.lineTo(-125, -42);
  g.stroke();

  g.strokeStyle = tex.canYellow;
  g.lineWidth = 12;
  g.beginPath();
  g.moveTo(-44, 10);
  g.lineTo(-125, -42);
  g.stroke();

  g.save();
  g.translate(-130, -45);
  g.rotate(-0.65);
  g.fillStyle = tex.bootsTerra;
  g.strokeStyle = "#24201b";
  g.lineWidth = 3;
  g.beginPath();
  g.ellipse(0, 0, 12, 22, 0, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  g.restore();

  g.strokeStyle = "#24201b";
  g.lineWidth = 13;
  g.beginPath();
  g.arc(24, -18, 42, -Math.PI * 0.75, Math.PI * 0.45);
  g.stroke();
  g.strokeStyle = tex.canYellow;
  g.lineWidth = 7;
  g.beginPath();
  g.arc(24, -18, 42, -Math.PI * 0.75, Math.PI * 0.45);
  g.stroke();

  g.fillStyle = tex.canYellow;
  g.strokeStyle = "#24201b";
  g.lineWidth = 4;
  g.beginPath();
  g.roundRect(-52, -40, 104, 88, 14);
  g.fill();
  g.stroke();

  g.fillStyle = "#faf6ec";
  g.fillRect(-50, -4, 100, 14);
  g.restore();
}

function drawFacelessGardenerArt(g: CanvasRenderingContext2D, tex: CollageAssets, qt: number) {
  const cx = 420;
  const cy = 620;

  let torsoLean = -0.06;
  let headTilt = -0.1;
  let bodyY = 0;
  let frontArmAng = 0.65;
  let backArmAng = -0.25;
  let canTilt = 0.05;
  let stepOffset = 0;

  if (qt < 2.2) {
    const u = easeInOutQuad(qt / 2.2);
    torsoLean = lerp(-0.04, -0.16, u) + Math.sin(qt * 3) * 0.02;
    headTilt = lerp(-0.06, -0.22, u);
    bodyY = Math.sin(qt * 3) * 4;
    frontArmAng = lerp(0.55, 1.05, u);
    backArmAng = lerp(-0.22, 0.35, u);
    canTilt = lerp(0.08, -0.18, u);
  } else if (qt < 5.1) {
    const pourIn = easeInOutQuad(clamp((qt - 2.2) / 0.45, 0, 1));
    const sway = Math.sin((qt - 2.2) * 3.8);
    torsoLean = lerp(-0.16, -0.24, pourIn) + sway * 0.03;
    headTilt = -0.24 + sway * 0.04;
    bodyY = Math.abs(sway) * 5;
    frontArmAng = 1.18 + sway * 0.07;
    backArmAng = 0.85 + sway * 0.05;
    canTilt = lerp(-0.18, -0.68, pourIn) + sway * 0.06;
  } else if (qt < 6.5) {
    const u = (qt - 5.1) / 1.4;
    const bounce = Math.abs(Math.sin(u * Math.PI * 2)) * 26;
    torsoLean = 0.08 + Math.sin(u * Math.PI * 2) * 0.05;
    headTilt = 0.16 + Math.sin(u * Math.PI * 2) * 0.06;
    bodyY = -bounce;
    frontArmAng = 0.45;
    backArmAng = -2.45 + Math.sin(u * Math.PI * 4) * 0.22;
    canTilt = 0.15;
    stepOffset = bounce * 0.3;
  } else {
    const u = qt - 6.5;
    torsoLean = 0.04 + Math.sin(u * 2.5) * 0.03;
    headTilt = 0.08 + Math.sin(u * 2.5 + 0.6) * 0.05;
    bodyY = Math.sin(u * 2.5) * 4;
    frontArmAng = 0.42 + Math.sin(u * 2.5) * 0.04;
    backArmAng = -0.35 + Math.sin(u * 2.5) * 0.08;
    canTilt = 0.12;
  }

  g.save();
  g.translate(cx, cy + bodyY);

  // Legs & boots
  g.save();
  g.translate(-22, 108);
  g.rotate(0.06);
  g.fillStyle = tex.overallsSage;
  g.strokeStyle = "#193831";
  g.lineWidth = 4;
  g.beginPath();
  g.roundRect(-28, 0, 56, 175, 18);
  g.fill();
  g.stroke();
  g.fillStyle = tex.bootsTerra;
  g.beginPath();
  g.roundRect(-48, 152, 82, 54, 16);
  g.fill();
  g.stroke();
  g.fillStyle = "#faf6ec";
  g.fillRect(-48, 194, 82, 12);
  g.restore();

  g.save();
  g.translate(28, 112 - stepOffset * 0.4);
  g.rotate(-0.08);
  g.fillStyle = tex.overallsSage;
  g.strokeStyle = "#193831";
  g.lineWidth = 4;
  g.beginPath();
  g.roundRect(-28, 0, 58, 178, 18);
  g.fill();
  g.stroke();
  g.fillStyle = tex.bootsTerra;
  g.beginPath();
  g.roundRect(-52, 155, 86, 54, 16);
  g.fill();
  g.stroke();
  g.fillStyle = "#faf6ec";
  g.fillRect(-52, 197, 86, 12);
  g.restore();

  // Torso
  g.save();
  g.translate(0, 115);
  g.rotate(torsoLean);

  g.save();
  g.translate(-38, -162);
  g.rotate(backArmAng);
  g.fillStyle = tex.shirtCream;
  g.strokeStyle = "#4a4035";
  g.lineWidth = 4;
  g.beginPath();
  g.roundRect(-21, -14, 42, 150, 18);
  g.fill();
  g.stroke();
  g.fillStyle = tex.skinPaper;
  g.beginPath();
  g.arc(0, 144, 21, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  g.restore();

  g.fillStyle = tex.shirtCream;
  g.strokeStyle = "#4a4035";
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(-64, -184);
  g.quadraticCurveTo(0, -200, 66, -180);
  g.lineTo(74, 16);
  g.quadraticCurveTo(0, 32, -72, 16);
  g.closePath();
  g.fill();
  g.stroke();

  g.fillStyle = tex.overallsSage;
  g.strokeStyle = "#193831";
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(-54, -108);
  g.lineTo(56, -108);
  g.lineTo(74, 16);
  g.quadraticCurveTo(0, 32, -72, 16);
  g.closePath();
  g.fill();
  g.stroke();
  g.fillRect(-44, -184, 20, 82);
  g.strokeRect(-44, -184, 20, 82);
  g.fillRect(24, -182, 20, 80);
  g.strokeRect(24, -182, 20, 80);
  g.fillStyle = "#e6be6c";
  g.beginPath();
  g.arc(-34, -102, 7, 0, Math.PI * 2);
  g.arc(34, -102, 7, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#2d6357";
  g.beginPath();
  g.roundRect(-34, -76, 68, 46, 10);
  g.fill();

  // Faceless head + wide straw sun hat
  g.save();
  g.translate(-4, -206);
  g.rotate(headTilt);
  g.fillStyle = tex.skinPaper;
  g.fillRect(-17, -18, 34, 40);
  g.strokeStyle = "#734f36";
  g.lineWidth = 3.5;
  g.beginPath();
  g.ellipse(0, -68, 60, 68, -0.04, 0, Math.PI * 2);
  g.fill();
  g.stroke();

  g.fillStyle = "rgba(255, 245, 210, 0.28)";
  g.beginPath();
  g.ellipse(-28, -68, 22, 46, 0.06, 0, Math.PI * 2);
  g.fill();

  g.fillStyle = "#3b2c26";
  g.beginPath();
  g.arc(36, -58, 32, -Math.PI * 0.4, Math.PI * 0.65);
  g.fill();

  g.save();
  g.translate(4, -112);
  g.rotate(0.08);
  g.fillStyle = tex.hatStraw;
  g.strokeStyle = "#5e4418";
  g.lineWidth = 4;
  g.beginPath();
  g.ellipse(0, 6, 118, 30, -0.05, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  g.beginPath();
  g.arc(0, 0, 64, Math.PI, 0);
  g.closePath();
  g.fill();
  g.stroke();
  g.fillStyle = tex.bootsTerra;
  g.fillRect(-63, -16, 126, 18);
  g.strokeRect(-63, -16, 126, 18);
  g.restore();
  g.restore();

  // Front arm holding watering can
  g.save();
  g.translate(34, -156);
  g.rotate(frontArmAng);
  g.fillStyle = tex.shirtCream;
  g.strokeStyle = "#4a4035";
  g.lineWidth = 4;
  g.beginPath();
  g.roundRect(-22, -14, 44, 152, 18);
  g.fill();
  g.stroke();
  g.fillStyle = tex.skinPaper;
  g.beginPath();
  g.arc(0, 146, 22, 0, Math.PI * 2);
  g.fill();
  g.stroke();

  g.save();
  g.translate(0, 150);
  g.rotate(-frontArmAng - torsoLean);
  drawWateringCan(g, tex, canTilt);
  g.restore();
  g.restore();

  g.restore();
  g.restore();
}

function drawFacelessGardenerWithStickerBorder(
  ctx: CanvasRenderingContext2D,
  tex: CollageAssets,
  frameIdx: number,
  qt: number
) {
  const charCtx = tex.charBuf.getContext("2d")!;
  const stickerCtx = tex.stickerBuf.getContext("2d")!;

  charCtx.clearRect(0, 0, tex.charBuf.width, tex.charBuf.height);
  drawFacelessGardenerArt(charCtx, tex, qt);

  stickerCtx.clearRect(0, 0, tex.stickerBuf.width, tex.stickerBuf.height);
  const borderR = 12;
  const dirs = 16;
  for (let i = 0; i < dirs; i++) {
    const a = (i / dirs) * Math.PI * 2;
    stickerCtx.drawImage(tex.charBuf, Math.cos(a) * borderR, Math.sin(a) * borderR);
  }
  stickerCtx.globalCompositeOperation = "source-in";
  stickerCtx.fillStyle = "#faf6ec";
  stickerCtx.fillRect(0, 0, tex.stickerBuf.width, tex.stickerBuf.height);
  stickerCtx.globalCompositeOperation = "source-over";

  const charBaseX = 760 - 420 + jitter(frameIdx, 100, 2.4);
  const charBaseY = 1320 - 620 + jitter(frameIdx, 101, 2.4);

  ctx.save();
  ctx.shadowColor = "rgba(20, 28, 22, 0.42)";
  ctx.shadowBlur = 18;
  ctx.shadowOffsetX = 6;
  ctx.shadowOffsetY = 9;
  ctx.drawImage(tex.stickerBuf, charBaseX, charBaseY);
  ctx.shadowColor = "transparent";
  ctx.drawImage(tex.charBuf, charBaseX, charBaseY);
  ctx.restore();
}

function drawWaterStream(ctx: CanvasRenderingContext2D, frameIdx: number, qt: number) {
  if (qt < 2.55 || qt > 5.15) return;
  const lean = qt >= 2.2 && qt < 5.2 ? easeInOutQuad(clamp((qt - 2.2) / 0.5, 0, 1)) : 0;
  const spout = { x: lerp(610, 515, lean), y: lerp(1165, 1085, lean) };
  const numDrops = 14;

  ctx.save();
  for (let i = 0; i < numDrops; i++) {
    const cycle = (qt * 2.2 + i / numDrops) % 1;
    const spread = (hash1(i * 41 + 7) - 0.5) * 95;
    const dx = -210 * cycle + spread * cycle;
    const dy = -25 * cycle + 340 * cycle * cycle;
    const x = spout.x + dx + jitter(frameIdx, 500 + i, 3);
    const y = spout.y + dy + jitter(frameIdx, 550 + i, 3);
    const angle = Math.atan2(680 * cycle - 25, -210 + spread) + Math.PI * 0.5;
    const sc = 0.7 + 0.5 * Math.sin(cycle * Math.PI);

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(sc, sc);
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.quadraticCurveTo(13, 4, 0, 14);
    ctx.quadraticCurveTo(-13, 4, 0, -18);
    ctx.closePath();
    ctx.strokeStyle = "#faf6ec";
    ctx.lineWidth = 4.5;
    ctx.stroke();
    ctx.fillStyle = i % 2 === 0 ? "#56cfe1" : "#90e0ef";
    ctx.fill();
    ctx.restore();
  }

  for (let s = 0; s < 5; s++) {
    const sx = 240 + s * 58 + jitter(frameIdx, 600 + s, 12);
    const sy = 1365 + jitter(frameIdx, 610 + s, 8);
    ctx.strokeStyle = "#faf6ec";
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx - 10, sy - 14);
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + 10, sy - 14);
    ctx.stroke();
  }
  ctx.restore();
}

function drawRedMarkerArrow(ctx: CanvasRenderingContext2D, frameIdx: number, qt: number) {
  ctx.save();
  const boil = (id: number, a: number) => jitter(frameIdx, 800 + id, a);
  const pulse = qt >= 3.2 && qt < 5.5 ? 1 + Math.sin(qt * 10) * 0.04 : 1;
  ctx.translate(220 + boil(1, 2.4), 925 + boil(2, 2.4));
  ctx.scale(pulse, pulse);

  for (let pass = 0; pass < 2; pass++) {
    ctx.strokeStyle = pass === 0 ? "#e62229" : "rgba(255, 78, 84, 0.72)";
    ctx.lineWidth = pass === 0 ? 12 : 5.5;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    const ox = pass * 2.5 + boil(10 + pass, 1.8);
    const oy = pass * -2 + boil(20 + pass, 1.8);

    ctx.beginPath();
    ctx.moveTo(-78 + ox, -120 + oy);
    ctx.bezierCurveTo(-90 + ox + boil(3, 4), -25 + oy + boil(4, 4), -35 + ox + boil(5, 4), 75 + oy + boil(6, 4), 46 + ox, 128 + oy);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-6 + ox + boil(7, 3), 124 + oy + boil(8, 3));
    ctx.lineTo(52 + ox, 132 + oy);
    ctx.lineTo(28 + ox + boil(9, 3), 76 + oy + boil(11, 3));
    ctx.stroke();

    ctx.lineWidth = 5.5;
    ctx.beginPath();
    ctx.moveTo(-98 + ox, -142 + oy);
    ctx.lineTo(-82 + ox, -128 + oy);
    ctx.moveTo(-60 + ox, -148 + oy);
    ctx.lineTo(-68 + ox, -130 + oy);
    ctx.stroke();
  }
  ctx.restore();
}

function drawFloatingEffects(ctx: CanvasRenderingContext2D, tex: CollageAssets, frameIdx: number, qt: number) {
  for (let i = 0; i < tex.floating.length; i++) {
    const p = tex.floating[i];
    if (qt < p.spawn) continue;
    const age = qt - p.spawn;
    if (p.kind === "butterfly") {
      const x = p.x0 + (p.vx || 0) * age + Math.sin(age * 4 + p.phase) * 35 + jitter(frameIdx, p.id, 3);
      const y = p.y0 + p.vy * age + Math.cos(age * 3.2 + p.phase) * 24 + jitter(frameIdx, p.id + 1, 3);
      if (y < -120) continue;
      const alpha = clamp(age / 0.25, 0, 1);
      const rot = Math.sin(age * 3 + p.phase) * 0.25;
      const flap = qt * 12 + p.phase;
      const wingScale = 0.35 + 0.65 * Math.abs(Math.sin(flap));
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.shadowColor = "rgba(0,0,0,0.32)";
      ctx.shadowBlur = 8;
      ctx.shadowOffsetX = 3;
      ctx.shadowOffsetY = 5;
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.scale(side * wingScale, 1);
        ctx.beginPath();
        ctx.ellipse(p.size * 0.58, -p.size * 0.28, p.size * 0.62, p.size * 0.44, -0.35, 0, Math.PI * 2);
        ctx.ellipse(p.size * 0.45, p.size * 0.32, p.size * 0.44, p.size * 0.34, 0.35, 0, Math.PI * 2);
        ctx.strokeStyle = "#faf6ec";
        ctx.lineWidth = 5;
        ctx.stroke();
        ctx.shadowColor = "transparent";
        ctx.fillStyle = tex.wrapping[p.patIdx % tex.wrapping.length];
        ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = "#24201b";
      ctx.beginPath();
      ctx.roundRect(-3.5, -p.size * 0.45, 7, p.size * 0.9, 3);
      ctx.fill();
      ctx.restore();
    } else {
      const x = p.x0 + Math.sin(age * (p.swayFreq || 1.5) + p.phase) * (p.swayAmp || 30) + jitter(frameIdx, p.id, 2.5);
      const y = p.y0 + p.vy * age + jitter(frameIdx, p.id + 1, 2.5);
      if (y > H + 60 || y < -100) continue;
      const rot = (p.rot0 || 0) + Math.sin(age * (p.swayFreq || 1.5) + p.phase) * 0.8;
      ctx.save();
      ctx.globalAlpha = 0.94;
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.shadowColor = "rgba(0,0,0,0.28)";
      ctx.shadowBlur = 6;
      ctx.shadowOffsetX = 2;
      ctx.shadowOffsetY = 4;
      ctx.beginPath();
      ctx.ellipse(0, 0, p.size * 0.55, p.size, 0, 0, Math.PI * 2);
      ctx.strokeStyle = "#faf6ec";
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.shadowColor = "transparent";
      ctx.fillStyle = tex.wrapping[p.patIdx % tex.wrapping.length];
      ctx.fill();
      ctx.restore();
    }
  }
}

function drawAtmosphere(ctx: CanvasRenderingContext2D, frameIdx: number) {
  const sunWash = ctx.createRadialGradient(260, 220, 60, 260, 220, 1150);
  sunWash.addColorStop(0, "rgba(255, 240, 190, 0.20)");
  sunWash.addColorStop(0.55, "rgba(255, 225, 160, 0.06)");
  sunWash.addColorStop(1, "rgba(20, 30, 22, 0.22)");
  ctx.fillStyle = sunWash;
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = "rgba(255, 250, 232, 0.35)";
  for (let i = 0; i < 16; i++) {
    const sx = hash2(frameIdx, 900 + i) * W;
    const sy = hash2(frameIdx, 950 + i) * H;
    const sr = 1.2 + hash2(frameIdx, 980 + i) * 2.2;
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function renderMixedCollageShowcase(
  targetCtx: CanvasRenderingContext2D,
  w: number,
  h: number,
  elapsedSec: number
) {
  const tex = getCollageAssets(targetCtx);
  const safeT = Number.isFinite(elapsedSec) ? elapsedSec : 0;
  const wrappedT = ((safeT % END) + END) % END;
  const frameIdx = Math.floor(wrappedT * FPS);
  const qt = frameIdx / FPS;

  targetCtx.save();
  targetCtx.clearRect(0, 0, w, h);
  const scale = Math.max(w / W, h / H);
  const dx = (w - W * scale) * 0.5;
  const dy = (h - H * scale) * 0.5;
  targetCtx.translate(dx, dy);
  targetCtx.scale(scale, scale);

  drawSkyAndBackdrop(targetCtx, tex, frameIdx, qt);
  drawGardenBedAndPlants(targetCtx, tex, frameIdx, qt);
  drawFacelessGardenerWithStickerBorder(targetCtx, tex, frameIdx, qt);
  drawWaterStream(targetCtx, frameIdx, qt);
  drawFloatingEffects(targetCtx, tex, frameIdx, qt);
  drawRedMarkerArrow(targetCtx, frameIdx, qt);
  drawAtmosphere(targetCtx, frameIdx);
  targetCtx.restore();
}

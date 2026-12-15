const W = 1080;
const H = 1920;
const END = 8;

const FONT_SERIF = 'Georgia, "Times New Roman", Times, serif';
const FONT_SANS = '"Helvetica Neue", Arial, sans-serif';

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

function easeOutCubic(t: number): number {
  const u = 1 - clamp(t, 0, 1);
  return 1 - u * u * u;
}

function easeInOutCubic(t: number): number {
  const x = clamp(t, 0, 1);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function easeOutBack(t: number): number {
  const x = clamp(t, 0, 1);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

interface LeafItem {
  spawn: number;
  dur: number;
  x0: number;
  y0: number;
  vx: number;
  vy: number;
  swayAmp: number;
  swayFreq: number;
  rot0: number;
  vrot: number;
  scale: number;
  accent: string;
}

const AIR_CURVE = [
  0.22, 0.25, 0.31, 0.29, 0.42, 0.51, 0.58, 0.67, 0.78, 0.86, 0.94,
];

let cachedPaperPattern: CanvasPattern | null = null;
let cachedLeaves: LeafItem[] | null = null;

function getLeaves(): LeafItem[] {
  if (cachedLeaves) return cachedLeaves;
  const rng = mulberry32(202619);
  // Advance rng identically to initAssets pattern loop? No, separate seed offset or identical order!
  // Let's preserve exact rng sequence if we build both together in getAssets.
  const leaves: LeafItem[] = [];
  for (let i = 0; i < 14; i++) {
    leaves.push({
      spawn: 3.78 + (i / 14) * 1.45,
      dur: 1.75 + rng() * 0.65,
      x0: 210 + rng() * 220,
      y0: 660 + rng() * 260,
      vx: 260 + rng() * 240,
      vy: -110 - rng() * 140,
      swayAmp: 26 + rng() * 34,
      swayFreq: 2.8 + rng() * 2.4,
      rot0: (rng() - 0.5) * 1.4,
      vrot: (rng() - 0.5) * 2.2,
      scale: 0.75 + rng() * 0.55,
      accent: i % 4 === 0 ? "#1e3a8a" : i % 5 === 0 ? "#b91c1c" : "#1c1917",
    });
  }
  cachedLeaves = leaves;
  return cachedLeaves;
}

function getPaperPattern(ctx: CanvasRenderingContext2D): CanvasPattern | null {
  if (typeof document === "undefined") return null;
  if (cachedPaperPattern) return cachedPaperPattern;

  const oc = document.createElement("canvas");
  oc.width = 256;
  oc.height = 256;
  const g = oc.getContext("2d");
  if (!g) return null;

  const rng = mulberry32(202619);

  g.fillStyle = "#f4efe6";
  g.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 65; i++) {
    g.fillStyle = rng() > 0.5 ? "#fcf9f2" : "#e8dfd1";
    g.globalAlpha = 0.22;
    g.beginPath();
    g.arc(rng() * 256, rng() * 256, 10 + rng() * 24, 0, Math.PI * 2);
    g.fill();
  }

  for (let i = 0; i < 950; i++) {
    g.fillStyle =
      rng() > 0.5 ? "rgba(28,25,23,0.05)" : "rgba(255,255,255,0.12)";
    g.fillRect(rng() * 256, rng() * 256, 1.5, 1.5);
  }

  g.strokeStyle = "rgba(120, 113, 108, 0.09)";
  g.lineWidth = 0.7;
  for (let i = 0; i < 110; i++) {
    const x = rng() * 256;
    const y = rng() * 256;
    const a = rng() * Math.PI * 2;
    const l = 4 + rng() * 11;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    g.stroke();
  }
  g.globalAlpha = 1;

  if (!cachedLeaves) {
    const leaves: LeafItem[] = [];
    for (let i = 0; i < 14; i++) {
      leaves.push({
        spawn: 3.78 + (i / 14) * 1.45,
        dur: 1.75 + rng() * 0.65,
        x0: 210 + rng() * 220,
        y0: 660 + rng() * 260,
        vx: 260 + rng() * 240,
        vy: -110 - rng() * 140,
        swayAmp: 26 + rng() * 34,
        swayFreq: 2.8 + rng() * 2.4,
        rot0: (rng() - 0.5) * 1.4,
        vrot: (rng() - 0.5) * 2.2,
        scale: 0.75 + rng() * 0.55,
        accent: i % 4 === 0 ? "#1e3a8a" : i % 5 === 0 ? "#b91c1c" : "#1c1917",
      });
    }
    cachedLeaves = leaves;
  }

  cachedPaperPattern = ctx.createPattern(oc, "repeat");
  return cachedPaperPattern;
}

function drawDoubleRule(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  progress = 1,
  thickTop = true
) {
  const curW = w * clamp(progress, 0, 1);
  if (curW <= 1) return;
  ctx.save();
  ctx.strokeStyle = "#1c1917";
  ctx.lineWidth = thickTop ? 4.5 : 1.5;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + curW, y);
  ctx.stroke();

  ctx.lineWidth = thickTop ? 1.5 : 4.5;
  ctx.beginPath();
  ctx.moveTo(x, y + 8);
  ctx.lineTo(x + curW, y + 8);
  ctx.stroke();
  ctx.restore();
}

function drawFakeEditorialLines(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  count: number,
  lineH = 22,
  seed = 1
) {
  const rng = mulberry32(seed);
  ctx.save();
  ctx.fillStyle = "rgba(28, 25, 23, 0.30)";
  for (let i = 0; i < count; i++) {
    const ly = y + i * lineH;
    const isLast = (i + 1) % 4 === 0;
    const lw = isLast
      ? w * (0.45 + rng() * 0.35)
      : w * (0.94 + rng() * 0.06);
    ctx.fillRect(x, ly, lw, 6.5);
  }
  ctx.restore();
}

function drawEngravedUrbanTree(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  revealU: number
) {
  ctx.save();
  ctx.fillStyle = "#fcf9f2";
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = "#1c1917";
  ctx.lineWidth = 2.5;
  ctx.strokeRect(x, y, w, h);

  ctx.strokeStyle = "#78716c";
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 8, y + 8, w - 16, h - 16);

  const revH = h * clamp(revealU, 0, 1);
  ctx.beginPath();
  ctx.rect(x + 9, y + h - revH, w - 18, revH);
  ctx.clip();

  ctx.strokeStyle = "rgba(120, 113, 108, 0.25)";
  ctx.lineWidth = 1;
  for (let sy = y + 24; sy < y + h - 160; sy += 9) {
    ctx.beginPath();
    ctx.moveTo(x + 18, sy);
    ctx.lineTo(x + w - 18, sy);
    ctx.stroke();
  }

  const buildings = [
    { bx: x + 24, bw: 72, bh: 215 },
    { bx: x + 104, bw: 84, bh: 280 },
    { bx: x + 280, bw: 78, bh: 250 },
    { bx: x + 364, bw: 72, bh: 195 },
  ];
  for (let i = 0; i < buildings.length; i++) {
    const b = buildings[i];
    const by = y + h - 42 - b.bh;
    ctx.fillStyle = "#f4efe6";
    ctx.fillRect(b.bx, by, b.bw, b.bh);
    ctx.strokeStyle = "#1c1917";
    ctx.lineWidth = 2;
    ctx.strokeRect(b.bx, by, b.bw, b.bh);

    ctx.strokeStyle = "rgba(28, 25, 23, 0.42)";
    ctx.lineWidth = 1.1;
    for (let hx = b.bx + b.bw * 0.45; hx < b.bx + b.bw - 3; hx += 6) {
      ctx.beginPath();
      ctx.moveTo(hx, by + 2);
      ctx.lineTo(hx, by + b.bh - 2);
      ctx.stroke();
    }
    ctx.fillStyle = "#1c1917";
    for (let wy = by + 16; wy < by + b.bh - 20; wy += 22) {
      for (let wx = b.bx + 10; wx < b.bx + b.bw * 0.42; wx += 14) {
        ctx.fillRect(wx, wy, 7, 10);
      }
    }
  }

  ctx.strokeStyle = "rgba(30, 58, 138, 0.55)";
  ctx.lineWidth = 2;
  for (let k = 0; k < 3; k++) {
    const wy = y + 115 + k * 46;
    ctx.beginPath();
    ctx.moveTo(x + 26, wy + 18);
    ctx.bezierCurveTo(
      x + 120,
      wy - 24,
      x + 290,
      wy + 34,
      x + w - 26,
      wy - 12
    );
    ctx.stroke();
  }

  const tx = x + w * 0.5;
  const base = y + h - 42;

  ctx.fillStyle = "#fcf9f2";
  ctx.strokeStyle = "#1c1917";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(tx - 24, base);
  ctx.quadraticCurveTo(tx - 14, base - 95, tx - 12, base - 190);
  ctx.lineTo(tx + 12, base - 190);
  ctx.quadraticCurveTo(tx + 14, base - 95, tx + 26, base);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = "rgba(28, 25, 23, 0.65)";
  ctx.lineWidth = 1.4;
  for (let hx = tx - 2; hx <= tx + 16; hx += 4.5) {
    ctx.beginPath();
    ctx.moveTo(hx, base - 185);
    ctx.lineTo(hx + 3, base - 4);
    ctx.stroke();
  }

  const clusters = [
    { cx: tx - 86, cy: base - 235, r: 66 },
    { cx: tx + 86, cy: base - 230, r: 64 },
    { cx: tx - 48, cy: base - 305, r: 74 },
    { cx: tx + 52, cy: base - 300, r: 72 },
    { cx: tx, cy: base - 255, r: 84 },
    { cx: tx, cy: base - 345, r: 66 },
  ];

  for (let i = 0; i < clusters.length; i++) {
    const c = clusters[i];
    ctx.save();
    ctx.fillStyle = "#fcf9f2";
    ctx.strokeStyle = "#1c1917";
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(c.cx, c.cy, c.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.clip();
    ctx.strokeStyle = "rgba(28, 25, 23, 0.45)";
    ctx.lineWidth = 1.25;
    for (let d = -c.r * 1.4; d <= c.r * 1.4; d += 7.5) {
      ctx.beginPath();
      ctx.moveTo(c.cx + d, c.cy - c.r);
      ctx.lineTo(c.cx + d - c.r * 0.9, c.cy + c.r);
      ctx.stroke();
    }
    ctx.strokeStyle = "rgba(28, 25, 23, 0.34)";
    for (let d = -c.r * 0.2; d <= c.r * 1.6; d += 8.5) {
      ctx.beginPath();
      ctx.moveTo(c.cx + d - c.r, c.cy - c.r * 0.3);
      ctx.lineTo(c.cx + d + c.r * 0.6, c.cy + c.r * 1.1);
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.strokeStyle = "#1c1917";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x + 18, base);
  ctx.lineTo(x + w - 18, base);
  ctx.stroke();

  ctx.restore();
}

function drawEditorialDataChart(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  t: number
) {
  ctx.save();
  ctx.fillStyle = "#fcf9f2";
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = "#1c1917";
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, h);

  ctx.fillStyle = "#1c1917";
  ctx.font = `700 20px ${FONT_SANS}`;
  ctx.textAlign = "left";
  ctx.fillText("INDEKS UDARA BERSIH", x + 22, y + 38);

  const yrU = easeOutCubic(clamp((t - 2.45) / 0.55, 0, 1));
  ctx.save();
  ctx.globalAlpha = 0.2 + 0.8 * yrU;
  ctx.fillStyle = "#1e3a8a";
  ctx.font = `700 66px ${FONT_SERIF}`;
  ctx.textAlign = "right";
  ctx.fillText("2026", x + w - 22, y + 66);
  ctx.restore();

  const gx = x + 28;
  const gy = y + 92;
  const gw = w - 56;
  const gh = 215;

  ctx.strokeStyle = "rgba(120, 113, 108, 0.35)";
  ctx.lineWidth = 1;
  for (let r = 0; r <= 4; r++) {
    const ry = gy + (gh * r) / 4;
    ctx.beginPath();
    ctx.moveTo(gx, ry);
    ctx.lineTo(gx + gw, ry);
    ctx.stroke();
  }

  const curveU = easeInOutCubic(clamp((t - 2.5) / 1.25, 0, 1));
  const maxSeg = curveU * (AIR_CURVE.length - 1);
  const pts: [number, number][] = [];
  for (let i = 0; i <= Math.floor(maxSeg); i++) {
    const px = gx + (i / (AIR_CURVE.length - 1)) * gw;
    const py = gy + gh - AIR_CURVE[i] * gh;
    pts.push([px, py]);
  }
  const f = maxSeg - Math.floor(maxSeg);
  const idx = Math.floor(maxSeg);
  if (idx < AIR_CURVE.length - 1 && f > 0.001) {
    const px = gx + (maxSeg / (AIR_CURVE.length - 1)) * gw;
    const py = gy + gh - lerp(AIR_CURVE[idx], AIR_CURVE[idx + 1], f) * gh;
    pts.push([px, py]);
  }

  if (pts.length >= 2) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(pts[0][0], gy + gh);
    for (const [px, py] of pts) ctx.lineTo(px, py);
    ctx.lineTo(pts[pts.length - 1][0], gy + gh);
    ctx.closePath();
    ctx.clip();

    ctx.strokeStyle = "rgba(185, 28, 28, 0.22)";
    ctx.lineWidth = 1.5;
    for (let d = gx - gh; d < gx + gw + gh; d += 10) {
      ctx.beginPath();
      ctx.moveTo(d, gy + gh);
      ctx.lineTo(d + gh, gy);
      ctx.stroke();
    }
    ctx.restore();

    ctx.strokeStyle = "#b91c1c";
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.stroke();

    const [lx, ly] = pts[pts.length - 1];
    ctx.fillStyle = "#b91c1c";
    ctx.beginPath();
    ctx.arc(lx, ly, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#fcf9f2";
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }

  ctx.fillStyle = "#78716c";
  ctx.font = `600 17px ${FONT_SANS}`;
  ctx.textAlign = "left";
  ctx.fillText("2020", gx, gy + gh + 24);
  ctx.textAlign = "center";
  ctx.fillText("2023", gx + gw * 0.5, gy + gh + 24);
  ctx.textAlign = "right";
  ctx.fillText("2026", gx + gw, gy + gh + 24);

  const blueU = easeOutCubic(clamp((t - 2.9) / 0.75, 0, 1));
  const bx = x + 22;
  const by = y + 356;
  const bw = w - 44;
  const bh = 112;

  ctx.save();
  ctx.strokeStyle = "#1e3a8a";
  ctx.lineWidth = 2;
  ctx.strokeRect(bx, by, bw, bh);

  ctx.fillStyle = "#1e3a8a";
  ctx.fillRect(bx, by, bw * blueU, bh);

  if (blueU > 0.25) {
    ctx.globalAlpha = clamp((blueU - 0.25) / 0.4, 0, 1);
    ctx.fillStyle = "#fcf9f2";
    ctx.font = `700 40px ${FONT_SERIF}`;
    ctx.textAlign = "left";
    ctx.fillText("+38% BERSIH", bx + 18, by + 54);

    ctx.font = `600 18px ${FONT_SANS}`;
    ctx.fillStyle = "#dbeafe";
    ctx.fillText("KORIDOR POHON PERKOTAAN", bx + 18, by + 88);
  }
  ctx.restore();

  ctx.restore();
}

function drawEngravedLeaf(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rot: number,
  scale: number,
  col: string,
  alpha: number
) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(scale, scale);

  ctx.shadowColor = "rgba(28, 25, 23, 0.20)";
  ctx.shadowBlur = 10;
  ctx.shadowOffsetX = 4;
  ctx.shadowOffsetY = 6;

  ctx.fillStyle = "#fcf9f2";
  ctx.strokeStyle = col;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-28, 0);
  ctx.quadraticCurveTo(0, -22, 30, 0);
  ctx.quadraticCurveTo(0, 22, -28, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.shadowColor = "transparent";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-28, 0);
  ctx.lineTo(28, 0);
  for (let vx = -14; vx <= 14; vx += 7) {
    ctx.moveTo(vx, 0);
    ctx.lineTo(vx + 6, -8);
    ctx.moveTo(vx, 0);
    ctx.lineTo(vx + 6, 8);
  }
  ctx.stroke();
  ctx.restore();
}

function drawRedStamp(ctx: CanvasRenderingContext2D, t: number) {
  if (t < 4.45) return;

  let mix = 0;
  if (t < 4.72) {
    mix = easeOutCubic((t - 4.45) / 0.27);
  } else if (t < 6.4) {
    mix = 1;
  } else {
    mix = 1 - smoothstep((t - 6.4) / 0.55);
  }
  if (mix <= 0.01) return;

  const sc = t < 4.72 ? lerp(1.65, 1.0, mix) : 1.0;
  const alpha = clamp(mix * 1.4, 0, 0.92);

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(888, 1712);
  ctx.rotate(-0.2);
  ctx.scale(sc, sc);

  ctx.strokeStyle = "#b91c1c";
  ctx.lineWidth = 5.5;
  ctx.beginPath();
  ctx.arc(0, 0, 98, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(0, 0, 86, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, 50, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = "#b91c1c";
  ctx.fillRect(-92, -20, 184, 40);
  ctx.fillStyle = "#fcf9f2";
  ctx.font = `800 20px ${FONT_SANS}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("TERVERIFIKASI", 0, 1);

  ctx.fillStyle = "#b91c1c";
  ctx.font = `700 14.5px ${FONT_SERIF}`;
  ctx.fillText("★ EDISI MINGGU ★", 0, -62);
  ctx.fillText("KOTA HIJAU 2026", 0, 64);

  ctx.restore();
}

export function renderEditorialShowcase(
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

  const paperPattern = getPaperPattern(targetCtx);
  const leaves = getLeaves();

  let foldAmount = 0;
  if (wrappedT < 0.85) {
    foldAmount = 1 - easeOutCubic(wrappedT / 0.85);
  } else if (wrappedT > 6.45) {
    foldAmount = easeInOutCubic((wrappedT - 6.45) / 1.55);
  }

  targetCtx.fillStyle = "#292524";
  targetCtx.fillRect(0, 0, W, H);

  targetCtx.save();
  const pageScaleX = lerp(1.0, 0.94, foldAmount);
  const pageScaleY = lerp(1.0, 0.965, foldAmount);
  const pageShiftX = foldAmount * 22;
  targetCtx.translate(W * 0.5 + pageShiftX, H * 0.5);
  targetCtx.scale(pageScaleX, pageScaleY);
  targetCtx.translate(-W * 0.5, -H * 0.5);

  targetCtx.shadowColor = "rgba(0, 0, 0, 0.45)";
  targetCtx.shadowBlur = 40;
  targetCtx.shadowOffsetX = 12;
  targetCtx.shadowOffsetY = 16;
  targetCtx.fillStyle = paperPattern || "#f4efe6";
  targetCtx.fillRect(0, 0, W, H);
  targetCtx.shadowColor = "transparent";

  const M = 68;
  const innerW = W - M * 2;
  const ruleProg = easeOutCubic(clamp((wrappedT + 0.25) / 1.25, 0, 1));

  drawDoubleRule(targetCtx, M, 78, innerW, ruleProg, true);

  targetCtx.fillStyle = "#78716c";
  targetCtx.font = `700 21px ${FONT_SANS}`;
  targetCtx.textAlign = "left";
  targetCtx.fillText("MINGGU, 2026  •  NO. 042", M, 120);
  targetCtx.textAlign = "right";
  targetCtx.fillText("LAPORAN KHUSUS EKOLOGI KOTA", W - M, 120);

  targetCtx.fillStyle = "#1c1917";
  targetCtx.font = `700 104px ${FONT_SERIF}`;
  targetCtx.textAlign = "center";
  targetCtx.fillText("EDISI KHUSUS", W * 0.5, 224);

  drawDoubleRule(targetCtx, M, 256, innerW, ruleProg, false);

  targetCtx.fillStyle = "#1c1917";
  targetCtx.font = `700 50px ${FONT_SERIF}`;
  targetCtx.textAlign = "left";
  targetCtx.fillText("Bagaimana Kota Menyaring", M, 344);
  const redPhrase = "Udara Bersih";
  targetCtx.fillStyle = "#b91c1c";
  targetCtx.fillText(redPhrase, M, 408);
  const redPhraseW = targetCtx.measureText(redPhrase).width;
  targetCtx.fillStyle = "#1c1917";
  targetCtx.fillText("Lewat Kanopi Hijau", M + redPhraseW + 16, 408);

  targetCtx.strokeStyle = "#78716c";
  targetCtx.lineWidth = 1.5;
  targetCtx.beginPath();
  targetCtx.moveTo(M, 438);
  targetCtx.lineTo(M + innerW * ruleProg, 438);
  targetCtx.stroke();

  const colGap = 38;
  const colW = (innerW - colGap) / 2;
  const colLeftX = M;
  const colRightX = M + colW + colGap;
  const topBodyY = 472;

  targetCtx.strokeStyle = "#78716c";
  targetCtx.lineWidth = 1.5;
  targetCtx.beginPath();
  targetCtx.moveTo(M + colW + colGap / 2, topBodyY);
  targetCtx.lineTo(M + colW + colGap / 2, 1345);
  targetCtx.stroke();

  const treeReveal = easeOutCubic(clamp((wrappedT + 0.35) / 2.25, 0, 1));
  drawEngravedUrbanTree(targetCtx, colLeftX, topBodyY, colW, 560, treeReveal);

  targetCtx.fillStyle = "#78716c";
  targetCtx.font = `italic 18px ${FONT_SERIF}`;
  targetCtx.textAlign = "left";
  targetCtx.fillText(
    "Gbr. 1 — Kanopi pohon menyaring partikel kota.",
    colLeftX,
    topBodyY + 592
  );

  targetCtx.fillStyle = "#1c1917";
  targetCtx.font = `700 68px ${FONT_SERIF}`;
  targetCtx.fillText("K", colLeftX, topBodyY + 678);
  drawFakeEditorialLines(
    targetCtx,
    colLeftX + 62,
    topBodyY + 626,
    colW - 62,
    3,
    24,
    101
  );
  drawFakeEditorialLines(targetCtx, colLeftX, topBodyY + 700, colW, 7, 24, 102);

  drawEditorialDataChart(targetCtx, colRightX, topBodyY, colW, 494, wrappedT);
  drawFakeEditorialLines(
    targetCtx,
    colRightX,
    topBodyY + 528,
    colW,
    14,
    24,
    203
  );

  drawDoubleRule(targetCtx, M, 1372, innerW, ruleProg, true);

  let liftMix = 0;
  if (wrappedT >= 3.75 && wrappedT < 4.35) {
    liftMix = easeOutBack((wrappedT - 3.75) / 0.6);
  } else if (wrappedT >= 4.35 && wrappedT < 6.1) {
    liftMix = 1;
  } else if (wrappedT >= 6.1 && wrappedT < 6.65) {
    liftMix = 1 - easeInOutCubic((wrappedT - 6.1) / 0.55);
  }

  const clipX = M;
  const clipY = 1418;
  const clipW = innerW;
  const clipH = 385;

  targetCtx.save();
  targetCtx.translate(clipX + clipW / 2, clipY + clipH / 2);
  targetCtx.rotate(-0.022 * clamp(liftMix, 0, 1.1));
  targetCtx.scale(
    1 + 0.055 * clamp(liftMix, 0, 1.1),
    1 + 0.055 * clamp(liftMix, 0, 1.1)
  );
  targetCtx.translate(-clipW / 2, -clipH / 2);

  if (liftMix > 0.02) {
    targetCtx.shadowColor = `rgba(28, 25, 23, ${0.26 * clamp(liftMix, 0, 1)})`;
    targetCtx.shadowBlur = 32 * clamp(liftMix, 0, 1);
    targetCtx.shadowOffsetX = 10 * clamp(liftMix, 0, 1);
    targetCtx.shadowOffsetY = 18 * clamp(liftMix, 0, 1);
  }

  targetCtx.fillStyle = "#fcf9f2";
  targetCtx.fillRect(0, 0, clipW, clipH);
  targetCtx.shadowColor = "transparent";

  targetCtx.strokeStyle = "#1c1917";
  targetCtx.lineWidth = 2.5;
  targetCtx.setLineDash([12, 8]);
  targetCtx.strokeRect(0, 0, clipW, clipH);
  targetCtx.setLineDash([]);

  targetCtx.fillStyle = "#b91c1c";
  targetCtx.font = `700 22px ${FONT_SANS}`;
  targetCtx.textAlign = "left";
  targetCtx.fillText("KUTIPAN UTAMA  •  ARSIP KOTA", 36, 52);

  targetCtx.fillStyle = "#1c1917";
  targetCtx.font = `italic 700 40px ${FONT_SERIF}`;
  targetCtx.fillText("“Satu koridor pohon mampu menurunkan", 36, 114);
  targetCtx.fillText("partikel debu kota hingga 38 persen.”", 36, 166);

  drawFakeEditorialLines(targetCtx, 36, 212, 410, 6, 24, 301);
  drawFakeEditorialLines(targetCtx, 486, 212, 410, 6, 24, 302);
  targetCtx.restore();

  for (let i = 0; i < leaves.length; i++) {
    const lf = leaves[i];
    const age = wrappedT - lf.spawn;
    if (age <= 0 || age >= lf.dur) continue;
    const u = age / lf.dur;
    const lx = lf.x0 + lf.vx * age;
    const ly = lf.y0 + lf.vy * age + Math.sin(age * lf.swayFreq + i) * lf.swayAmp;
    const rot = lf.rot0 + lf.vrot * age;
    const alpha = u < 0.14 ? u / 0.14 : u > 0.78 ? (1 - u) / 0.22 : 1;
    drawEngravedLeaf(
      targetCtx,
      lx,
      ly,
      rot,
      lf.scale,
      lf.accent,
      clamp(alpha, 0, 1)
    );
  }

  drawRedStamp(targetCtx, wrappedT);

  if (foldAmount > 0.01) {
    const crease = targetCtx.createLinearGradient(
      W * 0.5 - 90,
      0,
      W * 0.5 + 90,
      0
    );
    crease.addColorStop(0, "rgba(28, 25, 23, 0)");
    crease.addColorStop(0.5, `rgba(28, 25, 23, ${0.24 * foldAmount})`);
    crease.addColorStop(1, "rgba(28, 25, 23, 0)");
    targetCtx.fillStyle = crease;
    targetCtx.fillRect(W * 0.5 - 90, 0, 180, H);
  }

  targetCtx.restore();
  targetCtx.restore();
}

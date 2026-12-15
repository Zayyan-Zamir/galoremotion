const W = 1080;
const H = 1920;
const CX = 540;
const CY = 920;
const END = 8;
const TAU = Math.PI * 2;

interface StarItem {
  x: number;
  y: number;
  r: number;
  baseAlpha: number;
  twinkleFreq: number;
  twinklePhase: number;
  tintCyan: boolean;
}

interface OrbitParticle {
  radius: number;
  baseAngle: number;
  turnsPerLoop: number;
  size: number;
  isPlasma: boolean;
  eccentricity: number;
}

interface FuturistikData {
  stars: StarItem[];
  orbitParticles: OrbitParticle[];
  icoRawVerts: [number, number, number][];
  icoFaces: [number, number, number][];
  icoEdges: [number, number][];
  octVerts: [number, number, number][];
  octEdges: [number, number][];
}

function hash(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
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

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothstep(e0: number, e1: number, x: number): number {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

function easeOutCubic(x: number): number {
  return 1 - Math.pow(1 - clamp(x, 0, 1), 3);
}

function easeInOutCubic(x: number): number {
  const t = clamp(x, 0, 1);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function easeOutBack(x: number): number {
  const t = clamp(x, 0, 1);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function mixColor(hexA: string, hexB: string, f: number, alpha = 1): string {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  const r = Math.round(lerp(a[0], b[0], f));
  const g = Math.round(lerp(a[1], b[1], f));
  const bl = Math.round(lerp(a[2], b[2], f));
  return `rgba(${r},${g},${bl},${alpha.toFixed(3)})`;
}

let cachedData: FuturistikData | null = null;

function getFuturistikData(): FuturistikData {
  if (cachedData) return cachedData;

  const stars: StarItem[] = [];
  const starRng = mulberry32(20261216);
  for (let i = 0; i < 150; i++) {
    stars.push({
      x: starRng() * W,
      y: starRng() * H,
      r: 0.7 + starRng() * 1.9,
      baseAlpha: 0.15 + starRng() * 0.55,
      twinkleFreq: 1 + Math.floor(starRng() * 3),
      twinklePhase: starRng() * TAU,
      tintCyan: starRng() > 0.78
    });
  }

  const orbitParticles: OrbitParticle[] = [];
  const pRng = mulberry32(990812);
  for (let i = 0; i < 56; i++) {
    const radius = 155 + pRng() * 330;
    const baseAngle = pRng() * TAU;
    const turnsPerLoop = (pRng() > 0.5 ? 1 : -1) * (1 + Math.floor(pRng() * 3));
    const size = 1.8 + pRng() * 3.2;
    const isPlasma = pRng() > 0.72;
    const eccentricity = 0.92 + pRng() * 0.16;
    pRng(); // consume unused tilt to keep identical sequence
    orbitParticles.push({
      radius,
      baseAngle,
      turnsPerLoop,
      size,
      isPlasma,
      eccentricity
    });
  }

  const PHI = (1 + Math.sqrt(5)) / 2;
  const icoRawVerts: [number, number, number][] = (
    [
      [-1, PHI, 0],
      [1, PHI, 0],
      [-1, -PHI, 0],
      [1, -PHI, 0],
      [0, -1, PHI],
      [0, 1, PHI],
      [0, -1, -PHI],
      [0, 1, -PHI],
      [PHI, 0, -1],
      [PHI, 0, 1],
      [-PHI, 0, -1],
      [-PHI, 0, 1]
    ] as [number, number, number][]
  ).map((v) => {
    const len = Math.hypot(v[0], v[1], v[2]);
    return [v[0] / len, v[1] / len, v[2] / len];
  });

  const icoFaces: [number, number, number][] = [
    [0, 11, 5],
    [0, 5, 1],
    [0, 1, 7],
    [0, 7, 10],
    [0, 10, 11],
    [1, 5, 9],
    [5, 11, 4],
    [11, 10, 2],
    [10, 7, 6],
    [7, 1, 8],
    [3, 9, 4],
    [3, 4, 2],
    [3, 2, 6],
    [3, 6, 8],
    [3, 8, 9],
    [4, 9, 5],
    [2, 4, 11],
    [6, 2, 10],
    [8, 6, 7],
    [9, 8, 1]
  ];

  const icoEdges: [number, number][] = [];
  const seen = new Set<string>();
  for (const f of icoFaces) {
    for (let i = 0; i < 3; i++) {
      const a = f[i];
      const b = f[(i + 1) % 3];
      const key = a < b ? `${a}_${b}` : `${b}_${a}`;
      if (!seen.has(key)) {
        seen.add(key);
        icoEdges.push([a, b]);
      }
    }
  }

  const octVerts: [number, number, number][] = [
    [1, 0, 0],
    [-1, 0, 0],
    [0, 1, 0],
    [0, -1, 0],
    [0, 0, 1],
    [0, 0, -1]
  ];
  const octEdges: [number, number][] = [
    [0, 2],
    [0, 3],
    [0, 4],
    [0, 5],
    [1, 2],
    [1, 3],
    [1, 4],
    [1, 5],
    [2, 4],
    [4, 3],
    [3, 5],
    [5, 2]
  ];

  cachedData = {
    stars,
    orbitParticles,
    icoRawVerts,
    icoFaces,
    icoEdges,
    octVerts,
    octEdges
  };
  return cachedData;
}

function project3D(
  pt: [number, number, number],
  rx: number,
  ry: number,
  rz: number,
  scale: number,
  cx: number,
  cy: number
): { x: number; y: number; z: number; persp: number } {
  const [x, y, z] = pt;
  const y1 = y * Math.cos(rx) - z * Math.sin(rx);
  const z1 = y * Math.sin(rx) + z * Math.cos(rx);
  const x2 = x * Math.cos(ry) + z1 * Math.sin(ry);
  const z2 = -x * Math.sin(ry) + z1 * Math.cos(ry);
  const x3 = x2 * Math.cos(rz) - y1 * Math.sin(rz);
  const y3 = x2 * Math.sin(rz) + y1 * Math.cos(rz);

  const fov = 4.2;
  const persp = fov / (fov + z2);
  return {
    x: cx + x3 * scale * persp,
    y: cy + y3 * scale * persp,
    z: z2,
    persp
  };
}

interface RingState {
  r1: number;
  r2: number;
  r3: number;
  lockFactor: number;
  surge: number;
}

function getRingAngles(t: number): RingState {
  const phase = t / END;
  const lockIn = smoothstep(2.15, 2.65, t);
  const lockOut = smoothstep(3.45, 4.15, t);
  const lockFactor = lockIn * (1 - lockOut);

  const surge = smoothstep(3.4, 4.0, t) * (1 - smoothstep(6.0, 7.2, t));

  const raw1 = phase * TAU * 2 + Math.sin(phase * TAU) * 0.25 * surge;
  const raw2 = -phase * TAU * 3 - Math.sin(phase * TAU) * 0.35 * surge;
  const raw3 = phase * TAU * 1 + Math.sin(phase * TAU * 2) * 0.18 * surge;

  const snap1 = Math.round(raw1 / (Math.PI / 2)) * (Math.PI / 2);
  const snap2 = Math.round(raw2 / (Math.PI / 2)) * (Math.PI / 2);
  const snap3 = Math.round(raw3 / (Math.PI / 2)) * (Math.PI / 2);

  return {
    r1: lerp(raw1, snap1, lockFactor),
    r2: lerp(raw2, snap2, lockFactor),
    r3: lerp(raw3, snap3, lockFactor),
    lockFactor,
    surge
  };
}

function drawBackgroundAndGrid(
  ctx: CanvasRenderingContext2D,
  stars: StarItem[],
  t: number,
  plasmaMix: number
): void {
  const bgGrad = ctx.createRadialGradient(CX, CY, 60, CX, CY, 1180);
  bgGrad.addColorStop(0, mixColor("#111827", "#1D1726", plasmaMix * 0.55));
  bgGrad.addColorStop(0.55, "#0C1220");
  bgGrad.addColorStop(1, "#090D16");
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  const phase = (t / END) * TAU;
  for (let i = 0; i < stars.length; i++) {
    const s = stars[i];
    const tw = 0.65 + 0.35 * Math.sin(phase * s.twinkleFreq + s.twinklePhase);
    const a = s.baseAlpha * tw;
    ctx.fillStyle = s.tintCyan
      ? `rgba(34, 211, 238, ${(a * 1.1).toFixed(3)})`
      : `rgba(248, 250, 252, ${a.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, TAU);
    ctx.fill();
  }

  ctx.save();
  ctx.strokeStyle = "rgba(148, 163, 184, 0.07)";
  ctx.lineWidth = 1;
  const gridRadii = [220, 340, 460, 620, 820];
  for (const gr of gridRadii) {
    ctx.beginPath();
    ctx.arc(CX, CY, gr, 0, TAU);
    ctx.stroke();
  }

  for (let a = 0; a < 12; a++) {
    const ang = (a / 12) * TAU;
    ctx.beginPath();
    ctx.moveTo(CX + Math.cos(ang) * 140, CY + Math.sin(ang) * 140);
    ctx.lineTo(CX + Math.cos(ang) * 860, CY + Math.sin(ang) * 860);
    ctx.stroke();
  }

  ctx.strokeStyle = "rgba(34, 211, 238, 0.05)";
  ctx.beginPath();
  ctx.moveTo(120, 120);
  ctx.lineTo(120, H - 120);
  ctx.moveTo(W - 120, 120);
  ctx.lineTo(W - 120, H - 120);
  ctx.stroke();
  ctx.restore();
}

function drawVerticalScanlines(ctx: CanvasRenderingContext2D, t: number): void {
  ctx.fillStyle = "rgba(9, 13, 22, 0.22)";
  for (let y = 0; y < H; y += 6) {
    ctx.fillRect(0, y, W, 2);
  }

  const p1 = (t / END) % 1;
  const p2 = (t / END + 0.5) % 1;
  const scanPositions = [p1 * H, p2 * H];

  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < scanPositions.length; i++) {
    const sy = scanPositions[i];
    const grad = ctx.createLinearGradient(0, sy - 70, 0, sy + 12);
    grad.addColorStop(0, "rgba(34, 211, 238, 0)");
    grad.addColorStop(0.85, "rgba(34, 211, 238, 0.055)");
    grad.addColorStop(1, "rgba(34, 211, 238, 0.14)");
    ctx.fillStyle = grad;
    ctx.fillRect(48, sy - 70, W - 96, 82);

    ctx.strokeStyle = "rgba(34, 211, 238, 0.28)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(48, sy);
    ctx.lineTo(W - 48, sy);
    ctx.stroke();
  }
  ctx.restore();
}

function drawRadarSweep(
  ctx: CanvasRenderingContext2D,
  orbitParticles: OrbitParticle[],
  t: number,
  lockFactor: number,
  activeGate: number
): void {
  const visibility = (1 - lockFactor * 0.75) * (1 - activeGate * 0.45);
  if (visibility <= 0.02) return;

  const sweepAngle = (t / END) * TAU * 3 - Math.PI / 2;
  const maxR = 455;
  const sweepSpan = 0.68;

  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.translate(CX, CY);

  const steps = 18;
  for (let i = 0; i < steps; i++) {
    const f0 = i / steps;
    const f1 = (i + 1) / steps;
    const a0 = sweepAngle - sweepSpan * (1 - f0);
    const a1 = sweepAngle - sweepSpan * (1 - f1);
    const alpha = Math.pow(f1, 2.2) * 0.14 * visibility;
    ctx.fillStyle = `rgba(34, 211, 238, ${alpha.toFixed(4)})`;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, maxR, a0, a1);
    ctx.closePath();
    ctx.fill();
  }

  ctx.strokeStyle = `rgba(34, 211, 238, ${(0.55 * visibility).toFixed(3)})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(Math.cos(sweepAngle) * maxR, Math.sin(sweepAngle) * maxR);
  ctx.stroke();

  for (let i = 0; i < orbitParticles.length; i++) {
    const p = orbitParticles[i];
    if (p.radius > maxR) continue;
    const ang = p.baseAngle + (t / END) * TAU * p.turnsPerLoop;
    const diff = (((sweepAngle - ang) % TAU) + TAU) % TAU;
    if (diff < 0.55) {
      const ping = (1 - diff / 0.55) * visibility;
      const px = Math.cos(ang) * p.radius;
      const py = Math.sin(ang) * p.radius;
      ctx.strokeStyle = `rgba(34, 211, 238, ${(ping * 0.85).toFixed(3)})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(px, py, 6 + (1 - ping) * 10, 0, TAU);
      ctx.stroke();
    }
  }

  ctx.restore();
}

function drawGyroscopeRings(
  ctx: CanvasRenderingContext2D,
  ringState: RingState,
  plasmaMix: number,
  activeGate: number
): void {
  const { r1, r2, r3, lockFactor } = ringState;

  ctx.save();
  ctx.globalCompositeOperation = "lighter";

  ctx.save();
  ctx.translate(CX, CY);
  ctx.rotate(r3);

  const outerR = 420 + activeGate * 16;
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * TAU;
    const isMajor = i % 6 === 0;
    const isCardinal = i % 18 === 0;
    const inner = outerR - (isCardinal ? 22 : isMajor ? 14 : 7);
    const outer = outerR + (isCardinal ? 8 : 0);
    ctx.strokeStyle = isCardinal
      ? mixColor("#22D3EE", "#FF6A13", plasmaMix, 0.9)
      : isMajor
        ? "rgba(248, 250, 252, 0.55)"
        : "rgba(148, 163, 184, 0.32)";
    ctx.lineWidth = isCardinal ? 3 : isMajor ? 1.8 : 1;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
    ctx.lineTo(Math.cos(a) * outer, Math.sin(a) * outer);
    ctx.stroke();
  }

  ctx.lineWidth = 4;
  ctx.strokeStyle = mixColor("#22D3EE", "#FF6A13", plasmaMix * 0.85, 0.78);
  for (let q = 0; q < 4; q++) {
    const base = q * (Math.PI / 2);
    ctx.beginPath();
    ctx.arc(0, 0, outerR + 14, base - 0.34, base + 0.34);
    ctx.stroke();
  }
  ctx.restore();

  ctx.save();
  ctx.translate(CX, CY);
  ctx.rotate(r2);

  const midR = 325 + activeGate * 10;
  ctx.lineWidth = 5;
  ctx.strokeStyle = mixColor("#22D3EE", "#FF6A13", plasmaMix, 0.88);
  for (let s = 0; s < 4; s++) {
    const a0 = s * (Math.PI / 2) + 0.14;
    const a1 = (s + 1) * (Math.PI / 2) - 0.14;
    ctx.beginPath();
    ctx.arc(0, 0, midR, a0, a1);
    ctx.stroke();
  }

  ctx.save();
  ctx.setLineDash([10, 12]);
  ctx.lineWidth = 2;
  ctx.strokeStyle = "rgba(248, 250, 252, 0.45)";
  ctx.beginPath();
  ctx.arc(0, 0, midR - 18, 0, TAU);
  ctx.stroke();
  ctx.restore();

  for (let k = 0; k < 4; k++) {
    const ka = k * (Math.PI / 2);
    ctx.save();
    ctx.rotate(ka);
    ctx.fillStyle = mixColor("#22D3EE", "#FF6A13", plasmaMix, 0.95);
    ctx.beginPath();
    ctx.moveTo(midR + 6, -8);
    ctx.lineTo(midR + 22, 0);
    ctx.lineTo(midR + 6, 8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  ctx.save();
  ctx.translate(CX, CY);
  ctx.rotate(r1);

  const innerR = 235 + activeGate * 12;
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = mixColor("#22D3EE", "#FF6A13", plasmaMix * 0.9, 0.92);
  for (let s = 0; s < 6; s++) {
    const a0 = (s / 6) * TAU + 0.08;
    const a1 = ((s + 1) / 6) * TAU - 0.08;
    ctx.beginPath();
    ctx.arc(0, 0, innerR, a0, a1);
    ctx.stroke();
  }

  for (let k = 0; k < 4; k++) {
    const ka = k * (Math.PI / 2);
    ctx.save();
    ctx.rotate(ka);
    ctx.strokeStyle = "#F8FAFC";
    ctx.lineWidth = 2.5;
    ctx.strokeRect(innerR - 10, -10, 20, 20);
    ctx.restore();
  }
  ctx.restore();

  if (lockFactor > 0.01) {
    const bracketDist = lerp(495, 365, easeOutBack(lockFactor));
    ctx.save();
    ctx.translate(CX, CY);
    ctx.strokeStyle = `rgba(255, 106, 19, ${(lockFactor * 0.95).toFixed(3)})`;
    ctx.lineWidth = 4;
    for (let k = 0; k < 4; k++) {
      ctx.save();
      ctx.rotate(k * (Math.PI / 2));
      ctx.beginPath();
      ctx.moveTo(bracketDist + 34, -26);
      ctx.lineTo(bracketDist, 0);
      ctx.lineTo(bracketDist + 34, 26);
      ctx.stroke();

      ctx.strokeStyle = `rgba(255, 106, 19, ${(lockFactor * 0.65).toFixed(3)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(225, 0);
      ctx.lineTo(435, 0);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  ctx.restore();
}

function drawCornerEnergyBladesAndShockwave(
  ctx: CanvasRenderingContext2D,
  t: number
): void {
  const bladeIn = smoothstep(2.5, 3.18, t);
  const bladeFade = 1 - smoothstep(3.18, 3.62, t);
  const bladeVis = bladeIn * bladeFade;

  ctx.save();
  ctx.globalCompositeOperation = "lighter";

  if (bladeVis > 0.005) {
    const corners: [number, number][] = [
      [0, 0],
      [W, 0],
      [W, H],
      [0, H]
    ];
    const progress = easeInOutCubic(bladeIn);
    for (let i = 0; i < corners.length; i++) {
      const [sx, sy] = corners[i];
      const tipX = lerp(sx, CX, progress);
      const tipY = lerp(sy, CY, progress);
      const tailFrac = clamp(progress - 0.38, 0, 1);
      const tailX = lerp(sx, CX, tailFrac);
      const tailY = lerp(sy, CY, tailFrac);

      const dx = tipX - tailX;
      const dy = tipY - tailY;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      const halfW = 14 * (1 - progress * 0.45);

      const grad = ctx.createLinearGradient(tailX, tailY, tipX, tipY);
      grad.addColorStop(0, "rgba(255, 106, 19, 0)");
      grad.addColorStop(0.6, `rgba(255, 106, 19, ${(0.75 * bladeVis).toFixed(3)})`);
      grad.addColorStop(1, `rgba(248, 250, 252, ${(0.98 * bladeVis).toFixed(3)})`);

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(tailX, tailY);
      ctx.lineTo(
        tipX + nx * halfW - (dx / len) * 36,
        tipY + ny * halfW - (dy / len) * 36
      );
      ctx.lineTo(tipX, tipY);
      ctx.lineTo(
        tipX - nx * halfW - (dx / len) * 36,
        tipY - ny * halfW - (dy / len) * 36
      );
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = `rgba(255, 106, 19, ${(0.55 * bladeVis).toFixed(3)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(tipX, tipY);
      ctx.stroke();
    }
  }

  if (t >= 3.12 && t <= 4.25) {
    const swP = clamp((t - 3.12) / 0.95, 0, 1);
    const swEased = easeOutCubic(swP);
    const swRadius = 40 + swEased * 620;
    const swAlpha = (1 - swP) * 0.92;

    ctx.strokeStyle = mixColor("#FF6A13", "#22D3EE", swP * 0.65, swAlpha);
    ctx.lineWidth = 10 * (1 - swP * 0.75);
    ctx.beginPath();
    ctx.arc(CX, CY, swRadius, 0, TAU);
    ctx.stroke();

    const sw2R = 20 + easeOutCubic(clamp(swP - 0.1, 0, 1)) * 520;
    ctx.strokeStyle = `rgba(34, 211, 238, ${(swAlpha * 0.55).toFixed(3)})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(CX, CY, sw2R, 0, TAU);
    ctx.stroke();
  }

  ctx.restore();
}

function drawCyberCoreAndPolyhedron(
  ctx: CanvasRenderingContext2D,
  data: FuturistikData,
  t: number,
  lockFactor: number,
  activeGate: number,
  plasmaMix: number
): void {
  const { icoRawVerts, icoFaces, icoEdges, octVerts, octEdges } = data;
  const phase = (t / END) * TAU;
  const standbyPulse = 0.88 + 0.12 * Math.sin(phase * 4);

  ctx.save();
  ctx.globalCompositeOperation = "lighter";

  const auraRadius = lerp(175 * standbyPulse, 310, activeGate) + lockFactor * 35;
  const auraGrad = ctx.createRadialGradient(CX, CY, 10, CX, CY, auraRadius);
  auraGrad.addColorStop(
    0,
    mixColor("#22D3EE", "#FF6A13", plasmaMix * 0.85, 0.55)
  );
  auraGrad.addColorStop(
    0.45,
    mixColor("#22D3EE", "#FF6A13", plasmaMix * 0.5, 0.2)
  );
  auraGrad.addColorStop(1, "rgba(9, 13, 22, 0)");
  ctx.fillStyle = auraGrad;
  ctx.beginPath();
  ctx.arc(CX, CY, auraRadius, 0, TAU);
  ctx.fill();

  const sphereScale = lerp(74 * standbyPulse, 48, activeGate);
  const sphereGrad = ctx.createRadialGradient(CX, CY, 4, CX, CY, sphereScale);
  sphereGrad.addColorStop(0, "#F8FAFC");
  sphereGrad.addColorStop(0.35, mixColor("#22D3EE", "#FF6A13", plasmaMix, 0.95));
  sphereGrad.addColorStop(0.8, mixColor("#22D3EE", "#FF6A13", plasmaMix, 0.25));
  sphereGrad.addColorStop(1, "rgba(34, 211, 238, 0)");
  ctx.fillStyle = sphereGrad;
  ctx.beginPath();
  ctx.arc(CX, CY, sphereScale, 0, TAU);
  ctx.fill();

  const sphereGridAlpha = 0.48 * (1 - activeGate * 0.65);
  if (sphereGridAlpha > 0.02) {
    ctx.strokeStyle = mixColor("#22D3EE", "#FF6A13", plasmaMix, sphereGridAlpha);
    ctx.lineWidth = 1.5;
    const rCore = 62 * standbyPulse;
    ctx.beginPath();
    ctx.arc(CX, CY, rCore, 0, TAU);
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(
      CX,
      CY,
      rCore,
      rCore * 0.36,
      Math.sin(phase * 2) * 0.2,
      0,
      TAU
    );
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(
      CX,
      CY,
      rCore * 0.36,
      rCore,
      Math.cos(phase * 2) * 0.2,
      0,
      TAU
    );
    ctx.stroke();
  }

  const bloomIn = easeOutBack(smoothstep(3.15, 3.75, t));
  const bloomOut = 1 - easeInOutCubic(smoothstep(6.05, 6.85, t));
  const polyBloom = clamp(bloomIn * bloomOut, 0, 1.08);

  if (polyBloom > 0.01) {
    const rotX = phase * 2 + 0.42;
    const rotY = phase * 3 + 0.25;
    const rotZ = Math.sin(phase * 2) * 0.28;

    const outerPolyRadius = lerp(52, 168, polyBloom);
    const projOuter = icoRawVerts.map((v) =>
      project3D(v, rotX, rotY, rotZ, outerPolyRadius, CX, CY)
    );

    for (let f = 0; f < icoFaces.length; f++) {
      const [ia, ib, ic] = icoFaces[f];
      const pa = projOuter[ia];
      const pb = projOuter[ib];
      const pc = projOuter[ic];
      const avgZ = (pa.z + pb.z + pc.z) / 3;
      const facing = avgZ < 0 ? 0.14 : 0.04;
      ctx.fillStyle = `rgba(34, 211, 238, ${(facing * polyBloom).toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(pa.x, pa.y);
      ctx.lineTo(pb.x, pb.y);
      ctx.lineTo(pc.x, pc.y);
      ctx.closePath();
      ctx.fill();
    }

    for (let e = 0; e < icoEdges.length; e++) {
      const [ia, ib] = icoEdges[e];
      const pa = projOuter[ia];
      const pb = projOuter[ib];
      const frontness = clamp(0.65 - (pa.z + pb.z) * 0.25, 0.25, 1);
      ctx.strokeStyle = `rgba(34, 211, 238, ${(frontness * polyBloom * 0.95).toFixed(3)})`;
      ctx.lineWidth = frontness > 0.65 ? 2.6 : 1.4;
      ctx.beginPath();
      ctx.moveTo(pa.x, pa.y);
      ctx.lineTo(pb.x, pb.y);
      ctx.stroke();
    }

    for (let v = 0; v < projOuter.length; v++) {
      const p = projOuter[v];
      ctx.fillStyle = `rgba(248, 250, 252, ${(0.9 * polyBloom).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3.2 * p.persp, 0, TAU);
      ctx.fill();
    }

    const innerPolyRadius = lerp(24, 88, polyBloom);
    const projInner = octVerts.map((v) =>
      project3D(v, -rotX * 1.4, -rotY * 1.5, rotZ, innerPolyRadius, CX, CY)
    );
    for (let e = 0; e < octEdges.length; e++) {
      const [ia, ib] = octEdges[e];
      const pa = projInner[ia];
      const pb = projInner[ib];
      ctx.strokeStyle = `rgba(255, 106, 19, ${(0.95 * polyBloom).toFixed(3)})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(pa.x, pa.y);
      ctx.lineTo(pb.x, pb.y);
      ctx.stroke();
    }

    const orbitTilts = [-0.42, 0.42];
    for (let o = 0; o < orbitTilts.length; o++) {
      ctx.save();
      ctx.translate(CX, CY);
      ctx.rotate(orbitTilts[o] + Math.sin(phase) * 0.08);
      const rx = 250 * polyBloom;
      const ry = 76 * polyBloom;

      ctx.strokeStyle = `rgba(34, 211, 238, ${(0.55 * polyBloom).toFixed(3)})`;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, TAU);
      ctx.stroke();

      for (let n = 0; n < 3; n++) {
        const nodeAng = (o === 0 ? 1 : -1) * phase * 4 + (n / 3) * TAU;
        const nx = Math.cos(nodeAng) * rx;
        const ny = Math.sin(nodeAng) * ry;
        ctx.fillStyle = n === 0 ? "#FF6A13" : "#F8FAFC";
        ctx.beginPath();
        ctx.arc(nx, ny, 4.5 * polyBloom, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  ctx.restore();
}

function drawOrbitingParticles(
  ctx: CanvasRenderingContext2D,
  orbitParticles: OrbitParticle[],
  t: number,
  activeGate: number,
  plasmaMix: number
): void {
  const phase = (t / END) * TAU;
  ctx.save();
  ctx.globalCompositeOperation = "lighter";

  for (let i = 0; i < orbitParticles.length; i++) {
    const p = orbitParticles[i];
    const ang = p.baseAngle + phase * p.turnsPerLoop;
    const rScale = 1 + activeGate * 0.14;
    const px = CX + Math.cos(ang) * p.radius * rScale;
    const py = CY + Math.sin(ang) * p.radius * rScale * p.eccentricity;

    const speedStretch = 0.06 + activeGate * 0.14;
    const tx =
      CX +
      Math.cos(ang - speedStretch * Math.sign(p.turnsPerLoop)) *
        p.radius *
        rScale;
    const ty =
      CY +
      Math.sin(ang - speedStretch * Math.sign(p.turnsPerLoop)) *
        p.radius *
        rScale *
        p.eccentricity;

    const usePlasma = p.isPlasma && (plasmaMix > 0.15 || activeGate > 0.2);
    const alpha =
      (0.35 + activeGate * 0.5) * (0.7 + 0.3 * Math.sin(phase * 3 + i));

    ctx.strokeStyle = usePlasma
      ? `rgba(255, 106, 19, ${alpha.toFixed(3)})`
      : `rgba(34, 211, 238, ${alpha.toFixed(3)})`;
    ctx.lineWidth = p.size * 0.75;
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.lineTo(px, py);
    ctx.stroke();

    ctx.fillStyle = usePlasma
      ? `rgba(255, 106, 19, ${clamp(alpha + 0.2, 0, 1).toFixed(3)})`
      : `rgba(248, 250, 252, ${clamp(alpha + 0.15, 0, 1).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(px, py, p.size * 0.65, 0, TAU);
    ctx.fill();
  }

  ctx.restore();
}

function drawCornerReticlesAndTelemetry(
  ctx: CanvasRenderingContext2D,
  t: number,
  lockFactor: number,
  activeGate: number,
  plasmaMix: number
): void {
  const phase = (t / END) * TAU;

  ctx.save();
  const margin = 56;
  const arm = 64;
  const corners = [
    { x: margin, y: margin, sx: 1, sy: 1 },
    { x: W - margin, y: margin, sx: -1, sy: 1 },
    { x: W - margin, y: H - margin, sx: -1, sy: -1 },
    { x: margin, y: H - margin, sx: 1, sy: -1 }
  ];

  ctx.strokeStyle = mixColor("#22D3EE", "#FF6A13", plasmaMix * 0.7, 0.72);
  ctx.lineWidth = 2;
  for (const c of corners) {
    ctx.beginPath();
    ctx.moveTo(c.x, c.y + c.sy * arm);
    ctx.lineTo(c.x, c.y);
    ctx.lineTo(c.x + c.sx * arm, c.y);
    ctx.stroke();

    ctx.strokeStyle = "rgba(148, 163, 184, 0.45)";
    ctx.beginPath();
    ctx.moveTo(c.x + c.sx * 14, c.y + c.sy * 14);
    ctx.lineTo(c.x + c.sx * 28, c.y + c.sy * 14);
    ctx.moveTo(c.x + c.sx * 14, c.y + c.sy * 14);
    ctx.lineTo(c.x + c.sx * 14, c.y + c.sy * 28);
    ctx.stroke();
    ctx.strokeStyle = mixColor("#22D3EE", "#FF6A13", plasmaMix * 0.7, 0.72);
  }

  ctx.font =
    "600 18px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace";
  ctx.textBaseline = "top";

  ctx.textAlign = "left";
  ctx.fillStyle = "#94A3B8";
  ctx.fillText("ORBITAL SECTOR // LEO-09", 96, 76);

  const azmDeg = (((t / END) * 360) % 360).toFixed(1).padStart(5, "0");
  ctx.fillStyle = "#F8FAFC";
  ctx.fillText(`AZM ${azmDeg}°   INC 51.6°`, 96, 104);

  ctx.textAlign = "right";
  let syncPct: number;
  if (t < 2.5) {
    syncPct = Math.round(lerp(34, 98, t / 2.5));
  } else if (t < 6.2) {
    syncPct = 100;
  } else {
    syncPct = Math.round(lerp(100, 34, (t - 6.2) / 1.8));
  }

  const coreTemp = Math.round(lerp(312, 1480, activeGate) + lockFactor * 420);
  ctx.fillStyle = "#94A3B8";
  ctx.fillText(
    `SYNC: ${String(syncPct).padStart(3, "0")}%   TEMP: ${coreTemp}K`,
    W - 96,
    76
  );

  let modeLabel = "MODE: STANDBY";
  let modeColor = "#22D3EE";
  if (lockFactor > 0.35 && activeGate < 0.4) {
    modeLabel = "STATUS: TARGET LOCK!";
    modeColor = "#FF6A13";
  } else if (activeGate >= 0.4) {
    modeLabel = "CORE: ACTIVE // GATE OPEN";
    modeColor = "#22D3EE";
  }
  ctx.fillStyle = modeColor;
  ctx.fillText(modeLabel, W - 96, 104);

  ctx.strokeStyle = "rgba(148, 163, 184, 0.22)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(96, 138);
  ctx.lineTo(W - 96, 138);
  ctx.stroke();

  ctx.font =
    "500 15px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace";
  ctx.fillStyle = "#94A3B8";
  ctx.textAlign = "left";
  ctx.fillText("GYRO-A // 420R", 82, CY - 16);
  ctx.fillText(
    `FLUX ${(1.24 + activeGate * 7.65 + Math.sin(phase * 4) * 0.12).toFixed(2)} TW`,
    82,
    CY + 8
  );

  ctx.textAlign = "right";
  ctx.fillText("HARMONIC GATE", W - 82, CY - 16);
  ctx.fillText(
    activeGate > 0.35 ? "VECTOR: UNLOCKED" : "VECTOR: ALIGNING",
    W - 82,
    CY + 8
  );

  ctx.restore();
}

function drawLowerSpectrumWave(
  ctx: CanvasRenderingContext2D,
  t: number,
  activeGate: number,
  plasmaMix: number
): void {
  const baseY = 1585;
  const barCount = 64;
  const totalWidth = 840;
  const step = totalWidth / barCount;
  const startX = CX - totalWidth / 2;
  const phase = (t / END) * TAU;

  ctx.save();
  ctx.globalCompositeOperation = "lighter";

  ctx.strokeStyle = "rgba(148, 163, 184, 0.25)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(startX - 24, baseY);
  ctx.lineTo(startX + totalWidth + 24, baseY);
  ctx.stroke();

  for (let i = 0; i < barCount; i++) {
    const distFromCenter =
      Math.abs(i - (barCount - 1) / 2) / ((barCount - 1) / 2);
    const envelope = Math.pow(1 - distFromCenter * 0.78, 1.4);

    const h1 = Math.sin(phase * 4 - distFromCenter * 9.0) * 0.5 + 0.5;
    const h2 = Math.cos(phase * 7 + i * 0.45) * 0.5 + 0.5;
    const h3 = Math.sin(phase * 2 + hash(i * 13.7) * TAU) * 0.5 + 0.5;
    const wave = h1 * 0.48 + h2 * 0.34 + h3 * 0.18;

    const minH = 5;
    const maxSurgeH = 128 * envelope;
    const barH =
      minH + (10 + maxSurgeH * wave) * (0.14 + 0.86 * activeGate);

    const bx = startX + i * step + step * 0.22;
    const bw = step * 0.56;

    const isPeak = distFromCenter < 0.26 && activeGate > 0.35;
    const col = isPeak
      ? mixColor("#22D3EE", "#FF6A13", 0.65 * activeGate, 0.88)
      : mixColor("#22D3EE", "#FF6A13", plasmaMix * 0.4, 0.72);

    ctx.fillStyle = col;
    ctx.fillRect(bx, baseY - barH, bw, barH * 2);

    ctx.fillStyle = "rgba(248, 250, 252, 0.85)";
    ctx.fillRect(bx, baseY - barH - 4, bw, 2);
    ctx.fillRect(bx, baseY + barH + 2, bw, 2);
  }

  ctx.globalCompositeOperation = "source-over";
  ctx.font =
    "500 16px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace";
  ctx.fillStyle = "#94A3B8";
  ctx.textAlign = "center";
  ctx.fillText(
    "SUBSPACE TELEMETRY // 64-CH HARMONIC SPECTRUM",
    CX,
    baseY + 158
  );

  ctx.restore();
}

export function renderFuturistikShowcase(
  targetCtx: CanvasRenderingContext2D,
  w: number,
  h: number,
  elapsedSec: number
): void {
  const safeT = Number.isFinite(elapsedSec) ? elapsedSec : 0;
  const t = ((safeT % END) + END) % END;

  const data = getFuturistikData();
  const ringState = getRingAngles(t);
  const { lockFactor, surge } = ringState;

  const plasmaPeak = smoothstep(2.35, 2.75, t) * (1 - smoothstep(3.45, 4.05, t));
  const plasmaMix = clamp(plasmaPeak + surge * 0.28, 0, 1);
  const activeGate = smoothstep(3.25, 3.75, t) * (1 - smoothstep(6.05, 6.95, t));

  targetCtx.save();
  targetCtx.clearRect(0, 0, w, h);
  const scale = Math.max(w / W, h / H);
  const dx = (w - W * scale) * 0.5;
  const dy = (h - H * scale) * 0.5;
  targetCtx.translate(dx, dy);
  targetCtx.scale(scale, scale);

  drawBackgroundAndGrid(targetCtx, data.stars, t, plasmaMix);
  drawRadarSweep(targetCtx, data.orbitParticles, t, lockFactor, activeGate);
  drawOrbitingParticles(targetCtx, data.orbitParticles, t, activeGate, plasmaMix);
  drawGyroscopeRings(targetCtx, ringState, plasmaMix, activeGate);
  drawCornerEnergyBladesAndShockwave(targetCtx, t);
  drawCyberCoreAndPolyhedron(targetCtx, data, t, lockFactor, activeGate, plasmaMix);
  drawLowerSpectrumWave(targetCtx, t, activeGate, plasmaMix);
  drawCornerReticlesAndTelemetry(targetCtx, t, lockFactor, activeGate, plasmaMix);
  drawVerticalScanlines(targetCtx, t);

  targetCtx.restore();
}

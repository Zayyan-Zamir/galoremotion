const W = 1080;
const H = 1920;
const END = 8;

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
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

interface DustMote {
  x: number;
  y: number;
  r: number;
  ampX: number;
  ampY: number;
  phase: number;
  alpha: number;
}

interface BgStar {
  x: number;
  y: number;
  r: number;
  color: string;
  phase: number;
}

interface ChalkBuffers {
  boardCanvas: HTMLCanvasElement;
  sketchCanvas: HTMLCanvasElement;
  sCtx: CanvasRenderingContext2D;
  ambientDust: DustMote[];
  bgStars: BgStar[];
}

let cachedBuffers: ChalkBuffers | null = null;

function getChalkBuffers(): ChalkBuffers | null {
  if (typeof document === "undefined") return null;
  if (cachedBuffers) return cachedBuffers;

  const boardCanvas = document.createElement("canvas");
  boardCanvas.width = W;
  boardCanvas.height = H;
  const bCtx = boardCanvas.getContext("2d");

  const sketchCanvas = document.createElement("canvas");
  sketchCanvas.width = W;
  sketchCanvas.height = H;
  const sCtx = sketchCanvas.getContext("2d");

  if (!bCtx || !sCtx) return null;

  const rng = mulberry32(40921);

  const grad = bCtx.createRadialGradient(
    W * 0.5,
    H * 0.46,
    120,
    W * 0.5,
    H * 0.5,
    1180
  );
  grad.addColorStop(0, "#1e3f32");
  grad.addColorStop(0.65, "#163026");
  grad.addColorStop(1, "#10241c");
  bCtx.fillStyle = grad;
  bCtx.fillRect(0, 0, W, H);

  for (let i = 0; i < 42; i++) {
    const cx = rng() * W;
    const cy = rng() * H;
    const rx = 90 + rng() * 190;
    const ry = 40 + rng() * 95;
    const ang = (rng() - 0.5) * 1.1;
    bCtx.save();
    bCtx.translate(cx, cy);
    bCtx.rotate(ang);
    const sm = bCtx.createRadialGradient(0, 0, 8, 0, 0, rx);
    sm.addColorStop(0, `rgba(246, 245, 236, ${0.028 + rng() * 0.032})`);
    sm.addColorStop(1, "rgba(246, 245, 236, 0)");
    bCtx.fillStyle = sm;
    bCtx.scale(1, ry / rx);
    bCtx.beginPath();
    bCtx.arc(0, 0, rx, 0, Math.PI * 2);
    bCtx.fill();
    bCtx.restore();
  }

  for (let i = 0; i < 6500; i++) {
    bCtx.fillStyle =
      rng() > 0.5 ? "rgba(246,245,236,0.06)" : "rgba(8,18,14,0.08)";
    bCtx.fillRect(rng() * W, rng() * H, 2, 2);
  }

  const fw = 34;
  const woodGradH = bCtx.createLinearGradient(0, 0, 0, fw);
  woodGradH.addColorStop(0, "#7c5334");
  woodGradH.addColorStop(0.5, "#9b6b43");
  woodGradH.addColorStop(1, "#5e3c22");
  bCtx.fillStyle = woodGradH;
  bCtx.fillRect(0, 0, W, fw);

  const woodGradBot = bCtx.createLinearGradient(0, H - fw - 16, 0, H);
  woodGradBot.addColorStop(0, "#8f603b");
  woodGradBot.addColorStop(0.5, "#6e4728");
  woodGradBot.addColorStop(1, "#4d3019");
  bCtx.fillStyle = woodGradBot;
  bCtx.fillRect(0, H - fw - 16, W, fw + 16);

  const woodGradL = bCtx.createLinearGradient(0, 0, fw, 0);
  woodGradL.addColorStop(0, "#5e3c22");
  woodGradL.addColorStop(0.5, "#92643d");
  woodGradL.addColorStop(1, "#684427");
  bCtx.fillStyle = woodGradL;
  bCtx.fillRect(0, 0, fw, H);

  const woodGradR = bCtx.createLinearGradient(W - fw, 0, W, 0);
  woodGradR.addColorStop(0, "#684427");
  woodGradR.addColorStop(0.5, "#92643d");
  woodGradR.addColorStop(1, "#5e3c22");
  bCtx.fillStyle = woodGradR;
  bCtx.fillRect(W - fw, 0, fw, H);

  const drawChalkStick = (
    x: number,
    y: number,
    w: number,
    h: number,
    col: string,
    rot: number
  ) => {
    bCtx.save();
    bCtx.translate(x, y);
    bCtx.rotate(rot);
    bCtx.fillStyle = col;
    bCtx.beginPath();
    bCtx.roundRect(-w / 2, -h / 2, w, h, 4);
    bCtx.fill();
    bCtx.restore();
  };
  drawChalkStick(190, H - 30, 86, 15, "#f6f5ec", -0.04);
  drawChalkStick(295, H - 28, 72, 14, "#fde047", 0.05);
  drawChalkStick(385, H - 29, 64, 14, "#fca5a5", -0.02);

  const ambientDust: DustMote[] = [];
  for (let i = 0; i < 42; i++) {
    ambientDust.push({
      x: 60 + rng() * (W - 120),
      y: 80 + rng() * (H - 180),
      r: 1.5 + rng() * 2.8,
      ampX: 14 + rng() * 26,
      ampY: 18 + rng() * 34,
      phase: rng() * Math.PI * 2,
      alpha: 0.16 + rng() * 0.28,
    });
  }

  const bgStars: BgStar[] = [];
  for (let i = 0; i < 22; i++) {
    const sx = 95 + rng() * (W - 190);
    const sy = 155 + rng() * (H - 360);
    if (Math.hypot(sx - 540, sy - 920) < 190) continue;
    bgStars.push({
      x: sx,
      y: sy,
      r: 7 + rng() * 11,
      color: i % 4 === 0 ? "#fde047" : i % 5 === 0 ? "#fca5a5" : "#f6f5ec",
      phase: rng() * Math.PI * 2,
    });
  }

  cachedBuffers = {
    boardCanvas,
    sketchCanvas,
    sCtx,
    ambientDust,
    bgStars,
  };
  return cachedBuffers;
}

function drawChalkStroke(
  g: CanvasRenderingContext2D,
  pts: [number, number][],
  color: string,
  width = 6,
  seed = 1,
  boilStep = 0
) {
  if (pts.length < 2) return;
  g.save();
  g.lineCap = "round";
  g.lineJoin = "round";

  const passes = [
    { alpha: 0.78, w: width, off: 0 },
    { alpha: 0.36, w: width * 0.65, off: 1.8 },
    { alpha: 0.24, w: width * 0.45, off: -1.6 },
  ];

  for (let p = 0; p < passes.length; p++) {
    const ps = passes[p];
    g.strokeStyle = color;
    g.globalAlpha = ps.alpha;
    g.lineWidth = ps.w;
    g.beginPath();
    for (let i = 0; i < pts.length; i++) {
      const jx =
        (hash1(seed * 97 + i * 31 + p * 17 + boilStep * 7) - 0.5) * 2.6 +
        ps.off;
      const jy =
        (hash1(seed * 131 + i * 43 + p * 19 + boilStep * 11) - 0.5) * 2.6 -
        ps.off * 0.6;
      const px = pts[i][0] + jx;
      const py = pts[i][1] + jy;
      if (i === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
    g.stroke();
  }

  g.fillStyle = color;
  for (let i = 0; i < pts.length; i += 2) {
    g.globalAlpha = 0.25 + hash1(seed + i * 13) * 0.35;
    const dx = (hash1(seed + i * 29 + 1) - 0.5) * width * 1.4;
    const dy = (hash1(seed + i * 37 + 2) - 0.5) * width * 1.4;
    g.fillRect(pts[i][0] + dx, pts[i][1] + dy, 2.2, 2.2);
  }
  g.restore();
}

function sampleEllipseArc(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  rot: number,
  a0: number,
  a1: number,
  steps: number
): [number, number][] {
  const pts: [number, number][] = [];
  const cosR = Math.cos(rot);
  const sinR = Math.sin(rot);
  for (let i = 0; i <= steps; i++) {
    const a = lerp(a0, a1, i / steps);
    const lx = Math.cos(a) * rx;
    const ly = Math.sin(a) * ry;
    pts.push([cx + lx * cosR - ly * sinR, cy + lx * sinR + ly * cosR]);
  }
  return pts;
}

function drawChalkDustPuff(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  age: number,
  color = "#f6f5ec",
  seed = 10
) {
  if (age <= 0 || age > 0.75) return;
  const u = age / 0.75;
  g.save();
  for (let i = 0; i < 14; i++) {
    const a = hash1(seed + i * 19) * Math.PI * 2;
    const dist = lerp(8, 52 + hash1(seed + i * 23) * 40, easeOutCubic(u));
    const px = x + Math.cos(a) * dist;
    const py = y + Math.sin(a) * dist + u * 16;
    const r = lerp(3.5, 1.2, u);
    g.fillStyle = color;
    g.globalAlpha = (1 - smoothstep(u)) * 0.65;
    g.beginPath();
    g.arc(px, py, r, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

function drawChalkBorder(g: CanvasRenderingContext2D, boilStep: number) {
  const m = 64;
  g.save();
  g.strokeStyle = "rgba(246, 245, 236, 0.36)";
  g.lineWidth = 4;
  g.setLineDash([22, 16]);
  g.lineCap = "round";
  const j = (hash1(boilStep * 13 + 5) - 0.5) * 1.4;
  g.strokeRect(m + j, m + j, W - m * 2, H - m * 2 - 14);
  g.restore();
}

const SUN_X = 540;
const SUN_Y = 920;

const ORBITS = [
  { rx: 190, ry: 112, rot: -0.22, startT: 0.75, dur: 0.65, speed: 1.8, a0: 0.5 },
  {
    rx: 315,
    ry: 195,
    rot: -0.22,
    startT: 1.2,
    dur: 0.75,
    speed: 1.15,
    a0: 2.35,
  },
  {
    rx: 445,
    ry: 285,
    rot: -0.22,
    startT: 1.65,
    dur: 0.85,
    speed: 0.72,
    a0: -0.52,
  },
];

function getOrbitPos(orbitIdx: number, angle: number) {
  const o = ORBITS[orbitIdx];
  const cosR = Math.cos(o.rot);
  const sinR = Math.sin(o.rot);
  const lx = Math.cos(angle) * o.rx;
  const ly = Math.sin(angle) * o.ry;
  return {
    x: SUN_X + lx * cosR - ly * sinR,
    y: SUN_Y + lx * sinR + ly * cosR,
  };
}

function drawChalkSun(
  g: CanvasRenderingContext2D,
  t: number,
  boilStep: number
) {
  const drawU = clamp((t + 0.35) / 1.25, 0, 1);
  const r = 92;

  const glow = g.createRadialGradient(SUN_X, SUN_Y, 15, SUN_X, SUN_Y, 165);
  glow.addColorStop(0, `rgba(253, 224, 71, ${0.22 * drawU})`);
  glow.addColorStop(1, "rgba(253, 224, 71, 0)");
  g.fillStyle = glow;
  g.beginPath();
  g.arc(SUN_X, SUN_Y, 165, 0, Math.PI * 2);
  g.fill();

  const endA = -Math.PI * 0.5 + drawU * Math.PI * 2;
  const sunPts = sampleEllipseArc(
    SUN_X,
    SUN_Y,
    r,
    r,
    0,
    -Math.PI * 0.5,
    endA,
    40
  );
  drawChalkStroke(g, sunPts, "#fde047", 8, 101, boilStep);

  const hatchU = clamp((t - 0.25) / 0.85, 0, 1);
  if (hatchU > 0.02) {
    g.save();
    g.beginPath();
    g.arc(SUN_X, SUN_Y, r - 6, 0, Math.PI * 2);
    g.clip();
    const lines = Math.floor(hatchU * 9);
    for (let i = 0; i < lines; i++) {
      const off = -80 + i * 20;
      drawChalkStroke(
        g,
        [
          [SUN_X - 95, SUN_Y + off + 35],
          [SUN_X + 95, SUN_Y + off - 35],
        ],
        "#fde047",
        5,
        110 + i,
        boilStep
      );
    }
    g.restore();

    const innerPts = sampleEllipseArc(
      SUN_X,
      SUN_Y,
      44,
      44,
      0,
      0,
      Math.PI * 2 * hatchU,
      24
    );
    drawChalkStroke(g, innerPts, "#f6f5ec", 4.5, 130, boilStep);
  }

  const rayU = clamp((t - 0.55) / 0.85, 0, 1);
  const numRays = 12;
  for (let i = 0; i < numRays; i++) {
    const eachU = clamp(rayU * numRays - i, 0, 1);
    if (eachU <= 0.01) continue;
    const a = (i / numRays) * Math.PI * 2 + Math.sin(t * 1.6) * 0.06;
    const len = (i % 2 === 0 ? 48 : 30) * eachU + Math.sin(t * 5 + i) * 4;
    const x0 = SUN_X + Math.cos(a) * (r + 14);
    const y0 = SUN_Y + Math.sin(a) * (r + 14);
    const x1 = SUN_X + Math.cos(a) * (r + 14 + len);
    const y1 = SUN_Y + Math.sin(a) * (r + 14 + len);
    drawChalkStroke(
      g,
      [
        [x0, y0],
        [x1, y1],
      ],
      "#fde047",
      6,
      150 + i,
      boilStep
    );
  }

  drawChalkDustPuff(g, SUN_X, SUN_Y - r, t - 0.9, "#fde047", 201);
}

function drawChalkOrbits(
  g: CanvasRenderingContext2D,
  t: number,
  boilStep: number
) {
  for (let i = 0; i < ORBITS.length; i++) {
    const o = ORBITS[i];
    const u = easeOutCubic(clamp((t - o.startT) / o.dur, 0, 1));
    if (u <= 0.01) continue;

    const totalDashes = 26 + i * 10;
    const activeDashes = Math.floor(u * totalDashes);
    for (let d = 0; d < activeDashes; d++) {
      const a0 = (d / totalDashes) * Math.PI * 2;
      const a1 = ((d + 0.56) / totalDashes) * Math.PI * 2;
      const pts = sampleEllipseArc(SUN_X, SUN_Y, o.rx, o.ry, o.rot, a0, a1, 4);
      drawChalkStroke(g, pts, "#f6f5ec", 4, 300 + i * 50 + d, boilStep);
    }

    if (t >= o.startT + o.dur) {
      const endPt = getOrbitPos(i, 0);
      drawChalkDustPuff(
        g,
        endPt.x,
        endPt.y,
        t - (o.startT + o.dur),
        "#f6f5ec",
        390 + i
      );
    }
  }
}

function drawChalkPlanet(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  hatchColor: string,
  drawU: number,
  seed: number,
  boilStep: number,
  hasRing = false
) {
  if (drawU <= 0.01) return;

  if (hasRing && drawU > 0.55) {
    const rU = clamp((drawU - 0.55) / 0.45, 0, 1);
    const backRing = sampleEllipseArc(
      x,
      y,
      r * 2.05,
      r * 0.58,
      -0.32,
      Math.PI,
      Math.PI + Math.PI * rU,
      18
    );
    drawChalkStroke(g, backRing, "#fde047", 6, seed + 40, boilStep);
  }

  const outU = clamp(drawU / 0.55, 0, 1);
  const circlePts = sampleEllipseArc(
    x,
    y,
    r,
    r,
    0,
    -Math.PI * 0.5,
    -Math.PI * 0.5 + outU * Math.PI * 2,
    26
  );

  if (outU > 0.7) {
    g.save();
    g.fillStyle = "#19352a";
    g.beginPath();
    g.arc(x, y, r - 2, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }

  if (drawU > 0.35) {
    const hU = clamp((drawU - 0.35) / 0.55, 0, 1);
    g.save();
    g.beginPath();
    g.arc(x, y, r - 4, 0, Math.PI * 2);
    g.clip();
    const totalLines = 7;
    const count = Math.ceil(hU * totalLines);
    for (let i = 0; i < count; i++) {
      const off = -r + (i + 0.5) * ((r * 2) / totalLines);
      drawChalkStroke(
        g,
        [
          [x - r - 10, y + off + 24],
          [x + r + 10, y + off - 24],
        ],
        hatchColor,
        5.5,
        seed + 10 + i,
        boilStep
      );
    }
    g.restore();
  }

  drawChalkStroke(g, circlePts, "#f6f5ec", 6.5, seed, boilStep);

  if (hasRing && drawU > 0.55) {
    const rU = clamp((drawU - 0.55) / 0.45, 0, 1);
    const frontRing = sampleEllipseArc(
      x,
      y,
      r * 2.05,
      r * 0.58,
      -0.32,
      0,
      Math.PI * rU,
      18
    );
    drawChalkStroke(g, frontRing, "#fde047", 7, seed + 60, boilStep);
  }
}

function drawPlanetsAndRocket(
  g: CanvasRenderingContext2D,
  t: number,
  boilStep: number,
  bgStars: BgStar[]
) {
  const orbitTime =
    t < 3.55
      ? 0
      : (t - 3.55) * smoothstep(clamp((t - 3.55) / 0.45, 0, 1));

  const p0Ang = ORBITS[0].a0 + orbitTime * ORBITS[0].speed;
  const p0Pos = getOrbitPos(0, p0Ang);
  const p0Draw = clamp((t - 2.45) / 0.55, 0, 1);
  drawChalkPlanet(
    g,
    p0Pos.x,
    p0Pos.y,
    26,
    "#fca5a5",
    p0Draw,
    500,
    boilStep,
    false
  );
  drawChalkDustPuff(g, p0Pos.x, p0Pos.y, t - 2.95, "#fca5a5", 509);

  const earthAng = ORBITS[1].a0 + orbitTime * ORBITS[1].speed;
  const earthPos = getOrbitPos(1, earthAng);
  const earthDraw = clamp((t - 2.55) / 0.65, 0, 1);
  drawChalkPlanet(
    g,
    earthPos.x,
    earthPos.y,
    44,
    "#b7cfc2",
    earthDraw,
    520,
    boilStep,
    false
  );
  drawChalkDustPuff(g, earthPos.x, earthPos.y, t - 3.15, "#b7cfc2", 529);

  if (earthDraw > 0.85) {
    const moonA = t * 2.8;
    const mx = earthPos.x + Math.cos(moonA) * 68;
    const my = earthPos.y + Math.sin(moonA) * 44;
    const mPts = sampleEllipseArc(mx, my, 10, 10, 0, 0, Math.PI * 2, 12);
    drawChalkStroke(g, mPts, "#f6f5ec", 4, 540, boilStep);
  }

  const satAng = ORBITS[2].a0 + orbitTime * ORBITS[2].speed;
  const satPos = getOrbitPos(2, satAng);
  const satDraw = clamp((t - 2.9) / 0.72, 0, 1);
  drawChalkPlanet(
    g,
    satPos.x,
    satPos.y,
    50,
    "#fca5a5",
    satDraw,
    560,
    boilStep,
    true
  );
  drawChalkDustPuff(g, satPos.x, satPos.y, t - 3.58, "#fde047", 569);

  if (t > 0.35) {
    g.save();
    g.globalAlpha = clamp((t - 0.35) / 0.5, 0, 0.88);
    g.fillStyle = "#f6f5ec";
    g.font =
      '700 56px "Comic Sans MS", "Chalkboard SE", "Bradley Hand", cursive, sans-serif';
    g.textAlign = "center";
    g.fillText("TATA SURYA", W * 0.5, 195);
    drawChalkStroke(
      g,
      [
        [340, 222],
        [740, 218],
      ],
      "#fde047",
      5,
      610,
      boilStep
    );
    g.restore();
  }

  if (t >= 3.7 && t <= 6.5) {
    const ru = clamp((t - 3.7) / 2.4, 0, 1);
    const getRocketPt = (u: number): [number, number] => {
      const p0: [number, number] = [215, 1185];
      const p1: [number, number] = [355, 680];
      const p2: [number, number] = [695, 520];
      const p3: [number, number] = [895, 725];
      const inv = 1 - u;
      const x =
        inv * inv * inv * p0[0] +
        3 * inv * inv * u * p1[0] +
        3 * inv * u * u * p2[0] +
        u * u * u * p3[0];
      const y =
        inv * inv * inv * p0[1] +
        3 * inv * inv * u * p1[1] +
        3 * inv * u * u * p2[1] +
        u * u * u * p3[1];
      return [x, y];
    };

    const dots = 24;
    for (let d = 0; d < dots; d++) {
      const du = d / dots;
      if (du > ru) break;
      const [dx, dy] = getRocketPt(du);
      const fade = clamp(1 - (ru - du) * 1.4, 0.15, 1);
      g.save();
      g.fillStyle = "#f6f5ec";
      g.globalAlpha = fade * 0.85;
      g.beginPath();
      g.arc(dx, dy, 4.5, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }

    const [rx, ry] = getRocketPt(ru);
    const [rx2, ry2] = getRocketPt(Math.min(1, ru + 0.02));
    const ang = Math.atan2(ry2 - ry, rx2 - rx) + Math.PI * 0.5;

    g.save();
    g.translate(rx, ry);
    g.rotate(ang);
    drawChalkStroke(
      g,
      [
        [0, -38],
        [16, -8],
        [16, 22],
        [-16, 22],
        [-16, -8],
        [0, -38],
      ],
      "#f6f5ec",
      5.5,
      700,
      boilStep
    );
    drawChalkStroke(
      g,
      [
        [-16, 8],
        [-28, 28],
        [-16, 22],
      ],
      "#fca5a5",
      5,
      705,
      boilStep
    );
    drawChalkStroke(
      g,
      [
        [16, 8],
        [28, 28],
        [16, 22],
      ],
      "#fca5a5",
      5,
      706,
      boilStep
    );
    drawChalkStroke(
      g,
      [
        [-6, 26],
        [0, 44 + Math.sin(t * 40) * 6],
        [6, 26],
      ],
      "#fde047",
      5,
      707,
      boilStep
    );
    g.restore();
  }

  for (let i = 0; i < bgStars.length; i++) {
    const st = bgStars[i];
    const appear = clamp((t - 0.15 - i * 0.06) / 0.35, 0, 1);
    if (appear <= 0.01) continue;
    const sc = appear * (0.85 + 0.18 * Math.sin(t * 4 + st.phase));
    const r = st.r * sc;
    drawChalkStroke(
      g,
      [
        [st.x - r, st.y],
        [st.x + r, st.y],
      ],
      st.color,
      3.5,
      800 + i * 2,
      boilStep
    );
    drawChalkStroke(
      g,
      [
        [st.x, st.y - r],
        [st.x, st.y + r],
      ],
      st.color,
      3.5,
      801 + i * 2,
      boilStep
    );
  }
}

function getEraserPose(u: number) {
  const y = lerp(180, 1520, u);
  const x = W * 0.5 + Math.sin(u * Math.PI * 3.5) * 390;
  const rot = Math.cos(u * Math.PI * 3.5) * 0.18;
  return { x, y, rot };
}

function applyEraserAndDrawSponge(
  ctx: CanvasRenderingContext2D,
  sCtx: CanvasRenderingContext2D,
  sketchCanvas: HTMLCanvasElement,
  t: number
) {
  if (t < 6.2) return;

  const u = easeInOutCubic(clamp((t - 6.2) / 1.55, 0, 1));
  const wipeY = lerp(80, 1840, u);

  sCtx.save();
  sCtx.globalCompositeOperation = "destination-out";
  const maskGrad = sCtx.createLinearGradient(0, wipeY - 190, 0, wipeY + 90);
  maskGrad.addColorStop(0, "rgba(0,0,0,1)");
  maskGrad.addColorStop(0.75, "rgba(0,0,0,0.92)");
  maskGrad.addColorStop(1, "rgba(0,0,0,0)");
  sCtx.fillStyle = maskGrad;
  sCtx.fillRect(0, 0, W, wipeY + 100);
  sCtx.restore();

  ctx.drawImage(sketchCanvas, 0, 0);

  const smearAlpha =
    t < 7.55 ? 0.24 : lerp(0.24, 0, smoothstep((t - 7.55) / 0.45));
  if (smearAlpha > 0.005) {
    const smGrad = ctx.createLinearGradient(0, wipeY - 260, 0, wipeY + 40);
    smGrad.addColorStop(0, "rgba(246, 245, 236, 0)");
    smGrad.addColorStop(0.55, `rgba(246, 245, 236, ${smearAlpha})`);
    smGrad.addColorStop(1, "rgba(246, 245, 236, 0)");
    ctx.fillStyle = smGrad;
    ctx.fillRect(50, Math.max(50, wipeY - 260), W - 100, 300);
  }

  const spongeFade =
    t < 6.35
      ? (t - 6.2) / 0.15
      : t > 7.55
        ? clamp(1 - (t - 7.55) / 0.35, 0, 1)
        : 1;
  if (spongeFade > 0.01) {
    const ep = getEraserPose(u);
    ctx.save();
    ctx.globalAlpha = spongeFade;
    ctx.translate(ep.x, ep.y);
    ctx.rotate(ep.rot);

    ctx.shadowColor = "rgba(0, 0, 0, 0.45)";
    ctx.shadowBlur = 22;
    ctx.shadowOffsetX = 6;
    ctx.shadowOffsetY = 12;

    ctx.fillStyle = "#334155";
    ctx.beginPath();
    ctx.roundRect(-108, -32, 216, 86, 14);
    ctx.fill();

    ctx.shadowColor = "transparent";
    ctx.fillStyle = "rgba(246, 245, 236, 0.55)";
    ctx.fillRect(-104, 34, 208, 16);

    const wGrad = ctx.createLinearGradient(-100, -48, 100, 18);
    wGrad.addColorStop(0, "#c89563");
    wGrad.addColorStop(0.5, "#a87444");
    wGrad.addColorStop(1, "#7c522c");
    ctx.fillStyle = wGrad;
    ctx.beginPath();
    ctx.roundRect(-102, -46, 204, 62, 12);
    ctx.fill();

    ctx.restore();

    drawChalkDustPuff(ctx, ep.x, ep.y + 42, (t * 3.5) % 0.7, "#f6f5ec", 901);
  }
}

function drawAmbientDust(
  ctx: CanvasRenderingContext2D,
  t: number,
  ambientDust: DustMote[]
) {
  const loopPhase = (t / END) * Math.PI * 2;
  ctx.save();
  ctx.fillStyle = "#f6f5ec";
  for (let i = 0; i < ambientDust.length; i++) {
    const d = ambientDust[i];
    const x = d.x + Math.sin(loopPhase + d.phase) * d.ampX;
    const y = d.y + Math.cos(loopPhase + d.phase) * d.ampY;
    ctx.globalAlpha =
      d.alpha * (0.65 + 0.35 * Math.sin(loopPhase * 2 + d.phase));
    ctx.beginPath();
    ctx.arc(x, y, d.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function renderChalkboardShowcase(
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

  const bufs = getChalkBuffers();
  if (!bufs) {
    targetCtx.fillStyle = "#163026";
    targetCtx.fillRect(0, 0, W, H);
    targetCtx.restore();
    return;
  }

  const boilStep = Math.floor(wrappedT * 10);

  targetCtx.drawImage(bufs.boardCanvas, 0, 0);
  drawChalkBorder(targetCtx, boilStep);

  bufs.sCtx.clearRect(0, 0, W, H);
  drawChalkOrbits(bufs.sCtx, wrappedT, boilStep);
  drawChalkSun(bufs.sCtx, wrappedT, boilStep);
  drawPlanetsAndRocket(bufs.sCtx, wrappedT, boilStep, bufs.bgStars);

  if (wrappedT < 6.2) {
    targetCtx.drawImage(bufs.sketchCanvas, 0, 0);
  } else {
    applyEraserAndDrawSponge(targetCtx, bufs.sCtx, bufs.sketchCanvas, wrappedT);
  }

  drawAmbientDust(targetCtx, wrappedT, bufs.ambientDust);

  targetCtx.restore();
}

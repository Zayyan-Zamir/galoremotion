const W = 1080;
const H = 1920;

const COL_PAPER_TOP = "#F6F1E7";
const COL_PAPER_BOT = "#EDE4D3";
const COL_PAPER_HILITE = "#FBF8F1";
const COL_INK = "#1F1A17";
const COL_ORANGE = "#FF6A13";
const COL_BLUE = "#2563EB";

interface Camera3D {
  yaw: number;
  pitch: number;
  dist: number;
  centerX: number;
  centerY: number;
  fov: number;
  cosY: number;
  sinY: number;
  cosP: number;
  sinP: number;
}

interface ProjectedPoint {
  x: number;
  y: number;
  z: number;
  scale: number;
}

interface Point2D {
  x: number;
  y: number;
}

interface SketchLineOpts {
  color?: string;
  width?: number;
  passes?: number;
  boil?: number;
  seed?: number;
  frameIdx?: number;
  progress?: number;
  dash?: number[] | null;
}

interface SketchPolylineOpts {
  progress?: number;
  closed?: boolean;
  color?: string;
  width?: number;
  passes?: number;
  boil?: number;
  seed?: number;
  frameIdx?: number;
}

interface CrossHatchOpts {
  color?: string;
  spacing?: number;
  angle?: number;
  width?: number;
  boil?: number;
  progress?: number;
  doubleHatch?: boolean;
  seed?: number;
  frameIdx?: number;
  fillTint?: string | null;
}

interface BuildingCfg {
  id: string;
  x: number;
  z: number;
  w: number;
  d: number;
  wallH: number;
  roofH: number;
  isTower: boolean;
  seed: number;
}

interface TreeCfg {
  x: number;
  z: number;
  r: number;
  h: number;
  seed: number;
}

function hash32(n: number): number {
  let x = (n | 0) ^ 0x9e3779b9;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  return (x ^ (x >>> 16)) >>> 0;
}

function rand01(seed: number): number {
  return hash32(seed) / 4294967296;
}

function randSigned(seed: number): number {
  return rand01(seed) * 2 - 1;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep(e0: number, e1: number, x: number): number {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
}

function easeOutBack(x: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  const t = clamp01(x) - 1;
  return 1 + c3 * t * t * t + c1 * t * t;
}

function easeInOutCubic(x: number): number {
  const t = clamp01(x);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function createCamera(
  yaw: number,
  pitch: number,
  dist: number,
  centerY: number,
  fov: number
): Camera3D {
  return {
    yaw,
    pitch,
    dist,
    centerX: W * 0.5,
    centerY,
    fov,
    cosY: Math.cos(yaw),
    sinY: Math.sin(yaw),
    cosP: Math.cos(pitch),
    sinP: Math.sin(pitch)
  };
}

function project3D(cam: Camera3D, wx: number, wy: number, wz: number): ProjectedPoint {
  const rx = wx * cam.cosY - wz * cam.sinY;
  const rz = wx * cam.sinY + wz * cam.cosY;
  const ry = wy;

  const cy = -ry * cam.sinP + rz * cam.cosP;
  const cz = ry * cam.cosP + rz * cam.sinP + cam.dist;

  const safeZ = Math.max(120, cz);
  const scale = cam.fov / safeZ;
  return {
    x: cam.centerX + rx * scale,
    y: cam.centerY + cy * scale,
    z: safeZ,
    scale
  };
}

function drawSketchLine(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  opts: SketchLineOpts = {}
): void {
  const {
    color = COL_INK,
    width = 3.2,
    passes = 3,
    boil = 2.4,
    seed = 1,
    frameIdx = 0,
    progress = 1,
    dash = null
  } = opts;

  if (progress <= 0.001) return;
  const p = clamp01(progress);
  const ex = x1 + (x2 - x1) * p;
  const ey = y1 + (y2 - y1) * p;

  const dx = ex - x1;
  const dy = ey - y1;
  const len = Math.hypot(dx, dy);
  if (len < 0.5) return;

  const nx = -dy / len;
  const ny = dx / len;
  const mx = (x1 + ex) * 0.5;
  const my = (y1 + ey) * 0.5;

  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  if (dash) ctx.setLineDash(dash);

  for (let i = 0; i < passes; i++) {
    const s = hash32(seed + i * 977 + frameIdx * 7919);
    const j1x = randSigned(s + 1) * boil;
    const j1y = randSigned(s + 2) * boil;
    const j2x = randSigned(s + 3) * boil;
    const j2y = randSigned(s + 4) * boil;
    const bow = randSigned(s + 5) * boil * 1.15;

    ctx.lineWidth = width * (0.72 + rand01(s + 6) * 0.42);
    ctx.globalAlpha = i === 0 ? 0.92 : 0.45 + rand01(s + 7) * 0.3;

    ctx.beginPath();
    ctx.moveTo(x1 + j1x, y1 + j1y);
    ctx.quadraticCurveTo(mx + nx * bow, my + ny * bow, ex + j2x, ey + j2y);
    ctx.stroke();
  }
  ctx.restore();
}

function drawSketchPolyline3D(
  ctx: CanvasRenderingContext2D,
  cam: Camera3D,
  pts3D: [number, number, number][],
  opts: SketchPolylineOpts = {}
): Point2D | null {
  const {
    progress = 1,
    closed = false,
    color = COL_INK,
    width = 3.2,
    passes = 3,
    boil = 2.3,
    seed = 10,
    frameIdx = 0
  } = opts;

  if (progress <= 0.001 || pts3D.length < 2) return null;
  const list = closed ? pts3D.concat([pts3D[0]]) : pts3D;
  const proj = list.map((p) => project3D(cam, p[0], p[1], p[2]));

  const segLens: number[] = [];
  let totalLen = 0;
  for (let i = 0; i < proj.length - 1; i++) {
    const d = Math.hypot(proj[i + 1].x - proj[i].x, proj[i + 1].y - proj[i].y);
    segLens.push(d);
    totalLen += d;
  }
  if (totalLen < 0.5) return proj[0];

  let targetDist = totalLen * clamp01(progress);
  let tipPos: Point2D = { x: proj[0].x, y: proj[0].y };

  for (let i = 0; i < segLens.length; i++) {
    const d = segLens[i];
    if (targetDist <= 0) break;
    const segProg = d > 0 ? clamp01(targetDist / d) : 1;
    drawSketchLine(ctx, proj[i].x, proj[i].y, proj[i + 1].x, proj[i + 1].y, {
      color,
      width,
      passes,
      boil,
      seed: seed + i * 131,
      frameIdx,
      progress: segProg
    });
    tipPos = {
      x: proj[i].x + (proj[i + 1].x - proj[i].x) * segProg,
      y: proj[i].y + (proj[i + 1].y - proj[i].y) * segProg
    };
    targetDist -= d;
  }
  return tipPos;
}

function drawCrossHatchPolygon(
  ctx: CanvasRenderingContext2D,
  poly2D: Point2D[],
  opts: CrossHatchOpts = {}
): void {
  const {
    color = COL_ORANGE,
    spacing = 11,
    angle = -0.68,
    width = 2.6,
    boil = 2.0,
    progress = 1,
    doubleHatch = false,
    seed = 500,
    frameIdx = 0,
    fillTint = null
  } = opts;

  if (progress <= 0.01 || poly2D.length < 3) return;

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of poly2D) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  const cx = (minX + maxX) * 0.5;
  const cy = (minY + maxY) * 0.5;
  const rad = Math.hypot(maxX - minX, maxY - minY) * 0.55 + 16;

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(poly2D[0].x, poly2D[0].y);
  for (let i = 1; i < poly2D.length; i++) {
    ctx.lineTo(poly2D[i].x, poly2D[i].y);
  }
  ctx.closePath();

  if (fillTint) {
    ctx.fillStyle = fillTint;
    ctx.fill();
  }
  ctx.clip();

  const passesList = doubleHatch ? [angle, angle + 1.15] : [angle];
  for (let pIdx = 0; pIdx < passesList.length; pIdx++) {
    const ang = passesList[pIdx];
    const cosA = Math.cos(ang);
    const sinA = Math.sin(ang);
    const span = rad * 2;
    const totalLines = Math.ceil(span / spacing);
    const activeLines = Math.floor(totalLines * clamp01(progress));

    for (let i = 0; i < activeLines; i++) {
      const offset = -rad + i * spacing;
      const s = hash32(seed + pIdx * 4001 + i * 73 + frameIdx * 3571);
      const j1 = randSigned(s + 1) * boil;
      const j2 = randSigned(s + 2) * boil;

      const lx1 = cx + offset * cosA - rad * sinA + j1;
      const ly1 = cy + offset * sinA + rad * cosA - j1;
      const lx2 = cx + offset * cosA + rad * sinA + j2;
      const ly2 = cy + offset * sinA - rad * cosA + j2;

      ctx.strokeStyle = color;
      ctx.lineWidth = width * (0.75 + rand01(s + 3) * 0.45);
      ctx.globalAlpha = pIdx === 0 ? 0.86 : 0.48;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(lx1, ly1);
      ctx.quadraticCurveTo(
        (lx1 + lx2) * 0.5 + randSigned(s + 4) * boil,
        (ly1 + ly2) * 0.5 + randSigned(s + 5) * boil,
        lx2,
        ly2
      );
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawSketchbookBackground(
  ctx: CanvasRenderingContext2D,
  frameIdx: number,
  cam: Camera3D,
  groundLift: number
): void {
  const bgGrad = ctx.createRadialGradient(
    W * 0.5,
    H * 0.46,
    120,
    W * 0.5,
    H * 0.5,
    H * 0.72
  );
  bgGrad.addColorStop(0, COL_PAPER_HILITE);
  bgGrad.addColorStop(0.55, COL_PAPER_TOP);
  bgGrad.addColorStop(1, COL_PAPER_BOT);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  ctx.save();
  for (let i = 0; i < 140; i++) {
    const s = hash32(9000 + i * 31 + (frameIdx % 4) * 17);
    const fx = rand01(s + 1) * W;
    const fy = rand01(s + 2) * H;
    const ang = rand01(s + 3) * Math.PI * 2;
    const len = 8 + rand01(s + 4) * 22;
    ctx.strokeStyle =
      i % 3 === 0 ? "rgba(255, 106, 19, 0.06)" : "rgba(31, 26, 23, 0.055)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(fx, fy);
    ctx.lineTo(fx + Math.cos(ang) * len, fy + Math.sin(ang) * len);
    ctx.stroke();
  }
  ctx.restore();

  const padX = 52;
  const padTop = 76;
  const padBot = 64;
  drawSketchLine(ctx, padX, padTop, W - padX, padTop, {
    color: "rgba(31,26,23,0.28)",
    width: 2.2,
    passes: 2,
    boil: 1.4,
    seed: 101,
    frameIdx
  });
  drawSketchLine(ctx, padX, H - padBot, W - padX, H - padBot, {
    color: "rgba(31,26,23,0.28)",
    width: 2.2,
    passes: 2,
    boil: 1.4,
    seed: 102,
    frameIdx
  });
  drawSketchLine(ctx, padX, padTop, padX, H - padBot, {
    color: "rgba(31,26,23,0.28)",
    width: 2.2,
    passes: 2,
    boil: 1.4,
    seed: 103,
    frameIdx
  });
  drawSketchLine(ctx, W - padX, padTop, W - padX, H - padBot, {
    color: "rgba(31,26,23,0.28)",
    width: 2.2,
    passes: 2,
    boil: 1.4,
    seed: 104,
    frameIdx
  });

  drawSketchLine(ctx, padX + 42, padTop + 14, padX + 42, H - padBot - 14, {
    color: "rgba(37, 99, 235, 0.16)",
    width: 2,
    passes: 1,
    boil: 1.0,
    seed: 105,
    frameIdx
  });

  const ringCount = 14;
  for (let r = 0; r < ringCount; r++) {
    const rx = 110 + r * ((W - 220) / (ringCount - 1));
    ctx.save();
    ctx.fillStyle = "#D8CEBC";
    ctx.beginPath();
    ctx.arc(rx, padTop + 26, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(31,26,23,0.4)";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    drawSketchLine(ctx, rx - 4, 24, rx - 4, padTop + 26, {
      color: COL_INK,
      width: 3.4,
      passes: 2,
      boil: 1.1,
      seed: 200 + r * 7,
      frameIdx
    });
    drawSketchLine(ctx, rx + 5, 24, rx + 5, padTop + 26, {
      color: COL_INK,
      width: 2.5,
      passes: 2,
      boil: 1.1,
      seed: 201 + r * 7,
      frameIdx
    });
  }

  const gridSize = 330;
  const step = 66;
  const baseY = -groundLift * 0.25;
  for (let g = -gridSize; g <= gridSize; g += step) {
    const a1 = project3D(cam, g, baseY, -gridSize);
    const a2 = project3D(cam, g, baseY, gridSize);
    drawSketchLine(ctx, a1.x, a1.y, a2.x, a2.y, {
      color: "rgba(37, 99, 235, 0.13)",
      width: 1.8,
      passes: 1,
      boil: 1.1,
      seed: 400 + g,
      frameIdx
    });

    const b1 = project3D(cam, -gridSize, baseY, g);
    const b2 = project3D(cam, gridSize, baseY, g);
    drawSketchLine(ctx, b1.x, b1.y, b2.x, b2.y, {
      color: "rgba(37, 99, 235, 0.13)",
      width: 1.8,
      passes: 1,
      boil: 1.1,
      seed: 500 + g,
      frameIdx
    });
  }

  const c1 = project3D(cam, -gridSize, baseY, -gridSize);
  const c2 = project3D(cam, gridSize, baseY, -gridSize);
  const c3 = project3D(cam, gridSize, baseY, gridSize);
  const c4 = project3D(cam, -gridSize, baseY, gridSize);
  const sheetCorners = [c1, c2, c3, c4];
  for (let i = 0; i < 4; i++) {
    const cur = sheetCorners[i];
    const nxt = sheetCorners[(i + 1) % 4];
    const prv = sheetCorners[(i + 3) % 4];
    drawSketchLine(
      ctx,
      cur.x,
      cur.y,
      cur.x + (nxt.x - cur.x) * 0.18,
      cur.y + (nxt.y - cur.y) * 0.18,
      {
        color: COL_INK,
        width: 3.4,
        passes: 2,
        boil: 1.8,
        seed: 610 + i * 11,
        frameIdx
      }
    );
    drawSketchLine(
      ctx,
      cur.x,
      cur.y,
      cur.x + (prv.x - cur.x) * 0.18,
      cur.y + (prv.y - cur.y) * 0.18,
      {
        color: COL_INK,
        width: 3.4,
        passes: 2,
        boil: 1.8,
        seed: 650 + i * 11,
        frameIdx
      }
    );
  }
}

function drawRiverAndBridge(
  ctx: CanvasRenderingContext2D,
  cam: Camera3D,
  drawProg: number,
  popScale: number,
  hoverY: number,
  frameIdx: number
): Point2D | null {
  if (drawProg <= 0.001) return null;

  const riverSamples = 20;
  const leftBank: [number, number, number][] = [];
  const rightBank: [number, number, number][] = [];

  for (let i = 0; i <= riverSamples; i++) {
    const u = i / riverSamples;
    const wz = -310 + u * 620;
    const wx = Math.sin(u * Math.PI * 1.45 - 0.35) * 85 - 25;
    const halfW = 36 + Math.sin(u * Math.PI) * 8;
    leftBank.push([wx - halfW, hoverY, wz]);
    rightBank.push([wx + halfW, hoverY, wz]);
  }

  const bankProg = clamp01(drawProg * 1.35);
  const tipA = drawSketchPolyline3D(ctx, cam, leftBank, {
    progress: bankProg,
    color: COL_BLUE,
    width: 3.6,
    passes: 3,
    boil: 2.3,
    seed: 1200,
    frameIdx
  });
  drawSketchPolyline3D(ctx, cam, rightBank, {
    progress: bankProg,
    color: COL_BLUE,
    width: 3.6,
    passes: 3,
    boil: 2.3,
    seed: 1250,
    frameIdx
  });

  const rippleCount = 8;
  for (let r = 0; r < rippleCount; r++) {
    const uStart = (r / rippleCount + frameIdx * 0.025) % 0.85;
    const rPts: [number, number, number][] = [];
    for (let k = 0; k <= 4; k++) {
      const uu = uStart + k * 0.032;
      const wz = -300 + uu * 600;
      const wx =
        Math.sin(uu * Math.PI * 1.45 - 0.35) * 85 - 25 + Math.sin(k * 2.1 + r) * 11;
      rPts.push([wx, hoverY, wz]);
    }
    drawSketchPolyline3D(ctx, cam, rPts, {
      progress: clamp01((drawProg - 0.15) * 1.4),
      color: COL_BLUE,
      width: 2.4,
      passes: 2,
      boil: 2.0,
      seed: 1300 + r * 19,
      frameIdx
    });
  }

  const bridgeProg = clamp01((drawProg - 0.25) / 0.75);
  if (bridgeProg <= 0.001) return tipA;

  const bzCenter = 95;
  const bxCenter =
    Math.sin(((bzCenter + 310) / 620) * Math.PI * 1.45 - 0.35) * 85 - 25;
  const span = 128;
  const depth = 46;
  const archH = 6 + popScale * 34;

  const frontDeck: [number, number, number][] = [];
  const backDeck: [number, number, number][] = [];
  const frontRail: [number, number, number][] = [];
  const backRail: [number, number, number][] = [];

  const steps = 10;
  for (let i = 0; i <= steps; i++) {
    const f = i / steps;
    const x = bxCenter - span * 0.5 + f * span;
    const yDeck = hoverY + Math.sin(f * Math.PI) * archH;
    const yRail = yDeck + 4 + popScale * 15;
    frontDeck.push([x, yDeck, bzCenter + depth * 0.5]);
    backDeck.push([x, yDeck, bzCenter - depth * 0.5]);
    frontRail.push([x, yRail, bzCenter + depth * 0.5]);
    backRail.push([x, yRail, bzCenter - depth * 0.5]);
  }

  if (popScale > 0.05) {
    const poly2D = frontDeck
      .concat([...frontRail].reverse())
      .map((p) => project3D(cam, p[0], p[1], p[2]));
    drawCrossHatchPolygon(ctx, poly2D, {
      color: COL_ORANGE,
      spacing: 9,
      angle: -0.5,
      width: 2.4,
      boil: 1.8,
      progress: clamp01(popScale),
      seed: 1450,
      frameIdx,
      fillTint: "rgba(255, 106, 19, 0.14)"
    });
  }

  const bTip = drawSketchPolyline3D(ctx, cam, frontDeck, {
    progress: bridgeProg,
    color: COL_INK,
    width: 3.6,
    passes: 3,
    boil: 2.1,
    seed: 1410,
    frameIdx
  });
  drawSketchPolyline3D(ctx, cam, backDeck, {
    progress: bridgeProg,
    color: COL_INK,
    width: 3.2,
    passes: 2,
    boil: 2.1,
    seed: 1420,
    frameIdx
  });
  drawSketchPolyline3D(ctx, cam, frontRail, {
    progress: bridgeProg,
    color: COL_INK,
    width: 2.8,
    passes: 2,
    boil: 2.0,
    seed: 1430,
    frameIdx
  });
  drawSketchPolyline3D(ctx, cam, backRail, {
    progress: bridgeProg,
    color: COL_INK,
    width: 2.5,
    passes: 2,
    boil: 2.0,
    seed: 1440,
    frameIdx
  });

  const postCount = Math.floor(steps * bridgeProg);
  for (let i = 0; i <= postCount; i += 2) {
    const p1 = project3D(cam, frontDeck[i][0], frontDeck[i][1], frontDeck[i][2]);
    const p2 = project3D(cam, frontRail[i][0], frontRail[i][1], frontRail[i][2]);
    drawSketchLine(ctx, p1.x, p1.y, p2.x, p2.y, {
      color: COL_INK,
      width: 2.5,
      passes: 2,
      boil: 1.6,
      seed: 1470 + i * 5,
      frameIdx
    });

    const d1 = project3D(cam, frontDeck[i][0], frontDeck[i][1], frontDeck[i][2]);
    const d2 = project3D(cam, backDeck[i][0], backDeck[i][1], backDeck[i][2]);
    drawSketchLine(ctx, d1.x, d1.y, d2.x, d2.y, {
      color: COL_INK,
      width: 2.4,
      passes: 2,
      boil: 1.6,
      seed: 1490 + i * 5,
      frameIdx
    });
  }

  return bTip || tipA;
}

function faceArea(pts: Point2D[]): number {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const j = (i + 1) % pts.length;
    a += pts[i].x * pts[j].y - pts[j].x * pts[i].y;
  }
  return a * 0.5;
}

function drawBuilding3D(
  ctx: CanvasRenderingContext2D,
  cam: Camera3D,
  cfg: BuildingCfg,
  drawProg: number,
  popScale: number,
  hatchProg: number,
  hoverY: number,
  frameIdx: number
): Point2D | null {
  if (drawProg <= 0.001) return null;

  const { x, z, w, d, wallH, roofH, isTower, seed } = cfg;

  const curWallH = 3 + (wallH - 3) * popScale;
  const curRoofH = 2 + (roofH - 2) * popScale;
  const y0 = hoverY;
  const y1 = y0 + curWallH;
  const yPeak = y1 + curRoofH;

  const hw = w * 0.5;
  const hd = d * 0.5;

  const base: [number, number, number][] = [
    [x - hw, y0, z + hd],
    [x + hw, y0, z + hd],
    [x + hw, y0, z - hd],
    [x - hw, y0, z - hd]
  ];
  const top: [number, number, number][] = [
    [x - hw, y1, z + hd],
    [x + hw, y1, z + hd],
    [x + hw, y1, z - hd],
    [x - hw, y1, z - hd]
  ];

  const roofPts: [number, number, number][] = isTower
    ? [[x, yPeak, z]]
    : [
        [x, yPeak, z + hd],
        [x, yPeak, z - hd]
      ];

  const pBase = base.map((p) => project3D(cam, p[0], p[1], p[2]));
  const pTop = top.map((p) => project3D(cam, p[0], p[1], p[2]));
  const pRoof = roofPts.map((p) => project3D(cam, p[0], p[1], p[2]));

  if (hatchProg > 0.01 && popScale > 0.08) {
    const wallFaces = [
      { idx: [0, 1] as const, shade: 0.45, double: false },
      { idx: [1, 2] as const, shade: 1.0, double: true },
      { idx: [2, 3] as const, shade: 0.85, double: true },
      { idx: [3, 0] as const, shade: 0.35, double: false }
    ];

    for (let f = 0; f < 4; f++) {
      const [i1, i2] = wallFaces[f].idx;
      const quad = [pBase[i1], pBase[i2], pTop[i2], pTop[i1]];
      if (faceArea(quad) < 0) {
        ctx.save();
        ctx.fillStyle = COL_PAPER_HILITE;
        ctx.beginPath();
        ctx.moveTo(quad[0].x, quad[0].y);
        ctx.lineTo(quad[1].x, quad[1].y);
        ctx.lineTo(quad[2].x, quad[2].y);
        ctx.lineTo(quad[3].x, quad[3].y);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        if (wallFaces[f].shade > 0.55) {
          drawCrossHatchPolygon(ctx, quad, {
            color: COL_ORANGE,
            spacing: isTower ? 10 : 11,
            angle: -0.62,
            width: 2.7,
            boil: 1.9,
            progress: hatchProg,
            doubleHatch: wallFaces[f].double,
            seed: seed + f * 71,
            frameIdx,
            fillTint: "rgba(255, 106, 19, 0.12)"
          });
        }
      }
    }

    if (isTower) {
      const spireFaces = [
        [pTop[0], pTop[1], pRoof[0]],
        [pTop[1], pTop[2], pRoof[0]],
        [pTop[2], pTop[3], pRoof[0]],
        [pTop[3], pTop[0], pRoof[0]]
      ];
      for (let f = 0; f < 4; f++) {
        const tri = spireFaces[f];
        if (faceArea(tri) < 0) {
          ctx.save();
          ctx.fillStyle = COL_PAPER_HILITE;
          ctx.beginPath();
          ctx.moveTo(tri[0].x, tri[0].y);
          ctx.lineTo(tri[1].x, tri[1].y);
          ctx.lineTo(tri[2].x, tri[2].y);
          ctx.closePath();
          ctx.fill();
          ctx.restore();

          drawCrossHatchPolygon(ctx, tri, {
            color: COL_ORANGE,
            spacing: 8.5,
            angle: f % 2 === 0 ? -0.45 : -0.95,
            width: 2.8,
            boil: 1.8,
            progress: hatchProg,
            doubleHatch: f === 1 || f === 2,
            seed: seed + 300 + f * 41,
            frameIdx,
            fillTint: "rgba(255, 106, 19, 0.22)"
          });
        }
      }
    } else {
      const roofPolys = [
        { poly: [pTop[0], pTop[1], pRoof[0]], hatch: false },
        { poly: [pTop[2], pTop[3], pRoof[1]], hatch: true },
        { poly: [pTop[1], pTop[2], pRoof[1], pRoof[0]], hatch: true },
        { poly: [pTop[3], pTop[0], pRoof[0], pRoof[1]], hatch: true }
      ];
      for (let f = 0; f < roofPolys.length; f++) {
        const rp = roofPolys[f].poly;
        if (faceArea(rp) < 0) {
          ctx.save();
          ctx.fillStyle = COL_PAPER_HILITE;
          ctx.beginPath();
          ctx.moveTo(rp[0].x, rp[0].y);
          for (let k = 1; k < rp.length; k++) ctx.lineTo(rp[k].x, rp[k].y);
          ctx.closePath();
          ctx.fill();
          ctx.restore();

          if (roofPolys[f].hatch) {
            drawCrossHatchPolygon(ctx, rp, {
              color: COL_ORANGE,
              spacing: 9,
              angle: -0.75,
              width: 2.8,
              boil: 1.8,
              progress: hatchProg,
              doubleHatch: f === 2,
              seed: seed + 400 + f * 53,
              frameIdx,
              fillTint: "rgba(255, 106, 19, 0.2)"
            });
          }
        }
      }
    }
  }

  const edges: [ProjectedPoint, ProjectedPoint][] = [];
  for (let i = 0; i < 4; i++) edges.push([pBase[i], pBase[(i + 1) % 4]]);
  for (let i = 0; i < 4; i++) edges.push([pBase[i], pTop[i]]);
  for (let i = 0; i < 4; i++) edges.push([pTop[i], pTop[(i + 1) % 4]]);

  if (isTower) {
    for (let i = 0; i < 4; i++) edges.push([pTop[i], pRoof[0]]);
  } else {
    edges.push([pTop[0], pRoof[0]]);
    edges.push([pTop[1], pRoof[0]]);
    edges.push([pTop[2], pRoof[1]]);
    edges.push([pTop[3], pRoof[1]]);
    edges.push([pRoof[0], pRoof[1]]);
  }

  const totalEdges = edges.length;
  const scaledProg = clamp01(drawProg) * totalEdges;
  let lastTip: Point2D = { x: pBase[0].x, y: pBase[0].y };

  for (let e = 0; e < totalEdges; e++) {
    const ep = clamp01(scaledProg - e);
    if (ep <= 0) break;
    const [a, b] = edges[e];
    drawSketchLine(ctx, a.x, a.y, b.x, b.y, {
      color: COL_INK,
      width: isTower ? 3.8 : 3.4,
      passes: 3,
      boil: 2.2,
      seed: seed + e * 29,
      frameIdx,
      progress: ep
    });
    lastTip = {
      x: a.x + (b.x - a.x) * ep,
      y: a.y + (b.y - a.y) * ep
    };
  }

  if (popScale > 0.35 && drawProg > 0.85) {
    const detailAlpha = clamp01((popScale - 0.35) / 0.45);
    ctx.save();
    ctx.globalAlpha = detailAlpha;

    if (isTower) {
      const cCenter = project3D(cam, x, y0 + curWallH * 0.72, z + hd + 1);
      const cRim = project3D(cam, x + hw * 0.48, y0 + curWallH * 0.72, z + hd + 1);
      const rPx = Math.max(8, Math.hypot(cRim.x - cCenter.x, cRim.y - cCenter.y));

      ctx.fillStyle = COL_PAPER_HILITE;
      ctx.beginPath();
      ctx.arc(cCenter.x, cCenter.y, rPx, 0, Math.PI * 2);
      ctx.fill();

      for (let pass = 0; pass < 2; pass++) {
        const s = hash32(seed + 888 + pass * 17 + frameIdx * 101);
        ctx.strokeStyle = COL_INK;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(
          cCenter.x + randSigned(s) * 1.4,
          cCenter.y + randSigned(s + 1) * 1.4,
          rPx,
          0,
          Math.PI * 2
        );
        ctx.stroke();
      }

      const minAng = frameIdx * 0.18;
      drawSketchLine(
        ctx,
        cCenter.x,
        cCenter.y,
        cCenter.x + Math.cos(minAng) * rPx * 0.68,
        cCenter.y + Math.sin(minAng) * rPx * 0.68,
        {
          color: COL_ORANGE,
          width: 3.2,
          passes: 2,
          boil: 1.0,
          seed: seed + 901,
          frameIdx
        }
      );
      drawSketchLine(
        ctx,
        cCenter.x,
        cCenter.y,
        cCenter.x + Math.cos(-0.9) * rPx * 0.48,
        cCenter.y + Math.sin(-0.9) * rPx * 0.48,
        {
          color: COL_INK,
          width: 3.2,
          passes: 2,
          boil: 1.0,
          seed: seed + 902,
          frameIdx
        }
      );

      const fTop = project3D(cam, x, yPeak + 28 * popScale, z);
      const fBase = project3D(cam, x, yPeak, z);
      drawSketchLine(ctx, fBase.x, fBase.y, fTop.x, fTop.y, {
        color: COL_INK,
        width: 3,
        passes: 2,
        boil: 1.5,
        seed: seed + 910,
        frameIdx
      });
      const wave = Math.sin(frameIdx * 0.65) * 6;
      const flagTip = { x: fTop.x + 28, y: fTop.y + 8 + wave };
      const flagMid = { x: fTop.x, y: fTop.y + 15 };
      drawSketchLine(ctx, fTop.x, fTop.y, flagTip.x, flagTip.y, {
        color: COL_ORANGE,
        width: 3.2,
        passes: 2,
        boil: 1.4,
        seed: seed + 911,
        frameIdx
      });
      drawSketchLine(ctx, flagTip.x, flagTip.y, flagMid.x, flagMid.y, {
        color: COL_ORANGE,
        width: 3.2,
        passes: 2,
        boil: 1.4,
        seed: seed + 912,
        frameIdx
      });
    } else {
      const dBL = project3D(cam, x - hw * 0.22, y0, z + hd + 1);
      const dBR = project3D(cam, x + hw * 0.22, y0, z + hd + 1);
      const dTR = project3D(cam, x + hw * 0.22, y0 + curWallH * 0.56, z + hd + 1);
      const dTL = project3D(cam, x - hw * 0.22, y0 + curWallH * 0.56, z + hd + 1);

      drawCrossHatchPolygon(ctx, [dBL, dBR, dTR, dTL], {
        color: COL_BLUE,
        spacing: 7,
        angle: 0.3,
        width: 2.2,
        boil: 1.2,
        progress: 1,
        seed: seed + 710,
        frameIdx
      });
      drawSketchLine(ctx, dBL.x, dBL.y, dTL.x, dTL.y, {
        color: COL_INK,
        width: 2.6,
        passes: 2,
        boil: 1.3,
        seed: seed + 711,
        frameIdx
      });
      drawSketchLine(ctx, dTL.x, dTL.y, dTR.x, dTR.y, {
        color: COL_INK,
        width: 2.6,
        passes: 2,
        boil: 1.3,
        seed: seed + 712,
        frameIdx
      });
      drawSketchLine(ctx, dTR.x, dTR.y, dBR.x, dBR.y, {
        color: COL_INK,
        width: 2.6,
        passes: 2,
        boil: 1.3,
        seed: seed + 713,
        frameIdx
      });
    }

    ctx.restore();
  }

  return lastTip;
}

function drawScribbleTree3D(
  ctx: CanvasRenderingContext2D,
  cam: Camera3D,
  cfg: TreeCfg,
  drawProg: number,
  popScale: number,
  hoverY: number,
  frameIdx: number
): Point2D | null {
  if (drawProg <= 0.001) return null;
  const { x, z, r, h, seed } = cfg;

  const trunkH = 4 + h * popScale;
  const pBase = project3D(cam, x, hoverY, z);
  const pTop = project3D(cam, x, hoverY + trunkH, z);

  const trunkProg = clamp01(drawProg * 2.2);
  drawSketchLine(ctx, pBase.x, pBase.y, pTop.x, pTop.y, {
    color: COL_INK,
    width: 4.2,
    passes: 3,
    boil: 1.8,
    seed,
    frameIdx,
    progress: trunkProg
  });

  const crownProg = clamp01((drawProg - 0.25) / 0.75);
  if (crownProg <= 0.01) return pTop;

  const radPx = r * pTop.scale * (0.45 + 0.55 * popScale);
  const cy = pTop.y - radPx * 0.45;
  const cx = pTop.x;

  ctx.save();
  ctx.fillStyle = COL_PAPER_HILITE;
  ctx.beginPath();
  ctx.arc(cx, cy, radPx * 0.96, 0, Math.PI * 2 * crownProg);
  ctx.fill();
  ctx.restore();

  const loops = 3;
  const totalSegs = 28;
  const activeSegs = Math.floor(totalSegs * crownProg);
  let tip: Point2D = { x: cx, y: cy };

  for (let l = 0; l < loops; l++) {
    const isOrange = l === 1 && popScale > 0.2;
    const col = isOrange ? COL_ORANGE : COL_INK;
    const w = isOrange ? 2.6 : 3.0;

    ctx.save();
    ctx.strokeStyle = col;
    ctx.lineWidth = w;
    ctx.globalAlpha = isOrange ? 0.72 : 0.88;
    ctx.lineCap = "round";
    ctx.beginPath();

    for (let i = 0; i <= activeSegs; i++) {
      const ang = (i / totalSegs) * Math.PI * 2 + l * 1.1;
      const s = hash32(seed + l * 311 + i * 23 + frameIdx * 199);
      const rr =
        radPx * (0.68 + 0.34 * Math.sin(i * 1.7 + l) + randSigned(s) * 0.12);
      const px = cx + Math.cos(ang) * rr;
      const py = cy + Math.sin(ang) * rr * 0.88;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
      tip = { x: px, y: py };
    }
    ctx.stroke();
    ctx.restore();
  }

  return tip;
}

function drawFloatingGroundShadows(
  ctx: CanvasRenderingContext2D,
  cam: Camera3D,
  hoverY: number,
  floatFactor: number,
  frameIdx: number
): void {
  if (floatFactor <= 0.02) return;
  const shadowSpots = [
    { x: 0, z: -20, rx: 78, rz: 78 },
    { x: -135, z: -65, rx: 66, rz: 58 },
    { x: 138, z: -45, rx: 68, rz: 56 },
    { x: -120, z: 105, rx: 60, rz: 52 },
    { x: 130, z: 120, rx: 62, rz: 54 }
  ];

  for (let idx = 0; idx < shadowSpots.length; idx++) {
    const sp = shadowSpots[idx];
    const shrink = 1 - clamp01(hoverY / 260) * 0.28;
    const c = project3D(cam, sp.x, 0, sp.z);
    const edgeX = project3D(cam, sp.x + sp.rx * shrink, 0, sp.z);
    const edgeZ = project3D(cam, sp.x, 0, sp.z + sp.rz * shrink);

    const rxPx = Math.hypot(edgeX.x - c.x, edgeX.y - c.y);
    const ryPx = Math.max(12, Math.hypot(edgeZ.x - c.x, edgeZ.y - c.y));

    const lines = 7;
    for (let l = -lines; l <= lines; l++) {
      const frac = l / (lines + 1);
      const span = Math.sqrt(Math.max(0, 1 - frac * frac)) * rxPx;
      const ly = c.y + frac * ryPx;
      drawSketchLine(ctx, c.x - span, ly, c.x + span, ly, {
        color: `rgba(31, 26, 23, ${(0.22 * floatFactor).toFixed(3)})`,
        width: 3.0,
        passes: 2,
        boil: 2.2,
        seed: 5500 + idx * 97 + l * 13,
        frameIdx
      });
    }
  }
}

function drawSkySunAndClouds(
  ctx: CanvasRenderingContext2D,
  t: number,
  frameIdx: number,
  reveal: number
): void {
  const alpha = 0.38 + 0.62 * reveal;
  ctx.save();
  ctx.globalAlpha = alpha;

  const sunX = 845;
  const sunY = 265 - (1 - reveal) * 25;
  const sunR = 52;

  ctx.fillStyle = COL_PAPER_HILITE;
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
  ctx.fill();

  const sunPoly: Point2D[] = [];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    sunPoly.push({
      x: sunX + Math.cos(a) * (sunR - 4),
      y: sunY + Math.sin(a) * (sunR - 4)
    });
  }
  drawCrossHatchPolygon(ctx, sunPoly, {
    color: COL_ORANGE,
    spacing: 11,
    angle: -0.5,
    width: 2.6,
    boil: 1.8,
    progress: 1,
    seed: 7100,
    frameIdx
  });

  for (let p = 0; p < 3; p++) {
    const s = hash32(7150 + p * 31 + frameIdx * 113);
    ctx.strokeStyle = COL_INK;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(
      sunX + randSigned(s) * 2.0,
      sunY + randSigned(s + 1) * 2.0,
      sunR + randSigned(s + 2) * 1.6,
      0,
      Math.PI * 2
    );
    ctx.stroke();
  }

  const rayCount = 12;
  const spin = (t / 8) * Math.PI * 2;
  for (let r = 0; r < rayCount; r++) {
    const ang = spin + (r / rayCount) * Math.PI * 2;
    const pulse = (r % 2 === 0 ? 1 : 0.72) + Math.sin(frameIdx * 0.5 + r) * 0.14;
    const r1 = sunR + 14;
    const r2 = sunR + 46 * pulse;
    drawSketchLine(
      ctx,
      sunX + Math.cos(ang) * r1,
      sunY + Math.sin(ang) * r1,
      sunX + Math.cos(ang) * r2,
      sunY + Math.sin(ang) * r2,
      {
        color: r % 2 === 0 ? COL_ORANGE : COL_INK,
        width: r % 2 === 0 ? 4.0 : 3.0,
        passes: 2,
        boil: 2.4,
        seed: 7200 + r * 17,
        frameIdx
      }
    );
  }

  const clouds = [
    { baseX: 255, y: 235, scale: 1.05, ampX: 34, phase: 0.0, seed: 7400 },
    { baseX: 545, y: 345, scale: 0.82, ampX: -28, phase: 1.8, seed: 7500 },
    { baseX: 210, y: 445, scale: 0.72, ampX: 24, phase: 3.4, seed: 7600 }
  ];

  for (const cl of clouds) {
    const cx = cl.baseX + Math.sin((t / 8) * Math.PI * 2 + cl.phase) * cl.ampX;
    const cy = cl.y + Math.cos((t / 8) * Math.PI * 2 + cl.phase) * 7;
    const sc = cl.scale;

    const puffs = [
      { dx: -44 * sc, dy: 6 * sc, r: 28 * sc },
      { dx: -14 * sc, dy: -12 * sc, r: 36 * sc },
      { dx: 24 * sc, dy: -6 * sc, r: 32 * sc },
      { dx: 52 * sc, dy: 8 * sc, r: 24 * sc }
    ];

    ctx.fillStyle = COL_PAPER_HILITE;
    ctx.beginPath();
    for (const pf of puffs) {
      ctx.moveTo(cx + pf.dx + pf.r, cy + pf.dy);
      ctx.arc(cx + pf.dx, cy + pf.dy, pf.r, 0, Math.PI * 2);
    }
    ctx.fill();

    drawSketchLine(ctx, cx - 66 * sc, cy + 28 * sc, cx + 70 * sc, cy + 28 * sc, {
      color: COL_INK,
      width: 3.2,
      passes: 3,
      boil: 2.0,
      seed: cl.seed + 1,
      frameIdx
    });

    for (let p = 0; p < puffs.length; p++) {
      const pf = puffs[p];
      for (let pass = 0; pass < 2; pass++) {
        const s = hash32(cl.seed + 20 + p * 19 + pass * 7 + frameIdx * 131);
        ctx.strokeStyle = COL_INK;
        ctx.lineWidth = 3.0;
        ctx.globalAlpha = alpha * (pass === 0 ? 0.9 : 0.5);
        ctx.beginPath();
        ctx.arc(
          cx + pf.dx + randSigned(s) * 1.8,
          cy + pf.dy + randSigned(s + 1) * 1.8,
          pf.r,
          Math.PI * 0.92,
          Math.PI * 2.08
        );
        ctx.stroke();
      }
    }
  }

  ctx.restore();
}

function drawPaperAirplaneOrbit(
  ctx: CanvasRenderingContext2D,
  cam: Camera3D,
  t: number,
  hoverY: number,
  orbitVisibility: number,
  frameIdx: number
): void {
  if (orbitVisibility <= 0.01) return;

  const orbitRx = 225;
  const orbitRz = 215;
  const baseY = hoverY + 185;

  const planePosAt = (timeSec: number) => {
    const ang = ((timeSec - 3.6) / 2.6) * Math.PI * 2.15 - 0.55;
    return {
      x: Math.cos(ang) * orbitRx,
      y: baseY + Math.sin(ang * 2.0) * 28,
      z: -20 + Math.sin(ang) * orbitRz
    };
  };

  const trailSteps = 22;
  const trailDur = 1.45 * orbitVisibility;
  const trailPts: [number, number, number][] = [];
  for (let i = 0; i <= trailSteps; i++) {
    const u = i / trailSteps;
    const pt = planePosAt(t - (1 - u) * trailDur);
    trailPts.push([pt.x, pt.y, pt.z]);
  }

  for (let i = 0; i < trailPts.length - 1; i++) {
    if (i % 2 === 1) continue;
    const a = project3D(cam, trailPts[i][0], trailPts[i][1], trailPts[i][2]);
    const b = project3D(
      cam,
      trailPts[i + 1][0],
      trailPts[i + 1][1],
      trailPts[i + 1][2]
    );
    const fade = (i / trailPts.length) * orbitVisibility;
    drawSketchLine(ctx, a.x, a.y, b.x, b.y, {
      color: COL_BLUE,
      width: 3.4 * (0.5 + 0.5 * fade),
      passes: 2,
      boil: 2.0,
      seed: 8100 + i * 29,
      frameIdx,
      progress: 1
    });
  }

  const cur = planePosAt(t);
  const ahead = planePosAt(t + 0.06);
  let dx = ahead.x - cur.x;
  let dy = ahead.y - cur.y;
  let dz = ahead.z - cur.z;
  const dLen = Math.hypot(dx, dy, dz) || 1;
  dx /= dLen;
  dy /= dLen;
  dz /= dLen;

  let rx = -dz;
  let rz = dx;
  const rLen = Math.hypot(rx, rz) || 1;
  rx /= rLen;
  rz /= rLen;

  const len = 46 * orbitVisibility;
  const wing = 26 * orbitVisibility;
  const keel = 11 * orbitVisibility;

  const nose = project3D(
    cam,
    cur.x + dx * len * 0.65,
    cur.y + dy * len * 0.65,
    cur.z + dz * len * 0.65
  );
  const tailCenter = project3D(
    cam,
    cur.x - dx * len * 0.35,
    cur.y - dy * len * 0.35,
    cur.z - dz * len * 0.35
  );
  const tailKeel = project3D(
    cam,
    cur.x - dx * len * 0.35,
    cur.y - dy * len * 0.35 - keel,
    cur.z - dz * len * 0.35
  );
  const wingL = project3D(
    cam,
    cur.x - dx * len * 0.35 - rx * wing,
    cur.y - dy * len * 0.35 + 4,
    cur.z - dz * len * 0.35 - rz * wing
  );
  const wingR = project3D(
    cam,
    cur.x - dx * len * 0.35 + rx * wing,
    cur.y - dy * len * 0.35 + 4,
    cur.z - dz * len * 0.35 + rz * wing
  );

  ctx.save();
  ctx.fillStyle = COL_PAPER_HILITE;
  ctx.beginPath();
  ctx.moveTo(nose.x, nose.y);
  ctx.lineTo(wingL.x, wingL.y);
  ctx.lineTo(tailCenter.x, tailCenter.y);
  ctx.lineTo(wingR.x, wingR.y);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  drawCrossHatchPolygon(ctx, [nose, tailCenter, tailKeel], {
    color: COL_ORANGE,
    spacing: 6,
    angle: -0.4,
    width: 2.2,
    boil: 1.2,
    progress: 1,
    seed: 8300,
    frameIdx
  });

  const planeEdges = [
    [nose, wingL],
    [nose, wingR],
    [nose, tailCenter],
    [nose, tailKeel],
    [wingL, tailCenter],
    [wingR, tailCenter],
    [tailCenter, tailKeel]
  ];
  for (let e = 0; e < planeEdges.length; e++) {
    drawSketchLine(
      ctx,
      planeEdges[e][0].x,
      planeEdges[e][0].y,
      planeEdges[e][1].x,
      planeEdges[e][1].y,
      {
        color: COL_INK,
        width: 3.1,
        passes: 3,
        boil: 1.8,
        seed: 8320 + e * 13,
        frameIdx
      }
    );
  }
}

function drawSketchingPencil(
  ctx: CanvasRenderingContext2D,
  tipX: number,
  tipY: number,
  isTouchingPaper: boolean,
  liftHeight: number,
  frameIdx: number
): void {
  ctx.save();
  const px = tipX;
  const py = tipY - liftHeight;

  const shadowDist = liftHeight * 0.65;
  ctx.fillStyle = `rgba(31, 26, 23, ${(0.24 / (1 + liftHeight * 0.012)).toFixed(3)})`;
  ctx.beginPath();
  ctx.ellipse(
    px + 12 + shadowDist,
    tipY + 8 + shadowDist * 0.5,
    22,
    9,
    -0.35,
    0,
    Math.PI * 2
  );
  ctx.fill();

  if (isTouchingPaper) {
    for (let s = 0; s < 3; s++) {
      const seed = hash32(9500 + s * 41 + frameIdx * 89);
      const sx = px - 28 - s * 14 + randSigned(seed) * 6;
      const sy = py - 8 + s * 9 + randSigned(seed + 1) * 5;
      drawSketchLine(ctx, sx, sy, sx - 32, sy + 10, {
        color: s === 1 ? COL_ORANGE : COL_INK,
        width: 2.6,
        passes: 2,
        boil: 1.6,
        seed: 9510 + s,
        frameIdx
      });
    }
  }

  ctx.translate(px, py);
  ctx.rotate(-0.88 + Math.sin(frameIdx * 0.45) * 0.035);

  const coneLen = 78;
  const barrelLen = 360;
  const radius = 21;

  ctx.fillStyle = "#F3DFC1";
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(coneLen, -radius);
  ctx.lineTo(coneLen, radius);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = COL_INK;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(25, -6.7);
  ctx.lineTo(25, 6.7);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = COL_PAPER_HILITE;
  ctx.fillRect(coneLen, -radius, barrelLen, radius * 2);

  ctx.fillStyle = COL_ORANGE;
  ctx.fillRect(coneLen, -radius * 0.34, barrelLen, radius * 0.68);

  drawCrossHatchPolygon(
    ctx,
    [
      { x: coneLen, y: radius * 0.34 },
      { x: coneLen + barrelLen, y: radius * 0.34 },
      { x: coneLen + barrelLen, y: radius },
      { x: coneLen, y: radius }
    ],
    {
      color: COL_INK,
      spacing: 12,
      angle: 0.75,
      width: 2.0,
      boil: 1.2,
      progress: 1,
      seed: 9600,
      frameIdx
    }
  );

  const fStart = coneLen + barrelLen;
  ctx.fillStyle = "#D6D1C7";
  ctx.fillRect(fStart, -radius, 34, radius * 2);
  ctx.fillStyle = COL_ORANGE;
  ctx.beginPath();
  ctx.roundRect(fStart + 34, -radius + 1, 36, (radius - 1) * 2, [0, 10, 10, 0]);
  ctx.fill();

  const outlineSegs: [number, number, number, number][] = [
    [0, 0, coneLen, -radius],
    [0, 0, coneLen, radius],
    [coneLen, -radius, coneLen, radius],
    [coneLen, -radius, fStart + 68, -radius],
    [coneLen, radius, fStart + 68, radius],
    [coneLen, -radius * 0.34, fStart, -radius * 0.34],
    [coneLen, radius * 0.34, fStart, radius * 0.34],
    [fStart, -radius, fStart, radius],
    [fStart + 34, -radius, fStart + 34, radius]
  ];
  for (let i = 0; i < outlineSegs.length; i++) {
    const [x1, y1, x2, y2] = outlineSegs[i];
    drawSketchLine(ctx, x1, y1, x2, y2, {
      color: COL_INK,
      width: 3.4,
      passes: 3,
      boil: 1.7,
      seed: 9700 + i * 19,
      frameIdx
    });
  }

  ctx.restore();
}

const CITY_BUILDINGS: BuildingCfg[] = [
  { id: "tower", x: 0, z: -20, w: 86, d: 86, wallH: 225, roofH: 96, isTower: true, seed: 2100 },
  { id: "house_nw", x: -145, z: -85, w: 94, d: 80, wallH: 105, roofH: 52, isTower: false, seed: 2200 },
  { id: "house_ne", x: 148, z: -70, w: 98, d: 84, wallH: 118, roofH: 56, isTower: false, seed: 2300 },
  { id: "house_sw", x: -135, z: 115, w: 88, d: 76, wallH: 92, roofH: 48, isTower: false, seed: 2400 },
  { id: "house_se", x: 142, z: 125, w: 96, d: 82, wallH: 110, roofH: 54, isTower: false, seed: 2500 }
];

const CITY_TREES: TreeCfg[] = [
  { x: -225, z: -15, r: 28, h: 36, seed: 3100 },
  { x: -205, z: 185, r: 24, h: 30, seed: 3200 },
  { x: 220, z: 25, r: 30, h: 38, seed: 3300 },
  { x: 215, z: -165, r: 25, h: 32, seed: 3400 },
  { x: 45, z: -175, r: 27, h: 34, seed: 3500 }
];

export function renderScribble3dShowcase(
  targetCtx: CanvasRenderingContext2D,
  w: number,
  h: number,
  elapsedSec: number
): void {
  const safeT = Number.isFinite(elapsedSec) ? elapsedSec : 0;
  const wrappedT = ((safeT % 8) + 8) % 8;

  const FPS = 12;
  const frameIdx = Math.floor(wrappedT * FPS);
  const stepT = frameIdx / FPS;

  const wireProgress =
    stepT < 2.4
      ? clamp01(0.18 + 0.82 * (stepT / 2.3))
      : stepT > 7.65
        ? clamp01(1.0 - ((stepT - 7.65) / 0.35) * 0.82)
        : 1.0;

  let popScale = 0;
  if (stepT >= 2.4 && stepT < 6.2) {
    const popT = clamp01((stepT - 2.4) / 0.85);
    popScale = easeOutBack(popT);
  } else if (stepT >= 6.2) {
    const foldT = clamp01((stepT - 6.2) / 1.15);
    popScale = 1.0 - easeInOutCubic(foldT);
  }

  let hatchProg = 0;
  if (stepT >= 2.65 && stepT < 6.1) {
    hatchProg = smoothstep(2.65, 3.55, stepT);
  } else if (stepT >= 6.1) {
    hatchProg = 1.0 - smoothstep(6.1, 7.05, stepT);
  }

  const floatEnv =
    smoothstep(3.35, 4.05, stepT) * (1.0 - smoothstep(5.95, 6.65, stepT));
  const bobOffset =
    floatEnv > 0 ? Math.sin((stepT - 3.4) * 3.2) * 14 * floatEnv : 0;
  const hoverY = floatEnv * 54 + bobOffset;

  const planeVis =
    smoothstep(3.55, 3.95, stepT) * (1.0 - smoothstep(5.85, 6.25, stepT));

  const tiltUp =
    smoothstep(2.35, 3.45, stepT) * (1.0 - smoothstep(6.25, 7.55, stepT));
  const pitch = 0.24 + tiltUp * 0.44;
  const orbitYaw =
    -0.58 +
    Math.sin(floatEnv * Math.PI * 0.5) * 0.36 * Math.sin((stepT - 3.5) * 1.35);
  const pullback =
    smoothstep(6.15, 7.45, stepT) * (1.0 - smoothstep(7.45, 8.0, stepT));
  const camDist = 1160 - tiltUp * 85 + pullback * 150;
  const camCenterY = 1090 + tiltUp * 95;

  const cam = createCamera(orbitYaw, pitch, camDist, camCenterY, 1340);

  targetCtx.save();
  targetCtx.clearRect(0, 0, w, h);
  const scale = Math.max(w / W, h / H);
  const dx = (w - W * scale) * 0.5;
  const dy = (h - H * scale) * 0.5;
  targetCtx.translate(dx, dy);
  targetCtx.scale(scale, scale);

  drawSketchbookBackground(targetCtx, frameIdx, cam, hoverY);
  drawSkySunAndClouds(targetCtx, stepT, frameIdx, tiltUp);
  drawFloatingGroundShadows(targetCtx, cam, hoverY, floatEnv, frameIdx);

  const riverBridgeProg = clamp01(wireProgress * 1.45);
  const lastRiverTip = drawRiverAndBridge(
    targetCtx,
    cam,
    riverBridgeProg,
    popScale,
    hoverY,
    frameIdx
  );

  type Drawable =
    | { type: "building"; depth: number; item: BuildingCfg; prog: number }
    | { type: "tree"; depth: number; item: TreeCfg; prog: number };

  const drawables: Drawable[] = [];
  for (let i = 0; i < CITY_BUILDINGS.length; i++) {
    const b = CITY_BUILDINGS[i];
    const depth = project3D(cam, b.x, hoverY, b.z).z;
    const startSlot = i * 0.14;
    const bProg = clamp01((wireProgress - startSlot) / (1.0 - startSlot * 0.7));
    drawables.push({ type: "building", depth, item: b, prog: bProg });
  }

  for (let i = 0; i < CITY_TREES.length; i++) {
    const tr = CITY_TREES[i];
    const depth = project3D(cam, tr.x, hoverY, tr.z).z;
    const startSlot = 0.35 + i * 0.1;
    const tProg = clamp01((wireProgress - startSlot) / 0.45);
    drawables.push({ type: "tree", depth, item: tr, prog: tProg });
  }

  drawables.sort((a, b) => b.depth - a.depth);

  let activePencilTip: Point2D = lastRiverTip || { x: 420, y: 1120 };
  for (const d of drawables) {
    if (d.type === "building") {
      const tip = drawBuilding3D(
        targetCtx,
        cam,
        d.item,
        d.prog,
        popScale,
        hatchProg,
        hoverY,
        frameIdx
      );
      if (tip && d.prog > 0 && d.prog < 0.999) {
        activePencilTip = tip;
      }
    } else {
      const tip = drawScribbleTree3D(
        targetCtx,
        cam,
        d.item,
        d.prog,
        popScale,
        hoverY,
        frameIdx
      );
      if (tip && d.prog > 0 && d.prog < 0.999) {
        activePencilTip = tip;
      }
    }
  }

  drawPaperAirplaneOrbit(targetCtx, cam, stepT, hoverY, planeVis, frameIdx);

  const startAnchor = project3D(cam, -160, 0, -240);
  if (stepT < 2.4) {
    const lift = stepT > 2.25 ? ((stepT - 2.25) / 0.15) * 45 : 0;
    drawSketchingPencil(
      targetCtx,
      activePencilTip.x,
      activePencilTip.y,
      lift === 0,
      lift,
      frameIdx
    );
  } else if (stepT >= 6.85) {
    const retT = easeInOutCubic((stepT - 6.85) / 1.15);
    const parkX = W + 240;
    const parkY = 580;
    const curX = parkX + (startAnchor.x - parkX) * retT;
    const curY = parkY + (startAnchor.y - parkY) * retT;
    const lift = (1.0 - retT) * 140;
    drawSketchingPencil(targetCtx, curX, curY, retT > 0.92, lift, frameIdx);
  }

  targetCtx.restore();
}

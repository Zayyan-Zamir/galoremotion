const W = 1080;
const H = 1920;

const COL_BG_TOP = "#0F2A4D";
const COL_BG_BOT = "#163A68";
const COL_GRID_MINOR = "rgba(158, 194, 234, 0.085)";
const COL_GRID_MAJOR = "rgba(158, 194, 234, 0.21)";
const COL_WHITE = "#F0F7FF";
const COL_WHITE_DIM = "rgba(240, 247, 255, 0.36)";
const COL_CYAN = "#38BDF8";
const COL_CYAN_GLOW = "rgba(56, 189, 248, 0.28)";
const COL_AMBER = "#FBBF24";

function hash32(n: number): number {
  let x = (n | 0) ^ 0x9e3779b9;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  return (x ^ (x >>> 16)) >>> 0;
}

function rand01(seed: number): number {
  return hash32(seed) / 4294967296;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothstep(e0: number, e1: number, x: number): number {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
}

function easeInOutCubic(x: number): number {
  const t = clamp01(x);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function easeOutBack(x: number): number {
  const t = clamp01(x);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

function setLineStyle(
  ctx: CanvasRenderingContext2D,
  color: string,
  width: number,
  dash: number[] = []
): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.setLineDash(dash);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
}

function drawCornerBrackets(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  h: number,
  len: number,
  color: string,
  width = 2
): void {
  const hw = w * 0.5;
  const hh = h * 0.5;
  setLineStyle(ctx, color, width);
  ctx.beginPath();
  ctx.moveTo(cx - hw, cy - hh + len);
  ctx.lineTo(cx - hw, cy - hh);
  ctx.lineTo(cx - hw + len, cy - hh);
  ctx.moveTo(cx + hw - len, cy - hh);
  ctx.lineTo(cx + hw, cy - hh);
  ctx.lineTo(cx + hw, cy - hh + len);
  ctx.moveTo(cx + hw, cy + hh - len);
  ctx.lineTo(cx + hw, cy + hh);
  ctx.lineTo(cx + hw - len, cy + hh);
  ctx.moveTo(cx - hw + len, cy + hh);
  ctx.lineTo(cx - hw, cy + hh);
  ctx.lineTo(cx - hw, cy + hh - len);
  ctx.stroke();
}

function drawRightAngleMarker(
  ctx: CanvasRenderingContext2D,
  vx: number,
  vy: number,
  dx1: number,
  dy1: number,
  dx2: number,
  dy2: number,
  size: number,
  color: string
): void {
  setLineStyle(ctx, color, 1.5);
  ctx.beginPath();
  ctx.moveTo(vx + dx1 * size, vy + dy1 * size);
  ctx.lineTo(vx + (dx1 + dx2) * size, vy + (dy1 + dy2) * size);
  ctx.lineTo(vx + dx2 * size, vy + dy2 * size);
  ctx.stroke();
}

function drawArrowHead(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  size: number,
  color: string
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-size, -size * 0.38);
  ctx.lineTo(-size * 0.78, 0);
  ctx.lineTo(-size, size * 0.38);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawDimensionLine(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  offset: number,
  label: string,
  progress: number,
  color = COL_CYAN
): void {
  if (progress <= 0.01) return;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 1) return;
  const ux = dx / len;
  const uy = dy / len;
  const nx = -uy;
  const ny = ux;

  const p1x = x1 + nx * offset;
  const p1y = y1 + ny * offset;
  const p2x = x2 + nx * offset;
  const p2y = y2 + ny * offset;

  const alpha = clamp01(progress * 1.4);
  ctx.save();
  ctx.globalAlpha *= alpha;

  setLineStyle(ctx, COL_WHITE_DIM, 1.3, [4, 4]);
  ctx.beginPath();
  ctx.moveTo(x1 + nx * 8, y1 + ny * 8);
  ctx.lineTo(p1x + nx * 10, p1y + ny * 10);
  ctx.moveTo(x2 + nx * 8, y2 + ny * 8);
  ctx.lineTo(p2x + nx * 10, p2y + ny * 10);
  ctx.stroke();

  const mx = (p1x + p2x) * 0.5;
  const my = (p1y + p2y) * 0.5;
  const halfDraw = easeInOutCubic(progress) * (len * 0.5);
  const ax = mx - ux * halfDraw;
  const ay = my - uy * halfDraw;
  const bx = mx + ux * halfDraw;
  const by = my + uy * halfDraw;

  setLineStyle(ctx, color, 2, []);
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.lineTo(bx, by);
  ctx.stroke();

  if (progress > 0.35) {
    const ang = Math.atan2(dy, dx);
    drawArrowHead(ctx, bx, by, ang, 11, color);
    drawArrowHead(ctx, ax, ay, ang + Math.PI, 11, color);
  }

  if (progress > 0.45 && label) {
    ctx.font = "bold 20px 'Courier New', monospace";
    const tw = ctx.measureText(label).width;
    ctx.fillStyle = "#0D2442";
    ctx.fillRect(mx - tw * 0.5 - 8, my - 13, tw + 16, 26);
    setLineStyle(ctx, color, 1.2);
    ctx.strokeRect(mx - tw * 0.5 - 8, my - 13, tw + 16, 26);
    ctx.fillStyle = COL_WHITE;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, mx, my + 1);
  }

  ctx.restore();
}

function drawBlueprintSheet(ctx: CanvasRenderingContext2D, t: number): void {
  const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
  bgGrad.addColorStop(0, COL_BG_TOP);
  bgGrad.addColorStop(0.55, COL_BG_BOT);
  bgGrad.addColorStop(1, "#0C213D");
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  const radGrad = ctx.createRadialGradient(
    W * 0.5,
    H * 0.45,
    80,
    W * 0.5,
    H * 0.45,
    1080
  );
  radGrad.addColorStop(0, "rgba(56, 189, 248, 0.09)");
  radGrad.addColorStop(1, "rgba(6, 17, 34, 0.48)");
  ctx.fillStyle = radGrad;
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = "rgba(240, 247, 255, 0.03)";
  for (let i = 0; i < 160; i++) {
    const gx = rand01(i * 17 + 3) * W;
    const gy = rand01(i * 31 + 9) * H;
    ctx.fillRect(gx, gy, 2, 2);
  }

  const marginOuter = 36;
  const marginInner = 64;
  const gridW = W - marginInner * 2;
  const gridH = H - marginInner * 2;

  setLineStyle(ctx, COL_GRID_MINOR, 1);
  ctx.beginPath();
  for (let x = marginInner; x <= W - marginInner; x += 20) {
    ctx.moveTo(x, marginInner);
    ctx.lineTo(x, H - marginInner);
  }
  for (let y = marginInner; y <= H - marginInner; y += 20) {
    ctx.moveTo(marginInner, y);
    ctx.lineTo(W - marginInner, y);
  }
  ctx.stroke();

  setLineStyle(ctx, COL_GRID_MAJOR, 1.3);
  ctx.beginPath();
  for (let x = marginInner; x <= W - marginInner; x += 100) {
    ctx.moveTo(x, marginInner);
    ctx.lineTo(x, H - marginInner);
  }
  for (let y = marginInner; y <= H - marginInner; y += 100) {
    ctx.moveTo(marginInner, y);
    ctx.lineTo(W - marginInner, y);
  }
  ctx.stroke();

  const scanY = marginInner + (((t / 8) * gridH * 2) % gridH);
  const scanGrad = ctx.createLinearGradient(0, scanY - 70, 0, scanY + 12);
  scanGrad.addColorStop(0, "rgba(56, 189, 248, 0)");
  scanGrad.addColorStop(0.85, "rgba(56, 189, 248, 0.09)");
  scanGrad.addColorStop(1, "rgba(56, 189, 248, 0.24)");
  ctx.fillStyle = scanGrad;
  ctx.fillRect(
    marginInner,
    Math.max(marginInner, scanY - 70),
    gridW,
    Math.min(82, H - marginInner - scanY + 70)
  );

  setLineStyle(ctx, COL_WHITE, 2.5);
  ctx.strokeRect(
    marginOuter,
    marginOuter,
    W - marginOuter * 2,
    H - marginOuter * 2
  );
  setLineStyle(ctx, COL_CYAN, 1.6);
  ctx.strokeRect(marginInner, marginInner, gridW, gridH);

  ctx.fillStyle = COL_WHITE_DIM;
  ctx.font = "bold 16px 'Courier New', monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const cols = ["A", "B", "C", "D", "E"];
  for (let i = 0; i < cols.length; i++) {
    const zx = marginInner + (gridW / cols.length) * (i + 0.5);
    ctx.fillText(cols[i], zx, (marginOuter + marginInner) * 0.5);
    ctx.fillText(cols[i], zx, H - (marginOuter + marginInner) * 0.5);
    if (i > 0) {
      const tx = marginInner + (gridW / cols.length) * i;
      setLineStyle(ctx, COL_WHITE_DIM, 1.5);
      ctx.beginPath();
      ctx.moveTo(tx, marginOuter);
      ctx.lineTo(tx, marginInner);
      ctx.moveTo(tx, H - marginInner);
      ctx.lineTo(tx, H - marginOuter);
      ctx.stroke();
    }
  }
  for (let j = 0; j < 8; j++) {
    const zy = marginInner + (gridH / 8) * (j + 0.5);
    ctx.fillText(String(j + 1), (marginOuter + marginInner) * 0.5, zy);
    ctx.fillText(String(j + 1), W - (marginOuter + marginInner) * 0.5, zy);
    if (j > 0) {
      const ty = marginInner + (gridH / 8) * j;
      setLineStyle(ctx, COL_WHITE_DIM, 1.5);
      ctx.beginPath();
      ctx.moveTo(marginOuter, ty);
      ctx.lineTo(marginInner, ty);
      ctx.moveTo(W - marginInner, ty);
      ctx.lineTo(W - marginOuter, ty);
      ctx.stroke();
    }
  }

  const crossPts: [number, number][] = [
    [marginInner + 28, marginInner + 28],
    [W - marginInner - 28, marginInner + 28],
    [marginInner + 28, H - marginInner - 28]
  ];
  for (const [cx, cy] of crossPts) {
    setLineStyle(ctx, COL_CYAN, 1.5);
    ctx.beginPath();
    ctx.arc(cx, cy, 10, 0, Math.PI * 2);
    ctx.moveTo(cx - 16, cy);
    ctx.lineTo(cx + 16, cy);
    ctx.moveTo(cx, cy - 16);
    ctx.lineTo(cx, cy + 16);
    ctx.stroke();
  }

  const hdrX = marginInner + 24;
  const hdrY = marginInner + 20;
  ctx.textAlign = "left";
  ctx.fillStyle = COL_CYAN;
  ctx.font = "bold 18px 'Courier New', monospace";
  ctx.fillText("SYS // AUTONOMOUS LOGISTICS UAV", hdrX + 36, hdrY + 8);
  ctx.fillStyle = COL_WHITE;
  ctx.font = "bold 24px 'Courier New', monospace";
  ctx.fillText("CETAK BIRU DRONE PENGANTAR PAKET", hdrX + 36, hdrY + 34);

  ctx.textAlign = "right";
  ctx.fillStyle = COL_AMBER;
  ctx.font = "bold 19px 'Courier New', monospace";
  const cyclePct = Math.round(((t % 8) / 8) * 100);
  ctx.fillText(
    `T+${t.toFixed(2)}s // CYCLE ${String(cyclePct).padStart(3, "0")}%`,
    W - marginInner - 56,
    hdrY + 12
  );
  ctx.fillStyle = COL_WHITE_DIM;
  ctx.font = "16px 'Courier New', monospace";
  ctx.fillText(
    "TOLERANSI: ±0.05mm | SATUAN: MM",
    W - marginInner - 56,
    hdrY + 36
  );

  const tbW = 490;
  const tbH = 156;
  const tbX = W - marginInner - tbW;
  const tbY = H - marginInner - tbH;

  ctx.fillStyle = "rgba(11, 29, 54, 0.9)";
  ctx.fillRect(tbX, tbY, tbW, tbH);
  setLineStyle(ctx, COL_WHITE, 2);
  ctx.strokeRect(tbX, tbY, tbW, tbH);

  setLineStyle(ctx, COL_CYAN, 1.3);
  ctx.beginPath();
  ctx.moveTo(tbX, tbY + 42);
  ctx.lineTo(tbX + tbW, tbY + 42);
  ctx.moveTo(tbX, tbY + 98);
  ctx.lineTo(tbX + tbW, tbY + 98);
  ctx.moveTo(tbX + 245, tbY + 42);
  ctx.lineTo(tbX + 245, tbY + tbH);
  ctx.stroke();

  ctx.textAlign = "left";
  ctx.fillStyle = COL_CYAN;
  ctx.font = "bold 15px 'Courier New', monospace";
  ctx.fillText("KOP GAMBAR TEKNIK // AEROSPACE CAD", tbX + 14, tbY + 22);

  ctx.fillStyle = COL_WHITE_DIM;
  ctx.font = "13px 'Courier New', monospace";
  ctx.fillText("UNIT MODEL", tbX + 14, tbY + 58);
  ctx.fillText("NO. DWG", tbX + 258, tbY + 58);
  ctx.fillText("SKALA / TEGANGAN", tbX + 14, tbY + 114);
  ctx.fillText("PROYEKSI", tbX + 258, tbY + 114);

  ctx.fillStyle = COL_WHITE;
  ctx.font = "bold 18px 'Courier New', monospace";
  ctx.fillText("DRONE-X4 CARGO", tbX + 14, tbY + 80);
  ctx.fillText("BP-2026-04-REV.A", tbX + 258, tbY + 80);
  ctx.fillText("1:2.5  |  12V DC", tbX + 14, tbY + 136);
  ctx.fillStyle = COL_AMBER;
  ctx.fillText("ORTO / ISOMETRIK", tbX + 258, tbY + 136);
}

function drawOrthographicViews(
  ctx: CanvasRenderingContext2D,
  t: number,
  traceProg: number,
  calibProg: number,
  rotorSpeed: number,
  rotorGlow: number,
  morphOut: number
): void {
  if (morphOut >= 0.995) return;
  const viewAlpha = 1 - smoothstep(0.0, 0.85, morphOut);
  const shiftY = morphOut * -90;

  ctx.save();
  ctx.globalAlpha = viewAlpha;
  ctx.translate(0, shiftY);

  const cx = 540;
  const cy = 620;
  const armSpan = 195;
  const rotorR = 112;

  const axisLen = lerp(140, 340, clamp01(traceProg * 2.2));
  setLineStyle(ctx, COL_CYAN, 1.4, [14, 6, 3, 6]);
  ctx.beginPath();
  ctx.moveTo(cx - axisLen, cy);
  ctx.lineTo(cx + axisLen, cy);
  ctx.moveTo(cx, cy - axisLen);
  ctx.lineTo(cx, cy + axisLen);
  ctx.stroke();

  const diagLen = lerp(90, 275, clamp01(traceProg * 2.0));
  setLineStyle(ctx, COL_WHITE_DIM, 1.2, [8, 6]);
  ctx.beginPath();
  ctx.moveTo(cx - diagLen, cy - diagLen);
  ctx.lineTo(cx + diagLen, cy + diagLen);
  ctx.moveTo(cx + diagLen, cy - diagLen);
  ctx.lineTo(cx - diagLen, cy + diagLen);
  ctx.stroke();

  drawRightAngleMarker(ctx, cx, cy, 1, 0, 0, -1, 18, COL_CYAN);

  const c1Prog = clamp01(traceProg * 2.5);
  const c2Prog = clamp01((traceProg - 0.12) * 2.2);
  setLineStyle(ctx, COL_WHITE_DIM, 1.3, [5, 5]);
  ctx.beginPath();
  ctx.arc(cx, cy, 128, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * c1Prog);
  ctx.stroke();

  setLineStyle(ctx, COL_CYAN_GLOW, 1.5, [10, 6]);
  ctx.beginPath();
  ctx.arc(
    cx,
    cy,
    armSpan * Math.SQRT2,
    -Math.PI * 0.25,
    -Math.PI * 0.25 + Math.PI * 2 * c2Prog
  );
  ctx.stroke();

  drawCornerBrackets(ctx, cx, cy, 740, 620, 28, COL_CYAN, 2);
  ctx.textAlign = "left";
  ctx.fillStyle = COL_CYAN;
  ctx.font = "bold 20px 'Courier New', monospace";
  ctx.fillText("FIG.01 // TAMPAK ATAS (PLAN VIEW)", cx - 352, cy - 282);

  setLineStyle(ctx, COL_AMBER, 2);
  ctx.beginPath();
  ctx.moveTo(cx, cy - 255);
  ctx.lineTo(cx, cy - 295);
  ctx.stroke();
  drawArrowHead(ctx, cx, cy - 298, -Math.PI * 0.5, 11, COL_AMBER);
  ctx.fillStyle = COL_AMBER;
  ctx.font = "bold 15px 'Courier New', monospace";
  ctx.textAlign = "center";
  ctx.fillText("FWD", cx, cy - 308);

  const armProg = clamp01((traceProg - 0.15) * 2.4);
  const motors = [
    { x: cx - armSpan, y: cy - armSpan, id: "M1", cw: 1 },
    { x: cx + armSpan, y: cy - armSpan, id: "M2", cw: -1 },
    { x: cx + armSpan, y: cy + armSpan, id: "M3", cw: 1 },
    { x: cx - armSpan, y: cy + armSpan, id: "M4", cw: -1 }
  ];

  for (let i = 0; i < motors.length; i++) {
    const m = motors[i];
    const mx = lerp(cx, m.x, armProg);
    const my = lerp(cy, m.y, armProg);

    const ang = Math.atan2(m.y - cy, m.x - cx);
    const px = -Math.sin(ang) * 11;
    const py = Math.cos(ang) * 11;

    setLineStyle(ctx, COL_WHITE, 2.4);
    ctx.beginPath();
    ctx.moveTo(cx + px, cy + py);
    ctx.lineTo(mx + px, my + py);
    ctx.moveTo(cx - px, cy - py);
    ctx.lineTo(mx - px, my - py);
    ctx.stroke();

    if (armProg > 0.5) {
      const t1x = lerp(cx, m.x, 0.45);
      const t1y = lerp(cy, m.y, 0.45);
      const t2x = lerp(cx, m.x, 0.72);
      const t2y = lerp(cy, m.y, 0.72);
      setLineStyle(ctx, COL_CYAN, 1.4);
      ctx.beginPath();
      ctx.moveTo(t1x + px, t1y + py);
      ctx.lineTo(t2x - px, t2y - py);
      ctx.stroke();
    }

    if (armProg > 0.65) {
      const mScale = clamp01((armProg - 0.65) / 0.35);
      setLineStyle(ctx, COL_WHITE, 2.5);
      ctx.beginPath();
      ctx.arc(m.x, m.y, 26 * mScale, 0, Math.PI * 2);
      ctx.stroke();

      setLineStyle(ctx, COL_CYAN, 1.6);
      ctx.beginPath();
      ctx.arc(m.x, m.y, 15 * mScale, 0, Math.PI * 2);
      ctx.stroke();

      setLineStyle(
        ctx,
        rotorGlow > 0.1 ? COL_CYAN : COL_WHITE_DIM,
        rotorGlow > 0.1 ? 2.2 : 1.3,
        [12, 8]
      );
      ctx.beginPath();
      ctx.arc(m.x, m.y, rotorR * mScale, 0, Math.PI * 2);
      ctx.stroke();

      const baseSpin = t * (2.2 + rotorSpeed * 26) * m.cw + i * 0.8;
      if (rotorGlow > 0.05) {
        ctx.save();
        ctx.globalAlpha *= rotorGlow;
        setLineStyle(ctx, COL_CYAN, 3.2, [34, 24]);
        ctx.beginPath();
        ctx.arc(m.x, m.y, rotorR * 0.88, baseSpin, baseSpin + Math.PI * 1.65);
        ctx.stroke();

        setLineStyle(ctx, COL_WHITE, 2.0, [18, 30]);
        ctx.beginPath();
        ctx.arc(
          m.x,
          m.y,
          rotorR * 0.66,
          -baseSpin * 1.3,
          -baseSpin * 1.3 + Math.PI * 1.5
        );
        ctx.stroke();
        ctx.restore();
      }

      ctx.save();
      ctx.globalAlpha *= lerp(1.0, 0.25, rotorGlow);
      ctx.translate(m.x, m.y);
      ctx.rotate(baseSpin);
      setLineStyle(ctx, COL_WHITE, 2);
      ctx.fillStyle = "rgba(56, 189, 248, 0.15)";
      ctx.beginPath();
      ctx.ellipse(0, 0, rotorR * 0.94 * mScale, 9 * mScale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      if (calibProg > 0.01) {
        const pulse = 0.65 + 0.35 * Math.sin(t * 18 + i * 1.5);
        ctx.save();
        ctx.globalAlpha *= calibProg * pulse;
        setLineStyle(ctx, COL_AMBER, 3);
        ctx.beginPath();
        ctx.arc(m.x, m.y, 38, 0, Math.PI * 2);
        ctx.stroke();
        drawCornerBrackets(ctx, m.x, m.y, 92, 92, 14, COL_AMBER, 2.2);
        ctx.fillStyle = COL_AMBER;
        ctx.font = "bold 16px 'Courier New', monospace";
        ctx.textAlign = "left";
        ctx.fillText(`${m.id}:OK`, m.x + 34, m.y - 36);
        ctx.restore();
      }
    }
  }

  const bodyProg = clamp01((traceProg - 0.25) * 2.5);
  if (bodyProg > 0.01) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(bodyProg, bodyProg);

    ctx.fillStyle = "rgba(15, 42, 77, 0.85)";
    setLineStyle(ctx, COL_WHITE, 2.8);
    ctx.beginPath();
    ctx.moveTo(-48, -86);
    ctx.lineTo(48, -86);
    ctx.lineTo(74, -56);
    ctx.lineTo(74, 56);
    ctx.lineTo(48, 86);
    ctx.lineTo(-48, 86);
    ctx.lineTo(-74, 56);
    ctx.lineTo(-74, -56);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    setLineStyle(ctx, COL_CYAN, 1.8);
    ctx.strokeRect(-42, -48, 84, 96);
    ctx.beginPath();
    ctx.arc(0, -64, 12, 0, Math.PI * 2);
    ctx.stroke();

    setLineStyle(ctx, COL_WHITE_DIM, 1.2);
    ctx.beginPath();
    for (let hx = -32; hx <= 32; hx += 16) {
      ctx.moveTo(hx, -40);
      ctx.lineTo(hx + 10, 40);
    }
    ctx.stroke();

    if (calibProg > 0.01) {
      ctx.save();
      ctx.globalAlpha *= calibProg;
      setLineStyle(ctx, COL_AMBER, 2.8);
      ctx.strokeRect(-54, -60, 108, 120);
      ctx.fillStyle = COL_AMBER;
      ctx.font = "bold 17px 'Courier New', monospace";
      ctx.textAlign = "center";
      ctx.fillText("IMU + GPS LOCK", 0, 108);
      ctx.restore();
    }

    ctx.restore();
  }

  const dimProg1 = clamp01((traceProg - 0.45) * 2.2);
  drawDimensionLine(
    ctx,
    cx - armSpan,
    cy - armSpan,
    cx + armSpan,
    cy - armSpan,
    -142,
    "420mm",
    dimProg1,
    COL_CYAN
  );

  const dimProg2 = clamp01((traceProg - 0.58) * 2.2);
  drawDimensionLine(
    ctx,
    cx + armSpan - rotorR,
    cy + armSpan,
    cx + armSpan + rotorR,
    cy + armSpan,
    135,
    "Ø 180mm",
    dimProg2,
    COL_WHITE
  );

  const sx = 540;
  const sy = 1280;

  setLineStyle(ctx, COL_WHITE, 2);
  ctx.beginPath();
  ctx.moveTo(sx - 350, sy + 135);
  ctx.lineTo(sx + 350, sy + 135);
  ctx.stroke();

  setLineStyle(ctx, COL_WHITE_DIM, 1.4);
  ctx.beginPath();
  for (let gx = sx - 330; gx <= sx + 330; gx += 24) {
    ctx.moveTo(gx, sy + 135);
    ctx.lineTo(gx - 12, sy + 150);
  }
  ctx.stroke();

  setLineStyle(ctx, COL_CYAN, 1.4, [12, 6, 3, 6]);
  ctx.beginPath();
  ctx.moveTo(sx, sy - 165);
  ctx.lineTo(sx, sy + 165);
  ctx.stroke();
  drawRightAngleMarker(ctx, sx, sy + 135, 1, 0, 0, -1, 16, COL_CYAN);

  drawCornerBrackets(ctx, sx, sy + 10, 740, 380, 26, COL_CYAN, 2);
  ctx.textAlign = "left";
  ctx.fillStyle = COL_CYAN;
  ctx.font = "bold 20px 'Courier New', monospace";
  ctx.fillText("FIG.02 // TAMPAK SAMPING (SIDE ELEVATION)", sx - 352, sy - 152);

  const sideProg = clamp01((traceProg - 0.3) * 2.2);
  if (sideProg > 0.01) {
    ctx.save();
    ctx.globalAlpha *= sideProg;

    setLineStyle(ctx, COL_WHITE, 2.8);
    ctx.beginPath();
    ctx.moveTo(sx - 135, sy + 42);
    ctx.lineTo(sx - 165, sy + 133);
    ctx.moveTo(sx + 135, sy + 42);
    ctx.lineTo(sx + 165, sy + 133);
    ctx.moveTo(sx - 205, sy + 133);
    ctx.lineTo(sx + 205, sy + 133);
    ctx.stroke();

    ctx.fillStyle = "rgba(56, 189, 248, 0.12)";
    setLineStyle(ctx, COL_CYAN, 2.4);
    ctx.fillRect(sx - 92, sy + 36, 184, 84);
    ctx.strokeRect(sx - 92, sy + 36, 184, 84);

    setLineStyle(ctx, COL_AMBER, 2);
    ctx.strokeRect(sx - 68, sy + 26, 22, 16);
    ctx.strokeRect(sx + 46, sy + 26, 22, 16);

    ctx.fillStyle = COL_WHITE;
    ctx.font = "bold 17px 'Courier New', monospace";
    ctx.textAlign = "center";
    ctx.fillText("CARGO POD // 2.5KG", sx, sy + 84);

    ctx.fillStyle = "rgba(15, 42, 77, 0.9)";
    setLineStyle(ctx, COL_WHITE, 2.8);
    ctx.beginPath();
    ctx.moveTo(sx - 130, sy + 26);
    ctx.lineTo(sx - 105, sy - 24);
    ctx.lineTo(sx + 105, sy - 24);
    ctx.lineTo(sx + 130, sy + 26);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    setLineStyle(ctx, COL_WHITE, 2.6);
    ctx.beginPath();
    ctx.moveTo(sx - 115, sy - 8);
    ctx.lineTo(sx - 245, sy - 22);
    ctx.moveTo(sx + 115, sy - 8);
    ctx.lineTo(sx + 245, sy - 22);
    ctx.stroke();

    for (const dir of [-1, 1]) {
      const mx = sx + dir * 245;
      const my = sy - 22;
      setLineStyle(ctx, COL_WHITE, 2.4);
      ctx.strokeRect(mx - 16, my - 26, 32, 36);

      setLineStyle(ctx, rotorGlow > 0.1 ? COL_CYAN : COL_WHITE, 3);
      ctx.beginPath();
      ctx.moveTo(mx - 105, my - 34);
      ctx.lineTo(mx + 105, my - 34);
      ctx.stroke();

      if (rotorGlow > 0.05) {
        ctx.save();
        ctx.globalAlpha *= rotorGlow;
        setLineStyle(ctx, COL_CYAN, 2, [10, 8]);
        ctx.beginPath();
        ctx.ellipse(mx, my - 34, 108, 10, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    const batDimProg = clamp01((traceProg - 0.65) * 2.5);
    if (batDimProg > 0.05) {
      ctx.save();
      ctx.globalAlpha *= batDimProg;
      setLineStyle(ctx, calibProg > 0.1 ? COL_AMBER : COL_CYAN, 2);
      ctx.beginPath();
      ctx.moveTo(sx + 75, sy - 10);
      ctx.lineTo(sx + 165, sy - 86);
      ctx.lineTo(sx + 285, sy - 86);
      ctx.stroke();
      ctx.fillStyle = calibProg > 0.1 ? COL_AMBER : COL_WHITE;
      ctx.font = "bold 19px 'Courier New', monospace";
      ctx.textAlign = "left";
      ctx.fillText("12V LI-HV", sx + 172, sy - 94);
      ctx.restore();
    }

    drawDimensionLine(
      ctx,
      sx - 205,
      sy + 133,
      sx - 205,
      sy - 56,
      -95,
      "210mm",
      clamp01((traceProg - 0.62) * 2.4),
      COL_CYAN
    );

    ctx.restore();
  }

  if (calibProg > 0.01) {
    ctx.save();
    ctx.globalAlpha *= calibProg;
    const bw = 540;
    const bh = 46;
    ctx.fillStyle = "rgba(15, 42, 77, 0.92)";
    ctx.fillRect(540 - bw * 0.5, 985, bw, bh);
    setLineStyle(ctx, COL_AMBER, 2.2);
    ctx.strokeRect(540 - bw * 0.5, 985, bw, bh);

    ctx.fillStyle = COL_AMBER;
    ctx.font = "bold 20px 'Courier New', monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const dots = ".".repeat(1 + (Math.floor(t * 8) % 3));
    ctx.fillText(`DIAGNOSTIK ESC & SENSOR${dots} [12V OK]`, 540, 1009);
    ctx.restore();
  }

  ctx.restore();
}

function drawIsometricRotor(
  ctx: CanvasRenderingContext2D,
  rx: number,
  ry: number,
  t: number,
  idx: number
): void {
  const spin = t * 28 + idx * 1.4;
  const pulseLift = 12 + Math.sin(t * 12 + idx) * 6;

  setLineStyle(ctx, COL_CYAN, 2.2, [18, 12]);
  ctx.beginPath();
  ctx.ellipse(rx, ry, 92, 46, 0, 0, Math.PI * 2);
  ctx.stroke();

  setLineStyle(ctx, COL_WHITE, 2.5);
  ctx.beginPath();
  ctx.ellipse(rx, ry, 84, 42, 0, spin, spin + 1.4);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(rx, ry, 84, 42, 0, spin + Math.PI, spin + Math.PI + 1.4);
  ctx.stroke();

  const arrowTop = ry - 64 - pulseLift;
  setLineStyle(ctx, COL_AMBER, 2.6);
  ctx.beginPath();
  ctx.moveTo(rx, ry - 12);
  ctx.lineTo(rx, arrowTop);
  ctx.stroke();
  drawArrowHead(ctx, rx, arrowTop - 4, -Math.PI * 0.5, 11, COL_AMBER);
}

function drawIsometricDroneScene(
  ctx: CanvasRenderingContext2D,
  t: number,
  isoAlpha: number,
  hoverHeight: number,
  pitchAngle: number
): void {
  if (isoAlpha <= 0.01) return;

  ctx.save();
  ctx.globalAlpha = isoAlpha;

  const baseCx = 540;
  const groundCy = 1240;

  const COS30 = 0.8660254;
  const SIN30 = 0.5;
  const iso = (x: number, y: number, z: number) => ({
    x: (x - y) * COS30,
    y: (x + y) * SIN30 - z
  });

  ctx.save();
  ctx.translate(baseCx, groundCy);
  const gridHalf = 360;
  const step = 60;
  setLineStyle(ctx, "rgba(56, 189, 248, 0.34)", 1.5);
  ctx.beginPath();
  for (let g = -gridHalf; g <= gridHalf; g += step) {
    const a1 = iso(g, -gridHalf, 0);
    const a2 = iso(g, gridHalf, 0);
    ctx.moveTo(a1.x, a1.y);
    ctx.lineTo(a2.x, a2.y);

    const b1 = iso(-gridHalf, g, 0);
    const b2 = iso(gridHalf, g, 0);
    ctx.moveTo(b1.x, b1.y);
    ctx.lineTo(b2.x, b2.y);
  }
  ctx.stroke();

  const shadowScale = lerp(1.0, 0.72, clamp01(hoverHeight / 260));
  ctx.save();
  ctx.scale(shadowScale, shadowScale * 0.58);
  setLineStyle(ctx, COL_CYAN, 2, [10, 8]);
  ctx.fillStyle = "rgba(56, 189, 248, 0.12)";
  ctx.beginPath();
  ctx.arc(0, 0, 210, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  setLineStyle(ctx, COL_AMBER, 1.8, [8, 6]);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, -hoverHeight);
  ctx.stroke();

  if (hoverHeight > 20) {
    const altMeters = (hoverHeight / 110).toFixed(2);
    ctx.fillStyle = "#0D2442";
    ctx.fillRect(16, -hoverHeight * 0.5 - 15, 164, 30);
    setLineStyle(ctx, COL_AMBER, 1.4);
    ctx.strokeRect(16, -hoverHeight * 0.5 - 15, 164, 30);
    ctx.fillStyle = COL_AMBER;
    ctx.font = "bold 17px 'Courier New', monospace";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(`ALT +${altMeters}m`, 26, -hoverHeight * 0.5 + 1);
  }
  ctx.restore();

  const windStreamCount = 6;
  for (let w = 0; w < windStreamCount; w++) {
    const wy = 620 + w * 92;
    const speed = 420 + (w % 3) * 90;
    const phase = ((t * speed + w * 210) % 960) - 120;
    const wx1 = 100 + phase;
    const wx2 = wx1 + 130 + (w % 2) * 45;
    if (wx2 > 110 && wx1 < 970) {
      const c1 = Math.max(110, wx1);
      const c2 = Math.min(970, wx2);
      setLineStyle(ctx, "rgba(56, 189, 248, 0.45)", 1.8, [16, 10]);
      ctx.beginPath();
      ctx.moveTo(c1, wy);
      ctx.lineTo(c2, wy);
      ctx.stroke();
      drawArrowHead(ctx, c2, wy, 0, 9, COL_CYAN);
    }
  }

  ctx.fillStyle = "rgba(13, 36, 66, 0.88)";
  ctx.fillRect(102, 480, 275, 64);
  setLineStyle(ctx, COL_CYAN, 1.8);
  ctx.strokeRect(102, 480, 275, 64);
  ctx.textAlign = "left";
  ctx.fillStyle = COL_CYAN;
  ctx.font = "bold 16px 'Courier New', monospace";
  ctx.fillText("VECTOR ANGIN // SIMULASI", 116, 504);
  ctx.fillStyle = COL_WHITE;
  ctx.font = "bold 20px 'Courier New', monospace";
  const windVal = (6.2 + Math.sin(t * 5) * 0.3).toFixed(1);
  ctx.fillText(`WIND: ${windVal} m/s  [STABIL]`, 116, 528);

  const droneCy = groundCy - hoverHeight;
  ctx.save();
  ctx.translate(baseCx, droneCy);
  ctx.rotate(pitchAngle);

  const drawIsoBox = (
    cx3: number,
    cy3: number,
    cz3: number,
    sx3: number,
    sy3: number,
    sz3: number,
    strokeCol: string,
    fillCol: string
  ) => {
    const hx = sx3 * 0.5;
    const hy = sy3 * 0.5;
    const topPts = [
      iso(cx3 - hx, cy3 - hy, cz3 + sz3),
      iso(cx3 + hx, cy3 - hy, cz3 + sz3),
      iso(cx3 + hx, cy3 + hy, cz3 + sz3),
      iso(cx3 - hx, cy3 + hy, cz3 + sz3)
    ];
    const botPts = [
      iso(cx3 - hx, cy3 - hy, cz3),
      iso(cx3 + hx, cy3 - hy, cz3),
      iso(cx3 + hx, cy3 + hy, cz3),
      iso(cx3 - hx, cy3 + hy, cz3)
    ];

    ctx.fillStyle = fillCol;
    setLineStyle(ctx, strokeCol, 2.2);

    ctx.beginPath();
    ctx.moveTo(topPts[3].x, topPts[3].y);
    ctx.lineTo(topPts[2].x, topPts[2].y);
    ctx.lineTo(botPts[2].x, botPts[2].y);
    ctx.lineTo(botPts[3].x, botPts[3].y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(topPts[2].x, topPts[2].y);
    ctx.lineTo(topPts[1].x, topPts[1].y);
    ctx.lineTo(botPts[1].x, botPts[1].y);
    ctx.lineTo(botPts[2].x, botPts[2].y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(topPts[0].x, topPts[0].y);
    ctx.lineTo(topPts[1].x, topPts[1].y);
    ctx.lineTo(topPts[2].x, topPts[2].y);
    ctx.lineTo(topPts[3].x, topPts[3].y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  };

  setLineStyle(ctx, COL_WHITE, 2.6);
  for (const side of [-75, 75]) {
    const s1 = iso(-115, side, -68);
    const s2 = iso(115, side, -68);
    const leg1Top = iso(-65, side * 0.7, -10);
    const leg1Bot = iso(-75, side, -68);
    const leg2Top = iso(65, side * 0.7, -10);
    const leg2Bot = iso(75, side, -68);
    ctx.beginPath();
    ctx.moveTo(s1.x, s1.y);
    ctx.lineTo(s2.x, s2.y);
    ctx.moveTo(leg1Top.x, leg1Top.y);
    ctx.lineTo(leg1Bot.x, leg1Bot.y);
    ctx.moveTo(leg2Top.x, leg2Top.y);
    ctx.lineTo(leg2Bot.x, leg2Bot.y);
    ctx.stroke();
  }

  drawIsoBox(0, 0, -62, 108, 92, 54, COL_CYAN, "rgba(15, 42, 77, 0.92)");

  const isoArmSpan = 175;
  const isoArms = [
    { x: -isoArmSpan, y: -isoArmSpan, id: "M1" },
    { x: isoArmSpan, y: -isoArmSpan, id: "M2" },
    { x: -isoArmSpan, y: isoArmSpan, id: "M4" },
    { x: isoArmSpan, y: isoArmSpan, id: "M3" }
  ];

  for (let idx = 0; idx < 2; idx++) {
    const a = isoArms[idx];
    const p0 = iso(0, 0, 14);
    const p1 = iso(a.x, a.y, 24);
    setLineStyle(ctx, COL_WHITE, 4.5);
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.stroke();
    setLineStyle(ctx, COL_CYAN, 1.8);
    ctx.stroke();

    drawIsoBox(a.x, a.y, 12, 26, 26, 24, COL_WHITE, "#0F2A4D");
    const rotCenter = iso(a.x, a.y, 40);
    drawIsometricRotor(ctx, rotCenter.x, rotCenter.y, t, idx);
  }

  drawIsoBox(0, 0, -4, 126, 106, 36, COL_WHITE, "rgba(22, 58, 104, 0.95)");
  drawIsoBox(38, 0, 32, 30, 30, 14, COL_AMBER, "#0F2A4D");

  for (let idx = 2; idx < 4; idx++) {
    const a = isoArms[idx];
    const p0 = iso(0, 0, 14);
    const p1 = iso(a.x, a.y, 24);
    setLineStyle(ctx, COL_WHITE, 4.5);
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.stroke();
    setLineStyle(ctx, COL_CYAN, 1.8);
    ctx.stroke();

    drawIsoBox(a.x, a.y, 12, 26, 26, 24, COL_WHITE, "#0F2A4D");
    const rotCenter = iso(a.x, a.y, 40);
    drawIsometricRotor(ctx, rotCenter.x, rotCenter.y, t, idx);
  }

  ctx.restore();

  const gx = 748;
  const gy = 480;
  const gw = 230;
  const gh = 170;

  ctx.fillStyle = "rgba(13, 36, 66, 0.9)";
  ctx.fillRect(gx, gy, gw, gh);
  setLineStyle(ctx, COL_CYAN, 1.8);
  ctx.strokeRect(gx, gy, gw, gh);

  ctx.textAlign = "left";
  ctx.fillStyle = COL_AMBER;
  ctx.font = "bold 16px 'Courier New', monospace";
  ctx.fillText("DAYA ANGKAT (LIFT)", gx + 14, gy + 24);

  const liftForce = (18.4 + Math.sin(t * 7.5) * 0.6).toFixed(1);
  ctx.fillStyle = COL_WHITE;
  ctx.font = "bold 21px 'Courier New', monospace";
  ctx.fillText(`+${liftForce} N  [98.4%]`, gx + 14, gy + 50);

  setLineStyle(ctx, COL_WHITE_DIM, 1, [4, 4]);
  ctx.beginPath();
  ctx.moveTo(gx + 14, gy + 112);
  ctx.lineTo(gx + gw - 14, gy + 112);
  ctx.stroke();

  setLineStyle(ctx, COL_CYAN, 2.4);
  ctx.beginPath();
  for (let px = 0; px <= gw - 28; px += 4) {
    const wave =
      Math.sin(px * 0.08 - t * 14) * 16 + Math.cos(px * 0.19 + t * 9) * 6;
    const wy = gy + 112 + wave;
    if (px === 0) ctx.moveTo(gx + 14 + px, wy);
    else ctx.lineTo(gx + 14 + px, wy);
  }
  ctx.stroke();

  ctx.restore();
}

function drawApprovedStamp(
  ctx: CanvasRenderingContext2D,
  t: number,
  stampAlpha: number,
  stampScale: number
): void {
  if (stampAlpha <= 0.01) return;

  const blink =
    t > 6.72 && t < 7.12
      ? Math.sin((t - 6.72) * 38) > -0.35
        ? 1
        : 0.28
      : 1;

  ctx.save();
  ctx.globalAlpha = stampAlpha * blink;
  ctx.translate(540, 995);
  ctx.rotate(-0.075);
  ctx.scale(stampScale, stampScale);

  const sw = 540;
  const sh = 148;

  ctx.fillStyle = "rgba(11, 29, 54, 0.94)";
  ctx.fillRect(-sw * 0.5, -sh * 0.5, sw, sh);

  setLineStyle(ctx, COL_AMBER, 5);
  ctx.strokeRect(-sw * 0.5, -sh * 0.5, sw, sh);
  setLineStyle(ctx, COL_CYAN, 2);
  ctx.strokeRect(-sw * 0.5 + 10, -sh * 0.5 + 10, sw - 20, sh - 20);

  ctx.fillStyle = COL_AMBER;
  const rivets: [number, number][] = [
    [-sw * 0.5 + 22, -sh * 0.5 + 22],
    [sw * 0.5 - 22, -sh * 0.5 + 22],
    [-sw * 0.5 + 22, sh * 0.5 - 22],
    [sw * 0.5 - 22, sh * 0.5 - 22]
  ];
  for (const [rx, ry] of rivets) {
    ctx.beginPath();
    ctx.arc(rx, ry, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = COL_AMBER;
  ctx.font = "bold 68px 'Courier New', monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("APPROVED", 0, -10);

  ctx.fillStyle = COL_CYAN;
  ctx.font = "bold 19px 'Courier New', monospace";
  ctx.fillText("KALIBRASI LOLOS // REV-A [100%]", 0, 42);

  ctx.restore();
}

export function renderBlueprintShowcase(
  targetCtx: CanvasRenderingContext2D,
  w: number,
  h: number,
  elapsedSec: number
): void {
  const DURATION = 8;
  const safeT = Number.isFinite(elapsedSec) ? elapsedSec : 0;
  const t = ((safeT % DURATION) + DURATION) % DURATION;

  let traceProg = 1.0;
  if (t < 2.3) {
    traceProg = lerp(0.18, 1.0, easeInOutCubic(t / 2.3));
  } else if (t > 7.3) {
    traceProg = lerp(1.0, 0.18, easeInOutCubic((t - 7.3) / 0.7));
  }

  const calibIn = smoothstep(2.45, 2.75, t);
  const calibOut = 1 - smoothstep(3.65, 4.05, t);
  const calibProg = calibIn * calibOut;

  const rotorIn = smoothstep(2.6, 3.2, t);
  const rotorOut = 1 - smoothstep(6.5, 7.1, t);
  const rotorGlow = rotorIn * rotorOut;

  const morphIn = easeInOutCubic(smoothstep(3.55, 4.15, t));
  const morphOut = easeInOutCubic(smoothstep(6.05, 6.55, t));
  const isoAlpha = morphIn * (1 - morphOut);

  const hoverUp = easeInOutCubic(smoothstep(3.9, 4.6, t));
  const hoverDown = 1 - easeInOutCubic(smoothstep(5.8, 6.45, t));
  const hoverFactor = hoverUp * hoverDown;
  const hoverHeight = hoverFactor * 235 + Math.sin(t * 5.2) * 14 * hoverFactor;
  const pitchAngle = Math.sin(t * 3.4) * 0.045 * hoverFactor;

  const stampIn = smoothstep(6.52, 6.72, t);
  const stampOut = 1 - smoothstep(7.28, 7.65, t);
  const stampAlpha = stampIn * stampOut;
  const stampScale = lerp(1.22, 1.0, easeOutBack(clamp01((t - 6.52) / 0.25)));

  targetCtx.save();
  targetCtx.clearRect(0, 0, w, h);
  const scale = Math.max(w / W, h / H);
  const dx = (w - W * scale) * 0.5;
  const dy = (h - H * scale) * 0.5;
  targetCtx.translate(dx, dy);
  targetCtx.scale(scale, scale);

  drawBlueprintSheet(targetCtx, t);
  drawOrthographicViews(
    targetCtx,
    t,
    traceProg,
    calibProg,
    rotorGlow,
    rotorGlow,
    isoAlpha
  );
  drawIsometricDroneScene(targetCtx, t, isoAlpha, hoverHeight, pitchAngle);
  drawApprovedStamp(targetCtx, t, stampAlpha, stampScale);

  targetCtx.restore();
}

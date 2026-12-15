const W = 1080;
const H = 1920;
const END = 8;

const FONT_BLK = '"Arial Black", "Impact", "Helvetica Neue", sans-serif';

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

function easeInCubic(t: number): number {
  const x = clamp(t, 0, 1);
  return x * x * x;
}

function easeOutCubic(t: number): number {
  const u = 1 - clamp(t, 0, 1);
  return 1 - u * u * u;
}

function stiffSlam(u: number): number {
  const x = clamp(u, 0, 1);
  if (x < 0.55) {
    return easeInCubic(x / 0.55);
  }
  const b = (x - 0.55) / 0.45;
  return 1 + Math.exp(-b * 5.5) * Math.sin(b * Math.PI * 2.5) * 0.085;
}

function drawBrutBox(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  borderW = 8,
  shadowOff = 12
) {
  ctx.fillStyle = "#111111";
  ctx.fillRect(x + shadowOff, y + shadowOff, w, h);

  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = "#111111";
  ctx.lineWidth = borderW;
  ctx.lineJoin = "miter";
  ctx.strokeRect(x, y, w, h);
}

function drawBrutPill(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  borderW = 7,
  shadowOff = 10
) {
  const r = h / 2;
  ctx.fillStyle = "#111111";
  ctx.beginPath();
  ctx.roundRect(x + shadowOff, y + shadowOff, w, h, r);
  ctx.fill();

  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
  ctx.strokeStyle = "#111111";
  ctx.lineWidth = borderW;
  ctx.stroke();
}

function drawPaperGrid(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = "#fffdf5";
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = "rgba(17, 17, 17, 0.16)";
  ctx.lineWidth = 2;
  const step = 60;
  ctx.beginPath();
  for (let x = 0; x <= W; x += step) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
  }
  for (let y = 0; y <= H; y += step) {
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
  }
  ctx.stroke();
}

function drawDiagonalMarquee(
  ctx: CanvasRenderingContext2D,
  t: number,
  y: number,
  dir: number
) {
  const h = 96;
  const stripePitch = 64;
  const offset = ((t / END) * stripePitch * 12 * dir) % stripePitch;

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, y, W, h);
  ctx.clip();

  ctx.fillStyle = "#facc15";
  ctx.fillRect(0, y, W, h);

  ctx.fillStyle = "#111111";
  for (
    let x = -stripePitch * 3 + offset;
    x < W + stripePitch * 3;
    x += stripePitch
  ) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 26, y);
    ctx.lineTo(x - 10, y + h);
    ctx.lineTo(x - 36, y + h);
    ctx.closePath();
    ctx.fill();
  }

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, y + 20, W, h - 40);
  ctx.strokeStyle = "#111111";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(0, y + 20);
  ctx.lineTo(W, y + 20);
  ctx.moveTo(0, y + h - 20);
  ctx.lineTo(W, y + h - 20);
  ctx.stroke();

  const label = "FLASH SALE  ★  STOK TINGGAL 3  ★  LIMITED DROP  ★  ";
  ctx.font = `900 32px ${FONT_BLK}`;
  const tw = ctx.measureText(label).width;
  const textShift = (((t / END) * tw * 2 * dir) % tw + tw) % tw;

  ctx.fillStyle = "#111111";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  for (let x = -tw + textShift; x < W + tw; x += tw) {
    ctx.fillText(label, x, y + h / 2 + 2);
  }

  ctx.restore();

  ctx.strokeStyle = "#111111";
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(0, y);
  ctx.lineTo(W, y);
  ctx.moveTo(0, y + h);
  ctx.lineTo(W, y + h);
  ctx.stroke();
}

function drawGraphicWatch(
  ctx: CanvasRenderingContext2D,
  t: number,
  cx: number,
  cy: number
) {
  ctx.save();
  ctx.translate(cx, cy);

  const tickStep = Math.floor(t * 8);
  const microPop = t * 8 - tickStep < 0.25 ? 1.025 : 1.0;

  const drawStrap = (sy: number, sh: number) => {
    ctx.fillStyle = "#111111";
    ctx.fillRect(-62 + 10, sy + 10, 124, sh);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(-62, sy, 124, sh);
    ctx.strokeStyle = "#111111";
    ctx.lineWidth = 8;
    ctx.strokeRect(-62, sy, 124, sh);

    ctx.fillStyle = "#111111";
    for (let ry = sy + 24; ry < sy + sh - 18; ry += 28) {
      ctx.fillRect(-44, ry, 88, 10);
    }
  };
  drawStrap(-275, 130);
  drawStrap(145, 130);

  ctx.fillStyle = "#ff3b30";
  ctx.fillRect(156, -24, 34, 48);
  ctx.strokeStyle = "#111111";
  ctx.lineWidth = 8;
  ctx.strokeRect(156, -24, 34, 48);

  const drawOctagon = (ox: number, oy: number, r: number) => {
    const c = r * 0.44;
    ctx.beginPath();
    ctx.moveTo(ox - c, oy - r);
    ctx.lineTo(ox + c, oy - r);
    ctx.lineTo(ox + r, oy - c);
    ctx.lineTo(ox + r, oy + c);
    ctx.lineTo(ox + c, oy + r);
    ctx.lineTo(ox - c, oy + r);
    ctx.lineTo(ox - r, oy + c);
    ctx.lineTo(ox - r, oy - c);
    ctx.closePath();
  };

  ctx.save();
  ctx.scale(microPop, microPop);

  drawOctagon(12, 12, 162);
  ctx.fillStyle = "#111111";
  ctx.fill();

  drawOctagon(0, 0, 162);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.strokeStyle = "#111111";
  ctx.lineWidth = 10;
  ctx.stroke();

  ctx.fillStyle = "#fffdf5";
  ctx.beginPath();
  ctx.arc(0, 0, 122, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#111111";
  ctx.lineWidth = 8;
  ctx.stroke();

  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const isQuarter = i % 3 === 0;
    ctx.save();
    ctx.rotate(a);
    ctx.fillStyle = isQuarter ? "#ff3b30" : "#111111";
    ctx.fillRect(
      isQuarter ? -7 : -4,
      -110,
      isQuarter ? 14 : 8,
      isQuarter ? 28 : 16
    );
    ctx.restore();
  }

  ctx.save();
  ctx.rotate(-0.65 + (t / END) * 0.45);
  ctx.fillStyle = "#111111";
  ctx.fillRect(-8, -68, 16, 74);
  ctx.restore();

  ctx.save();
  ctx.rotate(0.95 + (t / END) * Math.PI * 2);
  ctx.fillStyle = "#111111";
  ctx.fillRect(-6, -94, 12, 100);
  ctx.restore();

  const secAngle = (tickStep / 16) * Math.PI * 2;
  ctx.save();
  ctx.rotate(secAngle);
  ctx.fillStyle = "#ff3b30";
  ctx.fillRect(-4, -104, 8, 124);
  ctx.restore();

  ctx.fillStyle = "#111111";
  ctx.beginPath();
  ctx.arc(0, 0, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#facc15";
  ctx.beginPath();
  ctx.arc(0, 0, 6, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "#111111";
  ctx.lineWidth = 7;
  const burstR0 = 186;
  const burstR1 = tickStep % 2 === 0 ? 216 : 202;
  for (const a of [-2.45, -2.15, 0.72, 1.02]) {
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * burstR0, Math.sin(a) * burstR0);
    ctx.lineTo(Math.cos(a) * burstR1, Math.sin(a) * burstR1);
    ctx.stroke();
  }

  ctx.restore();
  ctx.restore();
}

function drawStarburstSticker(
  ctx: CanvasRenderingContext2D,
  t: number,
  cx: number,
  cy: number,
  scale: number
) {
  if (scale <= 0.01) return;

  const stepIdx = Math.floor(t * 4);
  const rot = (stepIdx % 24) * (Math.PI / 12);

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  const drawStarPath = (
    ox: number,
    oy: number,
    spikes: number,
    rOut: number,
    rIn: number
  ) => {
    ctx.beginPath();
    for (let i = 0; i < spikes * 2; i++) {
      const r = i % 2 === 0 ? rOut : rIn;
      const a = rot + (i * Math.PI) / spikes;
      const px = ox + Math.cos(a) * r;
      const py = oy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  };

  drawStarPath(12, 12, 12, 146, 102);
  ctx.fillStyle = "#111111";
  ctx.fill();

  drawStarPath(0, 0, 12, 146, 102);
  ctx.fillStyle = "#ff3b30";
  ctx.fill();
  ctx.strokeStyle = "#111111";
  ctx.lineWidth = 9;
  ctx.lineJoin = "miter";
  ctx.stroke();

  ctx.rotate(stepIdx % 2 === 0 ? -0.1 : 0.06);
  ctx.fillStyle = "#111111";
  ctx.font = `900 72px ${FONT_BLK}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("-50%", 5, 6);
  ctx.fillStyle = "#ffffff";
  ctx.fillText("-50%", 0, 0);

  ctx.restore();
}

function drawLightningBolt(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  fillCol: string
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  const path = (ox: number, oy: number) => {
    ctx.beginPath();
    ctx.moveTo(ox + 14, oy - 78);
    ctx.lineTo(ox - 46, oy + 8);
    ctx.lineTo(ox - 4, oy + 8);
    ctx.lineTo(ox - 20, oy + 78);
    ctx.lineTo(ox + 48, oy - 12);
    ctx.lineTo(ox + 4, oy - 12);
    ctx.closePath();
  };

  path(9, 9);
  ctx.fillStyle = "#111111";
  ctx.fill();

  path(0, 0);
  ctx.fillStyle = fillCol;
  ctx.fill();
  ctx.strokeStyle = "#111111";
  ctx.lineWidth = 8;
  ctx.lineJoin = "miter";
  ctx.stroke();
  ctx.restore();
}

function drawGiantBlackArrow(
  ctx: CanvasRenderingContext2D,
  t: number,
  mix: number
) {
  if (mix <= 0.01) return;

  const bounce = Math.abs(Math.sin(t * Math.PI * 3.5)) * 28;
  const ax = lerp(-240, 138, mix) + bounce * 0.55;
  const ay = lerp(960, 1138, mix) + bounce * 0.55;

  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(0.76);

  const arrowPath = (ox: number, oy: number) => {
    ctx.beginPath();
    ctx.moveTo(ox - 125, oy - 34);
    ctx.lineTo(ox + 16, oy - 34);
    ctx.lineTo(ox + 16, oy - 78);
    ctx.lineTo(ox + 122, oy);
    ctx.lineTo(ox + 16, oy + 78);
    ctx.lineTo(ox + 16, oy + 34);
    ctx.lineTo(ox - 125, oy + 34);
    ctx.closePath();
  };

  arrowPath(12, 12);
  ctx.fillStyle = "#facc15";
  ctx.fill();
  ctx.strokeStyle = "#111111";
  ctx.lineWidth = 7;
  ctx.stroke();

  arrowPath(0, 0);
  ctx.fillStyle = "#111111";
  ctx.fill();
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 5;
  ctx.stroke();

  ctx.restore();
}

export function renderNeobrutalShowcase(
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

  const getExitOffset = (startExit: number) => {
    if (wrappedT < startExit) return { dx: 0, dy: 0 };
    const u = easeInCubic(clamp((wrappedT - startExit) / 0.72, 0, 1));
    return { dx: u * 1260, dy: u * 720 };
  };

  let shakeX = 0;
  let shakeY = 0;
  if (wrappedT >= 2.58 && wrappedT < 2.9) {
    const sh = (1 - (wrappedT - 2.58) / 0.32) * 16;
    const step = Math.floor(wrappedT * 30);
    shakeX = (hash1(step * 17) - 0.5) * 2 * sh;
    shakeY = (hash1(step * 31) - 0.5) * 2 * sh;
  }

  drawPaperGrid(targetCtx);

  targetCtx.save();
  targetCtx.translate(shakeX, shakeY);

  const b1EnterU =
    wrappedT >= 7.75
      ? (wrappedT - 7.75) / 0.75
      : clamp((wrappedT + 0.25) / 0.75, 0, 1);
  const b1Y = lerp(-420, 152, stiffSlam(b1EnterU));
  const b1Ex = wrappedT < 7.75 ? getExitOffset(6.25) : { dx: 0, dy: 0 };

  targetCtx.save();
  targetCtx.translate(b1Ex.dx, b1Ex.dy);
  drawBrutBox(targetCtx, 74, b1Y, 932, 266, "#ffffff", 9, 14);

  targetCtx.fillStyle = "#111111";
  targetCtx.font = `900 108px ${FONT_BLK}`;
  targetCtx.textAlign = "left";
  targetCtx.textBaseline = "middle";
  targetCtx.fillText("FLASH SALE", 112, b1Y + 104);

  drawBrutPill(targetCtx, 112, b1Y + 168, 430, 68, "#ff3b30", 7, 8);
  targetCtx.fillStyle = "#ffffff";
  targetCtx.font = `900 34px ${FONT_BLK}`;
  targetCtx.textAlign = "center";
  targetCtx.fillText("STOK TINGGAL 3!", 327, b1Y + 204);

  drawBrutPill(targetCtx, 568, b1Y + 168, 396, 68, "#facc15", 7, 8);
  targetCtx.fillStyle = "#111111";
  targetCtx.fillText("CHRONO X-09", 766, b1Y + 204);
  targetCtx.restore();

  const b2EnterU = clamp((wrappedT - 0.55) / 0.68, 0, 1);
  if (wrappedT >= 0.55 && wrappedT < 7.6) {
    const b2Y = lerp(-760, 466, stiffSlam(b2EnterU));
    const b2Ex = getExitOffset(6.42);
    targetCtx.save();
    targetCtx.translate(b2Ex.dx, b2Ex.dy);
    drawBrutBox(targetCtx, 74, b2Y, 932, 684, "#facc15", 10, 14);

    targetCtx.fillStyle = "#111111";
    targetCtx.fillRect(104, b2Y + 28, 36, 10);
    targetCtx.fillRect(104, b2Y + 28, 10, 36);
    targetCtx.fillRect(940, b2Y + 646, 36, 10);
    targetCtx.fillRect(966, b2Y + 620, 10, 36);

    drawGraphicWatch(targetCtx, wrappedT, 540, b2Y + 342);
    targetCtx.restore();
  }

  const b3EnterU = clamp((wrappedT - 1.15) / 0.68, 0, 1);
  if (wrappedT >= 1.15 && wrappedT < 7.75) {
    const b3Y = lerp(-560, 1200, stiffSlam(b3EnterU));
    const b3Ex = getExitOffset(6.58);
    targetCtx.save();
    targetCtx.translate(b3Ex.dx, b3Ex.dy);
    drawBrutBox(targetCtx, 74, b3Y, 932, 534, "#ffffff", 9, 14);

    const barFillU =
      wrappedT < 3.5
        ? 0.14
        : easeOutCubic(clamp((wrappedT - 3.5) / 1.45, 0, 1));
    const fillFrac = lerp(0.14, 0.94, barFillU);
    const flashToggle = wrappedT >= 3.5 && Math.floor(wrappedT * 6) % 2 === 0;

    drawBrutBox(
      targetCtx,
      122,
      b3Y + 46,
      560,
      128,
      flashToggle ? "#111111" : "#facc15",
      8,
      10
    );
    targetCtx.fillStyle = flashToggle ? "#facc15" : "#111111";
    targetCtx.font = `900 84px ${FONT_BLK}`;
    targetCtx.textAlign = "center";
    targetCtx.textBaseline = "middle";
    targetCtx.fillText("LIMITED!", 402, b3Y + 114);

    drawLightningBolt(
      targetCtx,
      845,
      b3Y + 112,
      wrappedT >= 3.5 ? (flashToggle ? 1.12 : 1.0) : 0.95,
      flashToggle ? "#ff3b30" : "#facc15"
    );

    const barX = 122;
    const barY = b3Y + 236;
    const barW = 836;
    const barH = 112;
    drawBrutBox(targetCtx, barX, barY, barW, barH, "#fffdf5", 9, 10);

    const totalSegs = 12;
    const activeSegs = Math.max(2, Math.round(fillFrac * totalSegs));
    const segGap = 10;
    const innerPad = 14;
    const segW =
      (barW - innerPad * 2 - segGap * (totalSegs - 1)) / totalSegs;
    for (let i = 0; i < activeSegs; i++) {
      targetCtx.fillStyle = i >= 9 ? "#ff3b30" : "#facc15";
      targetCtx.fillRect(
        barX + innerPad + i * (segW + segGap),
        barY + 14,
        segW,
        barH - 28
      );
      targetCtx.strokeStyle = "#111111";
      targetCtx.lineWidth = 5;
      targetCtx.strokeRect(
        barX + innerPad + i * (segW + segGap),
        barY + 14,
        segW,
        barH - 28
      );
    }

    targetCtx.fillStyle = "#111111";
    targetCtx.font = `900 42px ${FONT_BLK}`;
    targetCtx.textAlign = "left";
    targetCtx.fillText(`TERJUAL ${Math.round(fillFrac * 100)}%`, 122, b3Y + 432);

    drawBrutPill(targetCtx, 605, b3Y + 394, 354, 74, "#111111", 6, 8);
    targetCtx.fillStyle = "#facc15";
    targetCtx.font = `900 28px ${FONT_BLK}`;
    targetCtx.textAlign = "center";
    targetCtx.fillText("CHECKOUT NOW →", 782, b3Y + 434);

    targetCtx.restore();
  }

  if (wrappedT >= 2.48 && wrappedT < 7.5) {
    const redInU = clamp((wrappedT - 2.48) / 0.42, 0, 1);
    const redX = lerp(-560, 44, stiffSlam(redInU));
    const redEx = getExitOffset(6.32);

    targetCtx.save();
    targetCtx.translate(redEx.dx, redEx.dy);
    targetCtx.save();
    targetCtx.translate(redX + 185, 558);
    targetCtx.rotate(-0.07);
    drawBrutBox(targetCtx, -185, -56, 370, 112, "#ff3b30", 9, 12);
    targetCtx.fillStyle = "#ffffff";
    targetCtx.font = `900 50px ${FONT_BLK}`;
    targetCtx.textAlign = "center";
    targetCtx.textBaseline = "middle";
    targetCtx.fillText("HOT DROP!", 0, 4);
    targetCtx.restore();

    const starScale = stiffSlam(clamp((wrappedT - 2.62) / 0.42, 0, 1));
    drawStarburstSticker(targetCtx, wrappedT, 858, 565, starScale);
    targetCtx.restore();
  }

  if (wrappedT >= 3.45 && wrappedT < 7.2) {
    const arrowIn = stiffSlam(clamp((wrappedT - 3.45) / 0.4, 0, 1));
    const arrowEx = getExitOffset(6.22);
    targetCtx.save();
    targetCtx.translate(arrowEx.dx, arrowEx.dy);
    drawGiantBlackArrow(targetCtx, wrappedT, arrowIn);
    targetCtx.restore();
  }

  targetCtx.restore();

  drawDiagonalMarquee(targetCtx, wrappedT, 0, 1);
  drawDiagonalMarquee(targetCtx, wrappedT, H - 96, -1);

  targetCtx.restore();
}

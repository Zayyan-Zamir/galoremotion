const W = 1080;
const H = 1920;
const END = 8;

const FONT_SANS =
  '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, sans-serif';

interface CelebrationDot {
  angle: number;
  dist: number;
  r: number;
  color: string;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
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

function easeOutQuint(t: number): number {
  const u = 1 - clamp(t, 0, 1);
  return 1 - u * u * u * u * u;
}

const SPARK_PTS = [
  0.15, 0.18, 0.24, 0.22, 0.31, 0.39, 0.36, 0.48,
  0.57, 0.55, 0.68, 0.76, 0.84, 0.89, 0.96, 1.0
];

let cachedDots: CelebrationDot[] | null = null;

function getCelebrationDots(): CelebrationDot[] {
  if (cachedDots) return cachedDots;
  const rng = mulberry32(90421);
  const cols = ["#10b981", "#0ea5e9", "#ff6a13", "#38bdf8", "#34d399"];
  const dots: CelebrationDot[] = [];
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2 + (rng() - 0.5) * 0.25;
    dots.push({
      angle: a,
      dist: 130 + rng() * 140,
      r: 6 + rng() * 7,
      color: cols[i % cols.length]
    });
  }
  cachedDots = dots;
  return cachedDots;
}

function drawCard(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  shadowBlur = 34,
  shadowOffY = 16,
  shadowAlpha = 0.09,
  borderColor = "#e2e8f0"
): void {
  ctx.save();
  ctx.shadowColor = `rgba(15, 23, 42, ${shadowAlpha})`;
  ctx.shadowBlur = shadowBlur;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = shadowOffY;
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();

  ctx.shadowColor = "transparent";
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

function drawBackground(
  ctx: CanvasRenderingContext2D,
  t: number,
  successMix: number
): void {
  ctx.fillStyle = "#f4f6fa";
  ctx.fillRect(0, 0, W, H);

  const glowCol =
    successMix > 0.05
      ? `rgba(16, 185, 129, ${0.09 * successMix})`
      : "rgba(14, 165, 233, 0.07)";
  const bgGlow = ctx.createRadialGradient(
    W * 0.5,
    H * 0.48,
    80,
    W * 0.5,
    H * 0.48,
    640
  );
  bgGlow.addColorStop(0, glowCol);
  bgGlow.addColorStop(1, "rgba(244, 246, 250, 0)");
  ctx.fillStyle = bgGlow;
  ctx.fillRect(0, 0, W, H);

  const step = 40;
  const drift = ((t / END) * step) % step;
  ctx.fillStyle = "rgba(15, 23, 42, 0.085)";
  for (let y = -step + drift; y < H + step; y += step) {
    for (let x = 20; x < W; x += step) {
      ctx.beginPath();
      ctx.arc(x, y, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawBrowserAndUI(
  ctx: CanvasRenderingContext2D,
  t: number
): { btnCenterX: number; btnCenterY: number } {
  const clickT = 1.75;
  const clickAge = t - clickT;

  let btnScale = 1;
  if (clickAge >= 0 && clickAge < 0.48) {
    const u = clickAge / 0.48;
    if (u < 0.28) {
      btnScale = lerp(1, 0.92, easeOutCubic(u / 0.28));
    } else {
      btnScale = lerp(0.92, 1.0, easeOutBack((u - 0.28) / 0.72));
    }
  }

  let expandMix = 0;
  if (t >= 2.35 && t < 2.85) {
    expandMix = easeOutBack((t - 2.35) / 0.5);
  } else if (t >= 2.85 && t < 6.35) {
    expandMix = 1;
  } else if (t >= 6.35 && t < 7.05) {
    expandMix = 1 - easeInOutCubic((t - 6.35) / 0.7);
  }

  let progress = 0.15;
  if (t >= 2.5 && t < 3.8) {
    progress = lerp(0.15, 1.0, easeInOutCubic((t - 2.5) / 1.3));
  } else if (t >= 3.8 && t < 6.5) {
    progress = 1.0;
  } else if (t >= 6.5) {
    progress = lerp(1.0, 0.15, smoothstep((t - 6.5) / 0.55));
  }

  let successMix = 0;
  if (t >= 3.8 && t < 4.18) {
    successMix = easeOutBack((t - 3.8) / 0.38);
  } else if (t >= 4.18 && t < 6.25) {
    successMix = 1;
  } else if (t >= 6.25 && t < 6.75) {
    successMix = 1 - smoothstep((t - 6.25) / 0.5);
  }

  const bw = 740;
  const bh = 1040;
  const bx = (W - bw) / 2;
  const by = 450 + Math.sin((t / END) * Math.PI * 2) * 8;

  drawCard(ctx, bx, by, bw, bh, 42, 48, 24, 0.11, "#dbe2ee");

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, 94, [42, 42, 0, 0]);
  ctx.fillStyle = "#f8fafc";
  ctx.fill();
  ctx.strokeStyle = "#e2e8f0";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(bx, by + 94);
  ctx.lineTo(bx + bw, by + 94);
  ctx.stroke();

  const dotCols = ["#ff5f56", "#ffbd2e", "#27c93f"];
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = dotCols[i];
    ctx.beginPath();
    ctx.arc(bx + 44 + i * 28, by + 47, 9, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = "#ffffff";
  ctx.strokeStyle = "#e2e8f0";
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.roundRect(bx + 150, by + 25, 440, 44, 22);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = successMix > 0.3 ? "#10b981" : "#64748b";
  ctx.beginPath();
  ctx.arc(bx + 178, by + 47, 6, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#64748b";
  ctx.font = `600 22px ${FONT_SANS}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("app.launchkit.dev/release", bx + 382, by + 48);
  ctx.restore();

  const padX = bx + 56;
  const contentW = bw - 112;

  ctx.save();
  const isLive = successMix > 0.4;
  ctx.fillStyle = isLive
    ? "rgba(16, 185, 129, 0.12)"
    : "rgba(14, 165, 233, 0.12)";
  ctx.beginPath();
  ctx.roundRect(padX, by + 136, isLive ? 210 : 244, 42, 21);
  ctx.fill();

  const pulseR = 6 + Math.sin(t * 9) * 1.6;
  ctx.fillStyle = isLive ? "#10b981" : "#0ea5e9";
  ctx.beginPath();
  ctx.arc(padX + 24, by + 157, pulseR, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = isLive ? "#059669" : "#0284c7";
  ctx.font = `700 21px ${FONT_SANS}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(
    isLive ? "LIVE • v2.4.0" : "READY • v2.4.0",
    padX + 44,
    by + 158
  );

  ctx.fillStyle = "#0f172a";
  ctx.font = `800 50px ${FONT_SANS}`;
  ctx.fillText("Production Release", padX, by + 234);

  ctx.fillStyle = "#64748B";
  ctx.font = `500 26px ${FONT_SANS}`;
  ctx.fillText(
    isLive
      ? "All edge nodes synced and serving traffic"
      : "Push verified build to global edge network",
    padX,
    by + 286
  );
  ctx.restore();

  const metaY = by + 338;
  const pills = [
    { label: "Branch", val: "main" },
    { label: "Regions", val: "24 Edge" },
    { label: "Build", val: "#842" }
  ];
  for (let i = 0; i < 3; i++) {
    const pw = (contentW - 32) / 3;
    const px = padX + i * (pw + 16);
    ctx.save();
    ctx.fillStyle = "#f8fafc";
    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(px, metaY, pw, 98, 20);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#64748b";
    ctx.font = `600 20px ${FONT_SANS}`;
    ctx.textAlign = "left";
    ctx.fillText(pills[i].label, px + 20, metaY + 34);

    ctx.fillStyle = "#0f172a";
    ctx.font = `700 28px ${FONT_SANS}`;
    ctx.fillText(pills[i].val, px + 20, metaY + 70);
    ctx.restore();
  }

  const btnW = contentW;
  const btnH = 104;
  const btnX = padX;
  const btnY = by + 482;
  const btnCenterX = btnX + btnW / 2;
  const btnCenterY = btnY + btnH / 2;

  const btnFade = 1 - clamp(expandMix * 1.15, 0, 1);
  if (btnFade > 0.01) {
    ctx.save();
    ctx.globalAlpha = btnFade;
    ctx.translate(btnCenterX, btnCenterY);
    ctx.scale(btnScale, btnScale);

    ctx.shadowColor = "rgba(255, 106, 19, 0.34)";
    ctx.shadowBlur = 28;
    ctx.shadowOffsetY = 12;
    ctx.fillStyle = "#ff6a13";
    ctx.beginPath();
    ctx.roundRect(-btnW / 2, -btnH / 2, btnW, btnH, 26);
    ctx.fill();

    ctx.shadowColor = "transparent";
    ctx.fillStyle = "rgba(255, 255, 255, 0.18)";
    ctx.beginPath();
    ctx.roundRect(-btnW / 2 + 6, -btnH / 2 + 4, btnW - 12, btnH * 0.42, 22);
    ctx.fill();

    ctx.fillStyle = "#ffffff";
    ctx.font = `800 34px ${FONT_SANS}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("Deploy App  →", 0, 2);
    ctx.restore();
  }

  const drawRipple = (
    rx: number,
    ry: number,
    age: number,
    maxR: number,
    col: string
  ) => {
    if (age <= 0 || age > 0.75) return;
    const u = age / 0.75;
    const r = lerp(12, maxR, easeOutQuint(u));
    const a = (1 - smoothstep(u)) * 0.55;
    ctx.save();
    ctx.strokeStyle = col;
    ctx.globalAlpha = a;
    ctx.lineWidth = lerp(8, 2, u);
    ctx.beginPath();
    ctx.arc(rx, ry, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  };
  drawRipple(btnCenterX + 18, btnCenterY + 6, clickAge, 185, "#ff6a13");
  drawRipple(btnCenterX + 18, btnCenterY + 6, clickAge - 0.14, 145, "#0ea5e9");

  if (btnFade > 0.02) {
    ctx.save();
    ctx.globalAlpha = btnFade * 0.9;
    const listY = by + 636;
    const items = [
      "TypeScript & bundle checks passed",
      "Zero-downtime edge routing configured",
      "SSL certificates ready for 24 regions"
    ];
    for (let i = 0; i < items.length; i++) {
      const iy = listY + i * 74;
      ctx.fillStyle = "#e0f2fe";
      ctx.beginPath();
      ctx.arc(padX + 18, iy, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#0ea5e9";
      ctx.lineWidth = 3.5;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(padX + 11, iy);
      ctx.lineTo(padX + 16, iy + 5);
      ctx.lineTo(padX + 25, iy - 5);
      ctx.stroke();

      ctx.fillStyle = "#475569";
      ctx.font = `500 24px ${FONT_SANS}`;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(items[i], padX + 48, iy + 1);
    }
    ctx.restore();
  }

  if (expandMix > 0.01) {
    const exp = clamp(expandMix, 0, 1.06);
    const cardW = lerp(contentW, contentW + 52, clamp(exp, 0, 1));
    const cardH = lerp(120, 468, clamp(exp, 0, 1));
    const cardX = W * 0.5 - cardW / 2;
    const cardY = by + 474;

    ctx.save();
    ctx.globalAlpha = clamp(expandMix * 1.4, 0, 1);

    const borderCol =
      successMix > 0.3
        ? "rgba(16, 185, 129, 0.45)"
        : "rgba(14, 165, 233, 0.35)";
    drawCard(ctx, cardX, cardY, cardW, cardH, 30, 42, 18, 0.12, borderCol);

    ctx.beginPath();
    ctx.roundRect(cardX, cardY, cardW, cardH, 30);
    ctx.clip();

    const innerX = cardX + 42;
    const innerW = cardW - 84;
    const accentColor = successMix > 0.45 ? "#10b981" : "#0ea5e9";
    const pct = Math.round(progress * 100);

    ctx.fillStyle = "#64748b";
    ctx.font = `700 22px ${FONT_SANS}`;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(
      successMix > 0.45 ? "DEPLOYMENT COMPLETE" : "DEPLOYING BUILD...",
      innerX,
      cardY + 52
    );

    ctx.fillStyle = "#0f172a";
    ctx.font = `800 52px ${FONT_SANS}`;
    ctx.textAlign = "right";
    ctx.fillText(`${pct}%`, innerX + innerW, cardY + 60);

    const barY = cardY + 104;
    const barH = 26;
    ctx.fillStyle = "#e2e8f0";
    ctx.beginPath();
    ctx.roundRect(innerX, barY, innerW, barH, 13);
    ctx.fill();

    const fillW = Math.max(26, innerW * progress);
    const barGrad = ctx.createLinearGradient(innerX, barY, innerX + fillW, barY);
    if (successMix > 0.45) {
      barGrad.addColorStop(0, "#34d399");
      barGrad.addColorStop(1, "#10b981");
    } else {
      barGrad.addColorStop(0, "#38bdf8");
      barGrad.addColorStop(1, "#0ea5e9");
    }
    ctx.fillStyle = barGrad;
    ctx.beginPath();
    ctx.roundRect(innerX, barY, fillW, barH, 13);
    ctx.fill();

    if (successMix < 0.5) {
      const shimX = innerX + ((t * 420) % (fillW + 120)) - 60;
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(innerX, barY, fillW, barH, 13);
      ctx.clip();
      ctx.fillStyle = "rgba(255, 255, 255, 0.35)";
      ctx.fillRect(shimX, barY, 55, barH);
      ctx.restore();
    }

    const chartX = innerX;
    const chartY = cardY + 162;
    const chartW = innerW;
    const chartH = 195;

    ctx.fillStyle = "#f8fafc";
    ctx.beginPath();
    ctx.roundRect(chartX, chartY, chartW, chartH, 20);
    ctx.fill();

    ctx.strokeStyle = "rgba(148, 163, 184, 0.22)";
    ctx.lineWidth = 1.5;
    for (let g = 1; g <= 3; g++) {
      const gy = chartY + (chartH * g) / 4;
      ctx.beginPath();
      ctx.moveTo(chartX + 18, gy);
      ctx.lineTo(chartX + chartW - 18, gy);
      ctx.stroke();
    }

    const normP = clamp((progress - 0.15) / 0.85, 0, 1);
    const maxIdx = Math.max(1, normP * (SPARK_PTS.length - 1));
    const plotPts: [number, number][] = [];
    const padC = 24;
    const usableW = chartW - padC * 2;
    const usableH = chartH - 42;

    for (let i = 0; i <= Math.floor(maxIdx); i++) {
      const px = chartX + padC + (i / (SPARK_PTS.length - 1)) * usableW;
      const py = chartY + chartH - 20 - SPARK_PTS[i] * usableH;
      plotPts.push([px, py]);
    }
    const frac = maxIdx - Math.floor(maxIdx);
    const idx0 = Math.floor(maxIdx);
    if (idx0 < SPARK_PTS.length - 1 && frac > 0.001) {
      const px = chartX + padC + (maxIdx / (SPARK_PTS.length - 1)) * usableW;
      const val = lerp(SPARK_PTS[idx0], SPARK_PTS[idx0 + 1], frac);
      const py = chartY + chartH - 20 - val * usableH;
      plotPts.push([px, py]);
    }

    if (plotPts.length >= 2) {
      const areaGrad = ctx.createLinearGradient(0, chartY, 0, chartY + chartH);
      areaGrad.addColorStop(
        0,
        successMix > 0.45
          ? "rgba(16, 185, 129, 0.26)"
          : "rgba(14, 165, 233, 0.26)"
      );
      areaGrad.addColorStop(1, "rgba(255, 255, 255, 0)");
      ctx.fillStyle = areaGrad;
      ctx.beginPath();
      ctx.moveTo(plotPts[0][0], chartY + chartH - 12);
      for (const [px, py] of plotPts) ctx.lineTo(px, py);
      ctx.lineTo(plotPts[plotPts.length - 1][0], chartY + chartH - 12);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = accentColor;
      ctx.lineWidth = 6;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(plotPts[0][0], plotPts[0][1]);
      for (let i = 1; i < plotPts.length; i++) {
        ctx.lineTo(plotPts[i][0], plotPts[i][1]);
      }
      ctx.stroke();

      const [tx, ty] = plotPts[plotPts.length - 1];
      ctx.fillStyle = "#ffffff";
      ctx.strokeStyle = accentColor;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(tx, ty, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      const tipRing = (t * 2.2) % 1;
      ctx.strokeStyle = accentColor;
      ctx.globalAlpha = (1 - tipRing) * 0.55;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(tx, ty, 10 + tipRing * 28, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = clamp(expandMix * 1.4, 0, 1);
    }

    const stepY = cardY + 408;
    const steps = [
      { name: "Compile", done: progress >= 0.35 },
      { name: "Edge Sync", done: progress >= 0.72 },
      { name: "Verified", done: progress >= 0.99 }
    ];
    for (let i = 0; i < 3; i++) {
      const sw = (innerW - 24) / 3;
      const sx = innerX + i * (sw + 12);
      const done = steps[i].done;
      ctx.fillStyle = done ? "rgba(16, 185, 129, 0.12)" : "#f1f5f9";
      ctx.beginPath();
      ctx.roundRect(sx, stepY - 22, sw, 44, 14);
      ctx.fill();
      ctx.fillStyle = done ? "#059669" : "#64748b";
      ctx.font = `700 20px ${FONT_SANS}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText((done ? "✓ " : "• ") + steps[i].name, sx + sw / 2, stepY + 1);
    }

    if (successMix > 0.02) {
      const sc = successMix;
      const cx = cardX + cardW / 2;
      const cy = cardY + 258;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(sc, sc);

      const burstAge = t - 3.8;
      if (burstAge >= 0 && burstAge < 1.1) {
        const bu = burstAge / 1.1;
        const dots = getCelebrationDots();
        for (let i = 0; i < dots.length; i++) {
          const d = dots[i];
          const dist = lerp(24, d.dist, easeOutQuint(bu));
          ctx.save();
          ctx.globalAlpha = 1 - smoothstep((bu - 0.45) / 0.55);
          ctx.fillStyle = d.color;
          ctx.beginPath();
          ctx.arc(
            Math.cos(d.angle) * dist,
            Math.sin(d.angle) * dist,
            d.r * (1 - bu * 0.4),
            0,
            Math.PI * 2
          );
          ctx.fill();
          ctx.restore();
        }
      }

      ctx.shadowColor = "rgba(16, 185, 129, 0.38)";
      ctx.shadowBlur = 32;
      ctx.shadowOffsetY = 12;
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(0, 0, 68, 0, Math.PI * 2);
      ctx.fill();

      ctx.shadowColor = "transparent";
      ctx.fillStyle = "#10b981";
      ctx.beginPath();
      ctx.arc(0, 0, 56, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 12;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(-22, 2);
      ctx.lineTo(-6, 18);
      ctx.lineTo(26, -16);
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }

  return { btnCenterX, btnCenterY };
}

function drawToastAndAnalytics(ctx: CanvasRenderingContext2D, t: number): void {
  let toastMix = 0;
  if (t >= 3.85 && t < 4.35) {
    toastMix = easeOutBack((t - 3.85) / 0.5);
  } else if (t >= 4.35 && t < 6.2) {
    toastMix = 1;
  } else if (t >= 6.2 && t < 6.7) {
    toastMix = 1 - easeInOutCubic((t - 6.2) / 0.5);
  }

  if (toastMix > 0.01) {
    const tw = 460;
    const th = 96;
    const tx = (W - tw) / 2;
    const ty = lerp(40, 168, toastMix);

    ctx.save();
    ctx.globalAlpha = clamp(toastMix * 1.4, 0, 1);
    drawCard(ctx, tx, ty, tw, th, 48, 36, 16, 0.12, "rgba(16, 185, 129, 0.35)");

    ctx.fillStyle = "rgba(16, 185, 129, 0.16)";
    ctx.beginPath();
    ctx.arc(tx + 54, ty + th / 2, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#10b981";
    ctx.beginPath();
    ctx.arc(tx + 54, ty + th / 2, 11, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#0f172a";
    ctx.font = `800 32px ${FONT_SANS}`;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText("LIVE NOW!", tx + 96, ty + 38);

    ctx.fillStyle = "#64748b";
    ctx.font = `600 21px ${FONT_SANS}`;
    ctx.fillText("v2.4.0 deployed in 1.3s", tx + 96, ty + 68);
    ctx.restore();
  }

  const cards = [
    {
      label: "Active Users",
      val: "+240%",
      accent: "#10b981",
      x: 68,
      y: 1545,
      w: 430,
      h: 162,
      delay: 0.06,
      fromX: 280,
      fromY: 1320
    },
    {
      label: "Global Uptime",
      val: "99.9%",
      accent: "#0ea5e9",
      x: 582,
      y: 1545,
      w: 430,
      h: 162,
      delay: 0.16,
      fromX: 520,
      fromY: 1320
    },
    {
      label: "Edge Latency",
      val: "18 ms",
      accent: "#0ea5e9",
      x: 68,
      y: 304,
      w: 310,
      h: 112,
      delay: 0.24,
      fromX: 260,
      fromY: 460
    },
    {
      label: "Deploy Speed",
      val: "3.2x",
      accent: "#ff6a13",
      x: 702,
      y: 304,
      w: 310,
      h: 112,
      delay: 0.3,
      fromX: 540,
      fromY: 460
    }
  ];

  for (let i = 0; i < cards.length; i++) {
    const c = cards[i];
    const tIn = 3.92 + c.delay;
    let mix = 0;
    if (t >= tIn && t < tIn + 0.45) {
      mix = easeOutBack((t - tIn) / 0.45);
    } else if (t >= tIn + 0.45 && t < 6.18) {
      mix = 1;
    } else if (t >= 6.18 && t < 6.72) {
      mix = 1 - easeInOutCubic((t - 6.18) / 0.54);
    }

    if (mix <= 0.01) continue;

    const bob = Math.sin(t * 3.2 + i * 1.4) * 6;
    const cx = lerp(c.fromX, c.x, mix);
    const cy = lerp(c.fromY, c.y, mix) + bob;
    const sc = lerp(0.76, 1.0, clamp(mix, 0, 1.05));

    ctx.save();
    ctx.globalAlpha = clamp(mix * 1.4, 0, 1);
    ctx.translate(cx + c.w / 2, cy + c.h / 2);
    ctx.scale(sc, sc);
    ctx.translate(-c.w / 2, -c.h / 2);

    drawCard(ctx, 0, 0, c.w, c.h, 28, 34, 16, 0.11, "#e2e8f0");

    ctx.fillStyle = c.accent;
    ctx.beginPath();
    ctx.roundRect(24, 24, 10, c.h - 48, 5);
    ctx.fill();

    ctx.fillStyle = "#64748b";
    ctx.font = `600 ${c.h > 130 ? 24 : 20}px ${FONT_SANS}`;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(c.label, 52, c.h > 130 ? 48 : 36);

    ctx.fillStyle = "#0f172a";
    ctx.font = `800 ${c.h > 130 ? 54 : 38}px ${FONT_SANS}`;
    ctx.fillText(c.val, 52, c.h > 130 ? 108 : 76);

    if (c.h > 130) {
      ctx.fillStyle =
        c.accent === "#10b981"
          ? "rgba(16, 185, 129, 0.14)"
          : "rgba(14, 165, 233, 0.14)";
      ctx.beginPath();
      ctx.roundRect(c.w - 110, 54, 80, 50, 25);
      ctx.fill();
      ctx.fillStyle = c.accent;
      ctx.font = `800 24px ${FONT_SANS}`;
      ctx.textAlign = "center";
      ctx.fillText("▲", c.w - 70, 81);
    }

    ctx.restore();
  }
}

function drawCursor(
  ctx: CanvasRenderingContext2D,
  t: number,
  targetX: number,
  targetY: number
): void {
  const startX = 820;
  const startY = 1290;
  const clickX = targetX + 18;
  const clickY = targetY + 6;
  const restX = 885;
  const restY = 1140;

  let x = startX;
  let y = startY;
  let pressScale = 1;

  if (t < 1.55) {
    const u = easeInOutCubic(t / 1.55);
    x = lerp(startX, clickX, u);
    y = lerp(startY, clickY, u) - Math.sin(u * Math.PI) * 55;
  } else if (t < 2.25) {
    x = clickX;
    y = clickY;
    if (t >= 1.7 && t < 2.02) {
      const pu = (t - 1.7) / 0.32;
      pressScale = 1 - Math.sin(pu * Math.PI) * 0.18;
    }
  } else if (t < 6.45) {
    const u = easeInOutCubic(clamp((t - 2.25) / 0.85, 0, 1));
    x = lerp(clickX, restX, u);
    y = lerp(clickY, restY, u) + Math.sin(t * 2.5) * 6 * u;
  } else {
    const u = easeInOutCubic((t - 6.45) / 1.55);
    x = lerp(restX, startX, u);
    y = lerp(restY, startY, u);
  }

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(pressScale, pressScale);

  ctx.shadowColor = "rgba(15, 23, 42, 0.28)";
  ctx.shadowBlur = 14;
  ctx.shadowOffsetX = 4;
  ctx.shadowOffsetY = 8;

  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, 56);
  ctx.lineTo(15, 43);
  ctx.lineTo(27, 65);
  ctx.lineTo(37, 60);
  ctx.lineTo(25, 38);
  ctx.lineTo(43, 36);
  ctx.closePath();

  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 6;
  ctx.lineJoin = "round";
  ctx.stroke();

  ctx.shadowColor = "transparent";
  ctx.fillStyle = "#0f172a";
  ctx.fill();

  ctx.restore();
}

export function renderUiwebShowcase(
  targetCtx: CanvasRenderingContext2D,
  w: number,
  h: number,
  elapsedSec: number
): void {
  const safeT = Number.isFinite(elapsedSec) ? elapsedSec : 0;
  const wrappedT = ((safeT % END) + END) % END;

  let bgSuccess = 0;
  if (wrappedT >= 3.8 && wrappedT < 4.2) {
    bgSuccess = smoothstep((wrappedT - 3.8) / 0.4);
  } else if (wrappedT >= 4.2 && wrappedT < 6.25) {
    bgSuccess = 1;
  } else if (wrappedT >= 6.25 && wrappedT < 6.75) {
    bgSuccess = 1 - smoothstep((wrappedT - 6.25) / 0.5);
  }

  targetCtx.save();
  targetCtx.clearRect(0, 0, w, h);
  const scale = Math.max(w / W, h / H);
  const dx = (w - W * scale) * 0.5;
  const dy = (h - H * scale) * 0.5;
  targetCtx.translate(dx, dy);
  targetCtx.scale(scale, scale);

  drawBackground(targetCtx, wrappedT, bgSuccess);
  const ui = drawBrowserAndUI(targetCtx, wrappedT);
  drawToastAndAnalytics(targetCtx, wrappedT);
  drawCursor(targetCtx, wrappedT, ui.btnCenterX, ui.btnCenterY);

  targetCtx.restore();
}

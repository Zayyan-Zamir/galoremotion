const W = 1080;
const H = 1920;
const END = 8;
const TWO_PI = Math.PI * 2;

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp = (v: number, min: number, max: number) =>
  v < min ? min : v > max ? max : v;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smoothstep = (e0: number, e1: number, x: number) => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};
const easeInOutCubic = (x: number) => {
  const t = clamp(x, 0, 1);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
};
const easeOutCubic = (x: number) => 1 - Math.pow(1 - clamp(x, 0, 1), 3);

interface BgStar {
  x: number;
  y: number;
  r: number;
  alpha: number;
  freq: number;
  phase: number;
  isCyan: boolean;
}

interface DustParticle {
  x0: number;
  y0: number;
  riseLoops: number;
  swayAmp: number;
  swayFreq: number;
  phase: number;
  r: number;
  alpha: number;
  hueType: number;
}

let cachedFrostPattern: CanvasPattern | null = null;
let cachedStars: BgStar[] | null = null;
let cachedDust: DustParticle[] | null = null;

function getFrostPattern(ctx: CanvasRenderingContext2D): CanvasPattern | null {
  if (typeof document === "undefined") return null;
  if (cachedFrostPattern) return cachedFrostPattern;

  const frostTile = document.createElement("canvas");
  frostTile.width = 256;
  frostTile.height = 256;
  const fctx = frostTile.getContext("2d");
  if (!fctx) return null;

  const rng = mulberry32(884219);
  const img = fctx.createImageData(256, 256);
  const data = img.data;
  for (let i = 0; i < data.length; i += 4) {
    const n = rng();
    const bright = n > 0.5 ? 255 : 185;
    data[i] = bright;
    data[i + 1] = bright;
    data[i + 2] = 255;
    data[i + 3] = Math.floor(4 + n * 10);
  }
  fctx.putImageData(img, 0, 0);
  cachedFrostPattern = ctx.createPattern(frostTile, "repeat");
  return cachedFrostPattern;
}

function getBgStars(): BgStar[] {
  if (cachedStars) return cachedStars;
  const rng = mulberry32(20261216);
  const arr: BgStar[] = [];
  for (let i = 0; i < 120; i++) {
    arr.push({
      x: rng() * W,
      y: rng() * H,
      r: 0.7 + rng() * 1.6,
      alpha: 0.14 + rng() * 0.42,
      freq: 1 + Math.floor(rng() * 3),
      phase: rng() * TWO_PI,
      isCyan: rng() > 0.55,
    });
  }
  cachedStars = arr;
  return cachedStars;
}

function getDustParticles(): DustParticle[] {
  if (cachedDust) return cachedDust;
  const rng = mulberry32(771934);
  const arr: DustParticle[] = [];
  for (let i = 0; i < 68; i++) {
    arr.push({
      x0: 40 + rng() * (W - 80),
      y0: rng() * H,
      riseLoops: 1 + Math.floor(rng() * 2),
      swayAmp: 14 + rng() * 36,
      swayFreq: 1 + Math.floor(rng() * 2),
      phase: rng() * TWO_PI,
      r: 1.4 + rng() * 3.2,
      alpha: 0.22 + rng() * 0.55,
      hueType: rng(),
    });
  }
  cachedDust = arr;
  return cachedDust;
}

function roundRectPath(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  c.beginPath();
  c.moveTo(x + rad, y);
  c.lineTo(x + w - rad, y);
  c.quadraticCurveTo(x + w, y, x + w, y + rad);
  c.lineTo(x + w, y + h - rad);
  c.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  c.lineTo(x + rad, y + h);
  c.quadraticCurveTo(x, y + h, x, y + h - rad);
  c.lineTo(x, y + rad);
  c.quadraticCurveTo(x, y, x + rad, y);
  c.closePath();
}

function drawAuroraBackground(
  ctx: CanvasRenderingContext2D,
  tau: number,
  orbSurge: number
) {
  const phase = (tau / END) * TWO_PI;
  const bgStars = getBgStars();

  const baseGrad = ctx.createLinearGradient(0, 0, 0, H);
  baseGrad.addColorStop(0, "#070912");
  baseGrad.addColorStop(0.5, "#090B16");
  baseGrad.addColorStop(1, "#0B0E1D");
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, W, H);

  for (let i = 0; i < bgStars.length; i++) {
    const s = bgStars[i];
    const tw = 0.6 + 0.4 * Math.sin(phase * s.freq + s.phase);
    const a = s.alpha * tw;
    ctx.fillStyle = s.isCyan
      ? `rgba(6, 182, 212, ${a.toFixed(3)})`
      : `rgba(196, 181, 253, ${a.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, TWO_PI);
    ctx.fill();
  }

  ctx.save();
  ctx.globalCompositeOperation = "lighter";

  const curtains = [
    {
      baseY: 540,
      ampY: 135,
      waveK: 1.35,
      phaseShift: 0.2,
      tilt: -0.24,
      thickness: 390,
      coreColor: [139, 92, 246] as [number, number, number],
      edgeColor: [6, 182, 212] as [number, number, number],
      alpha: 0.34 + orbSurge * 0.08,
    },
    {
      baseY: 960,
      ampY: 155,
      waveK: 1.65,
      phaseShift: 2.3,
      tilt: 0.2,
      thickness: 430,
      coreColor: [6, 182, 212] as [number, number, number],
      edgeColor: [139, 92, 246] as [number, number, number],
      alpha: 0.32 + orbSurge * 0.1,
    },
    {
      baseY: 1390,
      ampY: 125,
      waveK: 1.45,
      phaseShift: 4.4,
      tilt: -0.18,
      thickness: 380,
      coreColor: [139, 92, 246] as [number, number, number],
      edgeColor: [6, 182, 212] as [number, number, number],
      alpha: 0.3 + orbSurge * 0.07,
    },
  ];

  for (let c = 0; c < curtains.length; c++) {
    const cur = curtains[c];
    const steps = 28;
    const xStart = -140;
    const xEnd = W + 140;
    const span = xEnd - xStart;

    const spine: { x: number; y: number; u: number }[] = [];
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const x = xStart + u * span;
      const centeredX = x - W * 0.5;
      const wave1 =
        Math.sin(u * Math.PI * cur.waveK + phase + cur.phaseShift) * cur.ampY;
      const wave2 =
        Math.cos(u * Math.PI * 2.4 - phase + cur.phaseShift * 0.7) *
        (cur.ampY * 0.32);
      const y = cur.baseY + centeredX * cur.tilt + wave1 + wave2;
      spine.push({ x, y, u });
    }

    for (let i = 0; i < steps; i++) {
      const p0 = spine[i];
      const p1 = spine[i + 1];
      const mx = (p0.x + p1.x) * 0.5;
      const my = (p0.y + p1.y) * 0.5;
      const ribbonH =
        cur.thickness * (0.82 + 0.24 * Math.sin(p0.u * Math.PI * 2 + phase));

      const grad = ctx.createLinearGradient(
        mx,
        my - ribbonH * 0.55,
        mx,
        my + ribbonH * 0.45
      );
      const [r1, g1, b1] = cur.coreColor;
      const [r2, g2, b2] = cur.edgeColor;
      const localFlicker =
        0.78 + 0.22 * Math.sin(p0.u * 14 + phase * 2 + c);
      const a = cur.alpha * localFlicker;

      grad.addColorStop(0.0, `rgba(${r2}, ${g2}, ${b2}, 0)`);
      grad.addColorStop(
        0.32,
        `rgba(${r2}, ${g2}, ${b2}, ${(a * 0.42).toFixed(4)})`
      );
      grad.addColorStop(
        0.62,
        `rgba(${r1}, ${g1}, ${b1}, ${(a * 0.95).toFixed(4)})`
      );
      grad.addColorStop(
        0.84,
        `rgba(224, 242, 254, ${(a * 0.55).toFixed(4)})`
      );
      grad.addColorStop(1.0, `rgba(${r1}, ${g1}, ${b1}, 0)`);

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(p0.x - 3, p0.y - ribbonH * 0.55);
      ctx.lineTo(p1.x + 3, p1.y - ribbonH * 0.55);
      ctx.lineTo(p1.x + 3, p1.y + ribbonH * 0.45);
      ctx.lineTo(p0.x - 3, p0.y + ribbonH * 0.45);
      ctx.closePath();
      ctx.fill();
    }

    ctx.strokeStyle = `rgba(165, 243, 252, ${(cur.alpha * 0.65).toFixed(3)})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let i = 0; i < spine.length; i++) {
      const p = spine[i];
      const crestY = p.y + cur.thickness * 0.22;
      if (i === 0) ctx.moveTo(p.x, crestY);
      else ctx.lineTo(p.x, crestY);
    }
    ctx.stroke();
  }

  const centerBloom = ctx.createRadialGradient(
    W * 0.5,
    840,
    40,
    W * 0.5,
    840,
    680
  );
  centerBloom.addColorStop(
    0,
    `rgba(139, 92, 246, ${(0.18 + orbSurge * 0.14).toFixed(3)})`
  );
  centerBloom.addColorStop(
    0.5,
    `rgba(6, 182, 212, ${(0.1 + orbSurge * 0.08).toFixed(3)})`
  );
  centerBloom.addColorStop(1, "rgba(9, 11, 22, 0)");
  ctx.fillStyle = centerBloom;
  ctx.fillRect(0, 0, W, H);

  ctx.restore();
}

function drawFloatingLightDust(
  ctx: CanvasRenderingContext2D,
  tau: number,
  layerFilter: "bg" | "fg",
  orbSurge: number
) {
  const uLoop = tau / END;
  const phase = uLoop * TWO_PI;
  const dustParticles = getDustParticles();

  ctx.save();
  ctx.globalCompositeOperation = "lighter";

  for (let i = 0; i < dustParticles.length; i++) {
    const isForeground = i % 3 === 0;
    if ((layerFilter === "fg") !== isForeground) continue;

    const p = dustParticles[i];
    const yRaw = p.y0 - uLoop * p.riseLoops * (H + 120);
    const y = (((yRaw + 60) % (H + 120)) + (H + 120)) % (H + 120) - 60;
    const x = p.x0 + Math.sin(phase * p.swayFreq + p.phase) * p.swayAmp;

    const shimmer = 0.65 + 0.35 * Math.sin(phase * 2 + p.phase * 1.7);
    const alpha = p.alpha * shimmer * (0.85 + orbSurge * 0.35);

    const col =
      p.hueType < 0.52
        ? `rgba(6, 182, 212, ${alpha.toFixed(3)})`
        : p.hueType < 0.85
          ? `rgba(167, 139, 250, ${alpha.toFixed(3)})`
          : `rgba(248, 250, 252, ${alpha.toFixed(3)})`;

    const halo = ctx.createRadialGradient(x, y, 0, x, y, p.r * 3.6);
    halo.addColorStop(0, col);
    halo.addColorStop(1, "rgba(6, 182, 212, 0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(x, y, p.r * 3.6, 0, TWO_PI);
    ctx.fill();

    ctx.fillStyle = `rgba(255, 255, 255, ${(alpha * 0.9).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(x, y, p.r * 0.65, 0, TWO_PI);
    ctx.fill();
  }

  ctx.restore();
}

interface GlassPanelOpts {
  x: number;
  y: number;
  w: number;
  h: number;
  radius?: number;
  tilt?: number;
  scaleX?: number;
  scaleY?: number;
  alpha?: number;
  fillAlpha?: number;
  borderBoost?: number;
  sheenProgress?: number;
}

function drawFrostedGlassPanel(
  ctx: CanvasRenderingContext2D,
  frostPattern: CanvasPattern | null,
  opts: GlassPanelOpts
) {
  const {
    x,
    y,
    w,
    h,
    radius = 36,
    tilt = 0,
    scaleX = 1,
    scaleY = 1,
    alpha = 1,
    fillAlpha = 0.72,
    borderBoost = 0,
    sheenProgress = -1,
  } = opts;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x + w * 0.5, y + h * 0.5);
  ctx.rotate(tilt);
  ctx.scale(scaleX, scaleY);

  const lx = -w * 0.5;
  const ly = -h * 0.5;

  ctx.save();
  ctx.shadowColor = "rgba(3, 5, 14, 0.78)";
  ctx.shadowBlur = 54;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 26;
  roundRectPath(ctx, lx, ly, w, h, radius);
  ctx.fillStyle = `rgba(12, 17, 32, ${fillAlpha.toFixed(3)})`;
  ctx.fill();
  ctx.restore();

  ctx.save();
  roundRectPath(ctx, lx, ly, w, h, radius);
  ctx.clip();

  const glassGrad = ctx.createLinearGradient(lx, ly, lx + w * 0.85, ly + h);
  glassGrad.addColorStop(
    0,
    `rgba(26, 36, 64, ${(fillAlpha + 0.08).toFixed(3)})`
  );
  glassGrad.addColorStop(0.5, `rgba(20, 27, 48, ${fillAlpha.toFixed(3)})`);
  glassGrad.addColorStop(
    1,
    `rgba(13, 18, 34, ${(fillAlpha + 0.06).toFixed(3)})`
  );
  ctx.fillStyle = glassGrad;
  ctx.fillRect(lx, ly, w, h);

  const auroraTint = ctx.createRadialGradient(
    lx + w * 0.25,
    ly + h * 0.2,
    20,
    lx + w * 0.5,
    ly + h * 0.5,
    Math.max(w, h) * 0.85
  );
  auroraTint.addColorStop(0, "rgba(139, 92, 246, 0.14)");
  auroraTint.addColorStop(0.55, "rgba(6, 182, 212, 0.09)");
  auroraTint.addColorStop(1, "rgba(20, 27, 48, 0)");
  ctx.fillStyle = auroraTint;
  ctx.fillRect(lx, ly, w, h);

  if (frostPattern) {
    ctx.fillStyle = frostPattern;
    ctx.fillRect(lx, ly, w, h);
  }

  const staticGloss = ctx.createLinearGradient(
    lx,
    ly,
    lx + w * 0.7,
    ly + h * 0.65
  );
  staticGloss.addColorStop(0, "rgba(255, 255, 255, 0.13)");
  staticGloss.addColorStop(0.35, "rgba(255, 255, 255, 0.03)");
  staticGloss.addColorStop(1, "rgba(255, 255, 255, 0)");
  ctx.fillStyle = staticGloss;
  ctx.fillRect(lx, ly, w, h);

  if (sheenProgress >= 0 && sheenProgress <= 1) {
    const sweepSpan = w + h * 0.8;
    const sx = lx - h * 0.4 + sheenProgress * sweepSpan;
    const sheenGrad = ctx.createLinearGradient(
      sx - 95,
      ly,
      sx + 95,
      ly + h * 0.45
    );
    sheenGrad.addColorStop(0, "rgba(255, 255, 255, 0)");
    sheenGrad.addColorStop(0.45, "rgba(224, 242, 254, 0.24)");
    sheenGrad.addColorStop(0.5, "rgba(255, 255, 255, 0.34)");
    sheenGrad.addColorStop(0.55, "rgba(165, 243, 252, 0.20)");
    sheenGrad.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = sheenGrad;
    ctx.fillRect(lx, ly, w, h);
  }

  const topRim = ctx.createLinearGradient(lx, ly, lx, ly + 24);
  topRim.addColorStop(0, "rgba(255, 255, 255, 0.18)");
  topRim.addColorStop(1, "rgba(255, 255, 255, 0)");
  ctx.fillStyle = topRim;
  ctx.fillRect(lx, ly, w, 24);

  ctx.restore();

  const borderGrad = ctx.createLinearGradient(lx, ly, lx + w, ly + h);
  const bWhite = 0.42 + borderBoost * 0.55;
  const bCyan = 0.36 + borderBoost * 0.62;
  const bViolet = 0.28 + borderBoost * 0.45;
  borderGrad.addColorStop(
    0.0,
    `rgba(255, 255, 255, ${clamp(bWhite, 0, 1).toFixed(3)})`
  );
  borderGrad.addColorStop(
    0.45,
    `rgba(6, 182, 212, ${clamp(bCyan, 0, 1).toFixed(3)})`
  );
  borderGrad.addColorStop(
    0.8,
    `rgba(139, 92, 246, ${clamp(bViolet, 0, 1).toFixed(3)})`
  );
  borderGrad.addColorStop(
    1.0,
    `rgba(255, 255, 255, ${clamp(bWhite * 0.85, 0, 1).toFixed(3)})`
  );

  roundRectPath(ctx, lx, ly, w, h, radius);
  ctx.strokeStyle = borderGrad;
  ctx.lineWidth = 1.5 + borderBoost * 1.4;
  ctx.stroke();

  if (borderBoost > 0.02) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    roundRectPath(ctx, lx, ly, w, h, radius);
    ctx.strokeStyle = `rgba(34, 211, 238, ${(borderBoost * 0.45).toFixed(3)})`;
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

function drawBackGlassPanel(
  ctx: CanvasRenderingContext2D,
  frostPattern: CanvasPattern | null,
  tau: number,
  borderShimmer: number
) {
  const phase = (tau / END) * TWO_PI;
  const px = 148 + Math.sin(phase + 0.6) * 20;
  const py = 330 + Math.cos(phase) * 24;
  const pw = 690;
  const ph = 790;
  const tilt = -0.068 + Math.sin(phase) * 0.016;

  drawFrostedGlassPanel(ctx, frostPattern, {
    x: px,
    y: py,
    w: pw,
    h: ph,
    radius: 40,
    tilt,
    fillAlpha: 0.56,
    borderBoost: borderShimmer * 0.45,
  });

  ctx.save();
  ctx.translate(px + pw * 0.5, py + ph * 0.5);
  ctx.rotate(tilt);
  ctx.strokeStyle = "rgba(165, 243, 252, 0.08)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-pw * 0.38, -ph * 0.36);
  ctx.lineTo(pw * 0.38, -ph * 0.36);
  ctx.moveTo(-pw * 0.38, ph * 0.36);
  ctx.lineTo(pw * 0.38, ph * 0.36);
  ctx.stroke();
  ctx.restore();
}

function drawMiniGlassCards(
  ctx: CanvasRenderingContext2D,
  frostPattern: CanvasPattern | null,
  tau: number
) {
  const slideOut = easeOutCubic(smoothstep(3.8, 4.65, tau));
  const slideBack = easeInOutCubic(smoothstep(6.3, 7.65, tau));
  const reveal = clamp(slideOut * (1 - slideBack), 0, 1);

  if (reveal <= 0.002) return;

  const phase = (tau / END) * TWO_PI;
  const sheenProg = smoothstep(4.45, 6.15, tau);
  const focusProgress = easeOutCubic(smoothstep(3.85, 5.55, tau));
  const focusPct = Math.round(lerp(64, 100, focusProgress));

  const cardW = 276;
  const cardH = 316;
  const originX = 540 - cardW * 0.5;
  const originY = 820 - cardH * 0.5;

  const cards = [
    {
      targetX: 92,
      targetY: 1218 + Math.sin(phase * 2) * 8,
      targetTilt: -0.055 + Math.sin(phase) * 0.01,
      stagger: 0.0,
      type: "wave",
    },
    {
      targetX: 402,
      targetY: 1184 + Math.cos(phase * 2) * 8,
      targetTilt: 0.0 + Math.cos(phase) * 0.008,
      stagger: 0.08,
      type: "moon",
    },
    {
      targetX: 712,
      targetY: 1218 + Math.sin(phase * 2 + 1.2) * 8,
      targetTilt: 0.055 - Math.sin(phase) * 0.01,
      stagger: 0.16,
      type: "focus",
    },
  ];

  for (let i = 0; i < cards.length; i++) {
    const c = cards[i];
    const localOut = easeOutCubic(
      smoothstep(3.8 + c.stagger, 4.7 + c.stagger, tau)
    );
    const localBack = easeInOutCubic(
      smoothstep(6.3 + c.stagger * 0.6, 7.65 + c.stagger * 0.5, tau)
    );
    const p = clamp(localOut * (1 - localBack), 0, 1);

    if (p <= 0.002) continue;

    const cx = lerp(originX, c.targetX, p);
    const cy = lerp(originY, c.targetY, p);
    const tilt = lerp(0, c.targetTilt, p);
    const scale = lerp(0.84, 1.0, p);
    const localSheen =
      sheenProg > 0 && sheenProg < 1
        ? clamp((sheenProg - i * 0.12) / 0.76, 0, 1)
        : -1;

    drawFrostedGlassPanel(ctx, frostPattern, {
      x: cx,
      y: cy,
      w: cardW,
      h: cardH,
      radius: 30,
      tilt,
      scaleX: scale,
      scaleY: scale,
      alpha: smoothstep(0.0, 0.25, p),
      fillAlpha: 0.78,
      borderBoost: p * 0.28,
      sheenProgress: localSheen,
    });

    ctx.save();
    ctx.globalAlpha = smoothstep(0.15, 0.45, p);
    ctx.translate(cx + cardW * 0.5, cy + cardH * 0.5);
    ctx.rotate(tilt);
    ctx.scale(scale, scale);

    if (c.type === "wave") {
      const medGrad = ctx.createRadialGradient(0, -24, 6, 0, -24, 68);
      medGrad.addColorStop(0, "rgba(6, 182, 212, 0.26)");
      medGrad.addColorStop(1, "rgba(139, 92, 246, 0.04)");
      ctx.fillStyle = medGrad;
      ctx.beginPath();
      ctx.arc(0, -24, 68, 0, TWO_PI);
      ctx.fill();

      ctx.strokeStyle = "rgba(165, 243, 252, 0.28)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(0, -24, 68, 0, TWO_PI);
      ctx.stroke();

      for (let wIdx = 0; wIdx < 2; wIdx++) {
        ctx.strokeStyle = wIdx === 0 ? "#22D3EE" : "#A78BFA";
        ctx.lineWidth = wIdx === 0 ? 3.2 : 2.2;
        ctx.beginPath();
        for (let sx = -52; sx <= 52; sx += 3) {
          const norm = sx / 52;
          const env = Math.cos(norm * Math.PI * 0.5);
          const wy =
            -24 +
            Math.sin(norm * Math.PI * 2.5 + phase * 3 + wIdx * 1.4) * 24 * env;
          if (sx === -52) ctx.moveTo(sx, wy);
          else ctx.lineTo(sx, wy);
        }
        ctx.stroke();
      }

      ctx.fillStyle = "rgba(248, 250, 252, 0.88)";
      ctx.font = "600 18px Inter, -apple-system, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("GELOMBANG", 0, 82);
      ctx.fillStyle = "rgba(103, 232, 249, 0.82)";
      ctx.font = "500 14px Inter, -apple-system, sans-serif";
      ctx.fillText("432 Hz HARMONI", 0, 106);
    } else if (c.type === "moon") {
      const moonY = -26;
      const moonR = 54;

      const mHalo = ctx.createRadialGradient(0, moonY, 10, 0, moonY, 84);
      mHalo.addColorStop(0, "rgba(196, 181, 253, 0.34)");
      mHalo.addColorStop(0.6, "rgba(6, 182, 212, 0.14)");
      mHalo.addColorStop(1, "rgba(9, 11, 22, 0)");
      ctx.fillStyle = mHalo;
      ctx.beginPath();
      ctx.arc(0, moonY, 84, 0, TWO_PI);
      ctx.fill();

      ctx.strokeStyle = "rgba(255, 255, 255, 0.32)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, moonY, moonR, 0, TWO_PI);
      ctx.stroke();

      const phaseMorph = smoothstep(3.9, 5.6, tau);
      const moonGrad = ctx.createLinearGradient(
        -moonR,
        moonY - moonR,
        moonR,
        moonY + moonR
      );
      moonGrad.addColorStop(0, "rgba(255, 255, 255, 0.92)");
      moonGrad.addColorStop(0.5, "rgba(165, 243, 252, 0.72)");
      moonGrad.addColorStop(1, "rgba(139, 92, 246, 0.55)");

      ctx.save();
      ctx.beginPath();
      ctx.arc(0, moonY, moonR - 4, -Math.PI * 0.5, Math.PI * 0.5, false);
      const innerCurveX = lerp(26, -46, phaseMorph);
      ctx.bezierCurveTo(
        innerCurveX,
        moonY + moonR * 0.55,
        innerCurveX,
        moonY - moonR * 0.55,
        0,
        moonY - moonR + 4
      );
      ctx.closePath();
      ctx.fillStyle = moonGrad;
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = "rgba(248, 250, 252, 0.88)";
      ctx.font = "600 18px Inter, -apple-system, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("FASE BULAN", 0, 82);
      ctx.fillStyle = "rgba(196, 181, 253, 0.85)";
      ctx.font = "500 14px Inter, -apple-system, sans-serif";
      ctx.fillText("TENANG MALAM", 0, 106);
    } else if (c.type === "focus") {
      const ringY = -26;
      const ringR = 54;

      ctx.strokeStyle = "rgba(255, 255, 255, 0.14)";
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(0, ringY, ringR, 0, TWO_PI);
      ctx.stroke();

      const arcGrad = ctx.createLinearGradient(
        -ringR,
        ringY - ringR,
        ringR,
        ringY + ringR
      );
      arcGrad.addColorStop(0, "#22D3EE");
      arcGrad.addColorStop(1, "#A78BFA");
      ctx.strokeStyle = arcGrad;
      ctx.lineCap = "round";
      ctx.lineWidth = 6.5;
      ctx.beginPath();
      ctx.arc(
        0,
        ringY,
        ringR,
        -Math.PI * 0.5,
        -Math.PI * 0.5 + TWO_PI * (focusPct / 100)
      );
      ctx.stroke();

      ctx.fillStyle = "#F8FAFC";
      ctx.font = "700 32px Inter, -apple-system, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(`${focusPct}%`, 0, ringY + 2);

      ctx.textBaseline = "alphabetic";
      ctx.fillStyle = "rgba(248, 250, 252, 0.88)";
      ctx.font = "600 18px Inter, -apple-system, sans-serif";
      ctx.fillText("FOKUS", 0, 82);
      ctx.fillStyle = "rgba(103, 232, 249, 0.85)";
      ctx.font = "500 14px Inter, -apple-system, sans-serif";
      ctx.fillText("SELARAS PENUH", 0, 106);
    }

    ctx.restore();
  }
}

function drawPrimaryCrystalPanel(
  ctx: CanvasRenderingContext2D,
  frostPattern: CanvasPattern | null,
  tau: number,
  orbSurge: number
) {
  const phase = (tau / END) * TWO_PI;

  const floatX = Math.cos(phase + 0.4) * 14;
  const floatY = Math.sin(phase) * 20;
  const tilt = 0.032 + Math.cos(phase) * 0.012;

  const panelW = 730;
  const panelH = 820;
  const panelX = (W - panelW) * 0.5 + floatX;
  const panelY = 410 + floatY;

  const ripples: { radius: number; alpha: number; prog: number }[] = [];
  const emitTimes = [2.62, 2.96, 3.3];
  let borderTouchGlow = 0;

  for (let r = 0; r < emitTimes.length; r++) {
    const dt = tau - emitTimes[r];
    if (dt >= 0 && dt <= 1.45) {
      const prog = dt / 1.45;
      const eased = easeOutCubic(prog);
      const radius = 135 + eased * 310;
      const alpha = (1 - prog) * (1 - prog) * 0.85;
      ripples.push({ radius, alpha, prog });

      const distToEdge = Math.abs(radius - 365);
      if (distToEdge < 65) {
        const contact = (1 - distToEdge / 65) * (1 - prog * 0.5);
        borderTouchGlow = Math.max(borderTouchGlow, contact);
      }
    }
  }

  const mainSheen = smoothstep(2.7, 4.3, tau);
  const sheenVal = mainSheen > 0 && mainSheen < 1 ? mainSheen : -1;

  drawFrostedGlassPanel(ctx, frostPattern, {
    x: panelX,
    y: panelY,
    w: panelW,
    h: panelH,
    radius: 44,
    tilt,
    fillAlpha: 0.72,
    borderBoost: borderTouchGlow,
    sheenProgress: sheenVal,
  });

  ctx.save();
  ctx.translate(panelX + panelW * 0.5, panelY + panelH * 0.5);
  ctx.rotate(tilt);

  roundRectPath(ctx, -panelW * 0.5, -panelH * 0.5, panelW, panelH, 44);
  ctx.clip();

  ctx.fillStyle = "rgba(165, 243, 252, 0.72)";
  ctx.font = "600 17px Inter, -apple-system, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("MEDITASI CAHAYA  •  RESONANSI AURORA", 0, -panelH * 0.5 + 58);

  const lineGrad = ctx.createLinearGradient(-220, 0, 220, 0);
  lineGrad.addColorStop(0, "rgba(255, 255, 255, 0)");
  lineGrad.addColorStop(0.5, "rgba(165, 243, 252, 0.25)");
  lineGrad.addColorStop(1, "rgba(255, 255, 255, 0)");
  ctx.strokeStyle = lineGrad;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-220, -panelH * 0.5 + 80);
  ctx.lineTo(220, -panelH * 0.5 + 80);
  ctx.stroke();

  const orbY = -24;
  const orbRadius = 152 + Math.sin(phase * 2) * 3 + orbSurge * 6;

  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < ripples.length; i++) {
    const rp = ripples[i];
    ctx.strokeStyle = `rgba(34, 211, 238, ${rp.alpha.toFixed(3)})`;
    ctx.lineWidth = 3.2 * (1 - rp.prog * 0.6);
    ctx.beginPath();
    ctx.arc(0, orbY, rp.radius, 0, TWO_PI);
    ctx.stroke();

    ctx.strokeStyle = `rgba(167, 139, 250, ${(rp.alpha * 0.65).toFixed(3)})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, orbY, rp.radius * 0.94, 0, TWO_PI);
    ctx.stroke();
  }

  const outerGlowR = orbRadius * (1.85 + orbSurge * 0.45);
  const outerGlow = ctx.createRadialGradient(
    0,
    orbY,
    orbRadius * 0.4,
    0,
    orbY,
    outerGlowR
  );
  outerGlow.addColorStop(
    0,
    `rgba(6, 182, 212, ${(0.36 + orbSurge * 0.34).toFixed(3)})`
  );
  outerGlow.addColorStop(
    0.5,
    `rgba(139, 92, 246, ${(0.24 + orbSurge * 0.24).toFixed(3)})`
  );
  outerGlow.addColorStop(1, "rgba(9, 11, 22, 0)");
  ctx.fillStyle = outerGlow;
  ctx.beginPath();
  ctx.arc(0, orbY, outerGlowR, 0, TWO_PI);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.arc(0, orbY, orbRadius, 0, TWO_PI);
  ctx.clip();

  const sphereBase = ctx.createRadialGradient(
    -42,
    orbY - 48,
    12,
    0,
    orbY,
    orbRadius
  );
  sphereBase.addColorStop(
    0,
    `rgba(224, 242, 254, ${(0.45 + orbSurge * 0.35).toFixed(3)})`
  );
  sphereBase.addColorStop(
    0.35,
    `rgba(6, 182, 212, ${(0.34 + orbSurge * 0.28).toFixed(3)})`
  );
  sphereBase.addColorStop(
    0.75,
    `rgba(139, 92, 246, ${(0.42 + orbSurge * 0.24).toFixed(3)})`
  );
  sphereBase.addColorStop(1, "rgba(15, 23, 42, 0.88)");
  ctx.fillStyle = sphereBase;
  ctx.fillRect(-orbRadius, orbY - orbRadius, orbRadius * 2, orbRadius * 2);

  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (let k = 0; k < 3; k++) {
    const rot = phase * (k % 2 === 0 ? 1 : -1) + k * 2.09;
    ctx.save();
    ctx.translate(0, orbY);
    ctx.rotate(rot);

    const causticGrad = ctx.createLinearGradient(
      -orbRadius,
      -30,
      orbRadius,
      40
    );
    causticGrad.addColorStop(0, "rgba(139, 92, 246, 0)");
    causticGrad.addColorStop(
      0.35,
      `rgba(6, 182, 212, ${(0.32 + orbSurge * 0.32).toFixed(3)})`
    );
    causticGrad.addColorStop(
      0.65,
      `rgba(196, 181, 253, ${(0.36 + orbSurge * 0.34).toFixed(3)})`
    );
    causticGrad.addColorStop(1, "rgba(6, 182, 212, 0)");

    ctx.fillStyle = causticGrad;
    ctx.beginPath();
    ctx.ellipse(
      0,
      14,
      orbRadius * 0.86,
      46 + orbSurge * 12,
      0.25,
      0,
      TWO_PI
    );
    ctx.fill();
    ctx.restore();
  }

  const heartR = 54 + orbSurge * 28 + Math.sin(phase * 3) * 4;
  const heartGrad = ctx.createRadialGradient(0, orbY, 2, 0, orbY, heartR);
  heartGrad.addColorStop(
    0,
    `rgba(255, 255, 255, ${(0.72 + orbSurge * 0.28).toFixed(3)})`
  );
  heartGrad.addColorStop(
    0.45,
    `rgba(103, 232, 249, ${(0.45 + orbSurge * 0.35).toFixed(3)})`
  );
  heartGrad.addColorStop(1, "rgba(139, 92, 246, 0)");
  ctx.fillStyle = heartGrad;
  ctx.beginPath();
  ctx.arc(0, orbY, heartR, 0, TWO_PI);
  ctx.fill();
  ctx.restore();

  const specGrad = ctx.createRadialGradient(
    -52,
    orbY - 58,
    4,
    -46,
    orbY - 52,
    78
  );
  specGrad.addColorStop(0, "rgba(255, 255, 255, 0.78)");
  specGrad.addColorStop(0.45, "rgba(255, 255, 255, 0.22)");
  specGrad.addColorStop(1, "rgba(255, 255, 255, 0)");
  ctx.fillStyle = specGrad;
  ctx.beginPath();
  ctx.ellipse(-48, orbY - 56, 62, 34, -0.58, 0, TWO_PI);
  ctx.fill();

  const rimBounce = ctx.createRadialGradient(
    48,
    orbY + 62,
    4,
    42,
    orbY + 56,
    86
  );
  rimBounce.addColorStop(0, "rgba(103, 232, 249, 0.52)");
  rimBounce.addColorStop(1, "rgba(103, 232, 249, 0)");
  ctx.fillStyle = rimBounce;
  ctx.beginPath();
  ctx.arc(44, orbY + 58, 86, 0, TWO_PI);
  ctx.fill();

  ctx.restore();

  const orbRimGrad = ctx.createLinearGradient(
    -orbRadius,
    orbY - orbRadius,
    orbRadius,
    orbY + orbRadius
  );
  orbRimGrad.addColorStop(0, "rgba(255, 255, 255, 0.85)");
  orbRimGrad.addColorStop(0.5, "rgba(34, 211, 238, 0.65)");
  orbRimGrad.addColorStop(1, "rgba(139, 92, 246, 0.55)");
  ctx.strokeStyle = orbRimGrad;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, orbY, orbRadius, 0, TWO_PI);
  ctx.stroke();

  ctx.save();
  ctx.translate(0, orbY);
  ctx.rotate(-0.22 + Math.sin(phase) * 0.05);
  ctx.strokeStyle = `rgba(165, 243, 252, ${(0.28 + orbSurge * 0.26).toFixed(3)})`;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(0, 0, orbRadius * 1.28, orbRadius * 0.34, 0, 0, TWO_PI);
  ctx.stroke();

  const beadAng = phase * 2;
  const bx = Math.cos(beadAng) * orbRadius * 1.28;
  const by = Math.sin(beadAng) * orbRadius * 0.34;
  ctx.fillStyle = "#FFFFFF";
  ctx.beginPath();
  ctx.arc(bx, by, 4.2, 0, TWO_PI);
  ctx.fill();
  ctx.restore();

  const waveBaseY = panelH * 0.5 - 115;
  ctx.strokeStyle = "rgba(103, 232, 249, 0.45)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let wx = -190; wx <= 190; wx += 4) {
    const env = Math.cos((wx / 190) * Math.PI * 0.5);
    const amp = (10 + orbSurge * 18) * env;
    const wy = waveBaseY + Math.sin(wx * 0.045 - phase * 4) * amp;
    if (wx === -190) ctx.moveTo(wx, wy);
    else ctx.lineTo(wx, wy);
  }
  ctx.stroke();

  ctx.fillStyle = "rgba(248, 250, 252, 0.65)";
  ctx.font = "500 15px Inter, -apple-system, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(
    "NAPAS TENANG  •  SIKLUS CAHAYA 8 DETIK",
    0,
    panelH * 0.5 - 56
  );

  ctx.restore();
}

export function renderGlassdarkShowcase(
  targetCtx: CanvasRenderingContext2D,
  w: number,
  h: number,
  elapsedSec: number
): void {
  const safeT = Number.isFinite(elapsedSec) ? elapsedSec : 0;
  const tau = ((safeT % END) + END) % END;

  targetCtx.save();
  targetCtx.clearRect(0, 0, w, h);

  const scale = Math.max(w / W, h / H);
  const dx = (w - W * scale) * 0.5;
  const dy = (h - H * scale) * 0.5;
  targetCtx.translate(dx, dy);
  targetCtx.scale(scale, scale);

  const frostPattern = getFrostPattern(targetCtx);

  const surgeIn = smoothstep(2.45, 3.05, tau);
  const surgeOut = 1 - smoothstep(6.2, 7.75, tau);
  const orbSurge = clamp(surgeIn * surgeOut, 0, 1);

  drawAuroraBackground(targetCtx, tau, orbSurge);
  drawFloatingLightDust(targetCtx, tau, "bg", orbSurge);
  drawBackGlassPanel(targetCtx, frostPattern, tau, orbSurge * 0.6);
  drawMiniGlassCards(targetCtx, frostPattern, tau);
  drawPrimaryCrystalPanel(targetCtx, frostPattern, tau, orbSurge);
  drawFloatingLightDust(targetCtx, tau, "fg", orbSurge);

  targetCtx.restore();
}

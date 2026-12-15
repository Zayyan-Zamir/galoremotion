// Faithful port of modern_3d_clean_ac8bc0ee.html
// "Roket Ide & Tabungan Koin" — Modern 3D Clean Soft Render, 1080x1920, 60fps, 8s loop

const W = 1080;
const H = 1920;
const END = 8;

function mulberry32(seed: number) {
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

function easeInCubic(t: number): number {
  const x = clamp(t, 0, 1);
  return x * x * x;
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

interface PastelPalette {
  hi: string;
  mid: string;
  lo: string;
}

interface BgShape {
  kind: "capsule" | "sphere";
  x: number;
  y: number;
  r: number;
  len: number;
  rot0: number;
  parallax: number;
  bobAmp: number;
  bobPhase: number;
  alpha: number;
  col: PastelPalette;
}

interface PassingCloud {
  x: number;
  worldY: number;
  scale: number;
  parallax: number;
  phase: number;
}

interface SmokeBall {
  delay: number;
  vx: number;
  vy: number;
  r0: number;
  rMax: number;
  life: number;
  tint: string;
}

interface TreasureItem {
  kind: "gem" | "coin";
  spawn: number;
  life: number;
  side: number;
  xOff: number;
  yOff: number;
  vx: number;
  vy: number;
  gravity: number;
  spinSpeed: number;
  rot0: number;
  size: number;
}

interface LandingPuff {
  delay: number;
  vx: number;
  vy: number;
  r0: number;
  rMax: number;
  life: number;
}

interface SceneData {
  BG_SHAPES: BgShape[];
  PASSING_CLOUDS: PassingCloud[];
  SMOKE_BALLS: SmokeBall[];
  TREASURES: TreasureItem[];
  LANDING_PUFFS: LandingPuff[];
}

let cachedSceneData: SceneData | null = null;

function getSceneData(): SceneData {
  if (cachedSceneData) return cachedSceneData;

  const rng = mulberry32(202605);
  const pastelColors: PastelPalette[] = [
    { hi: "#ffffff", mid: "#dbeafe", lo: "#93c5fd" },
    { hi: "#ffffff", mid: "#d1fae5", lo: "#6ee7b7" },
    { hi: "#ffffff", mid: "#fef3c7", lo: "#fcd34d" },
    { hi: "#ffffff", mid: "#e0e7ff", lo: "#a5b4fc" },
    { hi: "#ffffff", mid: "#f8fafc", lo: "#cbd5e1" },
  ];

  const BG_SHAPES: BgShape[] = [];
  for (let i = 0; i < 20; i++) {
    const col = pastelColors[i % pastelColors.length];
    BG_SHAPES.push({
      kind: i % 3 === 0 ? "capsule" : "sphere",
      x: 70 + rng() * (W - 140),
      y: 120 + rng() * (H - 360),
      r: 22 + rng() * 44,
      len: 52 + rng() * 64,
      rot0: (rng() - 0.5) * Math.PI,
      parallax: 0.12 + rng() * 0.24,
      bobAmp: 12 + rng() * 20,
      bobPhase: rng() * Math.PI * 2,
      alpha: 0.55 + rng() * 0.35,
      col,
    });
  }

  const PASSING_CLOUDS: PassingCloud[] = [];
  for (let i = 0; i < 8; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    PASSING_CLOUDS.push({
      x: W * 0.5 + side * (220 + rng() * 270),
      worldY: -650 - i * 360 - rng() * 140,
      scale: 0.85 + rng() * 0.65,
      parallax: 0.68 + rng() * 0.28,
      phase: rng() * Math.PI * 2,
    });
  }

  const SMOKE_BALLS: SmokeBall[] = [];
  for (let i = 0; i < 28; i++) {
    const side = (i % 2 === 0 ? 1 : -1) * (0.25 + rng() * 0.95);
    SMOKE_BALLS.push({
      delay: rng() * 0.32,
      vx: side * (160 + rng() * 260),
      vy: -30 + rng() * 120,
      r0: 26 + rng() * 24,
      rMax: 78 + rng() * 68,
      life: 0.85 + rng() * 0.45,
      tint: i % 3 === 0 ? "#e0f2fe" : "#e2e8f0",
    });
  }

  const TREASURES: TreasureItem[] = [];
  for (let i = 0; i < 34; i++) {
    const isGem = i % 3 === 0;
    const side = i % 2 === 0 ? -1 : 1;
    const spawn = 3.55 + (i / 34) * 1.95;
    TREASURES.push({
      kind: isGem ? "gem" : "coin",
      spawn,
      life: 1.55 + rng() * 0.55,
      side,
      xOff: side * (55 + rng() * 40),
      yOff: 40 + rng() * 90,
      vx: side * (200 + rng() * 260),
      vy: -170 - rng() * 240,
      gravity: 480 + rng() * 190,
      spinSpeed: (3.8 + rng() * 4.5) * side,
      rot0: rng() * Math.PI * 2,
      size: isGem ? 26 + rng() * 18 : 32 + rng() * 18,
    });
  }

  const LANDING_PUFFS: LandingPuff[] = [];
  for (let i = 0; i < 16; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    LANDING_PUFFS.push({
      delay: rng() * 0.12,
      vx: side * (110 + rng() * 210),
      vy: -15 - rng() * 45,
      r0: 18 + rng() * 16,
      rMax: 58 + rng() * 42,
      life: 0.65 + rng() * 0.25,
    });
  }

  cachedSceneData = { BG_SHAPES, PASSING_CLOUDS, SMOKE_BALLS, TREASURES, LANDING_PUFFS };
  return cachedSceneData;
}

function drawSoftSphere(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  colHi: string,
  colMid: string,
  colLo: string,
  shadowAlpha = 0.14
) {
  g.save();
  if (shadowAlpha > 0) {
    g.shadowColor = `rgba(15, 23, 42, ${shadowAlpha})`;
    g.shadowBlur = r * 0.65;
    g.shadowOffsetX = r * 0.12;
    g.shadowOffsetY = r * 0.26;
  }

  const grad = g.createRadialGradient(x - r * 0.34, y - r * 0.36, r * 0.08, x, y, r);
  grad.addColorStop(0, colHi);
  grad.addColorStop(0.55, colMid);
  grad.addColorStop(1, colLo);

  g.fillStyle = grad;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();

  g.shadowColor = "transparent";
  g.fillStyle = "rgba(255, 255, 255, 0.72)";
  g.beginPath();
  g.ellipse(x - r * 0.32, y - r * 0.35, r * 0.26, r * 0.14, -0.65, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

function drawSoftCapsule(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  len: number,
  rot: number,
  colHi: string,
  colMid: string,
  colLo: string,
  alpha = 0.8
) {
  g.save();
  g.globalAlpha = alpha;
  g.translate(x, y);
  g.rotate(rot);

  g.shadowColor = "rgba(15, 23, 42, 0.12)";
  g.shadowBlur = 22;
  g.shadowOffsetX = 6;
  g.shadowOffsetY = 12;

  const grad = g.createLinearGradient(0, -r, 0, r);
  grad.addColorStop(0, colHi);
  grad.addColorStop(0.5, colMid);
  grad.addColorStop(1, colLo);

  g.fillStyle = grad;
  g.beginPath();
  g.roundRect(-len / 2, -r, len, r * 2, r);
  g.fill();

  g.shadowColor = "transparent";
  g.fillStyle = "rgba(255, 255, 255, 0.68)";
  g.beginPath();
  g.roundRect(-len * 0.32, -r * 0.68, len * 0.64, r * 0.36, r * 0.2);
  g.fill();
  g.restore();
}

function draw3DCloudCluster(
  g: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  stretchX = 1,
  stretchY = 1,
  shadowAlpha = 0.14
) {
  g.save();
  g.translate(cx, cy);
  g.scale(scale * stretchX, scale * stretchY);

  if (shadowAlpha > 0) {
    const shGrad = g.createRadialGradient(0, 88, 25, 0, 88, 280);
    shGrad.addColorStop(0, `rgba(15, 23, 42, ${shadowAlpha})`);
    shGrad.addColorStop(1, "rgba(15, 23, 42, 0)");
    g.fillStyle = shGrad;
    g.beginPath();
    g.ellipse(0, 88, 290, 56, 0, 0, Math.PI * 2);
    g.fill();
  }

  const puffs = [
    { x: -175, y: 28, r: 84 },
    { x: 175, y: 30, r: 82 },
    { x: -95, y: -12, r: 108 },
    { x: 100, y: -8, r: 104 },
    { x: 0, y: -32, r: 124 },
    { x: -45, y: 34, r: 92 },
    { x: 52, y: 34, r: 90 },
  ];

  for (let i = 0; i < puffs.length; i++) {
    const p = puffs[i];
    const grad = g.createRadialGradient(
      p.x - p.r * 0.28,
      p.y - p.r * 0.38,
      p.r * 0.08,
      p.x,
      p.y + p.r * 0.1,
      p.r * 1.05
    );
    grad.addColorStop(0, "#ffffff");
    grad.addColorStop(0.62, "#f4f8ff");
    grad.addColorStop(1, "#cfe0fc");

    g.fillStyle = grad;
    g.beginPath();
    g.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    g.fill();
  }

  g.fillStyle = "rgba(255, 255, 255, 0.55)";
  g.beginPath();
  g.ellipse(-18, -96, 54, 20, -0.18, 0, Math.PI * 2);
  g.fill();

  g.restore();
}

interface Kinematics {
  cameraY: number;
  rocketWorldY: number;
  rocketX: number;
  sx: number;
  sy: number;
  tilt: number;
  chargeGlow: number;
  flamePower: number;
  cloudBounce: number;
  twilightMix: number;
}

function getKinematics(t: number): Kinematics {
  let cameraY = 0;
  let rocketWorldY = 1230;
  let sx = 1;
  let sy = 1;
  let tilt = 0;
  let chargeGlow = 0;
  let flamePower = 0;
  let cloudBounce = 0;
  let twilightMix = 0;

  if (t < 2.5) {
    const u = t / 2.5;
    chargeGlow = 0.25 + 0.75 * smoothstep(u);
    const vibAmp = lerp(1.5, 7.5, u * u);
    const vibX = Math.sin(t * 48) * vibAmp;
    const vibY = Math.cos(t * 56) * (vibAmp * 0.5);
    rocketWorldY = 1230 + vibY;
    tilt = Math.sin(t * 28) * lerp(0.005, 0.018, u);
    sx = 1 + Math.sin(t * 14) * 0.012 * u;
    sy = 1 - Math.sin(t * 14) * 0.012 * u;
    flamePower = 0.18 + 0.32 * u;
    return { cameraY, rocketWorldY, rocketX: W * 0.5 + vibX, sx, sy, tilt, chargeGlow, flamePower, cloudBounce, twilightMix };
  }
  if (t < 3.6) {
    const u = (t - 2.5) / 1.1;
    chargeGlow = 1;
    flamePower = 1.0 + Math.sin(t * 42) * 0.14;
    if (u < 0.16) {
      const sq = Math.sin((u / 0.16) * Math.PI);
      sx = 1 + 0.13 * sq;
      sy = 1 - 0.13 * sq;
      cloudBounce = 0.12 * sq;
      rocketWorldY = 1230 + 18 * sq;
    } else {
      const b = (u - 0.16) / 0.84;
      const climb = easeInCubic(b);
      const stretch = Math.sin(clamp(b * 1.4, 0, 1) * Math.PI);
      sx = 1 - 0.11 * stretch;
      sy = 1 + 0.15 * stretch;
      rocketWorldY = 1230 - climb * 1650;
      cameraY = -climb * 1420;
      twilightMix = smoothstep(b * 0.85);
    }
    return { cameraY, rocketWorldY, rocketX: W * 0.5, sx, sy, tilt: 0, chargeGlow, flamePower, cloudBounce, twilightMix };
  }
  if (t < 6.2) {
    const u = (t - 3.6) / 2.6;
    const arcClimb = Math.sin(u * Math.PI);
    rocketWorldY = -420 - arcClimb * 1350;
    cameraY = -1420 - arcClimb * 1320;
    const hoverX = Math.sin(u * Math.PI * 2) * 26;
    tilt = Math.cos(u * Math.PI * 2) * 0.045;
    sx = 1 - 0.03 * Math.sin(t * 8);
    sy = 1 + 0.03 * Math.sin(t * 8);
    flamePower = 0.85 + Math.sin(t * 36) * 0.12;
    twilightMix = 0.85 + 0.15 * arcClimb;
    return { cameraY, rocketWorldY, rocketX: W * 0.5 + hoverX, sx, sy, tilt, chargeGlow: 0.7, flamePower, cloudBounce: 0, twilightMix };
  }

  const u = (t - 6.2) / 1.8;
  if (u < 0.45) {
    const d = easeInOutCubic(u / 0.45);
    rocketWorldY = lerp(-420, 1230, d);
    cameraY = lerp(-1420, 0, d);
    twilightMix = lerp(0.85, 0, d);
    flamePower = lerp(0.75, 0.35, d);
    sx = 1 - 0.04 * (1 - d);
    sy = 1 + 0.04 * (1 - d);
  } else {
    const b = (u - 0.45) / 0.55;
    const damp = Math.exp(-b * 5.2) * Math.sin(b * Math.PI * 3);
    const fadeOut = 1 - smoothstep((b - 0.72) / 0.28);
    const spring = damp * fadeOut;
    cloudBounce = spring * 0.22;
    rocketWorldY = 1230 + spring * 48;
    sx = 1 + spring * 0.11;
    sy = 1 - spring * 0.11;
    flamePower = lerp(0.32, 0.18, smoothstep(b));
    chargeGlow = lerp(0.15, 0.25, smoothstep(b));
  }
  return { cameraY, rocketWorldY, rocketX: W * 0.5, sx, sy, tilt: 0, chargeGlow, flamePower, cloudBounce, twilightMix };
}

function drawSkyAndParallaxShapes(ctx: CanvasRenderingContext2D, data: SceneData, t: number, kin: Kinematics) {
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, "#eef4ff");
  sky.addColorStop(0.55, "#dbeafe");
  sky.addColorStop(1, "#eef4ff");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  if (kin.twilightMix > 0.001) {
    ctx.save();
    ctx.globalAlpha = kin.twilightMix * 0.45;
    const tw = ctx.createLinearGradient(0, 0, 0, H);
    tw.addColorStop(0, "#c7d2fe");
    tw.addColorStop(0.55, "#dbeafe");
    tw.addColorStop(1, "#fef3c7");
    ctx.fillStyle = tw;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }

  const studioGlow = ctx.createRadialGradient(W * 0.5, H * 0.46, 60, W * 0.5, H * 0.46, 780);
  studioGlow.addColorStop(0, "rgba(255, 255, 255, 0.72)");
  studioGlow.addColorStop(1, "rgba(255, 255, 255, 0)");
  ctx.fillStyle = studioGlow;
  ctx.fillRect(0, 0, W, H);

  const loopPhase = (t / END) * Math.PI * 2;
  for (let i = 0; i < data.BG_SHAPES.length; i++) {
    const s = data.BG_SHAPES[i];
    const parallaxY = -kin.cameraY * s.parallax;
    const bobY = Math.sin(loopPhase + s.bobPhase) * s.bobAmp;
    const rawY = s.y + parallaxY + bobY;
    const wrappedY = ((((rawY + 140) % (H + 280)) + (H + 280)) % (H + 280)) - 140;

    if (s.kind === "sphere") {
      ctx.save();
      ctx.globalAlpha = s.alpha;
      drawSoftSphere(ctx, s.x, wrappedY, s.r, s.col.hi, s.col.mid, s.col.lo, 0.09);
      ctx.restore();
    } else {
      const rot = s.rot0 + Math.sin(loopPhase + s.bobPhase) * 0.35;
      drawSoftCapsule(ctx, s.x, wrappedY, s.r * 0.58, s.len, rot, s.col.hi, s.col.mid, s.col.lo, s.alpha);
    }
  }

  for (let i = 0; i < data.PASSING_CLOUDS.length; i++) {
    const c = data.PASSING_CLOUDS[i];
    const screenY = c.worldY - kin.cameraY * c.parallax;
    if (screenY < -350 || screenY > H + 350) continue;
    const driftX = Math.sin(loopPhase + c.phase) * 26;
    draw3DCloudCluster(ctx, c.x + driftX, screenY, c.scale, 1, 1, 0.08);
  }
}

function drawLaunchpadCloud(ctx: CanvasRenderingContext2D, t: number, kin: Kinematics) {
  const padScreenY = 1485 - kin.cameraY;
  if (padScreenY > H + 520) return;

  const bounceStretchX = 1 + kin.cloudBounce * 0.35;
  const bounceStretchY = 1 - kin.cloudBounce * 0.42;

  draw3DCloudCluster(ctx, 210, padScreenY + 95, 0.92, bounceStretchX, bounceStretchY, 0.1);
  draw3DCloudCluster(ctx, 875, padScreenY + 105, 0.96, bounceStretchX, bounceStretchY, 0.1);
  draw3DCloudCluster(ctx, W * 0.5, padScreenY + 45, 1.48, bounceStretchX, bounceStretchY, 0.16);

  ctx.save();
  ctx.translate(W * 0.5, padScreenY - 42 + kin.cloudBounce * 36);
  ctx.scale(bounceStretchX, bounceStretchY);

  const padShadow = ctx.createRadialGradient(0, 18, 20, 0, 18, 220);
  padShadow.addColorStop(0, "rgba(15, 23, 42, 0.22)");
  padShadow.addColorStop(1, "rgba(15, 23, 42, 0)");
  ctx.fillStyle = padShadow;
  ctx.beginPath();
  ctx.ellipse(0, 18, 220, 48, 0, 0, Math.PI * 2);
  ctx.fill();

  const rimGrad = ctx.createLinearGradient(-170, 0, 170, 0);
  rimGrad.addColorStop(0, "#1d4ed8");
  rimGrad.addColorStop(0.5, "#3b82f6");
  rimGrad.addColorStop(1, "#1e40af");
  ctx.fillStyle = rimGrad;
  ctx.beginPath();
  ctx.ellipse(0, 12, 168, 38, 0, 0, Math.PI * 2);
  ctx.fill();

  const topGrad = ctx.createLinearGradient(0, -34, 0, 34);
  topGrad.addColorStop(0, "#ffffff");
  topGrad.addColorStop(1, "#dbeafe");
  ctx.fillStyle = topGrad;
  ctx.beginPath();
  ctx.ellipse(0, 0, 162, 34, 0, 0, Math.PI * 2);
  ctx.fill();

  if (kin.chargeGlow > 0.05) {
    ctx.save();
    const pulse = 0.7 + 0.3 * Math.sin(t * 10);
    ctx.strokeStyle = `rgba(16, 185, 129, ${kin.chargeGlow * pulse * 0.85})`;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.ellipse(0, 0, 118, 24, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

function drawSmokeAndPuffs(ctx: CanvasRenderingContext2D, data: SceneData, t: number, kin: Kinematics) {
  if (t >= 2.5 && t <= 4.1) {
    const padScreenY = 1440 - kin.cameraY;
    for (let i = 0; i < data.SMOKE_BALLS.length; i++) {
      const s = data.SMOKE_BALLS[i];
      const age = t - 2.5 - s.delay;
      if (age <= 0 || age >= s.life) continue;
      const u = age / s.life;
      const x = W * 0.5 + s.vx * easeOutCubic(u);
      const y = padScreenY + s.vy * easeOutCubic(u) - 18 * u;
      const r = lerp(s.r0, s.rMax, easeOutCubic(u)) * (1 - 0.35 * easeInCubic(u));
      const alpha = u < 0.15 ? u / 0.15 : 1 - smoothstep((u - 0.45) / 0.55);

      ctx.save();
      ctx.globalAlpha = clamp(alpha, 0, 1);
      drawSoftSphere(ctx, x, y, r, "#ffffff", "#f8fafc", s.tint, 0.1);
      ctx.restore();
    }
  }

  if (t >= 6.98 && t <= 7.98) {
    const padScreenY = 1445 - kin.cameraY;
    for (let i = 0; i < data.LANDING_PUFFS.length; i++) {
      const p = data.LANDING_PUFFS[i];
      const age = t - 6.98 - p.delay;
      if (age <= 0 || age >= p.life) continue;
      const u = age / p.life;
      const x = W * 0.5 + p.vx * easeOutCubic(u);
      const y = padScreenY + p.vy * easeOutCubic(u);
      const r = lerp(p.r0, p.rMax, easeOutCubic(u));
      const alpha = (1 - smoothstep(u)) * 0.85;

      ctx.save();
      ctx.globalAlpha = alpha;
      drawSoftSphere(ctx, x, y, r, "#ffffff", "#f1f5f9", "#dbeafe", 0.08);
      ctx.restore();
    }
  }
}

function draw3DRocket(ctx: CanvasRenderingContext2D, t: number, kin: Kinematics) {
  const rx = kin.rocketX;
  const ry = kin.rocketWorldY - kin.cameraY;

  ctx.save();
  ctx.translate(rx, ry);
  ctx.rotate(kin.tilt);
  ctx.scale(kin.sx, kin.sy);

  if (kin.flamePower > 0.05) {
    const flH = (85 + 175 * kin.flamePower) * (0.92 + 0.08 * Math.sin(t * 52));
    const flW = 48 + 26 * kin.flamePower;

    const halo = ctx.createRadialGradient(0, 225, 10, 0, 240 + flH * 0.3, flH * 1.15);
    halo.addColorStop(0, "rgba(251, 191, 36, 0.55)");
    halo.addColorStop(0.55, "rgba(16, 185, 129, 0.18)");
    halo.addColorStop(1, "rgba(251, 191, 36, 0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 245, flH * 1.1, 0, Math.PI * 2);
    ctx.fill();

    const fGrad = ctx.createLinearGradient(0, 195, 0, 200 + flH);
    fGrad.addColorStop(0, "#ffffff");
    fGrad.addColorStop(0.35, "#fbbf24");
    fGrad.addColorStop(1, "rgba(251, 191, 36, 0)");
    ctx.fillStyle = fGrad;
    ctx.beginPath();
    ctx.moveTo(-flW * 0.65, 198);
    ctx.quadraticCurveTo(-flW * 0.85, 210 + flH * 0.45, 0, 205 + flH);
    ctx.quadraticCurveTo(flW * 0.85, 210 + flH * 0.45, flW * 0.65, 198);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "rgba(255, 255, 255, 0.92)";
    ctx.beginPath();
    ctx.ellipse(0, 228, flW * 0.34, flH * 0.32, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const drawFin = (dir: number) => {
    ctx.save();
    ctx.scale(dir, 1);
    ctx.shadowColor = "rgba(15, 23, 42, 0.18)";
    ctx.shadowBlur = 22;
    ctx.shadowOffsetX = dir * 8;
    ctx.shadowOffsetY = 14;

    const finGrad = ctx.createLinearGradient(55, 40, 185, 210);
    finGrad.addColorStop(0, "#60a5fa");
    finGrad.addColorStop(0.45, "#2563eb");
    finGrad.addColorStop(1, "#1e3a8a");
    ctx.fillStyle = finGrad;

    ctx.beginPath();
    ctx.moveTo(74, 48);
    ctx.bezierCurveTo(155, 76, 182, 148, 174, 214);
    ctx.quadraticCurveTo(168, 228, 150, 220);
    ctx.quadraticCurveTo(118, 192, 68, 176);
    ctx.closePath();
    ctx.fill();

    ctx.shadowColor = "transparent";
    ctx.fillStyle = "rgba(255, 255, 255, 0.36)";
    ctx.beginPath();
    ctx.ellipse(126, 112, 34, 10, 0.68, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };
  drawFin(-1);
  drawFin(1);

  ctx.save();
  const nozGrad = ctx.createLinearGradient(-56, 170, 56, 170);
  nozGrad.addColorStop(0, "#334155");
  nozGrad.addColorStop(0.35, "#475569");
  nozGrad.addColorStop(0.75, "#1e293b");
  nozGrad.addColorStop(1, "#0f172a");
  ctx.fillStyle = nozGrad;
  ctx.beginPath();
  ctx.moveTo(-54, 168);
  ctx.lineTo(54, 168);
  ctx.lineTo(66, 208);
  ctx.quadraticCurveTo(0, 222, -66, 208);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.shadowColor = "rgba(15, 23, 42, 0.20)";
  ctx.shadowBlur = 34;
  ctx.shadowOffsetX = 12;
  ctx.shadowOffsetY = 20;

  ctx.beginPath();
  ctx.moveTo(0, -245);
  ctx.bezierCurveTo(88, -165, 118, -40, 108, 112);
  ctx.quadraticCurveTo(104, 168, 66, 184);
  ctx.quadraticCurveTo(0, 198, -66, 184);
  ctx.quadraticCurveTo(-104, 168, -108, 112);
  ctx.bezierCurveTo(-118, -40, -88, -165, 0, -245);
  ctx.closePath();

  const bodyGrad = ctx.createLinearGradient(-115, -40, 115, 40);
  bodyGrad.addColorStop(0, "#ffffff");
  bodyGrad.addColorStop(0.38, "#ffffff");
  bodyGrad.addColorStop(0.78, "#e2ecff");
  bodyGrad.addColorStop(1, "#bfd5fa");
  ctx.fillStyle = bodyGrad;
  ctx.fill();
  ctx.shadowColor = "transparent";

  ctx.clip();

  const noseGrad = ctx.createLinearGradient(-95, -230, 95, -100);
  noseGrad.addColorStop(0, "#60a5fa");
  noseGrad.addColorStop(0.42, "#2563eb");
  noseGrad.addColorStop(1, "#1d4ed8");
  ctx.fillStyle = noseGrad;
  ctx.beginPath();
  ctx.rect(-130, -260, 260, 162);
  ctx.fill();

  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.ellipse(0, -90, 130, 22, 0, 0, Math.PI * 2);
  ctx.fill();

  const bandGrad = ctx.createLinearGradient(-110, 128, 110, 128);
  bandGrad.addColorStop(0, "#34d399");
  bandGrad.addColorStop(0.5, "#10b981");
  bandGrad.addColorStop(1, "#059669");
  ctx.fillStyle = bandGrad;
  ctx.beginPath();
  ctx.rect(-125, 134, 250, 22);
  ctx.fill();

  const specGrad = ctx.createLinearGradient(-68, -210, -26, 160);
  specGrad.addColorStop(0, "rgba(255, 255, 255, 0.85)");
  specGrad.addColorStop(0.5, "rgba(255, 255, 255, 0.55)");
  specGrad.addColorStop(1, "rgba(255, 255, 255, 0.1)");
  ctx.fillStyle = specGrad;
  ctx.beginPath();
  ctx.ellipse(-54, -20, 20, 165, 0.08, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  ctx.save();
  ctx.translate(0, 6);
  ctx.shadowColor = "rgba(15, 23, 42, 0.22)";
  ctx.shadowBlur = 16;
  ctx.shadowOffsetX = 4;
  ctx.shadowOffsetY = 8;

  const ringGrad = ctx.createLinearGradient(-56, -56, 56, 56);
  ringGrad.addColorStop(0, "#fef08a");
  ringGrad.addColorStop(0.45, "#fbbf24");
  ringGrad.addColorStop(1, "#d97706");
  ctx.fillStyle = ringGrad;
  ctx.beginPath();
  ctx.arc(0, 0, 56, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowColor = "transparent";

  const glassGrad = ctx.createRadialGradient(-14, -16, 4, 0, 0, 44);
  glassGrad.addColorStop(0, "#93c5fd");
  glassGrad.addColorStop(0.45, "#2563eb");
  glassGrad.addColorStop(1, "#0f172a");
  ctx.fillStyle = glassGrad;
  ctx.beginPath();
  ctx.arc(0, 0, 42, 0, Math.PI * 2);
  ctx.fill();

  const sparkSc = 0.85 + 0.25 * Math.sin(t * 7);
  ctx.save();
  ctx.scale(sparkSc, sparkSc);
  ctx.fillStyle = "#fef08a";
  ctx.beginPath();
  ctx.moveTo(0, -18);
  ctx.quadraticCurveTo(4, -4, 18, 0);
  ctx.quadraticCurveTo(4, 4, 0, 18);
  ctx.quadraticCurveTo(-4, 4, -18, 0);
  ctx.quadraticCurveTo(-4, -4, 0, -18);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = "rgba(255, 255, 255, 0.72)";
  ctx.beginPath();
  ctx.ellipse(-15, -18, 14, 7, -0.65, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.save();
  const cfGrad = ctx.createLinearGradient(-16, 118, 18, 224);
  cfGrad.addColorStop(0, "#60a5fa");
  cfGrad.addColorStop(0.5, "#2563eb");
  cfGrad.addColorStop(1, "#1e3a8a");
  ctx.fillStyle = cfGrad;
  ctx.beginPath();
  ctx.roundRect(-13, 120, 26, 98, 13);
  ctx.fill();
  ctx.fillStyle = "rgba(255, 255, 255, 0.45)";
  ctx.beginPath();
  ctx.roundRect(-7, 130, 8, 66, 4);
  ctx.fill();
  ctx.restore();

  ctx.restore();
}

function drawFloatingMetric(ctx: CanvasRenderingContext2D, t: number, kin: Kinematics) {
  let alpha = 0;
  let val = 15;

  if (t < 2.65) {
    val = Math.round(lerp(15, 100, easeInOutCubic(clamp(t / 2.45, 0, 1))));
    alpha = t < 2.35 ? 1 : 1 - smoothstep((t - 2.35) / 0.3);
  } else if (t > 7.35) {
    const u = (t - 7.35) / 0.65;
    val = 15;
    alpha = smoothstep(u);
  } else {
    return;
  }

  const bob = Math.sin((t / END) * Math.PI * 4) * 8;
  const mx = 845;
  const my = 1095 - kin.cameraY * 0.4 + bob;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(mx, my);

  drawSoftSphere(ctx, -96, -24, 15, "#ffffff", "#34d399", "#10b981", 0.18);

  ctx.shadowColor = "rgba(15, 23, 42, 0.16)";
  ctx.shadowBlur = 18;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 10;

  ctx.fillStyle = "#0f172a";
  ctx.font = '800 84px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(`${val}%`, 12, 0);

  ctx.shadowBlur = 8;
  ctx.fillStyle = "#2563eb";
  ctx.font = '700 28px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText("▲ BOOST", 8, 56);

  ctx.restore();
}

function draw3DCoin(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  spinAngle: number,
  tiltAngle: number,
  alpha: number
) {
  g.save();
  g.globalAlpha = alpha;
  g.translate(x, y);
  g.rotate(tiltAngle);

  const cosA = Math.cos(spinAngle);
  const faceW = Math.max(0.14, Math.abs(cosA)) * r;
  const thickness = (1 - Math.abs(cosA)) * r * 0.34 + 5;
  const sideDir = cosA >= 0 ? -1 : 1;

  g.shadowColor = "rgba(15, 23, 42, 0.18)";
  g.shadowBlur = 16;
  g.shadowOffsetX = 4;
  g.shadowOffsetY = 10;

  const edgeGrad = g.createLinearGradient(0, -r, 0, r);
  edgeGrad.addColorStop(0, "#fde68a");
  edgeGrad.addColorStop(0.5, "#d97706");
  edgeGrad.addColorStop(1, "#b45309");
  g.fillStyle = edgeGrad;
  g.beginPath();
  g.ellipse(sideDir * thickness, 0, faceW, r, 0, 0, Math.PI * 2);
  g.fill();

  g.shadowColor = "transparent";

  const faceGrad = g.createRadialGradient(-faceW * 0.3, -r * 0.32, r * 0.08, 0, 0, r);
  faceGrad.addColorStop(0, "#fef9c3");
  faceGrad.addColorStop(0.45, "#fbbf24");
  faceGrad.addColorStop(1, "#d97706");
  g.fillStyle = faceGrad;
  g.beginPath();
  g.ellipse(0, 0, faceW, r, 0, 0, Math.PI * 2);
  g.fill();

  g.fillStyle = "rgba(255, 255, 255, 0.25)";
  g.beginPath();
  g.ellipse(0, 0, faceW * 0.72, r * 0.72, 0, 0, Math.PI * 2);
  g.fill();

  g.fillStyle = "rgba(255, 255, 255, 0.72)";
  g.beginPath();
  g.ellipse(-faceW * 0.28, -r * 0.34, faceW * 0.26, r * 0.14, -0.5, 0, Math.PI * 2);
  g.fill();

  g.restore();
}

function draw3DMintGem(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  s: number,
  rot: number,
  alpha: number
) {
  g.save();
  g.globalAlpha = alpha;
  g.translate(x, y);
  g.rotate(rot);

  g.shadowColor = "rgba(15, 23, 42, 0.18)";
  g.shadowBlur = 16;
  g.shadowOffsetX = 4;
  g.shadowOffsetY = 10;

  g.fillStyle = "#6ee7b7";
  g.beginPath();
  g.moveTo(0, -s * 1.25);
  g.lineTo(-s * 0.85, 0);
  g.lineTo(0, -s * 0.12);
  g.closePath();
  g.fill();
  g.shadowColor = "transparent";

  g.fillStyle = "#34d399";
  g.beginPath();
  g.moveTo(0, -s * 1.25);
  g.lineTo(s * 0.85, 0);
  g.lineTo(0, -s * 0.12);
  g.closePath();
  g.fill();

  g.fillStyle = "#10b981";
  g.beginPath();
  g.moveTo(-s * 0.85, 0);
  g.lineTo(0, s * 1.25);
  g.lineTo(0, -s * 0.12);
  g.closePath();
  g.fill();

  g.fillStyle = "#059669";
  g.beginPath();
  g.moveTo(s * 0.85, 0);
  g.lineTo(0, s * 1.25);
  g.lineTo(0, -s * 0.12);
  g.closePath();
  g.fill();

  g.fillStyle = "rgba(255, 255, 255, 0.82)";
  g.beginPath();
  g.ellipse(-s * 0.24, -s * 0.45, s * 0.18, s * 0.08, -0.7, 0, Math.PI * 2);
  g.fill();

  g.restore();
}

function drawTreasures(ctx: CanvasRenderingContext2D, data: SceneData, t: number, kin: Kinematics) {
  if (t < 3.5 || t > 6.8) return;

  const rocketScreenY = kin.rocketWorldY - kin.cameraY;

  for (let i = 0; i < data.TREASURES.length; i++) {
    const p = data.TREASURES[i];
    const age = t - p.spawn;
    if (age <= 0 || age >= p.life) continue;

    const u = age / p.life;
    const x = kin.rocketX + p.xOff + p.vx * age;
    const y = rocketScreenY + p.yOff + p.vy * age + 0.5 * p.gravity * age * age;

    const pop = age < 0.18 ? easeOutBack(age / 0.18) : 1;
    const fade = u > 0.72 ? 1 - smoothstep((u - 0.72) / 0.28) : 1;
    const alpha = clamp(fade, 0, 1);

    if (p.kind === "coin") {
      draw3DCoin(ctx, x, y, p.size * pop, p.rot0 + p.spinSpeed * age, p.side * 0.22 * age, alpha);
    } else {
      draw3DMintGem(ctx, x, y, p.size * pop, p.rot0 + p.spinSpeed * 0.5 * age, alpha);
    }
  }
}

export function renderModern3dShowcase(
  targetCtx: CanvasRenderingContext2D,
  w: number,
  h: number,
  elapsedSec: number
) {
  const data = getSceneData();
  const safeT = Number.isFinite(elapsedSec) ? elapsedSec : 0;
  const wrappedT = ((safeT % END) + END) % END;
  const kin = getKinematics(wrappedT);

  targetCtx.save();
  targetCtx.clearRect(0, 0, w, h);
  const scale = Math.max(w / W, h / H);
  const dx = (w - W * scale) * 0.5;
  const dy = (h - H * scale) * 0.5;
  targetCtx.translate(dx, dy);
  targetCtx.scale(scale, scale);

  drawSkyAndParallaxShapes(targetCtx, data, wrappedT, kin);
  drawLaunchpadCloud(targetCtx, wrappedT, kin);
  drawSmokeAndPuffs(targetCtx, data, wrappedT, kin);
  drawTreasures(targetCtx, data, wrappedT, kin);
  draw3DRocket(targetCtx, wrappedT, kin);
  drawFloatingMetric(targetCtx, wrappedT, kin);

  const mist = targetCtx.createLinearGradient(0, H - 260, 0, H);
  mist.addColorStop(0, "rgba(238, 244, 255, 0)");
  mist.addColorStop(1, "rgba(238, 244, 255, 0.55)");
  targetCtx.fillStyle = mist;
  targetCtx.fillRect(0, H - 260, W, 260);

  targetCtx.restore();
}

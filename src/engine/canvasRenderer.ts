import { SceneItem, SubtitleStyle, VisualStyle } from "../types/motion";

export interface RenderContextData {
  scene: SceneItem;
  sceneIndex: number;
  totalScenes: number;
  progress: number; // 0..1 within scene
  globalTime: number; // seconds
  style: VisualStyle;
  accentColor: string;
  brandName: string;
  subtitleStyle: SubtitleStyle;
  loadedImages: Map<string, HTMLImageElement>;
  photoUrls: string[];
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function easeOutCubic(t: number): number {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 3);
}

function easeOutBack(t: number): number {
  const x = clamp01(t);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

function wrapText(ctx: CanvasRenderingContext2D, text: string | undefined | null, maxWidth: number): string[] {
  const safeText = typeof text === "string" ? text : "";
  const words = safeText.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let line = words[0];
  for (let i = 1; i < words.length; i++) {
    const test = line + " " + words[i];
    if (ctx.measureText(test).width <= maxWidth) {
      line = test;
    } else {
      lines.push(line);
      line = words[i];
    }
  }
  lines.push(line);
  return lines;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawBackground(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  style: VisualStyle,
  accent: string,
  t: number
) {
  ctx.fillStyle = style.bgColor;
  ctx.fillRect(0, 0, w, h);

  if (style.pattern === "blueprint_grid") {
    ctx.strokeStyle = "rgba(158, 194, 234, 0.13)";
    ctx.lineWidth = 1;
    const step = Math.round(w * 0.06);
    for (let x = 0; x < w; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y < h; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    // Corner blueprint ticks
    ctx.strokeStyle = "rgba(56, 189, 248, 0.35)";
    ctx.lineWidth = 2;
    const m = w * 0.05;
    ctx.strokeRect(m, m, w - m * 2, h - m * 2);
  } else if (style.pattern === "dot_grid") {
    ctx.fillStyle = "rgba(100, 116, 139, 0.16)";
    const gap = Math.round(w * 0.045);
    for (let x = gap; x < w; x += gap) {
      for (let y = gap; y < h; y += gap) {
        ctx.beginPath();
        ctx.arc(x, y, 1.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (style.pattern === "retro_horizon") {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, "#1A0E2E");
    grad.addColorStop(0.58, "#3B174E");
    grad.addColorStop(1, "#200D32");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Sun glow
    const sunY = h * 0.56;
    const sunR = Math.min(w, h) * 0.22;
    const sunGrad = ctx.createLinearGradient(0, sunY - sunR, 0, sunY + sunR);
    sunGrad.addColorStop(0, "#FFD166");
    sunGrad.addColorStop(0.55, accent);
    sunGrad.addColorStop(1, "#F43F5E");
    ctx.save();
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = sunGrad;
    ctx.beginPath();
    ctx.arc(w / 2, sunY, sunR, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Perspective floor grid
    ctx.strokeStyle = "rgba(255, 122, 47, 0.2)";
    ctx.lineWidth = 1.2;
    const horizon = h * 0.65;
    for (let i = -6; i <= 6; i++) {
      ctx.beginPath();
      ctx.moveTo(w / 2 + i * (w * 0.04), horizon);
      ctx.lineTo(w / 2 + i * (w * 0.28), h);
      ctx.stroke();
    }
    for (let r = 0; r < 8; r++) {
      const p = ((r / 8 + (t * 0.15) % 0.125) % 1);
      const y = horizon + Math.pow(p, 1.8) * (h - horizon);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
  } else if (style.pattern === "hud_scan") {
    ctx.strokeStyle = "rgba(34, 211, 238, 0.08)";
    ctx.lineWidth = 1;
    const gap = Math.round(w * 0.08);
    for (let x = 0; x < w; x += gap) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    // Subtle scan beam
    const scanY = ((t * 90) % (h + 200)) - 100;
    const beam = ctx.createLinearGradient(0, scanY - 60, 0, scanY + 60);
    beam.addColorStop(0, "rgba(34, 211, 238, 0)");
    beam.addColorStop(0.5, "rgba(34, 211, 238, 0.09)");
    beam.addColorStop(1, "rgba(34, 211, 238, 0)");
    ctx.fillStyle = beam;
    ctx.fillRect(0, scanY - 60, w, 120);
  } else if (style.pattern === "paper_grain") {
    // Soft warm corner gradient wash
    const rad = ctx.createRadialGradient(w * 0.85, h * 0.12, 10, w * 0.85, h * 0.12, w * 0.7);
    rad.addColorStop(0, `${accent}1A`);
    rad.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = rad;
    ctx.fillRect(0, 0, w, h);

    // Subtle organic doodle curves in background
    ctx.save();
    ctx.strokeStyle = `${accent}24`;
    ctx.lineWidth = Math.max(2, w * 0.004);
    ctx.beginPath();
    ctx.arc(w * 0.9, h * 0.14, w * 0.16, 0.2, Math.PI * 1.4);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(w * 0.08, h * 0.86, w * 0.14, -1.1, Math.PI * 0.6);
    ctx.stroke();
    ctx.restore();
  } else if (style.pattern === "clean_minimal") {
    // Single continuous decorative line wave
    ctx.save();
    ctx.strokeStyle = `${accent}30`;
    ctx.lineWidth = Math.max(2, w * 0.003);
    ctx.beginPath();
    for (let x = 0; x <= w; x += 12) {
      const y = h * 0.14 + Math.sin(x * 0.012 + t * 1.2) * (h * 0.015);
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.restore();
  }
}

function drawStyledCard(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  style: VisualStyle,
  accent: string
) {
  ctx.save();
  if (style.strokeStyle === "cutout_shadow") {
    ctx.shadowColor = "rgba(35, 27, 22, 0.16)";
    ctx.shadowBlur = 22;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 10;
    ctx.fillStyle = style.surfaceColor;
    drawRoundedRect(ctx, x, y, w, h, r);
    ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.strokeStyle = `${accent}55`;
    ctx.lineWidth = 2.5;
    ctx.stroke();
  } else if (style.strokeStyle === "neon_glow") {
    ctx.shadowColor = `${accent}55`;
    ctx.shadowBlur = 18;
    ctx.fillStyle = style.surfaceColor;
    drawRoundedRect(ctx, x, y, w, h, r);
    ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.stroke();
  } else if (style.strokeStyle === "technical_line") {
    ctx.fillStyle = style.surfaceColor;
    drawRoundedRect(ctx, x, y, w, h, 8);
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.8;
    ctx.stroke();
  } else if (style.strokeStyle === "hand_drawn") {
    ctx.fillStyle = style.surfaceColor;
    drawRoundedRect(ctx, x, y, w, h, r);
    ctx.fill();
    ctx.strokeStyle = style.inkColor;
    ctx.lineWidth = 2.4;
    ctx.stroke();
    // Offset accent shadow frame
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, x + 5, y + 5, w, h, r);
    ctx.stroke();
  } else {
    ctx.shadowColor = "rgba(15, 23, 42, 0.08)";
    ctx.shadowBlur = 20;
    ctx.shadowOffsetY = 6;
    ctx.fillStyle = style.surfaceColor;
    drawRoundedRect(ctx, x, y, w, h, r);
    ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.strokeStyle = style.isDark ? "rgba(255,255,255,0.14)" : "rgba(15,23,42,0.1)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  ctx.restore();
}

function drawTopHeader(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  data: RenderContextData
) {
  const padX = w * 0.07;
  const topY = h * 0.055;
  const fontSize = Math.max(16, Math.round(w * 0.028));

  ctx.save();
  ctx.font = `700 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillStyle = data.style.mutedColor;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  const brandLabel = typeof data.brandName === "string" ? data.brandName.trim() : "";
  if (brandLabel) {
    ctx.fillText(brandLabel, padX, topY);
  }

  // Scene progress bar segments at top
  const barW = w * 0.34;
  const barX = w - padX - barW;
  const segGap = Math.max(4, Math.round(w * 0.008));
  const barH = Math.max(5, Math.round(w * 0.008));
  const segW = (barW - segGap * (data.totalScenes - 1)) / Math.max(1, data.totalScenes);
  for (let i = 0; i < data.totalScenes; i++) {
    const sx = barX + i * (segW + segGap);
    ctx.fillStyle = data.style.isDark ? "rgba(255,255,255,0.18)" : "rgba(31,26,23,0.12)";
    drawRoundedRect(ctx, sx, topY - barH / 2, segW, barH, barH / 2);
    ctx.fill();
    if (i < data.sceneIndex) {
      ctx.fillStyle = data.accentColor;
      drawRoundedRect(ctx, sx, topY - barH / 2, segW, barH, barH / 2);
      ctx.fill();
    } else if (i === data.sceneIndex) {
      ctx.fillStyle = data.accentColor;
      drawRoundedRect(ctx, sx, topY - barH / 2, Math.max(4, segW * data.progress), barH, barH / 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawSubtitles(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  data: RenderContextData
) {
  const narasi = typeof data.scene?.narasi === "string" ? data.scene.narasi.trim() : "";
  if (data.subtitleStyle === "off" || !narasi) return;

  const words = narasi.split(/\s+/).filter(Boolean);
  const chunkSize = w < h ? 5 : 8;
  const chunks: string[] = [];
  for (let i = 0; i < words.length; i += chunkSize) {
    chunks.push(words.slice(i, i + chunkSize).join(" "));
  }
  if (chunks.length === 0) return;

  const safeProgress = clamp01(Number.isFinite(data.progress) ? data.progress : 0);
  const activeIdx = Math.max(0, Math.min(chunks.length - 1, Math.floor(safeProgress * chunks.length)));
  const activeText = chunks[activeIdx] || "";

  const maxW = w * 0.82;
  const fontSize =
    data.subtitleStyle === "handwritten"
      ? Math.max(22, Math.round(w * 0.046))
      : Math.max(18, Math.round(w * 0.035));

  ctx.save();
  ctx.font =
    data.subtitleStyle === "handwritten"
      ? `400 ${fontSize}px "Patrick Hand", cursive`
      : `700 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  const lines = wrapText(ctx, activeText, maxW - 36);
  const lineH = fontSize * 1.28;
  const boxH = lines.length * lineH + 24;
  const centerY = h * 0.875;

  if (data.subtitleStyle === "boxed") {
    const widest = Math.max(...lines.map((l) => ctx.measureText(l).width), 120);
    const boxW = Math.min(maxW, widest + 42);
    ctx.fillStyle = data.style.isDark ? "rgba(255,255,255,0.95)" : "rgba(24,20,18,0.9)";
    drawRoundedRect(ctx, (w - boxW) / 2, centerY - boxH / 2, boxW, boxH, 14);
    ctx.fill();
    ctx.fillStyle = data.style.isDark ? "#111827" : "#FFFFFF";
  } else if (data.subtitleStyle === "handwritten") {
    const widest = Math.max(...lines.map((l) => ctx.measureText(l).width), 120);
    const boxW = Math.min(maxW, widest + 40);
    ctx.fillStyle = data.style.isDark ? "rgba(15,23,42,0.82)" : "rgba(255,255,255,0.9)";
    drawRoundedRect(ctx, (w - boxW) / 2, centerY - boxH / 2, boxW, boxH, 16);
    ctx.fill();
    ctx.strokeStyle = data.accentColor;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = data.style.inkColor;
  } else {
    ctx.fillStyle = data.style.inkColor;
  }

  lines.forEach((line, idx) => {
    const ly = centerY - ((lines.length - 1) * lineH) / 2 + idx * lineH;
    ctx.fillText(line, w / 2, ly);
  });
  ctx.restore();
}

export function renderMotionFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  data: RenderContextData
) {
  const scene = {
    ...data.scene,
    headline: typeof data.scene?.headline === "string" ? data.scene.headline : "",
    narasi: typeof data.scene?.narasi === "string" ? data.scene.narasi : "",
    visualCue: typeof data.scene?.visualCue === "string" ? data.scene.visualCue : "",
    bullets: Array.isArray(data.scene?.bullets) ? data.scene.bullets : [],
  };
  const progress = clamp01(Number.isFinite(data.progress) ? data.progress : 0);
  const globalTime = Number.isFinite(data.globalTime) ? Math.max(0, data.globalTime) : 0;
  const { style, accentColor } = data;
  const safeData: RenderContextData = { ...data, scene, progress, globalTime };
  drawBackground(ctx, w, h, style, accentColor, globalTime);
  drawTopHeader(ctx, w, h, safeData);

  const isWide = w > h;
  const padX = w * 0.08;
  const contentW = w - padX * 2;
  const contentTop = h * 0.14;
  const contentBottom = data.subtitleStyle === "off" ? h * 0.88 : h * 0.77;
  const contentH = contentBottom - contentTop;
  const centerX = w / 2;
  const centerY = contentTop + contentH * 0.5;

  const entry = easeOutCubic(progress / 0.25);
  const pop = easeOutBack(progress / 0.3);

  ctx.save();

  // Optional Scribble / Geometric motif icon
  const preset = scene.motionPreset || "kinetic_type";

  if (preset === "stat_counter") {
    // Giant animated number or stat value
    const rawStat = scene.statValue || "100%";
    const numMatch = rawStat.match(/(\d+(?:\.\d+)?)/);
    let displayStat = rawStat;
    if (numMatch) {
      const target = parseFloat(numMatch[1]);
      const animVal = Math.round(target * easeOutCubic(Math.min(1, progress / 0.45)));
      displayStat = rawStat.replace(numMatch[1], String(animVal));
    }

    const cardW = Math.min(contentW, isWide ? w * 0.65 : contentW);
    const cardH = Math.min(contentH * 0.78, h * 0.5);
    const cardX = centerX - cardW / 2;
    const cardY = centerY - cardH / 2;

    ctx.globalAlpha = entry;
    ctx.translate(0, (1 - entry) * 28);
    drawStyledCard(ctx, cardX, cardY, cardW, cardH, 26, style, accentColor);

    // Burst rays around stat
    const rayProgress = easeOutCubic((progress - 0.1) / 0.35);
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = Math.max(3, w * 0.005);
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2 + globalTime * 0.2;
      const r1 = Math.min(cardW, cardH) * 0.34;
      const r2 = r1 + Math.min(cardW, cardH) * 0.08 * rayProgress;
      ctx.beginPath();
      ctx.moveTo(centerX + Math.cos(ang) * r1, centerY - cardH * 0.08 + Math.sin(ang) * r1);
      ctx.lineTo(centerX + Math.cos(ang) * r2, centerY - cardH * 0.08 + Math.sin(ang) * r2);
      ctx.stroke();
    }

    // Headline above
    const headFont = Math.max(20, Math.round(w * 0.042));
    ctx.font = `700 ${headFont}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillStyle = style.mutedColor;
    ctx.textAlign = "center";
    ctx.fillText(scene.headline, centerX, cardY + cardH * 0.2);

    const displayFont =
      style.strokeStyle === "hand_drawn" || style.strokeStyle === "cutout_shadow"
        ? `"Baloo 2", "Plus Jakarta Sans", sans-serif`
        : `"Plus Jakarta Sans", sans-serif`;

    // Big Stat
    const statFont = Math.max(54, Math.round(Math.min(w, h) * 0.145));
    ctx.font = `800 ${statFont}px ${displayFont}`;
    ctx.fillStyle = accentColor;
    ctx.fillText(displayStat, centerX, centerY + cardH * 0.04);

    // Stat label
    const labelFont = Math.max(18, Math.round(w * 0.036));
    ctx.font = `600 ${labelFont}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillStyle = style.inkColor;
    ctx.fillText(scene.statLabel || scene.visualCue, centerX, cardY + cardH * 0.8);
  } else if (preset === "photo_showcase") {
    const photoUrl =
      scene.photoIndex >= 0 && scene.photoIndex < data.photoUrls.length
        ? data.photoUrls[scene.photoIndex]
        : data.photoUrls[0];
    const img = photoUrl ? data.loadedImages.get(photoUrl) : undefined;

    const headFont = Math.max(24, Math.round(w * 0.054));
    const displayFont =
      style.strokeStyle === "hand_drawn" || style.strokeStyle === "cutout_shadow"
        ? `"Baloo 2", "Plus Jakarta Sans", sans-serif`
        : `"Plus Jakarta Sans", sans-serif`;
    ctx.font = `800 ${headFont}px ${displayFont}`;
    ctx.fillStyle = style.inkColor;
    ctx.textAlign = "center";

    const headLines = wrapText(ctx, scene.headline, contentW);
    const headY = contentTop + headFont * 0.8;
    ctx.globalAlpha = entry;
    headLines.forEach((line, idx) => {
      ctx.fillText(line, centerX, headY + idx * headFont * 1.15);
    });

    // Animated polaroid/cutout frame
    const frameTop = headY + headLines.length * headFont * 1.15 + h * 0.035;
    const availH = contentBottom - frameTop - h * 0.03;
    const frameW = Math.min(contentW * 0.88, availH * (isWide ? 1.35 : 0.95));
    const frameH = Math.min(availH, frameW * (isWide ? 0.72 : 1.05));
    const frameX = centerX - frameW / 2;
    const frameY = frameTop + (availH - frameH) / 2;

    const tilt = style.strokeStyle === "hand_drawn" || style.strokeStyle === "cutout_shadow" ? -0.025 * Math.sin(progress * Math.PI) : 0;
    ctx.translate(centerX, frameY + frameH / 2);
    ctx.rotate(tilt);
    ctx.scale(0.92 + 0.08 * pop, 0.92 + 0.08 * pop);
    ctx.translate(-centerX, -(frameY + frameH / 2));

    drawStyledCard(ctx, frameX, frameY, frameW, frameH, Math.round(w * 0.03), style, accentColor);

    const imgPad = Math.max(12, Math.round(w * 0.018));
    const ix = frameX + imgPad;
    const iy = frameY + imgPad;
    const iw = frameW - imgPad * 2;
    const ih = frameH - imgPad * 2;

    ctx.save();
    drawRoundedRect(ctx, ix, iy, iw, ih, 14);
    ctx.clip();
    if (img && img.complete && img.naturalWidth > 0) {
      // Smooth Ken Burns zoom
      const zoom = 1 + progress * 0.09;
      const imgRatio = img.naturalWidth / img.naturalHeight;
      const boxRatio = iw / ih;
      let dw = iw * zoom;
      let dh = ih * zoom;
      if (imgRatio > boxRatio) {
        dh = ih * zoom;
        dw = dh * imgRatio;
      } else {
        dw = iw * zoom;
        dh = dw / imgRatio;
      }
      ctx.drawImage(img, ix + (iw - dw) / 2, iy + (ih - dh) / 2, dw, dh);
    } else {
      ctx.fillStyle = `${accentColor}20`;
      ctx.fillRect(ix, iy, iw, ih);
      ctx.fillStyle = accentColor;
      ctx.font = `700 ${Math.round(w * 0.036)}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = "center";
      ctx.fillText(scene.visualCue || "Foto Produk", centerX, iy + ih / 2);
    }
    ctx.restore();
  } else if (preset === "checklist" || preset === "flowchart") {
    const headFont = Math.max(24, Math.round(w * 0.056));
    const displayFont =
      style.strokeStyle === "hand_drawn" || style.strokeStyle === "cutout_shadow"
        ? `"Baloo 2", "Plus Jakarta Sans", sans-serif`
        : `"Plus Jakarta Sans", sans-serif`;
    ctx.font = `800 ${headFont}px ${displayFont}`;
    ctx.fillStyle = style.inkColor;
    ctx.textAlign = "center";
    const headLines = wrapText(ctx, scene.headline, contentW);
    const headY = contentTop + headFont * 0.7;
    ctx.globalAlpha = entry;
    headLines.forEach((line, idx) => {
      ctx.fillText(line, centerX, headY + idx * headFont * 1.15);
    });

    const items =
      scene.bullets && scene.bullets.length > 0
        ? scene.bullets.slice(0, 4)
        : [scene.visualCue || "Langkah Pertama", "Proses Cepat", "Hasil Maksimal"];

    const listTop = headY + headLines.length * headFont * 1.15 + h * 0.045;
    const availH = contentBottom - listTop - h * 0.02;
    const rowGap = Math.max(14, availH * 0.07);
    const rowH = Math.min(h * 0.115, (availH - rowGap * (items.length - 1)) / items.length);
    const cardW = Math.min(contentW, isWide ? w * 0.68 : contentW);
    const cardX = centerX - cardW / 2;

    items.forEach((item, idx) => {
      const stagger = clamp01((progress - idx * 0.14) / 0.24);
      const e = easeOutCubic(stagger);
      const ry = listTop + idx * (rowH + rowGap) + (1 - e) * 24;

      ctx.save();
      ctx.globalAlpha = e;
      drawStyledCard(ctx, cardX, ry, cardW, rowH, 16, style, accentColor);

      // Step badge or checkmark circle
      const badgeR = Math.min(20, rowH * 0.28);
      const bx = cardX + badgeR + 18;
      const by = ry + rowH / 2;
      ctx.fillStyle = accentColor;
      ctx.beginPath();
      ctx.arc(bx, by, badgeR, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#FFFFFF";
      ctx.font = `800 ${Math.round(badgeR * 0.95)}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(preset === "checklist" ? "✓" : String(idx + 1), bx, by + 1);

      // Item text
      const itemFont = Math.max(16, Math.round(w * 0.036));
      ctx.font = `700 ${itemFont}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillStyle = style.inkColor;
      ctx.textAlign = "left";
      ctx.fillText(item, bx + badgeR + 16, by);

      // Connector arrow for flowchart
      if (preset === "flowchart" && idx < items.length - 1) {
        ctx.strokeStyle = accentColor;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(centerX, ry + rowH + 2);
        ctx.lineTo(centerX, ry + rowH + rowGap - 2);
        ctx.stroke();
      }
      ctx.restore();
    });
  } else if (preset === "split_compare") {
    const headFont = Math.max(24, Math.round(w * 0.054));
    const displayFont =
      style.strokeStyle === "hand_drawn" || style.strokeStyle === "cutout_shadow"
        ? `"Baloo 2", "Plus Jakarta Sans", sans-serif`
        : `"Plus Jakarta Sans", sans-serif`;
    ctx.font = `800 ${headFont}px ${displayFont}`;
    ctx.fillStyle = style.inkColor;
    ctx.textAlign = "center";
    ctx.globalAlpha = entry;
    ctx.fillText(scene.headline, centerX, contentTop + headFont * 0.7);

    const boxTop = contentTop + headFont * 1.9;
    const boxH = (contentBottom - boxTop - 24) * 0.44;
    const boxW = Math.min(contentW, isWide ? w * 0.68 : contentW);
    const boxX = centerX - boxW / 2;

    const leftText = scene.bullets[0] || "Cara lama yang ribet";
    const rightText = scene.bullets[1] || scene.visualCue || "Cara baru lebih instan";

    // Card 1 (muted)
    drawStyledCard(ctx, boxX, boxTop, boxW, boxH, 18, style, style.mutedColor);
    ctx.fillStyle = style.mutedColor;
    ctx.font = `700 ${Math.round(w * 0.03)}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = "left";
    ctx.fillText("SEBELUMNYA", boxX + 24, boxTop + boxH * 0.32);
    ctx.fillStyle = style.inkColor;
    ctx.font = `700 ${Math.round(w * 0.038)}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText(leftText, boxX + 24, boxTop + boxH * 0.66);

    // Card 2 (accented, enters slightly later)
    const e2 = easeOutBack((progress - 0.18) / 0.28);
    ctx.save();
    ctx.globalAlpha = clamp01(e2);
    const box2Y = boxTop + boxH + 18 + (1 - clamp01(e2)) * 20;
    drawStyledCard(ctx, boxX, box2Y, boxW, boxH, 18, style, accentColor);
    ctx.fillStyle = accentColor;
    ctx.font = `800 ${Math.round(w * 0.03)}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText("SOLUSINYA", boxX + 24, box2Y + boxH * 0.32);
    ctx.fillStyle = style.inkColor;
    ctx.font = `800 ${Math.round(w * 0.04)}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText(rightText, boxX + 24, box2Y + boxH * 0.66);
    ctx.restore();
  } else {
    // kinetic_type or quote_callout
    const isQuote = preset === "quote_callout";
    const cardW = Math.min(contentW, isWide ? w * 0.72 : contentW);
    const cardH = Math.min(contentH * 0.74, h * 0.48);
    const cardX = centerX - cardW / 2;
    const cardY = centerY - cardH / 2;

    if (isQuote) {
      ctx.globalAlpha = entry;
      drawStyledCard(ctx, cardX, cardY, cardW, cardH, 26, style, accentColor);
    }

    const headFont = Math.max(30, Math.round(Math.min(w, h) * 0.072));
    const displayFont =
      style.strokeStyle === "hand_drawn" || style.strokeStyle === "cutout_shadow"
        ? `"Baloo 2", "Plus Jakarta Sans", sans-serif`
        : `"Plus Jakarta Sans", sans-serif`;
    ctx.font = isQuote
      ? `400 ${Math.round(headFont * 1.08)}px "Patrick Hand", cursive`
      : `800 ${headFont}px ${displayFont}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    const lines = wrapText(ctx, scene.headline, cardW - 48);
    const lineH = headFont * 1.24;
    const totalTextH = lines.length * lineH;
    const startY = centerY - totalTextH / 2 + lineH / 2 - (scene.visualCue ? 18 : 0);

    // Animated highlight sweep behind last line
    const sweep = easeOutCubic((progress - 0.15) / 0.35);
    if (lines.length > 0 && sweep > 0) {
      const lastLine = lines[lines.length - 1];
      const lw = ctx.measureText(lastLine).width + 24;
      const ly = startY + (lines.length - 1) * lineH;
      ctx.save();
      ctx.fillStyle = `${accentColor}30`;
      drawRoundedRect(ctx, centerX - lw / 2, ly - headFont * 0.45, lw * sweep, headFont * 0.9, 10);
      ctx.fill();
      ctx.restore();
    }

    ctx.fillStyle = style.inkColor;
    lines.forEach((line, idx) => {
      const lineAnim = easeOutCubic((progress - idx * 0.08) / 0.25);
      ctx.save();
      ctx.globalAlpha = lineAnim;
      ctx.fillText(line, centerX, startY + idx * lineH + (1 - lineAnim) * 18);
      ctx.restore();
    });

    // Subtle visual cue / decorative kinetic underline below headline
    if (scene.visualCue) {
      const cueY = startY + totalTextH + 14;
      ctx.save();
      ctx.globalAlpha = easeOutCubic((progress - 0.25) / 0.25);
      ctx.strokeStyle = accentColor;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(centerX - 36, cueY - 22);
      ctx.lineTo(centerX + 36, cueY - 22);
      ctx.stroke();

      ctx.font = `600 ${Math.max(14, Math.round(w * 0.028))}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillStyle = style.mutedColor;
      ctx.fillText(scene.visualCue, centerX, cueY + 6);
      ctx.restore();
    }
  }

  ctx.restore();
  drawSubtitles(ctx, w, h, safeData);
}

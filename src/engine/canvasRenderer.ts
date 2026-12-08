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
  } else if (style.pattern === "brutalist_grid") {
    ctx.save();
    ctx.strokeStyle = "rgba(17, 17, 17, 0.1)";
    ctx.lineWidth = 1.5;
    const step = Math.round(w * 0.1);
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
    // Bold geometric poster blocks in opposite corners
    const bSize = Math.round(w * 0.14);
    ctx.fillStyle = style.secondaryColor;
    ctx.fillRect(w - bSize * 0.9, h * 0.08, bSize * 0.65, bSize * 0.65);
    ctx.strokeStyle = style.inkColor;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(w - bSize * 0.9, h * 0.08, bSize * 0.65, bSize * 0.65);

    ctx.fillStyle = `${accent}26`;
    ctx.fillRect(w * 0.05, h * 0.78, bSize * 0.9, bSize * 0.45);
    ctx.restore();
  } else if (style.pattern === "glass_aurora") {
    ctx.save();
    const ox1 = w * (0.25 + Math.sin(t * 0.4) * 0.08);
    const oy1 = h * (0.22 + Math.cos(t * 0.35) * 0.06);
    const g1 = ctx.createRadialGradient(ox1, oy1, 10, ox1, oy1, w * 0.62);
    g1.addColorStop(0, `${accent}55`);
    g1.addColorStop(1, "rgba(9, 11, 22, 0)");
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, w, h);

    const ox2 = w * (0.78 + Math.cos(t * 0.3) * 0.08);
    const oy2 = h * (0.74 + Math.sin(t * 0.45) * 0.06);
    const g2 = ctx.createRadialGradient(ox2, oy2, 10, ox2, oy2, w * 0.58);
    g2.addColorStop(0, `${style.secondaryColor}4D`);
    g2.addColorStop(1, "rgba(9, 11, 22, 0)");
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, w, h);

    // Subtle frosted lattice
    ctx.strokeStyle = "rgba(255,255,255,0.045)";
    ctx.lineWidth = 1;
    const gap = Math.round(w * 0.09);
    for (let x = gap; x < w; x += gap) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    ctx.restore();
  } else if (style.pattern === "chalkboard_dust") {
    ctx.save();
    const spot = ctx.createRadialGradient(w * 0.5, h * 0.45, 20, w * 0.5, h * 0.45, w * 0.8);
    spot.addColorStop(0, "rgba(255,255,255,0.06)");
    spot.addColorStop(1, "rgba(0,0,0,0.22)");
    ctx.fillStyle = spot;
    ctx.fillRect(0, 0, w, h);

    // Subtle inner chalk border (keep clear of top header on 16:9)
    const pad = Math.min(w, h) * 0.024;
    ctx.strokeStyle = "rgba(246, 245, 236, 0.24)";
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 6]);
    ctx.strokeRect(pad, pad, w - pad * 2, h - pad * 2);
    ctx.setLineDash([]);

    // Chalk dust flecks
    ctx.fillStyle = "rgba(255,255,255,0.12)";
    for (let i = 0; i < 18; i++) {
      const fx = ((i * 73 + 19) % 92 + 4) * (w / 100);
      const fy = ((i * 137 + 41) % 88 + 6) * (h / 100);
      ctx.beginPath();
      ctx.arc(fx, fy, (i % 3) + 1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  } else if (style.pattern === "comic_halftone") {
    ctx.save();
    const dotGap = Math.max(12, Math.round(w * 0.032));
    for (let x = dotGap * 0.5; x < w; x += dotGap) {
      for (let y = dotGap * 0.5; y < h; y += dotGap) {
        const distTopRight = Math.hypot(w - x, y) / Math.hypot(w, h);
        const distBotLeft = Math.hypot(x, h - y) / Math.hypot(w, h);
        const edgeFactor = Math.max(0, 1 - Math.min(distTopRight, distBotLeft) * 2.1);
        if (edgeFactor > 0.12) {
          ctx.fillStyle = distTopRight < distBotLeft ? `${accent}35` : `${style.secondaryColor}2E`;
          ctx.beginPath();
          ctx.arc(x, y, edgeFactor * (w * 0.0085), 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    // Crisp black comic frame border
    const pad = Math.min(w, h) * 0.022;
    ctx.strokeStyle = style.inkColor;
    ctx.lineWidth = Math.max(3, Math.min(w, h) * 0.005);
    ctx.strokeRect(pad, pad, w - pad * 2, h - pad * 2);
    ctx.restore();
  } else if (style.pattern === "editorial_lines") {
    ctx.save();
    const pad = w * 0.06;
    // Double top masthead rule
    ctx.strokeStyle = style.inkColor;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(pad, h * 0.088);
    ctx.lineTo(w - pad, h * 0.088);
    ctx.stroke();

    ctx.strokeStyle = `${accent}99`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(pad, h * 0.095);
    ctx.lineTo(w - pad, h * 0.095);
    ctx.stroke();

    // Subtle vertical print column rules
    ctx.strokeStyle = "rgba(28, 25, 23, 0.08)";
    ctx.beginPath();
    ctx.moveTo(w / 2, h * 0.11);
    ctx.lineTo(w / 2, h * 0.92);
    ctx.stroke();

    // Bottom rule
    ctx.strokeStyle = "rgba(28, 25, 23, 0.35)";
    ctx.beginPath();
    ctx.moveTo(pad, h * 0.935);
    ctx.lineTo(w - pad, h * 0.935);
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
  } else if (style.strokeStyle === "brutalist_hard") {
    const off = Math.max(5, Math.round(w * 0.016));
    ctx.fillStyle = style.inkColor;
    drawRoundedRect(ctx, x + off, y + off, w, h, Math.min(r, 12));
    ctx.fill();

    ctx.fillStyle = style.surfaceColor;
    drawRoundedRect(ctx, x, y, w, h, Math.min(r, 12));
    ctx.fill();
    ctx.strokeStyle = style.inkColor;
    ctx.lineWidth = 3;
    ctx.stroke();
  } else if (style.strokeStyle === "glass_frost") {
    ctx.shadowColor = "rgba(0, 0, 0, 0.35)";
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 10;
    ctx.fillStyle = style.isDark ? "rgba(255, 255, 255, 0.08)" : "rgba(255, 255, 255, 0.72)";
    drawRoundedRect(ctx, x, y, w, h, r);
    ctx.fill();
    ctx.shadowColor = "transparent";

    ctx.strokeStyle = style.isDark ? "rgba(255, 255, 255, 0.24)" : "rgba(15, 23, 42, 0.14)";
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Top specular glass gleam
    ctx.strokeStyle = `${accent}70`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + r, y + 1.5);
    ctx.lineTo(x + w - r, y + 1.5);
    ctx.stroke();
  } else if (style.strokeStyle === "chalk_sketch") {
    ctx.fillStyle = style.surfaceColor;
    drawRoundedRect(ctx, x, y, w, h, r);
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.2;
    ctx.setLineDash([10, 6]);
    ctx.stroke();
    ctx.setLineDash([]);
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

function getContrastOnHex(hexColor: string): string {
  const clean = hexColor.replace("#", "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return "#FFFFFF";
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const luma = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luma > 0.62 ? "#060913" : "#FFFFFF";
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
  const scaledProgress = safeProgress * chunks.length;
  const activeIdx = Math.max(0, Math.min(chunks.length - 1, Math.floor(scaledProgress)));
  const chunkProgress = clamp01(scaledProgress - activeIdx);
  const activeText = chunks[activeIdx] || "";

  const maxW = w * 0.84;
  const centerY = h * 0.875;

  ctx.save();

  if (data.subtitleStyle === "karaoke_pop") {
    const fontSize = Math.max(19, Math.round(w * 0.041));
    ctx.font = `800 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
    ctx.textBaseline = "middle";
    const chunkWords = activeText.split(/\s+/).filter(Boolean);
    const activeWordIdx = Math.max(
      0,
      Math.min(chunkWords.length - 1, Math.floor(chunkProgress * chunkWords.length))
    );

    // Group words into wrapped lines preserving global index
    const linesOfWords: { word: string; idx: number; width: number }[][] = [];
    let currentLine: { word: string; idx: number; width: number }[] = [];
    let currentLineW = 0;
    const spaceW = ctx.measureText(" ").width + 4;

    chunkWords.forEach((word, idx) => {
      const ww = ctx.measureText(word).width;
      if (currentLine.length > 0 && currentLineW + spaceW + ww > maxW - 32) {
        linesOfWords.push(currentLine);
        currentLine = [{ word, idx, width: ww }];
        currentLineW = ww;
      } else {
        if (currentLine.length > 0) currentLineW += spaceW;
        currentLineW += ww;
        currentLine.push({ word, idx, width: ww });
      }
    });
    if (currentLine.length > 0) linesOfWords.push(currentLine);

    const lineH = fontSize * 1.45;
    const widest = Math.max(
      130,
      ...linesOfWords.map((ln) => ln.reduce((s, item, i) => s + item.width + (i > 0 ? spaceW : 0), 0))
    );
    const boxW = Math.min(maxW, widest + 38);
    const boxH = linesOfWords.length * lineH + 20;

    ctx.fillStyle = "rgba(8, 11, 20, 0.84)";
    drawRoundedRect(ctx, (w - boxW) / 2, centerY - boxH / 2, boxW, boxH, 16);
    ctx.fill();

    const activeContrastInk = getContrastOnHex(data.accentColor);

    linesOfWords.forEach((ln, lineIdx) => {
      const ly = centerY - ((linesOfWords.length - 1) * lineH) / 2 + lineIdx * lineH;
      const lnW = ln.reduce((s, item, i) => s + item.width + (i > 0 ? spaceW : 0), 0);
      let cursorX = w / 2 - lnW / 2;

      ln.forEach((item) => {
        const isCurrent = item.idx === activeWordIdx;
        if (isCurrent) {
          const padX = 7;
          const padY = fontSize * 0.56;
          ctx.fillStyle = data.accentColor;
          drawRoundedRect(
            ctx,
            cursorX - padX,
            ly - padY,
            item.width + padX * 2,
            padY * 2,
            9
          );
          ctx.fill();
          ctx.fillStyle = activeContrastInk;
        } else {
          ctx.fillStyle = item.idx < activeWordIdx ? "rgba(255,255,255,0.95)" : "rgba(226,232,240,0.72)";
        }
        ctx.textAlign = "left";
        ctx.fillText(item.word, cursorX, ly);
        cursorX += item.width + spaceW;
      });
    });
    ctx.restore();
    return;
  }

  const fontSize =
    data.subtitleStyle === "handwritten"
      ? Math.max(22, Math.round(w * 0.046))
      : data.subtitleStyle === "outline_bold" || data.subtitleStyle === "yellow_cinema"
        ? Math.max(20, Math.round(w * 0.042))
        : data.subtitleStyle === "typewriter"
          ? Math.max(16, Math.round(w * 0.032))
          : Math.max(18, Math.round(w * 0.035));

  let renderText = activeText;
  if (data.subtitleStyle === "typewriter") {
    const visibleChars = Math.max(
      Math.min(activeText.length, 6),
      Math.round(activeText.length * Math.min(1, 0.25 + chunkProgress / 0.72))
    );
    const showCursor = Math.floor(data.globalTime * 4) % 2 === 0;
    renderText = activeText.slice(0, visibleChars) + (visibleChars < activeText.length || showCursor ? " |" : "");
  }

  ctx.font =
    data.subtitleStyle === "handwritten"
      ? `400 ${fontSize}px "Patrick Hand", cursive`
      : data.subtitleStyle === "typewriter"
        ? `600 ${fontSize}px "JetBrains Mono", monospace`
        : data.subtitleStyle === "outline_bold"
          ? `800 ${fontSize}px "Baloo 2", "Plus Jakarta Sans", sans-serif`
          : `700 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  const lines = wrapText(ctx, renderText, maxW - 36);
  const lineH = fontSize * 1.28;
  const boxH = lines.length * lineH + 24;
  const widest = Math.max(...lines.map((l) => ctx.measureText(l).width), 120);

  if (data.subtitleStyle === "boxed") {
    const boxW = Math.min(maxW, widest + 42);
    ctx.fillStyle = data.style.isDark ? "rgba(255,255,255,0.95)" : "rgba(24,20,18,0.9)";
    drawRoundedRect(ctx, (w - boxW) / 2, centerY - boxH / 2, boxW, boxH, 14);
    ctx.fill();
    ctx.fillStyle = data.style.isDark ? "#111827" : "#FFFFFF";
  } else if (data.subtitleStyle === "handwritten") {
    const boxW = Math.min(maxW, widest + 40);
    ctx.fillStyle = data.style.isDark ? "rgba(15,23,42,0.82)" : "rgba(255,255,255,0.9)";
    drawRoundedRect(ctx, (w - boxW) / 2, centerY - boxH / 2, boxW, boxH, 16);
    ctx.fill();
    ctx.strokeStyle = data.accentColor;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = data.style.inkColor;
  } else if (data.subtitleStyle === "neon_pill") {
    const boxW = Math.min(maxW, widest + 46);
    ctx.shadowColor = `${data.accentColor}88`;
    ctx.shadowBlur = 18;
    ctx.fillStyle = "rgba(6, 9, 19, 0.9)";
    drawRoundedRect(ctx, (w - boxW) / 2, centerY - boxH / 2, boxW, boxH, boxH / 2);
    ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.strokeStyle = data.accentColor;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = "#F8FAFC";
  } else if (data.subtitleStyle === "glass_blur") {
    const boxW = Math.min(maxW, widest + 44);
    ctx.fillStyle = data.style.isDark ? "rgba(255, 255, 255, 0.14)" : "rgba(255, 255, 255, 0.78)";
    drawRoundedRect(ctx, (w - boxW) / 2, centerY - boxH / 2, boxW, boxH, 16);
    ctx.fill();
    ctx.strokeStyle = data.style.isDark ? "rgba(255, 255, 255, 0.34)" : "rgba(15, 23, 42, 0.16)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = data.style.inkColor;
  } else if (data.subtitleStyle === "typewriter") {
    const boxW = Math.min(maxW, widest + 44);
    const bx = (w - boxW) / 2;
    const by = centerY - boxH / 2;
    ctx.fillStyle = "rgba(10, 15, 30, 0.92)";
    drawRoundedRect(ctx, bx, by, boxW, boxH, 10);
    ctx.fill();
    ctx.fillStyle = data.accentColor;
    ctx.fillRect(bx, by + 6, 4, boxH - 12);
    ctx.fillStyle = "#E2E8F0";
  } else if (data.subtitleStyle === "yellow_cinema" || data.subtitleStyle === "outline_bold") {
    lines.forEach((line, idx) => {
      const ly = centerY - ((lines.length - 1) * lineH) / 2 + idx * lineH;
      ctx.lineJoin = "round";
      ctx.miterLimit = 2;
      ctx.strokeStyle = "#09090B";
      ctx.lineWidth = Math.max(4.5, fontSize * 0.22);
      ctx.strokeText(line, w / 2, ly);
      if (data.subtitleStyle === "outline_bold") {
        ctx.fillStyle = data.accentColor;
        ctx.fillText(line, w / 2 + 2, ly + 2);
      }
      ctx.fillStyle = data.subtitleStyle === "yellow_cinema" ? "#FACC15" : "#FFFFFF";
      ctx.fillText(line, w / 2, ly);
    });
    ctx.restore();
    return;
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

  const preset = scene.motionPreset || "kinetic_type";
  const isCuratedDemo = scene.id === "thumb" || scene.id.startsWith("demo-");
  const minDim = Math.min(w, h);

  const cleanStageCue = (raw: string): string => {
    const trimmed = raw.trim();
    if (!trimmed) return "";
    if (isCuratedDemo) return trimmed;

    // A viewer-facing sublabel is short (<= 5 words, <= 38 chars) without clause punctuation.
    const wordCount = trimmed.split(/\s+/).filter(Boolean).length;
    if (trimmed.length > 38 || wordCount > 5 || /[,;:()[\]{}]/.test(trimmed)) {
      return "";
    }

    // Filter out AI technical / stage / animation / camera / mockup directions across all styles.
    if (
      /\b(animasi|efek|transisi|zoom|geser|slide|fade|muncul|menampilkan|terlihat|tampak|berputar|melayang|berkedip|menyala|berdenyut|mengalir|bertumpuk|bergerak|menunjuk|memegang|mengetik|ilustrasi|gambar|foto|ikon|icon|simbol|emoji|logo|karakter|kartun|avatar|siluet|sketsa|coretan|stiker|bingkai|kolase|halftone|mockup|wireframe|layar|background|latar|kanvas|tengah|pojok|kiri|kanan|tombol|indikator|kursor|panah|garis|kotak|lingkaran|kartu|papan|panel|grafik|diagram|chart|tipografi|kinetik|counter|checklist|flowchart|callout|quote|ajakan|perbandingan|berwarna|warna|sorotan|cahaya|follow|subscribe|kipas|tab)\b/i.test(
        trimmed
      )
    ) {
      return "";
    }
    return trimmed;
  };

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
    const cardH = Math.min(contentH * 0.82, h * 0.56);
    const cardX = centerX - cardW / 2;
    const cardY = centerY - cardH / 2;

    ctx.globalAlpha = entry;
    ctx.translate(0, (1 - entry) * 28);
    drawStyledCard(ctx, cardX, cardY, cardW, cardH, 26, style, accentColor);

    // Subtle halo rays tightly circling behind the big number (away from headline & bottom label)
    const rayProgress = easeOutCubic((progress - 0.1) / 0.35);
    const statCenterY = cardY + cardH * 0.52;
    ctx.save();
    ctx.globalAlpha = entry * 0.45;
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = Math.max(2.5, minDim * 0.004);
    for (let i = 0; i < 8; i++) {
      // Skip directly vertical angles (top/bottom) so rays never cross headline or label text
      const ang = (i / 8) * Math.PI * 2 + 0.39 + globalTime * 0.15;
      if (Math.abs(Math.sin(ang)) > 0.85) continue;
      const r1 = Math.min(cardW, cardH) * 0.34;
      const r2 = r1 + Math.min(cardW, cardH) * 0.065 * rayProgress;
      ctx.beginPath();
      ctx.moveTo(centerX + Math.cos(ang) * r1, statCenterY + Math.sin(ang) * r1);
      ctx.lineTo(centerX + Math.cos(ang) * r2, statCenterY + Math.sin(ang) * r2);
      ctx.stroke();
    }
    ctx.restore();

    // Wrapped Headline above
    const headFont = Math.max(18, Math.round(minDim * 0.04));
    ctx.font = `700 ${headFont}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillStyle = style.mutedColor;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const statHeadLines = wrapText(ctx, scene.headline, cardW - 44).slice(0, 2);
    const headStartY = cardY + cardH * (statHeadLines.length > 1 ? 0.14 : 0.18);
    statHeadLines.forEach((ln, idx) => {
      ctx.fillText(ln, centerX, headStartY + idx * headFont * 1.18);
    });

    const displayFont =
      style.strokeStyle === "hand_drawn" || style.strokeStyle === "cutout_shadow"
        ? `"Baloo 2", "Plus Jakarta Sans", sans-serif`
        : `"Plus Jakarta Sans", sans-serif`;

    // Big Stat (auto-fit width inside card)
    let statFont = Math.max(44, Math.round(minDim * 0.135));
    ctx.font = `800 ${statFont}px ${displayFont}`;
    while (ctx.measureText(displayStat).width > cardW - 56 && statFont > 26) {
      statFont -= 4;
      ctx.font = `800 ${statFont}px ${displayFont}`;
    }
    ctx.fillStyle = accentColor;
    ctx.fillText(displayStat, centerX, statCenterY);

    // Wrapped Stat label below (dedicated statLabel only; never raw technical visualCue)
    const safeStatLabel = scene.statLabel?.trim() || "";
    if (safeStatLabel) {
      const labelFont = Math.max(15, Math.round(minDim * 0.034));
      ctx.font = `600 ${labelFont}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillStyle = style.inkColor;
      const lblLines = wrapText(ctx, safeStatLabel, cardW - 48).slice(0, 2);
      const lblBaseY = cardY + cardH * (lblLines.length > 1 ? 0.78 : 0.82);
      lblLines.forEach((ln, idx) => {
        ctx.fillText(ln, centerX, lblBaseY + idx * labelFont * 1.2);
      });
    }
  } else if (preset === "photo_showcase") {
    const photoUrl =
      scene.photoIndex >= 0 && scene.photoIndex < data.photoUrls.length
        ? data.photoUrls[scene.photoIndex]
        : data.photoUrls[0];
    const img = photoUrl ? data.loadedImages.get(photoUrl) : undefined;

    const headFont = Math.max(22, Math.round(minDim * 0.052));
    const displayFont =
      style.strokeStyle === "hand_drawn" || style.strokeStyle === "cutout_shadow"
        ? `"Baloo 2", "Plus Jakarta Sans", sans-serif`
        : `"Plus Jakarta Sans", sans-serif`;
    ctx.font = `800 ${headFont}px ${displayFont}`;
    ctx.fillStyle = style.inkColor;
    ctx.textAlign = "center";

    const headLines = wrapText(ctx, scene.headline, contentW).slice(0, 2);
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

    drawStyledCard(ctx, frameX, frameY, frameW, frameH, Math.round(minDim * 0.03), style, accentColor);

    const imgPad = Math.max(12, Math.round(minDim * 0.022));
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
      const phFont = Math.max(16, Math.round(minDim * 0.036));
      ctx.font = `700 ${phFont}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const phLines = wrapText(ctx, scene.headline || "Foto Produk", iw - 28).slice(0, 3);
      phLines.forEach((ln, idx) => {
        ctx.fillText(ln, centerX, iy + ih / 2 - ((phLines.length - 1) * phFont * 1.2) / 2 + idx * phFont * 1.2);
      });
    }
    ctx.restore();
  } else if (preset === "checklist" || preset === "flowchart") {
    const headFont = Math.max(22, Math.round(minDim * 0.052));
    const displayFont =
      style.strokeStyle === "hand_drawn" || style.strokeStyle === "cutout_shadow"
        ? `"Baloo 2", "Plus Jakarta Sans", sans-serif`
        : `"Plus Jakarta Sans", sans-serif`;
    ctx.font = `800 ${headFont}px ${displayFont}`;
    ctx.fillStyle = style.inkColor;
    ctx.textAlign = "center";
    const headLines = wrapText(ctx, scene.headline, contentW).slice(0, 2);
    const headY = contentTop + headFont * 0.7;
    ctx.globalAlpha = entry;
    headLines.forEach((line, idx) => {
      ctx.fillText(line, centerX, headY + idx * headFont * 1.15);
    });

    const items =
      scene.bullets && scene.bullets.length > 0
        ? scene.bullets.slice(0, 4)
        : ["Langkah Pertama", "Proses Cepat", "Hasil Maksimal"];

    const listTop = headY + headLines.length * headFont * 1.15 + h * 0.04;
    const availH = contentBottom - listTop - h * 0.02;
    const rowGap = Math.max(12, availH * 0.065);
    const rowH = Math.min(h * 0.14, (availH - rowGap * (items.length - 1)) / items.length);
    const cardW = Math.min(contentW, isWide ? w * 0.68 : contentW);
    const cardX = centerX - cardW / 2;
    const badgeContrast = getContrastOnHex(accentColor);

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

      ctx.fillStyle = badgeContrast;
      ctx.font = `800 ${Math.round(badgeR * 0.95)}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(preset === "checklist" ? "✓" : String(idx + 1), bx, by + 1);

      // Wrapped item text inside card scaled safely to rowH & minDim
      const textStartX = bx + badgeR + 16;
      const textMaxW = cardX + cardW - 20 - textStartX;
      let itemFont = Math.max(14, Math.min(Math.round(rowH * 0.34), Math.round(minDim * 0.036)));
      ctx.font = `700 ${itemFont}px "Plus Jakarta Sans", sans-serif`;
      let itemLines = wrapText(ctx, item, textMaxW);
      if (itemLines.length > 2) {
        itemFont = Math.max(12, Math.round(itemFont * 0.85));
        ctx.font = `700 ${itemFont}px "Plus Jakarta Sans", sans-serif`;
        itemLines = wrapText(ctx, item, textMaxW).slice(0, 2);
      }
      ctx.fillStyle = style.inkColor;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      const lineGap = itemFont * 1.18;
      itemLines.forEach((ln, lIdx) => {
        const ly = by - ((itemLines.length - 1) * lineGap) / 2 + lIdx * lineGap;
        ctx.fillText(ln, textStartX, ly);
      });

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
    const headFont = Math.max(22, Math.round(minDim * 0.05));
    const displayFont =
      style.strokeStyle === "hand_drawn" || style.strokeStyle === "cutout_shadow"
        ? `"Baloo 2", "Plus Jakarta Sans", sans-serif`
        : `"Plus Jakarta Sans", sans-serif`;
    ctx.font = `800 ${headFont}px ${displayFont}`;
    ctx.fillStyle = style.inkColor;
    ctx.textAlign = "center";
    ctx.globalAlpha = entry;
    const headLines = wrapText(ctx, scene.headline, contentW).slice(0, 2);
    const headY = contentTop + headFont * 0.7;
    headLines.forEach((ln, idx) => {
      ctx.fillText(ln, centerX, headY + idx * headFont * 1.15);
    });

    const boxTop = headY + headLines.length * headFont * 1.15 + h * 0.03;
    const boxH = (contentBottom - boxTop - 22) * 0.45;
    const boxW = Math.min(contentW, isWide ? w * 0.68 : contentW);
    const boxX = centerX - boxW / 2;

    const leftText = scene.bullets[0]?.trim() || "Cara lama yang makan waktu";
    const rightText = scene.bullets[1]?.trim() || scene.headline || "Langkah praktis lebih rapi";

    // Card 1 (muted)
    drawStyledCard(ctx, boxX, boxTop, boxW, boxH, 18, style, style.mutedColor);
    const tagFont = Math.max(12, Math.min(Math.round(boxH * 0.16), Math.round(minDim * 0.028)));
    ctx.fillStyle = style.mutedColor;
    ctx.font = `700 ${tagFont}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText("SEBELUMNYA", boxX + 24, boxTop + boxH * 0.25);
    ctx.fillStyle = style.inkColor;
    const cmpFont1 = Math.max(15, Math.min(Math.round(boxH * 0.22), Math.round(minDim * 0.036)));
    ctx.font = `700 ${cmpFont1}px "Plus Jakarta Sans", sans-serif`;
    const leftLines = wrapText(ctx, leftText, boxW - 48).slice(0, 2);
    leftLines.forEach((ln, idx) => {
      ctx.fillText(ln, boxX + 24, boxTop + boxH * (leftLines.length > 1 ? 0.52 : 0.62) + idx * cmpFont1 * 1.2);
    });

    // Card 2 (accented, enters slightly later)
    const e2 = easeOutBack((progress - 0.18) / 0.28);
    ctx.save();
    ctx.globalAlpha = clamp01(e2);
    const box2Y = boxTop + boxH + 18 + (1 - clamp01(e2)) * 20;
    drawStyledCard(ctx, boxX, box2Y, boxW, boxH, 18, style, accentColor);
    ctx.fillStyle = accentColor;
    ctx.font = `800 ${tagFont}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText("SOLUSINYA", boxX + 24, box2Y + boxH * 0.25);
    ctx.fillStyle = style.inkColor;
    const cmpFont2 = Math.max(15, Math.min(Math.round(boxH * 0.23), Math.round(minDim * 0.037)));
    ctx.font = `800 ${cmpFont2}px "Plus Jakarta Sans", sans-serif`;
    const rightLines = wrapText(ctx, rightText, boxW - 48).slice(0, 2);
    rightLines.forEach((ln, idx) => {
      ctx.fillText(ln, boxX + 24, box2Y + boxH * (rightLines.length > 1 ? 0.52 : 0.62) + idx * cmpFont2 * 1.2);
    });
    ctx.restore();
  } else {
    // kinetic_type or quote_callout
    const isQuote = preset === "quote_callout";
    const cardW = Math.min(contentW, isWide ? w * 0.72 : contentW);
    const cardH = Math.min(contentH * 0.8, h * 0.56);
    const cardX = centerX - cardW / 2;
    const cardY = centerY - cardH / 2;

    if (isQuote) {
      ctx.globalAlpha = entry;
      drawStyledCard(ctx, cardX, cardY, cardW, cardH, 26, style, accentColor);
    }

    const displayFont =
      style.strokeStyle === "hand_drawn" || style.strokeStyle === "cutout_shadow"
        ? `"Baloo 2", "Plus Jakarta Sans", sans-serif`
        : `"Plus Jakarta Sans", sans-serif`;

    const safeCue = cleanStageCue(scene.visualCue);
    const cueFont = Math.max(13, Math.round(minDim * 0.028));
    ctx.font = `600 ${cueFont}px "Plus Jakarta Sans", sans-serif`;
    const cueLines = safeCue ? wrapText(ctx, safeCue, cardW - 56).slice(0, 2) : [];

    // Auto-fit headline font so it never overflows cardH in landscape or portrait
    let headFont = Math.max(24, Math.round(minDim * 0.07));
    const applyHeadFont = (sz: number) => {
      ctx.font = isQuote
        ? `400 ${Math.round(sz * 1.04)}px "Patrick Hand", cursive`
        : `800 ${sz}px ${displayFont}`;
    };
    applyHeadFont(headFont);
    let lines = wrapText(ctx, scene.headline, cardW - 48);
    while (lines.length * headFont * 1.24 + cueLines.length * cueFont * 1.25 + 48 > cardH && headFont > 20) {
      headFont -= 3;
      applyHeadFont(headFont);
      lines = wrapText(ctx, scene.headline, cardW - 48);
    }

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    const lineH = headFont * 1.24;
    const totalTextH = lines.length * lineH;
    const startY = centerY - totalTextH / 2 + lineH / 2 - (cueLines.length > 0 ? cueLines.length * 14 : 0);

    // Animated highlight sweep behind last line
    const sweep = easeOutCubic((progress - 0.15) / 0.35);
    if (lines.length > 0 && sweep > 0) {
      const lastLine = lines[lines.length - 1];
      const lw = Math.min(cardW - 28, ctx.measureText(lastLine).width + 24);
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

    // Kinetic accent bar + cleanly wrapped viewer sublabel (technical stage cues suppressed)
    const barY = startY + (lines.length - 0.5) * lineH + 20;
    ctx.save();
    ctx.globalAlpha = easeOutCubic((progress - 0.2) / 0.25);
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(centerX - 38 * ctx.globalAlpha, barY);
    ctx.lineTo(centerX + 38 * ctx.globalAlpha, barY);
    ctx.stroke();

    if (cueLines.length > 0) {
      ctx.font = `600 ${cueFont}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillStyle = style.mutedColor;
      cueLines.forEach((ln, idx) => {
        ctx.fillText(ln, centerX, barY + 22 + idx * cueFont * 1.25);
      });
    }
    ctx.restore();
  }

  ctx.restore();
  drawSubtitles(ctx, w, h, safeData);
}

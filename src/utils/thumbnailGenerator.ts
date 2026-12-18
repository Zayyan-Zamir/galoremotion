import { ASPECT_RATIO_DIMENSIONS, resolveCharacterSpec } from "../data/presets";
import { renderMotionFrame } from "../engine/canvasRenderer";
import { CharacterPose, drawFacelessCharacter, inferCharacterPoseForScene } from "../engine/characterRenderer";
import { drawIllustration2d, inferIllustration2d } from "../engine/illustration2d";
import { AspectRatio, MotionProject, SceneItem, VisualStyle } from "../types/motion";

export type ThumbnailTemplateId = "viral_neon" | "youtube_split" | "cinema_poster";
export type ThumbnailAspectMode = "match" | "16:9" | "9:16";

export interface ViralThumbnailOptions {
  headline: string;
  badgeText: string;
  subline: string;
  template: ThumbnailTemplateId;
  aspectMode: ThumbnailAspectMode;
  sceneIndex: number;
}

export interface GeneratedThumbnailResult {
  dataUrl: string;
  width: number;
  height: number;
  ratio: AspectRatio;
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

function loadHtmlImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!src) {
      resolve(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function captureVideoFrame(src: string): Promise<HTMLCanvasElement | null> {
  return new Promise((resolve) => {
    if (!src) {
      resolve(null);
      return;
    }
    const video = document.createElement("video");
    video.crossOrigin = "anonymous";
    video.muted = true;
    video.playsInline = true;

    let done = false;
    const finish = (val: HTMLCanvasElement | null) => {
      if (done) return;
      done = true;
      video.src = "";
      resolve(val);
    };

    const timer = window.setTimeout(() => finish(null), 3000);

    video.onloadeddata = () => {
      try {
        const target = Math.min(0.45, Math.max(0.05, (video.duration || 1) * 0.15));
        video.currentTime = target;
      } catch {
        window.clearTimeout(timer);
        finish(null);
      }
    };

    video.onseeked = () => {
      window.clearTimeout(timer);
      try {
        const w = video.videoWidth || 640;
        const h = video.videoHeight || 360;
        const c = document.createElement("canvas");
        c.width = w;
        c.height = h;
        const cctx = c.getContext("2d");
        if (cctx) {
          cctx.drawImage(video, 0, 0, w, h);
          finish(c);
          return;
        }
      } catch {
        // ignore taint/draw errors
      }
      finish(null);
    };

    video.onerror = () => {
      window.clearTimeout(timer);
      finish(null);
    };

    video.src = src;
  });
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  source: HTMLImageElement | HTMLCanvasElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number
) {
  const sw = source instanceof HTMLImageElement ? source.naturalWidth || source.width : source.width;
  const sh = source instanceof HTMLImageElement ? source.naturalHeight || source.height : source.height;
  if (!sw || !sh) return;

  const scale = Math.max(dw / sw, dh / sh);
  const rw = sw * scale;
  const rh = sh * scale;
  const rx = dx + (dw - rw) / 2;
  const ry = dy + (dh - rh) / 2;
  ctx.drawImage(source, rx, ry, rw, rh);
}

function wrapHeadlineLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 4
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return ["WAJIB TONTON!"];

  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i++) {
    const test = `${current} ${words[i]}`;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      lines.push(current);
      current = words[i];
      if (lines.length >= maxLines - 1) {
        const rest = words.slice(i).join(" ");
        current = rest;
        break;
      }
    }
  }
  lines.push(current);
  return lines.slice(0, maxLines);
}

export function deriveDefaultThumbnailOptions(project: MotionProject): ViralThumbnailOptions {
  const firstScene: SceneItem | undefined = project.scenes[0];
  const rawHook =
    project.seo?.title?.trim() ||
    firstScene?.headline?.trim() ||
    project.title?.trim() ||
    "Fakta Wajib Kamu Tahu!";

  // Trim overly long titles to keep thumbnail punchy
  const words = rawHook.replace(/[#@]\S+/g, "").trim().split(/\s+/);
  const headline = words.slice(0, 8).join(" ");

  const badgeText =
    firstScene?.statValue?.trim() ||
    (project.contentType === "short_movie" ? "KISAH NYATA" : "WAJIB TAHU!");

  const subline =
    firstScene?.visualCue?.trim() ||
    project.brandName?.trim() ||
    "@galoremotion";

  return {
    headline,
    badgeText,
    subline,
    template: "viral_neon",
    aspectMode: "match",
    sceneIndex: 0,
  };
}

export async function renderViralThumbnailToDataUrl(
  project: MotionProject,
  style: VisualStyle,
  options: ViralThumbnailOptions
): Promise<GeneratedThumbnailResult> {
  const ratio: AspectRatio =
    options.aspectMode === "16:9"
      ? "16:9"
      : options.aspectMode === "9:16"
        ? "9:16"
        : project.aspectRatio || "9:16";

  const dims =
    ratio === "16:9"
      ? { width: 1280, height: 720 }
      : ratio === "9:16"
        ? { width: 1080, height: 1920 }
        : ASPECT_RATIO_DIMENSIONS[ratio] || { width: 1080, height: 1080 };

  const W = dims.width;
  const H = dims.height;
  const isLandscape = W > H;
  const scale = Math.min(W, H) / 1080;

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Canvas tidak didukung oleh browser.");
  }

  const safeSceneIdx =
    project.scenes.length > 0
      ? Math.max(0, Math.min(project.scenes.length - 1, Number(options.sceneIndex) || 0))
      : 0;
  const scene = project.scenes[safeSceneIdx] || project.scenes[0];
  const accent = project.brandAccentOverride || style.accentColor || "#00F0FF";
  const secondary = style.secondaryColor || "#22FF88";
  const charSpec = resolveCharacterSpec(project);
  const characterPreset = charSpec.mode === "preset" ? charSpec.preset : undefined;

  // Target canvas dimensions matching the selected template's visual slot
  let captureW = W;
  let captureH = H;
  if (options.template === "youtube_split") {
    const splitX = isLandscape ? Math.round(W * 0.54) : 0;
    const splitY = isLandscape ? 0 : Math.round(H * 0.48);
    const panelW = isLandscape ? W - splitX : W;
    const panelH = isLandscape ? H : H - splitY;
    const up = Math.max(1, 760 / Math.max(1, Math.min(panelW, panelH)));
    captureW = Math.round(panelW * up);
    captureH = Math.round(panelH * up);
  } else if (options.template === "viral_neon") {
    const cardW = isLandscape ? W * 0.36 : W * 0.78;
    const cardH = isLandscape ? H * 0.68 : H * 0.36;
    const up = Math.max(1.25, 760 / Math.max(1, Math.min(cardW, cardH)));
    captureW = Math.round(cardW * up);
    captureH = Math.round(cardH * up);
  }

  // Resolve real scene visual:
  // 1. Uploaded/generated scene video frame
  // 2. Uploaded/generated scene image
  // 3. Real rendered scene frame from renderMotionFrame (customCode AI / 3D Blocky Story / active engine style)
  let visualSource: HTMLImageElement | HTMLCanvasElement | null = null;
  if (scene?.customVideoDataUrl) {
    visualSource = await captureVideoFrame(scene.customVideoDataUrl);
  }
  if (!visualSource && scene?.customImageDataUrl) {
    visualSource = await loadHtmlImage(scene.customImageDataUrl);
  }
  if (!visualSource && scene) {
    try {
      const loadedImages = new Map<string, HTMLImageElement>();
      const photoUrls = (project.photos || []).map((p) => p.dataUrl).filter(Boolean);
      const urlsToLoad = new Set<string>(photoUrls);
      if (scene.customImageDataUrl) urlsToLoad.add(scene.customImageDataUrl);

      await Promise.all(
        Array.from(urlsToLoad).map(async (url) => {
          const img = await loadHtmlImage(url);
          if (img) loadedImages.set(url, img);
        })
      );

      const sceneCanvas = document.createElement("canvas");
      sceneCanvas.width = Math.max(320, captureW);
      sceneCanvas.height = Math.max(320, captureH);
      const sctx = sceneCanvas.getContext("2d");
      if (sctx) {
        const dur = Math.max(1, scene.durationSec || 4);
        const heroProgress = 0.62;
        renderMotionFrame(sctx, sceneCanvas.width, sceneCanvas.height, {
          scene,
          sceneIndex: safeSceneIdx,
          totalScenes: Math.max(1, project.scenes.length),
          progress: heroProgress,
          globalTime: safeSceneIdx * dur + dur * heroProgress,
          style,
          accentColor: accent,
          brandName: "",
          subtitleStyle: "off",
          illustration2dEnabled: project.illustration2dEnabled !== false,
          character: characterPreset,
          watermarkText: "",
          hideChrome: true,
          loadedImages,
          photoUrls,
        });
        visualSource = sceneCanvas;
      }
    } catch {
      visualSource = null;
    }
  }
  if (!visualSource && project.photos.length > 0 && scene && scene.photoIndex >= 0 && scene.photoIndex < project.photos.length) {
    const photo = project.photos[scene.photoIndex];
    if (photo?.dataUrl) {
      visualSource = await loadHtmlImage(photo.dataUrl);
    }
  }

  // 1. Base Backdrop
  const bgGrad = ctx.createLinearGradient(0, 0, W, H);
  if (options.template === "viral_neon") {
    bgGrad.addColorStop(0, "#050814");
    bgGrad.addColorStop(0.55, "#0B132B");
    bgGrad.addColorStop(1, "#120B24");
  } else if (options.template === "youtube_split") {
    bgGrad.addColorStop(0, "#070B18");
    bgGrad.addColorStop(1, "#0E172E");
  } else {
    bgGrad.addColorStop(0, "#060912");
    bgGrad.addColorStop(1, "#111827");
  }
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // Subtle halftone / dot grid texture
  ctx.save();
  ctx.fillStyle = "rgba(255, 255, 255, 0.045)";
  const step = Math.round(36 * scale);
  for (let gx = step / 2; gx < W; gx += step) {
    for (let gy = step / 2; gy < H; gy += step) {
      ctx.beginPath();
      ctx.arc(gx, gy, 1.8 * scale, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  // Radial sunburst / spotlight glow
  const glowCx = isLandscape ? W * 0.72 : W * 0.5;
  const glowCy = isLandscape ? H * 0.52 : H * 0.62;
  const radGlow = ctx.createRadialGradient(glowCx, glowCy, 10, glowCx, glowCy, Math.max(W, H) * 0.7);
  radGlow.addColorStop(0, `${accent}55`);
  radGlow.addColorStop(0.45, `${secondary}22`);
  radGlow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = radGlow;
  ctx.fillRect(0, 0, W, H);

  // Diagonal light rays for viral_neon
  if (options.template === "viral_neon") {
    ctx.save();
    ctx.translate(glowCx, glowCy);
    ctx.fillStyle = `${accent}12`;
    for (let i = 0; i < 12; i++) {
      ctx.rotate((Math.PI * 2) / 12);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-90 * scale, -Math.max(W, H));
      ctx.lineTo(90 * scale, -Math.max(W, H));
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // 2. Visual / Media Layer
  const illuId = scene ? inferIllustration2d(scene) : "lightbulb_idea";

  if (options.template === "cinema_poster") {
    if (visualSource) {
      ctx.save();
      drawCoverImage(ctx, visualSource, 0, 0, W, H);
      ctx.restore();
    } else if (project.illustration2dEnabled !== false) {
      ctx.save();
      const illuSize = Math.min(W, H) * 0.56;
      drawIllustration2d(
        ctx,
        illuId,
        W * 0.5,
        isLandscape ? H * 0.42 : H * 0.4,
        illuSize,
        illuSize,
        0.95,
        0.5,
        style,
        accent
      );
      ctx.restore();
    }

    // Heavy bottom-up dark vignette so text always pops
    const vig = ctx.createLinearGradient(0, 0, 0, H);
    vig.addColorStop(0, "rgba(5, 8, 20, 0.35)");
    vig.addColorStop(0.42, "rgba(5, 8, 20, 0.25)");
    vig.addColorStop(0.72, "rgba(5, 8, 20, 0.85)");
    vig.addColorStop(1, "rgba(5, 8, 20, 0.96)");
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, H);
  } else if (options.template === "youtube_split") {
    const splitX = isLandscape ? Math.round(W * 0.54) : 0;
    const splitY = isLandscape ? 0 : Math.round(H * 0.48);
    const panelW = isLandscape ? W - splitX : W;
    const panelH = isLandscape ? H : H - splitY;

    ctx.save();
    ctx.beginPath();
    ctx.rect(splitX, splitY, panelW, panelH);
    ctx.clip();

    if (visualSource) {
      drawCoverImage(ctx, visualSource, splitX, splitY, panelW, panelH);
    } else {
      const panelGrad = ctx.createLinearGradient(splitX, splitY, splitX + panelW, splitY + panelH);
      panelGrad.addColorStop(0, style.surfaceColor || "#132248");
      panelGrad.addColorStop(1, accent);
      ctx.fillStyle = panelGrad;
      ctx.fillRect(splitX, splitY, panelW, panelH);

      drawIllustration2d(
        ctx,
        illuId,
        splitX + panelW * 0.5,
        splitY + panelH * 0.5,
        panelW * 0.72,
        panelH * 0.72,
        0.95,
        0.5,
        style,
        accent
      );
    }
    ctx.restore();

    // Neon divider stroke
    ctx.save();
    ctx.strokeStyle = accent;
    ctx.lineWidth = Math.max(6, 8 * scale);
    ctx.shadowColor = accent;
    ctx.shadowBlur = 24 * scale;
    ctx.beginPath();
    if (isLandscape) {
      ctx.moveTo(splitX, 0);
      ctx.lineTo(splitX, H);
    } else {
      ctx.moveTo(0, splitY);
      ctx.lineTo(W, splitY);
    }
    ctx.stroke();
    ctx.restore();
  } else {
    // viral_neon: subtle background texture + tilted glowing card for visual
    if (visualSource) {
      ctx.save();
      ctx.globalAlpha = 0.24;
      drawCoverImage(ctx, visualSource, 0, 0, W, H);
      ctx.restore();

      const cardW = isLandscape ? W * 0.36 : W * 0.78;
      const cardH = isLandscape ? H * 0.68 : H * 0.36;
      const cardX = isLandscape ? W * 0.58 : (W - cardW) * 0.5;
      const cardY = isLandscape ? (H - cardH) * 0.52 : H * 0.55;

      ctx.save();
      ctx.translate(cardX + cardW / 2, cardY + cardH / 2);
      ctx.rotate(isLandscape ? 0.035 : -0.02);
      ctx.shadowColor = accent;
      ctx.shadowBlur = 34 * scale;

      drawRoundedRect(ctx, -cardW / 2, -cardH / 2, cardW, cardH, 28 * scale);
      ctx.fillStyle = "#080E1E";
      ctx.fill();
      ctx.save();
      ctx.clip();
      drawCoverImage(ctx, visualSource, -cardW / 2, -cardH / 2, cardW, cardH);
      ctx.restore();

      ctx.lineWidth = 6 * scale;
      ctx.strokeStyle = accent;
      ctx.stroke();
      ctx.restore();
    } else if (project.illustration2dEnabled !== false) {
      ctx.save();
      const ix = isLandscape ? W * 0.75 : W * 0.5;
      const iy = isLandscape ? H * 0.55 : H * 0.72;
      const isize = Math.min(W, H) * (isLandscape ? 0.46 : 0.42);
      drawIllustration2d(ctx, illuId, ix, iy, isize, isize, 0.95, 0.55, style, accent);
      ctx.restore();
    }
  }

  // 3. Faceless Character Overlay (fallback only when no generated scene visual was captured)
  if (!visualSource && characterPreset) {
    const pose: CharacterPose = scene
      ? (scene.characterPose as CharacterPose | undefined) ||
        inferCharacterPoseForScene(scene.visualAction, scene.narasi, scene.headline, safeSceneIdx)
      : "kaget";
    const charHeight = isLandscape ? H * 0.58 : H * 0.34;
    const charX =
      options.template === "youtube_split"
        ? isLandscape
          ? W * 0.78
          : W * 0.76
        : isLandscape
          ? W * 0.79
          : W * 0.74;
    const charBaseY = isLandscape ? H * 0.94 : H * 0.91;

    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.65)";
    ctx.shadowBlur = 22 * scale;
    drawFacelessCharacter(ctx, charX, charBaseY, charHeight, 0.35, characterPreset, {
      pose,
      facing: -1,
    });
    ctx.restore();
  }

  // 4. High-CTR Viral Typography Zone
  const padX = Math.round(64 * scale);
  const textAreaX = padX;
  const textMaxW =
    options.template === "viral_neon" && isLandscape
      ? Math.round(W * 0.5)
      : options.template === "youtube_split" && isLandscape
        ? Math.round(W * 0.46)
        : W - padX * 2;

  const badgeStr = options.badgeText.trim().toUpperCase();
  let curY =
    options.template === "cinema_poster"
      ? isLandscape
        ? H * 0.46
        : H * 0.54
      : isLandscape
        ? H * 0.14
        : H * 0.085;

  // Top Shock/Hook Badge Pill
  if (badgeStr) {
    ctx.save();
    const badgeFontSize = Math.round(34 * scale);
    ctx.font = `900 ${badgeFontSize}px "Plus Jakarta Sans", "Inter", system-ui, sans-serif`;
    const bw = Math.min(textMaxW, ctx.measureText(badgeStr).width + 48 * scale);
    const bh = Math.round(58 * scale);

    ctx.translate(textAreaX + bw / 2, curY + bh / 2);
    ctx.rotate(-0.03);
    drawRoundedRect(ctx, -bw / 2, -bh / 2, bw, bh, 14 * scale);
    ctx.fillStyle = "#FF2E93";
    ctx.shadowColor = "rgba(255, 46, 147, 0.55)";
    ctx.shadowBlur = 18 * scale;
    ctx.fill();

    ctx.fillStyle = "#FFFFFF";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(badgeStr, 0, 2 * scale, bw - 24 * scale);
    ctx.restore();

    curY += bh + Math.round(26 * scale);
  }

  // Bold Multi-line Headline with Viral Keyword Color Pop
  const headlineText = (options.headline || project.title || "WAJIB TONTON").trim().toUpperCase();
  let fontSize = Math.round((isLandscape ? 82 : 88) * scale);
  ctx.font = `900 ${fontSize}px "Plus Jakarta Sans", "Inter", system-ui, sans-serif`;

  let lines = wrapHeadlineLines(ctx, headlineText, textMaxW, 4);
  if (lines.length >= 4) {
    fontSize = Math.round(fontSize * 0.84);
    ctx.font = `900 ${fontSize}px "Plus Jakarta Sans", "Inter", system-ui, sans-serif`;
    lines = wrapHeadlineLines(ctx, headlineText, textMaxW, 4);
  }

  const lineHeight = Math.round(fontSize * 1.14);
  const strokeW = Math.max(8, Math.round(fontSize * 0.14));

  ctx.save();
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.lineJoin = "round";

  lines.forEach((line, idx) => {
    const ly = curY + idx * lineHeight;
    // Highlight last line or lines with digits in viral yellow/cyan
    const hasDigit = /\d/.test(line);
    const isHighlight = idx === lines.length - 1 || hasDigit;
    const fillHex = isHighlight
      ? idx % 2 === 0
        ? "#FACC15"
        : "#00F0FF"
      : "#FFFFFF";

    ctx.shadowColor = "rgba(0, 0, 0, 0.85)";
    ctx.shadowBlur = 14 * scale;
    ctx.shadowOffsetY = 6 * scale;
    ctx.strokeStyle = "#050814";
    ctx.lineWidth = strokeW;
    ctx.strokeText(line, textAreaX, ly, textMaxW);

    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    ctx.fillStyle = fillHex;
    ctx.fillText(line, textAreaX, ly, textMaxW);
  });
  ctx.restore();

  curY += lines.length * lineHeight + Math.round(22 * scale);

  // Subline / Callout Tag
  const cleanSubline = options.subline.trim();
  if (cleanSubline) {
    ctx.save();
    const subFontSize = Math.round(30 * scale);
    ctx.font = `800 ${subFontSize}px "Plus Jakarta Sans", "Inter", system-ui, sans-serif`;
    const subMaxW = textMaxW;
    const sw = Math.min(subMaxW, ctx.measureText(cleanSubline).width + 38 * scale);
    const sh = Math.round(50 * scale);

    drawRoundedRect(ctx, textAreaX, curY, sw, sh, 12 * scale);
    ctx.fillStyle = "rgba(7, 13, 28, 0.85)";
    ctx.fill();
    ctx.lineWidth = 2.5 * scale;
    ctx.strokeStyle = accent;
    ctx.stroke();

    ctx.fillStyle = "#E2E8F0";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(cleanSubline, textAreaX + 18 * scale, curY + sh / 2 + 1 * scale, sw - 34 * scale);
    ctx.restore();
  }

  // Brand / Watermark Pill at bottom-left
  const brand = (project.watermarkText || project.brandName || "").trim();
  if (brand) {
    ctx.save();
    const bFontSize = Math.round(24 * scale);
    ctx.font = `800 ${bFontSize}px "Space Grotesk", "Inter", system-ui, sans-serif`;
    const bw = ctx.measureText(brand).width + 28 * scale;
    const bh = Math.round(40 * scale);
    const bx = padX;
    const by = H - padX * 0.72 - bh;

    drawRoundedRect(ctx, bx, by, bw, bh, 999);
    ctx.fillStyle = "rgba(0, 0, 0, 0.68)";
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.25)";
    ctx.lineWidth = 2 * scale;
    ctx.stroke();

    ctx.fillStyle = "#22FF88";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(brand, bx + bw / 2, by + bh / 2);
    ctx.restore();
  }

  // Outer Neon Frame Edge
  ctx.save();
  ctx.strokeStyle = `${accent}66`;
  ctx.lineWidth = Math.max(4, 6 * scale);
  ctx.strokeRect(0, 0, W, H);
  ctx.restore();

  return {
    dataUrl: canvas.toDataURL("image/png"),
    width: W,
    height: H,
    ratio,
  };
}

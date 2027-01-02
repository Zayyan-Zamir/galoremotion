import { CameraMotion, CharacterPreset, SceneItem, SubtitlePosition, SubtitleStyle, VisualStyle, WatermarkPosition } from "../types/motion";
import { renderBlocky3dFrame } from "./blocky3dEngine";
import { CharacterPose, drawFacelessCharacter, inferCharacterPoseForScene } from "./characterRenderer";
import { isCustomEngineStyle, renderCustomStyleBackground } from "./customStylesEngine";
import {
  clamp01,
  computeSceneWordTimings,
  drawIllustration2d,
  drawLayeredDisc,
  drawPaperFoldCrease,
  drawPaperLeaf,
  drawPaperPiece,
  drawPaperStar,
  easeOutBack,
  easeOutCubic,
  inferIllustration2d,
  isAdvancedSceneCode,
  runCustomSceneCode,
  traceRippedRectPath,
} from "./illustration2d";

export interface RenderContextData {
  scene: SceneItem;
  allScenes?: SceneItem[];
  sceneIndex: number;
  totalScenes: number;
  progress: number; // 0..1 within scene
  globalTime: number; // seconds
  style: VisualStyle;
  accentColor: string;
  brandName: string;
  subtitleStyle: SubtitleStyle;
  subtitlePosition?: SubtitlePosition;
  subtitleScale?: number;
  illustration2dEnabled?: boolean;
  character?: CharacterPreset;
  watermarkText?: string;
  watermarkPosition?: WatermarkPosition;
  speakerLabel?: string;
  hideChrome?: boolean;
  loadedImages: Map<string, HTMLImageElement>;
  loadedVideos?: Map<string, HTMLVideoElement>;
  loadedVideoSnapshots?: Map<string, HTMLCanvasElement>;
  photoUrls: string[];
}

const ARABIC_RTL_RE = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
const ARABIC_RTL_GLOBAL_RE = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/g;
const LATIN_LTR_GLOBAL_RE = /[A-Za-zÀ-ÖØ-öø-ÿ]/g;

function isRtlText(text: string | undefined | null): boolean {
  if (!text) return false;
  const arMatches = text.match(ARABIC_RTL_GLOBAL_RE);
  if (!arMatches || arMatches.length === 0) return false;
  const latMatches = text.match(LATIN_LTR_GLOBAL_RE);
  const latCount = latMatches ? latMatches.length : 0;
  return arMatches.length >= latCount;
}

function getWordScript(word: string): "rtl" | "ltr" | "neutral" {
  const hasAr = ARABIC_RTL_RE.test(word);
  const hasLat = /[A-Za-zÀ-ÖØ-öø-ÿ]/.test(word);
  if (hasAr && !hasLat) return "rtl";
  if (hasLat && !hasAr) return "ltr";
  if (hasAr && hasLat) return isRtlText(word) ? "rtl" : "ltr";
  return "neutral";
}

function applyArabicFontFallback(fontSpec: string, preferSerif = false): string {
  if (fontSpec.includes('"Amiri"') || fontSpec.includes('"Cairo"')) return fontSpec;
  const arabicFamily = preferSerif ? '"Amiri", "Cairo"' : '"Cairo", "Amiri"';
  return fontSpec.replace(
    /(sans-serif|serif|monospace|cursive)$/,
    `${arabicFamily}, $1`
  );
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

function resolveEffectiveMood(style: VisualStyle, scene: SceneItem, sceneIndex: number): "paper" | "dusk" | "night" {
  if (scene.sceneMood && scene.sceneMood !== "auto") return scene.sceneMood;
  const cycle: ("paper" | "dusk" | "night")[] = ["paper", "dusk", "night"];
  return style.bgSpec ? cycle[sceneIndex % 3] : style.isDark ? "night" : "paper";
}

function getEffectiveStyleForScene(style: VisualStyle, scene: SceneItem, sceneIndex: number): VisualStyle {
  if (!style.bgSpec && style.pattern !== "washi_sobekan") return style;
  const mood = resolveEffectiveMood(style, scene, sceneIndex);
  const isRipped = style.strokeStyle === "ripped_paper";

  if (mood === "night") {
    const top = style.bgSpec?.night?.top || "#141D36";
    const isLightBaseCard = isRipped || style.id === "sobekan";
    return {
      ...style,
      bgColor: top,
      surfaceColor: isLightBaseCard
        ? "#FBF6E9"
        : style.id === "popart"
          ? "#1E293B"
          : style.id === "modern3d"
            ? "#132248"
            : "#202433",
      inkColor: isLightBaseCard ? "#FBF6E9" : "#F8FAFC",
      mutedColor: isLightBaseCard ? "rgba(251, 246, 233, 0.76)" : "#CBD5E1",
      isDark: true,
    };
  }
  if (mood === "dusk") {
    return {
      ...style,
      bgColor: style.bgSpec?.dusk?.top || style.bgColor,
      isDark: style.isDark,
    };
  }
  return style;
}

function drawBackground(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  style: VisualStyle,
  accent: string,
  t: number,
  scene: SceneItem,
  sceneIndex: number
) {
  ctx.fillStyle = style.bgColor;
  ctx.fillRect(0, 0, w, h);

  if (style.pattern === "washi_sobekan") {
    const mood = resolveEffectiveMood(style, scene, sceneIndex);
    const spec =
      mood === "night"
        ? style.bgSpec?.night || { top: "#26365A", bottom: "#1A2640" }
        : mood === "dusk"
          ? style.bgSpec?.dusk || { top: "#F1DFC4", bottom: "#E8CBA6" }
          : style.bgSpec?.paper || { top: "#F3EBD8", bottom: "#EBE0C8" };

    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, spec.top);
    grad.addColorStop(1, spec.bottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle washi paper fibers
    ctx.save();
    ctx.fillStyle = mood === "night" ? "rgba(255,255,255,0.045)" : "rgba(115, 90, 52, 0.065)";
    for (let i = 0; i < 42; i++) {
      const fx = ((i * 97 + 13) % 96 + 2) * (w / 100);
      const fy = ((i * 151 + 29) % 94 + 3) * (h / 100);
      const fw = 12 + (i % 5) * 9;
      ctx.save();
      ctx.translate(fx, fy);
      ctx.rotate(((i % 7) - 3) * 0.25);
      ctx.fillRect(-fw / 2, -1, fw, 2);
      ctx.restore();
    }

    // Layered concentric paper discs & botanical corners
    if (mood === "night") {
      ctx.globalAlpha = 0.25;
      drawLayeredDisc(ctx, w * 0.5, h * 0.45, [
        [Math.min(w, h) * 0.4, "#D4C8AE"],
        [Math.min(w, h) * 0.31, "#4F9A98"],
        [Math.min(w, h) * 0.22, "#2D4468"],
      ]);
      ctx.globalAlpha = 0.8;
      drawPaperStar(ctx, w * 0.14, h * 0.18, Math.min(w, h) * 0.025, "#F2B04E");
      drawPaperStar(ctx, w * 0.86, h * 0.24, Math.min(w, h) * 0.02, accent);
    } else {
      ctx.globalAlpha = 0.45;
      drawPaperLeaf(ctx, w * 0.06, h * 0.2, Math.min(w, h) * 0.09, -0.5, "#4F9A98");
      drawPaperStar(ctx, w * 0.9, h * 0.18, Math.min(w, h) * 0.028, accent);
      drawPaperStar(ctx, w * 0.12, h * 0.8, Math.min(w, h) * 0.022, "#F2B04E");
    }
    ctx.restore();
    return;
  }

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
      const p = (r / 8 + ((t * 0.15) % 0.125)) % 1;
      const y = horizon + Math.pow(p, 1.8) * (h - horizon);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
  } else if (style.pattern === "hud_scan") {
    ctx.save();
    ctx.strokeStyle = "rgba(34, 211, 238, 0.08)";
    ctx.lineWidth = 1;
    const gap = Math.round(w * 0.08);
    for (let x = 0; x < w; x += gap) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = gap; y < h; y += gap) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    const scanY = ((t * 90) % (h + 200)) - 100;
    const beam = ctx.createLinearGradient(0, scanY - 60, 0, scanY + 60);
    beam.addColorStop(0, "rgba(34, 211, 238, 0)");
    beam.addColorStop(0.5, "rgba(34, 211, 238, 0.09)");
    beam.addColorStop(1, "rgba(34, 211, 238, 0)");
    ctx.fillStyle = beam;
    ctx.fillRect(0, scanY - 60, w, 120);

    // Subtle HUD reticle brackets at stage corners
    const bPad = Math.min(w, h) * 0.045;
    const bLen = Math.min(w, h) * 0.042;
    ctx.strokeStyle = `${accent}66`;
    ctx.lineWidth = 2;
    [
      [bPad, h * 0.11, 1, 1],
      [w - bPad, h * 0.11, -1, 1],
      [bPad, h * 0.94, 1, -1],
      [w - bPad, h * 0.94, -1, -1],
    ].forEach(([bx, by, sx, sy]) => {
      ctx.beginPath();
      ctx.moveTo(bx + sx * bLen, by);
      ctx.lineTo(bx, by);
      ctx.lineTo(bx, by + sy * bLen);
      ctx.stroke();
    });
    ctx.restore();
  } else if (style.pattern === "neon_tubes") {
    ctx.save();
    // Near-black wall gradient + subtle brick texture lines
    const wallGrad = ctx.createLinearGradient(0, 0, 0, h);
    wallGrad.addColorStop(0, "#090B14");
    wallGrad.addColorStop(0.55, "#05060B");
    wallGrad.addColorStop(1, "#030408");
    ctx.fillStyle = wallGrad;
    ctx.fillRect(0, 0, w, h);

    // Subtle dark wall brick seams
    ctx.strokeStyle = "rgba(148, 163, 184, 0.04)";
    ctx.lineWidth = 1;
    const rowH = Math.max(24, Math.round(h * 0.04));
    const colW = Math.max(40, Math.round(w * 0.16));
    for (let r = 0; r * rowH < h; r++) {
      const yy = r * rowH;
      ctx.beginPath();
      ctx.moveTo(0, yy);
      ctx.lineTo(w, yy);
      ctx.stroke();
      const offset = r % 2 === 0 ? 0 : colW * 0.5;
      for (let x = offset; x < w; x += colW) {
        ctx.beginPath();
        ctx.moveTo(x, yy);
        ctx.lineTo(x, yy + rowH);
        ctx.stroke();
      }
    }

    // Multi-color wall bloom (hot pink, cyan, amber, violet)
    ctx.globalCompositeOperation = "lighter";
    const blooms: [number, number, number, string][] = [
      [w * 0.18, h * 0.18, w * 0.45, "rgba(255, 46, 147, 0.14)"],
      [w * 0.84, h * 0.28, w * 0.44, "rgba(0, 240, 255, 0.12)"],
      [w * 0.22, h * 0.78, w * 0.4, "rgba(139, 92, 246, 0.12)"],
      [w * 0.8, h * 0.82, w * 0.35, "rgba(245, 158, 11, 0.09)"],
    ];
    for (const [bx, by, br, bc] of blooms) {
      const rg = ctx.createRadialGradient(bx, by, 2, bx, by, br);
      rg.addColorStop(0, bc);
      rg.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = rg;
      ctx.fillRect(0, 0, w, h);
    }

    // Helper: draw white-core neon glass tube
    const drawNeonTubePath = (
      color: string,
      alpha: number,
      tracePath: () => void
    ) => {
      ctx.save();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.globalAlpha = alpha;
      ctx.shadowColor = color;
      ctx.shadowBlur = 16;
      ctx.strokeStyle = color;
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      tracePath();
      ctx.stroke();

      ctx.shadowBlur = 4;
      ctx.strokeStyle = "#FFFFFF";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      tracePath();
      ctx.stroke();
      ctx.restore();
    };

    const m = Math.min(w, h) * 0.055;
    const arm = Math.min(w, h) * 0.11;
    // Hot pink top-left neon tube
    drawNeonTubePath("#FF2E93", 0.85, () => {
      ctx.moveTo(m + arm, m * 1.6);
      ctx.lineTo(m + 10, m * 1.6);
      ctx.quadraticCurveTo(m, m * 1.6, m, m * 1.6 + 10);
      ctx.lineTo(m, m * 1.6 + arm);
    });
    // Cyan top-right neon tube
    drawNeonTubePath("#00F0FF", 0.85, () => {
      ctx.moveTo(w - m - arm, m * 1.6);
      ctx.lineTo(w - m - 10, m * 1.6);
      ctx.quadraticCurveTo(w - m, m * 1.6, w - m, m * 1.6 + 10);
      ctx.lineTo(w - m, m * 1.6 + arm);
    });
    // Violet bottom-left neon tube
    drawNeonTubePath("#8B5CF6", 0.8, () => {
      ctx.moveTo(m, h - m * 1.5 - arm);
      ctx.lineTo(m, h - m * 1.5 - 10);
      ctx.quadraticCurveTo(m, h - m * 1.5, m + 10, h - m * 1.5);
      ctx.lineTo(m + arm, h - m * 1.5);
    });

    // One faulty flickering amber neon tube (deterministic time-based buzz)
    const flickerWave = Math.sin(t * 17.3) * Math.sin(t * 29.1) + Math.sin(t * 5.7) * 0.4;
    const faultyAlpha = flickerWave > 0.52 ? 0.18 : 0.88;
    drawNeonTubePath("#F59E0B", faultyAlpha, () => {
      ctx.moveTo(w - m, h - m * 1.5 - arm);
      ctx.lineTo(w - m, h - m * 1.5 - 10);
      ctx.quadraticCurveTo(w - m, h - m * 1.5, w - m - 10, h - m * 1.5);
      ctx.lineTo(w - m - arm, h - m * 1.5);
    });
    ctx.restore();
  } else if (style.pattern === "modern_3d_soft") {
    ctx.save();
    const mood = resolveEffectiveMood(style, scene, sceneIndex);
    const spec =
      mood === "night"
        ? style.bgSpec?.night || { top: "#0B1636", bottom: "#060C22" }
        : mood === "dusk"
          ? style.bgSpec?.dusk || { top: "#F3EEFF", bottom: "#E0E7FF" }
          : style.bgSpec?.paper || { top: "#EEF4FF", bottom: "#DBEAFE" };
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, spec.top);
    grad.addColorStop(1, spec.bottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Soft studio radial aura
    const aura = ctx.createRadialGradient(w * 0.5, h * 0.36, 10, w * 0.5, h * 0.36, w * 0.72);
    aura.addColorStop(0, mood === "night" ? `${accent}3A` : "rgba(255,255,255,0.8)");
    aura.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = aura;
    ctx.fillRect(0, 0, w, h);

    // Subtle floating 3D pastel spheres & rounded cubes
    const shapes = [
      { x: w * 0.14, y: h * 0.2 + Math.sin(t * 1.1) * 10, r: Math.min(w, h) * 0.055, c: accent },
      { x: w * 0.87, y: h * 0.28 + Math.cos(t * 0.9) * 12, r: Math.min(w, h) * 0.042, c: style.secondaryColor },
      { x: w * 0.82, y: h * 0.76 + Math.sin(t * 1.3 + 1) * 8, r: Math.min(w, h) * 0.048, c: accent },
    ];
    shapes.forEach((sp, i) => {
      ctx.globalAlpha = mood === "night" ? 0.42 : 0.32;
      const sg = ctx.createRadialGradient(sp.x - sp.r * 0.35, sp.y - sp.r * 0.35, 2, sp.x, sp.y, sp.r);
      sg.addColorStop(0, "#FFFFFF");
      sg.addColorStop(0.35, sp.c);
      sg.addColorStop(1, "rgba(15, 23, 42, 0.35)");
      ctx.fillStyle = sg;
      ctx.beginPath();
      if (i === 1) {
        drawRoundedRect(ctx, sp.x - sp.r, sp.y - sp.r, sp.r * 2, sp.r * 2, sp.r * 0.45);
      } else {
        ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
      }
      ctx.fill();
    });
    ctx.restore();
  } else if (style.pattern === "popart_sunburst") {
    ctx.save();
    const mood = resolveEffectiveMood(style, scene, sceneIndex);
    const spec =
      mood === "night"
        ? style.bgSpec?.night || { top: "#1E1B4B", bottom: "#0F172A" }
        : mood === "dusk"
          ? style.bgSpec?.dusk || { top: "#FFE4E6", bottom: "#FECDD3" }
          : style.bgSpec?.paper || { top: "#FFF3D1", bottom: "#FDE68A" };
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, spec.top);
    grad.addColorStop(1, spec.bottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Dynamic rotating comic sunburst wedges
    const cx = w * 0.5;
    const cy = h * 0.44;
    const maxR = Math.hypot(w, h);
    const rayCount = 16;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(t * 0.08);
    for (let i = 0; i < rayCount; i++) {
      const a0 = (i / rayCount) * Math.PI * 2;
      const a1 = a0 + (Math.PI * 2) / (rayCount * 2);
      ctx.fillStyle =
        i % 2 === 0
          ? mood === "night"
            ? `${accent}22`
            : `${accent}18`
          : mood === "night"
            ? `${style.secondaryColor}18`
            : "rgba(255,255,255,0.32)";
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a0) * maxR, Math.sin(a0) * maxR);
      ctx.lineTo(Math.cos(a1) * maxR, Math.sin(a1) * maxR);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Comic frame border
    const pad = Math.min(w, h) * 0.025;
    ctx.strokeStyle = mood === "night" ? accent : style.inkColor;
    ctx.lineWidth = Math.max(3, Math.min(w, h) * 0.005);
    ctx.strokeRect(pad, pad, w - pad * 2, h - pad * 2);
    ctx.restore();
  } else if (style.pattern === "paper_grain") {
    const mood = resolveEffectiveMood(style, scene, sceneIndex);
    if (mood === "night" && style.bgSpec?.night) {
      const ng = ctx.createLinearGradient(0, 0, 0, h);
      ng.addColorStop(0, style.bgSpec.night.top);
      ng.addColorStop(1, style.bgSpec.night.bottom);
      ctx.fillStyle = ng;
      ctx.fillRect(0, 0, w, h);
    } else if (mood === "dusk" && style.bgSpec?.dusk) {
      const dg = ctx.createLinearGradient(0, 0, 0, h);
      dg.addColorStop(0, style.bgSpec.dusk.top);
      dg.addColorStop(1, style.bgSpec.dusk.bottom);
      ctx.fillStyle = dg;
      ctx.fillRect(0, 0, w, h);
    }
    const rad = ctx.createRadialGradient(w * 0.85, h * 0.12, 10, w * 0.85, h * 0.12, w * 0.7);
    rad.addColorStop(0, `${accent}1A`);
    rad.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = rad;
    ctx.fillRect(0, 0, w, h);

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

    const pad = Math.min(w, h) * 0.024;
    ctx.strokeStyle = "rgba(246, 245, 236, 0.24)";
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 6]);
    ctx.strokeRect(pad, pad, w - pad * 2, h - pad * 2);
    ctx.setLineDash([]);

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
    const pad = Math.min(w, h) * 0.022;
    ctx.strokeStyle = style.inkColor;
    ctx.lineWidth = Math.max(3, Math.min(w, h) * 0.005);
    ctx.strokeRect(pad, pad, w - pad * 2, h - pad * 2);
    ctx.restore();
  } else if (style.pattern === "editorial_lines") {
    ctx.save();
    const pad = w * 0.06;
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

    ctx.strokeStyle = "rgba(28, 25, 23, 0.08)";
    ctx.beginPath();
    ctx.moveTo(w / 2, h * 0.11);
    ctx.lineTo(w / 2, h * 0.92);
    ctx.stroke();

    ctx.strokeStyle = "rgba(28, 25, 23, 0.35)";
    ctx.beginPath();
    ctx.moveTo(pad, h * 0.935);
    ctx.lineTo(w - pad, h * 0.935);
    ctx.stroke();
    ctx.restore();
  } else if (style.pattern === "watercolor_wash") {
    ctx.save();
    const washes = [
      { x: w * 0.22, y: h * 0.2, r: w * 0.55, col: `${accent}26` },
      { x: w * 0.82, y: h * 0.36, r: w * 0.48, col: `${style.secondaryColor}24` },
      { x: w * 0.32, y: h * 0.82, r: w * 0.52, col: `${accent}1E` },
    ];
    washes.forEach((b, idx) => {
      const dx = Math.sin(t * 0.45 + idx * 1.4) * (w * 0.02);
      const dy = Math.cos(t * 0.35 + idx) * (h * 0.015);
      const grad = ctx.createRadialGradient(b.x + dx, b.y + dy, b.r * 0.08, b.x + dx, b.y + dy, b.r);
      grad.addColorStop(0, b.col);
      grad.addColorStop(0.7, b.col);
      grad.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(b.x + dx, b.y + dy, b.r, 0, Math.PI * 2);
      ctx.fill();
    });
    // Subtle paper speckles
    ctx.fillStyle = "rgba(95, 82, 62, 0.06)";
    for (let i = 0; i < 24; i++) {
      const fx = ((i * 89 + 17) % 94 + 3) * (w / 100);
      const fy = ((i * 143 + 31) % 92 + 4) * (h / 100);
      ctx.fillRect(fx, fy, 3, 2);
    }
    ctx.restore();
  } else if (style.pattern === "pixel_arcade") {
    ctx.save();
    const cell = Math.max(16, Math.round(w * 0.06));
    ctx.strokeStyle = "rgba(165, 180, 252, 0.08)";
    ctx.lineWidth = 1;
    for (let x = 0; x < w; x += cell) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y < h; y += cell) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    // Twinkling retro pixel stars
    const pxSize = Math.max(4, Math.round(w * 0.014));
    for (let i = 0; i < 14; i++) {
      const sx = Math.floor(((i * 67 + 13) % 90 + 5) * (w / 100) / pxSize) * pxSize;
      const sy = Math.floor(((i * 123 + 23) % 86 + 7) * (h / 100) / pxSize) * pxSize;
      const blink = Math.sin(t * 3.5 + i * 1.1) > 0 ? 0.8 : 0.25;
      ctx.fillStyle = i % 3 === 0 ? accent : i % 3 === 1 ? style.secondaryColor : "#FFFFFF";
      ctx.globalAlpha = blink * 0.65;
      ctx.fillRect(sx, sy, pxSize, pxSize);
    }
    ctx.restore();
  } else if (style.pattern === "pixel_dither_lab") {
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    const scale = Math.max(4, Math.round(w / 180));
    const bayer4 = [
      0, 8, 2, 10,
      12, 4, 14, 6,
      3, 11, 1, 9,
      15, 7, 13, 5,
    ];
    // Deep night base (#1E1B33)
    ctx.fillStyle = "#1E1B33";
    ctx.fillRect(0, 0, w, h);

    // Subtle 4x4 Bayer ordered dithering sky band & floor band (stepped at 12fps)
    const st = Math.floor(t * 12) / 12;
    const cols = Math.ceil(w / scale);
    const bandTopRows = Math.ceil((h * 0.22) / scale);
    ctx.fillStyle = "#141020";
    for (let gy = 0; gy < bandTopRows; gy++) {
      const k = 1 - gy / Math.max(1, bandTopRows);
      for (let gx = 0; gx < cols; gx++) {
        const thresh = (bayer4[(gy & 3) * 4 + (gx & 3)] + 0.5) / 16;
        if (k * 0.85 > thresh) {
          ctx.fillRect(gx * scale, gy * scale, scale, scale);
        }
      }
    }

    // Wainscot horizon & warm amber/cyan Bayer lab glow halos
    const horizonY = Math.floor((h * 0.72) / scale) * scale;
    ctx.fillStyle = "#2F2C4D";
    ctx.fillRect(0, horizonY, w, h - horizonY);
    ctx.fillStyle = "#141020";
    ctx.fillRect(0, horizonY, w, scale);

    const drawBayerHalo = (cx: number, cy: number, radiusPx: number, hex: string) => {
      const rCells = Math.ceil(radiusPx / scale);
      const cxCell = Math.round(cx / scale);
      const cyCell = Math.round(cy / scale);
      ctx.fillStyle = hex;
      for (let dy = -rCells; dy <= rCells; dy++) {
        for (let dx = -rCells; dx <= rCells; dx++) {
          const d = Math.hypot(dx, dy) / Math.max(1, rCells);
          if (d >= 1) continue;
          const gx = cxCell + dx;
          const gy = cyCell + dy;
          const prob = (1 - d) * 0.42;
          const thresh = (bayer4[(gy & 3) * 4 + (gx & 3)] + 0.5) / 16;
          if (prob > thresh) {
            ctx.fillRect(gx * scale, gy * scale, scale, scale);
          }
        }
      }
    };
    drawBayerHalo(w * 0.18, h * 0.26, w * 0.28, accent || "#FFB84D");
    drawBayerHalo(w * 0.82, h * 0.62, w * 0.3, style.secondaryColor || "#4DD2FF");

    // Twinkling 12fps pixel stars with 1px outline-feel cross
    const frameTick = Math.floor(st * 12);
    for (let i = 0; i < 12; i++) {
      const sx = Math.floor((((i * 71 + 17) % 88 + 6) * (w / 100)) / scale) * scale;
      const sy = Math.floor((((i * 119 + 19) % 72 + 6) * (h / 100)) / scale) * scale;
      const blink = (frameTick + i * 2) % 8 < 4;
      ctx.fillStyle = i % 3 === 0 ? "#FFE875" : i % 3 === 1 ? "#4DD2FF" : "#F5F7FF";
      ctx.fillRect(sx, sy, scale, scale);
      if (blink) {
        ctx.fillRect(sx - scale, sy, scale, scale);
        ctx.fillRect(sx + scale, sy, scale, scale);
        ctx.fillRect(sx, sy - scale, scale, scale);
        ctx.fillRect(sx, sy + scale, scale, scale);
      }
    }
    ctx.restore();
  } else if (style.pattern === "mixed_media_collage") {
    ctx.save();
    const mood = resolveEffectiveMood(style, scene, sceneIndex);
    const spec =
      mood === "night"
        ? style.bgSpec?.night || { top: "#243630", bottom: "#141A16" }
        : mood === "dusk"
          ? style.bgSpec?.dusk || { top: "#F2E6CC", bottom: "#B8A995" }
          : style.bgSpec?.paper || { top: "#88BDD4", bottom: "#F2E6CC" };
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, spec.top);
    sky.addColorStop(1, spec.bottom);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Torn-edge paper band near bottom & fibrous specks
    const bandY = h * 0.72;
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(0, bandY);
    for (let x = 0; x <= w; x += Math.max(18, Math.round(w * 0.04))) {
      const jag = Math.sin(x * 0.13 + sceneIndex) * 7 + Math.cos(x * 0.37) * 4;
      ctx.lineTo(x, bandY + jag);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.strokeStyle = "#FAF6EC";
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.fillStyle = mood === "night" ? "#2E4A3E" : "#4D8055";
    ctx.globalAlpha = 0.28;
    ctx.fill();

    // Subtle cream masking tape corner strips + construction paper speckles
    ctx.globalAlpha = 0.75;
    ctx.save();
    ctx.translate(w * 0.11, h * 0.08);
    ctx.rotate(-0.45);
    ctx.fillStyle = "rgba(238, 226, 186, 0.72)";
    ctx.fillRect(-34, -9, 68, 18);
    ctx.restore();

    ctx.globalAlpha = 0.14;
    ctx.fillStyle = mood === "night" ? "#FAF6EC" : "#24201B";
    for (let i = 0; i < 24; i++) {
      const sx = ((i * 83 + 17) % 94 + 3) * (w / 100);
      const sy = ((i * 149 + 31) % 92 + 4) * (h / 100);
      ctx.fillRect(sx, sy, 3, 2);
    }
    ctx.restore();
  } else if (style.pattern === "isometric_edu_3d") {
    ctx.save();
    const mood = resolveEffectiveMood(style, scene, sceneIndex);
    const spec =
      mood === "night"
        ? style.bgSpec?.night || { top: "#262247", bottom: "#17152B" }
        : mood === "dusk"
          ? style.bgSpec?.dusk || { top: "#746D99", bottom: "#948CB8" }
          : style.bgSpec?.paper || { top: "#C9AD82", bottom: "#DFC6A1" };
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, spec.top);
    grad.addColorStop(1, spec.bottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle isometric diamond grid lines
    ctx.strokeStyle = mood === "night" ? "rgba(186, 230, 253, 0.08)" : "rgba(30, 34, 75, 0.07)";
    ctx.lineWidth = 1.2;
    const step = Math.max(48, Math.round(w * 0.12));
    for (let offset = -h; offset < w + h; offset += step) {
      ctx.beginPath();
      ctx.moveTo(offset, 0);
      ctx.lineTo(offset + h * 1.4, h);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(offset, h);
      ctx.lineTo(offset + h * 1.4, 0);
      ctx.stroke();
    }

    // Subtle isometric ground stage diamond glow
    ctx.fillStyle = mood === "night" ? "rgba(69, 64, 115, 0.45)" : "rgba(255, 255, 255, 0.16)";
    ctx.beginPath();
    ctx.moveTo(w * 0.5, h * 0.46);
    ctx.lineTo(w * 0.9, h * 0.62);
    ctx.lineTo(w * 0.5, h * 0.78);
    ctx.lineTo(w * 0.1, h * 0.62);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  } else if (isCustomEngineStyle(style)) {
    const mood = resolveEffectiveMood(style, scene, sceneIndex);
    renderCustomStyleBackground(ctx, w, h, style.pattern, mood, t);
  } else if (style.pattern === "cel_speedlines") {
    ctx.save();
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, "#161B33");
    sky.addColorStop(0.55, "#26234F");
    sky.addColorStop(1, "#121528");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Subtle radial anime action rays from top-right focus
    const cx = w * 0.85;
    const cy = h * 0.16;
    ctx.strokeStyle = `${style.secondaryColor}24`;
    ctx.lineWidth = 2;
    for (let i = 0; i < 18; i++) {
      const ang = (i / 18) * Math.PI * 0.85 + Math.PI * 0.55 + Math.sin(t * 0.8 + i) * 0.01;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang) * (w * 0.12), cy + Math.sin(ang) * (w * 0.12));
      ctx.lineTo(cx + Math.cos(ang) * (h * 1.25), cy + Math.sin(ang) * (h * 1.25));
      ctx.stroke();
    }
    // Floating cel sparkle motes
    for (let i = 0; i < 8; i++) {
      const mx = ((i * 91 + 19) % 88 + 6) * (w / 100);
      const my = (((i * 137 + t * 24) % 92) + 4) * (h / 100);
      ctx.fillStyle = i % 2 === 0 ? accent : style.secondaryColor;
      ctx.globalAlpha = 0.45;
      ctx.beginPath();
      ctx.arc(mx, my, 4 + (i % 3), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  } else if (style.pattern === "ukiyoe_scroll") {
    ctx.save();
    // Bokashi indigo sky gradient at top of scroll
    const bokashi = ctx.createLinearGradient(0, 0, 0, h * 0.34);
    bokashi.addColorStop(0, `${style.secondaryColor}45`);
    bokashi.addColorStop(1, "rgba(239, 229, 207, 0)");
    ctx.fillStyle = bokashi;
    ctx.fillRect(0, 0, w, h * 0.34);

    // Classic Mt. / Wave woodblock arcs at bottom
    ctx.strokeStyle = `${style.secondaryColor}3A`;
    ctx.lineWidth = Math.max(2, w * 0.006);
    for (let row = 0; row < 3; row++) {
      ctx.beginPath();
      const baseY = h * (0.83 + row * 0.045);
      for (let x = 0; x <= w; x += 14) {
        const y = baseY - Math.abs(Math.sin(x * 0.025 + row + t * 0.6)) * (h * 0.022);
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    // Crimson Hanko seal block in corner
    const seal = Math.max(18, Math.round(w * 0.048));
    ctx.fillStyle = `${accent}AA`;
    ctx.fillRect(w * 0.87, h * 0.11, seal, seal);
    ctx.restore();
  } else if (style.pattern === "wayang_siluet") {
    ctx.save();
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, "#1D0C08");
    bg.addColorStop(0.55, "#3E1B10");
    bg.addColorStop(1, "#180A06");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Warm blencong lantern glow behind center
    const glow = ctx.createRadialGradient(w * 0.5, h * 0.44, 10, w * 0.5, h * 0.44, w * 0.72);
    glow.addColorStop(0, `${accent}3D`);
    glow.addColorStop(1, "rgba(24, 10, 6, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    // Layered gunungan silhouette at bottom
    ctx.fillStyle = "rgba(18, 7, 4, 0.75)";
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(0, h * 0.85);
    ctx.quadraticCurveTo(w * 0.25, h * 0.78, w * 0.5, h * 0.72);
    ctx.quadraticCurveTo(w * 0.75, h * 0.78, w, h * 0.85);
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = `${accent}66`;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  } else if (style.pattern === "vintage_film") {
    ctx.save();
    // Vignette radial darkening
    const vig = ctx.createRadialGradient(w * 0.5, h * 0.5, w * 0.28, w * 0.5, h * 0.5, Math.max(w, h) * 0.75);
    vig.addColorStop(0, "rgba(239, 228, 206, 0)");
    vig.addColorStop(1, "rgba(30, 27, 24, 0.26)");
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);

    // Subtle film sprocket edges on left & right
    const sprW = Math.max(8, Math.round(w * 0.025));
    const sprH = Math.max(10, Math.round(h * 0.018));
    ctx.fillStyle = "rgba(30, 27, 24, 0.22)";
    for (let y = sprH; y < h; y += sprH * 2.4) {
      ctx.fillRect(w * 0.016, y, sprW, sprH);
      ctx.fillRect(w - w * 0.016 - sprW, y, sprW, sprH);
    }
    // Subtle vertical scratch line flicker
    const scratchX = w * (0.2 + ((Math.floor(t * 6) * 37) % 60) / 100);
    ctx.strokeStyle = "rgba(30, 27, 24, 0.09)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(scratchX, 0);
    ctx.lineTo(scratchX + 2, h);
    ctx.stroke();
    ctx.restore();
  } else if (style.pattern === "crayon_pastel") {
    ctx.save();
    const mood = resolveEffectiveMood(style, scene, sceneIndex);
    if (mood === "night" && style.bgSpec?.night) {
      const ng = ctx.createLinearGradient(0, 0, 0, h);
      ng.addColorStop(0, style.bgSpec.night.top);
      ng.addColorStop(1, style.bgSpec.night.bottom);
      ctx.fillStyle = ng;
      ctx.fillRect(0, 0, w, h);
    } else if (mood === "dusk" && style.bgSpec?.dusk) {
      const dg = ctx.createLinearGradient(0, 0, 0, h);
      dg.addColorStop(0, style.bgSpec.dusk.top);
      dg.addColorStop(1, style.bgSpec.dusk.bottom);
      ctx.fillStyle = dg;
      ctx.fillRect(0, 0, w, h);
    }
    // Playful wax crayon loops & arcs
    ctx.lineCap = "round";
    ctx.lineWidth = Math.max(8, w * 0.028);
    ctx.strokeStyle = `${style.secondaryColor}2E`;
    ctx.beginPath();
    ctx.arc(w * 0.12, h * 0.16, w * 0.18, 0.1, Math.PI * 1.15);
    ctx.stroke();

    ctx.strokeStyle = `${accent}30`;
    ctx.beginPath();
    ctx.arc(w * 0.9, h * 0.84, w * 0.2, Math.PI * 0.9, Math.PI * 1.9);
    ctx.stroke();

    ctx.fillStyle = "rgba(74, 222, 128, 0.22)";
    ctx.beginPath();
    ctx.arc(w * 0.86, h * 0.14, w * 0.055, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (style.pattern === "paper_lightbox") {
    ctx.save();
    // Backlit concentric glowing depth paper arches
    const cx = w * 0.5;
    const cy = h * 0.46;
    const layers = [
      { r: Math.max(w, h) * 0.56, col: "#14273D" },
      { r: Math.max(w, h) * 0.44, col: "#1C3552" },
      { r: Math.max(w, h) * 0.32, col: "#25466B" },
    ];
    layers.forEach((ly, idx) => {
      ctx.shadowColor = "rgba(0,0,0,0.45)";
      ctx.shadowBlur = 24;
      ctx.fillStyle = ly.col;
      ctx.beginPath();
      ctx.arc(cx, cy + idx * 12, ly.r, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.shadowColor = "transparent";
    const core = ctx.createRadialGradient(cx, cy, 8, cx, cy, w * 0.46);
    core.addColorStop(0, `${accent}48`);
    core.addColorStop(1, "rgba(253, 230, 138, 0)");
    ctx.fillStyle = core;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  } else if (style.pattern === "notebook_sketch") {
    ctx.save();
    // Ruled notebook lines
    const gap = Math.max(20, Math.round(h * 0.042));
    ctx.strokeStyle = "rgba(148, 163, 184, 0.24)";
    ctx.lineWidth = 1;
    for (let y = gap * 2; y < h; y += gap) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    // Red left margin rule
    ctx.strokeStyle = "rgba(239, 68, 68, 0.35)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(w * 0.11, 0);
    ctx.lineTo(w * 0.11, h);
    ctx.stroke();

    // Soft highlighter marker swipe
    ctx.fillStyle = `${style.secondaryColor}2E`;
    ctx.fillRect(w * 0.15, h * 0.13, w * 0.34, gap * 0.65);
    ctx.restore();
  } else if (style.pattern === "docu_noir") {
    ctx.save();
    // Subtle dark editorial crosshairs & cinematic letterbox tick marks
    ctx.strokeStyle = "rgba(244, 244, 245, 0.06)";
    ctx.lineWidth = 1;
    const step = Math.round(w * 0.12);
    for (let x = step; x < w; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    // Red/amber documentary accent bar at top edge
    ctx.fillStyle = accent;
    ctx.fillRect(w * 0.06, h * 0.032, w * 0.12, Math.max(3, h * 0.004));
    ctx.strokeStyle = "rgba(245, 158, 11, 0.28)";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(w * 0.035, h * 0.025, w * 0.93, h * 0.95);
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
  if (style.strokeStyle === "ripped_paper") {
    drawPaperPiece(
      ctx,
      () => traceRippedRectPath(ctx, x, y, w, h, Math.round(x + y) % 19, Math.min(5.5, Math.min(w, h) * 0.02)),
      style.surfaceColor,
      "rgba(255, 250, 235, 0.72)",
      0.18
    );
    drawPaperFoldCrease(ctx, x + w / 2, y + h / 2, w, h);
  } else if (style.strokeStyle === "cutout_shadow") {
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
  } else if (style.strokeStyle === "pixel_box") {
    const px = Math.max(4, Math.round(w * 0.014));
    ctx.fillStyle = "#080614";
    ctx.fillRect(x + px, y + px, w, h);
    ctx.fillStyle = style.surfaceColor;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = style.inkColor;
    ctx.lineWidth = Math.max(3, px * 0.6);
    ctx.strokeRect(x, y, w, h);
    ctx.strokeStyle = accent;
    ctx.lineWidth = Math.max(2, px * 0.35);
    ctx.strokeRect(x + px * 1.4, y + px * 1.4, w - px * 2.8, h - px * 2.8);
  } else if (style.strokeStyle === "woodblock_frame") {
    ctx.shadowColor = "rgba(0, 0, 0, 0.16)";
    ctx.shadowBlur = 16;
    ctx.shadowOffsetY = 6;
    ctx.fillStyle = style.surfaceColor;
    ctx.fillRect(x, y, w, h);
    ctx.shadowColor = "transparent";
    ctx.strokeStyle = style.inkColor;
    ctx.lineWidth = 3;
    ctx.strokeRect(x, y, w, h);
    const inset = Math.max(6, Math.round(w * 0.018));
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.6;
    ctx.strokeRect(x + inset, y + inset, w - inset * 2, h - inset * 2);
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
  if (data.hideChrome) return;
  const padX = w * 0.07;
  const topY = h * 0.055;
  const fontSize = Math.max(15, Math.round(Math.min(w, h) * 0.027));

  ctx.save();
  ctx.font = `700 ${fontSize}px ${
    data.style.strokeStyle === "ripped_paper" ? `"Space Mono", monospace` : `"Plus Jakarta Sans", sans-serif`
  }`;
  ctx.fillStyle = data.style.mutedColor;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  const brandLabel = typeof data.brandName === "string" ? data.brandName.trim() : "";
  if (brandLabel) {
    ctx.fillText(brandLabel, padX, topY);
  }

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

function drawSpeakerBadge(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  data: RenderContextData,
  subBottomY: number | null
) {
  if (data.hideChrome) return;
  const label = typeof data.speakerLabel === "string" ? data.speakerLabel.trim() : "";
  if (!label) return;

  const minDim = Math.min(w, h);
  const fontSize = Math.max(11, Math.round(minDim * 0.025));
  const isRtl = isRtlText(label);

  ctx.save();
  ctx.direction = isRtl ? "rtl" : "ltr";
  const baseFont = `700 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
  ctx.font = isRtl ? applyArabicFontFallback(baseFont, false) : baseFont;
  ctx.textBaseline = "middle";

  const maxBadgeTextW = w * 0.72;
  let displayText = label;
  if (ctx.measureText(displayText).width > maxBadgeTextW) {
    while (displayText.length > 4 && ctx.measureText(`${displayText}…`).width > maxBadgeTextW) {
      displayText = displayText.slice(0, -1).trimEnd();
    }
    displayText = `${displayText}…`;
  }

  const textW = ctx.measureText(displayText).width;
  const padX = Math.max(11, Math.round(fontSize * 0.85));
  const padY = Math.max(5, Math.round(fontSize * 0.42));
  const iconR = Math.max(3, fontSize * 0.24);
  const iconGap = Math.max(6, fontSize * 0.48);
  const pillW = textW + padX * 2 + iconR * 2 + iconGap;
  const pillH = fontSize + padY * 2 + (isRtl ? 4 : 0);

  const safeBottomMargin = Math.max(12, Math.round(minDim * 0.024));
  const defaultY = h - safeBottomMargin - pillH / 2;
  let centerY = defaultY;
  if (subBottomY !== null) {
    const gapBelowSub = Math.max(8, Math.round(minDim * 0.016));
    const preferredY = subBottomY + gapBelowSub + pillH / 2;
    centerY = Math.min(defaultY, preferredY);
    // If subtitle is near top/center, still keep speaker watermark elegantly near bottom
    if (subBottomY < h * 0.6) {
      centerY = defaultY;
    }
  }

  const pillX = w / 2 - pillW / 2;
  const pillY = centerY - pillH / 2;

  ctx.fillStyle = "rgba(6, 9, 19, 0.76)";
  drawRoundedRect(ctx, pillX, pillY, pillW, pillH, pillH / 2);
  ctx.fill();

  ctx.strokeStyle = `${data.accentColor || "#00f0ff"}66`;
  ctx.lineWidth = 1.25;
  ctx.stroke();

  // Tiny microphone / broadcast emblem circle
  const iconCenterX = isRtl
    ? pillX + pillW - padX - iconR
    : pillX + padX + iconR;
  ctx.fillStyle = data.accentColor || "#00f0ff";
  ctx.beginPath();
  ctx.arc(iconCenterX, centerY, iconR, 0, Math.PI * 2);
  ctx.fill();

  // Subtle concentric mic ring
  ctx.strokeStyle = `${data.accentColor || "#00f0ff"}55`;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(iconCenterX, centerY, iconR + 2.5, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = "rgba(248, 250, 252, 0.94)";
  ctx.textAlign = isRtl ? "right" : "left";
  const textX = isRtl
    ? iconCenterX - iconR - iconGap
    : iconCenterX + iconR + iconGap;
  ctx.fillText(displayText, textX, centerY + 0.5);

  ctx.restore();
}

function getSpeakerAccentColor(name: string): string {
  const palette = ["#38BDF8", "#F472B6", "#FACC15", "#34D399", "#FB923C", "#A78BFA", "#2DD4BF"];
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) | 0;
  }
  return palette[Math.abs(hash) % palette.length];
}

function drawCharacterSpeakerPill(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  data: RenderContextData
) {
  if (data.hideChrome || data.subtitleStyle === "off") return;
  const rawSpeaker = typeof data.scene?.speakerName === "string" ? data.scene.speakerName.trim() : "";
  if (!rawSpeaker) return;

  const minDim = Math.min(w, h);
  const pos = data.subtitlePosition || "bottom";
  const isTop = pos.startsWith("top");
  const isCenterY = pos.startsWith("center");
  const isLeft = pos.endsWith("_left");
  const isRight = pos.endsWith("_right");
  const hasPersistentBadge = Boolean(typeof data.speakerLabel === "string" && data.speakerLabel.trim());
  const subScale = Math.max(0.7, Math.min(1.4, data.subtitleScale ?? 1));
  const subCenterY = isTop ? h * 0.14 : isCenterY ? h * 0.5 : hasPersistentBadge ? h * 0.822 : h * 0.875;

  const fontSize = Math.max(12, Math.round(minDim * 0.028));
  const displayName = rawSpeaker.toUpperCase();
  const color = getSpeakerAccentColor(rawSpeaker.toLowerCase());

  ctx.save();
  ctx.font = `900 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
  ctx.textBaseline = "middle";
  const textW = ctx.measureText(displayName).width;
  const padX = Math.max(12, Math.round(fontSize * 0.78));
  const padY = Math.max(5, Math.round(fontSize * 0.34));
  const dotR = Math.max(3.5, fontSize * 0.24);
  const gap = Math.max(6, fontSize * 0.42);
  const pillW = textW + padX * 2 + dotR * 2 + gap;
  const pillH = fontSize + padY * 2;

  const offsetAbove = Math.max(36, Math.round(minDim * 0.068 * subScale));
  const pillCenterY = isTop
    ? Math.max(pillH / 2 + 10, subCenterY - Math.round(minDim * 0.056 * subScale))
    : Math.max(pillH / 2 + 10, subCenterY - offsetAbove);
  const pillX = isLeft
    ? w * 0.08
    : isRight
      ? w * 0.92 - pillW
      : w / 2 - pillW / 2;
  const pillY = pillCenterY - pillH / 2;

  ctx.fillStyle = "rgba(8, 12, 24, 0.88)";
  drawRoundedRect(ctx, pillX, pillY, pillW, pillH, pillH / 2);
  ctx.fill();

  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(pillX + padX + dotR, pillCenterY, dotR, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#F8FAFC";
  ctx.textAlign = "left";
  ctx.fillText(displayName, pillX + padX + dotR * 2 + gap, pillCenterY + 0.5);
  ctx.restore();
}

function drawSubtitles(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  data: RenderContextData
) {
  drawCharacterSpeakerPill(ctx, w, h, data);
  const subBottomY = renderSubtitleBody(ctx, w, h, data);
  drawSpeakerBadge(ctx, w, h, data, subBottomY);
}

function renderSubtitleBody(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  data: RenderContextData
): number | null {
  const rawNarasi = typeof data.scene?.narasi === "string" ? data.scene.narasi.trim() : "";
  const narasi = rawNarasi
    .replace(/\((?:mendesah|tertawa|berbisik|sedih|batuk|marah|ngos-ngosan|jeda)\)/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (data.hideChrome || data.subtitleStyle === "off" || !narasi) return null;

  const words = narasi.split(/\s+/).filter(Boolean);
  const chunkSize = w < h ? 5 : 8;
  // Split into script-homogeneous chunks so Latin (LTR) and Arabic (RTL) never collide on one line
  const chunks: { words: string[]; script: "rtl" | "ltr" }[] = [];
  let currentWords: string[] = [];
  let currentScript: "rtl" | "ltr" | null = null;
  for (const word of words) {
    const ws = getWordScript(word);
    const shouldBreakForScript =
      ws !== "neutral" && currentScript !== null && ws !== currentScript && currentWords.length > 0;
    if (shouldBreakForScript || currentWords.length >= chunkSize) {
      chunks.push({ words: currentWords, script: currentScript || "ltr" });
      currentWords = [];
      currentScript = null;
    }
    currentWords.push(word);
    if (ws !== "neutral" && currentScript === null) {
      currentScript = ws;
    }
  }
  if (currentWords.length > 0) {
    chunks.push({ words: currentWords, script: currentScript || "ltr" });
  }
  if (chunks.length === 0) return null;

  // Balance trailing 1-word orphan chunk (e.g. [5, 5, 1] -> [5, 3, 3])
  if (chunks.length >= 2) {
    const last = chunks[chunks.length - 1];
    const prev = chunks[chunks.length - 2];
    if (last.words.length === 1 && prev.words.length >= 4 && prev.script === last.script) {
      const combined = [...prev.words, ...last.words];
      const splitIdx = Math.ceil(combined.length / 2);
      prev.words = combined.slice(0, splitIdx);
      last.words = combined.slice(splitIdx);
    }
  }

  const safeProgress = clamp01(Number.isFinite(data.progress) ? data.progress : 0);
  const totalWordCount = Math.max(1, words.length);
  const sceneDur = Math.max(0.5, Number(data.scene?.durationSec) || 4);
  // 75ms perceptual broadcast lead compensates for eye-read + WebGL/Canvas blit latency
  const SUBTITLE_LEAD_SEC = 0.075;
  const localSec = Math.min(sceneDur, safeProgress * sceneDur + SUBTITLE_LEAD_SEC);
  const wordTimings = data.scene ? computeSceneWordTimings(data.scene) : [];

  let targetWordPos = Math.min(totalWordCount - 0.0001, (localSec / sceneDur) * totalWordCount);
  if (wordTimings.length === words.length && wordTimings.length > 0) {
    const firstAt = wordTimings[0].at;
    const lastEnd = wordTimings[wordTimings.length - 1].end;
    if (localSec <= firstAt) {
      targetWordPos = 0;
    } else if (localSec >= lastEnd) {
      targetWordPos = totalWordCount - 0.0001;
    } else {
      for (let i = 0; i < wordTimings.length; i++) {
        const wt = wordTimings[i];
        const nextWt = wordTimings[i + 1];
        if (localSec < wt.end) {
          const span = Math.max(0.02, wt.end - wt.at);
          targetWordPos = i + clamp01((localSec - wt.at) / span);
          break;
        }
        // During silence/breath gap between words, hold cleanly on the word just finished
        if (!nextWt || localSec < nextWt.at) {
          targetWordPos = i + 0.99;
          break;
        }
      }
    }
    targetWordPos = Math.max(0, Math.min(totalWordCount - 0.0001, targetWordPos));
  }

  let runningWords = 0;
  let activeIdx = 0;
  let chunkProgress = 0;
  for (let i = 0; i < chunks.length; i++) {
    const len = chunks[i].words.length;
    if (targetWordPos < runningWords + len || i === chunks.length - 1) {
      activeIdx = i;
      chunkProgress = clamp01((targetWordPos - runningWords) / Math.max(1, len));
      break;
    }
    runningWords += len;
  }
  const activeChunk = chunks[activeIdx];
  const activeText = activeChunk ? activeChunk.words.join(" ") : "";

  const minDim = Math.min(w, h);
  const maxW = w * 0.84;

  const hasSpeaker = Boolean(typeof data.speakerLabel === "string" && data.speakerLabel.trim());
  const pos = data.subtitlePosition || "bottom";
  const isTop = pos.startsWith("top");
  const isCenterY = pos.startsWith("center");
  const centerY = isTop ? h * 0.14 : isCenterY ? h * 0.5 : hasSpeaker ? h * 0.822 : h * 0.875;
  const isLeft = pos.endsWith("_left");
  const isRight = pos.endsWith("_right");

  ctx.save();
  const isRtl = activeChunk ? activeChunk.script === "rtl" : isRtlText(activeText);
  ctx.direction = isRtl ? "rtl" : "ltr";

  const subScale = Math.max(0.7, Math.min(1.4, data.subtitleScale ?? 1));
  const effectiveSubStyle: SubtitleStyle =
    data.subtitleStyle === "ai_default" ? "kapsul_melayang" : data.subtitleStyle;

  if (effectiveSubStyle === "kinetic_slam") {
    const chunkWords = activeText.split(/\s+/).filter(Boolean);
    const wordFloat = chunkProgress * chunkWords.length;
    const activeWordIdx = Math.max(0, Math.min(chunkWords.length - 1, Math.floor(wordFloat)));
    const wordPhase = clamp01(wordFloat - activeWordIdx);
    const accent = data.accentColor || "#FACC15";
    const secondaryPop =
      data.style.isDark
        ? (accent.toLowerCase() === "#facc15" || accent.toLowerCase() === "#fde047" ? "#38BDF8" : "#FACC15")
        : "#0F172A";
    const cleanWhite = "#FFFFFF";
    const softOutline = data.style.isDark ? "rgba(6, 9, 19, 0.58)" : "rgba(15, 23, 42, 0.35)";

    const comicFont = (sz: number) => {
      const f = `400 ${Math.round(sz)}px "Luckiest Guy", "Baloo 2", "Plus Jakarta Sans", sans-serif`;
      return isRtl ? applyArabicFontFallback(`800 ${Math.round(sz)}px "Cairo", "Amiri", sans-serif`, false) : f;
    };

    const formatComicWord = (raw: string) => {
      if (isRtl) return raw;
      if (raw === "I" || raw === "i") return "i";
      return raw.toUpperCase();
    };

    const hashSeed = (str: string) => {
      let h = 2166136261;
      for (let i = 0; i < str.length; i++) {
        h ^= str.charCodeAt(i);
        h = Math.imul(h, 16777619);
      }
      return Math.abs(h);
    };

    // Organic hand-drawn tapered brush swoosh arc + trailing paint dots (matching video transitions)
    const drawBrushSwoosh = (
      cx: number,
      cy: number,
      radius: number,
      startAngle: number,
      sweepAngle: number,
      color: string,
      tRaw: number,
      maxThick: number
    ) => {
      const t = clamp01(tRaw);
      if (t <= 0.02 || t >= 0.995) return;
      const head = Math.min(1, t * 1.18);
      const tail = Math.max(0, (t - 0.16) * 1.15);
      const segs = 18;

      ctx.save();
      ctx.fillStyle = color;
      ctx.strokeStyle = color;
      ctx.lineCap = "round";

      for (let i = 0; i < segs; i++) {
        const f0 = i / segs;
        const f1 = (i + 1) / segs;
        const u0 = tail + (head - tail) * f0;
        const u1 = tail + (head - tail) * f1;
        const a0 = startAngle + sweepAngle * u0;
        const a1 = startAngle + sweepAngle * u1;
        // Taper tail -> plump belly near head -> rounded tip
        const taper = Math.sin(Math.pow(f0, 0.72) * Math.PI);
        const lw = Math.max(1.4, maxThick * taper * (1 - t * 0.28));
        ctx.lineWidth = lw;
        ctx.beginPath();
        ctx.arc(cx, cy, radius, a0, a1, sweepAngle < 0);
        ctx.stroke();
      }

      // 2 playful detached paint droplet ticks trailing behind the arc
      for (let d = 1; d <= 2; d++) {
        const uDot = tail - d * 0.095;
        if (uDot > -0.05 && uDot < 1) {
          const ad = startAngle + sweepAngle * uDot;
          const dx = cx + Math.cos(ad) * radius;
          const dy = cy + Math.sin(ad) * radius;
          const dr = Math.max(1.5, maxThick * (0.34 - d * 0.1) * (1 - t * 0.35));
          ctx.beginPath();
          ctx.arc(dx, dy, dr, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    };

    // Draw flat bold cutout word with per-letter playful bounce & tilt (Arabic keeps full connected word)
    const drawCutoutWord = (
      txt: string,
      x: number,
      y: number,
      sz: number,
      fillCol: string,
      align: CanvasTextAlign = "center",
      seedKey = txt,
      outlineAlpha = 1
    ) => {
      ctx.font = comicFont(sz);
      ctx.textBaseline = "middle";
      const strokeW = Math.max(1.5, sz * 0.055);
      const useOutline = outlineAlpha > 0.01;

      if (isRtl) {
        ctx.textAlign = align;
        ctx.lineJoin = "round";
        ctx.miterLimit = 2;
        if (useOutline) {
          ctx.save();
          ctx.globalAlpha *= outlineAlpha;
          ctx.strokeStyle = softOutline;
          ctx.lineWidth = strokeW * 2.1;
          ctx.strokeText(txt, x, y);
          ctx.restore();
        }
        ctx.fillStyle = fillCol;
        ctx.fillText(txt, x, y);
        return;
      }

      const chars = Array.from(txt);
      const baseW = ctx.measureText(txt).width;
      let cursor =
        align === "center" ? x - baseW / 2 : align === "right" ? x - baseW : x;
      const seed = hashSeed(seedKey);

      ctx.textAlign = "center";
      ctx.lineJoin = "round";
      ctx.miterLimit = 2;

      chars.forEach((ch, ci) => {
        const cw = ctx.measureText(ch).width;
        const cx = cursor + cw / 2;
        if (ch !== " ") {
          const s = (seed + ci * 97) % 100;
          const rot = ((s % 13) - 6) * 0.01; // playful ±3.4° hand-cut jitter
          const dy = (((s * 3) % 9) - 4) * sz * 0.012;
          const scY = 0.95 + ((s % 7) * 0.017);
          const scX = 0.96 + (((s * 5) % 6) * 0.014);

          ctx.save();
          ctx.translate(cx, y + dy);
          ctx.rotate(rot);
          ctx.scale(scX, scY);
          if (useOutline) {
            ctx.save();
            ctx.globalAlpha *= outlineAlpha;
            ctx.strokeStyle = softOutline;
            ctx.lineWidth = strokeW * 2.05;
            ctx.strokeText(ch, 0, 0);
            ctx.restore();
          }
          ctx.fillStyle = fillCol;
          ctx.fillText(ch, 0, 0);
          ctx.restore();
        }
        cursor += cw;
      });
    };

    const fitComicSize = (txt: string, desired: number, maxWLimit: number) => {
      let sz = Math.round(desired);
      ctx.font = comicFont(sz);
      const measured = ctx.measureText(txt).width;
      if (measured > maxWLimit && measured > 0) {
        sz = Math.max(16, Math.floor((sz * maxWLimit) / measured));
      }
      return sz;
    };

    // Subtle zoom-out zip at end of chunk matching reference transitions
    const exitP = clamp01((chunkProgress - 0.88) / 0.12);
    const exitScale = 1 - exitP * 0.1;
    const exitAlpha = 1 - exitP * 0.88;

    // CENTER MODE: 4 dynamic choreographies matching the reference video frames
    if (isCenterY && chunkWords.length >= 2) {
      const mode = activeIdx % 4;
      const sideSign = isRtl ? 1 : -1;
      let centerX = w / 2;
      if (isLeft) centerX = Math.max(minDim * 0.24, w * 0.34);
      else if (isRight) centerX = Math.min(w - minDim * 0.24, w * 0.66);

      const primaryLineCol = data.style.isDark ? cleanWhite : "#0F172A";
      const accentLineCol = accent;
      const contrastLineCol = data.style.isDark ? secondaryPop : accent;
      const swooshCol = data.style.isDark ? cleanWhite : accent;

      ctx.save();
      ctx.translate(centerX, centerY);
      ctx.scale(exitScale, exitScale);
      ctx.globalAlpha = exitAlpha;

      const splitAt = Math.max(1, Math.min(chunkWords.length - 1, Math.ceil(chunkWords.length * 0.52)));
      const firstHalf = chunkWords.slice(0, splitAt).map(formatComicWord).join(" ");
      const secondWords = chunkWords.slice(splitAt);
      const secondHalf = secondWords.map(formatComicWord).join(" ");

      let returnedBottom = centerY + minDim * 0.2;

      if (mode === 0 || mode === 1) {
        // Choreography 0 & 1 (frames 00:00–00:06 & 00:15–00:17):
        // First phrase pops horizontally, rotates 90° smoothly into vertical anchor column,
        // then remaining words stack tightly right beside it with sweeping comet swoosh!
        const pIntro = easeOutBack(clamp01(chunkProgress * 3.4));
        const pRot = easeOutCubic(clamp01((chunkProgress - 0.22) / 0.26));
        const maxAnchorSpan = Math.min(h * 0.44, minDim * 0.64);
        const anchorBaseSz = fitComicSize(firstHalf, minDim * 0.105 * subScale, maxAnchorSpan);
        const anchorSz = anchorBaseSz * (1 - 0.14 * pRot);
        const anchorFinalSz = anchorBaseSz * 0.86;
        const anchorAngle = sideSign * (Math.PI / 2) * pRot;

        // Build & pre-measure right-side stacked rows so the whole lockup stays tight & optically centered
        const stackedLines: string[] = [];
        if (mode === 0 && secondWords.length <= 3) {
          secondWords.forEach((sw) => stackedLines.push(formatComicWord(sw)));
        } else if (secondWords.length >= 3) {
          const mid = Math.ceil(secondWords.length / 2);
          stackedLines.push(secondWords.slice(0, mid).map(formatComicWord).join(" "));
          stackedLines.push(secondWords.slice(mid).map(formatComicWord).join(" "));
        } else {
          stackedLines.push(secondHalf);
        }

        const maxStackW = Math.max(120, w * 0.56);
        const measuredStack = stackedLines.map((lineTxt, rIdx) => {
          const lSz = fitComicSize(lineTxt, minDim * (rIdx === 1 ? 0.098 : 0.088) * subScale, maxStackW);
          ctx.font = comicFont(lSz);
          return { lineTxt, lSz, lw: ctx.measureText(lineTxt).width };
        });
        const widestStackW = Math.max(60, ...measuredStack.map((m) => m.lw));
        const anchorThick = anchorFinalSz * (isRtl ? 0.92 : 0.72);
        const tightGap = Math.max(8, Math.round(anchorFinalSz * 0.22));
        const totalCompW = anchorThick + tightGap + widestStackW;
        const anchorTargetX = isRtl
          ? totalCompW / 2 - anchorThick / 2
          : -totalCompW / 2 + anchorThick / 2;
        const stackTargetX = isRtl
          ? totalCompW / 2 - anchorThick - tightGap
          : -totalCompW / 2 + anchorThick + tightGap;
        const anchorX = anchorTargetX * pRot;

        // Curved comet swoosh during rotation
        drawBrushSwoosh(
          0,
          0,
          minDim * (mode === 0 ? 0.2 : 0.24),
          mode === 0 ? Math.PI * 0.2 : -Math.PI * 0.6,
          (mode === 0 ? -1 : 1) * sideSign * Math.PI * 1.15,
          swooshCol,
          clamp01((chunkProgress - 0.18) / 0.5),
          Math.max(5, minDim * 0.022)
        );

        // Second curved brush tail near bottom right when final word lands
        if (chunkProgress > 0.52) {
          drawBrushSwoosh(
            -sideSign * minDim * 0.06,
            minDim * 0.09,
            minDim * 0.14,
            Math.PI * 0.72,
            Math.PI * 0.85 * sideSign,
            accentLineCol,
            clamp01((chunkProgress - 0.52) / 0.4),
            Math.max(4, minDim * 0.017)
          );
        }

        // Rotating vertical anchor phrase
        ctx.save();
        ctx.translate(anchorX, 0);
        ctx.rotate(anchorAngle);
        ctx.scale(0.68 + 0.32 * pIntro, 0.68 + 0.32 * pIntro);
        drawCutoutWord(
          firstHalf,
          0,
          0,
          anchorSz,
          mode === 0 ? primaryLineCol : accentLineCol,
          "center",
          `anc-${activeIdx}`,
          0.55
        );
        ctx.restore();

        const rowStep = minDim * (isRtl ? 0.132 : 0.102) * subScale;
        const startY = -((measuredStack.length - 1) * rowStep) / 2;

        measuredStack.forEach((item, rIdx) => {
          const appearAt = 0.34 + rIdx * 0.15;
          const lp = clamp01((chunkProgress - appearAt) / 0.2);
          if (lp <= 0.01) return;
          const pop = easeOutBack(lp);
          const ly = startY + rIdx * rowStep;
          const slideX = (1 - easeOutCubic(lp)) * (-sideSign * minDim * 0.12);
          const rowColor =
            rIdx % 2 === 0 ? contrastLineCol : mode === 0 ? accentLineCol : primaryLineCol;

          ctx.save();
          ctx.translate(stackTargetX + slideX, ly);
          ctx.scale(0.62 + 0.38 * pop, 0.62 + 0.38 * pop);
          ctx.globalAlpha *= Math.min(1, lp * 2.5);
          drawCutoutWord(item.lineTxt, 0, 0, item.lSz, rowColor, isRtl ? "right" : "left", `stk-${activeIdx}-${rIdx}`, 0.55);
          ctx.restore();
        });

        returnedBottom = centerY + Math.max(minDim * 0.22, (measuredStack.length * rowStep) / 2 + minDim * 0.06);
      } else if (mode === 2) {
        // Choreography 2 (frames 00:08–00:10): Two-Row Bold Snap + Circular Paint Ring Swoosh
        drawBrushSwoosh(
          0,
          -minDim * 0.06,
          minDim * 0.16,
          -Math.PI * 0.65,
          Math.PI * 1.85,
          swooshCol,
          clamp01(chunkProgress / 0.45),
          Math.max(5, minDim * 0.02)
        );

        const pTop = easeOutBack(clamp01(chunkProgress * 3.2));
        const pBot = easeOutBack(clamp01((chunkProgress - 0.26) / 0.24));
        const topSz = fitComicSize(firstHalf, minDim * 0.095 * subScale, w * 0.84);
        const botSz = fitComicSize(secondHalf, minDim * 0.118 * subScale, w * 0.82);

        ctx.save();
        ctx.translate(0, -minDim * 0.055 * subScale);
        ctx.scale(0.6 + 0.4 * pTop, 0.6 + 0.4 * pTop);
        drawCutoutWord(firstHalf, 0, 0, topSz, primaryLineCol, "center", `r2t-${activeIdx}`, 0.58);
        ctx.restore();

        if (chunkProgress > 0.22) {
          ctx.save();
          ctx.translate(0, minDim * 0.062 * subScale);
          ctx.scale(1.38 - 0.38 * pBot, 1.38 - 0.38 * pBot);
          ctx.globalAlpha *= clamp01((chunkProgress - 0.22) / 0.12);
          drawCutoutWord(secondHalf, 0, 0, botSz, accentLineCol, "center", `r2b-${activeIdx}`, 0.58);
          ctx.restore();
        }
        returnedBottom = centerY + minDim * 0.16 * subScale;
      } else {
        // Choreography 3 (frames 00:11–00:14): Tilted Ladder Stack popping bottom-to-top / escalating sizes
        const tilt = isRtl ? 0.11 : -0.11;
        ctx.rotate(tilt);

        const ladderLines: string[] = [];
        const targetPerLine = chunkWords.length <= 3 ? 1 : 2;
        for (let i = 0; i < chunkWords.length; i += targetPerLine) {
          ladderLines.push(chunkWords.slice(i, i + targetPerLine).map(formatComicWord).join(" "));
        }

        const stepY = minDim * (isRtl ? 0.125 : 0.094) * subScale;
        const startY = -((ladderLines.length - 1) * stepY) / 2;

        ladderLines.forEach((ln, idx) => {
          const appearAt = idx * 0.16;
          const lp = clamp01((chunkProgress - appearAt) / 0.22);
          if (lp <= 0.01) return;
          const pop = easeOutBack(lp);
          const szScale = 0.088 + (idx === ladderLines.length - 1 ? 0.03 : (idx % 2) * 0.014);
          const sz = fitComicSize(ln, minDim * szScale * subScale, w * 0.78);
          const ly = startY + idx * stepY;
          const col = idx === ladderLines.length - 1 ? accentLineCol : idx % 2 === 1 ? contrastLineCol : primaryLineCol;

          ctx.save();
          ctx.translate(0, ly + (1 - easeOutCubic(lp)) * minDim * 0.06);
          ctx.scale(0.66 + 0.34 * pop, 0.66 + 0.34 * pop);
          ctx.globalAlpha *= Math.min(1, lp * 2.4);
          drawCutoutWord(ln, 0, 0, sz, col, "center", `lad-${activeIdx}-${idx}`, 0.58);
          ctx.restore();
        });

        drawBrushSwoosh(
          0,
          startY - minDim * 0.02,
          minDim * 0.22,
          Math.PI * 0.88,
          Math.PI * 0.55 * (isRtl ? -1 : 1),
          swooshCol,
          clamp01((chunkProgress - 0.12) / 0.55),
          Math.max(4, minDim * 0.016)
        );
        returnedBottom = centerY + (ladderLines.length * stepY) / 2 + minDim * 0.05;
      }

      ctx.restore();
      ctx.restore();
      return returnedBottom;
    }

    // BOTTOM / TOP MODE: stays cleanly positioned in bottom/top subtitle band with the exact Luckiest Guy comic cutout look!
    const fontSize = Math.max(19, Math.round(minDim * (isRtl ? 0.048 : 0.055) * subScale));
    ctx.font = comicFont(fontSize);
    ctx.textBaseline = "middle";

    const displayWords = chunkWords.map(formatComicWord);
    const spaceW = ctx.measureText(" ").width + (isRtl ? 8 : 6);
    const wordWidths = displayWords.map((w) => ctx.measureText(w).width);
    const maxLineW = maxW - 28;

    const linesOfWords: { word: string; idx: number; width: number }[][] = [];
    let currentLine: { word: string; idx: number; width: number }[] = [];
    let currentLineW = 0;

    displayWords.forEach((word, idx) => {
      const ww = wordWidths[idx];
      if (currentLine.length > 0 && currentLineW + spaceW + ww > maxLineW) {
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

    const lineH = fontSize * (isRtl ? 1.56 : 1.18);
    const widest = Math.max(
      140,
      ...linesOfWords.map((ln) => ln.reduce((s, item, i) => s + item.width + (i > 0 ? spaceW : 0), 0))
    );
    const boxW = Math.min(maxW, widest + 32);
    const boxH = linesOfWords.length * lineH + (isRtl ? 18 : 12);

    let centerX = w / 2;
    if (isLeft) centerX = Math.max(boxW / 2 + 24, w * 0.28);
    else if (isRight) centerX = Math.min(w - (boxW / 2 + 24), w * 0.72);

    ctx.translate(centerX, centerY);
    ctx.scale(exitScale, exitScale);
    ctx.globalAlpha = exitAlpha;

    // Gentle playful swoosh accent arc beneath the phrase
    const introTilt = Math.sin(clamp01(chunkProgress * 3) * Math.PI) * (isRtl ? 0.025 : -0.025);
    ctx.rotate(introTilt);

    drawBrushSwoosh(
      0,
      boxH * 0.34,
      Math.max(boxW * 0.38, minDim * 0.14),
      Math.PI * 0.65,
      -Math.PI * 0.3 * (isRtl ? -1 : 1),
      accent,
      clamp01(chunkProgress * 1.6),
      Math.max(3, Math.round(fontSize * 0.11))
    );

    linesOfWords.forEach((ln, lineIdx) => {
      const ly = -((linesOfWords.length - 1) * lineH) / 2 + lineIdx * lineH;
      const lnW = ln.reduce((s, item, i) => s + item.width + (i > 0 ? spaceW : 0), 0);
      let cursorX = isRtl ? lnW / 2 : -lnW / 2;

      ln.forEach((item) => {
        const isPast = item.idx < activeWordIdx;
        const isCurrent = item.idx === activeWordIdx;
        const wordCenterX = isRtl ? cursorX - item.width / 2 : cursorX + item.width / 2;

        if (isCurrent) {
          const popT = easeOutBack(clamp01(wordPhase * 2.8));
          const popScale = 1.28 - 0.18 * popT; // punchy comic bounce -> 1.10
          const wordRot = (isRtl ? 0.06 : -0.06) * (item.idx % 2 === 0 ? 1 : -1) * (1 - clamp01(wordPhase * 1.4));

          ctx.save();
          ctx.translate(wordCenterX, ly - Math.sin(clamp01(wordPhase * 2) * Math.PI) * 3.5);
          ctx.rotate(wordRot);
          ctx.scale(popScale, popScale);
          drawCutoutWord(item.word, 0, 0, fontSize, accent, "center", `bot-${activeIdx}-${item.idx}`, 0.92);
          ctx.restore();
        } else {
          ctx.save();
          ctx.globalAlpha *= isPast ? 0.98 : 0.45;
          drawCutoutWord(
            item.word,
            wordCenterX,
            ly,
            fontSize,
            isPast ? cleanWhite : "rgba(255, 255, 255, 0.92)",
            "center",
            `bot-${activeIdx}-${item.idx}`,
            0.85
          );
          ctx.restore();
        }

        cursorX += (isRtl ? -1 : 1) * (item.width + spaceW);
      });
    });

    ctx.restore();
    return centerY + boxH / 2 + Math.max(6, fontSize * 0.14);
  }

  if (
    effectiveSubStyle === "karaoke_pop" ||
    effectiveSubStyle === "stiker_kertas" ||
    effectiveSubStyle === "kapsul_melayang"
  ) {
    const isSticker = effectiveSubStyle === "stiker_kertas";
    const isFloatingCapsule = effectiveSubStyle === "kapsul_melayang";
    const fontSize = Math.max(15, Math.round(minDim * (isFloatingCapsule ? 0.048 : isSticker ? 0.042 : 0.044) * subScale));
    const baseKaraokeFont = isSticker
      ? `700 ${fontSize}px "Space Mono", "Plus Jakarta Sans", monospace`
      : `800 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
    ctx.font = isRtl ? applyArabicFontFallback(baseKaraokeFont, false) : baseKaraokeFont;
    ctx.textBaseline = "middle";

    const chunkWords = activeText.split(/\s+/).filter(Boolean);
    const activeWordIdx = Math.max(
      0,
      Math.min(chunkWords.length - 1, Math.floor(chunkProgress * chunkWords.length))
    );

    const linesOfWords: { word: string; idx: number; width: number }[][] = [];
    let currentLine: { word: string; idx: number; width: number }[] = [];
    let currentLineW = 0;
    const spaceW = ctx.measureText(" ").width + (isRtl ? 6 : 4);

    chunkWords.forEach((word, idx) => {
      const ww = ctx.measureText(word).width;
      if (currentLine.length > 0 && currentLineW + spaceW + ww > maxW - 36) {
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

    const lineH = fontSize * (isRtl ? 1.72 : 1.45);
    const widest = Math.max(
      130,
      ...linesOfWords.map((ln) => ln.reduce((s, item, i) => s + item.width + (i > 0 ? spaceW : 0), 0))
    );
    const boxW = Math.min(maxW, widest + 42);
    const boxH = linesOfWords.length * lineH + (isRtl ? 28 : 22);

    let centerX = w / 2;
    if (isLeft) {
      centerX = Math.max(boxW / 2 + 24, w * 0.28);
    } else if (isRight) {
      centerX = Math.min(w - (boxW / 2 + 24), w * 0.72);
    }

    if (isSticker) {
      ctx.translate(centerX, centerY);
      ctx.rotate(-0.02);
      // Warm cutout shadow + cream paper sticker strip
      ctx.fillStyle = "rgba(40, 30, 18, 0.25)";
      drawRoundedRect(ctx, -boxW / 2 + 4, -boxH / 2 + 6, boxW, boxH, 8);
      ctx.fill();

      ctx.fillStyle = "#FBF6E9";
      drawRoundedRect(ctx, -boxW / 2, -boxH / 2, boxW, boxH, 8);
      ctx.fill();
      ctx.strokeStyle = "#2B2A2E";
      ctx.lineWidth = 2.4;
      ctx.stroke();

      const activeContrast = getContrastOnHex(data.accentColor);
      linesOfWords.forEach((ln, lineIdx) => {
        const ly = -((linesOfWords.length - 1) * lineH) / 2 + lineIdx * lineH;
        const lnW = ln.reduce((s, item, i) => s + item.width + (i > 0 ? spaceW : 0), 0);
        let cursorX = isRtl ? lnW / 2 : -lnW / 2;

        ln.forEach((item) => {
          const isCurrent = item.idx === activeWordIdx;
          const wordLeft = isRtl ? cursorX - item.width : cursorX;
          if (isCurrent) {
            const padX = 6;
            const padY = fontSize * (isRtl ? 0.66 : 0.56);
            ctx.fillStyle = data.accentColor;
            drawRoundedRect(ctx, wordLeft - padX, ly - padY, item.width + padX * 2, padY * 2, 6);
            ctx.fill();
            ctx.fillStyle = activeContrast;
          } else {
            ctx.fillStyle = item.idx < activeWordIdx ? "#2B2A2E" : "rgba(43,42,46,0.62)";
          }
          ctx.textAlign = isRtl ? "right" : "left";
          ctx.fillText(item.word, cursorX, ly + 1);
          cursorX += (isRtl ? -1 : 1) * (item.width + spaceW);
        });
      });
      ctx.restore();
      return centerY + boxH / 2;
    }

    if (isFloatingCapsule) {
      const wordPhase = clamp01((chunkProgress * chunkWords.length - activeWordIdx) * 3.2);
      const pillPop = 0.9 + 0.1 * easeOutBack(wordPhase);
      const activeContrastInk = getContrastOnHex(data.accentColor);

      linesOfWords.forEach((ln, lineIdx) => {
        const ly = centerY - ((linesOfWords.length - 1) * lineH) / 2 + lineIdx * lineH;
        const lnW = ln.reduce((s, item, i) => s + item.width + (i > 0 ? spaceW : 0), 0);
        let cursorX = isRtl ? centerX + lnW / 2 : centerX - lnW / 2;

        ln.forEach((item) => {
          const isCurrent = item.idx === activeWordIdx;
          const wordLeft = isRtl ? cursorX - item.width : cursorX;
          ctx.textAlign = isRtl ? "right" : "left";
          if (isCurrent) {
            const padX = Math.max(8, Math.round(fontSize * 0.28));
            const padY = fontSize * (isRtl ? 0.72 : 0.6);
            const cxWord = wordLeft + item.width / 2;
            ctx.save();
            ctx.translate(cxWord, ly);
            ctx.scale(pillPop, pillPop);
            ctx.shadowColor = "rgba(6, 9, 19, 0.38)";
            ctx.shadowBlur = 10;
            ctx.shadowOffsetY = 3;
            ctx.fillStyle = data.accentColor;
            drawRoundedRect(ctx, -(item.width / 2 + padX), -padY, item.width + padX * 2, padY * 2, Math.max(9, fontSize * 0.34));
            ctx.fill();
            ctx.shadowColor = "transparent";
            ctx.fillStyle = activeContrastInk;
            ctx.textAlign = "center";
            ctx.fillText(item.word, 0, 1);
            ctx.restore();
          } else {
            ctx.save();
            ctx.lineJoin = "round";
            ctx.miterLimit = 2;
            ctx.shadowColor = "rgba(6, 9, 19, 0.45)";
            ctx.shadowBlur = 6;
            ctx.shadowOffsetY = 2;
            ctx.strokeStyle = "#060913";
            ctx.lineWidth = Math.max(4.5, fontSize * 0.22);
            ctx.strokeText(item.word, cursorX, ly);
            ctx.shadowColor = "transparent";
            ctx.fillStyle = item.idx < activeWordIdx ? "#FFFFFF" : "rgba(255,255,255,0.92)";
            ctx.fillText(item.word, cursorX, ly);
            ctx.restore();
          }
          cursorX += (isRtl ? -1 : 1) * (item.width + spaceW);
        });
      });
      ctx.restore();
      return centerY + (linesOfWords.length * lineH) / 2 + fontSize * (isRtl ? 0.3 : 0.2);
    }

    ctx.fillStyle = "rgba(8, 11, 20, 0.84)";
    drawRoundedRect(ctx, centerX - boxW / 2, centerY - boxH / 2, boxW, boxH, 16);
    ctx.fill();

    const activeContrastInk = getContrastOnHex(data.accentColor);

    linesOfWords.forEach((ln, lineIdx) => {
      const ly = centerY - ((linesOfWords.length - 1) * lineH) / 2 + lineIdx * lineH;
      const lnW = ln.reduce((s, item, i) => s + item.width + (i > 0 ? spaceW : 0), 0);
      let cursorX = isRtl ? centerX + lnW / 2 : centerX - lnW / 2;

      ln.forEach((item) => {
        const isCurrent = item.idx === activeWordIdx;
        const wordLeft = isRtl ? cursorX - item.width : cursorX;
        if (isCurrent) {
          const padX = 7;
          const padY = fontSize * (isRtl ? 0.68 : 0.56);
          ctx.fillStyle = data.accentColor;
          drawRoundedRect(ctx, wordLeft - padX, ly - padY, item.width + padX * 2, padY * 2, 9);
          ctx.fill();
          ctx.fillStyle = activeContrastInk;
        } else {
          ctx.fillStyle = item.idx < activeWordIdx ? "rgba(255,255,255,0.95)" : "rgba(226,232,240,0.72)";
        }
        ctx.textAlign = isRtl ? "right" : "left";
        ctx.fillText(item.word, cursorX, ly);
        cursorX += (isRtl ? -1 : 1) * (item.width + spaceW);
      });
    });
    ctx.restore();
    return centerY + boxH / 2;
  }

  const baseFontSize =
    effectiveSubStyle === "handwritten"
      ? minDim * 0.048
      : effectiveSubStyle === "outline_bold" || effectiveSubStyle === "yellow_cinema"
        ? minDim * 0.044
        : effectiveSubStyle === "typewriter"
          ? minDim * 0.034
          : minDim * 0.038;
  const fontSize = Math.max(14, Math.round(baseFontSize * subScale));

  let renderText = activeText;
  if (effectiveSubStyle === "typewriter") {
    const visibleChars = Math.max(
      Math.min(activeText.length, 6),
      Math.round(activeText.length * Math.min(1, 0.25 + chunkProgress / 0.72))
    );
    const showCursor = Math.floor(data.globalTime * 4) % 2 === 0;
    const cursorNeeded = visibleChars < activeText.length || showCursor;
    const slice = activeText.slice(0, visibleChars);
    renderText = isRtl
      ? (cursorNeeded ? "| " : "") + slice
      : slice + (cursorNeeded ? " |" : "");
  }

  const baseSubFont =
    effectiveSubStyle === "handwritten"
      ? `400 ${fontSize}px "Patrick Hand", cursive`
      : effectiveSubStyle === "typewriter"
        ? `600 ${fontSize}px "JetBrains Mono", monospace`
        : effectiveSubStyle === "outline_bold"
          ? `800 ${fontSize}px "Baloo 2", "Plus Jakarta Sans", sans-serif`
          : `700 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
  ctx.font = isRtl
    ? applyArabicFontFallback(baseSubFont, effectiveSubStyle === "handwritten")
    : baseSubFont;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  const lines = wrapText(ctx, renderText, maxW - 36);
  const lineH = fontSize * (isRtl ? 1.62 : 1.28);
  const boxH = lines.length * lineH + (isRtl ? 30 : 24);
  const widest = Math.max(...lines.map((l) => ctx.measureText(l).width), 120);

  let centerX = w / 2;
  if (isLeft) {
    centerX = Math.max(widest / 2 + 28, w * 0.28);
  } else if (isRight) {
    centerX = Math.min(w - (widest / 2 + 28), w * 0.72);
  }

  if (effectiveSubStyle === "boxed") {
    const boxW = Math.min(maxW, widest + 42);
    ctx.fillStyle = data.style.isDark ? "rgba(255,255,255,0.95)" : "rgba(24,20,18,0.9)";
    drawRoundedRect(ctx, centerX - boxW / 2, centerY - boxH / 2, boxW, boxH, 14);
    ctx.fill();
    ctx.fillStyle = data.style.isDark ? "#111827" : "#FFFFFF";
  } else if (effectiveSubStyle === "handwritten") {
    const boxW = Math.min(maxW, widest + 40);
    ctx.fillStyle = data.style.isDark ? "rgba(15,23,42,0.84)" : "rgba(255,255,255,0.92)";
    drawRoundedRect(ctx, centerX - boxW / 2, centerY - boxH / 2, boxW, boxH, 16);
    ctx.fill();
    ctx.strokeStyle = data.accentColor;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = data.style.inkColor;
  } else if (effectiveSubStyle === "neon_pill") {
    const boxW = Math.min(maxW, widest + 46);
    ctx.shadowColor = `${data.accentColor}88`;
    ctx.shadowBlur = 18;
    ctx.fillStyle = "rgba(6, 9, 19, 0.9)";
    drawRoundedRect(ctx, centerX - boxW / 2, centerY - boxH / 2, boxW, boxH, boxH / 2);
    ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.strokeStyle = data.accentColor;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = "#F8FAFC";
  } else if (effectiveSubStyle === "glass_blur") {
    const boxW = Math.min(maxW, widest + 44);
    ctx.fillStyle = data.style.isDark ? "rgba(255, 255, 255, 0.14)" : "rgba(255, 255, 255, 0.78)";
    drawRoundedRect(ctx, centerX - boxW / 2, centerY - boxH / 2, boxW, boxH, 16);
    ctx.fill();
    ctx.strokeStyle = data.style.isDark ? "rgba(255, 255, 255, 0.34)" : "rgba(15, 23, 42, 0.16)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = data.style.inkColor;
  } else if (effectiveSubStyle === "typewriter") {
    const boxW = Math.min(maxW, widest + 44);
    const bx = centerX - boxW / 2;
    const by = centerY - boxH / 2;
    ctx.fillStyle = "rgba(10, 15, 30, 0.92)";
    drawRoundedRect(ctx, bx, by, boxW, boxH, 10);
    ctx.fill();
    ctx.fillStyle = data.accentColor;
    ctx.fillRect(isRtl ? bx + boxW - 4 : bx, by + 6, 4, boxH - 12);
    ctx.fillStyle = "#E2E8F0";
  } else if (effectiveSubStyle === "yellow_cinema" || effectiveSubStyle === "outline_bold") {
    lines.forEach((line, idx) => {
      const ly = centerY - ((lines.length - 1) * lineH) / 2 + idx * lineH;
      ctx.lineJoin = "round";
      ctx.miterLimit = 2;
      ctx.strokeStyle = "#09090B";
      ctx.lineWidth = Math.max(4.5, fontSize * 0.22);
      ctx.strokeText(line, centerX, ly);
      if (effectiveSubStyle === "outline_bold") {
        ctx.fillStyle = data.accentColor;
        ctx.fillText(line, centerX + 2, ly + 2);
      }
      ctx.fillStyle = effectiveSubStyle === "yellow_cinema" ? "#FACC15" : "#FFFFFF";
      ctx.fillText(line, centerX, ly);
    });
    ctx.restore();
    return centerY + (lines.length * lineH) / 2 + fontSize * (isRtl ? 0.18 : 0.1);
  } else {
    ctx.fillStyle = data.style.inkColor;
  }

  lines.forEach((line, idx) => {
    const ly = centerY - ((lines.length - 1) * lineH) / 2 + idx * lineH;
    ctx.fillText(line, centerX, ly);
  });
  ctx.restore();
  return centerY + boxH / 2;
}

const CAMERA_CYCLE: Exclude<CameraMotion, "auto">[] = [
  "push",
  "pan-right",
  "pull",
  "tilt-up",
  "crash",
  "pan-left",
  "orbit",
  "tilt-down",
  "handheld",
  "roll",
];

function resolveSceneCamera(scene: SceneItem, sceneIndex: number): Exclude<CameraMotion, "auto"> {
  if (scene.camera && scene.camera !== "auto") return scene.camera;
  return CAMERA_CYCLE[sceneIndex % CAMERA_CYCLE.length];
}

function estimateEmphasisRatio(scene: SceneItem): number {
  const narasi = (scene.narasi || "").trim();
  const emphasis = (scene.emphasis || "").trim().toLowerCase();
  if (!narasi || !emphasis) return 0.52;
  const words = narasi.split(/\s+/).filter(Boolean);
  if (words.length < 2) return 0.45;
  const cleanEmph = emphasis.replace(/[^\p{L}\p{N}]/gu, "");
  const idx = words.findIndex((w) => {
    const cleanW = w.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
    return cleanW === cleanEmph || (cleanEmph.length >= 3 && cleanW.includes(cleanEmph));
  });
  if (idx === -1) return 0.52;
  return clamp01(0.18 + (idx / Math.max(1, words.length - 1)) * 0.64);
}

function applyCameraTransform(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  progress: number,
  globalTime: number,
  scene: SceneItem,
  sceneIndex: number,
  isCustomStage = false
) {
  const cam = resolveSceneCamera(scene, sceneIndex);
  const p = clamp01(progress);
  const e = easeOutCubic(p);

  let scale = 1;
  let tx = 0;
  let ty = 0;
  let rot = 0;

  const panXLimit = w * (isCustomStage ? 0.018 : 0.024);
  const panYLimit = h * (isCustomStage ? 0.015 : 0.02);

  switch (cam) {
    case "push":
      scale = 0.99 + p * 0.065;
      break;
    case "pull":
      scale = 1.065 - p * 0.06;
      break;
    case "pan-left":
      scale = 1.025;
      tx = (0.5 - e) * panXLimit * 2;
      break;
    case "pan-right":
      scale = 1.025;
      tx = (e - 0.5) * panXLimit * 2;
      break;
    case "tilt-up":
      scale = 1.025;
      ty = (0.5 - e) * panYLimit * 2;
      break;
    case "tilt-down":
      scale = 1.025;
      ty = (e - 0.5) * panYLimit * 2;
      break;
    case "roll":
      scale = 1.025;
      rot = Math.sin(p * Math.PI) * (sceneIndex % 2 === 0 ? 0.018 : -0.018);
      break;
    case "orbit":
      scale = 1.03 + Math.sin(p * Math.PI) * 0.02;
      tx = Math.sin(p * Math.PI * 1.4) * panXLimit * 0.75;
      ty = Math.cos(p * Math.PI * 1.4) * panYLimit * 0.65;
      rot = Math.sin(p * Math.PI) * 0.011;
      break;
    case "crash": {
      const crashP = clamp01(p / 0.24);
      const settle = easeOutBack(crashP);
      scale = 0.88 + settle * 0.145 + Math.max(0, p - 0.24) * 0.025;
      break;
    }
    case "handheld":
      scale = 1.025;
      tx = Math.sin(globalTime * 2.4 + sceneIndex) * w * 0.008;
      ty = Math.cos(globalTime * 1.9 + sceneIndex * 2) * h * 0.007;
      rot = Math.sin(globalTime * 1.7) * 0.007;
      break;
    case "shake": {
      const decay = Math.max(0, 1 - p / 0.35);
      scale = 1.035 + decay * 0.02;
      tx = Math.sin(p * 62) * w * 0.012 * decay;
      ty = Math.cos(p * 54) * h * 0.01 * decay;
      rot = Math.sin(p * 48) * 0.012 * decay;
      break;
    }
  }

  // Spoken-emphasis micro zoom-punch synced to emphasis word timing inside narasi
  if (scene.emphasis && scene.emphasis.trim()) {
    const emphAt = estimateEmphasisRatio(scene);
    const dt = p - emphAt;
    if (dt >= -0.02 && dt <= 0.24) {
      const pulsePhase = clamp01((dt + 0.02) / 0.26);
      const bump = Math.sin(pulsePhase * Math.PI) * (1 - pulsePhase * 0.35);
      scale += bump * (isCustomStage ? 0.032 : 0.048);
    }
  }

  // Subtle cut entry settle in the first 12% of the scene so transitions feel crisp & distinct
  const intro = clamp01(p / 0.12);
  if (intro < 1 && !isCustomStage) {
    const k = 1 - easeOutCubic(intro);
    const transMode = sceneIndex % 5;
    if (transMode === 0) scale *= 0.94 + 0.06 * easeOutBack(intro);
    else if (transMode === 1) ty += k * h * 0.035;
    else if (transMode === 2) tx += k * w * 0.045;
    else if (transMode === 3) tx -= k * w * 0.045;
    else {
      ty -= k * h * 0.025;
      rot += k * 0.02;
    }
  }

  ctx.translate(w / 2 + tx, h / 2 + ty);
  if (rot !== 0) ctx.rotate(rot);
  ctx.scale(scale, scale);
  ctx.translate(-w / 2, -h / 2);
}

function getDirectionalOffset(
  sceneIndex: number,
  itemIndex: number,
  e: number,
  w: number,
  h: number
): { dx: number; dy: number; scale: number } {
  const mode = (sceneIndex + itemIndex) % 4;
  const k = 1 - e;
  if (mode === 0) return { dx: -k * w * 0.08, dy: 0, scale: 1 };
  if (mode === 1) return { dx: k * w * 0.08, dy: 0, scale: 1 };
  if (mode === 2) return { dx: 0, dy: k * h * 0.045, scale: 1 };
  return { dx: 0, dy: k * h * 0.015, scale: 0.9 + 0.1 * e };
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
  const effectiveStyle = getEffectiveStyleForScene(data.style, scene, data.sceneIndex);
  const { accentColor } = data;
  const safeData: RenderContextData = {
    ...data,
    scene,
    style: effectiveStyle,
    progress,
    globalTime,
  };

  // Start every frame from a clean canvas state so one scene can never darken/blank the next
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
  ctx.shadowBlur = 0;
  ctx.shadowColor = "transparent";
  if ("filter" in ctx) ctx.filter = "none";

  // Uploaded scene video (Google Flow / Video Agent AI) takes #1 priority
  if (scene.customVideoDataUrl) {
    const customVideoEl = data.loadedVideos?.get(scene.customVideoDataUrl);
    const readyVideo =
      customVideoEl && customVideoEl.readyState >= 2 && customVideoEl.videoWidth > 0
        ? customVideoEl
        : null;
    const videoSnapshot = !readyVideo ? data.loadedVideoSnapshots?.get(scene.customVideoDataUrl) : undefined;
    const videoSource = readyVideo || videoSnapshot;

    if (videoSource) {
      const vw = readyVideo ? readyVideo.videoWidth : (videoSource as HTMLCanvasElement).width;
      const vh = readyVideo ? readyVideo.videoHeight : (videoSource as HTMLCanvasElement).height;
      if (vw > 0 && vh > 0) {
        const vRatio = vw / vh;
        const boxRatio = w / h;
        let dw = w;
        let dh = h;
        if (vRatio > boxRatio) {
          dh = h;
          dw = dh * vRatio;
        } else {
          dw = w;
          dh = dw / vRatio;
        }
        ctx.drawImage(videoSource, (w - dw) / 2, (h - dh) / 2, dw, dh);

        const topGrad = ctx.createLinearGradient(0, 0, 0, h * 0.22);
        topGrad.addColorStop(0, "rgba(6, 9, 19, 0.52)");
        topGrad.addColorStop(1, "rgba(6, 9, 19, 0)");
        ctx.fillStyle = topGrad;
        ctx.fillRect(0, 0, w, h * 0.22);

        const botGrad = ctx.createLinearGradient(0, h * 0.65, 0, h);
        botGrad.addColorStop(0, "rgba(6, 9, 19, 0)");
        botGrad.addColorStop(1, "rgba(6, 9, 19, 0.68)");
        ctx.fillStyle = botGrad;
        ctx.fillRect(0, h * 0.65, w, h * 0.35);

        drawTopHeader(ctx, w, h, safeData);
        drawSubtitles(ctx, w, h, safeData);
        drawWatermark(ctx, w, h, safeData);
        return;
      }
    }

    // Only hold a clean stage if the video is genuinely still buffering without error;
    // otherwise fall through cleanly to customImageDataUrl / customCode / built-in scene so it's never blank.
    if (customVideoEl && !customVideoEl.error && customVideoEl.readyState < 2 && !scene.customImageDataUrl && !scene.customCode) {
      drawBackground(ctx, w, h, effectiveStyle, accentColor, globalTime, scene, data.sceneIndex);
      drawTopHeader(ctx, w, h, safeData);
      drawSubtitles(ctx, w, h, safeData);
      drawWatermark(ctx, w, h, safeData);
      return;
    }
  }

  // Uploaded scene image (Gambar Hasil Agent AI / Upload Gambar) takes priority
  // over procedural @advanced or legacy customCode once decoded.
  if (scene.customImageDataUrl) {
    const customSceneImg = data.loadedImages.get(scene.customImageDataUrl);
    if (customSceneImg && customSceneImg.complete && customSceneImg.naturalWidth > 0) {
      drawBackground(ctx, w, h, effectiveStyle, accentColor, globalTime, scene, data.sceneIndex);
      ctx.save();
      applyCameraTransform(ctx, w, h, progress, globalTime, scene, data.sceneIndex, false);
      const zoom = data.sceneIndex % 2 === 1 ? 1.08 - progress * 0.06 : 1.02 + progress * 0.06;
      const panX = (progress - 0.5) * w * 0.03 * (data.sceneIndex % 2 === 1 ? -1 : 1);
      const imgRatio = customSceneImg.naturalWidth / customSceneImg.naturalHeight;
      const boxRatio = w / h;
      let dw = w * zoom;
      let dh = h * zoom;
      if (imgRatio > boxRatio) {
        dh = h * zoom;
        dw = dh * imgRatio;
      } else {
        dw = w * zoom;
        dh = dw / imgRatio;
      }
      ctx.drawImage(customSceneImg, (w - dw) / 2 + panX, (h - dh) / 2, dw, dh);
      ctx.restore();

      const topGrad = ctx.createLinearGradient(0, 0, 0, h * 0.22);
      topGrad.addColorStop(0, "rgba(6, 9, 19, 0.52)");
      topGrad.addColorStop(1, "rgba(6, 9, 19, 0)");
      ctx.fillStyle = topGrad;
      ctx.fillRect(0, 0, w, h * 0.22);

      const botGrad = ctx.createLinearGradient(0, h * 0.65, 0, h);
      botGrad.addColorStop(0, "rgba(6, 9, 19, 0)");
      botGrad.addColorStop(1, "rgba(6, 9, 19, 0.68)");
      ctx.fillStyle = botGrad;
      ctx.fillRect(0, h * 0.65, w, h * 0.35);

      drawTopHeader(ctx, w, h, safeData);
      drawSubtitles(ctx, w, h, safeData);
      drawWatermark(ctx, w, h, safeData);
      return;
    }

    // While an uploaded image is genuinely still loading, wait cleanly;
    // if missing or broken (complete && naturalWidth === 0), fall through to customCode/built-in visual so scene is never blank!
    if (customSceneImg && !customSceneImg.complete) {
      drawBackground(ctx, w, h, effectiveStyle, accentColor, globalTime, scene, data.sceneIndex);
      drawTopHeader(ctx, w, h, safeData);
      drawSubtitles(ctx, w, h, safeData);
      drawWatermark(ctx, w, h, safeData);
      return;
    }
  }

  const photoUrls = Array.isArray(data.photoUrls) ? data.photoUrls.filter(Boolean) : [];
  const resolveShowcasePhotoImg = (): HTMLImageElement | null => {
    if (photoUrls.length === 0) return null;
    const rawIdx =
      typeof scene.photoIndex === "number" && scene.photoIndex >= 0
        ? scene.photoIndex % photoUrls.length
        : data.sceneIndex % photoUrls.length;
    const url = photoUrls[rawIdx] || photoUrls[0];
    const img = url ? data.loadedImages.get(url) : undefined;
    return img && img.complete && img.naturalWidth > 0 ? img : null;
  };
  const maybeDrawFallbackUploadedPhoto = () => {
    const img = resolveShowcasePhotoImg();
    if (!img) return;
    const hasExplicitPhotoSceneInProject = (data.allScenes || [scene]).some(
      (sc) => sc.motionPreset === "photo_showcase" || (typeof sc.photoIndex === "number" && sc.photoIndex >= 0)
    );
    const sceneTextForPhoto = `${scene.headline || ""} ${scene.narasi || ""} ${scene.visualAction || ""}`.toLowerCase();
    const sceneMentionsProductShowcase =
      /\b(produk|kemasan|botol|kotak|box|varian|promo|diskon|harga|order|pesan|beli|checkout|keranjang|ini dia|kenalin|perkenalkan|cobain|spesial|unggulan|terlaris)\b/.test(
        sceneTextForPhoto
      );
    const shouldEnforce =
      scene.motionPreset === "photo_showcase" ||
      (typeof scene.photoIndex === "number" && scene.photoIndex >= 0) ||
      (!hasExplicitPhotoSceneInProject && sceneMentionsProductShowcase);
    if (!shouldEnforce) return;

    const minDim = Math.min(w, h);
    const isWideStage = w > h * 1.15;
    const imgRatio = img.naturalWidth / img.naturalHeight;
    const entryP = easeOutCubic(progress / 0.24);
    const popP = easeOutBack(progress / 0.3);
    const exitFade = progress > 0.9 ? clamp01((1 - progress) / 0.1) : 1;

    const cardH = isWideStage
      ? h * 0.5
      : Math.min(h * 0.44, (w * 0.72) / Math.max(0.75, Math.min(1.25, imgRatio)));
    const cardW = isWideStage
      ? Math.min(w * 0.48, cardH * Math.max(0.8, Math.min(1.45, imgRatio)))
      : Math.min(w * 0.74, cardH * Math.max(0.75, Math.min(1.25, imgRatio)));
    const cx = w * 0.5;
    const cy = h * 0.43 + Math.sin(globalTime * 2.1 + data.sceneIndex) * h * 0.008;
    const tilt = (data.sceneIndex % 2 === 0 ? -1 : 1) * 0.018 * Math.sin(progress * Math.PI);
    const scaleCard = 0.86 + 0.14 * popP;
    const radius = Math.round(minDim * 0.032);
    const pad = Math.max(10, Math.round(minDim * 0.018));

    ctx.save();
    ctx.globalAlpha = clamp01(entryP * exitFade);
    ctx.translate(cx, cy);
    ctx.rotate(tilt);
    ctx.scale(scaleCard, scaleCard);

    const bx = -cardW * 0.5;
    const by = -cardH * 0.5;
    ctx.shadowColor = "rgba(2, 6, 23, 0.42)";
    ctx.shadowBlur = 28;
    ctx.shadowOffsetY = 12;
    ctx.fillStyle = "#FFFFFF";
    drawRoundedRect(ctx, bx, by, cardW, cardH, radius);
    ctx.fill();

    ctx.shadowColor = "transparent";
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = Math.max(2.5, minDim * 0.004);
    ctx.stroke();

    const ix = bx + pad;
    const iy = by + pad;
    const iw = cardW - pad * 2;
    const ih = cardH - pad * 2;
    const innerR = Math.max(6, radius - pad * 0.45);
    ctx.save();
    drawRoundedRect(ctx, ix, iy, iw, ih, innerR);
    ctx.clip();

    const boxRatio = iw / ih;
    const mismatch = Math.max(imgRatio / boxRatio, boxRatio / imgRatio);
    const zoom = 1.0 + progress * 0.06;
    if (mismatch > 1.35) {
      ctx.fillStyle = "#F8FAFC";
      ctx.fillRect(ix, iy, iw, ih);
      const fitScale = 0.94 * zoom;
      const dw = imgRatio > boxRatio ? iw * fitScale : ih * fitScale * imgRatio;
      const dh = imgRatio > boxRatio ? (iw * fitScale) / imgRatio : ih * fitScale;
      ctx.drawImage(img, ix + (iw - dw) * 0.5, iy + (ih - dh) * 0.5, dw, dh);
    } else {
      const dw = imgRatio > boxRatio ? ih * zoom * imgRatio : iw * zoom;
      const dh = imgRatio > boxRatio ? ih * zoom : (iw * zoom) / imgRatio;
      ctx.drawImage(img, ix + (iw - dw) * 0.5, iy + (ih - dh) * 0.5, dw, dh);
    }
    ctx.restore();
    ctx.restore();
  };

  // @advanced scenes draw their own full background & motion; studio subtitle style renders live on top unless set to "ai_default"
  if (scene.customCode && scene.customCode.trim() && isAdvancedSceneCode(scene.customCode)) {
    const useEngineSubtitle = safeData.subtitleStyle !== "ai_default";
    ctx.fillStyle = effectiveStyle.bgColor;
    ctx.fillRect(0, 0, w, h);
    let drewRealPhotoInAdv = false;
    ctx.save();
    const didRenderAdv = runCustomSceneCode(
      ctx,
      w,
      h,
      scene.customCode,
      progress,
      scene.durationSec || 4,
      effectiveStyle,
      accentColor,
      {
        scene,
        allScenes: data.allScenes,
        subtitleStyle: safeData.subtitleStyle,
        subtitleScale: safeData.subtitleScale,
        hideCaption: Boolean(safeData.hideChrome || useEngineSubtitle),
        character: data.character,
        sceneIndex: data.sceneIndex,
        loadedImages: data.loadedImages,
        photoUrls,
        onPhotoDrawn: () => {
          drewRealPhotoInAdv = true;
        },
      }
    );
    ctx.restore();
    if (didRenderAdv) {
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
      ctx.shadowBlur = 0;
      ctx.shadowColor = "transparent";
      if ("filter" in ctx) ctx.filter = "none";
      if (!drewRealPhotoInAdv && !scene.customImageDataUrl) {
        maybeDrawFallbackUploadedPhoto();
      }
      if (useEngineSubtitle) {
        drawSubtitles(ctx, w, h, safeData);
      } else {
        drawSpeakerBadge(ctx, w, h, safeData, null);
      }
      drawWatermark(ctx, w, h, safeData);
      return;
    }
  }

  drawBackground(ctx, w, h, effectiveStyle, accentColor, globalTime, scene, data.sceneIndex);
  drawTopHeader(ctx, w, h, safeData);

  // If scene contains legacy custom 2D procedural Canvas code (engine handles backdrop & subtitles)
  if (scene.customCode && scene.customCode.trim()) {
    let drewRealPhotoInCustom = false;
    ctx.save();
    applyCameraTransform(ctx, w, h, progress, globalTime, scene, data.sceneIndex, true);
    const didRenderCustom = runCustomSceneCode(
      ctx,
      w,
      h,
      scene.customCode,
      progress,
      scene.durationSec || 4,
      effectiveStyle,
      accentColor,
      {
        scene,
        allScenes: data.allScenes,
        subtitleStyle: safeData.subtitleStyle,
        subtitleScale: safeData.subtitleScale,
        character: data.character,
        sceneIndex: data.sceneIndex,
        loadedImages: data.loadedImages,
        photoUrls,
        onPhotoDrawn: () => {
          drewRealPhotoInCustom = true;
        },
      }
    );
    ctx.restore();
    if (didRenderCustom) {
      if (!drewRealPhotoInCustom && !scene.customImageDataUrl) {
        maybeDrawFallbackUploadedPhoto();
      }
      drawSubtitles(ctx, w, h, safeData);
      drawWatermark(ctx, w, h, safeData);
      return;
    }
  }

  // Built-in 3D Blocky Story renderer (Three.js WebGL composited onto 2D stage + subtitles + watermark)
  if (
    effectiveStyle.pattern === "blocky_story_3d" ||
    effectiveStyle.id === "blocky_story" ||
    data.character?.renderStyle === "3d_blocky"
  ) {
    const rendered3d = renderBlocky3dFrame(ctx, w, h, {
      scene,
      allScenes: data.allScenes,
      sceneIndex: data.sceneIndex,
      progress,
      globalTime,
      style: effectiveStyle,
      accentColor,
      character: data.character,
    });
    if (rendered3d) {
      const topGrad = ctx.createLinearGradient(0, 0, 0, h * 0.18);
      topGrad.addColorStop(0, "rgba(6, 9, 19, 0.35)");
      topGrad.addColorStop(1, "rgba(6, 9, 19, 0)");
      ctx.fillStyle = topGrad;
      ctx.fillRect(0, 0, w, h * 0.18);

      const botGrad = ctx.createLinearGradient(0, h * 0.68, 0, h);
      botGrad.addColorStop(0, "rgba(6, 9, 19, 0)");
      botGrad.addColorStop(1, "rgba(6, 9, 19, 0.56)");
      ctx.fillStyle = botGrad;
      ctx.fillRect(0, h * 0.68, w, h * 0.32);

      drawTopHeader(ctx, w, h, safeData);
      drawSubtitles(ctx, w, h, safeData);
      drawWatermark(ctx, w, h, safeData);
      return;
    }
  }

  const style = effectiveStyle;
  const isWide = w > h * 1.15;
  const padX = w * 0.08;
  const contentW = w - padX * 2;
  const contentTop = h * 0.13;
  const contentBottom = data.subtitleStyle === "off" ? h * 0.89 : h * 0.77;
  const contentH = contentBottom - contentTop;
  const centerX = w / 2;
  const centerY = contentTop + contentH * 0.5;

  const entry = easeOutCubic(progress / 0.25);
  const pop = easeOutBack(progress / 0.3);

  ctx.save();
  ctx.direction = isRtlText(scene.headline) ? "rtl" : "ltr";
  applyCameraTransform(ctx, w, h, progress, globalTime, scene, data.sceneIndex, false);

  const preset = scene.motionPreset || "kinetic_type";

  const isCuratedDemo = scene.id === "thumb" || scene.id.startsWith("demo-");
  const minDim = Math.min(w, h);
  const show2d = data.illustration2dEnabled !== false && scene.illustration2d !== "none";
  const motif = inferIllustration2d(scene);
  const flipSide = data.sceneIndex % 2 === 1;

  const cleanStageCue = (raw: string): string => {
    const trimmed = raw.trim();
    if (!trimmed) return "";
    if (isCuratedDemo) return trimmed;
    const wordCount = trimmed.split(/\s+/).filter(Boolean).length;
    if (trimmed.length > 38 || wordCount > 5 || /[,;:()[\]{}]/.test(trimmed)) {
      return "";
    }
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
    const rawStat = scene.statValue || "100%";
    const numMatch = rawStat.match(/(\d+(?:\.\d+)?)/);
    let displayStat = rawStat;
    if (numMatch) {
      const target = parseFloat(numMatch[1]);
      const animVal = Math.round(target * easeOutCubic(Math.min(1, progress / 0.45)));
      displayStat = rawStat.replace(numMatch[1], String(animVal));
    }

    const cardW = isWide && show2d ? w * 0.54 : Math.min(contentW, isWide ? w * 0.65 : contentW);
    const cardH = Math.min(contentH * 0.8, h * 0.55);
    const cardX = isWide && show2d ? (flipSide ? padX : padX + w * 0.34) : centerX - cardW / 2;
    const cardY = centerY - cardH / 2;
    const cardCenterX = cardX + cardW / 2;
    const illuBelow = !isWide && show2d && flipSide;

    if (show2d && !illuBelow) {
      if (isWide) {
        const illuX = flipSide ? w - padX - w * 0.14 : padX + w * 0.16;
        drawIllustration2d(ctx, motif, illuX, centerY, w * 0.28, contentH * 0.72, progress, globalTime, style, accentColor);
      } else {
        drawIllustration2d(
          ctx,
          motif,
          centerX,
          Math.max(contentTop + minDim * 0.12, cardY - minDim * 0.02),
          minDim * 0.34,
          minDim * 0.24,
          progress,
          globalTime,
          style,
          accentColor
        );
      }
    }

    const dir = getDirectionalOffset(data.sceneIndex, 0, entry, w, h);
    const shiftedCardY =
      !isWide && show2d
        ? illuBelow
          ? contentTop + h * 0.015
          : cardY + minDim * 0.07
        : cardY;
    const shiftedCardH =
      !isWide && show2d
        ? illuBelow
          ? Math.min(cardH * 0.86, contentH * 0.56)
          : Math.min(cardH, contentBottom - shiftedCardY - 8)
        : cardH;

    ctx.save();
    ctx.globalAlpha = entry;
    ctx.translate(cardCenterX + dir.dx, shiftedCardY + shiftedCardH / 2 + dir.dy);
    ctx.scale(dir.scale, dir.scale);
    ctx.translate(-cardCenterX, -(shiftedCardY + shiftedCardH / 2));

    drawStyledCard(ctx, cardX, shiftedCardY, cardW, shiftedCardH, 26, style, accentColor);

    const rayProgress = easeOutCubic((progress - 0.1) / 0.35);
    const statCenterY = shiftedCardY + shiftedCardH * 0.52;
    ctx.save();
    ctx.globalAlpha = entry * 0.45;
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = Math.max(2.5, minDim * 0.004);
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2 + 0.39 + globalTime * 0.15;
      if (Math.abs(Math.sin(ang)) > 0.85) continue;
      const r1 = Math.min(cardW, shiftedCardH) * 0.34;
      const r2 = r1 + Math.min(cardW, shiftedCardH) * 0.065 * rayProgress;
      ctx.beginPath();
      ctx.moveTo(cardCenterX + Math.cos(ang) * r1, statCenterY + Math.sin(ang) * r1);
      ctx.lineTo(cardCenterX + Math.cos(ang) * r2, statCenterY + Math.sin(ang) * r2);
      ctx.stroke();
    }
    ctx.restore();

    const headFont = Math.max(17, Math.round(minDim * 0.038));
    ctx.font = `700 ${headFont}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillStyle = style.strokeStyle === "ripped_paper" ? "#5E5649" : style.mutedColor;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const statHeadLines = wrapText(ctx, scene.headline, cardW - 44).slice(0, 2);
    const headStartY = shiftedCardY + shiftedCardH * (statHeadLines.length > 1 ? 0.15 : 0.19);
    statHeadLines.forEach((ln, idx) => {
      ctx.fillText(ln, cardCenterX, headStartY + idx * headFont * 1.18);
    });

    const displayFont =
      style.strokeStyle === "ripped_paper"
        ? `"Space Mono", "Plus Jakarta Sans", monospace`
        : style.strokeStyle === "hand_drawn" || style.strokeStyle === "cutout_shadow"
          ? `"Baloo 2", "Plus Jakarta Sans", sans-serif`
          : `"Plus Jakarta Sans", sans-serif`;

    let statFont = Math.max(42, Math.round(minDim * 0.13));
    ctx.font = `800 ${statFont}px ${displayFont}`;
    while (ctx.measureText(displayStat).width > cardW - 56 && statFont > 24) {
      statFont -= 4;
      ctx.font = `800 ${statFont}px ${displayFont}`;
    }
    const numPop = 0.86 + 0.14 * pop;
    ctx.save();
    ctx.translate(cardCenterX, statCenterY);
    ctx.scale(numPop, numPop);
    ctx.fillStyle = accentColor;
    ctx.fillText(displayStat, 0, 0);
    ctx.restore();

    const safeStatLabel = scene.statLabel?.trim() || "";
    if (safeStatLabel) {
      const labelFont = Math.max(14, Math.round(minDim * 0.032));
      ctx.font = `600 ${labelFont}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillStyle = style.strokeStyle === "ripped_paper" ? "#2B2A2E" : style.inkColor;
      const lblLines = wrapText(ctx, safeStatLabel, cardW - 48).slice(0, 2);
      const lblBaseY = shiftedCardY + shiftedCardH * (lblLines.length > 1 ? 0.78 : 0.82);
      lblLines.forEach((ln, idx) => {
        ctx.fillText(ln, cardCenterX, lblBaseY + idx * labelFont * 1.2);
      });
    }
    ctx.restore();

    if (illuBelow) {
      const botY = shiftedCardY + shiftedCardH + (contentBottom - (shiftedCardY + shiftedCardH)) * 0.52;
      const botH = Math.max(100, contentBottom - (shiftedCardY + shiftedCardH) - h * 0.01);
      drawIllustration2d(ctx, motif, centerX, botY, contentW * 0.72, botH, progress, globalTime, style, accentColor);
    }
  } else if (preset === "photo_showcase") {
    const photoUrl =
      scene.customImageDataUrl ||
      (scene.photoIndex >= 0 && scene.photoIndex < data.photoUrls.length
        ? data.photoUrls[scene.photoIndex]
        : data.photoUrls[0]);
    const img = photoUrl ? data.loadedImages.get(photoUrl) : undefined;

    const headFont = Math.max(20, Math.round(minDim * 0.05));
    const displayFont =
      style.strokeStyle === "ripped_paper"
        ? `"Space Mono", "Plus Jakarta Sans", monospace`
        : style.strokeStyle === "hand_drawn" || style.strokeStyle === "cutout_shadow"
          ? `"Baloo 2", "Plus Jakarta Sans", sans-serif`
          : `"Plus Jakarta Sans", sans-serif`;
    ctx.font = `800 ${headFont}px ${displayFont}`;
    ctx.fillStyle = style.inkColor;
    ctx.textAlign = "center";

    const headLines = wrapText(ctx, scene.headline, contentW).slice(0, 2);
    const headY = flipSide ? contentBottom - headLines.length * headFont * 1.15 - h * 0.015 : contentTop + headFont * 0.8;
    const headDir = getDirectionalOffset(data.sceneIndex, 1, entry, w, h);
    ctx.save();
    ctx.globalAlpha = entry;
    headLines.forEach((line, idx) => {
      ctx.fillText(line, centerX + headDir.dx * 0.4, headY + idx * headFont * 1.15 + headDir.dy * 0.4);
    });
    ctx.restore();

    const frameTop = flipSide ? contentTop + h * 0.015 : headY + headLines.length * headFont * 1.15 + h * 0.035;
    const availH = (flipSide ? headY - h * 0.035 : contentBottom - h * 0.03) - frameTop;
    const frameW = Math.min(contentW * 0.88, availH * (isWide ? 1.35 : 0.95));
    const frameH = Math.min(availH, frameW * (isWide ? 0.72 : 1.05));
    const frameX = centerX - frameW / 2;
    const frameY = frameTop + (availH - frameH) / 2;

    const tiltSign = flipSide ? 1 : -1;
    const tilt =
      style.strokeStyle === "hand_drawn" || style.strokeStyle === "cutout_shadow" || style.strokeStyle === "ripped_paper"
        ? tiltSign * 0.026 * Math.sin(progress * Math.PI)
        : tiltSign * 0.012 * (1 - entry);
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
      const zoom = flipSide ? 1.1 - progress * 0.08 : 1 + progress * 0.09;
      const panShift = (progress - 0.5) * iw * 0.04 * (flipSide ? -1 : 1);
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
      ctx.drawImage(img, ix + (iw - dw) / 2 + panShift, iy + (ih - dh) / 2, dw, dh);
    } else if (show2d) {
      drawIllustration2d(ctx, motif, ix + iw / 2, iy + ih / 2, iw * 0.92, ih * 0.92, progress, globalTime, style, accentColor);
    } else {
      ctx.fillStyle = `${accentColor}20`;
      ctx.fillRect(ix, iy, iw, ih);
    }
    ctx.restore();
  } else if (preset === "checklist" || preset === "flowchart") {
    const headFont = Math.max(20, Math.round(minDim * 0.048));
    const displayFont =
      style.strokeStyle === "ripped_paper"
        ? `"Space Mono", "Plus Jakarta Sans", monospace`
        : style.strokeStyle === "hand_drawn" || style.strokeStyle === "cutout_shadow"
          ? `"Baloo 2", "Plus Jakarta Sans", sans-serif`
          : `"Plus Jakarta Sans", sans-serif`;
    ctx.font = `800 ${headFont}px ${displayFont}`;
    ctx.fillStyle = style.inkColor;
    ctx.textAlign = "center";
    const headLines = wrapText(ctx, scene.headline, contentW).slice(0, 2);
    const headY = contentTop + headFont * 0.7;
    ctx.save();
    ctx.globalAlpha = entry;
    headLines.forEach((line, idx) => {
      ctx.fillText(line, centerX, headY + idx * headFont * 1.15);
    });
    ctx.restore();

    const items =
      scene.bullets && scene.bullets.length > 0
        ? scene.bullets.slice(0, 4)
        : ["Langkah Pertama", "Proses Cepat", "Hasil Maksimal"];

    const afterHeadY = headY + headLines.length * headFont * 1.15 + h * 0.025;
    let listTop = afterHeadY;
    let cardW = Math.min(contentW, isWide ? w * 0.68 : contentW);
    let cardX = centerX - cardW / 2;

    if (show2d) {
      if (isWide) {
        const illusW = contentW * 0.34;
        const illusH = contentBottom - afterHeadY - 10;
        const illusX = flipSide ? w - padX - illusW * 0.48 : padX + illusW * 0.48;
        drawIllustration2d(ctx, motif, illusX, afterHeadY + illusH * 0.5, illusW, illusH, progress, globalTime, style, accentColor);
        cardW = contentW * 0.6;
        cardX = flipSide ? padX : w - padX - cardW;
      } else if (flipSide) {
        // Alternate portrait layout: List first, 2D illustration anchored cleanly below
        const listShareH = Math.min((contentBottom - afterHeadY) * 0.64, h * 0.4);
        const illusTopY = afterHeadY + listShareH + h * 0.02;
        const illusH = Math.max(95, contentBottom - illusTopY - 6);
        drawIllustration2d(ctx, motif, centerX, illusTopY + illusH * 0.5, contentW * 0.74, illusH, progress, globalTime, style, accentColor);
      } else {
        const illusH = Math.min(contentH * 0.28, (contentBottom - afterHeadY) * 0.34);
        drawIllustration2d(ctx, motif, centerX, afterHeadY + illusH * 0.5, contentW * 0.72, illusH, progress, globalTime, style, accentColor);
        listTop = afterHeadY + illusH + h * 0.02;
      }
    }

    const availH =
      show2d && !isWide && flipSide
        ? Math.min((contentBottom - afterHeadY) * 0.62, h * 0.38)
        : Math.max(120, contentBottom - listTop - h * 0.015);
    const rowGap = Math.max(10, availH * 0.055);
    const rowH = Math.min(h * 0.13, (availH - rowGap * (items.length - 1)) / items.length);
    const badgeContrast = getContrastOnHex(accentColor);

    items.forEach((item, idx) => {
      const stagger = clamp01((progress - idx * 0.14) / 0.24);
      const e = easeOutCubic(stagger);
      const slideSign = idx % 2 === 0 ? -1 : 1;
      const rx = flipSide ? cardX + (1 - e) * slideSign * w * 0.07 : cardX;
      const ry = listTop + idx * (rowH + rowGap) + (flipSide ? 0 : (1 - e) * 20);

      ctx.save();
      ctx.globalAlpha = e;
      drawStyledCard(ctx, rx, ry, cardW, rowH, 16, style, accentColor);

      const badgeR = Math.min(18, rowH * 0.28);
      const bx = rx + badgeR + 16;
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

      const textStartX = bx + badgeR + 14;
      const textMaxW = rx + cardW - 18 - textStartX;
      let itemFont = Math.max(13, Math.min(Math.round(rowH * 0.34), Math.round(minDim * 0.035)));
      ctx.font = `700 ${itemFont}px "Plus Jakarta Sans", sans-serif`;
      let itemLines = wrapText(ctx, item, textMaxW);
      if (itemLines.length > 2) {
        itemFont = Math.max(12, Math.round(itemFont * 0.85));
        ctx.font = `700 ${itemFont}px "Plus Jakarta Sans", sans-serif`;
        itemLines = wrapText(ctx, item, textMaxW).slice(0, 2);
      }
      ctx.fillStyle = style.strokeStyle === "ripped_paper" ? "#2B2A2E" : style.inkColor;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      const lineGap = itemFont * 1.18;
      itemLines.forEach((ln, lIdx) => {
        const ly = by - ((itemLines.length - 1) * lineGap) / 2 + lIdx * lineGap;
        ctx.fillText(ln, textStartX, ly);
      });

      if (preset === "flowchart" && idx < items.length - 1) {
        const cxLine = rx + cardW / 2;
        ctx.strokeStyle = accentColor;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(cxLine, ry + rowH + 2);
        ctx.lineTo(cxLine, ry + rowH + rowGap - 2);
        ctx.stroke();

        // Moving pulse dot down connector
        const pulse = (progress * 3 + idx * 0.3) % 1;
        ctx.fillStyle = accentColor;
        ctx.beginPath();
        ctx.arc(cxLine, ry + rowH + 2 + pulse * Math.max(2, rowGap - 4), 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    });
  } else if (preset === "split_compare") {
    const headFont = Math.max(20, Math.round(minDim * 0.048));
    const displayFont =
      style.strokeStyle === "ripped_paper"
        ? `"Space Mono", "Plus Jakarta Sans", monospace`
        : style.strokeStyle === "hand_drawn" || style.strokeStyle === "cutout_shadow"
          ? `"Baloo 2", "Plus Jakarta Sans", sans-serif`
          : `"Plus Jakarta Sans", sans-serif`;
    ctx.font = `800 ${headFont}px ${displayFont}`;
    ctx.fillStyle = style.inkColor;
    ctx.textAlign = "center";
    ctx.save();
    ctx.globalAlpha = entry;
    const headLines = wrapText(ctx, scene.headline, contentW).slice(0, 2);
    const headY = contentTop + headFont * 0.7;
    headLines.forEach((ln, idx) => {
      ctx.fillText(ln, centerX, headY + idx * headFont * 1.15);
    });
    ctx.restore();

    const afterHead = headY + headLines.length * headFont * 1.15 + h * 0.03;
    const leftText = scene.bullets[0]?.trim() || "Cara lama yang makan waktu";
    const rightText = scene.bullets[1]?.trim() || scene.headline || "Langkah praktis lebih rapi";
    const cardInk = style.strokeStyle === "ripped_paper" ? "#2B2A2E" : style.inkColor;
    const cardMuted = style.strokeStyle === "ripped_paper" ? "#5E5649" : style.mutedColor;

    if (flipSide && (isWide || contentW >= 420)) {
      // Side-by-side 2-column vs layout!
      const colGap = Math.max(14, contentW * 0.035);
      const colW = (contentW - colGap) / 2;
      const illuZone = show2d ? Math.min(contentH * 0.28, (contentBottom - afterHead) * 0.34) : 0;
      const colH = Math.min(contentBottom - afterHead - illuZone - 18, h * 0.36);
      const leftX = padX - (1 - entry) * w * 0.08;
      const e2 = clamp01(easeOutBack((progress - 0.16) / 0.28));
      const rightX = padX + colW + colGap + (1 - e2) * w * 0.08;

      if (show2d) {
        drawIllustration2d(
          ctx,
          motif,
          centerX,
          afterHead + colH + illuZone * 0.55,
          contentW * 0.72,
          illuZone,
          progress,
          globalTime,
          style,
          accentColor
        );
      }

      ctx.save();
      ctx.globalAlpha = entry;
      drawStyledCard(ctx, leftX, afterHead, colW, colH, 18, style, cardMuted);
      const tagFont = Math.max(12, Math.round(minDim * 0.025));
      ctx.fillStyle = cardMuted;
      ctx.font = `700 ${tagFont}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText("SEBELUMNYA", leftX + 16, afterHead + colH * 0.22);
      ctx.fillStyle = cardInk;
      const cmpF = Math.max(14, Math.round(minDim * 0.031));
      ctx.font = `700 ${cmpF}px "Plus Jakarta Sans", sans-serif`;
      wrapText(ctx, leftText, colW - 32).slice(0, 3).forEach((ln, idx) => {
        ctx.fillText(ln, leftX + 16, afterHead + colH * 0.45 + idx * cmpF * 1.22);
      });
      ctx.restore();

      ctx.save();
      ctx.globalAlpha = e2;
      drawStyledCard(ctx, rightX, afterHead, colW, colH, 18, style, accentColor);
      ctx.fillStyle = accentColor;
      ctx.font = `800 ${tagFont}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText("SOLUSINYA", rightX + 16, afterHead + colH * 0.22);
      ctx.fillStyle = cardInk;
      ctx.font = `800 ${cmpF}px "Plus Jakarta Sans", sans-serif`;
      wrapText(ctx, rightText, colW - 32).slice(0, 3).forEach((ln, idx) => {
        ctx.fillText(ln, rightX + 16, afterHead + colH * 0.45 + idx * cmpF * 1.22);
      });
      ctx.restore();
    } else {
      const boxTop = afterHead;
      const boxH = (contentBottom - boxTop - 22) * 0.45;
      const boxW = isWide && show2d ? contentW * 0.6 : Math.min(contentW, isWide ? w * 0.68 : contentW);
      const boxX = isWide && show2d ? w - padX - boxW : centerX - boxW / 2;

      if (show2d && isWide) {
        drawIllustration2d(ctx, motif, padX + contentW * 0.18, boxTop + boxH, contentW * 0.34, boxH * 1.85, progress, globalTime, style, accentColor);
      }

      const b1X = boxX - (1 - entry) * w * 0.07;
      ctx.save();
      ctx.globalAlpha = entry;
      drawStyledCard(ctx, b1X, boxTop, boxW, boxH, 18, style, cardMuted);
      const tagFont = Math.max(12, Math.min(Math.round(boxH * 0.16), Math.round(minDim * 0.028)));
      ctx.fillStyle = cardMuted;
      ctx.font = `700 ${tagFont}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText("SEBELUMNYA", b1X + 24, boxTop + boxH * 0.25);
      ctx.fillStyle = cardInk;
      const cmpFont1 = Math.max(14, Math.min(Math.round(boxH * 0.22), Math.round(minDim * 0.035)));
      ctx.font = `700 ${cmpFont1}px "Plus Jakarta Sans", sans-serif`;
      const leftLines = wrapText(ctx, leftText, boxW - 48).slice(0, 2);
      leftLines.forEach((ln, idx) => {
        ctx.fillText(ln, b1X + 24, boxTop + boxH * (leftLines.length > 1 ? 0.52 : 0.62) + idx * cmpFont1 * 1.2);
      });
      ctx.restore();

      const e2 = clamp01(easeOutBack((progress - 0.18) / 0.28));
      const b2X = boxX + (1 - e2) * w * 0.07;
      ctx.save();
      ctx.globalAlpha = e2;
      const box2Y = boxTop + boxH + 18;
      drawStyledCard(ctx, b2X, box2Y, boxW, boxH, 18, style, accentColor);
      ctx.fillStyle = accentColor;
      ctx.font = `800 ${tagFont}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText("SOLUSINYA", b2X + 24, box2Y + boxH * 0.25);
      ctx.fillStyle = cardInk;
      const cmpFont2 = Math.max(14, Math.min(Math.round(boxH * 0.23), Math.round(minDim * 0.036)));
      ctx.font = `800 ${cmpFont2}px "Plus Jakarta Sans", sans-serif`;
      const rightLines = wrapText(ctx, rightText, boxW - 48).slice(0, 2);
      rightLines.forEach((ln, idx) => {
        ctx.fillText(ln, b2X + 24, box2Y + boxH * (rightLines.length > 1 ? 0.52 : 0.62) + idx * cmpFont2 * 1.2);
      });
      ctx.restore();
    }
  } else if (preset === "chat_bubble") {
    // POV / Chat HP preset: Smartphone Chat UI (Viral TikTok/Shorts Chat POV)
    const phoneW = Math.min(contentW * 0.95, isWide ? w * 0.46 : contentW);
    const phoneH = Math.min(contentH * 0.88, h * 0.62);
    const phoneX = centerX - phoneW / 2;
    const phoneY = centerY - phoneH / 2;

    ctx.save();
    ctx.globalAlpha = entry;

    // Card background
    drawStyledCard(ctx, phoneX, phoneY, phoneW, phoneH, 24, style, accentColor);

    // Chat Header Bar
    const headerH = Math.max(48, Math.round(minDim * 0.08));
    ctx.fillStyle = style.isDark ? "rgba(255, 255, 255, 0.06)" : "rgba(0, 0, 0, 0.04)";
    drawRoundedRect(ctx, phoneX, phoneY, phoneW, headerH, 24);
    ctx.fill();

    // Divider line below header
    ctx.strokeStyle = style.isDark ? "rgba(255, 255, 255, 0.08)" : "rgba(0, 0, 0, 0.08)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(phoneX, phoneY + headerH);
    ctx.lineTo(phoneX + phoneW, phoneY + headerH);
    ctx.stroke();

    // Avatar Circle
    const avatarR = Math.max(14, Math.round(headerH * 0.32));
    const avatarX = phoneX + 24 + avatarR;
    const avatarY = phoneY + headerH / 2;
    ctx.fillStyle = accentColor;
    ctx.beginPath();
    ctx.arc(avatarX, avatarY, avatarR, 0, Math.PI * 2);
    ctx.fill();

    // Online indicator green dot
    ctx.fillStyle = "#22c55e";
    ctx.beginPath();
    ctx.arc(avatarX + avatarR * 0.7, avatarY + avatarR * 0.7, 4, 0, Math.PI * 2);
    ctx.fill();

    // Contact Title / Cue
    const contactName = (cleanStageCue(scene.visualCue) || data.brandName || "Teman Chat").slice(0, 22);
    ctx.fillStyle = style.inkColor;
    ctx.font = `700 ${Math.max(13, Math.round(minDim * 0.032))}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(contactName, avatarX + avatarR + 12, avatarY - 6);

    ctx.fillStyle = "#22c55e";
    ctx.font = `600 ${Math.max(10, Math.round(minDim * 0.022))}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText("Online", avatarX + avatarR + 12, avatarY + 10);

    // Chat bubbles container
    const bodyTop = phoneY + headerH + 18;
    const maxBubbleW = phoneW - 48;

    // Bubble 1: Incoming message (Left) containing scene.headline
    const bubble1Anim = clamp01(easeOutBack((progress - 0.08) / 0.28));
    if (bubble1Anim > 0) {
      ctx.save();
      ctx.globalAlpha = bubble1Anim;
      const b1Font = Math.max(14, Math.round(minDim * 0.038));
      ctx.font = `600 ${b1Font}px "Plus Jakarta Sans", sans-serif`;
      const b1Lines = wrapText(ctx, scene.headline, maxBubbleW - 32).slice(0, 3);
      const b1LineH = b1Font * 1.3;
      const b1W = Math.min(maxBubbleW, Math.max(90, ...b1Lines.map((l) => ctx.measureText(l).width)) + 32);
      const b1H = b1Lines.length * b1LineH + 28;
      const b1X = phoneX + 18;
      const b1Y = bodyTop + (1 - bubble1Anim) * 12;

      ctx.fillStyle = style.isDark ? "rgba(30, 41, 59, 0.9)" : "rgba(241, 245, 249, 0.95)";
      drawRoundedRect(ctx, b1X, b1Y, b1W, b1H, 16);
      ctx.fill();
      ctx.strokeStyle = style.isDark ? "rgba(255, 255, 255, 0.1)" : "rgba(0, 0, 0, 0.06)";
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = style.inkColor;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      b1Lines.forEach((ln, idx) => {
        ctx.fillText(ln, b1X + 16, b1Y + 16 + idx * b1LineH + b1Font * 0.4);
      });

      ctx.fillStyle = style.mutedColor;
      ctx.font = `500 ${Math.max(9, Math.round(minDim * 0.02))}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = "right";
      ctx.fillText("10:24", b1X + b1W - 12, b1Y + b1H - 10);
      ctx.restore();

      // Bubble 2: Outgoing reply (Right) containing emphasis or bullets[0] or reply
      const replyText =
        scene.emphasis ||
        (Array.isArray(scene.bullets) && scene.bullets.length > 0 ? scene.bullets[0] : "") ||
        "Gimana kelanjutannya?";

      const bubble2Anim = clamp01(easeOutBack((progress - 0.28) / 0.28));
      if (bubble2Anim > 0 && replyText) {
        ctx.save();
        ctx.globalAlpha = bubble2Anim;
        const b2Font = Math.max(14, Math.round(minDim * 0.038));
        ctx.font = `700 ${b2Font}px "Plus Jakarta Sans", sans-serif`;
        const b2Lines = wrapText(ctx, replyText, maxBubbleW - 36).slice(0, 2);
        const b2LineH = b2Font * 1.3;
        const b2W = Math.min(maxBubbleW, Math.max(90, ...b2Lines.map((l) => ctx.measureText(l).width)) + 36);
        const b2H = b2Lines.length * b2LineH + 28;
        const b2X = phoneX + phoneW - b2W - 18;
        const b2Y = b1Y + b1H + 16 + (1 - bubble2Anim) * 12;

        ctx.fillStyle = accentColor;
        drawRoundedRect(ctx, b2X, b2Y, b2W, b2H, 16);
        ctx.fill();

        const replyContrast = getContrastOnHex(accentColor);
        ctx.fillStyle = replyContrast;
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        b2Lines.forEach((ln, idx) => {
          ctx.fillText(ln, b2X + 16, b2Y + 16 + idx * b2LineH + b2Font * 0.4);
        });

        ctx.fillStyle = replyContrast === "#FFFFFF" ? "rgba(255,255,255,0.75)" : "rgba(0,0,0,0.65)";
        ctx.font = `600 ${Math.max(9, Math.round(minDim * 0.02))}px "Plus Jakarta Sans", sans-serif`;
        ctx.textAlign = "right";
        ctx.fillText("10:25 ✓✓", b2X + b2W - 12, b2Y + b2H - 10);
        ctx.restore();

        // Bubble 3: Optional follow-up punchline or 2nd bullet
        if (Array.isArray(scene.bullets) && scene.bullets.length > 1) {
          const bubble3Anim = clamp01(easeOutBack((progress - 0.48) / 0.28));
          if (bubble3Anim > 0) {
            ctx.save();
            ctx.globalAlpha = bubble3Anim;
            const b3Text = scene.bullets[1];
            const b3Lines = wrapText(ctx, b3Text, maxBubbleW - 32).slice(0, 2);
            const b3W = Math.min(maxBubbleW, Math.max(90, ...b3Lines.map((l) => ctx.measureText(l).width)) + 32);
            const b3H = b3Lines.length * b1LineH + 28;
            const b3X = phoneX + 18;
            const b3Y = b2Y + b2H + 16;

            ctx.fillStyle = style.isDark ? "rgba(30, 41, 59, 0.9)" : "rgba(241, 245, 249, 0.95)";
            drawRoundedRect(ctx, b3X, b3Y, b3W, b3H, 16);
            ctx.fill();

            ctx.fillStyle = style.inkColor;
            ctx.font = `600 ${b1Font}px "Plus Jakarta Sans", sans-serif`;
            ctx.textAlign = "left";
            ctx.textBaseline = "middle";
            b3Lines.forEach((ln, idx) => {
              ctx.fillText(ln, b3X + 16, b3Y + 16 + idx * b1LineH + b1Font * 0.4);
            });
            ctx.restore();
          }
        }
      }
    }

    ctx.restore();
  } else if (preset === "kinetic_slam") {
    // High-energy flat comic Kinetic Typography matching reference video:
    // Luckiest Guy cutout font, per-letter playful jitter, 90° rotating vertical anchor phrase, organic brush swoosh arcs, RTL support
    const rawSource = (scene.headline || scene.narasi || "IMPACT").trim();
    const cleaned = rawSource
      .replace(/\((?:mendesah|tertawa|berbisik|sedih|batuk|marah|ngos-ngosan|jeda)\)/gi, " ")
      .replace(/\s+/g, " ")
      .trim();
    const isSlamRtl = isRtlText(cleaned);
    const words = cleaned.split(/\s+/).filter(Boolean).slice(0, 9);
    const fmt = (w: string) => (isSlamRtl ? w : w === "I" || w === "i" ? "i" : w.toUpperCase());
    const splitIdx = Math.max(1, Math.min(3, Math.ceil(words.length * 0.42)));
    const anchorPhrase = words.slice(0, splitIdx).map(fmt).join(" ") || "IMPACT";
    const groupA = words.slice(splitIdx, splitIdx + 2).map(fmt).join(" ");
    const groupB = words.slice(splitIdx + 2, splitIdx + 4).map(fmt).join(" ");
    const groupC = words.slice(splitIdx + 4, splitIdx + 7).map(fmt).join(" ");

    const slamFont = (sz: number) => {
      if (isSlamRtl) {
        return applyArabicFontFallback(`800 ${Math.round(sz)}px "Cairo", "Amiri", sans-serif`, false);
      }
      return `400 ${Math.round(sz)}px "Luckiest Guy", "Baloo 2", "Plus Jakarta Sans", sans-serif`;
    };

    const drawComicLine = (
      text: string,
      x: number,
      y: number,
      sz: number,
      fillColor: string,
      align: CanvasTextAlign = "center",
      seed = 1
    ) => {
      if (!text) return;
      ctx.font = slamFont(sz);
      ctx.textBaseline = "middle";
      if (isSlamRtl) {
        ctx.textAlign = align;
        ctx.fillStyle = fillColor;
        ctx.fillText(text, x, y);
        return;
      }
      const chars = Array.from(text);
      const totalW = ctx.measureText(text).width;
      let cx = align === "center" ? x - totalW / 2 : align === "right" ? x - totalW : x;
      ctx.textAlign = "center";
      chars.forEach((ch, ci) => {
        const cw = ctx.measureText(ch).width;
        if (ch !== " ") {
          const s = (seed * 31 + ci * 97) % 100;
          const rot = ((s % 11) - 5) * 0.011;
          const dy = (((s * 3) % 7) - 3) * sz * 0.013;
          ctx.save();
          ctx.translate(cx + cw / 2, y + dy);
          ctx.rotate(rot);
          ctx.fillStyle = fillColor;
          ctx.fillText(ch, 0, 0);
          ctx.restore();
        }
        cx += cw;
      });
    };

    const drawSceneSwoosh = (
      radius: number,
      startA: number,
      sweepA: number,
      color: string,
      tRaw: number,
      thick: number
    ) => {
      const t = clamp01(tRaw);
      if (t <= 0.02 || t >= 0.995) return;
      const head = Math.min(1, t * 1.18);
      const tail = Math.max(0, (t - 0.16) * 1.15);
      const segs = 18;
      ctx.save();
      ctx.strokeStyle = color;
      ctx.fillStyle = color;
      ctx.lineCap = "round";
      for (let i = 0; i < segs; i++) {
        const f0 = i / segs;
        const a0 = startA + sweepA * (tail + (head - tail) * f0);
        const a1 = startA + sweepA * (tail + (head - tail) * ((i + 1) / segs));
        ctx.lineWidth = Math.max(2, thick * Math.sin(Math.pow(f0, 0.72) * Math.PI) * (1 - t * 0.28));
        ctx.beginPath();
        ctx.arc(0, 0, radius, a0, a1, sweepA < 0);
        ctx.stroke();
      }
      for (let d = 1; d <= 2; d++) {
        const uDot = tail - d * 0.095;
        if (uDot > -0.04 && uDot < 1) {
          const ad = startA + sweepA * uDot;
          ctx.beginPath();
          ctx.arc(Math.cos(ad) * radius, Math.sin(ad) * radius, Math.max(2, thick * (0.34 - d * 0.1)), 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    };

    const mainInk = style.isDark ? "#FFFFFF" : "#0F172A";
    const altInk =
      style.isDark
        ? (accentColor.toLowerCase() === "#facc15" ? "#38BDF8" : "#FACC15")
        : "#1E293B";
    const swooshInk = style.isDark ? "#FFFFFF" : accentColor;

    // 1. Subtle kinetic swoosh motion trails synced to scene progress
    ctx.save();
    ctx.translate(centerX, centerY);
    drawSceneSwoosh(
      minDim * 0.31,
      Math.PI * 0.15,
      (isSlamRtl ? 1 : -1) * Math.PI * 1.25,
      swooshInk,
      clamp01((progress - 0.14) / 0.48),
      Math.max(6, minDim * 0.025)
    );
    drawSceneSwoosh(
      minDim * 0.22,
      -Math.PI * 0.75,
      (isSlamRtl ? -1 : 1) * Math.PI * 1.05,
      accentColor,
      clamp01((progress - 0.42) / 0.44),
      Math.max(5, minDim * 0.019)
    );
    ctx.restore();

    // 2. Micro-tilt & gentle breathing pulse
    const beatTilt = Math.sin(progress * Math.PI * 1.8) * 0.028 * (1 - clamp01((progress - 0.85) / 0.15));
    const beatZoom = 1 + Math.sin(progress * Math.PI) * 0.04;

    ctx.save();
    ctx.direction = isSlamRtl ? "rtl" : "ltr";
    ctx.translate(centerX, centerY);
    ctx.rotate(beatTilt);
    ctx.scale(beatZoom, beatZoom);

    const fitSz = (txt: string, desired: number, maxTextW: number) => {
      let sz = desired;
      ctx.font = slamFont(sz);
      const measured = ctx.measureText(txt).width;
      if (measured > maxTextW && measured > 0) {
        sz = Math.max(18, (sz * maxTextW) / measured);
      }
      return sz;
    };

    const pHero = easeOutBack(clamp01(progress / 0.22));
    const pAnchorShift = easeOutCubic(clamp01((progress - 0.22) / 0.24));
    const pA = easeOutBack(clamp01((progress - 0.24) / 0.22));
    const pB = easeOutBack(clamp01((progress - 0.42) / 0.24));
    const pC = easeOutBack(clamp01((progress - 0.58) / 0.24));
    const hasSecondary = Boolean(groupA || groupB || groupC);
    const maxBlockW = contentW * (groupB || groupC ? 0.62 : 0.86);

    if (!hasSecondary) {
      const hSz = fitSz(anchorPhrase, minDim * 0.17, contentW * 0.88);
      ctx.save();
      ctx.scale(0.65 + 0.35 * pHero, 0.65 + 0.35 * pHero);
      ctx.globalAlpha = clamp01(progress / 0.14);
      drawComicLine(anchorPhrase, 0, 0, hSz, mainInk, "center", 7);
      ctx.restore();
    } else {
      const baseHeroSz = fitSz(anchorPhrase, minDim * 0.125, Math.min(contentW * 0.8, h * 0.52));
      const anchorSz = baseHeroSz * (1 - 0.18 * pAnchorShift);
      const anchorFinalSz = baseHeroSz * 0.82;
      const sideSign = isSlamRtl ? 1 : -1;
      const anchorAngle = sideSign * (Math.PI / 2) * pAnchorShift;

      const rowData = [
        { raw: groupA, p: pA, color: altInk, scale: 0.115 },
        { raw: groupB, p: pB, color: accentColor, scale: 0.132 },
        { raw: groupC, p: pC, color: mainInk, scale: 0.1 },
      ].filter((r) => Boolean(r.raw));

      const measuredRows = rowData.map((item) => {
        const sz = fitSz(item.raw, minDim * item.scale, maxBlockW);
        ctx.font = slamFont(sz);
        return { ...item, sz, lw: ctx.measureText(item.raw).width };
      });
      const widestRowW = Math.max(60, ...measuredRows.map((r) => r.lw));
      const anchorThick = anchorFinalSz * (isSlamRtl ? 0.92 : 0.72);
      const tightGap = Math.max(8, Math.round(anchorFinalSz * 0.22));
      const totalCompW = anchorThick + tightGap + widestRowW;
      const anchorTargetX = isSlamRtl
        ? totalCompW / 2 - anchorThick / 2
        : -totalCompW / 2 + anchorThick / 2;
      const textColX = isSlamRtl
        ? totalCompW / 2 - anchorThick - tightGap
        : -totalCompW / 2 + anchorThick + tightGap;
      const anchorX = anchorTargetX * pAnchorShift;

      ctx.save();
      ctx.translate(anchorX, 0);
      ctx.rotate(anchorAngle);
      ctx.scale(0.64 + 0.36 * pHero, 0.64 + 0.36 * pHero);
      ctx.globalAlpha = clamp01(progress / 0.12);
      drawComicLine(anchorPhrase, 0, 0, anchorSz, mainInk, "center", 11);
      ctx.restore();

      const spacing = minDim * (isSlamRtl ? 0.145 : 0.118);
      const startY = -((measuredRows.length - 1) * spacing) / 2;

      measuredRows.forEach((item, idx) => {
        if (item.p <= 0.01) return;
        const slideX = (1 - Math.min(1, item.p)) * (-sideSign) * contentW * 0.18;
        ctx.save();
        ctx.globalAlpha = clamp01(item.p * 1.6);
        ctx.translate(textColX + slideX, startY + idx * spacing);
        const popScale = 0.72 + 0.28 * item.p;
        ctx.scale(popScale, popScale);
        drawComicLine(item.raw, 0, 0, item.sz, item.color, isSlamRtl ? "right" : "left", 23 + idx * 17);
        ctx.restore();
      });
    }

    ctx.restore();
  } else {
    // kinetic_type or quote_callout: 6 Distinct Alternating Stage Compositions!
    const isQuote = preset === "quote_callout";
    const displayFont =
      style.strokeStyle === "ripped_paper"
        ? `"Space Mono", "Plus Jakarta Sans", monospace`
        : style.strokeStyle === "hand_drawn" || style.strokeStyle === "cutout_shadow"
          ? `"Baloo 2", "Plus Jakarta Sans", sans-serif`
          : `"Plus Jakarta Sans", sans-serif`;

    const safeCue = cleanStageCue(scene.visualCue);
    const stageVariant = data.sceneIndex % 6;

    const headIsRtl = isRtlText(scene.headline);
    const applyFont = (sz: number) => {
      const base = isQuote ? `400 ${Math.round(sz * 1.04)}px "Patrick Hand", cursive` : `800 ${sz}px ${displayFont}`;
      ctx.font = headIsRtl ? applyArabicFontFallback(base, isQuote) : base;
    };

    const drawHeadlineChip = (
      cx: number,
      cy: number,
      maxBoxW: number,
      maxBoxH: number,
      baseFont: number,
      animProgress: number,
      align: "center" | "left" = "center",
      accentBar = false
    ): number => {
      let headFont = baseFont;
      applyFont(headFont);
      let headLines = wrapText(ctx, scene.headline, maxBoxW - 36).slice(0, 3);
      while (headLines.length * headFont * (headIsRtl ? 1.45 : 1.2) > maxBoxH && headFont > 16) {
        headFont -= 2;
        applyFont(headFont);
        headLines = wrapText(ctx, scene.headline, maxBoxW - 36).slice(0, 3);
      }

      const lineH = headFont * (headIsRtl ? 1.48 : 1.22);
      const stripH = headLines.length * lineH + (headIsRtl ? 30 : 26);
      const stripW = Math.min(maxBoxW, Math.max(160, ...headLines.map((l) => ctx.measureText(l).width)) + 44);
      const dir = getDirectionalOffset(data.sceneIndex, 0, animProgress, w, h);

      ctx.save();
      ctx.direction = headIsRtl ? "rtl" : "ltr";
      ctx.globalAlpha = animProgress;
      ctx.translate(cx + dir.dx * 0.55, cy + dir.dy * 0.55);
      ctx.scale(dir.scale, dir.scale);

      if (accentBar) {
        ctx.fillStyle = accentColor;
        drawRoundedRect(ctx, headIsRtl ? maxBoxW / 2 - 6 : -maxBoxW / 2, -stripH / 2 + 6, 6, stripH - 12, 3);
        ctx.fill();
      } else if (style.strokeStyle === "ripped_paper") {
        ctx.rotate(flipSide ? 0.018 : -0.02);
        drawPaperPiece(
          ctx,
          () => {
            ctx.beginPath();
            ctx.rect(-stripW / 2, -stripH / 2, stripW, stripH);
          },
          "#FBF6E9"
        );
      } else if (isQuote || stageVariant === 1 || stageVariant === 3) {
        drawStyledCard(ctx, -stripW / 2, -stripH / 2, stripW, stripH, 16, style, accentColor);
      } else {
        ctx.fillStyle = `${accentColor}26`;
        drawRoundedRect(ctx, -stripW / 2, -stripH / 2, stripW, stripH, 14);
        ctx.fill();
      }

      const textColor =
        !accentBar && (style.strokeStyle === "ripped_paper" || isQuote || stageVariant === 1 || stageVariant === 3)
          ? style.strokeStyle === "ripped_paper"
            ? "#2B2A2E"
            : style.inkColor
          : style.inkColor;

      ctx.fillStyle = textColor;
      const effectiveAlign: CanvasTextAlign =
        align === "left" ? (headIsRtl ? "right" : "left") : "center";
      ctx.textAlign = effectiveAlign;
      ctx.textBaseline = "middle";
      applyFont(headFont);
      const tx = align === "left" ? (headIsRtl ? maxBoxW / 2 - 18 : -maxBoxW / 2 + 18) : 0;
      headLines.forEach((ln, idx) => {
        ctx.fillText(ln, tx, -((headLines.length - 1) * lineH) / 2 + idx * lineH);
      });
      ctx.restore();
      return stripH;
    };

    if (show2d) {
      if (isWide) {
        // Wide 16:9: Alternate Left/Right + Spotlight vs Framed Card!
        const illuOnRight = data.sceneIndex % 2 === 1;
        const illuW = contentW * 0.42;
        const illuCX = illuOnRight ? w - padX - illuW * 0.5 : padX + illuW * 0.5;
        drawIllustration2d(ctx, motif, illuCX, centerY, illuW, contentH * 0.88, progress, globalTime, style, accentColor);

        const textCardW = contentW * 0.54;
        const textCardH = contentH * 0.72;
        const textCardX = illuOnRight ? padX : w - padX - textCardW;
        const textCardY = centerY - textCardH / 2;
        const textCX = textCardX + textCardW / 2;

        if (isQuote || style.strokeStyle === "ripped_paper" || data.sceneIndex % 3 === 2) {
          ctx.save();
          ctx.globalAlpha = entry;
          drawStyledCard(ctx, textCardX, textCardY, textCardW, textCardH, 22, style, accentColor);
          ctx.restore();
        }

        let headFont = Math.max(20, Math.round(minDim * 0.056));
        applyFont(headFont);
        let lines = wrapText(ctx, scene.headline, textCardW - 40);
        while (lines.length * headFont * 1.24 + 44 > textCardH && headFont > 18) {
          headFont -= 2;
          applyFont(headFont);
          lines = wrapText(ctx, scene.headline, textCardW - 40);
        }

        ctx.fillStyle = style.strokeStyle === "ripped_paper" ? "#2B2A2E" : style.inkColor;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        const lineH = headFont * 1.24;
        const startY = centerY - (lines.length * lineH) / 2 + lineH / 2;
        lines.forEach((line, idx) => {
          const lineAnim = easeOutCubic((progress - idx * 0.08) / 0.25);
          const dir = getDirectionalOffset(data.sceneIndex, idx, lineAnim, w, h);
          ctx.save();
          ctx.globalAlpha = lineAnim;
          ctx.fillText(line, textCX + dir.dx * 0.45, startY + idx * lineH + dir.dy * 0.45);
          ctx.restore();
        });

        if (safeCue) {
          const cueFont = Math.max(13, Math.round(minDim * 0.026));
          ctx.font = `600 ${cueFont}px "Plus Jakarta Sans", sans-serif`;
          ctx.fillStyle = style.strokeStyle === "ripped_paper" ? "#5E5649" : style.mutedColor;
          ctx.fillText(safeCue, textCX, startY + lines.length * lineH + 14);
        }
      } else if (stageVariant === 1) {
        // Variant 1: Upper oversized 2D Hero + Bold Bottom Callout Card rising up!
        const stripH = Math.min(contentH * 0.24, h * 0.145);
        const illuH = Math.max(140, contentH - stripH - h * 0.035);
        drawIllustration2d(
          ctx,
          motif,
          centerX,
          contentTop + illuH * 0.5,
          contentW * 0.96,
          illuH,
          progress,
          globalTime,
          style,
          accentColor
        );
        drawHeadlineChip(
          centerX,
          contentBottom - stripH * 0.5 - (safeCue ? h * 0.035 : 0),
          Math.min(contentW, w * 0.88),
          stripH,
          Math.max(19, Math.round(minDim * 0.049)),
          entry
        );
      } else if (stageVariant === 2) {
        // Variant 2: Asymmetric Left-Right Split (even in Portrait 9:16!)
        const splitLeft = data.sceneIndex % 2 === 0;
        const illuW = contentW * 0.47;
        const textW = contentW * 0.49;
        const illuCX = splitLeft ? padX + illuW * 0.5 : w - padX - illuW * 0.5;
        const textCX = splitLeft ? w - padX - textW * 0.5 : padX + textW * 0.5;

        drawIllustration2d(
          ctx,
          motif,
          illuCX,
          centerY - h * 0.02,
          illuW * 1.06,
          contentH * 0.72,
          progress,
          globalTime,
          style,
          accentColor
        );

        let headFont = Math.max(18, Math.round(minDim * 0.048));
        applyFont(headFont);
        const lines = wrapText(ctx, scene.headline, textW - 14).slice(0, 4);
        const lineH = headFont * 1.24;
        const blockStartY = centerY - ((lines.length - 1) * lineH) / 2;

        lines.forEach((line, idx) => {
          const lineAnim = easeOutCubic((progress - idx * 0.09) / 0.26);
          const slideX = (1 - lineAnim) * (splitLeft ? w * 0.07 : -w * 0.07);
          ctx.save();
          ctx.globalAlpha = lineAnim;
          ctx.fillStyle = style.inkColor;
          ctx.textAlign = splitLeft ? "left" : "right";
          ctx.textBaseline = "middle";
          const tx = splitLeft ? textCX - textW * 0.45 : textCX + textW * 0.45;
          ctx.fillText(line, tx + slideX, blockStartY + idx * lineH);
          ctx.restore();
        });

        // Crisp accent bar under split headline
        const barW = Math.min(textW * 0.55, 120) * entry;
        ctx.save();
        ctx.fillStyle = accentColor;
        const barX = splitLeft ? textCX - textW * 0.45 : textCX + textW * 0.45 - barW;
        drawRoundedRect(ctx, barX, blockStartY + lines.length * lineH - lineH * 0.25, barW, 5, 3);
        ctx.fill();
        ctx.restore();
      } else if (stageVariant === 3) {
        // Variant 3: Centerpiece Spotlight Halo + Overlapping Floating Ribbon
        ctx.save();
        const haloR = minDim * 0.38 * (0.88 + 0.12 * pop);
        const halo = ctx.createRadialGradient(centerX, centerY - h * 0.03, 12, centerX, centerY - h * 0.03, haloR);
        halo.addColorStop(0, `${accentColor}38`);
        halo.addColorStop(0.65, `${accentColor}12`);
        halo.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(centerX, centerY - h * 0.03, haloR, 0, Math.PI * 2);
        ctx.fill();

        // Dashed rotating focus orbit ring
        ctx.translate(centerX, centerY - h * 0.03);
        ctx.rotate(globalTime * 0.32);
        ctx.strokeStyle = `${accentColor}55`;
        ctx.lineWidth = 2.2;
        ctx.setLineDash([14, 10]);
        ctx.beginPath();
        ctx.arc(0, 0, haloR * 0.78, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();

        drawIllustration2d(
          ctx,
          motif,
          centerX,
          centerY - h * 0.04,
          contentW * 0.88,
          contentH * 0.74,
          progress,
          globalTime,
          style,
          accentColor
        );
        drawHeadlineChip(
          centerX,
          contentBottom - contentH * 0.14,
          Math.min(contentW, w * 0.86),
          contentH * 0.22,
          Math.max(19, Math.round(minDim * 0.05)),
          pop
        );
      } else if (stageVariant === 4) {
        // Variant 4: Editorial Left-Anchor Headline + Bottom-Right Visual Reveal
        const headBoxW = contentW * 0.92;
        const headH = Math.min(contentH * 0.28, h * 0.16);
        drawHeadlineChip(
          centerX - contentW * 0.02,
          contentTop + headH * 0.5,
          headBoxW,
          headH,
          Math.max(21, Math.round(minDim * 0.054)),
          entry,
          "left",
          true
        );

        const illuTop = contentTop + headH + h * 0.025;
        const illuH = Math.max(130, contentBottom - illuTop - h * 0.02);
        const illuShiftX = contentW * 0.04;
        drawIllustration2d(
          ctx,
          motif,
          centerX + illuShiftX,
          illuTop + illuH * 0.5,
          contentW * 0.88,
          illuH,
          progress,
          globalTime,
          style,
          accentColor
        );
      } else if (stageVariant === 5) {
        // Variant 5: Full Framed Poster Card Stage containing both illustration & headline
        const posterW = Math.min(contentW, w * 0.88);
        const posterH = Math.min(contentH * 0.92, h * 0.58);
        const posterX = centerX - posterW / 2;
        const posterY = centerY - posterH / 2;

        ctx.save();
        ctx.globalAlpha = entry;
        ctx.translate(centerX, centerY);
        ctx.rotate((1 - entry) * -0.04 + Math.sin(progress * Math.PI) * 0.012);
        ctx.scale(0.9 + 0.1 * pop, 0.9 + 0.1 * pop);
        ctx.translate(-centerX, -centerY);

        drawStyledCard(ctx, posterX, posterY, posterW, posterH, 24, style, accentColor);

        const illuH = posterH * 0.6;
        drawIllustration2d(
          ctx,
          motif,
          centerX,
          posterY + posterH * 0.36,
          posterW * 0.84,
          illuH,
          progress,
          globalTime,
          style,
          accentColor
        );

        let headFont = Math.max(19, Math.round(minDim * 0.048));
        applyFont(headFont);
        const lines = wrapText(ctx, scene.headline, posterW - 44).slice(0, 2);
        const lineH = headFont * 1.2;
        ctx.fillStyle = style.strokeStyle === "ripped_paper" ? "#2B2A2E" : style.inkColor;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        const baseY = posterY + posterH * (lines.length > 1 ? 0.78 : 0.82);
        lines.forEach((ln, idx) => {
          ctx.fillText(ln, centerX, baseY + idx * lineH);
        });
        ctx.restore();
      } else {
        // Variant 0: Top Banner + Central 2D Stage
        const stripY = contentTop + h * 0.015;
        const maxStripH = contentH * 0.24;
        const actualStripH = drawHeadlineChip(
          centerX,
          stripY + maxStripH * 0.42,
          Math.min(contentW, w * 0.86),
          maxStripH,
          Math.max(20, Math.round(minDim * 0.052)),
          entry
        );
        const illuTop = stripY + actualStripH + h * 0.03;
        const cueSpace = safeCue ? h * 0.055 : h * 0.015;
        const illuH = Math.max(120, contentBottom - illuTop - cueSpace);
        drawIllustration2d(
          ctx,
          motif,
          centerX,
          illuTop + illuH * 0.5,
          contentW * 0.92,
          illuH,
          progress,
          globalTime,
          style,
          accentColor
        );
      }

      if (safeCue && !isWide && stageVariant === 0) {
        const cueFont = Math.max(13, Math.round(minDim * 0.027));
        ctx.save();
        ctx.font = `600 ${cueFont}px "Plus Jakarta Sans", sans-serif`;
        ctx.fillStyle = style.mutedColor;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.globalAlpha = easeOutCubic((progress - 0.15) / 0.25);
        ctx.fillText(safeCue, centerX, contentBottom - cueFont * 0.9);
        ctx.restore();
      }
    } else {
      // Classic text-focused kinetic_type / quote_callout when illustration2dEnabled is off
      const cardW = Math.min(contentW, isWide ? w * 0.72 : contentW);
      const cardH = Math.min(contentH * 0.8, h * 0.56);
      const cardX = centerX - cardW / 2;
      const cardY = centerY - cardH / 2;

      if (isQuote || stageVariant % 2 === 1) {
        ctx.save();
        ctx.globalAlpha = entry;
        drawStyledCard(ctx, cardX, cardY, cardW, cardH, 26, style, accentColor);
        ctx.restore();
      }

      const cueFont = Math.max(13, Math.round(minDim * 0.028));
      ctx.font = `600 ${cueFont}px "Plus Jakarta Sans", sans-serif`;
      const cueLines = safeCue ? wrapText(ctx, safeCue, cardW - 56).slice(0, 2) : [];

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

      ctx.fillStyle = (isQuote || stageVariant % 2 === 1) && style.strokeStyle === "ripped_paper" ? "#2B2A2E" : style.inkColor;
      lines.forEach((line, idx) => {
        const lineAnim = easeOutCubic((progress - idx * 0.08) / 0.25);
        const dir = getDirectionalOffset(data.sceneIndex, idx, lineAnim, w, h);
        ctx.save();
        ctx.globalAlpha = lineAnim;
        ctx.fillText(line, centerX + dir.dx * 0.4, startY + idx * lineH + dir.dy * 0.4);
        ctx.restore();
      });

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
  }

  if (data.character && preset !== "chat_bubble" && !isCuratedDemo) {
    const activePose =
      scene.characterPose && scene.characterPose !== "auto"
        ? (scene.characterPose as CharacterPose)
        : inferCharacterPoseForScene(
            scene.visualAction,
            scene.narasi,
            scene.headline,
            data.sceneIndex
          );
    const charH = Math.min(contentH * 0.43, h * 0.28);
    const onLeft = data.sceneIndex % 2 === 1;
    const charX = onLeft ? w * 0.18 : w * 0.82;
    const charY = contentBottom - h * 0.01;
    const slideShift = (1 - entry) * (onLeft ? -w * 0.08 : w * 0.08);
    ctx.save();
    ctx.globalAlpha = entry;
    drawFacelessCharacter(ctx, charX + slideShift, charY, charH, globalTime, data.character, {
      pose: activePose,
      facing: onLeft ? 1 : -1,
    });
    ctx.restore();
  }

  ctx.restore();
  drawSubtitles(ctx, w, h, safeData);
  drawWatermark(ctx, w, h, safeData);
}

function drawWatermark(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  data: RenderContextData
) {
  if (data.hideChrome) return;
  const text = typeof data.watermarkText === "string" ? data.watermarkText.trim() : "";
  if (!text) return;

  const pos = data.watermarkPosition || "bottom_right";
  const minDim = Math.min(w, h);
  const fontSize = Math.max(12, Math.round(minDim * 0.026));
  const isRtl = isRtlText(text);

  ctx.save();
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
  ctx.shadowBlur = 0;
  ctx.shadowColor = "transparent";
  if ("filter" in ctx) ctx.filter = "none";
  ctx.direction = isRtl ? "rtl" : "ltr";

  const baseFont = `700 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
  ctx.font = isRtl ? applyArabicFontFallback(baseFont, false) : baseFont;
  ctx.textBaseline = "middle";

  const paddingX = 14;
  const paddingY = 7;
  const textW = ctx.measureText(text).width;
  const dotR = 3.5;
  const pillW = textW + paddingX * 2 + dotR * 2 + 6;
  const pillH = fontSize + paddingY * 2 + (isRtl ? 4 : 0);
  const margin = Math.max(16, Math.round(minDim * 0.03));

  let pillX = w - pillW - margin;
  let pillY = h - pillH - margin;

  if (pos === "top_left") {
    pillX = margin;
    pillY = margin;
  } else if (pos === "top_right") {
    pillX = w - pillW - margin;
    pillY = margin;
  } else if (pos === "bottom_left") {
    pillX = margin;
    pillY = h - pillH - margin;
  } else {
    // bottom_right
    pillX = w - pillW - margin;
    pillY = h - pillH - margin;
  }

  // Sleek translucent dark pill with subtle glow/border
  ctx.fillStyle = "rgba(6, 9, 19, 0.78)";
  drawRoundedRect(ctx, pillX, pillY, pillW, pillH, pillH / 2);
  ctx.fill();

  ctx.strokeStyle = "rgba(255, 255, 255, 0.28)";
  ctx.lineWidth = 1.25;
  ctx.stroke();

  // Accent pulse dot
  const dotX = isRtl ? pillX + pillW - paddingX - dotR : pillX + paddingX + dotR;
  ctx.fillStyle = data.accentColor || "#00f0ff";
  ctx.beginPath();
  ctx.arc(dotX, pillY + pillH / 2, dotR, 0, Math.PI * 2);
  ctx.fill();

  // Watermark text
  ctx.fillStyle = "rgba(255, 255, 255, 0.95)";
  ctx.textAlign = isRtl ? "right" : "left";
  const textX = isRtl ? dotX - dotR - 6 : dotX + dotR + 6;
  ctx.fillText(text, textX, pillY + pillH / 2 + 0.5);

  ctx.restore();
}

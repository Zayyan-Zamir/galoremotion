import { SceneItem, SubtitleStyle, VisualStyle } from "../types/motion";
import {
  clamp01,
  drawIllustration2d,
  drawLayeredDisc,
  drawPaperFoldCrease,
  drawPaperLeaf,
  drawPaperPiece,
  drawPaperStar,
  easeOutBack,
  easeOutCubic,
  inferIllustration2d,
  runCustomSceneCode,
  traceRippedRectPath,
} from "./illustration2d";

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
  illustration2dEnabled?: boolean;
  loadedImages: Map<string, HTMLImageElement>;
  photoUrls: string[];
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
  return style.pattern === "washi_sobekan" ? cycle[sceneIndex % 3] : "paper";
}

function getEffectiveStyleForScene(style: VisualStyle, scene: SceneItem, sceneIndex: number): VisualStyle {
  if (style.pattern !== "washi_sobekan") return style;
  const mood = resolveEffectiveMood(style, scene, sceneIndex);
  if (mood === "night") {
    return {
      ...style,
      bgColor: style.bgSpec?.night?.top || "#26365A",
      surfaceColor: "#FBF6E9",
      inkColor: "#FBF6E9",
      mutedColor: "rgba(251, 246, 233, 0.72)",
      isDark: true,
    };
  }
  if (mood === "dusk") {
    return {
      ...style,
      bgColor: style.bgSpec?.dusk?.top || "#F1DFC4",
      surfaceColor: "#FBF6E9",
      inkColor: "#2B2A2E",
      mutedColor: "#5E5649",
      isDark: false,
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
    ctx.strokeStyle = "rgba(34, 211, 238, 0.08)";
    ctx.lineWidth = 1;
    const gap = Math.round(w * 0.08);
    for (let x = 0; x < w; x += gap) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    const scanY = ((t * 90) % (h + 200)) - 100;
    const beam = ctx.createLinearGradient(0, scanY - 60, 0, scanY + 60);
    beam.addColorStop(0, "rgba(34, 211, 238, 0)");
    beam.addColorStop(0.5, "rgba(34, 211, 238, 0.09)");
    beam.addColorStop(1, "rgba(34, 211, 238, 0)");
    ctx.fillStyle = beam;
    ctx.fillRect(0, scanY - 60, w, 120);
  } else if (style.pattern === "paper_grain") {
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

  const minDim = Math.min(w, h);
  const maxW = w * 0.84;
  const centerY = h * 0.875;

  ctx.save();

  if (data.subtitleStyle === "karaoke_pop" || data.subtitleStyle === "stiker_kertas") {
    const isSticker = data.subtitleStyle === "stiker_kertas";
    const fontSize = Math.max(18, Math.round(minDim * (isSticker ? 0.042 : 0.044)));
    ctx.font = isSticker
      ? `700 ${fontSize}px "Space Mono", "Plus Jakarta Sans", monospace`
      : `800 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
    ctx.textBaseline = "middle";

    const chunkWords = activeText.split(/\s+/).filter(Boolean);
    const activeWordIdx = Math.max(
      0,
      Math.min(chunkWords.length - 1, Math.floor(chunkProgress * chunkWords.length))
    );

    const linesOfWords: { word: string; idx: number; width: number }[][] = [];
    let currentLine: { word: string; idx: number; width: number }[] = [];
    let currentLineW = 0;
    const spaceW = ctx.measureText(" ").width + 4;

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

    const lineH = fontSize * 1.45;
    const widest = Math.max(
      130,
      ...linesOfWords.map((ln) => ln.reduce((s, item, i) => s + item.width + (i > 0 ? spaceW : 0), 0))
    );
    const boxW = Math.min(maxW, widest + 42);
    const boxH = linesOfWords.length * lineH + 22;

    if (isSticker) {
      ctx.translate(w / 2, centerY);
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
        let cursorX = -lnW / 2;

        ln.forEach((item) => {
          const isCurrent = item.idx === activeWordIdx;
          if (isCurrent) {
            const padX = 6;
            const padY = fontSize * 0.56;
            ctx.fillStyle = data.accentColor;
            drawRoundedRect(ctx, cursorX - padX, ly - padY, item.width + padX * 2, padY * 2, 6);
            ctx.fill();
            ctx.fillStyle = activeContrast;
          } else {
            ctx.fillStyle = item.idx < activeWordIdx ? "#2B2A2E" : "rgba(43,42,46,0.62)";
          }
          ctx.textAlign = "left";
          ctx.fillText(item.word, cursorX, ly + 1);
          cursorX += item.width + spaceW;
        });
      });
      ctx.restore();
      return;
    }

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
          drawRoundedRect(ctx, cursorX - padX, ly - padY, item.width + padX * 2, padY * 2, 9);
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
      ? Math.max(20, Math.round(minDim * 0.048))
      : data.subtitleStyle === "outline_bold" || data.subtitleStyle === "yellow_cinema"
        ? Math.max(19, Math.round(minDim * 0.044))
        : data.subtitleStyle === "typewriter"
          ? Math.max(15, Math.round(minDim * 0.034))
          : Math.max(17, Math.round(minDim * 0.038));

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
    ctx.fillStyle = data.style.isDark ? "rgba(15,23,42,0.84)" : "rgba(255,255,255,0.92)";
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
  const effectiveStyle = getEffectiveStyleForScene(data.style, scene, data.sceneIndex);
  const { accentColor } = data;
  const safeData: RenderContextData = {
    ...data,
    scene,
    style: effectiveStyle,
    progress,
    globalTime,
  };

  drawBackground(ctx, w, h, effectiveStyle, accentColor, globalTime, scene, data.sceneIndex);
  drawTopHeader(ctx, w, h, safeData);

  // If scene contains custom 2D procedural Canvas code (e.g., from .satset.json or AI 2D artist)
  if (scene.customCode && scene.customCode.trim()) {
    const didRenderCustom = runCustomSceneCode(
      ctx,
      w,
      h,
      scene.customCode,
      progress,
      scene.durationSec || 4,
      effectiveStyle,
      accentColor
    );
    if (didRenderCustom) {
      drawSubtitles(ctx, w, h, safeData);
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

  const preset = scene.motionPreset || "kinetic_type";
  const isCuratedDemo = scene.id === "thumb" || scene.id.startsWith("demo-");
  const minDim = Math.min(w, h);
  const show2d = data.illustration2dEnabled !== false && scene.illustration2d !== "none";
  const motif = inferIllustration2d(scene);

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
    const cardH = Math.min(contentH * 0.84, h * 0.58);
    const cardX = isWide && show2d ? padX + w * 0.34 : centerX - cardW / 2;
    const cardY = centerY - cardH / 2;
    const cardCenterX = cardX + cardW / 2;

    if (show2d) {
      if (isWide) {
        drawIllustration2d(ctx, motif, padX + w * 0.16, centerY, w * 0.28, contentH * 0.72, progress, globalTime, style, accentColor);
      } else {
        // Neat floating 2D badge at top of stat card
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

    ctx.globalAlpha = entry;
    const shiftedCardY = !isWide && show2d ? cardY + minDim * 0.07 : cardY;
    const shiftedCardH = !isWide && show2d ? Math.min(cardH, contentBottom - shiftedCardY - 8) : cardH;
    ctx.translate(0, (1 - entry) * 24);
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
    ctx.fillStyle = accentColor;
    ctx.fillText(displayStat, cardCenterX, statCenterY);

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
  } else if (preset === "photo_showcase") {
    const photoUrl =
      scene.photoIndex >= 0 && scene.photoIndex < data.photoUrls.length
        ? data.photoUrls[scene.photoIndex]
        : data.photoUrls[0];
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
    const headY = contentTop + headFont * 0.8;
    ctx.globalAlpha = entry;
    headLines.forEach((line, idx) => {
      ctx.fillText(line, centerX, headY + idx * headFont * 1.15);
    });

    const frameTop = headY + headLines.length * headFont * 1.15 + h * 0.035;
    const availH = contentBottom - frameTop - h * 0.03;
    const frameW = Math.min(contentW * 0.88, availH * (isWide ? 1.35 : 0.95));
    const frameH = Math.min(availH, frameW * (isWide ? 0.72 : 1.05));
    const frameX = centerX - frameW / 2;
    const frameY = frameTop + (availH - frameH) / 2;

    const tilt = style.strokeStyle === "hand_drawn" || style.strokeStyle === "cutout_shadow" || style.strokeStyle === "ripped_paper"
      ? -0.025 * Math.sin(progress * Math.PI)
      : 0;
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
    } else if (show2d) {
      // Instead of boring text fallback, show full animated 2D vector illustration inside card!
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
    ctx.globalAlpha = entry;
    headLines.forEach((line, idx) => {
      ctx.fillText(line, centerX, headY + idx * headFont * 1.15);
    });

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
        drawIllustration2d(ctx, motif, padX + illusW * 0.48, afterHeadY + illusH * 0.5, illusW, illusH, progress, globalTime, style, accentColor);
        cardW = contentW * 0.6;
        cardX = w - padX - cardW;
      } else {
        const illusH = Math.min(contentH * 0.28, (contentBottom - afterHeadY) * 0.34);
        drawIllustration2d(ctx, motif, centerX, afterHeadY + illusH * 0.5, contentW * 0.72, illusH, progress, globalTime, style, accentColor);
        listTop = afterHeadY + illusH + h * 0.02;
      }
    }

    const availH = Math.max(120, contentBottom - listTop - h * 0.015);
    const rowGap = Math.max(10, availH * 0.055);
    const rowH = Math.min(h * 0.13, (availH - rowGap * (items.length - 1)) / items.length);
    const badgeContrast = getContrastOnHex(accentColor);

    items.forEach((item, idx) => {
      const stagger = clamp01((progress - idx * 0.14) / 0.24);
      const e = easeOutCubic(stagger);
      const ry = listTop + idx * (rowH + rowGap) + (1 - e) * 20;

      ctx.save();
      ctx.globalAlpha = e;
      drawStyledCard(ctx, cardX, ry, cardW, rowH, 16, style, accentColor);

      const badgeR = Math.min(18, rowH * 0.28);
      const bx = cardX + badgeR + 16;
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
      const textMaxW = cardX + cardW - 18 - textStartX;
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
        ctx.strokeStyle = accentColor;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(cardX + cardW / 2, ry + rowH + 2);
        ctx.lineTo(cardX + cardW / 2, ry + rowH + rowGap - 2);
        ctx.stroke();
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
    ctx.globalAlpha = entry;
    const headLines = wrapText(ctx, scene.headline, contentW).slice(0, 2);
    const headY = contentTop + headFont * 0.7;
    headLines.forEach((ln, idx) => {
      ctx.fillText(ln, centerX, headY + idx * headFont * 1.15);
    });

    const boxTop = headY + headLines.length * headFont * 1.15 + h * 0.03;
    const boxH = (contentBottom - boxTop - 22) * 0.45;
    const boxW = isWide && show2d ? contentW * 0.6 : Math.min(contentW, isWide ? w * 0.68 : contentW);
    const boxX = isWide && show2d ? w - padX - boxW : centerX - boxW / 2;

    if (show2d && isWide) {
      drawIllustration2d(ctx, motif, padX + contentW * 0.18, boxTop + boxH, contentW * 0.34, boxH * 1.85, progress, globalTime, style, accentColor);
    }

    const leftText = scene.bullets[0]?.trim() || "Cara lama yang makan waktu";
    const rightText = scene.bullets[1]?.trim() || scene.headline || "Langkah praktis lebih rapi";
    const cardInk = style.strokeStyle === "ripped_paper" ? "#2B2A2E" : style.inkColor;
    const cardMuted = style.strokeStyle === "ripped_paper" ? "#5E5649" : style.mutedColor;

    drawStyledCard(ctx, boxX, boxTop, boxW, boxH, 18, style, cardMuted);
    const tagFont = Math.max(12, Math.min(Math.round(boxH * 0.16), Math.round(minDim * 0.028)));
    ctx.fillStyle = cardMuted;
    ctx.font = `700 ${tagFont}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText("SEBELUMNYA", boxX + 24, boxTop + boxH * 0.25);
    ctx.fillStyle = cardInk;
    const cmpFont1 = Math.max(14, Math.min(Math.round(boxH * 0.22), Math.round(minDim * 0.035)));
    ctx.font = `700 ${cmpFont1}px "Plus Jakarta Sans", sans-serif`;
    const leftLines = wrapText(ctx, leftText, boxW - 48).slice(0, 2);
    leftLines.forEach((ln, idx) => {
      ctx.fillText(ln, boxX + 24, boxTop + boxH * (leftLines.length > 1 ? 0.52 : 0.62) + idx * cmpFont1 * 1.2);
    });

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
    ctx.fillStyle = cardInk;
    const cmpFont2 = Math.max(14, Math.min(Math.round(boxH * 0.23), Math.round(minDim * 0.036)));
    ctx.font = `800 ${cmpFont2}px "Plus Jakarta Sans", sans-serif`;
    const rightLines = wrapText(ctx, rightText, boxW - 48).slice(0, 2);
    rightLines.forEach((ln, idx) => {
      ctx.fillText(ln, boxX + 24, box2Y + boxH * (rightLines.length > 1 ? 0.52 : 0.62) + idx * cmpFont2 * 1.2);
    });
    ctx.restore();
  } else {
    // kinetic_type or quote_callout with dedicated 2D animated illustration stage!
    const isQuote = preset === "quote_callout";
    const displayFont =
      style.strokeStyle === "ripped_paper"
        ? `"Space Mono", "Plus Jakarta Sans", monospace`
        : style.strokeStyle === "hand_drawn" || style.strokeStyle === "cutout_shadow"
          ? `"Baloo 2", "Plus Jakarta Sans", sans-serif`
          : `"Plus Jakarta Sans", sans-serif`;

    const safeCue = cleanStageCue(scene.visualCue);

    if (show2d) {
      if (isWide) {
        // Landscape 16:9: 2D Illustration on left 42%, Title/Card on right 54%
        const illuW = contentW * 0.42;
        const illuCX = padX + illuW * 0.5;
        drawIllustration2d(ctx, motif, illuCX, centerY, illuW, contentH * 0.88, progress, globalTime, style, accentColor);

        const textCardW = contentW * 0.54;
        const textCardH = contentH * 0.72;
        const textCardX = w - padX - textCardW;
        const textCardY = centerY - textCardH / 2;
        const textCX = textCardX + textCardW / 2;

        if (isQuote || style.strokeStyle === "ripped_paper") {
          ctx.globalAlpha = entry;
          drawStyledCard(ctx, textCardX, textCardY, textCardW, textCardH, 22, style, accentColor);
        }

        let headFont = Math.max(20, Math.round(minDim * 0.056));
        const applyFont = (sz: number) => {
          ctx.font = isQuote ? `400 ${Math.round(sz * 1.04)}px "Patrick Hand", cursive` : `800 ${sz}px ${displayFont}`;
        };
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
          ctx.save();
          ctx.globalAlpha = lineAnim;
          ctx.fillText(line, textCX, startY + idx * lineH + (1 - lineAnim) * 14);
          ctx.restore();
        });

        if (safeCue) {
          const cueFont = Math.max(13, Math.round(minDim * 0.026));
          ctx.font = `600 ${cueFont}px "Plus Jakarta Sans", sans-serif`;
          ctx.fillStyle = style.strokeStyle === "ripped_paper" ? "#5E5649" : style.mutedColor;
          ctx.fillText(safeCue, textCX, startY + lines.length * lineH + 14);
        }
      } else {
        // Portrait / Square: Headline strip/card at top + big animated 2D illustration center stage!
        const headBoxW = Math.min(contentW, w * 0.86);
        let headFont = Math.max(20, Math.round(minDim * 0.052));
        const applyFont = (sz: number) => {
          ctx.font = isQuote ? `400 ${Math.round(sz * 1.04)}px "Patrick Hand", cursive` : `800 ${sz}px ${displayFont}`;
        };
        applyFont(headFont);
        let headLines = wrapText(ctx, scene.headline, headBoxW - 36).slice(0, 2);
        while (headLines.length * headFont * 1.2 > contentH * 0.24 && headFont > 17) {
          headFont -= 2;
          applyFont(headFont);
          headLines = wrapText(ctx, scene.headline, headBoxW - 36).slice(0, 2);
        }

        const lineH = headFont * 1.22;
        const stripH = headLines.length * lineH + 28;
        const stripW = Math.min(headBoxW, Math.max(180, ...headLines.map((l) => ctx.measureText(l).width)) + 48);
        const stripY = contentTop + h * 0.015;

        ctx.save();
        ctx.globalAlpha = entry;
        ctx.translate(centerX, stripY + stripH / 2 + (1 - entry) * 16);
        if (style.strokeStyle === "ripped_paper") {
          ctx.rotate(-0.02);
          drawPaperPiece(
            ctx,
            () => {
              ctx.beginPath();
              ctx.rect(-stripW / 2, -stripH / 2, stripW, stripH);
            },
            "#FBF6E9"
          );
        } else if (isQuote) {
          drawStyledCard(ctx, -stripW / 2, -stripH / 2, stripW, stripH, 16, style, accentColor);
        } else {
          // Subtle sweep pill behind headline
          ctx.fillStyle = `${accentColor}24`;
          drawRoundedRect(ctx, -stripW / 2, -stripH / 2, stripW, stripH, 14);
          ctx.fill();
        }

        ctx.fillStyle = style.strokeStyle === "ripped_paper" ? "#2B2A2E" : style.inkColor;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        applyFont(headFont);
        headLines.forEach((ln, idx) => {
          ctx.fillText(ln, 0, -((headLines.length - 1) * lineH) / 2 + idx * lineH);
        });
        ctx.restore();

        // Central 2D Vector Illustration stage cleanly below headline
        const illuTop = stripY + stripH + h * 0.03;
        const cueSpace = safeCue ? h * 0.055 : h * 0.015;
        const illuH = Math.max(120, contentBottom - illuTop - cueSpace);
        drawIllustration2d(ctx, motif, centerX, illuTop + illuH * 0.5, contentW * 0.92, illuH, progress, globalTime, style, accentColor);

        if (safeCue) {
          const cueFont = Math.max(13, Math.round(minDim * 0.027));
          ctx.font = `600 ${cueFont}px "Plus Jakarta Sans", sans-serif`;
          ctx.fillStyle = style.mutedColor;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.globalAlpha = easeOutCubic((progress - 0.15) / 0.25);
          ctx.fillText(safeCue, centerX, contentBottom - cueFont * 0.9);
        }
      }
    } else {
      // Classic text-focused kinetic_type / quote_callout when illustration2dEnabled is off
      const cardW = Math.min(contentW, isWide ? w * 0.72 : contentW);
      const cardH = Math.min(contentH * 0.8, h * 0.56);
      const cardX = centerX - cardW / 2;
      const cardY = centerY - cardH / 2;

      if (isQuote) {
        ctx.globalAlpha = entry;
        drawStyledCard(ctx, cardX, cardY, cardW, cardH, 26, style, accentColor);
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

      ctx.fillStyle = isQuote && style.strokeStyle === "ripped_paper" ? "#2B2A2E" : style.inkColor;
      lines.forEach((line, idx) => {
        const lineAnim = easeOutCubic((progress - idx * 0.08) / 0.25);
        ctx.save();
        ctx.globalAlpha = lineAnim;
        ctx.fillText(line, centerX, startY + idx * lineH + (1 - lineAnim) * 18);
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

  ctx.restore();
  drawSubtitles(ctx, w, h, safeData);
}

import { BUILTIN_STYLES } from "../data/presets";
import { SceneItem, SfxCue } from "../types/motion";
import { renderMotionFrame } from "./canvasRenderer";
import {
  PROMO_SCRIPT_PRESETS,
  PROMO_TEXT_STYLES,
  PROMO_VISUAL_THEMES,
  PromoTextStyleId,
  PromoVisualThemeId,
} from "./promoPresets";

export interface PromoVideoConfig {
  hookTitle: string;
  hookSubtitle: string;
  typedTopic: string;
  brandDomain: string;
  ctaLink: string;
  ctaBadge: string;
  closingSub?: string;
  visualThemeId?: PromoVisualThemeId;
  textStyleId?: PromoTextStyleId;
  previewStyleId?: string;
}

export interface PromoNarratorBeat {
  id: string;
  startSec: number;
  endSec: number;
  label: string;
  text: string;
}

export const PROMO_DURATION_SEC = 30;

export const DEFAULT_PROMO_CONFIG: PromoVideoConfig = {
  hookTitle: PROMO_SCRIPT_PRESETS[0].hookTitle,
  hookSubtitle: PROMO_SCRIPT_PRESETS[0].hookSubtitle,
  typedTopic: PROMO_SCRIPT_PRESETS[0].typedTopic,
  brandDomain: "galoremotion.xyz",
  ctaLink: "lynk.id/haeckz",
  ctaBadge: PROMO_SCRIPT_PRESETS[0].ctaBadge,
  closingSub: PROMO_SCRIPT_PRESETS[0].closingSub,
  visualThemeId: "cyber_cyan",
  textStyleId: "jakarta_bold",
  previewStyleId: "sobekan",
};

export const PROMO_NARRATOR_BEATS: PromoNarratorBeat[] = [
  {
    id: "beat-1",
    startSec: 0.2,
    endSec: 4.0,
    label: "Hook (0–4 dtk)",
    text: "Masih ngedit video animasi berjam-jam? Di Galore Motion, modal satu kalimat langsung jadi.",
  },
  {
    id: "beat-2",
    startSec: 4.3,
    endSec: 10.0,
    label: "Step 1 · Topik & Ide (4–10 dtk)",
    text: "Cukup tulis topikmu di sini, lalu klik Racik Ide. AI langsung siapkan konsepnya.",
  },
  {
    id: "beat-3",
    startSec: 10.3,
    endSec: 16.0,
    label: "Step 2 · Naskah & Suara (10–16 dtk)",
    text: "Naskah tiap scene tersusun rapi, tinggal klik untuk isi suara narator Indonesia otomatis.",
  },
  {
    id: "beat-4",
    startSec: 16.3,
    endSec: 22.0,
    label: "Step 3 · Gaya Visual (16–22 dtk)",
    text: "Pilih gaya Sobekan Kertas, Blueprint, atau Futuristik. Ilustrasi dan efek suara langsung nempel.",
  },
  {
    id: "beat-5",
    startSec: 22.3,
    endSec: 29.5,
    label: "Step 4 · Export 1080p & CTA (22–30 dtk)",
    text: "Hasilnya jernih Full HD 1080p siap upload ke TikTok dan Reels. Coba gratis sekarang di galoremotion.xyz.",
  },
];

export function getPromoSfxCues(): SfxCue[] {
  return [
    { name: "whoosh", atSec: 0.15, volume: 0.5, pitch: 1.0 },
    { name: "pop", atSec: 1.6, volume: 0.45, pitch: 1.08 },
    { name: "whoosh", atSec: 3.9, volume: 0.48, pitch: 1.12 },
    { name: "click", atSec: 5.05, volume: 0.55, pitch: 1.05 },
    { name: "tick", atSec: 5.45, volume: 0.35, pitch: 1.0 },
    { name: "tick", atSec: 5.85, volume: 0.35, pitch: 1.06 },
    { name: "tick", atSec: 6.25, volume: 0.35, pitch: 1.12 },
    { name: "tick", atSec: 6.65, volume: 0.35, pitch: 1.18 },
    { name: "click", atSec: 7.55, volume: 0.6, pitch: 1.0 },
    { name: "pop", atSec: 8.2, volume: 0.52, pitch: 1.08 },
    { name: "click", atSec: 9.25, volume: 0.58, pitch: 1.1 },
    { name: "pageflip", atSec: 10.05, volume: 0.5, pitch: 1.0 },
    { name: "pop", atSec: 11.2, volume: 0.46, pitch: 1.04 },
    { name: "click", atSec: 12.6, volume: 0.58, pitch: 1.0 },
    { name: "sparkle", atSec: 13.4, volume: 0.5, pitch: 1.06 },
    { name: "pageflip", atSec: 16.05, volume: 0.5, pitch: 1.04 },
    { name: "click", atSec: 16.9, volume: 0.55, pitch: 1.0 },
    { name: "click", atSec: 18.6, volume: 0.55, pitch: 1.08 },
    { name: "click", atSec: 20.3, volume: 0.55, pitch: 1.15 },
    { name: "whoosh", atSec: 22.05, volume: 0.52, pitch: 1.08 },
    { name: "click", atSec: 23.6, volume: 0.6, pitch: 1.0 },
    { name: "tada", atSec: 25.3, volume: 0.55, pitch: 1.0 },
    { name: "whoosh", atSec: 26.5, volume: 0.5, pitch: 1.05 },
    { name: "sparkle", atSec: 27.6, volume: 0.48, pitch: 1.04 },
  ];
}

const DEMO_PREVIEW_SCENES: SceneItem[] = [
  {
    id: "promo-sc-1",
    headline: "3 Kesalahan Konten",
    narasi: "Kenapa video sering sepi penonton di 3 detik pertama?",
    visualCue: "",
    motionPreset: "kinetic_type",
    illustration2d: "chart_growth",
    sceneMood: "paper",
    statValue: "",
    statLabel: "",
    bullets: [],
    photoIndex: -1,
    durationSec: 4,
  },
  {
    id: "promo-sc-2",
    headline: "Alur Jelas & Cepat",
    narasi: "Gunakan hook singkat dan visual bergerak tiap scene.",
    visualCue: "",
    motionPreset: "checklist",
    illustration2d: "lightbulb_idea",
    sceneMood: "dusk",
    statValue: "",
    statLabel: "",
    bullets: ["Hook 3 detik", "Narator natural", "Subtitle tegas"],
    photoIndex: -1,
    durationSec: 4,
  },
  {
    id: "promo-sc-3",
    headline: "Siap Upload 1080p",
    narasi: "Langsung jadi Full HD siap upload ke TikTok & Reels.",
    visualCue: "",
    motionPreset: "stat_counter",
    illustration2d: "phone_viral",
    sceneMood: "night",
    statValue: "1080p",
    statLabel: "Full HD Tanpa Watermark",
    bullets: [],
    photoIndex: -1,
    durationSec: 4,
  },
];

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp01(t);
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

function easeInOut(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function roundRectPath(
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

function wrapTextLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let curr = words[0];
  for (let i = 1; i < words.length; i++) {
    const next = `${curr} ${words[i]}`;
    if (ctx.measureText(next).width <= maxWidth) {
      curr = next;
    } else {
      lines.push(curr);
      curr = words[i];
    }
  }
  lines.push(curr);
  return lines;
}

function drawCursor(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  clickAnim: number // 0..1 when clicking, 0 idle
) {
  ctx.save();
  ctx.translate(x, y);

  if (clickAnim > 0 && clickAnim < 1) {
    const ringR = 14 + clickAnim * 44;
    ctx.beginPath();
    ctx.arc(0, 0, ringR, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(0, 240, 255, ${(1 - clickAnim) * 0.9})`;
    ctx.lineWidth = 4;
    ctx.stroke();
  }

  const pressScale = clickAnim > 0 && clickAnim < 0.35 ? 0.85 : 1;
  ctx.scale(pressScale, pressScale);

  // Drop shadow
  ctx.shadowColor = "rgba(0,0,0,0.55)";
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 4;

  // Classic crisp pointer arrow
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, 38);
  ctx.lineTo(10, 29);
  ctx.lineTo(18, 45);
  ctx.lineTo(24, 42);
  ctx.lineTo(16, 26);
  ctx.lineTo(29, 25);
  ctx.closePath();

  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = "#060913";
  ctx.stroke();
  ctx.restore();
}

const emptyImagesMap = new Map<string, HTMLImageElement>();

let offscreenPreviewCanvas: HTMLCanvasElement | null = null;
function getOffscreenPreviewCanvas(): HTMLCanvasElement {
  if (!offscreenPreviewCanvas) {
    offscreenPreviewCanvas = document.createElement("canvas");
    offscreenPreviewCanvas.width = 540;
    offscreenPreviewCanvas.height = 960;
  }
  return offscreenPreviewCanvas;
}

export function renderPromoVideoFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  tSec: number,
  config: PromoVideoConfig = DEFAULT_PROMO_CONFIG
) {
  const t = Math.max(0, Math.min(PROMO_DURATION_SEC, tSec));

  const theme =
    PROMO_VISUAL_THEMES.find((th) => th.id === config.visualThemeId) || PROMO_VISUAL_THEMES[0];
  const textStyle =
    PROMO_TEXT_STYLES.find((ts) => ts.id === config.textStyleId) || PROMO_TEXT_STYLES[0];
  const displayFont = textStyle.displayFont;
  const bodyFont = textStyle.bodyFont;
  const monoFont = textStyle.monoFont;

  // Scale reference is 1080 x 1920
  ctx.save();
  ctx.scale(w / 1080, h / 1920);
  const W = 1080;
  const H = 1920;

  // 1. Theme gradient background + ambient glows
  const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
  bgGrad.addColorStop(0, theme.bgTop);
  bgGrad.addColorStop(0.5, theme.bgMid);
  bgGrad.addColorStop(1, theme.bgBot);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // Subtle grid
  ctx.strokeStyle = theme.gridColor;
  ctx.lineWidth = 1.5;
  for (let gx = 0; gx < W; gx += 72) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, H);
    ctx.stroke();
  }
  for (let gy = 0; gy < H; gy += 72) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(W, gy);
    ctx.stroke();
  }

  // Soft ambient theme radial glows
  const g1 = ctx.createRadialGradient(220, 320, 40, 220, 320, 520);
  g1.addColorStop(0, theme.glowA);
  g1.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = g1;
  ctx.fillRect(0, 0, W, H);

  const g2 = ctx.createRadialGradient(860, 1520, 40, 860, 1520, 560);
  g2.addColorStop(0, theme.glowB);
  g2.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = g2;
  ctx.fillRect(0, 0, W, H);

  // =========================================================================
  // BEAT 1 (0.0s .. 4.1s): HOOK INTRO
  // =========================================================================
  if (t < 4.1) {
    const enterP = easeOutBack(t / 0.55);
    const flipP = easeOutBack((t - 1.55) / 0.55);
    const fadeOut = t > 3.65 ? 1 - clamp01((t - 3.65) / 0.45) : 1;

    ctx.save();
    ctx.globalAlpha = fadeOut;
    ctx.translate(W / 2, H / 2 - 40);
    const s = lerp(0.86, 1, enterP) * (t > 3.65 ? lerp(1, 1.12, 1 - fadeOut) : 1);
    ctx.scale(s, s);

    // Kicker label
    ctx.fillStyle = theme.primary;
    ctx.font = `800 28px ${bodyFont}`;
    ctx.textAlign = "center";
    ctx.fillText("DEMO STUDIO GALORE MOTION", 0, -250);

    // Hook headline lines (honors chosen typography style)
    const hookRaw = textStyle.uppercaseHook ? config.hookTitle.toUpperCase() : config.hookTitle;
    const hookSize = textStyle.id === "mono_tech" ? 60 : textStyle.id === "hand_craft" ? 78 : 72;
    ctx.font = `${textStyle.displayWeight} ${hookSize}px ${displayFont}`;
    const lines = wrapTextLines(ctx, hookRaw, 880);
    lines.forEach((line, i) => {
      const ly = -140 + i * (hookSize + 18);
      if (textStyle.hardShadow) {
        ctx.fillStyle = theme.primary;
        ctx.fillText(line, 5, ly + 5);
      }
      ctx.fillStyle = theme.textMain;
      ctx.fillText(line, 0, ly);
    });

    // Sub-reveal card at t >= 1.55s
    if (t >= 1.45) {
      ctx.save();
      ctx.translate(0, 150 + lerp(40, 0, flipP));
      ctx.globalAlpha = fadeOut * clamp01(flipP);
      if (textStyle.hardShadow) {
        roundRectPath(ctx, -422, -82, 860, 180, 28);
        ctx.fillStyle = theme.primary;
        ctx.fill();
      }
      roundRectPath(ctx, -430, -90, 860, 180, 28);
      ctx.fillStyle = theme.cardBg;
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = theme.cardStroke;
      ctx.stroke();

      ctx.fillStyle = theme.isLight ? theme.primary : theme.secondary;
      ctx.font = `800 39px ${bodyFont}`;
      const subLines = wrapTextLines(ctx, config.hookSubtitle, 780);
      subLines.forEach((ln, idx) => {
        ctx.fillText(ln, 0, (subLines.length === 1 ? 14 : -12) + idx * 52);
      });
      ctx.restore();
    }

    // Mini browser teaser bar at bottom
    if (t >= 2.2) {
      const barP = easeOutCubic((t - 2.2) / 0.5);
      ctx.save();
      ctx.globalAlpha = fadeOut * barP;
      roundRectPath(ctx, -230, 320, 460, 68, 18);
      ctx.fillStyle = theme.isLight ? theme.cardBg : "rgba(0, 240, 255, 0.12)";
      ctx.fill();
      ctx.strokeStyle = theme.primary;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = theme.textMain;
      ctx.font = `700 30px ${monoFont}`;
      ctx.fillText(config.brandDomain, 0, 365);
      ctx.restore();
    }

    ctx.restore();
  }

  // =========================================================================
  // BEATS 2..5 (3.7s .. 26.7s): SIMULATED SCREEN RECORDING OF STUDIO
  // =========================================================================
  if (t >= 3.7 && t < 26.8) {
    const winFadeIn = clamp01((t - 3.7) / 0.45);
    const winFadeOut = t > 26.25 ? 1 - clamp01((t - 26.25) / 0.55) : 1;

    // Top Floating Step Caption Banner (outside app frame so viewer immediately gets context)
    let captionStep = "LANGKAH 1 · KETIK TOPIK & IDE AI";
    let captionColor = theme.primary;
    if (t >= 10.0 && t < 16.0) {
      captionStep = "LANGKAH 2 · NASKAH & SUARA OTOMATIS";
      captionColor = theme.secondary;
    } else if (t >= 16.0 && t < 22.0) {
      captionStep = "LANGKAH 3 · PILIH GAYA VISUAL + 2D SFX";
      captionColor = theme.isLight ? theme.primary : "#facc15";
    } else if (t >= 22.0) {
      captionStep = "LANGKAH 4 · PREVIEW & EXPORT 1080p FULL HD";
      captionColor = theme.isLight ? theme.secondary : "#ff2e93";
    }

    ctx.save();
    ctx.globalAlpha = winFadeIn * winFadeOut;
    ctx.fillStyle = captionColor;
    ctx.font = `800 30px ${displayFont}`;
    ctx.textAlign = "center";
    ctx.fillText(captionStep, W / 2, 132);

    ctx.fillStyle = theme.textMuted;
    ctx.font = `600 24px ${monoFont}`;
    ctx.fillText(`${config.brandDomain}/app`, W / 2, 174);
    ctx.restore();

    // Camera zoom & pan across beats for authentic Screen Studio feel
    let camScale = 1.0;
    let camFocusX = 540;
    let camFocusY = 980;

    if (t < 10.0) {
      // Zoom gently into Step 1 input & button
      const zp = easeInOut((t - 4.4) / 1.0);
      camScale = lerp(0.95, 1.09, zp);
      camFocusX = 540;
      camFocusY = lerp(960, 820, zp);
    } else if (t < 16.0) {
      // Step 2 Naskah & Suara
      const zp = easeInOut((t - 10.0) / 0.8);
      camScale = lerp(1.06, 1.04, zp);
      camFocusX = 540;
      camFocusY = lerp(840, 920, zp);
    } else if (t < 22.0) {
      // Step 3 Gaya Visual
      const zp = easeInOut((t - 16.0) / 0.8);
      camScale = lerp(1.04, 1.02, zp);
      camFocusX = 540;
      camFocusY = 960;
    } else {
      // Step 4 Zoom in strongly onto the finished phone preview & Export button
      const zp = easeInOut((t - 22.0) / 0.9);
      camScale = lerp(1.02, 1.15, zp);
      camFocusX = 540;
      camFocusY = lerp(960, 1020, zp);
    }

    ctx.save();
    ctx.globalAlpha = winFadeIn * winFadeOut;
    ctx.translate(W / 2, H / 2 + 40);
    ctx.scale(camScale, camScale);
    ctx.translate(-camFocusX, -camFocusY);

    // App Window Shell (x=70, y=220, w=940, h=1440)
    const winX = 70;
    const winY = 220;
    const winW = 940;
    const winH = 1440;

    // Outer window shadow
    ctx.save();
    ctx.shadowColor = "rgba(0, 240, 255, 0.22)";
    ctx.shadowBlur = 46;
    roundRectPath(ctx, winX, winY, winW, winH, 32);
    ctx.fillStyle = "#080c17";
    ctx.fill();
    ctx.restore();

    roundRectPath(ctx, winX, winY, winW, winH, 32);
    ctx.fillStyle = "#080c17";
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = "rgba(0, 240, 255, 0.42)";
    ctx.stroke();

    // Clip inside window
    ctx.save();
    roundRectPath(ctx, winX, winY, winW, winH, 32);
    ctx.clip();

    // Browser Chrome Bar
    ctx.fillStyle = "#0d1324";
    ctx.fillRect(winX, winY, winW, 74);
    ctx.strokeStyle = "rgba(255,255,255,0.08)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(winX, winY + 74);
    ctx.lineTo(winX + winW, winY + 74);
    ctx.stroke();

    // Window dots
    ["#ff5f57", "#febc2e", "#28c840"].forEach((col, i) => {
      ctx.beginPath();
      ctx.arc(winX + 38 + i * 26, winY + 37, 8, 0, Math.PI * 2);
      ctx.fillStyle = col;
      ctx.fill();
    });

    // URL pill inside chrome
    roundRectPath(ctx, winX + 180, winY + 16, 580, 42, 12);
    ctx.fillStyle = "#05070e";
    ctx.fill();
    ctx.fillStyle = "#94a3b8";
    ctx.font = "600 21px ui-monospace, monospace";
    ctx.textAlign = "center";
    ctx.fillText(`https://${config.brandDomain}/app`, winX + winW / 2, winY + 44);

    // Studio Header + 4-Step Tabs
    const hdrY = winY + 96;
    ctx.fillStyle = "#00f0ff";
    roundRectPath(ctx, winX + 34, hdrY, 44, 44, 12);
    ctx.fill();
    ctx.fillStyle = "#060913";
    ctx.beginPath();
    ctx.moveTo(winX + 51, hdrY + 12);
    ctx.lineTo(winX + 51, hdrY + 32);
    ctx.lineTo(winX + 67, hdrY + 22);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#f1f5f9";
    ctx.font = "800 28px 'Plus Jakarta Sans', system-ui, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("Galore Motion", winX + 92, hdrY + 32);

    const activeStepNum = t < 10.0 ? 1 : t < 16.0 ? 2 : t < 22.0 ? 3 : 4;
    const stepLabels = ["1. Topik", "2. Naskah & Suara", "3. Gaya", "4. Export"];
    const tabStartY = hdrY + 66;
    const tabW = 210;
    stepLabels.forEach((lbl, idx) => {
      const tx = winX + 34 + idx * (tabW + 12);
      const isAct = activeStepNum === idx + 1;
      roundRectPath(ctx, tx, tabStartY, tabW, 48, 12);
      ctx.fillStyle = isAct ? "#00f0ff" : "#11182c";
      ctx.fill();
      if (!isAct) {
        ctx.strokeStyle = "rgba(255,255,255,0.12)";
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      ctx.fillStyle = isAct ? "#060913" : "#94a3b8";
      ctx.font = "800 20px 'Plus Jakarta Sans', system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(lbl, tx + tabW / 2, tabStartY + 31);
    });

    const bodyX = winX + 38;
    const bodyY = tabStartY + 78;
    const bodyW = winW - 76;

    // Cursor state tracking (in window coordinates)
    let cursorX = bodyX + 680;
    let cursorY = bodyY + 520;
    let clickAnim = 0;

    // -----------------------------------------------------------------------
    // STEP 1 VIEW (3.7s .. 10.0s)
    // -----------------------------------------------------------------------
    if (activeStepNum === 1) {
      ctx.textAlign = "left";
      ctx.fillStyle = "#f1f5f9";
      ctx.font = "800 34px 'Plus Jakarta Sans', system-ui, sans-serif";
      ctx.fillText("Mau bikin video apa hari ini?", bodyX, bodyY + 34);

      ctx.fillStyle = "#94a3b8";
      ctx.font = "600 22px 'Plus Jakarta Sans', system-ui, sans-serif";
      ctx.fillText("Tulis 1 kalimat topik, AI racik ide & naskah lengkap per scene.", bodyX, bodyY + 72);

      // Topic Input Box
      const inputY = bodyY + 106;
      const inputFocused = t >= 5.05;
      roundRectPath(ctx, bodyX, inputY, bodyW, 130, 20);
      ctx.fillStyle = "#05070e";
      ctx.fill();
      ctx.lineWidth = inputFocused ? 3 : 2;
      ctx.strokeStyle = inputFocused ? "#00f0ff" : "rgba(255,255,255,0.16)";
      ctx.stroke();

      // Auto-typing animation between 5.3s and 7.1s
      const typeP = clamp01((t - 5.3) / 1.75);
      const charCount = Math.floor(typeP * config.typedTopic.length);
      const typedNow = config.typedTopic.slice(0, charCount);
      ctx.fillStyle = typedNow ? "#f1f5f9" : "#64748b";
      ctx.font = "700 28px 'Plus Jakarta Sans', system-ui, sans-serif";
      const showCursorCaret = t >= 5.05 && t < 7.4 && Math.floor(t * 4) % 2 === 0;
      ctx.fillText(
        typedNow ? `${typedNow}${showCursorCaret ? "|" : ""}` : "Contoh: 3 kebiasaan bikin jualan makin laris...",
        bodyX + 26,
        inputY + 74
      );

      // Option pills (Durasi & Tujuan)
      const chipsY = inputY + 154;
      ["Durasi: 30 dtk", "Tujuan: Edukasi & Viral", "Scene: 6 Scene"].forEach((txt, i) => {
        const cx = bodyX + i * 288;
        roundRectPath(ctx, cx, chipsY, 272, 54, 14);
        ctx.fillStyle = "#11182c";
        ctx.fill();
        ctx.strokeStyle = "rgba(0, 240, 255, 0.3)";
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.fillStyle = "#cbd5e1";
        ctx.font = "700 20px 'Plus Jakarta Sans', system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(txt, cx + 136, chipsY + 34);
      });

      // Primary CTA Button "Racik 4 Ide Video AI"
      const btnY = chipsY + 80;
      const btnPressed = t >= 7.52 && t <= 7.82;
      ctx.save();
      if (btnPressed) {
        ctx.translate(bodyX + bodyW / 2, btnY + 38);
        ctx.scale(0.97, 0.97);
        ctx.translate(-(bodyX + bodyW / 2), -(btnY + 38));
      }
      roundRectPath(ctx, bodyX, btnY, bodyW, 78, 18);
      ctx.fillStyle = "#00f0ff";
      ctx.fill();
      ctx.fillStyle = "#060913";
      ctx.font = "900 28px 'Plus Jakarta Sans', system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(
        t >= 7.6 && t < 8.15 ? "Meracik Ide AI..." : "Racik 4 Ide Video AI",
        bodyX + bodyW / 2,
        btnY + 49
      );
      ctx.restore();

      // Generated Idea Cards pop in after 8.15s
      if (t >= 8.15) {
        const ideas = [
          {
            title: "Hook Masalah + Solusi Cepat",
            hook: "\"Stop! Ini alasan kenapa kontenmu baru tembus 200 views...\"",
            tag: "Paling Viral",
          },
          {
            title: "Mitos vs Fakta Algoritma",
            hook: "\"Banyak yang ngira upload tiap hari pasti FYP, padahal...\"",
            tag: "Edukasi Tajam",
          },
          {
            title: "Checklist 3 Langkah Praktis",
            hook: "\"Ubah 3 bagian ini di detik pertama biar penonton betah...\"",
            tag: "Tahan Retensi",
          },
        ];
        ideas.forEach((idea, idx) => {
          const cardP = easeOutBack((t - (8.15 + idx * 0.14)) / 0.4);
          if (cardP <= 0) return;
          const cy = btnY + 110 + idx * 165 + lerp(24, 0, cardP);
          const selected = idx === 0 && t >= 9.25;

          ctx.save();
          ctx.globalAlpha *= clamp01(cardP);
          roundRectPath(ctx, bodyX, cy, bodyW, 144, 20);
          ctx.fillStyle = selected ? "rgba(0, 240, 255, 0.14)" : "#101628";
          ctx.fill();
          ctx.lineWidth = selected ? 3 : 2;
          ctx.strokeStyle = selected ? "#00f0ff" : "rgba(255,255,255,0.14)";
          ctx.stroke();

          ctx.textAlign = "left";
          ctx.fillStyle = selected ? "#00f0ff" : "#22ff88";
          ctx.font = "800 18px 'Plus Jakarta Sans', system-ui, sans-serif";
          ctx.fillText(idea.tag.toUpperCase(), bodyX + 24, cy + 36);

          ctx.fillStyle = "#f1f5f9";
          ctx.font = "800 27px 'Plus Jakarta Sans', system-ui, sans-serif";
          ctx.fillText(idea.title, bodyX + 24, cy + 74);

          ctx.fillStyle = "#cbd5e1";
          ctx.font = "500 21px 'Plus Jakarta Sans', system-ui, sans-serif";
          ctx.fillText(idea.hook, bodyX + 24, cy + 112);

          if (selected) {
            roundRectPath(ctx, bodyX + bodyW - 190, cy + 20, 165, 38, 10);
            ctx.fillStyle = "#00f0ff";
            ctx.fill();
            ctx.fillStyle = "#060913";
            ctx.font = "800 18px 'Plus Jakarta Sans', system-ui, sans-serif";
            ctx.textAlign = "center";
            ctx.fillText("Dipilih ✓", bodyX + bodyW - 107, cy + 45);
          }
          ctx.restore();
        });
      }

      // Choreograph Cursor in Step 1
      if (t < 5.05) {
        const p = easeInOut((t - 4.1) / 0.9);
        cursorX = lerp(bodyX + 700, bodyX + 340, p);
        cursorY = lerp(bodyY + 620, inputY + 75, p);
      } else if (t < 5.45) {
        cursorX = bodyX + 340;
        cursorY = inputY + 75;
        clickAnim = clamp01((t - 5.05) / 0.38);
      } else if (t < 7.55) {
        const p = easeInOut((t - 6.7) / 0.85);
        cursorX = lerp(bodyX + 340, bodyX + bodyW / 2, p);
        cursorY = lerp(inputY + 75, btnY + 42, p);
      } else if (t < 7.95) {
        cursorX = bodyX + bodyW / 2;
        cursorY = btnY + 42;
        clickAnim = clamp01((t - 7.55) / 0.38);
      } else if (t < 9.25) {
        const p = easeInOut((t - 8.3) / 0.9);
        cursorX = lerp(bodyX + bodyW / 2, bodyX + 520, p);
        cursorY = lerp(btnY + 42, btnY + 182, p);
      } else {
        cursorX = bodyX + 520;
        cursorY = btnY + 182;
        clickAnim = clamp01((t - 9.25) / 0.38);
      }
    }

    // -----------------------------------------------------------------------
    // STEP 2 VIEW (10.0s .. 16.0s)
    // -----------------------------------------------------------------------
    if (activeStepNum === 2) {
      ctx.textAlign = "left";
      ctx.fillStyle = "#f1f5f9";
      ctx.font = "800 34px 'Plus Jakarta Sans', system-ui, sans-serif";
      ctx.fillText("Naskah Scene & Suara Narator", bodyX, bodyY + 34);

      // Voice Selector + Generate Audio Bar
      const audioBoxY = bodyY + 68;
      roundRectPath(ctx, bodyX, audioBoxY, bodyW, 176, 22);
      ctx.fillStyle = "#0d1629";
      ctx.fill();
      ctx.strokeStyle = "rgba(34, 255, 136, 0.45)";
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = "#22ff88";
      ctx.font = "800 22px 'Plus Jakarta Sans', system-ui, sans-serif";
      ctx.fillText("Narator Indonesia · Chatterbox & Gemini TTS", bodyX + 26, audioBoxY + 42);

      // Generate Voice Button
      const genBtnX = bodyX + 26;
      const genBtnY = audioBoxY + 70;
      const genDone = t >= 13.4;
      roundRectPath(ctx, genBtnX, genBtnY, 410, 74, 16);
      ctx.fillStyle = genDone ? "#22ff88" : "#00f0ff";
      ctx.fill();
      ctx.fillStyle = "#060913";
      ctx.font = "900 24px 'Plus Jakarta Sans', system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(
        genDone ? "Semua Suara Siap ✓" : t >= 12.6 ? "Meracik Suara..." : "Generate Semua Suara AI",
        genBtnX + 205,
        genBtnY + 46
      );

      // Live Animated Audio Waveform inside box
      const waveX = genBtnX + 438;
      const waveW = bodyW - 490;
      for (let b = 0; b < 24; b++) {
        const bx = waveX + b * (waveW / 24);
        const activeAmp = genDone
          ? 12 + Math.abs(Math.sin(t * 7 + b * 0.65)) * 42
          : t >= 12.6
            ? 8 + Math.abs(Math.sin(t * 14 + b)) * 22
            : 8;
        roundRectPath(ctx, bx, genBtnY + 37 - activeAmp / 2, 10, activeAmp, 5);
        ctx.fillStyle = genDone ? "#22ff88" : t >= 12.6 ? "#00f0ff" : "rgba(148,163,184,0.35)";
        ctx.fill();
      }

      // Scene List Cards
      const scenesPreview = [
        {
          no: "Scene 1",
          dur: "4.25 dtk",
          head: "Jangan Asal Upload!",
          nar: "90% video sepi karena 3 detik awal kurang nendang.",
        },
        {
          no: "Scene 2",
          dur: "4.25 dtk",
          head: "Visual Selalu Bergerak",
          nar: "Ganti gambar tiap 4 detik biar mata penonton terkunci.",
        },
        {
          no: "Scene 3",
          dur: "4.25 dtk",
          head: "Suara & Subtitle Jelas",
          nar: "Gabungkan narasi tegas dengan teks besar di layar.",
        },
        {
          no: "Scene 4",
          dur: "4.25 dtk",
          head: "CTA Singkat di Akhir",
          nar: "Ajak penonton klik link di bio sekarang juga.",
        },
      ];

      scenesPreview.forEach((sc, idx) => {
        const cardP = easeOutBack((t - (10.1 + idx * 0.14)) / 0.45);
        const sy = audioBoxY + 210 + idx * 204 + lerp(28, 0, cardP);
        ctx.save();
        ctx.globalAlpha *= clamp01(cardP);
        roundRectPath(ctx, bodyX, sy, bodyW, 182, 20);
        ctx.fillStyle = "#10172b";
        ctx.fill();
        ctx.strokeStyle = genDone ? "rgba(34, 255, 136, 0.4)" : "rgba(255,255,255,0.12)";
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.textAlign = "left";
        ctx.fillStyle = "#00f0ff";
        ctx.font = "800 20px 'Plus Jakarta Sans', system-ui, sans-serif";
        ctx.fillText(`${sc.no} · ${sc.dur}`, bodyX + 26, sy + 40);

        if (genDone) {
          ctx.textAlign = "right";
          ctx.fillStyle = "#22ff88";
          ctx.font = "800 20px 'Plus Jakarta Sans', system-ui, sans-serif";
          ctx.fillText("Audio Narator Aktif ♪", bodyX + bodyW - 26, sy + 40);
        }

        ctx.textAlign = "left";
        ctx.fillStyle = "#f1f5f9";
        ctx.font = "800 28px 'Plus Jakarta Sans', system-ui, sans-serif";
        ctx.fillText(sc.head, bodyX + 26, sy + 84);

        ctx.fillStyle = "#cbd5e1";
        ctx.font = "500 22px 'Plus Jakarta Sans', system-ui, sans-serif";
        ctx.fillText(sc.nar, bodyX + 26, sy + 128);
        ctx.restore();
      });

      // Cursor in Step 2 -> move to Generate Semua Suara AI
      if (t < 12.6) {
        const p = easeInOut((t - 10.6) / 1.4);
        cursorX = lerp(bodyX + 680, genBtnX + 210, p);
        cursorY = lerp(bodyY + 620, genBtnY + 40, p);
      } else if (t < 13.0) {
        cursorX = genBtnX + 210;
        cursorY = genBtnY + 40;
        clickAnim = clamp01((t - 12.6) / 0.38);
      } else {
        const p = easeInOut((t - 13.8) / 1.5);
        cursorX = lerp(genBtnX + 210, bodyX + 600, p);
        cursorY = lerp(genBtnY + 40, bodyY + 560, p);
      }
    }

    // -----------------------------------------------------------------------
    // STEP 3 VIEW (16.0s .. 22.0s) — LIVE STYLE SWITCHER + REAL CANVAS ENGINE!
    // -----------------------------------------------------------------------
    if (activeStepNum === 3) {
      ctx.textAlign = "left";
      ctx.fillStyle = "#f1f5f9";
      ctx.font = "800 34px 'Plus Jakarta Sans', system-ui, sans-serif";
      ctx.fillText("Pilih Gaya Visual & Ilustrasi 2D", bodyX, bodyY + 34);

      const styleIds = ["sobekan", "blueprint", "futuristik"];
      const activeIdx = t < 18.6 ? 0 : t < 20.3 ? 1 : 2;
      const activeStyle =
        BUILTIN_STYLES.find((s) => s.id === styleIds[activeIdx]) || BUILTIN_STYLES[0];

      // Left column: 3 clickable style cards
      const cardW = 360;
      const cardsInfo = [
        { name: "Sobekan Kertas", desc: "Kolase kertas & ilustrasi", col: "#E07A3F", bg: "#F3EBD8", ink: "#2B2A2E" },
        { name: "Blueprint", desc: "Gambar teknik cetak biru", col: "#38BDF8", bg: "#0F2A4D", ink: "#F0F7FF" },
        { name: "Futuristik", desc: "Neon gelap HUD modern", col: "#22D3EE", bg: "#090D16", ink: "#F8FAFC" },
      ];

      cardsInfo.forEach((c, idx) => {
        const cy = bodyY + 86 + idx * 195;
        const isSel = activeIdx === idx;
        roundRectPath(ctx, bodyX, cy, cardW, 170, 22);
        ctx.fillStyle = isSel ? "rgba(0, 240, 255, 0.14)" : "#10172b";
        ctx.fill();
        ctx.lineWidth = isSel ? 3 : 2;
        ctx.strokeStyle = isSel ? "#00f0ff" : "rgba(255,255,255,0.14)";
        ctx.stroke();

        // Color swatch box
        roundRectPath(ctx, bodyX + 22, cy + 26, 72, 72, 16);
        ctx.fillStyle = c.bg;
        ctx.fill();
        ctx.strokeStyle = c.col;
        ctx.lineWidth = 3;
        ctx.stroke();

        ctx.fillStyle = c.ink;
        ctx.font = "900 26px 'Plus Jakarta Sans', system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("Aa", bodyX + 58, cy + 71);

        ctx.textAlign = "left";
        ctx.fillStyle = "#f1f5f9";
        ctx.font = "800 25px 'Plus Jakarta Sans', system-ui, sans-serif";
        ctx.fillText(c.name, bodyX + 112, cy + 56);

        ctx.fillStyle = "#94a3b8";
        ctx.font = "600 19px 'Plus Jakarta Sans', system-ui, sans-serif";
        ctx.fillText(c.desc, bodyX + 112, cy + 90);

        if (isSel) {
          ctx.fillStyle = "#00f0ff";
          ctx.font = "800 19px 'Plus Jakarta Sans', system-ui, sans-serif";
          ctx.fillText("Gaya Aktif · SFX Nyala ✓", bodyX + 22, cy + 142);
        }
      });

      // Right side: REAL Galore Motion 9:16 Live Preview Frame!
      const pvX = bodyX + cardW + 34;
      const pvY = bodyY + 86;
      const pvW = bodyW - cardW - 34; // ~470
      const pvH = Math.round(pvW * (16 / 9)); // ~835

      const off = getOffscreenPreviewCanvas();
      const offCtx = off.getContext("2d");
      if (offCtx) {
        const sceneDemo = DEMO_PREVIEW_SCENES[activeIdx % DEMO_PREVIEW_SCENES.length];
        const localT = ((t - 16.0) % 4) / 4;
        offCtx.save();
        renderMotionFrame(offCtx, off.width, off.height, {
          scene: sceneDemo,
          sceneIndex: activeIdx,
          totalScenes: DEMO_PREVIEW_SCENES.length,
          progress: localT,
          globalTime: t,
          style: activeStyle,
          accentColor: activeStyle.accentColor,
          brandName: config.brandDomain,
          subtitleStyle: "boxed",
          illustration2dEnabled: true,
          loadedImages: emptyImagesMap,
          photoUrls: [],
        });
        offCtx.restore();

        ctx.save();
        roundRectPath(ctx, pvX, pvY, pvW, pvH, 28);
        ctx.clip();
        ctx.drawImage(off, pvX, pvY, pvW, pvH);
        ctx.restore();

        roundRectPath(ctx, pvX, pvY, pvW, pvH, 28);
        ctx.lineWidth = 4;
        ctx.strokeStyle = "rgba(0, 240, 255, 0.65)";
        ctx.stroke();
      }

      // Cursor clicking style cards 1 -> 2 -> 3
      if (t < 16.9) {
        const p = easeInOut((t - 16.2) / 0.7);
        cursorX = lerp(bodyX + 500, bodyX + 180, p);
        cursorY = lerp(bodyY + 300, bodyY + 170, p);
      } else if (t < 17.3) {
        cursorX = bodyX + 180;
        cursorY = bodyY + 170;
        clickAnim = clamp01((t - 16.9) / 0.35);
      } else if (t < 18.6) {
        const p = easeInOut((t - 17.7) / 0.9);
        cursorX = bodyX + 180;
        cursorY = lerp(bodyY + 170, bodyY + 365, p);
      } else if (t < 19.0) {
        cursorX = bodyX + 180;
        cursorY = bodyY + 365;
        clickAnim = clamp01((t - 18.6) / 0.35);
      } else if (t < 20.3) {
        const p = easeInOut((t - 19.4) / 0.9);
        cursorX = bodyX + 180;
        cursorY = lerp(bodyY + 365, bodyY + 560, p);
      } else {
        cursorX = bodyX + 180;
        cursorY = bodyY + 560;
        clickAnim = clamp01((t - 20.3) / 0.35);
      }
    }

    // -----------------------------------------------------------------------
    // STEP 4 VIEW (22.0s .. 26.8s) — FULL VIDEO PLAYER + EXPORT 1080p!
    // -----------------------------------------------------------------------
    if (activeStepNum === 4) {
      const pvW = 500;
      const pvH = 888;
      const pvX = bodyX + (bodyW - pvW) / 2;
      const pvY = bodyY + 18;

      const off = getOffscreenPreviewCanvas();
      const offCtx = off.getContext("2d");
      if (offCtx) {
        const finalStyle =
          BUILTIN_STYLES.find(
            (s) => s.id === (config.previewStyleId || theme.defaultPreviewStyleId)
          ) || BUILTIN_STYLES[0];
        const sceneIdx = Math.floor((t - 22.0) / 1.8) % DEMO_PREVIEW_SCENES.length;
        const sceneDemo = DEMO_PREVIEW_SCENES[sceneIdx];
        const localP = ((t - 22.0) % 1.8) / 1.8;
        offCtx.save();
        renderMotionFrame(offCtx, off.width, off.height, {
          scene: sceneDemo,
          sceneIndex: sceneIdx,
          totalScenes: DEMO_PREVIEW_SCENES.length,
          progress: localP,
          globalTime: t,
          style: finalStyle,
          accentColor: finalStyle.accentColor,
          brandName: config.brandDomain,
          subtitleStyle: "boxed",
          illustration2dEnabled: true,
          loadedImages: emptyImagesMap,
          photoUrls: [],
        });
        offCtx.restore();

        ctx.save();
        roundRectPath(ctx, pvX, pvY, pvW, pvH, 32);
        ctx.clip();
        ctx.drawImage(off, pvX, pvY, pvW, pvH);
        ctx.restore();

        roundRectPath(ctx, pvX, pvY, pvW, pvH, 32);
        ctx.lineWidth = 4;
        ctx.strokeStyle = theme.primary;
        ctx.stroke();
      }

      // Export 1080p Card right underneath the preview
      const expY = pvY + pvH + 30;
      const expStarted = t >= 23.6;
      const expDone = t >= 25.3;
      const expPct = expDone ? 100 : expStarted ? Math.round(clamp01((t - 23.6) / 1.65) * 100) : 0;

      roundRectPath(ctx, bodyX + 60, expY, bodyW - 120, 148, 22);
      ctx.fillStyle = "#10172b";
      ctx.fill();
      ctx.strokeStyle = expDone ? "#22ff88" : theme.primary;
      ctx.lineWidth = 2.5;
      ctx.stroke();

      roundRectPath(ctx, bodyX + 90, expY + 26, bodyW - 180, 72, 16);
      ctx.fillStyle = expDone ? "#22ff88" : theme.primary;
      ctx.fill();
      ctx.fillStyle = "#060913";
      ctx.font = `900 26px ${bodyFont}`;
      ctx.textAlign = "center";
      ctx.fillText(
        expDone
          ? "Video 1080p Siap Upload ✓"
          : expStarted
            ? `Merender 1080p Full HD (${expPct}%)`
            : "Export Video 1080p Full HD",
        bodyX + bodyW / 2,
        expY + 71
      );

      // Progress track
      roundRectPath(ctx, bodyX + 90, expY + 114, bodyW - 180, 14, 7);
      ctx.fillStyle = "#070a14";
      ctx.fill();
      if (expPct > 0) {
        roundRectPath(
          ctx,
          bodyX + 90,
          expY + 114,
          Math.max(18, ((bodyW - 180) * expPct) / 100),
          14,
          7
        );
        ctx.fillStyle = expDone ? "#22ff88" : theme.primary;
        ctx.fill();
      }

      if (t < 23.6) {
        const p = easeInOut((t - 22.4) / 1.1);
        cursorX = lerp(pvX + pvW / 2, bodyX + bodyW / 2, p);
        cursorY = lerp(pvY + 520, expY + 62, p);
      } else {
        cursorX = bodyX + bodyW / 2;
        cursorY = expY + 62;
        clickAnim = clamp01((t - 23.6) / 0.4);
      }
    }

    // Draw choreographed cursor inside the studio window
    drawCursor(ctx, cursorX, cursorY, clickAnim);

    ctx.restore(); // end window clip
    ctx.restore(); // end camera transform
  }

  // =========================================================================
  // BEAT 6 (26.5s .. 30.0s): CLOSING CTA CARD
  // =========================================================================
  if (t >= 26.5) {
    const enterP = easeOutBack((t - 26.5) / 0.55);
    const s = lerp(0.88, 1, enterP);

    ctx.save();
    ctx.globalAlpha = clamp01(enterP);
    ctx.translate(W / 2, H / 2 - 20);
    ctx.scale(s, s);

    ctx.textAlign = "center";
    ctx.fillStyle = theme.isLight ? theme.primary : theme.secondary;
    ctx.font = `800 30px ${bodyFont}`;
    ctx.fillText(config.ctaBadge.toUpperCase(), 0, -240);

    const closingBrand = textStyle.uppercaseHook ? "GALORE MOTION" : "Galore Motion";
    const brandSize = textStyle.id === "mono_tech" ? 68 : 78;
    ctx.font = `${textStyle.displayWeight} ${brandSize}px ${displayFont}`;
    if (textStyle.hardShadow) {
      ctx.fillStyle = theme.primary;
      ctx.fillText(closingBrand, 5, -135);
    }
    ctx.fillStyle = theme.textMain;
    ctx.fillText(closingBrand, 0, -140);

    ctx.fillStyle = theme.textMuted;
    ctx.font = `600 33px ${bodyFont}`;
    const closingSubText = config.closingSub?.trim() || "Bikin konten animasi harian tanpa ribet edit.";
    wrapTextLines(ctx, closingSubText, 820)
      .slice(0, 2)
      .forEach((ln, idx) => {
        ctx.fillText(ln, 0, -68 + idx * 42);
      });

    // Big Glowing CTA Pill Box
    if (textStyle.hardShadow) {
      roundRectPath(ctx, -362, 28, 740, 148, 28);
      ctx.fillStyle = theme.secondary;
      ctx.fill();
    }
    roundRectPath(ctx, -370, 20, 740, 148, 28);
    ctx.fillStyle = theme.primary;
    ctx.fill();
    ctx.fillStyle = theme.ctaText;
    ctx.font = `900 46px ${monoFont}`;
    ctx.fillText(config.brandDomain, 0, 108);

    // Secondary Link Card (Lynk.id)
    if (config.ctaLink.trim()) {
      roundRectPath(ctx, -300, 210, 600, 92, 20);
      ctx.fillStyle = theme.cardBg;
      ctx.fill();
      ctx.strokeStyle = theme.cardStroke;
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.fillStyle = theme.isLight ? theme.primary : theme.secondary;
      ctx.font = `800 32px ${bodyFont}`;
      ctx.fillText(`Atau cek bio: ${config.ctaLink}`, 0, 267);
    }

    ctx.restore();
  }

  // Subtle bottom progress bar across entire 30s video
  ctx.fillStyle = theme.isLight ? "rgba(0,0,0,0.08)" : "rgba(255,255,255,0.08)";
  ctx.fillRect(0, H - 10, W, 10);
  ctx.fillStyle = theme.primary;
  ctx.fillRect(0, H - 10, (W * t) / PROMO_DURATION_SEC, 10);

  ctx.restore();
}

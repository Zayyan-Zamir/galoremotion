import { VisualStyle } from "../types/motion";
import { renderBlocky3dFrame } from "./blocky3dEngine";
import { renderClaymationShowcase } from "./claymationPreview";
import { renderMixedCollageShowcase } from "./collageShowcasePreview";
import { isCustomEngineStyle, renderCustomStyleShowcase } from "./customStylesEngine";
import { ISOMETRIC_DURATION_SEC, renderIsometricEduShowcase } from "./isometricShowcasePreview";
import { renderBlueprintShowcase } from "./previews/blueprintPreview";
import { renderCelanimeShowcase } from "./previews/celanimePreview";
import { renderChalkboardShowcase } from "./previews/chalkboardPreview";
import { renderCrayonShowcase } from "./previews/crayonPreview";
import { renderEditorialShowcase } from "./previews/editorialPreview";
import { renderFuturistikShowcase } from "./previews/futuristikPreview";
import { renderGlassdarkShowcase } from "./previews/glassdarkPreview";
import { renderLightboxShowcase } from "./previews/lightboxPreview";
import { renderMangapopShowcase } from "./previews/mangapopPreview";
import { renderMinidocShowcase } from "./previews/minidocPreview";
import { renderModern3dShowcase } from "./previews/modern3dPreview";
import { renderNeobrutalShowcase } from "./previews/neobrutalPreview";
import { renderOnelineShowcase } from "./previews/onelinePreview";
import { renderPapercutShowcase } from "./previews/papercutPreview";
import { renderPixelrpgShowcase } from "./previews/pixelrpgPreview";
import { renderPopartShowcase } from "./previews/popartPreview";
import { renderRetroShowcase } from "./previews/retroPreview";
import { renderRubberhoseShowcase } from "./previews/rubberhosePreview";
import { renderScribble3dShowcase } from "./previews/scribble3dPreview";
import { renderSketchnoteShowcase } from "./previews/sketchnotePreview";
import { renderSobekanShowcase } from "./previews/sobekanPreview";
import { renderUiwebShowcase } from "./previews/uiwebPreview";
import { renderUkiyoeShowcase } from "./previews/ukiyoePreview";
import { renderWatercolorShowcase } from "./previews/watercolorPreview";
import { renderWayangShowcase } from "./previews/wayangPreview";

export interface StyleShowcaseResult {
  handled: boolean;
  durationSec: number;
}

export function hasCustomShowcasePreview(style: VisualStyle): boolean {
  return (
    style.id === "sobekan" ||
    style.id === "modern3d" ||
    style.id === "popart" ||
    style.id === "scribble3d" ||
    style.id === "papercut" ||
    style.id === "blueprint" ||
    style.id === "uiweb" ||
    style.id === "futuristik" ||
    style.id === "watercolor" ||
    style.id === "editorial" ||
    style.id === "mangapop" ||
    style.id === "chalkboard" ||
    style.id === "glassdark" ||
    style.id === "neobrutal" ||
    style.id === "oneline" ||
    style.id === "retro" ||
    style.id === "ukiyoe" ||
    style.id === "celanime" ||
    style.id === "pixelrpg" ||
    style.id === "minidoc" ||
    style.id === "sketchnote" ||
    style.id === "lightbox" ||
    style.id === "crayon" ||
    style.id === "rubberhose" ||
    style.id === "wayang" ||
    style.id === "science_pixel" ||
    style.pattern === "pixel_dither_lab" ||
    style.id === "neon_line" ||
    style.pattern === "neon_tubes" ||
    style.id === "claymation" ||
    style.id === "mixed_collage" ||
    style.pattern === "mixed_media_collage" ||
    style.id === "isometric_edu" ||
    style.pattern === "isometric_edu_3d" ||
    style.id === "blocky_story" ||
    style.pattern === "blocky_story_3d" ||
    isCustomEngineStyle(style)
  );
}

// ============================================================================
// 1. EXACT 180x320 16-BIT PIXEL ART SHOWCASE (science_eureka_pixel_animation.json)
// ============================================================================

const LOGICAL_W = 180;
const LOGICAL_H = 320;

const PAL = {
  outline: "#141020", // 0: outline_black
  deepNight: "#1e1b33", // 1: deep_night
  shadowNavy: "#2f2c4d", // 2: shadow_navy
  slateBlue: "#4a4870", // 3: slate_blue
  coolSteel: "#75789e", // 4: cool_steel
  softMist: "#adb4d4", // 5: soft_mist
  pureWhite: "#f5f7ff", // 6: pure_white
  warmAmber: "#ffb84d", // 7: warm_amber
  brightGold: "#ffe875", // 8: bright_gold
  burntRust: "#8c3b2b", // 9: burnt_rust
  terracotta: "#d96b43", // 10: terracotta_orange
  peachSkin: "#f7b58c", // 11: peach_skin
  cyanGlow: "#4dd2ff", // 12: cyan_glow
  emeraldLab: "#4ce680", // 13: emerald_lab
  deepTeal: "#1f6670", // 14: deep_teal
  crimson: "#e64560", // 15: crimson_accent
} as const;

// 4x4 Bayer threshold matrix normalized to 0..15/16
const BAYER_4X4 = [
  0, 8, 2, 10,
  12, 4, 14, 6,
  3, 11, 1, 9,
  15, 7, 13, 5,
];

// Crisp 5x7 chunky bitmap pixel font (each char is 7 rows of 5-bit strings)
const FONT_5X7: Record<string, string[]> = {
  "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
  "3": ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  "6": ["00110", "01000", "10000", "11110", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00010", "01100"],
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  C: ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  "%": ["11001", "11010", "00010", "00100", "01000", "01011", "10011"],
  "!": ["00100", "00100", "00100", "00100", "00100", "00000", "00100"],
  "+": ["00000", "00100", "00100", "11111", "00100", "00100", "00000"],
  "=": ["00000", "00000", "11111", "00000", "11111", "00000", "00000"],
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
};

let cachedPixelCanvas: HTMLCanvasElement | null = null;
function getPixelOffscreen(): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;
  if (!cachedPixelCanvas) {
    cachedPixelCanvas = document.createElement("canvas");
    cachedPixelCanvas.width = LOGICAL_W;
    cachedPixelCanvas.height = LOGICAL_H;
  }
  return cachedPixelCanvas;
}

function drawBitmapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  color: string,
  scale = 1,
  shadowColor?: string
) {
  const str = text.toUpperCase();
  const xi = Math.round(x);
  const yi = Math.round(y);
  const stepX = 6 * scale;

  const paintPass = (ox: number, oy: number, col: string) => {
    ctx.fillStyle = col;
    for (let ci = 0; ci < str.length; ci++) {
      const glyph = FONT_5X7[str[ci]] || FONT_5X7[" "];
      const gx = xi + ox + ci * stepX;
      for (let row = 0; row < 7; row++) {
        const line = glyph[row];
        for (let colIdx = 0; colIdx < 5; colIdx++) {
          if (line[colIdx] === "1") {
            ctx.fillRect(gx + colIdx * scale, yi + oy + row * scale, scale, scale);
          }
        }
      }
    }
  };

  if (shadowColor) {
    paintPass(scale, scale, shadowColor);
  }
  paintPass(0, 0, color);
}

function pxBox(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  outline: string = PAL.outline
) {
  const rx = Math.round(x);
  const ry = Math.round(y);
  const rw = Math.round(w);
  const rh = Math.round(h);
  ctx.fillStyle = outline;
  ctx.fillRect(rx, ry, rw, rh);
  if (rw > 2 && rh > 2) {
    ctx.fillStyle = fill;
    ctx.fillRect(rx + 1, ry + 1, rw - 2, rh - 2);
  }
}

function fillBayerGradientRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  topCol: string,
  midCol: string,
  botCol: string
) {
  const rx = Math.round(x);
  const ry = Math.round(y);
  const rw = Math.round(w);
  const rh = Math.round(h);
  for (let py = 0; py < rh; py++) {
    const t = py / Math.max(1, rh - 1);
    for (let px = 0; px < rw; px++) {
      const b = (BAYER_4X4[((ry + py) & 3) * 4 + ((rx + px) & 3)] + 0.5) / 16;
      if (t < 0.5) {
        const k = t * 2;
        ctx.fillStyle = k > b ? midCol : topCol;
      } else {
        const k = (t - 0.5) * 2;
        ctx.fillStyle = k > b ? botCol : midCol;
      }
      ctx.fillRect(rx + px, ry + py, 1, 1);
    }
  }
}

function fillBayerLightCone(
  ctx: CanvasRenderingContext2D,
  apexX: number,
  apexY: number,
  height: number,
  halfBottomW: number,
  brightCol: string,
  softCol: string
) {
  const x0 = Math.floor(apexX - halfBottomW);
  const x1 = Math.ceil(apexX + halfBottomW);
  const y0 = Math.floor(apexY);
  const y1 = Math.ceil(apexY + height);
  for (let py = y0; py < y1; py++) {
    const v = (py - y0) / Math.max(1, height);
    const halfSpan = 5 + v * halfBottomW;
    for (let px = x0; px <= x1; px++) {
      const dist = Math.abs(px - apexX);
      if (dist > halfSpan) continue;
      const radial = 1 - dist / Math.max(1, halfSpan);
      const intensity = radial * (1 - v * 0.62);
      const b = (BAYER_4X4[(py & 3) * 4 + (px & 3)] + 0.5) / 16;
      if (intensity > 0.65) {
        ctx.fillStyle = intensity - 0.2 > b ? brightCol : softCol;
        ctx.fillRect(px, py, 1, 1);
      } else if (intensity * 1.15 > b) {
        ctx.fillStyle = softCol;
        ctx.fillRect(px, py, 1, 1);
      }
    }
  }
}

function fillBayerRadialDither(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  col: string,
  strength = 0.72
) {
  const x0 = Math.max(0, Math.floor(cx - radius));
  const x1 = Math.min(LOGICAL_W - 1, Math.ceil(cx + radius));
  const y0 = Math.max(0, Math.floor(cy - radius));
  const y1 = Math.min(LOGICAL_H - 1, Math.ceil(cy + radius));
  ctx.fillStyle = col;
  for (let py = y0; py <= y1; py++) {
    for (let px = x0; px <= x1; px++) {
      const d = Math.hypot(px - cx, py - cy) / Math.max(1, radius);
      if (d >= 1) continue;
      const prob = (1 - d) * strength;
      const b = (BAYER_4X4[(py & 3) * 4 + (px & 3)] + 0.5) / 16;
      if (prob > b) {
        ctx.fillRect(px, py, 1, 1);
      }
    }
  }
}

function drawPixelDisc(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  fill: string,
  outline?: string
) {
  const rx = Math.round(cx);
  const ry = Math.round(cy);
  const rr = Math.round(r);
  if (outline) {
    ctx.fillStyle = outline;
    for (let dy = -rr - 1; dy <= rr + 1; dy++) {
      for (let dx = -rr - 1; dx <= rr + 1; dx++) {
        if (dx * dx + dy * dy <= (rr + 1) * (rr + 1)) {
          ctx.fillRect(rx + dx, ry + dy, 1, 1);
        }
      }
    }
  }
  ctx.fillStyle = fill;
  for (let dy = -rr; dy <= rr; dy++) {
    for (let dx = -rr; dx <= rr; dx++) {
      if (dx * dx + dy * dy <= rr * rr) {
        ctx.fillRect(rx + dx, ry + dy, 1, 1);
      }
    }
  }
}

function drawLightbulbSprite(ctx: CanvasRenderingContext2D, cx: number, cy: number, lit: boolean, tick: number) {
  const bx = Math.round(cx);
  const by = Math.round(cy);
  // Bulb glass (1px outline + golden fill)
  drawPixelDisc(ctx, bx, by - 3, 5, lit ? PAL.brightGold : PAL.warmAmber, PAL.outline);
  // White pixel highlight
  ctx.fillStyle = PAL.pureWhite;
  ctx.fillRect(bx - 3, by - 6, 2, 2);
  // Screw base
  pxBox(ctx, bx - 3, by + 2, 6, 4, PAL.coolSteel, PAL.outline);
  // Animated light rays (12fps blink)
  if (lit) {
    ctx.fillStyle = tick % 2 === 0 ? PAL.brightGold : PAL.warmAmber;
    ctx.fillRect(bx, by - 11, 1, 2);
    ctx.fillRect(bx - 8, by - 4, 2, 1);
    ctx.fillRect(bx + 7, by - 4, 2, 1);
    ctx.fillRect(bx - 6, by - 9, 2, 1);
    ctx.fillRect(bx + 5, by - 9, 2, 1);
  }
}

function drawGoldStarSprite(ctx: CanvasRenderingContext2D, cx: number, cy: number, big: boolean) {
  const x = Math.round(cx);
  const y = Math.round(cy);
  ctx.fillStyle = PAL.outline;
  ctx.fillRect(x - 1, y - (big ? 4 : 3), 3, big ? 9 : 7);
  ctx.fillRect(x - (big ? 4 : 3), y - 1, big ? 9 : 7, 3);
  ctx.fillStyle = PAL.brightGold;
  ctx.fillRect(x, y - (big ? 3 : 2), 1, big ? 7 : 5);
  ctx.fillRect(x - (big ? 3 : 2), y, big ? 7 : 5, 1);
  ctx.fillStyle = PAL.pureWhite;
  ctx.fillRect(x, y, 1, 1);
}

function drawPixelAtom(ctx: CanvasRenderingContext2D, cx: number, cy: number, phase: number) {
  const x = Math.round(cx);
  const y = Math.round(cy);
  drawPixelDisc(ctx, x, y, 2, PAL.cyanGlow, PAL.outline);
  for (let i = 0; i < 3; i++) {
    const ang = phase + (i * Math.PI * 2) / 3;
    const ex = Math.round(x + Math.cos(ang) * 7);
    const ey = Math.round(y + Math.sin(ang * 1.4) * 4);
    ctx.fillStyle = PAL.outline;
    ctx.fillRect(ex - 1, ey - 1, 3, 3);
    ctx.fillStyle = i === 0 ? PAL.brightGold : PAL.pureWhite;
    ctx.fillRect(ex, ey, 1, 1);
  }
}

function renderSciencePixel180x320(
  targetCtx: CanvasRenderingContext2D,
  w: number,
  h: number,
  elapsedSec: number
) {
  const off = getPixelOffscreen();
  if (!off) return;
  const p = off.getContext("2d");
  if (!p) return;

  // Strict 12fps stepped time over exact 8s loop
  const loopT = ((elapsedSec % 8) + 8) % 8;
  const st = Math.floor(loopT * 12) / 12;
  const frameTick = Math.floor(loopT * 12);

  // Beat timelines from JSON:
  // Beat 1: 0.0 - 3.0 focused_study
  // Beat 2: 3.0 - 3.65 eureka_breakthrough
  // Beat 3: 3.65 - 6.5 celebration_leap
  // Beat 4: 6.5 - 8.0 proud_landing
  const beat: 1 | 2 | 3 | 4 =
    st < 3.0 ? 1 : st < 3.65 ? 2 : st < 6.5 ? 3 : 4;

  // 1. Background room wall
  p.fillStyle = PAL.deepNight;
  p.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

  // Lower wall wainscot & subtle trim
  p.fillStyle = PAL.shadowNavy;
  p.fillRect(0, 128, LOGICAL_W, 70);
  p.fillStyle = PAL.outline;
  p.fillRect(0, 127, LOGICAL_W, 1);
  p.fillStyle = PAL.slateBlue;
  p.fillRect(0, 128, LOGICAL_W, 2);

  // 2. night_window (14, 24, 66, 88)
  pxBox(p, 14, 24, 66, 88, PAL.slateBlue, PAL.outline);
  pxBox(p, 17, 27, 60, 82, PAL.deepNight, PAL.outline);
  // Bayer dithered night sky inside glass (18, 28, 58, 80)
  fillBayerGradientRect(p, 18, 28, 58, 80, PAL.outline, PAL.deepNight, PAL.shadowNavy);
  // Crescent moon
  drawPixelDisc(p, 32, 43, 7, PAL.warmAmber);
  drawPixelDisc(p, 35, 41, 6, PAL.deepNight);
  p.fillStyle = PAL.brightGold;
  p.fillRect(26, 40, 2, 4);
  // Twinkling pixel stars (12fps sprite cycle)
  const stars = [
    [54, 34], [66, 44], [46, 52], [24, 64], [62, 62], [38, 72],
  ];
  stars.forEach(([sx, sy], i) => {
    const twinkle = (frameTick + i * 3) % 8 < 4;
    p.fillStyle = i % 2 === 0 ? PAL.pureWhite : PAL.softMist;
    p.fillRect(sx, sy, 1, 1);
    if (twinkle) {
      p.fillRect(sx - 1, sy, 3, 1);
      p.fillRect(sx, sy - 1, 1, 3);
    }
  });
  // City rooftops silhouette inside window bottom
  const buildings: [number, number, number][] = [
    [18, 88, 12], [30, 82, 10], [40, 91, 11], [51, 84, 13], [64, 89, 12],
  ];
  buildings.forEach(([bx, by, bw], idx) => {
    p.fillStyle = idx % 2 === 0 ? PAL.outline : PAL.shadowNavy;
    p.fillRect(bx, by, bw, 108 - by);
    p.fillStyle = PAL.warmAmber;
    p.fillRect(bx + 3, by + 4, 2, 2);
    if (bw > 10) p.fillRect(bx + 7, by + 8, 2, 2);
  });
  // Window frame muntin bars
  p.fillStyle = PAL.outline;
  p.fillRect(46, 28, 3, 80);
  p.fillRect(18, 66, 58, 3);
  p.fillStyle = PAL.slateBlue;
  p.fillRect(47, 28, 1, 80);
  p.fillRect(18, 67, 58, 1);

  // 3. mini_chalkboard (92, 28, 74, 48)
  pxBox(p, 92, 28, 74, 48, PAL.terracotta, PAL.outline);
  pxBox(p, 95, 31, 68, 42, PAL.deepTeal, PAL.outline);
  drawBitmapText(p, "E=MC2", 101, 35, PAL.pureWhite, 1);
  drawBitmapText(p, "H2O", 101, 47, PAL.cyanGlow, 1);
  drawBitmapText(p, "ATOM", 131, 47, PAL.brightGold, 1);
  // Tiny chalk tray + eraser
  pxBox(p, 96, 73, 66, 4, PAL.burntRust, PAL.outline);
  pxBox(p, 146, 70, 10, 4, PAL.softMist, PAL.outline);

  // 4. bookshelf_and_globe (94, 82, 70, 42)
  // Bookshelf plank
  pxBox(p, 94, 118, 70, 6, PAL.burntRust, PAL.outline);
  p.fillStyle = PAL.terracotta;
  p.fillRect(95, 119, 68, 2);
  // Encyclopedia stack (4 vertical books + 1 tilted)
  const bookCols = [PAL.crimson, PAL.cyanGlow, PAL.warmAmber, PAL.emeraldLab, PAL.slateBlue];
  bookCols.forEach((col, i) => {
    const bx = 97 + i * 7;
    const bh = 24 + ((i * 5) % 6);
    pxBox(p, bx, 118 - bh, 7, bh, col, PAL.outline);
    p.fillStyle = PAL.pureWhite;
    p.fillRect(bx + 2, 118 - bh + 4, 3, 2);
  });
  // Spinning desk globe (right side of shelf)
  const globeX = 148;
  const globeY = 104;
  p.fillStyle = PAL.outline;
  p.fillRect(globeX - 5, 114, 10, 4);
  p.fillStyle = PAL.warmAmber;
  p.fillRect(globeX - 4, 115, 8, 2);
  drawPixelDisc(p, globeX, globeY, 9, PAL.deepTeal, PAL.outline);
  // Scrolling green continents cycling at 12fps
  const spinShift = (frameTick % 12);
  p.fillStyle = PAL.emeraldLab;
  const c1x = ((spinShift * 2) % 14) - 7;
  if (Math.abs(c1x) <= 5) {
    p.fillRect(globeX + c1x, globeY - 5, 4, 4);
    p.fillRect(globeX + c1x - 1, globeY + 1, 5, 3);
  }
  p.fillStyle = PAL.cyanGlow;
  p.fillRect(globeX - 5, globeY - 5, 2, 2);

  // 5. study_desk (0, 196, 180, 124)
  pxBox(p, 0, 196, LOGICAL_W, 16, PAL.terracotta, PAL.outline);
  p.fillStyle = PAL.warmAmber;
  p.fillRect(0, 197, LOGICAL_W, 2);
  p.fillStyle = PAL.burntRust;
  p.fillRect(0, 205, LOGICAL_W, 6);
  // Dark under-desk backdrop
  p.fillStyle = PAL.outline;
  p.fillRect(0, 212, LOGICAL_W, LOGICAL_H - 212);
  p.fillStyle = PAL.deepNight;
  p.fillRect(8, 216, LOGICAL_W - 16, LOGICAL_H - 216);
  // Side desk drawer unit
  pxBox(p, 134, 212, 46, 108, PAL.burntRust, PAL.outline);
  pxBox(p, 139, 220, 36, 22, PAL.shadowNavy, PAL.outline);
  pxBox(p, 139, 248, 36, 22, PAL.shadowNavy, PAL.outline);
  p.fillStyle = PAL.warmAmber;
  p.fillRect(153, 229, 8, 2);
  p.fillRect(153, 257, 8, 2);

  // 6. Bayer 4x4 dithered desk lamp light cone (#ffb84d) + monitor glow (#4dd2ff / #4ce680)
  fillBayerLightCone(p, 26, 150, 56, 34, PAL.brightGold, PAL.warmAmber);
  const monitorColor =
    beat === 1 ? PAL.cyanGlow : beat === 2 ? PAL.emeraldLab : beat === 3 ? PAL.brightGold : PAL.emeraldLab;
  fillBayerRadialDither(p, 128, 158, 38, monitorColor, beat === 2 ? 0.85 : 0.45);

  // 7. Desk props
  // 7a. desk_lamp (14, 134)
  pxBox(p, 12, 190, 18, 6, PAL.slateBlue, PAL.outline);
  // Articulated arm
  p.fillStyle = PAL.outline;
  p.fillRect(15, 162, 4, 28);
  p.fillRect(16, 146, 12, 4);
  p.fillStyle = PAL.coolSteel;
  p.fillRect(16, 163, 2, 26);
  p.fillRect(17, 147, 10, 2);
  // Lamp shade
  pxBox(p, 21, 136, 16, 12, PAL.terracotta, PAL.outline);
  p.fillStyle = PAL.brightGold;
  p.fillRect(24, 148, 10, 3);

  // 7b. science_monitor (102, 132) three-quarter angled
  // Stand
  pxBox(p, 122, 186, 18, 10, PAL.slateBlue, PAL.outline);
  pxBox(p, 114, 192, 34, 4, PAL.coolSteel, PAL.outline);
  // Monitor housing
  pxBox(p, 102, 132, 62, 54, PAL.slateBlue, PAL.outline);
  // Side bevel for 3/4 depth
  pxBox(p, 156, 134, 8, 50, PAL.shadowNavy, PAL.outline);
  // Screen glass
  const screenFlash = beat === 2 && st < 3.25;
  pxBox(p, 106, 136, 48, 44, screenFlash ? PAL.pureWhite : PAL.outline, PAL.outline);
  if (screenFlash) {
    p.fillStyle = PAL.emeraldLab;
    p.fillRect(108, 138, 44, 40);
  }
  // Monitor screen readout using 5x7 bitmap font
  if (beat === 1) {
    const monSeq = st < 1.0 ? "24%" : st < 2.0 ? "58%" : "89%";
    drawBitmapText(p, monSeq, 118, 149, PAL.cyanGlow, 1);
    // Progress bar inside screen
    pxBox(p, 112, 164, 36, 7, PAL.deepNight, PAL.coolSteel);
    const barW = st < 1.0 ? 9 : st < 2.0 ? 20 : 30;
    p.fillStyle = PAL.cyanGlow;
    p.fillRect(114, 166, barW, 3);
  } else if (beat === 2) {
    const showEureka = st >= 3.32;
    drawBitmapText(
      p,
      showEureka ? "EUREKA" : "100%!",
      showEureka ? 112 : 116,
      152,
      screenFlash ? PAL.outline : PAL.emeraldLab,
      1
    );
  } else if (beat === 3) {
    const flashGold = frameTick % 4 < 2 ? PAL.brightGold : PAL.pureWhite;
    drawBitmapText(p, "EUREKA", 112, 151, flashGold, 1);
    p.fillStyle = PAL.emeraldLab;
    p.fillRect(112, 164, 36, 3);
  } else {
    drawBitmapText(p, "EUREKA", 112, 151, PAL.emeraldLab, 1);
    p.fillStyle = PAL.cyanGlow;
    p.fillRect(112, 164, 36, 2);
  }

  // 7c. erlenmeyer_flask (82, 172)
  // Neck & triangular body
  pxBox(p, 85, 172, 6, 8, PAL.softMist, PAL.outline);
  pxBox(p, 82, 180, 12, 8, PAL.softMist, PAL.outline);
  pxBox(p, 79, 186, 18, 10, PAL.softMist, PAL.outline);
  // Emerald lab liquid inside
  p.fillStyle = PAL.deepTeal;
  p.fillRect(80, 187, 16, 8);
  p.fillStyle = PAL.emeraldLab;
  p.fillRect(81, 186, 14, 4);
  // Gentle flask bubbles (Beat 1) or emerald sparks (Beat 2)
  if (beat === 1) {
    const by1 = 185 - (frameTick % 10);
    const by2 = 184 - ((frameTick + 5) % 12);
    p.fillStyle = PAL.emeraldLab;
    p.fillRect(86, by1, 2, 2);
    p.fillRect(89, by2, 1, 1);
  } else if (beat === 2) {
    for (let s = 0; s < 5; s++) {
      const spX = 87 + Math.round(Math.sin(s * 2.1 + frameTick * 0.6) * 10);
      const spY = 172 - ((frameTick * 2 + s * 6) % 24);
      p.fillStyle = s % 2 === 0 ? PAL.emeraldLab : PAL.brightGold;
      p.fillRect(spX, spY, 2, 2);
    }
  }

  // 7d. open_notebook (54, 198)
  pxBox(p, 52, 194, 24, 9, PAL.pureWhite, PAL.outline);
  p.fillStyle = PAL.outline;
  p.fillRect(63, 194, 1, 9);
  p.fillStyle = PAL.slateBlue;
  p.fillRect(55, 197, 6, 1);
  p.fillRect(55, 199, 5, 1);
  p.fillRect(66, 197, 7, 1);
  p.fillRect(66, 199, 5, 1);

  // 7e. coffee_mug (154, 186) + coffee steam
  pxBox(p, 154, 184, 11, 12, PAL.crimson, PAL.outline);
  pxBox(p, 164, 187, 4, 6, PAL.burntRust, PAL.outline);
  p.fillStyle = PAL.pureWhite;
  p.fillRect(156, 186, 2, 7);
  // Steam wisps
  const stWave = frameTick % 6;
  p.fillStyle = PAL.softMist;
  p.fillRect(157 + (stWave % 2), 180 - (stWave % 4), 1, 2);
  p.fillRect(160 - (stWave % 2), 178 - ((stWave + 2) % 4), 1, 2);

  // 8. Chair + Researcher Character (strictly 16-bit pixel style with 1px #141020 outline)
  // Chair kinematics per beat:
  let chairX = 48;
  let chairY = 236;
  let chairTilt = 0;
  if (beat === 2) {
    chairX = 44;
    chairY = 238;
    chairTilt = -1;
  } else if (beat === 3) {
    const p3 = (st - 3.65) / (6.5 - 3.65);
    chairX = Math.round(48 + p3 * 72);
    chairY = Math.round(238 + Math.sin(p3 * Math.PI * 3) * 6);
    chairTilt = (frameTick % 4) - 1;
  } else if (beat === 4) {
    const p4 = (st - 6.5) / 1.5;
    chairX = 48;
    chairY = Math.round(236 - Math.abs(Math.sin(p4 * Math.PI * 3)) * 5 * (1 - p4));
  }

  // Draw pixel rolling office chair
  p.save();
  p.translate(chairX, chairY);
  if (chairTilt !== 0) p.rotate(chairTilt * 0.12);
  // Wheel stem & base
  pxBox(p, -2, 16, 4, 18, PAL.coolSteel, PAL.outline);
  pxBox(p, -14, 32, 28, 4, PAL.slateBlue, PAL.outline);
  // Seat & backrest
  pxBox(p, -14, 10, 28, 8, PAL.shadowNavy, PAL.outline);
  pxBox(p, -16, -22, 8, 34, PAL.slateBlue, PAL.outline);
  p.restore();

  // Character kinematics per beat:
  let charX = 58;
  let charY = 224;
  let lean = 0;
  if (beat === 1) {
    // focused_study: leaning_forward_writing
    lean = 4;
    charY = 224 + (frameTick % 4 < 2 ? 0 : 1);
  } else if (beat === 2) {
    // eureka_breakthrough: shocked_upright_freeze
    charX = 56;
    charY = 219;
    lean = -1;
  } else if (beat === 3) {
    // celebration_leap: jumping_arms_raised
    const p3 = (st - 3.65) / (6.5 - 3.65);
    const jumpArc = Math.abs(Math.sin(p3 * Math.PI * 2.5));
    charX = 64;
    charY = Math.round(206 - jumpArc * 38);
  } else {
    // proud_landing: seated_fist_pump_smiling
    const p4 = (st - 6.5) / 1.5;
    charX = 58;
    charY = Math.round(223 - Math.abs(Math.sin(p4 * Math.PI * 3)) * 4 * (1 - p4));
  }

  // Legs (pants #2f2c4d / #4a4870)
  if (beat === 3) {
    pxBox(p, charX - 9, charY + 18, 7, 16, PAL.shadowNavy, PAL.outline);
    pxBox(p, charX + 2, charY + 15, 7, 16, PAL.shadowNavy, PAL.outline);
    pxBox(p, charX - 11, charY + 32, 9, 5, PAL.crimson, PAL.outline);
    pxBox(p, charX + 2, charY + 29, 9, 5, PAL.crimson, PAL.outline);
  } else {
    pxBox(p, charX - 8, charY + 14, 18, 8, PAL.shadowNavy, PAL.outline);
    pxBox(p, charX + 4, charY + 18, 7, 16, PAL.shadowNavy, PAL.outline);
    pxBox(p, charX + 4, charY + 32, 10, 5, PAL.crimson, PAL.outline);
  }

  // Torso (lab coat #f5f7ff over terracotta shirt #d96b43)
  pxBox(p, charX - 10 + lean, charY - 6, 20, 23, PAL.pureWhite, PAL.outline);
  p.fillStyle = PAL.terracotta;
  p.fillRect(charX - 3 + lean, charY - 5, 6, 16);

  // Arms per beat
  if (beat === 1) {
    // Reaching toward notebook writing
    const writeWiggle = frameTick % 4 < 2 ? 0 : 2;
    pxBox(p, charX + 2 + lean, charY - 2, 16, 6, PAL.pureWhite, PAL.outline);
    pxBox(p, charX + 16 + lean + writeWiggle, charY - 1, 5, 5, PAL.peachSkin, PAL.outline);
  } else if (beat === 2) {
    // Shocked hands raised slightly
    pxBox(p, charX - 15, charY - 4, 6, 12, PAL.pureWhite, PAL.outline);
    pxBox(p, charX + 10, charY - 4, 6, 12, PAL.pureWhite, PAL.outline);
    pxBox(p, charX - 15, charY - 8, 5, 5, PAL.peachSkin, PAL.outline);
    pxBox(p, charX + 11, charY - 8, 5, 5, PAL.peachSkin, PAL.outline);
  } else if (beat === 3) {
    // Arms triumphantly sky-high
    pxBox(p, charX - 15, charY - 22, 6, 18, PAL.pureWhite, PAL.outline);
    pxBox(p, charX + 9, charY - 22, 6, 18, PAL.pureWhite, PAL.outline);
    pxBox(p, charX - 15, charY - 27, 6, 6, PAL.peachSkin, PAL.outline);
    pxBox(p, charX + 9, charY - 27, 6, 6, PAL.peachSkin, PAL.outline);
  } else {
    // Fist-pumping right arm
    const pumpY = frameTick % 6 < 3 ? -18 : -11;
    pxBox(p, charX - 13, charY - 2, 6, 13, PAL.pureWhite, PAL.outline);
    pxBox(p, charX + 8, charY + pumpY, 6, 16, PAL.pureWhite, PAL.outline);
    pxBox(p, charX + 8, charY + pumpY - 5, 6, 5, PAL.peachSkin, PAL.outline);
  }

  // Head (16-bit researcher, peach skin + dark hair + faceless glasses/visor or classic 16-bit look)
  const hx = charX + lean;
  const hy = charY - 21;
  pxBox(p, hx - 9, hy, 18, 16, PAL.peachSkin, PAL.outline);
  // Dark hair cap
  pxBox(p, hx - 10, hy - 3, 20, 7, PAL.outline, PAL.outline);
  p.fillStyle = PAL.burntRust;
  p.fillRect(hx - 8, hy - 2, 16, 4);
  // Crisp pixel eyes & expression (or scientist glasses per 16-bit style)
  p.fillStyle = PAL.outline;
  if (beat === 2) {
    // Shocked wide pixel eyes
    p.fillRect(hx - 1, hy + 6, 2, 3);
    p.fillRect(hx + 5, hy + 6, 2, 3);
  } else {
    p.fillRect(hx, hy + 7, 2, 2);
    p.fillRect(hx + 5, hy + 7, 2, 2);
  }
  if (beat === 3 || beat === 4) {
    // Big happy pixel smile
    p.fillStyle = PAL.crimson;
    p.fillRect(hx + 1, hy + 11, 5, 2);
  }

  // 9. Overhead Lightbulb Pop (Beat 2: 3.0 - 3.65)
  if (beat === 2) {
    const popY = Math.round(hy - 22 - Math.min(1, (st - 3.0) * 4) * 4);
    drawLightbulbSprite(p, hx + 2, popY, true, frameTick);
  }

  // 10. Celebration Particles (Beat 3: 3.65 - 6.5)
  if (beat === 3) {
    const p3 = (st - 3.65) / (6.5 - 3.65);
    const spread = Math.min(1, p3 * 1.45);
    // idea_lightbulbs
    drawLightbulbSprite(p, 38 - spread * 12, 118 - spread * 24 + Math.sin(st * 5) * 4, true, frameTick);
    drawLightbulbSprite(p, 148 + spread * 8, 114 - spread * 28 + Math.cos(st * 5) * 4, true, frameTick);
    // grade_A_plus_cards
    const card1X = Math.round(24 + spread * 10);
    const card1Y = Math.round(145 - p3 * 45);
    pxBox(p, card1X, card1Y, 20, 14, PAL.pureWhite, PAL.outline);
    drawBitmapText(p, "A+", card1X + 4, card1Y + 4, PAL.crimson, 1);

    // score_100_badges
    const bdgX = Math.round(118 + spread * 18);
    const bdgY = Math.round(138 - p3 * 36);
    pxBox(p, bdgX, bdgY, 24, 13, PAL.brightGold, PAL.outline);
    drawBitmapText(p, "100", bdgX + 3, bdgY + 3, PAL.outline, 1);

    // formula_E_MC2 & formula_H2O floating
    drawBitmapText(p, "E=MC2", 26 + spread * 8, 92 - p3 * 16, PAL.cyanGlow, 1, PAL.outline);
    drawBitmapText(p, "H2O", 116, 86 - p3 * 18, PAL.emeraldLab, 1, PAL.outline);

    // orbiting_atoms
    drawPixelAtom(p, 88, 116 - p3 * 22, st * 4);

    // gold_stars
    const starCoords: [number, number, boolean][] = [
      [20, 128 - p3 * 30, true],
      [76, 86 - p3 * 22, false],
      [158, 100 - p3 * 25, true],
      [104, 118 - p3 * 18, false],
      [48, 162 - p3 * 28, false],
    ];
    starCoords.forEach(([sx, sy, big]) => drawGoldStarSprite(p, sx, sy, big));
  }

  // 11. Raining Lightbulbs & Gold Stars (Beat 4: 6.5 - 8.0)
  if (beat === 4) {
    const p4 = (st - 6.5) / 1.5;
    for (let i = 0; i < 6; i++) {
      const rx = 22 + ((i * 29) % 136);
      const ry = ((i * 37 + p4 * 150) % 210) + 12;
      if (i % 2 === 0) {
        drawLightbulbSprite(p, rx, ry, i % 4 === 0, frameTick);
      } else {
        drawGoldStarSprite(p, rx, ry, i === 1);
      }
    }
  }

  // Blit crisp 180x320 onto target canvas with imageSmoothingEnabled = false
  targetCtx.save();
  targetCtx.fillStyle = PAL.deepNight;
  targetCtx.fillRect(0, 0, w, h);
  targetCtx.imageSmoothingEnabled = false;
  const scale = Math.max(w / LOGICAL_W, h / LOGICAL_H);
  const dw = LOGICAL_W * scale;
  const dh = LOGICAL_H * scale;
  const dx = (w - dw) * 0.5;
  const dy = (h - dh) * 0.5;
  targetCtx.drawImage(off, dx, dy, dw, dh);
  targetCtx.restore();
}

// ============================================================================
// 2. NEON LINE SHOWCASE (SKILL.md: neon-line-animation, 8s loop)
// ============================================================================

function drawNeonStroke(
  ctx: CanvasRenderingContext2D,
  color: string,
  width: number,
  alpha: number,
  traceProgress: number,
  buildPath: () => void,
  dashLength = 900
) {
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.globalAlpha = alpha;
  if (traceProgress < 1) {
    const shown = Math.max(24, dashLength * traceProgress);
    ctx.setLineDash([shown, dashLength]);
    ctx.lineDashOffset = 0;
  }

  // Outer colored bloom
  ctx.globalCompositeOperation = "lighter";
  ctx.shadowColor = color;
  ctx.shadowBlur = Math.max(8, width * 3.4);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  buildPath();
  ctx.stroke();

  // Inner hot white glass core
  ctx.shadowBlur = Math.max(2, width * 0.9);
  ctx.strokeStyle = "#FFFFFF";
  ctx.lineWidth = Math.max(1.2, width * 0.36);
  ctx.beginPath();
  buildPath();
  ctx.stroke();

  ctx.restore();
}

function renderNeonLineShowcase(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  elapsedSec: number
) {
  const loopT = ((elapsedSec % 8) + 8) % 8;
  const trace = Math.min(1, 0.16 + loopT / 0.85);
  const u = Math.min(w, h) / 315; // proportional stroke weight

  // 1. Near-black bedroom background
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, "#080A13");
  bg.addColorStop(0.6, "#04050A");
  bg.addColorStop(1, "#020307");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Colored ambient wall bloom
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  const blooms: [number, number, number, string][] = [
    [w * 0.24, h * 0.22, w * 0.45, "rgba(139, 92, 246, 0.14)"],
    [w * 0.68, h * 0.44, w * 0.55, "rgba(0, 240, 255, 0.16)"],
    [w * 0.42, h * 0.64, w * 0.5, loopT > 3.0 ? "rgba(255, 46, 147, 0.2)" : "rgba(245, 158, 11, 0.1)"],
  ];
  for (const [bx, by, br, bc] of blooms) {
    const rg = ctx.createRadialGradient(bx, by, 2, bx, by, br);
    rg.addColorStop(0, bc);
    rg.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, w, h);
  }
  ctx.restore();

  // 2. Window with night sky & moon (Violet + Cyan)
  drawNeonStroke(ctx, "#8B5CF6", 3.6 * u, 0.9, trace, () => {
    ctx.rect(w * 0.1, h * 0.1, w * 0.34, h * 0.24);
    ctx.moveTo(w * 0.27, h * 0.1);
    ctx.lineTo(w * 0.27, h * 0.34);
    ctx.moveTo(w * 0.1, h * 0.22);
    ctx.lineTo(w * 0.44, h * 0.22);
  });
  // Crescent moon & star inside window
  drawNeonStroke(ctx, "#F59E0B", 2.8 * u, 0.88, trace, () => {
    ctx.arc(w * 0.19, h * 0.16, w * 0.042, 0.5, Math.PI * 1.7);
  });

  // 3. One faulty flickering neon wall sign / desk lamp tube (Amber #F59E0B)
  const flickerWave = Math.sin(loopT * 21.3) * Math.sin(loopT * 8.7) + Math.cos(loopT * 31.1) * 0.35;
  const faultyAlpha = flickerWave > 0.48 ? 0.16 : 0.95;
  drawNeonStroke(ctx, "#F59E0B", 3.8 * u, faultyAlpha, trace, () => {
    // Desk lamp arm + shade
    ctx.moveTo(w * 0.14, h * 0.63);
    ctx.lineTo(w * 0.1, h * 0.5);
    ctx.lineTo(w * 0.21, h * 0.46);
    ctx.lineTo(w * 0.26, h * 0.5);
    ctx.lineTo(w * 0.18, h * 0.52);
    ctx.closePath();
  });

  // 4. Desk surface + mug + potted plant (Cyan & Pink)
  drawNeonStroke(ctx, "#00F0FF", 4.0 * u, 0.92, trace, () => {
    ctx.moveTo(w * 0.04, h * 0.63);
    ctx.lineTo(w * 0.96, h * 0.63);
    ctx.moveTo(w * 0.12, h * 0.63);
    ctx.lineTo(w * 0.12, h * 0.9);
    ctx.moveTo(w * 0.88, h * 0.63);
    ctx.lineTo(w * 0.88, h * 0.9);
  });
  // Mug + rising steam
  drawNeonStroke(ctx, "#FF2E93", 2.8 * u, 0.9, trace, () => {
    ctx.rect(w * 0.82, h * 0.57, w * 0.06, h * 0.06);
  });
  const steamShift = Math.sin(loopT * 4) * 3 * u;
  drawNeonStroke(ctx, "#00F0FF", 2.0 * u, 0.65, trace, () => {
    ctx.moveTo(w * 0.84, h * 0.55);
    ctx.quadraticCurveTo(w * 0.84 + steamShift, h * 0.52, w * 0.85, h * 0.49);
  });
  // Plant on right wall shelf
  drawNeonStroke(ctx, "#8B5CF6", 3.0 * u, 0.85, trace, () => {
    ctx.moveTo(w * 0.66, h * 0.27);
    ctx.lineTo(w * 0.88, h * 0.27);
    ctx.moveTo(w * 0.75, h * 0.27);
    ctx.lineTo(w * 0.72, h * 0.21);
    ctx.lineTo(w * 0.81, h * 0.21);
    ctx.lineTo(w * 0.79, h * 0.27);
  });

  // 5. Three-quarter big Monitor (Cyan) with readable live View Counter!
  drawNeonStroke(ctx, "#00F0FF", 4.4 * u, 0.96, trace, () => {
    ctx.moveTo(w * 0.5, h * 0.37);
    ctx.lineTo(w * 0.88, h * 0.34);
    ctx.lineTo(w * 0.88, h * 0.56);
    ctx.lineTo(w * 0.5, h * 0.55);
    ctx.closePath();
    ctx.moveTo(w * 0.69, h * 0.555);
    ctx.lineTo(w * 0.69, h * 0.63);
  });

  const counterText =
    loopT < 1.0 ? "12" : loopT < 2.0 ? "31" : loopT < 3.0 ? "48" : "1.2M";
  const counterColor = loopT >= 3.0 ? "#FF2E93" : "#00F0FF";
  const counterScale = loopT >= 3.0 && loopT < 3.6 ? 1 + Math.sin((loopT - 3.0) * 16) * 0.1 : 1;

  ctx.save();
  ctx.translate(w * 0.69, h * 0.455);
  ctx.scale(counterScale, counterScale);
  ctx.font = `900 ${Math.round(w * 0.11)}px "Arial Black", "Segoe UI", sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.shadowColor = counterColor;
  ctx.shadowBlur = 14;
  ctx.fillStyle = counterColor;
  ctx.fillText(counterText, 0, 0);
  ctx.shadowBlur = 3;
  ctx.fillStyle = "#FFFFFF";
  ctx.fillText(counterText, 0, 0);
  ctx.restore();

  // 6. Chair & Faceless Neon Creator Choreography
  // 0-3s: leaning in tired; 3-3.45s: freeze; 3.45-6.5s: leap arms raised, chair spinning; 6.5-8s: drop back laughing
  let chairX = w * 0.31;
  let chairRot = 0;
  let headX = w * 0.37;
  let headY = h * 0.51;
  let armRaise = 0;

  if (loopT < 3.0) {
    const breath = Math.sin(loopT * 3.5) * (2.5 * u);
    headX = w * 0.38;
    headY = h * 0.51 + breath;
    armRaise = 0;
  } else if (loopT < 3.45) {
    headX = w * 0.34;
    headY = h * 0.49;
    armRaise = 0.2;
  } else if (loopT < 6.5) {
    const p = (loopT - 3.45) / (6.5 - 3.45);
    const jump = Math.abs(Math.sin(p * Math.PI * 2));
    chairX = w * (0.27 - Math.sin(p * Math.PI) * 0.11);
    chairRot = p * Math.PI * 2.4;
    headX = w * 0.33;
    headY = h * (0.44 - jump * 0.08);
    armRaise = 1;
  } else {
    const p = (loopT - 6.5) / 1.5;
    const settle = Math.abs(Math.sin(p * Math.PI * 3)) * (1 - p);
    headX = w * 0.34;
    headY = h * (0.5 - settle * 0.025);
    armRaise = 0.55;
  }

  // Rolling Chair (Violet neon tube)
  ctx.save();
  ctx.translate(chairX, h * 0.67);
  ctx.rotate(chairRot * 0.25);
  drawNeonStroke(ctx, "#8B5CF6", 3.4 * u, 0.9, trace, () => {
    ctx.moveTo(-w * 0.07, -h * 0.09);
    ctx.lineTo(-w * 0.07, h * 0.01);
    ctx.lineTo(w * 0.07, h * 0.01);
    ctx.moveTo(0, h * 0.01);
    ctx.lineTo(0, h * 0.08);
    ctx.moveTo(-w * 0.06, h * 0.08);
    ctx.lineTo(w * 0.06, h * 0.08);
  });
  ctx.restore();

  // Strictly FACELESS Neon Creator (Hot Pink #FF2E93)
  drawNeonStroke(ctx, "#FF2E93", 4.2 * u, 0.96, trace, () => {
    // Smooth faceless neon head (NO eyes/mouth)
    ctx.arc(headX, headY, w * 0.056, 0, Math.PI * 2);
    // Torso
    const shY = headY + w * 0.068;
    const hipX = headX - w * 0.03;
    const hipY = headY + h * 0.125;
    ctx.moveTo(headX, shY);
    ctx.lineTo(hipX, hipY);
    // Legs
    ctx.lineTo(hipX + w * 0.06, hipY + h * 0.055);
    ctx.lineTo(hipX + w * 0.06, hipY + h * 0.13);
    // Arms (lean desk -> raised high in celebration!)
    const lHandX = armRaise > 0.4 ? headX - w * 0.11 : headX + w * 0.08;
    const lHandY = armRaise > 0.4 ? headY - h * 0.09 * armRaise : shY + h * 0.045;
    const rHandX = armRaise > 0.4 ? headX + w * 0.1 : headX + w * 0.12;
    const rHandY = armRaise > 0.4 ? headY - h * 0.1 * armRaise : shY + h * 0.04;
    ctx.moveTo(headX, shY + h * 0.015);
    ctx.lineTo(lHandX, lHandY);
    ctx.moveTo(headX, shY + h * 0.015);
    ctx.lineTo(rHandX, rHandY);
  });

  // 7. Bursting Notification Bubbles & Hearts (3.2s - 8.0s)
  if (loopT >= 3.2) {
    const burstT = loopT - 3.2;
    const items = 7;
    for (let i = 0; i < items; i++) {
      const k = (burstT * 0.42 + i * 0.18) % 1;
      const hx = w * (0.2 + ((i * 37) % 66) / 100) + Math.sin(loopT * 2.5 + i) * (8 * u);
      const hy = loopT < 6.5
        ? h * 0.46 - k * h * 0.34
        : h * 0.12 + k * h * 0.56;
      const alpha = Math.sin(k * Math.PI) * 0.95;
      const isHeart = i % 2 === 0;
      const sz = (7 + (i % 3) * 2.5) * u;
      drawNeonStroke(
        ctx,
        isHeart ? "#FF2E93" : i % 3 === 0 ? "#00F0FF" : "#F59E0B",
        2.5 * u,
        Math.max(0.15, alpha),
        1,
        () => {
          if (isHeart) {
            ctx.moveTo(hx, hy + sz * 0.4);
            ctx.bezierCurveTo(hx - sz, hy - sz * 0.2, hx - sz * 0.5, hy - sz, hx, hy - sz * 0.3);
            ctx.bezierCurveTo(hx + sz * 0.5, hy - sz, hx + sz, hy - sz * 0.2, hx, hy + sz * 0.4);
          } else {
            ctx.roundRect(hx - sz * 0.9, hy - sz * 0.65, sz * 1.8, sz * 1.3, sz * 0.45);
          }
        }
      );
    }
  }
}

export function renderStyleShowcasePreview(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  style: VisualStyle,
  elapsedSec: number
): StyleShowcaseResult {
  if (style.id === "sobekan") {
    renderSobekanShowcase(ctx, w, h, elapsedSec);
    return { handled: true, durationSec: 8.0 };
  }
  if (style.id === "modern3d") {
    renderModern3dShowcase(ctx, w, h, elapsedSec);
    return { handled: true, durationSec: 8.0 };
  }
  if (style.id === "popart") {
    renderPopartShowcase(ctx, w, h, elapsedSec);
    return { handled: true, durationSec: 8.0 };
  }
  if (style.id === "scribble3d") {
    renderScribble3dShowcase(ctx, w, h, elapsedSec);
    return { handled: true, durationSec: 8.0 };
  }
  if (style.id === "papercut") {
    renderPapercutShowcase(ctx, w, h, elapsedSec);
    return { handled: true, durationSec: 8.0 };
  }
  if (style.id === "blueprint") {
    renderBlueprintShowcase(ctx, w, h, elapsedSec);
    return { handled: true, durationSec: 8.0 };
  }
  if (style.id === "uiweb") {
    renderUiwebShowcase(ctx, w, h, elapsedSec);
    return { handled: true, durationSec: 8.0 };
  }
  if (style.id === "futuristik") {
    renderFuturistikShowcase(ctx, w, h, elapsedSec);
    return { handled: true, durationSec: 8.0 };
  }
  if (style.id === "watercolor") {
    renderWatercolorShowcase(ctx, w, h, elapsedSec);
    return { handled: true, durationSec: 8.0 };
  }
  if (style.id === "editorial") {
    renderEditorialShowcase(ctx, w, h, elapsedSec);
    return { handled: true, durationSec: 8.0 };
  }
  if (style.id === "mangapop") {
    renderMangapopShowcase(ctx, w, h, elapsedSec);
    return { handled: true, durationSec: 8.0 };
  }
  if (style.id === "chalkboard") {
    renderChalkboardShowcase(ctx, w, h, elapsedSec);
    return { handled: true, durationSec: 8.0 };
  }
  if (style.id === "glassdark") {
    renderGlassdarkShowcase(ctx, w, h, elapsedSec);
    return { handled: true, durationSec: 8.0 };
  }
  if (style.id === "neobrutal") {
    renderNeobrutalShowcase(ctx, w, h, elapsedSec);
    return { handled: true, durationSec: 8.0 };
  }
  if (style.id === "oneline") {
    renderOnelineShowcase(ctx, w, h, elapsedSec);
    return { handled: true, durationSec: 8.0 };
  }
  if (style.id === "retro") {
    renderRetroShowcase(ctx, w, h, elapsedSec);
    return { handled: true, durationSec: 8.0 };
  }
  if (style.id === "ukiyoe") {
    renderUkiyoeShowcase(ctx, w, h, elapsedSec);
    return { handled: true, durationSec: 8.0 };
  }
  if (style.id === "celanime") {
    renderCelanimeShowcase(ctx, w, h, elapsedSec);
    return { handled: true, durationSec: 8.0 };
  }
  if (style.id === "pixelrpg") {
    renderPixelrpgShowcase(ctx, w, h, elapsedSec);
    return { handled: true, durationSec: 8.0 };
  }
  if (style.id === "minidoc") {
    renderMinidocShowcase(ctx, w, h, elapsedSec);
    return { handled: true, durationSec: 8.0 };
  }
  if (style.id === "sketchnote") {
    renderSketchnoteShowcase(ctx, w, h, elapsedSec);
    return { handled: true, durationSec: 8.0 };
  }
  if (style.id === "lightbox") {
    renderLightboxShowcase(ctx, w, h, elapsedSec);
    return { handled: true, durationSec: 8.0 };
  }
  if (style.id === "crayon") {
    renderCrayonShowcase(ctx, w, h, elapsedSec);
    return { handled: true, durationSec: 8.0 };
  }
  if (style.id === "rubberhose") {
    renderRubberhoseShowcase(ctx, w, h, elapsedSec);
    return { handled: true, durationSec: 8.0 };
  }
  if (style.id === "wayang") {
    renderWayangShowcase(ctx, w, h, elapsedSec);
    return { handled: true, durationSec: 8.0 };
  }
  if (style.id === "science_pixel" || style.pattern === "pixel_dither_lab") {
    renderSciencePixel180x320(ctx, w, h, elapsedSec);
    return { handled: true, durationSec: 8.0 };
  }
  if (style.id === "neon_line" || style.pattern === "neon_tubes") {
    renderNeonLineShowcase(ctx, w, h, elapsedSec);
    return { handled: true, durationSec: 8.0 };
  }
  if (style.id === "claymation") {
    renderClaymationShowcase(ctx, w, h, elapsedSec);
    return { handled: true, durationSec: 8.0 };
  }
  if (style.id === "mixed_collage" || style.pattern === "mixed_media_collage") {
    renderMixedCollageShowcase(ctx, w, h, elapsedSec);
    return { handled: true, durationSec: 8.0 };
  }
  if (style.id === "isometric_edu" || style.pattern === "isometric_edu_3d") {
    renderIsometricEduShowcase(ctx, w, h, elapsedSec);
    return { handled: true, durationSec: ISOMETRIC_DURATION_SEC };
  }
  if (style.id === "blocky_story" || style.pattern === "blocky_story_3d") {
    const dur = 6.0;
    const loopT = ((elapsedSec % dur) + dur) % dur;
    const ok = renderBlocky3dFrame(ctx, w, h, {
      scene: {
        id: "blocky-showcase",
        headline: "3D Blocky Story",
        narasi: "Cerita 3D blocky konsisten & ekspresif",
        visualCue: "",
        motionPreset: "kinetic_type",
        statValue: "",
        statLabel: "",
        bullets: [],
        photoIndex: -1,
        durationSec: dur,
      },
      sceneIndex: 0,
      progress: loopT / dur,
      globalTime: elapsedSec,
      style,
      accentColor: style.accentColor,
      director: {
        environment: "ruang_tamu",
        mood: "paper",
        camera: "orbit",
        speakingActorIndex: 0,
        actors: [
          {
            role: "hero",
            archetype: "cowok_modis",
            shirtColor: "#0EA5E9",
            pantsColor: "#1E293B",
            x: -0.72,
            z: 0.25,
            rotY: 0.55,
            action: loopT < 3.0 ? "bicara" : "kaget",
            expression: loopT < 3.0 ? "bicara" : "kaget",
            prop: "hp",
          },
          {
            role: "dino",
            archetype: "dino_kostum",
            shirtColor: "#22C55E",
            pantsColor: "#16A34A",
            x: 0.72,
            z: 0.05,
            rotY: -0.58,
            action: loopT < 3.0 ? "melambai" : "tertawa",
            expression: "senang",
          },
        ],
      },
    });
    if (ok) {
      // Subtle bottom gradient + crisp showcase badge
      const grad = ctx.createLinearGradient(0, h * 0.72, 0, h);
      grad.addColorStop(0, "rgba(15, 23, 42, 0)");
      grad.addColorStop(1, "rgba(15, 23, 42, 0.72)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, h * 0.72, w, h * 0.28);

      ctx.save();
      ctx.font = `800 ${Math.max(12, Math.round(w * 0.075))}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#0F172A";
      ctx.fillText("3D Blocky", w / 2 + 1.5, h * 0.87 + 1.5);
      ctx.fillStyle = "#FACC15";
      ctx.fillText("3D Blocky", w / 2, h * 0.87);
      ctx.restore();
    }
    return { handled: ok, durationSec: dur };
  }
  if (isCustomEngineStyle(style)) {
    return renderCustomStyleShowcase(ctx, w, h, style, elapsedSec);
  }
  return { handled: false, durationSec: 5.0 };
}

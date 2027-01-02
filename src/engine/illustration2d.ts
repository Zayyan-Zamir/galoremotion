import { CharacterPreset, Illustration2dId, SceneItem, SceneWordTiming, SubtitleStyle, VisualStyle } from "../types/motion";
import { BlockyDirectorInput, renderBlocky3dFrame } from "./blocky3dEngine";
import { CharacterPose, drawFacelessCharacter, inferCharacterPoseForScene } from "./characterRenderer";

export function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

export function easeOutCubic(t: number): number {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 3);
}

export function easeInOutCubic(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

export function easeOutBack(t: number): number {
  const x = clamp01(t);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

export function drawPaperPiece(
  ctx: CanvasRenderingContext2D,
  build: () => void,
  fill: string,
  edge?: string,
  shadowAlpha = 0.2
) {
  ctx.save();
  ctx.translate(3.5, 5);
  ctx.fillStyle = `rgba(40, 30, 18, ${shadowAlpha})`;
  build();
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = fill;
  build();
  ctx.fill();

  if (edge) {
    ctx.strokeStyle = edge;
    ctx.lineWidth = 2.5;
    ctx.lineJoin = "round";
    build();
    ctx.stroke();
  }
}

export function traceRippedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  seed = 1,
  jag = 5.5
) {
  ctx.beginPath();
  const n = 28;
  for (let i = 0; i < n; i++) {
    const u = i / n;
    const j = Math.sin(i * 12.9 + seed * 7.1) * jag;
    let px = x;
    let py = y;
    if (u < 0.25) {
      px = x + w * u * 4;
      py = y + j;
    } else if (u < 0.5) {
      px = x + w + j;
      py = y + h * (u - 0.25) * 4;
    } else if (u < 0.75) {
      px = x + w - w * (u - 0.5) * 4;
      py = y + h + j;
    } else {
      px = x + j;
      py = y + h - h * (u - 0.75) * 4;
    }
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

export function drawPaperFoldCrease(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  h: number
) {
  ctx.save();
  ctx.lineWidth = 2;
  ctx.strokeStyle = "rgba(255, 250, 235, 0.55)";
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.1, cy - h / 2 + 8);
  ctx.lineTo(cx + w * 0.06, cy + h / 2 - 8);
  ctx.stroke();

  ctx.strokeStyle = "rgba(60, 45, 25, 0.12)";
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.1 + 3, cy - h / 2 + 8);
  ctx.lineTo(cx + w * 0.06 + 3, cy + h / 2 - 8);
  ctx.stroke();

  ctx.fillStyle = "rgba(70, 55, 30, 0.12)";
  for (let i = 0; i < 12; i++) {
    ctx.fillRect(
      cx + Math.sin(i * 8.3) * w * 0.42,
      cy + Math.sin(i * 5.7 + 1) * h * 0.42,
      8 + (i % 3) * 4,
      2
    );
  }
  ctx.restore();
}

export function drawPaperStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string,
  points = 8
) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const a = (i / (points * 2)) * Math.PI * 2 - Math.PI / 2;
    const rad = i % 2 ? r * 0.44 : r;
    const px = x + Math.cos(a) * rad;
    const py = y + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawPaperLeaf(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  len: number,
  ang: number,
  color: string
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(len * 0.5, -len * 0.36, len, 0);
  ctx.quadraticCurveTo(len * 0.5, len * 0.36, 0, 0);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.45)";
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(3, 0);
  ctx.lineTo(len * 0.84, 0);
  ctx.stroke();
  ctx.restore();
}

export function drawPaperHeart(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string
) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y + r * 0.9);
  ctx.bezierCurveTo(x - r * 1.5, y - r * 0.1, x - r * 0.7, y - r * 1.1, x, y - r * 0.4);
  ctx.bezierCurveTo(x + r * 0.7, y - r * 1.1, x + r * 1.5, y - r * 0.1, x, y + r * 0.9);
  ctx.fill();
  ctx.restore();
}

export function drawLayeredDisc(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rings: [number, string][]
) {
  rings.forEach(([radius, fill]) => {
    drawPaperPiece(
      ctx,
      () => {
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
      },
      fill
    );
  });
}

export const ILLUSTRATION_2D_OPTIONS: { id: Illustration2dId; label: string }[] = [
  { id: "auto", label: "Otomatis Sesuai Topik" },
  { id: "cat_box", label: "Kucing & Kardus" },
  { id: "cozy_bed", label: "Kasur & Tag Harga" },
  { id: "note_question", label: "Catatan Tanda Tanya" },
  { id: "stress_corner", label: "Cemas & Petir Stres" },
  { id: "shield_wall", label: "Benteng Pelindung" },
  { id: "heat_warm", label: "Termometer & Hangat" },
  { id: "laptop_tabs", label: "Laptop & Tab Browser" },
  { id: "clock_timer", label: "Timer / 5 Menit" },
  { id: "coffee_steam", label: "Kopi / Minuman" },
  { id: "food_promo", label: "Kue / Kuliner UMKM" },
  { id: "chart_growth", label: "Grafik Naik & Target" },
  { id: "lightbulb_idea", label: "Lampu Ide & Solusi" },
  { id: "brain_focus", label: "Otak & Fokus Tenang" },
  { id: "phone_viral", label: "HP Konten & Likes" },
  { id: "money_save", label: "Uang & Hemat Biaya" },
  { id: "rocket_boost", label: "Roket Performa Cepat" },
  { id: "science_flask", label: "Fakta & Riset Sains" },
  { id: "megaphone_cta", label: "Megafon Ajakan / CTA" },
  { id: "heart_care", label: "Peduli & Kesehatan" },
  { id: "book_story", label: "Buku & Cerita" },
  { id: "none", label: "Tanpa Gambar 2D" },
];

export function inferIllustration2d(scene: SceneItem): Exclude<Illustration2dId, "auto"> {
  if (scene.illustration2d && scene.illustration2d !== "auto") {
    return scene.illustration2d;
  }

  const text = `${scene.headline || ""} ${scene.narasi || ""} ${scene.visualCue || ""} ${(scene.bullets || []).join(" ")}`.toLowerCase();

  if (/\b(kucing|kardus|kotak|box|meong)\b/.test(text)) {
    if (/\b(kasur|mahal|bantal|empuk)\b/.test(text)) return "cozy_bed";
    if (/\b(stres|takut|penakut|tegang|meringkuk)\b/.test(text)) return "stress_corner";
    if (/\b(aman|dinding|tertutup|angin|benteng|lindungi)\b/.test(text)) return "shield_wall";
    if (/\b(hangat|panas|suhu|dingin|kalor)\b/.test(text)) return "heat_warm";
    return "cat_box";
  }
  if (/\b(kasur|bantal|sofa|empuk)\b/.test(text)) return "cozy_bed";
  if (/\b(laptop|tab|browser|komputer|pc|lemot|kipas|ram|ekstensi)\b/.test(text)) return "laptop_tabs";
  if (/\b(kopi|espresso|latte|matcha|minuman|teh|es|boba|gelas)\b/.test(text)) return "coffee_steam";
  if (/\b(kue|pukis|roti|cokelat|keju|makan|bakso|pedas|kuliner|jajan|snack|cemilan)\b/.test(text)) return "food_promo";
  if (/\b(waktu|menit|detik|jam|pagi|sore|rutin|timer|jadwal|konsisten)\b/.test(text)) return "clock_timer";
  if (/\b(ilmiah|riset|penelitian|eksperimen|studi|sains|kimia)\b/.test(text)) return "science_flask";
  if (/\b(otak|overthinking|pikiran|fokus|mental|tenang|malas|psikologi)\b/.test(text)) return "brain_focus";
  if (/\b(stres|cemas|takut|panik|gagal|bahaya)\b/.test(text)) return "stress_corner";
  if (/\b(aman|lindungi|privasi|benteng|proteksi|tahan)\b/.test(text)) return "shield_wall";
  if (/\b(suhu|panas|hangat|dingin|cuaca|demam|api)\b/.test(text)) return "heat_warm";
  if (/\b(uang|harga|rp|ribu|juta|hemat|diskon|murah|mahal|cuan|untung|profit|modal)\b/.test(text)) return "money_save";
  if (/\b(naik|tumbuh|grafik|omzet|penjualan|persen|%|angka|statistik)\b/.test(text)) return "chart_growth";
  if (/\b(tiktok|reels|shorts|hp|video|viral|konten|rekam|upload)\b/.test(text)) return "phone_viral";
  if (/\b(cepat|ngebut|kilat|roket|mulai|langsung|boost)\b/.test(text)) return "rocket_boost";
  if (/\b(follow|subscribe|bagikan|share|klik|bio|whatsapp|pesan|order|simpan|komen)\b/.test(text)) return "megaphone_cta";
  if (/\b(sehat|jantung|sayang|cinta|peduli|bahagia|nyaman)\b/.test(text)) return "heart_care";
  if (/\b(cerita|buku|baca|artikel|naskah|tips|catatan|rahasia|kenapa)\b/.test(text)) {
    return /\?/.test(text) || /\bkenapa|alasan|ternyata\b/.test(text) ? "note_question" : "book_story";
  }
  if (/\?/.test(text)) return "note_question";
  return "lightbulb_idea";
}

function drawCrayonHatchOverlay(
  ctx: CanvasRenderingContext2D,
  build: () => void,
  inkColor: string,
  isDark: boolean
) {
  ctx.save();
  build();
  ctx.clip();
  ctx.strokeStyle = isDark ? "rgba(255,255,255,0.16)" : "rgba(15, 23, 42, 0.14)";
  ctx.lineWidth = 2.2;
  ctx.lineCap = "round";
  for (let d = -260; d <= 260; d += 9) {
    ctx.beginPath();
    ctx.moveTo(d, -160);
    ctx.lineTo(d + 180, 160);
    ctx.stroke();
  }
  ctx.restore();
}

function drawSoft3dSheenOverlay(
  ctx: CanvasRenderingContext2D,
  build: () => void
) {
  ctx.save();
  build();
  ctx.clip();
  const grad = ctx.createLinearGradient(-90, -90, 80, 90);
  grad.addColorStop(0, "rgba(255, 255, 255, 0.36)");
  grad.addColorStop(0.45, "rgba(255, 255, 255, 0.04)");
  grad.addColorStop(1, "rgba(15, 23, 42, 0.18)");
  ctx.fillStyle = grad;
  ctx.fillRect(-160, -160, 320, 320);
  ctx.restore();
}

function drawShapeWithStyle(
  ctx: CanvasRenderingContext2D,
  build: () => void,
  fill: string,
  style: VisualStyle,
  strokeOverride?: string
) {
  if (style.strokeStyle === "ripped_paper") {
    drawPaperPiece(ctx, build, fill, strokeOverride);
    return;
  }

  const isHatchStyle =
    style.id === "crayon" || style.id === "scribble3d" || style.pattern === "crayon_pastel";
  const isModern3d = style.pattern === "modern_3d_soft";
  const isHud = style.pattern === "hud_scan";
  const isNeonTubes = style.pattern === "neon_tubes";

  if (style.strokeStyle === "cutout_shadow") {
    ctx.save();
    ctx.shadowColor = style.isDark ? "rgba(0, 0, 0, 0.45)" : "rgba(35, 27, 22, 0.18)";
    ctx.shadowBlur = isModern3d ? 16 : 12;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = isModern3d ? 7 : 5;
    ctx.fillStyle = fill;
    build();
    ctx.fill();
    ctx.restore();

    if (isModern3d) {
      drawSoft3dSheenOverlay(ctx, build);
    }

    if (strokeOverride || isModern3d) {
      ctx.save();
      ctx.strokeStyle = strokeOverride || "rgba(255, 255, 255, 0.35)";
      ctx.lineWidth = 2;
      build();
      ctx.stroke();
      ctx.restore();
    }
    return;
  }

  ctx.save();
  if (style.strokeStyle === "brutalist_hard") {
    ctx.save();
    ctx.translate(4.5, 4.5);
    ctx.fillStyle = style.inkColor;
    build();
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = fill;
    build();
    ctx.fill();

    if (style.pattern === "popart_sunburst") {
      drawSoft3dSheenOverlay(ctx, build);
    }

    ctx.strokeStyle = strokeOverride || style.inkColor;
    ctx.lineWidth = 2.8;
    ctx.lineJoin = "round";
    build();
    ctx.stroke();
  } else if (style.strokeStyle === "neon_glow") {
    if (isNeonTubes) {
      const tubeColor = strokeOverride || fill;
      ctx.fillStyle = `${tubeColor}14`;
      build();
      ctx.fill();

      ctx.globalCompositeOperation = "lighter";
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.shadowColor = tubeColor;
      ctx.shadowBlur = 16;
      ctx.strokeStyle = tubeColor;
      ctx.lineWidth = 4.5;
      build();
      ctx.stroke();

      ctx.shadowBlur = 4;
      ctx.strokeStyle = "#FFFFFF";
      ctx.lineWidth = 1.7;
      build();
      ctx.stroke();
    } else {
      ctx.shadowColor = `${fill}99`;
      ctx.shadowBlur = isHud ? 18 : 14;
      ctx.fillStyle = fill;
      build();
      ctx.fill();
      ctx.shadowColor = "transparent";
      if (isHud) {
        drawSoft3dSheenOverlay(ctx, build);
      }
      ctx.strokeStyle = strokeOverride || (isHud ? "rgba(34, 211, 238, 0.72)" : "rgba(255,255,255,0.45)");
      ctx.lineWidth = isHud ? 2.2 : 1.8;
      build();
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = fill;
    build();
    ctx.fill();

    if (isHatchStyle) {
      drawCrayonHatchOverlay(ctx, build, style.inkColor, style.isDark);
      ctx.strokeStyle = strokeOverride || style.inkColor;
      ctx.lineWidth = 2.6;
      ctx.lineJoin = "round";
      build();
      ctx.stroke();
    } else if (strokeOverride) {
      ctx.strokeStyle = strokeOverride;
      ctx.lineWidth = 2;
      build();
      ctx.stroke();
    }
  }
  ctx.restore();
}

export function drawIllustration2d(
  ctx: CanvasRenderingContext2D,
  id: Exclude<Illustration2dId, "auto">,
  cx: number,
  cy: number,
  boxW: number,
  boxH: number,
  progress: number,
  t: number,
  style: VisualStyle,
  accent: string
) {
  if (id === "none") return;

  const size = Math.min(boxW, boxH);
  const scale = size / 240; // Canonical 240x240 space centered at (0,0)
  const enter = easeOutBack(clamp01(progress / 0.34));
  const p2 = easeInOutCubic(clamp01((progress - 0.18) / 0.5));
  const wave = (freq = 1.4, amp = 1) => Math.sin(t * freq) * amp;

  const NAVY = style.id === "sobekan" ? "#2D4468" : style.secondaryColor || "#2D4468";
  const ORANGE = style.id === "sobekan" ? "#E07A3F" : accent;
  const TEAL = style.id === "sobekan" ? "#4F9A98" : "#22C58B";
  const SAND = style.id === "sobekan" ? "#D4C8AE" : style.isDark ? "rgba(255,255,255,0.12)" : "#E7DEC8";
  const PAPER = style.id === "sobekan" ? "#FBF6E9" : style.surfaceColor;
  const GOLD = "#F2B04E";
  const INK = style.inkColor;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale * (0.85 + 0.15 * enter), scale * (0.85 + 0.15 * enter));
  ctx.globalAlpha *= clamp01(progress / 0.18);

  // Soft stage plate behind illustration matched to visual style
  if (style.strokeStyle === "ripped_paper") {
    ctx.save();
    ctx.rotate(wave(0.7, 0.015));
    drawPaperPiece(ctx, () => traceRippedRectPath(ctx, -108, -94, 216, 188, 17, 4), SAND, "rgba(255,250,235,0.6)", 0.16);
    drawPaperFoldCrease(ctx, 0, 0, 210, 182);
    ctx.restore();
  } else if (style.pattern === "modern_3d_soft") {
    ctx.save();
    const bgGlow = ctx.createRadialGradient(0, 4, 12, 0, 4, 108);
    bgGlow.addColorStop(0, `${accent}30`);
    bgGlow.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = bgGlow;
    ctx.beginPath();
    ctx.arc(0, 4, 108, 0, Math.PI * 2);
    ctx.fill();
    // Floating 3D soft accent orbs
    [
      { x: -86, y: -56 + wave(1.4, 5), r: 14, c: style.secondaryColor },
      { x: 88, y: 46 - wave(1.2, 5), r: 11, c: accent },
    ].forEach((orb) => {
      const og = ctx.createRadialGradient(orb.x - orb.r * 0.3, orb.y - orb.r * 0.3, 2, orb.x, orb.y, orb.r);
      og.addColorStop(0, "#FFFFFF");
      og.addColorStop(0.35, orb.c);
      og.addColorStop(1, "rgba(15, 23, 42, 0.4)");
      ctx.fillStyle = og;
      ctx.beginPath();
      ctx.arc(orb.x, orb.y, orb.r, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  } else if (style.pattern === "popart_sunburst") {
    ctx.save();
    ctx.translate(0, 4);
    ctx.rotate(t * 0.25);
    for (let i = 0; i < 12; i++) {
      ctx.rotate(Math.PI / 6);
      ctx.fillStyle = i % 2 === 0 ? `${accent}24` : `${style.secondaryColor}2E`;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-14, -104);
      ctx.lineTo(14, -104);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  } else if (style.pattern === "hud_scan") {
    ctx.save();
    ctx.strokeStyle = `${accent}55`;
    ctx.lineWidth = 2;
    ctx.setLineDash([12, 8]);
    ctx.rotate(t * 0.35);
    ctx.beginPath();
    ctx.arc(0, 4, 98, 0, Math.PI * 2);
    ctx.stroke();
    ctx.rotate(-t * 0.65);
    ctx.strokeStyle = `${style.secondaryColor}45`;
    ctx.setLineDash([5, 7]);
    ctx.beginPath();
    ctx.arc(0, 4, 82, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  } else {
    ctx.save();
    ctx.fillStyle = `${accent}16`;
    ctx.beginPath();
    ctx.arc(0, 4, 96, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  switch (id) {
    case "cat_box": {
      // Wooden plank
      drawShapeWithStyle(ctx, () => {
        ctx.beginPath();
        ctx.roundRect(-98, 62, 196, 18, 6);
      }, "#B88A58", style);

      ctx.save();
      ctx.rotate(wave(1.2, 0.018));
      // Box back interior & flap
      drawShapeWithStyle(ctx, () => {
        ctx.beginPath();
        ctx.roundRect(-62, -24, 124, 68, 8);
      }, "#7C5634", style);
      drawShapeWithStyle(ctx, () => {
        ctx.beginPath();
        ctx.moveTo(-62, -24);
        ctx.lineTo(-48, -48);
        ctx.lineTo(48, -48);
        ctx.lineTo(62, -24);
        ctx.closePath();
      }, "#A8794B", style);

      // Animated paper cat jumping into the box
      const jump = clamp01((progress - 0.15) / 0.45);
      const jumpX = (1 - jump) * -72;
      const jumpArc = -Math.sin(jump * Math.PI) * 58 + easeOutBack(clamp01((progress - 0.55) / 0.25)) * 16;
      ctx.save();
      ctx.translate(jumpX, -14 + jumpArc);
      ctx.rotate((1 - jump) * -0.4 + wave(1.8, 0.03));
      ctx.strokeStyle = NAVY;
      ctx.lineWidth = 7;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-18, 8);
      ctx.quadraticCurveTo(-36, -6, -30, -24);
      ctx.stroke();
      drawShapeWithStyle(ctx, () => {
        ctx.beginPath();
        ctx.ellipse(0, 6, 22, 16, 0, 0, Math.PI * 2);
        ctx.arc(12, -10, 14, 0, Math.PI * 2);
        ctx.moveTo(4, -20);
        ctx.lineTo(5, -34);
        ctx.lineTo(13, -22);
        ctx.moveTo(13, -22);
        ctx.lineTo(22, -33);
        ctx.lineTo(24, -18);
      }, NAVY, style);
      ctx.restore();

      // Box front & tape
      drawShapeWithStyle(ctx, () => {
        ctx.beginPath();
        ctx.roundRect(-66, -16, 132, 78, 9);
      }, "#C99663", style);
      drawShapeWithStyle(ctx, () => {
        ctx.beginPath();
        ctx.moveTo(-62, -16);
        ctx.lineTo(-54, 8);
        ctx.lineTo(54, 8);
        ctx.lineTo(62, -16);
        ctx.closePath();
      }, "#D8A876", style);
      ctx.fillStyle = PAPER;
      ctx.fillRect(-10, 8, 20, 54);
      ctx.restore();

      drawPaperStar(ctx, 84, -46, 14 * enter, GOLD);
      drawPaperLeaf(ctx, -88, 42, 38 * enter, -0.5, TEAL);
      break;
    }

    case "cozy_bed": {
      const bounce = wave(1.3, 3);
      ctx.save();
      ctx.translate(-24, 16 + bounce);
      drawShapeWithStyle(ctx, () => {
        ctx.beginPath();
        ctx.ellipse(0, 0, 64, 36, 0, 0, Math.PI * 2);
      }, ORANGE, style, PAPER);
      drawShapeWithStyle(ctx, () => {
        ctx.beginPath();
        ctx.ellipse(0, 2, 46, 22, 0, 0, Math.PI * 2);
      }, "#F4A574", style);
      drawShapeWithStyle(ctx, () => {
        ctx.beginPath();
        ctx.roundRect(-20, -10, 40, 18, 7);
      }, PAPER, style);
      ctx.restore();

      // Side box with cat ears peeking
      ctx.save();
      ctx.translate(68, 22);
      ctx.rotate(wave(1.1, 0.02));
      drawShapeWithStyle(ctx, () => {
        ctx.beginPath();
        ctx.arc(0, -24, 14, Math.PI, 0);
        ctx.moveTo(-13, -24);
        ctx.lineTo(-11, -39);
        ctx.lineTo(-3, -29);
        ctx.moveTo(3, -29);
        ctx.lineTo(11, -39);
        ctx.lineTo(13, -24);
      }, NAVY, style);
      drawShapeWithStyle(ctx, () => {
        ctx.beginPath();
        ctx.roundRect(-34, -20, 68, 52, 8);
      }, "#C99663", style);
      ctx.restore();

      // $$$ price tag
      ctx.save();
      ctx.translate(-34, -52);
      ctx.rotate(-0.12 + wave(1.5, 0.04));
      drawShapeWithStyle(ctx, () => {
        ctx.beginPath();
        ctx.moveTo(-34, -13);
        ctx.lineTo(22, -13);
        ctx.lineTo(34, 0);
        ctx.lineTo(22, 13);
        ctx.lineTo(-34, 13);
        ctx.closePath();
      }, NAVY, style);
      ctx.fillStyle = GOLD;
      ctx.font = `700 14px "Space Mono", monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("$$$", -4, 1);
      ctx.restore();
      break;
    }

    case "note_question": {
      drawLayeredDisc(ctx, 0, 4, [
        [76, SAND],
        [58, TEAL],
        [42, NAVY],
      ]);
      ctx.save();
      ctx.translate(wave(1.5, 5), -6 + wave(1.9, 4));
      ctx.rotate(-0.06 + wave(1.2, 0.04));
      drawShapeWithStyle(ctx, () => {
        ctx.beginPath();
        ctx.roundRect(-42, -52, 84, 104, 8);
      }, PAPER, style);
      drawShapeWithStyle(ctx, () => {
        ctx.beginPath();
        ctx.rect(-18, -58, 36, 12);
      }, TEAL, style);
      ctx.fillStyle = ORANGE;
      ctx.font = `700 66px "Space Mono", monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("?", 0, 4);
      ctx.restore();
      drawPaperStar(ctx, -78, -52, 14 * p2, GOLD);
      drawPaperStar(ctx, 76, -42, 16 * enter, ORANGE);
      break;
    }

    case "stress_corner": {
      const shiver = Math.sin(t * 28) * 2.5;
      drawShapeWithStyle(ctx, () => {
        ctx.beginPath();
        ctx.roundRect(-78, -64, 156, 132, 12);
      }, "#A8794B", style);
      ctx.fillStyle = "#3C2E26";
      ctx.fillRect(-64, -50, 128, 104);
      ctx.strokeStyle = "#261D18";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-14, -50);
      ctx.lineTo(-14, 18);
      ctx.lineTo(-64, 54);
      ctx.moveTo(-14, 18);
      ctx.lineTo(64, 54);
      ctx.stroke();

      // Curled silhouette
      ctx.save();
      ctx.translate(-12 + shiver, 24);
      drawShapeWithStyle(ctx, () => {
        ctx.beginPath();
        ctx.ellipse(0, 6, 22, 15, 0, 0, Math.PI * 2);
        ctx.arc(-14, -6, 12, 0, Math.PI * 2);
      }, PAPER, style);
      ctx.restore();

      // Zigzag zaps
      ctx.save();
      ctx.translate(-28 + shiver * 0.6, -24);
      ctx.strokeStyle = ORANGE;
      ctx.lineWidth = 3.5;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-10, 6);
      ctx.lineTo(-2, -10);
      ctx.lineTo(6, 4);
      ctx.lineTo(14, -12);
      ctx.stroke();
      ctx.restore();

      ctx.save();
      ctx.translate(28 - shiver * 0.6, -26);
      ctx.strokeStyle = GOLD;
      ctx.lineWidth = 3.5;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-8, -10);
      ctx.lineTo(-2, 6);
      ctx.lineTo(6, -8);
      ctx.lineTo(14, 8);
      ctx.stroke();
      ctx.restore();
      break;
    }

    case "shield_wall": {
      const wind = wave(2.5, 4);
      ctx.strokeStyle = TEAL;
      ctx.lineWidth = 3.5;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-98, -22 + wind);
      ctx.quadraticCurveTo(-76, -30 + wind, -58, -18 + wind);
      ctx.moveTo(98, -14 - wind);
      ctx.quadraticCurveTo(76, -22 - wind, 58, -10 - wind);
      ctx.stroke();

      // Protective shield / walls
      drawShapeWithStyle(ctx, () => {
        ctx.beginPath();
        ctx.moveTo(0, -64);
        ctx.lineTo(54, -40);
        ctx.quadraticCurveTo(50, 26, 0, 62);
        ctx.quadraticCurveTo(-50, 26, -54, -40);
        ctx.closePath();
      }, NAVY, style, PAPER);

      drawShapeWithStyle(ctx, () => {
        ctx.beginPath();
        ctx.moveTo(0, -44);
        ctx.lineTo(36, -28);
        ctx.quadraticCurveTo(33, 16, 0, 42);
        ctx.quadraticCurveTo(-33, 16, -36, -28);
        ctx.closePath();
      }, TEAL, style);

      // Checkmark
      ctx.strokeStyle = PAPER;
      ctx.lineWidth = 5.5;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(-16, 0);
      ctx.lineTo(-4, 12);
      ctx.lineTo(18, -12);
      ctx.stroke();
      break;
    }

    case "heat_warm": {
      // Warm glow rings
      ctx.fillStyle = `${ORANGE}28`;
      ctx.beginPath();
      ctx.arc(0, 6, 62 + wave(2, 4), 0, Math.PI * 2);
      ctx.fill();

      // Thermometer body
      drawShapeWithStyle(ctx, () => {
        ctx.beginPath();
        ctx.roundRect(-16, -64, 32, 92, 16);
        ctx.arc(0, 36, 26, 0, Math.PI * 2);
      }, PAPER, style, INK);

      const level = 0.25 + 0.65 * p2;
      ctx.fillStyle = ORANGE;
      ctx.beginPath();
      ctx.arc(0, 36, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.roundRect(-7, 24 - level * 70, 14, level * 70 + 14, 7);
      ctx.fill();

      // Rising heat waves
      [-48, 48].forEach((wx, idx) => {
        ctx.strokeStyle = idx === 0 ? ORANGE : GOLD;
        ctx.lineWidth = 3.5;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(wx, 24);
        ctx.quadraticCurveTo(wx - 10, 4, wx + 6, -16 + wave(2.4, 3));
        ctx.quadraticCurveTo(wx + 16, -34, wx, -52);
        ctx.stroke();
      });
      break;
    }

    case "laptop_tabs": {
      // Laptop screen
      drawShapeWithStyle(ctx, () => {
        ctx.beginPath();
        ctx.roundRect(-72, -52, 144, 88, 10);
      }, NAVY, style, PAPER);
      ctx.fillStyle = PAPER;
      ctx.fillRect(-62, -42, 124, 68);

      // Stacked tabs sliding neat
      const collapse = p2;
      for (let i = 0; i < 3; i++) {
        const tx = -48 + i * (18 * (1 - collapse * 0.65));
        const ty = -30 + i * (12 * (1 - collapse * 0.5));
        drawShapeWithStyle(ctx, () => {
          ctx.beginPath();
          ctx.roundRect(tx, ty, 64, 24, 5);
        }, i === 2 ? TEAL : i === 1 ? ORANGE : SAND, style);
      }

      // Laptop base
      drawShapeWithStyle(ctx, () => {
        ctx.beginPath();
        ctx.moveTo(-84, 40);
        ctx.lineTo(84, 40);
        ctx.lineTo(96, 56);
        ctx.lineTo(-96, 56);
        ctx.closePath();
      }, SAND, style, INK);

      // Clean checkmark badge
      drawShapeWithStyle(ctx, () => {
        ctx.beginPath();
        ctx.arc(54, -44, 17 * enter, 0, Math.PI * 2);
      }, TEAL, style, PAPER);
      ctx.strokeStyle = PAPER;
      ctx.lineWidth = 3.5;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(47, -44);
      ctx.lineTo(52, -39);
      ctx.lineTo(62, -49);
      ctx.stroke();
      break;
    }

    case "clock_timer": {
      drawShapeWithStyle(ctx, () => {
        ctx.beginPath();
        ctx.roundRect(-14, -78, 28, 12, 4);
      }, ORANGE, style);
      drawShapeWithStyle(ctx, () => {
        ctx.beginPath();
        ctx.arc(0, 4, 62, 0, Math.PI * 2);
      }, PAPER, style, NAVY);

      // Progress sweep arc
      ctx.strokeStyle = ORANGE;
      ctx.lineWidth = 9;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(0, 4, 46, -Math.PI / 2, -Math.PI / 2 + Math.PI * 1.45 * p2);
      ctx.stroke();

      // Hands
      const handAng = -Math.PI / 2 + Math.PI * 1.45 * p2;
      ctx.strokeStyle = NAVY;
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(0, 4);
      ctx.lineTo(Math.cos(handAng) * 32, 4 + Math.sin(handAng) * 32);
      ctx.stroke();

      ctx.fillStyle = ORANGE;
      ctx.beginPath();
      ctx.arc(0, 4, 6, 0, Math.PI * 2);
      ctx.fill();
      drawPaperStar(ctx, 68, -46, 13 * enter, GOLD);
      break;
    }

    case "coffee_steam": {
      // Saucer
      drawShapeWithStyle(ctx, () => {
        ctx.beginPath();
        ctx.ellipse(0, 56, 62, 12, 0, 0, Math.PI * 2);
      }, SAND, style);
      // Cup handle
      ctx.strokeStyle = NAVY;
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.arc(42, 14, 18, -Math.PI * 0.45, Math.PI * 0.45);
      ctx.stroke();
      // Cup body
      drawShapeWithStyle(ctx, () => {
        ctx.beginPath();
        ctx.moveTo(-42, -16);
        ctx.lineTo(42, -16);
        ctx.quadraticCurveTo(36, 52, 0, 52);
        ctx.quadraticCurveTo(-36, 52, -42, -16);
        ctx.closePath();
      }, PAPER, style, NAVY);
      // Coffee top
      ctx.fillStyle = "#8C4F28";
      ctx.beginPath();
      ctx.ellipse(0, -16, 38, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      // Steam waves
      [-16, 0, 16].forEach((sx, i) => {
        ctx.strokeStyle = ORANGE;
        ctx.lineWidth = 3.2;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(sx, -30);
        ctx.quadraticCurveTo(sx - 8, -46 + wave(2.2 + i * 0.3, 3), sx + 6, -64);
        ctx.stroke();
      });
      break;
    }

    case "food_promo": {
      // Plate
      drawShapeWithStyle(ctx, () => {
        ctx.beginPath();
        ctx.ellipse(0, 46, 76, 16, 0, 0, Math.PI * 2);
      }, PAPER, style, SAND);
      // Warm cake/pastry stack
      drawShapeWithStyle(ctx, () => {
        ctx.beginPath();
        ctx.roundRect(-52, 2, 104, 42, 14);
      }, GOLD, style);
      // Choco frosting wave
      drawShapeWithStyle(ctx, () => {
        ctx.beginPath();
        ctx.moveTo(-54, 10);
        ctx.quadraticCurveTo(-50, -16, 0, -16);
        ctx.quadraticCurveTo(50, -16, 54, 10);
        ctx.quadraticCurveTo(30, 22, 18, 12);
        ctx.quadraticCurveTo(0, 24, -18, 12);
        ctx.quadraticCurveTo(-36, 22, -54, 10);
        ctx.closePath();
      }, "#7C4527", style);

      // Promo star badge
      ctx.save();
      ctx.translate(58, -40);
      ctx.rotate(wave(1.5, 0.08));
      drawPaperStar(ctx, 0, 0, 24 * enter, ORANGE, 9);
      ctx.fillStyle = "#FFFFFF";
      ctx.font = `800 13px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("HOT", 0, 1);
      ctx.restore();
      break;
    }

    case "chart_growth": {
      // Axis
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.5;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-72, -58);
      ctx.lineTo(-72, 54);
      ctx.lineTo(76, 54);
      ctx.stroke();

      const bars = [
        { x: -50, h: 42, c: SAND },
        { x: -12, h: 72, c: TEAL },
        { x: 26, h: 102, c: ORANGE },
      ];
      bars.forEach((b, i) => {
        const bh = b.h * easeOutBack(clamp01((progress - i * 0.1) / 0.35));
        drawShapeWithStyle(ctx, () => {
          ctx.beginPath();
          ctx.roundRect(b.x, 52 - bh, 28, Math.max(4, bh), 6);
        }, b.c, style);
      });

      // Upward trend arrow
      ctx.strokeStyle = NAVY;
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(-52, 16);
      ctx.quadraticCurveTo(-4, -10, 56, -54);
      ctx.stroke();
      drawPaperStar(ctx, 64, -58, 14 * p2, GOLD);
      break;
    }

    case "lightbulb_idea": {
      ctx.fillStyle = `${GOLD}36`;
      ctx.beginPath();
      ctx.arc(0, -14, 58 + wave(2.2, 4), 0, Math.PI * 2);
      ctx.fill();

      drawShapeWithStyle(ctx, () => {
        ctx.beginPath();
        ctx.arc(0, -16, 40, Math.PI * 0.78, Math.PI * 2.22);
        ctx.lineTo(18, 34);
        ctx.lineTo(-18, 34);
        ctx.closePath();
      }, GOLD, style, PAPER);

      drawShapeWithStyle(ctx, () => {
        ctx.beginPath();
        ctx.roundRect(-16, 36, 32, 18, 6);
      }, NAVY, style);

      // Rays
      ctx.strokeStyle = ORANGE;
      ctx.lineWidth = 3.5;
      ctx.lineCap = "round";
      for (let i = 0; i < 6; i++) {
        const a = -Math.PI * 0.85 + (i / 5) * Math.PI * 0.7;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 52, -16 + Math.sin(a) * 52);
        ctx.lineTo(Math.cos(a) * (64 + 6 * p2), -16 + Math.sin(a) * (64 + 6 * p2));
        ctx.stroke();
      }
      break;
    }

    case "brain_focus": {
      drawLayeredDisc(ctx, 0, 2, [
        [68, SAND],
        [48, TEAL],
      ]);
      drawShapeWithStyle(ctx, () => {
        ctx.beginPath();
        ctx.ellipse(-16, 0, 28, 34, -0.15, 0, Math.PI * 2);
        ctx.ellipse(16, 0, 28, 34, 0.15, 0, Math.PI * 2);
      }, PAPER, style, NAVY);
      ctx.strokeStyle = ORANGE;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(-16, -6, 12, 0.4, Math.PI * 1.4);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(16, 4, 12, -0.5, Math.PI * 0.9);
      ctx.stroke();
      drawPaperStar(ctx, 64, -46, 14 * enter, GOLD);
      drawPaperLeaf(ctx, -68, 46, 32 * enter, -0.6, ORANGE);
      break;
    }

    case "phone_viral": {
      drawShapeWithStyle(ctx, () => {
        ctx.beginPath();
        ctx.roundRect(-42, -68, 84, 136, 14);
      }, NAVY, style, PAPER);
      ctx.fillStyle = PAPER;
      ctx.beginPath();
      ctx.roundRect(-34, -54, 68, 108, 9);
      ctx.fill();

      // Play circle
      drawShapeWithStyle(ctx, () => {
        ctx.beginPath();
        ctx.arc(0, -2, 22, 0, Math.PI * 2);
      }, ORANGE, style);
      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath();
      ctx.moveTo(-6, -11);
      ctx.lineTo(12, -2);
      ctx.lineTo(-6, 7);
      ctx.closePath();
      ctx.fill();

      // Floating hearts
      drawPaperHeart(ctx, 56, -24 + wave(2.2, 6), 13 * enter, ORANGE);
      drawPaperHeart(ctx, -56, 18 - wave(2, 5), 11 * p2, TEAL);
      drawPaperStar(ctx, 52, 34, 12 * enter, GOLD);
      break;
    }

    case "money_save": {
      // Wallet / banknote base
      drawShapeWithStyle(ctx, () => {
        ctx.beginPath();
        ctx.roundRect(-66, -12, 132, 74, 14);
      }, TEAL, style, PAPER);
      drawShapeWithStyle(ctx, () => {
        ctx.beginPath();
        ctx.roundRect(14, 12, 56, 26, 8);
      }, NAVY, style);

      // Rising gold coins
      [-26, 4, 34].forEach((cxCoin, idx) => {
        const dropY = -36 + idx * 6 + wave(1.8 + idx * 0.4, 4);
        drawShapeWithStyle(ctx, () => {
          ctx.beginPath();
          ctx.arc(cxCoin, dropY, 17, 0, Math.PI * 2);
        }, GOLD, style, PAPER);
        ctx.fillStyle = NAVY;
        ctx.font = `800 13px "Space Mono", monospace`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("$", cxCoin, dropY + 1);
      });
      break;
    }

    case "rocket_boost": {
      ctx.save();
      ctx.rotate(-0.45);
      ctx.translate(0, wave(3, 3));
      // Flame
      ctx.fillStyle = GOLD;
      ctx.beginPath();
      ctx.moveTo(-12, 38);
      ctx.lineTo(0, 68 + wave(8, 6));
      ctx.lineTo(12, 38);
      ctx.closePath();
      ctx.fill();

      // Fins
      drawShapeWithStyle(ctx, () => {
        ctx.beginPath();
        ctx.moveTo(-22, 14);
        ctx.lineTo(-40, 42);
        ctx.lineTo(-14, 36);
        ctx.closePath();
        ctx.moveTo(22, 14);
        ctx.lineTo(40, 42);
        ctx.lineTo(14, 36);
        ctx.closePath();
      }, ORANGE, style);

      // Body
      drawShapeWithStyle(ctx, () => {
        ctx.beginPath();
        ctx.moveTo(0, -64);
        ctx.quadraticCurveTo(30, -24, 22, 38);
        ctx.lineTo(-22, 38);
        ctx.quadraticCurveTo(-30, -24, 0, -64);
        ctx.closePath();
      }, PAPER, style, NAVY);

      drawShapeWithStyle(ctx, () => {
        ctx.beginPath();
        ctx.arc(0, -10, 12, 0, Math.PI * 2);
      }, TEAL, style);
      ctx.restore();
      drawPaperStar(ctx, -68, -42, 12 * enter, GOLD);
      drawPaperStar(ctx, 68, 36, 14 * p2, ORANGE);
      break;
    }

    case "science_flask": {
      drawShapeWithStyle(ctx, () => {
        ctx.beginPath();
        ctx.moveTo(-16, -62);
        ctx.lineTo(16, -62);
        ctx.lineTo(16, -24);
        ctx.lineTo(54, 48);
        ctx.quadraticCurveTo(58, 60, 42, 60);
        ctx.lineTo(-42, 60);
        ctx.quadraticCurveTo(-58, 60, -54, 48);
        ctx.lineTo(-16, -24);
        ctx.closePath();
      }, PAPER, style, NAVY);

      // Liquid inside
      ctx.fillStyle = TEAL;
      ctx.beginPath();
      ctx.moveTo(-28, 12);
      ctx.lineTo(28, 12);
      ctx.lineTo(48, 52);
      ctx.lineTo(-48, 52);
      ctx.closePath();
      ctx.fill();

      // Bubbles
      [-14, 6, 18].forEach((bx, idx) => {
        const by = 28 - ((t * 28 + idx * 24) % 48);
        ctx.fillStyle = idx === 1 ? ORANGE : PAPER;
        ctx.beginPath();
        ctx.arc(bx, by, 5 + (idx % 2) * 2, 0, Math.PI * 2);
        ctx.fill();
      });
      drawPaperStar(ctx, 64, -44, 14 * enter, GOLD);
      break;
    }

    case "megaphone_cta": {
      ctx.save();
      ctx.rotate(-0.18 + wave(1.8, 0.04));
      drawShapeWithStyle(ctx, () => {
        ctx.beginPath();
        ctx.roundRect(-52, 8, 16, 36, 6);
      }, NAVY, style);
      drawShapeWithStyle(ctx, () => {
        ctx.beginPath();
        ctx.moveTo(-58, -14);
        ctx.lineTo(30, -48);
        ctx.lineTo(30, 34);
        ctx.lineTo(-58, 8);
        ctx.closePath();
      }, ORANGE, style, PAPER);
      ctx.restore();

      // Sound waves
      [1, 2].forEach((ring) => {
        ctx.strokeStyle = ring === 1 ? TEAL : GOLD;
        ctx.lineWidth = 4;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.arc(36, -12, 22 * ring + wave(3, 3), -0.7, 0.7);
        ctx.stroke();
      });
      drawPaperHeart(ctx, 64, -50, 14 * enter, ORANGE);
      break;
    }

    case "heart_care": {
      const pulse = 1 + Math.abs(Math.sin(t * 2.5)) * 0.08;
      ctx.save();
      ctx.scale(pulse, pulse);
      drawPaperHeart(ctx, 0, -6, 52, ORANGE);
      drawPaperHeart(ctx, 0, -4, 30, PAPER);
      ctx.restore();
      drawPaperLeaf(ctx, -78, 34, 42 * enter, -0.45, TEAL);
      drawPaperLeaf(ctx, 78, 34, 42 * enter, -2.65, TEAL);
      drawPaperStar(ctx, 58, -50, 14 * p2, GOLD);
      break;
    }

    case "book_story":
    default: {
      drawShapeWithStyle(ctx, () => {
        ctx.beginPath();
        ctx.roundRect(-74, -42, 72, 92, 8);
        ctx.roundRect(2, -42, 72, 92, 8);
      }, PAPER, style, NAVY);
      ctx.strokeStyle = ORANGE;
      ctx.lineWidth = 3;
      [-20, 0, 20].forEach((ly) => {
        ctx.beginPath();
        ctx.moveTo(-56, ly);
        ctx.lineTo(-16, ly);
        ctx.moveTo(18, ly);
        ctx.lineTo(58, ly);
        ctx.stroke();
      });
      drawPaperStar(ctx, 64, -52, 15 * enter, GOLD);
      drawPaperLeaf(ctx, -78, 46, 36 * enter, -0.5, TEAL);
      break;
    }
  }

  ctx.restore();
}

// ---------- Hardened Sandboxed Custom 2D Scene Code Runner ----------

const FORBIDDEN_CODE_PATTERN =
  /\b(window|document|globalThis|fetch|XMLHttpRequest|WebSocket|EventSource|localStorage|sessionStorage|indexedDB|eval|Function|constructor|__proto__|prototype|import|require|Worker|SharedWorker|ServiceWorker|setTimeout|setInterval|requestAnimationFrame|HTMLElement|getImageData|putImageData)\b|Math\.random|\bnew\s+(?:Image|Audio)\b/;

type CompiledRunner = (
  ctx: CanvasRenderingContext2D,
  s: Record<string, unknown>,
  __W: number,
  __H: number,
  __PALETTE: Record<string, string>,
  // Shadowed undefined globals to isolate scene execution
  window?: undefined,
  document?: undefined,
  globalThis?: undefined,
  self?: undefined,
  fetch?: undefined,
  localStorage?: undefined,
  sessionStorage?: undefined,
  Function?: undefined
) => void;

const compiledRunnerCache = new Map<string, CompiledRunner | null>();

function stripCommentsForSecurityCheck(code: string): string {
  return code
    .replace(/\/\/[^\n]*/g, " ")
    .replace(/\/\*[\s\S]*?\*\//g, " ");
}

export function isCustomCodeSafe(code: string): boolean {
  if (!code || typeof code !== "string") return false;
  if (code.length > 60000) return false;
  const cleaned = stripCommentsForSecurityCheck(code);
  if (FORBIDDEN_CODE_PATTERN.test(cleaned)) return false;
  return true;
}

export function isAdvancedSceneCode(code?: string): boolean {
  if (!code || typeof code !== "string") return false;
  const lines = code.split(/\r?\n/).slice(0, 6);
  return lines.some((l) => /^\s*\/\/\s*@advanced\b/.test(l));
}

function cleanWordToken(w: string): string {
  return w.toLowerCase().replace(/[^a-z0-9\u0600-\u06ff]+/gi, "");
}

export function computeSceneWordTimings(scene: SceneItem, forceRecompute = false): SceneWordTiming[] {
  const dur = Math.max(0.5, Number(scene.durationSec) || 4);
  const rawText = (scene.narasi || scene.headline || "")
    .replace(/\((?:mendesah|tertawa|berbisik|sedih|batuk|marah|ngos-ngosan|jeda)\)/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!rawText) return [];

  const tokens = rawText.split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return [];

  if (!forceRecompute && Array.isArray(scene.wordTimings) && scene.wordTimings.length === tokens.length) {
    const lastEnd = Number(scene.wordTimings[scene.wordTimings.length - 1]?.end) || 0;
    const isValid =
      lastEnd > 0.2 &&
      lastEnd <= dur + 0.35 &&
      scene.wordTimings.every((wt, i) => Number.isFinite(Number(wt.at)) && Number.isFinite(Number(wt.end)) && (i === 0 || Number(wt.at) >= Number(scene.wordTimings![i - 1].at) - 0.05));
    if (isValid) {
      return scene.wordTimings.map((wt) => ({
        text: wt.text,
        at: Number(wt.at),
        end: Number(wt.end),
        key: Boolean(wt.key),
      }));
    }
  }

  const emphSet = new Set(
    (scene.emphasis || "")
      .split(/\s+/)
      .map(cleanWordToken)
      .filter(Boolean)
  );

  const FAST_ID_WORDS = new Set([
    "di", "ke", "ya", "si", "yang", "yg", "dan", "ini", "itu", "tapi", "tp",
    "kalau", "kalo", "kl", "jadi", "gue", "gw", "aku", "lu", "lo", "gak", "ga",
    "ada", "nya", "lah", "deh", "kan", "sih", "dong", "tuh", "nih", "kok", "pun",
    "aja", "juga", "jg", "dari", "dr", "se", "ku", "mu", "dah", "udah",
  ]);
  const weights = tokens.map((tok) => {
    const clean = cleanWordToken(tok);
    const vowelGroups = clean.match(/[aiueo]+/gi);
    let base = /^\d+$/.test(clean)
      ? Math.min(8, Math.max(1.6, clean.length * 1.45))
      : vowelGroups
        ? Math.max(1, vowelGroups.length)
        : Math.max(1, clean.length / 2.5);
    if (FAST_ID_WORDS.has(clean)) {
      base = Math.max(0.55, base * 0.72);
    }
    const pause = /[,;:]/.test(tok) ? 0.65 : /[.!?]/.test(tok) ? 1.05 : 0;
    return base + pause;
  });
  const totalWeight = weights.reduce((a, b) => a + b, 0) || 1;
  const startOffset = Math.min(0.03, dur * 0.01);
  const endLimit = Math.max(startOffset + 0.25, dur - Math.min(0.06, dur * 0.02));
  const usableSpan = endLimit - startOffset;

  let cursor = startOffset;
  return tokens.map((text, idx) => {
    const share = (weights[idx] / totalWeight) * usableSpan;
    const at = Number(cursor.toFixed(3));
    cursor += share;
    const end = Number(Math.min(dur, Math.max(at + 0.03, cursor)).toFixed(3));
    const clean = cleanWordToken(text);
    const key = clean.length > 0 && emphSet.has(clean);
    return { text, at, end, key };
  });
}

function unwrapCustomSceneBody(code: string): string {
  const trimmed = code.trim();
  // Strip optional leading // comments so we can inspect wrapper
  const lines = trimmed.split(/\r?\n/);
  let firstNonComment = 0;
  while (firstNonComment < lines.length && (/^\s*$/.test(lines[firstNonComment]) || /^\s*\/\//.test(lines[firstNonComment]))) {
    firstNonComment++;
  }
  const rest = lines.slice(firstNonComment).join("\n").trim();
  const fnMatch = rest.match(/^(?:function(?:\s+[a-zA-Z0-9_$]+)?\s*\(\s*s\s*(?:,\s*ctx\s*)?\)\s*\{|\(\s*s\s*(?:,\s*ctx\s*)?\)\s*=>\s*\{)([\s\S]*)\}\s*;?\s*$/);
  if (fnMatch) {
    return fnMatch[1];
  }
  return trimmed;
}

function getCompiledRunner(code: string): CompiledRunner | null {
  if (compiledRunnerCache.has(code)) {
    return compiledRunnerCache.get(code) ?? null;
  }
  if (!isCustomCodeSafe(code)) {
    compiledRunnerCache.set(code, null);
    return null;
  }
  const body = unwrapCustomSceneBody(code);
  try {
    const fn = new Function(
      "ctx",
      "s",
      "__W",
      "__H",
      "__PALETTE",
      "window",
      "document",
      "globalThis",
      "self",
      "fetch",
      "localStorage",
      "sessionStorage",
      "Function",
      `"use strict";\nconst W = __W, H = __H, PALETTE = __PALETTE;\nreturn (function(){\n${body}\n})();`
    ) as CompiledRunner;
    compiledRunnerCache.set(code, fn);
    return fn;
  } catch {
    compiledRunnerCache.set(code, null);
    return null;
  }
}

export interface RunCustomSceneOptions {
  scene?: SceneItem;
  allScenes?: SceneItem[];
  subtitleStyle?: SubtitleStyle;
  subtitleScale?: number;
  hideCaption?: boolean;
  character?: CharacterPreset;
  sceneIndex?: number;
  loadedImages?: Map<string, HTMLImageElement>;
  photoUrls?: string[];
  onPhotoDrawn?: () => void;
}

export function runCustomSceneCode(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  code: string,
  sceneProgress: number,
  durationSec: number,
  style: VisualStyle,
  accent: string,
  options?: RunCustomSceneOptions
): boolean {
  const fn = getCompiledRunner(code);
  if (!fn) return false;

  const dur = Math.max(1, durationSec || 4);
  const p = clamp01(sceneProgress);
  const t = p * dur;

  const rand = (seed = 0): number => {
    const n = Number.isFinite(seed) ? (Number.isInteger(seed) ? seed : Math.round(seed * 10007)) : 0;
    let a = (n + 0x6d2b79f5) | 0;
    a = Math.imul(a ^ (a >>> 15), a | 1);
    a ^= a + Math.imul(a ^ (a >>> 7), a | 61);
    return ((a ^ (a >>> 14)) >>> 0) / 4294967296;
  };

  const spring = (startSec = 0, preset: "smooth" | "snappy" | "bouncy" | "heavy" = "smooth"): number => {
    const dt = t - startSec;
    if (dt <= 0) return 0;
    if (dt >= 1.8) return 1;
    const params =
      preset === "snappy"
        ? { d: 10, w: 18 }
        : preset === "bouncy"
          ? { d: 5.5, w: 16 }
          : preset === "heavy"
            ? { d: 7, w: 9.5 }
            : { d: 11, w: 12 };
    const val =
      1 -
      Math.exp(-params.d * dt) *
        (Math.cos(params.w * dt) + (params.d / params.w) * Math.sin(params.w * dt));
    return Math.max(0, Math.min(1.35, val));
  };

  const sceneForCaption = options?.scene;
  const subOff = options?.hideCaption || options?.subtitleStyle === "off";
  const words = sceneForCaption && !subOff ? computeSceneWordTimings(sceneForCaption) : [];
  const subScale = Math.max(0.7, Math.min(1.4, options?.subtitleScale ?? 1));
  const cleanCaptionText = subOff
    ? ""
    : (sceneForCaption?.narasi || sceneForCaption?.headline || "")
        .replace(/\((?:mendesah|tertawa|berbisik|sedih|batuk|marah|ngos-ngosan|jeda)\)/gi, " ")
        .replace(/\s+/g, " ")
        .trim();

  const wrapSentenceLines = (text: string, maxChars = 34): string[] => {
    const rawWords = text.trim().split(/\s+/).filter(Boolean);
    if (rawWords.length <= 1) return rawWords;
    const res: string[] = [];
    let cur = "";
    for (const w of rawWords) {
      const test = cur ? `${cur} ${w}` : w;
      if (test.length > maxChars && cur) {
        res.push(cur);
        cur = w;
      } else {
        cur = test;
      }
    }
    if (cur) res.push(cur);
    return res;
  };

  const captionLines = cleanCaptionText ? wrapSentenceLines(cleanCaptionText, 34) : [];

  const caption = {
    text: subOff ? "" : cleanCaptionText,
    lines: subOff ? [] : captionLines,
    words,
    size: subOff ? 0 : Math.round(29 * subScale),
    maxWidth: 600,
  };

  const activeCharacter = options?.character;
  const explicitScenePose =
    sceneForCaption?.characterPose && sceneForCaption.characterPose !== "auto"
      ? sceneForCaption.characterPose
      : undefined;
  const autoScenePose =
    explicitScenePose ||
    inferCharacterPoseForScene(
      sceneForCaption?.visualAction,
      sceneForCaption?.narasi,
      sceneForCaption?.headline,
      options?.sceneIndex || 0
    );

  let blockyFailed = false;
  let drewAfterBlockyFailure = false;
  const origSave = ctx.save;
  const origRestore = ctx.restore;
  const origFill = ctx.fill;
  const origStroke = ctx.stroke;
  const origDrawImage = ctx.drawImage;
  const origFillText = ctx.fillText;
  const origStrokeText = ctx.strokeText;
  const origFillRect = ctx.fillRect;
  const origMeasureText = ctx.measureText;

  let saveDepth = 0;
  ctx.save = function () {
    saveDepth += 1;
    return origSave.call(this);
  };
  ctx.restore = function () {
    if (saveDepth <= 0) return;
    saveDepth -= 1;
    return origRestore.call(this);
  };
  ctx.fill = function (this: CanvasRenderingContext2D, ...args: Parameters<CanvasRenderingContext2D["fill"]>) {
    if (blockyFailed) drewAfterBlockyFailure = true;
    return (origFill as (...a: unknown[]) => void).apply(this, args);
  } as CanvasRenderingContext2D["fill"];
  ctx.stroke = function (this: CanvasRenderingContext2D, ...args: Parameters<CanvasRenderingContext2D["stroke"]>) {
    if (blockyFailed) drewAfterBlockyFailure = true;
    return (origStroke as (...a: unknown[]) => void).apply(this, args);
  } as CanvasRenderingContext2D["stroke"];
  ctx.drawImage = function (this: CanvasRenderingContext2D, ...args: unknown[]) {
    if (blockyFailed) drewAfterBlockyFailure = true;
    return (origDrawImage as (...a: unknown[]) => void).apply(this, args);
  } as CanvasRenderingContext2D["drawImage"];

  const rawPhotoUrls = Array.isArray(options?.photoUrls)
    ? options!.photoUrls.filter((u): u is string => typeof u === "string" && u.length > 0)
    : [];
  const loadedImagesMap = options?.loadedImages;
  const resolvedScenePhotoIndex =
    rawPhotoUrls.length > 0
      ? sceneForCaption && typeof sceneForCaption.photoIndex === "number" && sceneForCaption.photoIndex >= 0
        ? sceneForCaption.photoIndex % rawPhotoUrls.length
        : (options?.sceneIndex || 0) % rawPhotoUrls.length
      : -1;

  const traceRoundedPhotoRect = (rx: number, ry: number, rw: number, rh: number, rad: number) => {
    const r = Math.max(0, Math.min(rad, rw * 0.5, rh * 0.5));
    ctx.beginPath();
    ctx.moveTo(rx + r, ry);
    ctx.arcTo(rx + rw, ry, rx + rw, ry + rh, r);
    ctx.arcTo(rx + rw, ry + rh, rx, ry + rh, r);
    ctx.arcTo(rx, ry + rh, rx, ry, r);
    ctx.arcTo(rx, ry, rx + rw, ry, r);
    ctx.closePath();
  };

  interface DrawPhotoOpts {
    radius?: number;
    fit?: "cover" | "contain";
    zoom?: number;
    frame?: boolean;
    shadow?: boolean;
    borderColor?: string;
    tilt?: number;
    alpha?: number;
    anchor?: "top-left" | "center";
  }

  const sApi = {
    t,
    dur,
    p,
    w: 720,
    h: 1280,
    rand,
    spring,
    caption,
    hasCharacter: Boolean(activeCharacter),
    characterName: activeCharacter?.name || "",
    autoPose: autoScenePose,
    photoCount: rawPhotoUrls.length,
    hasPhoto: rawPhotoUrls.length > 0 || Boolean(sceneForCaption?.customImageDataUrl),
    scenePhotoIndex: resolvedScenePhotoIndex,
    drawPhoto: (
      indexOrX = 0,
      xOrY?: number,
      yOrW?: number,
      wOrH?: number,
      hOrOpts?: number | DrawPhotoOpts,
      maybeOpts?: DrawPhotoOpts
    ): boolean => {
      // Support both s.drawPhoto(index, x, y, w, h, opts) AND shorthand s.drawPhoto(x, y, w, h, opts)
      const isShorthand =
        typeof wOrH === "number" &&
        (hOrOpts === undefined || typeof hOrOpts === "object") &&
        typeof maybeOpts === "undefined";
      const reqIndex = isShorthand
        ? resolvedScenePhotoIndex >= 0
          ? resolvedScenePhotoIndex
          : 0
        : Number(indexOrX);
      const rawX = isShorthand ? Number(indexOrX) : Number(xOrY);
      const rawY = isShorthand ? Number(xOrY) : Number(yOrW);
      const rawW = isShorthand ? Number(yOrW) : Number(wOrH);
      const rawH = isShorthand ? Number(wOrH) : Number(hOrOpts);
      const photoOpts: DrawPhotoOpts =
        (isShorthand && typeof hOrOpts === "object" && hOrOpts ? hOrOpts : maybeOpts) || {};

      const px = Number.isFinite(rawX) ? rawX : 110;
      const py = Number.isFinite(rawY) ? rawY : 270;
      const pw = Math.max(24, Number.isFinite(rawW) ? rawW : 500);
      const ph = Math.max(24, Number.isFinite(rawH) ? rawH : 500);

      let url = "";
      if (rawPhotoUrls.length > 0) {
        const idxInt = Number.isFinite(reqIndex) ? Math.round(reqIndex) : 0;
        const safeIdx = ((idxInt % rawPhotoUrls.length) + rawPhotoUrls.length) % rawPhotoUrls.length;
        url = rawPhotoUrls[safeIdx] || "";
      } else if (sceneForCaption?.customImageDataUrl) {
        url = sceneForCaption.customImageDataUrl;
      }
      const img = url && loadedImagesMap ? loadedImagesMap.get(url) : undefined;
      if (!img || !img.complete || img.naturalWidth <= 0) return false;

      const boxX = photoOpts.anchor === "center" ? px - pw * 0.5 : px;
      const boxY = photoOpts.anchor === "center" ? py - ph * 0.5 : py;
      const cx = boxX + pw * 0.5;
      const cy = boxY + ph * 0.5;
      const useFrame = photoOpts.frame !== false;
      const pad = useFrame ? Math.max(8, Math.round(Math.min(pw, ph) * 0.032)) : 0;
      const radius = Number.isFinite(photoOpts.radius) ? Math.max(0, Number(photoOpts.radius)) : 22;
      const zoom = Number.isFinite(photoOpts.zoom) ? Math.max(0.5, Math.min(2.5, Number(photoOpts.zoom))) : 1;
      const tilt = Number.isFinite(photoOpts.tilt) ? Number(photoOpts.tilt) : 0;
      const alpha = Number.isFinite(photoOpts.alpha) ? clamp01(Number(photoOpts.alpha)) : 1;

      ctx.save();
      if (alpha < 1) ctx.globalAlpha *= alpha;
      if (tilt !== 0) {
        ctx.translate(cx, cy);
        ctx.rotate(tilt);
        ctx.translate(-cx, -cy);
      }

      if (photoOpts.shadow !== false) {
        ctx.save();
        ctx.shadowColor = "rgba(2, 6, 23, 0.36)";
        ctx.shadowBlur = 26;
        ctx.shadowOffsetY = 12;
        traceRoundedPhotoRect(boxX, boxY, pw, ph, radius);
        ctx.fillStyle = useFrame ? "#ffffff" : "rgba(15, 23, 42, 0.45)";
        ctx.fill();
        ctx.restore();
      }

      if (useFrame) {
        traceRoundedPhotoRect(boxX, boxY, pw, ph, radius);
        ctx.fillStyle = "#ffffff";
        ctx.fill();
        ctx.strokeStyle = photoOpts.borderColor || `${accent}66`;
        ctx.lineWidth = 3;
        ctx.stroke();
      }

      const ix = boxX + pad;
      const iy = boxY + pad;
      const iw = Math.max(8, pw - pad * 2);
      const ih = Math.max(8, ph - pad * 2);
      const innerR = Math.max(4, radius - pad * 0.45);

      ctx.save();
      traceRoundedPhotoRect(ix, iy, iw, ih, innerR);
      ctx.clip();

      const imgRatio = img.naturalWidth / img.naturalHeight;
      const boxRatio = iw / ih;
      const aspectMismatch = Math.max(imgRatio / boxRatio, boxRatio / imgRatio);
      const fitMode = photoOpts.fit || (aspectMismatch > 1.38 ? "contain" : "cover");

      if (fitMode === "contain") {
        const bgGrad = ctx.createLinearGradient(ix, iy, ix, iy + ih);
        bgGrad.addColorStop(0, "#f8fafc");
        bgGrad.addColorStop(1, "#e2e8f0");
        ctx.fillStyle = bgGrad;
        ctx.fillRect(ix, iy, iw, ih);
      }

      let dw = iw * zoom;
      let dh = ih * zoom;
      if (fitMode === "contain") {
        const fitPadScale = 0.94 * zoom;
        if (imgRatio > boxRatio) {
          dw = iw * fitPadScale;
          dh = dw / imgRatio;
        } else {
          dh = ih * fitPadScale;
          dw = dh * imgRatio;
        }
      } else {
        if (imgRatio > boxRatio) {
          dh = ih * zoom;
          dw = dh * imgRatio;
        } else {
          dw = iw * zoom;
          dh = dw / imgRatio;
        }
      }
      ctx.drawImage(img, ix + (iw - dw) * 0.5, iy + (ih - dh) * 0.5, dw, dh);
      ctx.restore();
      ctx.restore();

      if (blockyFailed) drewAfterBlockyFailure = true;
      options?.onPhotoDrawn?.();
      return true;
    },
    char: (
      x: number,
      y: number,
      height = 400,
      pose?: string,
      opts?: { facing?: 1 | -1; t?: number }
    ): boolean => {
      if (!activeCharacter) return false;
      const chosenPose =
        explicitScenePose ||
        (typeof pose === "string" && pose.trim() ? pose.trim() : autoScenePose);
      drawFacelessCharacter(
        ctx,
        x,
        y,
        height,
        typeof opts?.t === "number" ? opts.t : t,
        activeCharacter,
        {
          pose: chosenPose as CharacterPose,
          facing: opts?.facing === -1 ? -1 : 1,
        }
      );
      if (blockyFailed) drewAfterBlockyFailure = true;
      return true;
    },
    sfx: () => {
      // SFX cues are pre-scheduled cleanly in audioEngine & MotionPreviewPlayer
    },
    blocky: (directorOpts?: BlockyDirectorInput): boolean => {
      const fallbackScene: SceneItem = sceneForCaption || {
        id: "blocky-custom",
        headline: "",
        narasi: "",
        visualCue: "",
        motionPreset: "kinetic_type",
        statValue: "",
        statLabel: "",
        bullets: [],
        photoIndex: -1,
        durationSec: dur,
      };
      origSave.call(ctx);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
      const ok = renderBlocky3dFrame(ctx, w, h, {
        scene: fallbackScene,
        allScenes: options?.allScenes,
        sceneIndex: options?.sceneIndex || 0,
        progress: p,
        globalTime: t + (options?.sceneIndex || 0) * dur,
        style,
        accentColor: accent,
        character: activeCharacter,
        director: directorOpts,
      });
      origRestore.call(ctx);
      if (!ok) {
        blockyFailed = true;
        drewAfterBlockyFailure = false;
      }
      return ok;
    },
    clamp: (v: number, min = 0, max = 1) => Math.max(min, Math.min(max, v)),
    lerp: (a: number, b: number, k: number) => a + (b - a) * k,
    wave: (freq = 1, amp = 1, phase = 0) => Math.sin(t * freq * Math.PI * 2 + phase) * amp,
    ease: {
      in: (x: number) => {
        const c = clamp01(x);
        return c * c * c;
      },
      out: (x: number) => easeOutCubic(x),
      inOut: (x: number) => easeInOutCubic(x),
      back: (x: number) => easeOutBack(x),
      outExpo: (x: number) => {
        const c = clamp01(x);
        return c === 1 ? 1 : 1 - Math.pow(2, -10 * c);
      },
      elastic: (x: number) => {
        const c = clamp01(x);
        if (c === 0 || c === 1) return c;
        return Math.pow(2, -10 * c) * Math.sin((c * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1;
      },
    },
    keys: (pairs: [number, number][], mode: "linear" | "inOut" | "out" = "linear") => {
      if (!Array.isArray(pairs) || pairs.length === 0) return 0;
      if (t <= pairs[0][0]) return pairs[0][1];
      for (let i = 0; i < pairs.length - 1; i++) {
        const [t0, v0] = pairs[i];
        const [t1, v1] = pairs[i + 1];
        if (t <= t1) {
          const span = Math.max(0.0001, t1 - t0);
          let u = clamp01((t - t0) / span);
          if (mode === "inOut") u = easeInOutCubic(u);
          else if (mode === "out") u = easeOutCubic(u);
          return v0 + (v1 - v0) * u;
        }
      }
      return pairs[pairs.length - 1][1];
    },
    drawSubtitle: (customY = 1120, customStyle = "boxed") => {
      if (caption.size <= 0 || !cleanCaptionText) return;
      ctx.save();
      const fontSize = Math.max(20, Math.min(28, caption.size));
      ctx.font = `bold ${fontSize}px "Plus Jakarta Sans", Arial, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      const subLines = captionLines.length > 0 ? captionLines : [cleanCaptionText];
      const lineH = fontSize * 1.32;
      const boxH = Math.max(68, subLines.length * lineH + 24);

      if (customStyle === "boxed" || customStyle === "bar") {
        ctx.fillStyle = "rgba(10, 15, 26, 0.78)";
        ctx.fillRect(0, customY - boxH / 2, 720, boxH);
      } else {
        const widest = Math.max(...subLines.map((l) => ctx.measureText(l).width), 120);
        const pillW = Math.min(620, widest + 44);
        ctx.fillStyle = "rgba(10, 15, 26, 0.82)";
        ctx.beginPath();
        const px = 360 - pillW / 2;
        const py = customY - boxH / 2;
        const pr = Math.min(14, boxH / 2);
        ctx.moveTo(px + pr, py);
        ctx.arcTo(px + pillW, py, px + pillW, py + boxH, pr);
        ctx.arcTo(px + pillW, py + boxH, px, py + boxH, pr);
        ctx.arcTo(px, py + boxH, px, py, pr);
        ctx.arcTo(px, py, px + pillW, py, pr);
        ctx.closePath();
        ctx.fill();
      }

      ctx.fillStyle = "#ffffff";
      subLines.forEach((ln, i) => {
        const ly = customY - ((subLines.length - 1) * lineH) / 2 + i * lineH;
        ctx.fillText(ln, 360, ly, 590);
      });
      ctx.restore();
    },
  };

  const palette = {
    bg: style.bgColor,
    surface: style.surfaceColor,
    ink: style.inkColor,
    muted: style.mutedColor,
    accent,
    secondary: style.secondaryColor,
  };

  (sApi as Record<string, unknown>).palette = palette;

  // Scale canonical 720x1280 custom drawing space cleanly into target canvas dimensions
  const scale = Math.min(w / 720, h / 1280);
  const offsetX = (w - 720 * scale) / 2;
  const offsetY = (h - 1280 * scale) / 2;

  // Intercept fillRect for bottom full-width subtitle bars to give 2-line breathing room
  ctx.fillRect = function (rx: number, ry: number, rw: number, rh: number) {
    if (blockyFailed) drewAfterBlockyFailure = true;
    if (rx <= 40 && rw >= 640 && ry >= 820 && rh >= 20 && rh < 68) {
      const targetH = 72;
      const targetY = ry - (targetH - rh) / 2;
      origFillRect.call(this, rx, targetY, rw, targetH);
      return;
    }
    origFillRect.call(this, rx, ry, rw, rh);
  };

  const wrapAndDrawText = (
    context: CanvasRenderingContext2D,
    drawFn: (text: string, x: number, y: number, maxW?: number) => void,
    rawText: unknown,
    x: number,
    y: number,
    customMaxW?: number
  ) => {
    if (rawText === undefined || rawText === null) return;
    const str = String(rawText);
    if (!str) return;

    const maxW = typeof customMaxW === "number" && customMaxW > 0 ? customMaxW : 590;
    const measuredW = origMeasureText.call(context, str).width;

    if (measuredW <= maxW) {
      drawFn.call(context, str, x, y, maxW);
      return;
    }

    if (str.includes(" ")) {
      const words = str.split(/\s+/).filter(Boolean);
      const lines: string[] = [];
      let cur = "";
      for (const w of words) {
        const test = cur ? `${cur} ${w}` : w;
        if (origMeasureText.call(context, test).width > maxW && cur) {
          lines.push(cur);
          cur = w;
        } else {
          cur = test;
        }
      }
      if (cur) lines.push(cur);

      if (lines.length > 1) {
        const fontMatch = context.font.match(/(\d+(?:\.\d+)?)\s*px/);
        const originalFontSize = fontMatch ? parseFloat(fontMatch[1]) : 28;
        const adjustedFontSize =
          lines.length > 2
            ? Math.min(originalFontSize, 22)
            : Math.min(originalFontSize, 26);
        const lineH = adjustedFontSize * 1.3;

        const origFont = context.font;
        if (adjustedFontSize < originalFontSize) {
          context.font = origFont.replace(/(\d+(?:\.\d+)?)\s*px/, `${adjustedFontSize}px`);
        }

        const totalH = (lines.length - 1) * lineH;
        const startY = y - totalH / 2;

        for (let i = 0; i < lines.length; i++) {
          const ly = startY + i * lineH;
          drawFn.call(context, lines[i], x, ly, maxW);
        }

        context.font = origFont;
        return;
      }
    }

    drawFn.call(context, str, x, y, maxW);
  };

  ctx.fillText = function (text: string, x: number, y: number, maxWidth?: number) {
    if (blockyFailed) drewAfterBlockyFailure = true;
    wrapAndDrawText(this, origFillText, text, x, y, maxWidth);
  };

  ctx.strokeText = function (text: string, x: number, y: number, maxWidth?: number) {
    if (blockyFailed) drewAfterBlockyFailure = true;
    wrapAndDrawText(this, origStrokeText, text, x, y, maxWidth);
  };

  origSave.call(ctx);
  try {
    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);
    fn(ctx, sApi, 720, 1280, palette);
    if (blockyFailed && !drewAfterBlockyFailure) {
      return false;
    }
    return true;
  } catch {
    return false;
  } finally {
    // Unwind any unclosed ctx.save() calls from AI script so stack never leaks or corrupts next scene
    while (saveDepth > 0) {
      saveDepth -= 1;
      origRestore.call(ctx);
    }
    ctx.save = origSave;
    ctx.restore = origRestore;
    ctx.fill = origFill;
    ctx.stroke = origStroke;
    ctx.drawImage = origDrawImage;
    ctx.fillText = origFillText;
    ctx.strokeText = origStrokeText;
    ctx.fillRect = origFillRect;
    origRestore.call(ctx);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    ctx.shadowBlur = 0;
    ctx.shadowColor = "transparent";
    if ("filter" in ctx) ctx.filter = "none";
  }
}

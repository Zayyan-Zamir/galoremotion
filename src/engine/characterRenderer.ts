import { CharacterPreset } from "../types/motion";

export type CharacterPose = "wave" | "talk" | "walk" | "think";

export interface DrawCharacterOptions {
  pose?: CharacterPose;
  facing?: 1 | -1;
  inkColor?: string;
  outlineMode?: boolean;
}

function drawCapsuleLimb(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  width: number,
  color: string,
  outlineColor?: string
) {
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  if (outlineColor) {
    ctx.strokeStyle = outlineColor;
    ctx.lineWidth = width + 2.4;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.restore();
}

function drawRoundedShape(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

/**
 * Draws a strictly FACELESS stylized 2D character centered around (cx, baseY)
 * where baseY is the ground/feet level and total figure height is ~1.0 * height.
 * No eyes, eyebrows, nose, or mouth are ever drawn.
 */
export function drawFacelessCharacter(
  ctx: CanvasRenderingContext2D,
  cx: number,
  baseY: number,
  height: number,
  t: number,
  character: CharacterPreset,
  options: DrawCharacterOptions = {}
) {
  const pose = options.pose || "wave";
  const facing = options.facing || 1;
  const u = Math.max(24, height) / 100; // 1 unit = 1% of character height
  const arch = character.archetype;

  const primary = character.primaryColor || "#2AA89B";
  const secondary = character.secondaryColor || "#2C4875";
  const skin = character.skinColor || "#F1C7A5";
  const hairCol = character.hairOrHeadwearColor || "#1E1B18";

  // Smooth periodic motion helpers
  const bob = pose === "walk" ? Math.abs(Math.sin(t * 5.2)) * 2.8 * u : Math.sin(t * 2.4) * 1.4 * u;
  const headTilt =
    pose === "think"
      ? 0.14 + Math.sin(t * 1.8) * 0.04
      : pose === "talk"
        ? Math.sin(t * 3.1) * 0.07
        : Math.sin(t * 2.1) * 0.04;
  const waveAngle =
    pose === "wave"
      ? -2.25 + Math.sin(t * 5.4) * 0.32
      : pose === "talk"
        ? -0.75 + Math.sin(t * 4.4) * 0.45
        : pose === "think"
          ? -2.35
          : -0.35 + Math.sin(t * 5.2) * 0.55;
  const leftArmAngle =
    pose === "walk"
      ? 0.35 - Math.sin(t * 5.2) * 0.55
      : pose === "talk"
        ? 0.6 + Math.cos(t * 3.8) * 0.28
        : 0.35 + Math.sin(t * 2.2) * 0.08;
  const strideL = pose === "walk" ? Math.sin(t * 5.2) * 9 * u : 0;
  const strideR = pose === "walk" ? -Math.sin(t * 5.2) * 9 * u : 0;

  ctx.save();
  ctx.translate(cx, baseY);
  ctx.scale(facing, 1);

  // Soft floor contact shadow
  ctx.save();
  ctx.fillStyle = "rgba(0, 0, 0, 0.22)";
  ctx.beginPath();
  ctx.ellipse(0, 0, 18 * u, 3.8 * u, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // STICK MAN KURUS
  if (arch === "stick_kurus") {
    const strokeCol = primary || "#1E293B";
    const hipY = -34 * u - bob;
    const shoulderY = -63 * u - bob;
    const headY = -78 * u - bob;
    const headR = 12 * u;

    // Legs
    drawCapsuleLimb(ctx, -2 * u, hipY, -9 * u + strideL, -2 * u, 3.2 * u, strokeCol);
    drawCapsuleLimb(ctx, 2 * u, hipY, 9 * u + strideR, -2 * u, 3.2 * u, strokeCol);

    // Torso
    drawCapsuleLimb(ctx, 0, hipY, 0, shoulderY, 3.5 * u, strokeCol);

    // Arms
    const lx = -Math.sin(leftArmAngle) * 23 * u;
    const ly = shoulderY + Math.cos(leftArmAngle) * 23 * u;
    drawCapsuleLimb(ctx, -1 * u, shoulderY + 2 * u, lx, ly, 3 * u, strokeCol);

    const rx = Math.sin(-waveAngle) * 25 * u;
    const ry = shoulderY + Math.cos(-waveAngle) * 25 * u;
    drawCapsuleLimb(ctx, 1 * u, shoulderY + 2 * u, rx, ry, 3 * u, strokeCol);

    // Faceless Round Head (smooth hollow / tinted circle, zero facial marks)
    ctx.save();
    ctx.translate(0, headY);
    ctx.rotate(headTilt);
    ctx.fillStyle = skin || "#F8FAFC";
    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = 3.2 * u;
    ctx.beginPath();
    ctx.arc(0, 0, headR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.restore();
    return;
  }

  // STICK MAN BERISI
  if (arch === "stick_berisi") {
    const strokeCol = secondary || "#1E293B";
    const hipY = -30 * u - bob;
    const shoulderY = -62 * u - bob;
    const headY = -78 * u - bob;
    const headR = 13.5 * u;

    // Thick legs
    drawCapsuleLimb(ctx, -7 * u, hipY, -10 * u + strideL, -3 * u, 5.2 * u, strokeCol);
    drawCapsuleLimb(ctx, 7 * u, hipY, 10 * u + strideR, -3 * u, 5.2 * u, strokeCol);

    // Thick arms behind/side
    const lx = -12 * u - Math.sin(leftArmAngle) * 17 * u;
    const ly = shoulderY + 6 * u + Math.cos(leftArmAngle) * 18 * u;
    drawCapsuleLimb(ctx, -11 * u, shoulderY + 6 * u, lx, ly, 5 * u, strokeCol);

    // Chubby rounded torso
    ctx.save();
    ctx.fillStyle = primary || "#EA580C";
    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = 2.4 * u;
    drawRoundedShape(ctx, -16 * u, shoulderY - 2 * u, 32 * u, 37 * u, 15 * u);
    ctx.fill();
    ctx.stroke();
    // Subtle belly highlight
    ctx.fillStyle = "rgba(255,255,255,0.18)";
    ctx.beginPath();
    ctx.ellipse(-4 * u, shoulderY + 12 * u, 6 * u, 10 * u, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Right arm waving/explaining
    const rx = 11 * u + Math.sin(-waveAngle) * 19 * u;
    const ry = shoulderY + 6 * u + Math.cos(-waveAngle) * 19 * u;
    drawCapsuleLimb(ctx, 11 * u, shoulderY + 6 * u, rx, ry, 5 * u, strokeCol);

    // Faceless Round Head
    ctx.save();
    ctx.translate(0, headY);
    ctx.rotate(headTilt);
    ctx.fillStyle = skin || "#F8FAFC";
    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = 2.6 * u;
    ctx.beginPath();
    ctx.arc(0, 0, headR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.restore();
    return;
  }

  // STICK MAN SAMPING (Side silhouette with cap & backpack)
  if (arch === "stick_samping") {
    const hipY = -32 * u - bob;
    const shoulderY = -63 * u - bob;
    const headY = -79 * u - bob;
    const bodyCol = primary || "#F97316";
    const packCol = secondary || "#B45309";
    const capCol = hairCol || "#1E293B";

    // Backpack behind torso
    ctx.save();
    ctx.fillStyle = packCol;
    drawRoundedShape(ctx, -17 * u, shoulderY + 1 * u, 11 * u, 24 * u, 4.5 * u);
    ctx.fill();
    ctx.restore();

    // Walking legs
    drawCapsuleLimb(ctx, -2 * u, hipY, -6 * u + strideL, -2 * u, 5.2 * u, bodyCol);
    drawCapsuleLimb(ctx, 3 * u, hipY, 7 * u + strideR, -2 * u, 5.2 * u, bodyCol);

    // Side-leaning streamlined torso
    ctx.save();
    ctx.fillStyle = bodyCol;
    drawRoundedShape(ctx, -8 * u, shoulderY, 18 * u, 33 * u, 9 * u);
    ctx.fill();
    ctx.restore();

    // Side arm
    const armLen = 22 * u;
    const ax = 4 * u + Math.sin(-waveAngle * 0.9) * armLen;
    const ay = shoulderY + 6 * u + Math.cos(-waveAngle * 0.9) * armLen;
    drawCapsuleLimb(ctx, 4 * u, shoulderY + 6 * u, ax, ay, 4.8 * u, bodyCol);

    // Side faceless head + baseball cap
    ctx.save();
    ctx.translate(2 * u, headY);
    ctx.rotate(headTilt);
    ctx.fillStyle = bodyCol;
    ctx.beginPath();
    ctx.arc(0, 0, 12.5 * u, 0, Math.PI * 2);
    ctx.fill();

    // Cap dome & visor pointing right
    ctx.fillStyle = capCol;
    ctx.beginPath();
    ctx.arc(0, -2 * u, 13 * u, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    drawRoundedShape(ctx, 2 * u, -4 * u, 16 * u, 4 * u, 2 * u);
    ctx.fill();
    ctx.restore();

    ctx.restore();
    return;
  }

  // FULL HUMAN SILHOUETTE CHARACTERS (all strictly faceless!)
  const hipY = -36 * u - bob;
  const shoulderY = -65 * u - bob;
  const neckY = -70 * u - bob;
  const headY = -82 * u - bob;
  const headR = 13.5 * u;

  const isSkirt = arch === "cewek_biasa" || arch === "cewek_berhijab" || arch === "cewek_bercadar";
  const isModis = arch === "cowok_modis" || arch === "cewek_modis";
  const isHoodie = arch === "cowok_berjaket";
  const isMuslimMale = arch === "cowok_muslim";
  const isHijab = arch === "cewek_berhijab";
  const isNiqab = arch === "cewek_bercadar";

  const outline = "rgba(15, 23, 42, 0.22)";
  const pantsCol =
    arch === "cowok_biasa" || arch === "cowok_berjaket"
      ? secondary
      : arch === "cewek_modis" || arch === "cowok_muslim"
        ? secondary
        : "#1F2937";

  // 1. Hair back layer for long hair
  if (arch === "cewek_biasa") {
    ctx.save();
    ctx.fillStyle = hairCol;
    drawRoundedShape(ctx, -16 * u, headY - 6 * u, 32 * u, 42 * u, 14 * u);
    ctx.fill();
    ctx.restore();
  }

  // 2. Legs / Long Skirt / Gamis
  if (isSkirt) {
    // Feet peeking slightly at bottom
    ctx.fillStyle = isNiqab ? "#0F172A" : "#E2E8F0";
    ctx.beginPath();
    ctx.ellipse(-6 * u + strideL * 0.4, -2.5 * u, 4.5 * u, 2.5 * u, 0, 0, Math.PI * 2);
    ctx.ellipse(6 * u + strideR * 0.4, -2.5 * u, 4.5 * u, 2.5 * u, 0, 0, Math.PI * 2);
    ctx.fill();

    // Long flowing skirt / gamis lower dress
    ctx.save();
    ctx.fillStyle = isHijab || isNiqab ? primary : secondary;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1.6 * u;
    ctx.beginPath();
    ctx.moveTo(-12 * u, hipY);
    ctx.lineTo(12 * u, hipY);
    ctx.lineTo(18 * u, -4 * u);
    ctx.quadraticCurveTo(0, -1 * u, -18 * u, -4 * u);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else {
    const legW = 8.4 * u;
    drawCapsuleLimb(ctx, -6.5 * u, hipY + 2 * u, -7 * u + strideL, -4 * u, legW, pantsCol, outline);
    drawCapsuleLimb(ctx, 6.5 * u, hipY + 2 * u, 7 * u + strideR, -4 * u, legW, pantsCol, outline);

    // Shoes (white sneakers for modis, dark shoes otherwise)
    const shoeCol = isModis ? "#F8FAFC" : "#111827";
    ctx.fillStyle = shoeCol;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1.4 * u;
    drawRoundedShape(ctx, -12 * u + strideL, -5.5 * u, 10 * u, 5 * u, 2.5 * u);
    ctx.fill();
    ctx.stroke();
    drawRoundedShape(ctx, 2 * u + strideR, -5.5 * u, 10 * u, 5 * u, 2.5 * u);
    ctx.fill();
    ctx.stroke();
  }

  // 3. Left Arm (resting / gesturing)
  const sleeveCol = isModis || isHoodie || isHijab || isNiqab || isMuslimMale ? primary : primary;
  const armW = 6.8 * u;
  const lx = -13 * u - Math.sin(leftArmAngle) * 18 * u;
  const ly = shoulderY + 5 * u + Math.cos(leftArmAngle) * 18 * u;
  drawCapsuleLimb(ctx, -12 * u, shoulderY + 5 * u, lx, ly, armW, isModis ? primary : sleeveCol, outline);
  if (!isNiqab) {
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.arc(lx, ly, 3.6 * u, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = primary;
    ctx.beginPath();
    ctx.arc(lx, ly, 3.4 * u, 0, Math.PI * 2);
    ctx.fill();
  }

  // 4. Right Arm (waving / explaining)
  const rx = 12 * u + Math.sin(-waveAngle) * 20 * u;
  const ry = shoulderY + 5 * u + Math.cos(-waveAngle) * 20 * u;
  drawCapsuleLimb(ctx, 12 * u, shoulderY + 5 * u, rx, ry, armW, isModis ? primary : sleeveCol, outline);
  if (!isNiqab) {
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.arc(rx, ry, 3.8 * u, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = primary;
    ctx.beginPath();
    ctx.arc(rx, ry, 3.5 * u, 0, Math.PI * 2);
    ctx.fill();
  }

  // 5. Torso / Jacket / Koko / Tunic
  ctx.save();
  ctx.fillStyle = primary;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 1.6 * u;
  drawRoundedShape(ctx, -13.5 * u, shoulderY, 27 * u, 31 * u, 9 * u);
  ctx.fill();
  ctx.stroke();

  if (isModis) {
    // White inner shirt stripe visible inside open jacket
    ctx.fillStyle = secondary || "#FFFFFF";
    drawRoundedShape(ctx, -5 * u, shoulderY + 1 * u, 10 * u, 28 * u, 3 * u);
    ctx.fill();
  } else if (isHoodie) {
    // Hoodie neckline & drawstrings
    ctx.strokeStyle = "rgba(255,255,255,0.45)";
    ctx.lineWidth = 1.4 * u;
    ctx.beginPath();
    ctx.moveTo(-4 * u, shoulderY + 4 * u);
    ctx.lineTo(-4 * u, shoulderY + 14 * u);
    ctx.moveTo(4 * u, shoulderY + 4 * u);
    ctx.lineTo(4 * u, shoulderY + 14 * u);
    ctx.stroke();
  } else if (isMuslimMale) {
    // Baju koko collar & vertical placket
    ctx.strokeStyle = "rgba(15, 23, 42, 0.25)";
    ctx.lineWidth = 1.6 * u;
    ctx.beginPath();
    ctx.moveTo(0, shoulderY + 1 * u);
    ctx.lineTo(0, shoulderY + 17 * u);
    ctx.stroke();
  }
  ctx.restore();

  // 6. Neck
  if (!isHijab && !isNiqab) {
    ctx.fillStyle = skin;
    ctx.fillRect(-3.8 * u, neckY - 3 * u, 7.6 * u, 7 * u);
  }

  // 7. Faceless Head + Hair / Headwear
  ctx.save();
  ctx.translate(0, headY);
  ctx.rotate(headTilt);

  if (isHijab) {
    // Draped Hijab behind & around head
    ctx.fillStyle = hairCol || secondary;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1.6 * u;
    ctx.beginPath();
    ctx.ellipse(0, 2 * u, headR * 1.24, headR * 1.32, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Draped front hijab scarf onto shoulders
    ctx.beginPath();
    ctx.moveTo(-headR * 1.15, 4 * u);
    ctx.quadraticCurveTo(0, headR * 1.9, headR * 1.15, 4 * u);
    ctx.lineTo(headR * 0.9, 20 * u);
    ctx.quadraticCurveTo(0, 24 * u, -headR * 0.9, 20 * u);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Smooth faceless face oval inside hijab (no eyes/nose/mouth)
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.ellipse(0, 1 * u, headR * 0.78, headR * 0.86, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (isNiqab) {
    // Flowing black/dark khimar & cadar (faceless)
    ctx.fillStyle = hairCol || "#0B0F19";
    ctx.strokeStyle = "rgba(255,255,255,0.12)";
    ctx.lineWidth = 1.4 * u;
    ctx.beginPath();
    ctx.ellipse(0, 2 * u, headR * 1.24, headR * 1.32, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-headR * 1.2, 4 * u);
    ctx.lineTo(headR * 1.2, 4 * u);
    ctx.lineTo(headR * 1.3, 25 * u);
    ctx.quadraticCurveTo(0, 29 * u, -headR * 1.3, 25 * u);
    ctx.closePath();
    ctx.fill();

    // Subtle skin opening band at upper bridge ONLY (strictly zero eyes drawn)
    ctx.fillStyle = skin;
    drawRoundedShape(ctx, -headR * 0.62, -4.5 * u, headR * 1.24, 5.2 * u, 2.6 * u);
    ctx.fill();

    // Cadar veil covering lower face cleanly
    ctx.fillStyle = secondary || "#141824";
    drawRoundedShape(ctx, -headR * 0.78, 0.2 * u, headR * 1.56, 15 * u, 6 * u);
    ctx.fill();
  } else {
    // Smooth faceless skin head
    ctx.fillStyle = skin;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1.6 * u;
    ctx.beginPath();
    ctx.arc(0, 0, headR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Soft cheek/chin depth highlight (still zero facial features)
    ctx.fillStyle = "rgba(255,255,255,0.16)";
    ctx.beginPath();
    ctx.arc(-headR * 0.28, -headR * 0.25, headR * 0.35, 0, Math.PI * 2);
    ctx.fill();

    // Hair / Peci / Bun
    ctx.fillStyle = hairCol;
    if (isMuslimMale) {
      // Peci hitam
      drawRoundedShape(ctx, -headR * 0.92, -headR * 1.18, headR * 1.84, headR * 0.78, 4 * u);
      ctx.fill();
    } else if (arch === "cowok_modis") {
      // Styled jambul hair
      ctx.beginPath();
      ctx.arc(0, -headR * 0.2, headR * 1.04, Math.PI * 0.95, Math.PI * 2.05);
      ctx.quadraticCurveTo(headR * 0.5, -headR * 1.45, -headR * 0.25, -headR * 1.35);
      ctx.closePath();
      ctx.fill();
    } else if (arch === "cewek_modis") {
      // Hair bun on top + parted hair cap
      ctx.beginPath();
      ctx.arc(0, -headR * 1.15, headR * 0.48, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, -headR * 0.12, headR * 1.03, Math.PI * 0.92, Math.PI * 2.08);
      ctx.closePath();
      ctx.fill();
    } else if (arch === "cewek_biasa") {
      // Sleek long bangs / crown cap
      ctx.beginPath();
      ctx.arc(0, -headR * 0.1, headR * 1.04, Math.PI * 0.88, Math.PI * 2.12);
      ctx.closePath();
      ctx.fill();
    } else {
      // Standard neat short male hair
      ctx.beginPath();
      ctx.arc(0, -headR * 0.18, headR * 1.04, Math.PI * 0.92, Math.PI * 2.08);
      ctx.closePath();
      ctx.fill();
    }
  }

  ctx.restore();
  ctx.restore();
}

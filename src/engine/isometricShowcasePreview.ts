// Faithful showcase renderer for video_animasi_rumah_panas.json
// "Kenapa Rumah Panas? - Explainer Infografis Isometrik"
// 1080x1920, duration: 8.816s loop

const W = 1080;
const H = 1920;
export const ISOMETRIC_DURATION_SEC = 8.816;

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function easeOutCubic(t: number): number {
  const u = 1 - clamp(t, 0, 1);
  return 1 - u * u * u;
}

function easeOutBack(t: number): number {
  const x = clamp(t, 0, 1);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

function lerpHex(hexA: string, hexB: string, t: number): string {
  const k = clamp(t, 0, 1);
  const a = parseInt(hexA.slice(1), 16);
  const b = parseInt(hexB.slice(1), 16);
  const r = Math.round(lerp((a >> 16) & 255, (b >> 16) & 255, k));
  const g = Math.round(lerp((a >> 8) & 255, (b >> 8) & 255, k));
  const bl = Math.round(lerp(a & 255, b & 255, k));
  return `rgb(${r},${g},${bl})`;
}

function drawDashedArrow(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  cx: number,
  cy: number,
  x1: number,
  y1: number,
  color: string,
  lineWidth: number,
  dashPhase: number
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = "round";
  ctx.setLineDash([22, 16]);
  ctx.lineDashOffset = -dashPhase * 85;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo(cx, cy, x1, y1);
  ctx.stroke();
  ctx.setLineDash([]);

  // Arrowhead tangent at end of quadratic curve
  const ang = Math.atan2(y1 - cy, x1 - cx);
  const headLen = lineWidth * 2.6;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x1 - Math.cos(ang - 0.55) * headLen, y1 - Math.sin(ang - 0.55) * headLen);
  ctx.lineTo(x1 - Math.cos(ang + 0.55) * headLen, y1 - Math.sin(ang + 0.55) * headLen);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawIsometricHouse(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  roofColor: string,
  hasVent: boolean,
  ventOpenAmt: number,
  isNightWarmGlow: boolean
) {
  ctx.save();
  ctx.translate(cx, cy);

  // Soft isometric drop shadow
  ctx.fillStyle = "rgba(18, 16, 36, 0.24)";
  ctx.beginPath();
  ctx.moveTo(0, 210);
  ctx.lineTo(295, 65);
  ctx.lineTo(15, -70);
  ctx.lineTo(-275, 75);
  ctx.closePath();
  ctx.fill();

  // Isometric base plinth step
  ctx.fillStyle = "#B8A99A";
  ctx.beginPath();
  ctx.moveTo(-240, 52);
  ctx.lineTo(0, 172);
  ctx.lineTo(0, 194);
  ctx.lineTo(-240, 74);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#8C7D70";
  ctx.beginPath();
  ctx.moveTo(0, 172);
  ctx.lineTo(240, 52);
  ctx.lineTo(240, 74);
  ctx.lineTo(0, 194);
  ctx.closePath();
  ctx.fill();

  // Left wall (light_brown_brick)
  ctx.fillStyle = "#D6A87C";
  ctx.beginPath();
  ctx.moveTo(-215, 42);
  ctx.lineTo(0, 150);
  ctx.lineTo(0, -68);
  ctx.lineTo(-215, -176);
  ctx.closePath();
  ctx.fill();

  // Right wall (darker shaded brick side)
  ctx.fillStyle = "#B5855A";
  ctx.beginPath();
  ctx.moveTo(0, 150);
  ctx.lineTo(215, 42);
  ctx.lineTo(215, -176);
  ctx.lineTo(0, -68);
  ctx.closePath();
  ctx.fill();

  // Subtle brick mortar lines on left wall
  ctx.strokeStyle = "rgba(120, 75, 42, 0.24)";
  ctx.lineWidth = 3;
  for (let row = 0; row < 5; row++) {
    const yy = -135 + row * 40;
    ctx.beginPath();
    ctx.moveTo(-215, yy);
    ctx.lineTo(0, yy + 108);
    ctx.stroke();
  }

  // Right gable triangle
  ctx.fillStyle = "#A3744A";
  ctx.beginPath();
  ctx.moveTo(0, -68);
  ctx.lineTo(215, -176);
  ctx.lineTo(108, -280);
  ctx.closePath();
  ctx.fill();

  // Left-front door (wooden_brown)
  ctx.fillStyle = "#6B3F24";
  ctx.beginPath();
  ctx.moveTo(-66, 117);
  ctx.lineTo(-14, 143);
  ctx.lineTo(-14, 28);
  ctx.lineTo(-66, 2);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#4A2A16";
  ctx.lineWidth = 4;
  ctx.stroke();

  // Door knob
  ctx.fillStyle = "#FACC15";
  ctx.beginPath();
  ctx.arc(-26, 76, 5, 0, Math.PI * 2);
  ctx.fill();

  // Window 1 (left wall)
  const winFill = isNightWarmGlow ? "#FDE68A" : "#7DD3FC";
  ctx.fillStyle = winFill;
  ctx.beginPath();
  ctx.moveTo(-170, 5);
  ctx.lineTo(-105, 38);
  ctx.lineTo(-105, -34);
  ctx.lineTo(-170, -66);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#475569";
  ctx.lineWidth = 5;
  ctx.stroke();

  // Window 2 (right wall)
  ctx.fillStyle = isNightWarmGlow ? "#FCD34D" : "#38BDF8";
  ctx.beginPath();
  ctx.moveTo(68, 38);
  ctx.lineTo(148, -2);
  ctx.lineTo(148, -74);
  ctx.lineTo(68, -34);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#334155";
  ctx.lineWidth = 5;
  ctx.stroke();

  // Isometric Pitched Roof (Left main slope visible toward viewer)
  // Ridge line runs from (-108, -280) to (108, -280)? Let's match the isometric gable cleanly:
  // Back ridge top (-107, -280) -> front gable peak (108, -280) -> slope down to front edge!
  ctx.fillStyle = roofColor;
  ctx.beginPath();
  ctx.moveTo(-232, -168);
  ctx.lineTo(-125, -288);
  ctx.lineTo(116, -284);
  ctx.lineTo(8, -58);
  ctx.closePath();
  ctx.fill();

  // Roof corrugation ribs
  ctx.strokeStyle = "rgba(255,255,255,0.22)";
  ctx.lineWidth = 3.5;
  for (let i = 1; i <= 5; i++) {
    const k = i / 6;
    ctx.beginPath();
    ctx.moveTo(lerp(-125, 116, k), lerp(-288, -284, k));
    ctx.lineTo(lerp(-232, 8, k), lerp(-168, -58, k));
    ctx.stroke();
  }

  // Right roof eave thickness & right slope rim
  ctx.fillStyle = "#475569";
  ctx.beginPath();
  ctx.moveTo(116, -284);
  ctx.lineTo(230, -168);
  ctx.lineTo(218, -160);
  ctx.lineTo(108, -270);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#64748B";
  ctx.beginPath();
  ctx.moveTo(8, -58);
  ctx.lineTo(116, -284);
  ctx.lineTo(108, -272);
  ctx.lineTo(2, -46);
  ctx.closePath();
  ctx.fill();

  // Isometric roof vent (Scene 3 & 4)
  if (hasVent && ventOpenAmt > 0.02) {
    const vx = -14;
    const vy = -212 - ventOpenAmt * 14;
    // Vent base box
    ctx.fillStyle = "#E2E8F0";
    ctx.beginPath();
    ctx.moveTo(vx - 44, vy + 18);
    ctx.lineTo(vx, vy + 40);
    ctx.lineTo(vx + 44, vy + 18);
    ctx.lineTo(vx, vy - 4);
    ctx.closePath();
    ctx.fill();

    // Vent dark gap showing hot air escape
    ctx.fillStyle = "#1E224B";
    ctx.fillRect(vx - 26, vy + 6, 52, 10 * ventOpenAmt);

    // Vent cap
    ctx.fillStyle = "#94A3B8";
    ctx.beginPath();
    ctx.moveTo(vx - 52, vy + 4);
    ctx.lineTo(vx, vy + 26);
    ctx.lineTo(vx + 52, vy + 4);
    ctx.lineTo(vx, vy - 18);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

function drawTopProgressCard(
  ctx: CanvasRenderingContext2D,
  badgeText: string,
  activeSegs: number,
  pillText: string | null,
  pillBg: string
) {
  ctx.save();
  // Top-left card (#1E224B)
  ctx.fillStyle = "#1E224B";
  ctx.shadowColor = "rgba(0,0,0,0.28)";
  ctx.shadowBlur = 16;
  ctx.beginPath();
  ctx.roundRect(54, 86, 440, 128, 22);
  ctx.fill();
  ctx.shadowColor = "transparent";

  ctx.font = '800 32px "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = "#FFFFFF";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(badgeText, 84, 128);

  // 6 progress segments
  const segW = 52;
  const gap = 10;
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = i < activeSegs ? "#FACC15" : "rgba(255,255,255,0.20)";
    ctx.beginPath();
    ctx.roundRect(84 + i * (segW + gap), 166, segW, 14, 7);
    ctx.fill();
  }

  // Topic pill
  if (pillText) {
    ctx.font = '800 34px "Segoe UI", Arial, sans-serif';
    const textW = ctx.measureText(pillText).width;
    const pillW = textW + 64;
    ctx.fillStyle = pillBg;
    ctx.shadowColor = "rgba(0,0,0,0.25)";
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.roundRect(54, 236, pillW, 64, 32);
    ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.fillStyle = "#FFFFFF";
    ctx.fillText(pillText, 86, 269);
  }
  ctx.restore();
}

function drawSubtitleAndDots(
  ctx: CanvasRenderingContext2D,
  fullText: string,
  highlightWords: string[],
  activeDot: number
) {
  ctx.save();
  // Bold bottom-center subtitle (#FFFFFF base, #EAB308 highlight word, #141020 outline)
  const words = fullText.split(" ");
  ctx.font = '900 44px "Arial Black", "Segoe UI", sans-serif';
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";

  // Wrap into up to 2 lines cleanly
  const lines: string[][] = [[]];
  let curW = 0;
  const maxW = 860;
  for (const word of words) {
    const ww = ctx.measureText(word + " ").width;
    if (lines[lines.length - 1].length > 0 && curW + ww > maxW) {
      lines.push([word]);
      curW = ww;
    } else {
      lines[lines.length - 1].push(word);
      curW += ww;
    }
  }

  const startY = H - 245 - (lines.length - 1) * 56;
  lines.forEach((lineWords, li) => {
    const lineText = lineWords.join(" ");
    const lineW = ctx.measureText(lineText).width;
    let cursorX = (W - lineW) * 0.5;
    const yy = startY + li * 58;

    for (const w of lineWords) {
      const clean = w.toLowerCase();
      const isHl = highlightWords.some((hw) => clean.includes(hw.toLowerCase().replace(/[^a-z0-9]/gi, "")));
      ctx.lineWidth = 10;
      ctx.lineJoin = "round";
      ctx.strokeStyle = "#141020";
      ctx.strokeText(w, cursorX, yy);
      ctx.fillStyle = isHl ? "#EAB308" : "#FFFFFF";
      ctx.fillText(w, cursorX, yy);
      cursorX += ctx.measureText(w + " ").width;
    }
  });

  // 4 Pagination dots at bottom center edge
  for (let d = 0; d < 4; d++) {
    const dx = W * 0.5 + (d - 1.5) * 32;
    const dy = H - 96;
    ctx.fillStyle = d === activeDot ? "#FACC15" : "rgba(255,255,255,0.34)";
    ctx.beginPath();
    ctx.arc(dx, dy, d === activeDot ? 10 : 7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function renderIsometricEduShowcase(
  targetCtx: CanvasRenderingContext2D,
  w: number,
  h: number,
  elapsedSec: number
) {
  const safeT = Number.isFinite(elapsedSec) ? elapsedSec : 0;
  const t = ((safeT % ISOMETRIC_DURATION_SEC) + ISOMETRIC_DURATION_SEC) % ISOMETRIC_DURATION_SEC;

  targetCtx.save();
  targetCtx.clearRect(0, 0, w, h);
  const scale = Math.max(w / W, h / H);
  const dx = (w - W * scale) * 0.5;
  const dy = (h - H * scale) * 0.5;
  targetCtx.translate(dx, dy);
  targetCtx.scale(scale, scale);

  // Scene timelines from JSON:
  // Scene 1: 0.0 - 2.3
  // Scene 2: 2.3 - 5.0 (dip 5.0 - 5.2)
  // Scene 3: 5.2 - 8.0 (dip 8.0 - 8.2)
  // Scene 4: 8.2 - 8.816
  let sceneId: 1 | 2 | 3 | 4 = 1;
  if (t >= 8.1) sceneId = 4;
  else if (t >= 5.1) sceneId = 3;
  else if (t >= 2.3) sceneId = 2;

  const bgColor =
    sceneId <= 2 ? "#C9AD82" : sceneId === 3 ? "#746D99" : "#262247";
  const platColor =
    sceneId <= 2 ? "#DFC6A1" : sceneId === 3 ? "#948CB8" : "#454073";

  // 1. Ambient background
  targetCtx.fillStyle = bgColor;
  targetCtx.fillRect(0, 0, W, H);

  // Isometric ground diamond platform
  targetCtx.fillStyle = platColor;
  targetCtx.beginPath();
  targetCtx.moveTo(W * 0.5, 810);
  targetCtx.lineTo(W * 0.94, 1085);
  targetCtx.lineTo(W * 0.5, 1365);
  targetCtx.lineTo(W * 0.06, 1085);
  targetCtx.closePath();
  targetCtx.fill();

  // Isometric platform extruded thickness
  targetCtx.fillStyle = lerpHex(platColor, "#141020", 0.22);
  targetCtx.beginPath();
  targetCtx.moveTo(W * 0.06, 1085);
  targetCtx.lineTo(W * 0.5, 1365);
  targetCtx.lineTo(W * 0.5, 1405);
  targetCtx.lineTo(W * 0.06, 1125);
  targetCtx.closePath();
  targetCtx.fill();

  targetCtx.fillStyle = lerpHex(platColor, "#141020", 0.36);
  targetCtx.beginPath();
  targetCtx.moveTo(W * 0.5, 1365);
  targetCtx.lineTo(W * 0.94, 1085);
  targetCtx.lineTo(W * 0.94, 1125);
  targetCtx.lineTo(W * 0.5, 1405);
  targetCtx.closePath();
  targetCtx.fill();

  // Ambient details: cylindrical fence posts & sparse desert grass blades
  const postCoords = [[175, 1070], [235, 1035], [840, 1020], [900, 1055]];
  for (const [px, py] of postCoords) {
    targetCtx.fillStyle = sceneId <= 2 ? "#A68763" : "#5D5782";
    targetCtx.beginPath();
    targetCtx.roundRect(px - 10, py - 52, 20, 56, 8);
    targetCtx.fill();
  }
  const grassCoords = [[220, 1165], [820, 1185], [310, 1265]];
  targetCtx.strokeStyle = sceneId <= 2 ? "#9C895E" : "#6D6894";
  targetCtx.lineWidth = 6;
  targetCtx.lineCap = "round";
  for (const [gx, gy] of grassCoords) {
    targetCtx.beginPath();
    targetCtx.moveTo(gx, gy);
    targetCtx.lineTo(gx - 8, gy - 26);
    targetCtx.moveTo(gx, gy);
    targetCtx.lineTo(gx + 9, gy - 24);
    targetCtx.stroke();
  }

  // 2. Upper-right rotating sun (Scenes 1 & 2)
  if (sceneId <= 2) {
    const sunX = 855;
    const sunY = 395;
    targetCtx.save();
    targetCtx.translate(sunX, sunY);
    targetCtx.rotate(t * 0.55);
    targetCtx.strokeStyle = "#FACC15";
    targetCtx.lineWidth = 10;
    targetCtx.lineCap = "round";
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      targetCtx.beginPath();
      targetCtx.moveTo(Math.cos(a) * 96, Math.sin(a) * 96);
      targetCtx.lineTo(Math.cos(a) * 132, Math.sin(a) * 132);
      targetCtx.stroke();
    }
    targetCtx.restore();

    const sunHalo = targetCtx.createRadialGradient(sunX, sunY, 30, sunX, sunY, 175);
    sunHalo.addColorStop(0, "rgba(250, 204, 21, 0.55)");
    sunHalo.addColorStop(1, "rgba(250, 204, 21, 0)");
    targetCtx.fillStyle = sunHalo;
    targetCtx.beginPath();
    targetCtx.arc(sunX, sunY, 175, 0, Math.PI * 2);
    targetCtx.fill();

    targetCtx.fillStyle = "#FACC15";
    targetCtx.beginPath();
    targetCtx.arc(sunX, sunY, 76, 0, Math.PI * 2);
    targetCtx.fill();
  }

  // 3. Isometric 3D House state across beats
  let roofCol = "#94A3B8";
  if (sceneId === 2) {
    const heatK = clamp((t - 3.2) / 0.8, 0, 1);
    roofCol = lerpHex("#94A3B8", "#DC4C4C", heatK);
  } else if (sceneId === 3) {
    const coolK = clamp((t - 6.3) / 0.9, 0, 1);
    roofCol = lerpHex("#DC4C4C", "#94A3B8", coolK);
  }
  const hasVent = sceneId >= 3;
  const ventOpenAmt = sceneId === 3 ? easeOutCubic((t - 5.4) / 0.6) : sceneId === 4 ? 1 : 0;

  drawIsometricHouse(targetCtx, W * 0.5, 1085, roofCol, hasVent, ventOpenAmt, sceneId === 4);

  // 4. Scene-specific diagrams & overlays
  if (sceneId === 1) {
    drawTopProgressCard(targetCtx, "1 Atap", 1, "Kenapa rumah panas?", "#252958");
    drawSubtitleAndDots(targetCtx, "Kenapa rumah terasa panas siang hari?", ["panas", "hari?"], 0);
  } else if (sceneId === 2) {
    if (t >= 3.0) {
      drawDashedArrow(targetCtx, 780, 470, 680, 610, 565, 765, "#FFFFFF", 9, t - 3.0);
    }
    if (t >= 3.5) {
      // Temperature callout "60°C" left of roof
      const pop = easeOutBack((t - 3.5) / 0.35);
      targetCtx.save();
      targetCtx.translate(225, 745);
      targetCtx.scale(pop, pop);
      targetCtx.fillStyle = "#1E224B";
      targetCtx.strokeStyle = "#FACC15";
      targetCtx.lineWidth = 6;
      targetCtx.beginPath();
      targetCtx.roundRect(-96, -46, 192, 92, 22);
      targetCtx.fill();
      targetCtx.stroke();
      targetCtx.font = '900 44px "Arial Black", sans-serif';
      targetCtx.fillStyle = "#FACC15";
      targetCtx.textAlign = "center";
      targetCtx.textBaseline = "middle";
      targetCtx.fillText("60°C", 0, 2);
      targetCtx.restore();

      // 3 Rising wavy #F87171 heat waves above roof
      targetCtx.save();
      targetCtx.strokeStyle = "#F87171";
      targetCtx.lineWidth = 9;
      targetCtx.lineCap = "round";
      for (let wIdx = 0; wIdx < 3; wIdx++) {
        const wx = 430 + wIdx * 72;
        const wyBase = 790 - ((t * 95 + wIdx * 28) % 85);
        targetCtx.beginPath();
        for (let sy = 0; sy <= 90; sy += 15) {
          const sx = wx + Math.sin(sy * 0.09 + t * 8 + wIdx) * 14;
          if (sy === 0) targetCtx.moveTo(sx, wyBase);
          else targetCtx.lineTo(sx, wyBase - sy);
        }
        targetCtx.stroke();
      }
      targetCtx.restore();
    }
    drawTopProgressCard(
      targetCtx,
      "1 Atap",
      1,
      t >= 3.0 ? "Panas masuk lewat atap" : "Kenapa rumah panas?",
      t >= 3.0 ? "#E05A6D" : "#252958"
    );
    drawSubtitleAndDots(
      targetCtx,
      "Atap seng bisa mencapai enam puluh derajat.",
      ["Atap", "seng", "mencapai", "puluh", "derajat."],
      1
    );
  } else if (sceneId === 3) {
    if (t >= 6.0) {
      // Cool air in through window & door
      drawDashedArrow(targetCtx, 175, 1185, 290, 1165, 410, 1105, "#BAE6FD", 9, t - 6.0);
      drawDashedArrow(targetCtx, 235, 1020, 310, 1030, 380, 1055, "#BAE6FD", 8, t - 6.0);
    }
    if (t >= 6.5) {
      // Hot air rising out of roof vent
      drawDashedArrow(targetCtx, 526, 865, 515, 755, 540, 645, "#BAE6FD", 9, t - 6.5);
    }
    drawTopProgressCard(
      targetCtx,
      "2 Ventilasi",
      2,
      t >= 6.0 ? "Ventilasi silang" : null,
      "#EA7E24"
    );
    drawSubtitleAndDots(
      targetCtx,
      "Pasang plafon dan ventilasi, panasnya keluar.",
      ["plafon", "ventilasi,", "keluar."],
      2
    );
  } else {
    drawTopProgressCard(targetCtx, "3 Hasil", 3, null, "#1E224B");
    // Summary checklist card ("Plafon", "Ventilasi", "Cat terang")
    const items = ["Plafon", "Ventilasi", "Cat terang"];
    targetCtx.save();
    targetCtx.fillStyle = "#1E224B";
    targetCtx.strokeStyle = "rgba(186, 230, 253, 0.35)";
    targetCtx.lineWidth = 4;
    targetCtx.beginPath();
    targetCtx.roundRect(580, 560, 420, 250, 24);
    targetCtx.fill();
    targetCtx.stroke();
    targetCtx.font = '800 34px "Segoe UI", Arial, sans-serif';
    targetCtx.textBaseline = "middle";
    items.forEach((label, idx) => {
      const iy = 620 + idx * 66;
      targetCtx.fillStyle = "#22C55E";
      targetCtx.beginPath();
      targetCtx.arc(628, iy, 18, 0, Math.PI * 2);
      targetCtx.fill();
      targetCtx.strokeStyle = "#FFFFFF";
      targetCtx.lineWidth = 5;
      targetCtx.beginPath();
      targetCtx.moveTo(619, iy);
      targetCtx.lineTo(626, iy + 7);
      targetCtx.lineTo(638, iy - 7);
      targetCtx.stroke();
      targetCtx.fillStyle = "#FFFFFF";
      targetCtx.textAlign = "left";
      targetCtx.fillText(label, 662, iy + 2);
    });
    targetCtx.restore();

    drawSubtitleAndDots(targetCtx, "Hasilnya, suhu turun sekitar empat derajat.", ["Hasilnya,"], 3);
  }

  // Dip to #17152B transition flashes between Scene 2->3 and 3->4
  let dipAlpha = 0;
  if (t >= 4.95 && t <= 5.25) {
    dipAlpha = 1 - Math.abs(t - 5.1) / 0.15;
  } else if (t >= 7.95 && t <= 8.25) {
    dipAlpha = 1 - Math.abs(t - 8.1) / 0.15;
  }
  if (dipAlpha > 0.01) {
    targetCtx.fillStyle = `rgba(23, 21, 43, ${clamp(dipAlpha, 0, 1)})`;
    targetCtx.fillRect(0, 0, W, H);
  }

  targetCtx.restore();
}

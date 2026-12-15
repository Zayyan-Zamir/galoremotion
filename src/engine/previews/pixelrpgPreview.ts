const W = 1080;
const H = 1920;
const LW = 180;
const LH = 320;
const FPS = 12;
const END = 8;

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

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

const FONT: Record<string, string[]> = {
  A: ["010", "101", "111", "101", "101"],
  B: ["110", "101", "110", "101", "110"],
  C: ["011", "100", "100", "100", "011"],
  D: ["110", "101", "101", "101", "110"],
  E: ["111", "100", "110", "100", "111"],
  F: ["111", "100", "110", "100", "100"],
  G: ["011", "100", "101", "101", "011"],
  H: ["101", "101", "111", "101", "101"],
  I: ["111", "010", "010", "010", "111"],
  J: ["001", "001", "001", "101", "010"],
  K: ["101", "101", "110", "101", "101"],
  L: ["100", "100", "100", "100", "111"],
  M: ["101", "111", "111", "101", "101"],
  N: ["110", "101", "101", "101", "101"],
  O: ["010", "101", "101", "101", "010"],
  P: ["110", "101", "110", "100", "100"],
  Q: ["010", "101", "101", "111", "011"],
  R: ["110", "101", "110", "101", "101"],
  S: ["011", "100", "010", "001", "110"],
  T: ["111", "010", "010", "010", "010"],
  U: ["101", "101", "101", "101", "111"],
  V: ["101", "101", "101", "101", "010"],
  W: ["101", "101", "111", "111", "101"],
  X: ["101", "101", "010", "101", "101"],
  Y: ["101", "101", "010", "010", "010"],
  Z: ["111", "001", "010", "100", "111"],
  "0": ["111", "101", "101", "101", "111"],
  "1": ["010", "110", "010", "010", "111"],
  "2": ["110", "001", "010", "100", "111"],
  "3": ["110", "001", "010", "001", "110"],
  "4": ["101", "101", "111", "001", "001"],
  "5": ["111", "100", "110", "001", "110"],
  "6": ["011", "100", "111", "101", "111"],
  "7": ["111", "001", "010", "010", "010"],
  "8": ["111", "101", "111", "101", "111"],
  "9": ["111", "101", "111", "001", "110"],
  "+": ["000", "010", "111", "010", "000"],
  "-": ["000", "000", "111", "000", "000"],
  "!": ["010", "010", "010", "000", "010"],
  ":": ["000", "010", "000", "010", "000"],
  ".": ["000", "000", "000", "000", "010"],
  "%": ["101", "001", "010", "100", "101"],
  " ": ["000", "000", "000", "000", "000"],
};

interface LootItem {
  type: "coin" | "gem" | "star";
  spawn: number;
  dur: number;
  vx: number;
  vy: number;
  g: number;
  phase: number;
}

interface SparkleItem {
  x: number;
  y: number;
  period: number;
  offset: number;
  col: string;
}

let cachedLoot: LootItem[] | null = null;
let cachedSparkles: SparkleItem[] | null = null;
let cachedLogicalCanvas: HTMLCanvasElement | null = null;

function getLogicalCanvas(): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;
  if (!cachedLogicalCanvas) {
    cachedLogicalCanvas = document.createElement("canvas");
    cachedLogicalCanvas.width = LW;
    cachedLogicalCanvas.height = LH;
  }
  return cachedLogicalCanvas;
}

function getParticles(): { loot: LootItem[]; sparkles: SparkleItem[] } {
  if (cachedLoot && cachedSparkles) {
    return { loot: cachedLoot, sparkles: cachedSparkles };
  }
  const rng = mulberry32(160999);
  const loot: LootItem[] = [];
  const types: ("coin" | "gem" | "star")[] = ["coin", "gem", "star"];
  for (let i = 0; i < 24; i++) {
    loot.push({
      type: types[i % 3],
      spawn: 3.6 + (i % 8) * 0.14 + rng() * 0.08,
      dur: 1.45 + rng() * 0.75,
      vx: (rng() - 0.5) * 96,
      vy: -95 - rng() * 75,
      g: 145,
      phase: rng() * 6.28,
    });
  }
  const sparkles: SparkleItem[] = [];
  for (let i = 0; i < 18; i++) {
    sparkles.push({
      x: 16 + Math.floor(rng() * 148),
      y: 66 + Math.floor(rng() * 140),
      period: 0.8 + rng() * 1.2,
      offset: rng() * 2.0,
      col: i % 2 === 0 ? "#FACC15" : "#A5B4FC",
    });
  }
  cachedLoot = loot;
  cachedSparkles = sparkles;
  return { loot, sparkles };
}

function px(
  lctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  col: string
): void {
  lctx.fillStyle = col;
  lctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function drawPixelText(
  lctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  col: string,
  scale = 1,
  shadowCol: string | null = null,
  align: "left" | "center" | "right" = "left"
): void {
  const str = text.toUpperCase();
  const charW = 4 * scale;
  const totalW = str.length * charW - scale;
  let startX = Math.round(x);
  if (align === "center") startX = Math.round(x - totalW / 2);
  else if (align === "right") startX = Math.round(x - totalW);

  for (let i = 0; i < str.length; i++) {
    const glyph = FONT[str[i]] || FONT[" "];
    const gx = startX + i * charW;
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 3; c++) {
        if (glyph[r][c] === "1") {
          if (shadowCol) {
            px(lctx, gx + c * scale, y + r * scale + scale, scale, scale, shadowCol);
          }
          px(lctx, gx + c * scale, y + r * scale, scale, scale, col);
        }
      }
    }
  }
}

function drawTorch(
  lctx: CanvasRenderingContext2D,
  tx: number,
  ty: number,
  f4: number
): void {
  const glowR = f4 % 2 === 0 ? 15 : 13;
  px(lctx, tx - glowR, ty - glowR - 4, glowR * 2 + 4, glowR * 2 + 4, "rgba(250, 204, 21, 0.08)");
  px(lctx, tx - 8, ty - 12, 20, 20, "rgba(249, 115, 22, 0.14)");

  px(lctx, tx, ty + 2, 4, 12, "#78350F");
  px(lctx, tx + 1, ty + 2, 2, 11, "#92400E");
  px(lctx, tx - 1, ty + 6, 6, 2, "#64748B");
  px(lctx, tx, ty, 4, 2, "#475569");

  const f = f4 % 4;
  if (f === 0) {
    px(lctx, tx - 1, ty - 6, 6, 6, "#EA580C");
    px(lctx, tx, ty - 9, 4, 7, "#FACC15");
    px(lctx, tx + 1, ty - 6, 2, 4, "#FEF9C3");
    px(lctx, tx + 2, ty - 12, 1, 2, "#FACC15");
  } else if (f === 1) {
    px(lctx, tx - 1, ty - 7, 6, 7, "#EA580C");
    px(lctx, tx + 1, ty - 10, 3, 8, "#FACC15");
    px(lctx, tx + 1, ty - 6, 2, 4, "#FEF9C3");
    px(lctx, tx, ty - 13, 1, 2, "#FACC15");
  } else if (f === 2) {
    px(lctx, tx - 2, ty - 6, 7, 6, "#EA580C");
    px(lctx, tx, ty - 8, 4, 6, "#FACC15");
    px(lctx, tx + 1, ty - 5, 2, 3, "#FEF9C3");
    px(lctx, tx + 3, ty - 11, 1, 2, "#F97316");
  } else {
    px(lctx, tx - 1, ty - 7, 5, 7, "#EA580C");
    px(lctx, tx, ty - 10, 4, 8, "#FACC15");
    px(lctx, tx + 1, ty - 7, 2, 5, "#FEF9C3");
  }
}

function drawDungeonBackground(lctx: CanvasRenderingContext2D, frameIdx: number): void {
  px(lctx, 0, 0, LW, LH, "#141026");
  px(lctx, 0, 52, LW, 134, "#211B3D");

  const brickCols = ["#2A224D", "#1B1533"];
  for (let row = 0; row < 11; row++) {
    const by = 52 + row * 12;
    const offset = (row % 2) * 12;
    px(lctx, 0, by + 11, LW, 1, "#141026");
    for (let col = -1; col < 9; col++) {
      const bx = col * 24 + offset;
      px(lctx, bx, by, 1, 11, "#141026");
      if ((row + col) % 3 === 0) {
        px(lctx, bx + 2, by + 2, 20, 8, brickCols[(row + col) & 1]);
      }
    }
  }

  const ax = 66;
  const ay = 86;
  const aw = 48;
  const ah = 100;
  px(lctx, ax - 2, ay + 12, aw + 4, ah - 12, "#141026");
  px(lctx, ax + 4, ay + 4, aw - 8, ah - 4, "#141026");
  px(lctx, ax + 10, ay, aw - 20, ah, "#141026");
  px(lctx, ax - 2, ay + 12, 2, ah - 12, "#342A5E");
  px(lctx, ax + aw, ay + 12, 2, ah - 12, "#342A5E");
  px(lctx, ax + 10, ay, aw - 20, 2, "#342A5E");
  px(lctx, ax + 14, ay + 18, 20, 24, "#0D0A1A");
  px(lctx, ax + 20, ay + 18, 2, 24, "#2A224D");
  px(lctx, ax + 26, ay + 18, 2, 24, "#2A224D");
  px(lctx, ax + 14, ay + 28, 20, 2, "#2A224D");

  px(lctx, 0, 186, LW, LH - 186, "#1A1430");
  px(lctx, 0, 186, LW, 2, "#342A5E");
  for (let r = 0; r < 6; r++) {
    const fy = 194 + r * 14;
    px(lctx, 0, fy, LW, 1, "#141026");
    const off = (r % 2) * 15;
    for (let c = -1; c < 8; c++) {
      const fx = c * 30 + off;
      px(lctx, fx, fy, 1, 14, "#141026");
      if ((r + c) % 2 === 0) {
        px(lctx, fx + 2, fy + 2, 26, 10, "#211B3D");
      }
    }
  }

  drawTorch(lctx, 24, 114, frameIdx);
  drawTorch(lctx, 150, 114, (frameIdx + 2) % 4);
}

function drawTreasureChest(
  lctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  openMix: number,
  glowPulse: number
): void {
  const x = Math.round(cx - 18);
  const y = Math.round(cy - 12);

  px(lctx, x - 2, y + 22, 40, 4, "#0D0A1A");

  if (openMix > 0.1) {
    const beamH = Math.round(95 * openMix);
    const beamW = Math.round(28 + glowPulse * 4);
    const bx = Math.round(cx - beamW / 2);
    px(lctx, bx, y + 6 - beamH, beamW, beamH, "rgba(250, 204, 21, 0.16)");
    px(lctx, bx + 5, y + 6 - beamH, beamW - 10, beamH, "rgba(254, 240, 138, 0.24)");
    px(lctx, cx - 4, y + 6 - beamH, 8, beamH, "rgba(255, 255, 255, 0.22)");
  }

  px(lctx, x, y + 8, 36, 16, "#78350F");
  px(lctx, x + 2, y + 10, 32, 12, "#92400E");
  px(lctx, x + 2, y + 15, 32, 1, "#451A03");
  px(lctx, x, y + 8, 36, 2, "#FACC15");
  px(lctx, x, y + 22, 36, 2, "#CA8A04");
  px(lctx, x, y + 8, 3, 16, "#FACC15");
  px(lctx, x + 33, y + 8, 3, 16, "#FACC15");

  if (openMix > 0.15) {
    px(lctx, x + 3, y + 6, 30, 5, "#141026");
    px(lctx, x + 5, y + 7, 26, 3, "#FACC15");
    px(lctx, x + 8, y + 6, 18, 2, "#FEF08A");
  }

  const lidShift = Math.round(openMix * 10);
  const lidH = openMix > 0.4 ? 7 : 10;
  const ly = y - lidShift;
  px(lctx, x + 1, ly, 34, lidH, "#92400E");
  px(lctx, x + 3, ly + 2, 30, lidH - 3, "#B45309");
  px(lctx, x, ly, 36, 2, "#FACC15");
  px(lctx, x, ly + lidH - 1, 36, 2, "#EAB308");
  px(lctx, x, ly, 3, lidH, "#FACC15");
  px(lctx, x + 33, ly, 3, lidH, "#FACC15");

  px(lctx, cx - 3, y + 7 - Math.round(openMix * 4), 6, 6, "#FEF08A");
  px(lctx, cx - 2, y + 8 - Math.round(openMix * 4), 4, 4, "#CA8A04");
  px(lctx, cx - 1, y + 9 - Math.round(openMix * 4), 2, 2, "#141026");
}

function drawFacelessKnight(
  lctx: CanvasRenderingContext2D,
  kx: number,
  ky: number,
  opts: {
    walkStep: number;
    jumpY: number;
    cheer: boolean;
    wave: boolean;
    frameIdx: number;
  }
): void {
  const { walkStep, jumpY, cheer, wave, frameIdx } = opts;
  const x = Math.round(kx);
  const y = Math.round(ky - jumpY);

  px(lctx, x - 8, Math.round(ky) + 12, 16, 3, "#0D0A1A");

  const bob = walkStep % 2 === 1 ? -1 : 0;

  const capeWave = frameIdx % 2 === 0 ? 0 : 1;
  px(lctx, x - 10, y - 4 + bob, 5, 13, "#4F46E5");
  px(lctx, x - 11 - capeWave, y + 2 + bob, 4, 8, "#A5B4FC");

  const leftLegY = walkStep === 1 ? -2 : 0;
  const rightLegY = walkStep === 3 ? -2 : 0;
  px(lctx, x - 5, y + 6 + leftLegY, 4, 6, "#475569");
  px(lctx, x - 5, y + 10 + leftLegY, 5, 2, "#CBD5E1");
  px(lctx, x + 1, y + 6 + rightLegY, 4, 6, "#475569");
  px(lctx, x + 1, y + 10 + rightLegY, 5, 2, "#CBD5E1");

  px(lctx, x - 6, y - 4 + bob, 12, 10, "#64748B");
  px(lctx, x - 5, y - 3 + bob, 10, 7, "#CBD5E1");
  px(lctx, x - 3, y - 2 + bob, 4, 4, "#F8FAFC");
  px(lctx, x - 6, y + 3 + bob, 12, 2, "#FACC15");

  if (cheer) {
    px(lctx, x - 9, y - 10 + bob, 3, 7, "#94A3B8");
    px(lctx, x - 9, y - 12 + bob, 3, 3, "#F8FAFC");
    px(lctx, x + 6, y - 10 + bob, 3, 7, "#94A3B8");
    px(lctx, x + 6, y - 12 + bob, 3, 3, "#F8FAFC");
  } else if (wave) {
    const wOff = frameIdx % 2 === 0 ? -1 : 1;
    px(lctx, x - 9, y - 3 + bob, 3, 7, "#94A3B8");
    px(lctx, x + 6, y - 11 + bob + wOff, 3, 8, "#94A3B8");
    px(lctx, x + 6 + (wOff > 0 ? 1 : 0), y - 13 + bob + wOff, 3, 3, "#F8FAFC");
  } else {
    const armSwing = walkStep === 1 ? -1 : walkStep === 3 ? 1 : 0;
    px(lctx, x - 9, y - 3 + bob + armSwing, 3, 7, "#94A3B8");
    px(lctx, x + 6, y - 3 + bob - armSwing, 3, 7, "#94A3B8");
  }

  const hy = y - 17 + bob;
  px(lctx, x - 3, hy - 4, 6, 3, "#A5B4FC");
  px(lctx, x - 5, hy - 3, 3, 3, "#818CF8");
  px(lctx, x - 1, hy - 2, 2, 2, "#FACC15");

  px(lctx, x - 6, hy, 12, 13, "#475569");
  px(lctx, x - 7, hy + 2, 14, 9, "#64748B");
  px(lctx, x - 5, hy + 1, 10, 10, "#CBD5E1");
  px(lctx, x - 4, hy + 4, 8, 5, "#E2E8F0");
  px(lctx, x - 3, hy + 5, 5, 2, "#F8FAFC");
  px(lctx, x - 4, hy + 10, 8, 2, "#94A3B8");
}

function drawExclamationMark(
  lctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  popScale: number
): void {
  const s = popScale > 1.1 ? 2 : 1;
  px(lctx, x - 2, y - 13, 5, 13, "#141026");
  px(lctx, x - 1, y - 12, 3, 7, "#FACC15");
  px(lctx, x - 1, y - 12, 2, 2, "#FEF08A");
  px(lctx, x - 1, y - 3, 3, 2 * s > 2 ? 3 : 2, "#FACC15");
}

function drawLootParticle(
  lctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  type: "coin" | "gem" | "star",
  phase: number
): void {
  const ix = Math.round(x);
  const iy = Math.round(y);
  if (type === "coin") {
    const spin = Math.cos(phase);
    const w = Math.abs(spin) > 0.45 ? 5 : 3;
    px(lctx, ix - Math.floor(w / 2), iy - 3, w, 6, "#CA8A04");
    px(lctx, ix - Math.floor(w / 2) + 1, iy - 2, Math.max(1, w - 2), 4, "#FACC15");
    px(lctx, ix, iy - 2, 1, 2, "#FEF9C3");
  } else if (type === "gem") {
    px(lctx, ix - 2, iy - 3, 4, 6, "#15803D");
    px(lctx, ix - 3, iy - 1, 6, 2, "#22C55E");
    px(lctx, ix - 1, iy - 2, 2, 4, "#4ADE80");
    px(lctx, ix - 1, iy - 2, 1, 1, "#F8FAFC");
  } else {
    px(lctx, ix, iy - 3, 1, 7, "#FACC15");
    px(lctx, ix - 3, iy, 7, 1, "#FACC15");
    px(lctx, ix - 1, iy - 1, 3, 3, "#FEF9C3");
  }
}

function drawTopHUD(
  lctx: CanvasRenderingContext2D,
  xpRatio: number,
  isLevelUp: boolean,
  frameIdx: number
): void {
  px(lctx, 8, 8, LW - 16, 36, "#141026");
  px(lctx, 8, 8, LW - 16, 1, "#F8FAFC");
  px(lctx, 8, 43, LW - 16, 1, "#F8FAFC");
  px(lctx, 8, 8, 1, 36, "#F8FAFC");
  px(lctx, LW - 9, 8, 1, 36, "#F8FAFC");

  px(lctx, 10, 10, LW - 20, 1, "#A5B4FC");
  px(lctx, 10, 41, LW - 20, 1, "#A5B4FC");
  px(lctx, 10, 10, 1, 32, "#A5B4FC");
  px(lctx, LW - 11, 10, 1, 32, "#A5B4FC");

  const lvText = isLevelUp ? "LV 08" : "LV 07";
  drawPixelText(lctx, lvText, 16, 15, isLevelUp ? "#FACC15" : "#F8FAFC", 1, "#0D0A1A");

  const barX = 46;
  const barY = 15;
  const barW = 114;
  const barH = 7;
  px(lctx, barX, barY, barW, barH, "#0D0A1A");
  px(lctx, barX, barY, barW, 1, "#475569");
  px(lctx, barX, barY + barH - 1, barW, 1, "#475569");

  const fillW = Math.round((barW - 2) * clamp(xpRatio, 0, 1));
  if (fillW > 0) {
    px(lctx, barX + 1, barY + 1, fillW, barH - 2, "#22C55E");
    px(lctx, barX + 1, barY + 1, fillW, 2, "#4ADE80");
  }

  if (isLevelUp) {
    const blinkCol = frameIdx % 2 === 0 ? "#FACC15" : "#22C55E";
    drawPixelText(lctx, "LEVEL UP! +999 XP", 90, 29, blinkCol, 1, "#0D0A1A", "center");
  } else {
    drawPixelText(
      lctx,
      "XP " + Math.round(xpRatio * 100) + "%",
      160,
      29,
      "#A5B4FC",
      1,
      "#0D0A1A",
      "right"
    );
  }
}

function drawRPGDialogBox(
  lctx: CanvasRenderingContext2D,
  openMix: number,
  line1: string,
  line2: string,
  frameIdx: number
): void {
  if (openMix <= 0.05) return;
  const fullH = 54;
  const curH = Math.max(8, Math.round(fullH * openMix));
  const bx = 8;
  const by = Math.round(LH - 14 - fullH / 2 - curH / 2);
  const bw = LW - 16;

  px(lctx, bx, by, bw, curH, "#141026");
  px(lctx, bx, by, bw, 1, "#F8FAFC");
  px(lctx, bx, by + curH - 1, bw, 1, "#F8FAFC");
  px(lctx, bx, by, 1, curH, "#F8FAFC");
  px(lctx, bx + bw - 1, by, 1, curH, "#F8FAFC");

  if (curH >= 14) {
    px(lctx, bx + 2, by + 2, bw - 4, 1, "#A5B4FC");
    px(lctx, bx + 2, by + curH - 3, bw - 4, 1, "#A5B4FC");
    px(lctx, bx + 2, by + 2, 1, curH - 4, "#A5B4FC");
    px(lctx, bx + bw - 3, by + 2, 1, curH - 4, "#A5B4FC");
  }

  if (openMix > 0.85) {
    drawPixelText(lctx, line1, bx + 10, by + 11, "#FACC15", 1, "#0D0A1A");
    drawPixelText(lctx, line2, bx + 10, by + 23, "#F8FAFC", 1, "#0D0A1A");
    if (frameIdx % 2 === 0) {
      const ax = bx + bw - 14;
      const ay = by + curH - 11;
      px(lctx, ax, ay, 5, 1, "#F8FAFC");
      px(lctx, ax + 1, ay + 1, 3, 1, "#F8FAFC");
      px(lctx, ax + 2, ay + 2, 1, 1, "#F8FAFC");
    }
  }
}

export function renderPixelrpgShowcase(
  targetCtx: CanvasRenderingContext2D,
  w: number,
  h: number,
  elapsedSec: number
): void {
  const safeT = Number.isFinite(elapsedSec) ? elapsedSec : 0;
  const wrappedT = ((safeT % END) + END) % END;
  const frameIdx = Math.floor(wrappedT * FPS) % (END * FPS);
  const qt = frameIdx / FPS;

  const lc = getLogicalCanvas();
  if (!lc) return;
  const lctx = lc.getContext("2d");
  if (!lctx) return;
  lctx.imageSmoothingEnabled = false;

  drawDungeonBackground(lctx, frameIdx % 4);

  let chestOpen = 0;
  if (qt >= 2.5 && qt < 3.1) {
    chestOpen = easeOutCubic((qt - 2.5) / 0.6);
  } else if (qt >= 3.1 && qt < 6.9) {
    chestOpen = 1;
  } else if (qt >= 6.9 && qt < 7.5) {
    chestOpen = 1 - easeOutCubic((qt - 6.9) / 0.6);
  }
  const glowPulse = frameIdx % 2;
  drawTreasureChest(lctx, 108, 200, chestOpen, glowPulse);

  let kx = 32;
  let walkStep = 0;
  let jumpY = 0;
  let cheer = false;
  let wave = false;

  if (qt < 2.45) {
    const u = qt / 2.45;
    kx = lerp(32, 72, u);
    walkStep = frameIdx % 4;
  } else if (qt < 3.6) {
    kx = 72;
    if (qt < 2.8) jumpY = 3;
  } else if (qt < 6.2) {
    kx = 72;
    cheer = true;
    const bouncePhase = ((qt - 3.6) * 2.8) % 1;
    jumpY = Math.round(Math.sin(bouncePhase * Math.PI) * 14);
  } else if (qt < 7.2) {
    kx = 72;
    wave = true;
  } else {
    const u = (qt - 7.2) / 0.8;
    kx = lerp(72, 32, u);
    walkStep = frameIdx % 4;
  }

  drawFacelessKnight(lctx, kx, 202, { walkStep, jumpY, cheer, wave, frameIdx });

  if (qt >= 2.5 && qt < 3.6) {
    const pop = qt < 2.75 ? 1.2 : 1.0;
    drawExclamationMark(lctx, kx, 174 - jumpY, pop);
  }

  const { loot, sparkles } = getParticles();
  for (let i = 0; i < loot.length; i++) {
    const p = loot[i];
    const age = qt - p.spawn;
    if (age <= 0 || age >= p.dur) continue;
    const lx = 108 + p.vx * age;
    const ly = 194 + p.vy * age + 0.5 * p.g * age * age;
    drawLootParticle(lctx, lx, ly, p.type, p.phase + age * 10);
  }

  if (qt >= 3.6 && qt < 6.5) {
    for (let i = 0; i < sparkles.length; i++) {
      const s = sparkles[i];
      const phase = ((qt + s.offset) / s.period) % 1;
      if (phase < 0.45) {
        px(lctx, s.x, s.y - 1, 1, 3, s.col);
        px(lctx, s.x - 1, s.y, 3, 1, s.col);
      }
    }
  }

  let xpRatio = 0.62;
  if (qt >= 3.6 && qt < 4.5) {
    xpRatio = lerp(0.62, 1.0, easeOutCubic((qt - 3.6) / 0.9));
  } else if (qt >= 4.5 && qt < 7.2) {
    xpRatio = 1.0;
  } else if (qt >= 7.2) {
    xpRatio = lerp(1.0, 0.62, (qt - 7.2) / 0.8);
  }
  const isLevelUp = qt >= 4.4 && qt < 7.2;
  drawTopHUD(lctx, xpRatio, isLevelUp, frameIdx);

  let dlgMix = 0;
  if (qt >= 0.2 && qt < 0.65) {
    dlgMix = easeOutCubic((qt - 0.2) / 0.45);
  } else if (qt >= 0.65 && qt < 6.2) {
    dlgMix = 1;
  } else if (qt >= 6.2 && qt < 6.7) {
    dlgMix = 1 - easeOutCubic((qt - 6.2) / 0.5);
  }

  let line1 = "KESATRIA MENDEKAT...";
  let line2 = "PETI HARTA DITEMUKAN!";
  if (qt >= 2.5 && qt < 3.6) {
    line1 = "KUNCI TERBUKA!";
    line2 = "CAHAYA EMAS MEMANCAR!";
  } else if (qt >= 3.6) {
    line1 = "DAPAT +999 XP!";
    line2 = "SELAMAT! NAIK LEVEL 08!";
  }
  drawRPGDialogBox(lctx, dlgMix, line1, line2, frameIdx);

  targetCtx.save();
  targetCtx.clearRect(0, 0, w, h);
  targetCtx.fillStyle = "#141026";
  targetCtx.fillRect(0, 0, w, h);
  targetCtx.imageSmoothingEnabled = false;

  const scale = Math.max(w / W, h / H);
  const dw = W * scale;
  const dh = H * scale;
  const dx = (w - dw) * 0.5;
  const dy = (h - dh) * 0.5;
  targetCtx.drawImage(lc, 0, 0, LW, LH, dx, dy, dw, dh);
  targetCtx.restore();
}

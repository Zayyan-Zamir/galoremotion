import { PatternType, SceneMood, VisualStyle } from "../types/motion";

// Shared deterministic pseudo-random helper so procedural textures never flicker weirdly
function hash2(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function easeOutBack(t: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  const x = clamp01(t);
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

function easeOutCubic(t: number): number {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 3);
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

export const CUSTOM_STYLE_PATTERNS: Set<PatternType> = new Set([
  "whiteboard_marker",
  "terminal_crt",
  "red_string_board",
  "chat_bubble_pov",
  "risograph_indie",
  "classified_archive",
  "lowpoly_origami",
]);

export function isCustomEngineStyle(style: VisualStyle): boolean {
  return CUSTOM_STYLE_PATTERNS.has(style.pattern);
}

// ============================================================================
// 1. WHITEBOARD SPIDOL (EXPLAINER)
// ============================================================================

function drawWhiteboardBackground(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  mood: SceneMood,
  t: number
): void {
  const grad = ctx.createLinearGradient(0, 0, w, h);
  if (mood === "night") {
    grad.addColorStop(0, "#E2E8F0");
    grad.addColorStop(1, "#CBD5E1");
  } else if (mood === "dusk") {
    grad.addColorStop(0, "#FFFDF5");
    grad.addColorStop(1, "#F3F4F6");
  } else {
    grad.addColorStop(0, "#FFFFFF");
    grad.addColorStop(0.55, "#F9FAFB");
    grad.addColorStop(1, "#EFF4F8");
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle porcelain reflection sheen
  const sheen = ctx.createLinearGradient(w * 0.1, 0, w * 0.85, h * 0.65);
  sheen.addColorStop(0, "rgba(255,255,255,0.65)");
  sheen.addColorStop(0.42, "rgba(255,255,255,0.06)");
  sheen.addColorStop(0.5, "rgba(255,255,255,0.32)");
  sheen.addColorStop(0.58, "rgba(255,255,255,0.02)");
  sheen.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, w, h);

  // Faint dry-erase ghost wipe smudges
  ctx.save();
  ctx.globalAlpha = 0.035;
  ctx.strokeStyle = "#475569";
  for (let i = 0; i < 6; i++) {
    ctx.lineWidth = w * (0.04 + (i % 2) * 0.03);
    ctx.beginPath();
    const sy = h * (0.14 + i * 0.13);
    ctx.moveTo(w * 0.08, sy);
    ctx.bezierCurveTo(w * 0.35, sy - 10 + (i % 2) * 20, w * 0.65, sy + 12, w * 0.92, sy - 6);
    ctx.stroke();
  }
  ctx.restore();

  // Thin aluminum frame + corner magnets
  const pad = Math.max(8, Math.round(w * 0.025));
  ctx.strokeStyle = "#CBD5E1";
  ctx.lineWidth = Math.max(3, w * 0.008);
  drawRoundedRect(ctx, pad, pad, w - pad * 2, h - pad * 2, Math.max(8, w * 0.02));
  ctx.stroke();

  const magR = Math.max(4, w * 0.014);
  const mags: [number, number, string][] = [
    [pad + magR * 2.1, pad + magR * 2.1, "#E11D48"],
    [w - pad - magR * 2.1, pad + magR * 2.1, "#2563EB"],
  ];
  for (const [mx, my, col] of mags) {
    ctx.fillStyle = "rgba(15,23,42,0.14)";
    ctx.beginPath();
    ctx.arc(mx + 1.5, my + 2, magR, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(mx, my, magR, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.45)";
    ctx.beginPath();
    ctx.arc(mx - magR * 0.3, my - magR * 0.3, magR * 0.32, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle bottom marker tray shadow
  ctx.fillStyle = "rgba(100,116,139,0.16)";
  ctx.fillRect(pad, h - pad - Math.max(6, h * 0.014), w - pad * 2, Math.max(6, h * 0.014));
  // Tiny subtle grid guide dots (barely visible)
  ctx.fillStyle = "rgba(148,163,184,0.14)";
  const step = Math.max(24, w * 0.1);
  for (let gx = pad * 2.5; gx < w - pad * 2; gx += step) {
    for (let gy = pad * 3.5; gy < h - pad * 2.5; gy += step) {
      ctx.fillRect(gx, gy, 1.5, 1.5);
    }
  }
  void t;
}

function drawWhiteboardShowcase(ctx: CanvasRenderingContext2D, w: number, h: number, t: number): void {
  const dur = 6.2;
  const lt = ((t % dur) + dur) % dur;
  drawWhiteboardBackground(ctx, w, h, "paper", lt);

  const ink = "#111827";
  const red = "#E11D48";
  const blue = "#2563EB";
  const green = "#059669";
  const cx = w / 2;

  // Phase 1: Title + red hand-drawn double underline
  const pTitle = easeOutCubic(lt / 0.9);
  ctx.save();
  ctx.font = `900 ${Math.round(w * 0.095)}px "Plus Jakarta Sans", "Segoe UI", sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.globalAlpha = clamp01(lt / 0.4);
  ctx.fillStyle = ink;
  ctx.fillText("ATURAN", cx, h * 0.145);
  ctx.fillStyle = red;
  ctx.fillText("50 / 30 / 20", cx, h * 0.218);

  // Underline swipe
  ctx.strokeStyle = blue;
  ctx.lineWidth = Math.max(3, w * 0.016);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(w * 0.17, h * 0.258);
  ctx.lineTo(w * 0.17 + w * 0.66 * pTitle, h * 0.252);
  ctx.stroke();
  ctx.restore();

  // Phase 2: Hand-drawn pie chart strokes
  const pPie = easeOutCubic((lt - 0.7) / 1.4);
  const pieX = cx;
  const pieY = h * 0.445;
  const pieR = w * 0.23;

  if (pPie > 0) {
    // Highlighter soft fills
    if (pPie > 0.25) {
      const fillAlpha = clamp01((pPie - 0.25) / 0.6) * 0.2;
      ctx.save();
      ctx.globalAlpha = fillAlpha;
      ctx.fillStyle = blue;
      ctx.beginPath();
      ctx.moveTo(pieX, pieY);
      ctx.arc(pieX, pieY, pieR, -Math.PI / 2, Math.PI / 2);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = red;
      ctx.beginPath();
      ctx.moveTo(pieX, pieY);
      ctx.arc(pieX, pieY, pieR, Math.PI / 2, Math.PI * 1.1);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = green;
      ctx.beginPath();
      ctx.moveTo(pieX, pieY);
      ctx.arc(pieX, pieY, pieR, Math.PI * 1.1, Math.PI * 1.5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Outer marker circle wobble
    ctx.save();
    ctx.strokeStyle = ink;
    ctx.lineWidth = Math.max(2.6, w * 0.013);
    ctx.lineCap = "round";
    ctx.beginPath();
    const maxAngle = -Math.PI / 2 + Math.PI * 2 * pPie;
    for (let a = -Math.PI / 2; a <= maxAngle; a += 0.14) {
      const wob = Math.sin(a * 5 + 0.4) * (w * 0.008);
      const px = pieX + Math.cos(a) * (pieR + wob);
      const py = pieY + Math.sin(a) * (pieR + wob);
      if (a === -Math.PI / 2) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    // Divider spokes
    const spokeP = clamp01((pPie - 0.45) / 0.4);
    if (spokeP > 0) {
      const angles = [-Math.PI / 2, Math.PI / 2, Math.PI * 1.1];
      for (const a of angles) {
        ctx.beginPath();
        ctx.moveTo(pieX, pieY);
        ctx.lineTo(pieX + Math.cos(a) * pieR * spokeP, pieY + Math.sin(a) * pieR * spokeP);
        ctx.stroke();
      }
    }

    // Labels on slices
    ctx.font = `800 ${Math.round(w * 0.068)}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.globalAlpha = clamp01((lt - 1.5) / 0.45);
    ctx.fillStyle = blue;
    ctx.fillText("50%", pieX + pieR * 0.46, pieY);
    ctx.fillStyle = red;
    ctx.fillText("30%", pieX - pieR * 0.44, pieY + pieR * 0.34);
    ctx.fillStyle = green;
    ctx.fillText("20%", pieX - pieR * 0.36, pieY - pieR * 0.38);
    ctx.restore();
  }

  // Phase 3: Legend rows drawn like whiteboard bullets
  const rows: { y: number; color: string; title: string; start: number }[] = [
    { y: h * 0.68, color: blue, title: "50%  Kebutuhan wajib", start: 2.0 },
    { y: h * 0.745, color: red, title: "30%  Jajan & hiburan", start: 2.5 },
    { y: h * 0.81, color: green, title: "20%  Tabungan & investasi", start: 3.0 },
  ];
  for (const r of rows) {
    const rp = easeOutCubic((lt - r.start) / 0.5);
    if (rp <= 0) continue;
    ctx.save();
    ctx.globalAlpha = rp;
    ctx.fillStyle = r.color;
    ctx.beginPath();
    ctx.arc(w * 0.16, r.y, Math.max(4, w * 0.018), 0, Math.PI * 2);
    ctx.fill();
    ctx.font = `800 ${Math.round(w * 0.056)}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillStyle = ink;
    ctx.fillText(r.title, w * 0.215, r.y + (1 - rp) * 6);
    ctx.restore();
  }

  // Phase 4: Circled stamp "AUTO RAPI!"
  const pCall = easeOutBack((lt - 3.6) / 0.55);
  if (lt > 3.6) {
    ctx.save();
    ctx.translate(cx, h * 0.895);
    ctx.scale(pCall, pCall);
    ctx.rotate(-0.04);
    ctx.fillStyle = "rgba(254, 240, 138, 0.88)";
    drawRoundedRect(ctx, -w * 0.3, -h * 0.032, w * 0.6, h * 0.064, 12);
    ctx.fill();
    ctx.strokeStyle = red;
    ctx.lineWidth = Math.max(2, w * 0.011);
    ctx.stroke();
    ctx.font = `900 ${Math.round(w * 0.064)}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = red;
    ctx.fillText("DOMPET AUTO RAPI!", 0, 1);
    ctx.restore();
  }

  // Animated physical marker pen following drawing cursor during reveal
  if (lt < 3.6) {
    let mx = w * 0.17 + w * 0.66 * pTitle;
    let my = h * 0.252;
    let tipCol = blue;
    if (lt >= 0.7 && lt < 2.1) {
      const a = -Math.PI / 2 + Math.PI * 2 * pPie;
      mx = pieX + Math.cos(a) * pieR;
      my = pieY + Math.sin(a) * pieR;
      tipCol = ink;
    } else if (lt >= 2.1) {
      mx = w * 0.72 + Math.sin(lt * 10) * w * 0.05;
      my = h * (0.68 + ((lt - 2.1) / 1.5) * 0.13);
      tipCol = red;
    }
    ctx.save();
    ctx.translate(mx, my);
    ctx.rotate(-0.58);
    // Drop shadow
    ctx.fillStyle = "rgba(15,23,42,0.14)";
    ctx.fillRect(6, -3, w * 0.26, w * 0.044);
    // Tip
    ctx.fillStyle = tipCol;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(w * 0.045, -w * 0.016);
    ctx.lineTo(w * 0.045, w * 0.016);
    ctx.closePath();
    ctx.fill();
    // White barrel
    ctx.fillStyle = "#F8FAFC";
    ctx.strokeStyle = "#334155";
    ctx.lineWidth = 1.6;
    drawRoundedRect(ctx, w * 0.04, -w * 0.022, w * 0.22, w * 0.044, 5);
    ctx.fill();
    ctx.stroke();
    // Color band
    ctx.fillStyle = tipCol;
    ctx.fillRect(w * 0.14, -w * 0.02, w * 0.05, w * 0.04);
    ctx.restore();
  }
}

// ============================================================================
// 2. TERMINAL CRT / HACKER
// ============================================================================

function drawTerminalCrtBackground(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  mood: SceneMood,
  t: number
): void {
  const isAmber = mood === "dusk";
  const fg = isAmber ? "#F59E0B" : "#22FF88";
  const dim = isAmber ? "rgba(245,158,11,0.1)" : "rgba(34,255,136,0.11)";

  const grad = ctx.createRadialGradient(w * 0.5, h * 0.45, w * 0.05, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
  grad.addColorStop(0, isAmber ? "#181104" : "#0A1E12");
  grad.addColorStop(0.65, isAmber ? "#0A0702" : "#050E08");
  grad.addColorStop(1, "#010302");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Faint falling digital glyphs on side columns
  ctx.save();
  ctx.font = `700 ${Math.max(9, Math.round(w * 0.036))}px ui-monospace, "Courier New", monospace`;
  ctx.fillStyle = dim;
  const cols = 12;
  const glyphChars = "01AIXZ#<>/_=+$";
  for (let c = 0; c < cols; c++) {
    if (c > 2 && c < cols - 3) continue; // keep center clean
    const gx = (c + 0.5) * (w / cols);
    const speed = 28 + (c % 4) * 14;
    for (let r = 0; r < 14; r++) {
      const gy = ((r * (h / 10) + t * speed + c * 37) % (h + 40)) - 20;
      const ch = glyphChars[(c * 7 + r * 3 + Math.floor(t * 2)) % glyphChars.length];
      ctx.fillText(ch, gx, gy);
    }
  }
  ctx.restore();

  // Horizontal CRT scanlines
  ctx.save();
  ctx.fillStyle = "rgba(0,0,0,0.28)";
  const lineGap = Math.max(3, Math.round(h / 95));
  for (let y = 0; y < h; y += lineGap) {
    ctx.fillRect(0, y, w, 1);
  }
  ctx.restore();

  // Moving CRT phosphor scan band
  const bandY = ((t * h * 0.24) % (h * 1.3)) - h * 0.15;
  const band = ctx.createLinearGradient(0, bandY - h * 0.08, 0, bandY + h * 0.08);
  band.addColorStop(0, "rgba(0,0,0,0)");
  band.addColorStop(0.5, isAmber ? "rgba(245,158,11,0.08)" : "rgba(34,255,136,0.08)");
  band.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = band;
  ctx.fillRect(0, bandY - h * 0.08, w, h * 0.16);

  // Corner brackets
  const pad = Math.max(10, w * 0.04);
  const bl = Math.max(12, w * 0.06);
  ctx.strokeStyle = fg;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = Math.max(1.5, w * 0.007);
  ctx.beginPath();
  ctx.moveTo(pad, pad + bl); ctx.lineTo(pad, pad); ctx.lineTo(pad + bl, pad);
  ctx.moveTo(w - pad - bl, pad); ctx.lineTo(w - pad, pad); ctx.lineTo(w - pad, pad + bl);
  ctx.moveTo(pad, h - pad - bl); ctx.lineTo(pad, h - pad); ctx.lineTo(pad + bl, h - pad);
  ctx.moveTo(w - pad - bl, h - pad); ctx.lineTo(w - pad, h - pad); ctx.lineTo(w - pad, h - pad - bl);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

function drawTerminalCrtShowcase(ctx: CanvasRenderingContext2D, w: number, h: number, t: number): void {
  const dur = 6.0;
  const lt = ((t % dur) + dur) % dur;
  drawTerminalCrtBackground(ctx, w, h, "night", lt);

  const green = "#22FF88";
  const soft = "#86EFAC";
  const yellow = "#FACC15";
  const padX = w * 0.09;

  // Terminal title bar
  ctx.save();
  ctx.strokeStyle = "rgba(34,255,136,0.45)";
  ctx.lineWidth = 1.5;
  drawRoundedRect(ctx, padX * 0.75, h * 0.075, w - padX * 1.5, h * 0.058, 6);
  ctx.fillStyle = "rgba(34,255,136,0.1)";
  ctx.fill();
  ctx.stroke();
  ctx.font = `700 ${Math.round(w * 0.044)}px ui-monospace, "Courier New", monospace`;
  ctx.fillStyle = green;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText("root@galore:~$ ./scan.sh", padX * 1.05, h * 0.104);
  ctx.restore();

  // Typewriter log lines
  const lines: { text: string; color: string; start: number }[] = [
    { text: "> cek keamanan WiFi...", color: soft, start: 0.2 },
    { text: "[OK] firewall aktif", color: green, start: 0.9 },
    { text: "[!] 3 port terbuka", color: yellow, start: 1.5 },
    { text: "> patch otomatis...", color: soft, start: 2.2 },
    { text: "[OK] enkripsi 256-bit", color: green, start: 3.1 },
  ];

  ctx.save();
  ctx.font = `700 ${Math.round(w * 0.046)}px ui-monospace, "Courier New", monospace`;
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  lines.forEach((ln, idx) => {
    const shown = clamp01((lt - ln.start) / 0.55);
    if (shown <= 0) return;
    const count = Math.ceil(ln.text.length * shown);
    const ly = h * (0.18 + idx * 0.068);
    ctx.fillStyle = ln.color;
    ctx.shadowColor = ln.color;
    ctx.shadowBlur = 8;
    ctx.fillText(ln.text.slice(0, count), padX, ly);
    if (shown < 1 || (idx === lines.length - 1 && Math.floor(lt * 3) % 2 === 0)) {
      const tw = ctx.measureText(ln.text.slice(0, count)).width;
      ctx.fillRect(padX + tw + 3, ly + 1, w * 0.025, w * 0.044);
    }
  });
  ctx.restore();

  // Progress bar box
  const pct = clamp01((lt - 0.6) / 3.2);
  const bx = padX;
  const by = h * 0.555;
  const bw = w - padX * 2;
  const bh = h * 0.055;
  ctx.save();
  ctx.strokeStyle = green;
  ctx.lineWidth = 1.6;
  ctx.strokeRect(bx, by, bw, bh);
  const blocks = 14;
  const filled = Math.round(pct * blocks);
  const bGap = 3;
  const bSize = (bw - bGap * (blocks + 1)) / blocks;
  for (let i = 0; i < filled; i++) {
    ctx.fillStyle = i > 10 ? yellow : green;
    ctx.shadowColor = ctx.fillStyle;
    ctx.shadowBlur = 6;
    ctx.fillRect(bx + bGap + i * (bSize + bGap), by + 4, bSize, bh - 8);
  }
  ctx.shadowBlur = 0;
  ctx.font = `800 ${Math.round(w * 0.046)}px ui-monospace, "Courier New", monospace`;
  ctx.fillStyle = green;
  ctx.textAlign = "right";
  ctx.fillText(`${Math.round(pct * 100)}%`, bx + bw, by - w * 0.025);
  ctx.textAlign = "left";
  ctx.fillStyle = soft;
  ctx.fillText("STATUS SISTEM", bx, by - w * 0.025);
  ctx.restore();

  // Live oscilloscope wave
  ctx.save();
  const wy = h * 0.725;
  const wh = h * 0.085;
  ctx.strokeStyle = "rgba(34,255,136,0.22)";
  ctx.lineWidth = 1;
  ctx.strokeRect(bx, wy - wh * 0.6, bw, wh * 1.2);
  ctx.strokeStyle = green;
  ctx.shadowColor = green;
  ctx.shadowBlur = 10;
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = 0; x <= bw; x += 4) {
    const nx = x / bw;
    const amp = Math.sin(nx * Math.PI) * wh * 0.42;
    const yy = wy + Math.sin(nx * 18 - lt * 7) * amp + Math.cos(nx * 9 + lt * 4) * amp * 0.25;
    if (x === 0) ctx.moveTo(bx + x, yy);
    else ctx.lineTo(bx + x, yy);
  }
  ctx.stroke();
  ctx.restore();

  // Final stamp badge: "SYSTEM SECURED"
  if (lt > 3.6) {
    const pop = easeOutBack((lt - 3.6) / 0.4);
    ctx.save();
    ctx.translate(w / 2, h * 0.875);
    ctx.scale(pop, pop);
    ctx.fillStyle = green;
    ctx.shadowColor = green;
    ctx.shadowBlur = 16;
    drawRoundedRect(ctx, -w * 0.34, -h * 0.032, w * 0.68, h * 0.064, 6);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.font = `900 ${Math.round(w * 0.056)}px ui-monospace, "Courier New", monospace`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#031208";
    ctx.fillText("ACCESS GRANTED", 0, 1);
    ctx.restore();
  }
}

// ============================================================================
// 3. DINDING INVESTIGASI (RED STRING)
// ============================================================================

function drawRedStringBackground(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  mood: SceneMood,
  t: number
): void {
  const grad = ctx.createRadialGradient(w * 0.5, h * 0.26, w * 0.08, w * 0.5, h * 0.5, Math.max(w, h) * 0.78);
  if (mood === "night") {
    grad.addColorStop(0, "#38241C");
    grad.addColorStop(0.65, "#1E130E");
    grad.addColorStop(1, "#0C0705");
  } else {
    grad.addColorStop(0, "#5C3D2B");
    grad.addColorStop(0.62, "#352218");
    grad.addColorStop(1, "#160D09");
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Corkboard speckles
  ctx.save();
  for (let i = 0; i < 160; i++) {
    const sx = hash2(i * 1.7) * w;
    const sy = hash2(i * 2.9 + 5) * h;
    const sr = 1 + hash2(i * 4.3) * 2.4;
    ctx.fillStyle = i % 3 === 0 ? "rgba(255,220,175,0.08)" : "rgba(15,8,4,0.22)";
    ctx.fillRect(sx, sy, sr, sr * 0.85);
  }
  ctx.restore();

  // Wooden pinboard frame
  const b = Math.max(6, w * 0.024);
  ctx.strokeStyle = "#1F120B";
  ctx.lineWidth = b * 2;
  ctx.strokeRect(0, 0, w, h);
  ctx.strokeStyle = "rgba(217,175,130,0.18)";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(b, b, w - b * 2, h - b * 2);

  // Ambient floating dust motes in desk lamp cone
  ctx.save();
  ctx.fillStyle = "rgba(254, 243, 199, 0.35)";
  for (let i = 0; i < 14; i++) {
    const dx = ((hash2(i * 9.1) * 0.9 + 0.05) + Math.sin(t * 0.5 + i) * 0.015) * w;
    const dy = ((hash2(i * 5.7) + t * 0.025) % 0.95) * h;
    ctx.globalAlpha = 0.14 + Math.sin(t * 2 + i) * 0.1;
    ctx.beginPath();
    ctx.arc(dx, dy, 1.4 + (i % 2), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawPushPin(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string): void {
  ctx.fillStyle = "rgba(0,0,0,0.45)";
  ctx.beginPath();
  ctx.arc(x + 2, y + 3, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.45)";
  ctx.beginPath();
  ctx.arc(x - r * 0.28, y - r * 0.28, r * 0.3, 0, Math.PI * 2);
  ctx.fill();
}

function drawRedStringShowcase(ctx: CanvasRenderingContext2D, w: number, h: number, t: number): void {
  const dur = 6.5;
  const lt = ((t % dur) + dur) % dur;
  drawRedStringBackground(ctx, w, h, "paper", lt);

  // Header tape strip
  ctx.save();
  ctx.translate(w / 2, h * 0.095);
  ctx.rotate(-0.02);
  ctx.fillStyle = "rgba(245, 232, 198, 0.9)";
  ctx.fillRect(-w * 0.34, -h * 0.028, w * 0.68, h * 0.056);
  ctx.font = `900 ${Math.round(w * 0.062)}px "Plus Jakarta Sans", sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#B91C1C";
  ctx.fillText("KASUS #04: HILANG", 0, 1);
  ctx.restore();

  const cards = [
    { x: w * 0.28, y: h * 0.3, rot: -0.08, label: "TKP 01", sub: "23:14 WIB", tint: "#334155", start: 0.2 },
    { x: w * 0.72, y: h * 0.36, rot: 0.09, label: "SAKSI", sub: "CCTV MATI", tint: "#4B3B2B", start: 0.7 },
    { x: w * 0.3, y: h * 0.62, rot: 0.06, label: "BUKTI", sub: "KUNCI ASLI", tint: "#3F2D2B", start: 1.2 },
    { x: w * 0.71, y: h * 0.68, rot: -0.06, label: "TERDUGA", sub: "ORANG DALAM?", tint: "#7F1D1D", start: 1.7 },
  ];

  // Draw pinned evidence cards
  const cw = w * 0.35;
  const ch = h * 0.195;
  for (const c of cards) {
    const p = easeOutBack((lt - c.start) / 0.45);
    if (p <= 0) continue;
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.rot);
    ctx.scale(p, p);
    // Drop shadow
    ctx.fillStyle = "rgba(0,0,0,0.48)";
    ctx.fillRect(-cw / 2 + 5, -ch / 2 + 7, cw, ch);
    // Polaroid card
    ctx.fillStyle = "#F5EFE2";
    ctx.fillRect(-cw / 2, -ch / 2, cw, ch);
    // Photo area
    ctx.fillStyle = c.tint;
    ctx.fillRect(-cw / 2 + cw * 0.08, -ch / 2 + cw * 0.08, cw * 0.84, ch * 0.62);
    // Silhouette glyph inside photo
    ctx.fillStyle = "rgba(255,255,255,0.18)";
    ctx.beginPath();
    ctx.arc(0, -ch * 0.14, cw * 0.16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(-cw * 0.22, ch * 0.02, cw * 0.44, ch * 0.14);
    // Caption text
    ctx.font = `900 ${Math.round(w * 0.044)}px ui-monospace, "Courier New", monospace`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#1E1B18";
    ctx.fillText(c.label, 0, ch * 0.28);
    ctx.font = `700 ${Math.round(w * 0.032)}px ui-monospace, "Courier New", monospace`;
    ctx.fillStyle = "#B91C1C";
    ctx.fillText(c.sub, 0, ch * 0.39);
    ctx.restore();
  }

  // Animated sagging red yarn strings connecting pins
  const links: [number, number, number][] = [
    [0, 1, 2.0],
    [1, 2, 2.55],
    [0, 2, 3.0],
    [2, 3, 3.45],
    [1, 3, 3.85],
  ];

  ctx.save();
  ctx.lineCap = "round";
  for (const [aIdx, bIdx, start] of links) {
    const lp = easeOutCubic((lt - start) / 0.5);
    if (lp <= 0) continue;
    const ax = cards[aIdx].x;
    const ay = cards[aIdx].y - ch * 0.42;
    const bx = cards[bIdx].x;
    const by = cards[bIdx].y - ch * 0.42;
    const mx = (ax + bx) / 2;
    const my = (ay + by) / 2 + Math.hypot(bx - ax, by - ay) * 0.14;

    ctx.strokeStyle = "rgba(0,0,0,0.45)";
    ctx.lineWidth = Math.max(2.5, w * 0.014);
    ctx.beginPath();
    ctx.moveTo(ax + 2, ay + 4);
    ctx.quadraticCurveTo(mx + 2, my + 4, ax + (bx - ax) * lp + 2, ay + (by - ay) * lp + 4);
    ctx.stroke();

    ctx.strokeStyle = "#DC2626";
    ctx.lineWidth = Math.max(2.2, w * 0.012);
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    const curX = ax + (bx - ax) * lp;
    const curY = ay + (by - ay) * lp;
    const curMx = (ax + curX) / 2;
    const curMy = (ay + curY) / 2 + Math.hypot(curX - ax, curY - ay) * 0.14;
    ctx.quadraticCurveTo(curMx, curMy, curX, curY);
    ctx.stroke();
  }
  ctx.restore();

  // Pushpins on top of yarn
  for (let i = 0; i < cards.length; i++) {
    if (lt < cards[i].start + 0.1) continue;
    drawPushPin(ctx, cards[i].x, cards[i].y - ch * 0.42, Math.max(4, w * 0.022), i === 3 ? "#FACC15" : "#DC2626");
  }

  // Pulsing red circle around suspect card
  if (lt > 4.1) {
    const sc = 1 + Math.sin(lt * 7) * 0.035;
    ctx.save();
    ctx.translate(cards[3].x, cards[3].y);
    ctx.scale(sc, sc);
    ctx.strokeStyle = "#EF4444";
    ctx.lineWidth = Math.max(2.5, w * 0.013);
    ctx.beginPath();
    ctx.ellipse(0, 0, cw * 0.62, ch * 0.58, -0.08, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Bottom red stamp
  if (lt > 4.4) {
    const sp = easeOutBack((lt - 4.4) / 0.35);
    ctx.save();
    ctx.translate(w / 2, h * 0.885);
    ctx.rotate(-0.05);
    ctx.scale(sp, sp);
    ctx.strokeStyle = "#EF4444";
    ctx.fillStyle = "rgba(127,29,29,0.28)";
    ctx.lineWidth = Math.max(2.5, w * 0.014);
    drawRoundedRect(ctx, -w * 0.32, -h * 0.032, w * 0.64, h * 0.064, 6);
    ctx.fill();
    ctx.stroke();
    ctx.font = `900 ${Math.round(w * 0.066)}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#FCA5A5";
    ctx.fillText("TERUNGKAP?", 0, 1);
    ctx.restore();
  }
}

// ============================================================================
// 4. CHAT BUBBLE / POV NOTIFIKASI
// ============================================================================

function drawChatPovBackground(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  mood: SceneMood,
  t: number
): void {
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  if (mood === "dusk") {
    grad.addColorStop(0, "#1E1B2E");
    grad.addColorStop(1, "#0E101E");
  } else if (mood === "night") {
    grad.addColorStop(0, "#080E12");
    grad.addColorStop(1, "#040709");
  } else {
    grad.addColorStop(0, "#122028");
    grad.addColorStop(1, "#0B141A");
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Faint tiled chat wallpaper doodles (dots, mini-bubbles, stars)
  ctx.save();
  ctx.strokeStyle = "rgba(148, 163, 184, 0.07)";
  ctx.fillStyle = "rgba(148, 163, 184, 0.05)";
  ctx.lineWidth = 1.2;
  const step = Math.max(36, w * 0.16);
  let idx = 0;
  for (let y = step * 0.5; y < h; y += step) {
    for (let x = step * 0.5; x < w; x += step) {
      const drift = Math.sin(t * 0.4 + idx) * 2;
      if (idx % 3 === 0) {
        drawRoundedRect(ctx, x - 7 + drift, y - 5, 14, 10, 4);
        ctx.stroke();
      } else if (idx % 3 === 1) {
        ctx.beginPath();
        ctx.arc(x, y + drift, 3.5, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.moveTo(x - 4, y + 3);
        ctx.lineTo(x + 4, y - 3);
        ctx.moveTo(x + 4, y + 3);
        ctx.lineTo(x - 4, y - 3);
        ctx.stroke();
      }
      idx++;
    }
  }
  ctx.restore();

  // Subtle green ambient corner glow
  const glow = ctx.createRadialGradient(w * 0.85, h * 0.15, 0, w * 0.85, h * 0.15, w * 0.7);
  glow.addColorStop(0, "rgba(37, 211, 102, 0.12)");
  glow.addColorStop(1, "rgba(37, 211, 102, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);
}

function drawChatBubble(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  bw: number,
  bh: number,
  isSelf: boolean,
  lines: string[],
  timeLabel: string,
  fontPx: number
): void {
  const r = Math.min(14, bh * 0.28);
  ctx.save();
  ctx.fillStyle = isSelf ? "#005C4B" : "#1F2C34";
  ctx.strokeStyle = isSelf ? "rgba(37,211,102,0.28)" : "rgba(255,255,255,0.08)";
  ctx.lineWidth = 1;
  drawRoundedRect(ctx, x, y, bw, bh, r);
  ctx.fill();
  ctx.stroke();

  // Tail triangle
  ctx.beginPath();
  if (isSelf) {
    ctx.moveTo(x + bw - 6, y);
    ctx.lineTo(x + bw + 8, y);
    ctx.lineTo(x + bw - 2, y + 12);
  } else {
    ctx.moveTo(x + 6, y);
    ctx.lineTo(x - 8, y);
    ctx.lineTo(x + 2, y + 12);
  }
  ctx.closePath();
  ctx.fill();

  ctx.font = `700 ${fontPx}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillStyle = "#F1F5F9";
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  lines.forEach((ln, idx) => {
    ctx.fillText(ln, x + 12, y + 9 + idx * (fontPx * 1.28));
  });

  // Timestamp + blue double-check
  ctx.font = `600 ${Math.max(8, Math.round(fontPx * 0.72))}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillStyle = "#94A3B8";
  ctx.textAlign = "right";
  ctx.textBaseline = "bottom";
  const label = isSelf ? `${timeLabel} ✓✓` : timeLabel;
  if (isSelf) ctx.fillStyle = "#38BDF8";
  ctx.fillText(label, x + bw - 10, y + bh - 5);
  ctx.restore();
}

function drawChatPovShowcase(ctx: CanvasRenderingContext2D, w: number, h: number, t: number): void {
  const dur = 6.5;
  const lt = ((t % dur) + dur) % dur;
  drawChatPovBackground(ctx, w, h, "paper", lt);

  // Top phone header bar
  ctx.save();
  ctx.fillStyle = "#1F2C34";
  ctx.fillRect(0, 0, w, h * 0.135);
  ctx.fillStyle = "rgba(255,255,255,0.08)";
  ctx.fillRect(0, h * 0.135, w, 1);

  // Avatar circle
  ctx.fillStyle = "#25D366";
  ctx.beginPath();
  ctx.arc(w * 0.145, h * 0.082, w * 0.068, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = `900 ${Math.round(w * 0.062)}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillStyle = "#062112";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("M", w * 0.145, h * 0.084);

  // Name & online status
  ctx.textAlign = "left";
  ctx.font = `800 ${Math.round(w * 0.056)}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillStyle = "#F8FAFC";
  ctx.fillText("Mama Tersayang", w * 0.245, h * 0.066);
  ctx.font = `600 ${Math.round(w * 0.036)}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillStyle = "#25D366";
  const isTypingTop = lt > 1.0 && lt < 1.9;
  ctx.fillText(isTypingTop ? "mengetik..." : "online", w * 0.245, h * 0.106);
  ctx.restore();

  const fp = Math.max(10, Math.round(w * 0.049));
  const messages = [
    { start: 0.25, isSelf: false, y: h * 0.19, bw: w * 0.72, bh: h * 0.11, lines: ["Nak, uang bulanan", "aman kan bulan ini?"], time: "21:45" },
    { start: 1.95, isSelf: true, y: h * 0.335, bw: w * 0.7, bh: h * 0.11, lines: ["Aman Ma, cuma lagi", "makan mie aja hehe"], time: "21:46" },
    { start: 3.15, isSelf: false, y: h * 0.48, bw: w * 0.74, bh: h * 0.11, lines: ["Jangan bohong! Ini", "Mama barusan transfer"], time: "21:46" },
    { start: 4.35, isSelf: true, y: h * 0.625, bw: w * 0.62, bh: h * 0.095, lines: ["MAKASIH MA!! 😭🙏"], time: "21:47" },
  ];

  for (const m of messages) {
    if (lt < m.start) continue;
    const pop = easeOutBack((lt - m.start) / 0.35);
    const x = m.isSelf ? w - w * 0.06 - m.bw : w * 0.06;
    ctx.save();
    ctx.translate(x + m.bw / 2, m.y + m.bh / 2);
    ctx.scale(pop, pop);
    ctx.translate(-(x + m.bw / 2), -(m.y + m.bh / 2));
    drawChatBubble(ctx, x, m.y, m.bw, m.bh, m.isSelf, m.lines, m.time, fp);
    ctx.restore();
  }

  // Typing indicator bubble before message 2
  if (lt > 1.0 && lt < 1.9) {
    const bx = w * 0.06;
    const by = h * 0.34;
    ctx.save();
    ctx.fillStyle = "#1F2C34";
    drawRoundedRect(ctx, bx, by, w * 0.25, h * 0.065, 14);
    ctx.fill();
    for (let i = 0; i < 3; i++) {
      const bounce = Math.sin(lt * 9 - i * 1.1) * 4;
      ctx.fillStyle = "#94A3B8";
      ctx.beginPath();
      ctx.arc(bx + w * 0.065 + i * w * 0.06, by + h * 0.032 + bounce, Math.max(2.5, w * 0.015), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Floating transfer notification toast sliding in from top
  if (lt > 3.4) {
    const tp = easeOutBack((lt - 3.4) / 0.4);
    ctx.save();
    ctx.translate(w / 2, h * 0.815 + (1 - tp) * 26);
    ctx.globalAlpha = clamp01(tp);
    ctx.fillStyle = "#0F172A";
    ctx.strokeStyle = "#25D366";
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, -w * 0.43, -h * 0.048, w * 0.86, h * 0.096, 14);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#25D366";
    ctx.beginPath();
    ctx.arc(-w * 0.32, 0, w * 0.048, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = `900 ${Math.round(w * 0.048)}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillStyle = "#052E16";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("Rp", -w * 0.32, 1);

    ctx.textAlign = "left";
    ctx.font = `800 ${Math.round(w * 0.044)}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillStyle = "#F8FAFC";
    ctx.fillText("Transfer Masuk", -w * 0.23, -h * 0.016);
    ctx.font = `900 ${Math.round(w * 0.052)}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillStyle = "#4ADE80";
    ctx.fillText("+ Rp500.000", -w * 0.23, h * 0.02);
    ctx.restore();
  }
}

// ============================================================================
// 5. RISOGRAPH INDIE (2-3 WARNA)
// ============================================================================

function drawRisographBackground(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  mood: SceneMood,
  t: number
): void {
  const isDark = mood === "night";
  ctx.fillStyle = isDark ? "#171C3A" : mood === "dusk" ? "#F4DEC7" : "#F5EFE0";
  ctx.fillRect(0, 0, w, h);

  // Overlapping ink geometric blocks with multiply misregister
  ctx.save();
  if (!isDark) ctx.globalCompositeOperation = "multiply";
  const drift = Math.sin(t * 0.9) * (w * 0.012);

  // Sun disc (Coral)
  ctx.fillStyle = isDark ? "rgba(255,79,94,0.22)" : "rgba(255,79,94,0.75)";
  ctx.beginPath();
  ctx.arc(w * 0.78 + drift, h * 0.19, w * 0.24, 0, Math.PI * 2);
  ctx.fill();

  // Blue offset circle
  ctx.fillStyle = isDark ? "rgba(59,130,246,0.18)" : "rgba(29,63,217,0.18)";
  ctx.beginPath();
  ctx.arc(w * 0.78 + drift - 6, h * 0.19 + 5, w * 0.24, 0, Math.PI * 2);
  ctx.fill();

  // Yellow bottom-left corner arch
  ctx.fillStyle = isDark ? "rgba(249,199,79,0.16)" : "rgba(249,199,79,0.68)";
  ctx.beginPath();
  ctx.arc(w * 0.08, h * 0.92, w * 0.42, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Halftone dot strip along bottom
  ctx.save();
  ctx.fillStyle = isDark ? "rgba(249,199,79,0.16)" : "rgba(29,63,217,0.2)";
  const step = Math.max(12, w * 0.055);
  for (let row = 0; row < 5; row++) {
    const ry = h * 0.74 + row * step;
    const dotR = Math.max(1.2, (row + 1) * (w * 0.0042));
    for (let x = step * 0.5; x < w; x += step) {
      ctx.beginPath();
      ctx.arc(x, ry, dotR, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  // Fine riso screenprint paper grain
  ctx.save();
  for (let i = 0; i < 120; i++) {
    const sx = hash2(i * 3.1) * w;
    const sy = hash2(i * 7.7) * h;
    ctx.fillStyle = i % 2 === 0 ? "rgba(29,63,217,0.08)" : "rgba(255,79,94,0.08)";
    ctx.fillRect(sx, sy, 2, 2);
  }
  ctx.restore();
}

function drawRisographShowcase(ctx: CanvasRenderingContext2D, w: number, h: number, t: number): void {
  const dur = 6.0;
  const lt = ((t % dur) + dur) % dur;
  drawRisographBackground(ctx, w, h, "paper", lt);

  const blue = "#1D3FD9";
  const coral = "#FF4F5E";
  const yellow = "#F9C74F";
  const mis = Math.max(2.5, w * 0.015);

  // Giant background riso numeral "01" with misregistration
  const numScale = easeOutBack(lt / 0.65);
  ctx.save();
  ctx.translate(w * 0.27, h * 0.22);
  ctx.scale(numScale, numScale);
  ctx.font = `900 ${Math.round(w * 0.34)}px "Plus Jakarta Sans", sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.globalCompositeOperation = "multiply";
  ctx.fillStyle = yellow;
  ctx.fillText("01", mis * 1.4, mis * 1.2);
  ctx.fillStyle = coral;
  ctx.fillText("01", -mis, -mis * 0.6);
  ctx.fillStyle = blue;
  ctx.fillText("01", 0, 0);
  ctx.restore();

  // Stepped rising bars (growth metaphor in pure riso colors)
  const bars = [
    { x: 0.14, bw: 0.18, bh: 0.14, col: blue, delay: 0.5 },
    { x: 0.36, bw: 0.18, bh: 0.23, col: coral, delay: 0.8 },
    { x: 0.58, bw: 0.26, bh: 0.33, col: yellow, delay: 1.1 },
  ];
  for (const b of bars) {
    const bp = easeOutBack((lt - b.delay) / 0.5);
    if (bp <= 0) continue;
    const bh = h * b.bh * bp;
    const bx = w * b.x;
    const by = h * 0.72 - bh;
    ctx.save();
    ctx.globalCompositeOperation = "multiply";
    ctx.fillStyle = coral;
    ctx.fillRect(bx + mis, by - mis * 0.5, w * b.bw, bh);
    ctx.fillStyle = b.col;
    ctx.fillRect(bx, by, w * b.bw, bh);
    ctx.globalCompositeOperation = "source-over";
    ctx.strokeStyle = blue;
    ctx.lineWidth = 2;
    ctx.strokeRect(bx, by, w * b.bw, bh);
    ctx.restore();
  }

  // Spinning star sticker badge
  ctx.save();
  ctx.translate(w * 0.77, h * 0.2);
  ctx.rotate(lt * 0.8);
  ctx.fillStyle = "#FFFBF0";
  ctx.strokeStyle = blue;
  ctx.lineWidth = 2;
  ctx.beginPath();
  const spikes = 10;
  for (let i = 0; i < spikes * 2; i++) {
    const rad = i % 2 === 0 ? w * 0.115 : w * 0.082;
    const ang = (i / (spikes * 2)) * Math.PI * 2;
    const px = Math.cos(ang) * rad;
    const py = Math.sin(ang) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Headline stacked poster typography
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `900 ${Math.round(w * 0.102)}px "Plus Jakarta Sans", sans-serif`;
  ctx.globalCompositeOperation = "multiply";
  ctx.fillStyle = coral;
  ctx.fillText("MULAI", w / 2 + mis * 0.8, h * 0.805 + mis * 0.6);
  ctx.fillStyle = blue;
  ctx.fillText("MULAI", w / 2, h * 0.805);
  ctx.fillStyle = blue;
  ctx.font = `900 ${Math.round(w * 0.082)}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillText("DARI KECIL.", w / 2, h * 0.88);
  ctx.restore();
}

// ============================================================================
// 6. ARSIP RAHASIA / KLIPING LAWAS
// ============================================================================

function drawArchiveBackground(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  mood: SceneMood,
  t: number
): void {
  const isDark = mood === "night";
  const grad = ctx.createRadialGradient(w * 0.5, h * 0.45, w * 0.1, w * 0.5, h * 0.5, Math.max(w, h) * 0.75);
  if (isDark) {
    grad.addColorStop(0, "#382F26");
    grad.addColorStop(1, "#181410");
  } else {
    grad.addColorStop(0, "#F0E6CE");
    grad.addColorStop(0.68, "#DCCBA8");
    grad.addColorStop(1, "#B69F78");
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Faint coffee cup ring stain
  ctx.save();
  ctx.strokeStyle = isDark ? "rgba(0,0,0,0.22)" : "rgba(110, 74, 38, 0.16)";
  ctx.lineWidth = Math.max(3, w * 0.015);
  ctx.beginPath();
  ctx.arc(w * 0.83, h * 0.16, w * 0.13, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Horizontal fold crease
  ctx.save();
  ctx.strokeStyle = isDark ? "rgba(0,0,0,0.35)" : "rgba(92,70,45,0.2)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, h * 0.5);
  ctx.lineTo(w, h * 0.5);
  ctx.stroke();
  ctx.restore();

  // Vintage vertical film scratch flicker
  const flicker = Math.floor(t * 7);
  if (flicker % 3 === 0) {
    const sx = hash2(flicker * 13.7) * w;
    ctx.strokeStyle = "rgba(60,42,24,0.16)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(sx, 0);
    ctx.lineTo(sx + 2, h);
    ctx.stroke();
  }

  // Aged paper speckles & punch holes
  ctx.save();
  ctx.fillStyle = isDark ? "rgba(255,240,210,0.08)" : "rgba(55,40,25,0.13)";
  for (let i = 0; i < 90; i++) {
    ctx.fillRect(hash2(i * 4.1) * w, hash2(i * 8.3) * h, 2, 2);
  }
  const holeX = w * 0.065;
  ctx.fillStyle = isDark ? "#0D0B09" : "#9E8762";
  for (const hy of [h * 0.25, h * 0.5, h * 0.75]) {
    ctx.beginPath();
    ctx.arc(holeX, hy, Math.max(4, w * 0.019), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawArchiveShowcase(ctx: CanvasRenderingContext2D, w: number, h: number, t: number): void {
  const dur = 6.5;
  const lt = ((t % dur) + dur) % dur;
  drawArchiveBackground(ctx, w, h, "paper", lt);

  const ink = "#221C16";
  const red = "#B91C1C";
  const left = w * 0.13;

  // Dossier header
  ctx.save();
  ctx.font = `900 ${Math.round(w * 0.056)}px ui-monospace, "Courier New", monospace`;
  ctx.fillStyle = ink;
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText("BERKAS #1968-B", left, h * 0.09);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(left, h * 0.145);
  ctx.lineTo(w * 0.9, h * 0.145);
  ctx.stroke();
  ctx.restore();

  // Vintage clipped photo frame + paperclip
  const pw = w * 0.62;
  const ph = h * 0.25;
  const px = w * 0.5;
  const py = h * 0.31;
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(-0.035);
  ctx.fillStyle = "rgba(35,24,14,0.28)";
  ctx.fillRect(-pw / 2 + 4, -ph / 2 + 5, pw, ph);
  ctx.fillStyle = "#F6EFE0";
  ctx.fillRect(-pw / 2, -ph / 2, pw, ph);
  ctx.fillStyle = "#4A3F32";
  ctx.fillRect(-pw / 2 + 8, -ph / 2 + 8, pw - 16, ph - 22);
  // Vintage building/horizon silhouette inside photo
  ctx.fillStyle = "#7C6B55";
  ctx.fillRect(-pw * 0.38, ph * 0.02, pw * 0.76, ph * 0.32);
  ctx.fillStyle = "#2E261E";
  ctx.fillRect(-pw * 0.25, -ph * 0.18, pw * 0.2, ph * 0.45);
  ctx.fillRect(pw * 0.02, -ph * 0.28, pw * 0.22, ph * 0.55);
  ctx.fillStyle = "#EFE4CC";
  ctx.beginPath();
  ctx.arc(pw * 0.28, -ph * 0.26, pw * 0.08, 0, Math.PI * 2);
  ctx.fill();
  // Metallic paperclip
  ctx.strokeStyle = "#6B7280";
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-pw * 0.34, -ph * 0.58);
  ctx.lineTo(-pw * 0.34, -ph * 0.32);
  ctx.arc(-pw * 0.29, -ph * 0.32, pw * 0.05, Math.PI, 0, true);
  ctx.lineTo(-pw * 0.24, -ph * 0.54);
  ctx.stroke();
  ctx.restore();

  // Typewriter dossier lines with animated black redaction bars
  const docLines = [
    { y: h * 0.53, txt: "LOKASI : [SENSOR]", redactX: 0.36, redactW: 0.44, redactStart: 1.8 },
    { y: h * 0.60, txt: "TANGGAL: 14 MEI 1968", redactX: 0, redactW: 0, redactStart: 99 },
    { y: h * 0.67, txt: "SUBJEK : EKSPEDISI", redactX: 0.36, redactW: 0.48, redactStart: 2.3 },
    { y: h * 0.74, txt: "STATUS : DISEGEL", redactX: 0, redactW: 0, redactStart: 99 },
  ];
  ctx.save();
  ctx.font = `700 ${Math.round(w * 0.048)}px ui-monospace, "Courier New", monospace`;
  ctx.fillStyle = ink;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  docLines.forEach((dl, i) => {
    const showP = clamp01((lt - (0.3 + i * 0.35)) / 0.5);
    if (showP <= 0) return;
    ctx.fillText(dl.txt.slice(0, Math.ceil(dl.txt.length * showP)), left, dl.y);
    if (dl.redactW > 0 && lt > dl.redactStart) {
      const rp = easeOutCubic((lt - dl.redactStart) / 0.35);
      ctx.fillStyle = "#181410";
      ctx.fillRect(left + w * (dl.redactX - 0.13), dl.y - w * 0.032, w * dl.redactW * rp, w * 0.062);
      ctx.fillStyle = ink;
    }
  });
  ctx.restore();

  // Dramatic slamming red rubber stamp "RAHASIA"
  if (lt > 2.75) {
    const sp = clamp01((lt - 2.75) / 0.22);
    const scale = sp < 1 ? 2.1 - 1.1 * easeOutCubic(sp) : 1;
    const shake = sp >= 1 && lt < 3.05 ? Math.sin(lt * 70) * 2.5 : 0;
    ctx.save();
    ctx.translate(w * 0.5 + shake, h * 0.855);
    ctx.rotate(-0.08);
    ctx.scale(scale, scale);
    ctx.globalAlpha = 0.88;
    ctx.strokeStyle = red;
    ctx.lineWidth = Math.max(3.5, w * 0.02);
    drawRoundedRect(ctx, -w * 0.34, -h * 0.044, w * 0.68, h * 0.088, 6);
    ctx.stroke();
    ctx.lineWidth = 1.4;
    drawRoundedRect(ctx, -w * 0.31, -h * 0.036, w * 0.62, h * 0.072, 4);
    ctx.stroke();
    ctx.font = `900 ${Math.round(w * 0.088)}px ui-monospace, "Courier New", monospace`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = red;
    ctx.fillText("RAHASIA", 0, 2);
    ctx.restore();
  }
}

// ============================================================================
// 7. ORIGAMI / LOW-POLY 3D
// ============================================================================

function drawLowPolyBackground(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  mood: SceneMood,
  t: number
): void {
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  if (mood === "dusk") {
    sky.addColorStop(0, "#241942");
    sky.addColorStop(0.55, "#6D3B6E");
    sky.addColorStop(1, "#F08A6C");
  } else if (mood === "night") {
    sky.addColorStop(0, "#0A1124");
    sky.addColorStop(0.6, "#162447");
    sky.addColorStop(1, "#223966");
  } else {
    sky.addColorStop(0, "#12264A");
    sky.addColorStop(0.58, "#29487A");
    sky.addColorStop(1, "#4ECDC4");
  }
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Subtle low-poly diamond stars
  ctx.save();
  for (let i = 0; i < 16; i++) {
    const sx = hash2(i * 6.3) * w;
    const sy = hash2(i * 3.7) * h * 0.45;
    const sr = 1.8 + (i % 3) * 1.1;
    ctx.globalAlpha = 0.28 + Math.sin(t * 2.2 + i) * 0.2;
    ctx.fillStyle = "#F8FAFC";
    ctx.beginPath();
    ctx.moveTo(sx, sy - sr);
    ctx.lineTo(sx + sr * 0.7, sy);
    ctx.lineTo(sx, sy + sr);
    ctx.lineTo(sx - sr * 0.7, sy);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Faceted low-poly mountain range along bottom
  const peaks: { x: number; y: number }[] = [
    { x: -0.05, y: 0.78 },
    { x: 0.16, y: 0.62 },
    { x: 0.36, y: 0.74 },
    { x: 0.56, y: 0.58 },
    { x: 0.79, y: 0.68 },
    { x: 1.05, y: 0.75 },
  ];
  const baseLine = h * 1.02;
  const lit = mood === "dusk" ? "#FF9F7A" : "#5EEAD4";
  const mid = mood === "dusk" ? "#9B4D7E" : "#2563EB";
  const dark = mood === "dusk" ? "#3B1E4A" : "#111E3A";

  for (let i = 0; i < peaks.length - 1; i++) {
    const p1 = peaks[i];
    const p2 = peaks[i + 1];
    const apex = p1.y < p2.y ? p1 : p2;
    const ridgeX = (p1.x + p2.x) * 0.5;
    const ridgeY = Math.min(p1.y, p2.y) + 0.12;

    // Left lit facet
    ctx.fillStyle = i % 2 === 0 ? lit : mid;
    ctx.globalAlpha = i % 2 === 0 ? 0.32 : 0.45;
    ctx.beginPath();
    ctx.moveTo(p1.x * w, p1.y * h);
    ctx.lineTo(apex.x * w, apex.y * h);
    ctx.lineTo(ridgeX * w, ridgeY * h);
    ctx.lineTo(p1.x * w, baseLine);
    ctx.closePath();
    ctx.fill();

    // Right shadow facet
    ctx.fillStyle = dark;
    ctx.globalAlpha = 0.72;
    ctx.beginPath();
    ctx.moveTo(apex.x * w, apex.y * h);
    ctx.lineTo(p2.x * w, p2.y * h);
    ctx.lineTo(p2.x * w, baseLine);
    ctx.lineTo(ridgeX * w, ridgeY * h);
    ctx.closePath();
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// True 3D rotating faceted octahedron/crystal geometry
const CRYSTAL_VERTS: [number, number, number][] = [
  [0, 1.35, 0], // top
  [0.95, 0.25, 0],
  [0.29, 0.25, 0.9],
  [-0.77, 0.25, 0.56],
  [-0.77, 0.25, -0.56],
  [0.29, 0.25, -0.9],
  [0, -1.25, 0], // bottom
];

const CRYSTAL_FACES: [number, number, number, string][] = [
  [0, 1, 2, "#FF6B6B"],
  [0, 2, 3, "#FFD166"],
  [0, 3, 4, "#4ECDC4"],
  [0, 4, 5, "#60A5FA"],
  [0, 5, 1, "#F472B6"],
  [6, 2, 1, "#EF4444"],
  [6, 3, 2, "#F59E0B"],
  [6, 4, 3, "#14B8A6"],
  [6, 5, 4, "#3B82F6"],
  [6, 1, 5, "#EC4899"],
];

function drawLowPolyShowcase(ctx: CanvasRenderingContext2D, w: number, h: number, t: number): void {
  const dur = 6.5;
  const lt = ((t % dur) + dur) % dur;
  drawLowPolyBackground(ctx, w, h, "paper", lt);

  // Orbit ring behind crystal
  const cx = w * 0.5;
  const cy = h * 0.42 + Math.sin(lt * 1.9) * (h * 0.014);
  ctx.save();
  ctx.strokeStyle = "rgba(255,255,255,0.22)";
  ctx.lineWidth = 1.5;
  ctx.translate(cx, cy);
  ctx.rotate(-0.22);
  ctx.beginPath();
  ctx.ellipse(0, 0, w * 0.36, w * 0.09, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Rotate & project 3D vertices
  const ry = lt * 0.95;
  const rx = 0.28 + Math.sin(lt * 0.7) * 0.12;
  const scale = w * 0.25;

  const proj = CRYSTAL_VERTS.map(([x, y, z]) => {
    const x1 = x * Math.cos(ry) - z * Math.sin(ry);
    const z1 = x * Math.sin(ry) + z * Math.cos(ry);
    const y2 = y * Math.cos(rx) - z1 * Math.sin(rx);
    const z2 = y * Math.sin(rx) + z1 * Math.cos(rx);
    const fov = 4.2 / (4.2 + z2);
    return { x: cx + x1 * scale * fov, y: cy - y2 * scale * fov, z: z2, vx: x1, vy: y2, vz: z2 };
  });

  // Painter depth sort + flat directional Lambert shading
  const faces = CRYSTAL_FACES.map(([a, b, c, baseHex]) => {
    const va = proj[a];
    const vb = proj[b];
    const vc = proj[c];
    const avgZ = (va.z + vb.z + vc.z) / 3;
    const ux = vb.vx - va.vx;
    const uy = vb.vy - va.vy;
    const uz = vb.vz - va.vz;
    const vx = vc.vx - va.vx;
    const vy = vc.vy - va.vy;
    const vz = vc.vz - va.vz;
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    const nLen = Math.hypot(nx, ny, nz) || 1;
    const light = clamp01((nx * 0.45 + ny * 0.62 - nz * 0.65) / nLen * 0.55 + 0.52);
    return { va, vb, vc, avgZ, baseHex, light };
  }).sort((f1, f2) => f2.avgZ - f1.avgZ);

  ctx.save();
  for (const f of faces) {
    ctx.beginPath();
    ctx.moveTo(f.va.x, f.va.y);
    ctx.lineTo(f.vb.x, f.vb.y);
    ctx.lineTo(f.vc.x, f.vc.y);
    ctx.closePath();
    ctx.fillStyle = f.baseHex;
    ctx.fill();
    // Apply facet shading overlay
    ctx.fillStyle = f.light > 0.58 ? `rgba(255,255,255,${(f.light - 0.58) * 0.72})` : `rgba(10,18,40,${(0.58 - f.light) * 0.72})`;
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.42)";
    ctx.lineWidth = 1.1;
    ctx.stroke();
  }
  ctx.restore();

  // Sharp origami paper label
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `900 ${Math.round(w * 0.088)}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillStyle = "rgba(10,18,40,0.45)";
  ctx.fillText("ORIGAMI", w / 2 + 2, h * 0.8 + 2);
  ctx.fillStyle = "#F8FAFC";
  ctx.fillText("ORIGAMI", w / 2, h * 0.8);
  ctx.font = `800 ${Math.round(w * 0.056)}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillStyle = "#5EEAD4";
  ctx.fillText("LOW-POLY 3D", w / 2, h * 0.865);
  ctx.restore();
}

// ============================================================================
// PUBLIC DISPATCHERS
// ============================================================================

export function renderCustomStyleBackground(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  pattern: PatternType,
  mood: SceneMood,
  globalTime: number
): boolean {
  switch (pattern) {
    case "whiteboard_marker":
      drawWhiteboardBackground(ctx, w, h, mood, globalTime);
      return true;
    case "terminal_crt":
      drawTerminalCrtBackground(ctx, w, h, mood, globalTime);
      return true;
    case "red_string_board":
      drawRedStringBackground(ctx, w, h, mood, globalTime);
      return true;
    case "chat_bubble_pov":
      drawChatPovBackground(ctx, w, h, mood, globalTime);
      return true;
    case "risograph_indie":
      drawRisographBackground(ctx, w, h, mood, globalTime);
      return true;
    case "classified_archive":
      drawArchiveBackground(ctx, w, h, mood, globalTime);
      return true;
    case "lowpoly_origami":
      drawLowPolyBackground(ctx, w, h, mood, globalTime);
      return true;
    default:
      return false;
  }
}

export function renderCustomStyleShowcase(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  style: VisualStyle,
  elapsedSec: number
): { handled: boolean; durationSec: number } {
  switch (style.pattern) {
    case "whiteboard_marker":
      drawWhiteboardShowcase(ctx, w, h, elapsedSec);
      return { handled: true, durationSec: 6.2 };
    case "terminal_crt":
      drawTerminalCrtShowcase(ctx, w, h, elapsedSec);
      return { handled: true, durationSec: 6.0 };
    case "red_string_board":
      drawRedStringShowcase(ctx, w, h, elapsedSec);
      return { handled: true, durationSec: 6.5 };
    case "chat_bubble_pov":
      drawChatPovShowcase(ctx, w, h, elapsedSec);
      return { handled: true, durationSec: 6.5 };
    case "risograph_indie":
      drawRisographShowcase(ctx, w, h, elapsedSec);
      return { handled: true, durationSec: 6.0 };
    case "classified_archive":
      drawArchiveShowcase(ctx, w, h, elapsedSec);
      return { handled: true, durationSec: 6.5 };
    case "lowpoly_origami":
      drawLowPolyShowcase(ctx, w, h, elapsedSec);
      return { handled: true, durationSec: 6.5 };
    default:
      return { handled: false, durationSec: 5.0 };
  }
}

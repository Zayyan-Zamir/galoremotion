import { SceneItem, SfxCue, SfxName } from "../types/motion";

const VALID_SFX_NAMES = new Set<string>([
  "pop",
  "tick",
  "click",
  "tap",
  "thud",
  "boing",
  "swish",
  "whoosh",
  "boom",
  "rise",
  "ding",
  "sparkle",
  "coin",
  "cash",
  "type",
  "shutter",
  "heart",
  "tock",
  "rocket",
  "notify",
  "drop",
  "paper",
  "chalk",
  "beep",
  "blip",
  "laser",
  "step",
  "pageflip",
  "bubble",
  "snap",
  "clap",
  "impact",
  "kick",
  "braam",
  "swipe",
  "whip",
  "glitch",
  "stamp",
  "slide",
  "scratch",
  "buzzer",
  "correct",
  "tada",
  "magic",
  "hujan",
  "hujan_deras",
  "angin",
  "keramaian",
  "pasar",
  "jalan",
  "burung",
  "jangkrik",
  "ombak",
  "sungai",
  "api",
  "kereta",
  "anak",
  "kafe",
  "kantor",
  "petir",
  "pintu",
  "pintu_buka",
  "ketuk",
  "langkah",
  "lari",
  "jantung",
  "tepuk",
  "sorak",
  "tawa",
  "bayi",
  "ayam",
  "kucing",
  "anjing",
  "motor",
  "mobil",
  "klakson",
  "rem",
  "jam",
  "alarm",
  "telepon",
  "notif",
  "ketik",
  "koin",
  "kasir",
  "tuang",
  "tetes",
  "kaca_pecah",
  "goreng",
  "bel",
  "kamera",
  "kertas",
  "resleting",
  "korek",
  "ledakan",
  "pukul",
  "napas",
  "batuk",
  "helaan",
]);

export function normalizeSfxName(raw: string): SfxName {
  const lower = String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "_");
  if (!lower) return "pop";
  if (VALID_SFX_NAMES.has(lower)) return lower;
  if (lower.includes("meow") || lower.includes("cat") || lower.includes("kucing")) return "kucing";
  if (lower.includes("koin") || lower.includes("coin") || lower.includes("uang")) return "coin";
  if (lower.includes("kasir") || lower.includes("cash")) return "cash";
  if (lower.includes("flip") || lower.includes("page")) return "pageflip";
  if (lower.includes("kertas") || lower.includes("paper")) return "paper";
  if (lower.includes("ketik") || lower.includes("type")) return "type";
  if (lower.includes("chime") || lower.includes("magic")) return "magic";
  if (lower.includes("sparkle") || lower.includes("glitter")) return "sparkle";
  if (lower.includes("bell") || lower.includes("bel")) return "ding";
  if (lower.includes("boom") || lower.includes("ledakan")) return "boom";
  if (lower.includes("braam") || lower.includes("trailer")) return "braam";
  if (lower.includes("impact") || lower.includes("slam") || lower.includes("pukul")) return "impact";
  if (lower.includes("kick") || lower.includes("bass")) return "kick";
  if (lower.includes("thud") || lower.includes("jatuh")) return "thud";
  if (lower.includes("tap") || lower.includes("ketuk")) return "tap";
  if (lower.includes("click") || lower.includes("klik")) return "click";
  if (lower.includes("tick") || lower.includes("tock")) return "tick";
  if (lower.includes("swipe")) return "swipe";
  if (lower.includes("swish") || lower.includes("whip") || lower.includes("whoosh")) return "whoosh";
  if (lower.includes("laser")) return "laser";
  if (lower.includes("rocket") || lower.includes("roket")) return "rocket";
  if (lower.includes("blip") || lower.includes("8bit")) return "blip";
  if (lower.includes("beep") || lower.includes("alarm")) return "beep";
  if (lower.includes("glitch")) return "glitch";
  if (lower.includes("buzzer") || lower.includes("salah") || lower.includes("error")) return "buzzer";
  if (lower.includes("correct") || lower.includes("benar")) return "correct";
  if (lower.includes("hujan")) return "hujan";
  if (lower.includes("petir") || lower.includes("thunder")) return "petir";
  if (lower.includes("angin") || lower.includes("wind")) return "angin";
  if (lower.includes("drop") || lower.includes("tetes")) return "drop";
  return "pop";
}

export function extractSfxCuesFromCode(code?: string): SfxCue[] {
  if (!code || typeof code !== "string") return [];
  const cues: SfxCue[] = [];
  const regex =
    /s\.sfx\(\s*["']([^"']+)["']\s*(?:,\s*([\d.]+))?\s*(?:,\s*([\d.]+))?\s*(?:,\s*([\d.]+))?\s*\)/g;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(code)) !== null) {
    const name = normalizeSfxName(m[1]);
    const atSec = m[2] !== undefined ? Math.max(0, Number(m[2]) || 0) : 0.12;
    const volume = m[3] !== undefined ? Math.max(0.05, Math.min(1, Number(m[3]) || 0.65)) : 0.65;
    const hasExplicitPitch = m[4] !== undefined;
    const explicitPitch = hasExplicitPitch ? Math.max(0.45, Math.min(2.2, Number(m[4]) || 1)) : 1;

    // Deduplicate identical millisecond calls from accidental paste duplicates
    if (!cues.some((c) => c.name === name && Math.abs(c.atSec - atSec) < 0.03)) {
      cues.push({
        name,
        atSec,
        volume,
        pitch: explicitPitch,
      });
    }
  }

  const sorted = cues.sort((a, b) => a.atSec - b.atSec).slice(0, 18);

  // Automatic staircase pitch climb for rapid repeats of identical SFX without explicit pitch
  const lastByName = new Map<string, { atSec: number; count: number }>();
  for (const cue of sorted) {
    const prev = lastByName.get(cue.name);
    if (prev && cue.atSec - prev.atSec <= 0.65) {
      const nextCount = Math.min(6, prev.count + 1);
      if ((cue.pitch ?? 1) === 1) {
        cue.pitch = Number(Math.min(1.9, 1 + nextCount * 0.11).toFixed(2));
      }
      lastByName.set(cue.name, { atSec: cue.atSec, count: nextCount });
    } else {
      lastByName.set(cue.name, { atSec: cue.atSec, count: 0 });
    }
  }

  return sorted;
}

export function resolveSceneSfxCues(
  scene: SceneItem,
  sceneIndex: number,
  totalScenes: number
): SfxCue[] {
  if (Array.isArray(scene.sfxCues) && scene.sfxCues.length > 0) {
    return scene.sfxCues;
  }
  const fromCode = extractSfxCuesFromCode(scene.customCode);
  if (fromCode.length > 0) {
    return fromCode;
  }

  const dur = Math.max(2, scene.durationSec || 4);
  const cues: SfxCue[] = [];
  const preset = scene.motionPreset || "kinetic_type";
  const textBlob = `${scene.headline} ${scene.narasi} ${scene.visualCue}`.toLowerCase();
  const isMoneyScene = /\b(uang|koin|coin|rupiah|rp|cuan|harga|murah|hemat|diskon|profit|omzet)\b/i.test(textBlob);

  // Crisp page flip or soft whoosh on scene transition
  cues.push({
    name: sceneIndex > 0 ? "pageflip" : "whoosh",
    atSec: 0.04,
    volume: 0.44,
    pitch: sceneIndex > 0 ? 1.04 : 1,
  });

  if (/\b(kucing|meong|cat)\b/i.test(textBlob)) {
    cues.push({ name: "kucing", atSec: Math.min(dur * 0.3, 0.95), volume: 0.48, pitch: 1 });
  } else {
    cues.push({ name: "pop", atSec: 0.22, volume: 0.5, pitch: 1.06 });
  }

  if (preset === "checklist" || preset === "flowchart") {
    const count = Math.min(4, Math.max(2, scene.bullets?.length || 3));
    for (let i = 0; i < count; i++) {
      cues.push({
        name: i % 2 === 0 ? "tick" : "click",
        atSec: Math.min(dur - 0.45, 0.48 + i * 0.44),
        volume: 0.44,
        pitch: 1 + i * 0.09,
      });
    }
  } else if (preset === "stat_counter") {
    cues.push({ name: "click", atSec: Math.min(dur * 0.16, 0.36), volume: 0.38, pitch: 1.05 });
    cues.push({ name: "tick", atSec: Math.min(dur * 0.25, 0.56), volume: 0.4, pitch: 1.18 });
    cues.push({
      name: isMoneyScene ? "coin" : "ding",
      atSec: Math.min(dur * 0.42, 1.05),
      volume: 0.48,
      pitch: 1.04,
    });
  } else if (preset === "split_compare") {
    cues.push({ name: "whoosh", atSec: Math.min(dur * 0.24, 0.72), volume: 0.38, pitch: 1.18 });
    cues.push({ name: "pop", atSec: Math.min(dur * 0.34, 1.02), volume: 0.45, pitch: 1.12 });
  } else if (isMoneyScene) {
    cues.push({ name: "coin", atSec: Math.min(dur * 0.38, 1.15), volume: 0.45, pitch: 1 });
  } else if (dur >= 2.8) {
    cues.push({ name: "click", atSec: Math.min(dur * 0.36, 1.1), volume: 0.34, pitch: 1.08 });
  }

  if (sceneIndex === totalScenes - 1 && dur >= 2.8) {
    cues.push({ name: "tada", atSec: Math.max(1.3, dur * 0.64), volume: 0.46, pitch: 1 });
  } else if (dur >= 3.0) {
    cues.push({ name: "sparkle", atSec: Math.max(1.4, dur * 0.66), volume: 0.38, pitch: 1.02 });
  }

  return cues.sort((a, b) => a.atSec - b.atSec);
}

let cachedNoiseBuffer: AudioBuffer | null = null;
let cachedNoiseSampleRate = 0;

function getWhiteNoiseBuffer(ctx: BaseAudioContext): AudioBuffer {
  if (cachedNoiseBuffer && cachedNoiseSampleRate === ctx.sampleRate) {
    return cachedNoiseBuffer;
  }
  const length = Math.floor(ctx.sampleRate * 2.2);
  const buf = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  cachedNoiseBuffer = buf;
  cachedNoiseSampleRate = ctx.sampleRate;
  return buf;
}

export function scheduleSfxInAudioContext(
  ctx: BaseAudioContext,
  dest: AudioNode,
  whenSec: number,
  rawName: string,
  volume = 0.55,
  pitch = 1
) {
  const name = normalizeSfxName(rawName);
  const t0 = Math.max(ctx.currentTime + 0.005, whenSec);
  const vol = Math.max(0.02, Math.min(1, volume)) * 0.34;
  const p = Math.max(0.45, Math.min(2.2, pitch));

  if (name === "pop" || name === "bubble" || name === "drop" || name === "tetes") {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "sine";
    if (name === "bubble" || name === "drop" || name === "tetes") {
      osc.frequency.setValueAtTime(480 * p, t0);
      osc.frequency.exponentialRampToValueAtTime(1120 * p, t0 + 0.09);
    } else {
      osc.frequency.setValueAtTime(320 * p, t0);
      osc.frequency.exponentialRampToValueAtTime(680 * p, t0 + 0.045);
      osc.frequency.exponentialRampToValueAtTime(240 * p, t0 + 0.11);
    }
    g.gain.setValueAtTime(0.001, t0);
    g.gain.linearRampToValueAtTime(vol * 1.15, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.12);
    osc.connect(g);
    g.connect(dest);
    osc.start(t0);
    osc.stop(t0 + 0.13);
    return;
  }

  if (name === "boing" || name === "slide") {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(240 * p, t0);
    osc.frequency.exponentialRampToValueAtTime(590 * p, t0 + 0.12);
    osc.frequency.exponentialRampToValueAtTime(420 * p, t0 + 0.24);
    g.gain.setValueAtTime(0.001, t0);
    g.gain.linearRampToValueAtTime(vol * 1.0, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.28);
    osc.connect(g);
    g.connect(dest);
    osc.start(t0);
    osc.stop(t0 + 0.3);
    return;
  }

  if (
    name === "tick" ||
    name === "click" ||
    name === "tap" ||
    name === "type" ||
    name === "ketik" ||
    name === "tock" ||
    name === "jam" ||
    name === "snap" ||
    name === "step" ||
    name === "langkah" ||
    name === "ketuk"
  ) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = name === "tick" || name === "type" || name === "ketik" ? "triangle" : "sine";
    const baseMap: Record<string, number> = {
      tick: 1350,
      tock: 720,
      jam: 780,
      type: 1550,
      ketik: 1550,
      snap: 1800,
      step: 260,
      langkah: 260,
      ketuk: 420,
      tap: 680,
      click: 950,
    };
    const startF = (baseMap[name] || 950) * p;
    osc.frequency.setValueAtTime(startF, t0);
    osc.frequency.exponentialRampToValueAtTime(startF * 0.42, t0 + 0.048);
    g.gain.setValueAtTime(0.001, t0);
    g.gain.linearRampToValueAtTime(vol * 0.9, t0 + 0.004);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.06);
    osc.connect(g);
    g.connect(dest);
    osc.start(t0);
    osc.stop(t0 + 0.065);
    return;
  }

  if (name === "thud" || name === "kick" || name === "stamp" || name === "pintu" || name === "pukul") {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "sine";
    const startF = (name === "kick" ? 175 : 140) * p;
    osc.frequency.setValueAtTime(startF, t0);
    osc.frequency.exponentialRampToValueAtTime(44 * p, t0 + 0.17);
    g.gain.setValueAtTime(0.001, t0);
    g.gain.linearRampToValueAtTime(vol * 1.28, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.19);
    osc.connect(g);
    g.connect(dest);
    osc.start(t0);
    osc.stop(t0 + 0.2);
    return;
  }

  if (name === "boom" || name === "impact" || name === "braam" || name === "ledakan" || name === "petir") {
    const sub = ctx.createOscillator();
    const sg = ctx.createGain();
    sub.type = name === "braam" ? "sawtooth" : "sine";
    sub.frequency.setValueAtTime((name === "braam" ? 96 : 125) * p, t0);
    sub.frequency.exponentialRampToValueAtTime(34 * p, t0 + 0.48);
    sg.gain.setValueAtTime(0.001, t0);
    sg.gain.linearRampToValueAtTime(vol * 1.35, t0 + 0.018);
    sg.gain.exponentialRampToValueAtTime(0.001, t0 + 0.56);
    sub.connect(sg);
    sg.connect(dest);
    sub.start(t0);
    sub.stop(t0 + 0.58);

    const nSrc = ctx.createBufferSource();
    nSrc.buffer = getWhiteNoiseBuffer(ctx);
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(950 * p, t0);
    lp.frequency.exponentialRampToValueAtTime(160, t0 + 0.46);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.001, t0);
    ng.gain.linearRampToValueAtTime(vol * 0.9, t0 + 0.02);
    ng.gain.exponentialRampToValueAtTime(0.001, t0 + 0.48);
    nSrc.connect(lp);
    lp.connect(ng);
    ng.connect(dest);
    nSrc.start(t0);
    nSrc.stop(t0 + 0.5);
    return;
  }

  if (
    name === "whoosh" ||
    name === "swish" ||
    name === "swipe" ||
    name === "whip" ||
    name === "pageflip" ||
    name === "paper" ||
    name === "kertas" ||
    name === "chalk" ||
    name === "clap" ||
    name === "tepuk" ||
    name === "shutter" ||
    name === "kamera" ||
    name === "kaca_pecah"
  ) {
    const src = ctx.createBufferSource();
    src.buffer = getWhiteNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = name === "kaca_pecah" || name === "shutter" || name === "kamera" ? "highpass" : "bandpass";
    const isShort = name === "clap" || name === "tepuk" || name === "shutter" || name === "kamera";
    const dur = isShort ? 0.1 : name === "pageflip" || name === "paper" || name === "kertas" ? 0.16 : 0.24;

    if (name === "whip" || name === "swipe" || name === "swish") {
      filter.frequency.setValueAtTime(600 * p, t0);
      filter.frequency.exponentialRampToValueAtTime(2400 * p, t0 + dur * 0.65);
      filter.Q.value = 1.8;
    } else if (name === "pageflip" || name === "paper" || name === "kertas") {
      filter.frequency.setValueAtTime(1900 * p, t0);
      filter.frequency.exponentialRampToValueAtTime(950 * p, t0 + dur);
      filter.Q.value = 1.6;
    } else {
      filter.frequency.setValueAtTime(420 * p, t0);
      filter.frequency.exponentialRampToValueAtTime(1650 * p, t0 + dur * 0.55);
      filter.frequency.exponentialRampToValueAtTime(480 * p, t0 + dur);
      filter.Q.value = 1.2;
    }
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, t0);
    g.gain.linearRampToValueAtTime(vol * 0.85, t0 + Math.min(0.04, dur * 0.25));
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(dest);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
    return;
  }

  if (name === "rise" || name === "rocket") {
    const src = ctx.createBufferSource();
    src.buffer = getWhiteNoiseBuffer(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(280 * p, t0);
    bp.frequency.exponentialRampToValueAtTime(2200 * p, t0 + 0.85);
    bp.Q.value = 1.9;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, t0);
    g.gain.linearRampToValueAtTime(vol * 0.78, t0 + 0.62);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.9);
    src.connect(bp);
    bp.connect(g);
    g.connect(dest);
    src.start(t0);
    src.stop(t0 + 0.92);
    return;
  }

  if (name === "laser") {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(1480 * p, t0);
    osc.frequency.exponentialRampToValueAtTime(240 * p, t0 + 0.18);
    g.gain.setValueAtTime(0.001, t0);
    g.gain.linearRampToValueAtTime(vol * 0.65, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.19);
    osc.connect(g);
    g.connect(dest);
    osc.start(t0);
    osc.stop(t0 + 0.21);
    return;
  }

  if (name === "beep" || name === "blip" || name === "notify" || name === "notif" || name === "alarm" || name === "telepon") {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = name === "blip" ? "square" : "sine";
    const f1 = name === "blip" ? 660 * p : name === "notify" || name === "notif" ? 1175 * p : 980 * p;
    osc.frequency.setValueAtTime(f1, t0);
    if (name === "notify" || name === "notif") {
      osc.frequency.setValueAtTime(1568 * p, t0 + 0.08);
    } else if (name === "blip") {
      osc.frequency.setValueAtTime(880 * p, t0 + 0.05);
    }
    g.gain.setValueAtTime(0.001, t0);
    g.gain.linearRampToValueAtTime(vol * 0.68, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.22);
    osc.connect(g);
    g.connect(dest);
    osc.start(t0);
    osc.stop(t0 + 0.24);
    return;
  }

  if (name === "glitch" || name === "scratch") {
    [0, 0.04, 0.08].forEach((offset, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime((idx % 2 === 0 ? 780 : 320) * p, t0 + offset);
      g.gain.setValueAtTime(0.001, t0 + offset);
      g.gain.linearRampToValueAtTime(vol * 0.55, t0 + offset + 0.005);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + offset + 0.036);
      osc.connect(g);
      g.connect(dest);
      osc.start(t0 + offset);
      osc.stop(t0 + offset + 0.04);
    });
    return;
  }

  if (name === "buzzer") {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(155 * p, t0);
    osc.frequency.linearRampToValueAtTime(132 * p, t0 + 0.24);
    g.gain.setValueAtTime(0.001, t0);
    g.gain.linearRampToValueAtTime(vol * 0.62, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.26);
    osc.connect(g);
    g.connect(dest);
    osc.start(t0);
    osc.stop(t0 + 0.28);
    return;
  }

  if (name === "heart" || name === "jantung") {
    [0, 0.22].forEach((dt, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime((idx === 0 ? 74 : 62) * p, t0 + dt);
      osc.frequency.exponentialRampToValueAtTime(36, t0 + dt + 0.14);
      g.gain.setValueAtTime(0.001, t0 + dt);
      g.gain.linearRampToValueAtTime(vol * 1.15, t0 + dt + 0.014);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + dt + 0.15);
      osc.connect(g);
      g.connect(dest);
      osc.start(t0 + dt);
      osc.stop(t0 + dt + 0.16);
    });
    return;
  }

  if (name === "hujan" || name === "hujan_deras" || name === "angin" || name === "ombak" || name === "sungai" || name === "api") {
    const src = ctx.createBufferSource();
    src.buffer = getWhiteNoiseBuffer(ctx);
    const lp = ctx.createBiquadFilter();
    lp.type = name === "angin" ? "bandpass" : "lowpass";
    lp.frequency.setValueAtTime(name === "hujan_deras" ? 1850 : name === "angin" ? 560 : 1200, t0);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, t0);
    g.gain.linearRampToValueAtTime(vol * 0.42, t0 + 0.25);
    g.gain.linearRampToValueAtTime(vol * 0.36, t0 + 1.5);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + 2.05);
    src.connect(lp);
    lp.connect(g);
    g.connect(dest);
    src.start(t0);
    src.stop(t0 + 2.1);
    return;
  }

  if (name === "ding" || name === "bel" || name === "correct") {
    const notes = name === "correct" ? [659.25, 987.77] : [880, 1318.5];
    notes.forEach((freq, idx) => {
      const nt = name === "correct" ? t0 + idx * 0.07 : t0;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq * p, nt);
      g.gain.setValueAtTime(0.001, nt);
      g.gain.linearRampToValueAtTime(vol * (idx === 0 ? 0.85 : 0.46), nt + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, nt + 0.36);
      osc.connect(g);
      g.connect(dest);
      osc.start(nt);
      osc.stop(nt + 0.38);
    });
    return;
  }

  if (name === "sparkle" || name === "magic") {
    const notes = name === "magic" ? [783.99, 987.77, 1174.66, 1567.98, 2093] : [1046.5, 1318.5, 1567.98, 2093];
    notes.forEach((n, idx) => {
      const nt = t0 + idx * 0.055;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(n * p, nt);
      g.gain.setValueAtTime(0.001, nt);
      g.gain.linearRampToValueAtTime(vol * 0.52, nt + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, nt + 0.24);
      osc.connect(g);
      g.connect(dest);
      osc.start(nt);
      osc.stop(nt + 0.26);
    });
    return;
  }

  if (name === "tada" || name === "sorak") {
    const chord = [523.25, 659.25, 783.99, 1046.5];
    chord.forEach((n, idx) => {
      const nt = t0 + idx * 0.04;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(n * p, nt);
      g.gain.setValueAtTime(0.001, nt);
      g.gain.linearRampToValueAtTime(vol * 0.55, nt + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, nt + 0.42);
      osc.connect(g);
      g.connect(dest);
      osc.start(nt);
      osc.stop(nt + 0.45);
    });
    return;
  }

  if (name === "coin" || name === "cash" || name === "koin" || name === "kasir") {
    const freqs = name === "cash" || name === "kasir" ? [1318.5, 1760.0] : [987.77, 1318.51];
    freqs.forEach((freq, idx) => {
      const nt = t0 + idx * 0.068;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq * p, nt);
      g.gain.setValueAtTime(0.001, nt);
      g.gain.linearRampToValueAtTime(vol * (idx === 0 ? 0.8 : 0.9), nt + 0.006);
      g.gain.exponentialRampToValueAtTime(0.001, nt + (idx === 0 ? 0.11 : 0.28));
      osc.connect(g);
      g.connect(dest);
      osc.start(nt);
      osc.stop(nt + 0.3);
    });
    return;
  }

  if (name === "kucing") {
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(420 * p, t0);
    osc.frequency.exponentialRampToValueAtTime(640 * p, t0 + 0.14);
    osc.frequency.exponentialRampToValueAtTime(480 * p, t0 + 0.34);
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(1100 * p, t0);
    filter.Q.value = 2.6;
    g.gain.setValueAtTime(0.001, t0);
    g.gain.linearRampToValueAtTime(vol * 0.72, t0 + 0.05);
    g.gain.linearRampToValueAtTime(vol * 0.58, t0 + 0.18);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.36);
    osc.connect(filter);
    filter.connect(g);
    g.connect(dest);
    osc.start(t0);
    osc.stop(t0 + 0.38);
    return;
  }

  // Fallback gentle chime for any exotic cue
  const fallbackOsc = ctx.createOscillator();
  const fallbackG = ctx.createGain();
  fallbackOsc.type = "sine";
  fallbackOsc.frequency.setValueAtTime(520 * p, t0);
  fallbackOsc.frequency.exponentialRampToValueAtTime(280 * p, t0 + 0.1);
  fallbackG.gain.setValueAtTime(0.001, t0);
  fallbackG.gain.linearRampToValueAtTime(vol * 0.7, t0 + 0.01);
  fallbackG.gain.exponentialRampToValueAtTime(0.001, t0 + 0.12);
  fallbackOsc.connect(fallbackG);
  fallbackG.connect(dest);
  fallbackOsc.start(t0);
  fallbackOsc.stop(t0 + 0.13);
}

let liveAudioCtx: AudioContext | null = null;

export function playSfxLive(name: string, volume = 0.55, pitch = 1) {
  if (typeof window === "undefined") return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    if (!liveAudioCtx || liveAudioCtx.state === "closed") {
      liveAudioCtx = new AudioCtx();
    }
    if (liveAudioCtx.state === "suspended") {
      liveAudioCtx.resume().catch(() => {});
    }
    scheduleSfxInAudioContext(liveAudioCtx, liveAudioCtx.destination, liveAudioCtx.currentTime, name, volume, pitch);
  } catch {
    // ignore browser autoplay restriction errors before first gesture
  }
}

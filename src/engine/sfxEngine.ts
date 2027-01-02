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
  "vine_boom",
  "bruh",
  "bonk",
  "record_scratch",
  "dramatic_sting",
  "sad_trombone",
  "rimshot",
  "airhorn",
  "slap",
  "pan_hit",
  "slip_whistle",
  "gasp",
  "sus_sting",
  "anime_wow",
  "door_slam",
  "wa_notif",
  "phone_vibrate",
  "drumroll",
  "awkward_cough",
  "crowd_gasp",
  "fail_horn",
  "level_up",
  "beep_censor",
  "sip_slurp",
  "kentut",
  "bel_sepeda",
  "rantai",
  "bel_sekolah",
  "mesin_motor",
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
  if (lower.includes("bel_sepeda") || lower.includes("bicycle_bell") || lower.includes("kring_sepeda") || lower.includes("trining")) return "bel_sepeda";
  if (lower.includes("bel_sekolah") || lower.includes("school_bell")) return "bel_sekolah";
  if (lower.includes("rantai") || lower.includes("chain") || lower.includes("kretek")) return "rantai";
  if (lower.includes("mesin_motor") || lower.includes("motor") || lower.includes("matic") || lower.includes("brum")) return "mesin_motor";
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
  // Viral & comedy aliases
  if (lower.includes("vine") || lower.includes("bass_drop") || lower.includes("dun_dun")) return "vine_boom";
  if (lower.includes("bruh") || lower.includes("bro_moment")) return "bruh";
  if (lower.includes("bonk") || lower.includes("getok") || lower.includes("jeduk")) return "bonk";
  if (lower.includes("record") || lower.includes("vinyl") || lower.includes("piringan")) return "record_scratch";
  if (lower.includes("dramatic") || lower.includes("dramatis") || lower.includes("shock")) return "dramatic_sting";
  if (lower.includes("trombone") || lower.includes("wah_wah") || lower.includes("sedih")) return "sad_trombone";
  if (lower.includes("rimshot") || lower.includes("badum") || lower.includes("ba_dum") || lower.includes("punchline")) return "rimshot";
  if (lower.includes("airhorn") || lower.includes("horn") || lower.includes("mlg")) return "airhorn";
  if (lower.includes("slap") || lower.includes("plak") || lower.includes("tampar") || lower.includes("gampar")) return "slap";
  if (lower.includes("pan") || lower.includes("wajan") || lower.includes("panci") || lower.includes("clang")) return "pan_hit";
  if (lower.includes("slip") || lower.includes("terpeleset") || lower.includes("whistle") || lower.includes("peluit")) return "slip_whistle";
  if (lower.includes("crowd_gasp")) return "crowd_gasp";
  if (lower.includes("gasp") || lower.includes("kaget") || lower.includes("terkejut") || lower.includes("napas")) return "gasp";
  if (lower.includes("sus") || lower.includes("curiga") || lower.includes("misteri") || lower.includes("creepy")) return "sus_sting";
  if (lower.includes("wow") || lower.includes("anime") || lower.includes("kagum")) return "anime_wow";
  if (lower.includes("slam") || lower.includes("banting")) return "door_slam";
  if (lower.includes("wa") || lower.includes("whatsapp") || lower.includes("chat") || lower.includes("pesan")) return "wa_notif";
  if (lower.includes("vibrate") || lower.includes("getar")) return "phone_vibrate";
  if (lower.includes("drumroll") || lower.includes("drum")) return "drumroll";
  if (lower.includes("cough") || lower.includes("batuk") || lower.includes("ehem")) return "awkward_cough";
  if (lower.includes("fail") || lower.includes("gagal") || lower.includes("zonk")) return "fail_horn";
  if (lower.includes("level") || lower.includes("win") || lower.includes("menang") || lower.includes("naik")) return "level_up";
  if (lower.includes("censor") || lower.includes("sensor") || lower.includes("bleep")) return "beep_censor";
  if (lower.includes("slurp") || lower.includes("sruput") || lower.includes("seruput")) return "sip_slurp";
  if (lower.includes("kentut") || lower.includes("fart")) return "kentut";
  if (lower.includes("jangkrik") || lower.includes("cricket") || lower.includes("hening") || lower.includes("garing")) return "jangkrik";
  if (lower.includes("tawa") || lower.includes("ketawa") || lower.includes("laugh") || lower.includes("ngakak")) return "tawa";
  if (lower.includes("klakson") || lower.includes("honk")) return "klakson";
  if (lower.includes("rem") || lower.includes("brake") || lower.includes("decit")) return "rem";
  if (lower.includes("telepon") || lower.includes("ring") || lower.includes("kring")) return "telepon";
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
  } else if (/\b(kaget|astaga|buset|waduh|hah|seriusan|gak mungkin|plot twist|ternyata)\b/i.test(textBlob)) {
    cues.push({ name: "vine_boom", atSec: Math.min(dur * 0.28, 0.72), volume: 0.62, pitch: 1 });
  } else if (/\b(hening|garing|krik|kriuk|diam|sepi|jangkrik)\b/i.test(textBlob)) {
    cues.push({ name: "jangkrik", atSec: Math.min(dur * 0.35, 0.9), volume: 0.48, pitch: 1 });
  } else if (/\b(chat|wa|whatsapp|pesan|notif|ping)\b/i.test(textBlob)) {
    cues.push({ name: "wa_notif", atSec: Math.min(dur * 0.22, 0.55), volume: 0.55, pitch: 1 });
  } else if (/\b(telepon|telpon|dering|kring|nelpon)\b/i.test(textBlob)) {
    cues.push({ name: "telepon", atSec: Math.min(dur * 0.24, 0.6), volume: 0.5, pitch: 1 });
  } else if (/\b(tampar|plak|tabok|geplak)\b/i.test(textBlob)) {
    cues.push({ name: "slap", atSec: Math.min(dur * 0.38, 1.0), volume: 0.62, pitch: 1 });
  } else if (/\b(bonk|getok|jitak|pentung|kepentok)\b/i.test(textBlob)) {
    cues.push({ name: "bonk", atSec: Math.min(dur * 0.36, 0.95), volume: 0.6, pitch: 1 });
  } else if (/\b(panci|wajan|banting|jatuh|bruk)\b/i.test(textBlob)) {
    cues.push({ name: "pan_hit", atSec: Math.min(dur * 0.36, 0.95), volume: 0.55, pitch: 1 });
  } else if (/\b(kentut|bau|preketek)\b/i.test(textBlob)) {
    cues.push({ name: "kentut", atSec: Math.min(dur * 0.42, 1.1), volume: 0.58, pitch: 1 });
  } else if (/\b(gagal|zonk|apes|salah|yah|rugi|boncos)\b/i.test(textBlob)) {
    cues.push({ name: "sad_trombone", atSec: Math.min(dur * 0.45, 1.2), volume: 0.52, pitch: 1 });
  } else if (/\b(curiga|aneh|mencurigakan|salah kirim|ketahuan|bocor)\b/i.test(textBlob)) {
    cues.push({ name: "sus_sting", atSec: Math.min(dur * 0.26, 0.68), volume: 0.56, pitch: 1 });
  } else if (/\b(bruh|males|capek|yaelah|eluh)\b/i.test(textBlob)) {
    cues.push({ name: "bruh", atSec: Math.min(dur * 0.4, 1.0), volume: 0.58, pitch: 1 });
  } else if (/\b(tunggu|bentar|stop|tahan|rem)\b/i.test(textBlob)) {
    cues.push({ name: "record_scratch", atSec: Math.min(dur * 0.25, 0.62), volume: 0.54, pitch: 1 });
  } else if (/\b(bel sepeda|kring|trining)\b/i.test(textBlob)) {
    cues.push({ name: "bel_sepeda", atSec: Math.min(dur * 0.24, 0.62), volume: 0.56, pitch: 1 });
  } else if (/\b(rantai|kretek|sepeda tua|ontel|gowes|digowes)\b/i.test(textBlob)) {
    cues.push({ name: "rantai", atSec: Math.min(dur * 0.28, 0.72), volume: 0.52, pitch: 1 });
  } else if (/\b(bel sekolah|teng sekolah|masuk kelas)\b/i.test(textBlob)) {
    cues.push({ name: "bel_sekolah", atSec: Math.min(dur * 0.26, 0.68), volume: 0.52, pitch: 1 });
  } else if (/\b(sepeda motor|naik motor|motor matic|starter motor|knalpot|brum|ojol)\b/i.test(textBlob)) {
    cues.push({ name: "mesin_motor", atSec: Math.min(dur * 0.22, 0.58), volume: 0.5, pitch: 1 });
  } else if (/\b(klakson|tin tin|tit tit)\b/i.test(textBlob)) {
    cues.push({ name: "klakson", atSec: Math.min(dur * 0.25, 0.65), volume: 0.52, pitch: 1 });
  } else if (/\b(minum|sruput|kopi|teh|es|kuah)\b/i.test(textBlob)) {
    cues.push({ name: "sip_slurp", atSec: Math.min(dur * 0.32, 0.85), volume: 0.46, pitch: 1 });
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
  } else if (scene.speakerName && /\b(haha|wkwk|ngakak|lucu|receh|ketawa)\b/i.test(textBlob)) {
    cues.push({ name: "rimshot", atSec: Math.min(dur * 0.65, dur - 0.55), volume: 0.52, pitch: 1 });
  } else if (dur >= 2.8) {
    cues.push({ name: "click", atSec: Math.min(dur * 0.36, 1.1), volume: 0.34, pitch: 1.08 });
  }

  if (sceneIndex === totalScenes - 1 && dur >= 2.8) {
    cues.push({
      name: scene.speakerName ? "rimshot" : "tada",
      atSec: Math.max(1.3, dur * 0.66),
      volume: 0.48,
      pitch: 1,
    });
  } else if (dur >= 3.0 && !scene.speakerName) {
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

  // ===== VIRAL & COMEDY SFX PACK =====

  if (name === "vine_boom") {
    const sub = ctx.createOscillator();
    const body = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const g = ctx.createGain();
    sub.type = "sine";
    sub.frequency.setValueAtTime(150 * p, t0);
    sub.frequency.exponentialRampToValueAtTime(34 * p, t0 + 0.55);
    body.type = "sawtooth";
    body.frequency.setValueAtTime(98 * p, t0);
    body.frequency.exponentialRampToValueAtTime(38 * p, t0 + 0.42);
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(420 * p, t0);
    lp.frequency.exponentialRampToValueAtTime(110, t0 + 0.52);
    g.gain.setValueAtTime(0.001, t0);
    g.gain.linearRampToValueAtTime(vol * 1.9, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.68);
    sub.connect(g);
    body.connect(lp);
    lp.connect(g);
    g.connect(dest);
    sub.start(t0);
    body.start(t0);
    sub.stop(t0 + 0.7);
    body.stop(t0 + 0.56);
    return;
  }

  if (name === "bruh") {
    const osc = ctx.createOscillator();
    const bp = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(132 * p, t0);
    osc.frequency.exponentialRampToValueAtTime(96 * p, t0 + 0.34);
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(480 * p, t0);
    bp.frequency.exponentialRampToValueAtTime(280 * p, t0 + 0.32);
    bp.Q.value = 3.2;
    g.gain.setValueAtTime(0.001, t0);
    g.gain.linearRampToValueAtTime(vol * 1.35, t0 + 0.03);
    g.gain.linearRampToValueAtTime(vol * 1.0, t0 + 0.22);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.42);
    osc.connect(bp);
    bp.connect(g);
    g.connect(dest);
    osc.start(t0);
    osc.stop(t0 + 0.44);
    return;
  }

  if (name === "bonk") {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(520 * p, t0);
    osc.frequency.exponentialRampToValueAtTime(220 * p, t0 + 0.065);
    osc.frequency.exponentialRampToValueAtTime(340 * p, t0 + 0.13);
    g.gain.setValueAtTime(0.001, t0);
    g.gain.linearRampToValueAtTime(vol * 1.45, t0 + 0.008);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.16);
    osc.connect(g);
    g.connect(dest);
    osc.start(t0);
    osc.stop(t0 + 0.18);
    return;
  }

  if (name === "record_scratch") {
    const osc = ctx.createOscillator();
    const bp = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(640 * p, t0);
    osc.frequency.exponentialRampToValueAtTime(160 * p, t0 + 0.09);
    osc.frequency.exponentialRampToValueAtTime(920 * p, t0 + 0.17);
    osc.frequency.exponentialRampToValueAtTime(140 * p, t0 + 0.28);
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(1350 * p, t0);
    bp.Q.value = 1.9;
    g.gain.setValueAtTime(0.001, t0);
    g.gain.linearRampToValueAtTime(vol * 1.0, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.3);
    osc.connect(bp);
    bp.connect(g);
    g.connect(dest);
    osc.start(t0);
    osc.stop(t0 + 0.32);

    const nSrc = ctx.createBufferSource();
    nSrc.buffer = getWhiteNoiseBuffer(ctx);
    const ng = ctx.createGain();
    const hp = ctx.createBiquadFilter();
    hp.type = "bandpass";
    hp.frequency.setValueAtTime(2400 * p, t0);
    hp.frequency.exponentialRampToValueAtTime(650 * p, t0 + 0.24);
    ng.gain.setValueAtTime(0.001, t0);
    ng.gain.linearRampToValueAtTime(vol * 0.45, t0 + 0.02);
    ng.gain.exponentialRampToValueAtTime(0.001, t0 + 0.25);
    nSrc.connect(hp);
    hp.connect(ng);
    ng.connect(dest);
    nSrc.start(t0);
    nSrc.stop(t0 + 0.27);
    return;
  }

  if (name === "dramatic_sting" || name === "sus_sting") {
    const freqs =
      name === "sus_sting" ? [233.08, 246.94, 466.16] : [130.81, 155.56, 185.0, 261.63];
    freqs.forEach((f, i) => {
      const osc = ctx.createOscillator();
      const lp = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(f * p, t0);
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(name === "sus_sting" ? 1100 * p : 1650 * p, t0);
      lp.frequency.exponentialRampToValueAtTime(260, t0 + 0.85);
      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(vol * (i === 0 ? 0.65 : 0.4), t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.92);
      osc.connect(lp);
      lp.connect(g);
      g.connect(dest);
      osc.start(t0);
      osc.stop(t0 + 0.95);
    });
    return;
  }

  if (name === "sad_trombone") {
    const notes = [
      { f: 293.66, d: 0.24, s: 0 },
      { f: 277.18, d: 0.24, s: 0.26 },
      { f: 261.63, d: 0.24, s: 0.52 },
      { f: 246.94, d: 0.58, s: 0.78 },
    ];
    notes.forEach((n, idx) => {
      const osc = ctx.createOscillator();
      const lp = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = "sawtooth";
      const nt = t0 + n.s;
      osc.frequency.setValueAtTime(n.f * p, nt);
      if (idx === notes.length - 1) {
        osc.frequency.linearRampToValueAtTime(n.f * 0.88 * p, nt + n.d);
      }
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(920 * p, nt);
      g.gain.setValueAtTime(0.001, nt);
      g.gain.linearRampToValueAtTime(vol * 0.65, nt + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, nt + n.d);
      osc.connect(lp);
      lp.connect(g);
      g.connect(dest);
      osc.start(nt);
      osc.stop(nt + n.d + 0.03);
    });
    return;
  }

  if (name === "rimshot") {
    // Ba-dum-tss!
    [
      { f: 180, end: 110, dt: 0, dur: 0.14 },
      { f: 135, end: 78, dt: 0.16, dur: 0.16 },
    ].forEach((tom) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(tom.f * p, t0 + tom.dt);
      osc.frequency.exponentialRampToValueAtTime(tom.end * p, t0 + tom.dt + tom.dur);
      g.gain.setValueAtTime(0.001, t0 + tom.dt);
      g.gain.linearRampToValueAtTime(vol * 1.2, t0 + tom.dt + 0.008);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + tom.dt + tom.dur);
      osc.connect(g);
      g.connect(dest);
      osc.start(t0 + tom.dt);
      osc.stop(t0 + tom.dt + tom.dur + 0.02);
    });
    const cSrc = ctx.createBufferSource();
    cSrc.buffer = getWhiteNoiseBuffer(ctx);
    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.setValueAtTime(4800, t0 + 0.34);
    const cg = ctx.createGain();
    cg.gain.setValueAtTime(0.001, t0 + 0.34);
    cg.gain.linearRampToValueAtTime(vol * 0.72, t0 + 0.355);
    cg.gain.exponentialRampToValueAtTime(0.001, t0 + 0.88);
    cSrc.connect(hp);
    hp.connect(cg);
    cg.connect(dest);
    cSrc.start(t0 + 0.34);
    cSrc.stop(t0 + 0.9);
    return;
  }

  if (name === "airhorn") {
    const detunes = [0, 7, -7, 14];
    [0, 0.14].forEach((dt, hit) => {
      const nt = t0 + dt;
      const d = hit === 0 ? 0.11 : 0.42;
      detunes.forEach((det) => {
        const osc = ctx.createOscillator();
        const bp = ctx.createBiquadFilter();
        const g = ctx.createGain();
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(440 * p, nt);
        osc.detune.value = det;
        bp.type = "bandpass";
        bp.frequency.setValueAtTime(1450 * p, nt);
        bp.Q.value = 1.1;
        g.gain.setValueAtTime(0.001, nt);
        g.gain.linearRampToValueAtTime(vol * 0.28, nt + 0.01);
        g.gain.exponentialRampToValueAtTime(0.001, nt + d);
        osc.connect(bp);
        bp.connect(g);
        g.connect(dest);
        osc.start(nt);
        osc.stop(nt + d + 0.02);
      });
    });
    return;
  }

  if (name === "slap") {
    const src = ctx.createBufferSource();
    src.buffer = getWhiteNoiseBuffer(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(2200 * p, t0);
    bp.Q.value = 1.1;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, t0);
    g.gain.linearRampToValueAtTime(vol * 1.45, t0 + 0.004);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.11);
    src.connect(bp);
    bp.connect(g);
    g.connect(dest);
    src.start(t0);
    src.stop(t0 + 0.12);

    const osc = ctx.createOscillator();
    const og = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(210 * p, t0);
    osc.frequency.exponentialRampToValueAtTime(75 * p, t0 + 0.07);
    og.gain.setValueAtTime(0.001, t0);
    og.gain.linearRampToValueAtTime(vol * 0.9, t0 + 0.004);
    og.gain.exponentialRampToValueAtTime(0.001, t0 + 0.08);
    osc.connect(og);
    og.connect(dest);
    osc.start(t0);
    osc.stop(t0 + 0.09);
    return;
  }

  if (name === "pan_hit") {
    [520, 814, 1290, 1740].forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = idx % 2 === 0 ? "triangle" : "sine";
      osc.frequency.setValueAtTime(f * p, t0);
      osc.frequency.exponentialRampToValueAtTime(f * 0.96 * p, t0 + 0.52);
      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(vol * (0.58 / (idx + 1)), t0 + 0.005);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.56);
      osc.connect(g);
      g.connect(dest);
      osc.start(t0);
      osc.stop(t0 + 0.58);
    });
    return;
  }

  if (name === "slip_whistle") {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(520 * p, t0);
    osc.frequency.exponentialRampToValueAtTime(1680 * p, t0 + 0.16);
    osc.frequency.exponentialRampToValueAtTime(340 * p, t0 + 0.42);
    g.gain.setValueAtTime(0.001, t0);
    g.gain.linearRampToValueAtTime(vol * 0.72, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.44);
    osc.connect(g);
    g.connect(dest);
    osc.start(t0);
    osc.stop(t0 + 0.46);
    return;
  }

  if (name === "gasp" || name === "crowd_gasp") {
    const src = ctx.createBufferSource();
    src.buffer = getWhiteNoiseBuffer(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(name === "crowd_gasp" ? 1050 * p : 1650 * p, t0);
    bp.frequency.exponentialRampToValueAtTime(2400 * p, t0 + 0.16);
    bp.Q.value = name === "crowd_gasp" ? 1.4 : 2.8;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, t0);
    g.gain.linearRampToValueAtTime(vol * 0.85, t0 + 0.1);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + (name === "crowd_gasp" ? 0.36 : 0.22));
    src.connect(bp);
    bp.connect(g);
    g.connect(dest);
    src.start(t0);
    src.stop(t0 + 0.38);
    return;
  }

  if (name === "anime_wow" || name === "level_up") {
    const notes =
      name === "anime_wow"
        ? [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98]
        : [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, idx) => {
      const nt = t0 + idx * (name === "anime_wow" ? 0.045 : 0.065);
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = name === "level_up" ? "square" : "triangle";
      osc.frequency.setValueAtTime(f * p, nt);
      g.gain.setValueAtTime(0.001, nt);
      g.gain.linearRampToValueAtTime(vol * (name === "level_up" ? 0.32 : 0.5), nt + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, nt + 0.28);
      osc.connect(g);
      g.connect(dest);
      osc.start(nt);
      osc.stop(nt + 0.3);
    });
    return;
  }

  if (name === "door_slam") {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(160 * p, t0);
    osc.frequency.exponentialRampToValueAtTime(36 * p, t0 + 0.26);
    g.gain.setValueAtTime(0.001, t0);
    g.gain.linearRampToValueAtTime(vol * 1.65, t0 + 0.008);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.32);
    osc.connect(g);
    g.connect(dest);
    osc.start(t0);
    osc.stop(t0 + 0.34);

    const nSrc = ctx.createBufferSource();
    nSrc.buffer = getWhiteNoiseBuffer(ctx);
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(680 * p, t0);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.001, t0);
    ng.gain.linearRampToValueAtTime(vol * 0.95, t0 + 0.006);
    ng.gain.exponentialRampToValueAtTime(0.001, t0 + 0.18);
    nSrc.connect(lp);
    lp.connect(ng);
    ng.connect(dest);
    nSrc.start(t0);
    nSrc.stop(t0 + 0.2);
    return;
  }

  if (name === "wa_notif") {
    [1318.51, 1760].forEach((f, idx) => {
      const nt = t0 + idx * 0.075;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(f * p, nt);
      g.gain.setValueAtTime(0.001, nt);
      g.gain.linearRampToValueAtTime(vol * 0.78, nt + 0.008);
      g.gain.exponentialRampToValueAtTime(0.001, nt + 0.22);
      osc.connect(g);
      g.connect(dest);
      osc.start(nt);
      osc.stop(nt + 0.24);
    });
    return;
  }

  if (name === "phone_vibrate") {
    [0, 0.28].forEach((dt) => {
      const osc = ctx.createOscillator();
      const lp = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(118 * p, t0 + dt);
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(340, t0 + dt);
      g.gain.setValueAtTime(0.001, t0 + dt);
      g.gain.linearRampToValueAtTime(vol * 0.75, t0 + dt + 0.02);
      g.gain.setValueAtTime(vol * 0.75, t0 + dt + 0.16);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + dt + 0.21);
      osc.connect(lp);
      lp.connect(g);
      g.connect(dest);
      osc.start(t0 + dt);
      osc.stop(t0 + dt + 0.23);
    });
    return;
  }

  if (name === "drumroll") {
    for (let i = 0; i < 12; i++) {
      const dt = i * 0.055;
      const nSrc = ctx.createBufferSource();
      nSrc.buffer = getWhiteNoiseBuffer(ctx);
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(1400 * p, t0 + dt);
      const g = ctx.createGain();
      const amp = 0.25 + (i / 12) * 0.6;
      g.gain.setValueAtTime(0.001, t0 + dt);
      g.gain.linearRampToValueAtTime(vol * amp, t0 + dt + 0.006);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + dt + 0.048);
      nSrc.connect(bp);
      bp.connect(g);
      g.connect(dest);
      nSrc.start(t0 + dt);
      nSrc.stop(t0 + dt + 0.052);
    }
    return;
  }

  if (name === "awkward_cough" || name === "batuk") {
    [0, 0.18].forEach((dt, i) => {
      const nSrc = ctx.createBufferSource();
      nSrc.buffer = getWhiteNoiseBuffer(ctx);
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime((i === 0 ? 780 : 620) * p, t0 + dt);
      bp.Q.value = 2.1;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t0 + dt);
      g.gain.linearRampToValueAtTime(vol * 0.72, t0 + dt + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + dt + 0.12);
      nSrc.connect(bp);
      bp.connect(g);
      g.connect(dest);
      nSrc.start(t0 + dt);
      nSrc.stop(t0 + dt + 0.14);
    });
    return;
  }

  if (name === "fail_horn" || name === "klakson") {
    const hits = name === "klakson" ? [0, 0.18] : [0];
    hits.forEach((dt) => {
      [name === "klakson" ? 392 : 146.83, name === "klakson" ? 493.88 : 155.56].forEach((f) => {
        const osc = ctx.createOscillator();
        const lp = ctx.createBiquadFilter();
        const g = ctx.createGain();
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(f * p, t0 + dt);
        lp.type = "lowpass";
        lp.frequency.setValueAtTime(name === "klakson" ? 1600 : 620, t0 + dt);
        const durH = name === "klakson" ? 0.13 : 0.48;
        g.gain.setValueAtTime(0.001, t0 + dt);
        g.gain.linearRampToValueAtTime(vol * 0.45, t0 + dt + 0.015);
        g.gain.exponentialRampToValueAtTime(0.001, t0 + dt + durH);
        osc.connect(lp);
        lp.connect(g);
        g.connect(dest);
        osc.start(t0 + dt);
        osc.stop(t0 + dt + durH + 0.02);
      });
    });
    return;
  }

  if (name === "beep_censor") {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(1000 * p, t0);
    g.gain.setValueAtTime(0.001, t0);
    g.gain.linearRampToValueAtTime(vol * 0.72, t0 + 0.008);
    g.gain.setValueAtTime(vol * 0.72, t0 + 0.34);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.36);
    osc.connect(g);
    g.connect(dest);
    osc.start(t0);
    osc.stop(t0 + 0.38);
    return;
  }

  if (name === "sip_slurp") {
    const nSrc = ctx.createBufferSource();
    nSrc.buffer = getWhiteNoiseBuffer(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(620 * p, t0);
    bp.frequency.exponentialRampToValueAtTime(2100 * p, t0 + 0.24);
    bp.Q.value = 3.6;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, t0);
    g.gain.linearRampToValueAtTime(vol * 0.8, t0 + 0.04);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.28);
    nSrc.connect(bp);
    bp.connect(g);
    g.connect(dest);
    nSrc.start(t0);
    nSrc.stop(t0 + 0.3);
    return;
  }

  if (name === "kentut") {
    const osc = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoG = ctx.createGain();
    const lp = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(108 * p, t0);
    osc.frequency.exponentialRampToValueAtTime(64 * p, t0 + 0.38);
    lfo.frequency.setValueAtTime(28, t0);
    lfoG.gain.setValueAtTime(22, t0);
    lfo.connect(lfoG);
    lfoG.connect(osc.frequency);
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(360, t0);
    g.gain.setValueAtTime(0.001, t0);
    g.gain.linearRampToValueAtTime(vol * 1.15, t0 + 0.025);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.42);
    osc.connect(lp);
    lp.connect(g);
    g.connect(dest);
    osc.start(t0);
    lfo.start(t0);
    osc.stop(t0 + 0.44);
    lfo.stop(t0 + 0.44);
    return;
  }

  if (name === "jangkrik") {
    [0, 0.38, 0.76].forEach((chirpDt) => {
      for (let i = 0; i < 4; i++) {
        const nt = t0 + chirpDt + i * 0.045;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(4200 * p, nt);
        g.gain.setValueAtTime(0.001, nt);
        g.gain.linearRampToValueAtTime(vol * 0.34, nt + 0.008);
        g.gain.exponentialRampToValueAtTime(0.001, nt + 0.036);
        osc.connect(g);
        g.connect(dest);
        osc.start(nt);
        osc.stop(nt + 0.04);
      }
    });
    return;
  }

  if (name === "tawa") {
    [0, 0.14, 0.28, 0.42].forEach((dt, idx) => {
      const nt = t0 + dt;
      const osc = ctx.createOscillator();
      const bp = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime((360 - idx * 24) * p, nt);
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(1150 * p, nt);
      bp.Q.value = 2.0;
      g.gain.setValueAtTime(0.001, nt);
      g.gain.linearRampToValueAtTime(vol * 0.72, nt + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, nt + 0.11);
      osc.connect(bp);
      bp.connect(g);
      g.connect(dest);
      osc.start(nt);
      osc.stop(nt + 0.12);
    });
    return;
  }

  if (name === "rem") {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(2480 * p, t0);
    osc.frequency.exponentialRampToValueAtTime(1820 * p, t0 + 0.34);
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(2250 * p, t0);
    bp.Q.value = 5.5;
    g.gain.setValueAtTime(0.001, t0);
    g.gain.linearRampToValueAtTime(vol * 0.42, t0 + 0.03);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.38);
    osc.connect(bp);
    bp.connect(g);
    g.connect(dest);
    osc.start(t0);
    osc.stop(t0 + 0.4);
    return;
  }

  if (name === "bel_sepeda") {
    // Classic double brass bicycle bell "kring-kring!" with inharmonic metallic overtones + striker clicks
    const rings = [0, 0.22];
    const partials = [
      { f: 1760, a: 0.55, d: 0.38 },
      { f: 3520, a: 0.34, d: 0.3 },
      { f: 4680, a: 0.22, d: 0.22 },
      { f: 6120, a: 0.14, d: 0.16 },
    ];
    rings.forEach((rDt) => {
      const strikeT = t0 + rDt;
      // Mechanical thumb lever click
      const cOsc = ctx.createOscillator();
      const cG = ctx.createGain();
      cOsc.type = "triangle";
      cOsc.frequency.setValueAtTime(2400 * p, strikeT);
      cOsc.frequency.exponentialRampToValueAtTime(680 * p, strikeT + 0.018);
      cG.gain.setValueAtTime(0.001, strikeT);
      cG.gain.linearRampToValueAtTime(vol * 0.55, strikeT + 0.003);
      cG.gain.exponentialRampToValueAtTime(0.001, strikeT + 0.022);
      cOsc.connect(cG);
      cG.connect(dest);
      cOsc.start(strikeT);
      cOsc.stop(strikeT + 0.025);

      // Shimmering double-tap bell dome harmonics
      [0, 0.055].forEach((tapDt, tapIdx) => {
        const nt = strikeT + tapDt;
        partials.forEach((pt) => {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = "sine";
          osc.frequency.setValueAtTime(pt.f * p * (tapIdx === 1 ? 1.008 : 1), nt);
          g.gain.setValueAtTime(0.001, nt);
          g.gain.linearRampToValueAtTime(vol * pt.a * (tapIdx === 0 ? 0.9 : 1.0), nt + 0.004);
          g.gain.exponentialRampToValueAtTime(0.001, nt + pt.d);
          osc.connect(g);
          g.connect(dest);
          osc.start(nt);
          osc.stop(nt + pt.d + 0.02);
        });
      });
    });
    return;
  }

  if (name === "rantai") {
    // Rhythmic metallic bicycle chain clack-rattle / rusty freewheel ticking
    const hits = 10;
    for (let i = 0; i < hits; i++) {
      const nt = t0 + i * 0.068 + (i % 2 === 1 ? 0.01 : 0);
      const decay = 0.032 + (i % 3 === 0 ? 0.018 : 0);
      // Crisp metallic link ping
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "square";
      osc.frequency.setValueAtTime((1650 + (i % 3) * 320) * p, nt);
      osc.frequency.exponentialRampToValueAtTime(720 * p, nt + decay);
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(2800 * p, nt);
      bp.Q.value = 3.2;
      g.gain.setValueAtTime(0.001, nt);
      g.gain.linearRampToValueAtTime(vol * (i % 2 === 0 ? 0.62 : 0.42), nt + 0.003);
      g.gain.exponentialRampToValueAtTime(0.001, nt + decay);
      osc.connect(bp);
      bp.connect(g);
      g.connect(dest);
      osc.start(nt);
      osc.stop(nt + decay + 0.012);

      // Subtle grease/rust scrape noise
      const nSrc = ctx.createBufferSource();
      nSrc.buffer = getWhiteNoiseBuffer(ctx);
      const nBp = ctx.createBiquadFilter();
      nBp.type = "highpass";
      nBp.frequency.setValueAtTime(3400 * p, nt);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.001, nt);
      ng.gain.linearRampToValueAtTime(vol * 0.24, nt + 0.004);
      ng.gain.exponentialRampToValueAtTime(0.001, nt + 0.042);
      nSrc.connect(nBp);
      nBp.connect(ng);
      ng.connect(dest);
      nSrc.start(nt);
      nSrc.stop(nt + 0.048);
    }
    return;
  }

  if (name === "bel_sekolah") {
    // Classic Indonesian rapid-hammer electric school bell trill
    for (let i = 0; i < 16; i++) {
      const nt = t0 + i * 0.048;
      [1180, 2390, 3560].forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(f * p, nt);
        g.gain.setValueAtTime(0.001, nt);
        g.gain.linearRampToValueAtTime(vol * (idx === 0 ? 0.55 : idx === 1 ? 0.3 : 0.16), nt + 0.003);
        g.gain.exponentialRampToValueAtTime(0.001, nt + 0.09);
        osc.connect(g);
        g.connect(dest);
        osc.start(nt);
        osc.stop(nt + 0.1);
      });
    }
    return;
  }

  if (name === "mesin_motor" || name === "motor") {
    // Punchy scooter/matic engine rev "brum-brum!"
    const osc = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoG = ctx.createGain();
    const lp = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(76 * p, t0);
    osc.frequency.linearRampToValueAtTime(142 * p, t0 + 0.24);
    osc.frequency.linearRampToValueAtTime(98 * p, t0 + 0.44);
    osc.frequency.linearRampToValueAtTime(175 * p, t0 + 0.68);
    osc.frequency.exponentialRampToValueAtTime(84 * p, t0 + 0.98);
    lfo.frequency.setValueAtTime(22, t0);
    lfoG.gain.setValueAtTime(14, t0);
    lfo.connect(lfoG);
    lfoG.connect(osc.frequency);
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(420 * p, t0);
    lp.frequency.linearRampToValueAtTime(920 * p, t0 + 0.68);
    lp.frequency.exponentialRampToValueAtTime(300 * p, t0 + 0.98);
    g.gain.setValueAtTime(0.001, t0);
    g.gain.linearRampToValueAtTime(vol * 0.85, t0 + 0.06);
    g.gain.linearRampToValueAtTime(vol * 0.72, t0 + 0.75);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + 1.02);
    osc.connect(lp);
    lp.connect(g);
    g.connect(dest);
    osc.start(t0);
    lfo.start(t0);
    osc.stop(t0 + 1.05);
    lfo.stop(t0 + 1.05);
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

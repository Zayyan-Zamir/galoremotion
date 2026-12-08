import { SceneItem, SfxCue, SfxName } from "../types/motion";

const VALID_SFX_NAMES = new Set<SfxName>([
  "whoosh",
  "pop",
  "pageflip",
  "sparkle",
  "tick",
  "click",
  "tada",
  "ding",
  "thud",
  "kucing",
]);

export function normalizeSfxName(raw: string): SfxName {
  const lower = String(raw || "").trim().toLowerCase();
  if (VALID_SFX_NAMES.has(lower as SfxName)) return lower as SfxName;
  if (lower.includes("meow") || lower.includes("cat")) return "kucing";
  if (lower.includes("flip") || lower.includes("paper")) return "pageflip";
  if (lower.includes("chime") || lower.includes("magic")) return "sparkle";
  if (lower.includes("bell")) return "ding";
  if (lower.includes("boom") || lower.includes("drop")) return "thud";
  if (lower.includes("tap")) return "click";
  return "pop";
}

export function extractSfxCuesFromCode(code?: string): SfxCue[] {
  if (!code || typeof code !== "string") return [];
  const cues: SfxCue[] = [];
  const regex = /s\.sfx\(\s*["']([^"']+)["']\s*(?:,\s*([\d.]+))?\s*(?:,\s*([\d.]+))?\s*(?:,\s*([\d.]+))?\s*\)/g;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(code)) !== null) {
    const name = normalizeSfxName(m[1]);
    const atSec = m[2] !== undefined ? Math.max(0, Number(m[2]) || 0) : 0.1;
    const volume = m[3] !== undefined ? Math.max(0.05, Math.min(1, Number(m[3]) || 0.55)) : 0.55;
    const pitch = m[4] !== undefined ? Math.max(0.5, Math.min(2, Number(m[4]) || 1)) : 1;
    // Deduplicate near-identical static calls inside dynamic loops
    if (!cues.some((c) => c.name === name && Math.abs(c.atSec - atSec) < 0.08)) {
      cues.push({ name, atSec, volume, pitch });
    }
  }
  return cues.sort((a, b) => a.atSec - b.atSec).slice(0, 12);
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

  // Gentle paper flip or whoosh on scene transition
  cues.push({
    name: sceneIndex > 0 ? "pageflip" : "whoosh",
    atSec: 0.04,
    volume: 0.42,
    pitch: 1,
  });

  if (/\b(kucing|meong|cat)\b/i.test(textBlob)) {
    cues.push({ name: "kucing", atSec: Math.min(dur * 0.35, 1.1), volume: 0.48, pitch: 1 });
  } else {
    cues.push({ name: "pop", atSec: 0.32, volume: 0.5, pitch: 1.05 });
  }

  if (preset === "checklist" || preset === "flowchart") {
    const count = Math.min(3, Math.max(2, scene.bullets?.length || 3));
    for (let i = 0; i < count; i++) {
      cues.push({
        name: "tick",
        atSec: Math.min(dur - 0.5, 0.75 + i * 0.58),
        volume: 0.42,
        pitch: 1 + i * 0.08,
      });
    }
  } else if (preset === "stat_counter") {
    cues.push({ name: "ding", atSec: Math.min(dur * 0.42, 1.4), volume: 0.45, pitch: 1.06 });
  } else if (preset === "split_compare") {
    cues.push({ name: "whoosh", atSec: Math.min(dur * 0.36, 1.15), volume: 0.36, pitch: 1.15 });
  }

  if (sceneIndex === totalScenes - 1 && dur >= 3) {
    cues.push({ name: "tada", atSec: Math.max(1.4, dur * 0.62), volume: 0.45, pitch: 1 });
  } else if (dur >= 3.2) {
    cues.push({ name: "sparkle", atSec: Math.max(1.5, dur * 0.68), volume: 0.38, pitch: 1 });
  }

  return cues.sort((a, b) => a.atSec - b.atSec);
}

let cachedNoiseBuffer: AudioBuffer | null = null;
let cachedNoiseSampleRate = 0;

function getWhiteNoiseBuffer(ctx: BaseAudioContext): AudioBuffer {
  if (cachedNoiseBuffer && cachedNoiseSampleRate === ctx.sampleRate) {
    return cachedNoiseBuffer;
  }
  const length = Math.floor(ctx.sampleRate * 0.6);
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
  const p = Math.max(0.5, Math.min(2, pitch));

  if (name === "pop") {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(320 * p, t0);
    osc.frequency.exponentialRampToValueAtTime(680 * p, t0 + 0.045);
    osc.frequency.exponentialRampToValueAtTime(240 * p, t0 + 0.11);
    g.gain.setValueAtTime(0.001, t0);
    g.gain.linearRampToValueAtTime(vol * 1.15, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.12);
    osc.connect(g);
    g.connect(dest);
    osc.start(t0);
    osc.stop(t0 + 0.13);
    return;
  }

  if (name === "tick" || name === "click") {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = name === "tick" ? "triangle" : "sine";
    const startF = (name === "tick" ? 1350 : 950) * p;
    osc.frequency.setValueAtTime(startF, t0);
    osc.frequency.exponentialRampToValueAtTime(startF * 0.42, t0 + 0.045);
    g.gain.setValueAtTime(0.001, t0);
    g.gain.linearRampToValueAtTime(vol * 0.9, t0 + 0.004);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.055);
    osc.connect(g);
    g.connect(dest);
    osc.start(t0);
    osc.stop(t0 + 0.06);
    return;
  }

  if (name === "thud") {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(145 * p, t0);
    osc.frequency.exponentialRampToValueAtTime(48 * p, t0 + 0.16);
    g.gain.setValueAtTime(0.001, t0);
    g.gain.linearRampToValueAtTime(vol * 1.25, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.18);
    osc.connect(g);
    g.connect(dest);
    osc.start(t0);
    osc.stop(t0 + 0.19);
    return;
  }

  if (name === "whoosh" || name === "pageflip") {
    const src = ctx.createBufferSource();
    src.buffer = getWhiteNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    const dur = name === "pageflip" ? 0.16 : 0.24;
    if (name === "pageflip") {
      filter.frequency.setValueAtTime(1900 * p, t0);
      filter.frequency.exponentialRampToValueAtTime(950 * p, t0 + dur);
      filter.Q.value = 1.6;
    } else {
      filter.frequency.setValueAtTime(340 * p, t0);
      filter.frequency.exponentialRampToValueAtTime(1650 * p, t0 + dur * 0.55);
      filter.frequency.exponentialRampToValueAtTime(420 * p, t0 + dur);
      filter.Q.value = 1.2;
    }
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, t0);
    g.gain.linearRampToValueAtTime(vol * (name === "pageflip" ? 0.85 : 0.72), t0 + dur * 0.25);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(dest);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
    return;
  }

  if (name === "ding") {
    [880 * p, 1318.5 * p].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, t0);
      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(vol * (idx === 0 ? 0.85 : 0.38), t0 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.36);
      osc.connect(g);
      g.connect(dest);
      osc.start(t0);
      osc.stop(t0 + 0.38);
    });
    return;
  }

  if (name === "sparkle") {
    const notes = [1046.5, 1318.5, 1567.98, 2093];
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

  if (name === "tada") {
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
  }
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

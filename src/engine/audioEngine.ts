import { ArrayBufferTarget, Muxer } from "mp4-muxer";
import { getExportDimensions, resolveCharacterSpec } from "../data/presets";
import { ExportResolution, MotionProject, SceneItem, SceneWordTiming, VisualStyle } from "../types/motion";
import { renderMotionFrame } from "./canvasRenderer";
import { computeSceneWordTimings } from "./illustration2d";
import { resolveSceneSfxCues, scheduleSfxInAudioContext } from "./sfxEngine";

function getAudioDurationViaElement(dataUrl: string): Promise<number> {
  return new Promise((resolve) => {
    const audio = new Audio();
    let settled = false;
    const finish = (val: number) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      audio.onloadedmetadata = null;
      audio.onerror = null;
      resolve(val);
    };
    const timer = window.setTimeout(() => finish(4.0), 6000);
    audio.preload = "metadata";
    audio.onloadedmetadata = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0.2) {
        finish(Number(audio.duration.toFixed(3)));
      } else {
        finish(4.0);
      }
    };
    audio.onerror = () => finish(4.0);
    audio.src = dataUrl;
  });
}

async function decodeDataUrlBuffer(dataUrl: string): Promise<AudioBuffer | null> {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    const res = await fetch(dataUrl);
    const arr = await res.arrayBuffer();
    const ctx = new AudioCtx();
    try {
      return await ctx.decodeAudioData(arr);
    } finally {
      ctx.close().catch(() => {});
    }
  } catch {
    return null;
  }
}

export async function getAudioDurationSec(dataUrl: string): Promise<number> {
  const buf = await decodeDataUrlBuffer(dataUrl);
  if (buf && Number.isFinite(buf.duration) && buf.duration > 0.2) {
    return Number(buf.duration.toFixed(3));
  }
  return getAudioDurationViaElement(dataUrl);
}

const FAST_ID_FUNCTION_WORDS = new Set([
  "di", "ke", "ya", "si", "yang", "yg", "dan", "ini", "itu", "tapi", "tp",
  "kalau", "kalo", "kl", "jadi", "gue", "gw", "aku", "lu", "lo", "gak", "ga",
  "ada", "nya", "lah", "deh", "kan", "sih", "dong", "tuh", "nih", "kok", "pun",
  "aja", "juga", "jg", "dari", "dr", "se", "ku", "mu", "dah", "udah",
]);

const EXPRESSIVE_INTERJECTIONS = new Set([
  "loh", "eh", "astaga", "waduh", "duh", "yah", "wah", "hehe", "haha", "nah", "oh", "hah", "aduh", "et", "ee", "eee", "mmm",
]);

function countIndonesianSyllables(rawWord: string): number {
  const w = rawWord.toLowerCase().replace(/[^a-z0-9\u0600-\u06ff]/gi, "");
  if (!w) return 1;
  // Numbers take noticeably more time to speak in Indonesian than 1 digit char
  if (/^\d+$/.test(w)) {
    if (w.length === 1) return 1.6;
    if (w.length === 2) return 2.8;
    if (w.length === 3) return 4.0;
    return Math.min(8, w.length * 1.45);
  }
  const vowelGroups = w.match(/[aiueo]+/gi);
  const syl = vowelGroups ? vowelGroups.length : Math.max(1, Math.round(w.length / 2.5));
  // Long words with consonant clusters ("struktur", "eksplorasi") run slightly longer
  const clusterBonus = /[bcdfghjklmnpqrstvwxyz]{3,}/i.test(w) ? 0.3 : 0;
  let score = Math.max(0.85, syl + clusterBonus);
  // Rapid casual Indonesian function words are spoken ~28% faster than content words
  if (FAST_ID_FUNCTION_WORDS.has(w)) {
    score = Math.max(0.55, score * 0.72);
  } else if (EXPRESSIVE_INTERJECTIONS.has(w)) {
    // Expressive spoken openers ("Loh,", "Astaga,", "Hehe,") are often stretched in dialogue
    score = Math.max(score, 1.85);
  }
  return score;
}

/**
 * Estimates relative spoken duration of an Indonesian line for accurate multi-scene
 * audio splitting (accounts for syllables, numbers, acronyms like COD/HP, fast words, and punctuation pauses).
 */
export function estimateIndonesianSpeechWeight(text: string): number {
  const clean = (text || "")
    .replace(/\((?:mendesah|tertawa|berbisik|sedih|batuk|marah|ngos-ngosan|jeda)\)/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!clean) return 3;
  const tokens = clean.split(/\s+/).filter(Boolean);
  let total = 0;
  for (const tok of tokens) {
    const rawAlpha = tok.replace(/[^A-Za-z]/g, "");
    // All-caps acronyms ("COD", "HP", "KTP", "ATM") are spelled letter-by-letter!
    const isAcronym = rawAlpha.length >= 2 && rawAlpha.length <= 5 && rawAlpha === rawAlpha.toUpperCase();
    let w = isAcronym ? rawAlpha.length * 1.15 : countIndonesianSyllables(tok);
    if (/[,;:]/.test(tok)) w += 0.9;
    else if (/[.!?]/.test(tok)) w += 1.45;
    total += w;
  }
  return Math.max(2.5, total);
}

/**
 * Studio-grade binary-VAD + Indonesian syllable-weighted subtitle aligner.
 * Uses adaptive p15/p95 noise/peak estimation, hangover smoothing, binary speech
 * probability (so loud punchline words never steal time from soft words), and
 * punctuation-to-pause snapping onto real breath valleys inside the waveform.
 */
export function alignWordTimingsToAudioBuffer(
  scene: SceneItem,
  buf: AudioBuffer
): { durationSec: number; wordTimings: SceneWordTiming[] } {
  const exactDur = Number(Math.max(0.5, buf.duration).toFixed(3));
  const updatedScene: SceneItem = { ...scene, durationSec: exactDur };
  const baseTimings = computeSceneWordTimings(updatedScene, true);
  if (baseTimings.length === 0) {
    return { durationSec: exactDur, wordTimings: [] };
  }

  // Build 10ms RMS energy envelope across all channels
  const sr = buf.sampleRate;
  const hopSec = 0.01;
  const hop = Math.max(1, Math.floor(sr * hopSec));
  const frameCount = Math.max(1, Math.ceil(buf.length / hop));
  const channels: Float32Array[] = [];
  for (let c = 0; c < buf.numberOfChannels; c++) channels.push(buf.getChannelData(c));

  const rms = new Float32Array(frameCount);
  for (let f = 0; f < frameCount; f++) {
    const start = f * hop;
    const end = Math.min(buf.length, start + hop);
    let sumSq = 0;
    const count = Math.max(1, end - start);
    for (let i = start; i < end; i++) {
      let sample = 0;
      for (let c = 0; c < channels.length; c++) sample += channels[c][i];
      sample /= channels.length;
      sumSq += sample * sample;
    }
    rms[f] = Math.sqrt(sumSq / count);
  }

  // Adaptive threshold using p15 noise floor and p95 speech level (immune to pop/SFX spikes)
  const sorted = Array.from(rms).sort((a, b) => a - b);
  const p15 = sorted[Math.floor(sorted.length * 0.15)] ?? 0;
  const p95 = sorted[Math.floor(sorted.length * 0.95)] ?? 0;
  if (p95 < 0.004) {
    return { durationSec: exactDur, wordTimings: baseTimings };
  }
  const thresh = Math.max(p15 * 2.1, p15 + (p95 - p15) * 0.105);
  const tailThresh = Math.max(p15 * 2.6, p15 + (p95 - p15) * 0.155);

  // Raw binary speech mask (1 = speech, 0 = silence)
  const active = new Uint8Array(frameCount);
  for (let f = 0; f < frameCount; f++) {
    active[f] = rms[f] >= thresh ? 1 : 0;
  }

  // Hangover smoothing: bridge consonant gaps <= 60ms (6 frames) inside words
  let gapStart = -1;
  for (let f = 0; f < frameCount; f++) {
    if (active[f] === 0) {
      if (gapStart < 0) gapStart = f;
    } else if (gapStart >= 0) {
      if (gapStart > 0 && f - gapStart <= 6) {
        for (let k = gapStart; k < f; k++) active[k] = 1;
      }
      gapStart = -1;
    }
  }

  // Drop isolated noise blips <= 40ms (4 frames)
  let runStart = -1;
  for (let f = 0; f < frameCount; f++) {
    if (active[f] === 1) {
      if (runStart < 0) runStart = f;
    } else if (runStart >= 0) {
      if (f - runStart <= 4) {
        for (let k = runStart; k < f; k++) active[k] = 0;
      }
      runStart = -1;
    }
  }

  let firstSpeech = 0;
  while (firstSpeech < frameCount - 1 && active[firstSpeech] === 0) firstSpeech++;
  // Back up 20ms to catch unvoiced leading consonants (s/k/t/p/h) so word 1 never starts late
  firstSpeech = Math.max(0, firstSpeech - 2);

  let lastSpeech = frameCount - 1;
  while (lastSpeech > firstSpeech && rms[lastSpeech] < tailThresh) lastSpeech--;
  while (lastSpeech > firstSpeech && active[lastSpeech] === 0) lastSpeech--;

  // Cumulative binary speech time (pure speech seconds; pauses count as 0!)
  const cumSpeech = new Float64Array(frameCount + 1);
  for (let f = 0; f < frameCount; f++) {
    cumSpeech[f + 1] = cumSpeech[f] + (f >= firstSpeech && f <= lastSpeech ? Math.max(active[f], f === firstSpeech ? 1 : 0) : 0);
  }
  const totalSpeechFrames = cumSpeech[frameCount];
  if (totalSpeechFrames < 10) {
    return { durationSec: exactDur, wordTimings: baseTimings };
  }

  // Collect real internal silence valleys (>= 140ms) for punctuation-to-pause snapping
  const pauseValleys: { startFrame: number; endFrame: number; speechPos: number; len: number }[] = [];
  let pStart = -1;
  for (let f = firstSpeech; f <= lastSpeech; f++) {
    if (active[f] === 0) {
      if (pStart < 0) pStart = f;
    } else if (pStart >= 0) {
      const len = f - pStart;
      if (len >= 14) {
        pauseValleys.push({ startFrame: pStart, endFrame: f, speechPos: cumSpeech[pStart], len });
      }
      pStart = -1;
    }
  }

  // Syllable weights (NO double-counted punctuation!)
  const wordWeights = baseTimings.map((wt) => countIndonesianSyllables(wt.text));
  const totalWeight = wordWeights.reduce((a, b) => a + b, 0) || 1;

  // Compute ideal word boundary speech-positions, then gently snap clause punctuation to real pause valleys
  const numWords = baseTimings.length;
  const wordEndSpeechPos = new Float64Array(numWords);
  let accW = 0;
  for (let i = 0; i < numWords; i++) {
    accW += wordWeights[i];
    wordEndSpeechPos[i] = (accW / totalWeight) * totalSpeechFrames;
  }

  // Anchor punctuation word ends to nearby real pauses (monotonically, within ±650ms of speech time)
  const usedValleys = new Set<number>();
  let lastAnchorSpeech = 0;
  const anchors: { wordIdx: number; speechPos: number }[] = [];
  for (let i = 0; i < numWords - 1; i++) {
    if (!/[,;:—–.!?]/.test(baseTimings[i].text)) continue;
    const est = wordEndSpeechPos[i];
    let bestVIdx = -1;
    let bestDist = 65; // ±65 frames (~650ms) of speech time
    for (let v = 0; v < pauseValleys.length; v++) {
      if (usedValleys.has(v)) continue;
      const pv = pauseValleys[v];
      if (pv.speechPos <= lastAnchorSpeech + 10) continue;
      const d = Math.abs(pv.speechPos - est);
      // Prefer longer pauses for sentence endings & mid-scene clause breaks so middle words snap accurately!
      const lenBonus = Math.min(20, pv.len * 0.45);
      const score = /[.!?]/.test(baseTimings[i].text) ? d - lenBonus : d - lenBonus * 0.55;
      if (d <= 65 && score < bestDist) {
        bestDist = score;
        bestVIdx = v;
      }
    }
    if (bestVIdx >= 0) {
      usedValleys.add(bestVIdx);
      const pv = pauseValleys[bestVIdx];
      anchors.push({ wordIdx: i, speechPos: pv.speechPos });
      lastAnchorSpeech = pv.speechPos;
    }
  }

  // Helper: map a speech-frame position back to real wall-clock seconds
  const speechFrameToSec = (targetSpeech: number, preferEnd: boolean): number => {
    if (targetSpeech <= 0) return firstSpeech * hopSec;
    if (targetSpeech >= totalSpeechFrames) return Math.min(exactDur, (lastSpeech + 1) * hopSec);
    let lo = firstSpeech;
    let hi = lastSpeech + 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (cumSpeech[mid] < targetSpeech) lo = mid + 1;
      else hi = mid;
    }
    if (preferEnd) {
      // Return the end of the last spoken frame before any pause
      const idx = Math.max(firstSpeech, Math.min(lastSpeech, lo - 1));
      return Math.min(exactDur, (idx + 1) * hopSec);
    }
    // Skip forward past silence so the next word lights up right as speech resumes
    let startIdx = Math.max(firstSpeech, Math.min(lastSpeech, lo));
    while (startIdx < lastSpeech && active[startIdx] === 0) startIdx++;
    return Math.min(exactDur, startIdx * hopSec);
  };

  // Build piecewise-linear warped speech boundaries across anchored clause pauses
  const segAnchors: { wordIdx: number; speechPos: number }[] = [
    { wordIdx: -1, speechPos: 0 },
    ...anchors,
    { wordIdx: numWords - 1, speechPos: totalSpeechFrames },
  ];

  const finalWordStart = new Float64Array(numWords);
  const finalWordEnd = new Float64Array(numWords);

  for (let s = 0; s < segAnchors.length - 1; s++) {
    const aStart = segAnchors[s];
    const aEnd = segAnchors[s + 1];
    const iFrom = aStart.wordIdx + 1;
    const iTo = aEnd.wordIdx;
    let segWeightSum = 0;
    for (let i = iFrom; i <= iTo; i++) segWeightSum += wordWeights[i];
    const segSpan = Math.max(1, aEnd.speechPos - aStart.speechPos);
    let curSpeech = aStart.speechPos;
    for (let i = iFrom; i <= iTo; i++) {
      const nextSpeech = i === iTo ? aEnd.speechPos : curSpeech + (wordWeights[i] / (segWeightSum || 1)) * segSpan;
      finalWordStart[i] = speechFrameToSec(curSpeech, false);
      finalWordEnd[i] = speechFrameToSec(nextSpeech, true);
      curSpeech = nextSpeech;
    }
  }

  let prevEnd = 0;
  const aligned: SceneWordTiming[] = baseTimings.map((wt, idx) => {
    const rawAt = Math.max(prevEnd, finalWordStart[idx]);
    const safeAt = Number(Math.max(0, Math.min(exactDur - 0.02, rawAt)).toFixed(3));
    const safeEnd = Number(Math.max(safeAt + 0.025, Math.min(exactDur, finalWordEnd[idx])).toFixed(3));
    prevEnd = safeEnd;
    return {
      text: wt.text,
      at: safeAt,
      end: safeEnd,
      key: wt.key,
    };
  });

  return { durationSec: exactDur, wordTimings: aligned };
}

export async function analyzeAudioAndComputeWordTimings(
  scene: SceneItem
): Promise<{ durationSec: number; wordTimings: SceneWordTiming[]; measured: boolean }> {
  const fallbackDur = Math.max(0.5, Number(scene.durationSec) || 4);
  if (!scene.audioDataUrl) {
    return {
      durationSec: fallbackDur,
      wordTimings: computeSceneWordTimings({ ...scene, durationSec: fallbackDur }, true),
      measured: false,
    };
  }

  const buf = await decodeDataUrlBuffer(scene.audioDataUrl);
  if (!buf || !Number.isFinite(buf.duration) || buf.duration <= 0.2) {
    const elemDur = await getAudioDurationViaElement(scene.audioDataUrl);
    const safeDur = elemDur > 0.2 ? elemDur : fallbackDur;
    return {
      durationSec: safeDur,
      wordTimings: computeSceneWordTimings({ ...scene, durationSec: safeDur }, true),
      measured: elemDur > 0.2,
    };
  }

  const aligned = alignWordTimingsToAudioBuffer(scene, buf);
  return { ...aligned, measured: true };
}

export function base64ToBlob(base64: string, mimeType = "audio/wav"): Blob {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType });
}

export function findSilenceCutSec(
  buffer: AudioBuffer,
  approxSec: number,
  minSec: number,
  maxSec: number
): number {
  const safeMin = Math.max(0.2, minSec);
  const safeMax = Math.min(buffer.duration - 0.1, maxSec);
  if (safeMax <= safeMin) return approxSec;

  const searchRadius = 1.25;
  const searchStart = Math.max(safeMin, approxSec - searchRadius);
  const searchEnd = Math.min(safeMax, approxSec + searchRadius);
  const sampleRate = buffer.sampleRate;
  const channel = buffer.getChannelData(0);
  const stepSec = 0.02;
  const winSamples = Math.max(1, Math.floor(sampleRate * 0.04));
  const stepSamples = Math.max(1, Math.floor(sampleRate * stepSec));

  const startIdx = Math.floor(searchStart * sampleRate);
  const endIdx = Math.min(channel.length, Math.floor(searchEnd * sampleRate));
  const frames: number[] = [];
  for (let idx = startIdx; idx + winSamples <= endIdx; idx += stepSamples) {
    let sumSq = 0;
    for (let j = 0; j < winSamples; j++) {
      const s = channel[idx + j] ?? 0;
      sumSq += s * s;
    }
    frames.push(Math.sqrt(sumSq / winSamples));
  }
  if (frames.length === 0) return Math.min(safeMax, Math.max(safeMin, approxSec));

  const sorted = [...frames].sort((a, b) => a - b);
  const p15 = sorted[Math.floor(sorted.length * 0.15)] ?? 0;
  const p90 = sorted[Math.floor(sorted.length * 0.9)] ?? 0.05;
  const quietThresh = p15 + (p90 - p15) * 0.18;

  // Score real inter-sentence silence valleys by width (duration), depth (quietness), and proximity to approxSec
  let bestSec = Math.min(safeMax, Math.max(safeMin, approxSec));
  let bestScore = -Infinity;
  let runStart = -1;
  for (let f = 0; f <= frames.length; f++) {
    const isQuiet = f < frames.length && frames[f] <= quietThresh;
    if (isQuiet) {
      if (runStart < 0) runStart = f;
    } else if (runStart >= 0) {
      const runLen = f - runStart;
      // Pick the midpoint of the silence valley (prevents cutting off trailing consonants or leading next-scene words!)
      const midFrame = runStart + Math.floor(runLen * 0.5);
      const sec = searchStart + midFrame * stepSec;
      const distPenalty = (Math.abs(sec - approxSec) / searchRadius) * 0.55;
      const widthBonus = Math.min(1.4, runLen * stepSec * 2.2);
      const score = widthBonus - distPenalty;
      if (score > bestScore) {
        bestScore = score;
        bestSec = sec;
      }
      runStart = -1;
    }
  }

  return Math.min(safeMax, Math.max(safeMin, bestSec));
}

/**
 * Globally optimal multi-scene audio cutter using stereo-averaged RMS energy,
 * active speech bounds detection (ignores leading/trailing dead silence),
 * and Dynamic Programming over real inter-sentence pause valleys so every
 * uploaded voiceover splits cleanly at true scene boundaries without drifting.
 */
export function splitAudioBufferBySceneWeights(
  buffer: AudioBuffer,
  weights: number[]
): { start: number; end: number }[] {
  const count = weights.length;
  const totalDur = Math.max(0.2, buffer.duration);
  if (count <= 0) return [];
  if (count === 1) return [{ start: 0, end: totalDur }];

  const safeWeights = weights.map((w) => (Number.isFinite(w) && w > 0 ? w : 1));
  const totalWeight = safeWeights.reduce((a, b) => a + b, 0) || count;

  const sampleRate = buffer.sampleRate;
  const numCh = Math.max(1, buffer.numberOfChannels);
  const channels: Float32Array[] = [];
  for (let c = 0; c < numCh; c++) channels.push(buffer.getChannelData(c));
  const totalSamples = channels[0].length;

  const stepSec = 0.02;
  const stepSamples = Math.max(1, Math.floor(sampleRate * stepSec));
  const winSamples = Math.max(1, Math.floor(sampleRate * 0.04));

  const rms: number[] = [];
  for (let idx = 0; idx + winSamples <= totalSamples; idx += stepSamples) {
    let sumSq = 0;
    for (let j = 0; j < winSamples; j++) {
      let s = 0;
      for (let c = 0; c < numCh; c++) s += channels[c][idx + j] ?? 0;
      s /= numCh;
      sumSq += s * s;
    }
    rms.push(Math.sqrt(sumSq / winSamples));
  }

  if (rms.length < 10) {
    const out: { start: number; end: number }[] = [];
    let cur = 0;
    for (let i = 0; i < count; i++) {
      const end = i === count - 1 ? totalDur : Math.min(totalDur, cur + (safeWeights[i] / totalWeight) * totalDur);
      out.push({ start: cur, end });
      cur = end;
    }
    return out;
  }

  // Adaptive energy thresholds based on real waveform percentiles
  const sorted = [...rms].sort((a, b) => a - b);
  const p10 = sorted[Math.floor(sorted.length * 0.10)] ?? 0;
  const p90 = sorted[Math.floor(sorted.length * 0.90)] ?? 0.05;
  const span = Math.max(0.004, p90 - p10);
  const activeThresh = p10 + span * 0.14;
  const valleyThresh = p10 + span * 0.19;

  // Detect real speech start & end (prevents leading/trailing silence from skewing proportions!)
  let firstActive = 0;
  while (firstActive < rms.length - 1 && rms[firstActive] < activeThresh) firstActive++;
  let lastActive = rms.length - 1;
  while (lastActive > firstActive && rms[lastActive] < activeThresh) lastActive--;

  const speechStart = Math.max(0, firstActive * stepSec - 0.08);
  const speechEnd = Math.min(totalDur, (lastActive + 1) * stepSec + 0.12);
  const activeDur = Math.max(0.4 * count, speechEnd - speechStart);

  // Expected cut timestamps distributed over the ACTUAL active speech span
  const expectedCuts: number[] = [];
  let cumW = 0;
  for (let i = 0; i < count - 1; i++) {
    cumW += safeWeights[i];
    expectedCuts.push(speechStart + (cumW / totalWeight) * activeDur);
  }

  // Extract all real inter-sentence pause valleys inside [speechStart, speechEnd]
  interface PauseValley {
    midSec: number;
    durSec: number;
    depthBonus: number;
  }
  const valleys: PauseValley[] = [];
  const startF = Math.max(0, Math.floor(speechStart / stepSec));
  const endF = Math.min(rms.length, Math.ceil(speechEnd / stepSec));

  let runStart = -1;
  let runMin = Infinity;
  let runSum = 0;
  for (let f = startF; f <= endF; f++) {
    const isQuiet = f < endF && rms[f] <= valleyThresh;
    if (isQuiet) {
      if (runStart < 0) {
        runStart = f;
        runMin = rms[f];
        runSum = rms[f];
      } else {
        if (rms[f] < runMin) runMin = rms[f];
        runSum += rms[f];
      }
    } else if (runStart >= 0) {
      const runLen = f - runStart;
      const durSec = runLen * stepSec;
      // Only treat pauses >= 60ms as real cut candidates (ignores tiny plosive gaps inside words)
      if (durSec >= 0.06) {
        const avgRms = runSum / runLen;
        const quietRatio = 1 - Math.min(1, Math.max(0, (avgRms - p10) / span));
        valleys.push({
          midSec: (runStart + runLen * 0.5) * stepSec,
          durSec,
          depthBonus: Math.min(2.2, durSec * 2.8) + quietRatio * 0.9,
        });
      }
      runStart = -1;
    }
  }

  // Merge valleys separated by < 50ms of tiny breath/click noise
  const merged: PauseValley[] = [];
  for (const v of valleys) {
    const prev = merged[merged.length - 1];
    if (prev && v.midSec - (prev.midSec + prev.durSec * 0.5) < 0.05) {
      const newStart = prev.midSec - prev.durSec * 0.5;
      const newEnd = v.midSec + v.durSec * 0.5;
      prev.durSec = newEnd - newStart;
      prev.midSec = (newStart + newEnd) * 0.5;
      prev.depthBonus = Math.max(prev.depthBonus, v.depthBonus) + 0.25;
    } else {
      merged.push({ ...v });
    }
  }

  const numCuts = count - 1;
  const minSegDur = Math.min(0.65, (activeDur / count) * 0.45);
  let chosenCuts: number[] | null = null;

  // Global Dynamic Programming over silence valleys when enough true pauses exist
  if (merged.length >= numCuts) {
    const M = merged.length;
    const avgSceneDur = activeDur / count;
    const INF = 1e9;
    const dp: number[][] = Array.from({ length: numCuts }, () => new Array(M).fill(INF));
    const parent: number[][] = Array.from({ length: numCuts }, () => new Array(M).fill(-1));

    const cutCost = (cutIdx: number, v: PauseValley) => {
      const err = Math.abs(v.midSec - expectedCuts[cutIdx]);
      // Penalize drifting far from expected weighted timestamp while strongly rewarding clear pauses
      const normErr = err / Math.max(0.8, avgSceneDur * 0.65);
      return normErr * normErr * 1.15 - v.depthBonus;
    };

    for (let j = 0; j < M; j++) {
      if (merged[j].midSec - speechStart >= minSegDur) {
        dp[0][j] = cutCost(0, merged[j]);
      }
    }

    for (let i = 1; i < numCuts; i++) {
      for (let j = i; j < M; j++) {
        if (speechEnd - merged[j].midSec < minSegDur * (numCuts - i)) continue;
        const cHere = cutCost(i, merged[j]);
        for (let k = i - 1; k < j; k++) {
          if (dp[i - 1][k] >= INF) continue;
          const gap = merged[j].midSec - merged[k].midSec;
          if (gap < minSegDur) continue;
          // Mild segment duration ratio penalty keeps cuts naturally balanced with script length
          const expectedGap = (safeWeights[i] / totalWeight) * activeDur;
          const gapErr = Math.abs(gap - expectedGap) / Math.max(0.8, expectedGap * 0.7);
          const cand = dp[i - 1][k] + cHere + gapErr * 0.45;
          if (cand < dp[i][j]) {
            dp[i][j] = cand;
            parent[i][j] = k;
          }
        }
      }
    }

    let bestLast = -1;
    let bestTotal = INF;
    for (let j = numCuts - 1; j < M; j++) {
      if (dp[numCuts - 1][j] < bestTotal && speechEnd - merged[j].midSec >= minSegDur) {
        bestTotal = dp[numCuts - 1][j];
        bestLast = j;
      }
    }

    if (bestLast >= 0) {
      chosenCuts = new Array(numCuts);
      let idx = bestLast;
      for (let i = numCuts - 1; i >= 0; i--) {
        chosenCuts[i] = merged[idx].midSec;
        idx = parent[i][idx];
      }
    }
  }

  // Fallback to local silence snapping along active-span expected cuts
  if (!chosenCuts) {
    chosenCuts = [];
    let prev = 0;
    for (let i = 0; i < numCuts; i++) {
      const remaining = count - 1 - i;
      const maxHere = totalDur - minSegDur * remaining;
      const snapped = findSilenceCutSec(buffer, expectedCuts[i], prev + minSegDur, maxHere);
      chosenCuts.push(snapped);
      prev = snapped;
    }
  }

  const out: { start: number; end: number }[] = [];
  let cursor = 0;
  for (let i = 0; i < count; i++) {
    const end = i === count - 1 ? totalDur : chosenCuts[i];
    out.push({ start: cursor, end: Math.max(cursor + 0.1, end) });
    cursor = end;
  }
  return out;
}

export interface AudioSegmentRange {
  /** Offset in seconds relative to trimStart (0..selectedDuration) */
  startSec: number;
  /** Offset in seconds relative to trimStart (0..selectedDuration) */
  endSec: number;
}

/**
 * Computes exact scene cut boundaries directly from the real audio waveform BEFORE transcription.
 * Uses a 25ms RMS envelope + dynamic percentile floor so it works on both clean podcasts and
 * dakwah clips with soft background audio, cutting at real breath pauses rather than mid-word.
 */
export function segmentAudioBufferAtPauses(
  buffer: AudioBuffer,
  trimStart = 0,
  trimEnd = buffer.duration,
  pace: "cepat" | "normal" | "santai" = "santai"
): AudioSegmentRange[] {
  const safeStart = Math.max(0, Math.min(buffer.duration - 0.5, trimStart));
  const safeEnd = Math.max(safeStart + 0.5, Math.min(buffer.duration, trimEnd));
  const totalDur = safeEnd - safeStart;

  const cfg =
    pace === "cepat"
      ? { minDur: 2.6, idealDur: 4.0, maxDur: 5.5 }
      : pace === "normal"
        ? { minDur: 3.6, idealDur: 5.4, maxDur: 7.5 }
        : { minDur: 4.8, idealDur: 7.0, maxDur: 9.8 };

  if (totalDur <= cfg.maxDur) {
    return [{ startSec: 0, endSec: Math.round(totalDur * 1000) / 1000 }];
  }

  const sampleRate = Math.max(8000, buffer.sampleRate || 44100);
  const numCh = Math.max(1, buffer.numberOfChannels || 1);
  const channels: Float32Array[] = [];
  for (let c = 0; c < numCh; c++) channels.push(buffer.getChannelData(c));

  const frameSec = 0.025; // 25ms frame resolution
  const frameSamples = Math.max(1, Math.floor(sampleRate * frameSec));
  const startSample = Math.floor(safeStart * sampleRate);
  const endSample = Math.min(buffer.length, Math.ceil(safeEnd * sampleRate));
  const totalSamples = Math.max(1, endSample - startSample);
  const numFrames = Math.max(1, Math.floor(totalSamples / frameSamples));

  const rms = new Float32Array(numFrames);
  for (let f = 0; f < numFrames; f++) {
    const base = startSample + f * frameSamples;
    let sumSq = 0;
    let count = 0;
    const step = numCh > 1 ? 2 : 1;
    for (let i = 0; i < frameSamples; i += step) {
      let s = 0;
      const idx = base + i;
      for (let c = 0; c < numCh; c++) s += channels[c][idx] ?? 0;
      s /= numCh;
      sumSq += s * s;
      count++;
    }
    rms[f] = count > 0 ? Math.sqrt(sumSq / count) : 0;
  }

  // Smooth lightly over 3 frames (75ms) to suppress single consonants/clicks
  const smooth = new Float32Array(numFrames);
  for (let f = 0; f < numFrames; f++) {
    const a = rms[Math.max(0, f - 1)];
    const b = rms[f];
    const c = rms[Math.min(numFrames - 1, f + 1)];
    smooth[f] = (a + b + c) / 3;
  }

  // Dynamic percentile energy reference (works with or without quiet background music)
  const sampleStride = Math.max(1, Math.floor(numFrames / 400));
  const sampled: number[] = [];
  for (let f = 0; f < numFrames; f += sampleStride) sampled.push(smooth[f]);
  sampled.sort((a, b) => a - b);
  const p15 = sampled[Math.floor(sampled.length * 0.15)] ?? 0;
  const p85 = sampled[Math.floor(sampled.length * 0.85)] ?? 0.05;
  const dynRange = Math.max(0.005, p85 - p15);
  const pauseThreshold = p15 + dynRange * 0.22;

  const segments: AudioSegmentRange[] = [];
  let cursor = 0;

  while (totalDur - cursor > cfg.maxDur) {
    const remaining = totalDur - cursor;
    // Avoid leaving a tiny leftover stub (< minDur) at the end
    const searchMin = cursor + cfg.minDur;
    const searchMax = Math.min(totalDur - cfg.minDur * 0.85, cursor + cfg.maxDur);
    if (searchMax <= searchMin) break;

    const ideal = Math.min(searchMax, Math.max(searchMin, cursor + cfg.idealDur));
    const fStart = Math.max(1, Math.floor(searchMin / frameSec));
    const fEnd = Math.min(numFrames - 2, Math.ceil(searchMax / frameSec));

    let bestFrame = Math.round(ideal / frameSec);
    let bestScore = Number.NEGATIVE_INFINITY;

    for (let f = fStart; f <= fEnd; f++) {
      const t = f * frameSec;
      const energy = smooth[f];
      const normEnergy = Math.max(0, Math.min(1, (energy - p15) / dynRange));

      // Count how wide this quiet dip is (real breath pauses last >= 100-250ms)
      let quietWidth = 0;
      if (energy <= pauseThreshold) {
        quietWidth = 1;
        for (let k = f - 1; k >= Math.max(0, f - 10) && smooth[k] <= pauseThreshold * 1.15; k--) {
          quietWidth++;
        }
        for (let k = f + 1; k < Math.min(numFrames, f + 10) && smooth[k] <= pauseThreshold * 1.15; k++) {
          quietWidth++;
        }
      }

      const silenceScore = 1 - normEnergy; // Higher = quieter
      const pauseBonus = Math.min(0.65, quietWidth * 0.06);
      const distPenalty = Math.abs(t - ideal) / Math.max(1, cfg.maxDur - cfg.minDur) * 0.42;
      const score = silenceScore + pauseBonus - distPenalty;

      if (score > bestScore) {
        bestScore = score;
        bestFrame = f;
      }
    }

    // Refine inside the winning quiet pause to its exact minimum
    let cutFrame = bestFrame;
    let localMin = smooth[bestFrame];
    for (let k = Math.max(fStart, bestFrame - 3); k <= Math.min(fEnd, bestFrame + 3); k++) {
      if (smooth[k] < localMin) {
        localMin = smooth[k];
        cutFrame = k;
      }
    }

    const cutSec = Math.round(cutFrame * frameSec * 1000) / 1000;
    if (cutSec <= cursor + 1.0 || remaining - (cutSec - cursor) < 1.0) break;

    segments.push({
      startSec: Math.round(cursor * 1000) / 1000,
      endSec: cutSec,
    });
    cursor = cutSec;
  }

  segments.push({
    startSec: Math.round(cursor * 1000) / 1000,
    endSec: Math.round(totalDur * 1000) / 1000,
  });

  return segments;
}

function writeWavString(view: DataView, offset: number, str: string) {
  for (let i = 0; i < str.length; i++) {
    view.setUint8(offset + i, str.charCodeAt(i));
  }
}

export function sliceAudioBufferToWavDataUrl(
  buffer: AudioBuffer,
  startSec: number,
  endSec: number
): Promise<{ dataUrl: string; durationSec: number }> {
  const sampleRate = buffer.sampleRate;
  const startSample = Math.max(0, Math.floor(startSec * sampleRate));
  const endSample = Math.min(buffer.length, Math.ceil(endSec * sampleRate));
  const frameCount = Math.max(1, endSample - startSample);
  const numChannels = Math.min(2, buffer.numberOfChannels || 1);
  const bytesPerSample = 2;
  const blockAlign = numChannels * bytesPerSample;
  const dataSize = frameCount * blockAlign;

  const wavBuffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(wavBuffer);

  writeWavString(view, 0, "RIFF");
  view.setUint32(4, 36 + dataSize, true);
  writeWavString(view, 8, "WAVE");
  writeWavString(view, 12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);
  writeWavString(view, 36, "data");
  view.setUint32(40, dataSize, true);

  const channels: Float32Array[] = [];
  for (let c = 0; c < numChannels; c++) {
    channels.push(buffer.getChannelData(c));
  }

  let offset = 44;
  for (let i = 0; i < frameCount; i++) {
    for (let c = 0; c < numChannels; c++) {
      const sample = Math.max(-1, Math.min(1, channels[c][startSample + i] ?? 0));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }

  const blob = new Blob([wavBuffer], { type: "audio/wav" });
  const durationSec = Math.max(1.5, Math.round((frameCount / sampleRate) * 10) / 10);

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        resolve({ dataUrl: reader.result, durationSec });
      } else {
        reject(new Error("Gagal mengonversi potongan audio."));
      }
    };
    reader.onerror = () => reject(new Error("Gagal membaca data audio."));
    reader.readAsDataURL(blob);
  });
}

/**
 * Downsamples a slice of an AudioBuffer to 16kHz mono 16-bit PCM WAV base64
 * (~32KB/sec) so uploaded dakwah/podcast clips stay compact for transcription.
 */
export function encodeAudioBufferToCompactWavBase64(
  buffer: AudioBuffer,
  startSec = 0,
  endSec = buffer.duration,
  targetSampleRate = 16000
): { base64: string; mimeType: string; durationSec: number; byteSize: number } {
  const safeStart = Math.max(0, Math.min(buffer.duration, startSec));
  const safeEnd = Math.max(safeStart + 0.25, Math.min(buffer.duration, endSec));
  const durationSec = safeEnd - safeStart;

  const srcRate = buffer.sampleRate;
  const srcStart = Math.floor(safeStart * srcRate);
  const srcEnd = Math.min(buffer.length, Math.ceil(safeEnd * srcRate));
  const srcLen = Math.max(1, srcEnd - srcStart);

  const outRate = Math.min(targetSampleRate, srcRate);
  const outLen = Math.max(1, Math.floor((srcLen * outRate) / srcRate));
  const ratio = srcLen / outLen;

  const numChannels = Math.max(1, buffer.numberOfChannels || 1);
  const channels: Float32Array[] = [];
  for (let c = 0; c < numChannels; c++) {
    channels.push(buffer.getChannelData(c));
  }

  const dataSize = outLen * 2;
  const wavBuffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(wavBuffer);

  writeWavString(view, 0, "RIFF");
  view.setUint32(4, 36 + dataSize, true);
  writeWavString(view, 8, "WAVE");
  writeWavString(view, 12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, outRate, true);
  view.setUint32(28, outRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeWavString(view, 36, "data");
  view.setUint32(40, dataSize, true);

  let offset = 44;
  for (let i = 0; i < outLen; i++) {
    const pos = srcStart + i * ratio;
    const idx0 = Math.min(srcEnd - 1, Math.floor(pos));
    const idx1 = Math.min(srcEnd - 1, idx0 + 1);
    const frac = pos - idx0;

    let sample = 0;
    for (let c = 0; c < numChannels; c++) {
      const ch = channels[c];
      const v0 = ch[idx0] ?? 0;
      const v1 = ch[idx1] ?? v0;
      sample += v0 + (v1 - v0) * frac;
    }
    sample = Math.max(-1, Math.min(1, sample / numChannels));
    view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
    offset += 2;
  }

  const bytes = new Uint8Array(wavBuffer);
  const chunkSize = 0x8000;
  let binary = "";
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }

  return {
    base64: btoa(binary),
    mimeType: "audio/wav",
    durationSec: Math.round(durationSec * 100) / 100,
    byteSize: bytes.length,
  };
}

/**
 * Optimizes an uploaded or recorded voice sample specifically for Chatterbox voice cloning:
 * - Downmixes stereo/multi-channel uploads to mono
 * - Auto-trims leading silence so voice encoder hears speech immediately
 * - Resamples to 24,000 Hz 16-bit PCM WAV (~250-430 KB for 6-9s)
 * - Gently normalizes loudness so quiet uploads clone clearly
 */
export function encodeCloneReferenceWavDataUrl(
  buffer: AudioBuffer,
  maxDurationSec = 9
): Promise<{ dataUrl: string; durationSec: number }> {
  const srcRate = Math.max(8000, buffer.sampleRate || 44100);
  const srcLen = buffer.length;
  const numCh = Math.max(1, buffer.numberOfChannels || 1);

  // Mix all channels to mono Float32Array
  const mono = new Float32Array(srcLen);
  for (let c = 0; c < numCh; c++) {
    const chData = buffer.getChannelData(c);
    for (let i = 0; i < srcLen; i++) {
      mono[i] += (chData[i] ?? 0) / numCh;
    }
  }

  // Find peak so we can detect leading silence relative to actual audio level
  let globalPeak = 0;
  for (let i = 0; i < srcLen; i++) {
    const abs = Math.abs(mono[i]);
    if (abs > globalPeak) globalPeak = abs;
  }

  let startSample = 0;
  if (globalPeak > 0.01) {
    const silenceThresh = Math.max(0.012, globalPeak * 0.08);
    const padSamples = Math.floor(srcRate * 0.12);
    for (let i = 0; i < srcLen; i++) {
      if (Math.abs(mono[i]) >= silenceThresh) {
        startSample = Math.max(0, i - padSamples);
        break;
      }
    }
  }

  // If trimming leaves < 2s, fall back to starting from 0
  if ((srcLen - startSample) / srcRate < 2.0 && buffer.duration >= 2.0) {
    startSample = 0;
  }

  const availableSec = Math.max(0.2, (srcLen - startSample) / srcRate);
  const clipSec = Math.min(maxDurationSec, availableSec);
  const targetRate = 24000;
  const targetFrames = Math.max(1, Math.floor(clipSec * targetRate));
  const resampled = new Float32Array(targetFrames);

  let clipPeak = 0;
  const ratio = srcRate / targetRate;
  for (let i = 0; i < targetFrames; i++) {
    const srcPos = startSample + i * ratio;
    const i0 = Math.min(srcLen - 1, Math.floor(srcPos));
    const i1 = Math.min(srcLen - 1, i0 + 1);
    const frac = srcPos - i0;
    const sample = mono[i0] * (1 - frac) + mono[i1] * frac;
    resampled[i] = sample;
    const abs = Math.abs(sample);
    if (abs > clipPeak) clipPeak = abs;
  }

  // Peak-normalize quiet recordings to ~0.88 for consistent voice-encoder embedding
  const gain = clipPeak > 0.01 && clipPeak < 0.78 ? Math.min(8, 0.88 / clipPeak) : 1;

  const blockAlign = 2; // 16-bit mono
  const dataSize = targetFrames * blockAlign;
  const wavBuffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(wavBuffer);

  writeWavString(view, 0, "RIFF");
  view.setUint32(4, 36 + dataSize, true);
  writeWavString(view, 8, "WAVE");
  writeWavString(view, 12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, targetRate, true);
  view.setUint32(28, targetRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);
  writeWavString(view, 36, "data");
  view.setUint32(40, dataSize, true);

  let offset = 44;
  for (let i = 0; i < targetFrames; i++) {
    const s = Math.max(-1, Math.min(1, resampled[i] * gain));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    offset += 2;
  }

  const blob = new Blob([wavBuffer], { type: "audio/wav" });
  const durationSec = Math.max(0.5, Math.round((targetFrames / targetRate) * 10) / 10);

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        resolve({ dataUrl: reader.result, durationSec });
      } else {
        reject(new Error("Gagal mengonversi sampel kloning suara."));
      }
    };
    reader.onerror = () => reject(new Error("Gagal membaca data sampel suara."));
    reader.readAsDataURL(blob);
  });
}

export async function decodeMediaBlobToAudioBuffer(blob: Blob): Promise<AudioBuffer> {
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) {
    throw new Error("Browser tidak mendukung pemrosesan audio Web Audio.");
  }
  const ctx = new AudioCtx();
  try {
    const arrayBuffer = await blob.arrayBuffer();
    return await ctx.decodeAudioData(arrayBuffer);
  } catch {
    throw new Error(
      "Format file audio/video belum dapat dibaca browser ini. Coba gunakan MP3, WAV, M4A, OGG, atau MP4 standar."
    );
  } finally {
    ctx.close().catch(() => {});
  }
}

const AMBIENT_CHORDS: Record<string, number[][]> = {
  lofi: [
    [261.63, 329.63, 392.0, 493.88],
    [220.0, 261.63, 329.63, 392.0],
    [174.61, 220.0, 261.63, 349.23],
    [196.0, 246.94, 293.66, 392.0],
  ],
  upbeat: [
    [293.66, 369.99, 440.0],
    [329.63, 415.3, 493.88],
    [246.94, 293.66, 369.99],
    [220.0, 277.18, 329.63],
  ],
  ambient: [
    [196.0, 293.66, 392.0],
    [220.0, 329.63, 440.0],
    [174.61, 261.63, 349.23],
  ],
};

function scheduleAmbientMusicInContext(
  ctx: BaseAudioContext,
  dest: AudioNode,
  mood: "none" | "lofi" | "upbeat" | "ambient",
  baseTime: number,
  totalSec: number
): OscillatorNode[] {
  if (mood === "none" || totalSec <= 0) return [];
  const seq = AMBIENT_CHORDS[mood] || AMBIENT_CHORDS.lofi;
  const stepSec = mood === "upbeat" ? 0.75 : mood === "lofi" ? 1.6 : 2.4;
  const masterGain = ctx.createGain();
  masterGain.gain.value = mood === "upbeat" ? 0.05 : 0.038;
  masterGain.connect(dest);

  const oscs: OscillatorNode[] = [];
  let cursor = 0;
  let stepIdx = 0;

  while (cursor < totalSec) {
    const notes = seq[stepIdx % seq.length];
    const t0 = baseTime + cursor;
    const dur = Math.min(stepSec, totalSec - cursor + 0.05);

    notes.forEach((freq) => {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = mood === "upbeat" ? "triangle" : "sine";
      osc.frequency.setValueAtTime(freq, t0);

      filter.type = "lowpass";
      filter.frequency.setValueAtTime(mood === "upbeat" ? 1350 : 820, t0);

      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.exponentialRampToValueAtTime(0.32, t0 + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + Math.max(0.15, dur * 0.95));

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(masterGain);

      osc.start(t0);
      osc.stop(t0 + dur);
      oscs.push(osc);
    });

    cursor += stepSec;
    stepIdx++;
  }

  return oscs;
}

export class AmbientMusicSynth {
  private ctx: AudioContext | null = null;
  private timer: number | null = null;
  private masterGain: GainNode | null = null;

  start(mood: "none" | "lofi" | "upbeat" | "ambient") {
    this.stop();
    if (mood === "none") return;

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = mood === "upbeat" ? 0.06 : 0.045;
    this.masterGain.connect(this.ctx.destination);

    const seq = AMBIENT_CHORDS[mood] || AMBIENT_CHORDS.lofi;
    let step = 0;
    const intervalMs = mood === "upbeat" ? 750 : mood === "lofi" ? 1600 : 2400;

    const playChord = () => {
      if (!this.ctx || !this.masterGain) return;
      const now = this.ctx.currentTime;
      const notes = seq[step % seq.length];
      step++;

      notes.forEach((freq) => {
        if (!this.ctx || !this.masterGain) return;
        const osc = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const gain = this.ctx.createGain();

        osc.type = mood === "upbeat" ? "triangle" : "sine";
        osc.frequency.setValueAtTime(freq, now);

        filter.type = "lowpass";
        filter.frequency.setValueAtTime(mood === "upbeat" ? 1400 : 850, now);

        const dur = intervalMs / 1000;
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.exponentialRampToValueAtTime(0.32, now + 0.08);
        gain.gain.exponentialRampToValueAtTime(0.001, now + dur * 0.95);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.masterGain);

        osc.start(now);
        osc.stop(now + dur);
      });
    };

    playChord();
    this.timer = window.setInterval(playChord, intervalMs);
  }

  stop() {
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.masterGain = null;
  }
}

async function seekVideoToTime(video: HTMLVideoElement, targetSec: number): Promise<void> {
  const dur = Number.isFinite(video.duration) && video.duration > 0.05 ? video.duration : 0;
  const clamped = dur > 0 ? Math.max(0, Math.min(dur - 0.002, targetSec % dur)) : Math.max(0, targetSec);
  if (video.readyState >= 2 && Math.abs(video.currentTime - clamped) < 0.006) {
    return;
  }
  await new Promise<void>((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      video.removeEventListener("seeked", onSeeked);
      window.clearTimeout(timer);
      resolve();
    };
    const onSeeked = () => finish();
    const timer = window.setTimeout(finish, 450);
    video.addEventListener("seeked", onSeeked, { once: true });
    try {
      video.currentTime = clamped;
    } catch {
      finish();
    }
  });
}

function scheduleProjectAudioTracks(
  ctx: BaseAudioContext,
  dest: AudioNode,
  baseAudioTime: number,
  project: MotionProject,
  decodedBuffers: (AudioBuffer | null)[],
  totalSec: number
): OscillatorNode[] {
  const sfxEnabled = project.sfxEnabled !== false;
  const sfxMasterVol = Math.max(0.1, Math.min(1, project.sfxVolume ?? 0.65));
  const playbackSpeed = Math.max(0.5, Math.min(2.0, project.playbackSpeed || 1.0));

  let offset = 0;
  project.scenes.forEach((sc, idx) => {
    const sceneDur = Math.max(0.5, Number(sc.durationSec) || 4) / playbackSpeed;
    const buf = decodedBuffers[idx];
    if (buf) {
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.playbackRate.value = playbackSpeed;
      src.connect(dest);
      src.start(baseAudioTime + offset);
    }

    if (sfxEnabled) {
      const cues = resolveSceneSfxCues(sc, idx, project.scenes.length);
      cues.forEach((cue) => {
        const clampedAt = Math.max(0.01, Math.min(sceneDur - 0.12, cue.atSec));
        scheduleSfxInAudioContext(
          ctx,
          dest,
          baseAudioTime + offset + clampedAt,
          cue.name,
          (cue.volume ?? 0.55) * sfxMasterVol,
          cue.pitch ?? 1
        );
      });
    }

    offset += sceneDur;
  });

  if (project.musicMood && project.musicMood !== "none") {
    return scheduleAmbientMusicInContext(ctx, dest, project.musicMood, baseAudioTime, totalSec);
  }
  return [];
}

function resolveActiveSceneAt(
  scenes: MotionProject["scenes"],
  elapsedSec: number,
  playbackSpeed = 1.0
): { index: number; localTime: number; dur: number } {
  const safeSpeed = Math.max(0.5, Math.min(2.0, playbackSpeed || 1.0));
  let acc = 0;
  for (let i = 0; i < scenes.length; i++) {
    const dur = Math.max(0.5, Number(scenes[i].durationSec) || 4) / safeSpeed;
    if (elapsedSec < acc + dur || i === scenes.length - 1) {
      return {
        index: i,
        localTime: Math.min(dur, Math.max(0, elapsedSec - acc)),
        dur,
      };
    }
    acc += dur;
  }
  return { index: 0, localTime: 0, dur: Math.max(0.5, Number(scenes[0]?.durationSec) || 4) / safeSpeed };
}

export async function exportProjectToVideo(
  project: MotionProject,
  style: VisualStyle,
  loadedImages: Map<string, HTMLImageElement>,
  onProgress: (pct: number, label: string) => void,
  resolution: ExportResolution = "1080p"
): Promise<{ blob: Blob; ext: string }> {
  const dims = getExportDimensions(project.aspectRatio, resolution);
  const canvas = document.createElement("canvas");
  canvas.width = dims.width;
  canvas.height = dims.height;
  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) {
    throw new Error("Browser tidak mendukung Canvas 2D untuk export video.");
  }

  const exportPlaybackSpeed = Math.max(0.5, Math.min(2.0, project.playbackSpeed || 1.0));
  const totalSec = project.scenes.reduce((acc, s) => acc + Math.max(0.5, Number(s.durationSec) || 4) / exportPlaybackSpeed, 0);
  if (totalSec <= 0 || project.scenes.length === 0) {
    throw new Error("Belum ada scene untuk di-export.");
  }

  onProgress(3, "Menyiapkan audio narator, SFX & aset visual...");

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;

  // Decode scene narrator audio buffers once up front, then auto-align scene durations & wordTimings
  // directly to the decoded AudioBuffers so MP4 exports stay frame-accurate even without clicking "Samakan Subtitle"
  const decodeCtx = new AudioCtx();
  const decodedBuffers: (AudioBuffer | null)[] = [];
  try {
    for (const scene of project.scenes) {
      if (scene.audioDataUrl) {
        try {
          const res = await fetch(scene.audioDataUrl);
          const arr = await res.arrayBuffer();
          const buf = await decodeCtx.decodeAudioData(arr);
          decodedBuffers.push(buf);
        } catch {
          decodedBuffers.push(null);
        }
      } else {
        decodedBuffers.push(null);
      }
    }
  } finally {
    decodeCtx.close().catch(() => {});
  }

  const alignedScenes = project.scenes.map((sc, idx) => {
    const buf = decodedBuffers[idx];
    if (buf && Number.isFinite(buf.duration) && buf.duration > 0.25) {
      const aligned = alignWordTimingsToAudioBuffer(sc, buf);
      return {
        ...sc,
        durationSec: aligned.durationSec,
        wordTimings: aligned.wordTimings,
      };
    }
    return sc;
  });
  const effectiveProject: MotionProject = { ...project, scenes: alignedScenes };
  const effectiveTotalSec = alignedScenes.reduce(
    (acc, s) => acc + Math.max(0.5, Number(s.durationSec) || 4) / exportPlaybackSpeed,
    0
  );

  // Ensure all uploaded scene images & photos are fully decoded before exporting frame 0
  const exportImages = new Map<string, HTMLImageElement>(loadedImages);
  const imageUrlsToEnsure = new Set<string>();
  project.photos.forEach((p) => {
    if (p.dataUrl) imageUrlsToEnsure.add(p.dataUrl);
  });
  project.scenes.forEach((sc) => {
    if (sc.customImageDataUrl) imageUrlsToEnsure.add(sc.customImageDataUrl);
  });
  await Promise.all(
    Array.from(imageUrlsToEnsure).map(
      (url) =>
        new Promise<void>((resolve) => {
          const existing = exportImages.get(url);
          if (existing && existing.complete && existing.naturalWidth > 0) {
            if (typeof existing.decode === "function") {
              existing.decode().catch(() => {}).finally(resolve);
            } else {
              resolve();
            }
            return;
          }
          const img = new Image();
          if (/^https?:\/\//i.test(url)) {
            img.crossOrigin = "anonymous";
          }
          let done = false;
          const finish = () => {
            if (done) return;
            done = true;
            resolve();
          };
          const timer = window.setTimeout(finish, 5000);
          img.onload = () => {
            window.clearTimeout(timer);
            exportImages.set(url, img);
            if (typeof img.decode === "function") {
              img.decode().catch(() => {}).finally(finish);
            } else {
              finish();
            }
          };
          img.onerror = () => {
            window.clearTimeout(timer);
            finish();
          };
          img.src = url;
        })
    )
  );

  // Preload uploaded Flow scene videos & keep last decoded frame snapshots so slow seeks never blank out
  const exportVideos = new Map<string, HTMLVideoElement>();
  const videoSnapshots = new Map<string, HTMLCanvasElement>();
  const snapshotVideoFrame = (url: string, video: HTMLVideoElement) => {
    if (video.readyState < 2 || video.videoWidth <= 0 || video.videoHeight <= 0) return;
    let snap = videoSnapshots.get(url);
    if (!snap) {
      snap = document.createElement("canvas");
      videoSnapshots.set(url, snap);
    }
    if (snap.width !== video.videoWidth || snap.height !== video.videoHeight) {
      snap.width = video.videoWidth;
      snap.height = video.videoHeight;
    }
    const sctx = snap.getContext("2d");
    if (sctx) {
      try {
        sctx.drawImage(video, 0, 0, snap.width, snap.height);
      } catch {
        // ignore tainted canvas draw errors
      }
    }
  };
  let exportVideoHost: HTMLDivElement | null = null;
  const videoUrlsToEnsure = new Set<string>();
  project.scenes.forEach((sc) => {
    if (sc.customVideoDataUrl) videoUrlsToEnsure.add(sc.customVideoDataUrl);
  });
  const hasVideoClips = videoUrlsToEnsure.size > 0;
  if (hasVideoClips) {
    onProgress(6, "Menyiapkan klip video scene...");
    exportVideoHost = document.createElement("div");
    exportVideoHost.style.position = "fixed";
    exportVideoHost.style.left = "-9999px";
    exportVideoHost.style.top = "0";
    exportVideoHost.style.width = "4px";
    exportVideoHost.style.height = "4px";
    exportVideoHost.style.opacity = "0.001";
    exportVideoHost.style.pointerEvents = "none";
    document.body.appendChild(exportVideoHost);

    await Promise.all(
      Array.from(videoUrlsToEnsure).map(
        (url) =>
          new Promise<void>((resolve) => {
            const video = document.createElement("video");
            video.muted = true;
            video.loop = true;
            video.playsInline = true;
            video.preload = "auto";
            if (/^https?:\/\//i.test(url)) {
              video.crossOrigin = "anonymous";
            }
            exportVideoHost?.appendChild(video);
            let settled = false;
            const done = () => {
              if (settled) return;
              settled = true;
              exportVideos.set(url, video);
              snapshotVideoFrame(url, video);
              resolve();
            };
            const timer = window.setTimeout(done, 8000);
            video.onloadeddata = () => {
              window.clearTimeout(timer);
              done();
            };
            video.onerror = () => {
              window.clearTimeout(timer);
              done();
            };
            video.src = url;
            video.load();
          })
      )
    );
  }

  const cleanupExportVideos = () => {
    exportVideos.forEach((v) => {
      try {
        v.pause();
        v.removeAttribute("src");
        v.load();
      } catch {
        // ignore
      }
    });
    videoSnapshots.clear();
    if (exportVideoHost) {
      exportVideoHost.remove();
      exportVideoHost = null;
    }
  };

  const photoUrls = project.photos.map((p) => p.dataUrl);
  const accentColor = project.brandAccentOverride || style.accentColor;
  const charSpec = resolveCharacterSpec(project);

  const withExportTimeout = <T,>(promise: Promise<T>, timeoutMs: number, label: string): Promise<T> =>
    new Promise<T>((resolve, reject) => {
      const timer = window.setTimeout(() => {
        reject(new Error(`${label} melebihi batas waktu (${Math.round(timeoutMs / 1000)}s).`));
      }, timeoutMs);
      promise.then(
        (val) => {
          window.clearTimeout(timer);
          resolve(val);
        },
        (err) => {
          window.clearTimeout(timer);
          reject(err);
        }
      );
    });

  const waitForEncoderQueue = async (
    encoder: VideoEncoder | AudioEncoder,
    maxQueue: number,
    getErr: () => Error | null,
    stallTimeoutMs: number,
    label: string
  ): Promise<void> => {
    let lastQueue = encoder.encodeQueueSize;
    let lastProgressMs = performance.now();

    while (encoder.encodeQueueSize > maxQueue) {
      const err = getErr();
      if (err) throw err;
      if (encoder.state !== "configured") {
        throw new Error(`${label} berhenti sebelum selesai (state: ${encoder.state}).`);
      }

      await new Promise<void>((resolve) => {
        let settled = false;
        const done = () => {
          if (settled) return;
          settled = true;
          window.clearTimeout(timer);
          try {
            encoder.removeEventListener("dequeue", onDequeue);
          } catch {
            // ignore
          }
          resolve();
        };
        const onDequeue = () => done();
        const timer = window.setTimeout(done, 25);
        try {
          encoder.addEventListener("dequeue", onDequeue, { once: true });
        } catch {
          // ignore and rely on timer
        }
      });

      const currentQueue = encoder.encodeQueueSize;
      if (currentQueue < lastQueue) {
        lastQueue = currentQueue;
        lastProgressMs = performance.now();
      } else if (performance.now() - lastProgressMs >= stallTimeoutMs) {
        throw new Error(`${label} macet pada antrean ${currentQueue} frame.`);
      }
    }
  };

  // Primary Path: Deterministic frame-by-frame WebCodecs + mp4-muxer + OfflineAudioContext
  // Uses latencyMode "realtime" to avoid H.264 lookahead deadlocks, plus automatic prefer-software retry.
  const SAMPLE_RATE = 48000;
  const chosenFps = 30;
  interface WebCodecsAttempt {
    label: string;
    config: VideoEncoderConfig;
  }
  const encoderAttempts: WebCodecsAttempt[] = [];
  let audioSupported = false;

  if (
    typeof VideoEncoder !== "undefined" &&
    typeof AudioEncoder !== "undefined" &&
    typeof VideoFrame !== "undefined" &&
    typeof AudioData !== "undefined" &&
    typeof OfflineAudioContext !== "undefined"
  ) {
    const videoCodecCandidates = [
      "avc1.4d002a",
      "avc1.42002a",
      "avc1.64002a",
      "avc1.4d0029",
      "avc1.420028",
      "avc1.640028",
    ];

    const findSupportedVideoConfig = async (
      hardwareAcceleration: HardwareAcceleration,
      preferRealtime: boolean
    ): Promise<VideoEncoderConfig | null> => {
      for (const codec of videoCodecCandidates) {
        const candidate: VideoEncoderConfig = {
          codec,
          width: dims.width,
          height: dims.height,
          bitrate: dims.bitrate,
          framerate: chosenFps,
          hardwareAcceleration,
          ...(preferRealtime ? { latencyMode: "realtime" as LatencyMode } : {}),
        };
        try {
          const support = await VideoEncoder.isConfigSupported(candidate);
          if (support.supported) {
            return support.config ?? candidate;
          }
        } catch {
          // try next codec profile
        }
      }
      return null;
    };

    const primaryConfig =
      (await findSupportedVideoConfig("no-preference", true)) ??
      (await findSupportedVideoConfig("no-preference", false));
    if (primaryConfig) {
      encoderAttempts.push({ label: "hardware/default", config: primaryConfig });
    }

    const softwareConfig =
      (await findSupportedVideoConfig("prefer-software", true)) ??
      (await findSupportedVideoConfig("prefer-software", false));
    if (
      softwareConfig &&
      (!primaryConfig ||
        softwareConfig.codec !== primaryConfig.codec ||
        softwareConfig.hardwareAcceleration !== primaryConfig.hardwareAcceleration ||
        softwareConfig.latencyMode !== primaryConfig.latencyMode)
    ) {
      encoderAttempts.push({ label: "software", config: softwareConfig });
    }

    try {
      const audioSupport = await AudioEncoder.isConfigSupported({
        codec: "mp4a.40.2",
        sampleRate: SAMPLE_RATE,
        numberOfChannels: 2,
        bitrate: 128_000,
      });
      audioSupported = Boolean(audioSupport.supported);
    } catch {
      audioSupported = false;
    }
  }

  if (encoderAttempts.length > 0 && audioSupported) {
    let renderedAudio: AudioBuffer | null = null;
    try {
      onProgress(8, `Meracik audio & menyiapkan render ${chosenFps}fps presisi...`);
      const totalAudioSamples = Math.max(1, Math.ceil(effectiveTotalSec * SAMPLE_RATE));
      const offlineCtx = new OfflineAudioContext(2, totalAudioSamples, SAMPLE_RATE);
      scheduleProjectAudioTracks(offlineCtx, offlineCtx.destination, 0, effectiveProject, decodedBuffers, effectiveTotalSec);
      renderedAudio = await offlineCtx.startRendering();
    } catch (audioRenderErr) {
      console.warn("[export] OfflineAudioContext failed, falling back to MediaRecorder:", audioRenderErr);
    }

    if (renderedAudio) {
      if (hasVideoClips) {
        await Promise.all(
          Array.from(exportVideos.entries()).map(async ([url, v]) => {
            try {
              v.pause();
            } catch {
              // ignore
            }
            await seekVideoToTime(v, 0);
            snapshotVideoFrame(url, v);
          })
        );
      }

      const ch0 = renderedAudio.getChannelData(0);
      const ch1 = renderedAudio.numberOfChannels > 1 ? renderedAudio.getChannelData(1) : ch0;
      const totalFrames = Math.max(1, Math.round(effectiveTotalSec * chosenFps));

      for (let attemptIdx = 0; attemptIdx < encoderAttempts.length; attemptIdx++) {
        const attempt = encoderAttempts[attemptIdx];
        let videoEncoder: VideoEncoder | null = null;
        let audioEncoder: AudioEncoder | null = null;

        try {
          if (attemptIdx > 0) {
            onProgress(10, "Mengalihkan ke mode kompatibel (software)...");
            await new Promise((r) => setTimeout(r, 40));
          }

          const target = new ArrayBufferTarget();
          const muxer = new Muxer({
            target,
            video: {
              codec: "avc",
              width: dims.width,
              height: dims.height,
              frameRate: chosenFps,
            },
            audio: {
              codec: "aac",
              numberOfChannels: 2,
              sampleRate: SAMPLE_RATE,
            },
            fastStart: "in-memory",
            firstTimestampBehavior: "strict",
          });

          let encoderErr: Error | null = null;
          const setErr = (err: unknown, fallbackMsg: string) => {
            if (!encoderErr) {
              encoderErr = err instanceof Error ? err : new Error(fallbackMsg);
            }
          };

          videoEncoder = new VideoEncoder({
            output: (chunk, meta) => {
              try {
                muxer.addVideoChunk(chunk, meta);
              } catch (muxErr) {
                setErr(muxErr, "Gagal menyusun chunk video MP4.");
              }
            },
            error: (err) => setErr(err, "VideoEncoder gagal merender frame."),
          });
          videoEncoder.configure(attempt.config);

          audioEncoder = new AudioEncoder({
            output: (chunk, meta) => {
              try {
                muxer.addAudioChunk(chunk, meta);
              } catch (muxErr) {
                setErr(muxErr, "Gagal menyusun chunk audio MP4.");
              }
            },
            error: (err) => setErr(err, "AudioEncoder gagal memproses audio."),
          });
          audioEncoder.configure({
            codec: "mp4a.40.2",
            sampleRate: SAMPLE_RATE,
            numberOfChannels: 2,
            bitrate: 128_000,
          });

          onProgress(11, "Mengenkode track audio...");
          // 4096-frame (~85ms) AAC chunks with generous deadlock-safe backpressure
          const audioChunkFrames = 4096;
          for (let offset = 0; offset < renderedAudio.length; offset += audioChunkFrames) {
            if (encoderErr) throw encoderErr;
            if (audioEncoder.state !== "configured") {
              throw new Error(`AudioEncoder berhenti (state: ${audioEncoder.state}).`);
            }
            const count = Math.min(audioChunkFrames, renderedAudio.length - offset);
            const planar = new Float32Array(count * 2);
            planar.set(ch0.subarray(offset, offset + count), 0);
            planar.set(ch1.subarray(offset, offset + count), count);
            const audioData = new AudioData({
              format: "f32-planar",
              sampleRate: SAMPLE_RATE,
              numberOfFrames: count,
              numberOfChannels: 2,
              timestamp: Math.round((offset / SAMPLE_RATE) * 1_000_000),
              data: planar,
            });
            audioEncoder.encode(audioData);
            audioData.close();
            if (audioEncoder.encodeQueueSize > 12) {
              await waitForEncoderQueue(audioEncoder, 8, () => encoderErr, 5000, "AudioEncoder");
            }
          }
          await withExportTimeout(audioEncoder.flush(), 10000, "AudioEncoder.flush");
          if (encoderErr) throw encoderErr;

          let lastUiUpdateMs = performance.now();

          for (let frameIdx = 0; frameIdx < totalFrames; frameIdx++) {
            if (encoderErr) throw encoderErr;
            if (videoEncoder.state !== "configured") {
              throw new Error(`VideoEncoder berhenti (state: ${videoEncoder.state}).`);
            }

            const elapsedSec = Math.min(effectiveTotalSec, frameIdx / chosenFps);
            const { index: activeIdx, localTime, dur } = resolveActiveSceneAt(alignedScenes, elapsedSec, exportPlaybackSpeed);
            const activeScene = alignedScenes[activeIdx];

            if (activeScene.customVideoDataUrl) {
              const curVid = exportVideos.get(activeScene.customVideoDataUrl);
              if (curVid) {
                await seekVideoToTime(curVid, localTime);
                snapshotVideoFrame(activeScene.customVideoDataUrl, curVid);
              }
            }

            // Reset canvas context completely before each frame so nothing leaks across scenes
            ctx.setTransform(1, 0, 0, 1, 0, 0);
            ctx.globalAlpha = 1;
            ctx.globalCompositeOperation = "source-over";
            ctx.shadowBlur = 0;
            ctx.shadowColor = "transparent";
            if ("filter" in ctx) ctx.filter = "none";

            try {
              renderMotionFrame(ctx, dims.width, dims.height, {
                scene: activeScene,
                allScenes: project.scenes,
                sceneIndex: activeIdx,
                totalScenes: project.scenes.length,
                progress: localTime / dur,
                globalTime: elapsedSec,
                style,
                accentColor,
                brandName: project.brandName,
                subtitleStyle: project.subtitleStyle,
                subtitlePosition: project.subtitlePosition,
                subtitleScale: project.subtitleScale,
                illustration2dEnabled: project.illustration2dEnabled,
                character: charSpec.preset,
                watermarkText: project.watermarkText,
                watermarkPosition: project.watermarkPosition,
                speakerLabel: project.speakerLabel,
                loadedImages: exportImages,
                loadedVideos: exportVideos,
                loadedVideoSnapshots: videoSnapshots,
                photoUrls,
              });
            } catch (renderErr) {
              console.warn(`[export] Frame ${frameIdx} scene ${activeIdx + 1} error:`, renderErr);
              ctx.setTransform(1, 0, 0, 1, 0, 0);
              ctx.fillStyle = style.bgColor || "#0b1120";
              ctx.fillRect(0, 0, dims.width, dims.height);
            }

            const tsUs = Math.round((frameIdx * 1_000_000) / chosenFps);
            const nextTsUs = Math.round(((frameIdx + 1) * 1_000_000) / chosenFps);
            const vf = new VideoFrame(canvas, {
              timestamp: tsUs,
              duration: Math.max(1, nextTsUs - tsUs),
            });
            videoEncoder.encode(vf, { keyFrame: frameIdx % chosenFps === 0 });
            vf.close();

            // Higher threshold (16 -> drain to 8) avoids lookahead deadlocks on H.264 encoders
            if (videoEncoder.encodeQueueSize > 16) {
              await waitForEncoderQueue(videoEncoder, 8, () => encoderErr, 6000, "VideoEncoder");
            }

            const nowMs = performance.now();
            if (nowMs - lastUiUpdateMs >= 110 || frameIdx === totalFrames - 1) {
              lastUiUpdateMs = nowMs;
              const pct = 12 + Math.round(((frameIdx + 1) / totalFrames) * 85);
              onProgress(
                Math.min(97, pct),
                `Merender scene ${activeIdx + 1}/${project.scenes.length} (${chosenFps}fps · ${frameIdx + 1}/${totalFrames})...`
              );
              await new Promise((r) => setTimeout(r, 0));
            }
          }

          onProgress(99, "Menyusun file MP4 presisi...");
          await withExportTimeout(videoEncoder.flush(), 15000, "VideoEncoder.flush");
          if (encoderErr) throw encoderErr;
          if (videoEncoder.state !== "closed") videoEncoder.close();
          if (audioEncoder.state !== "closed") audioEncoder.close();
          muxer.finalize();
          cleanupExportVideos();

          const blob = new Blob([target.buffer], { type: "video/mp4" });
          return { blob, ext: "mp4" };
        } catch (webCodecsErr) {
          console.warn(
            `[export] WebCodecs (${attempt.label}) failed:`,
            webCodecsErr
          );
          try {
            if (videoEncoder && videoEncoder.state !== "closed") videoEncoder.close();
          } catch {
            // ignore
          }
          try {
            if (audioEncoder && audioEncoder.state !== "closed") audioEncoder.close();
          } catch {
            // ignore
          }
          // Continue to next WebCodecs attempt (software) or fall through to MediaRecorder
        }
      }
    }
  }

  // Fallback Path: Hardened MediaRecorder with captureStream(0) + requestFrame() & throttled UI updates
  const audioCtx = new AudioCtx();
  if (audioCtx.state === "suspended") {
    await audioCtx.resume().catch(() => {});
  }
  const dest = audioCtx.createMediaStreamDestination();

  const silentOsc = audioCtx.createOscillator();
  const silentGain = audioCtx.createGain();
  silentGain.gain.value = 0.00001;
  silentOsc.connect(silentGain);
  silentGain.connect(dest);
  silentOsc.start();

  const videoStream = canvas.captureStream(0);
  const videoTrack = videoStream.getVideoTracks()[0] as
    | (MediaStreamTrack & { requestFrame?: () => void })
    | undefined;
  const combinedStream = new MediaStream([
    ...videoStream.getVideoTracks(),
    ...dest.stream.getAudioTracks(),
  ]);

  const mimeCandidates = [
    "video/mp4;codecs=avc1,mp4a.40.2",
    "video/webm;codecs=vp9,opus",
    "video/webm;codecs=vp8,opus",
    "video/webm",
  ];
  const chosenMime = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || "";
  const ext = chosenMime.includes("mp4") ? "mp4" : "webm";

  const recorder = new MediaRecorder(
    combinedStream,
    chosenMime ? { mimeType: chosenMime, videoBitsPerSecond: dims.bitrate } : undefined
  );
  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };

  return new Promise((resolve, reject) => {
    let musicOscs: OscillatorNode[] = [];
    let timerId: number | null = null;

    const cleanupAudio = () => {
      if (timerId !== null) window.clearTimeout(timerId);
      try {
        silentOsc.stop();
      } catch {
        // ignore
      }
      musicOscs.forEach((osc) => {
        try {
          osc.stop();
        } catch {
          // ignore
        }
      });
      cleanupExportVideos();
      audioCtx.close().catch(() => {});
    };

    recorder.onerror = () => {
      cleanupAudio();
      reject(new Error("Gagal merekam video pada browser ini."));
    };

    recorder.onstop = () => {
      cleanupAudio();
      const blob = new Blob(chunks, { type: chosenMime || "video/webm" });
      resolve({ blob, ext });
    };

    recorder.start(250);

    const startDelaySec = 0.02;
    const baseAudioTime = audioCtx.currentTime + startDelaySec;
    musicOscs = scheduleProjectAudioTracks(audioCtx, dest, baseAudioTime, effectiveProject, decodedBuffers, effectiveTotalSec);

    const startTime = performance.now() + startDelaySec * 1000;
    const frameStepMs = 1000 / 30;
    let frameNum = 0;
    let lastActiveVideoUrl: string | null = null;
    let lastUiUpdateMs = 0;
    let stopping = false;

    const tick = () => {
      if (stopping) return;
      const now = performance.now();
      const elapsedSec = Math.max(0, (now - startTime) / 1000);
      if (elapsedSec >= effectiveTotalSec) {
        stopping = true;
        if (timerId !== null) window.clearTimeout(timerId);
        onProgress(99, "Menyelesaikan file video...");
        setTimeout(() => recorder.stop(), 180);
        return;
      }

      const { index: activeIdx, localTime, dur } = resolveActiveSceneAt(alignedScenes, elapsedSec, exportPlaybackSpeed);
      const activeScene = alignedScenes[activeIdx];
      const activeVideoUrl = activeScene.customVideoDataUrl || null;
      if (activeVideoUrl !== lastActiveVideoUrl) {
        if (lastActiveVideoUrl) {
          const prevVid = exportVideos.get(lastActiveVideoUrl);
          if (prevVid && !prevVid.paused) {
            try {
              prevVid.pause();
            } catch {
              // ignore
            }
          }
        }
        if (activeVideoUrl) {
          const curVid = exportVideos.get(activeVideoUrl);
          if (curVid) {
            try {
              curVid.currentTime = 0;
              curVid.play().catch(() => {});
            } catch {
              // ignore
            }
          }
        }
        lastActiveVideoUrl = activeVideoUrl;
      }

      if (activeVideoUrl) {
        const curVid = exportVideos.get(activeVideoUrl);
        if (curVid) snapshotVideoFrame(activeVideoUrl, curVid);
      }

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
      ctx.shadowBlur = 0;
      ctx.shadowColor = "transparent";
      if ("filter" in ctx) ctx.filter = "none";

      try {
        renderMotionFrame(ctx, dims.width, dims.height, {
          scene: activeScene,
          allScenes: alignedScenes,
          sceneIndex: activeIdx,
          totalScenes: alignedScenes.length,
          progress: localTime / dur,
          globalTime: elapsedSec,
          style,
          accentColor,
          brandName: effectiveProject.brandName,
          subtitleStyle: effectiveProject.subtitleStyle,
          subtitlePosition: effectiveProject.subtitlePosition,
          subtitleScale: effectiveProject.subtitleScale,
          illustration2dEnabled: effectiveProject.illustration2dEnabled,
          character: charSpec.preset,
          watermarkText: effectiveProject.watermarkText,
          watermarkPosition: effectiveProject.watermarkPosition,
          speakerLabel: effectiveProject.speakerLabel,
          loadedImages: exportImages,
          loadedVideos: exportVideos,
          loadedVideoSnapshots: videoSnapshots,
          photoUrls,
        });
      } catch (renderErr) {
        console.warn(`[export-mr] Scene ${activeIdx + 1} error:`, renderErr);
      }

      videoTrack?.requestFrame?.();

      if (now - lastUiUpdateMs >= 150) {
        lastUiUpdateMs = now;
        const pct = Math.min(97, Math.round((elapsedSec / effectiveTotalSec) * 95) + 5);
        onProgress(pct, `Merender scene ${activeIdx + 1}/${alignedScenes.length}...`);
      }

      frameNum += 1;
      const nextTargetMs = startTime + frameNum * frameStepMs;
      const waitMs = Math.max(4, Math.min(frameStepMs, nextTargetMs - performance.now()));
      timerId = window.setTimeout(tick, waitMs);
    };

    tick();
  });
}

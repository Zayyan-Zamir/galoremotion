import { getExportDimensions, resolveCharacterSpec } from "../data/presets";
import { ExportResolution, MotionProject, VisualStyle } from "../types/motion";
import { renderMotionFrame } from "./canvasRenderer";
import { resolveSceneSfxCues, scheduleSfxInAudioContext } from "./sfxEngine";

export function getAudioDurationSec(dataUrl: string): Promise<number> {
  return new Promise((resolve) => {
    const audio = new Audio();
    audio.src = dataUrl;
    audio.onloadedmetadata = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0.5) {
        resolve(Math.round(audio.duration * 10) / 10);
      } else {
        resolve(4.0);
      }
    };
    audio.onerror = () => resolve(4.0);
  });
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

  const searchStart = Math.max(safeMin, approxSec - 0.85);
  const searchEnd = Math.min(safeMax, approxSec + 0.85);
  const sampleRate = buffer.sampleRate;
  const channel = buffer.getChannelData(0);
  const winSamples = Math.max(1, Math.floor(sampleRate * 0.06));
  const stepSamples = Math.max(1, Math.floor(sampleRate * 0.03));

  let bestSec = Math.min(safeMax, Math.max(safeMin, approxSec));
  let bestEnergy = Number.POSITIVE_INFINITY;

  const startIdx = Math.floor(searchStart * sampleRate);
  const endIdx = Math.floor(searchEnd * sampleRate);

  for (let idx = startIdx; idx + winSamples <= endIdx; idx += stepSamples) {
    let sumSq = 0;
    for (let j = 0; j < winSamples; j++) {
      const s = channel[idx + j] ?? 0;
      sumSq += s * s;
    }
    const energy = sumSq / winSamples;
    if (energy < bestEnergy) {
      bestEnergy = energy;
      bestSec = (idx + winSamples * 0.5) / sampleRate;
    }
  }

  return bestSec;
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
  ctx: AudioContext,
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
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Browser tidak mendukung Canvas 2D untuk export video.");
  }

  const totalSec = project.scenes.reduce((acc, s) => acc + Math.max(1, s.durationSec), 0);
  if (totalSec <= 0 || project.scenes.length === 0) {
    throw new Error("Belum ada scene untuk di-export.");
  }

  onProgress(5, "Menyiapkan audio narator, SFX & kanvas...");

  // Build Web Audio graph so narrator WAV/mic tracks, SFX, and music get mixed into exported video!
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const audioCtx = new AudioCtx();
  if (audioCtx.state === "suspended") {
    await audioCtx.resume().catch(() => {});
  }
  const dest = audioCtx.createMediaStreamDestination();

  // Keep a silent carrier so MediaRecorder always gets an active audio track
  const silentOsc = audioCtx.createOscillator();
  const silentGain = audioCtx.createGain();
  silentGain.gain.value = 0.00001;
  silentOsc.connect(silentGain);
  silentGain.connect(dest);
  silentOsc.start();

  // Decode scene audio buffers upfront
  const decodedBuffers: (AudioBuffer | null)[] = [];
  for (const scene of project.scenes) {
    if (scene.audioDataUrl) {
      try {
        const res = await fetch(scene.audioDataUrl);
        const arr = await res.arrayBuffer();
        const buf = await audioCtx.decodeAudioData(arr);
        decodedBuffers.push(buf);
      } catch {
        decodedBuffers.push(null);
      }
    } else {
      decodedBuffers.push(null);
    }
  }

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
            resolve();
            return;
          }
          const img = new Image();
          img.crossOrigin = "anonymous";
          img.onload = () => {
            exportImages.set(url, img);
            resolve();
          };
          img.onerror = () => resolve();
          img.src = url;
        })
    )
  );

  // Preload uploaded Flow scene videos before starting export recording
  const exportVideos = new Map<string, HTMLVideoElement>();
  const videoUrlsToEnsure = new Set<string>();
  project.scenes.forEach((sc) => {
    if (sc.customVideoDataUrl) videoUrlsToEnsure.add(sc.customVideoDataUrl);
  });
  if (videoUrlsToEnsure.size > 0) {
    onProgress(8, "Menyiapkan klip video scene...");
    await Promise.all(
      Array.from(videoUrlsToEnsure).map(
        (url) =>
          new Promise<void>((resolve) => {
            const video = document.createElement("video");
            video.muted = true;
            video.loop = true;
            video.playsInline = true;
            video.preload = "auto";
            video.crossOrigin = "anonymous";
            let settled = false;
            const done = () => {
              if (settled) return;
              settled = true;
              exportVideos.set(url, video);
              resolve();
            };
            const timer = window.setTimeout(done, 5000);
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

  const videoStream = canvas.captureStream(30);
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

  const photoUrls = project.photos.map((p) => p.dataUrl);
  const accentColor = project.brandAccentOverride || style.accentColor;
  const sfxEnabled = project.sfxEnabled !== false;
  const sfxMasterVol = Math.max(0.1, Math.min(1, project.sfxVolume ?? 0.65));

  return new Promise((resolve, reject) => {
    let musicOscs: OscillatorNode[] = [];

    const cleanupAudio = () => {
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
      exportVideos.forEach((v) => {
        try {
          v.pause();
          v.removeAttribute("src");
          v.load();
        } catch {
          // ignore
        }
      });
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

    // Schedule narrator audio clips & SFX cues along real-time playback clock
    let offset = 0;
    const baseAudioTime = audioCtx.currentTime + 0.05;
    project.scenes.forEach((sc, idx) => {
      const sceneDur = Math.max(1, sc.durationSec);
      const buf = decodedBuffers[idx];
      if (buf) {
        const src = audioCtx.createBufferSource();
        src.buffer = buf;
        src.connect(dest);
        src.start(baseAudioTime + offset);
      }

      if (sfxEnabled) {
        const cues = resolveSceneSfxCues(sc, idx, project.scenes.length);
        cues.forEach((cue) => {
          const clampedAt = Math.max(0.01, Math.min(sceneDur - 0.12, cue.atSec));
          scheduleSfxInAudioContext(
            audioCtx,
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
      musicOscs = scheduleAmbientMusicInContext(audioCtx, dest, project.musicMood, baseAudioTime, totalSec);
    }

    const startTime = performance.now();
    let lastActiveVideoUrl: string | null = null;

    const tick = () => {
      const elapsedSec = (performance.now() - startTime) / 1000;
      if (elapsedSec >= totalSec) {
        onProgress(99, "Menyelesaikan file video...");
        setTimeout(() => recorder.stop(), 180);
        return;
      }

      // Find active scene
      let acc = 0;
      let activeIdx = 0;
      let localTime = 0;
      for (let i = 0; i < project.scenes.length; i++) {
        const dur = Math.max(1, project.scenes[i].durationSec);
        if (elapsedSec < acc + dur || i === project.scenes.length - 1) {
          activeIdx = i;
          localTime = Math.min(dur, Math.max(0, elapsedSec - acc));
          break;
        }
        acc += dur;
      }

      const activeScene = project.scenes[activeIdx];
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

      const dur = Math.max(1, activeScene.durationSec);
      const charSpec = resolveCharacterSpec(project);
      renderMotionFrame(ctx, dims.width, dims.height, {
        scene: activeScene,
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
        loadedImages: exportImages,
        loadedVideos: exportVideos,
        photoUrls,
      });

      const pct = Math.min(97, Math.round((elapsedSec / totalSec) * 95) + 5);
      onProgress(pct, `Merender scene ${activeIdx + 1}/${project.scenes.length}...`);
      requestAnimationFrame(tick);
    };

    requestAnimationFrame(tick);
  });
}

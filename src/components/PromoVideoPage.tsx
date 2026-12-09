import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  Film,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
} from "lucide-react";
import { ArrayBufferTarget, Muxer } from "mp4-muxer";
import {
  AmbientMusicSynth,
  base64ToBlob,
  decodeMediaBlobToAudioBuffer,
} from "../engine/audioEngine";
import {
  DEFAULT_PROMO_CONFIG,
  PROMO_DURATION_SEC,
  PROMO_NARRATOR_BEATS,
  PromoNarratorBeat,
  PromoVideoConfig,
  getPromoSfxCues,
  renderPromoVideoFrame,
} from "../engine/promoVideoRenderer";
import { scheduleSfxInAudioContext } from "../engine/sfxEngine";
import { postJson } from "../utils/apiClient";

interface PromoVideoPageProps {
  onBackBeranda: () => void;
}

function schedulePromoAudioTracks(
  audioCtx: BaseAudioContext,
  dest: AudioNode,
  baseAudioTime: number,
  decodedBeats: { beat: PromoNarratorBeat; buffer: AudioBuffer }[],
  musicEnabled: boolean
): OscillatorNode[] {
  const createdOscs: OscillatorNode[] = [];

  // Narrator voice clips
  decodedBeats.forEach(({ beat, buffer }) => {
    const src = audioCtx.createBufferSource();
    src.buffer = buffer;
    src.connect(dest);
    src.start(baseAudioTime + beat.startSec);
  });

  // UI cursor & transition SFX
  getPromoSfxCues().forEach((cue) => {
    scheduleSfxInAudioContext(
      audioCtx,
      dest,
      baseAudioTime + cue.atSec,
      cue.name,
      cue.volume ?? 0.45,
      cue.pitch ?? 1
    );
  });

  // Gentle upbeat synth chord bed
  if (musicEnabled) {
    const chords = [
      [293.66, 369.99, 440.0],
      [329.63, 415.3, 493.88],
      [246.94, 293.66, 369.99],
      [220.0, 277.18, 329.63],
    ];
    const master = audioCtx.createGain();
    master.gain.value = 0.04;
    master.connect(dest);
    let cursor = 0;
    let step = 0;
    while (cursor < PROMO_DURATION_SEC) {
      const notes = chords[step % chords.length];
      const t0 = baseAudioTime + cursor;
      const dur = Math.min(0.75, PROMO_DURATION_SEC - cursor + 0.05);
      notes.forEach((freq) => {
        const osc = audioCtx.createOscillator();
        const filter = audioCtx.createBiquadFilter();
        const gain = audioCtx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(freq, t0);
        filter.type = "lowpass";
        filter.frequency.setValueAtTime(1350, t0);
        gain.gain.setValueAtTime(0.001, t0);
        gain.gain.exponentialRampToValueAtTime(0.32, t0 + 0.08);
        gain.gain.exponentialRampToValueAtTime(0.001, t0 + Math.max(0.15, dur * 0.95));
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(master);
        osc.start(t0);
        osc.stop(t0 + dur);
        createdOscs.push(osc);
      });
      cursor += 0.75;
      step++;
    }
  }

  return createdOscs;
}

export function PromoVideoPage({ onBackBeranda }: PromoVideoPageProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const playStartRef = useRef<number>(0);
  const pausedAtRef = useRef<number>(0);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const musicSynthRef = useRef<AmbientMusicSynth | null>(null);
  const playedBeatIdsRef = useRef<Set<string>>(new Set());
  const playedSfxKeysRef = useRef<Set<string>>(new Set());

  const [config, setConfig] = useState<PromoVideoConfig>(DEFAULT_PROMO_CONFIG);
  const [beats, setBeats] = useState<PromoNarratorBeat[]>(PROMO_NARRATOR_BEATS);
  const [beatAudioUrls, setBeatAudioUrls] = useState<Record<string, string>>({});
  const [ttsEngine, setTtsEngine] = useState<"free" | "chatterbox" | "auto">("free");
  const [isGeneratingVoice, setIsGeneratingVoice] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [musicEnabled, setMusicEnabled] = useState(true);

  const [isExporting, setIsExporting] = useState(false);
  const [exportPct, setExportPct] = useState(0);
  const [exportStatus, setExportStatus] = useState("");
  const [exportError, setExportError] = useState<string | null>(null);
  const [exportedVideo, setExportedVideo] = useState<{
    url: string;
    ext: string;
    sizeMb: string;
  } | null>(null);
  const exportedUrlRef = useRef<string | null>(null);

  const stopPreviewAudio = () => {
    if (musicSynthRef.current) {
      musicSynthRef.current.stop();
      musicSynthRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
  };

  // Draw frame whenever static time/config changes while paused
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    renderPromoVideoFrame(ctx, canvas.width, canvas.height, currentTime, config);
  }, [currentTime, config]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      stopPreviewAudio();
      if (exportedUrlRef.current) {
        URL.revokeObjectURL(exportedUrlRef.current);
        exportedUrlRef.current = null;
      }
    };
  }, []);

  const triggerPreviewBeatAudio = async (beat: PromoNarratorBeat) => {
    const dataUrl = beatAudioUrls[beat.id];
    if (!dataUrl || isMuted) return;
    try {
      const audio = new Audio(dataUrl);
      audio.volume = 0.95;
      await audio.play();
    } catch {
      // ignore autoplay blocks
    }
  };

  const triggerPreviewSfx = (name: ReturnType<typeof getPromoSfxCues>[number]["name"], volume = 0.45, pitch = 1) => {
    if (isMuted) return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    if (!audioCtxRef.current || audioCtxRef.current.state === "closed") {
      audioCtxRef.current = new AudioCtx();
    }
    const ctx = audioCtxRef.current;
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    scheduleSfxInAudioContext(ctx, ctx.destination, ctx.currentTime + 0.01, name, volume, pitch);
  };

  const startPlayback = (fromSec = currentTime >= PROMO_DURATION_SEC - 0.15 ? 0 : currentTime) => {
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    stopPreviewAudio();

    pausedAtRef.current = fromSec;
    playStartRef.current = performance.now() - fromSec * 1000;
    playedBeatIdsRef.current = new Set(
      beats.filter((b) => b.startSec < fromSec - 0.2).map((b) => b.id)
    );
    const sfxCues = getPromoSfxCues();
    playedSfxKeysRef.current = new Set(
      sfxCues
        .map((c, idx) => ({ key: `${idx}-${c.name}`, at: c.atSec }))
        .filter((x) => x.at < fromSec - 0.1)
        .map((x) => x.key)
    );

    if (!isMuted && musicEnabled) {
      const synth = new AmbientMusicSynth();
      synth.start("upbeat");
      musicSynthRef.current = synth;
    }

    setIsPlaying(true);

    const stepLoop = () => {
      const elapsed = (performance.now() - playStartRef.current) / 1000;
      if (elapsed >= PROMO_DURATION_SEC) {
        setCurrentTime(PROMO_DURATION_SEC);
        pausedAtRef.current = PROMO_DURATION_SEC;
        setIsPlaying(false);
        stopPreviewAudio();
        return;
      }

      // Trigger narrator beats at startSec
      beats.forEach((beat) => {
        if (!playedBeatIdsRef.current.has(beat.id) && elapsed >= beat.startSec) {
          playedBeatIdsRef.current.add(beat.id);
          void triggerPreviewBeatAudio(beat);
        }
      });

      // Trigger UI cursor & transition SFX
      sfxCues.forEach((cue, idx) => {
        const key = `${idx}-${cue.name}`;
        if (!playedSfxKeysRef.current.has(key) && elapsed >= cue.atSec) {
          playedSfxKeysRef.current.add(key);
          triggerPreviewSfx(cue.name, cue.volume ?? 0.45, cue.pitch ?? 1);
        }
      });

      setCurrentTime(elapsed);
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext("2d");
      if (canvas && ctx) {
        renderPromoVideoFrame(ctx, canvas.width, canvas.height, elapsed, config);
      }

      rafRef.current = requestAnimationFrame(stepLoop);
    };

    rafRef.current = requestAnimationFrame(stepLoop);
  };

  const pausePlayback = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    stopPreviewAudio();
    pausedAtRef.current = currentTime;
    setIsPlaying(false);
  };

  const handleTogglePlay = () => {
    if (isPlaying) {
      pausePlayback();
    } else {
      startPlayback();
    }
  };

  const handleRestart = () => {
    pausePlayback();
    setCurrentTime(0);
    setTimeout(() => startPlayback(0), 30);
  };

  const handleGenerateNarrator = async () => {
    setVoiceError(null);
    setIsGeneratingVoice(true);
    try {
      const nextAudio: Record<string, string> = {};
      for (const beat of beats) {
        const res = await postJson<{ audioBase64: string; mimeType: string }>("/api/gemini/tts", {
          text: beat.text,
          voiceName: "Kore",
          speakingStyle: "Energetic, clear, persuasive Indonesian promo narrator",
          ttsMode: ttsEngine,
          chatterboxPreset: "tegas",
        });
        if (res.audioBase64) {
          const blob = base64ToBlob(res.audioBase64, res.mimeType || "audio/wav");
          const dataUrl = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result || ""));
            reader.onerror = () => reject(new Error("Gagal membaca audio TTS."));
            reader.readAsDataURL(blob);
          });
          nextAudio[beat.id] = dataUrl;
        }
      }
      setBeatAudioUrls(nextAudio);
    } catch (err) {
      setVoiceError(err instanceof Error ? err.message : "Gagal membuat suara narator.");
    } finally {
      setIsGeneratingVoice(false);
    }
  };

  const handleExport1080p = async () => {
    pausePlayback();
    setExportError(null);
    if (exportedUrlRef.current) {
      URL.revokeObjectURL(exportedUrlRef.current);
      exportedUrlRef.current = null;
    }
    setExportedVideo(null);
    setIsExporting(true);
    setExportPct(2);
    setExportStatus("Menyiapkan kanvas 1080×1920 & audio...");

    const exportCanvas = document.createElement("canvas");
    exportCanvas.width = 1080;
    exportCanvas.height = 1920;
    const ctx = exportCanvas.getContext("2d");

    try {
      if (!ctx) {
        throw new Error("Browser tidak mendukung Canvas 2D untuk ekspor video.");
      }

      // Decode any generated narrator beats upfront
      const decodedBeats: { beat: PromoNarratorBeat; buffer: AudioBuffer }[] = [];
      for (const beat of beats) {
        const url = beatAudioUrls[beat.id];
        if (!url) continue;
        try {
          const blob = await fetch(url).then((r) => r.blob());
          const buf = await decodeMediaBlobToAudioBuffer(blob);
          decodedBeats.push({ beat, buffer: buf });
        } catch {
          // skip unreadable beat buffer
        }
      }

      const FPS = 30;
      const TOTAL_FRAMES = PROMO_DURATION_SEC * FPS;
      const SAMPLE_RATE = 48000;

      // Primary path: deterministic frame-by-frame WebCodecs + mp4-muxer + OfflineAudioContext
      // Immune to tab switching, CPU jitter, or real-time captureStream frame drops.
      let supportedVideoCodec: string | null = null;
      let audioSupported = false;

      if (
        typeof VideoEncoder !== "undefined" &&
        typeof AudioEncoder !== "undefined" &&
        typeof VideoFrame !== "undefined" &&
        typeof AudioData !== "undefined" &&
        typeof OfflineAudioContext !== "undefined"
      ) {
        const videoCandidates = [
          "avc1.4d002a",
          "avc1.64002a",
          "avc1.42002a",
          "avc1.4d0029",
          "avc1.420028",
        ];
        for (const codec of videoCandidates) {
          try {
            const support = await VideoEncoder.isConfigSupported({
              codec,
              width: 1080,
              height: 1920,
              bitrate: 6_000_000,
              framerate: FPS,
            });
            if (support.supported) {
              supportedVideoCodec = codec;
              break;
            }
          } catch {
            // continue checking next profile
          }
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

      let result: { blob: Blob; ext: string };

      if (supportedVideoCodec && audioSupported) {
        setExportPct(5);
        setExportStatus("Mencampur narator, SFX & musik secara presisi...");

        const offlineCtx = new OfflineAudioContext(2, PROMO_DURATION_SEC * SAMPLE_RATE, SAMPLE_RATE);
        schedulePromoAudioTracks(offlineCtx, offlineCtx.destination, 0.02, decodedBeats, musicEnabled);
        const renderedAudio = await offlineCtx.startRendering();

        const target = new ArrayBufferTarget();
        const muxer = new Muxer({
          target,
          video: {
            codec: "avc",
            width: 1080,
            height: 1920,
            frameRate: FPS,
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

        const videoEncoder = new VideoEncoder({
          output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
          error: (err) => {
            encoderErr = err instanceof Error ? err : new Error("VideoEncoder gagal merender frame.");
          },
        });
        videoEncoder.configure({
          codec: supportedVideoCodec,
          width: 1080,
          height: 1920,
          bitrate: 6_000_000,
          framerate: FPS,
        });

        const audioEncoder = new AudioEncoder({
          output: (chunk, meta) => muxer.addAudioChunk(chunk, meta),
          error: (err) => {
            encoderErr = err instanceof Error ? err : new Error("AudioEncoder gagal memproses audio.");
          },
        });
        audioEncoder.configure({
          codec: "mp4a.40.2",
          sampleRate: SAMPLE_RATE,
          numberOfChannels: 2,
          bitrate: 128_000,
        });

        // Encode exact 30.00s stereo audio buffer in 0.5s planar chunks
        setExportPct(10);
        const ch0 = renderedAudio.getChannelData(0);
        const ch1 = renderedAudio.numberOfChannels > 1 ? renderedAudio.getChannelData(1) : ch0;
        const audioChunkFrames = SAMPLE_RATE / 2;
        for (let offset = 0; offset < renderedAudio.length; offset += audioChunkFrames) {
          if (encoderErr) throw encoderErr;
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
        }
        await audioEncoder.flush();

        // Render & encode all 900 frames deterministically (never drops or freezes)
        const frameDurUs = Math.round(1_000_000 / FPS);
        for (let frameIdx = 0; frameIdx < TOTAL_FRAMES; frameIdx++) {
          if (encoderErr) throw encoderErr;

          const tSec = frameIdx / FPS;
          renderPromoVideoFrame(ctx, 1080, 1920, tSec, config);

          const vf = new VideoFrame(exportCanvas, {
            timestamp: Math.round((frameIdx * 1_000_000) / FPS),
            duration: frameDurUs,
          });
          videoEncoder.encode(vf, { keyFrame: frameIdx % (FPS * 2) === 0 });
          vf.close();

          while (videoEncoder.encodeQueueSize > 8) {
            await new Promise((r) => setTimeout(r, 4));
          }

          if (frameIdx % 3 === 0 || frameIdx === TOTAL_FRAMES - 1) {
            const pct = 12 + Math.round(((frameIdx + 1) / TOTAL_FRAMES) * 85);
            setExportPct(Math.min(97, pct));
            setExportStatus(`Merender video demo (${frameIdx + 1}/${TOTAL_FRAMES} frame)...`);
            await new Promise((r) => setTimeout(r, 0));
          }
        }

        setExportPct(99);
        setExportStatus("Menyusun file MP4 1080p...");
        await videoEncoder.flush();
        if (encoderErr) throw encoderErr;
        videoEncoder.close();
        audioEncoder.close();
        muxer.finalize();

        const blob = new Blob([target.buffer], { type: "video/mp4" });
        result = { blob, ext: "mp4" };
      } else {
        // Hardened MediaRecorder fallback for browsers without WebCodecs
        exportCanvas.style.position = "fixed";
        exportCanvas.style.left = "-9999px";
        exportCanvas.style.top = "0";
        exportCanvas.style.opacity = "0.001";
        exportCanvas.style.pointerEvents = "none";
        document.body.appendChild(exportCanvas);

        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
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

        const videoStream = exportCanvas.captureStream(30);
        const videoTrack = videoStream.getVideoTracks()[0] as
          | (MediaStreamTrack & { requestFrame?: () => void })
          | undefined;
        const combined = new MediaStream([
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
          combined,
          chosenMime ? { mimeType: chosenMime, videoBitsPerSecond: 6_500_000 } : undefined
        );
        const chunks: BlobPart[] = [];
        recorder.ondataavailable = (e) => {
          if (e.data && e.data.size > 0) chunks.push(e.data);
        };

        let musicOscs: OscillatorNode[] = [];
        let timerId: number | null = null;

        const cleanup = () => {
          if (timerId !== null) window.clearInterval(timerId);
          try {
            silentOsc.stop();
          } catch {
            // ignore
          }
          musicOscs.forEach((o) => {
            try {
              o.stop();
            } catch {
              // ignore
            }
          });
          audioCtx.close().catch(() => {});
          exportCanvas.remove();
        };

        result = await new Promise<{ blob: Blob; ext: string }>((resolve, reject) => {
          recorder.onerror = () => {
            cleanup();
            reject(new Error("Perekaman video gagal di browser ini."));
          };
          recorder.onstop = () => {
            cleanup();
            const blob = new Blob(chunks, { type: chosenMime || "video/webm" });
            resolve({ blob, ext });
          };

          recorder.start(250);
          const baseAudioTime = audioCtx.currentTime + 0.05;
          musicOscs = schedulePromoAudioTracks(
            audioCtx,
            dest,
            baseAudioTime,
            decodedBeats,
            musicEnabled
          );

          const startMs = performance.now();
          let stopping = false;
          timerId = window.setInterval(() => {
            if (stopping) return;
            const elapsed = (performance.now() - startMs) / 1000;
            if (elapsed >= PROMO_DURATION_SEC) {
              stopping = true;
              if (timerId !== null) window.clearInterval(timerId);
              setExportPct(99);
              setExportStatus("Menyelesaikan file video 1080p...");
              setTimeout(() => recorder.stop(), 180);
              return;
            }
            renderPromoVideoFrame(ctx, 1080, 1920, elapsed, config);
            videoTrack?.requestFrame?.();
            setExportPct(Math.min(97, Math.round((elapsed / PROMO_DURATION_SEC) * 95) + 4));
            setExportStatus(
              `Merekam video demo (${Math.floor(elapsed)}/${PROMO_DURATION_SEC} dtk)...`
            );
          }, 33);
        });
      }

      const url = URL.createObjectURL(result.blob);
      exportedUrlRef.current = url;
      const sizeMb = (result.blob.size / (1024 * 1024)).toFixed(1);
      setExportedVideo({ url, ext: result.ext, sizeMb });
      setExportPct(100);
      setExportStatus("Video promosi 1080p selesai dirender!");
    } catch (err) {
      setExportError(err instanceof Error ? err.message : "Gagal mengekspor video promosi.");
    } finally {
      exportCanvas.remove();
      setIsExporting(false);
    }
  };

  const hasAllVoices = beats.every((b) => Boolean(beatAudioUrls[b.id]));

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
        <div>
          <p className="text-xs font-extrabold tracking-wide text-[#00f0ff]">
            Generator Video Promosi · 9:16 Full HD 1080p
          </p>
          <h1 className="mt-1 font-[var(--font-display)] text-2xl font-extrabold text-[#f1f5f9] sm:text-3xl">
            Video Demo Animasi Galore Motion
          </h1>
          <p className="mt-1 text-sm text-[#94a3b8]">
            Simulasi rekam layar otomatis Step 1 → Step 4 lengkap dengan kursor, ketikan otomatis,
            efek suara UI, musik, dan narator Indonesia siap upload ke TikTok, Reels & Lynk.id.
          </p>
        </div>
        <button
          type="button"
          onClick={onBackBeranda}
          className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-[#141c31] px-4 py-2 text-xs font-extrabold text-[#f1f5f9] transition hover:border-[#00f0ff] hover:text-[#00f0ff]"
        >
          <ArrowLeft className="h-4 w-4" />
          Kembali ke Beranda
        </button>
      </div>

      <div className="grid gap-8 lg:grid-cols-[400px_1fr] lg:items-start">
        {/* Left: 9:16 Live Animated Canvas Player */}
        <div className="galore-card space-y-4 p-4 sm:p-5">
          <div className="relative mx-auto aspect-[9/16] w-full max-w-[340px] overflow-hidden rounded-2xl border border-[#00f0ff]/40 bg-[#05070e] shadow-[0_0_32px_rgba(0,240,255,0.18)]">
            <canvas
              ref={canvasRef}
              width={540}
              height={960}
              className="h-full w-full object-contain"
            />
          </div>

          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleTogglePlay}
                className="galore-btn flex flex-1 items-center justify-center gap-2 rounded-xl border-[#00f0ff]/75 bg-[#00f0ff] px-4 py-2.5 text-xs font-extrabold text-[#060913]"
              >
                {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                {isPlaying ? "Jeda Demo" : currentTime > 0 && currentTime < PROMO_DURATION_SEC ? "Lanjut Putar" : "Putar Video Demo"}
              </button>
              <button
                type="button"
                onClick={handleRestart}
                title="Ulangi dari awal"
                className="rounded-xl border border-white/20 bg-[#141c31] p-2.5 text-[#f1f5f9] transition hover:border-[#00f0ff]"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  const next = !isMuted;
                  setIsMuted(next);
                  if (next) stopPreviewAudio();
                }}
                title={isMuted ? "Nyalakan suara" : "Bisukan suara"}
                className="rounded-xl border border-white/20 bg-[#141c31] p-2.5 text-[#f1f5f9] transition hover:border-[#00f0ff]"
              >
                {isMuted ? <VolumeX className="h-4 w-4 text-[#ff8ac2]" /> : <Volume2 className="h-4 w-4 text-[#22ff88]" />}
              </button>
            </div>

            <div className="space-y-1">
              <input
                type="range"
                min={0}
                max={PROMO_DURATION_SEC}
                step={0.1}
                value={currentTime}
                onChange={(e) => {
                  pausePlayback();
                  setCurrentTime(Number(e.target.value));
                }}
                className="w-full accent-[#00f0ff]"
              />
              <div className="flex justify-between text-[11px] font-bold text-[#94a3b8] tabular-nums">
                <span>{currentTime.toFixed(1)} dtk</span>
                <span>{PROMO_DURATION_SEC}.0 dtk</span>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Narrator Generator, Copy Tweaks, and 1-Click 1080p Export */}
        <div className="space-y-5">
          {/* Step A: Narrator Voiceover */}
          <div className="galore-card space-y-4 p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-[var(--font-display)] text-lg font-extrabold text-[#f1f5f9]">
                  1. Suara Narator Indonesia & Musik
                </h2>
                <p className="text-xs text-[#94a3b8]">
                  Isi suara narator otomatis ke dalam video (efek klik kursor & musik sudah terpasang).
                </p>
              </div>
              <span className="text-xs font-extrabold text-[#22ff88]">
                {hasAllVoices ? "5/5 Suara Narator Siap" : `${Object.keys(beatAudioUrls).length}/5 Terisi`}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <select
                value={ttsEngine}
                onChange={(e) => setTtsEngine(e.target.value as "free" | "chatterbox" | "auto")}
                className="rounded-xl border border-white/15 bg-[#070912] px-3 py-2.5 text-xs font-bold text-[#f1f5f9] focus:border-[#00f0ff] focus:outline-none"
              >
                <option value="free">Suara Indonesia Cepat (Gratis, Tanpa Kuota)</option>
                <option value="chatterbox">Chatterbox Indonesia (Ekspresif)</option>
                <option value="auto">Gemini TTS / Otomatis</option>
              </select>

              <button
                type="button"
                disabled={isGeneratingVoice}
                onClick={handleGenerateNarrator}
                className="galore-btn inline-flex items-center gap-2 rounded-xl border-[#22ff88]/70 bg-[#22ff88] px-4 py-2.5 text-xs font-extrabold text-[#060913] disabled:opacity-50"
              >
                {isGeneratingVoice ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                {isGeneratingVoice ? "Membuat 5 Klip Suara..." : hasAllVoices ? "Buat Ulang Suara Narator" : "Buat Suara Narator AI"}
              </button>

              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-[#cbd5e1]">
                <input
                  type="checkbox"
                  checked={musicEnabled}
                  onChange={(e) => setMusicEnabled(e.target.checked)}
                  className="h-4 w-4 rounded accent-[#00f0ff]"
                />
                Musik Latar Upbeat
              </label>
            </div>

            {voiceError && (
              <div className="rounded-xl border border-[#ff2e93]/55 bg-[#2a0c1d] px-3.5 py-2.5 text-xs font-bold text-[#ff8ac2]">
                {voiceError}
              </div>
            )}

            <div className="space-y-2.5 border-t border-white/10 pt-3">
              {beats.map((b) => (
                <div key={b.id} className="space-y-1">
                  <div className="flex items-center justify-between text-[11px] font-bold">
                    <span className="text-[#00f0ff]">{b.label}</span>
                    {beatAudioUrls[b.id] && (
                      <span className="text-[#22ff88]">Audio Siap ♪</span>
                    )}
                  </div>
                  <input
                    type="text"
                    value={b.text}
                    onChange={(e) =>
                      setBeats((prev) =>
                        prev.map((x) => (x.id === b.id ? { ...x, text: e.target.value } : x))
                      )
                    }
                    className="w-full rounded-xl border border-white/15 bg-[#070912] px-3 py-2 text-xs text-[#f1f5f9] focus:border-[#00f0ff] focus:outline-none"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Step B: Customize Screen Text */}
          <div className="galore-card space-y-3 p-5">
            <h2 className="font-[var(--font-display)] text-lg font-extrabold text-[#f1f5f9]">
              2. Teks di Layar Video
            </h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold text-[#cbd5e1]">Judul Hook Pembuka</label>
                <input
                  type="text"
                  value={config.hookTitle}
                  onChange={(e) => setConfig({ ...config, hookTitle: e.target.value })}
                  className="w-full rounded-xl border border-white/15 bg-[#070912] px-3 py-2 text-xs text-[#f1f5f9] focus:border-[#00f0ff] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-[#cbd5e1]">Topik yang Diketik Otomatis</label>
                <input
                  type="text"
                  value={config.typedTopic}
                  onChange={(e) => setConfig({ ...config, typedTopic: e.target.value })}
                  className="w-full rounded-xl border border-white/15 bg-[#070912] px-3 py-2 text-xs text-[#f1f5f9] focus:border-[#00f0ff] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-[#cbd5e1]">Domain Website</label>
                <input
                  type="text"
                  value={config.brandDomain}
                  onChange={(e) => setConfig({ ...config, brandDomain: e.target.value })}
                  className="w-full rounded-xl border border-white/15 bg-[#070912] px-3 py-2 text-xs text-[#f1f5f9] focus:border-[#00f0ff] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-[#cbd5e1]">Link CTA (Lynk.id)</label>
                <input
                  type="text"
                  value={config.ctaLink}
                  onChange={(e) => setConfig({ ...config, ctaLink: e.target.value })}
                  className="w-full rounded-xl border border-white/15 bg-[#070912] px-3 py-2 text-xs text-[#f1f5f9] focus:border-[#00f0ff] focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Step C: Export 1080p Promo Video */}
          <div className="galore-card space-y-4 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-[var(--font-display)] text-lg font-extrabold text-[#f1f5f9]">
                  3. Download Video Promosi 1080p
                </h2>
                <p className="text-xs text-[#94a3b8]">
                  Render langsung menjadi file video vertikal 1080×1920 siap upload ke TikTok, Reels, Shorts, & Lynk.id.
                </p>
              </div>
              <span className="font-mono text-xs font-bold text-[#00f0ff]">1080 × 1920 · 30s</span>
            </div>

            {exportError && (
              <div className="rounded-xl border border-[#ff2e93]/55 bg-[#2a0c1d] px-3.5 py-2.5 text-xs font-bold text-[#ff8ac2]">
                {exportError}
              </div>
            )}

            <button
              type="button"
              disabled={isExporting}
              onClick={handleExport1080p}
              className="galore-btn flex w-full items-center justify-center gap-2 rounded-xl border-[#00f0ff]/75 bg-[#00f0ff] px-5 py-3.5 text-sm font-extrabold text-[#060913] shadow-[0_0_22px_rgba(0,240,255,0.4)] disabled:opacity-55"
            >
              {isExporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Film className="h-4 w-4" />}
              {isExporting ? exportStatus || `Merender (${exportPct}%)...` : "Render & Download Video Promosi 1080p"}
            </button>

            {isExporting && (
              <div className="space-y-1.5">
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#070912]">
                  <div
                    className="h-full rounded-full bg-[#00f0ff] transition-all duration-200"
                    style={{ width: `${exportPct}%` }}
                  />
                </div>
                <p className="text-right text-[11px] font-bold text-[#94a3b8] tabular-nums">
                  {exportPct}% · Render presisi 1080p Full HD (30 fps)
                </p>
              </div>
            )}

            {exportedVideo && (
              <div className="space-y-3 rounded-2xl border border-[#22ff88]/50 bg-[#091c16] p-4">
                <div className="flex items-center justify-between gap-2 text-xs font-extrabold text-[#22ff88]">
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="h-4 w-4" />
                    Video Promosi 1080p Siap!
                  </span>
                  <span className="font-mono">{exportedVideo.sizeMb} MB · .{exportedVideo.ext}</span>
                </div>
                <video
                  src={exportedVideo.url}
                  controls
                  className="mx-auto max-h-80 rounded-xl border border-white/15 bg-black"
                />
                <a
                  href={exportedVideo.url}
                  download={`promo-galoremotion-1080p.${exportedVideo.ext}`}
                  className="galore-btn flex w-full items-center justify-center gap-2 rounded-xl border-[#22ff88]/70 bg-[#22ff88] px-4 py-3 text-xs font-extrabold text-[#060913]"
                >
                  <Download className="h-4 w-4" />
                  Simpan Video (.{exportedVideo.ext})
                </a>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

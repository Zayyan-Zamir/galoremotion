import { ChangeEvent, DragEvent, useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  AudioLines,
  Check,
  FileAudio,
  Loader2,
  Palette,
  Pause,
  Play,
  RotateCcw,
  Scissors,
  Sparkles,
  Upload,
  User,
} from "lucide-react";
import { ASPECT_RATIO_DIMENSIONS, formatDurationLabel, ResolvedCharacterSpec } from "../data/presets";
import {
  decodeMediaBlobToAudioBuffer,
  encodeAudioBufferToCompactWavBase64,
  findSilenceCutSec,
  segmentAudioBufferAtPauses,
  sliceAudioBufferToWavDataUrl,
} from "../engine/audioEngine";
import {
  AspectRatio,
  CameraMotion,
  Illustration2dId,
  MotionPreset,
  MotionProject,
  SceneItem,
  SceneMood,
  VideoSeoMetadata,
  VisualStyle,
} from "../types/motion";
import { getJson, postJson } from "../utils/apiClient";
import { CharacterThumbCanvas } from "./CharacterPickerModal";

type CutPace = "cepat" | "normal" | "santai";

interface TranscribeSceneResponse {
  startSec: number;
  endSec: number;
  headline: string;
  narasi: string;
  emphasis: string;
  visualAction: string;
  camera: string;
  motionPreset: string;
  illustration2d: string;
  sceneMood: SceneMood;
  statValue?: string;
  statLabel?: string;
  bullets?: string[];
}

interface TranscribeApiResponse {
  suggestedTitle?: string;
  transcript?: string;
  syncedPerClip?: boolean;
  seo?: VideoSeoMetadata;
  scenes?: TranscribeSceneResponse[];
}

interface AudioToScenesPanelProps {
  project: MotionProject;
  activeStyle: VisualStyle;
  resolvedCharacter: ResolvedCharacterSpec;
  onUpdateProject: (patch: Partial<MotionProject>) => void;
  onOpenStylePicker: () => void;
  onOpenCharacterPicker: () => void;
  onGoScript: () => void;
  onJumpAnimation: () => void;
}

const MAX_CLIP_SEC = 180;

const PACE_OPTIONS: { id: CutPace; label: string; desc: string }[] = [
  { id: "cepat", label: "Cepat", desc: "3–4 dtk · Reels/TikTok" },
  { id: "normal", label: "Normal", desc: "4–6 dtk · Umum" },
  { id: "santai", label: "Santai", desc: "6–8 dtk · Dakwah/Podcast" },
];

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, "0")}`;
}

export function AudioToScenesPanel({
  project,
  activeStyle,
  resolvedCharacter,
  onUpdateProject,
  onOpenStylePicker,
  onOpenCharacterPicker,
  onGoScript,
  onJumpAnimation,
}: AudioToScenesPanelProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const sceneAudioRef = useRef<HTMLAudioElement | null>(null);
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);

  const [isDragging, setIsDragging] = useState(false);
  const [isDecoding, setIsDecoding] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progressLabel, setProgressLabel] = useState("");
  const [error, setError] = useState<string | null>(null);

  const [fileName, setFileName] = useState("");
  const [audioBuffer, setAudioBuffer] = useState<AudioBuffer | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewPlaying, setPreviewPlaying] = useState(false);
  const [trimStart, setTrimStart] = useState(0);
  const [trimEnd, setTrimEnd] = useState(0);

  const [pace, setPace] = useState<CutPace>("santai");
  const [contextNote, setContextNote] = useState("");
  const [generatedScenes, setGeneratedScenes] = useState<SceneItem[]>([]);
  const [playingSceneId, setPlayingSceneId] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      sceneAudioRef.current?.pause();
    };
  }, [previewUrl]);

  const stopAllAudio = () => {
    if (previewAudioRef.current) {
      previewAudioRef.current.pause();
    }
    setPreviewPlaying(false);
    if (sceneAudioRef.current) {
      sceneAudioRef.current.pause();
    }
    setPlayingSceneId(null);
  };

  const handleLoadFile = async (file: File) => {
    stopAllAudio();
    setError(null);
    setGeneratedScenes([]);
    setIsDecoding(true);
    try {
      const buffer = await decodeMediaBlobToAudioBuffer(file);
      if (buffer.duration < 2) {
        throw new Error("Durasi audio terlalu pendek (minimal 2 detik).");
      }
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      const nextUrl = URL.createObjectURL(file);
      setPreviewUrl(nextUrl);
      setAudioBuffer(buffer);
      setFileName(file.name);
      setTrimStart(0);
      setTrimEnd(Math.min(buffer.duration, MAX_CLIP_SEC));
    } catch (err) {
      setAudioBuffer(null);
      setFileName("");
      setError(
        err instanceof Error
          ? err.message
          : "Gagal membaca file audio/video. Gunakan format .mp3, .wav, .m4a, atau .mp4."
      );
    } finally {
      setIsDecoding(false);
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) void handleLoadFile(file);
    e.target.value = "";
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void handleLoadFile(file);
  };

  const toggleTrimPreview = () => {
    const audio = previewAudioRef.current;
    if (!audio || !previewUrl) return;
    if (previewPlaying) {
      audio.pause();
      setPreviewPlaying(false);
      return;
    }
    stopAllAudio();
    try {
      audio.currentTime = trimStart;
      void audio.play();
      setPreviewPlaying(true);
    } catch {
      setPreviewPlaying(false);
    }
  };

  const handleTrimTimeUpdate = () => {
    const audio = previewAudioRef.current;
    if (!audio) return;
    if (audio.currentTime >= trimEnd) {
      audio.pause();
      setPreviewPlaying(false);
    }
  };

  const selectedDur = Math.max(0, trimEnd - trimStart);
  const clipTooLong = selectedDur > MAX_CLIP_SEC + 0.5;

  const handleTranscribeAndBuild = async () => {
    if (!audioBuffer) return;
    if (selectedDur < 2) {
      setError("Pilih potongan audio minimal 2 detik.");
      return;
    }
    if (clipTooLong) {
      setError(`Maksimal ${MAX_CLIP_SEC / 60} menit per proses. Geser slider potong agar lebih pendek.`);
      return;
    }

    stopAllAudio();
    setError(null);
    setIsProcessing(true);
    setProgressLabel("Mengompres audio agar proses cepat...");

    try {
      setProgressLabel("Mendeteksi jeda napas di gelombang suara...");
      const plannedSegments = segmentAudioBufferAtPauses(audioBuffer, trimStart, trimEnd, pace);

      // 12kHz mono keeps 100% speech clarity (up to 6kHz) while cutting 3-min upload size ~25%
      const compact = encodeAudioBufferToCompactWavBase64(audioBuffer, trimStart, trimEnd, 12000);
      if (compact.base64.length > 13_500_000) {
        throw new Error("Ukuran audio masih terlalu besar. Persingkat potongan durasi lalu coba lagi.");
      }

      setProgressLabel(`Mengunggah audio (${plannedSegments.length} potongan pas jeda napas)...`);
      const startRes = await postJson<{ jobId: string; status: string; progressText?: string }>(
        "/api/gemini/transcribe/start",
        {
          audioBase64: compact.base64,
          mimeType: compact.mimeType,
          durationSec: compact.durationSec,
          pace,
          segments: plannedSegments,
          contextNote: contextNote.trim(),
          goal: project.goal || "Motivasi & Refleksi",
          styleName: activeStyle.name,
          styleTagline: activeStyle.tagline,
          characterMode: resolvedCharacter.mode,
          characterName: resolvedCharacter.name,
        }
      );

      if (!startRes.jobId) {
        throw new Error("Server gagal memulai proses transkrip.");
      }

      const pollStartMs = Date.now();
      const MAX_POLL_MS = 5 * 60 * 1000;
      let res: TranscribeApiResponse | null = null;
      let transientPollErrors = 0;

      while (Date.now() - pollStartMs < MAX_POLL_MS) {
        await new Promise((r) => setTimeout(r, 2000));
        const elapsedSec = Math.round((Date.now() - pollStartMs) / 1000);
        try {
          const poll = await getJson<{
            status: "running" | "done" | "error";
            progressText?: string;
            result?: TranscribeApiResponse;
            error?: string;
          }>(`/api/gemini/transcribe-job/${encodeURIComponent(startRes.jobId)}`);
          transientPollErrors = 0;

          if (poll.status === "done" && poll.result) {
            res = poll.result;
            break;
          }
          if (poll.status === "error") {
            throw new Error(poll.error || "Gagal mentranskrip audio.");
          }
          setProgressLabel(`${poll.progressText || "Memproses audio..."} (${formatClock(elapsedSec)})`);
        } catch (pollErr) {
          const msg = pollErr instanceof Error ? pollErr.message : String(pollErr);
          const isTransient =
            msg.includes("Gagal terhubung ke server") ||
            msg.includes("timeout gateway") ||
            msg.includes("status 502") ||
            msg.includes("status 503");
          if (isTransient && transientPollErrors < 4) {
            transientPollErrors++;
            setProgressLabel(`Menghubungkan ulang ke server... (${formatClock(elapsedSec)})`);
            continue;
          }
          throw pollErr;
        }
      }

      if (!res) {
        throw new Error("Proses transkrip melebihi 5 menit. Coba potong durasi lebih pendek (1–2 menit).");
      }

      const rawScenes = Array.isArray(res.scenes) ? res.scenes : [];
      if (rawScenes.length === 0) {
        throw new Error("Tidak ada scene yang dihasilkan dari audio ini.");
      }

      setProgressLabel("Memotong audio asli sesuai naskah yang terkunci...");

      // Use exact locked boundaries when server transcribed per-clip (zero drift!)
      const absStart = trimStart;
      const absEnd = trimEnd;
      const boundaries: number[] = [absStart];

      if (res.syncedPerClip && rawScenes.length === plannedSegments.length) {
        for (let i = 0; i < plannedSegments.length - 1; i++) {
          boundaries.push(Math.min(absEnd, absStart + plannedSegments[i].endSec));
        }
      } else {
        for (let i = 0; i < rawScenes.length - 1; i++) {
          const approxAbs = absStart + rawScenes[i].endSec;
          const prevCut = boundaries[i];
          const minAllowed = prevCut + 1.2;
          const remainingCount = rawScenes.length - 1 - i;
          const maxAllowed = absEnd - remainingCount * 1.2;
          if (maxAllowed <= minAllowed) {
            boundaries.push(Math.min(absEnd, minAllowed));
          } else {
            const snapped = findSilenceCutSec(audioBuffer, approxAbs, minAllowed, maxAllowed);
            boundaries.push(snapped);
          }
        }
      }
      boundaries.push(absEnd);

      const builtScenes: SceneItem[] = [];
      for (let i = 0; i < rawScenes.length; i++) {
        const sc = rawScenes[i];
        const segStart = boundaries[i];
        const segEnd = boundaries[i + 1];
        const exactDur = Math.max(1.0, Math.round((segEnd - segStart) * 100) / 100);
        const { dataUrl, durationSec } = await sliceAudioBufferToWavDataUrl(
          audioBuffer,
          segStart,
          segEnd
        );

        builtScenes.push({
          id: `sc-aud-${Date.now()}-${i}`,
          headline: sc.headline || `Scene ${i + 1}`,
          narasi: sc.narasi || "",
          visualCue: "",
          visualAction: sc.visualAction || "",
          emphasis: sc.emphasis || "",
          camera: (sc.camera as CameraMotion) || "push",
          motionPreset: (sc.motionPreset as MotionPreset) || "kinetic_type",
          illustration2d: (sc.illustration2d as Illustration2dId) || "auto",
          sceneMood: sc.sceneMood || "paper",
          statValue: sc.statValue || "",
          statLabel: sc.statLabel || "",
          bullets: Array.isArray(sc.bullets) ? sc.bullets : [],
          photoIndex: -1,
          durationSec: exactDur || durationSec,
          audioDataUrl: dataUrl,
          audioSource: "upload",
        });
      }

      const cleanTitle =
        res.suggestedTitle?.trim() ||
        fileName.replace(/\.[^/.]+$/, "").slice(0, 48) ||
        project.title;

      const patch: Partial<MotionProject> = {
        title: cleanTitle,
        topic: contextNote.trim() || cleanTitle,
        scenes: builtScenes,
        sceneCount: builtScenes.length,
        durationPreset: formatDurationLabel(Math.round(selectedDur)),
        ...(res.seo ? { seo: res.seo } : {}),
      };

      onUpdateProject(patch);
      setGeneratedScenes(builtScenes);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mentranskrip audio.");
    } finally {
      setIsProcessing(false);
      setProgressLabel("");
    }
  };

  const updateGeneratedScene = (id: string, patch: Partial<SceneItem>) => {
    setGeneratedScenes((prev) => {
      const next = prev.map((sc) => (sc.id === id ? { ...sc, ...patch } : sc));
      onUpdateProject({ scenes: next });
      return next;
    });
  };

  const togglePlayScene = (sc: SceneItem) => {
    if (!sc.audioDataUrl) return;
    if (playingSceneId === sc.id) {
      sceneAudioRef.current?.pause();
      setPlayingSceneId(null);
      return;
    }
    stopAllAudio();
    const audio = new Audio(sc.audioDataUrl);
    sceneAudioRef.current = audio;
    setPlayingSceneId(sc.id);
    audio.onended = () => setPlayingSceneId(null);
    audio.onerror = () => setPlayingSceneId(null);
    void audio.play().catch(() => setPlayingSceneId(null));
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h2 className="font-[var(--font-display)] text-lg font-extrabold text-[#f1f5f9] sm:text-xl">
            Upload Audio Dakwah, Podcast, atau Voiceover
          </h2>
          <p className="text-xs leading-relaxed text-[#94a3b8] sm:text-sm">
            Suara asli kamu langsung ditranskrip AI, dipotong pas di jeda napas, dibuatkan subtitle & arahan visual, lalu siap lanjut ke Tab Animasi.
          </p>
        </div>
        {audioBuffer && (
          <button
            type="button"
            onClick={() => {
              stopAllAudio();
              setAudioBuffer(null);
              setFileName("");
              setGeneratedScenes([]);
              setError(null);
              if (previewUrl) {
                URL.revokeObjectURL(previewUrl);
                setPreviewUrl(null);
              }
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-[#141c31] px-3 py-1.5 text-xs font-bold text-[#cbd5e1] transition hover:border-[#00f0ff] hover:text-[#00f0ff]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Ganti Audio
          </button>
        )}
      </div>

      {/* Dropzone */}
      {!audioBuffer && (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              fileInputRef.current?.click();
            }
          }}
          className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-5 py-10 text-center transition sm:py-12 ${
            isDragging
              ? "border-[#22ff88] bg-[#22ff88]/10"
              : "border-[#00f0ff]/40 bg-[#070912] hover:border-[#00f0ff] hover:bg-[#0c162b]"
          }`}
        >
          {isDecoding ? (
            <>
              <Loader2 className="h-8 w-8 animate-spin text-[#00f0ff]" />
              <p className="mt-3 text-sm font-extrabold text-[#f1f5f9]">Membaca file audio...</p>
            </>
          ) : (
            <>
              <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-[#00f0ff]/40 bg-[#00f0ff]/10 text-[#00f0ff]">
                <Upload className="h-6 w-6" />
              </span>
              <p className="mt-3 font-[var(--font-display)] text-sm font-extrabold text-[#f1f5f9] sm:text-base">
                Pilih atau seret file audio / video ke sini
              </p>
              <p className="mt-1 text-xs text-[#94a3b8]">
                Mendukung <strong className="text-[#cbd5e1]">.mp3, .wav, .m4a, .ogg, .flac, .mp4</strong> · suara dari video otomatis diekstrak
              </p>
              <span className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#00f0ff] px-4 py-2 text-xs font-extrabold text-[#060913]">
                <FileAudio className="h-3.5 w-3.5" />
                Pilih File Audio
              </span>
            </>
          )}
          <input
            ref={fileInputRef}
            type="file"
            accept="audio/*,video/mp4,video/webm,video/quicktime,.mp3,.wav,.m4a,.ogg,.aac,.flac,.mp4"
            onChange={handleFileChange}
            className="hidden"
          />
        </div>
      )}

      {/* Loaded Audio Trim & Options */}
      {audioBuffer && (
        <div className="space-y-4">
          {/* File card + Trim range */}
          <div className="rounded-2xl border border-[#22ff88]/40 bg-[#070912] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#22ff88]/15 text-[#22ff88]">
                  <AudioLines className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-xs font-extrabold text-[#f1f5f9] sm:text-sm">{fileName}</p>
                  <p className="text-[11px] font-semibold text-[#94a3b8] tabular-nums">
                    Total {formatClock(audioBuffer.duration)} · Dipakai:{" "}
                    <span className={clipTooLong ? "text-[#ff8ac2]" : "text-[#22ff88]"}>
                      {formatClock(selectedDur)} ({selectedDur.toFixed(1)} dtk)
                    </span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={toggleTrimPreview}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#22ff88]/50 bg-[#141c31] px-3 py-1.5 text-xs font-extrabold text-[#22ff88] transition hover:bg-[#22ff88] hover:text-[#060913]"
              >
                {previewPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                {previewPlaying ? "Stop" : "Dengar Potongan"}
              </button>
            </div>

            {previewUrl && (
              <audio
                ref={previewAudioRef}
                src={previewUrl}
                onTimeUpdate={handleTrimTimeUpdate}
                onEnded={() => setPreviewPlaying(false)}
                className="hidden"
              />
            )}

            <div className="grid gap-3 pt-1 sm:grid-cols-2">
              <label className="space-y-1">
                <div className="flex items-center justify-between text-[11px] font-bold text-[#94a3b8]">
                  <span className="inline-flex items-center gap-1">
                    <Scissors className="h-3 w-3 text-[#00f0ff]" />
                    Mulai
                  </span>
                  <span className="font-mono text-[#00f0ff] tabular-nums">{formatClock(trimStart)}</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={Math.max(0, audioBuffer.duration - 2)}
                  step={0.5}
                  value={trimStart}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    setTrimStart(v);
                    if (trimEnd < v + 2) setTrimEnd(Math.min(audioBuffer.duration, v + 2));
                    if (trimEnd - v > MAX_CLIP_SEC) setTrimEnd(Math.min(audioBuffer.duration, v + MAX_CLIP_SEC));
                  }}
                  className="w-full accent-[#00f0ff]"
                />
              </label>

              <label className="space-y-1">
                <div className="flex items-center justify-between text-[11px] font-bold text-[#94a3b8]">
                  <span>Akhir (maks 3 menit/proses)</span>
                  <span className="font-mono text-[#22ff88] tabular-nums">{formatClock(trimEnd)}</span>
                </div>
                <input
                  type="range"
                  min={Math.min(audioBuffer.duration, trimStart + 2)}
                  max={audioBuffer.duration}
                  step={0.5}
                  value={trimEnd}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    setTrimEnd(v);
                    if (v - trimStart > MAX_CLIP_SEC) setTrimStart(Math.max(0, v - MAX_CLIP_SEC));
                  }}
                  className="w-full accent-[#22ff88]"
                />
              </label>
            </div>
          </div>

          {/* Pace + Context */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <p className="text-xs font-extrabold text-[#cbd5e1]">Ritme Potongan Scene</p>
              <div className="grid grid-cols-3 gap-2">
                {PACE_OPTIONS.map((opt) => {
                  const active = pace === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setPace(opt.id)}
                      className={`rounded-xl border px-2 py-2 text-left transition ${
                        active
                          ? "border-[#00f0ff] bg-[#00f0ff]/15 text-[#00f0ff]"
                          : "border-white/15 bg-[#070912] text-[#94a3b8] hover:border-white/30 hover:text-[#f1f5f9]"
                      }`}
                    >
                      <p className="text-xs font-extrabold">{opt.label}</p>
                      <p className="mt-0.5 text-[10px] opacity-80">{opt.desc}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="space-y-2">
              <span className="block text-xs font-extrabold text-[#cbd5e1]">
                Konteks Singkat <span className="font-semibold text-[#64748b]">(opsional)</span>
              </span>
              <input
                type="text"
                value={contextNote}
                onChange={(e) => setContextNote(e.target.value)}
                placeholder="Mis. potongan kajian sabar, podcast bisnis, dll."
                className="w-full rounded-xl border border-white/15 bg-[#070912] px-3.5 py-2.5 text-xs text-[#f1f5f9] placeholder:text-[#475569] focus:border-[#00f0ff] focus:outline-none sm:text-sm"
              />
            </label>
          </div>

          {/* Quick Style, Character & Ratio bar */}
          <div className="grid gap-3 sm:grid-cols-3">
            <button
              type="button"
              onClick={onOpenStylePicker}
              className="flex items-center justify-between gap-2 rounded-xl border border-white/15 bg-[#070912] px-3 py-2.5 text-left transition hover:border-[#00f0ff]"
            >
              <div className="flex min-w-0 items-center gap-2">
                <Palette className="h-4 w-4 shrink-0 text-[#00f0ff]" />
                <div className="min-w-0">
                  <p className="text-[10px] font-bold text-[#94a3b8]">Gaya Visual</p>
                  <p className="truncate text-xs font-extrabold text-[#f1f5f9]">{activeStyle.name}</p>
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={onOpenCharacterPicker}
              className="flex items-center justify-between gap-2 rounded-xl border border-white/15 bg-[#070912] px-3 py-2.5 text-left transition hover:border-[#00f0ff]"
            >
              <div className="flex min-w-0 items-center gap-2">
                {resolvedCharacter.preset ? (
                  <CharacterThumbCanvas
                    character={resolvedCharacter.preset}
                    width={48}
                    height={48}
                    className="h-7 w-7 shrink-0 rounded-lg border border-white/20 object-cover"
                  />
                ) : (
                  <User className="h-4 w-4 shrink-0 text-[#facc15]" />
                )}
                <div className="min-w-0">
                  <p className="text-[10px] font-bold text-[#94a3b8]">Karakter</p>
                  <p className="truncate text-xs font-extrabold text-[#f1f5f9]">{resolvedCharacter.name}</p>
                </div>
              </div>
            </button>

            <div className="flex items-center justify-between gap-1.5 rounded-xl border border-white/15 bg-[#070912] px-2.5 py-1.5">
              {(["9:16", "16:9", "1:1", "3:4"] as AspectRatio[]).map((ratio) => {
                const active = project.aspectRatio === ratio;
                return (
                  <button
                    key={ratio}
                    type="button"
                    title={ASPECT_RATIO_DIMENSIONS[ratio].platform}
                    onClick={() => onUpdateProject({ aspectRatio: ratio })}
                    className={`flex-1 rounded-lg py-1.5 text-[11px] font-extrabold transition ${
                      active
                        ? "bg-[#00f0ff] text-[#060913]"
                        : "text-[#94a3b8] hover:bg-white/5 hover:text-[#f1f5f9]"
                    }`}
                  >
                    {ratio}
                  </button>
                );
              })}
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-[#ff2e93]/55 bg-[#2a0c1d] px-3.5 py-2.5 text-xs font-bold text-[#ff8ac2]"
            >
              {error}
            </div>
          )}

          {/* Action button */}
          <button
            type="button"
            disabled={isProcessing || clipTooLong}
            onClick={() => void handleTranscribeAndBuild()}
            className="galore-btn flex w-full items-center justify-center gap-2 rounded-2xl border-[#22ff88]/70 bg-[#22ff88] px-5 py-3.5 text-sm font-extrabold text-[#060913] shadow-[0_0_24px_rgba(34,255,136,0.3)] disabled:opacity-60"
          >
            {isProcessing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                {progressLabel || "Memproses audio..."}
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                {generatedScenes.length > 0
                  ? "Transkrip & Pecah Ulang Scene"
                  : "Transkrip & Pecah Scene Otomatis"}
              </>
            )}
          </button>
        </div>
      )}

      {/* Result review & instant jump to Animation */}
      {generatedScenes.length > 0 && (
        <div className="space-y-3 rounded-2xl border border-[#00f0ff]/40 bg-[#081122] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#22ff88] text-[#060913]">
                <Check className="h-3.5 w-3.5 stroke-[3]" />
              </span>
              <div>
                <p className="text-xs font-extrabold text-[#f1f5f9] sm:text-sm">
                  {generatedScenes.length} Scene Siap — Audio Asli Terpasang
                </p>
                <p className="text-[11px] text-[#94a3b8]">
                  Cek cepat hasil transkrip di bawah (bisa langsung diedit kalau ada ejaan kurang pas).
                </p>
              </div>
            </div>
          </div>

          <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
            {generatedScenes.map((sc, idx) => (
              <div
                key={sc.id}
                className="rounded-xl border border-white/10 bg-[#070912] p-3 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 flex-1 items-center gap-2">
                    <span className="rounded-md bg-[#00f0ff]/15 px-1.5 py-0.5 font-mono text-[10px] font-extrabold text-[#00f0ff] tabular-nums">
                      #{idx + 1} · {sc.durationSec.toFixed(1)}s
                    </span>
                    <input
                      type="text"
                      value={sc.headline}
                      onChange={(e) => updateGeneratedScene(sc.id, { headline: e.target.value })}
                      className="min-w-0 flex-1 bg-transparent text-xs font-extrabold text-[#f1f5f9] focus:outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => togglePlayScene(sc)}
                    aria-label={`Putar potongan scene ${idx + 1}`}
                    className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-[#141c31] text-[#22ff88] transition hover:border-[#22ff88]"
                  >
                    {playingSceneId === sc.id ? (
                      <Pause className="h-3.5 w-3.5" />
                    ) : (
                      <Play className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>
                <textarea
                  rows={2}
                  value={sc.narasi}
                  onChange={(e) => updateGeneratedScene(sc.id, { narasi: e.target.value })}
                  className="w-full resize-none rounded-lg border border-white/10 bg-[#0c1120] px-2.5 py-1.5 text-xs leading-relaxed text-[#cbd5e1] focus:border-[#00f0ff] focus:outline-none"
                />
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={onJumpAnimation}
              className="galore-btn flex flex-1 items-center justify-center gap-2 rounded-2xl border-[#00f0ff]/70 bg-[#00f0ff] px-5 py-3 text-xs font-extrabold text-[#060913] shadow-[0_0_20px_rgba(0,240,255,0.35)] sm:text-sm"
            >
              Lanjut ke Animasi & Export
              <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onGoScript}
              className="rounded-2xl border border-white/20 bg-[#141c31] px-4 py-3 text-xs font-extrabold text-[#f1f5f9] transition hover:border-[#00f0ff] hover:text-[#00f0ff]"
            >
              Cek di Tab Naskah
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

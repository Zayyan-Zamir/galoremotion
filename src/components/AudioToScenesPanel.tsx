import { ChangeEvent, DragEvent, useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  AudioLines,
  Check,
  FileAudio,
  FileText,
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
import {
  deleteAudioDraft,
  getMemoryAudioDraft,
  loadAudioDraftFromIdb,
  saveAudioDraftToIdb,
  setMemoryAudioDraft,
} from "../utils/audioDraftStore";
import {
  buildOfflineSceneMetaFromNarasi,
  buildScenesFromSrtCues,
  parseSrtOrVtt,
  SrtCue,
} from "../utils/srtParser";
import { CharacterThumbCanvas } from "./CharacterPickerModal";

type CutPace = "cepat" | "normal" | "santai";
type ScriptSourceMode = "srt" | "ai";
type SrtSliceMode = "pace" | "exact";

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

const MAX_AI_CLIP_SEC = 180;
const MAX_SRT_CLIP_SEC = 300;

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

function buildFallbackSeoFromScenes(title: string, scenes: SceneItem[]): VideoSeoMetadata {
  const cleanTitle = (title || "Video Motion Baru").trim().slice(0, 72);
  const snippetLines = scenes
    .map((s) => (s.narasi || s.headline || "").trim())
    .filter(Boolean);
  const hook = snippetLines[0] || cleanTitle;
  const summary = snippetLines.slice(0, 3).join(" ").slice(0, 260);
  const wordPool = `${cleanTitle} ${summary}`
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !/^(yang|dengan|untuk|dari|pada|atau|akan|juga|buat|bisa|kalau|kita|kamu|saya|udah|sudah|tidak|jadi|karena|tapi)$/.test(w));
  const uniqueTags = Array.from(new Set(wordPool)).slice(0, 6);
  const hashtags = [
    ...uniqueTags.slice(0, 3).map((t) => `#${t}`),
    "#kontenindonesia",
    "#shorts",
    "#reels",
  ].slice(0, 6);
  return {
    title: cleanTitle,
    short: `${hook.slice(0, 140)} ${hashtags.slice(0, 4).join(" ")}`.trim(),
    description: `${summary || cleanTitle}\n\n${hashtags.join(" ")}`.trim(),
    hashtags,
    tags: uniqueTags.length > 0 ? uniqueTags : ["galoremotion", "video", "reels"],
  };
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
  const srtInputRef = useRef<HTMLInputElement | null>(null);
  const sceneAudioRef = useRef<HTMLAudioElement | null>(null);
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  const audioBytesRef = useRef<ArrayBuffer | null>(null);
  const audioBlobRef = useRef<Blob | null>(null);
  const audioMimeRef = useRef<string>("audio/mpeg");
  const hydratedProjectIdRef = useRef<string | null>(null);
  const latestDraftRef = useRef<{
    projectId: string;
    meta: {
      fileName: string;
      mimeType: string;
      trimStart: number;
      trimEnd: number;
      scriptSource: ScriptSourceMode;
      srtFileName: string;
      srtRawText: string;
      srtSliceMode: SrtSliceMode;
      showSrtPaste: boolean;
      useAiPolishForSrt: boolean;
      pace: CutPace;
      contextNote: string;
      updatedAt: number;
    };
    audioBytes: ArrayBuffer | null;
    audioBlob: Blob | null;
    audioBuffer: AudioBuffer | null;
    previewUrl: string | null;
  } | null>(null);

  const initialDraft = getMemoryAudioDraft(project.id);
  audioBytesRef.current = initialDraft?.audioBytes ?? null;
  audioBlobRef.current = initialDraft?.audioBlob ?? null;
  audioMimeRef.current = initialDraft?.mimeType || "audio/mpeg";

  const [isDragging, setIsDragging] = useState(false);
  const [isDecoding, setIsDecoding] = useState(false);
  const [isRestoringDraft, setIsRestoringDraft] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progressLabel, setProgressLabel] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [fileName, setFileName] = useState(initialDraft?.fileName || "");
  const [audioBuffer, setAudioBuffer] = useState<AudioBuffer | null>(initialDraft?.audioBuffer ?? null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(initialDraft?.previewUrl ?? null);
  const [previewPlaying, setPreviewPlaying] = useState(false);
  const [trimStart, setTrimStart] = useState(initialDraft?.trimStart ?? 0);
  const [trimEnd, setTrimEnd] = useState(initialDraft?.trimEnd ?? 0);

  const [scriptSource, setScriptSource] = useState<ScriptSourceMode>(initialDraft?.scriptSource || "srt");
  const [srtFileName, setSrtFileName] = useState(initialDraft?.srtFileName || "");
  const [srtRawText, setSrtRawText] = useState(initialDraft?.srtRawText || "");
  const [srtCues, setSrtCues] = useState<SrtCue[]>(() =>
    initialDraft?.srtRawText ? parseSrtOrVtt(initialDraft.srtRawText) : []
  );
  const [srtSliceMode, setSrtSliceMode] = useState<SrtSliceMode>(initialDraft?.srtSliceMode || "pace");
  const [showSrtPaste, setShowSrtPaste] = useState(initialDraft?.showSrtPaste ?? false);
  const [useAiPolishForSrt, setUseAiPolishForSrt] = useState(initialDraft?.useAiPolishForSrt ?? false);

  const [pace, setPace] = useState<CutPace>(initialDraft?.pace || "santai");
  const [contextNote, setContextNote] = useState(initialDraft?.contextNote || "");
  const [generatedScenes, setGeneratedScenes] = useState<SceneItem[]>(() =>
    project.scenes.filter((s) => s.audioSource === "upload")
  );
  const [playingSceneId, setPlayingSceneId] = useState<string | null>(null);

  // Restore saved draft when switching projects or reloading the page (without losing audio across tabs!)
  useEffect(() => {
    let cancelled = false;
    const pid = project.id;
    hydratedProjectIdRef.current = null;

    const cached = getMemoryAudioDraft(pid);
    if (cached) {
      audioBytesRef.current = cached.audioBytes;
      audioBlobRef.current = cached.audioBlob;
      audioMimeRef.current = cached.mimeType || "audio/mpeg";
      setFileName(cached.fileName);
      setAudioBuffer(cached.audioBuffer);
      setPreviewUrl(cached.previewUrl);
      setTrimStart(cached.trimStart);
      setTrimEnd(cached.trimEnd);
      setScriptSource(cached.scriptSource);
      setSrtFileName(cached.srtFileName);
      setSrtRawText(cached.srtRawText);
      setSrtCues(cached.srtRawText ? parseSrtOrVtt(cached.srtRawText) : []);
      setSrtSliceMode(cached.srtSliceMode);
      setShowSrtPaste(cached.showSrtPaste);
      setUseAiPolishForSrt(cached.useAiPolishForSrt);
      setPace(cached.pace);
      setContextNote(cached.contextNote);
      setGeneratedScenes(project.scenes.filter((s) => s.audioSource === "upload"));
      hydratedProjectIdRef.current = pid;
      return;
    }

    setIsRestoringDraft(true);
    void loadAudioDraftFromIdb(pid)
      .then(async (saved) => {
        if (cancelled) return;
        if (!saved) {
          audioBytesRef.current = null;
          audioBlobRef.current = null;
          setFileName("");
          setAudioBuffer(null);
          setPreviewUrl(null);
          setTrimStart(0);
          setTrimEnd(0);
          setSrtFileName("");
          setSrtRawText("");
          setSrtCues([]);
          setGeneratedScenes(project.scenes.filter((s) => s.audioSource === "upload"));
          hydratedProjectIdRef.current = pid;
          return;
        }

        const safeMime = saved.mimeType || "audio/mpeg";
        let restoredBytes: ArrayBuffer | null = null;
        if (saved.audioBytes && saved.audioBytes.byteLength > 0) {
          restoredBytes = saved.audioBytes.slice(0);
        } else if (saved.audioBlob) {
          try {
            restoredBytes = await saved.audioBlob.arrayBuffer();
          } catch {
            restoredBytes = null;
          }
        }
        if (cancelled) return;

        let restoredBlob: Blob | null = null;
        let decoded: AudioBuffer | null = null;
        let nextUrl: string | null = null;
        if (restoredBytes && restoredBytes.byteLength > 0) {
          try {
            restoredBlob = new Blob([restoredBytes.slice(0)], { type: safeMime });
            decoded = await decodeMediaBlobToAudioBuffer(
              new Blob([restoredBytes.slice(0)], { type: safeMime })
            );
            if (cancelled) return;
            nextUrl = URL.createObjectURL(restoredBlob);
          } catch {
            decoded = null;
            nextUrl = null;
            // Preserve raw bytes in refs so autosave does not wipe the saved draft on transient errors
          }
        }

        if (cancelled) {
          if (nextUrl) URL.revokeObjectURL(nextUrl);
          return;
        }

        const safeTrimEnd = decoded
          ? saved.trimEnd > 2 && saved.trimEnd <= decoded.duration + 0.5
            ? Math.min(decoded.duration, saved.trimEnd)
            : Math.min(decoded.duration, saved.scriptSource === "srt" ? MAX_SRT_CLIP_SEC : MAX_AI_CLIP_SEC)
          : 0;
        const safeTrimStart = decoded
          ? Math.max(0, Math.min(Math.max(0, safeTrimEnd - 2), saved.trimStart || 0))
          : 0;

        audioBytesRef.current = restoredBytes;
        audioBlobRef.current = restoredBlob;
        audioMimeRef.current = safeMime;
        setFileName(saved.fileName || "");
        setAudioBuffer(decoded);
        setPreviewUrl(nextUrl);
        setTrimStart(safeTrimStart);
        setTrimEnd(safeTrimEnd);
        setScriptSource(saved.scriptSource || "srt");
        setSrtFileName(saved.srtFileName || "");
        setSrtRawText(saved.srtRawText || "");
        setSrtCues(saved.srtRawText ? parseSrtOrVtt(saved.srtRawText) : []);
        setSrtSliceMode(saved.srtSliceMode || "pace");
        setShowSrtPaste(Boolean(saved.showSrtPaste));
        setUseAiPolishForSrt(Boolean(saved.useAiPolishForSrt));
        setPace(saved.pace || "santai");
        setContextNote(saved.contextNote || "");
        setGeneratedScenes(project.scenes.filter((s) => s.audioSource === "upload"));

        setMemoryAudioDraft(pid, {
          audioBytes: restoredBytes,
          audioBlob: restoredBlob,
          audioBuffer: decoded,
          previewUrl: nextUrl,
          fileName: saved.fileName || "",
          mimeType: safeMime,
          trimStart: safeTrimStart,
          trimEnd: safeTrimEnd,
          scriptSource: saved.scriptSource || "srt",
          srtFileName: saved.srtFileName || "",
          srtRawText: saved.srtRawText || "",
          srtSliceMode: saved.srtSliceMode || "pace",
          showSrtPaste: Boolean(saved.showSrtPaste),
          useAiPolishForSrt: Boolean(saved.useAiPolishForSrt),
          pace: saved.pace || "santai",
          contextNote: saved.contextNote || "",
          updatedAt: saved.updatedAt || Date.now(),
        });

        hydratedProjectIdRef.current = pid;
      })
      .finally(() => {
        if (!cancelled) setIsRestoringDraft(false);
      });

    return () => {
      cancelled = true;
    };
    // Only re-hydrate when switching project IDs
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project.id]);

  // Flush pending draft changes immediately when switching tab/hiding/reloading/unmounting
  useEffect(() => {
    const flushDraft = () => {
      const snap = latestDraftRef.current;
      if (!snap || hydratedProjectIdRef.current !== snap.projectId) return;
      if (!snap.audioBytes && !snap.audioBuffer && !snap.meta.srtRawText.trim() && !snap.meta.contextNote.trim()) {
        return;
      }
      setMemoryAudioDraft(snap.projectId, {
        ...snap.meta,
        audioBytes: snap.audioBytes,
        audioBlob: snap.audioBlob,
        audioBuffer: snap.audioBuffer,
        previewUrl: snap.previewUrl,
      });
      void saveAudioDraftToIdb(snap.projectId, {
        ...snap.meta,
        audioBytes: snap.audioBytes,
        audioBlob: null,
      });
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") flushDraft();
    };
    window.addEventListener("pagehide", flushDraft);
    window.addEventListener("beforeunload", flushDraft);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("pagehide", flushDraft);
      window.removeEventListener("beforeunload", flushDraft);
      document.removeEventListener("visibilitychange", onVisibility);
      sceneAudioRef.current?.pause();
      flushDraft();
    };
  }, []);

  // Auto-save draft changes to instant memory cache + debounced IndexedDB
  useEffect(() => {
    if (hydratedProjectIdRef.current !== project.id) return;
    if (!audioBytesRef.current && !audioBuffer && !srtRawText.trim() && !contextNote.trim()) {
      latestDraftRef.current = null;
      return;
    }

    const draftMeta = {
      fileName,
      mimeType: audioMimeRef.current || "audio/mpeg",
      trimStart,
      trimEnd,
      scriptSource,
      srtFileName,
      srtRawText,
      srtSliceMode,
      showSrtPaste,
      useAiPolishForSrt,
      pace,
      contextNote,
      updatedAt: Date.now(),
    };

    latestDraftRef.current = {
      projectId: project.id,
      meta: draftMeta,
      audioBytes: audioBytesRef.current,
      audioBlob: audioBlobRef.current,
      audioBuffer,
      previewUrl,
    };

    setMemoryAudioDraft(project.id, {
      ...draftMeta,
      audioBytes: audioBytesRef.current,
      audioBlob: audioBlobRef.current,
      audioBuffer,
      previewUrl,
    });

    const timer = window.setTimeout(() => {
      void saveAudioDraftToIdb(project.id, {
        ...draftMeta,
        audioBytes: audioBytesRef.current,
        audioBlob: null,
      });
    }, 250);

    return () => window.clearTimeout(timer);
  }, [
    project.id,
    audioBuffer,
    previewUrl,
    fileName,
    trimStart,
    trimEnd,
    scriptSource,
    srtFileName,
    srtRawText,
    srtSliceMode,
    showSrtPaste,
    useAiPolishForSrt,
    pace,
    contextNote,
  ]);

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
    setNotice(null);
    setGeneratedScenes([]);
    setIsDecoding(true);
    try {
      const safeMime = file.type || "audio/mpeg";
      const rawBytes = await file.arrayBuffer();
      const storedBlob = new Blob([rawBytes.slice(0)], { type: safeMime });
      const buffer = await decodeMediaBlobToAudioBuffer(
        new Blob([rawBytes.slice(0)], { type: safeMime })
      );
      if (buffer.duration < 2) {
        throw new Error("Durasi audio terlalu pendek (minimal 2 detik).");
      }
      const nextUrl = URL.createObjectURL(storedBlob);
      const nextTrimEnd = Math.min(
        buffer.duration,
        scriptSource === "srt" ? MAX_SRT_CLIP_SEC : MAX_AI_CLIP_SEC
      );

      audioBytesRef.current = rawBytes;
      audioBlobRef.current = storedBlob;
      audioMimeRef.current = safeMime;
      setPreviewUrl(nextUrl);
      setAudioBuffer(buffer);
      setFileName(file.name);
      setTrimStart(0);
      setTrimEnd(nextTrimEnd);

      const draftData = {
        fileName: file.name,
        mimeType: safeMime,
        trimStart: 0,
        trimEnd: nextTrimEnd,
        scriptSource,
        srtFileName,
        srtRawText,
        srtSliceMode,
        showSrtPaste,
        useAiPolishForSrt,
        pace,
        contextNote,
        updatedAt: Date.now(),
      };
      latestDraftRef.current = {
        projectId: project.id,
        meta: draftData,
        audioBytes: rawBytes,
        audioBlob: storedBlob,
        audioBuffer: buffer,
        previewUrl: nextUrl,
      };
      setMemoryAudioDraft(
        project.id,
        {
          ...draftData,
          audioBytes: rawBytes,
          audioBlob: storedBlob,
          audioBuffer: buffer,
          previewUrl: nextUrl,
        },
        { revokePreviousUrl: true }
      );
      hydratedProjectIdRef.current = project.id;
      const savedOk = await saveAudioDraftToIdb(project.id, {
        ...draftData,
        audioBytes: rawBytes,
        audioBlob: null,
      });
      if (!savedOk) {
        setNotice("Audio siap dipakai, tapi browser membatasi penyimpanan otomatis (tetap aman selama tab belum ditutup).");
      }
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

  const maxClipSec = scriptSource === "srt" ? MAX_SRT_CLIP_SEC : MAX_AI_CLIP_SEC;
  const selectedDur = Math.max(0, trimEnd - trimStart);
  const clipTooLong = selectedDur > maxClipSec + 0.5;

  const previewSrtSegments =
    srtCues.length > 0
      ? buildScenesFromSrtCues(srtCues, trimStart, trimEnd, srtSliceMode, pace)
      : [];

  const applySrtText = (raw: string, label: string) => {
    setError(null);
    setNotice(null);
    setSrtRawText(raw);
    const parsed = parseSrtOrVtt(raw);
    setSrtCues(parsed);
    setSrtFileName(label);
    if (parsed.length === 0 && raw.trim().length > 0) {
      setError("Format .SRT/.VTT tidak terbaca. Pastikan ada timestamp seperti 00:00:01,000 --> 00:00:04,500.");
    }
  };

  const handleSrtFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const text = await file.text();
      applySrtText(text, file.name);
      setShowSrtPaste(false);
    } catch {
      setError("Gagal membaca file subtitle .SRT/.VTT.");
    }
  };

  const handleBuildFromSrt = async () => {
    if (!audioBuffer) return;
    if (srtCues.length === 0) {
      setError("Upload file .SRT/.VTT atau tempel teks subtitle terlebih dahulu.");
      return;
    }
    if (selectedDur < 2) {
      setError("Pilih potongan audio minimal 2 detik.");
      return;
    }
    if (clipTooLong) {
      setError(`Maksimal ${maxClipSec / 60} menit per proses. Geser slider potong agar lebih pendek.`);
      return;
    }

    const segments = buildScenesFromSrtCues(srtCues, trimStart, trimEnd, srtSliceMode, pace);
    if (segments.length === 0) {
      setError("Tidak ada baris .SRT yang masuk dalam rentang waktu audio yang dipilih.");
      return;
    }

    stopAllAudio();
    setError(null);
    setNotice(null);
    setIsProcessing(true);
    setProgressLabel(`Memotong audio asli menjadi ${segments.length} scene sesuai .SRT...`);

    try {
      const builtScenes: SceneItem[] = [];
      for (let i = 0; i < segments.length; i++) {
        const seg = segments[i];
        const absStart = trimStart + seg.startSec;
        const absEnd = trimStart + seg.endSec;
        const exactDur = Math.max(0.8, Math.round((absEnd - absStart) * 100) / 100);
        const { dataUrl, durationSec } = await sliceAudioBufferToWavDataUrl(
          audioBuffer,
          absStart,
          absEnd
        );
        const offlineMeta = buildOfflineSceneMetaFromNarasi(seg.narasi, i);

        builtScenes.push({
          id: `sc-srt-${Date.now()}-${i}`,
          headline: offlineMeta.headline,
          narasi: seg.narasi,
          visualCue: "",
          visualAction: offlineMeta.visualAction,
          emphasis: offlineMeta.emphasis,
          camera: offlineMeta.camera,
          motionPreset: offlineMeta.motionPreset,
          illustration2d: offlineMeta.illustration2d,
          sceneMood: offlineMeta.sceneMood,
          statValue: "",
          statLabel: "",
          bullets: [],
          photoIndex: -1,
          durationSec: exactDur || durationSec,
          audioDataUrl: dataUrl,
          audioSource: "upload",
        });
      }

      let suggestedTitle =
        fileName.replace(/\.[^/.]+$/, "").slice(0, 48) ||
        srtFileName.replace(/\.[^/.]+$/, "").slice(0, 48) ||
        project.title;
      let seoPatch: VideoSeoMetadata | undefined;

      if (useAiPolishForSrt) {
        setProgressLabel("Merapikan judul, arahan visual & SEO dengan AI (1× request)...");
        try {
          const dirRes = await postJson<{
            suggestedTitle?: string;
            seo?: VideoSeoMetadata;
            scenes?: Array<Record<string, unknown>>;
          }>("/api/gemini/direct-srt", {
            scenes: builtScenes.map((s) => ({
              durationSec: s.durationSec,
              narasi: s.narasi,
            })),
            totalDur: selectedDur,
            goal: project.goal || "Motivasi & Refleksi",
            styleName: activeStyle.name,
            styleTagline: activeStyle.tagline,
            characterMode: resolvedCharacter.mode,
            characterName: resolvedCharacter.name,
            contextNote: contextNote.trim(),
          });

          if (dirRes.suggestedTitle?.trim()) {
            suggestedTitle = dirRes.suggestedTitle.trim().slice(0, 64);
          }
          if (dirRes.seo) seoPatch = dirRes.seo;

          if (Array.isArray(dirRes.scenes) && dirRes.scenes.length > 0) {
            const byNum = new Map<number, Record<string, unknown>>();
            dirRes.scenes.forEach((sc, idx) => {
              const n = Number(sc?.sceneNumber);
              byNum.set(Number.isFinite(n) && n >= 1 ? Math.round(n) : idx + 1, sc);
            });
            for (let i = 0; i < builtScenes.length; i++) {
              const meta = byNum.get(i + 1) || dirRes.scenes[i];
              if (!meta) continue;
              builtScenes[i] = {
                ...builtScenes[i],
                headline: String(meta.headline || builtScenes[i].headline).trim().slice(0, 80),
                emphasis: String(meta.emphasis || builtScenes[i].emphasis).trim().slice(0, 32),
                visualAction: String(meta.visualAction || builtScenes[i].visualAction).trim(),
                camera: (meta.camera as CameraMotion) || builtScenes[i].camera,
                motionPreset: (meta.motionPreset as MotionPreset) || builtScenes[i].motionPreset,
                illustration2d:
                  (meta.illustration2d as Illustration2dId) || builtScenes[i].illustration2d,
                sceneMood:
                  meta.sceneMood === "paper" || meta.sceneMood === "dusk" || meta.sceneMood === "night"
                    ? meta.sceneMood
                    : builtScenes[i].sceneMood,
                statValue: String(meta.statValue || "").trim().slice(0, 20),
                statLabel: String(meta.statLabel || "").trim().slice(0, 48),
                bullets: Array.isArray(meta.bullets)
                  ? meta.bullets.map((b) => String(b).trim()).filter(Boolean).slice(0, 4)
                  : builtScenes[i].bullets,
              };
            }
          }
        } catch {
          setNotice(
            "Scene .SRT tetap berhasil dibuat & sinkron penuh! (Arahan visual AI dilewati karena batas kuota/server sementara sibuk.)"
          );
        }
      }

      onUpdateProject({
        title: suggestedTitle,
        topic: contextNote.trim() || suggestedTitle,
        scenes: builtScenes,
        sceneCount: builtScenes.length,
        durationPreset: formatDurationLabel(Math.round(selectedDur)),
        seo: seoPatch || buildFallbackSeoFromScenes(suggestedTitle, builtScenes),
      });
      setGeneratedScenes(builtScenes);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memotong audio dari file .SRT.");
    } finally {
      setIsProcessing(false);
      setProgressLabel("");
    }
  };

  const handleTranscribeAndBuild = async () => {
    if (!audioBuffer) return;
    if (selectedDur < 2) {
      setError("Pilih potongan audio minimal 2 detik.");
      return;
    }
    if (clipTooLong) {
      setError(`Maksimal ${maxClipSec / 60} menit per proses. Geser slider potong agar lebih pendek.`);
      return;
    }

    stopAllAudio();
    setError(null);
    setNotice(null);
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
        seo: res.seo || buildFallbackSeoFromScenes(cleanTitle, builtScenes),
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
              audioBytesRef.current = null;
              audioBlobRef.current = null;
              latestDraftRef.current = null;
              setAudioBuffer(null);
              setPreviewUrl(null);
              setFileName("");
              setTrimStart(0);
              setTrimEnd(0);
              setSrtFileName("");
              setSrtRawText("");
              setSrtCues([]);
              setGeneratedScenes([]);
              setError(null);
              setNotice(null);
              void deleteAudioDraft(project.id);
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
          {isDecoding || isRestoringDraft ? (
            <>
              <Loader2 className="h-8 w-8 animate-spin text-[#00f0ff]" />
              <p className="mt-3 text-sm font-extrabold text-[#f1f5f9]">
                {isRestoringDraft ? "Memulihkan audio tersimpan..." : "Membaca file audio..."}
              </p>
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
                    if (trimEnd - v > maxClipSec) setTrimEnd(Math.min(audioBuffer.duration, v + maxClipSec));
                  }}
                  className="w-full accent-[#00f0ff]"
                />
              </label>

              <label className="space-y-1">
                <div className="flex items-center justify-between text-[11px] font-bold text-[#94a3b8]">
                  <span>Akhir (maks {maxClipSec / 60} menit/proses)</span>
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
                    if (v - trimStart > maxClipSec) setTrimStart(Math.max(0, v - maxClipSec));
                  }}
                  className="w-full accent-[#22ff88]"
                />
              </label>
            </div>
          </div>

          {/* Script Source Switcher: Upload .SRT (0 quota!) vs AI Transcribe */}
          <div className="grid grid-cols-2 gap-2 rounded-2xl border border-white/10 bg-[#070912] p-1.5">
            <button
              type="button"
              onClick={() => {
                setScriptSource("srt");
                setError(null);
                setNotice(null);
              }}
              className={`flex flex-col items-start rounded-xl px-3 py-2 text-left transition ${
                scriptSource === "srt"
                  ? "border border-[#22ff88]/60 bg-[#22ff88]/15 text-[#22ff88]"
                  : "border border-transparent text-[#94a3b8] hover:bg-white/5 hover:text-[#f1f5f9]"
              }`}
            >
              <span className="flex items-center gap-1.5 text-xs font-extrabold">
                <FileText className="h-3.5 w-3.5" />
                Upload .SRT (Gratis)
              </span>
              <span className="mt-0.5 text-[10px] opacity-80">
                Tanpa limit API · maks 5 menit
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                setScriptSource("ai");
                setError(null);
                setNotice(null);
                if (trimEnd - trimStart > MAX_AI_CLIP_SEC) {
                  setTrimEnd(Math.min(audioBuffer.duration, trimStart + MAX_AI_CLIP_SEC));
                }
              }}
              className={`flex flex-col items-start rounded-xl px-3 py-2 text-left transition ${
                scriptSource === "ai"
                  ? "border border-[#00f0ff]/60 bg-[#00f0ff]/15 text-[#00f0ff]"
                  : "border border-transparent text-[#94a3b8] hover:bg-white/5 hover:text-[#f1f5f9]"
              }`}
            >
              <span className="flex items-center gap-1.5 text-xs font-extrabold">
                <Sparkles className="h-3.5 w-3.5" />
                Transkrip AI Otomatis
              </span>
              <span className="mt-0.5 text-[10px] opacity-80">
                Pakai kuota Gemini · maks 3 menit
              </span>
            </button>
          </div>

          {/* SRT Upload / Paste Card */}
          {scriptSource === "srt" && (
            <div className="space-y-3 rounded-2xl border border-[#22ff88]/30 bg-[#070912] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="space-y-0.5">
                  <p className="text-xs font-extrabold text-[#f1f5f9]">
                    File Subtitle .SRT / .VTT
                  </p>
                  <p className="text-[11px] text-[#94a3b8]">
                    Bisa pakai hasil export dari CapCut, Whisper, atau YouTube Studio.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowSrtPaste((v) => !v)}
                    className="rounded-lg border border-white/15 bg-[#141c31] px-2.5 py-1.5 text-[11px] font-bold text-[#cbd5e1] transition hover:border-[#00f0ff] hover:text-[#00f0ff]"
                  >
                    {showSrtPaste ? "Tutup Paste" : "Paste Teks"}
                  </button>
                  <button
                    type="button"
                    onClick={() => srtInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#22ff88] px-3 py-1.5 text-[11px] font-extrabold text-[#060913] transition hover:brightness-110"
                  >
                    <Upload className="h-3 w-3" />
                    {srtCues.length > 0 ? "Ganti .SRT" : "Pilih .SRT"}
                  </button>
                  <input
                    ref={srtInputRef}
                    type="file"
                    accept=".srt,.vtt,text/plain"
                    onChange={(e) => void handleSrtFileChange(e)}
                    className="hidden"
                  />
                </div>
              </div>

              {srtCues.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#22ff88]/35 bg-[#0b1919] px-3 py-2 text-[11px]">
                  <span className="font-bold text-[#22ff88]">
                    ✓ {srtFileName || "Subtitle dimuat"} · {srtCues.length} baris cue (
                    {formatClock(srtCues[0].startSec)}–{formatClock(srtCues[srtCues.length - 1].endSec)})
                  </span>
                  <span className="font-mono font-bold text-[#cbd5e1] tabular-nums">
                    → {previewSrtSegments.length} scene
                  </span>
                </div>
              )}

              {showSrtPaste && (
                <textarea
                  rows={5}
                  dir="auto"
                  value={srtRawText}
                  onChange={(e) => applySrtText(e.target.value, "Teks .SRT tempel")}
                  placeholder={`Contoh format .SRT:\n1\n00:00:00,000 --> 00:00:04,200\nAssalamualaikum, kadang kita lupa bersyukur.\n\n2\n00:00:04,300 --> 00:00:08,500\nPadahal nikmat kecil itu justru menenangkan hati.`}
                  className="w-full rounded-xl border border-white/15 bg-[#0c1120] p-3 font-mono text-[11px] leading-relaxed text-[#cbd5e1] placeholder:text-[#475569] focus:border-[#22ff88] focus:outline-none"
                />
              )}

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setSrtSliceMode("pace")}
                  className={`rounded-xl border px-3 py-2 text-left transition ${
                    srtSliceMode === "pace"
                      ? "border-[#00f0ff] bg-[#00f0ff]/12 text-[#00f0ff]"
                      : "border-white/10 bg-[#0c1120] text-[#94a3b8] hover:border-white/25"
                  }`}
                >
                  <p className="text-[11px] font-extrabold">Gabung sesuai Ritme</p>
                  <p className="text-[10px] opacity-80">Arab &amp; Latin otomatis dipisah</p>
                </button>
                <button
                  type="button"
                  onClick={() => setSrtSliceMode("exact")}
                  className={`rounded-xl border px-3 py-2 text-left transition ${
                    srtSliceMode === "exact"
                      ? "border-[#00f0ff] bg-[#00f0ff]/12 text-[#00f0ff]"
                      : "border-white/10 bg-[#0c1120] text-[#94a3b8] hover:border-white/25"
                  }`}
                >
                  <p className="text-[11px] font-extrabold">Persis per Cue .SRT</p>
                  <p className="text-[10px] opacity-80">1 blok timestamp = 1 scene</p>
                </button>
              </div>

              <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-white/10 bg-[#0c1120] px-3 py-2.5">
                <input
                  type="checkbox"
                  checked={useAiPolishForSrt}
                  onChange={(e) => setUseAiPolishForSrt(e.target.checked)}
                  className="mt-0.5 h-3.5 w-3.5 accent-[#00f0ff]"
                />
                <div className="text-[11px] leading-snug">
                  <p className="font-bold text-[#f1f5f9]">
                    Rapikan judul, arahan visual & SEO dengan AI <span className="text-[#00f0ff]">(opsional · 1× request)</span>
                  </p>
                  <p className="text-[#94a3b8]">
                    Kalau dimatikan: <strong>0 kuota Gemini</strong> & langsung selesai instan di browser.
                  </p>
                </div>
              </label>
            </div>
          )}

          {/* Pace + Context */}
          <div className="grid gap-4 sm:grid-cols-2">
            {(scriptSource === "ai" || srtSliceMode === "pace") && (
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
            )}

            <label
              className={`space-y-2 ${
                scriptSource === "srt" && srtSliceMode === "exact" ? "sm:col-span-2" : ""
              }`}
            >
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

            <label className="space-y-2 sm:col-span-2">
              <span className="block text-xs font-extrabold text-[#cbd5e1]">
                Info Podcaster / Penceramah{" "}
                <span className="font-semibold text-[#64748b]">
                  (opsional · tampil seperti watermark di bawah subtitle setiap scene)
                </span>
              </span>
              <input
                type="text"
                dir="auto"
                value={project.speakerLabel ?? ""}
                onChange={(e) => onUpdateProject({ speakerLabel: e.target.value })}
                placeholder="Mis. Ust. Khalid Basalamah · Kajian Subuh"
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

          {notice && (
            <div className="rounded-xl border border-[#facc15]/45 bg-[#241f0b] px-3.5 py-2.5 text-xs font-bold text-[#fde68a]">
              {notice}
            </div>
          )}

          {/* Action button */}
          <button
            type="button"
            disabled={isProcessing || clipTooLong || (scriptSource === "srt" && srtCues.length === 0)}
            onClick={() =>
              void (scriptSource === "srt" ? handleBuildFromSrt() : handleTranscribeAndBuild())
            }
            className="galore-btn flex w-full items-center justify-center gap-2 rounded-2xl border-[#22ff88]/70 bg-[#22ff88] px-5 py-3.5 text-sm font-extrabold text-[#060913] shadow-[0_0_24px_rgba(34,255,136,0.3)] disabled:opacity-60"
          >
            {isProcessing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                {progressLabel || "Memproses audio..."}
              </>
            ) : scriptSource === "srt" ? (
              <>
                <FileText className="h-4 w-4" />
                {srtCues.length === 0
                  ? "Pilih / Paste File .SRT Dulu"
                  : generatedScenes.length > 0
                    ? `Potong Ulang dari .SRT (${previewSrtSegments.length} Scene)`
                    : `Potong Audio & Buat ${previewSrtSegments.length} Scene dari .SRT`}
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
                      dir="auto"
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
                  dir="auto"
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

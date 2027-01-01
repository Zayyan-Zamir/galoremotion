import { ChangeEvent, ClipboardEvent, DragEvent, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  Brush,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCopy,
  ClipboardPaste,
  Film,
  ImagePlus,
  KeyRound,
  Loader2,
  Lock,
  Mic,
  Play,
  Plus,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Square,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import {
  CHATTERBOX_PRESETS,
  DEFAULT_SEC_PER_SCENE,
  DIRECTOR_EXPRESSION_TAGS,
  ELEVENLABS_DEFAULT_VOICES,
  ElevenLabsVoiceOption,
  MAX_SCENES,
  SPEAKING_STYLES,
  VOICE_OPTIONS,
  resolveCharacterSpec,
} from "../data/presets";
import {
  alignWordTimingsToAudioBuffer,
  analyzeAudioAndComputeWordTimings,
  base64ToBlob,
  decodeMediaBlobToAudioBuffer,
  encodeCloneReferenceWavDataUrl,
  estimateIndonesianSpeechWeight,
  findSilenceCutSec,
  sliceAudioBufferToWavDataUrl,
} from "../engine/audioEngine";
import { CHARACTER_POSES } from "../engine/characterRenderer";
import { ILLUSTRATION_2D_OPTIONS, inferIllustration2d } from "../engine/illustration2d";
import {
  CameraMotion,
  ChatterboxPresetId,
  Illustration2dId,
  MotionPreset,
  MotionProject,
  SceneItem,
  SceneMood,
  SfxCue,
  TtsEngineMode,
  VideoIdea,
  VisualStyle,
  VoiceName,
} from "../types/motion";
import { auth } from "../firebase";
import { buildScriptPrompt, parseScriptBundleResponse } from "../utils/aiRelay";
import { getJson, postJson, runAsyncMotionJob } from "../utils/apiClient";
import { buildPendingSceneRuns, isSceneVisualGenerated } from "../utils/batchScenePrompt";
import { synthesizeChatterboxViaBrowserGradio } from "../utils/chatterboxClient";
import {
  buildSceneImagePrompt,
  buildSceneVideoPrompt,
  compressSceneImageFile,
  readSceneVideoFileAsDataUrl,
} from "../utils/sceneImagePrompt";
import { applyServerTokenState, syncAiTokensFromServer } from "../utils/tokenStorage";
import { AiRelayPanel } from "./AiRelayPanel";

interface StepScriptAudioProps {
  project: MotionProject;
  viewMode?: "naskah" | "suara" | "all";
  activeStyleName?: string;
  activeStyle?: VisualStyle;
  onUpdateProject: (patch: Partial<MotionProject>) => void;
  onGenerateScriptFromIdea: (idea: VideoIdea | null) => Promise<void>;
  onClearScriptError: () => void;
  isGeneratingScript: boolean;
  tokenBalance?: number;
  activeUserEmail?: string;
  memberCode?: string;
  onOpenTokenModal?: () => void;
  onBack: () => void;
  onNext: () => void;
}

const MOTION_PRESETS: { id: MotionPreset; label: string }[] = [
  { id: "kinetic_type", label: "Teks Kinetik" },
  { id: "kinetic_slam", label: "Kinetic Typography (Slam)" },
  { id: "chat_bubble", label: "POV / Chat HP" },
  { id: "photo_showcase", label: "Foto Produk" },
  { id: "checklist", label: "Checklist Poin" },
  { id: "flowchart", label: "Diagram Alur" },
  { id: "stat_counter", label: "Angka / Harga" },
  { id: "split_compare", label: "Bandingkan 2 Hal" },
  { id: "quote_callout", label: "Kutipan Sorot" },
];

const ACCEPTED_MEDIA_FORMATS = ["MP3", "WAV", "M4A", "OGG", "Video MP4"];

function formatClock(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

const SCENE_MOODS: { id: SceneMood; label: string }[] = [
  { id: "auto", label: "Suasana: Otomatis" },
  { id: "paper", label: "Kertas Krem" },
  { id: "dusk", label: "Senja Hangat" },
  { id: "night", label: "Malam Kontras" },
];

const CAMERA_MOTIONS: { id: CameraMotion; label: string }[] = [
  { id: "auto", label: "Kamera: Otomatis" },
  { id: "push", label: "Dorong Masuk (Push)" },
  { id: "pull", label: "Tarik Mundur (Pull)" },
  { id: "pan-right", label: "Geser Kanan (Pan R)" },
  { id: "pan-left", label: "Geser Kiri (Pan L)" },
  { id: "tilt-up", label: "Naik (Tilt Up)" },
  { id: "tilt-down", label: "Turun (Tilt Down)" },
  { id: "orbit", label: "Orbit Halus" },
  { id: "crash", label: "Crash Zoom (Kejut)" },
  { id: "roll", label: "Putar Miring (Roll)" },
  { id: "handheld", label: "Handheld Alami" },
  { id: "shake", label: "Getar Hentak (Shake)" },
];

export function StepScriptAudio({
  project,
  viewMode = "all",
  activeStyleName = "Sobekan Kertas",
  activeStyle,
  onUpdateProject,
  onGenerateScriptFromIdea,
  onClearScriptError,
  isGeneratingScript,
  tokenBalance = 0,
  activeUserEmail = "",
  memberCode = "",
  onOpenTokenModal,
  onBack,
  onNext,
}: StepScriptAudioProps) {
  const showNaskahSection = viewMode !== "suara";
  const showSuaraSection = viewMode !== "naskah";
  const [showScriptRelay, setShowScriptRelay] = useState(project.scenes.length === 0);
  const [showApiInfo, setShowApiInfo] = useState(false);
  const [generatingSceneId, setGeneratingSceneId] = useState<string | null>(null);
  const [drawing2dSceneId, setDrawing2dSceneId] = useState<string | null>(null);
  const [isBatchGenerating, setIsBatchGenerating] = useState(false);
  const [isBatchDrawing2d, setIsBatchDrawing2d] = useState(false);
  const [tierTokenCosts, setTierTokenCosts] = useState<{ standard: number; high: number }>({
    standard: 100,
    high: 150,
  });

  useEffect(() => {
    let active = true;
    getJson<{
      tokenCostPerScene?: number;
      tiers?: {
        standard?: { tokenCostPerScene?: number };
        high?: { tokenCostPerScene?: number };
      };
    }>("/api/ai/motion-engines")
      .then((res) => {
        if (!active) return;
        const std = res.tiers?.standard?.tokenCostPerScene ?? res.tokenCostPerScene;
        const high = res.tiers?.high?.tokenCostPerScene;
        setTierTokenCosts((prev) => ({
          standard: typeof std === "number" && std > 0 ? std : prev.standard,
          high: typeof high === "number" && high > 0 ? high : prev.high,
        }));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);
  const [copiedHumanScript, setCopiedHumanScript] = useState(false);
  const [copiedScenePromptId, setCopiedScenePromptId] = useState<string | null>(null);
  const [pastedScenePromptId, setPastedScenePromptId] = useState<string | null>(null);
  const [openPromptSceneIds, setOpenPromptSceneIds] = useState<Record<string, boolean>>({});
  const [promptPasteHintSceneId, setPromptPasteHintSceneId] = useState<string | null>(null);
  const [uploadingImageSceneId, setUploadingImageSceneId] = useState<string | null>(null);

  const [copiedSceneVideoPromptId, setCopiedSceneVideoPromptId] = useState<string | null>(null);
  const [pastedSceneVideoPromptId, setPastedSceneVideoPromptId] = useState<string | null>(null);
  const [openVideoPromptSceneIds, setOpenVideoPromptSceneIds] = useState<Record<string, boolean>>({});
  const [videoPromptPasteHintSceneId, setVideoPromptPasteHintSceneId] = useState<string | null>(null);
  const [uploadingVideoSceneId, setUploadingVideoSceneId] = useState<string | null>(null);
  const [videoUploadError, setVideoUploadError] = useState<{ sceneId: string; message: string } | null>(null);

  const getEffectiveScenePrompt = (sc: SceneItem, idx: number) =>
    sc.imagePrompt && sc.imagePrompt.trim()
      ? sc.imagePrompt
      : buildSceneImagePrompt(sc, idx, project, activeStyle);

  const getEffectiveSceneVideoPrompt = (sc: SceneItem, idx: number) =>
    sc.videoPrompt && sc.videoPrompt.trim()
      ? sc.videoPrompt
      : buildSceneVideoPrompt(sc, idx, project, activeStyle);

  const toggleScenePromptBox = (sceneId: string) => {
    setOpenPromptSceneIds((prev) => ({ ...prev, [sceneId]: !prev[sceneId] }));
  };

  const toggleSceneVideoPromptBox = (sceneId: string) => {
    setOpenVideoPromptSceneIds((prev) => ({ ...prev, [sceneId]: !prev[sceneId] }));
  };

  const handleCopyScenePrompt = async (sc: SceneItem, idx: number) => {
    const promptText = getEffectiveScenePrompt(sc, idx);
    try {
      await navigator.clipboard.writeText(promptText);
      setCopiedScenePromptId(sc.id);
      setTimeout(() => setCopiedScenePromptId((prev) => (prev === sc.id ? null : prev)), 2500);
    } catch {
      setOpenPromptSceneIds((prev) => ({ ...prev, [sc.id]: true }));
      setPromptPasteHintSceneId(sc.id);
      setTimeout(() => setPromptPasteHintSceneId((prev) => (prev === sc.id ? null : prev)), 3500);
    }
  };

  const handlePasteScenePrompt = async (sc: SceneItem) => {
    setPromptPasteHintSceneId(null);
    try {
      const clip = await navigator.clipboard.readText();
      if (!clip.trim()) {
        setOpenPromptSceneIds((prev) => ({ ...prev, [sc.id]: true }));
        setPromptPasteHintSceneId(sc.id);
        return;
      }
      updateScene(sc.id, { imagePrompt: clip.trim() });
      setOpenPromptSceneIds((prev) => ({ ...prev, [sc.id]: true }));
      setPastedScenePromptId(sc.id);
      setTimeout(() => setPastedScenePromptId((prev) => (prev === sc.id ? null : prev)), 2500);
    } catch {
      setOpenPromptSceneIds((prev) => ({ ...prev, [sc.id]: true }));
      setPromptPasteHintSceneId(sc.id);
    }
  };

  const handleCopySceneVideoPrompt = async (sc: SceneItem, idx: number) => {
    const promptText = getEffectiveSceneVideoPrompt(sc, idx);
    try {
      await navigator.clipboard.writeText(promptText);
      setCopiedSceneVideoPromptId(sc.id);
      setTimeout(() => setCopiedSceneVideoPromptId((prev) => (prev === sc.id ? null : prev)), 2500);
    } catch {
      setOpenVideoPromptSceneIds((prev) => ({ ...prev, [sc.id]: true }));
      setVideoPromptPasteHintSceneId(sc.id);
      setTimeout(() => setVideoPromptPasteHintSceneId((prev) => (prev === sc.id ? null : prev)), 3500);
    }
  };

  const handlePasteSceneVideoPrompt = async (sc: SceneItem) => {
    setVideoPromptPasteHintSceneId(null);
    try {
      const clip = await navigator.clipboard.readText();
      if (!clip.trim()) {
        setOpenVideoPromptSceneIds((prev) => ({ ...prev, [sc.id]: true }));
        setVideoPromptPasteHintSceneId(sc.id);
        return;
      }
      updateScene(sc.id, { videoPrompt: clip.trim() });
      setOpenVideoPromptSceneIds((prev) => ({ ...prev, [sc.id]: true }));
      setPastedSceneVideoPromptId(sc.id);
      setTimeout(() => setPastedSceneVideoPromptId((prev) => (prev === sc.id ? null : prev)), 2500);
    } catch {
      setOpenVideoPromptSceneIds((prev) => ({ ...prev, [sc.id]: true }));
      setVideoPromptPasteHintSceneId(sc.id);
    }
  };

  const handleUploadSceneVideo = async (e: ChangeEvent<HTMLInputElement>, sceneId: string) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setVideoUploadError(null);
    setUploadingVideoSceneId(sceneId);
    try {
      const dataUrl = await readSceneVideoFileAsDataUrl(file);
      updateScene(sceneId, {
        customVideoDataUrl: dataUrl,
        customVideoName: file.name || "flow-video.mp4",
      });
    } catch (err) {
      setVideoUploadError({
        sceneId,
        message: err instanceof Error ? err.message : "Gagal mengunggah file video.",
      });
    } finally {
      setUploadingVideoSceneId(null);
    }
  };

  const handleUploadSceneImage = async (e: ChangeEvent<HTMLInputElement>, sceneId: string) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploadingImageSceneId(sceneId);
    try {
      const compressed = await compressSceneImageFile(file);
      updateScene(sceneId, { customImageDataUrl: compressed });
    } catch {
      // ignore invalid file
    } finally {
      setUploadingImageSceneId(null);
    }
  };

  const handlePasteSceneImage = async (e: ClipboardEvent<HTMLElement>, sceneId: string) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item.type.startsWith("image/")) {
        const file = item.getAsFile();
        if (file) {
          e.preventDefault();
          setUploadingImageSceneId(sceneId);
          try {
            const compressed = await compressSceneImageFile(file);
            updateScene(sceneId, { customImageDataUrl: compressed });
          } finally {
            setUploadingImageSceneId(null);
          }
        }
        break;
      }
    }
  };

  const handleCopyHumanizedScript = async () => {
    if (!project.scenes.length) return;
    const humanized = project.scenes
      .map((sc, idx) => {
        let text = sc.narasi.trim();
        text = text
          .replace(/,\s*/g, " ... [jeda singkat] ")
          .replace(/\.\s+/g, ". [napas] ")
          .replace(/\?\s*/g, "? [jeda tanya] ")
          .replace(/!\s*/g, "! [intonasi tegas] ");
        return `[Scene ${idx + 1} - ${sc.headline || "Adegan"}]\n(Tempo: ${project.playbackSpeed || 1.0}x | Suasana: ${sc.sceneMood || "natural"}${sc.emphasis ? ` | Sorot: ${sc.emphasis}` : ""})\n"${text}"`;
      })
      .join("\n\n---\n\n");

    const fullOutput = `# NASKAH BERSUARA MANUSIA — ${project.title || "Galore Motion"}
${project.seriesTitle ? `(Seri: ${project.seriesTitle} · Episode ${project.episodeNumber || 1})\n` : ""}(Dioptimalkan untuk Google Gemini Studio / ElevenLabs / Voice AI dengan jeda napas & intonasi lisan alami)

${humanized}

=== PETUNJUK TTS ===
- Tag [napas] / ... : Beri jeda 0.4 detik seperti tarikan napas manusia.
- Tag [jeda singkat] : Beri jeda 0.2 detik agar tidak terdengar seperti robot.
- Tag [intonasi tegas] : Tekankan kata sebelumnya dengan keyakinan.`;

    try {
      await navigator.clipboard.writeText(fullOutput);
      setCopiedHumanScript(true);
      setTimeout(() => setCopiedHumanScript(false), 2500);
    } catch {
      // fallback
    }
  };

  // Per-scene quick recording
  const [recordingSceneId, setRecordingSceneId] = useState<string | null>(null);
  const [playingSceneId, setPlayingSceneId] = useState<string | null>(null);

  // Own Voice Studio ("Punya suara sendiri?")
  const [ownTarget, setOwnTarget] = useState<string>("all"); // "all" | sceneId
  const [isDraggingMedia, setIsDraggingMedia] = useState(false);
  const [isProcessingMedia, setIsProcessingMedia] = useState(false);
  const [ownSuccessMsg, setOwnSuccessMsg] = useState<string | null>(null);
  const [studioRecording, setStudioRecording] = useState(false);
  const [studioRecordSec, setStudioRecordSec] = useState(0);
  const [studioMicLevel, setStudioMicLevel] = useState(0);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);
  const [bulkSceneText, setBulkSceneText] = useState("");
  const [isRecordingCloneSample, setIsRecordingCloneSample] = useState(false);
  const [isProcessingCloneSample, setIsProcessingCloneSample] = useState(false);
  const [isPlayingCloneSample, setIsPlayingCloneSample] = useState(false);
  const [isPreviewingVoice, setIsPreviewingVoice] = useState(false);
  const [elevenLabsVoices, setElevenLabsVoices] = useState<ElevenLabsVoiceOption[]>(ELEVENLABS_DEFAULT_VOICES);
  const [isLoadingElevenVoices, setIsLoadingElevenVoices] = useState(false);
  const [elevenVoicesNotice, setElevenVoicesNotice] = useState<string | null>(null);
  const elevenVoicesFetchedRef = useRef(false);

  const ttsMode: TtsEngineMode = project.ttsEngine || "auto";
  const chatterboxPreset: ChatterboxPresetId = project.chatterboxPreset || "default";
  const activeElevenLabsVoiceId =
    project.elevenLabsVoiceId && elevenLabsVoices.some((v) => v.id === project.elevenLabsVoiceId)
      ? project.elevenLabsVoiceId
      : elevenLabsVoices[0]?.id || ELEVENLABS_DEFAULT_VOICES[0].id;
  const selectedElevenVoiceName =
    elevenLabsVoices.find((v) => v.id === activeElevenLabsVoiceId)?.name || "ElevenLabs";

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const cloneSampleRecorderRef = useRef<MediaRecorder | null>(null);
  const cloneSamplePreviewRef = useRef<HTMLAudioElement | null>(null);
  const studioRecorderRef = useRef<MediaRecorder | null>(null);
  const studioTimerRef = useRef<number | null>(null);
  const studioLevelRafRef = useRef<number | null>(null);
  const studioAudioCtxRef = useRef<AudioContext | null>(null);
  const audioPreviewRef = useRef<HTMLAudioElement | null>(null);

  const loadElevenLabsVoices = async (isManualRefresh = false) => {
    setIsLoadingElevenVoices(true);
    try {
      const res = await getJson<{
        configured: boolean;
        voices: ElevenLabsVoiceOption[];
        source?: "indonesian" | "account_fallback" | "unconfigured";
        sharedError?: string;
      }>(`/api/elevenlabs/voices?refresh=1&t=${Date.now()}`);

      if (!res?.configured) {
        setElevenLabsVoices(ELEVENLABS_DEFAULT_VOICES);
        setElevenVoicesNotice(
          "ELEVENLABS_API_KEY belum aktif di server — menampilkan preset Indonesia dasar."
        );
        return;
      }

      if (Array.isArray(res.voices) && res.voices.length > 0) {
        setElevenLabsVoices(res.voices);
        if (res.source === "indonesian") {
          elevenVoicesFetchedRef.current = true;
          setElevenVoicesNotice(null);
        } else {
          setElevenVoicesNotice(
            `Voice Library Indonesia belum termuat (${res.sharedError || "periksa izin API key ElevenLabs"}) — sementara menampilkan suara akun.`
          );
        }
      } else {
        setElevenLabsVoices(ELEVENLABS_DEFAULT_VOICES);
        setElevenVoicesNotice(
          res.sharedError
            ? `Daftar suara Indonesia gagal dimuat (${res.sharedError}) — menampilkan preset dasar.`
            : "Belum ada suara Indonesia ditemukan — menampilkan preset dasar."
        );
      }
    } catch {
      if (isManualRefresh) {
        setElevenVoicesNotice("Gagal menyegarkan daftar suara ElevenLabs dari server.");
      }
    } finally {
      setIsLoadingElevenVoices(false);
    }
  };

  useEffect(() => {
    if (ttsMode !== "elevenlabs" || elevenVoicesFetchedRef.current) return;
    void loadElevenLabsVoices(false);
  }, [ttsMode]);

  useEffect(() => {
    return () => {
      if (studioTimerRef.current) window.clearInterval(studioTimerRef.current);
      if (studioLevelRafRef.current) cancelAnimationFrame(studioLevelRafRef.current);
      studioAudioCtxRef.current?.close().catch(() => {});
      audioPreviewRef.current?.pause();
      cloneSamplePreviewRef.current?.pause();
    };
  }, []);

  const selectedIdea = useMemo(
    () => project.ideas.find((i) => i.id === project.selectedIdeaId) || null,
    [project.ideas, project.selectedIdeaId]
  );

  const scriptPrompt = useMemo(
    () => buildScriptPrompt(project, selectedIdea, activeStyle),
    [project, selectedIdea, activeStyle]
  );

  const charSpec = useMemo(
    () => resolveCharacterSpec(project),
    [project.characterId, project.customCharacters, project.characterProfile]
  );

  const handleApplyRelayScript = (rawText: string) => {
    const { scenes: parsedScenes, seo, artDirectorStyle } = parseScriptBundleResponse(rawText);
    onUpdateProject({
      scenes: parsedScenes,
      ...(seo ? { seo } : {}),
      ...(artDirectorStyle ? { artDirectorStyle } : {}),
    });
    onClearScriptError();
    setShowScriptRelay(false);
  };

  const updateScene = (sceneId: string, patch: Partial<SceneItem>) => {
    onUpdateProject({
      scenes: project.scenes.map((sc) => (sc.id === sceneId ? { ...sc, ...patch } : sc)),
    });
  };

  const addBlankScene = () => {
    if (project.scenes.length >= MAX_SCENES) return;
    const moods: SceneMood[] = ["paper", "dusk", "night"];
    const cameras: CameraMotion[] = ["push", "pan-right", "pull", "tilt-up", "orbit", "pan-left"];
    const newScene: SceneItem = {
      id: `sc-${Date.now()}`,
      headline: "Poin Tambahan",
      narasi: "Tulis kalimat narasi untuk scene ini.",
      visualCue: "",
      motionPreset: project.scenes.length % 2 === 1 ? "quote_callout" : "kinetic_type",
      camera: cameras[project.scenes.length % cameras.length],
      illustration2d: "auto",
      sceneMood: moods[project.scenes.length % moods.length],
      statValue: "",
      statLabel: "",
      bullets: [],
      photoIndex: -1,
      durationSec: DEFAULT_SEC_PER_SCENE,
    };
    onUpdateProject({ scenes: [...project.scenes, newScene] });
  };

  const addBulkScenes = () => {
    const lines = bulkSceneText
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
    if (lines.length === 0) return;

    const remaining = Math.max(0, MAX_SCENES - project.scenes.length);
    if (remaining === 0) {
      setAudioError(`Batas maksimal ${MAX_SCENES} scene telah tercapai.`);
      return;
    }

    const moods: SceneMood[] = ["paper", "dusk", "night"];
    const cameras: CameraMotion[] = ["push", "pan-right", "pull", "tilt-up", "crash", "pan-left", "orbit", "tilt-down"];
    const startIdx = project.scenes.length;
    const added: SceneItem[] = lines.slice(0, remaining).map((line, idx) => {
      const words = line.replace(/[.,!?;:"'()]+/g, " ").trim().split(/\s+/).filter(Boolean);
      const headline = words.slice(0, Math.min(4, words.length)).join(" ") || `Scene ${startIdx + idx + 1}`;
      const baseItem: SceneItem = {
        id: `sc-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
        headline,
        narasi: line,
        visualCue: "",
        motionPreset: idx % 3 === 1 ? "quote_callout" : "kinetic_type",
        camera: cameras[(startIdx + idx) % cameras.length],
        illustration2d: "auto",
        sceneMood: moods[(startIdx + idx) % moods.length],
        statValue: "",
        statLabel: "",
        bullets: [],
        photoIndex: -1,
        durationSec: DEFAULT_SEC_PER_SCENE,
      };
      return {
        ...baseItem,
        illustration2d: inferIllustration2d(baseItem),
      };
    });

    onUpdateProject({ scenes: [...project.scenes, ...added] });
    setBulkSceneText("");
    setAudioError(null);
    setVoiceNotice(`${added.length} scene baru ditambahkan (±${DEFAULT_SEC_PER_SCENE.toFixed(2).replace(".", ",")} dtk/scene).`);
  };

  const removeScene = (sceneId: string) => {
    if (project.scenes.length <= 1) return;
    onUpdateProject({ scenes: project.scenes.filter((s) => s.id !== sceneId) });
  };

  interface TtsApiResponse {
    audioBase64?: string;
    mimeType?: string;
    engine?: "gemini" | "chatterbox" | "free" | "edge" | "elevenlabs";
    cached?: boolean;
    fallbackUsed?: boolean;
    error?: string;
    code?: string;
    canTryBrowserGradio?: boolean;
    gradioBaseUrl?: string;
    tokensUsed?: number;
    tokenBalance?: number;
  }

  const formatEngineNotice = (res: TtsApiResponse, count: number): string => {
    const engineLabel =
      res.engine === "elevenlabs"
        ? `ElevenLabs Pro (${selectedElevenVoiceName})`
        : res.engine === "chatterbox"
          ? project.voiceSampleDataUrl
            ? "Chatterbox Indonesia (Voice Cloning Aktif)"
            : "Chatterbox Indonesia (Tanpa Limit)"
          : res.engine === "free" || res.engine === "edge"
            ? res.fallbackUsed
              ? "Suara Indonesia Gratis (cadangan otomatis saat server sibuk)"
              : "Suara Indonesia Gratis (tanpa kuota Gemini)"
            : "Gemini AI TTS";
    const cacheTag =
      res.engine === "elevenlabs"
        ? res.cached
          ? " · Dari Cache Server (0 token)"
          : typeof res.tokensUsed === "number"
            ? ` · -${res.tokensUsed} Token AI`
            : ""
        : res.cached
          ? " · Dari Cache Server (0 kuota)"
          : " · Hemat Kuota";
    return `Suara untuk ${count} scene siap via ${engineLabel}${cacheTag}.`;
  };

  const hasAudibleSignal = (buffer: AudioBuffer): boolean => {
    for (let c = 0; c < buffer.numberOfChannels; c++) {
      const ch = buffer.getChannelData(c);
      for (let i = 0; i < ch.length; i += 8) {
        if (Math.abs(ch[i]) >= 0.005) return true;
      }
    }
    return false;
  };

  const togglePlayCloneSample = () => {
    if (!project.voiceSampleDataUrl) return;
    if (isPlayingCloneSample) {
      cloneSamplePreviewRef.current?.pause();
      setIsPlayingCloneSample(false);
      return;
    }
    cloneSamplePreviewRef.current?.pause();
    const audio = new Audio(project.voiceSampleDataUrl);
    audio.onended = () => setIsPlayingCloneSample(false);
    audio.onerror = () => setIsPlayingCloneSample(false);
    audio.play().catch(() => setIsPlayingCloneSample(false));
    cloneSamplePreviewRef.current = audio;
    setIsPlayingCloneSample(true);
  };

  const handleCloneSampleUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setAudioError(null);
    setIsProcessingCloneSample(true);
    cloneSamplePreviewRef.current?.pause();
    setIsPlayingCloneSample(false);
    try {
      const audioBuffer = await decodeMediaBlobToAudioBuffer(file);
      if (audioBuffer.duration < 0.6 || !hasAudibleSignal(audioBuffer)) {
        throw new Error("File audio terlalu pendek atau tidak berisi suara bicara yang jelas.");
      }
      const { dataUrl, durationSec } = await encodeCloneReferenceWavDataUrl(audioBuffer, 9);
      onUpdateProject({
        voiceSampleDataUrl: dataUrl,
        voiceSampleName: `${file.name} (${durationSec.toFixed(1)} dtk · Mono 24kHz)`,
      });
      setVoiceNotice(
        `Sampel suara "${file.name}" siap untuk kloning narator Chatterbox Indonesia. Klik Generate untuk membuat suara kloning.`
      );
    } catch (err) {
      setAudioError(
        err instanceof Error
          ? err.message
          : "Gagal membaca file sampel suara. Gunakan file WAV, MP3, M4A, OGG, atau MP4."
      );
    } finally {
      setIsProcessingCloneSample(false);
    }
  };

  const toggleCloneSampleRecording = async () => {
    if (isRecordingCloneSample && cloneSampleRecorderRef.current) {
      cloneSampleRecorderRef.current.stop();
      setIsRecordingCloneSample(false);
      return;
    }
    try {
      setAudioError(null);
      cloneSamplePreviewRef.current?.pause();
      setIsPlayingCloneSample(false);
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        setIsProcessingCloneSample(true);
        try {
          const blob = new Blob(chunks, { type: recorder.mimeType || "audio/webm" });
          const audioBuffer = await decodeMediaBlobToAudioBuffer(blob);
          if (audioBuffer.duration < 0.6 || !hasAudibleSignal(audioBuffer)) {
            throw new Error("Rekaman terlalu pendek atau tidak terdengar suara.");
          }
          const { dataUrl, durationSec } = await encodeCloneReferenceWavDataUrl(audioBuffer, 9);
          onUpdateProject({
            voiceSampleDataUrl: dataUrl,
            voiceSampleName: `Rekaman Mikrofon (${durationSec.toFixed(1)} dtk · Mono 24kHz)`,
          });
          setVoiceNotice("Sampel suara rekaman mikrofon siap untuk kloning narator Chatterbox Indonesia.");
        } catch (err) {
          setAudioError(err instanceof Error ? err.message : "Rekaman terlalu pendek atau gagal diproses.");
        } finally {
          setIsProcessingCloneSample(false);
        }
      };
      cloneSampleRecorderRef.current = recorder;
      recorder.start();
      setIsRecordingCloneSample(true);
    } catch {
      setAudioError("Izin mikrofon ditolak atau tidak tersedia.");
    }
  };

  const requestTtsWithCloneSupport = async (payload: {
    text: string;
    voiceName: VoiceName;
    speakingStyle: string;
    ttsMode: TtsEngineMode;
    chatterboxPreset: ChatterboxPresetId;
    referenceAudioDataUrl?: string;
    elevenLabsApiKey?: string;
    elevenLabsVoiceId?: string;
  }): Promise<TtsApiResponse> => {
    const isCloning = payload.ttsMode === "chatterbox" && Boolean(payload.referenceAudioDataUrl);
    let serverData: TtsApiResponse = {};
    let resOk = false;
    let resStatus = 500;

    try {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (payload.ttsMode === "elevenlabs" && auth.currentUser) {
        try {
          const idToken = await auth.currentUser.getIdToken();
          if (idToken) headers.Authorization = `Bearer ${idToken}`;
        } catch {
          // fallback to memberCode
        }
      }
      const res = await fetch("/api/gemini/tts", {
        method: "POST",
        headers,
        body: JSON.stringify({
          ...payload,
          ...(payload.ttsMode === "elevenlabs"
            ? {
                userEmail: activeUserEmail,
                memberCode,
              }
            : {}),
        }),
      });
      resOk = res.ok;
      resStatus = res.status;
      const rawText = await res.text();
      const trimmed = rawText.trim();
      if (trimmed && !trimmed.startsWith("<")) {
        serverData = JSON.parse(trimmed) as TtsApiResponse;
      }
    } catch {
      if (!isCloning) {
        throw new Error("Gagal terhubung ke server. Periksa koneksi internet lalu coba lagi.");
      }
    }

    if (typeof serverData.tokenBalance === "number" && activeUserEmail) {
      applyServerTokenState(activeUserEmail, serverData.tokenBalance);
      void syncAiTokensFromServer(activeUserEmail);
    }

    if (resOk && serverData.audioBase64 && (!isCloning || serverData.engine === "chatterbox")) {
      return serverData;
    }

    // If Chatterbox voice cloning is active and server failed (e.g. ZeroGPU IP limit) or tried returning Edge,
    // NEVER accept Edge TTS — run Gradio directly from the browser using the user's own session/IP.
    if (isCloning) {
      if (serverData.canTryBrowserGradio || !resOk || serverData.engine !== "chatterbox") {
        setVoiceNotice("Menghubungkan kloning suara langsung ke server Chatterbox GPU...");
        try {
          const directRes = await synthesizeChatterboxViaBrowserGradio({
            text: payload.text,
            speakingStyle: payload.speakingStyle,
            chatterboxPreset: payload.chatterboxPreset,
            referenceAudioDataUrl: payload.referenceAudioDataUrl,
            gradioBaseUrl: serverData.gradioBaseUrl,
          });
          return {
            audioBase64: directRes.audioBase64,
            mimeType: directRes.mimeType,
            engine: "chatterbox",
            cached: false,
            fallbackUsed: false,
          };
        } catch (browserErr) {
          const detail = browserErr instanceof Error ? browserErr.message : String(browserErr);
          throw new Error(
            `Gagal mengkloning contoh suara di Chatterbox: ${detail}. Sistem tidak mengalihkan ke suara Edge agar hasil tetap memakai contoh suara Anda.`
          );
        }
      }
      throw new Error(
        serverData.error || `Gagal mengkloning contoh suara di Chatterbox (HTTP ${resStatus}).`
      );
    }

    if (!resOk) {
      if (serverData.code === "TOKEN_REQUIRED" || resStatus === 402) {
        onOpenTokenModal?.();
      }
      throw new Error(serverData.error || `Gagal membuat suara (${resStatus}).`);
    }
    return serverData;
  };

  const hasElevenLabsToken = tokenBalance > 0;

  const handlePreviewSelectedVoice = async () => {
    if (isPreviewingVoice) {
      audioPreviewRef.current?.pause();
      setIsPreviewingVoice(false);
      return;
    }
    if (ttsMode === "elevenlabs" && !hasElevenLabsToken) {
      setAudioError("Suara ElevenLabs Pro khusus pemilik Token AI. Silakan isi Token AI terlebih dahulu.");
      onOpenTokenModal?.();
      return;
    }
    setAudioError(null);
    setIsPreviewingVoice(true);
    try {
      const data = await requestTtsWithCloneSupport({
        text: "Halo! Ini contoh suara narator untuk video animasi kamu.",
        voiceName: project.voiceName,
        speakingStyle: project.speakingStyle,
        ttsMode,
        chatterboxPreset,
        referenceAudioDataUrl: ttsMode === "chatterbox" ? project.voiceSampleDataUrl : undefined,
        elevenLabsVoiceId: ttsMode === "elevenlabs" ? activeElevenLabsVoiceId : undefined,
      });
      if (!data.audioBase64) {
        throw new Error("Contoh suara gagal dibuat.");
      }
      const url = `data:${data.mimeType || "audio/wav"};base64,${data.audioBase64}`;
      audioPreviewRef.current?.pause();
      const audio = new Audio(url);
      audio.playbackRate = project.playbackSpeed || 1.0;
      audioPreviewRef.current = audio;
      audio.onended = () => setIsPreviewingVoice(false);
      audio.onerror = () => setIsPreviewingVoice(false);
      await audio.play();
    } catch (err) {
      setIsPreviewingVoice(false);
      setAudioError(err instanceof Error ? err.message : "Gagal memutar contoh suara.");
    }
  };

  const appendExpressionTag = (scene: SceneItem, tag: string) => {
    const base = scene.narasi.trimEnd();
    updateScene(scene.id, { narasi: base ? `${base} ${tag}` : tag });
  };

  const FEMALE_GEMINI_VOICES = new Set(["Aoede", "Kore", "Leda"]);
  const MALE_GEMINI_SLOT: Record<string, number> = {
    Puck: 0,
    Charon: 1,
    Fenrir: 2,
    Orus: 3,
    Zephyr: 4,
    Zubenelgenubi: 5,
  };
  const FEMALE_GEMINI_SLOT: Record<string, number> = {
    Aoede: 0,
    Kore: 1,
    Leda: 2,
  };

  const resolveSceneElevenLabsVoice = (scene: SceneItem): { id: string; name: string } => {
    const manualId = scene.speakerElevenLabsVoiceId?.trim();
    if (manualId && elevenLabsVoices.some((v) => v.id === manualId)) {
      const found = elevenLabsVoices.find((v) => v.id === manualId);
      return { id: manualId, name: found?.name || "ElevenLabs" };
    }
    if (scene.speakerVoice) {
      const isFemale = FEMALE_GEMINI_VOICES.has(scene.speakerVoice);
      const indoPool = elevenLabsVoices.filter(
        (v) => v.language === "id" || /indonesia|🇮🇩/i.test(v.label)
      );
      const pool = indoPool.length > 0 ? indoPool : elevenLabsVoices;
      const genderPool = pool.filter((v) => {
        if (v.gender) return v.gender === (isFemale ? "female" : "male");
        return isFemale ? /wanita|female/i.test(v.label) : /pria|male/i.test(v.label);
      });
      const candidates = genderPool.length > 0 ? genderPool : pool;
      if (candidates.length > 0) {
        const slot = isFemale
          ? (FEMALE_GEMINI_SLOT[scene.speakerVoice] ?? 0)
          : (MALE_GEMINI_SLOT[scene.speakerVoice] ?? 0);
        const picked = candidates[slot % candidates.length];
        return { id: picked.id, name: picked.name };
      }
    }
    return { id: activeElevenLabsVoiceId, name: selectedElevenVoiceName };
  };

  const generateVoiceForScene = async (scene: SceneItem): Promise<{ scene: SceneItem; res: TtsApiResponse }> => {
    const effectiveVoice = scene.speakerVoice || project.voiceName;
    const effectiveElevenLabs = resolveSceneElevenLabsVoice(scene);
    const data = await requestTtsWithCloneSupport({
      text: scene.narasi,
      voiceName: effectiveVoice,
      speakingStyle: project.speakingStyle,
      ttsMode,
      chatterboxPreset,
      referenceAudioDataUrl: ttsMode === "chatterbox" ? project.voiceSampleDataUrl : undefined,
      elevenLabsVoiceId: ttsMode === "elevenlabs" ? effectiveElevenLabs.id : undefined,
    });
    if (!data.audioBase64) {
      throw new Error("Suara tidak dihasilkan oleh server AI.");
    }
    const dataUrl = `data:${data.mimeType || "audio/wav"};base64,${data.audioBase64}`;
    const aligned = await analyzeAudioAndComputeWordTimings({
      ...scene,
      audioDataUrl: dataUrl,
    });
    return {
      res: data,
      scene: {
        ...scene,
        audioDataUrl: dataUrl,
        audioSource: "ai",
        durationSec: aligned.durationSec,
        wordTimings: aligned.wordTimings,
      },
    };
  };

  const build2dAuthHeaders = async (): Promise<Record<string, string>> => {
    const headers: Record<string, string> = {};
    if (auth.currentUser) {
      try {
        const idToken = await auth.currentUser.getIdToken();
        if (idToken) headers.Authorization = `Bearer ${idToken}`;
      } catch {
        // fallback to memberCode
      }
    }
    return headers;
  };

  const motionQuality = project.motionQuality === "high" ? "high" : "standard";
  const tierTokenCost = motionQuality === "high" ? tierTokenCosts.high : tierTokenCosts.standard;

  const handleGenerate2dForScene = async (scene: SceneItem) => {
    if (!activeUserEmail && !auth.currentUser) {
      setAudioError("Animasi 2D AI khusus pengguna yang memiliki Token AI. Silakan masuk akun terlebih dahulu.");
      return;
    }
    if (tokenBalance < tierTokenCost) {
      setAudioError(
        `Animasi 2D AI (${motionQuality === "high" ? "High" : "Standar"}) membutuhkan minimal ${tierTokenCost} Token AI per scene. Silakan isi Token AI terlebih dahulu.`
      );
      onOpenTokenModal?.();
      return;
    }
    setAudioError(null);
    setVoiceNotice(null);
    setDrawing2dSceneId(scene.id);
    const sceneIndex = Math.max(0, project.scenes.findIndex((s) => s.id === scene.id));
    try {
      const headers = await build2dAuthHeaders();
      const data = await runAsyncMotionJob<{
        code?: string;
        sfxCues?: SfxCue[];
        tokensUsed?: number;
        tokenBalance?: number;
      }>(
        "/api/gemini/draw-2d/start",
        {
          project,
          activeStyle,
          headline: scene.headline,
          narasi: scene.narasi,
          visualAction: scene.visualAction || "",
          emphasis: scene.emphasis || "",
          camera: scene.camera || "auto",
          sceneIndex,
          styleName: activeStyleName,
          durationSec: scene.durationSec,
          qualityTier: motionQuality,
          userEmail: activeUserEmail,
          memberCode,
        },
        headers,
        (progressText) => setVoiceNotice(progressText)
      );
      if (typeof data.tokenBalance === "number" && activeUserEmail) {
        applyServerTokenState(activeUserEmail, data.tokenBalance);
        void syncAiTokensFromServer(activeUserEmail);
      }
      if (!data.code) {
        throw new Error("AI belum mengembalikan gambar 2D.");
      }
      updateScene(scene.id, {
        customCode: data.code,
        customCodeRatio: "9:16",
        sfxCues: Array.isArray(data.sfxCues) ? data.sfxCues : scene.sfxCues,
      });
      setVoiceNotice(`Animasi @advanced + SFX berhasil digambar untuk "${scene.headline || "Scene"}".`);
    } catch (err) {
      setAudioError(err instanceof Error ? err.message : "Gagal menggambar animasi 2D AI.");
    } finally {
      setDrawing2dSceneId(null);
    }
  };

  const handleGenerateAll2d = async () => {
    if (project.scenes.length === 0 || isBatchDrawing2d) return;
    if (!activeUserEmail && !auth.currentUser) {
      setAudioError("Animasi 2D AI khusus pengguna yang memiliki Token AI. Silakan masuk akun terlebih dahulu.");
      return;
    }

    const chunkSize = Math.max(1, Math.min(6, project.sceneBatchSize || 3));
    const pendingRuns = buildPendingSceneRuns(project.scenes, chunkSize);
    const runsToExecute =
      pendingRuns.length > 0
        ? pendingRuns
        : buildPendingSceneRuns(project.scenes, chunkSize, { forceAll: true });
    const scenesToRunCount = runsToExecute.reduce((sum, r) => sum + r.count, 0);
    const neededTokens = scenesToRunCount * tierTokenCost;

    if (tokenBalance < neededTokens) {
      setAudioError(
        `Animasi ${scenesToRunCount} scene (${motionQuality === "high" ? "High" : "Standar"}) membutuhkan ${neededTokens.toLocaleString("id-ID")} Token AI (${tierTokenCost} token/scene). Silakan isi Token AI terlebih dahulu.`
      );
      onOpenTokenModal?.();
      return;
    }
    setAudioError(null);
    setVoiceNotice(null);
    setIsBatchDrawing2d(true);

    const updatedScenes = [...project.scenes];
    let doneCount = 0;
    let currentRunStart = runsToExecute[0]?.startIdx ?? 0;

    try {
      const headers = await build2dAuthHeaders();
      for (const run of runsToExecute) {
        currentRunStart = run.startIdx;
        setDrawing2dSceneId(updatedScenes[run.startIdx].id);
        const rangeLabel =
          run.count > 1 ? `Scene ${run.startIdx + 1}–${run.startIdx + run.count}` : `Scene ${run.startIdx + 1}`;
        setVoiceNotice(
          `Menggambar ${rangeLabel} (${doneCount}/${scenesToRunCount} selesai)...`
        );
        const data = await runAsyncMotionJob<{
          results?: { sceneIndex: number; code: string; sfxCues: SfxCue[] }[];
          tokenBalance?: number;
        }>(
          "/api/gemini/draw-batch/start",
          {
            project: { ...project, scenes: updatedScenes },
            activeStyle,
            sceneStartIndex: run.startIdx,
            batchSize: run.count,
            qualityTier: motionQuality,
            userEmail: activeUserEmail,
            memberCode,
          },
          headers,
          (progressText) => setVoiceNotice(`${progressText} (${doneCount}/${scenesToRunCount} selesai)`)
        );
        if (typeof data.tokenBalance === "number" && activeUserEmail) {
          applyServerTokenState(activeUserEmail, data.tokenBalance);
          void syncAiTokensFromServer(activeUserEmail);
        }
        if (data.results && data.results.length > 0) {
          for (const item of data.results) {
            if (updatedScenes[item.sceneIndex]) {
              updatedScenes[item.sceneIndex] = {
                ...updatedScenes[item.sceneIndex],
                customCode: item.code,
                customCodeRatio: "9:16",
                sfxCues: item.sfxCues,
              };
              doneCount++;
            }
          }
          onUpdateProject({ scenes: [...updatedScenes] });
        }
      }

      if (doneCount > 0) {
        setVoiceNotice(
          `Selesai! ${doneCount} scene mendapat animasi @advanced penuh + efek suara sinkron.`
        );
      } else {
        setAudioError("Belum ada scene 2D yang berhasil dibuat. Silakan coba lagi.");
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Gagal menggambar animasi 2D AI.";
      const totalReady = updatedScenes.filter((s) => isSceneVisualGenerated(s)).length;
      const resumeHint =
        totalReady > 0
          ? ` Scene sebelumnya sudah tersimpan (${totalReady}/${updatedScenes.length}) — klik lagi untuk melanjutkan dari Scene ${currentRunStart + 1}.`
          : "";
      setAudioError(`${msg}${resumeHint}`);
    } finally {
      setDrawing2dSceneId(null);
      setIsBatchDrawing2d(false);
    }
  };

  const handleGenerateSingleVoice = async (scene: SceneItem) => {
    if (!scene.narasi.trim()) return;
    if (ttsMode === "elevenlabs" && !hasElevenLabsToken) {
      setAudioError("Suara ElevenLabs Pro khusus pemilik Token AI. Silakan isi Token AI terlebih dahulu.");
      onOpenTokenModal?.();
      return;
    }
    setAudioError(null);
    setOwnSuccessMsg(null);
    setVoiceNotice(null);
    setGeneratingSceneId(scene.id);
    try {
      const { scene: updated, res } = await generateVoiceForScene(scene);
      updateScene(scene.id, {
        audioDataUrl: updated.audioDataUrl,
        audioSource: updated.audioSource,
        durationSec: updated.durationSec,
      });
      setVoiceNotice(formatEngineNotice(res, 1));
    } catch (err) {
      setAudioError(err instanceof Error ? err.message : "Gagal membuat suara.");
    } finally {
      setGeneratingSceneId(null);
    }
  };

  const handleGenerateAllVoices = async () => {
    const scenesWithText = project.scenes.filter((s) => s.narasi.trim().length > 0);
    if (scenesWithText.length === 0) return;

    if (ttsMode === "elevenlabs" && !hasElevenLabsToken) {
      setAudioError("Suara ElevenLabs Pro khusus pemilik Token AI. Silakan isi Token AI terlebih dahulu.");
      onOpenTokenModal?.();
      return;
    }

    setAudioError(null);
    setOwnSuccessMsg(null);
    setVoiceNotice(null);
    setIsBatchGenerating(true);

    try {
      // Skip scenes that already have audio when only some scenes are missing
      const missingScenes = scenesWithText.filter((s) => !s.audioDataUrl);
      const targetScenes = missingScenes.length > 0 ? missingScenes : scenesWithText;

      if (targetScenes.length === 1) {
        setGeneratingSceneId(targetScenes[0].id);
        const { scene: updated, res } = await generateVoiceForScene(targetScenes[0]);
        updateScene(updated.id, {
          audioDataUrl: updated.audioDataUrl,
          audioSource: updated.audioSource,
          durationSec: updated.durationSec,
        });
        setVoiceNotice(formatEngineNotice(res, 1));
        return;
      }

      // Process in safe chunks grouped by effective speaker voice (Gemini OR ElevenLabs!) so multi-character dialogue keeps distinct voices!
      const CHUNK_SIZE = ttsMode === "chatterbox" ? 3 : 12;
      const chunks: {
        groupKey: string;
        voice: VoiceName;
        elevenId?: string;
        displayLabel: string;
        scenes: SceneItem[];
      }[] = [];
      for (const sc of targetScenes) {
        const scVoice: VoiceName = sc.speakerVoice || project.voiceName;
        const scEleven = ttsMode === "elevenlabs" ? resolveSceneElevenLabsVoice(sc) : null;
        const groupKey = scEleven ? `el:${scEleven.id}` : `gm:${scVoice}`;
        const displayLabel = scEleven ? scEleven.name : scVoice;
        const last = chunks[chunks.length - 1];
        if (last && last.groupKey === groupKey && last.scenes.length < CHUNK_SIZE) {
          last.scenes.push(sc);
        } else {
          chunks.push({
            groupKey,
            voice: scVoice,
            elevenId: scEleven?.id,
            displayLabel,
            scenes: [sc],
          });
        }
      }

      let latestScenes = [...project.scenes];
      let lastRes: TtsApiResponse | null = null;
      const totalChunks = chunks.length;

      for (let c = 0; c < totalChunks; c++) {
        const chunkGroup = chunks[c];
        const chunk = chunkGroup.scenes;
        const chunkVoice = chunkGroup.voice;
        if (totalChunks > 1) {
          setVoiceNotice(
            `Membuat suara ${chunkGroup.displayLabel} ${
              ttsMode === "chatterbox"
                ? "(Chatterbox)"
                : ttsMode === "elevenlabs"
                  ? "(ElevenLabs)"
                  : "(AI)"
            } · bagian ${c + 1}/${totalChunks} (${chunk.length} scene)...`
          );
        }

        if (chunk.length === 1) {
          setGeneratingSceneId(chunk[0].id);
          const { scene: updated, res } = await generateVoiceForScene(chunk[0]);
          lastRes = res;
          latestScenes = latestScenes.map((sc) => (sc.id === updated.id ? updated : sc));
          onUpdateProject({ scenes: latestScenes });
          continue;
        }

        const combinedText = chunk.map((s) => s.narasi.trim()).join(" ... ");
        const res = await requestTtsWithCloneSupport({
          text: combinedText,
          voiceName: chunkVoice,
          speakingStyle: project.speakingStyle,
          ttsMode,
          chatterboxPreset,
          referenceAudioDataUrl: ttsMode === "chatterbox" ? project.voiceSampleDataUrl : undefined,
          elevenLabsVoiceId: ttsMode === "elevenlabs" ? chunkGroup.elevenId || activeElevenLabsVoiceId : undefined,
        });
        lastRes = res;

        if (!res.audioBase64) {
          throw new Error("Suara tidak dihasilkan oleh server.");
        }

        const audioBlob = base64ToBlob(res.audioBase64, res.mimeType || "audio/wav");
        const audioBuffer = await decodeMediaBlobToAudioBuffer(audioBlob);
        const totalSecAudio = Math.max(1, audioBuffer.duration);

        const weights = chunk.map((sc) => estimateIndonesianSpeechWeight(sc.narasi || sc.headline || ""));
        const totalWeight = weights.reduce((a, b) => a + b, 0);

        let cursor = 0;
        const slicedMap = new Map<string, { dataUrl: string; durationSec: number; wordTimings: SceneItem["wordTimings"] }>();

        for (let i = 0; i < chunk.length; i++) {
          const share = (weights[i] / totalWeight) * totalSecAudio;
          const start = cursor;
          const rawEnd = cursor + share;
          const end =
            i === chunk.length - 1
              ? totalSecAudio
              : findSilenceCutSec(audioBuffer, rawEnd, start + 0.8, totalSecAudio - 0.6);
          cursor = end;

          const { dataUrl } = await sliceAudioBufferToWavDataUrl(audioBuffer, start, end);
          const aligned = await analyzeAudioAndComputeWordTimings({
            ...chunk[i],
            audioDataUrl: dataUrl,
          });
          slicedMap.set(chunk[i].id, {
            dataUrl,
            durationSec: aligned.durationSec,
            wordTimings: aligned.wordTimings,
          });
        }

        latestScenes = latestScenes.map((sc) => {
          const slice = slicedMap.get(sc.id);
          if (!slice) return sc;
          return {
            ...sc,
            audioDataUrl: slice.dataUrl,
            audioSource: "ai",
            durationSec: slice.durationSec,
            wordTimings: slice.wordTimings,
          };
        });
        onUpdateProject({ scenes: latestScenes });
      }

      if (lastRes) {
        setVoiceNotice(formatEngineNotice(lastRes, targetScenes.length));
      }
    } catch (err) {
      setAudioError(err instanceof Error ? err.message : "Gagal membuat suara semua scene.");
    } finally {
      setGeneratingSceneId(null);
      setIsBatchGenerating(false);
    }
  };

  const handleSkipVoiceover = () => {
    setAudioError(null);
    onUpdateProject({
      scenes: project.scenes.map((sc) => ({
        ...sc,
        audioDataUrl: undefined,
        audioSource: undefined,
      })),
    });
    onNext();
  };

  const applyAudioBufferToScenes = async (
    buffer: AudioBuffer,
    sourceKind: "mic" | "upload",
    target: string,
    labelName: string
  ) => {
    if (project.scenes.length === 0) {
      throw new Error("Tambahkan minimal 1 scene naskah terlebih dahulu.");
    }

    const totalAudioSec = Math.max(0.5, buffer.duration);

    if (target !== "all") {
      const targetIdx = project.scenes.findIndex((s) => s.id === target);
      if (targetIdx === -1) {
        throw new Error("Scene target tidak ditemukan.");
      }
      const { dataUrl } = await sliceAudioBufferToWavDataUrl(buffer, 0, totalAudioSec);
      const targetScene = project.scenes[targetIdx];
      const aligned = alignWordTimingsToAudioBuffer(targetScene, buffer);
      updateScene(target, {
        audioDataUrl: dataUrl,
        audioSource: sourceKind,
        durationSec: aligned.durationSec,
        wordTimings: aligned.wordTimings,
      });
      setOwnSuccessMsg(`Suara "${labelName}" (${aligned.durationSec.toFixed(1)} dtk) diterapkan ke Scene ${targetIdx + 1}.`);
      return;
    }

    // Split proportionally across all scenes based on Indonesian syllable + pause weight, snapped to real silence valleys
    const weights = project.scenes.map((sc) => estimateIndonesianSpeechWeight(sc.narasi || sc.headline || ""));
    const totalWeight = weights.reduce((a, b) => a + b, 0);

    let cursor = 0;
    const updatedScenes: SceneItem[] = [];
    for (let i = 0; i < project.scenes.length; i++) {
      const share = (weights[i] / totalWeight) * totalAudioSec;
      const start = cursor;
      const rawEnd = cursor + share;
      const end =
        i === project.scenes.length - 1
          ? totalAudioSec
          : findSilenceCutSec(buffer, rawEnd, start + 0.8, totalAudioSec - 0.6);
      cursor = end;

      const { dataUrl } = await sliceAudioBufferToWavDataUrl(buffer, start, end);
      const aligned = await analyzeAudioAndComputeWordTimings({
        ...project.scenes[i],
        audioDataUrl: dataUrl,
      });
      updatedScenes.push({
        ...project.scenes[i],
        audioDataUrl: dataUrl,
        audioSource: sourceKind,
        durationSec: aligned.durationSec,
        wordTimings: aligned.wordTimings,
      });
    }

    onUpdateProject({ scenes: updatedScenes });
    setOwnSuccessMsg(
      `Suara "${labelName}" (${totalAudioSec.toFixed(1)} dtk) otomatis dibagi ke ${updatedScenes.length} scene.`
    );
  };

  const handleOwnMediaFile = async (file: File, targetOverride?: string) => {
    setAudioError(null);
    setOwnSuccessMsg(null);
    setIsProcessingMedia(true);
    try {
      const buffer = await decodeMediaBlobToAudioBuffer(file);
      await applyAudioBufferToScenes(buffer, "upload", targetOverride ?? ownTarget, file.name);
    } catch (err) {
      setAudioError(err instanceof Error ? err.message : "Gagal memproses file suara/video.");
    } finally {
      setIsProcessingMedia(false);
    }
  };

  const handleOwnFileInput = (e: ChangeEvent<HTMLInputElement>, targetOverride?: string) => {
    const file = e.target.files?.[0];
    if (file) {
      void handleOwnMediaFile(file, targetOverride);
    }
    e.target.value = "";
  };

  const handleDropMedia = (e: DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setIsDraggingMedia(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void handleOwnMediaFile(file);
    }
  };

  const toggleStudioRecording = async () => {
    setAudioError(null);
    setOwnSuccessMsg(null);

    if (studioRecording) {
      studioRecorderRef.current?.stop();
      setStudioRecording(false);
      if (studioTimerRef.current) {
        window.clearInterval(studioTimerRef.current);
        studioTimerRef.current = null;
      }
      if (studioLevelRafRef.current) {
        cancelAnimationFrame(studioLevelRafRef.current);
        studioLevelRafRef.current = null;
      }
      setStudioMicLevel(0);
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setAudioError("Browser tidak mendukung perekaman mikrofon.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const meterCtx = new AudioCtx();
      studioAudioCtxRef.current = meterCtx;
      const source = meterCtx.createMediaStreamSource(stream);
      const analyser = meterCtx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      const dataArr = new Uint8Array(analyser.frequencyBinCount);

      const updateLevel = () => {
        analyser.getByteFrequencyData(dataArr);
        let sum = 0;
        for (let i = 0; i < dataArr.length; i++) sum += dataArr[i];
        const avg = sum / dataArr.length;
        setStudioMicLevel(Math.min(100, Math.round((avg / 90) * 100)));
        studioLevelRafRef.current = requestAnimationFrame(updateLevel);
      };
      studioLevelRafRef.current = requestAnimationFrame(updateLevel);

      const recorder = new MediaRecorder(stream);
      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        meterCtx.close().catch(() => {});
        const blob = new Blob(chunks, { type: recorder.mimeType || "audio/webm" });
        setIsProcessingMedia(true);
        try {
          const buffer = await decodeMediaBlobToAudioBuffer(blob);
          await applyAudioBufferToScenes(buffer, "mic", ownTarget, "Rekaman Mikrofon");
        } catch (err) {
          setAudioError(err instanceof Error ? err.message : "Gagal menyimpan rekaman.");
        } finally {
          setIsProcessingMedia(false);
        }
      };

      studioRecorderRef.current = recorder;
      setStudioRecordSec(0);
      studioTimerRef.current = window.setInterval(() => {
        setStudioRecordSec((s) => s + 1);
      }, 1000);

      recorder.start();
      setStudioRecording(true);
    } catch {
      setAudioError("Izin mikrofon ditolak atau tidak tersedia.");
    }
  };

  const toggleRecording = async (scene: SceneItem) => {
    setAudioError(null);
    if (recordingSceneId === scene.id) {
      mediaRecorderRef.current?.stop();
      setRecordingSceneId(null);
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setAudioError("Browser tidak mendukung perekaman mikrofon.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      const chunks: BlobPart[] = [];

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };

      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunks, { type: "audio/webm" });
        const reader = new FileReader();
        reader.onload = async () => {
          if (typeof reader.result === "string") {
            const aligned = await analyzeAudioAndComputeWordTimings({
              ...scene,
              audioDataUrl: reader.result,
            });
            updateScene(scene.id, {
              audioDataUrl: reader.result,
              audioSource: "mic",
              durationSec: aligned.durationSec,
              wordTimings: aligned.wordTimings,
            });
          }
        };
        reader.readAsDataURL(blob);
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecordingSceneId(scene.id);
    } catch {
      setAudioError("Izin mikrofon ditolak atau tidak tersedia.");
    }
  };

  const togglePlaySceneAudio = (scene: SceneItem) => {
    if (!scene.audioDataUrl) return;
    if (playingSceneId === scene.id) {
      audioPreviewRef.current?.pause();
      setPlayingSceneId(null);
      return;
    }
    if (audioPreviewRef.current) {
      audioPreviewRef.current.pause();
    }
    const audio = new Audio(scene.audioDataUrl);
    audio.onended = () => setPlayingSceneId(null);
    audio.play().catch(() => setPlayingSceneId(null));
    audioPreviewRef.current = audio;
    setPlayingSceneId(scene.id);
  };

  const totalSec = project.scenes.reduce((acc, s) => acc + (s.durationSec || DEFAULT_SEC_PER_SCENE), 0);
  const readyVoices = project.scenes.filter((s) => Boolean(s.audioDataUrl)).length;

  return (
    <div className="space-y-6">
      {/* Selected Idea & Script Action Banner */}
      {showNaskahSection && (
        <section className="galore-card flex flex-col gap-4 bg-[#0e1529] p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-extrabold text-[#00f0ff]">Konsep aktif untuk naskah</p>
            <h2 className="mt-0.5 font-[var(--font-display)] text-xl font-extrabold leading-snug text-[#f1f5f9]">
              {selectedIdea?.title || project.topic || project.title}
            </h2>
            {selectedIdea?.hook && (
              <p className="mt-1 font-[var(--font-hand)] text-lg leading-snug text-[#cbd5e1]">“{selectedIdea.hook}”</p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              disabled={project.scenes.length === 0}
              onClick={handleCopyHumanizedScript}
              className="galore-btn inline-flex items-center gap-2 rounded-xl border border-[#22ff88]/40 bg-[#071912] px-4 py-2.5 text-xs font-extrabold text-[#22ff88] hover:bg-[#22ff88]/15 disabled:opacity-40 whitespace-nowrap shrink-0 transition"
              title="Salin narasi dengan jeda napas [napas], jeda lisan, dan intonasi manusia untuk TTS / ElevenLabs"
            >
              {copiedHumanScript ? <CheckCircle2 className="h-4 w-4 text-[#22ff88]" /> : <Mic className="h-4 w-4 text-[#22ff88]" />}
              {copiedHumanScript ? "Naskah Manusia Disalin!" : "🎭 Salin Naskah Suara Manusia"}
            </button>

            <button
              type="button"
              onClick={() => setShowScriptRelay((v) => !v)}
              className="galore-btn inline-flex items-center gap-2 rounded-xl border-white/20 bg-[#141c31] px-4 py-2.5 text-xs font-extrabold text-[#f1f5f9] hover:border-[#ff2e93] whitespace-nowrap shrink-0"
            >
              <ClipboardPaste className="h-4 w-4 text-[#ff2e93]" />
              {showScriptRelay ? "Tutup Relay Naskah" : "Salin / Tempel Naskah AI"}
            </button>

            <button
              type="button"
              disabled={isGeneratingScript}
              onClick={() => onGenerateScriptFromIdea(selectedIdea)}
              className="galore-btn inline-flex items-center gap-2 rounded-xl border-[#facc15]/60 bg-[#facc15] px-4 py-2.5 text-xs font-extrabold text-[#060913] shadow-[0_0_16px_rgba(250,204,21,0.3)] disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              {isGeneratingScript ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              {isGeneratingScript
                ? "Menyusun Naskah..."
                : project.scenes.length > 0
                  ? "Susun Ulang Naskah (AI)"
                  : "Buat Naskah Otomatis (AI)"}
            </button>
          </div>
        </section>
      )}

      {/* Voice Narrator AI Card + API Key Server Info */}
      {showSuaraSection && (
      <>
      <section className="galore-card p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-4">
          <div>
            <h3 className="font-[var(--font-display)] text-xl font-extrabold text-[#f1f5f9]">
              Buat suara narator AI
            </h3>
            <p className="mt-0.5 text-xs text-[#94a3b8]">
              Pilih karakter suara lalu klik Generate, atau pakai suara rekamanmu sendiri di bagian bawah.
            </p>
          </div>

          <button
            type="button"
            disabled={project.scenes.length === 0}
            onClick={handleSkipVoiceover}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-[#141c31] px-3.5 py-2 text-xs font-extrabold text-[#cbd5e1] transition hover:border-[#00f0ff] hover:text-[#00f0ff] disabled:opacity-45 whitespace-nowrap shrink-0"
          >
            <VolumeX className="h-3.5 w-3.5" />
            Lewati tanpa suara
          </button>
        </div>

        <div className="mt-4 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {ttsMode === "chatterbox" ? (
              <div className="min-w-0">
                <label htmlFor="chatterbox-preset" className="mb-1.5 block text-xs font-extrabold text-[#cbd5e1]">
                  Gaya Narator Chatterbox
                </label>
                <select
                  id="chatterbox-preset"
                  value={chatterboxPreset}
                  onChange={(e) =>
                    onUpdateProject({ chatterboxPreset: e.target.value as ChatterboxPresetId })
                  }
                  className="w-full rounded-xl border border-[#22ff88]/40 bg-[#070912] px-3.5 py-2.5 text-sm font-semibold text-[#f1f5f9] focus:border-[#22ff88] focus:outline-none"
                >
                  {CHATTERBOX_PRESETS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>
            ) : ttsMode === "elevenlabs" ? (
              <div className="min-w-0">
                <label htmlFor="voice-select" className="mb-1.5 flex items-center justify-between gap-2 text-xs font-extrabold text-[#cbd5e1]">
                  <span>Suara Narator ElevenLabs</span>
                  {isLoadingElevenVoices && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#00f0ff]">
                      <Loader2 className="h-3 w-3 animate-spin" />
                      Memuat...
                    </span>
                  )}
                </label>
                <div className="flex items-center gap-2">
                  <select
                    id="voice-select"
                    value={activeElevenLabsVoiceId}
                    onChange={(e) => onUpdateProject({ elevenLabsVoiceId: e.target.value })}
                    className="w-full min-w-0 rounded-xl border border-[#00f0ff]/40 bg-[#070912] px-3.5 py-2.5 text-sm font-semibold text-[#f1f5f9] focus:border-[#00f0ff] focus:outline-none"
                  >
                    {elevenLabsVoices.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => void loadElevenLabsVoices(true)}
                    disabled={isLoadingElevenVoices}
                    title="Muat ulang daftar suara Indonesia ElevenLabs"
                    aria-label="Muat ulang daftar suara Indonesia ElevenLabs"
                    className="inline-flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-xl border border-white/15 bg-[#070912] text-[#cbd5e1] transition hover:border-[#00f0ff]/60 hover:text-[#00f0ff] disabled:opacity-50"
                  >
                    <RotateCcw className={`h-3.5 w-3.5 ${isLoadingElevenVoices ? "animate-spin" : ""}`} />
                  </button>
                  <button
                    type="button"
                    onClick={handlePreviewSelectedVoice}
                    title="Putar contoh suara ElevenLabs terpilih"
                    aria-label="Putar contoh suara ElevenLabs"
                    className={`inline-flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-xl border transition ${
                      isPreviewingVoice
                        ? "border-[#ff2e93] bg-[#ff2e93] text-white"
                        : "border-[#00f0ff]/40 bg-[#070912] text-[#00f0ff] hover:bg-[#00f0ff] hover:text-[#060913]"
                    }`}
                  >
                    {isPreviewingVoice ? (
                      <Square className="h-3.5 w-3.5 fill-current" />
                    ) : (
                      <Play className="h-4 w-4 fill-current translate-x-0.5" />
                    )}
                  </button>
                </div>
                {elevenVoicesNotice && (
                  <p className="mt-1.5 text-[11px] font-semibold leading-snug text-[#fbbf24]">
                    {elevenVoicesNotice}
                  </p>
                )}
              </div>
            ) : (
              <div className="min-w-0">
                <label htmlFor="voice-select" className="mb-1.5 block text-xs font-extrabold text-[#cbd5e1]">
                  Suara Narator AI
                </label>
                <div className="flex items-center gap-2">
                  <select
                    id="voice-select"
                    value={project.voiceName}
                    onChange={(e) => onUpdateProject({ voiceName: e.target.value as VoiceName })}
                    className="w-full min-w-0 rounded-xl border border-white/15 bg-[#070912] px-3.5 py-2.5 text-sm font-semibold text-[#f1f5f9] focus:border-[#00f0ff] focus:outline-none"
                  >
                    {VOICE_OPTIONS.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={handlePreviewSelectedVoice}
                    title="Putar contoh suara narator terpilih"
                    aria-label="Putar contoh suara narator"
                    className={`inline-flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-xl border transition ${
                      isPreviewingVoice
                        ? "border-[#ff2e93] bg-[#ff2e93] text-white"
                        : "border-[#00f0ff]/40 bg-[#070912] text-[#00f0ff] hover:bg-[#00f0ff] hover:text-[#060913]"
                    }`}
                  >
                    {isPreviewingVoice ? (
                      <Square className="h-3.5 w-3.5 fill-current" />
                    ) : (
                      <Play className="h-4 w-4 fill-current translate-x-0.5" />
                    )}
                  </button>
                </div>
              </div>
            )}

            <div className="min-w-0">
              <label htmlFor="speaking-style" className="mb-1.5 block text-xs font-extrabold text-[#cbd5e1]">
                Pembawaan Suara
              </label>
              <select
                id="speaking-style"
                value={project.speakingStyle}
                onChange={(e) => onUpdateProject({ speakingStyle: e.target.value })}
                className="w-full rounded-xl border border-white/15 bg-[#070912] px-3.5 py-2.5 text-sm font-semibold text-[#f1f5f9] focus:border-[#00f0ff] focus:outline-none"
              >
                {SPEAKING_STYLES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="min-w-0">
              <label htmlFor="tts-mode" className="mb-1.5 block text-xs font-extrabold text-[#cbd5e1]">
                Mesin Suara (Hemat Kuota)
              </label>
              <select
                id="tts-mode"
                value={ttsMode}
                onChange={(e) => {
                  const val = e.target.value;
                  const next: TtsEngineMode =
                    val === "chatterbox" ? "chatterbox" : val === "edge" ? "edge" : val === "elevenlabs" ? "elevenlabs" : "auto";
                  onUpdateProject({ ttsEngine: next });
                }}
                className="w-full rounded-xl border border-white/15 bg-[#070912] px-3.5 py-2.5 text-sm font-semibold text-[#f1f5f9] focus:border-[#00f0ff] focus:outline-none"
              >
                <option value="auto">Auto (Gemini + Cadangan Gratis)</option>
                <option value="chatterbox">Chatterbox Indonesia (Gratis + Voice Clone)</option>
                <option value="elevenlabs">
                  {hasElevenLabsToken
                    ? "ElevenLabs API (Pro · Pakai Token AI)"
                    : "ElevenLabs API (Pro · Khusus Token AI)"}
                </option>
                <option value="edge">Suara Cepat Gratis (Tanpa Limit)</option>
              </select>
            </div>
          </div>

          {ttsMode === "elevenlabs" && (
            <div
              className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-3.5 text-xs ${
                hasElevenLabsToken
                  ? "border-[#00f0ff]/35 bg-[#071525] text-[#bae6fd]"
                  : "border-[#ff2e93]/45 bg-[#240b19] text-[#fbcfe8]"
              }`}
            >
              <div className="flex items-start gap-2.5">
                {hasElevenLabsToken ? (
                  <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[#00f0ff]" />
                ) : (
                  <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#ff8ac2]" />
                )}
                <div>
                  <p className="font-extrabold text-[#f1f5f9]">
                    {hasElevenLabsToken
                      ? `ElevenLabs Pro Aktif · Saldo ${tokenBalance.toLocaleString("id-ID")} Token AI`
                      : "ElevenLabs Pro Khusus Pemilik Token AI"}
                  </p>
                  <p className="mt-0.5 text-[11px] opacity-85">
                    {hasElevenLabsToken
                      ? "Biaya ±10–25 token per scene (minimal 10 token, putar ulang teks sama gratis dari cache)."
                      : "Mesin suara premium ElevenLabs hanya aktif jika akun kamu memiliki saldo Token AI. Isi Token AI dulu atau pakai suara Gratis / Chatterbox."}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {!hasElevenLabsToken && (
                  <button
                    type="button"
                    onClick={() => onUpdateProject({ ttsEngine: "chatterbox" })}
                    className="rounded-xl border border-white/20 bg-[#141c31] px-3 py-1.5 text-[11px] font-extrabold text-[#f1f5f9] hover:border-[#22ff88]"
                  >
                    Pakai Suara Gratis
                  </button>
                )}
                {onOpenTokenModal && (
                  <button
                    type="button"
                    onClick={onOpenTokenModal}
                    className="galore-btn inline-flex items-center gap-1.5 rounded-xl border-[#00f0ff]/70 bg-[#00f0ff] px-3.5 py-1.5 text-[11px] font-extrabold text-[#060913] shadow-[0_0_14px_rgba(0,240,255,0.3)]"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    {hasElevenLabsToken ? "Tambah Token" : "Isi Token AI Sekarang"}
                  </button>
                )}
              </div>
            </div>
          )}

          <div className="flex flex-col gap-3 border-t border-white/10 pt-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="text-xs font-extrabold text-[#cbd5e1] whitespace-nowrap">
                Tempo / Kecepatan Narasi:
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { label: "0.85x", hint: "Santai", val: 0.85 },
                  { label: "1.0x", hint: "Normal", val: 1.0 },
                  { label: "1.1x", hint: "Reels/TikTok", val: 1.1 },
                  { label: "1.2x", hint: "Kilat", val: 1.2 },
                ].map((spd) => {
                  const current = project.playbackSpeed || 1.0;
                  const active = Math.abs(current - spd.val) < 0.04;
                  return (
                    <button
                      key={spd.label}
                      type="button"
                      onClick={() => onUpdateProject({ playbackSpeed: spd.val })}
                      className={`rounded-xl border px-3 py-1.5 text-xs font-extrabold tabular-nums transition whitespace-nowrap ${
                        active
                          ? "border-[#22ff88] bg-[#22ff88] text-[#060913] shadow-[0_0_10px_rgba(34,255,136,0.3)]"
                          : "border-white/15 bg-[#070912] text-[#94a3b8] hover:border-white/35 hover:text-white"
                      }`}
                    >
                      {spd.label} <span className="text-[10px] font-normal opacity-75">({spd.hint})</span>
                    </button>
                  );
                })}
              </div>
              <span className="text-[11px] font-semibold text-[#94a3b8]">
                *Mengatur ritme dan tempo pemutaran narator video
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              {viewMode === "all" && (
                <>
                  <button
                    type="button"
                    onClick={() => setShowScriptRelay((v) => !v)}
                    className="galore-btn inline-flex items-center gap-2 rounded-xl border-white/20 bg-[#141c31] px-4 py-2.5 text-xs font-extrabold text-[#f1f5f9] hover:border-[#ff2e93] whitespace-nowrap shrink-0"
                  >
                    <ClipboardPaste className="h-4 w-4 text-[#ff2e93]" />
                    {showScriptRelay ? "Tutup Relay Naskah" : "Salin / Tempel Naskah AI"}
                  </button>

                  <div className="inline-flex items-center rounded-xl border border-white/15 bg-[#070912] p-0.5 shrink-0">
                    <button
                      type="button"
                      disabled={isBatchDrawing2d}
                      onClick={() => onUpdateProject({ motionQuality: "standard" })}
                      className={`rounded-lg px-2.5 py-1.5 text-[11px] font-extrabold transition ${
                        motionQuality === "standard"
                          ? "bg-[#0c2138] text-[#00f0ff]"
                          : "text-[#94a3b8] hover:text-[#f1f5f9]"
                      }`}
                    >
                      Standar · {tierTokenCosts.standard}
                    </button>
                    <button
                      type="button"
                      disabled={isBatchDrawing2d}
                      onClick={() => onUpdateProject({ motionQuality: "high" })}
                      className={`rounded-lg px-2.5 py-1.5 text-[11px] font-extrabold transition ${
                        motionQuality === "high"
                          ? "bg-[#2b1408] text-[#ff9853]"
                          : "text-[#94a3b8] hover:text-[#f1f5f9]"
                      }`}
                    >
                      High · {tierTokenCosts.high}
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={handleGenerateAll2d}
                    disabled={isBatchDrawing2d || project.scenes.length === 0}
                    className="galore-btn inline-flex items-center gap-2 rounded-xl border-[#22ff88]/55 bg-[#0d241b] px-4 py-2.5 text-xs font-extrabold text-[#bbf7d0] hover:bg-[#22ff88] hover:text-[#060913] disabled:opacity-50 whitespace-nowrap shrink-0"
                  >
                    {isBatchDrawing2d ? <Loader2 className="h-4 w-4 animate-spin" /> : <Brush className="h-4 w-4" />}
                    {isBatchDrawing2d
                      ? "Menggambar 2D..."
                      : (() => {
                          const readyCount = project.scenes.filter((s) => isSceneVisualGenerated(s)).length;
                          const nextMissingIdx = project.scenes.findIndex((s) => !isSceneVisualGenerated(s));
                          if (readyCount > 0 && nextMissingIdx >= 0) {
                            return `Lanjutkan dari Scene ${nextMissingIdx + 1} (${project.scenes.length - readyCount} sisa)`;
                          }
                          return nextMissingIdx >= 0
                            ? "Animasikan Semua Scene 2D (AI)"
                            : "Gambar Ulang Semua 2D (AI)";
                        })()}
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={handleGenerateAllVoices}
                disabled={isBatchGenerating || project.scenes.length === 0}
                className="galore-btn inline-flex items-center gap-2 rounded-xl border-[#00f0ff]/70 bg-[#00f0ff] px-5 py-2.5 text-sm font-extrabold text-[#060913] shadow-[0_0_20px_rgba(0,240,255,0.4)] disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                {isBatchGenerating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Volume2 className="h-4 w-4" />}
                {isBatchGenerating
                  ? "Membuat Suara AI..."
                  : readyVoices > 0 && readyVoices < project.scenes.length
                  ? `Isi ${project.scenes.length - readyVoices} Scene Kosong`
                  : ttsMode === "chatterbox"
                    ? "Generate Chatterbox ID"
                    : ttsMode === "elevenlabs"
                      ? `Generate suara ${selectedElevenVoiceName}`
                      : `Generate suara ${project.voiceName}`}
              </button>
            </div>
          </div>
        </div>

        {/* Chatterbox Indonesia Voice Cloning Sample Picker */}
        {ttsMode === "chatterbox" && (
          <div className="mt-4 rounded-2xl border border-[#22ff88]/35 bg-[#091916] p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-extrabold text-[#bbf7d0]">
                  Chatterbox Indonesia · Kloning Suara Narator Bebas (Opsional)
                </p>
                <p className="mt-0.5 text-[11px] text-[#94a3b8]">
                  Kosongkan untuk memakai suara default Indonesia, atau unggah/rekam 5–12 detik contoh suara narator mana pun untuk ditiru di semua scene.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#22ff88]/50 bg-[#0d2822] px-3 py-1.5 text-xs font-extrabold text-[#bbf7d0] transition hover:bg-[#22ff88] hover:text-[#060913]">
                  {isProcessingCloneSample ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Upload className="h-3.5 w-3.5" />
                  )}
                  Unggah Contoh Suara
                  <input
                    type="file"
                    accept="audio/*,video/mp4,video/webm,video/quicktime,.wav,.mp3,.m4a,.ogg,.aac,.flac"
                    onChange={handleCloneSampleUpload}
                    disabled={isProcessingCloneSample}
                    className="hidden"
                  />
                </label>

                <button
                  type="button"
                  onClick={toggleCloneSampleRecording}
                  disabled={isProcessingCloneSample}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-extrabold transition ${
                    isRecordingCloneSample
                      ? "border-[#ff2e93] bg-[#ff2e93] text-white"
                      : "border-white/20 bg-[#141c31] text-[#f1f5f9] hover:border-[#ff2e93]/70"
                  }`}
                >
                  {isRecordingCloneSample ? (
                    <Square className="h-3.5 w-3.5 fill-current" />
                  ) : (
                    <Mic className="h-3.5 w-3.5 text-[#ff2e93]" />
                  )}
                  {isRecordingCloneSample ? "Stop Contoh" : "Rekam Contoh 5-10 dtk"}
                </button>
              </div>
            </div>

            {project.voiceSampleDataUrl && (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#22ff88]/30 bg-[#06110e] px-3 py-2 text-xs">
                <span className="font-bold text-[#22ff88]">
                  Sampel aktif: {project.voiceSampleName || "Contoh Suara Kustom"}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={togglePlayCloneSample}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#22ff88]/45 bg-[#0d2822] px-2.5 py-1 text-[11px] font-bold text-[#bbf7d0] hover:bg-[#22ff88] hover:text-[#060913]"
                  >
                    {isPlayingCloneSample ? (
                      <Square className="h-3 w-3 fill-current" />
                    ) : (
                      <Play className="h-3 w-3 fill-current" />
                    )}
                    {isPlayingCloneSample ? "Stop Contoh" : "Putar Contoh"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      cloneSamplePreviewRef.current?.pause();
                      setIsPlayingCloneSample(false);
                      onUpdateProject({ voiceSampleDataUrl: undefined, voiceSampleName: undefined });
                    }}
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold text-[#ff8ac2] hover:bg-[#ff2e93]/15"
                  >
                    <X className="h-3 w-3" />
                    Pakai Suara Default
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Collapsible API Key Server Mode Info (no client-side key input for security) */}
        <div className="mt-5 rounded-2xl border border-[#00f0ff]/25 bg-[#090f1d]">
          <button
            type="button"
            onClick={() => setShowApiInfo((v) => !v)}
            className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
          >
            <div className="flex items-center gap-3">
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#00f0ff]/35 bg-[#00f0ff]/10 text-[#00f0ff]">
                <KeyRound className="h-4 w-4" />
              </span>
              <div>
                <p className="text-xs font-extrabold text-[#f1f5f9]">
                  Mode Hemat Kuota + Chatterbox Indonesia aktif
                </p>
                <p className="text-[11px] text-[#94a3b8]">
                  Scene digabung per batch, di-cache di server, dan bisa memakai model open-source Chatterbox Indonesia untuk kloning narator tanpa limit.
                </p>
              </div>
            </div>
            {showApiInfo ? (
              <ChevronUp className="h-4 w-4 shrink-0 text-[#94a3b8]" />
            ) : (
              <ChevronDown className="h-4 w-4 shrink-0 text-[#94a3b8]" />
            )}
          </button>

          {showApiInfo && (
            <div className="space-y-2.5 border-t border-white/10 px-4 py-3 text-xs leading-relaxed text-[#cbd5e1]">
              <p className="flex items-start gap-2">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#22ff88]" />
                <span>
                  Jika kuota <strong className="text-[#f1f5f9]">GEMINI_API_KEY</strong> server sedang penuh (429), sistem
                  otomatis memakai suara neural Bahasa Indonesia gratis (<strong className="text-[#00f0ff]">GadisNeural / ArdiNeural</strong>) tanpa menghentikan produksi.
                </span>
              </p>
              <p className="text-[#94a3b8]">
                Ingin memakai rekaman sendiri? Seret file <strong className="text-[#f1f5f9]">.wav / .mp3 / .mp4</strong> ke
                kotak <strong className="text-[#00f0ff]">Punya suara sendiri?</strong> di bawah ini.
              </p>
            </div>
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3 text-xs font-semibold text-[#94a3b8]">
          <span className="tabular-nums text-[#cbd5e1]">
            {project.scenes.length} scene · Total durasi {totalSec.toFixed(1)} detik · Suara terisi {readyVoices}/
            {project.scenes.length}
          </span>
          <span>Durasi scene otomatis mengikuti panjang ucapan narator.</span>
        </div>

        {voiceNotice && (
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-[#22ff88]/50 bg-[#091f17] px-4 py-2.5 text-xs font-bold text-[#bbf7d0]">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#22ff88]" />
            <span>{voiceNotice}</span>
          </div>
        )}

        {audioError && (
          <div
            role="alert"
            className="mt-3 rounded-xl border border-[#ff2e93]/60 bg-[#2a0c1d] px-4 py-2.5 text-sm font-bold text-[#ff8ac2]"
          >
            {audioError}
          </div>
        )}
      </section>

      {/* Own Voice Studio: Upload Audio/MP4 or Record Mic Directly */}
      <section className="galore-card p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="font-[var(--font-display)] text-xl font-extrabold text-[#f1f5f9]">
              Punya suara sendiri?
            </h3>
            <p className="mt-0.5 text-xs text-[#94a3b8]">
              Upload rekaman, ambil suara dari video MP4, atau rekam langsung dari mikrofon.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="own-voice-target" className="text-xs font-bold text-[#94a3b8] whitespace-nowrap">
              Terapkan ke:
            </label>
            <select
              id="own-voice-target"
              value={ownTarget}
              onChange={(e) => setOwnTarget(e.target.value)}
              className="rounded-xl border border-white/15 bg-[#070912] px-3 py-1.5 text-xs font-extrabold text-[#00f0ff] focus:border-[#00f0ff] focus:outline-none"
            >
              <option value="all">Semua Scene (Otomatis dibagi)</option>
              {project.scenes.map((sc, i) => (
                <option key={sc.id} value={sc.id}>
                  Scene {String(i + 1).padStart(2, "0")} — {sc.headline.slice(0, 22)}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Drag & Drop Audio/Video File Picker */}
        <label
          onDragOver={(e) => {
            e.preventDefault();
            setIsDraggingMedia(true);
          }}
          onDragLeave={() => setIsDraggingMedia(false)}
          onDrop={handleDropMedia}
          className={`mt-4 flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-6 text-center transition ${
            isDraggingMedia
              ? "border-[#00f0ff] bg-[#00f0ff]/10 shadow-[0_0_24px_rgba(0,240,255,0.2)]"
              : "border-white/20 bg-[#080d1a] hover:border-[#00f0ff]/60"
          }`}
        >
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#00f0ff] text-[#060913] shadow-[0_0_18px_rgba(0,240,255,0.45)]">
            {isProcessingMedia ? <Loader2 className="h-5 w-5 animate-spin" /> : <Upload className="h-5 w-5" />}
          </span>
          <span className="mt-3 font-[var(--font-display)] text-base font-extrabold text-[#f1f5f9]">
            {isProcessingMedia ? "Memproses & membagi audio..." : "Pilih file suara"}
          </span>
          <span className="mt-0.5 text-xs text-[#94a3b8]">atau seret file ke sini</span>

          <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-[11px] font-bold text-[#94a3b8]">
            {ACCEPTED_MEDIA_FORMATS.map((fmt, i) => (
              <span key={fmt} className="inline-flex items-center gap-2">
                {i > 0 && <span aria-hidden="true">·</span>}
                <span className="text-[#cbd5e1]">{fmt}</span>
              </span>
            ))}
          </div>

          <input
            type="file"
            accept="audio/*,video/mp4,video/webm,video/quicktime,.mp3,.wav,.m4a,.ogg"
            onChange={(e) => handleOwnFileInput(e)}
            disabled={isProcessingMedia}
            className="hidden"
          />
        </label>

        {/* Prominent Direct Mic Recorder */}
        <div className="mt-4 flex flex-col gap-3 rounded-2xl border border-white/15 bg-[#0a0f1e] p-4 sm:flex-row sm:items-center sm:justify-between">
          <button
            type="button"
            disabled={isProcessingMedia}
            onClick={toggleStudioRecording}
            className={`galore-btn flex flex-1 items-center justify-center gap-2.5 rounded-xl px-5 py-3 text-sm font-extrabold transition ${
              studioRecording
                ? "border-[#ff2e93] bg-[#ff2e93] text-white shadow-[0_0_22px_rgba(255,46,147,0.5)]"
                : "border-[#ff2e93]/50 bg-[#161026] text-[#ff8ac2] hover:border-[#ff2e93] hover:bg-[#ff2e93]/20"
            }`}
          >
            {studioRecording ? <Square className="h-4 w-4 fill-current" /> : <Mic className="h-4 w-4" />}
            {studioRecording ? `Stop Rekam (${formatClock(studioRecordSec)})` : "Rekam langsung dari mikrofon"}
          </button>

          {studioRecording && (
            <div className="flex items-center gap-3 sm:w-44">
              <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-[#070912]">
                <div
                  className="h-full bg-gradient-to-r from-[#00f0ff] via-[#22ff88] to-[#ff2e93] transition-all duration-75"
                  style={{ width: `${Math.max(8, studioMicLevel)}%` }}
                />
              </div>
              <span className="font-mono text-xs font-bold text-[#ff8ac2] tabular-nums">
                {formatClock(studioRecordSec)}
              </span>
            </div>
          )}
        </div>

        {ownSuccessMsg && (
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-[#22ff88]/45 bg-[#0b1f1a] px-4 py-2.5 text-xs font-bold text-[#22ff88]">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{ownSuccessMsg}</span>
          </div>
        )}

        <p className="mt-3 text-xs leading-relaxed text-[#94a3b8]">
          File tidak muncul di HP? Pilih <strong className="text-[#f1f5f9]">Telusuri / File</strong> di jendela
          pemilih, lalu buka folder <strong className="text-[#f1f5f9]">Download</strong> atau{" "}
          <strong className="text-[#f1f5f9]">WhatsApp</strong>. Video MP4 juga bisa, suaranya diambil otomatis.
        </p>
      </section>
      </>
      )}

      {showNaskahSection && showScriptRelay && (
        <AiRelayPanel
          title="Salin Prompt Naskah & Tempel Jawaban AI"
          promptText={scriptPrompt}
          placeholder='Tempel JSON naskah { "seo": {...}, "scenes": [...] } dari Gemini, ChatGPT, atau Claude di sini...'
          onApplyResponse={handleApplyRelayScript}
          onClose={() => setShowScriptRelay(false)}
        />
      )}

      {/* Multi-line Bulk Scene Adder (1 baris = 1 scene) */}
      {showNaskahSection && (
      <section className="galore-card-sm p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-[var(--font-display)] text-base font-extrabold text-[#f1f5f9]">
            Tambah scene
          </h3>
          <span className="text-xs font-bold text-[#94a3b8] tabular-nums">
            satu baris = satu scene · sisa {Math.max(0, MAX_SCENES - project.scenes.length)} scene
          </span>
        </div>

        <textarea
          rows={3}
          value={bulkSceneText}
          onChange={(e) => setBulkSceneText(e.target.value)}
          placeholder={"tulis narasi scene baru, mis.\nDan ternyata, besok itu dimulai hari ini.\nCukup 5 menit pertama untuk mulai bergerak."}
          className="mt-3 w-full rounded-xl border border-white/15 bg-[#070912] px-3.5 py-2.5 text-sm font-medium text-[#f1f5f9] placeholder:text-[#64748b] focus:border-[#00f0ff] focus:outline-none"
        />

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <p className="text-[11px] font-semibold text-[#94a3b8]">
            Tiap baris otomatis dibuatkan 1 scene (±{DEFAULT_SEC_PER_SCENE.toFixed(2).replace(".", ",")} dtk) lengkap dengan ilustrasi 2D & suasana.
          </p>
          <button
            type="button"
            onClick={addBulkScenes}
            disabled={!bulkSceneText.trim() || project.scenes.length >= MAX_SCENES}
            className="galore-btn inline-flex items-center gap-1.5 rounded-xl border-[#00f0ff]/60 bg-[#00f0ff]/15 px-4 py-2 text-xs font-extrabold text-[#00f0ff] transition hover:bg-[#00f0ff] hover:text-[#060913] disabled:opacity-45"
          >
            <Plus className="h-3.5 w-3.5" />
            Tambah ke naskah
          </button>
        </div>
      </section>
      )}

      {/* Scene Cards */}
      <section className="space-y-4">
        {project.scenes.map((scene, idx) => {
          const isGen = generatingSceneId === scene.id;
          const isRec = recordingSceneId === scene.id;
          const isPlay = playingSceneId === scene.id;

          if (viewMode === "suara") {
            return (
              <article key={scene.id} className="galore-card-sm p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#00f0ff] font-[var(--font-display)] text-xs font-extrabold text-[#060913] tabular-nums shadow-[0_0_12px_rgba(0,240,255,0.4)]">
                      {String(idx + 1).padStart(2, "0")}
                    </span>
                    <span className="truncate font-[var(--font-display)] text-sm font-extrabold text-[#f1f5f9]">
                      {scene.headline || `Scene ${idx + 1}`}
                    </span>
                  </div>
                  <label className="flex items-center gap-1.5 text-xs font-bold text-[#94a3b8]">
                    Durasi
                    <input
                      type="number"
                      min={1.5}
                      max={15}
                      step={0.25}
                      value={scene.durationSec}
                      onChange={(e) =>
                        updateScene(scene.id, {
                          durationSec: Math.max(1.5, Number(e.target.value) || DEFAULT_SEC_PER_SCENE),
                        })
                      }
                      className="w-16 rounded-lg border border-white/15 bg-[#070912] px-2 py-1 text-center font-mono text-xs font-bold text-[#00f0ff] tabular-nums focus:border-[#00f0ff] focus:outline-none"
                    />
                    dtk
                  </label>
                </div>

                <div className="mt-3 space-y-3">
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <label className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#070912] px-3 py-1.5 text-[11px] font-bold text-[#94a3b8]">
                      <span className="shrink-0">Pembicara</span>
                      <input
                        type="text"
                        value={scene.speakerName || ""}
                        onChange={(e) => updateScene(scene.id, { speakerName: e.target.value })}
                        placeholder="Opsional (mis. Raka, Ibu)"
                        className="min-w-0 flex-1 bg-transparent text-xs font-extrabold text-[#f1f5f9] placeholder:text-[#64748b] focus:outline-none"
                      />
                    </label>
                    <label className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#070912] px-3 py-1.5 text-[11px] font-bold text-[#94a3b8]">
                      <span className="shrink-0">Suara</span>
                      {ttsMode === "elevenlabs" ? (
                        <select
                          value={scene.speakerElevenLabsVoiceId || ""}
                          onChange={(e) =>
                            updateScene(scene.id, {
                              speakerElevenLabsVoiceId: e.target.value || undefined,
                            })
                          }
                          className="min-w-0 flex-1 bg-[#070912] text-xs font-extrabold text-[#facc15] focus:outline-none"
                        >
                          <option value="">
                            Auto ({resolveSceneElevenLabsVoice({ ...scene, speakerElevenLabsVoiceId: undefined }).name})
                          </option>
                          {elevenLabsVoices.map((v) => (
                            <option key={v.id} value={v.id}>
                              {v.label}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <select
                          value={scene.speakerVoice || ""}
                          onChange={(e) =>
                            updateScene(scene.id, {
                              speakerVoice: (e.target.value || undefined) as VoiceName | undefined,
                            })
                          }
                          className="min-w-0 flex-1 bg-[#070912] text-xs font-extrabold text-[#00f0ff] focus:outline-none"
                        >
                          <option value="">Default ({project.voiceName})</option>
                          {VOICE_OPTIONS.map((v) => (
                            <option key={v.id} value={v.id}>
                              {v.label}
                            </option>
                          ))}
                        </select>
                      )}
                    </label>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[10px] font-extrabold tracking-wide text-[#94a3b8]">
                      Tag Ekspresi:
                    </span>
                    {DIRECTOR_EXPRESSION_TAGS.map((item) => (
                      <button
                        key={item.tag}
                        type="button"
                        onClick={() => appendExpressionTag(scene, item.tag)}
                        title={`Sisipkan ${item.tag} untuk akting suara AI (otomatis tersembunyi di subtitle)`}
                        className="rounded-lg border border-[#00f0ff]/30 bg-[#070d1b] px-2 py-0.5 text-[11px] font-bold text-[#00f0ff] transition hover:border-[#00f0ff] hover:bg-[#00f0ff] hover:text-[#060913]"
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>

                  <textarea
                    rows={2}
                    dir="auto"
                    value={scene.narasi}
                    onChange={(e) => updateScene(scene.id, { narasi: e.target.value })}
                    className="w-full rounded-xl border border-white/15 bg-[#070912] px-3.5 py-2 font-[var(--font-hand)] text-lg leading-snug text-[#f1f5f9] focus:border-[#00f0ff] focus:outline-none"
                  />

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleGenerateSingleVoice(scene)}
                        disabled={isGen || isBatchGenerating}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[#facc15]/45 bg-[#facc15]/15 px-3 py-1.5 text-xs font-extrabold text-[#fde047] transition hover:bg-[#facc15] hover:text-[#060913] disabled:opacity-50 whitespace-nowrap shrink-0"
                      >
                        {isGen ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Volume2 className="h-3.5 w-3.5" />}
                        {isGen ? "Membuat..." : scene.audioSource === "ai" ? "Buat Ulang Suara AI" : "Buat Suara AI"}
                      </button>

                      <button
                        type="button"
                        onClick={() => toggleRecording(scene)}
                        className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-extrabold transition whitespace-nowrap shrink-0 ${
                          isRec
                            ? "border-[#ff2e93] bg-[#ff2e93] text-white shadow-[0_0_14px_rgba(255,46,147,0.5)]"
                            : "border-white/20 bg-[#141c31] text-[#f1f5f9] hover:border-[#ff2e93]/70"
                        }`}
                      >
                        {isRec ? <Square className="h-3.5 w-3.5 fill-current" /> : <Mic className="h-3.5 w-3.5 text-[#ff2e93]" />}
                        {isRec ? "Stop Rekam" : "Rekam Suara"}
                      </button>

                      <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-white/20 bg-[#141c31] px-3 py-1.5 text-xs font-extrabold text-[#f1f5f9] transition hover:border-[#00f0ff] whitespace-nowrap shrink-0">
                        <Upload className="h-3.5 w-3.5 text-[#00f0ff]" />
                        Upload Audio
                        <input
                          type="file"
                          accept="audio/*,video/mp4,video/webm,.mp3,.wav,.m4a,.ogg"
                          onChange={(e) => handleOwnFileInput(e, scene.id)}
                          className="hidden"
                        />
                      </label>
                    </div>

                    {scene.audioDataUrl && (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => togglePlaySceneAudio(scene)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-[#22ff88]/50 bg-[#22ff88] px-3 py-1.5 text-xs font-extrabold text-[#060913] transition hover:brightness-110 whitespace-nowrap shrink-0"
                        >
                          {isPlay ? <Square className="h-3 w-3 fill-current" /> : <Play className="h-3 w-3 fill-current" />}
                          {isPlay
                            ? "Stop"
                            : `Putar (${
                                scene.audioSource === "mic"
                                  ? "Rekaman"
                                  : scene.audioSource === "upload"
                                    ? "Upload"
                                    : "AI"
                              })`}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateScene(scene.id, { audioDataUrl: undefined, audioSource: undefined })
                          }
                          aria-label={`Hapus suara scene ${idx + 1}`}
                          className="rounded-lg p-1.5 text-[#94a3b8] hover:bg-[#ff2e93]/15 hover:text-[#ff62ae]"
                        >
                          <VolumeX className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </article>
            );
          }

          return (
            <article key={scene.id} className="galore-card-sm p-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
                <div className="flex items-center gap-3">
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#00f0ff] font-[var(--font-display)] text-sm font-extrabold text-[#060913] tabular-nums shadow-[0_0_12px_rgba(0,240,255,0.4)]">
                    {String(idx + 1).padStart(2, "0")}
                  </span>
                  <select
                    value={scene.motionPreset}
                    onChange={(e) => updateScene(scene.id, { motionPreset: e.target.value as MotionPreset })}
                    aria-label={`Tipe animasi scene ${idx + 1}`}
                    className="rounded-xl border border-white/15 bg-[#070912] px-3 py-1.5 text-xs font-extrabold text-[#f1f5f9] focus:border-[#00f0ff] focus:outline-none"
                  >
                    {MOTION_PRESETS.map((mp) => (
                      <option key={mp.id} value={mp.id}>
                        {mp.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <label className="flex items-center gap-1.5 text-xs font-bold text-[#94a3b8]">
                    Durasi
                    <input
                      type="number"
                      min={2}
                      max={15}
                      step={0.25}
                      value={scene.durationSec}
                      onChange={(e) =>
                        updateScene(scene.id, {
                          durationSec: Math.max(1.5, Number(e.target.value) || DEFAULT_SEC_PER_SCENE),
                        })
                      }
                      className="w-16 rounded-lg border border-white/15 bg-[#070912] px-2 py-1 text-center font-mono text-xs font-bold text-[#00f0ff] tabular-nums focus:border-[#00f0ff] focus:outline-none"
                    />
                    dtk
                  </label>

                  <button
                    type="button"
                    onClick={() => removeScene(scene.id)}
                    disabled={project.scenes.length <= 1}
                    aria-label={`Hapus scene ${idx + 1}`}
                    className="rounded-lg p-1.5 text-[#94a3b8] transition hover:bg-[#ff2e93]/15 hover:text-[#ff62ae] disabled:opacity-30"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_1.4fr]">
                <div className="space-y-3">
                  <div>
                    <label className="mb-1 block text-xs font-extrabold text-[#cbd5e1]">Judul di Layar</label>
                    <input
                      type="text"
                      dir="auto"
                      value={scene.headline}
                      onChange={(e) => updateScene(scene.id, { headline: e.target.value })}
                      className="w-full rounded-xl border border-white/15 bg-[#070912] px-3.5 py-2 text-sm font-bold text-[#f1f5f9] focus:border-[#00f0ff] focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-[11px] font-extrabold text-[#94a3b8]">
                        Pembicara (Short Movie)
                      </label>
                      <input
                        type="text"
                        value={scene.speakerName || ""}
                        onChange={(e) => updateScene(scene.id, { speakerName: e.target.value })}
                        placeholder="Opsional (Raka / Ibu)"
                        className="w-full rounded-xl border border-white/15 bg-[#070912] px-3 py-1.5 text-xs font-bold text-[#f1f5f9] placeholder:text-[#64748b] focus:border-[#00f0ff] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-extrabold text-[#94a3b8]">
                        Suara Tokoh
                      </label>
                      {ttsMode === "elevenlabs" ? (
                        <select
                          value={scene.speakerElevenLabsVoiceId || ""}
                          onChange={(e) =>
                            updateScene(scene.id, {
                              speakerElevenLabsVoiceId: e.target.value || undefined,
                            })
                          }
                          className="w-full rounded-xl border border-white/15 bg-[#070912] px-3 py-1.5 text-xs font-bold text-[#facc15] focus:border-[#facc15] focus:outline-none"
                        >
                          <option value="">
                            Auto ({resolveSceneElevenLabsVoice({ ...scene, speakerElevenLabsVoiceId: undefined }).name})
                          </option>
                          {elevenLabsVoices.map((v) => (
                            <option key={v.id} value={v.id}>
                              {v.label}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <select
                          value={scene.speakerVoice || ""}
                          onChange={(e) =>
                            updateScene(scene.id, {
                              speakerVoice: (e.target.value || undefined) as VoiceName | undefined,
                            })
                          }
                          className="w-full rounded-xl border border-white/15 bg-[#070912] px-3 py-1.5 text-xs font-bold text-[#00f0ff] focus:border-[#00f0ff] focus:outline-none"
                        >
                          <option value="">Default ({project.voiceName})</option>
                          {VOICE_OPTIONS.map((v) => (
                            <option key={v.id} value={v.id}>
                              {v.label}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  </div>

                  {scene.motionPreset === "stat_counter" && (
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="mb-1 block text-xs font-extrabold text-[#cbd5e1]">Angka Sorotan</label>
                        <input
                          type="text"
                          value={scene.statValue}
                          onChange={(e) => updateScene(scene.id, { statValue: e.target.value })}
                          placeholder="Mis. 5 Menit"
                          className="w-full rounded-xl border border-white/15 bg-[#070912] px-3 py-2 text-sm font-extrabold text-[#00f0ff] focus:border-[#00f0ff] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-extrabold text-[#cbd5e1]">Keterangan</label>
                        <input
                          type="text"
                          value={scene.statLabel}
                          onChange={(e) => updateScene(scene.id, { statLabel: e.target.value })}
                          placeholder="Mis. Tanpa ribet"
                          className="w-full rounded-xl border border-white/15 bg-[#070912] px-3 py-2 text-sm text-[#f1f5f9] focus:border-[#00f0ff] focus:outline-none"
                        />
                      </div>
                    </div>
                  )}

                  {(scene.motionPreset === "checklist" ||
                    scene.motionPreset === "flowchart" ||
                    scene.motionPreset === "split_compare") && (
                    <div>
                      <label className="mb-1 block text-xs font-extrabold text-[#cbd5e1]">
                        Poin Visual (pisahkan dengan koma)
                      </label>
                      <input
                        type="text"
                        value={scene.bullets.join(", ")}
                        onChange={(e) =>
                          updateScene(scene.id, {
                            bullets: e.target.value
                              .split(",")
                              .map((b) => b.trim())
                              .filter(Boolean),
                          })
                        }
                        placeholder="Poin 1, Poin 2, Poin 3"
                        className="w-full rounded-xl border border-white/15 bg-[#070912] px-3 py-2 text-sm text-[#f1f5f9] focus:border-[#00f0ff] focus:outline-none"
                      />
                    </div>
                  )}

                  {scene.motionPreset === "photo_showcase" && project.photos.length > 0 && (
                    <div>
                      <label className="mb-1 block text-xs font-extrabold text-[#cbd5e1]">Pilih Foto Produk</label>
                      <select
                        value={scene.photoIndex >= 0 ? scene.photoIndex : 0}
                        onChange={(e) => updateScene(scene.id, { photoIndex: Number(e.target.value) })}
                        className="w-full rounded-xl border border-white/15 bg-[#070912] px-3 py-2 text-sm font-semibold text-[#f1f5f9] focus:border-[#00f0ff] focus:outline-none"
                      >
                        {project.photos.map((ph, pIdx) => (
                          <option key={ph.id} value={pIdx}>
                            {ph.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {/* 2D Vector Illustration, Camera & Mood Controls */}
                  <div className="grid gap-2 sm:grid-cols-3">
                    <div>
                      <label className="mb-1 block text-xs font-extrabold text-[#cbd5e1]">
                        Ilustrasi 2D & Karakter
                      </label>
                      <select
                        value={scene.illustration2d || "auto"}
                        onChange={(e) =>
                          updateScene(scene.id, {
                            illustration2d: e.target.value as Illustration2dId,
                            customCode: undefined,
                          })
                        }
                        className="w-full rounded-xl border border-white/15 bg-[#070912] px-3 py-2 text-xs font-bold text-[#f1f5f9] focus:border-[#00f0ff] focus:outline-none"
                      >
                        {ILLUSTRATION_2D_OPTIONS.map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-extrabold text-[#cbd5e1]">
                        Gerakan Kamera
                      </label>
                      <select
                        value={scene.camera || "auto"}
                        onChange={(e) => updateScene(scene.id, { camera: e.target.value as CameraMotion })}
                        className="w-full rounded-xl border border-white/15 bg-[#070912] px-3 py-2 text-xs font-bold text-[#f1f5f9] focus:border-[#00f0ff] focus:outline-none"
                      >
                        {CAMERA_MOTIONS.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-extrabold text-[#cbd5e1]">
                        Suasana Latar
                      </label>
                      <select
                        value={scene.sceneMood || "auto"}
                        onChange={(e) => updateScene(scene.id, { sceneMood: e.target.value as SceneMood })}
                        className="w-full rounded-xl border border-white/15 bg-[#070912] px-3 py-2 text-xs font-bold text-[#f1f5f9] focus:border-[#00f0ff] focus:outline-none"
                      >
                        {SCENE_MOODS.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {charSpec.mode === "preset" && charSpec.preset && (
                    <div>
                      <label className="mb-1 block text-xs font-extrabold text-[#00f0ff]">
                        Pose Karakter ({charSpec.preset.name} · {CHARACTER_POSES.length} Pose)
                      </label>
                      <select
                        value={scene.characterPose || "auto"}
                        onChange={(e) => updateScene(scene.id, { characterPose: e.target.value })}
                        className="w-full rounded-xl border border-[#00f0ff]/30 bg-[#070912] px-3 py-2 text-xs font-bold text-[#f1f5f9] focus:border-[#00f0ff] focus:outline-none"
                      >
                        <option value="auto">Otomatis (Cocokkan Pose dengan Narasi Scene)</option>
                        {CHARACTER_POSES.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleGenerate2dForScene(scene)}
                      disabled={drawing2dSceneId === scene.id}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#00f0ff]/45 bg-[#00f0ff]/12 px-3 py-1.5 text-xs font-extrabold text-[#00f0ff] transition hover:bg-[#00f0ff] hover:text-[#060913] disabled:opacity-50 whitespace-nowrap"
                    >
                      {drawing2dSceneId === scene.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Brush className="h-3.5 w-3.5" />
                      )}
                      {drawing2dSceneId === scene.id
                        ? "Menggambar 2D..."
                        : scene.customCode
                          ? "Gambar Ulang 2D AI"
                          : "Gambar 2D AI"}
                    </button>

                    {scene.customCode && (
                      <span
                        className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1 text-[11px] font-bold ${
                          scene.customImageDataUrl
                            ? "border-white/15 bg-[#0b1120] text-[#94a3b8]"
                            : "border-[#22ff88]/40 bg-[#091f17] text-[#bbf7d0]"
                        }`}
                      >
                        <Sparkles className={`h-3 w-3 ${scene.customImageDataUrl ? "text-[#94a3b8]" : "text-[#22ff88]"}`} />
                        {scene.customImageDataUrl ? "2D Kustom (Diganti Gambar AI)" : "2D Kustom Aktif"}
                        <button
                          type="button"
                          onClick={() => updateScene(scene.id, { customCode: undefined })}
                          aria-label="Pakai motif 2D bawaan"
                          title="Kembali ke motif 2D pilihan"
                          className="ml-1 rounded p-0.5 text-[#94a3b8] hover:text-white"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    )}
                  </div>
                </div>

                {/* Script & Audio Controls */}
                <div className="flex flex-col justify-between space-y-3">
                  <div>
                    <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                      <label className="text-xs font-extrabold text-[#cbd5e1]">
                        Naskah Narasi & Subtitle Otomatis
                      </label>
                      {scene.emphasis && (
                        <span className="text-[11px] font-bold text-[#facc15]">
                          Kata sorot: {scene.emphasis}
                        </span>
                      )}
                    </div>
                    <textarea
                      rows={2}
                      dir="auto"
                      value={scene.narasi}
                      onChange={(e) => updateScene(scene.id, { narasi: e.target.value })}
                      className="w-full rounded-xl border border-white/15 bg-[#070912] px-3.5 py-2.5 font-[var(--font-hand)] text-xl leading-snug text-[#f1f5f9] focus:border-[#00f0ff] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-extrabold text-[#cbd5e1]">
                      Arahan Visual 2D AI (Opsional, Faceless)
                    </label>
                    <input
                      type="text"
                      value={scene.visualAction || ""}
                      onChange={(e) => updateScene(scene.id, { visualAction: e.target.value })}
                      placeholder="Mis. koin jatuh masuk celengan atau kartu checklist dicentang"
                      className="w-full rounded-xl border border-white/15 bg-[#070912] px-3 py-2 text-xs text-[#cbd5e1] placeholder:text-[#64748b] focus:border-[#00f0ff] focus:outline-none"
                    />
                  </div>

                  {/* Per-Scene AI Image Agent Prompt Copy/Paste & Optional Result Upload */}
                  <div
                    onPaste={(e) => handlePasteSceneImage(e, scene.id)}
                    className="rounded-xl border border-[#00f0ff]/25 bg-[#070d1b] p-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-extrabold text-[#00f0ff]">
                          Prompt Gambar Agent AI
                        </span>
                        {scene.imagePrompt?.trim() && (
                          <span className="rounded-md bg-[#facc15]/15 px-1.5 py-0.5 text-[10px] font-bold text-[#fde047]">
                            Kustom
                          </span>
                        )}
                        {scene.customImageDataUrl && (
                          <span className="rounded-md bg-[#22ff88]/15 px-1.5 py-0.5 text-[10px] font-bold text-[#22ff88]">
                            Gambar Terpasang
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleCopyScenePrompt(scene, idx)}
                          className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-extrabold transition ${
                            copiedScenePromptId === scene.id
                              ? "border-[#22ff88]/60 bg-[#22ff88] text-[#060913]"
                              : "border-[#00f0ff]/45 bg-[#00f0ff]/12 text-[#00f0ff] hover:bg-[#00f0ff] hover:text-[#060913]"
                          }`}
                          title="Salin prompt gambar scene ini untuk ChatGPT, Gemini, Midjourney, Whisk, dll."
                        >
                          {copiedScenePromptId === scene.id ? (
                            <Check className="h-3 w-3" />
                          ) : (
                            <ClipboardCopy className="h-3 w-3" />
                          )}
                          {copiedScenePromptId === scene.id ? "Disalin!" : "Salin Prompt"}
                        </button>

                        <button
                          type="button"
                          onClick={() => handlePasteScenePrompt(scene)}
                          className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-extrabold transition ${
                            pastedScenePromptId === scene.id
                              ? "border-[#22ff88]/60 bg-[#22ff88] text-[#060913]"
                              : "border-[#ff2e93]/45 bg-[#ff2e93]/12 text-[#ff70b8] hover:bg-[#ff2e93] hover:text-white"
                          }`}
                          title="Tempel prompt hasil edit/racikan dari Agent AI pilihanmu"
                        >
                          {pastedScenePromptId === scene.id ? (
                            <Check className="h-3 w-3" />
                          ) : (
                            <ClipboardPaste className="h-3 w-3" />
                          )}
                          {pastedScenePromptId === scene.id ? "Tertempel!" : "Tempel Prompt"}
                        </button>

                        <button
                          type="button"
                          onClick={() => toggleScenePromptBox(scene.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-[#141c31] px-2.5 py-1 text-[11px] font-bold text-[#cbd5e1] transition hover:border-[#00f0ff] hover:text-white"
                        >
                          {openPromptSceneIds[scene.id] ? (
                            <ChevronUp className="h-3 w-3" />
                          ) : (
                            <ChevronDown className="h-3 w-3" />
                          )}
                          {openPromptSceneIds[scene.id] ? "Tutup" : "Lihat / Edit"}
                        </button>

                        <label
                          className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#22ff88]/40 bg-[#0d241b] px-2.5 py-1 text-[11px] font-extrabold text-[#bbf7d0] transition hover:bg-[#22ff88] hover:text-[#060913]"
                          title="Unggah gambar hasil generate dari Agent AI pilihanmu (atau tekan Ctrl+V di kotak ini)"
                        >
                          {uploadingImageSceneId === scene.id ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <ImagePlus className="h-3 w-3" />
                          )}
                          {scene.customImageDataUrl ? "Ganti Gambar" : "Upload Gambar"}
                          <input
                            type="file"
                            accept="image/*"
                            onChange={(e) => handleUploadSceneImage(e, scene.id)}
                            className="hidden"
                          />
                        </label>
                      </div>
                    </div>

                    {openPromptSceneIds[scene.id] && (
                      <div className="mt-2.5 space-y-2 border-t border-white/10 pt-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[11px] font-semibold text-[#94a3b8]">
                            Salin ke Gemini / ChatGPT / Midjourney / Whisk, atau edit/tempel prompt di sini:
                          </span>
                          {scene.imagePrompt?.trim() && (
                            <button
                              type="button"
                              onClick={() => updateScene(scene.id, { imagePrompt: undefined })}
                              className="inline-flex items-center gap-1 text-[11px] font-bold text-[#94a3b8] hover:text-[#00f0ff]"
                            >
                              <RotateCcw className="h-3 w-3" />
                              Reset ke Otomatis
                            </button>
                          )}
                        </div>
                        <textarea
                          rows={4}
                          value={getEffectiveScenePrompt(scene, idx)}
                          onChange={(e) => updateScene(scene.id, { imagePrompt: e.target.value })}
                          placeholder="Tempel atau sesuaikan prompt gambar AI untuk scene ini..."
                          className="w-full rounded-xl border border-white/15 bg-[#050811] px-3 py-2 font-mono text-[11px] leading-relaxed text-[#e2e8f0] focus:border-[#00f0ff] focus:outline-none"
                        />
                        {promptPasteHintSceneId === scene.id && (
                          <p className="text-[11px] font-semibold text-[#fde047]">
                            Browser membatasi akses clipboard otomatis — silakan tekan Ctrl+V / tahan-tempel langsung di kotak teks di atas.
                          </p>
                        )}
                      </div>
                    )}

                    {scene.customImageDataUrl && (
                      <div className="mt-2.5 flex items-center justify-between gap-3 rounded-lg border border-[#22ff88]/30 bg-[#071912] p-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <img
                            src={scene.customImageDataUrl}
                            alt={`Gambar AI Scene ${idx + 1}`}
                            className="h-12 w-12 shrink-0 rounded-lg border border-white/15 object-cover"
                          />
                          <div className="min-w-0">
                            <p className="truncate text-xs font-extrabold text-[#bbf7d0]">
                              {scene.customVideoDataUrl
                                ? "Gambar Referensi (Diganti Video Flow)"
                                : "Gambar Hasil Agent AI Aktif"}
                            </p>
                            <p className="text-[10px] text-[#86efac]/80">
                              {scene.customVideoDataUrl
                                ? "Video Google Flow aktif di bawah dan menjadi visual utama Scene " + (idx + 1) + "."
                                : `Otomatis tampil di preview & export video untuk Scene ${idx + 1}.`}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => updateScene(scene.id, { customImageDataUrl: undefined })}
                          className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-white/15 bg-[#141c31] px-2 py-1 text-[11px] font-bold text-[#cbd5e1] hover:border-[#ff2e93] hover:text-[#ff62ae]"
                        >
                          <Trash2 className="h-3 w-3" />
                          Hapus
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Per-Scene AI Video Agent Prompt (Google Flow / Veo Frames-to-Video) & Upload */}
                  <div className="rounded-xl border border-[#a855f7]/30 bg-[#0a0818] p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-extrabold text-[#c084fc]">
                          Prompt Video Agent AI
                        </span>
                        <span className="rounded-md bg-[#a855f7]/15 px-1.5 py-0.5 text-[10px] font-bold text-[#d8b4fe]">
                          Google Flow / Veo
                        </span>
                        {scene.videoPrompt?.trim() && (
                          <span className="rounded-md bg-[#facc15]/15 px-1.5 py-0.5 text-[10px] font-bold text-[#fde047]">
                            Kustom
                          </span>
                        )}
                        {scene.customVideoDataUrl && (
                          <span className="rounded-md bg-[#22ff88]/15 px-1.5 py-0.5 text-[10px] font-bold text-[#22ff88]">
                            Video Terpasang
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleCopySceneVideoPrompt(scene, idx)}
                          className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-extrabold transition ${
                            copiedSceneVideoPromptId === scene.id
                              ? "border-[#22ff88]/60 bg-[#22ff88] text-[#060913]"
                              : "border-[#00f0ff]/45 bg-[#00f0ff]/12 text-[#00f0ff] hover:bg-[#00f0ff] hover:text-[#060913]"
                          }`}
                          title="Salin prompt gerak Google Flow / Veo untuk menganimasikan gambar scene ini"
                        >
                          {copiedSceneVideoPromptId === scene.id ? (
                            <Check className="h-3 w-3" />
                          ) : (
                            <ClipboardCopy className="h-3 w-3" />
                          )}
                          {copiedSceneVideoPromptId === scene.id ? "Disalin!" : "Salin Prompt"}
                        </button>

                        <button
                          type="button"
                          onClick={() => handlePasteSceneVideoPrompt(scene)}
                          className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-extrabold transition ${
                            pastedSceneVideoPromptId === scene.id
                              ? "border-[#22ff88]/60 bg-[#22ff88] text-[#060913]"
                              : "border-[#ff2e93]/45 bg-[#ff2e93]/12 text-[#ff70b8] hover:bg-[#ff2e93] hover:text-white"
                          }`}
                          title="Tempel prompt video hasil racikan/editanmu"
                        >
                          {pastedSceneVideoPromptId === scene.id ? (
                            <Check className="h-3 w-3" />
                          ) : (
                            <ClipboardPaste className="h-3 w-3" />
                          )}
                          {pastedSceneVideoPromptId === scene.id ? "Tertempel!" : "Tempel Prompt"}
                        </button>

                        <button
                          type="button"
                          onClick={() => toggleSceneVideoPromptBox(scene.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-[#141c31] px-2.5 py-1 text-[11px] font-bold text-[#cbd5e1] transition hover:border-[#a855f7] hover:text-white"
                        >
                          {openVideoPromptSceneIds[scene.id] ? (
                            <ChevronUp className="h-3 w-3" />
                          ) : (
                            <ChevronDown className="h-3 w-3" />
                          )}
                          {openVideoPromptSceneIds[scene.id] ? "Tutup" : "Lihat / Edit"}
                        </button>

                        <label
                          className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#22ff88]/40 bg-[#0d241b] px-2.5 py-1 text-[11px] font-extrabold text-[#bbf7d0] transition hover:bg-[#22ff88] hover:text-[#060913]"
                          title="Unggah klip video (.mp4 / .webm) hasil generate dari Google Flow"
                        >
                          {uploadingVideoSceneId === scene.id ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <Film className="h-3 w-3" />
                          )}
                          {scene.customVideoDataUrl ? "Ganti Video" : "Upload Video"}
                          <input
                            type="file"
                            accept="video/mp4,video/webm,video/quicktime,video/*"
                            onChange={(e) => handleUploadSceneVideo(e, scene.id)}
                            className="hidden"
                          />
                        </label>
                      </div>
                    </div>

                    {videoUploadError && videoUploadError.sceneId === scene.id && (
                      <p className="mt-2 rounded-lg border border-[#ff2e93]/45 bg-[#2a0c1d] px-2.5 py-1.5 text-[11px] font-semibold text-[#ff8ac2]">
                        {videoUploadError.message}
                      </p>
                    )}

                    {openVideoPromptSceneIds[scene.id] && (
                      <div className="mt-2.5 space-y-2 border-t border-white/10 pt-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[11px] font-semibold text-[#94a3b8]">
                            Tempelkan ke Google Flow (Frames-to-Video) bersama gambar referensi Scene {idx + 1}:
                          </span>
                          {scene.videoPrompt?.trim() && (
                            <button
                              type="button"
                              onClick={() => updateScene(scene.id, { videoPrompt: undefined })}
                              className="inline-flex items-center gap-1 text-[11px] font-bold text-[#94a3b8] hover:text-[#c084fc]"
                            >
                              <RotateCcw className="h-3 w-3" />
                              Reset ke Otomatis
                            </button>
                          )}
                        </div>
                        <textarea
                          rows={4}
                          value={getEffectiveSceneVideoPrompt(scene, idx)}
                          onChange={(e) => updateScene(scene.id, { videoPrompt: e.target.value })}
                          placeholder="Tempel atau sesuaikan prompt video Google Flow untuk scene ini..."
                          className="w-full rounded-xl border border-white/15 bg-[#050811] px-3 py-2 font-mono text-[11px] leading-relaxed text-[#e2e8f0] focus:border-[#a855f7] focus:outline-none"
                        />
                        {videoPromptPasteHintSceneId === scene.id && (
                          <p className="text-[11px] font-semibold text-[#fde047]">
                            Browser membatasi akses clipboard otomatis — silakan tekan Ctrl+V / tahan-tempel langsung di kotak teks di atas.
                          </p>
                        )}
                      </div>
                    )}

                    {scene.customVideoDataUrl && (
                      <div className="mt-2.5 flex items-center justify-between gap-3 rounded-lg border border-[#22ff88]/30 bg-[#071912] p-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <video
                            src={scene.customVideoDataUrl}
                            muted
                            loop
                            playsInline
                            autoPlay
                            className="h-12 w-12 shrink-0 rounded-lg border border-white/15 bg-black object-cover"
                          />
                          <div className="min-w-0">
                            <p className="truncate text-xs font-extrabold text-[#bbf7d0]">
                              Video Flow / Agent AI Aktif{scene.customVideoName ? ` · ${scene.customVideoName}` : ""}
                            </p>
                            <p className="text-[10px] text-[#86efac]/80">
                              Otomatis diputar di preview & export video Scene {idx + 1} (audio bawaan di-mute).
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            updateScene(scene.id, {
                              customVideoDataUrl: undefined,
                              customVideoName: undefined,
                            })
                          }
                          className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-white/15 bg-[#141c31] px-2 py-1 text-[11px] font-bold text-[#cbd5e1] hover:border-[#ff2e93] hover:text-[#ff62ae]"
                        >
                          <Trash2 className="h-3 w-3" />
                          Hapus
                        </button>
                      </div>
                    )}
                  </div>

                  {viewMode === "all" && (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleGenerateSingleVoice(scene)}
                          disabled={isGen || isBatchGenerating}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-[#facc15]/45 bg-[#facc15]/15 px-3 py-1.5 text-xs font-extrabold text-[#fde047] transition hover:bg-[#facc15] hover:text-[#060913] disabled:opacity-50 whitespace-nowrap shrink-0"
                        >
                          {isGen ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Volume2 className="h-3.5 w-3.5" />}
                          {isGen ? "Membuat..." : scene.audioSource === "ai" ? "Buat Ulang Suara AI" : "Buat Suara AI"}
                        </button>

                        <button
                          type="button"
                          onClick={() => toggleRecording(scene)}
                          className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-extrabold transition whitespace-nowrap shrink-0 ${
                            isRec
                              ? "border-[#ff2e93] bg-[#ff2e93] text-white shadow-[0_0_14px_rgba(255,46,147,0.5)]"
                              : "border-white/20 bg-[#141c31] text-[#f1f5f9] hover:border-[#ff2e93]/70"
                          }`}
                        >
                          {isRec ? <Square className="h-3.5 w-3.5 fill-current" /> : <Mic className="h-3.5 w-3.5 text-[#ff2e93]" />}
                          {isRec ? "Stop Rekam" : "Rekam Suara"}
                        </button>

                        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-white/20 bg-[#141c31] px-3 py-1.5 text-xs font-extrabold text-[#f1f5f9] transition hover:border-[#00f0ff] whitespace-nowrap shrink-0">
                          <Upload className="h-3.5 w-3.5 text-[#00f0ff]" />
                          Upload Audio
                          <input
                            type="file"
                            accept="audio/*,video/mp4,video/webm,.mp3,.wav,.m4a,.ogg"
                            onChange={(e) => handleOwnFileInput(e, scene.id)}
                            className="hidden"
                          />
                        </label>
                      </div>

                      {scene.audioDataUrl && (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => togglePlaySceneAudio(scene)}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-[#22ff88]/50 bg-[#22ff88] px-3 py-1.5 text-xs font-extrabold text-[#060913] transition hover:brightness-110 whitespace-nowrap shrink-0"
                          >
                            {isPlay ? <Square className="h-3 w-3 fill-current" /> : <Play className="h-3 w-3 fill-current" />}
                            {isPlay
                              ? "Stop"
                              : `Putar (${
                                  scene.audioSource === "mic"
                                    ? "Rekaman"
                                    : scene.audioSource === "upload"
                                      ? "Upload"
                                      : "AI"
                                })`}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateScene(scene.id, { audioDataUrl: undefined, audioSource: undefined })
                            }
                            aria-label={`Hapus suara scene ${idx + 1}`}
                            className="rounded-lg p-1.5 text-[#94a3b8] hover:bg-[#ff2e93]/15 hover:text-[#ff62ae]"
                          >
                            <VolumeX className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </article>
          );
        })}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          {showNaskahSection ? (
            <button
              type="button"
              onClick={addBlankScene}
              disabled={project.scenes.length >= MAX_SCENES}
              className="galore-btn inline-flex items-center gap-2 rounded-xl border-white/20 bg-[#141c31] px-4 py-2.5 text-sm font-extrabold text-[#f1f5f9] hover:border-[#00f0ff] disabled:opacity-45"
            >
              <Plus className="h-4 w-4 text-[#00f0ff]" />
              Tambah Scene Baru
            </button>
          ) : (
            <div />
          )}

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              className="galore-btn rounded-xl border-white/20 bg-[#141c31] px-4 py-2.5 text-sm font-extrabold text-[#f1f5f9]"
            >
              {viewMode === "suara" ? "Kembali ke Naskah" : "Kembali ke Ide"}
            </button>
            <button
              type="button"
              disabled={project.scenes.length === 0}
              onClick={onNext}
              className="galore-btn inline-flex items-center gap-2 rounded-xl border-[#00f0ff]/70 bg-[#00f0ff] px-5 py-2.5 text-sm font-extrabold text-[#060913] shadow-[0_0_20px_rgba(0,240,255,0.4)] disabled:opacity-50"
            >
              {viewMode === "naskah" ? "Lanjut ke Suara" : "Lanjut ke Animasi & Export"}
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}

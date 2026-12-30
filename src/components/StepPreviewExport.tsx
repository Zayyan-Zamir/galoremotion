import { useEffect, useMemo, useState } from "react";
import {
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCopy,
  ClipboardPaste,
  Copy,
  Crown,
  Download,
  Eye,
  EyeOff,
  FileText,
  Film,
  Loader2,
  Lock,
  Palette,
  RefreshCw,
  Sparkles,
  Trash2,
  Type as TypeIcon,
  Volume2,
  Wand2,
  X,
} from "lucide-react";
import { ASPECT_RATIO_DIMENSIONS, MUSIC_OPTIONS, getExportDimensions, resolveCharacterSpec } from "../data/presets";
import { analyzeAudioAndComputeWordTimings, exportProjectToVideo } from "../engine/audioEngine";
import { CHARACTER_POSES, inferCharacterPoseForScene } from "../engine/characterRenderer";
import { computeSceneWordTimings, isAdvancedSceneCode } from "../engine/illustration2d";
import { auth } from "../firebase";
import { TOKEN_COSTS } from "../types/tokens";
import {
  ExportResolution,
  MotionPreset,
  MotionProject,
  MotionQualityTier,
  MusicMood,
  SceneItem,
  SceneMood,
  SfxCue,
  SubtitlePosition,
  SubtitleStyle,
  VisualStyle,
  WatermarkPosition,
} from "../types/motion";
import { getJson, postJson, runAsyncMotionJob } from "../utils/apiClient";
import {
  buildBatchSceneFixPrompt,
  buildBatchScenePrompt,
  buildPendingSceneRuns,
  isSceneVisualGenerated,
  parseBatchSceneJsResponse,
} from "../utils/batchScenePrompt";
import { downloadPromptTxt, splitPromptIntoTwoParts } from "../utils/promptRelayHelper";
import { applyServerTokenState, syncAiTokensFromServer } from "../utils/tokenStorage";
import {
  deriveDefaultThumbnailOptions,
  GeneratedThumbnailResult,
  renderViralThumbnailToDataUrl,
  ViralThumbnailOptions,
} from "../utils/thumbnailGenerator";
import { MembershipTier } from "./LandingPage";
import { MotionPreviewPlayer } from "./MotionPreviewPlayer";
import { StylePickerModal } from "./StylePickerModal";
import { ViralThumbnailCard } from "./ViralThumbnailCard";

const ACCENT_SWATCHES = [
  { label: "Bawaan Gaya", value: "" },
  { label: "Cyan Neon", value: "#00F0FF" },
  { label: "Pink Neon", value: "#FF2E93" },
  { label: "Hijau Neon", value: "#22FF88" },
  { label: "Oranye Galore", value: "#FF6A13" },
  { label: "Ungu Elektrik", value: "#A855F7" },
];

const SUBTITLE_OPTIONS: { id: SubtitleStyle; label: string }[] = [
  { id: "kapsul_melayang", label: "Kapsul Melayang — Teks Bersih + Pil Kata Aktif" },
  { id: "kinetic_slam", label: "Kinetic Typography — Font Komik, Rotasi & Swoosh" },
  { id: "stiker_kertas", label: "Stiker Kertas — Kotak Tempel Sobekan" },
  { id: "karaoke_pop", label: "Karaoke Sorot Kata — Kotak Gelap TikTok & Reels" },
  { id: "handwritten", label: "Tulis Tangan — Hangat & Organik" },
  { id: "boxed", label: "Kotak Kontras — Tebal & Rapi" },
  { id: "neon_pill", label: "Pil Neon Glow — Futuristik Bersinar" },
  { id: "yellow_cinema", label: "Kuning Sinema — Gaya Film & YouTube" },
  { id: "outline_bold", label: "Tebal Outline — Pop Tanpa Kotak" },
  { id: "glass_blur", label: "Kaca Transparan — Frosted Modern" },
  { id: "typewriter", label: "Mesin Ketik Mono — Efek Ketik Bertahap" },
  { id: "minimal", label: "Minimalis — Teks Bersih" },
  { id: "ai_default", label: "Bawaan AI — Subtitle Bawaan Kode Scene" },
  { id: "off", label: "Tanpa Subtitle — Sembunyikan" },
];

interface StepPreviewExportProps {
  project: MotionProject;
  activeStyle: VisualStyle;
  onBack: () => void;
  onGoToStep?: (step: 1 | 2 | 3 | 4) => void;
  onUpdateProject: (patch: Partial<MotionProject>) => void;
  onImportProject?: (proj: MotionProject) => void;
  trialProjectLimitReached?: boolean;
  onDuplicateProject: () => void;
  onCreateNextEpisode?: () => void;
  tier?: MembershipTier;
  trialExportsUsed?: number;
  tokenBalance?: number;
  activeUserEmail?: string;
  memberCode?: string;
  onOpenTokenModal?: () => void;
  onExportCompleted?: () => void;
  onUpgradeToMember?: () => void;
}

const BATCH_SIZE_OPTIONS: { value: number; label: string; hint: string }[] = [
  { value: 1, label: "1 scene", hint: "jawaban pendek, paling aman" },
  { value: 2, label: "2 scene", hint: "jawaban pendek, paling aman" },
  { value: 3, label: "3 scene", hint: "seimbang & direkomendasikan" },
  { value: 4, label: "4 scene", hint: "cukup ringkas" },
  { value: 5, label: "5 scene", hint: "lebih sedikit prompt, bisa terpotong" },
  { value: 6, label: "6 scene", hint: "lebih sedikit prompt, bisa terpotong" },
];

export function StepPreviewExport({
  project,
  activeStyle,
  onBack,
  onGoToStep: _onGoToStep,
  onUpdateProject,
  onImportProject,
  trialProjectLimitReached = false,
  onDuplicateProject,
  onCreateNextEpisode,
  tier = "member",
  trialExportsUsed = 0,
  tokenBalance = 0,
  activeUserEmail = "",
  memberCode = "",
  onOpenTokenModal,
  onExportCompleted,
  onUpgradeToMember,
}: StepPreviewExportProps) {
  const isTrial = tier === "trial";
  const trialLimitReached = isTrial && trialExportsUsed >= 1;
  const isShortMovie =
    project.contentType === "short_movie" ||
    project.goal === "Short Movie 2D Clay (Faceless)" ||
    project.goal === "Storytelling & Cerita Pendek" ||
    Boolean(project.seriesTitle);

  const [activeSceneIndex, setActiveSceneIndex] = useState(0);
  const [seekSignal, setSeekSignal] = useState<{ index: number; nonce: number } | null>(null);
  const [resolution, setResolution] = useState<ExportResolution>(isTrial ? "720p" : "1080p");
  const [showMemberHint, setShowMemberHint] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportStatus, setExportStatus] = useState("");
  const [exportError, setExportError] = useState<string | null>(null);
  const [exportedUrl, setExportedUrl] = useState<{ url: string; ext: string; sizeMb: string; badge: string } | null>(null);
  const [loadedImages, setLoadedImages] = useState<Map<string, HTMLImageElement>>(() => new Map());
  const [copiedField, setCopiedField] = useState<string | null>(null);

  // Batch & single-scene @advanced animation states
  const batchSize = Math.max(1, Math.min(6, project.sceneBatchSize || 3));
  const motionQuality: MotionQualityTier = project.motionQuality === "high" ? "high" : "standard";
  const [tierTokenCosts, setTierTokenCosts] = useState<{ standard: number; high: number }>({
    standard: TOKEN_COSTS.standardPerScene,
    high: TOKEN_COSTS.highPerScene,
  });
  const tokenCostPerScene = motionQuality === "high" ? tierTokenCosts.high : tierTokenCosts.standard;
  const [runningBatchIdx, setRunningBatchIdx] = useState<number | null>(null);
  const [isGeneratingAllBatches, setIsGeneratingAllBatches] = useState(false);
  const [batchStatusNotice, setBatchStatusNotice] = useState<string | null>(null);
  const [batchError, setBatchError] = useState<string | null>(null);
  const [failedBatchCtx, setFailedBatchCtx] = useState<{ startIdx: number; count: number; error: string } | null>(null);

  useEffect(() => {
    let active = true;
    getJson<{
      tokenCostPerScene?: number;
      claudeTokenCostPerScene?: number;
      tiers?: {
        standard?: { tokenCostPerScene?: number };
        high?: { tokenCostPerScene?: number };
      };
    }>("/api/ai/motion-engines")
      .then((res) => {
        if (!active) return;
        const stdCost = res.tiers?.standard?.tokenCostPerScene ?? res.tokenCostPerScene ?? res.claudeTokenCostPerScene;
        const highCost = res.tiers?.high?.tokenCostPerScene;
        setTierTokenCosts((prev) => ({
          standard: typeof stdCost === "number" && stdCost > 0 ? stdCost : prev.standard,
          high: typeof highCost === "number" && highCost > 0 ? highCost : prev.high,
        }));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Manual Paste JS Modal state
  const [pasteModal, setPasteModal] = useState<{ startIdx: number; count: number; title: string } | null>(null);
  const [pasteText, setPasteText] = useState("");
  const [pasteError, setPasteError] = useState<string | null>(null);

  // Scene revision & quick inline panels
  const [revisionNote, setRevisionNote] = useState("");
  const [isRevisingScene, setIsRevisingScene] = useState(false);
  const [isSyncingSubtitles, setIsSyncingSubtitles] = useState(false);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState(false);
  const [activeQuickPanel, setActiveQuickPanel] = useState<"subtitle" | "logo" | null>(null);
  const [stylePickerOpen, setStylePickerOpen] = useState(false);

  // Auto-generated viral thumbnail state
  const [thumbOptions, setThumbOptions] = useState<ViralThumbnailOptions>(() =>
    deriveDefaultThumbnailOptions(project)
  );
  const [thumbResult, setThumbResult] = useState<GeneratedThumbnailResult | null>(null);
  const [isRenderingThumb, setIsRenderingThumb] = useState(false);

  const safeSceneIdx = Math.max(0, Math.min(Math.max(0, project.scenes.length - 1), activeSceneIndex));
  const currentScene = project.scenes[safeSceneIdx] || null;

  const jumpToScene = (idx: number) => {
    const clamped = Math.max(0, Math.min(project.scenes.length - 1, idx));
    setActiveSceneIndex(clamped);
    setSeekSignal((prev) => ({ index: clamped, nonce: (prev?.nonce || 0) + 1 }));
  };

  const handleCopyText = async (key: string, value: string) => {
    if (!value.trim()) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(key);
      setTimeout(() => setCopiedField((prev) => (prev === key ? null : prev)), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  useEffect(() => {
    if (isTrial && resolution === "1080p") {
      setResolution("720p");
    } else if (!isTrial) {
      setShowMemberHint(false);
    }
  }, [isTrial, resolution]);

  useEffect(() => {
    const map = new Map<string, HTMLImageElement>();
    let cancelled = false;
    const urls = new Set<string>();
    project.photos.forEach((p) => {
      if (p.dataUrl) urls.add(p.dataUrl);
    });
    project.scenes.forEach((sc) => {
      if (sc.customImageDataUrl) urls.add(sc.customImageDataUrl);
    });

    urls.forEach((url) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        if (!cancelled) {
          setLoadedImages((prev) => {
            const next = new Map(prev);
            next.set(url, img);
            return next;
          });
        }
      };
      img.src = url;
      map.set(url, img);
    });
    setLoadedImages(map);
    return () => {
      cancelled = true;
    };
  }, [project.photos, project.scenes]);

  // Reset thumbnail defaults when switching project
  useEffect(() => {
    setThumbOptions(deriveDefaultThumbnailOptions(project));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project.id]);

  // Render crisp viral thumbnail whenever project visual/options update or video export finishes
  useEffect(() => {
    if (project.scenes.length === 0) {
      setThumbResult(null);
      return;
    }
    let cancelled = false;
    const delay = exportedUrl ? 20 : 160;
    const timer = window.setTimeout(async () => {
      setIsRenderingThumb(true);
      try {
        const res = await renderViralThumbnailToDataUrl(project, activeStyle, thumbOptions);
        if (!cancelled) {
          setThumbResult(res);
        }
      } catch {
        // ignore transient render error
      } finally {
        if (!cancelled) {
          setIsRenderingThumb(false);
        }
      }
    }, delay);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    project,
    activeStyle,
    thumbOptions,
    exportedUrl,
  ]);

  const handleDownloadThumbnail = () => {
    if (!thumbResult?.dataUrl) return;
    const safeName = (project.title || "galore-motion").toLowerCase().replace(/[^a-z0-9]+/g, "-");
    const a = document.createElement("a");
    a.href = thumbResult.dataUrl;
    a.download = `${safeName}-thumbnail-${thumbResult.ratio.replace(":", "x")}.png`;
    a.click();
  };

  const totalSec = project.scenes.reduce((acc, s) => acc + (s.durationSec || 4), 0);
  const ratioMeta = ASPECT_RATIO_DIMENSIONS[project.aspectRatio];
  const exportDims = getExportDimensions(project.aspectRatio, resolution);

  const charSpec = useMemo(
    () => resolveCharacterSpec(project),
    [project.characterId, project.customCharacters, project.characterProfile]
  );
  const hasPresetCharacter = charSpec.mode === "preset" && Boolean(charSpec.preset);

  const effectiveSeo = useMemo(() => {
    if (project.seo && (project.seo.title || project.seo.short || project.seo.description)) {
      return project.seo;
    }
    if (project.scenes.length === 0) return null;
    const cleanTitle = (project.title || "Video Motion Baru").trim().slice(0, 72);
    const snippetLines = project.scenes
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
  }, [project.seo, project.scenes, project.title]);

  const isSceneVisualReady = (s: SceneItem) => isSceneVisualGenerated(s);

  const animatedCount = useMemo(
    () => project.scenes.filter((s) => isSceneVisualGenerated(s)).length,
    [project.scenes]
  );
  const nextPendingSceneIdx = useMemo(
    () => project.scenes.findIndex((s) => !isSceneVisualGenerated(s)),
    [project.scenes]
  );
  const allBatchesReady = project.scenes.length > 0 && animatedCount === project.scenes.length;

  const batches = useMemo(() => {
    const list: { batchIndex: number; startIdx: number; endIdx: number; scenes: SceneItem[]; readyCount: number }[] = [];
    for (let i = 0; i < project.scenes.length; i += batchSize) {
      const slice = project.scenes.slice(i, i + batchSize);
      const readyCount = slice.filter((s) => isSceneVisualReady(s)).length;
      list.push({
        batchIndex: Math.floor(i / batchSize),
        startIdx: i,
        endIdx: i + slice.length - 1,
        scenes: slice,
        readyCount,
      });
    }
    return list;
  }, [project.scenes, batchSize]);

  const updateCurrentScene = (patch: Partial<SceneItem>) => {
    if (!currentScene) return;
    const nextScenes = project.scenes.map((sc, idx) => {
      if (idx !== safeSceneIdx) return sc;
      const updated = { ...sc, ...patch };
      if ("narasi" in patch || "emphasis" in patch || "durationSec" in patch) {
        updated.wordTimings = computeSceneWordTimings(updated, true);
      }
      return updated;
    });
    onUpdateProject({ scenes: nextScenes });
  };

  const applyBatchResultsToProject = (
    results: { sceneIndex: number; code: string; sfxCues: SfxCue[] }[]
  ) => {
    const map = new Map(results.map((r) => [r.sceneIndex, r]));
    const nextScenes = project.scenes.map((sc, idx) => {
      const item = map.get(idx);
      if (!item) return sc;
      return {
        ...sc,
        customCode: item.code,
        sfxCues: item.sfxCues,
        wordTimings: sc.wordTimings && sc.wordTimings.length > 0 ? sc.wordTimings : computeSceneWordTimings(sc),
      };
    });
    onUpdateProject({ scenes: nextScenes });
  };

  const buildMotionRequestContext = async () => {
    const headers: Record<string, string> = {};
    if (auth.currentUser) {
      try {
        const idToken = await auth.currentUser.getIdToken();
        if (idToken) headers.Authorization = `Bearer ${idToken}`;
      } catch {
        // fallback to memberCode
      }
    }
    return {
      headers,
      authPayload: {
        userEmail: activeUserEmail,
        memberCode,
      },
    };
  };

  const validateMotionPreflight = (sceneCount: number): string | null => {
    if (!activeUserEmail && !auth.currentUser) {
      return "Animasi otomatis @advanced khusus pengguna yang memiliki Token AI. Silakan masuk akun terlebih dahulu.";
    }
    const needed = Math.max(1, sceneCount) * tokenCostPerScene;
    if (tokenBalance < needed) {
      return `Animasi ${Math.max(1, sceneCount)} scene membutuhkan ${needed.toLocaleString("id-ID")} Token AI (${tokenCostPerScene} token/scene), saldo kamu ${tokenBalance.toLocaleString("id-ID")} token. Silakan isi Token AI terlebih dahulu.`;
    }
    return null;
  };

  const handleGenerateBatchAi = async (
    startIdx: number,
    count: number,
    batchIndex: number,
    forceRegenerateBatch = false
  ) => {
    setBatchError(null);
    setFailedBatchCtx(null);
    setBatchStatusNotice(null);

    const endBound = Math.min(project.scenes.length - 1, startIdx + Math.max(1, count) - 1);
    const runsInBatch = forceRegenerateBatch
      ? [{ startIdx, count: Math.max(1, endBound - startIdx + 1), batchIndex }]
      : buildPendingSceneRuns(project.scenes, count, { rangeStart: startIdx, rangeEnd: endBound });
    const runsToExecute =
      runsInBatch.length > 0
        ? runsInBatch
        : [{ startIdx, count: Math.max(1, endBound - startIdx + 1), batchIndex }];
    const totalNeededScenes = runsToExecute.reduce((sum, r) => sum + r.count, 0);

    const preflightErr = validateMotionPreflight(totalNeededScenes);
    if (preflightErr) {
      setBatchError(preflightErr);
      return;
    }

    setRunningBatchIdx(batchIndex);
    let workingScenes = [...project.scenes];
    let currentStart = runsToExecute[0].startIdx;
    let currentCount = runsToExecute[0].count;
    let totalTokensSpent = 0;
    let generatedScenesCount = 0;

    try {
      const { headers, authPayload } = await buildMotionRequestContext();
      for (const r of runsToExecute) {
        currentStart = r.startIdx;
        currentCount = r.count;
        setBatchStatusNotice(`Mengirim Scene ${r.startIdx + 1}${r.count > 1 ? `–${r.startIdx + r.count}` : ""} ke AI...`);
        const data = await runAsyncMotionJob<{
          results?: { sceneNumber: number; sceneIndex: number; code: string; sfxCues: SfxCue[] }[];
          tokensUsed?: number;
          tokenBalance?: number;
        }>(
          "/api/gemini/draw-batch/start",
          {
            project: { ...project, scenes: workingScenes },
            activeStyle,
            sceneStartIndex: r.startIdx,
            batchSize: r.count,
            qualityTier: motionQuality,
            ...authPayload,
          },
          headers,
          (progressText) => setBatchStatusNotice(progressText)
        );
        if (typeof data.tokensUsed === "number") {
          totalTokensSpent += data.tokensUsed;
        }
        if (typeof data.tokenBalance === "number" && activeUserEmail) {
          applyServerTokenState(activeUserEmail, data.tokenBalance);
          void syncAiTokensFromServer(activeUserEmail);
        }
        if (!data.results || data.results.length === 0) {
          throw new Error("Batch AI tidak mengembalikan kode animasi.");
        }
        const map = new Map(data.results.map((item) => [item.sceneIndex, item]));
        workingScenes = workingScenes.map((sc, idx) => {
          const item = map.get(idx);
          if (!item) return sc;
          return {
            ...sc,
            customCode: item.code,
            sfxCues: item.sfxCues,
            wordTimings: sc.wordTimings && sc.wordTimings.length > 0 ? sc.wordTimings : computeSceneWordTimings(sc),
          };
        });
        onUpdateProject({ scenes: workingScenes });
        generatedScenesCount += data.results.length;
      }

      jumpToScene(runsToExecute[0].startIdx);
      const tokenNote =
        totalTokensSpent > 0
          ? ` (-${totalTokensSpent.toLocaleString("id-ID")} Token AI)`
          : "";
      setBatchStatusNotice(
        `Selesai menganimasikan ${generatedScenesCount} scene (mulai Scene ${runsToExecute[0].startIdx + 1})!${tokenNote}`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Gagal membuat animasi batch.";
      setBatchError(msg);
      setFailedBatchCtx({ startIdx: currentStart, count: currentCount, error: msg });
    } finally {
      setRunningBatchIdx(null);
    }
  };

  const handleGenerateAllBatchesAi = async () => {
    if (project.scenes.length === 0) return;
    setBatchError(null);
    setFailedBatchCtx(null);
    setBatchStatusNotice(null);

    const pendingRuns = buildPendingSceneRuns(project.scenes, batchSize);
    const runsToExecute =
      pendingRuns.length > 0
        ? pendingRuns
        : buildPendingSceneRuns(project.scenes, batchSize, { forceAll: true });
    const totalScenesToRun = runsToExecute.reduce((sum, r) => sum + r.count, 0);

    const preflightErr = validateMotionPreflight(totalScenesToRun);
    if (preflightErr) {
      setBatchError(preflightErr);
      return;
    }

    setIsGeneratingAllBatches(true);

    let workingScenes = [...project.scenes];
    let currentStart = runsToExecute[0]?.startIdx ?? 0;
    let currentCount = runsToExecute[0]?.count || batchSize;
    let totalTokensSpent = 0;
    const isResuming = pendingRuns.length > 0 && animatedCount > 0;
    try {
      const { headers, authPayload } = await buildMotionRequestContext();
      for (const r of runsToExecute) {
        currentStart = r.startIdx;
        currentCount = r.count;
        setRunningBatchIdx(r.batchIndex);
        const rangeLabel = r.count > 1 ? `Scene ${r.startIdx + 1}–${r.startIdx + r.count}` : `Scene ${r.startIdx + 1}`;
        setBatchStatusNotice(
          isResuming && r === runsToExecute[0]
            ? `Melanjutkan dari ${rangeLabel}...`
            : `Menganimasikan ${rangeLabel}...`
        );
        const data = await runAsyncMotionJob<{
          results?: { sceneNumber: number; sceneIndex: number; code: string; sfxCues: SfxCue[] }[];
          tokensUsed?: number;
          tokenBalance?: number;
        }>(
          "/api/gemini/draw-batch/start",
          {
            project: { ...project, scenes: workingScenes },
            activeStyle,
            sceneStartIndex: r.startIdx,
            batchSize: r.count,
            qualityTier: motionQuality,
            ...authPayload,
          },
          headers,
          (progressText) => setBatchStatusNotice(progressText)
        );
        if (typeof data.tokensUsed === "number") {
          totalTokensSpent += data.tokensUsed;
        }
        if (typeof data.tokenBalance === "number" && activeUserEmail) {
          applyServerTokenState(activeUserEmail, data.tokenBalance);
          void syncAiTokensFromServer(activeUserEmail);
        }
        if (data.results && data.results.length > 0) {
          const map = new Map(data.results.map((item) => [item.sceneIndex, item]));
          workingScenes = workingScenes.map((sc, idx) => {
            const item = map.get(idx);
            if (!item) return sc;
            return {
              ...sc,
              customCode: item.code,
              sfxCues: item.sfxCues,
              wordTimings: sc.wordTimings && sc.wordTimings.length > 0 ? sc.wordTimings : computeSceneWordTimings(sc),
            };
          });
          onUpdateProject({ scenes: workingScenes });
        }
      }
      const tokenNote =
        totalTokensSpent > 0
          ? ` (-${totalTokensSpent.toLocaleString("id-ID")} Token AI)`
          : "";
      setBatchStatusNotice(`Semua ${workingScenes.length} scene selesai beranimasi @advanced!${tokenNote}`);
    } catch (err) {
      const rawMsg = err instanceof Error ? err.message : "Proses animasi otomatis terhenti.";
      const completedSoFar = workingScenes.filter((s) => isSceneVisualGenerated(s)).length;
      const resumeHint =
        completedSoFar > 0
          ? ` (Scene yang sudah selesai tersimpan — klik Lanjutkan untuk meneruskan dari Scene ${currentStart + 1})`
          : "";
      const fullErr = `${rawMsg}${resumeHint}`;
      setBatchError(fullErr);
      setFailedBatchCtx({ startIdx: currentStart, count: currentCount, error: fullErr });
    } finally {
      setRunningBatchIdx(null);
      setIsGeneratingAllBatches(false);
    }
  };

  const handleApplyPastedJs = () => {
    if (!pasteModal) return;
    setPasteError(null);
    try {
      const parsed = parseBatchSceneJsResponse(
        pasteText,
        project.scenes,
        pasteModal.startIdx,
        pasteModal.count
      );
      applyBatchResultsToProject(parsed);
      jumpToScene(pasteModal.startIdx);
      setBatchStatusNotice(`Berhasil menerapkan kode JS untuk ${parsed.length} scene!`);
      setPasteModal(null);
      setPasteText("");
    } catch (err) {
      setPasteError(err instanceof Error ? err.message : "Format kode JS belum terbaca.");
    }
  };

  const handleReviseCurrentSceneAi = async () => {
    if (!currentScene) return;
    setBatchError(null);
    setBatchStatusNotice(null);

    const preflightErr = validateMotionPreflight(1);
    if (preflightErr) {
      setBatchError(preflightErr);
      return;
    }

    setIsRevisingScene(true);
    setBatchStatusNotice(`Mengirim revisi Scene ${safeSceneIdx + 1}...`);
    try {
      const { headers, authPayload } = await buildMotionRequestContext();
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
          sceneIndex: safeSceneIdx,
          revisionInstruction: revisionNote.trim(),
          qualityTier: motionQuality,
          ...authPayload,
        },
        headers,
        (progressText) => setBatchStatusNotice(progressText)
      );
      if (typeof data.tokenBalance === "number" && activeUserEmail) {
        applyServerTokenState(activeUserEmail, data.tokenBalance);
        void syncAiTokensFromServer(activeUserEmail);
      }
      if (!data.code) throw new Error("AI tidak mengembalikan kode animasi scene.");
      applyBatchResultsToProject([
        { sceneIndex: safeSceneIdx, code: data.code, sfxCues: data.sfxCues || [] },
      ]);
      setRevisionNote("");
      const tokenNote =
        typeof data.tokensUsed === "number"
          ? ` (-${data.tokensUsed.toLocaleString("id-ID")} Token AI)`
          : "";
      setBatchStatusNotice(`Scene ${safeSceneIdx + 1} berhasil diperbarui!${tokenNote}`);
    } catch (err) {
      setBatchError(err instanceof Error ? err.message : "Gagal merevisi animasi scene.");
    } finally {
      setIsRevisingScene(false);
    }
  };

  const handleSyncWordTimings = async () => {
    setIsSyncingSubtitles(true);
    setSyncNotice(null);
    try {
      let adjustedCount = 0;
      let totalWordsSynced = 0;
      let measuredAudioCount = 0;

      const syncedScenes = await Promise.all(
        project.scenes.map(async (sc) => {
          const prevDur = Number(sc.durationSec) || 4;
          const result = await analyzeAudioAndComputeWordTimings(sc);
          if (result.measured) measuredAudioCount++;
          if (Math.abs(result.durationSec - prevDur) >= 0.05) adjustedCount++;
          totalWordsSynced += result.wordTimings.length;
          return {
            ...sc,
            durationSec: result.durationSec,
            wordTimings: result.wordTimings,
          };
        })
      );

      onUpdateProject({ scenes: syncedScenes });
      const totalDur = syncedScenes.reduce((acc, s) => acc + (Number(s.durationSec) || 4), 0);
      setSyncNotice(
        `Subtitle disinkronkan: ${totalWordsSynced} kata di ${syncedScenes.length} scene (${measuredAudioCount} audio dianalisis, ${adjustedCount} durasi dikoreksi, total ${totalDur.toFixed(1)} dtk).`
      );
      setTimeout(() => setSyncNotice(null), 5000);
    } finally {
      setIsSyncingSubtitles(false);
    }
  };

  const handleExportVideo = async () => {
    if (trialLimitReached) {
      setShowMemberHint(true);
      return;
    }
    setExportError(null);
    setIsExporting(true);
    setExportProgress(2);
    setExportStatus(`Memulai render ${exportDims.badge}...`);
    try {
      const { blob, ext } = await exportProjectToVideo(
        project,
        activeStyle,
        loadedImages,
        (pct, label) => {
          setExportProgress(pct);
          setExportStatus(label);
        },
        resolution
      );
      const url = URL.createObjectURL(blob);
      const sizeMb = (blob.size / (1024 * 1024)).toFixed(2);
      setExportedUrl({ url, ext, sizeMb, badge: exportDims.badge });

      const a = document.createElement("a");
      a.href = url;
      const safeName = (project.title || "galore-motion").toLowerCase().replace(/[^a-z0-9]+/g, "-");
      a.download = `${safeName}-${resolution}.${ext}`;
      a.click();
      onExportCompleted?.();
    } catch (err) {
      setExportError(err instanceof Error ? err.message : "Gagal mengekspor video.");
    } finally {
      setIsExporting(false);
    }
  };

  const handleDownloadScript = () => {
    const seoBlock = project.seo
      ? [
          "",
          "=== CAPTION & SEO UPLOAD ===",
          `Judul YouTube: ${project.seo.title}`,
          `Caption TikTok/Reels: ${project.seo.short}`,
          `Deskripsi:\n${project.seo.description}`,
          `Hashtag: ${project.seo.hashtags.join(" ")}`,
          `Tags: ${project.seo.tags.join(", ")}`,
        ]
      : [];
    const lines = [
      `JUDUL: ${project.title}`,
      `TOPIK: ${project.topic}`,
      `GAYA: ${activeStyle.name} (${project.aspectRatio} · ${exportDims.badge})`,
      "",
      ...project.scenes.map(
        (sc, i) =>
          `[Scene ${i + 1} · ${sc.durationSec}s · ${sc.motionPreset}]\nJudul Layar: ${sc.headline}\nNarasi: ${sc.narasi}\n`
      ),
      ...seoBlock,
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(project.title || "naskah-galore").toLowerCase().replace(/[^a-z0-9]+/g, "-")}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const sfxEnabled = project.sfxEnabled !== false;
  const sfxVolPct = Math.round((project.sfxVolume ?? 0.65) * 100);

  return (
    <div className="space-y-5">
      {/* Main 3-Column Studio Grid */}
      <div className="grid gap-5 xl:grid-cols-[290px_minmax(0,1fr)_350px]">
        {/* LEFT COLUMN: Batch Animation Runner */}
        <aside className="min-w-0 space-y-4">
          <div className="galore-card p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="font-[var(--font-display)] text-sm font-extrabold text-[#f1f5f9]">
                Animasi otomatis
              </span>
              <span className="rounded-lg bg-[#00f0ff]/15 px-2 py-0.5 text-[11px] font-extrabold text-[#00f0ff]">
                @advanced
              </span>
            </div>

            <div
              className={`mt-2.5 rounded-xl border p-2.5 text-[10px] leading-relaxed ${
                tokenBalance > 0
                  ? "border-[#22ff88]/40 bg-[#081d15] text-[#bbf7d0]"
                  : "border-[#ff2e93]/45 bg-[#2a0c1d] text-[#ff8ac2]"
              }`}
            >
              {tokenBalance > 0 ? (
                <div className="space-y-1">
                  <p className="font-extrabold text-[#22ff88]">
                    Token AI Aktif · Saldo {tokenBalance.toLocaleString("id-ID")} Token AI
                  </p>
                  <p className="text-[#cbd5e1]">
                    Biaya {tokenCostPerScene} token / scene. Jika gagal generate, token tidak terpotong.
                  </p>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-2">
                  <span>Khusus pemilik Token AI ({tokenCostPerScene} token/scene).</span>
                  {onOpenTokenModal && (
                    <button
                      type="button"
                      onClick={onOpenTokenModal}
                      className="shrink-0 rounded-lg bg-[#00f0ff] px-2 py-1 text-[10px] font-extrabold text-[#060913] hover:brightness-110"
                    >
                      Isi Token
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* 2 Opsi Mode Kualitas Generate Otomatis */}
            <div className="mt-2.5 grid grid-cols-2 gap-1.5 rounded-xl border border-white/12 bg-[#070912] p-1">
              <button
                type="button"
                disabled={isGeneratingAllBatches || runningBatchIdx !== null}
                onClick={() => onUpdateProject({ motionQuality: "standard" })}
                className={`rounded-lg px-2.5 py-2 text-left transition disabled:opacity-60 ${
                  motionQuality === "standard"
                    ? "border border-[#00f0ff]/65 bg-[#0c2138] text-[#f1f5f9] shadow-[0_0_12px_rgba(0,240,255,0.2)]"
                    : "border border-transparent text-[#94a3b8] hover:text-[#f1f5f9]"
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-extrabold">Standar</span>
                  <span
                    className={`font-mono text-[10px] font-black tabular-nums ${
                      motionQuality === "standard" ? "text-[#00f0ff]" : "text-[#94a3b8]"
                    }`}
                  >
                    {tierTokenCosts.standard}/sc
                  </span>
                </div>
                <p className="mt-0.5 text-[9px] text-[#94a3b8]">Cepat &amp; hemat token</p>
              </button>

              <button
                type="button"
                disabled={isGeneratingAllBatches || runningBatchIdx !== null}
                onClick={() => onUpdateProject({ motionQuality: "high" })}
                className={`rounded-lg px-2.5 py-2 text-left transition disabled:opacity-60 ${
                  motionQuality === "high"
                    ? "border border-[#ff6a13]/70 bg-[#2b1408] text-[#f1f5f9] shadow-[0_0_12px_rgba(255,106,19,0.24)]"
                    : "border border-transparent text-[#94a3b8] hover:text-[#f1f5f9]"
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-extrabold">High</span>
                  <span
                    className={`font-mono text-[10px] font-black tabular-nums ${
                      motionQuality === "high" ? "text-[#ff9853]" : "text-[#94a3b8]"
                    }`}
                  >
                    {tierTokenCosts.high}/sc
                  </span>
                </div>
                <p className="mt-0.5 text-[9px] text-[#94a3b8]">Detail visual maksimal</p>
              </button>
            </div>

            <button
              type="button"
              onClick={handleGenerateAllBatchesAi}
              disabled={isGeneratingAllBatches || project.scenes.length === 0}
              className="galore-btn mt-3 flex w-full items-center justify-center gap-2 rounded-xl border-[#ff6a13]/60 bg-gradient-to-r from-[#FF6A13] to-[#FF2E93] px-4 py-2.5 text-xs font-extrabold text-white shadow-[0_8px_22px_rgba(255,106,19,0.28)] disabled:opacity-55"
            >
              {isGeneratingAllBatches ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              {isGeneratingAllBatches
                ? "Sedang menganimasikan..."
                : animatedCount > 0 && !allBatchesReady
                  ? `Lanjutkan (${motionQuality === "high" ? "High" : "Standar"}) dari Scene ${(nextPendingSceneIdx >= 0 ? nextPendingSceneIdx : animatedCount) + 1}`
                  : allBatchesReady
                    ? `Buat ulang semua (${motionQuality === "high" ? "High" : "Standar"})`
                    : `Generate ${motionQuality === "high" ? "High" : "Standar"} otomatis`}
            </button>
            <p className="mt-2 text-[10px] leading-relaxed text-[#94a3b8]">
              Mode <strong className="text-[#cbd5e1]">{motionQuality === "high" ? "High" : "Standar"}</strong> ·{" "}
              <strong className="text-[#00f0ff]">{tokenCostPerScene} token/scene</strong> (
              {Math.max(1, project.scenes.length - animatedCount || project.scenes.length) * tokenCostPerScene} token).
            </p>
          </div>

          <div className="galore-card p-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="font-[var(--font-display)] text-sm font-extrabold text-[#f1f5f9]">
                  Animasi Batch
                </h3>
                <p className="text-[11px] font-bold text-[#94a3b8] tabular-nums">
                  {animatedCount}/{project.scenes.length} scene kode 2D siap
                </p>
              </div>
              <select
                aria-label="Scene per kirim"
                value={batchSize}
                onChange={(e) => onUpdateProject({ sceneBatchSize: Number(e.target.value) || 3 })}
                className="rounded-xl border border-white/15 bg-[#070912] px-2.5 py-1.5 text-xs font-extrabold text-[#00f0ff] focus:border-[#00f0ff] focus:outline-none"
              >
                {BATCH_SIZE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <p className="mt-1 text-[10px] text-[#94a3b8]">
              Scene per kirim:{" "}
              <strong className="text-[#cbd5e1]">
                {BATCH_SIZE_OPTIONS.find((o) => o.value === batchSize)?.hint}
              </strong>
            </p>

            {/* Progress Bar */}
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-[#070912]">
              <div
                className="h-full bg-gradient-to-r from-[#ff6a13] via-[#00f0ff] to-[#22ff88] transition-all"
                style={{
                  width: `${project.scenes.length > 0 ? Math.round((animatedCount / project.scenes.length) * 100) : 0}%`,
                }}
              />
            </div>

            {batchError && (
              <div
                role="alert"
                className="mt-3 space-y-2 rounded-xl border border-[#ff2e93]/55 bg-[#2a0c1d] p-3 text-[11px] font-bold text-[#ff8ac2]"
              >
                <p>{batchError}</p>
                {onOpenTokenModal && /token ai/i.test(batchError) && (
                  <button
                    type="button"
                    onClick={onOpenTokenModal}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#00f0ff] px-2.5 py-1.5 text-[11px] font-extrabold text-[#060913] hover:brightness-110"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Isi Token AI Sekarang
                  </button>
                )}
                {failedBatchCtx && (() => {
                  const fixPrompt = buildBatchSceneFixPrompt({
                    errorMessage: failedBatchCtx.error,
                    pastedText: "",
                    project,
                    activeStyle,
                    sceneStartIndex: failedBatchCtx.startIdx,
                    batchSize: failedBatchCtx.count,
                  });
                  const fixParts = splitPromptIntoTwoParts(fixPrompt);
                  return (
                    <div className="space-y-1.5">
                      {/524|timeout|terlalu lama/i.test(batchError) && (
                        <button
                          type="button"
                          disabled={runningBatchIdx !== null || isGeneratingAllBatches}
                          onClick={() => {
                            onUpdateProject({ sceneBatchSize: 1 });
                            handleGenerateBatchAi(failedBatchCtx.startIdx, 1, failedBatchCtx.startIdx);
                          }}
                          className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#22ff88]/60 bg-[#22ff88]/15 px-2.5 py-1.5 text-[11px] font-extrabold text-[#22ff88] transition hover:bg-[#22ff88] hover:text-[#060913] disabled:opacity-50"
                        >
                          <Sparkles className="h-3.5 w-3.5" />
                          Ubah ke 1 Scene & Coba Lagi (Paling Cepat & Aman)
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={runningBatchIdx !== null || isGeneratingAllBatches}
                        onClick={() => {
                          const matchBatch = batches.find((b) => b.startIdx === failedBatchCtx.startIdx);
                          handleGenerateBatchAi(
                            failedBatchCtx.startIdx,
                            failedBatchCtx.count,
                            matchBatch ? matchBatch.batchIndex : 0
                          );
                        }}
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#00f0ff]/60 bg-[#00f0ff]/15 px-2.5 py-1.5 text-[11px] font-extrabold text-[#00f0ff] transition hover:bg-[#00f0ff] hover:text-[#060913] disabled:opacity-50"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        Coba Lagi Batch Ini (AI)
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCopyText("fix-batch-err", fixPrompt)}
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#facc15]/55 bg-[#facc15]/15 px-2.5 py-1.5 text-[11px] font-extrabold text-[#fde047] transition hover:bg-[#facc15] hover:text-[#060913]"
                      >
                        {copiedField === "fix-batch-err" ? (
                          <Check className="h-3.5 w-3.5 text-[#22ff88]" />
                        ) : (
                          <ClipboardCopy className="h-3.5 w-3.5" />
                        )}
                        {copiedField === "fix-batch-err"
                          ? "Prompt Revisi Tersalin! Kirim ke AI"
                          : "Salin Prompt Revisi (Manual AI)"}
                      </button>
                      <div className="grid grid-cols-3 gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            downloadPromptTxt(
                              fixPrompt,
                              `revisi-scene-${failedBatchCtx.startIdx + 1}`
                            )
                          }
                          className="inline-flex items-center justify-center gap-1 rounded-lg border border-white/15 bg-[#141c31] px-1.5 py-1 text-[10px] font-bold text-[#fde047] hover:border-[#facc15]"
                        >
                          <Download className="h-3 w-3" />
                          .txt
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCopyText("fix-batch-p1", fixParts.part1)}
                          className="inline-flex items-center justify-center gap-1 rounded-lg border border-white/15 bg-[#141c31] px-1.5 py-1 text-[10px] font-bold text-[#cbd5e1] hover:border-[#00f0ff] hover:text-[#00f0ff]"
                        >
                          {copiedField === "fix-batch-p1" ? <Check className="h-3 w-3 text-[#22ff88]" /> : null}
                          {copiedField === "fix-batch-p1" ? "P1 OK" : "Bagian 1"}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCopyText("fix-batch-p2", fixParts.part2)}
                          className="inline-flex items-center justify-center gap-1 rounded-lg border border-white/15 bg-[#141c31] px-1.5 py-1 text-[10px] font-bold text-[#cbd5e1] hover:border-[#00f0ff] hover:text-[#00f0ff]"
                        >
                          {copiedField === "fix-batch-p2" ? <Check className="h-3 w-3 text-[#22ff88]" /> : null}
                          {copiedField === "fix-batch-p2" ? "P2 OK" : "Bagian 2"}
                        </button>
                      </div>
                    </div>
                  );
                })()}
              </div>
            )}

            {batchStatusNotice && (
              <div className="mt-3 rounded-xl border border-[#22ff88]/45 bg-[#0a231c] p-2.5 text-[11px] font-bold text-[#bbf7d0]">
                {batchStatusNotice}
              </div>
            )}

            {/* Batch Cards */}
            <div className="mt-3 space-y-2.5">
              {batches.map((b) => {
                const isComplete = b.readyCount === b.scenes.length && b.scenes.length > 0;
                const isRunning = runningBatchIdx === b.batchIndex;
                const isCurrentBatch =
                  safeSceneIdx >= b.startIdx && safeSceneIdx <= b.endIdx;
                const promptCopyKey = `prompt-batch-${b.batchIndex}`;
                const promptText = buildBatchScenePrompt({
                  project,
                  activeStyle,
                  sceneStartIndex: b.startIdx,
                  batchSize: b.scenes.length,
                });

                return (
                  <div
                    key={b.batchIndex}
                    className={`rounded-2xl border p-3 transition ${
                      isCurrentBatch
                        ? "border-[#00f0ff]/70 bg-[#00f0ff]/10"
                        : "border-white/12 bg-[#070912]"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => jumpToScene(b.startIdx)}
                      className="flex w-full items-center justify-between gap-2 text-left"
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className={`inline-flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-extrabold ${
                            isComplete
                              ? "bg-[#22ff88] text-[#060913]"
                              : "border border-white/20 bg-[#141c31] text-[#94a3b8]"
                          }`}
                        >
                          {isComplete ? <Check className="h-3 w-3 stroke-[3]" /> : b.batchIndex + 1}
                        </span>
                        <div>
                          <p className="text-xs font-extrabold text-[#f1f5f9]">
                            Scene {b.startIdx + 1}
                            {b.endIdx > b.startIdx ? `–${b.endIdx + 1}` : ""}
                          </p>
                          <p className="text-[10px] font-semibold text-[#94a3b8]">
                            {isRunning
                              ? "AI sedang menggambar..."
                              : isComplete
                                ? "Selesai"
                                : b.readyCount > 0
                                  ? "Sebagian siap"
                                  : "Preset standar (belum @advanced)"}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`rounded-lg px-2 py-0.5 font-mono text-[11px] font-extrabold tabular-nums ${
                          isComplete
                            ? "bg-[#22ff88]/20 text-[#22ff88]"
                            : "bg-white/10 text-[#cbd5e1]"
                        }`}
                      >
                        {b.readyCount}/{b.scenes.length}
                      </span>
                    </button>

                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        disabled={isRunning || isGeneratingAllBatches}
                        onClick={() => handleGenerateBatchAi(b.startIdx, b.scenes.length, b.batchIndex, isComplete)}
                        className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-[#00f0ff]/45 bg-[#00f0ff]/15 px-2 py-1.5 text-[11px] font-extrabold text-[#00f0ff] transition hover:bg-[#00f0ff] hover:text-[#060913] disabled:opacity-50 whitespace-nowrap"
                      >
                        {isRunning ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <Wand2 className="h-3 w-3" />
                        )}
                        {isComplete ? "Buat Ulang" : b.readyCount > 0 ? "Lanjutkan Sisa" : "Buat AI"}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleCopyText(promptCopyKey, promptText)}
                        className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-[#141c31] px-2 py-1.5 text-[11px] font-bold text-[#cbd5e1] transition hover:border-[#00f0ff] hover:text-[#00f0ff] whitespace-nowrap"
                      >
                        {copiedField === promptCopyKey ? (
                          <Check className="h-3 w-3 text-[#22ff88]" />
                        ) : (
                          <ClipboardCopy className="h-3 w-3" />
                        )}
                        {copiedField === promptCopyKey ? "Tersalin" : "Salin"}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setPasteError(null);
                          setPasteText("");
                          setPasteModal({
                            startIdx: b.startIdx,
                            count: b.scenes.length,
                            title: `Tempel Kode JS — Scene ${b.startIdx + 1}${b.endIdx > b.startIdx ? `–${b.endIdx + 1}` : ""}`,
                          });
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-[#141c31] px-2 py-1.5 text-[11px] font-bold text-[#facc15] transition hover:border-[#facc15] whitespace-nowrap"
                      >
                        <ClipboardPaste className="h-3 w-3" />
                        Tempel
                      </button>
                    </div>

                    {/* Claude / anti-limit helper bar */}
                    <div className="mt-1.5 flex items-center gap-1 border-t border-white/8 pt-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          downloadPromptTxt(
                            promptText,
                            `prompt-scene-${b.startIdx + 1}${b.endIdx > b.startIdx ? `-${b.endIdx + 1}` : ""}`
                          )
                        }
                        title="Unduh prompt sebagai file .txt untuk dilampirkan di Claude agar tidak terpotong"
                        className="inline-flex flex-1 items-center justify-center gap-1 rounded-md border border-[#facc15]/30 bg-[#0b1120] px-1.5 py-1 text-[10px] font-bold text-[#fde047] transition hover:border-[#facc15]"
                      >
                        <Download className="h-2.5 w-2.5" />
                        Unduh .txt
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopyText(
                            `${promptCopyKey}-p1`,
                            splitPromptIntoTwoParts(promptText).part1
                          )
                        }
                        title="Salin Bagian 1 dari 2 (kirim bertahap ke Claude jika tempel terpotong)"
                        className="inline-flex flex-1 items-center justify-center gap-1 rounded-md border border-white/12 bg-[#0b1120] px-1.5 py-1 text-[10px] font-bold text-[#cbd5e1] transition hover:border-[#00f0ff] hover:text-[#00f0ff]"
                      >
                        {copiedField === `${promptCopyKey}-p1` ? (
                          <Check className="h-2.5 w-2.5 text-[#22ff88]" />
                        ) : null}
                        {copiedField === `${promptCopyKey}-p1` ? "P1 Ok" : "Bagian 1"}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopyText(
                            `${promptCopyKey}-p2`,
                            splitPromptIntoTwoParts(promptText).part2
                          )
                        }
                        title="Salin Bagian 2 dari 2 (kirim setelah Claude menerima Bagian 1)"
                        className="inline-flex flex-1 items-center justify-center gap-1 rounded-md border border-white/12 bg-[#0b1120] px-1.5 py-1 text-[10px] font-bold text-[#cbd5e1] transition hover:border-[#00f0ff] hover:text-[#00f0ff]"
                      >
                        {copiedField === `${promptCopyKey}-p2` ? (
                          <Check className="h-2.5 w-2.5 text-[#22ff88]" />
                        ) : null}
                        {copiedField === `${promptCopyKey}-p2` ? "P2 Ok" : "Bagian 2"}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </aside>

        {/* CENTER COLUMN: Preview Player + Samakan + Active Scene Inspector */}
        <section className="galore-card min-w-0 p-4 sm:p-6">
          {/* Header + Samakan */}
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-4">
            <div className="min-w-0">
              {editingTitle ? (
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={project.title}
                    onChange={(e) => onUpdateProject({ title: e.target.value })}
                    onBlur={() => setEditingTitle(false)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") setEditingTitle(false);
                    }}
                    autoFocus
                    className="rounded-lg border border-[#00f0ff] bg-[#070912] px-2.5 py-1 font-[var(--font-display)] text-base font-extrabold text-[#f1f5f9] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setEditingTitle(false)}
                    className="rounded-lg bg-[#00f0ff] px-2.5 py-1 text-xs font-extrabold text-[#060913]"
                  >
                    Simpan
                  </button>
                </div>
              ) : (
                <h2 className="font-[var(--font-display)] text-lg font-extrabold text-[#f1f5f9] sm:text-xl">
                  {project.title || "Preview Video"}
                </h2>
              )}
              <p className="text-xs font-semibold text-[#94a3b8]">
                {ratioMeta.label} ({exportDims.width}×{exportDims.height}) · {project.scenes.length} scene · {totalSec.toFixed(1)} detik ·{" "}
                <span className="text-[#00f0ff]">{activeStyle.name}</span>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleSyncWordTimings}
                disabled={isSyncingSubtitles || project.scenes.length === 0}
                title="Selaraskan durasi scene & ketepatan kata subtitle dengan file suara"
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#facc15]/50 bg-[#facc15]/15 px-3 py-1.5 text-xs font-extrabold text-[#fde047] transition hover:bg-[#facc15] hover:text-[#060913] disabled:opacity-50"
              >
                {isSyncingSubtitles ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="h-3.5 w-3.5" />
                )}
                Samakan Subtitle
              </button>
              <button
                type="button"
                onClick={onBack}
                className="galore-btn rounded-xl border-white/20 bg-[#141c31] px-3 py-1.5 text-xs font-extrabold text-[#f1f5f9] hover:border-[#00f0ff]"
              >
                Kembali ke Suara
              </button>
            </div>
          </div>

          {syncNotice && (
            <div className="mb-4 rounded-xl border border-[#22ff88]/50 bg-[#0b231b] px-3.5 py-2 text-xs font-bold text-[#bbf7d0]">
              {syncNotice}
            </div>
          )}

          {/* Player */}
          <MotionPreviewPlayer
            project={project}
            style={activeStyle}
            blankScreen={!allBatchesReady && !hasPresetCharacter}
            seekSceneSignal={seekSignal}
            onActiveSceneChange={setActiveSceneIndex}
          />
          {!allBatchesReady && !hasPresetCharacter && project.scenes.length > 0 && (
            <p className="mt-2 text-center text-xs font-semibold text-[#94a3b8]">
              Layar preview masih kosong sampai semua batch scene terisi animasi atau gambar ({animatedCount}/{project.scenes.length} scene siap).
            </p>
          )}

          {/* Inline Quick Subtitle Selector — langsung tampil di preview */}
          <div className="mt-4 flex flex-wrap items-center gap-2 rounded-2xl border border-[#00f0ff]/30 bg-[#070912] px-3.5 py-2.5">
            <div className="flex items-center gap-1.5 shrink-0">
              <TypeIcon className="h-4 w-4 text-[#00f0ff]" />
              <span className="text-[11px] font-extrabold text-[#f1f5f9]">Gaya Subtitle</span>
            </div>
            <select
              aria-label="Pilih Gaya Subtitle Preview"
              value={project.subtitleStyle}
              onChange={(e) => onUpdateProject({ subtitleStyle: e.target.value as SubtitleStyle })}
              className="min-w-0 flex-1 rounded-xl border border-white/15 bg-[#0a0f1e] px-3 py-1.5 text-xs font-bold text-[#00f0ff] focus:border-[#00f0ff] focus:outline-none"
            >
              {SUBTITLE_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setActiveQuickPanel((prev) => (prev === "subtitle" ? null : "subtitle"))}
              className={`shrink-0 rounded-xl border px-2.5 py-1.5 text-[11px] font-extrabold transition ${
                activeQuickPanel === "subtitle"
                  ? "border-[#00f0ff] bg-[#00f0ff] text-[#060913]"
                  : "border-white/15 bg-[#141c31] text-[#cbd5e1] hover:border-[#00f0ff] hover:text-[#00f0ff]"
              }`}
            >
              {activeQuickPanel === "subtitle" ? "Tutup Posisi" : "Ukuran & Posisi"}
            </button>
          </div>

          {/* Quick Studio Controls Bar (Subtitle · Latar · Logo · Judul) */}
          <div className="mt-5 grid grid-cols-4 gap-2 rounded-2xl border border-white/12 bg-[#070912] p-2 text-center">
            <button
              type="button"
              onClick={() => setActiveQuickPanel((prev) => (prev === "subtitle" ? null : "subtitle"))}
              className={`flex flex-col items-center justify-center gap-1 rounded-xl py-2 text-[11px] font-extrabold transition ${
                activeQuickPanel === "subtitle"
                  ? "bg-[#00f0ff]/15 text-[#00f0ff]"
                  : "text-[#cbd5e1] hover:bg-white/5 hover:text-[#00f0ff]"
              }`}
            >
              <TypeIcon className="h-4 w-4 text-[#00f0ff]" />
              Subtitle
            </button>
            <button
              type="button"
              onClick={() => setStylePickerOpen(true)}
              className="flex flex-col items-center justify-center gap-1 rounded-xl py-2 text-[11px] font-extrabold text-[#cbd5e1] transition hover:bg-white/5 hover:text-[#00f0ff]"
            >
              <Palette className="h-4 w-4 text-[#ff6a13]" />
              Latar
            </button>
            <button
              type="button"
              onClick={() => setActiveQuickPanel((prev) => (prev === "logo" ? null : "logo"))}
              className={`flex flex-col items-center justify-center gap-1 rounded-xl py-2 text-[11px] font-extrabold transition ${
                activeQuickPanel === "logo"
                  ? "bg-[#22ff88]/15 text-[#22ff88]"
                  : "text-[#cbd5e1] hover:bg-white/5 hover:text-[#22ff88]"
              }`}
            >
              <Sparkles className="h-4 w-4 text-[#22ff88]" />
              Logo
            </button>
            <button
              type="button"
              onClick={() => setEditingTitle(true)}
              className="flex flex-col items-center justify-center gap-1 rounded-xl py-2 text-[11px] font-extrabold text-[#cbd5e1] transition hover:bg-white/5 hover:text-[#facc15]"
            >
              <FileText className="h-4 w-4 text-[#facc15]" />
              Judul
            </button>
          </div>

          {activeQuickPanel === "subtitle" && (
            <div className="mt-3 rounded-2xl border border-[#00f0ff]/35 bg-[#0a0f1e] p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-[#00f0ff]">Pengaturan Subtitle</span>
                <button
                  type="button"
                  onClick={() => setActiveQuickPanel(null)}
                  className="text-[11px] font-bold text-[#94a3b8] hover:text-white"
                >
                  Tutup
                </button>
              </div>
              <div className="mt-2.5 grid gap-3 sm:grid-cols-[1fr_auto] sm:items-center">
                <select
                  aria-label="Gaya Subtitle"
                  value={project.subtitleStyle}
                  onChange={(e) => onUpdateProject({ subtitleStyle: e.target.value as SubtitleStyle })}
                  className="w-full rounded-xl border border-white/15 bg-[#070912] px-3 py-2 text-xs font-semibold text-[#f1f5f9] focus:border-[#00f0ff] focus:outline-none"
                >
                  {SUBTITLE_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                <div className="flex items-center gap-1.5">
                  {[
                    { label: "Kecil", val: 0.85 },
                    { label: "Normal", val: 1 },
                    { label: "Besar", val: 1.2 },
                  ].map((sz) => {
                    const cur = project.subtitleScale ?? 1;
                    const active = Math.abs(cur - sz.val) < 0.06;
                    return (
                      <button
                        key={sz.label}
                        type="button"
                        onClick={() => onUpdateProject({ subtitleScale: sz.val })}
                        className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-extrabold transition ${
                          active
                            ? "border-[#00f0ff] bg-[#00f0ff] text-[#060913]"
                            : "border-white/15 bg-[#070912] text-[#cbd5e1] hover:border-white/35"
                        }`}
                      >
                        {sz.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 9-Position Subtitle Grid */}
              <div className="mt-3 border-t border-white/10 pt-3">
                <span className="mb-1.5 block text-[11px] font-bold text-[#94a3b8]">
                  Posisi Subtitle (Grid 9 Posisi Layar)
                </span>
                <div className="grid grid-cols-3 gap-1.5 max-w-[320px]">
                  {[
                    { pos: "top_left", label: "↖ Kiri Atas" },
                    { pos: "top", label: "↑ Tengah Atas" },
                    { pos: "top_right", label: "↗ Kanan Atas" },
                    { pos: "center_left", label: "← Kiri Tengah" },
                    { pos: "center", label: "• Tengah Layar" },
                    { pos: "center_right", label: "→ Kanan Tengah" },
                    { pos: "bottom_left", label: "↙ Kiri Bawah" },
                    { pos: "bottom", label: "↓ Bawah (Standar)" },
                    { pos: "bottom_right", label: "↘ Kanan Bawah" },
                  ].map((item) => {
                    const active = (project.subtitlePosition || "bottom") === item.pos;
                    return (
                      <button
                        key={item.pos}
                        type="button"
                        onClick={() => onUpdateProject({ subtitlePosition: item.pos as SubtitlePosition })}
                        className={`rounded-lg border px-2 py-1.5 text-[10px] font-bold transition text-center ${
                          active
                            ? "border-[#00f0ff] bg-[#00f0ff] text-[#060913] shadow-[0_0_10px_rgba(0,240,255,0.4)]"
                            : "border-white/15 bg-[#070912] text-[#94a3b8] hover:border-white/35 hover:text-white"
                        }`}
                        title={item.label}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {activeQuickPanel === "logo" && (
            <div className="mt-3 rounded-2xl border border-[#22ff88]/35 bg-[#0a0f1e] p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-[#22ff88]">Watermark & Warna Aksen</span>
                <button
                  type="button"
                  onClick={() => setActiveQuickPanel(null)}
                  className="text-[11px] font-bold text-[#94a3b8] hover:text-white"
                >
                  Tutup
                </button>
              </div>
              <div className="mt-2.5 grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-[#94a3b8]">Watermark / Nama Akun</label>
                  <input
                    type="text"
                    value={project.brandName}
                    onChange={(e) => onUpdateProject({ brandName: e.target.value })}
                    placeholder="@galoremotion"
                    className="w-full rounded-xl border border-white/15 bg-[#070912] px-3 py-1.5 text-xs font-semibold text-[#f1f5f9] focus:border-[#22ff88] focus:outline-none"
                  />
                </div>
                <div>
                  <span className="mb-1 block text-[11px] font-bold text-[#94a3b8]">Warna Aksen</span>
                  <div className="flex flex-wrap gap-1.5">
                    {ACCENT_SWATCHES.map((sw) => {
                      const active = project.brandAccentOverride === sw.value;
                      return (
                        <button
                          key={sw.label}
                          type="button"
                          onClick={() => onUpdateProject({ brandAccentOverride: sw.value })}
                          className={`rounded-lg border px-2 py-1 text-[11px] font-extrabold transition ${
                            active
                              ? "border-[#00f0ff] bg-[#00f0ff] text-[#060913]"
                              : "border-white/15 bg-[#141c31] text-[#f1f5f9] hover:border-white/35"
                          }`}
                        >
                          {sw.value ? (
                            <span className="inline-flex items-center gap-1">
                              <span className="h-2.5 w-2.5 rounded-full border border-black/30" style={{ backgroundColor: sw.value }} />
                              {sw.label.split(" ")[0]}
                            </span>
                          ) : (
                            "Bawaan"
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Watermark Text & Position */}
                <div className="mt-3 border-t border-white/10 pt-3 sm:col-span-2">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-[11px] font-bold text-[#94a3b8]">
                        Teks Watermark Khusus (Opsional)
                      </label>
                      <input
                        type="text"
                        value={project.watermarkText ?? ""}
                        onChange={(e) => onUpdateProject({ watermarkText: e.target.value })}
                        placeholder={project.brandName || "@username_kamu"}
                        className="w-full rounded-xl border border-white/15 bg-[#070912] px-3 py-1.5 text-xs font-semibold text-[#f1f5f9] placeholder:text-[#64748b] focus:border-[#22ff88] focus:outline-none"
                      />
                    </div>
                    <div>
                      <span className="mb-1 block text-[11px] font-bold text-[#94a3b8]">
                        Posisi Sudut Watermark
                      </span>
                      <div className="grid grid-cols-2 gap-1.5">
                        {[
                          { pos: "bottom_right", label: "↘ Bawah Kanan" },
                          { pos: "bottom_left", label: "↙ Bawah Kiri" },
                          { pos: "top_right", label: "↗ Atas Kanan" },
                          { pos: "top_left", label: "↖ Atas Kiri" },
                        ].map((wp) => {
                          const active = (project.watermarkPosition || "bottom_right") === wp.pos;
                          return (
                            <button
                              key={wp.pos}
                              type="button"
                              onClick={() => onUpdateProject({ watermarkPosition: wp.pos as WatermarkPosition })}
                              className={`rounded-lg border px-2 py-1 text-[10px] font-bold transition text-center ${
                                active
                                  ? "border-[#22ff88] bg-[#22ff88] text-[#060913]"
                                  : "border-white/15 bg-[#070912] text-[#94a3b8] hover:border-white/35 hover:text-white"
                              }`}
                            >
                              {wp.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-[11px] font-bold text-[#94a3b8]">
                        Info Podcaster / Penceramah <span className="font-normal text-[#64748b]">(opsional · muncul di bawah subtitle tiap scene)</span>
                      </label>
                      <input
                        type="text"
                        dir="auto"
                        value={project.speakerLabel ?? ""}
                        onChange={(e) => onUpdateProject({ speakerLabel: e.target.value })}
                        placeholder="Mis. Ust. Khalid Basalamah · Kajian Subuh"
                        className="w-full rounded-xl border border-white/15 bg-[#070912] px-3 py-1.5 text-xs font-semibold text-[#f1f5f9] placeholder:text-[#64748b] focus:border-[#00f0ff] focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Active Scene Inspector Card */}
          {currentScene && (
            <div className="mt-5 rounded-2xl border border-[#00f0ff]/35 bg-[#0a0f1e] p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={safeSceneIdx <= 0}
                    onClick={() => jumpToScene(safeSceneIdx - 1)}
                    aria-label="Scene sebelumnya"
                    className="rounded-lg border border-white/15 bg-[#141c31] p-1 text-[#cbd5e1] disabled:opacity-30"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <span className="font-[var(--font-display)] text-sm font-extrabold text-[#f1f5f9]">
                    Scene {safeSceneIdx + 1}{" "}
                    <span className="font-normal text-[#94a3b8]">dari {project.scenes.length}</span>
                  </span>
                  <button
                    type="button"
                    disabled={safeSceneIdx >= project.scenes.length - 1}
                    onClick={() => jumpToScene(safeSceneIdx + 1)}
                    aria-label="Scene berikutnya"
                    className="rounded-lg border border-white/15 bg-[#141c31] p-1 text-[#cbd5e1] disabled:opacity-30"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className={`rounded-lg px-2.5 py-0.5 text-[11px] font-extrabold ${
                      currentScene.customVideoDataUrl
                        ? "bg-[#a855f7]/25 text-[#e9d5ff]"
                        : currentScene.customImageDataUrl
                          ? "bg-[#22ff88]/20 text-[#22ff88]"
                          : isAdvancedSceneCode(currentScene.customCode)
                            ? "bg-[#22ff88]/20 text-[#22ff88]"
                            : currentScene.customCode
                              ? "bg-[#00f0ff]/20 text-[#00f0ff]"
                              : "bg-white/10 text-[#cbd5e1]"
                    }`}
                  >
                    {currentScene.customVideoDataUrl
                      ? "Video Flow aktif"
                      : currentScene.customImageDataUrl
                        ? "Gambar AI aktif"
                        : isAdvancedSceneCode(currentScene.customCode)
                          ? "@advanced siap"
                          : currentScene.customCode
                            ? "2D siap"
                            : hasPresetCharacter && charSpec.preset
                              ? `Karakter: ${charSpec.preset.name}`
                              : "preset dasar"}
                  </span>
                  {currentScene.customVideoDataUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        updateCurrentScene({
                          customVideoDataUrl: undefined,
                          customVideoName: undefined,
                        })
                      }
                      title="Hapus video upload agar kembali memakai gambar / animasi 2D"
                      className="rounded-lg border border-white/15 bg-[#141c31] px-2 py-0.5 text-[10px] font-bold text-[#cbd5e1] transition hover:border-[#ff2e93] hover:text-[#ff70b8]"
                    >
                      Hapus video
                    </button>
                  )}
                  {!currentScene.customVideoDataUrl && currentScene.customImageDataUrl && (
                    <button
                      type="button"
                      onClick={() => updateCurrentScene({ customImageDataUrl: undefined })}
                      title="Hapus gambar upload agar memakai kode animasi 2D / preset"
                      className="rounded-lg border border-white/15 bg-[#141c31] px-2 py-0.5 text-[10px] font-bold text-[#cbd5e1] transition hover:border-[#ff2e93] hover:text-[#ff70b8]"
                    >
                      Hapus gambar
                    </button>
                  )}
                </div>
              </div>

              <div className="mt-3">
                <label className="mb-1 block text-[11px] font-bold text-[#94a3b8]">Narasi & Subtitle Scene</label>
                <textarea
                  rows={2}
                  dir="auto"
                  value={currentScene.narasi}
                  onChange={(e) => updateCurrentScene({ narasi: e.target.value })}
                  className="w-full rounded-xl border border-white/15 bg-[#070912] px-3 py-2 text-sm font-semibold text-[#f1f5f9] focus:border-[#00f0ff] focus:outline-none"
                />
              </div>

              <div className="mt-3 grid gap-2.5 sm:grid-cols-4">
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-[#94a3b8]">Animasi Teks</label>
                  <select
                    value={currentScene.motionPreset || "kinetic_type"}
                    onChange={(e) => updateCurrentScene({ motionPreset: e.target.value as MotionPreset })}
                    className="w-full rounded-xl border border-white/15 bg-[#070912] px-2.5 py-1.5 text-xs font-bold text-[#f1f5f9] focus:border-[#00f0ff] focus:outline-none"
                  >
                    <option value="kinetic_type">Teks Kinetik</option>
                    <option value="kinetic_slam">Kinetic Typography (Slam)</option>
                    <option value="quote_callout">Kutipan Sorot</option>
                    <option value="stat_counter">Angka / Harga</option>
                    <option value="checklist">Checklist Poin</option>
                    <option value="flowchart">Diagram Alur</option>
                    <option value="split_compare">Bandingkan 2 Hal</option>
                    <option value="chat_bubble">POV / Chat HP</option>
                    <option value="photo_showcase">Foto Produk</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-[#94a3b8]">Kata ditebalkan</label>
                  <input
                    type="text"
                    dir="auto"
                    value={currentScene.emphasis || ""}
                    onChange={(e) => updateCurrentScene({ emphasis: e.target.value })}
                    placeholder="kata kunci"
                    className="w-full rounded-xl border border-white/15 bg-[#070912] px-3 py-1.5 text-xs font-bold text-[#00f0ff] focus:border-[#00f0ff] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-[#94a3b8]">Latar</label>
                  <select
                    value={currentScene.sceneMood || "auto"}
                    onChange={(e) => updateCurrentScene({ sceneMood: e.target.value as SceneMood })}
                    className="w-full rounded-xl border border-white/15 bg-[#070912] px-2.5 py-1.5 text-xs font-bold text-[#f1f5f9] focus:border-[#00f0ff] focus:outline-none"
                  >
                    <option value="auto">Otomatis</option>
                    <option value="paper">Terang</option>
                    <option value="dusk">Menengah</option>
                    <option value="night">Gelap</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-[#94a3b8]">Detik</label>
                  <input
                    type="number"
                    min={1.5}
                    max={15}
                    step={0.1}
                    value={currentScene.durationSec}
                    onChange={(e) =>
                      updateCurrentScene({ durationSec: Math.max(1.5, Math.min(15, Number(e.target.value) || 4)) })
                    }
                    className="w-full rounded-xl border border-white/15 bg-[#070912] px-3 py-1.5 font-mono text-xs font-bold text-[#f1f5f9] tabular-nums focus:border-[#00f0ff] focus:outline-none"
                  />
                </div>
              </div>

              <div className="mt-3">
                <label className="mb-1 block text-[11px] font-bold text-[#94a3b8]">Ide visual scene</label>
                <input
                  type="text"
                  value={currentScene.visualAction || currentScene.headline || ""}
                  onChange={(e) => updateCurrentScene({ visualAction: e.target.value })}
                  className="w-full rounded-xl border border-white/15 bg-[#070912] px-3 py-1.5 text-xs font-medium text-[#cbd5e1] focus:border-[#00f0ff] focus:outline-none"
                />
              </div>

              {hasPresetCharacter &&
                charSpec.preset &&
                !currentScene.customImageDataUrl &&
                !currentScene.customVideoDataUrl && (
                <div className="mt-3 rounded-xl border border-[#00f0ff]/25 bg-[#070d1b] p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="text-[11px] font-extrabold text-[#00f0ff]">
                      Pose Karakter ({charSpec.preset.name} · {CHARACTER_POSES.length} Pose)
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        const randPose =
                          CHARACTER_POSES[Math.floor(Math.random() * CHARACTER_POSES.length)];
                        if (randPose) updateCurrentScene({ characterPose: randPose.id });
                      }}
                      className="rounded-lg border border-white/15 bg-[#141c31] px-2 py-0.5 text-[10px] font-bold text-[#cbd5e1] hover:border-[#00f0ff] hover:text-[#00f0ff]"
                    >
                      Acak Pose
                    </button>
                  </div>
                  <select
                    aria-label="Pose Karakter Scene"
                    value={currentScene.characterPose || "auto"}
                    onChange={(e) => updateCurrentScene({ characterPose: e.target.value })}
                    className="mt-1.5 w-full rounded-xl border border-white/15 bg-[#070912] px-2.5 py-1.5 text-xs font-bold text-[#f1f5f9] focus:border-[#00f0ff] focus:outline-none"
                  >
                    <option value="auto">
                      Otomatis (Ikut Narasi:{" "}
                      {CHARACTER_POSES.find(
                        (p) =>
                          p.id ===
                          inferCharacterPoseForScene(
                            currentScene.visualAction,
                            currentScene.narasi,
                            currentScene.headline,
                            safeSceneIdx
                          )
                      )?.label || "melambai"}
                      )
                    </option>
                    {CHARACTER_POSES.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.label}
                      </option>
                    ))}
                  </select>

                  {currentScene.customCode && !/\bs\.char\s*\(/.test(currentScene.customCode) && (
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#facc15]/35 bg-[#1c1607] px-2.5 py-1.5">
                      <span className="text-[10px] font-semibold text-[#fde047]">
                        Kode @advanced scene ini masih menggambar tokoh lama, bukan {charSpec.preset.name}.
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => updateCurrentScene({ customCode: undefined })}
                          className="rounded-md bg-[#22ff88] px-2 py-0.5 text-[10px] font-extrabold text-[#060913] hover:brightness-110"
                        >
                          Pakai Pose {charSpec.preset.name}
                        </button>
                        <button
                          type="button"
                          disabled={isRevisingScene || isGeneratingAllBatches}
                          onClick={handleReviseCurrentSceneAi}
                          className="rounded-md border border-[#00f0ff]/50 bg-[#00f0ff]/15 px-2 py-0.5 text-[10px] font-extrabold text-[#00f0ff] hover:bg-[#00f0ff] hover:text-[#060913] disabled:opacity-50"
                        >
                          Gambar Ulang AI
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Revisi Animasi (AI & Relay) */}
              <div className="mt-3.5 flex flex-col gap-2 border-t border-white/10 pt-3.5 sm:flex-row sm:items-center">
                <input
                  type="text"
                  value={revisionNote}
                  onChange={(e) => setRevisionNote(e.target.value)}
                  placeholder="Catatan revisi animasi (opsional), mis. tambah kilau emas..."
                  className="flex-1 rounded-xl border border-white/15 bg-[#070912] px-3 py-2 text-xs text-[#f1f5f9] placeholder:text-[#64748b] focus:border-[#00f0ff] focus:outline-none"
                />
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    disabled={isRevisingScene || isGeneratingAllBatches}
                    onClick={handleReviseCurrentSceneAi}
                    className="galore-btn inline-flex items-center gap-1.5 rounded-xl border-[#ff6a13]/60 bg-[#ff6a13] px-3.5 py-2 text-xs font-extrabold text-white disabled:opacity-50 whitespace-nowrap"
                  >
                    {isRevisingScene ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Wand2 className="h-3.5 w-3.5" />}
                    {isRevisingScene ? "Merevisi..." : "Revisi Animasi"}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleCopyText(
                        `single-scene-${safeSceneIdx}`,
                        buildBatchScenePrompt({
                          project,
                          activeStyle,
                          sceneStartIndex: safeSceneIdx,
                          batchSize: 1,
                          revisionInstruction: revisionNote,
                        })
                      )
                    }
                    className="rounded-xl border border-white/15 bg-[#141c31] px-2.5 py-2 text-xs font-bold text-[#cbd5e1] hover:border-[#00f0ff] hover:text-[#00f0ff]"
                    title="Salin prompt revisi scene ini"
                  >
                    {copiedField === `single-scene-${safeSceneIdx}` ? <Check className="h-3.5 w-3.5 text-[#22ff88]" /> : <ClipboardCopy className="h-3.5 w-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadPromptTxt(
                        buildBatchScenePrompt({
                          project,
                          activeStyle,
                          sceneStartIndex: safeSceneIdx,
                          batchSize: 1,
                          revisionInstruction: revisionNote,
                        }),
                        `prompt-revisi-scene-${safeSceneIdx + 1}`
                      )
                    }
                    className="rounded-xl border border-[#facc15]/35 bg-[#141c31] px-2.5 py-2 text-xs font-bold text-[#fde047] hover:border-[#facc15]"
                    title="Unduh prompt revisi scene ini sebagai file .txt untuk Claude"
                  >
                    <Download className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPasteError(null);
                      setPasteText("");
                      setPasteModal({
                        startIdx: safeSceneIdx,
                        count: 1,
                        title: `Tempel Kode JS — Scene ${safeSceneIdx + 1}`,
                      });
                    }}
                    className="rounded-xl border border-white/15 bg-[#141c31] px-2.5 py-2 text-xs font-bold text-[#facc15] hover:border-[#facc15]"
                    title="Tempel kode JS untuk scene ini"
                  >
                    <ClipboardPaste className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Scene Navigation Pills Strip */}
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            {project.scenes.map((sc, idx) => {
              const isActive = idx === safeSceneIdx;
              const isAdv = isAdvancedSceneCode(sc.customCode);
              return (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => jumpToScene(idx)}
                  className={`rounded-2xl border p-3 text-left transition ${
                    isActive
                      ? "border-[#00f0ff] bg-[#00f0ff]/10 shadow-[0_0_16px_rgba(0,240,255,0.18)]"
                      : "border-white/10 bg-[#0a0f1e] hover:border-white/25"
                  }`}
                >
                  <div className="flex items-center justify-between text-xs font-extrabold text-[#f1f5f9]">
                    <span className={isActive ? "text-[#00f0ff]" : "text-[#cbd5e1]"}>
                      Scene {idx + 1}{" "}
                      {sc.customVideoDataUrl ? (
                        <span className="ml-1 text-[10px] text-[#d8b4fe]">● Video Flow</span>
                      ) : sc.customImageDataUrl ? (
                        <span className="ml-1 text-[10px] text-[#22ff88]">● Gambar AI</span>
                      ) : isAdv ? (
                        <span className="ml-1 text-[10px] text-[#22ff88]">● @adv</span>
                      ) : null}
                    </span>
                    <span className="font-mono text-[#94a3b8] tabular-nums">{sc.durationSec}s</span>
                  </div>
                  <p className="mt-1 truncate text-xs font-bold text-[#f1f5f9]">{sc.headline}</p>
                  <p className="mt-0.5 line-clamp-1 font-[var(--font-hand)] text-sm text-[#94a3b8]">{sc.narasi}</p>
                </button>
              );
            })}
          </div>

          {/* Viral Thumbnail Studio (auto-generated ready-to-upload cover) */}
          {project.scenes.length > 0 && (
            <ViralThumbnailCard
              project={project}
              options={thumbOptions}
              onChangeOptions={(patch) => setThumbOptions((prev) => ({ ...prev, ...patch }))}
              onResetDefaults={() => setThumbOptions(deriveDefaultThumbnailOptions(project))}
              onDownload={handleDownloadThumbnail}
              thumbnailResult={thumbResult}
              isRendering={isRenderingThumb}
              isPostExport={Boolean(exportedUrl && !isExporting)}
            />
          )}

          {/* Ready-to-Upload SEO & Caption Pack */}
          {effectiveSeo && (
            <div className="mt-6 rounded-2xl border border-white/15 bg-[#0a0f1e] p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                <div>
                  <h3 className="font-[var(--font-display)] text-base font-extrabold text-[#f1f5f9]">
                    Caption & SEO Upload
                  </h3>
                  <p className="text-xs text-[#94a3b8]">
                    Siap tempel untuk YouTube Shorts, TikTok, dan Reels.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    handleCopyText(
                      "all-seo",
                      [
                        effectiveSeo.short || effectiveSeo.title || "",
                        "",
                        effectiveSeo.description || "",
                        "",
                        (effectiveSeo.hashtags || []).join(" "),
                      ]
                        .filter((v, i, arr) => v !== "" || (i > 0 && arr[i - 1] !== ""))
                        .join("\n")
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#00f0ff]/45 bg-[#00f0ff]/12 px-3 py-1.5 text-xs font-extrabold text-[#00f0ff] transition hover:bg-[#00f0ff] hover:text-[#060913] whitespace-nowrap shrink-0"
                >
                  {copiedField === "all-seo" ? <Check className="h-3.5 w-3.5" /> : <ClipboardCopy className="h-3.5 w-3.5" />}
                  {copiedField === "all-seo" ? "Tersalin!" : "Salin Semua"}
                </button>
              </div>

              <div className="mt-4 space-y-3 text-xs">
                {effectiveSeo.title && (
                  <div className="rounded-xl border border-white/10 bg-[#070912] p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-extrabold text-[#cbd5e1]">Judul YouTube</span>
                      <button
                        type="button"
                        onClick={() => handleCopyText("title", effectiveSeo.title || "")}
                        className="font-bold text-[#00f0ff] hover:underline"
                      >
                        {copiedField === "title" ? "Tersalin" : "Salin"}
                      </button>
                    </div>
                    <p className="mt-1 font-semibold text-[#f1f5f9]">{effectiveSeo.title}</p>
                  </div>
                )}

                {effectiveSeo.short && (
                  <div className="rounded-xl border border-white/10 bg-[#070912] p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-extrabold text-[#cbd5e1]">Caption TikTok / Reels</span>
                      <button
                        type="button"
                        onClick={() => handleCopyText("short", effectiveSeo.short || "")}
                        className="font-bold text-[#00f0ff] hover:underline"
                      >
                        {copiedField === "short" ? "Tersalin" : "Salin"}
                      </button>
                    </div>
                    <p className="mt-1 leading-relaxed text-[#f1f5f9]">{effectiveSeo.short}</p>
                  </div>
                )}

                {effectiveSeo.description && (
                  <div className="rounded-xl border border-white/10 bg-[#070912] p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-extrabold text-[#cbd5e1]">Deskripsi YouTube</span>
                      <button
                        type="button"
                        onClick={() => handleCopyText("desc", effectiveSeo.description || "")}
                        className="font-bold text-[#00f0ff] hover:underline"
                      >
                        {copiedField === "desc" ? "Tersalin" : "Salin"}
                      </button>
                    </div>
                    <p className="mt-1 whitespace-pre-line leading-relaxed text-[#cbd5e1]">
                      {effectiveSeo.description}
                    </p>
                  </div>
                )}

                {(effectiveSeo.hashtags.length > 0 || effectiveSeo.tags.length > 0) && (
                  <div className="rounded-xl border border-white/10 bg-[#070912] p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-extrabold text-[#cbd5e1]">Hashtag & Kata Kunci</span>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopyText(
                            "tags",
                            effectiveSeo.hashtags.length
                              ? effectiveSeo.hashtags.join(" ")
                              : effectiveSeo.tags.join(", ") || ""
                          )
                        }
                        className="font-bold text-[#00f0ff] hover:underline"
                      >
                        {copiedField === "tags" ? "Tersalin" : "Salin"}
                      </button>
                    </div>
                    {effectiveSeo.hashtags.length > 0 && (
                      <p className="mt-1 font-semibold text-[#22ff88]">{effectiveSeo.hashtags.join(" ")}</p>
                    )}
                    {effectiveSeo.tags.length > 0 && (
                      <p className="mt-1 text-[11px] text-[#94a3b8]">
                        Tags: {effectiveSeo.tags.join(" · ")}
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </section>

        {/* RIGHT COLUMN: Export Video Panel */}
        <aside className="min-w-0 space-y-4">
          <div className="galore-card p-5 sm:p-6">
            <h3 className="font-[var(--font-display)] text-lg font-extrabold text-[#f1f5f9]">
              Export Video Siap Upload
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-[#94a3b8]">
              Video dirender langsung di browser beserta animasi tiap scene, efek suara, subtitle, watermark, dan narator.
            </p>

            {/* Quick SFX & Music & 2D Bars */}
            <div className="mt-4 space-y-2.5">
              <div className="rounded-2xl border border-white/12 bg-[#070912] p-3.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => onUpdateProject({ sfxEnabled: !sfxEnabled })}
                    className="inline-flex items-center gap-1.5 font-extrabold text-[#f1f5f9]"
                  >
                    <Volume2 className={`h-4 w-4 ${sfxEnabled ? "text-[#ff6a13]" : "text-[#64748b]"}`} />
                    Efek suara {sfxEnabled ? "ON" : "OFF"}
                  </button>
                  <span className="font-mono font-bold text-[#00f0ff] tabular-nums">{sfxVolPct}</span>
                </div>
                {sfxEnabled && (
                  <input
                    type="range"
                    min={10}
                    max={100}
                    value={sfxVolPct}
                    onChange={(e) => onUpdateProject({ sfxVolume: Number(e.target.value) / 100 })}
                    className="mt-2 w-full accent-[#ff6a13]"
                  />
                )}
              </div>

              <div className="rounded-2xl border border-white/12 bg-[#070912] p-3.5">
                <label htmlFor="export-music-mood" className="mb-1.5 block text-xs font-extrabold text-[#cbd5e1]">
                  Musik Latar (opsional, di bawah suara)
                </label>
                <select
                  id="export-music-mood"
                  value={project.musicMood}
                  onChange={(e) => onUpdateProject({ musicMood: e.target.value as MusicMood })}
                  className="w-full rounded-xl border border-white/15 bg-[#0a0f1e] px-3 py-2 text-xs font-semibold text-[#f1f5f9] focus:border-[#00f0ff] focus:outline-none"
                >
                  {MUSIC_OPTIONS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label} — {m.desc}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Render Quality Selector: 720p vs 1080p */}
            <div className="mt-4">
              <span className="mb-2 block text-xs font-extrabold text-[#cbd5e1]">Kualitas Render</span>
              <div className="grid grid-cols-2 gap-2 rounded-2xl border border-white/15 bg-[#070912] p-1">
                {(["720p", "1080p"] as ExportResolution[]).map((resOpt) => {
                  const active = resolution === resOpt;
                  const locked = isTrial && resOpt === "1080p";
                  return (
                    <button
                      key={resOpt}
                      type="button"
                      disabled={isExporting}
                      onClick={() => {
                        if (locked) {
                          setShowMemberHint(true);
                          return;
                        }
                        setShowMemberHint(false);
                        setResolution(resOpt);
                      }}
                      className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-extrabold transition ${
                        active
                          ? "bg-[#00f0ff] text-[#060913] shadow-[0_0_16px_rgba(0,240,255,0.4)]"
                          : locked
                            ? "text-[#94a3b8]/70 hover:text-[#facc15]"
                            : "text-[#94a3b8] hover:text-[#f1f5f9]"
                      }`}
                    >
                      {locked && <Lock className="h-3 w-3 text-[#facc15]" />}
                      {resOpt === "1080p" ? "1080p Full HD" : "720p HD"}
                    </button>
                  );
                })}
              </div>
            </div>

            {(showMemberHint || trialLimitReached) && isTrial && (
              <div className="mt-4 rounded-xl border border-[#facc15]/45 bg-[#1b1608] p-3.5 text-xs text-[#fef08a]">
                <p className="font-extrabold">
                  {trialLimitReached
                    ? "Jatah 1 ekspor gratis di Mode Trial sudah terpakai."
                    : "Render 1080p Full HD dan ekspor tanpa batas tersedia untuk Paid Member."}
                </p>
                {onUpgradeToMember && (
                  <button
                    type="button"
                    onClick={onUpgradeToMember}
                    className="galore-btn mt-2.5 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border-[#facc15]/60 bg-[#facc15] px-3 py-2 text-xs font-extrabold text-[#060913]"
                  >
                    <Crown className="h-3.5 w-3.5" />
                    Daftar / Aktivasi Member
                  </button>
                )}
              </div>
            )}

            <div className="mt-4 space-y-2 border-y border-white/10 py-4 text-xs">
              <div className="flex justify-between">
                <span className="font-semibold text-[#94a3b8]">Resolusi Output</span>
                <span className="font-mono font-bold text-[#00f0ff] tabular-nums">
                  {exportDims.width} × {exportDims.height} ({exportDims.badge})
                </span>
              </div>
              <div className="flex justify-between">
                <span className="font-semibold text-[#94a3b8]">Total Durasi</span>
                <span className="font-mono font-bold text-[#f1f5f9] tabular-nums">{totalSec.toFixed(1)} detik</span>
              </div>
              <div className="flex justify-between">
                <span className="font-semibold text-[#94a3b8]">Animasi Scene 2D</span>
                <span className="font-bold text-[#00f0ff]">
                  {animatedCount}/{project.scenes.length} kustom
                </span>
              </div>
              <div className="flex justify-between">
                <span className="font-semibold text-[#94a3b8]">Suara Narator</span>
                <span className="font-bold text-[#22ff88]">
                  {project.scenes.filter((s) => s.audioDataUrl).length}/{project.scenes.length} scene siap
                </span>
              </div>
              {isTrial && (
                <div className="flex justify-between">
                  <span className="font-semibold text-[#94a3b8]">Jatah Ekspor Trial</span>
                  <span className="font-mono font-bold text-[#facc15] tabular-nums">
                    {Math.max(0, 1 - trialExportsUsed)}/1 tersisa
                  </span>
                </div>
              )}
            </div>

            {isExporting && (
              <div className="mt-4 space-y-2">
                <div className="flex items-center justify-between text-xs font-extrabold text-[#f1f5f9]">
                  <span>{exportStatus}</span>
                  <span className="font-mono text-[#00f0ff] tabular-nums">{exportProgress}%</span>
                </div>
                <div className="h-3 overflow-hidden rounded-full border border-[#00f0ff]/40 bg-[#070912]">
                  <div
                    className="h-full bg-gradient-to-r from-[#00f0ff] to-[#22ff88] transition-all"
                    style={{ width: `${exportProgress}%` }}
                  />
                </div>
              </div>
            )}

            {exportError && (
              <div
                role="alert"
                className="mt-4 rounded-xl border border-[#ff2e93]/60 bg-[#2a0c1d] p-3 text-xs font-bold text-[#ff8ac2]"
              >
                {exportError}
              </div>
            )}

            {exportedUrl && !isExporting && (
              <div className="mt-4 space-y-3 rounded-xl border border-[#22ff88]/50 bg-[#0b1f1a] p-3.5 text-xs text-[#d1fae5]">
                <div className="flex items-center gap-2 font-extrabold text-[#22ff88]">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  Video {exportedUrl.badge} selesai ({exportedUrl.sizeMb} MB)
                </div>

                {thumbResult && (
                  <div className="flex items-center gap-3 rounded-lg border border-white/15 bg-[#071112] p-2">
                    <img
                      src={thumbResult.dataUrl}
                      alt="Thumbnail Siap Upload"
                      className="h-14 w-auto max-w-[84px] shrink-0 rounded border border-white/15 object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-extrabold text-[#f1f5f9]">Thumbnail Viral Siap</p>
                      <p className="text-[10px] text-[#94a3b8]">
                        {thumbResult.width} × {thumbResult.height} px · PNG
                      </p>
                      <button
                        type="button"
                        onClick={handleDownloadThumbnail}
                        className="mt-1 inline-flex items-center gap-1 font-extrabold text-[#22ff88] underline hover:text-[#00f0ff]"
                      >
                        <Download className="h-3 w-3" />
                        Unduh Thumbnail (.png)
                      </button>
                    </div>
                  </div>
                )}

                <a
                  href={exportedUrl.url}
                  download={`${(project.title || "galore-motion").toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${resolution}.${exportedUrl.ext}`}
                  className="inline-flex items-center gap-1.5 font-extrabold text-[#00f0ff] underline"
                >
                  <Download className="h-3.5 w-3.5" />
                  Unduh ulang file .{exportedUrl.ext}
                </a>
              </div>
            )}

            <div className="mt-5 space-y-3">
              <button
                type="button"
                onClick={handleExportVideo}
                disabled={isExporting || project.scenes.length === 0 || trialLimitReached}
                className="galore-btn flex w-full items-center justify-center gap-2 rounded-xl border-[#00f0ff]/70 bg-[#00f0ff] px-5 py-3 text-sm font-extrabold text-[#060913] shadow-[0_0_22px_rgba(0,240,255,0.45)] disabled:opacity-50"
              >
                {isExporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Film className="h-4 w-4" />}
                {isExporting ? `Merender ${resolution}...` : `Export Video ${resolution.toUpperCase()}`}
              </button>

              <button
                type="button"
                onClick={handleDownloadScript}
                className="galore-btn flex w-full items-center justify-center gap-2 rounded-xl border-white/20 bg-[#141c31] px-4 py-2.5 text-xs font-extrabold text-[#f1f5f9] hover:border-[#00f0ff]"
              >
                <FileText className="h-4 w-4 text-[#00f0ff]" />
                Unduh Naskah (.txt)
              </button>

              <button
                type="button"
                onClick={onDuplicateProject}
                className="galore-btn flex w-full items-center justify-center gap-2 rounded-xl border-[#ff2e93]/50 bg-[#ff2e93]/15 px-4 py-2.5 text-xs font-extrabold text-[#ff8ac2] hover:bg-[#ff2e93] hover:text-white"
              >
                <Copy className="h-4 w-4" />
                Duplikat Proyek Ini
              </button>

              {onCreateNextEpisode && isShortMovie && (
                <button
                  type="button"
                  onClick={onCreateNextEpisode}
                  className="galore-btn flex w-full items-center justify-center gap-2 rounded-xl border-[#22ff88]/50 bg-[#22ff88]/15 px-4 py-2.5 text-xs font-extrabold text-[#22ff88] hover:bg-[#22ff88] hover:text-[#060913] shadow-[0_0_14px_rgba(34,255,136,0.2)] transition"
                  title="Buat episode baru yang melanjutkan seri ini dengan karakter, gaya visual, & watermark yang sama"
                >
                  <Sparkles className="h-4 w-4" />
                  ➕ Buat Episode Berikutnya
                </button>
              )}
            </div>
          </div>
        </aside>
      </div>

      {/* Paste Batch / Single JS Modal */}
      {pasteModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={pasteModal.title}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => setPasteModal(null)}
        >
          <div
            className="w-full max-w-2xl rounded-3xl border border-[#00f0ff]/45 bg-[#0c1120] p-5 shadow-2xl sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-3">
              <div>
                <h3 className="font-[var(--font-display)] text-base font-extrabold text-[#f1f5f9]">
                  {pasteModal.title}
                </h3>
                <p className="text-xs text-[#94a3b8]">
                  Tempel blok kode ```js berisi <code className="text-[#00f0ff]">// ===== SCENE N =====</code> dan <code className="text-[#22ff88]">// @advanced</code> dari Gemini, ChatGPT, atau Claude.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPasteModal(null)}
                aria-label="Tutup modal tempel kode"
                className="rounded-xl border border-white/15 bg-[#141c31] p-1.5 text-[#cbd5e1]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <textarea
              rows={10}
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              placeholder={`\`\`\`js\n// ===== SCENE ${pasteModal.startIdx + 1} =====\n// @advanced\n// kode Canvas 2D...\n\`\`\``}
              className="mt-4 w-full rounded-2xl border border-white/15 bg-[#070912] p-3.5 font-mono text-xs text-[#f1f5f9] placeholder:text-[#475569] focus:border-[#00f0ff] focus:outline-none"
            />

            {pasteError && (() => {
              const fixPastePrompt = buildBatchSceneFixPrompt({
                errorMessage: pasteError,
                pastedText: pasteText,
                project,
                activeStyle,
                sceneStartIndex: pasteModal.startIdx,
                batchSize: pasteModal.count,
              });
              const fixPasteParts = splitPromptIntoTwoParts(fixPastePrompt);
              return (
                <div
                  role="alert"
                  className="mt-3 space-y-2.5 rounded-xl border border-[#ff2e93]/55 bg-[#2a0c1d] p-3 text-xs text-[#ff8ac2]"
                >
                  <p className="font-extrabold">{pasteError}</p>
                  <div className="space-y-2 rounded-lg border border-[#facc15]/40 bg-[#140d09] p-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-[#fef08a]">
                        Salin prompt revisi otomatis, kirim kembali ke AI agentmu, lalu tempel hasilnya di sini sampai valid.
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopyText("fix-paste", fixPastePrompt)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#facc15]/70 bg-[#facc15] px-3 py-1.5 text-[11px] font-extrabold text-[#060913] transition hover:brightness-110 whitespace-nowrap shrink-0"
                      >
                        {copiedField === "fix-paste" ? (
                          <Check className="h-3.5 w-3.5" />
                        ) : (
                          <ClipboardCopy className="h-3.5 w-3.5" />
                        )}
                        {copiedField === "fix-paste" ? "Prompt Revisi Tersalin!" : "Salin Prompt Perbaikan (AI)"}
                      </button>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 border-t border-white/10 pt-2">
                      <button
                        type="button"
                        onClick={() =>
                          downloadPromptTxt(
                            fixPastePrompt,
                            `perbaikan-scene-${pasteModal.startIdx + 1}`
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-md border border-[#facc15]/40 bg-[#1c130d] px-2.5 py-1 text-[11px] font-bold text-[#fde047] hover:border-[#facc15]"
                      >
                        <Download className="h-3 w-3" />
                        Unduh .txt (Claude)
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCopyText("fix-paste-p1", fixPasteParts.part1)}
                        className="inline-flex items-center gap-1 rounded-md border border-white/15 bg-[#141c31] px-2.5 py-1 text-[11px] font-bold text-[#cbd5e1] hover:border-[#00f0ff] hover:text-[#00f0ff]"
                      >
                        {copiedField === "fix-paste-p1" ? <Check className="h-3 w-3 text-[#22ff88]" /> : null}
                        {copiedField === "fix-paste-p1" ? "Bagian 1 Tersalin!" : "Salin Bagian 1"}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCopyText("fix-paste-p2", fixPasteParts.part2)}
                        className="inline-flex items-center gap-1 rounded-md border border-white/15 bg-[#141c31] px-2.5 py-1 text-[11px] font-bold text-[#cbd5e1] hover:border-[#00f0ff] hover:text-[#00f0ff]"
                      >
                        {copiedField === "fix-paste-p2" ? <Check className="h-3 w-3 text-[#22ff88]" /> : null}
                        {copiedField === "fix-paste-p2" ? "Bagian 2 Tersalin!" : "Salin Bagian 2"}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })()}

            <div className="mt-4 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setPasteModal(null)}
                className="rounded-xl border border-white/15 bg-[#141c31] px-4 py-2 text-xs font-extrabold text-[#cbd5e1]"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleApplyPastedJs}
                className="galore-btn rounded-xl border-[#00f0ff]/70 bg-[#00f0ff] px-5 py-2 text-xs font-extrabold text-[#060913]"
              >
                Terapkan Kode Animasi
              </button>
            </div>
          </div>
        </div>
      )}

      <StylePickerModal
        open={stylePickerOpen}
        selectedStyleId={project.styleId}
        customStyles={project.customStyles}
        artDirectorStyle={project.artDirectorStyle}
        onSelectStyle={(styleId) => onUpdateProject({ styleId })}
        onSaveArtDirectorToCustom={() => {
          const ad = project.artDirectorStyle;
          if (!ad) return;
          const pal = ad.palette || [];
          const saved: VisualStyle = {
            id: `custom-ad-${Date.now()}`,
            name: ad.name,
            tagline: ad.description.slice(0, 90) || "Gaya rancangan Art Director",
            bgColor: pal[0] || (ad.isDark ? "#0f172a" : "#FAF8F4"),
            surfaceColor: ad.isDark ? "#18233c" : "#FFFFFF",
            inkColor: ad.isDark ? "#F8FAFC" : "#0F172A",
            mutedColor: ad.isDark ? "#94A3B8" : "#64748B",
            accentColor: pal[1] || "#38BDF8",
            secondaryColor: pal[2] || "#10B981",
            pattern: ad.isDark ? "glass_aurora" : "modern_3d_soft",
            strokeStyle: "cutout_shadow",
            isDark: Boolean(ad.isDark),
            isCustom: true,
          };
          onUpdateProject({
            customStyles: [saved, ...project.customStyles],
            styleId: saved.id,
          });
        }}
        onCreatedCustomStyle={(style) => {
          onUpdateProject({
            customStyles: [style, ...project.customStyles],
            styleId: style.id,
            brandAccentOverride: "",
          });
        }}
        onImportJsonResult={({ styles, importedProject }) => {
          const mergedCustom = [
            ...styles.filter((st) => !(st.pattern === "washi_sobekan" && importedProject && st.name === "Sobekan Kertas")),
            ...project.customStyles,
          ];
          const targetStyleId =
            importedProject && styles[0]?.name === "Sobekan Kertas"
              ? "sobekan"
              : styles[0]?.id || project.styleId;

          if (importedProject && onImportProject && !trialProjectLimitReached) {
            onImportProject(importedProject);
            setStylePickerOpen(false);
            return;
          }
          onUpdateProject({
            customStyles: mergedCustom,
            styleId: targetStyleId,
            brandAccentOverride: "",
            ...(targetStyleId === "sobekan" ? { subtitleStyle: "stiker_kertas" } : {}),
          });
        }}
        onClose={() => setStylePickerOpen(false)}
      />
    </div>
  );
}

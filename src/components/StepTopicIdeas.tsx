import { ChangeEvent, useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  AudioLines,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  ClipboardCopy,
  ClipboardPaste,
  Clock,
  Film,
  ImagePlus,
  Loader2,
  Palette,
  Play,
  Sparkles,
  Trash2,
  User,
} from "lucide-react";
import {
  ASPECT_RATIO_DIMENSIONS,
  DEFAULT_SEC_PER_SCENE,
  DURATION_PRESETS,
  estimateSceneCount,
  formatDurationLabel,
  loadSavedCustomCharacters,
  MAX_SCENES,
  resolveCharacterSpec,
  SAMPLE_LIBRARY_PHOTOS,
  saveCustomCharacters,
} from "../data/presets";
import { AspectRatio, CharacterPreset, MotionProject, VideoIdea, VisualStyle } from "../types/motion";
import { buildIdeasPrompt, parseIdeasResponse } from "../utils/aiRelay";
import { GALORE_GOALS } from "../utils/ideaPromptRules";
import { postJson } from "../utils/apiClient";
import { loadStep1SubTab, saveStep1SubTab, Step1SubTab } from "../utils/audioDraftStore";
import { AiRelayPanel } from "./AiRelayPanel";
import { AudioToScenesPanel } from "./AudioToScenesPanel";
import { CharacterPickerModal, CharacterThumbCanvas } from "./CharacterPickerModal";
import { MotionPreviewPlayer } from "./MotionPreviewPlayer";
import { StylePickerModal } from "./StylePickerModal";

interface StepTopicIdeasProps {
  project: MotionProject;
  activeStyle: VisualStyle;
  onUpdateProject: (patch: Partial<MotionProject>) => void;
  onImportProject?: (proj: MotionProject) => void;
  trialProjectLimitReached?: boolean;
  onGoNext: () => void;
  onJumpPreview: () => void;
  onGenerateScriptFromIdea: (idea: VideoIdea | null) => Promise<void>;
  isGeneratingScript: boolean;
}

const MOTION_QUICK_TOPICS = [
  {
    label: "Promo kue pukis hangat",
    topic: "Promosi kue pukis cokelat keju hangat untuk sarapan dan cemilan sore",
    goal: "Promosi UMKM & Produk",
  },
  {
    label: "Fakta aturan 5 menit",
    topic: "Kenapa otak sering menunda kerja dan trik aturan 5 menit agar langsung jalan",
    goal: "Edukasi & Konten Harian",
  },
  {
    label: "Tips meja kerja biar fokus",
    topic: "Cara merapikan meja kerja dan tab browser dalam 3 menit biar kerjaan cepat beres",
    goal: "Tips & Tutorial Cepat",
  },
  {
    label: "Kebiasaan pagi biar tenang",
    topic: "Kebiasaan pagi 10 menit sebelum buka HP agar pikiran lebih jernih seharian",
    goal: "Motivasi & Refleksi",
  },
];

const SHORT_MOVIE_QUICK_TOPICS = [
  {
    label: "Paket COD nyasar ke Bapak",
    topic: "Drama rumah tangga lucu saat paket COD belanjaan online Raka dibuka duluan sama Ibu dan Bapak di ruang tamu",
    goal: "Short Movie Komedi Harian (Multi-Tokoh)",
  },
  {
    label: "Salah kirim chat grup keluarga",
    topic: "Anak kos panik karena salah kirim curhatan tanggal tua ke grup keluarga, langsung ditodong Ibu, Bapak, dan Kakak",
    goal: "Short Movie Komedi Harian (Multi-Tokoh)",
  },
  {
    label: "Misteri kamar kos lantai 3",
    topic: "Pengalaman anak rantau yang baru pindah ke kosan murah dan menemukan catatan misterius di balik lemari",
    goal: "Short Movie 2D Clay (Faceless)",
  },
  {
    label: "Kisah catatan kotak makan",
    topic: "Kisah seorang ayah yang selalu menaruh catatan kecil di kotak bekal anaknya sampai ada kejutan tak terduga",
    goal: "Storytelling & Cerita Pendek",
  },
];

const MOTION_GOALS = [
  "Motivasi & Refleksi",
  "Edukasi & Konten Harian",
  "Tips & Tutorial Cepat",
  "Promosi UMKM & Produk",
];

const SHORT_MOVIE_GOALS = [
  "Short Movie Komedi Harian (Multi-Tokoh)",
  "Short Movie 2D Clay (Faceless)",
  "Storytelling & Cerita Pendek",
];

const IDEA_ACCENTS = ["#00f0ff", "#22ff88", "#ff2e93", "#facc15", "#a855f7"];

export function StepTopicIdeas({
  project,
  activeStyle,
  onUpdateProject,
  onImportProject,
  trialProjectLimitReached = false,
  onGoNext,
  onJumpPreview,
  onGenerateScriptFromIdea,
  isGeneratingScript,
}: StepTopicIdeasProps) {
  const [subTab, setSubTabState] = useState<Step1SubTab>(() => {
    const saved = loadStep1SubTab(project.id);
    if (saved) return saved;
    return project.ideas.length > 0 ? "pilih" : "atur";
  });
  const setSubTab = (tab: Step1SubTab) => {
    setSubTabState(tab);
    saveStep1SubTab(project.id, tab);
  };
  useEffect(() => {
    const saved = loadStep1SubTab(project.id);
    if (saved) {
      setSubTabState(saved);
    } else {
      setSubTabState(project.ideas.length > 0 ? "pilih" : "atur");
    }
    // Only sync when switching project IDs
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project.id]);
  const [showRelay, setShowRelay] = useState(false);
  const [stylePickerOpen, setStylePickerOpen] = useState(false);
  const [characterPickerOpen, setCharacterPickerOpen] = useState(false);
  const [copiedQuick, setCopiedQuick] = useState(false);

  const mergedCustomCharacters = useMemo<CharacterPreset[]>(() => {
    const map = new Map<string, CharacterPreset>();
    loadSavedCustomCharacters().forEach((c) => map.set(c.id, c));
    (project.customCharacters || []).forEach((c) => map.set(c.id, c));
    return Array.from(map.values());
  }, [project.customCharacters]);

  const resolvedCharacter = useMemo(
    () =>
      resolveCharacterSpec({
        characterId: project.characterId,
        customCharacters: mergedCustomCharacters,
        characterProfile: project.characterProfile,
      }),
    [project.characterId, mergedCustomCharacters, project.characterProfile]
  );

  const isShortMovie =
    project.contentType === "short_movie" ||
    project.goal === "Short Movie 2D Clay (Faceless)" ||
    project.goal === "Storytelling & Cerita Pendek";

  const [customDurationMode, setCustomDurationMode] = useState(
    !DURATION_PRESETS.some((d) => d.label === project.durationPreset)
  );
  const [durationExpanded, setDurationExpanded] = useState(true);
  const [seriesExpanded, setSeriesExpanded] = useState(Boolean(project.seriesTitle));
  const [customSceneMode, setCustomSceneMode] = useState(false);
  const [customSecondsInput, setCustomSecondsInput] = useState(() => {
    const matched = DURATION_PRESETS.find((d) => d.label === project.durationPreset);
    return matched ? matched.seconds : Math.max(15, Math.round(project.sceneCount * DEFAULT_SEC_PER_SCENE));
  });
  const [isLoadingIdeas, setIsLoadingIdeas] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const ideasPrompt = useMemo(() => buildIdeasPrompt(project, activeStyle), [project, activeStyle]);

  const handleGenerateIdeas = async () => {
    setError(null);
    setIsLoadingIdeas(true);
    try {
      const topicToSend = project.seriesTitle
        ? `${project.topic || "Ide episode baru"} [Mode Seri: "${project.seriesTitle}" - Episode ${project.episodeNumber || 1}. Karakter/Latar: "${project.characterProfile || "-"}"]`
        : project.topic;

      const data = await postJson<{ ideas?: VideoIdea[] }>("/api/gemini/ideas", {
        topic: topicToSend,
        goal: project.goal,
        durationPreset: project.durationPreset,
        closingNote: project.closingNote,
        sceneCount: project.sceneCount,
        photoCount: project.photos.length,
        aspectRatio: project.aspectRatio,
        styleName: activeStyle.name,
        styleTagline: activeStyle.tagline,
        characterMode: resolvedCharacter.mode,
        characterName: resolvedCharacter.name,
        characterDescription: resolvedCharacter.description,
      });
      const ideas: VideoIdea[] = data.ideas || [];
      const defaultTitle = project.seriesTitle
        ? `${project.seriesTitle} — Episode ${project.episodeNumber || 1}`
        : (project.topic.trim() || ideas[0]?.title || "Proyek Video Baru").slice(0, 48);

      onUpdateProject({
        ideas,
        selectedIdeaId: ideas[0]?.id ?? null,
        title: project.title === "Proyek Video Baru" ? defaultTitle : project.title,
      });
      setSubTab("pilih");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kendala jaringan.");
    } finally {
      setIsLoadingIdeas(false);
    }
  };

  const handleQuickCopyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(ideasPrompt);
      setCopiedQuick(true);
      setShowRelay(true);
      setTimeout(() => setCopiedQuick(false), 2500);
    } catch {
      setShowRelay(true);
    }
  };

  const handleApplyRelayIdeas = (rawText: string) => {
    const parsedIdeas = parseIdeasResponse(rawText);
    onUpdateProject({
      ideas: parsedIdeas,
      selectedIdeaId: parsedIdeas[0]?.id ?? null,
      title:
        project.title === "Proyek Video Baru"
          ? (project.topic.trim() || parsedIdeas[0]?.title || "Proyek Video Baru").slice(0, 48)
          : project.title,
    });
    setShowRelay(false);
    setSubTab("pilih");
  };

  const handlePhotoUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    Array.from(files)
      .slice(0, 4 - project.photos.length)
      .forEach((file) => {
        const reader = new FileReader();
        reader.onload = () => {
          if (typeof reader.result === "string") {
            onUpdateProject({
              photos: [
                ...project.photos,
                {
                  id: `photo-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                  name: file.name,
                  dataUrl: reader.result,
                },
              ],
            });
          }
        };
        reader.readAsDataURL(file);
      });
    e.target.value = "";
  };

  const addSamplePhoto = (sample: { id: string; name: string; dataUrl: string }) => {
    if (project.photos.some((p) => p.dataUrl === sample.dataUrl)) return;
    if (project.photos.length >= 4) return;
    onUpdateProject({
      photos: [...project.photos, { ...sample, id: `sample-${Date.now()}` }],
    });
  };

  const removePhoto = (id: string) => {
    onUpdateProject({
      photos: project.photos.filter((p) => p.id !== id),
    });
  };

  const selectedIdea = project.ideas.find((i) => i.id === project.selectedIdeaId) || null;

  const scrollToWorkspace = () => {
    document.getElementById("studio-topic-card")?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div className="min-w-0 space-y-6 sm:space-y-8">
      {/* Galore Hero Split */}
      <section className="grid min-w-0 items-center gap-6 py-1 sm:gap-8 sm:py-2 lg:grid-cols-[1.15fr_0.85fr]">
        <div className="min-w-0 space-y-4">
          <p className="text-xs font-extrabold tracking-wide text-[#00f0ff]">
            Tanpa skill edit video · 4 langkah cepat · Ekspor hingga 1080p
          </p>

          <h1 className="font-[var(--font-display)] text-2xl font-extrabold leading-[1.12] text-[#f1f5f9] sm:text-3xl lg:text-4xl [text-wrap:balance]">
            Video animasi pendek,{" "}
            <span className="galore-hl mt-1">langsung jadi.</span>
          </h1>

          <p className="max-w-xl text-[13px] leading-relaxed text-[#94a3b8] sm:text-sm">
            Tulis satu topik atau salin prompt ke AI favoritmu. Galore Motion bantu racik{" "}
            <strong className="text-[#f1f5f9]">ide</strong>, <strong className="text-[#f1f5f9]">naskah</strong>,{" "}
            <strong className="text-[#f1f5f9]">suara narator</strong>, <strong className="text-[#f1f5f9]">subtitle</strong>, sampai{" "}
            <strong className="text-[#f1f5f9]">animasi Full HD</strong> siap upload ke TikTok, Reels, dan Shorts.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1 sm:gap-3.5">
            <button
              type="button"
              onClick={scrollToWorkspace}
              className="galore-btn inline-flex items-center gap-2 rounded-2xl border-[#00f0ff]/70 bg-[#00f0ff] px-4 py-2.5 text-xs font-extrabold text-[#060913] shadow-[0_0_22px_rgba(0,240,255,0.4)] whitespace-nowrap shrink-0 sm:px-5 sm:py-3 sm:text-sm"
            >
              <Sparkles className="h-4 w-4" />
              Mulai Tulis Topik
            </button>

            <button
              type="button"
              onClick={() => {
                setSubTab("audio");
                scrollToWorkspace();
              }}
              className="galore-btn inline-flex items-center gap-2 rounded-2xl border-[#22ff88]/55 bg-[#0b231b] px-4 py-2.5 text-xs font-extrabold text-[#22ff88] hover:bg-[#22ff88] hover:text-[#060913] whitespace-nowrap shrink-0 sm:px-5 sm:py-3 sm:text-sm"
            >
              <AudioLines className="h-4 w-4" />
              Dari Audio Sendiri
            </button>

            {project.scenes.length > 0 && (
              <button
                type="button"
                onClick={onJumpPreview}
                className="galore-btn inline-flex items-center gap-2 rounded-2xl border-white/20 bg-[#141c31] px-4 py-2.5 text-xs font-extrabold text-[#f1f5f9] hover:border-[#00f0ff] whitespace-nowrap shrink-0 sm:px-5 sm:py-3 sm:text-sm"
              >
                <Play className="h-4 w-4 text-[#00f0ff]" />
                Buka Player Video
              </button>
            )}
          </div>
        </div>

        {/* Tilted Live Phone Preview */}
        <div className="flex w-full min-w-0 flex-col items-center justify-center">
          {project.scenes.length > 0 ? (
            <MotionPreviewPlayer project={project} style={activeStyle} compact tilted />
          ) : (
            <div className="galore-card flex aspect-[9/16] w-[220px] flex-col items-center justify-center bg-gradient-to-br from-[#0e172d] to-[#1a0f2e] p-5 text-center sm:w-[250px] sm:rotate-[1.5deg] sm:p-6">
              <span className="font-[var(--font-display)] text-lg font-extrabold text-[#00f0ff] sm:text-xl">
                Preview Animasi
              </span>
              <p className="mt-2 font-[var(--font-hand)] text-base leading-snug text-[#cbd5e1] sm:text-lg">
                Tulis topik di bawah, lalu lihat hasilnya langsung bergerak di sini.
              </p>
            </div>
          )}
        </div>
      </section>

      {/* Galore Neon Marquee Feature Strip */}
      <div
        aria-hidden="true"
        className="overflow-hidden border-y border-[#00f0ff]/35 bg-[#0a0f1e] py-2.5 text-[#00f0ff] shadow-[0_0_24px_rgba(0,240,255,0.12)] sm:-mx-2 sm:py-3 sm:-rotate-[0.6deg]"
      >
        <div className="galore-ticker-track items-center gap-7 font-[var(--font-display)] text-lg font-extrabold">
          <span>Ide otomatis</span>
          <span className="text-[#ff2e93]">✦</span>
          <span>Salin prompt ke AI</span>
          <span className="text-[#22ff88]">✦</span>
          <span>Naskah per scene</span>
          <span className="text-[#ff2e93]">✦</span>
          <span>Suara narator AI</span>
          <span className="text-[#22ff88]">✦</span>
          <span>Subtitle bergaya</span>
          <span className="text-[#ff2e93]">✦</span>
          <span>Render 1080p Full HD</span>
          <span className="text-[#22ff88]">✦</span>
          <span>Ide otomatis</span>
          <span className="text-[#ff2e93]">✦</span>
          <span>Salin prompt ke AI</span>
          <span className="text-[#22ff88]">✦</span>
          <span>Naskah per scene</span>
          <span className="text-[#ff2e93]">✦</span>
          <span>Suara narator AI</span>
          <span className="text-[#22ff88]">✦</span>
          <span>Subtitle bergaya</span>
          <span className="text-[#ff2e93]">✦</span>
          <span>Render 1080p Full HD</span>
          <span className="text-[#22ff88]">✦</span>
        </div>
      </div>

      {/* Main Step 1 Studio Card with Atur | Pilih Ide Tabs */}
      <section id="studio-topic-card" className="galore-card min-w-0 overflow-hidden p-4 sm:p-7">
        {/* Segmented Tab Switch: Atur | Pilih ide | Dari Audio */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4 sm:mb-6 sm:gap-4 sm:pb-5">
          <div className="grid w-full max-w-md grid-cols-3 rounded-2xl border border-white/15 bg-[#070912] p-1">
            <button
              type="button"
              onClick={() => setSubTab("atur")}
              className={`rounded-xl py-2 font-[var(--font-display)] text-xs font-extrabold transition sm:text-sm ${
                subTab === "atur"
                  ? "bg-[#00f0ff] text-[#060913] shadow-[0_0_16px_rgba(0,240,255,0.4)]"
                  : "text-[#94a3b8] hover:text-[#f1f5f9]"
              }`}
            >
              Atur
            </button>
            <button
              type="button"
              onClick={() => setSubTab("pilih")}
              className={`rounded-xl py-2 font-[var(--font-display)] text-xs font-extrabold transition sm:text-sm ${
                subTab === "pilih"
                  ? "bg-[#00f0ff] text-[#060913] shadow-[0_0_16px_rgba(0,240,255,0.4)]"
                  : "text-[#94a3b8] hover:text-[#f1f5f9]"
              }`}
            >
              Pilih ide ({project.ideas.length})
            </button>
            <button
              type="button"
              onClick={() => setSubTab("audio")}
              className={`rounded-xl py-2 font-[var(--font-display)] text-xs font-extrabold transition sm:text-sm ${
                subTab === "audio"
                  ? "bg-[#22ff88] text-[#060913] shadow-[0_0_16px_rgba(34,255,136,0.4)]"
                  : "text-[#94a3b8] hover:text-[#22ff88]"
              }`}
            >
              Dari Audio
            </button>
          </div>

          {subTab === "atur" && (
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              {(isShortMovie ? SHORT_MOVIE_QUICK_TOPICS : MOTION_QUICK_TOPICS).map((q) => (
                <button
                  key={q.label}
                  type="button"
                  onClick={() => onUpdateProject({ topic: q.topic, goal: q.goal })}
                  className="max-w-full rounded-xl border border-[#00f0ff]/35 bg-[#00f0ff]/10 px-2.5 py-1.5 text-left text-[11px] font-extrabold text-[#7cf6ff] transition hover:bg-[#00f0ff] hover:text-[#060913] sm:px-3 sm:text-xs"
                >
                  {q.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {subTab === "atur" && (
          <div className="min-w-0 space-y-5 sm:space-y-6">
            <div className="grid min-w-0 gap-5 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] lg:gap-6">
              <div className="min-w-0 space-y-4 sm:space-y-5">
                {/* Format Konten: Motion Grafis vs Short Movie */}
                <div className="rounded-2xl border border-white/15 bg-[#070912] p-1.5 sm:p-2">
                  <div className="grid grid-cols-2 gap-1.5 sm:gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateProject({
                          contentType: "motion",
                          goal: isShortMovie ? "Motivasi & Refleksi" : project.goal,
                        });
                      }}
                      className={`flex min-w-0 items-center justify-center gap-1.5 rounded-xl px-2 py-2 text-center text-[11px] font-extrabold leading-tight transition sm:gap-2 sm:px-3 sm:py-2.5 sm:text-xs ${
                        !isShortMovie
                          ? "border border-[#00f0ff]/50 bg-[#00f0ff] text-[#060913] shadow-[0_0_16px_rgba(0,240,255,0.35)]"
                          : "text-[#94a3b8] hover:text-[#f1f5f9] hover:bg-white/5"
                      }`}
                    >
                      <Sparkles className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
                      <span>Konten Motion Grafis</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        onUpdateProject({
                          contentType: "short_movie",
                          goal: "Short Movie Komedi Harian (Multi-Tokoh)",
                        });
                      }}
                      className={`flex min-w-0 items-center justify-center gap-1.5 rounded-xl px-2 py-2 text-center text-[11px] font-extrabold leading-tight transition sm:gap-2 sm:px-3 sm:py-2.5 sm:text-xs ${
                        isShortMovie
                          ? "border border-[#ff2e93]/50 bg-[#ff2e93] text-white shadow-[0_0_16px_rgba(255,46,147,0.35)]"
                          : "text-[#94a3b8] hover:text-[#f1f5f9] hover:bg-white/5"
                      }`}
                    >
                      <Film className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
                      <span>Konten Short Movie</span>
                    </button>
                  </div>
                </div>

                {/* Jenis konten + Rasio */}
                <div className="grid min-w-0 gap-4 sm:grid-cols-2">
                  <div className="min-w-0">
                    <label htmlFor="goal-select" className="mb-1.5 block text-xs font-extrabold text-[#cbd5e1]">
                      Jenis konten
                    </label>
                    <select
                      id="goal-select"
                      value={project.goal}
                      onChange={(e) => onUpdateProject({ goal: e.target.value })}
                      className="w-full min-w-0 rounded-xl border border-white/15 bg-[#070912] px-3 py-2.5 text-sm font-semibold text-[#f1f5f9] focus:border-[#00f0ff] focus:outline-none sm:px-3.5"
                    >
                      {(isShortMovie ? SHORT_MOVIE_GOALS : MOTION_GOALS).map((g) => (
                        <option key={g} value={g}>
                          {g}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="min-w-0">
                    <label htmlFor="ratio-select" className="mb-1.5 block text-xs font-extrabold text-[#cbd5e1]">
                      Ukuran video
                    </label>
                    <select
                      id="ratio-select"
                      value={project.aspectRatio}
                      onChange={(e) => onUpdateProject({ aspectRatio: e.target.value as AspectRatio })}
                      className="w-full min-w-0 rounded-xl border border-white/15 bg-[#070912] px-3 py-2.5 text-sm font-semibold text-[#f1f5f9] focus:border-[#00f0ff] focus:outline-none sm:px-3.5"
                    >
                      {(Object.keys(ASPECT_RATIO_DIMENSIONS) as AspectRatio[]).map((ratio) => (
                        <option key={ratio} value={ratio}>
                          {ASPECT_RATIO_DIMENSIONS[ratio].label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Topik video */}
                <div>
                  <label htmlFor="topic-input" className="mb-1.5 block text-xs font-extrabold text-[#cbd5e1]">
                    Topik video
                  </label>
                  <input
                    id="topic-input"
                    type="text"
                    value={project.topic}
                    onChange={(e) => onUpdateProject({ topic: e.target.value })}
                    placeholder={
                      isShortMovie
                        ? "contoh: misteri kamar kos, perjuangan anak rantau, reuni teman SMA"
                        : "contoh: disiplin, overthinking, mulai dari nol, promo produk"
                    }
                    className="w-full rounded-2xl border border-white/15 bg-[#070912] px-4 py-3 text-sm font-semibold text-[#f1f5f9] placeholder:text-[#64748b] transition focus:border-[#00f0ff] focus:outline-none"
                  />
                  <p className="mt-1.5 text-xs text-[#94a3b8]">
                    {isShortMovie
                      ? "Masukkan premis cerita singkat untuk episode ini."
                      : "Satu-dua kata cukup. Boleh dikosongkan kalau mau ide bebas."}
                  </p>
                </div>

                {/* Mode Video Berseri / Episode Card (HANYA MUNCUL DI SHORT MOVIE) */}
                {isShortMovie && (
                  <div className="min-w-0 rounded-2xl border border-white/15 bg-[#070912] p-3.5 transition hover:border-white/25 sm:p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex min-w-0 flex-1 items-center gap-2.5">
                        <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#ff2e93]/35 bg-[#ff2e93]/10 text-[#ff2e93]">
                          <Film className="h-4 w-4" />
                        </span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-xs font-extrabold text-[#f1f5f9]">
                              Mode Video Berseri / Episode
                            </p>
                            {project.seriesTitle && (
                              <span className="rounded-md border border-[#ff2e93]/40 bg-[#ff2e93]/15 px-1.5 py-0.5 text-[10px] font-bold text-[#ff2e93]">
                                Aktif · Ep.{project.episodeNumber || 1}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] font-semibold text-[#94a3b8]">
                            Simpan judul seri & profil tokoh konsisten di setiap episode
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setSeriesExpanded((v) => !v)}
                        className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-white/15 bg-[#141c31] px-3 py-1.5 text-xs font-extrabold text-[#ff2e93] transition hover:border-[#ff2e93]"
                      >
                        {seriesExpanded ? "Tutup" : project.seriesTitle ? "Edit Seri" : "Atur Seri"}
                        {seriesExpanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                      </button>
                    </div>

                    {seriesExpanded && (
                      <div className="mt-4 space-y-3.5 border-t border-white/10 pt-4">
                        <div className="grid gap-3 sm:grid-cols-3">
                          <div className="sm:col-span-2">
                            <label className="mb-1 block text-[11px] font-bold text-[#cbd5e1]">
                              Judul Seri Video
                            </label>
                            <input
                              type="text"
                              value={project.seriesTitle ?? ""}
                              onChange={(e) => onUpdateProject({ seriesTitle: e.target.value })}
                              placeholder="contoh: Kisah Horor Kosan Lantai 3, Tips Bisnis Pemula"
                              className="w-full rounded-xl border border-white/15 bg-[#0a0f1e] px-3 py-2 text-xs font-semibold text-[#f1f5f9] placeholder:text-[#64748b] focus:border-[#ff2e93] focus:outline-none"
                            />
                          </div>
                          <div>
                            <label className="mb-1 block text-[11px] font-bold text-[#cbd5e1]">
                              Episode Ke-
                            </label>
                            <input
                              type="number"
                              min={1}
                              max={999}
                              value={project.episodeNumber ?? 1}
                              onChange={(e) => onUpdateProject({ episodeNumber: Math.max(1, parseInt(e.target.value, 10) || 1) })}
                              className="w-full rounded-xl border border-white/15 bg-[#0a0f1e] px-3 py-2 text-xs font-semibold text-[#f1f5f9] focus:border-[#ff2e93] focus:outline-none"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="mb-1 block text-[11px] font-bold text-[#cbd5e1]">
                            Profil Tokoh & Karakter / Latar Konsisten
                          </label>
                          <textarea
                            rows={2}
                            value={project.characterProfile ?? ""}
                            onChange={(e) => onUpdateProject({ characterProfile: e.target.value })}
                            placeholder="contoh: Tokoh utama Budi (22 thn, mahasiswa introvert penakut). Latar: Kosan tua di Malang, suasana malam hari mencekam."
                            className="w-full rounded-xl border border-white/15 bg-[#0a0f1e] px-3 py-2 text-xs font-semibold text-[#f1f5f9] placeholder:text-[#64748b] focus:border-[#ff2e93] focus:outline-none resize-none"
                          />
                          <p className="mt-1 text-[10px] text-[#94a3b8]">
                            Karakter dan latar ini akan otomatis disisipkan ke AI saat merancang ide & naskah agar cerita berkesinambungan.
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Durasi & Jumlah Scene Collapsible Card */}
                <div className="min-w-0 rounded-2xl border border-white/15 bg-[#070912] p-3.5 sm:p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex min-w-0 flex-1 items-center gap-2.5">
                      <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#00f0ff]/35 bg-[#00f0ff]/10 text-[#00f0ff]">
                        <Clock className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold text-[#f1f5f9]">
                          Durasi {project.durationPreset}
                        </p>
                        <p className="text-[11px] font-semibold text-[#94a3b8] tabular-nums">
                          ±{project.sceneCount} scene · ±{DEFAULT_SEC_PER_SCENE.toFixed(2).replace(".", ",")} dtk per scene
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setDurationExpanded((v) => !v)}
                      className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-white/15 bg-[#141c31] px-3 py-1.5 text-xs font-extrabold text-[#00f0ff] transition hover:border-[#00f0ff]"
                    >
                      {durationExpanded ? "Tutup" : "Ubah"}
                      {durationExpanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                    </button>
                  </div>

                  {durationExpanded && (
                    <div className="mt-4 space-y-4 border-t border-white/10 pt-4">
                      <div>
                        <span className="mb-2 block text-xs font-extrabold text-[#cbd5e1]">Durasi video</span>
                        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                          {DURATION_PRESETS.map((preset) => {
                            const active = !customDurationMode && project.durationPreset === preset.label;
                            return (
                              <button
                                key={preset.label}
                                type="button"
                                onClick={() => {
                                  setCustomDurationMode(false);
                                  setCustomSecondsInput(preset.seconds);
                                  onUpdateProject({
                                    durationPreset: preset.label,
                                    sceneCount: customSceneMode ? project.sceneCount : preset.scenes,
                                  });
                                }}
                                className={`rounded-full border px-3 py-1.5 text-xs font-extrabold transition whitespace-nowrap shrink-0 ${
                                  active
                                    ? "border-[#00f0ff] bg-[#00f0ff] text-[#060913] shadow-[0_0_14px_rgba(0,240,255,0.45)]"
                                    : "border-white/15 bg-[#141c31] text-[#cbd5e1] hover:border-[#00f0ff]/60 hover:text-[#f1f5f9]"
                                }`}
                              >
                                {preset.label}
                              </button>
                            );
                          })}

                          <button
                            type="button"
                            onClick={() => {
                              setCustomDurationMode(true);
                              const sec = Math.max(15, customSecondsInput || Math.round(project.sceneCount * DEFAULT_SEC_PER_SCENE));
                              setCustomSecondsInput(sec);
                              onUpdateProject({
                                durationPreset: formatDurationLabel(sec),
                                sceneCount: customSceneMode ? project.sceneCount : estimateSceneCount(sec),
                              });
                            }}
                            className={`rounded-full border px-3 py-1.5 text-xs font-extrabold transition whitespace-nowrap shrink-0 ${
                              customDurationMode
                                ? "border-[#facc15] bg-[#facc15] text-[#060913] shadow-[0_0_14px_rgba(250,204,21,0.4)]"
                                : "border-white/15 bg-[#141c31] text-[#cbd5e1] hover:border-[#facc15]/60"
                            }`}
                          >
                            Custom
                          </button>
                        </div>

                        {customDurationMode && (
                          <div className="mt-3 flex flex-wrap items-center gap-3 rounded-xl border border-white/15 bg-[#0a0f1e] px-3.5 py-2.5">
                            <span className="text-xs font-bold text-[#94a3b8]">Target durasi (detik):</span>
                            <input
                              type="range"
                              min={15}
                              max={600}
                              step={5}
                              value={customSecondsInput}
                              onChange={(e) => {
                                const sec = Math.max(15, Math.min(600, Number(e.target.value) || 50));
                                setCustomSecondsInput(sec);
                                onUpdateProject({
                                  durationPreset: formatDurationLabel(sec),
                                  sceneCount: customSceneMode ? project.sceneCount : estimateSceneCount(sec),
                                });
                              }}
                              className="min-w-[120px] flex-1 accent-[#facc15]"
                            />
                            <input
                              type="number"
                              min={15}
                              max={600}
                              value={customSecondsInput}
                              onChange={(e) => {
                                const sec = Math.max(15, Math.min(600, Number(e.target.value) || 50));
                                setCustomSecondsInput(sec);
                                onUpdateProject({
                                  durationPreset: formatDurationLabel(sec),
                                  sceneCount: customSceneMode ? project.sceneCount : estimateSceneCount(sec),
                                });
                              }}
                              className="w-20 rounded-lg border border-white/15 bg-[#070912] px-2.5 py-1 text-center font-mono text-xs font-extrabold text-[#facc15] tabular-nums focus:border-[#facc15] focus:outline-none"
                            />
                            <span className="text-xs font-bold text-[#facc15]">
                              ({formatDurationLabel(customSecondsInput)})
                            </span>
                          </div>
                        )}
                      </div>

                      {/* Jumlah scene summary + Atur sendiri */}
                      <div className="rounded-xl border border-white/10 bg-[#0a0f1e] px-3.5 py-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <p className="text-xs font-extrabold text-[#f1f5f9]">Jumlah scene</p>
                            <p className="text-[11px] font-semibold text-[#94a3b8] tabular-nums">
                              ±{project.sceneCount} scene · {DEFAULT_SEC_PER_SCENE.toFixed(2).replace(".", ",")} dtk per scene{" "}
                              <span className="text-[#00f0ff]">
                                ({customSceneMode ? "diatur sendiri" : "otomatis"})
                              </span>
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={() => {
                              const nextCustom = !customSceneMode;
                              setCustomSceneMode(nextCustom);
                              if (!nextCustom) {
                                const matched = DURATION_PRESETS.find((d) => d.label === project.durationPreset);
                                const targetSec = matched ? matched.seconds : customSecondsInput;
                                onUpdateProject({ sceneCount: estimateSceneCount(targetSec) });
                              }
                            }}
                            className={`rounded-xl border px-3 py-1.5 text-xs font-extrabold transition ${
                              customSceneMode
                                ? "border-[#00f0ff] bg-[#00f0ff]/15 text-[#00f0ff]"
                                : "border-white/15 bg-[#141c31] text-[#cbd5e1] hover:border-[#00f0ff] hover:text-[#00f0ff]"
                            }`}
                          >
                            {customSceneMode ? "Otomatis" : "Atur sendiri"}
                          </button>
                        </div>

                        {customSceneMode && (
                          <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-white/10 pt-3">
                            <input
                              type="range"
                              min={3}
                              max={MAX_SCENES}
                              value={project.sceneCount}
                              onChange={(e) => {
                                const sc = Math.max(3, Math.min(MAX_SCENES, Number(e.target.value) || 12));
                                const estSec = Math.round(sc * DEFAULT_SEC_PER_SCENE);
                                onUpdateProject({
                                  sceneCount: sc,
                                  durationPreset: formatDurationLabel(estSec),
                                });
                              }}
                              className="min-w-[140px] flex-1 accent-[#00f0ff]"
                            />
                            <div className="flex items-center gap-1.5">
                              <input
                                type="number"
                                min={3}
                                max={MAX_SCENES}
                                value={project.sceneCount}
                                onChange={(e) => {
                                  const sc = Math.max(3, Math.min(MAX_SCENES, Number(e.target.value) || 12));
                                  const estSec = Math.round(sc * DEFAULT_SEC_PER_SCENE);
                                  onUpdateProject({
                                    sceneCount: sc,
                                    durationPreset: formatDurationLabel(estSec),
                                  });
                                }}
                                className="w-16 rounded-lg border border-white/15 bg-[#070912] px-2 py-1 text-center font-mono text-xs font-extrabold text-[#00f0ff] tabular-nums focus:border-[#00f0ff] focus:outline-none"
                              />
                              <span className="text-xs font-bold text-[#94a3b8]">scene (maks {MAX_SCENES})</span>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* Catatan & ajakan penutup */}
                <div>
                  <label htmlFor="closing-note" className="mb-1.5 block text-xs font-extrabold text-[#cbd5e1]">
                    Catatan & ajakan penutup (opsional)
                  </label>
                  <textarea
                    id="closing-note"
                    rows={2}
                    value={project.closingNote}
                    onChange={(e) => onUpdateProject({ closingNote: e.target.value })}
                    placeholder="Jangan lupa follow buat video² menarik lainnya"
                    className="w-full rounded-2xl border border-white/15 bg-[#070912] px-4 py-2.5 text-sm font-medium text-[#f1f5f9] placeholder:text-[#64748b] transition focus:border-[#00f0ff] focus:outline-none"
                  />
                  <p className="mt-1 text-xs text-[#94a3b8]">
                    Dipakai AI saat menulis ide dan naskah penutup.
                  </p>
                </div>

                {/* Gaya video (Art Director / Pilihan Gaya) */}
                <div className="min-w-0 rounded-2xl border border-white/15 bg-[#070912] p-3.5 sm:p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
                    <div className="flex min-w-0 flex-1 items-center gap-2.5">
                      <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#ff6a13]/40 bg-gradient-to-br from-[#FF6A13]/25 to-[#6366F1]/25 text-[#ffb085]">
                        <Palette className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold text-[#f1f5f9]">Gaya video</p>
                        <p className="text-[11px] font-semibold text-[#94a3b8]">
                          {project.styleId === "art_director"
                            ? project.artDirectorStyle?.name
                              ? `${project.artDirectorStyle.name} · Rancangan Art Director`
                              : "Otomatis (gaya baru) · Dirancang AI saat menulis naskah"
                            : `${activeStyle.name} · ${activeStyle.tagline}`}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setStylePickerOpen(true)}
                      className="inline-flex max-w-full min-w-0 shrink-0 items-center gap-1.5 rounded-xl border border-white/15 bg-[#141c31] px-3 py-1.5 text-xs font-extrabold text-[#f1f5f9] transition hover:border-[#00f0ff] hover:text-[#00f0ff]"
                    >
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full border border-white/40"
                        style={{
                          background:
                            project.styleId === "art_director"
                              ? "linear-gradient(135deg, #FF6A13, #6366F1)"
                              : activeStyle.accentColor,
                        }}
                      />
                      <span className="truncate">
                        {project.styleId === "art_director" ? "Otomatis (gaya baru)" : activeStyle.name}
                      </span>
                      <ChevronRight className="h-3.5 w-3.5 shrink-0" />
                    </button>
                  </div>

                  {project.artDirectorStyle && (
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2.5 text-[11px]">
                      <span className="text-[#94a3b8]">
                        Palet Art Director:{" "}
                        <strong className="text-[#00f0ff]">{project.artDirectorStyle.name}</strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => {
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
                        className="font-extrabold text-[#22ff88] hover:underline"
                      >
                        + Simpan ke Gaya sendiri
                      </button>
                    </div>
                  )}
                </div>

                {/* Karakter (berlaku untuk gaya visual apa pun, bisa custom) */}
                <div className="min-w-0 rounded-2xl border border-white/15 bg-[#070912] p-3.5 sm:p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
                    <div className="flex min-w-0 flex-1 items-center gap-2.5">
                      {resolvedCharacter.preset ? (
                        <CharacterThumbCanvas
                          character={resolvedCharacter.preset}
                          width={64}
                          height={64}
                          className="h-9 w-9 shrink-0 rounded-xl border border-[#00f0ff]/40 object-cover"
                        />
                      ) : (
                        <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#00f0ff]/35 bg-[#141c31] text-[#00f0ff]">
                          {resolvedCharacter.mode === "auto" ? (
                            <Sparkles className="h-4 w-4" />
                          ) : (
                            <User className="h-4 w-4" />
                          )}
                        </span>
                      )}
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold text-[#f1f5f9]">Karakter</p>
                        <p className="truncate text-[11px] font-semibold text-[#94a3b8]">
                          {resolvedCharacter.description}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setCharacterPickerOpen(true)}
                      className="inline-flex max-w-full min-w-0 shrink-0 items-center gap-1.5 rounded-xl border border-white/15 bg-[#141c31] px-3 py-1.5 text-xs font-extrabold text-[#f1f5f9] transition hover:border-[#00f0ff] hover:text-[#00f0ff]"
                    >
                      <span className="truncate">{resolvedCharacter.name}</span>
                      <ChevronRight className="h-3.5 w-3.5 shrink-0" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Product Photo Upload Panel */}
              <div className="flex min-w-0 flex-col justify-between rounded-2xl border border-white/15 bg-[#0a0f1e] p-3.5 sm:p-4">
                <div className="min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-[#f1f5f9]">Foto Produk / Visual (Opsional)</span>
                    <span className="shrink-0 font-mono text-xs font-semibold text-[#00f0ff] tabular-nums">
                      {project.photos.length}/4 foto
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#94a3b8]">
                    Foto asli otomatis masuk ke dalam adegan animasi.
                  </p>

                  <div className="mt-3 grid grid-cols-4 gap-2">
                    {project.photos.map((photo) => (
                      <div
                        key={photo.id}
                        className="group relative aspect-square overflow-hidden rounded-xl border border-[#00f0ff]/40 bg-[#070912]"
                      >
                        <img
                          src={photo.dataUrl}
                          alt={photo.name}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => removePhoto(photo.id)}
                          aria-label={`Hapus ${photo.name}`}
                          className="absolute right-1 top-1 rounded-md bg-[#070912]/85 p-1 text-white opacity-90 transition sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100"
                        >
                          <Trash2 className="h-3 w-3 text-[#ff2e93]" />
                        </button>
                      </div>
                    ))}

                    {project.photos.length < 4 && (
                      <label className="flex aspect-square cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-white/25 bg-[#11182c] text-[#94a3b8] transition hover:border-[#00f0ff] hover:text-[#00f0ff]">
                        <ImagePlus className="h-4 w-4" />
                        <span className="text-[11px] font-bold">Unggah</span>
                        <input type="file" accept="image/*" multiple onChange={handlePhotoUpload} className="hidden" />
                      </label>
                    )}
                  </div>
                </div>

                <div className="mt-3 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 border-t border-white/10 pt-3">
                  <span className="text-[11px] font-bold text-[#94a3b8]">Contoh cepat:</span>
                  {SAMPLE_LIBRARY_PHOTOS.map((sp) => (
                    <button
                      key={sp.id}
                      type="button"
                      onClick={() => addSamplePhoto(sp)}
                      className="text-left text-[11px] font-extrabold text-[#00f0ff] underline-offset-2 hover:underline"
                    >
                      + {sp.name.replace(".jpg", "")}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-xl border border-[#ff2e93]/60 bg-[#2a0c1d] px-4 py-3 text-sm font-bold text-[#ff8ac2]"
              >
                {error}
              </div>
            )}

            {/* AI Relay Paste Panel */}
            {showRelay && (
              <AiRelayPanel
                title="Salin Prompt & Tempel Jawaban AI"
                promptText={ideasPrompt}
                placeholder='Tempel jawaban dari Gemini, ChatGPT, atau Claude di sini (format JSON { "ideas": [...] } atau daftar bernomor)...'
                onApplyResponse={handleApplyRelayIdeas}
                onClose={() => setShowRelay(false)}
              />
            )}

            {/* Action Dock: Direct AI + Salin Prompt + Tempel Jawaban */}
            <div className="flex min-w-0 flex-col gap-3 rounded-2xl border border-white/15 bg-[#0a0f1e] p-3.5 sm:flex-row sm:items-center sm:justify-between sm:p-4">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleQuickCopyPrompt}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-[#141c31] px-3 py-2 text-xs font-extrabold text-[#f1f5f9] transition hover:border-[#00f0ff] hover:text-[#00f0ff] whitespace-nowrap shrink-0 sm:px-3.5"
                >
                  {copiedQuick ? <Check className="h-3.5 w-3.5 text-[#22ff88]" /> : <ClipboardCopy className="h-3.5 w-3.5 text-[#00f0ff]" />}
                  {copiedQuick ? "Prompt Tersalin!" : "Salin prompt"}
                </button>

                <button
                  type="button"
                  onClick={() => setShowRelay((v) => !v)}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-extrabold transition whitespace-nowrap shrink-0 sm:px-3.5 ${
                    showRelay
                      ? "border-[#ff2e93] bg-[#ff2e93]/20 text-[#ff8ac2]"
                      : "border-white/20 bg-[#141c31] text-[#f1f5f9] hover:border-[#ff2e93]/70"
                  }`}
                >
                  <ClipboardPaste className="h-3.5 w-3.5 text-[#ff2e93]" />
                  Tempel jawaban AI
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
                {project.scenes.length > 0 && (
                  <button
                    type="button"
                    onClick={onGoNext}
                    className="galore-btn w-full rounded-xl border-white/20 bg-[#141c31] px-4 py-2.5 text-center text-xs font-extrabold text-[#f1f5f9] hover:border-[#00f0ff] sm:w-auto sm:whitespace-nowrap sm:shrink-0"
                  >
                    Lanjut ke Naskah ({project.scenes.length} scene)
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleGenerateIdeas}
                  disabled={isLoadingIdeas}
                  className="galore-btn inline-flex w-full items-center justify-center gap-2 rounded-xl border-[#00f0ff]/70 bg-[#00f0ff] px-5 py-2.5 text-sm font-extrabold text-[#060913] shadow-[0_0_20px_rgba(0,240,255,0.4)] disabled:opacity-60 sm:w-auto sm:whitespace-nowrap sm:shrink-0"
                >
                  {isLoadingIdeas ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                  {isLoadingIdeas ? "Membuat Ide..." : "Buat Ide Langsung (AI)"}
                </button>
              </div>
            </div>
          </div>
        )}

        {subTab === "pilih" && (
          <div className="space-y-5">
            {isLoadingIdeas ? (
              <div className="grid gap-5 md:grid-cols-2">
                {[0, 1, 2, 3, 4].map((idx) => (
                  <div key={idx} className="h-52 animate-pulse rounded-[20px] border border-white/10 bg-[#141c31]" />
                ))}
              </div>
            ) : project.ideas.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-white/25 bg-[#0a0f1e] p-8 text-center">
                <p className="font-[var(--font-display)] text-lg font-extrabold text-[#f1f5f9]">
                  Belum ada ide video di proyek ini
                </p>
                <p className="mt-1 text-sm text-[#94a3b8]">
                  Kembali ke tab <strong className="text-[#f1f5f9]">Atur</strong> untuk membuat ide langsung atau menempel jawaban dari Gemini, ChatGPT, atau Claude.
                </p>
                <button
                  type="button"
                  onClick={() => setSubTab("atur")}
                  className="galore-btn mt-4 rounded-xl border-[#00f0ff]/60 bg-[#00f0ff] px-5 py-2.5 text-xs font-extrabold text-[#060913]"
                >
                  Buka Pengaturan Ide
                </button>
              </div>
            ) : (
              <>
                {/* Confirmation Banner */}
                {selectedIdea && (
                  <div
                    id="selected-idea-banner"
                    className="rounded-2xl border border-[#22ff88]/50 bg-[#0b191d] p-4 shadow-[0_0_22px_rgba(34,255,136,0.16)]"
                  >
                    <div className="flex items-center gap-3">
                      <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#22ff88] text-[#060913] shadow-[0_0_12px_rgba(34,255,136,0.5)]">
                        <Check className="h-4 w-4 stroke-[3]" />
                      </span>
                      <p className="text-sm font-extrabold text-[#f1f5f9]">
                        Ide terpilih: <span className="text-[#22ff88]">{selectedIdea.title}</span>
                      </p>
                    </div>

                    <div className="mt-3 flex flex-col gap-2.5 sm:flex-row">
                      <button
                        type="button"
                        onClick={onGoNext}
                        className="galore-btn flex flex-1 items-center justify-center gap-2 rounded-xl border-[#00f0ff]/70 bg-[#00f0ff] px-5 py-3 text-sm font-extrabold text-[#060913] shadow-[0_0_18px_rgba(0,240,255,0.4)]"
                      >
                        Lanjut ke Naskah
                        <ArrowRight className="h-4 w-4" />
                      </button>

                      <button
                        type="button"
                        disabled={isGeneratingScript}
                        onClick={() => onGenerateScriptFromIdea(selectedIdea)}
                        className="galore-btn inline-flex items-center justify-center gap-2 rounded-xl border-[#ff2e93]/70 bg-[#ff2e93] px-4 py-3 text-xs font-extrabold text-white shadow-[0_0_16px_rgba(255,46,147,0.35)] disabled:opacity-50 whitespace-nowrap shrink-0"
                      >
                        {isGeneratingScript ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                        {isGeneratingScript ? "Menyusun..." : "Buat Naskah Otomatis (AI)"}
                      </button>
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="flex items-baseline gap-2.5">
                    <h2 className="font-[var(--font-display)] text-lg font-extrabold text-[#f1f5f9] sm:text-xl">
                      Pilih ide
                    </h2>
                    <span className="text-xs font-bold text-[#94a3b8] tabular-nums">
                      {project.ideas.length} ide
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSubTab("atur")}
                    className="rounded-xl border border-white/20 bg-[#141c31] px-3.5 py-1.5 text-xs font-extrabold text-[#f1f5f9] transition hover:border-[#00f0ff] hover:text-[#00f0ff]"
                  >
                    Ubah Topik / Tempel Lagi
                  </button>
                </div>

                <div className="grid min-w-0 gap-5 md:grid-cols-2">
                  {project.ideas.map((idea, idx) => {
                    const isSelected = idea.id === project.selectedIdeaId;
                    const accent = IDEA_ACCENTS[idx % IDEA_ACCENTS.length];
                    return (
                      <button
                        key={idea.id}
                        type="button"
                        onClick={() => {
                          onUpdateProject({ selectedIdeaId: idea.id });
                          document.getElementById("selected-idea-banner")?.scrollIntoView({
                            behavior: "smooth",
                            block: "nearest",
                          });
                        }}
                        className={`relative flex min-w-0 flex-col gap-3 rounded-[20px] border p-4 text-left transition sm:p-5 ${
                          isSelected
                            ? "border-[#00f0ff] bg-[#101c33] shadow-[0_0_24px_rgba(0,240,255,0.22)] -translate-y-0.5"
                            : "border-white/15 bg-[#0a0f1e] hover:border-white/30 hover:-translate-y-0.5"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className="rounded-lg px-2.5 py-0.5 font-[var(--font-display)] text-xs font-extrabold text-[#060913] tabular-nums"
                            style={{ backgroundColor: accent }}
                          >
                            IDE {String(idx + 1).padStart(2, "0")}
                          </span>
                          {isSelected && (
                            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#00f0ff] text-[#060913] shadow-[0_0_10px_rgba(0,240,255,0.6)]">
                              <Check className="h-3.5 w-3.5 stroke-[3]" />
                            </span>
                          )}
                        </div>

                        <h3 className="font-[var(--font-display)] text-xl font-extrabold leading-snug text-[#f1f5f9]">
                          {idea.title}
                        </h3>

                        <p className="rounded-xl border border-dashed border-white/20 bg-[#070912] px-3.5 py-2.5 font-[var(--font-hand)] text-xl leading-snug text-[#e2e8f0]">
                          “{idea.hook}”
                        </p>

                        <p className="text-sm leading-relaxed text-[#94a3b8]">{idea.outline}</p>

                        {idea.visualStyle && (
                          <p className="text-xs leading-relaxed text-[#7cf6ff]/85">
                            Visual: {idea.visualStyle}
                          </p>
                        )}

                        <div className="mt-auto flex flex-wrap items-center gap-2 pt-1 text-xs font-semibold text-[#94a3b8]">
                          <span>{idea.angle}</span>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#00f0ff]">{idea.emotion}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        )}

        {subTab === "audio" && (
          <AudioToScenesPanel
            project={project}
            activeStyle={activeStyle}
            resolvedCharacter={resolvedCharacter}
            onUpdateProject={onUpdateProject}
            onOpenStylePicker={() => setStylePickerOpen(true)}
            onOpenCharacterPicker={() => setCharacterPickerOpen(true)}
            onGoScript={onGoNext}
            onJumpAnimation={onJumpPreview}
          />
        )}
      </section>

      <StylePickerModal
        open={stylePickerOpen}
        selectedStyleId={project.styleId}
        customStyles={project.customStyles}
        artDirectorStyle={project.artDirectorStyle}
        onSelectStyle={(id) => onUpdateProject({ styleId: id })}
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
            ...styles.filter(
              (st) => !(st.pattern === "washi_sobekan" && importedProject && st.name === "Sobekan Kertas")
            ),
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

      <CharacterPickerModal
        open={characterPickerOpen}
        selectedCharacterId={project.characterId || "none"}
        customCharacters={mergedCustomCharacters}
        onSelectCharacter={(id) => onUpdateProject({ characterId: id })}
        onSaveCustomCharacter={(char) => {
          const exists = mergedCustomCharacters.some((c) => c.id === char.id);
          const nextList = exists
            ? mergedCustomCharacters.map((c) => (c.id === char.id ? char : c))
            : [char, ...mergedCustomCharacters];
          saveCustomCharacters(nextList);
          onUpdateProject({
            customCharacters: nextList,
            characterId: char.id,
          });
        }}
        onDeleteCustomCharacter={(charId) => {
          const nextList = mergedCustomCharacters.filter((c) => c.id !== charId);
          saveCustomCharacters(nextList);
          onUpdateProject({
            customCharacters: nextList,
            ...(project.characterId === charId ? { characterId: "none" } : {}),
          });
        }}
        onClose={() => setCharacterPickerOpen(false)}
      />
    </div>
  );
}

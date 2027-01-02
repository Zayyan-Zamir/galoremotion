import { useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Compass,
  Edit3,
  Pause,
  Play,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { BUILTIN_CHARACTERS } from "../data/presets";
import {
  CHARACTER_POSES,
  CharacterPose,
  drawFacelessCharacter,
} from "../engine/characterRenderer";
import { BlockyExpression, BlockyPropId, renderBlocky3dCharacterThumb } from "../engine/blocky3dEngine";
import { CharacterArchetype, CharacterPreset } from "../types/motion";

const ARCHETYPE_OPTIONS: {
  id: CharacterArchetype;
  label: string;
  defaults: Omit<CharacterPreset, "id" | "name" | "description" | "archetype">;
}[] = [
  {
    id: "cowok_biasa",
    label: "Cowok biasa",
    defaults: {
      primaryColor: "#2AA89B",
      secondaryColor: "#2C4875",
      skinColor: "#F1C7A5",
      hairOrHeadwearColor: "#1E1B18",
    },
  },
  {
    id: "cowok_modis",
    label: "Cowok modis",
    defaults: {
      primaryColor: "#8B5A2B",
      secondaryColor: "#F8FAFC",
      skinColor: "#F1C7A5",
      hairOrHeadwearColor: "#2B211B",
    },
  },
  {
    id: "cowok_berjaket",
    label: "Cowok berjaket",
    defaults: {
      primaryColor: "#1E293B",
      secondaryColor: "#334155",
      skinColor: "#F1C7A5",
      hairOrHeadwearColor: "#1E1B18",
    },
  },
  {
    id: "cowok_muslim",
    label: "Cowok muslim",
    defaults: {
      primaryColor: "#F8FAFC",
      secondaryColor: "#1E293B",
      skinColor: "#F1C7A5",
      hairOrHeadwearColor: "#111827",
    },
  },
  {
    id: "cewek_biasa",
    label: "Cewek biasa",
    defaults: {
      primaryColor: "#EC6E9F",
      secondaryColor: "#9D174D",
      skinColor: "#F5D0B5",
      hairOrHeadwearColor: "#3B241A",
    },
  },
  {
    id: "cewek_modis",
    label: "Cewek modis",
    defaults: {
      primaryColor: "#2563EB",
      secondaryColor: "#111827",
      skinColor: "#F5D0B5",
      hairOrHeadwearColor: "#3B241A",
    },
  },
  {
    id: "cewek_berhijab",
    label: "Cewek berhijab",
    defaults: {
      primaryColor: "#7E57C2",
      secondaryColor: "#F48FB1",
      skinColor: "#F5D0B5",
      hairOrHeadwearColor: "#F48FB1",
    },
  },
  {
    id: "cewek_bercadar",
    label: "Cewek bercadar",
    defaults: {
      primaryColor: "#111827",
      secondaryColor: "#1F2937",
      skinColor: "#F5D0B5",
      hairOrHeadwearColor: "#0B0F19",
    },
  },
  {
    id: "dino_kostum",
    label: "Kostum Dino (3D Blocky)",
    defaults: {
      primaryColor: "#22C55E",
      secondaryColor: "#16A34A",
      skinColor: "#F3C6A5",
      hairOrHeadwearColor: "#15803D",
    },
  },
  {
    id: "stick_kurus",
    label: "Stick man kurus",
    defaults: {
      primaryColor: "#1E293B",
      secondaryColor: "#00F0FF",
      skinColor: "#F8FAFC",
      hairOrHeadwearColor: "#1E293B",
    },
  },
  {
    id: "stick_berisi",
    label: "Stick man berisi",
    defaults: {
      primaryColor: "#EA580C",
      secondaryColor: "#1E293B",
      skinColor: "#F8FAFC",
      hairOrHeadwearColor: "#1E293B",
    },
  },
  {
    id: "stick_samping",
    label: "Stick man samping",
    defaults: {
      primaryColor: "#F97316",
      secondaryColor: "#B45309",
      skinColor: "#FDBA74",
      hairOrHeadwearColor: "#1E293B",
    },
  },
];

const SKIN_PRESETS = [
  { label: "Cerah", hex: "#FCE3D2" },
  { label: "Kuning langsat", hex: "#F5D0B5" },
  { label: "Sawo matang", hex: "#D49B72" },
  { label: "Gelap", hex: "#8D5534" },
];

const DEMO_STORY_BEATS: { pose: CharacterPose; caption: string; label: string }[] = [
  { pose: "melambai", caption: "Scene 1 · Halo! Yuk mulai ide video baru.", label: "melambai" },
  { pose: "main_hp", caption: "Scene 2 · Riset tren & cek catatan di HP.", label: "main HP sambil menunduk" },
  { pose: "berpikir", caption: "Scene 3 · Susun alur biar penonton betah.", label: "berpikir" },
  { pose: "duduk_laptop_samping", caption: "Scene 4 · Eksekusi cepat di layar kerja.", label: "duduk mengetik di laptop" },
  { pose: "melompat_girang", caption: "Scene 5 · Video beres dan siap tayang!", label: "melompat girang" },
];

export function CharacterThumbCanvas({
  character,
  animate = false,
  pose = "melambai",
  width = 96,
  height = 96,
  variant = "cream",
  className = "h-12 w-12 shrink-0 rounded-xl border border-white/15 object-cover",
}: {
  character: CharacterPreset;
  animate?: boolean;
  pose?: CharacterPose;
  width?: number;
  height?: number;
  variant?: "cream" | "blueprint";
  className?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(2, Math.max(2, window.devicePixelRatio || 1));
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);

    let rafId = 0;
    const start = performance.now();

    const is3dBlocky = character.renderStyle === "3d_blocky" || character.archetype === "dino_kostum";
    const poseToBlockyExpression = (p: CharacterPose): BlockyExpression => {
      if (p === "marah" || p === "meninju_bergantian" || p === "menendang_depan" || p === "mendorong_benda" || p === "menarik_tali") return "marah";
      if (p === "kaget" || p === "berteriak") return "kaget";
      if (p === "gugup" || p === "berlari") return "panik";
      if (p === "lesu" || p === "berjalan_lesu" || p === "duduk_sedih" || p === "menghela_napas" || p === "kelelahan") return "sedih";
      if (p === "berpikir" || p === "duduk_berpikir" || p === "angkat_bahu" || p === "menggaruk_kepala") return "bingung";
      if (p === "menutup_muka" || p === "menepuk_dahi") return "malu";
      if (p === "tertidur_duduk" || p === "tidur_kasur" || p === "berbaring_melamun" || p === "menguap") return "tidur";
      if (p === "bangga" || p === "tangan_di_pinggang" || p === "berjalan_percaya_diri" || p === "acungkan_jempol" || p === "hormat" || p === "pamer_otot") return "bangga";
      if (p === "mengendap_endap" || p === "berbisik" || p === "telunjuk_di_mulut" || p === "tangan_di_atas_mata" || p === "memakai_kaca_pembesar") return "curiga";
      if (p === "main_hp" || p === "membaca_buku" || p === "mencatat_papan" || p === "duduk" || p === "berdiri" || p === "berdoa" || p === "takbir_sholat" || p === "ruku_sholat" || p === "sujud_sholat" || p === "duduk_tasyahud" || p === "duduk_bersila") return "normal";
      if (p === "menjelaskan_dua_tangan") return "bicara";
      return "senang";
    };

    const poseToBlockyProp = (p: CharacterPose): BlockyPropId | undefined => {
      if (p === "main_hp" || p === "menelepon" || p === "swafoto") return "hp";
      if (p === "menghitung_uang") return "uang";
      if (p === "menyapu") return "sapu";
      if (p === "membaca_buku" || p === "mencatat_papan") return "buku";
      if (p === "duduk_laptop_samping" || p === "duduk_laptop_depan") return "laptop";
      if (p === "minum_gelas") return "kopi";
      if (p === "menyerahkan_kado" || p === "membawa_kardus") return "kado";
      if (p === "bernyanyi_mic") return "mic";
      if (p === "memasak_panci") return "mangkok";
      return undefined;
    };

    const drawFrame = (now: number) => {
      const t = animate ? (now - start) / 1000 : 0.35;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      if (is3dBlocky) {
        const ok3d = renderBlocky3dCharacterThumb(ctx, width, height, character, t, {
          action: pose === "berdiri" ? "idle" : pose,
          expression: poseToBlockyExpression(pose),
          prop: poseToBlockyProp(pose),
          background: variant === "blueprint" ? "studio" : "warm",
        });
        if (ok3d) {
          if (animate) {
            rafId = requestAnimationFrame(drawFrame);
          }
          return;
        }
      }

      if (variant === "blueprint") {
        const bg = ctx.createRadialGradient(
          width * 0.5,
          height * 0.42,
          12,
          width * 0.5,
          height * 0.45,
          Math.max(width, height) * 0.72
        );
        bg.addColorStop(0, "#123456");
        bg.addColorStop(1, "#08192C");
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, width, height);

        ctx.strokeStyle = "rgba(148, 197, 255, 0.12)";
        ctx.lineWidth = 1;
        const step = Math.max(22, Math.round(width / 10));
        for (let x = step; x < width; x += step) {
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, height);
          ctx.stroke();
        }
        for (let y = step; y < height; y += step) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(width, y);
          ctx.stroke();
        }

        // Crisp ground baseline
        const floorY = height * 0.84;
        ctx.strokeStyle = "rgba(255, 255, 255, 0.75)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(width * 0.14, floorY);
        ctx.lineTo(width * 0.86, floorY);
        ctx.stroke();

        drawFacelessCharacter(ctx, width * 0.5, floorY, height * 0.66, t, character, {
          pose,
        });
      } else {
        const grad = ctx.createLinearGradient(0, 0, 0, height);
        grad.addColorStop(0, "#FAF6EE");
        grad.addColorStop(1, "#EFE5D4");
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, width, height);

        ctx.fillStyle = "rgba(180, 160, 130, 0.16)";
        ctx.fillRect(0, height * 0.84, width, height * 0.16);

        drawFacelessCharacter(ctx, width * 0.5, height * 0.9, height * 0.8, t, character, {
          pose,
        });
      }

      if (animate) {
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    drawFrame(start);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [character, animate, pose, width, height, variant]);

  return <canvas ref={canvasRef} width={width * 2} height={height * 2} className={className} />;
}

interface CharacterPickerModalProps {
  open: boolean;
  selectedCharacterId: string;
  customCharacters: CharacterPreset[];
  onSelectCharacter: (characterId: string) => void;
  onSaveCustomCharacter: (character: CharacterPreset) => void;
  onDeleteCustomCharacter: (characterId: string) => void;
  onClose: () => void;
}

export function CharacterPickerModal({
  open,
  selectedCharacterId,
  customCharacters,
  onSelectCharacter,
  onSaveCustomCharacter,
  onDeleteCustomCharacter,
  onClose,
}: CharacterPickerModalProps) {
  const [demoCharId, setDemoCharId] = useState<string | null>(null);
  const [demoTab, setDemoTab] = useState<"story" | "poses">("poses");
  const [demoPose, setDemoPose] = useState<CharacterPose>("berdiri");
  const [demoAutoPlay, setDemoAutoPlay] = useState(true);
  const [poseSearch, setPoseSearch] = useState("");
  const [storyBeatIndex, setStoryBeatIndex] = useState(0);

  const [builderOpen, setBuilderOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [draftName, setDraftName] = useState("Karakter saya");
  const [draftDescription, setDraftDescription] = useState("");
  const [draftArchetype, setDraftArchetype] = useState<CharacterArchetype>("cewek_bercadar");
  const [draftPrimaryColor, setDraftPrimaryColor] = useState("#111827");
  const [draftSecondaryColor, setDraftSecondaryColor] = useState("#1F2937");
  const [draftSkinColor, setDraftSkinColor] = useState("#F5D0B5");
  const [draftHeadColor, setDraftHeadColor] = useState("#0B0F19");
  const [draftRenderStyle, setDraftRenderStyle] = useState<"2d" | "3d_blocky">("2d");
  const [formError, setFormError] = useState<string | null>(null);

  const poseChipsContainerRef = useRef<HTMLDivElement | null>(null);

  const allPresets = useMemo(
    () => [...BUILTIN_CHARACTERS, ...customCharacters],
    [customCharacters]
  );

  const demoIndex = useMemo(
    () => (demoCharId ? allPresets.findIndex((c) => c.id === demoCharId) : -1),
    [demoCharId, allPresets]
  );
  const demoChar = demoIndex >= 0 ? allPresets[demoIndex] : null;

  const filteredPoses = useMemo(() => {
    const q = poseSearch.trim().toLowerCase();
    if (!q) return CHARACTER_POSES;
    return CHARACTER_POSES.filter(
      (p) => p.label.toLowerCase().includes(q) || p.id.toLowerCase().includes(q)
    );
  }, [poseSearch]);

  // Auto-cycle poses or story beats while Demo modal is open
  useEffect(() => {
    if (!open || !demoChar || !demoAutoPlay) return;
    if (demoTab === "story") {
      const timer = window.setInterval(() => {
        setStoryBeatIndex((prev) => (prev + 1) % DEMO_STORY_BEATS.length);
      }, 2400);
      return () => window.clearInterval(timer);
    }

    const pool = filteredPoses.length > 0 ? filteredPoses : CHARACTER_POSES;
    const timer = window.setInterval(() => {
      setDemoPose((prev) => {
        const curIdx = pool.findIndex((p) => p.id === prev);
        const nextIdx = curIdx >= 0 ? (curIdx + 1) % pool.length : 0;
        return pool[nextIdx].id;
      });
    }, 1550);
    return () => window.clearInterval(timer);
  }, [open, demoChar, demoAutoPlay, demoTab, filteredPoses]);

  // Keep active pose chip smoothly visible in scrollable chip tray
  useEffect(() => {
    if (!demoChar || demoTab !== "poses") return;
    const container = poseChipsContainerRef.current;
    if (!container) return;
    const activeBtn = container.querySelector<HTMLButtonElement>(`[data-pose-id="${demoPose}"]`);
    if (activeBtn) {
      activeBtn.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
  }, [demoPose, demoChar, demoTab]);

  const currentSelectionLabel = useMemo(() => {
    if (selectedCharacterId === "none" || !selectedCharacterId) return "Tanpa karakter";
    if (selectedCharacterId === "auto") return "Otomatis (sesuai peran scene)";
    return allPresets.find((c) => c.id === selectedCharacterId)?.name || "Tanpa karakter";
  }, [selectedCharacterId, allPresets]);

  const draftPreviewChar: CharacterPreset = useMemo(
    () => ({
      id: editingId || "draft-preview",
      name: draftName.trim() || "Karakter saya",
      description: draftDescription.trim() || "karakter custom",
      archetype: draftArchetype,
      primaryColor: draftPrimaryColor,
      secondaryColor: draftSecondaryColor,
      skinColor: draftSkinColor,
      hairOrHeadwearColor: draftHeadColor,
      renderStyle: draftRenderStyle,
      isCustom: true,
    }),
    [
      editingId,
      draftName,
      draftDescription,
      draftArchetype,
      draftPrimaryColor,
      draftSecondaryColor,
      draftSkinColor,
      draftHeadColor,
      draftRenderStyle,
    ]
  );

  if (!open) return null;

  const openDemoForChar = (ch: CharacterPreset) => {
    setDemoCharId(ch.id);
    setDemoTab("poses");
    setDemoPose("berdiri");
    setDemoAutoPlay(true);
    setPoseSearch("");
    setStoryBeatIndex(0);
  };

  const stepDemoCharacter = (delta: -1 | 1) => {
    if (allPresets.length === 0 || demoIndex < 0) return;
    const nextIdx = (demoIndex + delta + allPresets.length) % allPresets.length;
    setDemoCharId(allPresets[nextIdx].id);
  };

  const openCreateForm = () => {
    setEditingId(null);
    setDraftName(
      customCharacters.length === 0 ? "Karakter saya" : `Karakter ${customCharacters.length + 1}`
    );
    setDraftDescription("");
    setDraftArchetype("cewek_berhijab");
    const def = ARCHETYPE_OPTIONS.find((a) => a.id === "cewek_berhijab")?.defaults;
    setDraftPrimaryColor(def?.primaryColor || "#7E57C2");
    setDraftSecondaryColor(def?.secondaryColor || "#F48FB1");
    setDraftSkinColor(def?.skinColor || "#F5D0B5");
    setDraftHeadColor(def?.hairOrHeadwearColor || "#F48FB1");
    setDraftRenderStyle("2d");
    setFormError(null);
    setBuilderOpen(true);
  };

  const openEditForm = (ch: CharacterPreset) => {
    setEditingId(ch.id);
    setDraftName(ch.name);
    setDraftDescription(ch.description);
    setDraftArchetype(ch.archetype);
    setDraftPrimaryColor(ch.primaryColor);
    setDraftSecondaryColor(ch.secondaryColor);
    setDraftSkinColor(ch.skinColor);
    setDraftHeadColor(ch.hairOrHeadwearColor || ch.secondaryColor);
    setDraftRenderStyle(ch.renderStyle === "3d_blocky" ? "3d_blocky" : "2d");
    setFormError(null);
    setBuilderOpen(true);
  };

  const handleArchetypeChange = (nextArch: CharacterArchetype) => {
    setDraftArchetype(nextArch);
    if (nextArch === "dino_kostum") {
      setDraftRenderStyle("3d_blocky");
    }
    const found = ARCHETYPE_OPTIONS.find((a) => a.id === nextArch);
    if (found) {
      setDraftPrimaryColor(found.defaults.primaryColor);
      setDraftSecondaryColor(found.defaults.secondaryColor);
      setDraftSkinColor(found.defaults.skinColor);
      setDraftHeadColor(found.defaults.hairOrHeadwearColor || found.defaults.secondaryColor);
    }
  };

  const handleSubmitCustomCharacter = () => {
    const cleanName = draftName.trim();
    const cleanDesc = draftDescription.trim();
    if (!cleanName) {
      setFormError("Nama karakter wajib diisi.");
      return;
    }
    if (!cleanDesc) {
      setFormError("Tulis detail pakaian, warna, atau ciri karakter agar AI konsisten.");
      return;
    }

    const newChar: CharacterPreset = {
      id: editingId || `custom-char-${Date.now()}`,
      name: cleanName,
      description: cleanDesc,
      archetype: draftArchetype,
      primaryColor: draftPrimaryColor,
      secondaryColor: draftSecondaryColor,
      skinColor: draftSkinColor,
      hairOrHeadwearColor: draftHeadColor,
      renderStyle: draftRenderStyle,
      isCustom: true,
    };

    onSaveCustomCharacter(newChar);
    onSelectCharacter(newChar.id);
    setBuilderOpen(false);
    setFormError(null);
  };

  const activeStoryBeat = DEMO_STORY_BEATS[storyBeatIndex] || DEMO_STORY_BEATS[0];
  const activeStagePose = demoTab === "story" ? activeStoryBeat.pose : demoPose;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Pilihan karakter"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm sm:p-6"
      onClick={onClose}
    >
      {/* Dedicated Satset-Style Demo Karakter Modal when ▶ Demo is active */}
      {demoChar ? (
        <div
          className="flex max-h-[92vh] w-full max-w-md flex-col overflow-hidden rounded-3xl border border-[#00f0ff]/35 bg-[#0c1120] shadow-[0_24px_80px_rgba(0,0,0,0.85)]"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Demo Header */}
          <div className="flex items-start justify-between gap-3 border-b border-white/10 px-5 pt-4 pb-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="truncate font-[var(--font-display)] text-base font-extrabold text-[#f1f5f9]">
                  Demo karakter: {demoChar.name}
                </h2>
                <span className="shrink-0 font-mono text-xs font-bold tabular-nums text-[#94a3b8]">
                  {demoIndex + 1}/{allPresets.length}
                </span>
              </div>
              <p className="mt-0.5 truncate text-xs text-[#94a3b8]">{demoChar.description}</p>
            </div>
            <button
              type="button"
              onClick={() => setDemoCharId(null)}
              aria-label="Tutup demo karakter"
              className="rounded-xl border border-white/15 bg-[#141c31] p-1.5 text-[#cbd5e1] transition hover:border-[#00f0ff] hover:text-[#00f0ff]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Segmented Tabs: Contoh cerita | Semua pose (116) */}
          <div className="grid grid-cols-2 border-b border-white/10 bg-[#080c18] text-xs font-extrabold">
            <button
              type="button"
              onClick={() => {
                setDemoTab("story");
                setDemoAutoPlay(true);
              }}
              className={`border-b-2 px-3 py-2.5 transition ${
                demoTab === "story"
                  ? "border-[#ff6a13] bg-[#0c1120] text-[#f1f5f9]"
                  : "border-transparent text-[#94a3b8] hover:text-[#cbd5e1]"
              }`}
            >
              Contoh cerita
            </button>
            <button
              type="button"
              onClick={() => setDemoTab("poses")}
              className={`border-b-2 px-3 py-2.5 tabular-nums transition ${
                demoTab === "poses"
                  ? "border-[#ff6a13] bg-[#0c1120] text-[#f1f5f9]"
                  : "border-transparent text-[#94a3b8] hover:text-[#cbd5e1]"
              }`}
            >
              Semua pose ({CHARACTER_POSES.length})
            </button>
          </div>

          {/* Blueprint Animated Stage + Left/Right Character Switcher */}
          <div className="relative flex flex-col items-center justify-center bg-[#070b14] p-3">
            <div className="relative w-full overflow-hidden rounded-2xl border border-white/15">
              <CharacterThumbCanvas
                character={demoChar}
                animate
                pose={activeStagePose}
                variant="blueprint"
                width={420}
                height={330}
                className="block h-64 w-full object-cover sm:h-72"
              />

              {/* Prev / Next Character Arrows */}
              <button
                type="button"
                aria-label="Karakter sebelumnya"
                onClick={() => stepDemoCharacter(-1)}
                className="absolute top-1/2 left-2.5 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-white/25 bg-white/90 text-[#0f172a] shadow-lg transition hover:scale-105 hover:bg-white"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                aria-label="Karakter berikutnya"
                onClick={() => stepDemoCharacter(1)}
                className="absolute top-1/2 right-2.5 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-white/25 bg-white/90 text-[#0f172a] shadow-lg transition hover:scale-105 hover:bg-white"
              >
                <ChevronRight className="h-5 w-5" />
              </button>

              {demoTab === "story" && (
                <div className="absolute right-3 bottom-2.5 left-3 rounded-xl border border-white/15 bg-[#060913]/85 px-3 py-2 text-center backdrop-blur-sm">
                  <p className="text-xs font-extrabold text-[#f1f5f9]">
                    {activeStoryBeat.caption}
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Pose Chips Grid or Story Beat Selector */}
          {demoTab === "poses" ? (
            <div className="flex min-h-0 flex-1 flex-col gap-2 border-t border-white/10 bg-[#0c1120] px-4 py-3">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#64748b]" />
                <input
                  type="text"
                  value={poseSearch}
                  onChange={(e) => setPoseSearch(e.target.value)}
                  placeholder="Cari pose (misal: berjalan, laptop, sholat, uang)..."
                  className="w-full rounded-xl border border-white/15 bg-[#070912] py-1.5 pr-3 pl-8 text-xs font-semibold text-[#f1f5f9] placeholder:text-[#64748b] focus:border-[#00f0ff] focus:outline-none"
                />
              </div>

              <div
                ref={poseChipsContainerRef}
                className="max-h-36 overflow-y-auto pr-1"
              >
                <div className="flex flex-wrap gap-1.5">
                  {filteredPoses.map((p) => {
                    const active = demoPose === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        data-pose-id={p.id}
                        onClick={() => {
                          setDemoPose(p.id);
                          setDemoAutoPlay(false);
                        }}
                        className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
                          active
                            ? "border-[#ff6a13] bg-[#ff6a13] text-white shadow-[0_0_12px_rgba(255,106,19,0.45)]"
                            : "border-white/15 bg-[#141c31] text-[#cbd5e1] hover:border-[#00f0ff]/60 hover:text-white"
                        }`}
                      >
                        {p.label}
                      </button>
                    );
                  })}
                  {filteredPoses.length === 0 && (
                    <p className="py-2 text-xs text-[#94a3b8]">
                      Tidak ada pose yang cocok dengan &ldquo;{poseSearch}&rdquo;.
                    </p>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="border-t border-white/10 bg-[#0c1120] px-4 py-3">
              <div className="flex flex-wrap gap-1.5">
                {DEMO_STORY_BEATS.map((b, idx) => (
                  <button
                    key={b.pose}
                    type="button"
                    onClick={() => {
                      setStoryBeatIndex(idx);
                      setDemoAutoPlay(false);
                    }}
                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
                      storyBeatIndex === idx
                        ? "border-[#ff6a13] bg-[#ff6a13] text-white"
                        : "border-white/15 bg-[#141c31] text-[#cbd5e1]"
                    }`}
                  >
                    Scene {idx + 1}: {b.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Demo Footer: Play/Pause + Pakai karakter ini */}
          <div className="flex items-center justify-between gap-3 border-t border-white/10 bg-[#080c18] px-4 py-3">
            <button
              type="button"
              onClick={() => setDemoAutoPlay((v) => !v)}
              aria-label={demoAutoPlay ? "Jeda animasi pose" : "Putar otomatis semua pose"}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-[#141c31] px-3 py-2 text-xs font-extrabold text-[#f1f5f9] transition hover:border-[#00f0ff] hover:text-[#00f0ff]"
            >
              {demoAutoPlay ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              {demoAutoPlay ? "Jeda" : "Auto"}
            </button>

            <button
              type="button"
              onClick={() => {
                onSelectCharacter(demoChar.id);
                setDemoCharId(null);
              }}
              className="galore-btn rounded-xl border-[#ff6a13] bg-[#ff6a13] px-5 py-2 text-xs font-extrabold text-white shadow-[0_0_18px_rgba(255,106,19,0.45)]"
            >
              Pakai karakter ini
            </button>
          </div>
        </div>
      ) : (
        /* Main Character Picker Modal */
        <div
          className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-[#00f0ff]/35 bg-[#0c1120] shadow-[0_24px_80px_rgba(0,0,0,0.75)]"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Modal Header */}
          <div className="flex items-center justify-between gap-3 border-b border-white/10 px-5 py-4 sm:px-6">
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#94a3b8]">
                PILIHAN KARAKTER
              </p>
              <h2 className="mt-0.5 font-[var(--font-display)] text-lg font-extrabold text-[#f1f5f9]">
                Pilih atau custom tokoh faceless
              </h2>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup pilihan karakter"
              className="rounded-xl border border-white/15 bg-[#141c31] p-2 text-[#cbd5e1] transition hover:border-[#00f0ff] hover:text-[#00f0ff]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Scrollable Character List */}
          <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-4 sm:p-5">
            {/* Option 1: Tanpa karakter */}
            <div
              role="button"
              tabIndex={0}
              onClick={() => onSelectCharacter("none")}
              onKeyDown={(e) => e.key === "Enter" && onSelectCharacter("none")}
              className={`flex cursor-pointer items-center justify-between gap-3 rounded-2xl border px-3.5 py-3 transition ${
                selectedCharacterId === "none" || !selectedCharacterId
                  ? "border-[#ff6a13]/70 bg-[#ff6a13]/12"
                  : "border-white/10 bg-[#070912] hover:border-white/25"
              }`}
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-[#141c31] text-[#ff6a13]">
                  <Compass className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-extrabold text-[#f1f5f9]">Tanpa karakter</p>
                  <p className="text-xs text-[#94a3b8]">
                    default: benda & metafora visual, tanpa tokoh orang
                  </p>
                </div>
              </div>
              {(selectedCharacterId === "none" || !selectedCharacterId) && (
                <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#ff6a13] text-white">
                  <Check className="h-3.5 w-3.5 stroke-[3]" />
                </span>
              )}
            </div>

            {/* Option 2: Otomatis */}
            <div
              role="button"
              tabIndex={0}
              onClick={() => onSelectCharacter("auto")}
              onKeyDown={(e) => e.key === "Enter" && onSelectCharacter("auto")}
              className={`flex cursor-pointer items-center justify-between gap-3 rounded-2xl border px-3.5 py-3 transition ${
                selectedCharacterId === "auto"
                  ? "border-[#00f0ff]/75 bg-[#00f0ff]/12"
                  : "border-white/10 bg-[#070912] hover:border-white/25"
              }`}
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-[#141c31] text-[#00f0ff]">
                  <Sparkles className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-extrabold text-[#f1f5f9]">Otomatis</p>
                  <p className="text-xs text-[#94a3b8]">
                    AI merancang tokoh sesuai peran & konteks tiap scene, narator sesuai suara
                  </p>
                </div>
              </div>
              {selectedCharacterId === "auto" && (
                <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#00f0ff] text-[#060913]">
                  <Check className="h-3.5 w-3.5 stroke-[3]" />
                </span>
              )}
            </div>

            {/* Built-in 3D Blocky Presets (Komedi Harian) */}
            <div className="space-y-1.5 pt-2">
              <div className="flex items-center justify-between px-1 pb-0.5">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#00f0ff]">
                  KARAKTER 3D BLOCKY (KOMEDI HARIAN)
                </p>
                <span className="text-[10px] font-bold text-[#94a3b8]">
                  Three.js 3D · Ekspresif
                </span>
              </div>
              {BUILTIN_CHARACTERS.filter((ch) => ch.renderStyle === "3d_blocky").map((ch) => {
                const selected = selectedCharacterId === ch.id;
                return (
                  <div
                    key={ch.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => onSelectCharacter(ch.id)}
                    onKeyDown={(e) => e.key === "Enter" && onSelectCharacter(ch.id)}
                    className={`flex cursor-pointer items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 transition ${
                      selected
                        ? "border-[#00f0ff]/80 bg-[#00f0ff]/12"
                        : "border-[#00f0ff]/20 bg-[#081224] hover:border-[#00f0ff]/50"
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <CharacterThumbCanvas character={ch} variant="blueprint" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="truncate text-sm font-extrabold text-[#f1f5f9]">
                            {ch.name}
                          </p>
                          <span className="rounded bg-[#00f0ff]/20 px-1.5 py-0.5 text-[10px] font-extrabold text-[#00f0ff]">
                            3D
                          </span>
                          {selected && (
                            <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#22ff88] text-[#060913]">
                              <Check className="h-2.5 w-2.5 stroke-[3]" />
                            </span>
                          )}
                        </div>
                        <p className="line-clamp-2 text-xs text-[#94a3b8]">{ch.description}</p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        openDemoForChar(ch);
                      }}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#00f0ff]/35 bg-[#10203a] px-3 py-1.5 text-xs font-extrabold text-[#00f0ff] transition hover:bg-[#00f0ff] hover:text-[#060913]"
                    >
                      <Play className="h-3 w-3" />
                      Demo
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Built-in 2D & Stickman Presets */}
            <div className="space-y-1.5 pt-3">
              <div className="px-1 pb-0.5">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#94a3b8]">
                  KARAKTER 2D & STICKMAN
                </p>
              </div>
              {BUILTIN_CHARACTERS.filter((ch) => ch.renderStyle !== "3d_blocky").map((ch) => {
                const selected = selectedCharacterId === ch.id;
                return (
                  <div
                    key={ch.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => onSelectCharacter(ch.id)}
                    onKeyDown={(e) => e.key === "Enter" && onSelectCharacter(ch.id)}
                    className={`flex cursor-pointer items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 transition ${
                      selected
                        ? "border-[#ff6a13]/75 bg-[#ff6a13]/12"
                        : "border-white/10 bg-[#070912] hover:border-white/25"
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <CharacterThumbCanvas character={ch} />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="truncate text-sm font-extrabold text-[#f1f5f9]">
                            {ch.name}
                          </p>
                          {selected && (
                            <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#22ff88] text-[#060913]">
                              <Check className="h-2.5 w-2.5 stroke-[3]" />
                            </span>
                          )}
                        </div>
                        <p className="line-clamp-2 text-xs text-[#94a3b8]">{ch.description}</p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        openDemoForChar(ch);
                      }}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-white/15 bg-[#141c31] px-3 py-1.5 text-xs font-extrabold text-[#f1f5f9] transition hover:border-[#00f0ff] hover:text-[#00f0ff]"
                    >
                      <Play className="h-3 w-3" />
                      Demo
                    </button>
                  </div>
                );
              })}
            </div>

            {/* KARAKTER SENDIRI Section */}
            <div className="pt-3">
              <div className="mb-2 flex items-center justify-between px-1">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#94a3b8]">
                  KARAKTER SENDIRI
                </p>
                <span className="text-[11px] font-semibold tabular-nums text-[#64748b]">
                  {customCharacters.length} tersimpan
                </span>
              </div>

              {customCharacters.length > 0 && (
                <div className="mb-2 space-y-1.5">
                  {customCharacters.map((ch) => {
                    const selected = selectedCharacterId === ch.id;
                    return (
                      <div
                        key={ch.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => onSelectCharacter(ch.id)}
                        onKeyDown={(e) => e.key === "Enter" && onSelectCharacter(ch.id)}
                        className={`flex cursor-pointer items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 transition ${
                          selected
                            ? "border-[#00f0ff] bg-[#00f0ff]/12"
                            : "border-white/10 bg-[#070912] hover:border-white/25"
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <CharacterThumbCanvas character={ch} />
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <p className="truncate text-sm font-extrabold text-[#f1f5f9]">
                                {ch.name}
                              </p>
                              {selected && (
                                <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#22ff88] text-[#060913]">
                                  <Check className="h-2.5 w-2.5 stroke-[3]" />
                                </span>
                              )}
                            </div>
                            <p className="line-clamp-2 text-xs text-[#94a3b8]">{ch.description}</p>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openDemoForChar(ch);
                            }}
                            className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-[#141c31] px-2.5 py-1.5 text-xs font-extrabold text-[#f1f5f9] transition hover:border-[#00f0ff] hover:text-[#00f0ff]"
                          >
                            <Play className="h-3 w-3" />
                            Demo
                          </button>
                          <button
                            type="button"
                            aria-label={`Edit ${ch.name}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              openEditForm(ch);
                            }}
                            className="rounded-xl border border-white/15 bg-[#141c31] p-1.5 text-[#cbd5e1] transition hover:border-[#00f0ff] hover:text-[#00f0ff]"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Hapus ${ch.name}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              onDeleteCustomCharacter(ch.id);
                            }}
                            className="rounded-xl border border-white/15 bg-[#141c31] p-1.5 text-[#cbd5e1] transition hover:border-[#ff2e93] hover:text-[#ff2e93]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Inline Custom Character Creator */}
              {!builderOpen ? (
                <button
                  type="button"
                  onClick={openCreateForm}
                  className="flex w-full items-center gap-2 rounded-2xl border border-dashed border-[#ff6a13]/50 bg-[#080c18] px-4 py-3 text-left text-sm font-extrabold text-[#ff6a13] transition hover:border-[#ff6a13] hover:bg-[#ff6a13]/10"
                >
                  <Plus className="h-4 w-4" />
                  Buat karakter sendiri
                </button>
              ) : (
                <div className="space-y-4 rounded-2xl border border-[#00f0ff]/45 bg-[#080c18] p-4">
                  <div className="flex items-center justify-between">
                    <h3 className="font-[var(--font-display)] text-sm font-extrabold text-[#f1f5f9]">
                      {editingId ? "Edit Karakter Sendiri" : "Buat Karakter Sendiri"}
                    </h3>
                    <button
                      type="button"
                      onClick={() => setBuilderOpen(false)}
                      className="text-xs font-bold text-[#94a3b8] hover:text-white"
                    >
                      Batal
                    </button>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-[120px_1fr]">
                    <div className="flex flex-col items-center gap-2">
                      <CharacterThumbCanvas
                        character={draftPreviewChar}
                        animate
                        pose="melambai"
                        width={160}
                        height={160}
                        className="h-28 w-28 rounded-2xl border border-white/20"
                      />
                      <span className="text-[10px] font-bold text-[#94a3b8]">
                        Pratinjau Faceless
                      </span>
                    </div>

                    <div className="space-y-3">
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div>
                          <label className="mb-1 block text-[11px] font-bold text-[#cbd5e1]">
                            Nama karakter
                          </label>
                          <input
                            type="text"
                            value={draftName}
                            onChange={(e) => setDraftName(e.target.value)}
                            placeholder="Karakter saya"
                            className="w-full rounded-xl border border-white/15 bg-[#070912] px-3 py-2 text-xs font-semibold text-[#f1f5f9] focus:border-[#00f0ff] focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-[11px] font-bold text-[#cbd5e1]">
                            Bentuk dasar siluet
                          </label>
                          <select
                            value={draftArchetype}
                            onChange={(e) =>
                              handleArchetypeChange(e.target.value as CharacterArchetype)
                            }
                            className="w-full rounded-xl border border-white/15 bg-[#070912] px-3 py-2 text-xs font-semibold text-[#f1f5f9] focus:border-[#00f0ff] focus:outline-none"
                          >
                            {ARCHETYPE_OPTIONS.map((opt) => (
                              <option key={opt.id} value={opt.id}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-bold text-[#cbd5e1]">Gaya render:</span>
                        <button
                          type="button"
                          onClick={() => setDraftRenderStyle("2d")}
                          className={`rounded-lg border px-2.5 py-1 text-[11px] font-extrabold transition ${
                            draftRenderStyle === "2d"
                              ? "border-[#ff6a13] bg-[#ff6a13]/20 text-[#ff9b61]"
                              : "border-white/15 bg-[#070912] text-[#94a3b8]"
                          }`}
                        >
                          2D Siluet
                        </button>
                        <button
                          type="button"
                          onClick={() => setDraftRenderStyle("3d_blocky")}
                          className={`rounded-lg border px-2.5 py-1 text-[11px] font-extrabold transition ${
                            draftRenderStyle === "3d_blocky"
                              ? "border-[#00f0ff] bg-[#00f0ff]/20 text-[#00f0ff]"
                              : "border-white/15 bg-[#070912] text-[#94a3b8]"
                          }`}
                        >
                          3D Blocky
                        </button>
                      </div>

                      <div>
                        <label className="mb-1 block text-[11px] font-bold text-[#cbd5e1]">
                          Deskripsi pakaian, aksesoris & warna kulit
                        </label>
                        <textarea
                          rows={2}
                          value={draftDescription}
                          onChange={(e) => setDraftDescription(e.target.value)}
                          placeholder="contoh: cadar tali, tunik, rok plisket panjang, sandal, kulit kuning langsat"
                          className="w-full resize-none rounded-xl border border-white/15 bg-[#070912] px-3 py-2 text-xs font-semibold text-[#f1f5f9] placeholder:text-[#64748b] focus:border-[#00f0ff] focus:outline-none"
                        />
                      </div>

                      <div className="grid gap-2 sm:grid-cols-3">
                        <label className="flex items-center justify-between rounded-xl border border-white/10 bg-[#070912] px-2.5 py-1.5 text-[11px] font-bold text-[#cbd5e1]">
                          <span>Atasan / Baju</span>
                          <input
                            type="color"
                            value={draftPrimaryColor}
                            onChange={(e) => setDraftPrimaryColor(e.target.value)}
                            className="h-6 w-8 cursor-pointer rounded border-0 bg-transparent p-0"
                          />
                        </label>
                        <label className="flex items-center justify-between rounded-xl border border-white/10 bg-[#070912] px-2.5 py-1.5 text-[11px] font-bold text-[#cbd5e1]">
                          <span>Bawahan / Aksen</span>
                          <input
                            type="color"
                            value={draftSecondaryColor}
                            onChange={(e) => setDraftSecondaryColor(e.target.value)}
                            className="h-6 w-8 cursor-pointer rounded border-0 bg-transparent p-0"
                          />
                        </label>
                        <label className="flex items-center justify-between rounded-xl border border-white/10 bg-[#070912] px-2.5 py-1.5 text-[11px] font-bold text-[#cbd5e1]">
                          <span>Rambut / Hijab</span>
                          <input
                            type="color"
                            value={draftHeadColor}
                            onChange={(e) => setDraftHeadColor(e.target.value)}
                            className="h-6 w-8 cursor-pointer rounded border-0 bg-transparent p-0"
                          />
                        </label>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[11px] font-bold text-[#94a3b8]">Warna kulit:</span>
                        {SKIN_PRESETS.map((sp) => (
                          <button
                            key={sp.label}
                            type="button"
                            onClick={() => setDraftSkinColor(sp.hex)}
                            className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[11px] font-bold transition ${
                              draftSkinColor.toLowerCase() === sp.hex.toLowerCase()
                                ? "border-[#00f0ff] bg-[#00f0ff]/15 text-[#00f0ff]"
                                : "border-white/15 bg-[#070912] text-[#cbd5e1]"
                            }`}
                          >
                            <span
                              className="h-3 w-3 rounded-full border border-white/30"
                              style={{ backgroundColor: sp.hex }}
                            />
                            {sp.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {formError && (
                    <p role="alert" className="text-xs font-bold text-[#ff8ac2]">
                      {formError}
                    </p>
                  )}

                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setBuilderOpen(false)}
                      className="rounded-xl border border-white/15 bg-[#141c31] px-4 py-2 text-xs font-extrabold text-[#cbd5e1]"
                    >
                      Batal
                    </button>
                    <button
                      type="button"
                      onClick={handleSubmitCustomCharacter}
                      className="galore-btn inline-flex items-center gap-1.5 rounded-xl border-[#22ff88]/70 bg-[#22ff88] px-4 py-2 text-xs font-extrabold text-[#060913]"
                    >
                      <Check className="h-3.5 w-3.5 stroke-[3]" />
                      {editingId ? "Simpan Perubahan" : "Simpan & Pakai Karakter"}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between gap-3 border-t border-white/10 bg-[#080c18] px-5 py-3.5 sm:px-6">
            <div className="text-xs">
              <span className="block text-[11px] font-semibold text-[#94a3b8]">Karakter aktif</span>
              <strong className="font-[var(--font-display)] text-sm font-extrabold text-[#f1f5f9]">
                {currentSelectionLabel}
              </strong>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="galore-btn inline-flex items-center gap-2 rounded-xl border-[#00f0ff]/70 bg-[#00f0ff] px-5 py-2 text-xs font-extrabold text-[#060913] shadow-[0_0_18px_rgba(0,240,255,0.4)]"
            >
              <Check className="h-3.5 w-3.5" />
              Selesai
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

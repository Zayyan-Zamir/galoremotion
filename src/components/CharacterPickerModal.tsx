import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Compass, Edit3, Play, Plus, Sparkles, Trash2, X } from "lucide-react";
import { BUILTIN_CHARACTERS } from "../data/presets";
import { CharacterPose, drawFacelessCharacter } from "../engine/characterRenderer";
import { CharacterArchetype, CharacterPreset } from "../types/motion";

const ARCHETYPE_OPTIONS: { id: CharacterArchetype; label: string; defaults: Omit<CharacterPreset, "id" | "name" | "description" | "archetype"> }[] = [
  {
    id: "cowok_biasa",
    label: "Cowok biasa",
    defaults: { primaryColor: "#2AA89B", secondaryColor: "#2C4875", skinColor: "#F1C7A5", hairOrHeadwearColor: "#1E1B18" },
  },
  {
    id: "cowok_modis",
    label: "Cowok modis",
    defaults: { primaryColor: "#8B5A2B", secondaryColor: "#F8FAFC", skinColor: "#F1C7A5", hairOrHeadwearColor: "#2B211B" },
  },
  {
    id: "cowok_berjaket",
    label: "Cowok berjaket",
    defaults: { primaryColor: "#1E293B", secondaryColor: "#334155", skinColor: "#F1C7A5", hairOrHeadwearColor: "#1E1B18" },
  },
  {
    id: "cowok_muslim",
    label: "Cowok muslim",
    defaults: { primaryColor: "#F8FAFC", secondaryColor: "#1E293B", skinColor: "#F1C7A5", hairOrHeadwearColor: "#111827" },
  },
  {
    id: "cewek_biasa",
    label: "Cewek biasa",
    defaults: { primaryColor: "#EC6E9F", secondaryColor: "#9D174D", skinColor: "#F5D0B5", hairOrHeadwearColor: "#3B241A" },
  },
  {
    id: "cewek_modis",
    label: "Cewek modis",
    defaults: { primaryColor: "#2563EB", secondaryColor: "#111827", skinColor: "#F5D0B5", hairOrHeadwearColor: "#3B241A" },
  },
  {
    id: "cewek_berhijab",
    label: "Cewek berhijab",
    defaults: { primaryColor: "#7E57C2", secondaryColor: "#F48FB1", skinColor: "#F5D0B5", hairOrHeadwearColor: "#F48FB1" },
  },
  {
    id: "cewek_bercadar",
    label: "Cewek bercadar",
    defaults: { primaryColor: "#111827", secondaryColor: "#1F2937", skinColor: "#F5D0B5", hairOrHeadwearColor: "#0B0F19" },
  },
  {
    id: "stick_kurus",
    label: "Stick man kurus",
    defaults: { primaryColor: "#1E293B", secondaryColor: "#00F0FF", skinColor: "#F8FAFC", hairOrHeadwearColor: "#1E293B" },
  },
  {
    id: "stick_berisi",
    label: "Stick man berisi",
    defaults: { primaryColor: "#EA580C", secondaryColor: "#1E293B", skinColor: "#F8FAFC", hairOrHeadwearColor: "#1E293B" },
  },
  {
    id: "stick_samping",
    label: "Stick man samping",
    defaults: { primaryColor: "#F97316", secondaryColor: "#B45309", skinColor: "#FDBA74", hairOrHeadwearColor: "#1E293B" },
  },
];

const SKIN_PRESETS = [
  { label: "Cerah", hex: "#FCE3D2" },
  { label: "Kuning langsat", hex: "#F5D0B5" },
  { label: "Sawo matang", hex: "#D49B72" },
  { label: "Gelap", hex: "#8D5534" },
];

export function CharacterThumbCanvas({
  character,
  animate = false,
  pose = "wave",
  width = 96,
  height = 96,
  className = "h-12 w-12 shrink-0 rounded-xl border border-white/15 object-cover",
}: {
  character: CharacterPreset;
  animate?: boolean;
  pose?: CharacterPose;
  width?: number;
  height?: number;
  className?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    const start = performance.now();

    const drawFrame = (now: number) => {
      const t = animate ? (now - start) / 1000 : 0.35;
      ctx.clearRect(0, 0, width, height);

      const grad = ctx.createLinearGradient(0, 0, 0, height);
      grad.addColorStop(0, "#FAF6EE");
      grad.addColorStop(1, "#EFE5D4");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);

      // Subtle floor horizon band for depth
      ctx.fillStyle = "rgba(180, 160, 130, 0.16)";
      ctx.fillRect(0, height * 0.84, width, height * 0.16);

      drawFacelessCharacter(ctx, width * 0.5, height * 0.9, height * 0.8, t, character, { pose });

      if (animate) {
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    drawFrame(start);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [character, animate, pose, width, height]);

  return <canvas ref={canvasRef} width={width} height={height} className={className} />;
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
  const [demoChar, setDemoChar] = useState<CharacterPreset | null>(null);
  const [demoPose, setDemoPose] = useState<CharacterPose>("wave");
  const [builderOpen, setBuilderOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [draftName, setDraftName] = useState("Karakter saya");
  const [draftDescription, setDraftDescription] = useState("");
  const [draftArchetype, setDraftArchetype] = useState<CharacterArchetype>("cewek_bercadar");
  const [draftPrimaryColor, setDraftPrimaryColor] = useState("#111827");
  const [draftSecondaryColor, setDraftSecondaryColor] = useState("#1F2937");
  const [draftSkinColor, setDraftSkinColor] = useState("#F5D0B5");
  const [draftHeadColor, setDraftHeadColor] = useState("#0B0F19");
  const [formError, setFormError] = useState<string | null>(null);

  const allPresets = useMemo(
    () => [...BUILTIN_CHARACTERS, ...customCharacters],
    [customCharacters]
  );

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
      isCustom: true,
    }),
    [editingId, draftName, draftDescription, draftArchetype, draftPrimaryColor, draftSecondaryColor, draftSkinColor, draftHeadColor]
  );

  if (!open) return null;

  const openCreateForm = () => {
    setEditingId(null);
    setDraftName(customCharacters.length === 0 ? "Karakter saya" : `Karakter ${customCharacters.length + 1}`);
    setDraftDescription("");
    setDraftArchetype("cewek_berhijab");
    const def = ARCHETYPE_OPTIONS.find((a) => a.id === "cewek_berhijab")?.defaults;
    setDraftPrimaryColor(def?.primaryColor || "#7E57C2");
    setDraftSecondaryColor(def?.secondaryColor || "#F48FB1");
    setDraftSkinColor(def?.skinColor || "#F5D0B5");
    setDraftHeadColor(def?.hairOrHeadwearColor || "#F48FB1");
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
    setFormError(null);
    setBuilderOpen(true);
  };

  const handleArchetypeChange = (nextArch: CharacterArchetype) => {
    setDraftArchetype(nextArch);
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
      isCustom: true,
    };

    onSaveCustomCharacter(newChar);
    onSelectCharacter(newChar.id);
    setBuilderOpen(false);
    setFormError(null);
  };

  const handleSelectAndMaybeKeepOpen = (id: string) => {
    onSelectCharacter(id);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Pilihan karakter"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm sm:p-6"
      onClick={onClose}
    >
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

        {/* Live Animated Demo Stage Drawer (when ▶ Demo clicked) */}
        {demoChar && (
          <div className="border-b border-[#00f0ff]/30 bg-[#080c18] px-5 py-4 sm:px-6">
            <div className="flex flex-col items-center gap-4 sm:flex-row">
              <CharacterThumbCanvas
                character={demoChar}
                animate
                pose={demoPose}
                width={180}
                height={180}
                className="h-32 w-32 shrink-0 rounded-2xl border-2 border-[#00f0ff]/50 shadow-[0_0_24px_rgba(0,240,255,0.22)]"
              />
              <div className="min-w-0 flex-1 text-center sm:text-left">
                <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
                  <span className="rounded-md bg-[#00f0ff]/15 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#00f0ff]">
                    Demo Animasi
                  </span>
                  <h3 className="font-[var(--font-display)] text-base font-extrabold text-[#f1f5f9]">
                    {demoChar.name}
                  </h3>
                </div>
                <p className="mt-1 text-xs text-[#94a3b8]">{demoChar.description}</p>

                <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5 sm:justify-start">
                  {(
                    [
                      { id: "wave", label: "Melambai" },
                      { id: "talk", label: "Bicara" },
                      { id: "walk", label: "Berjalan" },
                      { id: "think", label: "Berpikir" },
                    ] as { id: CharacterPose; label: string }[]
                  ).map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setDemoPose(p.id)}
                      className={`rounded-lg border px-2.5 py-1 text-[11px] font-extrabold transition ${
                        demoPose === p.id
                          ? "border-[#00f0ff] bg-[#00f0ff] text-[#060913]"
                          : "border-white/15 bg-[#141c31] text-[#cbd5e1] hover:border-white/35"
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onSelectCharacter(demoChar.id);
                    setDemoChar(null);
                  }}
                  className="galore-btn rounded-xl border-[#22ff88]/60 bg-[#22ff88] px-3.5 py-2 text-xs font-extrabold text-[#060913]"
                >
                  Pakai Karakter
                </button>
                <button
                  type="button"
                  onClick={() => setDemoChar(null)}
                  className="rounded-xl border border-white/15 bg-[#141c31] px-2.5 py-2 text-xs font-bold text-[#94a3b8] hover:text-white"
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Scrollable Character List */}
        <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-4 sm:p-5">
          {/* Option 1: Tanpa karakter */}
          <div
            role="button"
            tabIndex={0}
            onClick={() => handleSelectAndMaybeKeepOpen("none")}
            onKeyDown={(e) => e.key === "Enter" && handleSelectAndMaybeKeepOpen("none")}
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
            onClick={() => handleSelectAndMaybeKeepOpen("auto")}
            onKeyDown={(e) => e.key === "Enter" && handleSelectAndMaybeKeepOpen("auto")}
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

          {/* Built-in Presets */}
          <div className="space-y-1.5 pt-1">
            {BUILTIN_CHARACTERS.map((ch) => {
              const selected = selectedCharacterId === ch.id;
              return (
                <div
                  key={ch.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => handleSelectAndMaybeKeepOpen(ch.id)}
                  onKeyDown={(e) => e.key === "Enter" && handleSelectAndMaybeKeepOpen(ch.id)}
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
                        <p className="truncate text-sm font-extrabold text-[#f1f5f9]">{ch.name}</p>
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
                      setDemoChar(ch);
                      setDemoPose("wave");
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
              <span className="text-[11px] font-semibold text-[#64748b]">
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
                      onClick={() => handleSelectAndMaybeKeepOpen(ch.id)}
                      onKeyDown={(e) => e.key === "Enter" && handleSelectAndMaybeKeepOpen(ch.id)}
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
                            <p className="truncate text-sm font-extrabold text-[#f1f5f9]">{ch.name}</p>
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
                            setDemoChar(ch);
                            setDemoPose("wave");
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
              <div className="rounded-2xl border border-[#00f0ff]/45 bg-[#080c18] p-4 space-y-4">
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
                      pose="wave"
                      width={160}
                      height={160}
                      className="h-28 w-28 rounded-2xl border border-white/20"
                    />
                    <span className="text-[10px] font-bold text-[#94a3b8]">Pratinjau Faceless</span>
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
                          onChange={(e) => handleArchetypeChange(e.target.value as CharacterArchetype)}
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

                    <div>
                      <label className="mb-1 block text-[11px] font-bold text-[#cbd5e1]">
                        Deskripsi pakaian, aksesoris & warna kulit
                      </label>
                      <textarea
                        rows={2}
                        value={draftDescription}
                        onChange={(e) => setDraftDescription(e.target.value)}
                        placeholder="contoh: cadar tali, tunik, rok plisket panjang, sandal, kulit kuning langsat"
                        className="w-full rounded-xl border border-white/15 bg-[#070912] px-3 py-2 text-xs font-semibold text-[#f1f5f9] placeholder:text-[#64748b] focus:border-[#00f0ff] focus:outline-none resize-none"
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
    </div>
  );
}

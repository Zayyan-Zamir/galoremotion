import { ChangeEvent, useEffect, useRef, useState } from "react";
import { ArrowRight, Check, FileUp, Loader2, Sparkles, Volume2, Wand2 } from "lucide-react";
import { BUILTIN_STYLES, MUSIC_OPTIONS } from "../data/presets";
import { renderMotionFrame } from "../engine/canvasRenderer";
import { renderStyleShowcasePreview } from "../engine/styleShowcasePreview";
import { MotionProject, MusicMood, SubtitleStyle, VisualStyle } from "../types/motion";
import { postJson } from "../utils/apiClient";
import { parseImportedMotionJson } from "../utils/satsetImporter";
import { MotionPreviewPlayer } from "./MotionPreviewPlayer";
import { getStyleCategories, STYLE_CATEGORIES, StyleCategory } from "./StylePickerModal";

interface StepStyleBrandProps {
  project: MotionProject;
  activeStyle: VisualStyle;
  onUpdateProject: (patch: Partial<MotionProject>) => void;
  onImportProject?: (proj: MotionProject) => void;
  trialProjectLimitReached?: boolean;
  onBack: () => void;
  onNext: () => void;
}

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
  { id: "kinetic_slam", label: "Kinetic Typography — Hentak Kata, Rotasi & Bayangan 3D" },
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
  { id: "off", label: "Tanpa Subtitle — Sembunyikan" },
];

const SFX_VOLUME_OPTIONS = [
  { label: "Pelan (35%)", value: 0.35 },
  { label: "Normal (65%)", value: 0.65 },
  { label: "Tegas (90%)", value: 0.9 },
];

function StyleMiniThumb({ style }: { style: VisualStyle }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const showcase = renderStyleShowcasePreview(ctx, 180, 260, style, 4.2);
    if (showcase.handled) return;

    const thumbIllu =
      style.id === "sobekan"
        ? "cat_box"
        : style.id === "modern3d"
          ? "chart_growth"
          : style.id === "popart"
            ? "megaphone_cta"
            : style.id === "watercolor"
              ? "heart_care"
              : style.id === "pixelrpg" || style.id === "celanime"
                ? "rocket_boost"
                : style.id === "ukiyoe" || style.id === "wayang"
                  ? "book_story"
                  : style.id === "rubberhose"
                    ? "clock_timer"
                    : style.id === "crayon"
                      ? "food_promo"
                      : style.id === "lightbox"
                        ? "cozy_bed"
                        : style.id === "sketchnote"
                          ? "money_save"
                          : style.id === "minidoc"
                            ? "chart_growth"
                            : "lightbulb_idea";

    const thumbSubtitle: SubtitleStyle =
      style.id === "sobekan"
        ? "stiker_kertas"
        : style.id === "neon_line"
          ? "neon_pill"
          : style.id === "modern3d" ||
              style.id === "popart" ||
              style.id === "crayon" ||
              style.id === "scribble3d" ||
              style.id === "futuristik"
            ? "kapsul_melayang"
            : "handwritten";

    renderMotionFrame(ctx, 180, 260, {
      scene: {
        id: "thumb",
        headline: style.name,
        narasi: "Contoh subtitle bergaya",
        visualCue: "",
        motionPreset: "kinetic_type",
        illustration2d: thumbIllu,
        sceneMood: "paper",
        statValue: "",
        statLabel: "",
        bullets: [],
        photoIndex: -1,
        durationSec: 4,
      },
      sceneIndex: 0,
      totalScenes: 3,
      progress: 0.72,
      globalTime: 1.5,
      style,
      accentColor: style.accentColor,
      brandName: "@galore",
      subtitleStyle: thumbSubtitle,
      illustration2dEnabled: true,
      loadedImages: new Map(),
      photoUrls: [],
    });
  }, [style]);

  return (
    <canvas
      ref={canvasRef}
      width={180}
      height={260}
      className="h-28 w-20 shrink-0 rounded-xl border border-white/25 object-cover"
    />
  );
}

export function StepStyleBrand({
  project,
  activeStyle,
  onUpdateProject,
  onImportProject,
  trialProjectLimitReached = false,
  onBack,
  onNext,
}: StepStyleBrandProps) {
  const [customPrompt, setCustomPrompt] = useState("");
  const [isCreatingStyle, setIsCreatingStyle] = useState(false);
  const [styleError, setStyleError] = useState<string | null>(null);
  const [isImportingJson, setIsImportingJson] = useState(false);
  const [importNotice, setImportNotice] = useState<string | null>(null);
  const [pendingImportedProject, setPendingImportedProject] = useState<MotionProject | null>(null);
  const [styleCategory, setStyleCategory] = useState<StyleCategory>("Semua");

  const allStyles = [...BUILTIN_STYLES, ...project.customStyles];
  const filteredStyles =
    styleCategory === "Semua"
      ? allStyles
      : styleCategory === "Buatan Sendiri"
        ? project.customStyles
        : allStyles.filter((s) => getStyleCategories(s).includes(styleCategory));

  const handleCreateCustomStyle = async () => {
    if (!customPrompt.trim()) {
      setStyleError("Ceritakan dulu gaya visual yang kamu mau.");
      return;
    }
    setStyleError(null);
    setIsCreatingStyle(true);
    try {
      const data = await postJson<{ style?: VisualStyle }>("/api/gemini/custom-style", {
        prompt: customPrompt,
      });
      if (!data.style) {
        throw new Error("Gagal meracik gaya custom.");
      }
      const generated: VisualStyle = {
        ...data.style,
        id: `custom-${Date.now()}`,
        isCustom: true,
      };
      onUpdateProject({
        customStyles: [generated, ...project.customStyles],
        styleId: generated.id,
        brandAccentOverride: "",
      });
      setCustomPrompt("");
    } catch (err) {
      setStyleError(err instanceof Error ? err.message : "Gagal membuat gaya custom.");
    } finally {
      setIsCreatingStyle(false);
    }
  };

  const handleImportJsonFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setStyleError(null);
    setImportNotice(null);
    setPendingImportedProject(null);
    setIsImportingJson(true);

    try {
      const raw = await file.text();
      const result = await parseImportedMotionJson(raw, file.name);
      const importedStyles = result.styles;
      const mergedCustom = [
        ...importedStyles.filter(
          (st) => !(st.pattern === "washi_sobekan" && result.kind === "project" && st.name === "Sobekan Kertas")
        ),
        ...project.customStyles,
      ];
      const targetStyleId =
        result.kind === "project" && importedStyles[0]?.name === "Sobekan Kertas"
          ? "sobekan"
          : importedStyles[0]?.id || project.styleId;

      onUpdateProject({
        customStyles: mergedCustom,
        styleId: targetStyleId,
        brandAccentOverride: "",
        ...(targetStyleId === "sobekan" ? { subtitleStyle: "stiker_kertas" } : {}),
      });

      if (result.kind === "project" && result.project) {
        setPendingImportedProject(result.project);
        setImportNotice(
          result.warning ||
            `Gaya "${importedStyles[0]?.name}" berhasil dipasang! File ini juga berisi ${result.project.scenes.length} scene animasi 2D & suara.`
        );
      } else {
        setImportNotice(`Berhasil mengimpor ${importedStyles.length} gaya visual baru dari ${file.name}.`);
      }
    } catch (err) {
      setStyleError(err instanceof Error ? err.message : "Gagal membaca file JSON.");
    } finally {
      setIsImportingJson(false);
    }
  };

  const sfxEnabled = project.sfxEnabled !== false;
  const illus2dEnabled = project.illustration2dEnabled !== false;
  const sfxVol = project.sfxVolume ?? 0.65;

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <div className="min-w-0 space-y-6">
        {/* Built-in & Custom Styles */}
        <section className="galore-card p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-[var(--font-display)] text-lg font-extrabold text-[#f1f5f9] sm:text-xl">
                01. Pilih Gaya Desain Animasi
              </h2>
              <p className="mt-1 text-sm text-[#94a3b8]">
                Klik salah satu gaya untuk langsung melihat perubahan di layar preview.
              </p>
            </div>

            <label className="galore-btn inline-flex cursor-pointer items-center gap-2 rounded-xl border-[#00f0ff]/45 bg-[#141c31] px-3.5 py-2 text-xs font-extrabold text-[#00f0ff] hover:border-[#00f0ff] whitespace-nowrap shrink-0">
              {isImportingJson ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileUp className="h-3.5 w-3.5" />}
              {isImportingJson ? "Memuat..." : "Impor Gaya / Proyek (.json)"}
              <input
                type="file"
                accept=".json,application/json"
                onChange={handleImportJsonFile}
                disabled={isImportingJson}
                className="hidden"
              />
            </label>
          </div>

          {importNotice && (
            <div className="mt-4 flex flex-col gap-2.5 rounded-2xl border border-[#22ff88]/45 bg-[#0a1f19] p-3.5 text-xs text-[#bbf7d0] sm:flex-row sm:items-center sm:justify-between">
              <span className="font-bold leading-relaxed">{importNotice}</span>
              {pendingImportedProject && (
                <button
                  type="button"
                  onClick={() => {
                    if (onImportProject && !trialProjectLimitReached) {
                      onImportProject(pendingImportedProject);
                    } else {
                      const { id: _ignoredId, ...rest } = pendingImportedProject;
                      onUpdateProject(rest);
                      onNext();
                    }
                    setPendingImportedProject(null);
                  }}
                  className="galore-btn shrink-0 rounded-xl border-[#22ff88]/60 bg-[#22ff88] px-3.5 py-1.5 text-xs font-extrabold text-[#060913]"
                >
                  Buka Scene 2D
                </button>
              )}
            </div>
          )}

          <div className="mt-4 flex flex-wrap gap-1.5">
            {STYLE_CATEGORIES.map((cat) => {
              const active = styleCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setStyleCategory(cat)}
                  className={`rounded-xl border px-3 py-1 text-xs font-extrabold transition ${
                    active
                      ? "border-[#00f0ff] bg-[#00f0ff] text-[#060913]"
                      : "border-white/15 bg-[#0a0f1e] text-[#cbd5e1] hover:border-white/35"
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          <div className="mt-4 grid gap-3.5 sm:grid-cols-2">
            {styleCategory === "Semua" && (
              <button
                type="button"
                onClick={() => onUpdateProject({ styleId: "art_director" })}
                className={`relative flex items-center gap-3.5 rounded-2xl border p-3 text-left transition ${
                  project.styleId === "art_director"
                    ? "border-[#ff6a13] bg-[#ff6a13]/15 shadow-[0_0_20px_rgba(255,106,19,0.28)] -translate-y-0.5"
                    : "border-white/15 bg-[#0a0f1e] hover:border-[#ff6a13]/60 hover:-translate-y-0.5"
                }`}
              >
                <div className="flex h-28 w-20 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#FF6A13] via-[#FF2E93] to-[#6366F1] text-white">
                  <Wand2 className="h-7 w-7" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-[var(--font-display)] text-base font-extrabold text-[#f1f5f9]">
                      Otomatis (gaya baru)
                    </span>
                    {project.styleId === "art_director" && (
                      <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#22ff88] text-[#060913]">
                        <Check className="h-3 w-3 stroke-[3]" />
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[#94a3b8]">
                    {project.artDirectorStyle?.name
                      ? `Aktif: "${project.artDirectorStyle.name}" · diracik AI Art Director`
                      : "AI Art Director meracik gaya & palet unik baru sesuai ide video."}
                  </p>
                  <span className="mt-2 inline-block rounded-md bg-[#ff6a13]/20 px-2 py-0.5 text-[10px] font-extrabold text-[#ffb085]">
                    ART DIRECTOR AI
                  </span>
                </div>
              </button>
            )}

            {filteredStyles.map((st) => {
              const selected = st.id === project.styleId;
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() =>
                    onUpdateProject({
                      styleId: st.id,
                      ...(st.id === "sobekan" && project.subtitleStyle === "karaoke_pop"
                        ? { subtitleStyle: "stiker_kertas" }
                        : {}),
                    })
                  }
                  className={`relative flex items-center gap-3.5 rounded-2xl border p-3 text-left transition ${
                    selected
                      ? "border-[#00f0ff] bg-[#00f0ff]/10 shadow-[0_0_20px_rgba(0,240,255,0.22)] -translate-y-0.5"
                      : "border-white/15 bg-[#0a0f1e] hover:border-white/35 hover:-translate-y-0.5"
                  }`}
                >
                  <StyleMiniThumb style={st} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-[var(--font-display)] text-base font-extrabold text-[#f1f5f9]">
                        {st.name}
                      </span>
                      {selected && (
                        <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#00f0ff] text-[#060913]">
                          <Check className="h-3 w-3 stroke-[3]" />
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[#94a3b8]">{st.tagline}</p>
                    <div className="mt-2 flex items-center gap-1.5">
                      <span
                        className="h-3.5 w-3.5 rounded-full border border-white/30"
                        style={{ backgroundColor: st.bgColor }}
                      />
                      <span
                        className="h-3.5 w-3.5 rounded-full border border-white/30"
                        style={{ backgroundColor: st.accentColor }}
                      />
                      <span
                        className="h-3.5 w-3.5 rounded-full border border-white/30"
                        style={{ backgroundColor: st.inkColor }}
                      />
                      {st.isCustom && <span className="ml-1 text-[11px] font-extrabold text-[#00f0ff]">Custom</span>}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Custom Style Creator */}
          <div className="mt-6 rounded-2xl border border-dashed border-[#00f0ff]/40 bg-[#0a0f1e] p-4">
            <h3 className="font-[var(--font-display)] text-lg font-extrabold text-[#f1f5f9]">
              Bikin gaya desain sendiri
            </h3>
            <p className="mt-0.5 text-xs text-[#94a3b8]">
              Tulis referensi yang kamu mau, mis. “kolase kertas hangat” atau “cyberpunk ungu neon gelap”.
            </p>
            <div className="mt-3 flex flex-col gap-2.5 sm:flex-row">
              <input
                type="text"
                value={customPrompt}
                onChange={(e) => setCustomPrompt(e.target.value)}
                placeholder="Misalnya: Cyberpunk neon cyan dan pink di latar hitam pekat..."
                className="flex-1 rounded-xl border border-white/15 bg-[#070912] px-3.5 py-2 text-sm font-medium text-[#f1f5f9] placeholder:text-[#64748b] focus:border-[#00f0ff] focus:outline-none"
              />
              <button
                type="button"
                onClick={handleCreateCustomStyle}
                disabled={isCreatingStyle}
                className="galore-btn inline-flex items-center justify-center gap-2 rounded-xl border-[#facc15]/60 bg-[#facc15] px-4 py-2 text-xs font-extrabold text-[#060913] disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                {isCreatingStyle ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                {isCreatingStyle ? "Meracik..." : "Racik Gaya"}
              </button>
            </div>
            {styleError && <p className="mt-2 text-xs font-bold text-[#ff70b5]">{styleError}</p>}
          </div>
        </section>

        {/* Branding, Ilustrasi 2D, SFX, Subtitle & Music */}
        <section className="galore-card p-5 sm:p-6">
          <h2 className="font-[var(--font-display)] text-lg font-extrabold text-[#f1f5f9] sm:text-xl">
            02. Ilustrasi 2D, SFX, Subtitle & Branding
          </h2>

          {/* Exclusive 2D & SFX Control Cards */}
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => onUpdateProject({ illustration2dEnabled: !illus2dEnabled })}
              className={`flex items-center justify-between gap-3 rounded-2xl border p-3.5 text-left transition ${
                illus2dEnabled
                  ? "border-[#00f0ff]/60 bg-[#00f0ff]/10"
                  : "border-white/15 bg-[#0a0f1e]"
              }`}
            >
              <div>
                <p className="text-xs font-extrabold text-[#f1f5f9]">Ilustrasi 2D Otomatis</p>
                <p className="mt-0.5 text-[11px] text-[#94a3b8]">
                  Menggambar karakter & objek 2D animatif di setiap scene
                </p>
              </div>
              <span
                className={`inline-flex h-6 shrink-0 items-center rounded-full px-2.5 text-[11px] font-extrabold ${
                  illus2dEnabled ? "bg-[#00f0ff] text-[#060913]" : "bg-[#141c31] text-[#94a3b8]"
                }`}
              >
                {illus2dEnabled ? "Aktif" : "Mati"}
              </span>
            </button>

            <div
              className={`flex flex-col justify-between gap-2 rounded-2xl border p-3.5 ${
                sfxEnabled ? "border-[#facc15]/55 bg-[#facc15]/10" : "border-white/15 bg-[#0a0f1e]"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Volume2 className={`h-4 w-4 ${sfxEnabled ? "text-[#facc15]" : "text-[#94a3b8]"}`} />
                  <p className="text-xs font-extrabold text-[#f1f5f9]">Efek Suara (SFX) Otomatis</p>
                </div>
                <button
                  type="button"
                  onClick={() => onUpdateProject({ sfxEnabled: !sfxEnabled })}
                  className={`inline-flex h-6 shrink-0 items-center rounded-full px-2.5 text-[11px] font-extrabold ${
                    sfxEnabled ? "bg-[#facc15] text-[#060913]" : "bg-[#141c31] text-[#94a3b8]"
                  }`}
                >
                  {sfxEnabled ? "Aktif" : "Mati"}
                </button>
              </div>

              {sfxEnabled && (
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  {SFX_VOLUME_OPTIONS.map((opt) => {
                    const active = Math.abs(sfxVol - opt.value) < 0.08;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => onUpdateProject({ sfxVolume: opt.value })}
                        className={`rounded-lg border px-2 py-1 text-[11px] font-bold transition ${
                          active
                            ? "border-[#facc15] bg-[#facc15] text-[#060913]"
                            : "border-white/15 bg-[#070912] text-[#cbd5e1] hover:border-white/35"
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            <div>
              <label htmlFor="brand-name" className="mb-1.5 block text-xs font-extrabold text-[#cbd5e1]">
                Watermark / Nama Akun
              </label>
              <input
                id="brand-name"
                type="text"
                value={project.brandName}
                onChange={(e) => onUpdateProject({ brandName: e.target.value })}
                placeholder="@galoremotion"
                className="w-full rounded-xl border border-white/15 bg-[#070912] px-3.5 py-2.5 text-sm font-semibold text-[#f1f5f9] focus:border-[#00f0ff] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="subtitle-style" className="mb-1.5 block text-xs font-extrabold text-[#cbd5e1]">
                Gaya Subtitle
              </label>
              <select
                id="subtitle-style"
                value={project.subtitleStyle}
                onChange={(e) => onUpdateProject({ subtitleStyle: e.target.value as SubtitleStyle })}
                className="w-full rounded-xl border border-white/15 bg-[#070912] px-3.5 py-2.5 text-sm font-semibold text-[#f1f5f9] focus:border-[#00f0ff] focus:outline-none"
              >
                {SUBTITLE_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <div className="mt-2.5 flex items-center gap-1.5">
                <span className="text-[11px] font-bold text-[#94a3b8]">Ukuran:</span>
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
                      className={`rounded-lg border px-2.5 py-1 text-[11px] font-extrabold transition ${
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

            <div>
              <span className="mb-2 block text-xs font-extrabold text-[#cbd5e1]">Warna Aksen Brand</span>
              <div className="flex flex-wrap items-center gap-2">
                {ACCENT_SWATCHES.map((sw) => {
                  const active = project.brandAccentOverride === sw.value;
                  return (
                    <button
                      key={sw.label}
                      type="button"
                      onClick={() => onUpdateProject({ brandAccentOverride: sw.value })}
                      title={sw.label}
                      className={`h-8 rounded-xl border px-2.5 text-xs font-extrabold transition ${
                        active
                          ? "border-[#00f0ff] bg-[#00f0ff] text-[#060913] shadow-[0_0_12px_rgba(0,240,255,0.45)]"
                          : "border-white/15 bg-[#141c31] text-[#f1f5f9] hover:border-white/35"
                      }`}
                    >
                      {sw.value ? (
                        <span className="inline-flex items-center gap-1.5">
                          <span className="h-3 w-3 rounded-full border border-black/30" style={{ backgroundColor: sw.value }} />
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

            <div>
              <label htmlFor="music-mood" className="mb-1.5 block text-xs font-extrabold text-[#cbd5e1]">
                Musik Latar
              </label>
              <select
                id="music-mood"
                value={project.musicMood}
                onChange={(e) => onUpdateProject({ musicMood: e.target.value as MusicMood })}
                className="w-full rounded-xl border border-white/15 bg-[#070912] px-3.5 py-2.5 text-sm font-semibold text-[#f1f5f9] focus:border-[#00f0ff] focus:outline-none"
              >
                {MUSIC_OPTIONS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label} — {m.desc}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="mt-6 flex items-center justify-between gap-3 border-t border-white/10 pt-5">
            <button
              type="button"
              onClick={onBack}
              className="galore-btn rounded-xl border-white/20 bg-[#141c31] px-4 py-2.5 text-sm font-extrabold text-[#f1f5f9]"
            >
              Kembali
            </button>
            <button
              type="button"
              onClick={onNext}
              className="galore-btn inline-flex items-center gap-2 rounded-xl border-[#00f0ff]/70 bg-[#00f0ff] px-5 py-2.5 text-sm font-extrabold text-[#060913] shadow-[0_0_20px_rgba(0,240,255,0.4)]"
            >
              Preview & Export
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </section>
      </div>

      {/* Live Sticky Preview */}
      <aside className="lg:sticky lg:top-24">
        <div className="galore-card p-5">
          <div className="mb-4 flex items-center justify-between">
            <span className="font-[var(--font-display)] text-base font-extrabold text-[#f1f5f9]">
              Preview Langsung
            </span>
            <span className="text-xs font-bold text-[#00f0ff]">{activeStyle.name}</span>
          </div>
          <MotionPreviewPlayer project={project} style={activeStyle} compact />
        </div>
      </aside>
    </div>
  );
}

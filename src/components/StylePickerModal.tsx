import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Sparkles, Wand2, X } from "lucide-react";
import { BUILTIN_STYLES } from "../data/presets";
import { renderMotionFrame } from "../engine/canvasRenderer";
import { ArtDirectorSpec, SubtitleStyle, VisualStyle } from "../types/motion";

export type StyleCategory =
  | "Semua"
  | "Cerita"
  | "Ceria & Energik"
  | "Rapi & Modern"
  | "Tenang & Lembut"
  | "Teknologi & Data"
  | "Gambar Tangan"
  | "Buatan Sendiri";

export const STYLE_CATEGORIES: StyleCategory[] = [
  "Semua",
  "Cerita",
  "Ceria & Energik",
  "Rapi & Modern",
  "Tenang & Lembut",
  "Teknologi & Data",
  "Gambar Tangan",
  "Buatan Sendiri",
];

export function getStyleCategories(st: VisualStyle): StyleCategory[] {
  if (st.isCustom) return ["Buatan Sendiri", "Rapi & Modern"];
  const cats: StyleCategory[] = [];
  if (["sobekan", "papercut", "ukiyoe", "wayang", "rubberhose", "celanime", "minidoc", "editorial"].includes(st.id)) {
    cats.push("Cerita");
  }
  if (["popart", "mangapop", "crayon", "pixelrpg", "retro"].includes(st.id)) {
    cats.push("Ceria & Energik");
  }
  if (["modern3d", "uiweb", "glassdark", "neobrutal", "editorial"].includes(st.id)) {
    cats.push("Rapi & Modern");
  }
  if (["watercolor", "lightbox", "oneline", "papercut"].includes(st.id)) {
    cats.push("Tenang & Lembut");
  }
  if (["futuristik", "blueprint", "uiweb", "glassdark", "pixelrpg"].includes(st.id)) {
    cats.push("Teknologi & Data");
  }
  if (["scribble3d", "crayon", "chalkboard", "sketchnote", "oneline", "watercolor"].includes(st.id)) {
    cats.push("Gambar Tangan");
  }
  return cats.length > 0 ? cats : ["Rapi & Modern"];
}

export function StyleThumbCanvas({
  style,
  width = 180,
  height = 260,
  className = "h-28 w-20 shrink-0 rounded-xl border border-white/25 object-cover",
}: {
  style: VisualStyle;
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
        : style.id === "modern3d" ||
            style.id === "popart" ||
            style.id === "crayon" ||
            style.id === "scribble3d" ||
            style.id === "futuristik"
          ? "kapsul_melayang"
          : "handwritten";

    renderMotionFrame(ctx, width, height, {
      scene: {
        id: "thumb",
        headline: style.name,
        narasi: "Contoh visual animasi",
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
  }, [style, width, height]);

  return <canvas ref={canvasRef} width={width} height={height} className={className} />;
}

interface StylePickerModalProps {
  open: boolean;
  selectedStyleId: string;
  customStyles: VisualStyle[];
  artDirectorStyle?: ArtDirectorSpec;
  onSelectStyle: (styleId: string) => void;
  onSaveArtDirectorToCustom?: () => void;
  onClose: () => void;
}

export function StylePickerModal({
  open,
  selectedStyleId,
  customStyles,
  artDirectorStyle,
  onSelectStyle,
  onSaveArtDirectorToCustom,
  onClose,
}: StylePickerModalProps) {
  const [category, setCategory] = useState<StyleCategory>("Semua");
  const allStyles = useMemo(() => [...BUILTIN_STYLES, ...customStyles], [customStyles]);

  const highlightedStyle = useMemo(
    () => allStyles.find((s) => s.id === selectedStyleId) || BUILTIN_STYLES[0],
    [allStyles, selectedStyleId]
  );

  const filteredStyles = useMemo(() => {
    if (category === "Semua") return allStyles;
    if (category === "Buatan Sendiri") return customStyles;
    return allStyles.filter((s) => getStyleCategories(s).includes(category));
  }, [allStyles, customStyles, category]);

  if (!open) return null;

  const isArtDirector = selectedStyleId === "art_director";
  const categoryCount = (cat: StyleCategory) => {
    if (cat === "Semua") return allStyles.length + 1;
    if (cat === "Buatan Sendiri") return customStyles.length;
    return allStyles.filter((s) => getStyleCategories(s).includes(cat)).length;
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Pilih gaya video"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm sm:p-6"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl border border-[#00f0ff]/35 bg-[#0c1120] shadow-[0_24px_80px_rgba(0,0,0,0.75)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b border-white/10 px-5 py-4 sm:px-6">
          <div className="flex flex-wrap items-baseline gap-2.5">
            <h2 className="font-[var(--font-display)] text-lg font-extrabold text-[#f1f5f9] sm:text-xl">
              Pilih gaya video
            </h2>
            <span className="text-xs font-semibold text-[#94a3b8]">
              {allStyles.length + 1} gaya tersedia · klik untuk pratinjau
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pilihan gaya"
            className="rounded-xl border border-white/15 bg-[#141c31] p-2 text-[#cbd5e1] transition hover:border-[#00f0ff] hover:text-[#00f0ff]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="grid min-h-0 flex-1 overflow-hidden md:grid-cols-[270px_1fr]">
          {/* Left Spotlight Preview */}
          <div className="hidden flex-col justify-between border-r border-white/10 bg-[#080c18] p-5 md:flex">
            {isArtDirector ? (
              <div className="flex flex-1 flex-col justify-center rounded-2xl bg-gradient-to-br from-[#FF6A13] via-[#FF2E93] to-[#6366F1] p-6 text-center text-white shadow-[0_12px_36px_rgba(255,46,147,0.3)]">
                <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-white/15 backdrop-blur-sm">
                  <Wand2 className="h-7 w-7 text-white" />
                </div>
                <p className="font-[var(--font-display)] text-lg font-extrabold">
                  {artDirectorStyle?.name || "Otomatis (gaya baru)"}
                </p>
                <p className="mt-2.5 text-xs leading-relaxed text-white/90">
                  {artDirectorStyle?.description ||
                    "AI Art Director merancang gaya baru yang paling cocok dengan ide videomu saat menulis narasi, di luar daftar gaya bawaan."}
                </p>
                {artDirectorStyle?.palette && (
                  <div className="mt-4 flex justify-center gap-2">
                    {artDirectorStyle.palette.map((hex) => (
                      <span
                        key={hex}
                        title={hex}
                        className="h-5 w-5 rounded-full border-2 border-white/70"
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center gap-3">
                <StyleThumbCanvas
                  style={highlightedStyle}
                  width={270}
                  height={480}
                  className="aspect-[9/16] w-full max-w-[215px] rounded-2xl border border-white/20 object-cover shadow-[0_14px_34px_rgba(0,0,0,0.5)]"
                />
                <div className="text-center">
                  <p className="font-[var(--font-display)] text-sm font-extrabold text-[#f1f5f9]">
                    {highlightedStyle.name}
                  </p>
                  <p className="mt-0.5 text-[11px] leading-snug text-[#94a3b8]">
                    {highlightedStyle.tagline}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Right Selector */}
          <div className="flex min-h-0 flex-col overflow-y-auto p-4 sm:p-6">
            {/* Art Director Info Card */}
            <div className="rounded-2xl border border-[#ff6a13]/40 bg-gradient-to-r from-[#ff6a13]/15 via-[#ff2e93]/10 to-transparent p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="inline-block rounded-md bg-[#ff6a13]/25 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#ffb085]">
                    Art Director AI
                  </span>
                  <h3 className="mt-1 font-[var(--font-display)] text-base font-extrabold text-[#f1f5f9]">
                    Otomatis (gaya baru)
                  </h3>
                </div>
                {artDirectorStyle && onSaveArtDirectorToCustom && (
                  <button
                    type="button"
                    onClick={onSaveArtDirectorToCustom}
                    className="rounded-xl border border-[#00f0ff]/45 bg-[#00f0ff]/15 px-3 py-1.5 text-xs font-extrabold text-[#00f0ff] transition hover:bg-[#00f0ff] hover:text-[#060913]"
                  >
                    + Simpan "{artDirectorStyle.name}" ke Gaya sendiri
                  </button>
                )}
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-[#cbd5e1]">
                Tiap video bisa dapat gaya rancangan baru: warna, latar, pencahayaan, dan bahasa bentuk. Setelah naskah jadi, gayanya otomatis terkunci di seluruh batch animasi dan bisa disimpan ke Gaya sendiri.
              </p>
            </div>

            {/* Category Chips */}
            <div className="mt-4 flex flex-wrap gap-1.5">
              {STYLE_CATEGORIES.map((cat) => {
                const active = category === cat;
                const count = categoryCount(cat);
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`rounded-xl border px-3 py-1.5 text-xs font-extrabold transition ${
                      active
                        ? "border-[#00f0ff] bg-[#00f0ff] text-[#060913]"
                        : "border-white/15 bg-[#141c31] text-[#cbd5e1] hover:border-white/35"
                    }`}
                  >
                    {cat} <span className="opacity-70">{count}</span>
                  </button>
                );
              })}
            </div>

            {/* Cards Grid */}
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {category === "Semua" && (
                <button
                  type="button"
                  onClick={() => onSelectStyle("art_director")}
                  className={`group relative flex flex-col overflow-hidden rounded-2xl border p-2 text-left transition ${
                    isArtDirector
                      ? "border-[#ff6a13] bg-[#ff6a13]/15 shadow-[0_0_20px_rgba(255,106,19,0.28)]"
                      : "border-white/15 bg-[#070912] hover:border-[#ff6a13]/60"
                  }`}
                >
                  <div className="relative flex aspect-[9/12] w-full items-center justify-center rounded-xl bg-gradient-to-br from-[#FF6A13] via-[#FF2E93] to-[#6366F1] text-white">
                    <Sparkles className="h-8 w-8 transition group-hover:scale-110" />
                    {isArtDirector && (
                      <span className="absolute right-2 top-2 inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#22ff88] text-[#060913]">
                        <Check className="h-3 w-3 stroke-[3]" />
                      </span>
                    )}
                  </div>
                  <span className="mt-2 truncate text-xs font-extrabold text-[#f1f5f9]">
                    Otomatis (gaya baru)
                  </span>
                </button>
              )}

              {filteredStyles.map((st) => {
                const selected = selectedStyleId === st.id;
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => onSelectStyle(st.id)}
                    className={`group relative flex flex-col overflow-hidden rounded-2xl border p-2 text-left transition ${
                      selected
                        ? "border-[#00f0ff] bg-[#00f0ff]/12 shadow-[0_0_18px_rgba(0,240,255,0.25)]"
                        : "border-white/15 bg-[#070912] hover:border-white/35"
                    }`}
                  >
                    <div className="relative aspect-[9/12] w-full overflow-hidden rounded-xl">
                      <StyleThumbCanvas
                        style={st}
                        width={180}
                        height={240}
                        className="h-full w-full object-cover"
                      />
                      {selected && (
                        <span className="absolute right-2 top-2 inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#22ff88] text-[#060913]">
                          <Check className="h-3 w-3 stroke-[3]" />
                        </span>
                      )}
                    </div>
                    <span className="mt-2 truncate text-xs font-extrabold text-[#f1f5f9]">{st.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 bg-[#080c18] px-5 py-3.5 sm:px-6">
          <div className="text-xs">
            <span className="block text-[11px] font-semibold text-[#94a3b8]">Sedang dipakai</span>
            <strong className="font-[var(--font-display)] text-sm font-extrabold text-[#f1f5f9]">
              {isArtDirector
                ? artDirectorStyle?.name
                  ? `${artDirectorStyle.name} (Art Director)`
                  : "Otomatis (gaya baru)"
                : highlightedStyle.name}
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

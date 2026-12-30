import { ChangeEvent, useEffect, useMemo, useRef, useState } from "react";
import { Check, FileUp, Loader2, Pause, Play, Sparkles, Wand2, X } from "lucide-react";
import { BUILTIN_STYLES } from "../data/presets";
import { renderMotionFrame } from "../engine/canvasRenderer";
import { hasCustomShowcasePreview, renderStyleShowcasePreview } from "../engine/styleShowcasePreview";
import { ArtDirectorSpec, Illustration2dId, MotionProject, SubtitleStyle, VisualStyle } from "../types/motion";
import { postJson } from "../utils/apiClient";
import { parseImportedMotionJson } from "../utils/satsetImporter";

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
  if (["sobekan", "papercut", "ukiyoe", "wayang", "rubberhose", "celanime", "minidoc", "editorial", "neon_line", "science_pixel", "mixed_collage", "blocky_story", "red_string", "chat_pov", "arsip_rahasia"].includes(st.id)) {
    cats.push("Cerita");
  }
  if (["popart", "mangapop", "crayon", "pixelrpg", "retro", "blocky_story", "chat_pov", "risograph"].includes(st.id)) {
    cats.push("Ceria & Energik");
  }
  if (["modern3d", "uiweb", "glassdark", "neobrutal", "editorial", "isometric_edu", "whiteboard", "risograph", "lowpoly_origami"].includes(st.id)) {
    cats.push("Rapi & Modern");
  }
  if (["watercolor", "lightbox", "oneline", "papercut", "risograph"].includes(st.id)) {
    cats.push("Tenang & Lembut");
  }
  if (["futuristik", "blueprint", "uiweb", "glassdark", "pixelrpg", "neon_line", "science_pixel", "isometric_edu", "terminal_crt", "lowpoly_origami", "whiteboard"].includes(st.id)) {
    cats.push("Teknologi & Data");
  }
  if (["scribble3d", "crayon", "chalkboard", "sketchnote", "oneline", "watercolor", "mixed_collage", "whiteboard", "red_string", "arsip_rahasia"].includes(st.id)) {
    cats.push("Gambar Tangan");
  }
  return cats.length > 0 ? cats : ["Rapi & Modern"];
}

export function StyleThumbCanvas({
  style,
  width = 180,
  height = 260,
  className = "h-28 w-20 shrink-0 rounded-xl border border-white/25 object-cover",
  animated = false,
  paused = false,
  onProgressChange,
}: {
  style: VisualStyle;
  width?: number;
  height?: number;
  className?: string;
  animated?: boolean;
  paused?: boolean;
  onProgressChange?: (pct: number) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const progressBarCbRef = useRef(onProgressChange);
  progressBarCbRef.current = onProgressChange;

  const previewConfig = useMemo(() => {
    const primaryIllu: Exclude<Illustration2dId, "auto"> =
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

    const secondaryIllu: Exclude<Illustration2dId, "auto"> =
      primaryIllu === "rocket_boost"
        ? "chart_growth"
        : primaryIllu === "lightbulb_idea"
          ? "rocket_boost"
          : primaryIllu === "cat_box"
            ? "coffee_steam"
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

    return { primaryIllu, secondaryIllu, thumbSubtitle };
  }, [style.id]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const loadedImages = new Map<string, HTMLImageElement>();
    const photoUrls: string[] = [];

    const drawAtElapsed = (elapsedSec: number) => {
      const showcase = renderStyleShowcasePreview(ctx, width, height, style, elapsedSec);
      if (showcase.handled) {
        if (animated) {
          const loopT = ((elapsedSec % showcase.durationSec) + showcase.durationSec) % showcase.durationSec;
          progressBarCbRef.current?.((loopT / showcase.durationSec) * 100);
        }
        return;
      }

      const cycleSec = 5.0;
      const loopT = ((elapsedSec % cycleSec) + cycleSec) % cycleSec;
      const beatIndex = loopT < 2.5 ? 0 : 1;
      const beatDuration = 2.5;
      const localT = beatIndex === 0 ? loopT : loopT - 2.5;
      const beatProgress = Math.max(0, Math.min(1, localT / beatDuration));

      const beat1Words = [
        { text: "Contoh", at: 0.1, end: 0.65, key: false },
        { text: "gerak", at: 0.65, end: 1.2, key: true },
        { text: "gaya", at: 1.2, end: 1.75, key: false },
        { text: style.name.split(" ")[0] || "ini", at: 1.75, end: 2.45, key: true },
      ];
      const beat2Words = [
        { text: "Visual", at: 0.1, end: 0.7, key: false },
        { text: "otomatis", at: 0.7, end: 1.4, key: true },
        { text: "siap", at: 1.4, end: 1.9, key: false },
        { text: "viral", at: 1.9, end: 2.45, key: true },
      ];

      renderMotionFrame(ctx, width, height, {
        scene: {
          id: `thumb-${beatIndex}`,
          headline: beatIndex === 0 ? style.name : "Gerak & Transisi",
          narasi:
            beatIndex === 0
              ? `Contoh gerak gaya ${style.name.split(" ")[0] || "ini"}`
              : "Visual otomatis siap viral",
          visualCue: "",
          motionPreset: beatIndex === 0 ? "kinetic_type" : "stat_counter",
          statValue: beatIndex === 1 ? "98%" : "",
          statLabel: beatIndex === 1 ? "RETENSI" : "",
          camera: beatIndex === 0 ? "push" : "pan-right",
          illustration2d:
            beatIndex === 0 ? previewConfig.primaryIllu : previewConfig.secondaryIllu,
          sceneMood: beatIndex === 0 ? "paper" : "dusk",
          bullets: [],
          photoIndex: -1,
          durationSec: beatDuration,
          wordTimings: beatIndex === 0 ? beat1Words : beat2Words,
        },
        sceneIndex: beatIndex,
        totalScenes: 2,
        progress: beatProgress,
        globalTime: elapsedSec,
        style,
        accentColor: style.accentColor,
        brandName: "@galoremotion",
        subtitleStyle: previewConfig.thumbSubtitle,
        illustration2dEnabled: true,
        loadedImages,
        photoUrls,
      });

      if (animated) {
        progressBarCbRef.current?.((loopT / cycleSec) * 100);
      }
    };

    const stillSec = hasCustomShowcasePreview(style) ? 4.2 : 1.4;

    if (!animated) {
      drawAtElapsed(stillSec);
      return;
    }

    if (paused) {
      drawAtElapsed(stillSec);
      return;
    }

    let rafId = 0;
    let startMs = performance.now();
    let lastDrawMs = 0;

    // Paint frame 0 immediately on style switch
    drawAtElapsed(0.05);

    const tick = (now: number) => {
      if (now - lastDrawMs >= 33) {
        lastDrawMs = now;
        const elapsedSec = (now - startMs) / 1000;
        drawAtElapsed(elapsedSec);
      }
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [style, width, height, animated, paused, previewConfig]);

  return <canvas ref={canvasRef} width={width} height={height} className={className} />;
}

interface StylePickerModalProps {
  open: boolean;
  selectedStyleId: string;
  customStyles: VisualStyle[];
  artDirectorStyle?: ArtDirectorSpec;
  onSelectStyle: (styleId: string) => void;
  onSaveArtDirectorToCustom?: () => void;
  onCreatedCustomStyle?: (style: VisualStyle) => void;
  onImportJsonResult?: (res: {
    styles: VisualStyle[];
    importedProject?: MotionProject;
    warning?: string;
    fileName: string;
  }) => void;
  onClose: () => void;
}

export function StylePickerModal({
  open,
  selectedStyleId,
  customStyles,
  artDirectorStyle,
  onSelectStyle,
  onSaveArtDirectorToCustom,
  onCreatedCustomStyle,
  onImportJsonResult,
  onClose,
}: StylePickerModalProps) {
  const [category, setCategory] = useState<StyleCategory>("Semua");
  const [customPrompt, setCustomPrompt] = useState("");
  const [isCreatingStyle, setIsCreatingStyle] = useState(false);
  const [isImportingJson, setIsImportingJson] = useState(false);
  const [modalNotice, setModalNotice] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [previewPaused, setPreviewPaused] = useState(false);
  const [previewProgressPct, setPreviewProgressPct] = useState(0);

  const allStyles = useMemo(() => [...BUILTIN_STYLES, ...customStyles], [customStyles]);

  const highlightedStyle = useMemo(
    () => allStyles.find((s) => s.id === selectedStyleId) || BUILTIN_STYLES[0],
    [allStyles, selectedStyleId]
  );

  useEffect(() => {
    setPreviewPaused(false);
    setPreviewProgressPct(0);
  }, [selectedStyleId, open]);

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

  const handleCreateCustomStyle = async () => {
    if (!customPrompt.trim()) {
      setModalError("Ceritakan dulu gaya visual yang kamu mau.");
      return;
    }
    setModalError(null);
    setModalNotice(null);
    setIsCreatingStyle(true);
    try {
      const data = await postJson<{ style?: VisualStyle }>("/api/gemini/custom-style", {
        prompt: customPrompt,
      });
      if (!data.style) throw new Error("Gagal meracik gaya custom.");
      const generated: VisualStyle = {
        ...data.style,
        id: `custom-${Date.now()}`,
        isCustom: true,
      };
      onCreatedCustomStyle?.(generated);
      onSelectStyle(generated.id);
      setCustomPrompt("");
      setCategory("Buatan Sendiri");
      setModalNotice(`Gaya baru "${generated.name}" berhasil dibuat dan langsung dipilih!`);
    } catch (err) {
      setModalError(err instanceof Error ? err.message : "Gagal membuat gaya custom.");
    } finally {
      setIsCreatingStyle(false);
    }
  };

  const handleImportJsonFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setModalError(null);
    setModalNotice(null);
    setIsImportingJson(true);
    try {
      const raw = await file.text();
      const result = await parseImportedMotionJson(raw, file.name);
      onImportJsonResult?.({
        styles: result.styles,
        importedProject: result.kind === "project" ? result.project : undefined,
        warning: result.warning,
        fileName: file.name,
      });
      setModalNotice(
        result.warning ||
          (result.kind === "project" && result.project
            ? `Gaya & ${result.project.scenes.length} scene dari ${file.name} siap dimuat!`
            : `Berhasil mengimpor ${result.styles.length} gaya dari ${file.name}.`)
      );
    } catch (err) {
      setModalError(err instanceof Error ? err.message : "Gagal membaca file JSON.");
    } finally {
      setIsImportingJson(false);
    }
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
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-5 py-4 sm:px-6">
          <div className="flex flex-wrap items-baseline gap-2.5">
            <h2 className="font-[var(--font-display)] text-lg font-extrabold text-[#f1f5f9] sm:text-xl">
              Pilih gaya video
            </h2>
            <span className="text-xs font-semibold text-[#94a3b8]">
              {allStyles.length + 1} gaya tersedia · klik untuk pratinjau
            </span>
          </div>
          <div className="flex items-center gap-2">
            {onImportJsonResult && (
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#00f0ff]/45 bg-[#141c31] px-3 py-1.5 text-xs font-extrabold text-[#00f0ff] transition hover:border-[#00f0ff]">
                {isImportingJson ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileUp className="h-3.5 w-3.5" />}
                {isImportingJson ? "Memuat..." : "Impor .json"}
                <input
                  type="file"
                  accept=".json,application/json"
                  onChange={handleImportJsonFile}
                  disabled={isImportingJson}
                  className="hidden"
                />
              </label>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup pilihan gaya"
              className="rounded-xl border border-white/15 bg-[#141c31] p-2 text-[#cbd5e1] transition hover:border-[#00f0ff] hover:text-[#00f0ff]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="grid min-h-0 flex-1 overflow-hidden md:grid-cols-[280px_1fr]">
          {/* Left Spotlight Video Preview (Autoplay) */}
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
                <div className="relative w-full max-w-[224px] overflow-hidden rounded-2xl border border-white/20 bg-black shadow-[0_14px_34px_rgba(0,0,0,0.55)]">
                  <StyleThumbCanvas
                    style={highlightedStyle}
                    width={315}
                    height={560}
                    animated
                    paused={previewPaused}
                    onProgressChange={setPreviewProgressPct}
                    className="aspect-[9/16] w-full object-cover"
                  />
                  {/* Live Video Indicator + Play/Pause Control */}
                  <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between bg-gradient-to-b from-black/65 via-black/25 to-transparent px-2.5 pt-2.5 pb-4">
                    <span className="inline-flex items-center gap-1 rounded-md bg-black/60 px-2 py-0.5 text-[10px] font-extrabold tracking-wide text-[#00f0ff] backdrop-blur-sm">
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          previewPaused ? "bg-[#94a3b8]" : "animate-pulse bg-[#22ff88]"
                        }`}
                      />
                      {previewPaused ? "JEDA" : "VIDEO PREVIEW"}
                    </span>
                    <button
                      type="button"
                      onClick={() => setPreviewPaused((p) => !p)}
                      title={previewPaused ? "Putar preview gaya" : "Jeda preview gaya"}
                      className="pointer-events-auto inline-flex h-6 w-6 items-center justify-center rounded-full border border-white/25 bg-black/65 text-white backdrop-blur-sm transition hover:border-[#00f0ff] hover:text-[#00f0ff]"
                    >
                      {previewPaused ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
                    </button>
                  </div>
                  {/* Autoplay Loop Progress Bar */}
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1 bg-white/15">
                    <div
                      className="h-full bg-gradient-to-r from-[#00f0ff] via-[#22ff88] to-[#ff2e93] transition-[width] duration-75"
                      style={{ width: `${Math.min(100, Math.max(0, previewProgressPct))}%` }}
                    />
                  </div>
                </div>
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

            {modalNotice && (
              <div className="mt-3 rounded-xl border border-[#22ff88]/50 bg-[#0b231b] px-3.5 py-2 text-xs font-bold text-[#bbf7d0]">
                {modalNotice}
              </div>
            )}
            {modalError && (
              <div role="alert" className="mt-3 rounded-xl border border-[#ff2e93]/55 bg-[#2a0c1d] px-3.5 py-2 text-xs font-bold text-[#ff8ac2]">
                {modalError}
              </div>
            )}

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

            {/* Inline Custom Style AI Builder */}
            {onCreatedCustomStyle && (
              <div className="mt-5 rounded-2xl border border-dashed border-[#00f0ff]/40 bg-[#080c18] p-4">
                <p className="font-[var(--font-display)] text-sm font-extrabold text-[#f1f5f9]">
                  Bikin gaya desain sendiri (AI)
                </p>
                <p className="mt-0.5 text-[11px] text-[#94a3b8]">
                  Tulis referensi bebas, mis. “kolase majalah vintage” atau “neon cyberpunk gelap”.
                </p>
                <div className="mt-2.5 flex flex-col gap-2 sm:flex-row">
                  <input
                    type="text"
                    value={customPrompt}
                    onChange={(e) => setCustomPrompt(e.target.value)}
                    placeholder="Contoh: Pastel kertas hangat dengan garis spidol tipis..."
                    className="flex-1 rounded-xl border border-white/15 bg-[#070912] px-3 py-2 text-xs font-medium text-[#f1f5f9] placeholder:text-[#64748b] focus:border-[#00f0ff] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleCreateCustomStyle}
                    disabled={isCreatingStyle}
                    className="galore-btn inline-flex items-center justify-center gap-1.5 rounded-xl border-[#facc15]/60 bg-[#facc15] px-4 py-2 text-xs font-extrabold text-[#060913] disabled:opacity-60 whitespace-nowrap shrink-0"
                  >
                    {isCreatingStyle ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                    {isCreatingStyle ? "Meracik..." : "Racik Gaya"}
                  </button>
                </div>
              </div>
            )}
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

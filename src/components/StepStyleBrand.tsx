import { useEffect, useRef, useState } from "react";
import { ArrowRight, Check, Loader2, Sparkles } from "lucide-react";
import { BUILTIN_STYLES, MUSIC_OPTIONS } from "../data/presets";
import { renderMotionFrame } from "../engine/canvasRenderer";
import { MotionProject, MusicMood, SubtitleStyle, VisualStyle } from "../types/motion";
import { postJson } from "../utils/apiClient";
import { MotionPreviewPlayer } from "./MotionPreviewPlayer";

interface StepStyleBrandProps {
  project: MotionProject;
  activeStyle: VisualStyle;
  onUpdateProject: (patch: Partial<MotionProject>) => void;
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
  { id: "karaoke_pop", label: "Karaoke Sorot Kata — Gaya TikTok & Reels" },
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

function StyleMiniThumb({ style }: { style: VisualStyle }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    renderMotionFrame(ctx, 180, 260, {
      scene: {
        id: "thumb",
        headline: style.name,
        narasi: "Contoh subtitle bergaya",
        visualCue: style.tagline,
        motionPreset: "kinetic_type",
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
      subtitleStyle: "handwritten",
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
  onBack,
  onNext,
}: StepStyleBrandProps) {
  const [customPrompt, setCustomPrompt] = useState("");
  const [isCreatingStyle, setIsCreatingStyle] = useState(false);
  const [styleError, setStyleError] = useState<string | null>(null);

  const allStyles = [...BUILTIN_STYLES, ...project.customStyles];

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

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <div className="min-w-0 space-y-6">
        {/* Built-in & Custom Styles */}
        <section className="galore-card p-5 sm:p-6">
          <h2 className="font-[var(--font-display)] text-lg font-extrabold text-[#f1f5f9] sm:text-xl">
            01. Pilih Gaya Desain Animasi
          </h2>
          <p className="mt-1 text-sm text-[#94a3b8]">
            Klik salah satu gaya untuk langsung melihat perubahan di layar preview.
          </p>

          <div className="mt-5 grid gap-3.5 sm:grid-cols-2">
            {allStyles.map((st) => {
              const selected = st.id === project.styleId;
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => onUpdateProject({ styleId: st.id })}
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
              Tulis referensi yang kamu mau, mis. “cyberpunk ungu neon gelap” atau “minimalis biru elektrik”.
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

        {/* Branding, Subtitle & Music */}
        <section className="galore-card p-5 sm:p-6">
          <h2 className="font-[var(--font-display)] text-lg font-extrabold text-[#f1f5f9] sm:text-xl">
            02. Branding, Subtitle & Musik Latar
          </h2>

          <div className="mt-4 grid gap-5 sm:grid-cols-2">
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

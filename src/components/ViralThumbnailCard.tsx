import { Download, Image as ImageIcon, Loader2, RotateCcw, Sparkles } from "lucide-react";
import { MotionProject } from "../types/motion";
import {
  GeneratedThumbnailResult,
  ThumbnailAspectMode,
  ThumbnailTemplateId,
  ViralThumbnailOptions,
} from "../utils/thumbnailGenerator";

interface ViralThumbnailCardProps {
  project: MotionProject;
  options: ViralThumbnailOptions;
  onChangeOptions: (patch: Partial<ViralThumbnailOptions>) => void;
  onResetDefaults: () => void;
  onDownload: () => void;
  thumbnailResult: GeneratedThumbnailResult | null;
  isRendering: boolean;
  isPostExport?: boolean;
}

const TEMPLATE_OPTIONS: { id: ThumbnailTemplateId; label: string }[] = [
  { id: "viral_neon", label: "Neon Punch" },
  { id: "youtube_split", label: "Headline Split" },
  { id: "cinema_poster", label: "Poster Sinema" },
];

const ASPECT_OPTIONS: { id: ThumbnailAspectMode; label: string }[] = [
  { id: "match", label: "Sesuai Video" },
  { id: "16:9", label: "16:9 YouTube" },
  { id: "9:16", label: "9:16 Shorts/TikTok" },
];

export function ViralThumbnailCard({
  project,
  options,
  onChangeOptions,
  onResetDefaults,
  onDownload,
  thumbnailResult,
  isRendering,
  isPostExport = false,
}: ViralThumbnailCardProps) {
  return (
    <div
      className={`mt-6 rounded-2xl border p-5 transition ${
        isPostExport
          ? "border-[#22ff88]/55 bg-[#0a141b] shadow-[0_0_26px_rgba(34,255,136,0.14)]"
          : "border-white/15 bg-[#0a0f1e]"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3.5">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="flex items-center gap-2 font-[var(--font-display)] text-base font-extrabold text-[#f1f5f9]">
              <ImageIcon className="h-4 w-4 text-[#00f0ff]" />
              Thumbnail Viral Siap Upload
            </h3>
            {isPostExport && (
              <span className="inline-flex items-center gap-1 rounded-lg border border-[#22ff88]/45 bg-[#22ff88]/15 px-2 py-0.5 text-[10px] font-extrabold text-[#22ff88]">
                <Sparkles className="h-3 w-3" />
                Siap Pasang!
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs text-[#94a3b8]">
            Cover high-CTR otomatis dari scene &amp; hook videomu, siap dipakai di YouTube, TikTok, dan Reels.
          </p>
        </div>

        <button
          type="button"
          onClick={onDownload}
          disabled={!thumbnailResult || isRendering}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#22ff88]/55 bg-[#22ff88] px-3.5 py-2 text-xs font-extrabold text-[#060913] shadow-[0_0_16px_rgba(34,255,136,0.3)] transition hover:brightness-110 disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          {isRendering ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
          Unduh Thumbnail (.png)
        </button>
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] md:items-start">
        {/* Live Preview Thumbnail */}
        <div className="flex flex-col items-center justify-center rounded-xl border border-white/10 bg-[#070912] p-3">
          {thumbnailResult ? (
            <div className="relative flex w-full items-center justify-center overflow-hidden rounded-lg bg-[#050814]">
              <img
                src={thumbnailResult.dataUrl}
                alt="Preview Thumbnail Viral"
                className="max-h-[300px] w-auto max-w-full rounded-lg object-contain shadow-[0_10px_28px_rgba(0,0,0,0.6)]"
              />
              {isRendering && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/45 backdrop-blur-[1px]">
                  <Loader2 className="h-6 w-6 animate-spin text-[#00f0ff]" />
                </div>
              )}
            </div>
          ) : (
            <div className="flex h-48 w-full items-center justify-center text-xs font-semibold text-[#94a3b8]">
              <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#00f0ff]" />
              Menyiapkan preview thumbnail...
            </div>
          )}

          {thumbnailResult && (
            <div className="mt-2.5 flex w-full items-center justify-between text-[11px] font-bold text-[#94a3b8]">
              <span>
                Rasio <strong className="text-[#00f0ff]">{thumbnailResult.ratio}</strong>
              </span>
              <span className="font-mono tabular-nums">
                {thumbnailResult.width} × {thumbnailResult.height} px
              </span>
            </div>
          )}
        </div>

        {/* Thumbnail Customization Controls */}
        <div className="space-y-3 text-xs">
          <div>
            <span className="mb-1.5 block text-[11px] font-extrabold text-[#cbd5e1]">Gaya Template Viral</span>
            <div className="grid grid-cols-3 gap-1.5">
              {TEMPLATE_OPTIONS.map((tpl) => {
                const active = options.template === tpl.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => onChangeOptions({ template: tpl.id })}
                    className={`rounded-xl border px-2 py-2 text-[11px] font-extrabold transition ${
                      active
                        ? "border-[#00f0ff] bg-[#00f0ff]/18 text-[#00f0ff]"
                        : "border-white/12 bg-[#070912] text-[#94a3b8] hover:border-white/30 hover:text-[#f1f5f9]"
                    }`}
                  >
                    {tpl.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label htmlFor="thumb-aspect-mode" className="mb-1 block text-[11px] font-extrabold text-[#cbd5e1]">
                Rasio Cover
              </label>
              <select
                id="thumb-aspect-mode"
                value={options.aspectMode}
                onChange={(e) => onChangeOptions({ aspectMode: e.target.value as ThumbnailAspectMode })}
                className="w-full rounded-xl border border-white/15 bg-[#070912] px-2.5 py-2 text-xs font-semibold text-[#f1f5f9] focus:border-[#00f0ff] focus:outline-none"
              >
                {ASPECT_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.id === "match" ? `Sesuai Video (${project.aspectRatio})` : opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="thumb-scene-source" className="mb-1 block text-[11px] font-extrabold text-[#cbd5e1]">
                Visual dari Scene
              </label>
              <select
                id="thumb-scene-source"
                value={options.sceneIndex}
                onChange={(e) => onChangeOptions({ sceneIndex: Number(e.target.value) || 0 })}
                className="w-full rounded-xl border border-white/15 bg-[#070912] px-2.5 py-2 text-xs font-semibold text-[#f1f5f9] focus:border-[#00f0ff] focus:outline-none"
              >
                {project.scenes.map((sc, idx) => (
                  <option key={sc.id || idx} value={idx}>
                    Scene {idx + 1}: {(sc.headline || "Scene").slice(0, 22)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="thumb-headline" className="mb-1 block text-[11px] font-extrabold text-[#cbd5e1]">
              Teks Hook Besar
            </label>
            <input
              id="thumb-headline"
              type="text"
              maxLength={70}
              value={options.headline}
              onChange={(e) => onChangeOptions({ headline: e.target.value })}
              placeholder="Contoh: RAHASIA CUAN YANG JARANG DIBAHAS!"
              className="w-full rounded-xl border border-white/15 bg-[#070912] px-3 py-2 text-xs font-bold text-[#f1f5f9] focus:border-[#00f0ff] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label htmlFor="thumb-badge" className="mb-1 block text-[11px] font-extrabold text-[#cbd5e1]">
                Badge Atas
              </label>
              <input
                id="thumb-badge"
                type="text"
                maxLength={24}
                value={options.badgeText}
                onChange={(e) => onChangeOptions({ badgeText: e.target.value })}
                placeholder="WAJIB TAHU!"
                className="w-full rounded-xl border border-white/15 bg-[#070912] px-3 py-2 text-xs font-bold text-[#ff8ac2] focus:border-[#ff2e93] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="thumb-subline" className="mb-1 block text-[11px] font-extrabold text-[#cbd5e1]">
                Sub-teks / Callout
              </label>
              <input
                id="thumb-subline"
                type="text"
                maxLength={42}
                value={options.subline}
                onChange={(e) => onChangeOptions({ subline: e.target.value })}
                placeholder="Fakta Singkat"
                className="w-full rounded-xl border border-white/15 bg-[#070912] px-3 py-2 text-xs font-semibold text-[#f1f5f9] focus:border-[#00f0ff] focus:outline-none"
              />
            </div>
          </div>

          <div className="flex items-center justify-end pt-0.5">
            <button
              type="button"
              onClick={onResetDefaults}
              className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#94a3b8] transition hover:text-[#00f0ff]"
            >
              <RotateCcw className="h-3 w-3" />
              Reset Hook Awal
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

import { useEffect, useState } from "react";
import { CheckCircle2, Copy, Crown, Download, FileText, Film, Loader2, Lock } from "lucide-react";
import { ASPECT_RATIO_DIMENSIONS, getExportDimensions } from "../data/presets";
import { exportProjectToVideo } from "../engine/audioEngine";
import { ExportResolution, MotionProject, VisualStyle } from "../types/motion";
import { MembershipTier } from "./LandingPage";
import { MotionPreviewPlayer } from "./MotionPreviewPlayer";

interface StepPreviewExportProps {
  project: MotionProject;
  activeStyle: VisualStyle;
  onBack: () => void;
  onDuplicateProject: () => void;
  tier?: MembershipTier;
  trialExportsUsed?: number;
  onExportCompleted?: () => void;
  onUpgradeToMember?: () => void;
}

export function StepPreviewExport({
  project,
  activeStyle,
  onBack,
  onDuplicateProject,
  tier = "member",
  trialExportsUsed = 0,
  onExportCompleted,
  onUpgradeToMember,
}: StepPreviewExportProps) {
  const isTrial = tier === "trial";
  const trialLimitReached = isTrial && trialExportsUsed >= 1;

  const [activeSceneIndex, setActiveSceneIndex] = useState(0);
  const [resolution, setResolution] = useState<ExportResolution>(isTrial ? "720p" : "1080p");
  const [showMemberHint, setShowMemberHint] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportStatus, setExportStatus] = useState("");
  const [exportError, setExportError] = useState<string | null>(null);
  const [exportedUrl, setExportedUrl] = useState<{ url: string; ext: string; sizeMb: string; badge: string } | null>(null);
  const [loadedImages, setLoadedImages] = useState<Map<string, HTMLImageElement>>(() => new Map());

  useEffect(() => {
    if (isTrial && resolution === "1080p") {
      setResolution("720p");
    } else if (!isTrial) {
      setShowMemberHint(false);
    }
  }, [isTrial, resolution]);

  useEffect(() => {
    const map = new Map<string, HTMLImageElement>();
    project.photos.forEach((p) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.src = p.dataUrl;
      map.set(p.dataUrl, img);
    });
    setLoadedImages(map);
  }, [project.photos]);

  const totalSec = project.scenes.reduce((acc, s) => acc + (s.durationSec || 4), 0);
  const ratioMeta = ASPECT_RATIO_DIMENSIONS[project.aspectRatio];
  const exportDims = getExportDimensions(project.aspectRatio, resolution);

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
    const lines = [
      `JUDUL: ${project.title}`,
      `TOPIK: ${project.topic}`,
      `GAYA: ${activeStyle.name} (${project.aspectRatio} · ${exportDims.badge})`,
      "",
      ...project.scenes.map(
        (sc, i) =>
          `[Scene ${i + 1} · ${sc.durationSec}s · ${sc.motionPreset}]\nJudul Layar: ${sc.headline}\nNarasi: ${sc.narasi}\n`
      ),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(project.title || "naskah-galore").toLowerCase().replace(/[^a-z0-9]+/g, "-")}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[1.2fr_390px]">
      {/* Main Studio Canvas Player */}
      <section className="galore-card min-w-0 p-4 sm:p-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-4">
          <div className="min-w-0">
            <h2 className="font-[var(--font-display)] text-lg font-extrabold text-[#f1f5f9] sm:text-xl">
              {project.title || "Preview Video"}
            </h2>
            <p className="text-xs font-semibold text-[#94a3b8]">
              {ratioMeta.label} ({exportDims.width}×{exportDims.height}) · {project.scenes.length} scene · {totalSec.toFixed(1)} detik ·{" "}
              <span className="text-[#00f0ff]">{activeStyle.name}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onBack}
            className="galore-btn rounded-xl border-white/20 bg-[#141c31] px-3.5 py-1.5 text-xs font-extrabold text-[#f1f5f9] hover:border-[#00f0ff]"
          >
            Ubah Gaya
          </button>
        </div>

        <MotionPreviewPlayer
          project={project}
          style={activeStyle}
          onActiveSceneChange={setActiveSceneIndex}
        />

        {/* Scene Strip */}
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          {project.scenes.map((sc, idx) => {
            const isActive = idx === activeSceneIndex;
            return (
              <div
                key={sc.id}
                className={`rounded-2xl border p-3.5 transition ${
                  isActive
                    ? "border-[#00f0ff] bg-[#00f0ff]/10 shadow-[0_0_16px_rgba(0,240,255,0.18)]"
                    : "border-white/10 bg-[#0a0f1e]"
                }`}
              >
                <div className="flex items-center justify-between text-xs font-extrabold text-[#f1f5f9]">
                  <span className={isActive ? "text-[#00f0ff]" : "text-[#cbd5e1]"}>Scene {idx + 1}</span>
                  <span className="font-mono text-[#94a3b8] tabular-nums">{sc.durationSec}s</span>
                </div>
                <p className="mt-1 truncate text-sm font-bold text-[#f1f5f9]">{sc.headline}</p>
                <p className="mt-0.5 line-clamp-1 font-[var(--font-hand)] text-base text-[#94a3b8]">{sc.narasi}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Export Panel */}
      <aside className="min-w-0 space-y-4">
        <div className="galore-card p-5 sm:p-6">
          <h3 className="font-[var(--font-display)] text-lg font-extrabold text-[#f1f5f9]">
            Export Video Siap Upload
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-[#94a3b8]">
            Video dirender langsung di browser beserta animasi tiap scene, subtitle, watermark, dan suara narator.
          </p>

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
                  onClick={() => {
                    onUpgradeToMember();
                    setShowMemberHint(false);
                    setResolution("1080p");
                  }}
                  className="galore-btn mt-2.5 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border-[#facc15]/60 bg-[#facc15] px-3 py-2 text-xs font-extrabold text-[#060913]"
                >
                  <Crown className="h-3.5 w-3.5" />
                  Aktifkan Paid Member Sekarang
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
            <div className="mt-4 rounded-xl border border-[#22ff88]/50 bg-[#0b1f1a] p-3.5 text-xs text-[#d1fae5]">
              <div className="flex items-center gap-2 font-extrabold text-[#22ff88]">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                Video {exportedUrl.badge} selesai ({exportedUrl.sizeMb} MB)
              </div>
              <a
                href={exportedUrl.url}
                download={`${(project.title || "galore-motion").toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${resolution}.${exportedUrl.ext}`}
                className="mt-2 inline-flex items-center gap-1.5 font-extrabold text-[#00f0ff] underline"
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
          </div>
        </div>
      </aside>
    </div>
  );
}

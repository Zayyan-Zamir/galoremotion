import { ChangeEvent, useState } from "react";
import { Crown, FileUp, Home, Loader2, Plus, Sparkles, Trash2, X } from "lucide-react";
import { MotionProject } from "../types/motion";
import { parseImportedMotionJson } from "../utils/satsetImporter";
import { MembershipTier } from "./LandingPage";

interface ProjectsDrawerProps {
  open: boolean;
  projects: MotionProject[];
  activeProjectId: string;
  onClose: () => void;
  onSelectProject: (id: string) => void;
  onCreateProject: () => void;
  onLoadPromoTemplate?: () => void;
  onImportProject?: (proj: MotionProject) => void;
  onDeleteProject: (id: string) => void;
  tier?: MembershipTier;
  trialProjectLimitReached?: boolean;
  onUpgradeToMember?: () => void;
  onGoBeranda?: () => void;
}

export function ProjectsDrawer({
  open,
  projects,
  activeProjectId,
  onClose,
  onSelectProject,
  onCreateProject,
  onLoadPromoTemplate,
  onImportProject,
  onDeleteProject,
  tier = "member",
  trialProjectLimitReached = false,
  onUpgradeToMember,
  onGoBeranda,
}: ProjectsDrawerProps) {
  const [isImporting, setIsImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);

  if (!open) return null;

  const handleImportFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !onImportProject) return;

    setImportError(null);
    setIsImporting(true);
    try {
      const raw = await file.text();
      const res = await parseImportedMotionJson(raw, file.name);
      if (res.kind !== "project" || !res.project) {
        setImportError("File ini hanya berisi gaya visual. Impor di langkah 3 (Gaya & Visual).");
        return;
      }
      onImportProject(res.project);
      onClose();
    } catch (err) {
      setImportError(err instanceof Error ? err.message : "Gagal mengimpor file JSON.");
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-sm">
      <div className="flex h-full w-full max-w-md flex-col border-l border-[#00f0ff]/35 bg-[#0b101e] p-4 shadow-[-12px_0_40px_rgba(0,240,255,0.16)] sm:p-6">
        <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-4">
          <div className="min-w-0">
            <h2 className="truncate font-[var(--font-display)] text-xl font-extrabold text-[#f1f5f9] sm:text-2xl">
              Proyek Galore Saya
            </h2>
            <p className="text-xs font-semibold text-[#94a3b8]">
              {tier === "member" ? "Paid Member Aktif · Proyek tanpa batas" : "Mode Trial · Maksimal 1 proyek"}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup daftar proyek"
            className="rounded-xl border border-white/20 bg-[#141c31] p-2 text-[#f1f5f9] transition hover:border-[#00f0ff] hover:text-[#00f0ff]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {trialProjectLimitReached ? (
          <div className="mt-4 rounded-xl border border-[#facc15]/45 bg-[#1b1608] p-3.5 text-xs text-[#fef08a]">
            <p className="font-extrabold">Batas 1 proyek baru di Mode Trial sudah tercapai.</p>
            {onUpgradeToMember && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onUpgradeToMember();
                }}
                className="galore-btn mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-xl border-[#facc15]/60 bg-[#facc15] px-4 py-2.5 text-xs font-extrabold text-[#060913]"
              >
                <Crown className="h-3.5 w-3.5" />
                Daftar / Aktivasi Member
              </button>
            )}
          </div>
        ) : (
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => {
                onCreateProject();
                onClose();
              }}
              className="galore-btn flex w-full items-center justify-center gap-2 rounded-xl border-[#00f0ff]/60 bg-[#00f0ff] px-3 py-3 text-xs font-extrabold text-[#060913] shadow-[0_0_18px_rgba(0,240,255,0.35)]"
            >
              <Plus className="h-4 w-4" />
              Proyek Baru
            </button>

            {onImportProject && (
              <label className="galore-btn flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border-white/20 bg-[#141c31] px-3 py-3 text-xs font-extrabold text-[#f1f5f9] hover:border-[#00f0ff]">
                {isImporting ? <Loader2 className="h-4 w-4 animate-spin text-[#00f0ff]" /> : <FileUp className="h-4 w-4 text-[#00f0ff]" />}
                {isImporting ? "Memuat..." : "Impor .json"}
                <input
                  type="file"
                  accept=".json,application/json"
                  onChange={handleImportFile}
                  disabled={isImporting}
                  className="hidden"
                />
              </label>
            )}
          </div>
        )}

        {onLoadPromoTemplate && (
          <button
            type="button"
            onClick={() => {
              onLoadPromoTemplate();
              onClose();
            }}
            className="galore-btn mt-2.5 flex w-full items-center justify-center gap-2 rounded-xl border-[#22ff88]/40 bg-[#061e14] px-3 py-2.5 text-xs font-extrabold text-[#22ff88] transition hover:border-[#22ff88] hover:bg-[#0b2f21] hover:shadow-[0_0_16px_rgba(34,255,136,0.22)]"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Muat Template: Promo GaloreMotion (30 dtk)
          </button>
        )}

        {importError && (
          <p className="mt-2.5 rounded-xl border border-[#ff2e93]/50 bg-[#2a0c1d] px-3 py-2 text-xs font-bold text-[#ff8ac2]">
            {importError}
          </p>
        )}

        <div className="mt-5 flex-1 space-y-3 overflow-y-auto pr-1">
          {projects.map((proj) => {
            const isActive = proj.id === activeProjectId;
            return (
              <div
                key={proj.id}
                className={`flex items-start justify-between gap-3 rounded-2xl border p-4 transition ${
                  isActive
                    ? "border-[#00f0ff] bg-[#00f0ff]/10 shadow-[0_0_20px_rgba(0,240,255,0.16)]"
                    : "border-white/10 bg-[#11182c] hover:border-white/25"
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    onSelectProject(proj.id);
                    onClose();
                  }}
                  className="min-w-0 flex-1 text-left"
                >
                  <p className="truncate font-[var(--font-display)] text-base font-extrabold text-[#f1f5f9]">
                    {proj.title || "Proyek Tanpa Judul"}
                  </p>
                  <p className="mt-1 line-clamp-2 text-xs text-[#94a3b8]">
                    {proj.topic || "Belum ada topik ditulis"}
                  </p>
                  <p className="mt-2 font-mono text-[11px] font-semibold text-[#00f0ff] tabular-nums">
                    {proj.aspectRatio} · {proj.scenes.length} scene
                  </p>
                </button>

                {projects.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onDeleteProject(proj.id)}
                    aria-label={`Hapus ${proj.title}`}
                    className="rounded-lg p-1.5 text-[#94a3b8] hover:bg-[#ff2e93]/15 hover:text-[#ff62ae]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {onGoBeranda && (
          <div className="mt-4 border-t border-white/10 pt-4">
            <button
              type="button"
              onClick={() => {
                onGoBeranda();
                onClose();
              }}
              className="galore-btn flex w-full items-center justify-center gap-2 rounded-xl border-white/20 bg-[#141c31] px-4 py-2.5 text-xs font-extrabold text-[#f1f5f9] hover:border-[#00f0ff]"
            >
              <Home className="h-4 w-4 text-[#00f0ff]" />
              Kembali ke Beranda & Demo
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

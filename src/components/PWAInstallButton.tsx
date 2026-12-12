import React, { useState } from "react";
import { Download, Smartphone, X } from "lucide-react";
import { usePWAInstall } from "../hooks/usePWAInstall";

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="galore-btn inline-flex items-center gap-1.5 rounded-xl border-[#22ff88]/50 bg-[#0d241b] px-2.5 py-1.5 text-[11px] font-extrabold text-[#bbf7d0] transition hover:bg-[#22ff88] hover:text-[#060913] whitespace-nowrap shrink-0 sm:px-3 sm:py-2 sm:text-xs"
        title="Install Galore Motion di HP Android atau Desktop"
      >
        <Download className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">Install App</span>
        <span className="sm:hidden">App</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="galore-btn inline-flex items-center gap-1.5 rounded-xl border-[#00f0ff]/40 bg-[#141c31] px-2.5 py-1.5 text-[11px] font-extrabold text-[#00f0ff] transition hover:border-[#00f0ff] whitespace-nowrap shrink-0 sm:px-3 sm:py-2 sm:text-xs"
        >
          <Smartphone className="h-3.5 w-3.5" />
          Install iOS
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
            <div className="w-full max-w-sm rounded-2xl border border-[#00f0ff]/35 bg-[#0b1120] p-6 shadow-[0_0_32px_rgba(0,240,255,0.2)]">
              <div className="flex items-start justify-between gap-3">
                <h3 className="font-[var(--font-display)] text-lg font-extrabold text-[#f1f5f9]">
                  Install Galore Motion di iPhone / iPad
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Tutup"
                  className="rounded-lg p-1 text-[#94a3b8] hover:bg-white/10 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <ol className="mt-3 space-y-2 text-xs leading-relaxed text-[#cbd5e1]">
                <li>
                  1. Ketuk tombol <strong className="text-[#00f0ff]">Share</strong> (ikon kotak panah ke atas) di toolbar Safari.
                </li>
                <li>
                  2. Gulir ke bawah lalu pilih <strong className="text-[#22ff88]">Add to Home Screen</strong> (Tambahkan ke Layar Utama).
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full rounded-xl bg-[#00f0ff] py-2 text-xs font-extrabold text-[#060913] transition hover:brightness-110"
              >
                Mengerti
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

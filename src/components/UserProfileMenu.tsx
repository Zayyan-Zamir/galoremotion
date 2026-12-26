import { FormEvent, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Crown,
  Handshake,
  Loader2,
  LogOut,
  MessageCircle,
  MessageSquarePlus,
  Rocket,
  Sparkles,
  X,
} from "lucide-react";
import { MemberSession, PaymentConfig } from "../types/membership";
import { getJson, postJson } from "../utils/apiClient";
import { MembershipTier } from "./LandingPage";

interface UserProfileMenuProps {
  displayName: string;
  email: string;
  tier: MembershipTier;
  memberSession: MemberSession | null;
  trialDaysLeft: number;
  trialExportsUsed: number;
  monthlyExportsCount: number;
  aiGeneratesToday: number;
  tokenBalance?: number;
  onOpenTokenModal?: () => void;
  onOpenAffiliateModal?: () => void;
  onUpgradeToMember: () => void;
  onGoConfirmation: () => void;
  onLogout: () => void;
}

type ActiveModal = "guide" | "updates" | "feedback" | null;

const UPDATE_HISTORY: { version: string; date: string; title: string; points: string[] }[] = [
  {
    version: "v2.5",
    date: "Des 2026",
    title: "Login Akun Trial 3 Hari & Profil Studio",
    points: [
      "Gerbang masuk Google & Email pada halaman trial (/app?trial) dengan masa aktif 3 hari.",
      "Menu profil kanan atas berisi status paket, ringkasan ekspor, panduan, riwayat update, dan feedback.",
    ],
  },
  {
    version: "v2.4",
    date: "Des 2026",
    title: "Chatterbox Voice Cloning Mono 24 kHz",
    points: [
      "Upload contoh suara otomatis dinormalisasi ke WAV mono 24 kHz dan dipangkas jeda hening awal.",
      "Tombol Putar Contoh untuk mengecek sampel suara serta koneksi langsung ke GPU Chatterbox.",
    ],
  },
  {
    version: "v2.3",
    date: "Des 2026",
    title: "Alur 4 Langkah Studio & Gaya Kustom AI",
    points: [
      "Alur studio diringkas menjadi 1. Ide, 2. Naskah, 3. Suara, dan 4. Animasi & Export.",
      "AI Art Director merancang gaya visual baru otomatis beserta ekspor/impor file gaya (.json).",
    ],
  },
  {
    version: "v2.2",
    date: "Des 2026",
    title: "Batch Animasi Scene + Perbaikan Prompt AI",
    points: [
      "Pilih jumlah scene per kirim (1–6 scene) untuk animasi JS @advanced + SFX sinkron.",
      "Panel diagnosa & salin prompt perbaikan otomatis jika kode animasi perlu direvisi.",
    ],
  },
];

function getInitials(name: string, email: string): string {
  const cleanName = name.trim();
  if (cleanName) {
    const parts = cleanName.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }
    return cleanName.slice(0, 2).toUpperCase();
  }
  const cleanEmail = email.trim();
  return cleanEmail ? cleanEmail.slice(0, 2).toUpperCase() : "GM";
}

export function UserProfileMenu({
  displayName,
  email,
  tier,
  memberSession,
  trialDaysLeft,
  trialExportsUsed,
  monthlyExportsCount,
  aiGeneratesToday,
  tokenBalance = 0,
  onOpenTokenModal,
  onOpenAffiliateModal,
  onUpgradeToMember,
  onGoConfirmation,
  onLogout,
}: UserProfileMenuProps) {
  const [open, setOpen] = useState(false);
  const [activeModal, setActiveModal] = useState<ActiveModal>(null);
  const [adminWhatsapp, setAdminWhatsapp] = useState<string>("");

  // Feedback modal state
  const [fbCategory, setFbCategory] = useState<"saran" | "bug" | "lainnya">("saran");
  const [fbMessage, setFbMessage] = useState("");
  const [fbSubmitting, setFbSubmitting] = useState(false);
  const [fbSuccess, setFbSuccess] = useState(false);
  const [fbError, setFbError] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    getJson<PaymentConfig>("/api/membership/config")
      .then((res) => {
        if (res?.payment?.adminWhatsapp) {
          setAdminWhatsapp(res.payment.adminWhatsapp);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const initials = getInitials(displayName, email);
  const cleanName = displayName.trim() || email.split("@")[0] || "Kreator";
  const statusLabel =
    tier === "member"
      ? memberSession?.planLabel || "Paket Pro"
      : `Trial 3 Hari · Sisa ${trialDaysLeft} hari`;

  const quotaLabel =
    tier === "member"
      ? typeof memberSession?.creditsRemaining === "number"
        ? `${memberSession.creditsRemaining} kredit tersisa`
        : "Unlimited 1080p"
      : `${Math.max(0, 1 - trialExportsUsed)} / 1 ekspor (720p)`;

  const waDigits = adminWhatsapp.replace(/\D/g, "");
  const waHref = waDigits
    ? `https://wa.me/${waDigits}?text=${encodeURIComponent(
        `Halo Admin Galore Motion, saya ${cleanName} (${email}) butuh bantuan terkait akun saya.`
      )}`
    : null;

  const openModal = (modal: ActiveModal) => {
    setOpen(false);
    setFbSuccess(false);
    setFbError(null);
    setActiveModal(modal);
  };

  const handleFeedbackSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFbError(null);
    const trimmed = fbMessage.trim();
    if (trimmed.length < 5) {
      setFbError("Tulis masukan atau saran minimal 5 karakter.");
      return;
    }
    setFbSubmitting(true);
    try {
      await postJson<{ ok: boolean }>("/api/feedback", {
        category: fbCategory,
        message: trimmed,
        email,
        name: cleanName,
      });
      setFbSuccess(true);
      setFbMessage("");
    } catch (err) {
      setFbError(err instanceof Error ? err.message : "Gagal mengirim feedback.");
    } finally {
      setFbSubmitting(false);
    }
  };

  return (
    <>
      <div ref={containerRef} className="relative">
        {/* Top-Right Profile Pill Button */}
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-haspopup="menu"
          className={`inline-flex items-center gap-1.5 rounded-full border px-1 py-1 text-xs font-extrabold transition min-[380px]:pr-2.5 sm:gap-2 sm:px-1.5 sm:pr-3 ${
            open
              ? "border-[#00f0ff] bg-[#141c31] text-[#f1f5f9] shadow-[0_0_16px_rgba(0,240,255,0.35)]"
              : "border-white/20 bg-[#0b1020] text-[#f1f5f9] hover:border-[#00f0ff]/70"
          }`}
        >
          <span
            className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-[var(--font-display)] text-[11px] font-black text-[#060913] shadow-sm ${
              tier === "member"
                ? "bg-gradient-to-br from-[#00f0ff] to-[#22ff88]"
                : "bg-gradient-to-br from-[#facc15] to-[#fb923c]"
            }`}
          >
            {initials}
          </span>
          <span className={`hidden min-[380px]:inline ${tier === "member" ? "text-[#00f0ff]" : "text-[#facc15]"}`}>
            {tier === "member" ? "Pro" : "Trial"}
          </span>
        </button>

        {/* Dropdown Panel */}
        {open && (
          <div
            role="menu"
            className="galore-card absolute right-0 z-50 mt-2.5 max-h-[calc(100vh-88px)] w-[310px] overflow-y-auto p-4 shadow-[0_18px_48px_rgba(0,0,0,0.75)] sm:w-[336px]"
          >
            {/* User Header */}
            <div className="flex items-center gap-3">
              <span
                className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full font-[var(--font-display)] text-sm font-black text-[#060913] ${
                  tier === "member"
                    ? "bg-gradient-to-br from-[#00f0ff] to-[#22ff88] shadow-[0_0_16px_rgba(0,240,255,0.4)]"
                    : "bg-gradient-to-br from-[#facc15] to-[#fb923c] shadow-[0_0_16px_rgba(250,204,21,0.35)]"
                }`}
              >
                {initials}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-[var(--font-display)] text-base font-extrabold text-[#f1f5f9]">
                  {cleanName}
                </p>
                <p className="truncate text-xs text-[#94a3b8]">{email || "Akun Studio"}</p>
              </div>
            </div>

            {/* Status Member / Trial Badge */}
            <div
              className={`mt-3.5 flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs font-extrabold ${
                tier === "member"
                  ? "border-[#00f0ff]/35 bg-[#081b26] text-[#00f0ff]"
                  : "border-[#facc15]/35 bg-[#1b1708] text-[#facc15]"
              }`}
            >
              <span className="inline-flex items-center gap-2 truncate">
                <span
                  className={`h-2 w-2 shrink-0 rounded-full ${
                    tier === "member"
                      ? "bg-[#22ff88] shadow-[0_0_8px_#22ff88]"
                      : "bg-[#facc15] shadow-[0_0_8px_#facc15]"
                  }`}
                />
                <span className="truncate">{statusLabel}</span>
              </span>

              {tier === "trial" && (
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    onUpgradeToMember();
                  }}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#facc15] px-2 py-0.5 text-[10px] font-extrabold text-[#060913] transition hover:brightness-110"
                >
                  <Crown className="h-3 w-3" />
                  Upgrade
                </button>
              )}
            </div>

            {/* Usage Stats */}
            <div className="mt-3.5 space-y-2 border-b border-white/10 pb-3.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#94a3b8] inline-flex items-center gap-1.5">
                  <Sparkles className="h-3 w-3 text-[#00f0ff]" />
                  Token AI Server
                </span>
                <div className="flex items-center gap-2">
                  <span className="font-mono font-bold text-[#00f0ff] tabular-nums">
                    {tokenBalance.toLocaleString("id-ID")}
                  </span>
                  {onOpenTokenModal && (
                    <button
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        onOpenTokenModal();
                      }}
                      className="rounded-md border border-[#00f0ff]/50 bg-[#00f0ff]/15 px-1.5 py-0.5 text-[10px] font-black text-[#a5f3fc] transition hover:bg-[#00f0ff] hover:text-[#060913]"
                    >
                      + Beli
                    </button>
                  )}
                </div>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#94a3b8]">Export bulan ini</span>
                <span className="font-mono font-bold text-[#f1f5f9] tabular-nums">{monthlyExportsCount}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#94a3b8]">Generate AI hari ini</span>
                <span className="font-mono font-bold text-[#f1f5f9] tabular-nums">{aiGeneratesToday}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#94a3b8]">Status kuota</span>
                <span className="font-mono font-bold text-[#22ff88] tabular-nums">{quotaLabel}</span>
              </div>
            </div>

            {/* Action Menu List */}
            <div className="mt-3.5 divide-y divide-white/10 overflow-hidden rounded-xl border border-white/15 bg-[#090e1c]">
              {onOpenTokenModal && (
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    onOpenTokenModal();
                  }}
                  className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left transition hover:bg-[#00f0ff]/10"
                >
                  <div className="flex items-center gap-3">
                    <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#00f0ff]/40 bg-[#00f0ff]/15 text-[#00f0ff]">
                      <Sparkles className="h-4 w-4" />
                    </span>
                    <div>
                      <span className="text-xs font-extrabold text-[#f1f5f9]">Beli Token AI</span>
                      <p className="text-[10px] text-[#94a3b8]">Mulai Rp15.000 · Tanpa kedaluwarsa</p>
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 text-[#00f0ff]" />
                </button>
              )}

              {onOpenAffiliateModal && (
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    onOpenAffiliateModal();
                  }}
                  className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left transition hover:bg-emerald-500/10"
                >
                  <div className="flex items-center gap-3">
                    <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-emerald-500/40 bg-emerald-500/15 text-emerald-400">
                      <Handshake className="h-4 w-4" />
                    </span>
                    <div>
                      <span className="text-xs font-extrabold text-[#f1f5f9]">Program Afiliasi</span>
                      <p className="text-[10px] text-emerald-400 font-medium">Komisi s.d 40% per closing</p>
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 text-emerald-400" />
                </button>
              )}

              <button
                type="button"
                onClick={() => openModal("guide")}
                className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left transition hover:bg-white/5"
              >
                <div className="flex items-center gap-3">
                  <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#facc15]/40 bg-[#facc15]/15 text-[#facc15]">
                    <BookOpen className="h-4 w-4" />
                  </span>
                  <span className="text-xs font-extrabold text-[#f1f5f9]">Tutorial & panduan</span>
                </div>
                <ChevronRight className="h-4 w-4 text-[#64748b]" />
              </button>

              <button
                type="button"
                onClick={() => openModal("updates")}
                className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left transition hover:bg-white/5"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#00f0ff]/40 bg-[#00f0ff]/15 text-[#00f0ff]">
                    <Rocket className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-[#f1f5f9]">Riwayat update</p>
                    <p className="truncate text-[10px] text-[#94a3b8]">Fitur baru & perbaikan</p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <span className="rounded-md bg-[#00f0ff] px-1.5 py-0.5 text-[10px] font-extrabold text-[#060913]">
                    {UPDATE_HISTORY.length} baru
                  </span>
                  <ChevronRight className="h-4 w-4 text-[#64748b]" />
                </div>
              </button>

              <button
                type="button"
                onClick={() => openModal("feedback")}
                className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left transition hover:bg-white/5"
              >
                <div className="flex items-center gap-3">
                  <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#a855f7]/45 bg-[#a855f7]/15 text-[#c084fc]">
                    <MessageSquarePlus className="h-4 w-4" />
                  </span>
                  <span className="text-xs font-extrabold text-[#f1f5f9]">Feedback & saran fitur</span>
                </div>
                <ChevronRight className="h-4 w-4 text-[#64748b]" />
              </button>

              {waHref ? (
                <a
                  href={waHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setOpen(false)}
                  className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left transition hover:bg-white/5"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#22ff88]/45 bg-[#22ff88]/15 text-[#22ff88]">
                      <MessageCircle className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-[#f1f5f9]">Chat admin</p>
                      <p className="truncate text-[10px] text-[#94a3b8]">WhatsApp {adminWhatsapp}</p>
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-[#64748b]" />
                </a>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    onGoConfirmation();
                  }}
                  className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left transition hover:bg-white/5"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#22ff88]/45 bg-[#22ff88]/15 text-[#22ff88]">
                      <MessageCircle className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-[#f1f5f9]">Chat admin / Bantuan</p>
                      <p className="truncate text-[10px] text-[#94a3b8]">Konfirmasi & layanan member</p>
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-[#64748b]" />
                </button>
              )}
            </div>

            {/* Logout */}
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onLogout();
              }}
              className="mt-3 flex w-full items-center gap-2 rounded-xl px-2 py-2 text-xs font-extrabold text-[#ff8ac2] transition hover:bg-[#ff2e93]/15"
            >
              <LogOut className="h-4 w-4" />
              <span>Keluar</span>
            </button>
          </div>
        )}
      </div>

      {/* Modals rendered via portal to avoid clipping inside header backdrop-blur */}
      {typeof document !== "undefined" && activeModal === "guide"
        ? createPortal(
            <div
              onClick={() => setActiveModal(null)}
              className="fixed inset-0 z-[70] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
              role="dialog"
              aria-modal="true"
              aria-labelledby="guide-modal-title"
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="galore-card max-h-[86vh] w-full max-w-lg overflow-y-auto p-6"
              >
                <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-3">
                  <div className="flex items-center gap-2">
                    <BookOpen className="h-5 w-5 text-[#facc15]" />
                    <h2 id="guide-modal-title" className="font-[var(--font-display)] text-lg font-extrabold text-[#f1f5f9]">
                      Tutorial & Panduan Galore Motion
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveModal(null)}
                    aria-label="Tutup panduan"
                    className="rounded-lg p-1.5 text-[#94a3b8] hover:bg-white/10 hover:text-white"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <ol className="mt-4 space-y-3 text-xs leading-relaxed text-[#cbd5e1]">
                  <li className="rounded-xl border border-white/10 bg-[#090e1c] p-3.5">
                    <p className="font-extrabold text-[#00f0ff]">1. Ide & Gaya Visual</p>
                    <p className="mt-1">
                      Tulis topik video, pilih kategori konten & durasi, lalu tentukan gaya visual (bawaan, Otomatis AI Art
                      Director, atau impor gaya kustom `.json`).
                    </p>
                  </li>
                  <li className="rounded-xl border border-white/10 bg-[#090e1c] p-3.5">
                    <p className="font-extrabold text-[#22ff88]">2. Naskah Scene</p>
                    <p className="mt-1">
                      Susun naskah otomatis lewat AI atau salin prompt ke Claude/ChatGPT/Gemini lalu tempel hasilnya.
                      Setiap scene bisa diedit teks, highlight kata, serta durasinya.
                    </p>
                  </li>
                  <li className="rounded-xl border border-white/10 bg-[#090e1c] p-3.5">
                    <p className="font-extrabold text-[#facc15]">3. Suara & Voice Cloning</p>
                    <p className="mt-1">
                      Pilih mesin Auto, Suara Cepat Gratis, atau Chatterbox Indonesia untuk meniru contoh suara (unggah
                      file audio / rekam 5–9 detik). Pakai tombol Putar Contoh sebelum generate.
                    </p>
                  </li>
                  <li className="rounded-xl border border-white/10 bg-[#090e1c] p-3.5">
                    <p className="font-extrabold text-[#ff8ac2]">4. Animasi Batch & Export MP4</p>
                    <p className="mt-1">
                      Generate animasi 2D per 1–6 scene sekaligus. Jika ada kode animasi bermasalah, klik tombol Salin Prompt
                      Perbaikan untuk revisi cepat, lalu export ke MP4.
                    </p>
                  </li>
                </ol>

                <div className="mt-5 flex justify-end">
                  <button
                    type="button"
                    onClick={() => setActiveModal(null)}
                    className="galore-btn rounded-xl border-[#00f0ff]/70 bg-[#00f0ff] px-4 py-2 text-xs font-extrabold text-[#060913]"
                  >
                    Siap Pakai Studio
                  </button>
                </div>
              </div>
            </div>,
            document.body
          )
        : null}

      {typeof document !== "undefined" && activeModal === "updates"
        ? createPortal(
            <div
              onClick={() => setActiveModal(null)}
              className="fixed inset-0 z-[70] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
              role="dialog"
              aria-modal="true"
              aria-labelledby="updates-modal-title"
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="galore-card max-h-[86vh] w-full max-w-lg overflow-y-auto p-6"
              >
                <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-3">
                  <div className="flex items-center gap-2">
                    <Rocket className="h-5 w-5 text-[#00f0ff]" />
                    <h2 id="updates-modal-title" className="font-[var(--font-display)] text-lg font-extrabold text-[#f1f5f9]">
                      Riwayat Update Galore Motion
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveModal(null)}
                    aria-label="Tutup riwayat update"
                    className="rounded-lg p-1.5 text-[#94a3b8] hover:bg-white/10 hover:text-white"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="mt-4 space-y-3">
                  {UPDATE_HISTORY.map((item) => (
                    <div key={item.version} className="rounded-xl border border-white/10 bg-[#090e1c] p-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 font-[var(--font-display)] text-sm font-extrabold text-[#00f0ff]">
                          <Sparkles className="h-3.5 w-3.5" />
                          {item.version} — {item.title}
                        </span>
                        <span className="text-[11px] font-semibold text-[#94a3b8]">{item.date}</span>
                      </div>
                      <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-[#cbd5e1]">
                        {item.points.map((pt, i) => (
                          <li key={i}>{pt}</li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
            </div>,
            document.body
          )
        : null}

      {typeof document !== "undefined" && activeModal === "feedback"
        ? createPortal(
            <div
              onClick={() => setActiveModal(null)}
              className="fixed inset-0 z-[70] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
              role="dialog"
              aria-modal="true"
              aria-labelledby="feedback-modal-title"
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="galore-card max-h-[88vh] w-full max-w-md overflow-y-auto p-6"
              >
                <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-3">
                  <div className="flex items-center gap-2">
                    <MessageSquarePlus className="h-5 w-5 text-[#c084fc]" />
                    <h2 id="feedback-modal-title" className="font-[var(--font-display)] text-lg font-extrabold text-[#f1f5f9]">
                      Feedback & Saran Fitur
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveModal(null)}
                    aria-label="Tutup feedback"
                    className="rounded-lg p-1.5 text-[#94a3b8] hover:bg-white/10 hover:text-white"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                {fbSuccess ? (
                  <div className="mt-5 space-y-4 text-center">
                    <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-[#22ff88]/50 bg-[#22ff88]/15 text-[#22ff88]">
                      <CheckCircle2 className="h-6 w-6" />
                    </div>
                    <p className="text-sm font-bold text-[#f1f5f9]">
                      Terima kasih! Masukan Anda sudah diterima tim Galore Motion.
                    </p>
                    <button
                      type="button"
                      onClick={() => setActiveModal(null)}
                      className="galore-btn rounded-xl border-[#00f0ff]/70 bg-[#00f0ff] px-5 py-2 text-xs font-extrabold text-[#060913]"
                    >
                      Tutup
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleFeedbackSubmit} className="mt-4 space-y-3.5">
                    <div>
                      <label className="mb-1.5 block text-xs font-extrabold text-[#cbd5e1]">Kategori</label>
                      <div className="grid grid-cols-3 gap-2">
                        {[
                          { id: "saran" as const, label: "Saran Fitur" },
                          { id: "bug" as const, label: "Laporkan Bug" },
                          { id: "lainnya" as const, label: "Lainnya" },
                        ].map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setFbCategory(opt.id)}
                            className={`rounded-xl border px-2.5 py-2 text-xs font-bold transition ${
                              fbCategory === opt.id
                                ? "border-[#00f0ff] bg-[#00f0ff]/15 text-[#00f0ff]"
                                : "border-white/15 bg-[#070912] text-[#94a3b8] hover:text-white"
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label htmlFor="fb-message" className="mb-1.5 block text-xs font-extrabold text-[#cbd5e1]">
                        Pesan Anda
                      </label>
                      <textarea
                        id="fb-message"
                        rows={4}
                        value={fbMessage}
                        onChange={(e) => setFbMessage(e.target.value)}
                        placeholder="Tulis fitur yang diinginkan, kendala export/suara, atau ide perbaikan..."
                        className="w-full rounded-xl border border-white/15 bg-[#070912] px-3.5 py-2.5 text-xs text-[#f1f5f9] placeholder:text-[#64748b] focus:border-[#00f0ff] focus:outline-none"
                      />
                    </div>

                    {fbError && (
                      <p role="alert" className="text-xs font-bold text-[#ff8ac2]">
                        {fbError}
                      </p>
                    )}

                    <div className="flex justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setActiveModal(null)}
                        className="rounded-xl border border-white/15 bg-[#141c31] px-4 py-2 text-xs font-bold text-[#cbd5e1]"
                      >
                        Batal
                      </button>
                      <button
                        type="submit"
                        disabled={fbSubmitting}
                        className="galore-btn inline-flex items-center gap-1.5 rounded-xl border-[#00f0ff]/70 bg-[#00f0ff] px-4 py-2 text-xs font-extrabold text-[#060913] disabled:opacity-60"
                      >
                        {fbSubmitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                        <span>Kirim Masukan</span>
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </div>,
            document.body
          )
        : null}
    </>
  );
}

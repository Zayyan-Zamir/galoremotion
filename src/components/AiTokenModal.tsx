import { useState } from "react";
import { createPortal } from "react-dom";
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Eye,
  History,
  Info,
  Loader2,
  Sparkles,
  Wallet,
  X,
} from "lucide-react";
import { ConfirmationPrefill } from "./ConfirmationPage";
import { AI_TOKEN_PACKAGES, AiTokenPackage } from "../types/tokens";
import { useAiTokenBalance } from "../utils/tokenStorage";
import { postJson } from "../utils/apiClient";
import { MembershipOrderSummary } from "../types/membership";

interface AiTokenModalProps {
  open: boolean;
  onClose: () => void;
  email?: string;
  fullName?: string;
  whatsapp?: string;
  onGoConfirmation: (prefill: ConfirmationPrefill) => void;
}

function formatRupiah(num: number): string {
  return `Rp${num.toLocaleString("id-ID")}`;
}

function formatDate(ts: number): string {
  const d = new Date(ts);
  return d.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function AiTokenModal({
  open,
  onClose,
  email = "",
  fullName = "",
  whatsapp = "",
  onGoConfirmation,
}: AiTokenModalProps) {
  const { balance, history } = useAiTokenBalance(email);
  const [activeTab, setActiveTab] = useState<"isi" | "riwayat">("isi");
  const [showComparison, setShowComparison] = useState(false);
  const [loadingPackageId, setLoadingPackageId] = useState<string | null>(null);
  const [orderError, setOrderError] = useState<string | null>(null);

  // Email prompt state for guests without email yet
  const [customEmail, setCustomEmail] = useState(email);
  const [customName, setCustomName] = useState(fullName);
  const [customWa, setCustomWa] = useState(whatsapp);

  if (!open) return null;

  const effectiveEmail = (email || customEmail).trim();
  const effectiveName = (fullName || customName).trim() || "Kreator Galore";
  const effectiveWa = (whatsapp || customWa).trim() || "081234567890";

  const handleSelectPackage = async (pkg: AiTokenPackage) => {
    setOrderError(null);
    setLoadingPackageId(pkg.id);

    try {
      // Register token order to get unique transfer code
      const data = await postJson<{ order: MembershipOrderSummary }>("/api/membership/register", {
        fullName: effectiveName,
        email: effectiveEmail || "kreator@galoremotion.xyz",
        whatsapp: effectiveWa,
        planId: pkg.id,
      });

      const order = data.order;
      onClose();
      onGoConfirmation({
        orderCode: order.orderCode,
        fullName: order.fullName,
        email: order.email,
        whatsapp: order.whatsapp,
        amountPaid: order.exactAmount,
        planLabel: order.planLabel || pkg.name,
      });
    } catch {
      // Fallback: direct manual prefill with generated code if offline or error
      const randomCode = Math.floor(100 + Math.random() * 899);
      const exactAmount = pkg.price + randomCode;
      const fallbackOrderCode = `TOK-${Date.now().toString().slice(-6)}`;
      onClose();
      onGoConfirmation({
        orderCode: fallbackOrderCode,
        fullName: effectiveName,
        email: effectiveEmail || "kreator@galoremotion.xyz",
        whatsapp: effectiveWa,
        amountPaid: exactAmount,
        planLabel: pkg.name,
      });
    } finally {
      setLoadingPackageId(null);
    }
  };

  return createPortal(
    <div
      onClick={onClose}
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/80 p-3 sm:p-4 backdrop-blur-sm overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="token-modal-title"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative my-auto w-full max-w-[480px] overflow-hidden rounded-[24px] border border-[#00f0ff]/40 bg-[#090e1c] shadow-[0_20px_60px_rgba(0,0,0,0.9),0_0_35px_rgba(0,240,255,0.22)]"
      >
        {/* Top Neon Header Banner */}
        <div className="relative border-b border-[#00f0ff]/30 bg-gradient-to-r from-[#071f38] via-[#0b2d4f] to-[#062438] p-5 text-white">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[#00f0ff]/50 bg-gradient-to-br from-[#00f0ff] to-[#22ff88] text-[#060913] shadow-[0_0_18px_rgba(0,240,255,0.45)]">
                <Sparkles className="h-6 w-6" />
              </span>
              <div>
                <p className="text-xs font-bold text-[#a5f3fc]">Token AI Server</p>
                <p id="token-modal-title" className="font-[var(--font-display)] text-2xl font-black text-[#f1f5f9] tabular-nums">
                  {balance.toLocaleString("id-ID")} <span className="text-base font-bold text-[#00f0ff]">token</span>
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup modal token"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white transition hover:border-[#00f0ff] hover:bg-[#00f0ff]/20 hover:text-[#00f0ff]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Tab Switcher: Isi Token AI vs Riwayat */}
        <div className="p-4 sm:p-5">
          <div className="grid grid-cols-2 rounded-2xl border border-white/12 bg-[#070912] p-1 text-center font-[var(--font-display)] text-sm font-extrabold">
            <button
              type="button"
              onClick={() => setActiveTab("isi")}
              className={`flex items-center justify-center gap-2 rounded-xl py-2 transition ${
                activeTab === "isi"
                  ? "border border-[#00f0ff]/40 bg-[#121f36] text-[#00f0ff] shadow-[0_0_12px_rgba(0,240,255,0.2)]"
                  : "text-[#94a3b8] hover:text-[#f1f5f9]"
              }`}
            >
              <Wallet className="h-4 w-4 text-[#00f0ff]" />
              Isi Token AI
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("riwayat")}
              className={`flex items-center justify-center gap-2 rounded-xl py-2 transition ${
                activeTab === "riwayat"
                  ? "border border-[#00f0ff]/40 bg-[#121f36] text-[#00f0ff] shadow-[0_0_12px_rgba(0,240,255,0.2)]"
                  : "text-[#94a3b8] hover:text-[#f1f5f9]"
              }`}
            >
              <History className="h-4 w-4 text-[#22ff88]" />
              Riwayat ({history.length})
            </button>
          </div>

          {activeTab === "isi" && (
            <div className="mt-4 space-y-4">
              {/* Informative Blue Callout Box */}
              <div className="rounded-2xl border border-[#00f0ff]/30 bg-[#08182b] p-3.5 text-xs leading-relaxed text-[#bae6fd]">
                <p>
                  <strong className="text-[#00f0ff]">Langgananmu tetap berlaku penuh.</strong> Token AI digunakan untuk{" "}
                  <strong>Suara ElevenLabs Pro</strong> &amp; <strong>Generate Otomatis di server</strong> (animasi JS{" "}
                  <code>@advanced</code> per scene, visual AI otomatis). Cara biasa (
                  <span className="text-[#22ff88]">salin prompt ke AI atau suara Gratis / Chatterbox</span>) tetap gratis.
                </p>
              </div>

              {/* Expandable Comparison Link */}
              <div>
                <button
                  type="button"
                  onClick={() => setShowComparison((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#00f0ff] hover:text-[#67e8f9] hover:underline"
                >
                  <Eye className="h-3.5 w-3.5" />
                  <span>Lihat perbandingan hasil Standar vs High</span>
                  {showComparison ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                </button>

                {showComparison && (
                  <div className="mt-2.5 space-y-2 rounded-2xl border border-white/10 bg-[#070912] p-3.5 text-xs">
                    <div className="rounded-xl border border-white/10 bg-[#101728] p-2.5">
                      <p className="font-extrabold text-[#00f0ff]">
                        Standar (±300 token / video 1 menit)
                      </p>
                      <p className="mt-1 text-[11px] leading-relaxed text-[#94a3b8]">
                        Layout grafis kinetik 2D bersih, tipografi dinamis, kartu sorot, dan subtitle karaoke instan.
                      </p>
                    </div>
                    <div className="rounded-xl border border-[#00f0ff]/35 bg-[#081b2e] p-2.5">
                      <p className="font-extrabold text-[#22ff88]">
                        High (±1.500 token / video 1 menit)
                      </p>
                      <p className="mt-1 text-[11px] leading-relaxed text-[#cbd5e1]">
                        Animasi kode <code>@advanced</code> kustom per scene, karakter faceless 116 pose, transisi layered visual, dan efek gerak mendalam.
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* Guest / Account Email Reminder */}
              {!email && (
                <div className="rounded-2xl border border-white/15 bg-[#070912] p-3">
                  <label className="mb-1 block text-[11px] font-bold text-[#cbd5e1]">
                    Email Akun untuk Pengisian Token:
                  </label>
                  <input
                    type="email"
                    value={customEmail}
                    onChange={(e) => setCustomEmail(e.target.value)}
                    placeholder="nama@email.com"
                    className="w-full rounded-xl border border-white/15 bg-[#0a0f1e] px-3 py-1.5 text-xs font-semibold text-[#f1f5f9] focus:border-[#00f0ff] focus:outline-none"
                  />
                </div>
              )}

              {orderError && (
                <p role="alert" className="text-xs font-bold text-[#ff8ac2]">
                  {orderError}
                </p>
              )}

              {/* 5 Token Package Cards */}
              <div className="space-y-2.5">
                {AI_TOKEN_PACKAGES.map((pkg) => {
                  const isLoading = loadingPackageId === pkg.id;
                  return (
                    <div
                      key={pkg.id}
                      className={`relative flex items-center justify-between gap-3 rounded-2xl border p-3.5 transition ${
                        pkg.popular
                          ? "border-2 border-[#00f0ff] bg-gradient-to-br from-[#0d1e38] to-[#09152b] shadow-[0_0_22px_rgba(0,240,255,0.25)]"
                          : "border-white/15 bg-[#0a0f1e] hover:border-[#00f0ff]/40 hover:bg-[#0c1426]"
                      }`}
                    >
                      {pkg.popular && (
                        <span className="absolute -top-2.5 right-4 rounded-full bg-gradient-to-r from-[#00f0ff] to-[#22ff88] px-2.5 py-0.5 font-[var(--font-display)] text-[10px] font-black text-[#060913] shadow-[0_0_12px_rgba(0,240,255,0.5)]">
                          Paling laris
                        </span>
                      )}

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-[var(--font-display)] text-xs font-extrabold text-[#f1f5f9]">
                            {pkg.name}
                          </span>
                          {pkg.tagline && (
                            <span className="text-[11px] font-black text-[#00f0ff]">
                              {pkg.tagline}
                            </span>
                          )}
                        </div>

                        <div className="mt-0.5 flex flex-wrap items-baseline gap-1.5">
                          <span className="font-[var(--font-display)] text-lg font-black text-[#f1f5f9] tabular-nums">
                            {pkg.tokens.toLocaleString("id-ID")}
                          </span>
                          <span className="text-xs font-bold text-[#94a3b8]">token</span>
                          {pkg.bonusTokens && (
                            <span className="rounded-md border border-[#22ff88]/30 bg-[#22ff88]/15 px-1.5 py-0.5 text-[11px] font-extrabold text-[#22ff88]">
                              +{pkg.bonusTokens.toLocaleString("id-ID")} token bonus
                            </span>
                          )}
                        </div>

                        <p className="mt-1 text-[11px] text-[#94a3b8]">
                          {pkg.estimateLabel}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleSelectPackage(pkg)}
                        disabled={isLoading}
                        className={`galore-btn inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 font-[var(--font-display)] text-sm font-black transition hover:brightness-110 disabled:opacity-50 ${
                          pkg.popular
                            ? "border border-[#00f0ff]/90 bg-gradient-to-r from-[#00f0ff] via-[#22ff88] to-[#00f0ff] text-[#060913] shadow-[0_0_18px_rgba(0,240,255,0.45)] hover:shadow-[0_0_25px_rgba(0,240,255,0.6)]"
                            : "border border-[#00f0ff]/70 bg-[#00f0ff] text-[#060913] shadow-[0_0_14px_rgba(0,240,255,0.3)]"
                        }`}
                      >
                        {isLoading ? (
                          <Loader2 className="h-4 w-4 animate-spin text-[#060913]" />
                        ) : (
                          formatRupiah(pkg.price)
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>

              {/* Bottom Notice about Payment Confirmation */}
              <div className="pt-2 text-[11px] leading-relaxed text-[#94a3b8]">
                Bayar via <strong className="text-[#f1f5f9]">Konfirmasi Bayar</strong> pakai email akunmu{" "}
                <strong className="text-[#00f0ff]">{effectiveEmail || "email akun"}</strong> supaya Token AI langsung
                diverifikasi dan masuk ke saldo studio.
              </div>
            </div>
          )}

          {activeTab === "riwayat" && (
            <div className="mt-4 space-y-3">
              {history.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-white/20 bg-[#0a0f1e] p-8 text-center">
                  <Clock className="mx-auto h-8 w-8 text-[#94a3b8]/50" />
                  <p className="mt-2 font-[var(--font-display)] text-sm font-extrabold text-[#f1f5f9]">
                    Belum ada riwayat transaksi token
                  </p>
                  <p className="mt-1 text-xs text-[#94a3b8]">
                    Token yang kamu isi dan gunakan untuk generate otomatis akan tercatat di sini.
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveTab("isi")}
                    className="galore-btn mt-4 inline-flex items-center gap-1.5 rounded-xl border-[#00f0ff]/70 bg-[#00f0ff] px-4 py-2 text-xs font-black text-[#060913] shadow-[0_0_14px_rgba(0,240,255,0.35)]"
                  >
                    <span>Isi Token AI Sekarang</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : (
                <div className="max-h-[340px] space-y-2 overflow-y-auto pr-1">
                  {history.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0a0f1e] p-3 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-bold text-[#f1f5f9]">{item.description}</p>
                        <p className="text-[10px] text-[#94a3b8]">{formatDate(item.timestamp)}</p>
                      </div>

                      <div className="shrink-0 text-right">
                        <span
                          className={`font-mono text-xs font-black tabular-nums ${
                            item.type === "topup" ? "text-[#22ff88]" : "text-[#ff8ac2]"
                          }`}
                        >
                          {item.type === "topup" ? "+" : "-"}
                          {item.amount.toLocaleString("id-ID")}
                        </span>
                        <p className="text-[10px] text-[#94a3b8] tabular-nums">
                          Sisa: {item.balanceAfter.toLocaleString("id-ID")}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}

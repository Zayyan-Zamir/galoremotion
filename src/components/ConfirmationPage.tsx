import { useEffect, useState } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Crown,
  ExternalLink,
  KeyRound,
  Loader2,
  MessageCircle,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import {
  MemberSession,
  MembershipOrderSummary,
  PaymentConfig,
} from "../types/membership";
import { getJson, postJson } from "../utils/apiClient";
import { syncAiTokensFromServer } from "../utils/tokenStorage";

export interface ConfirmationPrefill {
  orderCode?: string;
  email?: string;
  whatsapp?: string;
  fullName?: string;
  amountPaid?: number;
  planLabel?: string;
}

interface ConfirmationPageProps {
  prefill?: ConfirmationPrefill | null;
  onBackBeranda: () => void;
  onOpenRegisterModal: () => void;
  onMemberActivated: (session: MemberSession) => void;
}

function formatRupiah(value: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(value);
}

const STATUS_META: Record<
  MembershipOrderSummary["status"],
  { label: string; colorClass: string; desc: string }
> = {
  awaiting_payment: {
    label: "Menunggu Pembayaran",
    colorClass: "border-[#facc15]/45 bg-[#1b1608] text-[#fef08a]",
    desc: "Silakan lakukan transfer lalu kirim konfirmasi melalui form di halaman ini.",
  },
  pending_verification: {
    label: "Menunggu Verifikasi Admin",
    colorClass: "border-[#00f0ff]/45 bg-[#091826] text-[#a5f3fc]",
    desc: "Bukti konfirmasi sudah kami terima dan sedang diperiksa oleh admin.",
  },
  active: {
    label: "Paid Member Aktif",
    colorClass: "border-[#22ff88]/50 bg-[#091f17] text-[#bbf7d0]",
    desc: "Pembayaran terverifikasi. Gunakan Kode Akses Member yang dikirim admin di panel Aktivasi Member.",
  },
  rejected: {
    label: "Konfirmasi Ditolak",
    colorClass: "border-[#ff2e93]/55 bg-[#2a0c1d] text-[#ff8ac2]",
    desc: "Silakan unggah ulang bukti transfer yang valid atau hubungi admin.",
  },
};

export function ConfirmationPage({
  prefill,
  onBackBeranda,
  onOpenRegisterModal,
  onMemberActivated,
}: ConfirmationPageProps) {
  const todayIso = new Date().toISOString().slice(0, 10);

  const [config, setConfig] = useState<PaymentConfig | null>(null);
  const [orderCode, setOrderCode] = useState(prefill?.orderCode || "");
  const [senderName, setSenderName] = useState(prefill?.fullName || "");
  const [email, setEmail] = useState(prefill?.email || "");
  const [whatsapp, setWhatsapp] = useState(prefill?.whatsapp || "");
  const [paymentMethod, setPaymentMethod] = useState("Transfer Bank BCA");
  const [amountPaid, setAmountPaid] = useState(
    prefill?.amountPaid ? String(prefill.amountPaid) : "39000"
  );
  const [transferDate, setTransferDate] = useState(todayIso);
  const [notes, setNotes] = useState("");
  const [proofDataUrl, setProofDataUrl] = useState("");
  const [proofFileName, setProofFileName] = useState("");

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<MembershipOrderSummary | null>(null);

  // Status Lookup
  const [statusQuery, setStatusQuery] = useState(prefill?.orderCode || prefill?.email || "");
  const [isCheckingStatus, setIsCheckingStatus] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [checkedOrder, setCheckedOrder] = useState<MembershipOrderSummary | null>(null);

  // Member Activation (Email-only)
  const [actEmail, setActEmail] = useState(prefill?.email || "");
  const [isActivating, setIsActivating] = useState(false);
  const [actError, setActError] = useState<string | null>(null);

  useEffect(() => {
    getJson<PaymentConfig>("/api/membership/config")
      .then((res) => {
        setConfig(res);
        if (res.payment.bankName) {
          setPaymentMethod(`Transfer ${res.payment.bankName}`);
        }
      })
      .catch(() => {
        // fallback handled cleanly
      });
  }, []);

  useEffect(() => {
    if (!prefill) return;
    if (prefill.orderCode) {
      setOrderCode(prefill.orderCode);
      setStatusQuery(prefill.orderCode);
    }
    if (prefill.email) {
      setEmail(prefill.email);
      setActEmail(prefill.email);
    }
    if (prefill.fullName) setSenderName(prefill.fullName);
    if (prefill.whatsapp) setWhatsapp(prefill.whatsapp);
    if (prefill.amountPaid) setAmountPaid(String(prefill.amountPaid));
  }, [prefill]);

  const handleProofSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      setSubmitError("Format bukti transfer harus JPG, PNG, atau WebP.");
      return;
    }
    if (file.size > 2.5 * 1024 * 1024) {
      setSubmitError("Ukuran gambar bukti transfer maksimal 2,5 MB.");
      return;
    }
    setSubmitError(null);
    setProofFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setProofDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleConfirmSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    setIsSubmitting(true);
    try {
      const data = await postJson<{ order: MembershipOrderSummary }>("/api/membership/confirm", {
        orderCode,
        email,
        senderName,
        whatsapp,
        paymentMethod,
        amountPaid: Number(amountPaid),
        transferDate,
        proofDataUrl,
        notes,
      });
      setConfirmedOrder(data.order);
      setCheckedOrder(data.order);
      setStatusQuery(data.order.orderCode);
      setActEmail(data.order.email);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Gagal mengirim konfirmasi pembayaran.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleStatusLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusError(null);
    setIsCheckingStatus(true);
    try {
      const data = await postJson<{ order: MembershipOrderSummary }>("/api/membership/status", {
        query: statusQuery,
      });
      setCheckedOrder(data.order);
      if (data.order.status === "active" && data.order.tokensGranted) {
        void syncAiTokensFromServer(data.order.email);
      }
    } catch (err) {
      setCheckedOrder(null);
      setStatusError(err instanceof Error ? err.message : "Order tidak ditemukan.");
    } finally {
      setIsCheckingStatus(false);
    }
  };

  const handleActivateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setActError(null);
    setIsActivating(true);
    try {
      const data = await postJson<{ active: boolean; member: MemberSession }>(
        "/api/membership/activate",
        {
          email: actEmail,
        }
      );
      if (data.active && data.member) {
        await syncAiTokensFromServer(data.member.email);
        onMemberActivated(data.member);
      }
    } catch (err) {
      setActError(err instanceof Error ? err.message : "Gagal memeriksa status Member.");
    } finally {
      setIsActivating(false);
    }
  };

  const waHref =
    config?.payment.adminWhatsapp && confirmedOrder
      ? `https://wa.me/${config.payment.adminWhatsapp}?text=${encodeURIComponent(
          `Halo Admin Galore Motion, saya sudah konfirmasi pembayaran Paid Member.\nKode Order: ${confirmedOrder.orderCode}\nEmail: ${confirmedOrder.email}\nPengirim: ${confirmedOrder.senderName || senderName}\nNominal: ${formatRupiah(confirmedOrder.amountPaid || Number(amountPaid))}`
        )}`
      : null;

  return (
    <div className="space-y-8 pb-8">
      {/* Header / Breadcrumb */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBackBeranda}
          className="inline-flex items-center gap-2 text-xs font-extrabold text-[#94a3b8] transition hover:text-[#00f0ff]"
        >
          <ArrowLeft className="h-4 w-4" />
          Kembali ke Beranda
        </button>

        <button
          type="button"
          onClick={onOpenRegisterModal}
          className="galore-btn inline-flex items-center gap-2 rounded-xl border-white/20 bg-[#141c31] px-4 py-2 text-xs font-extrabold text-[#f1f5f9] hover:border-[#00f0ff]"
        >
          <Crown className="h-3.5 w-3.5 text-[#facc15]" />
          Belum Daftar? Buat Order Baru
        </button>
      </div>

      {/* Title Block */}
      <section className="max-w-2xl space-y-2">
        <p className="text-[11px] font-extrabold tracking-wide text-[#00f0ff] sm:text-xs">
          Status Pembayaran Otomatis · Fintar
        </p>
        <h1 className="font-[var(--font-display)] text-2xl font-extrabold text-[#f1f5f9] sm:text-3xl [text-wrap:balance]">
          Pembayaran Otomatis via Fintar
        </h1>
        <p className="text-xs leading-relaxed text-[#94a3b8] sm:text-sm">
          Pembayaran manual (transfer rekening & upload bukti) sudah dinonaktifkan. Semua pembelian paket Member dan Isi
          Token diproses otomatis melalui <strong className="text-[#f1f5f9]">Fintar</strong> (QRIS, Virtual Account, &
          E-Wallet) dan langsung aktif begitu terbayar.
        </p>
      </section>

      <div className="grid items-start gap-6 lg:grid-cols-[1.2fr_0.8fr]">
        {/* Left: Fintar automated payment notice */}
        <section className="galore-card min-w-0 space-y-5 p-5 sm:p-7">
          <div className="flex items-start gap-3 rounded-2xl border border-[#22ff88]/45 bg-[#081d18] p-4">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#22ff88]" />
            <div className="min-w-0 space-y-1 text-xs">
              <p className="font-[var(--font-display)] text-base font-extrabold text-[#22ff88]">
                Aktivasi Otomatis Tanpa Konfirmasi Manual
              </p>
              <p className="leading-relaxed text-[#d1fae5]">
                Buat order langsung dari menu <strong className="text-white">Daftar Member</strong> atau{" "}
                <strong className="text-white">Isi Token</strong>. Setelah Anda menyelesaikan pembayaran di halaman
                Fintar, akses Anda otomatis aktif dalam beberapa detik tanpa perlu upload bukti transfer.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onOpenRegisterModal}
              className="galore-btn inline-flex items-center justify-center gap-2 rounded-xl border-[#00f0ff]/75 bg-[#00f0ff] px-5 py-3 text-sm font-extrabold text-[#060913] shadow-[0_0_20px_rgba(0,240,255,0.35)]"
            >
              <Crown className="h-4 w-4" />
              Bayar Otomatis via Fintar
            </button>
          </div>
        </section>

        {/* Right: Status Check + Member Pass Activation */}
        <aside className="min-w-0 space-y-5">
          {/* Card 1: Status Lookup */}
          <div className="galore-card p-5">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-[#facc15]" />
              <h2 className="font-[var(--font-display)] text-base font-extrabold text-[#f1f5f9]">
                Cek Status Pembayaran
              </h2>
            </div>
            <p className="mt-1 text-xs text-[#94a3b8]">
              Masukkan Kode Order (<span className="font-mono">GLM-...</span>) atau Email terdaftar.
            </p>

            <form onSubmit={handleStatusLookup} className="mt-3 flex gap-2">
              <input
                type="text"
                required
                value={statusQuery}
                onChange={(e) => setStatusQuery(e.target.value)}
                placeholder="GLM-123456 atau email"
                className="min-w-0 flex-1 rounded-xl border border-white/15 bg-[#070912] px-3 py-2 text-xs text-[#f1f5f9] placeholder:text-[#64748b] focus:border-[#00f0ff] focus:outline-none"
              />
              <button
                type="submit"
                disabled={isCheckingStatus}
                className="galore-btn inline-flex items-center gap-1.5 rounded-xl border-white/20 bg-[#141c31] px-3.5 py-2 text-xs font-extrabold text-[#f1f5f9] hover:border-[#00f0ff] shrink-0"
              >
                {isCheckingStatus ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Search className="h-3.5 w-3.5 text-[#00f0ff]" />}
                Cek
              </button>
            </form>

            {statusError && (
              <p className="mt-3 text-xs font-bold text-[#ff8ac2]">{statusError}</p>
            )}

            {checkedOrder && (
              <div
                className={`mt-3 rounded-xl border p-3.5 text-xs ${STATUS_META[checkedOrder.status].colorClass}`}
              >
                <div className="flex items-center justify-between gap-2 font-extrabold">
                  <span>{STATUS_META[checkedOrder.status].label}</span>
                  <span className="font-mono tabular-nums">{checkedOrder.orderCode}</span>
                </div>
                {checkedOrder.planLabel && (
                  <p className="mt-1 font-bold text-[#f1f5f9]">{checkedOrder.planLabel}</p>
                )}
                {checkedOrder.tokensGranted ? (
                  <p className="mt-1 flex items-center gap-1.5 font-bold text-[#00f0ff]">
                    <Sparkles className="h-3.5 w-3.5 text-[#22ff88]" />
                    <span>Total Token AI: {checkedOrder.tokensGranted.toLocaleString("id-ID")} token</span>
                  </p>
                ) : null}
                <p className="mt-1 opacity-90">{STATUS_META[checkedOrder.status].desc}</p>
                {checkedOrder.status === "awaiting_payment" &&
                  checkedOrder.paymentUrl &&
                  checkedOrder.paymentUrl.startsWith("https://") && (
                    <a
                      href={checkedOrder.paymentUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg border border-[#00f0ff]/60 bg-[#00f0ff] px-3 py-1.5 text-[11px] font-extrabold text-[#060913]"
                    >
                      Bayar Otomatis via {checkedOrder.gatewayProvider?.toUpperCase() || "Gateway"}
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                {checkedOrder.rejectionReason && (
                  <p className="mt-1 font-bold">Catatan: {checkedOrder.rejectionReason}</p>
                )}
              </div>
            )}
          </div>

          {/* Card 2: Activate Member Access via Email */}
          <div className="galore-card border-[#00f0ff]/50 bg-gradient-to-br from-[#0e1930] to-[#111226] p-5">
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-[#00f0ff]" />
              <h2 className="font-[var(--font-display)] text-base font-extrabold text-[#f1f5f9]">
                Masuk Akun Member
              </h2>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-[#cbd5e1]">
              Sudah diverifikasi admin? Cukup masukkan <strong className="text-[#f1f5f9]">Email terdaftar</strong> untuk
              langsung membuka Studio 1080p tanpa batas.
            </p>

            {actError && (
              <div
                role="alert"
                className="mt-3 rounded-xl border border-[#ff2e93]/55 bg-[#2a0c1d] p-3 text-xs font-bold text-[#ff8ac2]"
              >
                {actError}
              </div>
            )}

            <form onSubmit={handleActivateSubmit} className="mt-3 space-y-3">
              <input
                type="email"
                required
                value={actEmail}
                onChange={(e) => setActEmail(e.target.value)}
                placeholder="Email terdaftar"
                className="w-full rounded-xl border border-white/15 bg-[#070912] px-3 py-2 text-xs text-[#f1f5f9] placeholder:text-[#64748b] focus:border-[#00f0ff] focus:outline-none"
              />
              <button
                type="submit"
                disabled={isActivating}
                className="galore-btn flex w-full items-center justify-center gap-2 rounded-xl border-[#00f0ff]/70 bg-[#00f0ff] px-4 py-2.5 text-xs font-extrabold text-[#060913] disabled:opacity-50"
              >
                {isActivating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Crown className="h-3.5 w-3.5" />}
                {isActivating ? "Memeriksa Email..." : "Masuk Studio Member"}
              </button>
            </form>
          </div>
        </aside>
      </div>
    </div>
  );
}

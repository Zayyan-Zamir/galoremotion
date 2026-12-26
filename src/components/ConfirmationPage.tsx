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
          Konfirmasi Pembayaran · /konfirmasi
        </p>
        <h1 className="font-[var(--font-display)] text-2xl font-extrabold text-[#f1f5f9] sm:text-3xl [text-wrap:balance]">
          Konfirmasi Pembayaran Paid Member
        </h1>
        <p className="text-xs leading-relaxed text-[#94a3b8] sm:text-sm">
          Setelah melakukan transfer, kirim data pembayaran dan bukti transfer melalui formulir di bawah ini. Admin
          akan memverifikasi dan mengirimkan <strong className="text-[#f1f5f9]">Kode Akses Member</strong> ke
          WhatsApp atau email Anda.
        </p>
        {config?.gateway?.configured && config.gateway.provider !== "manual" && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#22ff88]/40 bg-[#081d18] px-4 py-3 text-xs text-[#d1fae5]">
            <span>
              <strong className="text-[#22ff88]">
                Pembayaran Otomatis ({config.gateway.provider.toUpperCase()}
                {config.gateway.sandbox ? " Sandbox" : ""}) Aktif!
              </strong>{" "}
              Order baru via modal Paket Member atau Isi Token AI langsung teraktivasi otomatis tanpa konfirmasi manual di sini.
            </span>
            <button
              type="button"
              onClick={onOpenRegisterModal}
              className="shrink-0 rounded-xl border border-[#22ff88]/60 bg-[#22ff88] px-3 py-1.5 text-[11px] font-extrabold text-[#060913] transition hover:brightness-110"
            >
              Bayar Otomatis Sekarang
            </button>
          </div>
        )}
      </section>

      <div className="grid items-start gap-6 lg:grid-cols-[1.2fr_0.8fr]">
        {/* Left: Payment Confirmation Form OR Sent State */}
        <section className="galore-card min-w-0 p-5 sm:p-7">
          {confirmedOrder ? (
            <div className="space-y-5">
              <div className="flex items-start gap-3 rounded-2xl border border-[#22ff88]/50 bg-[#091f17] p-4">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#22ff88]" />
                <div className="min-w-0 space-y-1 text-xs">
                  <p className="font-[var(--font-display)] text-base font-extrabold text-[#22ff88]">
                    Konfirmasi Pembayaran Terkirim
                  </p>
                  <p className="leading-relaxed text-[#d1fae5]">
                    Status order <strong className="font-mono tabular-nums">{confirmedOrder.orderCode}</strong>{" "}
                    sekarang <strong className="text-[#facc15]">Menunggu Verifikasi Admin</strong>. Akses Paid Member
                    otomatis aktif setelah pembayaran terverifikasi.
                  </p>
                </div>
              </div>

              <div className="space-y-2 rounded-2xl border border-white/10 bg-[#080c17] p-4 text-xs">
                <div className="flex justify-between gap-3">
                  <span className="text-[#94a3b8]">Kode Order</span>
                  <span className="font-mono font-bold text-[#00f0ff] tabular-nums">
                    {confirmedOrder.orderCode}
                  </span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-[#94a3b8]">Email Terdaftar</span>
                  <span className="font-semibold text-[#f1f5f9]">{confirmedOrder.email}</span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-[#94a3b8]">Nama Pengirim</span>
                  <span className="font-semibold text-[#f1f5f9]">{confirmedOrder.senderName}</span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-[#94a3b8]">Nominal Konfirmasi</span>
                  <span className="font-mono font-bold text-[#facc15] tabular-nums">
                    {formatRupiah(confirmedOrder.amountPaid || confirmedOrder.exactAmount)}
                  </span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-[#94a3b8]">Metode</span>
                  <span className="font-semibold text-[#cbd5e1]">{confirmedOrder.paymentMethod}</span>
                </div>
              </div>

              <div className="flex flex-wrap gap-3">
                {waHref && (
                  <a
                    href={waHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="galore-btn inline-flex items-center gap-2 rounded-xl border-[#22ff88]/70 bg-[#22ff88] px-4 py-2.5 text-xs font-extrabold text-[#060913]"
                  >
                    <MessageCircle className="h-4 w-4" />
                    Kabari Admin via WhatsApp
                  </a>
                )}

                <button
                  type="button"
                  onClick={() => setConfirmedOrder(null)}
                  className="galore-btn rounded-xl border-white/20 bg-[#141c31] px-4 py-2.5 text-xs font-extrabold text-[#f1f5f9]"
                >
                  Kirim Konfirmasi Lain
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleConfirmSubmit} className="space-y-4">
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <h2 className="font-[var(--font-display)] text-lg font-extrabold text-[#f1f5f9]">
                  Formulir Konfirmasi Transfer
                </h2>
                <span className="text-[11px] font-semibold text-[#94a3b8]">
                  Proses manual terverifikasi
                </span>
              </div>

              {submitError && (
                <div
                  role="alert"
                  className="rounded-xl border border-[#ff2e93]/55 bg-[#2a0c1d] px-4 py-3 text-xs font-bold text-[#ff8ac2]"
                >
                  {submitError}
                </div>
              )}

              {prefill?.planLabel && (
                <div className="flex items-center gap-2 rounded-xl border border-[#00f0ff]/40 bg-[#08182b] px-3.5 py-2.5 text-xs text-[#a5f3fc]">
                  <Sparkles className="h-4 w-4 shrink-0 text-[#00f0ff]" />
                  <span>
                    Konfirmasi Pesanan: <strong className="text-[#f1f5f9]">{prefill.planLabel}</strong>
                  </span>
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-extrabold text-[#cbd5e1]">
                    Kode Order (jika ada)
                  </label>
                  <input
                    type="text"
                    value={orderCode}
                    onChange={(e) => setOrderCode(e.target.value.toUpperCase())}
                    placeholder="GLM-123456"
                    className="w-full rounded-xl border border-white/15 bg-[#070912] px-3.5 py-2.5 font-mono text-sm text-[#00f0ff] placeholder:text-[#64748b] focus:border-[#00f0ff] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-extrabold text-[#cbd5e1]">
                    Email Terdaftar *
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nama@email.com"
                    className="w-full rounded-xl border border-white/15 bg-[#070912] px-3.5 py-2.5 text-sm text-[#f1f5f9] placeholder:text-[#64748b] focus:border-[#00f0ff] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-extrabold text-[#cbd5e1]">
                    Nama Pemilik Rekening / Pengirim *
                  </label>
                  <input
                    type="text"
                    required
                    value={senderName}
                    onChange={(e) => setSenderName(e.target.value)}
                    placeholder="Sesuai mutasi transfer"
                    className="w-full rounded-xl border border-white/15 bg-[#070912] px-3.5 py-2.5 text-sm text-[#f1f5f9] placeholder:text-[#64748b] focus:border-[#00f0ff] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-extrabold text-[#cbd5e1]">
                    Nomor WhatsApp *
                  </label>
                  <input
                    type="tel"
                    required
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(e.target.value)}
                    placeholder="0812xxxxxxxx"
                    className="w-full rounded-xl border border-white/15 bg-[#070912] px-3.5 py-2.5 text-sm text-[#f1f5f9] placeholder:text-[#64748b] focus:border-[#00f0ff] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-extrabold text-[#cbd5e1]">
                    Tujuan Pembayaran *
                  </label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                    className="w-full rounded-xl border border-white/15 bg-[#070912] px-3.5 py-2.5 text-sm text-[#f1f5f9] focus:border-[#00f0ff] focus:outline-none"
                  >
                    <option value={`Transfer ${config?.payment.bankName || "Bank BCA"}`}>
                      Transfer {config?.payment.bankName || "Bank BCA"}
                    </option>
                    <option value="QRIS / E-Wallet (GoPay, Dana, OVO, ShopeePay)">
                      QRIS / E-Wallet (GoPay, Dana, OVO, ShopeePay)
                    </option>
                    <option value="Transfer Bank Mandiri / BRI / BNI">
                      Transfer Bank Mandiri / BRI / BNI
                    </option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-extrabold text-[#cbd5e1]">
                    Nominal Transfer (Rp) *
                  </label>
                  <input
                    type="number"
                    required
                    min={1000}
                    value={amountPaid}
                    onChange={(e) => setAmountPaid(e.target.value)}
                    className="w-full rounded-xl border border-white/15 bg-[#070912] px-3.5 py-2.5 font-mono text-sm text-[#facc15] tabular-nums focus:border-[#00f0ff] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-extrabold text-[#cbd5e1]">
                    Tanggal Transfer *
                  </label>
                  <input
                    type="date"
                    required
                    value={transferDate}
                    onChange={(e) => setTransferDate(e.target.value)}
                    className="w-full rounded-xl border border-white/15 bg-[#070912] px-3.5 py-2.5 text-sm text-[#f1f5f9] focus:border-[#00f0ff] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-extrabold text-[#cbd5e1]">
                    Upload Bukti Transfer (JPG/PNG)
                  </label>
                  <label className="flex cursor-pointer items-center justify-between gap-2 rounded-xl border border-dashed border-[#00f0ff]/45 bg-[#070912] px-3.5 py-2.5 text-xs font-bold text-[#cbd5e1] transition hover:border-[#00f0ff]">
                    <span className="inline-flex items-center gap-2 truncate">
                      <Upload className="h-4 w-4 shrink-0 text-[#00f0ff]" />
                      <span className="truncate">{proofFileName || "Pilih screenshot bukti"}</span>
                    </span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handleProofSelect}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              {proofDataUrl && (
                <div className="relative flex items-center gap-3 rounded-xl border border-white/15 bg-[#070912] p-2.5">
                  <img
                    src={proofDataUrl}
                    alt="Pratinjau bukti transfer"
                    className="h-16 w-16 rounded-lg object-cover"
                  />
                  <div className="min-w-0 flex-1 text-xs">
                    <p className="truncate font-bold text-[#f1f5f9]">{proofFileName}</p>
                    <p className="text-[#22ff88]">Siap dikirim bersama konfirmasi</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setProofDataUrl("");
                      setProofFileName("");
                    }}
                    aria-label="Hapus bukti transfer"
                    className="rounded-lg p-1.5 text-[#94a3b8] hover:bg-white/10 hover:text-[#ff8ac2]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-extrabold text-[#cbd5e1]">
                  Catatan Tambahan (opsional)
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Contoh: Transfer dari m-banking a.n. pasangan / info tambahan"
                  className="w-full rounded-xl border border-white/15 bg-[#070912] px-3.5 py-2 text-sm text-[#f1f5f9] placeholder:text-[#64748b] focus:border-[#00f0ff] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="galore-btn flex w-full items-center justify-center gap-2 rounded-xl border-[#00f0ff]/75 bg-[#00f0ff] px-5 py-3 text-sm font-extrabold text-[#060913] shadow-[0_0_20px_rgba(0,240,255,0.4)] disabled:opacity-50"
              >
                {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                {isSubmitting ? "Mengirim Konfirmasi..." : "Kirim Konfirmasi Pembayaran"}
              </button>
            </form>
          )}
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

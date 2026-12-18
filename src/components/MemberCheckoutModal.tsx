import { useCallback, useEffect, useState } from "react";
import {
  ArrowRight,
  Check,
  Copy,
  CreditCard,
  Crown,
  ExternalLink,
  Handshake,
  KeyRound,
  Loader2,
  RefreshCw,
  ShieldCheck,
  X,
} from "lucide-react";
import {
  MemberSession,
  MembershipOrderSummary,
  MembershipPlanId,
  PaymentConfig,
} from "../types/membership";
import { getJson, postJson } from "../utils/apiClient";

export const PENDING_GATEWAY_ORDER_KEY = "galore_pending_gateway_order_v1";
export const AFFILIATE_REF_STORAGE_KEY = "galore_motion_ref";

interface MemberCheckoutModalProps {
  open: boolean;
  initialTab?: "register" | "login";
  initialPlanId?: MembershipPlanId;
  onClose: () => void;
  onGoConfirmation: (prefill?: {
    orderCode?: string;
    email?: string;
    whatsapp?: string;
    fullName?: string;
    amountPaid?: number;
  }) => void;
  onMemberActivated: (session: MemberSession) => void;
}

function formatRupiah(value: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(value);
}

function isSafeHttpsUrl(raw: string | undefined): raw is string {
  if (!raw) return false;
  try {
    return new URL(raw).protocol === "https:";
  } catch {
    return false;
  }
}

export function MemberCheckoutModal({
  open,
  initialTab = "register",
  initialPlanId = "yearly",
  onClose,
  onGoConfirmation,
  onMemberActivated,
}: MemberCheckoutModalProps) {
  const [tab, setTab] = useState<"register" | "login">(initialTab);
  const [config, setConfig] = useState<PaymentConfig | null>(null);
  const [planId, setPlanId] = useState<MembershipPlanId>(initialPlanId);
  const [selectedChannel, setSelectedChannel] = useState<string>("");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [referralCode, setReferralCode] = useState<string>(() => {
    try {
      return (localStorage.getItem(AFFILIATE_REF_STORAGE_KEY) || "").trim().toUpperCase();
    } catch {
      return "";
    }
  });
  const [showRefInput, setShowRefInput] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isCheckingStatus, setIsCheckingStatus] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [createdOrder, setCreatedOrder] = useState<MembershipOrderSummary | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  // Email-only login tab state
  const [loginEmail, setLoginEmail] = useState("");
  const [isActivating, setIsActivating] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTab(initialTab);
    const safeInitialPlan: MembershipPlanId =
      typeof initialPlanId === "string" &&
      ["monthly", "yearly", "credit_10", "credit_20"].includes(initialPlanId)
        ? initialPlanId
        : "yearly";
    setPlanId(safeInitialPlan);
    setCreatedOrder(null);
    setError(null);
    setStatusNotice(null);
    getJson<PaymentConfig>("/api/membership/config")
      .then((res) => {
        setConfig(res);
        const channels = res.gateway?.channels || [];
        if (res.gateway?.configured && channels.length > 0) {
          const preferred =
            res.gateway.provider === "fintar"
              ? channels.find((c) => c.code === "ALL") || channels[0]
              : channels.find((c) => c.group.toUpperCase().includes("QRIS") || c.code.includes("QRIS")) ||
                channels[0];
          setSelectedChannel(preferred.code);
        }
      })
      .catch(() => {
        // fallback defaults if config fails temporarily
      });
  }, [open, initialTab, initialPlanId]);

  const checkGatewayOrderActivation = useCallback(
    async (orderToCheck: MembershipOrderSummary, manualClick = false) => {
      if (manualClick) {
        setIsCheckingStatus(true);
        setStatusNotice(null);
      }
      try {
        const pollRes = await getJson<{
          orderCode: string;
          status: string;
          active: boolean;
        }>(`/api/membership/poll/${encodeURIComponent(orderToCheck.orderCode)}`);

        if (pollRes.active) {
          const activeData = await postJson<{ active: boolean; member: MemberSession }>(
            "/api/membership/activate",
            { email: orderToCheck.email }
          );
          if (activeData.active && activeData.member) {
            try {
              localStorage.removeItem(PENDING_GATEWAY_ORDER_KEY);
            } catch {
              // ignore storage errors
            }
            onMemberActivated(activeData.member);
            onClose();
            return;
          }
        }
        if (manualClick) {
          setStatusNotice("Pembayaran belum tercatat lunas. Jika baru saja bayar, tunggu 3–5 detik lalu cek lagi.");
        }
      } catch {
        if (manualClick) {
          setStatusNotice("Gagal memeriksa status sementara. Coba lagi sebentar.");
        }
      } finally {
        if (manualClick) {
          setIsCheckingStatus(false);
        }
      }
    },
    [onMemberActivated, onClose]
  );

  // Auto-poll payment status every 4s when waiting on a Payment Gateway invoice
  useEffect(() => {
    if (
      !open ||
      !createdOrder ||
      !createdOrder.gatewayProvider ||
      createdOrder.gatewayProvider === "manual"
    ) {
      return;
    }

    const timer = window.setInterval(() => {
      void checkGatewayOrderActivation(createdOrder, false);
    }, 4000);

    return () => window.clearInterval(timer);
  }, [open, createdOrder, checkGatewayOrderActivation]);

  if (!open) return null;

  const isGatewayActive = Boolean(config?.gateway?.configured && config.gateway.provider !== "manual");
  const gatewayChannels = config?.gateway?.channels || [];

  const basePlans = config?.plans || [
    {
      id: "yearly" as const,
      name: "Lifetime",
      durationLabel: "Sekali bayar, akses selamanya",
      price: 149000,
      originalPrice: 249000,
      note: "Bikin proyek sepuasnya, export 1080p unlimited, dapat update fitur baru.",
    },
    {
      id: "monthly" as const,
      name: "Bulanan",
      durationLabel: "Aktif 30 hari",
      price: 57000,
      originalPrice: 99000,
      note: "Akses selama langganan aktif dengan export 1080p unlimited.",
    },
  ];

  const creditPlans = [
    {
      id: "credit_10" as const,
      name: "10 Kredit (+2 Bonus)",
      durationLabel: "12 kredit (6 ekspor) · Aktif selamanya",
      price: 10000,
      note: "1 export = 2 kredit.",
    },
    {
      id: "credit_20" as const,
      name: "20 Kredit (+6 Bonus)",
      durationLabel: "26 kredit (13 ekspor) · Paling Hemat",
      price: 20000,
      note: "1 export = 2 kredit.",
    },
  ];

  const plans =
    planId === "credit_10" || planId === "credit_20" ? [...basePlans, ...creditPlans] : basePlans;

  const handleCopy = async (label: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(label);
      setTimeout(() => setCopiedField(null), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setStatusNotice(null);
    setIsSubmitting(true);
    try {
      const cleanRef = referralCode.trim().toUpperCase();
      const data = await postJson<{ order: MembershipOrderSummary }>("/api/membership/register", {
        fullName,
        email,
        whatsapp,
        planId,
        ...(cleanRef ? { referralCode: cleanRef } : {}),
        ...(isGatewayActive && selectedChannel ? { paymentChannel: selectedChannel } : {}),
      });
      setCreatedOrder(data.order);
      if (data.order.gatewayProvider && data.order.gatewayProvider !== "manual") {
        try {
          localStorage.setItem(
            PENDING_GATEWAY_ORDER_KEY,
            JSON.stringify({
              orderCode: data.order.orderCode,
              email: data.order.email,
            })
          );
        } catch {
          // ignore storage errors
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal membuat pendaftaran.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleActivate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsActivating(true);
    try {
      const data = await postJson<{ active: boolean; member: MemberSession }>(
        "/api/membership/activate",
        {
          email: loginEmail,
        }
      );
      if (data.active && data.member) {
        onMemberActivated(data.member);
        onClose();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memverifikasi akses member.");
    } finally {
      setIsActivating(false);
    }
  };

  const isGatewayInvoice = Boolean(
    createdOrder?.gatewayProvider && createdOrder.gatewayProvider !== "manual"
  );
  const safePaymentUrl = isSafeHttpsUrl(createdOrder?.paymentUrl) ? createdOrder?.paymentUrl : undefined;
  const safeQrUrl = isSafeHttpsUrl(createdOrder?.qrUrl) ? createdOrder?.qrUrl : undefined;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="member-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
    >
      <div className="galore-card relative max-h-[92vh] w-full max-w-xl overflow-y-auto p-5 sm:p-7">
        <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
          <div className="min-w-0">
            <p className="text-[11px] font-extrabold tracking-wide text-[#00f0ff]">
              Member · Studio Penuh 1080p
            </p>
            <h2
              id="member-modal-title"
              className="mt-0.5 font-[var(--font-display)] text-xl font-extrabold text-[#f1f5f9] sm:text-2xl"
            >
              {createdOrder ? "Selesaikan Pembayaran" : "Daftar atau Masuk Member"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup jendela Member"
            className="rounded-xl border border-white/20 bg-[#141c31] p-2 text-[#cbd5e1] transition hover:border-[#00f0ff] hover:text-[#00f0ff]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Mode Tabs */}
        {!createdOrder && (
          <div className="mt-4 grid grid-cols-2 gap-1.5 rounded-xl border border-white/15 bg-[#070912] p-1">
            <button
              type="button"
              onClick={() => {
                setTab("register");
                setError(null);
              }}
              className={`rounded-lg px-3 py-2 text-xs font-extrabold transition ${
                tab === "register"
                  ? "bg-[#00f0ff] text-[#060913] shadow-[0_0_14px_rgba(0,240,255,0.4)]"
                  : "text-[#94a3b8] hover:text-[#f1f5f9]"
              }`}
            >
              Daftar Member
            </button>
            <button
              type="button"
              onClick={() => {
                setTab("login");
                setError(null);
              }}
              className={`rounded-lg px-3 py-2 text-xs font-extrabold transition ${
                tab === "login"
                  ? "bg-[#00f0ff] text-[#060913] shadow-[0_0_14px_rgba(0,240,255,0.4)]"
                  : "text-[#94a3b8] hover:text-[#f1f5f9]"
              }`}
            >
              Masuk Member (Email)
            </button>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-[#ff2e93]/55 bg-[#2a0c1d] px-4 py-3 text-xs font-bold text-[#ff8ac2]"
          >
            {error}
          </div>
        )}

        {/* TAB 1A: REGISTRATION FORM */}
        {tab === "register" && !createdOrder && (
          <form onSubmit={handleRegister} className="mt-5 space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              {plans.map((p) => {
                const selected = planId === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPlanId(p.id)}
                    className={`rounded-2xl border p-4 text-left transition ${
                      selected
                        ? "border-[#00f0ff] bg-[#00f0ff]/10 shadow-[0_0_18px_rgba(0,240,255,0.2)]"
                        : "border-white/15 bg-[#0a0f1e] hover:border-white/30"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-[var(--font-display)] text-sm font-extrabold text-[#f1f5f9]">
                        {p.name}
                      </span>
                      {selected && <Check className="h-4 w-4 shrink-0 text-[#00f0ff]" />}
                    </div>
                    <p className="mt-1 font-[var(--font-display)] text-lg font-extrabold text-[#00f0ff] tabular-nums">
                      {formatRupiah(p.price)}
                    </p>
                    <p className="mt-0.5 text-[11px] font-semibold text-[#cbd5e1]">
                      {p.durationLabel}
                    </p>
                  </button>
                );
              })}
            </div>

            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-extrabold text-[#cbd5e1]">
                  Nama Lengkap
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Contoh: Budi Santoso"
                  className="w-full rounded-xl border border-white/15 bg-[#070912] px-3.5 py-2.5 text-sm text-[#f1f5f9] placeholder:text-[#64748b] focus:border-[#00f0ff] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-extrabold text-[#cbd5e1]">
                  Email Akun (untuk aktivasi member)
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
                  Nomor WhatsApp Aktif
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

              {isGatewayActive && gatewayChannels.length > 0 && (
                <div>
                  <label className="mb-1.5 flex items-center justify-between gap-2 text-xs font-extrabold text-[#cbd5e1]">
                    <span className="inline-flex items-center gap-1.5">
                      <CreditCard className="h-3.5 w-3.5 text-[#00f0ff]" />
                      Metode Pembayaran Otomatis
                    </span>
                    <span className="text-[11px] font-bold text-[#22ff88]">
                      Aktif Otomatis{config?.gateway?.sandbox ? " (Sandbox)" : ""}
                    </span>
                  </label>
                  <select
                    value={selectedChannel}
                    onChange={(e) => setSelectedChannel(e.target.value)}
                    className="w-full rounded-xl border border-white/15 bg-[#070912] px-3.5 py-2.5 text-sm font-semibold text-[#f1f5f9] focus:border-[#00f0ff] focus:outline-none"
                  >
                    {gatewayChannels.map((ch) => (
                      <option key={ch.code} value={ch.code}>
                        {ch.name}
                        {ch.feeText ? ` (${ch.feeText})` : ""}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Referral / Affiliate Attribution */}
              {referralCode ? (
                <div className="flex items-center justify-between rounded-xl border border-emerald-500/40 bg-emerald-950/25 px-3.5 py-2 text-xs">
                  <span className="flex items-center gap-1.5 font-bold text-emerald-400">
                    <Handshake className="h-4 w-4 shrink-0 text-emerald-400" />
                    <span>
                      Referral aktif: <strong className="font-mono text-white tracking-wider">{referralCode}</strong>
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setReferralCode("");
                      try {
                        localStorage.removeItem(AFFILIATE_REF_STORAGE_KEY);
                      } catch {
                        // ignore
                      }
                    }}
                    className="text-[11px] font-semibold text-emerald-400/80 hover:text-white underline ml-2"
                  >
                    Hapus
                  </button>
                </div>
              ) : (
                <div className="pt-1">
                  {!showRefInput ? (
                    <button
                      type="button"
                      onClick={() => setShowRefInput(true)}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-[#94a3b8] hover:text-[#00f0ff] transition"
                    >
                      <Handshake className="h-3 w-3 text-emerald-400" />
                      <span>Punya kode referral affiliate?</span>
                    </button>
                  ) : (
                    <div>
                      <label className="mb-1 block text-xs font-extrabold text-[#cbd5e1]">
                        Kode Referral Affiliate (Opsional)
                      </label>
                      <input
                        type="text"
                        value={referralCode}
                        onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
                        placeholder="Contoh: BUDI99"
                        className="w-full rounded-xl border border-white/15 bg-[#070912] px-3.5 py-2 text-xs font-mono uppercase tracking-wider text-emerald-400 placeholder:text-[#64748b] focus:border-emerald-400 focus:outline-none"
                      />
                    </div>
                  )}
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="galore-btn flex w-full items-center justify-center gap-2 rounded-xl border-[#00f0ff]/75 bg-[#00f0ff] px-5 py-3 text-sm font-extrabold text-[#060913] shadow-[0_0_20px_rgba(0,240,255,0.4)] disabled:opacity-50"
            >
              {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Crown className="h-4 w-4" />}
              {isSubmitting
                ? "Menyiapkan Tagihan..."
                : isGatewayActive
                  ? "Bayar Sekarang · Aktivasi Otomatis"
                  : "Lanjut ke Instruksi Pembayaran"}
            </button>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3 text-xs text-[#94a3b8]">
              <span>Sudah transfer sebelumnya?</span>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onGoConfirmation();
                }}
                className="font-extrabold text-[#22ff88] underline hover:text-[#00f0ff]"
              >
                Buka Halaman Konfirmasi →
              </button>
            </div>
          </form>
        )}

        {/* TAB 1B: PAYMENT INSTRUCTIONS (GATEWAY OR MANUAL) */}
        {tab === "register" && createdOrder && isGatewayInvoice && (
          <div className="mt-5 space-y-4">
            <div className="rounded-2xl border border-[#00f0ff]/45 bg-[#071824] p-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-extrabold text-[#00f0ff]">
                  Tagihan Otomatis Siap · Menunggu Pembayaran
                </span>
                <span className="font-mono font-bold text-[#f1f5f9] tabular-nums">
                  {createdOrder.orderCode}
                </span>
              </div>
              <p className="mt-1 text-[#cbd5e1]">
                Begitu pembayaran berhasil, status Member langsung aktif otomatis tanpa perlu tunggu admin.
              </p>
            </div>

            <div className="space-y-3 rounded-2xl border border-white/15 bg-[#080c17] p-4 text-xs">
              <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-3">
                <div>
                  <span className="text-[#94a3b8]">Total Pembayaran</span>
                  <p className="mt-0.5 font-[var(--font-display)] text-xl font-extrabold text-[#facc15] tabular-nums">
                    {formatRupiah(createdOrder.exactAmount)}
                  </p>
                </div>
                <span className="rounded-lg border border-white/15 bg-[#141c31] px-2.5 py-1 font-mono font-bold text-[#00f0ff]">
                  {createdOrder.gatewayMethod}
                </span>
              </div>

              {safeQrUrl && (
                <div className="flex flex-col items-center rounded-xl bg-white p-3">
                  <img
                    src={safeQrUrl}
                    alt="QRIS Pembayaran Galore Motion"
                    className="h-44 w-44 object-contain"
                  />
                  <span className="mt-1.5 text-[11px] font-bold text-[#0f172a]">
                    Scan QRIS via GoPay, OVO, DANA, ShopeePay, atau M-Banking
                  </span>
                </div>
              )}

              {createdOrder.payCode && (
                <div className="flex items-center justify-between gap-2 rounded-xl border border-white/15 bg-[#0d1426] p-3">
                  <div>
                    <span className="text-[#94a3b8]">Nomor VA / Kode Bayar</span>
                    <p className="mt-0.5 font-mono text-base font-extrabold text-[#00f0ff] tabular-nums">
                      {createdOrder.payCode}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy("payCode", createdOrder.payCode || "")}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-[#141c31] px-3 py-1.5 font-extrabold text-[#f1f5f9] hover:border-[#00f0ff]"
                  >
                    <Copy className="h-3.5 w-3.5 text-[#00f0ff]" />
                    {copiedField === "payCode" ? "Tersalin" : "Salin Kode"}
                  </button>
                </div>
              )}

              <div className="flex items-center justify-between gap-2">
                <span className="text-[#94a3b8]">Email Aktivasi</span>
                <span className="font-semibold text-[#cbd5e1]">{createdOrder.email}</span>
              </div>
            </div>

            {statusNotice && (
              <div className="rounded-xl border border-[#facc15]/40 bg-[#261f08] px-3.5 py-2.5 text-xs font-semibold text-[#fde047]">
                {statusNotice}
              </div>
            )}

            <div className="flex flex-col gap-2.5 sm:flex-row">
              {safePaymentUrl && (
                <a
                  href={safePaymentUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="galore-btn flex flex-1 items-center justify-center gap-2 rounded-xl border-[#00f0ff]/75 bg-[#00f0ff] px-5 py-3 text-sm font-extrabold text-[#060913] shadow-[0_0_20px_rgba(0,240,255,0.35)]"
                >
                  Buka Halaman Pembayaran
                  <ExternalLink className="h-4 w-4" />
                </a>
              )}
              <button
                type="button"
                disabled={isCheckingStatus}
                onClick={() => void checkGatewayOrderActivation(createdOrder, true)}
                className="galore-btn flex items-center justify-center gap-2 rounded-xl border-[#22ff88]/70 bg-[#22ff88] px-4 py-3 text-xs font-extrabold text-[#060913] disabled:opacity-60"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isCheckingStatus ? "animate-spin" : ""}`} />
                Cek Status Bayar
              </button>
              <button
                type="button"
                onClick={() => setCreatedOrder(null)}
                className="galore-btn rounded-xl border-white/20 bg-[#141c31] px-4 py-3 text-xs font-extrabold text-[#cbd5e1]"
              >
                Ubah Paket
              </button>
            </div>
          </div>
        )}

        {tab === "register" && createdOrder && !isGatewayInvoice && (
          <div className="mt-5 space-y-4">
            <div className="rounded-2xl border border-[#22ff88]/45 bg-[#091c16] p-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-extrabold text-[#22ff88]">
                  Order dibuat · Menunggu Pembayaran
                </span>
                <span className="font-mono font-bold text-[#f1f5f9] tabular-nums">
                  {createdOrder.orderCode}
                </span>
              </div>
              <p className="mt-1 text-[#cbd5e1]">
                Transfer sesuai nominal tepat (termasuk 3 digit kode unik) agar verifikasi lebih cepat.
              </p>
            </div>

            <div className="space-y-3 rounded-2xl border border-white/15 bg-[#080c17] p-4 text-xs">
              <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-3">
                <div>
                  <span className="text-[#94a3b8]">Total Transfer Tepat</span>
                  <p className="mt-0.5 font-[var(--font-display)] text-xl font-extrabold text-[#facc15] tabular-nums">
                    {formatRupiah(createdOrder.exactAmount)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy("amount", String(createdOrder.exactAmount))}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-[#141c31] px-3 py-1.5 font-extrabold text-[#f1f5f9] hover:border-[#00f0ff]"
                >
                  <Copy className="h-3.5 w-3.5 text-[#00f0ff]" />
                  {copiedField === "amount" ? "Tersalin" : "Salin Nominal"}
                </button>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#94a3b8]">Bank / Tujuan</span>
                  <span className="font-extrabold text-[#f1f5f9]">
                    {config?.payment.bankName || "Bank BCA"} · {config?.payment.ewallet || "Transfer"}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#94a3b8]">Nomor Rekening</span>
                  <button
                    type="button"
                    onClick={() => handleCopy("rek", config?.payment.accountNumber || "")}
                    className="inline-flex items-center gap-1.5 font-mono font-bold text-[#00f0ff] tabular-nums hover:underline"
                  >
                    {config?.payment.accountNumber || "Hubungi Admin"}
                    <Copy className="h-3 w-3" />
                    {copiedField === "rek" && <span className="text-[#22ff88]">(Tersalin)</span>}
                  </button>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#94a3b8]">Atas Nama</span>
                  <span className="font-bold text-[#f1f5f9]">
                    {config?.payment.accountHolder || "Galore Motion"}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#94a3b8]">Email Terdaftar</span>
                  <span className="font-semibold text-[#cbd5e1]">{createdOrder.email}</span>
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-2.5 sm:flex-row">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onGoConfirmation({
                    orderCode: createdOrder.orderCode,
                    email: createdOrder.email,
                    whatsapp: createdOrder.whatsapp,
                    fullName: createdOrder.fullName,
                    amountPaid: createdOrder.exactAmount,
                  });
                }}
                className="galore-btn flex flex-1 items-center justify-center gap-2 rounded-xl border-[#22ff88]/70 bg-[#22ff88] px-5 py-3 text-sm font-extrabold text-[#060913]"
              >
                Sudah Transfer · Konfirmasi Pembayaran
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setCreatedOrder(null)}
                className="galore-btn rounded-xl border-white/20 bg-[#141c31] px-4 py-3 text-xs font-extrabold text-[#cbd5e1]"
              >
                Ubah Paket
              </button>
            </div>
          </div>
        )}

        {/* TAB 2: MEMBER LOGIN (EMAIL-ONLY CHECK) */}
        {tab === "login" && (
          <form onSubmit={handleActivate} className="mt-5 space-y-4">
            <p className="text-xs leading-relaxed text-[#94a3b8]">
              Cukup masukkan <strong className="text-[#f1f5f9]">Email Member terdaftar</strong>. Jika status member sudah
              aktif terverifikasi admin, Anda langsung masuk ke Studio tanpa perlu kode akses tambahan.
            </p>

            <div>
              <label className="mb-1 block text-xs font-extrabold text-[#cbd5e1]">
                Email Member Terdaftar
              </label>
              <input
                type="email"
                required
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder="nama@email.com"
                className="w-full rounded-xl border border-white/15 bg-[#070912] px-3.5 py-2.5 text-sm text-[#f1f5f9] placeholder:text-[#64748b] focus:border-[#00f0ff] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={isActivating}
              className="galore-btn flex w-full items-center justify-center gap-2 rounded-xl border-[#00f0ff]/75 bg-[#00f0ff] px-5 py-3 text-sm font-extrabold text-[#060913] disabled:opacity-50"
            >
              {isActivating ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
              {isActivating ? "Memeriksa Email Member..." : "Masuk Studio Member"}
            </button>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3 text-xs text-[#94a3b8]">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-[#22ff88]" />
                Baru saja transfer dan belum kirim bukti?
              </span>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onGoConfirmation({ email: loginEmail });
                }}
                className="font-extrabold text-[#22ff88] underline hover:text-[#00f0ff]"
              >
                Konfirmasi di /konfirmasi →
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

import { useEffect, useState } from "react";
import { ArrowRight, Check, Copy, Crown, KeyRound, Loader2, ShieldCheck, X } from "lucide-react";
import {
  MemberSession,
  MembershipOrderSummary,
  MembershipPlanId,
  PaymentConfig,
} from "../types/membership";
import { getJson, postJson } from "../utils/apiClient";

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
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdOrder, setCreatedOrder] = useState<MembershipOrderSummary | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  // Email-only login tab state
  const [loginEmail, setLoginEmail] = useState("");
  const [isActivating, setIsActivating] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTab(initialTab);
    setPlanId(initialPlanId);
    setCreatedOrder(null);
    setError(null);
    getJson<PaymentConfig>("/api/membership/config")
      .then((res) => setConfig(res))
      .catch(() => {
        // fallback defaults if config fails temporarily
      });
  }, [open, initialTab, initialPlanId]);

  if (!open) return null;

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
      price: 47000,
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

  const plans = planId === "credit_10" || planId === "credit_20" ? [...basePlans, ...creditPlans] : basePlans;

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
    setIsSubmitting(true);
    try {
      const data = await postJson<{ order: MembershipOrderSummary }>("/api/membership/register", {
        fullName,
        email,
        whatsapp,
        planId,
      });
      setCreatedOrder(data.order);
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
                      {selected && <Check className="h-4 w-4 text-[#00f0ff] shrink-0" />}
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
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="galore-btn flex w-full items-center justify-center gap-2 rounded-xl border-[#00f0ff]/75 bg-[#00f0ff] px-5 py-3 text-sm font-extrabold text-[#060913] shadow-[0_0_20px_rgba(0,240,255,0.4)] disabled:opacity-50"
            >
              {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Crown className="h-4 w-4" />}
              {isSubmitting ? "Membuat Kode Order..." : "Lanjut ke Instruksi Pembayaran"}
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

        {/* TAB 1B: PAYMENT INSTRUCTIONS */}
        {tab === "register" && createdOrder && (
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

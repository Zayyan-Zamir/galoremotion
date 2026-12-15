import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  Check,
  ChevronRight,
  ClipboardCopy,
  DollarSign,
  ExternalLink,
  Handshake,
  Loader2,
  LogOut,
  MousePointerClick,
  RefreshCw,
  Search,
  Share2,
  ShoppingBag,
  Sparkles,
  Wallet,
  X,
} from "lucide-react";
import { StoredAffiliate } from "../types/affiliate";
import { getJson, postJson } from "../utils/apiClient";

interface AffiliateModalProps {
  open: boolean;
  onClose: () => void;
  userEmail?: string;
  userName?: string;
  adminWhatsapp?: string;
}

const STORAGE_AFFILIATE_CODE_KEY = "galore_motion_my_affiliate_code";

function formatRupiah(num: number): string {
  return `Rp${num.toLocaleString("id-ID")}`;
}

function formatDate(ts: number): string {
  const d = new Date(ts);
  return d.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function AffiliateModal({
  open,
  onClose,
  userEmail = "",
  userName = "",
  adminWhatsapp = "6281234567890",
}: AffiliateModalProps) {
  const [tab, setTab] = useState<"register" | "dashboard" | "lookup">("register");
  const [affiliate, setAffiliate] = useState<StoredAffiliate | null>(null);
  const [affiliateUrl, setAffiliateUrl] = useState("");

  // Register Form State
  const [fullName, setFullName] = useState(userName || "");
  const [email, setEmail] = useState(userEmail || "");
  const [whatsapp, setWhatsapp] = useState("");
  const [preferredCode, setPreferredCode] = useState("");
  const [payoutMethod, setPayoutMethod] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  // Lookup State
  const [lookupQuery, setLookupQuery] = useState(userEmail || "");
  const [isLookingUp, setIsLookingUp] = useState(false);

  // Auto-fill and check existing registration
  useEffect(() => {
    if (!open) return;
    setError(null);
    if (userName && !fullName) setFullName(userName);
    if (userEmail && !email) setEmail(userEmail);

    // Try auto-loading existing affiliate by saved code or current user email
    const savedCode = localStorage.getItem(STORAGE_AFFILIATE_CODE_KEY);
    const targetQuery = savedCode ? `code=${encodeURIComponent(savedCode)}` : userEmail ? `email=${encodeURIComponent(userEmail)}` : "";

    if (targetQuery) {
      getJson<{ affiliate: StoredAffiliate; affiliateUrl: string }>(`/api/affiliate/lookup?${targetQuery}`)
        .then((res) => {
          if (res?.affiliate) {
            setAffiliate(res.affiliate);
            setAffiliateUrl(res.affiliateUrl);
            setTab("dashboard");
            if (res.affiliate.code) {
              localStorage.setItem(STORAGE_AFFILIATE_CODE_KEY, res.affiliate.code);
            }
          }
        })
        .catch(() => {
          // not registered yet, keep register tab
        });
    }
  }, [open, userEmail, userName]);

  if (!open) return null;

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      const data = await postJson<{ affiliate: StoredAffiliate; affiliateUrl: string }>(
        "/api/affiliate/register",
        {
          fullName: fullName.trim(),
          email: email.trim(),
          whatsapp: whatsapp.trim(),
          preferredCode: preferredCode.trim().toLowerCase(),
          payoutMethod: payoutMethod.trim(),
        }
      );
      setAffiliate(data.affiliate);
      setAffiliateUrl(data.affiliateUrl);
      localStorage.setItem(STORAGE_AFFILIATE_CODE_KEY, data.affiliate.code);
      setTab("dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Pendaftaran affiliate gagal.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLookingUp(true);
    const q = lookupQuery.trim();
    if (!q) return;
    const isEmail = q.includes("@");
    const param = isEmail ? `email=${encodeURIComponent(q)}` : `code=${encodeURIComponent(q)}`;
    try {
      const data = await getJson<{ affiliate: StoredAffiliate; affiliateUrl: string }>(
        `/api/affiliate/lookup?${param}`
      );
      setAffiliate(data.affiliate);
      setAffiliateUrl(data.affiliateUrl);
      localStorage.setItem(STORAGE_AFFILIATE_CODE_KEY, data.affiliate.code);
      setTab("dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Akun afiliasi tidak ditemukan.");
    } finally {
      setIsLookingUp(false);
    }
  };

  const handleCopyLink = async () => {
    if (!affiliateUrl) return;
    try {
      await navigator.clipboard.writeText(affiliateUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // fallback
    }
  };

  const handleShareWa = () => {
    if (!affiliateUrl) return;
    const text = `Bikin video animasi 2D & motion graphic faceless otomatis siap viral pakai Galore Motion. Cek di sini: ${affiliateUrl}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank");
  };

  const handleRequestPayout = () => {
    if (!affiliate) return;
    const msg = `Halo Admin Galore Motion, saya ingin mengajukan penarikan komisi afiliasi:\n- Nama: ${affiliate.fullName}\n- Kode Affiliate: ${affiliate.code}\n- Email: ${affiliate.email}\n- Saldo Komisi: ${formatRupiah(affiliate.balance)}\n- Rekening / E-Wallet: ${affiliate.payoutMethod}`;
    window.open(`https://wa.me/${adminWhatsapp.replace(/\D/g, "")}?text=${encodeURIComponent(msg)}`, "_blank");
  };

  return createPortal(
    <div
      onClick={onClose}
      className="fixed inset-0 z-[75] flex items-center justify-center bg-black/80 p-3 sm:p-4 backdrop-blur-sm overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="affiliate-modal-title"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative my-auto w-full max-w-[500px] overflow-hidden rounded-[28px] border border-white/15 bg-[#090e1d] text-white shadow-[0_25px_70px_rgba(0,0,0,0.9),0_0_40px_rgba(16,185,129,0.18)]"
      >
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup modal affiliate"
          className="absolute right-4 top-4 z-10 inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/10 text-white/80 transition hover:bg-white/20 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Header Icon + Titles (matches exact design from screenshot) */}
        <div className="px-6 pt-6 pb-2 text-center">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#10b981] to-[#059669] text-white shadow-[0_8px_20px_rgba(16,185,129,0.35)]">
            <Handshake className="h-7 w-7" />
          </div>

          <h2 id="affiliate-modal-title" className="font-[var(--font-display)] text-xl sm:text-2xl font-black text-[#f1f5f9]">
            Gabung jadi Affiliate
          </h2>
          <p className="mt-1 text-xs text-[#94a3b8] leading-relaxed">
            Ajak teman pakai Galore Motion, dapat komisi tiap penjualan.
          </p>

          {/* Green Pill Banner (Komisi sampai 40% untuk Bulanan) */}
          <div className="mt-4 inline-flex w-full items-center justify-center rounded-2xl bg-gradient-to-r from-[#10b981] to-[#059669] py-2.5 px-4 text-center font-[var(--font-display)] text-sm font-black text-white shadow-[0_4px_16px_rgba(16,185,129,0.3)]">
            <span>Komisi sampai <strong className="text-xl mx-1 font-black">40%</strong> untuk Bulanan</span>
          </div>

          {/* Two Side-by-Side Commission Highlight Cards */}
          <div className="mt-3.5 grid grid-cols-2 gap-3 text-left">
            {/* Left Card: Lifetime 30% */}
            <div className="rounded-2xl border border-[#10b981]/30 bg-[#0c1f1d] p-3.5 transition hover:border-[#10b981]/60">
              <p className="text-[11px] font-bold text-[#94a3b8]">Lifetime Rp149rb · 30%</p>
              <p className="mt-1 font-[var(--font-display)] text-lg sm:text-xl font-black text-[#10b981] tabular-nums">
                Rp44.700
              </p>
              <p className="text-[10px] text-[#94a3b8]">per penjualan</p>
            </div>

            {/* Right Card: Bulanan 40% */}
            <div className="rounded-2xl border border-[#10b981]/30 bg-[#0c1f1d] p-3.5 transition hover:border-[#10b981]/60">
              <p className="text-[11px] font-bold text-[#94a3b8]">Bulanan Rp57rb · 40%</p>
              <p className="mt-1 font-[var(--font-display)] text-lg sm:text-xl font-black text-[#10b981] tabular-nums">
                Rp22.800
              </p>
              <p className="text-[10px] text-[#94a3b8]">tiap bayar &amp; perpanjang</p>
            </div>
          </div>
        </div>

        {/* Body Content: Register Form OR Dashboard OR Lookup */}
        <div className="p-6 pt-3">
          {error && (
            <div
              role="alert"
              className="mb-3.5 rounded-xl border border-[#ff2e93]/50 bg-[#2a0c1d] p-2.5 text-xs font-bold text-[#ff8ac2]"
            >
              {error}
            </div>
          )}

          {tab === "register" && (
            <form onSubmit={handleRegister} className="space-y-3 text-xs">
              <div>
                <label className="mb-1 block text-[11px] font-extrabold text-[#cbd5e1]">
                  Nama Lengkap
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Nama Lengkap Anda"
                  className="w-full rounded-xl border border-white/15 bg-[#060a14] px-3.5 py-2 text-xs font-semibold text-[#f1f5f9] focus:border-[#10b981] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block text-[11px] font-extrabold text-[#cbd5e1]">
                    Email Akun
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nama@email.com"
                    className="w-full rounded-xl border border-white/15 bg-[#060a14] px-3.5 py-2 text-xs font-semibold text-[#f1f5f9] focus:border-[#10b981] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-extrabold text-[#cbd5e1]">
                    WhatsApp (Pencairan)
                  </label>
                  <input
                    type="tel"
                    required
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(e.target.value)}
                    placeholder="081234567890"
                    className="w-full rounded-xl border border-white/15 bg-[#060a14] px-3.5 py-2 text-xs font-semibold text-[#f1f5f9] focus:border-[#10b981] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 flex items-center justify-between text-[11px] font-extrabold text-[#cbd5e1]">
                  <span>Pilihan Kode Referral Unik</span>
                  <span className="text-[10px] font-normal text-[#94a3b8]">Huruf &amp; angka tanpa spasi</span>
                </label>
                <div className="relative flex items-center">
                  <span className="absolute left-3 font-mono text-[11px] text-[#94a3b8]">?ref=</span>
                  <input
                    type="text"
                    required
                    minLength={3}
                    maxLength={24}
                    value={preferredCode}
                    onChange={(e) => setPreferredCode(e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, ""))}
                    placeholder="budi"
                    className="w-full rounded-xl border border-white/15 bg-[#060a14] pl-14 pr-3.5 py-2 font-mono text-xs font-bold text-[#10b981] focus:border-[#10b981] focus:outline-none"
                  />
                </div>
                {preferredCode && (
                  <p className="mt-1 text-[10px] text-[#94a3b8]">
                    Link kamu: <span className="text-[#10b981] font-mono">galoremotion.xyz/?ref={preferredCode}</span>
                  </p>
                )}
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-extrabold text-[#cbd5e1]">
                  Rekening / E-Wallet Pencairan Komisi
                </label>
                <input
                  type="text"
                  required
                  value={payoutMethod}
                  onChange={(e) => setPayoutMethod(e.target.value)}
                  placeholder="Contoh: BCA 1234567890 a/n Budi / GoPay 08123..."
                  className="w-full rounded-xl border border-white/15 bg-[#060a14] px-3.5 py-2 text-xs font-semibold text-[#f1f5f9] focus:border-[#10b981] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="galore-btn mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#10b981] to-[#059669] py-3 text-sm font-black text-white shadow-[0_0_20px_rgba(16,185,129,0.35)] disabled:opacity-50"
              >
                {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                Daftar &amp; Dapatkan Link Afiliasi
              </button>

              <div className="pt-2 text-center">
                <button
                  type="button"
                  onClick={() => setTab("lookup")}
                  className="text-[11px] font-bold text-[#94a3b8] hover:text-[#10b981] transition underline"
                >
                  Sudah terdaftar? Cek Saldo &amp; Link Afiliasi Saya
                </button>
              </div>
            </form>
          )}

          {tab === "lookup" && (
            <form onSubmit={handleLookup} className="space-y-3 text-xs">
              <div>
                <label className="mb-1 block text-[11px] font-extrabold text-[#cbd5e1]">
                  Masukkan Email atau Kode Referral Anda
                </label>
                <input
                  type="text"
                  required
                  value={lookupQuery}
                  onChange={(e) => setLookupQuery(e.target.value)}
                  placeholder="nama@email.com atau kode referral"
                  className="w-full rounded-xl border border-white/15 bg-[#060a14] px-3.5 py-2.5 text-xs font-semibold text-[#f1f5f9] focus:border-[#10b981] focus:outline-none"
                />
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setTab("register")}
                  className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-bold text-[#94a3b8] hover:text-white"
                >
                  Kembali
                </button>
                <button
                  type="submit"
                  disabled={isLookingUp}
                  className="galore-btn flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#10b981] to-[#059669] py-2.5 text-xs font-black text-white shadow-[0_0_15px_rgba(16,185,129,0.3)] disabled:opacity-50"
                >
                  {isLookingUp ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
                  Buka Dashboard
                </button>
              </div>
            </form>
          )}

          {tab === "dashboard" && affiliate && (
            <div className="space-y-4 text-xs">
              {/* Unique Referral Link Card with 1-click Copy */}
              <div className="rounded-2xl border border-[#10b981]/40 bg-[#061517] p-3.5">
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span className="text-[11px] font-extrabold text-[#a7f3d0]">
                    Link Afiliasi Unik Kamu:
                  </span>
                  <button
                    type="button"
                    onClick={handleShareWa}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-[#22ff88] hover:underline"
                  >
                    <Share2 className="h-3 w-3" />
                    Bagi ke WA
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={affiliateUrl}
                    className="w-full min-w-0 rounded-xl border border-white/15 bg-[#040810] px-3 py-2 font-mono text-[11px] font-bold text-[#10b981] select-all"
                  />
                  <button
                    type="button"
                    onClick={handleCopyLink}
                    className="galore-btn inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[#10b981]/70 bg-[#10b981] px-3.5 py-2 font-[var(--font-display)] text-xs font-black text-[#060913] shadow-[0_0_12px_rgba(16,185,129,0.35)]"
                  >
                    {copiedLink ? <Check className="h-3.5 w-3.5" /> : <ClipboardCopy className="h-3.5 w-3.5" />}
                    {copiedLink ? "Tersalin!" : "Salin Link"}
                  </button>
                </div>
              </div>

              {/* 4 Performance Metric Cards */}
              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-xl border border-white/10 bg-[#070b16] p-3">
                  <div className="flex items-center gap-1.5 text-[10px] font-bold text-[#94a3b8]">
                    <MousePointerClick className="h-3 w-3 text-[#00f0ff]" />
                    Total Klik
                  </div>
                  <p className="mt-1 font-mono text-base font-black text-[#f1f5f9] tabular-nums">
                    {affiliate.totalClicks || 0}
                  </p>
                </div>

                <div className="rounded-xl border border-white/10 bg-[#070b16] p-3">
                  <div className="flex items-center gap-1.5 text-[10px] font-bold text-[#94a3b8]">
                    <ShoppingBag className="h-3 w-3 text-[#facc15]" />
                    Penjualan Berhasil
                  </div>
                  <p className="mt-1 font-mono text-base font-black text-[#f1f5f9] tabular-nums">
                    {affiliate.sales.filter((s) => s.status !== "pending").length} <span className="text-[10px] text-[#94a3b8]">closing</span>
                  </p>
                </div>

                <div className="rounded-xl border border-[#10b981]/40 bg-[#061817] p-3">
                  <div className="flex items-center gap-1.5 text-[10px] font-bold text-[#a7f3d0]">
                    <Wallet className="h-3 w-3 text-[#10b981]" />
                    Saldo Siap Cair
                  </div>
                  <p className="mt-1 font-[var(--font-display)] text-base font-black text-[#10b981] tabular-nums">
                    {formatRupiah(affiliate.balance || 0)}
                  </p>
                </div>

                <div className="rounded-xl border border-white/10 bg-[#070b16] p-3">
                  <div className="flex items-center gap-1.5 text-[10px] font-bold text-[#94a3b8]">
                    <DollarSign className="h-3 w-3 text-[#94a3b8]" />
                    Total Dicairkan
                  </div>
                  <p className="mt-1 font-mono text-base font-black text-[#cbd5e1] tabular-nums">
                    {formatRupiah(affiliate.totalWithdrawn || 0)}
                  </p>
                </div>
              </div>

              {/* Payout Account & Request Payout Button */}
              <div className="rounded-xl border border-white/10 bg-[#070b16] p-3">
                <div className="flex items-center justify-between text-[11px] mb-1">
                  <span className="font-extrabold text-[#cbd5e1]">Rekening Penerima:</span>
                  <span className="font-mono text-[#a7f3d0] truncate max-w-[200px]">{affiliate.payoutMethod}</span>
                </div>
                <button
                  type="button"
                  onClick={handleRequestPayout}
                  disabled={affiliate.balance <= 0}
                  className="galore-btn mt-2 flex w-full items-center justify-center gap-2 rounded-xl border border-[#10b981]/70 bg-[#10b981] py-2 text-xs font-black text-[#060913] disabled:opacity-40"
                >
                  <DollarSign className="h-3.5 w-3.5" />
                  Tarik Komisi ({formatRupiah(affiliate.balance || 0)}) ke WhatsApp Admin
                </button>
              </div>

              {/* Recent Sales History */}
              <div>
                <p className="mb-1.5 font-[var(--font-display)] text-[11px] font-extrabold text-[#cbd5e1]">
                  Riwayat Komisi Penjualan ({affiliate.sales.length})
                </p>
                {affiliate.sales.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-white/10 p-3 text-center text-[10px] text-[#94a3b8]">
                    Belum ada komisi penjualan. Sebarkan link referral kamu ke teman atau media sosial untuk mulai dapat komisi!
                  </p>
                ) : (
                  <div className="max-h-36 space-y-1.5 overflow-y-auto pr-1">
                    {affiliate.sales.map((sale) => (
                      <div
                        key={sale.orderCode}
                        className="flex items-center justify-between rounded-lg border border-white/10 bg-[#040812] p-2 text-[11px]"
                      >
                        <div className="min-w-0">
                          <p className="font-bold text-[#f1f5f9] truncate">
                            {sale.planLabel || "Paket Member"} · <span className="font-mono text-[#00f0ff]">{sale.orderCode}</span>
                          </p>
                          <p className="text-[10px] text-[#94a3b8]">
                            {sale.buyerName} · {formatDate(sale.createdAt)}
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="font-mono font-black text-[#10b981] tabular-nums">
                            +{formatRupiah(sale.commissionAmount)}
                          </p>
                          <span className="text-[9px] font-bold text-[#a7f3d0]">
                            {sale.status === "approved" ? "Tersedia" : sale.status === "paid_to_affiliate" ? "Dicairkan" : "Menunggu"}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between pt-1 border-t border-white/10 text-[11px]">
                <button
                  type="button"
                  onClick={() => {
                    const targetQuery = `code=${encodeURIComponent(affiliate.code)}`;
                    getJson<{ affiliate: StoredAffiliate; affiliateUrl: string }>(`/api/affiliate/lookup?${targetQuery}`)
                      .then((res) => {
                        if (res?.affiliate) setAffiliate(res.affiliate);
                      })
                      .catch(() => {});
                  }}
                  className="inline-flex items-center gap-1 text-[#94a3b8] hover:text-[#10b981]"
                >
                  <RefreshCw className="h-3 w-3" />
                  Perbarui Data
                </button>

                <button
                  type="button"
                  onClick={() => {
                    localStorage.removeItem(STORAGE_AFFILIATE_CODE_KEY);
                    setAffiliate(null);
                    setTab("register");
                  }}
                  className="inline-flex items-center gap-1 text-[#ff8ac2] hover:underline"
                >
                  <LogOut className="h-3 w-3" />
                  Ganti Akun
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}

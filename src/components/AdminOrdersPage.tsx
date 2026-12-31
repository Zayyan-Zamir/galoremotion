import { useCallback, useEffect, useState } from "react";
import {
  ArrowLeft,
  BarChart3,
  Check,
  CheckCircle2,
  Copy,
  DollarSign,
  ExternalLink,
  Handshake,
  KeyRound,
  Loader2,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  Users,
  Wallet,
  X,
  XCircle,
} from "lucide-react";
import { StoredAffiliate } from "../types/affiliate";
import { AdminAnalyticsResponse } from "../types/analytics";
import { AdminMembershipOrder, MembershipOrderStatus } from "../types/membership";
import { getJson, postJson } from "../utils/apiClient";
import { AdminTrafficPanel } from "./AdminTrafficPanel";

interface AdminOrdersPageProps {
  onBackBeranda: () => void;
}

function formatRupiah(value: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(value);
}

const FILTER_TABS: { id: "all" | MembershipOrderStatus; label: string }[] = [
  { id: "all", label: "Semua" },
  { id: "pending_verification", label: "Perlu Verifikasi" },
  { id: "awaiting_payment", label: "Menunggu Bayar" },
  { id: "active", label: "Aktif" },
  { id: "rejected", label: "Ditolak" },
];

export function AdminOrdersPage({ onBackBeranda }: AdminOrdersPageProps) {
  const [adminKeyInput, setAdminKeyInput] = useState("");
  const [activeAdminKey, setActiveAdminKey] = useState("");
  const [activeAdminTab, setActiveAdminTab] = useState<"orders" | "affiliates" | "traffic">("orders");
  const [orders, setOrders] = useState<AdminMembershipOrder[]>([]);
  const [affiliates, setAffiliates] = useState<StoredAffiliate[]>([]);
  const [analytics, setAnalytics] = useState<AdminAnalyticsResponse | null>(null);
  const [filter, setFilter] = useState<"all" | MembershipOrderStatus>("all");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busyCode, setBusyCode] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [previewProof, setPreviewProof] = useState<string | null>(null);
  const [grantEmail, setGrantEmail] = useState("");
  const [grantAmount, setGrantAmount] = useState("1500");
  const [grantNote, setGrantNote] = useState("Bonus Token AI dari Admin");
  const [isGranting, setIsGranting] = useState(false);
  const [grantSuccess, setGrantSuccess] = useState<string | null>(null);

  // Affiliate payout recording modal state
  const [payoutModalAffiliate, setPayoutModalAffiliate] = useState<StoredAffiliate | null>(null);
  const [payoutAmountInput, setPayoutAmountInput] = useState("");
  const [payoutNoteInput, setPayoutNoteInput] = useState("");
  const [isSubmittingPayout, setIsSubmittingPayout] = useState(false);
  const [payoutSuccessMessage, setPayoutSuccessMessage] = useState<string | null>(null);

  const fetchOrders = useCallback(async (keyToUse: string) => {
    setError(null);
    setIsLoading(true);
    try {
      const [orderRes, affRes, analyticsRes] = await Promise.all([
        getJson<{ orders: AdminMembershipOrder[] }>("/api/admin/orders", {
          "x-admin-key": keyToUse,
        }),
        getJson<{ affiliates: StoredAffiliate[] }>("/api/admin/affiliates", {
          "x-admin-key": keyToUse,
        }).catch(() => ({ affiliates: [] })),
        getJson<AdminAnalyticsResponse>("/api/admin/analytics", {
          "x-admin-key": keyToUse,
        }).catch(() => null),
      ]);
      setOrders(orderRes.orders || []);
      setAffiliates(affRes.affiliates || []);
      setAnalytics(analyticsRes);
      setActiveAdminKey(keyToUse);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal membuka panel admin.");
      setActiveAdminKey("");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    try {
      const saved = sessionStorage.getItem("galore_admin_key_v1");
      if (saved) {
        setAdminKeyInput(saved);
        fetchOrders(saved);
      }
    } catch {
      // ignore sessionStorage issues
    }
  }, [fetchOrders]);

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    const key = adminKeyInput.trim();
    if (!key) return;
    await fetchOrders(key);
    try {
      sessionStorage.setItem("galore_admin_key_v1", key);
    } catch {
      // ignore
    }
  };

  const handleApprove = async (orderCode: string) => {
    setBusyCode(orderCode);
    setError(null);
    try {
      const data = await postJson<{ order: AdminMembershipOrder }>(
        `/api/admin/orders/${encodeURIComponent(orderCode)}/approve`,
        {},
        { "x-admin-key": activeAdminKey }
      );
      setOrders((prev) =>
        prev.map((o) => (o.orderCode === orderCode ? data.order : o))
      );
      // Refresh affiliates if this order had a referral
      getJson<{ affiliates: StoredAffiliate[] }>("/api/admin/affiliates", {
        "x-admin-key": activeAdminKey,
      })
        .then((d) => setAffiliates(d.affiliates || []))
        .catch(() => {});
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyetujui order.");
    } finally {
      setBusyCode(null);
    }
  };

  const handleRecordPayout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payoutModalAffiliate) return;
    const amountNum = Number(payoutAmountInput);
    if (!Number.isFinite(amountNum) || amountNum <= 0) {
      setError("Nominal pencairan harus lebih dari 0.");
      return;
    }
    setIsSubmittingPayout(true);
    setError(null);
    try {
      const data = await postJson<{ ok: boolean; affiliate: StoredAffiliate }>(
        `/api/admin/affiliates/${encodeURIComponent(payoutModalAffiliate.code)}/payout`,
        {
          amount: amountNum,
          note: payoutNoteInput.trim() || "Pencairan komisi via transfer",
        },
        { "x-admin-key": activeAdminKey }
      );
      setAffiliates((prev) =>
        prev.map((a) => (a.code === data.affiliate.code ? data.affiliate : a))
      );
      setPayoutSuccessMessage(
        `Pencairan ${formatRupiah(amountNum)} untuk ${data.affiliate.fullName} (${data.affiliate.code}) berhasil dicatat!`
      );
      setPayoutModalAffiliate(null);
      setPayoutAmountInput("");
      setPayoutNoteInput("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mencatat pencairan komisi.");
    } finally {
      setIsSubmittingPayout(false);
    }
  };

  const handleReject = async (
    orderCode: string,
    status?: MembershipOrderStatus
  ) => {
    setBusyCode(orderCode);
    setError(null);
    const reason =
      status === "awaiting_payment"
        ? "Pesanan dibatalkan karena belum ada pembayaran."
        : "Bukti transfer belum ditemukan atau nominal belum sesuai.";
    try {
      const data = await postJson<{ order: AdminMembershipOrder }>(
        `/api/admin/orders/${encodeURIComponent(orderCode)}/reject`,
        { reason },
        { "x-admin-key": activeAdminKey }
      );
      setOrders((prev) =>
        prev.map((o) => (o.orderCode === orderCode ? data.order : o))
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menolak order.");
    } finally {
      setBusyCode(null);
    }
  };

  const handleGrantTokens = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setGrantSuccess(null);
    const email = grantEmail.trim();
    const amount = Number(grantAmount);
    if (!email || !Number.isFinite(amount) || amount < 1) {
      setError("Masukkan email valid dan jumlah token minimal 1.");
      return;
    }
    setIsGranting(true);
    try {
      const data = await postJson<{ ok: boolean; email: string; balance: number }>(
        "/api/admin/tokens/grant",
        { email, amount, note: grantNote.trim() || "Bonus Token AI dari Admin" },
        { "x-admin-key": activeAdminKey }
      );
      setGrantSuccess(
        `Berhasil menambahkan ${Math.round(amount).toLocaleString("id-ID")} token ke ${data.email} (Saldo baru: ${data.balance.toLocaleString("id-ID")} token).`
      );
      setGrantEmail("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menambahkan token.");
    } finally {
      setIsGranting(false);
    }
  };

  const handleCopyAccessInfo = async (order: AdminMembershipOrder) => {
    const origin =
      typeof window !== "undefined" ? window.location.origin : "https://galoremotion.xyz";
    const text = `Pembayaran Paid Member Galore Motion sudah aktif!\nEmail: ${order.email}\nKode Akses Member: ${order.memberPass}\nAktifkan di: ${origin}/konfirmasi`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedCode(order.orderCode);
      setTimeout(() => setCopiedCode(null), 2000);
    } catch {
      // ignore
    }
  };

  const filteredOrders =
    filter === "all" ? orders : orders.filter((o) => o.status === filter);

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBackBeranda}
          className="inline-flex items-center gap-2 text-xs font-extrabold text-[#94a3b8] transition hover:text-[#00f0ff]"
        >
          <ArrowLeft className="h-4 w-4" />
          Kembali ke Beranda
        </button>

        {activeAdminKey && (
          <button
            type="button"
            onClick={() => fetchOrders(activeAdminKey)}
            disabled={isLoading}
            className="galore-btn inline-flex items-center gap-2 rounded-xl border-white/20 bg-[#141c31] px-3.5 py-2 text-xs font-extrabold text-[#f1f5f9] hover:border-[#00f0ff]"
          >
            <RefreshCw className={`h-3.5 w-3.5 text-[#00f0ff] ${isLoading ? "animate-spin" : ""}`} />
            Muat Ulang Data
          </button>
        )}
      </div>

      <section className="max-w-2xl space-y-1.5">
        <p className="text-[11px] font-extrabold tracking-wide text-[#00f0ff] sm:text-xs">
          Verifikasi Pembayaran · /admingaloremotion
        </p>
        <h1 className="font-[var(--font-display)] text-2xl font-extrabold text-[#f1f5f9] sm:text-3xl">
          Panel Verifikasi Paid Member
        </h1>
        <p className="text-xs text-[#94a3b8] sm:text-sm">
          Periksa bukti transfer dari halaman konfirmasi dan aktifkan Kode Akses Member.
        </p>
      </section>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-[#ff2e93]/55 bg-[#2a0c1d] px-4 py-3 text-xs font-bold text-[#ff8ac2]"
        >
          {error}
        </div>
      )}

      {!activeAdminKey ? (
        <form onSubmit={handleUnlock} className="galore-card max-w-md space-y-4 p-6">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-[#00f0ff]" />
            <h2 className="font-[var(--font-display)] text-lg font-extrabold text-[#f1f5f9]">
              Masuk Panel Admin
            </h2>
          </div>
          <p className="text-xs text-[#94a3b8]">
            Masukkan nilai <code className="font-mono text-[#00f0ff]">ADMIN_KEY</code> yang Anda atur pada file{" "}
            <code className="font-mono text-[#f1f5f9]">.env</code> server.
          </p>
          <input
            type="password"
            required
            value={adminKeyInput}
            onChange={(e) => setAdminKeyInput(e.target.value)}
            placeholder="Masukkan ADMIN_KEY"
            className="w-full rounded-xl border border-white/15 bg-[#070912] px-3.5 py-2.5 text-sm text-[#f1f5f9] focus:border-[#00f0ff] focus:outline-none"
          />
          <button
            type="submit"
            disabled={isLoading}
            className="galore-btn flex w-full items-center justify-center gap-2 rounded-xl border-[#00f0ff]/70 bg-[#00f0ff] px-5 py-2.5 text-sm font-extrabold text-[#060913]"
          >
            {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
            Buka Daftar Konfirmasi
          </button>
        </form>
      ) : (
        <div className="space-y-4">
          {/* Manual Token AI Grant Card */}
          <form onSubmit={handleGrantTokens} className="galore-card space-y-3 p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[#00f0ff]" />
                <h2 className="font-[var(--font-display)] text-sm font-extrabold text-[#f1f5f9]">
                  Kirim / Tambah Token AI ke Akun (Untuk ElevenLabs Pro &amp; AI Server)
                </h2>
              </div>
            </div>
            <div className="grid gap-2.5 sm:grid-cols-[1.4fr_0.7fr_1.2fr_auto]">
              <input
                type="email"
                required
                value={grantEmail}
                onChange={(e) => setGrantEmail(e.target.value)}
                placeholder="Email user (mis. nama@gmail.com)"
                className="rounded-xl border border-white/15 bg-[#070912] px-3 py-2 text-xs text-[#f1f5f9] focus:border-[#00f0ff] focus:outline-none"
              />
              <input
                type="number"
                min={1}
                max={1000000}
                required
                value={grantAmount}
                onChange={(e) => setGrantAmount(e.target.value)}
                placeholder="1500"
                className="rounded-xl border border-white/15 bg-[#070912] px-3 py-2 text-xs font-mono text-[#00f0ff] focus:border-[#00f0ff] focus:outline-none"
              />
              <input
                type="text"
                value={grantNote}
                onChange={(e) => setGrantNote(e.target.value)}
                placeholder="Keterangan"
                className="rounded-xl border border-white/15 bg-[#070912] px-3 py-2 text-xs text-[#f1f5f9] focus:border-[#00f0ff] focus:outline-none"
              />
              <button
                type="submit"
                disabled={isGranting}
                className="galore-btn inline-flex items-center justify-center gap-1.5 rounded-xl border-[#00f0ff]/70 bg-[#00f0ff] px-4 py-2 text-xs font-extrabold text-[#060913] disabled:opacity-50 whitespace-nowrap"
              >
                {isGranting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                Kirim Token
              </button>
            </div>
            {grantSuccess && (
              <p className="text-xs font-bold text-[#22ff88]">{grantSuccess}</p>
            )}
          </form>

          {payoutSuccessMessage && (
            <div
              role="alert"
              className="flex items-center justify-between rounded-xl border border-emerald-500/50 bg-emerald-950/40 px-4 py-3 text-xs font-bold text-emerald-300"
            >
              <span>{payoutSuccessMessage}</span>
              <button
                type="button"
                onClick={() => setPayoutSuccessMessage(null)}
                className="text-emerald-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* Main Admin Mode Switcher */}
          <div className="flex flex-wrap gap-2 border-b border-white/10 pb-3">
            <button
              type="button"
              onClick={() => setActiveAdminTab("orders")}
              className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-xs font-extrabold transition ${
                activeAdminTab === "orders"
                  ? "border-[#00f0ff] bg-[#00f0ff]/15 text-[#00f0ff] shadow-[0_0_16px_rgba(0,240,255,0.2)]"
                  : "border-white/10 bg-[#090e1c] text-[#94a3b8] hover:text-white"
              }`}
            >
              <Users className="h-4 w-4" />
              <span>Pesanan Member ({orders.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveAdminTab("affiliates")}
              className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-xs font-extrabold transition ${
                activeAdminTab === "affiliates"
                  ? "border-emerald-500 bg-emerald-950/50 text-emerald-400 shadow-[0_0_16px_rgba(16,185,129,0.25)]"
                  : "border-white/10 bg-[#090e1c] text-[#94a3b8] hover:text-white"
              }`}
            >
              <Handshake className="h-4 w-4 text-emerald-400" />
              <span>Mitra Afiliasi ({affiliates.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveAdminTab("traffic")}
              className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-xs font-extrabold transition ${
                activeAdminTab === "traffic"
                  ? "border-[#22ff88] bg-[#0b231b] text-[#22ff88] shadow-[0_0_16px_rgba(34,255,136,0.22)]"
                  : "border-white/10 bg-[#090e1c] text-[#94a3b8] hover:text-white"
              }`}
            >
              <BarChart3 className="h-4 w-4 text-[#22ff88]" />
              <span>
                Traffic Web
                {analytics ? ` (${analytics.today.uniqueVisitors} hari ini)` : ""}
              </span>
            </button>
          </div>

          {activeAdminTab === "traffic" ? (
            <AdminTrafficPanel analytics={analytics} isLoading={isLoading} />
          ) : activeAdminTab === "orders" ? (
            <div className="space-y-4">
              {/* Filter Tabs */}
              <div className="flex flex-wrap gap-1.5 rounded-2xl border border-white/15 bg-[#070912] p-1.5">
                {FILTER_TABS.map((t) => {
                  const active = filter === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setFilter(t.id)}
                      className={`rounded-xl px-3.5 py-1.5 text-xs font-extrabold transition ${
                        active
                          ? "bg-[#00f0ff] text-[#060913]"
                          : "text-[#94a3b8] hover:text-[#f1f5f9]"
                      }`}
                    >
                      {t.label}
                    </button>
                  );
                })}
              </div>

              {filteredOrders.length === 0 ? (
                <div className="galore-card p-6 text-center text-xs text-[#94a3b8]">
                  Belum ada data pendaftaran atau konfirmasi pada kategori ini.
                </div>
              ) : (
                <div className="grid gap-4">
                  {filteredOrders.map((ord) => (
                    <article key={ord.orderCode} className="galore-card p-5">
                      <div className="flex flex-wrap items-start justify-between gap-4">
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="font-mono font-bold text-[#00f0ff] tabular-nums">
                              {ord.orderCode}
                            </span>
                            <span className="text-white/25">·</span>
                            <span className="font-extrabold text-[#f1f5f9]">{ord.planLabel}</span>
                            <span className="text-white/25">·</span>
                            <span className="font-mono font-bold text-[#facc15] tabular-nums">
                              {formatRupiah(ord.amountPaid || ord.exactAmount)}
                            </span>
                            {ord.referralCode && (
                              <>
                                <span className="text-white/25">·</span>
                                <span className="inline-flex items-center gap-1 rounded-md border border-emerald-500/40 bg-emerald-950/40 px-2 py-0.5 text-[11px] font-bold text-emerald-300">
                                  <Handshake className="h-3 w-3 text-emerald-400" />
                                  Ref: <strong className="font-mono text-white">{ord.referralCode}</strong>
                                  {typeof ord.commissionAmount === "number" && ord.commissionAmount > 0 && (
                                    <span className="text-emerald-400 font-extrabold font-mono ml-1">
                                      ({formatRupiah(ord.commissionAmount)})
                                    </span>
                                  )}
                                </span>
                              </>
                            )}
                          </div>

                          <p className="text-sm font-bold text-[#f1f5f9]">
                            {ord.fullName}{" "}
                            <span className="font-normal text-[#94a3b8]">({ord.email})</span>
                          </p>

                          <p className="text-xs text-[#94a3b8]">
                            WhatsApp: <span className="font-mono text-[#cbd5e1]">{ord.whatsapp}</span>
                            {ord.senderName ? ` · Pengirim: ${ord.senderName}` : ""}
                            {ord.paymentMethod ? ` · ${ord.paymentMethod}` : ""}
                            {ord.transferDate ? ` · ${ord.transferDate}` : ""}
                          </p>

                          {ord.notes && (
                            <p className="text-xs text-[#cbd5e1]">Catatan: {ord.notes}</p>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          {ord.proofDataUrl && (
                            <button
                              type="button"
                              onClick={() => setPreviewProof(ord.proofDataUrl || null)}
                              className="rounded-xl border border-white/20 bg-[#141c31] px-3 py-1.5 text-xs font-extrabold text-[#f1f5f9] hover:border-[#00f0ff]"
                            >
                              Lihat Bukti
                            </button>
                          )}

                          {ord.status !== "active" && (
                            <button
                              type="button"
                              disabled={busyCode === ord.orderCode}
                              onClick={() => handleApprove(ord.orderCode)}
                              className="galore-btn inline-flex items-center gap-1.5 rounded-xl border-[#22ff88]/70 bg-[#22ff88] px-3.5 py-1.5 text-xs font-extrabold text-[#060913] disabled:opacity-50"
                            >
                              <Check className="h-3.5 w-3.5" />
                              Setujui & Aktifkan
                            </button>
                          )}

                          {(ord.status === "pending_verification" ||
                            ord.status === "awaiting_payment") && (
                            <button
                              type="button"
                              disabled={busyCode === ord.orderCode}
                              onClick={() => handleReject(ord.orderCode, ord.status)}
                              className="inline-flex items-center gap-1.5 rounded-xl border border-[#ff2e93]/50 bg-[#2a0c1d] px-3 py-1.5 text-xs font-extrabold text-[#ff8ac2] hover:bg-[#ff2e93] hover:text-white disabled:opacity-50"
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              Tolak
                            </button>
                          )}
                        </div>
                      </div>

                      {ord.status === "active" && ord.memberPass && (
                        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#22ff88]/45 bg-[#091f17] px-4 py-2.5 text-xs">
                          <div>
                            <span className="font-extrabold text-[#22ff88]">Member Aktif · Kode Akses: </span>
                            <span className="font-mono font-bold text-[#f1f5f9]">{ord.memberPass}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleCopyAccessInfo(ord)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-[#22ff88]/40 bg-[#070912] px-3 py-1 font-extrabold text-[#22ff88] hover:bg-[#22ff88] hover:text-[#060913]"
                          >
                            <Copy className="h-3.5 w-3.5" />
                            {copiedCode === ord.orderCode ? "Info Tersalin" : "Salin Info Aktivasi"}
                          </button>
                        </div>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </div>
          ) : (
            /* TAB 2: MITRA AFILIASI MANAGEMENT */
            <div className="space-y-4">
              {/* Affiliate Global Metrics */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
                <div className="rounded-2xl border border-white/10 bg-[#090e1c] p-3.5">
                  <p className="text-[11px] font-bold text-[#94a3b8]">Total Mitra</p>
                  <p className="mt-1 font-mono text-xl font-extrabold text-[#f1f5f9] tabular-nums">
                    {affiliates.length}
                  </p>
                </div>
                <div className="rounded-2xl border border-emerald-500/35 bg-emerald-950/20 p-3.5">
                  <p className="text-[11px] font-bold text-emerald-400">Siap Dicairkan</p>
                  <p className="mt-1 font-mono text-xl font-extrabold text-emerald-400 tabular-nums">
                    {formatRupiah(affiliates.reduce((sum, a) => sum + (a.balance || 0), 0))}
                  </p>
                </div>
                <div className="rounded-2xl border border-white/10 bg-[#090e1c] p-3.5">
                  <p className="text-[11px] font-bold text-[#94a3b8]">Sudah Dicairkan</p>
                  <p className="mt-1 font-mono text-xl font-extrabold text-[#cbd5e1] tabular-nums">
                    {formatRupiah(affiliates.reduce((sum, a) => sum + (a.totalWithdrawn || 0), 0))}
                  </p>
                </div>
                <div className="rounded-2xl border border-[#00f0ff]/30 bg-[#00f0ff]/5 p-3.5">
                  <p className="text-[11px] font-bold text-[#00f0ff]">Total Closing</p>
                  <p className="mt-1 font-mono text-xl font-extrabold text-[#00f0ff] tabular-nums">
                    {affiliates.reduce((sum, a) => sum + (a.totalOrders || 0), 0)}
                  </p>
                </div>
              </div>

              {affiliates.length === 0 ? (
                <div className="galore-card p-8 text-center text-xs text-[#94a3b8]">
                  Belum ada mitra affiliate yang mendaftar. Bagikan link program affiliate kepada kreator Anda!
                </div>
              ) : (
                <div className="grid gap-4">
                  {affiliates.map((aff) => {
                    const cleanPhone = aff.whatsapp.replace(/\D/g, "");
                    const waLink = cleanPhone
                      ? `https://wa.me/${cleanPhone.startsWith("0") ? "62" + cleanPhone.slice(1) : cleanPhone}?text=${encodeURIComponent(
                          `Halo ${aff.fullName}, ini Admin Galore Motion terkait akun affiliate Anda (${aff.code}).`
                        )}`
                      : null;

                    return (
                      <article key={aff.code} className="galore-card p-5 space-y-4">
                        <div className="flex flex-wrap items-start justify-between gap-4">
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="rounded-lg border border-emerald-500/50 bg-emerald-950/60 px-2.5 py-1 font-mono text-xs font-black text-emerald-400">
                                {aff.code}
                              </span>
                              <span className="font-[var(--font-display)] text-base font-extrabold text-[#f1f5f9]">
                                {aff.fullName}
                              </span>
                            </div>

                            <p className="text-xs text-[#94a3b8]">
                              Email: <span className="text-[#cbd5e1]">{aff.email}</span>
                              {" · "}
                              WhatsApp:{" "}
                              {waLink ? (
                                <a
                                  href={waLink}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="font-mono text-[#00f0ff] underline hover:text-[#22ff88]"
                                >
                                  {aff.whatsapp}
                                </a>
                              ) : (
                                <span className="font-mono text-[#cbd5e1]">{aff.whatsapp}</span>
                              )}
                            </p>

                            <p className="text-xs text-[#cbd5e1]">
                              <span className="font-bold text-[#94a3b8]">Rekening/E-Wallet Payout: </span>
                              <span className="font-medium text-[#f1f5f9]">{aff.payoutMethod || "-"}</span>
                            </p>
                          </div>

                          {/* Quick Payout Button */}
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setPayoutModalAffiliate(aff);
                                setPayoutAmountInput(String(aff.balance || ""));
                                setPayoutNoteInput(`Pencairan komisi affiliate ${aff.code}`);
                              }}
                              disabled={aff.balance <= 0}
                              className="galore-btn inline-flex items-center gap-1.5 rounded-xl border-emerald-500/70 bg-emerald-500 px-3.5 py-2 text-xs font-extrabold text-[#060913] disabled:opacity-40"
                            >
                              <DollarSign className="h-3.5 w-3.5" />
                              <span>Catat Pencairan Komisi</span>
                            </button>
                          </div>
                        </div>

                        {/* Financial and Traffic Stats */}
                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 rounded-xl border border-white/10 bg-[#070912] p-3 text-xs">
                          <div>
                            <span className="text-[#94a3b8]">Klik Link: </span>
                            <span className="font-mono font-bold text-[#f1f5f9] tabular-nums">
                              {aff.totalClicks}
                            </span>
                          </div>
                          <div>
                            <span className="text-[#94a3b8]">Total Closing: </span>
                            <span className="font-mono font-bold text-[#00f0ff] tabular-nums">
                              {aff.totalOrders}
                            </span>
                          </div>
                          <div>
                            <span className="text-[#94a3b8]">Saldo Siap Cair: </span>
                            <span className="font-mono font-bold text-emerald-400 tabular-nums">
                              {formatRupiah(aff.balance)}
                            </span>
                          </div>
                          <div>
                            <span className="text-[#94a3b8]">Total Diterima: </span>
                            <span className="font-mono font-bold text-[#cbd5e1] tabular-nums">
                              {formatRupiah(aff.totalWithdrawn)}
                            </span>
                          </div>
                        </div>

                        {/* Recent Sales History Preview */}
                        {aff.sales && aff.sales.length > 0 && (
                          <div className="space-y-1.5 border-t border-white/10 pt-3">
                            <p className="text-[11px] font-bold text-[#94a3b8]">Riwayat Penjualan Terbaru ({aff.sales.length}):</p>
                            <div className="max-h-36 overflow-y-auto space-y-1 pr-1 text-xs">
                              {aff.sales.slice(-5).reverse().map((sale, i) => (
                                <div
                                  key={i}
                                  className="flex items-center justify-between rounded-lg border border-white/5 bg-[#0a0f1d] px-3 py-1.5 text-[11px]"
                                >
                                  <div>
                                    <span className="font-mono text-[#00f0ff]">{sale.orderCode}</span>
                                    <span className="text-white/20 mx-1.5">·</span>
                                    <span className="font-semibold text-[#f1f5f9]">{sale.planLabel}</span>
                                    <span className="text-white/20 mx-1.5">·</span>
                                    <span className="text-[#94a3b8]">{sale.buyerName}</span>
                                  </div>
                                  <div className="font-mono font-bold text-emerald-400">
                                    +{formatRupiah(sale.commissionAmount)}
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Affiliate Payout Recording Modal */}
      {payoutModalAffiliate && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setPayoutModalAffiliate(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="galore-card w-full max-w-md space-y-4 p-6"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2">
                <Wallet className="h-5 w-5 text-emerald-400" />
                <h3 className="font-[var(--font-display)] text-base font-extrabold text-[#f1f5f9]">
                  Catat Pencairan Komisi Afiliasi
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPayoutModalAffiliate(null)}
                className="text-[#94a3b8] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="rounded-xl border border-emerald-500/35 bg-emerald-950/20 p-3.5 text-xs space-y-1">
              <p className="font-bold text-[#f1f5f9]">
                Mitra: {payoutModalAffiliate.fullName} ({payoutModalAffiliate.code})
              </p>
              <p className="text-[#94a3b8]">
                Tujuan Transfer: <span className="font-mono text-emerald-300 font-bold">{payoutModalAffiliate.payoutMethod || "-"}</span>
              </p>
              <p className="text-[#94a3b8]">
                Saldo Tersedia: <strong className="font-mono text-emerald-400">{formatRupiah(payoutModalAffiliate.balance)}</strong>
              </p>
            </div>

            <form onSubmit={handleRecordPayout} className="space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-extrabold text-[#cbd5e1]">
                  Nominal Pencairan (Rp)
                </label>
                <div className="relative">
                  <input
                    type="number"
                    min={1}
                    max={payoutModalAffiliate.balance}
                    required
                    value={payoutAmountInput}
                    onChange={(e) => setPayoutAmountInput(e.target.value)}
                    placeholder="Contoh: 100000"
                    className="w-full rounded-xl border border-white/15 bg-[#070912] px-3.5 py-2.5 font-mono text-sm text-emerald-400 focus:border-emerald-400 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setPayoutAmountInput(String(payoutModalAffiliate.balance))}
                    className="absolute right-2 top-2 rounded-lg bg-emerald-500/20 px-2 py-1 text-[10px] font-extrabold text-emerald-300 hover:bg-emerald-500 hover:text-[#060913]"
                  >
                    Semua ({formatRupiah(payoutModalAffiliate.balance)})
                  </button>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-extrabold text-[#cbd5e1]">
                  Catatan / Bukti Transfer
                </label>
                <input
                  type="text"
                  value={payoutNoteInput}
                  onChange={(e) => setPayoutNoteInput(e.target.value)}
                  placeholder="Mis. Transfer via BCA Ref #123456"
                  className="w-full rounded-xl border border-white/15 bg-[#070912] px-3.5 py-2.5 text-xs text-[#f1f5f9] focus:border-[#00f0ff] focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setPayoutModalAffiliate(null)}
                  className="rounded-xl border border-white/15 bg-[#141c31] px-4 py-2 text-xs font-bold text-[#cbd5e1]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingPayout}
                  className="galore-btn inline-flex items-center gap-1.5 rounded-xl border-emerald-500/70 bg-emerald-500 px-4 py-2 text-xs font-extrabold text-[#060913] disabled:opacity-50"
                >
                  {isSubmittingPayout ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  )}
                  <span>Konfirmasi Pencairan</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {previewProof && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setPreviewProof(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="galore-card max-h-[90vh] max-w-lg space-y-3 overflow-auto p-4"
          >
            <img src={previewProof} alt="Bukti transfer member" className="w-full rounded-xl object-contain" />
            <button
              type="button"
              onClick={() => setPreviewProof(null)}
              className="w-full rounded-xl border border-white/20 bg-[#141c31] py-2 text-xs font-extrabold text-[#f1f5f9]"
            >
              Tutup Gambar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

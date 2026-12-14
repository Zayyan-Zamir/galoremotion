import { useCallback, useEffect, useState } from "react";
import {
  ArrowLeft,
  Check,
  Copy,
  KeyRound,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  XCircle,
} from "lucide-react";
import { AdminMembershipOrder, MembershipOrderStatus } from "../types/membership";
import { getJson, postJson } from "../utils/apiClient";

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
  const [orders, setOrders] = useState<AdminMembershipOrder[]>([]);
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

  const fetchOrders = useCallback(async (keyToUse: string) => {
    setError(null);
    setIsLoading(true);
    try {
      const data = await getJson<{ orders: AdminMembershipOrder[] }>("/api/admin/orders", {
        "x-admin-key": keyToUse,
      });
      setOrders(data.orders || []);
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
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyetujui order.");
    } finally {
      setBusyCode(null);
    }
  };

  const handleReject = async (orderCode: string) => {
    setBusyCode(orderCode);
    setError(null);
    try {
      const data = await postJson<{ order: AdminMembershipOrder }>(
        `/api/admin/orders/${encodeURIComponent(orderCode)}/reject`,
        { reason: "Bukti transfer belum ditemukan atau nominal belum sesuai." },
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

                      {ord.status === "pending_verification" && (
                        <button
                          type="button"
                          disabled={busyCode === ord.orderCode}
                          onClick={() => handleReject(ord.orderCode)}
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

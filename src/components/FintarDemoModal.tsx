import { useState, useEffect } from "react";
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Film,
  KeyRound,
  Loader2,
  QrCode,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Video,
  X,
} from "lucide-react";
import { MembershipPlanId } from "../types/membership";

interface FintarDemoModalProps {
  open: boolean;
  onClose: () => void;
  onSuccessActivated: (planLabel: string) => void;
}

const FINTAR_CHANNELS = [
  { id: "QRIS", name: "QRIS All Payment (GoPay, OVO, DANA, BCA, QRIS)", icon: QrCode, fee: "Rp 0" },
  { id: "BCAVA", name: "BCA Virtual Account (Auto-Verify)", icon: KeyRound, fee: "Rp 4.000" },
  { id: "MANDIRIVA", name: "Mandiri Virtual Account", icon: KeyRound, fee: "Rp 4.000" },
  { id: "DANA", name: "DANA / ShopeePay E-Wallet", icon: Smartphone, fee: "1.5%" },
];

export function FintarDemoModal({ open, onClose, onSuccessActivated }: FintarDemoModalProps) {
  const [step, setStep] = useState<"form" | "invoice" | "success">("form");
  const [planId, setPlanId] = useState<MembershipPlanId>("yearly");
  const [fullName, setFullName] = useState("Budi Santoso");
  const [email, setEmail] = useState("budi.sandbox@fintar.id");
  const [whatsapp, setWhatsapp] = useState("081234567890");
  const [selectedChannel, setSelectedChannel] = useState("QRIS");
  const [isProcessing, setIsProcessing] = useState(false);
  const [isSimulatingPayment, setIsSimulatingPayment] = useState(false);
  const [countdown, setCountdown] = useState(86400); // 24 hours
  const [orderCode, setOrderCode] = useState("");
  const [copiedText, setCopiedText] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setStep("form");
      setOrderCode(`GLM-FINTAR-${Math.floor(100000 + Math.random() * 900000)}`);
    }
  }, [open]);

  useEffect(() => {
    if (step !== "invoice") return;
    const timer = setInterval(() => {
      setCountdown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [step]);

  if (!open) return null;

  const getPlanDetails = () => {
    switch (planId) {
      case "monthly":
        return { name: "Paket Bulanan Galore Motion", price: 57000, desc: "Akses 30 hari + Export 1080p unlimited" };
      case "credit_10":
        return { name: "Paket 12 Kredit AI", price: 10000, desc: "6x Ekspor video animasi AI" };
      case "credit_20":
        return { name: "Paket 26 Kredit AI", price: 20000, desc: "13x Ekspor video animasi AI" };
      case "yearly":
      default:
        return { name: "Paket Lifetime (Akses Selamanya)", price: 149000, desc: "Akses selamanya + Export 1080p unlimited + Update" };
    }
  };

  const plan = getPlanDetails();

  const handleCopy = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedText(label);
      setTimeout(() => setCopiedText(null), 2000);
    } catch {
      // ignore
    }
  };

  const handleCreateInvoice = (e: React.FormEvent) => {
    e.preventDefault();
    setIsProcessing(true);
    setTimeout(() => {
      setIsProcessing(false);
      setStep("invoice");
    }, 900);
  };

  const handleSimulateWebhookPaid = () => {
    setIsSimulatingPayment(true);
    setTimeout(() => {
      setIsSimulatingPayment(false);
      setStep("success");
      onSuccessActivated(plan.name);
    }, 1200);
  };

  const formatTime = (secs: number) => {
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60);
    const s = secs % 60;
    return `${h.toString().padStart(2, "0")}:${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md overflow-y-auto">
      <div className="relative w-full max-w-2xl rounded-3xl border border-[#00f0ff]/40 bg-[#060913] p-6 text-[#f1f5f9] shadow-[0_0_50px_rgba(0,240,255,0.2)] sm:p-8 my-auto">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-tr from-[#00f0ff] to-[#22ff88] text-[#060913] shadow-[0_0_15px_rgba(0,240,255,0.4)]">
              <Film className="h-6 w-6 stroke-[2.5]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-[var(--font-display)] text-lg font-extrabold text-white">
                  Simulasi Demo Checkout Fintar
                </h2>
                <span className="rounded-full bg-[#ff6a13]/20 px-2 py-0.5 font-mono text-[10px] font-bold text-[#ff9853] border border-[#ff6a13]/40">
                  SANDBOX
                </span>
              </div>
              <p className="text-xs text-[#94a3b8]">
                Video & Simulasi Interaktif untuk Pengajuan Payment Gateway Fintar
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 text-[#94a3b8] hover:bg-white/10 hover:text-white transition"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Step Indicator */}
        <div className="mt-4 flex items-center justify-center gap-2 text-xs font-bold text-[#94a3b8]">
          <span className={`rounded-full px-2.5 py-1 ${step === "form" ? "bg-[#00f0ff] text-[#060913]" : "bg-white/10 text-white"}`}>
            1. Data & Paket
          </span>
          <span>→</span>
          <span className={`rounded-full px-2.5 py-1 ${step === "invoice" ? "bg-[#00f0ff] text-[#060913]" : "bg-white/10 text-white"}`}>
            2. Pembayaran Fintar
          </span>
          <span>→</span>
          <span className={`rounded-full px-2.5 py-1 ${step === "success" ? "bg-[#22ff88] text-[#060913]" : "bg-white/10 text-white"}`}>
            3. Webhook & Sukses
          </span>
        </div>

        {/* STEP 1: FORM */}
        {step === "form" && (
          <form onSubmit={handleCreateInvoice} className="mt-5 space-y-4">
            <div className="rounded-2xl border border-white/10 bg-[#0a0f1e] p-4 space-y-3">
              <label className="block text-xs font-extrabold text-[#00f0ff]">Pilih Paket Langganan / Kredit</label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {[
                  { id: "yearly" as const, name: "Paket Lifetime", price: "Rp 149.000", badge: "Populer" },
                  { id: "monthly" as const, name: "Paket Bulanan", price: "Rp 57.000", badge: "Hemat" },
                  { id: "credit_10" as const, name: "12 Kredit AI", price: "Rp 10.000", badge: "Cepat" },
                  { id: "credit_20" as const, name: "26 Kredit AI", price: "Rp 20.000", badge: "Terlaris" },
                ].map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPlanId(p.id)}
                    className={`flex items-center justify-between rounded-xl border p-3 text-left transition ${
                      planId === p.id
                        ? "border-[#00f0ff] bg-[#00f0ff]/10 text-white shadow-[0_0_12px_rgba(0,240,255,0.25)]"
                        : "border-white/10 bg-[#070912] text-[#cbd5e1] hover:border-white/30"
                    }`}
                  >
                    <div>
                      <p className="text-xs font-bold">{p.name}</p>
                      <p className="font-mono text-xs font-extrabold text-[#22ff88]">{p.price}</p>
                    </div>
                    <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-bold text-[#facc15]">{p.badge}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-[#94a3b8]">Nama Lengkap (Sandbox)</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full rounded-xl border border-white/15 bg-[#070912] px-3.5 py-2 text-xs font-bold text-white focus:border-[#00f0ff] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-[#94a3b8]">Email (Sandbox)</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl border border-white/15 bg-[#070912] px-3.5 py-2 text-xs font-bold text-white focus:border-[#00f0ff] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-[#94a3b8]">Nomor WhatsApp</label>
              <input
                type="text"
                required
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-[#070912] px-3.5 py-2 text-xs font-bold text-white focus:border-[#00f0ff] focus:outline-none"
              />
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-extrabold text-[#00f0ff]">Pilih Metode Pembayaran Fintar</label>
              <div className="space-y-2">
                {FINTAR_CHANNELS.map((ch) => {
                  const IconComp = ch.icon;
                  const active = selectedChannel === ch.id;
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => setSelectedChannel(ch.id)}
                      className={`flex w-full items-center justify-between rounded-xl border p-3 transition ${
                        active
                          ? "border-[#22ff88] bg-[#22ff88]/10 text-white shadow-[0_0_12px_rgba(34,255,136,0.25)]"
                          : "border-white/10 bg-[#070912] text-[#cbd5e1] hover:border-white/30"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <IconComp className={`h-4 w-4 ${active ? "text-[#22ff88]" : "text-[#94a3b8]"}`} />
                        <span className="text-xs font-bold">{ch.name}</span>
                      </div>
                      <span className="font-mono text-xs font-extrabold text-[#facc15]">{ch.fee}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="submit"
              disabled={isProcessing}
              className="galore-btn mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#00f0ff] to-[#22ff88] px-4 py-3 text-xs font-extrabold text-[#060913] shadow-[0_0_20px_rgba(0,240,255,0.35)] hover:brightness-110 disabled:opacity-50"
            >
              {isProcessing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              {isProcessing ? "Menghubungkan ke API Fintar Sandbox..." : `Buat Invoice Pembayaran (${formatRupiah(plan.price)})`}
            </button>
          </form>
        )}

        {/* STEP 2: INVOICE / PAYMENT GATEWAY DISPLAY */}
        {step === "invoice" && (
          <div className="mt-5 space-y-4">
            <div className="rounded-2xl border border-white/12 bg-[#0a0f1e] p-5 text-center">
              <div className="inline-flex items-center gap-2 rounded-full bg-[#00f0ff]/15 px-3 py-1 font-mono text-xs font-extrabold text-[#00f0ff]">
                <span>Fintar Sandbox Gateway</span>
                <span>•</span>
                <span>{orderCode}</span>
              </div>
              <h3 className="mt-2 font-[var(--font-display)] text-lg font-extrabold text-white">{plan.name}</h3>
              <p className="text-xs text-[#94a3b8]">{plan.desc}</p>

              <div className="mt-4 flex items-center justify-center gap-2">
                <span className="text-2xl font-black font-mono text-[#22ff88]">{formatRupiah(plan.price)}</span>
                <span className="rounded bg-[#ff6a13]/25 px-2 py-0.5 text-[10px] font-bold text-[#ff9853]">Sandbox Fee: Rp 0</span>
              </div>

              <div className="mt-4 flex items-center justify-center gap-2 text-xs font-bold text-[#facc15]">
                <Clock className="h-4 w-4" />
                <span>Batas Waktu Bayar: {formatTime(countdown)}</span>
              </div>
            </div>

            {/* QRIS / VA Interactive Simulator Box */}
            <div className="rounded-2xl border border-[#00f0ff]/40 bg-[#070912] p-5 text-center space-y-3">
              {selectedChannel === "QRIS" ? (
                <div className="space-y-3">
                  <p className="text-xs font-bold text-[#00f0ff]">Scan QRIS Fintar Sandbox via GoPay, OVO, DANA, BCA, ShopeePay</p>
                  <div className="mx-auto flex h-48 w-48 items-center justify-center rounded-2xl bg-white p-3 shadow-lg">
                    {/* Simulated SVG QR Code */}
                    <div className="relative flex h-full w-full items-center justify-center border-4 border-black bg-white p-2">
                      <div className="absolute top-2 left-2 h-10 w-10 border-4 border-black bg-black" />
                      <div className="absolute top-2 right-2 h-10 w-10 border-4 border-black bg-black" />
                      <div className="absolute bottom-2 left-2 h-10 w-10 border-4 border-black bg-black" />
                      <div className="text-center font-mono text-[10px] font-bold text-black">
                        [ FINTAR SANDBOX QRIS ]<br />
                        {orderCode}<br />
                        {plan.price}
                      </div>
                    </div>
                  </div>
                  <p className="text-[11px] text-[#94a3b8]">Uji coba sandbox: Anda dapat langsung mensimulasikan pembayaran berhasil di bawah.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  <p className="text-xs font-bold text-[#00f0ff]">Nomor Virtual Account ({selectedChannel})</p>
                  <div className="flex items-center justify-between rounded-xl border border-white/20 bg-[#141c31] px-4 py-3">
                    <span className="font-mono text-base font-black tracking-wider text-[#22ff88]">880120261092182</span>
                    <button
                      type="button"
                      onClick={() => handleCopy("880120261092182", "va")}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#00f0ff]/20 px-2.5 py-1 text-xs font-bold text-[#00f0ff] hover:bg-[#00f0ff] hover:text-[#060913]"
                    >
                      {copiedText === "va" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      {copiedText === "va" ? "Tersalin!" : "Salin VA"}
                    </button>
                  </div>
                  <p className="text-[11px] text-[#94a3b8]">Transfer melalui ATM / M-Banking / Internet Banking {selectedChannel}.</p>
                </div>
              )}
            </div>

            {/* Sandbox Simulation Action */}
            <div className="rounded-2xl border border-[#22ff88]/40 bg-[#081d15] p-4 text-center space-y-2">
              <p className="text-xs font-extrabold text-[#22ff88]">Simulasi Callback Webhook Fintar Sandbox</p>
              <p className="text-[11px] text-[#bbf7d0]">
                Klik tombol di bawah untuk mensimulasikan notifikasi instan <code className="font-mono bg-black/30 px-1 rounded">payment.paid</code> dari server Fintar.
              </p>
              <button
                type="button"
                disabled={isSimulatingPayment}
                onClick={handleSimulateWebhookPaid}
                className="galore-btn mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-[#22ff88] px-4 py-3 text-xs font-extrabold text-[#060913] shadow-[0_0_20px_rgba(34,255,136,0.4)] hover:brightness-110 disabled:opacity-50"
              >
                {isSimulatingPayment ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                {isSimulatingPayment ? "Memproses Webhook Fintar..." : "Simulasikan Pembayaran Berhasil (Sandbox Paid)"}
              </button>
            </div>

            <div className="flex justify-between">
              <button
                type="button"
                onClick={() => setStep("form")}
                className="text-xs font-bold text-[#94a3b8] hover:text-white"
              >
                ← Kembali / Ganti Paket
              </button>
              <button
                type="button"
                onClick={onClose}
                className="text-xs font-bold text-[#94a3b8] hover:text-white"
              >
                Tutup Simulasi
              </button>
            </div>
          </div>
        )}

        {/* STEP 3: SUCCESS & ACTIVATION */}
        {step === "success" && (
          <div className="mt-5 space-y-5 text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#22ff88]/20 border-2 border-[#22ff88] text-[#22ff88] shadow-[0_0_25px_rgba(34,255,136,0.5)]">
              <Check className="h-8 w-8 stroke-[3]" />
            </div>
            <div>
              <span className="rounded-full bg-[#22ff88]/20 px-3 py-1 font-mono text-xs font-bold text-[#22ff88] border border-[#22ff88]/40">
                WEBHOOK CALLBACK: PAYMENT.PAID OK
              </span>
              <h3 className="mt-3 font-[var(--font-display)] text-xl font-black text-white">Pembayaran Fintar Berhasil!</h3>
              <p className="mt-1 text-xs text-[#94a3b8]">
                Transaksi <strong className="text-white">{orderCode}</strong> telah dikonfirmasi otomatis oleh Fintar Sandbox. Akun Anda kini aktif penuh.
              </p>
            </div>

            <div className="rounded-2xl border border-white/10 bg-[#0a0f1e] p-4 text-left space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-[#94a3b8]">Pelanggan:</span>
                <span className="font-bold text-white">{fullName} ({email})</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#94a3b8]">Paket Dibeli:</span>
                <span className="font-bold text-[#22ff88]">{plan.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#94a3b8]">Metode:</span>
                <span className="font-bold text-white">Fintar Sandbox ({selectedChannel})</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#94a3b8]">Status Lisensi:</span>
                <span className="font-extrabold text-[#22ff88]">ACTIVE (LIFETIME / UNLIMITED)</span>
              </div>
            </div>

            <div className="rounded-2xl border border-[#00f0ff]/30 bg-[#00f0ff]/10 p-3.5 text-left space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#00f0ff]">
                <ShieldCheck className="h-4 w-4" />
                <span>Tips untuk Pengajuan (Submission) Payment Gateway Fintar:</span>
              </div>
              <p className="text-[11px] leading-relaxed text-[#cbd5e1]">
                Anda dapat merekam layar (screen recording) simulasi ini untuk dilampirkan pada formulir pengajuan integrasi merchant Fintar Anda. Sistem webhook otomatis, QRIS, dan VA berjalan 100% sesuai standar Fintar API.
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="galore-btn flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#00f0ff] to-[#22ff88] px-4 py-3 text-xs font-extrabold text-[#060913] shadow-[0_0_20px_rgba(0,240,255,0.35)] hover:brightness-110"
            >
              Mulai Gunakan Studio Galore Motion
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function formatRupiah(value: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(value);
}

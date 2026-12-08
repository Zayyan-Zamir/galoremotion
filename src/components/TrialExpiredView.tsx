import { useEffect, useState } from "react";
import { Check, Coins, Crown, LogOut, MessageCircle, RefreshCw, ShieldAlert } from "lucide-react";
import { MembershipPlanId, PaymentConfig } from "../types/membership";
import { getJson } from "../utils/apiClient";

interface TrialExpiredViewProps {
  onSelectPlan: (planId: MembershipPlanId) => void;
  onOpenMemberLogin: () => void;
  onGoConfirmation: () => void;
  onExitToHome: () => void;
}

export function TrialExpiredView({
  onSelectPlan,
  onOpenMemberLogin,
  onGoConfirmation,
  onExitToHome,
}: TrialExpiredViewProps) {
  const [config, setConfig] = useState<PaymentConfig | null>(null);

  useEffect(() => {
    getJson<PaymentConfig>("/api/membership/config")
      .then((res) => setConfig(res))
      .catch(() => {
        // fallback defaults
      });
  }, []);

  const lifetimePlan = config?.plans.find((p) => p.id === "yearly");
  const monthlyPlan = config?.plans.find((p) => p.id === "monthly");

  const lifetimePrice = lifetimePlan?.price ?? 149000;
  const monthlyPrice = monthlyPlan?.price ?? 47000;

  const formatShortRp = (val: number) =>
    val % 1000 === 0 ? `Rp${Math.round(val / 1000)}rb` : `Rp${val.toLocaleString("id-ID")}`;

  const adminWa = config?.payment.adminWhatsapp;
  const waHelpHref = adminWa
    ? `https://wa.me/${adminWa}?text=${encodeURIComponent(
        "Halo Admin Galore Motion, masa trial saya sudah berakhir dan saya butuh bantuan aktivasi Member."
      )}`
    : null;

  return (
    <div className="mx-auto flex min-h-[75vh] w-full max-w-[460px] flex-col items-center justify-center py-4">
      <section className="galore-card w-full space-y-5 p-5 sm:p-7">
        {/* Top Icon + Heading */}
        <div className="flex flex-col items-center text-center">
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-[#ff6a13]/60 bg-[#ff6a13] text-[#060913] shadow-[0_0_24px_rgba(255,106,19,0.45)]">
            <ShieldAlert className="h-6 w-6" />
          </span>
          <h1 className="mt-4 font-[var(--font-display)] text-2xl font-extrabold text-[#f1f5f9]">
            Trial habis
          </h1>
          <p className="mt-1 max-w-xs text-xs leading-relaxed text-[#94a3b8]">
            Masa trial 3 hari kamu sudah berakhir. Pilih cara lanjutnya:
          </p>
        </div>

        {/* Option 1: LIFETIME */}
        <div className="relative pt-2">
          <span className="absolute -top-0.5 left-4 z-10 inline-flex items-center gap-1 rounded-lg bg-[#00f0ff] px-2.5 py-0.5 text-[10px] font-extrabold tracking-wide text-[#060913] shadow-[0_0_12px_rgba(0,240,255,0.45)]">
            <Crown className="h-3 w-3" />
            LIFETIME
          </span>

          <button
            type="button"
            onClick={() => onSelectPlan("yearly")}
            className="w-full rounded-2xl border-2 border-[#ff6a13] bg-gradient-to-br from-[#1d1210] to-[#0d1222] p-4 pt-5 text-left shadow-[0_0_22px_rgba(255,106,19,0.16)] transition hover:-translate-y-0.5"
          >
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-[var(--font-display)] text-lg font-extrabold text-[#f1f5f9]">
                Lifetime
              </span>
              <div className="flex items-baseline gap-1.5 tabular-nums">
                <del className="text-xs font-semibold text-[#94a3b8]">Rp249rb</del>
                <span className="font-[var(--font-display)] text-xl font-extrabold text-[#f1f5f9]">
                  {formatShortRp(lifetimePrice)}
                </span>
              </div>
            </div>

            <p className="mt-0.5 text-xs text-[#cbd5e1]">Sekali bayar, akses selamanya</p>

            <ul className="mt-3 space-y-1.5 text-xs text-[#e2e8f0]">
              <li className="flex items-center gap-2">
                <Check className="h-3.5 w-3.5 shrink-0 text-[#22ff88]" />
                <span>Bikin proyek sepuasnya</span>
              </li>
              <li className="flex items-center gap-2">
                <Check className="h-3.5 w-3.5 shrink-0 text-[#22ff88]" />
                <span>Export unlimited 1080p, gak perlu beli kredit</span>
              </li>
              <li className="flex items-center gap-2">
                <Check className="h-3.5 w-3.5 shrink-0 text-[#22ff88]" />
                <span>Dapet update fitur baru</span>
              </li>
            </ul>
          </button>
        </div>

        {/* Option 2: BULANAN */}
        <button
          type="button"
          onClick={() => onSelectPlan("monthly")}
          className="w-full rounded-2xl border border-white/15 bg-[#0b1020] p-4 text-left transition hover:-translate-y-0.5 hover:border-[#00f0ff]/60"
        >
          <div className="flex items-baseline justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-[var(--font-display)] text-lg font-extrabold text-[#f1f5f9]">
              <RefreshCw className="h-3.5 w-3.5 text-[#00f0ff]" />
              Bulanan
            </span>
            <div className="flex items-baseline gap-1.5 tabular-nums">
              <del className="text-xs font-semibold text-[#94a3b8]">Rp99rb</del>
              <span className="font-[var(--font-display)] text-xl font-extrabold text-[#00f0ff]">
                {formatShortRp(monthlyPrice)}
              </span>
              <span className="text-[11px] font-semibold text-[#94a3b8]">/bulan</span>
            </div>
          </div>

          <p className="mt-0.5 text-xs text-[#94a3b8]">Akses selama langganan aktif</p>

          <ul className="mt-3 space-y-1.5 text-xs text-[#cbd5e1]">
            <li className="flex items-center gap-2">
              <Check className="h-3.5 w-3.5 shrink-0 text-[#22ff88]" />
              <span>Bikin proyek sepuasnya</span>
            </li>
            <li className="flex items-center gap-2">
              <Check className="h-3.5 w-3.5 shrink-0 text-[#22ff88]" />
              <span>Export unlimited 1080p, gak perlu beli kredit</span>
            </li>
            <li className="flex items-center gap-2">
              <Check className="h-3.5 w-3.5 shrink-0 text-[#22ff88]" />
              <span>Dapet update fitur baru</span>
            </li>
          </ul>
        </button>

        {/* Option 3: ATAU ISI KREDIT */}
        <div className="rounded-2xl border border-[#22ff88]/45 bg-[#081713] p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#22ff88] text-[#060913]">
                <Coins className="h-4 w-4" />
              </span>
              <div>
                <p className="text-xs font-extrabold text-[#f1f5f9]">Atau isi kredit</p>
                <p className="text-[11px] text-[#94a3b8]">1 export = 2 kredit</p>
              </div>
            </div>
            <span className="rounded-lg border border-[#22ff88]/40 bg-[#0d261d] px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#22ff88] tabular-nums">
              sisa 0
            </span>
          </div>

          <div className="mt-3.5 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => onSelectPlan("credit_10")}
              className="flex flex-col items-center rounded-xl border border-white/15 bg-[#0b1322] p-3 text-center transition hover:border-[#22ff88]"
            >
              <span className="font-[var(--font-display)] text-lg font-extrabold text-[#f1f5f9] tabular-nums">
                Rp10rb
              </span>
              <span className="mt-0.5 text-[11px] font-semibold text-[#94a3b8]">10 kredit</span>
              <span className="mt-2 rounded-lg bg-[#22ff88] px-2 py-0.5 text-[10px] font-extrabold text-[#060913]">
                Bonus +2 kredit
              </span>
            </button>

            <button
              type="button"
              onClick={() => onSelectPlan("credit_20")}
              className="relative flex flex-col items-center rounded-xl border-2 border-[#22ff88] bg-[#0b1c18] p-3 text-center transition hover:-translate-y-0.5"
            >
              <span className="absolute -top-2.5 rounded-md bg-[#22ff88] px-2 py-0.5 text-[9px] font-extrabold tracking-wide text-[#060913]">
                PALING HEMAT
              </span>
              <span className="font-[var(--font-display)] text-lg font-extrabold text-[#f1f5f9] tabular-nums">
                Rp20rb
              </span>
              <span className="mt-0.5 text-[11px] font-semibold text-[#94a3b8]">20 kredit</span>
              <span className="mt-2 rounded-lg bg-[#22ff88] px-2 py-0.5 text-[10px] font-extrabold text-[#060913]">
                Bonus +6 kredit
              </span>
            </button>
          </div>

          <p className="mt-3 flex items-center justify-center gap-1.5 text-[11px] font-semibold text-[#22ff88]">
            <Check className="h-3.5 w-3.5 shrink-0" />
            Sekali beli kredit, akunmu aktif selamanya
          </p>
        </div>

        {/* Footer Actions */}
        <div className="space-y-3 pt-1 text-center text-xs">
          <button
            type="button"
            onClick={onOpenMemberLogin}
            className="block w-full font-extrabold text-[#00f0ff] underline hover:text-[#22ff88]"
          >
            Sudah terdaftar sebagai Member? Masuk pakai Email
          </button>

          <p className="flex items-center justify-center gap-1.5 text-[#94a3b8]">
            <MessageCircle className="h-3.5 w-3.5 text-[#22ff88]" />
            <span>Butuh bantuan pembelian?</span>
            {waHelpHref ? (
              <a
                href={waHelpHref}
                target="_blank"
                rel="noopener noreferrer"
                className="font-extrabold text-[#22ff88] underline"
              >
                Chat admin
              </a>
            ) : (
              <button
                type="button"
                onClick={onGoConfirmation}
                className="font-extrabold text-[#22ff88] underline"
              >
                Chat admin
              </button>
            )}
          </p>

          <button
            type="button"
            onClick={onExitToHome}
            className="galore-btn mx-auto inline-flex items-center justify-center gap-2 rounded-xl border-[#ff6a13]/45 bg-[#141c31] px-5 py-2 text-xs font-extrabold text-[#f1f5f9] hover:border-[#00f0ff]"
          >
            <LogOut className="h-3.5 w-3.5 text-[#ff6a13]" />
            Keluar
          </button>
        </div>
      </section>
    </div>
  );
}

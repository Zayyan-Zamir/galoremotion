import { FormEvent, useState } from "react";
import { ArrowRight, Eye, EyeOff, Loader2, Play, X } from "lucide-react";

interface TrialLoginViewProps {
  onGoogleLogin: () => Promise<void>;
  onEmailLogin: (email: string, password: string) => Promise<void>;
  onOpenMemberLoginModal: () => void;
  onBackBeranda: () => void;
}

export function TrialLoginView({
  onGoogleLogin,
  onEmailLogin,
  onOpenMemberLoginModal,
  onBackBeranda,
}: TrialLoginViewProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [isEmailLoading, setIsEmailLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showPrivacy, setShowPrivacy] = useState(false);

  const handleGoogleClick = async () => {
    if (isGoogleLoading || isEmailLoading) return;
    setError(null);
    setIsGoogleLoading(true);
    try {
      await onGoogleLogin();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal masuk dengan Google.");
    } finally {
      setIsGoogleLoading(false);
    }
  };

  const handleEmailSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isGoogleLoading || isEmailLoading) return;
    setError(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError("Masukkan alamat email yang valid.");
      return;
    }
    if (!password) {
      setError("Masukkan password akun Anda.");
      return;
    }

    setIsEmailLoading(true);
    try {
      await onEmailLogin(trimmedEmail, password);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Email atau password tidak sesuai.");
    } finally {
      setIsEmailLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex flex-col items-center justify-center overflow-y-auto px-4 py-8 text-[#f1f5f9]"
      style={{
        backgroundColor: "#070912",
        backgroundImage:
          "radial-gradient(circle at 82% 12%, rgba(0, 240, 255, 0.16), transparent 38%), radial-gradient(circle at 16% 84%, rgba(255, 46, 147, 0.14), transparent 40%), linear-gradient(rgba(0, 240, 255, 0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(0, 240, 255, 0.05) 1px, transparent 1px)",
        backgroundSize: "100% 100%, 100% 100%, 34px 34px, 34px 34px",
      }}
    >
      <div className="galore-card w-full max-w-[410px] px-7 py-8 sm:px-8">
        {/* Galore Motion Neon Wordmark */}
        <div className="flex flex-col items-center text-center">
          <div className="inline-flex flex-col items-center select-none">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-[11px] border border-[#00f0ff]/60 bg-[#00f0ff] text-[#060913] shadow-[0_0_20px_rgba(0,240,255,0.55)]">
                <Play className="h-4 w-4 fill-current translate-x-0.5" />
              </span>
              <span className="font-[var(--font-display)] text-2xl font-extrabold tracking-tight text-[#f1f5f9]">
                Galore <span className="text-[#00f0ff]">Motion</span>
              </span>
            </div>
            <span className="mt-1.5 text-[10px] font-extrabold tracking-[0.14em] text-[#22ff88] uppercase">
              Studio Animasi Motion Kilat
            </span>
          </div>

          <h1 className="mt-5 font-[var(--font-display)] text-2xl font-extrabold tracking-tight text-[#f1f5f9]">
            Cobain trial gratis
          </h1>
          <p className="mt-1.5 max-w-[300px] text-xs leading-relaxed text-[#94a3b8]">
            Masuk pakai akun Google, trial 3 hari langsung aktif. Tanpa kartu, tanpa nunggu admin.
          </p>
        </div>

        {/* Google Sign-In Button */}
        <button
          type="button"
          onClick={handleGoogleClick}
          disabled={isGoogleLoading || isEmailLoading}
          className="galore-btn mt-5 flex w-full items-center justify-center gap-2.5 rounded-xl border-white/20 bg-[#141c31] px-4 py-2.5 text-sm font-extrabold text-[#f1f5f9] hover:border-[#00f0ff] hover:bg-[#19233d] disabled:opacity-60"
        >
          {isGoogleLoading ? (
            <Loader2 className="h-4 w-4 animate-spin text-[#00f0ff]" />
          ) : (
            <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
              />
            </svg>
          )}
          <span>{isGoogleLoading ? "Menghubungkan Google..." : "Lanjut dengan Google"}</span>
        </button>

        {/* Divider */}
        <div className="my-5 flex items-center gap-3">
          <div className="h-px flex-1 bg-white/15" />
          <span className="text-[11px] font-semibold text-[#94a3b8]">atau masuk dengan email</span>
          <div className="h-px flex-1 bg-white/15" />
        </div>

        {/* Email & Password Form */}
        <form onSubmit={handleEmailSubmit} className="space-y-3.5">
          <div>
            <label htmlFor="trial-login-email" className="mb-1.5 block text-xs font-extrabold text-[#cbd5e1]">
              Email
            </label>
            <input
              id="trial-login-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@email.com"
              className="w-full rounded-xl border border-white/15 bg-[#070912] px-3.5 py-2.5 text-sm font-medium text-[#f1f5f9] placeholder:text-[#64748b] focus:border-[#00f0ff] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="trial-login-password" className="mb-1.5 block text-xs font-extrabold text-[#cbd5e1]">
              Password
            </label>
            <div className="relative">
              <input
                id="trial-login-password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-white/15 bg-[#070912] py-2.5 pr-10 pl-3.5 text-sm font-medium text-[#f1f5f9] placeholder:text-[#64748b] focus:border-[#00f0ff] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Sembunyikan password" : "Lihat password"}
                className="absolute inset-y-0 right-2.5 flex items-center px-1 text-[#94a3b8] hover:text-[#00f0ff]"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="space-y-2 rounded-xl border border-[#ff2e93]/55 bg-[#2a0c1d] px-3 py-2.5 text-xs font-bold text-[#ff8ac2]"
            >
              <p>{error}</p>
              {error.includes("Authorized domains") && typeof window !== "undefined" && (
                <div className="flex items-center justify-between gap-2 rounded-lg bg-[#160711] px-2.5 py-1.5 font-mono text-[11px] text-[#f1f5f9]">
                  <span className="truncate">{window.location.hostname}</span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(window.location.hostname).catch(() => {});
                    }}
                    className="shrink-0 rounded bg-[#00f0ff] px-2 py-0.5 font-sans text-[10px] font-extrabold text-[#060913]"
                  >
                    Salin Domain
                  </button>
                </div>
              )}
            </div>
          )}

          <button
            type="submit"
            disabled={isGoogleLoading || isEmailLoading}
            className="galore-btn flex w-full items-center justify-center gap-2 rounded-xl border-[#00f0ff]/75 bg-[#00f0ff] px-4 py-2.5 text-sm font-extrabold text-[#060913] shadow-[0_0_22px_rgba(0,240,255,0.4)] hover:brightness-110 disabled:opacity-60"
          >
            {isEmailLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <ArrowRight className="h-4 w-4" />
            )}
            <span>{isEmailLoading ? "Memproses..." : "Masuk"}</span>
          </button>
        </form>

        <p className="mt-4 text-center text-[11px] leading-relaxed text-[#94a3b8]">
          Belum punya akun? Klik <strong className="font-bold text-[#f1f5f9]">“Lanjut dengan Google”</strong> untuk
          trial gratis.
        </p>

        <div className="mt-3 border-t border-white/10 pt-3 text-center">
          <button
            type="button"
            onClick={onOpenMemberLoginModal}
            className="text-[11px] font-bold text-[#00f0ff] hover:text-[#22ff88] hover:underline"
          >
            Sudah aktivasi Member tanpa password? Masuk pakai Email Member
          </button>
        </div>
      </div>

      {/* Footer Links */}
      <div className="mt-5 flex items-center gap-3 text-xs font-medium text-[#94a3b8]">
        <button
          type="button"
          onClick={() => setShowPrivacy(true)}
          className="transition hover:text-[#00f0ff] hover:underline"
        >
          Kebijakan Privasi
        </button>
        <span aria-hidden="true" className="text-white/25">
          ·
        </span>
        <button type="button" onClick={onBackBeranda} className="transition hover:text-[#00f0ff] hover:underline">
          Kembali ke Beranda
        </button>
      </div>

      {/* Privacy Policy Modal */}
      {showPrivacy && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="privacy-modal-title"
        >
          <div className="galore-card w-full max-w-md p-6 text-[#f1f5f9]">
            <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-3">
              <h2 id="privacy-modal-title" className="font-[var(--font-display)] text-lg font-extrabold text-[#00f0ff]">
                Kebijakan Privasi Galore Motion
              </h2>
              <button
                type="button"
                onClick={() => setShowPrivacy(false)}
                aria-label="Tutup"
                className="rounded-lg p-1 text-[#94a3b8] hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-3 text-xs leading-relaxed text-[#cbd5e1]">
              <p>
                <strong className="text-[#f1f5f9]">1. Informasi Akun:</strong> Saat Anda masuk dengan Google atau Email,
                kami hanya membaca nama tampilan dan alamat email terverifikasi untuk mengaktifkan masa trial 3 hari
                serta mencocokkan status langganan Member Anda.
              </p>
              <p>
                <strong className="text-[#f1f5f9]">2. Proyek & Media Anda:</strong> Proyek video, naskah, foto, dan
                rekaman suara disimpan di perangkat Anda sendiri. Proses export MP4 berjalan lokal di browser tanpa
                mengunggah file proyek mentah secara permanen.
              </p>
              <p>
                <strong className="text-[#f1f5f9]">3. Keamanan Data:</strong> Kami tidak pernah menjual atau membagikan
                email maupun data kreator kepada pihak ketiga. Anda dapat keluar dari akun kapan saja.
              </p>
            </div>
            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setShowPrivacy(false)}
                className="galore-btn rounded-xl border-[#00f0ff]/70 bg-[#00f0ff] px-4 py-2 text-xs font-extrabold text-[#060913]"
              >
                Mengerti
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

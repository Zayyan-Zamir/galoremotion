import { Component, ErrorInfo, ReactNode } from "react";

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = {
    hasError: false,
    message: "",
  };

  static getDerivedStateFromError(error: Error): State {
    let readable = "Terjadi kendala saat memuat aplikasi.";
    if (error?.message) {
      try {
        const parsed = JSON.parse(error.message) as { error?: string };
        if (parsed?.error) {
          readable = parsed.error.includes("permission")
            ? "Akses akun perlu diverifikasi ulang. Silakan keluar lalu masuk kembali."
            : parsed.error;
        }
      } catch {
        readable = error.message;
      }
    }
    return { hasError: true, message: readable };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("App ErrorBoundary caught:", error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#060913] px-4 text-[#f1f5f9]">
          <div className="w-full max-w-md rounded-3xl border border-white/15 bg-[#0e1322] p-6 text-center shadow-2xl">
            <h2 className="font-[var(--font-display)] text-xl font-extrabold text-[#ff8ac2]">
              Ups, terjadi gangguan
            </h2>
            <p className="mt-2 text-sm text-[#cbd5e1]">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 rounded-xl bg-[#00f0ff] px-5 py-2.5 text-sm font-extrabold text-[#060913]"
            >
              Muat Ulang Halaman
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

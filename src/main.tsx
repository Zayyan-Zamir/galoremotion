import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import { ErrorBoundary } from "./components/ErrorBoundary.tsx";
import "./index.css";

// Clean up any previously registered dev service worker so updates show up immediately on refresh
if (import.meta.env.DEV && typeof window !== "undefined" && "serviceWorker" in navigator) {
  navigator.serviceWorker
    .getRegistrations()
    .then((regs) => regs.forEach((r) => void r.unregister()))
    .catch(() => {});
  if ("caches" in window) {
    caches
      .keys()
      .then((keys) =>
        keys
          .filter((k) => k.includes("workbox") || k.includes("precache"))
          .forEach((k) => void caches.delete(k))
      )
      .catch(() => {});
  }
}

if (typeof document !== "undefined" && "fonts" in document) {
  void document.fonts.load('400 48px "Luckiest Guy"').catch(() => {});
}

createRoot(document.getElementById("root")!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);

import { useEffect, useMemo, useRef, useState } from "react";
import { onAuthStateChanged, User } from "firebase/auth";
import { ArrowLeft, Crown, FolderOpen, Handshake, Loader2, LogOut, Play, Sparkles, X } from "lucide-react";
import { AdminOrdersPage } from "./components/AdminOrdersPage";
import { AffiliateModal } from "./components/AffiliateModal";
import { AiTokenModal } from "./components/AiTokenModal";
import { ConfirmationPage, ConfirmationPrefill } from "./components/ConfirmationPage";
import { LandingPage, MembershipTier } from "./components/LandingPage";
import { MemberCheckoutModal, PENDING_GATEWAY_ORDER_KEY } from "./components/MemberCheckoutModal";
import { OfflineIndicator } from "./components/OfflineIndicator";
import { ProjectsDrawer } from "./components/ProjectsDrawer";
import { PromoVideoPage } from "./components/PromoVideoPage";
import { StepPreviewExport } from "./components/StepPreviewExport";
import { StepScriptAudio } from "./components/StepScriptAudio";
import { StepTopicIdeas } from "./components/StepTopicIdeas";
import { TrialExpiredView } from "./components/TrialExpiredView";
import { TrialLoginView } from "./components/TrialLoginView";
import { UserProfileMenu } from "./components/UserProfileMenu";
import { BUILTIN_STYLES, createBlankProject, createSampleProjects, resolveCharacterSpec } from "./data/presets";
import { useAiTokenBalance } from "./utils/tokenStorage";
import {
  auth,
  ensureUserTrialRecord,
  recordTrialExportInFirestore,
  signInWithEmailTrial,
  signInWithGoogleTrial,
  signOutFirebase,
} from "./firebase";
import { MemberSession, MembershipPlanId } from "./types/membership";
import { ArtDirectorSpec, MotionProject, SceneItem, VideoIdea, VideoSeoMetadata, VisualStyle } from "./types/motion";
import { getJson, postJson } from "./utils/apiClient";
import {
  LEGACY_STORAGE_KEY,
  loadActiveProjectIdSync,
  loadActiveStepSync,
  loadProjectsFromIndexedDB,
  loadProjectsFromLocalSync,
  saveActiveSessionMeta,
  saveProjectsToIndexedDB,
  saveProjectsToLocalFallback,
  STORAGE_KEY,
} from "./utils/projectStorage";

const MEMBER_SESSION_KEY = "galore_motion_member_v1";
const TRIAL_EXPORTS_STORAGE_KEY = "galore_motion_trial_exports_v1";
const TRIAL_STARTED_STORAGE_KEY = "galore_motion_trial_started_v1";
const USAGE_STATS_STORAGE_KEY = "galore_motion_usage_stats_v1";
const TRIAL_DURATION_MS = 3 * 24 * 60 * 60 * 1000;

function getCurrentMonthKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function getCurrentDayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function mapFirebaseAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code || "";
  const msg = err instanceof Error ? err.message : String(err);
  if (code === "auth/unauthorized-domain" || msg.includes("auth/unauthorized-domain")) {
    const host = typeof window !== "undefined" ? window.location.hostname : "";
    return host
      ? `Domain "${host}" belum didaftarkan di Firebase Authentication → Settings → Authorized domains.`
      : "Domain situs ini belum didaftarkan di Firebase Authentication → Authorized domains.";
  }
  if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") {
    return "Jendela login Google ditutup sebelum selesai.";
  }
  if (code === "auth/popup-blocked") {
    return "Popup login Google diblokir browser. Izinkan popup lalu coba lagi.";
  }
  if (code === "auth/operation-not-allowed") {
    return 'Login Email/Password belum diaktifkan. Klik "Lanjut dengan Google" untuk masuk cepat.';
  }
  if (
    code === "auth/invalid-credential" ||
    code === "auth/user-not-found" ||
    code === "auth/wrong-password"
  ) {
    return 'Email atau password salah. Belum punya akun? Klik "Lanjut dengan Google" untuk trial gratis.';
  }
  if (code === "auth/too-many-requests") {
    return "Terlalu banyak percobaan masuk. Tunggu beberapa menit lalu coba lagi.";
  }
  return msg || "Gagal masuk ke akun.";
}

type AppView = "beranda" | "studio" | "konfirmasi" | "admin" | "promo";
type StudioStep = 1 | 2 | 3 | 4;

const STEPS: { id: StudioStep; label: string }[] = [
  { id: 1, label: "Ide" },
  { id: 2, label: "Naskah" },
  { id: 3, label: "Suara" },
  { id: 4, label: "Animasi & Export" },
];

const LANDING_LINKS: { href: string; label: string }[] = [
  { href: "#demo", label: "Demo" },
  { href: "#promo", label: "Promosi UMKM" },
  { href: "#cara", label: "Cara Kerja" },
  { href: "#paket", label: "Trial & Paket" },
];

const SEEDED_SAMPLE_IDS = new Set([
  "proj-galoremotion-promo",
  "proj-pukis-umkm",
  "proj-fokus-pagi",
  "proj-fokus-5menit",
]);

function resolveInitialView(): AppView {
  if (typeof window === "undefined") return "beranda";
  const path = window.location.pathname.toLowerCase().replace(/\/+$/, "") || "/";
  if (path === "/konfirmasi") return "konfirmasi";
  if (path === "/admingaloremotion") return "admin";
  if (path === "/promo") return "promo";
  if (path === "/app") return "studio";
  return "beranda";
}

export default function App() {
  const hadLocalStorageRef = useRef<boolean>(
    typeof window !== "undefined" &&
      Boolean(localStorage.getItem(STORAGE_KEY) ?? localStorage.getItem(LEGACY_STORAGE_KEY))
  );
  const [projects, setProjects] = useState<MotionProject[]>(() =>
    loadProjectsFromLocalSync(SEEDED_SAMPLE_IDS, createBlankProject)
  );
  const [idbHydrated, setIdbHydrated] = useState(false);
  const userMutatedProjectsRef = useRef(false);
  const latestProjectsRef = useRef(projects);
  latestProjectsRef.current = projects;

  const [memberSession, setMemberSession] = useState<MemberSession | null>(() => {
    try {
      // Clean up legacy free-toggle key so unverified users stay on Trial
      localStorage.removeItem("galore_motion_tier_v1");
      const raw = localStorage.getItem(MEMBER_SESSION_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as MemberSession;
        if (parsed?.email && parsed?.memberCode) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return null;
  });

  const tier: MembershipTier = memberSession ? "member" : "trial";

  const [trialExportsUsed, setTrialExportsUsed] = useState<number>(() => {
    try {
      const raw = Number(localStorage.getItem(TRIAL_EXPORTS_STORAGE_KEY));
      return Number.isFinite(raw) && raw > 0 ? raw : 0;
    } catch {
      return 0;
    }
  });

  const [trialStartedAt, setTrialStartedAt] = useState<number>(() => {
    try {
      const raw = Number(localStorage.getItem(TRIAL_STARTED_STORAGE_KEY));
      if (Number.isFinite(raw) && raw > 0) return raw;
      const now = Date.now();
      localStorage.setItem(TRIAL_STARTED_STORAGE_KEY, String(now));
      return now;
    } catch {
      return Date.now();
    }
  });

  const [trialJustExportedThisVisit, setTrialJustExportedThisVisit] = useState(false);
  const [usageStats, setUsageStats] = useState<{
    monthKey: string;
    monthlyExports: number;
    dayKey: string;
    aiToday: number;
  }>(() => {
    const mKey = getCurrentMonthKey();
    const dKey = getCurrentDayKey();
    try {
      const raw = localStorage.getItem(USAGE_STATS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as {
          monthKey?: string;
          monthlyExports?: number;
          dayKey?: string;
          aiToday?: number;
        };
        return {
          monthKey: mKey,
          monthlyExports: parsed.monthKey === mKey ? Number(parsed.monthlyExports) || 0 : 0,
          dayKey: dKey,
          aiToday: parsed.dayKey === dKey ? Number(parsed.aiToday) || 0 : 0,
        };
      }
    } catch {
      // ignore storage errors
    }
    return { monthKey: mKey, monthlyExports: 0, dayKey: dKey, aiToday: 0 };
  });
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [urlQuery, setUrlQuery] = useState(() =>
    typeof window !== "undefined" ? window.location.search : ""
  );
  const [view, setView] = useState<AppView>(resolveInitialView);
  const [activeProjectId, setActiveProjectId] = useState<string>(() =>
    loadActiveProjectIdSync(projects)
  );
  const [step, setStep] = useState<StudioStep>(() => {
    const savedStep = loadActiveStepSync();
    const initialProj = projects.find((p) => p.id === loadActiveProjectIdSync(projects)) || projects[0];
    if (savedStep > 2 && (!initialProj || initialProj.scenes.length === 0)) {
      return 1;
    }
    return savedStep;
  });
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [checkoutTab, setCheckoutTab] = useState<"register" | "login">("register");
  const [checkoutPlanId, setCheckoutPlanId] = useState<MembershipPlanId>("yearly");
  const [confirmationPrefill, setConfirmationPrefill] = useState<ConfirmationPrefill | null>(null);
  const [tokenModalOpen, setTokenModalOpen] = useState(false);
  const [affiliateModalOpen, setAffiliateModalOpen] = useState(false);
  const [isGeneratingScript, setIsGeneratingScript] = useState(false);
  const [scriptError, setScriptError] = useState<string | null>(null);

  const activeUserEmail = memberSession?.email || firebaseUser?.email || "";
  const { balance: tokenBalance } = useAiTokenBalance(activeUserEmail);

  const syncSignedInUser = async (user: User) => {
    try {
      const rec = await ensureUserTrialRecord(user);
      setTrialStartedAt(rec.trialStartedAtMs);
      setTrialExportsUsed(rec.trialExportsUsed);
      try {
        localStorage.setItem(TRIAL_STARTED_STORAGE_KEY, String(rec.trialStartedAtMs));
        localStorage.setItem(TRIAL_EXPORTS_STORAGE_KEY, String(rec.trialExportsUsed));
      } catch {
        // ignore storage errors
      }
    } catch {
      // handled cleanly without blocking sign-in if email unverified
    }

    if (user.email) {
      try {
        const actRes = await postJson<{ active: boolean; member: MemberSession }>(
          "/api/membership/activate",
          { email: user.email }
        );
        if (actRes.active && actRes.member) {
          setMemberSession(actRes.member);
          if (typeof window !== "undefined" && window.location.pathname === "/app") {
            window.history.replaceState(null, "", "/app");
            setUrlQuery("");
          }
        }
      } catch {
        // user is on 3-day free trial (not yet paid member)
      }
    }
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (user) {
        void syncSignedInUser(user);
      }
    });
    return () => unsubscribe();
  }, []);

  // Sync browser URL on back/forward navigation & deep-link checkout/login/gateway-return params
  useEffect(() => {
    const applyDeepLink = () => {
      const params = new URLSearchParams(window.location.search);
      const checkoutParam = (params.get("checkout") || params.get("daftar") || "").toLowerCase();
      const loginParam = params.get("login");
      const orderParam = (params.get("order") || params.get("merchantOrderId") || "").trim();

      if (orderParam) {
        let pendingEmail = "";
        try {
          const rawPending = localStorage.getItem(PENDING_GATEWAY_ORDER_KEY);
          if (rawPending) {
            const parsed = JSON.parse(rawPending) as { orderCode?: string; email?: string };
            if (parsed?.email) pendingEmail = parsed.email;
          }
        } catch {
          // ignore storage errors
        }

        getJson<{ active: boolean }>(`/api/membership/poll/${encodeURIComponent(orderParam)}`)
          .then((pollRes) => {
            if (pollRes.active && pendingEmail) {
              return postJson<{ active: boolean; member: MemberSession }>("/api/membership/activate", {
                email: pendingEmail,
              }).then((actRes) => {
                if (actRes.active && actRes.member) {
                  setMemberSession(actRes.member);
                  setView("studio");
                  try {
                    localStorage.removeItem(PENDING_GATEWAY_ORDER_KEY);
                  } catch {
                    // ignore
                  }
                }
              });
            }
            setCheckoutTab("login");
            setCheckoutOpen(true);
            return undefined;
          })
          .catch(() => {
            setCheckoutTab("login");
            setCheckoutOpen(true);
          });
      } else if (checkoutParam && ["yearly", "monthly", "credit_10", "credit_20"].includes(checkoutParam)) {
        setCheckoutTab("register");
        setCheckoutPlanId(checkoutParam as MembershipPlanId);
        setCheckoutOpen(true);
      } else if (loginParam === "1" || loginParam === "true") {
        setCheckoutTab("login");
        setCheckoutOpen(true);
      }

      // Track affiliate referral link (?ref=CODE or ?aff=CODE)
      const refParam = (params.get("ref") || params.get("aff") || "").trim().toUpperCase();
      if (refParam) {
        try {
          localStorage.setItem("galore_motion_ref", refParam);
          void postJson("/api/affiliate/click", { code: refParam }).catch(() => {});
        } catch {
          // ignore storage errors
        }
      }

      // Deep link to open affiliate program modal directly (?affiliate=1 or ?afiliasi=1)
      const affParam = (params.get("affiliate") || params.get("afiliasi") || "").toLowerCase();
      if (affParam === "1" || affParam === "true" || affParam === "daftar") {
        setAffiliateModalOpen(true);
      }
    };
    applyDeepLink();

    const onPopState = () => {
      setView(resolveInitialView());
      setUrlQuery(window.location.search);
      setTrialJustExportedThisVisit(false);
      applyDeepLink();
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  // Keep SEO title, canonical URL, OpenGraph tags, and robots meta synced with active route
  useEffect(() => {
    if (typeof document === "undefined" || typeof window === "undefined") return;
    const seoByView: Record<
      AppView,
      { title: string; description: string; robots: string; path: string }
    > = {
      beranda: {
        title: "Galore Motion — Studio Video Animasi & Motion Graphics AI",
        description:
          "Buat video animasi motion graphics AI dengan 38 gaya visual, suara narator otomatis, subtitle sinkron, dan export hingga 1080p Full HD. Coba gratis 3 hari!",
        robots: "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1",
        path: "/",
      },
      studio: {
        title: "Studio Video Animasi AI — Galore Motion",
        description:
          "Tulis topik, buat naskah & suara narator, pilih 38 gaya visual, dan export video animasi 1080p Full HD langsung dari studio Galore Motion.",
        robots: "index, follow",
        path: "/app",
      },
      promo: {
        title: "Demo & Promo Video — Galore Motion",
        description:
          "Lihat demo hasil video motion graphics AI dari Galore Motion lengkap dengan suara narator dan subtitle sinkron otomatis.",
        robots: "index, follow",
        path: "/promo",
      },
      konfirmasi: {
        title: "Konfirmasi Pembayaran — Galore Motion",
        description: "Konfirmasi pembayaran dan aktivasi akses Paid Member Galore Motion.",
        robots: "noindex, follow",
        path: "/konfirmasi",
      },
      admin: {
        title: "Admin — Galore Motion",
        description: "Halaman internal administrasi Galore Motion.",
        robots: "noindex, nofollow",
        path: "/admingaloremotion",
      },
    };

    const meta = seoByView[view] || seoByView.beranda;
    const origin = window.location.origin || "https://galoremotion.xyz";
    const canonicalUrl = `${origin}${meta.path}`;
    document.title = meta.title;

    const setMetaTag = (selector: string, attr: "name" | "property", key: string, content: string) => {
      let el = document.querySelector<HTMLMetaElement>(selector);
      if (!el) {
        el = document.createElement("meta");
        el.setAttribute(attr, key);
        document.head.appendChild(el);
      }
      el.setAttribute("content", content);
    };

    setMetaTag('meta[name="description"]', "name", "description", meta.description);
    setMetaTag('meta[name="robots"]', "name", "robots", meta.robots);
    setMetaTag('meta[property="og:url"]', "property", "og:url", canonicalUrl);
    setMetaTag('meta[property="og:title"]', "property", "og:title", meta.title);
    setMetaTag('meta[property="og:description"]', "property", "og:description", meta.description);
    setMetaTag('meta[name="twitter:url"]', "name", "twitter:url", canonicalUrl);
    setMetaTag('meta[name="twitter:title"]', "name", "twitter:title", meta.title);
    setMetaTag('meta[name="twitter:description"]', "name", "twitter:description", meta.description);

    let canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement("link");
      canonical.setAttribute("rel", "canonical");
      document.head.appendChild(canonical);
    }
    canonical.setAttribute("href", canonicalUrl);
  }, [view]);

  // Lightweight privacy-first daily traffic beacon (skips admin route & duplicate rapid fires)
  useEffect(() => {
    if (typeof window === "undefined" || view === "admin") return;
    const pathMap: Record<AppView, string> = {
      beranda: "/",
      studio: "/app",
      promo: "/promo",
      konfirmasi: "/konfirmasi",
      admin: "/admingaloremotion",
    };
    const trackedPath = pathMap[view] || "/";
    try {
      const storageKey = `gm_tr_${trackedPath}`;
      const lastSent = Number(sessionStorage.getItem(storageKey) || "0");
      if (Date.now() - lastSent < 10_000) return;
      sessionStorage.setItem(storageKey, String(Date.now()));
    } catch {
      // ignore storage errors
    }

    const payload = JSON.stringify({
      path: trackedPath,
      referrer: typeof document !== "undefined" ? document.referrer || "" : "",
    });
    try {
      if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
        const blob = new Blob([payload], { type: "application/json" });
        navigator.sendBeacon("/api/analytics/track", blob);
        return;
      }
    } catch {
      // fallback to fetch below
    }
    fetch("/api/analytics/track", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: payload,
      keepalive: true,
    }).catch(() => {});
  }, [view]);

  // Re-validate stored Paid Member pass with server on startup
  useEffect(() => {
    if (!memberSession) return;
    postJson<{ active: boolean; member: MemberSession }>("/api/membership/activate", {
      email: memberSession.email,
      memberCode: memberSession.memberCode,
    })
      .then((res) => {
        if (res.active && res.member) {
          setMemberSession(res.member);
        }
      })
      .catch((err) => {
        const msg = err instanceof Error ? err.message : "";
        if (msg.includes("belum aktif") || msg.includes("401")) {
          setMemberSession(null);
          try {
            localStorage.removeItem(MEMBER_SESSION_KEY);
          } catch {
            // ignore
          }
        }
      });
    // run once on mount to verify persisted session
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Hydrate full projects (including audio & images) from IndexedDB on startup
  useEffect(() => {
    let cancelled = false;
    loadProjectsFromIndexedDB(SEEDED_SAMPLE_IDS, createBlankProject)
      .then((idbProjects) => {
        if (cancelled) return;
        if (idbProjects && idbProjects.length > 0 && !userMutatedProjectsRef.current) {
          const currentLocal = latestProjectsRef.current;
          const idbMaxUpdated = Math.max(...idbProjects.map((p) => p.updatedAt || 0));
          const localMaxUpdated = Math.max(...currentLocal.map((p) => p.updatedAt || 0));
          const idbHasMedia = idbProjects.some(
            (p) =>
              Boolean(p.voiceSampleDataUrl) ||
              p.photos.some((ph) => Boolean(ph.dataUrl)) ||
              p.scenes.some((sc) => Boolean(sc.audioDataUrl || sc.customImageDataUrl || sc.customVideoDataUrl))
          );
          const localHasMedia = currentLocal.some(
            (p) =>
              Boolean(p.voiceSampleDataUrl) ||
              p.photos.some((ph) => Boolean(ph.dataUrl)) ||
              p.scenes.some((sc) => Boolean(sc.audioDataUrl || sc.customImageDataUrl || sc.customVideoDataUrl))
          );

          const shouldUseIdb =
            !hadLocalStorageRef.current ||
            idbMaxUpdated >= localMaxUpdated ||
            (idbHasMedia && !localHasMedia);

          if (shouldUseIdb) {
            setProjects(idbProjects);
            const restoredId = loadActiveProjectIdSync(idbProjects);
            setActiveProjectId(restoredId);
            const restoredProj = idbProjects.find((p) => p.id === restoredId) || idbProjects[0];
            const savedStep = loadActiveStepSync();
            if (savedStep <= 2 || (restoredProj && restoredProj.scenes.length > 0)) {
              setStep(savedStep);
            }
          }
        }
      })
      .finally(() => {
        if (!cancelled) setIdbHydrated(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Autosave projects continuously to both IndexedDB (lossless) & localStorage (sync fallback)
  useEffect(() => {
    saveProjectsToLocalFallback(projects);
    if (!idbHydrated && !userMutatedProjectsRef.current) return;

    const timer = window.setTimeout(() => {
      void saveProjectsToIndexedDB(projects);
    }, 150);

    return () => window.clearTimeout(timer);
  }, [projects, idbHydrated]);

  // Flush autosave immediately if tab hides, refreshes, or closes
  useEffect(() => {
    const flushSave = () => {
      const current = latestProjectsRef.current;
      saveProjectsToLocalFallback(current);
      if (idbHydrated || userMutatedProjectsRef.current) {
        void saveProjectsToIndexedDB(current);
      }
      saveActiveSessionMeta(activeProjectId, step);
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") flushSave();
    };
    window.addEventListener("pagehide", flushSave);
    window.addEventListener("beforeunload", flushSave);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("pagehide", flushSave);
      window.removeEventListener("beforeunload", flushSave);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [idbHydrated, activeProjectId, step]);

  // Persist active project ID & current studio step across refreshes
  useEffect(() => {
    saveActiveSessionMeta(activeProjectId, step);
  }, [activeProjectId, step]);

  useEffect(() => {
    try {
      if (memberSession) {
        localStorage.setItem(MEMBER_SESSION_KEY, JSON.stringify(memberSession));
      } else {
        localStorage.removeItem(MEMBER_SESSION_KEY);
      }
    } catch {
      // ignore quota errors
    }
  }, [memberSession]);

  useEffect(() => {
    try {
      localStorage.setItem(TRIAL_EXPORTS_STORAGE_KEY, String(trialExportsUsed));
    } catch {
      // ignore quota errors
    }
  }, [trialExportsUsed]);

  useEffect(() => {
    try {
      localStorage.setItem(USAGE_STATS_STORAGE_KEY, JSON.stringify(usageStats));
    } catch {
      // ignore quota errors
    }
  }, [usageStats]);

  const incrementMonthlyExports = () => {
    const mKey = getCurrentMonthKey();
    setUsageStats((prev) => ({
      ...prev,
      monthKey: mKey,
      monthlyExports: (prev.monthKey === mKey ? prev.monthlyExports : 0) + 1,
    }));
  };

  const incrementAiGeneratesToday = () => {
    const dKey = getCurrentDayKey();
    setUsageStats((prev) => ({
      ...prev,
      dayKey: dKey,
      aiToday: (prev.dayKey === dKey ? prev.aiToday : 0) + 1,
    }));
  };

  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeProjectId) || projects[0],
    [projects, activeProjectId]
  );

  const activeStyle = useMemo<VisualStyle>(() => {
    if (activeProject?.styleId === "art_director") {
      const ad = activeProject.artDirectorStyle;
      const pal = ad?.palette || [];
      return {
        id: "art_director",
        name: ad?.name || "Otomatis (gaya baru)",
        tagline: ad?.description || "Dirancang khusus oleh AI Art Director saat menulis naskah",
        bgColor: pal[0] || (ad?.isDark ? "#0F172A" : "#FAF8F4"),
        surfaceColor: ad?.isDark ? "#18233C" : "#FFFFFF",
        inkColor: ad?.isDark ? "#F8FAFC" : "#0F172A",
        mutedColor: ad?.isDark ? "#94A3B8" : "#64748B",
        accentColor: pal[1] || "#FF6A13",
        secondaryColor: pal[2] || "#38BDF8",
        pattern: ad?.isDark ? "glass_aurora" : "modern_3d_soft",
        strokeStyle: "cutout_shadow",
        isDark: ad ? Boolean(ad.isDark) : true,
        isCustom: true,
      };
    }
    const all = [...BUILTIN_STYLES, ...(activeProject?.customStyles || [])];
    return all.find((s) => s.id === activeProject?.styleId) || BUILTIN_STYLES[0];
  }, [activeProject]);

  const updateActiveProject = (patch: Partial<MotionProject>) => {
    if (!activeProject) return;
    userMutatedProjectsRef.current = true;
    setProjects((prev) =>
      prev.map((p) => (p.id === activeProject.id ? { ...p, ...patch, updatedAt: Date.now() } : p))
    );
  };

  const navigatePath = (
    targetUrl: "/" | "/app" | "/app?trial" | "/konfirmasi" | "/admingaloremotion" | "/promo",
    nextView: AppView
  ) => {
    if (typeof window !== "undefined") {
      const currentFull = `${window.location.pathname}${window.location.search}`;
      if (currentFull !== targetUrl) {
        window.history.pushState(null, "", targetUrl);
      }
      setUrlQuery(window.location.search);
    }
    setView(nextView);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const openStudioView = (nextStep?: StudioStep, forceTrial?: boolean) => {
    setScriptError(null);
    setTrialJustExportedThisVisit(false);
    if (nextStep) setStep(nextStep);
    const useTrialUrl = forceTrial ?? tier === "trial";
    if (useTrialUrl && !trialStartedAt) {
      const now = Date.now();
      setTrialStartedAt(now);
    }
    navigatePath(useTrialUrl ? "/app?trial" : "/app", "studio");
  };

  const openBerandaView = () => {
    setTrialJustExportedThisVisit(false);
    navigatePath("/", "beranda");
  };

  const openConfirmationView = (prefill?: ConfirmationPrefill) => {
    if (prefill && typeof prefill === "object" && !("nativeEvent" in prefill)) {
      setConfirmationPrefill(prefill);
    }
    navigatePath("/konfirmasi", "konfirmasi");
  };

  const handleStartTrial = () => {
    openStudioView(1, tier === "trial");
  };

  const handleRequestPaidMember = (planId: MembershipPlanId = "yearly") => {
    if (tier === "member") {
      openStudioView(1, false);
      return;
    }
    const safePlanId: MembershipPlanId =
      typeof planId === "string" && ["monthly", "yearly", "credit_10", "credit_20"].includes(planId)
        ? planId
        : "yearly";
    setCheckoutPlanId(safePlanId);
    setCheckoutTab("register");
    setCheckoutOpen(true);
  };

  const handleMemberActivated = (session: MemberSession) => {
    setMemberSession(session);
    setCheckoutOpen(false);
    openStudioView(step, false);
  };

  const handleLogoutMember = () => {
    setMemberSession(null);
    void signOutFirebase().catch(() => {});
    openBerandaView();
  };

  const handleLogoutTrial = async () => {
    await signOutFirebase().catch(() => {});
    setFirebaseUser(null);
    setTrialJustExportedThisVisit(false);
  };

  const handleTrialGoogleLogin = async () => {
    try {
      const user = await signInWithGoogleTrial();
      setFirebaseUser(user);
      await syncSignedInUser(user);
    } catch (err) {
      throw new Error(mapFirebaseAuthError(err));
    }
  };

  const handleTrialEmailLogin = async (email: string, password: string) => {
    try {
      const user = await signInWithEmailTrial(email, password);
      setFirebaseUser(user);
      await syncSignedInUser(user);
    } catch (err) {
      throw new Error(mapFirebaseAuthError(err));
    }
  };

  const handleSelectDemoStyle = (styleId: string) => {
    updateActiveProject({ styleId });
    openStudioView((activeProject?.scenes.length ?? 0) > 0 ? 4 : 1);
  };

  const goToStep = (nextStep: StudioStep) => {
    setScriptError(null);
    setStep(nextStep);
  };

  const handleGenerateScriptFromIdea = async (idea: VideoIdea | null) => {
    if (!activeProject) return;
    setScriptError(null);
    setIsGeneratingScript(true);
    try {
      const charSpec = resolveCharacterSpec(activeProject);
      const data = await postJson<{
        scenes?: SceneItem[];
        seo?: VideoSeoMetadata;
        artDirectorStyle?: ArtDirectorSpec;
      }>("/api/gemini/script", {
        topic: activeProject.topic,
        ideaTitle: idea?.title || activeProject.topic,
        ideaHook: idea?.hook || "",
        ideaOutline: idea?.outline || "",
        ideaVisualStyle: idea?.visualStyle || "",
        goal: activeProject.goal,
        durationPreset: activeProject.durationPreset,
        closingNote: activeProject.closingNote,
        sceneCount: activeProject.sceneCount,
        photoCount: activeProject.photos.length,
        aspectRatio: activeProject.aspectRatio,
        styleId: activeProject.styleId,
        styleName: activeStyle.name,
        styleTagline: activeStyle.tagline,
        characterMode: charSpec.mode,
        characterName: charSpec.name,
        characterDescription: charSpec.description,
      });
      const scenes: SceneItem[] = (data.scenes || []).map((sc: SceneItem, idx: number) => ({
        ...sc,
        id: sc.id || `sc-${Date.now()}-${idx}`,
        bullets: Array.isArray(sc.bullets) ? sc.bullets : [],
        durationSec: Number(sc.durationSec) || 4.25,
      }));
      updateActiveProject({
        scenes,
        ...(data.seo ? { seo: data.seo } : {}),
        ...(data.artDirectorStyle ? { artDirectorStyle: data.artDirectorStyle } : {}),
        title: idea?.title || activeProject.title,
      });
      incrementAiGeneratesToday();
      setStep(2);
    } catch (err) {
      setScriptError(err instanceof Error ? err.message : "Gagal menyusun naskah.");
    } finally {
      setIsGeneratingScript(false);
    }
  };

  const trialProjectLimitReached = tier === "trial" && projects.length >= 1;

  const handleCreateProject = () => {
    if (trialProjectLimitReached) {
      setDrawerOpen(true);
      return;
    }
    userMutatedProjectsRef.current = true;
    const blank = createBlankProject();
    setProjects((prev) => [blank, ...prev]);
    setActiveProjectId(blank.id);
    setStep(1);
  };

  const handleImportProject = (imported: MotionProject) => {
    const canReplaceStarter =
      tier === "trial" &&
      projects.length === 1 &&
      projects[0].scenes.length === 0 &&
      !projects[0].topic.trim();

    if (trialProjectLimitReached && !canReplaceStarter) {
      setDrawerOpen(true);
      return;
    }

    userMutatedProjectsRef.current = true;
    if (canReplaceStarter) {
      const merged: MotionProject = { ...imported, id: projects[0].id };
      setProjects([merged]);
      setActiveProjectId(merged.id);
      setStep(merged.scenes.length > 0 ? 4 : 1);
      return;
    }

    setProjects((prev) => [imported, ...prev]);
    setActiveProjectId(imported.id);
    setStep(imported.scenes.length > 0 ? 4 : 1);
  };

  const handleLoadPromoTemplate = () => {
    userMutatedProjectsRef.current = true;
    const promoSample = createSampleProjects().find((p) => p.id === "proj-galoremotion-promo");
    if (!promoSample) return;

    const canReplaceStarter =
      projects.length === 1 &&
      projects[0].scenes.length === 0 &&
      !projects[0].topic.trim();

    const targetId = canReplaceStarter ? projects[0].id : `proj-promo-${Date.now()}`;
    const loadedProj: MotionProject = {
      ...promoSample,
      id: targetId,
      updatedAt: Date.now(),
    };

    setProjects((prev) => {
      if (canReplaceStarter) return [loadedProj];
      return [loadedProj, ...prev.filter((p) => p.id !== targetId)];
    });
    setActiveProjectId(targetId);
    setStep(4);
    openStudioView(4);
    setDrawerOpen(false);
  };

  const handleDuplicateProject = () => {
    if (!activeProject || trialProjectLimitReached) {
      if (trialProjectLimitReached) setDrawerOpen(true);
      return;
    }
    userMutatedProjectsRef.current = true;
    const copy: MotionProject = {
      ...activeProject,
      id: `proj-${Date.now()}`,
      title: `${activeProject.title} (Salinan)`,
      updatedAt: Date.now(),
    };
    setProjects((prev) => [copy, ...prev]);
    setActiveProjectId(copy.id);
  };

  const handleCreateNextEpisode = () => {
    if (!activeProject || trialProjectLimitReached) {
      if (trialProjectLimitReached) setDrawerOpen(true);
      return;
    }
    userMutatedProjectsRef.current = true;
    const nextEp = (activeProject.episodeNumber || 1) + 1;
    const seriesTitle =
      activeProject.seriesTitle?.trim() ||
      activeProject.title.replace(/\s*—\s*Episode\s*\d+/i, "").trim() ||
      "Seri Video";

    const nextEpisodeProject: MotionProject = {
      ...activeProject,
      id: `proj-${Date.now()}`,
      seriesTitle,
      episodeNumber: nextEp,
      title: `${seriesTitle} — Episode ${nextEp}`,
      topic: `${seriesTitle} Episode ${nextEp}`,
      scenes: [],
      ideas: [],
      selectedIdeaId: null,
      updatedAt: Date.now(),
    };
    setProjects((prev) => [nextEpisodeProject, ...prev]);
    setActiveProjectId(nextEpisodeProject.id);
    setStep(1);
  };

  const handleDeleteProject = (id: string) => {
    userMutatedProjectsRef.current = true;
    setProjects((prev) => {
      const filtered = prev.filter((p) => p.id !== id);
      if (filtered.length === 0) {
        const fresh = createBlankProject();
        setActiveProjectId(fresh.id);
        setStep(1);
        return [fresh];
      }
      if (id === activeProjectId) {
        setActiveProjectId(filtered[0].id);
        setStep(1);
      }
      return filtered;
    });
  };

  const hasScenes = (activeProject?.scenes.length ?? 0) > 0;
  const trialParam = useMemo(() => new URLSearchParams(urlQuery).get("trial") || "", [urlQuery]);
  const isTrialTimeExpired = Date.now() - trialStartedAt >= TRIAL_DURATION_MS;
  const trialDaysLeft = Math.max(0, Math.ceil((trialStartedAt + TRIAL_DURATION_MS - Date.now()) / (24 * 60 * 60 * 1000)));
  const isTrialLoginRequired = view === "studio" && tier === "trial" && !firebaseUser;
  const isTrialExpired =
    tier === "trial" &&
    Boolean(firebaseUser) &&
    (trialParam === "habis" ||
      trialParam === "expired" ||
      isTrialTimeExpired ||
      (trialExportsUsed >= 1 && !trialJustExportedThisVisit));
  const isCreditExhausted =
    tier === "member" &&
    typeof memberSession?.creditsRemaining === "number" &&
    memberSession.creditsRemaining < 2 &&
    !trialJustExportedThisVisit;
  const showTrialExpiredScreen = view === "studio" && !isTrialLoginRequired && (isTrialExpired || isCreditExhausted);

  return (
    <div className="flex min-h-screen flex-col overflow-x-clip text-[#f1f5f9]">
      {/* Floating Neon 3-Zone Top Bar */}
      <div className="sticky top-3 z-30 mx-auto w-full max-w-[1240px] px-2.5 sm:px-6">
        <header className="flex w-full min-w-0 items-center justify-between gap-1.5 rounded-[18px] border border-[#00f0ff]/35 bg-[#0e1322]/90 px-2.5 py-2 shadow-[0_0_24px_rgba(0,240,255,0.14),0_12px_28px_rgba(0,0,0,0.6)] backdrop-blur-md sm:gap-6 sm:px-4 sm:py-2.5">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={openBerandaView}
            aria-label="Galore Motion"
            className="flex min-w-0 shrink-0 items-center gap-1.5 font-[var(--font-display)] text-[15px] font-extrabold tracking-tight text-[#f1f5f9] whitespace-nowrap sm:gap-2.5 sm:text-xl"
          >
            <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[9px] border border-[#00f0ff]/60 bg-[#00f0ff] text-[#060913] shadow-[0_0_14px_rgba(0,240,255,0.55)] sm:h-8 sm:w-8 sm:rounded-[10px]">
              <Play className="h-3.5 w-3.5 fill-current translate-x-0.5 sm:h-4 sm:w-4" />
            </span>
            <span className="hidden truncate min-[480px]:inline sm:inline">Galore Motion</span>
          </button>

          {/* Zone 2: Beranda / Subpage Links OR 4-Step Studio Tabs */}
          {view === "studio" && !showTrialExpiredScreen ? (
            <nav
              aria-label="Tahapan Studio"
              className="hidden items-center gap-1 rounded-xl border border-white/10 bg-[#070912]/80 p-1 lg:flex"
            >
              {STEPS.map((st) => {
                const active = step === st.id;
                const disabled = st.id > 2 && !hasScenes;
                return (
                  <button
                    key={st.id}
                    type="button"
                    disabled={disabled}
                    onClick={() => goToStep(st.id)}
                    className={`flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-extrabold transition whitespace-nowrap shrink-0 ${
                      active
                        ? "bg-[#00f0ff] text-[#060913] shadow-[0_0_16px_rgba(0,240,255,0.45)]"
                        : "text-[#94a3b8] hover:bg-white/5 hover:text-[#f1f5f9] disabled:cursor-not-allowed disabled:opacity-35"
                    }`}
                  >
                    <span
                      className={`inline-flex h-5 w-5 items-center justify-center rounded-full font-[var(--font-display)] text-xs tabular-nums ${
                        active
                          ? "bg-[#060913] text-[#00f0ff]"
                          : "border border-white/20 bg-[#141c31] text-[#f1f5f9]"
                      }`}
                    >
                      {st.id}
                    </span>
                    {st.label}
                  </button>
                );
              })}
            </nav>
          ) : (
            <nav aria-label="Navigasi Beranda" className="hidden items-center gap-6 md:flex">
              {LANDING_LINKS.map((item) => (
                <a
                  key={item.href}
                  href={`/${item.href}`}
                  onClick={(e) => {
                    if (view !== "beranda") {
                      e.preventDefault();
                      openBerandaView();
                    }
                  }}
                  className="text-xs font-extrabold text-[#94a3b8] transition hover:text-[#00f0ff] whitespace-nowrap shrink-0"
                >
                  {item.label}
                </a>
              ))}
            </nav>
          )}

          {/* Zone 3: Primary Action + Token + Signed-in Profile Menu */}
          <div className="flex min-w-0 items-center gap-1.5 shrink-0 sm:gap-2">
            {view === "studio" && !showTrialExpiredScreen ? (
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                className="galore-btn inline-flex items-center gap-1 rounded-xl border-[#00f0ff]/35 bg-[#141c31] px-2.5 py-1.5 text-[11px] font-extrabold text-[#f1f5f9] hover:border-[#00f0ff] whitespace-nowrap shrink-0 sm:gap-2 sm:px-4 sm:py-2 sm:text-xs"
              >
                <FolderOpen className="h-3.5 w-3.5 text-[#00f0ff] sm:h-4 sm:w-4" />
                Proyek Saya
              </button>
            ) : showTrialExpiredScreen ? (
              <button
                type="button"
                onClick={() => {
                  setCheckoutTab("login");
                  setCheckoutOpen(true);
                }}
                className="galore-btn inline-flex items-center gap-1.5 rounded-xl border-[#00f0ff]/60 bg-[#00f0ff] px-2.5 py-1.5 text-[11px] font-extrabold text-[#060913] whitespace-nowrap shrink-0 sm:gap-2 sm:px-4 sm:py-2 sm:text-xs"
              >
                <Crown className="h-3.5 w-3.5" />
                Masuk Member
              </button>
            ) : (
              <button
                type="button"
                onClick={() => openStudioView(1)}
                className="galore-btn inline-flex items-center gap-1.5 rounded-xl border-[#00f0ff]/60 bg-[#00f0ff] px-2.5 py-1.5 text-[11px] font-extrabold text-[#060913] shadow-[0_0_16px_rgba(0,240,255,0.4)] whitespace-nowrap shrink-0 sm:gap-2 sm:px-4 sm:py-2 sm:text-xs"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {tier === "member" ? "Masuk Studio" : "Buka Studio"}
              </button>
            )}

            {/* Afiliasi Button (only outside member/studio menu) */}
            {view !== "studio" && tier !== "member" && (
              <button
                type="button"
                onClick={() => setAffiliateModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-gradient-to-r from-emerald-950/70 to-[#071c14] px-2 py-1 text-xs font-black text-emerald-400 transition hover:border-emerald-400 hover:bg-emerald-950/90 hover:shadow-[0_0_16px_rgba(16,185,129,0.35)] shrink-0 sm:px-2.5"
                title="Program Afiliasi - Komisi s.d 40%"
              >
                <Handshake className="h-3.5 w-3.5 text-emerald-400" />
                <span className="hidden sm:inline text-[11px] font-bold text-emerald-300">Afiliasi</span>
                <span className="rounded-full bg-emerald-500/20 px-1.5 py-0.2 text-[10px] font-extrabold text-emerald-300">
                  40%
                </span>
              </button>
            )}

            {/* Token AI Pill Button (next to Profile) */}
            <button
              type="button"
              onClick={() => setTokenModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#00f0ff]/50 bg-gradient-to-r from-[#08182b] to-[#0c1f36] px-2 py-1 text-xs font-black text-[#00f0ff] transition hover:border-[#00f0ff] hover:bg-[#0e2542] hover:shadow-[0_0_16px_rgba(0,240,255,0.4)] shrink-0 sm:px-2.5"
              title="Isi Token AI"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#22ff88]" />
              <span className="font-mono tabular-nums text-[#f1f5f9]">{tokenBalance.toLocaleString("id-ID")}</span>
              <span className="hidden sm:inline text-[11px] font-bold text-[#00f0ff]/85">Token</span>
            </button>

            {(memberSession || firebaseUser) && !isTrialLoginRequired && (
              <UserProfileMenu
                displayName={
                  memberSession?.fullName ||
                  firebaseUser?.displayName ||
                  firebaseUser?.email?.split("@")[0] ||
                  "Kreator"
                }
                email={memberSession?.email || firebaseUser?.email || ""}
                tier={tier}
                memberSession={memberSession}
                trialDaysLeft={trialDaysLeft}
                trialExportsUsed={trialExportsUsed}
                monthlyExportsCount={
                  usageStats.monthKey === getCurrentMonthKey() ? usageStats.monthlyExports : 0
                }
                aiGeneratesToday={
                  usageStats.dayKey === getCurrentDayKey() ? usageStats.aiToday : 0
                }
                tokenBalance={tokenBalance}
                onOpenTokenModal={() => setTokenModalOpen(true)}
                onOpenAffiliateModal={() => setAffiliateModalOpen(true)}
                onUpgradeToMember={() => handleRequestPaidMember("yearly")}
                onGoConfirmation={() => openConfirmationView()}
                onLogout={() => {
                  if (tier === "member") {
                    handleLogoutMember();
                  } else {
                    void handleLogoutTrial();
                  }
                }}
              />
            )}
          </div>
        </header>

        {/* Mobile Stepper in Studio */}
        {view === "studio" && !showTrialExpiredScreen && (
          <div className="mt-2 flex gap-1 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:hidden">
            {STEPS.map((st) => {
              const active = step === st.id;
              const disabled = st.id > 2 && !hasScenes;
              return (
                <button
                  key={st.id}
                  type="button"
                  disabled={disabled}
                  onClick={() => goToStep(st.id)}
                  className={`rounded-xl border px-2.5 py-1.5 text-[11px] font-extrabold whitespace-nowrap shrink-0 transition sm:px-3 sm:text-xs ${
                    active
                      ? "border-[#00f0ff] bg-[#00f0ff] text-[#060913] shadow-[0_0_14px_rgba(0,240,255,0.45)]"
                      : "border-white/15 bg-[#0e1322]/90 text-[#94a3b8] disabled:opacity-35"
                  }`}
                >
                  {st.id}. {st.label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Main Content */}
      <main className="mx-auto w-full min-w-0 max-w-[1240px] flex-1 px-3 pt-4 pb-14 sm:px-6 sm:pt-6 sm:pb-16">
        {view === "konfirmasi" && (
          <ConfirmationPage
            prefill={confirmationPrefill}
            onBackBeranda={openBerandaView}
            onOpenRegisterModal={() => {
              setCheckoutTab("register");
              setCheckoutOpen(true);
            }}
            onMemberActivated={handleMemberActivated}
          />
        )}

        {view === "admin" && <AdminOrdersPage onBackBeranda={openBerandaView} />}

        {view === "promo" && <PromoVideoPage onBackBeranda={openBerandaView} />}

        {view === "beranda" && (
          <LandingPage
            tier={tier}
            trialExportsUsed={trialExportsUsed}
            onStartTrial={handleStartTrial}
            onRequestPaidMember={() => handleRequestPaidMember("yearly")}
            onGoConfirmation={() => openConfirmationView()}
            onSelectDemoStyle={handleSelectDemoStyle}
            onOpenAffiliate={() => setAffiliateModalOpen(true)}
          />
        )}

        {view === "studio" && isTrialLoginRequired && !authReady && (
          <div className="flex min-h-[65vh] flex-col items-center justify-center gap-3 text-center">
            <Loader2 className="h-7 w-7 animate-spin text-[#00f0ff]" />
            <p className="text-xs font-bold text-[#94a3b8]">Memeriksa sesi trial...</p>
          </div>
        )}

        {view === "studio" && isTrialLoginRequired && authReady && (
          <TrialLoginView
            onGoogleLogin={handleTrialGoogleLogin}
            onEmailLogin={handleTrialEmailLogin}
            onOpenMemberLoginModal={() => {
              setCheckoutTab("login");
              setCheckoutOpen(true);
            }}
            onBackBeranda={openBerandaView}
          />
        )}

        {view === "studio" && showTrialExpiredScreen && (
          <TrialExpiredView
            onSelectPlan={(selectedPlan) => {
              setCheckoutPlanId(selectedPlan);
              setCheckoutTab("register");
              setCheckoutOpen(true);
            }}
            onOpenMemberLogin={() => {
              setCheckoutTab("login");
              setCheckoutOpen(true);
            }}
            onGoConfirmation={() => openConfirmationView()}
            onExitToHome={() => {
              void handleLogoutTrial();
              openBerandaView();
            }}
          />
        )}

        {view === "studio" && !isTrialLoginRequired && !showTrialExpiredScreen && (
          <>
            {/* Compact Studio Tier & Navigation Bar */}
            <div className="mb-4 flex min-w-0 flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-white/10 bg-[#0c1120]/90 px-3 py-2 text-[11px] sm:mb-5 sm:px-4 sm:py-2.5 sm:text-xs">
              <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1">
                <button
                  type="button"
                  onClick={openBerandaView}
                  className="inline-flex shrink-0 items-center gap-1.5 font-extrabold text-[#94a3b8] transition hover:text-[#00f0ff]"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Beranda & Demo
                </button>
                <span className="text-white/20">·</span>
                {tier === "member" && memberSession ? (
                  <span className="inline-flex items-center gap-1.5 font-extrabold text-[#00f0ff]">
                    <Crown className="h-3.5 w-3.5" />
                    Member ({memberSession.email}) ·{" "}
                    {typeof memberSession.creditsRemaining === "number"
                      ? `Sisa ${memberSession.creditsRemaining} kredit`
                      : "1080p tanpa batas"}
                  </span>
                ) : (
                  <span className="font-semibold text-[#cbd5e1]">
                    Trial 3 Hari{firebaseUser?.email ? ` (${firebaseUser.email})` : ""} · Sisa{" "}
                    <strong className="text-[#00f0ff] tabular-nums">{trialDaysLeft} hari</strong> ·{" "}
                    <strong className="text-[#facc15] tabular-nums">
                      {Math.max(0, 1 - trialExportsUsed)}/1 ekspor (720p)
                    </strong>
                  </span>
                )}
              </div>

              {tier === "trial" ? (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openConfirmationView()}
                    className="font-bold text-[#94a3b8] underline hover:text-[#22ff88]"
                  >
                    Konfirmasi Bayar
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCheckoutPlanId("yearly");
                      setCheckoutTab("register");
                      setCheckoutOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#facc15]/50 bg-[#facc15]/15 px-3 py-1.5 font-extrabold text-[#facc15] transition hover:bg-[#facc15] hover:text-[#060913]"
                  >
                    <Crown className="h-3.5 w-3.5" />
                    Daftar Member
                  </button>
                  {firebaseUser && (
                    <button
                      type="button"
                      onClick={handleLogoutTrial}
                      className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-[#141c31] px-2.5 py-1.5 font-bold text-[#94a3b8] transition hover:border-[#ff2e93] hover:text-[#ff8ac2]"
                    >
                      <LogOut className="h-3 w-3" />
                      Keluar
                    </button>
                  )}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={handleLogoutMember}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-[#141c31] px-3 py-1.5 font-bold text-[#cbd5e1] transition hover:border-[#ff2e93] hover:text-[#ff8ac2]"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Keluar Member
                </button>
              )}
            </div>

            {scriptError && (
              <div
                role="alert"
                className="mb-5 flex items-start justify-between gap-3 rounded-2xl border border-[#ff2e93]/60 bg-[#2a0c1d] px-4 py-3 text-sm font-bold text-[#ff8ac2] shadow-[0_0_20px_rgba(255,46,147,0.2)]"
              >
                <span>{scriptError}</span>
                <button
                  type="button"
                  onClick={() => setScriptError(null)}
                  aria-label="Tutup pesan error"
                  className="rounded-lg p-1 text-[#ff8ac2] hover:bg-white/10 shrink-0"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}

            {step === 1 && activeProject && (
              <StepTopicIdeas
                project={activeProject}
                activeStyle={activeStyle}
                onUpdateProject={updateActiveProject}
                onImportProject={handleImportProject}
                trialProjectLimitReached={trialProjectLimitReached}
                onGoNext={() => goToStep(2)}
                onJumpPreview={() => goToStep(4)}
                onGenerateScriptFromIdea={handleGenerateScriptFromIdea}
                isGeneratingScript={isGeneratingScript}
              />
            )}

            {step === 2 && activeProject && (
              <StepScriptAudio
                viewMode="naskah"
                project={activeProject}
                activeStyleName={activeStyle.name}
                activeStyle={activeStyle}
                onUpdateProject={updateActiveProject}
                onGenerateScriptFromIdea={handleGenerateScriptFromIdea}
                onClearScriptError={() => setScriptError(null)}
                isGeneratingScript={isGeneratingScript}
                tokenBalance={tokenBalance}
                activeUserEmail={activeUserEmail}
                memberCode={memberSession?.memberCode}
                onOpenTokenModal={() => setTokenModalOpen(true)}
                onBack={() => goToStep(1)}
                onNext={() => goToStep(3)}
              />
            )}

            {step === 3 && activeProject && (
              <StepScriptAudio
                viewMode="suara"
                project={activeProject}
                activeStyleName={activeStyle.name}
                activeStyle={activeStyle}
                onUpdateProject={updateActiveProject}
                onGenerateScriptFromIdea={handleGenerateScriptFromIdea}
                onClearScriptError={() => setScriptError(null)}
                isGeneratingScript={isGeneratingScript}
                tokenBalance={tokenBalance}
                activeUserEmail={activeUserEmail}
                memberCode={memberSession?.memberCode}
                onOpenTokenModal={() => setTokenModalOpen(true)}
                onBack={() => goToStep(2)}
                onNext={() => goToStep(4)}
              />
            )}

            {step === 4 && activeProject && (
              <StepPreviewExport
                project={activeProject}
                activeStyle={activeStyle}
                onBack={() => goToStep(3)}
                onGoToStep={goToStep}
                onUpdateProject={updateActiveProject}
                onImportProject={handleImportProject}
                trialProjectLimitReached={trialProjectLimitReached}
                onDuplicateProject={handleDuplicateProject}
                onCreateNextEpisode={handleCreateNextEpisode}
                tier={tier}
                trialExportsUsed={trialExportsUsed}
                tokenBalance={tokenBalance}
                activeUserEmail={activeUserEmail}
                memberCode={memberSession?.memberCode}
                onOpenTokenModal={() => setTokenModalOpen(true)}
                onExportCompleted={() => {
                  setTrialJustExportedThisVisit(true);
                  incrementMonthlyExports();
                  if (tier === "trial") {
                    setTrialExportsUsed((n) => n + 1);
                    if (firebaseUser) {
                      void recordTrialExportInFirestore(firebaseUser).catch(() => {});
                    }
                  } else if (memberSession && typeof memberSession.creditsRemaining === "number") {
                    postJson<{ ok: boolean; creditsRemaining?: number }>(
                      "/api/membership/consume-credit",
                      {
                        email: memberSession.email,
                        orderCode: memberSession.orderCode,
                        cost: 2,
                      }
                    )
                      .then((res) => {
                        if (typeof res.creditsRemaining === "number") {
                          setMemberSession((prev) =>
                            prev ? { ...prev, creditsRemaining: res.creditsRemaining } : prev
                          );
                        }
                      })
                      .catch(() => {
                        // ignore network error on credit sync
                      });
                  }
                }}
                onUpgradeToMember={() => {
                  setCheckoutPlanId("yearly");
                  setCheckoutTab("register");
                  setCheckoutOpen(true);
                }}
              />
            )}
          </>
        )}
      </main>

      <footer className="border-t border-white/10 bg-[#070912]/80 py-5">
        <div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-4 px-6 text-xs font-medium text-[#94a3b8]">
          <span className="font-[var(--font-display)] text-sm font-bold text-[#00f0ff]">Galore Motion</span>
          <div className="flex flex-wrap items-center gap-4">
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                openBerandaView();
              }}
              className="hover:text-[#00f0ff]"
            >
              Beranda
            </a>
            <span aria-hidden="true">·</span>
            <a
              href={tier === "trial" ? "/app?trial" : "/app"}
              onClick={(e) => {
                e.preventDefault();
                openStudioView(1);
              }}
              className="hover:text-[#00f0ff]"
            >
              Studio
            </a>
            <span aria-hidden="true">·</span>
            <a
              href="/konfirmasi"
              onClick={(e) => {
                e.preventDefault();
                openConfirmationView();
              }}
              className="hover:text-[#00f0ff]"
            >
              Konfirmasi Pembayaran
            </a>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => setAffiliateModalOpen(true)}
              className="inline-flex items-center gap-1 font-bold text-emerald-400 hover:text-emerald-300"
            >
              <Handshake className="h-3.5 w-3.5 text-emerald-400" />
              Program Afiliasi (Komisi s.d 40%)
            </button>
          </div>
        </div>
      </footer>

      <ProjectsDrawer
        open={drawerOpen}
        projects={projects}
        activeProjectId={activeProject?.id || ""}
        onClose={() => setDrawerOpen(false)}
        onSelectProject={(id) => {
          setActiveProjectId(id);
          const found = projects.find((p) => p.id === id);
          setStep(found && found.scenes.length > 0 ? 4 : 1);
          openStudioView(found && found.scenes.length > 0 ? 4 : 1);
        }}
        onCreateProject={handleCreateProject}
        onLoadPromoTemplate={handleLoadPromoTemplate}
        onImportProject={handleImportProject}
        onDeleteProject={handleDeleteProject}
        tier={tier}
        trialProjectLimitReached={trialProjectLimitReached}
        onUpgradeToMember={() => {
          setCheckoutPlanId("yearly");
          setCheckoutTab("register");
          setCheckoutOpen(true);
        }}
        onGoBeranda={openBerandaView}
      />

      <MemberCheckoutModal
        open={checkoutOpen}
        initialTab={checkoutTab}
        initialPlanId={checkoutPlanId}
        onClose={() => setCheckoutOpen(false)}
        onGoConfirmation={(prefill) => openConfirmationView(prefill)}
        onMemberActivated={handleMemberActivated}
      />

      <AiTokenModal
        open={tokenModalOpen}
        onClose={() => setTokenModalOpen(false)}
        email={activeUserEmail}
        fullName={memberSession?.fullName || firebaseUser?.displayName || ""}
        onGoConfirmation={(prefill) => openConfirmationView(prefill)}
      />

      <AffiliateModal
        open={affiliateModalOpen}
        onClose={() => setAffiliateModalOpen(false)}
        userEmail={activeUserEmail}
        userName={memberSession?.fullName || firebaseUser?.displayName || ""}
      />

      <OfflineIndicator />
    </div>
  );
}

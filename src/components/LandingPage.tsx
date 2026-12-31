import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  Film,
  GraduationCap,
  Handshake,
  Layers,
  Mic,
  Palette,
  Play,
  Scissors,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Target,
  Type as TypeIcon,
  UserCheck,
  Volume2,
  Wand2,
} from "lucide-react";
import { BUILTIN_STYLES, createSampleProjects } from "../data/presets";
import { renderMotionFrame } from "../engine/canvasRenderer";
import { hasCustomShowcasePreview, renderStyleShowcasePreview } from "../engine/styleShowcasePreview";
import { SceneItem, VisualStyle } from "../types/motion";
import { MotionPreviewPlayer } from "./MotionPreviewPlayer";

export type MembershipTier = "trial" | "member";

interface LandingPageProps {
  tier: MembershipTier;
  trialExportsUsed: number;
  onStartTrial: () => void;
  onRequestPaidMember: () => void;
  onGoConfirmation: () => void;
  onSelectDemoStyle: (styleId: string) => void;
  onOpenAffiliate?: () => void;
}

const DEMO_SCENES: Record<string, SceneItem> = {
  sobekan: {
    id: "demo-sobekan",
    headline: "Selalu milih kardus?",
    narasi: "Pernah heran gak kenapa kucing selalu milih masuk kardus?",
    visualCue: "",
    motionPreset: "kinetic_type",
    illustration2d: "cat_box",
    sceneMood: "paper",
    statValue: "",
    statLabel: "",
    bullets: [],
    photoIndex: -1,
    durationSec: 4,
  },
  modern3d: {
    id: "demo-modern3d",
    headline: "Naik Satu Anak Tangga",
    narasi: "Satu langkah kecil hari ini tetap bikin kamu lebih tinggi.",
    visualCue: "",
    motionPreset: "stat_counter",
    illustration2d: "chart_growth",
    sceneMood: "paper",
    statValue: "+1 Lv",
    statLabel: "Mulai dari satu langkah",
    bullets: [],
    photoIndex: -1,
    durationSec: 4,
  },
  popart: {
    id: "demo-popart",
    headline: "Wajib Berani Beda!",
    narasi: "Warna pop kontras tinggi langsung mencuri perhatian dalam tiga detik.",
    visualCue: "",
    motionPreset: "kinetic_type",
    illustration2d: "megaphone_cta",
    sceneMood: "paper",
    statValue: "",
    statLabel: "",
    bullets: [],
    photoIndex: -1,
    durationSec: 4,
  },
  scribble3d: {
    id: "demo-scribble",
    headline: "Mulai dari langkah kecil",
    narasi: "Konsisten 5 menit tiap hari jauh lebih kuat daripada nunggu siap.",
    visualCue: "Coretan tangan 3D dinamis",
    motionPreset: "kinetic_type",
    statValue: "",
    statLabel: "",
    bullets: [],
    photoIndex: -1,
    durationSec: 4,
  },
  uiweb: {
    id: "demo-uiweb",
    headline: "3 Langkah Atur Konten",
    narasi: "Tulis topik, pilih suara, dan animasi langsung tersusun rapi.",
    visualCue: "Kartu UI modern",
    motionPreset: "checklist",
    statValue: "",
    statLabel: "",
    bullets: ["Pilih ide viral", "Isi suara narator", "Export Full HD"],
    photoIndex: -1,
    durationSec: 4,
  },
  blueprint: {
    id: "demo-blueprint",
    headline: "Struktur Video Jelas",
    narasi: "Setiap detik dirancang menjaga perhatian penonton sampai akhir.",
    visualCue: "Diagram alur cetak biru",
    motionPreset: "flowchart",
    statValue: "",
    statLabel: "",
    bullets: ["Hook 3 detik", "Isi padat", "Ajakan penutup"],
    photoIndex: -1,
    durationSec: 4,
  },
  futuristik: {
    id: "demo-futuristik",
    headline: "Lebih Cepat 6x",
    narasi: "Produksi konten harian tanpa perlu membuka software edit rumit.",
    visualCue: "Counter neon futuristik",
    motionPreset: "stat_counter",
    statValue: "1080p",
    statLabel: "Tajam siap upload",
    bullets: [],
    photoIndex: -1,
    durationSec: 4,
  },
  retro: {
    id: "demo-retro",
    headline: "Dulu vs Sekarang",
    narasi: "Berhenti habiskan dua jam hanya untuk potong klip dan subtitle.",
    visualCue: "Perbandingan dua cara",
    motionPreset: "split_compare",
    statValue: "",
    statLabel: "",
    bullets: ["Edit manual 2 jam", "Galore Motion 10 menit"],
    photoIndex: -1,
    durationSec: 4,
  },
  oneline: {
    id: "demo-oneline",
    headline: "Tenang & Terarah",
    narasi: "Pesan sederhana yang tepat sasaran lebih mudah diingat penonton.",
    visualCue: "Kutipan garis minimalis",
    motionPreset: "quote_callout",
    statValue: "",
    statLabel: "",
    bullets: [],
    photoIndex: -1,
    durationSec: 4,
  },
  papercut: {
    id: "demo-papercut",
    headline: "Promo Kue Pukis",
    narasi: "Masukkan foto produkmu sendiri dan biarkan tampil bergerak.",
    visualCue: "Kolase kertas & foto",
    motionPreset: "stat_counter",
    statValue: "15rb",
    statLabel: "Lumer tiap gigitan",
    bullets: [],
    photoIndex: -1,
    durationSec: 4,
  },
  neobrutal: {
    id: "demo-neobrutal",
    headline: "Berani Tampil Beda",
    narasi: "Gaya poster tebal dengan kontras tinggi bikin penonton langsung berhenti scroll.",
    visualCue: "Poster grafis tegas",
    motionPreset: "kinetic_type",
    statValue: "",
    statLabel: "",
    bullets: [],
    photoIndex: -1,
    durationSec: 4,
  },
  glassdark: {
    id: "demo-glassdark",
    headline: "Tampilan Modern",
    narasi: "Kartu kaca buram dengan pendar cahaya halus untuk brand teknologi dan edukasi.",
    visualCue: "Kaca buram aurora",
    motionPreset: "checklist",
    statValue: "",
    statLabel: "",
    bullets: ["Teks super jelas", "Transisi halus", "Siap 1080p HD"],
    photoIndex: -1,
    durationSec: 4,
  },
  chalkboard: {
    id: "demo-chalkboard",
    headline: "Rumus Fokus 10 Menit",
    narasi: "Ubah materi pelajaran dan tips harian jadi visual papan tulis yang akrab.",
    visualCue: "Kapur papan tulis",
    motionPreset: "stat_counter",
    statValue: "10 Mnt",
    statLabel: "Tanpa distraksi HP",
    bullets: [],
    photoIndex: -1,
    durationSec: 4,
  },
  mangapop: {
    id: "demo-mangapop",
    headline: "Wajib Coba Hari Ini!",
    narasi: "Titik halftone komik dan frame pop yang seru untuk konten anak muda.",
    visualCue: "Panel komik dinamis",
    motionPreset: "quote_callout",
    statValue: "",
    statLabel: "",
    bullets: [],
    photoIndex: -1,
    durationSec: 4,
  },
  editorial: {
    id: "demo-editorial",
    headline: "Catatan Redaksi",
    narasi: "Tata letak majalah klasik untuk fakta mendalam, opini, dan cerita inspiratif.",
    visualCue: "Gaya koran editorial",
    motionPreset: "split_compare",
    statValue: "",
    statLabel: "",
    bullets: ["Sekadar opini", "Data & cerita nyata"],
    photoIndex: -1,
    durationSec: 4,
  },
  watercolor: {
    id: "demo-watercolor",
    headline: "Pelan Tapi Pasti",
    narasi: "Kamu nggak harus langsung hebat, cukup terus melangkah sedikit demi sedikit.",
    visualCue: "Sapuan cat air tenang",
    motionPreset: "quote_callout",
    illustration2d: "heart_care",
    statValue: "",
    statLabel: "",
    bullets: [],
    photoIndex: -1,
    durationSec: 4,
  },
  pixelrpg: {
    id: "demo-pixelrpg",
    headline: "Level Up Skill!",
    narasi: "Kuasai 1 skill baru tiap minggu dan lihat hasilnya dalam 90 hari.",
    visualCue: "RPG 16-bit retro",
    motionPreset: "stat_counter",
    illustration2d: "rocket_boost",
    statValue: "+90 XP",
    statLabel: "Naik level tiap hari",
    bullets: [],
    photoIndex: -1,
    durationSec: 4,
  },
  celanime: {
    id: "demo-celanime",
    headline: "Jangan Menyerah Dulu",
    narasi: "Setiap tokoh hebat selalu melewati babak terberat sebelum bersinar.",
    visualCue: "Cel anime dramatis",
    motionPreset: "kinetic_type",
    illustration2d: "rocket_boost",
    statValue: "",
    statLabel: "",
    bullets: [],
    photoIndex: -1,
    durationSec: 4,
  },
  ukiyoe: {
    id: "demo-ukiyoe",
    headline: "Kisah Masa Silam",
    narasi: "Sejarah selalu menyimpan pelajaran berharga buat generasi hari ini.",
    visualCue: "Cukil kayu Ukiyo-e",
    motionPreset: "kinetic_type",
    illustration2d: "book_story",
    statValue: "",
    statLabel: "",
    bullets: [],
    photoIndex: -1,
    durationSec: 4,
  },
  wayang: {
    id: "demo-wayang",
    headline: "Petuah Leluhur",
    narasi: "Sabar dan tekun adalah kunci saat menghadapi badai kehidupan.",
    visualCue: "Siluet senja Nusantara",
    motionPreset: "quote_callout",
    illustration2d: "book_story",
    statValue: "",
    statLabel: "",
    bullets: [],
    photoIndex: -1,
    durationSec: 4,
  },
  rubberhose: {
    id: "demo-rubberhose",
    headline: "Mitos vs Fakta!",
    narasi: "Ternyata banyak kebiasaan lama yang bikin kerjaan malah makin lambat.",
    visualCue: "Kartun klasik 1930",
    motionPreset: "split_compare",
    illustration2d: "clock_timer",
    statValue: "",
    statLabel: "",
    bullets: ["Kerja lembur terus", "Kerja fokus 2 jam"],
    photoIndex: -1,
    durationSec: 4,
  },
  crayon: {
    id: "demo-crayon",
    headline: "Ide Bekal Praktis",
    narasi: "Tiga bahan sederhana di kulkas bisa jadi sarapan favorit keluarga.",
    visualCue: "Krayon ceria",
    motionPreset: "checklist",
    illustration2d: "food_promo",
    statValue: "",
    statLabel: "",
    bullets: ["Roti panggang keju", "Telur orak-arik", "Buah potong segar"],
    photoIndex: -1,
    durationSec: 4,
  },
  lightbox: {
    id: "demo-lightbox",
    headline: "Tenangkan Pikiranmu",
    narasi: "Tarik napas sejenak malam ini, tidak semua hal harus selesai hari ini.",
    visualCue: "Lightbox kertas hangat",
    motionPreset: "kinetic_type",
    illustration2d: "cozy_bed",
    statValue: "",
    statLabel: "",
    bullets: [],
    photoIndex: -1,
    durationSec: 4,
  },
  sketchnote: {
    id: "demo-sketchnote",
    headline: "Aturan Keuangan 50/30/20",
    narasi: "Bagi gaji bulananmu jadi tiga pos jelas biar tabungan aman.",
    visualCue: "Sketchnote catatan",
    motionPreset: "flowchart",
    illustration2d: "money_save",
    statValue: "",
    statLabel: "",
    bullets: ["50% Kebutuhan", "30% Keinginan", "20% Tabungan"],
    photoIndex: -1,
    durationSec: 4,
  },
  minidoc: {
    id: "demo-minidoc",
    headline: "Kenapa Brand Besar Gagal?",
    narasi: "Mengintip kesalahan fatal yang sering luput dari perhatian para pendiri.",
    visualCue: "Arsip dokumenter",
    motionPreset: "stat_counter",
    illustration2d: "chart_growth",
    statValue: "78%",
    statLabel: "Terlambat beradaptasi",
    bullets: [],
    photoIndex: -1,
    durationSec: 4,
  },
};

function LiveDemoCanvas({ style, phaseOffset = 0 }: { style: VisualStyle; phaseOffset?: number }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const scene = DEMO_SCENES[style.id] || DEMO_SCENES.futuristik;
    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    let raf = 0;
    let isVisible = true;
    const start = performance.now();
    let lastDraw = 0;

    const demoSub =
      style.id === "sobekan"
        ? "stiker_kertas"
        : style.id === "modern3d" ||
            style.id === "popart" ||
            style.id === "crayon" ||
            style.id === "scribble3d" ||
            style.id === "futuristik"
          ? "kapsul_melayang"
          : "handwritten";

    const loadedImages = new Map<string, HTMLImageElement>();
    const photoUrls: string[] = [];

    const renderFrame = (elapsedSec: number) => {
      const t = elapsedSec + phaseOffset;
      const showcase = renderStyleShowcasePreview(ctx, 315, 560, style, t);
      if (showcase.handled) return;

      const progress = (t % 4) / 4;
      renderMotionFrame(ctx, 315, 560, {
        scene,
        sceneIndex: 0,
        totalScenes: 3,
        progress,
        globalTime: t,
        style,
        accentColor: style.accentColor,
        brandName: "@galoremotion",
        subtitleStyle: demoSub,
        illustration2dEnabled: true,
        loadedImages,
        photoUrls,
      });
    };

    if (reducedMotion) {
      renderFrame(hasCustomShowcasePreview(style) ? 4.2 : 1.8);
      return;
    }

    const loop = (now: number) => {
      if (isVisible && now - lastDraw >= 32) {
        lastDraw = now;
        const elapsed = Math.max(0, (now - start) / 1000);
        renderFrame(elapsed);
      }
      if (isVisible) {
        raf = requestAnimationFrame(loop);
      }
    };

    let observer: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== "undefined") {
      observer = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          const nextVisible = entry ? entry.isIntersecting : true;
          if (nextVisible && !isVisible) {
            isVisible = true;
            lastDraw = 0;
            raf = requestAnimationFrame(loop);
          } else if (!nextVisible) {
            isVisible = false;
            if (raf) {
              cancelAnimationFrame(raf);
              raf = 0;
            }
          }
        },
        { rootMargin: "120px" }
      );
      observer.observe(canvas);
    }

    renderFrame(0.35);
    raf = requestAnimationFrame(loop);

    return () => {
      if (raf) cancelAnimationFrame(raf);
      observer?.disconnect();
    };
  }, [style, phaseOffset]);

  return (
    <canvas
      ref={canvasRef}
      width={315}
      height={560}
      className="block h-full w-full"
      aria-label={`Demo gaya animasi ${style.name}`}
    />
  );
}

const HOW_IT_WORKS_STEPS = [
  {
    num: "1",
    title: "Tulis topik",
    desc: "Misalnya “disiplin”, “overthinking”, atau produk jualanmu. AI kasih beberapa ide video, kamu tinggal pilih.",
    badgeBg: "#00f0ff",
    tiltClass: "",
  },
  {
    num: "2",
    title: "Dapat naskah",
    desc: "Naskah pendek per scene langsung jadi lewat AI atau tempel hasil chat AI favoritmu. Mau ganti kata? Edit langsung.",
    badgeBg: "#22ff88",
    tiltClass: "sm:rotate-[0.8deg]",
  },
  {
    num: "3",
    title: "Kasih suara",
    desc: "Pakai suara narator AI, unggah rekaman/MP4 sendiri, atau rekam langsung lewat mikrofon. Subtitle otomatis ngikutin.",
    badgeBg: "#ff2e93",
    tiltClass: "sm:-rotate-[0.8deg]",
  },
  {
    num: "4",
    title: "Animasi & export",
    desc: "Animasi tiap scene dibuat otomatis sesuai gaya pilihanmu. Cek di preview, klik Export, dapet video hingga 1080p Full HD.",
    badgeBg: "#facc15",
    tiltClass: "",
  },
];

const AUDIENCES = [
  {
    icon: Target,
    title: "Kreator konten",
    desc: "Akun motivasi, quotes, atau self-improvement yang harus upload tiap hari.",
    cardClass: "border-[#fb7185]/45 bg-gradient-to-br from-[#23111a] to-[#120d17]",
    iconColor: "#fb7185",
  },
  {
    icon: ShoppingBag,
    title: "Pemilik usaha & UMKM",
    desc: "Bikin video promosi produk yang menarik dengan foto asli tanpa sewa editor.",
    cardClass: "border-[#00f0ff]/45 bg-gradient-to-br from-[#0a1d24] to-[#0b111d]",
    iconColor: "#00f0ff",
  },
  {
    icon: GraduationCap,
    title: "Guru, coach, trainer",
    desc: "Ubah materi singkat jadi video pendek yang gampang dicerna audiens.",
    cardClass: "border-[#a78bfa]/45 bg-gradient-to-br from-[#19122b] to-[#0f101f]",
    iconColor: "#a78bfa",
  },
  {
    icon: BookOpen,
    title: "Akun dakwah & renungan",
    desc: "Pesan baik jadi lebih nyampe dengan tipografi hidup dan narasi hangat.",
    cardClass: "border-[#ff2e93]/45 bg-gradient-to-br from-[#240e21] to-[#120d19]",
    iconColor: "#ff2e93",
  },
  {
    icon: Smartphone,
    title: "Admin sosmed & agensi",
    desc: "Pegang banyak akun sekaligus? Produksi konten harian jadi jauh lebih cepat.",
    cardClass: "border-[#facc15]/45 bg-gradient-to-br from-[#211b09] to-[#11131d]",
    iconColor: "#facc15",
  },
  {
    icon: UserCheck,
    title: "Pemula total",
    desc: "Belum pernah edit video sama sekali? Alurnya dipandu langkah demi langkah.",
    cardClass: "border-white/25 bg-gradient-to-br from-[#131a2d] to-[#0b101d]",
    iconColor: "#22ff88",
  },
];

const CAPABILITIES = [
  {
    icon: Sparkles,
    title: "Ide & naskah AI",
    desc: "Gak bakal kehabisan ide lagi.",
  },
  {
    icon: Mic,
    title: "Suara narator fleksibel",
    desc: "Pakai AI atau rekamanmu sendiri.",
  },
  {
    icon: TypeIcon,
    title: "Subtitle bergaya",
    desc: "Kata kunci otomatis tersorot sinkron.",
  },
  {
    icon: Palette,
    title: `${BUILTIN_STYLES.length} gaya animasi`,
    desc: "Dari Claymation 2D, Modern 3D, Pop Art, Neon Line, Wayang, sampai Futuristik.",
  },
  {
    icon: Scissors,
    title: "Gaya desain custom",
    desc: "Racik gaya sendiri dari referensimu.",
  },
  {
    icon: ShoppingBag,
    title: "Foto produk UMKM",
    desc: "Foto produkmu ikut tampil bergerak.",
    highlight: true,
  },
  {
    icon: Layers,
    title: "Watermark & warna brand",
    desc: "Pasang @akunmu dan warna identitas.",
  },
  {
    icon: Volume2,
    title: "Musik latar & audio MP4",
    desc: "Ekstrak suara video atau tambah ambient.",
  },
  {
    icon: Film,
    title: "Export 720p & 1080p",
    desc: "Langsung siap unggah ke TikTok & Reels.",
  },
  {
    icon: Smartphone,
    title: "Jalan di HP & laptop",
    desc: "Proyek tersimpan otomatis di browser.",
  },
  {
    icon: Wand2,
    title: "AI Relay copy-paste",
    desc: "Bisa racik ide lewat agent AI favoritmu.",
  },
  {
    icon: Play,
    title: "Dipandu tiap langkah",
    desc: "Selalu jelas harus lanjut ke mana.",
  },
];

export function LandingPage({
  tier,
  trialExportsUsed,
  onStartTrial,
  onRequestPaidMember,
  onGoConfirmation,
  onSelectDemoStyle,
  onOpenAffiliate,
}: LandingPageProps) {
  const sampleProjects = useMemo(() => createSampleProjects(), []);
  const heroProject = sampleProjects[1];
  const pukisProject = sampleProjects[0];
  const [hoveredDemoId, setHoveredDemoId] = useState<string | null>("futuristik");

  const heroStyle = useMemo(
    () => BUILTIN_STYLES.find((s) => s.id === "futuristik") || BUILTIN_STYLES[0],
    []
  );
  const pukisStyle = useMemo(
    () => BUILTIN_STYLES.find((s) => s.id === "papercut") || BUILTIN_STYLES[1],
    []
  );
  const featuredStyles = useMemo(() => {
    const pool = [...BUILTIN_STYLES];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    return pool.slice(0, 6);
  }, []);

  return (
    <div className="space-y-14 overflow-x-clip pb-10 sm:space-y-16">
      {/* 1. HERO SECTION */}
      <section className="grid items-center gap-8 pt-2 lg:grid-cols-[1.15fr_0.85fr]">
        <div className="min-w-0 space-y-4">
          <p className="text-[11px] font-extrabold tracking-wide text-[#00f0ff] sm:text-xs">
            Tanpa skill edit video · Studio video motion neon · 720p & 1080p
          </p>

          <h1 className="font-[var(--font-display)] text-2xl font-extrabold leading-[1.12] text-[#f1f5f9] sm:text-4xl lg:text-[2.65rem] [text-wrap:balance]">
            Video animasi pendek,{" "}
            <span className="galore-hl mt-1">galoremotion aja</span>
          </h1>

          <p className="max-w-xl text-[13px] leading-relaxed text-[#94a3b8] sm:text-[15px]">
            Tulis satu topik. <strong className="text-[#f1f5f9]">Galore Motion</strong> bantu bikin{" "}
            <strong className="text-[#f1f5f9]">ide</strong>, <strong className="text-[#f1f5f9]">naskah</strong>,{" "}
            <strong className="text-[#f1f5f9]">suara narator</strong>, <strong className="text-[#f1f5f9]">subtitle</strong>, sampai{" "}
            <strong className="text-[#f1f5f9]">animasi Full HD</strong> siap upload ke TikTok, Reels, dan Shorts.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <a
              href="#demo"
              className="galore-btn inline-flex items-center gap-2 rounded-xl border-[#00f0ff]/70 bg-[#00f0ff] px-4 py-2.5 text-xs font-extrabold text-[#060913] shadow-[0_0_20px_rgba(0,240,255,0.4)] sm:px-5 sm:py-3 sm:text-sm whitespace-nowrap shrink-0"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              Lihat Demonya
            </a>

            <button
              type="button"
              onClick={onStartTrial}
              className="galore-btn inline-flex items-center gap-2 rounded-xl border-white/20 bg-[#141c31] px-4 py-2.5 text-xs font-extrabold text-[#f1f5f9] hover:border-[#22ff88] hover:text-[#22ff88] sm:px-5 sm:py-3 sm:text-sm whitespace-nowrap shrink-0"
            >
              Cobain Trial Gratis
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <p className="text-[11px] font-medium text-[#94a3b8] sm:text-xs">
            {tier === "member"
              ? "Akun Paid Member aktif · Akses penuh studio & ekspor 1080p tanpa batas"
              : `Mode Trial tersedia (1 proyek & 1 ekspor gratis · terpakai ${trialExportsUsed}/1)`}
          </p>
        </div>

        {/* Live Interactive Hero Canvas Player */}
        <div className="flex w-full min-w-0 flex-col items-center justify-center">
          <MotionPreviewPlayer project={heroProject} style={heroStyle} compact tilted />
        </div>
      </section>

      {/* 2. NEON MARQUEE STRIP */}
      <div
        aria-hidden="true"
        className="w-full overflow-hidden rounded-2xl border border-[#00f0ff]/35 bg-[#0a0f1e] py-2.5 text-[#00f0ff] shadow-[0_0_22px_rgba(0,240,255,0.1)]"
      >
        <div className="galore-ticker-track items-center gap-6 font-[var(--font-display)] text-sm font-extrabold sm:text-base">
          <span>Ide otomatis</span>
          <span className="text-[#ff2e93]">✦</span>
          <span>Naskah per scene</span>
          <span className="text-[#22ff88]">✦</span>
          <span>Suara narator & rekam sendiri</span>
          <span className="text-[#ff2e93]">✦</span>
          <span>Subtitle bergaya</span>
          <span className="text-[#22ff88]">✦</span>
          <span>Gaya desain custom</span>
          <span className="text-[#ff2e93]">✦</span>
          <span>Export 1080p Full HD</span>
          <span className="text-[#22ff88]">✦</span>
          <span>Ide otomatis</span>
          <span className="text-[#ff2e93]">✦</span>
          <span>Naskah per scene</span>
          <span className="text-[#22ff88]">✦</span>
          <span>Suara narator & rekam sendiri</span>
          <span className="text-[#ff2e93]">✦</span>
          <span>Subtitle bergaya</span>
          <span className="text-[#22ff88]">✦</span>
          <span>Gaya desain custom</span>
          <span className="text-[#ff2e93]">✦</span>
          <span>Export 1080p Full HD</span>
          <span className="text-[#22ff88]">✦</span>
        </div>
      </div>

      {/* 3. INTERACTIVE DEMO SHOWCASE (3-Column Satset-inspired Staggered Grid) */}
      <section id="demo" className="scroll-mt-24 space-y-5 sm:space-y-6">
        <div className="max-w-2xl space-y-1.5">
          <p className="text-[11px] font-extrabold tracking-wide text-[#00f0ff] sm:text-xs">
            Demo langsung mesin animasi
          </p>
          <h2 className="font-[var(--font-display)] text-xl font-extrabold text-[#f1f5f9] sm:text-2xl lg:text-[1.75rem] [text-wrap:balance]">
            Ini hasilnya. Beneran digerakkan oleh Galore Motion.
          </h2>
          <p className="text-xs leading-relaxed text-[#94a3b8] sm:text-sm">
            Semua contoh di bawah diputar langsung oleh kanvas animasi Galore Motion, bukan rekaman video biasa. Pilih
            gaya mana saja untuk langsung mencobanya di studio.
          </p>
        </div>

        <div className="grid grid-cols-3 items-stretch gap-x-2.5 gap-y-5 sm:gap-x-5 sm:gap-y-8 lg:gap-x-6">
          {featuredStyles.map((st, idx) => {
            const isActive = hoveredDemoId === st.id;
            const isEven = idx % 2 === 1;
            return (
              <figure
                key={st.id}
                onMouseEnter={() => setHoveredDemoId(st.id)}
                onFocus={() => setHoveredDemoId(st.id)}
                className="group flex min-w-0 flex-col"
              >
                <button
                  type="button"
                  onClick={() => onSelectDemoStyle(st.id)}
                  aria-label={`Coba gaya ${st.name} di Studio`}
                  className={`relative aspect-[9/16] w-full overflow-hidden rounded-xl border bg-[#04060d] transition duration-200 sm:rounded-2xl ${
                    isEven ? "rotate-[1deg] sm:translate-y-2" : "-rotate-[1deg]"
                  } group-hover:rotate-0 group-hover:translate-y-0 ${
                    isActive
                      ? "border-[#00f0ff] shadow-[0_0_20px_rgba(0,240,255,0.25)]"
                      : "border-white/20 shadow-[0_8px_20px_rgba(0,0,0,0.5)]"
                  }`}
                >
                  <LiveDemoCanvas style={st} phaseOffset={idx * 0.65} />
                </button>

                <figcaption
                  className={`mt-2 flex flex-1 flex-col justify-between gap-1.5 sm:mt-3 sm:flex-row sm:items-end ${
                    isEven ? "sm:pt-1.5" : ""
                  }`}
                >
                  <div className="min-w-0">
                    <h3 className="truncate font-[var(--font-display)] text-xs font-extrabold text-[#f1f5f9] sm:text-base">
                      {st.name}
                    </h3>
                    <p className="line-clamp-1 text-[10px] text-[#94a3b8] sm:line-clamp-2 sm:text-xs">
                      {st.tagline}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectDemoStyle(st.id)}
                    className="w-full rounded-lg border border-[#00f0ff]/45 bg-[#00f0ff]/10 px-2 py-1 text-[11px] font-extrabold text-[#00f0ff] transition hover:bg-[#00f0ff] hover:text-[#060913] sm:w-auto sm:rounded-xl sm:px-3 sm:py-1.5 sm:text-xs whitespace-nowrap shrink-0"
                  >
                    Pakai
                  </button>
                </figcaption>
              </figure>
            );
          })}

          {/* Custom Style Showcase Card */}
          <aside className="galore-card col-span-3 flex min-w-0 flex-col justify-between border-[#ff2e93]/50 bg-gradient-to-br from-[#160e26] to-[#0e1322] p-4 sm:p-6">
            <div className="min-w-0 space-y-2 sm:space-y-3">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-[#ff2e93]/50 bg-[#ff2e93]/15 text-[#ff8ac2] sm:h-10 sm:w-10">
                <Scissors className="h-4 w-4" />
              </span>
              <h3 className="font-[var(--font-display)] text-sm font-extrabold leading-snug text-[#f1f5f9] sm:text-xl">
                Bisa bikin gaya desain sendiri.
              </h3>
              <p className="text-[11px] leading-relaxed text-[#cbd5e1] sm:text-xs">
                Ceritakan referensi gaya yang kamu mau, misalnya “kolase kertas”, “cyberpunk gelap”, atau warna
                brand-mu. Galore Motion meracik jadi gaya animasi baru yang bisa dipakai berulang kali.
              </p>
              <p className="hidden text-[11px] text-[#94a3b8] sm:block">
                <strong className="text-[#f1f5f9]">Paper Cutout</strong> di sebelah awalnya dibuat dari fitur racik
                gaya custom ini, lalu menjadi gaya bawaan studio.
              </p>
            </div>

            <div className="mt-3 border-t border-white/10 pt-3 sm:mt-5">
              <button
                type="button"
                onClick={onStartTrial}
                className="galore-btn inline-flex w-full items-center justify-center gap-2 rounded-xl border-[#ff2e93]/60 bg-[#ff2e93] px-3 py-2 text-xs font-extrabold text-white sm:w-auto sm:px-4"
              >
                <Wand2 className="h-3.5 w-3.5" />
                Coba Racik Gaya
              </button>
            </div>
          </aside>
        </div>
      </section>

      {/* 4. UMKM PROMO CASE STUDY */}
      <section id="promo" className="scroll-mt-24">
        <div className="galore-card grid items-center gap-6 overflow-hidden p-4 sm:gap-8 sm:p-8 lg:grid-cols-[1.15fr_0.85fr]">
          <div className="min-w-0 space-y-3">
            <p className="text-[11px] font-extrabold tracking-wide text-[#22ff88] sm:text-xs">
              Bisa buat promosi jualan UMKM
            </p>
            <h2 className="font-[var(--font-display)] text-xl font-extrabold leading-snug text-[#f1f5f9] sm:text-2xl lg:text-[1.75rem] [text-wrap:balance]">
              Video promo buat usaha, jadi dalam sekali duduk.
            </h2>
            <p className="text-xs leading-relaxed text-[#cbd5e1] sm:text-sm">
              Misalnya jualan <strong className="text-[#f1f5f9]">kue pukis hangat</strong>. Foto produknya sudah siap,
              tinggal dibuat jadi video promosi yang menggugah selera.
            </p>
            <p className="text-xs leading-relaxed text-[#94a3b8] sm:text-sm">
              Masukkan foto produk ke Galore Motion, tulis singkat soal jualannya, lalu sistem menyusun naskah, suara
              narator, animasi, dan subtitle-nya. Foto asli ikut tampil bergerak di dalam video.
            </p>

            <ul className="space-y-2 pt-1 text-xs font-semibold text-[#cbd5e1] sm:text-[13px]">
              <li className="flex items-start gap-2">
                <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#22ff88]" />
                <span>Foto produk asli masuk ke dalam adegan animasi</span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#22ff88]" />
                <span>Ajakan beli dan info kontak di scene penutup</span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#22ff88]" />
                <span>Cocok untuk UMKM, kuliner, toko online, maupun jasa</span>
              </li>
            </ul>
          </div>

          <div className="flex w-full min-w-0 flex-col items-center">
            <MotionPreviewPlayer project={pukisProject} style={pukisStyle} compact />
          </div>
        </div>
      </section>

      {/* 5. HOW IT WORKS (Screenshot 2 Style: Neon-Gold Band + 2x2 Floating-Numbered Cards) */}
      <section
        id="cara"
        className="scroll-mt-24 rounded-3xl border border-[#facc15]/40 bg-gradient-to-br from-[#191507] via-[#121008] to-[#0d111d] p-5 shadow-[0_0_32px_rgba(250,204,21,0.1)] sm:p-8"
      >
        <div className="max-w-2xl space-y-1.5">
          <p className="text-[11px] font-extrabold tracking-wide text-[#facc15] sm:text-xs">Cara kerja</p>
          <h2 className="font-[var(--font-display)] text-xl font-extrabold text-[#f1f5f9] sm:text-2xl lg:text-[1.75rem]">
            4 langkah. Gak perlu buka aplikasi edit.
          </h2>
        </div>

        <ol className="mt-7 grid grid-cols-1 gap-x-4 gap-y-7 sm:grid-cols-2">
          {HOW_IT_WORKS_STEPS.map((item) => (
            <li
              key={item.num}
              className={`relative min-w-0 rounded-2xl border border-white/20 bg-[#0b101e] px-4 pt-6 pb-4 shadow-[4px_4px_0_rgba(0,240,255,0.2)] transition sm:px-5 ${item.tiltClass}`}
            >
              <span
                className="absolute -top-4 left-4 inline-flex h-8 w-8 items-center justify-center rounded-xl border border-[#060913] font-[var(--font-display)] text-sm font-extrabold text-[#060913] shadow-[2px_2px_0_rgba(255,255,255,0.45)] tabular-nums"
                style={{ backgroundColor: item.badgeBg }}
              >
                {item.num}
              </span>
              <h3 className="font-[var(--font-display)] text-base font-extrabold text-[#f1f5f9] sm:text-lg">
                {item.title}
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[#94a3b8] sm:text-[13px]">{item.desc}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* 6. WHO IS IT FOR (Screenshot 2 Style: 3-Column Tinted Neon Cards) */}
      <section className="space-y-5 sm:space-y-6">
        <div className="max-w-2xl space-y-1.5">
          <p className="text-[11px] font-extrabold tracking-wide text-[#ff2e93] sm:text-xs">Buat siapa?</p>
          <h2 className="font-[var(--font-display)] text-xl font-extrabold text-[#f1f5f9] sm:text-2xl lg:text-[1.75rem]">
            Cocok buat kamu yang butuh konten tiap hari.
          </h2>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
          {AUDIENCES.map((aud) => {
            const Icon = aud.icon;
            return (
              <article
                key={aud.title}
                className={`flex min-w-0 flex-col rounded-2xl border p-4 shadow-[0_8px_22px_rgba(0,0,0,0.45)] transition hover:-translate-y-0.5 sm:p-5 ${aud.cardClass}`}
              >
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/20 bg-[#070912]">
                  <Icon className="h-4 w-4" style={{ color: aud.iconColor }} />
                </span>
                <h3 className="mt-3 font-[var(--font-display)] text-sm font-extrabold text-[#f1f5f9] sm:text-base">
                  {aud.title}
                </h3>
                <p className="mt-1 text-[11px] leading-relaxed text-[#cbd5e1] sm:text-xs">{aud.desc}</p>
              </article>
            );
          })}
        </div>
      </section>

      {/* 7. COMPARISON TABLE: CARA LAMA VS GALORE MOTION */}
      <section className="rounded-3xl border border-white/15 bg-[#080c17] p-5 sm:p-8">
        <div className="max-w-2xl space-y-1.5">
          <p className="text-[11px] font-extrabold tracking-wide text-[#00f0ff] sm:text-xs">Bandingin</p>
          <h2 className="font-[var(--font-display)] text-xl font-extrabold text-[#f1f5f9] sm:text-2xl lg:text-[1.75rem]">
            Cara lama vs Galore Motion.
          </h2>
        </div>

        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <div className="min-w-0 rounded-2xl border border-white/15 bg-[#0c111f] p-5">
            <h3 className="font-[var(--font-display)] text-lg font-extrabold text-[#94a3b8]">Cara lama</h3>
            <ul className="mt-3.5 space-y-2 text-xs text-[#94a3b8] sm:text-[13px]">
              <li>· Mikir ide sampai pusing</li>
              <li>· Menulis naskah per detik dari nol</li>
              <li>· Rekam suara ulang berkali-kali di aplikasi terpisah</li>
              <li>· Cari aset gambar, animasi, font, dan musik manual</li>
              <li>· Edit, potong timeline, dan ketik subtitle sendiri</li>
              <li className="pt-1.5 font-extrabold text-[#ff8ac2]">Rata-rata 2–3 jam per video</li>
            </ul>
          </div>

          <div className="min-w-0 rounded-2xl border border-[#00f0ff]/55 bg-[#0c162b] p-5 shadow-[0_0_24px_rgba(0,240,255,0.14)]">
            <h3 className="font-[var(--font-display)] text-lg font-extrabold text-[#00f0ff]">Pakai Galore Motion</h3>
            <ul className="mt-3.5 space-y-2 text-xs font-medium text-[#e2e8f0] sm:text-[13px]">
              <li className="flex items-start gap-2">
                <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#22ff88]" />
                <span>Tulis topik, langsung dapat opsi ide dan hook kuat</span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#22ff88]" />
                <span>Naskah per scene langsung jadi & siap diedit</span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#22ff88]" />
                <span>Suara narator AI atau unggah rekamanmu sendiri</span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#22ff88]" />
                <span>Animasi motion grafis & efek visual otomatis</span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#22ff88]" />
                <span>Subtitle sinkron & ekspor hingga 1080p Full HD</span>
              </li>
              <li className="pt-1.5 font-extrabold text-[#22ff88]">Belasan menit per video</li>
            </ul>
          </div>
        </div>
      </section>

      {/* 8. CAPABILITIES GRID (4-Col Compact Satset-style Cards) */}
      <section className="space-y-5 sm:space-y-6">
        <div className="max-w-2xl space-y-1.5">
          <p className="text-[11px] font-extrabold tracking-wide text-[#22ff88] sm:text-xs">Fitur lengkap</p>
          <h2 className="font-[var(--font-display)] text-xl font-extrabold text-[#f1f5f9] sm:text-2xl lg:text-[1.75rem]">
            Semua yang kamu butuhin ada di satu tempat.
          </h2>
        </div>

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 sm:gap-4">
          {CAPABILITIES.map((cap) => {
            const Icon = cap.icon;
            return (
              <div
                key={cap.title}
                className={`min-w-0 rounded-2xl border p-4 transition ${
                  cap.highlight
                    ? "border-[#22ff88]/55 bg-gradient-to-br from-[#0b231b] to-[#0e1322] shadow-[0_0_20px_rgba(34,255,136,0.14)]"
                    : "galore-card-sm"
                }`}
              >
                <Icon className={`h-4 w-4 ${cap.highlight ? "text-[#22ff88]" : "text-[#00f0ff]"}`} />
                <h3 className="mt-2.5 font-[var(--font-display)] text-sm font-extrabold text-[#f1f5f9]">
                  {cap.title}
                </h3>
                <p className="mt-1 text-[11px] leading-relaxed text-[#94a3b8] sm:text-xs">{cap.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* 9. TRIAL GRATIS & PAID MEMBER SECTION */}
      <section id="paket" className="scroll-mt-24 space-y-5 sm:space-y-6">
        <div className="max-w-2xl space-y-1.5">
          <p className="text-[11px] font-extrabold tracking-wide text-[#00f0ff] sm:text-xs">
            Mulai coba atau gabung member
          </p>
          <h2 className="font-[var(--font-display)] text-xl font-extrabold text-[#f1f5f9] sm:text-2xl lg:text-[1.75rem]">
            Cobain dulu gratis, atau langsung pakai akses Paid Member.
          </h2>
          <p className="text-xs leading-relaxed text-[#94a3b8] sm:text-sm">
            Rasakan langsung alur pembuatan video dari topik sampai render video siap unggah.
          </p>
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          {/* Trial Card */}
          <div className="galore-card flex min-w-0 flex-col justify-between p-5 sm:p-6">
            <div>
              <p className="text-[11px] font-extrabold tracking-wide text-[#22ff88] sm:text-xs">
                Trial Gratis · 3 Hari
              </p>
              <h3 className="mt-1 font-[var(--font-display)] text-xl font-extrabold text-[#f1f5f9] sm:text-2xl">
                Gratis Coba Studio
              </h3>
              <p className="mt-1.5 text-xs text-[#94a3b8] sm:text-[13px]">
                Untuk mencoba alur lengkap Galore Motion sebelum berlangganan.
              </p>

              <ul className="mt-4 space-y-2.5 border-t border-white/10 pt-4 text-xs text-[#cbd5e1] sm:text-[13px]">
                <li className="flex items-start gap-2">
                  <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#22ff88]" />
                  <span>Akses studio 4 langkah lengkap (ide, naskah, suara, animasi)</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#22ff88]" />
                  <span>Semua {BUILTIN_STYLES.length} gaya animasi bawaan</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#22ff88]" />
                  <span>Maksimal 1 proyek dan 1 kali ekspor video (720p HD)</span>
                </li>
              </ul>
            </div>

            <button
              type="button"
              onClick={onStartTrial}
              className="galore-btn mt-6 flex w-full items-center justify-center gap-2 rounded-xl border-white/25 bg-[#141c31] px-4 py-3 text-xs font-extrabold text-[#f1f5f9] hover:border-[#22ff88] hover:text-[#22ff88] sm:text-sm"
            >
              Cobain Trial Gratis
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          {/* Paid Member Card */}
          <div className="galore-card flex min-w-0 flex-col justify-between border-[#00f0ff]/65 bg-gradient-to-br from-[#0e1930] to-[#131129] p-5 shadow-[0_0_28px_rgba(0,240,255,0.18)] sm:p-6">
            <div>
              <p className="text-[11px] font-extrabold tracking-wide text-[#00f0ff] sm:text-xs">
                Paid Member · Studio Penuh
              </p>
              <h3 className="mt-1 font-[var(--font-display)] text-xl font-extrabold text-[#f1f5f9] sm:text-2xl">
                Akses Penuh Member
              </h3>
              <p className="mt-1.5 text-xs text-[#cbd5e1] sm:text-[13px]">
                Khusus member berbayar untuk produksi konten harian tanpa batasan proyek dan ekspor.
              </p>

              <ul className="mt-4 space-y-2.5 border-t border-white/15 pt-4 text-xs font-medium text-[#f1f5f9] sm:text-[13px]">
                <li className="flex items-start gap-2">
                  <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#00f0ff]" />
                  <span>Proyek video tanpa batas tersimpan rapi</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#00f0ff]" />
                  <span>
                    Render & ekspor video hingga <strong>1080p Full HD</strong> tanpa batas
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#00f0ff]" />
                  <span>Racik gaya desain custom AI & pakai suara rekaman sendiri</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#00f0ff]" />
                  <span>Foto produk UMKM, watermark brand, dan audio MP4 extractor</span>
                </li>
              </ul>
            </div>

            <div className="mt-6 space-y-2.5">
              <button
                type="button"
                onClick={() => onRequestPaidMember()}
                className="galore-btn flex w-full items-center justify-center gap-2 rounded-xl border-[#00f0ff]/75 bg-[#00f0ff] px-4 py-3 text-xs font-extrabold text-[#060913] shadow-[0_0_20px_rgba(0,240,255,0.4)] sm:text-sm"
              >
                {tier === "member" ? "Buka Studio Member" : "Daftar Member"}
                <ArrowRight className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={() => onGoConfirmation()}
                className="block w-full text-center text-xs font-bold text-[#94a3b8] transition hover:text-[#22ff88]"
              >
                Sudah bayar? Konfirmasi & aktivasi di <span className="underline">/konfirmasi</span>
              </button>
            </div>
          </div>
        </div>

        {/* Affiliate Program Callout Banner */}
        {onOpenAffiliate && (
          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-emerald-500/35 bg-gradient-to-r from-emerald-950/40 via-[#071913] to-[#0a1220] p-4 sm:p-5 shadow-[0_0_24px_rgba(16,185,129,0.12)]">
            <div className="flex items-center gap-3.5 min-w-0">
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-500/40 bg-emerald-500/15 text-emerald-400">
                <Handshake className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-[var(--font-display)] text-sm font-extrabold text-[#f1f5f9] sm:text-base">
                    Program Afiliasi Galore Motion
                  </h3>
                  <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-extrabold text-emerald-300">
                    Komisi s.d 40%
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-[#cbd5e1]">
                  Ajak teman & kreator lain pakai Galore Motion. Dapatkan <strong className="text-emerald-400">Rp29.700</strong> (Lifetime 30%) atau <strong className="text-emerald-400">Rp15.600</strong> (Bulanan 40% tiap bayar & perpanjang).
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onOpenAffiliate}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-emerald-500/60 bg-emerald-500 px-4 py-2 text-xs font-extrabold text-[#060913] shadow-[0_0_16px_rgba(16,185,129,0.35)] transition hover:brightness-110"
            >
              <span>Gabung Affiliate</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </section>

      {/* SEO FAQ Section (matches Schema.org FAQPage JSON-LD in index.html) */}
      <section id="faq" aria-labelledby="faq-heading" className="space-y-4">
        <div className="max-w-[680px] space-y-1.5">
          <p className="text-[11px] font-extrabold tracking-wide text-[#00f0ff] sm:text-xs">
            Pertanyaan Umum
          </p>
          <h2
            id="faq-heading"
            className="font-[var(--font-display)] text-xl font-extrabold text-[#f1f5f9] sm:text-2xl"
          >
            Hal yang sering ditanyakan soal Galore Motion
          </h2>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          {[
            {
              q: "Apa itu Galore Motion?",
              a: "Galore Motion adalah studio video animasi dan motion graphics berbasis AI yang membantu kreator, marketer, pendidik, dan UMKM membuat video siap unggah dalam 4 langkah cepat langsung dari browser.",
            },
            {
              q: "Apakah perlu skill edit video untuk memakai Galore Motion?",
              a: "Tidak perlu. Semua animasi, transisi scene, hingga subtitle sinkron otomatis dibuatkan sesuai topik, naskah, dan gaya visual pilihanmu.",
            },
            {
              q: "Ada berapa gaya animasi yang tersedia?",
              a: `Tersedia ${BUILTIN_STYLES.length} gaya animasi bawaan termasuk motion neon, paper cutout, whiteboard, terminal CRT, red string, chat POV, risograph, arsip rahasia, lowpoly origami, serta fitur racik gaya desain custom AI.`,
            },
            {
              q: "Apakah Galore Motion bisa dicoba gratis?",
              a: "Bisa. Tersedia Trial Gratis 3 hari untuk mencoba alur studio 4 langkah lengkap, semua gaya animasi bawaan, 1 proyek, dan 1 kali ekspor video 720p HD.",
            },
            {
              q: "Berapa harga akses Paid Member Galore Motion?",
              a: "Paket Bulanan seharga Rp39.000 per 30 hari dan paket Lifetime Rp99.000 sekali bayar untuk akses selamanya. Keduanya mencakup proyek tanpa batas, ekspor 1080p Full HD unlimited, gaya custom AI, foto produk UMKM, dan watermark brand.",
            },
          ].map((item) => (
            <details
              key={item.q}
              className="galore-card group px-4 py-3.5 text-left transition open:border-[#00f0ff]/45"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-xs font-extrabold text-[#f1f5f9] sm:text-[13px]">
                <span>{item.q}</span>
                <ChevronDown className="h-4 w-4 shrink-0 text-[#00f0ff] transition group-open:rotate-180" />
              </summary>
              <p className="mt-2.5 border-t border-white/10 pt-2.5 text-xs leading-relaxed text-[#94a3b8]">
                {item.a}
              </p>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}

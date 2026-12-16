export type PromoVisualThemeId =
  | "cyber_cyan"
  | "sobekan_warm"
  | "emerald_growth"
  | "sunset_viral"
  | "blueprint_pro";

export type PromoTextStyleId =
  | "jakarta_bold"
  | "baloo_pop"
  | "mono_tech"
  | "hand_craft"
  | "brutal_caps";

export interface PromoVisualTheme {
  id: PromoVisualThemeId;
  name: string;
  tagline: string;
  isLight: boolean;
  bgTop: string;
  bgMid: string;
  bgBot: string;
  gridColor: string;
  glowA: string;
  glowB: string;
  primary: string;
  secondary: string;
  textMain: string;
  textMuted: string;
  cardBg: string;
  cardStroke: string;
  ctaText: string;
  defaultPreviewStyleId: string;
}

export interface PromoTextStyle {
  id: PromoTextStyleId;
  name: string;
  tagline: string;
  displayFont: string;
  bodyFont: string;
  monoFont: string;
  displayWeight: number;
  uppercaseHook: boolean;
  hardShadow: boolean;
}

export interface PromoBeatTemplate {
  id: string;
  startSec: number;
  endSec: number;
  label: string;
  text: string;
}

export interface PromoScriptPreset {
  id: string;
  name: string;
  badge: string;
  description: string;
  hookTitle: string;
  hookSubtitle: string;
  typedTopic: string;
  ctaBadge: string;
  closingSub: string;
  suggestedThemeId: PromoVisualThemeId;
  suggestedTextStyleId: PromoTextStyleId;
  beats: PromoBeatTemplate[];
}

export const PROMO_VISUAL_THEMES: PromoVisualTheme[] = [
  {
    id: "cyber_cyan",
    name: "Cyber Neon Studio",
    tagline: "Gelap futuristik + sorot cyan & pink",
    isLight: false,
    bgTop: "#05070e",
    bgMid: "#090f20",
    bgBot: "#05070e",
    gridColor: "rgba(0, 240, 255, 0.05)",
    glowA: "rgba(0, 240, 255, 0.18)",
    glowB: "rgba(255, 46, 147, 0.14)",
    primary: "#00f0ff",
    secondary: "#22ff88",
    textMain: "#f1f5f9",
    textMuted: "#cbd5e1",
    cardBg: "#0f172a",
    cardStroke: "#00f0ff",
    ctaText: "#060913",
    defaultPreviewStyleId: "futuristik",
  },
  {
    id: "sobekan_warm",
    name: "Sobekan Kertas Hangat",
    tagline: "Kertas krem estetik ala kreator edukasi",
    isLight: true,
    bgTop: "#F3EBD8",
    bgMid: "#EDE1C8",
    bgBot: "#E5D5B5",
    gridColor: "rgba(115, 90, 52, 0.08)",
    glowA: "rgba(224, 122, 63, 0.18)",
    glowB: "rgba(45, 68, 104, 0.12)",
    primary: "#E07A3F",
    secondary: "#2D4468",
    textMain: "#2B2A2E",
    textMuted: "#5E5649",
    cardBg: "#FBF6E9",
    cardStroke: "#E07A3F",
    ctaText: "#FFFFFF",
    defaultPreviewStyleId: "sobekan",
  },
  {
    id: "emerald_growth",
    name: "Emerald Kreator Cuan",
    tagline: "Hijau neon + emas untuk angle jualan & ROI",
    isLight: false,
    bgTop: "#04120e",
    bgMid: "#071f17",
    bgBot: "#04120e",
    gridColor: "rgba(34, 255, 136, 0.05)",
    glowA: "rgba(34, 255, 136, 0.18)",
    glowB: "rgba(250, 204, 21, 0.14)",
    primary: "#22ff88",
    secondary: "#facc15",
    textMain: "#f8fafc",
    textMuted: "#cbd5e1",
    cardBg: "#0b241b",
    cardStroke: "#22ff88",
    ctaText: "#05140d",
    defaultPreviewStyleId: "sobekan",
  },
  {
    id: "sunset_viral",
    name: "Sunset Pop FYP",
    tagline: "Ungu senja + oranye terang yang eye-catching",
    isLight: false,
    bgTop: "#140b24",
    bgMid: "#24113b",
    bgBot: "#12091f",
    gridColor: "rgba(255, 122, 47, 0.06)",
    glowA: "rgba(255, 106, 19, 0.22)",
    glowB: "rgba(244, 63, 94, 0.18)",
    primary: "#FF7A2F",
    secondary: "#FFD166",
    textMain: "#FFF7ED",
    textMuted: "#E2D4F0",
    cardBg: "#221238",
    cardStroke: "#FF7A2F",
    ctaText: "#16091F",
    defaultPreviewStyleId: "retro",
  },
  {
    id: "blueprint_pro",
    name: "Blueprint Teknik",
    tagline: "Cetak biru arsitektur rapi & berwibawa",
    isLight: false,
    bgTop: "#0B1F3A",
    bgMid: "#0F2A4D",
    bgBot: "#091A31",
    gridColor: "rgba(158, 194, 234, 0.11)",
    glowA: "rgba(56, 189, 248, 0.18)",
    glowB: "rgba(251, 191, 36, 0.12)",
    primary: "#38BDF8",
    secondary: "#FBBF24",
    textMain: "#F0F7FF",
    textMuted: "#BFDBFE",
    cardBg: "#143560",
    cardStroke: "#38BDF8",
    ctaText: "#07172C",
    defaultPreviewStyleId: "blueprint",
  },
];

export const PROMO_TEXT_STYLES: PromoTextStyle[] = [
  {
    id: "jakarta_bold",
    name: "Modern Studio Tegas",
    tagline: "Plus Jakarta Sans · Bersih, rapi, ala SaaS modern",
    displayFont: "'Plus Jakarta Sans', system-ui, sans-serif",
    bodyFont: "'Plus Jakarta Sans', system-ui, sans-serif",
    monoFont: "'JetBrains Mono', ui-monospace, monospace",
    displayWeight: 900,
    uppercaseHook: false,
    hardShadow: false,
  },
  {
    id: "baloo_pop",
    name: "Pop Bulat Ramah (FYP)",
    tagline: "Baloo 2 · Tebal membulat, santai & cocok buat TikTok",
    displayFont: "'Baloo 2', 'Plus Jakarta Sans', system-ui, sans-serif",
    bodyFont: "'Plus Jakarta Sans', system-ui, sans-serif",
    monoFont: "'JetBrains Mono', ui-monospace, monospace",
    displayWeight: 800,
    uppercaseHook: false,
    hardShadow: false,
  },
  {
    id: "mono_tech",
    name: "Editorial Tech Mono",
    tagline: "Space Mono · Tegas bergaya dokumen teknis & AI tool",
    displayFont: "'Space Mono', ui-monospace, monospace",
    bodyFont: "'Plus Jakarta Sans', system-ui, sans-serif",
    monoFont: "'Space Mono', ui-monospace, monospace",
    displayWeight: 700,
    uppercaseHook: true,
    hardShadow: false,
  },
  {
    id: "hand_craft",
    name: "Tulisan Tangan Kreatif",
    tagline: "Patrick Hand · Hangat, personal & terasa handmade",
    displayFont: "'Patrick Hand', 'Plus Jakarta Sans', cursive",
    bodyFont: "'Plus Jakarta Sans', system-ui, sans-serif",
    monoFont: "'JetBrains Mono', ui-monospace, monospace",
    displayWeight: 700,
    uppercaseHook: false,
    hardShadow: false,
  },
  {
    id: "brutal_caps",
    name: "Kapital Punchy + Shadow",
    tagline: "All-Caps · Bayangan keras super kontras untuk hook keras",
    displayFont: "'Plus Jakarta Sans', system-ui, sans-serif",
    bodyFont: "'Plus Jakarta Sans', system-ui, sans-serif",
    monoFont: "'JetBrains Mono', ui-monospace, monospace",
    displayWeight: 900,
    uppercaseHook: true,
    hardShadow: true,
  },
];

export const PROMO_SCRIPT_PRESETS: PromoScriptPreset[] = [
  {
    id: "tutorial_semua_fitur",
    name: "Tutorial Lengkap Semua Fitur GaloreMotion (30 Detik)",
    badge: "Official Promo · 30 Detik",
    description: "Panduan pemakaian lengkap Step 1-4: Racik Topik AI, Karakter Faceless, Suara Indonesia & SFX, 25+ Gaya 2D, dan Export 1080p.",
    hookTitle: "Bikin video animasi modal 1 kalimat?",
    hookSubtitle: "Semua fitur GaloreMotion.xyz siap pakai dalam 30 detik!",
    typedTopic: "Cara bikin konten animasi harian tanpa syuting",
    ctaBadge: "Coba Gratis di galoremotion.xyz",
    closingSub: "Langsung di browser HP & Laptop · Tanpa install software berat.",
    suggestedThemeId: "cyber_cyan",
    suggestedTextStyleId: "jakarta_bold",
    beats: [
      {
        id: "beat-1",
        startSec: 0.2,
        endSec: 4.2,
        label: "Hook & Masalah (0–4 dtk)",
        text: "Masih pusing bikin video animasi berjam-jam? Sekarang di GaloreMotion.xyz, modal satu kalimat langsung jadi!",
      },
      {
        id: "beat-2",
        startSec: 4.5,
        endSec: 9.8,
        label: "Step 1 · Ide & Karakter Faceless (4–10 dtk)",
        text: "Langkah satu: Tulis topik apa saja, pilih karakter faceless, AI langsung racik konsep viral otomatis.",
      },
      {
        id: "beat-3",
        startSec: 10.1,
        endSec: 15.2,
        label: "Step 2 · Naskah Storyboard (10–15 dtk)",
        text: "Langkah dua: Naskah per scene langsung terpecah rapi lengkap dengan narasi dan arahan visual animasi.",
      },
      {
        id: "beat-4",
        startSec: 15.5,
        endSec: 20.8,
        label: "Step 3 · Suara AI & SFX (15–21 dtk)",
        text: "Langkah tiga: Sekali klik, suara narator Bahasa Indonesia dan sound effect swoosh klik terpasang otomatis.",
      },
      {
        id: "beat-5",
        startSec: 21.1,
        endSec: 29.5,
        label: "Step 4 · Gaya 2D & Export 1080p (21–30 dtk)",
        text: "Pilih dari 25 lebih gaya visual estetik, lalu export Full HD 1080p tanpa watermark! Coba gratis di galoremotion.xyz.",
      },
    ],
  },
  {
    id: "demo_studio",
    name: "Demo Studio 4 Langkah",
    badge: "Default · Paling Jelas",
    description: "Pamer alur Step 1 sampai Step 4 dari satu kalimat hingga file 1080p.",
    hookTitle: "Edit animasi masih berjam-jam?",
    hookSubtitle: "Di Galore Motion, 1 kalimat jadi video 1080p.",
    typedTopic: "3 kesalahan konten sepi penonton",
    ctaBadge: "Coba Gratis · Langsung di Browser",
    closingSub: "Bikin konten animasi harian tanpa ribet edit.",
    suggestedThemeId: "cyber_cyan",
    suggestedTextStyleId: "jakarta_bold",
    beats: [
      {
        id: "beat-1",
        startSec: 0.2,
        endSec: 4.0,
        label: "Hook (0–4 dtk)",
        text: "Masih ngedit video animasi berjam-jam? Di Galore Motion, modal satu kalimat langsung jadi.",
      },
      {
        id: "beat-2",
        startSec: 4.3,
        endSec: 10.0,
        label: "Step 1 · Topik & Ide (4–10 dtk)",
        text: "Cukup tulis topikmu di sini, lalu klik Racik Ide. AI langsung siapkan konsepnya.",
      },
      {
        id: "beat-3",
        startSec: 10.3,
        endSec: 16.0,
        label: "Step 2 · Naskah & Suara (10–16 dtk)",
        text: "Naskah tiap scene tersusun rapi, tinggal klik untuk isi suara narator Indonesia otomatis.",
      },
      {
        id: "beat-4",
        startSec: 16.3,
        endSec: 22.0,
        label: "Step 3 · Gaya Visual (16–22 dtk)",
        text: "Pilih gaya Sobekan Kertas, Blueprint, atau Futuristik. Ilustrasi dan efek suara langsung nempel.",
      },
      {
        id: "beat-5",
        startSec: 22.3,
        endSec: 29.5,
        label: "Step 4 · Export 1080p & CTA (22–30 dtk)",
        text: "Hasilnya jernih Full HD 1080p siap upload ke TikTok dan Reels. Coba gratis sekarang di galoremotion.xyz.",
      },
    ],
  },
  {
    id: "faceless_fyp",
    name: "Konten Faceless Tanpa Tampil Wajah",
    badge: "Kreator TikTok & Reels",
    description: "Cocok buat target kreator pemula yang ingin upload harian tanpa syuting.",
    hookTitle: "Pengen ngonten tapi mager rekam kamera?",
    hookSubtitle: "Tulis ide singkat, AI bikinkan animasi + suara!",
    typedTopic: "5 fakta unik yang jarang orang tahu",
    ctaBadge: "Bikin Konten Faceless Sekali Klik",
    closingSub: "Upload rutin tiap hari tanpa perlu tampil wajah.",
    suggestedThemeId: "sobekan_warm",
    suggestedTextStyleId: "baloo_pop",
    beats: [
      {
        id: "beat-1",
        startSec: 0.2,
        endSec: 4.0,
        label: "Hook (0–4 dtk)",
        text: "Pengen punya akun FYP ratusan ribu views tanpa tampil di depan kamera? Pakai cara ini.",
      },
      {
        id: "beat-2",
        startSec: 4.3,
        endSec: 10.0,
        label: "Step 1 · Topik & Ide (4–10 dtk)",
        text: "Buka Galore Motion, tulis satu ide topik, AI langsung pecah jadi beberapa sudut konten menarik.",
      },
      {
        id: "beat-3",
        startSec: 10.3,
        endSec: 16.0,
        label: "Step 2 · Naskah & Suara (10–16 dtk)",
        text: "Nggak usah rekam mic ribet, klik generate supaya suara narator Bahasa Indonesia langsung terisi.",
      },
      {
        id: "beat-4",
        startSec: 16.3,
        endSec: 22.0,
        label: "Step 3 · Gaya Visual (16–22 dtk)",
        text: "Tinggal ganti gaya visual favorit biar setiap scene punya animasi 2D dan subtitle yang nempel.",
      },
      {
        id: "beat-5",
        startSec: 22.3,
        endSec: 29.5,
        label: "Step 4 · Export 1080p & CTA (22–30 dtk)",
        text: "Tinggal export 1080p dan langsung upload ke TikTok atau Shorts. Cek link di bio sekarang!",
      },
    ],
  },
  {
    id: "cuan_afiliasi",
    name: "Promosi Jualan & Affiliate UMKM",
    badge: "Seller & Affiliator",
    description: "Angle jualan produk, edukasi pembeli, dan naikin konversi keranjang kuning.",
    hookTitle: "Video jualan sepi cuma slide foto doang?",
    hookSubtitle: "Ubah jadi animasi gerak + voiceover profesional!",
    typedTopic: "3 alasan skincare ini cepat laku keras",
    ctaBadge: "Tingkatkan Konversi Video Produk",
    closingSub: "Produksi puluhan video promosi produk lebih cepat.",
    suggestedThemeId: "emerald_growth",
    suggestedTextStyleId: "brutal_caps",
    beats: [
      {
        id: "beat-1",
        startSec: 0.2,
        endSec: 4.0,
        label: "Hook (0–4 dtk)",
        text: "Video promosi produk kamu sepi penonton gara-gara cuma slide foto biasa? Coba ubah pakai animasi ini.",
      },
      {
        id: "beat-2",
        startSec: 4.3,
        endSec: 10.0,
        label: "Step 1 · Topik & Ide (4–10 dtk)",
        text: "Masukkan keunggulan produkmu, lalu biarkan AI bikin hook 3 detik yang bikin orang berhenti scroll.",
      },
      {
        id: "beat-3",
        startSec: 10.3,
        endSec: 16.0,
        label: "Step 2 · Naskah & Suara (10–16 dtk)",
        text: "Naskah jualan yang persuasif langsung terisi suara narator tegas dan jelas.",
      },
      {
        id: "beat-4",
        startSec: 16.3,
        endSec: 22.0,
        label: "Step 3 · Gaya Visual (16–22 dtk)",
        text: "Pilih tampilan kertas estetik atau futuristik biar video produkmu kelihatan dibuat tim agensi.",
      },
      {
        id: "beat-5",
        startSec: 22.3,
        endSec: 29.5,
        label: "Step 4 · Export 1080p & CTA (22–30 dtk)",
        text: "Export Full HD bebas watermark dan langsung posting! Mulai sekarang di galoremotion.xyz.",
      },
    ],
  },
  {
    id: "hemat_jasa",
    name: "Hemat Biaya Editor Video",
    badge: "Angle Hemat & ROI",
    description: "Membandingkan biaya sewa editor per video dengan bikin sendiri di Galore Motion.",
    hookTitle: "Bayar jasa animasi ratusan ribu per video?",
    hookSubtitle: "Sekarang bikin sendiri sepuasnya cuma hitungan menit!",
    typedTopic: "Cara bikin video edukasi tanpa After Effects",
    ctaBadge: "Hemat Jutaan Rupiah Biaya Produksi",
    closingSub: "Tidak perlu laptop mahal atau install software berat.",
    suggestedThemeId: "blueprint_pro",
    suggestedTextStyleId: "mono_tech",
    beats: [
      {
        id: "beat-1",
        startSec: 0.2,
        endSec: 4.0,
        label: "Hook (0–4 dtk)",
        text: "Masih keluar ratusan ribu per video buat sewa editor animasi? Sekarang semua bisa kamu bikin sendiri.",
      },
      {
        id: "beat-2",
        startSec: 4.3,
        endSec: 10.0,
        label: "Step 1 · Topik & Ide (4–10 dtk)",
        text: "Cukup buka Galore Motion di browser, ketik topik video, dan pilih konsep dari AI.",
      },
      {
        id: "beat-3",
        startSec: 10.3,
        endSec: 16.0,
        label: "Step 2 · Naskah & Suara (10–16 dtk)",
        text: "Naskah per scene dan voiceover Indonesia langsung tersinkron otomatis tanpa edit manual.",
      },
      {
        id: "beat-4",
        startSec: 16.3,
        endSec: 22.0,
        label: "Step 3 · Gaya Visual (16–22 dtk)",
        text: "Ganti template desain, grafik, dan sound effect semudah klik satu tombol.",
      },
      {
        id: "beat-5",
        startSec: 22.3,
        endSec: 29.5,
        label: "Step 4 · Export 1080p & CTA (22–30 dtk)",
        text: "Export video 1080p siap tayang kapan saja. Langsung daftar lewat link di bio atau galoremotion.xyz.",
      },
    ],
  },
  {
    id: "promo_diskon",
    name: "Hard Selling Akses Member Lynk.id",
    badge: "Closing & Penawaran",
    description: "Fokus mendorong klik ke link bio / Lynk.id buat ambil akses Full Studio 1080p.",
    hookTitle: "Bikin motion graphics gak pakai ribet!",
    hookSubtitle: "Akses Member 1080p Tanpa Watermark siap pakai.",
    typedTopic: "Rahasia video pendek ditonton sampai habis",
    ctaBadge: "Akses Penuh · Daftar Sekarang",
    closingSub: "Ambil akses Studio Penuh 1080p langsung aktif otomatis.",
    suggestedThemeId: "sunset_viral",
    suggestedTextStyleId: "hand_craft",
    beats: [
      {
        id: "beat-1",
        startSec: 0.2,
        endSec: 4.0,
        label: "Hook (0–4 dtk)",
        text: "Mau bikin video animasi sekeren ini dalam hitungan menit tanpa skill desain sama sekali?",
      },
      {
        id: "beat-2",
        startSec: 4.3,
        endSec: 10.0,
        label: "Step 1 · Topik & Ide (4–10 dtk)",
        text: "Cukup ketik topikmu di Galore Motion, AI langsung bantu susun ide paling berpotensi viral.",
      },
      {
        id: "beat-3",
        startSec: 10.3,
        endSec: 16.0,
        label: "Step 2 · Naskah & Suara (10–16 dtk)",
        text: "Suara narator Bahasa Indonesia, musik latar, dan efek suara klik langsung dirangkai otomatis.",
      },
      {
        id: "beat-4",
        startSec: 16.3,
        endSec: 22.0,
        label: "Step 3 · Gaya Visual (16–22 dtk)",
        text: "Tersedia puluhan gaya visual siap pakai yang bikin kontenmu langsung beda dari kompetitor.",
      },
      {
        id: "beat-5",
        startSec: 22.3,
        endSec: 29.5,
        label: "Step 4 · Export 1080p & CTA (22–30 dtk)",
        text: "Ambil akses penuh 1080p tanpa watermark sekarang juga! Klik link Lynk.id di bio sebelum promo berakhir.",
      },
    ],
  },
];

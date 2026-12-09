import {
  AspectRatio,
  ChatterboxPresetId,
  ExportResolution,
  MotionProject,
  MusicMood,
  VisualStyle,
  VoiceName,
} from "../types/motion";

export const BUILTIN_STYLES: VisualStyle[] = [
  {
    id: "sobekan",
    name: "Sobekan Kertas",
    tagline: "Kolase kertas washi sobek, lipatan & ilustrasi 2D",
    bgColor: "#F3EBD8",
    surfaceColor: "#FBF6E9",
    inkColor: "#2B2A2E",
    mutedColor: "#5E5649",
    accentColor: "#E07A3F",
    secondaryColor: "#2D4468",
    pattern: "washi_sobekan",
    strokeStyle: "ripped_paper",
    isDark: false,
    bgSpec: {
      paper: { top: "#F3EBD8", bottom: "#EBE0C8" },
      dusk: { top: "#F1DFC4", bottom: "#E8CBA6" },
      night: { top: "#26365A", bottom: "#1A2640" },
    },
  },
  {
    id: "scribble3d",
    name: "Scribble 3D",
    tagline: "Kertas krem, coretan tangan & objek 3D",
    bgColor: "#F6F1E7",
    surfaceColor: "#FFFFFF",
    inkColor: "#1F1A17",
    mutedColor: "#6B6057",
    accentColor: "#FF6A13",
    secondaryColor: "#2563EB",
    pattern: "paper_grain",
    strokeStyle: "hand_drawn",
    isDark: false,
  },
  {
    id: "papercut",
    name: "Paper Cutout",
    tagline: "Kolase kertas gunting & bayangan lembut",
    bgColor: "#FFF5EB",
    surfaceColor: "#FFFFFF",
    inkColor: "#231B16",
    mutedColor: "#75655A",
    accentColor: "#E85D2A",
    secondaryColor: "#0F9D8A",
    pattern: "paper_grain",
    strokeStyle: "cutout_shadow",
    isDark: false,
  },
  {
    id: "blueprint",
    name: "Blueprint",
    tagline: "Gambar teknik cetak biru presisi",
    bgColor: "#0F2A4D",
    surfaceColor: "#163A68",
    inkColor: "#F0F7FF",
    mutedColor: "#9EC2EA",
    accentColor: "#38BDF8",
    secondaryColor: "#FBBF24",
    pattern: "blueprint_grid",
    strokeStyle: "technical_line",
    isDark: true,
  },
  {
    id: "uiweb",
    name: "UI Website",
    tagline: "Tampilan kartu antarmuka aplikasi modern",
    bgColor: "#F4F6FA",
    surfaceColor: "#FFFFFF",
    inkColor: "#0F172A",
    mutedColor: "#64748B",
    accentColor: "#FF6A13",
    secondaryColor: "#0EA5E9",
    pattern: "dot_grid",
    strokeStyle: "ui_card",
    isDark: false,
  },
  {
    id: "futuristik",
    name: "Futuristik",
    tagline: "Neon gelap dengan garis cahaya HUD",
    bgColor: "#090D16",
    surfaceColor: "#111827",
    inkColor: "#F8FAFC",
    mutedColor: "#94A3B8",
    accentColor: "#22D3EE",
    secondaryColor: "#FF6A13",
    pattern: "hud_scan",
    strokeStyle: "neon_glow",
    isDark: true,
  },
  {
    id: "retro",
    name: "Retro 80-an",
    tagline: "Grid senja hangat & nostalgia analog",
    bgColor: "#1F122B",
    surfaceColor: "#2E1A42",
    inkColor: "#FFF3E2",
    mutedColor: "#D6B7E8",
    accentColor: "#FF7A2F",
    secondaryColor: "#F43F5E",
    pattern: "retro_horizon",
    strokeStyle: "neon_glow",
    isDark: true,
  },
  {
    id: "oneline",
    name: "Garis Satu",
    tagline: "Ilustrasi minimalis satu garis kontinu",
    bgColor: "#FAF8F4",
    surfaceColor: "#FFFFFF",
    inkColor: "#1C1917",
    mutedColor: "#78716C",
    accentColor: "#D97706",
    secondaryColor: "#57534E",
    pattern: "clean_minimal",
    strokeStyle: "continuous_line",
    isDark: false,
  },
  {
    id: "neobrutal",
    name: "Neo Brutal",
    tagline: "Poster grafis tegas & bayangan solid",
    bgColor: "#FFFDF5",
    surfaceColor: "#FFFFFF",
    inkColor: "#111111",
    mutedColor: "#52525B",
    accentColor: "#FF3B30",
    secondaryColor: "#FACC15",
    pattern: "brutalist_grid",
    strokeStyle: "brutalist_hard",
    isDark: false,
  },
  {
    id: "glassdark",
    name: "Glass Aurora",
    tagline: "Kartu kaca buram & pendar aurora modern",
    bgColor: "#090B16",
    surfaceColor: "#141B30",
    inkColor: "#F8FAFC",
    mutedColor: "#94A3B8",
    accentColor: "#8B5CF6",
    secondaryColor: "#06B6D4",
    pattern: "glass_aurora",
    strokeStyle: "glass_frost",
    isDark: true,
  },
  {
    id: "chalkboard",
    name: "Papan Tulis",
    tagline: "Gaya kapur kelas di papan hijau hangat",
    bgColor: "#163026",
    surfaceColor: "#1E3F32",
    inkColor: "#F6F5EC",
    mutedColor: "#B7CFC2",
    accentColor: "#FDE047",
    secondaryColor: "#FCA5A5",
    pattern: "chalkboard_dust",
    strokeStyle: "chalk_sketch",
    isDark: true,
  },
  {
    id: "mangapop",
    name: "Komik Pop",
    tagline: "Titik halftone komik & bingkai aksi",
    bgColor: "#FEF08A",
    surfaceColor: "#FFFFFF",
    inkColor: "#18181B",
    mutedColor: "#52525B",
    accentColor: "#EC4899",
    secondaryColor: "#2563EB",
    pattern: "comic_halftone",
    strokeStyle: "brutalist_hard",
    isDark: false,
  },
  {
    id: "editorial",
    name: "Koran Editorial",
    tagline: "Nuansa majalah cetak klasik & rapi",
    bgColor: "#F4EFE6",
    surfaceColor: "#FCF9F2",
    inkColor: "#1C1917",
    mutedColor: "#78716C",
    accentColor: "#B91C1C",
    secondaryColor: "#1E3A8A",
    pattern: "editorial_lines",
    strokeStyle: "technical_line",
    isDark: false,
  },
];

export const VOICE_OPTIONS: { id: VoiceName; label: string; desc: string }[] = [
  { id: "Kore", label: "Kore — Hangat & Jelas", desc: "Cocok untuk edukasi, cerita, dan promo ramah" },
  { id: "Puck", label: "Puck — Energik & Muda", desc: "Tempo cepat, antusias untuk konten harian & UMKM" },
  { id: "Charon", label: "Charon — Berwibawa", desc: "Dalam dan meyakinkan untuk fakta & motivasi" },
  { id: "Fenrir", label: "Fenrir — Tegas & Lugas", desc: "Cocok untuk hook kuat dan callout penting" },
  { id: "Zephyr", label: "Zephyr — Tenang & Lembut", desc: "Alunan santai untuk refleksi dan storytelling" },
];

export const SPEAKING_STYLES: { id: string; label: string }[] = [
  { id: "Clear, warm, conversational Indonesian content creator", label: "Santai & Mengalir" },
  { id: "Upbeat, enthusiastic Indonesian promo narrator", label: "Energik Promosi" },
  { id: "Calm, reflective, intimate Indonesian storyteller", label: "Tenang & Reflektif" },
  { id: "Crisp, informative Indonesian educator", label: "Profesional Edukatif" },
];

export const CHATTERBOX_PRESETS: {
  id: ChatterboxPresetId;
  label: string;
  desc: string;
  exaggeration: number;
  temperature: number;
  cfgWeight: number;
}[] = [
  {
    id: "default",
    label: "Natural Indonesia (Standar)",
    desc: "Seimbang untuk edukasi, cerita, dan informasi harian",
    exaggeration: 0.5,
    temperature: 0.8,
    cfgWeight: 0.5,
  },
  {
    id: "ekspresif",
    label: "Ekspresif & Antusias (Hook/Promo)",
    desc: "Intonasi lebih hidup untuk TikTok, Reels, dan promosi UMKM",
    exaggeration: 0.78,
    temperature: 0.86,
    cfgWeight: 0.45,
  },
  {
    id: "santai",
    label: "Santai & Hangat (Storytelling)",
    desc: "Tempo nyaman dan akrab untuk refleksi atau cerita",
    exaggeration: 0.4,
    temperature: 0.72,
    cfgWeight: 0.56,
  },
  {
    id: "tegas",
    label: "Tegas & Berwibawa (Fakta/Tips)",
    desc: "Artikulasi mantap untuk fakta menarik dan callout penting",
    exaggeration: 0.65,
    temperature: 0.65,
    cfgWeight: 0.66,
  },
];

export const MUSIC_OPTIONS: { id: MusicMood; label: string; desc: string }[] = [
  { id: "none", label: "Tanpa Musik", desc: "Fokus suara narator saja" },
  { id: "lofi", label: "Lo-fi Hangat", desc: "Akord lembut untuk edukasi & cerita" },
  { id: "upbeat", label: "Upbeat Promo", desc: "Ritme ceria untuk jualan & tips cepat" },
  { id: "ambient", label: "Sinematik Tenang", desc: "Pad atmosferik untuk renungan & fakta" },
];

export const ASPECT_RATIO_DIMENSIONS: Record<AspectRatio, { width: number; height: number; label: string; platform: string }> = {
  "9:16": { width: 720, height: 1280, label: "9:16 Vertikal", platform: "Reels / TikTok / Shorts" },
  "16:9": { width: 1280, height: 720, label: "16:9 Landscape", platform: "YouTube / Presentasi" },
  "1:1": { width: 960, height: 960, label: "1:1 Persegi", platform: "Instagram Feed / Carousel" },
  "3:4": { width: 810, height: 1080, label: "3:4 Potret", platform: "Poster / Feed Potret" },
};

export function getExportDimensions(
  ratio: AspectRatio,
  resolution: ExportResolution
): { width: number; height: number; bitrate: number; badge: string } {
  if (resolution === "1080p") {
    switch (ratio) {
      case "16:9":
        return { width: 1920, height: 1080, bitrate: 8_000_000, badge: "1080p Full HD" };
      case "1:1":
        return { width: 1080, height: 1080, bitrate: 6_500_000, badge: "1080p Full HD" };
      case "3:4":
        return { width: 1080, height: 1440, bitrate: 7_500_000, badge: "1080p Full HD" };
      case "9:16":
      default:
        return { width: 1080, height: 1920, bitrate: 8_000_000, badge: "1080p Full HD" };
    }
  }
  const base = ASPECT_RATIO_DIMENSIONS[ratio];
  return { width: base.width, height: base.height, bitrate: 4_000_000, badge: "720p HD" };
}

export const SAMPLE_LIBRARY_PHOTOS = [
  {
    id: "sample-pukis",
    name: "Kue Pukis Cokelat Keju.jpg",
    dataUrl: "/src/assets/images/sample_pukis_promo_1796701326703.jpg",
  },
  {
    id: "sample-kopi",
    name: "Es Kopi Susu Gula Aren.jpg",
    dataUrl: "/src/assets/images/sample_kopi_susu_1796701326264.jpg",
  },
  {
    id: "sample-desk",
    name: "Meja Kerja Kreator.jpg",
    dataUrl: "/src/assets/images/sample_creator_desk_1796701327620.jpg",
  },
];

export const DEFAULT_SEC_PER_SCENE = 4.25;
export const MAX_SCENES = 150;

export function estimateSceneCount(totalSeconds: number): number {
  return Math.max(3, Math.min(MAX_SCENES, Math.round(totalSeconds / DEFAULT_SEC_PER_SCENE)));
}

export function formatDurationLabel(totalSeconds: number): string {
  const sec = Math.max(10, Math.round(totalSeconds));
  const m = Math.floor(sec / 60);
  const rem = sec % 60;
  if (m === 0) return `${rem} dtk`;
  if (rem === 0) return `${m} mnt`;
  return `${m} mnt ${rem} dtk`;
}

export const DURATION_PRESETS: { label: string; scenes: number; seconds: number }[] = [
  { label: "30 dtk", scenes: estimateSceneCount(30), seconds: 30 },
  { label: "50 dtk", scenes: estimateSceneCount(50), seconds: 50 },
  { label: "1 mnt", scenes: estimateSceneCount(60), seconds: 60 },
  { label: "1 mnt 30 dtk", scenes: estimateSceneCount(90), seconds: 90 },
  { label: "2 mnt", scenes: estimateSceneCount(120), seconds: 120 },
  { label: "3 mnt", scenes: estimateSceneCount(180), seconds: 180 },
  { label: "5 mnt", scenes: estimateSceneCount(300), seconds: 300 },
  { label: "8 mnt", scenes: estimateSceneCount(480), seconds: 480 },
  { label: "10 mnt", scenes: estimateSceneCount(600), seconds: 600 },
];

export function createSampleProjects(): MotionProject[] {
  const now = Date.now();
  return [
    {
      id: "proj-pukis-umkm",
      title: "Promo Kue Pukis Lumer",
      topic: "Promosi kue pukis cokelat keju hangat untuk sarapan dan cemilan sore",
      goal: "Promosi UMKM & Produk",
      durationPreset: "30 dtk",
      closingNote: "Klik link di bio atau WhatsApp kami sebelum kloter sore habis!",
      aspectRatio: "9:16",
      sceneCount: 7,
      ideas: [
        {
          id: "idea-pukis-1",
          title: "Hangatnya Pukis Lumer dari Pagi",
          hook: "Pagi-pagi paling enak ditemani yang masih ngebul dan lumer.",
          angle: "Visual produk menggoda + info pesan cepat",
          emotion: "Hangat & Menggugah Selera",
          outline: "Buka dengan foto pukis hangat, sorot topping melimpah, tunjukkan harga ramah, tutup dengan ajakan order WhatsApp.",
        },
      ],
      selectedIdeaId: "idea-pukis-1",
      scenes: [
        {
          id: "sc-p1",
          headline: "Masih Ngebul, Baru Matang!",
          narasi: "Cari cemilan pagi yang lembut dan topping-nya nggak pelit? Kenalin, Pukis Lumer Dapur Sari.",
          visualCue: "",
          motionPreset: "photo_showcase",
          statValue: "",
          statLabel: "",
          bullets: [],
          photoIndex: 0,
          durationSec: 4.25,
        },
        {
          id: "sc-p2",
          headline: "3 Alasan Selalu Habis",
          narasi: "Adonannya empuk sampai sore, cokelatnya lumer, dan keju parutnya melimpah di setiap gigitan.",
          visualCue: "",
          motionPreset: "checklist",
          statValue: "",
          statLabel: "",
          bullets: ["Adonan empuk 8 jam", "Cokelat premium lumer", "Topping keju melimpah"],
          photoIndex: -1,
          durationSec: 4.25,
        },
        {
          id: "sc-p3",
          headline: "Mulai Rp 15 Ribu",
          narasi: "Satu kotak isi enam cuma lima belas ribuan, pas buat teman ngopi atau acara kantor.",
          visualCue: "",
          motionPreset: "stat_counter",
          statValue: "15rb",
          statLabel: "Isi 6 potong hangat",
          bullets: [],
          photoIndex: -1,
          durationSec: 4.25,
        },
        {
          id: "sc-p4",
          headline: "Pesan Sekarang!",
          narasi: "Klik link di bio atau WhatsApp kami sebelum kloter sore keburu habis ya.",
          visualCue: "",
          motionPreset: "photo_showcase",
          statValue: "",
          statLabel: "",
          bullets: ["Buka 07.00 - 18.00", "Siap antar area kota"],
          photoIndex: 0,
          durationSec: 4.25,
        },
      ],
      styleId: "papercut",
      customStyles: [],
      brandName: "@dapursari.id",
      brandAccentOverride: "",
      subtitleStyle: "handwritten",
      voiceName: "Kore",
      speakingStyle: "Upbeat, enthusiastic Indonesian promo narrator",
      musicMood: "upbeat",
      photos: [SAMPLE_LIBRARY_PHOTOS[0]],
      updatedAt: now,
    },
    {
      id: "proj-fokus-pagi",
      title: "Aturan 5 Menit Anti Overthinking",
      topic: "Cara mengatasi overthinking dan mulai kerja fokus dengan aturan 5 menit",
      goal: "Edukasi & Konten Harian",
      durationPreset: "30 dtk",
      closingNote: "Jangan lupa follow buat video menarik lainnya!",
      aspectRatio: "9:16",
      sceneCount: 7,
      ideas: [
        {
          id: "idea-fokus-1",
          title: "Kenapa Otak Nunda Terus?",
          hook: "Bukan kamu yang malas, otakmu cuma kewalahan melihat tugas terlalu besar.",
          angle: "Edukasi psikologi ringan dengan alur 3 langkah",
          emotion: "Relatable & Menenangkan",
          outline: "Bahas jebakan perfeksionis, perkenalkan aturan 5 menit, dan akhiri dengan tantangan hari ini.",
        },
      ],
      selectedIdeaId: "idea-fokus-1",
      scenes: [
        {
          id: "sc-f1",
          headline: "Bukan Malas, Tapi Kewalahan",
          narasi: "Pernah duduk depan laptop satu jam tapi nggak mulai-mulai? Itu tanda otakmu melihat tugas terlalu raksasa.",
          visualCue: "Cukup mulai pelan",
          motionPreset: "kinetic_type",
          statValue: "",
          statLabel: "",
          bullets: [],
          photoIndex: -1,
          durationSec: 4.25,
        },
        {
          id: "sc-f2",
          headline: "Coba Aturan 5 Menit",
          narasi: "Alih-alih target selesai hari ini, janjikan diri sendiri untuk mengerjakan lima menit saja.",
          visualCue: "",
          motionPreset: "stat_counter",
          statValue: "5 Menit",
          statLabel: "Cukup mulai tanpa beban",
          bullets: [],
          photoIndex: -1,
          durationSec: 4.25,
        },
        {
          id: "sc-f3",
          headline: "Alur Kerja Ringan",
          narasi: "Buka catatan, tulis satu langkah terkecil, lalu nyalakan timer. Momentum akan bekerja otomatis.",
          visualCue: "",
          motionPreset: "flowchart",
          statValue: "",
          statLabel: "",
          bullets: ["Buka satu file", "Tulis 1 langkah", "Jalan 5 menit"],
          photoIndex: -1,
          durationSec: 4.25,
        },
        {
          id: "sc-f4",
          headline: "Mulai Kecil Sekarang",
          narasi: "Tugas selesai bukan karena motivasi besar, tapi karena langkah kecil yang konsisten. Simpan video ini!",
          visualCue: "Konsisten tiap hari",
          motionPreset: "quote_callout",
          statValue: "",
          statLabel: "",
          bullets: [],
          photoIndex: -1,
          durationSec: 4.25,
        },
      ],
      styleId: "futuristik",
      customStyles: [],
      brandName: "@catatan.fokus",
      brandAccentOverride: "",
      subtitleStyle: "handwritten",
      voiceName: "Zephyr",
      speakingStyle: "Calm, reflective, intimate Indonesian storyteller",
      musicMood: "lofi",
      photos: [SAMPLE_LIBRARY_PHOTOS[2]],
      updatedAt: now - 3600000,
    },
  ];
}

export function createBlankProject(): MotionProject {
  return {
    id: `proj-${Date.now()}`,
    title: "Proyek Video Baru",
    topic: "",
    goal: "Motivasi & Refleksi",
    durationPreset: "50 dtk",
    closingNote: "Jangan lupa follow buat video menarik lainnya!",
    aspectRatio: "9:16",
    sceneCount: estimateSceneCount(50),
    ideas: [],
    selectedIdeaId: null,
    scenes: [],
    styleId: "sobekan",
    customStyles: [],
    brandName: "@galoremotion",
    brandAccentOverride: "",
    subtitleStyle: "stiker_kertas",
    voiceName: "Kore",
    speakingStyle: "Clear, warm, conversational Indonesian content creator",
    ttsEngine: "auto",
    chatterboxPreset: "default",
    musicMood: "lofi",
    sfxEnabled: true,
    sfxVolume: 0.65,
    illustration2dEnabled: true,
    photos: [],
    updatedAt: Date.now(),
  };
}

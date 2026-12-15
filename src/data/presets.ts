import {
  AspectRatio,
  CharacterPreset,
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
    id: "modern3d",
    name: "Modern 3D Clean",
    tagline: "Gradien 3D lembut, pil pastel & geometri melayang",
    bgColor: "#EEF4FF",
    surfaceColor: "#FFFFFF",
    inkColor: "#0F172A",
    mutedColor: "#475569",
    accentColor: "#2563EB",
    secondaryColor: "#10B981",
    pattern: "modern_3d_soft",
    strokeStyle: "cutout_shadow",
    isDark: false,
    bgSpec: {
      paper: { top: "#EEF4FF", bottom: "#DBEAFE" },
      dusk: { top: "#F3EEFF", bottom: "#E0E7FF" },
      night: { top: "#0B1636", bottom: "#060C22" },
    },
  },
  {
    id: "popart",
    name: "Pop Art Sunburst",
    tagline: "Ledakan garis sinar, warna berani & outline komik tegas",
    bgColor: "#FFF3D1",
    surfaceColor: "#FFFFFF",
    inkColor: "#111827",
    mutedColor: "#4B5563",
    accentColor: "#EF4444",
    secondaryColor: "#FACC15",
    pattern: "popart_sunburst",
    strokeStyle: "brutalist_hard",
    isDark: false,
    bgSpec: {
      paper: { top: "#FFF3D1", bottom: "#FDE68A" },
      dusk: { top: "#FFE4E6", bottom: "#FECDD3" },
      night: { top: "#1E1B4B", bottom: "#0F172A" },
    },
  },
  {
    id: "scribble3d",
    name: "Scribble 3D",
    tagline: "Kertas krem, arsir spidol & objek 3D dinamis",
    bgColor: "#F6F1E7",
    surfaceColor: "#FFFFFF",
    inkColor: "#1F1A17",
    mutedColor: "#6B6057",
    accentColor: "#FF6A13",
    secondaryColor: "#2563EB",
    pattern: "paper_grain",
    strokeStyle: "hand_drawn",
    isDark: false,
    bgSpec: {
      paper: { top: "#F6F1E7", bottom: "#EDE4D3" },
      dusk: { top: "#FCEBD8", bottom: "#F5D9BA" },
      night: { top: "#1C1E2B", bottom: "#12131C" },
    },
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
  {
    id: "watercolor",
    name: "Cat Air Lembut",
    tagline: "Sapuan cat air transparan untuk motivasi & cerita",
    bgColor: "#FBF8F1",
    surfaceColor: "#FFFFFF",
    inkColor: "#242429",
    mutedColor: "#6B655D",
    accentColor: "#0D9488",
    secondaryColor: "#F472B6",
    pattern: "watercolor_wash",
    strokeStyle: "cutout_shadow",
    isDark: false,
  },
  {
    id: "pixelrpg",
    name: "Pixel RPG 16-Bit",
    tagline: "Kotak dialog retro gaming, fakta & level-up",
    bgColor: "#141026",
    surfaceColor: "#211B3D",
    inkColor: "#F8FAFC",
    mutedColor: "#A5B4FC",
    accentColor: "#FACC15",
    secondaryColor: "#22C55E",
    pattern: "pixel_arcade",
    strokeStyle: "pixel_box",
    isDark: true,
  },
  {
    id: "celanime",
    name: "Anime Cel 90-an",
    tagline: "Garis kecepatan anime & sorot senja dramatis",
    bgColor: "#161B33",
    surfaceColor: "#21294A",
    inkColor: "#FFF8FA",
    mutedColor: "#CBD5E1",
    accentColor: "#FF4D8D",
    secondaryColor: "#38BDF8",
    pattern: "cel_speedlines",
    strokeStyle: "brutalist_hard",
    isDark: true,
  },
  {
    id: "ukiyoe",
    name: "Lukisan Ukiyo-e",
    tagline: "Gaya cukil kayu klasik untuk sejarah & legenda",
    bgColor: "#EFE5CF",
    surfaceColor: "#FAF3E3",
    inkColor: "#1D2432",
    mutedColor: "#5E5649",
    accentColor: "#C23B2B",
    secondaryColor: "#1E3A5F",
    pattern: "ukiyoe_scroll",
    strokeStyle: "woodblock_frame",
    isDark: false,
  },
  {
    id: "wayang",
    name: "Wayang Senja",
    tagline: "Siluet Nusantara emas hangat untuk petuah & budaya",
    bgColor: "#24110B",
    surfaceColor: "#381B12",
    inkColor: "#FFF6E5",
    mutedColor: "#E4C59E",
    accentColor: "#F59E0B",
    secondaryColor: "#EF4444",
    pattern: "wayang_siluet",
    strokeStyle: "woodblock_frame",
    isDark: true,
  },
  {
    id: "rubberhose",
    name: "Kartun Klasik 1930",
    tagline: "Nuansa film vintage sepia untuk mitos & fakta seru",
    bgColor: "#EFE4CE",
    surfaceColor: "#FFF8EB",
    inkColor: "#1E1B18",
    mutedColor: "#63594D",
    accentColor: "#D9483B",
    secondaryColor: "#CA8A04",
    pattern: "vintage_film",
    strokeStyle: "brutalist_hard",
    isDark: false,
  },
  {
    id: "crayon",
    name: "Krayon Buku Anak",
    tagline: "Arsir krayon ceria dengan kontras gelap-terang dramatis",
    bgColor: "#FFFBEB",
    surfaceColor: "#FFFFFF",
    inkColor: "#1E293B",
    mutedColor: "#64748B",
    accentColor: "#FB923C",
    secondaryColor: "#38BDF8",
    pattern: "crayon_pastel",
    strokeStyle: "hand_drawn",
    isDark: false,
    bgSpec: {
      paper: { top: "#FFFBEB", bottom: "#FEF3C7" },
      dusk: { top: "#FFEFE6", bottom: "#FCD8C5" },
      night: { top: "#18181B", bottom: "#09090B" },
    },
  },
  {
    id: "lightbox",
    name: "Lightbox Kertas",
    tagline: "Lapisan kertas bercahaya tenang untuk renungan",
    bgColor: "#0F1D2E",
    surfaceColor: "#1A2E46",
    inkColor: "#FFFBEB",
    mutedColor: "#BAE6FD",
    accentColor: "#FDE68A",
    secondaryColor: "#38BDF8",
    pattern: "paper_lightbox",
    strokeStyle: "cutout_shadow",
    isDark: true,
  },
  {
    id: "sketchnote",
    name: "Sketchnote Kuliah",
    tagline: "Kertas catatan bergaris + stabilo untuk rangkuman ilmu",
    bgColor: "#FAFAF5",
    surfaceColor: "#FFFFFF",
    inkColor: "#1E293B",
    mutedColor: "#64748B",
    accentColor: "#2563EB",
    secondaryColor: "#F59E0B",
    pattern: "notebook_sketch",
    strokeStyle: "hand_drawn",
    isDark: false,
  },
  {
    id: "minidoc",
    name: "Dokumenter Gelap",
    tagline: "Arsip sinematik tegas untuk bahas kasus & bisnis",
    bgColor: "#111215",
    surfaceColor: "#1B1D22",
    inkColor: "#F4F4F5",
    mutedColor: "#A1A1AA",
    accentColor: "#F59E0B",
    secondaryColor: "#EF4444",
    pattern: "docu_noir",
    strokeStyle: "technical_line",
    isDark: true,
  },
  {
    id: "claymation",
    name: "Claymation 2D (Faceless)",
    tagline: "Karakter tanah liat tanpa wajah, diorama hangat & stop-motion 12fps",
    bgColor: "#EFE5D5",
    surfaceColor: "#FBF5EA",
    inkColor: "#261E1A",
    mutedColor: "#6B5B51",
    accentColor: "#E06D44",
    secondaryColor: "#2E7D8C",
    pattern: "modern_3d_soft",
    strokeStyle: "cutout_shadow",
    isDark: false,
    bgSpec: {
      paper: { top: "#EFE5D5", bottom: "#E2D2BA" },
      dusk: { top: "#F2D4BA", bottom: "#DFAC88" },
      night: { top: "#1C2133", bottom: "#111421" },
    },
  },
  {
    id: "neon_line",
    name: "Neon Line (Tabung)",
    tagline: "Garis tabung neon menyala putih-inti & pendar pink, cyan, amber, violet di dinding gelap",
    bgColor: "#06070D",
    surfaceColor: "#0D101D",
    inkColor: "#FFFFFF",
    mutedColor: "#94A3B8",
    accentColor: "#FF2E93",
    secondaryColor: "#00F0FF",
    pattern: "neon_tubes",
    strokeStyle: "neon_glow",
    isDark: true,
    bgSpec: {
      paper: { top: "#080A12", bottom: "#040509" },
      dusk: { top: "#120B24", bottom: "#070510" },
      night: { top: "#05060B", bottom: "#020306" },
    },
  },
  {
    id: "science_pixel",
    name: "Sains Pixel 16-Bit",
    tagline: "Pixel art 180×320 · 12fps, 4×4 Bayer dithering & palet 16 warna lab malam",
    bgColor: "#1E1B33",
    surfaceColor: "#2F2C4D",
    inkColor: "#F5F7FF",
    mutedColor: "#ADB4D4",
    accentColor: "#FFB84D",
    secondaryColor: "#4DD2FF",
    pattern: "pixel_dither_lab",
    strokeStyle: "pixel_box",
    isDark: true,
    bgSpec: {
      paper: { top: "#1E1B33", bottom: "#141020" },
      dusk: { top: "#2F2C4D", bottom: "#1E1B33" },
      night: { top: "#141020", bottom: "#0B0814" },
    },
  },
  {
    id: "mixed_collage",
    name: "Kolase Mixed Media",
    tagline: "Potongan kertas sobek, koran, masking tape, halftone & stiker stop-motion 8fps",
    bgColor: "#88BDD4",
    surfaceColor: "#FAF6EC",
    inkColor: "#24201B",
    mutedColor: "#4D8055",
    accentColor: "#E62229",
    secondaryColor: "#F4B942",
    pattern: "mixed_media_collage",
    strokeStyle: "cutout_shadow",
    isDark: false,
    bgSpec: {
      paper: { top: "#88BDD4", bottom: "#F2E6CC" },
      dusk: { top: "#F2E6CC", bottom: "#B8A995" },
      night: { top: "#243630", bottom: "#141A16" },
    },
  },
  {
    id: "isometric_edu",
    name: "Isometrik 3D Edukasi",
    tagline: "Infografis 3D isometrik bersih, badge progres, callout suhu & diagram panah jelas",
    bgColor: "#C9AD82",
    surfaceColor: "#1E224B",
    inkColor: "#FFFFFF",
    mutedColor: "#BAE6FD",
    accentColor: "#FACC15",
    secondaryColor: "#E05A6D",
    pattern: "isometric_edu_3d",
    strokeStyle: "ui_card",
    isDark: false,
    bgSpec: {
      paper: { top: "#C9AD82", bottom: "#DFC6A1" },
      dusk: { top: "#746D99", bottom: "#948CB8" },
      night: { top: "#262247", bottom: "#17152B" },
    },
  },
];

export const BUILTIN_CHARACTERS: CharacterPreset[] = [
  {
    id: "cowok_biasa",
    name: "Cowok biasa",
    description: "kaos polos, celana jeans, rambut pendek",
    archetype: "cowok_biasa",
    primaryColor: "#2AA89B",
    secondaryColor: "#2C4875",
    skinColor: "#F1C7A5",
    hairOrHeadwearColor: "#1E1B18",
  },
  {
    id: "cowok_modis",
    name: "Cowok modis",
    description: "rambut jambul, kaos putih, jaket terbuka, sneakers putih",
    archetype: "cowok_modis",
    primaryColor: "#8B5A2B",
    secondaryColor: "#F8FAFC",
    skinColor: "#F1C7A5",
    hairOrHeadwearColor: "#2B211B",
  },
  {
    id: "cowok_berjaket",
    name: "Cowok berjaket",
    description: "hoodie / jaket tertutup, celana jeans",
    archetype: "cowok_berjaket",
    primaryColor: "#1E293B",
    secondaryColor: "#334155",
    skinColor: "#F1C7A5",
    hairOrHeadwearColor: "#1E1B18",
  },
  {
    id: "cowok_muslim",
    name: "Cowok muslim",
    description: "baju koko putih, peci hitam, celana gelap",
    archetype: "cowok_muslim",
    primaryColor: "#F8FAFC",
    secondaryColor: "#1E293B",
    skinColor: "#F1C7A5",
    hairOrHeadwearColor: "#111827",
  },
  {
    id: "cewek_biasa",
    name: "Cewek biasa",
    description: "rambut panjang, atasan & rok panjang",
    archetype: "cewek_biasa",
    primaryColor: "#EC6E9F",
    secondaryColor: "#9D174D",
    skinColor: "#F5D0B5",
    hairOrHeadwearColor: "#3B241A",
  },
  {
    id: "cewek_modis",
    name: "Cewek modis",
    description: "rambut dicepol, jaket denim terbuka, celana hitam, sneakers putih",
    archetype: "cewek_modis",
    primaryColor: "#2563EB",
    secondaryColor: "#111827",
    skinColor: "#F5D0B5",
    hairOrHeadwearColor: "#3B241A",
  },
  {
    id: "cewek_berhijab",
    name: "Cewek berhijab",
    description: "hijab pink, atasan & gamis ungu",
    archetype: "cewek_berhijab",
    primaryColor: "#7E57C2",
    secondaryColor: "#F48FB1",
    skinColor: "#F5D0B5",
    hairOrHeadwearColor: "#F48FB1",
  },
  {
    id: "cewek_bercadar",
    name: "Cewek bercadar",
    description: "jilbab panjang, cadar & gamis serba hitam",
    archetype: "cewek_bercadar",
    primaryColor: "#111827",
    secondaryColor: "#1F2937",
    skinColor: "#F5D0B5",
    hairOrHeadwearColor: "#0B0F19",
  },
  {
    id: "stick_kurus",
    name: "Stick man kurus",
    description: "figur garis klasik, kepala bulat; cocok untuk suara cowok atau cewek",
    archetype: "stick_kurus",
    primaryColor: "#1E293B",
    secondaryColor: "#00F0FF",
    skinColor: "#F8FAFC",
    hairOrHeadwearColor: "#1E293B",
  },
  {
    id: "stick_berisi",
    name: "Stick man berisi",
    description: "badan bulat oranye, tangan & kaki tebal; cocok untuk suara cowok atau cewek",
    archetype: "stick_berisi",
    primaryColor: "#EA580C",
    secondaryColor: "#1E293B",
    skinColor: "#F8FAFC",
    hairOrHeadwearColor: "#1E293B",
  },
  {
    id: "stick_samping",
    name: "Stick man samping",
    description: "siluet datar dari samping, topi & tas punggung, gerakan paling luwes; cocok untuk suara cowok atau cewek",
    archetype: "stick_samping",
    primaryColor: "#F97316",
    secondaryColor: "#B45309",
    skinColor: "#FDBA74",
    hairOrHeadwearColor: "#1E293B",
  },
];

const CUSTOM_CHARACTERS_STORAGE_KEY = "galore_motion_custom_chars_v1";

export function loadSavedCustomCharacters(): CharacterPreset[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(CUSTOM_CHARACTERS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CharacterPreset[]) : [];
  } catch {
    return [];
  }
}

export function saveCustomCharacters(list: CharacterPreset[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(CUSTOM_CHARACTERS_STORAGE_KEY, JSON.stringify(list));
  } catch {
    // ignore storage quota errors
  }
}

export interface ResolvedCharacterSpec {
  mode: "none" | "auto" | "preset";
  id: string;
  name: string;
  description: string;
  preset?: CharacterPreset;
}

export function resolveCharacterSpec(
  project?: Pick<MotionProject, "characterId" | "customCharacters" | "characterProfile"> | null
): ResolvedCharacterSpec {
  const id = (project?.characterId || "none").trim() || "none";
  if (id === "none") {
    return {
      mode: "none",
      id: "none",
      name: "Tanpa karakter",
      description: "default: benda & metafora visual, tanpa tokoh orang",
    };
  }
  if (id === "auto") {
    return {
      mode: "auto",
      id: "auto",
      name: "Otomatis",
      description: "AI merancang tokoh sesuai peran & konteks tiap scene, narator sesuai suara",
    };
  }
  const projectCustoms = Array.isArray(project?.customCharacters) ? project.customCharacters : [];
  const savedCustoms = loadSavedCustomCharacters();
  const mergedMap = new Map<string, CharacterPreset>();
  savedCustoms.forEach((c) => mergedMap.set(c.id, c));
  projectCustoms.forEach((c) => mergedMap.set(c.id, c));
  BUILTIN_CHARACTERS.forEach((c) => mergedMap.set(c.id, c));
  const preset = mergedMap.get(id);
  if (preset) {
    return {
      mode: "preset",
      id: preset.id,
      name: preset.name,
      description: preset.description,
      preset,
    };
  }
  return {
    mode: "none",
    id: "none",
    name: "Tanpa karakter",
    description: "default: benda & metafora visual, tanpa tokoh orang",
  };
}

export const VOICE_OPTIONS: { id: VoiceName; label: string; desc: string }[] = [
  { id: "Zubenelgenubi", label: "Zubenelgenubi — Santai & Ngobrol", desc: "Cocok untuk cerita, santai, dan gaya ngobrol natural" },
  { id: "Kore", label: "Kore — Hangat & Jelas", desc: "Cocok untuk edukasi, cerita, dan promo ramah" },
  { id: "Aoede", label: "Aoede — Ekspresif & Storyteller", desc: "Emosional, luwes untuk dongeng & short movie" },
  { id: "Leda", label: "Leda — Lembut & ASMR", desc: "Halus, menenangkan, cocok untuk narasi intim" },
  { id: "Orus", label: "Orus — Akrab & Conversational", desc: "Seperti teman ngobrol sehari-hari yang tegas" },
  { id: "Fenrir", label: "Fenrir — Tegas, Dalam & Sinematik", desc: "Berat, sinematik untuk hook kuat dan callout penting" },
  { id: "Puck", label: "Puck — Energik & Muda", desc: "Tempo cepat, antusias untuk konten harian & UMKM" },
  { id: "Charon", label: "Charon — Berwibawa & Berita", desc: "Dalam dan meyakinkan untuk fakta, berita & motivasi" },
  { id: "Zephyr", label: "Zephyr — Tenang & Cerah", desc: "Alunan santai dan jernih untuk refleksi" },
];

export interface ElevenLabsVoiceOption {
  id: string;
  name: string;
  label: string;
  category?: string;
}

export const ELEVENLABS_DEFAULT_VOICES: ElevenLabsVoiceOption[] = [
  { id: "21m00Tcm4TlvDq8ikWAM", name: "Rachel", label: "Rachel — Tenang & Jelas (Narator)" },
  { id: "pNInz6obpgDQGcFmaJgB", name: "Adam", label: "Adam — Dalam & Berwibawa (Pria)" },
  { id: "ErXwobaYiN019PkySvjV", name: "Antoni", label: "Antoni — Ramah & Mengalir (Pria)" },
  { id: "EXAVITQu4vr4xnSDxMaL", name: "Bella", label: "Bella — Lembut & Hangat (Wanita)" },
  { id: "TxGEqnHWrfWFTfGW9XjX", name: "Josh", label: "Josh — Muda & Enerjik (Pria)" },
  { id: "VR6AewLTigWG4xSOukaG", name: "Arnold", label: "Arnold — Tegas & Sinematik (Pria)" },
  { id: "AZnzlk1XvdvUeBnXmlld", name: "Domi", label: "Domi — Kuat & Ekspresif (Wanita)" },
  { id: "MF3mGyEYCl7XYWbV9V6O", name: "Elli", label: "Elli — Cerah & Emosional (Wanita)" },
  { id: "yoZ06aMxZJJ28mfd3POQ", name: "Sam", label: "Sam — Serius & Edukatif (Pria)" },
  { id: "TX3LPaxmHKxFdv7VOQHJ", name: "Liam", label: "Liam — Natural & Conversational (Pria)" },
  { id: "XB0fDUnXU5powFXDhCwa", name: "Charlotte", label: "Charlotte — Elegan & Storyteller (Wanita)" },
  { id: "onwK4e9ZLuTAKqWW03F9", name: "Daniel", label: "Daniel — Berita & Dokumenter (Pria)" },
  { id: "Xb7hH8MSUJpSbSDYk0k2", name: "Alice", label: "Alice — Percaya Diri & Edukasi (Wanita)" },
  { id: "IKne3meq5aSn9XLyUdCD", name: "Charlie", label: "Charlie — Santai & Akrab (Pria)" },
  { id: "JBFqnCBsd6RMkjVDRZzb", name: "George", label: "George — Hangat & Bercerita (Pria)" },
  { id: "jsCqWAovK2LkecY7zXl4", name: "Freya", label: "Freya — Halus & Intim (Wanita)" },
];

export const SPEAKING_STYLES: { id: string; label: string }[] = [
  { id: "Clear, warm, conversational Indonesian content creator", label: "Santai & Mengalir" },
  { id: "Upbeat, enthusiastic Indonesian promo narrator", label: "Energik Promosi" },
  { id: "Calm, reflective, intimate Indonesian storyteller", label: "Tenang & Reflektif" },
  { id: "Crisp, informative Indonesian educator", label: "Profesional Edukatif (Berita)" },
  { id: "Dramatic, cinematic, high-stakes Indonesian film narrator", label: "Dramatis & Sinematik" },
  { id: "Soft, intimate, whispered Indonesian voiceover", label: "Berbisik (Rahasia / ASMR)" },
  { id: "Emotional, melancholic, sad Indonesian storyteller", label: "Sedih & Emosional" },
  { id: "Intense, firm, fiery Indonesian delivery", label: "Tegas & Marah" },
  { id: "Breathless, urgent, panting Indonesian voiceover", label: "Ngos-ngosan / Panik" },
];

export const DIRECTOR_EXPRESSION_TAGS: { label: string; tag: string }[] = [
  { label: "+ Mendesah", tag: "(mendesah)" },
  { label: "+ Tertawa", tag: "(tertawa)" },
  { label: "+ Berbisik", tag: "(berbisik)" },
  { label: "+ Sedih", tag: "(sedih)" },
  { label: "+ Batuk", tag: "(batuk)" },
  { label: "+ Marah", tag: "(marah)" },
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
          visualAction: "sepiring kue pukis hangat berembun dengan lelehan cokelat",
          emphasis: "ngebul",
          camera: "crash",
          sceneMood: "paper",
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
          visualAction: "tiga kartu keunggulan muncul bertahap lalu dicentang satu per satu",
          emphasis: "melimpah",
          camera: "pan-right",
          sceneMood: "dusk",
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
          visualAction: "koin berjatuhan melingkari kotak kue bertuliskan harga hemat",
          emphasis: "lima",
          camera: "orbit",
          sceneMood: "night",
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
          visualAction: "tombol pesan memantul di dekat kotak kue siap kirim",
          emphasis: "habis",
          camera: "pull",
          sceneMood: "paper",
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
          visualAction: "laptop terbuka dengan tab bertumpuk dan jam meja berdetak pelan",
          emphasis: "raksasa",
          camera: "push",
          sceneMood: "paper",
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
          visualAction: "stopwatch dan penggaris waktu bergerak menandai lima menit pertama",
          emphasis: "lima",
          camera: "crash",
          sceneMood: "night",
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
          visualAction: "tiga kartu urutan tugas menyala bergantian dari kiri ke kanan",
          emphasis: "otomatis",
          camera: "pan-right",
          sceneMood: "dusk",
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
          visualAction: "anak tangga bercahaya yang naik bertahap menuju bendera di puncak",
          emphasis: "konsisten",
          camera: "orbit",
          sceneMood: "paper",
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
    contentType: "motion",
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
    subtitleStyle: "kapsul_melayang",
    characterId: "none",
    customCharacters: loadSavedCustomCharacters(),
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

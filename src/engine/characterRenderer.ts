import { CharacterPreset } from "../types/motion";

export type CharacterPose =
  | "wave"
  | "talk"
  | "walk"
  | "think"
  | "berdiri"
  | "melambai"
  | "berjalan"
  | "berlari"
  | "melompat_girang"
  | "bersorak"
  | "kepalkan_tangan"
  | "bertepuk_tangan"
  | "berjoget"
  | "merentangkan_tangan"
  | "menunjuk"
  | "meraih_ke_atas"
  | "memegang"
  | "main_hp"
  | "berpikir"
  | "angkat_bahu"
  | "tangan_di_pinggang"
  | "memegang_kepala"
  | "menutup_muka"
  | "kaget"
  | "berteriak"
  | "lesu"
  | "membungkuk"
  | "berdoa"
  | "duduk"
  | "berjalan_lesu"
  | "berjalan_percaya_diri"
  | "mengendap_endap"
  | "memanjat"
  | "mendorong_benda"
  | "menarik_tali"
  | "memukul_palu"
  | "menggali_sekop"
  | "menyapu"
  | "angkat_barbel"
  | "membawa_kardus"
  | "membaca_buku"
  | "mencatat_papan"
  | "minum_gelas"
  | "melempar_bola"
  | "menendang_depan"
  | "meninju_bergantian"
  | "menangkap_atas"
  | "mengangguk_setuju"
  | "tangan_ke_depan"
  | "hormat"
  | "acungkan_jempol"
  | "melipat_tangan"
  | "tangan_di_dada"
  | "tangan_di_telinga"
  | "tangan_di_atas_mata"
  | "telunjuk_di_mulut"
  | "berbisik"
  | "mengulurkan_tangan"
  | "menyerahkan_kado"
  | "menadahkan_dua_tangan"
  | "telunjuk_ke_atas"
  | "menjelaskan_dua_tangan"
  | "menunjuk_papan"
  | "marah"
  | "tertawa"
  | "menghela_napas"
  | "kelelahan"
  | "menepuk_dahi"
  | "pamer_otot"
  | "bangga"
  | "mengusap_keringat"
  | "menguap"
  | "peregangan"
  | "gugup"
  | "jongkok"
  | "berlutut_satu_kaki"
  | "duduk_berpikir"
  | "duduk_sedih"
  | "tertidur_duduk"
  | "tidur_kasur"
  | "berbaring_melamun"
  | "duduk_laptop_samping"
  | "naik_sepeda"
  | "tangan_belakang_punggung"
  | "menatap_langit"
  | "tangan_di_saku"
  | "duduk_laptop_depan"
  | "menunjuk_penonton"
  | "tangan_hati"
  | "memeluk_diri"
  | "kepanasan"
  | "menikmati_musik"
  | "tinju_tarik_bawah"
  | "memanggil_tangan"
  | "menghitung_jari"
  | "tanda_ok"
  | "tanda_damai"
  | "menunjuk_bawah"
  | "menggaruk_kepala"
  | "mempersilakan"
  | "melihat_jam"
  | "menelepon"
  | "swafoto"
  | "memotret"
  | "menghitung_uang"
  | "main_gitar"
  | "bernyanyi_mic"
  | "memakai_kaca_pembesar"
  | "membawa_payung"
  | "menyorot_senter"
  | "menyiram_tanaman"
  | "memancing"
  | "memasak_panci"
  | "mengecat_roller"
  | "angkat_dumbbell"
  | "takbir_sholat"
  | "ruku_sholat"
  | "sujud_sholat"
  | "duduk_tasyahud"
  | "duduk_bersila";

export interface CharacterPoseMeta {
  id: CharacterPose;
  label: string;
}

export const CHARACTER_POSES: CharacterPoseMeta[] = [
  { id: "berdiri", label: "berdiri" },
  { id: "melambai", label: "melambai" },
  { id: "berjalan", label: "berjalan" },
  { id: "berlari", label: "berlari" },
  { id: "melompat_girang", label: "melompat girang" },
  { id: "bersorak", label: "bersorak" },
  { id: "kepalkan_tangan", label: "kepalkan tangan ke atas" },
  { id: "bertepuk_tangan", label: "bertepuk tangan" },
  { id: "berjoget", label: "berjoget" },
  { id: "merentangkan_tangan", label: "merentangkan tangan" },
  { id: "menunjuk", label: "menunjuk" },
  { id: "meraih_ke_atas", label: "meraih ke atas" },
  { id: "memegang", label: "memegang" },
  { id: "main_hp", label: "main HP sambil menunduk" },
  { id: "berpikir", label: "berpikir" },
  { id: "angkat_bahu", label: "angkat bahu" },
  { id: "tangan_di_pinggang", label: "tangan di pinggang" },
  { id: "memegang_kepala", label: "memegang kepala" },
  { id: "menutup_muka", label: "menutup muka" },
  { id: "kaget", label: "kaget" },
  { id: "berteriak", label: "berteriak" },
  { id: "lesu", label: "lesu" },
  { id: "membungkuk", label: "membungkuk" },
  { id: "berdoa", label: "berdoa" },
  { id: "duduk", label: "duduk" },
  { id: "berjalan_lesu", label: "berjalan lesu" },
  { id: "berjalan_percaya_diri", label: "berjalan percaya diri" },
  { id: "mengendap_endap", label: "mengendap-endap berjinjit" },
  { id: "memanjat", label: "memanjat" },
  { id: "mendorong_benda", label: "mendorong benda berat ke depan" },
  { id: "menarik_tali", label: "menarik tali sekuat tenaga" },
  { id: "memukul_palu", label: "memukul dengan palu" },
  { id: "menggali_sekop", label: "menggali dengan sekop" },
  { id: "menyapu", label: "menyapu" },
  { id: "angkat_barbel", label: "angkat barbel ke atas kepala" },
  { id: "membawa_kardus", label: "berjalan membawa kardus" },
  { id: "membaca_buku", label: "membaca buku" },
  { id: "mencatat_papan", label: "mencatat di papan jalan" },
  { id: "minum_gelas", label: "minum dari gelas" },
  { id: "melempar_bola", label: "melempar bola" },
  { id: "menendang_depan", label: "menendang ke depan" },
  { id: "meninju_bergantian", label: "meninju bergantian" },
  { id: "menangkap_atas", label: "menangkap sesuatu dari atas" },
  { id: "mengangguk_setuju", label: "mengangguk setuju" },
  { id: "tangan_ke_depan", label: "tangan ke depan" },
  { id: "hormat", label: "hormat" },
  { id: "acungkan_jempol", label: "acungkan jempol" },
  { id: "melipat_tangan", label: "melipat tangan di dada" },
  { id: "tangan_di_dada", label: "tangan di dada" },
  { id: "tangan_di_telinga", label: "tangan di telinga" },
  { id: "tangan_di_atas_mata", label: "tangan di atas mata" },
  { id: "telunjuk_di_mulut", label: "telunjuk di mulut" },
  { id: "berbisik", label: "berbisik" },
  { id: "mengulurkan_tangan", label: "mengulurkan tangan" },
  { id: "menyerahkan_kado", label: "menyerahkan kado" },
  { id: "menadahkan_dua_tangan", label: "menadahkan dua tangan" },
  { id: "telunjuk_ke_atas", label: "telunjuk ke atas" },
  { id: "menjelaskan_dua_tangan", label: "menjelaskan dengan dua tangan" },
  { id: "menunjuk_papan", label: "menunjuk ke papan atau layar di atas" },
  { id: "marah", label: "marah" },
  { id: "tertawa", label: "tertawa" },
  { id: "menghela_napas", label: "menghela napas" },
  { id: "kelelahan", label: "kelelahan" },
  { id: "menepuk_dahi", label: "menepuk dahi" },
  { id: "pamer_otot", label: "pamer otot" },
  { id: "bangga", label: "bangga" },
  { id: "mengusap_keringat", label: "mengusap keringat di dahi" },
  { id: "menguap", label: "menguap" },
  { id: "peregangan", label: "peregangan" },
  { id: "gugup", label: "gugup" },
  { id: "jongkok", label: "jongkok" },
  { id: "berlutut_satu_kaki", label: "berlutut satu kaki" },
  { id: "duduk_berpikir", label: "duduk sambil berpikir" },
  { id: "duduk_sedih", label: "duduk sedih" },
  { id: "tertidur_duduk", label: "tertidur sambil duduk" },
  { id: "tidur_kasur", label: "tidur berbaring telentang di kasur" },
  { id: "berbaring_melamun", label: "berbaring melamun" },
  { id: "duduk_laptop_samping", label: "duduk mengetik di laptop" },
  { id: "naik_sepeda", label: "naik motor atau sepeda" },
  { id: "tangan_belakang_punggung", label: "tangan bertaut di belakang punggung" },
  { id: "menatap_langit", label: "menatap ke langit" },
  { id: "tangan_di_saku", label: "tangan di saku" },
  { id: "duduk_laptop_depan", label: "duduk menghadap depan sambil mengetik di laptop di pangkuan" },
  { id: "menunjuk_penonton", label: "menunjuk ke penonton" },
  { id: "tangan_hati", label: "tangan membentuk hati di depan dada" },
  { id: "memeluk_diri", label: "memeluk diri sendiri" },
  { id: "kepanasan", label: "kepanasan" },
  { id: "menikmati_musik", label: "menikmati musik" },
  { id: "tinju_tarik_bawah", label: "tinju ditarik ke bawah" },
  { id: "memanggil_tangan", label: "memanggil dengan tangan" },
  { id: "menghitung_jari", label: "menghitung dengan jari" },
  { id: "tanda_ok", label: "tanda OK dengan jari" },
  { id: "tanda_damai", label: "tanda damai" },
  { id: "menunjuk_bawah", label: "menunjuk ke bawah" },
  { id: "menggaruk_kepala", label: "menggaruk kepala" },
  { id: "mempersilakan", label: "mempersilakan" },
  { id: "melihat_jam", label: "melihat jam tangan" },
  { id: "menelepon", label: "menelepon" },
  { id: "swafoto", label: "swafoto" },
  { id: "memotret", label: "memotret" },
  { id: "menghitung_uang", label: "menghitung uang" },
  { id: "main_gitar", label: "bermain gitar" },
  { id: "bernyanyi_mic", label: "bernyanyi dengan mikrofon" },
  { id: "memakai_kaca_pembesar", label: "memeriksa dengan kaca pembesar" },
  { id: "membawa_payung", label: "memegang payung" },
  { id: "menyorot_senter", label: "menyorot dengan senter" },
  { id: "menyiram_tanaman", label: "menyiram tanaman" },
  { id: "memancing", label: "memancing" },
  { id: "memasak_panci", label: "memegang panci" },
  { id: "mengecat_roller", label: "mengecat dengan roller" },
  { id: "angkat_dumbbell", label: "latihan dumbbell" },
  { id: "takbir_sholat", label: "takbiratul ihram" },
  { id: "ruku_sholat", label: "ruku" },
  { id: "sujud_sholat", label: "sujud" },
  { id: "duduk_tasyahud", label: "duduk tasyahud" },
  { id: "duduk_bersila", label: "duduk bersila" },
];

export interface DrawCharacterOptions {
  pose?: CharacterPose;
  facing?: 1 | -1;
  inkColor?: string;
  outlineMode?: boolean;
}

type PropType =
  | "none"
  | "phone"
  | "laptop"
  | "book"
  | "clipboard"
  | "cup"
  | "box"
  | "gift"
  | "hammer"
  | "shovel"
  | "broom"
  | "barbell"
  | "dumbbell"
  | "rope"
  | "heavy_crate"
  | "ball"
  | "guitar"
  | "mic"
  | "magnifier"
  | "umbrella"
  | "flashlight"
  | "watering_can"
  | "fishing_rod"
  | "paint_roller"
  | "pot"
  | "money"
  | "heart"
  | "camera"
  | "mattress"
  | "bike"
  | "prayer_wear";

interface PoseRig {
  view: "front" | "side";
  bodyY: number; // height offset above floor in u units
  torsoLean: number; // radians, + leans forward/right
  headTilt: number; // radians
  breath: number; // -1..1 gentle breathing cycle
  weightShift: number; // subtle horizontal hip sway in u units
  // angles in radians: 0 = straight down, + = forward/outward right (or outward for front left/right)
  lShoulder: number;
  lElbow: number; // relative bend
  rShoulder: number;
  rElbow: number;
  lHip: number;
  lKnee: number;
  rHip: number;
  rKnee: number;
  posture: "stand" | "sit" | "kneel" | "crouch" | "lie" | "sujud" | "ruku" | "crossleg";
  prop: PropType;
}

const shadeCache = new Map<string, string>();
function parseHexRgb(hex: string): [number, number, number] | null {
  const clean = hex.trim().replace(/^#/, "");
  if (/^[0-9a-fA-F]{3}$/.test(clean)) {
    return [
      parseInt(clean[0] + clean[0], 16),
      parseInt(clean[1] + clean[1], 16),
      parseInt(clean[2] + clean[2], 16),
    ];
  }
  if (/^[0-9a-fA-F]{6}$/.test(clean)) {
    return [
      parseInt(clean.slice(0, 2), 16),
      parseInt(clean.slice(2, 4), 16),
      parseInt(clean.slice(4, 6), 16),
    ];
  }
  return null;
}

function shadeHex(hex: string, amount: number): string {
  const key = `${hex}|${amount.toFixed(2)}`;
  const cached = shadeCache.get(key);
  if (cached) return cached;
  const rgb = parseHexRgb(hex);
  if (!rgb) return hex;
  const [r, g, b] = rgb;
  const mix = (c: number) =>
    amount >= 0
      ? Math.round(c + (255 - c) * Math.min(1, amount))
      : Math.round(c * (1 + Math.max(-1, amount)));
  const out = `#${mix(r).toString(16).padStart(2, "0")}${mix(g).toString(16).padStart(2, "0")}${mix(b).toString(16).padStart(2, "0")}`;
  if (shadeCache.size < 512) shadeCache.set(key, out);
  return out;
}

function normalizePoseId(raw?: CharacterPose): CharacterPose {
  if (!raw || raw === "wave") return "melambai";
  if (raw === "talk") return "menjelaskan_dua_tangan";
  if (raw === "walk") return "berjalan";
  if (raw === "think") return "berpikir";
  return raw;
}

function evaluatePoseRig(poseInput: CharacterPose, t: number): PoseRig {
  const pose = normalizePoseId(poseInput);
  const s1 = Math.sin(t * 3.2);
  const c1 = Math.cos(t * 3.2);
  const sFast = Math.sin(t * 6.2);
  const sSlow = Math.sin(t * 1.8);
  const breath = Math.sin(t * 2.15);
  const breathLag = Math.sin(t * 2.15 - 0.55);
  const microSway = Math.sin(t * 1.28);

  const rig: PoseRig = {
    view: "front",
    bodyY: breath * 1.15,
    torsoLean: microSway * 0.022,
    headTilt: Math.sin(t * 1.65 - 0.4) * 0.038,
    breath,
    weightShift: microSway * 1.05,
    lShoulder: 0.22 + breathLag * 0.045,
    lElbow: 0.14 + Math.cos(t * 2.15 - 0.6) * 0.035,
    rShoulder: 0.22 + breathLag * 0.045,
    rElbow: 0.14 + Math.cos(t * 2.15 - 0.6) * 0.035,
    lHip: 0.055,
    lKnee: 0,
    rHip: 0.055,
    rKnee: 0,
    posture: "stand",
    prop: "none",
  };

  switch (pose) {
    case "berdiri":
      break;
    case "melambai":
      rig.rShoulder = 2.48 + Math.sin(t * 5.2) * 0.26;
      rig.rElbow = -0.36 + Math.sin(t * 5.2 - 0.85) * 0.24;
      rig.lShoulder = 0.24 + breathLag * 0.05;
      rig.lElbow = 0.16 + Math.sin(t * 2.1 - 0.4) * 0.05;
      rig.torsoLean = -0.045 + Math.sin(t * 5.2 - 0.5) * 0.025;
      rig.headTilt = 0.07 + Math.sin(t * 2.6 - 0.4) * 0.045;
      break;
    case "berjalan":
    case "berjalan_percaya_diri": {
      const spd = pose === "berjalan_percaya_diri" ? 5.6 : 4.8;
      const amp = pose === "berjalan_percaya_diri" ? 0.56 : 0.44;
      const ph = t * spd;
      const sw = Math.sin(ph);
      const swLag = Math.sin(ph - 0.55);
      rig.view = "side";
      rig.weightShift = 0;
      rig.bodyY = Math.pow(Math.abs(Math.sin(ph - 0.25)), 1.4) * (pose === "berjalan_percaya_diri" ? 3.2 : 2.6) - 0.6;
      rig.torsoLean = (pose === "berjalan_percaya_diri" ? -0.03 : 0.065) + Math.cos(ph * 2) * 0.025;
      rig.headTilt = -rig.torsoLean * 0.4 + Math.sin(ph * 2 - 0.6) * 0.025;
      rig.lHip = -sw * amp;
      rig.lKnee = Math.max(0, Math.sin(ph + 0.55) * 0.58);
      rig.rHip = sw * amp;
      rig.rKnee = Math.max(0, Math.sin(ph + Math.PI + 0.55) * 0.58);
      rig.lShoulder = swLag * amp * 0.88;
      rig.lElbow = -0.28 - Math.max(0, swLag) * 0.26;
      rig.rShoulder = -swLag * amp * 0.88;
      rig.rElbow = -0.28 - Math.max(0, -swLag) * 0.26;
      break;
    }
    case "berjalan_lesu": {
      const sw = Math.sin(t * 3.1);
      rig.view = "side";
      rig.bodyY = -1.5 + Math.abs(sw) * 1.2;
      rig.torsoLean = 0.22;
      rig.headTilt = 0.28;
      rig.lHip = -sw * 0.24;
      rig.rHip = sw * 0.24;
      rig.lShoulder = 0.18 + sw * 0.12;
      rig.rShoulder = 0.18 - sw * 0.12;
      break;
    }
    case "mengendap_endap": {
      const sw = Math.sin(t * 4.2);
      rig.view = "side";
      rig.bodyY = -3 + Math.abs(sw) * 1.8;
      rig.torsoLean = 0.34;
      rig.headTilt = -0.15;
      rig.lHip = -0.35 - sw * 0.3;
      rig.lKnee = 0.65;
      rig.rHip = -0.35 + sw * 0.3;
      rig.rKnee = 0.65;
      rig.lShoulder = 0.75 + sw * 0.2;
      rig.lElbow = -1.1;
      rig.rShoulder = 0.95 - sw * 0.2;
      rig.rElbow = -1.1;
      break;
    }
    case "berlari": {
      const ph = t * 8.4;
      const sw = Math.sin(ph);
      const swLag = Math.sin(ph - 0.5);
      rig.view = "side";
      rig.weightShift = 0;
      rig.bodyY = Math.pow(Math.abs(Math.sin(ph - 0.2)), 1.2) * 5.8 - 0.5;
      rig.torsoLean = 0.25 + Math.cos(ph * 2) * 0.04;
      rig.headTilt = -0.1 + Math.sin(ph * 2 - 0.5) * 0.04;
      rig.lHip = -sw * 0.8;
      rig.lKnee = 0.55 + Math.max(0, Math.sin(ph + 0.65) * 0.95);
      rig.rHip = sw * 0.8;
      rig.rKnee = 0.55 + Math.max(0, Math.sin(ph + Math.PI + 0.65) * 0.95);
      rig.lShoulder = swLag * 0.92;
      rig.lElbow = -1.32 - Math.max(0, swLag) * 0.22;
      rig.rShoulder = -swLag * 0.92;
      rig.rElbow = -1.32 - Math.max(0, -swLag) * 0.22;
      break;
    }
    case "melompat_girang": {
      const phase = Math.sin(t * 5.0);
      const jump = Math.pow(Math.max(0, phase), 0.78);
      const antic = Math.min(0, phase); // subtle crouch anticipation before jump
      rig.bodyY = jump * 15 + antic * 3.5;
      rig.torsoLean = antic * 0.14;
      rig.lShoulder = 2.25 + jump * 0.52 + antic * 0.3;
      rig.rShoulder = 2.25 + jump * 0.52 + antic * 0.3;
      rig.lElbow = 0.22 + jump * 0.12;
      rig.rElbow = 0.22 + jump * 0.12;
      rig.lHip = 0.26 * jump - antic * 0.18;
      rig.lKnee = 0.58 * jump - antic * 0.35;
      rig.rHip = 0.26 * jump - antic * 0.18;
      rig.rKnee = 0.58 * jump - antic * 0.35;
      break;
    }
    case "bersorak":
      rig.bodyY = Math.abs(Math.sin(t * 4.5)) * 3.5;
      rig.lShoulder = 2.68 + Math.sin(t * 7) * 0.14;
      rig.rShoulder = 2.68 - Math.sin(t * 7) * 0.14;
      rig.lElbow = 0.18;
      rig.rElbow = 0.18;
      break;
    case "kepalkan_tangan":
      rig.lShoulder = 0.75;
      rig.lElbow = 1.45; // hand at hip/waist
      rig.rShoulder = 2.85 + Math.sin(t * 4) * 0.08;
      rig.rElbow = 0.25;
      break;
    case "bertepuk_tangan": {
      const clap = Math.abs(Math.sin(t * 7.5));
      rig.lShoulder = 0.78 + clap * 0.18;
      rig.lElbow = -1.25 - (1 - clap) * 0.35;
      rig.rShoulder = 0.78 + clap * 0.18;
      rig.rElbow = -1.25 - (1 - clap) * 0.35;
      rig.headTilt = Math.sin(t * 3.5) * 0.05;
      break;
    }
    case "berjoget":
    case "menikmati_musik": {
      const sway = Math.sin(t * 5.5);
      rig.bodyY = Math.abs(Math.cos(t * 5.5)) * 3.2;
      rig.torsoLean = sway * 0.12;
      rig.headTilt = -sway * 0.14;
      rig.lShoulder = 1.4 + sway * 0.65;
      rig.lElbow = -1.1;
      rig.rShoulder = 1.4 - sway * 0.65;
      rig.rElbow = -1.1;
      rig.lHip = 0.15 + sway * 0.1;
      rig.rHip = 0.15 - sway * 0.1;
      break;
    }
    case "merentangkan_tangan":
      rig.lShoulder = 1.62 + sSlow * 0.08;
      rig.rShoulder = 1.62 - sSlow * 0.08;
      rig.lElbow = 0.05;
      rig.rElbow = 0.05;
      break;
    case "menunjuk":
    case "menunjuk_penonton":
      rig.view = pose === "menunjuk" ? "side" : "front";
      rig.rShoulder = 1.48;
      rig.rElbow = 0.08;
      rig.lShoulder = 0.28;
      break;
    case "menunjuk_papan":
      rig.rShoulder = 2.35 + sSlow * 0.06;
      rig.rElbow = 0.12;
      rig.lShoulder = 0.35;
      break;
    case "menunjuk_bawah":
      rig.view = "side";
      rig.torsoLean = 0.12;
      rig.rShoulder = 0.75;
      rig.rElbow = 0.05;
      break;
    case "meraih_ke_atas":
    case "menangkap_atas":
    case "peregangan":
      rig.bodyY = pose === "meraih_ke_atas" ? 4 + Math.abs(sSlow) * 2 : 1.5;
      rig.lShoulder = 2.88 + sSlow * 0.08;
      rig.rShoulder = 2.88 - sSlow * 0.08;
      rig.lElbow = 0.1;
      rig.rElbow = 0.1;
      break;
    case "memegang":
    case "tangan_ke_depan":
    case "mengulurkan_tangan":
      rig.view = "side";
      rig.rShoulder = 1.35 + sSlow * 0.06;
      rig.rElbow = -0.15;
      rig.lShoulder = 1.25 + sSlow * 0.06;
      rig.lElbow = -0.15;
      break;
    case "main_hp":
      rig.view = "side";
      rig.headTilt = 0.34;
      rig.torsoLean = 0.09;
      rig.rShoulder = 0.58;
      rig.rElbow = -1.25;
      rig.lShoulder = 0.52;
      rig.lElbow = -1.22;
      rig.prop = "phone";
      break;
    case "menelepon":
      rig.view = "side";
      rig.rShoulder = 0.85;
      rig.rElbow = -1.95;
      rig.lShoulder = 0.25;
      rig.prop = "phone";
      break;
    case "swafoto":
      rig.rShoulder = 1.75 + sSlow * 0.08;
      rig.rElbow = -0.45;
      rig.lShoulder = 1.55;
      rig.lElbow = -0.85;
      rig.headTilt = 0.1;
      rig.prop = "phone";
      break;
    case "memotret":
      rig.view = "side";
      rig.rShoulder = 1.15;
      rig.rElbow = -1.25;
      rig.lShoulder = 1.05;
      rig.lElbow = -1.25;
      rig.prop = "camera";
      break;
    case "berpikir":
    case "menggaruk_kepala":
      rig.headTilt = 0.16 + sSlow * 0.05;
      rig.rShoulder = 0.72;
      rig.rElbow = pose === "menggaruk_kepala" ? -2.25 : -1.78;
      rig.lShoulder = 0.42;
      rig.lElbow = -0.95;
      break;
    case "angkat_bahu":
      rig.bodyY = 2.2;
      rig.lShoulder = 0.92;
      rig.lElbow = -1.15;
      rig.rShoulder = 0.92;
      rig.rElbow = -1.15;
      rig.headTilt = 0.12;
      break;
    case "tangan_di_pinggang":
    case "bangga":
      rig.lShoulder = 0.92;
      rig.lElbow = 1.48;
      rig.rShoulder = 0.92;
      rig.rElbow = 1.48;
      rig.headTilt = pose === "bangga" ? -0.1 : 0;
      break;
    case "memegang_kepala":
    case "kaget":
      rig.lShoulder = 1.65;
      rig.lElbow = -1.55;
      rig.rShoulder = 1.65;
      rig.rElbow = -1.55;
      rig.bodyY = pose === "kaget" ? Math.abs(sFast) * 2.5 : 0;
      break;
    case "menutup_muka":
      rig.lShoulder = 1.25;
      rig.lElbow = -1.75;
      rig.rShoulder = 1.25;
      rig.rElbow = -1.75;
      rig.headTilt = 0.12;
      break;
    case "menepuk_dahi":
      rig.rShoulder = 1.38;
      rig.rElbow = -1.85;
      rig.lShoulder = 0.25;
      rig.headTilt = -0.14;
      break;
    case "berteriak":
    case "marah":
      rig.torsoLean = 0.08;
      rig.bodyY = Math.abs(sFast) * 1.5;
      rig.lShoulder = 1.35 + sFast * 0.15;
      rig.lElbow = -1.35;
      rig.rShoulder = 1.35 - sFast * 0.15;
      rig.rElbow = -1.35;
      break;
    case "tertawa":
      rig.bodyY = Math.abs(Math.sin(t * 9)) * 2.4;
      rig.headTilt = -0.14 + Math.sin(t * 9) * 0.06;
      rig.lShoulder = 0.55;
      rig.lElbow = -1.15;
      rig.rShoulder = 0.55;
      rig.rElbow = -1.15;
      break;
    case "lesu":
    case "menghela_napas":
    case "kelelahan":
      rig.view = pose === "kelelahan" ? "side" : "front";
      rig.torsoLean = 0.22;
      rig.headTilt = 0.26;
      rig.bodyY = -2 + Math.sin(t * 1.6) * 0.9;
      rig.lShoulder = 0.24;
      rig.rShoulder = 0.24;
      break;
    case "membungkuk":
      rig.view = "side";
      rig.torsoLean = 0.65;
      rig.headTilt = 0.22;
      rig.lShoulder = 0.45;
      rig.rShoulder = 0.45;
      break;
    case "berdoa":
    case "menadahkan_dua_tangan":
      rig.headTilt = 0.15;
      rig.lShoulder = 0.72;
      rig.lElbow = -1.22;
      rig.rShoulder = 0.72;
      rig.rElbow = -1.22;
      break;
    case "memanjat": {
      const alt = Math.sin(t * 5.2);
      rig.view = "side";
      rig.bodyY = 2 + Math.abs(alt) * 3;
      rig.lShoulder = 2.4 + alt * 0.45;
      rig.lElbow = -0.5;
      rig.rShoulder = 2.4 - alt * 0.45;
      rig.rElbow = -0.5;
      rig.lHip = -0.6 - alt * 0.35;
      rig.lKnee = 0.95;
      rig.rHip = -0.6 + alt * 0.35;
      rig.rKnee = 0.95;
      break;
    }
    case "mendorong_benda":
      rig.view = "side";
      rig.torsoLean = 0.36;
      rig.lShoulder = 1.48;
      rig.rShoulder = 1.48;
      rig.lHip = -0.35 + Math.sin(t * 3.5) * 0.15;
      rig.rHip = 0.35 - Math.sin(t * 3.5) * 0.15;
      rig.prop = "heavy_crate";
      break;
    case "menarik_tali":
      rig.view = "side";
      rig.torsoLean = -0.24;
      rig.lShoulder = 1.38;
      rig.lElbow = -0.3 + Math.sin(t * 4) * 0.15;
      rig.rShoulder = 1.28;
      rig.rElbow = -0.35 + Math.sin(t * 4) * 0.15;
      rig.lHip = -0.25;
      rig.rHip = 0.35;
      rig.prop = "rope";
      break;
    case "memukul_palu": {
      const swing = Math.sin(t * 5.2);
      rig.view = "side";
      rig.torsoLean = 0.16 + swing * 0.08;
      rig.rShoulder = 1.55 + swing * 0.72;
      rig.rElbow = -0.4;
      rig.lShoulder = 0.45;
      rig.prop = "hammer";
      break;
    }
    case "menggali_sekop": {
      const dig = Math.sin(t * 3.8);
      rig.view = "side";
      rig.torsoLean = 0.32 + dig * 0.14;
      rig.rShoulder = 0.85 + dig * 0.3;
      rig.rElbow = -0.5;
      rig.lShoulder = 1.05 + dig * 0.3;
      rig.lElbow = -0.4;
      rig.prop = "shovel";
      break;
    }
    case "menyapu": {
      const sw = Math.sin(t * 4.5);
      rig.view = "side";
      rig.torsoLean = 0.18;
      rig.rShoulder = 0.72 + sw * 0.32;
      rig.rElbow = -0.55;
      rig.lShoulder = 0.92 + sw * 0.25;
      rig.lElbow = -0.45;
      rig.prop = "broom";
      break;
    }
    case "angkat_barbel": {
      const lift = (Math.sin(t * 3.2) + 1) * 0.5;
      rig.lShoulder = 1.2 + lift * 1.45;
      rig.lElbow = -0.5 + (1 - lift) * 0.7;
      rig.rShoulder = 1.2 + lift * 1.45;
      rig.rElbow = -0.5 + (1 - lift) * 0.7;
      rig.prop = "barbell";
      break;
    }
    case "angkat_dumbbell":
      rig.lShoulder = 0.35;
      rig.lElbow = -1.4 - s1 * 0.5;
      rig.rShoulder = 0.35;
      rig.rElbow = -1.4 + s1 * 0.5;
      rig.prop = "dumbbell";
      break;
    case "membawa_kardus": {
      const sw = Math.sin(t * 4.6);
      rig.view = "side";
      rig.bodyY = Math.abs(sw) * 2;
      rig.lHip = -sw * 0.36;
      rig.rHip = sw * 0.36;
      rig.lShoulder = 0.95;
      rig.lElbow = -0.85;
      rig.rShoulder = 0.95;
      rig.rElbow = -0.85;
      rig.prop = "box";
      break;
    }
    case "membaca_buku":
      rig.view = "side";
      rig.headTilt = 0.3;
      rig.rShoulder = 0.78;
      rig.rElbow = -0.95;
      rig.lShoulder = 0.78;
      rig.lElbow = -0.95;
      rig.prop = "book";
      break;
    case "mencatat_papan":
      rig.view = "side";
      rig.headTilt = 0.25;
      rig.lShoulder = 0.85;
      rig.lElbow = -0.95;
      rig.rShoulder = 0.95 + Math.sin(t * 7) * 0.12;
      rig.rElbow = -1.1;
      rig.prop = "clipboard";
      break;
    case "minum_gelas":
      rig.view = "side";
      rig.headTilt = -0.18;
      rig.rShoulder = 0.95;
      rig.rElbow = -1.75;
      rig.prop = "cup";
      break;
    case "melempar_bola":
      rig.view = "side";
      rig.rShoulder = 2.0 + Math.sin(t * 4.8) * 0.55;
      rig.rElbow = -0.35;
      rig.prop = "ball";
      break;
    case "menendang_depan":
      rig.view = "side";
      rig.torsoLean = -0.12;
      rig.rHip = -0.95 - Math.abs(Math.sin(t * 4)) * 0.35;
      rig.rKnee = 0.12;
      rig.lShoulder = 0.55;
      rig.rShoulder = -0.45;
      break;
    case "meninju_bergantian": {
      const punch = Math.sin(t * 7.5);
      rig.view = "side";
      rig.torsoLean = 0.14;
      rig.rShoulder = 1.45;
      rig.rElbow = punch > 0 ? -0.1 : -1.5;
      rig.lShoulder = 1.45;
      rig.lElbow = punch <= 0 ? -0.1 : -1.5;
      break;
    }
    case "mengangguk_setuju":
      rig.headTilt = 0.08 + Math.sin(t * 5.2) * 0.16;
      rig.rShoulder = 0.72;
      rig.rElbow = -1.15;
      break;
    case "hormat":
      rig.rShoulder = 1.65;
      rig.rElbow = -2.05;
      rig.lShoulder = 0.12;
      break;
    case "acungkan_jempol":
      rig.rShoulder = 1.15;
      rig.rElbow = -0.85;
      rig.lShoulder = 0.25;
      break;
    case "melipat_tangan":
      rig.lShoulder = 0.55;
      rig.lElbow = -1.45;
      rig.rShoulder = 0.55;
      rig.rElbow = -1.45;
      break;
    case "tangan_di_dada":
      rig.rShoulder = 0.58;
      rig.rElbow = -1.65;
      rig.lShoulder = 0.22;
      break;
    case "tangan_di_telinga":
      rig.rShoulder = 1.35;
      rig.rElbow = -1.85;
      rig.headTilt = -0.12;
      break;
    case "tangan_di_atas_mata":
      rig.rShoulder = 1.55;
      rig.rElbow = -1.95;
      rig.headTilt = -0.05;
      break;
    case "telunjuk_di_mulut":
    case "berbisik":
      rig.rShoulder = 0.72;
      rig.rElbow = -1.78;
      rig.headTilt = 0.08;
      break;
    case "menyerahkan_kado":
      rig.view = "side";
      rig.rShoulder = 1.15;
      rig.rElbow = -0.45;
      rig.lShoulder = 1.15;
      rig.lElbow = -0.45;
      rig.prop = "gift";
      break;
    case "telunjuk_ke_atas":
      rig.rShoulder = 2.65 + sSlow * 0.06;
      rig.rElbow = -0.12;
      break;
    case "menjelaskan_dua_tangan":
      rig.lShoulder = 0.75 + Math.sin(t * 4.4) * 0.22;
      rig.lElbow = -0.85;
      rig.rShoulder = 0.75 + Math.cos(t * 4.4) * 0.22;
      rig.rElbow = -0.85;
      rig.headTilt = Math.sin(t * 2.8) * 0.06;
      break;
    case "pamer_otot":
      rig.lShoulder = 1.65;
      rig.lElbow = -1.65;
      rig.rShoulder = 1.65;
      rig.rElbow = -1.65;
      break;
    case "mengusap_keringat":
      rig.rShoulder = 1.45 + Math.sin(t * 4) * 0.14;
      rig.rElbow = -1.85;
      rig.headTilt = 0.12;
      break;
    case "menguap":
      rig.headTilt = -0.22;
      rig.rShoulder = 0.78;
      rig.rElbow = -1.75;
      rig.lShoulder = 2.2;
      break;
    case "gugup":
      rig.bodyY = Math.sin(t * 14) * 0.9;
      rig.lShoulder = 0.35;
      rig.lElbow = -1.25;
      rig.rShoulder = 0.35;
      rig.rElbow = -1.25;
      break;
    case "jongkok":
      rig.view = "side";
      rig.posture = "crouch";
      rig.bodyY = -17;
      rig.torsoLean = 0.24;
      rig.lShoulder = 0.65;
      rig.lElbow = -0.45;
      rig.rShoulder = 0.65;
      rig.rElbow = -0.45;
      break;
    case "berlutut_satu_kaki":
      rig.view = "side";
      rig.posture = "kneel";
      rig.bodyY = -14;
      rig.rShoulder = 1.05;
      rig.rElbow = -0.5;
      break;
    case "duduk":
    case "duduk_berpikir":
    case "duduk_sedih":
    case "tertidur_duduk":
      rig.view = "side";
      rig.posture = "sit";
      rig.bodyY = -13;
      if (pose === "duduk_berpikir") {
        rig.rShoulder = 0.72;
        rig.rElbow = -1.75;
        rig.headTilt = 0.14;
      } else if (pose === "duduk_sedih" || pose === "tertidur_duduk") {
        rig.torsoLean = 0.26;
        rig.headTilt = 0.36;
        rig.lShoulder = 0.6;
        rig.lElbow = -0.7;
      } else {
        rig.lShoulder = 0.45;
        rig.lElbow = -0.8;
      }
      break;
    case "duduk_laptop_samping":
      rig.view = "side";
      rig.posture = "sit";
      rig.bodyY = -13;
      rig.torsoLean = 0.1;
      rig.headTilt = 0.18;
      rig.rShoulder = 0.85;
      rig.rElbow = -0.85 + Math.sin(t * 10) * 0.08;
      rig.prop = "laptop";
      break;
    case "duduk_laptop_depan":
      rig.view = "front";
      rig.posture = "sit";
      rig.bodyY = -13;
      rig.lShoulder = 0.55;
      rig.lElbow = -0.95;
      rig.rShoulder = 0.55;
      rig.rElbow = -0.95;
      rig.prop = "laptop";
      break;
    case "tidur_kasur":
    case "berbaring_melamun":
      rig.view = "side";
      rig.posture = "lie";
      rig.bodyY = -28;
      rig.prop = "mattress";
      if (pose === "berbaring_melamun") {
        rig.rShoulder = 1.4;
        rig.rElbow = -1.8;
      }
      break;
    case "naik_sepeda":
      rig.view = "side";
      rig.posture = "sit";
      rig.bodyY = -11;
      rig.torsoLean = 0.2;
      rig.rShoulder = 1.05;
      rig.rElbow = -0.35;
      rig.lShoulder = 1.05;
      rig.lElbow = -0.35;
      rig.prop = "bike";
      break;
    case "tangan_belakang_punggung":
      rig.view = "side";
      rig.lShoulder = -0.35;
      rig.lElbow = -0.45;
      rig.rShoulder = -0.35;
      rig.rElbow = -0.45;
      break;
    case "menatap_langit":
      rig.view = "side";
      rig.headTilt = -0.42;
      rig.torsoLean = -0.08;
      break;
    case "tangan_di_saku":
      rig.lShoulder = 0.35;
      rig.lElbow = 0.75;
      rig.rShoulder = 0.35;
      rig.rElbow = 0.75;
      break;
    case "tangan_hati":
      rig.lShoulder = 0.95;
      rig.lElbow = -1.65;
      rig.rShoulder = 0.95;
      rig.rElbow = -1.65;
      rig.prop = "heart";
      break;
    case "memeluk_diri":
      rig.lShoulder = 0.65;
      rig.lElbow = -1.75;
      rig.rShoulder = 0.65;
      rig.rElbow = -1.75;
      break;
    case "kepanasan":
      rig.rShoulder = 1.35 + Math.sin(t * 9) * 0.24;
      rig.rElbow = -1.65;
      rig.headTilt = 0.1;
      break;
    case "tinju_tarik_bawah":
      rig.lShoulder = 0.95;
      rig.lElbow = 1.25;
      rig.rShoulder = 0.95;
      rig.rElbow = 1.25;
      break;
    case "memanggil_tangan":
      rig.rShoulder = 1.45;
      rig.rElbow = -0.95 + Math.sin(t * 6.5) * 0.45;
      break;
    case "menghitung_jari":
    case "tanda_ok":
    case "tanda_damai":
      rig.rShoulder = 1.15;
      rig.rElbow = -1.35;
      rig.lShoulder = 0.45;
      rig.lElbow = -0.7;
      break;
    case "mempersilakan":
      rig.view = "side";
      rig.rShoulder = 1.25;
      rig.rElbow = -0.15;
      rig.lShoulder = 0.35;
      break;
    case "melihat_jam":
      rig.lShoulder = 0.68;
      rig.lElbow = -1.45;
      rig.headTilt = 0.2;
      break;
    case "menghitung_uang":
      rig.lShoulder = 0.72;
      rig.lElbow = -1.15;
      rig.rShoulder = 0.72;
      rig.rElbow = -1.15 + Math.sin(t * 7) * 0.12;
      rig.prop = "money";
      break;
    case "main_gitar":
      rig.lShoulder = 0.85;
      rig.lElbow = -0.7;
      rig.rShoulder = 0.55;
      rig.rElbow = -1.1 + Math.sin(t * 8) * 0.15;
      rig.prop = "guitar";
      break;
    case "bernyanyi_mic":
      rig.rShoulder = 0.85;
      rig.rElbow = -1.65;
      rig.lShoulder = 1.2 + Math.sin(t * 3) * 0.2;
      rig.prop = "mic";
      break;
    case "memakai_kaca_pembesar":
      rig.rShoulder = 1.15;
      rig.rElbow = -1.45;
      rig.prop = "magnifier";
      break;
    case "membawa_payung":
      rig.view = "side";
      rig.rShoulder = 0.95;
      rig.rElbow = -1.35;
      rig.prop = "umbrella";
      break;
    case "menyorot_senter":
      rig.view = "side";
      rig.rShoulder = 1.35;
      rig.rElbow = -0.15;
      rig.prop = "flashlight";
      break;
    case "menyiram_tanaman":
      rig.view = "side";
      rig.torsoLean = 0.16;
      rig.rShoulder = 0.95;
      rig.rElbow = -0.35;
      rig.prop = "watering_can";
      break;
    case "memancing":
      rig.view = "side";
      rig.rShoulder = 0.95;
      rig.rElbow = -0.55;
      rig.prop = "fishing_rod";
      break;
    case "memasak_panci":
      rig.view = "side";
      rig.torsoLean = 0.14;
      rig.rShoulder = 0.85;
      rig.rElbow = -0.65;
      rig.prop = "pot";
      break;
    case "mengecat_roller":
      rig.view = "side";
      rig.rShoulder = 1.45 + Math.sin(t * 4) * 0.35;
      rig.rElbow = -0.35;
      rig.prop = "paint_roller";
      break;
    case "takbir_sholat":
      rig.lShoulder = 1.25;
      rig.lElbow = -1.75;
      rig.rShoulder = 1.25;
      rig.rElbow = -1.75;
      rig.prop = "prayer_wear";
      break;
    case "ruku_sholat":
      rig.view = "side";
      rig.posture = "ruku";
      rig.torsoLean = 1.42;
      rig.prop = "prayer_wear";
      break;
    case "sujud_sholat":
      rig.view = "side";
      rig.posture = "sujud";
      rig.bodyY = -26;
      rig.prop = "prayer_wear";
      break;
    case "duduk_tasyahud":
      rig.view = "side";
      rig.posture = "kneel";
      rig.bodyY = -18;
      rig.lShoulder = 0.45;
      rig.lElbow = -0.85;
      rig.rShoulder = 0.45;
      rig.rElbow = -0.85;
      rig.prop = "prayer_wear";
      break;
    case "duduk_bersila":
      rig.view = "front";
      rig.posture = "crossleg";
      rig.bodyY = -22;
      rig.lShoulder = 0.42;
      rig.lElbow = -0.82;
      rig.rShoulder = 0.42;
      rig.rElbow = -0.82;
      break;
  }

  // Universal organic secondary motion so all 110+ poses breathe smoothly and never look frozen/stiff
  const isPrayer = rig.posture === "sujud" || rig.posture === "ruku";
  if (!isPrayer && rig.posture !== "lie") {
    rig.lShoulder += breathLag * 0.028;
    rig.rShoulder += breathLag * 0.028;
    rig.lElbow += Math.sin(t * 2.15 - 0.95) * 0.028;
    rig.rElbow += Math.sin(t * 2.15 - 1.05) * 0.028;
    rig.headTilt += Math.sin(t * 1.45 - 0.5) * 0.022;
    if (pose !== "berlari" && pose !== "berjalan" && pose !== "berjalan_percaya_diri" && pose !== "berjalan_lesu") {
      rig.torsoLean += Math.sin(t * 1.25 - 0.35) * 0.014;
      rig.bodyY += breath * 0.55;
    }
  }

  return rig;
}

function drawArticulatedLimb(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  ex: number,
  ey: number,
  hx: number,
  hy: number,
  widthUpper: number,
  widthLower: number,
  color: string,
  outlineColor?: string,
  outlineWidth = 1.6
) {
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  const midX = (sx + ex) * 0.5;
  const midY = (sy + ey) * 0.5;
  const mid2X = (ex + hx) * 0.5;
  const mid2Y = (ey + hy) * 0.5;

  const tracePath = () => {
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(midX, midY);
    ctx.quadraticCurveTo(ex, ey, mid2X, mid2Y);
    ctx.lineTo(hx, hy);
  };

  if (outlineColor) {
    ctx.strokeStyle = outlineColor;
    ctx.lineWidth = widthUpper + outlineWidth;
    tracePath();
    ctx.stroke();
  }

  const grad = ctx.createLinearGradient(sx - widthUpper * 0.5, sy, hx + widthLower * 0.5, hy);
  grad.addColorStop(0, shadeHex(color, 0.12));
  grad.addColorStop(0.55, color);
  grad.addColorStop(1, shadeHex(color, -0.14));

  ctx.strokeStyle = grad;
  ctx.lineWidth = widthUpper;
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.lineTo(ex, ey);
  ctx.stroke();

  ctx.lineWidth = widthLower;
  ctx.beginPath();
  ctx.moveTo(ex, ey);
  ctx.lineTo(hx, hy);
  ctx.stroke();

  // Subtle top highlight sheen along upper limb for studio volume
  ctx.strokeStyle = "rgba(255, 255, 255, 0.16)";
  ctx.lineWidth = Math.max(1, widthUpper * 0.24);
  ctx.beginPath();
  ctx.moveTo(sx - widthUpper * 0.14, sy);
  ctx.quadraticCurveTo(ex - widthUpper * 0.1, ey, hx - widthLower * 0.08, hy);
  ctx.stroke();

  ctx.restore();
}

function drawHandMitten(
  ctx: CanvasRenderingContext2D,
  ex: number,
  ey: number,
  hx: number,
  hy: number,
  radius: number,
  color: string,
  outlineColor?: string
) {
  const ang = Math.atan2(hy - ey, hx - ex);
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(ang);
  const grad = ctx.createRadialGradient(-radius * 0.25, -radius * 0.25, radius * 0.1, 0, 0, radius * 1.3);
  grad.addColorStop(0, shadeHex(color, 0.18));
  grad.addColorStop(1, shadeHex(color, -0.16));
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(radius * 0.18, 0, radius * 1.12, radius * 0.88, 0, 0, Math.PI * 2);
  ctx.fill();
  // Subtle thumb curve
  ctx.beginPath();
  ctx.ellipse(-radius * 0.05, -radius * 0.65, radius * 0.56, radius * 0.36, -0.35, 0, Math.PI * 2);
  ctx.fill();
  if (outlineColor) {
    ctx.strokeStyle = outlineColor;
    ctx.lineWidth = Math.max(0.8, radius * 0.24);
    ctx.beginPath();
    ctx.ellipse(radius * 0.18, 0, radius * 1.12, radius * 0.88, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawShoe(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
  outlineColor: string,
  isSide: boolean
) {
  ctx.save();
  const grad = ctx.createLinearGradient(x, y, x, y + h);
  grad.addColorStop(0, shadeHex(color, 0.16));
  grad.addColorStop(1, shadeHex(color, -0.22));
  ctx.fillStyle = grad;
  ctx.strokeStyle = outlineColor;
  ctx.lineWidth = Math.max(0.9, h * 0.22);

  // Curved sneaker/shoe silhouette
  ctx.beginPath();
  if (isSide) {
    ctx.moveTo(x, y + h * 0.15);
    ctx.quadraticCurveTo(x + w * 0.45, y - h * 0.15, x + w * 0.85, y + h * 0.35);
    ctx.quadraticCurveTo(x + w * 1.05, y + h * 0.55, x + w, y + h);
    ctx.lineTo(x, y + h);
    ctx.closePath();
  } else {
    drawRoundedShape(ctx, x, y, w, h, h * 0.48);
  }
  ctx.fill();
  ctx.stroke();

  // Crisp contrast rubber sole strip
  ctx.fillStyle = shadeHex(color, 0.65);
  drawRoundedShape(ctx, x + 0.5, y + h * 0.72, w - 1, h * 0.28, h * 0.18);
  ctx.fill();
  ctx.restore();
}

function drawTaperedTorso(
  ctx: CanvasRenderingContext2D,
  shoulderY: number,
  topHalfW: number,
  botHalfW: number,
  torsoH: number,
  primary: string,
  outline: string,
  u: number
) {
  const waistHalfW = Math.min(topHalfW, botHalfW) * 0.94;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-topHalfW * 0.82, shoulderY);
  ctx.quadraticCurveTo(0, shoulderY - 3.6 * u, topHalfW * 0.82, shoulderY);
  ctx.quadraticCurveTo(topHalfW * 1.06, shoulderY + 3 * u, topHalfW * 0.98, shoulderY + 8.5 * u);
  ctx.quadraticCurveTo(waistHalfW, shoulderY + torsoH * 0.58, botHalfW, shoulderY + torsoH - 3.5 * u);
  ctx.quadraticCurveTo(botHalfW, shoulderY + torsoH + 1 * u, botHalfW * 0.72, shoulderY + torsoH + 1 * u);
  ctx.quadraticCurveTo(0, shoulderY + torsoH + 2.8 * u, -botHalfW * 0.72, shoulderY + torsoH + 1 * u);
  ctx.quadraticCurveTo(-botHalfW, shoulderY + torsoH + 1 * u, -botHalfW, shoulderY + torsoH - 3.5 * u);
  ctx.quadraticCurveTo(-waistHalfW, shoulderY + torsoH * 0.58, -topHalfW * 0.98, shoulderY + 8.5 * u);
  ctx.quadraticCurveTo(-topHalfW * 1.06, shoulderY + 3 * u, -topHalfW * 0.82, shoulderY);
  ctx.closePath();

  const grad = ctx.createLinearGradient(-topHalfW, shoulderY, topHalfW, shoulderY + torsoH);
  grad.addColorStop(0, shadeHex(primary, 0.2));
  grad.addColorStop(0.45, primary);
  grad.addColorStop(1, shadeHex(primary, -0.22));
  ctx.fillStyle = grad;
  ctx.fill();

  // Soft inner rim highlight on left-top shoulder
  ctx.strokeStyle = "rgba(255, 255, 255, 0.22)";
  ctx.lineWidth = 1.6 * u;
  ctx.stroke();

  ctx.strokeStyle = outline;
  ctx.lineWidth = 1.45 * u;
  ctx.stroke();
  ctx.restore();
}

function drawCapsule(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  width: number,
  color: string,
  outlineColor?: string
) {
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  if (outlineColor) {
    ctx.strokeStyle = outlineColor;
    ctx.lineWidth = width + 2.2;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.restore();
}

function drawRoundedShape(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function solveTwoBoneFront(
  sx: number,
  sy: number,
  sideSign: -1 | 1,
  shoulderAngle: number,
  elbowAngle: number,
  len1: number,
  len2: number
) {
  const a1 = sideSign * shoulderAngle;
  const ex = sx + Math.sin(a1) * len1;
  const ey = sy + Math.cos(a1) * len1;
  const a2 = a1 + sideSign * elbowAngle;
  const hx = ex + Math.sin(a2) * len2;
  const hy = ey + Math.cos(a2) * len2;
  return { ex, ey, hx, hy };
}

function solveTwoBoneSide(
  sx: number,
  sy: number,
  shoulderAngle: number,
  elbowAngle: number,
  len1: number,
  len2: number
) {
  // In side view (facing +X right): 0 = down, + = forward (+X), - = back (-X)
  const ex = sx + Math.sin(shoulderAngle) * len1;
  const ey = sy + Math.cos(shoulderAngle) * len1;
  const a2 = shoulderAngle - elbowAngle; // negative elbow bends forearm forward/up
  const hx = ex + Math.sin(a2) * len2;
  const hy = ey + Math.cos(a2) * len2;
  return { ex, ey, hx, hy };
}

function drawProp(
  ctx: CanvasRenderingContext2D,
  prop: PropType,
  hx: number,
  hy: number,
  u: number,
  t: number,
  isSide: boolean
) {
  if (prop === "none" || prop === "prayer_wear") return;
  ctx.save();
  if (prop === "phone") {
    ctx.translate(hx, hy - 3 * u);
    ctx.fillStyle = "#0F172A";
    drawRoundedShape(ctx, -3.5 * u, -6 * u, 7 * u, 11 * u, 1.5 * u);
    ctx.fill();
    const glow = ctx.createRadialGradient(0, 0, 1, 0, 0, 11 * u);
    glow.addColorStop(0, "rgba(56, 189, 248, 0.7)");
    glow.addColorStop(1, "rgba(56, 189, 248, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 11 * u, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#BAE6FD";
    ctx.fillRect(-2.4 * u, -4.5 * u, 4.8 * u, 8 * u);
  } else if (prop === "laptop") {
    ctx.translate(hx + (isSide ? 5 * u : 0), hy - 2 * u);
    ctx.fillStyle = "#475569";
    drawRoundedShape(ctx, -10 * u, 0, 20 * u, 2.5 * u, 1 * u);
    ctx.fill();
    ctx.fillStyle = "#0F172A";
    if (isSide) {
      ctx.beginPath();
      ctx.moveTo(4 * u, 0);
      ctx.lineTo(10 * u, -13 * u);
      ctx.lineTo(12 * u, -12.5 * u);
      ctx.lineTo(6 * u, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "rgba(186, 230, 253, 0.7)";
      ctx.beginPath();
      ctx.arc(5 * u, -7 * u, 7 * u, 0, Math.PI * 2);
      ctx.fill();
    } else {
      drawRoundedShape(ctx, -11 * u, -14 * u, 22 * u, 14 * u, 2 * u);
      ctx.fillStyle = "#CBD5E1";
      ctx.fill();
      ctx.strokeStyle = "#334155";
      ctx.lineWidth = 1.2 * u;
      ctx.stroke();
    }
  } else if (prop === "book") {
    ctx.translate(hx + 3 * u, hy - 3 * u);
    ctx.rotate(-0.2);
    ctx.fillStyle = "#FFF7ED";
    drawRoundedShape(ctx, -8 * u, -6 * u, 16 * u, 11 * u, 1.5 * u);
    ctx.fill();
    ctx.strokeStyle = "#78350F";
    ctx.lineWidth = 1.6 * u;
    ctx.stroke();
    const g = ctx.createRadialGradient(0, -1 * u, 1, 0, -1 * u, 12 * u);
    g.addColorStop(0, "rgba(253, 224, 71, 0.55)");
    g.addColorStop(1, "rgba(253, 224, 71, 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, -1 * u, 12 * u, 0, Math.PI * 2);
    ctx.fill();
  } else if (prop === "clipboard") {
    ctx.translate(hx + 3 * u, hy - 2 * u);
    ctx.fillStyle = "#B45309";
    drawRoundedShape(ctx, -6 * u, -8 * u, 12 * u, 16 * u, 1.5 * u);
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(-4.5 * u, -5.5 * u, 9 * u, 12 * u);
  } else if (prop === "cup") {
    ctx.translate(hx + 2 * u, hy - 1 * u);
    ctx.fillStyle = "#38BDF8";
    drawRoundedShape(ctx, -3.5 * u, -5 * u, 7 * u, 9 * u, 1.2 * u);
    ctx.fill();
    ctx.strokeStyle = "#E0F2FE";
    ctx.lineWidth = 1.2 * u;
    ctx.stroke();
  } else if (prop === "box") {
    ctx.translate(hx + 4 * u, hy - 4 * u);
    ctx.fillStyle = "#D4A373";
    drawRoundedShape(ctx, -9 * u, -9 * u, 18 * u, 17 * u, 2 * u);
    ctx.fill();
    ctx.strokeStyle = "#9C6644";
    ctx.lineWidth = 1.4 * u;
    ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,0.22)";
    ctx.fillRect(-3 * u, -9 * u, 6 * u, 5 * u);
  } else if (prop === "gift") {
    ctx.translate(hx + 5 * u, hy - 4 * u);
    ctx.fillStyle = "#EF4444";
    drawRoundedShape(ctx, -8 * u, -8 * u, 16 * u, 15 * u, 2 * u);
    ctx.fill();
    ctx.fillStyle = "#FACC15";
    ctx.fillRect(-2 * u, -8 * u, 4 * u, 15 * u);
    ctx.fillRect(-8 * u, -2 * u, 16 * u, 4 * u);
  } else if (prop === "hammer") {
    ctx.translate(hx, hy);
    ctx.rotate(0.55 + Math.sin(t * 5.2) * 0.45);
    ctx.fillStyle = "#92400E";
    ctx.fillRect(-1.5 * u, -22 * u, 3 * u, 24 * u);
    ctx.fillStyle = "#94A3B8";
    drawRoundedShape(ctx, -7 * u, -26 * u, 14 * u, 6 * u, 1.2 * u);
    ctx.fill();
  } else if (prop === "shovel") {
    ctx.translate(hx, hy);
    ctx.rotate(0.28);
    ctx.fillStyle = "#92400E";
    ctx.fillRect(-1.4 * u, -16 * u, 2.8 * u, 42 * u);
    ctx.fillStyle = "#64748B";
    ctx.beginPath();
    ctx.moveTo(-4.5 * u, 24 * u);
    ctx.lineTo(4.5 * u, 24 * u);
    ctx.lineTo(0, 34 * u);
    ctx.closePath();
    ctx.fill();
  } else if (prop === "broom") {
    ctx.translate(hx, hy);
    ctx.rotate(0.22 + Math.sin(t * 4.5) * 0.16);
    ctx.fillStyle = "#B45309";
    ctx.fillRect(-1.2 * u, -20 * u, 2.4 * u, 44 * u);
    ctx.fillStyle = "#F59E0B";
    ctx.beginPath();
    ctx.moveTo(-6 * u, 24 * u);
    ctx.lineTo(6 * u, 24 * u);
    ctx.lineTo(8 * u, 34 * u);
    ctx.lineTo(-8 * u, 34 * u);
    ctx.closePath();
    ctx.fill();
  } else if (prop === "barbell") {
    ctx.translate(0, hy - 2 * u);
    ctx.fillStyle = "#CBD5E1";
    ctx.fillRect(-36 * u, -1.8 * u, 72 * u, 3.6 * u);
    ctx.fillStyle = "#EF4444";
    drawRoundedShape(ctx, -38 * u, -9 * u, 6 * u, 18 * u, 2 * u);
    ctx.fill();
    drawRoundedShape(ctx, 32 * u, -9 * u, 6 * u, 18 * u, 2 * u);
    ctx.fill();
    ctx.fillStyle = "#1E293B";
    drawRoundedShape(ctx, -32 * u, -7 * u, 4 * u, 14 * u, 1.5 * u);
    ctx.fill();
    drawRoundedShape(ctx, 28 * u, -7 * u, 4 * u, 14 * u, 1.5 * u);
    ctx.fill();
  } else if (prop === "dumbbell") {
    ctx.translate(hx, hy);
    ctx.fillStyle = "#334155";
    ctx.fillRect(-6 * u, -1.5 * u, 12 * u, 3 * u);
    ctx.fillStyle = "#0F172A";
    ctx.fillRect(-8 * u, -4 * u, 3 * u, 8 * u);
    ctx.fillRect(5 * u, -4 * u, 3 * u, 8 * u);
  } else if (prop === "rope") {
    ctx.strokeStyle = "#D97706";
    ctx.lineWidth = 3 * u;
    ctx.beginPath();
    ctx.moveTo(hx - 4 * u, hy);
    ctx.lineTo(hx + 60 * u, hy - 2 * u);
    ctx.stroke();
  } else if (prop === "heavy_crate") {
    ctx.fillStyle = "#92400E";
    drawRoundedShape(ctx, hx + 2 * u, -42 * u, 32 * u, 42 * u, 3 * u);
    ctx.fill();
    ctx.strokeStyle = "#F59E0B";
    ctx.lineWidth = 2 * u;
    ctx.strokeRect(hx + 6 * u, -38 * u, 24 * u, 34 * u);
  } else if (prop === "ball") {
    ctx.translate(hx + 6 * u, hy - 6 * u);
    ctx.fillStyle = "#F97316";
    ctx.beginPath();
    ctx.arc(0, 0, 7 * u, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#FFFFFF";
    ctx.lineWidth = 1.4 * u;
    ctx.stroke();
  } else if (prop === "guitar") {
    ctx.translate(-2 * u, hy - 4 * u);
    ctx.rotate(-0.45);
    ctx.fillStyle = "#B45309";
    ctx.beginPath();
    ctx.ellipse(0, 0, 12 * u, 9 * u, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#78350F";
    ctx.fillRect(10 * u, -2 * u, 22 * u, 4 * u);
    ctx.fillStyle = "#451A03";
    ctx.beginPath();
    ctx.arc(-2 * u, 0, 3.5 * u, 0, Math.PI * 2);
    ctx.fill();
  } else if (prop === "mic") {
    ctx.translate(hx, hy - 4 * u);
    ctx.fillStyle = "#334155";
    ctx.fillRect(-1.5 * u, 0, 3 * u, 9 * u);
    ctx.fillStyle = "#94A3B8";
    ctx.beginPath();
    ctx.arc(0, -2 * u, 4 * u, 0, Math.PI * 2);
    ctx.fill();
  } else if (prop === "magnifier") {
    ctx.translate(hx + 5 * u, hy - 4 * u);
    ctx.strokeStyle = "#94A3B8";
    ctx.lineWidth = 2.6 * u;
    ctx.beginPath();
    ctx.arc(0, 0, 7 * u, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "rgba(186, 230, 253, 0.35)";
    ctx.fill();
    ctx.strokeStyle = "#475569";
    ctx.beginPath();
    ctx.moveTo(5 * u, 5 * u);
    ctx.lineTo(12 * u, 12 * u);
    ctx.stroke();
  } else if (prop === "umbrella") {
    ctx.translate(hx + 2 * u, hy);
    ctx.strokeStyle = "#CBD5E1";
    ctx.lineWidth = 2 * u;
    ctx.beginPath();
    ctx.moveTo(0, 4 * u);
    ctx.lineTo(0, -34 * u);
    ctx.stroke();
    ctx.fillStyle = "#EF4444";
    ctx.beginPath();
    ctx.arc(0, -28 * u, 26 * u, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
  } else if (prop === "flashlight") {
    ctx.translate(hx + 2 * u, hy);
    ctx.fillStyle = "#334155";
    ctx.fillRect(-4 * u, -2.5 * u, 11 * u, 5 * u);
    const beam = ctx.createLinearGradient(7 * u, 0, 48 * u, 0);
    beam.addColorStop(0, "rgba(253, 224, 71, 0.65)");
    beam.addColorStop(1, "rgba(253, 224, 71, 0)");
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(7 * u, -2.5 * u);
    ctx.lineTo(48 * u, -14 * u);
    ctx.lineTo(48 * u, 14 * u);
    ctx.lineTo(7 * u, 2.5 * u);
    ctx.closePath();
    ctx.fill();
  } else if (prop === "watering_can") {
    ctx.translate(hx + 7 * u, hy + 2 * u);
    ctx.fillStyle = "#38BDF8";
    drawRoundedShape(ctx, -6 * u, -5 * u, 12 * u, 10 * u, 2 * u);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(6 * u, -2 * u);
    ctx.lineTo(15 * u, -8 * u);
    ctx.lineTo(16 * u, -5 * u);
    ctx.lineTo(6 * u, 2 * u);
    ctx.closePath();
    ctx.fill();
  } else if (prop === "fishing_rod") {
    ctx.strokeStyle = "#B45309";
    ctx.lineWidth = 2 * u;
    ctx.beginPath();
    ctx.moveTo(hx - 2 * u, hy + 2 * u);
    ctx.lineTo(hx + 40 * u, hy - 34 * u);
    ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,0.6)";
    ctx.lineWidth = 1 * u;
    ctx.beginPath();
    ctx.moveTo(hx + 40 * u, hy - 34 * u);
    ctx.lineTo(hx + 40 * u, -2 * u);
    ctx.stroke();
  } else if (prop === "paint_roller") {
    ctx.translate(hx + 4 * u, hy - 8 * u);
    ctx.strokeStyle = "#CBD5E1";
    ctx.lineWidth = 2 * u;
    ctx.beginPath();
    ctx.moveTo(-4 * u, 8 * u);
    ctx.lineTo(0, -10 * u);
    ctx.stroke();
    ctx.fillStyle = "#FACC15";
    drawRoundedShape(ctx, -8 * u, -14 * u, 16 * u, 6 * u, 2 * u);
    ctx.fill();
  } else if (prop === "pot") {
    ctx.translate(hx + 8 * u, hy);
    ctx.fillStyle = "#64748B";
    drawRoundedShape(ctx, -8 * u, -5 * u, 16 * u, 11 * u, 2 * u);
    ctx.fill();
    ctx.fillStyle = "#1E293B";
    ctx.fillRect(-14 * u, -4 * u, 6 * u, 2.5 * u);
  } else if (prop === "money") {
    ctx.translate(hx, hy - 3 * u);
    for (let i = -1; i <= 1; i++) {
      ctx.save();
      ctx.rotate(i * 0.28);
      ctx.fillStyle = "#22C55E";
      drawRoundedShape(ctx, -4 * u, -8 * u, 8 * u, 12 * u, 1 * u);
      ctx.fill();
      ctx.strokeStyle = "#14532D";
      ctx.lineWidth = 1 * u;
      ctx.stroke();
      ctx.restore();
    }
  } else if (prop === "heart") {
    ctx.translate(0, hy - 8 * u);
    ctx.fillStyle = "#F43F5E";
    ctx.beginPath();
    ctx.arc(-4 * u, 0, 4.5 * u, Math.PI, 0);
    ctx.arc(4 * u, 0, 4.5 * u, Math.PI, 0);
    ctx.lineTo(0, 10 * u);
    ctx.closePath();
    ctx.fill();
  } else if (prop === "camera") {
    ctx.translate(hx + 4 * u, hy - 2 * u);
    ctx.fillStyle = "#1E293B";
    drawRoundedShape(ctx, -6 * u, -5 * u, 12 * u, 9 * u, 2 * u);
    ctx.fill();
    ctx.fillStyle = "#38BDF8";
    ctx.beginPath();
    ctx.arc(2 * u, -0.5 * u, 3 * u, 0, Math.PI * 2);
    ctx.fill();
  } else if (prop === "mattress") {
    ctx.fillStyle = "#E2E8F0";
    drawRoundedShape(ctx, -42 * u, -8 * u, 84 * u, 8 * u, 3 * u);
    ctx.fill();
    ctx.fillStyle = "#38BDF8";
    drawRoundedShape(ctx, -40 * u, -13 * u, 16 * u, 6 * u, 2.5 * u);
    ctx.fill();
  } else if (prop === "bike") {
    ctx.strokeStyle = "#94A3B8";
    ctx.lineWidth = 2.6 * u;
    ctx.beginPath();
    ctx.arc(-20 * u, -12 * u, 11 * u, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(20 * u, -12 * u, 11 * u, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = "#F97316";
    ctx.beginPath();
    ctx.moveTo(-20 * u, -12 * u);
    ctx.lineTo(-4 * u, -24 * u);
    ctx.lineTo(14 * u, -24 * u);
    ctx.lineTo(20 * u, -12 * u);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Draws a strictly FACELESS stylized 2D character centered around (cx, baseY)
 * supporting 110+ expressive poses across front & side profiles plus animated props.
 * Zero eyes, eyebrows, nose, or mouth are ever drawn.
 */
export function drawFacelessCharacter(
  ctx: CanvasRenderingContext2D,
  cx: number,
  baseY: number,
  height: number,
  t: number,
  character: CharacterPreset,
  options: DrawCharacterOptions = {}
) {
  const pose = normalizePoseId(options.pose || "melambai");
  const facing = options.facing || 1;
  const u = Math.max(24, height) / 100;
  const arch = character.archetype;

  const rig = evaluatePoseRig(pose, t);
  const isPrayerWear = rig.prop === "prayer_wear";

  const primary = isPrayerWear
    ? arch.startsWith("cewek")
      ? "#F8FAFC"
      : "#F8FAFC"
    : character.primaryColor || "#2AA89B";
  const secondary = isPrayerWear ? "#E2E8F0" : character.secondaryColor || "#2C4875";
  const skin = character.skinColor || "#F1C7A5";
  const hairCol = isPrayerWear && arch.startsWith("cewek") ? "#F8FAFC" : character.hairOrHeadwearColor || "#1E1B18";

  ctx.save();
  ctx.translate(cx, baseY);
  ctx.scale(facing, 1);

  // Soft floor contact shadow (scales dynamically with jump height)
  const liftFactor = Math.max(0.45, 1 - Math.max(0, rig.bodyY) * 0.028);
  const shadowRx = (rig.posture === "lie" || rig.posture === "sujud" ? 36 * u : 21 * u) * liftFactor;
  const shadowRy = 4.4 * u * liftFactor;
  ctx.save();
  const shadowGrad = ctx.createRadialGradient(0, 0, 1, 0, 0, shadowRx);
  shadowGrad.addColorStop(0, `rgba(10, 15, 28, ${(0.3 * liftFactor).toFixed(2)})`);
  shadowGrad.addColorStop(0.65, `rgba(10, 15, 28, ${(0.12 * liftFactor).toFixed(2)})`);
  shadowGrad.addColorStop(1, "rgba(10, 15, 28, 0)");
  ctx.fillStyle = shadowGrad;
  ctx.beginPath();
  ctx.ellipse(0, 0, shadowRx, shadowRy, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  if (rig.prop === "mattress" || rig.prop === "bike") {
    drawProp(ctx, rig.prop, 0, 0, u, t, true);
  }

  // STICK MAN KURUS
  if (arch === "stick_kurus") {
    const strokeCol = primary || "#1E293B";
    if (rig.posture === "lie") {
      ctx.save();
      ctx.translate(0, -13 * u);
      ctx.rotate(-Math.PI / 2);
      drawCapsule(ctx, 0, -18 * u, 0, 14 * u, 3.5 * u, strokeCol);
      drawCapsule(ctx, 0, 14 * u, -4 * u, 38 * u, 3.2 * u, strokeCol);
      drawCapsule(ctx, 0, 14 * u, 4 * u, 38 * u, 3.2 * u, strokeCol);
      ctx.fillStyle = skin || "#F8FAFC";
      ctx.strokeStyle = strokeCol;
      ctx.lineWidth = 3 * u;
      ctx.beginPath();
      ctx.arc(0, -29 * u, 11.5 * u, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      ctx.restore();
      return;
    }

    const hipY = -34 * u - rig.bodyY * u;
    const shoulderY = hipY - 29 * u;
    const headY = shoulderY - 15 * u;

    if (rig.view === "side") {
      const lLeg = solveTwoBoneSide(0, hipY, rig.lHip, rig.lKnee, 17 * u, 16 * u);
      const rLeg = solveTwoBoneSide(0, hipY, rig.rHip, rig.rKnee, 17 * u, 16 * u);
      drawCapsule(ctx, 0, hipY, lLeg.ex, lLeg.ey, 3.2 * u, strokeCol);
      drawCapsule(ctx, lLeg.ex, lLeg.ey, lLeg.hx, lLeg.hy, 3.1 * u, strokeCol);
      drawCapsule(ctx, 0, hipY, rLeg.ex, rLeg.ey, 3.2 * u, strokeCol);
      drawCapsule(ctx, rLeg.ex, rLeg.ey, rLeg.hx, rLeg.hy, 3.1 * u, strokeCol);

      ctx.save();
      ctx.translate(0, hipY);
      ctx.rotate(rig.torsoLean);
      drawCapsule(ctx, 0, 0, 0, -29 * u, 3.5 * u, strokeCol);
      const lArm = solveTwoBoneSide(0, -27 * u, rig.lShoulder, rig.lElbow, 12 * u, 12 * u);
      const rArm = solveTwoBoneSide(0, -27 * u, rig.rShoulder, rig.rElbow, 12 * u, 12 * u);
      drawCapsule(ctx, 0, -27 * u, lArm.ex, lArm.ey, 3 * u, strokeCol);
      drawCapsule(ctx, lArm.ex, lArm.ey, lArm.hx, lArm.hy, 2.8 * u, strokeCol);
      drawCapsule(ctx, 0, -27 * u, rArm.ex, rArm.ey, 3 * u, strokeCol);
      drawCapsule(ctx, rArm.ex, rArm.ey, rArm.hx, rArm.hy, 2.8 * u, strokeCol);
      if (rig.prop !== "mattress" && rig.prop !== "bike") {
        drawProp(ctx, rig.prop, rArm.hx, rArm.hy, u, t, true);
      }
      ctx.save();
      ctx.translate(0, -42 * u);
      ctx.rotate(rig.headTilt);
      ctx.fillStyle = skin || "#F8FAFC";
      ctx.strokeStyle = strokeCol;
      ctx.lineWidth = 3.2 * u;
      ctx.beginPath();
      ctx.arc(0, 0, 12 * u, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      ctx.restore();
    } else {
      const lLeg = solveTwoBoneFront(-4 * u, hipY, -1, rig.lHip, rig.lKnee, 17 * u, 16 * u);
      const rLeg = solveTwoBoneFront(4 * u, hipY, 1, rig.rHip, rig.rKnee, 17 * u, 16 * u);
      drawCapsule(ctx, -4 * u, hipY, lLeg.ex, lLeg.ey, 3.2 * u, strokeCol);
      drawCapsule(ctx, lLeg.ex, lLeg.ey, lLeg.hx, lLeg.hy, 3.1 * u, strokeCol);
      drawCapsule(ctx, 4 * u, hipY, rLeg.ex, rLeg.ey, 3.2 * u, strokeCol);
      drawCapsule(ctx, rLeg.ex, rLeg.ey, rLeg.hx, rLeg.hy, 3.1 * u, strokeCol);
      drawCapsule(ctx, 0, hipY, 0, shoulderY, 3.5 * u, strokeCol);

      const lArm = solveTwoBoneFront(-2 * u, shoulderY + 2 * u, -1, rig.lShoulder, rig.lElbow, 12 * u, 12 * u);
      const rArm = solveTwoBoneFront(2 * u, shoulderY + 2 * u, 1, rig.rShoulder, rig.rElbow, 12 * u, 12 * u);
      drawCapsule(ctx, -2 * u, shoulderY + 2 * u, lArm.ex, lArm.ey, 3 * u, strokeCol);
      drawCapsule(ctx, lArm.ex, lArm.ey, lArm.hx, lArm.hy, 2.8 * u, strokeCol);
      drawCapsule(ctx, 2 * u, shoulderY + 2 * u, rArm.ex, rArm.ey, 3 * u, strokeCol);
      drawCapsule(ctx, rArm.ex, rArm.ey, rArm.hx, rArm.hy, 2.8 * u, strokeCol);
      if (rig.prop !== "mattress" && rig.prop !== "bike") {
        drawProp(ctx, rig.prop, rArm.hx, rArm.hy, u, t, false);
      }
      ctx.save();
      ctx.translate(0, headY);
      ctx.rotate(rig.headTilt);
      ctx.fillStyle = skin || "#F8FAFC";
      ctx.strokeStyle = strokeCol;
      ctx.lineWidth = 3.2 * u;
      ctx.beginPath();
      ctx.arc(0, 0, 12 * u, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
    return;
  }

  // STICK MAN BERISI & STICK MAN SAMPING
  if (arch === "stick_berisi" || arch === "stick_samping") {
    const isSamping = arch === "stick_samping";
    const bodyCol = primary || "#EA580C";
    const strokeCol = isSamping ? bodyCol : secondary || "#1E293B";
    const farCol = shadeHex(strokeCol, -0.2);
    const hipY = -31 * u - rig.bodyY * u;

    if (rig.posture === "lie") {
      ctx.save();
      ctx.translate(0, -14 * u);
      ctx.rotate(-Math.PI / 2);
      const tGrad = ctx.createLinearGradient(-13 * u, -18 * u, 13 * u, 16 * u);
      tGrad.addColorStop(0, shadeHex(bodyCol, 0.18));
      tGrad.addColorStop(1, shadeHex(bodyCol, -0.18));
      ctx.fillStyle = tGrad;
      drawRoundedShape(ctx, -13 * u, -18 * u, 26 * u, 34 * u, 12 * u);
      ctx.fill();
      ctx.fillStyle = isSamping ? bodyCol : skin || "#F8FAFC";
      ctx.beginPath();
      ctx.arc(0, -29 * u, 12.5 * u, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.restore();
      return;
    }

    const legW = 5.4 * u;
    if (rig.view === "side" || isSamping) {
      const lLeg = solveTwoBoneSide(-2 * u, hipY, rig.lHip, rig.lKnee, 15 * u, 15 * u);
      const rLeg = solveTwoBoneSide(3 * u, hipY, rig.rHip, rig.rKnee, 15 * u, 15 * u);
      drawArticulatedLimb(ctx, -2 * u, hipY, lLeg.ex, lLeg.ey, lLeg.hx, lLeg.hy, legW, legW * 0.88, farCol);
      drawArticulatedLimb(ctx, 3 * u, hipY, rLeg.ex, rLeg.ey, rLeg.hx, rLeg.hy, legW, legW * 0.88, strokeCol);
    } else {
      const lLeg = solveTwoBoneFront(-7 * u, hipY, -1, rig.lHip, rig.lKnee, 15 * u, 15 * u);
      const rLeg = solveTwoBoneFront(7 * u, hipY, 1, rig.rHip, rig.rKnee, 15 * u, 15 * u);
      drawArticulatedLimb(ctx, -7 * u, hipY, lLeg.ex, lLeg.ey, lLeg.hx, lLeg.hy, legW, legW * 0.88, strokeCol);
      drawArticulatedLimb(ctx, 7 * u, hipY, rLeg.ex, rLeg.ey, rLeg.hx, rLeg.hy, legW, legW * 0.88, strokeCol);
    }

    ctx.save();
    ctx.translate(rig.weightShift * 0.45 * u, hipY);
    ctx.rotate(rig.torsoLean);

    if (isSamping) {
      const packGrad = ctx.createLinearGradient(-17 * u, -30 * u, -7 * u, -7 * u);
      packGrad.addColorStop(0, shadeHex(secondary || "#B45309", 0.16));
      packGrad.addColorStop(1, shadeHex(secondary || "#B45309", -0.22));
      ctx.fillStyle = packGrad;
      drawRoundedShape(ctx, -17 * u, -30 * u, 10.5 * u, 23 * u, 4.5 * u);
      ctx.fill();
    }

    const bodyGrad = ctx.createLinearGradient(
      isSamping ? -9 * u : -15 * u,
      -34 * u,
      isSamping ? 9 * u : 15 * u,
      2 * u
    );
    bodyGrad.addColorStop(0, shadeHex(bodyCol, 0.2));
    bodyGrad.addColorStop(0.5, bodyCol);
    bodyGrad.addColorStop(1, shadeHex(bodyCol, -0.2));
    ctx.fillStyle = bodyGrad;
    ctx.strokeStyle = isSamping ? "rgba(0,0,0,0.12)" : strokeCol;
    ctx.lineWidth = 2.0 * u;
    drawRoundedShape(
      ctx,
      isSamping ? -9 * u : -15 * u,
      -34 * u,
      isSamping ? 18 * u : 30 * u,
      36 * u,
      isSamping ? 9 * u : 14 * u
    );
    ctx.fill();
    if (!isSamping) ctx.stroke();

    const shoulderY = -28 * u;
    if (rig.view === "side" || isSamping) {
      const rArm = solveTwoBoneSide(3 * u, shoulderY, rig.rShoulder, rig.rElbow, 11 * u, 11 * u);
      drawArticulatedLimb(ctx, 3 * u, shoulderY, rArm.ex, rArm.ey, rArm.hx, rArm.hy, 5 * u, 4.4 * u, strokeCol);
      drawHandMitten(ctx, rArm.ex, rArm.ey, rArm.hx, rArm.hy, 2.7 * u, isSamping ? strokeCol : skin);
      if (rig.prop !== "mattress" && rig.prop !== "bike") {
        drawProp(ctx, rig.prop, rArm.hx, rArm.hy, u, t, true);
      }
    } else {
      const lArm = solveTwoBoneFront(-12 * u, shoulderY, -1, rig.lShoulder, rig.lElbow, 11 * u, 11 * u);
      const rArm = solveTwoBoneFront(12 * u, shoulderY, 1, rig.rShoulder, rig.rElbow, 11 * u, 11 * u);
      drawArticulatedLimb(ctx, -12 * u, shoulderY, lArm.ex, lArm.ey, lArm.hx, lArm.hy, 5 * u, 4.4 * u, strokeCol);
      drawArticulatedLimb(ctx, 12 * u, shoulderY, rArm.ex, rArm.ey, rArm.hx, rArm.hy, 5 * u, 4.4 * u, strokeCol);
      drawHandMitten(ctx, lArm.ex, lArm.ey, lArm.hx, lArm.hy, 2.7 * u, skin);
      drawHandMitten(ctx, rArm.ex, rArm.ey, rArm.hx, rArm.hy, 2.7 * u, skin);
      if (rig.prop !== "mattress" && rig.prop !== "bike") {
        drawProp(ctx, rig.prop, rArm.hx, rArm.hy, u, t, false);
      }
    }

    ctx.save();
    ctx.translate(isSamping ? 2 * u : 0, -47 * u - rig.breath * 0.4 * u);
    ctx.rotate(rig.headTilt);
    const hBase = isSamping ? bodyCol : skin || "#F8FAFC";
    const hGrad = ctx.createRadialGradient(-4 * u, -4 * u, 1.5 * u, 0, 0, 14 * u);
    hGrad.addColorStop(0, shadeHex(hBase, 0.22));
    hGrad.addColorStop(0.65, hBase);
    hGrad.addColorStop(1, shadeHex(hBase, -0.18));
    ctx.fillStyle = hGrad;
    ctx.strokeStyle = isSamping ? "transparent" : strokeCol;
    ctx.lineWidth = 2.1 * u;
    ctx.beginPath();
    ctx.arc(0, 0, 12.8 * u, 0, Math.PI * 2);
    ctx.fill();
    if (!isSamping) ctx.stroke();

    if (isSamping) {
      ctx.fillStyle = hairCol || "#1E293B";
      ctx.beginPath();
      ctx.arc(0, -2 * u, 13 * u, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      drawRoundedShape(ctx, 2 * u, -4 * u, 16 * u, 4 * u, 2 * u);
      ctx.fill();
    }
    ctx.restore();
    ctx.restore();
    ctx.restore();
    return;
  }

  // FULL HUMAN SILHOUETTE CHARACTERS (front + side profiles, articulated limbs, strictly FACELESS!)
  const isSkirt =
    arch === "cewek_biasa" || arch === "cewek_berhijab" || arch === "cewek_bercadar" || isPrayerWear;
  const isModis = !isPrayerWear && (arch === "cowok_modis" || arch === "cewek_modis");
  const isHoodie = !isPrayerWear && arch === "cowok_berjaket";
  const isMuslimMale = arch === "cowok_muslim";
  const isHijab = arch === "cewek_berhijab" || (isPrayerWear && arch.startsWith("cewek"));
  const isNiqab = arch === "cewek_bercadar" && !isPrayerWear;

  const outline = "rgba(15, 23, 42, 0.24)";
  const pantsCol =
    arch === "cowok_biasa" || arch === "cowok_berjaket" || arch === "cewek_modis" || arch === "cowok_muslim"
      ? secondary
      : "#1F2937";
  const shoeCol = isModis ? "#F8FAFC" : "#111827";

  const drawHeadAndHair = (isSide: boolean) => {
    const headR = 13 * u;
    ctx.save();
    ctx.rotate(rig.headTilt);

    const skinGrad = ctx.createRadialGradient(-3.5 * u, -3.5 * u, 1.5 * u, 0, 1 * u, headR * 1.15);
    skinGrad.addColorStop(0, shadeHex(skin, 0.2));
    skinGrad.addColorStop(0.68, skin);
    skinGrad.addColorStop(1, shadeHex(skin, -0.18));

    if (isHijab) {
      const hBase = hairCol || secondary;
      const hGrad = ctx.createLinearGradient(-headR, -headR, headR, 20 * u);
      hGrad.addColorStop(0, shadeHex(hBase, 0.16));
      hGrad.addColorStop(0.55, hBase);
      hGrad.addColorStop(1, shadeHex(hBase, -0.22));
      ctx.fillStyle = hGrad;
      ctx.strokeStyle = outline;
      ctx.lineWidth = 1.35 * u;
      ctx.beginPath();
      ctx.ellipse(isSide ? -2 * u : 0, 2 * u, headR * 1.2, headR * 1.28, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Draped shawl down neck/shoulders with subtle fold curves
      ctx.beginPath();
      ctx.moveTo(isSide ? -headR * 1.15 : -headR * 1.1, 4 * u);
      ctx.quadraticCurveTo(0, headR * 1.85, isSide ? headR * 0.9 : headR * 1.1, 4 * u);
      ctx.lineTo(isSide ? headR * 0.72 : headR * 0.92, 19.5 * u);
      ctx.quadraticCurveTo(0, 22.8 * u, -headR * 0.96, 19.5 * u);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = "rgba(0,0,0,0.12)";
      ctx.lineWidth = 1.1 * u;
      ctx.beginPath();
      ctx.moveTo(-headR * 0.45, 11 * u);
      ctx.quadraticCurveTo(0, 16 * u, headR * 0.48, 12 * u);
      ctx.stroke();

      // Soft crown sheen arc
      ctx.strokeStyle = "rgba(255,255,255,0.22)";
      ctx.lineWidth = 2.1 * u;
      ctx.beginPath();
      ctx.arc(isSide ? -2 * u : 0, 1 * u, headR * 1.02, Math.PI * 1.15, Math.PI * 1.78);
      ctx.stroke();

      // Smooth faceless face oval
      ctx.fillStyle = skinGrad;
      ctx.beginPath();
      ctx.ellipse(isSide ? 3.5 * u : 0, 1 * u, headR * (isSide ? 0.65 : 0.78), headR * 0.85, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (isNiqab) {
      const nBase = hairCol || "#0B0F19";
      const nGrad = ctx.createLinearGradient(-headR, -headR, headR, 24 * u);
      nGrad.addColorStop(0, shadeHex(nBase, 0.14));
      nGrad.addColorStop(1, shadeHex(nBase, -0.22));
      ctx.fillStyle = nGrad;
      ctx.strokeStyle = "rgba(255,255,255,0.14)";
      ctx.lineWidth = 1.2 * u;
      ctx.beginPath();
      ctx.ellipse(isSide ? -2 * u : 0, 2 * u, headR * 1.2, headR * 1.28, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Longer flowing hood cap for niqab (back drape extends smoothly toward waist/knees)
      ctx.beginPath();
      ctx.moveTo(isSide ? -headR * 1.18 : -headR * 1.18, 2 * u);
      ctx.quadraticCurveTo(isSide ? -headR * 1.65 : -headR * 1.55, 22 * u, isSide ? -headR * 1.72 : -headR * 1.65, 38 * u);
      ctx.quadraticCurveTo(0, 44 * u, isSide ? headR * 1.25 : headR * 1.65, 36 * u);
      ctx.quadraticCurveTo(isSide ? headR * 1.3 : headR * 1.5, 18 * u, isSide ? headR * 1.0 : headR * 1.18, 2 * u);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Upper skin opening ONLY — strictly ZERO eyes
      ctx.fillStyle = skinGrad;
      drawRoundedShape(
        ctx,
        isSide ? 1 * u : -headR * 0.6,
        -4.5 * u,
        isSide ? headR * 0.9 : headR * 1.2,
        4.8 * u,
        2.4 * u
      );
      ctx.fill();

      ctx.fillStyle = secondary || "#141824";
      drawRoundedShape(
        ctx,
        isSide ? -headR * 0.2 : -headR * 0.78,
        0,
        isSide ? headR * 1.2 : headR * 1.56,
        14 * u,
        5 * u
      );
      ctx.fill();
    } else {
      // Back hair drape for long-haired female in front or side view
      if (arch === "cewek_biasa") {
        const bGrad = ctx.createLinearGradient(-15 * u, -6 * u, 15 * u, 32 * u);
        bGrad.addColorStop(0, shadeHex(hairCol, 0.14));
        bGrad.addColorStop(1, shadeHex(hairCol, -0.22));
        ctx.fillStyle = bGrad;
        if (isSide) {
          drawRoundedShape(ctx, -16 * u, -6 * u, 18 * u, 36 * u, 8 * u);
          ctx.fill();
        } else {
          drawRoundedShape(ctx, -15.5 * u, -5 * u, 31 * u, 38 * u, 13 * u);
          ctx.fill();
        }
      }

      // Smooth faceless volumetric head sphere
      ctx.fillStyle = skinGrad;
      ctx.strokeStyle = outline;
      ctx.lineWidth = 1.35 * u;
      ctx.beginPath();
      ctx.arc(0, 0, headR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Hair cap / Peci / Bun (all faceless) with soft glossy sheen arc
      const hcGrad = ctx.createLinearGradient(-headR, -headR * 1.2, headR, 0);
      hcGrad.addColorStop(0, shadeHex(hairCol, 0.18));
      hcGrad.addColorStop(1, shadeHex(hairCol, -0.2));
      ctx.fillStyle = hcGrad;
      if (isMuslimMale) {
        drawRoundedShape(ctx, -headR * 0.9, -headR * 1.18, headR * 1.8, headR * 0.78, 4 * u);
        ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,0.18)";
        drawRoundedShape(ctx, -headR * 0.72, -headR * 1.05, headR * 1.44, headR * 0.18, 1.5 * u);
        ctx.fill();
      } else if (arch === "cowok_modis") {
        ctx.beginPath();
        ctx.arc(0, -headR * 0.2, headR * 1.04, Math.PI * 0.95, Math.PI * 2.05);
        ctx.quadraticCurveTo(headR * 0.5, -headR * 1.45, -headR * 0.25, -headR * 1.35);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = "rgba(255,255,255,0.2)";
        ctx.lineWidth = 1.6 * u;
        ctx.beginPath();
        ctx.arc(0, -headR * 0.2, headR * 0.85, Math.PI * 1.15, Math.PI * 1.72);
        ctx.stroke();
      } else if (arch === "cewek_modis") {
        ctx.beginPath();
        ctx.arc(isSide ? -6 * u : 0, -headR * 1.12, headR * 0.45, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(0, -headR * 0.14, headR * 1.03, Math.PI * 0.9, Math.PI * 2.1);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = "rgba(255,255,255,0.2)";
        ctx.lineWidth = 1.6 * u;
        ctx.beginPath();
        ctx.arc(0, -headR * 0.14, headR * 0.84, Math.PI * 1.15, Math.PI * 1.78);
        ctx.stroke();
      } else if (arch === "cewek_biasa") {
        ctx.beginPath();
        ctx.arc(0, -headR * 0.12, headR * 1.04, Math.PI * 0.88, Math.PI * 2.12);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(0, -headR * 0.18, headR * 1.04, Math.PI * 0.92, Math.PI * 2.08);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = "rgba(255,255,255,0.18)";
        ctx.lineWidth = 1.5 * u;
        ctx.beginPath();
        ctx.arc(0, -headR * 0.18, headR * 0.82, Math.PI * 1.18, Math.PI * 1.76);
        ctx.stroke();
      }
    }
    ctx.restore();
  };

  // Special floor postures: Lying flat or Sujud
  if (rig.posture === "lie") {
    ctx.save();
    ctx.translate(10 * u, -15 * u);
    ctx.rotate(-Math.PI / 2);
    // Legs
    drawCapsule(ctx, -4 * u, 0, -5 * u, 28 * u, 8 * u, isSkirt ? (isHijab ? primary : secondary) : pantsCol, outline);
    drawCapsule(ctx, 4 * u, 0, 5 * u, 28 * u, 8 * u, isSkirt ? (isHijab ? primary : secondary) : pantsCol, outline);
    // Torso
    ctx.fillStyle = primary;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1.5 * u;
    drawRoundedShape(ctx, -10 * u, -29 * u, 20 * u, 31 * u, 7 * u);
    ctx.fill();
    ctx.stroke();
    // Arm resting
    const arm = solveTwoBoneSide(2 * u, -22 * u, rig.rShoulder, rig.rElbow, 10 * u, 10 * u);
    drawCapsule(ctx, 2 * u, -22 * u, arm.ex, arm.ey, 6 * u, primary, outline);
    drawCapsule(ctx, arm.ex, arm.ey, arm.hx, arm.hy, 5.8 * u, primary, outline);
    ctx.save();
    ctx.translate(0, -40 * u);
    drawHeadAndHair(true);
    ctx.restore();
    ctx.restore();
    ctx.restore();
    return;
  }

  if (rig.posture === "sujud") {
    ctx.save();
    ctx.translate(0, -14 * u);
    // Knees / folded legs
    drawCapsule(ctx, -20 * u, -2 * u, -8 * u, 8 * u, 9 * u, isSkirt ? primary : pantsCol, outline);
    drawCapsule(ctx, -8 * u, 8 * u, -24 * u, 10 * u, 8 * u, isSkirt ? primary : pantsCol, outline);
    // Bowed horizontal torso
    ctx.fillStyle = primary;
    drawRoundedShape(ctx, -22 * u, -12 * u, 30 * u, 18 * u, 9 * u);
    ctx.fill();
    // Hands on mat near head
    drawCapsule(ctx, 6 * u, -2 * u, 20 * u, 10 * u, 6 * u, primary, outline);
    // Head bowed to ground
    ctx.save();
    ctx.translate(16 * u, -1 * u);
    rig.headTilt = 1.25;
    drawHeadAndHair(true);
    ctx.restore();
    ctx.restore();
    ctx.restore();
    return;
  }

  // Standard Stand / Sit / Crouch / Kneel / Ruku / Crossleg
  const hipY = -36 * u - rig.bodyY * u;
  const armW = 6.4 * u;
  const handCol = isNiqab ? primary : skin;

  // 1. LOWER BODY (Legs or Skirt/Gamis)
  const farPantsCol = shadeHex(pantsCol, -0.2);
  const farPrimaryCol = shadeHex(primary, -0.18);
  const farHandCol = shadeHex(handCol, -0.14);

  if (rig.posture === "sit") {
    if (rig.view === "side") {
      // Side seated thighs forward + vertical calves down
      const kneeX = 18 * u;
      const kneeY = hipY + 3 * u;
      const footX = 20 * u;
      const footY = -4 * u;
      const legCol = isSkirt ? (isHijab || isNiqab ? primary : secondary) : pantsCol;
      drawArticulatedLimb(ctx, 0, hipY, kneeX, kneeY, footX, footY, 9.4 * u, 7.6 * u, legCol, outline, 2.0 * u);
      drawShoe(ctx, footX - 4 * u, footY - 2 * u, 11.5 * u, 5.2 * u, shoeCol, outline, true);
    } else {
      const legCol = isSkirt ? (isHijab || isNiqab ? primary : secondary) : pantsCol;
      drawArticulatedLimb(ctx, -7 * u, hipY, -9 * u, -16 * u, -9 * u, -4 * u, 9.2 * u, 7.6 * u, legCol, outline, 2.0 * u);
      drawArticulatedLimb(ctx, 7 * u, hipY, 9 * u, -16 * u, 9 * u, -4 * u, 9.2 * u, 7.6 * u, legCol, outline, 2.0 * u);
      drawShoe(ctx, -14 * u, -5 * u, 10.2 * u, 5.2 * u, shoeCol, outline, false);
      drawShoe(ctx, 4 * u, -5 * u, 10.2 * u, 5.2 * u, shoeCol, outline, false);
    }
  } else if (rig.posture === "crossleg") {
    const legCol = isSkirt ? (isHijab || isNiqab ? primary : secondary) : pantsCol;
    drawArticulatedLimb(ctx, -4 * u, hipY + 2 * u, -16 * u, -4 * u, 6 * u, -3 * u, 8.2 * u, 6.8 * u, legCol, outline, 1.8 * u);
    drawArticulatedLimb(ctx, 4 * u, hipY + 2 * u, 16 * u, -4 * u, -6 * u, -3 * u, 8.2 * u, 6.8 * u, legCol, outline, 1.8 * u);
  } else if (rig.posture === "crouch" || rig.posture === "kneel") {
    const legCol = isSkirt ? (isHijab || isNiqab ? primary : secondary) : pantsCol;
    drawArticulatedLimb(ctx, -4 * u, hipY, -10 * u, hipY + 12 * u, -14 * u, -4 * u, 8.4 * u, 7.2 * u, shadeHex(legCol, -0.18), outline, 1.8 * u);
    drawArticulatedLimb(ctx, -2 * u, hipY, 12 * u, hipY + 8 * u, 10 * u, -4 * u, 8.6 * u, 7.4 * u, legCol, outline, 1.8 * u);
    drawShoe(ctx, 6 * u, -5.5 * u, 10.5 * u, 5.2 * u, shoeCol, outline, true);
  } else if (isSkirt) {
    // Feet below skirt
    const stride = rig.view === "side" ? Math.sin(rig.rHip) * 14 * u : 0;
    const sColor = isNiqab ? "#0F172A" : shoeCol;
    drawShoe(ctx, -10 * u - stride * 0.5, -5.2 * u, 10 * u, 5 * u, shadeHex(sColor, -0.12), outline, rig.view === "side");
    drawShoe(ctx, stride * 0.5, -5.2 * u, 10 * u, 5 * u, sColor, outline, rig.view === "side");

    // Flowing pleated skirt / gamis with studio gradient
    ctx.save();
    const skBase = isHijab || isNiqab ? primary : secondary;
    const topW = rig.view === "side" ? 9.2 * u : 12.2 * u;
    const botW = rig.view === "side" ? 13.5 * u + Math.abs(stride) * 0.45 : 18.2 * u;
    const swayX = rig.weightShift * 0.65 * u;
    const skGrad = ctx.createLinearGradient(-botW, hipY, botW, -2 * u);
    skGrad.addColorStop(0, shadeHex(skBase, 0.16));
    skGrad.addColorStop(0.55, skBase);
    skGrad.addColorStop(1, shadeHex(skBase, -0.22));
    ctx.fillStyle = skGrad;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1.45 * u;
    ctx.beginPath();
    ctx.moveTo(-topW + swayX * 0.4, hipY);
    ctx.lineTo(topW + swayX * 0.4, hipY);
    ctx.quadraticCurveTo(botW * 0.96, hipY * 0.45, botW + swayX, -4.2 * u);
    ctx.quadraticCurveTo(swayX * 0.5, -0.6 * u, -botW + swayX, -4.2 * u);
    ctx.quadraticCurveTo(-botW * 0.96, hipY * 0.45, -topW + swayX * 0.4, hipY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Subtle soft pleat shadow folds
    ctx.strokeStyle = "rgba(15, 23, 42, 0.12)";
    ctx.lineWidth = 1.15 * u;
    ctx.beginPath();
    ctx.moveTo(-topW * 0.35 + swayX * 0.4, hipY + 3 * u);
    ctx.quadraticCurveTo(-botW * 0.32 + swayX * 0.7, hipY * 0.45, -botW * 0.38 + swayX, -4 * u);
    ctx.moveTo(topW * 0.35 + swayX * 0.4, hipY + 3 * u);
    ctx.quadraticCurveTo(botW * 0.32 + swayX * 0.7, hipY * 0.45, botW * 0.38 + swayX, -4 * u);
    ctx.stroke();
    ctx.restore();
  } else {
    const legW = 8.4 * u;
    if (rig.view === "side") {
      const lLeg = solveTwoBoneSide(-2 * u, hipY + 2 * u, rig.lHip, rig.lKnee, 17 * u, 16 * u);
      const rLeg = solveTwoBoneSide(2 * u, hipY + 2 * u, rig.rHip, rig.rKnee, 17 * u, 16 * u);
      drawArticulatedLimb(ctx, -2 * u, hipY + 2 * u, lLeg.ex, lLeg.ey, lLeg.hx, lLeg.hy, legW, legW * 0.82, farPantsCol, outline, 1.9 * u);
      drawShoe(ctx, lLeg.hx - 3.2 * u, lLeg.hy - 1.8 * u, 11 * u, 5.2 * u, shadeHex(shoeCol, -0.15), outline, true);

      drawArticulatedLimb(ctx, 2 * u, hipY + 2 * u, rLeg.ex, rLeg.ey, rLeg.hx, rLeg.hy, legW, legW * 0.82, pantsCol, outline, 1.9 * u);
      drawShoe(ctx, rLeg.hx - 3.2 * u, rLeg.hy - 1.8 * u, 11 * u, 5.2 * u, shoeCol, outline, true);
    } else {
      const lLeg = solveTwoBoneFront(-6.5 * u, hipY + 2 * u, -1, rig.lHip, rig.lKnee, 17 * u, 16 * u);
      const rLeg = solveTwoBoneFront(6.5 * u, hipY + 2 * u, 1, rig.rHip, rig.rKnee, 17 * u, 16 * u);
      drawArticulatedLimb(ctx, -6.5 * u, hipY + 2 * u, lLeg.ex, lLeg.ey, lLeg.hx, lLeg.hy, legW, legW * 0.82, pantsCol, outline, 1.9 * u);
      drawArticulatedLimb(ctx, 6.5 * u, hipY + 2 * u, rLeg.ex, rLeg.ey, rLeg.hx, rLeg.hy, legW, legW * 0.82, pantsCol, outline, 1.9 * u);
      drawShoe(ctx, lLeg.hx - 5.2 * u, lLeg.hy - 1.8 * u, 10.6 * u, 5.2 * u, shoeCol, outline, false);
      drawShoe(ctx, rLeg.hx - 5.2 * u, rLeg.hy - 1.8 * u, 10.6 * u, 5.2 * u, shoeCol, outline, false);
    }
  }

  // 2. UPPER BODY + ARMS + HEAD (pivoted at hipY with torsoLean + subtle weightShift)
  ctx.save();
  ctx.translate(rig.weightShift * 0.55 * u, hipY);
  ctx.rotate(rig.torsoLean);

  const breathRise = rig.breath * 0.55 * u;
  const shoulderY = -28 * u - breathRise;
  const neckY = -33 * u - breathRise;
  const headY = -45 * u - breathRise * 1.15;

  if (rig.view === "side") {
    // Back arm behind torso (depth-shaded)
    const lArm = solveTwoBoneSide(-2 * u, shoulderY + 3.5 * u, rig.lShoulder, rig.lElbow, 11.2 * u, 10.6 * u);
    drawArticulatedLimb(ctx, -2 * u, shoulderY + 3.5 * u, lArm.ex, lArm.ey, lArm.hx, lArm.hy, armW, armW * 0.84, farPrimaryCol, outline, 1.7 * u);
    drawHandMitten(ctx, lArm.ex, lArm.ey, lArm.hx, lArm.hy, 3.2 * u, farHandCol, outline);

    // Sculpted side torso
    drawTaperedTorso(ctx, shoulderY - 1 * u, 8.8 * u, 8.4 * u, 31 * u, primary, outline, u);

    // Neck + ambient chin shadow + Head
    if (!isHijab && !isNiqab) {
      const neckGrad = ctx.createLinearGradient(0, neckY - 4 * u, 0, neckY + 4 * u);
      neckGrad.addColorStop(0, shadeHex(skin, -0.22));
      neckGrad.addColorStop(1, skin);
      ctx.fillStyle = neckGrad;
      drawRoundedShape(ctx, -3.2 * u, neckY - 3 * u, 6.4 * u, 7.5 * u, 2.6 * u);
      ctx.fill();
    }
    ctx.save();
    ctx.translate(1 * u, headY);
    drawHeadAndHair(true);
    ctx.restore();

    // Front arm
    const rArm = solveTwoBoneSide(1 * u, shoulderY + 3.5 * u, rig.rShoulder, rig.rElbow, 11.2 * u, 10.6 * u);
    drawArticulatedLimb(ctx, 1 * u, shoulderY + 3.5 * u, rArm.ex, rArm.ey, rArm.hx, rArm.hy, armW, armW * 0.84, primary, outline, 1.7 * u);
    drawHandMitten(ctx, rArm.ex, rArm.ey, rArm.hx, rArm.hy, 3.3 * u, handCol, outline);

    // Long flowing knee-length khimar / jilbab syar'i (side view)
    if (isNiqab) {
      const kBase = hairCol || "#0B0F19";
      const khimarHemY = rig.posture === "sit" ? 7 * u : 17.5 * u;
      const sway = rig.weightShift * 0.75 * u;
      const kGrad = ctx.createLinearGradient(-16 * u, shoulderY, 16 * u, khimarHemY);
      kGrad.addColorStop(0, shadeHex(kBase, 0.14));
      kGrad.addColorStop(0.55, kBase);
      kGrad.addColorStop(1, shadeHex(kBase, -0.22));
      ctx.save();
      ctx.fillStyle = kGrad;
      ctx.strokeStyle = "rgba(255,255,255,0.12)";
      ctx.lineWidth = 1.15 * u;
      ctx.beginPath();
      ctx.moveTo(-10.5 * u, shoulderY - 3 * u);
      ctx.quadraticCurveTo(-17.5 * u, -6 * u, -20.5 * u + sway, khimarHemY);
      ctx.quadraticCurveTo(-2 * u + sway * 0.6, khimarHemY + 6.5 * u, 14.5 * u + sway * 0.4, khimarHemY - 1.5 * u);
      ctx.quadraticCurveTo(13.5 * u, -4 * u, 8.8 * u, shoulderY - 1 * u);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Subtle vertical fabric drape highlights
      ctx.strokeStyle = "rgba(255,255,255,0.09)";
      ctx.lineWidth = 1.0 * u;
      ctx.beginPath();
      ctx.moveTo(-4 * u, shoulderY + 6 * u);
      ctx.quadraticCurveTo(-7 * u, -2 * u, -9 * u + sway * 0.6, khimarHemY - 1 * u);
      ctx.moveTo(4 * u, shoulderY + 8 * u);
      ctx.quadraticCurveTo(6 * u, -1 * u, 5 * u + sway * 0.35, khimarHemY);
      ctx.stroke();
      ctx.restore();
    }

    if (rig.prop !== "mattress" && rig.prop !== "bike") {
      drawProp(ctx, rig.prop, rArm.hx, rArm.hy, u, t, true);
    }
  } else {
    // FRONT VIEW
    // Hair back layer
    if (arch === "cewek_biasa" && !isPrayerWear) {
      const bhGrad = ctx.createLinearGradient(-15 * u, headY - 5 * u, 15 * u, headY + 33 * u);
      bhGrad.addColorStop(0, shadeHex(hairCol, 0.14));
      bhGrad.addColorStop(1, shadeHex(hairCol, -0.22));
      ctx.fillStyle = bhGrad;
      drawRoundedShape(ctx, -15.5 * u, headY - 5 * u, 31 * u, 38 * u, 13 * u);
      ctx.fill();
    }

    // Sculpted tapered front torso with volumetric gradient
    const shoulderSpread = 13.6 * u + rig.breath * 0.35 * u;
    drawTaperedTorso(ctx, shoulderY - 1 * u, shoulderSpread, 12.6 * u, 31 * u, primary, outline, u);

    if (isModis) {
      const innerGrad = ctx.createLinearGradient(-4.5 * u, shoulderY, 4.5 * u, shoulderY + 28 * u);
      innerGrad.addColorStop(0, shadeHex(secondary || "#FFFFFF", 0.1));
      innerGrad.addColorStop(1, shadeHex(secondary || "#FFFFFF", -0.14));
      ctx.fillStyle = innerGrad;
      drawRoundedShape(ctx, -4.6 * u, shoulderY, 9.2 * u, 28 * u, 2.8 * u);
      ctx.fill();

      // Clean blazer lapels
      ctx.fillStyle = shadeHex(primary, -0.16);
      ctx.beginPath();
      ctx.moveTo(-4.6 * u, shoulderY + 0.5 * u);
      ctx.lineTo(-8.8 * u, shoulderY + 8.5 * u);
      ctx.lineTo(-4.6 * u, shoulderY + 13 * u);
      ctx.closePath();
      ctx.moveTo(4.6 * u, shoulderY + 0.5 * u);
      ctx.lineTo(8.8 * u, shoulderY + 8.5 * u);
      ctx.lineTo(4.6 * u, shoulderY + 13 * u);
      ctx.closePath();
      ctx.fill();
    } else if (isHoodie) {
      // Kangaroo pocket seam
      ctx.strokeStyle = "rgba(15, 23, 42, 0.16)";
      ctx.lineWidth = 1.2 * u;
      drawRoundedShape(ctx, -8.2 * u, shoulderY + 16.5 * u, 16.4 * u, 10.5 * u, 3.2 * u);
      ctx.stroke();
      // Drawstrings with crisp tips
      ctx.strokeStyle = "rgba(255,255,255,0.65)";
      ctx.lineWidth = 1.35 * u;
      ctx.beginPath();
      ctx.moveTo(-4 * u, shoulderY + 2.5 * u);
      ctx.lineTo(-4.2 * u, shoulderY + 13 * u);
      ctx.moveTo(4 * u, shoulderY + 2.5 * u);
      ctx.lineTo(4.2 * u, shoulderY + 13 * u);
      ctx.stroke();
    } else if (isMuslimMale) {
      ctx.strokeStyle = "rgba(15,23,42,0.22)";
      ctx.lineWidth = 1.45 * u;
      ctx.beginPath();
      ctx.moveTo(0, shoulderY);
      ctx.lineTo(0, shoulderY + 15.5 * u);
      ctx.stroke();
      ctx.fillStyle = "rgba(15,23,42,0.26)";
      for (let bi = 0; bi < 3; bi++) {
        ctx.beginPath();
        ctx.arc(0, shoulderY + (4 + bi * 4.2) * u, 0.9 * u, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Neck + ambient chin shadow + Head
    if (!isHijab && !isNiqab) {
      const neckGrad = ctx.createLinearGradient(0, neckY - 4 * u, 0, neckY + 4 * u);
      neckGrad.addColorStop(0, shadeHex(skin, -0.22));
      neckGrad.addColorStop(1, skin);
      ctx.fillStyle = neckGrad;
      drawRoundedShape(ctx, -3.7 * u, neckY - 3 * u, 7.4 * u, 7.5 * u, 2.8 * u);
      ctx.fill();
    }
    ctx.save();
    ctx.translate(0, headY);
    drawHeadAndHair(false);
    ctx.restore();

    // Seamless articulated Left & Right Front Arms with crafted mittens
    const lArm = solveTwoBoneFront(-12.2 * u, shoulderY + 4.2 * u, -1, rig.lShoulder, rig.lElbow, 11.2 * u, 10.6 * u);
    const rArm = solveTwoBoneFront(12.2 * u, shoulderY + 4.2 * u, 1, rig.rShoulder, rig.rElbow, 11.2 * u, 10.6 * u);

    if (isNiqab) {
      // Draw arms underneath the outer khimar drape, with mittens peeking below/beside edge
      drawArticulatedLimb(ctx, -12.2 * u, shoulderY + 4.2 * u, lArm.ex, lArm.ey, lArm.hx, lArm.hy, armW, armW * 0.84, primary, outline, 1.7 * u);
      drawArticulatedLimb(ctx, 12.2 * u, shoulderY + 4.2 * u, rArm.ex, rArm.ey, rArm.hx, rArm.hy, armW, armW * 0.84, primary, outline, 1.7 * u);

      // Long flowing knee-length khimar / jilbab syar'i (front view)
      const kBase = hairCol || "#0B0F19";
      const khimarHemY = rig.posture === "sit" ? 7 * u : 18 * u;
      const sway = rig.weightShift * 0.6 * u;
      const kGrad = ctx.createLinearGradient(-20 * u, shoulderY - 6 * u, 20 * u, khimarHemY + 4 * u);
      kGrad.addColorStop(0, shadeHex(kBase, 0.14));
      kGrad.addColorStop(0.5, kBase);
      kGrad.addColorStop(1, shadeHex(kBase, -0.22));
      ctx.save();
      ctx.fillStyle = kGrad;
      ctx.strokeStyle = "rgba(255,255,255,0.12)";
      ctx.lineWidth = 1.15 * u;
      ctx.beginPath();
      ctx.moveTo(-13.8 * u, shoulderY - 4 * u);
      ctx.quadraticCurveTo(0, shoulderY - 11 * u, 13.8 * u, shoulderY - 4 * u);
      ctx.quadraticCurveTo(19.5 * u, -6 * u, 21.8 * u + sway, khimarHemY);
      ctx.quadraticCurveTo(0 + sway * 0.5, khimarHemY + 8.5 * u, -21.8 * u + sway, khimarHemY);
      ctx.quadraticCurveTo(-19.5 * u, -6 * u, -13.8 * u, shoulderY - 4 * u);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Soft vertical fold sheen lines down the long jilbab
      ctx.strokeStyle = "rgba(255,255,255,0.085)";
      ctx.lineWidth = 1.0 * u;
      ctx.beginPath();
      ctx.moveTo(-7.2 * u, shoulderY + 6 * u);
      ctx.quadraticCurveTo(-9.5 * u, -1 * u, -11.2 * u + sway * 0.6, khimarHemY + 2 * u);
      ctx.moveTo(7.2 * u, shoulderY + 6 * u);
      ctx.quadraticCurveTo(9.5 * u, -1 * u, 11.2 * u + sway * 0.6, khimarHemY + 2 * u);
      ctx.moveTo(0, shoulderY + 9 * u);
      ctx.quadraticCurveTo(0 + sway * 0.25, 2 * u, 0 + sway * 0.45, khimarHemY + 4 * u);
      ctx.stroke();
      ctx.restore();

      // Re-draw hands neatly if gesturing or holding prop
      drawHandMitten(ctx, lArm.ex, lArm.ey, lArm.hx, lArm.hy, 3.2 * u, handCol, outline);
      drawHandMitten(ctx, rArm.ex, rArm.ey, rArm.hx, rArm.hy, 3.2 * u, handCol, outline);
    } else {
      drawArticulatedLimb(ctx, -12.2 * u, shoulderY + 4.2 * u, lArm.ex, lArm.ey, lArm.hx, lArm.hy, armW, armW * 0.84, primary, outline, 1.7 * u);
      drawHandMitten(ctx, lArm.ex, lArm.ey, lArm.hx, lArm.hy, 3.3 * u, handCol, outline);

      drawArticulatedLimb(ctx, 12.2 * u, shoulderY + 4.2 * u, rArm.ex, rArm.ey, rArm.hx, rArm.hy, armW, armW * 0.84, primary, outline, 1.7 * u);
      drawHandMitten(ctx, rArm.ex, rArm.ey, rArm.hx, rArm.hy, 3.3 * u, handCol, outline);
    }

    if (rig.prop !== "mattress" && rig.prop !== "bike") {
      drawProp(
        ctx,
        rig.prop,
        rig.prop === "barbell" || rig.prop === "guitar" || rig.prop === "heart" || rig.prop === "laptop" || rig.prop === "money"
          ? (lArm.hx + rArm.hx) / 2
          : rArm.hx,
        rig.prop === "barbell" || rig.prop === "guitar" || rig.prop === "heart" || rig.prop === "laptop" || rig.prop === "money"
          ? (lArm.hy + rArm.hy) / 2
          : rArm.hy,
        u,
        t,
        false
      );
    }
  }

  ctx.restore();
  ctx.restore();
}

export function inferCharacterPoseForScene(
  visualAction?: string,
  narasi?: string,
  headline?: string,
  sceneIndex = 0
): CharacterPose {
  const txt = `${visualAction || ""} ${narasi || ""} ${headline || ""}`.toLowerCase();
  if (/hp|ponsel|smartphone|chat|dm|notif|scroll/.test(txt)) return "main_hp";
  if (/laptop|ketik|kerja|koding|coding|komputer/.test(txt)) return "duduk_laptop_samping";
  if (/baca|buku|catatan|pelajari|riset/.test(txt)) return "membaca_buku";
  if (/uang|duit|cuan|profit|gaji|rupiah|modal|invest/.test(txt)) return "menghitung_uang";
  if (/lari|cepat|kejar|buru|sprint/.test(txt)) return "berlari";
  if (/jalan|melangkah|berangkat|pergi/.test(txt)) return "berjalan";
  if (/pikir|bingung|renung|tanya|kenapa|mengapa/.test(txt)) return "berpikir";
  if (/lompat|menang|sukses|berhasil|yeay|seru/.test(txt)) return "melompat_girang";
  if (/tepuk|apresiasi|selamat|bravo/.test(txt)) return "bertepuk_tangan";
  if (/jempol|setuju|mantap|bagus|oke/.test(txt)) return "acungkan_jempol";
  if (/kaget|shock|terkejut|astaga|waduh/.test(txt)) return "kaget";
  if (/marah|kesal|emosi|geram/.test(txt)) return "marah";
  if (/sedih|lelah|capek|pusing|stres|gagal/.test(txt)) return "memegang_kepala";
  if (/tidur|kasur|malam|istirahat/.test(txt)) return "tidur_kasur";
  if (/doa|syukur|berdoa|sholat|ibadah/.test(txt)) return "berdoa";
  if (/minum|kopi|teh|gelas|santai/.test(txt)) return "minum_gelas";
  if (/tunjuk|lihat|fokus|poin|tips|langkah/.test(txt)) return "menunjuk_papan";
  if (/kado|hadiah|bonus|gratis/.test(txt)) return "menyerahkan_kado";
  if (/halo|hai|mulai|kenalan|pernah/.test(txt)) return "melambai";

  const fallbacks: CharacterPose[] = [
    "menjelaskan_dua_tangan",
    "melambai",
    "berpikir",
    "acungkan_jempol",
    "berjalan",
    "menunjuk_papan",
  ];
  return fallbacks[sceneIndex % fallbacks.length];
}

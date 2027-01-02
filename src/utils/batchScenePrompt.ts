import type {
  ArtDirectorSpec,
  MotionProject,
  SceneItem,
  SceneMood,
  SceneWordTiming,
  SfxCue,
  VisualStyle,
} from "../types/motion.ts";
import { resolveCharacterSpec } from "../data/presets.ts";

const FORBIDDEN_PATTERN =
  /\b(window|document|globalThis|fetch|XMLHttpRequest|WebSocket|EventSource|localStorage|sessionStorage|indexedDB|eval|Function|constructor|__proto__|prototype|import|require|Worker|SharedWorker|ServiceWorker|setTimeout|setInterval|requestAnimationFrame|HTMLElement|getImageData|putImageData)\b|Math\.random|\bnew\s+(?:Image|Audio)\b/;

function stripCommentsForCheck(code: string): string {
  return code
    .replace(/\/\/[^\n]*/g, " ")
    .replace(/\/\*[\s\S]*?\*\//g, " ");
}

export function resolveEffectiveMoodKey(mood?: SceneMood, _sceneIndex = 0): "paper" | "dusk" | "night" {
  if (mood === "paper" || mood === "dusk" || mood === "night") return mood;
  return "paper";
}

export function resolveMoodLabel(mood?: SceneMood, sceneIndex = 0): string {
  const key = resolveEffectiveMoodKey(mood, sceneIndex);
  if (key === "night") return "GELAP: latar keseluruhan gelap (subtitle ditulis terang)";
  if (key === "dusk") return "MENENGAH: latar berwarna dengan kecerahan sedang (subtitle ditulis terang dengan outline)";
  return "TERANG: latar keseluruhan terang/pastel (subtitle ditulis gelap)";
}

function cleanWordToken(w: string): string {
  return w.toLowerCase().replace(/[^a-z0-9\u0600-\u06ff]+/gi, "");
}

export function computeWordTimingsForPrompt(scene: SceneItem): SceneWordTiming[] {
  if (Array.isArray(scene.wordTimings) && scene.wordTimings.length > 0) {
    return scene.wordTimings.map((wt) => ({
      text: wt.text,
      at: Number(wt.at),
      end: Number(wt.end),
      key: Boolean(wt.key),
    }));
  }

  const dur = Math.max(1.2, Number(scene.durationSec) || 4);
  const rawText = (scene.narasi || scene.headline || "")
    .replace(/\((?:mendesah|tertawa|berbisik|sedih|batuk|marah|ngos-ngosan|jeda)\)/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!rawText) return [];

  const tokens = rawText.split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return [];

  const emphSet = new Set(
    (scene.emphasis || "")
      .split(/\s+/)
      .map(cleanWordToken)
      .filter(Boolean)
  );

  const weights = tokens.map((tok) => {
    const base = Math.max(2, tok.replace(/[^a-zA-Z0-9\u0600-\u06ff]/g, "").length);
    const pause = /[,;:]/.test(tok) ? 1.8 : /[.!?]/.test(tok) ? 2.4 : 0;
    return base * 0.45 + 1.1 + pause;
  });
  const totalWeight = weights.reduce((a, b) => a + b, 0) || 1;
  const startOffset = Math.min(0.18, dur * 0.04);
  const endLimit = Math.max(startOffset + 0.5, dur - Math.min(0.28, dur * 0.07));
  const usableSpan = endLimit - startOffset;

  let cursor = startOffset;
  return tokens.map((text, idx) => {
    const share = (weights[idx] / totalWeight) * usableSpan;
    const at = Number(cursor.toFixed(2));
    cursor += share;
    const end = Number(Math.min(dur, cursor).toFixed(2));
    const clean = cleanWordToken(text);
    const key = clean.length > 0 && emphSet.has(clean);
    return { text, at, end, key };
  });
}

export function formatWordTimingsLine(scene: SceneItem): string {
  const list = computeWordTimingsForPrompt(scene);
  if (list.length === 0) return "-";
  return list.map((w) => `${w.text} ${w.at.toFixed(1).replace(/\.0$/, "")}`).join(" · ");
}

function buildStyleDirectiveBlock(
  project: Pick<MotionProject, "styleId" | "artDirectorStyle" | "brandAccentOverride">,
  activeStyle?: VisualStyle
): string {
  const customDir: ArtDirectorSpec | undefined = project.artDirectorStyle;
  if (customDir && (project.styleId === "art_director" || customDir.name)) {
    const pal = Array.isArray(customDir.palette) && customDir.palette.length > 0
      ? customDir.palette.join(", ")
      : "#0f172a, #38bdf8, #10b981";
    return `## Gaya video ini: "${customDir.name}" (rancangan art director, WAJIB diikuti di SEMUA scene)
${customDir.description}
Palet utama: ${pal}.
Ini gaya khas video ini, bukan gaya template standar. Jaga konsistensi palet, jenis garis, pencahayaan, desain subtitle, dan efek transisi di seluruh scene.`;
  }

  if (project.styleId === "art_director") {
    const accent = project.brandAccentOverride || activeStyle?.accentColor || "#FF6A13";
    return `## Gaya video ini: Art Director Otomatis (rancang satu gaya kuat & WAJIB ikuti di SEMUA scene)
Pilih gaya visual berkarakter premium yang paling cocok dengan isi narasi (bisa panel kaca neon, editorial kolase realistis, 3D halus berlapis, diorama kertas bertekstur, atau HUD presisi — JANGAN jatuh ke kartun polos yang membosankan).
Palet utama patokan: ${activeStyle?.bgColor || "#0F172A"}, ${accent}, ${activeStyle?.secondaryColor || "#38BDF8"}.
Jaga palet, tekstur, desain subtitle, dan gaya transisi pembuka/penutup tetap seragam sepanjang video.`;
  }

  const name = activeStyle?.name || "Galore Signature";
  const tagline = activeStyle?.tagline || "Motion graphics modern penuh kedalaman";
  const bg = activeStyle?.bgColor || "#F3EBD8";
  const accent = project.brandAccentOverride || activeStyle?.accentColor || "#E07A3F";
  const secondary = activeStyle?.secondaryColor || "#2D4468";
  return `## Gaya video ini: "${name}" (WAJIB diikuti dengan kualitas studio di SEMUA scene)
Arahan visual gaya: ${tagline}.
Palet utama: ${bg}, ${accent}, ${secondary} (sesuaikan variasi terang/menengah/gelap per scene mengikuti "Tema latar" masing-masing).
Terapkan bahasa bentuk, pencahayaan, kedalaman bayangan, partikel atmosfer, dan gaya subtitle yang selaras dengan identitas "${name}" secara konsisten di semua scene.`;
}

export interface BuildBatchPromptOptions {
  project: Pick<
    MotionProject,
    | "styleId"
    | "artDirectorStyle"
    | "brandAccentOverride"
    | "aspectRatio"
    | "scenes"
    | "subtitleStyle"
    | "subtitleScale"
    | "characterId"
    | "customCharacters"
    | "characterProfile"
  > & {
    goal?: string;
    photos?: { id?: string; name?: string }[];
  };
  activeStyle?: VisualStyle;
  sceneStartIndex: number;
  batchSize: number;
  revisionInstruction?: string;
}

function buildPhotoDirectiveBlock(photos?: { id?: string; name?: string }[]): string {
  const list = Array.isArray(photos) ? photos.filter(Boolean) : [];
  if (list.length === 0) return "";
  const namesList = list
    .map((ph, idx) => `  - Indeks \`${idx}\`: ${ph.name ? `"${ph.name}"` : `Foto Produk ${idx + 1}`}`)
    .join("\n");
  return `
## Foto Produk Asli Upload User (${list.length} foto — WAJIB DIPAKAI, DILARANG DIGAMBAR ULANG!)
- Kreator SUDAH mengupload foto produk nyata berikut di Tab Ide (\`s.photoCount === ${list.length}\`):
${namesList}
- **ATURAN KERAS PROMOSI PRODUK**: DILARANG KERAS menggambar ulang bentuk botol/kemasan/barang produk secara manual menggunakan \`ctx.fillRect\` / \`ctx.arc\` pada adegan yang menampilkan produk!
- **WAJIB PANGGIL \`s.drawPhoto(index, x, y, width, height, opts)\`** agar foto produk ASLI milik user langsung tampil tajam & bergerak dinamis:
  - \`index\`: \`0..${list.length - 1}\` (atau pakai \`s.scenePhotoIndex\`).
  - \`x, y\`: koordinat pojok kiri atas bingkai di kanvas \`720x1280\` (mis. \`135, 290, 450, 450\` agar berada di tengah panggung, jauh dari subtitle \`y = 1120\`).
  - \`opts\` (opsional): \`{ radius: 24, fit: "contain" | "cover", zoom: 1 + s.p * 0.07, frame: true, shadow: true, tilt: s.wave(0.4, 0.025), borderColor: s.palette.accent, alpha: 1, anchor: "top-left" | "center" }\`.
  - Buat animasi iklan kelas studio di SEKELILING foto asli tersebut: animasi masuk spring (\`const sc = s.spring(0, "bouncy");\`), gerak melayang halus, kilau cahaya menyapu bingkai, badge harga/diskon, panah fitur, dan latar berlapis!`.trim();
}

function buildCharacterDirectiveBlock(
  project: Pick<MotionProject, "characterId" | "customCharacters" | "characterProfile">,
  isBlocky3d = false
): string {
  const charSpec = resolveCharacterSpec(project);
  if (isBlocky3d) {
    const profileNote = project.characterProfile?.trim()
      ? `- Profil & daftar pemeran dari user (WAJIB jaga konsistensi peran, warna & kostum di SEMUA scene): ${project.characterProfile.trim()}\n`
      : "";
    if (charSpec.mode === "preset" && charSpec.preset) {
      const p = charSpec.preset;
      return `
## Pemeran Utama 3D Aktif: "${p.name}"
- Wujud & warna konsisten: ${p.description} (baju ${p.primaryColor}, celana ${p.secondaryColor}, kulit ${p.skinColor}).
${profileNote}- ATURAN 3D BLOCKY: JANGAN panggil \`s.char(...)\` 2D. Pasang tokoh utama pada \`actors[0]\` di dalam \`s.blocky({ actors: [...] })\` dengan \`archetype: "${p.archetype}"\`, \`shirtColor: "${p.primaryColor}"\`, \`pantsColor: "${p.secondaryColor}"\`, \`skinColor: "${p.skinColor}"\`, \`hairColor: "${p.hairOrHeadwearColor || "#1E1B18"}"\` (dan boleh tambah \`actors[1]\`/\`actors[2]\` seperti Ibu/Ayah/Dino/Teman yang konsisten warna bajunya di semua scene).`;
    }
    return profileNote
      ? `\n## Pemeran Cerita 3D Blocky\n${profileNote}- Jaga warna baju, tipe kepala/rambut, dan peran setiap tokoh tetap sama di semua scene lewat \`s.blocky({ actors: [...] })\`.`
      : "";
  }
  if (charSpec.mode === "preset" && charSpec.preset) {
    const p = charSpec.preset;
    return `
## Karakter Aktif Video Ini: "${p.name}" (WAJIB pakai \`s.char(...)\` dari engine!)
- Deskripsi wujud & pakaian: ${p.description}.
${project.characterProfile?.trim() ? `- Catatan profil tokoh: ${project.characterProfile.trim()}\n` : ""}- ATURAN WAJIB KARAKTER ENGINE: Engine SUDAH menyediakan renderer karakter 116 pose milik "${p.name}" lewat \`s.char(x, y, height, pose, { facing })\`!
- JANGAN menggambar orang/stickman secara manual dengan ctx.arc/ctx.lineTo: SELALU panggil \`s.char(x, y, height, pose, { facing })\` agar wajah (faceless), rambut/hijab/cadar/peci, baju, dan warna karakter 100% konsisten dengan yang dipilih user di Tab Ide!
- Parameter \`s.char(x, y, height, pose, opts)\`:
  - \`x, y\`: posisi telapak kaki tengah di kanvas 720x1280 (misal \`360, 960\`). \`height\`: tinggi tubuh (sekitar \`360..480\`).
  - \`opts\`: \`{ facing: 1 | -1 }\` (1 = hadap kanan, -1 = hadap kiri).
  - Kamu boleh menggerakkan \`x\` atau mengganti \`pose\` di tengah scene memakai \`s.p\` / \`s.t\` (mis. \`s.p < 0.5 ? "berpikir" : "acungkan_jempol"\` atau \`s.lerp(180, 520, s.p)\` dengan \`"berjalan"\`).
- Daftar \`pose\` resmi yang tersedia (116 pose):
  - Dasar & Gerak: berdiri, melambai, berjalan, berjalan_percaya_diri, berjalan_lesu, berlari, mengendap_endap, melompat_girang, bersorak, berjoget, membungkuk, berlutut_satu_kaki, jongkok, memanjat
  - Ekspresi & Gestur: berpikir, bingung/angkat_bahu -> angkat_bahu, kaget, berteriak, marah, tertawa, menghela_napas, kelelahan, gugup, bangga, menguap, mengangguk_setuju, menepuk_dahi, menggaruk_kepala, mengusap_keringat, memegang_kepala, menutup_muka, memeluk_diri, kepanasan
  - Tangan & Presentasi: menunjuk, menunjuk_papan, menunjuk_penonton, menunjuk_bawah, menjelaskan_dua_tangan, telunjuk_ke_atas, telunjuk_di_mulut, kepalkan_tangan, bertepuk_tangan, merentangkan_tangan, meraih_ke_atas, tangan_di_pinggang, tangan_ke_depan, hormat, acungkan_jempol, tanda_ok, tanda_damai, melipat_tangan, tangan_di_dada, tangan_di_telinga, tangan_di_atas_mata, berbisik, mengulurkan_tangan, menadahkan_dua_tangan, tangan_belakang_punggung, menatap_langit, tangan_di_saku, tangan_hati, memanggil_tangan, menghitung_jari, mempersilakan, berdoa, peregangan, menikmati_musik, tinju_tarik_bawah, pamer_otot
  - Properti & Aktivitas: main_hp, menelepon, swafoto, memotret, melihat_jam, membaca_buku, mencatat_papan, minum_gelas, memegang, menyerahkan_kado, membawa_kardus, menghitung_uang, main_gitar, bernyanyi_mic, memakai_kaca_pembesar, membawa_payung, menyorot_senter, menyiram_tanaman, memancing, memasak_panci, mengecat_roller, mendorong_benda, menarik_tali, memukul_palu, menggali_sekop, menyapu
  - Olahraga & Aksi: angkat_barbel, angkat_dumbbell, melempar_bola, menendang_depan, meninju_bergantian, menangkap_atas, naik_sepeda
  - Duduk & Tidur: duduk, duduk_bersila, duduk_berpikir, duduk_sedih, tertidur_duduk, duduk_laptop_depan, duduk_laptop_samping, tidur_kasur, berbaring_melamun
  - Ibadah: takbir_sholat, ruku_sholat, sujud_sholat, duduk_tasyahud`;
  }
  if (charSpec.mode === "auto") {
    return `
## Mode Karakter: Otomatis (Tokoh Faceless Adaptif)
- Rancang figur karakter 2D FACELESS sesuai peran & konteks tiap scene, selaras dengan narasi.
- ATURAN KERAS FACELESS: Kepala mulus membulat TANPA mata, alis, hidung, maupun mulut; tampilkan emosi dari siluet tubuh dan gestur tangan.`;
  }
  return "";
}

function buildStaticUniversalContractBlock(): string {
  return `Kamu senior motion designer dan creative coder. Kamu menulis kode JavaScript HTML5 Canvas 2D untuk scene video pendek vertikal 9:16 yang terlihat PREMIUM, sinematik, dan realistis: kualitas motion graphics profesional, bukan demo coding dan bukan gambar kartun polos yang monoton.

Kamu art director-nya: pilih pendekatan komposisi, pencahayaan, kedalaman panggung, sudut kamera, dan tempo yang paling kuat untuk isi tiap scene. Jangan bertanya, ambil keputusan kreatif yang berani. Jaga supaya semua scene terasa satu video (palet dan bahasa visual selaras).

## Gaya = CARA menggambar, bukan ISI gambar
- Dari arahan gaya ambil TEKNIKNYA saja: garis, isian, tekstur, palet, cahaya, kedalaman, tipografi, cara gerak, dan larangannya. Jangan mengulang komposisi yang sama antar scene.
- ISI gambar (benda, tempat, metafora) SELALU dari narasi scene ini; benda/pemandangan di arahan gaya hanya contoh rasa, digambar hanya kalau narasinya butuh.

## Kontrak (wajib)
- Tulis isi body fungsi \`function (s, ctx) { ... }\`. Baris PERTAMA kode tiap scene WAJIB persis: \`// @advanced\`
- Fungsi dipanggil setiap frame (30fps). \`ctx\` = CanvasRenderingContext2D asli; kanvas 720 x 1280, origin kiri atas, koordinat LAYAR penuh. Jangan mengubah ukuran kanvas, jangan pakai devicePixelRatio. Boleh \`ctx.save/restore/translate/rotate/scale\` (selalu kembalikan dengan restore; jangan setTransform/resetTransform).
- Waktu: \`s.t\` detik sejak scene mulai, \`s.dur\` durasi scene, \`s.p\` = s.t / s.dur (0..1).
- Kode harus FUNGSI MURNI dari waktu: \`s.t\` yang sama selalu menghasilkan gambar yang sama. Tidak ada variabel menumpuk antar frame. Hitung semua posisi langsung dari \`s.t\`/\`s.p\`.
- Acak: JANGAN \`Math.random()\`. Pakai \`s.rand(i)\` (0..1, deterministik per angka i).
- Dilarang: requestAnimationFrame, setTimeout, setInterval, Date, performance, window, document, DOM, URL gambar/foto luar, font eksternal, fetch, getImageData, putImageData. Khusus foto produk upload user di Tab Ide, WAJIB pakai \`s.drawPhoto(...)\`.
- Lukis SELURUH latar di awal setiap frame (fillRect seluas kanvas dengan gradasi), lalu lapisan tengah dan depan. Engine TIDAK menggambar latar, kamera, atau objek apa pun untukmu.
- Engine TIDAK membuat transisi dan TIDAK menulis subtitle pada mode \`// @advanced\`: scene langsung bersambung, dan subtitle kamu gambar sendiri dari \`s.caption\`. Gerak kamera (zoom, geser, parallax) juga kamu buat sendiri.
- Transisi kamu yang buat, sama gayanya di semua scene: ~0,35 detik pertama scene = masuk, ~0,35 detik terakhir = keluar menuju warna/bentuk yang senada, supaya sambungan antar scene mulus seperti satu video.

## Subtitle (WAJIB DIBUNGKUS MAKSIMAL 2 BARIS · DILARANG OUT OF FRAME)
- KRUSIAL ANTI-OUT OF FRAME: JANGAN PERNAH memanggil \`ctx.fillText(s.caption.text)\` dalam 1 baris panjang karena akan terpotong keluar layar di kiri & kanan!
- Gunakan \`s.caption.lines\` (sudah dibungkus otomatis jadi maks 2 baris aman) atau panggil \`s.drawSubtitle(1120)\`.
- Jika menggambar subtitle kustom:
  \`\`\`js
  if (s.caption.size > 0 && s.caption.lines && s.caption.lines.length > 0) {
    ctx.font = "bold " + s.caption.size + "px Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const subY = 1120;
    const lineH = s.caption.size * 1.3;
    const boxH = Math.max(68, s.caption.lines.length * lineH + 24);
    ctx.fillStyle = "rgba(0, 0, 0, 0.72)";
    ctx.fillRect(0, subY - boxH / 2, 720, boxH);
    ctx.fillStyle = "#ffffff";
    s.caption.lines.forEach((line, i) => {
      const ly = subY - ((s.caption.lines.length - 1) * lineH) / 2 + i * lineH;
      ctx.fillText(line, 360, ly, 590);
    });
  }
  \`\`\`
- Desain subtitle-nya sesuai gaya video ini (font sistem, warna, panel/tanpa panel, cara kata muncul, sorotan kata kunci) dan SAMA di semua scene. Font sistem saja: Arial, 'Arial Black', 'Segoe UI', Impact, Georgia, Verdana, 'Trebuchet MS', 'Courier New' (akhiri dengan sans-serif/serif/monospace).
- Data narasi dari engine: \`s.caption.text\` = kalimat utuh, \`s.caption.lines\` = array baris aman (maks 2 baris), \`s.caption.words\` = [{ text, at, end, key }]. Munculkan kata sesuai \`s.t >= w.at\` supaya subtitle selalu pas dengan suara.
- Ukuran & lebar diatur kreator: ukuran huruf = \`s.caption.size\` px (sekitar 27-32px), lebar baris maks = 590px (jika \`s.caption.size <= 0\`, jangan gambar subtitle).
- Tata letak: MAKSIMAL 2 BARIS selebar paling banyak 590px, rata tengah di x = 360, di area aman (tidak menempel tepi, tidak tertutup tombol di 154px paling bawah dan 102px paling atas).
- WAJIB terbaca jelas di atas gambar apa pun (kontras kuat lewat panel, bayangan, atau outline). Kecerahan latar mengikuti "Tema latar" tiap scene.
- Selain subtitle, JANGAN menulis ulang kalimat narasi di gambar. Teks di dalam panggung hanya jika konsepnya butuh (angka besar, 1 kata kunci, label pendek).

## Kualitas visual & Performa
- Kedalaman: latar belakang bergradasi kaya, lapisan tengah, lapisan depan, drop shadow realistis, volume objek dengan cahaya & highlight tepi.
- Gerak: easing halus, stagger, aksi utama jelas, isi seluruh durasi scene, komposisi mengisi kanvas 720 x 1280 seimbang.
- Hindari \`ctx.filter\`. \`shadowBlur\` maks ~15 objek utama per frame.
- Orang/tokoh (WAJIB FACELESS): tanpa mata, alis, hidung, mulut. Wujudkan lewat pose, siluet, bayangan, tangan, atau ikon benda.

## Efek suara
\`s.sfx(name, time, gain = 1, pitch)\` = panggil di level atas kode (tanpa \`if\` waktu). Pilih 1-4 efek sesuai kejadian visual dari daftar:
- Gerak: pop, tick, click, tap, thud, boing, swish, whoosh, boom, rise, ding, sparkle.
- Benda: coin, cash, type, shutter, heart, tock, rocket, notify, drop, paper, chalk, beep, blip, laser, step, pageflip, bubble, snap, clap.
- Hentakan: impact, kick, braam, swipe, whip, glitch, stamp, slide, scratch, buzzer, correct, tada, magic.
- Viral & Komedi (cocok buat Short Movie / sitkom!): vine_boom, bruh, bonk, record_scratch, dramatic_sting, sad_trombone, rimshot, airhorn, slap, pan_hit, slip_whistle, gasp, sus_sting, anime_wow, door_slam, wa_notif, phone_vibrate, drumroll, awkward_cough, crowd_gasp, fail_horn, level_up, beep_censor, sip_slurp, kentut, jangkrik, tawa.
- Suasana/Kejadian nyata: hujan, hujan_deras, angin, keramaian, ombak, api, petir, pintu, ketuk, alarm, telepon, klakson, rem, bel_sepeda, rantai, bel_sekolah, mesin_motor, kaca_pecah, ketik, ledakan.

## Helper dari engine
\`s.rand(i)\`, \`s.spring(startSec, "smooth"|"snappy"|"bouncy"|"heavy")\`, \`s.keys([[detik, nilai], ...], mode)\`, \`s.ease.in/out/inOut/back/elastic/outExpo(x)\`, \`s.lerp(a, b, k)\`, \`s.clamp(x, a, b)\`, \`s.wave(freq, amp, phase)\`, \`s.palette\`, \`s.photoCount\`, \`s.hasPhoto\`, \`s.scenePhotoIndex\`, \`s.drawPhoto(idx, x, y, w, h, opts)\` (WAJIB untuk menampilkan foto upload user!), \`s.char(x, y, height, pose, { facing })\` (bila karakter dipilih di Tab Ide), \`s.blocky(opts)\` (khusus renderer 3D Three.js pada gaya 3D Blocky Story).`;
}

export interface BatchPromptCacheParts {
  staticContractBlock: string;
  projectSpecBlock: string;
  dynamicUserPrompt: string;
}

export function buildBatchScenePromptParts(opts: BuildBatchPromptOptions): BatchPromptCacheParts {
  const { project, activeStyle, sceneStartIndex, batchSize, revisionInstruction } = opts;
  const scenes = project.scenes || [];
  const start = Math.max(0, Math.min(scenes.length - 1, sceneStartIndex));
  const targetScenes = scenes.slice(start, start + Math.max(1, batchSize));
  const prevScene = start > 0 ? scenes[start - 1] : null;
  const prevDesc = prevScene
    ? (prevScene.visualAction || prevScene.headline || prevScene.narasi || "").trim()
    : "";

  const isClayShortMovie =
    project.styleId === "claymation" ||
    /clay/i.test(activeStyle?.name || "") ||
    /clay|short movie|film pendek/i.test(project.goal || "");

  const isNeonLineStyle =
    project.styleId === "neon_line" ||
    activeStyle?.pattern === "neon_tubes" ||
    /neon\s*line/i.test(activeStyle?.name || "");

  const isSciencePixelStyle =
    project.styleId === "science_pixel" ||
    activeStyle?.pattern === "pixel_dither_lab" ||
    /sains\s*pixel|science.*pixel|16-bit\s*pixel/i.test(activeStyle?.name || "");

  const isMixedCollageStyle =
    project.styleId === "mixed_collage" ||
    activeStyle?.pattern === "mixed_media_collage" ||
    /mixed\s*media|kolase\s*mixed/i.test(activeStyle?.name || "");

  const isIsometricEduStyle =
    project.styleId === "isometric_edu" ||
    activeStyle?.pattern === "isometric_edu_3d" ||
    /isometrik|isometric/i.test(activeStyle?.name || "");

  const isBlockyStoryStyle =
    project.styleId === "blocky_story" ||
    activeStyle?.pattern === "blocky_story_3d" ||
    /blocky/i.test(activeStyle?.name || "");

  const customStyleDirectorBlock = (() => {
    const p = activeStyle?.pattern;
    if (p === "whiteboard_marker" || project.styleId === "whiteboard") {
      return `
## Gaya Khusus: Whiteboard Spidol (Explainer Real-Time)
- Latar papan putih porselen bersih (\`#F9FAFB\`) dengan tepi bingkai aluminium tipis & magnet sudut.
- Gambar diagram/ilustrasi/ikon SEOLAH sedang digambar spidol hitam (\`#111827\`), merah (\`#E11D48\`), dan biru (\`#2563EB\`) secara bertahap (\`lineCap="round"\`, coretan stabilo kuning transparan untuk highlight).
- Sertakan ujung spidol animatif yang mengikuti kurva gambar atau garis bawah judul, serta panah/lingkaran penegas tulisan tangan.`;
    }
    if (p === "terminal_crt" || project.styleId === "terminal_crt") {
      return `
## Gaya Khusus: Terminal CRT / Hacker
- Layar tabung CRT hitam-hijau (\`#040A06\`), teks monospace (\`ui-monospace\`) berpendar fosfor hijau (\`#22FF88\`) atau amber (\`#FACC15\`).
- Tampilkan efek ketik command line (\`> ...\`), bar progres blok ASCII, osiloskop/gelombang sinyal animatif, kursor blok berkedip, serta garis scanline tipis horizontal.`;
    }
    if (p === "red_string_board" || project.styleId === "red_string") {
      return `
## Gaya Khusus: Dinding Investigasi (Red String Detective Board)
- Papan gabus cokelat gelap disorot lampu meja dari atas. Bangun adegan dari kartu bukti/polaroid putih krem miring tipis dengan paku payung merah/kuning.
- WAJIB hubungkan kartu-kartu petunjuk memakai **benang merah (\`#DC2626\`) melengkung kendur (quadraticCurveTo)** yang menggambar bertahap antar paku, lengkap lingkaran spidol merah & stempel \`"TERUNGKAP"\`.`;
    }
    if (p === "chat_bubble_pov" || project.styleId === "chat_pov") {
      return `
## Gaya Khusus: Chat Bubble POV (Notifikasi & Obrolan)
- Tampilan ruang obrolan HP gelap modern (header kontak + status \`online\` / \`mengetik...\`).
- Munculkan bubble chat kiri (abu gelap \`#1F2C34\`) dan kanan (hijau \`#005C4B\` + centang biru \`✓✓\`) dengan ekor segitiga & pop spring bounce bergantian sesuai dialog, lengkap indikator \`• • •\` mengetik & banner notifikasi melayang.`;
    }
    if (p === "risograph_indie" || project.styleId === "risograph") {
      return `
## Gaya Khusus: Risograph Indie (3-Warna Misregister)
- Kertas krem katun (\`#F5EFE0\`) + maksimal 3 warna tinta kontras: Biru Riso (\`#1D3FD9\`), Koral (\`#FF4F5E\`), dan Kuning (\`#F9C74F\`).
- WAJIB gunakan \`globalCompositeOperation = "multiply"\` pada bentuk geometris/tipografi besar dengan geseran offset 3-5px (efek salah cetak/misregister estetik), pola titik halftone, dan grain kertas halus.`;
    }
    if (p === "classified_archive" || project.styleId === "arsip_rahasia") {
      return `
## Gaya Khusus: Arsip Rahasia / Kliping Lawas
- Kertas dokumen tua menguning (\`#DFD1B4\`) dengan noda kopi, garis lipatan tengah, lubang binder, dan grain film klasik.
- Gunakan font mesin tik monospace (\`BERKAS #...\`), kliping foto sepia terjepit paperclip, garis sensor blok hitam yang menyapu teks rahasia, dan stempel karet merah miring \`"RAHASIA"\` yang terbanting keras.`;
    }
    if (p === "lowpoly_origami" || project.styleId === "lowpoly_origami") {
      return `
## Gaya Khusus: Origami / Low-Poly 3D
- Semua latar gunung, awan, maupun objek utama dibentuk dari bidang segitiga geometris tajam (faceted triangles) dengan pencahayaan directional tegas (sisi terang vs sisi bayangan).
- Animasikan objek kristal/origami 3D berputar dengan depth-sort sederhana, garis tepi putih tipis (\`rgba(255,255,255,0.4)\`), dan debu berlian mengambang.`;
    }
    return "";
  })();

  const styleBlock = buildStyleDirectiveBlock(project, activeStyle);
  const characterBlock = buildCharacterDirectiveBlock(project, isBlockyStoryStyle);
  const clayDirectorBlock = isClayShortMovie
    ? `
## Mode Film Pendek 2D Claymation (WAJIB FACELESS — bukan motion graphics biasa)
- Jangan menggambar slide presentasi, kartu checklist, grafik batang, atau teks judul besar di tengah layar: gambar ADEGAN FILM PENDEK 2D di dalam panggung diorama tanah liat (claymation miniatur).
- Karakter 2D clay WAJIB tetap FACELESS (kepala tanah liat mulus membulat TANPA mata, alis, hidung, maupun mulut!). Tunjukkan emosi tokoh 100% lewat akting tubuh: kemiringan kepala, bahu merosot/tegap, posisi tangan plastisin, langkah kaki, dan interaksi dengan benda (gelas, payung, tas, surat, lampu meja).
- Estetika bahan tanah liat/plastisin 2D: bentuk membulat lembut dengan radialGradient matte, kilap tepi hangat (specular highlight halus di sisi datangnya cahaya), bayangan kontak lembut di lantai/meja diorama, serta panggung berlapis (dinding/jendela/jalan miniatur di belakang, tokoh & properti di tengah, bingkai cahaya/debu tipis di depan).
- Ritme stop-motion 12fps: gunakan waktu bertahap \`const st = Math.floor(s.t * 12) / 12;\` untuk pose/gerakan tubuh karakter & micro squash-stretch halus agar terasa seperti animasi clay stop-motion asli, sementara gerak kamera/cahaya boleh tetap mulus atau bertahap halus.
- Variasikan shot sinematik antar scene: Wide establishing shot (ruang/jalanan), Medium shot (tokoh & lawan main/properti), Close-up (tangan clay memegang benda penting), Low-angle atau Over-the-shoulder.`
    : "";

  const neonLineDirectorBlock = isNeonLineStyle
    ? `
## Gaya Khusus: Neon Line (Tabung Neon Menyala di Dinding Gelap)
- Latar belakang NYARIS HITAM (\`#05060B\`–\`#0B0E1A\`) dengan tekstur dinding gelap tipis & pendar cahaya ambient lembut (abaikan latar terang; semua scene wajib gelap agar tabung neon bersinar kuat).
- SELURUH ADEGAN digambar seperti tabung kaca neon yang menyala di dinding gelap: latar/ruangan, meja/benda, ikon, efek partikel, hingga karakter (bila tidak memakai \`s.char\`) WAJIB digambar dengan gaya garis tabung neon yang sama — hindari kotak kartu bertumpuk atau blok isi datar yang kaku.
- Teknik WAJIB White-Core + Colored Bloom:
  1. Pakai palet 4 warna neon utama: **Hot Pink (\`#FF2E93\`)**, **Cyan (\`#00F0FF\`)**, **Amber (\`#F59E0B\`)**, dan **Violet (\`#8B5CF6\`)** (selaraskan dengan \`s.palette\`).
  2. Gambar tiap kelompok garis sewarna dengan 2 lapis: lapis luar \`ctx.globalCompositeOperation = "lighter"\`, \`ctx.shadowColor = warnaNeon\`, \`ctx.shadowBlur = 18\`, \`lineWidth\` tebal (~5–7px); lalu lapis dalam **inti putih terang (\`#FFFFFF\`)** lebih tipis (~1.8–2.5px) tanpa blur berlebih agar tampak persis seperti tabung gas neon menyala!
  3. Untuk menjaga 30fps mulus, gabungkan beberapa garis sewarna ke satu \`ctx.beginPath()\` sebelum \`ctx.stroke()\` agar total pemanggilan \`shadowBlur\` tetap <= 12 per frame.
- Efek khas wajib:
  - **Trace-on di detik pertama**: gunakan \`ctx.setLineDash\` + \`lineDashOffset\` (atau panjang bertahap dari \`s.t\`) sehingga garis tabung neon tampak menyala/tergambar masuk dalam ~0,8 detik awal, tetapi Frame 0 (\`s.t === 0\`) sudah terlihat bergerak & berfokus pada subjek utama.
  - **Satu tabung berkedip (faulty sign)**: pilih tepat 1 elemen neon aksen/latar yang berkedip realistis secara deterministik pakai \`s.t\` & \`s.rand\` (mis. \`const flicker = Math.sin(s.t * 19) * Math.sin(s.t * 7.3) > 0.55 ? 0.18 : 1;\`), tanpa membuat angka penting atau teks utama ikut hilang.
  - **Segala sesuatu terus bergerak**: jaga napas halus objek, partikel pendar lembut, kilau lampu, atau gerak kamera lambat — tidak boleh ada frame yang membeku total kecuali jeda dramatis singkat.
  - **Keterbacaan & Karakter**: angka/label penting wajib tetap terbaca jelas di setiap frame; karakter kustom tetap WAJIB FACELESS (siluet tabung neon tanpa mata/mulut); subtitle tampil besar putih bersih dengan outline gelap tajam, tidak menutupi wajah/kepala tokoh.`
    : "";

  const sciencePixelDirectorBlock = isSciencePixelStyle
    ? `
## Gaya Khusus: Sains Pixel 16-Bit (180×320 · Bayer Dither & 16 Warna Lab Malam)
- **Grid Pixel Tajam 180×320**: selaraskan koordinat ke grid 4px (setara skala \`4×\` dari kanvas logis \`180×320\` pada layar \`720×1280\`) dan set \`ctx.imageSmoothingEnabled = false\`. Setiap bentuk properti, karakter, dan partikel digambar memakai kotak pixel \`fillRect\` tajam TANPA sudut melengkung halus atau gradasi vektor lembut.
- **Palet Wajib 16 Warna Terindeks**: \`#141020\` (outline), \`#1E1B33\` (deep night), \`#2F2C4D\` (shadow navy), \`#4A4870\` (slate blue), \`#75789E\` (cool steel), \`#ADB4D4\` (soft mist), \`#F5F7FF\` (pure white), \`#FFB84D\` (warm amber), \`#FFE875\` (bright gold), \`#8C3B2B\` (burnt rust), \`#D96B43\` (terracotta), \`#F7B58C\` (peach skin), \`#4DD2FF\` (cyan glow), \`#4CE680\` (emerald lab), \`#1F6670\` (deep teal), \`#E64560\` (crimson accent).
- **Teknik Wajib 16-Bit Pixel Art**:
  1. **Outline gelap 1 blok pixel (\`#141020\`)** mengelilingi setiap sprite/objek penting agar kontras tegas di latar malam.
  2. **4×4 Bayer Ordered Dithering** untuk bayangan langit malam, kerucut cahaya lampu meja (\`#FFB84D\`), dan pendar monitor/tabung lab (\`#4DD2FF\` / \`#4CE680\`): gunakan pola titik checkerboard/Bayer deterministik daripada \`shadowBlur\` kabur.
  3. **Ritme Animasi 12fps**: gunakan \`const st = Math.floor(s.t * 12) / 12;\` (dan \`const tick = Math.floor(s.t * 12);\`) untuk siklus 2–4 frame pada bintang berkelip, gelembung labu Erlenmeyer, uap kopi, partikel bintang emas, serta gestur tokoh.
  4. **Tipografi Chunky Retro**: tulis label panggung & subtitle dengan font monospace tebal kotak tajam + drop shadow pixel \`#141020\` (tanpa blur lembut).`
    : "";

  const mixedCollageDirectorBlock = isMixedCollageStyle
    ? `
## Gaya Khusus: Kolase Mixed Media (Kertas Sobek, Koran, Masking Tape & Stop-Motion 8fps)
- **Estetika Cut-Up Collage Taktil**: bangun adegan dari lapisan kertas konstruksi sobek (tepi bergerigi + pinggiran putih tipis \`#FAF6EC\` + bayangan lembut), potongan koran vintage (garis kolom teks tipis), kliping foto halftone majalah, dan kertas kado bermotif polkadot/garis/bintang untuk elemen aksen.
- **Tempelan Masking Tape & Coretan Spidol**: gunakan pita masking tape krem semi-transparan bergerigi di sudut kartu/foto serta garis panah/lingkaran spidol merah (\`#E62229\`) yang bergetar tipis (\`line boil\`) untuk menyorot fokus.
- **Pinggiran Stiker Putih & Stop-Motion 8fps**: beri outline putih tebal ala stiker die-cut pada karakter (\`s.char(...)\` maupun objek penting) serta benda utama, dan gunakan waktu bertahap \`const st = Math.floor(s.t * 8) / 8;\` untuk micro-jitter posisi/rotasi kertas agar terasa seperti animasi stop-motion kolase asli.
- **Karakter Faceless**: jika memakai tokoh, kepala tetap polos mulus tanpa mata/hidung/mulut.`
    : "";

  const isometricEduDirectorBlock = isIsometricEduStyle
    ? `
## Gaya Khusus: Isometrik 3D Edukasi (Clean Explainer Diagram)
- **Perspektif Isometrik 3D Datar Bersih**: gambar panggung berupa platform belah ketupat isometrik berketebalan (\`top face\` terang, \`left/right extruded sides\` lebih gelap) di atas latar hangat/senja/malam. Gambar bangunan, mesin, perangkat, atau objek utama dengan proyeksi isometrik sejati (\`dx, dy\` bersudut 30°) dengan warna blok bersih dan garis struktur tajam.
- **Elemen UI Infografis Khas**:
  - Kartu badge progres di kiri atas (\`#1E224B\`, baris segmen indikator aktif kuning \`#FACC15\`) + pil topik berwarna tegas (\`#252958\`, \`#E05A6D\`, \`#EA7E24\`).
  - Panah alur putus-putus bergerak (\`setLineDash\` + \`lineDashOffset\`), callout angka/suhu berbingkai \`#FACC15\`, gelombang panas/aliran udara animatif, dan ringkasan checklist dengan centang hijau.
- **Subtitle & Navigasi**: subtitle tebal putih dengan sorotan kata aktif kuning (\`#EAB308\`) + outline gelap tajam (\`#141020\`) serta titik paginasi minimalis di tepi bawah.`
    : "";

  const isPortraitRatio = project.aspectRatio !== "16:9";
  const twoActorGap = isPortraitRatio ? 0.78 : 1.06;
  const threeActorGap = isPortraitRatio ? 1.18 : 1.52;

  const blockyStoryDirectorBlock = isBlockyStoryStyle
    ? `
## Gaya Khusus: 3D Blocky Story — Pastel Cel-Shaded 2.5D Diorama (WAJIB Panggil \`s.blocky(...)\`!)
- **PENTING — GUNAKAN ENGINE 3D ASLI**: Pada gaya ini, JANGAN menggambar latar/karakter 2D secara manual dan JANGAN panggil \`s.char(...)\` 2D! Panggil \`s.blocky({ ... })\` di awal frame untuk merender panggung 3D cel-shaded pastel dengan outline tinta cokelat hangat (\`#3A2418\`), bayangan 3-step matte, ekspresi wajah hidup & kamera sinematik, lalu tambahkan gradasi tipis & \`s.drawSubtitle(1120)\` di atasnya!
- **DILARANG Efek Partikel Acak**: JANGAN menggambar titik salju/debu putih melayang, confetti, atau kilatan flash putih di atas render 3D Blocky kecuali narasi benar-benar menyebut hujan salju atau pesta confetti!
- **Format Panggilan \`s.blocky({ ... })\`**:
  \`\`\`js
  s.blocky({
    environment: "gang", // WAJIB SAMA di semua scene selama lokasi cerita sama! ("gang" | "teras" | "ruang_tamu" | "kamar" | "dapur" | "jalan" | "kantor" | "studio" | "kelas" | "warung" | "sekolah" | "pos_ronda")
    mood: "day", // WAJIB SAMA di semua scene! ("day" untuk luar/gang/teras/jalan/sekolah/warung/pos_ronda, "interior" untuk dalam ruangan/kelas)
    camera: "wide", // WAJIB "wide" untuk cerita pendek / adegan 2+ karakter agar semua karakter masuk utuh tanpa terpotong!
    speakingActorIndex: 0, // indeks aktor yang bibirnya bergerak berbicara (0, 1, atau 2) — WAJIB cocok dengan nama pembicara!
    actors: [
      {
        role: "Raka", // nama/peran konsisten antar scene! Mis: "Raka", "Ibu", "Pak Darmo", "Bang Ujang", "Dino"
        archetype: "cowok_biasa", // "cowok_biasa" | "cowok_modis" | "cowok_berjaket" | "cowok_muslim" | "cewek_biasa" | "cewek_modis" | "cewek_berhijab" | "cewek_bercadar" | "dino_kostum"
        shirtColor: "#8F9199",
        pantsColor: "#26211F",
        uniform: "smp", // opsional untuk cerita sekolah: "none" | "sd" | "smp" | "sma"
        backpack: "#1D4ED8", // opsional: true atau hex warna tas ransel sekolah
        helmet: false, // opsional: true atau hex warna helm (otomatis aktif saat naik motor/ojol)
        bike: "normal", // opsional khusus sepeda ontel: "normal" | "flat" | "rusty" | "rusty_flat"
        vehicle: "none", // opsional kendaraan 3D: "none" | "sepeda" | "motor" | "ojol" | "mobil" | "gerobak"
        vehicleFlat: false, // opsional: true jika ban belakang motor/sepeda kempes
        vehicleColor: "#DC2626", // opsional: hex warna bodi kendaraan / terpal gerobak
        x: -${twoActorGap},
        z: 0.12,
        rotY: ${isPortraitRatio ? "0.68" : "0.72"}, // WAJIB POSITIF (+) untuk aktor kiri agar menghadap ke kanan (saling berhadapan!)
        action: s.p < 0.5 ? "bicara" : "kaget", // pose: "idle" | "bicara" | "berjalan" | "berlari" | "naik_sepeda" | "naik_motor" | "kaget" | "takut" | "marah" | "sedih" | "nangis" | "tertawa" | "lompat" | "berpikir" | "garuk_kepala" | "nunjuk" | "pegang" | "main_hp" | "makan" | "mengetuk" | "berkacak_pinggang" | "duduk" | "jongkok" | "melambai" | "jempol" | "tepuk_tangan" | "angkat_bahu" | "joget" | "mengangguk" | "geleng" | "menoleh" | "tutup_muka" | "facepalm" | "bisik" | "sujud_lelah" | "mengendap" | "push" | "pull" | "lempar"
        expression: s.p < 0.5 ? "bicara" : "panik", // "normal" | "bicara" | "kaget" | "marah" | "sedih" | "senang" | "curiga" | "tidur" | "panik" | "malu" | "bangga" | "bingung" | "mengantuk" | "sinis" | "jijik" | "terharu"
        prop: "none", // "none" | "hp" | "uang" | "mangkok" | "sapu" | "buku" | "laptop" | "kopi" | "kado" | "mic" | "sepeda" | "motor" | "mobil" | "gerobak" | "paket" | "belanjaan" | "bola" | "payung" | "galon" | "kunci" | "helm"
      },
      {
        role: "Ibu",
        archetype: "cewek_berhijab",
        shirtColor: "#EC4899",
        pantsColor: "#4C1D95",
        hairColor: "#F43F5E",
        x: ${twoActorGap},
        z: 0.08,
        rotY: -${isPortraitRatio ? "0.68" : "0.72"}, // WAJIB NEGATIF (-) untuk aktor kanan agar menghadap ke kiri (saling berhadapan!)
        action: "berkacak_pinggang",
        expression: "marah",
        prop: "sapu",
      }
    ]
  });
  \`\`\`
- **Aturan Visual & Staging Diorama 2.5D**:
  - **PILIH LATAR LOGIS**:
    - Cerita **gang sempit / berangkat atau pulang sekolah / sepeda ontel / ban kempes / perumahan** WAJIB pakai \`environment: "gang"\`!
    - Cerita **di dalam ruang kelas / papan tulis / guru mengajar** pakai \`environment: "kelas"\`!
    - Cerita **gerbang / halaman / upacara sekolah** pakai \`environment: "sekolah"\`!
    - Cerita **warung / warteg / warkop / angkringan / tukang bakso / gorengan** pakai \`environment: "warung"\`!
    - Cerita **pos ronda / gardu / siskamling** pakai \`environment: "pos_ronda"\`!
    - Cerita **paket COD / kurir / antar paket / depan rumah** WAJIB pakai \`environment: "teras"\` (BUKAN \`"jalan"\`!).
  - **KONSISTENSI LATAR & MOOD MUTLAK**: SEMUA scene dalam 1 cerita pendek WAJIB memakai \`environment\` dan \`mood\` yang SAMA persis (JANGAN selang-seling \`paper\` / \`dusk\` / \`night\`!). Hanya pindah tempat/waktu bila narasi secara eksplisit menyebut "pindah ke..." atau "hari sudah malam".
  - Tetapkan warna baju, warna kulit, rambut, \`uniform\`, \`backpack\`, \`vehicle\`, \`helmet\`, & \`archetype\` yang SAMA persis untuk tokoh yang sama di seluruh scene. Jika sepeda/motor sempat kempes (\`bike: "flat"\` / \`vehicleFlat: true\`), pertahankan status kempes tersebut di scene berikutnya sampai ditambal!
  - **KAMERA WAJIB WIDE**: gunakan \`camera: "wide"\` untuk semua adegan cerita pendek (terutama saat ada 2+ karakter) supaya seluruh tubuh karakter dan latar terlihat utuh tanpa terpotong.
  - **JARAK AMAN ANTI-NUMPUK & SALING BERHADAPAN**:
    - 1 aktor: \`x: 0, z: 0.14, rotY: 0.12\`
    - 2 aktor: kiri \`x: -${twoActorGap}, z: 0.12, rotY: ${isPortraitRatio ? "0.68" : "0.72"}\`, kanan \`x: ${twoActorGap}, z: 0.08, rotY: -${isPortraitRatio ? "0.68" : "0.72"}\`
    - 3 aktor: kiri \`x: -${threeActorGap}, z: 0.18, rotY: ${isPortraitRatio ? "0.58" : "0.64"}\`, tengah-belakang \`x: 0, z: -0.46, rotY: 0\`, kanan \`x: ${threeActorGap}, z: 0.18, rotY: -${isPortraitRatio ? "0.58" : "0.64"}\`
  - **POSE HARUS SESUAI ADEGAN**: sesuaikan \`action\` setiap aktor dengan kata kerja/situasi narasi (jangan pakai \`"bicara"\` atau \`"idle"\` datar di semua scene!), gunakan \`"naik_sepeda"\` saat tokoh sedang menaiki/mengayuh sepeda (dan \`"naik_motor"\` saat sedang menaiki motor) agar tokoh benar-benar duduk di atas sadel sambil mengayuh, dan beri pose reaksi pada tokoh yang sedang mendengarkan.
  - **PROPS HARUS KETAT & RELEVAN**: JANGAN pasang \`prop: "buku"\` atau \`"hp"\` sembarangan jika adegan sedang jalan kaki, naik sepeda/motor, melambai, atau melihat jam — gunakan \`"none"\` jika tangan memang tidak memegang benda yang disebut narasi!
  - **JANGAN Gambar Properti 2D Melayang di Depan Wajah**: gunakan \`prop\`/\`vehicle\` 3D bawaan (\`"sepeda"\`, \`"motor"\`, \`"ojol"\`, \`"mobil"\`, \`"gerobak"\`, \`"paket"\`, \`"belanjaan"\`, \`"bola"\`, \`"payung"\`, \`"galon"\`, \`"kunci"\`, \`"helm"\`, \`"hp"\`, \`"uang"\`, \`"buku"\`, \`"kopi"\`, dll.) dan jangan menumpuk kotak/clipboard/kendaraan 2D di depan wajah tokoh!
  - **Zona aman**: jaga wajah tokoh di area 60% atas frame supaya subtitle di bawah (sekitar 72–82%) tidak pernah menutup wajah.
  - **Subtitle ringkas**: jaga tampilan maksimal 4 kata per baris saat menggambar \`s.drawSubtitle(1120)\`, kontras tinggi di atas gradasi bawah tipis, dan tanpa watermark/logo buatan di dalam frame.`
    : "";

  const isLockedStoryMode = isBlockyStoryStyle || isClayShortMovie;
  const lockedStoryMoodKey: "paper" | "dusk" | "night" = (() => {
    if (!isLockedStoryMode) return "paper";
    // Ignore accidental cycling ("paper" -> "dusk" -> "night") in scenes; only use "night" if majority genuinely describes night/horror
    const nightHits = scenes.filter((sc) =>
      /\b(horor|hantu|setan|listrik mati|lampu padam|malam hari ini|suasana malam|gelap gulita|hutan angker)\b/i.test(
        `${sc.headline || ""} ${sc.narasi || ""} ${sc.visualAction || ""}`
      )
    ).length;
    if (nightHits >= Math.max(2, Math.ceil(scenes.length * 0.5))) return "night";
    return "paper";
  })();

  const lockedStoryEnvHint = (() => {
    if (!isBlockyStoryStyle) return "";
    const allText = scenes.map((sc) => `${sc.headline || ""} ${sc.narasi || ""} ${sc.visualAction || ""}`).join(" ").toLowerCase();
    if (/\b(gang|lorong|perumahan|kampung|berangkat sekolah|ke sekolah|pulang sekolah|sepeda ontel|ontel|gowes|ban kempes|rantai lepas|bel sepeda)\b/.test(allText)) return "gang";
    if (/\b(di kelas|ruang kelas|papan tulis|bangku sekolah|guru mengajar|ulangan di kelas)\b/.test(allText)) return "kelas";
    if (/\b(gerbang sekolah|halaman sekolah|depan sekolah|upacara|tiang bendera)\b/.test(allText)) return "sekolah";
    if (/\b(warung|warteg|angkringan|warkop|gerobak|tukang bakso|mie ayam|gorengan|kantin)\b/.test(allText)) return "warung";
    if (/\b(pos ronda|gardu|ronda malam|siskamling|kentongan)\b/.test(allText)) return "pos_ronda";
    if (/\b(paket|cod|kurir|kardus|antar paket|terima paket|ongkir|resi|checkout|depan rumah|teras|pagar|bel rumah|ketok pintu|halaman rumah)\b/.test(allText)) return "teras";
    if (/\b(kamar|kasur|selimut|bantal|bangun tidur)\b/.test(allText)) return "kamar";
    if (/\b(dapur|kompor|panci|kulkas|wajan|memasak|masak di dapur)\b/.test(allText)) return "dapur";
    if (/\b(kantor|meja kerja|rapat kantor|deadline kantor|kampus)\b/.test(allText)) return "kantor";
    if (/\b(di jalan|jalanan|pasar|taman|halte|trotoar|naik motor|sepeda motor|ojol|naik mobil)\b/.test(allText)) return "jalan";
    return "ruang_tamu";
  })();

  const taskHeader =
    targetScenes.length === 1
      ? `Tulis ulang kode untuk SCENE ${start + 1} berikut agar tampil luar biasa memukau dan sesuai narasi.`
      : isLockedStoryMode
        ? `Tulis kode untuk ${targetScenes.length} scene berikut. WAJIB pakai SATU latar (${lockedStoryEnvHint || "sesuai cerita"}) & SATU mood (${lockedStoryMoodKey === "night" ? "night" : lockedStoryEnvHint === "teras" || lockedStoryEnvHint === "jalan" || lockedStoryEnvHint === "gang" || lockedStoryEnvHint === "sekolah" || lockedStoryEnvHint === "warung" || lockedStoryEnvHint === "pos_ronda" ? "day" : "interior"}) yang SAMA PERSIS di SEMUA scene, kamera "wide", dan jarak antar karakter aman tanpa menumpuk/terpotong!`
        : `Tulis kode untuk ${targetScenes.length} scene berikut. Setiap scene berdiri sendiri (hanya melihat \`s\` dan \`ctx\`). Variasikan komposisi dan gerakan antar scene secara kreatif (jangan monoton!), tapi jaga palet dan bahasa visual tetap satu video.`;

  const sceneTasks = targetScenes
    .map((sc, idx) => {
      const num = start + idx + 1;
      const dur = Number((Math.max(1.5, Number(sc.durationSec) || 4)).toFixed(2));
      const visualIdea = (sc.visualAction || sc.headline || sc.narasi || "").trim();
      const moodLabel = isLockedStoryMode
        ? resolveMoodLabel(lockedStoryMoodKey, 0) + " (KONSISTEN DI SEMUA SCENE — dilarang diganti ke dusk/night!)"
        : resolveMoodLabel(sc.sceneMood, start + idx);
      const timingLine = formatWordTimingsLine(sc);
      const revLine =
        revisionInstruction && revisionInstruction.trim()
          ? `\n- Catatan revisi kreator (WAJIB diterapkan): ${revisionInstruction.trim()}`
          : "";
      const poseLine =
        sc.characterPose && sc.characterPose !== "auto"
          ? `\n- Pose wajib karakter untuk scene ini: "${sc.characterPose}"`
          : "";
      const speakerLine = sc.speakerName?.trim()
        ? `\n- Tokoh pembicara scene ini: "${sc.speakerName.trim()}"${isBlockyStoryStyle ? " (WAJIB arahkan `speakingActorIndex` ke aktor ini agar bibirnya bergerak berbicara & reaksi tokoh lain selaras!)" : ""}`
        : "";
      const cameraLine = isLockedStoryMode
        ? `\n- Kamera wajib: "wide" (semua karakter utuh di dalam frame, jarak aman 2 aktor x=±${twoActorGap} / 3 aktor x=±${threeActorGap} & 0, tidak saling menumpuk!)`
        : "";
      const envLine = isBlockyStoryStyle
        ? `\n- Environment wajib (sama di semua scene): "${lockedStoryEnvHint}"`
        : "";
      const uploadedPhotoCount = Array.isArray(project.photos) ? project.photos.length : 0;
      const scenePhotoIdx =
        uploadedPhotoCount > 0
          ? typeof sc.photoIndex === "number" && sc.photoIndex >= 0
            ? sc.photoIndex % uploadedPhotoCount
            : (start + idx) % uploadedPhotoCount
          : -1;
      const wantsProductPhoto =
        uploadedPhotoCount > 0 &&
        (sc.motionPreset === "photo_showcase" ||
          (typeof sc.photoIndex === "number" && sc.photoIndex >= 0) ||
          /\b(produk|kemasan|botol|kotak|box|varian|promo|diskon|harga|order|pesan|beli|checkout|keranjang|foto|pamer)\b/i.test(
            `${sc.headline || ""} ${sc.narasi || ""} ${visualIdea}`
          ));
      const photoLine =
        uploadedPhotoCount > 0
          ? wantsProductPhoto
            ? `\n- Foto produk WAJIB (JANGAN gambar ulang produk manual!): tampilkan foto asli upload user indeks ${scenePhotoIdx} dengan \`s.drawPhoto(${scenePhotoIdx}, 120, 290, 480, 480, { frame: true, radius: 24, zoom: 1 + s.p * 0.06 })\` (sesuaikan animasi & badge di sekitarnya).`
            : `\n- Foto produk upload user tersedia (${uploadedPhotoCount} foto): jika adegan menampilkan produk, panggil \`s.drawPhoto(${scenePhotoIdx}, ...)\` daripada menggambar ilustrasi produk manual.`
          : "";
      return `### SCENE ${num}
- Teks narasi (diucapkan & tampil sebagai subtitle): "${(sc.narasi || sc.headline || "").trim()}"
- Ide visual: ${visualIdea}
- Kata kunci sorot (emphasis): ${sc.emphasis || "(pilih kata terpenting di kalimat)"}
- Tema latar: ${moodLabel}
- Durasi: ${dur} detik (gerakan mengisi seluruh durasi ini)
- Waktu kata diucapkan (detik dari awal scene): ${timingLine}${envLine}${cameraLine}${speakerLine}${poseLine}${photoLine}${revLine}`;
    })
    .join("\n\n");

  const markerExample = targetScenes
    .map((_, idx) => {
      const num = start + idx + 1;
      return `// ===== SCENE ${num} =====
// @advanced
// ...kode scene ini...`;
    })
    .join("\n\n");

  const staticContractBlock = buildStaticUniversalContractBlock();
  const photoDirectiveBlock = buildPhotoDirectiveBlock(project.photos);
  const projectSpecBlock = [
    styleBlock,
    photoDirectiveBlock,
    characterBlock.trim(),
    clayDirectorBlock.trim(),
    neonLineDirectorBlock.trim(),
    sciencePixelDirectorBlock.trim(),
    mixedCollageDirectorBlock.trim(),
    isometricEduDirectorBlock.trim(),
    blockyStoryDirectorBlock.trim(),
    customStyleDirectorBlock.trim(),
  ]
    .filter(Boolean)
    .join("\n\n");

  const dynamicUserPrompt = `## Tugas
${taskHeader}${prevDesc ? `\nScene sebelum ini: ${prevDesc} (sambung suasananya secara halus, jangan diulang persis).` : ""}

${sceneTasks}

## Format jawaban (penting)
Tulis SEMUA scene di dalam SATU blok kode \`\`\`js, dipisah baris penanda persis seperti ini:

\`\`\`js
${markerExample}
\`\`\`

Sebelum menjawab, cek: tidak ada Math.random, tidak ada state antar frame, latar dilukis penuh, subtitle wajib di-wrap 2 baris (pakai s.caption.lines / s.drawSubtitle atau loop kata, JANGAN 1 baris panjang ctx.fillText) dan terbaca jelas di dalam kanvas w=720, gaya konsisten di semua scene, WAJIB FACELESS, tidak ada bentuk terpotong aneh. Jangan tambahkan penjelasan di luar blok kode \`\`\`js.

=== AKHIR PERINTAH ===`;

  return {
    staticContractBlock,
    projectSpecBlock,
    dynamicUserPrompt,
  };
}

export function buildBatchScenePrompt(opts: BuildBatchPromptOptions): string {
  const parts = buildBatchScenePromptParts(opts);
  return `(Perintah ini panjang dan diakhiri baris "=== AKHIR PERINTAH ===". Kalau baris itu TIDAK ada di bagian paling akhir, berarti perintahnya terpotong saat ditempel: jangan kerjakan apa pun, jawab hanya dengan kalimat "PERINTAH TERPOTONG".)

${parts.staticContractBlock}

${parts.projectSpecBlock}

${parts.dynamicUserPrompt}`;
}

export function extractSfxCuesFromSceneCode(code: string, durationSec = 4): SfxCue[] {
  const cues: SfxCue[] = [];
  if (!code || typeof code !== "string") return cues;
  const regex = /\bs\.sfx\(\s*["'`]([a-zA-Z0-9_-]+)["'`]\s*,\s*([0-9.]+)(?:\s*,\s*([0-9.]+))?(?:\s*,\s*([0-9.]+))?\s*\)/g;
  let match: RegExpExecArray | null;
  const recentCounts = new Map<string, number>();
  const lastAt = new Map<string, number>();

  while ((match = regex.exec(code)) !== null) {
    const name = match[1].toLowerCase().trim();
    const rawSec = Number(match[2]);
    const atSec = Math.max(0.02, Math.min(Math.max(0.5, durationSec - 0.1), Number.isFinite(rawSec) ? rawSec : 0.25));
    const volume = match[3] ? Math.max(0.08, Math.min(1, Number(match[3]))) : 0.55;
    let pitch = match[4] ? Math.max(0.4, Math.min(2.4, Number(match[4]))) : 1;

    const prevTime = lastAt.get(name);
    if (prevTime !== undefined && Math.abs(atSec - prevTime) <= 0.65) {
      const streak = (recentCounts.get(name) || 0) + 1;
      recentCounts.set(name, streak);
      pitch = Math.min(2.2, Number((pitch * Math.pow(1.09, streak)).toFixed(2)));
    } else {
      recentCounts.set(name, 0);
    }
    lastAt.set(name, atSec);

    cues.push({ name, atSec, volume, pitch });
  }
  return cues.slice(0, 12);
}

export function validateSceneJsBlockDetailed(rawCode: string): { code: string | null; reason?: string } {
  let code = rawCode.trim();
  if (!code) return { code: null, reason: "Blok kode kosong." };
  if (code.length > 60000) return { code: null, reason: "Ukuran kode terlalu panjang (> 60.000 karakter)." };

  const cleaned = stripCommentsForCheck(code);
  const forbidMatch = cleaned.match(FORBIDDEN_PATTERN);
  if (forbidMatch) {
    return {
      code: null,
      reason: `Ditemukan API terlarang "${forbidMatch[0]}". Ganti/hapus pemakaian "${forbidMatch[0]}" (misalnya gunakan s.rand(i) sebagai pengganti Math.random).`,
    };
  }

  if (!/^\s*\/\/\s*@advanced\b/m.test(code)) {
    code = `// @advanced\n${code}`;
  }

  // Unwrap optional function(s, ctx) { ... } wrapper for syntax compilation test
  const lines = code.split(/\r?\n/);
  let idx = 0;
  while (idx < lines.length && (/^\s*$/.test(lines[idx]) || /^\s*\/\//.test(lines[idx]))) {
    idx++;
  }
  const rest = lines.slice(idx).join("\n").trim();
  const fnMatch = rest.match(
    /^(?:function(?:\s+[a-zA-Z0-9_$]+)?\s*\(\s*s\s*(?:,\s*ctx\s*)?\)\s*\{|\(\s*s\s*(?:,\s*ctx\s*)?\)\s*=>\s*\{)([\s\S]*)\}\s*;?\s*$/
  );
  const body = fnMatch ? fnMatch[1] : code;

  try {
    // eslint-disable-next-line no-new-func
    new Function(
      "ctx",
      "s",
      "__W",
      "__H",
      "__PALETTE",
      `"use strict";\nconst W = __W, H = __H, PALETTE = __PALETTE;\nreturn (function(){\n${body}\n})();`
    );
    return { code };
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    return {
      code: null,
      reason: `Sintaks JavaScript tidak valid (${detail}). Kemungkinan kode terpotong atau kurang tanda kurung.`,
    };
  }
}

export function validateSceneJsBlock(rawCode: string): string | null {
  return validateSceneJsBlockDetailed(rawCode).code;
}

export interface ParsedBatchSceneItem {
  sceneNumber: number;
  sceneIndex: number;
  code: string;
  sfxCues: SfxCue[];
}

export function parseBatchSceneJsResponse(
  rawText: string,
  scenes: SceneItem[],
  startIndex: number,
  expectedCount: number
): ParsedBatchSceneItem[] {
  const trimmed = rawText.trim();
  if (!trimmed) throw new Error("Jawaban kode animasi masih kosong.");
  if (/^PERINTAH TERPOTONG/i.test(trimmed)) {
    throw new Error('AI mendeteksi perintah terpotong saat ditempel. Klik "Salin prompt" lagi lalu tempel seluruhnya.');
  }

  // Extract fenced JS block if wrapped (or tolerate missing closing backticks if AI got cut off near end)
  const fenceMatch = trimmed.match(/```(?:javascript|js|ts)?\s*([\s\S]*?)(?:```|$)/i);
  const source = fenceMatch ? fenceMatch[1].trim() : trimmed;

  const markerRegex = /^\s*\/\/\s*=+\s*SCENE\s+(\d+)\s*=*\s*$/gim;
  const markers: { sceneNumber: number; headerEnd: number; headerStart: number }[] = [];
  let m: RegExpExecArray | null;
  while ((m = markerRegex.exec(source)) !== null) {
    markers.push({
      sceneNumber: Number(m[1]),
      headerStart: m.index,
      headerEnd: m.index + m[0].length,
    });
  }

  const results: ParsedBatchSceneItem[] = [];

  if (markers.length > 0) {
    for (let i = 0; i < markers.length; i++) {
      const cur = markers[i];
      const next = markers[i + 1];
      const blockBody = source.slice(cur.headerEnd, next ? next.headerStart : source.length).trim();
      const targetIdx = cur.sceneNumber - 1;
      if (targetIdx < 0 || targetIdx >= scenes.length) continue;
      const check = validateSceneJsBlockDetailed(blockBody);
      if (!check.code) {
        throw new Error(`Error di Scene ${cur.sceneNumber}: ${check.reason || "Kode tidak valid."}`);
      }
      const dur = scenes[targetIdx]?.durationSec || 4;
      results.push({
        sceneNumber: cur.sceneNumber,
        sceneIndex: targetIdx,
        code: check.code,
        sfxCues: extractSfxCuesFromSceneCode(check.code, dur),
      });
    }
  } else if (expectedCount === 1 || /\/\/\s*@advanced\b/.test(source)) {
    const check = validateSceneJsBlockDetailed(source);
    if (!check.code) {
      throw new Error(`Error di Scene ${startIndex + 1}: ${check.reason || "Kode animasi JS belum valid."}`);
    }
    const targetIdx = Math.max(0, Math.min(scenes.length - 1, startIndex));
    const dur = scenes[targetIdx]?.durationSec || 4;
    results.push({
      sceneNumber: targetIdx + 1,
      sceneIndex: targetIdx,
      code: check.code,
      sfxCues: extractSfxCuesFromSceneCode(check.code, dur),
    });
  }

  if (results.length === 0) {
    throw new Error(
      `Penanda // ===== SCENE ${startIndex + 1} ===== tidak ditemukan. Pastikan menyalin seluruh blok kode \`\`\`js dari AI.`
    );
  }

  return results;
}

export function buildBatchSceneFixPromptParts(opts: {
  errorMessage: string;
  pastedText: string;
  project: Pick<
    MotionProject,
    | "styleId"
    | "artDirectorStyle"
    | "brandAccentOverride"
    | "aspectRatio"
    | "scenes"
    | "subtitleStyle"
    | "subtitleScale"
    | "characterId"
    | "customCharacters"
    | "characterProfile"
  > & {
    goal?: string;
    photos?: { id?: string; name?: string }[];
  };
  activeStyle?: VisualStyle;
  sceneStartIndex: number;
  batchSize: number;
}): BatchPromptCacheParts {
  const { errorMessage, pastedText, project, activeStyle, sceneStartIndex, batchSize } = opts;
  const startNum = sceneStartIndex + 1;
  const endNum = Math.min(project.scenes.length, sceneStartIndex + batchSize);
  const snippet = pastedText.trim().slice(0, 12000);
  const baseParts = buildBatchScenePromptParts({
    project,
    activeStyle,
    sceneStartIndex,
    batchSize,
  });

  const dynamicUserPrompt = `(PERBAIKAN KODE SCENE ${startNum}${endNum > startNum ? `–${endNum}` : ""} — akhiri baca hingga "=== AKHIR PERINTAH ===")

Kode JavaScript Canvas 2D yang kamu berikan sebelumnya gagal divalidasi oleh engine Galore Motion dengan pesan error berikut:
ERROR: ${errorMessage}

Mohon PERBAIKI kode tersebut dan tulis ULANG seluruh scene batch ini (${startNum}${endNum > startNum ? ` sampai ${endNum}` : ""}) dengan patuh penuh pada aturan berikut:
1. Pastikan setiap scene diawali baris penanda persis: \`// ===== SCENE <N> =====\` dan baris berikutnya \`// @advanced\`.
2. Pastikan sintaks JavaScript 100% utuh dari awal hingga akhir (tidak terpotong, semua kurung kurawal \`{}\` dan kurung \`()\` tertutup rapi).
3. DILARANG menggunakan API browser/terlarang (window, document, globalThis, fetch, eval, Function, localStorage, setTimeout, setInterval, requestAnimationFrame, new Image, new Audio, DOM, prototype, __proto__, constructor, Math.random, performance, Date). Gunakan HANYA \`ctx\`, \`s\`, \`Math\`, \`Path2D\`.
4. Untuk angka acak gunakan \`s.rand(i)\`, untuk efek suara gunakan \`s.sfx(...)\`, dan untuk subtitle gunakan \`s.caption.words\` + \`s.caption.size\` + \`s.caption.maxWidth\`.

${snippet ? `Cuplikan jawabanmu yang error (perbaiki bagian yang bermasalah):\n\`\`\`js\n${snippet}\n\`\`\`\n` : ""}
Berikut spesifikasi batch scene yang harus ditulis ulang sampai tuntas (balas HANYA dengan SATU blok kode \`\`\`js lengkap):

${baseParts.dynamicUserPrompt}`;

  return {
    staticContractBlock: baseParts.staticContractBlock,
    projectSpecBlock: baseParts.projectSpecBlock,
    dynamicUserPrompt,
  };
}

export function buildBatchSceneFixPrompt(opts: {
  errorMessage: string;
  pastedText: string;
  project: Pick<
    MotionProject,
    | "styleId"
    | "artDirectorStyle"
    | "brandAccentOverride"
    | "aspectRatio"
    | "scenes"
    | "subtitleStyle"
    | "subtitleScale"
    | "characterId"
    | "customCharacters"
    | "characterProfile"
  > & {
    goal?: string;
    photos?: { id?: string; name?: string }[];
  };
  activeStyle?: VisualStyle;
  sceneStartIndex: number;
  batchSize: number;
}): string {
  const { errorMessage, pastedText, project, activeStyle, sceneStartIndex, batchSize } = opts;
  const startNum = sceneStartIndex + 1;
  const endNum = Math.min(project.scenes.length, sceneStartIndex + batchSize);
  const snippet = pastedText.trim().slice(0, 12000);
  const basePrompt = buildBatchScenePrompt({
    project,
    activeStyle,
    sceneStartIndex,
    batchSize,
  });

  return `(PERBAIKAN KODE SCENE ${startNum}${endNum > startNum ? `–${endNum}` : ""} — akhiri baca hingga "=== AKHIR PERINTAH ===")

Kode JavaScript Canvas 2D yang kamu berikan sebelumnya gagal divalidasi oleh engine Galore Motion dengan pesan error berikut:
ERROR: ${errorMessage}

Mohon PERBAIKI kode tersebut dan tulis ULANG seluruh scene batch ini (${startNum}${endNum > startNum ? ` sampai ${endNum}` : ""}) dengan patuh penuh pada aturan berikut:
1. Pastikan setiap scene diawali baris penanda persis: \`// ===== SCENE <N> =====\` dan baris berikutnya \`// @advanced\`.
2. Pastikan sintaks JavaScript 100% utuh dari awal hingga akhir (tidak terpotong, semua kurung kurawal \`{}\` dan kurung \`()\` tertutup rapi).
3. DILARANG menggunakan API browser/terlarang (window, document, globalThis, fetch, eval, Function, localStorage, setTimeout, setInterval, requestAnimationFrame, new Image, new Audio, DOM, prototype, __proto__, constructor, Math.random, performance, Date). Gunakan HANYA \`ctx\`, \`s\`, \`Math\`, \`Path2D\`.
4. Untuk angka acak gunakan \`s.rand(i)\`, untuk efek suara gunakan \`s.sfx(...)\`, dan untuk subtitle gunakan \`s.caption.words\` + \`s.caption.size\` + \`s.caption.maxWidth\`.

${snippet ? `Cuplikan jawabanmu yang error (perbaiki bagian yang bermasalah):\n\`\`\`js\n${snippet}\n\`\`\`\n` : ""}
Berikut spesifikasi lengkap scene yang harus ditulis ulang sampai tuntas (balas HANYA dengan SATU blok kode \`\`\`js lengkap):

${basePrompt}`;
}

export function isSceneVisualGenerated(scene?: SceneItem | null): boolean {
  if (!scene) return false;
  return Boolean(
    (scene.customVideoDataUrl && scene.customVideoDataUrl.trim()) ||
      (scene.customImageDataUrl && scene.customImageDataUrl.trim()) ||
      (scene.customCode && scene.customCode.trim())
  );
}

export interface SceneRunSlice {
  startIdx: number;
  count: number;
  batchIndex: number;
}

export function buildPendingSceneRuns(
  scenes: SceneItem[],
  chunkSize: number,
  options?: { rangeStart?: number; rangeEnd?: number; forceAll?: boolean }
): SceneRunSlice[] {
  const safeChunk = Math.max(1, Math.min(6, Number(chunkSize) || 1));
  const startBound = Math.max(0, options?.rangeStart ?? 0);
  const endBound = Math.min(scenes.length - 1, options?.rangeEnd ?? scenes.length - 1);
  const runs: SceneRunSlice[] = [];

  let i = startBound;
  while (i <= endBound) {
    if (!options?.forceAll && isSceneVisualGenerated(scenes[i])) {
      i++;
      continue;
    }
    const runStart = i;
    let runCount = 0;
    while (
      i <= endBound &&
      runCount < safeChunk &&
      (options?.forceAll || !isSceneVisualGenerated(scenes[i]))
    ) {
      runCount++;
      i++;
    }
    if (runCount > 0) {
      runs.push({
        startIdx: runStart,
        count: runCount,
        batchIndex: Math.floor(runStart / safeChunk),
      });
    }
  }
  return runs;
}

export function buildPromptProjectPayload(
  project: MotionProject,
  scenesOverride?: SceneItem[]
) {
  const sourceScenes = scenesOverride || project.scenes || [];
  return {
    styleId: project.styleId,
    artDirectorStyle: project.artDirectorStyle,
    brandAccentOverride: project.brandAccentOverride,
    aspectRatio: project.aspectRatio,
    subtitleStyle: project.subtitleStyle,
    subtitleScale: project.subtitleScale,
    characterId: project.characterId,
    customCharacters: project.customCharacters,
    characterProfile: project.characterProfile,
    goal: project.goal,
    photos: (project.photos || []).map((ph) => ({ id: ph.id, name: ph.name })),
    scenes: sourceScenes.map((sc) => ({
      ...sc,
      customImageDataUrl: undefined,
      customVideoDataUrl: undefined,
      audioDataUrl: undefined,
    })),
  };
}



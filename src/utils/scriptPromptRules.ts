import { GaloreGoalKey, resolveGoalProfile } from "./ideaPromptRules.ts";

export interface GoalScriptProfile {
  key: GaloreGoalKey;
  label: string;
  writerRole: string;
  flowBlueprint: string;
  categoryRules: string[];
}

export const GOAL_SCRIPT_PROFILES: Record<GaloreGoalKey, GoalScriptProfile> = {
  motivasi: {
    key: "motivasi",
    label: "Motivasi & Refleksi",
    writerRole: "penulis naskah video pendek motivasi dan refleksi berbahasa Indonesia",
    flowBlueprint:
      "hook yang langsung kena -> situasi nyata sehari-hari yang akrab -> sudut pandang baru lewat satu metafora -> satu langkah konkret yang bisa dicoba hari ini -> penutup yang membekas + ajakan.",
    categoryRules: [
      "Jaga SATU benang merah metafora benda nyata dari ide awal sampai akhir dan jelaskan artinya langsung — jangan disebut sekilas lalu ditinggal.",
      "Ganti istilah abstrak ('zona nyaman', 'potensi diri', 'sukses') dengan kejadian konkret yang terbayang: jam berapa, pegang apa, lagi ngapain.",
      "DILARANG berderet slogan pendek tanpa hubungan, kalimat perintah bertingkat ('Bangkit! Lawan! Gas!'), atau kutipan klise motivasi.",
    ],
  },
  edukasi: {
    key: "edukasi",
    label: "Edukasi & Konten Harian",
    writerRole: "penulis naskah video pendek fakta unik dan edukasi ringan berbahasa Indonesia",
    flowBlueprint:
      "hook (pertanyaan atau fakta mengejutkan) -> kenapa ini menarik buat penonton -> penjelasan bertahap pakai perbandingan benda sehari-hari -> fakta penutup / 'jadi, lain kali...' -> ajakan ringan.",
    categoryRules: [
      "Jaga SATU pertanyaan atau topik utama dari awal sampai akhir: tiap scene menambah satu potongan penjelasan, jangan loncat ke topik lain.",
      "Hanya pakai fakta yang benar dan umum diterima. DILARANG mengarang angka statistik, tahun, nama ilmuwan, atau penelitian.",
      "Jelaskan konsep rumit lewat perumpamaan benda sehari-hari yang langsung kebayang dalam satu kali dengar.",
    ],
  },
  storytelling: {
    key: "storytelling",
    label: "Storytelling & Cerita Pendek",
    writerRole: "penulis naskah cerita pendek fiksi realistis berbahasa Indonesia",
    flowBlueprint:
      "hook (momen genting atau rasa penasaran) -> siapa tokohnya dan apa yang dia mau -> masalah makin berat -> titik balik atau twist -> akhir yang membekas.",
    categoryRules: [
      "Jaga SATU tokoh (peran sehari-hari, tanpa nama selebritas) dan SATU konflik nyata dari awal sampai akhir.",
      "Pilih satu sudut pandang penutur ('aku' atau orang ketiga) dan pertahankan secara konsisten seperti orang bercerita ke teman — bukan menasihati.",
      "Masukkan detail nyata (tempat, jam, benda di tangan, atau dialog singkat tokoh dalam tanda kutip) dan biarkan pesan terasa dari kejadian, bukan ceramah panjang (maksimal 1 kalimat renungan penutup).",
    ],
  },
  short_movie_clay: {
    key: "short_movie_clay",
    label: "Short Movie 2D Clay (Faceless)",
    writerRole: "penulis skenario & sutradara film pendek stop-motion 2D claymation tanpa wajah (faceless)",
    flowBlueprint:
      "opening shot suasana panggung miniatur -> pengenalan karakter 2D clay faceless lewat gerak tubuh & properti -> konflik/kejadian pemicu -> klimaks & titik balik emosional -> shot penutup yang membekas.",
    categoryRules: [
      "Tulis adegan layaknya FILM PENDEK BERKARAKTER, bukan infografis atau slideshow motion: setiap scene menjelaskan posisi kamera (wide/medium/close-up), latar diorama clay, dan akting tubuh karakter clay faceless.",
      "Karakter 2D clay WAJIB FACELESS (kepala tanah liat halus tanpa mata, alis, hidung, atau mulut): gambarkan emosi lewat kemiringan kepala, bahu merosot, langkah kaki, genggaman tangan plastisin, serta pencahayaan (hangat/redup/kontras).",
      "Utamakan motionPreset 'kinetic_type' atau 'quote_callout' dengan headline sangat singkat (1-3 kata suasana atau judul adegan) dan kosongkan bullets/statValue agar layar penuh dipakai oleh akting karakter & panggung clay.",
    ],
  },
  short_movie_sitcom: {
    key: "short_movie_sitcom",
    label: "Short Movie Komedi Harian (Multi-Tokoh)",
    writerRole: "penulis skenario & sutradara serial komedi animasi 3D Blocky harian Indonesia dengan dialog multi-tokoh",
    flowBlueprint:
      "hook celetukan/kejadian panik langsung dari salah satu tokoh -> sahut-sahutan dialog cepat 2-4 tokoh membangun salah paham -> eskalasi lebay/absurd -> twist punchline ngakak (dengan jeda hening atau reaksi kaget) -> cliffhanger tipis / celetukan penutup khas sitkom.",
    categoryRules: [
      "Tulis sebagai DIALOG LANGSUNG ANTAR 2-4 TOKOH (BUKAN monolog narator tunggal!). Setiap scene diucapkan oleh SATU tokoh spesifik di field `speakerName` (pakai nama pendek orisinal & konsisten di semua scene, mis. `Raka`, `Ibu`, `Bapak`, `Dito`). Boleh selipkan 1 scene pendek `Narator` hanya jika benar-benar butuh transisi waktu.",
      "Isi field `speakerVoice` secara KONSISTEN per tokoh dari daftar suara Gemini: pria (`Puck`, `Fenrir`, `Charon`, `Orus`, `Zephyr`) dan wanita (`Aoede`, `Kore`, `Leda`). Contoh: Raka=`Puck`, Bapak=`Charon`, Ibu=`Aoede`, Dito=`Fenrir`, Adik=`Leda`. Setiap kali tokoh yang sama bicara lagi, `speakerVoice` WAJIB sama!",
      "Dialog wajib super natural, ceplas-ceplos, potongan cepat ala ngobrol harian Indonesia ('Loh?', 'Bentar deh', 'Astaga', 'Lah kan tadi...', 'Seriusan?', 'Udah deh!'), ekspresif dan ada jeda komedi.",
      "Untuk karakter 3D Blocky Story, boleh ekspresif penuh (mata melotot kaget, alis marah, mulut ngomong/teriak, cengir licik, keringat dingin) — fokus pada akting kamera close-up, over-the-shoulder, crash zoom saat punchline/twist!",
      "Utamakan motionPreset 'kinetic_type' atau 'quote_callout' dengan headline 1-3 kata judul beat adegan, kosongkan bullets/statValue agar layar 3D penuh karakter.",
    ],
  },
  tips: {
    key: "tips",
    label: "Tips & Tutorial Cepat",
    writerRole: "penulis naskah video pendek tips praktis berbahasa Indonesia yang langsung dipraktikkan",
    flowBlueprint:
      "hook (masalah nyata atau hasil yang diinginkan) -> kenapa cara biasa sering gagal -> langkah berurutan ('pertama', 'kedua', 'terakhir') -> hasil yang didapat -> ajakan simpan/coba hari ini.",
    categoryRules: [
      "Fokus pada SATU masalah nyata dan SATU rangkaian langkah konkret dari awal sampai akhir (1–2 scene per langkah).",
      "Setiap langkah wajib jelas: apa yang dilakukan, kapan waktunya, dan pakai benda/alat apa.",
      "Hindari nasihat abstrak, janji muluk ('pasti sukses'), atau langkah berisiko tinggi.",
    ],
  },
  umkm: {
    key: "umkm",
    label: "Promosi UMKM & Produk",
    writerRole: "penulis naskah video promosi produk & UMKM berbahasa Indonesia yang hangat dan persuasif",
    flowBlueprint:
      "hook (masalah harian pembeli atau daya tarik utama produk) -> detail fisik/bahan/keunggulan produk -> bukti pemakaian atau hitung nilai hemat -> ajakan beli/follow yang jelas.",
    categoryRules: [
      "Bicara seperti pemilik usaha atau teman yang merekomendasikan barang bagus — natural, jujur, jauh dari gaya iklan kaku.",
      "Jika ada foto produk pengguna, wajib manfaatkan preset 'photo_showcase' dengan photoIndex yang sesuai pada adegan pamer produk.",
      "Jangan mengarang klaim medis, BPOM, atau testimoni palsu; tonjolkan detail rasa, bahan, fungsi, atau promo nyata.",
    ],
  },
};

export const CONVERSATIONAL_CRAFT_RULES = [
  "Tulis narasi seperti orang beneran lagi NGOBROL SANTAI atau curhat ke teman dekat — BUKAN membaca artikel blog, pidato, atau teks AI. Rangkai dulu sebagai satu monolog utuh di kepala, baru potong per scene di jeda napas alami (kalimat boleh bersambung ke scene berikutnya).",
  "Pakai kosakata lisan sehari-hari yang akrab & membumi: 'kamu' (atau 'kita'/'aku' bila pas), 'gak', 'udah', 'aja', 'kok', 'sih', 'tuh', 'kan', 'jujur', 'padahal', 'ujung-ujungnya', 'kebiasaan', 'nyesel', plus kata sambung natural ('tapi', 'terus', 'makanya', 'nah', 'soalnya', 'eh').",
  "MASUKKAN detail kehidupan sehari-hari yang langsung kebayang biar terasa relate (mis. alarm HP bunyi 5 kali, scroll HP sampai jam 1 malam, kopi dingin di meja, saldo tinggal receh tanggal tua, grup WhatsApp sepi, antre di kasir minimarket, baru niat mau mulai tapi malah rebahan).",
  "Variasikan panjang kalimat biar ritmenya hidup — jangan seragam semua! Selipkan sesekali kalimat pendek celetukan (3–5 kata, mis. 'Pernah kan?' / 'Padahal simpel.' / 'Nah, ini dia.') di sela kalimat mengalir (8–14 kata).",
  "Boleh terdengar jujur & apa adanya (seperti orang yang juga pernah ngalamin), hindari nada menggurui atau sok bijak seperti motivator seminar.",
  "BLACKLIST KATA & POLA 'AI BANGET' (WAJIB DIHINDARI): 'Di era digital', 'Di zaman sekarang', 'Pernahkah kamu', 'Tahukah kamu', 'Mari kita simak', 'Yuk kita bahas', 'Pada dasarnya', 'Sejatinya', 'Pada akhirnya', 'Kesimpulannya', 'Intinya adalah', 'Kuncinya adalah', 'Yang perlu diingat', 'Lebih dari sekadar', 'Bukan hanya X, tapi juga Y', 'Menariknya,', 'Hebatnya,', 'Jangan salah,', 'Seringkali kita', 'Dalam kehidupan sehari-hari', 'langkah kecil menuju', 'versi terbaik', 'mindset', 'signifikan', 'fundamental', 'transformasi', 'ekspektasi', 'validasi', 'resiliensi', 'esensi', 'paradigma', 'manifestasi', 'kontemplasi', 'hakikat', 'persepsi', 'momentum', 'potensi', 'adalah', 'merupakan', 'oleh karena itu', 'sesungguhnya', 'dirimu'.",
  "CONTOH PERBANDINGAN — KAKU/AI (SALAH): 'Seringkali kita menunda pekerjaan karena ekspektasi kesempurnaan. Kuncinya adalah mulai dari langkah kecil menuju versi terbaik dirimu.' -> NATURAL/MANUSIA (BENAR): 'Niatnya jam delapan udah mulai kerja. Eh, malah keasyikan benerin meja sampai jam sepuluh. Padahal ya tinggal buka file-nya dulu, lima menit aja.'",
  "Satu kalimat satu maksud. Jika ada bacaan doa/ayat asing, tulis bacaan Latin di 'narasi' agar terbaca narator dengan fasih (atau huruf Arab jika diminta user).",
];

export const RETENTION_STRUCTURE_RULES = [
  "Hook (Scene 1): maksimal ~10-12 kata, langsung lempar kejadian nyata atau pertanyaan akrab yang bikin penonton mikir 'loh, ini gue banget!' — jangan dibuka dengan salam atau definisi.",
  "Lock-in (Scene 2, atau gabung di Scene 1 jika <= 4 scene): lanjutin obrolan dengan alasan santai kenapa ini relate dan worth disimak sampai habis (pengalaman nyata, perbandingan lucu, atau detail tak terduga).",
  "Urutan klimaks: untuk daftar fakta/poin yang urutannya bebas, taruh poin terkuat KEDUA di awal dan simpan yang PALING ngena mendekati akhir. Untuk tutorial berurutan atau cerita, tetap ikuti alur logisnya.",
  "Rehook alami (1-3 kali di titik peralihan penting, bukan tiap scene): pakai jembatan ngobrol santai seperti 'nah, lucunya di sini,' / 'tapi coba deh perhatiin,' / 'dan bagian terakhir ini yang paling sering kejadian.'",
  "Penutup (Scene terakhir): tutup seperti ngobrol selesai — 1 kalimat santai yang nempel + ajakan manusiawi (hindari 'Jangan lupa simpan & bagikan untuk inspirasi lainnya!'), durasi minimal 2,5 detik.",
];

export interface ScriptPromptOptions {
  goal: string;
  topic: string;
  ideaTitle?: string;
  ideaHook?: string;
  ideaOutline?: string;
  ideaVisualStyle?: string;
  durationPreset: string;
  sceneCount: number;
  closingNote?: string;
  photoCount?: number;
  aspectRatio?: string;
  styleName?: string;
  styleTagline?: string;
  isArtDirectorStyle?: boolean;
  includeSeo?: boolean;
  batchLabel?: string;
  characterMode?: "none" | "auto" | "preset";
  characterName?: string;
  characterDescription?: string;
}

export function buildDurationWordBudget(durationPreset: string, sceneCount: number): {
  wordsPerSceneHint: string;
  totalWordsApprox: number;
  avgSecPerScene: number;
} {
  const count = Math.max(3, Number(sceneCount) || 12);
  const minMatch = durationPreset.match(/(\d+)\s*(?:menit|mnt)/i);
  const secMatch = durationPreset.match(/(\d+)\s*(?:detik|dtk|s)/i);
  let targetSec = count * 4.25;
  if (minMatch) {
    targetSec = Number(minMatch[1]) * 60;
  } else if (secMatch) {
    targetSec = Number(secMatch[1]);
  }
  const avgSec = Math.max(2.5, Math.min(8, Math.round((targetSec / count) * 100) / 100));
  const avgWords = Math.max(5, Math.min(18, Math.round(avgSec * 2.25)));
  const minW = Math.max(4, avgWords - 3);
  const maxW = Math.min(20, avgWords + 3);
  return {
    wordsPerSceneHint: `sekitar ${avgWords} kata per scene (${minW}-${maxW} kata)`,
    totalWordsApprox: Math.round(avgWords * count),
    avgSecPerScene: avgSec,
  };
}

export function buildCategoryScriptInstructions(opts: ScriptPromptOptions): {
  profile: GoalScriptProfile;
  systemInstruction: string;
  promptBody: string;
} {
  const baseGoal = resolveGoalProfile(opts.goal);
  const profile = GOAL_SCRIPT_PROFILES[baseGoal.key];
  const count = Math.max(3, Number(opts.sceneCount) || 12);
  const budget = buildDurationWordBudget(opts.durationPreset, count);
  const photoCount = Math.max(0, Number(opts.photoCount) || 0);

  const ideaLines = [
    `- Jenis konten: ${profile.label}`,
    opts.ideaTitle ? `- Judul konsep: ${opts.ideaTitle}` : `- Topik: ${opts.topic || "Topik menarik sesuai jenis konten"}`,
    opts.ideaHook ? `- Hook awal: "${opts.ideaHook}"` : "",
    opts.ideaOutline ? `- Ringkasan isi/alur: ${opts.ideaOutline}` : "",
    opts.ideaVisualStyle ? `- Konsep metafora visual ide: ${opts.ideaVisualStyle}` : "",
    opts.isArtDirectorStyle
      ? `- Gaya visual studio: Art Director Otomatis (gaya baru) — rancang sendiri 1 gaya visual khas & unik (nama gaya, deskripsi tekstur/garis/pencahayaan/desain subtitle/tokoh faceless, dan 3 warna palet hex) yang paling kuat untuk ide ini.`
      : opts.styleName
        ? `- Gaya visual studio aktif: ${opts.styleName}${opts.styleTagline ? ` (${opts.styleTagline})` : ""}`
        : "",
    opts.characterMode === "preset" && opts.characterName
      ? `- Karakter aktif: ${opts.characterName} (${opts.characterDescription || "karakter faceless konsisten"}) — hadirkan tokoh ini di panggung sebagai figur 2D FACELESS (tanpa mata, alis, hidung, atau mulut) berinteraksi dengan benda nyata.`
      : opts.characterMode === "auto"
        ? `- Karakter aktif: Otomatis — rancang tokoh 2D FACELESS yang pas dengan peran & konteks tiap scene, selaras dengan narator.`
        : `- Karakter aktif: Tanpa karakter — fokus ke benda nyata & metafora visual, tanpa tokoh orang.`,
    `- Rasio video: ${opts.aspectRatio || "9:16"}`,
    `- Foto produk pengguna: ${photoCount} foto (${
      photoCount > 0
        ? `gunakan motionPreset "photo_showcase" dengan photoIndex 0..${photoCount - 1} di 1-2 scene relevan`
        : 'jangan gunakan "photo_showcase" karena tidak ada foto'
    })`,
  ]
    .filter(Boolean)
    .join("\n");

  const closingRule = opts.closingNote?.trim()
    ? `Catatan & ajakan penutup kreator (WAJIB dipakai menyatu alami di scene terakhir): "${opts.closingNote.trim()}"`
    : "Penutup: akhiri dengan ajakan ringan yang natural agar penonton menyimpan atau mengikuti akun.";

  const seoInstructions = opts.includeSeo
    ? `
## Metadata Upload & SEO ("seo")
Buat metadata siap posting yang nyambung dengan isi naskah (hindari hashtag generik seperti #viral, #fyp, #foryou, #trending, #explore):
- "title": judul YouTube/Shorts <= 70 karakter, taruh kata kunci utama yang sering dicari orang di depan + alasan jujur untuk klik.
- "description": 3 bagian rapi dipisah "\\n\\n": (1) pembuka 1-2 kalimat memuat kata kunci utama, (2) "Di video ini:" diikuti 3 poin singkat berawalan emoji (✅/💡/🎬) dipisah "\\n", (3) ajakan penutup spesifik.
- "short": caption 1-2 kalimat untuk TikTok/Reels (maks 150 karakter, beda dari judul, tanpa hashtag).
- "tags": 10-12 kata kunci pencarian huruf kecil tanpa "#".
- "hashtags": 4-6 hashtag spesifik & relevan huruf kecil tanpa spasi.`
    : "";

  const artDirectorInstructions = opts.isArtDirectorStyle
    ? `
## Rancangan Gaya Baru ("artDirectorStyle")
Karena mode Art Director Otomatis aktif, rancang SATU gaya visual khusus video ini di properti JSON \`"artDirectorStyle"\`:
- "name": nama gaya 2-4 kata yang berkarakter (mis. "Kanta Vektor Neon", "Diorama Kertas Hangat", "Cetak Biru Editorial").
- "description": paragraf ringkas 3-5 kalimat tentang estetika objek, pencahayaan, kedalaman, palet utama, arah gerakan, desain subtitle, dan representasi tokoh faceless.
- "palette": array tepat 3 kode hex kontras harmonis [latar utama, aksen utama, aksen kedua], mis. ["#0f172a", "#38bdf8", "#10b981"].
- "isDark": boolean apakah latar dominan gelap.`
    : "";

  const isClayMovie =
    profile.key === "short_movie_clay" || /clay/i.test(opts.styleName || "");
  const isSitcomMovie = profile.key === "short_movie_sitcom";

  const systemInstruction = [
    `Kamu adalah ${profile.writerRole} dan sutradara visual Galore Motion.`,
    isSitcomMovie
      ? "Susun skenario serial komedi harian multi-tokoh (2-4 karakter orisinal dengan dialog bolak-balik, ekspresi hidup di panggung 3D Blocky, twist lucu & cliffhanger). Setiap scene wajib punya `speakerName` dan `speakerVoice` yang konsisten per tokoh."
      : isClayMovie
        ? "Susun naskah film pendek per scene seperti skenario shot-by-shot untuk karakter 2D claymation tanpa wajah (faceless) di atas panggung miniatur yang sinematik."
        : "Susun naskah scene-per-scene yang terdengar seperti manusia berbicara akrab, bukan tulisan kaku, sambil mengarahkan visual 2D konkret tanpa wajah (faceless).",
    ...CONVERSATIONAL_CRAFT_RULES,
    ...profile.categoryRules,
  ].join("\n");

  const promptBody = `${
    isSitcomMovie
      ? `Susun skenario sitkom animasi pendek multi-tokoh (dialog 2-4 karakter bergantian) tepat ${count} scene dalam bahasa Indonesia.`
      : isClayMovie
        ? `Susun skenario film pendek animasi 2D claymation (faceless) tepat ${count} scene dalam bahasa Indonesia.`
        : `Susun naskah video motion graphics tepat ${count} scene dalam bahasa Indonesia.`
  }
${opts.batchLabel ? `\n[Bagian ${opts.batchLabel}]\n` : ""}
## Konteks Ide Terpilih
${ideaLines}

## Target Durasi & Ritme
- Target durasi keseluruhan: ${opts.durationPreset} (±${budget.totalWordsApprox} kata total, rata-rata ±${budget.avgSecPerScene} detik per scene).
- Panjang tiap scene: ${budget.wordsPerSceneHint} agar tempo ucapan seragam dan pas dengan durasi.
- ${closingRule}

## Alur Khusus Jenis Konten "${profile.label}"
- Pola alur: ${profile.flowBlueprint}
${profile.categoryRules.map((r) => `- ${r}`).join("\n")}

## Struktur Penahan Penonton
${RETENTION_STRUCTURE_RULES.map((r) => `- ${r}`).join("\n")}

## Aturan Gaya Bahasa Lisan
${CONVERSATIONAL_CRAFT_RULES.map((r) => `- ${r}`).join("\n")}

## Pengaturan Setiap Scene (Schema Galore Motion)
- "headline": ${isSitcomMovie || isClayMovie ? "judul adegan singkat 1-3 kata (untuk referensi sutradara; panggung film tetap fokus ke akting karakter)" : "teks besar singkat yang muncul di layar (2-5 kata kuat)."}
- "speakerName": ${isSitcomMovie ? 'WAJIB isi nama tokoh pendek & konsisten yang berbicara di scene ini (mis. "Raka", "Ibu", "Bapak", "Dito"). Jangan pakai nama karakter serial terkenal.' : 'kosongkan "" untuk konten 1 narator (atau isi nama tokoh bila ada dialog).'}
- "speakerVoice": ${isSitcomMovie ? 'WAJIB isi nama suara Gemini yang KONSISTEN per tokoh dari: "Puck", "Fenrir", "Charon", "Orus", "Zephyr" (cowok) atau "Aoede", "Kore", "Leda" (cewek).' : 'kosongkan "" atau nama suara sesuai tokoh.'}
- "narasi": ${isSitcomMovie ? "kalimat DIALOG langsung yang diucapkan tokoh di scene ini (natural, ceplas-ceplos, tanpa awalan nama tokoh karena nama sudah di field speakerName)." : "kalimat ucapan narator per scene yang nyambung mulus dengan scene sebelum & sesudahnya."}
- "emphasis": SATU kata paling penting dari "narasi" scene itu (tulis persis seperti di teks) untuk sorotan subtitle & micro zoom-punch kamera saat kata itu diucapkan.
- "camera": ${
    isSitcomMovie || isClayMovie
      ? 'WAJIB utamakan "pull" / "push" / "pan-left" / "pan-right" dengan framing WIDE (jauh) agar SELURUH karakter masuk utuh di dalam frame tanpa terpotong dan saling berjarak aman (tidak menumpuk). Hindari "crash" atau close-up ekstrem pada adegan 2+ karakter.'
      : 'arah gerak kamera panggung dari daftar: "push", "pull", "pan-left", "pan-right", "tilt-up", "tilt-down", "roll", "orbit", "crash", "handheld", "shake". ATURAN KETAT: dua scene berurutan DILARANG memakai "camera" yang sama! Pakai "crash" atau "shake" hanya untuk momen hook atau kejut (maksimal 1x tiap 4 scene), "orbit"/"push" untuk fokus penting, dan "pan-left"/"pan-right"/"tilt-up"/"tilt-down" untuk perpindahan alur.'
  }
- "visualAction": ${
    isSitcomMovie
      ? `arahan adegan komedi 3D Blocky 1-2 kalimat: pakai shot WIDE agar semua tokoh & latar terlihat jelas tanpa terpotong/menumpuk, tetapkan SATU latar tempat Indonesia yang KONSISTEN di semua scene (mis. "teras" untuk cerita paket/COD/kurir, "ruang tamu", "dapur", "kamar", "warung"), sebutkan siapa yang bicara, reaksi tokoh lain, POSE tubuh spesifik (melambai, menunjuk, mengetuk, memegang, duduk, jongkok, kaget, marah, tertawa, nangis, takut, tutup muka, berkacak pinggang, angkat bahu, geleng, mengangguk, garuk kepala, berjalan, berlari), ekspresi hidup, dan properti (HP, sapu, mangkok, paket, kopi, uang).`
      : isClayMovie
        ? `arahan adegan film pendek 1-2 kalimat: jenis shot (utamakan Wide agar semua karakter masuk frame), aksi karakter 2D clay tanpa wajah${opts.characterMode === "preset" && opts.characterName ? ` (${opts.characterName}: ${opts.characterDescription || ""})` : ""} (postur bahu, kemiringan kepala mulus, gerakan tangan plastisin), benda properti diorama, dan pencahayaan konsisten. WAJIB FACELESS: dilarang menggambar mata, alis, hidung, atau mulut pada karakter clay maupun benda.`
        : opts.characterMode === "preset" && opts.characterName
          ? `deskripsikan 1 kalimat pendek adegan karakter 2D FACELESS "${opts.characterName}" (${opts.characterDescription || ""}) yang berpose/berinteraksi dengan BENDA NYATA sesuai kata kunci narasi (mis. menunjuk grafik, memegang cangkir, melangkah). WAJIB FACELESS: kepala mulus tanpa mata, alis, hidung, atau mulut.`
          : opts.characterMode === "auto"
            ? 'deskripsikan 1 kalimat pendek adegan tokoh 2D FACELESS sesuai peran scene yang berinteraksi dengan BENDA NYATA sesuai narasi. WAJIB FACELESS: tanpa mata, alis, hidung, atau mulut.'
            : 'deskripsikan 1 kalimat pendek tentang BENDA NYATA spesifik & gerakan 2D-nya sesuai kata kunci narasi (mis. "koin jatuh memantul masuk ke celengan tanah liat", "kartu checklist muncul satu per satu lalu dicentang"). WAJIB FACELESS: dilarang menampilkan manusia atau menggambar mata/hidung/mulut pada benda apa pun; wujudkan tindakan manusia lewat benda nyata (sepatu melangkah, alarm berdering, cangkir kopi, laptop, buku).'
  }
- "visualCue": kosongkan "" atau isi subjudul penonton sangat singkat 2-4 kata (hanya untuk preset "kinetic_type" atau "quote_callout"). DILARANG menulis instruksi teknis seperti animasi/zoom/ikon/latar di visualCue.
- "motionPreset": ${
    isSitcomMovie || isClayMovie
      ? 'untuk film pendek/sitkom, utamakan "kinetic_type" atau "quote_callout" (kecuali adegan memang butuh "photo_showcase"). Hindari "checklist", "flowchart", atau "stat_counter" agar adegan tidak berubah jadi slide presentasi.'
      : 'variasi dinamis sepanjang video dari: "kinetic_type", "flowchart", "stat_counter", "split_compare", "photo_showcase", "checklist", "quote_callout". DILARANG memakai preset yang sama pada 2 scene berturut-turut agar komposisi panggung terus berganti.'
  }
- "illustration2d": pilih satu ID motif vektor paling relevan dari: "cat_box", "cozy_bed", "note_question", "stress_corner", "shield_wall", "heat_warm", "laptop_tabs", "clock_timer", "coffee_steam", "food_promo", "chart_growth", "lightbulb_idea", "brain_focus", "phone_viral", "money_save", "rocket_boost", "science_flask", "megaphone_cta", "heart_care", "book_story".
- "sceneMood": ${
    isSitcomMovie || isClayMovie
      ? 'WAJIB KONSISTEN — gunakan SATU nilai yang SAMA persis di SEMUA scene selama cerita masih di waktu & tempat yang sama (default: "paper" untuk siang/ruangan terang). DILARANG mengganti-ganti "paper" → "dusk" → "night" antar scene!'
      : 'gunakan "paper" sebagai default yang konsisten; hanya pakai "dusk" atau "night" jika topik memang membutuhkan kontras suasana.'
  }
- "statValue" & "statLabel": isi angka/fakta singkat + label 2-4 kata jika "motionPreset" adalah "stat_counter" (atau "" bila bukan).
- "bullets": WAJIB isi 2-3 poin singkat untuk "checklist"/"flowchart"; WAJIB isi tepat 2 poin ["Cara lama...", "Solusi baru..."] untuk "split_compare"; atau [] untuk preset lain.
- "photoIndex": angka 0..${Math.max(0, photoCount - 1)} jika "motionPreset" adalah "photo_showcase", atau -1.
- "durationSec": angka sekitar ${budget.avgSecPerScene} (antara 2.5 sampai 6.5 detik sesuai panjang narasi; scene terakhir minimal 2.5 detik).${artDirectorInstructions}${seoInstructions}`;

  return { profile, systemInstruction, promptBody };
}

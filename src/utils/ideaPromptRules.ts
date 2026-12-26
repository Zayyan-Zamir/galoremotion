export type GaloreGoalKey =
  | "motivasi"
  | "edukasi"
  | "storytelling"
  | "short_movie_clay"
  | "short_movie_sitcom"
  | "tips"
  | "umkm";

export interface GoalIdeaProfile {
  key: GaloreGoalKey;
  label: string;
  roleTitle: string;
  coreMandate: string[];
  requiredAngles: string[];
}

export const GALORE_GOALS = [
  "Motivasi & Refleksi",
  "Edukasi & Konten Harian",
  "Storytelling & Cerita Pendek",
  "Short Movie Komedi Harian (Multi-Tokoh)",
  "Short Movie 2D Clay (Faceless)",
  "Tips & Tutorial Cepat",
  "Promosi UMKM & Produk",
] as const;

export const GOAL_PROFILES: Record<GaloreGoalKey, GoalIdeaProfile> = {
  motivasi: {
    key: "motivasi",
    label: "Motivasi & Refleksi",
    roleTitle: "penulis konten video pendek motivasi dan refleksi berbahasa Indonesia",
    coreMandate: [
      "Setiap ide wajib punya satu pesan utama yang jelas dan bisa digambarkan lewat metafora benda sehari-hari yang mudah dikenali.",
      'Hindari perumpamaan dan kalimat klise: "tangga kesuksesan", "tetesan air melubangi batu", "kepompong jadi kupu-kupu", "pohon dari biji kecil", "gunung es", "proses tidak mengkhianati hasil", "1% setiap hari". Jika memakai benda umum, ambil sudut tak terduga.',
      "Isi field `outline` dengan pesan inti plus alur metafora dari pembuka hingga penutup dalam 1-2 kalimat lugas.",
    ],
    requiredAngles: [
      'Ide 1: metafora benda sehari-hari yang jarang dipakai (mis. efek domino atau barang di laci) · hook berupa tantangan langsung ke penonton · nada jenaka tapi ngena',
      'Ide 2: metafora mekanisme / tombol & sistem (atau kode & bug) · hook berupa mitos populer yang dipatahkan · nada hangat seperti kakak',
      'Ide 3: metafora benda fisik yang berubah kondisi (mis. es batu & suhu) · hook berupa kontradiksi tegas ("Berhenti X. Mulai Y.") · nada tegas membumi',
      "Ide 4: metafora gerak & ritme (mis. ombak, ayunan, atau kompas) · hook berupa perintah singkat 1-3 kata · nada tegas seperti pelatih",
      "Ide 5: metafora proses bertumbuh yang membumi (mis. menanam benih atau menyeduh kopi) · hook berupa percakapan jujur dengan diri sendiri · nada santai tapi kena",
    ],
  },
  edukasi: {
    key: "edukasi",
    label: "Edukasi & Konten Harian",
    roleTitle: "penulis konten video pendek fakta unik dan edukasi ringan berbahasa Indonesia",
    coreMandate: [
      'Setiap ide membahas SATU fakta, fenomena, atau pertanyaan "kenapa bisa begitu" yang jelas dan benar secara umum.',
      'DILARANG mengarang angka statistik, tahun, nama penelitian, atau kutipan palsu. Bila tidak pasti soal angka, pakai kata aman ("sekitar", "hampir", "banyak") atau jelaskan cara kerjanya dengan benda nyata.',
      "Isi field `outline` dengan fakta inti atau jawabannya secara runtut dalam 1-2 kalimat sederhana, dan wajib mudah divisualkan dengan objek nyata.",
    ],
    requiredAngles: [
      'Ide 1: hook "Kamu pasti pernah mengalami... tapi jarang tahu kenapa" · nada penasaran dan sedikit misterius',
      "Ide 2: hook mematahkan mitos populer yang sering disalahpahami orang · nada antusias seperti teman yang baru tahu fakta seru",
      "Ide 3: hook perbandingan ukuran, jarak, atau skala benda sehari-hari yang bikin kaget · nada ringan dan seru",
      'Ide 4: hook skenario "Bayangkan kalau..." dengan akibat nyata yang menarik · nada imajinatif tapi tetap masuk akal',
      "Ide 5: hook fakta paling mengejutkan langsung di kalimat pertama · nada cepat dan lugas",
    ],
  },
  storytelling: {
    key: "storytelling",
    label: "Storytelling & Cerita Pendek",
    roleTitle: "penulis cerita pendek fiksi realistis berbahasa Indonesia untuk video singkat",
    coreMandate: [
      'Setiap ide adalah SATU kisah pendek utuh: tokoh dengan peran sehari-hari yang jelas (mis. pengemudi ojol, kasir toko, anak kos, penjahit — bukan tokoh nyata atau selebritas), satu keinginan, satu konflik nyata, titik balik atau twist, dan pesan yang terasa dari kejadiannya (bukan khotbah).',
      "Isi field `outline` dengan ringkasan alur cerita + titik twist-nya dalam 1-2 kalimat yang mudah digambarkan lewat benda dan suasana nyata.",
      "Tokoh wajib digambarkan secara faceless dalam visual (tanpa detail mata, hidung, atau mulut; fokus siluet, postur, tangan, atau benda yang dipakai).",
    ],
    requiredAngles: [
      "Ide 1: hook berupa potongan dialog singkat yang menegangkan atau bikin penasaran · nada hangat seperti cerita pengantar malam",
      "Ide 2: hook berupa satu detail kecil yang terasa janggal di awal · nada ringan dengan twist tak terduga di akhir",
      "Ide 3: hook kalimat pembuka yang bikin penonton menebak-nebak nasib tokohnya · nada seru dengan kejutan di ujung",
      'Ide 4: hook berupa pengakuan jujur dari sudut pandang "aku" · nada akrab tapi punya belokan cerita di akhir',
      "Ide 5: hook yang membocorkan situasi akhir lebih dulu lalu mundur ke penyebabnya · nada tenang dan bikin merenung",
    ],
  },
  short_movie_clay: {
    key: "short_movie_clay",
    label: "Short Movie 2D Clay (Faceless)",
    roleTitle: "sutradara dan penulis naskah film pendek animasi stop-motion 2D claymation tanpa wajah (faceless)",
    coreMandate: [
      "Setiap ide adalah CERITA FILM PENDEK UTUH (bukan slide presentasi, infografis, atau daftar tips): ada tokoh karakter 2D clay tanpa wajah yang aktif bergerak di panggung diorama miniatur, punya keinginan jelas, konflik nyata, titik balik/twist, dan penutup berkesan.",
      "Karakter 2D clay WAJIB FACELESS (kepala tanah liat mulus tanpa mata, alis, hidung, maupun mulut): semua emosi wajib terpancar dari bahasa tubuh (bahu merosot, kepala miring, tangan plastisin gemetar/menggenggam benda), warna baju/topi/properti, serta tata cahaya diorama.",
      "Isi field `outline` dengan sinopsis adegan layaknya trailer film pendek (latar tempat miniatur, aksi karakter clay, konflik, dan ending twist), dan isi `visualStyle` dengan nuansa pencahayaan diorama clay + palet + framing adegan.",
    ],
    requiredAngles: [
      "Ide 1: Slice-of-life anak kos / pekerja malam · tokoh clay berjaket hangat di kamar miniatur jam 1 pagi · komedi hangat atau haru dari barang sehari-hari",
      "Ide 2: Misteri / horor ringan kamar atau lorong · cahaya lampu meja redup & bayangan panjang karakter clay · ketegangan yang berujung plot twist tak terduga",
      "Ide 3: Benda atau figur clay mungil di meja kerja / dapur (skala makro) · petualangan sunyi penuh gestur tangan & interaksi dengan properti nyata",
      "Ide 4: Drama dua karakter clay berseberangan (beda warna syal/topi) di halte, bangku taman, atau warung pinggir jalan · konflik kecil yang menyentuh hati",
      "Ide 5: Fabel / satir keseharian dengan tokoh clay berbentuk figur/hewan tanpa wajah · alur cepat dengan ironi halus dan penutup menohok",
    ],
  },
  short_movie_sitcom: {
    key: "short_movie_sitcom",
    label: "Short Movie Komedi Harian (Multi-Tokoh)",
    roleTitle: "penulis naskah serial animasi komedi kehidupan sehari-hari Indonesia multi-tokoh (sitkom pendek dialog)",
    coreMandate: [
      "Setiap ide adalah episode komedi pendek (sitkom slice-of-life Indonesia) dengan 2-4 tokoh tetap yang SALING BERDIALOG langsung (bukan 1 narator baca cerita!), lengkap dengan nama tokoh orisinal (mis. Raka, Ibu, Bapak, Dito, Rani, Om Heru — JANGAN meniru nama karakter serial lain).",
      "Cerita wajib super relate dengan kekacauan harian Indonesia: rebutan colokan, salah kirim chat grup keluarga, alasan telat, hemat tanggal tua, paket COD salah alamat, perang komentar tetangga, atau sok pintar yang berujung apes.",
      "Wajib punya mini plot twist absurd/ngakak di akhir atau cliffhanger tipis yang bikin penonton nunggu episode berikutnya.",
      "Isi field `outline` dengan premis konflik antar tokoh + siapa saja tokoh yang ngobrol + ending twist/cliffhanger dalam 2 kalimat padat, dan isi `visualStyle` dengan nuansa 3D Blocky Story rumah/lingkungan Indonesia yang hangat dan ekspresif.",
    ],
    requiredAngles: [
      "Ide 1: Kekacauan di ruang tamu / dapur bareng Ibu & anak · hook celetukan panik atau pertanyaan menyudutkan langsung di detik pertama · twist receh yang bikin ngakak",
      "Ide 2: Salah paham absurd antara Bapak & anak soal duit, HP, atau paket COD · dialog cepat saling ngeles · punchline mendadak",
      "Ide 3: Tongkrongan / kamar kos bareng 2-3 teman · satu sok tahu bikin ide nekat, satu panik, satu santai · ending apes atau cliffhanger",
      "Ide 4: Situasi publik akrab (warung, kasir, ojol, atau rapat RT) dengan 2-3 tokoh berbeda sifat · dialog ceplas-ceplos natural · twist tak terduga",
      "Ide 5: Drama kecil rumah tangga / kakak-adik berebut barang sepele (remote TV, charger, makanan terakhir) · saling tuding dramatis · klimaks lebay lalu hening jangkrik",
    ],
  },
  tips: {
    key: "tips",
    label: "Tips & Tutorial Cepat",
    roleTitle: "penulis konten video pendek tips praktis berbahasa Indonesia yang langsung bisa dicoba",
    coreMandate: [
      "Setiap ide berisi solusi praktis yang LANGSUNG bisa dipraktikkan setelah menonton: 1 masalah yang jelas + 2 sampai 4 langkah konkret yang urutannya gampang diikuti.",
      'Hindari tips berisiko (kesehatan medis, obat, atau investasi spekulatif) serta janji berlebihan seperti "pasti langsung berhasil 100%".',
      "Isi field `outline` dengan masalahnya diikuti ringkasan langkah konkretnya dalam 1-2 kalimat yang mudah divisualkan.",
    ],
    requiredAngles: [
      "Ide 1: hook menunjukkan hasil atau perubahannya dulu di awal, baru membuka caranya · nada jenaka dan praktis",
      "Ide 2: hook membocorkan trik sederhana yang jarang diketahui orang · nada tegas seperti pelatih",
      "Ide 3: hook pertanyaan langsung soal masalah yang sering dialami penonton · nada to-the-point tanpa basa-basi",
      "Ide 4: hook menyorot kesalahan kecil yang sering dilakukan banyak orang · nada santai seperti kakak",
      'Ide 5: hook dengan angka langkah di depan ("3 cara cepat...", "2 trik hemat...") · nada ringkas dan terstruktur',
    ],
  },
  umkm: {
    key: "umkm",
    label: "Promosi UMKM & Produk",
    roleTitle: "penulis ide video promosi produk dan UMKM berbahasa Indonesia yang natural dan bikin tertarik",
    coreMandate: [
      "Setiap ide menonjolkan keunggulan nyata produk/jasa secara membumi dan jujur, jauh dari bahasa iklan kaku atau janji berlebihan.",
      "Jika tersedia foto produk pengguna, rancang konsep yang memamerkan tampilan, tekstur, kemasan, atau momen pemakaian produk tersebut.",
      "Isi field `outline` dengan alur jualan dari masalah/daya tarik pembuka sampai ajakan bertindak (CTA) yang halus.",
    ],
    requiredAngles: [
      "Ide 1: hook dari masalah atau kerepotan harian calon pembeli lalu produk hadir sebagai jalan keluarnya · nada akrab dan relatable",
      "Ide 2: hook menyorot detail fisik, bahan, proses pembuatan, atau rasa/kualitas produk secara dekat · nada antusias dan bikin penasaran",
      "Ide 3: hook perbandingan sebelum vs sesudah memakai produk (atau cara lama vs cara praktis) · nada meyakinkan",
      "Ide 4: hook hitung nilai/hemat (mis. biaya per hari, porsi, atau awetnya pemakaian) · nada cerdas dan ramah di kantong",
      "Ide 5: hook momen paling pas menikmati/memakai produk + penawaran penutup yang jelas · nada hangat dan mengajak",
    ],
  },
};

export function resolveGoalProfile(goal: string | undefined): GoalIdeaProfile {
  const normalized = (goal || "").toLowerCase();
  if (
    normalized.includes("sitkom") ||
    normalized.includes("sitcom") ||
    normalized.includes("komedi harian") ||
    normalized.includes("multi-tokoh") ||
    normalized.includes("multi tokoh") ||
    normalized.includes("dialog")
  ) {
    return GOAL_PROFILES.short_movie_sitcom;
  }
  if (
    normalized.includes("clay") ||
    normalized.includes("short movie") ||
    normalized.includes("film pendek")
  ) {
    return GOAL_PROFILES.short_movie_clay;
  }
  if (normalized.includes("story") || normalized.includes("cerita") || normalized.includes("kisah")) {
    return GOAL_PROFILES.storytelling;
  }
  if (normalized.includes("tip") || normalized.includes("tutorial") || normalized.includes("cara")) {
    return GOAL_PROFILES.tips;
  }
  if (normalized.includes("edukasi") || normalized.includes("fakta") || normalized.includes("harian")) {
    return GOAL_PROFILES.edukasi;
  }
  if (
    normalized.includes("umkm") ||
    normalized.includes("promosi") ||
    normalized.includes("produk") ||
    normalized.includes("jualan")
  ) {
    return GOAL_PROFILES.umkm;
  }
  return GOAL_PROFILES.motivasi;
}

export function buildDurationPacingGuide(durationPreset: string, sceneCount: number): string {
  const count = Math.max(3, Number(sceneCount) || 12);
  if (count <= 7) {
    return `Durasi target ${durationPreset} (${count} scene — video pendek cepat): fokus pada SATU gagasan paling tajam tanpa bercabang.`;
  }
  if (count <= 15) {
    return `Durasi target ${durationPreset} (${count} scene — video sedang): siapkan satu gagasan utama lengkap dengan 2-3 contoh konkret atau alur sebab-akibat yang jelas.`;
  }
  return `Durasi target ${durationPreset} (${count} scene — video panjang): siapkan bahan cerita bertahap, beberapa poin penting, atau studi kasus agar alurnya kuat sampai akhir.`;
}

export const SIMPLE_LANGUAGE_RULES = [
  "Bahasa Indonesia obrolan sehari-hari yang natural, jujur, tidak kaku, tidak alay, dan langsung terasa relate kayak kejadian nyata (anak SMP sampai orang tua mengerti sekali dengar).",
  'DILARANG memakai kata & pola "AI banget": "Di era digital", "Di zaman sekarang", "Pernahkah kamu", "Tahukah kamu", "Mari kita simak", "Pada dasarnya", "Sejatinya", "Lebih dari sekadar", "Bukan hanya X tapi juga Y", "esensi", "eksistensi", "paradigma", "manifestasi", "resiliensi", "validasi", "ekspektasi", "transformasi", "signifikan", "fundamental", "kontemplasi", "hakikat", "entitas", "persepsi", "narasi", "fase", "momentum", "versi terbaik", "potensi", "makna hidup", "adalah", "merupakan", "dirimu". Ganti dengan kata sehari-hari.',
  'DILARANG kalimat puitis, menggurui, atau berbunga-bunga ("jiwa yang lelah", "langkah kecil menuju cahaya"). Gunakan situasi harian nyata yang kebayang (jam bangun pagi, tanggal tua, scroll HP malam, kopi dingin, antre kasir, chat belum dibalas).',
  'Hook pembuka ("hook") wajib terdengar seperti obrolan spontan manusia yang menghentikan scroll dalam 1 detik pertama: spesifik dan konkret (angka, jam, benda nyata, atau kebiasaan sehari-hari), tanpa clickbait kosong ("Wajib Tonton", "Viral", "Bikin Nangis", "Kisah Inspiratif", tanda seru berderet, atau emoji).',
  'Field "visualStyle" ditulis singkat dan lengkap dengan rumus: [gaya visual] + [pencahayaan/suasana] + [palet warna] + [komposisi] + [objek/adegan utama]. Bila ada figur manusia, wajib faceless (tanpa wajah/ekspresi).',
];

export interface IdeaPromptOptions {
  goal: string;
  topic: string;
  durationPreset: string;
  sceneCount: number;
  closingNote?: string;
  photoCount?: number;
  aspectRatio?: string;
  styleName?: string;
  styleTagline?: string;
  characterMode?: "none" | "auto" | "preset";
  characterName?: string;
  characterDescription?: string;
}

export function buildCategoryIdeaInstructions(opts: IdeaPromptOptions): {
  profile: GoalIdeaProfile;
  systemInstruction: string;
  promptBody: string;
} {
  const profile = resolveGoalProfile(opts.goal);
  const topicLine = opts.topic.trim()
    ? `"${opts.topic.trim()}" (dekati topik ini dari 5 sudut yang benar-benar berbeda di tiap ide)`
    : "(bebas: pilihkan 5 sudut topik paling segar dan relevan untuk jenis konten ini)";

  const styleContext = opts.styleName
    ? `${opts.styleName}${opts.styleTagline ? ` — ${opts.styleTagline}` : ""}`
    : "Gaya visual motion graphics bersih & modern";

  const noteLine = opts.closingNote?.trim()
    ? `Catatan / ajakan penutup (CTA): "${opts.closingNote.trim()}"`
    : "Catatan / ajakan penutup (CTA): Buat ajakan singkat yang natural sesuai akhir cerita/penjelasan.";

  const photoLine =
    (opts.photoCount ?? 0) > 0
      ? `Foto produk/referensi pengguna: ${opts.photoCount} foto tersedia (manfaatkan secara relevan di konsep visual).`
      : "Foto produk/referensi pengguna: 0 foto (andalkan ilustrasi 2D, tipografi kinetik, dan objek metafora nyata).";

  const charLine =
    opts.characterMode === "preset" && opts.characterName
      ? `Karakter / Tokoh pilihan kreator: ${opts.characterName} (${opts.characterDescription || "karakter faceless konsisten"}) — hadirkan tokoh ini secara konsisten (WAJIB tetap faceless: kepala mulus tanpa mata, hidung, atau mulut).`
      : opts.characterMode === "auto"
        ? "Karakter / Tokoh: Otomatis — rancang tokoh faceless sesuai peran & konteks tiap scene, selaras dengan narator."
        : "Karakter / Tokoh: Tanpa karakter — gunakan benda nyata & metafora visual, tanpa tokoh orang (kecuali alur cerita memaksa siluet faceless).";

  const isClayMovie = profile.key === "short_movie_clay";

  const systemInstruction = [
    `Kamu adalah ${profile.roleTitle} untuk Galore Motion.`,
    isClayMovie
      ? "Tugasmu merancang 5 ide film pendek animasi 2D claymation tanpa wajah (faceless) yang kuat secara cerita, sinematografi panggung miniatur, dan bahasa tubuh karakter tanah liat."
      : "Tugasmu merancang 5 ide video motion graphics yang tajam, spesifik, mudah divisualkan dengan objek nyata, dan langsung dimengerti sekali dengar.",
    ...profile.coreMandate,
    ...SIMPLE_LANGUAGE_RULES,
  ].join("\n");

  const promptBody = `Buatkan tepat 5 ide video pendek untuk jenis konten "${profile.label}".

Konteks proyek Galore Motion:
- Topik / kata kunci: ${topicLine}
- Gaya visual aktif: ${styleContext}
- ${charLine}
- ${buildDurationPacingGuide(opts.durationPreset, opts.sceneCount)}
${opts.aspectRatio ? `- Rasio layar: ${opts.aspectRatio}\n` : ""}- ${photoLine}
- ${noteLine}

Aturan khusus jenis konten "${profile.label}":
${profile.coreMandate.map((m) => `- ${m}`).join("\n")}

Aturan bahasa & hook:
${SIMPLE_LANGUAGE_RULES.map((r) => `- ${r}`).join("\n")}

Sudut wajib untuk ke-5 ide (ide ke-1 memakai bahan #1, ide ke-2 memakai bahan #2, dst. — boleh ditafsirkan kreatif namun wajib kontras satu sama lain):
${profile.requiredAngles.map((a) => `${a}`).join("\n")}`;

  return { profile, systemInstruction, promptBody };
}

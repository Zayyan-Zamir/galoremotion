import { Illustration2dId, MotionPreset, MotionProject, SceneItem, SceneMood, VideoIdea } from "../types/motion";

const VALID_PRESETS: MotionPreset[] = [
  "kinetic_type",
  "flowchart",
  "stat_counter",
  "split_compare",
  "photo_showcase",
  "checklist",
  "quote_callout",
];

const VALID_2D_IDS = new Set<Illustration2dId>([
  "auto",
  "none",
  "cat_box",
  "cozy_bed",
  "note_question",
  "stress_corner",
  "shield_wall",
  "heat_warm",
  "laptop_tabs",
  "clock_timer",
  "coffee_steam",
  "food_promo",
  "chart_growth",
  "lightbulb_idea",
  "brain_focus",
  "phone_viral",
  "money_save",
  "rocket_boost",
  "science_flask",
  "megaphone_cta",
  "heart_care",
  "book_story",
]);

export function buildIdeasPrompt(project: MotionProject): string {
  const topicLine = project.topic.trim()
    ? project.topic.trim()
    : "(bebas: pilihkan topik segar yang paling relevan dengan jenis konten ini)";
  const noteLine = project.closingNote.trim()
    ? `Catatan / ajakan penutup: "${project.closingNote.trim()}"`
    : "Catatan penutup: Buat CTA singkat yang natural.";

  return `Kamu adalah creative director video pendek Galore Motion.
Buatkan 4 ide video motion graphics dalam bahasa Indonesia yang natural, segar, dan engaging.

Detail proyek:
- Jenis konten: ${project.goal}
- Topik: ${topicLine}
- Target durasi: ${project.durationPreset} (${project.sceneCount} scene)
- Rasio layar: ${project.aspectRatio}
- Foto produk tersedia: ${project.photos.length} foto
- ${noteLine}

PENTING: Balas HANYA dengan blok JSON valid dengan format persis seperti di bawah ini (tanpa teks tambahan di luar blok JSON):
\`\`\`json
{
  "ideas": [
    {
      "id": "ide-1",
      "title": "Judul konsep singkat 4-8 kata",
      "hook": "Kalimat pembuka 3 detik pertama yang bikin penasaran",
      "angle": "Sudut pandang / format penyampaian",
      "emotion": "Nuansa emosi audiens",
      "outline": "Ringkasan alur cerita dari awal sampai CTA akhir"
    }
  ]
}
\`\`\``;
}

export function buildScriptPrompt(project: MotionProject, selectedIdea: VideoIdea | null): string {
  const ideaBlock = selectedIdea
    ? `- Judul konsep: ${selectedIdea.title}\n- Hook: ${selectedIdea.hook}\n- Alur: ${selectedIdea.outline}`
    : `- Topik: ${project.topic || project.title}`;

  return `Kamu adalah penulis naskah dan sutradara visual Galore Motion.
Susun naskah video motion graphics tepat ${project.sceneCount} scene dalam bahasa Indonesia.

Detail proyek:
- Jenis konten: ${project.goal}
${ideaBlock}
- Target durasi total: ${project.durationPreset}
- Catatan & ajakan penutup: "${project.closingNote || "Ikuti untuk video bermanfaat lainnya."}"
- Foto produk tersedia: ${project.photos.length} (gunakan photoIndex 0..${Math.max(0, project.photos.length - 1)} bila ada, atau -1 jika tidak ada)

Pilihan motionPreset yang valid:
"kinetic_type", "flowchart", "stat_counter", "split_compare", "photo_showcase", "checklist", "quote_callout".

Pilihan illustration2d yang valid:
"cat_box", "cozy_bed", "note_question", "stress_corner", "shield_wall", "heat_warm", "laptop_tabs", "clock_timer", "coffee_steam", "food_promo", "chart_growth", "lightbulb_idea", "brain_focus", "phone_viral", "money_save", "rocket_boost", "science_flask", "megaphone_cta", "heart_care", "book_story".

Aturan penting field tiap scene:
- "headline": teks besar singkat di layar (2–5 kata).
- "narasi": kalimat ucapan narator yang natural (~9–13 kata agar pas ±4,25 detik per scene).
- "visualCue": isi "" atau subjudul penonton sangat singkat (2–4 kata saja). DILARANG menulis instruksi kamera/animasi/ilustrasi (misal "animasi berputar", "ikon jempol", "layar terbelah").
- "sceneMood": bergantian di antara "paper", "dusk", "night".
- "bullets": WAJIB isi 2–3 poin singkat untuk "checklist"/"flowchart"; WAJIB isi tepat 2 poin ["Cara lama...", "Solusi baru..."] untuk "split_compare"; atau [] untuk preset lain.

PENTING: Balas HANYA dengan blok JSON valid seperti format berikut:
\`\`\`json
{
  "scenes": [
    {
      "id": "sc-1",
      "headline": "Teks besar di layar (2-5 kata)",
      "narasi": "Kalimat ucapan narator yang natural (9-13 kata)",
      "visualCue": "",
      "motionPreset": "kinetic_type",
      "illustration2d": "lightbulb_idea",
      "sceneMood": "paper",
      "statValue": "",
      "statLabel": "",
      "bullets": [],
      "photoIndex": -1,
      "durationSec": 4.25
    }
  ]
}
\`\`\``;
}

function extractJsonBlock(raw: string): unknown {
  const trimmed = raw.trim();
  const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fencedMatch ? fencedMatch[1].trim() : trimmed;

  try {
    return JSON.parse(candidate);
  } catch {
    const firstBrace = candidate.indexOf("{");
    const lastBrace = candidate.lastIndexOf("}");
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      return JSON.parse(candidate.slice(firstBrace, lastBrace + 1));
    }
    const firstBracket = candidate.indexOf("[");
    const lastBracket = candidate.lastIndexOf("]");
    if (firstBracket !== -1 && lastBracket > firstBracket) {
      return JSON.parse(candidate.slice(firstBracket, lastBracket + 1));
    }
    throw new Error("Format jawaban belum terbaca sebagai JSON.");
  }
}

export function parseIdeasResponse(rawText: string): VideoIdea[] {
  const text = rawText.trim();
  if (!text) throw new Error("Jawaban AI masih kosong.");

  try {
    const parsed = extractJsonBlock(text);
    const list = Array.isArray(parsed)
      ? parsed
      : (parsed as { ideas?: unknown[] })?.ideas;

    if (Array.isArray(list) && list.length > 0) {
      return list.map((item, idx) => {
        const obj = (item || {}) as Record<string, unknown>;
        return {
          id: String(obj.id || `ide-${Date.now()}-${idx}`),
          title: String(obj.title || obj.judul || `Ide Video ${idx + 1}`),
          hook: String(obj.hook || obj.pembuka || "Pernah merasakan hal ini setiap hari?"),
          angle: String(obj.angle || obj.sudut || "Edukasi Praktis"),
          emotion: String(obj.emotion || obj.emosi || "Relatable"),
          outline: String(obj.outline || obj.alur || obj.ringkasan || ""),
        };
      });
    }
  } catch {
    // Fallback to plain numbered text parsing if user pasted non-JSON response
  }

  // Plain-text fallback parser (numbered sections like "1. ...")
  const blocks = text
    .split(/\n(?=\s*(?:\d+[\.\)]|\*\*Ide\s*\d+|Ide\s*\d+))/i)
    .map((b) => b.trim())
    .filter((b) => b.length > 12);

  if (blocks.length > 0) {
    return blocks.slice(0, 6).map((block, idx) => {
      const lines = block
        .split("\n")
        .map((l) => l.replace(/^\s*(?:\d+[\.\)]|[-*•])\s*/, "").replace(/\*\*/g, "").trim())
        .filter(Boolean);
      const title = lines[0]?.slice(0, 75) || `Ide Video ${idx + 1}`;
      const hookLine = lines.find((l) => /hook|pembuka/i.test(l));
      const hook = hookLine
        ? hookLine.replace(/^[^:]+:\s*/i, "").replace(/^[“"]|[”"]$/g, "")
        : lines[1] || title;
      const outline = lines.slice(1).join(" ").slice(0, 220);

      return {
        id: `ide-txt-${Date.now()}-${idx}`,
        title,
        hook,
        angle: "Hasil Tempel AI",
        emotion: "Praktis",
        outline: outline || title,
      };
    });
  }

  throw new Error(
    "Format jawaban belum dikenali. Pastikan kamu menyalin seluruh jawaban JSON dari Gemini, ChatGPT, atau Claude."
  );
}

function sanitizeRelayCue(raw: string, preset: MotionPreset): string {
  if (preset !== "kinetic_type" && preset !== "quote_callout") return "";
  const trimmed = raw.trim();
  if (!trimmed) return "";
  const words = trimmed.split(/\s+/).filter(Boolean);
  if (trimmed.length > 36 || words.length > 4 || /[,;:()[\]{}]/.test(trimmed)) return "";
  if (
    /\b(animasi|efek|transisi|zoom|geser|slide|fade|muncul|menampilkan|terlihat|tampak|berputar|melayang|berkedip|menyala|berdenyut|ilustrasi|gambar|foto|ikon|icon|simbol|emoji|logo|karakter|kartun|layar|background|latar|tengah|pojok|kiri|kanan|tombol|indikator|panah|garis|kotak|kartu|grafik|diagram|tipografi|kinetik|counter|checklist|flowchart|callout|quote)\b/i.test(
      trimmed
    )
  ) {
    return "";
  }
  return trimmed;
}

export function parseScriptResponse(rawText: string): SceneItem[] {
  const text = rawText.trim();
  if (!text) throw new Error("Jawaban AI masih kosong.");

  const parsed = extractJsonBlock(text);
  const list = Array.isArray(parsed)
    ? parsed
    : (parsed as { scenes?: unknown[] })?.scenes;

  if (!Array.isArray(list) || list.length === 0) {
    throw new Error("Tidak ditemukan daftar scene di jawaban AI. Pastikan memakai prompt naskah Galore Motion.");
  }

  const moods: SceneMood[] = ["paper", "dusk", "night"];

  return list.map((item, idx) => {
    const obj = (item || {}) as Record<string, unknown>;
    const rawPreset = String(obj.motionPreset || "kinetic_type") as MotionPreset;
    const motionPreset = VALID_PRESETS.includes(rawPreset) ? rawPreset : "kinetic_type";
    const rawIllus = String(obj.illustration2d || "auto") as Illustration2dId;
    const illustration2d = VALID_2D_IDS.has(rawIllus) ? rawIllus : "auto";
    const rawMood = String(obj.sceneMood || "").toLowerCase();
    const sceneMood: SceneMood =
      rawMood === "paper" || rawMood === "dusk" || rawMood === "night"
        ? (rawMood as SceneMood)
        : moods[idx % moods.length];
    const bullets = Array.isArray(obj.bullets) ? obj.bullets.map((b) => String(b).trim()).filter(Boolean) : [];
    const headline = String(obj.headline || obj.judul || `Scene ${idx + 1}`).trim();

    return {
      id: String(obj.id || `sc-${Date.now()}-${idx}`),
      headline,
      narasi: String(obj.narasi || obj.script || obj.text || ""),
      visualCue: sanitizeRelayCue(String(obj.visualCue || obj.visual || ""), motionPreset),
      motionPreset,
      illustration2d,
      sceneMood,
      statValue: String(obj.statValue || ""),
      statLabel: String(obj.statLabel || ""),
      bullets:
        motionPreset === "split_compare" && bullets.length < 2
          ? [bullets[0] || "Cara lama yang ribet", headline || "Solusi lebih praktis"]
          : bullets,
      photoIndex: typeof obj.photoIndex === "number" ? obj.photoIndex : -1,
      durationSec: Math.max(2, Math.min(15, Number(obj.durationSec) || 4.25)),
    };
  });
}

import {
  ArtDirectorSpec,
  CameraMotion,
  Illustration2dId,
  MotionPreset,
  MotionProject,
  SceneItem,
  SceneMood,
  VideoIdea,
  VideoSeoMetadata,
  VisualStyle,
  VoiceName,
} from "../types/motion";
import { resolveCharacterSpec } from "../data/presets";
import { buildCategoryIdeaInstructions } from "./ideaPromptRules";
import { buildCategoryScriptInstructions } from "./scriptPromptRules";

const VALID_PRESETS: MotionPreset[] = [
  "kinetic_type",
  "chat_bubble",
  "flowchart",
  "stat_counter",
  "split_compare",
  "photo_showcase",
  "checklist",
  "quote_callout",
];

const VALID_CAMERAS = new Set<CameraMotion>([
  "auto",
  "push",
  "pull",
  "pan-left",
  "pan-right",
  "tilt-up",
  "tilt-down",
  "roll",
  "orbit",
  "crash",
  "handheld",
  "shake",
]);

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

export function buildIdeasPrompt(project: MotionProject, activeStyle?: VisualStyle): string {
  const charSpec = resolveCharacterSpec(project);
  const topicToSend = project.seriesTitle
    ? `${project.topic || "Ide episode baru"} (Mode Seri: "${project.seriesTitle}" - Episode ${project.episodeNumber || 1}. Karakter/Latar: "${project.characterProfile || "-"}")`
    : project.topic;

  const { systemInstruction, promptBody } = buildCategoryIdeaInstructions({
    goal: project.goal,
    topic: topicToSend,
    durationPreset: project.durationPreset,
    sceneCount: project.sceneCount,
    closingNote: project.closingNote,
    photoCount: project.photos.length,
    aspectRatio: project.aspectRatio,
    styleName: activeStyle?.name,
    styleTagline: activeStyle?.tagline,
    characterMode: charSpec.mode,
    characterName: charSpec.name,
    characterDescription: charSpec.description,
  });

  return `(Perintah ini panjang dan diakhiri baris "=== AKHIR PERINTAH ===". Jika baris penutup tersebut TIDAK ada di bagian paling akhir, berarti teks terpotong saat ditempel: jangan kerjakan apa pun, cukup balas "PERINTAH TERPOTONG".)

${systemInstruction}

## Tugas
${promptBody}

PENTING: Balas HANYA dengan satu blok kode \`\`\`json valid berisi tepat 5 objek di dalam "ideas" (tanpa penjelasan atau teks tambahan di luar blok JSON):
\`\`\`json
{
  "ideas": [
    {
      "id": "ide-1",
      "title": "Judul singkat 4-8 kata",
      "hook": "Kalimat pembuka 1 detik pertama yang langsung bikin penasaran",
      "angle": "Sudut penyampaian & nada yang dipakai",
      "emotion": "Nuansa emosi audiens (mis. Penasaran, Hangat, Praktis, Jenaka)",
      "outline": "Ringkasan isi/alur dari awal sampai akhir (1-2 kalimat lugas)",
      "visualStyle": "gaya + pencahayaan + palet warna + komposisi + objek atau metafora utama"
    }
  ]
}
\`\`\`

=== AKHIR PERINTAH ===`;
}

export function buildScriptPrompt(
  project: MotionProject,
  selectedIdea: VideoIdea | null,
  activeStyle?: VisualStyle
): string {
  const isArtDirector = project.styleId === "art_director";
  const charSpec = resolveCharacterSpec(project);
  const topicToSend = project.seriesTitle
    ? `${project.topic || project.title} (Mode Seri: "${project.seriesTitle}" - Episode ${project.episodeNumber || 1}. Karakter/Latar: "${project.characterProfile || "-"}")`
    : project.topic || project.title;

  const { systemInstruction, promptBody } = buildCategoryScriptInstructions({
    goal: project.goal,
    topic: topicToSend,
    ideaTitle: selectedIdea?.title || project.topic || project.title,
    ideaHook: selectedIdea?.hook || "",
    ideaOutline: selectedIdea?.outline || "",
    ideaVisualStyle: selectedIdea?.visualStyle || "",
    durationPreset: project.durationPreset,
    sceneCount: project.sceneCount,
    closingNote: project.closingNote,
    photoCount: project.photos.length,
    aspectRatio: project.aspectRatio,
    styleName: activeStyle?.name,
    styleTagline: activeStyle?.tagline,
    isArtDirectorStyle: isArtDirector,
    includeSeo: true,
    characterMode: charSpec.mode,
    characterName: charSpec.name,
    characterDescription: charSpec.description,
  });

  const artDirSnippet = isArtDirector
    ? `  "artDirectorStyle": {
    "name": "Nama Gaya Unik 2-4 Kata",
    "description": "Deskripsi gaya visual, tekstur, pencahayaan, gerakan, desain subtitle, dan representasi faceless.",
    "palette": ["#0f172a", "#38bdf8", "#10b981"],
    "isDark": true
  },
`
    : "";

  return `(Perintah ini panjang dan diakhiri baris "=== AKHIR PERINTAH ===". Jika baris penutup tersebut TIDAK ada di bagian paling akhir, berarti teks terpotong saat ditempel: jangan kerjakan apa pun, cukup balas "PERINTAH TERPOTONG".)

${systemInstruction}

## Tugas
${promptBody}

PENTING: Pastikan semua "narasi" dibaca terdengar seperti orang beneran cerita santai (bukan gaya AI/buku/artikel motivasi, ada detail keseharian yang relate). Balas HANYA dengan satu blok kode \`\`\`json valid persis seperti format berikut (tanpa penjelasan atau teks tambahan di luar blok JSON):
\`\`\`json
{
${artDirSnippet}  "seo": {
    "title": "Judul pencarian YouTube/Shorts <= 70 karakter",
    "description": "Pembuka kata kunci utama\\n\\nDi video ini:\\n✅ Poin 1\\n💡 Poin 2\\n🎬 Poin 3\\n\\nAjakan penutup spesifik",
    "short": "Caption 1-2 kalimat untuk TikTok/Reels (maks 150 karakter, tanpa hashtag)",
    "tags": ["kata kunci 1", "kata kunci 2"],
    "hashtags": ["#spesifik1", "#spesifik2"]
  },
  "scenes": [
    {
      "id": "sc-1",
      "headline": "Teks besar di layar (2-5 kata)",
      "speakerName": "",
      "speakerVoice": "",
      "narasi": "Kalimat ngobrol natural yang relate sehari-hari & nyambung antar scene",
      "emphasis": "kata",
      "camera": "push",
      "visualAction": "Deskripsi 1 kalimat benda nyata & gerakannya (tanpa manusia/wajah)",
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
\`\`\`

=== AKHIR PERINTAH ===`;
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
  if (/^PERINTAH TERPOTONG/i.test(text)) {
    throw new Error(
      'AI mendeteksi prompt terpotong saat ditempel. Klik "Salin prompt" lagi lalu tempel seluruh teksnya.'
    );
  }

  try {
    const parsed = extractJsonBlock(text);
    const list = Array.isArray(parsed)
      ? parsed
      : (parsed as { ideas?: unknown[] })?.ideas;

    if (Array.isArray(list) && list.length > 0) {
      return list.map((item, idx) => {
        const obj = (item || {}) as Record<string, unknown>;
        const rawVisualStyle = String(obj.visualStyle || obj.visual_style || "").trim();
        return {
          id: String(obj.id || `ide-${Date.now()}-${idx}`),
          title: String(obj.title || obj.judul || `Ide Video ${idx + 1}`),
          hook: String(obj.hook || obj.pembuka || "Pernah merasakan hal ini setiap hari?"),
          angle: String(obj.angle || obj.sudut || "Edukasi Praktis"),
          emotion: String(obj.emotion || obj.emosi || "Relatable"),
          outline: String(obj.outline || obj.alur || obj.ringkasan || ""),
          ...(rawVisualStyle ? { visualStyle: rawVisualStyle } : {}),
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

export function parseScriptBundleResponse(rawText: string): {
  scenes: SceneItem[];
  seo?: VideoSeoMetadata;
  artDirectorStyle?: ArtDirectorSpec;
} {
  const text = rawText.trim();
  if (!text) throw new Error("Jawaban AI masih kosong.");
  if (/^PERINTAH TERPOTONG/i.test(text)) {
    throw new Error(
      'AI mendeteksi prompt terpotong saat ditempel. Klik "Salin prompt" lagi lalu tempel seluruh teksnya.'
    );
  }

  const parsed = extractJsonBlock(text);
  const parsedObj = (!Array.isArray(parsed) && parsed && typeof parsed === "object"
    ? parsed
    : {}) as {
    scenes?: unknown[];
    seo?: Record<string, unknown>;
    artDirectorStyle?: Record<string, unknown>;
  };
  const list = Array.isArray(parsed) ? parsed : parsedObj.scenes;

  if (!Array.isArray(list) || list.length === 0) {
    throw new Error("Tidak ditemukan daftar scene di jawaban AI. Pastikan memakai prompt naskah Galore Motion.");
  }

  const moods: SceneMood[] = ["paper", "dusk", "night"];

  const scenes: SceneItem[] = list.map((item, idx) => {
    const obj = (item || {}) as Record<string, unknown>;
    const rawPreset = String(obj.motionPreset || "kinetic_type") as MotionPreset;
    const motionPreset = VALID_PRESETS.includes(rawPreset) ? rawPreset : "kinetic_type";
    const rawIllus = String(obj.illustration2d || "auto") as Illustration2dId;
    const illustration2d = VALID_2D_IDS.has(rawIllus) ? rawIllus : "auto";
    const rawMood = String(obj.sceneMood || obj.theme || "").toLowerCase();
    const sceneMood: SceneMood =
      rawMood === "paper" || rawMood === "dusk" || rawMood === "night"
        ? (rawMood as SceneMood)
        : moods[idx % moods.length];
    const bullets = Array.isArray(obj.bullets) ? obj.bullets.map((b) => String(b).trim()).filter(Boolean) : [];
    const narasi = String(obj.narasi || obj.script || obj.text || "").trim();
    const fallbackHeadline =
      narasi.replace(/[.,!?;:"'()]+/g, " ").trim().split(/\s+/).filter(Boolean).slice(0, 4).join(" ") ||
      `Scene ${idx + 1}`;
    const headline = String(obj.headline || obj.judul || fallbackHeadline).trim();
    const emphasis = String(obj.emphasis || "").trim();
    const visualAction = String(obj.visualAction || obj.visual || "").trim();
    const rawCam = String(obj.camera || "auto").toLowerCase().trim() as CameraMotion;
    const camera: CameraMotion = VALID_CAMERAS.has(rawCam) ? rawCam : "auto";
    const speakerName = String(obj.speakerName || obj.speaker || obj.tokoh || "").trim();
    const rawSpeakerVoice = String(obj.speakerVoice || obj.voice || "").trim();
    const VALID_VOICES: VoiceName[] = [
      "Zubenelgenubi",
      "Kore",
      "Aoede",
      "Leda",
      "Orus",
      "Puck",
      "Charon",
      "Fenrir",
      "Zephyr",
    ];
    const speakerVoice = VALID_VOICES.find(
      (v) => v.toLowerCase() === rawSpeakerVoice.toLowerCase()
    );

    return {
      id: String(obj.id || `sc-${Date.now()}-${idx}`),
      headline,
      narasi,
      visualCue: sanitizeRelayCue(String(obj.visualCue || ""), motionPreset),
      ...(visualAction ? { visualAction } : {}),
      ...(emphasis ? { emphasis } : {}),
      ...(speakerName ? { speakerName } : {}),
      ...(speakerVoice ? { speakerVoice } : {}),
      camera,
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
      durationSec: Math.max(2, Math.min(15, Number(obj.durationSec ?? obj.duration) || 4.25)),
    };
  });

  const rawSeo = parsedObj.seo;
  const seo: VideoSeoMetadata | undefined =
    rawSeo && typeof rawSeo === "object"
      ? {
          title: String(rawSeo.title || "").trim(),
          description: String(rawSeo.description || "").trim(),
          short: String(rawSeo.short || "").trim(),
          tags: Array.isArray(rawSeo.tags) ? rawSeo.tags.map((t) => String(t).trim()).filter(Boolean) : [],
          hashtags: Array.isArray(rawSeo.hashtags)
            ? rawSeo.hashtags.map((h) => String(h).trim()).filter(Boolean)
            : [],
        }
      : undefined;

  const rawDir = parsedObj.artDirectorStyle;
  const artDirectorStyle: ArtDirectorSpec | undefined =
    rawDir && typeof rawDir === "object" && String(rawDir.name || "").trim()
      ? {
          name: String(rawDir.name).trim(),
          description: String(rawDir.description || "").trim(),
          palette: Array.isArray(rawDir.palette)
            ? rawDir.palette.map((c) => String(c).trim()).filter(Boolean).slice(0, 4)
            : ["#0f172a", "#38bdf8", "#10b981"],
          isDark: Boolean(rawDir.isDark),
        }
      : undefined;

  return {
    scenes,
    ...(seo && (seo.title || seo.short || seo.description) ? { seo } : {}),
    ...(artDirectorStyle ? { artDirectorStyle } : {}),
  };
}

export function parseScriptResponse(rawText: string): SceneItem[] {
  return parseScriptBundleResponse(rawText).scenes;
}

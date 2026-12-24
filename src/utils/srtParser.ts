import { CameraMotion, Illustration2dId, MotionPreset, SceneMood } from "../types/motion";

export interface SrtCue {
  index: number;
  startSec: number;
  endSec: number;
  text: string;
}

export interface GroupedSrtSegment {
  /** Offset in seconds relative to trimStart (0..selectedDuration) */
  startSec: number;
  /** Offset in seconds relative to trimStart (0..selectedDuration) */
  endSec: number;
  narasi: string;
  cueCount: number;
}

function parseTimecodeToSec(raw: string): number | null {
  const clean = raw.trim().replace(",", ".");
  // Matches HH:MM:SS.mmm or MM:SS.mmm
  const parts = clean.split(":");
  if (parts.length === 3) {
    const h = Number(parts[0]);
    const m = Number(parts[1]);
    const s = Number(parts[2]);
    if (Number.isFinite(h) && Number.isFinite(m) && Number.isFinite(s)) {
      return Math.max(0, h * 3600 + m * 60 + s);
    }
  } else if (parts.length === 2) {
    const m = Number(parts[0]);
    const s = Number(parts[1]);
    if (Number.isFinite(m) && Number.isFinite(s)) {
      return Math.max(0, m * 60 + s);
    }
  }
  return null;
}

function stripSubtitleMarkup(text: string): string {
  return text
    .replace(/<[^>]+>/g, " ")
    .replace(/\{\\[^}]*\}/g, " ") // Strip ASS/SSA override tags if present
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Parses .srt or .vtt content into clean, sorted timestamped subtitle cues.
 * Handles UTF-8 BOM, CRLF/LF, WEBVTT header, multi-line text, comma/dot ms, and HTML tags.
 */
export function parseSrtOrVtt(rawContent: string): SrtCue[] {
  const normalized = rawContent
    .replace(/^\uFEFF/, "")
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .replace(/^WEBVTT[^\n]*\n+/i, "")
    .trim();

  if (!normalized) return [];

  const blocks = normalized.split(/\n{2,}/);
  const cues: SrtCue[] = [];

  for (const block of blocks) {
    const lines = block
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) continue;

    // Skip NOTE/STYLE/REGION blocks from WebVTT
    if (/^(NOTE|STYLE|REGION)\b/i.test(lines[0])) continue;

    const timeLineIdx = lines.findIndex((l) => l.includes("-->"));
    if (timeLineIdx < 0) continue;

    const timeLine = lines[timeLineIdx];
    const [rawStart, rawEndPart] = timeLine.split("-->");
    if (!rawStart || !rawEndPart) continue;

    // Strip any VTT positioning settings after timestamp (e.g., "00:00:05.000 align:start")
    const rawEnd = rawEndPart.trim().split(/\s+/)[0];
    const startSec = parseTimecodeToSec(rawStart);
    const endSec = parseTimecodeToSec(rawEnd);
    if (startSec === null || endSec === null || endSec <= startSec + 0.05) continue;

    const textLines = lines.slice(timeLineIdx + 1);
    const text = stripSubtitleMarkup(textLines.join(" "));
    if (!text) continue;

    cues.push({
      index: cues.length + 1,
      startSec: Math.round(startSec * 1000) / 1000,
      endSec: Math.round(endSec * 1000) / 1000,
      text,
    });
  }

  cues.sort((a, b) => a.startSec - b.startSec || a.endSec - b.endSec);
  return cues.map((c, idx) => ({ ...c, index: idx + 1 }));
}

const ARABIC_CHAR_RE = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
const ARABIC_CHAR_GLOBAL_RE = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/g;
const LATIN_CHAR_GLOBAL_RE = /[A-Za-zÀ-ÖØ-öø-ÿ]/g;

function isDominantArabic(text: string): boolean {
  const arMatches = text.match(ARABIC_CHAR_GLOBAL_RE);
  if (!arMatches || arMatches.length === 0) return false;
  const latMatches = text.match(LATIN_CHAR_GLOBAL_RE);
  const latCount = latMatches ? latMatches.length : 0;
  return arMatches.length >= latCount;
}

function getWordScriptType(word: string): "ar" | "lat" | "neutral" {
  const hasAr = ARABIC_CHAR_RE.test(word);
  const hasLat = /[A-Za-zÀ-ÖØ-öø-ÿ]/.test(word);
  if (hasAr && !hasLat) return "ar";
  if (hasLat && !hasAr) return "lat";
  if (hasAr && hasLat) return isDominantArabic(word) ? "ar" : "lat";
  return "neutral";
}

function splitMixedScriptCue(cue: { startSec: number; endSec: number; text: string }): Array<{
  startSec: number;
  endSec: number;
  text: string;
}> {
  const words = cue.text.split(/\s+/).filter(Boolean);
  if (words.length < 2) return [cue];
  const parts: { words: string[]; script: "ar" | "lat" }[] = [];
  let cur: string[] = [];
  let curScript: "ar" | "lat" | null = null;

  for (const w of words) {
    const ws = getWordScriptType(w);
    if (ws !== "neutral" && curScript !== null && ws !== curScript && cur.length > 0) {
      parts.push({ words: cur, script: curScript });
      cur = [];
      curScript = null;
    }
    cur.push(w);
    if (ws !== "neutral" && curScript === null) curScript = ws;
  }
  if (cur.length > 0) parts.push({ words: cur, script: curScript || "lat" });

  // Only split if there is genuinely more than 1 script run
  if (parts.length <= 1) return [cue];

  const dur = Math.max(0.2, cue.endSec - cue.startSec);
  const totalWords = Math.max(1, words.length);
  let cursor = cue.startSec;
  return parts.map((p, idx) => {
    const isLast = idx === parts.length - 1;
    const partDur = isLast ? cue.endSec - cursor : (dur * p.words.length) / totalWords;
    const seg = {
      startSec: cursor,
      endSec: isLast ? cue.endSec : Math.min(cue.endSec, cursor + partDur),
      text: p.words.join(" ").trim(),
    };
    cursor = seg.endSec;
    return seg;
  });
}

/**
 * Filters cues inside [trimStart, trimEnd], shifts them relative to trimStart,
 * optionally groups short cues to match the chosen scene pace, and computes
 * gap-free continuous audio boundaries so zero audio is lost between scenes.
 * Never merges Latin/Indonesian cues with Arabic cues so RTL/LTR rendering stays clean.
 */
export function buildScenesFromSrtCues(
  cues: SrtCue[],
  trimStart: number,
  trimEnd: number,
  mode: "exact" | "pace",
  pace: "cepat" | "normal" | "santai"
): GroupedSrtSegment[] {
  const totalDur = Math.max(0.5, trimEnd - trimStart);

  // Filter cues overlapping the trimmed window & split any mixed Arabic+Latin single cue
  const clipped = cues
    .filter((c) => c.endSec > trimStart + 0.05 && c.startSec < trimEnd - 0.05)
    .map((c) => ({
      startSec: Math.max(0, c.startSec - trimStart),
      endSec: Math.min(totalDur, c.endSec - trimStart),
      text: c.text.trim(),
    }))
    .filter((c) => c.endSec > c.startSec + 0.05 && c.text.length > 0)
    .flatMap((c) => splitMixedScriptCue(c));

  if (clipped.length === 0) return [];

  let grouped: Array<{ startSec: number; endSec: number; texts: string[]; cueCount: number }> = [];

  if (mode === "exact") {
    grouped = clipped.map((c) => ({
      startSec: c.startSec,
      endSec: c.endSec,
      texts: [c.text],
      cueCount: 1,
    }));
  } else {
    const cfg =
      pace === "cepat"
        ? { minDur: 2.6, idealDur: 4.0, maxDur: 5.5 }
        : pace === "normal"
          ? { minDur: 3.8, idealDur: 5.4, maxDur: 7.5 }
          : { minDur: 5.0, idealDur: 7.2, maxDur: 10.0 };

    let current: { startSec: number; endSec: number; texts: string[]; cueCount: number } | null =
      null;

    for (const cue of clipped) {
      if (!current) {
        current = {
          startSec: cue.startSec,
          endSec: cue.endSec,
          texts: [cue.text],
          cueCount: 1,
        };
        continue;
      }

      const curDur = current.endSec - current.startSec;
      const mergedDur = cue.endSec - current.startSec;
      const prevText = current.texts[current.texts.length - 1] || "";
      const endsSentence = /[.!?…]["'”’)]*$/.test(prevText);
      const gap = cue.startSec - current.endSec;
      const scriptChanged = isDominantArabic(prevText) !== isDominantArabic(cue.text);

      const shouldSplit =
        scriptChanged ||
        mergedDur > cfg.maxDur ||
        (curDur >= cfg.minDur && (endsSentence || gap >= 0.75)) ||
        curDur >= cfg.idealDur;

      if (shouldSplit) {
        grouped.push(current);
        current = {
          startSec: cue.startSec,
          endSec: cue.endSec,
          texts: [cue.text],
          cueCount: 1,
        };
      } else {
        current.endSec = Math.max(current.endSec, cue.endSec);
        current.texts.push(cue.text);
        current.cueCount += 1;
      }
    }
    if (current) grouped.push(current);
  }

  // Build continuous gap-free audio slice boundaries centered inside inter-cue gaps
  const result: GroupedSrtSegment[] = [];
  for (let i = 0; i < grouped.length; i++) {
    const g = grouped[i];
    const isFirst = i === 0;
    const isLast = i === grouped.length - 1;

    const segStart = isFirst
      ? 0
      : Math.max(result[i - 1].endSec, (grouped[i - 1].endSec + g.startSec) / 2);

    const nextMid = isLast ? totalDur : (g.endSec + grouped[i + 1].startSec) / 2;
    const segEnd = isLast ? totalDur : Math.min(totalDur, Math.max(segStart + 0.5, nextMid));

    result.push({
      startSec: Math.round(segStart * 1000) / 1000,
      endSec: Math.round(segEnd * 1000) / 1000,
      narasi: g.texts.join(" ").replace(/\s+/g, " ").trim(),
      cueCount: g.cueCount,
    });
  }

  return result;
}

const STOPWORDS_ID = new Set([
  "yang",
  "dan",
  "atau",
  "dari",
  "untuk",
  "dengan",
  "pada",
  "dalam",
  "adalah",
  "itu",
  "ini",
  "juga",
  "akan",
  "bisa",
  "jadi",
  "tidak",
  "bukan",
  "tapi",
  "tetapi",
  "karena",
  "kalau",
  "jika",
  "saat",
  "ketika",
  "sudah",
  "belum",
  "masih",
  "harus",
  "kita",
  "kami",
  "saya",
  "kamu",
  "mereka",
  "agar",
  "supaya",
  "oleh",
  "seperti",
  "lebih",
  "sangat",
  "ada",
  "tak",
  "pun",
  "lagi",
  "nya",
  "lah",
  "kah",
  "nah",
  "ya",
  "kan",
  "di",
  "ke",
  "si",
  "se",
]);

const CAMERA_CYCLE: CameraMotion[] = [
  "push",
  "pan-right",
  "pull",
  "tilt-up",
  "pan-left",
  "orbit",
];

const PRESET_CYCLE: MotionPreset[] = [
  "kinetic_type",
  "quote_callout",
  "kinetic_type",
  "checklist",
  "flowchart",
  "kinetic_type",
];

const MOOD_CYCLE: SceneMood[] = ["paper", "dusk", "paper", "night"];

function pickIllustrationFromText(text: string): Illustration2dId {
  const lower = text.toLowerCase();
  if (/(hati|cinta|sayang|ikhlas|maaf|peduli|kasih|rindu|doa|allah|tuhan|iman|taubat)/.test(lower)) {
    return "heart_care";
  }
  if (/(waktu|jam|detik|menit|hari|umur|usia|nanti|sekarang|cepat|lambat|sabar)/.test(lower)) {
    return "clock_timer";
  }
  if (/(ilmu|quran|ayat|surat|hadis|buku|baca|belajar|kajian|dakwah|cerita|kisah)/.test(lower)) {
    return "book_story";
  }
  if (/(uang|rezeki|harta|bisnis|hemat|modal|gaji|kaya|hutang|jual|untung|beli)/.test(lower)) {
    return "money_save";
  }
  if (/(stres|takut|sedih|lelah|capek|gelisah|cemas|panik|overthinking|masalah|ujian)/.test(lower)) {
    return "stress_corner";
  }
  if (/(lindungi|jaga|aman|benteng|kuat|tahan|lawan|pertahanan|amanah)/.test(lower)) {
    return "shield_wall";
  }
  if (/(ide|hikmah|cahaya|solusi|kunci|paham|sadari|ingat|makna|renung)/.test(lower)) {
    return "lightbulb_idea";
  }
  if (/(pikiran|fokus|otak|mental|niat|konsentrasi|akal|logika)/.test(lower)) {
    return "brain_focus";
  }
  if (/(tumbuh|naik|berkembang|sukses|progres|hasil|grafik|omzet|target)/.test(lower)) {
    return "chart_growth";
  }
  if (/(maju|mulai|gas|langkah|hijrah|berubah|semangat|bangkit|aksi)/.test(lower)) {
    return "rocket_boost";
  }
  if (/(hp|sosmed|viral|tiktok|reels|video|konten|komentar|share|follow|subscribe)/.test(lower)) {
    return "megaphone_cta";
  }
  if (/(kopi|santai|istirahat|malam|hening|tenang|damai|tidur)/.test(lower)) {
    return "coffee_steam";
  }
  if (/(tanya|kenapa|mengapa|bagaimana|apa|bingung)/.test(lower)) {
    return "note_question";
  }
  return "auto";
}

/**
 * Generates clean, zero-API-cost visual metadata for a scene from its SRT text alone.
 */
export function buildOfflineSceneMetaFromNarasi(
  narasi: string,
  index: number
): {
  headline: string;
  emphasis: string;
  visualAction: string;
  camera: CameraMotion;
  motionPreset: MotionPreset;
  illustration2d: Illustration2dId;
  sceneMood: SceneMood;
} {
  const words = narasi
    .replace(/[^\p{L}\p{N}\s'-]/gu, " ")
    .split(/\s+/)
    .filter(Boolean);

  const meaningful = words.filter((w) => w.length >= 4 && !STOPWORDS_ID.has(w.toLowerCase()));
  const emphasis = (meaningful.sort((a, b) => b.length - a.length)[0] || words[0] || "")
    .slice(0, 28);

  const headlineWords = words.slice(0, Math.min(4, words.length));
  const rawHeadline = headlineWords.join(" ");
  const headline = rawHeadline
    ? rawHeadline.charAt(0).toUpperCase() + rawHeadline.slice(1)
    : `Scene ${index + 1}`;

  const illustration2d = pickIllustrationFromText(narasi);
  const hasQuote = /["“”]/.test(narasi) || narasi.length > 75;
  const motionPreset = hasQuote ? "quote_callout" : PRESET_CYCLE[index % PRESET_CYCLE.length];

  return {
    headline: headline.slice(0, 64),
    emphasis,
    visualAction: narasi ? `Ilustrasi simbolis 2D yang menggambarkan: ${narasi.slice(0, 90)}` : "Transisi tenang",
    camera: CAMERA_CYCLE[index % CAMERA_CYCLE.length],
    motionPreset,
    illustration2d,
    sceneMood: MOOD_CYCLE[index % MOOD_CYCLE.length],
  };
}

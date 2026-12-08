import "dotenv/config";
import express from "express";
import type { NextFunction, Request, Response } from "express";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI, ThinkingLevel, Type } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

const ttsAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: "v1beta",
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isTransientError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes("503") ||
    msg.includes("UNAVAILABLE") ||
    msg.includes("high demand") ||
    msg.includes("500") ||
    msg.includes("INTERNAL") ||
    msg.includes("ECONNRESET") ||
    msg.includes("ETIMEDOUT")
  );
}

function safeParseModelJson<T>(rawText: string | undefined): T {
  const raw = (rawText ?? "").trim();
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : raw;
  if (!candidate) {
    throw new Error("Respons AI kosong. Silakan coba lagi.");
  }
  try {
    return JSON.parse(candidate) as T;
  } catch {
    const firstBrace = candidate.indexOf("{");
    const lastBrace = candidate.lastIndexOf("}");
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      return JSON.parse(candidate.slice(firstBrace, lastBrace + 1)) as T;
    }
    throw new Error("Format respons AI tidak terbaca. Silakan coba lagi.");
  }
}

async function generateTextWithRetry(
  params: Omit<Parameters<typeof ai.models.generateContent>[0], "model">
) {
  const attempts: { model: string; thinkingLevel: ThinkingLevel; delayMs: number }[] = [
    { model: "gemini-4-hydrogen", thinkingLevel: ThinkingLevel.LOW, delayMs: 400 },
    { model: "gemini-3.1-flash-lite", thinkingLevel: ThinkingLevel.MINIMAL, delayMs: 700 },
    { model: "gemini-3.1-flash-lite", thinkingLevel: ThinkingLevel.MINIMAL, delayMs: 0 },
  ];

  let lastErr: unknown;
  for (const step of attempts) {
    try {
      return await ai.models.generateContent({
        model: step.model,
        ...params,
        config: {
          ...params.config,
          thinkingConfig: { thinkingLevel: step.thinkingLevel },
        },
      });
    } catch (err) {
      lastErr = err;
      if (!isTransientError(err) || step.delayMs === 0) {
        if (!isTransientError(err)) throw err;
      } else {
        await sleep(step.delayMs);
      }
    }
  }
  throw lastErr;
}

async function generateTtsWithRetry(
  params: Omit<Parameters<typeof ttsAi.models.generateContent>[0], "model">
) {
  const attempts: { model: string; delayMs: number }[] = [
    { model: "gemini-3.8-flash-lite-tts", delayMs: 500 },
    { model: "gemini-3.8-flash-lite-tts", delayMs: 900 },
    { model: "gemini-3.8-flash-tts", delayMs: 0 },
  ];

  let lastErr: unknown;
  for (const step of attempts) {
    try {
      return await ttsAi.models.generateContent({
        model: step.model,
        ...params,
      });
    } catch (err) {
      lastErr = err;
      if (!isTransientError(err) || step.delayMs === 0) {
        if (!isTransientError(err)) throw err;
      } else {
        await sleep(step.delayMs);
      }
    }
  }
  throw lastErr;
}

function formatGeminiError(err: unknown): { status: number; message: string } {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes("403") || msg.includes("PERMISSION_DENIED") || msg.includes("API_KEY_INVALID")) {
    return {
      status: 403,
      message: "Kunci API Gemini belum aktif atau tidak valid. Periksa GEMINI_API_KEY di Settings > Secrets.",
    };
  }
  if (msg.includes("429") || msg.includes("RESOURCE_EXHAUSTED")) {
    return {
      status: 429,
      message: "Batas kuota Gemini API sementara tercapai. Coba lagi sebentar lagi.",
    };
  }
  if (msg.includes("503") || msg.includes("UNAVAILABLE") || msg.includes("high demand")) {
    return {
      status: 503,
      message: "Server AI sedang mengalami lonjakan permintaan sementara. Silakan klik ulang atau pakai Salin / Tempel Jawaban AI.",
    };
  }
  return {
    status: 500,
    message: msg.length > 220 ? "Terjadi kendala sementara di server AI. Silakan coba lagi." : msg || "Terjadi kesalahan saat menghubungi layanan AI.",
  };
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: "10mb" }));

  // 1. Generate 4 video concepts from topic
  app.post("/api/gemini/ideas", async (req: Request, res: Response) => {
    try {
      const {
        topic = "",
        goal = "Motivasi & Refleksi",
        durationPreset = "50 dtk",
        closingNote = "",
        sceneCount = 5,
        photoCount = 0,
      } = req.body ?? {};
      const topicText = typeof topic === "string" && topic.trim() ? topic.trim() : "Bebas — pilihkan 4 topik paling menarik dan relatable";

      const response = await generateTextWithRetry({
        contents: `Buatkan 4 ide video motion graphics pendek (${sceneCount} scene, durasi ${durationPreset}) dalam bahasa Indonesia yang natural, segar, dan engaging untuk topik berikut:
Topik: "${topicText}"
Tujuan konten: ${goal}
Foto produk/referensi tersedia: ${photoCount} foto
${closingNote ? `Catatan / ajakan penutup: "${closingNote}"` : ""}

Setiap ide harus punya pendekatan yang berbeda (misalnya: hook masalah-solusi, mitos vs fakta, cerita singkat/relatable, dan poin praktis).
Gunakan bahasa Indonesia yang luwes, komunikatif, tidak kaku, cocok untuk kreator TikTok, Reels, Shorts, atau promosi UMKM.`,
        config: {
          systemInstruction:
            "Kamu adalah creative director video motion graphics Galore Motion. Buat ide video pendek yang langsung kena ke audiens Indonesia dalam kalimat hook yang kuat.",
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              ideas: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    title: { type: Type.STRING, description: "Judul konsep singkat, 4-8 kata" },
                    hook: { type: Type.STRING, description: "Kalimat pembuka 3 detik pertama yang memancing rasa ingin tahu" },
                    angle: { type: Type.STRING, description: "Sudut pandang atau format penyampaian" },
                    emotion: { type: Type.STRING, description: "Nuansa emosi audiens, mis. Relatable, Menggugah, Praktis" },
                    outline: { type: Type.STRING, description: "Ringkasan alur dari awal sampai akhir dalam 1-2 kalimat" },
                  },
                  required: ["id", "title", "hook", "angle", "emotion", "outline"],
                },
              },
            },
            required: ["ideas"],
          },
        },
      });

      const parsed = safeParseModelJson<{ ideas?: unknown[] }>(response.text);
      res.json({ ideas: Array.isArray(parsed.ideas) ? parsed.ideas : [] });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 2. Generate scene-by-scene script & motion blueprint
  app.post("/api/gemini/script", async (req: Request, res: Response) => {
    try {
      const {
        topic,
        ideaTitle,
        ideaHook,
        ideaOutline,
        goal,
        durationPreset = "50 dtk",
        closingNote = "",
        sceneCount = 5,
        photoCount = 0,
      } = req.body ?? {};
      if (!topic && !ideaTitle) {
        res.status(400).json({ error: "Topik atau ide video diperlukan untuk menyusun naskah." });
        return;
      }

      const clampedScenes = Math.max(3, Math.min(10, Number(sceneCount) || 5));

      const response = await generateTextWithRetry({
        contents: `Susun naskah video motion graphics tepat ${clampedScenes} scene (target durasi ${durationPreset}) dalam bahasa Indonesia.
Topik: "${topic || ideaTitle}"
Konsep dipilih: "${ideaTitle || topic}"
Hook awal: "${ideaHook || ""}"
Alur: "${ideaOutline || ""}"
Tujuan: "${goal || "Konten Harian"}"
${closingNote ? `Catatan / ajakan penutup untuk scene terakhir: "${closingNote}"` : ""}
Jumlah foto pengguna tersedia: ${photoCount} (indeks foto 0 sampai ${Math.max(0, photoCount - 1)}).

Aturan tiap scene:
- "narasi": kalimat yang diucapkan narator (8–22 kata, enak didengar, natural bahasa Indonesia sehari-hari).
- "headline": teks besar singkat yang muncul di layar animasi (2–5 kata).
- "visualCue": deskripsi singkat elemen visual/ikon yang digambar animasi.
- "motionPreset": pilih salah satu dari: "kinetic_type", "flowchart", "stat_counter", "split_compare", "photo_showcase", "checklist", "quote_callout". Gunakan "photo_showcase" jika ada foto pengguna (${photoCount > 0 ? "WAJIB pakai minimal di 1-2 scene dengan photoIndex valid" : "jangan pakai photo_showcase jika photoCount = 0"}).
- "statValue": angka/metrik singkat jika memakai stat_counter atau penekanan angka (misal "3x", "5 Menit", "100%"), jika tidak pakai string kosong "".
- "statLabel": keterangan singkat di bawah angka, atau "".
- "bullets": 2-3 poin sangat singkat (masing-masing 2-4 kata) untuk checklist/flowchart, atau array kosong [].
- "photoIndex": angka index foto (0..${Math.max(0, photoCount - 1)}) jika motionPreset adalah "photo_showcase", atau -1.
- "durationSec": estimasi durasi baca alami antara 3 sampai 6 detik.`,
        config: {
          systemInstruction:
            "Kamu adalah penulis naskah motion graphics dan sutradara visual Galore Motion. Buat transisi narasi antar scene yang mengalir mulus, ditutup dengan ajakan/CTA yang natural.",
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              scenes: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    headline: { type: Type.STRING },
                    narasi: { type: Type.STRING },
                    visualCue: { type: Type.STRING },
                    motionPreset: { type: Type.STRING },
                    statValue: { type: Type.STRING },
                    statLabel: { type: Type.STRING },
                    bullets: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                    photoIndex: { type: Type.INTEGER },
                    durationSec: { type: Type.NUMBER },
                  },
                  required: [
                    "id",
                    "headline",
                    "narasi",
                    "visualCue",
                    "motionPreset",
                    "statValue",
                    "statLabel",
                    "bullets",
                    "photoIndex",
                    "durationSec",
                  ],
                },
              },
            },
            required: ["scenes"],
          },
        },
      });

      const parsed = safeParseModelJson<{ scenes?: unknown[] }>(response.text);
      res.json({ scenes: Array.isArray(parsed.scenes) ? parsed.scenes : [] });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 3. Generate Indonesian Narrator Speech (Gemini TTS v1beta)
  app.post("/api/gemini/tts", async (req: Request, res: Response) => {
    try {
      const { text, voiceName = "Kore", speakingStyle = "Clear, warm, natural Indonesian narrator" } = req.body ?? {};
      if (!text || typeof text !== "string" || !text.trim()) {
        res.status(400).json({ error: "Teks narasi tidak boleh kosong." });
        return;
      }

      const validVoices = ["Kore", "Puck", "Charon", "Fenrir", "Zephyr"];
      const chosenVoice = validVoices.includes(voiceName) ? voiceName : "Kore";

      const response = await generateTtsWithRetry({
        contents: [
          {
            role: "user",
            parts: [
              {
                text: text.trim(),
                speechMetadata: {
                  style: speakingStyle,
                },
              },
            ],
          },
        ],
        config: {
          responseModalities: ["AUDIO"],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: chosenVoice },
            },
          },
        },
      });

      const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!base64Audio) {
        res.status(502).json({ error: "Suara tidak dihasilkan oleh model TTS. Coba ulangi." });
        return;
      }

      res.json({
        audioBase64: base64Audio,
        mimeType: "audio/wav",
      });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 4. Custom Style Generator ("Bikin gaya desain sendiri")
  app.post("/api/gemini/custom-style", async (req: Request, res: Response) => {
    try {
      const { prompt } = req.body ?? {};
      if (!prompt || typeof prompt !== "string" || !prompt.trim()) {
        res.status(400).json({ error: "Deskripsikan gaya visual yang kamu inginkan." });
        return;
      }

      const response = await generateTextWithRetry({
        contents: `Rancang tema gaya desain motion graphics berdasarkan referensi user berikut:
"${prompt.trim()}"

Pastikan kontras warna antara background (bgColor) dan teks utama (inkColor) sangat tinggi dan terbaca jelas (WCAG AA >= 4.5:1).
Pilih pattern dari: "paper_grain", "dot_grid", "blueprint_grid", "retro_horizon", "hud_scan", "clean_minimal".
Pilih strokeStyle dari: "hand_drawn", "cutout_shadow", "technical_line", "ui_card", "neon_glow", "continuous_line".`,
        config: {
          systemInstruction: "Kamu adalah desainer visual Galore Motion. Buat palet warna harmonis berkarakter dan mudah dibaca di layar HP.",
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              name: { type: Type.STRING, description: "Nama gaya singkat 2-3 kata" },
              tagline: { type: Type.STRING, description: "Deskripsi singkat 3-6 kata" },
              bgColor: { type: Type.STRING, description: "Hex warna latar belakang utama" },
              surfaceColor: { type: Type.STRING, description: "Hex warna kartu/permukaan elemen" },
              inkColor: { type: Type.STRING, description: "Hex warna teks utama kontras tinggi" },
              mutedColor: { type: Type.STRING, description: "Hex warna teks sekunder" },
              accentColor: { type: Type.STRING, description: "Hex warna aksen utama" },
              secondaryColor: { type: Type.STRING, description: "Hex warna aksen kedua" },
              pattern: { type: Type.STRING },
              strokeStyle: { type: Type.STRING },
              isDark: { type: Type.BOOLEAN },
            },
            required: [
              "name",
              "tagline",
              "bgColor",
              "surfaceColor",
              "inkColor",
              "mutedColor",
              "accentColor",
              "secondaryColor",
              "pattern",
              "strokeStyle",
              "isDark",
            ],
          },
        },
      });

      const parsed = safeParseModelJson<Record<string, unknown>>(response.text);
      res.json({ style: parsed });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Never let unmatched /api routes fall through to SPA HTML
  app.use("/api", (_req: Request, res: Response) => {
    res.status(404).json({ error: "Endpoint API tidak ditemukan." });
  });

  // Ensure API middleware errors (e.g. malformed JSON body) always return JSON
  app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
    if (req.path.startsWith("/api")) {
      const message = err instanceof Error ? err.message : "Permintaan ke server tidak valid.";
      res.status(400).json({ error: message });
      return;
    }
    next(err);
  });

  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("*", (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Galore Motion server running on http://0.0.0.0:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});

import "dotenv/config";
import express from "express";
import type { NextFunction, Request, Response } from "express";
import path from "path";
import fs from "fs";
import crypto from "crypto";
import { fileURLToPath } from "url";
import { GoogleGenAI, ThinkingLevel, Type } from "@google/genai";
import { EdgeTTS } from "@travisvn/edge-tts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = path.resolve(__dirname, "data");
const MEMBERSHIPS_FILE = path.join(DATA_DIR, "memberships.json");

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

interface CachedTtsEntry {
  audioBase64: string;
  mimeType: string;
  engine: "gemini" | "edge";
}

const TTS_CACHE = new Map<string, CachedTtsEntry>();
const MAX_TTS_CACHE_ITEMS = 100;

function getTtsCacheKey(mode: string, voiceName: string, speakingStyle: string, text: string): string {
  return crypto
    .createHash("sha256")
    .update(`${mode}|${voiceName}|${speakingStyle}|${text.trim()}`)
    .digest("hex");
}

function setTtsCache(key: string, value: CachedTtsEntry) {
  if (TTS_CACHE.has(key)) {
    TTS_CACHE.delete(key);
  } else if (TTS_CACHE.size >= MAX_TTS_CACHE_ITEMS) {
    const oldestKey = TTS_CACHE.keys().next().value;
    if (oldestKey) TTS_CACHE.delete(oldestKey);
  }
  TTS_CACHE.set(key, value);
}

function resolveEdgeVoiceConfig(voiceName: string, speakingStyle: string) {
  const voiceMap: Record<string, { voice: string; pitch: string }> = {
    Kore: { voice: "id-ID-GadisNeural", pitch: "+0Hz" },
    Zephyr: { voice: "id-ID-GadisNeural", pitch: "+5Hz" },
    Puck: { voice: "id-ID-ArdiNeural", pitch: "+5Hz" },
    Charon: { voice: "id-ID-ArdiNeural", pitch: "-3Hz" },
    Fenrir: { voice: "id-ID-ArdiNeural", pitch: "-7Hz" },
  };
  const base = voiceMap[voiceName] || voiceMap.Kore;
  const styleLower = speakingStyle.toLowerCase();
  let rate = "+0%";
  if (styleLower.includes("fast") || styleLower.includes("energetic") || styleLower.includes("semangat")) {
    rate = "+8%";
  } else if (styleLower.includes("calm") || styleLower.includes("soft") || styleLower.includes("tenang")) {
    rate = "-6%";
  }
  return { ...base, rate };
}

async function synthesizeEdgeTts(
  text: string,
  voiceName: string,
  speakingStyle: string
): Promise<{ audioBase64: string; mimeType: string }> {
  const cfg = resolveEdgeVoiceConfig(voiceName, speakingStyle);
  const tts = new EdgeTTS(text, cfg.voice, {
    rate: cfg.rate,
    pitch: cfg.pitch,
    volume: "+0%",
  });
  const result = await tts.synthesize();
  const audioBuffer = Buffer.from(await result.audio.arrayBuffer());
  if (!audioBuffer.length) {
    throw new Error("Edge TTS mengembalikan audio kosong.");
  }
  return {
    audioBase64: audioBuffer.toString("base64"),
    mimeType: "audio/mpeg",
  };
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

type StoredPlanId = "monthly" | "yearly";
type StoredOrderStatus = "awaiting_payment" | "pending_verification" | "active" | "rejected";

interface StoredMembershipOrder {
  orderCode: string;
  fullName: string;
  email: string;
  whatsapp: string;
  planId: StoredPlanId;
  planLabel: string;
  basePrice: number;
  uniqueCode: number;
  exactAmount: number;
  status: StoredOrderStatus;
  createdAt: number;
  confirmedAt?: number;
  activatedAt?: number;
  senderName?: string;
  paymentMethod?: string;
  amountPaid?: number;
  transferDate?: string;
  proofDataUrl?: string;
  notes?: string;
  rejectionReason?: string;
  memberPass?: string;
}

function getMembershipPlans() {
  const monthlyPrice = Math.max(10000, Number(process.env.MEMBER_PRICE_MONTHLY) || 99000);
  const yearlyPrice = Math.max(50000, Number(process.env.MEMBER_PRICE_YEARLY) || 690000);
  return [
    {
      id: "monthly" as const,
      name: "Paid Member Bulanan",
      durationLabel: "Aktif 30 hari",
      price: monthlyPrice,
      note: "Cocok untuk mulai rutin produksi video harian 1080p.",
    },
    {
      id: "yearly" as const,
      name: "Paid Member Tahunan",
      durationLabel: "Aktif 12 bulan (Hemat 42%)",
      price: yearlyPrice,
      note: "Akses studio penuh sepanjang tahun tanpa perpanjangan bulanan.",
    },
  ];
}

function getPaymentDestination() {
  return {
    bankName: process.env.PAYMENT_BANK_NAME?.trim() || "Bank BCA",
    accountNumber: process.env.PAYMENT_ACCOUNT_NUMBER?.trim() || "Hubungi Admin / Atur di .env",
    accountHolder: process.env.PAYMENT_ACCOUNT_HOLDER?.trim() || "Galore Motion",
    ewallet: process.env.PAYMENT_EWALLET?.trim() || "QRIS / Transfer Bank",
    adminWhatsapp: (process.env.ADMIN_WHATSAPP?.trim() || "").replace(/[^\d]/g, ""),
  };
}

function readOrders(): StoredMembershipOrder[] {
  try {
    if (!fs.existsSync(MEMBERSHIPS_FILE)) return [];
    const raw = fs.readFileSync(MEMBERSHIPS_FILE, "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StoredMembershipOrder[]) : [];
  } catch {
    return [];
  }
}

function writeOrders(orders: StoredMembershipOrder[]): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpFile = `${MEMBERSHIPS_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(orders, null, 2), "utf8");
  fs.renameSync(tmpFile, MEMBERSHIPS_FILE);
}

function toPublicOrderSummary(order: StoredMembershipOrder) {
  return {
    orderCode: order.orderCode,
    fullName: order.fullName,
    email: order.email,
    whatsapp: order.whatsapp,
    planId: order.planId,
    planLabel: order.planLabel,
    basePrice: order.basePrice,
    uniqueCode: order.uniqueCode,
    exactAmount: order.exactAmount,
    status: order.status,
    createdAt: order.createdAt,
    confirmedAt: order.confirmedAt,
    activatedAt: order.activatedAt,
    senderName: order.senderName,
    paymentMethod: order.paymentMethod,
    amountPaid: order.amountPaid,
    transferDate: order.transferDate,
    notes: order.notes,
    rejectionReason: order.rejectionReason,
  };
}

function timingSafeEqualsText(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function requireAdminKey(req: Request, res: Response): boolean {
  const configured = process.env.ADMIN_KEY?.trim();
  if (!configured) {
    res.status(503).json({
      error: "ADMIN_KEY belum diatur di file .env server. Tambahkan ADMIN_KEY untuk mengaktifkan verifikasi admin.",
    });
    return false;
  }
  const provided = String(req.header("x-admin-key") || "").trim();
  if (!provided || !timingSafeEqualsText(provided, configured)) {
    res.status(401).json({ error: "Kunci Admin tidak valid." });
    return false;
  }
  return true;
}

function generateUniqueOrderCode(existing: StoredMembershipOrder[]): string {
  for (let i = 0; i < 12; i++) {
    const code = `GLM-${crypto.randomInt(100000, 999999)}`;
    if (!existing.some((o) => o.orderCode === code)) return code;
  }
  return `GLM-${Date.now().toString().slice(-6)}`;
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

  // 3. Generate Indonesian Narrator Speech (Cache + Gemini TTS + Automatic Edge TTS Neural Fallback)
  app.post("/api/gemini/tts", async (req: Request, res: Response) => {
    try {
      const {
        text,
        voiceName = "Kore",
        speakingStyle = "Clear, warm, natural Indonesian narrator",
        ttsMode = "auto",
      } = req.body ?? {};
      if (!text || typeof text !== "string" || !text.trim()) {
        res.status(400).json({ error: "Teks narasi tidak boleh kosong." });
        return;
      }

      const trimmedText = text.trim();
      const validVoices = ["Kore", "Puck", "Charon", "Fenrir", "Zephyr"];
      const chosenVoice = validVoices.includes(voiceName) ? voiceName : "Kore";
      const normalizedMode = ttsMode === "edge" ? "edge" : "auto";

      // Check exact cache first (0 quota consumed)
      const exactKey = getTtsCacheKey(normalizedMode, chosenVoice, speakingStyle, trimmedText);
      const cachedExact = TTS_CACHE.get(exactKey);
      if (cachedExact) {
        res.json({
          audioBase64: cachedExact.audioBase64,
          mimeType: cachedExact.mimeType,
          engine: cachedExact.engine,
          cached: true,
          fallbackUsed: false,
        });
        return;
      }

      // Direct Edge TTS mode (unlimited Indonesian neural voices, 0 Gemini quota)
      if (normalizedMode === "edge" || !process.env.GEMINI_API_KEY?.trim()) {
        const edgeRes = await synthesizeEdgeTts(trimmedText, chosenVoice, speakingStyle);
        const entry: CachedTtsEntry = { ...edgeRes, engine: "edge" };
        setTtsCache(exactKey, entry);
        res.json({
          ...edgeRes,
          engine: "edge",
          cached: false,
          fallbackUsed: Boolean(normalizedMode !== "edge"),
        });
        return;
      }

      // Auto mode: Try Gemini TTS, fallback seamlessly to Edge TTS if quota/rate-limit/key error occurs
      try {
        const response = await generateTtsWithRetry({
          contents: [
            {
              role: "user",
              parts: [
                {
                  text: trimmedText,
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
          throw new Error("Suara tidak dihasilkan oleh model TTS Gemini.");
        }

        const entry: CachedTtsEntry = {
          audioBase64: base64Audio,
          mimeType: "audio/wav",
          engine: "gemini",
        };
        setTtsCache(exactKey, entry);

        res.json({
          audioBase64: base64Audio,
          mimeType: "audio/wav",
          engine: "gemini",
          cached: false,
          fallbackUsed: false,
        });
      } catch (geminiErr) {
        console.warn(
          "Gemini TTS fallback triggered:",
          geminiErr instanceof Error ? geminiErr.message : geminiErr
        );
        const edgeRes = await synthesizeEdgeTts(trimmedText, chosenVoice, speakingStyle);
        const entry: CachedTtsEntry = { ...edgeRes, engine: "edge" };
        setTtsCache(exactKey, entry);
        res.json({
          ...edgeRes,
          engine: "edge",
          cached: false,
          fallbackUsed: true,
        });
      }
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

  // 5. Membership & Payment Configuration
  app.get("/api/membership/config", (_req: Request, res: Response) => {
    res.json({
      plans: getMembershipPlans(),
      payment: getPaymentDestination(),
    });
  });

  // 6. Register Paid Member Order (does NOT activate member until paid + verified)
  app.post("/api/membership/register", (req: Request, res: Response) => {
    const body = req.body ?? {};
    const fullName = String(body.fullName || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const whatsapp = String(body.whatsapp || "").replace(/[^\d+]/g, "").trim();
    const planId: StoredPlanId = body.planId === "yearly" ? "yearly" : "monthly";

    if (fullName.length < 2 || fullName.length > 80) {
      res.status(400).json({ error: "Isi nama lengkap minimal 2 karakter." });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: "Format email tidak valid." });
      return;
    }
    const digitCount = whatsapp.replace(/\D/g, "").length;
    if (digitCount < 9 || digitCount > 16) {
      res.status(400).json({ error: "Nomor WhatsApp harus 9–16 digit." });
      return;
    }

    const plans = getMembershipPlans();
    const selectedPlan = plans.find((p) => p.id === planId) || plans[0];
    const orders = readOrders();
    const orderCode = generateUniqueOrderCode(orders);
    const uniqueCode = crypto.randomInt(105, 995);
    const newOrder: StoredMembershipOrder = {
      orderCode,
      fullName,
      email,
      whatsapp,
      planId: selectedPlan.id,
      planLabel: selectedPlan.name,
      basePrice: selectedPlan.price,
      uniqueCode,
      exactAmount: selectedPlan.price + uniqueCode,
      status: "awaiting_payment",
      createdAt: Date.now(),
    };

    orders.unshift(newOrder);
    writeOrders(orders);
    res.json({ order: toPublicOrderSummary(newOrder) });
  });

  // 7. Submit Payment Confirmation (/konfirmasi)
  app.post("/api/membership/confirm", (req: Request, res: Response) => {
    const body = req.body ?? {};
    const rawOrderCode = String(body.orderCode || "").trim().toUpperCase();
    const email = String(body.email || "").trim().toLowerCase();
    const senderName = String(body.senderName || "").trim();
    const whatsapp = String(body.whatsapp || "").replace(/[^\d+]/g, "").trim();
    const paymentMethod = String(body.paymentMethod || "").trim();
    const amountPaid = Number(body.amountPaid);
    const transferDate = String(body.transferDate || "").trim();
    const notes = String(body.notes || "").trim().slice(0, 400);
    const proofDataUrl = typeof body.proofDataUrl === "string" ? body.proofDataUrl.trim() : "";

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: "Format email terdaftar tidak valid." });
      return;
    }
    if (senderName.length < 2 || senderName.length > 80) {
      res.status(400).json({ error: "Isi nama pemilik rekening / pengirim." });
      return;
    }
    if (whatsapp.replace(/\D/g, "").length < 9) {
      res.status(400).json({ error: "Isi nomor WhatsApp aktif." });
      return;
    }
    if (!paymentMethod) {
      res.status(400).json({ error: "Pilih metode atau bank tujuan transfer." });
      return;
    }
    if (!Number.isFinite(amountPaid) || amountPaid < 1000) {
      res.status(400).json({ error: "Nominal transfer tidak valid." });
      return;
    }
    if (!transferDate) {
      res.status(400).json({ error: "Pilih tanggal transfer." });
      return;
    }
    if (proofDataUrl) {
      if (!/^data:image\/(png|jpeg|jpg|webp);base64,/i.test(proofDataUrl)) {
        res.status(400).json({ error: "Bukti transfer harus berupa gambar JPG, PNG, atau WebP." });
        return;
      }
      if (proofDataUrl.length > 3_600_000) {
        res.status(400).json({ error: "Ukuran file bukti transfer maksimal 2,5 MB." });
        return;
      }
    }

    const orders = readOrders();
    let idx = -1;
    if (rawOrderCode) {
      idx = orders.findIndex((o) => o.orderCode.toUpperCase() === rawOrderCode);
    }
    if (idx === -1) {
      idx = orders.findIndex(
        (o) => o.email === email && (o.status === "awaiting_payment" || o.status === "rejected")
      );
    }

    if (idx !== -1 && orders[idx].status === "active") {
      res.json({ order: toPublicOrderSummary(orders[idx]) });
      return;
    }

    const now = Date.now();
    if (idx !== -1) {
      orders[idx] = {
        ...orders[idx],
        email,
        whatsapp,
        senderName,
        paymentMethod,
        amountPaid,
        transferDate,
        notes,
        proofDataUrl: proofDataUrl || orders[idx].proofDataUrl,
        status: "pending_verification",
        confirmedAt: now,
        rejectionReason: undefined,
      };
      writeOrders(orders);
      res.json({ order: toPublicOrderSummary(orders[idx]) });
      return;
    }

    // Allow direct payment confirmation on /konfirmasi even if user didn't pre-register
    const plans = getMembershipPlans();
    const matchedPlan =
      amountPaid >= plans[1].price - 5000 ? plans[1] : plans[0];
    const orderCode = generateUniqueOrderCode(orders);
    const created: StoredMembershipOrder = {
      orderCode,
      fullName: senderName,
      email,
      whatsapp,
      planId: matchedPlan.id,
      planLabel: matchedPlan.name,
      basePrice: matchedPlan.price,
      uniqueCode: 0,
      exactAmount: amountPaid,
      status: "pending_verification",
      createdAt: now,
      confirmedAt: now,
      senderName,
      paymentMethod,
      amountPaid,
      transferDate,
      proofDataUrl: proofDataUrl || undefined,
      notes,
    };
    orders.unshift(created);
    writeOrders(orders);
    res.json({ order: toPublicOrderSummary(created) });
  });

  // 8. Public Order Status Lookup
  app.post("/api/membership/status", (req: Request, res: Response) => {
    const query = String(req.body?.query || "").trim();
    if (!query) {
      res.status(400).json({ error: "Masukkan Kode Order atau Email yang terdaftar." });
      return;
    }
    const normalized = query.toLowerCase();
    const orders = readOrders();
    const found =
      orders.find((o) => o.orderCode.toLowerCase() === normalized) ||
      orders.find((o) => o.email.toLowerCase() === normalized);

    if (!found) {
      res.status(404).json({ error: "Data pendaftaran atau konfirmasi tidak ditemukan." });
      return;
    }
    res.json({ order: toPublicOrderSummary(found) });
  });

  // 9. Activate / Login Paid Member via Verified Email + Member Code
  app.post("/api/membership/activate", (req: Request, res: Response) => {
    const email = String(req.body?.email || "").trim().toLowerCase();
    const memberCode = String(req.body?.memberCode || "").trim().toUpperCase();
    if (!email || !memberCode) {
      res.status(400).json({ error: "Masukkan Email dan Kode Akses Member." });
      return;
    }

    const orders = readOrders();
    const found = orders.find(
      (o) =>
        o.email.toLowerCase() === email &&
        o.status === "active" &&
        typeof o.memberPass === "string" &&
        timingSafeEqualsText(o.memberPass.toUpperCase(), memberCode)
    );

    if (!found) {
      res.status(401).json({
        error: "Email atau Kode Akses Member belum aktif. Pastikan pembayaran sudah diverifikasi admin.",
      });
      return;
    }

    res.json({
      active: true,
      member: {
        email: found.email,
        fullName: found.fullName,
        orderCode: found.orderCode,
        planLabel: found.planLabel,
        memberCode: found.memberPass,
        activatedAt: found.activatedAt || Date.now(),
      },
    });
  });

  // 10. Admin Verification Console Endpoints (/admin)
  app.get("/api/admin/orders", (req: Request, res: Response) => {
    if (!requireAdminKey(req, res)) return;
    const orders = readOrders();
    res.json({ orders });
  });

  app.post("/api/admin/orders/:orderCode/approve", (req: Request, res: Response) => {
    if (!requireAdminKey(req, res)) return;
    const code = String(req.params.orderCode || "").trim().toUpperCase();
    const orders = readOrders();
    const idx = orders.findIndex((o) => o.orderCode.toUpperCase() === code);
    if (idx === -1) {
      res.status(404).json({ error: "Order tidak ditemukan." });
      return;
    }

    const existingPass = orders[idx].memberPass;
    const memberPass =
      existingPass || `GLM-PRO-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;

    orders[idx] = {
      ...orders[idx],
      status: "active",
      activatedAt: orders[idx].activatedAt || Date.now(),
      memberPass,
      rejectionReason: undefined,
    };
    writeOrders(orders);
    res.json({ order: orders[idx] });
  });

  app.post("/api/admin/orders/:orderCode/reject", (req: Request, res: Response) => {
    if (!requireAdminKey(req, res)) return;
    const code = String(req.params.orderCode || "").trim().toUpperCase();
    const reason = String(req.body?.reason || "Bukti pembayaran belum sesuai.").trim().slice(0, 240);
    const orders = readOrders();
    const idx = orders.findIndex((o) => o.orderCode.toUpperCase() === code);
    if (idx === -1) {
      res.status(404).json({ error: "Order tidak ditemukan." });
      return;
    }

    orders[idx] = {
      ...orders[idx],
      status: "rejected",
      rejectionReason: reason,
      memberPass: undefined,
    };
    writeOrders(orders);
    res.json({ order: orders[idx] });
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

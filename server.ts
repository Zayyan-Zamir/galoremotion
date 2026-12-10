import "dotenv/config";
import express from "express";
import type { NextFunction, Request, Response } from "express";
import path from "path";
import fs from "fs";
import crypto from "crypto";
import { fileURLToPath } from "url";
import { GoogleGenAI, ThinkingLevel, Type } from "@google/genai";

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
  engine: "gemini" | "chatterbox" | "free";
}

const TTS_CACHE = new Map<string, CachedTtsEntry>();
const MAX_TTS_CACHE_ITEMS = 100;

function getTtsCacheKey(
  mode: string,
  voiceName: string,
  speakingStyle: string,
  text: string,
  extra = ""
): string {
  return crypto
    .createHash("sha256")
    .update(`${mode}|${voiceName}|${speakingStyle}|${extra}|${text.trim()}`)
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

function splitTtsChunks(text: string, maxLen = 175): string[] {
  const cleaned = text.replace(/\s+/g, " ").trim();
  if (!cleaned) return [];
  const sentences = cleaned.split(/(?<=[.!?])\s+|\s*\.\.\.\s*/);
  const chunks: string[] = [];
  let current = "";

  for (const rawPart of sentences) {
    const part = rawPart.trim();
    if (!part) continue;
    if ((current ? `${current} ${part}` : part).length <= maxLen) {
      current = current ? `${current} ${part}` : part;
    } else {
      if (current) {
        chunks.push(current);
        current = "";
      }
      if (part.length <= maxLen) {
        current = part;
      } else {
        const words = part.split(/\s+/);
        for (const word of words) {
          if ((current ? `${current} ${word}` : word).length <= maxLen) {
            current = current ? `${current} ${word}` : word;
          } else {
            if (current) chunks.push(current);
            current = word.slice(0, maxLen);
          }
        }
      }
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

async function fetchFreeTtsChunk(chunk: string, speed: string): Promise<Buffer> {
  const clients = ["tw-ob", "gtx"];
  let lastError: unknown = null;
  for (const client of clients) {
    try {
      const url = `https://translate.google.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(
        chunk
      )}&tl=id&client=${client}&ttsspeed=${speed}`;
      const resp = await fetch(url, {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
          Referer: "https://translate.google.com/",
        },
        signal: AbortSignal.timeout(5000),
      });
      if (!resp.ok) {
        throw new Error(`Free TTS HTTP ${resp.status}`);
      }
      const buf = Buffer.from(await resp.arrayBuffer());
      if (buf.length < 100) {
        throw new Error("Free TTS mengembalikan audio kosong.");
      }
      return buf;
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError instanceof Error ? lastError : new Error("Gagal mengunduh audio cadangan.");
}

async function synthesizeFreeIndonesianTts(
  text: string,
  speakingStyle: string
): Promise<{ audioBase64: string; mimeType: string }> {
  const styleLower = speakingStyle.toLowerCase();
  let speed = "1";
  if (styleLower.includes("fast") || styleLower.includes("energetic") || styleLower.includes("semangat")) {
    speed = "1.08";
  } else if (styleLower.includes("calm") || styleLower.includes("soft") || styleLower.includes("tenang")) {
    speed = "0.92";
  }

  const chunks = splitTtsChunks(text.slice(0, 1800), 175);
  if (chunks.length === 0) {
    throw new Error("Teks narasi kosong.");
  }

  // Fetch up to 4 chunks concurrently to avoid Cloudflare 524 timeouts on longer scripts
  const buffers: Buffer[] = [];
  const CONCURRENCY = 4;
  for (let i = 0; i < chunks.length; i += CONCURRENCY) {
    const slice = chunks.slice(i, i + CONCURRENCY);
    const batchResults = await Promise.all(slice.map((chunk) => fetchFreeTtsChunk(chunk, speed)));
    buffers.push(...batchResults);
  }

  const merged = Buffer.concat(buffers);
  return {
    audioBase64: merged.toString("base64"),
    mimeType: "audio/mpeg",
  };
}

function findWavDataOffset(buf: Buffer): { dataOffset: number; dataSize: number } | null {
  if (buf.length < 44 || buf.toString("ascii", 0, 4) !== "RIFF" || buf.toString("ascii", 8, 12) !== "WAVE") {
    return null;
  }
  let offset = 12;
  while (offset + 8 <= buf.length) {
    const id = buf.toString("ascii", offset, offset + 4);
    const size = buf.readUInt32LE(offset + 4);
    if (id === "data") {
      return { dataOffset: offset + 8, dataSize: Math.min(size, buf.length - (offset + 8)) };
    }
    offset += 8 + size + (size % 2);
  }
  return null;
}

function mergeWavBuffers(buffers: Buffer[]): Buffer {
  if (buffers.length === 0) return Buffer.alloc(0);
  if (buffers.length === 1) return buffers[0];

  const firstMeta = findWavDataOffset(buffers[0]);
  if (!firstMeta) return buffers[0];

  const header = Buffer.from(buffers[0].subarray(0, firstMeta.dataOffset));
  const pcmParts: Buffer[] = [];

  for (const buf of buffers) {
    const meta = findWavDataOffset(buf);
    if (meta && meta.dataSize > 0) {
      pcmParts.push(buf.subarray(meta.dataOffset, meta.dataOffset + meta.dataSize));
    }
  }

  const totalPcmSize = pcmParts.reduce((acc, p) => acc + p.length, 0);
  // Update RIFF chunk size (offset 4) and "data" subchunk size (last 4 bytes of header)
  header.writeUInt32LE(header.length - 8 + totalPcmSize, 4);
  header.writeUInt32LE(totalPcmSize, header.length - 4);
  return Buffer.concat([header, ...pcmParts]);
}

function getChatterboxTuning(preset: string, speakingStyle: string) {
  switch (preset) {
    case "ekspresif":
      return { exaggeration: 0.78, temperature: 0.86, cfgWeight: 0.45 };
    case "santai":
      return { exaggeration: 0.4, temperature: 0.72, cfgWeight: 0.56 };
    case "tegas":
      return { exaggeration: 0.65, temperature: 0.65, cfgWeight: 0.66 };
    default: {
      const lower = speakingStyle.toLowerCase();
      if (lower.includes("upbeat") || lower.includes("enthusiastic")) {
        return { exaggeration: 0.75, temperature: 0.85, cfgWeight: 0.46 };
      }
      if (lower.includes("calm") || lower.includes("reflective")) {
        return { exaggeration: 0.4, temperature: 0.72, cfgWeight: 0.55 };
      }
      return { exaggeration: 0.5, temperature: 0.8, cfgWeight: 0.5 };
    }
  }
}

function decodeDataUrlBytes(dataUrl: string): { buffer: Buffer; mimeType: string; ext: string } | null {
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/i);
  if (!match) return null;
  const mimeType = match[1].toLowerCase();
  const buffer = Buffer.from(match[2], "base64");
  if (buffer.length < 128) return null;
  const ext = mimeType.includes("wav")
    ? "wav"
    : mimeType.includes("mpeg") || mimeType.includes("mp3")
      ? "mp3"
      : mimeType.includes("ogg")
        ? "ogg"
        : "wav";
  return { buffer, mimeType, ext };
}

async function synthesizeChatterboxIndonesianTts(params: {
  text: string;
  speakingStyle: string;
  chatterboxPreset?: string;
  referenceAudioDataUrl?: string;
}): Promise<{ audioBase64: string; mimeType: string }> {
  const baseUrl = (
    process.env.CHATTERBOX_TTS_URL?.trim() || "https://abdasis-chatterbox-indonesian-grandhigh.hf.space"
  ).replace(/\/+$/, "");
  const apiKey = process.env.CHATTERBOX_API_KEY?.trim() || "";
  const isGradio =
    baseUrl.includes(".hf.space") ||
    baseUrl.includes(":7860") ||
    process.env.CHATTERBOX_API_TYPE?.toLowerCase() === "gradio";

  const chunks = splitTtsChunks(params.text.slice(0, 1800), 260);
  if (chunks.length === 0) {
    throw new Error("Teks narasi kosong.");
  }

  const tuning = getChatterboxTuning(params.chatterboxPreset || "default", params.speakingStyle);
  const authHeaders: Record<string, string> = apiKey ? { Authorization: `Bearer ${apiKey}` } : {};
  const decodedSample = params.referenceAudioDataUrl ? decodeDataUrlBytes(params.referenceAudioDataUrl) : null;

  if (!isGradio) {
    // Self-hosted FastAPI Chatterbox Indonesia worker (workers/chatterbox-indonesia/app.py)
    const wavBuffers: Buffer[] = [];
    for (const chunk of chunks) {
      const resp = await fetch(`${baseUrl}/synthesize`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...authHeaders,
        },
        body: JSON.stringify({
          text: chunk,
          preset: params.chatterboxPreset || "default",
          exaggeration: tuning.exaggeration,
          temperature: tuning.temperature,
          cfgWeight: tuning.cfgWeight,
          referenceAudioBase64: decodedSample ? decodedSample.buffer.toString("base64") : undefined,
          referenceMimeType: decodedSample?.mimeType,
        }),
        signal: AbortSignal.timeout(35000),
      });
      if (!resp.ok) {
        throw new Error(`Chatterbox worker HTTP ${resp.status}`);
      }
      const ctype = (resp.headers.get("content-type") || "").toLowerCase();
      if (ctype.includes("application/json")) {
        const j = (await resp.json()) as { audioBase64?: string };
        if (!j.audioBase64) throw new Error("Chatterbox worker mengembalikan JSON kosong.");
        wavBuffers.push(Buffer.from(j.audioBase64, "base64"));
      } else {
        wavBuffers.push(Buffer.from(await resp.arrayBuffer()));
      }
    }
    const merged = mergeWavBuffers(wavBuffers);
    return { audioBase64: merged.toString("base64"), mimeType: "audio/wav" };
  }

  // Gradio 5 API (e.g. abdasis-chatterbox-indonesian-grandhigh.hf.space or private Gradio space)
  let promptFileData: { path: string; meta: { _type: "gradio.FileData" } } | null = null;
  if (decodedSample) {
    const form = new FormData();
    const blob = new Blob([new Uint8Array(decodedSample.buffer)], { type: decodedSample.mimeType });
    form.append("files", blob, `ref_voice.${decodedSample.ext}`);
    const upRes = await fetch(`${baseUrl}/gradio_api/upload`, {
      method: "POST",
      headers: authHeaders,
      body: form,
      signal: AbortSignal.timeout(15000),
    });
    if (upRes.ok) {
      const uploadedPaths = (await upRes.json()) as unknown;
      if (Array.isArray(uploadedPaths) && typeof uploadedPaths[0] === "string") {
        promptFileData = {
          path: uploadedPaths[0],
          meta: { _type: "gradio.FileData" },
        };
      }
    }
  }

  const wavBuffers: Buffer[] = [];
  for (const chunk of chunks) {
    const callRes = await fetch(`${baseUrl}/gradio_api/call/predict`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...authHeaders,
      },
      body: JSON.stringify({
        data: [chunk, promptFileData, tuning.exaggeration, tuning.temperature, 0, tuning.cfgWeight],
      }),
      signal: AbortSignal.timeout(12000),
    });
    if (!callRes.ok) {
      throw new Error(`Chatterbox Gradio HTTP ${callRes.status}`);
    }
    const callJson = (await callRes.json()) as { event_id?: string };
    if (!callJson.event_id) {
      throw new Error("Chatterbox Gradio tidak mengembalikan event_id.");
    }

    const sseRes = await fetch(`${baseUrl}/gradio_api/call/predict/${callJson.event_id}`, {
      headers: authHeaders,
      signal: AbortSignal.timeout(38000),
    });
    if (!sseRes.ok) {
      throw new Error(`Chatterbox Gradio stream HTTP ${sseRes.status}`);
    }
    const sseText = await sseRes.text();
    const completeMatch = sseText.match(/event:\s*complete[\s\S]*?data:\s*(\[[\s\S]*?\])(?:\r?\n|$)/);
    if (!completeMatch) {
      throw new Error("Chatterbox Gradio belum selesai merender suara.");
    }
    const outputs = JSON.parse(completeMatch[1]) as { url?: string; path?: string }[];
    const fileInfo = outputs?.[0];
    const audioUrl = fileInfo?.url || (fileInfo?.path ? `${baseUrl}/gradio_api/file=${fileInfo.path}` : "");
    if (!audioUrl) {
      throw new Error("Chatterbox Gradio tidak mengembalikan file audio.");
    }

    const wavRes = await fetch(audioUrl, {
      headers: authHeaders,
      signal: AbortSignal.timeout(15000),
    });
    if (!wavRes.ok) {
      throw new Error(`Gagal mengunduh file audio Chatterbox (${wavRes.status}).`);
    }
    wavBuffers.push(Buffer.from(await wavRes.arrayBuffer()));
  }

  const merged = mergeWavBuffers(wavBuffers);
  if (merged.length < 100) {
    throw new Error("Audio Chatterbox Indonesia kosong.");
  }
  return {
    audioBase64: merged.toString("base64"),
    mimeType: "audio/wav",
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

type StoredPlanId = "monthly" | "yearly" | "credit_10" | "credit_20";
type StoredOrderStatus = "awaiting_payment" | "pending_verification" | "active" | "rejected";
type GatewayProvider = "manual" | "tripay" | "duitku";

interface GatewayChannelInfo {
  code: string;
  name: string;
  group: string;
  feeText?: string;
}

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
  creditsGranted?: number;
  creditsRemaining?: number;
  gatewayProvider?: GatewayProvider;
  gatewayMethod?: string;
  gatewayReference?: string;
  paymentUrl?: string;
  payCode?: string;
  qrUrl?: string;
  qrString?: string;
  gatewayExpiredAt?: number;
}

function getMembershipPlans() {
  const monthlyPrice = Math.max(10000, Number(process.env.MEMBER_PRICE_MONTHLY) || 47000);
  const lifetimePrice = Math.max(50000, Number(process.env.MEMBER_PRICE_YEARLY) || 149000);
  return [
    {
      id: "yearly" as const,
      name: "Lifetime",
      durationLabel: "Sekali bayar, akses selamanya",
      price: lifetimePrice,
      originalPrice: 249000,
      note: "Bikin proyek sepuasnya, export 1080p unlimited, dapat update fitur baru.",
    },
    {
      id: "monthly" as const,
      name: "Bulanan",
      durationLabel: "Aktif 30 hari",
      price: monthlyPrice,
      originalPrice: 99000,
      note: "Akses selama langganan aktif dengan export 1080p unlimited.",
    },
  ];
}

function getAllOrderablePlans() {
  return [
    ...getMembershipPlans(),
    {
      id: "credit_10" as const,
      name: "Isi 10 Kredit (+2 Bonus)",
      durationLabel: "12 kredit (6 ekspor) · Aktif selamanya",
      price: 10000,
      note: "1 export = 2 kredit. Sekali beli kredit, akun aktif selamanya.",
      credits: 12,
    },
    {
      id: "credit_20" as const,
      name: "Isi 20 Kredit (+6 Bonus)",
      durationLabel: "26 kredit (13 ekspor) · Paling Hemat",
      price: 20000,
      note: "1 export = 2 kredit. Sekali beli kredit, akun aktif selamanya.",
      credits: 26,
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

function getGatewayRuntimeConfig() {
  const rawProvider = (process.env.PAYMENT_GATEWAY || "manual").trim().toLowerCase();
  const provider: GatewayProvider =
    rawProvider === "tripay" ? "tripay" : rawProvider === "duitku" ? "duitku" : "manual";
  const sandbox = (process.env.PAYMENT_GATEWAY_SANDBOX || "true").trim().toLowerCase() !== "false";

  const tripayMerchantCode = process.env.TRIPAY_MERCHANT_CODE?.trim() || "";
  const tripayApiKey = process.env.TRIPAY_API_KEY?.trim() || "";
  const tripayPrivateKey = process.env.TRIPAY_PRIVATE_KEY?.trim() || "";
  const duitkuMerchantCode = process.env.DUITKU_MERCHANT_CODE?.trim() || "";
  const duitkuApiKey = process.env.DUITKU_API_KEY?.trim() || "";

  const tripayReady = Boolean(tripayMerchantCode && tripayApiKey && tripayPrivateKey);
  const duitkuReady = Boolean(duitkuMerchantCode && duitkuApiKey);
  const configured =
    (provider === "tripay" && tripayReady) || (provider === "duitku" && duitkuReady);

  return {
    provider,
    configured,
    sandbox,
    tripayBaseUrl: sandbox ? "https://tripay.co.id/api-sandbox" : "https://tripay.co.id/api",
    duitkuBaseUrl: sandbox ? "https://sandbox.duitku.com" : "https://passport.duitku.com",
    tripayMerchantCode,
    tripayApiKey,
    tripayPrivateKey,
    duitkuMerchantCode,
    duitkuApiKey,
  };
}

function sanitizeGatewayHttpsUrl(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:") return parsed.toString();
  } catch {
    return undefined;
  }
  return undefined;
}

function resolvePublicAppBaseUrl(req: Request): string {
  const configured = process.env.APP_URL?.trim();
  if (configured && /^https?:\/\//i.test(configured) && !configured.includes("MY_APP_URL")) {
    return configured.replace(/\/+$/, "");
  }
  const proto = (req.header("x-forwarded-proto") || req.protocol || "https").split(",")[0].trim();
  const host = (req.header("x-forwarded-host") || req.get("host") || "localhost:3000").split(",")[0].trim();
  return `${proto}://${host}`;
}

function getJakartaDateTimeString(): string {
  const now = new Date(Date.now() + 7 * 60 * 60 * 1000);
  return now.toISOString().replace("T", " ").slice(0, 19);
}

const DEFAULT_TRIPAY_CHANNELS: GatewayChannelInfo[] = [
  { code: "QRIS", name: "QRIS (GoPay, OVO, DANA, ShopeePay, M-Banking)", group: "QRIS" },
  { code: "QRIS2", name: "QRIS All Payment", group: "QRIS" },
  { code: "BCAVA", name: "BCA Virtual Account", group: "Virtual Account" },
  { code: "BRIVA", name: "BRI Virtual Account", group: "Virtual Account" },
  { code: "BNIVA", name: "BNI Virtual Account", group: "Virtual Account" },
  { code: "MANDIRIVA", name: "Mandiri Virtual Account", group: "Virtual Account" },
  { code: "DANA", name: "DANA E-Wallet", group: "E-Wallet" },
  { code: "SHOPEEPAY", name: "ShopeePay", group: "E-Wallet" },
  { code: "ALFAMART", name: "Alfamart", group: "Convenience Store" },
];

const DEFAULT_DUITKU_CHANNELS: GatewayChannelInfo[] = [
  { code: "SP", name: "QRIS (ShopeePay / Semua E-Wallet & M-Banking)", group: "QRIS" },
  { code: "NQ", name: "QRIS Nobu All Payment", group: "QRIS" },
  { code: "BC", name: "BCA Virtual Account", group: "Virtual Account" },
  { code: "M2", name: "Mandiri Virtual Account", group: "Virtual Account" },
  { code: "BR", name: "BRI Virtual Account", group: "Virtual Account" },
  { code: "I1", name: "BNI Virtual Account", group: "Virtual Account" },
  { code: "DA", name: "DANA E-Wallet", group: "E-Wallet" },
  { code: "OV", name: "OVO", group: "E-Wallet" },
  { code: "FT", name: "Alfamart / Retail", group: "Retail" },
];

let gatewayChannelsCache: {
  key: string;
  expiresAt: number;
  channels: GatewayChannelInfo[];
} | null = null;

async function getGatewayChannels(): Promise<GatewayChannelInfo[]> {
  const cfg = getGatewayRuntimeConfig();
  if (!cfg.configured) return [];

  const cacheKey = `${cfg.provider}:${cfg.sandbox ? "sb" : "prod"}:${
    cfg.provider === "tripay" ? cfg.tripayMerchantCode : cfg.duitkuMerchantCode
  }`;
  if (gatewayChannelsCache && gatewayChannelsCache.key === cacheKey && Date.now() < gatewayChannelsCache.expiresAt) {
    return gatewayChannelsCache.channels;
  }

  try {
    if (cfg.provider === "tripay") {
      const resp = await fetch(`${cfg.tripayBaseUrl}/merchant/payment-channel`, {
        headers: { Authorization: `Bearer ${cfg.tripayApiKey}` },
        signal: AbortSignal.timeout(7000),
      });
      const json = (await resp.json()) as {
        success?: boolean;
        data?: {
          code?: string;
          name?: string;
          group?: string;
          active?: boolean;
          total_fee?: { flat?: number; percent?: string | number };
        }[];
      };
      if (resp.ok && json.success && Array.isArray(json.data) && json.data.length > 0) {
        const channels = json.data
          .filter((ch) => ch.active !== false && ch.code && ch.name)
          .map((ch) => ({
            code: String(ch.code),
            name: String(ch.name),
            group: String(ch.group || "Lainnya"),
          }));
        if (channels.length > 0) {
          gatewayChannelsCache = {
            key: cacheKey,
            expiresAt: Date.now() + 10 * 60 * 1000,
            channels,
          };
          return channels;
        }
      }
      return DEFAULT_TRIPAY_CHANNELS;
    }

    if (cfg.provider === "duitku") {
      const amount = String(getMembershipPlans()[0]?.price || 149000);
      const datetime = getJakartaDateTimeString();
      const signature = crypto
        .createHash("sha256")
        .update(`${cfg.duitkuMerchantCode}${amount}${datetime}${cfg.duitkuApiKey}`)
        .digest("hex");
      const resp = await fetch(`${cfg.duitkuBaseUrl}/webapi/api/merchant/paymentmethod/getpaymentmethod`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          merchantcode: cfg.duitkuMerchantCode,
          amount,
          datetime,
          signature,
        }),
        signal: AbortSignal.timeout(7000),
      });
      const json = (await resp.json()) as {
        responseCode?: string;
        paymentFee?: {
          paymentMethod?: string;
          paymentName?: string;
          totalFee?: string;
        }[];
      };
      if (resp.ok && json.responseCode === "00" && Array.isArray(json.paymentFee) && json.paymentFee.length > 0) {
        const priority = ["SP", "NQ", "LQ", "BC", "BR", "M2", "I1", "DA", "OV", "SA", "LA", "BT", "B1", "FT", "IR"];
        const channels = json.paymentFee
          .filter((ch) => ch.paymentMethod && ch.paymentName)
          .map((ch) => {
            const code = String(ch.paymentMethod);
            const name = String(ch.paymentName);
            const upper = `${code} ${name}`.toUpperCase();
            const group = upper.includes("QRIS")
              ? "QRIS"
              : upper.includes("VA") || upper.includes("VIRTUAL") || upper.includes("ATM")
                ? "Virtual Account"
                : upper.includes("ALFA") || upper.includes("RETAIL") || upper.includes("POS")
                  ? "Retail"
                  : "E-Wallet";
            return {
              code,
              name,
              group,
              feeText: ch.totalFee && Number(ch.totalFee) > 0 ? `+Rp${Number(ch.totalFee).toLocaleString("id-ID")}` : undefined,
            };
          })
          .sort((a, b) => {
            const idxA = priority.indexOf(a.code);
            const idxB = priority.indexOf(b.code);
            const rankA = idxA === -1 ? 999 : idxA;
            const rankB = idxB === -1 ? 999 : idxB;
            return rankA - rankB;
          });
        if (channels.length > 0) {
          gatewayChannelsCache = {
            key: cacheKey,
            expiresAt: Date.now() + 10 * 60 * 1000,
            channels,
          };
          return channels;
        }
      }
      return DEFAULT_DUITKU_CHANNELS;
    }
  } catch (err) {
    console.warn("Gateway channel fetch fallback:", err instanceof Error ? err.message : err);
  }

  return cfg.provider === "tripay" ? DEFAULT_TRIPAY_CHANNELS : DEFAULT_DUITKU_CHANNELS;
}

async function createGatewayInvoice(params: {
  orderCode: string;
  fullName: string;
  email: string;
  whatsapp: string;
  planId: string;
  planName: string;
  amount: number;
  channelCode: string;
  appBaseUrl: string;
}): Promise<{
  gatewayProvider: GatewayProvider;
  gatewayMethod: string;
  gatewayReference?: string;
  paymentUrl?: string;
  payCode?: string;
  qrUrl?: string;
  qrString?: string;
  gatewayExpiredAt?: number;
}> {
  const cfg = getGatewayRuntimeConfig();
  if (!cfg.configured) {
    throw new Error("Kredensial Payment Gateway belum lengkap di .env server.");
  }

  const parseGatewayJson = async <T>(resp: globalThis.Response, gatewayName: string): Promise<T> => {
    const raw = (await resp.text()).trim();
    if (!raw || raw.startsWith("<")) {
      if (resp.status === 429) {
        throw new Error(
          `${gatewayName} membatasi akses dari IP server ini (HTTP 429). Coba lagi sebentar, aktifkan Sandbox ("true") untuk uji coba, atau hubungi support ${gatewayName} untuk whitelist IP hosting live.`
        );
      }
      throw new Error(
        `Server ${gatewayName} tidak mengembalikan JSON valid (HTTP ${resp.status}). Periksa mode Sandbox/Production & kunci API.`
      );
    }
    try {
      return JSON.parse(raw) as T;
    } catch {
      throw new Error(`Respons ${gatewayName} tidak terbaca (HTTP ${resp.status}).`);
    }
  };

  if (cfg.provider === "tripay") {
    const method = params.channelCode || "QRIS";
    const amount = Math.round(params.amount);
    const signature = crypto
      .createHmac("sha256", cfg.tripayPrivateKey)
      .update(`${cfg.tripayMerchantCode}${params.orderCode}${amount}`)
      .digest("hex");
    const expiredTime = Math.floor(Date.now() / 1000) + 24 * 60 * 60;

    const resp = await fetch(`${cfg.tripayBaseUrl}/transaction/create`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${cfg.tripayApiKey}`,
        "Content-Type": "application/json",
        Accept: "application/json",
        "User-Agent": "GaloreMotion/1.0",
      },
      body: JSON.stringify({
        method,
        merchant_ref: params.orderCode,
        amount,
        customer_name: params.fullName,
        customer_email: params.email,
        customer_phone: params.whatsapp,
        order_items: [
          {
            sku: `GLM-${params.planId.toUpperCase()}`,
            name: `Galore Motion ${params.planName}`,
            price: amount,
            quantity: 1,
          },
        ],
        callback_url: `${params.appBaseUrl}/api/webhooks/tripay`,
        return_url: `${params.appBaseUrl}/?order=${encodeURIComponent(params.orderCode)}`,
        expired_time: expiredTime,
        signature,
      }),
      signal: AbortSignal.timeout(12000),
    });

    const json = await parseGatewayJson<{
      success?: boolean;
      message?: string;
      data?: {
        reference?: string;
        checkout_url?: string;
        pay_code?: string | number | null;
        qr_url?: string | null;
        qr_string?: string | null;
        expired_time?: number;
      };
    }>(resp, "Tripay");

    if (!resp.ok || !json.success || !json.data) {
      throw new Error(json.message || `Tripay menolak transaksi (${resp.status}).`);
    }

    return {
      gatewayProvider: "tripay",
      gatewayMethod: method,
      gatewayReference: json.data.reference ? String(json.data.reference) : undefined,
      paymentUrl: sanitizeGatewayHttpsUrl(json.data.checkout_url),
      payCode: json.data.pay_code ? String(json.data.pay_code) : undefined,
      qrUrl: sanitizeGatewayHttpsUrl(json.data.qr_url),
      qrString: typeof json.data.qr_string === "string" ? json.data.qr_string : undefined,
      gatewayExpiredAt: json.data.expired_time ? json.data.expired_time * 1000 : expiredTime * 1000,
    };
  }

  // Duitku API v2 Direct Inquiry
  const method = params.channelCode || "SP";
  const paymentAmount = Math.round(params.amount);
  const signature = crypto
    .createHash("md5")
    .update(`${cfg.duitkuMerchantCode}${params.orderCode}${paymentAmount}${cfg.duitkuApiKey}`)
    .digest("hex");

  const resp = await fetch(`${cfg.duitkuBaseUrl}/webapi/api/merchant/v2/inquiry`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      "User-Agent": "GaloreMotion/1.0",
    },
    body: JSON.stringify({
      merchantCode: cfg.duitkuMerchantCode,
      paymentAmount,
      paymentMethod: method,
      merchantOrderId: params.orderCode,
      productDetails: `Galore Motion - ${params.planName}`,
      additionalParam: "",
      merchantUserInfo: params.email,
      customerVaName: params.fullName.slice(0, 20) || "Member Galore",
      email: params.email,
      phoneNumber: params.whatsapp,
      callbackUrl: `${params.appBaseUrl}/api/webhooks/duitku`,
      returnUrl: `${params.appBaseUrl}/?order=${encodeURIComponent(params.orderCode)}`,
      signature,
      expiryPeriod: 1440,
    }),
    signal: AbortSignal.timeout(12000),
  });

  const json = await parseGatewayJson<{
    statusCode?: string;
    statusMessage?: string;
    Message?: string;
    reference?: string;
    paymentUrl?: string;
    vaNumber?: string;
    qrString?: string;
  }>(resp, "Duitku");

  if (!resp.ok || (json.statusCode && json.statusCode !== "00") || !json.paymentUrl) {
    throw new Error(json.statusMessage || json.Message || `Duitku menolak transaksi (${resp.status}).`);
  }

  return {
    gatewayProvider: "duitku",
    gatewayMethod: method,
    gatewayReference: json.reference ? String(json.reference) : undefined,
    paymentUrl: sanitizeGatewayHttpsUrl(json.paymentUrl),
    payCode: json.vaNumber ? String(json.vaNumber) : undefined,
    qrString: typeof json.qrString === "string" && json.qrString ? json.qrString : undefined,
    gatewayExpiredAt: Date.now() + 24 * 60 * 60 * 1000,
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
    creditsGranted: order.creditsGranted,
    gatewayProvider: order.gatewayProvider,
    gatewayMethod: order.gatewayMethod,
    gatewayReference: order.gatewayReference,
    paymentUrl: order.paymentUrl,
    payCode: order.payCode,
    qrUrl: order.qrUrl,
    qrString: order.qrString,
    gatewayExpiredAt: order.gatewayExpiredAt,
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
  app.use(
    express.json({
      limit: "10mb",
      verify: (req, _res, buf) => {
        (req as Request & { rawBody?: Buffer }).rawBody = buf;
      },
    })
  );
  app.use(express.urlencoded({ extended: true }));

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

      const clampedScenes = Math.max(3, Math.min(150, Number(sceneCount) || 12));
      const BATCH_SIZE = 25;
      const moods = ["paper", "dusk", "night"];
      const allRawScenes: Record<string, unknown>[] = [];
      const totalBatches = Math.ceil(clampedScenes / BATCH_SIZE);

      for (let b = 0; b < totalBatches; b++) {
        const startNumber = b * BATCH_SIZE + 1;
        const batchCount = Math.min(BATCH_SIZE, clampedScenes - b * BATCH_SIZE);
        const endNumber = startNumber + batchCount - 1;
        const isFirstBatch = b === 0;
        const isLastBatch = b === totalBatches - 1;

        const prevTail = allRawScenes
          .slice(-2)
          .map((s, k) => `Scene ${startNumber - (allRawScenes.slice(-2).length - k)}: [${String(s.headline || "")}] "${String(s.narasi || "")}"`)
          .join("\n");

        const batchContext =
          totalBatches > 1
            ? `Ini adalah bagian ${b + 1}/${totalBatches} (Scene ${startNumber} sampai ${endNumber} dari total ${clampedScenes} scene).\n` +
              (isFirstBatch
                ? "Mulai dari Hook awal yang memancing rasa ingin tahu."
                : `Lanjutkan alur dengan mulus setelah scene sebelumnya:\n${prevTail}`) +
              (isLastBatch && closingNote
                ? `\nDi scene paling akhir (${endNumber}), tutup dengan catatan/ajakan penutup: "${closingNote}".`
                : "\nJangan tulis penutup CTA dulu karena video masih berlanjut.")
            : closingNote
              ? `Catatan / ajakan penutup untuk scene terakhir: "${closingNote}"`
              : "";

        const response = await generateTextWithRetry({
          contents: `Susun naskah video motion graphics tepat ${batchCount} scene (target durasi video keseluruhan ${durationPreset}, rata-rata 4,25 detik per scene) dalam bahasa Indonesia.
Topik: "${topic || ideaTitle}"
Konsep dipilih: "${ideaTitle || topic}"
Hook awal: "${ideaHook || ""}"
Alur: "${ideaOutline || ""}"
Tujuan: "${goal || "Konten Harian"}"
${batchContext}
Jumlah foto pengguna tersedia: ${photoCount} (indeks foto 0 sampai ${Math.max(0, photoCount - 1)}).

Aturan tiap scene:
- "narasi": kalimat yang diucapkan narator (9–13 kata, ritme pas ~4,25 detik, enak didengar, natural bahasa Indonesia sehari-hari).
- "headline": teks besar singkat yang muncul di layar animasi (2–5 kata).
- "visualCue": kosongkan "" atau isi subjudul penonton maksimal 2–4 kata saja (hanya untuk kinetic_type/quote_callout). DILARANG keras menulis deskripsi animasi, kamera, ikon, latar, atau tata letak layar.
- "motionPreset": pilih salah satu dari: "kinetic_type", "flowchart", "stat_counter", "split_compare", "photo_showcase", "checklist", "quote_callout". Gunakan "photo_showcase" jika ada foto pengguna (${photoCount > 0 ? "WAJIB pakai minimal di 1-2 scene dengan photoIndex valid" : "jangan pakai photo_showcase jika photoCount = 0"}).
- "illustration2d": pilih motif ilustrasi 2D paling relevan dari: "cat_box", "cozy_bed", "note_question", "stress_corner", "shield_wall", "heat_warm", "laptop_tabs", "clock_timer", "coffee_steam", "food_promo", "chart_growth", "lightbulb_idea", "brain_focus", "phone_viral", "money_save", "rocket_boost", "science_flask", "megaphone_cta", "heart_care", "book_story".
- "sceneMood": bergantian secara alami di antara "paper", "dusk", "night".
- "statValue": angka/metrik singkat jika memakai stat_counter atau penekanan angka (misal "3x", "5 Menit", "100%"), jika tidak pakai string kosong "".
- "statLabel": keterangan singkat 2–4 kata di bawah angka, atau "".
- "bullets": WAJIB isi 2–3 poin singkat (2–4 kata per poin) untuk "checklist" atau "flowchart"; WAJIB isi tepat 2 poin [masalah/cara lama, solusi/cara baru] (masing-masing 3–6 kata) untuk "split_compare"; atau array kosong [] untuk preset lainnya.
- "photoIndex": angka index foto (0..${Math.max(0, photoCount - 1)}) jika motionPreset adalah "photo_showcase", atau -1.
- "durationSec": estimasi durasi baca alami sekitar 4.25 detik (antara 3.5 sampai 5.5 detik).`,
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
                      illustration2d: { type: Type.STRING },
                      sceneMood: { type: Type.STRING },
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
                      "illustration2d",
                      "sceneMood",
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

        const parsed = safeParseModelJson<{ scenes?: Record<string, unknown>[] }>(response.text);
        if (Array.isArray(parsed.scenes)) {
          allRawScenes.push(...parsed.scenes.slice(0, batchCount));
        }
      }

      const scenes = allRawScenes.slice(0, clampedScenes).map((s, idx) => {
        const preset = String(s.motionPreset || "kinetic_type");
        const headline = String(s.headline || "").trim();
        const rawCue = String(s.visualCue || "").trim();
        const isTechCue =
          preset !== "kinetic_type" && preset !== "quote_callout"
            ? true
            : !rawCue ||
              rawCue.length > 36 ||
              rawCue.split(/\s+/).filter(Boolean).length > 4 ||
              /[,;:()[\]{}]/.test(rawCue) ||
              /\b(animasi|efek|transisi|zoom|geser|slide|fade|muncul|menampilkan|terlihat|tampak|berputar|melayang|berkedip|menyala|berdenyut|ilustrasi|gambar|foto|ikon|icon|simbol|emoji|logo|karakter|kartun|layar|background|latar|tengah|pojok|kiri|kanan|tombol|indikator|panah|garis|kotak|kartu|grafik|diagram|tipografi|kinetik|counter|checklist|flowchart|callout|quote)\b/i.test(
                rawCue
              );
        const bullets = Array.isArray(s.bullets)
          ? s.bullets.map((b) => String(b || "").trim()).filter(Boolean)
          : [];
        const rawMood = String(s.sceneMood || "").toLowerCase();
        const sceneMood = moods.includes(rawMood) ? rawMood : moods[idx % moods.length];
        const rawDur = Number(s.durationSec);
        const durationSec = Number.isFinite(rawDur) && rawDur > 0 ? Math.max(2.5, Math.min(10, rawDur)) : 4.25;
        return {
          ...s,
          id: `sc-${Date.now()}-${idx + 1}`,
          headline,
          visualCue: isTechCue ? "" : rawCue,
          sceneMood,
          durationSec,
          bullets:
            preset === "split_compare" && bullets.length < 2
              ? [bullets[0] || "Cara lama yang ribet", headline || "Solusi lebih praktis"]
              : bullets,
        };
      });
      res.json({ scenes });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 2b. Generate Bespoke Animated 2D Canvas Scene Code + SFX Cues
  app.post("/api/gemini/draw-2d", async (req: Request, res: Response) => {
    try {
      const { headline = "", narasi = "", styleName = "Sobekan Kertas", durationSec = 4 } = req.body ?? {};
      const cleanNarasi = String(narasi || "").trim().slice(0, 400);
      const cleanHeadline = String(headline || "").trim().slice(0, 120);
      if (!cleanNarasi && !cleanHeadline) {
        res.status(400).json({ error: "Isi judul atau narasi scene terlebih dahulu." });
        return;
      }

      const response = await generateTextWithRetry({
        contents: `Buat kode animasi ilustrasi 2D Canvas JavaScript bergaya kolase kertas/vektor ekspresif untuk satu scene video pendek (area kanvas 720x1280, area fokus gambar di y=240..820, jangan gambar di luar 720x1280 dan sisakan ruang subtitle di bawah y=960).

Data Scene:
- Gaya Visual: ${String(styleName).slice(0, 60)}
- Judul Layar: "${cleanHeadline}"
- Narasi: "${cleanNarasi}"
- Durasi Scene: ${Math.max(2, Math.min(12, Number(durationSec) || 4))} detik

Variabel yang SUDAH tersedia di dalam scope eksekusi:
- ctx: CanvasRenderingContext2D
- W = 720, H = 1280
- PALETTE: { bg, surface, ink, muted, accent, secondary }
- s: { t (detik saat ini), dur (total detik), p (0..1), clamp(v,0,1), lerp(a,b,k), wave(freq,amp,phase), ease: { in, out, inOut, back }, keys(pairs, mode) }

Aturan KETAT keamanan & visual:
1. DILARANG keras menyebut window, document, fetch, eval, Function, localStorage, Audio, Image, setTimeout, prototype, __proto__, constructor, atau API browser apa pun. HANYA pakai ctx, Math, PALETTE, W, H, dan objek s!
2. Gambarlah objek 2D nyata berlapis (misal karakter/benda, efek bayangan tipis 3px, gerakan pegas ease.back, partikel bintang/daun/percikan cahaya) yang menceritakan narasi secara visual.
3. Jangan menggambar teks teknis atau keterangan prompt! Hanya judul singkat bila perlu.
4. Sertakan array "sfxCues" berisi 2-4 suara dari daftar: "whoosh", "pop", "pageflip", "sparkle", "tick", "click", "tada", "ding", "thud", "kucing".`,
        config: {
          systemInstruction:
            "Kamu adalah animator 2D Canvas senior Galore Motion. Tulis kode Canvas 2D JavaScript murni yang ekspresif, aman (tanpa global browser), rapi, dan bebas bug.",
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              code: {
                type: Type.STRING,
                description: "Pure Canvas 2D drawing body JavaScript targeting 720x1280",
              },
              sfxCues: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    atSec: { type: Type.NUMBER },
                    volume: { type: Type.NUMBER },
                  },
                  required: ["name", "atSec"],
                },
              },
            },
            required: ["code", "sfxCues"],
          },
        },
      });

      const parsed = safeParseModelJson<{
        code?: string;
        sfxCues?: { name: string; atSec: number; volume?: number }[];
      }>(response.text);

      const code = typeof parsed.code === "string" ? parsed.code.trim() : "";
      const forbidden =
        /\b(window|document|globalThis|self|top|parent|frames|fetch|XMLHttpRequest|WebSocket|EventSource|localStorage|sessionStorage|indexedDB|cookie|eval|Function|constructor|__proto__|prototype|import|export|require|process|navigator|location|history|alert|confirm|prompt|open|Worker|SharedWorker|ServiceWorker|setTimeout|setInterval|requestAnimationFrame|Audio|Image|HTMLElement)\b/;

      if (!code || code.length > 40000 || forbidden.test(code)) {
        res.status(422).json({
          error: "Skrip animasi 2D dari AI tidak lolos validasi keamanan. Silakan coba lagi.",
        });
        return;
      }

      // Syntax verification before returning
      try {
        new Function("ctx", "s", "W", "H", "PALETTE", code);
      } catch {
        res.status(422).json({
          error: "Kode ilustrasi 2D belum valid secara sintaks. Silakan klik Gambar 2D AI lagi.",
        });
        return;
      }

      const validSfx = new Set([
        "whoosh",
        "pop",
        "pageflip",
        "sparkle",
        "tick",
        "click",
        "tada",
        "ding",
        "thud",
        "kucing",
      ]);
      const safeSfxCues = Array.isArray(parsed.sfxCues)
        ? parsed.sfxCues
            .filter((c) => c && validSfx.has(String(c.name || "").toLowerCase()))
            .slice(0, 6)
            .map((c) => ({
              name: String(c.name).toLowerCase(),
              atSec: Math.max(0.02, Math.min(Number(durationSec) - 0.15, Number(c.atSec) || 0.2)),
              volume: Math.max(0.1, Math.min(0.9, Number(c.volume) || 0.55)),
            }))
        : [];

      res.json({ code, sfxCues: safeSfxCues });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 3. Generate Indonesian Narrator Speech (Cache + Gemini TTS + Chatterbox Indonesia + Free Fallback)
  app.post("/api/gemini/tts", async (req: Request, res: Response) => {
    try {
      const {
        text,
        voiceName = "Kore",
        speakingStyle = "Clear, warm, natural Indonesian narrator",
        ttsMode = "auto",
        chatterboxPreset = "default",
        referenceAudioDataUrl = "",
      } = req.body ?? {};
      if (!text || typeof text !== "string" || !text.trim()) {
        res.status(400).json({ error: "Teks narasi tidak boleh kosong." });
        return;
      }

      const trimmedText = text.trim();
      const validVoices = ["Kore", "Puck", "Charon", "Fenrir", "Zephyr"];
      const chosenVoice = validVoices.includes(voiceName) ? voiceName : "Kore";
      const normalizedMode =
        ttsMode === "chatterbox"
          ? "chatterbox"
          : ttsMode === "edge" || ttsMode === "free"
            ? "free"
            : "auto";
      const cleanPreset = typeof chatterboxPreset === "string" ? chatterboxPreset : "default";
      const refSig =
        typeof referenceAudioDataUrl === "string" && referenceAudioDataUrl.startsWith("data:")
          ? `${referenceAudioDataUrl.length}:${referenceAudioDataUrl.slice(-32)}`
          : "";

      // Check exact cache first (0 quota consumed)
      const exactKey = getTtsCacheKey(
        normalizedMode,
        chosenVoice,
        speakingStyle,
        trimmedText,
        normalizedMode === "chatterbox" ? `${cleanPreset}:${refSig}` : ""
      );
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

      // Chatterbox Indonesia mode (unlimited open-source Indonesian + zero-shot voice cloning)
      if (normalizedMode === "chatterbox") {
        try {
          const cbRes = await synthesizeChatterboxIndonesianTts({
            text: trimmedText,
            speakingStyle,
            chatterboxPreset: cleanPreset,
            referenceAudioDataUrl: typeof referenceAudioDataUrl === "string" ? referenceAudioDataUrl : undefined,
          });
          const entry: CachedTtsEntry = { ...cbRes, engine: "chatterbox" };
          setTtsCache(exactKey, entry);
          res.json({
            ...cbRes,
            engine: "chatterbox",
            cached: false,
            fallbackUsed: false,
          });
          return;
        } catch (cbErr) {
          console.warn(
            "Chatterbox Indonesia fallback triggered:",
            cbErr instanceof Error ? cbErr.message : cbErr
          );
          const freeRes = await synthesizeFreeIndonesianTts(trimmedText, speakingStyle);
          const entry: CachedTtsEntry = { ...freeRes, engine: "free" };
          setTtsCache(exactKey, entry);
          res.json({
            ...freeRes,
            engine: "free",
            cached: false,
            fallbackUsed: true,
          });
          return;
        }
      }

      // Direct Free TTS mode (unlimited Indonesian narrator, 0 Gemini quota)
      if (normalizedMode === "free" || !process.env.GEMINI_API_KEY?.trim()) {
        const freeRes = await synthesizeFreeIndonesianTts(trimmedText, speakingStyle);
        const entry: CachedTtsEntry = { ...freeRes, engine: "free" };
        setTtsCache(exactKey, entry);
        res.json({
          ...freeRes,
          engine: "free",
          cached: false,
          fallbackUsed: Boolean(normalizedMode !== "free"),
        });
        return;
      }

      // Auto mode: Try Gemini TTS (with 25s timeout guard), fallback seamlessly to Free Indonesian TTS
      try {
        const response = await Promise.race([
          generateTtsWithRetry({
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
          }),
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error("Gemini TTS timeout 25s")), 25000)
          ),
        ]);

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
        const freeRes = await synthesizeFreeIndonesianTts(trimmedText, speakingStyle);
        const entry: CachedTtsEntry = { ...freeRes, engine: "free" };
        setTtsCache(exactKey, entry);
        res.json({
          ...freeRes,
          engine: "free",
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
Pilih pattern dari: "washi_sobekan", "paper_grain", "dot_grid", "blueprint_grid", "retro_horizon", "hud_scan", "clean_minimal", "brutalist_grid", "glass_aurora", "chalkboard_dust", "comic_halftone", "editorial_lines", "watercolor_wash", "pixel_arcade", "cel_speedlines", "ukiyoe_scroll", "wayang_siluet", "vintage_film", "crayon_pastel", "paper_lightbox", "notebook_sketch", "docu_noir".
Pilih strokeStyle dari: "ripped_paper", "hand_drawn", "cutout_shadow", "technical_line", "ui_card", "neon_glow", "continuous_line", "brutalist_hard", "glass_frost", "chalk_sketch", "pixel_box", "woodblock_frame".`,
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
  app.get("/api/membership/config", async (_req: Request, res: Response) => {
    const gatewayCfg = getGatewayRuntimeConfig();
    const channels = gatewayCfg.configured ? await getGatewayChannels() : [];
    res.json({
      plans: getMembershipPlans(),
      payment: getPaymentDestination(),
      gateway: {
        provider: gatewayCfg.configured ? gatewayCfg.provider : "manual",
        configured: gatewayCfg.configured,
        sandbox: gatewayCfg.sandbox,
        channels,
      },
    });
  });

  // 6. Register Paid Member Order (creates Payment Gateway invoice when configured, else manual bank transfer)
  app.post("/api/membership/register", async (req: Request, res: Response) => {
    const body = req.body ?? {};
    const fullName = String(body.fullName || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const whatsapp = String(body.whatsapp || "").replace(/[^\d+]/g, "").trim();
    const rawPlanId = String(body.planId || "monthly").trim();
    const paymentChannel = String(body.paymentChannel || "").trim().toUpperCase();
    const planId: StoredPlanId =
      rawPlanId === "yearly" || rawPlanId === "credit_10" || rawPlanId === "credit_20"
        ? rawPlanId
        : "monthly";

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

    const plans = getAllOrderablePlans();
    const selectedPlan = plans.find((p) => p.id === planId) || plans[0];
    const orders = readOrders();
    const orderCode = generateUniqueOrderCode(orders);
    const creditsGranted = "credits" in selectedPlan ? selectedPlan.credits : undefined;
    const gatewayCfg = getGatewayRuntimeConfig();

    if (gatewayCfg.configured) {
      try {
        const invoice = await createGatewayInvoice({
          orderCode,
          fullName,
          email,
          whatsapp,
          planId: selectedPlan.id,
          planName: selectedPlan.name,
          amount: selectedPlan.price,
          channelCode: paymentChannel,
          appBaseUrl: resolvePublicAppBaseUrl(req),
        });

        const newOrder: StoredMembershipOrder = {
          orderCode,
          fullName,
          email,
          whatsapp,
          planId: selectedPlan.id,
          planLabel: selectedPlan.name,
          basePrice: selectedPlan.price,
          uniqueCode: 0,
          exactAmount: selectedPlan.price,
          status: "awaiting_payment",
          createdAt: Date.now(),
          ...(creditsGranted ? { creditsGranted, creditsRemaining: creditsGranted } : {}),
          ...invoice,
        };

        orders.unshift(newOrder);
        writeOrders(orders);
        res.json({ order: toPublicOrderSummary(newOrder) });
        return;
      } catch (gwErr) {
        const msg = gwErr instanceof Error ? gwErr.message : "Gagal membuat tagihan Payment Gateway.";
        res.status(502).json({ error: msg });
        return;
      }
    }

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
      gatewayProvider: "manual",
      ...(creditsGranted ? { creditsGranted, creditsRemaining: creditsGranted } : {}),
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

  // 9. Activate / Login Member via Verified Email (or optional Member Code)
  app.post("/api/membership/activate", (req: Request, res: Response) => {
    const email = String(req.body?.email || "").trim().toLowerCase();
    const memberCode = String(req.body?.memberCode || "").trim().toUpperCase();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: "Masukkan Email yang terdaftar dengan format valid." });
      return;
    }

    const orders = readOrders();
    const activeOrdersForEmail = orders.filter(
      (o) => o.email.toLowerCase() === email && o.status === "active"
    );

    const found = memberCode
      ? activeOrdersForEmail.find(
          (o) =>
            typeof o.memberPass === "string" &&
            timingSafeEqualsText(o.memberPass.toUpperCase(), memberCode)
        )
      : activeOrdersForEmail.find(
          (o) => o.planId === "yearly" || o.planId === "monthly"
        ) || activeOrdersForEmail[0];

    if (!found) {
      const pendingOrder = orders.find(
        (o) =>
          o.email.toLowerCase() === email &&
          (o.status === "pending_verification" || o.status === "awaiting_payment")
      );
      if (pendingOrder) {
        res.status(401).json({
          error:
            pendingOrder.status === "pending_verification"
              ? "Pembayaran untuk email ini sedang menunggu verifikasi admin."
              : "Email sudah terdaftar tetapi belum ada konfirmasi pembayaran.",
        });
        return;
      }
      res.status(401).json({
        error: "Email belum terdaftar sebagai Member aktif. Silakan daftar atau pastikan sudah diverifikasi admin.",
      });
      return;
    }

    res.json({
      active: true,
      member: {
        email: found.email,
        fullName: found.fullName,
        orderCode: found.orderCode,
        planId: found.planId,
        planLabel: found.planLabel,
        memberCode: found.memberPass || found.orderCode,
        activatedAt: found.activatedAt || Date.now(),
        ...(typeof found.creditsRemaining === "number"
          ? { creditsRemaining: found.creditsRemaining }
          : {}),
      },
    });
  });

  // 9b. Consume 2 export credits for credit-pack members
  app.post("/api/membership/consume-credit", (req: Request, res: Response) => {
    const email = String(req.body?.email || "").trim().toLowerCase();
    const orderCode = String(req.body?.orderCode || "").trim().toUpperCase();
    const cost = Math.max(1, Number(req.body?.cost) || 2);
    if (!email || !orderCode) {
      res.status(400).json({ error: "Data sesi member tidak lengkap." });
      return;
    }
    const orders = readOrders();
    const idx = orders.findIndex(
      (o) =>
        o.email.toLowerCase() === email &&
        o.orderCode.toUpperCase() === orderCode &&
        o.status === "active"
    );
    if (idx === -1) {
      res.status(404).json({ error: "Sesi member aktif tidak ditemukan." });
      return;
    }
    const order = orders[idx];
    if (order.planId === "monthly" || order.planId === "yearly") {
      res.json({ ok: true, unlimited: true });
      return;
    }
    const currentCredits = typeof order.creditsRemaining === "number" ? order.creditsRemaining : 0;
    if (currentCredits < cost) {
      res.status(402).json({ error: "Kredit ekspor sudah habis. Silakan isi kredit atau upgrade member." });
      return;
    }
    const updatedCredits = Math.max(0, currentCredits - cost);
    orders[idx] = { ...order, creditsRemaining: updatedCredits };
    writeOrders(orders);
    res.json({ ok: true, creditsRemaining: updatedCredits });
  });

  const gatewayPollCooldown = new Map<string, number>();

  async function syncOrderStatusWithGateway(order: StoredMembershipOrder): Promise<StoredMembershipOrder> {
    if (order.status === "active") return order;
    if (order.gatewayProvider !== "duitku" && order.gatewayProvider !== "tripay") return order;

    const cfg = getGatewayRuntimeConfig();
    if (!cfg.configured || cfg.provider !== order.gatewayProvider) return order;

    const now = Date.now();
    const lastCheck = gatewayPollCooldown.get(order.orderCode) || 0;
    if (now - lastCheck < 3000) return order;
    gatewayPollCooldown.set(order.orderCode, now);

    try {
      if (order.gatewayProvider === "duitku") {
        const signature = crypto
          .createHash("md5")
          .update(`${cfg.duitkuMerchantCode}${order.orderCode}${cfg.duitkuApiKey}`)
          .digest("hex");
        const resp = await fetch(`${cfg.duitkuBaseUrl}/webapi/api/merchant/transactionStatus`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            merchantCode: cfg.duitkuMerchantCode,
            merchantOrderId: order.orderCode,
            signature,
          }),
          signal: AbortSignal.timeout(7000),
        });
        const json = (await resp.json()) as {
          statusCode?: string;
          amount?: string | number;
          reference?: string;
        };
        if (resp.ok && json.statusCode === "00") {
          const paidAmount = Number(json.amount || order.exactAmount);
          if (Number.isFinite(paidAmount) && paidAmount >= order.basePrice) {
            const orders = readOrders();
            const idx = orders.findIndex((o) => o.orderCode === order.orderCode);
            if (idx !== -1 && orders[idx].status !== "active") {
              orders[idx] = {
                ...orders[idx],
                status: "active",
                activatedAt: orders[idx].activatedAt || now,
                confirmedAt: orders[idx].confirmedAt || now,
                memberPass:
                  orders[idx].memberPass ||
                  `GLM-PRO-${crypto.randomBytes(3).toString("hex").toUpperCase()}`,
                paymentMethod: `Duitku ${orders[idx].gatewayMethod || "Otomatis"}`,
                amountPaid: paidAmount,
                gatewayReference: json.reference || orders[idx].gatewayReference,
                rejectionReason: undefined,
              };
              writeOrders(orders);
              return orders[idx];
            }
          }
        }
      } else if (order.gatewayProvider === "tripay" && order.gatewayReference) {
        const resp = await fetch(
          `${cfg.tripayBaseUrl}/transaction/detail?reference=${encodeURIComponent(order.gatewayReference)}`,
          {
            headers: { Authorization: `Bearer ${cfg.tripayApiKey}` },
            signal: AbortSignal.timeout(7000),
          }
        );
        const json = (await resp.json()) as {
          success?: boolean;
          data?: { status?: string; amount?: number; payment_method_code?: string };
        };
        if (resp.ok && json.success && String(json.data?.status || "").toUpperCase() === "PAID") {
          const paidAmount = Number(json.data?.amount || order.exactAmount);
          if (Number.isFinite(paidAmount) && paidAmount >= order.basePrice) {
            const orders = readOrders();
            const idx = orders.findIndex((o) => o.orderCode === order.orderCode);
            if (idx !== -1 && orders[idx].status !== "active") {
              orders[idx] = {
                ...orders[idx],
                status: "active",
                activatedAt: orders[idx].activatedAt || now,
                confirmedAt: orders[idx].confirmedAt || now,
                memberPass:
                  orders[idx].memberPass ||
                  `GLM-PRO-${crypto.randomBytes(3).toString("hex").toUpperCase()}`,
                paymentMethod: `Tripay ${json.data?.payment_method_code || orders[idx].gatewayMethod || "Otomatis"}`,
                amountPaid: paidAmount,
                rejectionReason: undefined,
              };
              writeOrders(orders);
              return orders[idx];
            }
          }
        }
      }
    } catch {
      // keep non-fatal if gateway status API temporarily unavailable
    }

    return order;
  }

  // 9c. Lightweight Payment Status Poll (non-sensitive order status + direct gateway fallback check)
  app.get("/api/membership/poll/:orderCode", async (req: Request, res: Response) => {
    const code = String(req.params.orderCode || "").trim().toUpperCase();
    if (!code) {
      res.status(400).json({ error: "Kode order tidak valid." });
      return;
    }
    const orders = readOrders();
    let found = orders.find((o) => o.orderCode.toUpperCase() === code);
    if (!found) {
      res.status(404).json({ error: "Order tidak ditemukan." });
      return;
    }
    if (found.status !== "active") {
      found = await syncOrderStatusWithGateway(found);
    }
    res.json({
      orderCode: found.orderCode,
      status: found.status,
      active: found.status === "active",
      planLabel: found.planLabel,
    });
  });

  // 9d. Tripay Webhook Callback (HMAC-SHA256 rawBody signature verification)
  const handleTripayWebhook = (req: Request, res: Response) => {
    const cfg = getGatewayRuntimeConfig();
    if (!cfg.tripayPrivateKey) {
      res.status(503).json({ success: false, message: "Tripay belum dikonfigurasi." });
      return;
    }

    const incomingSignature = String(req.header("x-callback-signature") || "").trim().toLowerCase();
    const callbackEvent = String(req.header("x-callback-event") || "").trim().toLowerCase();
    const rawBodyBuf = (req as Request & { rawBody?: Buffer }).rawBody;
    const rawPayload = rawBodyBuf ? rawBodyBuf.toString("utf8") : JSON.stringify(req.body ?? {});

    const computedSignature = crypto
      .createHmac("sha256", cfg.tripayPrivateKey)
      .update(rawPayload)
      .digest("hex")
      .toLowerCase();

    if (!incomingSignature || !timingSafeEqualsText(computedSignature, incomingSignature)) {
      res.status(403).json({ success: false, message: "Invalid signature" });
      return;
    }

    if (callbackEvent && callbackEvent !== "payment_status") {
      res.json({ success: true });
      return;
    }

    const data = (req.body ?? {}) as {
      reference?: string;
      merchant_ref?: string;
      status?: string;
      total_amount?: number;
      amount_received?: number;
      payment_method?: string;
    };

    const merchantRef = String(data.merchant_ref || "").trim().toUpperCase();
    const paymentStatus = String(data.status || "").trim().toUpperCase();
    const orders = readOrders();
    const idx = orders.findIndex(
      (o) =>
        o.orderCode.toUpperCase() === merchantRef ||
        (data.reference && o.gatewayReference === String(data.reference))
    );

    if (idx === -1) {
      res.status(404).json({ success: false, message: "Order tidak ditemukan" });
      return;
    }

    const order = orders[idx];
    if (paymentStatus === "PAID") {
      const paidTotal = Number(data.total_amount ?? data.amount_received ?? 0);
      if (paidTotal > 0 && paidTotal < order.basePrice) {
        res.status(400).json({ success: false, message: "Nominal pembayaran kurang." });
        return;
      }

      if (order.status !== "active") {
        const now = Date.now();
        orders[idx] = {
          ...order,
          status: "active",
          activatedAt: order.activatedAt || now,
          confirmedAt: order.confirmedAt || now,
          memberPass:
            order.memberPass || `GLM-PRO-${crypto.randomBytes(3).toString("hex").toUpperCase()}`,
          paymentMethod: `Tripay ${String(data.payment_method || order.gatewayMethod || "Otomatis")}`,
          amountPaid: paidTotal || order.exactAmount,
          rejectionReason: undefined,
        };
        writeOrders(orders);
      }
    }

    res.json({ success: true });
  };
  app.post("/api/webhooks/tripay", handleTripayWebhook);
  app.post("/api/membership/webhook/tripay", handleTripayWebhook);

  // 9e. Duitku Webhook Callback (MD5 signature verification over x-www-form-urlencoded)
  const handleDuitkuWebhook = (req: Request, res: Response) => {
    const cfg = getGatewayRuntimeConfig();
    if (!cfg.duitkuMerchantCode || !cfg.duitkuApiKey) {
      res.status(503).send("Duitku not configured");
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const merchantCode = String(body.merchantCode || "").trim();
    const amount = String(body.amount || "").trim();
    const merchantOrderId = String(body.merchantOrderId || "").trim();
    const incomingSignature = String(body.signature || "").trim().toLowerCase();
    const resultCode = String(body.resultCode || "").trim();
    const paymentCode = String(body.paymentCode || "").trim();

    if (!merchantCode || !amount || !merchantOrderId || !incomingSignature) {
      res.status(400).send("Missing parameters");
      return;
    }

    if (!timingSafeEqualsText(merchantCode, cfg.duitkuMerchantCode)) {
      res.status(403).send("Invalid merchant");
      return;
    }

    const expectedSignature = crypto
      .createHash("md5")
      .update(`${merchantCode}${amount}${merchantOrderId}${cfg.duitkuApiKey}`)
      .digest("hex")
      .toLowerCase();

    if (!timingSafeEqualsText(expectedSignature, incomingSignature)) {
      res.status(403).send("Bad Signature");
      return;
    }

    const orders = readOrders();
    const idx = orders.findIndex(
      (o) => o.orderCode.toUpperCase() === merchantOrderId.toUpperCase()
    );
    if (idx === -1) {
      res.status(404).send("Order not found");
      return;
    }

    const order = orders[idx];
    if (resultCode === "00") {
      const paidNum = Number(amount);
      if (!Number.isFinite(paidNum) || paidNum < order.basePrice) {
        res.status(400).send("Invalid amount");
        return;
      }

      if (order.status !== "active") {
        const now = Date.now();
        orders[idx] = {
          ...order,
          status: "active",
          activatedAt: order.activatedAt || now,
          confirmedAt: order.confirmedAt || now,
          memberPass:
            order.memberPass || `GLM-PRO-${crypto.randomBytes(3).toString("hex").toUpperCase()}`,
          paymentMethod: `Duitku ${paymentCode || order.gatewayMethod || "Otomatis"}`,
          amountPaid: paidNum,
          rejectionReason: undefined,
        };
        writeOrders(orders);
      }
    }

    res.status(200).send("OK");
  };
  app.post("/api/webhooks/duitku", handleDuitkuWebhook);
  app.post("/api/membership/webhook/duitku", handleDuitkuWebhook);

  // 10. Admin Verification Console Endpoints (/admingaloremotion)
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

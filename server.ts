import "dotenv/config";
import express from "express";
import type { NextFunction, Request, Response } from "express";
import path from "path";
import fs from "fs";
import crypto from "crypto";
import https from "https";
import { fileURLToPath } from "url";
import { GoogleGenAI, ThinkingLevel, Type } from "@google/genai";
import { buildCategoryIdeaInstructions } from "./src/utils/ideaPromptRules.ts";
import { buildCategoryScriptInstructions } from "./src/utils/scriptPromptRules.ts";
import {
  buildBatchSceneFixPrompt,
  buildBatchSceneFixPromptParts,
  buildBatchScenePrompt,
  buildBatchScenePromptParts,
  extractSfxCuesFromSceneCode,
  parseBatchSceneJsResponse,
  validateSceneJsBlock,
} from "./src/utils/batchScenePrompt.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = path.resolve(__dirname, "data");
const MEMBERSHIPS_FILE = path.join(DATA_DIR, "memberships.json");
const TOKEN_WALLETS_FILE = path.join(DATA_DIR, "token-wallets.json");
const AFFILIATES_FILE = path.join(DATA_DIR, "affiliates.json");
const ANALYTICS_FILE = path.join(DATA_DIR, "analytics.json");

interface StoredAnalyticsDay {
  pageviews: number;
  uniqueVisitors: number;
  visitorHashes?: string[];
  pages: Record<string, number>;
  referrers: Record<string, number>;
  devices: { mobile: number; desktop: number };
}

interface StoredAnalyticsDb {
  salt: string;
  days: Record<string, StoredAnalyticsDay>;
  updatedAt: number;
}

const ANALYTICS_BOT_RE =
  /bot|crawl|spider|slurp|mediapartners|facebookexternalhit|whatsapp|telegrambot|twitterbot|linkedinbot|discordbot|bingpreview|google-structured-data|lighthouse|headlesschrome|curl|wget|python-requests|go-http-client|uptime|pingdom|gtmetrix/i;
const ANALYTICS_ALLOWED_PATHS = new Set(["/", "/app", "/promo", "/konfirmasi"]);
const analyticsRateMap = new Map<string, { count: number; resetAt: number }>();
let analyticsDbCache: StoredAnalyticsDb | null = null;
let analyticsFlushTimer: NodeJS.Timeout | null = null;

function getWibDateKey(offsetDays = 0): string {
  const wibMs = Date.now() + 7 * 60 * 60 * 1000 + offsetDays * 86_400_000;
  return new Date(wibMs).toISOString().slice(0, 10);
}

function getAnalyticsDb(): StoredAnalyticsDb {
  if (analyticsDbCache) return analyticsDbCache;
  try {
    if (fs.existsSync(ANALYTICS_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(ANALYTICS_FILE, "utf8")) as Partial<StoredAnalyticsDb>;
      if (parsed && typeof parsed === "object" && parsed.days && typeof parsed.days === "object") {
        analyticsDbCache = {
          salt: typeof parsed.salt === "string" && parsed.salt.length >= 16
            ? parsed.salt
            : crypto.randomBytes(24).toString("hex"),
          days: parsed.days,
          updatedAt: Number(parsed.updatedAt) || Date.now(),
        };
        return analyticsDbCache;
      }
    }
  } catch {
    // start fresh if file corrupted
  }
  analyticsDbCache = {
    salt: crypto.randomBytes(24).toString("hex"),
    days: {},
    updatedAt: Date.now(),
  };
  return analyticsDbCache;
}

function pruneAnalyticsDb(db: StoredAnalyticsDb): void {
  const cutoffDay = getWibDateKey(-89);
  const hashKeepCutoff = getWibDateKey(-3);
  for (const dateKey of Object.keys(db.days)) {
    if (dateKey < cutoffDay) {
      delete db.days[dateKey];
      continue;
    }
    if (dateKey < hashKeepCutoff && db.days[dateKey].visitorHashes) {
      delete db.days[dateKey].visitorHashes;
    }
  }
}

function flushAnalyticsDbNow(): void {
  if (!analyticsDbCache) return;
  try {
    pruneAnalyticsDb(analyticsDbCache);
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmpFile = `${ANALYTICS_FILE}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(analyticsDbCache), "utf8");
    fs.renameSync(tmpFile, ANALYTICS_FILE);
  } catch (err) {
    console.warn("[analytics] Gagal menyimpan analytics.json:", err);
  }
}

function scheduleAnalyticsFlush(): void {
  if (analyticsFlushTimer) return;
  analyticsFlushTimer = setTimeout(() => {
    analyticsFlushTimer = null;
    flushAnalyticsDbNow();
  }, 5000);
  if (typeof analyticsFlushTimer.unref === "function") {
    analyticsFlushTimer.unref();
  }
}

function normalizeAnalyticsPath(rawPath: unknown): string | null {
  const clean = String(rawPath || "/")
    .split("?")[0]
    .split("#")[0]
    .toLowerCase()
    .replace(/\/+$/, "") || "/";
  if (clean.startsWith("/api") || clean.startsWith("/__") || clean === "/admingaloremotion") {
    return null;
  }
  if (ANALYTICS_ALLOWED_PATHS.has(clean)) return clean;
  return "/";
}

function normalizeAnalyticsReferrer(rawRef: unknown, reqHost: string): string {
  const str = String(rawRef || "").trim();
  if (!str) return "Direct / Ketik Langsung";
  try {
    const parsed = new URL(str);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return "Direct / Ketik Langsung";
    }
    const host = parsed.hostname.toLowerCase().replace(/^www\./, "").slice(0, 64);
    const ownHost = reqHost.toLowerCase().split(":")[0].replace(/^www\./, "");
    if (!host || host === ownHost || host === "galoremotion.xyz" || host === "localhost" || host === "127.0.0.1") {
      return "Direct / Ketik Langsung";
    }
    if (host.includes("google.")) return "Google Search";
    if (host.includes("bing.") || host.includes("duckduckgo.") || host.includes("yahoo.")) return "Bing / Pencarian Lain";
    if (host.includes("tiktok.")) return "TikTok";
    if (host.includes("instagram.") || host === "l.instagram.com") return "Instagram";
    if (host.includes("facebook.") || host === "fb.com" || host === "l.facebook.com" || host === "lm.facebook.com") return "Facebook";
    if (host.includes("t.co") || host.includes("twitter.") || host === "x.com") return "X / Twitter";
    if (host.includes("youtube.") || host === "youtu.be") return "YouTube";
    if (host.includes("whatsapp.")) return "WhatsApp";
    if (host.includes("t.me") || host.includes("telegram.")) return "Telegram";
    if (host.includes("threads.")) return "Threads";
    if (host.includes("chatgpt.") || host.includes("perplexity.") || host.includes("gemini.google")) return "AI Search";
    if (host === "__proto__" || host === "constructor" || host === "prototype") return "Lainnya";
    return host;
  } catch {
    return "Direct / Ketik Langsung";
  }
}

function checkAnalyticsRateLimit(clientKey: string): boolean {
  const now = Date.now();
  if (analyticsRateMap.size > 5000) {
    for (const [k, v] of analyticsRateMap.entries()) {
      if (v.resetAt <= now) analyticsRateMap.delete(k);
    }
  }
  const existing = analyticsRateMap.get(clientKey);
  if (!existing || existing.resetAt <= now) {
    analyticsRateMap.set(clientKey, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (existing.count >= 30) return false;
  existing.count += 1;
  return true;
}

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

function isModelNotFoundError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return msg.includes("404") || msg.includes("NOT_FOUND") || msg.includes("not found");
}

const databyteModelsCache = new Map<string, { models: string[]; timestamp: number }>();
const databyteWorkingModelCache = new Map<string, string>();

function getNormalizedDataByteBaseUrl(): string {
  let baseUrl = (process.env.DATABYTE_BASE_URL || "https://ai.databyte.co.id/gateway/v1")
    .trim()
    .replace(/\/+$/, "");
  if (baseUrl.includes("api.databyte.co.id")) {
    baseUrl = baseUrl.replace("api.databyte.co.id", "ai.databyte.co.id");
  }
  if (baseUrl.endsWith("/chat/completions")) {
    baseUrl = baseUrl.replace(/\/chat\/completions$/, "");
  }
  if (baseUrl.endsWith("/v1") && !baseUrl.includes("/gateway/v1")) {
    baseUrl = baseUrl.replace(/\/v1$/, "/gateway/v1");
  }
  if (!baseUrl.includes("/gateway/v1")) {
    if (baseUrl.endsWith("/gateway")) {
      baseUrl = `${baseUrl}/v1`;
    } else {
      baseUrl = `${baseUrl}/gateway/v1`;
    }
  }
  return baseUrl;
}

async function fetchAvailableDataByteModels(
  baseUrl: string,
  apiKey: string,
  forceRefresh = false
): Promise<{ models: string[]; error?: string }> {
  const cached = databyteModelsCache.get(apiKey);
  if (!forceRefresh && cached && Date.now() - cached.timestamp < 60000) {
    return { models: cached.models };
  }
  try {
    const resp = await fetch(`${baseUrl}/models`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
      signal: AbortSignal.timeout(10000),
    });
    if (!resp.ok) {
      const errText = await resp.text().catch(() => "");
      let detail = errText;
      try {
        const parsed = JSON.parse(errText);
        detail = parsed?.error?.message || parsed?.message || errText;
      } catch {
        // raw
      }
      return { models: [], error: `DataByte /models error (${resp.status}): ${detail.slice(0, 220)}` };
    }
    const json = (await resp.json()) as { data?: { id?: string }[] };
    if (Array.isArray(json.data)) {
      const models = json.data.map((m) => String(m.id || "").trim()).filter(Boolean);
      databyteModelsCache.set(apiKey, { models, timestamp: Date.now() });
      return { models };
    }
    return { models: [] };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.warn("[DataByte] Gagal fetch /gateway/v1/models:", err);
    return { models: [], error: `Gagal koneksi ke DataByte: ${msg}` };
  }
}

function extractDataByteKey(req: Request): string {
  let raw = String(req.get("x-databyte-key") || process.env.DATABYTE_API_KEY || "").trim();
  if ((raw.startsWith('"') && raw.endsWith('"')) || (raw.startsWith("'") && raw.endsWith("'"))) {
    raw = raw.slice(1, -1).trim();
  }
  if (!raw) return "";
  if (!/^[\x21-\x7e]{8,350}$/.test(raw)) return "";
  return raw;
}

function extractUserGeminiKey(req: Request): string {
  const raw = String(req.get("x-user-gemini-key") || "").trim();
  if (!raw) return "";
  // Enforce printable ASCII header chars and reasonable length (no whitespace/newlines)
  if (!/^[\x21-\x7e]{20,160}$/.test(raw)) return "";
  return raw;
}

async function generateTextWithRetry(
  params: Omit<Parameters<typeof ai.models.generateContent>[0], "model">,
  customApiKey?: string,
  databyteKey?: string,
  preferredEngine?: "databyte" | "gemini",
  onChunk?: (accumulatedLength: number) => void,
  modelOverride?: string
) {
  const effectiveDatabyteKey =
    databyteKey ||
    (preferredEngine === "databyte" && process.env.DATABYTE_API_KEY
      ? process.env.DATABYTE_API_KEY.trim()
      : "");

  if (preferredEngine === "databyte" && !effectiveDatabyteKey) {
    throw new Error(
      "Kunci API DataByte belum dipasang. Masukkan API Key DataByte (sk-db-...) di kolom DataByte atau di .env server."
    );
  }

  if (effectiveDatabyteKey && preferredEngine !== "gemini") {
    try {
      const baseUrl = getNormalizedDataByteBaseUrl();
      const configuredModel = (modelOverride || process.env.DATABYTE_MODEL || "").trim();
      const isModelLocked = Boolean(configuredModel);

      let availableModels: string[] = [];
      const candidateModels: string[] = [];

      if (isModelLocked) {
        // Kunci penuh ke model pilihan tier (DATABYTE_MODEL_STANDARD / HIGH / DATABYTE_MODEL) tanpa fallback diam-diam ke model mahal lain
        candidateModels.push(configuredModel);
        databyteWorkingModelCache.set(effectiveDatabyteKey, configuredModel);
      } else {
        const modelsRes = await fetchAvailableDataByteModels(baseUrl, effectiveDatabyteKey);
        availableModels = modelsRes.models;

        const isExpensiveOrSlowAutoModel = (id: string) => {
          const lower = id.toLowerCase();
          return (
            lower.includes("fable") ||
            lower.includes("opus") ||
            lower.includes("o1-") ||
            lower.includes("o3-") ||
            lower.endsWith("/o1") ||
            lower.endsWith("/o3")
          );
        };

        const cachedWorkingModel = databyteWorkingModelCache.get(effectiveDatabyteKey);
        if (cachedWorkingModel && !isExpensiveOrSlowAutoModel(cachedWorkingModel)) {
          candidateModels.push(cachedWorkingModel);
        }

        const safeAvailable = availableModels.filter((m) => !isExpensiveOrSlowAutoModel(m));
        if (safeAvailable.length > 0) {
          // 1. Prioritaskan model cepat & hemat biaya (Gemini 4 Hydrogen non-flex)
          for (const m of safeAvailable) {
            const lower = m.toLowerCase();
            if (lower.includes("gemini-4-hydrogen") && !lower.includes(":flex")) {
              candidateModels.push(m);
            }
          }
          // 2. Claude 3.7 / 3.5 Sonnet
          for (const m of safeAvailable) {
            const lower = m.toLowerCase();
            if ((lower.includes("3.7") || lower.includes("3-7")) && (lower.includes("claude") || lower.includes("sonnet"))) {
              candidateModels.push(m);
            }
          }
          for (const m of safeAvailable) {
            const lower = m.toLowerCase();
            if ((lower.includes("3.5") || lower.includes("3-5")) && (lower.includes("claude") || lower.includes("sonnet"))) {
              candidateModels.push(m);
            }
          }
          // 3. Gemini non-flex / DeepSeek / GPT-4
          for (const m of safeAvailable) {
            const lower = m.toLowerCase();
            if ((lower.includes("gemini") && !lower.includes(":flex")) || lower.includes("deepseek") || lower.includes("gpt-4")) {
              candidateModels.push(m);
            }
          }
          // 4. Sisa model aman lain
          for (const m of safeAvailable) {
            candidateModels.push(m);
          }
        }

        const standardFallbacks = [
          "google/gemini-4-hydrogen",
          "anthropic/claude-3.7-sonnet",
          "claude-3-7-sonnet-20250219",
          "claude-3.7-sonnet",
          "anthropic/claude-3.5-sonnet",
          "claude-3-5-sonnet-20241022",
        ];
        for (const fb of standardFallbacks) {
          candidateModels.push(fb);
        }
      }

      const uniqueCandidateModels = candidateModels.filter(
        (m, idx, arr) => Boolean(m) && arr.indexOf(m) === idx
      );

      const messages: { role: string; content: string }[] = [];
      let sysInstructionText = "";
      if (params.config?.systemInstruction) {
        sysInstructionText =
          typeof params.config.systemInstruction === "string"
            ? params.config.systemInstruction
            : (params.config.systemInstruction as { text?: string })?.text ||
              JSON.stringify(params.config.systemInstruction);
        messages.push({ role: "system", content: sysInstructionText });
      }
      messages.push({ role: "user", content: String(params.contents || "") });

      const bodyPayload: Record<string, unknown> = {
        model: uniqueCandidateModels[0] || "google/gemini-4-hydrogen",
        messages,
        temperature: 0.7,
        max_tokens: 16384,
      };
      if (params.config?.responseMimeType === "application/json") {
        bodyPayload.response_format = { type: "json_object" };
      }

      const extractTextFromDataByteJson = (json: any): string => {
        if (!json) return "";
        if (json.error) {
          const detail =
            typeof json.error === "string"
              ? json.error
              : json.error?.message || JSON.stringify(json.error);
          throw new Error(`DataByte API Error: ${detail}`);
        }
        if (json.code && json.code !== 200 && json.message && !json.choices && !json.content) {
          throw new Error(`DataByte API Error (${json.code}): ${json.message}`);
        }

        // 1. OpenAI chat standard: choices[0].message.content
        const choice = json.choices?.[0];
        if (choice?.message) {
          const content = choice.message.content;
          if (typeof content === "string" && content.trim()) {
            return content;
          }
          if (Array.isArray(content)) {
            const joined = content
              .map((c: any) => (typeof c === "string" ? c : c?.text || ""))
              .filter(Boolean)
              .join("");
            if (joined.trim()) return joined;
          }
          if (typeof choice.message.text === "string" && choice.message.text.trim()) {
            return choice.message.text;
          }
        }

        // 2. OpenAI completion format: choices[0].text
        if (typeof choice?.text === "string" && choice.text.trim()) {
          return choice.text;
        }

        // 3. Anthropic native format: content array
        if (Array.isArray(json.content)) {
          const joined = json.content
            .map((c: any) => (typeof c === "string" ? c : c?.text || ""))
            .filter(Boolean)
            .join("");
          if (joined.trim()) return joined;
        }

        // 4. Direct text fields
        if (typeof json.text === "string" && json.text.trim()) return json.text;
        if (typeof json.response === "string" && json.response.trim()) return json.response;
        if (typeof json.output === "string" && json.output.trim()) return json.output;

        return "";
      };

      let lastDataByteErr = "";
      let transientFailures = 0;
      const modelsToAttempt = isModelLocked ? uniqueCandidateModels : uniqueCandidateModels.slice(0, 5);
      for (const modelToTry of modelsToAttempt) {
        bodyPayload.model = modelToTry;
        bodyPayload.stream = true;

        const controller = new AbortController();
        const totalTimer = setTimeout(() => controller.abort(), 300_000);
        let idleTimer: ReturnType<typeof setTimeout> | null = null;
        const resetIdleTimer = (ms: number) => {
          if (idleTimer) clearTimeout(idleTimer);
          idleTimer = setTimeout(() => controller.abort(), ms);
        };
        // Beri waktu tunggu TTFT hingga 150 detik (model :flex / reasoning butuh ~60-90 detik sebelum token pertama)
        resetIdleTimer(150_000);

        try {
          const resp = await fetch(`${baseUrl}/chat/completions`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Accept: "text/event-stream, application/json",
              Authorization: `Bearer ${effectiveDatabyteKey}`,
            },
            body: JSON.stringify(bodyPayload),
            signal: controller.signal,
          });

          if (!resp.ok) {
            const errBody = await resp.text().catch(() => "");
            let detail = errBody;
            try {
              const errJson = JSON.parse(errBody);
              detail = errJson?.error?.message || errJson?.message || errBody;
            } catch {
              // raw text
            }
            lastDataByteErr = `DataByte API Error (${resp.status}) [${modelToTry}]: ${detail.slice(0, 300)}`;
            const isModelNotFound =
              resp.status === 404 ||
              errBody.includes("model_not_found") ||
              errBody.includes("does not exist") ||
              errBody.includes("The model") ||
              errBody.includes("not found");

            if (isModelNotFound && !isModelLocked) {
              console.warn(`[DataByte] Model ${modelToTry} tidak ditemukan (404), mencoba alternatif...`);
              continue;
            }
            const isUpstreamTimeout =
              resp.status === 408 ||
              resp.status === 502 ||
              resp.status === 503 ||
              resp.status === 504 ||
              resp.status === 524;
            if (isUpstreamTimeout && !isModelLocked && transientFailures < 1) {
              transientFailures++;
              console.warn(`[DataByte] Model ${modelToTry} timeout/error (${resp.status}), mencoba alternatif...`);
              continue;
            }
            console.error("DataByte API Error Response:", resp.status, errBody);
            throw new Error(lastDataByteErr);
          }

          const contentType = String(resp.headers.get("content-type") || "").toLowerCase();
          if (contentType.includes("application/json") || !resp.body) {
            const rawBody = await resp.text();
            let json: any = null;
            try {
              json = JSON.parse(rawBody);
            } catch {
              if (rawBody && rawBody.includes("// ===== SCENE")) {
                databyteWorkingModelCache.set(effectiveDatabyteKey, modelToTry);
                return { text: rawBody };
              }
            }
            if (json) {
              const extracted = extractTextFromDataByteJson(json);
              if (extracted) {
                databyteWorkingModelCache.set(effectiveDatabyteKey, modelToTry);
                return { text: extracted };
              }
              const refusal = json.choices?.[0]?.message?.refusal;
              if (refusal) {
                throw new Error(`DataByte menolak respons: ${refusal}`);
              }
              const finishReason = json.choices?.[0]?.finish_reason;
              lastDataByteErr = `DataByte respons kosong (finish_reason: ${finishReason || "unknown"}). JSON: ${rawBody.slice(0, 200)}`;
            } else {
              lastDataByteErr = `DataByte respons bukan JSON: ${rawBody.slice(0, 200)}`;
            }
            if (isModelLocked) {
              throw new Error(lastDataByteErr);
            }
            continue;
          }

          // Stream SSE chunks incrementally
          const reader = resp.body.getReader();
          const decoder = new TextDecoder();
          let buffer = "";
          let streamedText = "";
          let nonSseBuffer = "";
          let sawSseData = false;

          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            resetIdleTimer(streamedText.length > 0 ? 60_000 : 150_000);
            const chunk = decoder.decode(value, { stream: true });
            nonSseBuffer += chunk;
            buffer += chunk;

            const lines = buffer.split(/\r?\n/);
            buffer = lines.pop() ?? "";
            for (const rawLine of lines) {
              const line = rawLine.trim();
              if (!line || line.startsWith(":")) continue;
              if (!line.startsWith("data:")) continue;
              sawSseData = true;
              const payloadStr = line.slice(5).trim();
              if (!payloadStr || payloadStr === "[DONE]") continue;
              try {
                const evt = JSON.parse(payloadStr);
                if (evt.error) {
                  const detail =
                    typeof evt.error === "string"
                      ? evt.error
                      : evt.error?.message || JSON.stringify(evt.error);
                  throw new Error(`DataByte API Error: ${detail}`);
                }
                const choice = evt.choices?.[0];
                const deltaContent =
                  choice?.delta?.content ??
                  choice?.delta?.text ??
                  evt.delta?.text ??
                  choice?.message?.content ??
                  "";
                if (typeof deltaContent === "string" && deltaContent) {
                  streamedText += deltaContent;
                  onChunk?.(streamedText.length);
                } else if (Array.isArray(deltaContent)) {
                  const joined = deltaContent
                    .map((c: any) => (typeof c === "string" ? c : c?.text || ""))
                    .filter(Boolean)
                    .join("");
                  if (joined) {
                    streamedText += joined;
                    onChunk?.(streamedText.length);
                  }
                }
              } catch (sseErr) {
                if (sseErr instanceof Error && sseErr.message.startsWith("DataByte API Error:")) {
                  throw sseErr;
                }
              }
            }
          }

          // Flush trailing buffer
          if (buffer.trim().startsWith("data:")) {
            sawSseData = true;
            const payloadStr = buffer.trim().slice(5).trim();
            if (payloadStr && payloadStr !== "[DONE]") {
              try {
                const evt = JSON.parse(payloadStr);
                const deltaContent = evt.choices?.[0]?.delta?.content ?? evt.choices?.[0]?.message?.content ?? "";
                if (typeof deltaContent === "string" && deltaContent) {
                  streamedText += deltaContent;
                }
              } catch {
                // ignore
              }
            }
          }

          if (!sawSseData && nonSseBuffer.trim()) {
            try {
              const json = JSON.parse(nonSseBuffer);
              const extracted = extractTextFromDataByteJson(json);
              if (extracted) {
                databyteWorkingModelCache.set(effectiveDatabyteKey, modelToTry);
                return { text: extracted };
              }
            } catch {
              if (nonSseBuffer.includes("// ===== SCENE")) {
                databyteWorkingModelCache.set(effectiveDatabyteKey, modelToTry);
                return { text: nonSseBuffer };
              }
            }
          }

          if (streamedText.trim()) {
            databyteWorkingModelCache.set(effectiveDatabyteKey, modelToTry);
            return { text: streamedText };
          }
          lastDataByteErr = `DataByte stream kosong dari model ${modelToTry}.`;
        } catch (fetchErr) {
          const isAbort =
            fetchErr instanceof Error &&
            (fetchErr.name === "AbortError" || fetchErr.name === "TimeoutError");
          if (isAbort) {
            lastDataByteErr = `DataByte timeout pada model ${modelToTry}.`;
            if (!isModelLocked && transientFailures < 1) {
              transientFailures++;
              console.warn(`[DataByte] ${lastDataByteErr} Mencoba model alternatif...`);
              continue;
            }
            const flexHint = modelToTry.includes(":flex")
              ? " Model :flex memiliki jeda antrean/thinking sangat panjang; untuk jauh lebih cepat disarankan ubah DATABYTE_MODEL ke google/gemini-4-hydrogen atau google/gemini-4-neon (tanpa :flex)."
              : "";
            throw new Error(
              `Koneksi ke model DataByte (${modelToTry}) terlalu lama atau terputus.${flexHint} Silakan coba lagi.`
            );
          }
          throw fetchErr;
        } finally {
          clearTimeout(totalTimer);
          if (idleTimer) clearTimeout(idleTimer);
        }
      }

        if (availableModels.length === 0) {
          const modelsRes = await fetchAvailableDataByteModels(baseUrl, effectiveDatabyteKey);
          availableModels = modelsRes.models;
        }
        const modelListInfo =
          availableModels.length > 0
            ? `Model yang aktif di akun DataByte kamu: ${availableModels.join(", ")}.`
            : `Tidak ada model aktif yang ditemukan di token DataByte kamu (GET /gateway/v1/models kosong). Buka dashboard DataByte (ai.databyte.co.id) > Tokens/Kunci, edit kunci kamu dan centang izin model.`;

        throw new Error(`Model DataByte tidak ditemukan (${lastDataByteErr || "Semua model gagal"}). ${modelListInfo}`);
      } catch (err) {
        console.warn("DataByte exception:", err);
        if (preferredEngine === "databyte") {
          throw err;
        }
        const serverGemini = (process.env.GEMINI_API_KEY || "").trim();
        if (!customApiKey && !serverGemini) {
          throw err;
        }
      }
    }

  const serverGeminiKey = (process.env.GEMINI_API_KEY || "").trim();
  if (!customApiKey && !serverGeminiKey) {
    throw new Error("Kunci API Gemini belum disetel. Masukkan GEMINI_API_KEY di file .env server atau masukkan API Key Geminimu di studio.");
  }

  const client = customApiKey
    ? new GoogleGenAI({
        apiKey: customApiKey,
        httpOptions: {
          headers: {
            "User-Agent": "aistudio-build",
          },
        },
      })
    : ai;
  const customModel = process.env.GEMINI_TEXT_MODEL?.trim();
  const attempts: { model: string; thinkingLevel?: ThinkingLevel; delayMs: number }[] = customModel
    ? [
        { model: customModel, delayMs: 400 },
        { model: "gemini-4-hydrogen", thinkingLevel: ThinkingLevel.LOW, delayMs: 400 },
        { model: "gemini-3.5-flash-lite", thinkingLevel: ThinkingLevel.MINIMAL, delayMs: 0 },
      ]
    : [
        { model: "gemini-4-hydrogen", thinkingLevel: ThinkingLevel.LOW, delayMs: 400 },
        { model: "gemini-3.5-flash-lite", thinkingLevel: ThinkingLevel.MINIMAL, delayMs: 700 },
        { model: "gemini-3.5-flash-lite", thinkingLevel: ThinkingLevel.MINIMAL, delayMs: 0 },
      ];

  let lastErr: unknown;
  for (let i = 0; i < attempts.length; i++) {
    const step = attempts[i];
    const isLastAttempt = i === attempts.length - 1;
    try {
      const nextConfig =
        step.thinkingLevel !== undefined
          ? {
              ...params.config,
              thinkingConfig: { thinkingLevel: step.thinkingLevel },
            }
          : params.config;
      return await client.models.generateContent({
        model: step.model,
        ...params,
        config: nextConfig,
      });
    } catch (err) {
      lastErr = err;
      if (isModelNotFoundError(err) && !isLastAttempt) {
        // Fallback automatically to the next model in attempts
        await sleep(200);
        continue;
      }
      if (!isTransientError(err) || step.delayMs === 0) {
        if (!isTransientError(err)) throw err;
      } else {
        await sleep(step.delayMs);
      }
    }
  }
  throw lastErr;
}

const STANDARD_MOTION_TOKENS_PER_SCENE = Math.max(
  10,
  Number(process.env.TOKENS_PER_SCENE_STANDARD) || 100
);
const HIGH_MOTION_TOKENS_PER_SCENE = Math.max(
  10,
  Number(process.env.TOKENS_PER_SCENE_HIGH) || 150
);
const CLAUDE_ADVANCED_TOKENS_PER_SCENE = STANDARD_MOTION_TOKENS_PER_SCENE;

type MotionQualityTier = "standard" | "high";

function resolveMotionTierConfig(rawTier: unknown): {
  tier: MotionQualityTier;
  label: string;
  tokenCostPerScene: number;
  model: string;
} {
  const tier: MotionQualityTier =
    String(rawTier || "").trim().toLowerCase() === "high" ? "high" : "standard";
  const fallbackModel = (process.env.DATABYTE_MODEL || "").trim();
  if (tier === "high") {
    return {
      tier: "high",
      label: "High",
      tokenCostPerScene: HIGH_MOTION_TOKENS_PER_SCENE,
      model: (process.env.DATABYTE_MODEL_HIGH || fallbackModel).trim(),
    };
  }
  return {
    tier: "standard",
    label: "Standar",
    tokenCostPerScene: STANDARD_MOTION_TOKENS_PER_SCENE,
    model: (process.env.DATABYTE_MODEL_STANDARD || fallbackModel).trim(),
  };
}

const DEFAULT_CLAUDE_MODEL = "claude-sonnet-5-5";
const CLAUDE_FALLBACK_MODELS = [
  "claude-sonnet-5-5",
  "claude-haiku-5-5",
  "claude-sonnet-4-6",
  "claude-opus-5-5",
];

let cachedDiscoveredClaudeModels: {
  keyHint: string;
  fetchedAt: number;
  models: string[];
} | null = null;

function getAnthropicApiKey(): string {
  return (process.env.ANTHROPIC_API_KEY || process.env.CLAUDE_API_KEY || "").trim();
}

function getConfiguredClaudeModel(): string {
  return (process.env.CLAUDE_MODEL || process.env.ANTHROPIC_MODEL || DEFAULT_CLAUDE_MODEL).trim();
}

async function discoverAvailableClaudeModels(apiKey: string): Promise<string[]> {
  const keyHint = apiKey.slice(-6);
  const now = Date.now();
  if (
    cachedDiscoveredClaudeModels &&
    cachedDiscoveredClaudeModels.keyHint === keyHint &&
    now - cachedDiscoveredClaudeModels.fetchedAt < 15 * 60 * 1000
  ) {
    return cachedDiscoveredClaudeModels.models;
  }

  try {
    const resp = await fetch("https://api.anthropic.com/v1/models?limit=50", {
      method: "GET",
      headers: {
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      signal: AbortSignal.timeout(8000),
    });
    if (!resp.ok) return [];
    const data = (await resp.json()) as { data?: { id?: string }[] };
    const ids = (data.data || [])
      .map((item) => (typeof item?.id === "string" ? item.id.trim() : ""))
      .filter((id) => id.startsWith("claude-"));

    const tierScore = (id: string) => {
      if (id.includes("sonnet")) return 0;
      if (id.includes("haiku")) return 1;
      if (id.includes("opus")) return 2;
      return 3;
    };

    const sorted = [...ids].sort((a, b) => tierScore(a) - tierScore(b));
    cachedDiscoveredClaudeModels = { keyHint, fetchedAt: now, models: sorted };
    return sorted;
  } catch {
    return [];
  }
}

class ClaudeApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

type ClaudeSystemBlock = {
  type: "text";
  text: string;
  cache_control?: { type: "ephemeral" };
};

interface ClaudeUsageStats {
  inputTokens: number;
  cacheCreatedTokens: number;
  cacheReadTokens: number;
  outputTokens: number;
}

async function generateClaudeWithRetry(params: {
  systemInstruction?: string;
  systemBlocks?: ClaudeSystemBlock[];
  prompt: string;
  maxTokens?: number;
}): Promise<{ text: string; model: string; usage: ClaudeUsageStats }> {
  const apiKey = getAnthropicApiKey();
  if (!apiKey) {
    throw new ClaudeApiError(
      400,
      "ANTHROPIC_API_KEY belum dipasang di server (.env atau Settings > Secrets)."
    );
  }

  const customModel = (process.env.CLAUDE_MODEL || process.env.ANTHROPIC_MODEL || "").trim();
  const candidateModels = Array.from(
    new Set([customModel, ...CLAUDE_FALLBACK_MODELS].filter(Boolean))
  );
  let discoveredAppended = false;
  let allowOutputConfig = true;

  const systemPayload: string | ClaudeSystemBlock[] =
    params.systemBlocks && params.systemBlocks.length > 0
      ? params.systemBlocks
      : params.systemInstruction && params.systemInstruction.length >= 3500
        ? [
            {
              type: "text",
              text: params.systemInstruction,
              cache_control: { type: "ephemeral" },
            },
          ]
        : params.systemInstruction || "";

  const maxTokens = Math.min(16384, Math.max(2048, Number(params.maxTokens) || 8192));
  let lastErr: unknown = null;

  for (let i = 0; i < candidateModels.length; i++) {
    const model = candidateModels[i];

    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const requestPayload: Record<string, unknown> = {
          model,
          max_tokens: maxTokens,
          system: systemPayload,
          messages: [{ role: "user", content: params.prompt }],
        };
        if (allowOutputConfig) {
          requestPayload.output_config = { effort: "low" };
        }

        const resp = await fetch("https://api.anthropic.com/v1/messages", {
          method: "POST",
          headers: {
            "x-api-key": apiKey,
            "anthropic-version": "2023-06-01",
            "content-type": "application/json",
          },
          body: JSON.stringify(requestPayload),
          signal: AbortSignal.timeout(60000),
        });

        const rawBody = await resp.text();
        let parsed: {
          content?: { type?: string; text?: string }[];
          usage?: {
            input_tokens?: number;
            cache_creation_input_tokens?: number;
            cache_read_input_tokens?: number;
            output_tokens?: number;
          };
          error?: { type?: string; message?: string };
        } = {};
        try {
          parsed = rawBody ? (JSON.parse(rawBody) as typeof parsed) : {};
        } catch {
          parsed = {};
        }

        if (!resp.ok) {
          const apiMsg = String(parsed?.error?.message || `Claude HTTP ${resp.status}`);
          if (resp.status === 400 && allowOutputConfig && /output_config|extra fields/i.test(apiMsg)) {
            allowOutputConfig = false;
            continue;
          }
          if (resp.status === 401 || resp.status === 403) {
            throw new ClaudeApiError(
              403,
              "ANTHROPIC_API_KEY tidak valid atau belum aktif. Periksa kunci API Claude di server."
            );
          }
          if (resp.status === 400 && /credit balance|billing/i.test(apiMsg)) {
            throw new ClaudeApiError(
              402,
              "Saldo kredit API Claude (Anthropic) di server sedang habis. Silakan isi kredit di console.anthropic.com."
            );
          }
          if (resp.status === 404 || parsed?.error?.type === "not_found_error") {
            lastErr = new ClaudeApiError(404, `Model Claude "${model}" tidak ditemukan.`);
            if (!discoveredAppended) {
              discoveredAppended = true;
              const discovered = await discoverAvailableClaudeModels(apiKey);
              for (const id of discovered) {
                if (!candidateModels.includes(id)) {
                  candidateModels.push(id);
                }
              }
            }
            break; // try next fallback or discovered model
          }
          if (resp.status === 429 || resp.status === 529 || resp.status >= 500) {
            lastErr = new ClaudeApiError(
              resp.status,
              resp.status === 429
                ? "Batas rate limit Claude API tercapai sementara. Coba lagi sebentar lagi."
                : "Server Claude AI sedang sibuk sementara. Silakan coba lagi."
            );
            if (attempt === 0) {
              await sleep(900);
              continue;
            }
            break;
          }
          throw new ClaudeApiError(resp.status >= 400 && resp.status < 600 ? resp.status : 500, apiMsg);
        }

        const text = (parsed.content || [])
          .filter((block) => block.type === "text" && typeof block.text === "string")
          .map((block) => block.text)
          .join("\n")
          .trim();

        if (!text) {
          throw new ClaudeApiError(502, "Claude API mengembalikan respons kosong. Silakan coba lagi.");
        }
        const usage: ClaudeUsageStats = {
          inputTokens: Number(parsed.usage?.input_tokens) || 0,
          cacheCreatedTokens: Number(parsed.usage?.cache_creation_input_tokens) || 0,
          cacheReadTokens: Number(parsed.usage?.cache_read_input_tokens) || 0,
          outputTokens: Number(parsed.usage?.output_tokens) || 0,
        };
        return { text, model, usage };
      } catch (err) {
        if (err instanceof ClaudeApiError && (err.status === 403 || err.status === 402 || err.status === 400)) {
          throw err;
        }
        if (
          err instanceof Error &&
          (err.name === "TimeoutError" ||
            err.name === "AbortError" ||
            /timeout|aborted/i.test(err.message))
        ) {
          throw new ClaudeApiError(
            504,
            "Claude membutuhkan waktu lebih dari 60 detik untuk memproses batch ini. Coba kurangi 'Scene per kirim' menjadi 1 atau 2 scene agar proses generate jauh lebih cepat."
          );
        }
        lastErr = err;
        if (attempt === 0 && isTransientError(err)) {
          await sleep(700);
          continue;
        }
        const isLastModel = i === candidateModels.length - 1 && discoveredAppended;
        if (isLastModel) {
          throw err;
        }
      }
    }
  }

  throw lastErr instanceof Error
    ? lastErr
    : new ClaudeApiError(500, "Gagal menghubungi Claude API.");
}

function formatClaudeError(err: unknown): { status: number; message: string } {
  if (err instanceof ClaudeApiError) {
    return { status: err.status, message: err.message };
  }
  const msg = err instanceof Error ? err.message : String(err);
  return {
    status: 500,
    message: msg.length > 220 ? "Terjadi kendala saat menghubungi Claude API. Silakan coba lagi." : msg,
  };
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
  engine: "gemini" | "chatterbox" | "free" | "elevenlabs";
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

  const cleanedForEdge = text
    .replace(/\((?:mendesah|tertawa|berbisik|sedih|batuk|marah|ngos-ngosan|jeda)\)/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  const chunks = splitTtsChunks(cleanedForEdge.slice(0, 1800), 175);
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
        : mimeType.includes("mp4") || mimeType.includes("m4a") || mimeType.includes("aac")
          ? "m4a"
          : mimeType.includes("webm")
            ? "webm"
            : mimeType.includes("flac")
              ? "flac"
              : "wav";
  return { buffer, mimeType, ext };
}

function getChatterboxServerConfig() {
  const baseUrl = (
    process.env.CHATTERBOX_TTS_URL?.trim() || "https://abdasis-chatterbox-indonesian-grandhigh.hf.space"
  ).replace(/\/+$/, "");
  const apiKey =
    process.env.CHATTERBOX_API_KEY?.trim() ||
    process.env.HF_TOKEN?.trim() ||
    process.env.HUGGINGFACE_TOKEN?.trim() ||
    "";
  const isGradio =
    baseUrl.includes(".hf.space") ||
    baseUrl.includes(":7860") ||
    process.env.CHATTERBOX_API_TYPE?.toLowerCase() === "gradio";
  return { baseUrl, apiKey, isGradio };
}

async function synthesizeChatterboxIndonesianTts(params: {
  text: string;
  speakingStyle: string;
  chatterboxPreset?: string;
  referenceAudioDataUrl?: string;
}): Promise<{ audioBase64: string; mimeType: string }> {
  const { baseUrl, apiKey, isGradio } = getChatterboxServerConfig();

  const chunks = splitTtsChunks(params.text.slice(0, 1800), 260);
  if (chunks.length === 0) {
    throw new Error("Teks narasi kosong.");
  }

  const tuning = getChatterboxTuning(params.chatterboxPreset || "default", params.speakingStyle);
  const authHeaders: Record<string, string> = apiKey ? { Authorization: `Bearer ${apiKey}` } : {};
  const hasRefInput = Boolean(typeof params.referenceAudioDataUrl === "string" && params.referenceAudioDataUrl.trim());
  const decodedSample = hasRefInput ? decodeDataUrlBytes(params.referenceAudioDataUrl!) : null;
  if (hasRefInput && !decodedSample) {
    throw new Error("Format sampel suara kloning tidak valid atau terlalu pendek.");
  }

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
        signal: AbortSignal.timeout(45000),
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
  let promptFileData: Record<string, unknown> | null = null;
  if (decodedSample) {
    const form = new FormData();
    const blob = new Blob([new Uint8Array(decodedSample.buffer)], { type: decodedSample.mimeType });
    const refFileName = `ref_voice.${decodedSample.ext}`;
    form.append("files", blob, refFileName);
    const upRes = await fetch(`${baseUrl}/gradio_api/upload`, {
      method: "POST",
      headers: authHeaders,
      body: form,
      signal: AbortSignal.timeout(25000),
    });
    if (!upRes.ok) {
      throw new Error(`Gagal mengunggah sampel suara ke Chatterbox (HTTP ${upRes.status}).`);
    }
    const uploadedPaths = (await upRes.json()) as unknown;
    const uploadedPath = Array.isArray(uploadedPaths) && typeof uploadedPaths[0] === "string" ? uploadedPaths[0] : "";
    if (!uploadedPath) {
      throw new Error("Server Chatterbox tidak mengembalikan path sampel suara.");
    }
    promptFileData = {
      path: uploadedPath,
      url: `${baseUrl}/gradio_api/file=${uploadedPath}`,
      orig_name: refFileName,
      mime_type: decodedSample.mimeType,
      size: decodedSample.buffer.length,
      is_stream: false,
      meta: { _type: "gradio.FileData" },
    };
  }

  const wavBuffers: Buffer[] = [];
  for (const chunk of chunks) {
    const payloadData = [chunk, promptFileData, tuning.exaggeration, tuning.temperature, 0, tuning.cfgWeight];
    const sessionHash = `srv_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    let audioUrl = "";

    // Prefer /gradio_api/queue/join + /queue/data because it exposes exact ZeroGPU/worker error details
    const joinRes = await fetch(`${baseUrl}/gradio_api/queue/join`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...authHeaders,
      },
      body: JSON.stringify({
        data: payloadData,
        fn_index: 1,
        session_hash: sessionHash,
        trigger_id: 12,
      }),
      signal: AbortSignal.timeout(15000),
    });

    if (joinRes.ok) {
      const sseRes = await fetch(
        `${baseUrl}/gradio_api/queue/data?session_hash=${encodeURIComponent(sessionHash)}`,
        {
          headers: authHeaders,
          signal: AbortSignal.timeout(60000),
        }
      );
      if (!sseRes.ok) {
        throw new Error(`Chatterbox Gradio queue stream HTTP ${sseRes.status}`);
      }
      const sseText = await sseRes.text();
      let serverErr = "";
      for (const line of sseText.split(/\r?\n/)) {
        if (!line.startsWith("data:")) continue;
        const jsonStr = line.slice(5).trim();
        if (!jsonStr) continue;
        try {
          const msg = JSON.parse(jsonStr) as {
            msg?: string;
            success?: boolean;
            title?: string;
            output?: {
              error?: string;
              data?: Array<{ url?: string; path?: string } | null>;
            };
          };
          if (msg.msg === "process_completed") {
            if (msg.success === false || msg.output?.error) {
              serverErr = msg.output?.error || msg.title || "Gagal memproses di Chatterbox GPU.";
              break;
            }
            const outFile = msg.output?.data?.[0];
            if (outFile?.url) {
              audioUrl = outFile.url;
            } else if (outFile?.path) {
              audioUrl = `${baseUrl}/gradio_api/file=${outFile.path}`;
            }
          }
        } catch {
          // Ignore malformed SSE lines
        }
      }
      if (serverErr) {
        throw new Error(serverErr);
      }
    } else if (joinRes.status === 404 || joinRes.status === 405) {
      // Fallback for Gradio servers exposing /call/predict only
      const callRes = await fetch(`${baseUrl}/gradio_api/call/predict`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...authHeaders,
        },
        body: JSON.stringify({ data: payloadData }),
        signal: AbortSignal.timeout(15000),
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
        signal: AbortSignal.timeout(55000),
      });
      if (!sseRes.ok) {
        throw new Error(`Chatterbox Gradio stream HTTP ${sseRes.status}`);
      }
      const sseText = await sseRes.text();
      const completeMatch = sseText.match(/event:\s*complete[\s\S]*?data:\s*(\[[\s\S]*?\])(?:\r?\n|$)/);
      if (!completeMatch) {
        throw new Error("Chatterbox Gradio gagal atau melampaui batas waktu GPU.");
      }
      const outputs = JSON.parse(completeMatch[1]) as { url?: string; path?: string }[];
      const fileInfo = outputs?.[0];
      audioUrl = fileInfo?.url || (fileInfo?.path ? `${baseUrl}/gradio_api/file=${fileInfo.path}` : "");
    } else {
      throw new Error(`Chatterbox Gradio HTTP ${joinRes.status}`);
    }

    if (!audioUrl) {
      throw new Error("Chatterbox Gradio tidak mengembalikan file audio.");
    }

    const wavRes = await fetch(audioUrl, {
      headers: authHeaders,
      signal: AbortSignal.timeout(20000),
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

interface ElevenLabsVoiceItem {
  id: string;
  name: string;
  label: string;
  category: string;
  gender?: "male" | "female";
  language?: string;
}

let elevenLabsVoicesCache: { expiresAt: number; voices: ElevenLabsVoiceItem[] } | null = null;
const elevenLabsSharedVoiceOwners = new Map<string, { publicOwnerId: string; name: string }>();

function isIndonesianVoiceHint(text: string): boolean {
  return /\b(id|indonesian|indonesia|bahasa|jakarta|javanese|jawa|sunda|sundanese|balinese|melayu|indo)\b/i.test(
    text
  );
}

function normalizeVoiceGender(raw: string | undefined): "male" | "female" | undefined {
  const lower = String(raw || "").trim().toLowerCase();
  if (lower === "female" || lower === "woman" || lower === "wanita" || lower === "cewek") return "female";
  if (lower === "male" || lower === "man" || lower === "pria" || lower === "cowok") return "male";
  return undefined;
}

const ELEVENLABS_FALLBACK_INDO_VOICE_ID = "ktuV36QFA8RfcsGzO0Ss";

interface ElevenLabsVoicesResponse {
  configured: boolean;
  voices: ElevenLabsVoiceItem[];
  source: "indonesian" | "account_fallback" | "unconfigured";
  sharedError?: string;
}

async function fetchSharedIndonesianVoices(apiKey: string): Promise<{
  voices: Array<{
    voice_id?: string;
    public_owner_id?: string;
    name?: string;
    gender?: string;
    accent?: string;
    description?: string;
    use_case?: string;
    category?: string;
    language?: string;
  }>;
  error?: string;
}> {
  type SharedVoiceRaw = {
    voice_id?: string;
    public_owner_id?: string;
    name?: string;
    gender?: string;
    accent?: string;
    description?: string;
    use_case?: string;
    category?: string;
    language?: string;
  };
  const baseStrategies: Array<{ baseUrl: string; isSearchFallback: boolean }> = [
    {
      baseUrl: "https://api.elevenlabs.io/v1/shared-voices?language=id&page_size=100&sort=usage_character_count_1y",
      isSearchFallback: false,
    },
    {
      baseUrl: "https://api.elevenlabs.io/v1/shared-voices?language=id&page_size=100",
      isSearchFallback: false,
    },
    {
      baseUrl: "https://api.elevenlabs.io/v1/shared-voices?language=indonesian&page_size=100",
      isSearchFallback: false,
    },
    {
      baseUrl: "https://api.elevenlabs.io/v1/shared-voices?search=Indonesian&page_size=100",
      isSearchFallback: true,
    },
  ];
  const MAX_PAGES = 10; // up to 1,000 Indonesian narrators
  let lastError: string | undefined;

  for (const strategy of baseStrategies) {
    const collected: SharedVoiceRaw[] = [];
    const seen = new Set<string>();
    let authFailed = false;

    for (let page = 0; page < MAX_PAGES; page++) {
      const pageUrl = `${strategy.baseUrl}&page=${page}`;
      try {
        const resp = await fetch(pageUrl, {
          headers: { "xi-api-key": apiKey, Accept: "application/json" },
          signal: AbortSignal.timeout(12000),
        });
        if (!resp.ok) {
          lastError = `HTTP ${resp.status}`;
          if (resp.status === 401 || resp.status === 403) {
            const detail = await resp.text().catch(() => "");
            if (/missing_permissions|voices_read|shared/i.test(detail)) {
              lastError = `HTTP ${resp.status} (API key tidak memiliki izin baca Voice Library)`;
            }
            authFailed = true;
          }
          break;
        }
        const json = (await resp.json()) as {
          voices?: SharedVoiceRaw[];
          has_more?: boolean;
        };
        const rawVoices = Array.isArray(json.voices) ? json.voices : [];
        if (rawVoices.length === 0) break;

        for (const v of rawVoices) {
          const vid = String(v.voice_id || "").trim();
          if (!vid || seen.has(vid)) continue;
          if (strategy.isSearchFallback) {
            const blob = [v.name, v.language, v.accent, v.description, v.use_case]
              .filter(Boolean)
              .join(" ");
            if (!isIndonesianVoiceHint(blob)) continue;
          }
          seen.add(vid);
          collected.push(v);
        }

        if (!json.has_more || rawVoices.length < 50) break;
      } catch (err) {
        lastError = err instanceof Error ? err.message : "Network error";
        break;
      }
    }

    if (collected.length > 0) {
      return { voices: collected };
    }
    if (authFailed) break;
  }

  return { voices: [], ...(lastError ? { error: lastError } : {}) };
}

async function fetchElevenLabsVoicesFromServer(forceRefresh = false): Promise<ElevenLabsVoicesResponse> {
  const apiKey = process.env.ELEVENLABS_API_KEY?.trim() || "";
  if (!apiKey) {
    return { configured: false, voices: [], source: "unconfigured" };
  }

  if (!forceRefresh && elevenLabsVoicesCache && Date.now() < elevenLabsVoicesCache.expiresAt) {
    return { configured: true, voices: elevenLabsVoicesCache.voices, source: "indonesian" };
  }

  // Fetch user's account voices + native Indonesian shared library voices in parallel
  const [accountResp, sharedResult] = await Promise.all([
    fetch("https://api.elevenlabs.io/v1/voices", {
      headers: { "xi-api-key": apiKey, Accept: "application/json" },
      signal: AbortSignal.timeout(12000),
    }).catch(() => null),
    fetchSharedIndonesianVoices(apiKey),
  ]);

  const seenIds = new Set<string>();
  const indonesianAccountVoices: ElevenLabsVoiceItem[] = [];
  const otherAccountVoices: ElevenLabsVoiceItem[] = [];

  if (accountResp && accountResp.ok) {
    const json = (await accountResp.json()) as {
      voices?: Array<{
        voice_id?: string;
        name?: string;
        category?: string;
        description?: string;
        labels?: Record<string, string>;
        verified_languages?: Array<{ language?: string; accent?: string }>;
      }>;
    };

    for (const v of Array.isArray(json.voices) ? json.voices : []) {
      if (!v.voice_id || !v.name) continue;
      const id = String(v.voice_id);
      if (seenIds.has(id)) continue;
      const name = String(v.name);
      const category = String(v.category || "premade");
      const labels = v.labels || {};
      const gender = normalizeVoiceGender(labels.gender);
      const verifiedLangs = Array.isArray(v.verified_languages) ? v.verified_languages : [];
      const hasVerifiedId = verifiedLangs.some(
        (vl) => String(vl.language || "").toLowerCase() === "id" || isIndonesianVoiceHint(String(vl.accent || ""))
      );
      const hintBlob = [
        name,
        v.description || "",
        labels.language || "",
        labels.accent || "",
        labels.description || "",
        labels.use_case || "",
      ].join(" ");
      const isIndo = hasVerifiedId || isIndonesianVoiceHint(hintBlob);

      const genderTag = gender === "female" ? "Wanita" : gender === "male" ? "Pria" : "";
      const extraTag = labels.use_case || labels.description || (category === "cloned" ? "Clone" : "");
      const suffixParts = isIndo
        ? ["Indonesia", genderTag, extraTag].filter(Boolean)
        : [genderTag || labels.gender, labels.accent, extraTag].filter(
            (x) => typeof x === "string" && x.trim().length > 0
          );
      const item: ElevenLabsVoiceItem = {
        id,
        name,
        label: `${isIndo ? "🇮🇩 " : ""}${name} — ${suffixParts.slice(0, 3).join(" · ") || "ElevenLabs"}`,
        category,
        ...(gender ? { gender } : {}),
        language: isIndo ? "id" : labels.language || "en",
      };
      if (isIndo) {
        indonesianAccountVoices.push(item);
        seenIds.add(id);
      } else {
        otherAccountVoices.push(item);
      }
    }
  } else if (accountResp && !accountResp.ok && sharedResult.voices.length === 0) {
    throw new Error(`Gagal memuat daftar suara ElevenLabs (HTTP ${accountResp.status}).`);
  }

  // Add native Indonesian community shared voices (real Bahasa Indonesia accents!)
  const sharedIndonesianVoices: ElevenLabsVoiceItem[] = [];
  for (const v of sharedResult.voices) {
    if (!v.voice_id || !v.name) continue;
    const id = String(v.voice_id);
    if (seenIds.has(id)) continue;
    const name = String(v.name).trim();
    const gender = normalizeVoiceGender(v.gender);
    const genderTag = gender === "female" ? "Wanita" : gender === "male" ? "Pria" : "";
    const useCase = String(v.use_case || "").replace(/_/g, " ").trim();
    const suffix = ["Indonesia", genderTag, useCase].filter(Boolean).slice(0, 3).join(" · ");

    if (v.public_owner_id) {
      elevenLabsSharedVoiceOwners.set(id, {
        publicOwnerId: String(v.public_owner_id),
        name,
      });
    }

    sharedIndonesianVoices.push({
      id,
      name,
      label: `🇮🇩 ${name} — ${suffix || "Bahasa Indonesia"}`,
      category: String(v.category || "library"),
      ...(gender ? { gender } : {}),
      language: "id",
    });
    seenIds.add(id);
  }

  // STRICTLY prioritize native Indonesian voices so English-accented voices (like Bella) are excluded whenever ID voices exist!
  const indonesianAll = [...indonesianAccountVoices, ...sharedIndonesianVoices];
  if (indonesianAll.length > 0) {
    elevenLabsVoicesCache = {
      expiresAt: Date.now() + 10 * 60 * 1000,
      voices: indonesianAll,
    };
    return { configured: true, voices: indonesianAll, source: "indonesian" };
  }

  // Do NOT cache non-Indonesian account fallback so next request retries fetching Indonesian Voice Library!
  return {
    configured: true,
    voices: otherAccountVoices,
    source: "account_fallback",
    ...(sharedResult.error ? { sharedError: sharedResult.error } : {}),
  };
}

async function addSharedElevenLabsVoiceToAccount(apiKey: string, voiceId: string): Promise<boolean> {
  const owner = elevenLabsSharedVoiceOwners.get(voiceId);
  if (!owner?.publicOwnerId) return false;
  try {
    const resp = await fetch(
      `https://api.elevenlabs.io/v1/voices/add/${encodeURIComponent(owner.publicOwnerId)}/${encodeURIComponent(voiceId)}`,
      {
        method: "POST",
        headers: {
          "xi-api-key": apiKey,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({ new_name: `${owner.name} (ID)`.slice(0, 50) }),
        signal: AbortSignal.timeout(12000),
      }
    );
    return resp.ok || resp.status === 400 || resp.status === 409;
  } catch {
    return false;
  }
}

async function synthesizeElevenLabsTts(params: {
  text: string;
  apiKey: string;
  voiceId?: string;
  speakingStyle?: string;
}): Promise<{ audioBase64: string; mimeType: string }> {
  const apiKey = params.apiKey.trim();
  if (!apiKey) {
    throw new Error("ELEVENLABS_API_KEY belum diatur di file .env server VPS.");
  }
  const voiceId = params.voiceId?.trim() || process.env.ELEVENLABS_VOICE_ID?.trim() || ELEVENLABS_FALLBACK_INDO_VOICE_ID;
  const text = params.text.trim();
  if (!text) {
    throw new Error("Teks narasi kosong.");
  }

  const styleLower = (params.speakingStyle || "").toLowerCase();
  const stability =
    styleLower.includes("dramatic") || styleLower.includes("emotional") || styleLower.includes("upbeat")
      ? 0.42
      : styleLower.includes("calm") || styleLower.includes("crisp")
        ? 0.64
        : 0.52;
  const styleBoost =
    styleLower.includes("dramatic") || styleLower.includes("upbeat") || styleLower.includes("intense")
      ? 0.3
      : 0.12;

  const url = `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}?output_format=mp3_44100_128`;
  const primaryModel = process.env.ELEVENLABS_MODEL_ID?.trim() || "eleven_v4";

  const callTts = async (modelId: string, includeLanguageCode: boolean) => {
    const isV4OrV3 = /^eleven_v[34]/i.test(modelId);
    const bodyPayload: Record<string, unknown> = {
      text,
      model_id: modelId,
      voice_settings: isV4OrV3
        ? {
            // eleven_v4 does not support legacy `style` or `use_speaker_boost` parameters
            stability,
            similarity_boost: 0.78,
          }
        : {
            stability,
            similarity_boost: 0.78,
            style: styleBoost,
            use_speaker_boost: true,
          },
    };
    if (includeLanguageCode && modelId !== "eleven_multilingual_v2") {
      bodyPayload.language_code = "id";
    }
    return fetch(url, {
      method: "POST",
      headers: {
        "xi-api-key": apiKey,
        "Content-Type": "application/json",
        Accept: "audio/mpeg",
      },
      body: JSON.stringify(bodyPayload),
      signal: AbortSignal.timeout(30000),
    });
  };

  let resp = await callTts(primaryModel, true);

  // If primaryModel (e.g. eleven_v4) rejects `language_code` specifically, retry v4 without it (native ID detection)
  if (!resp.ok && (resp.status === 400 || resp.status === 422)) {
    const errPreview = await resp.clone().text().catch(() => "");
    if (/language_code|language_override/i.test(errPreview) && !/model/i.test(errPreview)) {
      resp = await callTts(primaryModel, false);
    }
  }

  // If the selected Indonesian shared library voice isn't in the account yet, resolve owner if missing, add once & retry
  if (!resp.ok && (resp.status === 404 || resp.status === 400)) {
    const errPreview = await resp.clone().text().catch(() => "");
    if (!/model/i.test(errPreview)) {
      if (!elevenLabsSharedVoiceOwners.has(voiceId)) {
        await fetchElevenLabsVoicesFromServer(true).catch(() => null);
      }
      if (elevenLabsSharedVoiceOwners.has(voiceId)) {
        const added = await addSharedElevenLabsVoiceToAccount(apiKey, voiceId);
        if (added) {
          resp = await callTts(primaryModel, false);
        }
      }
    }
  }

  // Fallback to eleven_flash_v2_5 (with explicit `language_code: "id"`) if account/tier rejects eleven_v4
  if (!resp.ok && primaryModel !== "eleven_flash_v2_5" && (resp.status === 400 || resp.status === 422 || resp.status === 404)) {
    const errPreview = await resp.clone().text().catch(() => "");
    if (/model|unsupported|not_found|permission|tier/i.test(errPreview)) {
      resp = await callTts("eleven_flash_v2_5", true);
    }
  }

  // Final fallback to eleven_multilingual_v2 only if flash_v2_5 is also rejected
  if (!resp.ok && (resp.status === 400 || resp.status === 422)) {
    const errPreview = await resp.clone().text().catch(() => "");
    if (/model|language_code|unsupported/i.test(errPreview)) {
      resp = await callTts("eleven_multilingual_v2", false);
    }
  }

  if (!resp.ok) {
    const errText = await resp.text().catch(() => "");
    if (resp.status === 401 || resp.status === 403) {
      throw new Error("API Key ElevenLabs di server tidak valid atau kuota habis.");
    }
    throw new Error(`ElevenLabs API HTTP ${resp.status}: ${errText.slice(0, 150) || "Gagal menghasilkan audio."}`);
  }

  const arrayBuf = await resp.arrayBuffer();
  const buffer = Buffer.from(arrayBuf);
  if (buffer.length < 100) {
    throw new Error("Audio dari ElevenLabs kosong.");
  }

  return {
    audioBase64: buffer.toString("base64"),
    mimeType: "audio/mpeg",
  };
}

function formatGeminiError(err: unknown, usedUserKey = false): { status: number; message: string } {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes("DataByte")) {
    if (msg.includes("401") || msg.includes("Invalid API key") || msg.includes("invalid_api_key")) {
      return {
        status: 401,
        message: "DataByte API Key tidak valid atau telah dinonaktifkan. Silakan buat atau salin API Key baru dari dashboard DataByte (ai.databyte.co.id/dashboard/llm?tab=keys) lalu tempel ke DATABYTE_API_KEY di file .env server.",
      };
    }
    if (msg.includes("404") || msg.includes("model_not_found") || msg.includes("does not exist") || msg.includes("not found")) {
      return {
        status: 404,
        message: msg,
      };
    }
    if (msg.includes("quota") || msg.includes("balance") || msg.includes("insufficient") || msg.includes("402")) {
      return {
        status: 402,
        message: `Saldo atau kuota DataByte API kamu belum mencukupi atau habis (${msg}). Silakan periksa saldo di dashboard DataByte.`,
      };
    }
    return {
      status: msg.includes("404") ? 404 : 500,
      message: msg,
    };
  }
  if (
    msg.includes("401") ||
    msg.includes("403") ||
    msg.includes("PERMISSION_DENIED") ||
    msg.includes("API_KEY_INVALID") ||
    msg.includes("API key not valid")
  ) {
    return {
      status: 403,
      message: usedUserKey
        ? "API Key Gemini yang kamu masukkan tidak valid atau belum aktif. Periksa kembali di Google AI Studio (aistudio.google.com/apikey)."
        : "Kunci API Gemini belum aktif atau tidak valid. Periksa GEMINI_API_KEY di Settings > Secrets atau .env server.",
    };
  }
  if (msg.includes("404") || msg.includes("NOT_FOUND")) {
    return {
      status: 404,
      message: "Model Gemini tidak ditemukan. Kosongkan baris GEMINI_TEXT_MODEL=\"\" di .env server agar memakai model default (gemini-4-hydrogen).",
    };
  }
  if (msg.includes("429") || msg.includes("RESOURCE_EXHAUSTED")) {
    return {
      status: 429,
      message: usedUserKey
        ? "Kuota API Key Geminimu sementara penuh (rate limit). Tunggu sebentar atau pilih ukuran batch 1–2 scene."
        : "Batas kuota Gemini API sementara tercapai. Coba lagi sebentar lagi.",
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

type StoredPlanId =
  | "monthly"
  | "yearly"
  | "credit_10"
  | "credit_20"
  | "token_1500"
  | "token_3700"
  | "token_8250"
  | "token_17250"
  | "token_35000";
type StoredOrderStatus = "awaiting_payment" | "pending_verification" | "active" | "rejected";
type GatewayProvider = "manual" | "tripay" | "duitku" | "fintar";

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
  tokensGranted?: number;
  tokensRemaining?: number;
  gatewayProvider?: GatewayProvider;
  gatewayMethod?: string;
  gatewayReference?: string;
  paymentUrl?: string;
  payCode?: string;
  qrUrl?: string;
  qrString?: string;
  gatewayExpiredAt?: number;
  referralCode?: string;
  commissionRate?: number;
  commissionAmount?: number;
  commissionCredited?: boolean;
}

function getMembershipPlans() {
  const monthlyPrice = Math.max(10000, Number(process.env.MEMBER_PRICE_MONTHLY) || 39000);
  const lifetimePrice = Math.max(50000, Number(process.env.MEMBER_PRICE_YEARLY) || 99000);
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
    {
      id: "token_1500" as const,
      name: "Paket Coba (1.500 Token AI)",
      durationLabel: "1.500 Token AI · Tanpa kedaluwarsa",
      price: 15000,
      note: "≈ 5 video Standar atau 1 video High (per video 1 menit)",
      tokens: 1500,
    },
    {
      id: "token_3700" as const,
      name: "Paket Hemat (3.700 + 200 Token Bonus)",
      durationLabel: "3.900 Token AI · Hemat 5%",
      price: 35000,
      note: "≈ 12 video Standar atau 4 video High (per video 1 menit)",
      tokens: 3900,
    },
    {
      id: "token_8250" as const,
      name: "Paket Populer (8.250 + 750 Token Bonus)",
      durationLabel: "9.000 Token AI · Paling Laris (Hemat 9%)",
      price: 75000,
      note: "≈ 27 video Standar atau 9 video High (per video 1 menit)",
      tokens: 9000,
    },
    {
      id: "token_17250" as const,
      name: "Paket Kreator (17.250 + 2.250 Token Bonus)",
      durationLabel: "19.500 Token AI · Hemat 13%",
      price: 150000,
      note: "≈ 58 video Standar atau 19 video High (per video 1 menit)",
      tokens: 19500,
    },
    {
      id: "token_35000" as const,
      name: "Paket Studio (35.000 + 5.000 Token Bonus)",
      durationLabel: "40.000 Token AI · Hemat 14%",
      price: 300000,
      note: "≈ 118 video Standar atau 38 video High (per video 1 menit)",
      tokens: 40000,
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
  // Manual payment is disabled: Galore Motion exclusively uses automated Fintar checkout
  const provider = "fintar" as GatewayProvider;
  const rawSandbox = (process.env.PAYMENT_GATEWAY_SANDBOX || "true").trim().toLowerCase() !== "false";

  const tripayMerchantCode = process.env.TRIPAY_MERCHANT_CODE?.trim() || "";
  const tripayApiKey = process.env.TRIPAY_API_KEY?.trim() || "";
  const tripayPrivateKey = process.env.TRIPAY_PRIVATE_KEY?.trim() || "";
  const duitkuMerchantCode = process.env.DUITKU_MERCHANT_CODE?.trim() || "";
  const duitkuApiKey = process.env.DUITKU_API_KEY?.trim() || "";
  const fintarMerchantCode = process.env.FINTAR_MERCHANT_CODE?.trim() || "";
  const fintarApiKey = process.env.FINTAR_API_KEY?.trim() || "";
  const fintarWebhookSecret = (process.env.FINTAR_WEBHOOK_SECRET || process.env.FINTAR_PRIVATE_KEY || "").trim();
  const fintarCustomBaseUrl = process.env.FINTAR_BASE_URL?.trim().replace(/\/+$/, "") || "";

  const sandbox = fintarApiKey
    ? fintarApiKey.startsWith("ft_test_")
      ? true
      : fintarApiKey.startsWith("ft_live_")
        ? false
        : rawSandbox
    : rawSandbox;

  const fintarReady = Boolean(fintarApiKey);
  const configured = fintarReady;

  return {
    provider,
    configured,
    sandbox,
    tripayBaseUrl: sandbox ? "https://tripay.co.id/api-sandbox" : "https://tripay.co.id/api",
    duitkuBaseUrl: sandbox ? "https://sandbox.duitku.com" : "https://passport.duitku.com",
    fintarBaseUrl: fintarCustomBaseUrl || "https://api.fintar.id/v1",
    tripayMerchantCode,
    tripayApiKey,
    tripayPrivateKey,
    duitkuMerchantCode,
    duitkuApiKey,
    fintarMerchantCode,
    fintarApiKey,
    fintarPrivateKey: fintarWebhookSecret,
    fintarWebhookSecret,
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

const DEFAULT_FINTAR_CHANNELS: GatewayChannelInfo[] = [
  { code: "ALL", name: "Fintar Checkout (QRIS, VA & E-Wallet)", group: "Semua Metode" },
  { code: "qris", name: "QRIS (GoPay, OVO, DANA, ShopeePay, M-Banking)", group: "QRIS" },
  { code: "va_bca", name: "BCA Virtual Account", group: "Virtual Account" },
  { code: "va_mandiri", name: "Mandiri Virtual Account", group: "Virtual Account" },
  { code: "va_bri", name: "BRI Virtual Account", group: "Virtual Account" },
  { code: "va_bni", name: "BNI Virtual Account", group: "Virtual Account" },
  { code: "dana", name: "DANA E-Wallet", group: "E-Wallet" },
  { code: "ovo", name: "OVO", group: "E-Wallet" },
  { code: "shopeepay", name: "ShopeePay", group: "E-Wallet" },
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
    cfg.provider === "tripay"
      ? cfg.tripayMerchantCode
      : cfg.provider === "fintar"
        ? cfg.fintarApiKey.slice(0, 14)
        : cfg.duitkuMerchantCode
  }`;
  if (gatewayChannelsCache && gatewayChannelsCache.key === cacheKey && Date.now() < gatewayChannelsCache.expiresAt) {
    return gatewayChannelsCache.channels;
  }

  try {
    if (cfg.provider === "fintar") {
      gatewayChannelsCache = {
        key: cacheKey,
        expiresAt: Date.now() + 10 * 60 * 1000,
        channels: DEFAULT_FINTAR_CHANNELS,
      };
      return DEFAULT_FINTAR_CHANNELS;
    }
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
      const amount = String(getMembershipPlans()[0]?.price || 99000);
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

  return cfg.provider === "tripay"
    ? DEFAULT_TRIPAY_CHANNELS
    : cfg.provider === "fintar"
      ? DEFAULT_FINTAR_CHANNELS
      : DEFAULT_DUITKU_CHANNELS;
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

  if (cfg.provider === "fintar") {
    const method = params.channelCode || "ALL";
    const amount = Math.round(params.amount);
    const defaultExpiredAt = Date.now() + 24 * 60 * 60 * 1000;

    const requestBody: Record<string, unknown> = {
      external_id: params.orderCode,
      amount,
      description: `Galore Motion ${params.planName}`,
      return_url: `${params.appBaseUrl}/?order=${encodeURIComponent(params.orderCode)}`,
      order_items: [
        {
          name: `Galore Motion ${params.planName}`,
          price: amount,
          quantity: 1,
        },
      ],
      customer: {
        name: params.fullName,
        email: params.email,
        phone: params.whatsapp,
      },
    };
    if (method && method !== "ALL") {
      requestBody.payment_methods = [method.toLowerCase()];
    }

    const resp = await fetch(`${cfg.fintarBaseUrl}/transactions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${cfg.fintarApiKey}`,
        "Idempotency-Key": params.orderCode,
        "Content-Type": "application/json",
        Accept: "application/json",
        "User-Agent": "GaloreMotion/1.0",
      },
      body: JSON.stringify(requestBody),
      signal: AbortSignal.timeout(12000),
    });

    type FintarTxShape = {
      id?: string;
      reference?: string;
      status?: string;
      checkout_url?: string;
      qr_url?: string | null;
      qr_string?: string | null;
      va_number?: string | null;
      payment_code?: string | null;
      expires_at?: string | number | null;
      payment?: {
        qr_string?: string | null;
        qr_url?: string | null;
        va_number?: string | null;
        payment_code?: string | null;
        redirect_url?: string | null;
        expires_at?: string | number | null;
      };
    };

    const json = await parseGatewayJson<
      FintarTxShape & {
        message?: string;
        error?: string | { message?: string };
        data?: FintarTxShape;
      }
    >(resp, "Fintar");

    const tx = json.data && typeof json.data === "object" ? json.data : json;
    const txId = tx.id || tx.reference;

    if (!resp.ok || !txId) {
      const errMsg =
        typeof json.error === "string"
          ? json.error
          : json.error?.message || json.message || `Fintar menolak transaksi (${resp.status}).`;
      throw new Error(errMsg);
    }

    const rawExpires = tx.payment?.expires_at ?? tx.expires_at;
    let gatewayExpiredAt = defaultExpiredAt;
    if (typeof rawExpires === "number" && Number.isFinite(rawExpires)) {
      gatewayExpiredAt = rawExpires > 1e12 ? rawExpires : rawExpires * 1000;
    } else if (typeof rawExpires === "string" && rawExpires.trim()) {
      const parsedMs = Date.parse(rawExpires);
      if (Number.isFinite(parsedMs)) gatewayExpiredAt = parsedMs;
    }

    return {
      gatewayProvider: "fintar",
      gatewayMethod: method === "ALL" ? "Fintar Checkout" : method.toUpperCase(),
      gatewayReference: String(txId),
      paymentUrl: sanitizeGatewayHttpsUrl(tx.checkout_url || tx.payment?.redirect_url),
      payCode: tx.payment?.va_number || tx.payment?.payment_code || tx.va_number || tx.payment_code || undefined,
      qrUrl: sanitizeGatewayHttpsUrl(tx.payment?.qr_url || tx.qr_url),
      qrString:
        typeof (tx.payment?.qr_string || tx.qr_string) === "string"
          ? String(tx.payment?.qr_string || tx.qr_string)
          : undefined,
      gatewayExpiredAt,
    };
  }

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

interface AffiliateSaleRecord {
  orderCode: string;
  planId: string;
  planLabel: string;
  buyerName: string;
  basePrice: number;
  commissionAmount: number;
  commissionRate: number;
  status: "pending" | "approved" | "paid_to_affiliate";
  createdAt: number;
  activatedAt?: number;
}

interface AffiliatePayoutRecord {
  id: string;
  amount: number;
  paidAt: number;
  note?: string;
}

interface StoredAffiliate {
  code: string;
  fullName: string;
  email: string;
  whatsapp: string;
  payoutMethod: string;
  createdAt: number;
  totalClicks: number;
  totalOrders: number;
  balance: number;
  totalEarnings: number;
  totalWithdrawn: number;
  sales: AffiliateSaleRecord[];
  payouts: AffiliatePayoutRecord[];
}

function normalizeAffiliateCode(code: string): string {
  return String(code || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "");
}

function readAffiliates(): Record<string, StoredAffiliate> {
  try {
    if (!fs.existsSync(AFFILIATES_FILE)) return {};
    const raw = fs.readFileSync(AFFILIATES_FILE, "utf8");
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, StoredAffiliate>;
    }
    return {};
  } catch {
    return {};
  }
}

function writeAffiliates(affiliates: Record<string, StoredAffiliate>): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpFile = `${AFFILIATES_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(affiliates, null, 2), "utf8");
  fs.renameSync(tmpFile, AFFILIATES_FILE);
}

function calculateAffiliateCommission(
  planId: string,
  basePrice: number
): { rate: number; amount: number } {
  if (planId === "yearly") {
    // Lifetime 30% (misal 30% dari Rp99.000 = Rp29.700)
    return { rate: 0.3, amount: Math.round(basePrice * 0.3) };
  }
  if (planId === "monthly") {
    // Bulanan 40% (misal 40% dari Rp39.000 = Rp15.600)
    return { rate: 0.4, amount: Math.round(basePrice * 0.4) };
  }
  if (String(planId).startsWith("token_")) {
    return { rate: 0.15, amount: Math.round(basePrice * 0.15) };
  }
  return { rate: 0, amount: 0 };
}

function syncAffiliateCommissionForOrder(order: StoredMembershipOrder): void {
  if (!order.referralCode || !order.commissionAmount || order.commissionCredited) {
    return;
  }
  const code = normalizeAffiliateCode(order.referralCode);
  const affiliates = readAffiliates();
  const affiliate = affiliates[code];
  if (!affiliate) return;

  order.commissionCredited = true;
  const now = Date.now();
  if (!Array.isArray(affiliate.sales)) affiliate.sales = [];
  const existingSale = affiliate.sales.find((s) => s.orderCode === order.orderCode);
  if (!existingSale) {
    affiliate.sales.unshift({
      orderCode: order.orderCode,
      planId: order.planId,
      planLabel: order.planLabel,
      buyerName: order.fullName,
      basePrice: order.basePrice,
      commissionAmount: order.commissionAmount,
      commissionRate: order.commissionRate || 0,
      status: "approved",
      createdAt: order.createdAt,
      activatedAt: order.activatedAt || now,
    });
    affiliate.balance = Math.max(0, (affiliate.balance || 0) + order.commissionAmount);
    affiliate.totalEarnings = Math.max(0, (affiliate.totalEarnings || 0) + order.commissionAmount);
  } else if (existingSale.status === "pending") {
    existingSale.status = "approved";
    existingSale.activatedAt = order.activatedAt || now;
    affiliate.balance = Math.max(0, (affiliate.balance || 0) + order.commissionAmount);
    affiliate.totalEarnings = Math.max(0, (affiliate.totalEarnings || 0) + order.commissionAmount);
  }
  writeAffiliates(affiliates);
}

interface TokenHistoryEntry {
  id: string;
  type: "topup" | "usage";
  amount: number;
  description: string;
  timestamp: number;
  balanceAfter: number;
  orderCode?: string;
}

interface ServerTokenWallet {
  email: string;
  balance: number;
  creditedOrderCodes: string[];
  history: TokenHistoryEntry[];
  updatedAt: number;
}

function normalizeEmailKey(email: string): string {
  return String(email || "").trim().toLowerCase();
}

function readTokenWallets(): Record<string, ServerTokenWallet> {
  try {
    if (!fs.existsSync(TOKEN_WALLETS_FILE)) return {};
    const raw = fs.readFileSync(TOKEN_WALLETS_FILE, "utf8");
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, ServerTokenWallet>;
    }
    return {};
  } catch {
    return {};
  }
}

function writeTokenWallets(wallets: Record<string, ServerTokenWallet>): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpFile = `${TOKEN_WALLETS_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(wallets, null, 2), "utf8");
  fs.renameSync(tmpFile, TOKEN_WALLETS_FILE);
}

function ensureWalletEntry(
  wallets: Record<string, ServerTokenWallet>,
  emailKey: string
): ServerTokenWallet {
  if (!wallets[emailKey]) {
    wallets[emailKey] = {
      email: emailKey,
      balance: 0,
      creditedOrderCodes: [],
      history: [],
      updatedAt: Date.now(),
    };
  }
  if (!Array.isArray(wallets[emailKey].creditedOrderCodes)) {
    wallets[emailKey].creditedOrderCodes = [];
  }
  if (!Array.isArray(wallets[emailKey].history)) {
    wallets[emailKey].history = [];
  }
  return wallets[emailKey];
}

function syncTokenOrdersForEmail(rawEmail: string): ServerTokenWallet {
  const emailKey = normalizeEmailKey(rawEmail);
  if (!emailKey) {
    return { email: "", balance: 0, creditedOrderCodes: [], history: [], updatedAt: Date.now() };
  }
  const wallets = readTokenWallets();
  const wallet = ensureWalletEntry(wallets, emailKey);
  const orders = readOrders();
  let changed = false;

  for (const order of orders) {
    if (
      order.status === "active" &&
      normalizeEmailKey(order.email) === emailKey &&
      typeof order.tokensGranted === "number" &&
      order.tokensGranted > 0 &&
      !wallet.creditedOrderCodes.includes(order.orderCode)
    ) {
      const grant = Math.round(order.tokensGranted);
      wallet.balance = Math.max(0, wallet.balance + grant);
      wallet.creditedOrderCodes.push(order.orderCode);
      wallet.history.unshift({
        id: `tok-${order.orderCode}-${Date.now()}`,
        type: "topup",
        amount: grant,
        description: `Pembelian ${order.planLabel || "Paket Token AI"} (${order.orderCode})`,
        timestamp: order.activatedAt || Date.now(),
        balanceAfter: wallet.balance,
        orderCode: order.orderCode,
      });
      wallet.history = wallet.history.slice(0, 60);
      wallet.updatedAt = Date.now();
      changed = true;
    }
  }

  if (changed) {
    writeTokenWallets(wallets);
  }
  return wallet;
}

function creditTokensToWallet(
  rawEmail: string,
  amount: number,
  description: string
): ServerTokenWallet {
  const emailKey = normalizeEmailKey(rawEmail);
  const cleanAmount = Math.max(1, Math.round(amount));
  const wallet = syncTokenOrdersForEmail(emailKey);
  const wallets = readTokenWallets();
  const target = ensureWalletEntry(wallets, emailKey);
  if (target.balance < wallet.balance) {
    target.balance = wallet.balance;
    target.creditedOrderCodes = wallet.creditedOrderCodes;
    target.history = wallet.history;
  }
  target.balance = Math.max(0, target.balance + cleanAmount);
  target.history.unshift({
    id: `tok-${Date.now()}-${crypto.randomBytes(2).toString("hex")}`,
    type: "topup",
    amount: cleanAmount,
    description,
    timestamp: Date.now(),
    balanceAfter: target.balance,
  });
  target.history = target.history.slice(0, 60);
  target.updatedAt = Date.now();
  writeTokenWallets(wallets);
  return target;
}

function deductTokensFromWallet(
  rawEmail: string,
  amount: number,
  description: string
): { ok: boolean; balance: number; wallet: ServerTokenWallet } {
  const emailKey = normalizeEmailKey(rawEmail);
  const cleanAmount = Math.max(1, Math.round(amount));
  const synced = syncTokenOrdersForEmail(emailKey);
  if (synced.balance < cleanAmount) {
    return { ok: false, balance: synced.balance, wallet: synced };
  }
  const wallets = readTokenWallets();
  const target = ensureWalletEntry(wallets, emailKey);
  target.balance = Math.max(0, target.balance - cleanAmount);
  target.history.unshift({
    id: `tok-${Date.now()}-${crypto.randomBytes(2).toString("hex")}`,
    type: "usage",
    amount: cleanAmount,
    description,
    timestamp: Date.now(),
    balanceAfter: target.balance,
  });
  target.history = target.history.slice(0, 60);
  target.updatedAt = Date.now();
  writeTokenWallets(wallets);
  return { ok: true, balance: target.balance, wallet: target };
}

let cachedFirebaseWebApiKey: string | null = null;
function getFirebaseWebApiKey(): string {
  if (cachedFirebaseWebApiKey !== null) return cachedFirebaseWebApiKey;
  const envKey = process.env.FIREBASE_WEB_API_KEY?.trim();
  if (envKey) {
    cachedFirebaseWebApiKey = envKey;
    return envKey;
  }
  try {
    const cfgPath = path.resolve(__dirname, "firebase-applet-config.json");
    if (fs.existsSync(cfgPath)) {
      const parsed = JSON.parse(fs.readFileSync(cfgPath, "utf8")) as { apiKey?: string };
      if (parsed.apiKey) {
        cachedFirebaseWebApiKey = String(parsed.apiKey).trim();
        return cachedFirebaseWebApiKey;
      }
    }
  } catch {
    // ignore missing config
  }
  cachedFirebaseWebApiKey = "";
  return "";
}

let cachedFirebaseAuthUpstreamHost: string | null = null;
function getFirebaseAuthUpstreamHost(): string {
  if (cachedFirebaseAuthUpstreamHost !== null) return cachedFirebaseAuthUpstreamHost;
  const envUpstream = String(process.env.FIREBASE_AUTH_UPSTREAM_HOST || "")
    .trim()
    .toLowerCase();
  if (/^[a-z0-9-]+\.(firebaseapp\.com|web\.app)$/.test(envUpstream)) {
    cachedFirebaseAuthUpstreamHost = envUpstream;
    return cachedFirebaseAuthUpstreamHost;
  }
  try {
    const cfgPath = path.resolve(__dirname, "firebase-applet-config.json");
    if (fs.existsSync(cfgPath)) {
      const parsed = JSON.parse(fs.readFileSync(cfgPath, "utf8")) as {
        authDomain?: string;
        projectId?: string;
      };
      const candidate = String(parsed.authDomain || "").trim().toLowerCase();
      if (/^[a-z0-9-]+\.(firebaseapp\.com|web\.app)$/.test(candidate)) {
        cachedFirebaseAuthUpstreamHost = candidate;
        return cachedFirebaseAuthUpstreamHost;
      }
      const projectId = String(parsed.projectId || "").trim().toLowerCase();
      if (/^[a-z0-9-]+$/.test(projectId)) {
        cachedFirebaseAuthUpstreamHost = `${projectId}.firebaseapp.com`;
        return cachedFirebaseAuthUpstreamHost;
      }
    }
  } catch {
    // ignore missing config
  }
  cachedFirebaseAuthUpstreamHost = "";
  return "";
}

const HOP_BY_HOP_HEADERS = new Set([
  "connection",
  "keep-alive",
  "proxy-authenticate",
  "proxy-authorization",
  "te",
  "trailers",
  "transfer-encoding",
  "upgrade",
]);

function proxyFirebaseAuthRequest(req: Request, res: Response, next: NextFunction): void {
  const originalUrl = req.originalUrl || req.url || "";
  const queryIdx = originalUrl.indexOf("?");
  const pathname = queryIdx >= 0 ? originalUrl.slice(0, queryIdx) : originalUrl;

  if (!pathname.startsWith("/__/auth/") && !pathname.startsWith("/__/firebase/")) {
    next();
    return;
  }

  let decodedPathname = pathname;
  try {
    decodedPathname = decodeURIComponent(pathname);
  } catch {
    res.status(400).send("Bad Request");
    return;
  }
  if (
    decodedPathname.includes("..") ||
    decodedPathname.includes("\\") ||
    (!decodedPathname.startsWith("/__/auth/") && !decodedPathname.startsWith("/__/firebase/"))
  ) {
    res.status(400).send("Invalid proxy path");
    return;
  }

  const upstreamHost = getFirebaseAuthUpstreamHost();
  if (!upstreamHost) {
    res.status(503).send("Firebase auth upstream not configured");
    return;
  }

  const outboundHeaders: Record<string, string | string[]> = {};
  for (const [key, value] of Object.entries(req.headers)) {
    if (value === undefined) continue;
    const lowerKey = key.toLowerCase();
    if (HOP_BY_HOP_HEADERS.has(lowerKey) || lowerKey === "host") continue;
    outboundHeaders[lowerKey] = value;
  }
  outboundHeaders.host = upstreamHost;
  const incomingHost = req.headers["x-forwarded-host"] || req.headers.host;
  if (incomingHost) outboundHeaders["x-forwarded-host"] = incomingHost;
  const incomingProto = req.headers["x-forwarded-proto"] || req.protocol || "https";
  outboundHeaders["x-forwarded-proto"] = incomingProto;

  const upstreamReq = https.request(
    {
      protocol: "https:",
      hostname: upstreamHost,
      port: 443,
      method: req.method,
      path: originalUrl,
      headers: outboundHeaders,
      timeout: 15000,
    },
    (upstreamRes) => {
      const responseHeaders: Record<string, string | string[]> = {};
      for (const [key, value] of Object.entries(upstreamRes.headers)) {
        if (value === undefined) continue;
        const lowerKey = key.toLowerCase();
        if (HOP_BY_HOP_HEADERS.has(lowerKey)) continue;
        responseHeaders[key] = value;
      }
      res.writeHead(upstreamRes.statusCode || 502, responseHeaders);
      upstreamRes.pipe(res);
    }
  );

  upstreamReq.on("timeout", () => {
    upstreamReq.destroy(new Error("Upstream timeout"));
  });

  upstreamReq.on("error", (err) => {
    console.error("[firebase-auth-proxy] error:", err.message);
    if (!res.headersSent) {
      res.status(502).send("Firebase auth proxy error");
    } else {
      res.end();
    }
  });

  req.pipe(upstreamReq);
}

const VERIFIED_FIREBASE_TOKEN_CACHE = new Map<string, { email: string; expiresAt: number }>();

async function verifyFirebaseIdTokenEmail(idToken: string): Promise<string | null> {
  const token = idToken.trim();
  if (!token) return null;
  const hash = crypto.createHash("sha256").update(token).digest("hex");
  const now = Date.now();
  const cached = VERIFIED_FIREBASE_TOKEN_CACHE.get(hash);
  if (cached && cached.expiresAt > now) {
    return cached.email;
  }

  const apiKey = getFirebaseWebApiKey();
  if (!apiKey) return null;

  try {
    const resp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken: token }),
        signal: AbortSignal.timeout(5000),
      }
    );
    if (!resp.ok) return null;
    const data = (await resp.json()) as {
      users?: { email?: string; emailVerified?: boolean; disabled?: boolean }[];
    };
    const user = data.users?.[0];
    if (!user || user.disabled || !user.email) return null;
    const email = normalizeEmailKey(user.email);
    if (!email) return null;
    VERIFIED_FIREBASE_TOKEN_CACHE.set(hash, { email, expiresAt: now + 3 * 60 * 1000 });
    if (VERIFIED_FIREBASE_TOKEN_CACHE.size > 400) {
      const oldest = VERIFIED_FIREBASE_TOKEN_CACHE.keys().next().value;
      if (oldest) VERIFIED_FIREBASE_TOKEN_CACHE.delete(oldest);
    }
    return email;
  } catch {
    return null;
  }
}

async function resolveVerifiedUserEmail(req: Request): Promise<string | null> {
  // 1. Firebase ID Token in Authorization header
  const authHeader = String(req.header("authorization") || "").trim();
  if (authHeader.toLowerCase().startsWith("bearer ")) {
    const idToken = authHeader.slice(7).trim();
    const firebaseEmail = await verifyFirebaseIdTokenEmail(idToken);
    if (firebaseEmail) return firebaseEmail;
  }

  // 2. Active Member Session (email + server-issued memberCode)
  const rawEmail = normalizeEmailKey(
    String(req.body?.userEmail || req.query?.email || "")
  );
  const rawMemberCode = String(
    req.body?.memberCode || req.header("x-member-code") || ""
  )
    .trim()
    .toUpperCase();

  if (rawEmail && rawMemberCode) {
    const orders = readOrders();
    const matched = orders.find(
      (o) =>
        o.status === "active" &&
        normalizeEmailKey(o.email) === rawEmail &&
        typeof o.memberPass === "string" &&
        timingSafeEqualsText(o.memberPass.toUpperCase(), rawMemberCode)
    );
    if (matched) return rawEmail;
  }

  // 3. Admin Key bypass for direct admin testing
  const configuredAdmin = process.env.ADMIN_KEY?.trim();
  const providedAdmin = String(req.header("x-admin-key") || "").trim();
  if (configuredAdmin && providedAdmin && timingSafeEqualsText(providedAdmin, configuredAdmin) && rawEmail) {
    return rawEmail;
  }

  return null;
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
    tokensGranted: order.tokensGranted,
    tokensRemaining: order.tokensRemaining,
    gatewayProvider: order.gatewayProvider,
    gatewayMethod: order.gatewayMethod,
    gatewayReference: order.gatewayReference,
    paymentUrl: order.paymentUrl,
    payCode: order.payCode,
    qrUrl: order.qrUrl,
    qrString: order.qrString,
    gatewayExpiredAt: order.gatewayExpiredAt,
    referralCode: order.referralCode,
    commissionAmount: order.commissionAmount,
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
  // Proxy Firebase Auth handler paths (/__/auth/* & /__/firebase/*) before body parsing
  app.use(proxyFirebaseAuthRequest);
  app.use(
    express.json({
      limit: "16mb",
      verify: (req, _res, buf) => {
        (req as Request & { rawBody?: Buffer }).rawBody = buf;
      },
    })
  );
  app.use(express.urlencoded({ extended: true }));

  // 1. Generate 5 contrasting video concepts from topic & category rules
  app.post("/api/gemini/ideas", async (req: Request, res: Response) => {
    try {
      const {
        topic = "",
        goal = "Motivasi & Refleksi",
        durationPreset = "50 dtk",
        closingNote = "",
        sceneCount = 12,
        photoCount = 0,
        aspectRatio = "9:16",
        styleName = "",
        styleTagline = "",
        characterMode = "none",
        characterName = "",
        characterDescription = "",
      } = req.body ?? {};

      const { systemInstruction, promptBody } = buildCategoryIdeaInstructions({
        goal: typeof goal === "string" ? goal : "Motivasi & Refleksi",
        topic: typeof topic === "string" ? topic : "",
        durationPreset: typeof durationPreset === "string" ? durationPreset : "50 dtk",
        sceneCount: Number(sceneCount) || 12,
        closingNote: typeof closingNote === "string" ? closingNote : "",
        photoCount: Number(photoCount) || 0,
        aspectRatio: typeof aspectRatio === "string" ? aspectRatio : "9:16",
        styleName: typeof styleName === "string" ? styleName : "",
        styleTagline: typeof styleTagline === "string" ? styleTagline : "",
        characterMode:
          characterMode === "auto" || characterMode === "preset" ? characterMode : "none",
        characterName: typeof characterName === "string" ? characterName : "",
        characterDescription: typeof characterDescription === "string" ? characterDescription : "",
      });

      const response = await generateTextWithRetry({
        contents: promptBody,
        config: {
          systemInstruction,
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
                    title: { type: Type.STRING, description: "Judul konsep singkat, 4-8 kata sederhana" },
                    hook: { type: Type.STRING, description: "Kalimat pembuka 1 detik pertama yang konkret & bikin penasaran" },
                    angle: { type: Type.STRING, description: "Sudut penyampaian dan nada bicara" },
                    emotion: { type: Type.STRING, description: "Nuansa emosi utama, mis. Penasaran, Hangat, Praktis, Jenaka" },
                    outline: { type: Type.STRING, description: "Ringkasan isi/alur inti dari awal sampai penutup dalam 1-2 kalimat lugas" },
                    visualStyle: { type: Type.STRING, description: "Formula visual: gaya + pencahayaan + palet + komposisi + objek/metafora utama" },
                  },
                  required: ["id", "title", "hook", "angle", "emotion", "outline", "visualStyle"],
                },
              },
            },
            required: ["ideas"],
          },
        },
      });

      const parsed = safeParseModelJson<{ ideas?: Record<string, unknown>[] }>(response.text);
      const ideas = Array.isArray(parsed.ideas)
        ? parsed.ideas.slice(0, 6).map((item, idx) => ({
            id: String(item?.id || `ide-${Date.now()}-${idx + 1}`),
            title: String(item?.title || `Ide Video ${idx + 1}`),
            hook: String(item?.hook || ""),
            angle: String(item?.angle || ""),
            emotion: String(item?.emotion || "Menarik"),
            outline: String(item?.outline || ""),
            visualStyle: String(item?.visualStyle || ""),
          }))
        : [];
      res.json({ ideas });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 1b. Transcribe user-uploaded audio (dakwah, podcast, voiceover) & segment into scenes
  // Uses async job + polling (same pattern as draw-batch) + parallel 55s chunk transcription so 3-min audio never hits 524 timeout.
  interface TranscribeJobState {
    id: string;
    status: "running" | "done" | "error";
    progressText: string;
    result?: Record<string, unknown>;
    error?: string;
    errorStatus?: number;
    createdAt: number;
  }

  const transcribeJobs = new Map<string, TranscribeJobState>();

  function pruneOldTranscribeJobs() {
    const cutoff = Date.now() - 15 * 60 * 1000;
    for (const [id, job] of transcribeJobs.entries()) {
      if (job.createdAt < cutoff) transcribeJobs.delete(id);
    }
  }

  function buildPcm16MonoWav(pcmBytes: Buffer, sampleRate: number): Buffer {
    const header = Buffer.alloc(44);
    header.write("RIFF", 0, "ascii");
    header.writeUInt32LE(36 + pcmBytes.length, 4);
    header.write("WAVE", 8, "ascii");
    header.write("fmt ", 12, "ascii");
    header.writeUInt32LE(16, 16);
    header.writeUInt16LE(1, 20); // PCM
    header.writeUInt16LE(1, 22); // Mono
    header.writeUInt32LE(sampleRate, 24);
    header.writeUInt32LE(sampleRate * 2, 28);
    header.writeUInt16LE(2, 32);
    header.writeUInt16LE(16, 34);
    header.write("data", 36, "ascii");
    header.writeUInt32LE(pcmBytes.length, 40);
    return Buffer.concat([header, pcmBytes]);
  }

  function sliceMonoPcmWavIntoChunks(
    wavBuf: Buffer,
    maxChunkSec = 55
  ): Array<{ base64: string; startSec: number; endSec: number }> | null {
    if (wavBuf.length < 46) return null;
    if (wavBuf.toString("ascii", 0, 4) !== "RIFF" || wavBuf.toString("ascii", 8, 12) !== "WAVE") {
      return null;
    }
    const audioFormat = wavBuf.readUInt16LE(20);
    const numChannels = wavBuf.readUInt16LE(22);
    const sampleRate = wavBuf.readUInt32LE(24);
    const bitsPerSample = wavBuf.readUInt16LE(34);
    if (audioFormat !== 1 || numChannels !== 1 || bitsPerSample !== 16 || sampleRate < 4000) {
      return null;
    }
    // Locate "data" chunk cleanly
    let offset = 12;
    let dataOffset = -1;
    let dataSize = 0;
    while (offset + 8 <= wavBuf.length) {
      const chunkId = wavBuf.toString("ascii", offset, offset + 4);
      const chunkSize = wavBuf.readUInt32LE(offset + 4);
      if (chunkId === "data") {
        dataOffset = offset + 8;
        dataSize = Math.min(chunkSize, wavBuf.length - dataOffset);
        break;
      }
      offset += 8 + chunkSize + (chunkSize % 2);
    }
    if (dataOffset < 0 || dataSize <= 0) return null;

    const bytesPerSec = sampleRate * 2;
    const totalSec = dataSize / bytesPerSec;
    if (totalSec <= maxChunkSec + 8) return null; // Single call is fast enough

    const chunkCount = Math.ceil(totalSec / maxChunkSec);
    const chunkSec = totalSec / chunkCount;
    const chunks: Array<{ base64: string; startSec: number; endSec: number }> = [];

    for (let i = 0; i < chunkCount; i++) {
      const startSec = i * chunkSec;
      const endSec = i === chunkCount - 1 ? totalSec : (i + 1) * chunkSec;
      const startSample = Math.floor(startSec * sampleRate);
      const endSample = Math.min(Math.floor(dataSize / 2), Math.ceil(endSec * sampleRate));
      const byteStart = dataOffset + startSample * 2;
      const byteEnd = Math.min(dataOffset + dataSize, dataOffset + endSample * 2);
      if (byteEnd <= byteStart) continue;
      const chunkWav = buildPcm16MonoWav(wavBuf.subarray(byteStart, byteEnd), sampleRate);
      chunks.push({
        base64: chunkWav.toString("base64"),
        startSec: Math.round(startSec * 100) / 100,
        endSec: Math.round(endSec * 100) / 100,
      });
    }
    return chunks.length > 1 ? chunks : null;
  }

  function formatMmSs(sec: number): string {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    return `${String(m).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
  }

  function parseMonoPcmWavInfo(wavBuf: Buffer): { sampleRate: number; dataOffset: number; dataSize: number } | null {
    if (wavBuf.length < 46) return null;
    if (wavBuf.toString("ascii", 0, 4) !== "RIFF" || wavBuf.toString("ascii", 8, 12) !== "WAVE") {
      return null;
    }
    const audioFormat = wavBuf.readUInt16LE(20);
    const numChannels = wavBuf.readUInt16LE(22);
    const sampleRate = wavBuf.readUInt32LE(24);
    const bitsPerSample = wavBuf.readUInt16LE(34);
    if (audioFormat !== 1 || numChannels !== 1 || bitsPerSample !== 16 || sampleRate < 4000) {
      return null;
    }
    let offset = 12;
    while (offset + 8 <= wavBuf.length) {
      const chunkId = wavBuf.toString("ascii", offset, offset + 4);
      const chunkSize = wavBuf.readUInt32LE(offset + 4);
      if (chunkId === "data") {
        const dataOffset = offset + 8;
        const dataSize = Math.min(chunkSize, wavBuf.length - dataOffset);
        return dataSize > 0 ? { sampleRate, dataOffset, dataSize } : null;
      }
      offset += 8 + chunkSize + (chunkSize % 2);
    }
    return null;
  }

  function sliceMonoPcmWavByRange(
    wavBuf: Buffer,
    info: { sampleRate: number; dataOffset: number; dataSize: number },
    startSec: number,
    endSec: number
  ): string | null {
    const maxSamples = Math.floor(info.dataSize / 2);
    const startSample = Math.max(0, Math.min(maxSamples - 1, Math.floor(startSec * info.sampleRate)));
    const endSample = Math.max(startSample + 1, Math.min(maxSamples, Math.ceil(endSec * info.sampleRate)));
    const byteStart = info.dataOffset + startSample * 2;
    const byteEnd = Math.min(info.dataOffset + info.dataSize, info.dataOffset + endSample * 2);
    if (byteEnd <= byteStart) return null;
    return buildPcm16MonoWav(wavBuf.subarray(byteStart, byteEnd), info.sampleRate).toString("base64");
  }

  function cleanClipTranscript(raw: string): string {
    return raw
      .replace(/\[\d{1,2}:\d{2}(?::\d{2})?(?:\s*[-–]\s*\d{1,2}:\d{2}(?::\d{2})?)?\]/g, " ")
      .replace(/^\s*(?:transkrip|teks|ucapan)\s*:\s*/i, "")
      .replace(/^["'“”]+|["'“”]+$/g, "")
      .replace(/\s+/g, " ")
      .trim();
  }

  async function mapWithConcurrency<T, R>(
    items: T[],
    concurrency: number,
    worker: (item: T, index: number) => Promise<R>
  ): Promise<R[]> {
    const results = new Array<R>(items.length);
    let nextIdx = 0;
    const workers = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
      while (true) {
        const idx = nextIdx++;
        if (idx >= items.length) break;
        results[idx] = await worker(items[idx], idx);
      }
    });
    await Promise.all(workers);
    return results;
  }

  async function transcribeSingleClipWithRetry(
    clipBase64: string,
    contextLine: string
  ): Promise<string> {
    const prompt = [
      "Transkripsikan ucapan berbahasa Indonesia dalam potongan audio ini secara akurat kata demi kata.",
      "Pertahankan istilah Islami/Arab/Inggris dengan ejaan Latin yang rapi.",
      "Tulis HANYA teks ucapannya saja tanpa tanda waktu, tanpa nomor, tanpa tanda kutip, dan tanpa penjelasan tambahan.",
      "Jika potongan ini hanya diam, napas, atau musik tanpa ucapan manusia, balas kosong.",
      contextLine,
    ]
      .filter(Boolean)
      .join("\n");

    let lastErr: unknown;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const inter = await ttsAi.interactions.create({
          model: "gemini-3.5-transcribe",
          input: [
            { type: "audio", data: clipBase64, mime_type: "audio/wav" },
            { type: "text", text: prompt },
          ],
          store: false,
        });
        return cleanClipTranscript(inter.output_text || "");
      } catch (err) {
        lastErr = err;
        if (attempt === 0) {
          await new Promise((r) => setTimeout(r, 650));
        }
      }
    }
    throw lastErr;
  }

  function validateTranscribeRequest(req: Request, res: Response) {
    const {
      audioBase64 = "",
      mimeType = "audio/wav",
      durationSec = 0,
      pace = "normal",
      contextNote = "",
      goal = "Motivasi & Refleksi",
      styleName = "",
      styleTagline = "",
      characterMode = "none",
      characterName = "",
      segments,
    } = req.body ?? {};

    const cleanBase64 =
      typeof audioBase64 === "string"
        ? audioBase64.replace(/^data:audio\/[a-zA-Z0-9.+-]+;base64,/, "").trim()
        : "";
    if (!cleanBase64) {
      res.status(400).json({ error: "Data audio kosong. Silakan pilih file audio/video terlebih dahulu." });
      return null;
    }
    if (cleanBase64.length > 14_000_000) {
      res.status(413).json({
        error: "Ukuran audio terlalu besar. Potong durasi audio maksimal 3 menit lalu coba lagi.",
      });
      return null;
    }

    const rawMime = typeof mimeType === "string" ? mimeType.toLowerCase().trim() : "audio/wav";
    const ALLOWED_AUDIO_MIMES = new Set([
      "audio/wav",
      "audio/x-wav",
      "audio/mpeg",
      "audio/mp3",
      "audio/mp4",
      "audio/m4a",
      "audio/webm",
      "audio/ogg",
      "audio/flac",
    ]);
    const safeMime = ALLOWED_AUDIO_MIMES.has(rawMime) ? rawMime : "audio/wav";
    const totalDur = Math.max(2, Math.min(240, Number(durationSec) || 30));

    let validSegments: Array<{ startSec: number; endSec: number }> | null = null;
    if (Array.isArray(segments) && segments.length > 0 && segments.length <= 80) {
      const normalized: Array<{ startSec: number; endSec: number }> = [];
      let prevEnd = 0;
      for (const s of segments) {
        const startSec = Number(s?.startSec);
        const endSec = Number(s?.endSec);
        if (
          !Number.isFinite(startSec) ||
          !Number.isFinite(endSec) ||
          endSec <= startSec + 0.3 ||
          startSec < prevEnd - 0.05 ||
          endSec > totalDur + 0.5
        ) {
          normalized.length = 0;
          break;
        }
        normalized.push({
          startSec: Math.round(Math.max(0, startSec) * 1000) / 1000,
          endSec: Math.round(Math.min(totalDur, endSec) * 1000) / 1000,
        });
        prevEnd = endSec;
      }
      if (normalized.length > 0) validSegments = normalized;
    }

    return {
      cleanBase64,
      safeMime,
      totalDur,
      safePace: pace === "cepat" || pace === "santai" ? (pace as "cepat" | "santai") : ("normal" as const),
      contextNote: typeof contextNote === "string" ? contextNote.trim().slice(0, 300) : "",
      goal: typeof goal === "string" ? goal : "Motivasi & Refleksi",
      styleName: typeof styleName === "string" ? styleName : "",
      styleTagline: typeof styleTagline === "string" ? styleTagline : "",
      characterMode: characterMode === "preset" || characterMode === "auto" ? characterMode : "none",
      characterName: typeof characterName === "string" ? characterName : "",
      segments: validSegments,
    };
  }

  async function runTranscribeAudioExecution(
    input: NonNullable<ReturnType<typeof validateTranscribeRequest>>,
    onProgress?: (label: string) => void
  ): Promise<Record<string, unknown>> {
    const {
      cleanBase64,
      safeMime,
      totalDur,
      safePace,
      contextNote,
      goal,
      styleName,
      styleTagline,
      characterMode,
      characterName,
      segments,
    } = input;

    const noteLine = contextNote ? `Konteks tambahan dari kreator: ${contextNote}` : "";
    const charNote =
      characterMode === "preset" && characterName
        ? `Gunakan karakter faceless aktif "${characterName}" dalam arahan visualAction.`
        : characterMode === "auto"
          ? "Boleh memakai metafora benda atau figur siluet faceless tanpa wajah."
          : "Gunakan metafora benda nyata & ilustrasi 2D (tanpa wajah manusia).";

    // EXACT SYNC MODE: Browser already cut at real waveform pauses → transcribe EACH scene clip directly!
    // Guarantees scene #k's narasi matches scene #k's exact WAV audio bytes 100% with zero drift.
    if (segments && segments.length > 0 && (safeMime === "audio/wav" || safeMime === "audio/x-wav")) {
      const wavBuf = Buffer.from(cleanBase64, "base64");
      const wavInfo = parseMonoPcmWavInfo(wavBuf);

      if (wavInfo) {
        onProgress?.(`Mentranskrip ${segments.length} potongan audio (sinkron pas)...`);
        let doneCount = 0;

        const clipTexts = await mapWithConcurrency(segments, 5, async (seg) => {
          const clipBase64 = sliceMonoPcmWavByRange(wavBuf, wavInfo, seg.startSec, seg.endSec);
          const text = clipBase64 ? await transcribeSingleClipWithRetry(clipBase64, noteLine) : "";
          doneCount += 1;
          onProgress?.(`Transkrip sinkron ${doneCount}/${segments.length} scene...`);
          return text;
        });

        const hasAnySpeech = clipTexts.some((t) => t.trim().length > 0);
        if (!hasAnySpeech) {
          const err = new Error(
            "Suara tidak terdeteksi pada audio ini. Pastikan audio mengandung ucapan yang jelas."
          ) as Error & { statusCode?: number };
          err.statusCode = 422;
          throw err;
        }

        const fullTranscript = clipTexts
          .map((t, i) => `[${formatMmSs(segments[i].startSec)}] ${t || "(jeda/musik)"}`)
          .join("\n");

        onProgress?.(`Membuat judul & arahan visual untuk ${segments.length} scene...`);

        const lockedSummary = segments
          .map((seg, i) => {
            const dur = (seg.endSec - seg.startSec).toFixed(2);
            const txt = clipTexts[i] || "(jeda hening / musik latar tanpa ucapan)";
            return `#${i + 1} (${dur}s): ${txt}`;
          })
          .join("\n");

        const dirSystem = [
          "Kamu adalah sutradara storyboard video pendek berbahasa Indonesia untuk Galore Motion.",
          `Pengguna mengunggah audio asli yang SUDAH dipotong menjadi tepat ${segments.length} scene.`,
          "Tugasmu: buatkan arahan visual, headline, dan SEO untuk SETIAP scene (#1 sampai #" + segments.length + ").",
          "ATURAN WAJIB:",
          `1. Kembalikan TEPAT ${segments.length} item di array scenes sesuai urutan nomor scene (sceneNumber 1..${segments.length}).`,
          "2. `headline` singkat 2-5 kata yang memikat dan relevan dengan ucapan scene tersebut.",
          "3. `visualAction` berupa 1 kalimat ringkas konkret metafora visual 2D/3D (tanpa mata, hidung, mulut).",
          "4. `emphasis` adalah 1 kata kunci terpenting dari ucapan scene tersebut (atau kosong jika jeda/musik).",
          "5. " + charNote,
        ].join("\n");

        const dirPrompt = [
          `Total durasi audio: ${totalDur.toFixed(2)} detik`,
          `Tujuan/kategori: ${goal}`,
          styleName ? `Gaya visual: ${styleName} (${styleTagline || ""})` : "",
          noteLine,
          "",
          "DAFTAR SCENE & TRANSKRIP ASLI (SUDAH TERKUNCI, JANGAN DIUBAH):",
          lockedSummary,
        ]
          .filter(Boolean)
          .join("\n");

        const dirInteraction = await ai.interactions.create({
          model: "gemini-helium",
          system_instruction: dirSystem,
          input: dirPrompt,
          generation_config: { thinking_level: "low" },
          store: false,
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: {
              type: "object",
              properties: {
                suggestedTitle: { type: "string" },
                seo: {
                  type: "object",
                  properties: {
                    title: { type: "string" },
                    description: { type: "string" },
                    short: { type: "string" },
                    tags: { type: "array", items: { type: "string" } },
                    hashtags: { type: "array", items: { type: "string" } },
                  },
                  required: ["title", "description", "short", "tags", "hashtags"],
                },
                scenes: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      sceneNumber: { type: "integer" },
                      headline: { type: "string" },
                      emphasis: { type: "string" },
                      visualAction: { type: "string" },
                      camera: {
                        type: "string",
                        enum: ["push", "pull", "pan-left", "pan-right", "tilt-up", "tilt-down", "orbit", "crash", "handheld"],
                      },
                      motionPreset: {
                        type: "string",
                        enum: ["kinetic_type", "flowchart", "stat_counter", "split_compare", "checklist", "quote_callout", "chat_bubble"],
                      },
                      illustration2d: {
                        type: "string",
                        enum: [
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
                        ],
                      },
                      sceneMood: { type: "string", enum: ["paper", "dusk", "night"] },
                      statValue: { type: "string" },
                      statLabel: { type: "string" },
                      bullets: { type: "array", items: { type: "string" } },
                    },
                    required: [
                      "sceneNumber",
                      "headline",
                      "emphasis",
                      "visualAction",
                      "camera",
                      "motionPreset",
                      "illustration2d",
                      "sceneMood",
                    ],
                  },
                },
              },
              required: ["suggestedTitle", "seo", "scenes"],
            },
          },
        });

        const parsedDir = safeParseModelJson<{
          suggestedTitle?: string;
          seo?: {
            title?: string;
            description?: string;
            short?: string;
            tags?: string[];
            hashtags?: string[];
          };
          scenes?: Array<Record<string, unknown>>;
        }>(dirInteraction.output_text || "{}");

        const dirScenes = Array.isArray(parsedDir.scenes) ? parsedDir.scenes : [];
        const byNum = new Map<number, Record<string, unknown>>();
        dirScenes.forEach((sc, idx) => {
          const n = Number(sc?.sceneNumber);
          byNum.set(Number.isFinite(n) && n >= 1 ? Math.round(n) : idx + 1, sc);
        });

        const lockedScenes = segments.map((seg, idx) => {
          const meta = byNum.get(idx + 1) || dirScenes[idx] || {};
          const verbatim = clipTexts[idx] || "";
          const fallbackHeadline = verbatim
            ? verbatim.split(/\s+/).slice(0, 4).join(" ")
            : idx === 0
              ? "Intro"
              : "Jeda";
          return {
            startSec: Math.round(seg.startSec * 1000) / 1000,
            endSec: Math.round(seg.endSec * 1000) / 1000,
            headline: String(meta?.headline || fallbackHeadline).trim().slice(0, 80),
            narasi: verbatim,
            emphasis: String(meta?.emphasis || "").trim().slice(0, 32),
            visualAction: String(meta?.visualAction || "").trim(),
            camera: String(meta?.camera || "push"),
            motionPreset: String(meta?.motionPreset || "kinetic_type"),
            illustration2d: String(meta?.illustration2d || "auto"),
            sceneMood:
              meta?.sceneMood === "paper" || meta?.sceneMood === "dusk" || meta?.sceneMood === "night"
                ? meta.sceneMood
                : "paper",
            statValue: String(meta?.statValue || "").trim().slice(0, 20),
            statLabel: String(meta?.statLabel || "").trim().slice(0, 48),
            bullets: Array.isArray(meta?.bullets)
              ? meta.bullets.map((b) => String(b).trim()).filter(Boolean).slice(0, 4)
              : [],
          };
        });

        return {
          suggestedTitle: String(parsedDir.suggestedTitle || "").trim().slice(0, 64),
          transcript: fullTranscript,
          syncedPerClip: true,
          seo: {
            title: String(parsedDir.seo?.title || "").trim().slice(0, 75),
            description: String(parsedDir.seo?.description || "").trim(),
            short: String(parsedDir.seo?.short || "").trim().slice(0, 160),
            tags: Array.isArray(parsedDir.seo?.tags)
              ? parsedDir.seo.tags.map((t) => String(t).trim()).filter(Boolean).slice(0, 12)
              : [],
            hashtags: Array.isArray(parsedDir.seo?.hashtags)
              ? parsedDir.seo.hashtags.map((t) => String(t).trim()).filter(Boolean).slice(0, 10)
              : [],
          },
          scenes: lockedScenes,
        };
      }
    }

    const paceRule =
      safePace === "cepat"
        ? "Potong jadi scene cepat 3-4,5 detik per scene (cocok untuk TikTok/Reels enerjik)."
        : safePace === "santai"
          ? "Potong jadi scene tenang 5,5-8 detik per scene (cocok untuk dakwah, kajian, renungan, & podcast mendalam)."
          : "Potong jadi scene seimbang 4-6 detik per scene mengikuti jeda kalimat alami pembicara.";

    const approxScenes =
      safePace === "cepat"
        ? Math.max(2, Math.round(totalDur / 3.8))
        : safePace === "santai"
          ? Math.max(2, Math.round(totalDur / 6.5))
          : Math.max(2, Math.round(totalDur / 4.8));

    // Legacy fallback: Parallel chunked transcription via gemini-3.5-transcribe
    const wavChunks =
      safeMime === "audio/wav" || safeMime === "audio/x-wav"
        ? sliceMonoPcmWavIntoChunks(Buffer.from(cleanBase64, "base64"), 55)
        : null;

    let transcript = "";
    if (wavChunks && wavChunks.length > 1) {
      onProgress?.(`Mentranskrip ${wavChunks.length} bagian audio secara paralel...`);
      let doneCount = 0;
      const chunkResults = await Promise.all(
        wavChunks.map(async (chunk, idx) => {
          const chunkPrompt = [
            `Ini adalah bagian ${idx + 1}/${wavChunks.length} dari audio berbahasa Indonesia (rentang waktu asli ${formatMmSs(chunk.startSec)} sampai ${formatMmSs(chunk.endSec)}).`,
            "Transkripsikan seluruh ucapan di bagian ini secara akurat kata demi kata (pertahankan istilah Islami/Arab/Inggris dengan ejaan Latin rapi).",
            "Berikan tanda waktu per kalimat relatif ke audio penuh jika memungkinkan dalam format [MM:SS] teks.",
            noteLine,
          ]
            .filter(Boolean)
            .join("\n");

          const inter = await ttsAi.interactions.create({
            model: "gemini-3.5-transcribe",
            input: [
              {
                type: "audio",
                data: chunk.base64,
                mime_type: "audio/wav",
              },
              {
                type: "text",
                text: chunkPrompt,
              },
            ],
            store: false,
          });
          doneCount += 1;
          onProgress?.(`Transkrip selesai ${doneCount}/${wavChunks.length} bagian...`);
          const text = (inter.output_text || "").trim();
          return text
            ? `[BAGIAN ${idx + 1}: ${chunk.startSec.toFixed(1)}s - ${chunk.endSec.toFixed(1)}s]\n${text}`
            : "";
        })
      );
      transcript = chunkResults.filter(Boolean).join("\n\n").trim();
    } else {
      onProgress?.("Mentranskrip suara dari audio...");
      const transcribePrompt = [
        "Transkripsikan seluruh isi audio berbahasa Indonesia ini secara akurat kata demi kata (pertahankan istilah Islami/Arab/Inggris dengan ejaan Latin yang benar dan rapi).",
        "Sertakan tanda waktu perkiraan per kalimat atau jeda napas dengan format [MM:SS - MM:SS] teks.",
        noteLine,
      ]
        .filter(Boolean)
        .join("\n");

      const transcribeInteraction = await ttsAi.interactions.create({
        model: "gemini-3.5-transcribe",
        input: [
          {
            type: "audio",
            data: cleanBase64,
            mime_type: safeMime,
          },
          {
            type: "text",
            text: transcribePrompt,
          },
        ],
        store: false,
      });
      transcript = (transcribeInteraction.output_text || "").trim();
    }

    if (!transcript) {
      const err = new Error(
        "Suara tidak terdeteksi pada audio ini. Pastikan audio mengandung ucapan yang jelas."
      ) as Error & { statusCode?: number };
      err.statusCode = 422;
      throw err;
    }

    // Step 2: Fast structured scene segmentation + SEO via gemini-helium with thinking_level: "low"
    onProgress?.("Merapikan transkrip & membagi scene otomatis...");

    const segmentSystem = [
      "Kamu adalah sutradara storyboard video pendek berbahasa Indonesia untuk Galore Motion.",
      "Tugasmu: memecah transkrip audio asli (dakwah, podcast, kajian, atau voiceover) menjadi daftar scene animasi yang rapi.",
      "ATURAN WAJIB:",
      "1. Field `narasi` tiap scene WAJIB menggunakan kalimat ASLI dari transkrip secara berurutan tanpa memotong kata penting, tanpa menambah kalimat baru, dan tanpa menghapus isi audio.",
      "2. `startSec` dan `endSec` harus monotonik, berurutan rapat mulai dari 0 sampai tepat durasi total audio (" +
        totalDur.toFixed(2) +
        " detik), dan selaras dengan tanda waktu serta proporsi jumlah kata di transkrip.",
      "3. " + paceRule + " Target sekitar " + approxScenes + " scene (boleh ±2 scene agar potongan tepat di akhir kalimat).",
      "4. `headline` singkat 2-5 kata yang memikat.",
      "5. `visualAction` berupa 1 kalimat ringkas konkret metafora visual 2D/3D (tanpa mata, hidung, mulut).",
      "6. `emphasis` adalah 1 kata kunci terpenting dari `narasi` scene tersebut.",
      "7. " + charNote,
    ].join("\n");

    const segmentPrompt = [
      `Total durasi audio: ${totalDur.toFixed(2)} detik`,
      `Tujuan/kategori: ${goal}`,
      styleName ? `Gaya visual: ${styleName} (${styleTagline || ""})` : "",
      noteLine,
      "",
      "TRANSKRIP AUDIO (dengan tanda waktu):",
      transcript,
    ]
      .filter(Boolean)
      .join("\n");

    const segmentInteraction = await ai.interactions.create({
      model: "gemini-helium",
      system_instruction: segmentSystem,
      input: segmentPrompt,
      generation_config: { thinking_level: "low" },
      store: false,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            suggestedTitle: { type: "string" },
            seo: {
              type: "object",
              properties: {
                title: { type: "string" },
                description: { type: "string" },
                short: { type: "string" },
                tags: { type: "array", items: { type: "string" } },
                hashtags: { type: "array", items: { type: "string" } },
              },
              required: ["title", "description", "short", "tags", "hashtags"],
            },
            scenes: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  startSec: { type: "number" },
                  endSec: { type: "number" },
                  headline: { type: "string" },
                  narasi: { type: "string" },
                  emphasis: { type: "string" },
                  visualAction: { type: "string" },
                  camera: {
                    type: "string",
                    enum: ["push", "pull", "pan-left", "pan-right", "tilt-up", "tilt-down", "orbit", "crash", "handheld"],
                  },
                  motionPreset: {
                    type: "string",
                    enum: ["kinetic_type", "flowchart", "stat_counter", "split_compare", "checklist", "quote_callout", "chat_bubble"],
                  },
                  illustration2d: {
                    type: "string",
                    enum: [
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
                    ],
                  },
                  sceneMood: { type: "string", enum: ["paper", "dusk", "night"] },
                  statValue: { type: "string" },
                  statLabel: { type: "string" },
                  bullets: { type: "array", items: { type: "string" } },
                },
                required: [
                  "startSec",
                  "endSec",
                  "headline",
                  "narasi",
                  "emphasis",
                  "visualAction",
                  "camera",
                  "motionPreset",
                  "illustration2d",
                  "sceneMood",
                ],
              },
            },
          },
          required: ["suggestedTitle", "seo", "scenes"],
        },
      },
    });

    const parsed = safeParseModelJson<{
      suggestedTitle?: string;
      seo?: {
        title?: string;
        description?: string;
        short?: string;
        tags?: string[];
        hashtags?: string[];
      };
      scenes?: Array<Record<string, unknown>>;
    }>(segmentInteraction.output_text || "{}");

    const rawScenes = Array.isArray(parsed.scenes) ? parsed.scenes : [];
    if (rawScenes.length === 0) {
      const err = new Error(
        "Transkrip berhasil dibuat, tetapi gagal membagi menjadi scene. Coba ulangi proses."
      ) as Error & { statusCode?: number };
      err.statusCode = 422;
      throw err;
    }

    const cleaned = rawScenes.slice(0, 60).map((item, idx) => ({
      rawStart: Number(item?.startSec),
      rawEnd: Number(item?.endSec),
      headline: String(item?.headline || `Scene ${idx + 1}`).trim().slice(0, 80),
      narasi: String(item?.narasi || "").trim(),
      emphasis: String(item?.emphasis || "").trim().slice(0, 32),
      visualAction: String(item?.visualAction || "").trim(),
      camera: String(item?.camera || "push"),
      motionPreset: String(item?.motionPreset || "kinetic_type"),
      illustration2d: String(item?.illustration2d || "auto"),
      sceneMood:
        item?.sceneMood === "paper" || item?.sceneMood === "dusk" || item?.sceneMood === "night"
          ? item.sceneMood
          : "paper",
      statValue: String(item?.statValue || "").trim().slice(0, 20),
      statLabel: String(item?.statLabel || "").trim().slice(0, 48),
      bullets: Array.isArray(item?.bullets)
        ? item.bullets.map((b) => String(b).trim()).filter(Boolean).slice(0, 4)
        : [],
    }));

    const weights = cleaned.map((sc) =>
      Math.max(3, sc.narasi.split(/\s+/).filter(Boolean).length)
    );
    const totalWeight = weights.reduce((a, b) => a + b, 0) || cleaned.length;
    const hasValidTimestamps = cleaned.every(
      (sc, idx) =>
        Number.isFinite(sc.rawStart) &&
        Number.isFinite(sc.rawEnd) &&
        sc.rawEnd > sc.rawStart + 0.3 &&
        (idx === 0 || sc.rawStart >= cleaned[idx - 1].rawStart - 0.1)
    );

    let cursor = 0;
    const normalizedScenes = cleaned.map((sc, idx) => {
      const isLast = idx === cleaned.length - 1;
      const startSec = cursor;
      let endSec: number;

      if (hasValidTimestamps) {
        const remainingCount = cleaned.length - 1 - idx;
        const maxAllowedEnd = totalDur - remainingCount * 1.2;
        endSec = isLast
          ? totalDur
          : Math.max(startSec + 1.2, Math.min(maxAllowedEnd, sc.rawEnd));
      } else {
        const share = (weights[idx] / totalWeight) * totalDur;
        endSec = isLast ? totalDur : Math.min(totalDur, startSec + share);
      }

      cursor = endSec;
      return {
        startSec: Math.round(startSec * 100) / 100,
        endSec: Math.round(endSec * 100) / 100,
        headline: sc.headline,
        narasi: sc.narasi,
        emphasis: sc.emphasis,
        visualAction: sc.visualAction,
        camera: sc.camera,
        motionPreset: sc.motionPreset,
        illustration2d: sc.illustration2d,
        sceneMood: sc.sceneMood,
        statValue: sc.statValue,
        statLabel: sc.statLabel,
        bullets: sc.bullets,
      };
    });

    return {
      suggestedTitle: String(parsed.suggestedTitle || "").trim().slice(0, 64),
      transcript,
      seo: {
        title: String(parsed.seo?.title || "").trim().slice(0, 75),
        description: String(parsed.seo?.description || "").trim(),
        short: String(parsed.seo?.short || "").trim().slice(0, 160),
        tags: Array.isArray(parsed.seo?.tags)
          ? parsed.seo.tags.map((t) => String(t).trim()).filter(Boolean).slice(0, 12)
          : [],
        hashtags: Array.isArray(parsed.seo?.hashtags)
          ? parsed.seo.hashtags.map((t) => String(t).trim()).filter(Boolean).slice(0, 10)
          : [],
      },
      scenes: normalizedScenes,
    };
  }

  app.post("/api/gemini/transcribe/start", (req: Request, res: Response) => {
    try {
      const validated = validateTranscribeRequest(req, res);
      if (!validated) return;

      pruneOldTranscribeJobs();
      const jobId = `tr-${Date.now()}-${crypto.randomBytes(4).toString("hex")}`;
      const job: TranscribeJobState = {
        id: jobId,
        status: "running",
        progressText: "Menyiapkan transkrip audio...",
        createdAt: Date.now(),
      };
      transcribeJobs.set(jobId, job);

      void runTranscribeAudioExecution(validated, (label) => {
        job.progressText = label;
      })
        .then((result) => {
          job.status = "done";
          job.progressText = "Selesai";
          job.result = result;
        })
        .catch((err) => {
          const customStatus = (err as Error & { statusCode?: number })?.statusCode;
          const formatted = formatGeminiError(err);
          job.status = "error";
          job.error = formatted.message;
          job.errorStatus = customStatus || formatted.status;
        });

      res.json({ jobId, status: "running", progressText: job.progressText });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.get("/api/gemini/transcribe-job/:jobId", (req: Request, res: Response) => {
    const jobId = String(req.params.jobId || "").trim();
    const job = transcribeJobs.get(jobId);
    if (!job) {
      res.status(404).json({ error: "Proses transkrip tidak ditemukan atau sudah kedaluwarsa. Silakan ulangi." });
      return;
    }
    res.json({
      id: job.id,
      status: job.status,
      progressText: job.progressText,
      ...(job.status === "done" && job.result ? { result: job.result } : {}),
      ...(job.status === "error"
        ? { error: job.error || "Gagal mentranskrip audio.", errorStatus: job.errorStatus }
        : {}),
    });
  });

  app.post("/api/gemini/transcribe", async (req: Request, res: Response) => {
    try {
      const validated = validateTranscribeRequest(req, res);
      if (!validated) return;
      const result = await runTranscribeAudioExecution(validated);
      res.json(result);
    } catch (err) {
      const customStatus = (err as Error & { statusCode?: number })?.statusCode;
      const formatted = formatGeminiError(err);
      res.status(customStatus || formatted.status).json({ error: formatted.message });
    }
  });

  // 1c. Lightweight 1-call visual direction & SEO for user-uploaded .SRT/.VTT scenes (no audio upload, no transcription quota!)
  app.post("/api/gemini/direct-srt", async (req: Request, res: Response) => {
    try {
      const {
        scenes: rawScenes,
        totalDur = 30,
        goal = "Motivasi & Refleksi",
        styleName = "",
        styleTagline = "",
        characterMode = "none",
        characterName = "",
        contextNote = "",
      } = req.body ?? {};

      if (!Array.isArray(rawScenes) || rawScenes.length === 0 || rawScenes.length > 100) {
        res.status(400).json({ error: "Daftar scene .SRT tidak valid (maksimal 100 scene)." });
        return;
      }

      const items = rawScenes.map((s: Record<string, unknown>, i: number) => ({
        idx: i + 1,
        dur: Math.max(0.5, Number(s?.durationSec) || 4),
        narasi: String(s?.narasi || "").trim().slice(0, 400),
      }));

      const charNote =
        characterMode === "preset" && characterName
          ? `Gunakan karakter faceless aktif "${characterName}" dalam arahan visualAction.`
          : characterMode === "auto"
            ? "Boleh memakai metafora benda atau figur siluet faceless tanpa wajah."
            : "Gunakan metafora benda nyata & ilustrasi 2D (tanpa wajah manusia).";

      const noteLine =
        typeof contextNote === "string" && contextNote.trim()
          ? `Konteks tambahan dari kreator: ${contextNote.trim().slice(0, 280)}`
          : "";

      const lockedSummary = items
        .map((it) => `#${it.idx} (${it.dur.toFixed(1)}s): ${it.narasi || "(jeda)"}`)
        .join("\n");

      const dirSystem = [
        "Kamu adalah sutradara storyboard video pendek berbahasa Indonesia untuk Galore Motion.",
        `Pengguna sudah mengunggah audio + file subtitle .SRT yang sudah dibagi menjadi tepat ${items.length} scene.`,
        `Tugasmu: buatkan headline, emphasis, arahan visualAction, pilihan kamera/preset/ilustrasi, dan SEO untuk SETIAP scene (#1 sampai #${items.length}).`,
        "ATURAN WAJIB:",
        `1. Kembalikan TEPAT ${items.length} item di array scenes sesuai sceneNumber 1..${items.length}.`,
        "2. `headline` singkat 2-5 kata yang memikat.",
        "3. `visualAction` berupa 1 kalimat ringkas konkret metafora visual 2D/3D (tanpa mata, hidung, mulut).",
        "4. `emphasis` adalah 1 kata kunci terpenting dari teks scene tersebut.",
        "5. " + charNote,
      ].join("\n");

      const dirPrompt = [
        `Total durasi audio: ${Number(totalDur || 30).toFixed(1)} detik`,
        `Tujuan/kategori: ${String(goal || "Motivasi & Refleksi")}`,
        styleName ? `Gaya visual: ${String(styleName)} (${String(styleTagline || "")})` : "",
        noteLine,
        "",
        "DAFTAR SCENE .SRT (TEKS SUDAH TERKUNCI, JANGAN DIUBAH):",
        lockedSummary,
      ]
        .filter(Boolean)
        .join("\n");

      const dirInteraction = await ai.interactions.create({
        model: "gemini-helium",
        system_instruction: dirSystem,
        input: dirPrompt,
        generation_config: { thinking_level: "low" },
        store: false,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              suggestedTitle: { type: "string" },
              seo: {
                type: "object",
                properties: {
                  title: { type: "string" },
                  description: { type: "string" },
                  short: { type: "string" },
                  tags: { type: "array", items: { type: "string" } },
                  hashtags: { type: "array", items: { type: "string" } },
                },
                required: ["title", "description", "short", "tags", "hashtags"],
              },
              scenes: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    sceneNumber: { type: "integer" },
                    headline: { type: "string" },
                    emphasis: { type: "string" },
                    visualAction: { type: "string" },
                    camera: {
                      type: "string",
                      enum: ["push", "pull", "pan-left", "pan-right", "tilt-up", "tilt-down", "orbit", "crash", "handheld"],
                    },
                    motionPreset: {
                      type: "string",
                      enum: ["kinetic_type", "flowchart", "stat_counter", "split_compare", "checklist", "quote_callout", "chat_bubble"],
                    },
                    illustration2d: {
                      type: "string",
                      enum: [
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
                      ],
                    },
                    sceneMood: { type: "string", enum: ["paper", "dusk", "night"] },
                    statValue: { type: "string" },
                    statLabel: { type: "string" },
                    bullets: { type: "array", items: { type: "string" } },
                  },
                  required: [
                    "sceneNumber",
                    "headline",
                    "emphasis",
                    "visualAction",
                    "camera",
                    "motionPreset",
                    "illustration2d",
                    "sceneMood",
                  ],
                },
              },
            },
            required: ["suggestedTitle", "seo", "scenes"],
          },
        },
      });

      const parsed = safeParseModelJson<{
        suggestedTitle?: string;
        seo?: {
          title?: string;
          description?: string;
          short?: string;
          tags?: string[];
          hashtags?: string[];
        };
        scenes?: Array<Record<string, unknown>>;
      }>(dirInteraction.output_text || "{}");

      res.json({
        suggestedTitle: String(parsed.suggestedTitle || "").trim().slice(0, 64),
        seo: parsed.seo
          ? {
              title: String(parsed.seo.title || "").trim().slice(0, 75),
              description: String(parsed.seo.description || "").trim(),
              short: String(parsed.seo.short || "").trim().slice(0, 160),
              tags: Array.isArray(parsed.seo.tags)
                ? parsed.seo.tags.map((t) => String(t).trim()).filter(Boolean).slice(0, 12)
                : [],
              hashtags: Array.isArray(parsed.seo.hashtags)
                ? parsed.seo.hashtags.map((t) => String(t).trim()).filter(Boolean).slice(0, 10)
                : [],
            }
          : undefined,
        scenes: Array.isArray(parsed.scenes) ? parsed.scenes : [],
      });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 2. Generate category-aware scene-by-scene conversational script & SEO metadata
  app.post("/api/gemini/script", async (req: Request, res: Response) => {
    try {
      const {
        topic,
        ideaTitle,
        ideaHook,
        ideaOutline,
        ideaVisualStyle = "",
        goal,
        durationPreset = "50 dtk",
        closingNote = "",
        sceneCount = 12,
        photoCount = 0,
        aspectRatio = "9:16",
        styleId = "",
        styleName = "",
        styleTagline = "",
        characterMode = "none",
        characterName = "",
        characterDescription = "",
      } = req.body ?? {};
      if (!topic && !ideaTitle) {
        res.status(400).json({ error: "Topik atau ide video diperlukan untuk menyusun naskah." });
        return;
      }

      const isArtDirectorStyle = styleId === "art_director";
      const clampedScenes = Math.max(3, Math.min(150, Number(sceneCount) || 12));
      const BATCH_SIZE = 25;
      const moods = ["paper", "dusk", "night"];
      const allRawScenes: Record<string, unknown>[] = [];
      let extractedSeo: Record<string, unknown> | null = null;
      let extractedArtDirector: Record<string, unknown> | null = null;
      const totalBatches = Math.ceil(clampedScenes / BATCH_SIZE);

      for (let b = 0; b < totalBatches; b++) {
        const startNumber = b * BATCH_SIZE + 1;
        const batchCount = Math.min(BATCH_SIZE, clampedScenes - b * BATCH_SIZE);
        const endNumber = startNumber + batchCount - 1;
        const isFirstBatch = b === 0;
        const isLastBatch = b === totalBatches - 1;

        const prevTail = allRawScenes
          .slice(-2)
          .map(
            (s, k) =>
              `Scene ${startNumber - (allRawScenes.slice(-2).length - k)}: [${String(s.headline || "")}] "${String(s.narasi || "")}"`
          )
          .join("\n");

        const batchContinuation =
          totalBatches > 1
            ? (isFirstBatch
                ? "Mulai dari Hook (Scene 1) dan Lock-in (Scene 2) agar penonton langsung terpancing menyimak."
                : `Lanjutkan monolog secara mulus tepat setelah scene sebelumnya (JANGAN mengulang hook):\n${prevTail}`) +
              (isLastBatch
                ? `\nDi scene terakhir bagian ini (${endNumber}), berikan penutup yang menyatu dengan ajakan kreator.`
                : `\nJangan tulis penutup CTA dulu karena video masih berlanjut hingga scene ${clampedScenes}.`)
            : "";

        const { systemInstruction, promptBody } = buildCategoryScriptInstructions({
          goal: typeof goal === "string" ? goal : "Motivasi & Refleksi",
          topic: typeof topic === "string" ? topic : "",
          ideaTitle: typeof ideaTitle === "string" ? ideaTitle : "",
          ideaHook: typeof ideaHook === "string" ? ideaHook : "",
          ideaOutline: typeof ideaOutline === "string" ? ideaOutline : "",
          ideaVisualStyle: typeof ideaVisualStyle === "string" ? ideaVisualStyle : "",
          durationPreset: typeof durationPreset === "string" ? durationPreset : "50 dtk",
          sceneCount: batchCount,
          closingNote: isLastBatch && typeof closingNote === "string" ? closingNote : "",
          photoCount: Number(photoCount) || 0,
          aspectRatio: typeof aspectRatio === "string" ? aspectRatio : "9:16",
          styleName: typeof styleName === "string" ? styleName : "",
          styleTagline: typeof styleTagline === "string" ? styleTagline : "",
          isArtDirectorStyle: isArtDirectorStyle && isFirstBatch,
          includeSeo: isLastBatch,
          batchLabel: totalBatches > 1 ? `${b + 1}/${totalBatches} (Scene ${startNumber}-${endNumber} dari ${clampedScenes})` : "",
          characterMode:
            characterMode === "auto" || characterMode === "preset" ? characterMode : "none",
          characterName: typeof characterName === "string" ? characterName : "",
          characterDescription: typeof characterDescription === "string" ? characterDescription : "",
        });

        const sceneSchemaProperties = {
          id: { type: Type.STRING },
          headline: { type: Type.STRING },
          speakerName: { type: Type.STRING },
          speakerVoice: { type: Type.STRING },
          narasi: { type: Type.STRING },
          emphasis: { type: Type.STRING },
          camera: { type: Type.STRING },
          visualAction: { type: Type.STRING },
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
        };

        const sceneRequired = [
          "id",
          "headline",
          "speakerName",
          "speakerVoice",
          "narasi",
          "emphasis",
          "camera",
          "visualAction",
          "visualCue",
          "motionPreset",
          "illustration2d",
          "sceneMood",
          "statValue",
          "statLabel",
          "bullets",
          "photoIndex",
          "durationSec",
        ];

        const requiredTopFields: string[] = ["scenes"];
        if (isLastBatch) requiredTopFields.push("seo");
        if (isArtDirectorStyle && isFirstBatch) requiredTopFields.push("artDirectorStyle");

        const response = await generateTextWithRetry({
          contents: batchContinuation ? `${promptBody}\n\n## Konteks Sambungan Batch\n${batchContinuation}` : promptBody,
          config: {
            systemInstruction,
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                ...(isArtDirectorStyle && isFirstBatch
                  ? {
                      artDirectorStyle: {
                        type: Type.OBJECT,
                        properties: {
                          name: { type: Type.STRING },
                          description: { type: Type.STRING },
                          palette: { type: Type.ARRAY, items: { type: Type.STRING } },
                          isDark: { type: Type.BOOLEAN },
                        },
                        required: ["name", "description", "palette", "isDark"],
                      },
                    }
                  : {}),
                ...(isLastBatch
                  ? {
                      seo: {
                        type: Type.OBJECT,
                        properties: {
                          title: { type: Type.STRING },
                          description: { type: Type.STRING },
                          short: { type: Type.STRING },
                          tags: { type: Type.ARRAY, items: { type: Type.STRING } },
                          hashtags: { type: Type.ARRAY, items: { type: Type.STRING } },
                        },
                        required: ["title", "description", "short", "tags", "hashtags"],
                      },
                    }
                  : {}),
                scenes: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: sceneSchemaProperties,
                    required: sceneRequired,
                  },
                },
              },
              required: requiredTopFields,
            },
          },
        });

        const parsed = safeParseModelJson<{
          scenes?: Record<string, unknown>[];
          seo?: Record<string, unknown>;
          artDirectorStyle?: Record<string, unknown>;
        }>(response.text);
        if (Array.isArray(parsed.scenes)) {
          allRawScenes.push(...parsed.scenes.slice(0, batchCount));
        }
        if (parsed.seo && typeof parsed.seo === "object") {
          extractedSeo = parsed.seo;
        }
        if (parsed.artDirectorStyle && typeof parsed.artDirectorStyle === "object") {
          extractedArtDirector = parsed.artDirectorStyle;
        }
      }

      const validCameras = new Set([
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
      const fallbackCameraCycle = [
        "push",
        "pan-right",
        "pull",
        "tilt-up",
        "crash",
        "pan-left",
        "orbit",
        "tilt-down",
      ];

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
        const emphasis = String(s.emphasis || "").trim();
        const visualAction = String(s.visualAction || "").trim();
        const rawCamera = String(s.camera || "").toLowerCase().trim();
        const camera = validCameras.has(rawCamera) && rawCamera !== "auto"
          ? rawCamera
          : fallbackCameraCycle[idx % fallbackCameraCycle.length];
        return {
          ...s,
          id: `sc-${Date.now()}-${idx + 1}`,
          headline,
          emphasis,
          camera,
          visualAction,
          visualCue: isTechCue ? "" : rawCue,
          sceneMood,
          durationSec,
          bullets:
            preset === "split_compare" && bullets.length < 2
              ? [bullets[0] || "Cara lama yang ribet", headline || "Solusi lebih praktis"]
              : bullets,
        };
      });

      const seo =
        extractedSeo
          ? {
              title: String(extractedSeo.title || "").trim(),
              description: String(extractedSeo.description || "").trim(),
              short: String(extractedSeo.short || "").trim(),
              tags: Array.isArray(extractedSeo.tags)
                ? extractedSeo.tags.map((t) => String(t).trim()).filter(Boolean)
                : [],
              hashtags: Array.isArray(extractedSeo.hashtags)
                ? extractedSeo.hashtags.map((h) => String(h).trim()).filter(Boolean)
                : [],
            }
          : undefined;

      const artDirectorStyle =
        extractedArtDirector && String(extractedArtDirector.name || "").trim()
          ? {
              name: String(extractedArtDirector.name).trim(),
              description: String(extractedArtDirector.description || "").trim(),
              palette: Array.isArray(extractedArtDirector.palette)
                ? extractedArtDirector.palette.map((c) => String(c).trim()).filter(Boolean).slice(0, 4)
                : ["#0f172a", "#38bdf8", "#10b981"],
              isDark: Boolean(extractedArtDirector.isDark),
            }
          : undefined;

      res.json({
        scenes,
        ...(seo && (seo.title || seo.short) ? { seo } : {}),
        ...(artDirectorStyle ? { artDirectorStyle } : {}),
      });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 2a-info. Query motion @advanced AI status (DataByte + Token AI tiers)
  app.get("/api/ai/motion-engines", (_req: Request, res: Response) => {
    const databyteConfigured = Boolean(process.env.DATABYTE_API_KEY?.trim());
    const stdCfg = resolveMotionTierConfig("standard");
    const highCfg = resolveMotionTierConfig("high");
    res.json({
      databyteConfigured,
      tokenCostPerScene: stdCfg.tokenCostPerScene,
      claudeTokenCostPerScene: stdCfg.tokenCostPerScene,
      tiers: {
        standard: {
          label: stdCfg.label,
          tokenCostPerScene: stdCfg.tokenCostPerScene,
          modelConfigured: Boolean(stdCfg.model),
        },
        high: {
          label: highCfg.label,
          tokenCostPerScene: highCfg.tokenCostPerScene,
          modelConfigured: Boolean(highCfg.model),
        },
      },
    });
  });

  // 2a-databyte. List available models from DataByte for the configured or provided key
  app.get("/api/databyte/models", async (req: Request, res: Response) => {
    const databyteKey = extractDataByteKey(req);
    if (!databyteKey) {
      res.json({ configured: false, models: [], error: "Kunci API DataByte belum dipasang." });
      return;
    }
    const baseUrl = getNormalizedDataByteBaseUrl();
    const forceRefresh = req.query.refresh === "1";
    const result = await fetchAvailableDataByteModels(baseUrl, databyteKey, forceRefresh);
    res.json({
      configured: true,
      baseUrl,
      models: result.models,
      defaultModel: (process.env.DATABYTE_MODEL || "").trim(),
      ...(result.error ? { error: result.error } : {}),
    });
  });

  type MotionJobStatus = "running" | "done" | "error";
  interface MotionJobState {
    id: string;
    status: MotionJobStatus;
    progressText: string;
    receivedChars: number;
    result?: Record<string, unknown>;
    error?: string;
    errorStatus?: number;
    createdAt: number;
  }
  const motionJobs = new Map<string, MotionJobState>();

  function pruneOldMotionJobs() {
    const cutoff = Date.now() - 30 * 60 * 1000;
    for (const [id, job] of motionJobs.entries()) {
      if (job.createdAt < cutoff) {
        motionJobs.delete(id);
      }
    }
  }

  async function runDrawBatchExecution(
    body: any,
    databyteKey: string,
    verifiedEmail: string,
    onProgress?: (progressText: string, receivedChars: number) => void
  ) {
    const {
      project,
      activeStyle,
      sceneStartIndex = 0,
      batchSize = 3,
      revisionInstruction = "",
      qualityTier = "standard",
    } = body ?? {};
    const tierCfg = resolveMotionTierConfig(qualityTier);
    const scenes = Array.isArray(project?.scenes) ? project.scenes : [];
    const startIdx = Math.max(0, Math.min(scenes.length - 1, Number(sceneStartIndex) || 0));
    const count = Math.max(1, Math.min(6, Number(batchSize) || 3));
    const actualSceneCount = Math.max(1, Math.min(count, scenes.length - startIdx));
    const requiredTokens = actualSceneCount * tierCfg.tokenCostPerScene;

    const promptOpts = {
      project,
      activeStyle,
      sceneStartIndex: startIdx,
      batchSize: count,
      revisionInstruction: typeof revisionInstruction === "string" ? revisionInstruction : "",
    };

    const systemInst =
      tierCfg.tier === "high"
        ? "Kamu adalah motion designer senior & creative coder HTML5 Canvas 2D. Tulis kode JavaScript murni berkualitas studio di dalam satu blok ```js sesuai format // ===== SCENE N ===== dan // @advanced. Buat komposisi berlapis, gerak halus, dan detail visual kaya namun tetap rapi tanpa komentar panjang. Jangan pakai API browser atau Math.random()."
        : "Kamu adalah motion designer senior & creative coder HTML5 Canvas 2D. Tulis kode JavaScript murni berkualitas studio di dalam satu blok ```js sesuai format // ===== SCENE N ===== dan // @advanced. Tulis kode yang ringkas, rapi, efisien, tanpa komentar panjang agar cepat selesai dan tidak terpotong. Jangan pakai API browser atau Math.random().";

    const sceneLabel =
      actualSceneCount === 1
        ? `Scene ${startIdx + 1}`
        : `Scene ${startIdx + 1}–${startIdx + actualSceneCount}`;

    const generateCodeBatch = async (fullPrompt: string, phaseLabel: string) => {
      const response = await generateTextWithRetry(
        {
          contents: fullPrompt,
          config: { systemInstruction: systemInst },
        },
        undefined,
        databyteKey,
        "databyte",
        (chars) => {
          onProgress?.(`${phaseLabel} ${sceneLabel} (${tierCfg.label})... (${(chars / 1024).toFixed(1)} KB)`, chars);
        },
        tierCfg.model
      );
      return response.text || "";
    };

    onProgress?.(`Mengirim ${sceneLabel} (${tierCfg.label}) ke AI...`, 0);
    const initialFullPrompt = buildBatchScenePrompt(promptOpts);
    const rawText = await generateCodeBatch(initialFullPrompt, "Menganimasikan");
    let parsedItems;
    try {
      parsedItems = parseBatchSceneJsResponse(rawText, scenes, startIdx, count);
    } catch (parseErr) {
      const fixOpts = {
        errorMessage: parseErr instanceof Error ? parseErr.message : "Kode animasi JS belum valid.",
        pastedText: rawText,
        project,
        activeStyle,
        sceneStartIndex: startIdx,
        batchSize: count,
      };
      const fixFullPrompt = buildBatchSceneFixPrompt(fixOpts);
      const retryText = await generateCodeBatch(fixFullPrompt, "Menyempurnakan");
      parsedItems = parseBatchSceneJsResponse(retryText, scenes, startIdx, count);
    }

    const deducted = deductTokensFromWallet(
      verifiedEmail,
      requiredTokens,
      `Animasi otomatis ${tierCfg.label} (${actualSceneCount} scene)`
    );
    return {
      results: parsedItems,
      engine: "databyte",
      qualityTier: tierCfg.tier,
      tokensUsed: requiredTokens,
      tokenBalance: deducted.balance,
    };
  }

  async function runDraw2dExecution(
    body: any,
    databyteKey: string,
    verifiedEmail: string,
    onProgress?: (progressText: string, receivedChars: number) => void
  ) {
    const {
      project,
      activeStyle,
      headline = "",
      narasi = "",
      visualAction = "",
      emphasis = "",
      camera = "auto",
      sceneIndex = 0,
      styleName = "Sobekan Kertas",
      durationSec = 4,
      revisionInstruction = "",
      qualityTier = "standard",
    } = body ?? {};

    const tierCfg = resolveMotionTierConfig(qualityTier);
    const requiredTokens = tierCfg.tokenCostPerScene;
    const baseSystemInst =
      tierCfg.tier === "high"
        ? "Kamu adalah motion designer senior & creative coder HTML5 Canvas 2D. Tulis kode JavaScript murni berkualitas studio di dalam satu blok ```js sesuai format // ===== SCENE N ===== dan // @advanced. Buat komposisi berlapis, gerak halus, dan detail visual kaya namun tetap rapi tanpa komentar panjang. Jangan pakai API browser atau Math.random()."
        : "Kamu adalah motion designer senior & creative coder HTML5 Canvas 2D. Tulis kode JavaScript murni berkualitas studio di dalam satu blok ```js sesuai format // ===== SCENE N ===== dan // @advanced. Tulis kode yang ringkas, rapi, efisien, tanpa komentar panjang agar cepat selesai dan tidak terpotong. Jangan pakai API browser atau Math.random().";

    const generateSingleCode = async (fullPrompt: string, label: string) => {
      const response = await generateTextWithRetry(
        {
          contents: fullPrompt,
          config: { systemInstruction: baseSystemInst },
        },
        undefined,
        databyteKey,
        "databyte",
        (chars) => {
          onProgress?.(`${label} (${tierCfg.label})... (${(chars / 1024).toFixed(1)} KB)`, chars);
        },
        tierCfg.model
      );
      return response.text || "";
    };

    if (project && Array.isArray(project.scenes) && project.scenes.length > 0) {
      const idx = Math.max(0, Math.min(project.scenes.length - 1, Number(sceneIndex) || 0));
      const promptOpts = {
        project,
        activeStyle,
        sceneStartIndex: idx,
        batchSize: 1,
        revisionInstruction: typeof revisionInstruction === "string" ? revisionInstruction : "",
      };
      onProgress?.(`Merevisi Scene ${idx + 1} (${tierCfg.label})...`, 0);
      const initialFull = buildBatchScenePrompt(promptOpts);
      const rawText = await generateSingleCode(initialFull, `Merevisi Scene ${idx + 1}`);
      let parsed;
      try {
        parsed = parseBatchSceneJsResponse(rawText, project.scenes, idx, 1);
      } catch (parseErr) {
        const fixOpts = {
          errorMessage: parseErr instanceof Error ? parseErr.message : "Kode animasi JS belum valid.",
          pastedText: rawText,
          project,
          activeStyle,
          sceneStartIndex: idx,
          batchSize: 1,
        };
        const fixFull = buildBatchSceneFixPrompt(fixOpts);
        const retryText = await generateSingleCode(fixFull, `Menyempurnakan Scene ${idx + 1}`);
        parsed = parseBatchSceneJsResponse(retryText, project.scenes, idx, 1);
      }
      const item = parsed[0];
      const deducted = deductTokensFromWallet(
        verifiedEmail,
        requiredTokens,
        `Revisi / Animasi ${tierCfg.label} Scene ${idx + 1}`
      );
      return {
        code: item.code,
        sfxCues: item.sfxCues,
        engine: "databyte",
        qualityTier: tierCfg.tier,
        tokensUsed: requiredTokens,
        tokenBalance: deducted.balance,
      };
    }

    const cleanNarasi = String(narasi || "").trim().slice(0, 400);
    const cleanHeadline = String(headline || "").trim().slice(0, 120);
    const cleanVisualAction = String(visualAction || "").trim().slice(0, 260);
    const cleanEmphasis = String(emphasis || "").trim().slice(0, 50);
    const cleanCamera = String(camera || "auto").trim().slice(0, 30);

    const syntheticProject = {
      styleId: "sobekan",
      brandAccentOverride: "",
      aspectRatio: "9:16" as const,
      subtitleStyle: "kapsul_melayang" as const,
      scenes: [
        {
          id: `sc-single-${Date.now()}`,
          headline: cleanHeadline,
          narasi: cleanNarasi,
          visualAction: cleanVisualAction || cleanHeadline,
          emphasis: cleanEmphasis,
          camera: cleanCamera as "auto",
          visualCue: "",
          motionPreset: "kinetic_type" as const,
          statValue: "",
          statLabel: "",
          bullets: [],
          photoIndex: -1,
          durationSec: Math.max(2, Math.min(12, Number(durationSec) || 4)),
        },
      ],
    };

    const syntheticStyle = {
      id: "custom",
      name: String(styleName || "Galore Studio"),
      tagline: "Motion graphics modern berlapis",
      bgColor: "#F3EBD8",
      surfaceColor: "#FFFFFF",
      inkColor: "#1E293B",
      mutedColor: "#64748B",
      accentColor: "#E07A3F",
      secondaryColor: "#2D4468",
      pattern: "paper_grain" as const,
      strokeStyle: "cutout_shadow" as const,
      isDark: false,
    };

    const synthOpts = {
      project: syntheticProject,
      activeStyle: syntheticStyle,
      sceneStartIndex: 0,
      batchSize: 1,
      revisionInstruction: typeof revisionInstruction === "string" ? revisionInstruction : "",
    };
    onProgress?.("Menggambar Scene 2D...", 0);
    const synthFull = buildBatchScenePrompt(synthOpts);
    const rawOut = await generateSingleCode(synthFull, "Menggambar Scene 2D");

    const fenceMatch = rawOut.match(/```(?:javascript|js|ts)?\s*([\s\S]*?)```/i);
    const rawCode = (fenceMatch ? fenceMatch[1] : rawOut).replace(/^\s*\/\/\s*=+\s*SCENE\s+\d+\s*=*\s*$/gim, "").trim();
    const validated = validateSceneJsBlock(rawCode);
    if (!validated) {
      const err = new Error("Kode animasi 2D belum valid secara sintaks. Silakan klik Gambar 2D AI lagi.") as Error & { statusCode?: number };
      err.statusCode = 422;
      throw err;
    }
    const sfxCues = extractSfxCuesFromSceneCode(validated, Number(durationSec) || 4);

    const deducted = deductTokensFromWallet(
      verifiedEmail,
      requiredTokens,
      `Animasi ${tierCfg.label} (${cleanHeadline || "Scene"})`
    );
    return {
      code: validated,
      sfxCues,
      engine: "databyte",
      qualityTier: tierCfg.tier,
      tokensUsed: requiredTokens,
      tokenBalance: deducted.balance,
    };
  }

  async function validateBatchMotionRequest(req: Request, res: Response) {
    const scenes = Array.isArray(req.body?.project?.scenes) ? req.body.project.scenes : [];
    if (scenes.length === 0) {
      res.status(400).json({ error: "Daftar scene belum tersedia." });
      return null;
    }
    const databyteKey = extractDataByteKey(req);
    if (!databyteKey) {
      res.status(400).json({
        error: "Kunci API DataByte (DATABYTE_API_KEY) belum dikonfigurasi di file .env server.",
      });
      return null;
    }
    const tierCfg = resolveMotionTierConfig(req.body?.qualityTier);
    const startIdx = Math.max(0, Math.min(scenes.length - 1, Number(req.body?.sceneStartIndex) || 0));
    const count = Math.max(1, Math.min(6, Number(req.body?.batchSize) || 3));
    const actualSceneCount = Math.max(1, Math.min(count, scenes.length - startIdx));
    const requiredTokens = actualSceneCount * tierCfg.tokenCostPerScene;

    const verifiedEmail = await resolveVerifiedUserEmail(req);
    if (!verifiedEmail) {
      res.status(401).json({
        error:
          "Generate animasi otomatis @advanced khusus pengguna yang memiliki Token AI. Silakan masuk akun terlebih dahulu.",
        code: "AUTH_REQUIRED",
      });
      return null;
    }
    const wallet = syncTokenOrdersForEmail(verifiedEmail);
    if (wallet.balance < requiredTokens) {
      res.status(402).json({
        error: `Generate ${actualSceneCount} scene (${tierCfg.label}) membutuhkan ${requiredTokens.toLocaleString("id-ID")} Token AI (${tierCfg.tokenCostPerScene} token/scene), saldo kamu ${wallet.balance.toLocaleString("id-ID")} token. Silakan isi Token AI terlebih dahulu.`,
        code: "TOKEN_REQUIRED",
        requiredTokens,
        balance: wallet.balance,
      });
      return null;
    }
    return { databyteKey, verifiedEmail, startIdx, actualSceneCount, tierCfg };
  }

  async function validateSingleMotionRequest(req: Request, res: Response) {
    const project = req.body?.project;
    if (!project || !Array.isArray(project.scenes) || project.scenes.length === 0) {
      const cleanNarasi = String(req.body?.narasi || "").trim();
      const cleanHeadline = String(req.body?.headline || "").trim();
      if (!cleanNarasi && !cleanHeadline) {
        res.status(400).json({ error: "Isi judul atau narasi scene terlebih dahulu." });
        return null;
      }
    }
    const databyteKey = extractDataByteKey(req);
    if (!databyteKey) {
      res.status(400).json({
        error: "Kunci API DataByte (DATABYTE_API_KEY) belum dikonfigurasi di file .env server.",
      });
      return null;
    }
    const tierCfg = resolveMotionTierConfig(req.body?.qualityTier);
    const requiredTokens = tierCfg.tokenCostPerScene;
    const verifiedEmail = await resolveVerifiedUserEmail(req);
    if (!verifiedEmail) {
      res.status(401).json({
        error:
          "Animasi @advanced khusus pengguna yang memiliki Token AI. Silakan masuk akun terlebih dahulu.",
        code: "AUTH_REQUIRED",
      });
      return null;
    }
    const wallet = syncTokenOrdersForEmail(verifiedEmail);
    if (wallet.balance < requiredTokens) {
      res.status(402).json({
        error: `Generate / revisi 1 scene (${tierCfg.label}) membutuhkan ${requiredTokens.toLocaleString("id-ID")} Token AI, saldo kamu ${wallet.balance.toLocaleString("id-ID")} token. Silakan isi Token AI terlebih dahulu.`,
        code: "TOKEN_REQUIRED",
        requiredTokens,
        balance: wallet.balance,
      });
      return null;
    }
    return { databyteKey, verifiedEmail, tierCfg };
  }

  // 2b. Batch Generate Full @advanced 2D Canvas Scenes (sync + async start/poll to avoid 524 gateway timeout)
  app.post("/api/gemini/draw-batch/start", async (req: Request, res: Response) => {
    try {
      const ctx = await validateBatchMotionRequest(req, res);
      if (!ctx) return;

      pruneOldMotionJobs();
      const jobId = `job-${Date.now()}-${crypto.randomBytes(4).toString("hex")}`;
      const job: MotionJobState = {
        id: jobId,
        status: "running",
        progressText: "Memulai proses animasi...",
        receivedChars: 0,
        createdAt: Date.now(),
      };
      motionJobs.set(jobId, job);

      const reqBodySnapshot = req.body;
      void runDrawBatchExecution(reqBodySnapshot, ctx.databyteKey, ctx.verifiedEmail, (progressText, receivedChars) => {
        job.progressText = progressText;
        job.receivedChars = receivedChars;
      })
        .then((result) => {
          job.status = "done";
          job.result = result;
        })
        .catch((err) => {
          const formatted = formatGeminiError(err, false);
          job.status = "error";
          job.error = formatted.message;
          job.errorStatus = formatted.status;
        });

      res.json({ jobId, status: "running" });
    } catch (err) {
      const formatted = formatGeminiError(err, false);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post("/api/gemini/draw-batch", async (req: Request, res: Response) => {
    try {
      const ctx = await validateBatchMotionRequest(req, res);
      if (!ctx) return;
      const result = await runDrawBatchExecution(req.body, ctx.databyteKey, ctx.verifiedEmail);
      res.json(result);
    } catch (err) {
      const formatted = formatGeminiError(err, false);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 2c. Generate / Revise Single Scene Animated 2D Canvas Code (@advanced)
  app.post("/api/gemini/draw-2d/start", async (req: Request, res: Response) => {
    try {
      const ctx = await validateSingleMotionRequest(req, res);
      if (!ctx) return;

      pruneOldMotionJobs();
      const jobId = `job-${Date.now()}-${crypto.randomBytes(4).toString("hex")}`;
      const job: MotionJobState = {
        id: jobId,
        status: "running",
        progressText: "Memulai revisi scene...",
        receivedChars: 0,
        createdAt: Date.now(),
      };
      motionJobs.set(jobId, job);

      const reqBodySnapshot = req.body;
      void runDraw2dExecution(reqBodySnapshot, ctx.databyteKey, ctx.verifiedEmail, (progressText, receivedChars) => {
        job.progressText = progressText;
        job.receivedChars = receivedChars;
      })
        .then((result) => {
          job.status = "done";
          job.result = result;
        })
        .catch((err) => {
          const customStatus = (err as Error & { statusCode?: number })?.statusCode;
          const formatted = formatGeminiError(err, false);
          job.status = "error";
          job.error = formatted.message;
          job.errorStatus = customStatus || formatted.status;
        });

      res.json({ jobId, status: "running" });
    } catch (err) {
      const formatted = formatGeminiError(err, false);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post("/api/gemini/draw-2d", async (req: Request, res: Response) => {
    try {
      const ctx = await validateSingleMotionRequest(req, res);
      if (!ctx) return;
      const result = await runDraw2dExecution(req.body, ctx.databyteKey, ctx.verifiedEmail);
      res.json(result);
    } catch (err) {
      const customStatus = (err as Error & { statusCode?: number })?.statusCode;
      const formatted = formatGeminiError(err, false);
      res.status(customStatus || formatted.status).json({ error: formatted.message });
    }
  });

  app.get("/api/gemini/draw-job/:jobId", (req: Request, res: Response) => {
    const jobId = String(req.params.jobId || "").trim();
    const job = motionJobs.get(jobId);
    if (!job) {
      res.status(404).json({ error: "Pekerjaan animasi tidak ditemukan atau sudah kedaluwarsa. Silakan coba lagi." });
      return;
    }
    res.json({
      id: job.id,
      status: job.status,
      progressText: job.progressText,
      receivedChars: job.receivedChars,
      ...(job.status === "done" && job.result ? { result: job.result } : {}),
      ...(job.status === "error" ? { error: job.error || "Gagal membuat animasi.", errorStatus: job.errorStatus } : {}),
    });
  });

  // 2c. List available ElevenLabs voices from server ELEVENLABS_API_KEY
  app.get("/api/elevenlabs/voices", async (req: Request, res: Response) => {
    res.setHeader("Cache-Control", "no-store");
    try {
      const refresh = req.query.refresh === "1";
      const result = await fetchElevenLabsVoicesFromServer(refresh);
      res.json(result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Gagal memuat daftar suara ElevenLabs.";
      res.status(502).json({
        configured: Boolean(process.env.ELEVENLABS_API_KEY?.trim()),
        voices: [],
        source: "unconfigured",
        error: msg,
      });
    }
  });

  // 3. Generate Indonesian Narrator Speech (Cache + Gemini TTS + Chatterbox Indonesia + ElevenLabs + Free Fallback)
  app.post("/api/gemini/tts", async (req: Request, res: Response) => {
    try {
      const {
        text,
        voiceName = "Kore",
        speakingStyle = "Clear, warm, natural Indonesian narrator",
        ttsMode = "auto",
        chatterboxPreset = "default",
        referenceAudioDataUrl = "",
        elevenLabsApiKey = "",
        elevenLabsVoiceId = "",
      } = req.body ?? {};
      if (!text || typeof text !== "string" || !text.trim()) {
        res.status(400).json({ error: "Teks narasi tidak boleh kosong." });
        return;
      }

      const trimmedText = text.trim();
      const validVoices = [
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
      const chosenVoice = validVoices.includes(voiceName) ? voiceName : "Kore";
      const normalizedMode =
        ttsMode === "elevenlabs"
          ? "elevenlabs"
          : ttsMode === "chatterbox"
            ? "chatterbox"
            : ttsMode === "edge" || ttsMode === "free"
              ? "free"
              : "auto";
      const cleanPreset = typeof chatterboxPreset === "string" ? chatterboxPreset : "default";
      const hasReferenceSample =
        typeof referenceAudioDataUrl === "string" && referenceAudioDataUrl.startsWith("data:");
      const refSig = hasReferenceSample
        ? crypto.createHash("sha1").update(referenceAudioDataUrl).digest("hex").slice(0, 16)
        : "";

      const resolvedElevenVoiceId =
        (typeof elevenLabsVoiceId === "string" && elevenLabsVoiceId.trim()) ||
        process.env.ELEVENLABS_VOICE_ID?.trim() ||
        ELEVENLABS_FALLBACK_INDO_VOICE_ID;

      // Check exact cache first for non-ElevenLabs engines (0 quota consumed)
      const exactKey = getTtsCacheKey(
        normalizedMode,
        chosenVoice,
        speakingStyle,
        trimmedText,
        normalizedMode === "chatterbox"
          ? `${cleanPreset}:${refSig}`
          : normalizedMode === "elevenlabs"
            ? `el:${resolvedElevenVoiceId}`
            : ""
      );
      const cachedExact = TTS_CACHE.get(exactKey);
      if (
        normalizedMode !== "elevenlabs" &&
        cachedExact &&
        (normalizedMode !== "chatterbox" || cachedExact.engine === normalizedMode)
      ) {
        res.json({
          audioBase64: cachedExact.audioBase64,
          mimeType: cachedExact.mimeType,
          engine: cachedExact.engine,
          cached: true,
          fallbackUsed: false,
        });
        return;
      }

      // ElevenLabs Pro mode (strictly gated to verified users with Token AI balance)
      if (normalizedMode === "elevenlabs") {
        const verifiedEmail = await resolveVerifiedUserEmail(req);
        if (!verifiedEmail) {
          res.status(401).json({
            error:
              "Suara ElevenLabs Pro khusus pengguna dengan Token AI. Silakan masuk akun atau aktifkan Member terlebih dahulu.",
            code: "AUTH_REQUIRED",
          });
          return;
        }

        const wallet = syncTokenOrdersForEmail(verifiedEmail);
        const elevenCost = Math.max(10, Math.ceil(trimmedText.length / 10));

        // Cached audio still requires an active positive token balance, but costs 0 extra tokens to replay
        if (cachedExact && cachedExact.engine === "elevenlabs") {
          if (wallet.balance <= 0) {
            res.status(402).json({
              error:
                "Suara ElevenLabs Pro khusus pemilik Token AI. Saldo token Anda 0. Silakan isi Token AI terlebih dahulu.",
              code: "TOKEN_REQUIRED",
              requiredTokens: elevenCost,
              balance: wallet.balance,
            });
            return;
          }
          res.json({
            audioBase64: cachedExact.audioBase64,
            mimeType: cachedExact.mimeType,
            engine: cachedExact.engine,
            cached: true,
            fallbackUsed: false,
            tokensUsed: 0,
            tokenBalance: wallet.balance,
          });
          return;
        }

        if (wallet.balance < elevenCost) {
          res.status(402).json({
            error: `Suara ElevenLabs Pro khusus pemilik Token AI. Butuh ${elevenCost} token, saldo kamu saat ini ${wallet.balance.toLocaleString("id-ID")} token. Silakan isi Token AI terlebih dahulu.`,
            code: "TOKEN_REQUIRED",
            requiredTokens: elevenCost,
            balance: wallet.balance,
          });
          return;
        }

        try {
          const resolvedApiKey = (
            (typeof elevenLabsApiKey === "string" ? elevenLabsApiKey : "") ||
            process.env.ELEVENLABS_API_KEY ||
            ""
          ).trim();
          const elRes = await synthesizeElevenLabsTts({
            text: trimmedText,
            apiKey: resolvedApiKey,
            voiceId: resolvedElevenVoiceId,
            speakingStyle,
          });
          const entry: CachedTtsEntry = { ...elRes, engine: "elevenlabs" };
          setTtsCache(exactKey, entry);

          const snippet = trimmedText.slice(0, 34) + (trimmedText.length > 34 ? "..." : "");
          const deducted = deductTokensFromWallet(
            verifiedEmail,
            elevenCost,
            `Suara ElevenLabs Pro (${snippet})`
          );

          res.json({
            ...elRes,
            engine: "elevenlabs",
            cached: false,
            fallbackUsed: false,
            tokensUsed: elevenCost,
            tokenBalance: deducted.balance,
          });
          return;
        } catch (elErr) {
          const elErrMsg = elErr instanceof Error ? elErr.message : String(elErr);
          res.status(400).json({ error: elErrMsg });
          return;
        }
      }

      // Chatterbox Indonesia mode (unlimited open-source Indonesian + zero-shot voice cloning)
      if (normalizedMode === "chatterbox") {
        try {
          const cbRes = await synthesizeChatterboxIndonesianTts({
            text: trimmedText,
            speakingStyle,
            chatterboxPreset: cleanPreset,
            referenceAudioDataUrl: hasReferenceSample ? referenceAudioDataUrl : undefined,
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
          const cbErrMsg = cbErr instanceof Error ? cbErr.message : String(cbErr);
          const { baseUrl, isGradio } = getChatterboxServerConfig();
          console.warn("Chatterbox Indonesia gagal:", cbErrMsg);

          // CRITICAL: When user provided a voice sample to clone, NEVER silently fall back to Edge TTS
          // or cache Edge TTS under Chatterbox's key. Allow client browser Gradio fallback when applicable.
          if (hasReferenceSample) {
            res.status(503).json({
              error: cbErrMsg,
              code: "CHATTERBOX_CLONE_FAILED",
              canTryBrowserGradio: isGradio,
              gradioBaseUrl: isGradio ? baseUrl : undefined,
            });
            return;
          }

          const freeRes = await synthesizeFreeIndonesianTts(trimmedText, speakingStyle);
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
        const hasExpressionCue = /\((?:mendesah|tertawa|berbisik|sedih|batuk|marah|ngos-ngosan|jeda)\)/i.test(trimmedText);
        const effectiveStyle = hasExpressionCue
          ? `${speakingStyle}. Perform any parenthetical cues like (mendesah), (tertawa), (berbisik), (sedih), (batuk), (marah) naturally as vocal acting without reading the parentheses aloud.`
          : speakingStyle;
        const response = await Promise.race([
          generateTtsWithRetry({
            contents: [
              {
                role: "user",
                parts: [
                  {
                    text: trimmedText,
                    speechMetadata: {
                      style: effectiveStyle,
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
Pilih pattern dari: "washi_sobekan", "modern_3d_soft", "popart_sunburst", "paper_grain", "dot_grid", "blueprint_grid", "retro_horizon", "hud_scan", "neon_tubes", "pixel_dither_lab", "mixed_media_collage", "isometric_edu_3d", "blocky_story_3d", "whiteboard_marker", "terminal_crt", "red_string_board", "chat_bubble_pov", "risograph_indie", "classified_archive", "lowpoly_origami", "clean_minimal", "brutalist_grid", "glass_aurora", "chalkboard_dust", "comic_halftone", "editorial_lines", "watercolor_wash", "pixel_arcade", "cel_speedlines", "ukiyoe_scroll", "wayang_siluet", "vintage_film", "crayon_pastel", "paper_lightbox", "notebook_sketch", "docu_noir".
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
        provider: "fintar",
        configured: gatewayCfg.configured,
        sandbox: gatewayCfg.sandbox,
        channels,
      },
    });
  });

  // 5b. User Feedback & Feature Suggestions
  app.post("/api/feedback", (req: Request, res: Response) => {
    const body = req.body ?? {};
    const rawCategory = String(body.category || "saran").trim().toLowerCase();
    const category =
      rawCategory === "bug" || rawCategory === "lainnya" ? rawCategory : "saran";
    const message = String(body.message || "").trim().slice(0, 1200);
    const email = String(body.email || "").trim().toLowerCase().slice(0, 160);
    const name = String(body.name || "Kreator").trim().slice(0, 80);

    if (message.length < 5) {
      res.status(400).json({ error: "Tulis masukan atau saran minimal 5 karakter." });
      return;
    }

    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      const feedbackFile = path.join(DATA_DIR, "feedback.json");
      let list: unknown[] = [];
      if (fs.existsSync(feedbackFile)) {
        try {
          const parsed = JSON.parse(fs.readFileSync(feedbackFile, "utf8"));
          if (Array.isArray(parsed)) list = parsed;
        } catch {
          list = [];
        }
      }
      list.unshift({
        id: `fb-${Date.now()}-${crypto.randomBytes(2).toString("hex")}`,
        category,
        message,
        email,
        name,
        createdAt: Date.now(),
      });
      if (list.length > 500) list = list.slice(0, 500);
      const tmp = `${feedbackFile}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(list, null, 2), "utf8");
      fs.renameSync(tmp, feedbackFile);
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: "Gagal menyimpan masukan. Silakan coba lagi." });
    }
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
      rawPlanId === "yearly" ||
      rawPlanId === "credit_10" ||
      rawPlanId === "credit_20" ||
      rawPlanId === "token_1500" ||
      rawPlanId === "token_3700" ||
      rawPlanId === "token_8250" ||
      rawPlanId === "token_17250" ||
      rawPlanId === "token_35000"
        ? (rawPlanId as StoredPlanId)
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
    const tokensGranted = "tokens" in selectedPlan ? selectedPlan.tokens : undefined;
    const gatewayCfg = getGatewayRuntimeConfig();

    const rawRefCode = normalizeAffiliateCode(String(req.body?.referralCode || ""));
    const affiliates = readAffiliates();
    const matchedAffiliate = rawRefCode && affiliates[rawRefCode] ? affiliates[rawRefCode] : null;

    let commissionRate: number | undefined;
    let commissionAmount: number | undefined;
    let validReferralCode: string | undefined;

    if (matchedAffiliate) {
      const comm = calculateAffiliateCommission(selectedPlan.id, selectedPlan.price);
      commissionRate = comm.rate;
      commissionAmount = comm.amount;
      validReferralCode = matchedAffiliate.code;
      matchedAffiliate.totalOrders = (matchedAffiliate.totalOrders || 0) + 1;
      writeAffiliates(affiliates);
    }

    if (!gatewayCfg.configured) {
      res.status(503).json({
        error: "Pembayaran otomatis Fintar belum aktif di server (FINTAR_API_KEY belum diatur). Pembayaran manual sudah dinonaktifkan.",
      });
      return;
    }

    const effectiveChannel =
      paymentChannel && paymentChannel !== "MANUAL" ? paymentChannel : "ALL";

    try {
      const invoice = await createGatewayInvoice({
        orderCode,
        fullName,
        email,
        whatsapp,
        planId: selectedPlan.id,
        planName: selectedPlan.name,
        amount: selectedPlan.price,
        channelCode: effectiveChannel,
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
        ...(tokensGranted ? { tokensGranted, tokensRemaining: tokensGranted } : {}),
        ...(validReferralCode ? { referralCode: validReferralCode, commissionRate, commissionAmount, commissionCredited: false } : {}),
        ...invoice,
      };

      orders.unshift(newOrder);
      writeOrders(orders);
      res.json({ order: toPublicOrderSummary(newOrder) });
      return;
    } catch (gwErr) {
      console.warn("[RegisterOrder] Fintar invoice creation failed:", gwErr);
      const errMsg = gwErr instanceof Error ? gwErr.message : "Gagal membuat tagihan otomatis Fintar.";
      res.status(502).json({
        error: `Gagal membuat tagihan otomatis Fintar: ${errMsg}`,
      });
      return;
    }
  });

  // 7. Submit Payment Confirmation (/konfirmasi) — disabled, Fintar automated checkout only
  app.post("/api/membership/confirm", (_req: Request, res: Response) => {
    res.status(410).json({
      error: "Pembayaran manual telah dinonaktifkan. Silakan lakukan pembayaran otomatis melalui Fintar pada menu Paket Member atau Isi Token.",
    });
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

    const wallet = syncTokenOrdersForEmail(found.email);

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
        tokensRemaining: wallet.balance,
        ...(typeof found.tokensGranted === "number"
          ? { tokensGranted: found.tokensGranted }
          : {}),
      },
    });
  });

  // 9a-bis. Read Server Token AI Wallet Balance & History for an Email
  app.get("/api/tokens/balance", async (req: Request, res: Response) => {
    const verifiedEmail = await resolveVerifiedUserEmail(req);
    const queryEmail = normalizeEmailKey(String(req.query.email || ""));
    const targetEmail = verifiedEmail || queryEmail;
    if (!targetEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(targetEmail)) {
      res.json({ email: "", balance: 0, history: [] });
      return;
    }
    const wallet = syncTokenOrdersForEmail(targetEmail);
    res.json({
      email: wallet.email,
      balance: wallet.balance,
      history: wallet.history,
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
    if (order.gatewayProvider !== "duitku" && order.gatewayProvider !== "tripay" && order.gatewayProvider !== "fintar") return order;

    const cfg = getGatewayRuntimeConfig();
    if (!cfg.configured || cfg.provider !== order.gatewayProvider) return order;

    const now = Date.now();
    const lastCheck = gatewayPollCooldown.get(order.orderCode) || 0;
    if (now - lastCheck < 3000) return order;
    gatewayPollCooldown.set(order.orderCode, now);

    try {
      if (order.gatewayProvider === "fintar" && order.gatewayReference) {
        const resp = await fetch(`${cfg.fintarBaseUrl}/transactions/${encodeURIComponent(order.gatewayReference)}`, {
          headers: {
            Authorization: `Bearer ${cfg.fintarApiKey}`,
            Accept: "application/json",
          },
          signal: AbortSignal.timeout(7000),
        });
        const json = (await resp.json()) as {
          status?: string;
          amount?: number;
          payment_method?: string;
          data?: { status?: string; amount?: number; amount_received?: number; payment_method?: string };
        };
        const tx = json.data && typeof json.data === "object" ? json.data : json;
        const txStatus = String(tx.status || "").trim().toUpperCase();
        if (resp.ok && (txStatus === "PAID" || txStatus === "SUCCEEDED" || txStatus === "SUCCESS" || txStatus === "SETTLED")) {
          const paidAmt = Number((tx as { amount_received?: number }).amount_received ?? tx.amount ?? order.exactAmount);
          const orders = readOrders();
          const idx = orders.findIndex((o) => o.orderCode === order.orderCode);
          if (idx !== -1 && orders[idx].status !== "active") {
            orders[idx] = {
              ...orders[idx],
              status: "active",
              activatedAt: orders[idx].activatedAt || now,
              confirmedAt: orders[idx].confirmedAt || now,
              memberPass: orders[idx].memberPass || `GLM-PRO-${crypto.randomBytes(3).toString("hex").toUpperCase()}`,
              paymentMethod: `Fintar ${tx.payment_method || orders[idx].gatewayMethod || "Otomatis"}`,
              amountPaid: paidAmt,
              rejectionReason: undefined,
            };
            writeOrders(orders);
            syncTokenOrdersForEmail(orders[idx].email);
            syncAffiliateCommissionForOrder(orders[idx]);
            return orders[idx];
          }
        }
      }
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
              syncTokenOrdersForEmail(orders[idx].email);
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
              syncTokenOrdersForEmail(orders[idx].email);
              syncAffiliateCommissionForOrder(orders[idx]);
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

  // 9f. Fintar Webhook Callback (Fintar-Signature-V1 t=...,v1=... & legacy Fintar-Signature HMAC-SHA256)
  const handleFintarWebhook = (req: Request, res: Response) => {
    const cfg = getGatewayRuntimeConfig();
    const webhookSecret = cfg.fintarWebhookSecret;
    const rawBodyBuf = (req as Request & { rawBody?: Buffer }).rawBody;
    const rawPayload = rawBodyBuf ? rawBodyBuf.toString("utf8") : JSON.stringify(req.body ?? {});

    const sigV1Header = String(req.header("fintar-signature-v1") || "").trim();
    const sigLegacyHeader = String(
      req.header("fintar-signature") || req.header("x-fintar-signature") || req.header("x-callback-signature") || ""
    ).trim();

    if (webhookSecret) {
      const headerToVerify = sigV1Header || sigLegacyHeader;
      if (!headerToVerify) {
        res.status(401).json({ success: false, message: "Missing Fintar signature header" });
        return;
      }

      if (headerToVerify.includes("t=") && headerToVerify.includes("v1=")) {
        const parts = headerToVerify.split(",").map((p) => p.trim());
        const tPart = parts.find((p) => p.startsWith("t="));
        const v1Parts = parts.filter((p) => p.startsWith("v1=")).map((p) => p.slice(3).trim().toLowerCase());
        const timestampSec = tPart ? Number(tPart.slice(2).trim()) : NaN;
        const nowSec = Math.floor(Date.now() / 1000);

        if (!Number.isFinite(timestampSec) || Math.abs(nowSec - timestampSec) > 300 || v1Parts.length === 0) {
          res.status(403).json({ success: false, message: "Invalid or expired Fintar signature timestamp" });
          return;
        }

        const expectedSig = crypto
          .createHmac("sha256", webhookSecret)
          .update(`${timestampSec}.${rawPayload}`)
          .digest("hex")
          .toLowerCase();

        const matched = v1Parts.some((v1) => timingSafeEqualsText(expectedSig, v1));
        if (!matched) {
          res.status(403).json({ success: false, message: "Invalid Fintar V1 signature" });
          return;
        }
      } else {
        const computedLegacy = crypto
          .createHmac("sha256", webhookSecret)
          .update(rawPayload)
          .digest("hex")
          .toLowerCase();
        if (!timingSafeEqualsText(computedLegacy, headerToVerify.toLowerCase())) {
          res.status(403).json({ success: false, message: "Invalid Fintar signature" });
          return;
        }
      }
    }

    const body = (req.body ?? {}) as {
      id?: string;
      type?: string;
      event?: string;
      reference?: string;
      external_id?: string;
      merchant_ref?: string;
      status?: string;
      amount?: number;
      total_amount?: number;
      amount_received?: number;
      payment_method?: string;
      data?: {
        id?: string;
        reference?: string;
        external_id?: string;
        merchant_ref?: string;
        status?: string;
        amount?: number;
        total_amount?: number;
        amount_received?: number;
        payment_method?: string;
      };
    };

    const eventType = String(body.type || body.event || "").trim().toLowerCase();
    const data = body.data && typeof body.data === "object" ? body.data : body;
    const merchantRef = String(data.external_id || data.merchant_ref || body.external_id || body.merchant_ref || "")
      .trim()
      .toUpperCase();
    const gatewayRef = String(data.id || data.reference || body.reference || "").trim();
    const paymentStatus = String(data.status || body.status || "").trim().toUpperCase();

    const orders = readOrders();
    const idx = orders.findIndex(
      (o) =>
        (merchantRef && o.orderCode.toUpperCase() === merchantRef) ||
        (gatewayRef && o.gatewayReference === gatewayRef)
    );

    if (idx === -1) {
      res.status(404).json({ success: false, message: "Order tidak ditemukan" });
      return;
    }

    const order = orders[idx];
    const isPaid =
      eventType === "payment.paid" ||
      paymentStatus === "PAID" ||
      paymentStatus === "SUCCEEDED" ||
      paymentStatus === "SUCCESS" ||
      paymentStatus === "SETTLED";

    if (isPaid) {
      const paidTotal = Number(data.amount_received ?? data.total_amount ?? data.amount ?? 0);
      if (order.status !== "active") {
        const now = Date.now();
        orders[idx] = {
          ...order,
          status: "active",
          activatedAt: order.activatedAt || now,
          confirmedAt: order.confirmedAt || now,
          memberPass: order.memberPass || `GLM-PRO-${crypto.randomBytes(3).toString("hex").toUpperCase()}`,
          paymentMethod: `Fintar ${String(data.payment_method || order.gatewayMethod || "Otomatis")}`,
          amountPaid: paidTotal || order.exactAmount,
          rejectionReason: undefined,
        };
        writeOrders(orders);
        syncTokenOrdersForEmail(orders[idx].email);
        syncAffiliateCommissionForOrder(orders[idx]);
      }
    }

    res.json({ received: true, success: true });
  };
  app.post("/api/webhooks/fintar", handleFintarWebhook);
  app.post("/api/membership/webhook/fintar", handleFintarWebhook);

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
        syncTokenOrdersForEmail(orders[idx].email);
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
        syncTokenOrdersForEmail(orders[idx].email);
        syncAffiliateCommissionForOrder(orders[idx]);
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
    syncTokenOrdersForEmail(orders[idx].email);
    syncAffiliateCommissionForOrder(orders[idx]);
    res.json({ order: orders[idx] });
  });

  app.post("/api/admin/tokens/grant", (req: Request, res: Response) => {
    if (!requireAdminKey(req, res)) return;
    const email = normalizeEmailKey(String(req.body?.email || ""));
    const amount = Math.round(Number(req.body?.amount));
    const note = String(req.body?.note || "Bonus Token AI dari Admin").trim().slice(0, 120);
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: "Masukkan email akun yang valid." });
      return;
    }
    if (!Number.isFinite(amount) || amount < 1 || amount > 1_000_000) {
      res.status(400).json({ error: "Jumlah token harus antara 1 sampai 1.000.000." });
      return;
    }
    const wallet = creditTokensToWallet(email, amount, note || "Bonus Token AI dari Admin");
    res.json({
      ok: true,
      email: wallet.email,
      balance: wallet.balance,
      history: wallet.history,
    });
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

  // --- NATIVE AFFILIATE SYSTEM ENDPOINTS ---
  // 1. Register / Update Affiliate Account
  app.post("/api/affiliate/register", (req: Request, res: Response) => {
    const body = req.body ?? {};
    const fullName = String(body.fullName || "").trim();
    const email = normalizeEmailKey(String(body.email || ""));
    const whatsapp = String(body.whatsapp || "").replace(/[^\d+]/g, "").trim();
    const preferredCode = normalizeAffiliateCode(String(body.preferredCode || ""));
    const payoutMethod = String(body.payoutMethod || "").trim().slice(0, 180);

    if (fullName.length < 2 || fullName.length > 80) {
      res.status(400).json({ error: "Nama lengkap minimal 2 karakter." });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: "Format email tidak valid." });
      return;
    }
    if (whatsapp.length < 9 || whatsapp.length > 18) {
      res.status(400).json({ error: "Nomor WhatsApp harus 9–18 digit." });
      return;
    }
    if (preferredCode.length < 3 || preferredCode.length > 24) {
      res.status(400).json({ error: "Kode referral harus 3–24 karakter huruf/angka tanpa spasi." });
      return;
    }
    if (!payoutMethod || payoutMethod.length < 4) {
      res.status(400).json({ error: "Isi nama bank / e-wallet dan nomor rekening untuk transfer komisi." });
      return;
    }

    const affiliates = readAffiliates();
    const existingWithCode = affiliates[preferredCode];
    if (existingWithCode && existingWithCode.email !== email) {
      res.status(400).json({
        error: `Kode referral "${preferredCode}" sudah dipakai orang lain. Silakan pilih kode lain.`,
      });
      return;
    }

    // Check if this email already registered under an old code
    let activeCode = preferredCode;
    for (const [codeKey, aff] of Object.entries(affiliates)) {
      if (aff.email === email && codeKey !== preferredCode) {
        delete affiliates[codeKey];
        break;
      }
    }

    const existingAff = affiliates[activeCode];
    const affiliate: StoredAffiliate = existingAff
      ? {
          ...existingAff,
          fullName,
          email,
          whatsapp,
          payoutMethod,
        }
      : {
          code: activeCode,
          fullName,
          email,
          whatsapp,
          payoutMethod,
          createdAt: Date.now(),
          totalClicks: 0,
          totalOrders: 0,
          balance: 0,
          totalEarnings: 0,
          totalWithdrawn: 0,
          sales: [],
          payouts: [],
        };

    affiliates[activeCode] = affiliate;
    writeAffiliates(affiliates);

    const baseUrl = resolvePublicAppBaseUrl(req);
    res.json({
      ok: true,
      affiliate,
      affiliateUrl: `${baseUrl}/?ref=${affiliate.code}`,
    });
  });

  // 2. Lookup Affiliate by Email or Referral Code
  app.get("/api/affiliate/lookup", (req: Request, res: Response) => {
    const email = normalizeEmailKey(String(req.query.email || ""));
    const code = normalizeAffiliateCode(String(req.query.code || ""));
    const affiliates = readAffiliates();

    let found: StoredAffiliate | undefined;
    if (code && affiliates[code]) {
      found = affiliates[code];
    } else if (email) {
      found = Object.values(affiliates).find((a) => a.email === email);
    }

    if (!found) {
      res.status(404).json({ error: "Akun afiliasi belum ditemukan." });
      return;
    }

    const baseUrl = resolvePublicAppBaseUrl(req);
    res.json({
      affiliate: found,
      affiliateUrl: `${baseUrl}/?ref=${found.code}`,
    });
  });

  // 3. Track Affiliate Link Clicks
  app.post("/api/affiliate/click", (req: Request, res: Response) => {
    const code = normalizeAffiliateCode(String(req.body?.code || ""));
    if (!code) {
      res.json({ ok: false });
      return;
    }
    const affiliates = readAffiliates();
    if (affiliates[code]) {
      affiliates[code].totalClicks = (affiliates[code].totalClicks || 0) + 1;
      writeAffiliates(affiliates);
    }
    res.json({ ok: true });
  });

  // 4. Admin: List All Affiliates
  app.get("/api/admin/affiliates", (req: Request, res: Response) => {
    if (!requireAdminKey(req, res)) return;
    const affiliates = readAffiliates();
    const list = Object.values(affiliates).sort(
      (a, b) => (b.balance || 0) - (a.balance || 0)
    );
    res.json({ affiliates: list });
  });

  // 5. Admin: Payout Commission to Affiliate
  app.post("/api/admin/affiliates/:code/payout", (req: Request, res: Response) => {
    if (!requireAdminKey(req, res)) return;
    const code = normalizeAffiliateCode(String(req.params.code || ""));
    const amount = Math.round(Number(req.body?.amount));
    const note = String(req.body?.note || "Pencairan komisi afiliasi").trim().slice(0, 160);

    const affiliates = readAffiliates();
    const affiliate = affiliates[code];
    if (!affiliate) {
      res.status(404).json({ error: "Affiliate tidak ditemukan." });
      return;
    }

    if (!Number.isFinite(amount) || amount < 1000) {
      res.status(400).json({ error: "Nominal pencairan minimal Rp1.000." });
      return;
    }

    if (amount > affiliate.balance) {
      res.status(400).json({
        error: `Saldo komisi saat ini Rp${affiliate.balance.toLocaleString("id-ID")}. Tidak bisa mencairkan melebihi saldo.`,
      });
      return;
    }

    affiliate.balance = Math.max(0, affiliate.balance - amount);
    affiliate.totalWithdrawn = (affiliate.totalWithdrawn || 0) + amount;
    if (!Array.isArray(affiliate.payouts)) affiliate.payouts = [];
    affiliate.payouts.unshift({
      id: `pay-${Date.now()}-${crypto.randomBytes(2).toString("hex")}`,
      amount,
      paidAt: Date.now(),
      note,
    });

    writeAffiliates(affiliates);
    res.json({ ok: true, affiliate });
  });

  // Public lightweight traffic tracker (no raw IP or PII stored; bots ignored)
  app.post("/api/analytics/track", (req: Request, res: Response) => {
    const userAgent = String(req.header("user-agent") || "").slice(0, 300);
    if (!userAgent || ANALYTICS_BOT_RE.test(userAgent)) {
      res.status(204).end();
      return;
    }

    const rawIp =
      String(req.header("cf-connecting-ip") || "").trim() ||
      String(req.header("x-forwarded-for") || "").split(",")[0].trim() ||
      String(req.ip || "unknown");
    const safeIp = rawIp.slice(0, 64);
    if (!checkAnalyticsRateLimit(safeIp)) {
      res.status(204).end();
      return;
    }

    const trackedPath = normalizeAnalyticsPath(req.body?.path);
    if (!trackedPath) {
      res.status(204).end();
      return;
    }

    const db = getAnalyticsDb();
    const dateKey = getWibDateKey(0);
    if (!db.days[dateKey]) {
      db.days[dateKey] = {
        pageviews: 0,
        uniqueVisitors: 0,
        visitorHashes: [],
        pages: {},
        referrers: {},
        devices: { mobile: 0, desktop: 0 },
      };
    }

    const day = db.days[dateKey];
    day.pageviews += 1;
    day.pages[trackedPath] = (day.pages[trackedPath] || 0) + 1;

    const reqHost = String(req.header("x-forwarded-host") || req.header("host") || "");
    const refLabel = normalizeAnalyticsReferrer(req.body?.referrer, reqHost);
    if (Object.prototype.hasOwnProperty.call(day.referrers, refLabel) || Object.keys(day.referrers).length < 40) {
      const prevCount = Object.prototype.hasOwnProperty.call(day.referrers, refLabel) ? day.referrers[refLabel] : 0;
      day.referrers[refLabel] = prevCount + 1;
    } else {
      day.referrers["Lainnya"] = (day.referrers["Lainnya"] || 0) + 1;
    }

    const isMobile = /android|iphone|ipad|ipod|mobile|opera mini|iemobile/i.test(userAgent);
    if (isMobile) {
      day.devices.mobile += 1;
    } else {
      day.devices.desktop += 1;
    }

    const visitorHash = crypto
      .createHash("sha256")
      .update(`${dateKey}|${safeIp}|${userAgent}|${db.salt}`)
      .digest("hex")
      .slice(0, 16);

    if (!Array.isArray(day.visitorHashes)) day.visitorHashes = [];
    if (!day.visitorHashes.includes(visitorHash)) {
      if (day.visitorHashes.length < 25000) {
        day.visitorHashes.push(visitorHash);
      }
      day.uniqueVisitors += 1;
    }

    db.updatedAt = Date.now();
    scheduleAnalyticsFlush();
    res.status(204).end();
  });

  // Admin: Aggregated daily web traffic analytics
  app.get("/api/admin/analytics", (req: Request, res: Response) => {
    if (!requireAdminKey(req, res)) return;
    if (analyticsFlushTimer) {
      clearTimeout(analyticsFlushTimer);
      analyticsFlushTimer = null;
      flushAnalyticsDbNow();
    }
    const db = getAnalyticsDb();
    const daily: Array<{ date: string; pageviews: number; uniqueVisitors: number }> = [];
    const pageTotals: Record<string, number> = {};
    const refTotals: Record<string, number> = {};
    let mobileTotal = 0;
    let desktopTotal = 0;
    let pv7 = 0;
    let uv7 = 0;
    let pv30 = 0;
    let uv30 = 0;

    for (let offset = -29; offset <= 0; offset += 1) {
      const dateKey = getWibDateKey(offset);
      const day = db.days[dateKey];
      const pv = day?.pageviews || 0;
      const uv = day?.uniqueVisitors || 0;
      daily.push({ date: dateKey, pageviews: pv, uniqueVisitors: uv });
      pv30 += pv;
      uv30 += uv;
      if (offset >= -6) {
        pv7 += pv;
        uv7 += uv;
      }
      if (day) {
        for (const [k, v] of Object.entries(day.pages || {})) {
          pageTotals[k] = (pageTotals[k] || 0) + (Number(v) || 0);
        }
        for (const [k, v] of Object.entries(day.referrers || {})) {
          refTotals[k] = (refTotals[k] || 0) + (Number(v) || 0);
        }
        mobileTotal += Number(day.devices?.mobile) || 0;
        desktopTotal += Number(day.devices?.desktop) || 0;
      }
    }

    let allPv = 0;
    let allUv = 0;
    for (const day of Object.values(db.days)) {
      allPv += day?.pageviews || 0;
      allUv += day?.uniqueVisitors || 0;
    }

    const toRanked = (map: Record<string, number>, limit: number) =>
      Object.entries(map)
        .map(([label, count]) => ({ label, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, limit);

    const today = daily[daily.length - 1] || { date: getWibDateKey(0), pageviews: 0, uniqueVisitors: 0 };
    const yesterday = daily[daily.length - 2] || { date: getWibDateKey(-1), pageviews: 0, uniqueVisitors: 0 };

    res.json({
      timezone: "Asia/Jakarta (WIB)",
      today,
      yesterday,
      last7Days: { pageviews: pv7, uniqueVisitors: uv7 },
      last30Days: { pageviews: pv30, uniqueVisitors: uv30 },
      allTime: { pageviews: allPv, uniqueVisitors: allUv },
      daily,
      topPages: toRanked(pageTotals, 8),
      topReferrers: toRanked(refTotals, 10),
      devices: { mobile: mobileTotal, desktop: desktopTotal },
      updatedAt: db.updatedAt,
    });
  });

  process.once("exit", () => {
    if (analyticsFlushTimer) {
      clearTimeout(analyticsFlushTimer);
      analyticsFlushTimer = null;
      flushAnalyticsDbNow();
    }
  });

  // Never let unmatched /api routes fall through to SPA HTML or search indexing
  app.use("/api", (_req: Request, res: Response) => {
    res.setHeader("X-Robots-Tag", "noindex, nofollow");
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

  // Serve Android TWA Digital Asset Links (/.well-known/assetlinks.json)
  app.get("/.well-known/assetlinks.json", (_req: Request, res: Response) => {
    const candidates = [
      path.resolve(__dirname, "public", ".well-known", "assetlinks.json"),
      path.resolve(__dirname, "dist", ".well-known", "assetlinks.json"),
    ];
    for (const filePath of candidates) {
      if (fs.existsSync(filePath)) {
        res.type("application/json").sendFile(filePath);
        return;
      }
    }
    res.status(404).json({ error: "assetlinks.json belum dipasang di public/.well-known/assetlinks.json" });
  });

  // Always serve .apk files directly as downloadable Android packages
  app.get("/*.apk", (req: Request, res: Response, next: NextFunction) => {
    const safeName = path.basename(req.path);
    const candidates = [
      path.resolve(__dirname, "public", safeName),
      path.resolve(__dirname, "dist", safeName),
    ];
    for (const filePath of candidates) {
      if (fs.existsSync(filePath)) {
        res.setHeader("Content-Type", "application/vnd.android.package-archive");
        res.download(filePath, safeName);
        return;
      }
    }
    next();
  });

  // Serve SEO discovery files explicitly with accurate Content-Type headers
  const seoStaticFiles: Array<{ route: string; filename: string; contentType: string }> = [
    { route: "/robots.txt", filename: "robots.txt", contentType: "text/plain; charset=utf-8" },
    { route: "/sitemap.xml", filename: "sitemap.xml", contentType: "application/xml; charset=utf-8" },
    { route: "/llms.txt", filename: "llms.txt", contentType: "text/plain; charset=utf-8" },
  ];
  for (const item of seoStaticFiles) {
    app.get(item.route, (_req: Request, res: Response, next: NextFunction) => {
      const candidates = [
        path.resolve(__dirname, "public", item.filename),
        path.resolve(__dirname, "dist", item.filename),
      ];
      for (const filePath of candidates) {
        if (fs.existsSync(filePath)) {
          res.setHeader("Content-Type", item.contentType);
          res.setHeader("Cache-Control", "public, max-age=3600");
          res.sendFile(filePath);
          return;
        }
      }
      next();
    });
  }

  // Prevent search engines from indexing admin or transactional routes
  app.use((req: Request, res: Response, next: NextFunction) => {
    const cleanPath = req.path.toLowerCase().replace(/\/+$/, "");
    if (cleanPath === "/admingaloremotion" || cleanPath.startsWith("/api/")) {
      res.setHeader("X-Robots-Tag", "noindex, nofollow");
    } else if (cleanPath === "/konfirmasi") {
      res.setHeader("X-Robots-Tag", "noindex, follow");
    }
    next();
  });

  const buildVerificationMetaHtml = () => {
    const sanitizeToken = (val?: string) => (val || "").trim().replace(/[^A-Za-z0-9_=-]/g, "");
    const tags: string[] = [];
    const googleToken = sanitizeToken(process.env.GOOGLE_SITE_VERIFICATION);
    const bingToken = sanitizeToken(process.env.BING_SITE_VERIFICATION);
    if (googleToken) {
      tags.push(`<meta name="google-site-verification" content="${googleToken}" />`);
    }
    if (bingToken) {
      tags.push(`<meta name="msvalidate.01" content="${bingToken}" />`);
    }
    return tags.join("\n    ");
  };

  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    const publicPath = path.resolve(__dirname, "public");
    app.use(express.static(distPath, { dotfiles: "allow", index: false }));
    if (fs.existsSync(publicPath)) {
      app.use(express.static(publicPath, { dotfiles: "allow", index: false }));
    }
    app.get("*", (_req: Request, res: Response) => {
      const indexFile = path.join(distPath, "index.html");
      try {
        const html = fs.readFileSync(indexFile, "utf8");
        const verificationTags = buildVerificationMetaHtml();
        res.setHeader("Content-Type", "text/html; charset=utf-8");
        res.send(html.replace("<!--SEO_VERIFICATION_META-->", verificationTags));
      } catch {
        res.sendFile(indexFile);
      }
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

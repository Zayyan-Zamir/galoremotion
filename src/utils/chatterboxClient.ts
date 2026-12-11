import { ChatterboxPresetId } from "../types/motion";

const DEFAULT_CHATTERBOX_GRADIO_URL = "https://abdasis-chatterbox-indonesian-grandhigh.hf.space";

function getTuning(preset: ChatterboxPresetId = "default", speakingStyle = "") {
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

function splitTextChunks(text: string, maxChars = 250): string[] {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return [];
  const sentences = clean.split(/(?<=[.!?])\s+/);
  const chunks: string[] = [];
  let current = "";
  for (const s of sentences) {
    if ((current + " " + s).trim().length <= maxChars) {
      current = (current + " " + s).trim();
    } else {
      if (current) chunks.push(current);
      if (s.length <= maxChars) {
        current = s;
      } else {
        const words = s.split(/\s+/);
        let sub = "";
        for (const w of words) {
          if ((sub + " " + w).trim().length <= maxChars) {
            sub = (sub + " " + w).trim();
          } else {
            if (sub) chunks.push(sub);
            sub = w;
          }
        }
        current = sub;
      }
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

function dataUrlToBlob(dataUrl: string): { blob: Blob; ext: string; mimeType: string } | null {
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/i);
  if (!match) return null;
  const mimeType = match[1].toLowerCase();
  const binary = atob(match[2]);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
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
  return { blob: new Blob([bytes], { type: mimeType }), ext, mimeType };
}

async function mergeAudioBlobsToWavBase64(blobs: Blob[]): Promise<string> {
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();
  try {
    const buffers: AudioBuffer[] = [];
    for (const b of blobs) {
      const ab = await b.arrayBuffer();
      buffers.push(await ctx.decodeAudioData(ab));
    }
    const sampleRate = buffers[0]?.sampleRate || 24000;
    const totalFrames = buffers.reduce((acc, buf) => acc + buf.length, 0);
    const dataSize = totalFrames * 2;
    const wavBuf = new ArrayBuffer(44 + dataSize);
    const view = new DataView(wavBuf);

    const writeStr = (off: number, str: string) => {
      for (let i = 0; i < str.length; i++) view.setUint8(off + i, str.charCodeAt(i));
    };
    writeStr(0, "RIFF");
    view.setUint32(4, 36 + dataSize, true);
    writeStr(8, "WAVE");
    writeStr(12, "fmt ");
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    writeStr(36, "data");
    view.setUint32(40, dataSize, true);

    let offset = 44;
    for (const buf of buffers) {
      const ch = buf.getChannelData(0);
      for (let i = 0; i < buf.length; i++) {
        const s = Math.max(-1, Math.min(1, ch[i] ?? 0));
        view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
        offset += 2;
      }
    }

    const bytes = new Uint8Array(wavBuf);
    let binary = "";
    const CHUNK = 0x8000;
    for (let i = 0; i < bytes.length; i += CHUNK) {
      binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
    }
    return btoa(binary);
  } finally {
    ctx.close().catch(() => {});
  }
}

export async function synthesizeChatterboxViaBrowserGradio(params: {
  text: string;
  speakingStyle: string;
  chatterboxPreset?: ChatterboxPresetId;
  referenceAudioDataUrl?: string;
  gradioBaseUrl?: string;
}): Promise<{ audioBase64: string; mimeType: string }> {
  const baseUrl = (params.gradioBaseUrl || DEFAULT_CHATTERBOX_GRADIO_URL).replace(/\/+$/, "");
  const tuning = getTuning(params.chatterboxPreset || "default", params.speakingStyle);
  const chunks = splitTextChunks(params.text.slice(0, 1800), 250);
  if (chunks.length === 0) throw new Error("Teks narasi kosong.");

  let promptFileData: Record<string, unknown> | null = null;
  if (params.referenceAudioDataUrl) {
    const parsed = dataUrlToBlob(params.referenceAudioDataUrl);
    if (!parsed) throw new Error("Format sampel suara tidak valid.");
    const form = new FormData();
    form.append("files", parsed.blob, `ref_voice.${parsed.ext}`);
    const upRes = await fetch(`${baseUrl}/gradio_api/upload`, {
      method: "POST",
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
      orig_name: `ref_voice.${parsed.ext}`,
      mime_type: parsed.mimeType,
      size: parsed.blob.size,
      is_stream: false,
      meta: { _type: "gradio.FileData" },
    };
  }

  const audioBlobs: Blob[] = [];
  for (const chunk of chunks) {
    const sessionHash = `gm_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const joinRes = await fetch(`${baseUrl}/gradio_api/queue/join`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        data: [chunk, promptFileData, tuning.exaggeration, tuning.temperature, 0, tuning.cfgWeight],
        fn_index: 1,
        session_hash: sessionHash,
        trigger_id: 12,
      }),
      signal: AbortSignal.timeout(15000),
    });
    if (!joinRes.ok) {
      throw new Error(`Chatterbox queue HTTP ${joinRes.status}`);
    }

    const sseRes = await fetch(`${baseUrl}/gradio_api/queue/data?session_hash=${encodeURIComponent(sessionHash)}`, {
      signal: AbortSignal.timeout(65000),
    });
    if (!sseRes.ok) {
      throw new Error(`Chatterbox stream HTTP ${sseRes.status}`);
    }
    const sseText = await sseRes.text();
    const lines = sseText.split(/\r?\n/);
    let audioUrl = "";
    let serverErr = "";

    for (const line of lines) {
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
        // ignore partial SSE line
      }
    }

    if (serverErr) {
      if (/ZeroGPU|quota/i.test(serverErr)) {
        throw new Error("Kuota GPU gratis HuggingFace Space sementara penuh. Coba lagi beberapa saat lagi.");
      }
      throw new Error(serverErr);
    }
    if (!audioUrl) {
      throw new Error("Chatterbox tidak mengembalikan file suara kloning.");
    }

    const wavRes = await fetch(audioUrl, { signal: AbortSignal.timeout(20000) });
    if (!wavRes.ok) {
      throw new Error(`Gagal mengunduh hasil suara Chatterbox (HTTP ${wavRes.status}).`);
    }
    audioBlobs.push(await wavRes.blob());
  }

  const audioBase64 = await mergeAudioBlobsToWavBase64(audioBlobs);
  return { audioBase64, mimeType: "audio/wav" };
}

async function parseJsonResponse<T>(res: Response): Promise<T> {
  const raw = await res.text();
  const trimmed = raw.trim();

  if (!trimmed) {
    throw new Error(`Server mengembalikan respons kosong (${res.status}). Silakan coba lagi.`);
  }

  if (trimmed.startsWith("<")) {
    if (res.status === 502 || res.status === 503 || res.status === 504 || res.status === 524) {
      throw new Error(
        "Server membutuhkan waktu terlalu lama (timeout gateway 524). Coba ubah 'Scene per kirim' menjadi 1 atau 2 scene lalu ulangi lagi."
      );
    }
    throw new Error(
      `Server tidak mengembalikan format JSON (status ${res.status}). Silakan coba lagi.`
    );
  }

  let data: Record<string, unknown>;
  try {
    data = JSON.parse(trimmed) as Record<string, unknown>;
  } catch {
    throw new Error("Respons server tidak dapat dibaca. Silakan coba lagi.");
  }

  if (!res.ok) {
    const errMsg =
      typeof data.error === "string" && data.error
        ? data.error
        : `Terjadi kesalahan (${res.status}).`;
    throw new Error(errMsg);
  }

  return data as T;
}

export async function getJson<T>(url: string, headers?: Record<string, string>): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      method: "GET",
      headers,
    });
  } catch {
    throw new Error("Gagal terhubung ke server. Periksa koneksi internet lalu coba lagi.");
  }
  return parseJsonResponse<T>(res);
}

export async function postJson<T>(
  url: string,
  body: unknown,
  extraHeaders?: Record<string, string>
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...extraHeaders },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error("Gagal terhubung ke server. Periksa koneksi internet lalu coba lagi.");
  }
  return parseJsonResponse<T>(res);
}

export async function runAsyncMotionJob<T>(
  startUrl: string,
  body: unknown,
  extraHeaders?: Record<string, string>,
  onProgress?: (progressText: string, receivedChars: number) => void
): Promise<T> {
  const started = await postJson<{ jobId?: string }>(startUrl, body, extraHeaders);
  const jobId = started?.jobId;
  if (!jobId) {
    throw new Error("Gagal memulai proses animasi di server.");
  }

  const maxWaitMs = 240_000;
  const startedAt = Date.now();
  let transientPollErrors = 0;

  while (Date.now() - startedAt < maxWaitMs) {
    await new Promise((resolve) => setTimeout(resolve, 1400));
    try {
      const statusRes = await getJson<{
        status: "running" | "done" | "error";
        progressText?: string;
        receivedChars?: number;
        result?: T;
        error?: string;
      }>(`/api/gemini/draw-job/${encodeURIComponent(jobId)}`);
      transientPollErrors = 0;

      if (statusRes.progressText) {
        onProgress?.(statusRes.progressText, Number(statusRes.receivedChars) || 0);
      }
      if (statusRes.status === "done") {
        if (!statusRes.result) {
          throw new Error("Server selesai memproses tetapi hasil animasi kosong.");
        }
        return statusRes.result;
      }
      if (statusRes.status === "error") {
        throw new Error(statusRes.error || "Gagal memproses animasi AI.");
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient =
        msg.includes("Gagal terhubung ke server") ||
        msg.includes("timeout gateway 524") ||
        msg.includes("status 502") ||
        msg.includes("status 503");
      if (isTransient && transientPollErrors < 4) {
        transientPollErrors++;
        continue;
      }
      throw err;
    }
  }

  throw new Error("Proses animasi melebihi batas waktu tunggu. Silakan coba lagi.");
}

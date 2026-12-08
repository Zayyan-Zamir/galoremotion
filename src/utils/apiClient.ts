export async function postJson<T>(url: string, body: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error("Gagal terhubung ke server. Periksa koneksi internet lalu coba lagi.");
  }

  const raw = await res.text();
  const trimmed = raw.trim();

  if (!trimmed) {
    throw new Error(`Server mengembalikan respons kosong (${res.status}). Silakan coba lagi.`);
  }

  if (trimmed.startsWith("<")) {
    if (res.status === 502 || res.status === 503 || res.status === 504) {
      throw new Error(
        "Server AI butuh waktu terlalu lama atau sedang padat. Coba klik ulang sekali lagi, atau pakai fitur Salin / Tempel Jawaban AI."
      );
    }
    throw new Error(
      `Server tidak mengembalikan format JSON (status ${res.status}). Coba ulangi atau pakai fitur Salin / Tempel Jawaban AI.`
    );
  }

  let data: Record<string, unknown>;
  try {
    data = JSON.parse(trimmed) as Record<string, unknown>;
  } catch {
    throw new Error("Respons server tidak dapat dibaca. Silakan coba lagi.");
  }

  if (!res.ok) {
    const errMsg = typeof data.error === "string" && data.error ? data.error : `Terjadi kesalahan (${res.status}).`;
    throw new Error(errMsg);
  }

  return data as T;
}

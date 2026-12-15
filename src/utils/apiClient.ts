async function parseJsonResponse<T>(res: Response): Promise<T> {
  const raw = await res.text();
  const trimmed = raw.trim();

  if (!trimmed) {
    throw new Error(`Server mengembalikan respons kosong (${res.status}). Silakan coba lagi.`);
  }

  if (trimmed.startsWith("<")) {
    if (res.status === 502 || res.status === 503 || res.status === 504 || res.status === 524) {
      throw new Error(
        "Server membutuhkan waktu terlalu lama (timeout gateway 524). Untuk Claude Pro, coba ubah 'Scene per kirim' menjadi 1 atau 2 scene agar proses generate jauh lebih cepat."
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

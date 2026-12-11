export interface SplitPromptParts {
  part1: string;
  part2: string;
}

const SINGLE_PASTE_GUARD_RE =
  /^\((?:Perintah ini panjang|PERBAIKAN KODE SCENE)[^\n]*=== AKHIR PERINTAH ===[^\n]*\)\s*\n+/i;

/**
 * Splits a long AI prompt into two clean parts at a section/paragraph boundary
 * near the midpoint so users on Claude/mobile never hit paste truncation limits.
 */
export function splitPromptIntoTwoParts(rawPrompt: string): SplitPromptParts {
  const cleaned = rawPrompt.replace(SINGLE_PASTE_GUARD_RE, "").trim();
  const mid = Math.floor(cleaned.length / 2);

  // Prefer splitting right before a markdown heading (`\n## ` or `\n### `) closest to midpoint
  let splitIdx = -1;
  let bestDist = Infinity;

  const headingRe = /\n#{2,3}\s+/g;
  let match: RegExpExecArray | null;
  while ((match = headingRe.exec(cleaned)) !== null) {
    if (match.index < cleaned.length * 0.25 || match.index > cleaned.length * 0.78) continue;
    const dist = Math.abs(match.index - mid);
    if (dist < bestDist) {
      bestDist = dist;
      splitIdx = match.index;
    }
  }

  // Fallback to paragraph boundary (`\n\n`) closest to midpoint
  if (splitIdx === -1) {
    const paraRe = /\n\n+/g;
    while ((match = paraRe.exec(cleaned)) !== null) {
      if (match.index < cleaned.length * 0.25 || match.index > cleaned.length * 0.8) continue;
      const dist = Math.abs(match.index - mid);
      if (dist < bestDist) {
        bestDist = dist;
        splitIdx = match.index;
      }
    }
  }

  // Last resort: nearest newline around midpoint
  if (splitIdx === -1) {
    const nl = cleaned.indexOf("\n", mid);
    splitIdx = nl !== -1 ? nl : mid;
  }

  const body1 = cleaned.slice(0, splitIdx).trim();
  const body2 = cleaned.slice(splitIdx).trim();

  const part1 = `[BAGIAN 1 DARI 2 — BACA & SIMPAN DULU]
Perintah ini saya kirim menjadi 2 bagian agar tidak terpotong batas tempel.
JANGAN kerjakan tugas dan JANGAN tulis kode/JSON dulu. Cukup balas singkat "Siap, kirim Bagian 2", lalu tunggu pesan berikutnya.

--- MULAI BAGIAN 1 ---
${body1}
--- AKHIR BAGIAN 1 (TUNGGU BAGIAN 2) ---`;

  const part2 = `[BAGIAN 2 DARI 2 — LANJUTAN & EKSEKUSI]
Ini adalah lanjutan lengkap dari Bagian 1 di atas. Gabungkan seluruh aturan di Bagian 1 dengan tugas & format di Bagian 2 ini, lalu langsung kerjakan sekarang sesuai format jawaban yang diminta.

--- LANJUTAN BAGIAN 2 ---
${body2}`;

  return { part1, part2 };
}

/**
 * Downloads the full prompt as a `.txt` file so users can attach/upload it directly
 * to Claude (which bypasses chat box paste limits completely).
 */
export function downloadPromptTxt(promptText: string, filenameBase = "prompt-galore-motion"): void {
  if (typeof document === "undefined") return;
  const safeBase = filenameBase
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, "-")
    .replace(/^-+|-+$/g, "") || "prompt-galore-motion";
  const blob = new Blob([promptText], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${safeBase}.txt`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

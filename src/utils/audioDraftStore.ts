export type DraftCutPace = "cepat" | "normal" | "santai";
export type DraftScriptSource = "srt" | "ai";
export type DraftSrtSliceMode = "pace" | "exact";

export interface AudioDraftMeta {
  fileName: string;
  mimeType: string;
  trimStart: number;
  trimEnd: number;
  scriptSource: DraftScriptSource;
  srtFileName: string;
  srtRawText: string;
  srtSliceMode: DraftSrtSliceMode;
  showSrtPaste: boolean;
  useAiPolishForSrt: boolean;
  pace: DraftCutPace;
  contextNote: string;
  updatedAt: number;
}

export interface MemoryAudioDraft extends AudioDraftMeta {
  audioBlob: Blob | null;
  audioBuffer: AudioBuffer | null;
  previewUrl: string | null;
}

interface StoredAudioDraft extends AudioDraftMeta {
  projectId: string;
  audioBlob: Blob | null;
}

const DB_NAME = "galoremotion_audio_drafts";
const DB_VERSION = 1;
const STORE_NAME = "drafts";

// Instant synchronous cache keyed by project.id so tab switching is 0ms with zero re-decode
const memoryCache = new Map<string, MemoryAudioDraft>();

function openDraftDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === "undefined") return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: "projectId" });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export function getMemoryAudioDraft(projectId: string): MemoryAudioDraft | null {
  if (!projectId) return null;
  return memoryCache.get(projectId) || null;
}

export function setMemoryAudioDraft(
  projectId: string,
  draft: MemoryAudioDraft,
  opts?: { revokePreviousUrl?: boolean }
): void {
  if (!projectId) return;
  const prev = memoryCache.get(projectId);
  if (
    opts?.revokePreviousUrl &&
    prev?.previewUrl &&
    prev.previewUrl !== draft.previewUrl
  ) {
    try {
      URL.revokeObjectURL(prev.previewUrl);
    } catch {
      // Ignore revoke failures
    }
  }
  memoryCache.set(projectId, draft);
}

export async function saveAudioDraftToIdb(
  projectId: string,
  draft: Omit<StoredAudioDraft, "projectId">
): Promise<void> {
  if (!projectId) return;
  const db = await openDraftDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      store.put({ ...draft, projectId } satisfies StoredAudioDraft);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
      tx.onabort = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

export async function loadAudioDraftFromIdb(
  projectId: string
): Promise<StoredAudioDraft | null> {
  if (!projectId) return null;
  const db = await openDraftDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readonly");
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(projectId);
      req.onsuccess = () => {
        db.close();
        const res = req.result as StoredAudioDraft | undefined;
        resolve(res && res.projectId ? res : null);
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    } catch {
      db.close();
      resolve(null);
    }
  });
}

export async function deleteAudioDraft(projectId: string): Promise<void> {
  if (!projectId) return;
  const prev = memoryCache.get(projectId);
  if (prev?.previewUrl) {
    try {
      URL.revokeObjectURL(prev.previewUrl);
    } catch {
      // Ignore revoke failures
    }
  }
  memoryCache.delete(projectId);

  const db = await openDraftDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).delete(projectId);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

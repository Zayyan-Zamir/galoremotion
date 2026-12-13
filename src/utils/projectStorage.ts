import type { MotionProject } from "../types/motion";

export const STORAGE_KEY = "galore_motion_projects_v1";
export const LEGACY_STORAGE_KEY = "satset_motion_projects_v1";
export const ACTIVE_PROJECT_ID_KEY = "galore_motion_active_project_v1";
export const ACTIVE_STEP_KEY = "galore_motion_active_step_v1";

const IDB_NAME = "galore_motion_autosave_db";
const IDB_VERSION = 1;
const IDB_STORE = "studio_state";
const IDB_PROJECTS_KEY = "projects_v1";

function stripHeavyMediaForLocalFallback(projects: MotionProject[]): MotionProject[] {
  return projects.map((proj) => ({
    ...proj,
    voiceSampleDataUrl: undefined,
    photos: (proj.photos || []).map((ph) => ({
      ...ph,
      dataUrl: ph.dataUrl?.startsWith("data:") && ph.dataUrl.length > 40000 ? "" : ph.dataUrl,
    })),
    scenes: (proj.scenes || []).map((sc) => ({
      ...sc,
      audioDataUrl: undefined,
      customImageDataUrl:
        sc.customImageDataUrl?.startsWith("data:") && sc.customImageDataUrl.length > 40000
          ? undefined
          : sc.customImageDataUrl,
      customVideoDataUrl: undefined,
    })),
  }));
}

export function saveProjectsToLocalFallback(projects: MotionProject[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(projects));
  } catch {
    try {
      const lightweight = stripHeavyMediaForLocalFallback(projects);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(lightweight));
    } catch {
      // Ignore if localStorage itself is completely disabled
    }
  }
}

export function loadProjectsFromLocalSync(
  seededIds: Set<string>,
  createBlank: () => MotionProject
): MotionProject[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) ?? localStorage.getItem(LEGACY_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        const userProjects = parsed
          .filter((p: Partial<MotionProject>) => !p?.id || !seededIds.has(p.id))
          .map((p: Partial<MotionProject>) => ({
            ...createBlank(),
            ...p,
          }));
        if (userProjects.length > 0) {
          return userProjects;
        }
      }
    }
  } catch {
    // ignore storage errors
  }
  return [createBlank()];
}

function openAutosaveDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB unavailable"));
      return;
    }
    const req = indexedDB.open(IDB_NAME, IDB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error("Failed to open IndexedDB"));
  });
}

export async function saveProjectsToIndexedDB(projects: MotionProject[]): Promise<void> {
  try {
    const db = await openAutosaveDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, "readwrite");
      const store = tx.objectStore(IDB_STORE);
      store.put(projects, IDB_PROJECTS_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
    db.close();
  } catch {
    // IndexedDB unavailable (e.g. private browsing restrictions) — fallback already handled
  }
}

export async function loadProjectsFromIndexedDB(
  seededIds: Set<string>,
  createBlank: () => MotionProject
): Promise<MotionProject[] | null> {
  try {
    const db = await openAutosaveDb();
    const raw = await new Promise<unknown>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, "readonly");
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(IDB_PROJECTS_KEY);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    db.close();

    if (Array.isArray(raw) && raw.length > 0) {
      const userProjects = raw
        .filter((p: Partial<MotionProject>) => !p?.id || !seededIds.has(p.id))
        .map((p: Partial<MotionProject>) => ({
          ...createBlank(),
          ...p,
        }));
      if (userProjects.length > 0) {
        return userProjects;
      }
    }
  } catch {
    // ignore IndexedDB read errors
  }
  return null;
}

export function saveActiveSessionMeta(activeProjectId: string, step: number): void {
  try {
    if (activeProjectId) localStorage.setItem(ACTIVE_PROJECT_ID_KEY, activeProjectId);
    localStorage.setItem(ACTIVE_STEP_KEY, String(step));
  } catch {
    // ignore storage errors
  }
}

export function loadActiveProjectIdSync(projects: MotionProject[]): string {
  try {
    const saved = localStorage.getItem(ACTIVE_PROJECT_ID_KEY);
    if (saved && projects.some((p) => p.id === saved)) {
      return saved;
    }
  } catch {
    // ignore
  }
  return projects[0]?.id ?? "";
}

export function loadActiveStepSync(): 1 | 2 | 3 | 4 {
  try {
    const raw = Number(localStorage.getItem(ACTIVE_STEP_KEY));
    if (raw === 1 || raw === 2 || raw === 3 || raw === 4) {
      return raw;
    }
  } catch {
    // ignore
  }
  return 1;
}

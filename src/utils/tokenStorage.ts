import { useEffect, useState } from "react";
import { auth } from "../firebase";
import { AiTokenHistoryItem } from "../types/tokens";

const TOKEN_STORAGE_KEY_PREFIX = "galore_motion_ai_tokens_v1";
const TOKEN_HISTORY_STORAGE_KEY_PREFIX = "galore_motion_ai_token_history_v1";
const TOKEN_UPDATE_EVENT = "galore_motion_token_update";

function resolveStorageKey(prefix: string, email?: string): string {
  const cleanEmail = String(email || "").trim().toLowerCase();
  return cleanEmail ? `${prefix}_${cleanEmail}` : `${prefix}_guest`;
}

export function getAiTokenBalance(email?: string): number {
  if (typeof window === "undefined") return 0;
  try {
    const cleanEmail = String(email || "").trim().toLowerCase();
    if (!cleanEmail) return 0;
    const key = resolveStorageKey(TOKEN_STORAGE_KEY_PREFIX, cleanEmail);
    const val = localStorage.getItem(key);
    if (val !== null) {
      const parsed = Number(val);
      if (Number.isFinite(parsed) && parsed >= 0) return parsed;
    }
  } catch {
    // fallback
  }
  return 0;
}

export function getAiTokenHistory(email?: string): AiTokenHistoryItem[] {
  if (typeof window === "undefined") return [];
  try {
    const cleanEmail = String(email || "").trim().toLowerCase();
    if (!cleanEmail) return [];
    const key = resolveStorageKey(TOKEN_HISTORY_STORAGE_KEY_PREFIX, cleanEmail);
    const raw = localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // fallback
  }
  return [];
}

export function applyServerTokenState(
  email: string | undefined,
  balance: number,
  history?: AiTokenHistoryItem[]
): number {
  if (typeof window === "undefined") return 0;
  const cleanEmail = String(email || "").trim().toLowerCase();
  const safeBalance = Math.max(0, Math.round(Number(balance) || 0));
  if (!cleanEmail) return 0;

  try {
    localStorage.setItem(resolveStorageKey(TOKEN_STORAGE_KEY_PREFIX, cleanEmail), String(safeBalance));
    if (Array.isArray(history)) {
      localStorage.setItem(
        resolveStorageKey(TOKEN_HISTORY_STORAGE_KEY_PREFIX, cleanEmail),
        JSON.stringify(history.slice(0, 60))
      );
    }
    window.dispatchEvent(
      new CustomEvent(TOKEN_UPDATE_EVENT, { detail: { balance: safeBalance, email: cleanEmail } })
    );
  } catch {
    // ignore storage quota errors
  }
  return safeBalance;
}

export async function syncAiTokensFromServer(email?: string): Promise<number> {
  if (typeof window === "undefined") return 0;
  const cleanEmail = String(email || "").trim().toLowerCase();
  if (!cleanEmail) return 0;

  try {
    const headers: Record<string, string> = {};
    const currentUser = auth.currentUser;
    if (currentUser) {
      try {
        const idToken = await currentUser.getIdToken();
        if (idToken) headers.Authorization = `Bearer ${idToken}`;
      } catch {
        // fallback to email query
      }
    }
    const resp = await fetch(`/api/tokens/balance?email=${encodeURIComponent(cleanEmail)}`, {
      headers,
    });
    if (!resp.ok) return getAiTokenBalance(cleanEmail);
    const data = (await resp.json()) as {
      balance?: number;
      history?: AiTokenHistoryItem[];
    };
    if (typeof data.balance === "number") {
      return applyServerTokenState(cleanEmail, data.balance, data.history);
    }
  } catch {
    // offline fallback to cached local snapshot
  }
  return getAiTokenBalance(cleanEmail);
}

export function addAiTokens(amount: number, description: string, email?: string): number {
  if (typeof window === "undefined") return 0;
  const cleanEmail = String(email || "").trim().toLowerCase();
  if (!cleanEmail) return 0;
  const current = getAiTokenBalance(cleanEmail);
  const next = Math.max(0, current + amount);
  try {
    const key = resolveStorageKey(TOKEN_STORAGE_KEY_PREFIX, cleanEmail);
    localStorage.setItem(key, String(next));

    const historyKey = resolveStorageKey(TOKEN_HISTORY_STORAGE_KEY_PREFIX, cleanEmail);
    const history = getAiTokenHistory(cleanEmail);
    const newItem: AiTokenHistoryItem = {
      id: `tok-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type: "topup",
      amount,
      description,
      timestamp: Date.now(),
      balanceAfter: next,
    };
    const nextHistory = [newItem, ...history].slice(0, 50);
    localStorage.setItem(historyKey, JSON.stringify(nextHistory));

    window.dispatchEvent(new CustomEvent(TOKEN_UPDATE_EVENT, { detail: { balance: next, email: cleanEmail } }));
  } catch {
    // ignore
  }
  return next;
}

export function consumeAiTokens(amount: number, description: string, email?: string): boolean {
  if (typeof window === "undefined") return false;
  const cleanEmail = String(email || "").trim().toLowerCase();
  if (!cleanEmail) return false;
  const current = getAiTokenBalance(cleanEmail);
  if (current < amount) return false;
  const next = Math.max(0, current - amount);
  try {
    const key = resolveStorageKey(TOKEN_STORAGE_KEY_PREFIX, cleanEmail);
    localStorage.setItem(key, String(next));

    const historyKey = resolveStorageKey(TOKEN_HISTORY_STORAGE_KEY_PREFIX, cleanEmail);
    const history = getAiTokenHistory(cleanEmail);
    const newItem: AiTokenHistoryItem = {
      id: `tok-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type: "usage",
      amount,
      description,
      timestamp: Date.now(),
      balanceAfter: next,
    };
    const nextHistory = [newItem, ...history].slice(0, 50);
    localStorage.setItem(historyKey, JSON.stringify(nextHistory));

    window.dispatchEvent(new CustomEvent(TOKEN_UPDATE_EVENT, { detail: { balance: next, email: cleanEmail } }));
    return true;
  } catch {
    return false;
  }
}

export function useAiTokenBalance(email?: string): {
  balance: number;
  history: AiTokenHistoryItem[];
  addTokens: (amount: number, description: string) => number;
  consumeTokens: (amount: number, description: string) => boolean;
  refreshFromServer: () => Promise<number>;
} {
  const [balance, setBalance] = useState<number>(() => getAiTokenBalance(email));
  const [history, setHistory] = useState<AiTokenHistoryItem[]>(() => getAiTokenHistory(email));

  useEffect(() => {
    setBalance(getAiTokenBalance(email));
    setHistory(getAiTokenHistory(email));
    if (email) {
      void syncAiTokensFromServer(email);
    }
  }, [email]);

  useEffect(() => {
    const handleUpdate = () => {
      setBalance(getAiTokenBalance(email));
      setHistory(getAiTokenHistory(email));
    };

    const handleFocus = () => {
      if (email) void syncAiTokensFromServer(email);
    };

    window.addEventListener(TOKEN_UPDATE_EVENT, handleUpdate);
    window.addEventListener("storage", handleUpdate);
    window.addEventListener("focus", handleFocus);
    return () => {
      window.removeEventListener(TOKEN_UPDATE_EVENT, handleUpdate);
      window.removeEventListener("storage", handleUpdate);
      window.removeEventListener("focus", handleFocus);
    };
  }, [email]);

  return {
    balance,
    history,
    addTokens: (amt, desc) => addAiTokens(amt, desc, email),
    consumeTokens: (amt, desc) => consumeAiTokens(amt, desc, email),
    refreshFromServer: () => syncAiTokensFromServer(email),
  };
}

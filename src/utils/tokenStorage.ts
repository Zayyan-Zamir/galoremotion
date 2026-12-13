import { useEffect, useState } from "react";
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
    const key = resolveStorageKey(TOKEN_STORAGE_KEY_PREFIX, email);
    const val = localStorage.getItem(key);
    if (val !== null) {
      const parsed = Number(val);
      if (Number.isFinite(parsed) && parsed >= 0) return parsed;
    }
    // Check if guest key has balance if email is new
    if (email) {
      const guestVal = localStorage.getItem(`${TOKEN_STORAGE_KEY_PREFIX}_guest`);
      if (guestVal !== null) {
        const guestParsed = Number(guestVal);
        if (Number.isFinite(guestParsed) && guestParsed > 0) {
          localStorage.setItem(key, String(guestParsed));
          return guestParsed;
        }
      }
    }
  } catch {
    // fallback
  }
  return 0;
}

export function getAiTokenHistory(email?: string): AiTokenHistoryItem[] {
  if (typeof window === "undefined") return [];
  try {
    const key = resolveStorageKey(TOKEN_HISTORY_STORAGE_KEY_PREFIX, email);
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

export function addAiTokens(amount: number, description: string, email?: string): number {
  if (typeof window === "undefined") return 0;
  const current = getAiTokenBalance(email);
  const next = Math.max(0, current + amount);
  try {
    const key = resolveStorageKey(TOKEN_STORAGE_KEY_PREFIX, email);
    localStorage.setItem(key, String(next));

    const historyKey = resolveStorageKey(TOKEN_HISTORY_STORAGE_KEY_PREFIX, email);
    const history = getAiTokenHistory(email);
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

    window.dispatchEvent(new CustomEvent(TOKEN_UPDATE_EVENT, { detail: { balance: next, email } }));
  } catch {
    // ignore
  }
  return next;
}

export function consumeAiTokens(amount: number, description: string, email?: string): boolean {
  if (typeof window === "undefined") return false;
  const current = getAiTokenBalance(email);
  if (current < amount) return false;
  const next = Math.max(0, current - amount);
  try {
    const key = resolveStorageKey(TOKEN_STORAGE_KEY_PREFIX, email);
    localStorage.setItem(key, String(next));

    const historyKey = resolveStorageKey(TOKEN_HISTORY_STORAGE_KEY_PREFIX, email);
    const history = getAiTokenHistory(email);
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

    window.dispatchEvent(new CustomEvent(TOKEN_UPDATE_EVENT, { detail: { balance: next, email } }));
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
} {
  const [balance, setBalance] = useState<number>(() => getAiTokenBalance(email));
  const [history, setHistory] = useState<AiTokenHistoryItem[]>(() => getAiTokenHistory(email));

  useEffect(() => {
    setBalance(getAiTokenBalance(email));
    setHistory(getAiTokenHistory(email));
  }, [email]);

  useEffect(() => {
    const handleUpdate = () => {
      setBalance(getAiTokenBalance(email));
      setHistory(getAiTokenHistory(email));
    };

    window.addEventListener(TOKEN_UPDATE_EVENT, handleUpdate);
    window.addEventListener("storage", handleUpdate);
    return () => {
      window.removeEventListener(TOKEN_UPDATE_EVENT, handleUpdate);
      window.removeEventListener("storage", handleUpdate);
    };
  }, [email]);

  return {
    balance,
    history,
    addTokens: (amt, desc) => addAiTokens(amt, desc, email),
    consumeTokens: (amt, desc) => consumeAiTokens(amt, desc, email),
  };
}

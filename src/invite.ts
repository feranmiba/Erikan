import type { ViewingKey } from "./store";

export type JoinInvite = {
  v: 1;
  id: string;
  name: string;
  work: string;
  period: string;
};

export type JoinRecord = {
  v: 1;
  id: string;
  name: string;
  account: string;
  pvk: ViewingKey;
};

const INVITE_KEY = "paybook.invite.v1";

export function encodeInvite(invite: JoinInvite): string {
  return base64UrlEncode(JSON.stringify(invite));
}

export function decodeInvite(payload: string): JoinInvite | null {
  try {
    const parsed = JSON.parse(base64UrlDecode(payload)) as JoinInvite;
    if (parsed?.v !== 1 || !parsed.id || !parsed.name || !parsed.work || !parsed.period) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function inviteUrl(invite: JoinInvite): string {
  return `${window.location.origin}${window.location.pathname}#/join/i/${encodeInvite(invite)}`;
}

export function parseJoinRecord(raw: string): JoinRecord | null {
  try {
    const parsed = JSON.parse(raw) as JoinRecord;
    if (parsed?.v !== 1 || !parsed.id || !parsed.name || !/^G[A-Z2-7]{55}$/.test(parsed.account)) return null;
    if (!parsed.pvk || typeof parsed.pvk.x !== "string" || typeof parsed.pvk.y !== "string") return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveLocalInvite(record: JoinRecord & { work: string; period: string }): void {
  localStorage.setItem(INVITE_KEY, JSON.stringify(record));
}

export function loadLocalInvite(): (JoinRecord & { work: string; period: string }) | null {
  try {
    const raw = localStorage.getItem(INVITE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as JoinRecord & { work: string; period: string };
    if (!parsed?.account || !parsed.pvk) return null;
    return parsed;
  } catch {
    return null;
  }
}

function base64UrlEncode(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function base64UrlDecode(payload: string): string {
  const padded = payload.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((payload.length + 3) % 4);
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

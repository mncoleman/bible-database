// An invite opened while signed out is kept until sign-in finishes. The token
// sits after the # so it never reaches a server log or link preview.
const KEY = "pending-invite";
const KEEP_MS = 24 * 3600_000;

export const inviteUrl = (kind: "f" | "g", token: string) =>
  `${window.location.origin}/invite#${kind}.${token}`;

export function keepInvite(invite: string) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ invite, at: Date.now() }));
  } catch {}
}

export function dropInvite() {
  try {
    localStorage.removeItem(KEY);
  } catch {}
}

export function keptInvite(): string | null {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "null") as { invite?: unknown; at?: number } | null;
    if (typeof v?.invite === "string" && Date.now() - (v.at ?? 0) < KEEP_MS) return v.invite;
    if (v) dropInvite();
    return null;
  } catch {
    return null;
  }
}

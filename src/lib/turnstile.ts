import "server-only";
import { clientIp } from "@/lib/rate-limit";

export const turnstileSiteKey = () => process.env.TURNSTILE_SITE_KEY ?? "";

/** Fails closed: with no secret configured, no form is accepted. */
export async function passesTurnstile(request: Request, token: unknown): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret || typeof token !== "string" || !token || token.length > 2048) return false;
  try {
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body: new URLSearchParams({ secret, response: token, remoteip: clientIp(request) }),
      signal: AbortSignal.timeout(8000),
    });
    return ((await res.json()) as { success?: boolean }).success === true;
  } catch (e) {
    console.error("[turnstile] verify failed", e instanceof Error ? e.message : e);
    return false;
  }
}

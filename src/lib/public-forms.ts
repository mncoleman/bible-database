import "server-only";
import { NextResponse } from "next/server";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { passesTurnstile } from "@/lib/turnstile";

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

/** Shared gate for the forms anyone can post: size, bot check, rate limit. */
export async function readPublicForm(
  request: Request,
  name: string
): Promise<{ form: Record<string, unknown> } | { error: NextResponse }> {
  const raw = await request.text().catch(() => "");
  if (raw.length > 8000) return { error: fail("That's too long.", 413) };
  let form: Record<string, unknown>;
  try {
    form = JSON.parse(raw);
    if (!form || typeof form !== "object") throw new Error();
  } catch {
    return { error: fail("Invalid request", 400) };
  }
  if (!rateLimit(`${name}-try:${clientIp(request)}`, 20, 3600_000)) {
    return { error: fail("Too many tries. Wait an hour and try again.", 429) };
  }
  if (!(await passesTurnstile(request, form.turnstile))) {
    return { error: fail("The bot check didn't pass. Reload the page and try again.", 400) };
  }
  if (!rateLimit(`${name}:${clientIp(request)}`, 5, 24 * 3600_000) || !rateLimit(`${name}-all`, 60, 24 * 3600_000)) {
    return { error: fail("Too many requests today. Please try again tomorrow.", 429) };
  }
  return { form };
}

/** Trims, drops control characters and enforces a length. */
export function cleanText(v: unknown, max: number, multiline = false): string {
  if (typeof v !== "string") return "";
  const t = multiline
    ? v.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, " ")
    : v.replace(/[\u0000-\u001f\u007f]+/g, " ");
  // Invisible and direction-changing characters can disguise what is shown.
  return t.replace(/[\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, "").trim().slice(0, max);
}

/** Plain ASCII only: look-alike letters could pass for a friend's address. */
export const isEmail = (v: string) =>
  v.length <= 254 && /^[\x21-\x7e]+$/.test(v) && /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(v);

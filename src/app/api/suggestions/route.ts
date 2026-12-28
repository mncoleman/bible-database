import { NextResponse } from "next/server";
import { cleanText, readPublicForm } from "@/lib/public-forms";
import { escapeHtml, notifyAdmin } from "@/lib/telegram-bot";

export const dynamic = "force-dynamic";

/** Resource suggestions go straight to Telegram and aren't stored. */
export async function POST(request: Request) {
  const read = await readPublicForm(request, "suggestion");
  if ("error" in read) return read.error;
  const name = cleanText(read.form.name, 80);
  const text = cleanText(read.form.text, 1500, true);
  if (!text) {
    return NextResponse.json({ error: "Describe the resource first." }, { status: 400 });
  }
  try {
    await notifyAdmin(
      `<b>Resource suggestion</b>${name ? ` from ${escapeHtml(name)}` : ""}\n\n${escapeHtml(text)}`
    );
  } catch (e) {
    console.error("[suggestion] Telegram failed", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "That didn't send. Please try again later." }, { status: 502 });
  }
  return NextResponse.json({ ok: true }, { status: 201 });
}

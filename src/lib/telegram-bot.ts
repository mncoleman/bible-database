import "server-only";

// Bible Bot: sends account requests to the admin and runs the workflows. This
// is a different bot from TELEGRAM_BOT_TOKEN, which only handles sign-in.
export type TelegramMessage = { message_id: number; chat: { id: number } };

export async function botCall<T = unknown>(
  method: string,
  body: Record<string, unknown>
): Promise<T> {
  const token = process.env.BIBLE_BOT_TOKEN;
  if (!token) throw new Error("Bible Bot isn't set up (BIBLE_BOT_TOKEN is missing)");
  let res: Response;
  try {
    res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15000),
    });
  } catch {
    // Never rethrow the original: its message can contain the URL and token.
    throw new Error(`Telegram did not answer (${method})`);
  }
  const json = (await res.json().catch(() => null)) as
    | { ok: boolean; result?: T; description?: string }
    | null;
  if (!json?.ok) {
    throw new Error(`Telegram said no to ${method}: ${json?.description ?? res.status}`);
  }
  return json.result as T;
}

/** Downloads a file Telegram told the bot about. */
export async function botFile(fileId: string): Promise<ArrayBuffer> {
  const { file_path } = await botCall<{ file_path: string }>("getFile", { file_id: fileId });
  // As above, an error here could contain the token.
  const res = await fetch(`https://api.telegram.org/file/bot${process.env.BIBLE_BOT_TOKEN}/${file_path}`, {
    signal: AbortSignal.timeout(15000),
  }).catch(() => null);
  if (!res?.ok) throw new Error("Telegram did not send the file");
  return res.arrayBuffer();
}

export const escapeHtml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export async function notifyAdmin(
  html: string,
  buttons?: { text: string; callback_data?: string; url?: string }[][]
): Promise<void> {
  const chat = process.env.TELEGRAM_ADMIN_ID;
  if (!chat) throw new Error("TELEGRAM_ADMIN_ID is missing");
  await botCall("sendMessage", {
    chat_id: chat,
    text: html,
    parse_mode: "HTML",
    link_preview_options: { is_disabled: true },
    ...(buttons ? { reply_markup: { inline_keyboard: buttons } } : {}),
  });
}

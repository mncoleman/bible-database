/** Signing in from Telegram's own browser. Telegram ignores the link its normal
 *  sign-in page uses when that page is open inside Telegram, so nothing happens.
 *  Inside, the page asks the app directly and gets an ID token back. This is
 *  what Telegram's telegram-login.js does, without running their script here. */

type Events = { receiveEvent: (type: string, data?: unknown) => void };
type TelegramWindow = Window & {
  TelegramWebviewProxy?: { postEvent: (type: string, data: string) => void };
  Telegram?: { WebView?: Events; TelegramGameProxy?: Events };
};

const INAPP = "https://oauth.telegram.org/inapp";

export const insideTelegram = () => !!(window as TelegramWindow).TelegramWebviewProxy;

/** Tells the app something that needs no answer. */
export const tellTelegram = (type: string) =>
  (window as TelegramWindow).TelegramWebviewProxy?.postEvent(type, "{}");

const listeners = new Set<(type: string, data: unknown) => void>();

function send(type: string, data: object) {
  const w = window as TelegramWindow;
  const receiver: Events = { receiveEvent: (t, d) => [...listeners].forEach((l) => l(t, d)) };
  // Android calls the first and iPhone the second.
  w.Telegram = { ...w.Telegram, WebView: receiver, TelegramGameProxy: receiver };
  w.TelegramWebviewProxy?.postEvent(type, JSON.stringify(data));
}

/** Older versions of Telegram have the browser but not this kind of sign-in. */
function supported() {
  return new Promise<boolean>((resolve) => {
    const done = (yes: boolean) => {
      clearTimeout(timer);
      listeners.delete(listen);
      resolve(yes);
    };
    const listen = (type: string) => type === "oauth_supported" && done(true);
    const timer = setTimeout(() => done(false), 1500);
    listeners.add(listen);
    send("oauth_request", {});
  });
}

async function telegram(query: Record<string, string>) {
  const res = await fetch(`${INAPP}?${new URLSearchParams(query)}`);
  const json = (await res.json()) as { url?: string; result?: string; error?: string };
  if (json.error) throw new Error(json.error);
  return json;
}

let stopLast: (() => void) | undefined;
/** Set while an attempt is being prepared, so a double tap can't replace its nonce. */
let preparing = false;

/** Shows Telegram's own confirmation. Null means they said no. */
async function confirm(clientId: string, nonce: string): Promise<string | null | "replaced"> {
  const { url } = await telegram({
    scope: "openid profile",
    origin: location.origin,
    client_id: clientId,
    response_type: "id_token",
    nonce,
  });
  if (!url) throw new Error("no url");
  stopLast?.();
  const code = await new Promise<string | null | "replaced">((resolve) => {
    const done = (value: string | null | "replaced") => {
      listeners.delete(listen);
      resolve(value);
    };
    const listen = (type: string, data: unknown) => {
      if (type === "oauth_result_failed") done(null);
      if (type !== "oauth_result_confirmed") return;
      const result = (data as { result_url?: string } | null)?.result_url;
      done(result && URL.canParse(result) ? new URL(result).searchParams.get("token") : null);
    };
    stopLast = () => done("replaced");
    listeners.add(listen);
    send("oauth_request", { url });
    setTimeout(() => (preparing = false), 1000);
  });
  if (!code || code === "replaced") return code;
  const { result } = await telegram({ code });
  if (!result) throw new Error("no token");
  return result;
}

/** Signs in or links, then leaves the page. `startUrl` is the normal way in,
 *  whose `link` and `next` are used here too. */
export async function signInInsideTelegram(startUrl: string): Promise<"left" | "cancelled" | "replaced" | "unsupported"> {
  if (preparing) return "replaced";
  preparing = true;
  try {
    return await attempt(startUrl);
  } catch (e) {
    preparing = false;
    throw e;
  }
}

async function attempt(startUrl: string) {
  if (!(await supported())) {
    preparing = false;
    return "unsupported";
  }
  const res = await fetch(`/api/auth/telegram/in-app${new URL(startUrl, location.origin).search}`, {
    method: "POST",
  });
  const start = (await res.json()) as { to?: string; clientId?: string; nonce?: string };
  if (start.to) {
    location.href = start.to;
    return "left";
  }
  if (!res.ok || !start.clientId || !start.nonce) throw new Error("start failed");
  const token = await confirm(start.clientId, start.nonce);
  if (!token) return "cancelled";
  if (token === "replaced") return "replaced";
  // A real form post, so the answer can redirect and set the session.
  const form = document.createElement("form");
  form.method = "POST";
  form.action = "/api/auth/telegram/callback";
  const input = document.createElement("input");
  input.type = "hidden";
  input.name = "id_token";
  input.value = token;
  form.append(input);
  document.body.append(form);
  form.submit();
  return "left";
}

import { getSessionUser } from "@/lib/auth/server";
import { subscribe } from "@/lib/live";

export const dynamic = "force-dynamic";

/** Stays open and says "look again" whenever there's something new. */
export async function GET(request: Request) {
  const user = await getSessionUser();
  if (!user) return new Response(null, { status: 401 });
  const text = new TextEncoder();
  let stop = () => {};
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      const say = (s: string) => {
        try {
          controller.enqueue(text.encode(s));
        } catch {
          stop();
        }
      };
      const end = () => {
        stop();
        try {
          controller.close();
        } catch {}
      };
      const off = subscribe(user.id, () => say("data: new\n\n"), end);
      // Keeps proxies from closing a quiet connection.
      const beat = setInterval(() => say(":\n\n"), 25_000);
      stop = () => {
        clearInterval(beat);
        off();
      };
      say("retry: 5000\n\n");
      request.signal.addEventListener("abort", end);
    },
    cancel: () => stop(),
  });
  return new Response(body, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-store, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}

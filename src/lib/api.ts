// Tiny client-side fetch wrapper for the app's own /api routes.
// Throws Error(message) on non-2xx so React Query surfaces failures the same
// way the old supabase-js client did.
export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: {
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
      ...init?.headers,
    },
  });
  const json = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) {
    const error = (json as { error?: string } | null)?.error;
    // What the routes say when the session is gone. A wrong password is a 401 too,
    // with its own message.
    if (error === "unauthenticated") throw new Error("You're signed out. Sign in and try again.");
    throw new Error(error ?? `Request failed (${res.status})`);
  }
  return json as T;
}

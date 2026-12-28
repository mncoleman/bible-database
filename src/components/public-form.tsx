"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import { Turnstile } from "@/components/turnstile";
import { Button } from "@/components/ui/button";

/** Submit handling, bot check and errors for forms that work signed out. */
export function PublicForm({
  siteKey,
  action,
  submitLabel,
  done,
  children,
}: {
  siteKey: string;
  action: string;
  submitLabel: string;
  done: React.ReactNode;
  children: React.ReactNode;
}) {
  const [token, setToken] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState(
    siteKey ? "" : "This form is closed right now. Please try again later."
  );
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");

  if (state === "done") return <div role="status">{done}</div>;

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = Object.fromEntries(new FormData(e.currentTarget));
    setError("");
    setState("sending");
    try {
      await api(action, { method: "POST", body: JSON.stringify({ ...form, turnstile: token }) });
      setState("done");
    } catch (err) {
      setError(err instanceof Error ? err.message : "That didn't send");
      setState("idle");
      setToken(null);
      setAttempt((n) => n + 1);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      {children}
      {siteKey && (
        <Turnstile
          key={attempt}
          siteKey={siteKey}
          onToken={setToken}
          onError={() =>
            setError("The bot check couldn't load. Turn off any content blocker and reload the page.")
          }
        />
      )}
      {error && (
        <p className="text-sm text-destructive dark:text-red-400" role="alert">
          {error}
        </p>
      )}
      <Button type="submit" className="w-full" disabled={!token || state === "sending"}>
        {state === "sending" ? "Sending…" : token || error ? submitLabel : "Checking your browser…"}
      </Button>
    </form>
  );
}

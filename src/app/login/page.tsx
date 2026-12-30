"use client";

import { useState, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { api } from "@/lib/api";
import { safeNext } from "@/lib/safe-next";
import { KeptPlanNote } from "@/components/plan/kept-plan";
import { TelegramButton } from "@/components/telegram-button";
import { Front, Or } from "@/components/simple/front";
import { bigButton, field } from "@/components/simple/classes";
import { BigButton } from "@/components/simple/ui";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

const ERRORS: Record<string, string> = {
  missing_params: "Sign-in was interrupted. Please try again.",
  expired_state: "Sign-in session expired. Please try again.",
  invalid_state: "Invalid sign-in state. Please try again.",
  token_exchange_failed: "Telegram sign-in failed. Please try again.",
  invalid_id_token: "Telegram returned an invalid token. Please try again.",
  telegram_not_in_group:
    "This Telegram account isn't in the Bible Reading Challenge group. Join the group and try again, or request an account with your email.",
  too_many_signups: "A lot of new accounts were made today. Please try again tomorrow.",
  too_many_tries: "Too many tries. Wait an hour and try again.",
  group_check_failed: "The Telegram group couldn't be checked just now. Please try again in a minute.",
  session_mint_failed: "Could not start your session. Please try again.",
  user_not_found: "Linked user not found. Please contact support.",
  unauthenticated: "Please sign in first, then link Telegram from Settings.",
  link_failed: "Linking your Telegram account failed. Please try again.",
};

function LoginInner() {
  const searchParams = useSearchParams();
  // The part after # isn't sent to the server, but the browser keeps it.
  const next = safeNext(searchParams.get("next"));
  const urlError = searchParams.get("error");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [linkState, setLinkState] = useState<"idle" | "sending" | "sent">("idle");

  const emailLink = async () => {
    setError("");
    if (!email.trim()) {
      setError("Enter your email address first.");
      return;
    }
    setLinkState("sending");
    try {
      await api("/api/auth/link", { method: "POST", body: JSON.stringify({ email }) });
      setLinkState("sent");
    } catch (err) {
      setError(err instanceof Error ? err.message : "That didn't send");
      setLinkState("idle");
    }
  };

  const clearPageCaches = () => {
    if ("serviceWorker" in navigator && navigator.serviceWorker.controller) {
      navigator.serviceWorker.controller.postMessage({ type: "CLEAR_AUTH_CACHE" });
      navigator.serviceWorker.controller.postMessage({ type: "CLEAR_PAGE_CACHES" });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      await api("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      clearPageCaches();
      window.location.href = (next ?? "/today") + (next ? window.location.hash : "");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign-in failed");
      setLoading(false);
    }
  };

  return (
    <Front title="Sign in">
      <KeptPlanNote />
      {urlError && ERRORS[urlError] && (
        <p className="text-destructive dark:text-red-400" role="alert">{ERRORS[urlError]}</p>
      )}
      <TelegramButton
        main
        className={bigButton}
        href={`/api/auth/telegram/start${next ? `?next=${encodeURIComponent(next)}` : ""}`}
      >
        Continue with Telegram
      </TelegramButton>
      <Or>or use your email</Or>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid gap-2">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            className={field}
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setLinkState("idle");
            }}
            required
          />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="password">Password</Label>
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            className={field}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </div>
        {error && <p className="text-destructive dark:text-red-400" role="alert">{error}</p>}
        <BigButton type="submit" disabled={loading} className="bg-(--glass-bg) text-foreground shadow-(--card-shadow)">
          {loading ? "Signing in…" : "Sign in"}
        </BigButton>
        {linkState === "sent" ? (
          <p className="text-center" role="status">If that email has an account, a sign-in link is on its way.</p>
        ) : (
          <BigButton onClick={emailLink} disabled={linkState === "sending"} className="bg-transparent text-primary">
            {linkState === "sending" ? "Sending…" : "Email me a link instead"}
          </BigButton>
        )}
      </form>
      <Link href="/request-account" className={cn(bigButton, "bg-transparent font-medium text-muted-foreground")}>
        I&apos;m new here
      </Link>
    </Front>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginInner />
    </Suspense>
  );
}

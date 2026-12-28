"use client";

import { useState, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { api } from "@/lib/api";
import { TelegramButton } from "@/components/telegram-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const ERRORS: Record<string, string> = {
  missing_params: "Sign-in was interrupted. Please try again.",
  expired_state: "Sign-in session expired. Please try again.",
  invalid_state: "Invalid sign-in state. Please try again.",
  token_exchange_failed: "Telegram sign-in failed. Please try again.",
  invalid_id_token: "Telegram returned an invalid token. Please try again.",
  telegram_not_in_group:
    "This Telegram account isn't in the Bible Reading Challenge group. Join the group and try again, or request an account with your email.",
  too_many_signups: "A lot of new accounts were made today. Please try again tomorrow.",
  group_check_failed: "The Telegram group couldn't be checked just now. Please try again in a minute.",
  session_mint_failed: "Could not start your session. Please try again.",
  user_not_found: "Linked user not found. Please contact support.",
  unauthenticated: "Please sign in first, then link Telegram from Settings.",
  link_failed: "Linking your Telegram account failed. Please try again.",
};

function LoginInner() {
  const searchParams = useSearchParams();
  const wanted = searchParams.get("next");
  // Only a page on this site. The part after # isn't sent to the server, but the browser keeps it.
  const next = wanted && /^\/[^/\\]/.test(wanted) ? wanted : null;
  const urlError = searchParams.get("error");
  const initialError = urlError ? ERRORS[urlError] ?? null : null;

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(initialError ?? "");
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
    <div className="flex min-h-[80vh] items-center justify-center">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle className="text-2xl text-center">Bible Tracker</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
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
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
            {error && <p className="text-sm text-destructive dark:text-red-400" role="alert">{error}</p>}
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? "Signing in…" : "Sign in"}
            </Button>
            {linkState === "sent" ? (
              <p className="text-sm text-center" role="status">
                If that email has an account, a sign-in link is on its way.
              </p>
            ) : (
              <Button
                type="button"
                variant="ghost"
                className="w-full"
                onClick={emailLink}
                disabled={linkState === "sending"}
              >
                {linkState === "sending" ? "Sending…" : "Forgot password? Get a link by email"}
              </Button>
            )}
          </form>

          <div className="mt-6 space-y-3">
            <div className="flex items-center gap-3">
              <div className="flex-1 border-t" />
              <span className="text-xs text-muted-foreground">or</span>
              <div className="flex-1 border-t" />
            </div>

            <TelegramButton
              className="w-full"
              href={`/api/auth/telegram/start${next ? `?next=${encodeURIComponent(next)}` : ""}`}
            >Continue with Telegram</TelegramButton>
            <p className="text-center text-xs text-muted-foreground">
              If you&apos;re in the Bible Reading Challenge group, this gives you an account right
              away. If you already have one with your email, sign in that way and link Telegram in Settings.
            </p>
          </div>

          <p className="mt-6 text-center text-sm text-muted-foreground">
            Not in the group?{" "}
            <Link href="/request-account" className="text-foreground underline underline-offset-4">
              Request an account
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginInner />
    </Suspense>
  );
}

"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const noop = () => () => {};

/** Where emailed links land. Signing in takes a tap, because mail scanners
 *  open links by themselves and would use up a one-time link. */
export default function SignInPage() {
  const token = useSyncExternalStore(noop, () => window.location.hash.slice(1), () => null);
  const reset = useSyncExternalStore(noop, () => new URLSearchParams(window.location.search).has("reset"), () => false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const problem = error || (token === "" ? "This link is incomplete." : "");

  const signIn = async () => {
    setBusy(true);
    try {
      await api("/api/auth/link/redeem", { method: "POST", body: JSON.stringify({ token }) });
      navigator.serviceWorker?.controller?.postMessage({ type: "CLEAR_AUTH_CACHE" });
      navigator.serviceWorker?.controller?.postMessage({ type: "CLEAR_PAGE_CACHES" });
      window.location.replace(reset ? "/settings#password" : "/today");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Sign-in failed");
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-[80vh] items-center justify-center">
      <Card className="w-full max-w-sm text-center">
        <CardHeader>
          <CardTitle className="text-2xl">
            Bible Tracker
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {problem ? (
            <>
              <p className="text-sm" role="alert">{problem}</p>
              <Button asChild className="w-full">
                <Link href="/login">Get a new link</Link>
              </Button>
            </>
          ) : (
            <Button className="w-full" onClick={signIn} disabled={busy || !token}>
              {busy ? "Signing in…" : reset ? "Sign in and set a password" : "Sign in"}
            </Button>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

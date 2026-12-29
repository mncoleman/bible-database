"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { api } from "@/lib/api";
import { Front } from "@/components/simple/front";
import { bigButton } from "@/components/simple/classes";
import { BigButton } from "@/components/simple/ui";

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
    <Front title={problem ? "That link didn't work" : "Bible Tracker"}>
      {problem ? (
        <>
          <p className="text-center" role="alert">{problem}</p>
          <Link href="/login" className={bigButton}>Get a new link</Link>
        </>
      ) : (
        <BigButton onClick={signIn} disabled={busy || !token}>
          {busy ? "Signing in…" : reset ? "Sign in and set a password" : "Sign in"}
        </BigButton>
      )}
    </Front>
  );
}

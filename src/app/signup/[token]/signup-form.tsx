"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Front } from "@/components/simple/front";
import { field } from "@/components/simple/classes";
import { BigButton } from "@/components/simple/ui";
import { redeemInvite } from "./actions";

type Props = {
  token: string;
  lockedEmail: string | null;
};

export function SignupForm({ token, lockedEmail }: Props) {
  const router = useRouter();
  const [email, setEmail] = useState(lockedEmail ?? "");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (password !== confirm) {
      setError("Passwords don't match");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters");
      return;
    }

    setLoading(true);
    const result = await redeemInvite({
      token,
      email: email.trim().toLowerCase(),
      password,
    });
    if (!result.ok) {
      setError(result.error);
      setLoading(false);
      return;
    }

    try {
      await api("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          password,
        }),
      });
    } catch {
      setError("Account created — please sign in.");
      setLoading(false);
      router.push("/login");
      return;
    }

    window.location.href = "/today";
  };

  return (
    <Front title="Create your account" note={lockedEmail ? "Your invite is for this email address." : "Any email address works."}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            className={field}
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={lockedEmail != null}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="password">Password</Label>
          <Input
            id="password"
            type="password"
            className={field}
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="new-password"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="confirm">Confirm password</Label>
          <Input
            id="confirm"
            type="password"
            className={field}
            required
            minLength={8}
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            autoComplete="new-password"
          />
        </div>
        {error && (
          <p className="text-destructive text-sm" role="alert">
            {error}
          </p>
        )}
        <BigButton type="submit" disabled={loading}>
          {loading ? "Creating account…" : "Create account"}
        </BigButton>
      </form>
    </Front>
  );
}

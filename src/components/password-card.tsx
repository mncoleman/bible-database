"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { deviceIsOn, keepDevice } from "@/lib/push-device";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/** Password reset emails lead here, and the card loads after the page does. */
const showIfAsked = (card: HTMLDivElement | null) => {
  if (card && window.location.hash === "#password") card.scrollIntoView();
};

export function PasswordCard() {
  const qc = useQueryClient();
  const { data } = useQuery({
    queryKey: ["password-status"],
    queryFn: () => api<{ available: boolean; hasPassword: boolean; needsCurrent: boolean }>("/api/auth/password"),
    staleTime: 0,
  });
  const [current, setCurrent] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  if (!data?.available) return null;

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const notified = await deviceIsOn().catch(() => false);
      await api("/api/auth/password", {
        method: "POST",
        body: JSON.stringify({ current, password }),
      });
      if (notified) void keepDevice().catch(() => {});
      setCurrent("");
      setPassword("");
      toast.success("Password saved");
      qc.invalidateQueries({ queryKey: ["password-status"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "That didn't save");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card id="password" className="scroll-mt-20" ref={showIfAsked}>
      <CardHeader>
        <CardTitle className="text-base">Password</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={save} className="space-y-3">
          {!data.hasPassword && (
            <p className="text-sm text-muted-foreground">
              You sign in with links sent to your email. If you&apos;d rather type a password, set one here.
            </p>
          )}
          {data.needsCurrent && (
            <div className="grid gap-2">
              <Label htmlFor="current-password">Current password</Label>
              <Input id="current-password" type="password" autoComplete="current-password" required value={current} onChange={(e) => setCurrent(e.target.value)} />
            </div>
          )}
          <div className="grid gap-2">
            <Label htmlFor="new-password">New password</Label>
            <Input id="new-password" type="password" autoComplete="new-password" required minLength={8} maxLength={72} value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          <Button type="submit" variant="outline" disabled={busy}>
            {busy ? "Saving…" : data.hasPassword ? "Change password" : "Set password"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

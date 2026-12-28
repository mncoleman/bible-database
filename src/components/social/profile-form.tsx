"use client";

import { useState } from "react";
import { CheckRow } from "@/components/check-row";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useSocialAction } from "@/hooks/use-social";
import type { Social } from "@/lib/social/types";

export function ProfileForm({
  profile,
  submit,
  onSaved,
}: {
  profile: Social["profile"];
  submit: string;
  onSaved?: () => void;
}) {
  const { run, busy } = useSocialAction();
  const [name, setName] = useState(profile.name ?? profile.suggestedName);
  const [findable, setFindable] = useState(profile.findable);
  const [shareChapters, setShareChapters] = useState(profile.shareChapters);

  return (
    <form
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        if (await run("profile", { name, findable, shareChapters })) onSaved?.();
      }}
    >
      <div className="grid gap-2">
        <Label htmlFor="social-name">Name others will see</Label>
        <Input
          id="social-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          minLength={2}
          maxLength={40}
          autoComplete="name"
        />
      </div>
      <div className="space-y-1">
        <CheckRow
          on={shareChapters}
          onChange={setShareChapters}
          label="Also show the chapters I read each day"
        />
        <CheckRow on={findable} onChange={setFindable} label="Let people find me by searching my name" />
      </div>
      <Button type="submit" disabled={busy} className="relative z-10">
        {submit}
      </Button>
    </form>
  );
}

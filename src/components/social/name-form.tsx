"use client";

import { useState } from "react";
import { field } from "@/components/simple/classes";
import { BigButton } from "@/components/simple/ui";
import { Input } from "@/components/ui/input";
import { useSocialAction } from "@/hooks/use-social";
import type { Social } from "@/lib/social/types";

/** Just a name. The server picks the username, and what others can see stays
 *  as it is; both can be changed in Settings. */
export function NameForm({
  profile,
  submit,
  pending = false,
  onSaved,
}: {
  profile: Social["profile"];
  submit: string;
  pending?: boolean;
  onSaved?: () => void;
}) {
  const { run, busy } = useSocialAction();
  const [name, setName] = useState(profile.name ?? profile.suggestedName);
  return (
    <form
      className="space-y-5"
      onSubmit={async (e) => {
        e.preventDefault();
        const { findable, shareChapters, showTelegram } = profile;
        if (await run("profile", { name, username: "", findable, shareChapters, showTelegram })) onSaved?.();
      }}
    >
      <Input
        aria-label="Your name"
        placeholder="Your name"
        className={field}
        value={name}
        onChange={(e) => setName(e.target.value)}
        required
        minLength={2}
        maxLength={40}
        autoComplete="name"
        enterKeyHint="next"
      />
      <BigButton type="submit" disabled={busy || pending}>{submit}</BigButton>
    </form>
  );
}

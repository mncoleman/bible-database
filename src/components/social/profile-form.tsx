"use client";

import { useState } from "react";
import { CheckRow } from "@/components/check-row";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useSocialAction } from "@/hooks/use-social";
import { useUsernameCheck } from "@/hooks/use-username-check";
import { USERNAME_RULE, usernameFrom } from "@/lib/social/username";
import type { Social } from "@/lib/social/types";

export function ProfileForm({
  profile,
  submit,
  pending = false,
  onSaving,
  onSaved,
}: {
  profile: Social["profile"];
  submit: string;
  /** Whatever follows saving is still going on. */
  pending?: boolean;
  onSaving?: () => void;
  onSaved?: () => void;
}) {
  const { run, busy } = useSocialAction();
  const [name, setName] = useState(profile.name ?? profile.suggestedName);
  const [username, setUsername] = useState(profile.username ?? usernameFrom(profile.name ?? profile.suggestedName));
  // Follows the name until they type one of their own. Until then the server
  // picks, adding a number if this one is taken.
  const [own, setOwn] = useState(!!profile.username);
  const check = useUsernameCheck(username, profile.username);
  // Nothing typed yet, so move on to one that's free.
  if (!own && check.state === "taken") setUsername(check.suggestion);
  const [findable, setFindable] = useState(profile.findable);
  const [shareChapters, setShareChapters] = useState(profile.shareChapters);
  const [showTelegram, setShowTelegram] = useState(profile.showTelegram);

  return (
    <form
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        onSaving?.();
        if (await run("profile", { name, username: own ? username : "", findable, shareChapters, showTelegram })) onSaved?.();
      }}
    >
      <div className="grid gap-2">
        <Label htmlFor="social-name">Name others will see</Label>
        <Input
          id="social-name"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            if (!own) setUsername(usernameFrom(e.target.value));
          }}
          required
          minLength={2}
          maxLength={40}
          autoComplete="name"
        />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="social-username">Bible Tracker username</Label>
        <div className="relative">
          <span aria-hidden className="absolute inset-y-0 left-3 flex items-center text-muted-foreground">
            @
          </span>
          <Input
            id="social-username"
            className="pl-8"
            value={username}
            onChange={(e) => {
              setOwn(true);
              setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""));
            }}
            required
            minLength={3}
            maxLength={20}
            pattern="[a-z][a-z0-9_]{2,19}"
            title={USERNAME_RULE}
            aria-describedby="social-username-status social-username-help"
            aria-invalid={check.state === "taken" || undefined}
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
          />
        </div>
        <p id="social-username-status" role="status" className="text-sm empty:hidden">
          {check.state === "checking" && <span className="text-muted-foreground">Checking…</span>}
          {check.state === "free" && (
            <span className="text-green-700 dark:text-green-400">@{username} is available</span>
          )}
          {check.state === "yours" && <span className="text-muted-foreground">This is your username now</span>}
          {check.state === "taken" && (
            <>
              <span className="text-destructive dark:text-red-400">@{username} is taken.</span>{" "}
              <button
                type="button"
                className="relative z-10 underline underline-offset-4"
                onClick={() => {
                  setOwn(true);
                  setUsername(check.suggestion);
                }}
              >
                Use @{check.suggestion}
              </button>
            </>
          )}
        </p>
        <p id="social-username-help" className="text-xs text-muted-foreground">
          This isn&apos;t your Telegram username, and you don&apos;t need one of those. It tells people with the same
          name apart. {USERNAME_RULE}
        </p>
      </div>
      <div className="grid gap-2">
        <Label id="social-visibility">Profile</Label>
        <Tabs value={findable ? "public" : "private"} onValueChange={(v) => setFindable(v === "public")}>
          <TabsList aria-labelledby="social-visibility" className="relative z-10">
            <TabsTrigger value="private">Private</TabsTrigger>
            <TabsTrigger value="public">Public</TabsTrigger>
          </TabsList>
        </Tabs>
        <p className="text-xs text-muted-foreground">
          {findable
            ? "Your name and username are in the people list, so anyone here can add you. Only friends and groups see your reading."
            : "You're not in the people list. Only people in your groups, or with your invite link, can add you."}
        </p>
      </div>
      <div className="space-y-1">
        <CheckRow
          on={shareChapters}
          onChange={setShareChapters}
          label="Also show the chapters read each day"
        />
        {profile.hasTelegram && (
          <CheckRow
            on={showTelegram}
            onChange={setShowTelegram}
            label="Show your Telegram username, so people can message you there"
          />
        )}
      </div>
      <Button type="submit" disabled={busy || pending || check.state === "taken" || check.state === "checking"} className="relative z-10">
        {submit}
      </Button>
    </form>
  );
}

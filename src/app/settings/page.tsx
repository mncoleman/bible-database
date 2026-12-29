"use client";

import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { Icon } from "@/components/simple/icons";
import { ChevronRight } from "lucide-react";
import { toast } from "sonner";
import { FeedbackButton } from "@/components/feedback-button";
import { PasswordCard } from "@/components/password-card";
import { Choice, List, Loading, Page, Row, Segmented, Sheet, rowClass } from "@/components/simple/ui";
import { ProfileForm } from "@/components/social/profile-form";
import { Notifications, clock } from "@/components/simple/notifications";
import { TelegramButton } from "@/components/telegram-button";
import { ConfirmButton } from "@/components/social/confirm-button";
import { useLogEntries } from "@/hooks/use-log-entries";
import { useMe } from "@/hooks/use-me";
import { useEditReadingPreferences } from "@/hooks/use-reading-preferences";
import { useSocial, useSocialAction } from "@/hooks/use-social";
import { removeDevice } from "@/lib/push-device";
import { useTelegramIdentity, useUnlinkTelegram } from "@/hooks/use-telegram-identity";
import { useUserSettings } from "@/hooks/use-user-settings";
import Bible from "@/lib/bible/bible";
import { bibleAppLabels, bibleVersionLabels } from "@/lib/bible/bible-apps";
import { download } from "@/lib/plan/export";
import { getTranslation, TRANSLATIONS } from "@/lib/read/translations";

type Part = "profile" | "translation" | "app" | "notifications" | "telegram" | "password";

async function signOut(everywhere: boolean) {
  await removeDevice();
  const res = await fetch("/api/auth/logout", { method: "POST", body: JSON.stringify({ everywhere }) }).catch(() => null);
  if (!res?.ok) return void toast.error("That didn't work. Check your connection and try again.");
  // Clear cached data so it doesn't leak to the next user.
  if ("serviceWorker" in navigator) navigator.serviceWorker.controller?.postMessage({ type: "CLEAR_AUTH_CACHE" });
  // A full load, so nothing from this account stays in memory.
  window.location.href = "/";
}

/** Private or public, saved with one tap. */
function PublicSwitch({ isPublic }: { isPublic: boolean }) {
  const { run, busy } = useSocialAction();
  const [picked, setPicked] = useState<boolean | null>(null);
  const now = picked ?? isPublic;
  return (
    <div className="space-y-2">
      <Segmented
        label="Profile visibility"
        value={now ? "public" : "private"}
        options={[
          { value: "private", label: "Private" },
          { value: "public", label: "Public" },
        ]}
        onChange={async (v) => {
          const next = v === "public";
          if (busy || next === now) return;
          setPicked(next);
          if (await run("visibility", { public: next })) toast.success(next ? "Your profile is public" : "Your profile is private");
          setPicked(null);
        }}
      />
      <p className="px-1 text-sm text-muted-foreground">
        {now ? "You're in the people list, so anyone here can add you." : "You're not in the people list."}
      </p>
    </div>
  );
}

export default function SettingsPage() {
  const { data: settings, isLoading } = useUserSettings();
  const { data: social } = useSocial();
  const { data: me } = useMe();
  const { data: entries = [] } = useLogEntries();
  const { data: telegram } = useTelegramIdentity();
  const unlink = useUnlinkTelegram();
  const { prefs, save, busy } = useEditReadingPreferences();
  const { theme = "system", setTheme } = useTheme();
  const [part, setPart] = useState<Part | null>(null);
  const close = () => setPart(null);

  // Password emails, the reader and Telegram sign-in link straight to these.
  useEffect(() => {
    const take = () => {
      const at = { "#password": "password", "#bible-preferences": "translation", "#profile": "profile", "#notifications": "notifications" }[window.location.hash] as Part | undefined;
      if (at) setPart(at);
      if (new URLSearchParams(window.location.search).get("error") === "telegram_already_linked_to_other_account") {
        toast.error("That Telegram account is already linked to another account here.", {
          description: "Sign in with Telegram to open that account.",
          duration: 12000,
        });
      }
      if (window.location.hash || window.location.search) window.history.replaceState(null, "", window.location.pathname);
    };
    take();
    window.addEventListener("hashchange", take);
    return () => window.removeEventListener("hashchange", take);
  }, []);

  const back = { href: "/metrics", label: "You" };
  if (isLoading || !settings) return <Page title="Settings" back={back}><Loading /></Page>;
  const ours = prefs.app === "BIBLETRACKER";

  const exportLog = () => {
    if (!entries.length) return void toast.error("There's no reading to export yet.");
    const lines = [...entries]
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((e) => `${e.date},${Bible.displayVerseRange(e.start_verse_id, e.end_verse_id)}`);
    download(`bible-reading-history-${new Date().toISOString().slice(0, 10)}.csv`, "text/csv", lines.join("\n"));
  };

  return (
    <Page title="Settings" back={back}>
      <List>
        <Row lead={<Icon name="you" />} label="Profile" value={social?.profile.name ?? undefined} onClick={() => setPart("profile")} />
        <Row lead={<Icon name="language" />} label="Translation" value={ours ? getTranslation(prefs.translation)?.short : prefs.version} onClick={() => setPart("translation")} />
        <Row lead={<Icon name="bible" />} label="Read in" value={ours ? "This app" : bibleAppLabels[prefs.app]} onClick={() => setPart("app")} />
        <Row
          lead={<Icon name="bell" />}
          label="Notifications"
          value={telegram?.notify && telegram.reminder ? clock(telegram.reminder) : undefined}
          onClick={() => setPart("notifications")}
        />
      </List>

      <section>
        <h2 className="mb-2.5 text-lg font-semibold tracking-tight">Appearance</h2>
        <Segmented
          label="Appearance"
          value={theme}
          options={[
            { value: "system", label: "Auto" },
            { value: "light", label: "Light" },
            { value: "dark", label: "Dark" },
          ]}
          onChange={setTheme}
        />
      </section>

      <List>
        <Row lead={<Icon name="settings" />} label="Goal, dates and colors" href="/settings/reading" />
      </List>

      <List title="Account">
        <Row lead={<Icon name="telegram" />} label="Telegram" value={telegram ? "Linked" : "Not linked"} onClick={() => setPart("telegram")} />
        {me?.email && <Row lead={<Icon name="lock" />} label="Password" onClick={() => setPart("password")} />}
        <Row lead={<Icon name="bringIn" />} label="Import reading" href="/settings/import" />
        <Row lead={<Icon name="takeOut" />} label="Export reading" trail={null} onClick={exportLog} />
      </List>

      <List title="Help">
        <Row lead={<Icon name="library" />} label="Plans and resources" href="/resources" />
        <li>
          <FeedbackButton
            trigger={
              <button type="button" className={rowClass}>
                <Icon name="feedback" />
                <span className="flex-1">Send feedback</span>
                <ChevronRight aria-hidden className="h-4 w-4 shrink-0 text-muted-foreground/60" />
              </button>
            }
          />
        </li>
        <Row lead={<Icon name="reply" />} label="Your feedback" href="/settings/feedback" />
      </List>

      {me?.isAdmin && (
        <List title="Admin">
          <Row lead={<Icon name="friends" />} label="Users" href="/settings/users" />
          <Row lead={<Icon name="plan" />} label="Plans" href="/settings/plans" />
          <Row lead={<Icon name="settings" />} label="Workflows" href="/settings/workflows" />
        </List>
      )}

      <List>
        <Row label="Sign out" danger onClick={() => signOut(false)} />
      </List>

      <Sheet open={part === "profile"} onClose={close} title="Profile">
        {social?.profile.name && <PublicSwitch isPublic={social.profile.findable} />}
        {social && <ProfileForm profile={social.profile} submit="Save" ownSwitch={!!social.profile.name} onSaved={() => { toast.success("Saved"); close(); }} />}
      </Sheet>
      <Sheet open={part === "translation"} onClose={close} title="Translation">
        <List>
          {ours
            ? TRANSLATIONS.map((t) => (
                <Choice key={t.id} on={prefs.translation === t.id} label={t.short} note={t.name} disabled={busy} onClick={() => { save({ translation: t.id }); close(); }} />
              ))
            : (Object.keys(bibleVersionLabels) as (keyof typeof bibleVersionLabels)[]).map((v) => (
                <Choice key={v} on={prefs.version === v} label={bibleVersionLabels[v]} disabled={busy} onClick={() => { save({ version: v }); close(); }} />
              ))}
        </List>
      </Sheet>
      <Sheet open={part === "app"} onClose={close} title="Read in">
        <List>
          {(Object.keys(bibleAppLabels) as (keyof typeof bibleAppLabels)[]).map((a) => (
            <Choice key={a} on={prefs.app === a} label={a === "BIBLETRACKER" ? "This app" : bibleAppLabels[a]} disabled={busy} onClick={() => { save({ app: a }); close(); }} />
          ))}
        </List>
      </Sheet>
      <Sheet open={part === "notifications"} onClose={close} title="Notifications">
        <Notifications telegram={telegram ?? null} />
      </Sheet>
      <Sheet open={part === "telegram"} onClose={close} title="Telegram">
        {telegram ? (
          <>
            <p className="px-1 text-muted-foreground">
              Linked{telegram.telegram_username ? ` to @${telegram.telegram_username}` : ""}.
            </p>
            {/* Without an email, Telegram is the only way in. */}
            {me?.email && (
              <ConfirmButton
                title="Unlink Telegram?"
                text="You'll sign in with your email instead."
                confirm="Unlink"
                disabled={unlink.isPending}
                onConfirm={() => unlink.mutate(undefined, { onSuccess: () => toast.success("Telegram unlinked"), onError: () => toast.error("That didn't work") })}
              >
                Unlink Telegram
              </ConfirmButton>
            )}
          </>
        ) : (
          <TelegramButton href="/api/auth/telegram/start?link=1&next=/settings">Link Telegram</TelegramButton>
        )}
      </Sheet>
      <Sheet open={part === "password"} onClose={close} title="Password">
        <PasswordCard />
        <ConfirmButton title="Sign out on all devices?" text="You'll need to sign in again everywhere, including here." confirm="Sign out" onConfirm={() => signOut(true)}>
          Sign out on all devices
        </ConfirmButton>
      </Sheet>
    </Page>
  );
}

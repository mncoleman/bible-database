"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { format, addDays, differenceInCalendarDays, parseISO } from "date-fns";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { TelegramButton } from "@/components/telegram-button";
import { Button } from "@/components/ui/button";
import { showGuide } from "@/components/guide";
import { ReadingPreferencesCard } from "@/components/reading-preferences";
import { DateInput } from "@/components/date-input";
import { ColorPicker } from "@/components/color-picker";
import { useUserSettings, useUpdateUserSettings } from "@/hooks/use-user-settings";
import { useLogEntries } from "@/hooks/use-log-entries";
import { useReadingPlan } from "@/hooks/use-reading-plan";
import { planGoals } from "@/lib/plan/pace";
import { fromIso, inGroupPlan, planTitle, shortDate } from "@/lib/plan/plan";
import Bible from "@/lib/bible/bible";
import Link from "next/link";
import { toast } from "sonner";
import { Download } from "lucide-react";
import {
  useTelegramIdentity,
  useUnlinkTelegram,
} from "@/hooks/use-telegram-identity";
import { TelegramNotifications } from "@/components/telegram-notifications";
import { PushNotifications } from "@/components/push-notifications";
import { removeDevice } from "@/lib/push-device";
import { PasswordCard } from "@/components/password-card";
import { onShowAccount } from "@/components/account-link";
import { ProfileForm, Visibility } from "@/components/social/profile-form";
import { useSocial, useSocialAction } from "@/hooks/use-social";
import { useMe } from "@/hooks/use-me";

function ProfileCard() {
  const { data } = useSocial();
  const { run, busy } = useSocialAction();
  // Shown right away; the list behind it catches up.
  const [picked, setPicked] = useState<boolean | null>(null);
  if (!data) return null;
  const hasProfile = !!data.profile.name;
  const isPublic = picked ?? data.profile.findable;
  return (
    <Card id="profile">
      <CardHeader className="flex items-center justify-between gap-3">
        <CardTitle className="text-base">Profile</CardTitle>
        {hasProfile && (
          <Visibility
            isPublic={isPublic}
            onChange={async (next) => {
              if (busy || next === isPublic) return;
              setPicked(next);
              if (await run("visibility", { public: next })) toast.success(next ? "Your profile is public" : "Your profile is private");
              setPicked(null);
            }}
          />
        )}
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-muted-foreground">
          {hasProfile &&
            (isPublic
              ? "Your name and username are in the people list, so anyone here can add you. "
              : "You're not in the people list. ")}
          Only friends and people in your groups see how your reading is going.
        </p>
        <ProfileForm profile={data.profile} submit="Save" ownSwitch={hasProfile} onSaved={() => toast.success("Saved")} />
      </CardContent>
    </Card>
  );
}

export function SettingsForm({ settings }: { settings: NonNullable<ReturnType<typeof useUserSettings>["data"]> }) {
  const { data: logEntries = [] } = useLogEntries();
  const updateSettings = useUpdateUserSettings();

  const [dailyGoal, setDailyGoal] = useState(String(settings.daily_verse_count_goal));
  const [lookBackDate, setLookBackDate] = useState(settings.look_back_date || "");
  const [goalEndDate, setGoalEndDate] = useState(settings.goal_end_date || "");

  const { data: plan } = useReadingPlan();
  const goals = plan ? planGoals(plan) : null;
  const matchesPlan =
    !!goals &&
    dailyGoal === String(goals.daily_verse_count_goal) &&
    lookBackDate === goals.look_back_date &&
    goalEndDate === goals.goal_end_date;

  const [tab, setTab] = useState(
    () => ({ "#bible-preferences": "reading", "#notifications": "notifications" })[window.location.hash] ?? "account"
  );

  useEffect(() => onShowAccount(() => setTab("account")), []);

  // Where linking Telegram comes back to when that Telegram is already taken.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("error") !== "telegram_already_linked_to_other_account") return;
    toast.error("That Telegram account is already linked to another account here.", {
      description: "Sign in with Telegram to open that account.",
      duration: 12000,
    });
    window.history.replaceState(null, "", window.location.pathname);
  }, []);

  // The reader links straight to these. Done once the plan above has loaded,
  // because it pushes them down.
  const planLoaded = plan !== undefined;
  useEffect(() => {
    if (planLoaded && window.location.hash === "#bible-preferences") {
      document.getElementById("bible-preferences")?.scrollIntoView({ block: "center" });
    }
  }, [planLoaded]);

  const TOTAL_VERSES = 31102;

  const computeDailyGoal = useCallback((startDate: string, endDate: string) => {
    if (!startDate || !endDate) return null;
    // Both ends are reading days.
    const days = differenceInCalendarDays(parseISO(endDate), parseISO(startDate)) + 1;
    if (days <= 1) return null;
    return Math.ceil(TOTAL_VERSES / days);
  }, []);

  const { data: telegramIdentity, isLoading: telegramLoading } = useTelegramIdentity();
  const unlinkTelegram = useUnlinkTelegram();
  const { data: me } = useMe();

  const handleTelegramUnlink = async () => {
    try {
      await unlinkTelegram.mutateAsync();
      toast.success("Telegram account unlinked");
    } catch {
      toast.error("Failed to unlink Telegram account");
    }
  };

  const [primaryLight, setPrimaryLight] = useState(settings.primary_light || "0 0% 9%");
  const [accentLight, setAccentLight] = useState(settings.accent_light || "0 0% 96.1%");
  const [chartLight, setChartLight] = useState(settings.chart_light || "12 76% 61%");
  const [primaryDark, setPrimaryDark] = useState(settings.primary_dark || "0 0% 98%");
  const [accentDark, setAccentDark] = useState(settings.accent_dark || "0 0% 14.9%");
  const [chartDark, setChartDark] = useState(settings.chart_dark || "220 70% 50%");

  const debounceRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  const pendingRef = useRef<Record<string, unknown>>({});
  const autosave = useCallback((patch: Record<string, unknown>) => {
    clearTimeout(debounceRef.current);
    // Added to what's waiting, so changing two things quickly saves both.
    Object.assign(pendingRef.current, patch);
    debounceRef.current = setTimeout(() => {
      const changes = pendingRef.current;
      pendingRef.current = {};
      updateSettings.mutate(changes, {
        onError: (error) => toast.error(error.message),
      });
    }, 600);
  }, [updateSettings]);

  const handleExport = () => {
    if (logEntries.length === 0) {
      toast.error("No reading history to export");
      return;
    }

    try {
      const sortedEntries = [...logEntries].sort((a, b) => a.date.localeCompare(b.date));
      const csvContent = sortedEntries
        .map((entry) => {
          const verseRange = Bible.displayVerseRange(entry.start_verse_id, entry.end_verse_id);
          return `${entry.date},${verseRange}`;
        })
        .join("\n");

      const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
      const link = document.createElement("a");
      const url = URL.createObjectURL(blob);
      const timestamp = new Date().toISOString().split("T")[0];

      link.setAttribute("href", url);
      link.setAttribute("download", `bible-reading-history-${timestamp}.csv`);
      link.style.visibility = "hidden";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      toast.success(`Exported ${logEntries.length} entries`);
    } catch {
      toast.error("Failed to export data");
    }
  };

  const handleLogout = async (everywhere = false) => {
    await removeDevice();
    const res = await fetch("/api/auth/logout", { method: "POST", body: JSON.stringify({ everywhere }) }).catch(() => null);
    if (!res?.ok) return void toast.error("That didn't work. Check your connection and try again.");
    // Clear cached data so it doesn't leak to the next user
    if ("serviceWorker" in navigator && navigator.serviceWorker.controller) {
      navigator.serviceWorker.controller.postMessage({ type: "CLEAR_AUTH_CACHE" });
    }
    // A full load, so nothing from this account stays in memory.
    window.location.href = "/";
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Settings</h1>

      <Tabs value={tab} onValueChange={setTab} className="w-full">
        <TabsList className="w-full sm:w-fit">
          <TabsTrigger value="account" className="max-sm:px-1! max-[22rem]:text-xs">Account</TabsTrigger>
          <TabsTrigger value="reading" className="max-sm:px-1! max-[22rem]:text-xs">Reading</TabsTrigger>
          <TabsTrigger value="display" className="max-sm:px-1! max-[22rem]:text-xs">Display</TabsTrigger>
          <TabsTrigger value="notifications" className="max-sm:px-1! max-[22rem]:text-xs">Notifications</TabsTrigger>
        </TabsList>

        <TabsContent value="reading" className="space-y-4 mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Reading Plan</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {plan !== undefined && (
                <div className="space-y-3 rounded-lg border p-4 text-sm">
                  <div className="space-y-1">
                    <p className="font-medium">
                      {!plan
                        ? "You're not on a plan"
                        : inGroupPlan(plan)
                          ? `You're on the ${planTitle(plan)}`
                          : `You're on your ${planTitle(plan).replace("Own", "own")}`}
                    </p>
                    <p className="text-muted-foreground">
                      {matchesPlan
                        ? "The numbers below come from it."
                        : goals
                          ? `The numbers below are your own. The plan's are ${goals.daily_verse_count_goal} verses a day, ${shortDate(fromIso(goals.look_back_date)!, true)} to ${shortDate(fromIso(goals.goal_end_date)!, true)}.`
                          : "The numbers below are your own."}
                    </p>
                    {plan && (
                      <p className="text-muted-foreground">
                        Your goal for each day is the number of verses in that day&apos;s reading.
                      </p>
                    )}
                  </div>
                  <div className="relative z-10 flex flex-wrap gap-2">
                    {goals && !matchesPlan && (
                      <Button
                        size="sm"
                        onClick={() => {
                          setDailyGoal(String(goals.daily_verse_count_goal));
                          setLookBackDate(goals.look_back_date);
                          setGoalEndDate(goals.goal_end_date);
                          autosave(goals);
                        }}
                      >
                        Use the plan&apos;s numbers
                      </Button>
                    )}
                    <Button asChild size="sm" variant="outline">
                      <Link href="/plan">{plan ? "See the plan" : "Choose a plan"}</Link>
                    </Button>
                  </div>
                </div>
              )}
              <div className="grid gap-2">
                <Label htmlFor="dailyGoal">Verses per day</Label>
                <Input
                  id="dailyGoal"
                  type="number"
                  min={1}
                  max={31102}
                  value={dailyGoal}
                  onChange={(e) => {
                    setDailyGoal(e.target.value);
                    const v = Number(e.target.value);
                    if (Number.isInteger(v) && v >= 1 && v <= 31102) autosave({ daily_verse_count_goal: v });
                  }}
                  onBlur={() => {
                    const v = Math.max(1, Math.min(31102, Math.round(Number(dailyGoal)) || settings.daily_verse_count_goal));
                    if (String(v) === dailyGoal) return;
                    setDailyGoal(String(v));
                    autosave({ daily_verse_count_goal: v });
                  }}
                />
                <p className="text-xs text-muted-foreground">
                  86 verses/day = read the whole Bible in 1 year
                </p>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="lookBackDate">Start date</Label>
                <DateInput
                  id="lookBackDate"
                  value={lookBackDate}
                  onChange={(newDate) => {
                    setLookBackDate(newDate);
                    const computed = computeDailyGoal(newDate, goalEndDate);
                    if (computed) {
                      setDailyGoal(String(computed));
                      autosave({ look_back_date: newDate || null, daily_verse_count_goal: computed });
                    } else {
                      autosave({ look_back_date: newDate || null });
                    }
                  }}
                />
                <p className="text-xs text-muted-foreground">
                  Entries before this date are excluded from progress calculations.
                </p>
                {lookBackDate && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="-ml-3 w-fit"
                    onClick={() => {
                      setLookBackDate("");
                      autosave({ look_back_date: null });
                    }}
                  >
                    Clear
                  </Button>
                )}
              </div>
              <div className="grid gap-2">
                <Label htmlFor="goalEndDate">End date</Label>
                <DateInput
                  id="goalEndDate"
                  value={goalEndDate}
                  min={format(addDays(new Date(), 1), "yyyy-MM-dd")}
                  onChange={(newDate) => {
                    setGoalEndDate(newDate);
                    const computed = computeDailyGoal(lookBackDate, newDate);
                    if (computed) {
                      setDailyGoal(String(computed));
                      autosave({ goal_end_date: newDate || null, daily_verse_count_goal: computed });
                    } else {
                      autosave({ goal_end_date: newDate || null });
                    }
                  }}
                />
                <p className="text-xs text-muted-foreground">
                  Your daily verse requirement is calculated from your plan dates.
                </p>
                {goalEndDate && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="-ml-3 w-fit"
                    onClick={() => {
                      setGoalEndDate("");
                      autosave({ goal_end_date: null });
                    }}
                  >
                    Clear
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>

          <ReadingPreferencesCard />

        </TabsContent>

        <TabsContent value="display" className="space-y-4 mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Theme</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">
                Use the theme toggle in the navigation bar to switch between
                light and dark mode.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Custom Colors</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-3">
                <p className="text-sm font-semibold">Light Mode</p>
                <div className="space-y-3 pl-2">
                  <ColorPicker
                    label="Primary"
                    value={primaryLight}
                    onChange={(v) => { setPrimaryLight(v); autosave({ primary_light: v }); }}
                    defaultValue="0 0% 9%"
                  />
                  <ColorPicker
                    label="Accent"
                    value={accentLight}
                    onChange={(v) => { setAccentLight(v); autosave({ accent_light: v }); }}
                    defaultValue="0 0% 96.1%"
                  />
                  <ColorPicker
                    label="Charts & Goal Line"
                    value={chartLight}
                    onChange={(v) => { setChartLight(v); autosave({ chart_light: v }); }}
                    defaultValue="12 76% 61%"
                  />
                </div>
              </div>

              <div className="space-y-3">
                <p className="text-sm font-semibold">Dark Mode</p>
                <div className="space-y-3 pl-2">
                  <ColorPicker
                    label="Primary"
                    value={primaryDark}
                    onChange={(v) => { setPrimaryDark(v); autosave({ primary_dark: v }); }}
                    defaultValue="0 0% 98%"
                  />
                  <ColorPicker
                    label="Accent"
                    value={accentDark}
                    onChange={(v) => { setAccentDark(v); autosave({ accent_dark: v }); }}
                    defaultValue="0 0% 14.9%"
                  />
                  <ColorPicker
                    label="Charts & Goal Line"
                    value={chartDark}
                    onChange={(v) => { setChartDark(v); autosave({ chart_dark: v }); }}
                    defaultValue="220 70% 50%"
                  />
                </div>
              </div>

            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Install as App</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-muted-foreground">
                Add Bible Tracker to your home screen for a native app experience with offline access.
              </p>

              <div className="space-y-4 text-sm">
                <div>
                  <p className="font-semibold mb-2">iOS (iPhone/iPad)</p>
                  <ol className="list-decimal list-inside space-y-1 text-muted-foreground">
                    <li>Open this page in Safari</li>
                    <li>Tap the Share button (square with arrow)</li>
                    <li>Scroll down and tap <strong>Add to Home Screen</strong></li>
                    <li>Tap <strong>Add</strong> to confirm</li>
                  </ol>
                </div>

                <div>
                  <p className="font-semibold mb-2">Android</p>
                  <ol className="list-decimal list-inside space-y-1 text-muted-foreground">
                    <li>Open this page in Chrome</li>
                    <li>Tap the menu (three dots)</li>
                    <li>Tap <strong>Add to Home screen</strong> or <strong>Install app</strong></li>
                    <li>Tap <strong>Add</strong> or <strong>Install</strong> to confirm</li>
                  </ol>
                </div>

                <div>
                  <p className="font-semibold mb-2">Desktop (Chrome/Edge)</p>
                  <ol className="list-decimal list-inside space-y-1 text-muted-foreground">
                    <li>Look for the install icon in the address bar</li>
                    <li>Click <strong>Install</strong> or use the browser menu</li>
                    <li>The app will open in its own window</li>
                  </ol>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="notifications" className="space-y-4 mt-4">
          <p className="text-sm text-muted-foreground">
            Friend requests, people joining your groups, and replies to your feedback.
          </p>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">This device</CardTitle>
            </CardHeader>
            <CardContent>
              <PushNotifications />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Telegram</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {telegramLoading ? (
                <p className="text-sm text-muted-foreground">Loading…</p>
              ) : telegramIdentity ? (
                <TelegramNotifications on={telegramIdentity.notify} />
              ) : (
                <>
                  <p className="text-sm">Link your Telegram account to get them from Bible Bot.</p>
                  <TelegramButton href="/api/auth/telegram/start?link=1&next=/settings">Link Telegram</TelegramButton>
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="account" className="space-y-4 mt-4">
          <ProfileCard />

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Guide</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-muted-foreground">A quick look at the tracker&apos;s main features.</p>
              <Button variant="outline" onClick={showGuide}>
                Show the guide
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Data Management</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <p className="text-sm font-semibold">Import</p>
                <p className="text-sm text-muted-foreground">
                  Import reading history from a CSV file.
                </p>
                <Button variant="outline" asChild>
                  <Link href="/settings/import">Import CSV</Link>
                </Button>
              </div>

              <div className="space-y-2">
                <p className="text-sm font-semibold">Export</p>
                <p className="text-sm text-muted-foreground">
                  Export your reading history as a CSV file ({logEntries.length} entries).
                </p>
                <Button variant="outline" onClick={handleExport} disabled={logEntries.length === 0}>
                  <Download className="mr-2 h-4 w-4" />
                  Export CSV
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Telegram</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {telegramLoading ? (
                <p className="text-sm text-muted-foreground">Loading...</p>
              ) : telegramIdentity ? (
                <>
                  <p className="text-sm text-muted-foreground">
                    {(() => {
                      const label = telegramIdentity.telegram_username
                        ? `@${telegramIdentity.telegram_username}`
                        : telegramIdentity.first_name?.trim() || null;
                      return label ? (
                        <>
                          Linked as{" "}
                          <span className="text-foreground font-medium">{label}</span>.
                        </>
                      ) : (
                        <>Telegram account linked.</>
                      );
                    })()}{" "}
                    You can sign in with Telegram from the login screen.
                  </p>
                  {/* Without an email, Telegram is the only way in. */}
                  {me?.email && <Button
                    variant="outline"
                    onClick={handleTelegramUnlink}
                    disabled={unlinkTelegram.isPending}
                  >
                    {unlinkTelegram.isPending ? "Unlinking..." : "Unlink Telegram"}
                  </Button>}
                </>
              ) : (
                <>
                  <p className="text-sm text-muted-foreground">
                    Link your Telegram account to sign in with one tap.
                  </p>
                  <TelegramButton href="/api/auth/telegram/start?link=1&next=/settings">Link Telegram</TelegramButton>
                </>
              )}
            </CardContent>
          </Card>

          <PasswordCard />

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Account</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" onClick={() => handleLogout()}>
                  Sign Out
                </Button>
                <Button variant="outline" onClick={() => handleLogout(true)}>
                  Sign out on all devices
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

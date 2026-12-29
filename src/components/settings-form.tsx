"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { format, addDays, differenceInCalendarDays, parseISO } from "date-fns";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { ReadingPreferencesCard } from "@/components/reading-preferences";
import { DateInput } from "@/components/date-input";
import { ColorPicker } from "@/components/color-picker";
import { useUserSettings, useUpdateUserSettings } from "@/hooks/use-user-settings";
import { useReadingPlan } from "@/hooks/use-reading-plan";
import { planGoals } from "@/lib/plan/pace";
import { fromIso, inGroupPlan, planTitle, shortDate } from "@/lib/plan/plan";
import Link from "next/link";
import { toast } from "sonner";

/** Goal, dates, Bible preferences and colors. */
export function SettingsForm({ settings }: { settings: NonNullable<ReturnType<typeof useUserSettings>["data"]> }) {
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

  const [tab, setTab] = useState("reading");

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

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Reading and colors</h1>

      <Tabs value={tab} onValueChange={setTab} className="w-full">
        <TabsList className="w-full sm:w-fit">
          <TabsTrigger value="reading" className="max-sm:px-1! max-[22rem]:text-xs">Reading</TabsTrigger>
          <TabsTrigger value="display" className="max-sm:px-1! max-[22rem]:text-xs">Display</TabsTrigger>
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
      </Tabs>
    </div>
  );
}

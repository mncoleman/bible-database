"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, ChevronUp } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToday } from "@/hooks/use-today";
import { MONTHS, PLAN_LENGTHS, count, currentCycle, cycleByKey, dateOf, shortDate } from "@/lib/plan/plan";
import { addPlan, movePlan, renamePlan, setPlanActive, type PlanView } from "./actions";

type Act = (fn: () => Promise<{ ok: boolean; message: string }>, after?: () => void) => void;

const startsText = (months: number) =>
  months === 12
    ? "Starts every January"
    : months === 1
      ? "Starts every month"
      : `Starts ${Array.from({ length: 12 / months }, (_, i) => MONTHS[i * months].slice(0, 3)).join(", ")}`;

export function PlansClient({ plans }: { plans: PlanView[] }) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [name, setName] = useState("");
  const [months, setMonths] = useState("3");
  const act: Act = (fn, after) =>
    start(async () => {
      try {
        const r = await fn();
        (r.ok ? toast.success : toast.error)(r.message, { duration: r.ok ? 2500 : 8000 });
        if (r.ok) after?.();
        router.refresh();
      } catch (e) {
        toast.error((e as Error).message);
      }
    });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Plans</h1>
        <p className="text-sm text-muted-foreground">
          The group&apos;s plans, in the order the monthly poll lists them. Each one starts over by itself, every year.
        </p>
      </div>

      <Card>
        <CardContent className="divide-y divide-foreground/10">
          {plans.map((p, i) => (
            <Row
              key={`${p.id}-${p.name}`}
              p={p}
              first={i === 0}
              last={i === plans.length - 1}
              busy={busy}
              act={act}
            />
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Add a plan</CardTitle>
          <p className="text-sm text-muted-foreground">
            The length can&apos;t be changed later, because people&apos;s dates depend on it.
          </p>
        </CardHeader>
        <CardContent>
          <form
            className="relative z-10 grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
            onSubmit={(e) => {
              e.preventDefault();
              act(() => addPlan(name, +months), () => setName(""));
            }}
          >
            <div className="grid gap-2">
              <Label htmlFor="plan-name">Name</Label>
              <Input id="plan-name" value={name} maxLength={30} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="grid gap-2">
              <Label>Length</Label>
              <Select value={months} onValueChange={(v) => v && setMonths(v)}>
                <SelectTrigger aria-label="Length" className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {PLAN_LENGTHS.map((m) => (
                    <SelectItem key={m} value={String(m)}>{count(m, "month")}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button type="submit" disabled={busy || !name.trim()}>Add plan</Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

function Row({ p, first, last, busy, act }: { p: PlanView; first: boolean; last: boolean; busy: boolean; act: Act }) {
  const today = useToday();
  const [name, setName] = useState(p.name);
  const plan = today === null ? null : cycleByKey(`${p.id}-${dateOf(today).y}-1`)?.plan;
  const now = plan && currentCycle(plan, today!);
  return (
    <div className="space-y-2 py-4 first:pt-0 last:pb-0">
      <form
        className="relative z-10 flex flex-wrap items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          act(() => renamePlan(p.id, name));
        }}
      >
        <Input
          aria-label={`Name of ${p.name}`}
          value={name}
          maxLength={30}
          onChange={(e) => setName(e.target.value)}
          className="min-w-0 flex-1 basis-40"
        />
        {name.trim() !== p.name && (
          <Button type="submit" size="sm" disabled={busy || !name.trim()}>Save</Button>
        )}
        <div className="flex items-center gap-1">
          <Button type="button" variant="ghost" size="icon" aria-label={`Move ${p.name} up`} disabled={busy || first} onClick={() => act(() => movePlan(p.id, -1))}>
            <ChevronUp className="h-4 w-4" />
          </Button>
          <Button type="button" variant="ghost" size="icon" aria-label={`Move ${p.name} down`} disabled={busy || last} onClick={() => act(() => movePlan(p.id, 1))}>
            <ChevronDown className="h-4 w-4" />
          </Button>
        </div>
        <Badge variant={p.active ? "default" : "secondary"}>{p.active ? "On" : "Off"}</Badge>
        <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => act(() => setPlanActive(p.id, !p.active))}>
          {p.active ? "Turn off" : "Turn on"}
        </Button>
      </form>
      <p className="text-sm text-muted-foreground">
        {count(p.months, "month")}. {startsText(p.months)}.
        {now && ` Now ${shortDate(now.start)} to ${shortDate(now.end, true)}.`}
        {p.people > 0 && ` ${count(p.people, "saved plan")}.`}
        {!p.active && " Left out of the poll and the plan choices. Anyone already on it keeps it."}
      </p>
    </div>
  );
}

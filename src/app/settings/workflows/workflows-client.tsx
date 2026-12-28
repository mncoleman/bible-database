"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { format } from "date-fns";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { DateButton } from "@/components/plan/date-button";
import { Textarea } from "@/components/textarea";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { fromIso, localToday, toIso } from "@/lib/plan/plan";
import type { AdventConfig, PollConfig, WorkflowRun, WorkflowView } from "@/lib/workflows/types";
import { runWorkflow, saveWorkflow, setWorkflowEnabled } from "./actions";

const ZONES: [string, string][] = [
  ["America/New_York", "Eastern"],
  ["America/Chicago", "Central"],
  ["America/Denver", "Mountain"],
  ["America/Los_Angeles", "Pacific"],
];

const TIMES = Array.from({ length: 48 }, (_, i) => {
  const h = Math.floor(i / 2);
  const m = i % 2 ? "30" : "00";
  return {
    value: `${String(h).padStart(2, "0")}:${m}`,
    label: `${h % 12 || 12}:${m} ${h < 12 ? "AM" : "PM"}`,
  };
});

export function WorkflowsClient({
  workflows,
  schedulerOn,
}: {
  workflows: WorkflowView[];
  schedulerOn: boolean;
}) {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link href="/settings" className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="mr-1 h-4 w-4" /> Settings
      </Link>
      <div>
        <h1 className="text-2xl font-bold">Workflows</h1>
        <p className="text-sm text-muted-foreground">
          Telegram posts this app sends on a schedule. If one fails, Bible Bot messages you.
        </p>
      </div>
      {!schedulerOn && (
        <p className="rounded-xl border border-foreground/15 px-4 py-3 text-sm">
          Scheduled posts are off on this server. Test and manual posts still work.
        </p>
      )}
      {workflows.map((w) =>
        w.key === "challenge-poll" ? (
          <PollCard key={`${w.key}${JSON.stringify(w.config)}`} w={w} />
        ) : (
          <AdventCard key={`${w.key}${JSON.stringify(w.config)}`} w={w} />
        )
      )}
    </div>
  );
}

function Shell({
  w,
  title,
  when,
  config,
  children,
}: {
  w: WorkflowView;
  title: string;
  when: string;
  config: PollConfig | AdventConfig;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [confirm, setConfirm] = useState(false);
  const dirty = JSON.stringify(config) !== JSON.stringify(w.config);
  const act = (fn: () => Promise<{ ok: boolean; message: string }>) =>
    start(async () => {
      try {
        const r = await fn();
        (r.ok ? toast.success : toast.error)(r.message, { duration: r.ok ? 2500 : 8000 });
        router.refresh();
      } catch (e) {
        toast.error((e as Error).message);
      }
    });

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <CardTitle className="text-lg">{title}</CardTitle>
            <p className="text-sm text-muted-foreground">{when}</p>
          </div>
          <div className="relative z-10 flex items-center gap-3">
            <Badge variant={w.enabled ? "default" : "secondary"}>{w.enabled ? "On" : "Off"}</Badge>
            <Button size="sm" variant="outline" disabled={busy} onClick={() => act(() => setWorkflowEnabled(w.key, !w.enabled))}>
              {w.enabled ? "Turn off" : "Turn on"}
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="relative z-10 space-y-4">{children}</div>
        <div className="relative z-10 flex flex-wrap gap-2">
          <Button disabled={busy || !dirty} onClick={() => act(() => saveWorkflow(w.key, config))}>
            Save
          </Button>
          <Button variant="outline" disabled={busy || dirty || !w.config.test_chat_id} onClick={() => act(() => runWorkflow(w.key, true))}>
            Send a test
          </Button>
          <Button variant="outline" disabled={busy || dirty || !w.config.chat_id} onClick={() => setConfirm(true)}>
            Post now
          </Button>
        </div>
        <div className="space-y-2">
          <p className="text-sm font-medium">If it went out today</p>
          <p className="whitespace-pre-line rounded-lg bg-foreground/5 p-3 text-sm">{w.preview}</p>
        </div>
        <Runs runs={w.runs} />
      </CardContent>
      <Dialog open={confirm} onOpenChange={setConfirm}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Post to the group now?</DialogTitle>
            <DialogDescription>
              This goes to the real chat right away, on top of the scheduled post.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirm(false)}>Cancel</Button>
            <Button
              onClick={() => {
                setConfirm(false);
                act(() => runWorkflow(w.key, false));
              }}
            >
              Post now
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}

function Runs({ runs }: { runs: WorkflowRun[] }) {
  if (!runs.length) return <p className="text-sm text-muted-foreground">It hasn&apos;t run here yet.</p>;
  const label = { running: "Interrupted", ok: "Sent", skipped: "Nothing sent", failed: "Failed" };
  return (
    <div className="space-y-2">
      <p className="text-sm font-medium">Recent runs</p>
      <ul className="divide-y divide-foreground/10 text-sm">
        {runs.map((r) => (
          <li key={r.id} className="flex flex-wrap gap-x-3 py-1.5">
            <span className="w-32 text-muted-foreground tabular-nums" suppressHydrationWarning>
              {format(new Date(r.started_at), "MMM d, h:mm a")}
            </span>
            <span className={r.status === "failed" ? "font-medium text-destructive dark:text-red-400" : "font-medium"}>
              {label[r.status]}
            </span>
            <span className="min-w-0 flex-1 basis-48 break-words text-muted-foreground">{r.detail}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Text({ id, label, value, onChange }: { id: string; label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}

function Pick({ label, value, options, onChange }: { label: string; value: string; options: [string, string][]; onChange: (v: string) => void }) {
  const list = options.some(([v]) => v === value) ? options : [...options, [value, value] as [string, string]];
  return (
    <div className="grid gap-2">
      <Label>{label}</Label>
      <Select value={value} onValueChange={(v) => v && onChange(v)}>
        <SelectTrigger aria-label={label} className="w-full"><SelectValue /></SelectTrigger>
        <SelectContent>
          {list.map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
  );
}

const yesNo: [string, string][] = [["yes", "Yes"], ["no", "No"]];
const timeOptions = TIMES.map((t): [string, string] => [t.value, t.label]);

function Shared<T extends PollConfig | AdventConfig>({ id, c, set }: { id: string; c: T; set: (c: T) => void }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Text id={`${id}-chat`} label="Group chat ID" value={c.chat_id} onChange={(chat_id) => set({ ...c, chat_id })} />
      <Text id={`${id}-test`} label="Test chat ID" value={c.test_chat_id} onChange={(test_chat_id) => set({ ...c, test_chat_id })} />
      <Pick label="Time" value={c.time} options={timeOptions} onChange={(time) => set({ ...c, time })} />
      <Pick label="Time zone" value={c.timezone} options={ZONES} onChange={(timezone) => set({ ...c, timezone })} />
    </div>
  );
}

function PollCard({ w }: { w: Extract<WorkflowView, { key: "challenge-poll" }> }) {
  const [c, set] = useState(w.config);
  return (
    <Shell w={w} config={c} title="Monthly challenge poll" when="The 1st of every month">
      <Shared id="poll" c={c} set={set} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Text id="poll-button" label="Button text" value={c.button_text} onChange={(button_text) => set({ ...c, button_text })} />
        <Text id="poll-url" label="Button link" value={c.button_url} onChange={(button_url) => set({ ...c, button_url })} />
        <Pick label="Pin it and unpin the last one" value={c.pin ? "yes" : "no"} options={yesNo} onChange={(v) => set({ ...c, pin: v === "yes" })} />
      </div>
    </Shell>
  );
}

const toLines = (p: AdventConfig["plans"][number]) =>
  p.readings.map((r) => (r.title ? `${r.refs} | ${r.title}` : r.refs)).join("\n");

function AdventCard({ w }: { w: Extract<WorkflowView, { key: "advent-readings" }> }) {
  const [c, set] = useState(w.config);
  const [text, setText] = useState(() => w.config.plans.map(toLines));
  const start = fromIso(c.start_date);
  const today = localToday();
  const setPlan = (i: number, patch: Partial<AdventConfig["plans"][number]>) =>
    set({ ...c, plans: c.plans.map((p, j) => (j === i ? { ...p, ...patch } : p)) });

  return (
    <Shell w={w} config={c} title="Advent readings" when="Every day from the start date until the readings run out">
      <Shared id="advent" c={c} set={set} />
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid gap-2">
          <Label>First day</Label>
          <DateButton
            label={start === null ? "Not set" : "Start"}
            value={start ?? today}
            today={today}
            onChange={(d) => set({ ...c, start_date: toIso(d) })}
          />
        </div>
        <Pick label="Show reading titles" value={c.show_titles ? "yes" : "no"} options={yesNo} onChange={(v) => set({ ...c, show_titles: v === "yes" })} />
      </div>
      {c.plans.map((p, i) => (
        <div key={i} className="space-y-3 border-t border-foreground/10 pt-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Text id={`plan-${i}`} label="Plan name" value={p.name} onChange={(name) => setPlan(i, { name })} />
            <Pick label="Include in the message" value={p.send ? "yes" : "no"} options={yesNo} onChange={(v) => setPlan(i, { send: v === "yes" })} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor={`readings-${i}`}>
              Readings <span className="font-normal text-muted-foreground">(one line per day: reading | title)</span>
            </Label>
            <Textarea
              id={`readings-${i}`}
              rows={8}
              value={text[i]}
              onChange={(e) => {
                const v = e.target.value;
                setText(text.map((t, j) => (j === i ? v : t)));
                setPlan(i, {
                  readings: v.trimEnd().split("\n").map((line) => {
                    const [refs, ...title] = line.split("|");
                    return { refs: refs.trim(), title: title.join("|").trim() };
                  }),
                });
              }}
            />
          </div>
        </div>
      ))}
      <Button
        variant="outline"
        size="sm"
        onClick={() => {
          set({ ...c, plans: [...c.plans, { name: "New plan", send: true, readings: [] }] });
          setText([...text, ""]);
        }}
      >
        Add a plan
      </Button>
    </Shell>
  );
}

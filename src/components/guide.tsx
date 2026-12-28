"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Dialog as DialogPrimitive } from "radix-ui";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useMe } from "@/hooks/use-me";
import { keptInvite } from "@/lib/social/invite";
import { useUpdateUserSettings, useUserSettings } from "@/hooks/use-user-settings";

type Step = {
  path: string;
  /** The data-guide value of the thing to point at. */
  target?: string;
  title: string;
  text: string;
};

const STEPS: Step[] = [
  {
    path: "/today",
    title: "Welcome to your reading tracker",
    text: "Here's a quick look at the main features. You can skip it now and see it again from Settings.",
  },
  {
    path: "/today",
    target: "log",
    title: "Log what you read",
    text: "After you read, add the chapters or verses here. Everything else in the tracker is worked out from this log.",
  },
  {
    path: "/plan",
    target: "plan",
    title: "Follow a plan",
    text: "Join one of the group's plans and read it in whatever order suits you, or build your own. Each day's chapters will show up on Today, and marking them read logs them for you.",
  },
  {
    path: "/checklist",
    target: "checklist",
    title: "Check off chapters",
    text: "Open a book and tap a chapter to log it for today. Tap it again to undo.",
  },
  {
    path: "/progress",
    target: "progress",
    title: "See your progress",
    text: "How much of the Bible you've read, and how much you need to read each day to finish on time.",
  },
  {
    path: "/today",
    target: "more",
    title: "Everything else",
    text: "Under More you'll find Friends, where you can share your progress and join groups, along with charts and Settings, where you set your daily goal and finish date.",
  },
];

// The guide only starts by itself here, so it never interrupts someone who is
// reading or building a plan.
const STARTS_ON = ["/today", "/books", "/checklist", "/calendar", "/progress", "/metrics"];

const SHOW = "show-guide";
export const showGuide = () => window.dispatchEvent(new Event(SHOW));

export function Guide() {
  const pathname = usePathname();
  const { data: me } = useMe();
  const { data: settings } = useUserSettings();
  const save = useUpdateUserSettings();
  const [asked, setAsked] = useState(false);
  const [running, setRunning] = useState(false);
  const [closed, setClosed] = useState(false);

  useEffect(() => {
    const show = () => setAsked(true);
    window.addEventListener(SHOW, show);
    return () => window.removeEventListener(SHOW, show);
  }, []);

  // null means no settings saved yet; undefined means we don't know.
  const isNew = !!me && (settings === null || settings?.guide_done === false);
  if (!running && !closed && isNew && !keptInvite() && STARTS_ON.includes(pathname)) setRunning(true);
  if (!me || !(asked || running)) return null;

  return (
    <GuideSteps
      onClose={() => {
        setAsked(false);
        setRunning(false);
        setClosed(true);
        if (isNew) save.mutate({ guide_done: true }, { onError: (e) => toast.error(e.message) });
      }}
    />
  );
}

type Box = { top: number; left: number; width: number; height: number };
const PAD = 6;
const GAP = 12;

function GuideSteps({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const pathname = usePathname();
  const [i, setI] = useState(0);
  const [box, setBox] = useState<Box | null>(null);
  const [top, setTop] = useState<number | null>(null);
  const card = useRef<HTMLDivElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  const step = STEPS[i];
  const last = i === STEPS.length - 1;

  useEffect(() => {
    if (pathname !== step.path) router.replace(step.path);
  }, [pathname, step.path, router]);

  // Follows the target every frame: the page may still be loading or sliding in.
  useEffect(() => {
    let frame = 0;
    let scrolledTo: Element | null = null;
    let seen = "";
    const follow = () => {
      frame = requestAnimationFrame(follow);
      const el = step.target
        ? [...document.querySelectorAll(`[data-guide="${step.target}"]`)].find((e) => e.getClientRects().length > 0)
        : undefined;
      if (el && el !== scrolledTo) {
        scrolledTo = el;
        el.scrollIntoView({ block: "center" });
      }
      const r = el?.getBoundingClientRect();
      const height = card.current?.offsetHeight ?? 0;
      const vh = window.innerHeight;
      const key = [r?.top, r?.left, r?.width, r?.height, height, vh].join();
      if (key === seen) return;
      seen = key;
      if (!r) {
        setBox(null);
        setTop((vh - height) / 2);
        return;
      }
      const b = { top: r.top - PAD, left: r.left - PAD, width: r.width + PAD * 2, height: r.height + PAD * 2 };
      setBox(b);
      const below = b.top + b.height + GAP;
      const above = b.top - GAP - height;
      setTop(below + height <= vh - GAP ? below : above >= GAP ? above : vh - height - GAP);
    };
    follow();
    return () => cancelAnimationFrame(frame);
  }, [step]);

  const finish = () => {
    if (last && pathname !== "/today") router.replace("/today");
    onClose();
  };

  return (
    <DialogPrimitive.Root open onOpenChange={(open) => !open && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className={box ? "fixed inset-0 z-[60]" : "fixed inset-0 z-[60] bg-black/60"} />
        {box && (
          <div
            aria-hidden
            className="pointer-events-none fixed z-[60] rounded-xl ring-2 ring-white shadow-[0_0_0_200vmax_rgb(0_0_0/0.6)]"
            style={box}
          />
        )}
        <DialogPrimitive.Content
          ref={card}
          onInteractOutside={(e) => e.preventDefault()}
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            next.current?.focus();
          }}
          className="fixed z-[61] w-[min(22rem,calc(100vw-2rem))] space-y-4 rounded-xl border bg-popover p-5 text-popover-foreground shadow-lg outline-none"
          style={{
            top: top ?? 0,
            visibility: top === null ? "hidden" : undefined,
            left: box
              ? `clamp(1rem, ${box.left + box.width / 2}px - min(11rem, 50vw - 1rem), 100vw - 1rem - min(22rem, 100vw - 2rem))`
              : "calc(50vw - min(11rem, 50vw - 1rem))",
          }}
        >
          <div className="space-y-1.5" aria-live="polite">
            <DialogPrimitive.Title className="font-semibold">{step.title}</DialogPrimitive.Title>
            <DialogPrimitive.Description className="text-sm text-muted-foreground">
              {step.text}
            </DialogPrimitive.Description>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-muted-foreground tabular-nums">
              {i + 1} of {STEPS.length}
            </span>
            <div className="flex gap-2">
              {i === 0 ? (
                <Button variant="ghost" size="sm" onClick={onClose}>
                  Skip
                </Button>
              ) : (
                <Button variant="ghost" size="sm" onClick={() => setI(i - 1)}>
                  Back
                </Button>
              )}
              <Button ref={next} size="sm" onClick={() => (last ? finish() : setI(i + 1))}>
                {last ? "Done" : "Next"}
              </Button>
            </div>
          </div>
          {i > 0 && !last && (
            <button
              type="button"
              onClick={onClose}
              className="text-xs text-muted-foreground underline-offset-4 hover:underline"
            >
              Skip the rest
            </button>
          )}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

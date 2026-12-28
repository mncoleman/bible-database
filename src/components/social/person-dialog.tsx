"use client";

import { Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import { day, lastRead, standing } from "@/lib/social/standing";
import type { Person } from "@/lib/social/types";
import { cn } from "@/lib/utils";

/** Someone's profile, opened from their name. */
export function PersonDialog({ person: p, you }: { person: Person; you: boolean }) {
  const s = standing(p);
  return (
    <Dialog>
      <DialogTrigger asChild>
        <button
          type="button"
          className="relative z-10 text-left font-medium break-words underline-offset-4 hover:underline"
        >
          {p.name}
        </button>
      </DialogTrigger>
      <DialogContent className="max-h-[85dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="break-words">{p.name}</DialogTitle>
          <DialogDescription className="break-all">{p.username ? `@${p.username}` : "Profile"}</DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className={cn("font-medium", s.tone ?? "text-muted-foreground")}>{s.text}</span>
            <span className="text-muted-foreground tabular-nums">{p.percent}% read</span>
          </div>
          <Progress value={p.percent} className="h-1.5 bg-muted" aria-label={`${p.percent}% read`} />
          <p className="text-sm text-muted-foreground">{p.plan ? `${p.plan}. ${lastRead(p)}` : lastRead(p)}</p>
        </div>
        {p.chapters && (
          <div className="text-sm">
            <h3 className="font-medium">Read this week</h3>
            {p.chapters.length ? (
              <ul className="mt-2 space-y-1">
                {p.chapters.map((c) => (
                  <li key={c.date} className="flex gap-3">
                    <span className="w-14 shrink-0 text-muted-foreground">{day(c.date)}</span>
                    <span className="min-w-0">{c.text}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-muted-foreground">Nothing in the last seven days.</p>
            )}
          </div>
        )}
        {p.telegram && (
          <div className="space-y-2">
            <p className="text-sm break-all text-muted-foreground">Telegram: @{p.telegram}</p>
            {!you && (
              <Button asChild className="w-full">
                <a href={`https://t.me/${encodeURIComponent(p.telegram)}`} target="_blank" rel="noopener noreferrer">
                  <Send className="mr-2 h-4 w-4" />
                  Message on Telegram
                </a>
              </Button>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

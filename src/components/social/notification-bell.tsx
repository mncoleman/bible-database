"use client";

import Link from "next/link";
import { useState } from "react";
import { Bell } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useMarkSeen, useNotices } from "@/hooks/use-social";
import type { Notice } from "@/lib/social/types";
import { cn } from "@/lib/utils";

const text = (n: Notice) =>
  n.kind === "reply"
    ? "Your feedback has a reply"
    : n.kind === "request"
      ? `${n.name} wants to be friends`
      : n.kind === "accepted"
        ? `You and ${n.name} are now friends`
        : `${n.name} joined ${n.group!.name}`;

const href = (n: Notice) =>
  n.kind === "reply" ? `/settings/feedback#${n.name}` : n.group ? `/groups/${n.group.id}` : "/friends";

export function NotificationBell() {
  const { data: notices = [] } = useNotices();
  const markSeen = useMarkSeen();
  const [open, setOpen] = useState(false);
  const fresh = notices.filter((n) => n.isNew).length;

  const change = (next: boolean) => {
    setOpen(next);
    // Marked as seen on the way out, so new ones stand out while it's open.
    if (!next && fresh) markSeen(notices[0].at);
  };

  return (
    <Popover open={open} onOpenChange={change}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative"
          aria-label={fresh ? `Notifications, ${fresh} new` : "Notifications"}
        >
          <Bell className="h-4 w-4" />
          {fresh > 0 && (
            <span
              aria-hidden
              className="absolute top-0.5 right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[0.625rem] leading-none font-semibold text-white"
            >
              {fresh > 9 ? "9+" : fresh}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="center"
        // Equal margins, so on a phone the list sits in the middle of the screen.
        collisionPadding={16}
        className="max-h-[70vh] w-[calc(100vw-32px)] overflow-y-auto p-2 sm:w-80"
      >
        <h2 className="px-2 py-1.5 text-sm font-semibold">Notifications</h2>
        {notices.length ? (
          <ul>
            {notices.map((n) => (
              <li key={n.id}>
                <Link
                  href={href(n)}
                  onClick={() => change(false)}
                  className="flex items-start gap-2.5 rounded-md px-2 py-2 text-sm hover:bg-accent"
                >
                  <span
                    aria-hidden
                    className={cn("mt-1.5 h-2 w-2 shrink-0 rounded-full", n.isNew && "bg-blue-600 dark:bg-blue-500")}
                  />
                  <span className="min-w-0">
                    <span className={cn("block break-words", n.isNew && "font-medium")}>
                      {text(n)}
                      {n.isNew && <span className="sr-only"> (new)</span>}
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      {new Date(n.at).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-2 pb-2 text-sm text-muted-foreground">
            Nothing yet. Friend requests, people joining your groups and replies to your feedback show up here.
          </p>
        )}
      </PopoverContent>
    </Popover>
  );
}

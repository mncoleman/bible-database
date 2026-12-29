"use client";

import { Send, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { bigButton } from "@/components/simple/classes";
import { Bar, BigButton, List, Row, Sheet } from "@/components/simple/ui";
import { ConfirmButton } from "@/components/social/confirm-button";
import { useSocialAction } from "@/hooks/use-social";
import { day, lastRead } from "@/lib/social/standing";
import type { Person } from "@/lib/social/types";
import { standingText } from "@/components/simple/people";

export function PersonSheet({
  person: p,
  link,
  you,
  removeFrom,
  onClose,
}: {
  person: Person | null;
  link?: "friend" | "sent" | "received";
  you: boolean;
  /** The group they can be taken out of, by whoever runs it. */
  removeFrom?: { id: string; isChallenge: boolean } | null;
  onClose: () => void;
}) {
  const { run, busy } = useSocialAction();
  if (!p) return null;
  return (
    <Sheet open onClose={onClose} title={p.name}>
      <div className="space-y-3">
        <div className="flex items-baseline justify-between gap-3">
          <span className="font-medium">{standingText(p)}</span>
          <span className="tabular-nums text-muted-foreground">{p.percent}%</span>
        </div>
        <Bar percent={p.percent} label={`${p.name}: ${p.percent}% read`} />
        <p className="text-sm text-muted-foreground">{p.plan ? `${p.plan} · ${lastRead(p)}` : lastRead(p)}</p>
      </div>
      {!!p.chapters?.length && (
        <List title="This week">
          {p.chapters.map((c) => (
            <Row key={c.date} label={c.text} value={day(c.date)} />
          ))}
        </List>
      )}
      {!you && p.telegram && (
        <a className={bigButton} href={`https://t.me/${encodeURIComponent(p.telegram)}`} target="_blank" rel="noopener noreferrer">
          <Send aria-hidden className="h-4 w-4" /> Message
        </a>
      )}
      {!you && link !== "friend" && (
        <BigButton
          disabled={busy || link === "sent"}
          onClick={async () => {
            const received = link === "received";
            if (await run(received ? "answer" : "request", received ? { user: p.id, accept: true } : { user: p.id })) {
              toast.success(received ? `You and ${p.name} are now friends` : "Request sent");
              onClose();
            }
          }}
        >
          <UserPlus aria-hidden className="h-5 w-5" />
          {link === "sent" ? "Request sent" : link === "received" ? "Accept request" : "Add friend"}
        </BigButton>
      )}
      <div className="flex flex-wrap justify-center gap-2 empty:hidden">
        {!you && link === "friend" && (
          <ConfirmButton
            variant="ghost"
            className="text-destructive"
            title={`Remove ${p.name}?`}
            text="You'll stop seeing each other's progress, unless you're in a group together. They aren't told."
            confirm="Remove"
            onConfirm={async () => (await run("remove-friend", { user: p.id })) && onClose()}
          >
            Remove friend
          </ConfirmButton>
        )}
        {!you && removeFrom && (
          <ConfirmButton
            variant="ghost"
            className="text-destructive"
            title={`Remove ${p.name} from the group?`}
            text={
              removeFrom.isChallenge
                ? "They'll stop seeing the group, but they can join again. To keep someone out for good, remove their account on the Users page."
                : "They'll stop seeing the group. The invite link changes too, so they can't use the old one to come back."
            }
            confirm="Remove"
            onConfirm={async () => (await run("remove-member", { group: removeFrom.id, user: p.id })) && onClose()}
          >
            Remove from group
          </ConfirmButton>
        )}
      </div>
    </Sheet>
  );
}

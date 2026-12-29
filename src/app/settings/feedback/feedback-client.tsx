"use client";

import { useState, useTransition } from "react";
import { Copy } from "lucide-react";
import { toast } from "sonner";
import { ConfirmButton } from "@/components/social/confirm-button";
import { Textarea } from "@/components/textarea";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { FEEDBACK_MAX } from "@/lib/feedback-kinds";
import { deleteFeedback, replyToFeedback, type Result } from "./actions";

type Item = {
  id: string;
  kind: string;
  message: string;
  page: string;
  when: string;
  /** Only for the admin. */
  name: string | null;
  /** People without an account have nowhere to read one. */
  canReply: boolean;
  reply: string | null;
  repliedWhen: string | null;
};

/** Names stay out of the copy, since it's meant for pasting somewhere else. */
const asText = (i: Item) =>
  `${i.kind}, ${i.when}, page ${i.page}\n${i.message}${i.reply ? `\n\nReply: ${i.reply}` : ""}`;

async function copy(items: Item[]) {
  try {
    await navigator.clipboard.writeText(items.map(asText).join("\n\n---\n\n"));
    toast.success("Copied");
  } catch {
    toast.error("That didn't copy. Select the text and copy it yourself.");
  }
}

export function FeedbackClient({ items, isAdmin }: { items: Item[]; isAdmin: boolean }) {
  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Feedback</h1>
          <p className="text-sm text-muted-foreground">
            {isAdmin
              ? "Everyone's feedback. Each person sees only their own, with your reply."
              : "Feedback you've sent, and the replies to it."}
          </p>
        </div>
        {isAdmin && items.length > 0 && (
          <Button variant="outline" onClick={() => copy(items)}>
            <Copy className="mr-2 h-4 w-4" />
            Copy all
          </Button>
        )}
      </div>
      {items.length === 0 && (
        <p className="text-sm text-muted-foreground">
          {isAdmin ? "No feedback yet." : "Nothing sent yet. Use the speech bubble at the top of any page."}
        </p>
      )}
      {items.map((i) => (
        <FeedbackCard key={i.id} item={i} isAdmin={isAdmin} />
      ))}
    </div>
  );
}

function FeedbackCard({ item: i, isAdmin }: { item: Item; isAdmin: boolean }) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState("");
  const [busy, start] = useTransition();

  const run = (action: () => Promise<Result>, after?: () => void) =>
    start(async () => {
      try {
        const r = await action();
        if (!r.ok) return void toast.error(r.message);
        toast.success(r.message);
        after?.();
      } catch {
        toast.error("That didn't work. Please try again.");
      }
    });

  return (
    <Card id={i.id} className="scroll-mt-32 target:border-blue-600 dark:target:border-blue-500">
      <CardContent className="space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 className="break-words font-semibold">{i.name ? `${i.kind} from ${i.name}` : i.kind}</h2>
            <p className="break-words text-sm text-muted-foreground">
              {i.when}, page {i.page}
            </p>
          </div>
          {isAdmin && (
            <Button
              variant="ghost"
              size="icon"
              className="relative z-10 shrink-0"
              aria-label="Copy this feedback"
              onClick={() => copy([i])}
            >
              <Copy className="h-4 w-4" />
            </Button>
          )}
        </div>
        <p className="whitespace-pre-wrap break-words text-sm">{i.message}</p>

        {i.reply && !editing && (
          <div className="border-l-2 border-blue-600 pl-4 dark:border-blue-500">
            <p className="text-sm text-muted-foreground">Reply, {i.repliedWhen}</p>
            <p className="whitespace-pre-wrap break-words text-sm">{i.reply}</p>
          </div>
        )}
        {!i.reply && !isAdmin && <p className="text-sm text-muted-foreground">No reply yet.</p>}

        {isAdmin && editing && (
          <form
            className="relative z-10 space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              run(
                () => replyToFeedback(i.id, text),
                () => setEditing(false)
              );
            }}
          >
            <Textarea
              aria-label="Reply"
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={FEEDBACK_MAX}
              rows={4}
              required
              autoFocus
            />
            <div className="flex flex-wrap gap-2">
              <Button type="submit" disabled={busy || !text.trim()}>
                {busy ? "Sending…" : i.reply ? "Save reply" : "Send reply"}
              </Button>
              <Button type="button" variant="ghost" onClick={() => setEditing(false)}>
                Cancel
              </Button>
            </div>
          </form>
        )}
        {isAdmin && !editing && (
          <div className="relative z-10 flex flex-wrap gap-2">
            {i.canReply && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setText(i.reply ?? "");
                  setEditing(true);
                }}
              >
                {i.reply ? "Edit reply" : "Reply"}
              </Button>
            )}
            <ConfirmButton
              variant="ghost"
              disabled={busy}
              title="Delete this feedback?"
              text={i.canReply ? `It goes away for good, here and for ${i.name}.` : "It goes away for good."}
              confirm="Delete"
              onConfirm={() => run(() => deleteFeedback(i.id))}
            >
              Delete
            </ConfirmButton>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

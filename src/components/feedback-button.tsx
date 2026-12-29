"use client";

import { usePathname } from "next/navigation";
import { useState } from "react";
import { MessageSquarePlus } from "lucide-react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { Pill } from "@/components/pill";
import { Textarea } from "@/components/textarea";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { api } from "@/lib/api";
import { FEEDBACK_KINDS, FEEDBACK_MAX, PICKABLE_KINDS, type FeedbackKind } from "@/lib/feedback-kinds";

/** With a trigger, that opens it. Without one, the usual icon button does. */
export function FeedbackButton({ trigger }: { trigger?: React.ReactNode }) {
  const page = usePathname();
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<FeedbackKind>("general");
  // Kept when it's closed by accident, and cleared once it's sent.
  const [message, setMessage] = useState("");
  const send = useMutation({
    mutationFn: () => api("/api/feedback", { method: "POST", body: JSON.stringify({ kind, message, page }) }),
    onSuccess: () => {
      setOpen(false);
      setMessage("");
      setKind("general");
      toast.success("Feedback sent. Thank you!");
    },
  });

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) send.reset();
      }}
    >
      <DialogTrigger asChild>
        {trigger ?? (
          <Button variant="ghost" size="icon" aria-label="Send feedback">
            <MessageSquarePlus className="h-4 w-4" />
          </Button>
        )}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Send feedback</DialogTitle>
          <DialogDescription>Share what you&apos;d change, what you&apos;d add or what isn&apos;t working.</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            send.mutate();
          }}
        >
          <div role="group" aria-label="Kind of feedback" className="flex flex-wrap gap-1.5">
            {PICKABLE_KINDS.map((k) => (
              <Pill key={k} on={kind === k} onClick={() => setKind(k)}>
                {FEEDBACK_KINDS[k].label}
              </Pill>
            ))}
          </div>
          <Textarea
            aria-label="Your feedback"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            maxLength={FEEDBACK_MAX}
            rows={5}
            required
          />
          <p className="text-sm text-muted-foreground">
            Do NOT include any private or sensitive data.
          </p>
          {send.error && (
            <p className="text-sm text-destructive dark:text-red-400" role="alert">
              {send.error.message}
            </p>
          )}
          <Button type="submit" className="w-full" disabled={message.trim().length < 3 || send.isPending}>
            {send.isPending ? "Sending…" : "Send"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

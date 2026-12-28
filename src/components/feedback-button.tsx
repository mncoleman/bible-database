"use client";

import { usePathname } from "next/navigation";
import { useState } from "react";
import { MessageSquarePlus } from "lucide-react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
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
import { FEEDBACK_KINDS, FEEDBACK_MAX, type FeedbackKind } from "@/lib/feedback-kinds";
import { cn } from "@/lib/utils";

export function FeedbackButton() {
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
        <Button variant="ghost" size="icon" aria-label="Send feedback">
          <MessageSquarePlus className="h-4 w-4" />
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Send feedback</DialogTitle>
          <DialogDescription>Tell us what you&apos;d change, what you&apos;d add or what isn&apos;t working.</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            send.mutate();
          }}
        >
          <div role="group" aria-label="Kind of feedback" className="flex flex-wrap gap-1.5">
            {(Object.keys(FEEDBACK_KINDS) as FeedbackKind[]).map((k) => (
              <button
                key={k}
                type="button"
                aria-pressed={kind === k}
                onClick={() => setKind(k)}
                className={cn(
                  "rounded-full border px-3 py-1.5 text-sm transition-colors",
                  kind === k ? "border-primary bg-primary text-primary-foreground" : "hover:bg-accent"
                )}
              >
                {FEEDBACK_KINDS[k].label}
              </button>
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
            What you write is posted publicly on GitHub without your name, so leave out anything private.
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

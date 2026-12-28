"use client";

import { Copy } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

type Item = { id: string; kind: string; message: string; page: string; when: string; name: string };

/** Names stay out of the copy, since it's meant for pasting somewhere else. */
const asText = (i: Item) => `${i.kind}, ${i.when}, page ${i.page}\n${i.message}`;

async function copy(items: Item[]) {
  try {
    await navigator.clipboard.writeText(items.map(asText).join("\n\n---\n\n"));
    toast.success("Copied");
  } catch {
    toast.error("That didn't copy. Select the text and copy it yourself.");
  }
}

export function FeedbackClient({ items }: { items: Item[] }) {
  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Feedback</h1>
          <p className="text-sm text-muted-foreground">
            Only you can see this. Copies leave out who sent it.
          </p>
        </div>
        {items.length > 0 && (
          <Button variant="outline" onClick={() => copy(items)}>
            <Copy className="mr-2 h-4 w-4" />
            Copy all
          </Button>
        )}
      </div>
      {items.length === 0 && <p className="text-sm text-muted-foreground">No feedback yet.</p>}
      {items.map((i) => (
        <Card key={i.id}>
          <CardContent className="space-y-3">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <h2 className="break-words font-semibold">
                  {i.kind} from {i.name}
                </h2>
                <p className="break-words text-sm text-muted-foreground">
                  {i.when}, page {i.page}
                </p>
              </div>
              <Button variant="ghost" size="icon" className="relative z-10 shrink-0" aria-label="Copy this feedback" onClick={() => copy([i])}>
                <Copy className="h-4 w-4" />
              </Button>
            </div>
            <p className="whitespace-pre-wrap break-words text-sm">{i.message}</p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

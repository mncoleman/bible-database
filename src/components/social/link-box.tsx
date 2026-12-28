"use client";

import { Copy, Share2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function LinkBox({ url, text }: { url: string; text: string }) {
  const canShare = typeof navigator !== "undefined" && "share" in navigator;
  return (
    <div className="flex gap-2">
      <Input readOnly value={url} aria-label="Invite link" onFocus={(e) => e.target.select()} />
      <Button
        variant="outline"
        size="icon"
        aria-label="Copy link"
        onClick={() =>
          navigator.clipboard.writeText(url).then(
            () => toast.success("Link copied"),
            () => toast.error("Copying didn't work. Select the link and copy it.")
          )
        }
      >
        <Copy className="h-4 w-4" />
      </Button>
      {canShare && (
        <Button
          variant="outline"
          size="icon"
          aria-label="Share link"
          onClick={() => void navigator.share({ text, url }).catch(() => {})}
        >
          <Share2 className="h-4 w-4" />
        </Button>
      )}
    </div>
  );
}

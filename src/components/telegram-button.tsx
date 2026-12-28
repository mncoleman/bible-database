"use client";

import { useState } from "react";
import { Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { insideTelegram, signInInsideTelegram } from "@/lib/telegram-in-app";

export function TelegramButton({
  href = "/api/auth/telegram/start",
  className,
  main = false,
  children,
}: {
  href?: string;
  className?: string;
  /** The page's main button, rather than one option among several. */
  main?: boolean;
  children: React.ReactNode;
}) {
  const [state, setState] = useState<"idle" | "waiting" | "failed" | "unsupported">("idle");

  const onClick = async (e: React.MouseEvent) => {
    if (!insideTelegram()) return;
    e.preventDefault();
    setState("waiting");
    try {
      const result = await signInInsideTelegram(href);
      if (result === "cancelled") setState("idle");
      if (result === "unsupported") setState("unsupported");
    } catch {
      setState("failed");
    }
  };

  const copy = () =>
    navigator.clipboard
      .writeText(location.origin + location.pathname)
      .then(() => toast.success("Link copied"))
      .catch(() => toast.error("That didn't copy. The address is bible.mncoleman.com."));

  return (
    <div className="space-y-2">
      <Button variant={main ? "default" : "outline"} size={main ? "lg" : "default"} className={className} asChild>
        <a href={href} rel="nofollow" onClick={onClick}>
          {main && <Send aria-hidden />}
          {children}
        </a>
      </Button>
      <div role="status" className="text-sm empty:hidden">
        {state === "waiting" && "Confirm in the Telegram window. If it didn't open, tap the button again."}
        {state === "failed" && "Telegram sign-in didn't work. Try again, or open this page in Safari or Chrome."}
        {state === "unsupported" &&
          "This version of Telegram can't sign you in here. Open this page in Safari or Chrome, or update Telegram."}
      </div>
      {(state === "failed" || state === "unsupported") && (
        <Button variant="ghost" size="sm" onClick={copy}>
          Copy the link
        </Button>
      )}
    </div>
  );
}

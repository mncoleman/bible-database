"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Check, ChevronDown, ExternalLink } from "lucide-react";
import { InfoTip } from "@/components/simple/info-tip";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { saveReadingPreferences } from "@/hooks/use-reading-preferences";

type Option = { id: string; short: string; name: string };
type GatewayOption = { code: string; name: string; href: string };

const rowClass =
  "flex w-full items-center gap-3 rounded-md px-2 py-2 text-left text-sm hover:bg-accent focus-visible:bg-accent outline-none";

export function TranslationPicker({
  current,
  here,
  gateway,
  inDialog,
}: {
  current: Option;
  here: Option[];
  gateway: GatewayOption[];
  inDialog: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [pending, startTransition] = useTransition();

  const q = query.trim().toLowerCase();
  const matches = (short: string, name: string) => `${short} ${name}`.toLowerCase().includes(q);
  const shownHere = here.filter((t) => matches(t.short, t.name));
  const shownGateway = gateway.filter((t) => matches(t.code, t.name));

  async function choose(id: string) {
    setOpen(false);
    try {
      await saveReadingPreferences({ translation: id });
    } catch {
      return void toast.error("That didn't save. Check your connection and try again.");
    }
    // A ?t= from a shared link would win over the new choice, so load without it.
    const { pathname, search, hash } = window.location;
    if (search) window.location.replace(pathname + hash);
    else startTransition(() => router.refresh());
  }

  return (
    <Popover
      // Inside the reader window, only a modal popover can be scrolled.
      modal={inDialog}
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) setQuery("");
      }}
    >
      <PopoverTrigger asChild>
        <Button variant="outline" aria-label={`Translation: ${current.name}`} disabled={pending}>
          {current.short}
          <ChevronDown className="h-4 w-4 text-muted-foreground" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(22rem,calc(100vw-2rem))] p-2">
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Find a translation"
          aria-label="Find a translation"
        />
        <div className="mt-2 max-h-[min(24rem,50vh)] overflow-y-auto overscroll-contain">
          {shownHere.length > 0 && (
            <div className="flex items-center gap-0.5 px-2 py-1.5 text-xs font-medium text-muted-foreground">
              Read here
              <InfoTip label="About translations">Not every translation is in this app. The others open on Bible Gateway.</InfoTip>
            </div>
          )}
          {shownHere.map((t) => (
            <button key={t.id} type="button" onClick={() => choose(t.id)} aria-pressed={t.id === current.id} className={rowClass}>
              <span className="w-18 shrink-0 font-medium">{t.short}</span>
              <span className="min-w-0 flex-1 text-muted-foreground">{t.name}</span>
              {t.id === current.id && <Check className="h-4 w-4 shrink-0" />}
            </button>
          ))}
          {shownGateway.length > 0 && (
            <p className="px-2 pb-1.5 pt-3 text-xs font-medium text-muted-foreground">Open on Bible Gateway</p>
          )}
          {shownGateway.map((t) => (
            <a
              key={t.code}
              href={t.href}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setOpen(false)}
              className={rowClass}
            >
              <span className="w-18 shrink-0 font-medium">{t.code}</span>
              <span className="min-w-0 flex-1 text-muted-foreground">{t.name}</span>
              <ExternalLink className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
            </a>
          ))}
          {shownHere.length + shownGateway.length === 0 && (
            <p className="px-2 py-4 text-sm text-muted-foreground">No translation matches that.</p>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}

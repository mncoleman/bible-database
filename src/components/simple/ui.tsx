"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, ChevronLeft, ChevronRight } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Icon, type IconName } from "@/components/simple/icons";
import { bigButton, textButton } from "@/components/simple/classes";
import { useTeo } from "@/hooks/use-teo";
import { cn } from "@/lib/utils";

/** Every screen: one column, one title, at most one action beside it. */
export function Page({
  title,
  note,
  back,
  action,
  wide,
  children,
}: {
  title: string;
  note?: React.ReactNode;
  back?: { href: string; label: string };
  action?: React.ReactNode;
  /** Uses the whole width of a computer screen. */
  wide?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("mx-auto w-full max-w-xl", wide && "lg:max-w-7xl")}>
      {back && (
        <Link
          href={back.href}
          className="-ml-1.5 mb-1 inline-flex h-11 items-center gap-0.5 whitespace-nowrap pr-3 text-primary"
        >
          <ChevronLeft className="h-5 w-5" />
          {back.label}
        </Link>
      )}
      <header className={cn("flex min-h-11 justify-between gap-4", note ? "items-end" : "items-center", !back && "mt-3 lg:mt-4")}>
        <div className="min-w-0">
          {note && <p className="mb-0.5 text-sm text-muted-foreground">{note}</p>}
          <h1 className="text-3xl font-bold tracking-tight text-balance break-words">{title}</h1>
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </header>
      <div className="mt-6 space-y-6">{children}</div>
    </div>
  );
}

export const Surface = ({ className, ...props }: React.ComponentProps<"div">) => (
  <div data-slot="card" className={cn("rounded-xl border bg-(--glass-bg) text-card-foreground", className)} {...props} />
);

/** A grouped list: rows on one white card, split by hairlines. */
export function List({ title, action, children }: { title?: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section>
      {(title || action) && (
        <div className="mb-2.5 flex min-h-6 items-center justify-between gap-3">
          <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
          {action}
        </div>
      )}
      <Surface className="overflow-hidden">
        <ul className="divide-y divide-border">{children}</ul>
      </Surface>
    </section>
  );
}

export const rowClass =
  "flex min-h-15 w-full items-center gap-3.5 px-5 py-3.5 text-left outline-none transition-colors hover:bg-muted/60 focus-visible:bg-muted active:bg-muted disabled:opacity-50";

export function Row({
  lead,
  label,
  note,
  help,
  value,
  trail,
  href,
  external,
  onClick,
  disabled,
  pressed,
  danger,
}: {
  lead?: React.ReactNode;
  label: React.ReactNode;
  note?: React.ReactNode;
  /** A note that only explains. Teo's version leaves it out. */
  help?: string;
  value?: React.ReactNode;
  /** In place of the chevron. Null for nothing. */
  trail?: React.ReactNode;
  href?: string;
  external?: boolean;
  onClick?: () => void;
  disabled?: boolean;
  pressed?: boolean;
  danger?: boolean;
}) {
  const teo = useTeo();
  const under = note ?? (teo ? undefined : help);
  const inside = (
    <>
      {lead}
      <span className="min-w-0 flex-1">
        <span className={cn("block break-words", danger && "text-destructive")}>{label}</span>
        {under && <span className="block text-sm text-muted-foreground">{under}</span>}
      </span>
      {value && <span className="max-w-[45%] shrink-0 truncate text-muted-foreground">{value}</span>}
      {trail === undefined && (href || onClick) && !danger ? (
        <ChevronRight aria-hidden className="h-4 w-4 shrink-0 text-muted-foreground/60" />
      ) : (
        trail
      )}
    </>
  );
  return (
    <li>
      {href ? (
        external ? (
          <a href={href} target="_blank" rel="noopener noreferrer" className={rowClass}>{inside}</a>
        ) : (
          <Link href={href} className={rowClass}>{inside}</Link>
        )
      ) : onClick ? (
        <button type="button" onClick={onClick} disabled={disabled} aria-pressed={pressed} className={rowClass}>
          {inside}
        </button>
      ) : (
        <div className="flex min-h-15 items-center gap-3.5 px-5 py-3.5">{inside}</div>
      )}
    </li>
  );
}

/** One of several choices. */
export const Choice = ({ on, ...row }: { on: boolean } & Omit<React.ComponentProps<typeof Row>, "trail" | "pressed">) => (
  <Row {...row} pressed={on} trail={on ? <Check aria-hidden className="h-5 w-5 shrink-0 text-primary" /> : null} />
);

export const BigButton = ({ className, ...props }: React.ComponentProps<"button">) => (
  <button type="button" className={cn(bigButton, className)} {...props} />
);

export const TextButton = ({ className, ...props }: React.ComponentProps<"button">) => (
  <button type="button" className={cn(textButton, className)} {...props} />
);

export function CheckCircle({ on, className }: { on: boolean; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border-2 transition-colors",
        on ? "border-primary bg-primary text-primary-foreground" : "border-foreground/25",
        className
      )}
    >
      {on && <Check className="h-4 w-4" strokeWidth={3} />}
    </span>
  );
}

export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex rounded-xl bg-foreground/6 p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            "h-10 flex-1 whitespace-nowrap rounded-lg px-3 text-sm font-medium outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50",
            value === o.value ? "bg-(--glass-bg) text-foreground shadow-(--card-shadow) dark:bg-foreground/14 dark:shadow-none" : "text-muted-foreground"
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Rises from the bottom on a phone, sits in the middle on a computer. */
export function Sheet({
  open,
  onClose,
  title,
  info,
  note,
  help,
  calm,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  /** An InfoTip, beside the title. */
  info?: React.ReactNode;
  note?: string;
  /** A note that only explains. Teo's version leaves it out. */
  help?: string;
  /** Doesn't start in the first field, which would bring up a phone's keyboard. */
  calm?: boolean;
  children: React.ReactNode;
}) {
  const teo = useTeo();
  const under = note ?? (teo ? undefined : help);
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        {...(under ? {} : { "aria-describedby": undefined })}
        onOpenAutoFocus={calm ? (e) => { e.preventDefault(); (e.currentTarget as HTMLElement).focus(); } : undefined}
        className="flex max-h-[88dvh] flex-col gap-0 overflow-hidden rounded-xl bg-background p-0 max-sm:top-auto max-sm:bottom-0 max-sm:max-w-full max-sm:translate-y-0 max-sm:rounded-b-none max-sm:data-[state=open]:slide-in-from-bottom-10 sm:max-w-md [&_[data-slot=dialog-close]]:top-6 [&_[data-slot=dialog-close]]:right-5 [&_[data-slot=dialog-close]_svg]:size-5"
      >
        <div className="px-5 pt-6 pr-14 pb-4">
          <div className="flex items-center gap-0.5">
            <DialogTitle className="min-w-0 text-xl font-bold break-words">{title}</DialogTitle>
            {info}
          </div>
          {under && <DialogDescription className="mt-1">{under}</DialogDescription>}
        </div>
        <div className="min-h-0 space-y-5 overflow-y-auto overscroll-contain px-5 pt-1 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          {children}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function Ring({ percent, size = 26, label }: { percent: number; size?: number; label?: string }) {
  if (percent >= 100 && size < 40) return <CheckCircle on className="h-[26px] w-[26px]" />;
  const r = size / 2 - 3;
  const around = 2 * Math.PI * r;
  return (
    <svg width={size} height={size} {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })} className="shrink-0 -rotate-90">
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={size > 40 ? 5 : 3} className="stroke-foreground/10" />
      {percent > 0 && (
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={size > 40 ? 5 : 3}
          strokeLinecap="round"
          strokeDasharray={`${(Math.max(percent, 4) / 100) * around} ${around}`}
          className="stroke-chart-1"
        />
      )}
    </svg>
  );
}

export const Bar = ({ percent, label }: { percent: number; label: string }) => (
  <div
    role="progressbar"
    aria-label={label}
    aria-valuenow={Math.round(percent)}
    aria-valuemin={0}
    aria-valuemax={100}
    className="h-2 overflow-hidden rounded-full bg-foreground/10"
  >
    <div className="h-full rounded-full bg-primary transition-[width] duration-500" style={{ width: `${percent > 0 ? Math.max(percent, 2) : 0}%` }} />
  </div>
);

/** A picture over someone's initials, which stay when there is none. Put it in
 *  something `relative overflow-hidden`. */
export function Photo({ src }: { src: string }) {
  const [loaded, setLoaded] = useState(false);
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt=""
      loading="lazy"
      onLoad={() => setLoaded(true)}
      onError={() => setLoaded(false)}
      className={cn("absolute inset-0 h-full w-full object-cover", !loaded && "opacity-0")}
    />
  );
}

/** Someone's Telegram picture, or their initials. */
export function Avatar({ id, name }: { id: string; name: string }) {
  const words = name.split(/\s+/).filter(Boolean);
  const letters = [words[0], words.length > 1 ? words.at(-1)! : ""].map((w) => [...(w ?? "")][0] ?? "").join("");
  return (
    <span aria-hidden className="relative flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted text-sm font-semibold text-foreground">
      {letters.toUpperCase()}
      <Photo key={id} src={`/api/social/photo/${id}`} />
    </span>
  );
}

/** Holds the page's shape while it loads. */
export const Loading = () => (
  <div role="status" aria-label="Loading" className="space-y-6">
    <div className="h-64 animate-pulse rounded-xl bg-skeleton" />
    <div className="h-14 animate-pulse rounded-xl bg-skeleton" />
  </div>
);

/** Three ways onward, side by side on one card. */
export function Shortcuts({ items }: { items: { href: string; label: string; icon: IconName }[] }) {
  return (
    <nav aria-label="Shortcuts">
      <Surface className="flex divide-x divide-border overflow-hidden">
        {items.map((i) => (
          <Link
            key={i.href}
            href={i.href}
            className="flex min-w-0 flex-1 flex-col items-center gap-2 px-1 py-5 outline-none transition-colors hover:bg-muted/60 focus-visible:bg-muted active:bg-muted"
          >
            <Icon name={i.icon} className="h-7 w-7" />
            <span className="whitespace-nowrap text-sm font-medium">{i.label}</span>
          </Link>
        ))}
      </Surface>
    </nav>
  );
}

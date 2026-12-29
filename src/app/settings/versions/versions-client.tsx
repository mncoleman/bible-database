"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Check, ChevronLeft, X } from "lucide-react";
import { Segmented, Surface } from "@/components/simple/ui";
import previews from "@/lib/previews.json";
import { FEATURES, type Feature } from "@/lib/versions";
import { cn } from "@/lib/utils";

type Show = "different" | "neither" | "all";
const SHOWN: Record<Show, (f: Feature) => boolean> = {
  different: (f) => f.simple !== f.teo,
  neither: (f) => !f.simple && !f.teo,
  all: () => true,
};
const ALL = FEATURES.flatMap((a) => a.list);
const total = (show: Show) => ALL.filter(SHOWN[show]).length;

/* What's open sits in the address, so a phone's Back closes it. */
const onHash = (cb: () => void) => {
  window.addEventListener("hashchange", cb);
  return () => window.removeEventListener("hashchange", cb);
};
const close = () => {
  window.history.replaceState(null, "", window.location.pathname);
  window.dispatchEvent(new HashChangeEvent("hashchange"));
};

/** The two versions side by side. Choosing a feature slides the list left and
 *  shows a picture of it on the right. */
export function VersionsClient() {
  const [show, setShow] = useState<Show>("different");
  const hash = useSyncExternalStore(onHash, () => window.location.hash.slice(1), () => "");
  const picked = ALL.find((f) => String(f.n) === hash) ?? null;
  // Stays while it slides out.
  const [last, setLast] = useState<Feature | null>(null);
  if (picked && picked !== last) setLast(picked);
  const shown = picked ?? last;

  const panel = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!picked) return;
    const key = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", key);
    if (!window.matchMedia("(min-width: 64rem)").matches) panel.current?.focus({ preventScroll: true });
    return () => window.removeEventListener("keydown", key);
  }, [picked]);

  const slide = "transition-transform duration-350 ease-[cubic-bezier(0.3,0.9,0.4,1)] motion-reduce:transition-none";
  return (
    <div className="relative mx-auto max-w-5xl overflow-x-clip [overflow-clip-margin:1.25rem]">
      <div className="@container">
        <div
          className={cn(
            "w-full space-y-6 lg:w-[55cqw]",
            slide,
            picked ? "max-lg:-translate-x-[calc(100cqw+2rem)] lg:translate-x-0" : "lg:translate-x-[22.5cqw]"
          )}
        >
          <h1 className="text-3xl font-bold tracking-tight">Versions</h1>
          <Segmented
            label="Show"
            value={show}
            options={[
              { value: "different", label: `Different ${total("different")}` },
              { value: "neither", label: `Neither ${total("neither")}` },
              { value: "all", label: `All ${total("all")}` },
            ]}
            onChange={setShow}
          />
          {FEATURES.map(({ area, list }) => ({ area, list: list.filter(SHOWN[show]) }))
            .filter((a) => a.list.length)
            .map(({ area, list }) => (
              <Surface key={area} className="overflow-hidden">
                <table className="w-full text-left">
                  <thead>
                    <tr className="border-b border-border">
                      <th scope="col" className="px-4 py-3 text-lg font-semibold tracking-tight">{area}</th>
                      <th scope="col" className="w-14 py-3 text-center text-sm font-medium text-muted-foreground">Simple</th>
                      <th scope="col" className="w-14 py-3 pr-2 text-center text-sm font-medium text-muted-foreground">Teo&apos;s</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {list.map((f) => (
                      <tr key={f.n} className={cn("relative transition-colors hover:bg-foreground/5", picked === f && "bg-foreground/10")}>
                        <th scope="row" className="font-normal">
                          {/* Covers the whole row. */}
                          <button
                            type="button"
                            aria-expanded={picked === f}
                            onClick={() => (picked === f ? close() : (window.location.hash = String(f.n)))}
                            className="flex w-full gap-2.5 py-3 pr-2 pl-3 text-left outline-none after:absolute after:inset-0 focus-visible:after:ring-[3px] focus-visible:after:ring-ring/50 focus-visible:after:ring-inset"
                          >
                            <span className="w-5 shrink-0 text-right text-sm leading-6 text-muted-foreground tabular-nums">{f.n}</span>
                            <span className="min-w-0 text-[0.95rem] leading-6 break-words">{f.name}</span>
                          </button>
                        </th>
                        <td className="text-center"><Mark on={f.simple} /></td>
                        <td className="pr-2 text-center"><Mark on={f.teo} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Surface>
            ))}
        </div>
      </div>
      <section
        ref={panel}
        tabIndex={-1}
        aria-label="Preview"
        aria-hidden={!picked}
        inert={!picked}
        className={cn(
          "outline-none max-lg:fixed max-lg:inset-0 max-lg:z-30 max-lg:overflow-y-auto max-lg:overscroll-contain max-lg:bg-background max-lg:px-5 max-lg:pt-[max(0.5rem,env(safe-area-inset-top))] max-lg:pb-28",
          "lg:absolute lg:inset-y-0 lg:right-0 lg:w-[41%]",
          slide,
          !picked && "translate-x-[calc(100%+2.5rem)]"
        )}
      >
        {shown && <div className="lg:sticky lg:top-6"><Preview key={shown.n} f={shown} /></div>}
      </section>
    </div>
  );
}

const NAMES = { simple: "Simple", teo: "Teo's", earlier: "Earlier version" } as const;
type Side = keyof typeof NAMES;
const SIZES = previews as unknown as Record<string, [width: number, height: number]>;
const has = (name: string) => name in SIZES;

function Preview({ f }: { f: Feature }) {
  const sides = (["simple", "teo", "earlier"] as Side[]).filter((s) => has(`${f.n}-${s}`));
  const [side, setSide] = useState<Side | null>(sides[0] ?? null);
  const file = side ? `${f.n}-${side}` : has(String(f.n)) ? String(f.n) : null;
  const note = side === "earlier" ? "Not in either version. This is how it looked before." : !side && file && f.simple && f.teo ? "Looks the same in both." : null;
  return (
    <div className="space-y-4">
      <div className="flex min-h-11 items-center justify-between gap-3">
        <button type="button" onClick={close} className="-ml-1.5 inline-flex h-11 items-center gap-0.5 pr-3 lg:hidden">
          <ChevronLeft className="h-5 w-5" /> Versions
        </button>
        <h2 className="min-w-0 font-semibold break-words max-lg:hidden">{f.n}. {f.name}</h2>
        <button type="button" aria-label="Close" onClick={close} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-muted-foreground outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50">
          <X className="h-5 w-5" />
        </button>
      </div>
      <h2 className="text-xl font-bold tracking-tight break-words lg:hidden">{f.n}. {f.name}</h2>
      {sides.length > 1 && (
        <Segmented label="Version" value={side!} options={sides.map((s) => ({ value: s, label: NAMES[s] }))} onChange={setSide} />
      )}
      {note && <p className="text-sm text-muted-foreground">{note}</p>}
      {file ? (
        // Only fetched when it's opened, and already as small as it gets.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={file}
          src={`/previews/${file}.webp`}
          alt={`${f.name}${side ? `, ${NAMES[side]}` : ""}`}
          width={SIZES[file][0]}
          height={SIZES[file][1]}
          className="mx-auto h-auto max-h-[calc(100dvh-13rem)] w-auto max-w-full rounded-xl border border-border bg-skeleton max-lg:max-h-none max-lg:w-full"
        />
      ) : (
        <Surface className="p-6 text-muted-foreground">No picture of this one.</Surface>
      )}
    </div>
  );
}

const Mark = ({ on }: { on: boolean }) => {
  const Shape = on ? Check : X;
  return <Shape role="img" aria-label={on ? "Yes" : "Missing"} className={cn("mx-auto h-5 w-5", on ? "text-success-text" : "text-red-600 dark:text-red-400")} strokeWidth={2.5} />;
};

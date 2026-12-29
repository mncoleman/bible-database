"use client";

import { useState } from "react";
import { Check, X } from "lucide-react";
import { Page, Segmented, Surface } from "@/components/simple/ui";
import { FEATURES, type Feature } from "@/lib/versions";
import { cn } from "@/lib/utils";

type Show = "different" | "neither" | "all";
const SHOWN: Record<Show, (f: Feature) => boolean> = {
  different: (f) => f.simple !== f.teo,
  neither: (f) => !f.simple && !f.teo,
  all: () => true,
};
const total = (show: Show) => FEATURES.flatMap((a) => a.list).filter(SHOWN[show]).length;

/** The two versions side by side. */
export function VersionsClient() {
  const [show, setShow] = useState<Show>("different");
  return (
    <Page title="Versions">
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
                  <tr key={f.n}>
                    <th scope="row" className="py-3 pr-2 pl-3 font-normal">
                      <span className="flex gap-2.5">
                        <span className="w-5 shrink-0 text-right text-sm leading-6 text-muted-foreground tabular-nums">{f.n}</span>
                        <span className="min-w-0 text-[0.95rem] leading-6 break-words">{f.name}</span>
                      </span>
                    </th>
                    <td className="text-center"><Mark on={f.simple} /></td>
                    <td className="pr-2 text-center"><Mark on={f.teo} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Surface>
        ))}
    </Page>
  );
}

const Mark = ({ on }: { on: boolean }) => {
  const Shape = on ? Check : X;
  return <Shape role="img" aria-label={on ? "Yes" : "Missing"} className={cn("mx-auto h-5 w-5", on ? "text-success-text" : "text-red-600 dark:text-red-400")} strokeWidth={2.5} />;
};

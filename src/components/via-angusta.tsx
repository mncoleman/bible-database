"use client";

import { toast } from "sonner";
import { AnimatedBibleLogo } from "@/components/bible/animated-bible-logo";
import { cn } from "@/lib/utils";

const showMeaning = () =>
  toast.custom(
    () => (
      <div
        className="mt-12 flex items-center gap-3 rounded-xl border px-4 py-3 text-foreground"
        style={{
          background: "var(--glass-bg)",
          backdropFilter: "blur(var(--glass-blur)) saturate(var(--glass-saturate))",
          WebkitBackdropFilter: "blur(var(--glass-blur)) saturate(var(--glass-saturate))",
          borderColor: "var(--glass-border)",
          boxShadow: "var(--glass-shadow-inset), 0 8px 24px rgba(0,0,0,0.14)",
        }}
      >
        <AnimatedBibleLogo className="h-8 w-8 shrink-0" />
        <div className="leading-tight">
          <p className="font-semibold">Via Angusta</p>
          <p className="text-sm text-muted-foreground">Latin: narrow road</p>
        </div>
      </div>
    ),
    { id: "via-angusta", position: "top-center", duration: 2500, unstyled: true }
  );

/** The app's name. Use this anywhere it's shown so hovering explains it. */
export function ViaAngusta({ className }: { className?: string }) {
  return (
    <span className={cn("whitespace-nowrap", className)} onPointerEnter={showMeaning}>
      Via Angusta
    </span>
  );
}

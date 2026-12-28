import { cn } from "@/lib/utils";

export function Pill({ on, className, ...props }: { on: boolean } & React.ComponentProps<"button">) {
  return (
    <button
      type="button"
      aria-pressed={on}
      className={cn(
        "relative z-10 rounded-full border px-3 py-1.5 text-sm transition-colors",
        on
          ? "border-primary bg-primary text-primary-foreground"
          : "border-foreground/15 hover:bg-foreground/10",
        className
      )}
      {...props}
    />
  );
}

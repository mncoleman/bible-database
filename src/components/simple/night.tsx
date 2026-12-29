import { cn } from "@/lib/utils";

/** The one card on a page that matters most, in the app icon's night blue. */
export const Night = ({ className, ...props }: React.ComponentProps<"section">) => (
  <section className={cn("rounded-[20px] bg-night text-white", className)} {...props} />
);

/** The button on a night card. */
export const nightButton =
  "inline-flex h-13 w-full items-center justify-center gap-2 whitespace-nowrap rounded-full bg-white px-6 text-base font-semibold text-night outline-none transition-colors hover:bg-white/90 focus-visible:ring-[3px] focus-visible:ring-white/50 active:bg-white/80";

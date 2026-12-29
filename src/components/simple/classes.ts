// Kept apart from ui.tsx: a server page can't read a string out of a client file.

export const bigButton =
  "inline-flex h-13 w-full items-center justify-center gap-2 whitespace-nowrap rounded-full bg-primary px-6 text-base font-semibold text-primary-foreground outline-none transition-opacity hover:opacity-90 focus-visible:ring-[3px] focus-visible:ring-ring/50 active:opacity-80 disabled:opacity-50";

/** A text field people can hit. */
export const field = "h-13 rounded-xl bg-card px-4 text-base md:text-base";

/** A white pill, for the one action beside a title. */
export const textButton =
  "inline-flex h-11 items-center gap-1.5 whitespace-nowrap rounded-full bg-card px-4 font-semibold text-primary shadow-(--card-shadow) outline-none transition-colors hover:bg-muted active:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-50";

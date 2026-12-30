import { AnimatedBibleLogo } from "@/components/bible/animated-bible-logo";

/** The screens before someone has an account: the mark, one title, one thing to do. */
export function Front({ title, note, children }: { title: string; note?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-sm pt-10 pb-10 lg:pt-20">
      <header className="text-center">
        <AnimatedBibleLogo className="mx-auto h-20 w-20" />
        <h1 className="mt-5 text-3xl font-bold tracking-tight text-balance break-words">{title}</h1>
        {note && <p className="mt-2 text-muted-foreground text-balance">{note}</p>}
      </header>
      <div className="mt-8 space-y-5">{children}</div>
    </div>
  );
}

export const Or = ({ children }: { children: React.ReactNode }) => (
  <div className="flex items-center gap-3 py-1 text-sm text-muted-foreground">
    <span className="h-px flex-1 bg-border" />
    {children}
    <span className="h-px flex-1 bg-border" />
  </div>
);

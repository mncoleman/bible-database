import type { Metadata } from "next";
import { BOOKS } from "@/lib/read/books";

export const metadata: Metadata = {
  title: "Read the Bible",
  description: "Read the Bible by chapter in many English translations, with related passages for every verse.",
  alternates: { canonical: "/read" },
};

function Testament({ title, newTestament }: { title: string; newTestament: boolean }) {
  return (
    <section className="space-y-6">
      <h2 className="text-xl font-semibold">{title}</h2>
      <div className="grid gap-x-8 gap-y-6 sm:grid-cols-2">
        {BOOKS.filter((b) => b.newTestament === newTestament).map((b) => (
          <div key={b.id} id={b.id} className="scroll-mt-20">
            <h3 className="mb-2 font-medium">{b.name}</h3>
            <ul className="flex flex-wrap gap-1.5 [&_a]:inline-flex [&_a]:h-8 [&_a]:min-w-8 [&_a]:items-center [&_a]:justify-center [&_a]:rounded-md [&_a]:border [&_a]:bg-card [&_a]:px-1.5 [&_a]:text-xs [&_a]:text-muted-foreground [&_a:hover]:bg-accent [&_a:hover]:text-foreground">
              {Array.from({ length: b.chapters }, (_, i) => i + 1).map((c) => (
                <li key={c}>
                  {/* Plain links: 1,189 Link components would double the page. */}
                  <a href={`/read/${b.id}/${c}`} aria-label={`${b.name} ${c}`}>
                    {c}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}

export default function ReadPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-10">
      <h1 className="text-3xl font-bold tracking-tight">Read the Bible</h1>
      <Testament title="Old Testament" newTestament={false} />
      <Testament title="New Testament" newTestament />
    </div>
  );
}

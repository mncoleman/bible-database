"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { ChevronLeft } from "lucide-react";
import { pageBefore, pageName } from "@/lib/read/origin";

const noop = () => () => {};

/** Back to where the reader was opened, or the book when it was opened directly. */
export function BackLink({ book, bookPage }: { book: string; bookPage: string }) {
  const from = useSyncExternalStore(noop, pageBefore, () => "");
  const to = from || bookPage;
  return (
    <Link href={to} className="inline-flex h-11 min-w-0 items-center gap-0.5 pr-2 text-primary">
      <ChevronLeft className="h-5 w-5 shrink-0" />
      <span className="truncate">{to === bookPage ? book : (pageName(to) ?? "Back")}</span>
    </Link>
  );
}

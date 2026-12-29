"use client";

import Link from "next/link";
import { readingLink } from "@/lib/bible/bible-apps";

/** A chapter in this app's reader, or in the Bible app they chose. */
export function ChapterLink({ url, ...props }: { url: string } & Omit<React.ComponentProps<"a">, "href">) {
  return url.startsWith("/") ? <Link href={url} {...props} /> : <a {...readingLink(url)} {...props} />;
}

"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { useMe } from "@/hooks/use-me";

export function TrackerButtons() {
  const { data: me } = useMe();
  if (me) {
    return (
      <Button asChild>
        <Link href="/today">Open the tracker</Link>
      </Button>
    );
  }
  return (
    <>
      <Button asChild>
        <Link href="/request-account">Get an account</Link>
      </Button>
      <Button asChild variant="outline">
        <Link href="/login">Sign in</Link>
      </Button>
    </>
  );
}

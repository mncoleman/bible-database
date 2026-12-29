"use client";

import { SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useMe } from "@/hooks/use-me";

/** Where someone picks the app their chapters open in. */
export function PreferencesLink() {
  const { data: me } = useMe();
  if (!me) return null;
  return (
    <Button asChild variant="outline" size="sm">
      <a href="/settings/reading#bible-preferences">
        <SlidersHorizontal className="h-4 w-4" />
        <span className="max-sm:sr-only">Bible preferences</span>
      </a>
    </Button>
  );
}

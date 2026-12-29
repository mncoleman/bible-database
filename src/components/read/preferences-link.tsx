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
      {/* A full load, because moving within the app would leave the reader window open over Settings. */}
      <a href="/settings#bible-preferences">
        <SlidersHorizontal className="h-4 w-4" />
        Bible preferences
      </a>
    </Button>
  );
}

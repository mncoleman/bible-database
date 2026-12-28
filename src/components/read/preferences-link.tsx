"use client";

import { useMe } from "@/hooks/use-me";

/** Where someone picks the app their chapters open in. */
export function PreferencesLink({ className }: { className?: string }) {
  const { data: me } = useMe();
  if (!me) return null;
  return (
    <p className={className}>
      {/* A full load, because moving within the app would leave the reader window open over Settings. */}
      <a
        href="/settings#bible-preferences"
        className="text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
      >
        Adjust Bible preferences
      </a>
    </p>
  );
}

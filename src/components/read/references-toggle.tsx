"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { REFERENCES_COOKIE } from "@/lib/read/translations";

const CHANGED = "bible-references";
const subscribe = (fn: () => void) => {
  window.addEventListener(CHANGED, fn);
  return () => window.removeEventListener(CHANGED, fn);
};
const isHidden = () => !document.cookie.split("; ").includes(`${REFERENCES_COOKIE}=shown`);

/** Shows or hides everything marked data-reference in the chapter. */
export function ReferencesToggle({ initiallyHidden }: { initiallyHidden: boolean }) {
  const ref = useRef<HTMLButtonElement>(null);
  const hidden = useSyncExternalStore(subscribe, isHidden, () => initiallyHidden);

  useEffect(() => {
    ref.current?.closest("article")?.setAttribute("data-references", hidden ? "hidden" : "shown");
  }, [hidden]);

  return (
    <Button
      ref={ref}
      variant="ghost"
      onClick={() => {
        document.cookie = `${REFERENCES_COOKIE}=${hidden ? "shown" : "hidden"}; path=/; max-age=31536000; samesite=lax`;
        window.dispatchEvent(new Event(CHANGED));
      }}
    >
      {hidden ? "Show related passages" : "Hide related passages"}
    </Button>
  );
}

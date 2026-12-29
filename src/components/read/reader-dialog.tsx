"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Maximize2, X } from "lucide-react";
import { PreferencesLink } from "@/components/read/preferences-link";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@/components/ui/dialog";

export function ReaderDialog({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const scroller = useRef<HTMLDivElement>(null);

  // A new chapter starts at the top.
  useEffect(() => {
    if (!window.location.hash) scroller.current?.scrollTo(0, 0);
  }, [pathname]);

  return (
    <Dialog open onOpenChange={(open) => !open && router.back()}>
      <DialogContent
        showCloseButton={false}
        aria-describedby={undefined}
        data-reader-dialog=""
        className="flex h-[85vh] flex-col gap-0 overflow-hidden p-0 sm:max-w-3xl"
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          scroller.current?.focus();
        }}
      >
        <DialogTitle className="sr-only">Bible chapter</DialogTitle>
        <div className="flex shrink-0 items-center justify-end gap-1 border-b px-3 py-2">
          <span className="mr-auto">
            <PreferencesLink />
          </span>
          {/* The address is already this chapter's, so loading it again gives the full page. */}
          <Button variant="ghost" size="sm" onClick={() => window.location.reload()}>
            <Maximize2 className="h-4 w-4" />
            Full screen
          </Button>
          <DialogClose asChild>
            <Button variant="ghost" size="icon" aria-label="Close">
              <X className="h-4 w-4" />
            </Button>
          </DialogClose>
        </div>
        <div ref={scroller} tabIndex={-1} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-8 py-6 outline-none">
          {children}
        </div>
      </DialogContent>
    </Dialog>
  );
}

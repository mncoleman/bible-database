"use client";

import { ChevronDown } from "lucide-react";
import { field } from "@/components/simple/classes";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useMouse } from "@/hooks/use-mouse";
import { cn } from "@/lib/utils";

/** Picks from a list by number: the app's own menu with a mouse, the device's by touch. */
export function Pick({
  id,
  value,
  onChange,
  options,
  placeholder,
}: {
  id: string;
  /** 0 for nothing yet. */
  value: number;
  onChange: (value: number) => void;
  options: { value: number; label: string }[];
  placeholder: string;
}) {
  const mouse = useMouse();
  if (!mouse) {
    return (
      <div className="relative">
        <select
          id={id}
          value={value || ""}
          onChange={(e) => onChange(Number(e.target.value))}
          className={cn(field, "w-full appearance-none border border-input pr-10 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50", !value && "text-muted-foreground")}
        >
          <option value="" disabled>{placeholder}</option>
          {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
        <ChevronDown aria-hidden className="pointer-events-none absolute top-1/2 right-4 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      </div>
    );
  }
  return (
    <Select value={value ? String(value) : ""} onValueChange={(v) => v && onChange(Number(v))}>
      <SelectTrigger id={id} className={cn(field, "w-full data-[size=default]:h-13 dark:bg-(--glass-bg)")}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent position="popper" className="max-h-72 rounded-xl">
        {options.map((o) => <SelectItem key={o.value} value={String(o.value)} className="py-2.5 text-base">{o.label}</SelectItem>)}
      </SelectContent>
    </Select>
  );
}

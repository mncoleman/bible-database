"use client";

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useMouse } from "@/hooks/use-mouse";

/** Picks a whole number: the app's own menu with a mouse, the device's by touch. */
export function NumberSelect({
  id,
  value,
  onChange,
  from = 1,
  to,
  placeholder,
}: {
  id: string;
  value: number;
  onChange: (value: string) => void;
  from?: number;
  to: number;
  placeholder: string;
}) {
  const mouse = useMouse();
  const numbers = Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => String(from + i));
  if (!mouse) {
    return (
      <select
        id={id}
        value={value || ""}
        onChange={(e) => onChange(e.target.value)}
        className="border-input h-9 w-full appearance-none rounded-md border bg-transparent px-3 text-base"
      >
        <option value="" disabled>
          {placeholder}
        </option>
        {numbers.map((n) => (
          <option key={n} value={n}>
            {n}
          </option>
        ))}
      </select>
    );
  }
  return (
    <Select value={value ? String(value) : ""} onValueChange={(v) => v && onChange(v)}>
      <SelectTrigger id={id} className="w-full">
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent position="popper" className="max-h-72">
        {numbers.map((n) => (
          <SelectItem key={n} value={n}>
            {n}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

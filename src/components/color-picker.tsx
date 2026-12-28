"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useMouse } from "@/hooks/use-mouse";
import { Button } from "@/components/ui/button";
import { RotateCcw } from "lucide-react";

interface ColorPickerProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  defaultValue: string;
}

// Convert HSL string to hex for color input
function hslToHex(hsl: string): string {
  const [h, s, l] = hsl.split(" ").map((v) => parseFloat(v));
  const sNorm = s / 100;
  const lNorm = l / 100;

  const c = (1 - Math.abs(2 * lNorm - 1)) * sNorm;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = lNorm - c / 2;

  let r = 0,
    g = 0,
    b = 0;
  if (h < 60) {
    r = c;
    g = x;
    b = 0;
  } else if (h < 120) {
    r = x;
    g = c;
    b = 0;
  } else if (h < 180) {
    r = 0;
    g = c;
    b = x;
  } else if (h < 240) {
    r = 0;
    g = x;
    b = c;
  } else if (h < 300) {
    r = x;
    g = 0;
    b = c;
  } else {
    r = c;
    g = 0;
    b = x;
  }

  const toHex = (n: number) =>
    Math.round((n + m) * 255)
      .toString(16)
      .padStart(2, "0");
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

// Convert hex to HSL string format
function hexToHsl(hex: string): string {
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;

  if (max === min) {
    return `0 0% ${Math.round(l * 100)}%`;
  }

  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);

  let h = 0;
  if (max === r) {
    h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
  } else if (max === g) {
    h = ((b - r) / d + 2) / 6;
  } else {
    h = ((r - g) / d + 4) / 6;
  }

  return `${Math.round(h * 360)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%`;
}

export function ColorPicker({ label, value, onChange, defaultValue }: ColorPickerProps) {
  const mouse = useMouse();
  const hexValue = hslToHex(value);

  const handleColorChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const hex = e.target.value;
    const hsl = hexToHsl(hex);
    onChange(hsl);
  };

  const handleReset = () => {
    onChange(defaultValue);
  };

  return (
    <div className="flex items-center justify-between gap-3">
      <Label className="text-sm">{label}</Label>
      <div className="flex items-center gap-2">
        {mouse ? (
          <ColorPopover label={label} value={value} onChange={onChange} />
        ) : (
          <input
            type="color"
            aria-label={label}
            value={hexValue}
            onChange={handleColorChange}
            className="h-9 w-16 cursor-pointer rounded border border-input"
          />
        )}
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={handleReset}
          className="h-9 w-9"
          title="Reset to default"
        >
          <RotateCcw className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}

function ColorPopover({ label, value, onChange }: Omit<ColorPickerProps, "defaultValue">) {
  const [h, s, l] = value.split(" ").map((v) => parseFloat(v));
  const hex = hslToHex(value);
  // What's being typed, until it's a full color.
  const [typed, setTyped] = useState<string | null>(null);
  const bars = [
    { name: "Color", max: 360, at: h, to: (v: number) => `${v} ${s}% ${l}%`, css: "red, yellow, lime, cyan, blue, magenta, red" },
    { name: "Strength", max: 100, at: s, to: (v: number) => `${h} ${v}% ${l}%`, css: `hsl(${h} 0% ${l}%), hsl(${h} 100% ${l}%)` },
    { name: "Brightness", max: 100, at: l, to: (v: number) => `${h} ${s}% ${v}%`, css: `black, hsl(${h} ${s}% 50%), white` },
  ];
  return (
    <Popover onOpenChange={() => setTyped(null)}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={`${label}, ${hex}`}
          className="relative z-10 h-9 w-16 cursor-pointer rounded-md border border-input outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          style={{ backgroundColor: hex }}
        />
      </PopoverTrigger>
      <PopoverContent align="end" collisionPadding={12} className="w-64 space-y-4" aria-label={label}>
        {bars.map((b) => (
          <label key={b.name} className="block space-y-2 text-sm">
            <span>{b.name}</span>
            <input
              type="range"
              min={0}
              max={b.max}
              value={Math.round(b.at)}
              onChange={(e) => {
                setTyped(null);
                onChange(b.to(Number(e.target.value)));
              }}
              className="color-bar"
              style={{ backgroundImage: `linear-gradient(to right, ${b.css})` }}
            />
          </label>
        ))}
        <label className="block space-y-2 text-sm">
          <span>Color code</span>
          <Input
            value={typed ?? hex}
            maxLength={7}
            spellCheck={false}
            onChange={(e) => {
              const v = e.target.value.trim();
              setTyped(v);
              const code = /^#?([0-9a-f]{6})$/i.exec(v);
              if (code) onChange(hexToHsl(`#${code[1]}`));
            }}
            onBlur={() => setTyped(null)}
          />
        </label>
      </PopoverContent>
    </Popover>
  );
}

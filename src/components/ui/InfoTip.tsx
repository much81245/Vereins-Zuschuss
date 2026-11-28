// src/components/ui/InfoTip.tsx
"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Info } from "lucide-react";
import { cn } from "@/components/ui/primitives";

export function InfoTip({
  label,
  title,
  children,
  trigger,
  triggerText,
  align = "left",
  side = "bottom",
  tone = "muted",
}: {
  label: string;
  title?: string;
  children: ReactNode;
  trigger?: ReactNode;
  triggerText?: string;
  align?: "left" | "right";
  side?: "top" | "bottom";
  tone?: "muted" | "warning";
}) {
  const [pinned, setPinned] = useState(false);
  const [hovered, setHovered] = useState(false);
  const rootRef = useRef<HTMLSpanElement>(null);
  const open = pinned || hovered;

  useEffect(() => {
    if (!pinned) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setPinned(false);
    }
    function onPointerDown(e: MouseEvent) {
      if (!rootRef.current?.contains(e.target as Node)) {
        setPinned(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("mousedown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("mousedown", onPointerDown);
    };
  }, [pinned]);

  return (
    <span
      ref={rootRef}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className="relative inline-flex items-center"
    >
      <button
        type="button"
        aria-label={label}
        aria-expanded={open}
        onClick={(e) => {
          e.stopPropagation();
          setPinned((v) => !v);
        }}
        className={cn(
          "inline-flex items-center gap-1 rounded-sm px-1 py-0.5 text-xs transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30",
          tone === "warning"
            ? "text-warning hover:bg-warning/10"
            : "text-muted hover:text-fg hover:bg-subtle",
          pinned && (tone === "warning" ? "bg-warning/10" : "bg-subtle text-fg")
        )}
      >
        {trigger ?? <Info className="size-3.5" strokeWidth={1.75} />}
        {triggerText && <span>{triggerText}</span>}
      </button>

      {open && (
        <span
          role="tooltip"
          className={cn(
            "absolute z-30 w-64 rounded-md border border-border bg-surface px-3 py-2 text-xs text-fg shadow-lg text-left font-normal",
            side === "top" ? "bottom-full mb-1.5" : "top-full mt-1.5",
            align === "right" ? "right-0" : "left-0"
          )}
        >
          {title && (
            <span
              className={cn(
                "block font-semibold mb-1",
                tone === "warning" ? "text-warning" : "text-fg"
              )}
            >
              {title}
            </span>
          )}
          <span className="block text-muted leading-relaxed">{children}</span>
        </span>
      )}
    </span>
  );
}

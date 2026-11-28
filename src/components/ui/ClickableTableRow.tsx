// src/components/ui/ClickableTableRow.tsx
"use client";

import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import { cn } from "@/components/ui/primitives";

export function ClickableTableRow({
  href,
  className,
  children,
}: {
  href: string;
  className?: string;
  children: ReactNode;
}) {
  const router = useRouter();

  function handleClick(e: React.MouseEvent<HTMLTableRowElement>) {
    const target = e.target as HTMLElement | null;
    if (target?.closest("a, button, input, select, textarea")) return;
    if (window.getSelection()?.toString()) return;
    router.push(href);
  }

  return (
    <tr
      onClick={handleClick}
      className={cn("cursor-pointer", className)}
    >
      {children}
    </tr>
  );
}

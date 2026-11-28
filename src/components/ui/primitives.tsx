// src/components/ui/primitives.tsx
import type { ComponentPropsWithoutRef, ReactNode } from "react";

export function cn(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

export type ButtonVariant = "primary" | "secondary" | "ghost" | "destructive";

const BUTTON_BASE =
  "inline-flex items-center justify-center gap-1.5 rounded-md text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30 disabled:opacity-40 disabled:pointer-events-none cursor-pointer whitespace-nowrap";

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary: "h-8 px-3 bg-accent text-accent-fg hover:bg-accent-hover",
  secondary: "h-8 px-3 border border-border bg-surface text-fg hover:bg-subtle",
  ghost: "h-8 px-2 text-muted hover:bg-subtle hover:text-fg",
  destructive: "h-8 px-3 border border-border bg-surface text-danger hover:bg-danger/10",
};

export function buttonClasses(variant: ButtonVariant = "secondary", extra?: string): string {
  return cn(BUTTON_BASE, BUTTON_VARIANTS[variant], extra);
}

export function Button({
  variant = "secondary",
  className,
  ...props
}: ComponentPropsWithoutRef<"button"> & { variant?: ButtonVariant }) {
  return <button className={buttonClasses(variant, className)} {...props} />;
}

export const panelClasses = "rounded-lg border border-border bg-surface";

export function Panel({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return <div className={cn(panelClasses, className)}>{children}</div>;
}

export const inputClasses =
  "h-8 w-full rounded-md border border-border bg-surface px-2.5 text-sm text-fg placeholder:text-faint transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30 focus-visible:border-accent";

export const selectClasses =
  "h-8 rounded-md border border-border bg-surface px-2.5 text-sm text-fg transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30 focus-visible:border-accent";

export const textareaClasses =
  "w-full rounded-md border border-border bg-surface px-2.5 py-2 text-sm text-fg placeholder:text-faint transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30 focus-visible:border-accent";

export type BadgeTone = "neutral" | "accent" | "success" | "warning" | "danger" | "info";

const BADGE_TONES: Record<BadgeTone, string> = {
  neutral: "bg-subtle text-muted",
  accent: "bg-accent-soft text-accent",
  success: "bg-success/10 text-success",
  warning: "bg-warning/10 text-warning",
  danger: "bg-danger/10 text-danger",
  info: "bg-info/10 text-info",
};

export function badgeClasses(tone: BadgeTone = "neutral", extra?: string): string {
  return cn(
    "inline-flex items-center gap-1 rounded-sm px-1.5 py-0.5 text-xs font-medium",
    BADGE_TONES[tone],
    extra
  );
}

export function Badge({
  tone = "neutral",
  className,
  children,
}: {
  tone?: BadgeTone;
  className?: string;
  children: ReactNode;
}) {
  return <span className={badgeClasses(tone, className)}>{children}</span>;
}

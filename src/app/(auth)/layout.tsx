// src/app/(auth)/layout.tsx
import Link from "next/link";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { buttonClasses } from "@/components/ui/primitives";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col bg-bg text-fg">
      <header className="h-14 border-b border-border bg-bg shrink-0">
        <div className="max-w-screen-2xl mx-auto px-6 lg:px-8 h-full flex items-center justify-between gap-4">
          <Link
            href="/"
            className="flex items-center gap-2 font-semibold text-sm text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30 rounded-md"
          >
            <span className="inline-flex size-6 items-center justify-center rounded-md bg-accent text-accent-fg text-xs font-semibold">
              F
            </span>
            <span>Fördy</span>
          </Link>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Link href="/" className={buttonClasses("ghost")}>
              Startseite
            </Link>
          </div>
        </div>
      </header>
      <main className="flex-1 flex items-start md:items-center px-6 lg:px-8 py-8 lg:py-12">
        <div className="w-full max-w-4xl mx-auto">{children}</div>
      </main>
    </div>
  );
}

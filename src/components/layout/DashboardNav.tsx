// src/components/layout/DashboardNav.tsx
"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  CalendarDays,
  Users,
  BookOpen,
  Settings,
  LogOut,
  Search,
  PanelLeftClose,
  PanelLeftOpen,
  ChevronRight,
  User,
  ChevronDown,
} from "lucide-react";
import { logoutAction } from "@/actions/auth.actions";
import type { AppUserRole } from "@/types/next-auth";
import { cn, buttonClasses } from "@/components/ui/primitives";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { CommandPalette } from "@/components/layout/CommandPalette";

interface Props {
  userName: string;
  clubName: string;
  role: AppUserRole;
  children: React.ReactNode;
}

const NAV_ITEMS = [
  { href: "/dashboard", label: "Übersicht", icon: LayoutDashboard },
  { href: "/events", label: "Maßnahmen", icon: CalendarDays },
  { href: "/participants", label: "Mitglieder", icon: Users },
  { href: "/guide", label: "Richtlinien", icon: BookOpen },
];

function buildBreadcrumbs(pathname: string): Array<{ label: string; href?: string }> {
  const parts = pathname.split("/").filter(Boolean);
  if (parts.length === 0 || parts[0] === "dashboard") {
    return [{ label: "Übersicht" }];
  }
  if (parts[0] === "events") {
    const crumbs: Array<{ label: string; href?: string }> = [
      { label: "Maßnahmen", href: "/events" },
    ];
    if (parts[1] === "new") crumbs.push({ label: "Neue Maßnahme" });
    else if (parts[1]) {
      crumbs.push({ label: "Details", href: parts[2] ? `/events/${parts[1]}` : undefined });
      if (parts[2] === "export") crumbs.push({ label: "Antrag & Export" });
      else if (parts[2] === "split") crumbs.push({ label: "Stadt / Landkreis" });
    }
    return crumbs;
  }
  if (parts[0] === "participants") {
    const crumbs: Array<{ label: string; href?: string }> = [
      { label: "Mitglieder", href: "/participants" },
    ];
    if (parts[1] === "import") crumbs.push({ label: "Import" });
    else if (parts[1]) crumbs.push({ label: "Mitgliedsakte" });
    return crumbs;
  }
  if (parts[0] === "guide") return [{ label: "Richtlinien" }];
  if (parts[0] === "settings") return [{ label: "Verein & Team" }];
  if (parts[0] === "profile") return [{ label: "Mein Profil" }];
  return [{ label: "Übersicht" }];
}

const SIDEBAR_EVENT = "zuschuss-sidebar-change";

function subscribeSidebar(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(SIDEBAR_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(SIDEBAR_EVENT, callback);
  };
}

function getSidebarSnapshot() {
  try {
    return localStorage.getItem("sidebar-collapsed") === "true";
  } catch {
    return false;
  }
}

function getSidebarServerSnapshot() {
  return false;
}

export function DashboardNav({ userName, clubName, role, children }: Props) {
  const pathname = usePathname();
  const isAdmin = role === "CLUB_ADMIN" || role === "SUPER_ADMIN";

  const collapsed = useSyncExternalStore(
    subscribeSidebar,
    getSidebarSnapshot,
    getSidebarServerSnapshot
  );
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      } else if (e.key === "Escape") {
        setMenuOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    function onClick(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, [menuOpen]);

  function toggleCollapsed() {
    const next = !collapsed;
    try {
      localStorage.setItem("sidebar-collapsed", String(next));
      window.dispatchEvent(new Event(SIDEBAR_EVENT));
    } catch {
      /* ignore */
    }
  }

  const items = isAdmin
    ? [...NAV_ITEMS, { href: "/settings", label: "Verein", icon: Settings }]
    : NAV_ITEMS;

  const breadcrumbs = useMemo(() => buildBreadcrumbs(pathname), [pathname]);

  return (
    <div className="min-h-screen flex bg-bg text-fg">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          "hidden md:flex flex-col shrink-0 border-r border-border bg-bg sticky top-0 h-screen transition-[width] duration-150",
          collapsed ? "w-14" : "w-60"
        )}
      >
        <div
          className={cn(
            "h-14 border-b border-border flex items-center shrink-0",
            collapsed ? "justify-center px-2" : "justify-between px-3"
          )}
        >
          {!collapsed && (
            <Link
              href="/dashboard"
              className="flex items-center gap-2 font-semibold text-sm text-fg min-w-0"
            >
              <span className="inline-flex size-6 items-center justify-center rounded-md bg-accent text-accent-fg text-xs font-semibold shrink-0">
                Z
              </span>
              <span className="truncate">Zuschuss-App</span>
            </Link>
          )}
          <button
            type="button"
            onClick={toggleCollapsed}
            title={collapsed ? "Seitenleiste ausklappen" : "Seitenleiste einklappen"}
            aria-label={collapsed ? "Seitenleiste ausklappen" : "Seitenleiste einklappen"}
            className={buttonClasses("ghost")}
          >
            {collapsed ? (
              <PanelLeftOpen className="size-4" strokeWidth={1.75} />
            ) : (
              <PanelLeftClose className="size-4" strokeWidth={1.75} />
            )}
          </button>
        </div>

        {!collapsed && (
          <div className="px-3 pt-4 pb-1">
            <p className="text-xs uppercase tracking-wide text-faint">Verein</p>
            <p className="mt-0.5 text-xs font-medium text-muted truncate">{clubName}</p>
          </div>
        )}

        <nav className="flex-1 px-2 py-3 space-y-1 overflow-y-auto" aria-label="Hauptnavigation">
          {items.map((item) => {
            const active =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                title={collapsed ? item.label : undefined}
                className={cn(
                  "h-8 px-2 rounded-md text-sm flex items-center gap-2 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30",
                  collapsed && "justify-center px-0",
                  active
                    ? "bg-subtle text-fg font-medium"
                    : "text-muted hover:bg-subtle hover:text-fg"
                )}
              >
                <Icon
                  className={cn("size-4 shrink-0", active ? "text-fg" : "text-muted")}
                  strokeWidth={1.75}
                />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </Link>
            );
          })}
        </nav>

        {!collapsed && (
          <div className="p-3 border-t border-border text-xs text-muted">
            <p className="truncate font-medium text-fg">{userName}</p>
            <p className="text-faint">{isAdmin ? "Vereins-Admin" : "Übungsleiter/in"}</p>
          </div>
        )}
      </aside>

      {/* Right Column: Topbar + Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-14 border-b border-border bg-bg sticky top-0 z-30 flex items-center justify-between gap-4 px-6 lg:px-8 shrink-0">
          {/* Breadcrumb + Mobile Brand */}
          <div className="flex items-center gap-2 min-w-0 text-sm">
            <Link
              href="/dashboard"
              className="md:hidden inline-flex size-7 items-center justify-center rounded-md bg-accent text-accent-fg text-xs font-semibold shrink-0"
              aria-label="Zuschuss-App Start"
            >
              Z
            </Link>
            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 min-w-0">
              <span className="hidden sm:inline text-muted truncate">{clubName}</span>
              <ChevronRight className="hidden sm:inline size-3.5 text-faint shrink-0" strokeWidth={1.75} />
              {breadcrumbs.map((crumb, idx) => (
                <span key={crumb.label} className="flex items-center gap-1.5 min-w-0">
                  {idx > 0 && (
                    <ChevronRight className="size-3.5 text-faint shrink-0" strokeWidth={1.75} />
                  )}
                  {crumb.href ? (
                    <Link
                      href={crumb.href}
                      className="text-muted hover:text-fg transition-colors duration-150 truncate"
                    >
                      {crumb.label}
                    </Link>
                  ) : (
                    <span className="font-medium text-fg truncate">{crumb.label}</span>
                  )}
                </span>
              ))}
            </nav>
          </div>

          {/* Search (⌘K), Theme Toggle, User Menu */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="h-8 px-2.5 rounded-md border border-border bg-surface text-xs text-muted hover:bg-subtle hover:text-fg flex items-center gap-2 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30 cursor-pointer"
            >
              <Search className="size-3.5 text-muted" strokeWidth={1.75} />
              <span className="hidden sm:inline">Suchen…</span>
              <kbd className="hidden sm:inline rounded-sm bg-subtle px-1 py-0.5 font-mono text-[11px] text-faint">
                ⌘K
              </kbd>
            </button>

            <ThemeToggle />

            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                aria-expanded={menuOpen}
                aria-haspopup="menu"
                className={buttonClasses("ghost", "px-2 gap-1.5")}
              >
                <User className="size-4 text-muted" strokeWidth={1.75} />
                <span className="hidden sm:inline text-sm text-fg font-medium max-w-36 truncate">
                  {userName}
                </span>
                <ChevronDown className="size-3.5 text-muted" strokeWidth={1.75} />
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-1.5 w-52 rounded-lg border border-border bg-surface shadow-lg p-1 z-40"
                >
                  <div className="px-2.5 py-2 border-b border-border">
                    <p className="text-sm font-medium text-fg truncate">{userName}</p>
                    <p className="text-xs text-muted truncate">
                      {isAdmin ? "Vereins-Admin" : "Übungsleiter/in"}
                    </p>
                  </div>
                  <div className="py-1 space-y-0.5">
                    <Link
                      href="/profile"
                      role="menuitem"
                      onClick={() => setMenuOpen(false)}
                      className="h-8 px-2.5 rounded-md flex items-center gap-2 text-sm text-muted hover:bg-subtle hover:text-fg transition-colors duration-150"
                    >
                      <User className="size-4" strokeWidth={1.75} />
                      Mein Profil
                    </Link>
                    {isAdmin && (
                      <Link
                        href="/settings"
                        role="menuitem"
                        onClick={() => setMenuOpen(false)}
                        className="h-8 px-2.5 rounded-md flex items-center gap-2 text-sm text-muted hover:bg-subtle hover:text-fg transition-colors duration-150"
                      >
                        <Settings className="size-4" strokeWidth={1.75} />
                        Verein & Team
                      </Link>
                    )}
                  </div>
                  <div className="pt-1 border-t border-border">
                    <form action={logoutAction}>
                      <button
                        type="submit"
                        role="menuitem"
                        className="w-full h-8 px-2.5 rounded-md flex items-center gap-2 text-sm text-danger hover:bg-danger/10 transition-colors duration-150 cursor-pointer text-left"
                      >
                        <LogOut className="size-4" strokeWidth={1.75} />
                        Abmelden
                      </button>
                    </form>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 w-full max-w-screen-2xl mx-auto px-6 py-6 lg:px-8 pb-20 md:pb-8">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile Navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 border-t border-border bg-surface flex justify-around py-1.5 px-1"
      >
        {items.map((item) => {
          const active =
            pathname === item.href || pathname.startsWith(`${item.href}/`);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex flex-col items-center justify-center gap-0.5 rounded-md px-2 py-1 min-h-8 text-[11px] font-medium transition-colors duration-150",
                active ? "text-accent" : "text-muted"
              )}
            >
              <Icon className="size-4" strokeWidth={1.75} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {paletteOpen && (
        <CommandPalette
          open={paletteOpen}
          onClose={() => setPaletteOpen(false)}
          isAdmin={isAdmin}
        />
      )}
    </div>
  );
}

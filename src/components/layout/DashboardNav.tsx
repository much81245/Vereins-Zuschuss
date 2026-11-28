// src/components/layout/DashboardNav.tsx
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  CalendarDays,
  Users,
  BookOpen,
  Settings,
  LogOut,
} from "lucide-react";
import { logoutAction } from "@/actions/auth.actions";
import type { AppUserRole } from "@/types/next-auth";

interface Props {
  userName: string;
  clubName: string;
  role: AppUserRole;
}

const NAV_ITEMS = [
  { href: "/dashboard", label: "Übersicht", icon: LayoutDashboard },
  { href: "/events", label: "Maßnahmen", icon: CalendarDays },
  { href: "/participants", label: "Teilnehmende", icon: Users },
  { href: "/guide", label: "Richtlinien", icon: BookOpen },
];

export function DashboardNav({ userName, clubName, role }: Props) {
  const pathname = usePathname();
  const isAdmin = role === "CLUB_ADMIN" || role === "SUPER_ADMIN";

  const items = isAdmin
    ? [...NAV_ITEMS, { href: "/settings", label: "Verein", icon: Settings }]
    : NAV_ITEMS;

  return (
    <>
      {/* Top-Bar (Mobile + Desktop) */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href="/dashboard"
              className="flex items-center gap-2 font-bold text-slate-900 shrink-0"
            >
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white text-sm">
                Z
              </span>
              <span className="hidden sm:inline">Zuschuss-App</span>
            </Link>
            <span className="text-slate-300 hidden sm:inline">|</span>
            <span className="text-sm font-medium text-slate-600 truncate">
              {clubName}
            </span>
          </div>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-1">
            {items.map((item) => {
              const active =
                pathname === item.href || pathname.startsWith(`${item.href}/`);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium transition-colors ${
                    active
                      ? "bg-blue-50 text-blue-700"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* User + Logout */}
          <div className="flex items-center gap-3 shrink-0">
            <Link href="/profile" className="hidden sm:block text-right hover:opacity-80">
              <p className="text-sm font-medium text-slate-800 leading-tight">
                {userName}
              </p>
              <p className="text-xs text-slate-500">
                {isAdmin ? "Vereins-Admin" : "Übungsleiter/in"}
              </p>
            </Link>
            <form action={logoutAction}>
              <button
                type="submit"
                title="Abmelden"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
                <span className="hidden sm:inline">Abmelden</span>
              </button>
            </form>
          </div>
        </div>
      </header>

      {/* Mobile Bottom Navigation (Touch-freundlich auf Smartphones/Tablets) */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 border-t border-slate-200 bg-white flex justify-around py-2 px-1">
        {items.map((item) => {
          const active =
            pathname === item.href || pathname.startsWith(`${item.href}/`);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center gap-0.5 rounded-lg px-2 py-1 text-[11px] font-medium ${
                active ? "text-blue-600" : "text-slate-500"
              }`}
            >
              <Icon className="h-5 w-5" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}

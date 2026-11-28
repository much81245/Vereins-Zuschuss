// src/lib/auth.config.ts
// Edge-kompatible NextAuth v5 Konfiguration (ohne DB-Treiber-Import für Middleware)

import type { NextAuthConfig } from "next-auth";
import type { AppUserRole } from "@/types/next-auth";

const PROTECTED_PREFIXES = [
  "/dashboard",
  "/events",
  "/participants",
  "/guide",
  "/settings",
  "/profile",
];

export const authConfig = {
  secret: process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET,
  trustHost: process.env.AUTH_TRUST_HOST !== "false",
  pages: {
    signIn: "/login",
  },
  session: {
    strategy: "jwt",
    maxAge: 30 * 24 * 60 * 60, // 30 Tage
  },
  callbacks: {
    authorized({ auth, request: { nextUrl } }) {
      const isLoggedIn = Boolean(auth?.user);
      const pathname = nextUrl.pathname;

      const isProtected = PROTECTED_PREFIXES.some((prefix) =>
        pathname.startsWith(prefix)
      );
      const isAuthPage = pathname === "/login" || pathname === "/register";

      if (isProtected && !isLoggedIn) {
        return false; // NextAuth leitet automatisch auf pages.signIn (/login)
      }

      if (isAuthPage && isLoggedIn) {
        return Response.redirect(new URL("/dashboard", nextUrl));
      }

      // Einstellungen nur für CLUB_ADMIN oder SUPER_ADMIN
      if (pathname.startsWith("/settings") && isLoggedIn) {
        const role = auth?.user?.role;
        if (role !== "CLUB_ADMIN" && role !== "SUPER_ADMIN") {
          return Response.redirect(new URL("/dashboard", nextUrl));
        }
      }

      return true;
    },
    jwt({ token, user }) {
      if (user) {
        token.id = user.id as string;
        token.role = user.role;
        token.clubId = user.clubId;
        token.clubName = user.clubName;
      }
      return token;
    },
    session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string;
        session.user.role = token.role as AppUserRole;
        session.user.clubId = token.clubId as string;
        session.user.clubName = token.clubName as string;
      }
      return session;
    },
  },
  providers: [], // Credentials-Provider wird in src/lib/auth.ts ergänzt
} satisfies NextAuthConfig;

// src/types/next-auth.d.ts
import type { DefaultSession } from "next-auth";

export type AppUserRole = "CLUB_ADMIN" | "TRAINER" | "SUPER_ADMIN";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      role: AppUserRole;
      clubId: string;
      clubName: string;
    } & DefaultSession["user"];
  }

  interface User {
    role: AppUserRole;
    clubId: string;
    clubName: string;
  }
}

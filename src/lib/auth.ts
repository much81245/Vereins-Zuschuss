// src/lib/auth.ts
// Vollständige NextAuth v5 Instanz mit Credentials-Provider & Prisma 8 DB-Check

import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { db } from "@/lib/prisma";
import { authConfig } from "@/lib/auth.config";
import type { AppUserRole } from "@/types/next-auth";

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      name: "Anmeldedaten",
      credentials: {
        email: { label: "E-Mail", type: "email" },
        password: { label: "Passwort", type: "password" },
      },
      async authorize(credentials) {
        const parsed = loginSchema.safeParse(credentials);
        if (!parsed.success) return null;

        const email = parsed.data.email.trim().toLowerCase();

        const user = await db.orm.public.User
          .where({ email })
          .include("club", (c) => c.select("id", "name"))
          .first();

        if (!user || !user.isActive || !user.club) {
          return null;
        }

        const passwordMatch = await bcrypt.compare(
          parsed.data.password,
          user.passwordHash
        );

        if (!passwordMatch) return null;

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role as AppUserRole,
          clubId: user.club.id,
          clubName: user.club.name,
        };
      },
    }),
  ],
});

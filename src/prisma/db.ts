import 'dotenv/config';
import postgres from '@prisma/orm-postgres/runtime';
import { contractFromJson } from '@prisma/orm-postgres/static';
import type { Contract } from './contract.d.js';
import contractJson from './contract.json' with { type: 'json' };

export const contract = contractFromJson<Contract>(contractJson);

// Supabase (Session Pooler, Port 5432) begrenzt die Verbindungen pro Projekt.
// Auf Serverless-Hosting (z. B. Vercel) daher DATABASE_POOL_MAX=1–3 setzen.
const poolMax = Number(process.env['DATABASE_POOL_MAX'] ?? 10);

export const db = postgres({
  contract,
  url: process.env['DATABASE_URL']!,
  poolOptions: {
    max: Number.isInteger(poolMax) && poolMax > 0 ? poolMax : 10,
    connectionTimeoutMillis: 20_000,
  },
});

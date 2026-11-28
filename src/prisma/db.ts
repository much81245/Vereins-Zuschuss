import 'dotenv/config';
import postgres from '@prisma/orm-postgres/runtime';
import { contractFromJson } from '@prisma/orm-postgres/static';
import type { Contract } from './contract.d.js';
import contractJson from './contract.json' with { type: 'json' };

export const contract = contractFromJson<Contract>(contractJson);

// Supabase (Session Pooler, Port 5432) begrenzt die Verbindungen pro Projekt auf max. 15.
// Default daher konservativ auf 1 (Produktion/Serverless) bzw. 2 (lokal) setzen.
const defaultPoolMax = process.env['NODE_ENV'] === 'production' ? 1 : 2;
const poolMax = Number(process.env['DATABASE_POOL_MAX'] ?? defaultPoolMax);

const globalForDb = globalThis as unknown as {
  __foerdyDb?: ReturnType<typeof postgres<Contract>>;
};

export const db =
  globalForDb.__foerdyDb ??
  postgres({
    contract,
    url: process.env['DATABASE_URL']!,
    poolOptions: {
      max: Number.isInteger(poolMax) && poolMax > 0 ? poolMax : defaultPoolMax,
      idleTimeoutMillis: 5_000,
      connectionTimeoutMillis: 20_000,
    },
  });

if (process.env['NODE_ENV'] !== 'production') {
  globalForDb.__foerdyDb = db;
}

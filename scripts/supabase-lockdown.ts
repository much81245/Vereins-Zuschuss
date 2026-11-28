// scripts/supabase-lockdown.ts
// Sichert die App-Tabellen in Supabase ab.
//
// Supabase stellt das Schema "public" standardmäßig über die REST-/GraphQL-API
// (Data API) bereit und vergibt dafür Rechte an die Rollen "anon" und
// "authenticated". Diese App greift ausschließlich serverseitig über DATABASE_URL
// zu – die personenbezogenen Daten (Kinder, Adressen, Unterschriften) dürfen also
// NICHT über den öffentlichen anon-Key lesbar sein.
//
// Das Skript entzieht anon/authenticated alle Rechte auf die App-Tabellen und
// ändert die Default-Privileges, damit künftig angelegte Tabellen ebenfalls nicht
// freigegeben werden. (RLS wird bewusst nicht per SQL aktiviert: Es ist nicht Teil
// des Prisma-Contracts und würde von `prisma db update` wieder entfernt. Rechte
// verwaltet Prisma nicht – sie bleiben dauerhaft bestehen.)
//
//   npm run db:supabase-lockdown
//
// Idempotent; zur Sicherheit nach jedem `prisma db update` erneut ausführen.

import "dotenv/config";
import pg from "pg";
import contract from "../src/prisma/contract.json" with { type: "json" };

function appTables(): string[] {
  const ns = (contract as unknown as {
    storage: { namespaces: Record<string, { entries?: { table?: Record<string, unknown> } }> };
  }).storage.namespaces;
  return Object.keys(ns["public"]?.entries?.table ?? {});
}

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL fehlt");
  const client = new pg.Client({ connectionString: url });
  await client.connect();

  const roles = await client.query<{ rolname: string }>(
    "select rolname from pg_roles where rolname in ('anon','authenticated')"
  );
  if (roles.rowCount === 0) {
    console.log("Keine Supabase-Rollen gefunden – vermutlich keine Supabase-Datenbank. Nichts zu tun.");
    await client.end();
    return;
  }
  const targetRoles = roles.rows.map((r) => r.rolname).join(", ");

  const existing = await client.query<{ tablename: string }>(
    "select tablename from pg_tables where schemaname = 'public'"
  );
  const present = new Set(existing.rows.map((r) => r.tablename));
  const tables = appTables().filter((t) => present.has(t));
  if (tables.length === 0) {
    throw new Error("Keine App-Tabellen in public gefunden – zuerst `npx prisma db update` ausführen.");
  }

  await client.query("begin");
  for (const t of tables) {
    await client.query(`revoke all on table public."${t}" from ${targetRoles}`);
    console.log(`  ✔ ${t}: Rechte für ${targetRoles} entzogen`);
  }
  // Neue Tabellen/Sequenzen/Funktionen, die die Rolle der App anlegt, nicht automatisch freigeben
  for (const obj of ["tables", "sequences", "functions"]) {
    await client.query(
      `alter default privileges in schema public revoke all on ${obj} from ${targetRoles}`
    );
  }
  // Interne Prisma-Schemas ebenfalls nicht über die API erreichbar machen
  await client.query(`revoke usage on schema prisma_contract from ${targetRoles}`).catch(() => undefined);
  await client.query("commit");

  console.log(`✔ ${tables.length} Tabellen abgesichert. Die App (Rolle postgres) ist als Eigentümerin nicht betroffen.`);
  await client.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

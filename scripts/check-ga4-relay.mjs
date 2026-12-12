import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const root = fileURLToPath(new URL("..", import.meta.url));
export const migration = "supabase/migrations/20261211_analytics_consent_registry.sql";

export async function openRelayTestDatabase(moduleUrl) {
  const { PGlite } = await import(moduleUrl);
  const db = new PGlite();
  await db.exec("create role anon; create role authenticated; create role service_role;");
  await db.exec(readFileSync(resolve(root, migration), "utf8"));
  return db;
}

export async function setRelayEnabled(db, enabled) {
  await db.query("update public.analytics_relay_control set enabled = $1 where id", [enabled]);
}

import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import pg from "pg";
import { runMigrations, type SqlMigration } from "../server/db/migration-runner";

async function loadMigrations(): Promise<SqlMigration[]> {
  const migrationsDir = path.resolve(import.meta.dirname, "..", "migrations");
  const filenames = (await readdir(migrationsDir))
    .filter((filename) => filename.endsWith(".sql"))
    .sort((left, right) => left.localeCompare(right));
  return Promise.all(filenames.map(async (filename) => ({
    filename,
    sql: await readFile(path.join(migrationsDir, filename), "utf8"),
  })));
}

async function main() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL must be set.");
  const dryRun = process.argv.includes("--dry-run") || process.argv.includes("--status");
  const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
  const client = await pool.connect();
  try {
    const result = await runMigrations(client, { migrations: await loadMigrations(), dryRun });
    console.log(JSON.stringify({ mode: dryRun ? "status" : "migrate", ...result }, null, 2));
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});

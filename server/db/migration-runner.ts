import { createHash } from "node:crypto";

export interface MigrationClient {
  query(sql: string, values?: unknown[]): Promise<{ rows: Array<{ filename: string; checksum: string }> }>;
}

export interface SqlMigration {
  filename: string;
  sql: string;
}

export interface MigrationResult {
  applied: string[];
  pending: string[];
}

const ADVISORY_LOCK_KEY = 778_201_726;

function checksum(sql: string): string {
  return createHash("sha256").update(sql).digest("hex");
}

export async function runMigrations(
  client: MigrationClient,
  options: { migrations: SqlMigration[]; dryRun?: boolean },
): Promise<MigrationResult> {
  const migrations = [...options.migrations].sort((left, right) =>
    left.filename.localeCompare(right.filename),
  );
  let locked = false;

  try {
    await client.query("SELECT pg_advisory_lock($1)", [ADVISORY_LOCK_KEY]);
    locked = true;
    let appliedRows: { rows: Array<{ filename: string; checksum: string }> };
    if (options.dryRun) {
      try {
        appliedRows = await client.query(
          "SELECT filename, checksum FROM schema_migrations ORDER BY filename",
        );
      } catch (error: any) {
        if (error?.code !== "42P01") throw error;
        appliedRows = { rows: [] };
      }
    } else {
      await client.query(`
        CREATE TABLE IF NOT EXISTS schema_migrations (
          filename text PRIMARY KEY,
          checksum char(64) NOT NULL,
          applied_at timestamptz NOT NULL DEFAULT now()
        )
      `);
      appliedRows = await client.query(
        "SELECT filename, checksum FROM schema_migrations ORDER BY filename",
      );
    }
    const appliedByFilename = new Map(
      appliedRows.rows.map((row) => [row.filename, row.checksum]),
    );
    const sourceByFilename = new Map(
      migrations.map((migration) => [migration.filename, migration]),
    );

    for (const applied of appliedRows.rows) {
      const migration = sourceByFilename.get(applied.filename);
      if (!migration || checksum(migration.sql) !== applied.checksum) {
        throw new Error(`Migration checksum drift detected for ${applied.filename}`);
      }
    }

    const pending = migrations.filter(
      (migration) => !appliedByFilename.has(migration.filename),
    );
    if (options.dryRun) return { applied: [], pending: pending.map((migration) => migration.filename) };

    const applied: string[] = [];
    for (const migration of pending) {
      try {
        await client.query("BEGIN");
        await client.query(migration.sql);
        await client.query(
          "INSERT INTO schema_migrations (filename, checksum) VALUES ($1, $2)",
          [migration.filename, checksum(migration.sql)],
        );
        await client.query("COMMIT");
        applied.push(migration.filename);
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      }
    }

    return { applied, pending: pending.map((migration) => migration.filename) };
  } finally {
    if (locked) await client.query("SELECT pg_advisory_unlock($1)", [ADVISORY_LOCK_KEY]);
  }
}

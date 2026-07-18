import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { runMigrations, type MigrationClient } from "./migration-runner";

function checksum(sql: string) {
  return createHash("sha256").update(sql).digest("hex");
}

function createClient(applied: Array<{ filename: string; checksum: string }> = []) {
  const calls: Array<{ sql: string; values?: unknown[] }> = [];
  const client: MigrationClient = {
    async query(sql, values) {
      calls.push({ sql, values });
      if (sql.includes("FROM schema_migrations")) return { rows: applied };
      return { rows: [] };
    },
  };
  return { client, calls };
}

describe("migration runner", () => {
  it("creates loan events before invitation migrations and keeps the later migration repeatable", async () => {
    const migrationsDir = path.resolve(import.meta.dirname, "..", "..", "migrations");
    const [statuses, invitations, auditedPayments, invitationPurpose] = await Promise.all([
      readFile(path.join(migrationsDir, "0000_expand_loan_statuses.sql"), "utf8"),
      readFile(path.join(migrationsDir, "0005_add_secure_loan_invitations.sql"), "utf8"),
      readFile(path.join(migrationsDir, "0007_add_audited_payment_requests.sql"), "utf8"),
      readFile(path.join(migrationsDir, "0012_add_invitation_purpose.sql"), "utf8"),
    ]);

    expect(statuses).toContain("ADD VALUE IF NOT EXISTS 'draft'");
    expect(invitations).toContain('CREATE TABLE IF NOT EXISTS "loan_events"');
    expect(auditedPayments).toContain('CREATE TABLE IF NOT EXISTS "loan_events"');
    expect(auditedPayments).toContain('CREATE INDEX IF NOT EXISTS "loan_events_loan_id_idx"');
    expect(invitationPurpose).toMatch(/ADD COLUMN IF NOT EXISTS "purpose"/);
    expect(invitationPurpose).toMatch(/DEFAULT 'agreement'/);
    expect(invitationPurpose).toContain("CHECK (purpose IN ('agreement', 'loan_access'))");
    expect(invitationPurpose).toMatch(/ALTER COLUMN "purpose" DROP DEFAULT/);
  });

  it("applies pending files in lexical order and records their checksums", async () => {
    const { client, calls } = createClient();

    const result = await runMigrations(client, {
      migrations: [
        { filename: "0002_second.sql", sql: "SELECT 2;" },
        { filename: "0001_first.sql", sql: "SELECT 1;" },
      ],
    });

    expect(result.applied).toEqual(["0001_first.sql", "0002_second.sql"]);
    expect(calls.map((call) => call.sql)).toContain("BEGIN");
    expect(calls.filter((call) => call.sql === "SELECT 1;" || call.sql === "SELECT 2;").map((call) => call.sql)).toEqual(["SELECT 1;", "SELECT 2;"]);
    expect(calls.filter((call) => call.sql.includes("INSERT INTO schema_migrations")).map((call) => call.values)).toEqual([
      ["0001_first.sql", checksum("SELECT 1;")],
      ["0002_second.sql", checksum("SELECT 2;")],
    ]);
  });

  it("rejects checksum drift before it runs any pending migration", async () => {
    const { client, calls } = createClient([{ filename: "0001_first.sql", checksum: "stale" }]);

    await expect(runMigrations(client, {
      migrations: [{ filename: "0001_first.sql", sql: "SELECT 1;" }],
    })).rejects.toThrow("Migration checksum drift");

    expect(calls).not.toContainEqual(expect.objectContaining({ sql: "BEGIN" }));
  });

  it("reports pending migrations without modifying the database in dry-run mode", async () => {
    const { client, calls } = createClient([{ filename: "0001_first.sql", checksum: checksum("SELECT 1;") }]);

    const result = await runMigrations(client, {
      dryRun: true,
      migrations: [
        { filename: "0001_first.sql", sql: "SELECT 1;" },
        { filename: "0002_second.sql", sql: "SELECT 2;" },
      ],
    });

    expect(result.pending).toEqual(["0002_second.sql"]);
    expect(calls.map((call) => call.sql)).not.toContain("BEGIN");
    expect(calls.some((call) => call.sql.includes("CREATE TABLE IF NOT EXISTS schema_migrations"))).toBe(false);
  });
});

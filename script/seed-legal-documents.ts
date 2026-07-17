import { readFileSync } from "node:fs";
import path from "node:path";
import pg from "pg";
import {
  createLegalSeedDocuments,
  seedLegalDocuments,
} from "../server/domain/legal-seed";
import { upsertImmutableLegalSeed } from "../server/domain/legal-seed-repository";

async function main() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL must be set.");
  const legalDir = path.resolve(import.meta.dirname, "..", "client", "src", "content", "legal");
  const canonicalDocuments = createLegalSeedDocuments((filename) =>
    readFileSync(path.join(legalDir, filename), "utf8"),
  );

  const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
  const repository = {
    async upsert(document) {
      await upsertImmutableLegalSeed(pool, document);
    },
  };
  try {
    await seedLegalDocuments(repository, canonicalDocuments);
    console.log(`Seeded ${canonicalDocuments.length} published legal test versions.`);
  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});

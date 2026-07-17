import type { LegalSeedDocument } from "./legal-seed";

export interface LegalSeedQueryClient {
  query(
    sql: string,
    values?: unknown[],
  ): Promise<{ rows: Array<{ id?: string; content_hash?: string }> }>;
}

export async function inLegalSeedTransaction<T>(
  client: LegalSeedQueryClient,
  work: (transaction: LegalSeedQueryClient) => Promise<T>,
): Promise<T> {
  await client.query("BEGIN");
  try {
    const result = await work(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  }
}

export async function upsertImmutableLegalSeed(
  client: LegalSeedQueryClient,
  document: LegalSeedDocument,
): Promise<void> {
  const inserted = await client.query(
    "INSERT INTO document_versions (type, version, title, content, content_hash, status, published_at) VALUES ($1, $2, $3, $4, $5, $6, $7) ON CONFLICT (type, version) DO NOTHING RETURNING id",
    [document.type, document.version, document.title, document.content, document.contentHash, document.status, document.publishedAt],
  );
  if (inserted.rows.length > 0) return;

  const existing = await client.query(
    "SELECT content_hash FROM document_versions WHERE type = $1 AND version = $2",
    [document.type, document.version],
  );
  if (existing.rows[0]?.content_hash !== document.contentHash) {
    throw new Error(`Legal document version drift detected for ${document.type}:${document.version}`);
  }
}

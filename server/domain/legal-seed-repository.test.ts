import { describe, expect, it } from "vitest";
import { upsertImmutableLegalSeed } from "./legal-seed-repository";
import type { LegalSeedDocument } from "./legal-seed";

const document: LegalSeedDocument = {
  type: "privacy",
  version: "2026-07-17-test.1",
  title: "Privacy",
  content: "working draft; Russian lawyer review required",
  contentHash: "a".repeat(64),
  status: "published",
  publishedAt: new Date("2026-07-17T00:00:00.000Z"),
};

describe("immutable legal seed repository", () => {
  it("accepts a repeat seed only when the published hash is unchanged", async () => {
    const queries: string[] = [];
    await upsertImmutableLegalSeed({
      async query(sql) {
        queries.push(sql);
        return { rows: sql.startsWith("INSERT") ? [] : [{ content_hash: document.contentHash }] };
      },
    }, document);

    expect(queries).toHaveLength(2);
  });

  it("rejects a changed published version instead of overwriting it", async () => {
    await expect(upsertImmutableLegalSeed({
      async query(sql) {
        return { rows: sql.startsWith("INSERT") ? [] : [{ content_hash: "b".repeat(64) }] };
      },
    }, document)).rejects.toThrow("Legal document version drift");
  });
});

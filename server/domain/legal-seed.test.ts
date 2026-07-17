import { describe, expect, it } from "vitest";
import {
  LEGAL_DOCUMENT_TYPES,
  createLegalSeedDocuments,
  seedLegalDocuments,
  type LegalDocumentSeedRepository,
} from "./legal-seed";

const warning = "рабочий проект; публикация запрещена до финальной проверки российским практикующим юристом";

describe("legal document seed", () => {
  it("selects exactly the eight canonical files and hashes their untouched Russian warning", () => {
    const documents = createLegalSeedDocuments((filename) => `# ${filename}\n\n${warning}`);

    expect(documents.map((document) => document.type)).toEqual(LEGAL_DOCUMENT_TYPES);
    expect(documents).toHaveLength(8);
    expect(documents.every((document) => document.content.includes(warning))).toBe(true);
    expect(documents.every((document) => /^[a-f0-9]{64}$/.test(document.contentHash))).toBe(true);
    expect(documents.map((document) => document.version)).toEqual(Array(8).fill("2026-07-17-test.1"));
  });

  it("upserts deterministic published test versions idempotently", async () => {
    const stored = new Map<string, unknown>();
    const repository: LegalDocumentSeedRepository = {
      async upsert(document) {
        stored.set(`${document.type}:${document.version}`, document);
      },
    };
    const documents = createLegalSeedDocuments((filename) => `# ${filename}\n\n${warning}`);

    await seedLegalDocuments(repository, documents);
    await seedLegalDocuments(repository, documents);

    expect(stored).toHaveLength(8);
    expect([...stored.values()]).toEqual(documents);
    expect(documents.every((document) => document.status === "published")).toBe(true);
  });
});

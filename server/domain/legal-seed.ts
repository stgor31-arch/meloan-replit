import { createHash } from "node:crypto";

export const LEGAL_DOCUMENT_TYPES = [
  "cookies",
  "data-retention",
  "electronic-interaction",
  "personal-data-consent",
  "privacy",
  "service-role",
  "support-policy",
  "terms",
] as const;

export interface LegalSeedDocument {
  type: (typeof LEGAL_DOCUMENT_TYPES)[number];
  version: "2026-07-17-test.1";
  title: string;
  content: string;
  contentHash: string;
  status: "published";
  publishedAt: Date;
}

export interface LegalDocumentSeedRepository {
  upsert(document: LegalSeedDocument): Promise<void>;
}

function titleFromMarkdown(content: string, filename: string): string {
  return content.match(/^#\s+(.+)$/m)?.[1] ?? filename;
}

export function createLegalSeedDocuments(
  readMarkdown: (filename: string) => string,
): LegalSeedDocument[] {
  return LEGAL_DOCUMENT_TYPES.map((type) => {
    const filename = `${type}.md`;
    const content = readMarkdown(filename);
    return {
      type,
      version: "2026-07-17-test.1",
      title: titleFromMarkdown(content, filename),
      content,
      contentHash: createHash("sha256").update(content).digest("hex"),
      status: "published",
      publishedAt: new Date("2026-07-17T00:00:00.000Z"),
    };
  });
}

export async function seedLegalDocuments(
  repository: LegalDocumentSeedRepository,
  documents: LegalSeedDocument[],
): Promise<void> {
  for (const document of documents) await repository.upsert(document);
}

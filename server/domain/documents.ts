export type DocumentVersionStatus = "draft" | "published" | "retired";

export interface DocumentVersionRecord {
  id: string;
  type: string;
  version: string;
  status: DocumentVersionStatus;
  contentHash: string;
}

export function assertDocumentEditable(document: DocumentVersionRecord): void {
  if (document.status !== "draft") {
    throw new Error("Published or retired document versions are immutable");
  }
}

export function assertDocumentAcceptable(document: DocumentVersionRecord): void {
  if (document.status !== "published") {
    throw new Error("Consent requires a published document version");
  }
}

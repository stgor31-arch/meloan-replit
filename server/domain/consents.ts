export interface BuildConsentInput {
  subjectType: "user" | "borrower";
  subjectId: string;
  documentVersionId: string;
  loanId: string | null;
  context: Record<string, unknown>;
  acceptedAt: Date;
}

export function buildConsentRecord(input: BuildConsentInput) {
  if (!input.documentVersionId.trim()) {
    throw new Error("documentVersionId is required");
  }
  if (!input.subjectId.trim()) {
    throw new Error("subjectId is required");
  }

  return {
    subjectType: input.subjectType,
    subjectId: input.subjectId,
    documentVersionId: input.documentVersionId,
    loanId: input.loanId,
    contextJson: input.context,
    acceptedAt: input.acceptedAt,
  };
}

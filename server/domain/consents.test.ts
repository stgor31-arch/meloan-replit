import { describe, expect, it } from "vitest";
import { buildConsentRecord } from "./consents";

describe("buildConsentRecord", () => {
  it("always binds consent to an explicit document version", () => {
    const consent = buildConsentRecord({
      subjectType: "user",
      subjectId: "user-1",
      documentVersionId: "document-version-1",
      loanId: null,
      context: { source: "profile" },
      acceptedAt: new Date("2026-07-16T10:00:00.000Z"),
    });

    expect(consent).toEqual({
      subjectType: "user",
      subjectId: "user-1",
      documentVersionId: "document-version-1",
      loanId: null,
      contextJson: { source: "profile" },
      acceptedAt: new Date("2026-07-16T10:00:00.000Z"),
    });
  });

  it("rejects consent without a document version id", () => {
    expect(() =>
      buildConsentRecord({
        subjectType: "user",
        subjectId: "user-1",
        documentVersionId: "",
        loanId: null,
        context: {},
        acceptedAt: new Date(),
      }),
    ).toThrow("documentVersionId is required");
  });
});

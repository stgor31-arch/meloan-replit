import { describe, expect, it } from "vitest";
import {
  assertDocumentEditable,
  assertDocumentAcceptable,
  type DocumentVersionRecord,
} from "./documents";

const draft: DocumentVersionRecord = {
  id: "doc-1",
  type: "privacy",
  version: "2026-07-16-draft.1",
  status: "draft",
  contentHash: "hash-1",
};

describe("document versions", () => {
  it("allows editing a draft", () => {
    expect(() => assertDocumentEditable(draft)).not.toThrow();
  });

  it.each(["published", "retired"] as const)(
    "prevents editing a %s document",
    (status) => {
      expect(() =>
        assertDocumentEditable({ ...draft, status }),
      ).toThrow("Published or retired document versions are immutable");
    },
  );

  it("only allows consent to a published version", () => {
    expect(() =>
      assertDocumentAcceptable({ ...draft, status: "published" }),
    ).not.toThrow();
    expect(() => assertDocumentAcceptable(draft)).toThrow(
      "Consent requires a published document version",
    );
  });
});

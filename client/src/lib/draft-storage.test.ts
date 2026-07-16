// @vitest-environment jsdom

import { beforeEach, describe, expect, it } from "vitest";
import {
  clearLocalLoanDraft,
  loadLocalLoanDraft,
  saveLocalLoanDraft,
} from "./draft-storage";

const draft = {
  borrowerName: "Иван Иванов",
  borrowerContact: "+79990000000",
  borrowerNote: "",
  terms: {
    amount: 100_000,
    termMonths: 12,
    annualRatePercent: "20",
    frequency: "monthly" as const,
    startDate: "2026-07-16",
  },
};

describe("local loan draft storage", () => {
  beforeEach(() => localStorage.clear());

  it("saves and loads the current loan draft", () => {
    saveLocalLoanDraft(draft, "profile-1");
    expect(loadLocalLoanDraft("profile-1")).toEqual(draft);
  });

  it("clears the current loan draft", () => {
    saveLocalLoanDraft(draft, "profile-1");
    clearLocalLoanDraft("profile-1");
    expect(loadLocalLoanDraft("profile-1")).toBeNull();
  });

  it("ignores malformed stored data", () => {
    localStorage.setItem("meloan:create-loan-draft:v1:profile-1", "{broken");
    expect(loadLocalLoanDraft("profile-1")).toBeNull();
  });

  it("ignores structurally invalid stored data", () => {
    localStorage.setItem(
      "meloan:create-loan-draft:v1:profile-1",
      JSON.stringify({ savedAt: Date.now(), draft: { terms: null } }),
    );
    expect(loadLocalLoanDraft("profile-1")).toBeNull();
  });

  it("does not expose a draft to another lender profile", () => {
    saveLocalLoanDraft(draft, "profile-1");
    expect(loadLocalLoanDraft("profile-2")).toBeNull();
  });
});

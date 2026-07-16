import type { CreateLoanWizardData } from "@/pages/master/create-loan/types";
import { z } from "zod";

const STORAGE_KEY_PREFIX = "meloan:create-loan-draft:v1";
const MAX_DRAFT_AGE_MS = 7 * 24 * 60 * 60 * 1000;

const draftSchema = z.object({
  borrowerName: z.string(),
  borrowerContact: z.string(),
  borrowerNote: z.string(),
  terms: z.object({
    amount: z.number().int().positive(),
    termMonths: z.number().int().positive(),
    annualRatePercent: z.string(),
    frequency: z.enum(["once", "monthly", "weekly", "daily"]),
    startDate: z.string(),
    firstPaymentDate: z.string().optional(),
  }),
});

const storedDraftSchema = z.object({
  savedAt: z.number(),
  draft: draftSchema,
});

export type CreateLoanDraft = CreateLoanWizardData;

function storageKey(scope: string): string {
  return `${STORAGE_KEY_PREFIX}:${scope}`;
}

export function saveLocalLoanDraft(draft: CreateLoanDraft, scope: string): void {
  localStorage.setItem(
    storageKey(scope),
    JSON.stringify({ savedAt: Date.now(), draft }),
  );
}

export function loadLocalLoanDraft(scope: string): CreateLoanDraft | null {
  const value = localStorage.getItem(storageKey(scope));
  if (!value) return null;

  try {
    const parsed = storedDraftSchema.safeParse(JSON.parse(value));
    if (!parsed.success || Date.now() - parsed.data.savedAt > MAX_DRAFT_AGE_MS) {
      localStorage.removeItem(storageKey(scope));
      return null;
    }
    return parsed.data.draft;
  } catch {
    localStorage.removeItem(storageKey(scope));
    return null;
  }
}

export function clearLocalLoanDraft(scope: string): void {
  localStorage.removeItem(storageKey(scope));
}

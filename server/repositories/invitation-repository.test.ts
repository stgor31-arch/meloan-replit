import { describe, expect, it } from "vitest";
import type { LoanStatus } from "@shared/loan-status";
import {
  loanEvents,
  loanInvitations,
  loans,
  type LoanInvitation,
} from "@shared/schema";
import { createInvitationRepository } from "./invitation-repository";

interface HarnessState {
  status: LoanStatus;
  invitations: LoanInvitation[];
  events: Array<Record<string, unknown>>;
}

interface HarnessOptions {
  failAt?: "invitation" | "event";
}

const createdAt = new Date("2026-07-19T08:00:00.000Z");
const revokedAt = new Date("2026-07-19T09:00:00.000Z");

function cloneState(state: HarnessState): HarnessState {
  return {
    status: state.status,
    invitations: state.invitations.map((invitation) => ({ ...invitation })),
    events: state.events.map((event) => ({ ...event })),
  };
}

function createHarness(status: LoanStatus, options: HarnessOptions = {}) {
  let state: HarnessState = {
    status,
    invitations: [
      {
        id: "old-invitation",
        loanId: "loan-1",
        loanVersionId: "version-0",
        purpose: "agreement",
        tokenHash: "old-token-hash",
        shortCodeHash: "old-code-hash",
        expiresAt: new Date("2026-07-20T08:00:00.000Z"),
        revokedAt: null,
        viewedAt: null,
        createdAt,
      },
    ],
    events: [],
  };
  let transactionCount = 0;
  const operations: Array<{ type: string; transactionId: number }> = [];

  const database = {
    async transaction<T>(work: (tx: Record<string, unknown>) => Promise<T>): Promise<T> {
      transactionCount += 1;
      const transactionId = transactionCount;
      const pending = cloneState(state);
      const tx = {
        select() {
          return {
            from(table: unknown) {
              if (table !== loans) throw new Error("Unexpected select table");
              return {
                where() {
                  return {
                    async for() {
                      return [{ currentVersionId: "version-1", status: pending.status }];
                    },
                  };
                },
              };
            },
          };
        },
        update(table: unknown) {
          return {
            set(patch: Record<string, unknown>) {
              return {
                where() {
                  if (table === loanInvitations) {
                    operations.push({ type: "revoke", transactionId });
                    pending.invitations = pending.invitations.map((invitation) =>
                      invitation.revokedAt
                        ? invitation
                        : { ...invitation, revokedAt: patch.revokedAt as Date },
                    );
                    return Promise.resolve();
                  }
                  if (table !== loans) throw new Error("Unexpected update table");
                  return {
                    async returning() {
                      operations.push({ type: "transition", transactionId });
                      if (pending.status !== "draft" && pending.status !== "change_requested") {
                        return [];
                      }
                      pending.status = patch.status as LoanStatus;
                      return [{ id: "loan-1" }];
                    },
                  };
                },
              };
            },
          };
        },
        insert(table: unknown) {
          return {
            values(values: Record<string, unknown>) {
              if (table === loanInvitations) {
                return {
                  async returning() {
                    operations.push({ type: "insert", transactionId });
                    if (options.failAt === "invitation") throw new Error("insert failed");
                    const row = {
                      id: "new-invitation",
                      createdAt,
                      viewedAt: null,
                      revokedAt: null,
                      ...values,
                    } as LoanInvitation;
                    pending.invitations.push(row);
                    return [row];
                  },
                };
              }
              if (table !== loanEvents) throw new Error("Unexpected insert table");
              return Promise.resolve().then(() => {
                operations.push({ type: "event", transactionId });
                if (options.failAt === "event") throw new Error("event failed");
                pending.events.push(values);
              });
            },
          };
        },
      };

      const result = await work(tx);
      state = pending;
      return result;
    },
  };

  const repository = createInvitationRepository({
    database: database as never,
    storage: {} as never,
    now: () => revokedAt,
  });

  return {
    repository,
    operations,
    get state() {
      return state;
    },
  };
}

async function createInvitation(
  harness: ReturnType<typeof createHarness>,
): Promise<LoanInvitation> {
  return harness.repository.create({
    loanId: "loan-1",
    tokenHash: "new-token-hash",
    shortCodeHash: "new-code-hash",
    expiresAt: new Date("2026-07-21T08:00:00.000Z"),
  });
}

describe("production invitation repository creation", () => {
  it.each(["draft", "change_requested"] as const)(
    "transitions %s loans to invitation_sent and issues an agreement invitation",
    async (status) => {
      const harness = createHarness(status);

      const invitation = await createInvitation(harness);

      expect(invitation.purpose).toBe("agreement");
      expect(invitation.loanVersionId).toBe("version-1");
      expect(harness.state.status).toBe("invitation_sent");
      expect(harness.operations.filter(({ type }) => type === "transition")).toHaveLength(1);
    },
  );

  it.each([
    "invitation_sent",
    "invitation_viewed",
    "awaiting_borrower_confirmation",
  ] as const)("reissues agreement invitations without rolling back %s", async (status) => {
    const harness = createHarness(status);

    const invitation = await createInvitation(harness);

    expect(invitation.purpose).toBe("agreement");
    expect(harness.state.status).toBe(status);
    expect(harness.operations).not.toContainEqual(expect.objectContaining({ type: "transition" }));
  });

  it.each(["active", "overdue"] as const)(
    "issues loan_access invitations and preserves %s status",
    async (status) => {
      const harness = createHarness(status);

      const invitation = await createInvitation(harness);

      expect(invitation.purpose).toBe("loan_access");
      expect(harness.state.status).toBe(status);
      expect(harness.operations).not.toContainEqual(expect.objectContaining({ type: "transition" }));
    },
  );

  it.each([
    "pending",
    "terms_confirmed",
    "awaiting_disbursement",
    "awaiting_receipt_confirmation",
    "closed",
    "rejected",
    "cancelled",
  ] as const)("rejects unsupported %s loans before revocation or insertion", async (status) => {
    const harness = createHarness(status);

    await expect(createInvitation(harness)).rejects.toThrow("Loan cannot be invited");

    expect(harness.state.invitations[0].revokedAt).toBeNull();
    expect(harness.operations).toEqual([]);
  });

  it("revokes and inserts invitations inside the same transaction", async () => {
    const harness = createHarness("active");

    await createInvitation(harness);

    expect(harness.state.invitations).toHaveLength(2);
    expect(harness.state.invitations[0].revokedAt).toEqual(revokedAt);
    expect(harness.operations.map(({ type }) => type)).toEqual([
      "revoke",
      "insert",
      "event",
    ]);
    expect(new Set(harness.operations.map(({ transactionId }) => transactionId))).toEqual(
      new Set([1]),
    );
  });

  it.each(["invitation", "event"] as const)(
    "rolls back revocation and insertion when %s persistence fails",
    async (failAt) => {
      const harness = createHarness("active", { failAt });

      await expect(createInvitation(harness)).rejects.toThrow(
        `${failAt === "invitation" ? "insert" : "event"} failed`,
      );

      expect(harness.state.invitations).toHaveLength(1);
      expect(harness.state.invitations[0].revokedAt).toBeNull();
      expect(harness.state.events).toEqual([]);
    },
  );
});

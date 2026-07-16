import { describe, expect, it, vi } from "vitest";
import { executeIdempotent, type IdempotencyRepository } from "./idempotency";

function createRepository(): IdempotencyRepository {
  const values = new Map<string, unknown>();
  return {
    find: vi.fn(async (scope, key) => values.get(`${scope}:${key}`)),
    save: vi.fn(async (scope, key, value) => {
      values.set(`${scope}:${key}`, value);
      return value;
    }),
  };
}

describe("executeIdempotent", () => {
  it("returns the stored result without executing the command twice", async () => {
    const repository = createRepository();
    const command = vi.fn().mockResolvedValue({ loanId: "loan-1" });

    const first = await executeIdempotent(repository, "create-loan:user-1", "key-1", command);
    const second = await executeIdempotent(repository, "create-loan:user-1", "key-1", command);

    expect(first).toEqual({ loanId: "loan-1" });
    expect(second).toEqual({ loanId: "loan-1" });
    expect(command).toHaveBeenCalledTimes(1);
  });

  it("coalesces concurrent commands with the same scope and key", async () => {
    const repository = createRepository();
    let resolveCommand!: (value: { loanId: string }) => void;
    const command = vi.fn(
      () =>
        new Promise<{ loanId: string }>((resolve) => {
          resolveCommand = resolve;
        }),
    );

    const first = executeIdempotent(repository, "create-loan:user-1", "key-1", command);
    const second = executeIdempotent(repository, "create-loan:user-1", "key-1", command);
    await Promise.resolve();
    resolveCommand({ loanId: "loan-1" });

    await expect(Promise.all([first, second])).resolves.toEqual([
      { loanId: "loan-1" },
      { loanId: "loan-1" },
    ]);
    expect(command).toHaveBeenCalledTimes(1);
  });

  it("rejects an empty idempotency key", async () => {
    await expect(
      executeIdempotent(createRepository(), "create-loan:user-1", " ", async () => ({
        loanId: "loan-1",
      })),
    ).rejects.toThrow("Idempotency-Key is required");
  });
});

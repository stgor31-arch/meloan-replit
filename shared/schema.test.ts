import { getTableConfig } from "drizzle-orm/pg-core";
import { describe, expect, it } from "vitest";
import { loanInvitations } from "./schema";

describe("loan invitation schema", () => {
  it("requires callers to supply the invitation purpose explicitly", () => {
    const purpose = getTableConfig(loanInvitations).columns.find(
      (column) => column.name === "purpose",
    );

    expect(purpose?.notNull).toBe(true);
    expect(purpose?.hasDefault).toBe(false);
    expect(purpose?.default).toBeUndefined();
  });
});

import { describe, expect, it } from "vitest";
import { toLocalCalendarDate } from "./calendar-date";

describe("local calendar date", () => {
  it("uses local calendar fields instead of the UTC date", () => {
    const localDate = {
      getFullYear: () => 2026,
      getMonth: () => 7,
      getDate: () => 17,
    } as Date;

    expect(toLocalCalendarDate(localDate)).toBe("2026-08-17");
  });
});

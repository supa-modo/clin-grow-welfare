import { describe, expect, it } from "vitest";
import { nairobiDateInput } from "./formatDateTime";

describe("nairobiDateInput", () => {
  it("returns the Nairobi day for a year start stored at 21:00 UTC the day before", () => {
    expect(nairobiDateInput("2026-12-31T21:00:00.000Z")).toBe("2027-01-01");
  });

  it("returns the same day for a year end and for dates stored at UTC midnight", () => {
    expect(nairobiDateInput("2027-12-20T20:59:59.999Z")).toBe("2027-12-20");
    expect(nairobiDateInput("2027-09-30T00:00:00.000Z")).toBe("2027-09-30");
  });

  it("returns an empty value when there is no date", () => {
    expect(nairobiDateInput(null)).toBe("");
  });
});

import { describe, it, expect } from "bun:test";
import { startOfWeekInZone } from "../week";

describe("startOfWeekInZone", () => {
  it("returns the Monday of the week", () => {
    expect(startOfWeekInZone(new Date("2026-12-02T12:00:00Z"), "Europe/Paris")).toBe("2026-11-30");
    expect(startOfWeekInZone(new Date("2026-11-30T12:00:00Z"), "Europe/Paris")).toBe("2026-11-30");
    expect(startOfWeekInZone(new Date("2026-12-06T12:00:00Z"), "Europe/Paris")).toBe("2026-11-30");
  });

  it("switches at Monday 00:00 Paris time, not UTC", () => {
    // Sunday 23:30 UTC is already Monday 00:30 in Paris (winter, UTC+1).
    expect(startOfWeekInZone(new Date("2026-12-06T23:30:00Z"), "Europe/Paris")).toBe("2026-12-07");
    expect(startOfWeekInZone(new Date("2026-12-06T22:30:00Z"), "Europe/Paris")).toBe("2026-11-30");
  });

  it("follows summer time (UTC+2)", () => {
    expect(startOfWeekInZone(new Date("2026-06-28T22:30:00Z"), "Europe/Paris")).toBe("2026-06-29");
  });
});

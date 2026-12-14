import { describe, it, expect } from "bun:test";
import { nextWeekStartInZone, startOfWeekInZone } from "../week";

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

describe("nextWeekStartInZone", () => {
  it("is next Monday 00:00 local time, in winter, in summer and across the change", () => {
    const next = (at: string, zone: string) => nextWeekStartInZone(new Date(at), zone).toISOString();
    expect(next("2026-12-02T12:00:00Z", "Europe/Paris")).toBe("2026-12-06T23:00:00.000Z");
    expect(next("2026-06-29T12:00:00Z", "Europe/Paris")).toBe("2026-07-05T22:00:00.000Z");
    // Clocks go forward on Sunday 2026-03-29.
    expect(next("2026-03-27T12:00:00Z", "Europe/Paris")).toBe("2026-03-29T22:00:00.000Z");
    expect(next("2026-12-02T12:00:00Z", "America/New_York")).toBe("2026-12-07T05:00:00.000Z");
  });
});

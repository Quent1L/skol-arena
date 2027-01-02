import { describe, it, expect } from "bun:test";
import { automationTerm, closeInstant, finalEndDate, seasonTerm } from "../ranked-season.service";
import {
  renderSeasonName,
  SEASON_NUMBER_PLACEHOLDER,
  rankedSeasonAutomationInputSchema,
} from "@skol-arena/shared/types/index";

describe("seasonTerm", () => {
  it("counts the start day as the first of `durationDays`, so the end date is the last one played", () => {
    const { endDate, rolloverAt } = seasonTerm("2026-01-01", 30);
    expect(endDate).toBe("2026-01-30");
    expect(rolloverAt.toISOString()).toBe("2026-01-31T00:00:00.000Z");
  });

  it("gives a one-day season its whole day rather than expiring at midnight", () => {
    const { endDate, rolloverAt } = seasonTerm("2026-03-10", 1);
    expect(endDate).toBe("2026-03-10");
    expect(rolloverAt.toISOString()).toBe("2026-03-11T00:00:00.000Z");
  });

  it("rolls over just after the end date, like a close-only season", () => {
    const { endDate, rolloverAt } = seasonTerm("2026-09-06", 117);
    expect(endDate).toBe("2026-12-31");
    expect(rolloverAt.toISOString()).toBe(closeInstant(endDate).toISOString());
  });

  it("crosses a month and a leap day without drifting", () => {
    expect(seasonTerm("2028-02-20", 10).endDate).toBe("2028-02-29");
  });

  it("crosses a year boundary", () => {
    expect(seasonTerm("2026-12-20", 20).endDate).toBe("2027-01-08");
  });
});

describe("closeInstant", () => {
  it("lets the end date be played in full before closing", () => {
    expect(closeInstant("2026-06-30").toISOString()).toBe("2026-07-01T00:00:00.000Z");
  });

  it("crosses a year boundary", () => {
    expect(closeInstant("2026-12-31").toISOString()).toBe("2027-01-01T00:00:00.000Z");
  });
});

describe("automationTerm", () => {
  const season = { startDate: "2026-01-01", endDate: "2026-03-15" };

  it("counts a chain's term from the start and ignores the typed end date", () => {
    expect(automationTerm({ mode: "chain", durationDays: 30 }, season).endDate).toBe("2026-01-30");
  });

  it("keeps a close-only season on the end date the admin chose", () => {
    const term = automationTerm({ mode: "close", durationDays: 30 }, season);
    expect(term.endDate).toBe("2026-03-15");
    expect(term.rolloverAt.toISOString()).toBe("2026-03-16T00:00:00.000Z");
  });
});

describe("finalEndDate", () => {
  const season = { startDate: "2026-09-06", endDate: "2026-12-31" };

  it("ends today a season stopped before its term", () => {
    expect(finalEndDate(season, "2026-11-15")).toBe("2026-11-15");
  });

  it("keeps the last day played when the scheduler closes it the day after", () => {
    expect(finalEndDate(season, "2027-01-01")).toBe("2026-12-31");
  });

  it("never ends a season before it began", () => {
    expect(finalEndDate({ startDate: "2026-09-06", endDate: "2026-09-01" }, "2026-09-06")).toBe("2026-09-06");
  });
});

describe("renderSeasonName", () => {
  it("substitutes the season number", () => {
    expect(renderSeasonName(`Saison ${SEASON_NUMBER_PLACEHOLDER}`, 4)).toBe("Saison 4");
  });

  it("replaces every occurrence, not just the first", () => {
    const template = `S${SEASON_NUMBER_PLACEHOLDER} — Ligue ${SEASON_NUMBER_PLACEHOLDER}`;
    expect(renderSeasonName(template, 7)).toBe("S7 — Ligue 7");
  });

  it("leaves a template without the placeholder untouched", () => {
    // The schema rejects this shape; the renderer stays total rather than guessing.
    expect(renderSeasonName("Saison", 3)).toBe("Saison");
  });
});

describe("rankedSeasonAutomationInputSchema", () => {
  const valid = {
    enabled: true,
    mode: "chain" as const,
    durationDays: 30,
    nameTemplate: `Saison ${SEASON_NUMBER_PLACEHOLDER}`,
    carryParticipants: true,
    participantsMinMatches: 0,
    carryTiers: true,
    tierScalingMode: "keep" as const,
    carryMmr: true,
    softResetFactor: 0.5,
  };

  it("accepts a well-formed chain", () => {
    expect(rankedSeasonAutomationInputSchema.safeParse(valid).success).toBe(true);
  });

  it("accepts a close-only automation", () => {
    expect(rankedSeasonAutomationInputSchema.safeParse({ ...valid, mode: "close" }).success).toBe(true);
  });

  it("rejects an unknown mode", () => {
    expect(rankedSeasonAutomationInputSchema.safeParse({ ...valid, mode: "pause" }).success).toBe(false);
  });

  it("rejects a name template without the placeholder", () => {
    // `tournaments.name` is UNIQUE, so such a template would collide on the first rollover.
    const result = rankedSeasonAutomationInputSchema.safeParse({
      ...valid,
      nameTemplate: "Saison",
    });
    expect(result.success).toBe(false);
  });

  it("rejects a duration outside 1..365 days", () => {
    for (const durationDays of [0, -5, 366]) {
      expect(rankedSeasonAutomationInputSchema.safeParse({ ...valid, durationDays }).success).toBe(false);
    }
  });

  it("rejects a soft reset factor outside 0..1", () => {
    expect(rankedSeasonAutomationInputSchema.safeParse({ ...valid, softResetFactor: 1.5 }).success).toBe(false);
  });
});

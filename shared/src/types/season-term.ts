import type { SeasonAutomationMode } from "./ranked";

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * When a season driven by an automation ends.
 *
 * `endDate` is the season's **last day, played in full** (`YYYY-MM-DD`), the same meaning as the
 * end date an admin types. `rolloverAt` is the instant the scheduler compares against: midnight
 * UTC at the end of that day.
 */
export type SeasonTerm = { endDate: string; rolloverAt: Date };

function addDays(isoDay: string, days: number): Date {
  return new Date(new Date(`${isoDay}T00:00:00.000Z`).getTime() + days * DAY_MS);
}

/**
 * The instant a season whose last day is `endDate` is over: that day is played in full rather than
 * lost at its first midnight.
 */
export function closeInstant(endDate: string): Date {
  return addDays(endDate, 1);
}

/**
 * Where a season that runs `durationDays` from `startDate` ends. The start day counts: a 30-day
 * season starting on the 1st has the 30th as its last day and rolls over on the 31st.
 */
export function seasonTerm(startDate: string, durationDays: number): SeasonTerm {
  const rolloverAt = addDays(startDate, durationDays);
  const lastDay = addDays(startDate, Math.max(durationDays - 1, 0));
  return { endDate: lastDay.toISOString().slice(0, 10), rolloverAt };
}

/**
 * The term an automation gives a season. A chain counts its duration from the start and moves
 * the end date onto it; a close keeps the end date the admin chose and acts once it is over.
 */
export function automationTerm(
  automation: { mode: SeasonAutomationMode; durationDays: number },
  season: { startDate: string; endDate: string },
): SeasonTerm {
  if (automation.mode === "close") {
    return { endDate: season.endDate, rolloverAt: closeInstant(season.endDate) };
  }
  return seasonTerm(season.startDate, automation.durationDays);
}

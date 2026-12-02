import { FALLBACK_TIMEZONE } from "./notification-format";

/**
 * Monday of the calendar week holding `at`, in the app timezone, as `YYYY-MM-DD`. A week
 * starts on Monday 00:00 local time, so the boundary follows daylight saving.
 */
export function startOfWeekInZone(at: Date, timeZone: string = FALLBACK_TIMEZONE): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    weekday: "short",
  }).formatToParts(at);
  const get = (type: string) => parts.find((p) => p.type === type)!.value;
  const daysSinceMonday = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(get("weekday"));
  // Calendar arithmetic on the local date, done in UTC so no offset leaks in.
  const local = new Date(Date.UTC(Number(get("year")), Number(get("month")) - 1, Number(get("day"))));
  local.setUTCDate(local.getUTCDate() - daysSinceMonday);
  return local.toISOString().slice(0, 10);
}

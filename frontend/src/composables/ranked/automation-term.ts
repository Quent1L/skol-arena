import { automationTerm, type SeasonAutomationMode } from '@skol-arena/shared/types/index'

export interface AutomationTermInput {
  mode: SeasonAutomationMode
  durationDays: number
  /** Status of the season being edited; undefined while it is being created. */
  status: string | undefined
  /** When the season really began. Only read once it is running: a draft starts on the day it is started. */
  startDate: Date | undefined
  /** The end date in the form, which a close-only automation acts on. */
  endDate: Date | undefined
}

export interface AutomationTermPreview {
  /** The last day played, inclusive, as a local calendar day. */
  lastDay: Date
  /** When the scheduler picks the season up: midnight UTC at the end of `lastDay`. */
  rolloverAt: Date
  /** The term is already over: saving closes the season on the scheduler's next run. */
  elapsed: boolean
}

/** A calendar day revived as local midnight, back to the `YYYY-MM-DD` the server reasons in. */
function isoDay(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

function localDay(iso: string): Date {
  const [year, month, day] = iso.split('-').map(Number)
  return new Date(year!, month! - 1, day!)
}

/**
 * The term the server will give the season, computed with the same shared function, so the
 * admin sees the last day and the rollover before saving rather than after.
 *
 * A draft's chain is counted from today, the day it would start: the server realigns the start
 * date when the season is started, in UTC like here.
 */
export function previewAutomationTerm(
  input: AutomationTermInput,
  now: Date = new Date(),
): AutomationTermPreview | null {
  if (input.status === 'finished') return null
  const running = input.status === 'ongoing'
  if (running && !input.startDate) return null
  if (input.mode === 'close' && !input.endDate) return null

  const startDate = running ? isoDay(input.startDate!) : now.toISOString().slice(0, 10)
  const endDate = input.endDate ? isoDay(input.endDate) : startDate
  const term = automationTerm(input, { startDate, endDate })
  return {
    lastDay: localDay(term.endDate),
    rolloverAt: term.rolloverAt,
    elapsed: term.rolloverAt.getTime() <= now.getTime(),
  }
}

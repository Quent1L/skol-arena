import { describe, it, expect } from 'vitest'
import { previewAutomationTerm } from '../automation-term'

/** Calendar days come back from the API revived as local midnight. */
const day = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y!, m! - 1, d!)
}

const NOW = new Date('2026-12-19T12:00:00Z')

describe('previewAutomationTerm', () => {
  it('counts a running chain from its real start, the start day being the first', () => {
    const term = previewAutomationTerm(
      {
        mode: 'chain',
        durationDays: 117,
        status: 'ongoing',
        startDate: day('2026-09-06'),
        endDate: day('2026-12-31'),
      },
      NOW,
    )
    expect(term?.lastDay).toEqual(day('2026-12-31'))
    expect(term?.rolloverAt.toISOString()).toBe('2027-01-01T00:00:00.000Z')
    expect(term?.elapsed).toBe(false)
  })

  it('flags a running chain whose term is already over', () => {
    const term = previewAutomationTerm(
      {
        mode: 'chain',
        durationDays: 56,
        status: 'ongoing',
        startDate: day('2026-09-06'),
        endDate: day('2026-12-31'),
      },
      NOW,
    )
    expect(term?.lastDay).toEqual(day('2026-10-31'))
    expect(term?.elapsed).toBe(true)
  })

  it("counts a draft's chain from today, the day it would start", () => {
    const term = previewAutomationTerm(
      {
        mode: 'chain',
        durationDays: 54,
        status: 'draft',
        startDate: undefined,
        endDate: undefined,
      },
      new Date('2027-01-01T09:00:00Z'),
    )
    expect(term?.lastDay).toEqual(day('2027-02-23'))
    expect(term?.rolloverAt.toISOString()).toBe('2027-02-24T00:00:00.000Z')
  })

  it('keeps the typed end date for a close-only automation', () => {
    const term = previewAutomationTerm(
      {
        mode: 'close',
        durationDays: 30,
        status: 'ongoing',
        startDate: day('2026-09-06'),
        endDate: day('2026-12-31'),
      },
      NOW,
    )
    expect(term?.lastDay).toEqual(day('2026-12-31'))
    expect(term?.rolloverAt.toISOString()).toBe('2027-01-01T00:00:00.000Z')
  })

  it('flags a close-only season whose end date has passed', () => {
    const term = previewAutomationTerm(
      {
        mode: 'close',
        durationDays: 30,
        status: undefined,
        startDate: undefined,
        endDate: day('2026-12-01'),
      },
      NOW,
    )
    expect(term?.elapsed).toBe(true)
  })

  it('has nothing to show for a finished season or a missing date', () => {
    const base = { durationDays: 30, startDate: day('2026-09-06'), endDate: day('2026-12-31') }
    expect(previewAutomationTerm({ ...base, mode: 'chain', status: 'finished' }, NOW)).toBeNull()
    expect(
      previewAutomationTerm(
        { ...base, mode: 'chain', status: 'ongoing', startDate: undefined },
        NOW,
      ),
    ).toBeNull()
    expect(
      previewAutomationTerm({ ...base, mode: 'close', status: 'draft', endDate: undefined }, NOW),
    ).toBeNull()
  })
})

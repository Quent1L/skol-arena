import { describe, it, expect, vi } from 'vitest'
import { mountWithUi } from '@/test-support/mount'
import InfoTooltip from '@/components/InfoTooltip.vue'
import WinRateTile from '../WinRateTile.vue'

vi.mock('vue-i18n', async () => (await import('@/test-support/mock-modules')).i18nEchoMock())

function hasTooltip(props: { winRate: number; wins: number; losses: number; matches: number }) {
  return mountWithUi(WinRateTile, { props }).findComponent(InfoTooltip).exists()
}

describe('WinRateTile', () => {
  it('explains a rate that is not wins over matches', () => {
    expect(hasTooltip({ winRate: 65, wins: 3, losses: 9, matches: 12 })).toBe(true)
  })

  it('says nothing on a record of duels', () => {
    expect(hasTooltip({ winRate: 33, wins: 1, losses: 2, matches: 3 })).toBe(false)
  })

  it('says nothing before the first match', () => {
    expect(hasTooltip({ winRate: 0, wins: 0, losses: 0, matches: 0 })).toBe(false)
  })
})

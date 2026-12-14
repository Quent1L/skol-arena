import { describe, it, expect, vi } from 'vitest'
import { mountWithUi } from '@/test-support/mount'
import { makeChallenge, makeParticipant } from '@/test-support/challenge-factory'
import ChallengeCard from '../ChallengeCard.vue'

vi.mock('vue-i18n', () => ({
  useI18n: () => ({
    t: (key: string, params?: Record<string, unknown>) =>
      params ? `${key} ${JSON.stringify(params)}` : key,
    locale: { value: 'fr' },
  }),
}))

const footer = (wrapper: ReturnType<typeof mountWithUi>) =>
  wrapper.find('[data-test="challenge-footer"]').text()
const stakes = (wrapper: ReturnType<typeof mountWithUi>) =>
  wrapper.findAll('[data-test="challenge-side-stakes"]').map((w) => w.text().replace(/\s+/g, ''))
const score = (wrapper: ReturnType<typeof mountWithUi>) =>
  wrapper
    .findAll('[data-test="challenge-score"]')
    .map((w) => `${w.findAll('[data-won="true"]').length}/${w.findAll('[data-won]').length}`)

describe('ChallengeCard', () => {
  it("shows both sides' stakes and the series score while it is played", () => {
    const wrapper = mountWithUi(ChallengeCard, { props: { challenge: makeChallenge() } })
    expect(stakes(wrapper)).toEqual(['+34/−6', '+6/−34'])
    expect(footer(wrapper)).toContain('challengeCard.footer.active')
    expect(score(wrapper)).toEqual(['1/2', '1/2'])
  })

  it('counts the answers of a pending challenge', () => {
    const challenge = makeChallenge({
      status: 'pending',
      participants: [
        makeParticipant('ann', 'A'),
        makeParticipant('bob', 'B', { response: 'pending' }),
      ],
    })
    const wrapper = mountWithUi(ChallengeCard, { props: { challenge } })
    expect(footer(wrapper)).toContain('"answered":1,"total":2')
    expect(score(wrapper)).toEqual([])
  })

  it('keeps only the applied amount, and the crown, on a finished challenge', () => {
    const challenge = makeChallenge({
      status: 'completed',
      winnerSide: 'A',
      winsA: 2,
      decidedAt: new Date(),
    })
    const wrapper = mountWithUi(ChallengeCard, { props: { challenge } })
    expect(stakes(wrapper)).toEqual(['+34', '−34'])
    expect(score(wrapper)).toEqual(['2/2', '1/2'])
    expect(wrapper.findAll('.fa-trophy')).toHaveLength(1)
  })

  it('says a match awaits validation when the deadline passed on an open series', () => {
    const challenge = makeChallenge({ deadline: new Date(Date.now() - 3_600_000) })
    const wrapper = mountWithUi(ChallengeCard, { props: { challenge } })
    expect(footer(wrapper)).toContain('challengeCard.footer.awaitingResult')
  })

  it('shows no amount on an expired challenge', () => {
    const wrapper = mountWithUi(ChallengeCard, {
      props: { challenge: makeChallenge({ status: 'expired' }) },
    })
    expect(stakes(wrapper)).toEqual(['', ''])
    expect(footer(wrapper)).toContain('challengeCard.footer.expired')
  })
})

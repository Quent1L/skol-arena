import { describe, it, expect, vi } from 'vitest'
import UChip from '@nuxt/ui/components/Chip.vue'
import { mountWithUi } from '@/test-support/mount'
import MobileBottomNav from '../MobileBottomNav.vue'

vi.mock('vue-i18n', () => ({ useI18n: () => ({ t: (key: string) => key }) }))

const mountNav = (matchesBadge?: number, canCreateMatch = false) =>
  mountWithUi(MobileBottomNav, {
    props: {
      activeTab: 'infos',
      tournamentMode: 'ranked',
      isAuthenticated: true,
      canCreateMatch,
      matchesBadge,
    },
  })

/** The badge shown on each tab, keyed by the chip's data-test (it lands on the tab icon). */
const badges = (wrapper: ReturnType<typeof mountNav>) =>
  Object.fromEntries(
    wrapper
      .findAllComponents(UChip)
      .map((chip) => [
        chip.find('[data-test]').attributes('data-test'),
        chip.props('show') ? chip.props('text') : null,
      ]),
  )

describe('MobileBottomNav', () => {
  it.each([false, true])(
    'puts the invitation count on the Matches tab only (create button: %s)',
    (canCreateMatch) => {
      expect(badges(mountNav(3, canCreateMatch))).toEqual({
        'nav-badge-infos': null,
        'nav-badge-standings': null,
        'nav-badge-matches': 3,
        'nav-badge-stats': null,
      })
    },
  )

  it('shows no badge without invitations', () => {
    expect(badges(mountNav(0))['nav-badge-matches']).toBeNull()
  })
})

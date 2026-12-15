/**
 * Every tab a tournament URL may name. Kept apart from the tab components so the router
 * can check a URL without loading them.
 */
export const TOURNAMENT_TABS = [
  'infos',
  'participants',
  'settings',
  'teams',
  'stats',
  'standings',
  'bracket',
  'rounds',
  'matches',
  'badges',
] as const

export type TournamentTab = (typeof TOURNAMENT_TABS)[number]

export const isTournamentTab = (value: unknown): value is TournamentTab =>
  TOURNAMENT_TABS.includes(value as TournamentTab)

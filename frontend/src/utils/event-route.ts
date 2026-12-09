import type { ClientTournamentSummary } from '@skol-arena/shared'

/** A ranked season and a tournament share the summary shape, not their page. */
export const eventRoute = (event: Pick<ClientTournamentSummary, 'id' | 'mode'>) =>
  event.mode === 'ranked' ? `/ranked/${event.id}` : `/tournaments/${event.id}`

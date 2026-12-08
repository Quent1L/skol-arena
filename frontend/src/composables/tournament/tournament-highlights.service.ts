import { ref } from 'vue'
import type { TournamentHighlight } from '@skol-arena/shared/types/index'
import { tournamentHighlightsApi } from './tournament-highlights.api'

/**
 * What the home cards say about the player in each live tournament, keyed by tournament.
 * Decoration only: a failed load leaves the cards as they were, with no error shown.
 */
export function useTournamentHighlights() {
  const highlights = ref<Record<string, TournamentHighlight>>({})

  async function loadHighlights() {
    try {
      const { highlights: list } = await tournamentHighlightsApi.listMine()
      highlights.value = Object.fromEntries(list.map((h) => [h.tournamentId, h]))
    } catch {
      highlights.value = {}
    }
  }

  return { highlights, loadHighlights }
}

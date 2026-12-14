import http from '@/config/ApiConfig'
import type { TournamentHighlightsResponse } from '@skol-arena/shared/types/index'

export const tournamentHighlightsApi = {
  async listMine(): Promise<TournamentHighlightsResponse> {
    const { data } = await http.get('/api/users/me/tournament-highlights')
    return data
  },
}

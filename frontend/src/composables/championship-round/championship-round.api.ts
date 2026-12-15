import http from '@/config/ApiConfig'
import type { ClientChampionshipRoundsResponse } from '@skol-arena/shared/types/index'

const BASE_URL = '/api/tournaments'

/** Raw calls to the rounds of a round-robin or Swiss championship. */
export const championshipRoundApi = {
  async list(tournamentId: string): Promise<ClientChampionshipRoundsResponse> {
    const response = await http.get<ClientChampionshipRoundsResponse>(
      `${BASE_URL}/${tournamentId}/rounds`,
    )
    return response.data
  },

  /** The whole schedule (round robin) or the next round (Swiss). */
  async generate(tournamentId: string): Promise<ClientChampionshipRoundsResponse> {
    const response = await http.post<ClientChampionshipRoundsResponse>(
      `${BASE_URL}/${tournamentId}/rounds`,
    )
    return response.data
  },

  async reset(tournamentId: string): Promise<ClientChampionshipRoundsResponse> {
    const response = await http.delete<ClientChampionshipRoundsResponse>(
      `${BASE_URL}/${tournamentId}/rounds`,
    )
    return response.data
  },
}

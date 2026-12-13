import http from '@/config/ApiConfig'
import type {
  ChallengeAvailability,
  ChallengeDetail,
  ChallengeEligibility,
  ChallengeListQuery,
  ChallengeSummary,
  CreateChallengeInput,
  PaginatedChallenges,
} from '@skol-arena/shared/types/index'

const BASE_URL = '/api'

/** Raw API calls, 1:1 with backend/src/routes/challenges.route.ts. */
export const challengeApi = {
  async summary(tournamentId: string): Promise<ChallengeSummary> {
    return (
      await http.get<ChallengeSummary>(`${BASE_URL}/tournaments/${tournamentId}/challenges/summary`)
    ).data
  },
  async availability(tournamentId: string): Promise<ChallengeAvailability> {
    return (
      await http.get<ChallengeAvailability>(
        `${BASE_URL}/tournaments/${tournamentId}/challenges/availability`,
      )
    ).data
  },
  async eligibility(
    tournamentId: string,
    opponentIds: string[],
    partnerId?: string | null,
    challengerId?: string,
  ): Promise<ChallengeEligibility> {
    const params: Record<string, string> = {}
    if (opponentIds.length > 0) params.opponents = opponentIds.join(',')
    if (partnerId) params.partner = partnerId
    if (challengerId) params.challenger = challengerId
    return (
      await http.get<ChallengeEligibility>(
        `${BASE_URL}/tournaments/${tournamentId}/challenges/eligibility`,
        { params },
      )
    ).data
  },
  async list(
    tournamentId: string,
    query: Partial<ChallengeListQuery> & Pick<ChallengeListQuery, 'section'>,
  ): Promise<PaginatedChallenges> {
    return (
      await http.get<PaginatedChallenges>(`${BASE_URL}/tournaments/${tournamentId}/challenges`, {
        params: query,
      })
    ).data
  },
  async create(tournamentId: string, input: CreateChallengeInput): Promise<ChallengeDetail> {
    return (
      await http.post<ChallengeDetail>(`${BASE_URL}/tournaments/${tournamentId}/challenges`, input)
    ).data
  },
  async get(id: string): Promise<ChallengeDetail> {
    return (await http.get<ChallengeDetail>(`${BASE_URL}/challenges/${id}`)).data
  },
  async accept(id: string): Promise<ChallengeDetail> {
    return (await http.post<ChallengeDetail>(`${BASE_URL}/challenges/${id}/accept`)).data
  },
  async decline(id: string): Promise<ChallengeDetail> {
    return (await http.post<ChallengeDetail>(`${BASE_URL}/challenges/${id}/decline`)).data
  },
  async withdraw(id: string): Promise<ChallengeDetail> {
    return (await http.post<ChallengeDetail>(`${BASE_URL}/challenges/${id}/withdraw`)).data
  },
  async acceptOnBehalf(id: string, playerId: string): Promise<ChallengeDetail> {
    return (
      await http.post<ChallengeDetail>(
        `${BASE_URL}/challenges/${id}/participants/${playerId}/accept`,
      )
    ).data
  },
  async cancel(id: string): Promise<ChallengeDetail> {
    return (await http.post<ChallengeDetail>(`${BASE_URL}/challenges/${id}/cancel`)).data
  },
}

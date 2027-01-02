import http from '@/config/ApiConfig'
import type {
  AcceptProposalData,
  ClientRuleProposal,
  RuleProposalStatus,
  UpdateProposalData,
} from '@skol-arena/shared/types/index'

const BASE_URL = '/api/admin/rule-proposals'

/**
 * Raw API calls to backend - no business logic here
 */
export const ruleProposalApi = {
  async list(status?: RuleProposalStatus): Promise<ClientRuleProposal[]> {
    const response = await http.get<{ proposals: ClientRuleProposal[] }>(BASE_URL, {
      params: { status },
    })
    return response.data.proposals
  },

  async getById(id: string): Promise<ClientRuleProposal> {
    const response = await http.get<ClientRuleProposal>(`${BASE_URL}/${id}`)
    return response.data
  },

  async countPending(): Promise<number> {
    const response = await http.get<{ count: number }>(`${BASE_URL}/pending-count`)
    return response.data.count
  },

  async update(id: string, data: UpdateProposalData): Promise<ClientRuleProposal> {
    const response = await http.put<ClientRuleProposal>(`${BASE_URL}/${id}`, data)
    return response.data
  },

  async accept(id: string, data: AcceptProposalData): Promise<ClientRuleProposal> {
    const response = await http.post<ClientRuleProposal>(`${BASE_URL}/${id}/accept`, data)
    return response.data
  },

  async reject(id: string): Promise<ClientRuleProposal> {
    const response = await http.post<ClientRuleProposal>(`${BASE_URL}/${id}/reject`)
    return response.data
  },
}

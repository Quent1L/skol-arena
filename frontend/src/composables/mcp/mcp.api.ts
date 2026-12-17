import http from '@/config/ApiConfig'
import type {
  ClientMcpConnection,
  ClientMcpToken,
  ClientRuleChange,
  CreateMcpTokenData,
  McpPermissionSettings,
  McpRolePermission,
  McpUserAccess,
  SetMcpUserPermissionData,
} from '@skol-arena/shared/types/index'

const ADMIN_URL = '/api/admin/mcp'
const MINE_URL = '/api/me/mcp'

/**
 * Raw API calls to backend - no business logic here
 */
export const mcpApi = {
  async getSettings(): Promise<McpPermissionSettings> {
    const response = await http.get<McpPermissionSettings>(`${ADMIN_URL}/permissions`)
    return response.data
  },

  async setRolePermission(data: McpRolePermission): Promise<void> {
    await http.put(`${ADMIN_URL}/permissions/role`, data)
  },

  async getUserAccess(userId: string): Promise<McpUserAccess> {
    const response = await http.get<McpUserAccess>(`${ADMIN_URL}/permissions/users/${userId}`)
    return response.data
  },

  async setUserPermission(userId: string, data: SetMcpUserPermissionData): Promise<McpUserAccess> {
    const response = await http.put<McpUserAccess>(`${ADMIN_URL}/permissions/users/${userId}`, data)
    return response.data
  },

  async listMessageChanges(): Promise<ClientRuleChange[]> {
    const response = await http.get<{ changes: ClientRuleChange[] }>(`${ADMIN_URL}/message-changes`)
    return response.data.changes
  },

  async restoreMessageChange(id: string): Promise<void> {
    await http.post(`${ADMIN_URL}/message-changes/${id}/restore`)
  },

  async getConnection(): Promise<ClientMcpConnection> {
    const response = await http.get<ClientMcpConnection>(MINE_URL)
    return response.data
  },

  async createToken(data: CreateMcpTokenData): Promise<{ token: string; details: ClientMcpToken }> {
    const response = await http.post<{ token: string; details: ClientMcpToken }>(
      `${MINE_URL}/tokens`,
      data,
    )
    return response.data
  },

  async revokeToken(id: string): Promise<void> {
    await http.delete(`${MINE_URL}/tokens/${id}`)
  },

  async revokeApp(id: string): Promise<void> {
    await http.delete(`${MINE_URL}/apps/${id}`)
  },

  /** What an AI client says about itself, before the user approves it. */
  async getClient(clientId: string): Promise<{ client_name?: string; client_uri?: string }> {
    const response = await http.get<{ client_name?: string; client_uri?: string }>(
      '/api/auth/oauth2/public-client',
      { params: { client_id: clientId } },
    )
    return response.data
  },

  /** Approves, or refuses, the signed request in `oauthQuery`: answers where to go next. */
  async consent(accept: boolean, scope: string, oauthQuery: string): Promise<string> {
    const response = await http.post<{ url: string }>('/api/auth/oauth2/consent', {
      accept,
      scope,
      oauth_query: oauthQuery,
    })
    return response.data.url
  },
}

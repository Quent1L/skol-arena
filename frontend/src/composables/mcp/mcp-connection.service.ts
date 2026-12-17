import { ref } from 'vue'
import type { ClientMcpConnection, CreateMcpTokenData } from '@skol-arena/shared/types/index'
import { mcpApi } from './mcp.api'
import { useAttempt } from './useAttempt'

/** The signed-in user's own AI connection. */
export function useMcpConnectionService() {
  const connection = ref<ClientMcpConnection | null>(null)
  const { loading, error, attempt } = useAttempt()

  async function read() {
    connection.value = await mcpApi.getConnection()
  }

  /** The token, readable this one time, or null when it could not be created. */
  async function createToken(data: CreateMcpTokenData): Promise<string | null> {
    let token: string | null = null
    await attempt(async () => {
      token = (await mcpApi.createToken(data)).token
      await read()
    })
    return token
  }

  const revokeToken = (id: string) =>
    attempt(async () => {
      await mcpApi.revokeToken(id)
      await read()
    })

  const revokeApp = (id: string) =>
    attempt(async () => {
      await mcpApi.revokeApp(id)
      await read()
    })

  return {
    connection,
    loading,
    error,
    load: () => attempt(read),
    createToken,
    revokeToken,
    revokeApp,
  }
}

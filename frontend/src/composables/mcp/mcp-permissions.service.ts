import { ref } from 'vue'
import type {
  McpPermission,
  McpPermissionSettings,
  McpRolePermission,
  McpUserAccess,
} from '@skol-arena/shared/types/index'
import { mcpApi } from './mcp.api'
import { useAttempt } from './useAttempt'

/** What a connected AI may do, per role and per user. */
export function useMcpPermissionsService() {
  const settings = ref<McpPermissionSettings | null>(null)
  /** The user being looked at, exception or not. */
  const userAccess = ref<McpUserAccess | null>(null)
  const { loading, error, attempt } = useAttempt()

  const load = () =>
    attempt(async () => {
      settings.value = await mcpApi.getSettings()
    })

  const loadUser = (userId: string) =>
    attempt(async () => {
      userAccess.value = await mcpApi.getUserAccess(userId)
    })

  /** A role's setting moves its users too, so everything on screen is read again. */
  const setForRole = (data: McpRolePermission) =>
    attempt(async () => {
      await mcpApi.setRolePermission(data)
      const shown = userAccess.value?.id
      const [next, user] = await Promise.all([
        mcpApi.getSettings(),
        shown ? mcpApi.getUserAccess(shown) : null,
      ])
      settings.value = next
      userAccess.value = user
    })

  const setForUser = (userId: string, permission: McpPermission, allowed: boolean | null) =>
    attempt(async () => {
      userAccess.value = await mcpApi.setUserPermission(userId, { permission, allowed })
      settings.value = await mcpApi.getSettings()
    })

  return { settings, userAccess, loading, error, load, loadUser, setForRole, setForUser }
}

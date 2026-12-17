<template>
  <div>
    <AdminPageHeader :title="t('mcp.admin.title')" :description="t('mcp.admin.description')" />

    <div class="flex flex-col gap-4">
      <UAlert
        v-if="settings && !settings.enabled"
        color="warning"
        variant="subtle"
        icon="i-fa7-solid:plug-circle-xmark"
        :title="t('mcp.admin.disabled')"
        :description="t('mcp.admin.disabledHint')"
      />
      <UAlert
        v-if="error"
        color="error"
        variant="subtle"
        icon="i-fa7-solid:circle-xmark"
        :description="error"
      />

      <USkeleton v-if="!settings && loading" class="h-96 w-full" />
      <template v-else-if="settings">
        <SettingsSection :title="t('mcp.admin.roles')" icon="fas fa-users-gear">
          <McpRolePermissions :settings="settings.roles" :busy="loading" @change="changeRole" />
          <p class="mt-4 text-sm text-muted">{{ t('mcp.admin.namesInRules') }}</p>
        </SettingsSection>

        <SettingsSection :title="t('mcp.admin.exceptions')" icon="fas fa-user-gear">
          <div class="flex flex-col gap-4">
            <p class="text-sm text-muted">{{ t('mcp.admin.exceptionsHint') }}</p>
            <UFormField :label="t('mcp.admin.findUser')">
              <PlayerSearchSelect
                :model-value="null"
                :placeholder="t('mcp.admin.findUserPlaceholder')"
                @update:model-value="$event && loadUser($event.id)"
              />
            </UFormField>
            <div v-if="settings.users.length > 0" class="flex flex-wrap gap-2">
              <UButton
                v-for="user in settings.users"
                :key="user.id"
                :label="user.displayName"
                size="sm"
                color="neutral"
                :variant="user.id === userAccess?.id ? 'subtle' : 'outline'"
                @click="loadUser(user.id)"
              />
            </div>
            <div v-if="userAccess" class="rounded-md border border-outline-variant p-3">
              <h3 class="mb-3 font-semibold text-highlighted">
                {{ userAccess.displayName }}
                <span class="text-sm font-normal text-muted">
                  · {{ t(`mcp.roles.${userAccess.role}`) }}
                </span>
              </h3>
              <McpUserPermissions :access="userAccess" :busy="loading" @change="changeUser" />
            </div>
          </div>
        </SettingsSection>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import type { McpPermission, McpRolePermission } from '@skol-arena/shared/types/index'
import AdminPageHeader from '@/components/admin/AdminPageHeader.vue'
import McpRolePermissions from '@/components/mcp/McpRolePermissions.vue'
import McpUserPermissions from '@/components/mcp/McpUserPermissions.vue'
import PlayerSearchSelect from '@/components/player/PlayerSearchSelect.vue'
import SettingsSection from '@/components/settings/SettingsSection.vue'
import { useMcpPermissionsService } from '@/composables/mcp/mcp-permissions.service'
import { useConfirmDialog } from '@/composables/useConfirmDialog'

const { t } = useI18n()
const confirm = useConfirmDialog()
const { settings, userAccess, loading, error, load, loadUser, setForRole, setForUser } =
  useMcpPermissionsService()

/** Names leaving the app, and writes nobody reviews: the two that deserve a second look. */
async function confirmed(permission: McpPermission, allowed: boolean | null): Promise<boolean> {
  if (!allowed || !['players:read', 'messages:write'].includes(permission)) return true
  return confirm({
    title: t(`mcp.permissions.${permission}.label`),
    message: t(`mcp.permissions.${permission}.warning`),
    confirmLabel: t('mcp.choices.allow'),
  })
}

async function changeRole(setting: McpRolePermission) {
  if (await confirmed(setting.permission, setting.allowed)) await setForRole(setting)
}

async function changeUser(permission: McpPermission, allowed: boolean | null) {
  if (!userAccess.value || !(await confirmed(permission, allowed))) return
  await setForUser(userAccess.value.id, permission, allowed)
}

onMounted(load)
</script>

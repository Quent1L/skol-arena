<template>
  <ul class="divide-y divide-outline-variant">
    <li
      v-for="permission in MCP_PERMISSIONS"
      :key="permission"
      class="flex flex-col gap-3 py-3 first:pt-0 last:pb-0 md:flex-row md:items-center md:justify-between"
    >
      <div class="min-w-0">
        <p class="font-medium text-highlighted">{{ t(`mcp.permissions.${permission}.label`) }}</p>
        <p class="text-sm text-muted">{{ t(`mcp.permissions.${permission}.hint`) }}</p>
      </div>
      <div class="grid grid-cols-3 gap-2 md:w-96 md:shrink-0">
        <div v-for="role in ROLES" :key="role" class="flex flex-col items-center gap-1 text-center">
          <span class="text-xs text-muted">{{ t(`mcp.roles.${role}`) }}</span>
          <USwitch
            v-if="MCP_ROLE_CEILING[role].includes(permission)"
            :model-value="isAllowed(role, permission)"
            :disabled="busy"
            :aria-label="`${t(`mcp.permissions.${permission}.label`)}, ${t(`mcp.roles.${role}`)}`"
            @update:model-value="$emit('change', { role, permission, allowed: $event })"
          />
          <span v-else class="text-sm text-dimmed">{{ t('mcp.never') }}</span>
        </div>
      </div>
    </li>
  </ul>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import {
  MCP_PERMISSIONS,
  MCP_ROLE_CEILING,
  type McpPermission,
  type McpRolePermission,
} from '@skol-arena/shared/types/index'

const ROLES = ['player', 'tournament_admin', 'super_admin'] as const

const props = defineProps<{ settings: McpRolePermission[]; busy: boolean }>()
defineEmits<{ change: [setting: McpRolePermission] }>()
const { t } = useI18n()

const isAllowed = (role: McpRolePermission['role'], permission: McpPermission) =>
  props.settings.some((s) => s.role === role && s.permission === permission && s.allowed)
</script>

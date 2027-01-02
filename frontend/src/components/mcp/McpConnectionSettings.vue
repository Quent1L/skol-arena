<template>
  <SettingsSection
    v-if="connection?.enabled"
    :title="t('mcp.connection.title')"
    icon="fas fa-robot"
  >
    <div class="flex flex-col gap-4">
      <p class="text-sm text-muted">{{ t('mcp.connection.description') }}</p>
      <CopyField :label="t('mcp.connection.url')" :value="connection.url" />
      <p v-if="connection.oauth" class="text-sm text-muted">{{ t('mcp.connection.howTo') }}</p>
      <p v-else class="text-sm text-muted">{{ t('mcp.connection.tokensOnly') }}</p>

      <div>
        <p class="mb-1 text-sm font-medium">{{ t('mcp.connection.may') }}</p>
        <ul class="flex flex-col gap-1 text-sm">
          <li v-for="permission in allowed" :key="permission" class="flex items-center gap-2">
            <i class="fas fa-check text-match-win" aria-hidden="true" />
            {{ t(`mcp.permissions.${permission}.label`) }}
          </li>
        </ul>
      </div>

      <div v-if="connection.apps.length > 0">
        <p class="text-sm font-medium">{{ t('mcp.apps.title') }}</p>
        <ul class="divide-y divide-outline-variant">
          <li
            v-for="app in connection.apps"
            :key="app.id"
            class="flex items-center justify-between gap-3 py-2"
          >
            <div class="min-w-0">
              <p class="truncate font-medium">{{ app.name }}</p>
              <p class="text-xs text-muted">
                {{ app.host }} · {{ t('mcp.apps.since', { date: formatDate(app.createdAt) }) }}
              </p>
            </div>
            <UButton
              :label="t('mcp.apps.disconnect')"
              color="error"
              variant="ghost"
              size="sm"
              :disabled="loading"
              @click="disconnect(app)"
            />
          </li>
        </ul>
      </div>

      <div v-if="isSuperAdmin" class="flex flex-col gap-3">
        <div class="flex items-center justify-between gap-3">
          <p class="text-sm font-medium">{{ t('mcp.token.title') }}</p>
          <UButton
            :label="t('mcp.token.create')"
            icon="i-fa7-solid:key"
            size="sm"
            @click="creating = true"
          />
        </div>
        <p v-if="connection.tokens.length === 0" class="text-sm text-muted">
          {{ t('mcp.token.none') }}
        </p>
        <ul v-else class="divide-y divide-outline-variant">
          <li
            v-for="token in connection.tokens"
            :key="token.id"
            class="flex items-center justify-between gap-3 py-2"
          >
            <div class="min-w-0">
              <p class="truncate font-medium">{{ token.name }}</p>
              <p class="text-xs text-muted">
                {{ t('mcp.token.expires', { date: formatDate(token.expiresAt) }) }} ·
                {{
                  token.lastUsedAt
                    ? t('mcp.token.used', { date: dateToStringDDMMYYYYHHMM(token.lastUsedAt) })
                    : t('mcp.token.unused')
                }}
              </p>
            </div>
            <UButton
              :label="t('mcp.revoke')"
              color="error"
              variant="ghost"
              size="sm"
              :disabled="loading"
              @click="revoke(token)"
            />
          </li>
        </ul>
        <UAlert v-if="error && !creating" color="error" variant="subtle" :description="error" />
        <CreateMcpTokenModal
          v-model:open="creating"
          :allowed="allowed"
          :url="connection.url"
          :loading="loading"
          :error="error"
          :create="createToken"
        />
      </div>
    </div>
  </SettingsSection>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { ClientMcpApp, ClientMcpToken } from '@skol-arena/shared/types/index'
import SettingsSection from '@/components/settings/SettingsSection.vue'
import CopyField from '@/components/ui/CopyField.vue'
import { useMcpConnectionService } from '@/composables/mcp/mcp-connection.service'
import { useConfirmDialog } from '@/composables/useConfirmDialog'
import { dateToStringDDMMYYYYHHMM, formatDate } from '@/utils/DateUtils'
import CreateMcpTokenModal from './CreateMcpTokenModal.vue'

defineProps<{ isSuperAdmin: boolean }>()
const { t } = useI18n()
const confirm = useConfirmDialog()
const { connection, loading, error, load, createToken, revokeToken, revokeApp } =
  useMcpConnectionService()

const creating = ref(false)
const allowed = computed(() =>
  (connection.value?.decisions ?? []).filter((d) => d.allowed).map((d) => d.permission),
)

async function revoke(token: ClientMcpToken) {
  const confirmed = await confirm({
    title: t('mcp.token.revokeTitle'),
    message: t('mcp.token.revokeMessage', { name: token.name }),
    confirmLabel: t('mcp.revoke'),
  })
  if (confirmed) await revokeToken(token.id)
}

async function disconnect(app: ClientMcpApp) {
  const confirmed = await confirm({
    title: t('mcp.apps.disconnectTitle'),
    message: t('mcp.apps.disconnectMessage', { name: app.name }),
    confirmLabel: t('mcp.apps.disconnect'),
  })
  if (confirmed) await revokeApp(app.id)
}

onMounted(load)
</script>

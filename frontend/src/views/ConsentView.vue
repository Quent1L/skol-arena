<template>
  <div class="mx-auto flex max-w-md flex-col gap-4 p-4">
    <USkeleton v-if="loading && !connection" class="h-80 w-full" />
    <UCard v-else-if="connection" :ui="{ body: 'p-4 sm:p-6' }">
      <div class="flex flex-col gap-4">
        <div>
          <h1 class="font-headline text-xl font-bold text-highlighted">
            {{ t('mcp.consent.title', { name: clientName }) }}
          </h1>
          <p class="mt-1 text-sm text-muted">{{ t('mcp.consent.from', { host: clientHost }) }}</p>
        </div>

        <template v-if="offered.length > 0">
          <UFormField :label="t('mcp.consent.may')">
            <UCheckboxGroup v-model="chosen" :items="offered" />
          </UFormField>
          <p class="text-sm text-muted">{{ t('mcp.consent.shared') }}</p>
        </template>
        <UAlert
          v-else
          color="warning"
          variant="subtle"
          icon="i-fa7-solid:triangle-exclamation"
          :description="t('mcp.consent.nothing')"
        />

        <UAlert v-if="error" color="error" variant="subtle" :description="error" />

        <div class="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end [&>*]:justify-center">
          <UButton
            :label="t('mcp.consent.refuse')"
            color="neutral"
            variant="outline"
            :disabled="loading"
            @click="answer(false)"
          />
          <UButton
            :label="t('mcp.consent.allow')"
            icon="i-fa7-solid:check"
            :disabled="chosen.length === 0"
            :loading="loading"
            @click="answer(true)"
          />
        </div>
      </div>
    </UCard>
    <UAlert v-else-if="error" color="error" variant="subtle" :description="error" />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { MCP_PERMISSIONS, type McpPermission } from '@skol-arena/shared/types/index'
import { mcpApi } from '@/composables/mcp/mcp.api'
import { useMcpConnectionService } from '@/composables/mcp/mcp-connection.service'

/** Scopes that are about signing in, not about what the AI may do: kept as requested. */
const SIGN_IN_SCOPES = ['openid', 'offline_access']

const { t } = useI18n()
const route = useRoute()
const { connection, loading, error, load } = useMcpConnectionService()

const clientId = String(route.query.client_id ?? '')
const requested = String(route.query.scope ?? '').split(' ')
const clientName = ref('')
/** The client id is the URL of its metadata document: its host is who is asking. */
const clientHost = computed(() => {
  try {
    return new URL(clientId).host
  } catch {
    return clientId
  }
})

/** What was asked and what this account may give, intersected. */
const offered = computed(() => {
  const allowed = new Set(
    (connection.value?.decisions ?? []).filter((d) => d.allowed).map((d) => d.permission),
  )
  return MCP_PERMISSIONS.filter((p) => requested.includes(p) && allowed.has(p)).map((value) => ({
    value,
    label: t(`mcp.permissions.${value}.label`),
  }))
})
const chosen = ref<McpPermission[]>([])

async function answer(accept: boolean) {
  const scope = [...requested.filter((s) => SIGN_IN_SCOPES.includes(s)), ...chosen.value].join(' ')
  loading.value = true
  try {
    // The signed request rides in this page's own query string.
    window.location.href = await mcpApi.consent(accept, scope, window.location.search.slice(1))
  } catch (err) {
    error.value = err instanceof Error ? err.message : t('common.error')
    loading.value = false
  }
}

onMounted(async () => {
  const [client] = await Promise.all([mcpApi.getClient(clientId).catch(() => null), load()])
  clientName.value = client?.client_name || clientHost.value
  chosen.value = offered.value.map((o) => o.value)
})
</script>

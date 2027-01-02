<template>
  <ul class="divide-y divide-outline-variant">
    <li
      v-for="decision in access.decisions"
      :key="decision.permission"
      class="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
    >
      <div class="min-w-0">
        <p class="font-medium text-highlighted">
          {{ t(`mcp.permissions.${decision.permission}.label`) }}
        </p>
        <p class="text-sm" :class="decision.allowed ? 'text-match-win' : 'text-muted'">
          {{ t(decision.allowed ? 'mcp.allowed' : 'mcp.refused') }} ·
          {{ t(`mcp.reasons.${decision.reason}`) }}
        </p>
      </div>
      <USelect
        :model-value="choiceOf(decision)"
        :items="choices"
        :disabled="busy || (decision.reason === 'role_ceiling' && decision.exception === null)"
        :aria-label="t(`mcp.permissions.${decision.permission}.label`)"
        class="w-full sm:w-48 sm:shrink-0"
        @update:model-value="$emit('change', decision.permission, EXCEPTIONS[$event as Choice])"
      />
    </li>
  </ul>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { McpDecision, McpPermission, McpUserAccess } from '@skol-arena/shared/types/index'

const EXCEPTIONS = { inherit: null, allow: true, refuse: false } as const
type Choice = keyof typeof EXCEPTIONS

defineProps<{ access: McpUserAccess; busy: boolean }>()
defineEmits<{ change: [permission: McpPermission, allowed: boolean | null] }>()
const { t } = useI18n()

const choices = computed(() =>
  (Object.keys(EXCEPTIONS) as Choice[]).map((value) => ({
    value,
    label: t(`mcp.choices.${value}`),
  })),
)

function choiceOf({ exception }: McpDecision): Choice {
  if (exception === null) return 'inherit'
  return exception ? 'allow' : 'refuse'
}
</script>

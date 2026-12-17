<template>
  <div
    class="flex min-w-0 flex-col gap-3 rounded-md border border-outline-variant bg-surface-container p-3 text-sm"
  >
    <div>
      <p v-if="title" class="text-xs text-muted">{{ title }}</p>
      <p class="font-semibold text-highlighted">{{ rule.name }}</p>
      <p v-if="rule.description" class="text-muted">{{ rule.description }}</p>
      <p class="mt-1 text-xs text-muted">{{ facets }}</p>
    </div>

    <div>
      <p class="mb-1 text-xs text-muted">{{ t('ruleDetails.conditions') }}</p>
      <ConditionText :conditions="rule.conditions" :names="names" />
    </div>

    <div v-if="rule.action.type === 'badge'" class="flex items-start gap-3">
      <i :class="rule.action.icon" class="mt-1 text-lg text-gold" aria-hidden="true" />
      <div class="min-w-0">
        <p class="font-semibold">{{ rule.action.label }}</p>
        <p>{{ rule.action.description }}</p>
      </div>
    </div>
    <div v-else>
      <p class="mb-1 text-xs text-muted">
        {{ t('ruleDetails.variants', { count: rule.action.variants.length }) }}
      </p>
      <ul class="flex flex-col gap-1">
        <li v-for="(variant, i) in rule.action.variants" :key="i" class="break-words">
          {{ variant }}
        </li>
      </ul>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { CreateRuleData } from '@skol-arena/shared/types/index'
import type { RuleNames } from '@/composables/rules/useRuleNames'
import ConditionText from './ConditionText.vue'

type ShownRule = Pick<
  CreateRuleData,
  'name' | 'description' | 'scope' | 'disciplineId' | 'priority' | 'conditions' | 'action'
>

const props = defineProps<{ rule: ShownRule; names: RuleNames; title?: string }>()
const { t } = useI18n()

/** Where the rule applies, then what only its type has: a priority or a recurrence. */
const facets = computed(() => {
  const { scope, disciplineId, priority, action } = props.rule
  const where =
    scope === 'discipline' && disciplineId
      ? props.names.nameOf(disciplineId)
      : t('ruleDetails.everywhere')
  if (action.type === 'message') {
    return `${where} · ${t('ruleDetails.priority', { value: priority })}`
  }
  return `${where} · ${t(action.recurrence === 'once' ? 'ruleDetails.once' : 'ruleDetails.perSeason')}`
})
</script>

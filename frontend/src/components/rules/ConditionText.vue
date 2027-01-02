<template>
  <div v-if="children" class="min-w-0">
    <p class="text-muted">
      {{ t('all' in conditions ? 'ruleDetails.all' : 'ruleDetails.any') }}
    </p>
    <ul class="mt-1 flex flex-col gap-1 border-l border-outline-variant pl-3">
      <li v-for="(child, i) in children" :key="i">
        <ConditionText :conditions="child" :names="names" />
      </li>
    </ul>
  </div>
  <div v-else-if="counted" class="min-w-0">
    <p>
      {{
        t(
          leaf.params?.window === 'discipline'
            ? 'ruleDetails.countDiscipline'
            : 'ruleDetails.countSeason',
        )
      }}
      <span class="font-semibold">{{ comparison }}</span>
    </p>
    <div class="mt-1 border-l border-outline-variant pl-3">
      <ConditionText :conditions="counted" :names="names" />
    </div>
  </div>
  <p v-else class="break-words">
    {{ names.factLabel(leaf.fact) }} <span class="font-semibold">{{ comparison }}</span>
  </p>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { MATCH_COUNT_FACT, type RuleConditions } from '@skol-arena/shared/types/index'
import type { RuleNames } from '@/composables/rules/useRuleNames'

const props = defineProps<{ conditions: RuleConditions; names: RuleNames }>()
const { t } = useI18n()

type Leaf = Extract<RuleConditions, { fact: string }>

const children = computed(() => {
  if ('all' in props.conditions) return props.conditions.all
  return 'any' in props.conditions ? props.conditions.any : null
})
/** Only read by the branches a group never reaches. */
const leaf = computed(() => props.conditions as Leaf)
const counted = computed(() =>
  leaf.value.fact === MATCH_COUNT_FACT ? leaf.value.params?.conditions : undefined,
)

const comparison = computed(() => {
  const { fact, operator, value } = leaf.value
  const key = `conditionRow.operator${operator.charAt(0).toUpperCase()}${operator.slice(1)}`
  return `${t(key)} ${props.names.valueLabel(fact, value)}`
})
</script>

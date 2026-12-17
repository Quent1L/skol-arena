<template>
  <UCard :ui="{ header: 'p-3 sm:p-4', body: 'p-3 sm:p-4', footer: 'p-3 sm:p-4' }">
    <template #header>
      <div class="flex flex-wrap items-center gap-2">
        <UBadge :label="t(`ruleProposals.kind.${proposal.kind}`)" variant="subtle" />
        <UBadge
          :label="t(isBadge ? 'rulesEngineList.typeBadge' : 'rulesEngineList.typeMessage')"
          :color="isBadge ? 'warning' : 'info'"
          variant="subtle"
        />
        <h2 class="min-w-0 font-semibold break-words text-highlighted">{{ name }}</h2>
      </div>
      <p class="mt-1 text-xs text-muted">
        {{
          t('ruleProposals.by', {
            name: proposal.createdByName,
            date: formatDate(proposal.createdAt),
          })
        }}
        <template v-if="proposal.reviewedAt">
          ·
          {{
            t('ruleProposals.reviewedBy', {
              name: proposal.reviewedByName ?? t('ruleDetails.unknown'),
              date: formatDate(proposal.reviewedAt),
            })
          }}
        </template>
      </p>
    </template>

    <div class="flex flex-col gap-4">
      <UAlert
        v-if="proposal.stale"
        color="warning"
        variant="subtle"
        icon="i-fa7-solid:triangle-exclamation"
        :description="t(deleted ? 'ruleProposals.deleted' : 'ruleProposals.stale')"
      />
      <p class="text-sm whitespace-pre-line">{{ proposal.reason }}</p>

      <div class="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <!-- Once decided, the rule as it stands today is no longer what was replaced. -->
        <RuleDetails
          v-if="proposal.currentRule && (pending || !proposal.payload)"
          :rule="proposal.currentRule"
          :names="names"
          :title="t('ruleProposals.today')"
        />
        <RuleDetails
          v-if="proposal.payload"
          :rule="proposal.payload"
          :names="names"
          :title="t('ruleProposals.proposed')"
        />
      </div>

      <div>
        <h3 class="mb-2 text-sm font-semibold text-highlighted">
          {{
            t(proposal.kind === 'disable' ? 'ruleProposals.impactToday' : 'ruleProposals.impact')
          }}
        </h3>
        <RuleImpact :simulation="proposal.simulation" />
      </div>
    </div>

    <template v-if="pending" #footer>
      <div class="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end [&>*]:justify-center">
        <UButton
          :label="t('ruleProposals.ignore')"
          color="neutral"
          variant="ghost"
          :disabled="busy"
          @click="$emit('reject')"
        />
        <UButton
          v-if="proposal.payload && !deleted"
          :label="t('common.edit')"
          icon="i-fa7-solid:pen"
          color="neutral"
          variant="outline"
          :to="`/admin/rules-engine/proposals/${proposal.id}/edit`"
        />
        <UButton
          v-if="proposal.stale && !deleted"
          :label="t('ruleProposals.refresh')"
          icon="i-fa7-solid:rotate"
          :disabled="busy"
          @click="$emit('refresh')"
        />
        <UButton
          v-else-if="!deleted"
          :label="t('ruleProposals.accept')"
          icon="i-fa7-solid:check"
          :disabled="busy"
          @click="$emit('accept')"
        />
      </div>
    </template>
  </UCard>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { ClientRuleProposal } from '@skol-arena/shared/types/index'
import type { RuleNames } from '@/composables/rules/useRuleNames'
import { formatDate } from '@/utils/DateUtils'
import RuleDetails from './RuleDetails.vue'
import RuleImpact from './RuleImpact.vue'

const props = defineProps<{ proposal: ClientRuleProposal; names: RuleNames; busy: boolean }>()
defineEmits<{ accept: []; reject: []; refresh: [] }>()
const { t } = useI18n()

const pending = computed(() => props.proposal.status === 'pending')
const isBadge = computed(() => props.proposal.simulation.next.type === 'badge')
/** Nothing left to change or disable: ignoring it is the only way out. */
const deleted = computed(() => props.proposal.kind !== 'create' && !props.proposal.currentRule)
const name = computed(
  () =>
    props.proposal.currentRule?.name ??
    props.proposal.payload?.name ??
    t('ruleProposals.deletedRule'),
)
</script>

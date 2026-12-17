<template>
  <div>
    <AdminPageHeader
      :title="t('ruleProposals.title')"
      :description="t('ruleProposals.description')"
    />

    <UTabs
      v-model="status"
      :items="statusTabs"
      :content="false"
      size="sm"
      class="mb-4 sm:max-w-md"
      @update:model-value="loadProposals(status)"
    />

    <UAlert
      v-if="error"
      color="error"
      variant="subtle"
      icon="i-fa7-solid:circle-xmark"
      :description="error"
      class="mb-4"
    />

    <div v-if="loading && proposals.length === 0" class="flex flex-col gap-4">
      <USkeleton v-for="i in 2" :key="i" class="h-64 w-full" />
    </div>
    <EmptyState
      v-else-if="proposals.length === 0"
      icon="fa fa-inbox"
      :title="t(`ruleProposals.empty.${status}`)"
    />
    <div v-else class="flex flex-col gap-4">
      <RuleProposalCard
        v-for="proposal in proposals"
        :key="proposal.id"
        :proposal="proposal"
        :names="names"
        :busy="loading"
        @accept="accept(proposal)"
        @reject="reject(proposal)"
        @refresh="refresh(proposal)"
      />
    </div>

    <AcceptBadgeModal
      v-model:open="badgeModalOpen"
      :replaces="accepting?.kind === 'adjust'"
      @accept="send"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type {
  AcceptProposalData,
  ClientRuleProposal,
  RuleProposalStatus,
} from '@skol-arena/shared/types/index'
import AdminPageHeader from '@/components/admin/AdminPageHeader.vue'
import AcceptBadgeModal from '@/components/rules/AcceptBadgeModal.vue'
import RuleProposalCard from '@/components/rules/RuleProposalCard.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import { useRuleProposalService } from '@/composables/rules/rule-proposal.service'
import { useRuleNames } from '@/composables/rules/useRuleNames'
import { useAppToast } from '@/composables/useAppToast'
import { useConfirmDialog } from '@/composables/useConfirmDialog'

const { t } = useI18n()
const toast = useAppToast()
const confirm = useConfirmDialog()
const names = useRuleNames()
const { proposals, loading, error, loadProposals, updateProposal, acceptProposal, rejectProposal } =
  useRuleProposalService()

const status = ref<RuleProposalStatus>('pending')
const statusTabs = computed(() =>
  (['pending', 'accepted', 'rejected'] as const).map((value) => ({
    value,
    label: t(`ruleProposals.status.${value}`),
  })),
)

const badgeModalOpen = ref(false)
const accepting = ref<ClientRuleProposal | null>(null)

async function accept(proposal: ClientRuleProposal) {
  accepting.value = proposal
  if (proposal.startsBadge) {
    badgeModalOpen.value = true
    return
  }
  const confirmed = await confirm({
    title: t('ruleProposals.acceptTitle'),
    message: t(
      proposal.kind === 'disable' ? 'ruleProposals.acceptDisable' : 'ruleProposals.acceptMessage',
    ),
    confirmLabel: t('ruleProposals.accept'),
  })
  if (confirmed) await send({})
}

async function send(data: AcceptProposalData) {
  if (!accepting.value) return
  notify(await acceptProposal(accepting.value.id, data), 'ruleProposals.accepted')
}

async function refresh(proposal: ClientRuleProposal) {
  notify(await updateProposal(proposal.id), 'ruleProposals.refreshed')
}

async function reject(proposal: ClientRuleProposal) {
  const confirmed = await confirm({
    title: t('ruleProposals.ignoreTitle'),
    message: t('ruleProposals.ignoreMessage'),
    confirmLabel: t('ruleProposals.ignore'),
  })
  if (confirmed) notify(await rejectProposal(proposal.id), 'ruleProposals.ignored')
}

/** A toast for a failure too: the alert above may be several cards away. */
function notify(done: boolean, key: string) {
  toast.add(
    done
      ? { severity: 'success', summary: t(key), life: 3000 }
      : { severity: 'error', summary: t('common.error'), detail: error.value ?? '', life: 5000 },
  )
}

onMounted(() => Promise.all([loadProposals(status.value), names.load()]))
</script>

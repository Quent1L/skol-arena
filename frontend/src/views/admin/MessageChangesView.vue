<template>
  <div>
    <AdminPageHeader
      :title="t('messageChanges.title')"
      :description="t('messageChanges.description')"
    />
    <UAlert
      v-if="error"
      color="error"
      variant="subtle"
      icon="i-fa7-solid:circle-xmark"
      :description="error"
      class="mb-4"
    />
    <USkeleton v-if="loading && changes.length === 0" class="h-64 w-full" />
    <EmptyState
      v-else-if="changes.length === 0"
      icon="fa fa-clock-rotate-left"
      :title="t('messageChanges.empty')"
    />
    <div v-else class="flex flex-col gap-4">
      <UCard
        v-for="change in changes"
        :key="change.id"
        :ui="{ header: 'p-3 sm:p-4', body: 'p-3 sm:p-4' }"
      >
        <template #header>
          <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div class="min-w-0">
              <h2 class="font-semibold break-words text-highlighted">{{ change.after.name }}</h2>
              <p class="text-xs text-muted">
                {{ t(`messageChanges.kind.${kindOf(change)}`) }} ·
                {{
                  t('messageChanges.by', {
                    name: change.createdByName,
                    date: dateToStringDDMMYYYYHHMM(change.createdAt),
                  })
                }}
              </p>
            </div>
            <UButton
              v-if="change.ruleId"
              :label="t('messageChanges.restore')"
              icon="i-fa7-solid:rotate-left"
              color="neutral"
              variant="outline"
              class="justify-center sm:shrink-0"
              :disabled="loading"
              @click="undo(change)"
            />
            <span v-else class="text-sm text-muted">{{ t('messageChanges.deleted') }}</span>
          </div>
        </template>
        <div class="grid grid-cols-1 gap-3 lg:grid-cols-2">
          <RuleDetails
            v-if="change.before"
            :rule="change.before"
            :names="names"
            :title="titleOf('before', change.before)"
          />
          <RuleDetails
            :rule="change.after"
            :names="names"
            :title="titleOf('after', change.after)"
          />
        </div>
      </UCard>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import type { ClientRuleChange, CreateRuleData } from '@skol-arena/shared/types/index'
import AdminPageHeader from '@/components/admin/AdminPageHeader.vue'
import RuleDetails from '@/components/rules/RuleDetails.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import { useMessageChangesService } from '@/composables/mcp/message-changes.service'
import { useRuleNames } from '@/composables/rules/useRuleNames'
import { useAppToast } from '@/composables/useAppToast'
import { useConfirmDialog } from '@/composables/useConfirmDialog'
import { dateToStringDDMMYYYYHHMM } from '@/utils/DateUtils'

const { t } = useI18n()
const toast = useAppToast()
const confirm = useConfirmDialog()
const names = useRuleNames()
const { changes, loading, error, load, restore } = useMessageChangesService()

function kindOf({ source, before }: ClientRuleChange): 'restore' | 'create' | 'update' {
  if (source === 'restore') return 'restore'
  return before ? 'update' : 'create'
}

/** Whether the message was running is the one thing the rule's own details do not say. */
const titleOf = (side: 'before' | 'after', rule: CreateRuleData) =>
  rule.isActive
    ? t(`messageChanges.${side}`)
    : `${t(`messageChanges.${side}`)} · ${t('messageChanges.inactive')}`

async function undo(change: ClientRuleChange) {
  const confirmed = await confirm({
    title: t('messageChanges.restore'),
    message: t(change.before ? 'messageChanges.restoreHint' : 'messageChanges.disableHint'),
    confirmLabel: t('messageChanges.restore'),
  })
  if (!confirmed) return
  const done = await restore(change.id)
  toast.add(
    done
      ? { severity: 'success', summary: t('messageChanges.restored'), life: 3000 }
      : { severity: 'error', summary: t('common.error'), detail: error.value ?? '', life: 5000 },
  )
}

onMounted(() => Promise.all([load(), names.load()]))
</script>

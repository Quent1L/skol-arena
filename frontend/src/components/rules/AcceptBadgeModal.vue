<template>
  <UModal
    v-model:open="open"
    :title="t('ruleProposals.acceptBadge.title')"
    :ui="{ footer: 'flex flex-col-reverse gap-2 sm:flex-row sm:justify-end [&>*]:justify-center' }"
  >
    <template #body>
      <div class="flex flex-col gap-4">
        <p v-if="replaces" class="text-sm">{{ t('ruleProposals.acceptBadge.replaces') }}</p>
        <UFormField
          :label="t('ruleProposals.acceptBadge.effectiveDate')"
          :help="t('ruleProposals.acceptBadge.effectiveDateHelp')"
        >
          <UInputDate v-model="effectiveDate" :disabled="includePastSeasons" class="w-full" />
        </UFormField>
        <UCheckbox
          v-model="includePastSeasons"
          :label="t('ruleProposals.acceptBadge.includePast')"
          :description="t('ruleProposals.acceptBadge.includePastHelp')"
        />
      </div>
    </template>
    <template #footer>
      <UButton :label="t('common.cancel')" color="neutral" variant="ghost" @click="open = false" />
      <UButton
        :label="t('ruleProposals.accept')"
        icon="i-fa7-solid:check"
        :disabled="!includePastSeasons && !effectiveDate"
        @click="confirm"
      />
    </template>
  </UModal>
</template>

<script setup lang="ts">
import { ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import type { DateValue } from '@internationalized/date'
import type { AcceptProposalData } from '@skol-arena/shared/types/index'
import { toCalendarDate } from '@/utils/calendar-date'

const open = defineModel<boolean>('open', { required: true })
defineProps<{ replaces: boolean }>()
const emit = defineEmits<{ accept: [data: AcceptProposalData] }>()
const { t } = useI18n()

const effectiveDate = shallowRef<DateValue>()
const includePastSeasons = ref(false)

// One instance serves every proposal: each starts from today.
watch(
  open,
  (isOpen) => {
    if (!isOpen) return
    effectiveDate.value = toCalendarDate(new Date())
    includePastSeasons.value = false
  },
  { immediate: true },
)

function confirm() {
  open.value = false
  emit(
    'accept',
    includePastSeasons.value
      ? { includePastSeasons: true }
      : { effectiveDate: effectiveDate.value?.toString() },
  )
}
</script>

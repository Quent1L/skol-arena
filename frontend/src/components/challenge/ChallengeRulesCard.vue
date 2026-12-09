<template>
  <div
    v-if="config?.challengeEnabled"
    id="challenge-rules"
    ref="cardRef"
    class="scroll-mt-20 rounded-xl border border-gray-200 bg-white p-4 sm:p-6 dark:border-gray-800 dark:bg-gray-800"
    data-test="challenge-rules"
  >
    <div class="mb-4 flex items-center gap-2 font-semibold text-gray-900 dark:text-white">
      <i class="fa-solid fa-khanda text-orange-400" aria-hidden="true" />
      {{ t('challengeRulesCard.title') }}
    </div>

    <dl class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
      <dt class="text-muted">{{ t('challengeRulesCard.formats') }}</dt>
      <dd data-test="challenge-rules-formats">
        {{ config.challengeFormats.map(formatLabel).join(' · ') }}
      </dd>

      <dt class="text-muted">{{ t('challengeRulesCard.stakes') }}</dt>
      <dd>
        {{ config.challengeStakes.join(' · ') }}
        {{ t('challengeRulesCard.defaultStake', { n: config.challengeDefaultStake }) }}
      </dd>

      <dt class="text-muted">{{ t('challengeRulesCard.quota') }}</dt>
      <dd>{{ t('challengeRulesCard.quotaValue', { n: CHALLENGE_WEEKLY_QUOTA }) }}</dd>

      <dt class="text-muted">{{ t('challengeRulesCard.maxActive') }}</dt>
      <dd>{{ t('challengeRulesCard.maxActiveValue', { n: config.challengeMaxActive }) }}</dd>

      <dt class="text-muted">{{ t('challengeRulesCard.toAccept') }}</dt>
      <dd>{{ t('challengeRulesCard.hours', { n: config.challengeResponseDelayHours }) }}</dd>

      <dt class="text-muted">{{ t('challengeRulesCard.toPlay') }}</dt>
      <dd>{{ t('challengeRulesCard.daysAfter', { n: config.challengeDurationDays }) }}</dd>

      <dt class="text-muted">{{ t('challengeRulesCard.points') }}</dt>
      <dd>{{ t('challengeRulesCard.pointsValue', { n: config.challengeShieldMinGain }) }}</dd>
    </dl>

    <div class="mt-4 flex flex-col gap-2 text-sm text-muted" data-test="challenge-rules-example">
      <p>{{ t('challengeRulesCard.explainSplit') }}</p>
      <p>
        {{
          t('challengeRulesCard.example', {
            format: formatLabel(example.format),
            stake: example.stake,
            odds: Math.round(example.winProbabilityA * 100),
            favWin: example.stakeA,
            favLose: example.stakeB,
          })
        }}
      </p>
      <p>{{ t('challengeRulesCard.explainShield', { n: config.challengeShieldMinGain }) }}</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, ref, useTemplateRef, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import {
  CHALLENGE_WEEKLY_QUOTA,
  challengeTerms,
  type ChallengeConfig,
} from '@skol-arena/shared/types/index'
import { rankedApi } from '@/composables/ranked/ranked.api'
import { formatLabel } from '@/utils/challenge-display'

/** The season's challenge rules in plain words (spec §2.1), read live from its settings. */
const props = defineProps<{ tournamentId: string }>()

const { t } = useI18n()
const config = ref<ChallengeConfig | null>(null)

// The worked example of the spec: a favourite 200 MMR above, at the default stake.
const example = computed(() => {
  const c = config.value!
  const format = c.challengeFormats.includes('bo3') ? 'bo3' : c.challengeFormats[0]
  return {
    format,
    stake: c.challengeDefaultStake,
    ...challengeTerms([1200], [1000], format, c.challengeDefaultStake),
  }
})

const route = useRoute()
const cardRef = useTemplateRef<HTMLElement>('cardRef')

/** Reached from "How do challenges work?": the card renders late, once its rules load. */
async function scrollIfAsked() {
  if (route?.hash !== '#challenge-rules') return
  await nextTick()
  cardRef.value?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

onMounted(async () => {
  const season = await rankedApi.getSeasonById(props.tournamentId)
  config.value = season.rankedConfig ?? null
  await scrollIfAsked()
})
// A kept-alive tab is not mounted again when the link is followed a second time.
watch(() => route?.hash, scrollIfAsked)
</script>

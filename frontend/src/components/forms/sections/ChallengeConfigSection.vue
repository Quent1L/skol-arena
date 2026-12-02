<template>
  <section class="space-y-4" data-test="challenge-config-section">
    <div>
      <h2 class="text-lg font-semibold text-highlighted">
        {{ t('challengeConfigSection.title') }}
      </h2>
      <p class="mt-1 text-sm text-muted">{{ t('challengeConfigSection.intro') }}</p>
    </div>

    <USwitch v-model="state.challengeEnabled" :label="t('challengeConfigSection.enabled')" />

    <div v-if="state.challengeEnabled" class="flex flex-col gap-4 ps-6">
      <UFormField name="challengeFormats" :label="t('challengeConfigSection.formats')">
        <UCheckboxGroup
          v-model="state.challengeFormats"
          :items="formatItems"
          orientation="horizontal"
        />
      </UFormField>

      <UFormField
        name="challengeStakes"
        :label="t('challengeConfigSection.stakes')"
        :help="t('challengeConfigSection.stakesHelp')"
      >
        <UInputTags v-model="stakeTags" class="w-full" />
      </UFormField>

      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <UFormField name="challengeDefaultStake" :label="t('challengeConfigSection.defaultStake')">
          <USelect v-model="state.challengeDefaultStake" :items="stakeOptions" class="w-full" />
        </UFormField>
        <UFormField
          name="challengeResponseDelayHours"
          :label="t('challengeConfigSection.responseDelayHours')"
        >
          <UInputNumber
            v-model="state.challengeResponseDelayHours"
            :min="1"
            :max="336"
            class="w-full"
          />
        </UFormField>
        <UFormField name="challengeDurationDays" :label="t('challengeConfigSection.durationDays')">
          <UInputNumber v-model="state.challengeDurationDays" :min="1" :max="90" class="w-full" />
        </UFormField>
        <UFormField name="challengeMaxActive" :label="t('challengeConfigSection.maxActive')">
          <UInputNumber v-model="state.challengeMaxActive" :min="1" :max="10" class="w-full" />
        </UFormField>
        <UFormField
          name="challengeShieldMinGain"
          :label="t('challengeConfigSection.shieldMinGain')"
          :help="t('challengeConfigSection.shieldMinGainHelp')"
        >
          <UInputNumber v-model="state.challengeShieldMinGain" :min="0" :max="100" class="w-full" />
        </UFormField>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { CHALLENGE_FORMATS, type ChallengeConfig } from '@skol-arena/shared/types/index'

const { t } = useI18n()

const state = defineModel<Partial<ChallengeConfig>>('state', { required: true })

const formatItems = CHALLENGE_FORMATS.map((f) => ({ label: t(`challengeFormat.${f}`), value: f }))

/** Stakes are typed as tags; anything that is not a positive whole number is dropped. */
const stakeTags = computed<string[]>({
  get: () => (state.value.challengeStakes ?? []).map(String),
  set: (tags) => {
    const stakes = [...new Set(tags.map(Number).filter((n) => Number.isInteger(n) && n > 0))]
    state.value.challengeStakes = stakes.sort((a, b) => a - b)
  },
})

const stakeOptions = computed(() =>
  (state.value.challengeStakes ?? []).map((s) => ({ label: String(s), value: s })),
)
</script>

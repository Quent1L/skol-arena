<template>
  <div
    v-if="promoted"
    class="rounded-2xl border border-mode-ranked bg-mode-ranked-container p-4 sm:p-5"
  >
    <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div class="min-w-0">
        <div class="flex items-center gap-1.5 text-xs font-semibold text-primary">
          <i class="fa fa-film" aria-hidden="true" />
          {{ t('rewind.promo.eyebrow') }}
        </div>
        <h2 class="font-headline mt-1 text-lg font-bold text-on-mode-ranked-container">
          {{ t('rewind.promo.title', { season: promoted.seasonName }) }}
        </h2>
        <p v-if="subtitle" class="text-sm text-on-mode-ranked-container/80">
          {{ subtitle }}
        </p>
      </div>

      <UButton
        :label="t('rewind.promo.action')"
        icon="i-fa7-solid:play"
        class="shrink-0 justify-center"
        @click="launch(promoted.seasonId)"
        size="lg"
      />
    </div>
  </div>

  <!--
    Outside the banner on purpose: watching the deck through clears the
    promotion, so a launcher nested in `v-if="promoted"` would unmount itself —
    and the overlay with it — the moment the player reaches the last card.
  -->
  <RewindLauncher v-if="launchedSeasonId" v-model:open="open" :season-id="launchedSeasonId" />
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRewindService, daysUntil } from '@/composables/ranked/rewind.service'
import RewindLauncher from './RewindLauncher.vue'

const { t } = useI18n()
const { promoted, loadPromoted } = useRewindService()

// Discipline and remaining window, whichever of the two we actually have — the
// separator only shows up when there is something on both sides of it.
const subtitle = computed(() => {
  if (!promoted.value) return ''
  const parts: string[] = []
  if (promoted.value.disciplineName) parts.push(promoted.value.disciplineName)
  const days = daysUntil(promoted.value.promotedUntil)
  if (days > 0) parts.push(t('rewind.promo.daysLeft', days))
  return parts.join(' · ')
})

const open = ref(false)
const launchedSeasonId = ref<string | null>(null)

function launch(seasonId: string): void {
  launchedSeasonId.value = seasonId
  open.value = true
}

onMounted(loadPromoted)
</script>

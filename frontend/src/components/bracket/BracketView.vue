<template>
  <div class="w-full">
    <!-- Wrong Tournament Type Guard -->
    <EmptyState
      v-if="!isBracketTournament"
      icon="fa fa-triangle-exclamation"
      :title="t('bracketView.notBracketTitle')"
      :message="t('bracketView.notBracketDesc')"
    />

    <template v-else>
      <!-- Avertissement nombre de participants non optimal -->
      <UAlert
        v-if="!store.bracketData && currentParticipants > 0 && !isOptimalCount"
        class="mb-4"
        color="warning"
        variant="subtle"
        icon="i-fa7-solid:triangle-exclamation"
        :title="
          t('bracketView.optimalCountWarning', {
            lower: nearestPowersOf2(currentParticipants)[0],
            upper: nearestPowersOf2(currentParticipants)[1],
            count: currentParticipants,
          })
        "
      />

      <!-- Loading State -->
      <div
        v-if="store.bracketLoading && !store.bracketData"
        class="flex justify-center items-center py-20"
      >
        <UIcon name="i-lucide-loader-circle" class="size-10 animate-spin text-muted" />
      </div>

      <!-- Nothing yet: generating is the one thing an organizer comes here for. -->
      <div v-else-if="!store.bracketData" class="flex flex-col items-center">
        <EmptyState
          icon="fa fa-sitemap"
          :title="t('bracketView.noBracketTitle')"
          :message="emptyMessage"
        />
        <UButton
          v-if="store.canManageTournament"
          class="w-full justify-center sm:w-72"
          size="xl"
          icon="i-fa7-solid:sitemap"
          :label="t('bracketView.generateBracket')"
          :disabled="!isOptimalCount"
          data-test="generate-bracket"
          @click="store.bracketDialog = 'generate'"
        />
      </div>

      <TournamentBracket
        v-else
        :key="store.bracketData.config.id"
        :bracket-data="store.bracketData"
      />

      <!-- Generate/Regenerate Dialog -->
      <GenerateBracketDialog
        v-model="showGenerateDialog"
        :is-regeneration="store.bracketData !== null"
        :current-discipline-id="store.tournament?.disciplineId"
        @submit="handleGenerateSubmit"
      />

      <!-- Delete Confirmation Dialog -->
      <UModal
        v-model:open="showDeleteDialog"
        :title="t('bracketView.deleteDialogHeader')"
        :ui="{ footer: 'justify-end' }"
      >
        <template #body>
          <div class="flex items-start gap-4">
            <i class="fa fa-triangle-exclamation text-3xl text-gold" />
            <div>
              <p class="mb-3">
                {{ t('bracketView.deleteConfirmText') }}
              </p>
              <p class="text-sm text-muted">
                {{ t('bracketView.deleteHint') }}
              </p>
            </div>
          </div>
        </template>

        <template #footer>
          <UButton
            :label="t('common.cancel')"
            color="neutral"
            variant="outline"
            @click="showDeleteDialog = false"
          />
          <UButton
            :label="t('common.delete')"
            color="error"
            :loading="deleting"
            @click="handleDeleteBracket"
          />
        </template>
      </UModal>
    </template>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useTournamentDetailStore } from '@/stores/tournamentDetail.store'
import TournamentBracket from '@/components/tournament/TournamentBracket.vue'
import GenerateBracketDialog from './GenerateBracketDialog.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import type { GenerateBracketInput } from '@skol-arena/shared'

const store = useTournamentDetailStore()
const { t } = useI18n()

const currentParticipants = ref(0)
const deleting = ref(false)

function dialogModel(name: 'generate' | 'delete') {
  return computed({
    get: () => store.bracketDialog === name,
    set: (open) => {
      store.bracketDialog = open ? name : null
    },
  })
}
const showGenerateDialog = dialogModel('generate')
const showDeleteDialog = dialogModel('delete')

function nearestPowersOf2(n: number): [number, number] {
  if (n <= 1) return [2, 4]
  const lower = Math.pow(2, Math.floor(Math.log2(n)))
  const upper = lower === n ? n : lower * 2
  return [lower, upper]
}

const isOptimalCount = computed(() => {
  const n = currentParticipants.value
  return n >= 2 && (n & (n - 1)) === 0
})

const isBracketTournament = computed(() => store.tournament?.mode === 'bracket')

const emptyMessage = computed(() => {
  const sentences = [t('bracketView.noBracketDesc')]
  if (!store.canManageTournament) sentences.push(t('bracketView.noBracketDescUser'))
  // Only when the button it points to can be used.
  else if (isOptimalCount.value) sentences.push(t('bracketView.noBracketDescAdmin'))
  return sentences.join(' ')
})

onMounted(() => {
  // Opening the tab shows the latest results; landing on it, the store is already loading.
  if (isBracketTournament.value && !store.bracketLoading) store.reloadBracket()
})

// The count decides whether a bracket can be generated, so it only matters without one.
watch(
  () => isBracketTournament.value && !store.bracketData && store.participantCount,
  async (needed) => {
    if (needed === false) return
    try {
      const result = await store.checkCanGenerateBracket(store.tournamentId)
      currentParticipants.value = result.currentParticipants ?? 0
    } catch (error) {
      console.error('Failed to check the bracket eligibility:', error)
    }
  },
  { immediate: true },
)

async function handleGenerateSubmit(input: GenerateBracketInput) {
  try {
    if (store.bracketData) await store.regenerateBracket(store.tournamentId, input)
    else await store.generateBracket(store.tournamentId, input)
    store.bracketDialog = null
  } catch (error) {
    console.error('Failed to generate bracket:', error)
  }
}

async function handleDeleteBracket() {
  deleting.value = true
  try {
    await store.deleteBracket(store.tournamentId)
    store.bracketDialog = null
  } catch (error) {
    console.error('Failed to delete bracket:', error)
  } finally {
    deleting.value = false
  }
}
</script>

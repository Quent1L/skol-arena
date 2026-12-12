<template>
  <UModal
    v-model:open="visible"
    :title="
      isRegeneration
        ? t('generateBracketDialog.headerRegenerate')
        : t('generateBracketDialog.headerGenerate')
    "
    :ui="{ content: 'sm:max-w-xl', footer: 'justify-end' }"
  >
    <template #body>
      <div class="space-y-6">
        <!-- Warning for regeneration -->
        <UAlert
          v-if="isRegeneration"
          color="warning"
          variant="subtle"
          icon="i-fa7-solid:triangle-exclamation"
          :title="t('generateBracketDialog.warningTitle')"
          :description="t('generateBracketDialog.warningDesc')"
        />

        <!-- Bracket Type -->
        <div class="space-y-2">
          <span class="block font-medium text-sm text-default">
            {{ t('generateBracketDialog.bracketTypeLabel') }}
          </span>
          <div class="grid grid-cols-2 gap-3">
            <button
              v-for="option in bracketTypeOptions"
              :key="option.value"
              type="button"
              class="flex flex-col items-start rounded-xl border p-4 text-left transition-colors duration-150"
              :class="choiceClass(formData.bracketType === option.value)"
              :aria-pressed="formData.bracketType === option.value"
              @click="formData.bracketType = option.value"
            >
              <i
                :class="[
                  option.icon,
                  formData.bracketType === option.value ? 'text-primary' : 'text-muted',
                ]"
                class="mb-2 block text-xl"
                aria-hidden="true"
              />
              <span class="block font-semibold text-highlighted">{{ option.title }}</span>
              <span class="mt-1 block text-xs text-muted">{{ option.description }}</span>
            </button>
          </div>
        </div>

        <!-- Seeding Type -->
        <div class="space-y-2">
          <span class="block font-medium text-sm text-default">
            {{ t('generateBracketDialog.seedingTypeLabel') }}
          </span>
          <div class="grid grid-cols-2 gap-3">
            <button
              v-for="option in seedingTypeOptions"
              :key="option.value"
              type="button"
              class="flex flex-col items-start rounded-xl border p-4 text-left transition-colors duration-150"
              :class="choiceClass(formData.seedingType === option.value)"
              :aria-pressed="formData.seedingType === option.value"
              @click="selectSeeding(option.value)"
            >
              <i
                :class="[
                  option.icon,
                  formData.seedingType === option.value ? 'text-primary' : 'text-muted',
                ]"
                class="mb-2 block text-xl"
                aria-hidden="true"
              />
              <span class="block font-semibold text-highlighted">{{ option.title }}</span>
              <span class="mt-1 block text-xs text-muted">{{ option.description }}</span>
            </button>
          </div>
        </div>

        <!-- Source Tournament (championship seeding only) -->
        <div v-if="formData.seedingType === 'championship_based'" class="space-y-2">
          <label for="source-tournament" class="block font-medium text-sm text-default">
            {{ t('generateBracketDialog.sourceTournamentLabel') }}
          </label>
          <USelectMenu
            id="source-tournament"
            v-model="formData.sourceTournamentId"
            :items="finishedTournaments"
            value-key="id"
            label-key="name"
            :placeholder="t('generateBracketDialog.sourceTournamentPlaceholder')"
            :loading="loadingTournaments"
            size="xl"
            class="w-full"
          />
          <small class="text-muted">
            {{ t('generateBracketDialog.sourceTournamentHint') }}
          </small>
        </div>

        <!-- Bronze Match (single elimination only) -->
        <UCheckbox
          v-if="formData.bracketType === 'single_elimination'"
          id="bronze-match"
          v-model="formData.hasBronzeMatch"
          :label="t('generateBracketDialog.bronzeMatchLabel')"
        />
      </div>
    </template>

    <template #footer>
      <UButton :label="t('common.cancel')" color="neutral" variant="outline" @click="close" />
      <UButton
        :label="
          isRegeneration
            ? t('generateBracketDialog.regenerate')
            : t('generateBracketDialog.generate')
        "
        :loading="loading"
        :disabled="!isFormValid || loading"
        @click="handleSubmit"
      />
    </template>
  </UModal>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import type { GenerateBracketInput } from '@skol-arena/shared/types/index'
import { tournamentApi } from '@/composables/tournament/tournament.api'
import type { TournamentListResponse } from '@/composables/tournament/tournament.api'

interface Props {
  modelValue: boolean
  isRegeneration?: boolean
  currentDisciplineId?: string
}

interface Emits {
  (e: 'update:modelValue', value: boolean): void
  (e: 'submit', data: GenerateBracketInput): Promise<void>
}

const props = withDefaults(defineProps<Props>(), {
  isRegeneration: false,
})

const emit = defineEmits<Emits>()

const { t } = useI18n()

const visible = computed({
  get: () => props.modelValue,
  set: (value) => emit('update:modelValue', value),
})

const loading = ref(false)
const loadingTournaments = ref(false)
const finishedTournaments = ref<TournamentListResponse[]>([])

const formData = ref<GenerateBracketInput>({
  bracketType: 'single_elimination',
  seedingType: 'random',
  hasBronzeMatch: false,
})

const bracketTypeOptions = computed(() => [
  {
    value: 'single_elimination' as const,
    icon: 'fa fa-trophy',
    title: t('generateBracketDialog.singleEliminationTitle'),
    description: t('generateBracketDialog.singleEliminationDesc'),
  },
  {
    value: 'double_elimination' as const,
    icon: 'fa fa-shield-halved',
    title: t('generateBracketDialog.doubleEliminationTitle'),
    description: t('generateBracketDialog.doubleEliminationDesc'),
  },
])

const seedingTypeOptions = computed(() => [
  {
    value: 'random' as const,
    icon: 'fa fa-shuffle',
    title: t('generateBracketDialog.randomTitle'),
    description: t('generateBracketDialog.randomDesc'),
  },
  {
    value: 'championship_based' as const,
    icon: 'fa fa-medal',
    title: t('generateBracketDialog.championshipTitle'),
    description: t('generateBracketDialog.championshipDesc'),
  },
])

function choiceClass(selected: boolean): string {
  return selected
    ? 'border-primary bg-primary/10'
    : 'border-outline-variant bg-surface-container-low hover:bg-surface-container'
}

function selectSeeding(value: GenerateBracketInput['seedingType']) {
  formData.value.seedingType = value
  if (value === 'random') formData.value.sourceTournamentId = undefined
}

const isFormValid = computed(() => {
  if (formData.value.seedingType === 'championship_based') {
    return !!formData.value.sourceTournamentId
  }
  return true
})

// Load finished tournaments when championship seeding is selected
watch(
  () => formData.value.seedingType,
  async (newType) => {
    if (newType === 'championship_based' && finishedTournaments.value.length === 0) {
      await loadFinishedTournaments()
    }
  },
)

// Load finished tournaments on mount if already championship_based
watch(
  visible,
  async (isVisible) => {
    if (
      isVisible &&
      formData.value.seedingType === 'championship_based' &&
      finishedTournaments.value.length === 0
    ) {
      await loadFinishedTournaments()
    }
  },
  { immediate: true },
)

async function loadFinishedTournaments() {
  loadingTournaments.value = true
  try {
    const tournaments = await tournamentApi.list({ status: 'finished' })

    // Filter by discipline if provided
    finishedTournaments.value = props.currentDisciplineId
      ? tournaments.filter((t) => t.disciplineId === props.currentDisciplineId)
      : tournaments
  } catch (error) {
    console.error('Failed to load finished tournaments:', error)
  } finally {
    loadingTournaments.value = false
  }
}

async function handleSubmit() {
  if (!isFormValid.value) return

  loading.value = true
  try {
    await emit('submit', formData.value)
  } finally {
    loading.value = false
  }
}

function close() {
  visible.value = false
  loading.value = false
}

// Reset form when dialog opens
watch(visible, (isVisible) => {
  if (isVisible) {
    formData.value = {
      bracketType: 'single_elimination',
      seedingType: 'random',
      hasBronzeMatch: false,
    }
  } else {
    loading.value = false
  }
})
</script>

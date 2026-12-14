<template>
  <div class="rewind-archive">
    <div class="mb-6">
      <h1 class="mb-2 text-3xl font-bold text-white">
        {{ t('rewind.archive.title') }}
      </h1>
      <p class="text-muted">{{ t('rewind.archive.subtitle') }}</p>
    </div>

    <UAlert
      v-if="error"
      color="error"
      variant="subtle"
      class="mb-6"
      :title="error"
      close
      @update:open="error = null"
    />

    <div v-if="loading" class="flex justify-center py-12">
      <UIcon name="i-lucide-loader-circle" class="size-10 animate-spin text-muted" />
    </div>

    <div v-else-if="groups.length > 0" class="flex flex-col gap-8">
      <section v-for="group in groups" :key="group.discipline ?? 'none'">
        <h2 class="mb-3 text-sm font-semibold uppercase tracking-wide text-muted">
          {{ group.discipline ?? t('rewind.archive.noDiscipline') }}
        </h2>

        <div class="flex flex-col gap-2">
          <button
            v-for="entry in group.entries"
            :key="entry.seasonId"
            class="flex items-center gap-4 rounded-2xl border px-4 py-3 text-left transition-colors border-outline-variant bg-surface-container-low hover:border-mode-ranked/40"
            @click="play(entry.seasonId)"
          >
            <i class="fa fa-film text-xl text-primary" />

            <div class="min-w-0 flex-1">
              <div class="flex items-center gap-2">
                <span class="truncate font-semibold text-white">
                  {{ entry.seasonName }}
                </span>
                <span
                  v-if="!entry.viewedAt"
                  class="shrink-0 rounded-full bg-primary-container px-2 py-0.5 text-xs font-bold text-white"
                >
                  {{ t('rewind.archive.unwatched') }}
                </span>
              </div>
              <div class="text-xs text-muted">
                {{ formatDate(entry.startDate) }} – {{ formatDate(entry.endDate) }}
              </div>
            </div>

            <i class="fa fa-play text-sm text-muted" />
          </button>
        </div>
      </section>
    </div>

    <UCard v-else variant="soft" class="py-12 text-center">
      <div class="space-y-4">
        <i class="fa fa-film block text-4xl text-muted" />
        <h3 class="text-xl font-semibold text-default">
          {{ t('rewind.archive.empty.title') }}
        </h3>
        <p class="text-muted">{{ t('rewind.archive.empty.hint') }}</p>
      </div>
    </UCard>

    <RewindLauncher v-model:open="open" :season-id="activeSeasonId" />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  formatRewindDate,
  groupArchiveByDiscipline,
  useRewindService,
} from '@/composables/ranked/rewind.service'
import RewindLauncher from '@/components/rewind/RewindLauncher.vue'

const { t, locale } = useI18n()
const { archive, loading, error, loadArchive } = useRewindService()

const open = ref(false)
const activeSeasonId = ref<string | null>(null)

const groups = computed(() => groupArchiveByDiscipline(archive.value))

function formatDate(value: Date): string {
  return formatRewindDate(value, locale.value)
}

function play(seasonId: string): void {
  activeSeasonId.value = seasonId
  open.value = true
}

onMounted(loadArchive)
</script>

<style scoped>
.rewind-archive {
  max-width: 900px;
  margin: 0 auto;
  padding: 1.5rem;
}

@media (max-width: 640px) {
  .rewind-archive {
    padding: 1rem;
  }
}
</style>

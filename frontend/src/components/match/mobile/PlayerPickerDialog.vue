<template>
  <UModal v-model:open="visible" fullscreen :title="title" :ui="{ content: 'divide-y-0' }">
    <template #content>
      <div class="flex flex-col h-full bg-background">
        <!-- Header -->
        <div class="flex items-center justify-between p-4 border-b border-outline-variant">
          <h3 class="text-lg font-semibold">{{ title }}</h3>
          <UButton
            icon="i-fa7-solid:xmark"
            variant="ghost"
            size="lg"
            class="rounded-full"
            :aria-label="t('common.close')"
            @click="close"
          />
        </div>

        <!-- Search -->
        <div class="p-4 border-b border-outline-variant bg-surface-container-low">
          <UInput
            v-model="searchQuery"
            :placeholder="searchPlaceholder ?? t('playerPickerDialog.searchPlaceholder')"
            size="xl"
            class="w-full"
          >
            <template #trailing>
              <UButton
                color="neutral"
                variant="link"
                :icon="searchQuery ? 'i-fa7-solid:xmark' : 'i-fa7-solid:magnifying-glass'"
                :aria-label="t('whenStep.clearButton')"
                :disabled="!searchQuery"
                class="px-0"
                @click="searchQuery = ''"
              />
            </template>
          </UInput>
        </div>

        <!-- Player List -->
        <div class="flex-1 overflow-y-auto p-2">
          <div v-if="searching" class="flex justify-center p-8">
            <UIcon name="i-lucide-loader-circle" class="size-8 animate-spin text-muted" />
          </div>
          <div v-else-if="displayedPlayers.length === 0" class="text-center p-8 text-muted">
            {{ emptyText ?? t('playerPickerDialog.noResults') }}
          </div>
          <div
            v-for="player in displayedPlayers"
            :key="player.id"
            class="flex items-center p-3 mb-2 rounded-lg transition-colors"
            :class="{
              ' bg-mode-championship-container border border-mode-championship/40 border-mode-championship/40':
                !single && isSelected(player.id),
              'opacity-50 cursor-not-allowed': reasonOf(player),
              'cursor-pointer active:bg-surface-container-high active:bg-surface-container-low':
                !reasonOf(player),
            }"
            :aria-disabled="!!reasonOf(player)"
            :data-test="reasonOf(player) ? 'picker-player-disabled' : 'picker-player'"
            @click="pickPlayer(player)"
          >
            <PlayerAvatar
              :name="player.displayName"
              :player-id="player.id"
              shape="square"
              class="mr-3"
              :class="{ 'ring-2 ring-mode-championship': !single && isSelected(player.id) }"
            />
            <div class="flex-1 min-w-0">
              <div class="font-medium">{{ player.displayName }}</div>
              <div v-if="reasonOf(player)" class="text-sm text-warning truncate">
                {{ reasonOf(player) }}
              </div>
              <div v-else-if="player.subtitle" class="text-sm text-muted truncate">
                {{ player.subtitle }}
              </div>
            </div>
            <div v-if="!single && isSelected(player.id)" class="text-mode-championship">
              <i class="fas fa-check-circle text-xl" />
            </div>
            <div v-else-if="!single && !reasonOf(player)" class="text-muted">
              <i class="far fa-circle text-xl" />
            </div>
          </div>
        </div>

        <!-- Footer (multi-select only) -->
        <div v-if="!single" class="p-4 border-t border-outline-variant bg-background">
          <UButton :label="t('playerPickerDialog.done')" size="xl" block @click="close" />
        </div>
      </div>
    </template>
  </UModal>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { matchesSearch } from '@/utils/StringUtils'
import PlayerAvatar from '@/components/PlayerAvatar.vue'

interface Player {
  id: string
  displayName: string
  avatarUrl?: string
  shortName?: string
  subtitle?: string
}

interface Props {
  title?: string
  players?: Player[]
  selectedIds?: string[]
  single?: boolean
  searchFn?: (query: string) => Promise<Player[]>
  searchPlaceholder?: string
  emptyText?: string
  /** Players that cannot be picked, with the reason shown in place of their subtitle. */
  disabledReasons?: Record<string, string>
}

const { t } = useI18n()

const props = withDefaults(defineProps<Props>(), {
  players: () => [],
  selectedIds: () => [],
  single: false,
})

const title = computed(() => props.title ?? t('playerPickerDialog.defaultTitle'))

const emit = defineEmits<{
  'update:selectedIds': [ids: string[]]
  select: [player: Player]
  close: []
}>()

const visible = defineModel<boolean>('visible')
const searchQuery = ref('')
const liveResults = ref<Player[]>([])
const searching = ref(false)

const filteredPlayers = computed(() => {
  const query = searchQuery.value.trim()
  if (!query) return props.players
  return props.players.filter((p) => matchesSearch(p.displayName, query))
})

const displayedPlayers = computed(() =>
  props.searchFn ? liveResults.value : filteredPlayers.value,
)

let debounceTimer: ReturnType<typeof setTimeout> | null = null

watch(searchQuery, (q) => {
  if (!props.searchFn) return
  if (debounceTimer) clearTimeout(debounceTimer)
  const query = q.trim()
  if (!query) {
    liveResults.value = []
    return
  }
  searching.value = true
  debounceTimer = setTimeout(async () => {
    try {
      liveResults.value = await props.searchFn!(query)
    } finally {
      searching.value = false
    }
  }, 300)
})

function isSelected(id: string) {
  return props.selectedIds.includes(id)
}

const reasonOf = (player: Player) => props.disabledReasons?.[player.id]

function pickPlayer(player: Player) {
  if (reasonOf(player)) return
  if (props.single) {
    emit('select', player)
    close()
    return
  }
  const newIds = [...props.selectedIds]
  const index = newIds.indexOf(player.id)
  if (index === -1) newIds.push(player.id)
  else newIds.splice(index, 1)
  emit('update:selectedIds', newIds)
}

function close() {
  visible.value = false
  emit('close')
}
</script>

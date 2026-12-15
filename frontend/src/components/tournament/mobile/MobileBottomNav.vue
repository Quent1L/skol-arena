<template>
  <div
    class="fixed inset-x-4 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-50 mx-auto flex h-14 max-w-md items-stretch gap-2"
  >
    <nav class="relative flex min-w-0 flex-1 items-stretch rounded-full px-1.5">
      <LiquidGlass />
      <button
        v-for="tab in tabs"
        :key="tab.id"
        type="button"
        :aria-current="activeTab === tab.id ? 'page' : undefined"
        class="relative flex min-w-0 flex-auto flex-col items-center justify-center gap-0.5 rounded-full transition-colors duration-[120ms] ease-out"
        :class="activeTab === tab.id ? 'text-primary' : 'text-default'"
        @click="emit('navigate', tab.id)"
      >
        <UChip
          :show="!!tab.badge"
          :text="tab.badge"
          color="error"
          size="3xl"
          :data-test="`nav-badge-${tab.id}`"
        >
          <i :class="tab.icon" class="text-lg" aria-hidden="true" />
        </UChip>
        <span class="max-w-full truncate text-[11px] font-semibold tracking-tight">{{
          tab.label
        }}</span>
      </button>
    </nav>

    <button
      v-if="canCreateMatch"
      type="button"
      :aria-label="t('matchFormStepperMobile.titleNew')"
      class="flex shrink-0 items-center gap-1.5 rounded-full bg-primary-container px-3.5 text-sm font-semibold text-on-primary-container"
      @click="emit('create-match')"
    >
      <i class="fas fa-plus text-sm" aria-hidden="true" />
      {{ t('mobileBottomNav.match') }}
    </button>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import LiquidGlass from '@/components/ui/LiquidGlass.vue'
import { registerBottomNav } from '@/composables/ui/useBottomNav'

const { t } = useI18n()
registerBottomNav()

interface NavTab {
  id: string
  label: string
  icon: string
  badge?: number
}

const props = defineProps<{
  activeTab: string
  tournamentMode: string
  isAuthenticated: boolean
  canCreateMatch?: boolean
  /** Round robin or Swiss: a Rounds tab follows the standings. */
  hasRounds?: boolean
  /** Challenge invitations awaiting the viewer's answer, shown on the Matches tab. */
  matchesBadge?: number
}>()

const emit = defineEmits<{
  navigate: [tab: string]
  'create-match': []
}>()

const tabs = computed<NavTab[]>(() =>
  baseTabs.value.map((tab) => (tab.id === 'matches' ? { ...tab, badge: props.matchesBadge } : tab)),
)

const baseTabs = computed<NavTab[]>(() => {
  if (props.tournamentMode === 'ranked') {
    return [
      { id: 'infos', label: t('mobileBottomNav.info'), icon: 'fas fa-info-circle' },
      { id: 'standings', label: t('mobileBottomNav.standings'), icon: 'fas fa-trophy' },
      { id: 'matches', label: t('mobileBottomNav.matches'), icon: 'fas fa-gamepad' },
      { id: 'stats', label: t('mobileBottomNav.stats'), icon: 'fas fa-chart-pie' },
    ]
  }

  if (props.tournamentMode === 'bracket') {
    return [
      { id: 'infos', label: t('mobileBottomNav.info'), icon: 'fas fa-info-circle' },
      { id: 'bracket', label: t('mobileBottomNav.bracket'), icon: 'fas fa-sitemap' },
      { id: 'matches', label: t('mobileBottomNav.matches'), icon: 'fas fa-gamepad' },
      { id: 'stats', label: t('mobileBottomNav.stats'), icon: 'fas fa-chart-pie' },
    ]
  }

  return [
    { id: 'infos', label: t('mobileBottomNav.info'), icon: 'fas fa-info-circle' },
    { id: 'standings', label: t('mobileBottomNav.standings'), icon: 'fas fa-trophy' },
    ...(props.hasRounds
      ? [{ id: 'rounds', label: t('mobileBottomNav.rounds'), icon: 'fas fa-list-ol' }]
      : []),
    { id: 'matches', label: t('mobileBottomNav.matches'), icon: 'fas fa-gamepad' },
    { id: 'stats', label: t('mobileBottomNav.stats'), icon: 'fas fa-chart-pie' },
  ]
})
</script>

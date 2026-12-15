<template>
  <div
    class="flex h-full w-full flex-col justify-center gap-0.5 overflow-hidden rounded-2xl border border-outline-variant px-2.5 py-1.5 outline-none transition-colors duration-150 focus-visible:border-primary"
    :class="
      isClickable
        ? 'cursor-pointer bg-surface-container-low hover:bg-surface-container'
        : 'bg-surface-dim'
    "
    :role="isClickable ? 'link' : undefined"
    :tabindex="isClickable ? 0 : undefined"
    @click="open"
    @keydown.enter="open"
  >
    <div class="flex items-center gap-1.5 px-1 text-xs font-semibold">
      <span class="size-1.5 shrink-0 rounded-full" :class="statusDotClass(match.status)" />
      <span class="truncate" :class="statusTextClass(match.status)">
        {{ statusLabel(match.status) }}
      </span>
    </div>

    <!-- One row per side, as on the match cards: it reads like a scoreboard. -->
    <div
      v-for="(side, index) in [sideA, sideB]"
      :key="index"
      class="flex h-[30px] items-center gap-2 px-1"
    >
      <template v-if="side">
        <PlayerAvatar
          :name="getEntryName(side.entryId)"
          :player-id="getEntryPlayerId(side.entryId)"
          size="xs"
        />
        <span
          class="min-w-0 flex-1 truncate text-sm"
          :class="
            isWinner(match, side) === false
              ? 'font-medium text-muted'
              : 'font-semibold text-highlighted'
          "
        >
          {{ getEntryName(side.entryId) }}
        </span>
        <i
          v-if="isWinner(match, side)"
          class="fa fa-trophy shrink-0 text-xs text-gold"
          role="img"
          :aria-label="t('matchCard.winner')"
        />
        <span
          v-if="match.tournament?.scoreEnabled"
          class="min-w-5 shrink-0 text-right font-headline text-base font-semibold tabular-nums"
          :class="isWinner(match, side) === false ? 'text-muted' : 'text-highlighted'"
        >
          {{ match.status === 'scheduled' ? '–' : (side.score ?? '–') }}
        </span>
      </template>
      <template v-else>
        <span
          class="flex size-6 shrink-0 items-center justify-center rounded-md border border-dashed border-outline-variant text-[10px] text-muted"
        >
          <i class="fa fa-user" aria-hidden="true" />
        </span>
        <span class="truncate text-sm text-muted">{{ t('bracketMatchCard.toBeDecided') }}</span>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useMatchStatus } from '@/composables/match/match-status-style'
import type { ClientMatchModel, MatchSideModel, ClientBracketSeed } from '@skol-arena/shared'
import PlayerAvatar from '@/components/PlayerAvatar.vue'

interface Props {
  match: ClientMatchModel
  roundName: string
  bracketType: 'winners' | 'losers' | 'bronze'
  isFinal?: boolean
  /** Only the entry of each seed is read: anything that names entries will do. */
  seeds: Pick<ClientBracketSeed, 'entryId' | 'entry'>[]
}

const props = defineProps<Props>()
const emit = defineEmits<{ click: [matchId: string] }>()

const { t } = useI18n()
const { statusLabel, statusDotClass, statusTextClass } = useMatchStatus()

const isClickable = computed(() => (props.match.sides?.length ?? 0) >= 2)

const sideA = computed(() => props.match.sides?.find((s) => s.position === 1) ?? null)
const sideB = computed(() => props.match.sides?.find((s) => s.position === 2) ?? null)

function getEntryName(entryId: string): string {
  const seed = props.seeds.find((s) => s.entryId === entryId)
  if (!seed?.entry) return t('bracketMatchCard.unknown')

  if (seed.entry.entryType === 'TEAM' && seed.entry.team) {
    return seed.entry.team.name
  }

  if (seed.entry.entryType === 'PLAYER' && seed.entry.players?.length > 0) {
    // A first name reads as a person; the three-letter code read as a ticker.
    const player = seed.entry.players[0].player
    return player.displayName?.trim().split(/\s+/)[0] || player.shortName
  }

  return t('bracketMatchCard.unknown')
}

function open() {
  if (isClickable.value) emit('click', props.match.id)
}

/** A team has no avatar of its own: only a single-player entry resolves to one. */
function getEntryPlayerId(entryId: string): string | null {
  const entry = props.seeds.find((s) => s.entryId === entryId)?.entry
  if (entry?.entryType !== 'PLAYER') return null
  return entry.players[0]?.playerId ?? null
}

function isWinner(match: ClientMatchModel, side: MatchSideModel | null): boolean | null {
  if (!side) return null
  if (match.status !== 'confirmed' && match.status !== 'finalized' && match.status !== 'reported')
    return null
  if (match.winnerSide != null) {
    return match.winnerSide === (side.position === 1 ? 'A' : 'B')
  }
  return null
}
</script>

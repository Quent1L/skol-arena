<template>
  <section v-if="matches.length > 0" class="space-y-3" aria-live="polite">
    <SectionHeader
      icon="fa fa-hourglass-half"
      :title="t('awaitingResponse.title')"
      :count="total"
    />

    <ul
      class="divide-y divide-slate-700/30 overflow-hidden rounded-xl border border-slate-700/30 bg-slate-800"
    >
      <li v-for="match in matches" :key="match.id" class="flex items-center gap-3 px-4 py-3">
        <RouterLink
          :to="`/matches/${match.id}`"
          class="min-w-0 flex-1 rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <p class="truncate text-base font-semibold text-white">
            <template v-for="(side, index) in match.sides" :key="side.position">
              <span v-if="index > 0" class="px-1.5 text-muted">–</span>
              <span :class="side.isWinner ? 'text-white' : 'text-slate-300'">{{
                sideNames(side)
              }}</span>
              <span
                v-if="match.tournament.scoreEnabled && side.score !== null"
                class="ml-1.5 tabular-nums"
                >{{ side.score }}</span
              >
            </template>
          </p>
          <!-- Time first: on a phone the tournament name is what truncates. -->
          <p class="mt-0.5 truncate text-sm text-muted">
            {{ playedAgo(match.playedAt) }} · {{ match.tournament.name }}
          </p>
        </RouterLink>

        <UButton
          :label="t('matchConfirmation.acceptBtn')"
          icon="i-fa7-solid:check"
          variant="soft"
          size="lg"
          class="min-h-11 shrink-0"
          :loading="acceptingId === match.id"
          :disabled="acceptingId !== null && acceptingId !== match.id"
          @click="accept(match)"
        />
      </li>
    </ul>
  </section>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { formatDistanceToNowStrict } from 'date-fns'
import type { ClientMatchCard, MatchCardSide } from '@skol-arena/shared'
import SectionHeader from '@/components/ui/SectionHeader.vue'
import { useMatchService } from '@/composables/match/match.service'
import { useConfirmDialog } from '@/composables/useConfirmDialog'
import { dateFnsLocaleFor } from '@/utils/DateFnsLocale'

const PAGE_SIZE = 5

const { t, locale } = useI18n()
const { listMatches, respondToMatch } = useMatchService()
const confirm = useConfirmDialog()

const matches = ref<ClientMatchCard[]>([])
const total = ref(0)
const acceptingId = ref<string | null>(null)

// First names rather than the three-letter short names: a player recognises a person, not a code.
const firstName = (displayName: string) => displayName.trim().split(/\s+/)[0]
const sideNames = (side: MatchCardSide) =>
  side.players.map((p) => firstName(p.displayName)).join(' & ')

const playedAgo = (date: Date) =>
  formatDistanceToNowStrict(date, { addSuffix: true, locale: dateFnsLocaleFor(locale.value) })

async function load() {
  try {
    const page = await listMatches({ awaitingMe: 'true', limit: PAGE_SIZE })
    matches.value = page.data
    total.value = page.total
  } catch {
    // The strip is a shortcut, not the page: the home stays usable without it and the
    // same matches remain reachable from their tournament.
    matches.value = []
  }
}

async function accept(match: ClientMatchCard) {
  const ok = await confirm({
    title: t('matchConfirmation.dialogAcceptTitle'),
    message: t('matchConfirmation.confirmationIrreversible'),
    confirmLabel: t('matchConfirmation.confirmAcceptanceBtn'),
  })
  if (!ok) return

  acceptingId.value = match.id
  try {
    await respondToMatch(match.id, { type: 'agree' })
    // Reloaded rather than spliced, so a match beyond the first page moves up into view.
    await load()
  } catch {
    // respondToMatch already toasted the failure; the row stays so the player can retry.
  } finally {
    acceptingId.value = null
  }
}

onMounted(load)
</script>

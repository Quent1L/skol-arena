<template>
  <div
    class="group relative flex cursor-pointer flex-col overflow-hidden rounded-xl border border-slate-700/10 bg-slate-800 transition-all duration-300 hover:bg-slate-700"
    data-test="challenge-card"
    @click="open"
  >
    <div class="relative z-10 flex flex-1 flex-col px-3 pt-2.5 pb-2">
      <div class="mb-2 flex items-center justify-between gap-2">
        <span class="font-label text-xs text-muted">
          <i class="fa-solid fa-khanda text-orange-400"></i>
          {{
            t('challengeCard.header', {
              format: formatLabel(challenge.format),
              stake: challenge.stake,
            })
          }}
        </span>
        <UBadge v-if="challenge.status === 'pending'" color="warning" variant="subtle" size="sm">
          {{ t('challengeCard.pendingBadge') }}
        </UBadge>
      </div>

      <div class="flex flex-1 items-center justify-center gap-2 pt-3">
        <ChallengeSideColumn :challenge="challenge" side="A" />
        <div class="font-headline flex shrink-0 items-center text-2xl tracking-tighter">
          {{ t('matchCard.vs') }}
        </div>
        <ChallengeSideColumn :challenge="challenge" side="B" />
      </div>

      <slot name="actions" />

      <div class="mt-auto flex items-center justify-between border-t border-slate-700/10 pt-2">
        <div class="flex items-center gap-1.5">
          <span class="flex h-1.5 w-1.5 shrink-0 rounded-full" :class="dotClass"></span>
          <span class="font-label text-xs text-muted" data-test="challenge-footer">{{
            footer
          }}</span>
        </div>
        <i class="fa fa-chevron-right text-xs leading-none text-muted"></i>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import type { ClientChallenge } from '@skol-arena/shared/types/index'
import { answeredCount, formatLabel, timeLeft } from '@/utils/challenge-display'
import ChallengeSideColumn from './ChallengeSideColumn.vue'

const props = defineProps<{ challenge: ClientChallenge }>()

const { t, locale } = useI18n()
const router = useRouter()

function open() {
  router.push({
    name: 'challenge-detail',
    params: { id: props.challenge.tournamentId, challengeId: props.challenge.id },
  })
}

const score = computed(() => `${props.challenge.winsA}-${props.challenge.winsB}`)

const footer = computed(() => {
  const c = props.challenge
  switch (c.status) {
    case 'pending': {
      const left = timeLeft(c.respondBy)
      return t('challengeCard.footer.pending', {
        answered: answeredCount(c),
        total: c.participants.length,
        left: t(`challengeCard.left.${left.unit}`, { n: left.count }),
      })
    }
    case 'active': {
      // Past the deadline a series stays open only while a match played in time awaits its result.
      if (c.deadline && new Date(c.deadline).getTime() <= Date.now()) {
        return t('challengeCard.footer.awaitingResult', { score: score.value })
      }
      const left = timeLeft(c.deadline)
      return t('challengeCard.footer.active', {
        score: score.value,
        left: t(`challengeCard.left.${left.unit}`, { n: left.count }),
      })
    }
    case 'completed':
      return t('challengeCard.footer.completed', {
        score: score.value,
        date: c.decidedAt
          ? new Date(c.decidedAt).toLocaleDateString(locale.value, {
              day: 'numeric',
              month: 'short',
            })
          : '',
      })
    case 'expired':
      return t('challengeCard.footer.expired', { score: score.value })
    default:
      return t(`challengeStatus.${c.status}`)
  }
})

const dotClass = computed(() => {
  switch (props.challenge.status) {
    case 'pending':
      return 'bg-amber-400'
    case 'active':
      return 'bg-emerald-400 animate-pulse'
    case 'completed':
      return 'bg-sky-400'
    default:
      return 'bg-slate-500'
  }
})
</script>

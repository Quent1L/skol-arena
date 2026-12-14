<template>
  <div class="p-2" style="--bracket-sticky-top: var(--app-header-h)">
    <BracketCanvas
      title="Demo: 32 teams"
      :rounds="rounds"
      :all-matches="matches"
      :seeds="seeds"
      :final-round-id="rounds.at(-1)?.id"
      bracket-type="winners"
    />
    <BracketCanvas
      title="Demo: losers bracket"
      :rounds="losers.rounds"
      :all-matches="losers.matches"
      :seeds="seeds"
      bracket-type="losers"
    />
  </div>
</template>

<script setup lang="ts">
// Development only (see the router): a bracket under way, with every state of a card.
import type {
  ClientBracketMatchWithMetadata,
  ClientBracketRound,
  ClientBracketSeed,
} from '@skol-arena/shared'
import BracketCanvas from '@/components/bracket/BracketCanvas.vue'

const TEAMS = 32
const ROUND_KEYS = ['ROUND_OF_32', 'ROUND_OF_16', 'QUARTER_FINALS', 'SEMI_FINALS', 'FINAL']
/** The second round is under way: one match per status, then scheduled ones. */
const SECOND_ROUND = ['finalized', 'disputed', 'reported', 'cancelled', 'pending_confirmation']

const seeds = Array.from({ length: TEAMS }, (_, i) => ({
  id: `seed-${i}`,
  entryId: `team-${i}`,
  seedNumber: i + 1,
  entry: {
    id: `team-${i}`,
    entryType: 'TEAM',
    team: { id: `team-${i}`, name: i === 0 ? 'The Unbeatable Friday Night Club' : `Team ${i + 1}` },
    players: [],
  },
})) as unknown as ClientBracketSeed[]

function buildRounds(counts: number[], type: 'winners' | 'losers', nameKey: (i: number) => string) {
  return counts.map((matchesCount, i) => ({
    id: `${type}-${i}`,
    roundNumber: i,
    roundName: nameKey(i),
    roundNameKey: nameKey(i),
    translationParams: { round: i + 1 },
    bracketType: type,
    matchesCount,
  })) as unknown as ClientBracketRound[]
}

function buildMatch(round: ClientBracketRound, k: number, status: string, scoreEnabled = true) {
  const step = 2 ** round.roundNumber
  const known = status !== 'unknown'
  const won = status === 'finalized' || status === 'reported'
  return {
    round,
    metadata: { matchNumber: k, isByeMatch: false },
    match: {
      id: `${round.id}-${k}`,
      status: known ? status : 'scheduled',
      winnerSide: won ? 'A' : null,
      tournament: { scoreEnabled },
      sides: known
        ? [
            { position: 1, entryId: `team-${2 * k * step}`, score: 10 },
            { position: 2, entryId: `team-${(2 * k + 1) * step}`, score: 7 },
          ]
        : [],
    },
  } as unknown as ClientBracketMatchWithMetadata
}

function buildMatches(rounds: ClientBracketRound[]) {
  return rounds.flatMap((round) =>
    Array.from({ length: round.matchesCount }, (_, k) => {
      if (round.roundNumber === 0) return buildMatch(round, k, 'finalized', k % 4 !== 3)
      if (round.roundNumber === 1) return buildMatch(round, k, SECOND_ROUND[k] ?? 'scheduled')
      return buildMatch(round, k, 'unknown')
    }),
  )
}

const rounds = buildRounds([16, 8, 4, 2, 1], 'winners', (i) => ROUND_KEYS[i]!)
const matches = buildMatches(rounds)
const losersRounds = buildRounds([4, 4, 2, 2, 1, 1], 'losers', () => 'LOSERS_ROUND')
const losers = { rounds: losersRounds, matches: buildMatches(losersRounds) }
</script>

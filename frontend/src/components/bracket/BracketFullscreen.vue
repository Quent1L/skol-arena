<template>
  <UModal
    v-model:open="open"
    fullscreen
    :title="title"
    :ui="{ content: 'bg-background', body: 'flex-1 overflow-hidden' }"
  >
    <template #body>
      <div ref="boxRef" class="flex size-full items-center justify-center overflow-hidden">
        <div
          class="relative shrink-0"
          :style="{ width: `${size.width * scale}px`, height: `${size.height * scale}px` }"
        >
          <div
            class="absolute top-0 left-0 origin-top-left"
            :style="{
              ...styleVars,
              width: `${size.width}px`,
              height: `${size.height}px`,
              transform: `scale(${scale})`,
            }"
            data-test="bracket-fullscreen"
          >
            <BracketColumns
              :rounds="rounds"
              :columns="columns"
              :seeds="seeds"
              :bracket-type="bracketType"
              :final-round-id="finalRoundId"
              @go-to-match="goToMatch"
            />
          </div>
        </div>
      </div>
    </template>
  </UModal>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useElementSize } from '@vueuse/core'
import type { ClientBracketSeed } from '@skol-arena/shared'
import BracketColumns from '@/components/bracket/BracketColumns.vue'
import {
  COL_W,
  fitScale,
  useBracketLayout,
  type BracketRoundWithMatches,
} from '@/composables/bracket/useBracketLayout'

/** The whole bracket at once, shrunk to fit the screen. */
const props = defineProps<{
  title: string
  rounds: BracketRoundWithMatches[]
  seeds: ClientBracketSeed[]
  bracketType: 'winners' | 'losers' | 'bronze'
  finalRoundId?: string
  styleVars: Record<string, string>
}>()
const open = defineModel<boolean>('open', { required: true })
const emit = defineEmits<{ goToMatch: [matchId: string] }>()

const boxRef = ref<HTMLElement | null>(null)
const { width: boxWidth, height: boxHeight } = useElementSize(boxRef)

const contentWidth = computed(() => props.rounds.length * COL_W)
const { columns, height } = useBracketLayout(() => props.rounds, 0, contentWidth)

const size = computed(() => ({ width: contentWidth.value, height: height.value }))
const scale = computed(() =>
  fitScale({ width: boxWidth.value, height: boxHeight.value }, size.value),
)

function goToMatch(matchId: string) {
  open.value = false
  emit('goToMatch', matchId)
}
</script>

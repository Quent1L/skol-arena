<template>
  <Teleport to="body">
    <div class="fixed inset-0 z-[500] flex items-center justify-center bg-background/90 px-4">
      <div
        class="w-full max-w-sm rounded-2xl border border-outline-variant bg-surface-container-low text-highlighted overflow-hidden"
      >
        <div class="flex flex-col items-center gap-4 py-8 px-6">
          <div class="text-xs font-semibold px-3 py-1 rounded-full bg-gold-container text-gold">
            {{ t('badgeRevealAnimation.newBadge') }}
          </div>

          <Transition name="badge-pop" appear>
            <div v-if="show" class="flex flex-col items-center gap-3">
              <div
                class="flex size-20 items-center justify-center rounded-2xl bg-gold-container text-gold"
              >
                <i :class="badge.icon || 'fa fa-medal'" class="text-3xl" aria-hidden="true" />
              </div>
              <div class="text-center font-headline text-2xl font-bold">{{ badge.label }}</div>
              <div class="text-center text-sm text-muted px-4">{{ badge.description }}</div>
            </div>
          </Transition>
        </div>

        <div class="px-6 pb-6 min-h-17">
          <Transition name="fade-up">
            <button
              v-if="show"
              class="min-h-11 w-full rounded-full bg-primary-container text-sm font-semibold text-on-primary-container transition hover:bg-primary-container/75"
              @click="$emit('close')"
            >
              {{ t('badgeRevealAnimation.continue') }}
            </button>
          </Transition>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import type { BadgeAnimationResponse } from '@skol-arena/shared'
import { holdScreen } from '@/composables/useScreenTakeover'

const { t } = useI18n()

defineProps<{ badge: BadgeAnimationResponse }>()
defineEmits<{ (e: 'close'): void }>()

// A full-screen moment: secondary messages wait for it to close.
holdScreen()

const show = ref(false)
onMounted(() => {
  setTimeout(() => {
    show.value = true
  }, 150)
})
</script>

<style scoped>
.badge-pop-enter-active {
  animation: badge-in 0.45s cubic-bezier(0.22, 1, 0.36, 1);
}
@keyframes badge-in {
  from {
    opacity: 0;
    transform: translateY(10px) scale(0.9);
  }
}

.fade-up-enter-active {
  transition:
    opacity 0.4s,
    transform 0.4s;
}
.fade-up-enter-from {
  opacity: 0;
  transform: translateY(8px);
}
</style>

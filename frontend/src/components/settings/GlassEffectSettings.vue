<template>
  <div class="space-y-4">
    <div class="flex items-center justify-between gap-4">
      <div>
        <p class="font-medium">{{ t('settings.appearance.glass') }}</p>
        <p class="text-sm opacity-70">{{ t('settings.appearance.glassDesc') }}</p>
      </div>
      <USwitch
        v-model="enabled"
        size="lg"
        :aria-label="t('settings.appearance.glass')"
        data-testid="glass-switch"
      />
    </div>

    <div v-if="enabled" class="space-y-3">
      <div class="flex items-center justify-between gap-4">
        <p class="font-medium">{{ t('settings.appearance.glassTransparency') }}</p>
        <span class="font-mono text-sm text-muted">{{ transparency }}%</span>
      </div>
      <USlider
        v-model="transparency"
        :min="GLASS_TRANSPARENCY.min"
        :max="GLASS_TRANSPARENCY.max"
        :step="GLASS_TRANSPARENCY.step"
        :aria-label="t('settings.appearance.glassTransparency')"
        data-testid="glass-transparency"
      />
    </div>

    <!-- The bottom nav is not on this page: shows the result over the app's own colours. -->
    <div class="relative flex h-20 items-center overflow-hidden rounded-lg px-4" aria-hidden="true">
      <div class="absolute inset-0 flex">
        <span class="flex-1 bg-primary" />
        <span class="flex-1 bg-match-win" />
        <span class="flex-1 bg-gold" />
        <span class="flex-1 bg-match-loss" />
      </div>
      <div class="relative flex h-14 flex-1 items-center justify-center rounded-full">
        <LiquidGlass />
        <span class="relative text-sm font-semibold">{{
          t('settings.appearance.glassPreview')
        }}</span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import LiquidGlass from '@/components/ui/LiquidGlass.vue'
import { GLASS_TRANSPARENCY, useGlassEffect } from '@/composables/ui/useGlassEffect'

const { t } = useI18n()
const { enabled, transparency } = useGlassEffect()
</script>

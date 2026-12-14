<template>
  <div class="space-y-4">
    <div class="flex items-center justify-between gap-4">
      <div>
        <p class="font-medium">{{ t('settings.appearance.transparency') }}</p>
        <p class="text-sm opacity-70">{{ t('settings.appearance.transparencyDesc') }}</p>
      </div>
      <USwitch
        v-model="enabled"
        size="lg"
        :aria-label="t('settings.appearance.transparency')"
        data-testid="transparency-switch"
      />
    </div>

    <div v-if="enabled" class="flex items-center gap-4">
      <USlider
        v-model="transparency"
        :min="GLASS_TRANSPARENCY.min"
        :max="GLASS_TRANSPARENCY.max"
        :step="GLASS_TRANSPARENCY.step"
        :aria-label="t('settings.appearance.transparencyLevel')"
        data-testid="transparency-level"
      />
      <span class="font-mono text-sm text-muted">{{ transparency }}%</span>
    </div>

    <div v-if="enabled && lensSupported" class="flex items-center justify-between gap-4">
      <div>
        <p class="font-medium">{{ t('settings.appearance.lens') }}</p>
        <p class="text-sm opacity-70">{{ t('settings.appearance.lensDesc') }}</p>
      </div>
      <USwitch
        v-model="lens"
        size="lg"
        :aria-label="t('settings.appearance.lens')"
        data-testid="lens-switch"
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
        <span class="relative text-sm font-semibold">{{ t('settings.appearance.preview') }}</span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import LiquidGlass from '@/components/ui/LiquidGlass.vue'
import { canRefract, GLASS_TRANSPARENCY, useGlassEffect } from '@/composables/ui/useGlassEffect'

const { t } = useI18n()
const { enabled, lens, transparency } = useGlassEffect()
const lensSupported = canRefract()
</script>

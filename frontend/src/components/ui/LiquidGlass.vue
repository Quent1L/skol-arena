<template>
  <!-- Background layer of a floating pill: first child of a positioned parent, whose other
       children are positioned too so they paint above it. -->
  <div
    class="liquid-glass pointer-events-none absolute inset-0 rounded-[inherit]"
    :style="{ '--glass-user-opacity': `${opacity}%` }"
    aria-hidden="true"
  >
    <div v-if="enabled" class="liquid-glass-backdrop absolute rounded-[inherit]" />
    <div class="liquid-glass-tint absolute inset-0 rounded-[inherit]" />
  </div>
</template>

<script setup lang="ts">
import { useGlassEffect } from '@/composables/ui/useGlassEffect'

const { enabled, opacity } = useGlassEffect()
</script>

<style scoped>
.liquid-glass-backdrop {
  /* Colours pushed up so they still come through the smoked tint. No SVG filter here: it is
     redrawn on every scrolled frame, which stutters on a phone in power saving mode. Nor a
     wider blur: at 8px, phones flicker in the middle of the bar on the slightest scroll. */
  /* A blur only reads the pixels under its own box and mirrors them at the edge: whatever scrolls
     in would light up at once. So the box overflows above and below, and is cut back. */
  inset: calc(-1 * var(--glass-bleed, 6px)) 0;
  clip-path: inset(var(--glass-bleed, 6px) 0 round 9999px);
  backdrop-filter: blur(3px) saturate(1.6) brightness(1.1);
}

.liquid-glass-tint {
  background: color-mix(
    in srgb,
    #080a10 var(--glass-opacity, var(--glass-user-opacity)),
    transparent
  );
  /* Light caught by the rim, brighter at the top, then the lift off the page. */
  box-shadow:
    inset 0 0 0 1px rgb(255 255 255 / 0.16),
    inset 0 1.5px 1px rgb(255 255 255 / 0.34),
    inset 0 -1px 1px rgb(255 255 255 / 0.14),
    inset 0 0 10px rgb(255 255 255 / 0.07),
    0 8px 24px rgb(0 0 0 / 0.4);
}

@media (prefers-reduced-transparency: reduce) {
  .liquid-glass {
    --glass-opacity: 100%;
  }

  /* Nothing shows through, so nothing is worth filtering. */
  .liquid-glass-backdrop {
    display: none;
  }
}
</style>

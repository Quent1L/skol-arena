<template>
  <!-- Background layer of a floating pill: first child of a positioned parent, whose other
       children are positioned too so they paint above it. -->
  <div
    ref="rootRef"
    class="liquid-glass pointer-events-none absolute inset-0 rounded-[inherit]"
    :style="{ '--glass-user-opacity': `${opacity}%` }"
    aria-hidden="true"
  >
    <svg v-if="refracts" class="absolute size-0">
      <filter
        :id="filterId"
        filterUnits="userSpaceOnUse"
        color-interpolation-filters="sRGB"
        x="0"
        y="0"
        :width="lensMaps.width"
        :height="lensMaps.height"
      >
        <feImage
          :href="lensMaps.shift"
          x="0"
          y="0"
          :width="lensMaps.width"
          :height="lensMaps.height"
          preserveAspectRatio="none"
          result="shift"
        />
        <feImage
          :href="lensMaps.core"
          x="0"
          y="0"
          :width="lensMaps.width"
          :height="lensMaps.height"
          preserveAspectRatio="none"
          result="core"
        />
        <feGaussianBlur in="SourceGraphic" :stdDeviation="RIM_BLUR" result="clear" />
        <feDisplacementMap
          in="clear"
          in2="shift"
          :scale="2 * REFRACTION"
          xChannelSelector="R"
          yChannelSelector="B"
          result="rim"
        />
        <feGaussianBlur in="SourceGraphic" :stdDeviation="CORE_BLUR" result="soft" />
        <feComposite in="soft" in2="core" operator="in" result="centre" />
        <feMerge result="bent">
          <feMergeNode in="rim" />
          <feMergeNode in="centre" />
        </feMerge>
        <!-- Cuts the bleed off. Not a `clip-path`: Chromium squares its corners on a backdrop
             filter sitting in a rounded, clipped parent such as a card. -->
        <feComposite in="bent" in2="shift" operator="in" />
      </filter>
    </svg>
    <div
      v-if="enabled"
      class="liquid-glass-backdrop absolute inset-0 rounded-[inherit]"
      :style="backdropStyle"
    />
    <div class="liquid-glass-tint absolute inset-0 rounded-[inherit]" />
  </div>
</template>

<script setup lang="ts">
import { computed, ref, useId } from 'vue'
import { useElementSize } from '@vueuse/core'
import { canRefract, useGlassEffect } from '@/composables/ui/useGlassEffect'

/** How far outside the glass, in px, its very edge looks. Looking inwards instead would show
    the same content twice and make it flash as it scrolls by. */
const REFRACTION = 12
/** Width of the bent rim, in px. */
const RIM = 9
/** Blurs, in px: light on the rim so the bend shows, wide behind the labels. */
const RIM_BLUR = 2
const CORE_BLUR = 8
/** How far, in px, the filtered area overflows the glass before being cut to it: a filter
    has no pixels past its own box, so the rim would have nothing to bend. */
const BLEED = 28

const rootRef = ref<HTMLElement | null>(null)
const { width, height } = useElementSize(rootRef, undefined, { box: 'border-box' })
const filterId = `liquid-glass-${useId()}`

const toDataUri = (width: number, height: number, content: string) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${content}</svg>`,
  )}`

// `shift`: red drives the horizontal shift and blue the vertical one, mid-grey meaning none;
// it grows towards the rim, around a neutral middle, and is transparent off the glass. `core`: that same middle, as a mask.
const lensMaps = computed(() => {
  const [w, h] = [width.value, height.value]
  const [fullWidth, fullHeight] = [w + 2 * BLEED, h + 2 * BLEED]
  const glass = `x="${BLEED}" y="${BLEED}" width="${w}" height="${h}" rx="${h / 2}"`
  const middle = (fill: string) =>
    `<rect x="${BLEED + RIM}" y="${BLEED + RIM}" width="${w - 2 * RIM}" height="${h - 2 * RIM}" rx="${h / 2 - RIM}" fill="${fill}" style="filter:blur(${RIM / 2}px)"/>`
  // Sideways only in the round ends: along the straight edges, a lens bends straight up or down.
  const cap = Math.min(0.5, h / 2 / w)
  const shift = `
    <linearGradient id="x"><stop stop-color="#000"/><stop offset="${cap}" stop-color="#800000"/><stop offset="${1 - cap}" stop-color="#800000"/><stop offset="1" stop-color="#f00"/></linearGradient>
    <linearGradient id="y" x2="0" y2="1"><stop stop-color="#000"/><stop offset="1" stop-color="#00f"/></linearGradient>
    <rect ${glass} fill="url(#x)"/>
    <rect ${glass} fill="url(#y)" style="mix-blend-mode:screen"/>
    ${middle('#808080')}`
  return {
    width: fullWidth,
    height: fullHeight,
    shift: toDataUri(fullWidth, fullHeight, shift),
    core: toDataUri(fullWidth, fullHeight, middle('#fff')),
  }
})

const { enabled, lens, opacity } = useGlassEffect()

// Without the lens, the plain blur of the stylesheet applies. A browser that cannot run the
// SVG filter would drop the whole `backdrop-filter`, blur included.
const supported = canRefract()
const refracts = computed(
  () => enabled.value && lens.value && supported && width.value > 2 * RIM && height.value > 2 * RIM,
)

const backdropStyle = computed(() =>
  refracts.value
    ? {
        inset: `-${BLEED}px`,
        borderRadius: 0,
        backdropFilter: `url(#${filterId}) var(--glass-light)`,
      }
    : undefined,
)
</script>

<style scoped>
.liquid-glass-backdrop {
  /* Colours pushed up so they still come through the smoked tint. */
  --glass-light: saturate(1.6) brightness(1.1);

  backdrop-filter: blur(8px) var(--glass-light);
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

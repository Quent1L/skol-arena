<template>
  <!-- Background layer of a floating pill: first child of a positioned parent, whose other
       children are positioned too so they paint above it. -->
  <div
    ref="rootRef"
    class="liquid-glass pointer-events-none absolute inset-0 rounded-[inherit]"
    :style="refraction"
    aria-hidden="true"
  >
    <svg v-if="refraction" class="absolute size-0">
      <filter
        :id="filterId"
        filterUnits="userSpaceOnUse"
        color-interpolation-filters="sRGB"
        x="0"
        y="0"
        :width="width"
        :height="height"
      >
        <feImage
          :href="displacementMap"
          x="0"
          y="0"
          :width="width"
          :height="height"
          preserveAspectRatio="none"
          result="map"
        />
        <feDisplacementMap
          in="SourceGraphic"
          in2="map"
          :scale="REFRACTION"
          xChannelSelector="R"
          yChannelSelector="B"
        />
      </filter>
    </svg>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, useId } from 'vue'
import { useElementSize } from '@vueuse/core'

/** How far, in px, the rim bends what is behind it. */
const REFRACTION = 56
/** Width of the bent rim; the middle stays undistorted so the labels remain readable. */
const RIM = 9

const rootRef = ref<HTMLElement | null>(null)
const { width, height } = useElementSize(rootRef, undefined, { box: 'border-box' })
const filterId = `liquid-glass-${useId()}`

// Only Chromium runs an SVG filter on a backdrop. The others drop the whole
// `backdrop-filter`, blur included, so they keep the plain one from the stylesheet.
const canRefract = 'userAgentData' in navigator

// Red drives the horizontal shift and blue the vertical one, mid-grey meaning none:
// the shift grows towards the rim, around a neutral middle.
const displacementMap = computed(() => {
  const [w, h] = [width.value, height.value]
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">
    <linearGradient id="x"><stop stop-color="#f00"/><stop offset="1" stop-color="#000"/></linearGradient>
    <linearGradient id="y" x2="0" y2="1"><stop stop-color="#00f"/><stop offset="1" stop-color="#000"/></linearGradient>
    <rect width="${w}" height="${h}" fill="url(#x)"/>
    <rect width="${w}" height="${h}" fill="url(#y)" style="mix-blend-mode:screen"/>
    <rect x="${RIM}" y="${RIM}" width="${w - 2 * RIM}" height="${h - 2 * RIM}" rx="${h / 2 - RIM}" fill="#808080" style="filter:blur(${RIM / 2}px)"/>
  </svg>`
  return `data:image/svg+xml,${encodeURIComponent(svg)}`
})

const refraction = computed(() =>
  canRefract && width.value > 2 * RIM && height.value > 2 * RIM
    ? { backdropFilter: `url(#${filterId}) blur(3px) var(--glass-light)` }
    : undefined,
)
</script>

<style scoped>
.liquid-glass {
  /* Smoked: a near-black tint, over colours pushed up so they still come through it. */
  --glass-light: saturate(2.2) brightness(1.5);

  background: color-mix(in srgb, #080a10 var(--glass-opacity, 62%), transparent);
  backdrop-filter: blur(6px) var(--glass-light);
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
}
</style>

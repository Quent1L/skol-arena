<!--
  Slide-to-confirm: the inline replacement for a button + confirmation modal on actions a
  player cannot take back. Adapted from Vue Bits' SlideCommit (https://vue-bits.dev/micro/slide-commit):
  fills its container, takes Nuxt UI colors, Font Awesome icons and i18n labels.
-->
<script setup lang="ts">
import { animate, motionValue, useReducedMotion } from 'motion-v'
import { computed, onMounted, onUnmounted, ref, watchPostEffect, type CSSProperties } from 'vue'
import { useI18n } from 'vue-i18n'
import { useElementSize } from '@vueuse/core'

export type SlideConfirmPhase = 'idle' | 'pending' | 'done' | 'error'

interface SlideConfirmProps {
  label: string
  doneLabel?: string
  errorLabel?: string
  /** Runs on commit. A returned promise shows a spinner; a rejection shakes and resets. */
  onConfirm?: () => void | Promise<unknown>
  color?: 'primary' | 'warning' | 'error' | 'success'
  height?: number
  holdMs?: number
  disabled?: boolean
}

type Sample = [number, number]
type Grip = { id: number; grab: number | null; moved: boolean; hist: Sample[] }
type MoveEvent = { pointerId: number; clientX: number; timeStamp: number }
type UpEvent = { pointerId: number }

const PAD = 4
const FALLBACK_WIDTH = 280
const SQUASH_MAX = 0.08
const SQUASH_DIV = 110
const SWELL = 1.03
const MIN_PENDING = 300
const STIFFNESS = 580
const MASS = 0.9
const RETURN_BOUNCE = 0.38
const LANDING_DIP = 0.026
const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1]
const SHAKE = [0, -5, 5, -3, 3, -1, 0]
const LABEL_BASE =
  'pointer-events-none absolute inset-0 flex items-center justify-center gap-2 whitespace-nowrap font-semibold leading-none [font-size:var(--sc-font)]'
// Amber and green are light: dark ink reads better on them than white.
const ON_COLOR: Record<NonNullable<SlideConfirmProps['color']>, string> = {
  primary: '#ffffff',
  error: '#ffffff',
  warning: 'var(--ui-bg)',
  success: 'var(--ui-bg)',
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))
const velocityOf = (hist: Sample[]) => {
  if (hist.length < 2) return 0
  const [t0, x0] = hist[0]!
  const [t1, x1] = hist[hist.length - 1]!
  return ((x1 - x0) / Math.max(1, t1 - t0)) * 1000
}
const finePointer = () =>
  typeof window !== 'undefined' &&
  !!window.matchMedia?.('(hover: hover) and (pointer: fine)').matches

const props = withDefaults(defineProps<SlideConfirmProps>(), {
  doneLabel: undefined,
  errorLabel: undefined,
  onConfirm: undefined,
  color: 'primary',
  height: 44,
  holdMs: 1500,
  disabled: false,
})

const emit = defineEmits<{ done: []; error: [reason: unknown] }>()

const { t } = useI18n()
const reduce = useReducedMotion()
const phase = ref<SlideConfirmPhase>('idle')
const held = ref(false)
const hot = ref(false)

const rootRef = ref<HTMLDivElement | null>(null)
const trackRef = ref<HTMLDivElement | null>(null)
const capsuleRef = ref<HTMLDivElement | null>(null)
const contentRef = ref<HTMLDivElement | null>(null)
const sayRef = ref<HTMLSpanElement | null>(null)
const arrowRef = ref<HTMLSpanElement | null>(null)
const spinRef = ref<HTMLSpanElement | null>(null)
let grip: Grip | null = null
let timer: ReturnType<typeof setTimeout> | undefined
let homeTimer: ReturnType<typeof setTimeout> | undefined
let run = 0
let unwatch: (() => void) | null = null
let lastPercent = 0
const offs: (() => void)[] = []

const { width: measured } = useElementSize(rootRef)
const width = computed(() => measured.value || FALLBACK_WIDTH)
const doneText = computed(() => props.doneLabel ?? t('slideConfirm.done'))
const errorText = computed(() => props.errorLabel ?? t('slideConfirm.error'))

const gripSize = computed(() => props.height - PAD * 2)
const inner = computed(() => width.value - PAD * 2)
const travel = computed(() => Math.max(1, inner.value - gripSize.value))
const corner = computed(() => props.height / 2)
const gripR = computed(() => Math.max(0, corner.value - PAD))
const critical = 2 * Math.sqrt(STIFFNESS * MASS)
const commitSpring = () => ({
  type: 'spring' as const,
  stiffness: STIFFNESS,
  damping: critical,
  mass: MASS,
})
const homeSpring = () => ({ ...commitSpring(), damping: critical * (1 - RETURN_BOUNCE) })

const x = motionValue(0)
const anchor = motionValue(0)
const shown = motionValue(1)
const spin = motionValue(0)
const pulse = motionValue(1)
const shake = motionValue(0)

function paintCapsule(v: number, edge: number) {
  const cap = capsuleRef.value
  if (!cap) return
  const swell = hot.value && !held.value && phase.value === 'idle' && !reduce.value ? SWELL : 1
  const q = 1 - Math.min(SQUASH_MAX, Math.max(0, -x.get()) / SQUASH_DIV)
  cap.style.clipPath = `inset(0 ${inner.value - edge}px 0 0 round ${gripR.value}px)`
  cap.style.transform = `scale(${q * swell}, ${swell / q})`
  cap.style.transformOrigin = `${v}px 50%`
  const percent = Math.round((v / travel.value) * 100)
  if (percent !== lastPercent) {
    lastPercent = percent
    cap.setAttribute('aria-valuenow', String(percent))
    cap.setAttribute('aria-valuetext', `${props.label}, ${percent}%`)
  }
}

// Every derived value is written by hand, so the drag never waits on a Vue render.
function paint() {
  const T = travel.value
  const v = clamp(x.get(), 0, T)
  const edge = v + gripSize.value + clamp(anchor.get() - v, 0, T)
  paintCapsule(v, edge)
  if (contentRef.value) {
    contentRef.value.style.transform = `translateX(${(v + edge) / 2 - inner.value / 2}px)`
  }
  if (sayRef.value) sayRef.value.style.opacity = String(clamp(1 - v / (T * 0.55), 0, 1))
  if (arrowRef.value) {
    arrowRef.value.style.opacity = String(shown.get() * clamp(1 - (v - T * 0.55) / (T * 0.4), 0, 1))
  }
  if (spinRef.value) spinRef.value.style.opacity = String(spin.get())
  if (trackRef.value) {
    trackRef.value.style.transform = `translateX(${shake.get()}px) scale(${pulse.get()})`
  }
}
watchPostEffect(paint)
onMounted(() => {
  ;[x, anchor, shown, spin, pulse, shake].forEach((mv) => offs.push(mv.on('change', paint)))
  paint()
})

onUnmounted(() => {
  clearTimeout(timer)
  clearTimeout(homeTimer)
  unwatch?.()
  offs.forEach((off) => off())
  ;[x, anchor, shown, spin, pulse, shake].forEach((mv) => mv.stop())
  run += 1
})

const local = (clientX: number) => {
  const rect = trackRef.value?.getBoundingClientRect()
  if (!rect) return 0
  return (clientX - rect.left) / (rect.width / width.value || 1)
}

function goHome(velocity: number) {
  if (reduce.value) animate(x, 0, { duration: 0.2, ease: EASE_OUT })
  else animate(x, 0, { ...homeSpring(), velocity: Math.min(0, velocity) })
}

function settle() {
  phase.value = 'idle'
  animate(shown, 1, { duration: 0.2, delay: 0.12 })
  if (reduce.value) anchor.set(0)
  else animate(anchor, 0, { type: 'spring', duration: 0.3, bounce: 0 })
}

function resolve(viaKey: boolean) {
  phase.value = 'done'
  anchor.set(x.get())
  animate(spin, 0, { duration: 0.12 })
  if (reduce.value) x.set(0)
  else {
    animate(x, 0, commitSpring())
    if (!viaKey) {
      animate(pulse, [1, 1 - LANDING_DIP, 1], {
        duration: 0.46,
        times: [0, 0.62, 1],
        ease: EASE_OUT,
        delay: 0.1,
      })
    }
  }
  emit('done')
  if (props.holdMs > 0) timer = setTimeout(settle, props.holdMs)
}

function reject(reason: unknown) {
  phase.value = 'error'
  emit('error', reason)
  animate(spin, 0, { duration: 0.12 })
  animate(shown, 1, { duration: 0.2, delay: 0.12 })
  if (reduce.value) goHome(0)
  else {
    animate(shake, SHAKE, { duration: 0.45, ease: EASE_OUT })
    homeTimer = setTimeout(() => {
      if (!grip) goHome(0)
    }, 300)
  }
  timer = setTimeout(() => (phase.value = 'idle'), Math.max(props.holdMs, 1500))
}

function awaitPending(pending: Promise<unknown>, viaKey: boolean) {
  const id = ++run
  phase.value = 'pending'
  animate(shown, 0, { duration: 0.2 })
  animate(spin, 1, { duration: 0.2 })
  const t0 = performance.now()
  // A floor on the spinner: a flash of it reads as a glitch, not as work.
  const later = (fn: () => void) =>
    setTimeout(() => id === run && fn(), Math.max(0, MIN_PENDING - (performance.now() - t0)))
  pending.then(
    () => later(() => resolve(viaKey)),
    (reason) => later(() => reject(reason)),
  )
}

function commit(viaKey: boolean) {
  clearTimeout(timer)
  navigator.vibrate?.(10)
  x.set(travel.value)
  let out: void | Promise<unknown>
  try {
    out = props.onConfirm?.()
  } catch (reason) {
    reject(reason)
    return
  }
  if (out instanceof Promise) return awaitPending(out, viaKey)
  animate(shown, 0, { duration: 0.12 })
  resolve(viaKey)
}

const locked = () => props.disabled || phase.value === 'pending' || phase.value === 'done'

function down(e: PointerEvent) {
  if (locked() || grip || e.button !== 0) return
  x.stop()
  grip = { id: e.pointerId, grab: null, moved: false, hist: [] }
  held.value = true
  try {
    trackRef.value?.setPointerCapture(e.pointerId)
  } catch {
    // capture unavailable
  }
  unwatch?.()
  const onMove = (ev: PointerEvent) => ev.isTrusted && move(ev)
  const onUp = (ev: PointerEvent) => ev.isTrusted && up(ev)
  window.addEventListener('pointermove', onMove)
  window.addEventListener('pointerup', onUp)
  window.addEventListener('pointercancel', onUp)
  unwatch = () => {
    window.removeEventListener('pointermove', onMove)
    window.removeEventListener('pointerup', onUp)
    window.removeEventListener('pointercancel', onUp)
    unwatch = null
  }
}

function move(e: MoveEvent) {
  const g = grip
  if (!g || g.id !== e.pointerId) return
  const at = local(e.clientX)
  if (g.grab === null) {
    g.grab = at - x.get()
    return
  }
  const next = clamp(at - g.grab, 0, travel.value)
  if (Math.abs(next - x.get()) > 0.5) g.moved = true
  g.hist.push([e.timeStamp, next])
  if (g.hist.length > 4) g.hist.shift()
  x.set(next)
}

function up(e: UpEvent) {
  const g = grip
  if (!g || g.id !== e.pointerId) return
  grip = null
  unwatch?.()
  try {
    trackRef.value?.releasePointerCapture(e.pointerId)
  } catch {
    // already released
  }
  held.value = false
  if (x.get() >= travel.value) commit(false)
  else if (g.moved) goHome(velocityOf(g.hist))
}

function onKeyDown(e: KeyboardEvent) {
  if (locked()) return
  const step = travel.value / 10
  if (e.key === 'End') {
    e.preventDefault()
    commit(true)
  } else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
    e.preventDefault()
    const next = Math.min(travel.value, x.get() + step)
    x.set(next)
    if (next >= travel.value) commit(true)
  } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
    e.preventDefault()
    x.set(Math.max(0, x.get() - step))
  } else if (e.key === 'Home' || e.key === 'Escape') {
    e.preventDefault()
    if (grip) up({ pointerId: grip.id })
    else x.set(0)
  }
}

function onCapsuleEnter(e: PointerEvent) {
  if (e.pointerType === 'mouse' && finePointer()) hot.value = true
}

const iconSize = computed(() => `${Math.round(gripSize.value * 0.42)}px`)
const liveText = computed(() => {
  if (phase.value === 'pending') return t('slideConfirm.working')
  if (phase.value === 'done') return doneText.value
  return phase.value === 'error' ? errorText.value : ''
})

const rootStyle = computed(
  () =>
    ({
      height: `${props.height}px`,
      '--sc-ink':
        props.color === 'primary' ? 'var(--color-primary-container)' : `var(--ui-${props.color})`,
      '--sc-on-ink': ON_COLOR[props.color],
      '--sc-radius': `${corner.value}px`,
      '--sc-pad': `${PAD}px`,
      '--sc-font': `${clamp(Math.round(props.height * 0.3), 13, 16)}px`,
      '--sc-icon': iconSize.value,
    }) as CSSProperties,
)
</script>

<template>
  <div
    ref="rootRef"
    class="sc-root group relative block w-full min-w-40 data-[disabled]:pointer-events-none data-[disabled]:opacity-55"
    :data-phase="phase"
    :data-held="held ? '' : undefined"
    :data-disabled="disabled ? '' : undefined"
    :style="rootStyle"
  >
    <div
      ref="trackRef"
      class="relative h-full w-full cursor-grab touch-none select-none rounded-[var(--sc-radius)] bg-background ring-1 ring-outline-variant ring-inset [-webkit-tap-highlight-color:transparent] [-webkit-touch-callout:none] group-data-[held]:cursor-grabbing group-data-[phase=done]:cursor-default group-data-[phase=pending]:cursor-default"
      @pointerdown="down"
    >
      <span
        ref="sayRef"
        class="pointer-events-none absolute inset-0 grid place-items-center pl-[var(--sc-radius)] text-[length:var(--sc-font)] leading-none font-medium whitespace-nowrap"
        aria-hidden="true"
      >
        <span
          class="text-muted [grid-area:1/1] [transition:opacity_200ms_ease,filter_200ms_ease] group-data-[phase=error]:opacity-0 group-data-[phase=error]:blur-[2px]"
        >
          {{ label }}
        </span>
        <span
          class="text-error opacity-0 blur-[2px] [grid-area:1/1] [transition:opacity_200ms_ease,filter_200ms_ease] group-data-[phase=error]:opacity-100 group-data-[phase=error]:blur-none"
        >
          {{ errorText }}
        </span>
      </span>
      <div
        ref="capsuleRef"
        role="slider"
        :tabindex="disabled ? -1 : 0"
        :aria-label="label"
        :aria-valuemin="0"
        :aria-valuemax="100"
        aria-valuenow="0"
        :aria-busy="phase === 'pending' || undefined"
        :aria-disabled="disabled || undefined"
        class="absolute top-[var(--sc-pad)] left-[var(--sc-pad)] h-[calc(100%-var(--sc-pad)*2)] w-[calc(100%-var(--sc-pad)*2)] outline-none [background:var(--sc-ink)] [color:var(--sc-on-ink)] [transition:background-color_200ms_ease,color_200ms_ease] focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-(--ui-bg) group-data-[phase=done]:[background:var(--ui-success)] group-data-[phase=done]:[color:var(--ui-bg)] group-data-[phase=error]:[background:var(--ui-error)] group-data-[phase=error]:[color:#fff]"
        @pointerenter="onCapsuleEnter"
        @pointerleave="hot = false"
        @keydown="onKeyDown"
      >
        <div ref="contentRef" class="absolute inset-0">
          <span
            ref="arrowRef"
            :class="[
              LABEL_BASE,
              '[transition:filter_200ms_ease] group-data-[phase=pending]:blur-[2px]',
            ]"
            aria-hidden="true"
          >
            <UIcon name="i-fa7-solid:arrow-right" class="size-(--sc-icon)" />
          </span>
          <span
            ref="spinRef"
            :class="[
              LABEL_BASE,
              'blur-[2px] [transition:filter_200ms_ease] group-data-[phase=pending]:blur-none',
            ]"
            style="opacity: 0"
            aria-hidden="true"
          >
            <svg class="sc-spinner block size-(--sc-icon)" viewBox="0 0 24 24" aria-hidden="true">
              <circle
                cx="12"
                cy="12"
                r="9"
                fill="none"
                stroke="currentColor"
                stroke-width="2.4"
                stroke-opacity="0.25"
              />
              <path
                d="M12 3a9 9 0 0 1 9 9"
                fill="none"
                stroke="currentColor"
                stroke-width="2.4"
                stroke-linecap="round"
              />
            </svg>
          </span>
          <span
            :class="[
              LABEL_BASE,
              'scale-95 opacity-0 [transition:opacity_200ms_cubic-bezier(0.23,1,0.32,1),transform_200ms_cubic-bezier(0.23,1,0.32,1)] group-data-[phase=done]:scale-100 group-data-[phase=done]:opacity-100 motion-reduce:scale-100',
            ]"
            aria-hidden="true"
          >
            <UIcon name="i-fa7-solid:check" class="size-(--sc-icon)" />
            {{ doneText }}
          </span>
        </div>
      </div>
      <span class="sr-only" aria-live="polite">{{ liveText }}</span>
    </div>
  </div>
</template>

<style>
@keyframes sc-spin {
  to {
    transform: rotate(360deg);
  }
}
.sc-spinner {
  animation: sc-spin 1s linear infinite;
  animation-play-state: paused;
}
.sc-root[data-phase='pending'] .sc-spinner {
  animation-play-state: running;
}
@media (prefers-reduced-motion: reduce) {
  .sc-spinner {
    animation: sc-breathe 1.4s ease-in-out infinite;
    animation-play-state: paused;
  }
  .sc-root[data-phase='pending'] .sc-spinner {
    animation-play-state: running;
  }
  @keyframes sc-breathe {
    0%,
    100% {
      opacity: 1;
    }
    50% {
      opacity: 0.4;
    }
  }
}
</style>

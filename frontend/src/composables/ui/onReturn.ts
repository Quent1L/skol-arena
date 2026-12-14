import { onActivated, onDeactivated } from 'vue'

/**
 * Runs `fn` each time a kept-alive view is shown again, not on its first display (its
 * own onMounted loads it then). Outside a KeepAlive it never runs.
 *
 * Keyed on a prior deactivation rather than on a first activation: a component mounted
 * after its view (behind a loading skeleton) gets no activation on mount, so counting
 * activations would swallow its first return.
 */
export function onReturn(fn: () => void) {
  let left = false
  onDeactivated(() => {
    left = true
  })
  onActivated(() => {
    if (left) fn()
  })
}

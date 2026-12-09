import { onActivated } from 'vue'

/**
 * Runs `fn` each time a kept-alive view is shown again, not on its first display (its
 * own onMounted loads it then). Outside a KeepAlive it never runs.
 */
export function onReturn(fn: () => void) {
  let shown = false
  onActivated(() => {
    if (shown) fn()
    shown = true
  })
}

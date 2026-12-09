import { ref } from 'vue'
import type { RouteLocationNormalized, Router } from 'vue-router'
import { prefersReducedMotion } from '@/composables/ui/reduced-motion'

/**
 * Opening a tournament from the home list carries its name from the card up to the
 * page title, and back again on return: the one thing both screens share is what moves,
 * the rest crossfades. Built on the native View Transitions API, so a browser without it
 * keeps the usual page fade.
 *
 * A list card marks its name with `data-vt-title="<tournament id>"`, the detail page
 * marks its title(s) with a bare `data-vt-title`: only the visible one is used.
 */

/** True while a title morph owns the page change: AppWrapper drops its own fade meanwhile. */
export const titleMorphActive = ref(false)

const NAME = 'tournament-title'
const LIST_ROUTE = 'tournaments'
const DETAIL_ROUTES = new Set(['tournament-detail', 'tournament-tab'])
// The page stays frozen on its old picture while the new title is awaited: past this,
// the morph gives up on the title (a first visit still loading) and only crossfades.
const TARGET_WAIT_MS = 300

const isDetail = (route: RouteLocationNormalized) => DETAIL_ROUTES.has(String(route.name))

/** '' stands for the detail page's title, an id for that tournament's card in the list. */
function endsOf(to: RouteLocationNormalized, from: RouteLocationNormalized) {
  if (from.name === LIST_ROUTE && isDetail(to)) return { from: String(to.params.id), to: '' }
  if (isDetail(from) && to.name === LIST_ROUTE) return { from: '', to: String(from.params.id) }
  return null
}

function findTitle(key: string): HTMLElement | undefined {
  const selector = `[data-vt-title="${CSS.escape(key)}"]`
  return [...document.querySelectorAll<HTMLElement>(selector)].find(
    (el) => el.getClientRects().length > 0,
  )
}

async function waitForTitle(key: string, exclude: HTMLElement) {
  const deadline = performance.now() + TARGET_WAIT_MS
  for (;;) {
    const el = findTitle(key)
    if (el && el !== exclude) return el
    if (performance.now() > deadline) return undefined
    await new Promise((resolve) => setTimeout(resolve, 16))
  }
}

export function installTitleMorph(router: Router) {
  router.beforeResolve((to, from) => {
    const ends = endsOf(to, from)
    const source = ends && findTitle(ends.from)
    if (!ends || !source || !('startViewTransition' in document) || prefersReducedMotion()) return

    let target: HTMLElement | undefined
    const cleanup = () => {
      if (target) target.style.viewTransitionName = ''
      titleMorphActive.value = false
    }

    source.style.viewTransitionName = NAME
    titleMorphActive.value = true
    return new Promise<void>((resolve) => {
      const transition = document.startViewTransition(async () => {
        source.style.viewTransitionName = ''
        resolve() // lets the router swap the page while the old picture stays on screen
        target = await waitForTitle(ends.to, source)
        if (target) target.style.viewTransitionName = NAME
      })
      transition.finished.then(cleanup, cleanup)
    })
  })
}

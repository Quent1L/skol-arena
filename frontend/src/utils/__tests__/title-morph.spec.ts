import { afterEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { installTitleMorph, titleMorphActive } from '../title-morph'

const Blank = { template: '<div />' }

function makeRouter() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: 'tournaments', component: Blank },
      { path: '/tournaments/:id', name: 'tournament-detail', component: Blank },
      { path: '/other', name: 'other', component: Blank },
    ],
  })
  installTitleMorph(router)
  return router
}

/** jsdom lays nothing out: an element counts as visible once it has a client rect. */
function title(key: string | null) {
  const el = document.createElement('h1')
  if (key !== null) el.setAttribute('data-vt-title', key)
  el.getClientRects = () => [{}] as unknown as DOMRectList
  document.body.append(el)
  return el
}

/** Runs the update callback straight away, as a browser does once it has the old picture. */
function fakeViewTransitions() {
  const start = vi.fn((update: () => Promise<void>) => {
    const finished = update()
    return { finished }
  })
  Object.assign(document, { startViewTransition: start })
  return { start }
}

afterEach(() => {
  document.body.innerHTML = ''
  delete (document as Partial<Document>).startViewTransition
})

describe('installTitleMorph', () => {
  it('carries the card name onto the detail title, then clears both names', async () => {
    const { start } = fakeViewTransitions()
    const router = makeRouter()
    await router.push('/')
    const card = title('t1')
    const heading = title('')
    let headingName = ''
    const observer = new MutationObserver(() => {
      headingName ||= heading.style.viewTransitionName
    })
    observer.observe(heading, { attributes: true })

    expect(card.style.viewTransitionName).toBe('')
    await router.push('/tournaments/t1')
    await start.mock.results[0]!.value.finished
    await Promise.resolve()

    expect(start).toHaveBeenCalledOnce()
    expect(headingName).toBe('tournament-title')
    expect(card.style.viewTransitionName).toBe('')
    expect(heading.style.viewTransitionName).toBe('')
    expect(titleMorphActive.value).toBe(false)
    observer.disconnect()
  })

  it('leaves other navigations to the usual page fade', async () => {
    const { start } = fakeViewTransitions()
    const router = makeRouter()
    await router.push('/')
    title('t1')
    await router.push('/other')
    expect(start).not.toHaveBeenCalled()
  })

  it('navigates without a morph when the browser has no view transitions', async () => {
    const router = makeRouter()
    await router.push('/')
    title('t1')
    await router.push('/tournaments/t1')
    expect(router.currentRoute.value.name).toBe('tournament-detail')
    expect(titleMorphActive.value).toBe(false)
  })
})

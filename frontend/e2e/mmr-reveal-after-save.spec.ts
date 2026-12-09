import { execSync } from 'node:child_process'
import { test, expect, type Page } from '@playwright/test'
import { USERS, LIVE_SEASON_ID, PLAYER4_STATE } from './fixtures'

/**
 * Saving a ranked match you play in, in a season without validation: the MMR reveal
 * card opens on the save and stands in for the "match saved" toast.
 * Every spec plays in a freshly rebuilt season, so MMR and placement never drift.
 */
test.beforeEach(() => {
  execSync('bun run scripts/seed-e2e.ts --reset-live-season', {
    cwd: '../backend',
    env: {
      ...process.env,
      DATABASE_URL: 'postgres://skolarena:skolarena@localhost:5435/skolarena_e2e',
    },
    stdio: 'pipe',
  })
})

const TOURNAMENT = `/tournaments/${LIVE_SEASON_ID}`
const card = (page: Page) => page.locator('.reveal-backdrop')
const counter = (page: Page) => page.getByTestId('mmr-counter')
const pendingDelta = (page: Page) => page.getByTestId('mmr-delta-pending')
const savedToast = (page: Page) => page.getByText('Match créé avec succès')

/**
 * Saves a match from the season page, so it stays alive behind the form as in real use.
 * `holdReveal` holds the server's reveal back that long (WS push and pending-events
 * fetch); `null` drops it. The fetch is held from the save on only: a load already in
 * flight would otherwise answer late with the fresh reveal in it.
 */
async function saveMatch(page: Page, opponent: string, winner: string, holdReveal?: number | null) {
  if (holdReveal !== undefined) {
    await page.routeWebSocket(/\/api\/ws/, (ws) => {
      const server = ws.connectToServer()
      server.onMessage((message) => {
        if (!String(message).includes('"mmr_animation"')) return ws.send(message)
        if (holdReveal !== null) setTimeout(() => ws.send(message), holdReveal)
      })
      ws.onMessage((message) => server.send(message))
    })
  }
  await page.goto(TOURNAMENT)
  // A link in the desktop header, a button in the phone's bottom bar.
  const newMatch = { name: 'Nouveau match', exact: true }
  await page
    .getByRole('link', newMatch)
    .or(page.getByRole('button', newMatch))
    .filter({ visible: true })
    .first()
    .click()
  await page.getByRole('button', { name: 'Maintenant' }).click()
  await page.getByRole('button', { name: 'Suivant' }).click()
  await addOpponent(page, opponent)
  await page.getByRole('button', { name: 'Suivant' }).click()
  // « Créer le match » on desktop, « Enregistrer » on a phone.
  const create = page.getByRole('button', { name: /^(Créer le match|Enregistrer)$/ })
  await page
    .getByRole('button', { name: new RegExp(`^${winner}`) })
    .last()
    .click()
  await expect(create).toBeEnabled()
  if (holdReveal !== undefined) {
    await page.route(/animation-events\/pending/, async (route) => {
      if (holdReveal === null) return route.fulfill({ json: { events: [] } })
      await new Promise((resolve) => setTimeout(resolve, holdReveal))
      await route.continue()
    })
  }
  await create.click()
}

/** A search menu on desktop, a picker dialog on a phone. */
async function addOpponent(page: Page, opponent: string) {
  await expect(page.getByText('Participants sélectionnés')).toBeVisible()
  const openPicker = page.getByRole('button', { name: 'Ajouter des joueurs' })
  const onPhone = await openPicker.isVisible()
  if (onPhone) await openPicker.click()
  await page.getByPlaceholder('Rechercher un joueur...').fill(opponent.split(' ').pop()!)
  if (!onPhone) return page.getByRole('option', { name: opponent }).click()
  await page.getByRole('dialog').getByText(opponent, { exact: true }).click()
  await page.getByRole('button', { name: 'Terminer' }).click()
}

async function runToContinue(page: Page) {
  const proceed = page.getByRole('button', { name: 'Continuer' })
  await expect(proceed).toBeVisible({ timeout: 15_000 })
  return proceed
}

test('the reveal opens on save instead of a toast, then the ranking moves', async ({ page }) => {
  await saveMatch(page, USERS.player3.displayName, USERS.player1.displayName)

  await expect(card(page)).toBeVisible()
  const proceed = await runToContinue(page)
  const mmrAfter = (await counter(page).textContent())!.trim()
  expect(Number(mmrAfter)).toBeGreaterThan(1030)
  await expect(savedToast(page)).toHaveCount(0)

  await proceed.click()
  await expect(card(page)).toHaveCount(0)
  const row = page.locator('.leaderboard a', { hasText: USERS.player1.displayName })
  await expect(row).toContainText(mmrAfter)
})

test('a slow server: the card waits on the current rating, then counts', async ({ page }) => {
  await saveMatch(page, USERS.player3.displayName, USERS.player1.displayName, 2_000)

  await expect(pendingDelta(page)).toBeVisible()
  await expect(counter(page)).toHaveText('1030')
  await expect(page.getByRole('button', { name: 'Continuer' })).toHaveCount(0)

  await expect(page.getByTestId('mmr-delta')).toBeVisible({ timeout: 10_000 })
  await expect(pendingDelta(page)).toHaveCount(0)
  await runToContinue(page)
  await expect(savedToast(page)).toHaveCount(0)
})

test.describe('a player in placement', () => {
  test.use({ storageState: PLAYER4_STATE })

  test('gets no waiting card: there is no rank to wait on', async ({ page }) => {
    await saveMatch(page, USERS.player3.displayName, USERS.player4.displayName, 2_000)

    await page.waitForTimeout(1_000)
    await expect(card(page)).toHaveCount(0)
    await expect(card(page)).toBeVisible({ timeout: 10_000 })
    await expect(pendingDelta(page)).toHaveCount(0)
  })
})

test('a reveal that never comes: the card gives up, the next visit shows it', async ({ page }) => {
  test.setTimeout(60_000)
  await saveMatch(page, USERS.player3.displayName, USERS.player1.displayName, null)

  await expect(pendingDelta(page)).toBeVisible()
  // Gives up after 10 s.
  await expect(card(page)).toHaveCount(0, { timeout: 15_000 })

  await page.unrouteAll()
  await page.reload()
  await expect(card(page)).toBeVisible()
  await runToContinue(page)
})

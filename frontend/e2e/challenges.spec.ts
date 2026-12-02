import { test, expect, request, type APIRequestContext, type Browser } from '@playwright/test'
import { API_URL, USERS, SEASON_ID, ADMIN_STATE, PLAYER_STATE, PLAYER2_STATE } from './fixtures'

/**
 * A 1v1 challenge from the leaderboard to an accepted series. The seeded season has
 * challenges off: they are switched on for this file only, and every challenge it opens is
 * closed afterwards, so the weekly quota of the seeded players is given back.
 */

function apiAs(storageState: string): Promise<APIRequestContext> {
  return request.newContext({ baseURL: API_URL, storageState })
}

async function openAs(browser: Browser, storageState: string) {
  const context = await browser.newContext({
    storageState,
    baseURL: 'http://localhost:5173',
    locale: 'fr-FR',
    serviceWorkers: 'block',
    screen: { width: 1920, height: 1080 },
    viewport: { width: 1280, height: 800 },
  })
  return context.newPage()
}

async function setChallenges(admin: APIRequestContext, enabled: boolean) {
  const res = await admin.patch(`/api/ranked/seasons/${SEASON_ID}`, {
    data: { challengeEnabled: enabled },
  })
  expect(res.ok()).toBe(true)
}

/** Closes whatever this file left open: withdraw the pending ones, admin-cancel the active ones. */
async function closeOpenChallenges(admin: APIRequestContext, challenger: APIRequestContext) {
  const res = await admin.get(`/api/tournaments/${SEASON_ID}/challenges?section=ongoing`)
  const { data } = (await res.json()) as { data: { id: string; status: string }[] }
  for (const c of data) {
    if (c.status === 'pending') await challenger.post(`/api/challenges/${c.id}/withdraw`)
    else await admin.post(`/api/challenges/${c.id}/cancel`)
  }
}

test.describe('challenges', () => {
  test.use({ storageState: PLAYER_STATE })

  let admin: APIRequestContext
  let player1: APIRequestContext

  test.beforeAll(async () => {
    admin = await apiAs(ADMIN_STATE)
    player1 = await apiAs(PLAYER_STATE)
    await setChallenges(admin, true)
  })

  test.afterAll(async () => {
    await closeOpenChallenges(admin, player1)
    await setChallenges(admin, false)
  })

  test('a player challenges another from the leaderboard, who accepts it', async ({
    page,
    browser,
  }) => {
    await page.goto(`/tournaments/${SEASON_ID}/standings`)
    const row = page.locator('.leaderboard a', { hasText: USERS.player2.displayName })
    await row.locator('[data-test="challenge-button"]').click()

    const dialog = page.locator('[data-test="create-challenge"]')
    await expect(dialog.locator('[data-test="challenge-preview"]')).toBeVisible()
    await page.getByRole('button', { name: 'Envoyer le défi' }).click()
    await expect(page.locator('[data-test="challenge-detail"]')).toBeVisible()
    await expect(page.locator('[data-test="challenge-footer"]')).toContainText('1/2')

    const opponent = await openAs(browser, PLAYER2_STATE)
    await opponent.goto(`/tournaments/${SEASON_ID}/matches?matchesSub=challenges`)
    const toAnswer = opponent.locator('[data-test="challenges-to-answer"]')
    await toAnswer.getByRole('button', { name: 'Accepter' }).click()

    const ongoing = opponent.locator('[data-test="challenges-ongoing"]')
    await expect(ongoing.locator('[data-test="challenge-footer"]')).toContainText('0-0')
    await expect(toAnswer).toHaveCount(0)
    await opponent.context().close()
  })
})

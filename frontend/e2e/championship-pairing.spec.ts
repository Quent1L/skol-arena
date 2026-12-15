import { execSync } from 'node:child_process'
import { test, expect, type Page } from '@playwright/test'
import { ADMIN_STATE, ROUND_ROBIN_CHAMPIONSHIP_ID, SWISS_CHAMPIONSHIP_ID, USERS } from './fixtures'

/**
 * Round robin and Swiss championships: the organizer draws the rounds, players enter
 * the results of the matches drawn for them and cannot create any other.
 * Both tournaments are rebuilt before each spec, with nothing drawn yet.
 */
test.beforeEach(() => {
  execSync('bun run scripts/seed-e2e.ts --reset-pairing', {
    cwd: '../backend',
    env: {
      ...process.env,
      DATABASE_URL: 'postgres://skolarena:skolarena@localhost:5435/skolarena_e2e',
    },
    stdio: 'pipe',
  })
})

const round = (page: Page, n: number) => page.locator(`[data-test="round-${n}"]`)
const cards = (page: Page, n: number) => round(page, n).locator('.grid > *')

/** Opens a scheduled match of the round and enters a 3–1 win for its first side. */
async function completeMatch(page: Page, tournamentId: string, n: number) {
  await page.goto(`/tournaments/${tournamentId}/rounds`)
  await cards(page, n).filter({ hasText: 'Planifié' }).first().click()
  await page.locator('[data-test="complete-match"]').click()
  await page.getByRole('button', { name: 'Maintenant' }).first().click()
  await page.getByRole('button', { name: 'Suivant' }).click()
  // The winner is designated, never derived from the score.
  await page
    .getByRole('button', { name: /E2E Player/ })
    .first()
    .click()
  const scores = page.getByRole('spinbutton')
  await scores.nth(0).fill('3')
  await scores.nth(1).fill('1')
  await page.getByRole('button', { name: 'Mettre à jour' }).click()
  await expect(page).toHaveURL(new RegExp(`/tournaments/${tournamentId}/standings`), {
    timeout: 15_000,
  })
}

test.describe('as the organizer', () => {
  test.use({ storageState: ADMIN_STATE })

  test('a Swiss round is drawn, played, and the next one follows by itself', async ({ page }) => {
    await page.goto(`/tournaments/${SWISS_CHAMPIONSHIP_ID}/rounds`)
    await expect(page.getByText("Aucune ronde n'a encore été tirée.")).toBeVisible()
    await page.getByRole('button', { name: 'Tirer la première ronde' }).click()
    await expect(cards(page, 1)).toHaveCount(2)
    await expect(page.getByText('1 / 2 rondes tirées')).toBeVisible()

    await completeMatch(page, SWISS_CHAMPIONSHIP_ID, 1)
    await completeMatch(page, SWISS_CHAMPIONSHIP_ID, 1)

    // The last result of the round draws the next one: winners meet, losers meet.
    await page.goto(`/tournaments/${SWISS_CHAMPIONSHIP_ID}/rounds`)
    await expect(cards(page, 1).filter({ hasText: 'Validé' })).toHaveCount(2)
    await expect(cards(page, 2)).toHaveCount(2)
    await expect(page.getByText('2 / 2 rondes tirées')).toBeVisible()
    // Nothing left to draw, and a result is in: neither button is offered.
    await expect(page.getByRole('button', { name: 'Tirer la ronde suivante' })).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Réinitialiser' })).toHaveCount(0)

    await page.goto(`/tournaments/${SWISS_CHAMPIONSHIP_ID}/standings`)
    // Round 1 counted: its two winners lead.
    await expect(page.getByRole('link').filter({ hasText: '100%' })).toHaveCount(2)
  })

  test('a round robin is drawn at once, one bye per round, and can be reset', async ({ page }) => {
    await page.goto(`/tournaments/${ROUND_ROBIN_CHAMPIONSHIP_ID}/rounds`)
    await page.getByRole('button', { name: 'Générer le calendrier' }).click()

    await expect(page.getByText('3 / 3 rondes tirées')).toBeVisible()
    for (const n of [1, 2, 3]) {
      await expect(cards(page, n)).toHaveCount(1)
      await expect(round(page, n)).toContainText('Exempt : E2E Player')
    }

    await page.getByRole('button', { name: 'Réinitialiser' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Réinitialiser' }).click()
    await expect(page.getByText("Aucune ronde n'a encore été tirée.")).toBeVisible()
    await expect(page.getByText('0 / 3 rondes tirées')).toBeVisible()
  })

  test('the form refuses a Swiss system with teams recomposed every match', async ({ page }) => {
    await page.goto('/admin/tournaments/new')
    // Flexible teams of up to 2 by default.
    await page.getByRole('combobox', { name: 'Format', exact: true }).click()
    await page.getByRole('option', { name: 'Système suisse' }).click()
    const error = page.getByText('demandent des équipes fixes ou des joueurs seuls')
    await expect(error).toBeVisible()

    await page.getByRole('spinbutton', { name: 'Taille max équipe*' }).fill('1')
    await page.getByRole('spinbutton', { name: 'Taille max équipe*' }).blur()
    await expect(error).toHaveCount(0)
    await expect(page.getByText('Ronde suivante automatique')).toBeVisible()
  })
})

test.describe('as a player', () => {
  test('plays the matches drawn for them, and only those', async ({ page, request }) => {
    const draw = await request.post(
      `http://localhost:3000/api/tournaments/${ROUND_ROBIN_CHAMPIONSHIP_ID}/rounds`,
    )
    expect(draw.status()).toBe(403)

    // The organizer draws: the player sees the calendar, without the organizer's buttons.
    const admin = await page.context().browser()!.newContext({ storageState: ADMIN_STATE })
    const adminPage = await admin.newPage()
    await adminPage.goto(`/tournaments/${ROUND_ROBIN_CHAMPIONSHIP_ID}/rounds`)
    await adminPage.getByRole('button', { name: 'Générer le calendrier' }).click()
    await expect(adminPage.getByText('3 / 3 rondes tirées')).toBeVisible()
    await admin.close()

    await page.goto(`/tournaments/${ROUND_ROBIN_CHAMPIONSHIP_ID}/rounds`)
    await expect(cards(page, 1)).toHaveCount(1)
    await expect(page.getByRole('button', { name: 'Réinitialiser' })).toHaveCount(0)

    // No free match: neither the button nor the API.
    await page.goto(`/tournaments/${ROUND_ROBIN_CHAMPIONSHIP_ID}/matches`)
    await expect(page.getByText(USERS.player1.displayName).first()).toBeVisible()
    await expect(page.getByRole('button', { name: /Nouveau match|Créer un match/ })).toHaveCount(0)
    const free = await request.post('http://localhost:3000/api/matches', {
      data: {
        tournamentId: ROUND_ROBIN_CHAMPIONSHIP_ID,
        sides: [
          { position: 1, playerIds: [USERS.player1.appUserId] },
          { position: 2, playerIds: [USERS.player2.appUserId] },
        ],
      },
    })
    expect(free.status()).toBe(400)

    // A drawn match is neither replayed nor cancelled: the action menu is gone.
    // Player names are links of their own: click the card on its status.
    await page
      .locator('.cursor-pointer')
      .filter({ hasText: USERS.player1.displayName })
      .getByText('Planifié')
      .first()
      .click()
    await expect(page.locator('[data-test="complete-match"]')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Actions' })).toHaveCount(0)
  })
})

import { test, expect, type Page } from '@playwright/test'
import { USERS, CHAMPIONSHIP_ID, CHAMP_MATCH_ID } from './fixtures'

async function addParticipant(page: Page, displayName: string) {
  const search = page.getByPlaceholder('Rechercher un joueur...')
  await search.fill(displayName.split(' ').pop()!)
  // AutoComplete suggestions teleported into an overlay
  await page.getByRole('option', { name: displayName }).click()
}

test('the seeded finalized match detail shows players and score', async ({ page }) => {
  await page.goto(`/matches/${CHAMP_MATCH_ID}`)
  await expect(page.getByText(USERS.player1.displayName).first()).toBeVisible()
  await expect(page.getByText(USERS.player2.displayName).first()).toBeVisible()
  await expect(page.getByText('3').first()).toBeVisible()
})

test('the stepper stays blocked while participants are incomplete', async ({ page }) => {
  await page.goto(`/tournaments/${CHAMPIONSHIP_ID}/create-match`)

  await page.getByRole('button', { name: 'Maintenant' }).click()
  await page.getByRole('button', { name: 'Suivant' }).click()

  // Only the logged-in player is auto-selected: Next disabled
  await expect(page.getByText('Participants sélectionnés')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Suivant' })).toBeDisabled()
})

test('creates a complete match via the stepper', async ({ page }) => {
  await page.goto(`/tournaments/${CHAMPIONSHIP_ID}/create-match`)

  // Step 1: date — "Now"
  await page.getByRole('button', { name: 'Maintenant' }).click()
  await page.getByRole('button', { name: 'Suivant' }).click()

  // Step 2: participants — the logged-in player (player1) is auto-selected
  await addParticipant(page, USERS.player3.displayName)
  const next = page.getByRole('button', { name: 'Suivant' })
  await expect(next).toBeEnabled()
  await next.click()

  // Step 3: result — winner + scores
  await page
    .getByRole('button', { name: new RegExp(USERS.player3.displayName) })
    .first()
    .click()
  const scores = page.getByRole('spinbutton')
  await scores.nth(0).fill('3')
  await scores.nth(1).fill('1')

  await page.getByRole('button', { name: 'Créer le match' }).click()

  // After creation: back on the tournament's standings tab (championship)
  await expect(page).toHaveURL(new RegExp(`/tournaments/${CHAMPIONSHIP_ID}/standings`), {
    timeout: 15_000,
  })
})

test.describe('on a phone', () => {
  const phone = { width: 390, height: 664 }
  test.use({ viewport: phone, contextOptions: { screen: phone } })

  test('the form fits the screen: the page has nothing to scroll', async ({ page }) => {
    await page.goto(`/tournaments/${CHAMPIONSHIP_ID}/create-match`)
    await expect(page.getByText('Étape 1 sur')).toBeInViewport()
    const overflow = await page.evaluate(
      () => document.documentElement.scrollHeight - window.innerHeight,
    )
    expect(overflow).toBe(0)
  })
})

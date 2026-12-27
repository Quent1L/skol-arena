import { test, expect, type Page } from '@playwright/test'
import { API_URL, SSO_INVITATION_CODE } from './fixtures'

test.use({ storageState: { cookies: [], origins: [] } })

/** An instance showing SSO only: the real configuration, with the email form hidden. */
async function hideEmailForm(page: Page) {
  await page.route(`${API_URL}/api/config`, async (route) => {
    const response = await route.fetch()
    const config = await response.json()
    config.auth.emailPassword.enabled = false
    await route.fulfill({ response, json: config })
  })
}

const emailButton = (page: Page) => page.getByRole('button', { name: /mail/i })

test('the email sign-up stays hidden without the bypass', async ({ page }) => {
  await hideEmailForm(page)
  await page.goto(`/signup?code=${SSO_INVITATION_CODE}`)
  await expect(page.getByText("Aucune méthode d'authentification")).toBeVisible()
  await expect(emailButton(page)).toHaveCount(0)
})

test('an invitation link with login=native reaches the email sign-up', async ({ page }) => {
  await hideEmailForm(page)
  await page.goto(`/signup?code=${SSO_INVITATION_CODE}&login=native`)
  await emailButton(page).click()
  await expect(page).toHaveURL(/\/register\?native=true/)
  await expect(page.locator('input[type="password"]').first()).toBeVisible()
})

test('the login bypass travels to the sign-up', async ({ page }) => {
  await hideEmailForm(page)
  await page.goto('/login?native=true')
  await page.locator('a[href^="/signup"]').click()
  await expect(page).toHaveURL(/\/signup\?native=true/)
})

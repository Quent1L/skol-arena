import { test, expect, request, type APIRequestContext, type Page } from '@playwright/test'
import { API_URL, USERS, ADMIN_STATE, CHAMPIONSHIP_ID, CHAMP_MATCH_ID } from './fixtures'

/**
 * A tournament handed from its owner to a co-admin. player3 and player4 hold the
 * tournament admin role for this file only, and everything it creates is removed.
 */
test.describe.configure({ mode: 'serial' })

const { player3: owner, player4: coAdmin } = USERS
const TOURNAMENT = `Coupe déléguée ${Date.now()}`
const RULES = `Règlement délégué ${Date.now()}`

let admin: APIRequestContext
let ownerApi: APIRequestContext
let coAdminApi: APIRequestContext
let rulesId: string
let tournamentId: string

async function signedIn(user: { email: string; password: string }) {
  // Explicitly empty: a new context inherits the project's signed-in state otherwise.
  const api = await request.newContext({
    baseURL: API_URL,
    storageState: { cookies: [], origins: [] },
  })
  const res = await api.post('/api/auth/sign-in/email', {
    data: { email: user.email, password: user.password },
  })
  expect(res.ok()).toBe(true)
  return api
}

async function setRole(userId: string, role: 'player' | 'tournament_admin') {
  const res = await admin.patch(`/api/admin/users/${userId}`, { data: { role } })
  expect(res.ok(), await res.text()).toBe(true)
}

async function become(page: Page, api: APIRequestContext) {
  await page.context().clearCookies()
  await page.context().addCookies((await api.storageState()).cookies)
}

/** The start date is the first date field of the form, the end date the second. */
async function fillDate(page: Page, index: 0 | 1, day: string) {
  await page.getByRole('spinbutton', { name: 'jour' }).nth(index).click()
  await page.keyboard.type(`${day}032030`)
}

test.beforeAll(async () => {
  admin = await request.newContext({ baseURL: API_URL, storageState: ADMIN_STATE })
  await setRole(owner.appUserId, 'tournament_admin')
  await setRole(coAdmin.appUserId, 'tournament_admin')
  ownerApi = await signedIn(owner)
  coAdminApi = await signedIn(coAdmin)
  const rule = await admin.post('/api/game-rules', {
    data: { title: RULES, content: '<p>Fair-play</p>' },
  })
  expect(rule.ok()).toBe(true)
  rulesId = (await rule.json()).id
})

test.afterAll(async () => {
  if (tournamentId) await admin.delete(`/api/tournaments/${tournamentId}`)
  if (rulesId) await admin.delete(`/api/game-rules/${rulesId}`)
  await setRole(owner.appUserId, 'player')
  await setRole(coAdmin.appUserId, 'player')
})

test('a tournament admin only gets the tournament section', async ({ page }) => {
  await become(page, ownerApi)
  await page.goto('/')
  await page.getByRole('link', { name: 'Administration' }).click()
  await expect(page).toHaveURL('/admin/tournaments')

  await page.goto('/admin/users')
  await expect(page).toHaveURL('/admin/tournaments')
  await expect(page.getByRole('link', { name: 'Tournois', exact: true })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Utilisateurs', exact: true })).toHaveCount(0)
  // The seeded championship belongs to the super admin.
  await expect(page.getByText('E2E Championship')).toHaveCount(0)
})

test('they create a tournament with its game rules', async ({ page }) => {
  await become(page, ownerApi)
  await page.goto('/admin/tournaments/new')
  await page.getByLabel('Nom', { exact: false }).first().fill(TOURNAMENT)
  await page.getByRole('button', { name: 'Discipline' }).click()
  await page.getByRole('option', { name: 'E2E Discipline' }).click()
  await page.getByRole('button', { name: 'Règles du jeu' }).click()
  await page.getByRole('option', { name: RULES }).click()
  await fillDate(page, 0, '01')
  await fillDate(page, 1, '30')

  const created = page.waitForResponse(
    (r) => r.request().method() === 'POST' && r.url().endsWith('/api/tournaments'),
  )
  await page.getByRole('button', { name: 'Créer' }).click()
  const response = await created
  expect(response.status(), await response.text()).toBe(201)
  tournamentId = (await response.json()).id

  // A draft, listed to its owner.
  await expect(page).toHaveURL('/admin/tournaments')
  await expect(page.getByRole('link', { name: TOURNAMENT })).toBeVisible()
  const saved = await (await ownerApi.get(`/api/tournaments/${tournamentId}`)).json()
  expect(saved.rulesId).toBe(rulesId)
  expect(saved.canManage).toBe(true)
})

test('the draft is out of reach before it is handed over', async () => {
  const list = await (await coAdminApi.get('/api/tournaments')).json()
  expect(list.map((t: { id: string }) => t.id)).not.toContain(tournamentId)
  const refused = await coAdminApi.patch(`/api/tournaments/${tournamentId}`, {
    data: { name: 'Hijacked' },
  })
  expect(refused.status()).toBe(403)
})

test('the owner adds a co-admin', async ({ page }) => {
  await become(page, ownerApi)
  await page.goto(`/admin/tournaments/${tournamentId}/edit`)
  await expect(page.getByRole('heading', { name: 'Administrateurs' })).toBeVisible()

  await page.getByRole('button', { name: 'Ajouter un co-administrateur' }).click()
  // Players are not offered.
  await expect(page.getByRole('option', { name: USERS.player1.displayName })).toHaveCount(0)
  await page.getByRole('option', { name: coAdmin.displayName }).click()
  await page.getByRole('button', { name: 'Ajouter', exact: true }).click()
  await expect(page.getByRole('button', { name: `Retirer ${coAdmin.displayName}` })).toBeVisible()
})

test('the co-admin edits the tournament but cannot choose the admins', async ({ page }) => {
  await become(page, coAdminApi)
  await page.goto('/admin/tournaments')
  const row = page.getByRole('row', { name: new RegExp(TOURNAMENT) })
  await expect(row).toBeVisible()
  await expect(row.getByRole('button', { name: 'Supprimer' })).toHaveCount(0)

  await page.getByRole('link', { name: TOURNAMENT }).click()
  await expect(page.getByText('Co-administrateur', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: /^Retirer/ })).toHaveCount(0)
  await expect(page.getByText('Ajouter un co-administrateur')).toHaveCount(0)

  const name = page.getByLabel('Nom', { exact: false }).first()
  await expect(name).toHaveValue(TOURNAMENT)
  await name.fill(`${TOURNAMENT} bis`)
  await page.getByRole('button', { name: 'Mettre à jour' }).click()
  await expect(page).toHaveURL('/admin/tournaments')
  await expect(page.getByRole('link', { name: `${TOURNAMENT} bis` })).toBeVisible()

  const refused = await coAdminApi.delete(
    `/api/tournaments/${tournamentId}/admins/${coAdmin.appUserId}`,
  )
  expect(refused.status()).toBe(403)
})

test("nothing to manage on someone else's competition", async ({ page }) => {
  await become(page, coAdminApi)
  await page.goto(`/tournaments/${CHAMPIONSHIP_ID}/participants`)
  await expect(page.getByText(USERS.player1.displayName).first()).toBeVisible()
  await expect(page.getByRole('button', { name: 'Ajouter un participant' })).toHaveCount(0)

  const match = await (await coAdminApi.get(`/api/matches/${CHAMP_MATCH_ID}`)).json()
  expect(match.canManage).toBe(false)
})

test('the owner takes the tournament back', async ({ page }) => {
  await become(page, ownerApi)
  await page.goto(`/admin/tournaments/${tournamentId}/edit`)
  await page.getByRole('button', { name: `Retirer ${coAdmin.displayName}` }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Supprimer' }).click()
  await expect(page.getByRole('button', { name: /^Retirer/ })).toHaveCount(0)

  const refused = await coAdminApi.patch(`/api/tournaments/${tournamentId}`, {
    data: { name: 'Hijacked' },
  })
  expect(refused.status()).toBe(403)
})

import { test, expect, request, type APIRequestContext } from '@playwright/test'
import { API_URL, USERS, ADMIN_STATE, PLAYER_STATE, PLAYER2_STATE } from './fixtures'

/** Who sees whom: organizations scope players and competitions. */
test.describe.configure({ mode: 'serial' })

const ORG = `Club ${Date.now()}`
let admin: APIRequestContext
let player: APIRequestContext
let outsider: APIRequestContext
let orgId: string
let tournamentId: string

const api = (storageState: string) => request.newContext({ baseURL: API_URL, storageState })

test.beforeAll(async () => {
  admin = await api(ADMIN_STATE)
  player = await api(PLAYER_STATE)
  outsider = await api(PLAYER2_STATE)
  const res = await admin.post('/api/admin/organizations', { data: { name: ORG } })
  expect(res.status()).toBe(201)
  orgId = (await res.json()).id
})

test.afterAll(async () => {
  if (tournamentId) await admin.delete(`/api/tournaments/${tournamentId}`)
  const members = await (await admin.get(`/api/admin/organizations/${orgId}/members`)).json()
  for (const { userId } of members) {
    await admin.delete(`/api/admin/organizations/${orgId}/members/${userId}`)
  }
})

test('a player sharing nothing with the viewer is hidden', async ({ page }) => {
  // The admin plays in no seeded competition; the other players share one with player1.
  const search = (q: string) => player.get(`/api/users/search?q=${encodeURIComponent(q)}`)
  expect(await (await search(USERS.admin.displayName)).json()).toEqual([])
  expect(await (await search(USERS.player2.displayName)).json()).toHaveLength(1)
  for (const path of ['', '/stats', '/badges', '/tournaments']) {
    expect((await player.get(`/api/users/${USERS.admin.appUserId}${path}`)).status()).toBe(404)
  }

  await page.goto('/settings')
  await expect(page.getByTestId('my-groups')).not.toContainText(ORG)
})

test.describe('as a super admin', () => {
  test.use({ storageState: ADMIN_STATE })

  test('every user is added to an organization at once', async ({ page }) => {
    await page.goto('/admin/organizations')
    await page
      .getByRole('row', { name: new RegExp(ORG) })
      .getByRole('button', { name: 'Gérer' })
      .click()
    const toggle = page.getByTestId('toggle-all-users')
    await toggle.click()
    await expect(toggle).toHaveText('Tout désélectionner')
    await page.getByRole('dialog').getByRole('button', { name: 'Ajouter', exact: true }).click()
    await expect(page.getByTestId('toggle-all-users')).toHaveCount(0)

    const members = await (await admin.get(`/api/admin/organizations/${orgId}/members`)).json()
    const ids = members.map((m: { userId: string }) => m.userId)
    expect(ids).toEqual(expect.arrayContaining(Object.values(USERS).map((u) => u.appUserId)))
  })
})

test('members of the same organization see each other, and their group', async ({ page }) => {
  expect((await player.get(`/api/users/${USERS.admin.appUserId}`)).status()).toBe(200)
  await page.goto('/settings')
  await expect(page.getByTestId('my-groups')).toContainText(ORG)
})

test('a tournament created for an organization is closed to outsiders', async () => {
  await admin.delete(`/api/admin/organizations/${orgId}/members/${USERS.player2.appUserId}`)
  const res = await admin.post('/api/tournaments', {
    data: {
      name: `Privé ${ORG}`,
      mode: 'championship',
      teamMode: 'flex',
      minTeamSize: 1,
      maxTeamSize: 1,
      startDate: '2030-03-01',
      endDate: '2030-03-30',
      organizationId: orgId,
    },
  })
  expect(res.status(), await res.text()).toBe(201)
  const created = await res.json()
  tournamentId = created.id
  expect(created.organizationId).toBe(orgId)

  expect((await player.get(`/api/tournaments/${tournamentId}`)).status()).toBe(200)
  expect((await outsider.get(`/api/tournaments/${tournamentId}`)).status()).toBe(403)
})

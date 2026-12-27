import { test, expect, request } from '@playwright/test'
import { API_URL, ADMIN_STATE, USERS } from './fixtures'

test.use({ storageState: ADMIN_STATE })

for (const width of [390, 768, 1024, 1280, 1536, 1920]) {
  test(`the user list keeps its actions on screen at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/admin/users')
    const row = page.getByRole('row', { name: new RegExp(USERS.player1.displayName) })
    await expect(row).toBeVisible()

    const table = page.getByRole('table').locator('..')
    expect(await table.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0)
    const action =
      width < 640
        ? row.getByRole('button', { name: 'Actions' })
        : row.getByRole('button', { name: 'Supprimer définitivement' })
    // Vertically only: the table has no sideways scroll left, as checked above.
    await action.scrollIntoViewIfNeeded()
    await expect(action).toBeInViewport({ ratio: 1 })
  })
}

test('the actions stay in view when a table does scroll sideways', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 900 })
  await page.goto('/admin/users')
  await expect(page.getByRole('row').nth(1)).toBeVisible()
  await page.addStyleTag({ content: 'table { min-width: 1600px !important }' })
  await expect(page.locator('tbody tr').first().getByRole('link')).toBeInViewport({ ratio: 1 })
})

test('a finished season can still be edited', async ({ page }) => {
  // Ends a throwaway season rather than a seeded season the other specs play in.
  const api = await request.newContext({ baseURL: API_URL, storageState: ADMIN_STATE })
  const name = `Saison close ${Date.now()}`
  // Its own discipline: only one season runs at a time in each.
  const discipline = await api.post('/api/disciplines', { data: { name } })
  expect(discipline.status(), await discipline.text()).toBe(201)
  const created = await api.post('/api/ranked/seasons', {
    data: {
      name,
      disciplineId: (await discipline.json()).id,
      startDate: '2020-01-01',
      endDate: '2020-02-01',
      minTeamSize: 1,
      maxTeamSize: 1,
      baseMmr: 1000,
      kFactor: 32,
      placementMatches: 5,
      usePreviousMmr: false,
      softResetFactor: 0,
      allowAsymmetricMatches: false,
      tierScalingMode: 'keep',
    },
  })
  expect(created.status(), await created.text()).toBe(201)
  const body = await created.json()
  const id = body.id ?? body.tournamentId ?? body.tournament?.id
  for (const step of ['start', 'end']) {
    const res = await api.post(`/api/ranked/seasons/${id}/${step}`)
    expect(res.ok(), await res.text()).toBe(true)
  }

  // Starting and ending it stamped today on both dates, which the form refuses.
  const dated = await api.patch(`/api/ranked/seasons/${id}`, { data: { startDate: '2020-01-01' } })
  expect(dated.ok(), await dated.text()).toBe(true)

  await page.goto('/admin/ranked')
  const row = page.getByRole('row', { name: new RegExp(name) })
  await expect(row).toContainText('Termin')
  await row.getByRole('link', { name: 'Modifier' }).click()
  await expect(page).toHaveURL(`/admin/ranked/${id}/edit`)
  const field = page.getByLabel('Nom', { exact: false }).first()
  await expect(field).toHaveValue(name)
  await field.fill(`${name} bis`)
  await page.getByRole('button', { name: 'Mettre à jour' }).click()
  await expect(page).toHaveURL('/admin/ranked')
  await expect(page.getByRole('row', { name: new RegExp(`${name} bis`) })).toBeVisible()
})

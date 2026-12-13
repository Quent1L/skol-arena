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

  test('a player challenges another from their profile, who accepts it', async ({
    page,
    browser,
  }) => {
    await page.goto(`/players/${USERS.player2.appUserId}?tournamentId=${SEASON_ID}`)
    await page.locator('[data-test="challenge-button"]').click()

    // The opponent comes preselected: straight on to the terms.
    await page.locator('[data-test="challenge-next"]').click()
    await expect(page.locator('[data-test="challenge-preview"]')).toBeVisible()
    await page.locator('[data-test="challenge-send"]').click()
    await expect(page.locator('[data-test="challenge-detail"]')).toBeVisible()
    await expect(page.locator('[data-test="challenge-status"]')).toContainText('En attente')

    const opponent = await openAs(browser, PLAYER2_STATE)
    await opponent.goto(`/tournaments/${SEASON_ID}/matches?matchesSub=challenges`)
    const toAnswer = opponent.locator('[data-test="challenges-to-answer"]')
    await toAnswer.getByRole('button', { name: 'Accepter' }).click()

    const mine = opponent.locator('[data-test="challenges-mine"]')
    await expect(mine.locator('[data-test="challenge-score"]')).toHaveCount(2)
    await expect(mine.locator('[data-won="true"]')).toHaveCount(0)
    await expect(toAnswer).toHaveCount(0)
    await opponent.context().close()
  })
})

/**
 * A whole series, on a season of its own: the series moves MMR and spends the weekly quota,
 * which must not leak into the seeded season the other specs read.
 */
test.describe('a challenge series', () => {
  test.use({ storageState: PLAYER_STATE })

  let admin: APIRequestContext
  let player1: APIRequestContext
  let player2: APIRequestContext
  let seasonId: string

  test.beforeAll(async () => {
    admin = await apiAs(ADMIN_STATE)
    player1 = await apiAs(PLAYER_STATE)
    player2 = await apiAs(PLAYER2_STATE)
    // One running season per discipline: the series gets a discipline of its own too.
    const run = Date.now()
    const discipline = await admin.post('/api/disciplines', { data: { name: `Duel ${run}` } })
    expect(discipline.ok(), await discipline.text()).toBe(true)
    const today = new Date().toISOString().slice(0, 10)
    const created = await admin.post('/api/ranked/seasons', {
      data: {
        name: `Challenge series ${run}`,
        disciplineId: ((await discipline.json()) as { id: string }).id,
        startDate: today,
        endDate: new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10),
        minTeamSize: 1,
        maxTeamSize: 1,
        baseMmr: 1000,
        kFactor: 32,
        placementMatches: 0,
        usePreviousMmr: false,
        softResetFactor: 0,
        allowAsymmetricMatches: false,
        tierScalingMode: 'keep',
        challengeEnabled: true,
      },
    })
    expect(created.ok(), await created.text()).toBe(true)
    // The documented season, flat: the admin form reads the new id straight from it.
    const season = (await created.json()) as { id: string; status: string; rankedConfig: unknown }
    expect(season.rankedConfig).toMatchObject({ challengeEnabled: true })
    seasonId = season.id
    if (season.status === 'draft') {
      const started = await admin.post(`/api/ranked/seasons/${seasonId}/start`)
      expect(started.ok(), await started.text()).toBe(true)
    }
    for (const user of [USERS.player1, USERS.player2]) {
      const added = await admin.post(`/api/tournaments/${seasonId}/participants/add`, {
        data: { userId: user.appUserId },
      })
      expect(added.ok(), await added.text()).toBe(true)
    }
  })

  test.afterAll(async () => {
    for (const ctx of [admin, player1, player2]) await ctx.dispose()
  })

  /** Player One beats Player Two, in a match that counts for the challenge. */
  async function winLinkedMatch(challengeId: string, minutesFromNow: number) {
    const playedAt = new Date(Date.now() + minutesFromNow * 60_000)
    playedAt.setSeconds(0, 0)
    const res = await player1.post('/api/matches', {
      data: {
        tournamentId: seasonId,
        playedAt: playedAt.toISOString(),
        status: 'reported',
        scoreA: 5,
        scoreB: 2,
        winnerPosition: 1,
        challengeId,
        sides: [
          { position: 1, playerIds: [USERS.player1.appUserId] },
          { position: 2, playerIds: [USERS.player2.appUserId] },
        ],
      },
    })
    expect(res.ok(), `match creation failed: ${res.status()} ${await res.text()}`).toBe(true)
    const { id } = (await res.json()) as { id: string }
    const finalized = await admin.post(`/api/matches/${id}/finalize`, {
      data: { finalizationReason: 'admin_override' },
    })
    expect(finalized.ok(), await finalized.text()).toBe(true)
  }

  test('an admin sets one up for two players, who both have to accept', async ({ browser }) => {
    const phone = await browser.newContext({
      storageState: ADMIN_STATE,
      baseURL: 'http://localhost:5173',
      locale: 'fr-FR',
      serviceWorkers: 'block',
      screen: { width: 390, height: 500 },
      viewport: { width: 390, height: 500 },
    })
    const page = await phone.newPage()
    await page.goto(`/tournaments/${seasonId}/matches?matchesSub=challenges`)
    await page.locator('[data-test="challenge-create-for-others"]').click()

    await page.getByRole('button', { name: 'Ajouter des joueurs' }).click()
    const picker = page.getByRole('dialog')
    await picker.getByText(USERS.player1.displayName).click()
    await picker.getByText(USERS.player2.displayName).click()
    await picker.getByRole('button', { name: 'Terminer' }).click()
    await page.locator('[data-test="challenge-next"]').click()
    // Both can send a challenge: the admin says whose it is.
    await page
      .locator('[data-test="challenge-challenger"]')
      .getByText(USERS.player1.displayName)
      .click()
    await page.locator('[data-test="challenge-next"]').click()
    await expect(page.locator('[data-test="challenge-preview"]')).toContainText(
      USERS.player1.displayName,
    )
    await page.locator('[data-test="challenge-send"]').click()
    await expect(page.locator('[data-test="challenge-status"]')).toContainText('En attente')
    const id = page.url().split('/').pop()!

    // Scrolled under the sticky title bar, an avatar must not paint over it.
    const covered = await page.evaluate(() => {
      const bar = document.querySelector('[data-test="challenge-status"]')!.closest('.sticky')!
      const avatar = document.querySelector('[data-test="challenge-detail"] .isolate')!
      const barBox = bar.getBoundingClientRect()
      window.scrollBy(0, avatar.getBoundingClientRect().top - barBox.top)
      const box = avatar.getBoundingClientRect()
      const hit = document.elementFromPoint(
        box.left + box.width / 2,
        bar.getBoundingClientRect().top + 10,
      )
      return { overlaps: box.top < bar.getBoundingClientRect().bottom, onTop: bar.contains(hit) }
    })
    expect(covered).toEqual({ overlaps: true, onTop: true })

    const status = async (res: Promise<{ json(): Promise<unknown> }>) =>
      ((await (await res).json()) as { status: string }).status
    expect(await status(player2.post(`/api/challenges/${id}/accept`))).toBe('pending')
    expect(await status(player1.post(`/api/challenges/${id}/accept`))).toBe('active')
    // Gives the weekly challenge back to Player One for the series below.
    expect(await status(admin.post(`/api/challenges/${id}/cancel`))).toBe('admin_cancelled')
    await phone.close()
  })

  test('two linked wins settle a Bo3 and the winner sees it completed', async ({ page }) => {
    const sent = await player1.post(`/api/tournaments/${seasonId}/challenges`, {
      data: { opponentIds: [USERS.player2.appUserId], format: 'bo3', stake: 40 },
    })
    expect(sent.ok(), await sent.text()).toBe(true)
    const { id: challengeId, stakeA } = (await sent.json()) as { id: string; stakeA: number }
    expect((await player2.post(`/api/challenges/${challengeId}/accept`)).ok()).toBe(true)

    // Recorded from the challenge, a match has its sides set: date, then result.
    await page.goto(`/tournaments/${seasonId}/challenges/${challengeId}`)
    await page.locator('[data-test="challenge-record-match"]').click()
    await page.getByRole('button', { name: 'Maintenant' }).click()
    await expect(page.getByText('Étape 1 sur 2')).toBeVisible()
    await page.getByRole('button', { name: 'Suivant' }).click()
    await expect(page.locator('[data-test="challenge-link"]')).toBeVisible()

    await winLinkedMatch(challengeId, 2)
    await winLinkedMatch(challengeId, 4)

    // The series is settled by the MMR replay, which runs in the background.
    await expect
      .poll(async () => {
        const res = await player1.get(`/api/challenges/${challengeId}`)
        return ((await res.json()) as { status: string }).status
      })
      .toBe('completed')

    await page.goto(`/tournaments/${seasonId}/challenges/${challengeId}`)
    const card = page.locator('[data-test="challenge-detail"]')
    await expect(card.locator('[data-test="challenge-status"]')).toContainText('Terminé')
    await expect(card.locator('[data-test="challenge-score"] [data-won="true"]')).toHaveCount(2)
    await expect(card.locator('[data-test="challenge-side-stakes"]').first()).toContainText(
      `+${stakeA}`,
    )

    // The challenger's weekly challenge is spent; the opponent, who only accepted, keeps theirs.
    await page.goto(`/tournaments/${seasonId}/matches?matchesSub=challenges`)
    await expect(page.locator('[data-test="challenge-quota-used"]')).toContainText(/lundi \d+/)
    const summary = await player2.get(`/api/tournaments/${seasonId}/challenges/summary`)
    expect(((await summary.json()) as { blockers: string[] }).blockers).toEqual([])

    // On the opponent's profile filtered on the season, the button stays, but says the
    // weekly challenge is spent.
    await page.goto(`/players/${USERS.player2.appUserId}?tournamentId=${seasonId}`)
    await expect(page.locator('[data-test="challenge-button"]')).toBeDisabled()
    await expect(page.locator('[data-test="challenge-blocked"]')).toBeVisible()
  })
})

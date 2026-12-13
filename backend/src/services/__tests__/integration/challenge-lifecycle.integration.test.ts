import { describe, it, expect, beforeAll, beforeEach, afterAll } from "bun:test";
import { createTestDatabase, closeTestDatabase } from "../../../config/test-database";
import type { PgliteDatabase } from "drizzle-orm/pglite";
import * as schema from "../../../db/schema";

// Initialize the test database BEFORE any imports that use `db`.
const testDb: PgliteDatabase<typeof schema> = await createTestDatabase();

import { challengeService } from "../../challenge.service";
import { matchService } from "../../match.service";
import { notificationService } from "../../notification.service";
import { notificationActionService } from "../../notification-action.service";
import {
  appUsers,
  challengeResults,
  challenges,
  matches,
  notifications,
  playerMmr,
  rankedSeasonConfigs,
  tournamentParticipants,
  tournaments,
  user as betterAuthUser,
} from "../../../db/schema";
import { and, eq } from "drizzle-orm";

describe("Challenge lifecycle (integration)", () => {
  let adminId: string;
  let seasonId: string;
  let [ann, bob, cid, dan, eve] = ["", "", "", "", ""];

  async function createPlayer(name: string, role: "player" | "super_admin" = "player") {
    const suffix = `${name}-${crypto.randomUUID()}`;
    const [authUser] = await testDb
      .insert(betterAuthUser)
      .values({ id: `auth-${suffix}`, name, email: `${suffix}@example.com`, emailVerified: true })
      .returning();
    const [appUser] = await testDb
      .insert(appUsers)
      .values({ displayName: name, shortName: name.slice(0, 3), externalId: authUser.id, role })
      .returning();
    return appUser.id;
  }

  async function enrol(playerId: string, mmr: number, played = 10) {
    await testDb.insert(tournamentParticipants).values({ tournamentId: seasonId, userId: playerId });
    await testDb
      .insert(playerMmr)
      .values({ seasonId, playerId, currentMmr: mmr, matchesPlayed: played, wins: played, losses: 0, draws: 0 });
  }

  const send = (from: string, opponents: string[], partnerId?: string) =>
    challengeService.create(seasonId, from, { opponentIds: opponents, partnerId, format: "bo3", stake: 40 });

  beforeAll(async () => {
    adminId = await createPlayer("Admin", "super_admin");
    [ann, bob, cid, dan, eve] = await Promise.all(["Ann", "Bob", "Cid", "Dan", "Eve"].map((n) => createPlayer(n)));
    const [season] = await testDb
      .insert(tournaments)
      .values({
        name: `Challenges ${crypto.randomUUID()}`,
        mode: "ranked",
        teamMode: "flex",
        minTeamSize: 1,
        maxTeamSize: 2,
        startDate: "2026-01-01",
        endDate: "2026-12-31",
        status: "ongoing",
        createdBy: adminId,
      })
      .returning();
    seasonId = season.id;
    await testDb
      .insert(rankedSeasonConfigs)
      .values({ tournamentId: seasonId, placementMatches: 5, challengeEnabled: true });
    await enrol(ann, 1200);
    await enrol(bob, 1000);
    await enrol(cid, 1000);
    await enrol(dan, 1000);
    await enrol(eve, 1000, 2); // still in placement
  });

  beforeEach(async () => {
    await testDb.delete(notifications);
    await testDb.delete(challenges);
  });

  afterAll(async () => {
    await closeTestDatabase();
  });

  it("prices the invitation on current MMR and refuses a second pending challenge", async () => {
    const sent = await send(ann, [bob]);
    expect(sent.status).toBe("pending");
    // 1200 vs 1000 is ~76% per match: the spec's Bo3 example, 6 / 34.
    expect([sent.stakeA, sent.stakeB]).toEqual([6, 34]);
    await expect(send(ann, [cid])).rejects.toMatchObject({ code: "CHALLENGE_PENDING_SENT" });
  });

  it("freezes the terms when the challenge is sent, whatever the MMR does before it is accepted", async () => {
    const sent = await send(ann, [bob]);
    // Ann loses ground before Bob answers: the terms Bob is shown must not move.
    await testDb
      .update(playerMmr)
      .set({ currentMmr: 900 })
      .where(and(eq(playerMmr.seasonId, seasonId), eq(playerMmr.playerId, ann)));
    const accepted = await challengeService.accept(sent.id, bob);
    expect([accepted.stakeA, accepted.stakeB, accepted.winProbabilityA]).toEqual([
      sent.stakeA,
      sent.stakeB,
      sent.winProbabilityA,
    ]);
    await testDb
      .update(playerMmr)
      .set({ currentMmr: 1200 })
      .where(and(eq(playerMmr.seasonId, seasonId), eq(playerMmr.playerId, ann)));
  });

  it("goes active on the last answer and leaves the other invitations open", async () => {
    const first = await send(ann, [bob]);
    const other = await send(cid, [bob]);
    const accepted = await challengeService.accept(first.id, bob);

    expect(accepted.status).toBe("active");
    expect(accepted.deadline!.getTime() - accepted.acceptedAt!.getTime()).toBe(14 * 86_400_000);
    expect((await challengeService.accept(other.id, bob)).status).toBe("active");
  });

  it("spends the weekly challenge of whoever sent it, never of those who accept", async () => {
    const sent = await send(ann, [cid, dan], bob);
    expect((await challengeService.getSummary(seasonId, ann)).quota!.weeklyUsed).toBe(0);
    for (const id of [bob, cid, dan]) await challengeService.accept(sent.id, id);

    const { quota, blockers } = await challengeService.getSummary(seasonId, ann);
    expect(quota).toMatchObject({ weeklyUsed: 1, weeklyMax: 1, active: 1, maxActive: 2 });
    expect(quota!.weeklyResetsAt.getTime()).toBeGreaterThan(Date.now());
    expect(blockers).toEqual(["quota_used"]);
    await expect(send(ann, [bob])).rejects.toMatchObject({ code: "CHALLENGE_QUOTA_USED" });

    for (const id of [bob, cid, dan]) {
      const summary = await challengeService.getSummary(seasonId, id);
      expect([summary.quota!.weeklyUsed, summary.blockers]).toEqual([0, []]);
    }
    // Ann can no longer send, but can still be challenged and accept.
    const { players, challengers } = await challengeService.getAvailability(seasonId, cid);
    expect(players).toEqual([{ id: eve, blockers: ["in_placement"] }]);
    expect(challengers).toEqual([{ id: ann, blockers: ["quota_used"] }]);
    const received = await send(bob, [ann]);
    expect((await challengeService.getAvailability(seasonId, cid)).challengers).toEqual(
      expect.arrayContaining([
        { id: ann, blockers: ["quota_used"] },
        { id: bob, blockers: ["pending_sent"] },
      ]),
    );
    expect((await challengeService.accept(received.id, ann)).status).toBe("active");
  });

  it("needs the partner's answer in 2v2 and records an admin acceptance", async () => {
    const sent = await send(ann, [cid, dan], bob);
    await challengeService.accept(sent.id, cid);
    await challengeService.accept(sent.id, dan);
    expect((await challengeService.getDetail(sent.id, ann)).status).toBe("pending");

    const done = await challengeService.acceptOnBehalf(sent.id, adminId, bob);
    expect(done.status).toBe("active");
    expect(done.participants.find((p) => p.id === bob)?.acceptedByAdmin?.id).toBe(adminId);
    const told = await testDb.select().from(notifications).where(eq(notifications.challengeId, sent.id));
    expect(told.some((n) => n.userId === bob && n.titleKey.includes("ACCEPTED_BY_ADMIN"))).toBe(true);
  });

  it("refuses uneven sides, players in placement and duplicates", async () => {
    await expect(send(ann, [bob, cid])).rejects.toMatchObject({ code: "CHALLENGE_INVALID_SIDES" });
    await expect(send(ann, [eve])).rejects.toMatchObject({ code: "CHALLENGE_PLAYER_IN_PLACEMENT" });
    await send(ann, [bob]);
    await expect(send(bob, [ann])).rejects.toMatchObject({ code: "CHALLENGE_ALREADY_EXISTS" });
  });

  it("closes on decline and on withdraw, and only the right people may do either", async () => {
    const declined = await send(ann, [bob]);
    await expect(challengeService.decline(declined.id, ann)).rejects.toMatchObject({ code: "CHALLENGE_NOT_ALLOWED" });
    expect((await challengeService.decline(declined.id, bob)).status).toBe("declined");

    const withdrawn = await send(ann, [bob]);
    await expect(challengeService.withdraw(withdrawn.id, bob)).rejects.toMatchObject({
      code: "CHALLENGE_NOT_ALLOWED",
    });
    expect((await challengeService.withdraw(withdrawn.id, ann)).status).toBe("withdrawn");
  });

  it("gives the quota back when an admin cancels an accepted challenge", async () => {
    const sent = await send(ann, [bob]);
    await challengeService.accept(sent.id, bob);
    await expect(challengeService.adminCancel(sent.id, ann)).rejects.toMatchObject({ code: "CHALLENGE_NOT_ALLOWED" });
    expect((await challengeService.adminCancel(sent.id, adminId)).status).toBe("admin_cancelled");

    const again = await send(ann, [bob]);
    expect((await challengeService.accept(again.id, bob)).status).toBe("active");
  });

  it("reads a challenge's notifications once it is opened, or once its deciding match is seen", async () => {
    const unread = async (userId: string) =>
      (await notificationService.getForUser(userId)).data.filter((n) => !n.isRead).map((n) => n.titleKey);
    const sent = await send(ann, [bob]);
    const other = await send(cid, [bob]);
    expect(await notificationService.markChallengeRead(bob, sent.id)).toHaveLength(1);
    // Cid's invitation is another challenge; Ann's, though read, still awaits its answer.
    expect(await unread(bob)).toEqual(["notifications.CHALLENGE_RECEIVED_TITLE"]);
    const { data } = await notificationService.getForUser(bob);
    expect(data.every((n) => !n.actionResolved)).toBe(true);

    await challengeService.accept(sent.id, bob);
    await notificationService.markChallengeRead(bob, other.id);
    expect(await unread(bob)).toEqual(["notifications.CHALLENGE_ACCEPTED_TITLE"]);

    const played = { tournamentId: seasonId, status: "finalized" as const, playedAt: new Date() };
    const [first, decider] = await testDb
      .insert(matches)
      .values([
        { ...played, challengeId: sent.id },
        { ...played, challengeId: sent.id },
      ])
      .returning();
    await testDb
      .update(challengeResults)
      .set({ winnerSide: "A", deciderMatchId: decider.id })
      .where(eq(challengeResults.challengeId, sent.id));
    expect(await notificationService.markDecidedChallengesRead(bob, [first.id])).toEqual([]);
    expect(await notificationService.markDecidedChallengesRead(bob, [first.id, decider.id])).toHaveLength(1);
    expect(await unread(bob)).toEqual([]);
    expect(await unread(ann)).toEqual(["notifications.CHALLENGE_ACCEPTED_TITLE"]);
  });

  describe("sent by an admin for other players", () => {
    const sendFor = (actor: string, challengerId: string, opponentIds: string[], partnerId?: string) =>
      challengeService.create(seasonId, actor, { challengerId, opponentIds, partnerId, format: "bo3", stake: 40 });
    const pendingIds = (c: Awaited<ReturnType<typeof sendFor>>) =>
      c.participants.filter((p) => p.response === "pending").map((p) => p.id);

    it("asks everyone, the named challenger included, and uses the challenger's quota alone", async () => {
      const sent = await sendFor(adminId, ann, [bob]);
      expect([sent.status, sent.challengerId]).toEqual(["pending", ann]);
      expect(pendingIds(sent).sort()).toEqual([ann, bob].sort());

      const told = await testDb.select().from(notifications).where(eq(notifications.challengeId, sent.id));
      expect(told.map((n) => n.userId).sort()).toEqual([ann, bob].sort());
      for (const n of told) {
        expect(n).toMatchObject({ titleKey: "notifications.CHALLENGE_PROPOSED_TITLE", requiresAction: true });
        expect(n.translationParams).toMatchObject({ actorName: "Admin", challengerName: "Ann" });
      }

      expect((await challengeService.accept(sent.id, bob)).status).toBe("pending");
      expect((await challengeService.accept(sent.id, ann)).status).toBe("active");
      const used = async (id: string) => (await challengeService.getSummary(seasonId, id)).quota!.weeklyUsed;
      expect([await used(ann), await used(bob), await used(adminId)]).toEqual([1, 0, 0]);
      await expect(sendFor(adminId, ann, [cid])).rejects.toMatchObject({ code: "CHALLENGE_QUOTA_USED" });
    });

    it("counts an admin who plays in it as having accepted", async () => {
      await testDb.update(appUsers).set({ role: "super_admin" }).where(eq(appUsers.id, dan));
      try {
        const sent = await sendFor(dan, ann, [cid, dan], bob);
        expect(pendingIds(sent).sort()).toEqual([ann, bob, cid].sort());
      } finally {
        await testDb.update(appUsers).set({ role: "player" }).where(eq(appUsers.id, dan));
      }
    });

    it("is refused to a player, when pricing it as when sending it", async () => {
      const refused = { code: "CHALLENGE_NOT_ALLOWED" };
      await expect(sendFor(cid, ann, [bob])).rejects.toMatchObject(refused);
      await expect(challengeService.getEligibility(seasonId, cid, [bob], undefined, ann)).rejects.toMatchObject(
        refused,
      );
      const { blockers } = await challengeService.getEligibility(seasonId, adminId, [bob], undefined, ann);
      expect(blockers).toEqual([]);
    });

    it("can be declined by the named challenger, until they accept", async () => {
      const sent = await sendFor(adminId, ann, [bob]);
      expect((await challengeService.decline(sent.id, ann)).status).toBe("declined");

      const again = await sendFor(adminId, ann, [bob]);
      await challengeService.accept(again.id, ann);
      await expect(challengeService.decline(again.id, ann)).rejects.toMatchObject({ code: "CHALLENGE_NOT_ALLOWED" });
    });

    it("can be cancelled while it waits for answers, which frees the challenger", async () => {
      const sent = await sendFor(adminId, ann, [bob]);
      expect((await challengeService.adminCancel(sent.id, adminId)).status).toBe("admin_cancelled");
      expect((await send(ann, [bob])).status).toBe("pending");
    });
  });

  it("lapses past the answer delay, on read and through the sweep", async () => {
    const sent = await send(ann, [bob]);
    await testDb
      .update(challenges)
      .set({ respondBy: new Date(Date.now() - 1000) })
      .where(eq(challenges.id, sent.id));
    expect((await challengeService.getDetail(sent.id, ann)).status).toBe("lapsed");
    await expect(challengeService.accept(sent.id, bob)).rejects.toMatchObject({ code: "CHALLENGE_NOT_PENDING" });

    await challengeService.sweep();
    const [row] = await testDb.select().from(challenges).where(eq(challenges.id, sent.id));
    expect(row.status).toBe("lapsed");
  });

  it("links a match only between the challenge's sides, inside its window, while it is active", async () => {
    const sent = await send(ann, [bob]);
    const linkable = (sides: string[][], playedAt: Date, requireActive = true) =>
      challengeService.assertMatchLinkable(sent.id, seasonId, sides, { playedAt, requireActive });

    await expect(linkable([[ann], [bob]], new Date())).rejects.toMatchObject({ code: "CHALLENGE_MATCH_MISMATCH" });
    const accepted = await challengeService.accept(sent.id, bob);
    const during = new Date(accepted.acceptedAt!.getTime() + 60_000);

    await expect(linkable([[bob], [ann]], during)).resolves.toBeUndefined();
    await expect(linkable([[ann], [cid]], during)).rejects.toMatchObject({ code: "CHALLENGE_MATCH_MISMATCH" });
    const before = new Date(accepted.acceptedAt!.getTime() - 60_000);
    await expect(linkable([[ann], [bob]], before)).rejects.toMatchObject({ code: "CHALLENGE_MATCH_MISMATCH" });
    const after = new Date(accepted.deadline!.getTime() + 60_000);
    await expect(linkable([[ann], [bob]], after, false)).rejects.toMatchObject({ code: "CHALLENGE_MATCH_MISMATCH" });
  });

  it("takes a scheduled match out of the challenge when its result is dated outside the window", async () => {
    const sent = await send(ann, [bob]);
    const accepted = await challengeService.accept(sent.id, bob);
    // Accepted an hour ago, so both dates below are in the past.
    const acceptedAt = new Date(Date.now() - 3_600_000);
    await testDb.update(challenges).set({ acceptedAt }).where(eq(challenges.id, sent.id));

    const report = async (playedAt: Date) => {
      const match = await matchService.createMatch(
        {
          tournamentId: seasonId,
          challengeId: accepted.id,
          status: "scheduled",
          playedAt: new Date(Date.now() + 3_600_000).toISOString(),
          sides: [
            { position: 1, playerIds: [ann] },
            { position: 2, playerIds: [bob] },
          ],
        },
        ann,
      );
      const result = { status: "reported" as const, scoreA: 3, scoreB: 1, winnerPosition: 1 };
      await matchService.updateMatch(match!.id, { ...result, playedAt: playedAt.toISOString() }, ann);
      const [row] = await testDb.select().from(matches).where(eq(matches.id, match!.id));
      await testDb.delete(matches).where(eq(matches.id, match!.id));
      return row;
    };

    const inside = await report(new Date(acceptedAt.getTime() + 60_000));
    expect([inside.status, inside.challengeId]).toEqual(["reported", sent.id]);
    const outside = await report(new Date(acceptedAt.getTime() - 60_000));
    expect([outside.status, outside.challengeId]).toEqual(["reported", null]);
  });

  it("prices a player who has not played yet at the season's base MMR, not 0", async () => {
    const fred = await createPlayer("Fred");
    await testDb.insert(tournamentParticipants).values({ tournamentId: seasonId, userId: fred });
    const { terms } = await challengeService.getEligibility(seasonId, ann, [fred]);
    // Ann 1200 vs Fred at baseMmr 1000: the spec's 76% favourite, 6 / 34 over a Bo3 of 40.
    expect(terms.find((x) => x.format === "bo3" && x.stake === 40)).toMatchObject({ stakeA: 6, stakeB: 34 });
  });

  it("does not announce an expired series while a match played in time awaits validation", async () => {
    const sent = await send(ann, [bob]);
    await challengeService.accept(sent.id, bob);
    const [m] = await testDb
      .insert(matches)
      .values({ tournamentId: seasonId, status: "reported", playedAt: new Date(), challengeId: sent.id })
      .returning();
    await testDb
      .update(challenges)
      .set({ deadline: new Date(Date.now() + 1000) })
      .where(eq(challenges.id, sent.id));
    const later = new Date(Date.now() + 60_000);

    await challengeService.sweep(later);
    let [row] = await testDb.select().from(challenges).where(eq(challenges.id, sent.id));
    expect(row.expiryNotifiedAt).toBeNull();
    // Past the deadline, the pending match keeps the series active, in the ongoing section.
    await new Promise((r) => setTimeout(r, 1100));
    expect((await challengeService.getDetail(sent.id, ann)).status).toBe("active");
    const ongoing = await challengeService.list(seasonId, ann, { section: "ongoing", limit: 20, offset: 0 });
    expect(ongoing.data.map((c) => c.id)).toContain(sent.id);

    await testDb.update(matches).set({ status: "cancelled" }).where(eq(matches.id, m.id));
    await challengeService.sweep(later);
    [row] = await testDb.select().from(challenges).where(eq(challenges.id, sent.id));
    expect(row.expiryNotifiedAt).not.toBeNull();
    expect((await challengeService.getDetail(sent.id, ann)).status).toBe("expired");
  });

  it("lists invitations to answer, ongoing and finished challenges", async () => {
    const sent = await send(ann, [bob]);
    const toAnswer = await challengeService.list(seasonId, bob, { section: "to_answer", limit: 20, offset: 0 });
    expect(toAnswer.data.map((c) => c.id)).toEqual([sent.id]);
    const ongoing = await challengeService.list(seasonId, eve, { section: "ongoing", limit: 20, offset: 0 });
    expect(ongoing.data.map((c) => c.id)).toEqual([sent.id]);
    expect((await challengeService.getSummary(seasonId, bob)).toAnswerCount).toBe(1);
    expect((await challengeService.getSummary(seasonId, ann)).blockers).toEqual(["pending_sent"]);
  });

  it("keeps the cap on challenges in progress when a player accepts three at the same time", async () => {
    const sent = [await send(ann, [bob]), await send(cid, [bob]), await send(dan, [bob])];
    const outcomes = await Promise.allSettled(sent.map((c) => challengeService.accept(c.id, bob)));

    const refused = outcomes.filter((o) => o.status === "rejected");
    expect(refused.map((o) => o.reason.code)).toEqual(["CHALLENGE_TOO_MANY_ACTIVE"]);
  });

  it("counts the challenges a player agreed to, even while they wait for someone else", async () => {
    const first = await send(ann, [bob, dan], cid);
    const second = await send(dan, [bob, ann], cid);
    for (const { id } of [first, second]) await challengeService.accept(id, bob);
    expect((await challengeService.getDetail(second.id, bob)).status).toBe("pending");

    expect((await challengeService.getSummary(seasonId, bob)).quota!.active).toBe(2);
    const { players } = await challengeService.getAvailability(seasonId, ann);
    expect(players).toContainEqual({ id: bob, blockers: ["too_many_active"] });
    await expect(send(cid, [bob])).rejects.toMatchObject({ code: "CHALLENGE_TOO_MANY_ACTIVE" });

    // The challenge being accepted does not count against those who already agreed to it.
    for (const id of [cid, dan]) await challengeService.accept(first.id, id);
    expect((await challengeService.getDetail(first.id, bob)).status).toBe("active");

    // Closed before everyone answered, an invitation gives its place back.
    await challengeService.decline(second.id, ann);
    expect((await challengeService.getSummary(seasonId, bob)).quota!.active).toBe(1);
  });

  it("asks the invited players to answer, and stops asking once they did", async () => {
    const sent = await send(ann, [bob]);
    const inbox = async (userId: string) =>
      testDb
        .select()
        .from(notifications)
        .where(and(eq(notifications.challengeId, sent.id), eq(notifications.userId, userId)));

    const [invitation] = await inbox(bob);
    expect(invitation).toMatchObject({
      type: "CHALLENGE_RECEIVED",
      requiresAction: true,
      actionUrl: `/tournaments/${seasonId}/challenges/${sent.id}`,
    });
    expect(invitation.translationParams).toMatchObject({ challengerName: "Ann", format: "Bo3", stake: 40 });
    expect(await inbox(ann)).toHaveLength(0);
    const pending = () => notificationActionService.resolvePendingChallengeActions([{ ...invitation, matchId: null }]);
    expect((await pending()).has(invitation.id)).toBe(true);

    await challengeService.decline(sent.id, bob);
    expect((await pending()).size).toBe(0);
    const [told] = await inbox(ann);
    expect(told).toMatchObject({ type: "CHALLENGE_UPDATED", titleKey: "notifications.CHALLENGE_DECLINED_TITLE" });
  });

  it("tells every player when the series starts and when an admin cancels it", async () => {
    const sent = await send(ann, [bob]);
    await challengeService.accept(sent.id, bob);
    await challengeService.adminCancel(sent.id, adminId);
    const keys = (await testDb.select().from(notifications).where(eq(notifications.challengeId, sent.id)))
      .filter((n) => n.type === "CHALLENGE_UPDATED")
      .map(
        (n) => `${n.userId === ann ? "ann" : "bob"}:${n.titleKey.replace(/^notifications\.CHALLENGE_|_TITLE$/g, "")}`,
      )
      .sort();
    expect(keys).toEqual(["ann:ACCEPTED", "ann:ADMIN_CANCELLED", "bob:ACCEPTED", "bob:ADMIN_CANCELLED"]);
  });

  it("answers the eligibility of a challenge with every allowed term and what blocks it", async () => {
    const { terms, blockers, defaultStake } = await challengeService.getEligibility(seasonId, ann, [bob]);
    expect(defaultStake).toBe(40);
    expect(blockers).toEqual([]);
    expect(new Set(terms.map((x) => x.format))).toEqual(new Set(["bo1", "bo3", "bo5"]));
    for (const x of terms) expect(x.stakeA + x.stakeB).toBe(x.stake);

    const blocked = await challengeService.getEligibility(seasonId, ann, [eve]);
    expect(blocked.blockers.map((b) => b.blocker)).toEqual(["in_placement"]);
    expect(blocked.blockers[0].playerIds).toEqual([eve]);
  });
});

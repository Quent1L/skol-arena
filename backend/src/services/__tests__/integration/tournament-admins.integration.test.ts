import { describe, it, expect, beforeAll, afterAll, beforeEach } from "bun:test";
import { createTestDatabase, closeTestDatabase } from "../../../config/test-database";
import type { PgliteDatabase } from "drizzle-orm/pglite";
import { eq } from "drizzle-orm";
import * as schema from "../../../db/schema";

// Initialize the test database BEFORE any imports that use `db`.
const testDb: PgliteDatabase<typeof schema> = await createTestDatabase();

import {
  tournaments,
  tournamentAdmins,
  appUsers,
  gameRules,
  user as betterAuthUser,
  organizations,
} from "../../../db/schema";
import { tournamentService } from "../../tournament.service";
import { createTournamentRequestSchema } from "../../../schemas/tournament.schema";
import { ErrorCode } from "../../../types/errors";

type Role = "player" | "tournament_admin" | "super_admin";

describe("Tournament admins (integration)", () => {
  let ownerId: string;
  let coAdminId: string;
  let otherAdminId: string;
  let playerId: string;
  let superAdminId: string;
  let draftId: string;

  const suffix = () => `${Date.now()}-${Math.random().toString(16).slice(2)}`;

  async function createUser(name: string, role: Role) {
    const id = `auth-${name}-${suffix()}`;
    await testDb.insert(betterAuthUser).values({ id, name, email: `${id}@example.com`, emailVerified: true });
    const [created] = await testDb
      .insert(appUsers)
      .values({ displayName: name, shortName: name.slice(0, 3).toUpperCase(), externalId: id, role })
      .returning();
    return created!.id;
  }

  async function createDraft(organizationId: string | null = null) {
    const [created] = await testDb
      .insert(tournaments)
      .values({
        name: `Cup-${suffix()}`,
        mode: "championship",
        teamMode: "flex",
        minTeamSize: 1,
        maxTeamSize: 1,
        startDate: "2026-01-01",
        endDate: "2026-12-31",
        status: "draft",
        createdBy: ownerId,
        organizationId,
      })
      .returning();
    await testDb.insert(tournamentAdmins).values({ tournamentId: created!.id, userId: ownerId, role: "owner" });
    return created!.id;
  }

  const listedFor = async (id: string, role: Role) =>
    (await tournamentService.listTournaments(undefined, { id, role })).find((t) => t.id === draftId);

  beforeAll(async () => {
    ownerId = await createUser("Owner", "tournament_admin");
    coAdminId = await createUser("Coadmin", "tournament_admin");
    otherAdminId = await createUser("Zother", "tournament_admin");
    playerId = await createUser("Player", "player");
    superAdminId = await createUser("Super", "super_admin");
  });

  beforeEach(async () => {
    draftId = await createDraft();
  });

  afterAll(async () => {
    await closeTestDatabase();
  });

  it("hands the tournament to a co-admin, then takes it back", async () => {
    expect(await listedFor(coAdminId, "tournament_admin")).toBeUndefined();

    const admins = await tournamentService.addCoAdmin(draftId, ownerId, coAdminId);
    expect(admins.map((a) => [a.userId, a.role])).toEqual([
      [ownerId, "owner"],
      [coAdminId, "co_admin"],
    ]);
    expect(await tournamentService.canManageTournament(draftId, coAdminId)).toBe(true);
    expect((await listedFor(coAdminId, "tournament_admin"))?.canManage).toBe(true);
    expect(await listedFor(otherAdminId, "tournament_admin")).toBeUndefined();

    await tournamentService.removeCoAdmin(draftId, ownerId, coAdminId);
    expect(await tournamentService.canManageTournament(draftId, coAdminId)).toBe(false);
    expect(await listedFor(coAdminId, "tournament_admin")).toBeUndefined();
  });

  it("leaves the choice of co-admins to the owner and super admins", async () => {
    await tournamentService.addCoAdmin(draftId, superAdminId, coAdminId);
    const forbidden = { code: ErrorCode.INSUFFICIENT_PERMISSIONS };

    await expect(tournamentService.addCoAdmin(draftId, coAdminId, otherAdminId)).rejects.toMatchObject(forbidden);
    await expect(tournamentService.removeCoAdmin(draftId, coAdminId, coAdminId)).rejects.toMatchObject(forbidden);
    await expect(tournamentService.addCoAdmin(draftId, otherAdminId, otherAdminId)).rejects.toMatchObject(forbidden);
    await expect(tournamentService.listAdmins(draftId, otherAdminId)).rejects.toMatchObject(forbidden);
    expect(await tournamentService.listAdmins(draftId, coAdminId)).toHaveLength(2);
  });

  it("refuses a player, a duplicate, and removing the owner", async () => {
    await expect(tournamentService.addCoAdmin(draftId, ownerId, playerId)).rejects.toMatchObject({
      code: ErrorCode.TOURNAMENT_ADMIN_ROLE_REQUIRED,
    });
    await expect(tournamentService.addCoAdmin(draftId, superAdminId, ownerId)).rejects.toMatchObject({
      code: ErrorCode.TOURNAMENT_ADMIN_ALREADY_ADDED,
    });
    await expect(tournamentService.removeCoAdmin(draftId, superAdminId, ownerId)).rejects.toMatchObject({
      code: ErrorCode.TOURNAMENT_ADMIN_NOT_FOUND,
    });
  });

  it("refuses someone outside the tournament's organization", async () => {
    const [org] = await testDb
      .insert(organizations)
      .values({ name: `Org-${suffix()}`, createdBy: superAdminId })
      .returning();
    const scopedId = await createDraft(org!.id);
    await expect(tournamentService.addCoAdmin(scopedId, ownerId, coAdminId)).rejects.toMatchObject({
      code: ErrorCode.TOURNAMENT_ADMIN_NOT_IN_ORGANIZATION,
    });
  });

  it("creates a tournament inside its organization, for a super admin only", async () => {
    const [org] = await testDb
      .insert(organizations)
      .values({ name: `Org-${suffix()}`, createdBy: superAdminId })
      .returning();
    const input = {
      name: `Private-${suffix()}`,
      mode: "championship" as const,
      teamMode: "flex" as const,
      minTeamSize: 1,
      maxTeamSize: 1,
      startDate: "2026-01-01",
      endDate: "2026-12-31",
      organizationId: org!.id,
    };

    const created = await tournamentService.createTournament({ ...input, createdBy: superAdminId });
    expect((await tournamentService.getTournamentById(created!.id)).organizationId).toBe(org!.id);
    await expect(tournamentService.createTournament({ ...input, createdBy: ownerId })).rejects.toMatchObject({
      code: ErrorCode.INSUFFICIENT_PERMISSIONS,
    });
  });

  it("creates a tournament with its game rules, and refuses unknown ones", async () => {
    const [rule] = await testDb
      .insert(gameRules)
      .values({ title: `Rules-${suffix()}`, content: "<p>Play fair</p>", createdBy: superAdminId })
      .returning();
    // Through the request schema: it used to strip the field before the service saw it.
    const parse = (rulesId: string) =>
      createTournamentRequestSchema.parse({
        name: `Ruled-${suffix()}`,
        mode: "championship",
        teamMode: "flex",
        minTeamSize: 1,
        maxTeamSize: 1,
        startDate: "2026-01-01",
        endDate: "2026-12-31",
        rulesId,
      });

    const created = await tournamentService.createTournament({ ...parse(rule!.id), createdBy: superAdminId });
    expect((await tournamentService.getTournamentById(created!.id)).rulesId).toBe(rule!.id);
    await expect(
      tournamentService.createTournament({ ...parse(crypto.randomUUID()), createdBy: superAdminId }),
    ).rejects.toMatchObject({ code: ErrorCode.GAME_RULE_NOT_FOUND });
  });

  it("stops counting an admin whose account lost the role", async () => {
    await tournamentService.addCoAdmin(draftId, ownerId, coAdminId);
    await testDb.update(appUsers).set({ role: "player" }).where(eq(appUsers.id, coAdminId));
    try {
      expect(await tournamentService.canManageTournament(draftId, coAdminId)).toBe(false);
    } finally {
      await testDb.update(appUsers).set({ role: "tournament_admin" }).where(eq(appUsers.id, coAdminId));
    }
  });
});

import { describe, it, expect, beforeAll, beforeEach, afterAll } from "bun:test";
import { createTestDatabase, closeTestDatabase } from "../../../config/test-database";
import * as schema from "../../../db/schema";

// Initialize the test database BEFORE any imports that use `db`.
const testDb = await createTestDatabase();

import { eq } from "drizzle-orm";
import { MCP_PERMISSIONS, type CreateRuleData, type McpPermission, type UserRole } from "@skol-arena/shared";
import mcp from "../../../routes/mcp.route";
import { MCP_TOOLS } from "../../../mcp/server";
import { ErrorCode } from "../../../types/errors";
import { mcpAccessService } from "../../mcp-access.service";
import { messageRuleService } from "../../message-rule.service";
import { seedPlayer, seedRankedSeason } from "../helpers/ranked-season-test-helpers";

const message = (overrides: Partial<CreateRuleData> = {}): CreateRuleData => ({
  triggerEvent: "match_submitted",
  type: "message",
  scope: "global",
  priority: 0,
  name: "Well played",
  conditions: { all: [{ fact: "isWinner", operator: "equal", value: true }] },
  action: { type: "message", variants: ["Nice"] },
  isActive: true,
  ...overrides,
});

const badge = (): CreateRuleData =>
  message({
    type: "badge",
    name: "Winner",
    action: { type: "badge", icon: "fa fa-star", label: "Winner", description: "Win once", recurrence: "per_season" },
  });

const READS = ["me:read", "stats:read", "players:read"] as const;

const rateLimitSetting = process.env.RATE_LIMIT_ENABLED;

describe("MCP endpoint (integration)", () => {
  let admin: string;
  let alice: string;
  let bob: string;
  let carol: string;
  let openSeason: string;
  let privateSeason: string;

  beforeAll(async () => {
    admin = await seedPlayer(testDb, "Admin", "super_admin");
    alice = await seedPlayer(testDb, "Alice");
    bob = await seedPlayer(testDb, "Bob");
    carol = await seedPlayer(testDb, "Carol");
    const open = await seedRankedSeason(testDb, { createdBy: admin });
    await open.play(alice, bob);
    await open.play(alice, bob);
    await open.play(bob, alice);
    openSeason = open.id;
    const [organization] = await testDb
      .insert(schema.organizations)
      .values({ name: "Other office", createdBy: admin })
      .returning();
    const closed = await seedRankedSeason(testDb, {
      createdBy: admin,
      startDate: "2026-02-01",
      organizationId: organization.id,
    });
    await closed.play(bob, alice);
    await closed.play(carol, bob);
    privateSeason = closed.id;
  });

  beforeEach(async () => {
    process.env.MCP_ENABLED = "true";
    process.env.RATE_LIMIT_ENABLED = "false";
    for (const table of [
      schema.mcpPermissions,
      schema.mcpTokens,
      schema.ruleChanges,
      schema.ruleProposals,
      schema.rules,
    ]) {
      await testDb.delete(table);
    }
    await testDb
      .update(schema.appUsers)
      .set({ role: "super_admin", deactivatedAt: null })
      .where(eq(schema.appUsers.id, admin));
  });

  afterAll(async () => {
    delete process.env.MCP_ENABLED;
    if (rateLimitSetting === undefined) delete process.env.RATE_LIMIT_ENABLED;
    else process.env.RATE_LIMIT_ENABLED = rateLimitSetting;
    await closeTestDatabase();
  });

  const tokenFor = async (userId: string, scopes: readonly McpPermission[] = MCP_PERMISSIONS) =>
    (await mcpAccessService.createToken(userId, { name: "test", scopes: [...scopes] })).token;

  const post = (token: string | null, method: string, params: object = {}, headers: Record<string, string> = {}) =>
    mcp.request("/", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json, text/event-stream",
        "accept-language": "en",
        ...(token ? { authorization: `Bearer ${token}` } : {}),
        ...headers,
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    });

  /** The JSON-RPC answer, whether the server chose a plain body or an event stream. */
  const answer = async (response: Response) => {
    const body = await response.text();
    return JSON.parse(body.startsWith("{") ? body : /^data: (.*)$/m.exec(body)![1]);
  };

  const toolNames = async (token: string): Promise<string[]> => {
    const { result } = await answer(await post(token, "tools/list"));
    return result.tools.map((tool: { name: string }) => tool.name).sort();
  };

  const call = async (token: string, name: string, args: object = {}) => {
    const { result, error } = await answer(await post(token, "tools/call", { name, arguments: args }));
    if (error) return { failed: true, value: error };
    return { failed: !!result.isError, value: JSON.parse(result.content[0].text) };
  };

  const allow = async (role: "player" | "super_admin", ...permissions: McpPermission[]) => {
    for (const permission of permissions) {
      await mcpAccessService.setRolePermission({ role, permission, allowed: true }, admin);
    }
  };

  const setRole = (role: UserRole) => testDb.update(schema.appUsers).set({ role }).where(eq(schema.appUsers.id, admin));

  describe("access", () => {
    it("does not exist unless the instance turned it on", async () => {
      const token = await tokenFor(admin);
      delete process.env.MCP_ENABLED;
      expect((await post(token, "tools/list")).status).toBe(404);
    });

    it("refuses a missing, unknown, revoked or expired token, and ignores cookies", async () => {
      const { token, details } = await mcpAccessService.createToken(admin, { name: "laptop", scopes: ["rules:read"] });
      expect((await post(token, "tools/list")).status).toBe(200);
      expect((await post(null, "tools/list", {}, { cookie: "better-auth.session_token=x" })).status).toBe(401);
      expect((await post(`${token}x`, "tools/list")).status).toBe(401);

      await mcpAccessService.revokeToken(details.id, admin);
      expect((await post(token, "tools/list")).status).toBe(401);

      const expired = await tokenFor(admin);
      await testDb.update(schema.mcpTokens).set({ expiresAt: new Date(Date.now() - 1000) });
      expect((await post(expired, "tools/list")).status).toBe(401);
    });

    it("stores no token, only its hash", async () => {
      const token = await tokenFor(admin);
      const [row] = await testDb.select().from(schema.mcpTokens);
      expect(JSON.stringify(row)).not.toContain(token);
      expect(row.tokenHash).toMatch(/^[0-9a-f]{64}$/);
    });

    it("refuses a deactivated account and a kiosk", async () => {
      const token = await tokenFor(admin);
      await testDb.update(schema.appUsers).set({ deactivatedAt: new Date() }).where(eq(schema.appUsers.id, admin));
      expect((await post(token, "tools/list")).status).toBe(401);
      await testDb.update(schema.appUsers).set({ deactivatedAt: null }).where(eq(schema.appUsers.id, admin));
      await setRole("kiosk");
      expect((await post(token, "tools/list")).status).toBe(401);
    });

    it("takes the rules away from a demoted super admin on the very next call", async () => {
      const token = await tokenFor(admin);
      expect(await toolNames(token)).toContain("list_rules");
      await setRole("player");
      expect(await toolNames(token)).toEqual(["get_my_stats", "get_season_stats"]);
      expect((await call(token, "list_rules")).failed).toBe(true);
    });

    it("never shows a player a rules tool, even with exceptions in their name", async () => {
      for (const permission of MCP_PERMISSIONS) {
        await mcpAccessService.setUserPermission(alice, { permission, allowed: true }, admin);
      }
      const names = await toolNames(await tokenFor(alice));
      expect(names).toEqual([
        "get_head_to_head",
        "get_leaderboard",
        "get_my_stats",
        "get_player_stats",
        "get_season_stats",
        "list_players",
      ]);
      const access = await mcpAccessService.getUserAccess(alice);
      expect(access.decisions.find((d) => d.permission === "rules:read")).toMatchObject({
        allowed: false,
        reason: "role_ceiling",
      });
    });

    it("limits a connection to its scopes, and follows settings at once", async () => {
      const token = await tokenFor(admin, ["rules:read", "players:read"]);
      expect(await toolNames(token)).toEqual(["get_rule_catalog", "list_rules", "simulate_rule"]);
      await allow("super_admin", "players:read");
      expect(await toolNames(token)).toContain("list_players");
      await mcpAccessService.setUserPermission(admin, { permission: "players:read", allowed: false }, admin);
      expect(await toolNames(token)).not.toContain("list_players");
    });

    it("limits each user's pace on their own", async () => {
      process.env.RATE_LIMIT_ENABLED = "true";
      const [busy, other] = [await tokenFor(alice, READS), await tokenFor(bob, READS)];
      const statuses = await Promise.all(Array.from({ length: 121 }, async () => (await post(busy, "ping")).status));
      expect(statuses.filter((status) => status !== 200)).toHaveLength(1);
      expect((await post(other, "ping")).status).toBe(200);
    });

    it("lets a person's exception override their role's setting, both ways", async () => {
      const player = await tokenFor(alice);
      const other = await tokenFor(bob);
      // Off for players by default: one of them is let in, and only them.
      await mcpAccessService.setUserPermission(alice, { permission: "players:read", allowed: true }, admin);
      expect(await toolNames(player)).toContain("list_players");
      expect(await toolNames(other)).not.toContain("list_players");

      // Switched on for every player: one of them is kept out.
      await allow("player", "players:read");
      await mcpAccessService.setUserPermission(alice, { permission: "players:read", allowed: false }, admin);
      expect(await toolNames(player)).not.toContain("list_players");
      expect(await toolNames(other)).toContain("list_players");
      expect(
        (await mcpAccessService.getUserAccess(alice)).decisions.find((d) => d.permission === "players:read"),
      ).toMatchObject({ allowed: false, reason: "user", exception: false });
    });

    it("refuses a role setting above its ceiling", async () => {
      await expect(allow("player", "rules:read")).rejects.toMatchObject({ code: ErrorCode.MCP_PERMISSION_ABOVE_ROLE });
    });
  });

  describe("what leaves the app", () => {
    /** One valid call for each tool a set of permissions opens. */
    const everyAnswer = async (token: string) => {
      const ruleId = crypto.randomUUID();
      const inputs: Record<string, object> = {
        get_player_stats: { playerId: alice },
        get_head_to_head: { playerA: alice, playerB: bob },
        simulate_rule: { rule: badge() },
        submit_proposals: { proposals: [{ rule: badge(), reason: "why" }] },
        create_message_rule: { rule: message() },
        update_message_rule: { ruleId, updatedAt: new Date().toISOString(), rule: message() },
      };
      const answers: string[] = [];
      for (const name of await toolNames(token)) {
        answers.push(`${name} ${JSON.stringify((await call(token, name, inputs[name] ?? {})).value)}`);
      }
      return answers;
    };

    it("names no account without players:read", async () => {
      await allow("super_admin", "messages:write");
      const answers = await everyAnswer(await tokenFor(admin));
      expect(answers).toHaveLength(MCP_TOOLS.length - 4);
      for (const text of answers) expect(text).not.toMatch(/Fullname|"(ALI|BOB|ADM)"|example\.com/);
    });

    it("gives short names only with players:read, never the full one", async () => {
      await allow("super_admin", "players:read", "messages:write");
      const answers = await everyAnswer(await tokenFor(admin));
      expect(answers).toHaveLength(MCP_TOOLS.length);
      expect(answers.join()).toContain('"ALI"');
      for (const text of answers) expect(text).not.toMatch(/Fullname|example\.com/);
    });

    it("gives a player nothing from an organization they are not in", async () => {
      await allow("player", "players:read");
      const token = await tokenFor(alice, READS);
      for (const name of ["get_my_stats", "get_season_stats", "get_leaderboard", "get_player_stats"]) {
        const args = name === "get_player_stats" ? { playerId: bob } : {};
        const open = await call(token, name, args);
        expect(open.failed).toBe(false);
        expect(JSON.stringify(open.value)).not.toContain(privateSeason);

        const season = name === "get_leaderboard" ? { seasonId: privateSeason } : { seasonIds: [privateSeason] };
        expect(await call(token, name, { ...args, ...season })).toMatchObject({
          failed: true,
          value: { code: ErrorCode.TOURNAMENT_NOT_FOUND },
        });
      }
      const admins = await call(await tokenFor(admin), "get_season_stats");
      expect(JSON.stringify(admins.value)).toContain(privateSeason);
    });

    it("hides the players seen only in an organization the caller is not in", async () => {
      await allow("player", "players:read");
      await allow("super_admin", "players:read");
      const token = await tokenFor(alice, READS);
      const listed = JSON.stringify((await call(token, "list_players")).value);
      expect(listed).toContain(bob);
      expect(listed).not.toContain(carol);
      const hidden = { failed: true, value: { code: ErrorCode.USER_NOT_FOUND } };
      expect(await call(token, "get_player_stats", { playerId: carol })).toMatchObject(hidden);
      expect(await call(token, "get_head_to_head", { playerA: alice, playerB: carol })).toMatchObject(hidden);

      expect(JSON.stringify((await call(await tokenFor(admin), "list_players")).value)).toContain(carol);
    });
  });

  describe("figures", () => {
    it("reports a record, its streaks and the meetings of two players", async () => {
      await allow("player", "players:read");
      const token = await tokenFor(alice, READS);
      const mine = await call(token, "get_my_stats");
      expect(mine.value.seasons).toEqual([
        expect.objectContaining({ seasonId: openSeason, matches: 3, wins: 2, losses: 1, longestWinStreak: 2 }),
      ]);
      const duel = await call(token, "get_head_to_head", { playerA: alice, playerB: bob });
      expect(duel.value).toMatchObject({ matches: 3, winsA: 2, winsB: 1, draws: 0, together: 0 });
      expect(duel.value.lastMeetings[0].winner).toBe("B");
      const profile = await call(token, "get_player_stats", { playerId: bob });
      expect(profile.value.frequentOpponents).toEqual([{ playerId: alice, matches: 3, shortName: "ALI" }]);
    });
  });

  describe("rules", () => {
    const stored = () => testDb.select().from(schema.rules);
    const change = async (index: number) => (await messageRuleService.listChanges())[index];

    it("publishes no badge, whatever the permissions", async () => {
      // Every subset of the permissions, given to the role that can have them all.
      for (let mask = 0; mask < 2 ** MCP_PERMISSIONS.length; mask++) {
        const granted = MCP_PERMISSIONS.filter((_, i) => mask & (2 ** i));
        for (const permission of MCP_PERMISSIONS) {
          const allowed = granted.includes(permission);
          await mcpAccessService.setRolePermission({ role: "super_admin", permission, allowed }, admin);
        }
        const token = await tokenFor(admin);
        await call(token, "create_message_rule", { rule: badge() });
        await call(token, "create_message_rule", { rule: { ...badge(), type: "message" } });
        await call(token, "submit_proposals", { proposals: [{ rule: badge(), reason: "why" }] });
      }
      expect(await stored()).toHaveLength(0);
    });

    it("does not turn a message into a badge, nor touch one", async () => {
      await allow("super_admin", "messages:write");
      const token = await tokenFor(admin);
      const { value } = await call(token, "create_message_rule", { rule: message() });
      const target = { ruleId: value.rule.id, updatedAt: value.rule.updatedAt };
      expect((await call(token, "update_message_rule", { ...target, rule: badge() })).value.code).toBe(
        ErrorCode.ONLY_MESSAGE_RULES,
      );

      const [own] = await testDb
        .insert(schema.rules)
        .values({ ...badge(), createdBy: admin })
        .returning();
      const onBadge = { ruleId: own.id, updatedAt: own.updatedAt.toISOString(), rule: message() };
      expect((await call(token, "update_message_rule", onBadge)).value.code).toBe(ErrorCode.ONLY_MESSAGE_RULES);
    });

    it("creates, changes, then restores a message", async () => {
      await allow("super_admin", "messages:write");
      const token = await tokenFor(admin);
      const created = await call(token, "create_message_rule", { rule: message() });
      expect(created.value.simulation.next.seasons).not.toHaveLength(0);
      const { id: ruleId, updatedAt } = created.value.rule;

      await Bun.sleep(5);
      const next = message({ name: "Better", action: { type: "message", variants: ["Great"] } });
      expect((await call(token, "update_message_rule", { ruleId, updatedAt, rule: next })).failed).toBe(false);
      expect((await call(token, "update_message_rule", { ruleId, updatedAt, rule: message() })).value.code).toBe(
        ErrorCode.RULE_CHANGED,
      );
      expect((await stored())[0].name).toBe("Better");

      await messageRuleService.restore((await change(0)).id, admin);
      expect((await stored())[0]).toMatchObject({ name: "Well played", action: { variants: ["Nice"] } });

      const [first] = (await messageRuleService.listChanges()).filter((c) => c.before === null);
      await messageRuleService.restore(first.id, admin);
      expect((await stored())[0].isActive).toBe(false);
      expect(await testDb.$count(schema.ruleChanges)).toBe(4);
    });

    it("stops at the hourly limit, even for calls made together", async () => {
      await allow("super_admin", "messages:write");
      const token = await tokenFor(admin);
      const results = await Promise.all(
        Array.from({ length: 22 }, () => call(token, "create_message_rule", { rule: message() })),
      );
      expect(results.filter((r) => r.failed).map((r) => r.value.code)).toEqual([
        ErrorCode.DIRECT_WRITE_LIMIT,
        ErrorCode.DIRECT_WRITE_LIMIT,
      ]);
      expect(await stored()).toHaveLength(20);
    });

    it("turns the same request into a proposal without messages:write", async () => {
      const token = await tokenFor(admin);
      expect(await toolNames(token)).not.toContain("create_message_rule");
      const { value } = await call(token, "submit_proposals", { proposals: [{ rule: message(), reason: "why" }] });
      expect(value).toMatchObject({ ok: true, proposals: [{ kind: "create" }] });
      expect(await stored()).toHaveLength(0);
    });
  });
  describe("OAuth connections", () => {
    const CLIENT = "https://ai.example/client.json";
    let authId: string;
    const now = () => Math.floor(Date.now() / 1000);
    const claims = (scope: string, iat = now()) => ({ sub: authId, azp: CLIENT, scope, iat });

    beforeEach(async () => {
      await testDb.delete(schema.oauthClient);
      authId = (await testDb.query.appUsers.findFirst({ where: eq(schema.appUsers.id, alice) }))!.externalId!;
      await testDb.insert(schema.oauthClient).values({ id: "c1", clientId: CLIENT, name: "AI", redirectUris: [] });
    });

    const consent = (scopes: string[], createdAt = new Date()) =>
      testDb
        .insert(schema.oauthConsent)
        .values({ id: crypto.randomUUID(), clientId: CLIENT, userId: authId, scopes, createdAt, updatedAt: createdAt })
        .returning();

    it("keeps only what the token, the consent and the account all allow", async () => {
      await consent(["openid", "me:read", "stats:read", "rules:read"]);
      const principal = await mcpAccessService.authenticateOAuth(claims("openid me:read rules:read players:read"));
      expect([...principal!.permissions]).toEqual(["me:read"]);
    });

    it("refuses a token once its connection is revoked, even when given again", async () => {
      const issued = now();
      const [row] = await consent(["me:read"], new Date((issued - 60) * 1000));
      expect(await mcpAccessService.authenticateOAuth(claims("me:read", issued))).not.toBeNull();

      await mcpAccessService.revokeApp(row.id, alice);
      expect(await mcpAccessService.authenticateOAuth(claims("me:read", issued))).toBeNull();
      expect((await mcpAccessService.getConnection(alice)).apps).toEqual([]);

      await consent(["me:read"], new Date((issued + 60) * 1000));
      expect(await mcpAccessService.authenticateOAuth(claims("me:read", issued))).toBeNull();
    });

    it("lets nobody revoke someone else's connection", async () => {
      const [row] = await consent(["me:read"]);
      await expect(mcpAccessService.revokeApp(row.id, bob)).rejects.toMatchObject({ code: ErrorCode.NOT_FOUND });
      expect((await mcpAccessService.getConnection(alice)).apps).toMatchObject([{ name: "AI", host: "ai.example" }]);
    });
  });
});

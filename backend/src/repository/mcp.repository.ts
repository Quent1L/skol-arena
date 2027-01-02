import { and, asc, desc, eq, gt, isNotNull, isNull, lt, or } from "drizzle-orm";
import type { McpPermission, UserRole } from "@skol-arena/shared";
import { db } from "../config/database";
import {
  appUsers,
  mcpPermissions,
  mcpTokens,
  oauthAccessToken,
  oauthClient,
  oauthConsent,
  oauthRefreshToken,
} from "../db/schema";

export interface PermissionSettings {
  role: Map<McpPermission, boolean>;
  user: Map<McpPermission, boolean>;
}

const isLive = () => and(isNull(mcpTokens.revokedAt), gt(mcpTokens.expiresAt, new Date()));

export class McpRepository {
  /** What was set for a user and for their role, read together since every call needs both. */
  async getSettings(userId: string, role: UserRole): Promise<PermissionSettings> {
    const rows = await db
      .select()
      .from(mcpPermissions)
      .where(or(eq(mcpPermissions.userId, userId), eq(mcpPermissions.role, role)));
    const settings: PermissionSettings = { role: new Map(), user: new Map() };
    for (const row of rows) settings[row.userId ? "user" : "role"].set(row.permission, row.allowed);
    return settings;
  }

  async listRoleSettings() {
    return db.select().from(mcpPermissions).where(isNotNull(mcpPermissions.role));
  }

  async listUsersWithExceptions() {
    return db
      .selectDistinct({ id: appUsers.id, displayName: appUsers.displayName, role: appUsers.role })
      .from(mcpPermissions)
      .innerJoin(appUsers, eq(mcpPermissions.userId, appUsers.id))
      .orderBy(asc(appUsers.displayName));
  }

  async setForRole(role: UserRole, permission: McpPermission, allowed: boolean, updatedBy: string): Promise<void> {
    await db
      .insert(mcpPermissions)
      .values({ role, permission, allowed, updatedBy })
      .onConflictDoUpdate({
        target: [mcpPermissions.role, mcpPermissions.permission],
        set: { allowed, updatedBy, updatedAt: new Date() },
      });
  }

  async setForUser(userId: string, permission: McpPermission, allowed: boolean, updatedBy: string): Promise<void> {
    await db
      .insert(mcpPermissions)
      .values({ userId, permission, allowed, updatedBy })
      .onConflictDoUpdate({
        target: [mcpPermissions.userId, mcpPermissions.permission],
        set: { allowed, updatedBy, updatedAt: new Date() },
      });
  }

  async clearForUser(userId: string, permission: McpPermission): Promise<void> {
    await db
      .delete(mcpPermissions)
      .where(and(eq(mcpPermissions.userId, userId), eq(mcpPermissions.permission, permission)));
  }

  async createToken(data: typeof mcpTokens.$inferInsert) {
    const [token] = await db.insert(mcpTokens).values(data).returning();
    return token;
  }

  async listLiveTokens(userId: string) {
    return db
      .select()
      .from(mcpTokens)
      .where(and(eq(mcpTokens.userId, userId), isLive()))
      .orderBy(desc(mcpTokens.createdAt));
  }

  async findLiveToken(tokenHash: string) {
    const [token] = await db
      .select()
      .from(mcpTokens)
      .where(and(eq(mcpTokens.tokenHash, tokenHash), isLive()));
    return token;
  }

  async revokeToken(id: string, userId: string): Promise<boolean> {
    const rows = await db
      .update(mcpTokens)
      .set({ revokedAt: new Date() })
      .where(and(eq(mcpTokens.id, id), eq(mcpTokens.userId, userId), isNull(mcpTokens.revokedAt)))
      .returning({ id: mcpTokens.id });
    return rows.length > 0;
  }

  /** Once a minute is precise enough to spot a forgotten token. */
  async touchToken(id: string): Promise<void> {
    const staleBefore = new Date(Date.now() - 60_000);
    await db
      .update(mcpTokens)
      .set({ lastUsedAt: new Date() })
      .where(and(eq(mcpTokens.id, id), or(isNull(mcpTokens.lastUsedAt), lt(mcpTokens.lastUsedAt, staleBefore))));
  }

  // ---- OAuth connections (rows owned by Better Auth, keyed by its user id) ----

  async findConsent(authUserId: string, clientId: string) {
    const [consent] = await db
      .select({ scopes: oauthConsent.scopes, createdAt: oauthConsent.createdAt })
      .from(oauthConsent)
      .where(and(eq(oauthConsent.userId, authUserId), eq(oauthConsent.clientId, clientId)));
    return consent;
  }

  async listConsents(authUserId: string) {
    return db
      .select({
        id: oauthConsent.id,
        clientId: oauthConsent.clientId,
        name: oauthClient.name,
        scopes: oauthConsent.scopes,
        createdAt: oauthConsent.createdAt,
      })
      .from(oauthConsent)
      .innerJoin(oauthClient, eq(oauthClient.clientId, oauthConsent.clientId))
      .where(eq(oauthConsent.userId, authUserId))
      .orderBy(desc(oauthConsent.createdAt));
  }

  /**
   * Ends a connection: the consent and every token it led to. Access tokens are signed
   * and checked offline, so /mcp also refuses any whose consent is gone.
   */
  async revokeConsent(id: string, authUserId: string): Promise<boolean> {
    return db.transaction(async (tx) => {
      const [consent] = await tx
        .delete(oauthConsent)
        .where(and(eq(oauthConsent.id, id), eq(oauthConsent.userId, authUserId)))
        .returning({ clientId: oauthConsent.clientId });
      if (!consent) return false;
      const ofConnection = <T extends typeof oauthAccessToken | typeof oauthRefreshToken>(table: T) =>
        and(eq(table.userId, authUserId), eq(table.clientId, consent.clientId));
      await tx.delete(oauthAccessToken).where(ofConnection(oauthAccessToken));
      await tx.delete(oauthRefreshToken).where(ofConnection(oauthRefreshToken));
      return true;
    });
  }
}

export const mcpRepository = new McpRepository();

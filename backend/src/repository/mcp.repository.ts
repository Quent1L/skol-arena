import { and, asc, desc, eq, gt, isNotNull, isNull, lt, or } from "drizzle-orm";
import type { McpPermission, UserRole } from "@skol-arena/shared";
import { db } from "../config/database";
import { appUsers, mcpPermissions, mcpTokens } from "../db/schema";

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
}

export const mcpRepository = new McpRepository();

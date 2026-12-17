import {
  isMcpPermissionOnByDefault,
  MCP_PERMISSIONS,
  MCP_ROLE_CEILING,
  DEFAULT_TOKEN_DAYS,
  type CreateMcpTokenData,
  type McpConnection,
  type McpDecision,
  type McpPermission,
  type McpPermissionSettings,
  type McpRolePermission,
  type McpToken,
  type McpUserAccess,
  type SetMcpUserPermissionData,
  type UserRole,
} from "@skol-arena/shared";
import { isMcpEnabled, mcpUrl } from "../config/mcp";
import { mcpRepository, type PermissionSettings } from "../repository/mcp.repository";
import { userRepository } from "../repository/user.repository";
import { BadRequestError, ErrorCode, NotFoundError } from "../types/errors";
import { logger } from "../utils/logger";

/** Tells a leaked token apart at a glance, and lets secret scanners find it. */
const TOKEN_PREFIX = "skol_mcp_";
const TOKEN_BYTES = 32;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Roles the settings screen shows: a kiosk has nothing to set. */
const SETTABLE_ROLES = ["player", "tournament_admin", "super_admin"] as const;

type AppUser = NonNullable<Awaited<ReturnType<typeof userRepository.getById>>>;
type TokenRow = Awaited<ReturnType<typeof mcpRepository.listLiveTokens>>[number];

/** Who is behind a call to /mcp, and what they may do right now. */
export interface McpPrincipal {
  userId: string;
  permissions: ReadonlySet<McpPermission>;
}

const hashOf = (token: string): string => new Bun.CryptoHasher("sha256").update(token).digest("hex");

const toWire = (row: TokenRow): McpToken => ({
  id: row.id,
  name: row.name,
  scopes: row.scopes,
  expiresAt: row.expiresAt.toISOString(),
  lastUsedAt: row.lastUsedAt?.toISOString() ?? null,
  createdAt: row.createdAt.toISOString(),
});

/**
 * One permission, for one role and one connection. The role is a ceiling: no exception,
 * setting or scope ever lifts it.
 */
export function decide(
  permission: McpPermission,
  role: UserRole,
  settings: PermissionSettings,
  scopes: readonly McpPermission[] = MCP_PERMISSIONS,
): McpDecision {
  const exception = settings.user.get(permission) ?? null;
  const settle = (allowed: boolean, reason: McpDecision["reason"]): McpDecision => ({
    permission,
    allowed,
    reason,
    exception,
  });
  if (!MCP_ROLE_CEILING[role].includes(permission)) return settle(false, "role_ceiling");
  if (!scopes.includes(permission)) return settle(false, "connection");
  if (exception !== null) return settle(exception, "user");
  const forRole = settings.role.get(permission);
  if (forRole !== undefined) return settle(forRole, "role");
  return settle(isMcpPermissionOnByDefault(permission), "default");
}

/** Accounts that can no longer sign in lose their AI connections with it. */
const canConnect = (user: AppUser | undefined): user is AppUser =>
  !!user && !user.deactivatedAt && !user.archivedAt && user.role !== "kiosk";

export class McpAccessService {
  /** The caller behind a personal token, or null: unknown, revoked, expired, or a closed account. */
  async authenticate(token: string): Promise<McpPrincipal | null> {
    if (!token.startsWith(TOKEN_PREFIX)) return null;
    const row = await mcpRepository.findLiveToken(hashOf(token));
    if (!row) return null;
    const principal = await this.principalFor(row.userId, row.scopes);
    if (principal) {
      void mcpRepository
        .touchToken(row.id)
        .catch((err) => logger.warn({ err, tokenId: row.id }, "Failed to record the use of an AI token"));
    }
    return principal;
  }

  /** Read again on every call: a role or a setting changed now applies to the next one. */
  async principalFor(userId: string, scopes: readonly McpPermission[]): Promise<McpPrincipal | null> {
    const user = await userRepository.getById(userId);
    if (!canConnect(user)) return null;
    const decisions = await this.decisionsFor(user, scopes);
    return { userId, permissions: new Set(decisions.filter((d) => d.allowed).map((d) => d.permission)) };
  }

  private async decisionsFor(
    user: Pick<AppUser, "id" | "role">,
    scopes?: readonly McpPermission[],
  ): Promise<McpDecision[]> {
    const settings = await mcpRepository.getSettings(user.id, user.role);
    return MCP_PERMISSIONS.map((permission) => decide(permission, user.role, settings, scopes));
  }

  /** Everything a user sees about their own connections. */
  async getConnection(userId: string): Promise<McpConnection> {
    const [user, tokens] = await Promise.all([this.getUser(userId), mcpRepository.listLiveTokens(userId)]);
    return {
      enabled: isMcpEnabled(),
      url: mcpUrl(),
      decisions: await this.decisionsFor(user),
      tokens: tokens.map(toWire),
    };
  }

  /** The secret is returned once and never stored. */
  async createToken(userId: string, data: CreateMcpTokenData): Promise<{ token: string; details: McpToken }> {
    const bytes = crypto.getRandomValues(new Uint8Array(TOKEN_BYTES));
    const token = TOKEN_PREFIX + Buffer.from(bytes).toString("base64url");
    const row = await mcpRepository.createToken({
      userId,
      name: data.name,
      tokenHash: hashOf(token),
      scopes: [...new Set(data.scopes)],
      expiresAt: new Date(Date.now() + (data.expiresInDays ?? DEFAULT_TOKEN_DAYS) * DAY_MS),
    });
    return { token, details: toWire(row) };
  }

  async revokeToken(id: string, userId: string): Promise<void> {
    if (!(await mcpRepository.revokeToken(id, userId))) throw new NotFoundError(ErrorCode.NOT_FOUND);
  }

  async getSettings(): Promise<McpPermissionSettings> {
    const [roleRows, users] = await Promise.all([
      mcpRepository.listRoleSettings(),
      mcpRepository.listUsersWithExceptions(),
    ]);
    const roles = SETTABLE_ROLES.flatMap((role) => {
      const set = new Map(roleRows.filter((r) => r.role === role).map((r) => [r.permission, r.allowed]));
      return MCP_PERMISSIONS.map((permission) => ({
        role,
        permission,
        allowed: decide(permission, role, { role: set, user: new Map() }).allowed,
      }));
    });
    return { enabled: isMcpEnabled(), roles, users: await Promise.all(users.map((user) => this.toUserAccess(user))) };
  }

  async getUserAccess(userId: string): Promise<McpUserAccess> {
    return this.toUserAccess(await this.getUser(userId));
  }

  async setRolePermission({ role, permission, allowed }: McpRolePermission, updatedBy: string): Promise<void> {
    if (!MCP_ROLE_CEILING[role].includes(permission)) {
      throw new BadRequestError(ErrorCode.MCP_PERMISSION_ABOVE_ROLE);
    }
    await mcpRepository.setForRole(role, permission, allowed, updatedBy);
  }

  /** An exception above the role's ceiling is kept but has no effect: the answer says so. */
  async setUserPermission(
    userId: string,
    { permission, allowed }: SetMcpUserPermissionData,
    updatedBy: string,
  ): Promise<McpUserAccess> {
    const user = await this.getUser(userId);
    if (allowed === null) await mcpRepository.clearForUser(userId, permission);
    else await mcpRepository.setForUser(userId, permission, allowed, updatedBy);
    return this.toUserAccess(user);
  }

  private async toUserAccess(user: Pick<AppUser, "id" | "displayName" | "role">): Promise<McpUserAccess> {
    const { id, displayName, role } = user;
    return { id, displayName, role, decisions: await this.decisionsFor(user) };
  }

  private async getUser(id: string): Promise<AppUser> {
    const user = await userRepository.getById(id);
    if (!user) throw new NotFoundError(ErrorCode.USER_NOT_FOUND);
    return user;
  }
}

export const mcpAccessService = new McpAccessService();

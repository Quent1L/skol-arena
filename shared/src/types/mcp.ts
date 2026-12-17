import { z } from "zod";
import { vmsg } from "./validation-messages";
import type { UserRole } from "./enums";
import { createRuleSchema, type CreateRuleData } from "./rules-engine";

// ============================================
// AI access (MCP): what a connected AI may do
// ============================================

export const MCP_PERMISSIONS = [
  "me:read",
  "stats:read",
  "players:read",
  "rules:read",
  "rules:propose",
  "messages:write",
] as const;
export type McpPermission = (typeof MCP_PERMISSIONS)[number];
export const mcpPermissionSchema = z.enum(MCP_PERMISSIONS);

const READ_STATS: readonly McpPermission[] = ["me:read", "stats:read", "players:read"];

/** The most a role may ever be given. Settings only take away from it; a kiosk has no access. */
export const MCP_ROLE_CEILING: Record<UserRole, readonly McpPermission[]> = {
  player: READ_STATS,
  tournament_admin: READ_STATS,
  super_admin: MCP_PERMISSIONS,
  kiosk: [],
};

/** Off until a super admin says otherwise: names leaving the app, and writes without review. */
const OFF_BY_DEFAULT: readonly McpPermission[] = ["players:read", "messages:write"];
export const isMcpPermissionOnByDefault = (permission: McpPermission): boolean => !OFF_BY_DEFAULT.includes(permission);

/** What settled a permission, in the order they are looked at. */
export const MCP_DECISION_REASONS = ["role_ceiling", "connection", "user", "role", "default"] as const;
export type McpDecisionReason = (typeof MCP_DECISION_REASONS)[number];

export const mcpDecisionSchema = z
  .object({
    permission: mcpPermissionSchema,
    allowed: z.boolean(),
    reason: z.enum(MCP_DECISION_REASONS),
    /** The user's own exception, null when they follow their role. */
    exception: z.boolean().nullable(),
  })
  .meta({ id: "McpDecision" });
export type McpDecision = z.infer<typeof mcpDecisionSchema>;

const roleSchema = z.enum(["player", "tournament_admin", "super_admin"]);

export const mcpRolePermissionSchema = z
  .object({ role: roleSchema, permission: mcpPermissionSchema, allowed: z.boolean() })
  .meta({ id: "McpRolePermission" });
export type McpRolePermission = z.infer<typeof mcpRolePermissionSchema>;

export const mcpUserAccessSchema = z
  .object({ id: z.string(), displayName: z.string(), role: z.string(), decisions: z.array(mcpDecisionSchema) })
  .meta({ id: "McpUserAccess" });
export type McpUserAccess = z.infer<typeof mcpUserAccessSchema>;

export const mcpPermissionSettingsSchema = z
  .object({
    /** Whether this instance answers on /mcp at all (MCP_ENABLED). */
    enabled: z.boolean(),
    roles: z.array(mcpRolePermissionSchema),
    /** Users with at least one exception. */
    users: z.array(mcpUserAccessSchema),
  })
  .meta({ id: "McpPermissionSettings" });
export type McpPermissionSettings = z.infer<typeof mcpPermissionSettingsSchema>;

export const setMcpUserPermissionSchema = z.object({
  permission: mcpPermissionSchema,
  /** null goes back to following the role. */
  allowed: z.boolean().nullable(),
});
export type SetMcpUserPermissionData = z.infer<typeof setMcpUserPermissionSchema>;

// --- Personal tokens ---

export const DEFAULT_TOKEN_DAYS = 90;
export const MAX_TOKEN_DAYS = 365;

export const createMcpTokenSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, vmsg("validation.nameRequired"))
    .max(100, vmsg("validation.nameMax100")),
  scopes: z.array(mcpPermissionSchema).min(1),
  expiresInDays: z.number().int().min(1).max(MAX_TOKEN_DAYS).default(DEFAULT_TOKEN_DAYS),
});
export type CreateMcpTokenData = z.input<typeof createMcpTokenSchema>;

export const mcpTokenSchema = z
  .object({
    id: z.string(),
    name: z.string(),
    scopes: z.array(mcpPermissionSchema),
    expiresAt: z.iso.datetime(),
    lastUsedAt: z.iso.datetime().nullable(),
    createdAt: z.iso.datetime(),
  })
  .meta({ id: "McpToken" });
type McpTokenWire = z.infer<typeof mcpTokenSchema>;
export type McpToken = McpTokenWire;
export interface ClientMcpToken extends Omit<McpTokenWire, "expiresAt" | "lastUsedAt" | "createdAt"> {
  expiresAt: Date;
  lastUsedAt: Date | null;
  createdAt: Date;
}

/** The secret is only ever part of this one answer. */
export const createdMcpTokenSchema = z.object({ token: z.string(), details: mcpTokenSchema });

/** An AI client the user approved through OAuth. */
export const mcpAppSchema = z
  .object({
    id: z.string(),
    name: z.string(),
    /** Where the client says it comes from: its metadata document's host. */
    host: z.string(),
    scopes: z.array(mcpPermissionSchema),
    createdAt: z.iso.datetime(),
  })
  .meta({ id: "McpApp" });
type McpAppWire = z.infer<typeof mcpAppSchema>;
export type McpApp = McpAppWire;
export interface ClientMcpApp extends Omit<McpAppWire, "createdAt"> {
  createdAt: Date;
}

export const mcpConnectionSchema = z
  .object({
    enabled: z.boolean(),
    /** Whether AI clients can sign in with OAuth here, or only use a personal token. */
    oauth: z.boolean(),
    /** What to paste into the AI client. */
    url: z.string(),
    decisions: z.array(mcpDecisionSchema),
    tokens: z.array(mcpTokenSchema),
    apps: z.array(mcpAppSchema),
  })
  .meta({ id: "McpConnection" });
type McpConnectionWire = z.infer<typeof mcpConnectionSchema>;
export type McpConnection = McpConnectionWire;
export interface ClientMcpConnection extends Omit<McpConnectionWire, "tokens" | "apps"> {
  tokens: ClientMcpToken[];
  apps: ClientMcpApp[];
}

// --- Messages written directly ---

/** Writes a user may make through the AI in an hour. */
export const MAX_DIRECT_WRITES_PER_HOUR = 20;

export const ruleChangeSchema = z
  .object({
    id: z.string(),
    /** Null once the rule is deleted: nothing left to restore. */
    ruleId: z.string().nullable(),
    /** Null when this change created the rule. */
    before: createRuleSchema.nullable(),
    after: createRuleSchema,
    source: z.enum(["mcp", "restore"]),
    createdByName: z.string(),
    createdAt: z.iso.datetime(),
  })
  .meta({ id: "RuleChange" });
export type RuleChange = z.infer<typeof ruleChangeSchema>;
export type RuleChangeSource = RuleChange["source"];

export interface ClientRuleChange {
  id: string;
  ruleId: string | null;
  before: CreateRuleData | null;
  after: CreateRuleData;
  source: RuleChangeSource;
  createdByName: string;
  createdAt: Date;
}

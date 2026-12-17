import { z } from "zod";
import { describe, type DescribeOptions } from "../../api/describe";
import { validate } from "../../api/validator";
import { requireAuth } from "../../middleware/auth";
import { requireSuperAdmin } from "../../middleware/require-role";
import { mcpAccessService } from "../../services/mcp-access.service";
import { messageRuleService } from "../../services/message-rule.service";
import { createAppHono } from "../../types/hono";
import {
  mcpPermissionSettingsSchema,
  mcpRolePermissionSchema,
  mcpUserAccessSchema,
  mutationResultSchema,
  ruleChangeSchema,
  setMcpUserPermissionSchema,
} from "@skol-arena/shared";

const adminMcp = createAppHono();

adminMcp.use("*", requireAuth, requireSuperAdmin);

/** Every route in this file sits behind requireAuth + requireSuperAdmin. */
const adminRoute = (options: Omit<DescribeOptions, "tags" | "auth" | "role">) =>
  describe({ ...options, tags: ["Admin — AI access"], auth: true, role: true });

const idParam = validate("param", z.object({ id: z.uuid() }));
const userAccess = { description: "What the user's AI may do, and why", schema: mcpUserAccessSchema };

adminMcp.get(
  "/permissions",
  adminRoute({
    summary: "Get the AI permissions",
    success: {
      description: "Permissions per role, and the users with exceptions",
      schema: mcpPermissionSettingsSchema,
    },
  }),
  async (c) => c.json(await mcpAccessService.getSettings()),
);

adminMcp.put(
  "/permissions/role",
  adminRoute({
    summary: "Set a permission for a role",
    description: "Refused above what the role may ever do.",
    success: { description: "Saved", schema: mutationResultSchema },
  }),
  validate("json", mcpRolePermissionSchema),
  async (c) => {
    await mcpAccessService.setRolePermission(c.req.valid("json"), c.get("appUserId"));
    return c.json({ success: true });
  },
);

adminMcp.get(
  "/permissions/users/:id",
  adminRoute({ summary: "Get a user's AI permissions", notFound: true, success: userAccess }),
  idParam,
  async (c) => c.json(await mcpAccessService.getUserAccess(c.req.valid("param").id)),
);

adminMcp.put(
  "/permissions/users/:id",
  adminRoute({
    summary: "Set an exception for a user",
    description: "null removes it. An exception never goes above the user's role.",
    notFound: true,
    success: userAccess,
  }),
  idParam,
  validate("json", setMcpUserPermissionSchema),
  async (c) =>
    c.json(await mcpAccessService.setUserPermission(c.req.valid("param").id, c.req.valid("json"), c.get("appUserId"))),
);

adminMcp.get(
  "/message-changes",
  adminRoute({
    summary: "List the messages written through an AI",
    success: {
      description: "Latest changes first, restores included",
      schema: z.object({ changes: z.array(ruleChangeSchema) }),
    },
  }),
  async (c) => c.json({ changes: await messageRuleService.listChanges() }),
);

adminMcp.post(
  "/message-changes/:id/restore",
  adminRoute({
    summary: "Undo a change to a message",
    description: "Puts back the previous version, or deactivates a message the change created.",
    notFound: true,
    success: { description: "Restored", schema: mutationResultSchema },
  }),
  idParam,
  async (c) => {
    await messageRuleService.restore(c.req.valid("param").id, c.get("appUserId"));
    return c.json({ success: true });
  },
);

export default adminMcp;

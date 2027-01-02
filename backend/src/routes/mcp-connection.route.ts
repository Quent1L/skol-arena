import { z } from "zod";
import { describe } from "../api/describe";
import { validate } from "../api/validator";
import { requireAuth } from "../middleware/auth";
import { requireSuperAdmin } from "../middleware/require-role";
import { mcpAccessService } from "../services/mcp-access.service";
import { createAppHono } from "../types/hono";
import {
  createdMcpTokenSchema,
  createMcpTokenSchema,
  mcpConnectionSchema,
  mutationResultSchema,
} from "@skol-arena/shared";

const mcpConnection = createAppHono();
const TAGS = ["AI connection"];

mcpConnection.get(
  "/me/mcp",
  requireAuth,
  describe({
    tags: TAGS,
    summary: "Get my AI connection",
    description: "The address to connect an AI client to, what it may do for this account, and the live tokens.",
    auth: true,
    success: { description: "The connection", schema: mcpConnectionSchema },
  }),
  async (c) => c.json(await mcpAccessService.getConnection(c.get("appUserId"))),
);

mcpConnection.post(
  "/me/mcp/tokens",
  requireAuth,
  requireSuperAdmin,
  describe({
    tags: TAGS,
    summary: "Create a personal token",
    description: "The token is in this answer only: it is stored as a hash and cannot be shown again.",
    auth: true,
    role: true,
    success: { status: 201, description: "The token", schema: createdMcpTokenSchema },
  }),
  validate("json", createMcpTokenSchema),
  async (c) => c.json(await mcpAccessService.createToken(c.get("appUserId"), c.req.valid("json")), 201),
);

mcpConnection.delete(
  "/me/mcp/tokens/:id",
  requireAuth,
  describe({
    tags: TAGS,
    summary: "Revoke one of my tokens",
    auth: true,
    notFound: true,
    success: { description: "Revoked", schema: mutationResultSchema },
  }),
  validate("param", z.object({ id: z.uuid() })),
  async (c) => {
    await mcpAccessService.revokeToken(c.req.valid("param").id, c.get("appUserId"));
    return c.json({ success: true });
  },
);

mcpConnection.delete(
  "/me/mcp/apps/:id",
  requireAuth,
  describe({
    tags: TAGS,
    summary: "Disconnect one of my AI clients",
    description: "Its tokens stop working at once, including those not yet expired.",
    auth: true,
    notFound: true,
    success: { description: "Disconnected", schema: mutationResultSchema },
  }),
  validate("param", z.object({ id: z.string().min(1).max(100) })),
  async (c) => {
    await mcpAccessService.revokeApp(c.req.valid("param").id, c.get("appUserId"));
    return c.json({ success: true });
  },
);

export default mcpConnection;

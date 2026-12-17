import { Hono, type MiddlewareHandler } from "hono";
import { isMcpEnabled } from "../config/mcp";
import { handleMcpRequest } from "../mcp/server";
import { i18nMiddleware } from "../middleware/i18n";
import { rateLimit } from "../middleware/rate-limit";
import { mcpAccessService, type McpPrincipal } from "../services/mcp-access.service";
import { ErrorCode } from "../types/errors";

type Env = { Variables: { principal: McpPrincipal } };

const notFound = { error: { code: ErrorCode.NOT_FOUND, message: "Not found" } };

/** Only the Authorization header counts: a session cookie opens nothing here. */
const requirePrincipal: MiddlewareHandler<Env> = async (c, next) => {
  const token = /^Bearer (\S+)$/i.exec(c.req.header("Authorization") ?? "")?.[1];
  const principal = token ? await mcpAccessService.authenticate(token) : null;
  if (!principal) {
    c.header("WWW-Authenticate", "Bearer");
    return c.json({ error: { code: ErrorCode.UNAUTHORIZED, message: "Unauthorized" } }, 401);
  }
  c.set("principal", principal);
  await next();
};

/**
 * The MCP endpoint. Mounted ahead of the session middleware and outside /api, so it is
 * neither versioned nor reachable with the app's own cookies.
 */
const mcp = new Hono<Env>();

mcp.use("*", async (c, next) => (isMcpEnabled() ? next() : c.json(notFound, 404)));
mcp.use("*", i18nMiddleware);
mcp.use("*", requirePrincipal);
mcp.use("*", rateLimit({ window: 60, max: 120, client: (c) => `user:${c.get("principal").userId}` }));
mcp.all("/", (c) => handleMcpRequest(c.req.raw, c.get("principal")));

export default mcp;

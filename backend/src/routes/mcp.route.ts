import { Hono, type MiddlewareHandler } from "hono";
import { requireMcpAuth } from "@better-auth/mcp";
import { auth } from "../config/auth";
import { isMcpEnabled, isMcpOAuthAvailable, mcpUrl, protectedResourceMetadataUrl } from "../config/mcp";
import { handleMcpRequest } from "../mcp/server";
import { i18nMiddleware } from "../middleware/i18n";
import { rateLimit } from "../middleware/rate-limit";
import { mcpAccessService, type McpPrincipal, type OAuthClaims } from "../services/mcp-access.service";
import { ErrorCode } from "../types/errors";

type Env = { Variables: { principal: McpPrincipal } };

const notFound = { error: { code: ErrorCode.NOT_FOUND, message: "Not found" } };

const PERSONAL_TOKEN = /^skol_mcp_/;

/** The checked claims of an OAuth access token issued for /mcp, or null. */
async function oauthClaimsOf(request: Request): Promise<OAuthClaims | null> {
  let claims: Partial<OAuthClaims> | undefined;
  const check = requireMcpAuth(
    auth,
    async (_request, verified) => {
      claims = verified as Partial<OAuthClaims>;
      return new Response(null);
    },
    { resource: mcpUrl() },
  );
  await check(request);
  const { sub, azp, scope, iat } = claims ?? {};
  return sub && azp && typeof iat === "number" ? { sub, azp, scope: scope ?? "", iat } : null;
}

async function principalOf(request: Request): Promise<McpPrincipal | null> {
  const token = /^Bearer (\S+)$/i.exec(request.headers.get("Authorization") ?? "")?.[1];
  if (!token) return null;
  if (PERSONAL_TOKEN.test(token) || !isMcpOAuthAvailable()) return mcpAccessService.authenticate(token);
  const claims = await oauthClaimsOf(request);
  return claims && mcpAccessService.authenticateOAuth(claims);
}

/** Only the Authorization header counts: a session cookie opens nothing here. */
const requirePrincipal: MiddlewareHandler<Env> = async (c, next) => {
  const principal = await principalOf(c.req.raw);
  if (!principal) {
    // Points an AI client at where to sign in, when it can.
    c.header(
      "WWW-Authenticate",
      isMcpOAuthAvailable() ? `Bearer resource_metadata="${protectedResourceMetadataUrl()}"` : "Bearer",
    );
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

/** Whether AI clients may connect at /mcp. Off unless MCP_ENABLED says so. */
export function isMcpEnabled(): boolean {
  const raw = process.env.MCP_ENABLED?.trim().toLowerCase();
  return raw === "true" || raw === "1" || raw === "yes";
}

/** The address to paste into an AI client. */
export function mcpUrl(): string {
  const base = process.env.BETTER_AUTH_URL || process.env.BASE_URL || "http://localhost:3000";
  return new URL("/mcp", base).href;
}

/**
 * Whether AI clients may sign in with OAuth rather than a personal token. OAuth needs
 * an HTTPS address, or a loopback one for development: an instance reached over plain
 * HTTP on a network keeps personal tokens only.
 */
export function isMcpOAuthAvailable(): boolean {
  if (!isMcpEnabled()) return false;
  const { protocol, hostname } = new URL(mcpUrl());
  return protocol === "https:" || ["localhost", "127.0.0.1", "[::1]"].includes(hostname);
}

/** Where the browser lands to sign in and approve a connection: the app's /consent page. */
export function consentPageUrl(): string {
  const base =
    process.env.FRONTEND_URL || process.env.BETTER_AUTH_URL || process.env.BASE_URL || "http://localhost:3000";
  return new URL("/consent", base).href;
}

/** RFC 9728 metadata, which tells an AI client where to sign in. */
export function protectedResourceMetadataUrl(): string {
  return new URL("/.well-known/oauth-protected-resource/mcp", mcpUrl()).href;
}

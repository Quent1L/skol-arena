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

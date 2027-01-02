import { createMcpHandler, McpServer } from "@modelcontextprotocol/server";
import type { McpPrincipal } from "../services/mcp-access.service";
import { logger } from "../utils/logger";
import { RULES_TOOLS } from "./rules-tools";
import { STATS_TOOLS } from "./stats-tools";
import type { McpTool } from "./tool";

export const MCP_TOOLS: readonly McpTool[] = [...STATS_TOOLS, ...RULES_TOOLS];

const INSTRUCTIONS =
  "Skol runs tournaments and ranked seasons between people who know each other. Figures always come from these " +
  "tools: never estimate one. A player is an id and sometimes a short name; do not try to work out who is behind " +
  "an id. Rules show a message or award a badge after a match. Act on rules only when the user asks.";

/** A server holding only the tools this caller may use: the others do not exist for them. */
function serverFor(principal: McpPrincipal): McpServer {
  const server = new McpServer({ name: "skol", title: "Skol", version: "1.0.0" }, { instructions: INSTRUCTIONS });
  for (const tool of MCP_TOOLS) {
    if (principal.permissions.has(tool.permission)) tool.register(server, principal);
  }
  return server;
}

/** Answers one MCP request. Stateless: nothing is kept from one call to the next. */
export function handleMcpRequest(request: Request, principal: McpPrincipal): Promise<Response> {
  const handler = createMcpHandler(() => serverFor(principal), {
    onerror: (err) => logger.warn({ err }, "[MCP] request refused"),
  });
  return handler.fetch(request);
}

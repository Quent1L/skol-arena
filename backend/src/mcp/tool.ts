import type { McpServer, StandardSchemaWithJSON, ToolAnnotations } from "@modelcontextprotocol/server";
import type { z } from "zod";
import type { McpPermission } from "@skol-arena/shared";
import type { McpPrincipal } from "../services/mcp-access.service";
import { AppError, ErrorCode } from "../types/errors";
import { t } from "../utils/i18n-context";
import { logger } from "../utils/logger";

interface ToolDefinition<Input extends z.ZodObject> {
  name: string;
  title: string;
  description: string;
  permission: McpPermission;
  input: Input;
  /** Set on what writes: everything else is announced as read-only. */
  writes?: boolean;
  run: (input: z.infer<Input>, principal: McpPrincipal) => Promise<unknown>;
}

export interface McpTool {
  name: string;
  permission: McpPermission;
  register: (server: McpServer, principal: McpPrincipal) => void;
}

const asText = (value: unknown) => [{ type: "text" as const, text: JSON.stringify(value) }];

/**
 * A refusal the AI can act on: its code, its message, and what was wrong. Anything
 * unexpected is logged here and only named there.
 */
function failure(error: unknown, tool: string) {
  if (error instanceof AppError) {
    const message = t(`errors.${error.code}`, error.details ?? {});
    return { isError: true, content: asText({ code: error.code, message, details: error.details }) };
  }
  logger.error({ err: error, tool }, "[MCP] tool failed");
  return { isError: true, content: asText({ code: ErrorCode.UNKNOWN, message: t("errors.UNKNOWN") }) };
}

export function defineTool<Input extends z.ZodObject>(tool: ToolDefinition<Input>): McpTool {
  const { name, title, description, permission, input, writes, run } = tool;
  const annotations: ToolAnnotations = {
    title,
    readOnlyHint: !writes,
    destructiveHint: !!writes,
    openWorldHint: false,
  };
  return {
    name,
    permission,
    register: (server, principal) => {
      const inputSchema = input as StandardSchemaWithJSON<z.input<Input>, z.output<Input>>;
      server.registerTool(name, { title, description, inputSchema, annotations }, async (args) => {
        try {
          return { content: asText(await run(args as z.infer<Input>, principal)) };
        } catch (error) {
          return failure(error, name);
        }
      });
    },
  };
}

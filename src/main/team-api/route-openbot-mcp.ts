import { type McpManagementInput, parseMcpManagementInput } from "@openbot/contracts/openbot-mcp";
import { OPENBOT_MCP_CAPABILITY, OPENBOT_MCP_ROUTE } from "@openbot/contracts/team-protocol/openbot-mcp-v1";
import { isFixedSourceText, sourceText } from "@openbot/i18n/source";
import { manageOpenBotMcp } from "../mcp-management";
import type { TeamApiOpenBotMcp } from "./dependencies";
import { HttpError } from "./http-error";
import type { RouteOutcome, TeamApiRequestContext } from "./request-context";
import { readJson, requireAdmin } from "./request-helpers";

export async function routeOpenBotMcp(
  context: TeamApiRequestContext,
  server: TeamApiOpenBotMcp | undefined,
): Promise<RouteOutcome> {
  const { method, url, member, request, capabilities, json } = context;
  if (method !== "POST" || url.pathname !== OPENBOT_MCP_ROUTE) return "unmatched";
  if (!server || !capabilities.has(OPENBOT_MCP_CAPABILITY))
    throw new HttpError(400, sourceText("error.team.mcpUnsupported"));
  requireAdmin(member);
  const body = await readJson(request);
  let input: McpManagementInput;
  try {
    input = parseMcpManagementInput(body);
  } catch {
    throw new HttpError(400, sourceText("error.mcp.managementFailed"));
  }
  try {
    return json(200, await manageOpenBotMcp(server, input));
  } catch (error) {
    if (error instanceof Error && isFixedSourceText(error.message)) throw new HttpError(409, error.message);
    throw error;
  }
}

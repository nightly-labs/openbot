import { canAdministerServer, type SpreadsheetCellInput } from "@openbot/contracts/ipc";
import {
  SPREADSHEET_CELLS_CAPABILITY,
  SPREADSHEET_CELLS_ROUTES,
} from "@openbot/contracts/team-protocol/spreadsheet-cells-v1";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import { runCauseEffect } from "../../backend/effect-boundary";
import { parseEditSpreadsheetCell, parseSpreadsheetCell } from "../ipc/agent-inputs";
import { editSpreadsheetCell, readSpreadsheetCell, SpreadsheetEditRefused } from "../spreadsheet-cell-editor";
import type { TeamApiAgents } from "./dependencies";
import { HttpError } from "./http-error";
import type { RouteOutcome, TeamApiRequestContext } from "./request-context";
import { readJson, requireAdmin, requireAgentLevel } from "./request-helpers";
import { rethrowWorkspacePathError } from "./route-workspace-directory";

const REFUSED_STATUS = { "too-large": 413, "sheet-missing": 409, "not-editable": 422 } as const;

export interface SpreadsheetCellsRouteDependencies {
  agents: Pick<
    TeamApiAgents,
    "listAgents" | "resolveSharedFile" | "resolveWorkspaceFile" | "resolveLocalWorkspaceFile"
  >;
  hiddenAgentIds: ReadonlySet<string>;
}

function parsed<T>(parse: (value: unknown) => T, body: unknown): T {
  try {
    return parse(body);
  } catch (error) {
    throw new HttpError(400, error instanceof Error ? error.message : "Invalid spreadsheet cell request.");
  }
}

async function spreadsheetPath(
  context: TeamApiRequestContext,
  { agents, hiddenAgentIds }: SpreadsheetCellsRouteDependencies,
  cell: SpreadsheetCellInput,
  write: boolean,
): Promise<string> {
  const { file } = cell;
  if (file.kind === "shared") {
    if (write) requireAdmin(context.member);
    return (await runCauseEffect(agents.resolveSharedFile(file.path)).catch(rethrowWorkspacePathError)).path;
  }
  if (hiddenAgentIds.has(file.agentId) || !agents.listAgents().some((agent) => agent.id === file.agentId))
    throw new HttpError(404, sourceText("error.team.agentNotFound"));
  requireAgentLevel(context, file.agentId, write ? "chat" : "view");
  const resolved = await runCauseEffect(
    canAdministerServer(context.member.role)
      ? agents
          .resolveLocalWorkspaceFile(file.agentId, file.path)
          .pipe(
            Effect.flatMap((shown) => agents.resolveLocalWorkspaceFile(file.agentId, shown.path, { exactPath: true })),
          )
      : agents.resolveWorkspaceFile(file.agentId, file.path),
  ).catch(rethrowWorkspacePathError);
  return resolved.path;
}

function rethrowRefusal(error: unknown): never {
  throw error instanceof SpreadsheetEditRefused ? new HttpError(REFUSED_STATUS[error.reason], error.message) : error;
}

export async function routeSpreadsheetCells(
  context: TeamApiRequestContext,
  dependencies: SpreadsheetCellsRouteDependencies,
): Promise<RouteOutcome> {
  const { method, url, capabilities, request, json, empty } = context;
  const read = url.pathname === SPREADSHEET_CELLS_ROUTES.read;
  if (method !== "POST" || (!read && url.pathname !== SPREADSHEET_CELLS_ROUTES.edit)) return "unmatched";
  if (!capabilities.has(SPREADSHEET_CELLS_CAPABILITY))
    throw new HttpError(400, sourceText("error.team.spreadsheetCellsUnsupported"));
  const body = await readJson(request);
  if (read) {
    const cell = parsed(parseSpreadsheetCell, body);
    const path = await spreadsheetPath(context, dependencies, cell, false);
    return json(200, await readSpreadsheetCell(path, cell.sheet, cell.row, cell.column).catch(rethrowRefusal));
  }
  const edit = parsed(parseEditSpreadsheetCell, body);
  const path = await spreadsheetPath(context, dependencies, edit, true);
  await editSpreadsheetCell(path, edit.sheet, edit.row, edit.column, edit.input).catch(rethrowRefusal);
  return empty(204);
}

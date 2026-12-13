import { parseSetSidebarPinsInput, type SidebarPin, type SidebarPinsSnapshot } from "@openbot/contracts/ipc";
import {
  SIDEBAR_FOLDER_PINS_CAPABILITY,
  SIDEBAR_PINS_CAPABILITY,
  SIDEBAR_PINS_ROUTES,
} from "@openbot/contracts/team-protocol/sidebar-pins-v1";
import { sourceText } from "@openbot/i18n/source";
import { runCauseEffect } from "../../backend/effect-boundary";
import type { TeamApiSidebarPins } from "./dependencies";
import { HttpError } from "./http-error";
import type { RouteOutcome, TeamApiRequestContext } from "./request-context";
import { readJson } from "./request-helpers";

export async function routeSidebarPins(
  context: TeamApiRequestContext,
  pins: TeamApiSidebarPins | undefined,
  hiddenAgentIds: ReadonlySet<string>,
): Promise<RouteOutcome> {
  const { method, url, capabilities, request, json, member } = context;
  if (method !== "POST" || !Object.values(SIDEBAR_PINS_ROUTES).some((path) => path === url.pathname))
    return "unmatched";
  if (!pins || !capabilities.has(SIDEBAR_PINS_CAPABILITY))
    throw new HttpError(400, sourceText("error.team.sidebarPinsUnsupported"));
  const body = await readJson(request);
  if (url.pathname === SIDEBAR_PINS_ROUTES.read)
    return json(200, peerSidebarPins(pins.snapshot(member.id, hiddenAgentIds), capabilities));
  const input = parsedPins(body);
  const visible = (items: SidebarPin[]) => items.filter((pin) => !(pin.kind === "agent" && hiddenAgentIds.has(pin.id)));
  const folderItems =
    input.folderItems === undefined || !capabilities.has(SIDEBAR_FOLDER_PINS_CAPABILITY)
      ? undefined
      : visible(input.folderItems);
  const saved =
    url.pathname === SIDEBAR_PINS_ROUTES.seed
      ? pins.seed(member.id, visible(input.items), hiddenAgentIds, folderItems)
      : pins.set(member.id, visible(input.items), hiddenAgentIds, folderItems);
  return json(200, peerSidebarPins(await runCauseEffect(saved), capabilities));
}

export function peerSidebarPins(snapshot: SidebarPinsSnapshot, capabilities: ReadonlySet<string>): SidebarPinsSnapshot {
  if (capabilities.has(SIDEBAR_FOLDER_PINS_CAPABILITY)) return snapshot;
  const { folderItems: _folderItems, ...rest } = snapshot;
  return rest;
}

function parsedPins(body: unknown) {
  try {
    return parseSetSidebarPinsInput(body);
  } catch (error) {
    throw new HttpError(400, error instanceof Error ? error.message : "Invalid pinned chats request.");
  }
}

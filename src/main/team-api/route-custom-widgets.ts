import {
  type CustomWidgetAction,
  type CustomWidgetPictureRequest,
  parseCustomWidgetAction,
  parseCustomWidgetPictureRequest,
} from "@openbot/contracts/custom-widgets";
import { CUSTOM_WIDGETS_CAPABILITY, CUSTOM_WIDGETS_ROUTES } from "@openbot/contracts/team-protocol/custom-widgets-v1";
import { sourceText } from "@openbot/i18n/source";
import { CustomWidgetChangeRefused, type StoredCustomWidget } from "../../backend/custom-widget-store";
import { runCauseEffect } from "../../backend/effect-boundary";
import type { TeamApiCustomWidgets } from "./dependencies";
import { HttpError } from "./http-error";
import type { RouteOutcome, TeamApiRequestContext } from "./request-context";
import { readJson, requireAgentLevel } from "./request-helpers";
import { dashboardAgentShown } from "./route-dashboard";

export interface CustomWidgetRouteDependencies {
  widgets: TeamApiCustomWidgets | undefined;
  hiddenAgentIds: ReadonlySet<string>;
  agentIds: () => ReadonlySet<string>;
  accountOf: (memberId: string) => string | null;
}

export function customWidgetRequesterIds(memberId: string, accountId: string | null): string[] {
  return accountId ? [memberId, `local-user:${accountId}`] : [memberId];
}

function parsedAction(body: unknown): CustomWidgetAction {
  try {
    return parseCustomWidgetAction(body);
  } catch (error) {
    throw new HttpError(400, error instanceof Error ? error.message : "Invalid widget action.");
  }
}

function parsedPictureRequest(body: unknown): CustomWidgetPictureRequest {
  try {
    return parseCustomWidgetPictureRequest(body);
  } catch (error) {
    throw new HttpError(400, error instanceof Error ? error.message : "Invalid widget picture request.");
  }
}

export async function routeCustomWidgets(
  context: TeamApiRequestContext,
  { widgets, hiddenAgentIds, agentIds, accountOf }: CustomWidgetRouteDependencies,
): Promise<RouteOutcome> {
  const { method, url, capabilities, member, request, json } = context;
  if (method !== "POST" || !Object.values(CUSTOM_WIDGETS_ROUTES).some((path) => path === url.pathname))
    return "unmatched";
  if (!widgets || !capabilities.has(CUSTOM_WIDGETS_CAPABILITY))
    throw new HttpError(400, sourceText("error.team.customWidgetsUnsupported"));
  const body = await readJson(request);
  const agentShown = dashboardAgentShown(member.role, hiddenAgentIds, agentIds);
  const requesterIds = customWidgetRequesterIds(member.id, accountOf(member.id));
  const shown = (widget: StoredCustomWidget) =>
    agentShown(widget.agentId) && widget.ownerIds.some((ownerId) => requesterIds.includes(ownerId));
  if (url.pathname === CUSTOM_WIDGETS_ROUTES.read) return json(200, widgets.snapshot(shown));
  if (url.pathname === CUSTOM_WIDGETS_ROUTES.picture) {
    const pictureRequest = parsedPictureRequest(body);
    const owner = widgets.find(pictureRequest.widgetId);
    if (!owner || !shown(owner)) throw new HttpError(404, sourceText("error.backend.customWidgetGone"));
    const picture = await runCauseEffect(widgets.readPicture(owner.id, pictureRequest.key));
    if (!picture) throw new HttpError(404, sourceText("error.backend.customWidgetPictureGone"));
    return json(200, {
      key: picture.key,
      type: picture.type,
      hash: picture.hash,
      data: Buffer.from(picture.bytes).toString("base64"),
    });
  }
  const action = parsedAction(body);
  const widget = widgets.find(action.widgetId);
  if (!widget || !shown(widget)) throw new HttpError(404, sourceText("error.backend.customWidgetGone"));
  requireAgentLevel(context, widget.agentId, "chat");
  try {
    await runCauseEffect(widgets.apply(action));
  } catch (error) {
    if (error instanceof CustomWidgetChangeRefused)
      throw new HttpError(error.reason === "unknown-widget" ? 404 : 400, error.message);
    throw error;
  }
  return json(200, widgets.snapshot(shown));
}

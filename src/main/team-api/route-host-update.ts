import type { HostUpdateSettingsChange, HostUpdateStatus, UpdateRestartMode } from "@openbot/contracts/ipc";
import {
  HOST_MEMBER_UPDATE_CAPABILITY,
  HOST_MEMBER_UPDATE_ROUTES,
} from "@openbot/contracts/team-protocol/host-member-update-v1";
import { HOST_RELEASE_CAPABILITY, HOST_RELEASE_ROUTES } from "@openbot/contracts/team-protocol/host-release-v1";
import {
  HOST_UPDATE_EARLY_ACCESS_CAPABILITY,
  HOST_UPDATE_EARLY_ACCESS_ROUTES,
} from "@openbot/contracts/team-protocol/host-update-early-access-v1";
import {
  HOST_UPDATE_STATUS_V2_CAPABILITY,
  HOST_UPDATE_STATUS_V2_ROUTES,
} from "@openbot/contracts/team-protocol/host-update-status-v2";
import {
  HOST_UPDATE_CAPABILITY,
  HOST_UPDATE_RESTART_MODES,
  HOST_UPDATE_ROUTES,
  HOST_UPDATE_WAIT_REASON_LIMIT,
  HOST_UPDATE_WAIT_REASONS,
} from "@openbot/contracts/team-protocol/host-update-v1";
import { sourceText } from "@openbot/i18n/source";
import { runCauseEffect } from "../../backend/effect-boundary";
import { RequestedUpdateRefusal } from "../requested-update";
import type { TeamApiAdmin } from "./dependencies";
import { HttpError } from "./http-error";
import type { RouteOutcome, TeamApiRequestContext } from "./request-context";
import { readJson, requireAdmin } from "./request-helpers";

const MEMBER_ROUTES = new Set<string>(Object.values(HOST_MEMBER_UPDATE_ROUTES));
const ROUTES = new Set<string>(Object.values(HOST_UPDATE_ROUTES));
const EARLY_ACCESS_ROUTES = new Set<string>(Object.values(HOST_UPDATE_EARLY_ACCESS_ROUTES));
const WAIT_REASONS = new Set<string>(HOST_UPDATE_WAIT_REASONS);

export async function routeHostUpdate(
  context: TeamApiRequestContext,
  admin: TeamApiAdmin | undefined,
): Promise<RouteOutcome> {
  const { method, url, capabilities, member, request, json } = context;
  if (
    method === "POST" &&
    (url.pathname === HOST_RELEASE_ROUTES.status || url.pathname === HOST_RELEASE_ROUTES.check)
  ) {
    if (!admin?.release || !capabilities.has(HOST_RELEASE_CAPABILITY))
      throw new HttpError(400, sourceText("error.team.hostUpdateUnsupported"));
    return json(
      200,
      url.pathname === HOST_RELEASE_ROUTES.status
        ? admin.release.snapshot()
        : await runCauseEffect(admin.release.check()),
    );
  }
  if (method === "POST" && EARLY_ACCESS_ROUTES.has(url.pathname)) return routeEarlyAccess(context, admin);
  const detailed =
    url.pathname === HOST_UPDATE_STATUS_V2_ROUTES.admin || url.pathname === HOST_UPDATE_STATUS_V2_ROUTES.member;
  const memberRoute = MEMBER_ROUTES.has(url.pathname) || url.pathname === HOST_UPDATE_STATUS_V2_ROUTES.member;
  if (method !== "POST" || (!detailed && !memberRoute && !ROUTES.has(url.pathname))) return "unmatched";
  const update = admin?.update;
  if (!update || !capabilities.has(memberRoute ? HOST_MEMBER_UPDATE_CAPABILITY : HOST_UPDATE_CAPABILITY))
    throw new HttpError(400, sourceText("error.team.hostUpdateUnsupported"));
  if (!memberRoute) requireAdmin(member);
  if (detailed) {
    if (!capabilities.has(HOST_UPDATE_STATUS_V2_CAPABILITY))
      throw new HttpError(400, sourceText("error.team.hostUpdateUnsupported"));
    return json(200, wireSnapshot(update.snapshot(), true));
  }
  try {
    if (memberRoute) {
      if (url.pathname === HOST_MEMBER_UPDATE_ROUTES.status) return json(200, wireSnapshot(update.snapshot()));
      if (url.pathname === HOST_MEMBER_UPDATE_ROUTES.check)
        return json(200, wireSnapshot(await runCauseEffect(update.check())));
      await readJson(request);
      return json(
        200,
        wireSnapshot(
          await runCauseEffect(
            update.requestWhenIdle({ id: member.id, name: (member.name ?? member.username).slice(0, 128) }),
          ),
        ),
      );
    }
    if (url.pathname === HOST_UPDATE_ROUTES.status) return json(200, wireSnapshot(update.snapshot()));
    if (url.pathname === HOST_UPDATE_ROUTES.check) return json(200, wireSnapshot(await runCauseEffect(update.check())));
    if (url.pathname === HOST_UPDATE_ROUTES.cancel) return json(200, wireSnapshot(update.cancel()));
    const body = await readJson(request);
    if (url.pathname === HOST_UPDATE_ROUTES.settings)
      return json(
        200,
        wireSnapshot(await runCauseEffect(update.changeSettings(settingsChange(body.autoDownload, body.autoInstall)))),
      );
    const mode = restartMode(body.restart);
    const name = (member.name ?? member.username).slice(0, 128);
    return json(200, wireSnapshot(await runCauseEffect(update.start({ id: member.id, name }, mode))));
  } catch (error) {
    if (error instanceof RequestedUpdateRefusal)
      throw new HttpError(error.reason === "disabled" ? 403 : 409, error.message);
    throw error;
  }
}

async function routeEarlyAccess(context: TeamApiRequestContext, admin: TeamApiAdmin | undefined) {
  const { url, capabilities, member, request, json } = context;
  const update = admin?.update;
  if (!update || !capabilities.has(HOST_UPDATE_EARLY_ACCESS_CAPABILITY))
    throw new HttpError(400, sourceText("error.team.hostUpdateUnsupported"));
  requireAdmin(member);
  try {
    if (url.pathname === HOST_UPDATE_EARLY_ACCESS_ROUTES.read) return json(200, update.earlyAccess());
    const { earlyAccess } = await readJson(request);
    if (typeof earlyAccess !== "boolean") throw new HttpError(400, "A valid JSON object is required.");
    return json(200, await runCauseEffect(update.changeEarlyAccess(earlyAccess)));
  } catch (error) {
    if (error instanceof RequestedUpdateRefusal)
      throw new HttpError(error.reason === "disabled" ? 403 : 409, error.message);
    throw error;
  }
}

function restartMode(value: unknown): UpdateRestartMode {
  const mode = HOST_UPDATE_RESTART_MODES.find((candidate) => candidate === value);
  if (!mode) throw new HttpError(400, "A valid JSON object is required.");
  return mode;
}

function settingsChange(autoDownload: unknown, autoInstall: unknown): HostUpdateSettingsChange {
  return {
    ...(typeof autoDownload === "boolean" ? { autoDownload } : {}),
    ...(typeof autoInstall === "boolean" ? { autoInstall } : {}),
  };
}

function wireWaitReason(reason: string, detailed: boolean): string {
  if (detailed && reason === "temporary-space") return reason;
  if (reason === "background-work") return "agent-turn";
  return WAIT_REASONS.has(reason) ? reason : "other";
}

function wireSnapshot(status: HostUpdateStatus, detailed = false): HostUpdateStatus {
  if (!status.restart) return status;
  const reasons = status.restart.waitingFor.map((reason) => wireWaitReason(reason, detailed));
  const waitingFor = [...new Set(reasons)].slice(0, HOST_UPDATE_WAIT_REASON_LIMIT);
  return {
    ...status,
    restart: { ...status.restart, requestedBy: status.restart.requestedBy?.slice(0, 128) ?? null, waitingFor },
  };
}

import { DECISION_MODELS, isDecisionRequest } from "@openbot/contracts/ipc";
import {
  HOST_DECISION_MODELS_CAPABILITY,
  HOST_DECISION_MODELS_ROUTES,
} from "@openbot/contracts/team-protocol/decision-models-v1";
import { sourceText } from "@openbot/i18n/source";
import { runCauseEffect } from "../../backend/effect-boundary";
import { parseServerDecisionSettings } from "../server-decision-preference-store";
import type { TeamApiAdmin } from "./dependencies";
import { HttpError } from "./http-error";
import type { RouteOutcome, TeamApiRequestContext } from "./request-context";
import { readJson, requireAdmin } from "./request-helpers";

export async function routeHostDecisionModels(
  context: TeamApiRequestContext,
  admin: TeamApiAdmin | undefined,
): Promise<RouteOutcome> {
  const { method, url, capabilities, member, request, json } = context;
  if (method !== "POST") return "unmatched";
  const settings = url.pathname === HOST_DECISION_MODELS_ROUTES.settings;
  const update = url.pathname === HOST_DECISION_MODELS_ROUTES.update;
  const models = url.pathname === HOST_DECISION_MODELS_ROUTES.models;
  const test = url.pathname === HOST_DECISION_MODELS_ROUTES.test;
  if (!settings && !update && !models && !test) return "unmatched";
  const store = admin?.serverDecision;
  if (!store || !capabilities.has(HOST_DECISION_MODELS_CAPABILITY))
    throw new HttpError(400, sourceText("error.decision.notConfigured"));
  requireAdmin(member);
  if (settings) return json(200, store.get());
  if (models) return json(200, [...DECISION_MODELS]);
  const body = await readJson(request);
  if (update) {
    let change: ReturnType<typeof parseServerDecisionSettings>;
    try {
      change = parseServerDecisionSettings(body);
    } catch (error) {
      throw new HttpError(400, error instanceof Error ? error.message : "The decision setting is invalid.");
    }
    return json(200, await runCauseEffect(store.set(change)));
  }
  if (!isDecisionRequest(body)) throw new HttpError(400, sourceText("error.decision.invalidResponse"));
  const current = store.get();
  if (!current.enabled) throw new HttpError(400, sourceText("error.decision.notConfigured"));
  const decision = admin?.decision;
  if (!decision) throw new HttpError(400, sourceText("error.decision.notConfigured"));
  return json(200, await runCauseEffect(decision.ask(body, current.timeoutMs)));
}

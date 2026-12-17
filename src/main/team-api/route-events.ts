import { isReleasedRoutineSchedule } from "@openbot/contracts/ipc";
import { EVENTS_CAPABILITY, EVENTS_ROUTES } from "@openbot/contracts/team-protocol/events-v1";
import { ROUTINE_CARDS_CAPABILITY } from "@openbot/contracts/team-protocol/routine-cards-v1";
import {
  ROUTINE_RECOVERY_CAPABILITY,
  ROUTINE_RECOVERY_ROUTES,
} from "@openbot/contracts/team-protocol/routine-recovery-v1";
import {
  WEBHOOK_AGENT_SECRET_CAPABILITY,
  WEBHOOK_AGENT_SECRET_ROUTES,
} from "@openbot/contracts/team-protocol/webhook-agent-secret-v1";
import { WEBHOOK_DOMAIN_CAPABILITY, WEBHOOK_DOMAIN_ROUTES } from "@openbot/contracts/team-protocol/webhook-domain-v1";
import {
  WEBHOOK_SENDER_SECRET_CAPABILITY,
  WEBHOOK_SENDER_SECRET_ROUTES,
} from "@openbot/contracts/team-protocol/webhook-sender-secret-v1";
import { WEBHOOK_TESTS_CAPABILITY, WEBHOOK_TESTS_ROUTES } from "@openbot/contracts/team-protocol/webhook-tests-v1";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import { type HostEventsApi, HostEventsFailure, hostEventsFailureMessage } from "../host-events-api";
import {
  parseEventRoutineRef,
  parseListEventActivity,
  parseListEventRoutineRuns,
  parseListEventRoutines,
  parseSaveEventRoutine,
  parseSetWebhookSecret,
  parseWebhookDomainSettings,
} from "../host-events-inputs";
import { HttpError } from "./http-error";
import type { RouteOutcome, TeamApiRequestContext } from "./request-context";
import { readJson, requireAdmin, requireReleasedSchedule } from "./request-helpers";

const EVENT_ROUTE_PATHS = new Set<string>(Object.values(EVENTS_ROUTES));
const RECOVERY_ROUTE_PATHS = new Set<string>(Object.values(ROUTINE_RECOVERY_ROUTES));
const DOMAIN_ROUTE_PATHS = new Set<string>(Object.values(WEBHOOK_DOMAIN_ROUTES));

export interface EventsRouteDependencies {
  events?: HostEventsApi | undefined;
}

export async function runEventsEffect<A>(operation: Effect.Effect<A, HostEventsFailure>): Promise<A> {
  try {
    return await Effect.runPromise(operation);
  } catch (error) {
    const message = error instanceof HostEventsFailure ? hostEventsFailureMessage(error) : null;
    if (message !== null) throw new HttpError(400, message);
    throw error;
  }
}

function parseEventsInput<A>(parse: () => A): A {
  try {
    return parse();
  } catch {
    throw new HttpError(400, sourceText("error.backend.webhookSettingsInvalid"));
  }
}

export async function routeEvents(
  context: TeamApiRequestContext,
  { events }: EventsRouteDependencies,
): Promise<RouteOutcome> {
  const { method, url, capabilities, member, request, json } = context;
  const path = url.pathname;
  const capability = RECOVERY_ROUTE_PATHS.has(path)
    ? ROUTINE_RECOVERY_CAPABILITY
    : path === WEBHOOK_TESTS_ROUTES.send
      ? WEBHOOK_TESTS_CAPABILITY
      : path === WEBHOOK_SENDER_SECRET_ROUTES.set
        ? WEBHOOK_SENDER_SECRET_CAPABILITY
        : path === WEBHOOK_AGENT_SECRET_ROUTES.give
          ? WEBHOOK_AGENT_SECRET_CAPABILITY
          : DOMAIN_ROUTE_PATHS.has(path)
            ? WEBHOOK_DOMAIN_CAPABILITY
            : EVENTS_CAPABILITY;
  if ((capability === EVENTS_CAPABILITY && !EVENT_ROUTE_PATHS.has(path)) || method !== "POST") return "unmatched";
  if (!events || !capabilities.has(capability)) {
    throw new HttpError(400, sourceText("error.backend.eventsUnavailable"));
  }
  requireAdmin(member);
  const body = await readJson(request);
  const input = <A>(parse: (value: unknown) => A): A => parseEventsInput(() => parse(body));
  switch (path) {
    case EVENTS_ROUTES.status:
      return json(200, await runEventsEffect(events.getStatus()));
    case EVENTS_ROUTES.listRoutines:
    case ROUTINE_RECOVERY_ROUTES.listRoutines:
      return json(
        200,
        (await runEventsEffect(events.listRoutines(input(parseListEventRoutines)))).filter(
          ({ trigger }) => trigger.kind !== "schedule" || isReleasedRoutineSchedule(trigger.schedule),
        ),
      );
    case EVENTS_ROUTES.saveRoutine:
    case ROUTINE_RECOVERY_ROUTES.saveRoutine: {
      const routine = input(parseSaveEventRoutine);
      if (routine.trigger.kind === "schedule") requireReleasedSchedule(routine.trigger.schedule);
      if (routine.id !== undefined) {
        const saved = await runEventsEffect(events.listRoutines({ owner: routine.owner }));
        const hidden = saved.some(
          ({ id, trigger }) =>
            id === routine.id && trigger.kind === "schedule" && !isReleasedRoutineSchedule(trigger.schedule),
        );
        if (hidden) throw new HttpError(404, sourceText("error.backend.routineGone"));
      }
      const legacyChat =
        routine.owner.kind === "agent" &&
        !capabilities.has(ROUTINE_CARDS_CAPABILITY) &&
        (routine.runIn === "chat" || (routine.id === undefined && !routine.runIn));
      return json(200, await runEventsEffect(events.saveRoutine(routine, { legacyChat })));
    }
    case ROUTINE_RECOVERY_ROUTES.listRuns:
      return json(200, await runEventsEffect(events.listRoutineRuns(input(parseListEventRoutineRuns))));
    case EVENTS_ROUTES.deleteRoutine:
      await runEventsEffect(events.deleteRoutine(input(parseEventRoutineRef)));
      return json(200, {});
    case EVENTS_ROUTES.testRoutine:
      await runEventsEffect(events.testRoutine(input(parseEventRoutineRef)));
      return json(200, {});
    case EVENTS_ROUTES.rotateSecret:
      return json(200, await runEventsEffect(events.rotateSecret(input(parseEventRoutineRef))));
    case WEBHOOK_SENDER_SECRET_ROUTES.set:
      await runEventsEffect(events.setSecret(input(parseSetWebhookSecret)));
      return json(200, {});
    case WEBHOOK_AGENT_SECRET_ROUTES.give:
      return json(200, await runEventsEffect(events.giveSecretToAgent(input(parseEventRoutineRef))));
    case WEBHOOK_TESTS_ROUTES.send:
      return json(200, await runEventsEffect(events.sendTestEvent(input(parseEventRoutineRef))));
    case WEBHOOK_DOMAIN_ROUTES.settings:
      return json(200, await runEventsEffect(events.getWebhookDomain()));
    case WEBHOOK_DOMAIN_ROUTES.update:
      return json(200, await runEventsEffect(events.setWebhookDomain(input(parseWebhookDomainSettings))));
    case EVENTS_ROUTES.listActivity:
      return json(200, await runEventsEffect(events.listActivity(input(parseListEventActivity))));
  }
  return "unmatched";
}

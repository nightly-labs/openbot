import type { RoutineLimitPolicy, RoutineRunPlace } from "@openbot/contracts/ipc";
import { type EventFilter, type EventRoutine, isEventFilter } from "@openbot/contracts/ipc-events";
import { type DynamicRecord, isString } from "@openbot/contracts/runtime-values";
import { WEBHOOK_DELIVERY_BODY_BYTES_LIMIT } from "@openbot/contracts/signal-protocol/messages";
import {
  WEBHOOK_DELIVERY_ID_HEADER,
  WEBHOOK_MAX_CLOCK_SKEW_SECONDS,
  WEBHOOK_SIGNATURE_HEADER,
  WEBHOOK_TIMESTAMP_HEADER,
} from "@openbot/contracts/signal-protocol/webhook-route";
import { createOpenBotLogger } from "@openbot/logging";
import { RoutineInputError } from "@openbot/team-client/routine-schedule";
import { Effect } from "effect";
import type { RoutineOperationFailed } from "./routine-scheduler";

export const CREATE_WEBHOOK_ROUTINE_TOOL = "create_webhook_routine";

export const CREATE_WEBHOOK_ROUTINE_ARGUMENTS = [
  "agentId",
  "name",
  "instruction",
  "eventType",
  "filters",
  "active",
  "limitPolicy",
  "runIn",
] as const;

export const UPDATE_WEBHOOK_ROUTINE_TOOL = "update_webhook_routine";

export const UPDATE_WEBHOOK_ROUTINE_ARGUMENTS = [
  "agentId",
  "routineId",
  "name",
  "instruction",
  "eventType",
  "filters",
  "active",
  "limitPolicy",
  "runIn",
] as const;

const WEBHOOK_REQUEST_FORMAT = {
  method: "POST",
  contentType: "application/json",
  body: '{ "type": string, "occurredAt"?: ISO 8601 date-time, "data"?: any JSON value }',
  bodyLimitBytes: WEBHOOK_DELIVERY_BODY_BYTES_LIMIT,
  headers: {
    [WEBHOOK_TIMESTAMP_HEADER]: `Unix time in seconds. It must be within ${WEBHOOK_MAX_CLOCK_SKEW_SECONDS} seconds of the host clock.`,
    [WEBHOOK_DELIVERY_ID_HEADER]:
      "A unique ID for each event, up to 256 characters: a letter or a digit first, then letters, digits, '.', '_', ':' or '-'. A repeat of an ID is a duplicate.",
    [WEBHOOK_SIGNATURE_HEADER]:
      "sha256=<hex HMAC-SHA256 of '<timestamp>.<delivery ID>.<exact body bytes>', keyed with the signing secret>",
  },
  responses: {
    "202": "accepted",
    "200": "duplicate",
    "400": "the body is not the JSON above",
    "401": "bad signature, timestamp or delivery ID",
    "404": "the routine is gone",
    "413": "the body is too large",
    "503": "the host is offline or busy; retry later with the same delivery ID",
    "504": "the host did not answer in time and may have run it; retry with the same delivery ID",
  },
  standardWebhooks:
    "The URL also accepts Standard Webhooks requests, such as Composio, Svix and AgentMail send: webhook-id, webhook-timestamp and webhook-signature headers, or the same headers with the svix- prefix, and a JSON object body with a type field. The whole body becomes data, so filters can read /metadata/trigger_slug. These senders make their own signing secret, and the routine keeps its OpenBot secret until the person selects \"Use the sender's secret\" on the routine in the desktop app or the web client and pastes the sender's secret. A 401 for a signed request means the routine does not have the sender's secret, or the host clock is more than 5 minutes wrong.",
  otherSenders:
    'A sender that cannot make the OpenBot signature, such as Tally or Gumroad, uses "URL with secret" from the routine, or sends its last part in an Authorization: Bearer header. The routine shows "URL with secret" only when its secret is new or regenerated. Never ask for it in the chat and never write it in the chat: it is a secret. These requests can have any JSON body or an application/x-www-form-urlencoded body. The event type is the first text value of type, eventType, event_type or event in the body, or "webhook" when there is none, so set eventType to FORM_RESPONSE for Tally and to webhook for Gumroad. The whole body becomes data: filters read /data/formName for Tally, or /price for a Gumroad sale. A form field with the same name more than once becomes an array. A request with the same eventId or event_id as an earlier one does not start a second run.',
};

export interface WebhookRoutineWriter {
  save(input: {
    routineId?: string;
    agentId: string;
    name: string;
    instruction: string;
    active: boolean;
    timezone: string;
    eventType: string | null;
    filters: EventFilter[];
    limitPolicy?: RoutineLimitPolicy;
    runIn?: RoutineRunPlace;
  }): Effect.Effect<EventRoutine, RoutineOperationFailed>;
  delete(input: { agentId: string; routineId: string }): Effect.Effect<void, RoutineOperationFailed>;
}

type WebhookTriggerFields = { eventType: string | null; filters: EventFilter[] };

export function webhookToolTrigger(
  args: DynamicRecord,
  current: WebhookTriggerFields = { eventType: null, filters: [] },
): WebhookTriggerFields {
  const { eventType = current.eventType, filters = current.filters } = args;
  if (eventType !== null && (!isString(eventType) || !eventType.trim())) {
    throw new RoutineInputError("eventType must be a non-empty string or null.");
  }
  if (!Array.isArray(filters) || !filters.every(isEventFilter)) {
    throw new RoutineInputError('filters must be a list of { "pointer": JSON Pointer, "value": scalar }.');
  }
  return { eventType: eventType === null ? null : eventType.trim(), filters };
}

export function webhookSecretKeyName(routineId: string): string {
  return `WEBHOOK_SECRET_${routineId.replaceAll("-", "").toUpperCase()}`;
}

const logger = createOpenBotLogger("webhook-routine");

export interface WebhookSecretKeys {
  has(agentId: string, name: string): Effect.Effect<boolean, unknown>;
  remove(agentId: string, name: string): Effect.Effect<unknown, unknown>;
}

export function removeWebhookSecretKey(
  keys: WebhookSecretKeys,
  agentId: string,
  routineId: string,
): Effect.Effect<void> {
  const name = webhookSecretKeyName(routineId);
  return keys.has(agentId, name).pipe(
    Effect.flatMap((has) => (has ? keys.remove(agentId, name).pipe(Effect.asVoid) : Effect.void)),
    Effect.catch(() =>
      Effect.sync(() => logger.warn("The key of an old webhook routine signing secret was not removed.")),
    ),
  );
}

export function webhookRoutineSummary(routine: {
  id: string;
  name: string;
  active: boolean;
  trigger: { eventType: string | null; filters: EventFilter[]; url: string | null };
}) {
  const { eventType, filters, url } = routine.trigger;
  return { routineId: routine.id, name: routine.name, active: routine.active, eventType, filters, url };
}

export function webhookRoutineToolResult(routine: EventRoutine, cardInChat: boolean, updated = false) {
  const trigger = routine.trigger.kind === "webhook" ? routine.trigger : null;
  return {
    routineId: routine.id,
    name: routine.name,
    active: routine.active,
    eventType: trigger?.eventType ?? null,
    filters: trigger?.filters ?? [],
    url: trigger?.url ?? null,
    ...(trigger?.url ? {} : { urlPending: "The URL is not ready. The routine settings show it when it is." }),
    request: WEBHOOK_REQUEST_FORMAT,
    secret: updated
      ? "The signing secret did not change."
      : cardInChat
        ? "You do not have the signing secret. In the desktop app, a person who manages this host's webhook routines sees a card in this chat with buttons that make it, or give it to you. In the phone app, they tap the routine in this chat to open its settings, which have the same buttons. Anyone else gets it from that person, who can also do this in the routine's settings."
        : "You do not have the signing secret. A person who manages this host's webhook routines makes it, or gives it to you, in the routine's settings in the desktop app or the phone app.",
    secretKey: `When a person gives you the secret, you have the API key ${webhookSecretKeyName(routine.id)}: list_api_keys gives the path of its file. Do not show the secret in the chat.`,
  };
}

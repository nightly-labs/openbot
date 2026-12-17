import { isDynamicRecord } from "../runtime-values";
import {
  type AdminDecoder,
  adminRoute,
  fields,
  identifier,
  list,
  nullable,
  type OptionalRouteCodec,
  oneOf,
  string,
} from "./admin-wire";

export const SPOKEN_MESSAGE_CAPABILITY = "spoken-message-v1";

export const SPOKEN_MESSAGE_ROUTES = {
  send: "/v1/spoken-messages/send",
} as const;

const SEND_FIELDS = ["agentId", "text", "voiceRecordingDraftId", "clientMessageId", "timezone"];

const send: AdminDecoder = (input) => {
  if (!isDynamicRecord(input) || Object.keys(input).some((key) => !SEND_FIELDS.includes(key)))
    throw new Error("Invalid spoken message request.");
  return fields(
    { agentId: identifier, text: string(100_000) },
    { voiceRecordingDraftId: identifier, clientMessageId: identifier, timezone: string(128) },
  )(input);
};
const queuePosition: AdminDecoder = (input) => {
  if (typeof input !== "number" || !Number.isSafeInteger(input) || input < 1)
    throw new Error("Invalid spoken message queue position.");
  return input;
};
const receipt = fields({
  messageId: identifier,
  deliveries: list(
    fields({
      id: identifier,
      recipientAgentId: identifier,
      status: oneOf("queued", "starting", "running", "completed", "failed", "interrupted", "cancelled"),
      position: nullable(queuePosition),
    }),
    100,
  ),
});

export const SPOKEN_MESSAGE_CODECS: ReadonlyMap<string, OptionalRouteCodec> = new Map([
  [SPOKEN_MESSAGE_ROUTES.send, adminRoute(send, receipt)],
]);

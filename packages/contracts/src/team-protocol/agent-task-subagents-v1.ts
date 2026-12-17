import { isConversationSnapshot } from "../ipc-conversations";
import { copyJsonValue } from "../json-value";
import { isDynamicRecord } from "../runtime-values";
import { AGENT_TASKS_ROUTES } from "./agent-tasks-v1";
import { AGENT_THREAD_PAGES_ROUTES } from "./agent-thread-pages-v1";
import { MESSAGE_PINS_ROUTES } from "./message-pins-v1";
import type { OptionalTeamEvent } from "./optional-events";
import { teamRoutePathname } from "./route-pathname";
import { withConversationSubagents } from "./subagents-v1";
import type { TeamProtocolV2Json } from "./webrtc-framing";

export const AGENT_TASK_SUBAGENTS_CAPABILITY = "agent-task-subagents-v1";

const NESTED_CONVERSATION_ROUTES: ReadonlySet<string> = new Set([
  AGENT_THREAD_PAGES_ROUTES.readOlder,
  MESSAGE_PINS_ROUTES.readThread,
]);

export function withAgentTaskSubagents(
  path: string,
  projected: TeamProtocolV2Json,
  source: unknown,
): TeamProtocolV2Json {
  const route = teamRoutePathname(path);
  if (route === AGENT_TASKS_ROUTES.read) return withConversationSubagents(projected, source);
  if (!NESTED_CONVERSATION_ROUTES.has(route) || !isDynamicRecord(projected) || !isDynamicRecord(source))
    return projected;
  const conversation = projected.conversation;
  if (conversation === undefined) return projected;
  return { ...projected, conversation: withConversationSubagents(conversation, source.conversation) };
}

export function withAgentTaskEventSubagents(event: OptionalTeamEvent, source: unknown): OptionalTeamEvent {
  if (event.type !== "agent-task-conversation" || !isDynamicRecord(source)) return event;
  const projected: TeamProtocolV2Json = copyJsonValue(event.snapshot);
  const snapshot = withConversationSubagents(projected, source.snapshot);
  if (!isConversationSnapshot(snapshot)) throw new Error("Invalid agent task conversation event.");
  return { ...event, snapshot };
}

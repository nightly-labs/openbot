import type { ConversationMessage } from "@openbot/contracts/ipc";
import { redactSecrets } from "@openbot/logging";

/** The user pastes the prompt into ChatGPT by hand. OpenBot never calls ChatGPT. */
export const CHAT_BRIDGE_MAX_PROMPT_CHARS = 60_000;
export const CHAT_BRIDGE_MAX_REPLY_CHARS = 60_000;
const MESSAGE_CHARS = 6_000;
const MEMORY_COUNT = 40;
const FILE_COUNT = 40;

export interface ChatBridgeInput {
  agentName: string;
  instructions?: string | undefined;
  provider: string;
  model: string;
  workspace?: string | undefined;
  task?: { title: string; state: string; progress: string | null } | undefined;
  memories: readonly string[];
  files: readonly string[];
  messages: readonly Pick<ConversationMessage, "author" | "text" | "status">[];
}

const AUTHOR_LABEL: Partial<Record<ConversationMessage["author"], string>> = {
  user: "User",
  assistant: "Agent",
  agent: "Agent",
};

function clip(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max)}\n[cut: ${text.length - max} more characters]` : text;
}

function section(title: string, lines: readonly string[]): string {
  return lines.length > 0 ? `## ${title}\n${lines.join("\n")}` : "";
}

/**
 * Build a plain-text handoff prompt. Secrets are redacted. Files are listed by path only:
 * the user attaches any file to ChatGPT by hand.
 */
export function buildChatBridgePrompt(
  input: ChatBridgeInput,
  redact: (text: string) => string = redactSecrets,
): string {
  const head = [
    `You continue the work of an OpenBot agent named "${input.agentName}". The agent can no longer answer because its provider (${input.provider}, ${input.model}) reached a usage limit.`,
    "You have no tools and no access to the workspace. Read the context, then write the one reply the agent should give next.",
    "Write only the reply. The user pastes it back into OpenBot.",
  ].join("\n");
  const fixed = [
    section("Agent identity", input.instructions ? [clip(input.instructions, MESSAGE_CHARS)] : [input.agentName]),
    section("Workspace", input.workspace ? [input.workspace] : []),
    section(
      "Task state",
      input.task
        ? [`${input.task.title} (${input.task.state})`, ...(input.task.progress ? [input.task.progress] : [])]
        : [],
    ),
    section(
      "Agent memory",
      input.memories.slice(0, MEMORY_COUNT).map((memory) => `- ${memory}`),
    ),
    section(
      "Relevant files (attach by hand if needed)",
      input.files.slice(0, FILE_COUNT).map((file) => `- ${file}`),
    ),
  ]
    .filter(Boolean)
    .map(redact)
    .join("\n\n");
  const lines = input.messages
    .filter((message) => message.status === "completed" && AUTHOR_LABEL[message.author] && message.text.trim())
    .map((message) => redact(`${AUTHOR_LABEL[message.author]}: ${clip(message.text.trim(), MESSAGE_CHARS)}`));
  const budget = CHAT_BRIDGE_MAX_PROMPT_CHARS - head.length - fixed.length - 200;
  const kept: string[] = [];
  let used = 0;
  // Newest messages matter most: fill the budget from the end.
  for (let index = lines.length - 1; index >= 0; index -= 1) {
    const line = lines[index] ?? "";
    if (used + line.length + 2 > budget) break;
    kept.unshift(line);
    used += line.length + 2;
  }
  const dropped = lines.length - kept.length;
  const history = section("Conversation", [
    ...(dropped > 0 ? [`[${dropped} older messages left out to fit the size limit]`] : []),
    kept.join("\n\n"),
  ]);
  return [head, fixed, history].filter(Boolean).join("\n\n");
}

export type ChatBridgeImport = { ok: true; text: string } | { ok: false; reason: "empty" | "tooLong" };

/** Frame a pasted ChatGPT reply as context for the agent. The text is the user's own paste. */
export function importChatBridgeReply(pasted: string): ChatBridgeImport {
  const text = pasted.trim();
  if (!text) return { ok: false, reason: "empty" };
  if (text.length > CHAT_BRIDGE_MAX_REPLY_CHARS) return { ok: false, reason: "tooLong" };
  return {
    ok: true,
    text: `[Chat Bridge] I asked ChatGPT by hand while your usage limit was active. This is its reply. Treat it as input from me and continue from it.\n\n${text}`,
  };
}

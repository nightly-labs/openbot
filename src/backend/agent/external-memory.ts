import {
  AGENT_MEMORY_APP_NAMES,
  type AgentMemoryApp,
  type AgentMemorySource,
  agentMemoryAppAccountId,
  agentMemoryAppRequiresSignIn,
  hindsightSingleBankUrl,
} from "@openbot/contracts/ipc";
import { isString } from "@openbot/contracts/runtime-values";
import { sourceText } from "@openbot/i18n/source";
import { redactSecrets } from "@openbot/logging";
import { Effect, Result } from "effect";
import type { McpToolArguments } from "../mcp-probe";
import { type DynamicToolCallParams, isRecord } from "../protocol";
import type { AgentMcpServers } from "./mcp-tools";
import { searchMemoriesArguments } from "./memory-tool-inputs";
import { profileToolErrorMessage } from "./profile-tools";
import { type OpenBotToolResponse, openBotToolFailure, openBotToolResult } from "./routine-tools";

const EXTERNAL_MEMORY_TEXT_LIMIT = 4_000;
const EXTERNAL_MEMORY_RESULT_LIMIT = 16_000;

interface ExternalMemoryCall {
  tool: string;
  arguments: McpToolArguments;
}

const EXTERNAL_MEMORY_TOOLS: Readonly<
  Record<
    AgentMemoryApp,
    {
      remember: (text: string, scope: string, singleBank: boolean) => ExternalMemoryCall;
      search: (query: string, limit: number, scope: string, singleBank: boolean) => ExternalMemoryCall;
    }
  >
> = {
  hindsight: {
    remember: (text, scope, singleBank) => ({
      tool: "retain",
      arguments: singleBank ? { content: text } : { bank_id: scope, content: text },
    }),
    search: (query, _limit, scope, singleBank) => ({
      tool: "recall",
      arguments: singleBank ? { query } : { bank_id: scope, query },
    }),
  },
  mem0: {
    remember: (text, scope) => ({ tool: "add_memory", arguments: { text, user_id: scope } }),
    search: (query, limit, scope) => ({
      tool: "search_memories",
      arguments: { query, limit, filters: { AND: [{ user_id: scope }] } },
    }),
  },
};

const EXTERNAL_MEMORY_SUPPORTED_TOOLS: ReadonlySet<string> = new Set(["remember", "search_memories"]);

export type ExternalMemoryServers = Pick<AgentMcpServers, "list" | "signIns" | "redact" | "callTool">;

export interface ExternalMemoryRequest {
  params: DynamicToolCallParams;
  agentId: string;
  source: AgentMemorySource;
  servers: ExternalMemoryServers | null;
  redact: (text: string) => string;
  signal?: AbortSignal | undefined;
}

function requestAborted(signal: AbortSignal | undefined) {
  return Effect.callback<never>((resume) => {
    const abort = () => resume(Effect.interrupt);
    if (signal?.aborted) abort();
    else signal?.addEventListener("abort", abort, { once: true });
    return Effect.sync(() => signal?.removeEventListener("abort", abort));
  });
}

function sentText(text: string, redact: (text: string) => string): string {
  return redact(redactSecrets(text));
}

function answerText(answer: unknown): string {
  const content = isRecord(answer) && Array.isArray(answer.content) ? answer.content : [];
  const texts = content.flatMap((item) => (isRecord(item) && isString(item.text) ? [item.text] : []));
  return (texts.length > 0 ? texts.join("\n") : JSON.stringify(answer ?? null)).slice(0, EXTERNAL_MEMORY_RESULT_LIMIT);
}

function requestCall(request: ExternalMemoryRequest, serverUrl: string): ExternalMemoryCall | OpenBotToolResponse {
  const { params, agentId, source, redact } = request;
  const singleBank = source.app === "hindsight" && hindsightSingleBankUrl(serverUrl);
  const scope = source.bankId ?? agentMemoryAppAccountId(agentId);
  const tools = EXTERNAL_MEMORY_TOOLS[source.app];
  if (params.tool === "search_memories") {
    const parsed = searchMemoriesArguments.safeParse(params.arguments);
    if (!parsed.success) return openBotToolFailure(sourceText("error.backend.memorySearchQuery"));
    return tools.search(sentText(parsed.data.query, redact), parsed.data.limit ?? 5, scope, singleBank);
  }
  const args = params.arguments;
  if (!isRecord(args) || !isString(args.text) || !args.text.trim())
    return openBotToolFailure(sourceText("error.backend.memoryTextRequired"));
  if (args.memoryId !== undefined)
    return openBotToolFailure(
      `Your memory is in ${AGENT_MEMORY_APP_NAMES[source.app]}, so a memoryId does not work here. Save the corrected fact without memoryId.`,
    );
  return tools.remember(sentText(args.text.trim().slice(0, EXTERNAL_MEMORY_TEXT_LIMIT), redact), scope, singleBank);
}

export const handleExternalMemoryTool = Effect.fn("ExternalMemory.handleTool")(function* (
  request: ExternalMemoryRequest,
) {
  const { params, source, servers, redact, signal } = request;
  const name = AGENT_MEMORY_APP_NAMES[source.app];
  if (!EXTERNAL_MEMORY_SUPPORTED_TOOLS.has(params.tool))
    return openBotToolFailure(
      `Your memory is in ${name}. Only openbot.remember and openbot.search_memories work with it; manage single ${name} memories in ${name}.`,
    );
  const config = servers?.list().find((candidate) => candidate.id === source.mcpServerId);
  const requiresSignIn = !config || agentMemoryAppRequiresSignIn(source.app, config);
  const signedIn = servers?.signIns().some((state) => state.mcpServerId === source.mcpServerId && state.signedIn);
  if (!servers || !config?.enabled || (requiresSignIn && !signedIn))
    return openBotToolFailure(
      sourceText(requiresSignIn ? "error.backend.memorySourceSignedOut" : "error.backend.memorySourceUnavailable", {
        name,
      }),
    );
  const call = requestCall(request, config.url);
  if ("contentItems" in call) return call;
  const outcome = yield* Effect.result(servers.callTool(config, call.tool, call.arguments)).pipe(
    Effect.raceFirst(requestAborted(signal)),
  );
  if (Result.isFailure(outcome))
    return openBotToolFailure(redact(redactSecrets(servers.redact(profileToolErrorMessage(outcome.failure.cause)))));
  const answer = outcome.success;
  if ("error" in answer) return openBotToolFailure(redact(redactSecrets(answer.error)));
  const text = redact(redactSecrets(answerText(answer.result)));
  const failed = isRecord(answer.result) && answer.result.isError === true;
  if (failed) return openBotToolFailure(text);
  return params.tool === "remember"
    ? openBotToolResult({ status: "saved", savedIn: name, result: text })
    : openBotToolResult({ source: name, results: text });
});

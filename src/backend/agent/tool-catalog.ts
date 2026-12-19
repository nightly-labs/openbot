import type { AgentProviderId } from "@openbot/contracts/agent-providers";
import type { DynamicRecord } from "@openbot/contracts/runtime-values";
import { sourceText } from "@openbot/i18n/source";
import { z } from "zod";
import { BROWSER_TOOL_DEFINITIONS, browserDynamicTools, OPENBOT_BROWSER_NAMESPACE } from "../browser-tools";
import { CHANNEL_TOOL_DEFINITIONS } from "../channel-tools";
import type { DynamicToolNamespace } from "../local-mcp-bridge";
import { OPENBOT_DYNAMIC_TOOLS, OPENBOT_TOOL_DEFINITIONS } from "../openbot-tools";
import { type DynamicToolCallParams, isRecord, qualifiedToolName } from "../protocol";
import { isUltrafastEnabled, ULTRAFAST_ENV_VAR } from "../ultrafast/ultrafast-types";
import { advertisedJsonSchema } from "./advertised-json-schema";
import { nullStructuredItemPaths, withSchemaTypes } from "./schema-typed-arguments";
import { toolGuidance } from "./tool-guidance";

const DIRECT_NAMES = new Set([
  "ask_user",
  "ask_ui",
  "attach_files_to_response",
  "list_agents",
  "send_message",
  "start_task",
  "message_task",
  "close_task",
  "search_memories",
  "routine_no_update",
  "routine_report_failure",
  "remember",
  "forget_memory",
  "react_to_user_message",
  "request_api_key",
  "suggest_marketplace_app",
  "generate_image",
  "generate_video",
]);

const BASE_DIRECT_BROWSER_NAMES: readonly string[] = ["open", "list_tabs", "list_logins", "snapshot", "navigate"];

const DIRECT_INTERACTION_BROWSER_NAMES: readonly string[] = ["click", "type", "run_script"];

function directBrowserNames(enabled: boolean): ReadonlySet<string> {
  return new Set([...BASE_DIRECT_BROWSER_NAMES, ...(enabled ? ["run_goal"] : DIRECT_INTERACTION_BROWSER_NAMES)]);
}

function buildBuiltinCatalog(enabled: boolean) {
  return [OPENBOT_DYNAMIC_TOOLS, ...browserDynamicTools(enabled ? { [ULTRAFAST_ENV_VAR]: "1" } : {})].flatMap(
    (namespace) =>
      namespace.tools.map((tool) => ({
        namespace: namespace.name,
        tool: tool.name,
        name: `${namespace.name}.${tool.name}`,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
  );
}

type ToolCatalog = ReturnType<typeof buildBuiltinCatalog>;

function buildDirectBrowserDynamicTools(enabled: boolean) {
  const names = directBrowserNames(enabled);
  return browserDynamicTools(enabled ? { [ULTRAFAST_ENV_VAR]: "1" } : {}).map((namespace) => ({
    ...namespace,
    description: "OpenBot's private, persistent browser. Run the other openbot_browser tools with openbot.tool_call.",
    tools: namespace.tools.filter((tool) => names.has(tool.name)),
  }));
}

const OWN_WEB_SEARCH_PROVIDERS: ReadonlySet<AgentProviderId> = new Set([
  "codex",
  "claude",
  "grok",
  "opencode",
  "antigravity",
  "cursor",
  "cline",
  "muse",
  "hermes",
  "kimi",
  "devin",
  "copilot",
  "mistral",
]);

const terminalId = z.number().int().nonnegative();
export const commandWaitInput = z.union([
  z.strictObject({ new_commands: z.number().int().min(1).max(64) }),
  z.strictObject({ session_id: terminalId }),
  z.strictObject({ session_ids: z.array(terminalId).min(1).max(64) }),
]);
const CODEX_WAIT_FOR_COMMAND_TOOL: ToolCatalog[number] = {
  namespace: "openbot",
  tool: "wait_for_command",
  name: "openbot.wait_for_command",
  description:
    "Wait for all commands or a message. In the same response as exec_command, set new_commands to the number started. Otherwise use session_id or session_ids. Use write_stdin only for check_output.",
  inputSchema: advertisedJsonSchema(commandWaitInput),
};

function catalogFor(provider: AgentProviderId): ToolCatalog {
  const state = catalogState();
  if (provider === "codex") return state.codexCatalog;
  return OWN_WEB_SEARCH_PROVIDERS.has(provider) ? state.ownWebSearchCatalog : state.catalog;
}

function catalogNames(catalog: ToolCatalog): string {
  const groups = new Map<string, string[]>();
  for (const tool of catalog) groups.set(tool.namespace, [...(groups.get(tool.namespace) ?? []), tool.tool]);
  return [...groups].map(([namespace, tools]) => `${namespace}.{${tools.join(", ")}}`).join("; ");
}

const qualifiedName = z.string().trim().min(1).max(160);
const searchQuery = z.string().trim().min(1).max(200);
const searchShape = {
  queries: z.array(searchQuery).min(1).max(10).optional(),
  query: searchQuery.optional(),
  limit: z.number().int().min(1).max(10).optional(),
};
const describeShape = { names: z.array(qualifiedName).min(1).max(10).optional(), name: qualifiedName.optional() };
const callShape = {
  name: qualifiedName.optional(),
  tool: z.string().optional(),
  arguments: z.object({}).catchall(z.unknown()),
};
const searchSchema = z
  .strictObject(searchShape)
  .refine((input) => input.queries !== undefined || input.query !== undefined);
const describeSchema = z
  .strictObject(describeShape)
  .refine((input) => input.names !== undefined || input.name !== undefined);
const callSchema = z.strictObject(callShape).refine((input) => input.name !== undefined || input.tool !== undefined);

const KIMI_ARGUMENT_VALUE = { anyOf: ["string", "number", "boolean", "object", "array"].map((type) => ({ type })) };
const kimiCallShape = {
  ...callShape,
  arguments: callShape.arguments.meta({ additionalProperties: KIMI_ARGUMENT_VALUE }),
};

const TOOL_SEARCH_DESCRIPTION =
  "Search by keyword or qualified name with queries (array) or query. Returns summaries (default 5, max 10) and top schemas. Describe only missing schemas. Run with tool_call, never directly.";

function toolDefinitions(catalog: ToolCatalog) {
  return [
    ...OPENBOT_TOOL_DEFINITIONS.filter((tool) => DIRECT_NAMES.has(tool.name)),
    {
      name: "tool_search",
      description: `${TOOL_SEARCH_DESCRIPTION} Catalog: ${catalogNames(catalog)}`,
      shape: searchShape,
    },
    {
      name: "tool_describe",
      description: "Load missing schemas and guidance together. Pass up to ten qualified names or one name.",
      shape: describeShape,
    },
    {
      name: "tool_call",
      description:
        "Call one original built-in tool by its qualified name and JSON arguments. Uses normal permissions and approvals. Cannot call discovery tools.",
      shape: callShape,
    },
  ];
}

function dynamicTools(
  definitions: ReturnType<typeof toolDefinitions>,
  directBrowserTools: ReturnType<typeof buildDirectBrowserDynamicTools>,
) {
  return [
    {
      type: "namespace" as const,
      name: "openbot",
      description: "OpenBot tools. Search, then call other built-in and browser tools.",
      tools: definitions.map((definition) => ({
        type: "function" as const,
        name: definition.name,
        description: definition.description,
        inputSchema: advertisedJsonSchema(z.strictObject(definition.shape)),
      })),
    },
    ...directBrowserTools,
  ];
}

const ANTIGRAVITY_DISCOVERY_TOOLS: DynamicToolNamespace["tools"] = [
  {
    type: "function",
    name: "tool_search",
    description: "Find catalog tools by keywords.",
    inputSchema: { type: "object", properties: { query: { type: "string" } }, required: ["query"] },
  },
  {
    type: "function",
    name: "tool_describe",
    description: "Get catalog tool schemas.",
    inputSchema: {
      type: "object",
      properties: { names: { type: "array", items: { type: "string" } } },
      required: ["names"],
    },
  },
  {
    type: "function",
    name: "tool_call",
    description: "Run a catalog tool or a missing MCP tool.",
    inputSchema: {
      type: "object",
      properties: {
        name: { type: "string" },
        arguments: { anyOf: [{ type: "object", properties: {}, additionalProperties: {} }, { type: "string" }] },
      },
      required: ["name"],
    },
  },
];

export function withCompactDiscoveryTools<
  Namespace extends { readonly name: string; readonly tools: readonly { readonly name: string }[] },
>(namespaces: readonly Namespace[]) {
  return namespaces.map((namespace) =>
    namespace.name === OPENBOT_DYNAMIC_TOOLS.name
      ? {
          ...namespace,
          tools: namespace.tools.map(
            (tool) => ANTIGRAVITY_DISCOVERY_TOOLS.find((compact) => compact.name === tool.name) ?? tool,
          ),
        }
      : namespace,
  );
}

interface CatalogState {
  readonly catalog: ToolCatalog;
  readonly ownWebSearchCatalog: ToolCatalog;
  readonly codexCatalog: ToolCatalog;
  readonly directBrowserToolDefinitions: readonly (typeof BROWSER_TOOL_DEFINITIONS)[number][];
  readonly allToolDefinitions: ReturnType<typeof toolDefinitions>;
  readonly ownWebSearchToolDefinitions: ReturnType<typeof toolDefinitions>;
  readonly allDynamicTools: ReturnType<typeof dynamicTools>;
  readonly ownWebSearchDynamicTools: ReturnType<typeof dynamicTools>;
  readonly kimiDynamicTools: ReturnType<typeof dynamicTools>;
  readonly antigravityDynamicTools: ReturnType<typeof dynamicTools>;
  readonly browserPrimerTools: readonly ToolCatalog[number][];
  readonly directBrowserCatalog: readonly ToolCatalog[number][];
  readonly browserScriptTool: ToolCatalog[number];
  readonly workflowTools: ToolCatalog;
}

function buildCatalogState(enabled: boolean): CatalogState {
  const catalog = buildBuiltinCatalog(enabled);
  const directNames = directBrowserNames(enabled);
  const directBrowserTools = buildDirectBrowserDynamicTools(enabled);
  const ownWebSearchCatalog = catalog.filter((tool) => tool.name !== `${OPENBOT_DYNAMIC_TOOLS.name}.web_search`);
  const codexCatalog = [...ownWebSearchCatalog, CODEX_WAIT_FOR_COMMAND_TOOL];
  const allToolDefinitions = toolDefinitions(catalog);
  const ownWebSearchToolDefinitions = toolDefinitions(ownWebSearchCatalog);
  return {
    catalog,
    ownWebSearchCatalog,
    codexCatalog,
    directBrowserToolDefinitions: BROWSER_TOOL_DEFINITIONS.filter((definition) => directNames.has(definition.name)),
    allToolDefinitions,
    ownWebSearchToolDefinitions,
    allDynamicTools: dynamicTools(allToolDefinitions, directBrowserTools),
    ownWebSearchDynamicTools: dynamicTools(ownWebSearchToolDefinitions, directBrowserTools),
    kimiDynamicTools: dynamicTools(
      ownWebSearchToolDefinitions.map((definition) =>
        definition.name === "tool_call" ? { ...definition, shape: kimiCallShape } : definition,
      ),
      directBrowserTools,
    ),
    antigravityDynamicTools: withCompactDiscoveryTools(
      dynamicTools(toolDefinitions(ownWebSearchCatalog), directBrowserTools),
    ),
    browserPrimerTools: ["wait_for"].map((tool) => requireTool(`${OPENBOT_BROWSER_NAMESPACE}.${tool}`, catalog)),
    directBrowserCatalog: [...directNames]
      .filter((tool) => tool !== "list_logins")
      .map((tool) => requireTool(`${OPENBOT_BROWSER_NAMESPACE}.${tool}`, catalog)),
    browserScriptTool: requireTool(`${OPENBOT_BROWSER_NAMESPACE}.run_script`, catalog),
    workflowTools: catalog.filter(
      (entry) =>
        entry.namespace === OPENBOT_DYNAMIC_TOOLS.name && words(entry.tool).some((word) => WORKFLOW_WORDS.has(word)),
    ),
  };
}

const catalogStates: Partial<Record<"false" | "true", CatalogState>> = {};

function catalogState(): CatalogState {
  const enabled = isUltrafastEnabled();
  const key = enabled ? "true" : "false";
  const cached = catalogStates[key];
  if (cached !== undefined) return cached;
  const state = buildCatalogState(enabled);
  catalogStates[key] = state;
  return state;
}

export function toolCatalogNames(provider: AgentProviderId): string {
  return catalogNames(catalogFor(provider));
}

export function visibleToolDefinitions(provider: AgentProviderId) {
  const state = catalogState();
  return OWN_WEB_SEARCH_PROVIDERS.has(provider) ? state.ownWebSearchToolDefinitions : state.allToolDefinitions;
}

export function visibleDynamicTools(provider: AgentProviderId) {
  const state = catalogState();
  if (provider === "kimi") return state.kimiDynamicTools;
  if (provider === "antigravity") return state.antigravityDynamicTools;
  return OWN_WEB_SEARCH_PROVIDERS.has(provider) ? state.ownWebSearchDynamicTools : state.allDynamicTools;
}

function mcpCatalogTools(catalog: ToolCatalog): Map<string, DynamicToolNamespace["tools"][number]> {
  const browserCore = new Set(toolGuidance(OPENBOT_BROWSER_NAMESPACE, "snapshot"));
  return new Map(
    catalog.map((entry) => {
      const guidance = toolGuidance(entry.namespace, entry.tool)
        .filter((section) => !browserCore.has(section))
        .join("\n");
      const inputSchema = {
        ...entry.inputSchema,
        type: "object" as const,
        ...(guidance ? { description: guidance } : {}),
      };
      return [entry.name, { type: "function" as const, name: entry.tool, description: entry.description, inputSchema }];
    }),
  );
}

const mcpCatalogs = new Map<ToolCatalog, ReturnType<typeof mcpCatalogTools>>();

function mcpToolsFor(catalog: ToolCatalog) {
  const cached = mcpCatalogs.get(catalog);
  if (cached !== undefined) return cached;
  const tools = mcpCatalogTools(catalog);
  mcpCatalogs.set(catalog, tools);
  return tools;
}

const OWN_SEARCH_TOOLS: ReadonlySet<string> = new Set(["tool_search", "tool_describe"]);

export function withCatalogTools(
  namespaces: readonly DynamicToolNamespace[],
  provider: AgentProviderId,
): DynamicToolNamespace[] {
  const catalog = catalogFor(provider);
  const tools = mcpToolsFor(catalog);
  return namespaces.map((namespace) => {
    const listed = namespace.tools
      .filter((tool) => namespace.name !== OPENBOT_DYNAMIC_TOOLS.name || !OWN_SEARCH_TOOLS.has(tool.name))
      .map((tool) => tools.get(`${namespace.name}.${tool.name}`) ?? tool);
    const names = new Set(listed.map((tool) => tool.name));
    const added = catalog
      .filter((entry) => entry.namespace === namespace.name && !names.has(entry.tool))
      .flatMap((entry) => tools.get(entry.name) ?? []);
    return { ...namespace, tools: [...listed, ...added] };
  });
}

const CHANNEL_TOOL_NAMES: ReadonlySet<string> = new Set(
  CHANNEL_TOOL_DEFINITIONS.map((definition) => `${OPENBOT_DYNAMIC_TOOLS.name}.${definition.name}`),
);

export function withChannelTools(namespaces: readonly DynamicToolNamespace[]): DynamicToolNamespace[] {
  const tools = mcpToolsFor(catalogState().catalog);
  const channelTools = [...tools].flatMap(([name, tool]) => (CHANNEL_TOOL_NAMES.has(name) ? [tool] : []));
  return namespaces.map((namespace) => {
    if (namespace.name !== OPENBOT_DYNAMIC_TOOLS.name) return namespace;
    const names = new Set(namespace.tools.map((tool) => tool.name));
    return { ...namespace, tools: [...namespace.tools, ...channelTools.filter((tool) => !names.has(tool.name))] };
  });
}

export function claudeBridgedToolName(name: string, input: unknown): string {
  if (name !== "mcp__openbot__tool_call") return name;
  const called = bridgedName(input);
  const entry = called ? catalogEntry(catalogState().catalog, called) : undefined;
  return entry ? `mcp__${entry.namespace}__${entry.tool}` : name;
}

function bridgedName(input: unknown): string | null {
  if (typeof input !== "object" || input === null) return null;
  const name = "name" in input ? input.name : "tool" in input ? input.tool : null;
  return typeof name === "string" ? name : null;
}

const CALL_NOTE =
  "Run each with openbot.tool_call {name, arguments}, or directly when you also have it as a direct tool.";

const BROWSER_SEARCH_NOTE =
  "No browser tool is in these results. A website or web app with no dedicated tool, such as mail or a calendar, is reached through openbot_browser. Call openbot_browser.list_tabs first: your signed-in tabs stay open across sessions.";

export const DEFERRED_MCP_NOTE =
  "The tools of the MCP servers in <mcp_servers> are not in this catalog. Load them with the separate tool named exactly tool_search, then call them directly by their mcp__ names.";

export const CODEX_DEFERRED_MCP_NOTE =
  "The tools of your MCP servers are not in this catalog. Find them with the separate tool named exactly tool_search. When you have exec instead, read ALL_TOOLS in an exec cell, where MCP tool names start with mcp__, and call the tool on tools.";

export const OPENCODE_DEFERRED_MCP_NOTE =
  "The tools of your MCP servers are not in this catalog. They are in execute: when one is not listed there, find it with search(...) inside execute and call the path that it returns.";

export const ANTIGRAVITY_DEFERRED_MCP_NOTE =
  'The tools of your MCP servers are not in this catalog. When one is not in your tool list, read its schema in <appDataDir>/mcp/<server>/<tool>.json and run it with openbot.tool_call: {"name":"<server>.<tool>","arguments":{...}}. When arguments have a list of objects or a key with a space, colon or parenthesis, send them as a JSON string.';

function words(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
}

function stem(word: string): string {
  if (word.length < 4) return word;
  const singular = word.endsWith("ies") ? `${word.slice(0, -3)}y` : word.replace(/(?<![isu])s$/u, "");
  const verb = /^(.{3,})(?:ing|ed)$/u.exec(singular)?.[1]?.replace(/([^aeioulsz])\1$/u, "$1");
  const base = verb !== undefined && verb.length >= 4 ? verb : singular;
  return base.replace(/^(.{3,})e$/u, "$1");
}

const STEM_WEIGHT = 0.75;
const SYNONYM_WEIGHT = 0.5;
const SYNONYMS: ReadonlyMap<string, readonly string[]> = new Map(
  [
    ["send", "post", "deliver"],
    ["file", "document", "pdf", "attachment"],
  ].flatMap((group) => {
    const stems = group.map(stem);
    return stems.map((term) => [term, stems.filter((other) => other !== term)] as const);
  }),
);

type SearchText = { words: ReadonlySet<string>; stems: ReadonlySet<string> };
type SearchFields = { name: SearchText; description: SearchText };
type SearchIndex = { fields: readonly SearchFields[]; documents: ReadonlyMap<string, number> };

const searchIndexes = new Map<typeof BUILTIN_TOOL_CATALOG, SearchIndex>();

function searchText(text: string): SearchText {
  const textWords = words(text);
  return { words: new Set(textWords), stems: new Set(textWords.map(stem)) };
}

function searchIndex(catalog: typeof BUILTIN_TOOL_CATALOG): SearchIndex {
  const cached = searchIndexes.get(catalog);
  if (cached) return cached;
  const fields = catalog.map((entry) => ({ name: searchText(entry.name), description: searchText(entry.description) }));
  const documents = new Map<string, number>();
  for (const { name, description } of fields)
    for (const term of new Set([...name.stems, ...description.stems]))
      documents.set(term, (documents.get(term) ?? 0) + 1);
  const index = { fields, documents };
  searchIndexes.set(catalog, index);
  return index;
}

function termWeight(index: SearchIndex, term: string): number {
  const count = index.documents.get(term) ?? 0;
  const size = index.fields.length;
  return count === 0 ? 1 : Math.max(0.25, Math.log((size + 1) / (count + 0.5)) / Math.log((size + 1) / 1.5));
}

function textScore(text: SearchText, word: string, wordStem: string) {
  return text.words.has(word) ? 1 : text.stems.has(wordStem) ? STEM_WEIGHT : 0;
}

function fieldScore(fields: SearchFields, word: string, wordStem: string): number {
  return Math.max(3 * textScore(fields.name, word, wordStem), textScore(fields.description, word, wordStem));
}

function searchScore(index: SearchIndex, fields: SearchFields, terms: ReadonlySet<string>): number {
  let score = 0;
  for (const term of terms) {
    const termStem = stem(term);
    const synonymScore = Math.max(
      0,
      ...(SYNONYMS.get(termStem) ?? []).map((synonym) => fieldScore(fields, synonym, synonym)),
    );
    score += termWeight(index, termStem) * Math.max(fieldScore(fields, term, termStem), SYNONYM_WEIGHT * synonymScore);
  }
  return score;
}

const READY_SEARCH_RESULTS = 3;

const WORKFLOW_WORDS = new Set(["workflow", "workflows"]);
const CANVAS_WORDS = new Set(["canvas", "canvases"]);

export function browserToolsPrimer() {
  const state = catalogState();
  return {
    call: CALL_NOTE,
    tools: state.browserPrimerTools.map(({ name, description, inputSchema }) => ({ name, description, inputSchema })),
    guidance: toolGuidanceFor([...state.browserPrimerTools, ...state.directBrowserCatalog]),
  };
}

export function givesBrowserSchemas(result: ReturnType<typeof discoverTools>): boolean {
  return result.tools.some((tool) => "inputSchema" in tool && tool.name.startsWith(`${OPENBOT_BROWSER_NAMESPACE}.`));
}

function requireTool(name: string, catalog: ToolCatalog = catalogState().catalog) {
  const tool = catalog.find((entry) => entry.name === name);
  if (!tool) throw new Error(sourceText("error.agent.toolRequestInvalid"));
  return tool;
}

const JSON_ESCAPES = new Set(['"', "\\", "/", "b", "f", "n", "r", "t"]);
const PATH_ESCAPES = new Set(["b", "f", "n", "r", "t"]);

function startsUnicodeEscape(text: string, index: number): boolean {
  return text.charAt(index + 1) === "u" && /^[0-9a-fA-F]{4}$/.test(text.slice(index + 2, index + 6));
}

function pathWord(text: string, start: number): { end: number; path: boolean } {
  let index = start;
  let path = false;
  while (index < text.length && !/[\s"]/.test(text.charAt(index))) {
    if (text.charAt(index) === "\\") {
      const next = text.charAt(index + 1);
      if (next === "\\" || (!JSON_ESCAPES.has(next) && !startsUnicodeEscape(text, index))) path = true;
      index++;
    }
    index++;
  }
  return { end: index, path };
}

function repairJsonText(text: string): string {
  let repaired = "";
  let inString = false;
  let word = { end: 0, path: false };
  for (let index = 0; index < text.length; index++) {
    const char = text.charAt(index);
    if (char === '"') inString = !inString;
    if (inString && index >= word.end) word = pathWord(text, index);
    if (!inString || char === '"') {
      repaired += char;
    } else if (char === "\\") {
      const next = text.charAt(index + 1);
      const path = word.path && PATH_ESCAPES.has(next);
      if (!path && (JSON_ESCAPES.has(next) || startsUnicodeEscape(text, index))) {
        repaired += char + next;
        index++;
      } else {
        repaired += "\\\\";
      }
    } else {
      const code = char.charCodeAt(0);
      repaired += code < 0x20 ? `\\u${code.toString(16).padStart(4, "0")}` : char;
    }
  }
  return repaired;
}

function withoutTrailingClosers(text: string): string[] {
  const trimmed = text.trimEnd();
  const closers = /[}"\s]{1,3}$/u.exec(trimmed)?.[0].length ?? 0;
  return Array.from({ length: closers }, (_, index) => trimmed.slice(0, trimmed.length - index - 1));
}

function decodeArgumentsText(text: string): DynamicRecord | null {
  const trimmed = withoutTrailingClosers(text);
  for (const candidate of [text, repairJsonText(text), ...trimmed, ...trimmed.map(repairJsonText)]) {
    try {
      const value = JSON.parse(candidate);
      return isRecord(value) ? value : null;
    } catch {}
  }
  return null;
}

function callArguments(sent: unknown): DynamicRecord | null {
  if (sent === undefined || sent === null || (typeof sent === "string" && /^(?:null)?$/.test(sent.trim()))) return {};
  if (typeof sent === "string") return decodeArgumentsText(sent);
  return isRecord(sent) ? sent : null;
}

function withoutRepeatedEnvelope(envelope: DynamicRecord, sent: DynamicRecord | null): DynamicRecord | null {
  if (sent === null) return null;
  const keys = Object.keys(sent);
  const outer = bridgedName(envelope);
  const inner = bridgedName(sent);
  const repeated = outer !== null && inner !== null && qualifiedToolName(inner) === qualifiedToolName(outer);
  return repeated && keys.length === 2 && keys.includes("arguments") ? callArguments(sent.arguments) : sent;
}

function parseCall(params: DynamicToolCallParams) {
  const envelope = params.arguments;
  if (!isRecord(envelope)) return callSchema.safeParse(envelope);
  const sent = callArguments(envelope.arguments);
  return callSchema.safeParse({ ...envelope, arguments: withoutRepeatedEnvelope(envelope, sent) });
}

function catalogEntry(catalog: ToolCatalog, name: string) {
  const qualified = qualifiedToolName(name);
  return catalog.find((tool) => tool.name === qualified);
}

function calledName(call: { name?: string | undefined; tool?: string | undefined }): string {
  return qualifiedToolName(call.name ?? call.tool ?? "");
}

function callsDiscoveryTool(envelope: unknown): boolean {
  const named = bridgedName(envelope);
  return named !== null && /^openbot\.tool_(?:search|describe)$/.test(qualifiedToolName(named));
}

export function deferredCallArgumentsError(
  params: DynamicToolCallParams,
  provider: AgentProviderId,
  unknownToolNote: () => string | null = () => null,
): string | null {
  if (callsDiscoveryTool(params.arguments)) return sourceText("error.agent.toolCallDiscoveryTool");
  const error = refusedCallError(params, provider);
  const named = bridgedName(params.arguments);
  if (error === null || (named !== null && catalogEntry(catalogFor(provider), named))) return error;
  const note = unknownToolNote();
  return note ? `${error} ${note}` : error;
}

function refusedCallError(params: DynamicToolCallParams, provider: AgentProviderId): string | null {
  const parsed = parseCall(params);
  if (!parsed.success) {
    const { issues } = parsed.error;
    if (issues.some(({ code }) => code === "unrecognized_keys")) return sourceText("error.agent.toolCallEnvelopeKeys");
    if (issues.some(({ code }) => code === "custom")) return sourceText("error.agent.toolCallMissingName");
    return issues.some(({ path }) => path[0] === "arguments")
      ? sourceText("error.agent.toolCallArgumentsNotObject")
      : null;
  }
  const catalog = catalogFor(provider);
  const name = calledName(parsed.data);
  const dot = name.lastIndexOf(".");
  const namespace = dot < 0 ? null : name.slice(0, dot);
  const short = namespace === null || catalog.some((tool) => tool.namespace === namespace) ? name.slice(dot + 1) : "";
  const [match, other] = short ? catalog.filter((tool) => tool.tool === short) : [];
  return match && !other
    ? sourceText("error.agent.toolCallUnknownToolSuggest", { name: match.name })
    : sourceText("error.agent.toolCallUnknownTool");
}

export function resolveDeferredTool(
  params: DynamicToolCallParams,
  provider: AgentProviderId,
): DynamicToolCallParams | null {
  const parsed = parseCall(params);
  if (!parsed.success) return null;
  const entry = catalogEntry(catalogFor(provider), calledName(parsed.data));
  if (!entry) return null;
  const args = withSchemaTypes(parsed.data.arguments, entry.inputSchema);
  return { ...params, namespace: entry.namespace, tool: entry.tool, arguments: args };
}

export function deferredNullValueError(resolved: DynamicToolCallParams, provider: AgentProviderId): string | null {
  const name = `${resolved.namespace}.${resolved.tool}`;
  const entry = catalogEntry(catalogFor(provider), name);
  if (!entry || !isRecord(resolved.arguments)) return null;
  const paths = nullStructuredItemPaths(resolved.arguments, entry.inputSchema);
  return paths.length === 0 ? null : sourceText("error.agent.toolCallNullValue", { name, paths: paths.join(", ") });
}

export function deferredCall(
  params: DynamicToolCallParams,
): { name: string; arguments: z.infer<typeof callShape.arguments> } | null {
  const parsed = parseCall(params);
  const name = parsed.success ? (parsed.data.name ?? parsed.data.tool)?.trim() : undefined;
  return parsed.success && name ? { name, arguments: parsed.data.arguments } : null;
}

function searchTerms(params: DynamicToolCallParams) {
  const parsed = searchSchema.safeParse(params.arguments);
  if (!parsed.success) return null;
  const queries = [...(parsed.data.queries ?? []), ...(parsed.data.query ? [parsed.data.query] : [])].map((query) =>
    query.toLowerCase(),
  );
  return { queries, terms: new Set(queries.flatMap(words)), limit: parsed.data.limit };
}

export function namesInSearch(params: DynamicToolCallParams, names: readonly string[]): string[] {
  const search = params.tool === "tool_search" ? searchTerms(params) : null;
  if (!search) return [];
  return names.filter((name) => {
    const nameWords = words(name);
    return nameWords.length > 0 && nameWords.every((word) => search.terms.has(word));
  });
}

function toolGuidanceFor(entries: readonly ToolCatalog[number][]): string[] {
  return [...new Set(entries.flatMap((entry) => toolGuidance(entry.namespace, entry.tool)))];
}

export function discoverTools(params: DynamicToolCallParams, provider: AgentProviderId) {
  const state = catalogState();
  const catalog = catalogFor(provider);
  if (params.tool === "tool_search") {
    const search = searchTerms(params);
    if (!search) throw new Error(sourceText("error.agent.toolRequestInvalid"));
    const { queries, terms } = search;
    const index = searchIndex(catalog);
    const matches = catalog
      .map((entry, position) => {
        const exact = queries.some((query) => query === entry.name || query === entry.tool);
        const strong = exact || words(entry.tool).every((word) => terms.has(word));
        const fields = index.fields[position];
        const score = fields ? searchScore(index, fields, terms) : 0;
        return { entry, index: position, exact, strong, score };
      })
      .filter((result) => result.exact || result.score > 0)
      .sort((a, b) => Number(b.exact) - Number(a.exact) || b.score - a.score || a.index - b.index);
    const found = matches.slice(0, search.limit ?? 5).map(({ entry, strong }) => ({ entry, strong }));
    const ready = new Set(
      found
        .filter((result) => result.strong)
        .slice(0, READY_SEARCH_RESULTS)
        .map(({ entry }) => entry),
    );
    const workflowSearch = [...terms].some((term) => WORKFLOW_WORDS.has(term));
    if (workflowSearch)
      for (const entry of ready)
        if (!matches.some((match) => match.entry === entry && match.exact)) ready.delete(entry);
    if (workflowSearch || [...terms].some((term) => CANVAS_WORDS.has(term))) {
      for (const entry of state.workflowTools) {
        if (!found.some((result) => result.entry === entry)) found.push({ entry, strong: true });
        ready.add(entry);
      }
    }
    if ([...ready].some((entry) => entry.namespace === OPENBOT_BROWSER_NAMESPACE)) {
      if (!found.some(({ entry }) => entry === state.browserScriptTool))
        found.push({ entry: state.browserScriptTool, strong: true });
      ready.add(state.browserScriptTool);
    }
    const tools = found.map(({ entry }) =>
      ready.has(entry)
        ? { name: entry.name, description: entry.description, inputSchema: entry.inputSchema }
        : { name: entry.name, description: entry.description.slice(0, 180) },
    );
    const guidance = toolGuidanceFor([...ready]);
    const result = {
      ...(ready.size > 0 ? { call: CALL_NOTE } : {}),
      tools,
      ...(guidance.length > 0 ? { guidance } : {}),
    };
    return workflowSearch || found.some(({ entry }) => entry.namespace === OPENBOT_BROWSER_NAMESPACE)
      ? result
      : { ...result, note: BROWSER_SEARCH_NOTE };
  }
  const parsed = describeSchema.safeParse(params.arguments);
  if (!parsed.success) throw new Error(sourceText("error.agent.toolRequestInvalid"));
  const names = [...new Set([...(parsed.data.names ?? []), ...(parsed.data.name ? [parsed.data.name] : [])])];
  const entries = new Set<(typeof catalog)[number]>();
  const notFound: string[] = [];
  for (const name of names) {
    const entry = catalogEntry(catalog, name);
    if (entry) entries.add(entry);
    else notFound.push(name);
  }
  if (entries.size === 0) throw new UnknownToolNamesError(notFound);
  return {
    call: CALL_NOTE,
    tools: [...entries].map(({ name, description, inputSchema }) => ({ name, description, inputSchema })),
    guidance: toolGuidanceFor([...entries]),
    ...(notFound.length > 0 ? { notFound, note: unknownToolNamesText(notFound) } : {}),
  };
}

function isDiscoveryTool(name: string): boolean {
  return /^openbot\.tool_(?:search|describe|call)$/.test(qualifiedToolName(name));
}

export function mayNameMcpTool(names: readonly string[]): boolean {
  return names.some((name) => !isDiscoveryTool(name));
}

export class UnknownToolNamesError extends Error {
  constructor(readonly names: readonly string[]) {
    super(unknownToolNamesText(names));
  }
}

function unknownToolNamesText(names: readonly string[]): string {
  const discovery = names.filter(isDiscoveryTool);
  const other = names.filter((name) => !isDiscoveryTool(name));
  return [
    ...(other.length > 0 ? [sourceText("error.agent.toolDescribeUnknownNames", { names: other.join(", ") })] : []),
    ...(discovery.length > 0
      ? [sourceText("error.agent.toolDescribeDiscoveryNames", { names: discovery.join(", ") })]
      : []),
  ].join(" ");
}

const INITIAL_CATALOG_STATE = catalogState();

export const BUILTIN_TOOL_CATALOG = INITIAL_CATALOG_STATE.catalog;
export const DIRECT_BROWSER_TOOL_DEFINITIONS = INITIAL_CATALOG_STATE.directBrowserToolDefinitions;

export function directBrowserToolDefinitions() {
  return catalogState().directBrowserToolDefinitions;
}

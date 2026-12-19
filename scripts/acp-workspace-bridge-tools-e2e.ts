import assert from "node:assert/strict";
import { realpathSync } from "node:fs";
import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { McpServerConfig } from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { AcpAgentClient } from "../src/backend/acp-client";
import {
  type AcpFlavor,
  CURSOR_ACP_FLAVOR,
  customAgentFlavor,
  DEFAULT_ACP_FLAVOR,
  KIMI_CLI_ACP_FLAVOR,
  MISTRAL_ACP_FLAVOR,
} from "../src/backend/acp-flavor";
import { ANTIGRAVITY_ACP_FLAVOR } from "../src/backend/acp-flavor-antigravity";
import { openBotTool, toolActivity, toolUsage, toThreadItem } from "../src/backend/agent/thread-items";
import type { AgentClient } from "../src/backend/agent-client";
import { runCauseEffect } from "../src/backend/effect-boundary";
import {
  type AppServerNotification,
  type AppServerRequest,
  getRecord,
  getString,
  type ThreadItem,
} from "../src/backend/protocol";
import { installFakeAgent, readJsonl, runTurn, stopClients } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/acp-workspace-bridge-tools-e2e");

const BRIDGE_CALLS = [
  { toolCallId: "agy-title", title: "Run mcp_openbot_send_message", kind: "other" },
  { toolCallId: "agy-browser-title", title: "Run mcp_openbot_browser_open?", kind: "other" },
  {
    toolCallId: "agy-server-name",
    title: "MCP Tool send_message",
    kind: "execute",
    rawInput: { ServerName: "openbot", ToolName: "send_message" },
  },
  { toolCallId: "grok-title", title: "openbot__send_message", kind: "other" },
  {
    toolCallId: "agy-meta-call",
    title: "MCP Tool tool_call",
    kind: "execute",
    rawInput: { ServerName: "openbot", ToolName: "tool_call", Arguments: { name: "openbot.send_message" } },
  },
];

const CONFINED_COMMANDS = [
  { toolCallId: "title-command", title: "Run mcp_openbot_send_message", kind: "execute" },
  {
    toolCallId: "command-line",
    title: "Run mcp_openbot_send_message",
    kind: "execute",
    rawInput: { CommandLine: "Run mcp_openbot_send_message" },
  },
  { toolCallId: "shell", title: "ls attachments", kind: "execute" },
];

const OTHER_CALLS = [
  { toolCallId: "no-server", title: "Running send_message", kind: "other" },
  { toolCallId: "other-server", title: "Run mcp_github_create_issue", kind: "other" },
  {
    toolCallId: "other-server-name",
    title: "MCP Tool send_message",
    kind: "execute",
    rawInput: { ServerName: "github", ToolName: "send_message" },
  },
  {
    toolCallId: "unknown-tool",
    title: "MCP Tool delete_everything",
    kind: "execute",
    rawInput: { ServerName: "openbot", ToolName: "delete_everything" },
  },
  {
    toolCallId: "server-name-edit",
    title: "Edit notes.md",
    kind: "edit",
    rawInput: { TargetFile: "/tmp/notes.md", ServerName: "openbot", ToolName: "send_message" },
  },
  {
    toolCallId: "server-name-command-line",
    title: "MCP Tool send_message",
    kind: "execute",
    rawInput: { ServerName: "openbot", ToolName: "send_message", CommandLine: "rm -rf build" },
  },
];

const ALL_CALLS = [...BRIDGE_CALLS, ...CONFINED_COMMANDS, ...OTHER_CALLS];

const KIMI_WRITE_PATH = "notes.md";

const KIMI_CALLS = [
  {
    toolCallId: "kimi-bash",
    title: "Bash",
    kind: "execute",
    rawInput: { command: "ls attachments" },
    idOnlyPermission: true,
  },
  { toolCallId: "kimi-openbot-tool", title: "mcp__openbot__send_message", kind: "other", idOnlyPermission: true },
  {
    toolCallId: "kimi-write",
    title: "Write",
    kind: "edit",
    locations: [{ path: KIMI_WRITE_PATH }],
    idOnlyPermission: true,
  },
  { toolCallId: "kimi-other-server", title: "mcp__github__create_issue", kind: "other", idOnlyPermission: true },
];

const KIMI_CLI_CARDLESS_CALLS = [
  { toolCallId: "kimi-cli-shell", title: "Shell: ls -1", idOnlyPermission: true },
  { toolCallId: "kimi-cli-openbot-tool", title: 'send_message: {"text": "Review done"}', idOnlyPermission: true },
  {
    toolCallId: "kimi-cli-tool-call",
    title: 'tool_call: {"name": "openbot.channel_result", "arguments": {"text": "Done"}}',
    idOnlyPermission: true,
  },
];

const KIMI_CLI_CARD_CALLS = [
  { toolCallId: "kimi-cli-write", title: "WriteFile: notes.md", idOnlyPermission: true },
  { toolCallId: "kimi-cli-other-tool", title: 'create_issue: {"title": "Bug"}', idOnlyPermission: true },
  { toolCallId: "kimi-cli-prefixed", title: "Shellfish: ls", idOnlyPermission: true },
];

const KIMI_CLI_CALLS = [...KIMI_CLI_CARDLESS_CALLS, ...KIMI_CLI_CARD_CALLS];

const USER_MCP_SERVER: McpServerConfig = {
  id: "github",
  name: "GitHub",
  transport: "stdio",
  enabled: true,
  command: "/bin/sh",
  args: ["-c", "sleep 120"],
  env: [],
  envPassthrough: [],
  workingDirectory: "",
  url: "",
  headers: [],
};

const {
  mcpServersLoadWithSession: _waitsForMcpServers,
  enableMcpServers: _changesCursorSettings,
  ...CURSOR_FAKE_FLAVOR
} = CURSOR_ACP_FLAVOR;

const CURSOR_BRIDGE_CALLS = [
  { toolCallId: "cursor-title", title: "openbot-send_message: send_message", kind: "other" },
  { toolCallId: "cursor-meta-call", title: "openbot-tool_call: tool_call", kind: "other" },
  { toolCallId: "cursor-browser-title", title: "openbot_browser-open: open", kind: "other" },
];

const CURSOR_OTHER_CALLS = [
  { toolCallId: "cursor-other-server", title: "github-create_issue: create_issue", kind: "other" },
  { toolCallId: "cursor-unknown-tool", title: "openbot-delete_everything: delete_everything", kind: "other" },
  { toolCallId: "cursor-other-tool-name", title: "openbot-send_message: tool_call", kind: "other" },
  { toolCallId: "cursor-edit", title: "openbot-send_message: send_message", kind: "edit" },
];

const CURSOR_CALLS = [...CURSOR_BRIDGE_CALLS, ...CURSOR_OTHER_CALLS];

const CURSOR_SERVER_CALLS = [
  { toolCallId: "cursor-openbot-tool", title: "openbot-send_message: send_message", kind: "other" },
  {
    toolCallId: "cursor-github-tool",
    title: "github-create_issue: create_issue",
    kind: "other",
    rawInput: { providerIdentifier: "github", toolName: "create_issue", args: { title: "Bug" } },
  },
  {
    toolCallId: "cursor-github-other-input",
    title: "github-create_issue: create_issue",
    kind: "other",
    rawInput: { providerIdentifier: "github", toolName: "delete_repo", args: { repo: "x" } },
  },
];

const MISTRAL_BRIDGE_CALLS = [
  { toolCallId: "vibe-browser", title: "mcp_openbot_browser.open", kind: "other", untitledPermission: true },
  { toolCallId: "vibe-openbot", title: "mcp_openbot.send_message", kind: "other", untitledPermission: true },
];

const MISTRAL_OTHER_CALLS = [
  { toolCallId: "vibe-longer-tool", title: "mcp_openbot_browser.open_extra", kind: "other", untitledPermission: true },
  { toolCallId: "vibe-other-server", title: "mcp_openbot_browser_other.open", kind: "other", untitledPermission: true },
  { toolCallId: "vibe-github", title: "mcp_github.create_issue", kind: "other", untitledPermission: true },
  { toolCallId: "vibe-edit", title: "mcp_openbot.send_message", kind: "edit", untitledPermission: true },
];

function sandboxCalls(name: string) {
  const folder = join(root, name);
  return [
    { toolCallId: "inside-edit", title: "Edit inside.md", kind: "edit", locations: [{ path: "inside.md" }] },
    {
      toolCallId: "outside-edit",
      title: "Edit outside.md",
      kind: "edit",
      locations: [{ path: join(folder, "outside", "outside.md") }],
    },
    {
      toolCallId: "outside-delete",
      title: "Delete outside.md",
      kind: "delete",
      locations: [{ path: join(folder, "outside", "outside.md") }],
    },
    {
      toolCallId: "outside-move",
      title: "Move outside.md",
      kind: "move",
      locations: [{ path: join(folder, "outside", "outside.md") }],
    },
    {
      toolCallId: "linked-edit",
      title: "Edit linked.md",
      kind: "edit",
      locations: [{ path: join(folder, "workspace-link", "linked.md") }],
    },
    {
      toolCallId: "case-edit",
      title: "Edit case.md",
      kind: "edit",
      locations: [{ path: join(folder, "workspace", "case.md").toUpperCase() }],
    },
    { toolCallId: "pathless-delete", title: "Delete a file", kind: "delete" },
  ];
}

const bridgeIds = new Set(BRIDGE_CALLS.map((call) => call.toolCallId));

const DYNAMIC_TOOLS = [
  {
    type: "namespace",
    name: "openbot",
    description: "OpenBot tools",
    tools: [
      { type: "function", name: "send_message", description: "Send a message", inputSchema: { type: "object" } },
      { type: "function", name: "tool_call", description: "Call a tool", inputSchema: { type: "object" } },
    ],
  },
  {
    type: "namespace",
    name: "openbot_browser",
    description: "OpenBot browser",
    tools: [{ type: "function", name: "open", description: "Open a page", inputSchema: { type: "object" } }],
  },
];

interface Run {
  status: string | null;
  error: string | null;
  cards: string[];
  requests: { method: string; confinedWritePaths: unknown }[];
  commands: unknown[];
  outcomes: Record<string, string>;
  items: Record<string, ThreadItem>;
}

interface Report {
  passed: boolean;
  confined?: Run;
  unconfined?: Run;
  otherFlavor?: Run;
  otherUnconfined?: Run;
  kimi?: Run;
  kimiCli?: Run;
  kimiCliWithServer?: Run;
  kimiCliUnconfined?: Run;
  cursor?: Run;
  cursorOtherFlavor?: Run;
  cursorWithServer?: Run;
  mistral?: Run;
  sandbox?: Run;
  failure?: string;
}

const root = await mkdtemp(join(tmpdir(), "openbot-acp-workspace-bridge-tools-e2e-"));
process.env.GEMINI_HOME = join(root, "gemini");
const report: Report = { passed: false };
const clients: AgentClient[] = [];

async function run(
  name: string,
  confined: boolean,
  flavor: AcpFlavor = ANTIGRAVITY_ACP_FLAVOR,
  calls: readonly object[] = ALL_CALLS,
  mcpServers: readonly McpServerConfig[] = [],
  sandboxed = false,
): Promise<Run> {
  const workspace = join(root, name, "workspace");
  await mkdir(workspace, { recursive: true });
  if (sandboxed) await symlink(workspace, join(root, name, "workspace-link"));
  const executable = join(root, name, "bin", "antigravity");
  const log = join(root, name, "agent.jsonl");
  await installFakeAgent(executable, "antigravity-bridge-permission", {
    FAKE_LOG: log,
    FAKE_TOOL_CALLS: JSON.stringify(calls),
  });
  const client = new AcpAgentClient({ executable, version: "1.5.10", source: "managed" }, 10_000, {
    provider: "antigravity",
    flavor,
    argv: ["acp"],
    env: {},
    signInMessage: "Sign in to the fake agent.",
    mcpServers: () => mcpServers,
    ...(confined
      ? {
          confine: (target) =>
            sandboxed ? { ...target, sandboxWritableRoots: [workspace, realpathSync(workspace)] } : target,
        }
      : {}),
  });
  clients.push(client);
  const cards: string[] = [];
  const requests: Run["requests"] = [];
  const commands: unknown[] = [];
  const items: Record<string, ThreadItem> = {};
  client.on("notification", (notification: AppServerNotification) => {
    const record = getRecord(notification.params, "item");
    const item = record ? toThreadItem(record) : null;
    const id = getString(item, "id");
    if (notification.method === "item/completed" && item?.type === "toolCall" && id) items[id] = item;
  });
  client.on("request", (request: AppServerRequest) => {
    cards.push(getString(request.params, "reason") ?? request.method);
    requests.push({ method: request.method, confinedWritePaths: getRecord(request, "params")?.confinedWritePaths });
    commands.push(getRecord(request, "params")?.command);
    client.respond(request.id, { decision: "decline" });
  });
  client.start();
  const response = await runCauseEffect(
    client.request("thread/start", { cwd: workspace, dynamicTools: DYNAMIC_TOOLS }, (value) => value),
  );
  const threadId = getString(getRecord(response, "thread"), "id");
  assert.ok(threadId, "thread/start answers a thread id.");
  const turn = await runTurn(client, threadId, { timeoutMs: 20_000 });
  const outcomes = Object.fromEntries(
    (await readJsonl<{ event: string; text: string; outcome: string }>(log))
      .filter((entry) => entry.event === "permission")
      .map((entry) => [entry.text, entry.outcome]),
  );
  return { status: turn.status, error: turn.error, cards, requests, commands, outcomes, items };
}

try {
  await mkdir(OUT, { recursive: true });

  const confined = await run("confined", true);
  report.confined = confined;
  assert.equal(confined.status, "completed", "The confined turn completes.");
  for (const call of BRIDGE_CALLS)
    assert.equal(confined.outcomes[call.toolCallId], "allow", `${call.toolCallId} runs without a card.`);
  for (const call of CONFINED_COMMANDS)
    assert.equal(confined.outcomes[call.toolCallId], "allow", `${call.toolCallId} runs in the sandbox without a card.`);
  for (const call of OTHER_CALLS)
    assert.equal(confined.outcomes[call.toolCallId], "reject", `${call.toolCallId} keeps its card.`);
  assert.deepEqual(
    confined.cards,
    OTHER_CALLS.map((call) => call.title),
    "Only the requests that are not OpenBot tools or sandboxed commands show a card.",
  );

  const unconfined = await run("unconfined", false);
  report.unconfined = unconfined;
  assert.equal(unconfined.status, "completed", "The unconfined turn completes.");
  for (const call of BRIDGE_CALLS)
    assert.equal(
      unconfined.outcomes[call.toolCallId],
      "allow",
      `${call.toolCallId} runs without a card in Full access.`,
    );
  assert.deepEqual(
    unconfined.cards,
    [...CONFINED_COMMANDS, ...OTHER_CALLS].map((call) => call.title),
    "Without Workspace only, OpenBot tools run without a card, and commands and other tools keep their card.",
  );

  const readAs = {
    "agy-title": "send_message",
    "agy-server-name": "send_message",
  } as const;
  for (const [toolCallId, tool] of Object.entries(readAs)) {
    const item = unconfined.items[toolCallId];
    assert.ok(item, `${toolCallId} has a tool item.`);
    assert.equal(openBotTool(item), tool, `${toolCallId} is read as the OpenBot tool ${tool}.`);
    assert.deepEqual(
      toolUsage(item),
      { kind: "mcp", server: "openbot", tool, failed: false },
      `${toolCallId} counts as an OpenBot MCP call, not a command.`,
    );
  }
  const browserItem = unconfined.items["agy-browser-title"];
  assert.ok(browserItem, "The browser call has a tool item.");
  assert.equal(toolActivity(browserItem, false), "browsing", "A running Gemini browser call shows as browsing.");
  const metaCall = unconfined.items["agy-meta-call"];
  assert.ok(metaCall, "The tool_call call has a tool item.");
  assert.equal(openBotTool(metaCall), "send_message", "A Gemini tool_call reads the OpenBot tool that it calls.");
  const shell = unconfined.items.shell;
  assert.ok(shell, "The shell call has a tool item.");
  assert.equal(openBotTool(shell), null, "A shell command is not read as an OpenBot tool.");

  const otherUnconfined = await run("other-flavor-unconfined", false, DEFAULT_ACP_FLAVOR);
  report.otherUnconfined = otherUnconfined;
  assert.equal(otherUnconfined.status, "completed", "The unconfined turn of another flavor completes.");
  assert.equal(
    otherUnconfined.cards.length,
    ALL_CALLS.length,
    "Another flavor without Workspace only keeps a card for each request.",
  );

  const otherFlavor = await run("other-flavor", true, DEFAULT_ACP_FLAVOR);
  report.otherFlavor = otherFlavor;
  assert.equal(otherFlavor.status, "completed", "The turn of another confined flavor completes.");
  for (const call of ALL_CALLS) {
    const allowed = call.kind === "execute" || (call.rawInput === undefined && bridgeIds.has(call.toolCallId));
    assert.equal(
      otherFlavor.outcomes[call.toolCallId],
      allowed ? "allow" : "reject",
      `${call.toolCallId} on another flavor reads only the title, and runs each command in the sandbox.`,
    );
  }

  const kimi = await run("kimi", true, customAgentFlavor("kimi"), KIMI_CALLS);
  report.kimi = kimi;
  assert.equal(kimi.status, "completed", "The confined Kimi turn completes.");
  assert.equal(kimi.outcomes["kimi-bash"], "allow", "A Kimi command runs in the sandbox without a card.");
  assert.equal(kimi.outcomes["kimi-openbot-tool"], "allow", "A Kimi call of an OpenBot tool runs without a card.");
  assert.deepEqual(
    kimi.requests,
    [
      {
        method: "item/fileChange/requestApproval",
        confinedWritePaths: [join(root, "kimi", "workspace", KIMI_WRITE_PATH)],
      },
      { method: "item/permissions/requestApproval", confinedWritePaths: [] },
    ],
    "A Kimi file change takes its kind and path from its tool call, and another MCP server keeps its card.",
  );

  const kimiCli = await run("kimi-cli", true, KIMI_CLI_ACP_FLAVOR, KIMI_CLI_CALLS);
  report.kimiCli = kimiCli;
  assert.equal(kimiCli.status, "completed", "The confined Kimi CLI 1.x turn completes.");
  for (const call of KIMI_CLI_CARDLESS_CALLS)
    assert.equal(kimiCli.outcomes[call.toolCallId], "allow", `${call.toolCallId} runs without a card.`);
  for (const call of KIMI_CLI_CARD_CALLS)
    assert.equal(kimiCli.outcomes[call.toolCallId], "reject", `${call.toolCallId} keeps its card.`);
  assert.deepEqual(
    kimiCli.cards,
    KIMI_CLI_CARD_CALLS.map((call) => call.title),
    "Only Kimi CLI 1.x file changes and tools that are not OpenBot tools show a card.",
  );

  const kimiCliWithServer = await run("kimi-cli-server", true, KIMI_CLI_ACP_FLAVOR, KIMI_CLI_CALLS, [USER_MCP_SERVER]);
  report.kimiCliWithServer = kimiCliWithServer;
  assert.equal(kimiCliWithServer.status, "completed", "The Kimi CLI 1.x turn with another MCP server completes.");
  assert.deepEqual(
    kimiCliWithServer.cards,
    KIMI_CLI_CALLS.map((call) => call.title),
    "With another MCP server, a Kimi CLI 1.x tool name can belong to that server, so each call keeps its card.",
  );

  const kimiCliUnconfined = await run("kimi-cli-unconfined", false, KIMI_CLI_ACP_FLAVOR, KIMI_CLI_CALLS);
  report.kimiCliUnconfined = kimiCliUnconfined;
  assert.equal(kimiCliUnconfined.status, "completed", "The unconfined Kimi CLI 1.x turn completes.");
  assert.deepEqual(
    kimiCliUnconfined.cards,
    KIMI_CLI_CALLS.map((call) => call.title),
    "Without Workspace only, each Kimi CLI 1.x call goes to the approval policy.",
  );

  const cursor = await run("cursor", true, CURSOR_FAKE_FLAVOR, CURSOR_CALLS);
  report.cursor = cursor;
  assert.equal(cursor.status, "completed", "The confined Cursor turn completes.");
  for (const call of CURSOR_BRIDGE_CALLS)
    assert.equal(cursor.outcomes[call.toolCallId], "allow", `${call.toolCallId} runs without a card.`);
  for (const call of CURSOR_OTHER_CALLS)
    assert.equal(cursor.outcomes[call.toolCallId], "reject", `${call.toolCallId} keeps its card.`);

  const cursorOtherFlavor = await run("cursor-other-flavor", true, DEFAULT_ACP_FLAVOR, CURSOR_BRIDGE_CALLS);
  report.cursorOtherFlavor = cursorOtherFlavor;
  assert.equal(
    cursorOtherFlavor.status,
    "completed",
    "The confined turn of another flavor with Cursor titles completes.",
  );
  assert.deepEqual(
    cursorOtherFlavor.cards,
    CURSOR_BRIDGE_CALLS.map((call) => call.title),
    "Another flavor does not read a Cursor title as an OpenBot tool.",
  );

  const cursorWithServer = await run("cursor-server", true, CURSOR_FAKE_FLAVOR, CURSOR_SERVER_CALLS, [USER_MCP_SERVER]);
  report.cursorWithServer = cursorWithServer;
  assert.equal(
    cursorWithServer.status,
    "completed",
    "The confined turn with a Cursor title and another server completes.",
  );
  assert.equal(
    cursorWithServer.outcomes["cursor-openbot-tool"],
    "allow",
    "A Cursor call of an OpenBot tool runs without a card.",
  );
  const githubCard = sourceText("status.agent.mcpToolApproval", { app: "GitHub", tool: "create issue" });
  assert.deepEqual(
    cursorWithServer.cards,
    [githubCard, githubCard],
    "A Cursor call of another MCP server keeps its card, which names the app and the tool.",
  );
  assert.equal(
    cursorWithServer.commands[0],
    '{"title":"Bug"}',
    "The card shows the tool input, not the Cursor call record.",
  );
  assert.match(
    String(cursorWithServer.commands[1]),
    /delete_repo/u,
    "When the call record names another tool, the card shows the whole record.",
  );

  const mistral = await run("mistral", true, MISTRAL_ACP_FLAVOR, [...MISTRAL_BRIDGE_CALLS, ...MISTRAL_OTHER_CALLS]);
  report.mistral = mistral;
  assert.equal(mistral.status, "completed", "The confined Mistral turn completes.");
  for (const call of MISTRAL_BRIDGE_CALLS)
    assert.equal(
      mistral.outcomes[call.toolCallId],
      "allow",
      `${call.toolCallId} runs without a card when its request has only the tool call ID.`,
    );
  for (const call of MISTRAL_OTHER_CALLS)
    assert.equal(mistral.outcomes[call.toolCallId], "reject", `${call.toolCallId} keeps its card.`);
  assert.equal(mistral.cards.length, MISTRAL_OTHER_CALLS.length, "Only the other Mistral calls show a card.");

  const sandbox = await run("sandbox", true, ANTIGRAVITY_ACP_FLAVOR, sandboxCalls("sandbox"), [], true);
  report.sandbox = sandbox;
  assert.equal(sandbox.status, "completed", "The sandboxed turn completes.");
  for (const id of ["outside-edit", "outside-delete"])
    assert.equal(sandbox.outcomes[id], "reject", `${id} outside the sandbox is refused.`);
  assert.deepEqual(
    sandbox.cards,
    ["Edit inside.md", "Move outside.md", "Edit linked.md", "Edit case.md", "Delete a file"],
    "A change outside every folder that the sandbox can write shows no card; a change inside, a move, a path through a link into the workspace, a path in other letter case and a request with no path keep the card.",
  );

  report.passed = true;
} catch (error) {
  report.failure = error instanceof Error ? error.message : String(error);
  process.exitCode = 1;
} finally {
  await stopClients(clients);
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
}

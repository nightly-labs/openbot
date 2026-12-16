import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { resolve } from "node:path";
import { createInterface } from "node:readline";
import { Effect } from "effect";
import { z } from "zod";
import { AgentDatabaseSupervisor } from "../src/backend/agent-data/agent-database-supervisor";
import { AgentTables } from "../src/backend/agent-data/agent-tables";
import type { AgentService } from "../src/backend/agent-service";
import type { McpToolCallResult } from "../src/backend/mcp-probe";
import { createAgentInstructionsFiles } from "../src/main/agent-instructions-files";
import type { McpActionHost } from "../src/main/openbot-mcp-actions";
import type { OpenBotMcpServer } from "../src/main/openbot-mcp-server";

export function mcpTables(sharedRoot: string) {
  return new AgentTables({
    sharedRoot,
    supervisor: new AgentDatabaseSupervisor({
      spawnHost() {
        const child = spawn(
          "node",
          [resolve(import.meta.dirname, "../src/backend/agent-data/agent-database-host.ts")],
          { stdio: ["pipe", "pipe", "inherit"] },
        );
        const messages = createInterface({ input: child.stdout });
        return {
          send: (request) => child.stdin.write(`${JSON.stringify(request)}\n`),
          onMessage: (listener) => messages.on("line", (line) => listener(JSON.parse(line))),
          onExit: (listener) => child.once("exit", (code) => listener(code)),
          kill: () => child.kill("SIGKILL"),
        };
      },
    }),
  });
}

export function actionFixture(agents: AgentService, tables: AgentTables): McpActionHost {
  const unexpected = (): never => {
    throw new Error("The agent grant must not call other host services.");
  };
  return {
    agents,
    workflows: {
      startRun: unexpected,
      runs: unexpected,
      run: unexpected,
      workflowOf: unexpected,
      stopRun: unexpected,
      setPaused: unexpected,
    },
    workflowStore: { detail: unexpected, list: unexpected },
    team: { listMembers: unexpected, updateMember: unexpected },
    update: unexpected,
    routineAnswer: unexpected,
    release: { snapshot: unexpected, check: unexpected },
    library: { snapshot: unexpected, change: unexpected },
    dashboard: { snapshot: unexpected, change: unexpected, forAgents: unexpected },
    instructions: createAgentInstructionsFiles(agents),
    tables,
    crm: { customers: unexpected, customersByIds: unexpected, settings: unexpected, apply: unexpected },
  };
}

export async function checkMcpActions(
  server: OpenBotMcpServer,
  agentId: string,
  call: (name: string, args: Record<string, string>, authorization: string) => Promise<McpToolCallResult>,
  pass: (name: string, test: boolean) => void,
  host?: McpActionHost,
) {
  assert.ok(host);
  const { agents } = host;
  const name = "actions";
  const channelId = "mcp-shared-channel";
  const createRoutine = (name: string) =>
    agents.createRoutine({
      agentId,
      name,
      instruction: "Report progress.",
      active: false,
      timezone: "UTC",
      schedule: { kind: "daily", time: "12:00" },
    });
  const routine = createRoutine("Shared schedule");
  const privateRoutine = createRoutine("Private schedule");
  await Effect.runPromise(
    agents.channels.command(
      {
        type: "save",
        operationId: "share-test",
        channelId,
        draft: { name: "shared", title: "Shared", instructions: "", members: [{ agentId }], leadAgentId: agentId },
      },
      { id: "test-owner", name: "Owner" },
    ),
  );
  const table = "contacts";
  for (const sql of [
    "CREATE TABLE contacts (id TEXT PRIMARY KEY, email TEXT, api_key TEXT, status TEXT)",
    "INSERT INTO contacts VALUES ('one', 'person@example.com', 'private', 'open')",
  ]) {
    const change = await Effect.runPromise(host.tables.execute(agentId, sql, []));
    assert.ok(change.ok, change.ok ? undefined : change.message);
  }
  const createdGrant = await Effect.runPromise(
    server.manage({
      action: "create",
      name,
      actions: ["agents", "memory", "routines", "channels", "tables"],
      agentIds: [agentId],
      resourceIds: [routine.id, channelId, table],
      runsPerHour: 10,
    }),
  );
  assert.ok(createdGrant.connection);
  const auth = `Bearer ${createdGrant.connection.apiKey}`;
  const request = (tool: string, args: Record<string, string>) => call(tool, args, auth);
  const sharedIds = z.array(z.object({ id: z.string() }));
  try {
    const page = await request("read_table", { name: table });
    const row = z
      .object({ rows: z.array(z.object({ email: z.string(), api_key: z.string() })) })
      .parse(page.structuredContent).rows[0];
    assert.ok(row);
    pass(
      "Table reads mask email addresses and secret columns",
      row.email === "[redacted-email]" && row.api_key === "[redacted]",
    );
    const edit = {
      agentId,
      name: table,
      keyColumn: "id",
      keyValue: "one",
      column: "status",
      expected: "open",
      value: "closed",
    };
    const refusal = async (args: Record<string, string>) => {
      const result = await request("update_table_cell", args);
      assert.equal(result.isError, true);
      return z.tuple([z.object({ type: z.literal("text"), text: z.string() })]).parse(result.content)[0].text;
    };
    const denied = { ...edit, column: "missing", requestId: "invalid" };
    const first = await refusal(denied);
    const retryCode = await refusal(denied);
    const maskedKey = await refusal({ ...edit, keyColumn: "email", keyValue: row.email, requestId: "email" });
    const maskedValue = await refusal({ ...edit, column: "api_key", expected: row.api_key, requestId: "secret" });
    pass("A failed column check returns the same code on retry", first === "invalid_column" && retryCode === first);
    pass(
      "Masked keys and expected values cannot select a row",
      maskedKey === "redacted_value" && maskedValue === "redacted_value",
    );
    const corrected = await request("update_table_cell", { ...edit, requestId: "invalid" });
    pass(
      "The refused request ID can be reused after correcting the column",
      z.object({ updated: z.boolean() }).parse(corrected.structuredContent).updated,
    );
    const profile = z
      .object({ agent: z.object({ id: z.string() }) })
      .parse((await request("read_agent", { agentId })).structuredContent);
    pass(
      "MCP restricts profile access to the shared agent",
      profile.agent.id === agentId && (await request("read_agent", { agentId: "other" })).isError === true,
    );
    const instructions = z
      .object({ fileName: z.enum(["AGENTS.md", "CLAUDE.md"]), text: z.string() })
      .parse((await request("read_agent_instructions", { agentId })).structuredContent);
    pass("MCP reads the agent instruction file", instructions.text === (await host.instructions.read(agentId)).text);
    const { routines } = z
      .object({ routines: sharedIds })
      .parse((await request("list_routines", { agentId })).structuredContent);
    pass(
      "MCP lists only the shared routine",
      routines.length === 1 &&
        routines[0]?.id === routine.id &&
        (await request("list_routine_runs", { agentId, routineId: privateRoutine.id })).isError === true,
    );
    const { channels } = z
      .object({ channels: sharedIds })
      .parse((await request("list_channels", {})).structuredContent);
    pass(
      "MCP reads the selected channel",
      channels.length === 1 && channels[0]?.id === channelId && !(await request("read_channel", { channelId })).isError,
    );
    const args = { agentId, text: "Use UTC for status reports.", requestId: "memory-create" };
    const memories = async () =>
      z
        .object({ memories: z.array(z.object({ id: z.string(), text: z.string() })) })
        .parse((await request("list_memories", { agentId })).structuredContent)
        .memories.filter((entry) => entry.text === args.text);
    const createAgent = { name: "Harbor", title: "Research assistant", requestId: "create-harbor" };
    const newAgent = z
      .object({ agent: z.object({ id: z.string() }) })
      .parse((await request("create_agent", createAgent)).structuredContent).agent;
    const duplicate = await request("create_agent", createAgent);
    pass(
      "The agents scope creates one workspace-only agent on the first call without sharing it",
      z.object({ alreadyApplied: z.boolean() }).parse(duplicate.structuredContent).alreadyApplied &&
        agents.listAgents().filter((entry) => entry.name === "Harbor").length === 1 &&
        agents
          .listAgents()
          .some((entry) => entry.id === newAgent.id && entry.access === "workspace" && !entry.computerUse) &&
        (await request("read_agent", { agentId: newAgent.id })).isError === true,
    );
    const created = await request("create_memory", args);
    const retry = await request("create_memory", args);
    const saved = await memories();
    const { memoryId } = z.object({ memoryId: z.string() }).parse(created.structuredContent);
    pass(
      "A scoped write and retry add only one memory",
      !retry.isError && saved.length === 1 && saved[0]?.id === memoryId,
    );
    pass(
      "An MCP retry cannot change the original text",
      (await request("create_memory", { ...args, text: "Use another time zone." })).isError === true,
    );
    const remove = { agentId, memoryId, requestId: "memory-delete" };
    pass(
      "The memory scope permits immediate deletion",
      !(await request("delete_memory", remove)).isError && !(await memories()).length,
    );
  } finally {
    await Effect.runPromise(server.manage({ action: "revoke", name }));
  }
}

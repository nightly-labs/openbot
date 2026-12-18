import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { sourceText } from "@openbot/i18n/source";
import { CodexAppServerClient } from "../src/backend/app-server-client";
import { parseCodexVersion } from "../src/backend/cli";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { type AppServerNotification, decodeRecordResponse, getRecord, getString } from "../src/backend/protocol";

const [first = "", second = "", firstUid = "", secondUid = ""] = process.argv.slice(2);
const executable = process.env.OPENBOT_CODEX_PATH;
assert(first && second && first !== second && executable && process.env.OPENBOT_CODEX_EXECUTORS_DIR);
assert(firstUid && secondUid && firstUid !== secondUid && Number(firstUid) >= 1000 && Number(secondUid) >= 1000);
const version = parseCodexVersion(execFileSync(executable, ["--version"], { encoding: "utf8" }));
assert.equal(version, "0.174.0");

let requests = 0;
const server = createServer((request, response) => {
  request.resume();
  if (request.method !== "POST" || request.url !== "/v1/responses" || requests >= 4) {
    response.writeHead(404).end();
    return;
  }
  const id = ++requests;
  const item =
    id % 2 === 1
      ? {
          type: "function_call",
          name: "exec_command",
          call_id: `call_${id}`,
          arguments: JSON.stringify({ cmd: "pwd && id -u", yield_time_ms: 5000 }),
        }
      : { type: "message", role: "assistant", id: `msg_${id}`, content: [{ type: "output_text", text: "done" }] };
  const result = { id: `resp_${id}`, object: "response", status: "completed", output: [] };
  response.writeHead(200, { "content-type": "text/event-stream" });
  for (const event of [
    { type: "response.created", response: result },
    { type: "response.output_item.done", output_index: 0, item },
    { type: "response.completed", response: result },
  ])
    response.write(`event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`);
  response.end();
});

async function check(client: CodexAppServerClient) {
  client.start();
  const request = <Params>(method: string, params: Params) =>
    runCauseEffect(client.request(method, params, decodeRecordResponse));
  await request("initialize", {
    clientInfo: { name: "openbot", version: "0.1.0" },
    capabilities: { experimentalApi: true },
  });
  client.notify("initialized");
  const local = await request("environment/status", { environmentId: "local" });
  assert.equal(local.status, "unknown");
  async function start(owner: string) {
    const response = await request("thread/start", {
      executorAgentId: owner,
      ephemeral: true,
      sandbox: "workspace-write",
      approvalPolicy: "never",
      modelProvider: "fixture",
    });
    const thread = getRecord(response, "thread");
    const id = getString(thread, "id");
    assert(id);
    assert.deepEqual(thread?.environments, [{ environmentId: owner, cwd: "/work", runtimeWorkspaceRoots: ["/work"] }]);
    return id;
  }
  const firstId = await start(first);
  const secondId = await start(second);
  assert.notEqual(firstId, secondId);
  const turn = (threadId: string, executorAgentId: string, type = "workspaceWrite") =>
    request("turn/start", {
      threadId,
      executorAgentId,
      sandboxPolicy: { type },
      input: [{ type: "text", text: "Check the working directory and user ID." }],
    });
  const refusal = { message: sourceText("error.agent.executorUnavailable") };
  await assert.rejects(turn(firstId, second), refusal);
  await assert.rejects(turn(firstId, first, "readOnly"), refusal);
  const profile = await request("thread/start", {
    ephemeral: true,
    sandbox: "read-only",
    approvalPolicy: "never",
    dynamicTools: [],
  });
  const profileThread = getRecord(profile, "thread");
  assert.deepEqual(profileThread?.environments, []);
  const profileId = getString(profileThread, "id");
  assert(profileId);
  await assert.rejects(turn(profileId, first), refusal);
  assert.equal(requests, 0);
  async function runShell(thread: string, owner: string, uid: string) {
    const commands: string[] = [];
    const completion = Promise.withResolvers<string>();
    function observe({ method, params }: AppServerNotification) {
      if (getString(params, "threadId") !== thread) return;
      const item = getRecord(params, "item");
      if (method === "item/completed" && item?.type === "commandExecution") {
        if (item.exitCode !== 0) completion.reject(new Error("Executor command failed"));
        commands.push(getString(item, "aggregatedOutput")?.trim() ?? "");
      }
      if (method === "turn/completed") completion.resolve(getString(getRecord(params, "turn"), "status") ?? "");
    }
    client.on("notification", observe);
    const deadline = setTimeout(() => completion.reject(new Error("Executor turn timed out")), 30000);
    try {
      const [, status] = await Promise.all([turn(thread, owner), completion.promise]);
      assert.equal(status, "completed");
      assert.deepEqual(commands, [`/work\n${uid}`]);
      return commands[0];
    } finally {
      clearTimeout(deadline);
      client.off("notification", observe);
    }
  }
  const firstOutput = await runShell(firstId, first, firstUid);
  const secondOutput = await runShell(secondId, second, secondUid);
  assert.equal(requests, 4);
  mkdirSync(".openbot-build", { recursive: true });
  writeFileSync(
    ".openbot-build/codex-executors.json",
    JSON.stringify({
      version,
      local: local.status,
      verified: 2,
      outputs: [firstOutput, secondOutput],
      requests,
    }),
  );
}

const home = mkdtempSync(join(tmpdir(), "openbot-executor-e2e-"));
try {
  await new Promise<void>((resolve, reject) => server.once("error", reject).listen(0, "127.0.0.1", resolve));
  const address = server.address();
  assert(address && typeof address === "object");
  writeFileSync(
    join(home, "config.toml"),
    `model = "gpt-5.4"
model_provider = "fixture"
[model_providers.fixture]
name = "fixture"
base_url = "http://127.0.0.1:${address.port}/v1"
env_key = "FIXTURE_KEY"
wire_api = "responses"
supports_websockets = false
request_max_retries = 0
stream_max_retries = 0
`,
  );
  const client = new CodexAppServerClient(
    executable,
    15000,
    { HOME: home, CODEX_HOME: home, FIXTURE_KEY: "fixture" },
    undefined,
    [],
    undefined,
    undefined,
    version,
  );
  assert(client.isolatedExecutors);
  try {
    await check(client);
  } finally {
    await runCauseEffect(client.stop());
  }
} finally {
  server.closeAllConnections();
  server.close();
  rmSync(home, { recursive: true, force: true });
}

import assert from "node:assert/strict";
import { access, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { isDynamicRecord } from "@openbot/contracts/runtime-values";
import { parse as parseToml } from "smol-toml";
import { runCauseEffect } from "../src/backend/effect-boundary";
import type { LocalMcpSession } from "../src/backend/local-mcp-bridge";
import type { ClaudeMcpServer } from "../src/backend/mcp-provider-shapes";
import { createPiMcpExtension, piMcpStartFailures } from "../src/backend/pi-mcp";
import { piMcpServerName } from "../src/backend/pi-mcp-names";
import { stepcodeAuthPath, stepcodeStatePaths } from "../src/backend/process-confinement";
import { BUILT_IN_PROVIDER_DRIVERS } from "../src/backend/provider-drivers";

const out = resolve(import.meta.dirname, "../.openbot-build/stepcode-mcp-e2e");
const root = join(out, "work");
await rm(out, { recursive: true, force: true });
await mkdir(root, { recursive: true });

assert.equal(stepcodeAuthPath({}, root), join(root, ".stepcode", "auth.json"));
assert.equal(stepcodeAuthPath({ STEPCODE_CONFIG_DIR: ".step" }, root), join(root, ".step", "auth.json"));
assert.equal(
  stepcodeAuthPath({ STEPCODE_AUTH_PATH: join(root, "custom-auth.json") }, root),
  join(root, "custom-auth.json"),
);
const state = stepcodeStatePaths({}, root);
assert.deepEqual(state.writable, []);
assert.deepEqual(state.writableContents, [join(root, ".stepcode", "auth.json")]);
assert.deepEqual(state.lockFolders, [join(root, ".stepcode", "auth.json.lock")]);
assert(state.protected.includes(join(root, ".stepcode", "bin")));
assert(state.protected.includes(join(root, ".stepcode", "config.toml")));
assert(state.protected.includes(join(root, ".stepcode", ".credentials.json")));
const driver = BUILT_IN_PROVIDER_DRIVERS.find((candidate) => candidate.id === "stepcode");
assert(driver);
assert.equal(driver.signIn.kind, "external");
assert.equal(typeof driver.createProfileClient, "function");

const local: LocalMcpSession = {
  servers: [
    {
      type: "http",
      name: "openbot",
      url: "http://127.0.0.1:12345/mcp",
      headers: [{ name: "Authorization", value: "Bearer test-token" }],
    },
  ],
  setThreadId() {},
  reached: () => true,
  dropped: () => false,
  listedWithin: () => true,
  calledSince: () => false,
  renew() {
    return this.servers;
  },
  close() {},
};

const servers: Record<string, ClaudeMcpServer> = {
  external: { type: "http", url: "https://example.com/mcp", headers: { Authorization: "Bearer external-token" } },
  stdio: { type: "stdio", command: "node", args: ["server.js"], env: { TOKEN: "stdio-token" } },
};

const extension = await runCauseEffect(
  createPiMcpExtension(servers, local, root, { environment: {}, cwd: root }, { authPath: join(root, "auth.json") }),
);
try {
  const config = await readFile(join(dirname(extension.path), "config.toml"), "utf8");
  const parsed = parseToml(config);
  assert.equal(config.includes("Bearer test-token"), false);
  assert.equal(config.includes("Bearer external-token"), false);
  assert.equal(config.includes("stdio-token"), false);
  assert(isDynamicRecord(parsed));
  assert(isDynamicRecord(parsed.mcp_servers));
  const server = parsed.mcp_servers[piMcpServerName("local", "openbot")];
  assert(isDynamicRecord(server));
  assert.equal(server.url, "http://127.0.0.1:12345/mcp");
  assert.equal(server.enabled, true);
  assert.deepEqual(server.disabled_tools, ["request_api_key", "suggest_marketplace_app", "show_setting"]);
  assert(isDynamicRecord(server.env_http_headers));
  const localHeader = server.env_http_headers.Authorization;
  assert(typeof localHeader === "string");
  assert.equal(extension.environment[localHeader], "Bearer test-token");
  const external = parsed.mcp_servers[piMcpServerName("external", "external")];
  assert(isDynamicRecord(external));
  assert.equal(external.url, "https://example.com/mcp");
  assert(isDynamicRecord(external.env_http_headers));
  const externalHeader = external.env_http_headers.Authorization;
  assert(typeof externalHeader === "string");
  assert.equal(extension.environment[externalHeader], "Bearer external-token");
  const stdio = parsed.mcp_servers[piMcpServerName("external", "stdio")];
  assert(isDynamicRecord(stdio));
  assert.equal(typeof stdio.url, "string");
  assert.equal(stdio.command, undefined);
  assert(isDynamicRecord(stdio.env_http_headers));
  const stdioHeader = stdio.env_http_headers.Authorization;
  assert(typeof stdioHeader === "string");
  assert.equal(extension.environment[stdioHeader]?.startsWith("Bearer "), true);
  assert.equal(extension.environment.STEPCODE_AUTH_PATH, join(root, "auth.json"));
  const agentDir = extension.environment.STEP_CODING_AGENT_DIR;
  assert(typeof agentDir === "string");
  assert(agentDir.startsWith(join(root, "openbot-pi-")));
  assert(agentDir.endsWith(join("agent")));
  assert.equal(dirname(agentDir), dirname(extension.path));
  await access(agentDir);
  const source = await readFile(extension.path, "utf8");
  assert.equal(source.includes("registerMcpServer"), false);
  assert.equal(source.includes("mcp__openbot_"), false);
  assert.equal(source.includes('pi.on("tool_result"'), true);
  assert.equal(source.includes('pi.on("project_trust"'), true);
  const externalKey = piMcpServerName("external", "external");
  const failures = piMcpStartFailures(
    `MCP server '${externalKey}' could not start: 401\nAuthenticate with: step mcp login external, then restart Step.`,
    new Map([[externalKey, "external"]]),
  );
  assert.deepEqual(failures, [
    {
      name: "external",
      status: "failed",
      error: "401 Authenticate with: step mcp login external, then restart Step.",
      failureReason: "reauthenticationRequired",
    },
  ]);
  assert.deepEqual(
    piMcpStartFailures(
      `MCP servers need attention:\n  ${externalKey}: needs sign-in`,
      new Map([[externalKey, "external"]]),
    ),
    [{ name: "external", status: "failed", error: "", failureReason: "reauthenticationRequired" }],
  );
  await writeFile(
    join(out, "report.json"),
    `${JSON.stringify(
      {
        passed: true,
        server: server.url,
        headerEnv: localHeader,
        authPath: extension.environment.STEPCODE_AUTH_PATH,
        agentDir,
        extensionHasMcpRegistration: source.includes("registerMcpServer"),
      },
      null,
      2,
    )}\n`,
  );
  process.stdout.write(`${JSON.stringify({ passed: true, report: join(out, "report.json") })}\n`);
} finally {
  await runCauseEffect(extension.close());
}

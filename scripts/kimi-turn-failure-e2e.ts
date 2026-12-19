import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { sourceText } from "@openbot/i18n/source";
import type { AgentClient } from "../src/backend/agent-client";
import { getString } from "../src/backend/protocol";
import { NO_PROVIDER_CREDENTIALS, requireProviderDriver } from "../src/backend/provider-drivers";
import { installFakeAgent, runTurn, startThread, stopClients } from "./provider-fakes/host";

const out = resolve(import.meta.dirname, "../.openbot-build/kimi-turn-failure-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-kimi-turn-failure-"));
const clients: AgentClient[] = [];
const checks: { version: string; text: string; cause: string | null; status: string | null }[] = [];
let passed = false;

async function session(version: string, linked = false) {
  const home = join(root, version + (linked ? "-linked" : ""));
  const executable = join(home, "bin", "kimi");
  await installFakeAgent(executable, "kimi-turn-failure", { KIMI_TEST_HOME: home, KIMI_TEST_VERSION: version });
  if (linked) {
    await mkdir(join(home, "logs"));
    await symlink(join(home, "other.log"), join(home, "logs/kimi.log"));
  }
  const client = requireProviderDriver("kimi").createClient({ executable, version, source: "managed" }, 10_000, {
    ...NO_PROVIDER_CREDENTIALS,
    agentEnvironment: () => ({ KIMI_SHARE_DIR: home, KIMI_CODE_HOME: home }),
  });
  clients.push(client);
  let cause: string | null = null;
  client.on("notification", (n) => {
    assert.doesNotMatch(JSON.stringify(n), /private-error-body/u);
    if (n.method === "error") cause = getString(n.params, "causeCode");
  });
  client.start();
  const thread = await startThread(client, { cwd: root });
  return async (text: string, expected: string | null, answerOptional = false) => {
    cause = null;
    const turn = await runTurn(client, thread, { text, answerOptional, timeoutMs: 10_000 });
    checks.push({ version, text, cause, status: turn.status });
    assert.equal(cause, expected, `${version} ${text}: ${turn.error}`);
    assert.equal(turn.status, expected === null ? "completed" : "failed", text);
    if (expected === null) {
      assert.equal(turn.error, null);
      assert.equal(turn.reply, answerOptional ? "" : "Done.");
    } else {
      assert.ok(turn.error);
      if (expected === "permission") assert.equal(turn.error, sourceText("error.provider.kimiAccessDenied"));
      else if (expected === "empty_answer") assert.doesNotMatch(turn.error, /HTTP/u);
      else if (text.startsWith("4") && expected !== "authentication" && expected !== "context_too_long")
        assert.ok(turn.error.includes(text.slice(0, 3)));
    }
  };
}

try {
  const cli = await session("1.52.0");
  await cli("MISSING", "empty_answer");
  await cli("403 ORPHAN", "empty_answer");
  await cli("400 STALE", "empty_answer");
  await cli("OTHER", "empty_answer");
  await cli("403 OTHER", "permission");
  await cli("400 NEXT", "empty_answer");
  await cli("429 LONG", "empty_answer");
  await cli("400", "invalid_request");
  await cli("401", "authentication");
  await cli("402", "billing");
  await cli("429", "rate_limit");
  await cli("503", "provider_unavailable");
  await cli("BLANK", "empty_answer");
  await cli("403 ANSWER", null);
  await cli("403 OPTIONAL", null, true);
  await cli("ANSWER", null);
  const linked = await session("1.52.0", true);
  await linked("403", "empty_answer");
  const code = await session("2.10.1");
  await code("403 LEGACY", "empty_answer");
  await code("403 MISSING", "authentication");
  await code("403 OTHER", "authentication");
  await code("403 STALE", "authentication");
  await code("403 SUCCESS", "authentication");
  await code("403 NEXT", "authentication");
  await code("403 UNKNOWN", "authentication");
  await code("403 INVALID", "authentication");
  await code("403", "permission");
  await code("403 EMPTY", "permission");
  await code("400 EMPTY", "invalid_request");
  await code("400 EMPTY STALE", "empty_answer");
  await code("400 EMPTY", null, true);
  await code("400", "invalid_request");
  await code("401", "authentication");
  await code("413", "context_too_long");
  await code("429", "rate_limit");
  await code("500", "provider_unavailable");
  await code("ANSWER", null);
  passed = true;
  process.stdout.write(`Kimi reply checks passed: ${checks.length}\n`);
} finally {
  await stopClients(clients);
  await mkdir(out, { recursive: true });
  await writeFile(join(out, "report.json"), `${JSON.stringify({ passed, checks }, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
}

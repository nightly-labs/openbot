import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmod, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { type AgentSummary, DEFAULT_AGENT_DEFAULTS } from "@openbot/contracts/ipc";
import { developerInstructions } from "../src/backend/agent/developer-instructions";
import { ClaudeAgentClient } from "../src/backend/claude-client";
import { runCauseEffect } from "../src/backend/effect-boundary";

const OUT = resolve(import.meta.dirname, "../.openbot-build/claude-user-instructions-e2e");
const ROOT_VARIABLE = "OPENBOT_CLAUDE_USER_INSTRUCTIONS_E2E_ROOT";
const USER_LEVEL_FILES = "the user-level CLAUDE.md or AGENTS.md";
const NOT_LOADED = "~/.claude/CLAUDE.md does not load for you, so never save a rule there.";

if (!process.env[ROOT_VARIABLE]) {
  const root = await mkdtemp(join(tmpdir(), "openbot-claude-user-instructions-e2e-"));
  const child = spawnSync(process.execPath, [import.meta.filename], {
    stdio: "inherit",
    env: { ...process.env, HOME: join(root, "home"), [ROOT_VARIABLE]: root },
  });
  await rm(root, { recursive: true, force: true });
  process.exit(child.status ?? 1);
}

interface SwitchState {
  userSource: boolean;
  homeClaudeMdExcluded: boolean;
  promptNamesUserLevelFile: boolean;
  promptSaysNotLoaded: boolean;
}

const report: { passed: boolean; off?: SwitchState; on?: SwitchState; codex?: boolean; error?: string } = {
  passed: false,
};
const root = process.env[ROOT_VARIABLE] ?? "";
const clients: ClaudeAgentClient[] = [];

try {
  const home = join(root, "home");
  await mkdir(join(home, ".claude"), { recursive: true });
  delete process.env.CLAUDE_CONFIG_DIR;
  const workspace = join(root, "workspace");
  await mkdir(workspace);
  const executable = join(root, "claude");
  const agent: AgentSummary = {
    id: "agent-1",
    name: "Tester",
    title: "",
    description: "",
    notifications: false,
    provider: "claude",
    model: "claude-opus-5-5",
    reasoningEffort: "medium",
    threadId: null,
    workspacePath: workspace,
    preview: "",
    updatedAt: null,
    avatarSeed: "agent-1",
    avatarHue: null,
    avatarUrl: null,
  };
  const instructions = (forAgent: AgentSummary, claudeUserSetup: boolean) =>
    developerInstructions(forAgent, join(root, "shared"), [], join(root, "automation"), DEFAULT_AGENT_DEFAULTS, {
      claudeUserSetup,
    });

  async function claudeStart(userSetup: boolean): Promise<{ argv: string[]; stdin: string }> {
    for (const previous of clients.splice(0)) await runCauseEffect(previous.stop()).catch(() => undefined);
    const recorded = join(root, `claude-arguments-${userSetup ? "on" : "off"}.txt`);
    await writeFile(
      executable,
      `#!/bin/sh\nprintf '%s\\0' "$@" > "${recorded}.tmp"\nmv "${recorded}.tmp" "${recorded}"\nexec cat > "${recorded}.stdin"\n`,
    );
    await chmod(executable, 0o755);
    const client = new ClaudeAgentClient(
      { executable, version: "2.1.335", source: "system" },
      undefined,
      undefined,
      30_000,
      () => [],
      undefined,
      undefined,
      undefined,
      join(root, "state"),
      () => ({}),
      undefined,
      undefined,
      () => userSetup,
    );
    clients.push(client);
    client.start();
    await runCauseEffect(
      client.request(
        "thread/start",
        { cwd: workspace, persistSession: false, developerInstructions: instructions(agent, userSetup) },
        (value) => value,
      ),
    );
    const text = await waitForFile(recorded, () => true);
    const stdin = await waitForFile(`${recorded}.stdin`, (value) => value.includes("your Instructions"));
    return { argv: text.split("\0"), stdin };
  }

  function waitForFile(path: string, ready: (text: string) => boolean): Promise<string> {
    return new Promise<string>((done, fail) => {
      let expired = false;
      const deadline = setTimeout(() => {
        expired = true;
        fail(new Error(`The Claude process did not write ${path}.`));
      }, 10_000);
      const poll = () =>
        readFile(path, "utf8").then(
          (value) => {
            if (ready(value)) {
              clearTimeout(deadline);
              done(value);
            } else if (!expired) setTimeout(poll, 50);
          },
          () => {
            if (!expired) setTimeout(poll, 50);
          },
        );
      poll();
    });
  }

  const flagValues = (argv: string[], flag: string) =>
    argv.flatMap((value, index) => {
      if (value === flag) return [argv[index + 1] ?? ""];
      return value.startsWith(`${flag}=`) ? [value.slice(flag.length + 1)] : [];
    });

  async function switchState(userSetup: boolean): Promise<SwitchState> {
    const { argv, stdin } = await claudeStart(userSetup);
    const sources = flagValues(argv, "--setting-sources").flatMap((value) => value.split(","));
    const excludes = flagValues(argv, "--settings").flatMap((value) => {
      const settings = JSON.parse(value.startsWith("{") ? value : "{}");
      return Array.isArray(settings.claudeMdExcludes) ? settings.claudeMdExcludes : [];
    });
    return {
      userSource: sources.includes("user"),
      homeClaudeMdExcluded: excludes.includes(join(home, ".claude", "CLAUDE.md")),
      promptNamesUserLevelFile: stdin.includes(USER_LEVEL_FILES),
      promptSaysNotLoaded: stdin.includes(NOT_LOADED),
    };
  }

  report.off = await switchState(false);
  assert.deepEqual(
    report.off,
    { userSource: false, homeClaudeMdExcluded: true, promptNamesUserLevelFile: false, promptSaysNotLoaded: true },
    "With the switch off, Claude skips ~/.claude/CLAUDE.md and the prompt does not send rules there.",
  );
  report.on = await switchState(true);
  assert.deepEqual(
    report.on,
    { userSource: true, homeClaudeMdExcluded: false, promptNamesUserLevelFile: true, promptSaysNotLoaded: false },
    "With the switch on, Claude loads ~/.claude/CLAUDE.md and the prompt names it.",
  );

  const codex = instructions({ ...agent, provider: "codex", model: "gpt-6.2-sol" }, false);
  report.codex = codex.includes(USER_LEVEL_FILES) && !codex.includes(NOT_LOADED);
  assert.ok(report.codex, "The Claude switch does not change the prompt of a Codex agent.");
  report.passed = true;
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
} finally {
  for (const client of clients) await runCauseEffect(client.stop()).catch(() => undefined);
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
}

process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
process.exit(report.passed ? 0 : 1);

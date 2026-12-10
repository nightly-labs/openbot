// @vitest-environment node

import { join, resolve } from "node:path";
import {
  agentProviderDescriptor,
  isLocalOnlyProvider,
  isManagedRuntimeProvider,
} from "@openbot/contracts/agent-providers";
import { describe, expect, it } from "vitest";
import { modelsFromSessionSetup } from "./acp-configuration";
import { COMMAND_CODE_ACP_FLAVOR } from "./acp-flavor";
import { emittedProviderError, providerFailureStatus } from "./agent/provider-status";
import {
  COMMANDCODE_ENV,
  CodexCliError,
  commandCodePathCommands,
  NATIVE_VERSION_PARSERS,
  providerLoginCommand,
  rewriteLoginHint,
} from "./cli";

import {
  commandCodeAuthFile,
  commandCodeHomeDirectory,
  commandCodeStatePaths,
  PROTECTED_PROJECT_SETTINGS,
  seatbeltProfile,
} from "./process-confinement";
import { requireProviderDriver } from "./provider-drivers";

describe("Command Code provider", () => {
  it("is a local-only built-in with its declared descriptor", () => {
    expect(agentProviderDescriptor("commandcode")).toMatchObject({
      displayName: "Command Code",
      cliName: "Command Code CLI",
      authKind: "commandcode",
      pickerOrder: 17,
      defaultModel: "",
      workspaceEnforcement: "confined-process",
    });
    expect(isLocalOnlyProvider("commandcode")).toBe(true);
    expect(isManagedRuntimeProvider("commandcode")).toBe(false);
  });

  it("uses the Command Code CLI environment and version parser", () => {
    expect(COMMANDCODE_ENV).toEqual({ COMMANDCODE_SKIP_UPDATES: "1", DO_NOT_TRACK: "1" });
    expect(NATIVE_VERSION_PARSERS.commandcode("Command Code CLI 1.88.0\n")).toBe("1.88.0");
    expect(() => NATIVE_VERSION_PARSERS.commandcode("version unavailable")).toThrow();
  });

  it("searches preferred and npm alias names throughout PATH", () => {
    expect(commandCodePathCommands("win32")).toEqual([
      "cmdc",
      "command-code.cmd",
      "commandcode.cmd",
      "command-code",
      "commandcode",
    ]);
    expect(commandCodePathCommands("linux")).toEqual(["cmd", "command-code", "commandcode"]);
  });

  it("names the CLI the user must run per platform, not the Windows shell", () => {
    expect(providerLoginCommand("commandcode", "win32")).toBe("cmdc login");
    expect(providerLoginCommand("commandcode", "darwin")).toBe("cmd login");
    expect(providerLoginCommand("commandcode", "linux")).toBe("cmd login");
  });

  it("rewrites Command Code's `cmd login` hint to the command that works on this platform", () => {
    const hint = "Not authenticated. Run `cmd login` in a terminal first.";
    expect(rewriteLoginHint(hint, "commandcode", "win32")).toBe(
      "Not authenticated. Run `cmdc login` in a terminal first.",
    );
    expect(rewriteLoginHint(hint, "commandcode", "darwin")).toBe(hint);
    // The rewrite is Command Code only: other providers really do ship a `cmd` binary.
    expect(rewriteLoginHint(hint, "pi", "win32")).toBe(hint);
    expect(rewriteLoginHint("Nothing to rewrite.", "commandcode", "win32")).toBe("Nothing to rewrite.");
  });

  it("rewrites Command Code's `cmd login` hint in provider failure statuses", () => {
    const error = new CodexCliError("Not authenticated. Run `cmd login` in a terminal first.", "invalid");
    expect(providerFailureStatus("commandcode", error, null, "win32").message).toBe(
      "Not authenticated. Run `cmdc login` in a terminal first.",
    );
    expect(providerFailureStatus("commandcode", error, null, "darwin").message).toBe(error.message);
    // Other providers really do ship a `cmd` binary, so their hints stay untouched.
    expect(providerFailureStatus("pi", error, null, "win32").message).toBe(error.message);
  });

  it("rewrites the hint in the error an emitted provider event shows", () => {
    // The toast and the in-chat error read the event message, not the status message, so the rewrite
    // has to reach the event too.
    const original = Object.assign(new Error("Not authenticated. Run `cmd login` in a terminal first."), {
      code: "unauthorized",
    });
    const shown = emittedProviderError("commandcode", original, "win32");
    expect(shown).not.toBe(original);
    expect(shown.message).toBe("Not authenticated. Run `cmdc login` in a terminal first.");
    // The original stays untouched for the log and for the failure signal.
    expect(original.message).toBe("Not authenticated. Run `cmd login` in a terminal first.");
    // A hint that needs no rewrite keeps the exact error instance.
    const plain = new Error("The provider timed out.");
    expect(emittedProviderError("commandcode", plain, "win32")).toBe(plain);
    // Other providers really do ship a `cmd` binary, so their text stays untouched.
    expect(emittedProviderError("pi", original, "win32")).toBe(original);
    // macOS and Linux have a real `cmd` binary, so the text stays as the CLI wrote it.
    expect(emittedProviderError("commandcode", original, "darwin")).toBe(original);
    // A string message is rewritten the same way.
    expect(emittedProviderError("commandcode", "Run `cmd login` first.", "win32")).toBe("Run `cmdc login` first.");
  });

  it("confines mutable runtime state and protects shared settings", () => {
    const home = commandCodeHomeDirectory({}, "/test-home");
    const state = commandCodeStatePaths({}, "/test-home");
    expect(home).toBe(join("/test-home", ".commandcode"));
    expect(state.writable).toEqual(
      ["projects", join("cache", "model-catalog"), "file-history", "plans", "sessions"].map((name) => join(home, name)),
    );
    // history.jsonl is rewritten from the in-memory tail on every turn, so it gets a whole-path rule
    // and loses the unlink right, which leaves it as evidence after the run. See `writableFiles` for
    // why it is not data-only.
    expect(state.writableFiles).toEqual([join(home, "history.jsonl")]);
    expect(state.writableContents).toBeUndefined();
    // auth.json is read-only inside a session: it is written by the `cmd login` flow and by the
    // remote-control document commands (`/rc`), which only the TUI exposes; `cmd acp` does not, so a
    // session only reads it.
    expect(state.writableFiles).not.toContain(join(home, "auth.json"));
    expect(state.protectedInProjects).toEqual({
      folders: [join(home, "projects")],
      names: ["mcp.json", "settings.json", "settings.local.json"],
    });
    expect(state.protected).toEqual(
      [
        "config.json",
        "config.local.json",
        "config.staging.json",
        "providers.json",
        "settings.json",
        "mcp.json",
        "skills",
        "commands",
        "agents",
        "hooks",
        "taste",
        "mods",
        "keybindings.json",
        "trusted-projects.json",
        "trusted-hooks.json",
        "remote-host.json",
        "updates.json",
        "update.lock",
        "telemetry-install-id",
        "mcp-tokens.json",
        "credentials.json",
        "auth.json",
        "cron",
        "auth.local.json",
        "auth.staging.json",
        "worktrees",
        "notices",
        join("cache", "notices"),
        join("cache", "providers"),
        join("cache", "tools"),
      ].map((name) => join(home, name)),
    );
    expect(state.protected).toContain(join(home, "auth.json"));
    // `sessions/` holds the hook audit log and is writable; `peers`/`inbox` are a message channel
    // into other sessions, and the cache root would let a run overwrite the code folders.
    expect(state.protected).not.toContain(join(home, "sessions"));
    expect(state.writable).not.toContain(join(home, "peers"));
    expect(state.writable).not.toContain(join(home, "inbox"));
    expect(state.writable).not.toContain(join(home, "cache"));
    // The notice body comes from the network and is printed to the terminal, so a confined run must
    // not rewrite it.
    expect(state.writable).not.toContain(join(home, "notices"));
    expect(state.protected).toContain(join(home, "notices"));
    expect(state.writable).not.toContain(join(home, "cache", "notices"));
    expect(state.protected).toContain(join(home, "cache", "notices"));
    expect(PROTECTED_PROJECT_SETTINGS).toContain(".commandcode");
  });

  it("denies a confined run the config and code it could reload later", () => {
    const root = resolve("/test-home");
    const home = commandCodeHomeDirectory({}, root);
    const profile = seatbeltProfile({ writableRoots: [join(root, "work")] }, commandCodeStatePaths({}, root), "darwin");
    const literal = (path: string) => `(literal ${JSON.stringify(path)})`;
    const subpath = (path: string) => `(subpath ${JSON.stringify(path)})`;

    // Loaded code and provider configuration stay read-only, so a confined turn cannot plant a
    // module that a later, unconfined `cmd login` would import.
    for (const name of ["skills", "commands", "agents", "hooks", "mods", "mcp-tokens.json", "credentials.json"]) {
      expect(profile).toContain(literal(join(home, name)));
    }
    expect(profile).toContain(literal(join(home, "cache", "providers")));
    expect(profile).toContain(literal(join(home, "cache", "tools")));
    // The cache root itself is not writable, only the model-catalog data folder.
    const allowLine = profile.split("\n").find((line) => line.startsWith("(allow file-write* (subpath"));
    expect(allowLine).toBeDefined();
    expect(allowLine).not.toContain(JSON.stringify(join(home, "cache")));
    expect(profile).toContain(subpath(join(home, "cache", "model-catalog")));
    // The notice body comes from the network, so the cached copy and the seen state stay unwritable:
    // a confined run could otherwise hand text from the sandbox to the next session's terminal.
    expect(allowLine).not.toContain(JSON.stringify(join(home, "notices")));
    expect(allowLine).not.toContain(JSON.stringify(join(home, "cache", "notices")));
    const denyLine = profile.split("\n").find((line) => line.startsWith("(deny file-write* (literal"));
    expect(denyLine).toContain(literal(join(home, "notices")));
    expect(denyLine).toContain(literal(join(home, "cache", "notices")));
    // Prompt history is writable in place but cannot be unlinked, so it survives as evidence. auth.json
    // is not writable at all: an ACP session only reads it, so the profile must deny it.
    const writeLine = profile.split("\n").find((line) => line.startsWith("(allow file-write* (literal"));
    const unlinkLine = profile.split("\n").find((line) => line.startsWith("(deny file-write-unlink ("));
    expect(writeLine).toContain(literal(join(home, "history.jsonl")));
    expect(unlinkLine).toContain(literal(join(home, "history.jsonl")));
    expect(writeLine).not.toContain(literal(join(home, "auth.json")));
    expect(denyLine).toContain(literal(join(home, "auth.json")));
    // Sessions hold the hook audit log and are writable; the worktree binder is not.
    expect(profile).toContain(`(subpath ${JSON.stringify(join(home, "sessions"))})`);
    expect(profile).toContain(literal(join(home, "worktrees")));
    expect(profile).toContain(subpath(join(home, "plans")));
  });

  it("follows the CLI's home directory precedence", () => {
    // The CLI reads HOME first and falls back to USERPROFILE, on Windows too, so the allowlist has
    // to resolve them in the same order.
    expect(commandCodeHomeDirectory({ HOME: "/home-first", USERPROFILE: "/profile-second" }, "/fallback")).toBe(
      join("/home-first", ".commandcode"),
    );
    expect(commandCodeHomeDirectory({ USERPROFILE: "/profile-only" }, "/fallback")).toBe(
      join("/profile-only", ".commandcode"),
    );
    expect(commandCodeHomeDirectory({ HOMEDRIVE: "C:", HOMEPATH: "\\Users\\kamil" }, "/fallback")).toBe(
      join("C:\\Users\\kamil", ".commandcode"),
    );
    expect(commandCodeHomeDirectory({}, "/fallback")).toBe(join("/fallback", ".commandcode"));
  });

  it("watches the credential file of the selected API environment", () => {
    // `cmd login --staging` writes `auth.staging.json`, so watching only `auth.json` would leave the
    // sign-in state stale for that account.
    expect(commandCodeAuthFile({}, "/home")).toBe(join("/home", ".commandcode", "auth.json"));
    expect(commandCodeAuthFile({ COMMANDCODE_API_ENV: "staging" }, "/home")).toBe(
      join("/home", ".commandcode", "auth.staging.json"),
    );
    expect(commandCodeAuthFile({ COMMANDCODE_API_ENV: "local" }, "/home")).toBe(
      join("/home", ".commandcode", "auth.local.json"),
    );
    expect(commandCodeAuthFile({ COMMANDCODE_API_ENV: "prod" }, "/home")).toBe(
      join("/home", ".commandcode", "auth.json"),
    );
  });

  it("uses a separate ACP process per session and signs in through a terminal", () => {
    expect(COMMAND_CODE_ACP_FLAVOR).toMatchObject({
      effortCategories: ["thought_level"],
      authRequiredSignsOut: true,
      sessionProcesses: true,
    });
    const driver = requireProviderDriver("commandcode");
    // `cmdc login` is an Ink TUI: it needs a real TTY, so sign-in runs `login` in OpenBot's own
    // pseudo-terminal instead of a detached pipe, which makes Ink throw "Raw mode is not supported"
    // and exit at once.
    expect(driver.signIn).toMatchObject({ kind: "terminal", argv: ["login"] });
    expect(driver.signOut).toMatchObject({ argv: ["logout"] });
    // The login spawn must keep the CLI's own update check off: that check spawns an npm child that
    // outlives the CLI, and waiting on the whole process tree would make the helper look hung.
    const signIn = driver.signIn;
    if (signIn?.kind !== "terminal") throw new Error("Command Code sign-in must run in a terminal");
    expect(signIn.env).toEqual(COMMANDCODE_ENV);
  });

  it("recognizes Command Code usage limits for failover", () => {
    const flavor = COMMAND_CODE_ACP_FLAVOR;
    expect(flavor.planUsedUpChunk?.test("You've reached your 5-hour usage limit. Resets in 2h (3:00 PM).")).toBe(true);
    expect(flavor.failureCause?.(new Error("You've reached your weekly usage limit."), "", null)).toBe("usage_limit");
    expect(
      flavor.failureCause?.(
        Object.assign(new Error("The agent run failed"), {
          data: { kind: "usage_limit", window: "5-hour", code: "RATE_LIMITED" },
        }),
        "",
        null,
      ),
    ).toBe("usage_limit");
    expect(flavor.failureCause?.(new Error("You've reached today's limit on gpt-5.3-codex."), "", null)).toBe(
      "usage_limit",
    );
    expect(flavor.failureCause?.(new Error("The provider timed out."), "", null)).toBeNull();
  });

  it("does not turn a recoverable usage read into a failover", () => {
    const cause = COMMAND_CODE_ACP_FLAVOR.failureCause;
    // Text that only mentions a limit or window, without a spent one, must stay a normal error. A
    // loose match here would hold the provider and fail over on an account that still has quota.
    for (const text of [
      "usage limit not configured",
      "Usage window is unavailable",
      "The 5-hour window expired",
      "Could not read usage limit from /alpha/billing/credits",
      "Context limit reached. Auto-compacting the conversation...",
      "Context window limit reached",
      "The model's context window limit has been reached",
      "Model context window limit reached. Use /compact to free space.",
      "The request exceeded the context window. Compacting and retrying.",
      "You have hit a rate limit.",
      "Spend limit reached",
      "usage limit",
      "5-hour",
    ]) {
      expect(cause?.(new Error(text), "", null), text).toBeNull();
    }
    // A completed window still classifies, including the plain forms the CLI can print.
    for (const text of [
      "5-hour limit reached",
      "5-hour usage limit reached",
      "5 hour limit reached",
      "weekly limit reached",
      "Weekly usage limit exceeded",
      "daily usage limit reached",
      "Daily usage limit reached. Resets in 3h.",
      "usage limit reached",
      "usage window exhausted",
      "usage limit has been reached",
      "window_limit_reached",
    ]) {
      expect(cause?.(new Error(text), "", null), text).toBe("usage_limit");
    }
  });

  it("recognizes the CLI's daily window in its message and error data", () => {
    const flavor = COMMAND_CODE_ACP_FLAVOR;
    expect(flavor.planUsedUpChunk?.test("You've reached your daily usage limit. Resets in 3h (6:00 PM).")).toBe(true);
    expect(flavor.failureCause?.(new Error("You've reached your daily usage limit."), "", null)).toBe("usage_limit");
    // The CLI's own status dictionary prints this sentence for the `usage-limit` kind.
    expect(
      flavor.failureCause?.(
        Object.assign(new Error("turn failed"), {
          message: "You have hit a usage window limit. It resets after the window rolls over.",
        }),
        "",
        null,
      ),
    ).toBe("usage_limit");
    expect(
      flavor.planUsedUpChunk?.test("You have hit a usage window limit. It resets after the window rolls over."),
    ).toBe(true);
    expect(
      flavor.failureCause?.(
        Object.assign(new Error("The agent run failed"), {
          data: { kind: "usage_limit", window: "daily", code: "RATE_LIMITED" },
        }),
        "",
        null,
      ),
    ).toBe("usage_limit");
    // The CLI sends `{kind:"usage_limit", window:"daily"}`; the kind is the authoritative field.
    // A window name on its own is not a spent limit.
    expect(
      flavor.failureCause?.(Object.assign(new Error("failed"), { data: { window: "daily" } }), "", null),
    ).toBeNull();
    expect(flavor.failureCause?.(Object.assign(new Error("failed"), { data: { kind: "usage_limit" } }), "", null)).toBe(
      "usage_limit",
    );
  });

  it("honors each model's declared reasoning efforts", () => {
    const models = modelsFromSessionSetup({
      configOptions: [
        {
          id: "model",
          name: "Model",
          category: "model",
          type: "select",
          currentValue: "deepseek/deepseek-v4.1-flash",
          options: [
            { value: "deepseek/deepseek-v4.1-flash", name: "DeepSeek" },
            { value: "stealth/glyph-cluster", name: "Stealth" },
            { value: "claude-haiku-4-5-20251001", name: "Claude Haiku" },
          ],
        },
        {
          id: "effort",
          name: "Effort",
          category: "thought_level",
          type: "select",
          currentValue: "low",
          options: [
            { value: "off", name: "Off" },
            { value: "low", name: "Low" },
            { value: "high", name: "High" },
            { value: "max", name: "Max" },
          ],
        },
      ],
      models: {
        currentModelId: "deepseek/deepseek-v4.1-flash",
        availableModels: [
          {
            modelId: "deepseek/deepseek-v4.1-flash",
            name: "DeepSeek",
            _meta: { reasoningEfforts: [{ value: "off" }, { value: "low" }, { value: "high" }, { value: "max" }] },
          },
          {
            modelId: "stealth/glyph-cluster",
            name: "Stealth",
            _meta: {
              reasoningEfforts: [
                { value: "default" },
                { value: "low" },
                { value: "medium" },
                { value: "high" },
                { value: "xhigh" },
              ],
            },
          },
          { modelId: "claude-haiku-4-5-20251001", name: "Claude Haiku", _meta: { supportsReasoningEffort: false } },
        ],
      },
    });

    const byId = new Map(models.map((model) => [model.id, model]));
    expect(byId.get("deepseek/deepseek-v4.1-flash")).toMatchObject({
      supportedReasoningEfforts: ["none", "low", "high", "max"],
      reasoningEffortConfigurable: true,
    });
    expect(byId.get("deepseek/deepseek-v4.1-flash")?.reasoningEffortWireValues.get("none")).toBe("off");
    expect(byId.get("stealth/glyph-cluster")).toMatchObject({
      supportedReasoningEfforts: ["low", "medium", "high", "xhigh"],
      defaultReasoningEffort: "low",
      reasoningEffortConfigurable: true,
    });
    expect(byId.get("claude-haiku-4-5-20251001")).toMatchObject({
      supportedReasoningEfforts: ["medium"],
      reasoningEffortConfigurable: false,
    });
  });
});

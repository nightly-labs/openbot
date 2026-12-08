import { spawn } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import { runCauseEffect } from "./effect-boundary";
import { decodeRecordResponse } from "./protocol";
import { NO_PROVIDER_CREDENTIALS, requireProviderDriver } from "./provider-drivers";

const APP_SERVER = `
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const codexHome = process.env.FIXTURE_FORCED_HOME || process.env.CODEX_HOME;
require("node:readline").createInterface({ input: process.stdin }).on("line", (line) => {
  const { id, method } = JSON.parse(line);
  if (id === undefined) return;
  const result = method === "initialize"
    ? { codexHome }
    : { account: { email: readFileSync(join(codexHome, "identity"), "utf8") } };
  process.stdout.write(JSON.stringify({ id, result }) + "\\n");
});
`;

test("an installed Codex launcher cannot substitute the default login for an added account", async () => {
  const root = await mkdtemp(join(tmpdir(), "openbot-codex-account-home-"));
  const defaultHome = join(root, "default");
  const accountHome = join(root, "added");
  const options = { version: "0.174.0", executable: process.execPath, source: "system" } as const;
  const driver = requireProviderDriver("codex");

  async function readEmail(home: string | undefined, forceDefault = false) {
    const client = driver.createClient(options, 2_000, {
      ...NO_PROVIDER_CREDENTIALS,
      serverEnvironment: { CODEX_HOME: defaultHome },
      ...(home ? { accountEnvironment: { CODEX_HOME: home } } : {}),
      launchProcess: ({ command, env }) =>
        spawn(command, ["-e", APP_SERVER], {
          env: { ...env, FIXTURE_FORCED_HOME: forceDefault ? defaultHome : "" },
          stdio: ["pipe", "pipe", "pipe"],
        }),
    });
    client.start();
    try {
      await runCauseEffect(client.request("initialize", {}, decodeRecordResponse));
      client.notify("initialized");
      const result = await runCauseEffect(client.request("account/read", {}, decodeRecordResponse));
      return result.account;
    } finally {
      await runCauseEffect(client.stop());
    }
  }

  try {
    await mkdir(defaultHome);
    await mkdir(accountHome);
    await writeFile(join(defaultHome, "identity"), "first@example.invalid");
    await writeFile(join(accountHome, "identity"), "added@example.invalid");
    await expect(readEmail(undefined)).resolves.toEqual({ email: "first@example.invalid" });
    await expect(readEmail(accountHome)).resolves.toEqual({ email: "added@example.invalid" });

    await writeFile(join(defaultHome, "identity"), "replacement@example.invalid");
    await expect(readEmail(undefined, true)).resolves.toEqual({ email: "replacement@example.invalid" });
    await expect(readEmail(accountHome)).resolves.toEqual({ email: "added@example.invalid" });
    await expect(readEmail(accountHome, true)).rejects.toThrow(/CODEX_HOME/);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

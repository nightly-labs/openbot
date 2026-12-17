import { execFileSync } from "node:child_process";
import { chmod, mkdir, mkdtemp, readFile, rm } from "node:fs/promises";
import { join, resolve } from "node:path";
import { readDevInstanceRecords } from "./dev-automation/instance-registry";
import { withoutElectronRuntimeFlags } from "./electron-spawn-env";

const meetChat = process.argv.includes("--meet-chat");
const live = process.argv.includes("--live");
const corrections = process.argv.includes("--corrections");
const speech = process.argv.includes("--models");
if (speech && (corrections || live)) throw new Error("Check Meet speech models in a separate local test.");
if (corrections && live) throw new Error("Run corrections in a local call only.");
const desktop = process.argv.find((arg) => arg.startsWith("--desktop-instance="))?.slice("--desktop-instance=".length);
if (desktop !== undefined) {
  const local = readDevInstanceRecords().some(
    (record) => record.projectRoot === process.cwd() && record.instanceId === desktop && record.service === "app",
  );
  if (!local || !live || meetChat || !process.argv.includes("--allow-mutations"))
    throw new Error("Specify a running app in this worktree with --live --desktop-instance=<id> --allow-mutations.");
}
if (meetChat && !live) throw new Error("--meet-chat requires --live.");
const output = resolve(
  ".openbot-build/browser-call",
  live ? "meet" : "local",
  speech
    ? "models"
    : desktop
      ? "desktop-thread"
      : meetChat
        ? "transcript-chat"
        : corrections
          ? "corrections"
          : "transcript",
);
await mkdir(output, { recursive: true });
const root = await mkdtemp(join(output, "run-"));
const entry = join(root, "call.mjs");
try {
  for (const [file, format, path] of [
    ["src/main/voice-transcription-host.ts", "cjs", join(root, "transcribe.cjs")],
    ["src/preload/browser-page.ts", "cjs", join(root, "browser.cjs")],
    ["scripts/browser-call-electron.ts", "esm", entry],
  ] as const) {
    execFileSync(process.execPath, [
      "build",
      file,
      "--target=node",
      `--format=${format}`,
      "--external=electron",
      `--outfile=${path}`,
    ]);
  }
  const env = withoutElectronRuntimeFlags(process.env);
  if (corrections) {
    const path = join(root, "codex");
    execFileSync(process.execPath, [
      "build",
      "scripts/browser-call-provider.ts",
      "--target=node",
      "--format=esm",
      `--outfile=${path}`,
    ]);
    await chmod(path, 0o755);
    env.OPENBOT_CODEX_PATH = path;
    env.CODEX_HOME = join(root, "codex-home");
    await mkdir(env.CODEX_HOME);
  }
  if (meetChat) {
    const { makeCodexHome } = await import("./codex-agent-harness");
    env.CODEX_HOME = await makeCodexHome(join(root, "codex"));
  }
  execFileSync(
    resolve("node_modules/electron/dist/Electron.app/Contents/MacOS/Electron"),
    [
      entry,
      ...(live ? ["--live"] : []),
      ...(meetChat ? ["--meet-chat"] : []),
      ...(corrections ? ["--corrections"] : []),
      ...(speech ? ["--models"] : []),
      ...(desktop ? [`--desktop-instance=${desktop}`, `--bun=${process.execPath}`] : []),
    ],
    {
      env,
      timeout: meetChat || desktop ? 510000 : 180000,
      stdio: ["ignore", "inherit", live ? "ignore" : "inherit"],
    },
  );
  const report = JSON.parse(await readFile(join(output, "report.json"), "utf8"));
  if (report.status !== "passed") throw new Error("Call test failed.");
} finally {
  await rm(root, { recursive: true, force: true });
}

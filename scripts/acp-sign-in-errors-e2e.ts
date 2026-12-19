import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import { antigravitySignInRefusal } from "../src/backend/acp-flavor-antigravity";
import { isGoogleLocalSignInPage, startAcpAuthentication } from "../src/backend/acp-sign-in";

const OUT = resolve(import.meta.dirname, "../.openbot-build/acp-sign-in-errors-e2e");
const TIMEOUT_MS = 1_500;

const FAKE_AGENT = `
const NL = String.fromCharCode(10);
const mode = process.argv[2];
const write = (message) => process.stdout.write(JSON.stringify({ jsonrpc: "2.0", ...message }) + NL);
let buffer = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk) => {
  buffer += chunk;
  let index;
  while ((index = buffer.indexOf(NL)) >= 0) {
    const line = buffer.slice(0, index);
    buffer = buffer.slice(index + 1);
    if (!line.trim()) continue;
    const message = JSON.parse(line);
    if (mode === "silent") continue;
    if (message.method === "initialize")
      write({ id: message.id, result: { protocolVersion: 1, authMethods: [{ id: "oauth-personal", name: "Google" }], agentCapabilities: {} } });
    else if (message.method === "authenticate" && mode === "no-browser")
      write({ id: message.id, error: { code: -32603, message: "No browser is available here (no graphical display is available to open a browser). Run \`agy acp --login\` in a terminal on this machine, then retry; or use a Gemini API key." } });
  }
});
setInterval(() => {}, 1000);
`;

const LOCAL_PAGE = "http://127.0.0.1:4173/onboarding?acpOnboarding=1&login=1";
const GOOGLE_PAGE = "https://accounts.google.com/o/oauth2/auth?client_id=openbot-e2e&response_type=code&state=e2e";

const LOCAL_PAGE_AGENT = `
const { spawn } = require("node:child_process");
const { existsSync } = require("node:fs");
const { join } = require("node:path");
const NL = String.fromCharCode(10);
const marks = process.argv[2];
const firstPage = process.argv[3];
const write = (message) => process.stdout.write(JSON.stringify({ jsonrpc: "2.0", ...message }) + NL);
const openPage = (page) => spawn(process.platform === "darwin" ? "open" : "xdg-open", [page], { stdio: "ignore" });
const after = (mark, then) => {
  const timer = setInterval(() => {
    if (!existsSync(join(marks, mark))) return;
    clearInterval(timer);
    then();
  }, 20);
};
let buffer = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk) => {
  buffer += chunk;
  let index;
  while ((index = buffer.indexOf(NL)) >= 0) {
    const line = buffer.slice(0, index);
    buffer = buffer.slice(index + 1);
    if (!line.trim()) continue;
    const message = JSON.parse(line);
    if (message.method === "initialize")
      write({ id: message.id, result: { protocolVersion: 1, authMethods: [{ id: "oauth-personal", name: "Google" }], agentCapabilities: {} } });
    else if (message.method === "authenticate") {
      openPage(firstPage);
      after("clicked", () => {
        openPage(${JSON.stringify(GOOGLE_PAGE)});
        after("signed-in", () => write({ id: message.id, result: {} }));
      });
    }
  }
});
setInterval(() => {}, 1000);
`;

const REFUSAL_AGENT = `
const { appendFileSync, mkdirSync } = require("node:fs");
const { join } = require("node:path");
const NL = String.fromCharCode(10);
const logLine = process.argv[2];
const flag = (name) => process.argv.find((arg) => arg.startsWith(name))?.slice(name.length);
const folder = join(flag("--gemini-dir="), flag("--app-data-dir="), "log");
const write = (message) => process.stdout.write(JSON.stringify({ jsonrpc: "2.0", ...message }) + NL);
let buffer = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk) => {
  buffer += chunk;
  let index;
  while ((index = buffer.indexOf(NL)) >= 0) {
    const line = buffer.slice(0, index);
    buffer = buffer.slice(index + 1);
    if (!line.trim()) continue;
    const message = JSON.parse(line);
    if (message.method === "initialize")
      write({ id: message.id, result: { protocolVersion: 1, authMethods: [{ id: "oauth-personal", name: "Google" }], agentCapabilities: {} } });
    else if (message.method === "authenticate") {
      mkdirSync(folder, { recursive: true });
      appendFileSync(join(folder, "acp-server-20261213_000000-" + process.pid + ".log"), logLine + NL);
    }
  }
});
setInterval(() => {}, 1000);
`;

const signInLogLine = (failure: string) =>
  `I1213 21:48:37.270841     401 login_telemetry.go:434] [auth-login] attempt=1 done browser_open_result=started error_kind=${failure === "verification_required" ? "api_error" : failure} failure_kind=${failure} last_step=code_exchanged outcome=error`;

const REFUSAL_CASES = [
  {
    name: "verification-required",
    logLine: signInLogLine("verification_required"),
    expected: sourceText("error.provider.geminiSignInVerifyAccount"),
  },
  {
    name: "ineligible",
    logLine: signInLogLine("ineligible"),
    expected: sourceText("error.provider.geminiSignInAccountRefused"),
  },
  {
    name: "network-error",
    logLine: signInLogLine("net_error"),
    expected: sourceText("error.provider.acpSignInTimedOut"),
  },
  {
    name: "refusal-of-an-earlier-attempt",
    earlierLogLine: signInLogLine("verification_required"),
    logLine: "I1213 21:48:37.270841     401 login_telemetry.go:221] [auth-login] attempt=1 step=started",
    expected: sourceText("error.provider.acpSignInTimedOut"),
  },
] as const;

const CASES = [
  { mode: "silent", expected: sourceText("error.provider.acpSignInNoStart") },
  { mode: "no-browser", expected: sourceText("error.provider.geminiNoBrowserUseCode") },
  { mode: "waits", expected: sourceText("error.provider.acpSignInTimedOut") },
] as const;

interface CaseReport {
  mode: string;
  error: string | null;
  passed: boolean;
}

const root = await mkdtemp(join(tmpdir(), "openbot-acp-sign-in-errors-e2e-"));
interface LocalPageReport {
  name: string;
  opened: string[];
  error: string | null;
}

interface RefusalReport {
  name: string;
  error: string | null;
  endedByRefusal: boolean;
}

const report: {
  passed: boolean;
  cases: CaseReport[];
  localPage: LocalPageReport[];
  refusals: RefusalReport[];
  pageCheck: Record<string, boolean>;
  error?: string;
} = { passed: false, cases: [], localPage: [], refusals: [], pageCheck: {} };

async function signIn(fake: string, mode: string): Promise<string | null> {
  const exit = await Effect.runPromiseExit(
    Effect.scoped(
      Effect.gen(function* () {
        const login = yield* startAcpAuthentication({
          executable: process.execPath,
          argv: [fake, mode],
          env: {},
          methodId: "oauth-personal",
          timeoutMs: TIMEOUT_MS,
        });
        yield* login.done;
      }),
    ),
  );
  if (exit._tag === "Success") return null;
  const failure = exit.cause.toString();
  return CASES.map((entry) => entry.expected).find((message) => failure.includes(message)) ?? failure.slice(0, 300);
}

async function signInThroughLocalPage(
  name: string,
  fake: string,
  firstPage: string,
  otherDevice?: string,
): Promise<LocalPageReport> {
  const marks = await mkdtemp(join(root, `${name}-`));
  const opened: string[] = [];
  const open = async (page: string) => {
    opened.push(page);
    const url = new URL(page);
    await writeFile(join(marks, isGoogleLocalSignInPage(url) ? "clicked" : "signed-in"), "");
  };
  const exit = await Effect.runPromiseExit(
    Effect.scoped(
      Effect.gen(function* () {
        const login = yield* startAcpAuthentication({
          executable: process.execPath,
          argv: [fake, marks, firstPage],
          env: {},
          methodId: "oauth-personal",
          timeoutMs: 10_000,
          openSignInPage: { site: "google", open, ...(otherDevice ? { otherDevice } : {}) },
        });
        yield* login.done;
      }),
    ),
  );
  const failure = exit._tag === "Failure" ? exit.cause.toString() : null;
  const known = [
    otherDevice,
    sourceText("error.provider.geminiBrowserUnavailable"),
    sourceText("error.provider.geminiBrowserOpenFailed"),
  ];
  const error =
    failure === null ? null : (known.find((text) => text && failure.includes(text)) ?? failure.slice(0, 300));
  return { name, opened, error };
}

async function signInWithRefusalLog(
  fake: string,
  entry: (typeof REFUSAL_CASES)[number],
  timeoutMs: number,
): Promise<RefusalReport> {
  const geminiDir = await mkdtemp(join(root, `${entry.name}-`));
  if ("earlierLogLine" in entry) {
    await mkdir(join(geminiDir, "antigravity-acp", "log"), { recursive: true });
    await writeFile(
      join(geminiDir, "antigravity-acp", "log", "acp-server-20261212_000000-1.log"),
      `${entry.earlierLogLine}\n`,
    );
  }
  const exit = await Effect.runPromiseExit(
    Effect.scoped(
      Effect.gen(function* () {
        const login = yield* startAcpAuthentication({
          executable: process.execPath,
          argv: [fake, entry.logLine, `--gemini-dir=${geminiDir}`, "--app-data-dir=antigravity-acp"],
          env: {},
          methodId: "oauth-personal",
          timeoutMs,
          refusal: antigravitySignInRefusal,
        });
        yield* login.done;
      }),
    ),
  );
  const failure = exit._tag === "Failure" ? exit.cause.toString() : null;
  const known = [
    sourceText("error.provider.geminiSignInVerifyAccount"),
    sourceText("error.provider.geminiSignInAccountRefused"),
    sourceText("error.provider.acpSignInTimedOut"),
  ];
  const error = failure === null ? null : (known.find((text) => failure.includes(text)) ?? failure.slice(0, 300));
  return {
    name: entry.name,
    error,
    endedByRefusal: error !== null && error !== sourceText("error.provider.acpSignInTimedOut"),
  };
}

try {
  const refusalAgent = join(root, "refusal-agent.cjs");
  await writeFile(refusalAgent, REFUSAL_AGENT);
  for (const entry of REFUSAL_CASES) {
    const refused = entry.expected !== sourceText("error.provider.acpSignInTimedOut");
    const result = await signInWithRefusalLog(refusalAgent, entry, refused ? 60_000 : 3_000);
    report.refusals.push(result);
    assert.equal(result.error, entry.expected, `${entry.name}: the sign-in names the Google answer`);
  }

  const fake = join(root, "fake-agent.cjs");
  await writeFile(fake, FAKE_AGENT);
  for (const entry of CASES) {
    const error = await signIn(fake, entry.mode);
    report.cases.push({ mode: entry.mode, error, passed: error === entry.expected });
    assert.equal(error, entry.expected, `${entry.mode}: the sign-in names its stage`);
  }
  const localAgent = join(root, "local-page-agent.cjs");
  await writeFile(localAgent, LOCAL_PAGE_AGENT);
  const sameComputer = await signInThroughLocalPage("same-computer", localAgent, LOCAL_PAGE);
  report.localPage.push(sameComputer);
  assert.equal(sameComputer.error, null, "same computer: the sign-in completes through the local page");
  assert.equal(
    sameComputer.opened[0],
    `${LOCAL_PAGE}&useWebSocket=false`,
    "same computer: the local page opens first, over HTTP instead of a WebSocket",
  );
  const google = new URL(sameComputer.opened[1] ?? "about:blank");
  assert.equal(
    `${google.origin}${google.pathname}`,
    "https://accounts.google.com/o/oauth2/auth",
    "the Google page opens next",
  );
  assert.equal(google.searchParams.get("prompt"), "select_account", "the Google page keeps the account chooser");
  assert.equal(sameComputer.opened.length, 2, "same computer: no other page opens");

  const otherDeviceText = sourceText("error.provider.geminiOtherDeviceUseCode");
  const otherDevice = await signInThroughLocalPage("other-device", localAgent, LOCAL_PAGE, otherDeviceText);
  report.localPage.push(otherDevice);
  assert.equal(otherDevice.error, otherDeviceText, "other device: the sign-in names Log in with code");
  assert.deepEqual(otherDevice.opened, [], "other device: the local page does not open");

  const strangePage = await signInThroughLocalPage("other-local-page", localAgent, "http://127.0.0.1:4173/settings");
  report.localPage.push(strangePage);
  assert.deepEqual(strangePage.opened, [], "another local page does not open");
  assert.equal(
    strangePage.error,
    sourceText(
      process.platform === "linux"
        ? "error.provider.geminiBrowserUnavailable"
        : "error.provider.geminiBrowserOpenFailed",
    ),
    "another local page stops the sign-in with the browser text",
  );

  report.pageCheck = Object.fromEntries(
    [
      LOCAL_PAGE,
      "http://localhost:4173/onboarding?acpOnboarding=1",
      "http://example.com:4173/onboarding?acpOnboarding=1",
      "http://127.0.0.1/onboarding?acpOnboarding=1",
      "https://127.0.0.1:4173/onboarding?acpOnboarding=1",
      "http://127.0.0.1:4173/onboarding",
      "http://user@127.0.0.1:4173/onboarding?acpOnboarding=1",
    ].map((page) => [page, isGoogleLocalSignInPage(new URL(page))]),
  );
  assert.deepEqual(
    Object.values(report.pageCheck),
    [true, true, false, false, false, false, false],
    "only the local Gemini page passes",
  );
  report.passed = true;
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
  process.exitCode = 1;
} finally {
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
}
process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);

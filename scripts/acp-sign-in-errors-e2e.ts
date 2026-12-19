import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { AgentProviderId, ServerSummary } from "@openbot/contracts/ipc";
import { ANTIGRAVITY_CODE_SIGN_IN_CAPABILITY } from "@openbot/contracts/team-protocol/antigravity-code-sign-in-v1";
import { PROVIDERS_V4_CAPABILITY } from "@openbot/contracts/team-protocol/providers-v4";
import { PROVIDERS_V8_CAPABILITY } from "@openbot/contracts/team-protocol/providers-v8";
import { SIGN_IN_RELAY_CAPABILITY } from "@openbot/contracts/team-protocol/sign-in-relay-v1";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import { isGoogleLocalSignInPage, startAcpAuthentication } from "../src/backend/acp-sign-in";
import {
  type ProviderConnectRoute,
  providerConnectRoute,
} from "../src/renderer/src/features/provider-updates/provider-connect-route";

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

const report: {
  passed: boolean;
  cases: CaseReport[];
  localPage: LocalPageReport[];
  pageCheck: Record<string, boolean>;
  joinedRoutes: Record<string, ProviderConnectRoute>;
  error?: string;
} = { passed: false, cases: [], localPage: [], pageCheck: {}, joinedRoutes: {} };

function joinedServer(capabilities: string[]): ServerSummary {
  return {
    notificationsMuted: false,
    notificationsMutedUntil: null,
    notificationLevel: "all",
    id: "joined-e2e",
    name: "Joined server",
    kind: "remote",
    state: "online",
    apiUrl: "https://joined.example",
    remoteDesktopAvailable: false,
    logoUrl: null,
    role: "owner",
    active: true,
    compatibility: {
      localAppVersion: "0.89.0",
      hostAppVersion: "0.87.0",
      localProtocol: { minimum: 1, maximum: 1 },
      hostProtocol: { minimum: 1, maximum: 1 },
      negotiatedProtocol: 1,
      capabilities,
    },
  };
}

const RELAY_ONLY = [SIGN_IN_RELAY_CAPABILITY, PROVIDERS_V4_CAPABILITY, PROVIDERS_V8_CAPABILITY];
const RELAY_AND_GEMINI_CODE = [...RELAY_ONLY, ANTIGRAVITY_CODE_SIGN_IN_CAPABILITY];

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

try {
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

  const joinedRoute = (provider: AgentProviderId, kind: "app-server" | "web-server", capabilities: string[]) =>
    providerConnectRoute(provider, { kind, server: joinedServer(capabilities) });
  report.joinedRoutes = {
    geminiDesktop: joinedRoute("antigravity", "app-server", RELAY_AND_GEMINI_CODE),
    geminiDesktopNoCodeRoute: joinedRoute("antigravity", "app-server", RELAY_ONLY),
    geminiWeb: joinedRoute("antigravity", "web-server", RELAY_AND_GEMINI_CODE),
    chatGptDesktop: joinedRoute("codex", "app-server", RELAY_AND_GEMINI_CODE),
  };
  assert.deepEqual(
    report.joinedRoutes.geminiDesktop,
    { connect: "code", alternative: null },
    "joined desktop: Gemini Connect opens the code sign-in, not the server's local page",
  );
  assert.deepEqual(
    report.joinedRoutes.geminiDesktopNoCodeRoute,
    { connect: "relay", alternative: null },
    "joined desktop: a server with no Gemini code sign-in keeps the relay",
  );
  assert.deepEqual(
    report.joinedRoutes.geminiWeb,
    { connect: "code", alternative: "relay" },
    "web client: Gemini keeps the code sign-in first",
  );
  assert.equal(report.joinedRoutes.chatGptDesktop?.connect, "relay", "joined desktop: ChatGPT keeps the relay");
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

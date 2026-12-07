import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import { startCliCodeLogin } from "../src/backend/agent/cli-code-login";

const OUT = resolve(import.meta.dirname, "../.openbot-build/kimi-sign-in-errors-e2e");
const SIGN_IN_TIMEOUT_MS = 60_000;

const FAKE_KIMI = `
const NL = String.fromCharCode(10);
const mode = process.argv[2];
const event = (type, message, data) => process.stdout.write(JSON.stringify(data ? { type, message, data } : { type, message }) + NL);
const link = () => {
  event("info", "Please visit the following URL to finish authorization.");
  event("verification_url", "Verification URL: https://www.kimi.com/code/authorize_device?user_code=ABCD-EFGH", {
    verification_url: "https://www.kimi.com/code/authorize_device?user_code=ABCD-EFGH",
    user_code: "ABCD-EFGH",
  });
};
if (mode === "network") {
  event("error", "Login failed: Cannot connect to host auth.kimi.com:443 ssl:default [Temporary failure in name resolution]");
  process.exit(1);
}
if (mode === "no-newline") {
  process.stdout.write(JSON.stringify({ type: "error", message: "Login failed: getaddrinfo ENOTFOUND auth.kimi.com" }));
  process.exit(1);
}
if (mode === "timeout") {
  event("error", "Login failed: ");
  process.exit(1);
}
if (mode === "refused") {
  event("error", "Login failed: 403, message='Forbidden', url='https://auth.kimi.com/api/oauth/device_authorization'");
  process.exit(1);
}
if (mode === "after-link") {
  link();
  setTimeout(() => {
    event("error", "Login failed: 500, message='Internal Server Error', url='https://auth.kimi.com/api/oauth/token'");
    process.exit(1);
  }, 200);
}
if (mode === "link") link();
setInterval(() => {}, 1000);
`;

type Case = { mode: string; stage: "prompt" | "done"; expected: string; promptFlow?: "device" };

const CASES: readonly Case[] = [
  { mode: "network", stage: "prompt", expected: sourceText("error.provider.acpSignInNetwork") },
  { mode: "no-newline", stage: "prompt", expected: sourceText("error.provider.acpSignInNetwork") },
  { mode: "timeout", stage: "prompt", expected: sourceText("error.provider.codeLoginNoAnswer") },
  {
    mode: "refused",
    stage: "prompt",
    expected: sourceText("error.provider.acpSignInFailedReason", {
      reason: "403, message='Forbidden', url='https://auth.kimi.com/api/oauth/device_authorization'",
    }),
  },
  {
    mode: "after-link",
    stage: "done",
    promptFlow: "device",
    expected: sourceText("error.provider.acpSignInFailedReason", {
      reason: "500, message='Internal Server Error', url='https://auth.kimi.com/api/oauth/token'",
    }),
  },
  { mode: "silent", stage: "prompt", expected: sourceText("error.provider.codeLoginNoAnswer") },
];

interface CaseReport {
  mode: string;
  promptFlow: string | null;
  error: string | null;
  passed: boolean;
}

const root = await mkdtemp(join(tmpdir(), "openbot-kimi-sign-in-errors-e2e-"));
const report: { passed: boolean; linkShown: boolean; cases: CaseReport[]; error?: string } = {
  passed: false,
  linkShown: false,
  cases: [],
};

function failureText(cause: { toString(): string }): string {
  const failure = cause.toString();
  return CASES.map((entry) => entry.expected).find((message) => failure.includes(message)) ?? failure.slice(0, 300);
}

async function signIn(fake: string, entry: Case): Promise<CaseReport> {
  let promptFlow: string | null = null;
  const exit = await Effect.runPromiseExit(
    Effect.scoped(
      Effect.gen(function* () {
        const login = yield* startCliCodeLogin({
          flow: "device",
          executable: process.execPath,
          argv: [fake, entry.mode],
          env: {},
          timeoutMs: SIGN_IN_TIMEOUT_MS,
          jsonEvents: true,
          savedSignIn: Effect.succeed(null),
        });
        const prompt = yield* login.prompt;
        promptFlow = prompt?.flow ?? null;
        if (entry.stage === "done") yield* login.done;
      }),
    ),
  );
  const error = exit._tag === "Success" ? null : failureText(exit.cause);
  const passed = error === entry.expected && promptFlow === (entry.promptFlow ?? null);
  return { mode: entry.mode, promptFlow, error, passed };
}

async function linkStillShows(fake: string): Promise<boolean> {
  const exit = await Effect.runPromiseExit(
    Effect.scoped(
      Effect.gen(function* () {
        const login = yield* startCliCodeLogin({
          flow: "device",
          executable: process.execPath,
          argv: [fake, "link"],
          env: {},
          timeoutMs: SIGN_IN_TIMEOUT_MS,
          jsonEvents: true,
          savedSignIn: Effect.succeed(null),
        });
        return yield* login.prompt;
      }),
    ),
  );
  return (
    exit._tag === "Success" &&
    exit.value?.flow === "device" &&
    exit.value.userCode === "ABCD-EFGH" &&
    exit.value.verificationUrl === "https://www.kimi.com/code/authorize_device"
  );
}

try {
  const fake = join(root, "fake-kimi.cjs");
  await writeFile(fake, FAKE_KIMI);
  report.linkShown = await linkStillShows(fake);
  assert.ok(report.linkShown, "link: the device code and link still show");
  for (const entry of CASES) {
    const result = await signIn(fake, entry);
    report.cases.push(result);
    assert.equal(result.error, entry.expected, `${entry.mode}: the sign-in shows Kimi's reason`);
    assert.equal(result.promptFlow, entry.promptFlow ?? null, `${entry.mode}: the link shows only when Kimi gives one`);
  }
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

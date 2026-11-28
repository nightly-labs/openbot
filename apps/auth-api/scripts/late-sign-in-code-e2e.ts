import { execFile } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import { sourceText } from "@openbot/i18n/source";
import { Effect, Exit } from "effect";
import { getPlatformProxy } from "wrangler";
import { AuthService } from "../src/server/auth-service";
import { D1AuthRepository } from "../src/server/d1-auth-repository";

const run = promisify(execFile);
const ROOT = resolve(import.meta.dirname, "../../..");
const SOURCE = join(ROOT, "apps", "auth-api");
const OUT = join(ROOT, ".openbot-build", "late-sign-in-code-e2e");
const WRANGLER = join(ROOT, "node_modules", ".bin", process.platform === "win32" ? "wrangler.cmd" : "wrangler");
const MINUTE = 60_000;

interface Check {
  name: string;
  passed: boolean;
  detail?: unknown;
}

interface SentCode {
  email: string;
  code: string;
  expiresAt: number;
}

const checks: Check[] = [];
function check(name: string, passed: boolean, detail?: unknown) {
  checks.push({ name, passed, ...(detail === undefined ? {} : { detail }) });
}

const work = await mkdtemp(join(tmpdir(), "late-sign-in-code-e2e-"));
const state = join(work, "state");
const config = join(work, "wrangler.jsonc");
await writeFile(
  config,
  JSON.stringify({
    name: "late-sign-in-code-e2e",
    compatibility_date: "2026-08-18",
    compatibility_flags: ["nodejs_compat"],
    d1_databases: [
      {
        binding: "DB",
        database_name: "openbot-auth-late-code",
        database_id: "late-code-e2e",
        migrations_dir: join(SOURCE, "migrations"),
      },
    ],
  }),
);
await run(
  WRANGLER,
  ["d1", "migrations", "apply", "openbot-auth-late-code", "--local", "--persist-to", state, "-c", config],
  {
    cwd: work,
    env: { ...process.env, CI: "1", WRANGLER_SEND_METRICS: "false" },
    maxBuffer: 64 * 1024 * 1024,
  },
);
const proxy = await getPlatformProxy<{ DB: D1Database }>({
  configPath: config,
  persist: { path: join(state, "v3") },
  envFiles: [],
});

let clock = Date.UTC(2026, 10, 28, 12, 0, 0);
const sent: SentCode[] = [];
const service = new AuthService({
  repository: new D1AuthRepository(proxy.env.DB),
  delivery: { send: (message) => Effect.sync(() => void sent.push(message)) },
  now: () => clock,
});

const DEVICE = "198.51.100.10";
const OTHER_DEVICE = "203.0.113.20";
let ip = 0;
function nextIp(): string {
  ip += 1;
  return `192.0.2.${ip}`;
}

async function start(
  email: string,
  device = DEVICE,
): Promise<{ challengeId: string; code: string; expiresAt: number }> {
  const started = await Effect.runPromise(service.startEmailSignIn(email, device));
  const delivered = sent.at(-1);
  if (!delivered || delivered.email !== email) throw new Error("No code was sent.");
  return { challengeId: started.challengeId, code: delivered.code, expiresAt: started.expiresAt };
}

let lastMessage = "";
async function verify(challengeId: string, code: string): Promise<string> {
  lastMessage = "";
  const exit = await Effect.runPromiseExit(
    service.verifyEmailCode({ challengeId, code, sourceIp: nextIp(), surface: "web" }),
  );
  if (Exit.isSuccess(exit)) return "verified";
  const failure = exit.cause.reasons.find((reason) => reason._tag === "Fail");
  const error = failure && "error" in failure ? failure.error : null;
  if (error && typeof error === "object" && "message" in error) lastMessage = String(error.message);
  return error && typeof error === "object" && "code" in error ? String(error.code) : "failed";
}

async function openChallenges(email: string): Promise<number> {
  const row = await proxy.env.DB.prepare(
    "SELECT COUNT(*) AS open FROM email_login_challenges WHERE email = ? AND consumed_at IS NULL",
  )
    .bind(email)
    .first<{ open: number }>();
  return row?.open ?? -1;
}

try {
  const resend = "resend@example.test";
  const first = await start(resend);
  check("code stays valid for 60 minutes", first.expiresAt - clock === 60 * MINUTE, first.expiresAt - clock);
  clock += 2 * MINUTE;
  const second = await start(resend);
  clock += 25 * MINUTE;
  check(
    "late code from the first email works after a new code was sent",
    (await verify(second.challengeId, first.code)) === "verified",
  );
  check("sign-in uses up the earlier codes of this device", (await openChallenges(resend)) === 0);
  check(
    "newest code cannot start a second session",
    (await verify(second.challengeId, second.code)) === "invalid_sign_in_code",
  );

  const slow = "slow@example.test";
  const slowStart = await start(slow);
  clock += 35 * MINUTE;
  check(
    "own code that arrives after 35 minutes works",
    (await verify(slowStart.challengeId, slowStart.code)) === "verified",
  );

  const old = "old@example.test";
  const oldest = await start(old);
  clock += 30 * MINUTE;
  const newer = await start(old);
  clock += 31 * MINUTE;
  const expiredEarlier = await verify(newer.challengeId, oldest.code);
  check(
    "code of an expired earlier request says that it expired and keeps the newest request usable",
    expiredEarlier === "invalid_sign_in_code" && lastMessage === sourceText("error.auth.earlierCodeExpired"),
    { code: expiredEarlier, message: lastMessage },
  );
  check("newest code still works after that", (await verify(newer.challengeId, newer.code)) === "verified");

  const other = "other@example.test";
  const mine = await start("mine@example.test");
  const theirs = await start(other);
  check("code of another email is refused", (await verify(mine.challengeId, theirs.code)) === "invalid_sign_in_code");
  check("refused code leaves the other email's request open", (await openChallenges(other)) === 1);

  const seen = "seen@example.test";
  const victim = await start(seen);
  clock += 2 * MINUTE;
  const attacker = await start(seen, OTHER_DEVICE);
  check(
    "a code seen by another device does not sign it in",
    (await verify(attacker.challengeId, victim.code)) === "invalid_sign_in_code",
  );
  check("the code still works on its own device", (await verify(victim.challengeId, victim.code)) === "verified");
  check("sign-in leaves the request of another device open", (await openChallenges(seen)) === 1);

  const guess = "guess@example.test";
  const guessed = await start(guess);
  clock += 2 * MINUTE;
  const guessedNew = await start(guess);
  const wrong = "2222-2222";
  const answers: string[] = [];
  for (let attempt = 0; attempt < 5; attempt += 1) answers.push(await verify(guessedNew.challengeId, wrong));
  check(
    "wrong codes count on the request that the client sent",
    answers.slice(0, 4).every((answer) => answer === "invalid_sign_in_code") && answers[4] === "too_many_code_attempts",
    answers,
  );
  check(
    "locked request refuses a correct earlier code",
    (await verify(guessedNew.challengeId, guessed.code)) === "too_many_code_attempts",
  );
  check("earlier request keeps its own tries", (await verify(guessed.challengeId, guessed.code)) === "verified");
} finally {
  await proxy.dispose();
  await rm(work, { recursive: true, force: true });
}

const passed = checks.every((item) => item.passed);
await mkdir(OUT, { recursive: true });
await writeFile(join(OUT, "report.json"), `${JSON.stringify({ passed, checks }, null, 2)}\n`);
for (const item of checks) console.log(`${item.passed ? "PASS" : "FAIL"} ${item.name}`);
console.log(`Report: ${join(OUT, "report.json")}`);
if (!passed) process.exit(1);

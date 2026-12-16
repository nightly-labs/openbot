import { execFile } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import { Effect, Option } from "effect";
import { getPlatformProxy } from "wrangler";
import { AuthService } from "../src/server/auth-service";
import { D1AuthRepository } from "../src/server/d1-auth-repository";
import { createMailDomainCheck, type MailDomainCheck } from "../src/server/mail-domain";

const run = promisify(execFile);
const ROOT = resolve(import.meta.dirname, "../../..");
const SOURCE = join(ROOT, "apps", "auth-api");
const OUT_DIR = join(ROOT, ".openbot-build", "mail-domain-guard");
const WRANGLER = join(ROOT, "node_modules", ".bin", process.platform === "win32" ? "wrangler.cmd" : "wrangler");
const MISSING_DOMAIN = `openbot-no-such-domain-${crypto.randomUUID().slice(0, 8)}.com`;

const checks: { name: string; passed: boolean; detail?: unknown }[] = [];
const check = (name: string, passed: boolean, detail?: unknown) => {
  checks.push({ name, passed, ...(detail === undefined ? {} : { detail }) });
};

type Outcome = { accepted: true } | { accepted: false; code: string };

const outcome = <E>(effect: Effect.Effect<unknown, E>): Promise<Outcome> =>
  Effect.runPromise(
    effect.pipe(
      Effect.match({
        onSuccess: () => ({ accepted: true as const }),
        onFailure: (error) => ({
          accepted: false as const,
          code: typeof error === "object" && error !== null && "code" in error ? String(error.code) : String(error),
        }),
      }),
    ),
  );

const work = await mkdtemp(join(tmpdir(), "mail-domain-guard-e2e-"));
const state = join(work, "state");
const config = join(work, "wrangler.jsonc");
await writeFile(
  config,
  JSON.stringify({
    name: "mail-domain-guard-e2e",
    compatibility_date: "2026-08-18",
    compatibility_flags: ["nodejs_compat"],
    d1_databases: [
      {
        binding: "DB",
        database_name: "openbot-auth-mail-domain",
        database_id: "mail-domain-e2e",
        migrations_dir: join(SOURCE, "migrations"),
      },
    ],
  }),
);
await run(
  WRANGLER,
  ["d1", "migrations", "apply", "openbot-auth-mail-domain", "--local", "--persist-to", state, "-c", config],
  { cwd: work, env: { ...process.env, CI: "1", WRANGLER_SEND_METRICS: "false" }, maxBuffer: 64 * 1024 * 1024 },
);
const proxy = await getPlatformProxy<{ DB: D1Database }>({
  configPath: config,
  persist: { path: join(state, "v3") },
  envFiles: [],
});

try {
  const sent: string[] = [];
  let sourceIndex = 0;
  const nextSourceIp = () => {
    sourceIndex += 1;
    return `198.51.100.${sourceIndex}`;
  };
  const authWith = (receivesMail: MailDomainCheck) =>
    new AuthService({
      repository: new D1AuthRepository(proxy.env.DB),
      delivery: { send: (message) => Effect.sync(() => void sent.push(message.email)) },
      storeReviewSignIn: { email: `review@${MISSING_DOMAIN}`, code: "ABCD-EFGH" },
      receivesMail,
    });

  const auth = authWith(createMailDomainCheck());
  const signIn = async (email: string) => {
    const before = sent.length;
    const result = await outcome(auth.startEmailSignIn(email, nextSourceIp()));
    return { result, sent: sent.length > before };
  };

  for (const email of ["person@gmial.com", "person@hotmial.com", "person@GMAIL.CON"]) {
    const { result, sent: delivered } = await signIn(email);
    check(
      `sign-in refuses the mistyped domain of ${email}`,
      !result.accepted && result.code === "invalid_email" && !delivered,
      result,
    );
  }
  for (const email of [`person@${MISSING_DOMAIN}`, "person@example.com"]) {
    const { result, sent: delivered } = await signIn(email);
    check(
      `sign-in refuses ${email}, which cannot receive mail`,
      !result.accepted && result.code === "invalid_email" && !delivered,
      result,
    );
  }
  for (const email of ["person@gmail.com", "person@openbot.run", "person@nvidia.com"]) {
    const { result, sent: delivered } = await signIn(email);
    check(`sign-in sends the code to ${email}`, result.accepted && delivered, result);
  }
  const review = await signIn(`review@${MISSING_DOMAIN}`);
  check("store review sign-in still works on its own address", review.result.accepted && !review.sent, review.result);

  const typoInvite = await outcome(auth.admitInviteRecipient("friend@gmial.com"));
  check(
    "an invitation refuses a mistyped domain",
    !typoInvite.accepted && typoInvite.code === "invalid_email",
    typoInvite,
  );
  const goodInvite = await outcome(auth.admitInviteRecipient("friend@gmail.com"));
  check("an invitation allows a real domain", goodInvite.accepted, goodInvite);
  const transfer = await outcome(auth.enforceTeamInviteRateLimit("user-1", `owner@${MISSING_DOMAIN}`, nextSourceIp()));
  check("an owner transfer does not need a mail domain", transfer.accepted, transfer);

  const failOpen = authWith(createMailDomainCheck(() => Effect.succeed(Option.none())));
  const before = sent.length;
  const failedLookup = await outcome(failOpen.startEmailSignIn("person@unknown-mail-host.test", nextSourceIp()));
  check(
    "sign-in sends the code when the DNS lookup fails",
    failedLookup.accepted && sent.length > before,
    failedLookup,
  );

  const refusedChallenges = await proxy.env.DB.prepare(
    "SELECT COUNT(*) AS n FROM email_login_challenges WHERE email IN (?, ?, ?)",
  )
    .bind("person@gmial.com", `person@${MISSING_DOMAIN}`, "person@example.com")
    .first<{ n: number }>();
  check("a refused address stores no sign-in challenge", refusedChallenges?.n === 0, refusedChallenges);
} finally {
  await proxy.dispose();
  await rm(work, { recursive: true, force: true });
}

await mkdir(OUT_DIR, { recursive: true });
const report = { checkedAt: new Date().toISOString(), passed: checks.every((item) => item.passed), checks };
await writeFile(join(OUT_DIR, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
for (const item of checks) process.stdout.write(`${item.passed ? "pass" : "FAIL"}  ${item.name}\n`);
process.stdout.write(`Report: ${join(OUT_DIR, "report.json")}\n`);
if (!report.passed) process.exitCode = 1;

import { execFile } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import { ONE_TIME_CODE_ALPHABET } from "@openbot/contracts/validation";
import { Effect } from "effect";
import { getPlatformProxy } from "wrangler";
import { AuthService } from "../src/server/auth-service";
import { D1AuthRepository } from "../src/server/d1-auth-repository";

const run = promisify(execFile);
const ROOT = resolve(import.meta.dirname, "../../..");
const SOURCE = join(ROOT, "apps", "auth-api");
const OUT_DIR = join(ROOT, ".openbot-build", "sign-in-code-format");
const WRANGLER = join(ROOT, "node_modules", ".bin", process.platform === "win32" ? "wrangler.cmd" : "wrangler");
const CODES = 300;
const ALPHABET = `[${ONE_TIME_CODE_ALPHABET}]`;
const FORMAT = new RegExp(`^${ALPHABET}{4}-${ALPHABET}{4}$`, "u");

const checks: { name: string; passed: boolean; detail?: unknown }[] = [];
const check = (name: string, passed: boolean, detail?: unknown) => {
  checks.push({ name, passed, ...(detail === undefined ? {} : { detail }) });
};

const work = await mkdtemp(join(tmpdir(), "sign-in-code-format-e2e-"));
const state = join(work, "state");
const config = join(work, "wrangler.jsonc");
await writeFile(
  config,
  JSON.stringify({
    name: "sign-in-code-format-e2e",
    compatibility_date: "2026-08-18",
    compatibility_flags: ["nodejs_compat"],
    d1_databases: [
      {
        binding: "DB",
        database_name: "openbot-auth-codes",
        database_id: "codes-e2e",
        migrations_dir: join(SOURCE, "migrations"),
      },
    ],
  }),
);
await run(
  WRANGLER,
  ["d1", "migrations", "apply", "openbot-auth-codes", "--local", "--persist-to", state, "-c", config],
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

const codes: string[] = [];
try {
  const auth = new AuthService({
    repository: new D1AuthRepository(proxy.env.DB),
    delivery: {
      send: (message) =>
        Effect.sync(() => {
          codes.push(message.code);
        }),
    },
  });
  for (let index = 0; index < CODES; index += 1) {
    await Effect.runPromise(
      auth.startEmailSignIn(`code-${index}@example.test`, `198.51.${Math.floor(index / 250)}.${(index % 250) + 1}`),
    );
  }
} finally {
  await proxy.dispose();
  await rm(work, { recursive: true, force: true });
}

const badFormat = codes.filter((code) => !FORMAT.test(code));
const noDigit = codes.filter((code) => !/[0-9]/u.test(code));
const noLetter = codes.filter((code) => !/[A-Z]/u.test(code));
check(`${CODES} sign-in codes were sent`, codes.length === CODES, codes.length);
check("every code is 8 characters of the code alphabet as XXXX-XXXX", badFormat.length === 0, badFormat.slice(0, 5));
check("every code has at least one digit", noDigit.length === 0, noDigit.length);
check("every code has at least one letter", noLetter.length === 0, noLetter.length);
check("codes are not repeated", new Set(codes).size === codes.length, codes.length - new Set(codes).size);

await mkdir(OUT_DIR, { recursive: true });
const passed = checks.every((entry) => entry.passed);
await writeFile(join(OUT_DIR, "report.json"), `${JSON.stringify({ passed, checks }, null, 2)}\n`);
for (const entry of checks) console.log(`${entry.passed ? "ok  " : "FAIL"} ${entry.name}`);
if (!passed) process.exit(1);

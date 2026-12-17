import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { Effect } from "effect";
import { GitHubConnectorService } from "../src/main/github-connector-service";
import { type GitHubConnectorRecord, GitHubConnectorStore } from "../src/main/github-connector-store";

const OUT = resolve(import.meta.dirname, "../.openbot-build/github-multiple-accounts-e2e");
const API_URL = "http://openbot.invalid";
const FIRST_TOKEN = "ghu_first_account_e2e";
const SECOND_TOKEN = "ghu_second_account_e2e";
const FIRST_BOT = "ghs_first_installation_e2e";
const SECOND_BOT = "ghs_second_installation_e2e";

interface Check {
  name: string;
  passed: boolean;
}

const installations: Record<string, { account: string; token: string; repositories: string[] }> = {
  [FIRST_TOKEN]: { account: "octocat", token: FIRST_BOT, repositories: ["octocat/hello"] },
  [SECOND_TOKEN]: { account: "acme-org", token: SECOND_BOT, repositories: ["acme-org/api"] },
};

function record(login: string, userId: number, accessToken: string): GitHubConnectorRecord {
  return {
    accessToken,
    accessTokenExpiresAt: null,
    refreshToken: null,
    refreshTokenExpiresAt: null,
    login,
    userId,
    avatarUrl: null,
    mcpProxy: null,
  };
}

async function fakeFetch(input: string | URL | Request, init?: RequestInit): Promise<Response> {
  const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
  if (url.pathname !== "/v1/github/installation-tokens") return new Response("{}", { status: 404 });
  const authorization = new Headers(init?.headers).get("authorization") ?? "";
  const installation = installations[authorization.replace(/^Bearer /u, "")];
  if (!installation) return new Response("{}", { status: 401 });
  const expiresAt = new Date(Date.now() + 60 * 60_000).toISOString();
  return Response.json({ installations: [{ installationId: 1, ...installation, expiresAt }] });
}

const checks: Check[] = [];
function check(name: string, condition: boolean): void {
  checks.push({ name, passed: condition });
}

async function waitForFile(path: string, accept: (content: string) => boolean): Promise<string> {
  for (;;) {
    const content = await readFile(path, "utf8").catch(() => "");
    if (accept(content)) return content;
    await new Promise((done) => setImmediate(done));
  }
}

await mkdir(OUT, { recursive: true });
const root = await mkdtemp(join(tmpdir(), "openbot-github-accounts-"));
const toolDirectory = join(root, "tools");
const cipher = {
  encrypt: (value: string) => Buffer.from(value, "utf8"),
  decrypt: (value: Buffer) => value.toString("utf8"),
};
const store = new GitHubConnectorStore(join(root, "github.json"), cipher);
await Effect.runPromise(store.write([record("octocat", 1, FIRST_TOKEN), record("Acme-Dev", 2, SECOND_TOKEN)]));
const service = new GitHubConnectorService({
  app: { clientId: "Iv23e2e", slug: "openbot-e2e" },
  store,
  toolDirectory,
  apiUrl: API_URL,
  openExternal: async () => undefined,
  fetch: fakeFetch,
});

let error: string | undefined;
try {
  await Effect.runPromise(service.load());
  const status = service.status();
  check(
    "both accounts show as connected",
    status.accounts?.map((account) => `${account.login}:${account.state}`).join(",") ===
      "octocat:connected,Acme-Dev:connected",
  );
  check("first account is the shown login", status.login === "octocat");

  const own = await Effect.runPromise(service.repositoryTokens("octocat/hello"));
  check("first account repository uses first tokens", own?.user === FIRST_TOKEN && own.bot === FIRST_BOT);
  const other = await Effect.runPromise(service.repositoryTokens("acme-org/api"));
  check("second account installation uses second tokens", other?.user === SECOND_TOKEN && other.bot === SECOND_BOT);
  const sameOwner = await Effect.runPromise(service.repositoryTokens("Acme-Org/private"));
  check(
    "owner reached by second installation uses second user token",
    sameOwner?.user === SECOND_TOKEN && sameOwner.bot === null,
  );
  const ownLogin = await Effect.runPromise(service.repositoryTokens("acme-dev/notes"));
  check("second login repository uses second user token", ownLogin?.user === SECOND_TOKEN);
  const unknown = await Effect.runPromise(service.repositoryTokens("someone/else"));
  check("unknown repository uses the first account", unknown?.user === FIRST_TOKEN && unknown.bot === null);

  const tokens = await Effect.runPromise(service.accessTokens());
  check("access tokens list both accounts in order", tokens.join(",") === `${FIRST_TOKEN},${SECOND_TOKEN}`);

  const repositoriesFile = await waitForFile(join(toolDirectory, "repositories"), (content) =>
    content.includes(SECOND_BOT),
  );
  check(
    "repositories file routes both installations",
    repositoriesFile.includes(`octocat/hello\t${FIRST_BOT}`) &&
      repositoriesFile.includes(`acme-org/api\t${SECOND_BOT}`),
  );
  const ownersFile = await waitForFile(join(toolDirectory, "owners"), (content) => content.includes("acme-org"));
  check(
    "owners file routes logins and installation owners",
    ownersFile.includes(`octocat\t${FIRST_TOKEN}`) &&
      ownersFile.includes(`acme-dev\t${SECOND_TOKEN}`) &&
      ownersFile.includes(`acme-org\t${SECOND_TOKEN}`),
  );
  const hosts = await readFile(join(toolDirectory, "gh", "hosts.yml"), "utf8");
  check(
    "gh hosts file lists both users with the first as default",
    hosts.includes("user: octocat") &&
      hosts.includes("Acme-Dev") &&
      hosts.indexOf("octocat") < hosts.indexOf("Acme-Dev"),
  );

  const afterRemoval = await Effect.runPromise(service.disconnectAccount("acme-dev", false));
  check(
    "removal keeps the first account",
    afterRemoval.state === "connected" &&
      afterRemoval.accounts?.map((account) => account.login).join(",") === "octocat",
  );
  const ownersAfter = await waitForFile(join(toolDirectory, "owners"), (content) => !content.includes(SECOND_TOKEN));
  check("owners file drops the removed account", ownersAfter.includes(`octocat\t${FIRST_TOKEN}`));
  const repositoriesAfter = await waitForFile(
    join(toolDirectory, "repositories"),
    (content) => !content.includes(SECOND_BOT),
  );
  check("repositories file drops the removed installation", repositoriesAfter.includes(FIRST_BOT));
  const hostsAfter = await readFile(join(toolDirectory, "gh", "hosts.yml"), "utf8");
  check("gh hosts file drops the removed user", !hostsAfter.includes("Acme-Dev"));
  const fallback = await Effect.runPromise(service.repositoryTokens("acme-org/api"));
  check(
    "removed account repositories fall back to the first account",
    fallback?.user === FIRST_TOKEN && fallback.bot === null,
  );

  const reloaded = new GitHubConnectorStore(join(root, "github.json"), cipher);
  await Effect.runPromise(reloaded.load());
  check(
    "saved file keeps only the first account",
    reloaded
      .read()
      .map((item) => item.login)
      .join(",") === "octocat",
  );

  const damagedPath = join(root, "damaged.json");
  const damaged = new GitHubConnectorStore(damagedPath, cipher);
  await Effect.runPromise(damaged.write([record("octocat", 1, FIRST_TOKEN), record("Acme-Dev", 2, SECOND_TOKEN)]));
  const envelope = JSON.parse(await readFile(damagedPath, "utf8"));
  const otherAccounts = [{ login: "broken" }, JSON.parse(Buffer.from(envelope.accounts, "base64").toString("utf8"))[0]];
  envelope.accounts = Buffer.from(JSON.stringify(otherAccounts), "utf8").toString("base64");
  await writeFile(damagedPath, JSON.stringify(envelope));
  const damagedReload = new GitHubConnectorStore(damagedPath, cipher);
  await Effect.runPromise(damagedReload.load());
  check(
    "a bad extra account entry keeps the other accounts",
    damagedReload
      .read()
      .map((item) => item.login)
      .join(",") === "octocat,Acme-Dev",
  );
} catch (cause) {
  error = cause instanceof Error ? cause.message : String(cause);
} finally {
  await Effect.runPromise(service.dispose());
  await rm(root, { recursive: true, force: true });
}

const passed = !error && checks.every((item) => item.passed);
const report = `${JSON.stringify({ passed, checks, error }, null, 2)}\n`;
await writeFile(join(OUT, "report.json"), report);
process.stdout.write(report);
assert(passed, "github-multiple-accounts-e2e failed");

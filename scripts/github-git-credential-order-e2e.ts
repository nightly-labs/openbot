import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmod, mkdir, mkdtemp, readFile, rm, watch, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { Effect } from "effect";
import { GitHubConnectorService } from "../src/main/github-connector-service";
import { GitHubConnectorStore } from "../src/main/github-connector-store";

const OUT = resolve(import.meta.dirname, "../.openbot-build/github-git-credential-order-e2e");
const API_URL = "http://127.0.0.1:9";
const CONNECTOR_TOKEN = "connector-user-token";
const BOT_TOKEN = "bot-installation-token";
const SAVED_TOKEN = "other-account-token";
const NL = String.fromCharCode(10);

const root = await mkdtemp(join(tmpdir(), "openbot-github-credential-order-"));
const toolDirectory = join(root, "provider-state", "github");
const savedHome = join(root, "home-with-saved-sign-in");
const emptyHome = join(root, "home-without-saved-sign-in");
const savedHelper = join(root, "saved-sign-in-helper.sh");

const answers = new Map<string, unknown>([
  ["GET https://api.github.com/user/installations?per_page=100", { installations: [{ id: 1, events: [] }] }],
  [
    "GET https://api.github.com/user/installations/1/repositories?per_page=100&page=1",
    {
      total_count: 2,
      repositories: [
        { full_name: "acme/writable", private: true },
        { full_name: "acme/Read-Only", private: true },
      ],
    },
  ],
  [`POST ${API_URL}/v1/github/public-repositories`, { repositories: [] }],
  [
    `POST ${API_URL}/v1/github/installation-tokens`,
    {
      installations: [
        {
          installationId: 1,
          account: "acme",
          token: BOT_TOKEN,
          expiresAt: new Date(Date.now() + 3_600_000).toISOString(),
          repositories: ["acme/writable"],
        },
      ],
    },
  ],
]);

const requests: string[] = [];
const fakeFetch = async (url: string, init: RequestInit): Promise<Response> => {
  const key = `${init.method ?? "GET"} ${url}`;
  requests.push(key);
  const answer = answers.get(key);
  return answer === undefined
    ? new Response("{}", { status: 404 })
    : new Response(JSON.stringify(answer), { status: 200, headers: { "content-type": "application/json" } });
};

const store = new GitHubConnectorStore(join(root, "github-connector.json"), {
  encrypt: (value) => Buffer.from(value, "utf8"),
  decrypt: (value) => value.toString("utf8"),
});
const service = new GitHubConnectorService({
  app: { clientId: "Iv23test", slug: "openbotgit" },
  store,
  toolDirectory,
  apiUrl: API_URL,
  openExternal: async () => {},
  fetch: fakeFetch,
});

function fill(home: string, path: string): { username: string | null; password: string | null } {
  const environment = service.agentEnvironment({ PATH: process.env.PATH }, "count");
  const result = spawnSync("git", ["credential", "fill"], {
    cwd: root,
    env: { ...environment, PATH: process.env.PATH ?? "", HOME: home, GIT_CONFIG_NOSYSTEM: "1" },
    input: ["protocol=https", "host=github.com", `path=${path}`, "", ""].join(NL),
    encoding: "utf8",
  });
  assert.equal(result.status, 0, result.stderr);
  const lines = result.stdout.split(NL);
  const value = (key: string) => lines.find((line) => line.startsWith(`${key}=`))?.slice(key.length + 1) ?? null;
  return { username: value("username"), password: value("password") };
}

async function repositoriesFileWith(repository: string): Promise<string> {
  const path = join(toolDirectory, "repositories");
  const read = () => readFile(path, "utf8").catch(() => "");
  const listed = (content: string) => content.split(NL).some((line) => line.startsWith(`${repository}\t`));
  const events = watch(toolDirectory, { signal: AbortSignal.timeout(30_000) });
  const current = await read();
  if (listed(current)) return current;
  for await (const _event of events) {
    const content = await read();
    if (listed(content)) return content;
  }
  throw new Error(`The repositories file never listed ${repository}.`);
}

try {
  await mkdir(savedHome, { recursive: true });
  await mkdir(emptyHome, { recursive: true });
  await writeFile(
    savedHelper,
    [
      "#!/bin/sh",
      'test "$1" = get || exit 0',
      "cat >/dev/null",
      "echo username=other-account",
      `echo password=${SAVED_TOKEN}`,
      "",
    ].join(NL),
  );
  await chmod(savedHelper, 0o755);
  await writeFile(join(savedHome, ".gitconfig"), `[credential]${NL}\thelper = ${savedHelper}${NL}`);

  await Effect.runPromise(
    store.write({
      accessToken: CONNECTOR_TOKEN,
      accessTokenExpiresAt: null,
      refreshToken: null,
      refreshTokenExpiresAt: null,
      login: "connector-user",
      userId: 1,
      avatarUrl: null,
      mcpProxy: null,
    }),
  );
  await Effect.runPromise(service.load());
  await Effect.runPromise(service.repositoryTokens("acme/writable"));

  const repositoriesFile = await repositoriesFileWith("acme/read-only");
  assert.ok(!repositoriesFile.includes(CONNECTOR_TOKEN), "the repositories file must not hold the connector token");

  const cases = [
    { name: "bot token wins", home: savedHome, path: "acme/writable.git", expected: BOT_TOKEN },
    {
      name: "app repository without a bot token",
      home: savedHome,
      path: "acme/read-only.git",
      expected: CONNECTOR_TOKEN,
    },
    { name: "repository outside the app", home: savedHome, path: "other-org/private.git", expected: SAVED_TOKEN },
    { name: "no saved sign-in", home: emptyHome, path: "other-org/private.git", expected: CONNECTOR_TOKEN },
  ].map((testCase) => ({ ...testCase, actual: fill(testCase.home, testCase.path).password }));

  for (const testCase of cases) assert.equal(testCase.actual, testCase.expected, testCase.name);

  await mkdir(OUT, { recursive: true });
  await writeFile(
    join(OUT, "report.json"),
    `${JSON.stringify(
      {
        passed: true,
        cases: cases.map(({ name, path, expected, actual }) => ({ name, path, expected, actual })),
        repositoriesFile: repositoriesFile
          .split(NL)
          .filter(Boolean)
          .map((line) => line.split("\t")[0]),
        requests,
      },
      null,
      2,
    )}${NL}`,
  );
  process.stdout.write(`passed: ${join(OUT, "report.json")}${NL}`);
} finally {
  await Effect.runPromise(service.dispose()).catch(() => {});
  await rm(root, { recursive: true, force: true });
}

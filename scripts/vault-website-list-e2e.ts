import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { vaultPrimaryWebsite } from "@openbot/contracts/vault-website";
import { Effect } from "effect";
import { VaultService } from "../src/main/vault-service";
import { VaultStore } from "../src/main/vault-store";

const OUT = resolve(import.meta.dirname, "../.openbot-build/vault-website-list-e2e");
const REVERSING_CIPHER = {
  encrypt: (value: string) => Buffer.from(value, "utf8").reverse(),
  decrypt: (value: Buffer) => Buffer.from(value).reverse().toString("utf8"),
};
const LIST_PASSWORD = "e2e-list-password-8d41";
const PATH_PASSWORD = "e2e-path-password-2c7e";
const PLAIN_PASSWORD = "e2e-plain-password-91fa";
const APP_PASSWORD = "e2e-app-password-5b03";
const APP_FIRST_PASSWORD = "e2e-app-first-password-6e12";
const PATH_FIRST_PASSWORD = "e2e-path-first-password-0a9d";
const SINGLE_PASSWORD = "e2e-single-password-73c5";
const TYPED_PASSWORD = "e2e-typed-password-4f80";
const LIST_SAVE_PASSWORD = "e2e-list-save-password-1d6b";
const HEADER = "folder,favorite,type,name,notes,fields,reprompt,login_uri,login_username,login_password,login_totp";
const CSV = [
  HEADER,
  `,,login,Example,,,0,"https://example.com,androidapp://com.example.app",list-user,${LIST_PASSWORD},`,
  `,,login,Path,,,0,"https://path.example.org/a,other.example.net",path-user,${PATH_PASSWORD},`,
  `,,login,Plain,,,0,https://plain.example.io,plain-user,${PLAIN_PASSWORD},`,
  `,,login,Both,,,0,"https://first.example.dev,https://second.example.dev,androidapp://dev.example",both-user,${APP_PASSWORD},`,
  `,,login,App first,,,0,"androidapp://com.appfirst.app,https://appfirst.example.se",app-first-user,${APP_FIRST_PASSWORD},`,
  `,,login,Path first,,,0,"https://signin.example.co.uk/login,https://example.com.au",path-first-user,${PATH_FIRST_PASSWORD},`,
  `,,login,Single,,,0,https://single.example.ca,single-user,${SINGLE_PASSWORD},`,
].join("\n");
const WIDER_CSV = [
  HEADER,
  `,,login,Single wider,,,0,"https://single.example.ca,https://extra.example.fr",single-user,${SINGLE_PASSWORD},`,
].join("\n");

const steps: Array<{ step: string; result: unknown }> = [];

async function step(name: string, run: () => unknown): Promise<void> {
  try {
    steps.push({ step: name, result: (await run()) ?? "ok" });
  } catch (error) {
    steps.push({ step: name, result: { failed: error instanceof Error ? error.message : String(error) } });
    throw new Error(`${name}: ${error instanceof Error ? error.message : String(error)}`);
  }
}

const root = await mkdtemp(join(tmpdir(), "openbot-vault-website-list-"));
await mkdir(OUT, { recursive: true });
try {
  const vault = new VaultService({
    store: new VaultStore(join(root, "openbot-vault.json"), REVERSING_CIPHER),
    canPersist: () => true,
  });
  await Effect.runPromise(vault.load());
  const loginsFor = (origin: string) => Effect.runPromise(vault.logins.loginsFor(origin));
  const passwordFor = (id: string, origin: string) => Effect.runPromise(vault.logins.secretFor(id, origin, "password"));

  await step("import a Bitwarden CSV with several addresses in login_uri", async () => {
    const result = await Effect.runPromise(vault.importCsv(CSV));
    assert.equal(result.imported, 7);
    return { imported: result.imported, skipped: result.skipped };
  });

  await step("a web address before an Android app address fills on its site", async () => {
    const found = (await loginsFor("https://example.com")) ?? [];
    assert.equal(found.length, 1);
    const [login] = found;
    assert.ok(login);
    assert.equal(login.title, "example.com");
    assert.equal(login.username, "list-user");
    assert.equal(await passwordFor(login.id, "https://example.com"), LIST_PASSWORD);
    assert.equal((await loginsFor("https://www.example.com"))?.length, 1);
    return { title: login.title };
  });

  await step("each web address of a list fills on its own site", async () => {
    const first = (await loginsFor("https://first.example.dev")) ?? [];
    const second = (await loginsFor("https://second.example.dev")) ?? [];
    assert.equal(first.length, 1);
    assert.equal(second.length, 1);
    assert.equal(first[0]?.id, second[0]?.id);
    assert.equal(first[0]?.title, "first.example.dev");
    assert.equal(await passwordFor(second[0]?.id ?? "", "https://second.example.dev"), APP_PASSWORD);
    return { id: first[0]?.id };
  });

  await step("an Android app address and an unrelated site get no login", async () => {
    assert.deepEqual(await loginsFor("https://com.example.app"), []);
    assert.deepEqual(await loginsFor("https://unrelated.example.com.evil.test"), []);
    const listed = (await loginsFor("https://example.com")) ?? [];
    assert.equal(await passwordFor(listed[0]?.id ?? "", "https://unrelated.test"), null);
  });

  await step("a comma in a path does not fill another site", async () => {
    assert.deepEqual(await loginsFor("https://other.example.net"), []);
    const path = (await loginsFor("https://path.example.org")) ?? [];
    assert.equal(path.length, 1);
    assert.equal(await passwordFor(path[0]?.id ?? "", "https://other.example.net"), null);
    assert.equal(await passwordFor(path[0]?.id ?? "", "https://path.example.org"), PATH_PASSWORD);
  });

  await step("a login with one address still fills as before", async () => {
    const plain = (await loginsFor("https://plain.example.io")) ?? [];
    assert.equal(plain.length, 1);
    assert.equal(plain[0]?.title, "plain.example.io");
    assert.equal(await passwordFor(plain[0]?.id ?? "", "https://plain.example.io"), PLAIN_PASSWORD);
    assert.deepEqual(await loginsFor("http://plain.example.io"), []);
  });

  await step("a list that starts with an Android app address fills on its web address", async () => {
    const found = (await loginsFor("https://appfirst.example.se")) ?? [];
    assert.equal(found.length, 1);
    assert.equal(found[0]?.title, "appfirst.example.se");
    assert.equal(await passwordFor(found[0]?.id ?? "", "https://appfirst.example.se"), APP_FIRST_PASSWORD);
  });

  await step("an address after a first address with a path fills on its site", async () => {
    const first = (await loginsFor("https://signin.example.co.uk")) ?? [];
    const second = (await loginsFor("https://example.com.au")) ?? [];
    assert.equal(second.length, 1);
    assert.equal(first[0]?.id, second[0]?.id);
    assert.equal(second[0]?.title, "signin.example.co.uk");
    assert.equal(await passwordFor(second[0]?.id ?? "", "https://example.com.au"), PATH_FIRST_PASSWORD);
  });

  await step("importing the same CSV again adds no duplicates", async () => {
    const again = await Effect.runPromise(vault.importCsv(CSV));
    assert.equal(again.imported, 0);
    assert.equal(again.skipped, 7);
  });

  await step("a list with more addresses than a saved login is not a duplicate", async () => {
    const wider = await Effect.runPromise(vault.importCsv(WIDER_CSV));
    assert.equal(wider.imported, 1);
    const extra = (await loginsFor("https://extra.example.fr")) ?? [];
    assert.equal(extra.length, 1);
    assert.equal(await passwordFor(extra[0]?.id ?? "", "https://extra.example.fr"), SINGLE_PASSWORD);
  });

  await step("a password typed on the second address updates the list login", async () => {
    const before = (await loginsFor("https://second.example.dev")) ?? [];
    assert.equal(before.length, 1);
    const saved = await Effect.runPromise(
      vault.items.saveLogin(
        { origin: "https://second.example.dev", username: "both-user", password: TYPED_PASSWORD },
        { id: "agent-1", name: "Agent" },
      ),
    );
    assert.equal(saved.created, false);
    assert.equal(saved.changed, true);
    assert.equal(saved.id, before[0]?.id);
    const after = (await loginsFor("https://second.example.dev")) ?? [];
    assert.equal(after.length, 1);
    assert.equal(await passwordFor(after[0]?.id ?? "", "https://first.example.dev"), TYPED_PASSWORD);
    return { created: saved.created, changed: saved.changed };
  });

  await step("a saved list with an address that no login has makes a new login", async () => {
    const before = (await loginsFor("https://single.example.ca")) ?? [];
    await Effect.runPromise(
      vault.save({
        kind: "login",
        id: null,
        website: "https://single.example.ca,https://another.example.pl",
        username: "single-user",
        notes: "",
        password: LIST_SAVE_PASSWORD,
      }),
    );
    const another = (await loginsFor("https://another.example.pl")) ?? [];
    assert.equal(another.length, 1);
    assert.equal(await passwordFor(another[0]?.id ?? "", "https://another.example.pl"), LIST_SAVE_PASSWORD);
    const after = (await loginsFor("https://single.example.ca")) ?? [];
    assert.equal(after.length, before.length + 1);
    for (const login of before) assert.equal(await passwordFor(login.id, "https://single.example.ca"), SINGLE_PASSWORD);
  });

  await step("the Vault list names a list login by its first web address", async () => {
    await Effect.runPromise(
      vault.save({
        kind: "login",
        id: null,
        website: "https://legacy.example.it,androidapp://it.example.legacy",
        username: "legacy-user",
        notes: "",
        password: LIST_SAVE_PASSWORD,
      }),
    );
    const websites = vault
      .state()
      .items.flatMap((item) => (item.kind === "login" ? [item.website] : []))
      .map(vaultPrimaryWebsite);
    for (const name of [
      "https://legacy.example.it",
      "https://example.com",
      "https://appfirst.example.se",
      "https://signin.example.co.uk/login",
    ])
      assert.ok(websites.includes(name), `no login is named ${name}`);
    assert.ok(websites.includes("https://plain.example.io"));
    assert.ok(websites.includes("https://path.example.org/a,other.example.net"));
    assert.ok(!websites.some((name) => name.includes("androidapp")), "a login is named by an app address");
    return { names: websites.length };
  });

  await writeFile(join(OUT, "report.json"), `${JSON.stringify({ passed: true, steps }, null, 2)}\n`);
  process.stdout.write(`vault-website-list-e2e: ${steps.length} steps passed\n`);
} catch (error) {
  await writeFile(join(OUT, "report.json"), `${JSON.stringify({ passed: false, steps }, null, 2)}\n`);
  throw error;
} finally {
  await rm(root, { recursive: true, force: true });
}

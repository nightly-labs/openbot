import assert from "node:assert/strict";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { Effect } from "effect";
import { z } from "zod";
import { MessagingCredentialStore } from "../src/main/messaging-credential-store";

const OUT = resolve(import.meta.dirname, "../.openbot-build/messaging-unreadable-credentials-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-messaging-unreadable-"));
const path = join(root, "openbot-messaging-credentials-v1.json");

const savedKeyring = {
  encrypt: (value: string) => Buffer.from(value, "utf8").reverse(),
  decrypt: (value: Buffer) => Buffer.from(value).reverse().toString("utf8"),
};
const CHANGED = Buffer.from("new:");
const changedKeyring = {
  encrypt: (value: string) => Buffer.concat([CHANGED, savedKeyring.encrypt(value)]),
  decrypt: (value: Buffer): string => {
    if (!value.subarray(0, CHANGED.length).equals(CHANGED)) throw new Error("The keyring cannot decrypt this value.");
    return savedKeyring.decrypt(value.subarray(CHANGED.length));
  },
};

const returnedKeyring = {
  encrypt: changedKeyring.encrypt,
  decrypt: (value: Buffer): string =>
    value.subarray(0, CHANGED.length).equals(CHANGED) ? changedKeyring.decrypt(value) : savedKeyring.decrypt(value),
};

interface Step {
  name: string;
  passed: boolean;
}
const report: { steps: Step[]; passed: boolean } = { steps: [], passed: false };
const step = async (name: string, check: () => Promise<void>) => {
  await check();
  report.steps.push({ name, passed: true });
};
const envelopeSchema = z.object({ connections: z.record(z.string(), z.string()) });
const entries = () => envelopeSchema.parse(JSON.parse(readFileSync(path, "utf8"))).connections;

try {
  const before = new MessagingCredentialStore(path, savedKeyring);
  await Effect.runPromise(before.load());
  await Effect.runPromise(before.set("whatsapp-number", { storeId: "link-1", whatsappStoreKey: "a2V5LTE=" }));
  await Effect.runPromise(before.set("slack-workspace", { botToken: "xoxb-e2e-kept-token" }));
  const saved = entries();

  const store = new MessagingCredentialStore(path, changedKeyring);
  await step("a changed keyring reports the file and marks only its entries unreadable", async () => {
    assert.notEqual(await Effect.runPromise(store.load()), null);
    assert.equal(store.status("whatsapp-number"), "unreadable");
    assert.equal(store.status("slack-workspace"), "unreadable");
    assert.equal(store.status("disconnected-earlier"), "missing");
  });

  await step("a disconnect removes only its entry and keeps the other one as it is", async () => {
    await Effect.runPromise(store.clear("whatsapp-number"));
    assert.deepEqual(entries(), { "slack-workspace": saved["slack-workspace"] });
    assert.equal(store.status("whatsapp-number"), "missing");
    assert.equal(store.status("slack-workspace"), "unreadable");
  });

  await step("a disconnect of a connection that the file does not hold writes nothing", async () => {
    await Effect.runPromise(store.clear("disconnected-earlier"));
    assert.deepEqual(entries(), { "slack-workspace": saved["slack-workspace"] });
  });

  await step("the next start with the earlier keyring reads the kept entry", async () => {
    const restarted = new MessagingCredentialStore(path, savedKeyring);
    assert.equal(await Effect.runPromise(restarted.load()), null);
    assert.equal(restarted.status("whatsapp-number"), "missing");
    assert.deepEqual(restarted.get("slack-workspace"), { botToken: "xoxb-e2e-kept-token" });
  });

  await step("the last disconnect removes the file, and a new link saves again", async () => {
    await Effect.runPromise(store.clear("slack-workspace"));
    assert.equal(existsSync(path), false);
    assert.equal(store.status("slack-workspace"), "missing");
    await Effect.runPromise(store.set("whatsapp-number", { storeId: "link-2", whatsappStoreKey: "a2V5LTI=" }));
    const restarted = new MessagingCredentialStore(path, changedKeyring);
    assert.equal(await Effect.runPromise(restarted.load()), null);
    assert.equal(restarted.get("whatsapp-number")?.storeId, "link-2");
  });

  await step("a file that is not an envelope stays as it is", async () => {
    writeFileSync(path, "not an envelope");
    const damaged = new MessagingCredentialStore(path, savedKeyring);
    assert.notEqual(await Effect.runPromise(damaged.load()), null);
    assert.equal(damaged.status("any-connection"), "unreadable");
    await Effect.runPromise(damaged.clear("any-connection"));
    assert.equal(readFileSync(path, "utf8"), "not an envelope");
  });

  await step("a link made while the keyring is changed keeps the entries that it cannot read", async () => {
    rmSync(path, { force: true });
    const first = new MessagingCredentialStore(path, savedKeyring);
    await Effect.runPromise(first.load());
    await Effect.runPromise(first.set("whatsapp-number", { storeId: "link-1", whatsappStoreKey: "a2V5LTE=" }));
    await Effect.runPromise(first.set("slack-workspace", { botToken: "xoxb-e2e-kept-token" }));
    const saved = entries();
    const changed = new MessagingCredentialStore(path, changedKeyring);
    assert.notEqual(await Effect.runPromise(changed.load()), null);
    await Effect.runPromise(changed.set("telegram-chat", { botId: "7012345678", chatId: "-100123" }));
    await Effect.runPromise(changed.set("whatsapp-number", { storeId: "link-2", whatsappStoreKey: "a2V5LTI=" }));
    assert.equal(entries()["slack-workspace"], saved["slack-workspace"]);
    assert.equal(changed.status("slack-workspace"), "unreadable");
    assert.equal(changed.get("whatsapp-number")?.storeId, "link-2");
  });

  await step("an entry that the keyring cannot read stops only its own connection", async () => {
    const restarted = new MessagingCredentialStore(path, changedKeyring);
    assert.notEqual(await Effect.runPromise(restarted.load()), null);
    assert.equal(restarted.status("slack-workspace"), "unreadable");
    assert.equal(restarted.get("whatsapp-number")?.storeId, "link-2");
    assert.equal(restarted.get("telegram-chat")?.chatId, "-100123");
  });

  await step("the next start with the earlier key reads every entry", async () => {
    const restarted = new MessagingCredentialStore(path, returnedKeyring);
    assert.equal(await Effect.runPromise(restarted.load()), null);
    assert.deepEqual(restarted.get("slack-workspace"), { botToken: "xoxb-e2e-kept-token" });
    assert.equal(restarted.get("whatsapp-number")?.storeId, "link-2");
    assert.equal(restarted.get("telegram-chat")?.chatId, "-100123");
  });

  await step("a removed connection loses its unreadable entry at the next start", async () => {
    const restarted = new MessagingCredentialStore(path, changedKeyring);
    await Effect.runPromise(restarted.load());
    await Effect.runPromise(restarted.retain(new Set(["whatsapp-number", "telegram-chat"])));
    assert.deepEqual(Object.keys(entries()).sort(), ["telegram-chat", "whatsapp-number"]);
    assert.equal(restarted.status("slack-workspace"), "missing");
    const again = new MessagingCredentialStore(path, changedKeyring);
    assert.equal(await Effect.runPromise(again.load()), null);
  });

  report.passed = true;
} finally {
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
}
process.stdout.write(`Unreadable messaging credentials check passed. Report: ${join(OUT, "report.json")}\n`);

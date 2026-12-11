import assert from "node:assert/strict";
import { mkdir, mkdtemp, rename, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { AgentRoutineStore } from "../src/backend/agent-routine-store";
import { AgentStore } from "../src/backend/agent-store";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { MailboxStore } from "../src/backend/mailbox-store";
import { OpenBotDatabase } from "../src/backend/openbot-database";
import { readSetupState, startupDatabaseState, writeSetupState } from "../src/main/setup-store";

const output = resolve(import.meta.dirname, "../.openbot-build/profile-restart-e2e");
await mkdir(output, { recursive: true });
const root = await mkdtemp(join(output, "run-"));
const profile = join(root, "profile");
const setup = join(profile, "openbot-setup-v2.json");
const preferences = { preferredProvider: "opencode", preferredModel: null } as const;

async function boot<T>(
  path: string,
  expected: "present" | "empty" | "missing",
  run: (store: AgentStore, mailbox: MailboxStore, routines: AgentRoutineStore) => Promise<T>,
) {
  const database = new OpenBotDatabase(path);
  const store = new AgentStore(path, join(root, "home"), database);
  const mailbox = new MailboxStore(path, store.sharedRoot, database);
  try {
    const state = await runCauseEffect(startupDatabaseState(database.path));
    assert.equal(state, expected);
    await runCauseEffect(store.initialize());
    await runCauseEffect(mailbox.initialize());
    return await run(store, mailbox, new AgentRoutineStore(database));
  } finally {
    database.close();
  }
}

const checks: string[] = [];
let passed = false;
try {
  const original = await boot(profile, "missing", async (store, mailbox, routines) => {
    const first = await runCauseEffect(
      store.createAgent({ name: "Writer", description: "", avatarSeed: "writer", avatarHue: null }),
    );
    const second = await runCauseEffect(
      store.createAgent({ name: "Reader", description: "", avatarSeed: "reader", avatarHue: null }),
    );
    await runCauseEffect(
      mailbox.enqueue({
        sender: { kind: "agent", agentId: first.id },
        recipientAgentIds: [second.id],
        text: "Check the document.",
        idempotencyKey: "restart:check",
      }),
    );
    const routine = routines.create({
      agentId: second.id,
      name: "Daily check",
      instruction: "Check the document.",
      active: true,
      timezone: "UTC",
      schedule: { kind: "daily", time: "09:00" },
    });
    await runCauseEffect(writeSetupState(setup, preferences));
    const messages = mailbox.conversationMessages(second.id);
    assert.ok(messages.length > 0);
    return { agents: store.list(), recipient: second.id, routine, messages };
  });
  checks.push("Create a profile with two agents, a message and a routine");
  async function checkProfile(name: string, completed: boolean) {
    await boot(profile, "present", async (store, mailbox, routines) => {
      assert.equal((await runCauseEffect(readSetupState(setup))).completed, completed);
      if (!completed) await runCauseEffect(writeSetupState(setup, preferences));
      assert.deepEqual(store.list(), original.agents);
      assert.deepEqual(mailbox.conversationMessages(original.recipient), original.messages);
      assert.deepEqual(routines.get(original.recipient, original.routine.id), original.routine);
      checks.push(name);
    });
  }
  await checkProfile("Restart with saved preferences", true);
  await rename(setup, join(root, "original-setup.json"));
  await checkProfile("Repeat setup after preferences are missing", false);
  await writeFile(setup, "{");
  await checkProfile("Repeat setup after invalid preferences", false);
  await boot(join(root, "other-profile"), "missing", async (store) => {
    assert.equal(store.agentCount(), 0);
    checks.push("A different profile with the same home has no agents");
  });
  const emptyProfile = join(root, "empty-profile");
  await mkdir(emptyProfile);
  await writeFile(join(emptyProfile, "openbot.db"), "");
  await boot(emptyProfile, "empty", async (store) => {
    assert.equal(store.agentCount(), 0);
    checks.push("An empty database is distinct from a missing database");
  });
  await checkProfile("Return to the original profile", true);
  passed = true;
} finally {
  await writeFile(join(output, "report.json"), `${JSON.stringify({ passed, checks }, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
}

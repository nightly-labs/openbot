import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { isCommunityListing } from "@openbot/contracts/community-marketplace";
import { type CommunityApp, communityAppConfig, connectedCommunityApp } from "@openbot/contracts/community-mcp";
import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import { decodeMcpServerConfigs } from "@openbot/contracts/ipc";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { McpServerStore } from "../src/backend/mcp-server-store";
import { OpenBotDatabase } from "../src/backend/openbot-database";

const output = resolve(import.meta.dirname, "../.openbot-build/community-apps-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-community-apps-"));
const first: CommunityApp = {
  id: crypto.randomUUID(),
  revision: crypto.randomUUID(),
  kind: "app",
  name: "A".repeat(64),
  tagline: "Read a guide",
  version: "1.0.0",
  notes: "",
  creator: "Example author",
  verified: false,
  updatedAt: new Date().toISOString(),
  payload: { url: "https://example.com/guide" },
};
const next: CommunityApp = {
  ...first,
  revision: crypto.randomUUID(),
  version: "2.0.0",
  payload: { url: "https://docs.example.com/mcp" },
};
const checks: string[] = [];
let database = new OpenBotDatabase(root);
try {
  assert(isCommunityListing(first) && isCommunityListing(next));
  await runCauseEffect(database.initialize());
  const store = new McpServerStore(database);
  const original = store.save(communityAppConfig(first, store.list()));
  assert.equal(connectedCommunityApp(first, store.list())?.id, original.id);
  const headers = [{ key: "Authorization", value: "Bearer example-only" }];
  store.save({ ...original, headers });
  assert.equal(connectedCommunityApp(next, store.list()), undefined);
  checks.push("An address change requires another connection");

  for (let index = 2; index < INPUT_LIMITS.mcpServers; index++) {
    store.save(communityAppConfig({ ...first, payload: { url: `https://example.com/app-${index}` } }, store.list()));
  }
  const config = communityAppConfig(next, store.list());
  assert.equal(config.id, "");
  assert.equal(config.transport, "http");
  assert.equal(config.command, "");
  assert.deepEqual(config.headers, []);
  assert.deepEqual(config.env, []);
  assert.deepEqual(config.envPassthrough, []);
  const added = store.save(config);
  assert.notEqual(added.id, original.id);
  assert.notEqual(added.name, original.name);
  assert(added.name.length <= INPUT_LIMITS.mcpServerName);
  assert.equal(decodeMcpServerConfigs(store.list()).length, INPUT_LIMITS.mcpServers);
  checks.push("The longest submission name fits after all available name collisions");

  database.close();
  database = new OpenBotDatabase(root);
  await runCauseEffect(database.initialize());
  const restarted = new McpServerStore(database);
  assert.deepEqual(connectedCommunityApp(first, restarted.list())?.headers, headers);
  assert.deepEqual(connectedCommunityApp(next, restarted.list())?.headers, []);
  checks.push("The previous credentials remain only on the previous address after restart");
  restarted.remove(added.id);
  assert.equal(connectedCommunityApp(next, restarted.list()), undefined);
  assert.equal(connectedCommunityApp(first, restarted.list())?.id, original.id);
  checks.push("Removing the new connection does not remove the previous one");
  await mkdir(output, { recursive: true });
  await writeFile(join(output, "report.json"), JSON.stringify({ passed: true, checks }, null, 2));
  process.stdout.write(`PASS ${checks.length} checks. Report: ${join(output, "report.json")}\n`);
} finally {
  database.close();
  await rm(root, { recursive: true, force: true });
}

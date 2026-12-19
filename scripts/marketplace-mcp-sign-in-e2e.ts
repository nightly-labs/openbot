import assert from "node:assert/strict";
import { LOCAL_SERVER_ID, type McpServerConfig } from "@openbot/contracts/ipc";
import { isDynamicRecord } from "@openbot/contracts/runtime-values";
import { translateFor } from "@openbot/i18n";
import { connectChannelE2e, writeReport } from "./channel-e2e-support";

const name = "marketplace-mcp-sign-in-e2e";
const session = await connectChannelE2e(name);
const { page } = session;
const t = translateFor("en");
const created: string[] = [];
const steps: string[] = [];
let refuse = false;
const server = Bun.serve({
  hostname: "127.0.0.1",
  port: 0,
  async fetch(request) {
    if (request.method !== "POST") return new Response(null, { status: 404 });
    if (request.headers.get("x-api-key") !== "fixture") return new Response(null, { status: 401 });
    if (refuse) return new Response(null, { status: 500 });
    const body = await request.json();
    assert.ok(isDynamicRecord(body));
    if (body.id === undefined) return new Response(null, { status: 202 });
    const result =
      body.method === "initialize"
        ? { protocolVersion: "2025-06-18", capabilities: { tools: {} }, serverInfo: { name, version: "1" } }
        : { tools: [{ name: "ping", inputSchema: { type: "object" } }] };
    return Response.json({ jsonrpc: "2.0", id: body.id, result });
  },
});

async function addApp(suffix: string) {
  const app = `check_${server.port}_${suffix}`;
  const config: McpServerConfig = {
    id: "",
    name: app,
    transport: "http",
    enabled: true,
    command: "",
    args: [],
    env: [],
    envPassthrough: [],
    workingDirectory: "",
    url: `http://127.0.0.1:${server.port}/${suffix}`,
    headers: [{ key: "X-Api-Key", value: "fixture" }],
  };
  const id = await page.evaluate(
    async ({ config, host }) => {
      const rows = await window.openbot.agent.saveMcpServer({ config }, host);
      return rows.find((row) => row.url === config.url && row.name === config.name)?.id;
    },
    { config, host: LOCAL_SERVER_ID },
  );
  assert.ok(id);
  created.push(id);
  return app;
}

const rail = page.getByRole("navigation", { name: "Pages", exact: true });
const market = page.getByRole("region", { name: "Marketplace", exact: true });
const button = (label: string) => market.getByRole("button", { name: label, exact: true });
const signIn = (app: string) => button(t("mcp.panel.signInTo", { name: app }));
const back = () =>
  market.getByRole("navigation", { name: "Location" }).getByRole("button", { name: "Apps", exact: true }).click();
async function openApp(app: string) {
  await market.getByRole("searchbox").fill(app);
  await button(t("marketplace.open", { name: app })).click();
  await button(t("mcp.panel.testConnection")).waitFor();
}

try {
  const first = await addApp("one");
  const second = await addApp("two");
  const message = market.getByText(t("mcp.panel.noSignInNeeded", { name: first }), { exact: true });
  const test = button(t("mcp.panel.testConnection"));
  const connected = market.getByText(t("mcp.test.connected", { count: 1 }), { exact: true });
  await rail.getByRole("button", { name: "Agents", exact: true }).click();
  await rail.getByRole("button", { name: "Marketplace", exact: true }).click();
  await openApp(first);
  await signIn(first).click();
  await message.waitFor();
  assert.equal(await signIn(first).count(), 0);
  steps.push("The key works without sign-in.");
  await back();
  await openApp(second);
  await test.click();
  await connected.waitFor();
  await signIn(second).waitFor();
  await back();
  await openApp(first);
  await message.waitFor();
  assert.equal(await signIn(first).count(), 0);
  steps.push("Only the first app keeps the confirmation.");
  await test.click();
  await connected.waitFor();
  assert.ok(await message.isVisible());
  refuse = true;
  await test.click();
  await signIn(first).waitFor();
  assert.equal(await message.count(), 0);
  steps.push("A successful test keeps the confirmation and a failed test clears it.");
  refuse = false;
  await signIn(first).click();
  await message.waitFor();
  await button(t("common.edit")).click();
  await button(t("common.cancel")).waitFor();
  refuse = true;
  await test.click();
  await market.getByRole("status").and(market.locator('[data-tone="danger"]')).waitFor();
  await button(t("common.cancel")).click();
  await signIn(first).waitFor();
  assert.equal(await message.count(), 0);
  steps.push("A failed test in Edit clears the confirmation for the saved settings.");
  refuse = false;
  await signIn(first).click();
  await message.waitFor();
  await rail.getByRole("button", { name: "Agents", exact: true }).click();
  await market.waitFor({ state: "detached" });
  await rail.getByRole("button", { name: "Marketplace", exact: true }).click();
  await openApp(first);
  await signIn(first).waitFor();
  await rail.getByRole("button", { name: "Agents", exact: true }).click();
  await market.waitFor({ state: "detached" });
  steps.push("Closing Marketplace clears the confirmation.");
} finally {
  writeReport(name, { steps, passed: steps.length === 5 });
  try {
    for (const id of created)
      await page.evaluate(({ id, host }) => window.openbot.agent.removeMcpServer({ mcpServerId: id }, host), {
        id,
        host: LOCAL_SERVER_ID,
      });
  } finally {
    await server.stop(true);
    await session.close();
  }
}

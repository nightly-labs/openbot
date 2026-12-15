import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { Effect, Result } from "effect";
import { assignDelivery, pendingDeliveries } from "../../../scripts/hosting/leaseweb-pool";
import { createHostedBilling } from "../src/server/hosted-billing";
import { sqliteD1 } from "./sqlite-d1";

const db = new DatabaseSync(":memory:");
const migrations = resolve(import.meta.dirname, "../migrations");
for (const file of readdirSync(migrations).sort()) db.exec(readFileSync(join(migrations, file), "utf8"));
const owner = {
  id: "owner",
  email: "owner@example.test",
  name: null,
  avatarUrl: null,
  analyticsEnabled: null,
  chatColor: null,
};
db.prepare("INSERT INTO users(id, identity_key, email, created_at, updated_at) VALUES (?, ?, ?, 1, 1)").run(
  owner.id,
  `email:${owner.email}`,
  owner.email,
);
const database = sqliteD1(db);
const sessions: URLSearchParams[] = [];
const alerts: { content: string; allowed_mentions: { parse: string[]; roles?: string[] } }[] = [];
const scheduled: Promise<void>[] = [];
const alertUrl = "https://alerts.example/webhook";
const webhookSecret = "whsec_local_test";
let paid = false;
let cancelling = false;
const { billing, hosting } = createHostedBilling(
  {
    DB: database,
    STRIPE_SECRET_KEY: "sk_test_none",
    STRIPE_WEBHOOK_SECRET: webhookSecret,
    HOSTED_SERVERS_ENABLED: "true",
    HOSTED_SERVERS_ALLOWED_USER_IDS: owner.id,
    BOAT_API_KEY: "boat-key",
    BOAT_WEBHOOK_SECRET: "webhook-secret",
    HOSTED_SERVER_TEMPLATE: "tpl_1",
    HOSTED_POOL_ALERT_WEBHOOK_URL: alertUrl,
    REMOTE_TICKET_PRIVATE_JWK: JSON.stringify({ kty: "EC", crv: "P-256", d: "private-value-of-the-test-key" }),
  },
  {
    removeHost: () => Effect.void,
    planChanged: () => Effect.void,
    licenseChanged: () => Effect.void,
    schedule: (effect) => scheduled.push(Effect.runPromise(effect)),
    fetch: async (input, init) => {
      if (input === alertUrl) {
        alerts.push(JSON.parse(String(init.body)));
        return new Response(null, { status: 204 });
      }
      const path = new URL(input).pathname;
      const customer = { id: "cus_1", metadata: { openbot_user_id: owner.id } };
      if (path === "/v1/customers" || path === "/v1/customers/cus_1") return Response.json(customer);
      if (path === "/v1/checkout/sessions") {
        sessions.push(new URLSearchParams(String(init?.body)));
        return Response.json({
          id: `cs_${sessions.length}`,
          url: "https://checkout.stripe.com/c/pay/cs_test_example",
          status: "open",
          metadata: {},
        });
      }
      const latest = sessions.at(-1);
      assert(latest);
      const metadata = Object.fromEntries(
        [...latest].flatMap(([key, value]) => {
          const field = key.match(/^subscription_data\[metadata\]\[(\w+)\]$/u)?.[1];
          return field ? [[field, value]] : [];
        }),
      );
      if (path.endsWith("/expire"))
        return Response.json({
          id: `cs_${sessions.length}`,
          url: null,
          status: paid ? "complete" : "expired",
          subscription: paid ? "sub_1" : null,
          metadata,
        });
      if (path === "/v1/subscriptions/sub_1")
        return Response.json({
          id: "sub_1",
          customer: customer.id,
          metadata,
          status: paid ? "active" : "past_due",
          currency: "usd",
          cancel_at_period_end: cancelling,
          current_period_end: Math.floor(Date.now() / 1000) + 86400,
          items: {
            data: [
              {
                id: "si_1",
                price: {
                  id: "price_inline",
                  lookup_key: null,
                  metadata: {},
                  currency: "usd",
                  unit_amount: Number(latest.get("line_items[0][price_data][unit_amount]")),
                  recurring: { interval: "month" },
                },
              },
            ],
          },
        });
      throw new Error(path);
    },
  },
);
const returnTo = { target: "web", origin: "https://example.test" } as const;
const order = {
  name: "Checkout machine",
  plan: "custom",
  interval: "month",
  currency: "usd",
  configuration: "LON-01.24.500.usd",
  earlyStart: true,
};
for (const invalid of [
  { configuration: "LON-01.99.500.usd" },
  { currency: "eur" },
  { interval: "year" },
  { plan: "pro" },
  { configuration: "LON-01.24.501.usd" },
]) {
  const rejected = await Effect.runPromise(
    Effect.result(hosting.create(owner, { ...order, ...invalid }, crypto.randomUUID(), returnTo)),
  );
  assert(Result.isFailure(rejected));
}
assert.equal(sessions.length, 0);
const first = await Effect.runPromise(
  hosting.create(owner, { ...order, configuration: "AMS-01.24.500.usd" }, crypto.randomUUID(), returnTo),
);
assert.equal(sessions[0]?.get("line_items[0][price_data][unit_amount]"), "79500");
const next = await Effect.runPromise(hosting.create(owner, order, crypto.randomUUID(), returnTo));
const serverId = next.server.serverId;
assert.equal(serverId, first.server.serverId);
assert.equal(next.server.storageGb, 1100);
assert.equal(next.checkoutUrl, "https://checkout.stripe.com/c/pay/cs_test_example");
await Effect.runPromise(hosting.checkout(owner, serverId, { ...returnTo, target: "desktop" }));
assert.equal(sessions.length, 3);
for (const line of sessions.slice(1)) {
  assert.equal(line.get("mode"), "subscription");
  assert.equal(line.get("line_items[0][price_data][currency]"), "usd");
  assert.equal(line.get("line_items[0][price_data][unit_amount]"), "85500");
  assert.equal(line.get("line_items[0][price_data][recurring][interval]"), "month");
  assert.equal(line.get("subscription_data[metadata][openbot_configuration]"), order.configuration);
  assert(line.get("metadata[openbot_early_start_at]"));
  assert(line.get("cancel_url")?.includes("cancelled=1"));
}
const machine = (id: string, location: string, product: string, storage: number) =>
  db
    .prepare(
      "INSERT INTO operator_hosts(host_id,location,product,storage_gb,added_at,assign_token_hash,seen_at) VALUES (?,?,?,?,1,?,?)",
    )
    .run(id, location, product, storage, id, Date.now());
machine("leaseweb:1", "AMS-01", "VPS06", 1100);
machine("leaseweb:2", "LON-01", "VPS06", 600);
machine("leaseweb:3", "LON-01", "VPS03", 1100);
machine("leaseweb:4", "LON-01", "VPS06", 1100);
machine("leaseweb:5", "LON-01", "VPS06", 1100);
const execute = (sql: string) => ({ results: db.prepare(sql).all() });
assert.equal(pendingDeliveries(execute).length, 0);
assert.throws(() => assignDelivery(execute, serverId, "4", true));
const host = () =>
  db.prepare("SELECT operator_host FROM hosted_servers WHERE server_id=?").get(serverId)?.operator_host;
async function webhook(id: string, type: string, object: Record<string, string>) {
  const created = Math.floor(Date.now() / 1000);
  const event = JSON.stringify({ id, created, type, data: { object } });
  const signature = createHmac("sha256", webhookSecret).update(`${created}.${event}`).digest("hex");
  assert(billing);
  await Effect.runPromise(billing.handleWebhook(event, `t=${created},v1=${signature}`));
  await Promise.all(scheduled.splice(0));
}
await webhook("evt_pending", "customer.subscription.created", { id: "sub_1" });
assert.equal(alerts.length, 0);
const beforePayment = db
  .prepare("SELECT start_requested_at, checkout_session_id FROM hosted_servers WHERE server_id=?")
  .get(serverId);
assert.equal(beforePayment?.start_requested_at, null);
assert.equal(beforePayment?.checkout_session_id, "cs_3");
assert.equal(pendingDeliveries(execute).length, 0);
paid = true;
const session = { id: "cs_3", mode: "subscription", subscription: "sub_1", payment_status: "paid" };
await webhook("evt_checkout", "checkout.session.completed", session);
await webhook("evt_checkout", "checkout.session.completed", session);
assert.equal(alerts.length, 1);
const [alert] = alerts;
assert(alert);
assert(alert.content.startsWith("<@&885535120361140275> "));
assert.deepEqual(alert.allowed_mentions, { parse: [], roles: ["885535120361140275"] });
for (const value of [
  "custom server",
  owner.email,
  "LON-01",
  "24 vCPU",
  "120 GB RAM",
  "1100 GB NVMe",
  "$855/mo",
  serverId,
])
  assert(alert.content.includes(value), value);
assert.equal(pendingDeliveries(execute)[0]?.server_id, serverId);
const done = await Effect.runPromise(hosting.checkout(owner, serverId, returnTo));
assert.equal(done.checkoutUrl, null);
assert.equal(done.server.state, "starting");
assert.equal(done.server.deliveryPending, true);
assert.equal(done.server.configuration, order.configuration);
assert.equal(host(), null);
assert.equal(sessions.length, 3);
assert.equal(db.prepare("SELECT amount FROM billing_subscriptions WHERE server_id=?").get(serverId)?.amount, 85500);
await Effect.runPromise(hosting.tick(Date.now() + 180_000));
assert.equal(host(), null);
assert.equal(alerts.length, 1);
const scheduleDeletion = db.prepare("UPDATE hosted_servers SET deletion_scheduled_at = ? WHERE server_id = ?");
scheduleDeletion.run(Date.now() - 10_000, serverId);
assert.equal(pendingDeliveries(execute).length, 0);
scheduleDeletion.run(Date.now() + 86_400_000, serverId);
assert.equal(pendingDeliveries(execute)[0]?.server_id, serverId);
for (const id of ["1", "2", "3", "contabo:5"]) assert.throws(() => assignDelivery(execute, serverId, id, true));
assert.equal(assignDelivery(execute, serverId, "5", false), order.configuration);
assert.equal(pendingDeliveries(execute)[0]?.delivery_host, null);
assert.equal(assignDelivery(execute, serverId, "4", true), order.configuration);
assert.throws(() => assignDelivery(execute, serverId, "5", true));
db.prepare("UPDATE operator_hosts SET seen_at = NULL WHERE host_id = 'leaseweb:4'").run();
assert.equal(assignDelivery(execute, serverId, "5", true), order.configuration);
db.prepare("UPDATE operator_hosts SET seen_at = ? WHERE host_id = 'leaseweb:4'").run(Date.now());
assert.throws(() => assignDelivery(execute, serverId, "4", true));
await Effect.runPromise(hosting.tick(Date.now() + 180_000));
assert.equal(host(), "leaseweb:5");
assert.equal(pendingDeliveries(execute).length, 0);
assert.equal(alerts.length, 1);
scheduleDeletion.run(null, serverId);
const assigned = await Effect.runPromise(hosting.checkout(owner, serverId, returnTo));
assert.equal(assigned.server.deliveryPending, undefined);
assert.equal(assigned.checkoutUrl, null);
cancelling = true;
await webhook("evt_cancel", "customer.subscription.updated", { id: "sub_1" });
assert.equal(alerts.length, 2);
const cancellationAlert = alerts[1];
assert(cancellationAlert);
assert(cancellationAlert.content.includes("**Cancelled** custom server"));
assert(!cancellationAlert.content.includes("<@"));
assert.deepEqual(cancellationAlert.allowed_mentions, { parse: [] });
const output = resolve(import.meta.dirname, "../../../.openbot-build/custom-server-checkout");
await mkdir(output, { recursive: true });
await writeFile(
  join(output, "billing.json"),
  JSON.stringify(
    { configuration: order.configuration, sessions: sessions.length, amount: 85500, host: host(), alerts },
    null,
    2,
  ),
);
db.close();

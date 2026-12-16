import assert from "node:assert/strict";
import { AGENT_MEMORY_CONTEXT_BUDGET_BYTES } from "@openbot/contracts/agent-memory-context";
import type { CrmChange, McpServerConfig } from "@openbot/contracts/ipc";
import { AgentMemoryStore } from "../src/backend/agent-memory-store";
import type { AgentStore } from "../src/backend/agent-store";
import { BrowserProfileStore } from "../src/backend/browser-profiles/browser-profile-store";
import { type BrowserProxyRow, BrowserProxyStore } from "../src/backend/browser-profiles/browser-proxy-store";
import { CrmAgentView } from "../src/backend/crm/crm-agent-view";
import { CrmSourceStore, type SourcePayment, type SourcePlan } from "../src/backend/crm/crm-source-store";
import { CrmStore, encodeCrmCursor } from "../src/backend/crm/crm-store";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { McpServerStore } from "../src/backend/mcp-server-store";
import type { OpenBotDatabase } from "../src/backend/openbot-database";

function browser(database: OpenBotDatabase) {
  const profiles = new BrowserProfileStore(database);
  const proxies = new BrowserProxyStore(database);
  const profile = profiles.create("Home", 30);
  profiles.rename(profile.id, "Work");
  profiles.setHue(profile.id, 100);
  assert.equal(profiles.get(profile.id)?.name, "Work");
  assert.equal(profiles.list().find((entry) => entry.id === profile.id)?.hue, 100);
  const address: BrowserProxyRow = {
    scheme: "http",
    host: "proxy.example.invalid",
    port: 8080,
    username: null,
    password: null,
  };
  const proxy = proxies.create(address);
  proxies.update(proxy, { ...address, scheme: "https", port: 443 });
  assert.equal(proxies.get(proxy)?.kind, "address");
  assert.equal(proxies.password(proxy), null);
  const computer = proxies.ensureComputer("member");
  assert.equal(proxies.ensureComputer("member").id, computer.id);
  assert.ok(proxies.list().some((item) => item.id === computer.id));
  proxies.assign(profile.id, proxy);
  assert.equal(proxies.assignments().get(profile.id), proxy);
  proxies.assign(profile.id, computer.id);
  assert.equal(proxies.proxyOfProfile(profile.id), computer.id);
  proxies.assign(profile.id, null);
  assert.equal(proxies.proxyOfProfile(profile.id), undefined);
  proxies.delete(proxy);
  proxies.delete(computer.id);
  profiles.delete(profile.id);
  assert.equal(profiles.get(profile.id), undefined);
}

function servers(database: OpenBotDatabase) {
  const apps = new McpServerStore(database);
  const config: McpServerConfig = {
    id: "",
    name: "linear",
    command: "npx",
    enabled: true,
    transport: "stdio",
    args: ["-y", "mcp-remote@latest", "https://mcp.linear.app/sse"],
    workingDirectory: "",
    env: [],
    envPassthrough: [],
    headers: [],
    url: "",
  };
  const bridge = apps.save(config);
  const pinned = apps.save({ ...config, name: "apple-apps", args: ["-y", "mcp-icloud@2.1.3"] });
  apps.setEnabled(bridge.id, false);
  assert.ok(!apps.listEnabled().some((server) => server.id === bridge.id));
  apps.setEnabled(bridge.id, true);
  apps.migrateCatalogRows();
  const upgraded = apps.get(bridge.id);
  assert.ok(upgraded);
  assert.equal(upgraded.transport, "http");
  apps.save({ ...upgraded, name: "work" });
  assert.equal(apps.get(bridge.id)?.name, "work");
  apps.remove(pinned.id);
  apps.remove(bridge.id);
  assert.equal(apps.get(bridge.id), null);
}

function memories(database: OpenBotDatabase, agentId: string, copyId: string) {
  const memory = new AgentMemoryStore(database);
  const manual = memory.createManual(agentId, "Office");
  const automatic = memory.saveAutomatic({ agentId, text: "Contacts", sourceTurnId: "turn", site: "example.invalid" });
  assert.ok(automatic);
  const selection = memory.getSelection(agentId, manual.id);
  assert.ok(selection);
  assert.equal(memory.getSelection(copyId, manual.id), null);
  memory.setInclusions(
    agentId,
    [{ memoryId: manual.id, inclusion: "essential", expectedRevision: selection.revision }],
    "user",
  );
  assert.equal(memory.updateManual(agentId, manual.id, "Office hours").id, manual.id);
  const duplicate = memory.createManual(agentId, "Availability");
  assert.equal(memory.updateManual(agentId, duplicate.id, "Office hours").id, manual.id);
  assert.equal(memory.get(agentId, duplicate.id), null);
  assert.equal(memory.forHost(agentId, "www.example.invalid")[0]?.id, automatic.id);
  assert.equal(memory.duplicate(agentId, copyId).length, 2);
  assert.equal(memory.clear(copyId), 2);
  memory.initializeSelection(agentId);
  assert.ok(memory.delete(agentId, automatic.id, automatic.updatedAt));
  for (let i = 1; i < 250; i++) memory.createManual(agentId, `Record ${i}`);
  const changes = memory
    .listSelections(agentId)
    .slice(0, 25)
    .map(({ memoryId, revision }) => ({
      memoryId,
      expectedRevision: revision,
      inclusion: "searchable" as const,
    }));
  const state = memory.setInclusions(agentId, changes, "user");
  assert.equal(state.selections.length, 250);
  const ids = new Set<string>();
  let page = memory.listPage(agentId);
  for (;;) {
    for (const entry of page.memories) {
      assert.equal(entry.agentId, agentId);
      assert.ok(!ids.has(entry.id));
      ids.add(entry.id);
    }
    if (!page.hasMore) break;
    assert.ok(page.nextCursor);
    page = memory.listPage(agentId, page.nextCursor);
  }
  assert.equal(ids.size, 250);
  assert.equal(memory.search(agentId, "Office").memories[0]?.id, manual.id);
  assert.equal(memory.search(agentId, "Record", 10).memories.length, 10);
  assert.equal(memory.clear(agentId), 250);
  for (let i = 0; i < 24; i++) memory.createManual(agentId, `${i} ${"船".repeat(150)}`);
  const first = memory.listPage(agentId);
  assert(first.nextCursor && first.hasMore && first.memories.length < 24);
  assert(Buffer.byteLength(JSON.stringify(first)) <= AGENT_MEMORY_CONTEXT_BUDGET_BYTES);
  const next = memory.listPage(agentId, first.nextCursor);
  assert(next.memories.length);
  assert(
    Buffer.byteLength(JSON.stringify({ ...first, memories: [...first.memories, next.memories[0]] })) >
      AGENT_MEMORY_CONTEXT_BUDGET_BYTES,
  );
}

const at = "2026-06-15T12:00:00.000Z";
const dueOn = "2026-06-01";

function crmSource(crm: CrmStore, customerId: string) {
  const sources = new CrmSourceStore(crm);
  const source = sources.insert({ kind: "stripe", accountLabel: "Example", keyHint: "demo", testMode: true });
  const skipped = { currency: 0, interval: 0, limit: 0 };
  const customer = {
    ref: "stripe:one",
    externalId: "one",
    name: "First",
    email: "one@example.invalid",
    currency: "USD",
    phone: "",
  };
  const another = { ...customer, name: "Second", email: "two@example.invalid", ref: "stripe:two", externalId: "two" };
  const plan: SourcePlan = {
    ref: "stripe:plan",
    customer,
    name: "Standard",
    currency: "USD",
    amountMinor: 100,
    every: "month",
    startsOn: dueOn,
    endsOn: null,
  };
  const payment: SourcePayment = {
    ref: "stripe:payment",
    customer,
    planRef: null,
    label: "Fee",
    currency: "USD",
    amountMinor: 100,
    dueOn,
    paidAt: null,
    removed: false,
  };
  const sync = (entry: SourcePlan, charge: SourcePayment) =>
    sources.apply(source.id, { customers: [customer, another], plans: [entry], payments: [charge] }, skipped);
  assert.ok(sync(plan, payment).changed);
  assert.equal(crm.customer(customerId).source, "stripe");
  assert.equal(sources.openRefs(source.id).length, 2);
  const changed: SourcePlan = {
    ...plan,
    startsOn: "2026-06-02",
    every: "year",
    endsOn: "2026-06-30",
    amountMinor: 200,
    name: "Annual",
  };
  sync(changed, {
    ...payment,
    planRef: plan.ref,
    label: "Subscription",
    amountMinor: 200,
    dueOn: "2026-06-02",
    paidAt: at,
  });
  sync(plan, payment);
  sync(plan, { ...payment, removed: true });
  assert.ok(sources.setState(source.id, { state: "error", errorCode: "network" }));
  assert.ok(sources.setState(source.id, { state: "ok", syncedAt: at, skipped }));
  assert.equal(crm.overview().sources[0]?.state, "ok");
  sources.delete(source.id);
  assert.equal(crm.overview().sources.length, 0);
}

function customers(database: OpenBotDatabase, agentId: string) {
  const crm = new CrmStore({ database, now: () => new Date(at) });
  const agent = new CrmAgentView(crm);
  const apply = (change: CrmChange) => {
    const { result } = crm.apply(change, { kind: "person", id: null, name: null });
    assert.ok(result.ok);
    return result.id;
  };
  const tagId = apply({ kind: "tag-create", label: "Trial" });
  const statusId = apply({ kind: "status-create", label: "Review" });
  assert.ok(tagId && statusId);
  apply({ kind: "status-rename", statusId, label: "Pending" });
  const customerId = apply({ kind: "customer-create", customer: { name: "First", currency: "EUR", tagIds: [tagId] } });
  assert.ok(customerId);
  apply({
    kind: "customer-update",
    customerId,
    baseRevision: crm.customerRecord(customerId).revision,
    patch: { contactEmail: "one@example.invalid", ownerAgentId: agentId, method: "cash", statusId, currency: "USD" },
  });
  apply({ kind: "customer-tags", customerId, tagIds: [] });
  apply({ kind: "customer-tags", customerId, tagIds: [tagId] });
  assert.equal(crm.customersByIds([customerId])[0]?.currency, "USD");
  const planId = apply({
    kind: "plan-create",
    plan: { customerId, amountMinor: 100, name: "Standard", every: "month", startsOn: dueOn },
  });
  assert.ok(planId);
  apply({ kind: "plan-update", planId, patch: { amountMinor: 120, name: "Quarterly", every: "quarter" } });
  const charge = crm.payments({ customerId, state: "open" }).payments[0];
  assert.ok(charge);
  assert.equal(charge.amountMinor, 120);
  apply({ kind: "payment-paid", paymentIds: [charge.id], paidAt: at });
  assert.equal(crm.payments({ state: "paid" }).payments[0]?.id, charge.id);
  apply({ kind: "payment-paid", paymentIds: [charge.id], paidAt: null });
  const paymentId = apply({
    kind: "payment-create",
    payment: { customerId, amountMinor: 100, label: "Delivery", dueOn },
  });
  assert.ok(paymentId);
  apply({
    kind: "payment-update",
    paymentId,
    patch: { amountMinor: 200, method: "stripe", label: "Transport", dueOn: "2026-06-10" },
  });
  apply({
    kind: "payment-split",
    paymentId,
    parts: [
      { amountMinor: 150, dueOn },
      { amountMinor: 50, dueOn: "2026-06-10" },
    ],
  });
  assert.equal(crm.payment(paymentId).amountMinor, 150);
  for (const state of ["open", "paid"] as const) {
    for (const filter of [{}, { customerId }]) {
      crm.payments({ state, ...filter });
      crm.payments({ state, ...filter, after: encodeCrmCursor([dueOn, charge.number]) });
    }
  }
  apply({ kind: "agent-access", agentIds: [agentId] });
  apply({ kind: "private-fields", fields: ["contactEmail"] });
  assert.equal(agent.customer(agentId, customerId).contactEmail, "hidden");
  agent.find(agentId, { query: "First", status: "Pending", tag: "Trial", payment: "late" });
  agent.find(agentId, { query: "#1", cursor: "0", payment: "paid-up" });
  agent.find(agentId, { payment: "open" });
  agent.find(agentId, {});
  agent.payments(agentId, { state: "late", customerId });
  agent.payments(agentId, { state: "open", cursor: encodeCrmCursor([dueOn, charge.number]) });
  apply({ kind: "private-fields", fields: ["dates"] });
  agent.customer(agentId, customerId);
  agent.payments(agentId, { state: "open", cursor: encodeCrmCursor(["", charge.number]) });
  for (const approve of [false, true]) {
    const proposalId = agent.propose(agentId, {
      change: { kind: "customer-update", customerId, patch: { notes: "Approved" } },
      reason: "Review",
      threadId: null,
    });
    assert.ok(crm.overview().proposals.some((entry) => entry.id === proposalId));
    apply({ kind: "proposal-decide", proposalId, approve });
    assert.equal(crm.customer(customerId).notes, approve ? "Approved" : "");
  }
  apply({ kind: "agent-access", agentIds: [] });
  assert.equal(crm.hasAgentAccess(agentId), false);
  apply({ kind: "private-fields", fields: [] });
  apply({ kind: "payment-delete", paymentId });
  apply({ kind: "plan-end", planId, endsOn: "2026-07-01" });
  apply({ kind: "plan-delete", planId });
  apply({ kind: "status-delete", statusId, replaceWith: "lead" });
  apply({ kind: "tag-delete", tagId });
  const last = crm.activity({ customerId }).activity.at(-1);
  assert.ok(last);
  crm.activity({ customerId, after: encodeCrmCursor([last.createdAt, last.id]) });
  crmSource(crm, customerId);
  apply({ kind: "customer-delete", customerId });
  assert.ok(!crm.customers({}).customers.some((entry) => entry.id === customerId));
}

export async function settings(_root: string, database: OpenBotDatabase, store: AgentStore) {
  const create = (name: string) =>
    runCauseEffect(store.createAgent({ name, avatarSeed: name, avatarHue: null, description: "Storage" }));
  const agent = await create("records");
  const copy = await create("copy");
  browser(database);
  servers(database);
  memories(database, agent.id, copy.id);
  customers(database, agent.id);
}

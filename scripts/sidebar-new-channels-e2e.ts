import assert from "node:assert/strict";
import { translateFor } from "@openbot/i18n";
import { ChannelClient, connectChannelE2e, writeReport } from "./channel-e2e-support";

const session = await connectChannelE2e("sidebar-new-channels-e2e");
const { page } = session;
const client = new ChannelClient(page);
const t = translateFor("en");
const group = page.getByRole("region", { name: t("sidebar.section.unassigned"), exact: true });
const header = group.locator(":scope > header").getByRole("button");
const report: Record<string, string> = {};
const notice = (count: number) =>
  group.locator(":scope > header").getByRole("button", { name: t("sidebar.section.newChannels", { count }) });
let initial: string | null = null;
page.setDefaultTimeout(30_000);

try {
  const members = (await client.agents()).slice(0, 5).map((agent) => agent.id);
  assert.ok(members.length >= 2 && members[0], "This check needs two agents and an Unassigned group.");
  initial = await header.getAttribute("aria-expanded");
  if (initial === "true") await header.click();
  const total = header.locator(".sidebar-section-count");
  await total.waitFor();
  report.before = await header.ariaSnapshot();
  assert.doesNotMatch(report.before, /new channel/);
  const name = `Sidebar ${crypto.randomUUID().slice(0, 8)}`;
  const first = await client.create(name, members, members[0]);
  await notice(1).waitFor();
  await header.click();
  await group.getByRole("button", { name }).waitFor();
  await header.click();
  await notice(1).waitFor({ state: "detached" });
  report.beforeReplacement = await header.ariaSnapshot();
  const count = await total.innerText();
  await client.command({ type: "archive", channelId: first.id, operationId: crypto.randomUUID() });
  await client.create(name, members, members[0]);
  await notice(1).waitFor();
  assert.equal(await total.innerText(), count);
  report.sameCount = await header.ariaSnapshot();
  await page.reload({ waitUntil: "domcontentloaded" });
  await notice(1).waitFor();
  report.reloaded = await header.ariaSnapshot();
  await client.command({ type: "restore", channelId: first.id, operationId: crypto.randomUUID() });
  await group.locator(".channel-row").filter({ hasText: name }).nth(1).waitFor({ state: "attached" });
  assert.equal(await notice(1).count(), 1);
  const other = await client.create(`${name} next`, members, members[0]);
  await notice(2).waitFor();
  report.multiple = await header.ariaSnapshot();
  await client.command({ type: "archive", channelId: other.id, operationId: crypto.randomUUID() });
  await notice(1).waitFor();
  await header.click();
  await header.click();
  await notice(1).waitFor({ state: "detached" });
  report.reclosed = await header.ariaSnapshot();
  process.stdout.write(`${writeReport("sidebar-new-channels-e2e", report)}\n`);
} finally {
  try {
    await client.cleanup();
    if (initial && (await header.getAttribute("aria-expanded")) !== initial) await header.click();
  } finally {
    await session.close();
  }
}

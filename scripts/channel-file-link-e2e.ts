import assert from "node:assert/strict";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { workspaceAccessEnforced } from "@openbot/contracts/ipc";
import { translateFor } from "@openbot/i18n";
import { ChannelClient, connectChannelE2e, WAIT_MS, waitFor, writeReport } from "./channel-e2e-support";

const OUT = resolve(import.meta.dirname, "../.openbot-build/channel-file-link-e2e");
const UI_WAIT_MS = 15_000;
const english = translateFor("en");

interface Report {
  channelId?: string;
  shared?: { linkShown: boolean; opened: boolean; workspaceLinksInFile: number };
  workspace?: { linkInOwnMessage: number; linkInAgentReply: boolean; opened: boolean };
  quote?: { absolutePath: boolean; reopened: boolean };
  plainText?: {
    links: Record<keyof typeof plainNames | "folder" | "missing", number>;
    cutNameLinks: number;
    folderEntries: number;
    openedFromFolder: boolean;
    openedSpacedName: boolean;
    missingOpensFolder: boolean;
  };
  outside?: { opened: boolean } | { skipped: "workspace access" };
  directChat?: { sharedOpened: boolean; workspaceOpened: boolean; workspaceLinksInSharedFile: number };
  agentReplies?: string[] | undefined;
  taskStates?: string[] | undefined;
  pageErrors: string[];
  screenshots: string[];
  passed: boolean;
}

const report: Report = { pageErrors: [], screenshots: [], passed: false };
const session = await connectChannelE2e("channel-file-link-e2e");
const { page } = session;
page.on("pageerror", (error) => report.pageErrors.push(error.stack ?? error.message));
const client = new ChannelClient(page);
const id = crypto.randomUUID().slice(0, 8);
const name = `E2E files ${id.slice(0, 4)}`;
const sharedName = `e2e-channel-shared-${id}.md`;
const sharedText = `Shared spec ${id}`;
const workspaceName = `e2e-channel-workspace-${id}.md`;
const workspaceText = `Workspace spec ${id}`;
const outsideName = `e2e-channel-outside-${id}.md`;
const outsideText = `Outside spec ${id}`;
const outsideFile = join(OUT, `outside-${id}`, outsideName);
const sharedFile = join(homedir(), "OpenBot", "Shared", sharedName);
const plainFolderName = `e2e-channel-folder-${id}`;
const plainFolder = join(homedir(), "OpenBot", "Shared", plainFolderName);
const plainNames = {
  whole: `e2e-plain-${id}.ai`,
  parenFirst: `(copy) e2e-plain-${id}.ai`,
  spaced: `e2e-cut-${id} (final).ai`,
};
const plainMissingName = `e2e-missing-${id}.ai`;
let workspaceFile: string | null = null;
mkdirSync(OUT, { recursive: true });

const literal = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const conversation = () => page.getByRole("main", { name: english("conversation.view.label") });
const panel = () => page.getByRole("complementary", { name: english("preview.panel.label"), exact: true });
const sharedLink = () =>
  conversation().getByRole("button", { name: english("chat.file.openShared", { name: sharedName }), exact: true });
const workspaceLink = () =>
  conversation().getByRole("button", {
    name: english("chat.file.openWorkspace", { name: workspaceName }),
    exact: true,
  });

const panelWorkspaceLink = () =>
  panel().getByRole("button", { name: english("chat.file.openWorkspace", { name: workspaceName }), exact: true });

async function shot(label: string): Promise<void> {
  const path = resolve(OUT, `${label}.png`);
  await page.screenshot({ path });
  report.screenshots.push(path);
}

try {
  const [agent] = await client.agents();
  assert.ok(agent, "This check needs one visible agent.");
  mkdirSync(join(homedir(), "OpenBot", "Shared"), { recursive: true });
  writeFileSync(sharedFile, `# ${sharedText}\n\n[inner spec](${workspaceName})\n`);
  workspaceFile = join(agent.workspacePath, workspaceName);
  writeFileSync(workspaceFile, `# ${workspaceText}\n`);

  const channel = await client.create(name, [agent.id], agent.id);
  report.channelId = channel.id;
  await page
    .getByRole("navigation", { name: english("sidebar.nav.label") })
    .getByRole("button", { name: new RegExp(`^${literal(name)}[,.]`) })
    .first()
    .click();
  await conversation().getByRole("heading", { level: 1, name, exact: true }).waitFor({ timeout: UI_WAIT_MS });

  await client.send(
    channel.id,
    [
      "Reply with exactly the next line and nothing else. Do not use tools.",
      `[workspace spec](${workspaceName})`,
      "",
      `The shared spec: [shared spec](~/OpenBot/Shared/${sharedName})`,
    ].join("\n"),
    agent.id,
  );

  await sharedLink().first().waitFor({ timeout: UI_WAIT_MS });
  const linkInOwnMessage = await workspaceLink().count();
  await sharedLink().first().click();
  await panel().getByText(sharedText).waitFor({ timeout: UI_WAIT_MS });
  const workspaceLinksInSharedFile = await panelWorkspaceLink().count();
  report.shared = { linkShown: true, opened: true, workspaceLinksInFile: workspaceLinksInSharedFile };
  await shot("shared-preview");

  await workspaceLink().first().waitFor({ timeout: WAIT_MS });
  await workspaceLink().first().click();
  await panel().getByText(workspaceText).waitFor({ timeout: UI_WAIT_MS });
  report.workspace = { linkInOwnMessage, linkInAgentReply: true, opened: true };
  await shot("workspace-preview");

  await panel().getByText(workspaceText).selectText();
  await page.keyboard.press("Shift");
  await page.getByRole("button", { name: english("chat.selection.quote"), exact: true }).click();
  await conversation()
    .getByRole("button", { name: english("composer.send.message"), exact: true })
    .click();
  const quoteId = await waitFor(
    page,
    "the sent quote",
    async () =>
      (await client.read(channel.id)).messages
        .filter((entry) => entry.author.kind === "member")
        .map((entry) => /\(quote(?:\+uri)?:([^)]*)\)/u.exec(entry.message.text)?.[1])
        .find((quote) => quote !== undefined),
    (quote) => quote !== undefined,
    UI_WAIT_MS,
  );
  await conversation()
    .getByRole("button", { name: english("conversation.sidePanel.close"), exact: true })
    .first()
    .click();
  await panel().getByText(workspaceText).waitFor({ state: "hidden", timeout: UI_WAIT_MS });
  await conversation()
    .getByRole("button", { name: english("chat.reference.open.quote", { name: workspaceText }), exact: true })
    .click();
  await panel().getByText(workspaceText).waitFor({ timeout: UI_WAIT_MS });
  report.quote = {
    absolutePath: decodeURIComponent(quoteId ?? "").includes(workspaceFile),
    reopened: true,
  };
  await shot("quote-reopened");

  if (workspaceAccessEnforced(agent)) {
    report.outside = { skipped: "workspace access" };
  } else {
    mkdirSync(join(OUT, `outside-${id}`), { recursive: true });
    writeFileSync(outsideFile, `# ${outsideText}\n`);
    await client.send(
      channel.id,
      [
        `Read the file ${outsideFile} with one tool call. Then reply with exactly the next line and nothing else.`,
        `[outside spec](${outsideName})`,
      ].join("\n"),
      agent.id,
    );
    const outsideLink = () =>
      conversation().getByRole("button", {
        name: english("chat.file.openWorkspace", { name: outsideName }),
        exact: true,
      });
    await outsideLink().first().waitFor({ timeout: WAIT_MS });
    await outsideLink().first().click();
    await panel().getByText(outsideText).waitFor({ timeout: UI_WAIT_MS });
    report.outside = { opened: true };
    await shot("outside-preview");
  }

  await page
    .getByRole("navigation", { name: english("sidebar.nav.label") })
    .getByRole("button", { name: new RegExp(`^${literal(agent.name)},`) })
    .first()
    .click();
  await client.sendToAgent(
    agent.id,
    `Reply with the single word ready. Do not use tools. [workspace spec](${workspaceName}) [shared spec](~/OpenBot/Shared/${sharedName})`,
  );
  await workspaceLink().last().click({ timeout: UI_WAIT_MS });
  await panel().getByText(workspaceText).waitFor({ timeout: UI_WAIT_MS });
  await sharedLink().last().click({ timeout: UI_WAIT_MS });
  await panel().getByText(sharedText).waitFor({ timeout: UI_WAIT_MS });
  report.directChat = {
    sharedOpened: true,
    workspaceOpened: true,
    workspaceLinksInSharedFile: await panelWorkspaceLink().count(),
  };
  await shot("direct-chat-preview");

  await page
    .getByRole("navigation", { name: english("sidebar.nav.label") })
    .getByRole("button", { name: new RegExp(`^${literal(name)}[,.]`) })
    .first()
    .click();
  await conversation().getByRole("heading", { level: 1, name, exact: true }).waitFor({ timeout: UI_WAIT_MS });
  mkdirSync(plainFolder, { recursive: true });
  for (const plainName of Object.values(plainNames)) writeFileSync(join(plainFolder, plainName), "");
  await client.send(
    channel.id,
    [
      `Saved in ~/OpenBot/Shared/${plainFolderName}/`,
      ...Object.values(plainNames).map((plainName) => `- ~/OpenBot/Shared/${plainFolderName}/${plainName}`),
      `- ~/OpenBot/Shared/${plainFolderName}/${plainMissingName}`,
    ].join("\n"),
    null,
  );
  const plainLink = (linkName: string) =>
    conversation().getByRole("button", { name: english("chat.file.openShared", { name: linkName }), exact: true });
  await plainLink(plainNames.whole).first().waitFor({ timeout: UI_WAIT_MS });
  const links = {
    whole: await plainLink(plainNames.whole).count(),
    parenFirst: await plainLink(plainNames.parenFirst).count(),
    spaced: await plainLink(plainNames.spaced).count(),
    folder: await plainLink(plainFolderName).count(),
    missing: await plainLink(plainMissingName).count(),
  };
  const cutNameLinks = await plainLink(`e2e-cut-${id}`).count();
  await shot("plain-text-paths");
  const folderList = () => panel().getByRole("list", { name: plainFolderName, exact: true });
  const openTab = (tabName: string) => page.getByRole("tab", { name: tabName, exact: true, selected: true });
  await plainLink(plainFolderName).first().click();
  await folderList().waitFor({ timeout: UI_WAIT_MS });
  const folderEntries = await folderList().getByRole("listitem").count();
  await shot("plain-text-folder");
  await folderList().getByRole("button", { name: plainNames.parenFirst }).click();
  await openTab(plainNames.parenFirst).waitFor({ timeout: UI_WAIT_MS });
  await plainLink(plainNames.spaced).first().click();
  await openTab(plainNames.spaced).waitFor({ timeout: UI_WAIT_MS });
  await plainLink(plainMissingName).first().click();
  await folderList().waitFor({ timeout: UI_WAIT_MS });
  report.plainText = {
    links,
    cutNameLinks,
    folderEntries,
    openedFromFolder: true,
    openedSpacedName: true,
    missingOpensFolder: true,
  };

  assert.equal(linkInOwnMessage, 0, "A person's message in a channel must not link a workspace path.");
  assert.equal(workspaceLinksInSharedFile, 0, "A shared file in a channel must not link a workspace path.");
  assert.equal(report.directChat?.workspaceLinksInSharedFile, 1, "A shared file in a direct chat links it.");
  assert.equal(report.quote?.absolutePath, true, "A channel quote of a workspace file must name its absolute path.");
  for (const [kind, count] of Object.entries(report.plainText?.links ?? {}))
    assert.ok(count >= 1, `A plain-text shared path links its whole name: ${kind}.`);
  assert.equal(report.plainText?.cutNameLinks, 0, "A plain-text shared path must not link half a file name.");
  assert.equal(report.plainText?.folderEntries, Object.keys(plainNames).length, "The folder link lists its files.");
  assert.deepEqual(report.pageErrors, []);
  report.passed = true;
} catch (error) {
  await shot("failure").catch(() => undefined);
  const channelPage = report.channelId ? await client.read(report.channelId).catch(() => null) : null;
  report.agentReplies = channelPage?.messages
    .filter((entry) => entry.author.kind === "agent")
    .map((entry) => entry.message.text);
  report.taskStates = channelPage?.tasks.map((task) => task.state);
  throw error;
} finally {
  await client.cleanup();
  rmSync(sharedFile, { force: true });
  rmSync(plainFolder, { recursive: true, force: true });
  if (workspaceFile) rmSync(workspaceFile, { force: true });
  rmSync(join(OUT, `outside-${id}`), { recursive: true, force: true });
  writeReport("channel-file-link-e2e", report);
  await session.close();
}

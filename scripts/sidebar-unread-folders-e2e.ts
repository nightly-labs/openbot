import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { SIDEBAR_UNASSIGNED_SECTION_ID, type SidebarLayoutSnapshot } from "@openbot/contracts/ipc";
import { sidebarSectionResolver, sidebarUnreadGroupIds } from "@openbot/ui/features/sidebar/sidebar-agent-order";
import { handleSidebarTool } from "../src/backend/agent/sidebar-tools";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { SidebarLayoutStore } from "../src/backend/sidebar-layout-store";

const OUT = resolve(import.meta.dirname, "../.openbot-build/sidebar-unread-folders-e2e");

interface Step {
  name: string;
  passed: boolean;
  detail?: unknown;
  error?: string;
}

const report: { passed: boolean; unverified: string[]; steps: Step[] } = {
  passed: false,
  unverified: [
    "The drawn sidebar and the phone list. This check runs the agent section tools against the layout store and reads the Unread group rule that the shared sidebar uses; it does not render the sidebar.",
    "The phone app builds its own Unread group in apps/mobile; this check does not load it.",
  ],
  steps: [],
};

async function step<T>(name: string, run: () => Promise<T>): Promise<T> {
  process.stdout.write(`- ${name}\n`);
  try {
    const value = await run();
    report.steps.push({ name, passed: true, detail: value });
    return value;
  } catch (error) {
    report.steps.push({ name, passed: false, error: error instanceof Error ? error.message : String(error) });
    throw error;
  }
}

const chats = new Map<string, string>(
  ["Direction", "Secretariat", "Operations", "Finance", "Loose", "Commercial channel", "Loose channel"].map((name) => [
    name,
    crypto.randomUUID(),
  ]),
);
const nameOf = new Map([...chats].map(([name, id]) => [id, name]));
const id = (name: string) => chats.get(name) ?? assert.fail(`No chat named ${name}.`);
const agentIds = () => new Set(["Direction", "Secretariat", "Operations", "Finance", "Loose"].map(id));
const channelIds = () => new Set(["Commercial channel", "Loose channel"].map(id));
const allUnread = new Set(chats.values());

function view(layout: SidebarLayoutSnapshot) {
  const unreadGroup = sidebarUnreadGroupIds(layout, allUnread);
  const sectionOf = sidebarSectionResolver(layout);
  const assigned = Object.entries(layout.agentAssignments);
  const folders = Object.fromEntries(
    layout.sections.map((section) => [
      section.name,
      assigned
        .filter(([, sectionId]) => sectionId === section.id)
        .map(([chatId]) => nameOf.get(chatId))
        .sort(),
    ]),
  );
  const inFolderAndUnread = assigned
    .filter(([chatId]) => unreadGroup.has(chatId))
    .map(([chatId]) => nameOf.get(chatId));
  assert.deepEqual(inFolderAndUnread, [], "A chat in a folder is in the Unread group.");
  const outside = [...allUnread].filter((chatId) => sectionOf(chatId) === SIDEBAR_UNASSIGNED_SECTION_ID);
  assert.equal(unreadGroup.size, outside.length, "The Unread group does not hold every unread chat with no folder.");
  const unread = [...unreadGroup].map((chatId) => nameOf.get(chatId)).sort();
  return { folders, unread, outsideFolders: outside.length };
}

const root = await mkdtemp(join(tmpdir(), "openbot-sidebar-unread-folders-"));
const layoutPath = join(root, "openbot-sidebar-layout-v1.json");

try {
  const sidebar = new SidebarLayoutStore(layoutPath);
  await runCauseEffect(sidebar.initialize());
  const call = async (tool: string, args: unknown) => {
    const result = await runCauseEffect(handleSidebarTool(tool, args, sidebar, agentIds, channelIds));
    assert.equal(result?.success, true, `${tool} failed.`);
  };

  const sections = await step("agent tools: create two sections and assign four agents and a channel", async () => {
    const created = new Map<string, string>();
    for (const name of ["Direction", "Operations"]) {
      await call("create_section", { name });
      const section = sidebar.getSnapshot().sections.find((entry) => entry.name === name);
      assert.ok(section, `Section ${name} is missing.`);
      created.set(name, section.id);
    }
    const assignments: [string, string][] = [
      ["Direction", "Direction"],
      ["Secretariat", "Direction"],
      ["Operations", "Operations"],
      ["Finance", "Operations"],
      ["Commercial channel", "Operations"],
    ];
    for (const [chat, section] of assignments)
      await call("assign_agent_section", { agentId: id(chat), sectionId: created.get(section) });
    await call("list_sections", {});
    return Object.fromEntries(created);
  });

  const layout = await step("restart: the saved layout keeps every assignment", async () => {
    const reloaded = new SidebarLayoutStore(layoutPath);
    await runCauseEffect(reloaded.initialize());
    const snapshot = reloaded.getSnapshot();
    assert.equal(Object.keys(snapshot.agentAssignments).length, 5);
    assert.equal(snapshot.agentAssignments[id("Commercial channel")], sections.Operations);
    return { revision: snapshot.revision, assignments: Object.keys(snapshot.agentAssignments).length, snapshot };
  });

  await step("unread in a group: all chats unread, folders keep their chats", async () => {
    const result = view(layout.snapshot);
    assert.deepEqual(result.folders, {
      Direction: ["Direction", "Secretariat"],
      Operations: ["Commercial channel", "Finance", "Operations"],
    });
    assert.deepEqual(result.unread, ["Loose", "Loose channel"], "Only chats with no folder go to Unread.");
    return result;
  });

  await step("agent tools: a chat taken out of its folder goes to Unread", async () => {
    await call("assign_agent_section", { agentId: id("Secretariat"), sectionId: null });
    const result = view(sidebar.getSnapshot());
    assert.deepEqual(result.folders.Direction, ["Direction"]);
    assert.deepEqual(result.unread, ["Loose", "Loose channel", "Secretariat"]);
    return result;
  });

  await step("agent tools: chats of a deleted folder go to Unread", async () => {
    await call("delete_section", { sectionId: sections.Operations });
    const result = view(sidebar.getSnapshot());
    assert.deepEqual(result.folders, { Direction: ["Direction"] });
    assert.deepEqual(result.unread, [
      "Commercial channel",
      "Finance",
      "Loose",
      "Loose channel",
      "Operations",
      "Secretariat",
    ]);
    return result;
  });

  report.passed = true;
} finally {
  await rm(root, { recursive: true, force: true });
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`Report: ${join(OUT, "report.json")}\n`);
}

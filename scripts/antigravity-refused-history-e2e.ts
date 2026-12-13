import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { AGENT_PROVIDERS } from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import { completeLines } from "./complete-lines";

const OUT = resolve(import.meta.dirname, "../.openbot-build/antigravity-refused-history-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-antigravity-refused-history-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const install = join(root, "antigravity");
const fakeAgy = join(install, "1.5.4", "bin", "antigravity");
const logPath = join(root, "agy.jsonl");

process.env.HOME = home;
process.env.GEMINI_HOME = join(home, ".gemini");
process.env.OPENBOT_ANTIGRAVITY_PATH = fakeAgy;
process.env.FAKE_AGY_LOG = logPath;
mkdirSync(home, { recursive: true });

const { AgentService } = await import("../src/backend/agent-service");
const { AgentStore } = await import("../src/backend/agent-store");
const { providerLabel } = await import("../src/backend/agent/thread-items");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { MailboxStore } = await import("../src/backend/mailbox-store");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");

const FAKE_AGY = `#!/usr/bin/env node
const fs = require("node:fs");
const NL = String.fromCharCode(10);
if (process.argv[2] === "--version") {
  process.stdout.write("1.5.4" + NL);
  process.exit(0);
}
const log = (entry) => fs.appendFileSync(process.env.FAKE_AGY_LOG, JSON.stringify(entry) + NL);
const write = (message) => process.stdout.write(JSON.stringify({ jsonrpc: "2.0", ...message }) + NL);
const models = { availableModels: [{ modelId: "gemini-flash", name: "gemini-flash" }], currentModelId: "gemini-flash" };
const update = (sessionId, value) => write({ method: "session/update", params: { sessionId, update: value } });
const text = (sessionId, value) => update(sessionId, { sessionUpdate: "agent_message_chunk", content: { type: "text", text: value } });
const poisoned = new Map();
const INVALID = "INVALID_ARGUMENT (code 400): Request contains an invalid argument.";
const OVERSIZED = "FAILED_PRECONDITION (code 400): The message size exceeds 30.000MB limit";
const UNENCODABLE = "Agent execution error: agent executor error: generating and executing: proto: field google.protobuf.Value.string_value contains invalid UTF-8";
const MEDIA = "INVALID_ARGUMENT (code 400): Unable to process input: the file or media data is empty, corrupted, or malformed";
const UNSIGNED = 'Error 400, Message: {"type":"error","error":{"type":"invalid_request_error","message":"messages.1.content.0.thinking.signature: Field required"}}, Status: INVALID_ARGUMENT, Details: []';
const MODIFIED = "INVALID_ARGUMENT (code 400): invalid_request_error: messages.187.content.1: \\u0060thinking\\u0060 or \\u0060redacted_thinking\\u0060 blocks in the latest assistant message cannot be modified. These blocks must remain as they were in the original response.";
const UNLINKED = "Agent execution error: agent executor error: generating and executing: Error 400, Message: The referenced name #/$defs/ModelInputLimits in function_response.response does not match to a display_name in the function_response.parts., Status: INVALID_ARGUMENT, Details: []";
const COUNTED = "At most 3 images may be provided in one request.";
const answer = (failure) => (failure.startsWith("Agent execution error: ") ? failure : NL + "\\u26A0 " + failure);
let sessions = 0;
let tools = 0;
const logged = () => (fs.existsSync(process.env.FAKE_AGY_LOG) ? fs.readFileSync(process.env.FAKE_AGY_LOG, "utf8") : "");
function handle(message) {
  const params = message.params ?? {};
  if (message.id === undefined) return;
  if (message.method === "initialize")
    return write({ id: message.id, result: { protocolVersion: 1, authMethods: [], agentCapabilities: { loadSession: true, sessionCapabilities: { resume: {} } } } });
  if (message.method === "session/new") return write({ id: message.id, result: { sessionId: "agy-" + process.pid + "-" + ++sessions, models } });
  if (message.method === "session/resume" || message.method === "session/load") return write({ id: message.id, result: { sessionId: params.sessionId, models } });
  if (message.method === "session/prompt") {
    const prompt = params.prompt.map((block) => block.text ?? "").join("");
    if (prompt.includes("POISON") && !prompt.includes("PELICAN")) poisoned.set(params.sessionId, INVALID);
    if (prompt.includes("OVERSIZE") && !prompt.includes("PELICAN")) poisoned.set(params.sessionId, OVERSIZED);
    if (prompt.includes("UNENCODABLE") && !prompt.includes("PELICAN")) poisoned.set(params.sessionId, UNENCODABLE);
    if (prompt.includes("MEDIA") && !prompt.includes("PELICAN")) poisoned.set(params.sessionId, MEDIA);
    if (prompt.includes("UNSIGNED") && !prompt.includes("PELICAN")) poisoned.set(params.sessionId, UNSIGNED);
    if (prompt.includes("MODIFIED") && !prompt.includes("PELICAN")) poisoned.set(params.sessionId, MODIFIED);
    if (prompt.includes("UNLINKED") && !prompt.includes("PELICAN")) poisoned.set(params.sessionId, UNLINKED);
    if (prompt.includes("IMAGES") && !prompt.includes("PELICAN")) poisoned.set(params.sessionId, COUNTED);
    if (prompt.includes("STUBBORN")) poisoned.set(params.sessionId, COUNTED);
    if (prompt.includes("GRANITE")) poisoned.set(params.sessionId, INVALID);
    const refused = poisoned.has(params.sessionId);
    const fresh = !prompt.includes("PELICAN");
    const tool = refused && ((prompt.includes("TOOL") && fresh) || (prompt.includes("GRANITE") && !logged().includes("GRANITE")));
    log({ sessionId: params.sessionId, refused, tool, text: prompt });
    if (tool) {
      const toolCallId = "read-" + ++tools;
      update(params.sessionId, { sessionUpdate: "tool_call", toolCallId, title: "Read broken.png", kind: "read", status: "in_progress" });
      update(params.sessionId, { sessionUpdate: "tool_call_update", toolCallId, status: "completed" });
    }
    if (refused && prompt.includes("CHATTY") && fresh) text(params.sessionId, "Working on it." + NL);
    text(params.sessionId, refused ? answer(poisoned.get(params.sessionId)) : "Done.");
    return write({ id: message.id, result: { stopReason: "end_turn" } });
  }
  write({ id: message.id, result: {} });
}
let buffer = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk) => {
  buffer += chunk;
  let index;
  while ((index = buffer.indexOf(NL)) >= 0) {
    const line = buffer.slice(0, index);
    buffer = buffer.slice(index + 1);
    if (line.trim()) handle(JSON.parse(line));
  }
});
setInterval(() => {}, 1000);
`;

interface Prompt {
  sessionId: string;
  refused: boolean;
  tool: boolean;
  text: string;
}

interface Step {
  text: string;
  status: string;
  error: string | null;
  prompts: Omit<Prompt, "text">[];
}

const report: { steps: Step[]; passed: boolean; error?: string } = { steps: [], passed: false };

const unused = () => Effect.die(new Error("Not used by this check."));
const browser: AgentBrowserHost = {
  listTabs: () => [],
  toolCanUseTab: () => false,
  beginTakeover: unused,
  endTakeover: () => {},
  resolveUploadTarget: unused,
  handleDynamicTool: unused,
  userControlTabFor: () => null,
  awaitUserControlRelease: unused,
  onChanged: () => () => {},
  onControlChanged: () => () => {},
  onDocumentChanged: () => () => {},
  clearControls: () => {},
  endControl: () => {},
  close: () => Effect.void,
  clearAgentSession: () => Effect.void,
  shareTab: () => undefined,
  unshareThread: () => undefined,
  agentTab: () => null,
};

async function waitFor<T>(label: string, read: () => T | null | undefined | false, timeoutMs = 20_000): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = read();
    if (value) return value;
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${label}.`);
    await new Promise((done) => setTimeout(done, 25));
  }
}

function prompts(): Prompt[] {
  let text = "";
  try {
    text = readFileSync(logPath, "utf8");
  } catch {
    return [];
  }
  return completeLines(text)
    .filter(Boolean)
    .map((line) => JSON.parse(line));
}

await mkdir(join(install, "1.5.4", "bin"), { recursive: true });
await writeFile(fakeAgy, FAKE_AGY, { mode: 0o755 });
const database = new OpenBotDatabase(userData);
const store = new AgentStore(userData, home, database);
const mailbox = new MailboxStore(userData, store.sharedRoot, store.database);
const agents = new AgentService({
  store,
  mailbox,
  browser,
  preferredProvider: "antigravity",
  offProviders: AGENT_PROVIDERS.filter((provider) => provider !== "antigravity"),
});

const idle = (agentId: string) =>
  agents
    .listQueue(agentId)
    .deliveries.every((delivery) => !["queued", "starting", "running"].includes(delivery.status));

async function send(agentId: string, text: string): Promise<Step> {
  const before = prompts().length;
  const receipt = await runCauseEffect(agents.sendMessage({ agentId, text }));
  const deliveryId = receipt.deliveries[0]?.id;
  assert.ok(deliveryId, `${text}: the message has a delivery`);
  await waitFor(`${text}: the queue to be idle`, () => {
    const status = mailbox.getDelivery(deliveryId)?.delivery.status;
    return (status === "completed" || status === "failed" || status === "interrupted") && idle(agentId);
  });
  const step: Step = {
    text,
    status: mailbox.getDelivery(deliveryId)?.delivery.status ?? "missing",
    error: mailbox.getDelivery(deliveryId)?.delivery.error ?? null,
    prompts: prompts()
      .slice(before)
      .map(({ sessionId, refused, tool }) => ({ sessionId, refused, tool })),
  };
  report.steps.push(step);
  return step;
}

try {
  await runCauseEffect(agents.initialize());
  const agent = await runCauseEffect(
    agents.createAgent({
      name: "Refused history",
      description: "Checks a Gemini session whose history Google refuses.",
      avatarSeed: "refused-history",
      avatarHue: null,
      provider: "antigravity",
      model: "gemini-flash",
      initialMessage: "Remember the word PELICAN.",
    }),
  );
  await waitFor("the first turn", () => idle(agent.id));
  const first = prompts()[0]?.sessionId;
  assert.ok(first, "The first turn ran on a session.");

  const before = await send(agent.id, "POISON this session.");
  assert.equal(before.status, "completed", `A refusal before any work runs again and answers: ${before.error ?? ""}`);
  assert.deepEqual(
    before.prompts.map(({ refused }) => refused),
    [true, false],
    "The message ran two times: refused on the first session, then answered.",
  );
  assert.equal(before.prompts[0]?.sessionId, first, "The refusal came on the first session.");
  const second = before.prompts[1]?.sessionId;
  assert.ok(second && second !== first, "The message ran again on a new session.");

  const after = await send(agent.id, "POISON with a TOOL step.");
  assert.equal(
    after.status,
    "completed",
    `A refusal after a tool step continues in a new session: ${after.error ?? ""}`,
  );
  assert.deepEqual(
    after.prompts.map(({ refused, tool }) => ({ refused, tool })),
    [
      { refused: true, tool: true },
      { refused: false, tool: false },
    ],
    "The tool step ran one time, then the request continued.",
  );
  assert.equal(after.prompts[0]?.sessionId, second, "The refusal came on the current session.");
  const next = after.prompts[1]?.sessionId;
  assert.ok(next && next !== first && next !== second, "It continued on a new session.");
  const handoff = prompts().find((prompt) => prompt.sessionId === next)?.text ?? "";
  assert.ok(handoff.includes("Do not repeat completed actions."), "The new session gets the continuation note.");
  assert.ok(handoff.includes("PELICAN"), "The new session gets the conversation so far.");

  const chatty = await send(agent.id, "POISON after a CHATTY answer.");
  assert.equal(
    chatty.status,
    "completed",
    `A refusal after answer text continues in a new session: ${chatty.error ?? ""}`,
  );
  assert.deepEqual(
    chatty.prompts.map(({ refused, tool }) => ({ refused, tool })),
    [
      { refused: true, tool: false },
      { refused: false, tool: false },
    ],
    "The refused answer ran one time, then the request continued.",
  );
  const chattyNext = chatty.prompts[1]?.sessionId;
  assert.equal(chatty.prompts[0]?.sessionId, next, "The refusal came on the current session.");
  assert.ok(chattyNext && ![first, second, next].includes(chattyNext), "It continued on a new session.");
  const chattyHandoff = prompts().find((prompt) => prompt.sessionId === chattyNext)?.text ?? "";
  assert.ok(chattyHandoff.includes("Do not repeat completed actions."), "The new session gets the continuation note.");

  const recovered = await send(agent.id, "Are you there?");
  assert.equal(recovered.status, "completed", `The next message answers: ${recovered.error ?? ""}`);
  assert.equal(recovered.prompts[0]?.sessionId, chattyNext, "The next message stays on the continued session.");

  const oversized = await send(agent.id, "OVERSIZE this session.");
  assert.equal(oversized.status, "completed", `A too large chat runs again and answers: ${oversized.error ?? ""}`);
  assert.deepEqual(
    oversized.prompts.map(({ refused }) => refused),
    [true, false],
    "The message ran two times: refused on the old session, then answered.",
  );
  assert.equal(oversized.prompts[0]?.sessionId, chattyNext, "The refusal came on the old session.");
  const fresh = oversized.prompts[1]?.sessionId;
  assert.ok(fresh && fresh !== chattyNext, "The message ran again on a new session.");

  const oversizedTool = await send(agent.id, "OVERSIZE with a TOOL step.");
  assert.equal(oversizedTool.status, "failed", "A too large chat after a tool step fails the message.");
  assert.equal(
    oversizedTool.error,
    sourceText("error.provider.requestTooLarge", { provider: providerLabel("antigravity") }),
    "The message shows the too-large-chat text.",
  );

  const handedOff = await send(agent.id, "Are you back?");
  assert.equal(handedOff.status, "completed", `The message after the too large chat answers: ${handedOff.error ?? ""}`);

  const media = await send(agent.id, "MEDIA in this session.");
  assert.equal(
    media.status,
    "completed",
    `A refused image in the history runs again and answers: ${media.error ?? ""}`,
  );
  assert.deepEqual(
    media.prompts.map(({ refused }) => refused),
    [true, false],
    "The message ran two times: refused on the old session, then answered.",
  );
  assert.notEqual(media.prompts[0]?.sessionId, media.prompts[1]?.sessionId, "It ran on a new session.");

  const mediaTool = await send(agent.id, "MEDIA with a TOOL step.");
  assert.equal(mediaTool.status, "failed", "A refused image after a tool step fails the message.");
  assert.equal(
    mediaTool.error,
    sourceText("error.provider.imageUnreadable", { provider: providerLabel("antigravity") }),
    "The message shows the unreadable-image text.",
  );
  const afterMedia = await send(agent.id, "Are you here?");
  assert.equal(afterMedia.status, "completed", `The next message answers: ${afterMedia.error ?? ""}`);
  assert.notEqual(
    afterMedia.prompts[0]?.sessionId,
    mediaTool.prompts[0]?.sessionId,
    "The next message runs on a new session.",
  );

  const unsigned = await send(agent.id, "UNSIGNED thinking in this session.");
  assert.equal(
    unsigned.status,
    "completed",
    `A history with an unsigned thinking block runs again and answers: ${unsigned.error ?? ""}`,
  );
  assert.deepEqual(
    unsigned.prompts.map(({ refused }) => refused),
    [true, false],
    "The message ran two times: refused on the old session, then answered.",
  );
  assert.notEqual(unsigned.prompts[0]?.sessionId, unsigned.prompts[1]?.sessionId, "It ran on a new session.");

  const modified = await send(agent.id, "MODIFIED thinking in this session.");
  assert.equal(
    modified.status,
    "completed",
    `A history with a changed thinking block runs again and answers: ${modified.error ?? ""}`,
  );
  assert.deepEqual(
    modified.prompts.map(({ refused }) => refused),
    [true, false],
    "The message ran two times: refused on the old session, then answered.",
  );
  assert.notEqual(modified.prompts[0]?.sessionId, modified.prompts[1]?.sessionId, "It ran on a new session.");

  const modifiedTool = await send(agent.id, "MODIFIED thinking with a TOOL step.");
  assert.equal(modifiedTool.status, "failed", "A changed thinking block after a tool step fails the message.");
  assert.equal(
    modifiedTool.error,
    sourceText("error.provider.antigravityHistoryUnreadable"),
    "The message shows the unreadable-history text.",
  );
  const afterModified = await send(agent.id, "Are you still here?");
  assert.equal(afterModified.status, "completed", `The next message answers: ${afterModified.error ?? ""}`);
  assert.notEqual(
    afterModified.prompts[0]?.sessionId,
    modifiedTool.prompts[0]?.sessionId,
    "The next message runs on a new session.",
  );

  const unencodable = await send(agent.id, "UNENCODABLE text in this session.");
  assert.equal(
    unencodable.status,
    "completed",
    `A history that Gemini cannot encode runs again and answers: ${unencodable.error ?? ""}`,
  );
  assert.deepEqual(
    unencodable.prompts.map(({ refused }) => refused),
    [true, false],
    "The message ran two times: refused on the old session, then answered.",
  );
  assert.notEqual(unencodable.prompts[0]?.sessionId, unencodable.prompts[1]?.sessionId, "It ran on a new session.");

  const unencodableTool = await send(agent.id, "UNENCODABLE text with a TOOL step.");
  assert.equal(unencodableTool.status, "failed", "An encoding failure after a tool step fails the message.");
  assert.equal(
    unencodableTool.error,
    sourceText("error.provider.antigravityHistoryUnreadable"),
    "The message shows the unreadable-history text.",
  );
  const afterUnencodable = await send(agent.id, "Are you still there?");
  assert.equal(afterUnencodable.status, "completed", `The next message answers: ${afterUnencodable.error ?? ""}`);
  assert.notEqual(
    afterUnencodable.prompts[0]?.sessionId,
    unencodableTool.prompts[0]?.sessionId,
    "The next message runs on a new session.",
  );

  const unlinked = await send(agent.id, "UNLINKED schema result in this session.");
  assert.equal(
    unlinked.status,
    "completed",
    `A tool result that Gemini reads as a file link runs again and answers: ${unlinked.error ?? ""}`,
  );
  assert.deepEqual(
    unlinked.prompts.map(({ refused }) => refused),
    [true, false],
    "The message ran two times: refused on the old session, then answered.",
  );
  assert.notEqual(unlinked.prompts[0]?.sessionId, unlinked.prompts[1]?.sessionId, "It ran on a new session.");

  const unlinkedTool = await send(agent.id, "UNLINKED schema result with a TOOL step.");
  assert.equal(unlinkedTool.status, "failed", "A refused tool result after a tool step fails the message.");
  assert.equal(
    unlinkedTool.error,
    sourceText("error.provider.antigravityHistoryUnreadable"),
    "The message shows the unreadable-history text.",
  );
  const afterUnlinked = await send(agent.id, "Are you still with me?");
  assert.equal(afterUnlinked.status, "completed", `The next message answers: ${afterUnlinked.error ?? ""}`);
  assert.notEqual(
    afterUnlinked.prompts[0]?.sessionId,
    unlinkedTool.prompts[0]?.sessionId,
    "The next message runs on a new session.",
  );
  for (const attempt of ["first", "second"]) {
    const counted = await send(agent.id, `IMAGES with a TOOL step, ${attempt} request.`);
    assert.equal(
      counted.status,
      "completed",
      `An image-count refusal after a tool step continues in a new session: ${counted.error ?? ""}`,
    );
    assert.deepEqual(
      counted.prompts.map(({ refused, tool }) => ({ refused, tool })),
      [
        { refused: true, tool: true },
        { refused: false, tool: false },
      ],
      "The tool step ran one time, then the request continued.",
    );
    assert.notEqual(counted.prompts[0]?.sessionId, counted.prompts[1]?.sessionId, "It continued on a new session.");
    const continued = prompts().find((prompt) => prompt.sessionId === counted.prompts[1]?.sessionId)?.text ?? "";
    assert.ok(continued.includes("Do not repeat completed actions."), "The new session gets the continuation note.");
    assert.ok(continued.includes("PELICAN"), "The new session gets the conversation so far.");
  }

  const stubborn = await send(agent.id, "STUBBORN IMAGES with a TOOL step.");
  assert.equal(stubborn.status, "failed", "A second image-count refusal of the same request fails it.");
  assert.equal(stubborn.prompts.length, 2, "The request continued one time only.");
  assert.notEqual(stubborn.prompts[0]?.sessionId, stubborn.prompts[1]?.sessionId, "It continued on a new session.");
  assert.equal(
    stubborn.error,
    sourceText("error.provider.imageCountLimitRepeated"),
    "The request shows the repeated image-count text.",
  );

  const granite = await send(agent.id, "GRANITE request with a tool step.");
  assert.equal(granite.status, "failed", "A second Gemini refusal of the same request fails it.");
  assert.deepEqual(
    granite.prompts.map(({ refused, tool }) => ({ refused, tool })),
    [
      { refused: true, tool: true },
      { refused: true, tool: false },
    ],
    "The request continued one time only, and its tool step ran one time.",
  );
  assert.notEqual(granite.prompts[0]?.sessionId, granite.prompts[1]?.sessionId, "It continued on a new session.");
  assert.equal(
    granite.error,
    sourceText("error.provider.antigravitySessionRejected"),
    "The request shows the refused-request text.",
  );
  report.passed = true;
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
  process.exitCode = 1;
} finally {
  await runCauseEffect(agents.stop()).catch(() => {});
  database.close();
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
  process.stdout.write(`${report.passed ? "PASS" : "FAIL"} ${join(OUT, "report.json")}\n`);
  if (report.error) process.stdout.write(`${report.error}\n`);
}

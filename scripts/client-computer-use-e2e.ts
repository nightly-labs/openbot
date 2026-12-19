import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import {
  CLIENT_COMPUTER_ROUTES,
  type ClientComputerAccess,
  type ClientComputerEvent,
  decodeClientComputerAnswer,
  decodeClientComputerPresence,
} from "@openbot/contracts/team-protocol/client-computer-v1";
import { Effect } from "effect";
import { runUserComputerTool, userComputerTurnNote } from "../src/backend/agent/client-computer-tools";
import {
  type ClientComputerApproval,
  type ClientComputerApprovalRequest,
  ClientComputerClient,
} from "../src/main/client-computer-client";
import { ClientComputerHub } from "../src/main/client-computer-hub";
import { RemoteComputerUse, remoteComputerUseId } from "../src/main/client-computer-use";
import { computerUseTrayItems } from "../src/main/computer-use-tray-menu";
import { CuaDriverRuntime } from "../src/main/cua-driver-runtime";

const ROOT = resolve(import.meta.dirname, "..");
const OUT = join(ROOT, ".openbot-build", "client-computer-use-e2e");
const DRIVER = join(ROOT, "build", "cua-driver", process.platform, process.arch, "cua-driver");
const SERVER_ID = "server-vps";
const MEMBER_ID = "member-bob";
const SESSION_ID = "session-bob-desktop";
const AGENT = { id: "agent-ada", name: "Ada" };
const AGENT_COLOR = "#3B82F6";
const TAP_ID = remoteComputerUseId(SERVER_ID, AGENT.id);
const TRAY_LABELS = {
  heading: "Computer Use",
  more: "More agents",
  stopAll: "Stop all Computer Use",
  stop: (name: string) => `Stop ${name}`,
};

interface Check {
  name: string;
  passed: boolean;
  evidence: unknown;
}

interface ToolResult {
  success: boolean;
  contentItems: { type: string; text?: string; imageUrl?: string }[];
}

const checks: Check[] = [];

function check(name: string, passed: boolean, evidence: unknown): void {
  checks.push({ name, passed, evidence });
  process.stdout.write(`${passed ? "ok" : "FAIL"} ${name}\n`);
}

function text(result: ToolResult): string {
  return result.contentItems.flatMap((item) => (item.text === undefined ? [] : [item.text])).join("\n");
}

function summary(result: ToolResult): { success: boolean; characters: number; start: string } {
  const value = text(result);
  return { success: result.success, characters: value.length, start: (value.split("\n")[0] ?? "").slice(0, 120) };
}

async function until(ready: () => boolean | Promise<boolean>, ms = 10_000): Promise<boolean> {
  const deadline = Date.now() + ms;
  while (Date.now() < deadline) {
    if (await ready()) return true;
    await new Promise((wake) => setTimeout(wake, 25));
  }
  return ready();
}

async function main() {
  const directory = await mkdtemp(join(tmpdir(), "ob-ccu-"));
  const runtime = new CuaDriverRuntime({
    executable: DRIVER,
    endpoint: { kind: "unix-socket", directory: join(directory, "e") },
    stateDirectory: join(directory, "home"),
    supported: true,
    hostBundleId: "run.openbot.client-computer-use-e2e",
    platform: process.platform,
    drawsCursor: false,
  });
  const bridge = new RemoteComputerUse({
    listAddress: () => (runtime.mcpServerConfig() ? runtime.tapAddress() : null),
    addressFor: (tapId) => runtime.mcpServerConfig(tapId)?.args.at(-1) ?? null,
    turnStarted: (tapId, threadId) => runtime.agentTurnStarted(tapId, threadId),
    turnEnded: (tapId, threadId) => runtime.agentTurnEnded(tapId, threadId),
    stopAgent: (tapId) => runtime.stopAgentComputerUse(tapId),
    encodeImage: (data) => ({ base64: data.toString("base64"), width: 1, height: 1, sourceWidth: 1, sourceHeight: 1 }),
  });
  const hub = new ClientComputerHub(undefined, (agentId) => (agentId === AGENT.id ? AGENT_COLOR : null));
  const settings: { sharing: boolean; access: ClientComputerAccess; hostHasComputerUse: boolean } = {
    sharing: true,
    access: "ask",
    hostHasComputerUse: false,
  };
  const asked: ClientComputerApprovalRequest[] = [];
  const answers: ClientComputerApproval[] = [];
  const events: ClientComputerEvent[] = [];
  const client = new ClientComputerClient(
    {
      computerId: () => "machine-bob-mac",
      computerName: () => "bob-mac",
      renameComputer: () => Effect.void,
      sharedServerIds: () => (settings.sharing ? [SERVER_ID] : []),
      connection: () => ({
        connectionSequence: 1,
        capabilitiesPending: false,
        savedAccess: settings.sharing ? settings.access : null,
      }),
      access: (serverId) => (serverId === SERVER_ID && settings.sharing ? settings.access : null),
      computerUseHost: () => settings.hostHasComputerUse,
      serverName: () => "Team VPS",
      post: (_serverId, route, body) =>
        Effect.try({
          try: () => {
            const wire = JSON.parse(JSON.stringify(body));
            if (route === CLIENT_COMPUTER_ROUTES.presence) {
              hub.setPresence(MEMBER_ID, SESSION_ID, decodeClientComputerPresence(wire));
              return;
            }
            if (!hub.resolve(MEMBER_ID, SESSION_ID, decodeClientComputerAnswer(wire)))
              throw new Error("404 clientComputerCommandUnknown");
          },
          catch: (cause) => (cause instanceof Error ? cause : new Error(String(cause))),
        }),
    },
    {
      approve: async (request) => {
        asked.push(request);
        return answers.shift() ?? "deny";
      },
      screenshot: () => Effect.fail(new Error("The E2E test takes no screenshot.")),
      imageFile: async () => null,
      open: async () => undefined,
    },
    { platform: process.platform, home: directory, shell: process.env.SHELL, environment: process.env },
    bridge,
  );
  hub.subscribe((memberId, sessionId, event) => {
    if (memberId !== MEMBER_ID || sessionId !== SESSION_ID) return false;
    events.push(event);
    client.receive(SERVER_ID, event);
    return true;
  });
  const tool = (args: unknown) => Effect.runPromise(runUserComputerTool(hub, [MEMBER_ID], AGENT, args));
  const shared = () => hub.computers(MEMBER_ID)[0] ?? null;
  const traySessions = () =>
    runtime.computerUseSessions().flatMap(({ agentId }) => {
      const name = bridge.label(agentId)?.name;
      return name === undefined ? [] : [{ agentId, name }];
    });
  const trayLabels = () =>
    computerUseTrayItems(traySessions(), TRAY_LABELS, () => undefined).flatMap((item) =>
      item.label === undefined ? [] : [item.label],
    );

  let driverReady = false;
  try {
    await Effect.runPromise(runtime.start());
    driverReady = await until(() => runtime.mcpServerConfig() !== null, 30_000);
    check("the local Computer Use driver starts", driverReady, { state: runtime.lastState });
    if (driverReady) await drive();
  } finally {
    client.dispose();
    bridge.dispose();
    hub.dispose();
    await Effect.runPromise(Effect.ignore(runtime.stop()));
    await rm(directory, { recursive: true, force: true });
  }

  await mkdir(OUT, { recursive: true });
  const passed = driverReady && checks.every((entry) => entry.passed);
  await writeFile(
    join(OUT, "report.json"),
    `${JSON.stringify({ passed, platform: process.platform, checks }, null, 2)}\n`,
  );
  process.stdout.write(`report: ${join(OUT, "report.json")}\n`);
  if (!passed) process.exit(1);

  async function drive(): Promise<void> {
    runtime.onMcpServerChanged(client.reconcile);

    client.reconcile();
    await until(() => shared() !== null);
    const withoutHost = await tool({ action: "computer_use", tool: "list_windows", arguments: {} });
    check(
      "while the host does not have client-computer-use-v1 the presence has no computerUse, the turn note does not offer it, and computer_use fails with no question",
      shared() !== null &&
        shared()?.computerUse === undefined &&
        !userComputerTurnNote(hub.computers(MEMBER_ID)).includes("action computer_tools once") &&
        !withoutHost.success &&
        text(withoutHost).includes("Computer Use is not available") &&
        asked.length === 0,
      { computer: shared(), withoutHost: summary(withoutHost) },
    );

    settings.hostHasComputerUse = true;
    client.reconcile();
    const announced = await until(() => shared()?.computerUse === true);
    check(
      "when the host has the capability and the driver is ready, the client announces computerUse and the turn note offers it",
      announced && userComputerTurnNote(hub.computers(MEMBER_ID)).includes("action computer_tools once"),
      { computer: shared() },
    );

    const listed = await tool({ action: "computer_tools" });
    const listedText = text(listed);
    check(
      "computer_tools lists the driver tools with no question and hides the tools that change the driver or the session",
      listed.success &&
        listedText.includes("list_windows") &&
        listedText.includes("click") &&
        !/^(set_config|start_session|end_session|agent_display|check_for_update):/mu.test(listedText) &&
        asked.length === 0,
      { listed: summary(listed), lines: listedText.split("\n").length },
    );

    const schema = await tool({ action: "computer_tools", tool: "list_windows" });
    const unknownSchema = await tool({ action: "computer_tools", tool: "set_config" });
    check(
      "computer_tools with a tool gives its input schema, and a hidden tool is not found",
      schema.success &&
        text(schema).includes('"name":"list_windows"') &&
        !unknownSchema.success &&
        text(unknownSchema).includes("No Computer Use tool"),
      { schema: summary(schema), unknownSchema: summary(unknownSchema) },
    );

    answers.push("allow");
    const first = await tool({ action: "computer_use", tool: "list_windows", arguments: {} });
    const sessionSeen = await until(() => runtime.computerUseSessions().some((entry) => entry.agentId === TAP_ID));
    const event = events.findLast((entry) => "command" in entry && entry.command.kind === "computer_use");
    check(
      "a computer_use call asks with the tool name, runs through the agent's own driver session and returns the driver answer",
      first.success &&
        text(first).length > 0 &&
        asked.length === 1 &&
        asked[0]?.agentName === "Ada" &&
        asked[0]?.serverName === "Team VPS" &&
        asked[0]?.command.kind === "computer_use" &&
        sessionSeen,
      { first: summary(first), asked: asked.map((entry) => entry.command.kind) },
    );
    check(
      "the host sends the agent color, and the desktop labels the cursor and glow with the agent name and color and lists the agent in the tray",
      event !== undefined &&
        "agentColor" in event &&
        event.agentColor === "#3b82f6" &&
        bridge.label(TAP_ID)?.name === "Ada" &&
        bridge.label(TAP_ID)?.color === "#3b82f6" &&
        bridge.active() &&
        trayLabels().some((label) => label.includes("Ada")),
      { agentColor: event && "agentColor" in event ? event.agentColor : null, tray: trayLabels() },
    );

    answers.push("allow");
    const second = await tool({ action: "computer_use", tool: "list_windows", arguments: {} });
    check("Allow covers one call: the next call asks again", second.success && asked.length === 2, {
      second: summary(second),
      asked: asked.length,
    });

    const hiddenText = await tool({
      action: "computer_use",
      tool: "type_text",
      arguments: { text: "safe\u202etxt.exe" },
    });
    const longText = await tool({ action: "computer_use", tool: "type_text", arguments: { text: "a".repeat(1600) } });
    check(
      "arguments with a format character or more than 1500 characters fail with no question, because the approval shows the arguments",
      !hiddenText.success &&
        text(hiddenText).includes("several type_text calls") &&
        !longText.success &&
        text(longText).includes("several type_text calls") &&
        asked.length === 2,
      { hiddenText: summary(hiddenText), longText: summary(longText), asked: asked.length },
    );

    const hidden = await tool({ action: "computer_use", tool: "set_config", arguments: { key: "x", value: 1 } });
    const badName = await tool({ action: "computer_use", tool: "Bad Name", arguments: {} });
    check(
      "a hidden tool fails with no question, and an invalid tool name fails with the usage text",
      !hidden.success &&
        text(hidden).includes("not available") &&
        !badName.success &&
        text(badName).includes("computer_use needs tool") &&
        asked.length === 2,
      { hidden: summary(hidden), badName: summary(badName), asked: asked.length },
    );

    answers.push("always");
    const always = await tool({ action: "computer_use", tool: "list_windows", arguments: {} });
    const afterAlways = await tool({ action: "computer_use", tool: "list_windows", arguments: {} });
    const failing = await tool({ action: "computer_use", tool: "no_such_tool", arguments: {} });
    check(
      "Always allow this agent covers the next calls with no question, and an unknown tool fails with the driver message",
      always.success && afterAlways.success && !failing.success && text(failing).length > 0 && asked.length === 3,
      { afterAlways: summary(afterAlways), failing: summary(failing), asked: asked.length },
    );

    await Effect.runPromise(bridge.stop(TAP_ID));
    const trayAfterStop = await until(() => !trayLabels().some((label) => label.includes("Ada")));
    const endedByStop = await until(
      () => !bridge.active() && !runtime.computerUseSessions().some((entry) => entry.agentId === TAP_ID),
    );
    answers.push("deny");
    const afterStop = await tool({ action: "computer_use", tool: "list_windows", arguments: {} });
    check(
      "Stop in the tray ends the agent's session and removes it from the tray, and its next call asks again also after Always; a deny is final",
      trayAfterStop &&
        endedByStop &&
        asked.length === 4 &&
        !afterStop.success &&
        text(afterStop).startsWith("The person denied this action"),
      { afterStop: summary(afterStop), tray: trayLabels(), active: bridge.active() },
    );

    answers.push("allow");
    const resumed = await tool({ action: "computer_use", tool: "list_windows", arguments: {} });
    check(
      "after a new approval the agent can use the computer again in a new session",
      resumed.success && asked.length === 5 && bridge.active(),
      { resumed: summary(resumed) },
    );

    const parallel = await Promise.all([
      tool({ action: "computer_use", tool: "list_windows", arguments: {} }),
      tool({ action: "computer_use", tool: "list_windows", arguments: {} }),
      tool({ action: "computer_use", tool: "list_windows", arguments: {} }),
    ]);
    check(
      "parallel calls of one agent run one at a time on its session and all succeed",
      parallel.every((result) => result.success) && asked.length === 5,
      { parallel: parallel.map(summary) },
    );

    settings.access = "full";
    client.reconcile();
    await until(() => shared()?.access === "full");
    await Effect.runPromise(bridge.stop(TAP_ID));
    answers.push("deny");
    const fullAfterStop = await tool({ action: "computer_use", tool: "list_windows", arguments: {} });
    check(
      "with full access a Stop still makes the next call ask the person",
      !fullAfterStop.success && asked.length === 6,
      { fullAfterStop: summary(fullAfterStop) },
    );
    answers.push("allow");
    await tool({ action: "computer_use", tool: "list_windows", arguments: {} });
    const fullNoQuestion = await tool({ action: "computer_use", tool: "list_windows", arguments: {} });
    check("with full access and no Stop the calls ask no question", fullNoQuestion.success && asked.length === 7, {
      asked: asked.length,
    });

    settings.sharing = false;
    client.reconcile();
    const ended = await until(() => !bridge.active() && shared() === null);
    const offCall = await tool({ action: "computer_use", tool: "list_windows", arguments: {} });
    check(
      "turning sharing off ends the Computer Use session of the server, and the agent gets not-shared",
      ended && !offCall.success && text(offCall).includes("does not share a computer"),
      { offCall: summary(offCall), active: bridge.active() },
    );
  }
}

await main();

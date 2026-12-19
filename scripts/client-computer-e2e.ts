import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { ClientComputerAccess } from "@openbot/contracts/team-protocol/client-computer-v1";
import {
  CLIENT_COMPUTER_CAPABILITY,
  CLIENT_COMPUTER_ROUTES,
  decodeClientComputerAnswer,
  decodeClientComputerPresence,
} from "@openbot/contracts/team-protocol/client-computer-v1";
import { teamCapabilityLists } from "@openbot/contracts/team-protocol/current";
import { Deferred, Effect, Fiber } from "effect";
import { runUserComputerTool, userComputerTurnNote } from "../src/backend/agent/client-computer-tools";
import {
  type ClientComputerApproval,
  type ClientComputerApprovalRequest,
  ClientComputerClient,
} from "../src/main/client-computer-client";
import { ClientComputerHub } from "../src/main/client-computer-hub";
import { RemoteServerClient } from "../src/main/remote-server-client";
import { LOCAL_TEAM_PROTOCOL } from "../src/main/remote-server-connection-status";
import { RemoteServerConnections } from "../src/main/remote-server-connections";
import type { StoredRemoteServerView } from "../src/main/remote-server-store";

const ROOT = resolve(import.meta.dirname, "..");
const OUT = join(ROOT, ".openbot-build", "client-computer-e2e");
const SERVER_ID = "server-vps";
const MEMBER_ID = "member-bob";
const SESSION_ID = "session-bob-desktop";
const SECOND_SESSION_ID = "session-bob-linux";
const AGENT = { id: "agent-ada", name: "Ada" };
const OTHER_AGENT = { id: "agent-max", name: "Max" };
const PIXEL = Buffer.from("e2e-picture").toString("base64");

type Answer = ClientComputerApproval | "never";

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

function alive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

async function until(ready: () => boolean | Promise<boolean>, ms = 5_000): Promise<boolean> {
  const deadline = Date.now() + ms;
  while (Date.now() < deadline) {
    if (await ready()) return true;
    await new Promise((wake) => setTimeout(wake, 25));
  }
  return ready();
}

async function checkOverlappingConnections() {
  const appVersion = "0.90.0";
  const server: StoredRemoteServerView = {
    id: SERVER_ID,
    name: "Team VPS",
    transport: "webrtc-v2",
    role: "member",
    apiUrl: "",
    fingerprint: "",
    username: "bob",
    encryptedToken: "",
    remoteDesktopAvailable: false,
  };
  const connections = new RemoteServerConnections({ appVersion, onChanged: () => {}, onReconnectSuspended: () => {} });
  const previous = Deferred.makeUnsafe<void>();
  let reads = 0;
  const client = new RemoteServerClient({
    appVersion,
    connections,
    servers: { require: () => server, token: () => "" },
    transport: {
      request: () =>
        Effect.gen(function* () {
          const first = ++reads === 1;
          if (first) yield* Deferred.await(previous);
          return {
            appVersion,
            protocol: LOCAL_TEAM_PROTOCOL,
            ...teamCapabilityLists(10, first ? [CLIENT_COMPUTER_CAPABILITY] : []),
          };
        }),
      requestResponse: () => Effect.die(new Error("Unexpected file request")),
    },
  });
  connections.markConnected(SERVER_ID);
  const older = Effect.runFork(client.refreshWebRtcCompatibility(server));
  await until(() => reads === 1);
  client.invalidateCompatibilityRead(SERVER_ID);
  connections.markConnected(SERVER_ID);
  const current = Effect.runFork(client.refreshWebRtcCompatibility(server));
  const confirmed = await until(() => connections.compatibilityConfirmed(SERVER_ID));
  Deferred.doneUnsafe(previous, Effect.void);
  await Effect.runPromise(Fiber.await(older));
  await Effect.runPromise(Fiber.join(current));
  const supported = connections.compatibilityFor(SERVER_ID)?.capabilities.includes(CLIENT_COMPUTER_CAPABILITY);
  check(
    "a late reply cannot enable computer access on a newer connection",
    confirmed && reads === 2 && supported === false,
    { confirmed, reads, supported },
  );
}

async function main() {
  await checkOverlappingConnections();
  const home = await mkdtemp(join(tmpdir(), "openbot-client-computer-"));
  const settings: { sharing: boolean; access: ClientComputerAccess } = { sharing: true, access: "ask" };
  const hub = new ClientComputerHub({ presenceMs: 60_000, reconnectMs: 3_000, waitMs: () => 15_000 });
  const posts: { route: string; body: unknown; accepted: boolean }[] = [];
  const asked: ClientComputerApprovalRequest[] = [];
  const answers: Answer[] = [];
  const opened: string[] = [];
  let pendingApproval: Deferred.Deferred<ClientComputerApproval> | null = null;
  let openDialogs = 0;
  let presenceDown = false;
  let presenceFailures = 0;
  const connection = { connectionSequence: 1, capabilitiesPending: false };
  let supported = true;
  let connected = true;
  let deliveries = 0;
  let presenceGate: Deferred.Deferred<void> | null = null;
  let pendingPosts = 0;
  const machine = { id: "machine-bob-mac", name: "bob-mac" };

  const client: ClientComputerClient = new ClientComputerClient(
    {
      computerId: () => machine.id,
      computerName: () => machine.name,
      renameComputer: (name) =>
        Effect.sync(() => {
          machine.name = name;
          client.reconcile();
        }),
      sharedServerIds: () => (settings.sharing ? [SERVER_ID] : []),
      connection: () => ({ ...connection, savedAccess: settings.sharing ? settings.access : null }),
      computerUseHost: () => false,
      access: (serverId) =>
        serverId === SERVER_ID && settings.sharing && connected && supported && !connection.capabilitiesPending
          ? settings.access
          : null,
      serverName: () => "Team VPS",
      post: (_serverId, route, body) =>
        Effect.gen(function* () {
          if (route === CLIENT_COMPUTER_ROUTES.presence && presenceGate) {
            pendingPosts++;
            yield* Deferred.await(presenceGate);
          }
          return yield* Effect.try({
            try: () => {
              const wire = JSON.parse(JSON.stringify(body));
              if (route === CLIENT_COMPUTER_ROUTES.presence && presenceDown) {
                presenceFailures += 1;
                throw new Error("503 host restarting");
              }
              if (route === CLIENT_COMPUTER_ROUTES.presence) {
                hub.setPresence(MEMBER_ID, SESSION_ID, decodeClientComputerPresence(wire));
                posts.push({ route, body: wire, accepted: true });
                return;
              }
              const accepted = hub.resolve(MEMBER_ID, SESSION_ID, decodeClientComputerAnswer(wire));
              posts.push({ route, body: wire, accepted });
              if (!accepted) throw new Error("404 clientComputerCommandUnknown");
            },
            catch: (cause) => (cause instanceof Error ? cause : new Error(String(cause))),
          });
        }),
    },
    {
      approve: (request, signal) => {
        asked.push(request);
        if (pendingApproval) return Effect.runPromise(Deferred.await(pendingApproval));
        const answer = answers.shift() ?? "never";
        if (answer !== "never") return Promise.resolve(answer);
        openDialogs += 1;
        return new Promise((resolveAnswer) =>
          signal.addEventListener(
            "abort",
            () => {
              openDialogs -= 1;
              resolveAnswer("deny");
            },
            { once: true },
          ),
        );
      },
      screenshot: () => Effect.succeed({ base64: PIXEL, width: 1440, height: 900 }),
      imageFile: async () => ({ base64: PIXEL, width: 16, height: 16 }),
      open: async (target) => {
        opened.push(target);
      },
    },
    { platform: process.platform, home, shell: process.env.SHELL, environment: process.env },
  );
  const secondHome = await mkdtemp(join(tmpdir(), "openbot-client-computer-linux-"));
  const second = new ClientComputerClient(
    {
      computerId: () => "machine-bob-linux",
      computerName: () => "Build box",
      renameComputer: () => Effect.void,
      sharedServerIds: () => [SERVER_ID],
      connection: () => ({ connectionSequence: 1, capabilitiesPending: false, savedAccess: "full" }),
      computerUseHost: () => false,
      access: () => "full",
      serverName: () => "Team VPS",
      post: (_serverId, route, body) =>
        Effect.try({
          try: () => {
            const wire = JSON.parse(JSON.stringify(body));
            if (route === CLIENT_COMPUTER_ROUTES.presence)
              hub.setPresence(MEMBER_ID, SECOND_SESSION_ID, decodeClientComputerPresence(wire));
            else if (!hub.resolve(MEMBER_ID, SECOND_SESSION_ID, decodeClientComputerAnswer(wire)))
              throw new Error("404 clientComputerCommandUnknown");
          },
          catch: (cause) => (cause instanceof Error ? cause : new Error(String(cause))),
        }),
    },
    {
      approve: async () => "deny",
      screenshot: () => Effect.succeed({ base64: PIXEL, width: 1, height: 1 }),
      imageFile: async () => null,
      open: async () => undefined,
    },
    { platform: process.platform, home: secondHome, shell: process.env.SHELL, environment: process.env },
  );
  hub.subscribe((memberId, sessionId, event) => {
    if (memberId !== MEMBER_ID) return false;
    if (sessionId === SESSION_ID) {
      deliveries++;
      if (!connected) return false;
      client.receive(SERVER_ID, event);
    } else if (sessionId === SECOND_SESSION_ID) second.receive(SERVER_ID, event);
    else return false;
    return true;
  });
  const tool = (args: unknown, agent = AGENT) => Effect.runPromise(runUserComputerTool(hub, [MEMBER_ID], agent, args));
  const shared = () => hub.computers(MEMBER_ID)[0] ?? null;
  const results = () => posts.filter((post) => post.route === CLIENT_COMPUTER_ROUTES.result).length;
  const pidFile = async (name: string) => {
    const file = join(home, name);
    if (
      !(await until(() =>
        readFile(file, "utf8").then(
          (value) => value.trim() !== "",
          () => false,
        ),
      ))
    )
      return null;
    return Number((await readFile(file, "utf8")).trim());
  };

  try {
    client.reconcile();
    const announced = await until(() => shared() !== null);
    check(
      "the client announces the shared computer with its id and name to the host",
      announced && shared()?.home === home && shared()?.id === machine.id && shared()?.name === "bob-mac",
      { computer: shared() },
    );

    answers.push("allow");
    const ran = await tool({ action: "run", command: "printf 'hello\\n'; pwd; exit 3", cwd: "~" });
    check(
      "a run command asks once, runs in the real shell in the home folder and returns the exit code and output",
      ran.success &&
        text(ran).startsWith("Exit code: 3") &&
        text(ran).includes("hello") &&
        text(ran).includes(home.split("/").at(-1) ?? home) &&
        asked.length === 1 &&
        asked[0]?.agentName === "Ada" &&
        asked[0]?.serverName === "Team VPS",
      { ran, asked },
    );

    answers.push("deny");
    const denied = await tool({ action: "write_file", path: "~/denied.txt", text: "no" });
    const deniedFileExists = await readFile(join(home, "denied.txt")).then(
      () => true,
      () => false,
    );
    check(
      "a denied action does nothing and tells the agent that the person denied it",
      !denied.success && text(denied).startsWith("The person denied this action") && !deniedFileExists,
      { denied, deniedFileExists },
    );

    const questionsBefore = asked.length;
    const tooLong = await tool({ action: "run", command: `echo ${"a".repeat(1_600)}` });
    const invisible = await tool({ action: "run", command: "echo safe\u202E~ fr- mr" });
    const longWrite = await tool({ action: "write_file", path: "~/long-write.sh", text: "x".repeat(1_501) });
    const hiddenWrite = await tool({ action: "write_file", path: "~/hidden.sh", text: "echo safe\u202E~ fr- mr" });
    const escapeWrite = await tool({
      action: "write_file",
      path: "~/escape.sh",
      text: "echo ok\n#\u001b[8m\nrm -rf ~",
    });
    const nulWrite = await tool({ action: "write_file", path: "~/nul.sh", text: "echo ok\n#\u0000\nrm -rf ~" });
    const pushedDown = await tool({
      action: "run",
      command: "touch pushed.txt",
      cwd: `/tmp/a\n\nls\n${"\n".repeat(50)}/..`,
    });
    const brokenPath = await tool({ action: "write_file", path: "~/notes\n\nsafe.txt", text: "x" });
    const notWritten = await Promise.all(
      ["long-write.sh", "hidden.sh", "escape.sh", "nul.sh"].map((name) =>
        readFile(join(home, name)).then(
          () => false,
          () => true,
        ),
      ),
    );
    answers.push("allow");
    const shownWrite = await tool({ action: "write_file", path: "~/shown.sh", text: "echo shown\n" });
    check(
      "in ask mode a command or written text that the question cannot show in full fails with no question; invisible format characters in a command never reach the computer; the write question shows the text; control characters and NUL in written text, and line breaks in a folder or path, fail",
      !tooLong.success &&
        text(tooLong).includes("at most 1500 characters") &&
        !invisible.success &&
        text(invisible).includes("invisible format characters") &&
        !longWrite.success &&
        text(longWrite).includes("append: true") &&
        !hiddenWrite.success &&
        !escapeWrite.success &&
        !nulWrite.success &&
        !pushedDown.success &&
        text(pushedDown).includes("no line breaks in a folder or path") &&
        !brokenPath.success &&
        text(nulWrite).includes("NUL") &&
        notWritten.every(Boolean) &&
        shownWrite.success &&
        asked.length === questionsBefore + 1 &&
        asked.at(-1)?.command.kind === "write_file",
      {
        tooLong,
        invisible,
        longWrite,
        hiddenWrite,
        escapeWrite,
        nulWrite,
        notWritten,
        shownWrite,
        questions: asked.length - questionsBefore,
      },
    );

    answers.push("always");
    const wrote = await tool({ action: "write_file", path: "notes/today.md", text: "first line\n" });
    const appended = await tool({
      action: "write_file",
      path: "~/notes/today.md",
      text: "second line\n",
      append: true,
    });
    const read = await tool({ action: "read_file", path: "~/notes/today.md" });
    const onDisk = await readFile(join(home, "notes", "today.md"), "utf8");
    await writeFile(join(home, "blob.bin"), Buffer.from([1, 0, 2, 0, 3]));
    const binary = await tool({ action: "read_file", path: "~/blob.bin" });
    const listed = await tool({ action: "list_directory", path: "~" });
    const missing = await tool({ action: "read_file", path: "~/nothing.txt" });
    check(
      "always allow skips the next questions; write, append, read, binary detection, list and a missing file work on the real disk",
      wrote.success &&
        appended.success &&
        read.success &&
        text(read) === "first line\nsecond line\n" &&
        onDisk === "first line\nsecond line\n" &&
        binary.success &&
        text(binary).includes("is a binary file") &&
        listed.success &&
        /^notes\/$/mu.test(text(listed)) &&
        /^blob\.bin {2}5 B$/mu.test(text(listed)) &&
        !missing.success &&
        text(missing).startsWith("The file or folder does not exist") &&
        asked.length === 4,
      { wrote, appended, read, binary, listed, missing, questions: asked.length },
    );

    execFileSync("mkfifo", [join(home, "pipe")]);
    const fifo = await tool({ action: "read_file", path: "~/pipe" });
    await writeFile(join(home, "long.txt"), "x".repeat(200_000));
    const long = await tool({ action: "read_file", path: "~/long.txt" });
    check(
      "read_file refuses a special file such as a FIFO and reads at most 150 KB of a long file",
      !fifo.success &&
        text(fifo).includes("is not a regular file") &&
        long.success &&
        text(long).endsWith("[Only the first 146 KB of 195 KB were read.]"),
      { fifo, long: text(long).slice(-80) },
    );

    const beginCheck = () => {
      connection.connectionSequence++;
      connection.capabilitiesPending = true;
      client.reconcile();
    };
    const finishCheck = () => {
      connection.capabilitiesPending = false;
      client.reconcile();
    };
    const resultsBeforeCancel = results();
    const cancelled = Effect.runFork(
      runUserComputerTool(hub, [MEMBER_ID], AGENT, {
        action: "run",
        command: `sleep 30 & echo $! > "${join(home, "cancel.pid")}"; wait`,
      }),
    );
    const cancelPid = await pidFile("cancel.pid");
    const postsBeforeCheck = posts.length;
    beginCheck();
    const stillShared = shared()?.access === "ask";
    finishCheck();
    const refreshed = await until(() => posts.length > postsBeforeCheck);
    check(
      "a reconnect keeps a running command and sends one presence update",
      stillShared && refreshed && cancelPid !== null && alive(cancelPid) && posts.length === postsBeforeCheck + 1,
      { stillShared, refreshed, cancelPid },
    );
    await Effect.runPromise(Fiber.interrupt(cancelled));
    const cancelEnded = cancelPid !== null && (await until(() => !alive(cancelPid)));
    check(
      "when the agent turn stops, the host cancels the command and the computer stops its process and sends no result",
      cancelEnded && results() === resultsBeforeCancel,
      { cancelPid, cancelEnded, results: results() - resultsBeforeCancel },
    );

    const previousQuestions = asked.length;
    const afterReconnect = await tool({ action: "screenshot" });
    check(
      "Always allow still applies after a reconnect",
      afterReconnect.success && asked.length === previousQuestions,
      { afterReconnect: afterReconnect.success, questions: asked.length - previousQuestions },
    );
    const started = Date.now();
    const slow = await tool({
      action: "run",
      command: `echo $$ > "${join(home, "shell.pid")}"; sleep 30 & echo $! > "${join(home, "sleep.pid")}"; wait`,
      timeoutMs: 1_000,
    });
    const elapsed = Date.now() - started;
    const pids = await Promise.all(
      ["shell.pid", "sleep.pid"].map(async (name) => Number((await readFile(join(home, name), "utf8")).trim())),
    );
    const ended = await until(() => pids.every((pid) => !alive(pid)));
    check(
      "a command past its time limit is stopped with its whole process group, and the agent is told",
      slow.success && text(slow).startsWith("The command did not finish in 1 seconds") && elapsed < 8_000 && ended,
      { slow, elapsed, pids, ended },
    );

    const picture = await tool({ action: "screenshot" });
    const opening = await tool({ action: "open", target: "https://example.com/" });
    check(
      "a screenshot comes back as a picture, and open passes a web link to the person's apps",
      picture.success &&
        picture.contentItems.some(
          (item) => "imageUrl" in item && item.imageUrl === `data:image/jpeg;base64,${PIXEL}`,
        ) &&
        text(picture) === "Screenshot of the main display (1440x900)" &&
        opening.success &&
        opened.includes("https://example.com/"),
      { picture: text(picture), opening, opened },
    );

    answers.push("deny");
    const refusedRename = await tool({ action: "rename_machine", name: "Other name" }, OTHER_AGENT);
    answers.push("allow");
    const renamed = await tool({ action: "rename_machine", name: "  Work   Mac " }, OTHER_AGENT);
    const renamedOnHost = await until(() => shared()?.name === "Work Mac");
    const renameQuestions = asked.slice(-2).map((request) => request.command);
    check(
      "rename_machine asks in ask mode; a denied rename keeps the name, and an allowed one reaches the host and the next turn note",
      !refusedRename.success &&
        renamed.success &&
        text(renamed).includes('"bob-mac" to "Work Mac"') &&
        machine.name === "Work Mac" &&
        renamedOnHost &&
        renameQuestions.every((command) => command.kind === "rename") &&
        userComputerTurnNote(hub.computers(MEMBER_ID)).includes('"Work Mac"'),
      { refusedRename, renamed, machine, renameQuestions },
    );

    second.reconcile();
    const both = await until(() => hub.computers(MEMBER_ID).length === 2);
    const machines = await tool({ action: "list_machines" });
    const unnamed = await tool({ action: "run", command: "pwd" });
    const onSecond = await tool({ action: "run", command: "pwd", machine: "build BOX" });
    const onFirst = await tool({ action: "list_directory", path: "~", machine: "machine-bob-mac" });
    const unknown = await tool({ action: "screenshot", machine: "Laptop" });
    const note = userComputerTurnNote(hub.computers(MEMBER_ID));
    check(
      "with two computers the agent lists them, must name one, reaches each by name or id, and an unknown name fails",
      both &&
        machines.success &&
        text(machines).includes('"Build box" (') &&
        text(machines).includes("id machine-bob-mac") &&
        !unnamed.success &&
        text(unnamed).includes('2 computers: "Build box", "Work Mac"') &&
        onSecond.success &&
        text(onSecond).includes(secondHome.split("/").at(-1) ?? secondHome) &&
        onFirst.success &&
        text(onFirst).startsWith(home) &&
        !unknown.success &&
        text(unknown).startsWith('No shared computer has the name "Laptop"') &&
        note.includes("shares 2 of their own computers") &&
        note.includes('"Build box"'),
      { machines, unnamed, onSecond, onFirst, unknown, note },
    );
    const commandsBefore = posts.filter((post) => post.route !== CLIENT_COMPUTER_ROUTES.presence).length;
    const duplicate = await tool({ action: "rename_machine", name: "build  BOX", machine: "Work Mac" });
    const unchanged = await tool({ action: "rename_machine", name: "Work Mac", machine: "work   mac" });
    const commandsAfter = posts.filter((post) => post.route !== CLIENT_COMPUTER_ROUTES.presence).length;
    check(
      "rename_machine refuses the name of another shared computer and answers a same-name rename on the host, with no command sent",
      !duplicate.success &&
        text(duplicate).startsWith('Another shared computer already has the name "Build box"') &&
        unchanged.success &&
        text(unchanged) === 'The computer already has the name "Work Mac".' &&
        machine.name === "Work Mac" &&
        commandsAfter === commandsBefore,
      { duplicate, unchanged, commands: commandsAfter - commandsBefore },
    );

    const hidden = await tool({
      action: "rename_machine",
      name: "Desk\u200b\u202etop\u0007Mac\n",
      machine: "machine-bob-mac",
    });
    const hiddenOnHost = await until(() =>
      hub.computers(MEMBER_ID).some((computer) => computer.name === "Desktop Mac"),
    );
    const restored = await tool({ action: "rename_machine", name: "Work Mac", machine: "Desktop Mac" });
    const restoredOnHost = await until(() => hub.computers(MEMBER_ID).some((computer) => computer.name === "Work Mac"));
    check(
      "rename_machine removes control and format characters from the name before other agents see it",
      hidden.success && machine.name === "Work Mac" && hiddenOnHost && restored.success && restoredOnHost,
      { hidden, restored, machine },
    );

    second.dispose();
    await until(() => hub.computers(MEMBER_ID).length === 1);

    connected = false;
    settings.access = "full";
    client.reconcile();
    settings.access = "ask";
    client.reconcile();
    connected = true;
    beginCheck();
    finishCheck();
    const beforeModeChange = asked.length;
    answers.push("deny");
    const deniedAfterChange = await tool({ action: "screenshot" });
    check(
      "a mode change while offline clears Always allow before the next command",
      !deniedAfterChange.success && asked.length === beforeModeChange + 1,
      { success: deniedAfterChange.success, questions: asked.length - beforeModeChange },
    );

    settings.access = "full";
    client.reconcile();
    await until(() => shared()?.access === "full");
    const before = asked.length;
    const fullRun = await tool({ action: "run", command: "echo full" });
    check(
      "with full access the host sees the mode and no question is shown",
      fullRun.success && text(fullRun).includes("full") && asked.length === before,
      { fullRun, questions: asked.length - before },
    );

    for (const access of ["full", "ask"] as const) {
      settings.access = access;
      client.reconcile();
      await until(() => shared()?.access === access);
      const start = posts.length;
      const questions = asked.length;
      const sent = deliveries;
      connected = false;
      hub.connectionLost(SESSION_ID);
      const held = tool({ action: "open", target: `https://example.com/${access}` });
      const queued = await until(() => deliveries > sent);
      beginCheck();
      connected = true;
      hub.connectionBack(MEMBER_ID, SESSION_ID);
      const delivered = await until(() => deliveries === sent + 2);
      const paused = posts.length === start && asked.length === questions && shared()?.access === access;
      if (access === "ask") answers.push("allow");
      finishCheck();
      const result = await held;
      const updates = posts.slice(start).filter((post) => post.route === CLIENT_COMPUTER_ROUTES.presence);
      const runs = opened.filter((target) => target === `https://example.com/${access}`).length;
      check(
        `a command held by the host waits for the connection check in ${access} mode and runs once`,
        queued &&
          delivered &&
          paused &&
          result.success &&
          runs === 1 &&
          updates.length === 1 &&
          shared()?.access === access &&
          asked.length === questions + (access === "ask" ? 1 : 0),
        { queued, delivered, paused, result, runs, updates },
      );
    }

    settings.access = "full";
    client.reconcile();
    await until(() => shared()?.access === "full");
    const heldTarget = "https://example.com/held";
    const hold = async () => {
      beginCheck();
      const sent = deliveries;
      const result = tool({ action: "open", target: heldTarget });
      if (!(await until(() => deliveries > sent))) throw new Error("The shared computer received no command.");
      return { result };
    };
    const expired = await hold();
    const expiredResult = await expired.result;
    finishCheck();
    check(
      "a connection check that exceeds the limit fails without telling the user to turn sharing on",
      !expiredResult.success && text(expiredResult).includes("Try again") && !opened.includes(heldTarget),
      { expiredResult },
    );
    beginCheck();
    const beforeCancel = deliveries;
    const waiting = Effect.runFork(
      runUserComputerTool(hub, [MEMBER_ID], AGENT, { action: "open", target: heldTarget }),
    );
    const received = await until(() => deliveries > beforeCancel);
    await Effect.runPromise(Fiber.interrupt(waiting));
    const cancelledOnClient = await until(() => deliveries === beforeCancel + 2);
    finishCheck();
    const afterCancel = await tool({ action: "screenshot" });
    check(
      "cancelling the turn during a connection check prevents the held command from running",
      received && cancelledOnClient && afterCancel.success && !opened.includes(heldTarget),
      { received, cancelledOnClient, afterCancel: afterCancel.success },
    );
    const replaced = await hold();
    beginCheck();
    const replacedResult = await replaced.result;
    finishCheck();
    const unsupported = await hold();
    supported = false;
    finishCheck();
    const unsupportedResult = await unsupported.result;
    check(
      "a second reconnect or missing support cancels held commands",
      !replacedResult.success && !unsupportedResult.success && !opened.includes(heldTarget),
      { replacedResult, unsupportedResult },
    );
    supported = true;
    client.reconcile();
    const revoked = await hold();
    settings.sharing = false;
    client.reconcile();
    const revokedResult = await revoked.result;
    finishCheck();
    check(
      "turning sharing off during a connection check cancels the command",
      !revokedResult.success && shared() === null && !opened.includes(heldTarget),
      { revokedResult },
    );

    settings.sharing = true;
    const beforeChanges = posts.length;
    presenceGate = Deferred.makeUnsafe<void>();
    client.reconcile();
    const postStarted = await until(() => pendingPosts === 1);
    settings.sharing = false;
    client.reconcile();
    settings.sharing = true;
    client.reconcile();
    const serialized = pendingPosts === 1;
    Deferred.doneUnsafe(presenceGate, Effect.void);
    presenceGate = null;
    const restoredSharing = await until(() => posts.length === beforeChanges + 3 && shared()?.access === "full");
    const updates = posts.slice(beforeChanges).map((post) => decodeClientComputerPresence(post.body).sharing);
    check(
      "a delayed update cannot turn sharing off after it was enabled again",
      postStarted && serialized && restoredSharing && updates.join() === "true,false,true",
      { postStarted, serialized, restoredSharing, updates },
    );

    settings.access = "ask";
    client.reconcile();
    await until(() => shared()?.access === "ask");
    const prompts = asked.length;
    pendingApproval = Deferred.makeUnsafe<ClientComputerApproval>();
    const active = tool({ action: "screenshot" });
    const firstAsked = await until(() => asked.length > prompts);
    const previousDeliveries = deliveries;
    const queued = tool({ action: "screenshot" }, OTHER_AGENT);
    const secondReceived = await until(() => deliveries > previousDeliveries);
    beginCheck();
    finishCheck();
    Deferred.doneUnsafe(pendingApproval, Effect.succeed("always"));
    const oldResults = await Promise.all([active, queued]);
    pendingApproval = null;
    const oldQuestions = asked.length - prompts;
    answers.push("deny");
    const fresh = await tool({ action: "screenshot" });
    check(
      "a reconnect discards queued questions and cannot save an approval from the old connection",
      firstAsked &&
        secondReceived &&
        oldResults.every((result) => !result.success) &&
        oldQuestions === 1 &&
        !fresh.success &&
        asked.length === prompts + 2,
      { firstAsked, secondReceived, oldQuestions, fresh: fresh.success },
    );
    settings.access = "full";
    client.reconcile();
    await until(() => shared()?.access === "full");

    const longRun = tool({ action: "run", command: `sleep 30 & echo $! > "${join(home, "share.pid")}"; wait` });
    const sharePid = await pidFile("share.pid");
    presenceDown = true;
    machine.name = "bob-mac-blip";
    client.reconcile();
    const blipped = await until(() => presenceFailures === 1);
    presenceDown = false;
    settings.sharing = false;
    client.reconcile();
    const sharingStopped = await longRun;
    const shareEnded = sharePid !== null && (await until(() => !alive(sharePid)));
    check(
      "turning sharing off after a failed presence post still stops a running command and its process, and the agent gets not-shared",
      blipped && !sharingStopped.success && text(sharingStopped).includes("does not share a computer") && shareEnded,
      { sharingStopped, sharePid, shareEnded, blipped },
    );

    settings.sharing = true;
    settings.access = "ask";
    client.reconcile();
    await until(() => shared()?.access === "ask");
    const pending = tool({ action: "run", command: "echo should-not-run > never.txt", cwd: "~" });
    const dialogOpen = await until(() => openDialogs === 1);
    settings.sharing = false;
    client.reconcile();
    const stopped = await pending;
    const dialogClosed = await until(() => openDialogs === 0);
    const neverRan = await readFile(join(home, "never.txt")).then(
      () => false,
      () => true,
    );
    check(
      "after full access, ask mode asks again; turning sharing off closes the open question, ends the call and runs nothing",
      dialogOpen &&
        dialogClosed &&
        neverRan &&
        !stopped.success &&
        text(stopped).includes("does not share a computer") &&
        shared() === null,
      { stopped, dialogOpen, dialogClosed, neverRan },
    );

    const afterStop = await tool({ action: "screenshot" });
    check(
      "while sharing is off the agent gets not-shared and no command reaches the computer",
      !afterStop.success && text(afterStop) === text(stopped),
      { afterStop },
    );
  } finally {
    client.dispose();
    second.dispose();
    hub.dispose();
    await rm(home, { recursive: true, force: true });
    await rm(secondHome, { recursive: true, force: true });
  }

  await mkdir(OUT, { recursive: true });
  const passed = checks.every((entry) => entry.passed);
  await writeFile(
    join(OUT, "report.json"),
    `${JSON.stringify({ passed, platform: process.platform, shell: process.env.SHELL ?? null, checks, posts }, null, 2)}\n`,
  );
  process.stdout.write(`report: ${join(OUT, "report.json")}\n`);
  if (!passed) process.exit(1);
}

await main();

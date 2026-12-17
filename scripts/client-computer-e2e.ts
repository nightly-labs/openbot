import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type {
  ClientComputerAccess,
  ClientComputerDelegation,
} from "@openbot/contracts/team-protocol/client-computer-v1";
import {
  CLIENT_COMPUTER_EVENT,
  CLIENT_COMPUTER_ROUTES,
  decodeClientComputerAnswer,
  decodeClientComputerPresence,
} from "@openbot/contracts/team-protocol/client-computer-v1";
import { Effect, Fiber } from "effect";
import {
  delegatedComputerTurnNote,
  runUserComputerTool,
  userComputerTurnNote,
} from "../src/backend/agent/client-computer-tools";
import {
  type ClientComputerApproval,
  type ClientComputerApprovalRequest,
  ClientComputerClient,
} from "../src/main/client-computer-client";
import { ClientComputerHub } from "../src/main/client-computer-hub";

const ROOT = resolve(import.meta.dirname, "..");
const OUT = join(ROOT, ".openbot-build", "client-computer-e2e");
const SERVER_ID = "server-vps";
const MEMBER_ID = "member-bob";
const SESSION_ID = "session-bob-desktop";
const SECOND_SESSION_ID = "session-bob-linux";
const AGENT = { id: "agent-ada", name: "Ada" };
const OTHER_AGENT = { id: "agent-max", name: "Max" };
const HIDDEN_AGENT = { id: "agent-eve", name: "Eve" };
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

async function main() {
  const home = await mkdtemp(join(tmpdir(), "openbot-client-computer-"));
  const settings: { sharing: boolean; access: ClientComputerAccess; delegation: ClientComputerDelegation | null } = {
    sharing: true,
    access: "ask",
    delegation: null,
  };
  const hub = new ClientComputerHub(
    { presenceMs: 60_000, reconnectMs: 3_000, waitMs: () => 15_000 },
    () => null,
    (memberId, agentId) => memberId === MEMBER_ID && agentId !== HIDDEN_AGENT.id,
  );
  const posts: { route: string; body: unknown; accepted: boolean }[] = [];
  const asked: ClientComputerApprovalRequest[] = [];
  const answers: Answer[] = [];
  const opened: string[] = [];
  let openDialogs = 0;
  let presenceDown = false;
  let presenceFailures = 0;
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
      computerUseHost: () => false,
      access: (serverId) => (serverId === SERVER_ID && settings.sharing ? settings.access : null),
      delegation: (serverId) => (serverId === SERVER_ID && settings.sharing ? settings.delegation : null),
      serverName: () => "Team VPS",
      post: (_serverId, route, body) =>
        Effect.try({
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
        }),
    },
    {
      approve: (request, signal) => {
        asked.push(request);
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
      computerUseHost: () => false,
      access: () => "full",
      delegation: () => null,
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
    if (sessionId === SESSION_ID) client.receive(SERVER_ID, event);
    else if (sessionId === SECOND_SESSION_ID) second.receive(SERVER_ID, event);
    else return false;
    return true;
  });
  const tool = (args: unknown, agent = AGENT) => Effect.runPromise(runUserComputerTool(hub, [MEMBER_ID], agent, args));
  const delegatedTool = (args: unknown, agent = AGENT) =>
    Effect.runPromise(runUserComputerTool(hub, [], agent, args, true));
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

    const resultsBeforeCancel = results();
    const cancelled = Effect.runFork(
      runUserComputerTool(hub, [MEMBER_ID], AGENT, {
        action: "run",
        command: `sleep 30 & echo $! > "${join(home, "cancel.pid")}"; wait`,
      }),
    );
    const cancelPid = await pidFile("cancel.pid");
    await Effect.runPromise(Fiber.interrupt(cancelled));
    const cancelEnded = cancelPid !== null && (await until(() => !alive(cancelPid)));
    check(
      "when the agent turn stops, the host cancels the command and the computer stops its process and sends no result",
      cancelEnded && results() === resultsBeforeCancel,
      { cancelPid, cancelEnded, results: results() - resultsBeforeCancel },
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

    settings.sharing = true;
    settings.access = "full";
    settings.delegation = null;
    client.reconcile();
    await until(() => shared()?.access === "full");
    const offByDefault = await delegatedTool({ action: "run", command: "echo default" });
    const notDelegatedTurn = await Effect.runPromise(
      runUserComputerTool(hub, [], AGENT, { action: "run", command: "echo routine" }),
    );
    check(
      "by default a routine, channel task or agent request gets no shared computer, and no command reaches it",
      !offByDefault.success &&
        text(offByDefault).startsWith("No person sent this work") &&
        !notDelegatedTurn.success &&
        text(notDelegatedTurn).includes("does not share a computer") &&
        hub.delegatedComputers(AGENT.id).length === 0 &&
        shared()?.delegation === undefined,
      { offByDefault, notDelegatedTurn },
    );

    settings.delegation = { agents: [AGENT.id] };
    client.reconcile();
    await until(() => shared()?.delegation !== undefined);
    const resultsBeforeDelegated = results();
    const nameBeforeDelegated = machine.name;
    const delegatedRun = await delegatedTool({ action: "run", command: "echo delegated" });
    const lastAnswer = posts.filter((post) => post.route === CLIENT_COMPUTER_ROUTES.result).at(-1);
    const otherAgent = await delegatedTool({ action: "run", command: "echo other" }, OTHER_AGENT);
    const delegatedRename = await delegatedTool({ action: "rename_machine", name: "Taken over" });
    const delegatedMachines = await delegatedTool({ action: "list_machines" });
    const delegatedNote = delegatedComputerTurnNote(hub.delegatedComputers(AGENT.id).map((entry) => entry.computer));
    check(
      "with chosen agents only the chosen agent uses the computer in a turn that no person sent; another agent and a rename are refused",
      delegatedRun.success &&
        text(delegatedRun).includes("delegated") &&
        results() === resultsBeforeDelegated + 1 &&
        lastAnswer?.accepted === true &&
        !otherAgent.success &&
        text(otherAgent).startsWith("No person sent this work") &&
        !delegatedRename.success &&
        text(delegatedRename).startsWith("rename_machine needs a request") &&
        machine.name === nameBeforeDelegated &&
        delegatedMachines.success &&
        text(delegatedMachines).includes("id machine-bob-mac") &&
        delegatedNote.startsWith("No person sent this message.") &&
        delegatedNote.includes(`"${nameBeforeDelegated}"`),
      { delegatedRun, otherAgent, delegatedRename, delegatedMachines, delegatedNote },
    );

    settings.access = "ask";
    client.reconcile();
    await until(() => shared()?.access === "ask");
    const questionsBeforeDelegated = asked.length;
    answers.push("allow");
    const askedRun = await delegatedTool({ action: "run", command: "echo asked" });
    answers.push("deny");
    const deniedRun = await delegatedTool({ action: "write_file", path: "~/delegated-denied.txt", text: "no" });
    const deniedMissing = await readFile(join(home, "delegated-denied.txt")).then(
      () => false,
      () => true,
    );
    check(
      "in ask mode a delegated action still asks the person, the question says that no person sent it, and a denial is final",
      askedRun.success &&
        asked.length === questionsBeforeDelegated + 2 &&
        asked.at(-2)?.delegated === true &&
        asked.at(-1)?.delegated === true &&
        asked.at(-2)?.agentName === "Ada" &&
        !deniedRun.success &&
        text(deniedRun).startsWith("The person denied this action") &&
        deniedMissing,
      { askedRun, deniedRun, questions: asked.slice(questionsBeforeDelegated) },
    );

    settings.access = "full";
    settings.delegation = { agents: "all" };
    client.reconcile();
    await until(() => shared()?.access === "full" && shared()?.delegation?.agents === "all");
    const allOther = await delegatedTool({ action: "run", command: "echo all" }, OTHER_AGENT);
    const hiddenAgent = await delegatedTool({ action: "run", command: "echo hidden" }, HIDDEN_AGENT);
    check(
      "all agents lets every agent that the member can use reach the computer, and not an agent that the member cannot use",
      allOther.success &&
        text(allOther).includes("all") &&
        !hiddenAgent.success &&
        text(hiddenAgent).startsWith("No person sent this work"),
      { allOther, hiddenAgent },
    );

    settings.delegation = { agents: [AGENT.id] };
    client.reconcile();
    await until(() => shared()?.delegation?.agents !== "all");
    const forgedId = "forged-delegated-command";
    client.receive(SERVER_ID, {
      type: CLIENT_COMPUTER_EVENT,
      id: forgedId,
      agentId: OTHER_AGENT.id,
      agentName: OTHER_AGENT.name,
      agentColor: null,
      command: { kind: "run", command: "touch forged.txt", cwd: home, timeoutMs: 5_000 },
      delegated: true,
    });
    const forgedResult = () =>
      posts
        .filter((post) => post.route === CLIENT_COMPUTER_ROUTES.result)
        .map((post) => decodeClientComputerAnswer(post.body))
        .find((answer) => answer.id === forgedId);
    const forgedAnswered = await until(() => forgedResult() !== undefined);
    const forgedAnswer = forgedResult();
    const forgedMissing = await readFile(join(home, "forged.txt")).then(
      () => false,
      () => true,
    );
    check(
      "the computer itself refuses a delegated command for an agent that the member did not choose, also when the host sends it",
      forgedAnswered && forgedAnswer?.ok === false && forgedAnswer.code === "not-shared" && forgedMissing,
      { forgedAnswer, forgedMissing },
    );

    const delegatedLong = delegatedTool({
      action: "run",
      command: `sleep 30 & echo $! > "${join(home, "delegated.pid")}"; wait`,
    });
    const delegatedPid = await pidFile("delegated.pid");
    settings.sharing = false;
    client.reconcile();
    const delegatedStopped = await delegatedLong;
    const delegatedEnded = delegatedPid !== null && (await until(() => !alive(delegatedPid)));
    const afterOff = await delegatedTool({ action: "screenshot" });
    check(
      "turning sharing off stops a running delegated command and its process and ends all delegated use",
      !delegatedStopped.success &&
        delegatedEnded &&
        !afterOff.success &&
        text(afterOff).startsWith("No person sent this work") &&
        hub.delegatedComputers(AGENT.id).length === 0,
      { delegatedStopped, delegatedPid, delegatedEnded, afterOff },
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

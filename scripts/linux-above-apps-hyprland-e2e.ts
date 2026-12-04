import assert from "node:assert/strict";
import { type ChildProcess, spawn, spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { createServer, type Server, type Socket } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createInterface } from "node:readline";
import { Schema } from "effect";
import { withoutElectronRuntimeFlags } from "./electron-spawn-env";
import { once, until } from "./linux-above-apps-e2e";

const ROOT = resolve(import.meta.dirname, "..");
const OUT = join(ROOT, ".openbot-build", "linux-above-apps-hyprland");
const SIGNATURE = "e2e_hyprland";
const DISPLAY = ":97";
const OVERLAY = "abc123";
const MAIN_WINDOW = "cafe01";
const OTHER_APP = "beef02";
const BACKGROUND = "d00d03";
const STRANGER = "f00d04";
const BACKGROUND_TITLE = "OpenBot background";

const decodeShown = Schema.decodeUnknownSync(
  Schema.fromJsonString(Schema.Struct({ pid: Schema.Number, width: Schema.Number, height: Schema.Number })),
);
const decodeRecord = Schema.decodeUnknownSync(
  Schema.fromJsonString(
    Schema.Struct({
      role: Schema.Literals(["parent", "child"]),
      pid: Schema.optional(Schema.Number),
      overrideKept: Schema.optional(Schema.Boolean),
      restarted: Schema.optional(Schema.Boolean),
      reason: Schema.optional(Schema.String),
      platform: Schema.String,
      argv: Schema.optional(Schema.Array(Schema.String)),
    }),
  ),
);
type RestartRecord = typeof decodeRecord extends (input: unknown) => infer A ? A : never;

function electronPath(): string {
  return join(
    ROOT,
    "node_modules",
    "electron",
    "dist",
    readFileSync(join(ROOT, "node_modules", "electron", "path.txt"), "utf8").trim(),
  );
}

function buildHarness(): string {
  const bundle = join(OUT, "harness.cjs");
  const build = spawnSync(process.execPath, [
    "build",
    join(ROOT, "scripts", "linux-above-apps-hyprland-harness.ts"),
    "--target=node",
    "--format=cjs",
    "--external=electron",
    `--outfile=${bundle}`,
  ]);
  assert.equal(build.status, 0, `bun build failed: ${build.stderr.toString()}`);
  return bundle;
}

function readRecords(file: string): RestartRecord[] {
  if (!existsSync(file)) return [];
  return readFileSync(file, "utf8")
    .split("\n")
    .filter(Boolean)
    .map((line) => decodeRecord(line));
}

async function restartScenario(
  bundle: string,
  environment: NodeJS.ProcessEnv,
  name: string,
  markers: readonly string[],
): Promise<RestartRecord[]> {
  const userData = join(OUT, `user-data-${name}`);
  await mkdir(userData, { recursive: true });
  for (const marker of markers) await writeFile(join(userData, marker), "");
  const report = join(OUT, `restart-${name}.jsonl`);
  const parent = spawn(
    electronPath(),
    [bundle, `--user-data-dir=${userData}`, "--no-sandbox", "--ozone-platform=wayland"],
    {
      env: {
        ...environment,
        XDG_SESSION_TYPE: "wayland",
        OPENBOT_E2E_SCENARIO: "restart",
        OPENBOT_E2E_REPORT: report,
      },
      stdio: "ignore",
    },
  );
  await once(parent);
  const parentRecord = await until(() => readRecords(report)[0], `the ${name} start`);
  if (parentRecord.restarted) await until(() => readRecords(report).length >= 2 && true, `the ${name} restart`);
  const records = readRecords(report);
  for (const record of records) if (record.pid !== undefined) await stopDetached(record.pid);
  return records;
}

async function stopDetached(pid: number): Promise<void> {
  const alive = () => {
    try {
      process.kill(pid, 0);
      return true;
    } catch {
      return false;
    }
  };
  if (!alive()) return;
  process.kill(pid, "SIGTERM");
  await until(() => !alive(), `the restarted process ${pid} to stop`);
}

interface FakeHyprland {
  requests: string[];
  events: Socket[];
  clients: unknown[];
  refuse: Set<string>;
  config: "lua" | "classic";
  close: () => Promise<void>;
}

function fakeAnswer(fake: FakeHyprland, text: string): string {
  if (text === "j/clients") return JSON.stringify(fake.clients);
  if (fake.refuse.has(text)) return "error: refused by the test";
  const argument = text.slice("dispatch ".length);
  const luaForm = argument.startsWith("hl.dsp.");
  if (fake.config === "classic") return luaForm ? "Invalid dispatcher" : "ok";
  if (luaForm) return "ok";
  return `[string "return hl.dispatch(${argument})"]:1: ')' expected near 'address'\n\n → Note: dispatch in lua is a shorthand for hl.dispatch(...), your syntax might need to be updated.`;
}

function luaCommands(address: string): string[] {
  const window = `window = "address:0x${address}"`;
  return [
    `dispatch hl.dsp.window.pin({ action = "on", ${window} })`,
    `dispatch hl.dsp.window.set_prop({ prop = "no_blur", value = "1", ${window} })`,
    `dispatch hl.dsp.window.set_prop({ prop = "no_shadow", value = "1", ${window} })`,
  ];
}

async function startFakeHyprland(directory: string): Promise<FakeHyprland> {
  await mkdir(directory, { recursive: true });
  const fake: FakeHyprland = {
    requests: [],
    events: [],
    clients: [],
    refuse: new Set(),
    config: "lua",
    close: async () => {},
  };
  const commands = createServer((socket) => {
    let text = "";
    socket.on("data", (chunk) => {
      text += chunk.toString("utf8");
    });
    socket.on("end", () => {
      fake.requests.push(text);
      socket.end(fakeAnswer(fake, text));
    });
  });
  const events = createServer((socket) => {
    fake.events.push(socket);
    socket.on("error", () => undefined);
  });
  const listen = (server: Server, path: string) => new Promise<void>((done) => server.listen(path, () => done()));
  await listen(commands, join(directory, ".socket.sock"));
  await listen(events, join(directory, ".socket2.sock"));
  fake.close = async () => {
    for (const socket of fake.events) socket.destroy();
    await new Promise((done) => commands.close(done));
    await new Promise((done) => events.close(done));
  };
  return fake;
}

function client(address: string, pid: number, size: readonly [number, number], pinned: boolean) {
  return { address: `0x${address}`, pid, xwayland: true, pinned, size, at: [100, 100], class: "openbot" };
}

function titledClient(address: string, pid: number, title: string, focusHistoryID: number, workspace = 1) {
  return {
    ...client(address, pid, [640, 400], false),
    xwayland: false,
    title,
    focusHistoryID,
    mapped: true,
    hidden: false,
    workspace: { id: workspace, name: `${workspace}` },
  };
}

function backgroundLuaCommands(address: string, previous: string): string[] {
  const window = `window = "address:0x${address}"`;
  const prop = (name: string, value: string) =>
    `dispatch hl.dsp.window.set_prop({ prop = "${name}", value = "${value}", ${window} })`;
  return [
    prop("no_focus", "1"),
    prop("border_size", "0"),
    prop("no_shadow", "1"),
    prop("no_blur", "1"),
    prop("no_anim", "1"),
    prop("no_dim", "1"),
    `dispatch hl.dsp.window.resize({ x = 1, y = 1, ${window} })`,
    `dispatch hl.dsp.focus({ window = "address:0x${previous}" })`,
  ];
}

interface Harness {
  process: ChildProcess;
  shown: typeof decodeShown extends (input: unknown) => infer A ? A : never;
  log: () => string;
}

async function startHarness(
  bundle: string,
  environment: NodeJS.ProcessEnv,
  runtime: string,
  scenario: string,
): Promise<Harness> {
  const child = spawn(
    electronPath(),
    [bundle, `--user-data-dir=${join(OUT, `user-data-${scenario}`)}`, "--no-sandbox", "--ozone-platform=x11"],
    {
      env: {
        ...environment,
        HYPRLAND_INSTANCE_SIGNATURE: SIGNATURE,
        XDG_RUNTIME_DIR: runtime,
        OPENBOT_E2E_SCENARIO: scenario,
      },
      stdio: ["pipe", "pipe", "pipe"],
    },
  );
  let log = "";
  child.stderr?.on("data", (chunk: Buffer) => {
    log += chunk.toString("utf8");
  });
  const output = child.stdout;
  assert.ok(output, "the harness has a stdout pipe");
  let shownLine: string | undefined;
  createInterface({ input: output }).on("line", (line) => {
    if (line.startsWith("@@shown ")) shownLine = line.slice(8);
  });
  const shown = decodeShown(await until(() => shownLine, `the ${scenario} window to show`));
  return { process: child, shown, log: () => log };
}

async function main(): Promise<void> {
  if (process.platform !== "linux") {
    process.stdout.write("SKIP: Linux only\n");
    return;
  }
  await rm(OUT, { recursive: true, force: true });
  await mkdir(OUT, { recursive: true });
  const root = await mkdtemp(join(tmpdir(), "openbot-hyprland-e2e-"));
  const children: ChildProcess[] = [];
  const environment: NodeJS.ProcessEnv = { ...withoutElectronRuntimeFlags(process.env), DISPLAY };
  delete environment.WAYLAND_DISPLAY;
  delete environment.HYPRLAND_INSTANCE_SIGNATURE;
  let fake: FakeHyprland | undefined;
  try {
    const xvfb = spawn("Xvfb", [DISPLAY, "-screen", "0", "1280x800x24", "-nolisten", "tcp"], { stdio: "ignore" });
    children.push(xvfb);
    await until(() => existsSync(`/tmp/.X11-unix/X${DISPLAY.slice(1)}`), "the X server");
    const bundle = buildHarness();

    const launcherOnly = await restartScenario(bundle, environment, "launcher-only", ["agent-dock-xwayland"]);
    assert.deepEqual(
      launcherOnly.map((record) => [record.role, record.restarted]),
      [["parent", false]],
      "an old marker alone keeps the launcher's Wayland choice",
    );
    const afterRestartClick = await restartScenario(bundle, environment, "restart-click", [
      "agent-dock-xwayland",
      "above-apps-xwayland-over-launcher",
    ]);
    const [parent, child] = afterRestartClick;
    assert.equal(parent?.restarted, true, "the Restart choice starts OpenBot again on XWayland");
    assert.equal(child?.reason, "above-apps");
    assert.equal(child?.platform, "x11", "the new start runs on XWayland");
    assert.equal(child?.overrideKept, true, "turning the island on again on XWayland keeps the Restart choice");
    assert.equal(
      child?.argv?.filter((argument) => argument.startsWith("--ozone-platform=")).join(" "),
      "--ozone-platform=wayland",
      "a later relaunch keeps the launcher option",
    );

    const runtime = join(root, "runtime");
    fake = await startFakeHyprland(join(runtime, "hypr", SIGNATURE));
    const overlay = await startHarness(bundle, environment, runtime, "overlay");
    const harness = overlay.process;
    children.push(harness);
    const shown = overlay.shown;
    const events = await until(() => fake?.events[0], "the Hyprland event connection");
    const overlaySize = [shown.width, shown.height] as const;
    fake.clients = [
      client(OVERLAY, shown.pid, overlaySize, false),
      client(MAIN_WINDOW, shown.pid, [1000, 700], false),
      client(OTHER_APP, shown.pid + 1, overlaySize, false),
    ];
    events.write(`openwindow>>${OTHER_APP},1,other,Other\nopenwindow>>${MAIN_WINDOW},1,openbot,OpenBot\n`);
    await until(() => fake?.requests.filter((request) => request === "j/clients").length === 2, "two client reads");
    const dispatches = () => fake?.requests.filter((request) => request.startsWith("dispatch")) ?? [];
    events.write(`openwindow>>${OVERLAY},1,openbot,OpenBot\n`);
    await until(() => dispatches().length === 3, "three commands with a Lua config");
    assert.deepEqual(
      dispatches(),
      luaCommands(OVERLAY),
      "with a Lua config, only the overlay window is pinned, without blur and shadow",
    );

    fake.config = "classic";
    events.write(`openwindow>>${OVERLAY},1,openbot,OpenBot\n`);
    await until(() => dispatches().length === 7, "four commands with a classic config");
    assert.deepEqual(
      dispatches().slice(3),
      [
        luaCommands(OVERLAY)[0],
        `dispatch pin address:0x${OVERLAY}`,
        `dispatch setprop address:0x${OVERLAY} no_blur 1`,
        `dispatch setprop address:0x${OVERLAY} no_shadow 1`,
      ],
      "with a classic config, OpenBot falls back to the classic commands",
    );

    fake.clients = [client(OVERLAY, shown.pid, overlaySize, true)];
    fake.refuse.add(`dispatch setprop address:0x${OVERLAY} no_shadow 1`);
    events.write(`openwindow>>${OVERLAY},1,openbot,OpenBot\n`);
    await until(() => dispatches().length === 10, "three more commands");
    assert.deepEqual(
      dispatches().slice(7),
      [
        luaCommands(OVERLAY)[0],
        `dispatch setprop address:0x${OVERLAY} no_blur 1`,
        `dispatch setprop address:0x${OVERLAY} no_shadow 1`,
      ],
      "with a classic config, a pinned window is not unpinned",
    );
    await until(() => overlay.log().includes("Hyprland refused"), "the refused command in the log");
    assert.equal(harness.exitCode, null, "a refused command does not stop OpenBot");

    harness.stdin?.end();
    assert.equal(await once(harness), 0);
    await until(() => fake?.events[0]?.destroyed || fake?.events[0]?.readableEnded, "the event connection to close");

    fake.config = "lua";
    fake.refuse.clear();
    const background = await startHarness(bundle, environment, runtime, "background");
    children.push(background.process);
    const backgroundEvents = await until(() => fake?.events[1], "the background event connection");
    const pid = background.shown.pid;
    fake.clients = [
      titledClient(BACKGROUND, pid, BACKGROUND_TITLE, 0),
      titledClient(OTHER_APP, pid + 1, "Other", 1),
      titledClient(STRANGER, pid + 1, BACKGROUND_TITLE, 2),
      titledClient(MAIN_WINDOW, pid, "OpenBot", 3),
    ];
    const before = dispatches().length;
    const reads = () => fake?.requests.filter((request) => request === "j/clients").length ?? 0;
    const readsBefore = reads();
    backgroundEvents.write(
      `openwindow>>${STRANGER},1,other,${BACKGROUND_TITLE}\nopenwindow>>${MAIN_WINDOW},1,openbot,OpenBot\n`,
    );
    await until(() => reads() === readsBefore + 2, "two background client reads");
    assert.equal(dispatches().length, before, "another app's window and the main window stay as they are");
    backgroundEvents.write(`openwindow>>${BACKGROUND},1,openbot,${BACKGROUND_TITLE}\n`);
    await until(() => dispatches().length === before + 8, "eight background commands with a Lua config");
    assert.deepEqual(
      dispatches().slice(before),
      backgroundLuaCommands(BACKGROUND, OTHER_APP),
      "with a Lua config, the background window loses its border, shadow, blur and focus, and focus goes back",
    );

    fake.clients = [
      titledClient(BACKGROUND, pid, BACKGROUND_TITLE, 0, 2),
      titledClient(OTHER_APP, pid + 1, "Other", 1),
    ];
    const otherWorkspaceBefore = dispatches().length;
    backgroundEvents.write(`openwindow>>${BACKGROUND},2,openbot,${BACKGROUND_TITLE}\n`);
    await until(
      () => dispatches().length === otherWorkspaceBefore + 7,
      "seven background commands on another workspace",
    );
    assert.deepEqual(
      dispatches().slice(otherWorkspaceBefore),
      backgroundLuaCommands(BACKGROUND, OTHER_APP).slice(0, 7),
      "the focus does not go back to a window on another workspace",
    );

    fake.config = "classic";
    fake.clients = [titledClient(BACKGROUND, pid, BACKGROUND_TITLE, 1), titledClient(OTHER_APP, pid + 1, "Other", 0)];
    const classicBefore = dispatches().length;
    backgroundEvents.write(`openwindow>>${BACKGROUND},1,openbot,${BACKGROUND_TITLE}\n`);
    await until(() => dispatches().length === classicBefore + 8, "eight background commands with a classic config");
    const target = `address:0x${BACKGROUND}`;
    assert.deepEqual(
      dispatches().slice(classicBefore),
      [
        backgroundLuaCommands(BACKGROUND, OTHER_APP)[0],
        `dispatch setprop ${target} no_focus 1`,
        `dispatch setprop ${target} border_size 0`,
        `dispatch setprop ${target} no_shadow 1`,
        `dispatch setprop ${target} no_blur 1`,
        `dispatch setprop ${target} no_anim 1`,
        `dispatch setprop ${target} no_dim 1`,
        `dispatch resizewindowpixel exact 1 1,${target}`,
      ],
      "with a classic config, OpenBot uses the classic commands and leaves focus alone when the window has none",
    );
    background.process.stdin?.end();
    assert.equal(await once(background.process), 0);
    await until(
      () => fake?.events[1]?.destroyed || fake?.events[1]?.readableEnded,
      "the background event connection to close",
    );

    const report = { launcherOnly, afterRestartClick, requests: fake.requests, passed: true };
    await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
    process.stdout.write(`PASS: ${join(OUT, "report.json")}\n`);
  } finally {
    await fake?.close();
    for (const child of children.reverse()) {
      if (child.exitCode === null && child.signalCode === null) {
        child.kill("SIGTERM");
        await once(child);
      }
    }
    await rm(root, { recursive: true, force: true });
  }
}

await main();

import { createConnection } from "node:net";
import { join } from "node:path";
import { createOpenBotLogger, toLogValue } from "@openbot/logging";
import { Effect, Option, Schema, Semaphore } from "effect";
import type { BaseWindow, BrowserWindow } from "electron";

const logger = createOpenBotLogger("linux-hyprland-overlay");

const REQUEST_TIMEOUT = "2 seconds";
const SIZE_TOLERANCE = 2;
const OPEN_WINDOW_EVENT = "openwindow>>";
const HYPRLAND_ADDRESS = /^0x[0-9a-f]+$/;
const CLASSIC_CONFIG_ANSWER = "Invalid dispatcher";
const oneAtATime = Semaphore.makeUnsafe(1);

class HyprlandRequestFailure extends Schema.TaggedError<HyprlandRequestFailure>()("HyprlandRequestFailure", {
  cause: Schema.Defect(),
}) {}

const HyprlandClient = Schema.Struct({
  address: Schema.String,
  pid: Schema.Number,
  xwayland: Schema.Boolean,
  pinned: Schema.Boolean,
  size: Schema.Tuple([Schema.Number, Schema.Number]),
});
type HyprlandClient = typeof HyprlandClient.Type;

const decodeClients = Schema.decodeUnknownOption(Schema.fromJsonString(Schema.Array(HyprlandClient)));

const BackgroundClient = Schema.Struct({
  address: Schema.String,
  pid: Schema.Number,
  title: Schema.String,
  focusHistoryID: Schema.Number,
  mapped: Schema.Boolean,
  hidden: Schema.Boolean,
  workspace: Schema.Struct({ id: Schema.Number }),
});

const decodeBackgroundClients = Schema.decodeUnknownOption(Schema.fromJsonString(Schema.Array(BackgroundClient)));

const BACKGROUND_PROPS: ReadonlyArray<readonly [string, string]> = [
  ["border_size", "0"],
  ["no_shadow", "1"],
  ["no_blur", "1"],
  ["no_anim", "1"],
  ["no_dim", "1"],
];

function hyprlandDirectory(environment: NodeJS.ProcessEnv): string | null {
  const signature = environment.HYPRLAND_INSTANCE_SIGNATURE?.trim();
  const runtimeDirectory = environment.XDG_RUNTIME_DIR?.trim();
  if (!signature || !runtimeDirectory || signature.includes("/")) return null;
  return join(runtimeDirectory, "hypr", signature);
}

function request(directory: string, command: string): Effect.Effect<string, HyprlandRequestFailure> {
  return Effect.callback<string, HyprlandRequestFailure>((resume) => {
    const chunks: Buffer[] = [];
    let finished = false;
    const finish = (result: Effect.Effect<string, HyprlandRequestFailure>) => {
      if (finished) return;
      finished = true;
      resume(result);
    };
    const socket = createConnection(join(directory, ".socket.sock"), () => socket.end(command));
    socket.on("data", (chunk: Buffer) => chunks.push(chunk));
    socket.on("error", (cause) => finish(Effect.fail(new HyprlandRequestFailure({ cause }))));
    socket.on("close", () => finish(Effect.succeed(Buffer.concat(chunks).toString("utf8"))));
    return Effect.sync(() => {
      finished = true;
      socket.destroy();
    });
  }).pipe(
    Effect.timeoutOrElse({
      duration: REQUEST_TIMEOUT,
      orElse: () => Effect.fail(new HyprlandRequestFailure({ cause: new Error("Hyprland did not answer.") })),
    }),
  );
}

function sameSize(client: HyprlandClient, window: BrowserWindow): boolean {
  const bounds = window.getBounds();
  return (
    Math.abs(client.size[0] - bounds.width) <= SIZE_TOLERANCE &&
    Math.abs(client.size[1] - bounds.height) <= SIZE_TOLERANCE
  );
}

function luaSetCommand(target: string, prop: string, value: string): string {
  return `dispatch hl.dsp.window.set_prop({ prop = "${prop}", value = "${value}", window = "${target}" })`;
}

function classicCommands(client: HyprlandClient, target: string): string[] {
  return [
    ...(client.pinned ? [] : [`dispatch pin ${target}`]),
    `dispatch setprop ${target} no_blur 1`,
    `dispatch setprop ${target} no_shadow 1`,
  ];
}

function accepted(answer: string): boolean {
  return answer.startsWith("ok");
}

const keepOverlayClient = Effect.fn("keepOverlayClient")(function* (
  directory: string,
  address: string,
  window: BrowserWindow,
) {
  const clients = decodeClients(yield* request(directory, "j/clients"));
  if (Option.isNone(clients) || window.isDestroyed()) return;
  const client = clients.value.find(
    (candidate) =>
      candidate.address === address &&
      candidate.pid === process.pid &&
      candidate.xwayland &&
      sameSize(candidate, window),
  );
  if (!client || !HYPRLAND_ADDRESS.test(client.address)) return;
  const target = `address:${client.address}`;
  const luaPin = `dispatch hl.dsp.window.pin({ action = "on", window = "${target}" })`;
  const luaPinAnswer = (yield* request(directory, luaPin)).trim();
  const classicConfig = luaPinAnswer === CLASSIC_CONFIG_ANSWER;
  if (!classicConfig && !accepted(luaPinAnswer)) logger.warn(`Hyprland refused "${luaPin}":`, luaPinAnswer);
  const commands = classicConfig
    ? classicCommands(client, target)
    : [luaSetCommand(target, "no_blur", "1"), luaSetCommand(target, "no_shadow", "1")];
  for (const command of commands) {
    const answer = (yield* request(directory, command)).trim();
    if (!accepted(answer)) logger.warn(`Hyprland refused "${command}":`, answer);
  }
});

function backgroundCommands(target: string, previous: string | null, classicConfig: boolean): string[] {
  if (classicConfig)
    return [
      `dispatch setprop ${target} no_focus 1`,
      ...BACKGROUND_PROPS.map(([prop, value]) => `dispatch setprop ${target} ${prop} ${value}`),
      `dispatch resizewindowpixel exact 1 1,${target}`,
      ...(previous ? [`dispatch focuswindow ${previous}`] : []),
    ];
  return [
    ...BACKGROUND_PROPS.map(([prop, value]) => luaSetCommand(target, prop, value)),
    `dispatch hl.dsp.window.resize({ x = 1, y = 1, window = "${target}" })`,
    ...(previous ? [`dispatch hl.dsp.focus({ window = "${previous}" })`] : []),
  ];
}

const hideBackgroundClient = Effect.fn("hideBackgroundClient")(function* (
  directory: string,
  address: string,
  window: BaseWindow,
) {
  const clients = decodeBackgroundClients(yield* request(directory, "j/clients"));
  if (Option.isNone(clients) || window.isDestroyed()) return;
  const client = clients.value.find(
    (candidate) =>
      candidate.address === address && candidate.pid === process.pid && candidate.title === window.getTitle(),
  );
  if (!client || !HYPRLAND_ADDRESS.test(client.address)) return;
  const target = `address:${client.address}`;
  const previous =
    client.focusHistoryID === 0
      ? clients.value.find(
          (candidate) =>
            candidate.focusHistoryID === 1 &&
            candidate.mapped &&
            !candidate.hidden &&
            candidate.workspace.id === client.workspace.id &&
            HYPRLAND_ADDRESS.test(candidate.address),
        )
      : undefined;
  const probe = luaSetCommand(target, "no_focus", "1");
  const probeAnswer = (yield* request(directory, probe)).trim();
  const classicConfig = probeAnswer === CLASSIC_CONFIG_ANSWER;
  if (!classicConfig && !accepted(probeAnswer)) logger.warn(`Hyprland refused "${probe}":`, probeAnswer);
  const commands = backgroundCommands(target, previous ? `address:${previous.address}` : null, classicConfig);
  for (const command of commands) {
    const answer = (yield* request(directory, command)).trim();
    if (!accepted(answer)) logger.warn(`Hyprland refused "${command}":`, answer);
  }
});

function watchOpenWindows(
  window: BaseWindow,
  environment: NodeJS.ProcessEnv,
  onOpen: (directory: string, address: string) => Effect.Effect<void, HyprlandRequestFailure>,
  failure: string,
): void {
  const directory = hyprlandDirectory(environment);
  if (process.platform !== "linux" || !directory) return;
  let pending = "";
  const events = createConnection(join(directory, ".socket2.sock"));
  events.on("error", (error) => logger.warn("Could not read the Hyprland window events:", toLogValue(error)));
  events.on("data", (chunk: Buffer) => {
    const lines = (pending + chunk.toString("utf8")).split("\n");
    pending = lines.pop() ?? "";
    for (const line of lines) {
      if (!line.startsWith(OPEN_WINDOW_EVENT)) continue;
      const address = `0x${line.slice(OPEN_WINDOW_EVENT.length).split(",", 1)[0]}`;
      Effect.runFork(
        onOpen(directory, address).pipe(
          oneAtATime.withPermits(1),
          Effect.catch((error) => Effect.sync(() => logger.warn(failure, toLogValue(error.cause)))),
        ),
      );
    }
  });
  window.once("closed", () => events.destroy());
}

export function keepOverlayOnAllHyprlandWorkspaces(window: BrowserWindow, environment: NodeJS.ProcessEnv): void {
  watchOpenWindows(
    window,
    environment,
    (directory, address) => keepOverlayClient(directory, address, window),
    "Could not keep the window on all Hyprland workspaces:",
  );
}

export function hideBackgroundWindowOnHyprland(window: BaseWindow, environment: NodeJS.ProcessEnv): void {
  watchOpenWindows(
    window,
    environment,
    (directory, address) => hideBackgroundClient(directory, address, window),
    "Could not hide the background window on Hyprland:",
  );
}

import { type DynamicRecord, isBoolean, isNumber, isString } from "@openbot/contracts/runtime-values";
import {
  CLIENT_COMPUTER_FAILURE_CODES,
  CLIENT_COMPUTER_LIMITS,
  type ClientComputerCommand,
  type ClientComputerFailureCode,
  type ClientComputerInfo,
  type ClientComputerResult,
  clientComputerNeedsComputerUse,
  decodeClientComputerCommand,
} from "@openbot/contracts/team-protocol/client-computer-v1";
import { redactText } from "@openbot/logging";
import { Effect, Schema } from "effect";
import { type DynamicToolResult, isRecord } from "../protocol";

export const USER_COMPUTER_TOOL = "user_computer";

export const USER_COMPUTER_ACTIONS = [
  "run",
  "read_file",
  "write_file",
  "list_directory",
  "open",
  "screenshot",
  "list_machines",
  "rename_machine",
  "computer_tools",
  "computer_use",
] as const;

type UserComputerAction = (typeof USER_COMPUTER_ACTIONS)[number];

export class ClientComputerFailed extends Schema.TaggedError<ClientComputerFailed>()("ClientComputerFailed", {
  code: Schema.Literals(CLIENT_COMPUTER_FAILURE_CODES),
  message: Schema.String,
}) {}

export interface ClientComputer {
  computers(memberId: string): readonly ClientComputerInfo[];
  call(
    memberId: string,
    computerId: string,
    agent: { id: string; name: string },
    command: ClientComputerCommand,
  ): Effect.Effect<ClientComputerResult, ClientComputerFailed>;
}

const SHARING_STEPS =
  "in the OpenBot desktop app on the computer to share, open the server that runs you, then Server settings > General > Your computer, and turn on Share this computer with agents. The desktop app and this server must be version 0.90.0 or later. The web app and the phone app do not have this switch.";

const NOT_SHARED = `The person who sent this message does not share a computer with this server now. Tell the person: ${SHARING_STEPS} Do not try another way to reach their computer.`;

const TYPED_HERE =
  "The person typed this message in OpenBot on the computer that runs you, so you already run on their computer. Use your own shell, files and browser for it. They do not need to share this computer.";

const NO_SHARING_MEMBER = `No shared computer applies to this message: it did not come from one person who uses this server from another computer or a phone. When the person typed it in OpenBot on the computer that runs you, you already run on their computer: use your own shell, files and browser. Otherwise tell the person: ${SHARING_STEPS} Then they send the request to you again. Do not try another way to reach their computer.`;

const FAILURES: Record<ClientComputerFailureCode, string> = {
  denied: "The person denied this action on their computer. Do not try it again in another way; tell the person.",
  "not-shared": NOT_SHARED,
  "not-found": "The file or folder does not exist on the person's computer.",
  timeout: "The person's computer sent no answer in time. The person may not have answered the approval request.",
  failed: "The action failed on the person's computer.",
};

function failureText(error: ClientComputerFailed): string {
  if (!error.message) return FAILURES[error.code];
  return `${FAILURES[error.code]} ${redactText(error.message)}`;
}

function failure(text: string): DynamicToolResult {
  return { success: false, contentItems: [{ type: "inputText", text }] };
}

function computerRequester(requesters: readonly string[]): string | null {
  return requesters.length === 1 ? (requesters[0] ?? null) : null;
}

function optionalText(value: unknown): string | null {
  return isString(value) && value.trim() ? value : null;
}

function runTimeout(value: unknown): number {
  if (!isNumber(value) || !Number.isFinite(value)) return CLIENT_COMPUTER_LIMITS.runDefaultMs;
  return Math.min(CLIENT_COMPUTER_LIMITS.runMaxMs, Math.max(CLIENT_COMPUTER_LIMITS.runMinMs, Math.round(value)));
}

function decodedCommand(args: DynamicRecord): ClientComputerCommand {
  switch (args.action) {
    case "run":
      return decodeClientComputerCommand({
        kind: "run",
        command: args.command,
        cwd: optionalText(args.cwd),
        timeoutMs: runTimeout(args.timeoutMs),
      });
    case "read_file":
    case "list_directory":
      return decodeClientComputerCommand({ kind: args.action, path: args.path });
    case "write_file":
      return decodeClientComputerCommand({
        kind: "write_file",
        path: args.path,
        text: args.text,
        append: isBoolean(args.append) && args.append,
      });
    case "open":
      return decodeClientComputerCommand({ kind: "open", target: args.target });
    case "rename_machine":
      return decodeClientComputerCommand({ kind: "rename", name: args.name });
    case "computer_tools":
      return decodeClientComputerCommand({ kind: "computer_tools", tool: optionalText(args.tool)?.trim() ?? null });
    case "computer_use":
      return decodeClientComputerCommand({ kind: "computer_use", tool: args.tool, arguments: args.arguments ?? {} });
    default:
      return { kind: "screenshot" };
  }
}

const USAGE: Record<Exclude<UserComputerAction, "list_machines">, string> = {
  run: `run needs command (at most ${CLIENT_COMPUTER_LIMITS.command} characters); cwd and timeoutMs are optional.`,
  read_file: "read_file needs path.",
  write_file: `write_file needs path and text (at most ${CLIENT_COMPUTER_LIMITS.writeText} characters); append is optional.`,
  list_directory: "list_directory needs path.",
  open: "open needs target: an http, https or mailto URL, or a file or folder path.",
  screenshot: "screenshot takes no other arguments.",
  rename_machine: `rename_machine needs name (1 to ${CLIENT_COMPUTER_LIMITS.name} characters).`,
  computer_tools: "computer_tools takes an optional tool: a Computer Use tool name, to get its full input schema.",
  computer_use: `computer_use needs tool (a Computer Use tool name from computer_tools) and arguments (an object, at most ${CLIENT_COMPUTER_LIMITS.toolArguments} characters as JSON).`,
};

const VISIBLE_TEXT = "Text must not hold NUL or invisible format characters, such as bidirectional controls.";

const PLATFORM_NAMES = { darwin: "macOS", win32: "Windows", linux: "Linux" } as const;

function describedComputer(computer: ClientComputerInfo): string {
  const access = computer.access === "full" ? "full access" : "asks the person before each action";
  const computerUse = computer.computerUse ? ", Computer Use" : "";
  return `"${computer.name}" (${PLATFORM_NAMES[computer.platform]}, home folder ${computer.home}, shell ${computer.shell}, ${access}${computerUse})`;
}

function sameName(left: string, right: string): boolean {
  const normal = (value: string) => value.replace(/\s+/gu, " ").trim().toLowerCase();
  return normal(left) === normal(right);
}

function computerNames(computers: readonly ClientComputerInfo[]): string {
  return computers.map((computer) => `"${computer.name}"`).join(", ");
}

function chosenComputer(computers: readonly ClientComputerInfo[], machine: unknown): ClientComputerInfo | string {
  const wanted = optionalText(machine)?.trim();
  if (!wanted) {
    const [only] = computers;
    if (only && computers.length === 1) return only;
    return `The person shares ${computers.length} computers: ${computerNames(computers)}. Give machine: the name of the computer to use.`;
  }
  const exact = computers.filter((computer) => computer.id === wanted);
  const named = exact.length ? exact : computers.filter((computer) => sameName(computer.name, wanted));
  const [match] = named;
  if (match && named.length === 1) return match;
  if (named.length > 1)
    return `More than one shared computer has the name "${wanted}". Give machine as one of these ids: ${named.map((computer) => computer.id).join(", ")}.`;
  return `No shared computer has the name "${wanted}". The shared computers are ${computerNames(computers)}.`;
}

function machinesText(computers: readonly ClientComputerInfo[]): string {
  return computers.map((computer) => `${describedComputer(computer)}, id ${computer.id}`).join("\n");
}

function userComputerCommand(args: unknown): ClientComputerCommand | string {
  const actions = USER_COMPUTER_ACTIONS.join(", ");
  if (!isRecord(args)) return `Give action: one of ${actions}.`;
  const action = USER_COMPUTER_ACTIONS.find((name) => name === args.action);
  if (!action) return `action must be one of ${actions}.`;
  if (action === "list_machines") return "list_machines does not run a command.";
  try {
    return decodedCommand(args);
  } catch {
    return action === "screenshot" ||
      action === "rename_machine" ||
      action === "computer_tools" ||
      action === "computer_use"
      ? USAGE[action]
      : `${USAGE[action]} ${VISIBLE_TEXT}`;
  }
}

function resultItems(result: ClientComputerResult): DynamicToolResult["contentItems"] {
  return [
    ...(result.text ? [{ type: "inputText" as const, text: result.text }] : []),
    ...(result.image ? [{ type: "inputImage" as const, imageUrl: `data:image/jpeg;base64,${result.image}` }] : []),
  ];
}

function renameCheck(
  computers: readonly ClientComputerInfo[],
  target: ClientComputerInfo,
  name: string,
): DynamicToolResult | null {
  if (target.name === name)
    return {
      success: true,
      contentItems: [{ type: "inputText", text: `The computer already has the name "${name}".` }],
    };
  const taken = computers.find((computer) => computer.id !== target.id && sameName(computer.name, name));
  if (taken) return failure(`Another shared computer already has the name "${taken.name}". Choose a different name.`);
  return null;
}

const COMPUTER_USE_NOTE = `A computer marked Computer Use also lets you control its apps with the mouse and keyboard through two more ${USER_COMPUTER_TOOL} actions (they are not separate tools): first action computer_tools once, for the Computer Use tool names; then action computer_use with tool (one of those names) and arguments (an object), such as get_window_state before click or type_text. The person sees your cursor and glow on their screen and can stop you.`;

function computerUseMissing(computer: ClientComputerInfo): string {
  return `Computer Use is not available on "${computer.name}". The person must update OpenBot on that computer and set up Computer Use there. You can still use the other actions.`;
}

export function userComputerTurnNote(computers: readonly ClientComputerInfo[]): string {
  const list = computers.map(describedComputer).join("; ");
  const shared =
    computers.length === 1
      ? `The person who sent this message shares their own computer with you: ${list}.`
      : `The person who sent this message shares ${computers.length} of their own computers with you: ${list}. Give machine (the computer's name) in each call.`;
  return [
    shared,
    `To use it, call openbot.tool_call with tool "openbot.${USER_COMPUTER_TOOL}" and an action: run (a shell command), read_file, write_file, list_directory, open (a URL or a file in the person's apps), screenshot, list_machines, or rename_machine (with name) when the person asks to rename a computer.`,
    "Your own shell, files and browser are on the server, not on these computers. Use user_computer when the person asks about their computer, its files, apps or browser. A denied action is final.",
    ...(computers.some((computer) => computer.computerUse) ? [COMPUTER_USE_NOTE] : []),
  ].join(" ");
}

export const runUserComputerTool = Effect.fn("runUserComputerTool")(function* (
  computer: ClientComputer | null,
  requesters: readonly string[],
  agent: { id: string; name: string },
  args: unknown,
  typedHere = false,
) {
  const memberId = computerRequester(requesters);
  const computers = computer && memberId ? computer.computers(memberId) : [];
  if (typedHere && computers.length === 0) return failure(TYPED_HERE);
  if (!memberId) return failure(NO_SHARING_MEMBER);
  if (!computer || computers.length === 0) return failure(NOT_SHARED);
  if (isRecord(args) && args.action === "list_machines")
    return { success: true, contentItems: [{ type: "inputText", text: machinesText(computers) }] };
  const command = userComputerCommand(args);
  if (isString(command)) return failure(command);
  const target = chosenComputer(computers, isRecord(args) ? args.machine : undefined);
  if (isString(target)) return failure(target);
  if (clientComputerNeedsComputerUse(command) && !target.computerUse) return failure(computerUseMissing(target));
  if (command.kind === "rename") {
    const renamed = renameCheck(computers, target, command.name);
    if (renamed) return renamed;
  }
  return yield* computer.call(memberId, target.id, agent, command).pipe(
    Effect.map((result): DynamicToolResult => {
      const items = resultItems(result);
      return { success: true, contentItems: items.length ? items : [{ type: "inputText", text: "Done." }] };
    }),
    Effect.catchTag("ClientComputerFailed", (error) => Effect.succeed(failure(failureText(error)))),
  );
});

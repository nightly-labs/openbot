// The terminal of a local agent. See `../agent-terminals.ts`. A shell runs any command, so only the
// main window may use it: every other window of the app has the same origin.

import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import {
  isTerminalOpenInput,
  isTerminalResizeInput,
  isTerminalWriteInput,
  type TerminalOpenInput,
  type TerminalResizeInput,
  type TerminalWriteInput,
} from "@openbot/contracts/ipc";
import { Effect } from "effect";
import type { IpcMainInvokeEvent } from "electron";
import { runCauseEffect } from "../../backend/effect-boundary";
import type { AgentTerminals } from "../agent-terminals";
import { authorizedHandler, type IpcGroupHandlers } from "./define-ipc-group";
import { requireString } from "./validation";

export interface TerminalIpcDependencies {
  terminals: Pick<AgentTerminals, "write" | "resize"> & {
    open: OmitThisParameter<AgentTerminals["open"]>;
    close: OmitThisParameter<AgentTerminals["close"]>;
  };
  /** The `webContents` id of the main window, or null when it is closed. */
  mainRendererId: () => number | null;
}

function decodeOpen(value: unknown): TerminalOpenInput {
  if (!isTerminalOpenInput(value)) throw new Error("Invalid terminal open input.");
  return { agentId: value.agentId, cols: value.cols, rows: value.rows };
}

function decodeResize(value: unknown): TerminalResizeInput {
  if (!isTerminalResizeInput(value)) throw new Error("Invalid terminal resize input.");
  return { agentId: value.agentId, cols: value.cols, rows: value.rows };
}

function decodeWrite(value: unknown): TerminalWriteInput {
  if (!isTerminalWriteInput(value)) throw new Error("Invalid terminal write input.");
  return { agentId: value.agentId, data: value.data };
}

export function terminalIpcHandlers({
  terminals,
  mainRendererId,
}: TerminalIpcDependencies): Pick<IpcGroupHandlers, "terminal"> {
  const fromMainRenderer = (event: IpcMainInvokeEvent) => {
    if (event.sender.id !== mainRendererId()) throw new Error("Rejected terminal IPC request outside the main window.");
  };
  return {
    terminal: {
      open: authorizedHandler(fromMainRenderer, decodeOpen, (_event, input) => runCauseEffect(terminals.open(input))),
      write: authorizedHandler(fromMainRenderer, decodeWrite, (_event, input) =>
        terminals.write(input.agentId, input.data),
      ),
      resize: authorizedHandler(fromMainRenderer, decodeResize, (_event, input) =>
        terminals.resize(input.agentId, input),
      ),
      close: authorizedHandler(
        fromMainRenderer,
        (value) => requireString(value, "agentId", INPUT_LIMITS.identifier),
        (_event, agentId) => Effect.runPromise(terminals.close(agentId)),
      ),
    },
  };
}

import {
  isScreenAskChat,
  isScreenAskDraft,
  isScreenAskReplies,
  isScreenAskShortcut,
  isScreenAskWorkspace,
  type ScreenAskSystemShortcut,
} from "@openbot/contracts/ipc";
import { Effect } from "effect";
import type { IpcMainInvokeEvent } from "electron";
import type { ScreenAskWindowController } from "../screen-ask-window";
import { parseChatWindowTarget } from "./app-inputs";
import { authorizedHandler, eventHandler, type IpcGroupHandlers } from "./define-ipc-group";

export interface ScreenAskIpcDependencies {
  screenAsk: Pick<
    ScreenAskWindowController,
    | "rendererId"
    | "configure"
    | "previewShortcut"
    | "open"
    | "takeSnapshot"
    | "ready"
    | "rememberDraft"
    | "setSending"
    | "showChat"
    | "openMainChat"
    | "publishReplies"
  >;
  mainRendererIds: () => ReadonlySet<number>;
  dockRendererIds: () => ReadonlySet<number>;
  systemShortcut: () => ScreenAskSystemShortcut | null;
  openKeyboardSettings: () => void;
}

function mainFrame(event: IpcMainInvokeEvent): boolean {
  return event.senderFrame !== null && event.senderFrame === event.sender.mainFrame;
}

export function screenAskIpcHandlers({
  screenAsk,
  mainRendererIds,
  dockRendererIds,
  systemShortcut,
  openKeyboardSettings,
}: ScreenAskIpcDependencies): Pick<IpcGroupHandlers, "screenAsk"> {
  const fromMain = (event: IpcMainInvokeEvent) => {
    if (!mainFrame(event) || !mainRendererIds().has(event.sender.id)) throw new Error("Expected the main window.");
  };
  const fromLauncher = (event: IpcMainInvokeEvent) => {
    if (!mainFrame(event) || !(mainRendererIds().has(event.sender.id) || dockRendererIds().has(event.sender.id))) {
      throw new Error("Expected the main window or agent dock.");
    }
  };
  const fromSelection = (event: IpcMainInvokeEvent) => {
    if (!mainFrame(event) || event.sender.id !== screenAsk.rendererId)
      throw new Error("Expected the screen selection window.");
  };
  return {
    screenAsk: {
      configure: authorizedHandler(
        fromMain,
        (value) => {
          if (value === null || isScreenAskWorkspace(value)) return value;
          throw new Error("Invalid screen selection workspace.");
        },
        (_event, workspace) => screenAsk.configure(workspace),
      ),
      previewShortcut: authorizedHandler(
        fromSelection,
        (value) => {
          if (value === null || isScreenAskShortcut(value)) return value;
          throw new Error("Invalid screen selection shortcut.");
        },
        (_event, shortcut) => screenAsk.previewShortcut(shortcut),
      ),
      systemShortcut: eventHandler((event) => {
        fromMain(event);
        return systemShortcut();
      }),
      openShortcutSettings: eventHandler((event) => {
        fromMain(event);
        openKeyboardSettings();
      }),
      open: authorizedHandler(fromLauncher, parseChatWindowTarget, (_event, target) => screenAsk.open(target)),
      takeSnapshot: eventHandler((event) => {
        fromSelection(event);
        return Effect.runPromise(screenAsk.takeSnapshot());
      }),
      ready: eventHandler((event) => {
        fromSelection(event);
        screenAsk.ready();
      }),
      rememberDraft: authorizedHandler(
        fromSelection,
        (value) => {
          if (isScreenAskDraft(value)) return value;
          throw new Error("Invalid screen question draft.");
        },
        (_event, draft) => screenAsk.rememberDraft(draft),
      ),
      setSending: authorizedHandler(
        fromSelection,
        (value) => {
          if (typeof value === "boolean") return value;
          throw new Error("Invalid screen question send state.");
        },
        (_event, sending) => screenAsk.setSending(sending),
      ),
      openMainChat: eventHandler((event) => {
        fromSelection(event);
        screenAsk.openMainChat();
      }),
      showChat: authorizedHandler(
        fromSelection,
        (value) => {
          if (isScreenAskChat(value)) return value;
          throw new Error("Invalid screen question.");
        },
        (_event, chat) => screenAsk.showChat(chat),
      ),
      publishReplies: authorizedHandler(
        fromMain,
        (value) => {
          if (isScreenAskReplies(value)) return value;
          throw new Error("Invalid screen question replies.");
        },
        (_event, replies) => screenAsk.publishReplies(replies),
      ),
    },
  };
}

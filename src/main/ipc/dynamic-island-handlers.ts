import { IPC_ENDPOINTS } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import type { IpcMainInvokeEvent, WebContents } from "electron";
import { runCauseEffect } from "../../backend/effect-boundary";
import { type DynamicIslandWindowController, requireDynamicIslandSender } from "../dynamic-island-window";
import { sendToRenderer } from "../renderer-ipc";
import {
  parseBrowserTakeoverPage,
  parseDynamicIslandAction,
  parseDynamicIslandInputRegion,
  parseDynamicIslandInteractive,
  parseDynamicIslandPreference,
  parseDynamicIslandPresentation,
  parseDynamicIslandPublishWake,
  parseDynamicIslandXWayland,
} from "./app-inputs";
import { authorizedHandler, eventHandler, type IpcGroupHandlers } from "./define-ipc-group";

export interface DynamicIslandIpcDependencies {
  dynamicIsland: Pick<
    DynamicIslandWindowController,
    | "mainRendererIds"
    | "overlayRendererIds"
    | "preference"
    | "presentation"
    | "builtInDisplayGeometry"
    | "setPreference"
    | "publish"
    | "performAction"
    | "performHaptic"
    | "setInteractive"
    | "setInputRegion"
  >;
  chatRendererIds: () => ReadonlySet<number>;
  setXWayland: (enabled: boolean) => Effect.Effect<void, { readonly cause: unknown }>;
  keepXWayland: () => Effect.Effect<void, { readonly cause: unknown }>;
}

export function dynamicIslandIpcHandlers({
  dynamicIsland,
  chatRendererIds,
  setXWayland,
  keepXWayland,
}: DynamicIslandIpcDependencies): Pick<IpcGroupHandlers, "dynamicIsland"> {
  const fromMainRenderer = (event: IpcMainInvokeEvent) =>
    requireDynamicIslandSender(event.sender.id, dynamicIsland.mainRendererIds, "main renderer");
  const fromOverlayRenderer = (event: IpcMainInvokeEvent) =>
    requireDynamicIslandSender(event.sender.id, dynamicIsland.overlayRendererIds, "Dynamic Island renderer");
  const fromChatWindow = (event: IpcMainInvokeEvent) =>
    requireDynamicIslandSender(event.sender.id, chatRendererIds(), "chat windows");
  let publishWake: ReturnType<typeof setTimeout> | undefined;
  const wakeAfter = (sender: WebContents, token: number, delayMs: number) => {
    clearTimeout(publishWake);
    publishWake = setTimeout(() => {
      publishWake = undefined;
      sendToRenderer(
        { isDestroyed: () => sender.isDestroyed(), webContents: sender },
        IPC_ENDPOINTS.dynamicIsland.publishWake,
        token,
      );
    }, delayMs);
  };

  return {
    dynamicIsland: {
      getPreference: eventHandler((event) => {
        requireDynamicIslandSender(
          event.sender.id,
          new Set([...dynamicIsland.mainRendererIds, ...dynamicIsland.overlayRendererIds]),
          "main or Dynamic Island renderer",
        );
        return dynamicIsland.preference;
      }),
      setPreference: authorizedHandler(fromMainRenderer, parseDynamicIslandPreference, (_event, preference) => {
        const wasEnabled = dynamicIsland.preference.enabled;
        return runCauseEffect(
          dynamicIsland
            .setPreference(preference)
            .pipe(
              Effect.tap((saved) =>
                saved.enabled
                  ? wasEnabled
                    ? Effect.void
                    : keepXWayland().pipe(Effect.ignore)
                  : setXWayland(false).pipe(Effect.ignore),
              ),
            ),
        );
      }),
      publishPresentation: authorizedHandler(fromMainRenderer, parseDynamicIslandPresentation, (_event, presentation) =>
        dynamicIsland.publish(presentation),
      ),
      requestPublishWake: authorizedHandler(fromMainRenderer, parseDynamicIslandPublishWake, (event, wake) =>
        wakeAfter(event.sender, wake.token, wake.delayMs),
      ),
      getBuiltInDisplayGeometry: eventHandler((event) => {
        fromMainRenderer(event);
        return dynamicIsland.builtInDisplayGeometry;
      }),
      getPresentation: eventHandler((event) => {
        fromOverlayRenderer(event);
        return dynamicIsland.presentation;
      }),
      performAction: authorizedHandler(fromOverlayRenderer, parseDynamicIslandAction, (_event, action) =>
        runCauseEffect(dynamicIsland.performAction(action)),
      ),
      openBrowserTakeover: authorizedHandler(fromChatWindow, parseBrowserTakeoverPage, (_event, page) =>
        runCauseEffect(dynamicIsland.performAction({ type: "open-browser-takeover", ...page })),
      ),
      performHaptic: eventHandler((event) => {
        fromOverlayRenderer(event);
        dynamicIsland.performHaptic();
      }),
      setInteractive: authorizedHandler(fromOverlayRenderer, parseDynamicIslandInteractive, (event, state) =>
        dynamicIsland.setInteractive(event.sender.id, state.interactive, state.keyboard),
      ),
      setInputRegion: authorizedHandler(fromOverlayRenderer, parseDynamicIslandInputRegion, (event, rects) =>
        dynamicIsland.setInputRegion(event.sender.id, rects),
      ),
      setXWayland: authorizedHandler(fromMainRenderer, parseDynamicIslandXWayland, (_event, input) =>
        runCauseEffect(setXWayland(input.enabled)),
      ),
    },
  };
}

import type { MessagingDesktopApi, WeChatLinkState, WeChatOverview } from "@openbot/contracts/ipc";
import { WECHAT_LINK_IDLE } from "@openbot/ui/features/settings/WeChatIntegrationPanel";
import { currentText } from "@openbot/ui/text";
import { createSignal, onCleanup, untrack } from "solid-js";
import {
  type ConnectorAnalyticsAction,
  type ConnectorController,
  createConnectorActions,
} from "./connector-controller";
import type { MessagingConnectorOptions } from "./messaging-connector";

export type WeChatPort = Pick<
  MessagingDesktopApi,
  | "getWeChatOverview"
  | "startWeChatLink"
  | "getWeChatLinkState"
  | "cancelWeChatLink"
  | "disconnectWeChatAccount"
  | "reconnectWeChatAccount"
  | "setWeChatEnabled"
  | "addWeChatOrchestrator"
>;

export const wechatPort = (): WeChatPort => window.openbot.messaging;

const POLL_MS = 3_000;
const LINK_POLL_MS = 1_000;

export function createWeChatConnector(port: () => WeChatPort, options: MessagingConnectorOptions): ConnectorController {
  const [loaded, setLoaded] = createSignal<{ overview: WeChatOverview | null; error: string | null } | null>(null);
  const [link, setLink] = createSignal<WeChatLinkState>(WECHAT_LINK_IDLE);
  const overview = () => loaded()?.overview ?? null;
  const actions = createConnectorActions("connector.wechat.actionFailed", "wechat");
  let reads = 0;

  const reload = () => {
    const read = ++reads;
    void port()
      .getWeChatOverview()
      .then((next) => {
        if (actions.disposed() || read !== reads) return;
        setLoaded({ overview: next, error: null });
      })
      .catch((error: unknown) => {
        if (actions.disposed() || read !== reads) return;
        const { t, errorMessage } = currentText();
        setLoaded({ overview: untrack(overview), error: errorMessage(error, t("connector.readFailed")) });
      });
  };
  const run = (action: () => Promise<unknown>, track?: ConnectorAnalyticsAction) =>
    actions.run(action, { settled: reload, ...(track ? { track } : {}) });

  let links = 0;
  let linkStarted = false;
  let resumeScannedLink = false;
  let linkTimer: ReturnType<typeof setInterval> | undefined;
  const stopLinkReads = () => {
    if (linkTimer !== undefined) clearInterval(linkTimer);
    linkTimer = undefined;
  };
  onCleanup(stopLinkReads);

  const follow = (state: WeChatLinkState, current: number) => {
    if (actions.disposed() || current !== links) return;
    setLink(state);
    if (state.status === "waiting" || state.status === "scanned") return;
    stopLinkReads();
    if (state.status === "linked") reload();
  };

  const startLink = () => {
    if (actions.busy()) return;
    const current = ++links;
    stopLinkReads();
    setLink(WECHAT_LINK_IDLE);
    linkStarted = true;
    const resumeScanned = resumeScannedLink;
    resumeScannedLink = false;
    actions.run(
      async () => {
        // A save may have finished while the dialog was closed. Read the
        // current state first, so reopening shows that result instead of
        // cancelling it and starting another QR flow.
        if (resumeScanned) {
          const state = await port()
            .getWeChatLinkState()
            .catch(() => null);
          if (state?.status === "linked" || state?.status === "failed") return state;
        }
        return port().startWeChatLink();
      },
      {
        track: "connect_started",
        done: (state) => {
          follow(state, current);
          if ((state.status !== "waiting" && state.status !== "scanned") || current !== links) return;
          linkTimer = setInterval(() => {
            void port()
              .getWeChatLinkState()
              .then(
                (next) => follow(next, current),
                () => undefined,
              );
          }, LINK_POLL_MS);
        },
      },
    );
  };

  const endLink = () => {
    links += 1;
    stopLinkReads();
    const status = untrack(link).status;
    resumeScannedLink = status === "scanned";
    setLink(WECHAT_LINK_IDLE);
    if (!linkStarted) return;
    linkStarted = false;
    if (status !== "linked") actions.run(() => port().cancelWeChatLink(), { waits: false });
  };

  const connections = () => overview()?.connections ?? [];
  return {
    id: "wechat",
    ready: () => loaded() !== null,
    available: () => true,
    busy: actions.busy,
    reload,
    watch: () => {
      reload();
      const timer = setInterval(reload, POLL_MS);
      return () => clearInterval(timer);
    },
    detail: {
      id: "wechat",
      props: {
        get agents() {
          return options.agents();
        },
        get hostName() {
          return options.hostName?.();
        },
        get connections() {
          return connections();
        },
        get busy() {
          return actions.busy();
        },
        get models() {
          return options.models?.();
        },
        get link() {
          return link();
        },
        get loadError() {
          return loaded()?.error ?? null;
        },
        onRetry: reload,
        onStartLink: startLink,
        onEndLink: endLink,
        onDisconnectAccount: (workspaceId) =>
          run(() => port().disconnectWeChatAccount({ workspaceId }), "disconnected"),
        onDisconnectAll: () => {
          const workspaceIds = untrack(connections).map((connection) => connection.workspaceId);
          run(async () => {
            for (const workspaceId of workspaceIds) await port().disconnectWeChatAccount({ workspaceId });
          }, "disconnected");
        },
        onReconnect: (workspaceId) => run(() => port().reconnectWeChatAccount({ workspaceId }), "connect_started"),
        onSetEnabled: (workspaceId, enabled) =>
          run(() => port().setWeChatEnabled({ workspaceId, enabled }), enabled ? "enabled" : "disabled"),
        onAddOrchestrator: (choice) =>
          run(async () => {
            const { sectionId } = await port().addWeChatOrchestrator({ ...(choice ?? {}) });
            if (sectionId) options.onOrchestratorSection?.(sectionId);
          }),
      },
    },
  };
}

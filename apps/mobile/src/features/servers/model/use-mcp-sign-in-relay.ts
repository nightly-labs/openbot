import { type McpServerConfig, relayCallbackQuery } from "@openbot/contracts/ipc";
import {
  MOBILE_MCP_SIGN_IN_RETURN,
  mcpSignInReturnClient,
  mcpSignInReturnQuery,
} from "@openbot/contracts/mcp-sign-in-return";
import { sourceText as hostText, matchingSourceKeys } from "@openbot/i18n/source";
import { openAuthSessionAsync } from "expo-web-browser";
import { useEffect, useRef, useState } from "react";
import { Linking } from "react-native";
import {
  awaitMcpSignInReturn,
  deliverMcpSignInReturn,
  forgetMcpSignInReturn,
  rememberMcpSignInReturn,
} from "@/features/servers/model/mcp-sign-in-returns";
import { relayPage } from "@/features/servers/model/provider-admin";
import { useRelayStatusRetry } from "@/features/servers/model/use-relay-status-retry";
import { useMobileWorkspaceActions } from "@/features/workspace/context/mobile-workspace-context";
import { useText } from "@/shared/lib/text";

const RELAY_POLL_MS = 1_000;

export const RELAY_PASTE_PLACEHOLDER = "http://localhost/callback?code=…";

export type McpSignInRelayState =
  | { phase: "idle" }
  | { phase: "waiting"; flowId: string }
  | {
      phase: "signIn";
      flowId: string;
      url: string;
      state: string | null;
      paste: boolean;
      returnsToApp: boolean;
    };

const pause = () => new Promise<void>((resolve) => setTimeout(resolve, RELAY_POLL_MS));

function returnsToApp(pageUrl: string): boolean {
  try {
    return mcpSignInReturnClient(new URL(pageUrl).searchParams.get("redirect_uri")) === "app";
  } catch {
    return false;
  }
}

export class McpSignInResultError extends Error {
  constructor(
    message: string,
    readonly sourceKey: string | undefined,
  ) {
    super(message);
  }
}

export function useMcpSignInRelay(serverId: string) {
  const { t, sourceText, errorMessage } = useText();
  const { mcpSignInRelay } = useMobileWorkspaceActions();
  const retry = useRelayStatusRetry();
  const [state, setState] = useState<McpSignInRelayState>({ phase: "idle" });
  const [error, setError] = useState<string | null>(null);
  const [pasting, setPasting] = useState(false);
  const activeFlow = useRef<string | null>(null);
  const returnPending = useRef(false);
  const completing = useRef<string | null>(null);
  const stopReturn = useRef<(() => void) | null>(null);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      stopReturn.current?.();
      stopReturn.current = null;
      const flowId = activeFlow.current;
      activeFlow.current = null;
      if (flowId && !returnPending.current)
        void mcpSignInRelay(serverId)
          .cancel(flowId)
          .catch(() => undefined);
    };
  }, [mcpSignInRelay, serverId]);

  async function finish(flowId: string, query: string): Promise<void> {
    if (completing.current === flowId) return;
    completing.current = flowId;
    setError(null);
    setPasting(true);
    try {
      await mcpSignInRelay(serverId).complete(flowId, query);
    } catch (cause) {
      completing.current = null;
      if (!mounted.current) return;
      setError(errorMessage(cause, t("mobile.marketplace.app.connectFailed")));
      setPasting(false);
    }
  }

  function openReturnSession(url: string, pageState: string): void {
    openAuthSessionAsync(url, MOBILE_MCP_SIGN_IN_RETURN)
      .then((result) => {
        if (result.type !== "success") return;
        const query = mcpSignInReturnQuery(result.url);
        if (query === null || new URLSearchParams(query).get("state") !== pageState) {
          if (mounted.current) setError(t("mobile.marketplace.app.pasteInvalid"));
          return;
        }
        deliverMcpSignInReturn(result.url);
      })
      .catch(() => {
        if (mounted.current) setError(t("mobile.marketplace.app.openFailed"));
      });
  }

  function awaitReturn(flowId: string, pageState: string, followUp: boolean): void {
    rememberMcpSignInReturn(serverId, flowId, pageState, followUp);
    stopReturn.current?.();
    stopReturn.current = awaitMcpSignInReturn(pageState, (query) => {
      if (!mounted.current || activeFlow.current !== flowId) return false;
      void finish(flowId, query);
      return true;
    });
  }

  async function signIn(config: McpServerConfig, followUp = false): Promise<void> {
    setError(null);
    const relay = mcpSignInRelay(serverId);
    const flowId = await relay.start(config);
    activeFlow.current = flowId;
    returnPending.current = false;
    completing.current = null;
    try {
      setState({ phase: "waiting", flowId });
      let opened = false;
      retry.reset();
      while (mounted.current && activeFlow.current === flowId) {
        const status = await relay.status(flowId).catch((cause: unknown) => {
          if (retry.failedTooLong()) throw cause;
          return null;
        });
        if (!status) {
          await pause();
          continue;
        }
        retry.reset();
        if (status.result) {
          activeFlow.current = null;
          const { error } = status.result;
          if (error !== null)
            throw new McpSignInResultError(
              error.trim() ? sourceText(error) : t("error.backend.mcpAccessUnconfirmed"),
              matchingSourceKeys(error)[0],
            );
          return;
        }
        if (!opened && status.authorizeUrl) {
          const page = relayPage(status.authorizeUrl);
          if ("error" in page) throw new Error(t(page.error));
          opened = true;
          const toApp = relay.hostedReturn && page.state !== null && returnsToApp(page.url);
          setState({
            phase: "signIn",
            flowId,
            url: page.url,
            state: page.state,
            paste: page.paste,
            returnsToApp: toApp,
          });
          if (toApp && page.state !== null) {
            returnPending.current = true;
            awaitReturn(flowId, page.state, followUp);
            openReturnSession(page.url, page.state);
          } else await Linking.openURL(page.url).catch(() => setError(t("mobile.marketplace.app.openFailed")));
        }
        await pause();
      }
      throw new Error(sourceText(hostText("error.mcp.relayEnded")));
    } catch (cause) {
      if (activeFlow.current === flowId) {
        activeFlow.current = null;
        await relay.cancel(flowId).catch(() => undefined);
      }
      throw cause;
    } finally {
      if (mounted.current) {
        stopReturn.current?.();
        stopReturn.current = null;
        forgetMcpSignInReturn(flowId);
        setState({ phase: "idle" });
        setPasting(false);
      }
    }
  }

  async function paste(address: string) {
    if (state.phase !== "signIn") {
      setError(sourceText(hostText("error.mcp.relayEnded")));
      return;
    }
    const query = relayCallbackQuery(address, state.state);
    if (query === null) {
      setError(t("mobile.marketplace.app.pasteInvalid"));
      return;
    }
    if (pasting) return;
    await finish(state.flowId, query);
  }

  function reopen() {
    if (state.phase !== "signIn") return;
    setError(null);
    if (state.returnsToApp && state.state !== null) {
      openReturnSession(state.url, state.state);
      return;
    }
    void Linking.openURL(state.url).catch(() => setError(t("mobile.marketplace.app.openFailed")));
  }

  return { state, error, setError, mounted, pasting, signIn, paste, reopen };
}

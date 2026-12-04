import { type McpServerConfig, relayCallbackQuery } from "@openbot/contracts/ipc";
import { matchingSourceKeys } from "@openbot/i18n/source";
import { useEffect, useRef, useState } from "react";
import { Linking } from "react-native";
import { relayPage } from "@/features/servers/model/provider-admin";
import { useRelayStatusRetry } from "@/features/servers/model/use-relay-status-retry";
import { useMobileWorkspaceActions } from "@/features/workspace/context/mobile-workspace-context";
import { useText } from "@/shared/lib/text";

const RELAY_POLL_MS = 1_000;

export const RELAY_PASTE_PLACEHOLDER = "http://localhost/callback?code=…";

export type McpSignInRelayState =
  | { phase: "idle" }
  | { phase: "waiting"; flowId: string }
  | { phase: "signIn"; flowId: string; url: string; state: string | null; paste: boolean };

const pause = () => new Promise<void>((resolve) => setTimeout(resolve, RELAY_POLL_MS));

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
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      const flowId = activeFlow.current;
      activeFlow.current = null;
      if (flowId)
        void mcpSignInRelay(serverId)
          .cancel(flowId)
          .catch(() => undefined);
    };
  }, [mcpSignInRelay, serverId]);

  async function signIn(config: McpServerConfig): Promise<void> {
    setError(null);
    const relay = mcpSignInRelay(serverId);
    const flowId = await relay.start(config);
    activeFlow.current = flowId;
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
          if (status.result.error)
            throw new McpSignInResultError(sourceText(status.result.error), matchingSourceKeys(status.result.error)[0]);
          return;
        }
        if (!opened && status.authorizeUrl) {
          const page = relayPage(status.authorizeUrl);
          if ("error" in page) throw new Error(t(page.error));
          opened = true;
          setState({ phase: "signIn", flowId, url: page.url, state: page.state, paste: page.paste });
          await Linking.openURL(page.url).catch(() => setError(t("mobile.marketplace.app.openFailed")));
        }
        await pause();
      }
      throw new Error("The sign-in stopped because its page closed.");
    } catch (cause) {
      if (activeFlow.current === flowId) {
        activeFlow.current = null;
        await relay.cancel(flowId).catch(() => undefined);
      }
      throw cause;
    } finally {
      if (mounted.current) {
        setState({ phase: "idle" });
        setPasting(false);
      }
    }
  }

  async function paste(address: string) {
    if (state.phase !== "signIn") return;
    const query = relayCallbackQuery(address, state.state);
    if (query === null) {
      setError(t("mobile.marketplace.app.pasteInvalid"));
      return;
    }
    if (pasting) return;
    setError(null);
    setPasting(true);
    await mcpSignInRelay(serverId)
      .complete(state.flowId, query)
      .catch((cause: unknown) => setError(errorMessage(cause, t("mobile.marketplace.app.connectFailed"))))
      .finally(() => {
        if (mounted.current) setPasting(false);
      });
  }

  function reopen() {
    if (state.phase !== "signIn") return;
    void Linking.openURL(state.url).catch(() => setError(t("mobile.marketplace.app.openFailed")));
  }

  return { state, error, setError, mounted, pasting, signIn, paste, reopen };
}

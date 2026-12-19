import type { SignInRelayStatus } from "@openbot/contracts/ipc";
import { sourceText as hostText } from "@openbot/i18n/source";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { showFailureAlert } from "@/features/analytics/failure-reports";
import { useQueryScope } from "@/features/auth/context/mobile-session-context";
import {
  type McpSignInArrival,
  takeMcpSignInArrival,
  useMcpSignInArrivals,
  watchMcpSignInReturns,
} from "@/features/servers/model/mcp-sign-in-returns";
import {
  useMobileWorkspaceActions,
  useMobileWorkspaceSelector,
} from "@/features/workspace/context/mobile-workspace-context";
import { queryKeys } from "@/features/workspace/model/query-keys";
import { haptics } from "@/shared/lib/haptics";
import { showConfirmSheet } from "@/shared/lib/state-feedback";
import { currentText } from "@/shared/lib/text";

const RESULT_POLL_MS = 1_000;

const pause = () => new Promise<void>((resolve) => setTimeout(resolve, RESULT_POLL_MS));

function showFailure(cause: unknown): void {
  const { t, errorMessage } = currentText();
  showFailureAlert(
    cause,
    "settings",
    t("mobile.marketplace.app.connectFailed"),
    errorMessage(cause, t("mobile.marketplace.app.connectFailed")),
  );
}

function endedError(): Error {
  return new Error(currentText().sourceText(hostText("error.mcp.relayEnded")));
}

export function useMcpSignInReturns(): void {
  const { mcpSignInRelay } = useMobileWorkspaceActions();
  const queryClient = useQueryClient();
  const queryScope = useQueryScope();
  const arrivals = useMcpSignInArrivals((store) => store.arrivals);
  const ready = useMobileWorkspaceSelector((workspace) =>
    arrivals
      .filter(({ pending, query }) => query === null || workspace.canRelayMcpSignIn(pending.serverId))
      .map(({ pending }) => pending.flowId)
      .join("\n"),
  );

  useEffect(() => watchMcpSignInReturns(), []);

  useEffect(() => {
    async function result(arrival: McpSignInArrival, query: string): Promise<SignInRelayStatus> {
      const relay = mcpSignInRelay(arrival.pending.serverId);
      let status = await relay.complete(arrival.pending.flowId, query);
      let failure: unknown = null;
      while (!status.result) {
        if (Date.now() >= arrival.pending.expiresAt) throw failure ?? endedError();
        await pause();
        try {
          status = await relay.status(arrival.pending.flowId);
        } catch (cause) {
          failure = cause;
        }
      }
      return status;
    }

    async function finish(arrival: McpSignInArrival): Promise<void> {
      const { serverId } = arrival.pending;
      try {
        if (arrival.query === null) throw endedError();
        const status = await result(arrival, arrival.query);
        const { t, sourceText } = currentText();
        const error = status.result?.error;
        if (error !== null)
          throw new Error(error?.trim() ? sourceText(error) : t("error.backend.mcpAccessUnconfirmed"));
        void haptics.notification("success");
        showConfirmSheet(
          t("mobile.chat.mcpSignIn.signedIn"),
          t(
            arrival.pending.followUp
              ? "mobile.marketplace.app.connectAgainHint"
              : "mobile.marketplace.app.connectedHint",
          ),
        );
      } catch (cause) {
        showFailure(cause);
      } finally {
        void queryClient.invalidateQueries({ queryKey: queryKeys.mcpSignIns(queryScope, serverId) });
      }
    }

    for (const flowId of ready ? ready.split("\n") : []) {
      const arrival = takeMcpSignInArrival(flowId);
      if (arrival) void finish(arrival);
    }
  }, [ready, mcpSignInRelay, queryClient, queryScope]);
}

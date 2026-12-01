import type { AgentApproval, NearWalletDesktopApi, ServerSummary } from "@openbot/contracts/ipc";
import { NEAR_WALLET_CAPABILITY } from "@openbot/contracts/team-protocol/near-wallet-v1";
import { createEffect, createMemo } from "solid-js";
import { serverCanAdminister } from "../servers/server-capabilities";
import { hostNearWalletApi } from "../vault/near-wallet-port";
import { createNearWalletStore } from "../vault/stores/near-wallet-store";
import { NearPaymentCard } from "./conversation-cards";
import type { ConversationRuntime } from "./conversation-runtime";

type ApprovalAnswer = () => Promise<boolean>;

export function nearWalletApi(
  server: ServerSummary | undefined,
  runtime: ConversationRuntime | undefined,
): NearWalletDesktopApi | null {
  if (runtime) return runtime.nearWallet ?? null;
  if (!serverCanAdminister(server, NEAR_WALLET_CAPABILITY)) return null;
  return server.kind === "local" ? window.openbot.nearWallet : hostNearWalletApi(server.id);
}

export function useNearPaymentApproval(source: () => NearWalletDesktopApi | null) {
  const api = createMemo(source);
  const wallet = createNearWalletStore(() => {
    const current = api();
    if (!current) throw new Error("The NEAR wallet is not available.");
    return current;
  });
  createEffect(api, (current) => {
    wallet.reset();
    if (!current) return;
    const stop = wallet.subscribe();
    void wallet.refresh().catch(() => undefined);
    return stop;
  });
  const payment = (approval: AgentApproval) => {
    if (approval.kind !== "permissions" || !api()) return undefined;
    const requestId = String(approval.requestId);
    return wallet.state.status.payments.find((candidate) => candidate.requestId === requestId);
  };
  const card = (approval: AgentApproval, onApprove: ApprovalAnswer, onReject: ApprovalAnswer) => {
    const pending = payment(approval);
    if (!pending) return undefined;
    return (
      <NearPaymentCard
        payment={pending}
        status={wallet.state.status}
        actions={wallet.actions}
        onApprove={onApprove}
        onReject={onReject}
      />
    );
  };
  return { payment, card, wallet };
}

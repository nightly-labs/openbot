import { type AgentProviderStatus, DEFAULT_PROVIDER_ACCOUNT_ID } from "@openbot/contracts/ipc";

export type CodexLiveAccess = "ready" | "signIn" | "otherModelServer";

export function codexLiveAccess(providers: readonly AgentProviderStatus[] | undefined): CodexLiveAccess | undefined {
  const codex = providers?.find((provider) => provider.id === "codex");
  if (!codex || codex.connectionState === "connecting") return undefined;
  if (codex.state === "sign-in-required" || codex.state === "not-installed") return "signIn";
  if (codex.state !== "available") return undefined;
  if (hasPlanAccount(codex)) return "ready";
  if (codex.apiKeyInUse) return "signIn";
  return codex.routesOutsideOpenai ? "otherModelServer" : "ready";
}

export function codexLiveOffered(providers: readonly AgentProviderStatus[] | undefined): boolean {
  const access = codexLiveAccess(providers);
  return access !== "signIn" && access !== "otherModelServer";
}

function hasPlanAccount(codex: AgentProviderStatus): boolean {
  return (
    codex.accounts?.some(
      (account) => account.id !== DEFAULT_PROVIDER_ACCOUNT_ID && account.state === "connected" && !account.usesApiKey,
    ) ?? false
  );
}

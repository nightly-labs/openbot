import {
  type AgentEvent,
  type AgentProviderId,
  type AgentStatus,
  type AgentSummary,
  DEFAULT_PROVIDER_ACCOUNT_ID,
  type ProviderAccountPoolStrategy,
} from "@openbot/contracts/ipc";
import { CLAUDE_API_KEY_ACCOUNT_ID } from "@openbot/contracts/team-protocol/claude-api-key-v1";
import { PROVIDER_ACCOUNT_MODELS_LIMIT } from "@openbot/contracts/team-protocol/provider-account-models-v1";
import {
  PROVIDER_ACCOUNTS_PARTS,
  type ProviderAccountsPart,
} from "@openbot/contracts/team-protocol/provider-accounts-events-v1";
import { PROVIDER_ACCOUNTS_MESSAGE_LIMIT } from "@openbot/contracts/team-protocol/provider-accounts-v1";
import { sourceText } from "@openbot/i18n/source";
import { Cause, Effect, Exit, Option, Semaphore } from "effect";
import { providerLabel } from "../backend/agent/thread-items";
import { AgentLifecycleFailed, type AgentService } from "../backend/agent-service";
import type { BrowserHost } from "../backend/browser-host";
import { type HostSignInPageMode, HostSignInPages } from "./host-sign-in-pages";

export interface ProviderAccountsHostDependencies {
  service: Pick<
    AgentService,
    | "getStatus"
    | "getProviderAccountUsage"
    | "listAgents"
    | "updateAgent"
    | "signInProviderAccountOnHost"
    | "connectProviderAccountKey"
    | "startProviderAccountCodeLogin"
    | "submitProviderAccountCodeLogin"
    | "providerAccountCodeLoginStatus"
    | "cancelProviderAccountSignIn"
    | "renameProviderAccount"
    | "removeProviderAccount"
    | "setProviderAccountPool"
    | "setLiveVoiceAccount"
    | "liveVoiceAccount"
  >;
  browser: Pick<BrowserHost, "openPrivate" | "privateTab" | "close">;
}

export interface AccountChangeSource
  extends Pick<AgentService, "getStatus" | "listAgents" | "liveVoiceAccount" | "providerAccountModelsRevision"> {
  on(event: "event", listener: (event: AgentEvent) => void): unknown;
  off(event: "event", listener: (event: AgentEvent) => void): unknown;
  providerAccountsChanged(parts: readonly ProviderAccountsPart[]): void;
}

type AccountAgent = Pick<AgentSummary, "id" | "providerAccountId">;

const ACCOUNT_CHANGE_CHECK_DELAY_MS = 250;

export class ProviderAccountsHost {
  readonly #dependencies: ProviderAccountsHostDependencies;
  readonly #pages: HostSignInPages<AgentProviderId, { error: string | null }>;
  readonly #starting = Semaphore.makeUnsafe(1);
  #stopWatching: (() => void) | null = null;

  constructor(dependencies: ProviderAccountsHostDependencies) {
    this.#dependencies = dependencies;
    this.#pages = new HostSignInPages(dependencies.browser);
  }

  list() {
    return accountList(this.#dependencies.service.getStatus(), this.#dependencies.service.listAgents());
  }

  models(includeListed = false) {
    return accountModels(this.#dependencies.service.getStatus(), includeListed);
  }

  pools() {
    return accountPools(this.#dependencies.service.getStatus());
  }

  watchChanges(source: AccountChangeSource, listening: () => boolean): void {
    if (this.#stopWatching) return;
    let status = source.getStatus();
    let agents: readonly AccountAgent[] = source.listAgents();
    const keys = () =>
      accountChangeKeys(status, agents, source.providerAccountModelsRevision(), source.liveVoiceAccount());
    let seen = keys();
    let check: ReturnType<typeof setTimeout> | null = null;
    const compare = () => {
      check = null;
      const next = keys();
      const parts = PROVIDER_ACCOUNTS_PARTS.filter((part) => next[part] !== seen[part]);
      seen = next;
      if (parts.length > 0) source.providerAccountsChanged(parts);
    };
    const listener = (event: AgentEvent) => {
      if (event.type === "status") status = event.status;
      else if (event.type === "agents-changed") agents = event.agents;
      else return;
      if (check || !listening()) return;
      check = setTimeout(compare, ACCOUNT_CHANGE_CHECK_DELAY_MS);
      check.unref?.();
    };
    source.on("event", listener);
    this.#stopWatching = () => {
      source.off("event", listener);
      if (check) clearTimeout(check);
      check = null;
    };
  }

  setPool(provider: AgentProviderId, enabled: boolean, leftOut: readonly string[]) {
    return this.#dependencies.service.setProviderAccountPool(provider, enabled, leftOut).pipe(Effect.asVoid);
  }

  poolStrategies() {
    return accountPoolStrategies(this.#dependencies.service.getStatus());
  }

  setPoolStrategy(provider: AgentProviderId, strategy: ProviderAccountPoolStrategy) {
    const pool = this.#dependencies.service.getStatus().providers?.find((row) => row.id === provider)?.accountPool;
    if (!pool) return Effect.void;
    return this.#dependencies.service
      .setProviderAccountPool(provider, true, pool.leftOut, strategy)
      .pipe(Effect.asVoid);
  }

  liveVoiceAccount() {
    return { accountId: this.#dependencies.service.liveVoiceAccount() };
  }

  setLiveVoiceAccount(accountId: string | null) {
    return this.#dependencies.service.setLiveVoiceAccount(accountId).pipe(Effect.asVoid);
  }

  readonly usage = Effect.fn("ProviderAccountsHost.usage")(function* (this: ProviderAccountsHost) {
    return yield* this.#dependencies.service.getProviderAccountUsage();
  }).bind(this);

  startSignIn(provider: AgentProviderId, accountId: string | null, mode: HostSignInPageMode = "tab", atHost = false) {
    return this.#pages.interrupt(provider).pipe(
      Effect.andThen(
        this.#pages.start(
          provider,
          (openPage) => this.#dependencies.service.signInProviderAccountOnHost(provider, accountId, openPage, atHost),
          (exit) => resultOf(provider, exit),
          mode,
        ),
      ),
      (start) => this.#starting.withPermit(start),
    );
  }

  startRelay(provider: AgentProviderId, accountId: string | null, atHost = false) {
    return this.startSignIn(provider, accountId, "relay", atHost);
  }

  relayStatus(provider: AgentProviderId): { pageUrl: string | null; result: { error: string | null } | null } {
    return { pageUrl: this.#pages.pageUrl(provider), result: this.signInStatus(provider).result };
  }

  signInStatus(provider: AgentProviderId) {
    return this.#pages.status(provider) ?? { tabId: null, result: { error: endedText(provider) } };
  }

  connectKey(provider: AgentProviderId, accountId: string | null, key: string) {
    return this.#dependencies.service.connectProviderAccountKey(provider, accountId, key).pipe(Effect.asVoid);
  }

  startCodeSignIn(provider: AgentProviderId, accountId: string | null) {
    return this.#dependencies.service.startProviderAccountCodeLogin(provider, accountId);
  }

  submitCodeSignIn(provider: AgentProviderId, accountId: string, code: string): void {
    this.#dependencies.service.submitProviderAccountCodeLogin(provider, accountId, code);
  }

  codeSignInStatus(provider: AgentProviderId, accountId: string) {
    const { result } = this.#dependencies.service.providerAccountCodeLoginStatus(provider, accountId);
    return { result: result && { error: result.error?.slice(0, PROVIDER_ACCOUNTS_MESSAGE_LIMIT) ?? null } };
  }

  cancelCodeSignIn(provider: AgentProviderId, accountId: string) {
    return this.#dependencies.service.cancelProviderAccountSignIn(provider, accountId).pipe(Effect.asVoid);
  }

  cancelSignIn(provider: AgentProviderId) {
    return this.#pages.interrupt(provider);
  }

  rename(provider: AgentProviderId, accountId: string, label: string | null) {
    return this.#dependencies.service.renameProviderAccount(provider, accountId, label).pipe(Effect.asVoid);
  }

  remove(provider: AgentProviderId, accountId: string) {
    if (provider === "claude" && accountId === CLAUDE_API_KEY_ACCOUNT_ID)
      return Effect.fail(
        new AgentLifecycleFailed({
          operation: "removeProviderAccount",
          cause: new Error(sourceText("error.provider.accountUsesKey", { provider: providerLabel(provider) })),
        }),
      );
    return this.#dependencies.service.removeProviderAccount(provider, accountId).pipe(Effect.asVoid);
  }

  setAgentAccount(agentId: string, accountId: string | null, checkAccountModels = true) {
    return this.#dependencies.service
      .updateAgent({ agentId, providerAccountId: accountId }, undefined, false, checkAccountModels)
      .pipe(Effect.asVoid);
  }

  close() {
    return Effect.sync(() => {
      this.#stopWatching?.();
      this.#stopWatching = null;
    }).pipe(Effect.andThen(this.#pages.close()));
  }
}

function accountChangeKeys(
  status: AgentStatus,
  agents: readonly AccountAgent[],
  modelsRevision: number,
  liveVoiceAccount: string | null,
): Record<ProviderAccountsPart, string> {
  const rows = (status.providers ?? []).flatMap((row) => (row.accounts ? [{ row, accounts: row.accounts }] : []));
  const pooled = rows.flatMap(({ row }) => (row.accountPool ? [{ provider: row.id, pool: row.accountPool }] : []));
  const assigned = agents.flatMap((agent) =>
    agent.providerAccountId && agent.providerAccountId !== DEFAULT_PROVIDER_ACCOUNT_ID
      ? [agent.id, agent.providerAccountId]
      : [],
  );
  return {
    accounts: JSON.stringify([
      rows.map(({ row, accounts }) => [
        row.id,
        accounts.map((account) => [
          account.id,
          account.label,
          account.email,
          account.state,
          account.message,
          account.usesApiKey === true,
        ]),
      ]),
      assigned,
    ]),
    models: JSON.stringify([
      modelsRevision,
      rows.map(({ row, accounts }) => [
        row.id,
        accounts.flatMap((account) =>
          account.models?.length || account.listedModelIds
            ? [[account.id, account.models?.map((model) => model.id), account.listedModelIds]]
            : [],
        ),
      ]),
    ]),
    pools: JSON.stringify(pooled.map(({ provider, pool }) => [provider, pool.leftOut, pool.inUse])),
    poolStrategies: JSON.stringify(pooled.map(({ provider, pool }) => [provider, pool.strategy ?? "fillFirst"])),
    liveVoice: JSON.stringify(liveVoiceAccount),
  };
}

function accountList(status: AgentStatus, agentList: readonly AgentSummary[]) {
  const providers = (status.providers ?? []).flatMap((row) =>
    row.accounts
      ? [
          {
            provider: row.id,
            accounts: row.accounts.map(({ models: _models, listedModelIds: _ids, ...account }) => ({
              ...account,
              message: account.message?.slice(0, PROVIDER_ACCOUNTS_MESSAGE_LIMIT) ?? null,
            })),
          },
        ]
      : [],
  );
  const agents = agentList.flatMap((agent) =>
    agent.providerAccountId && agent.providerAccountId !== DEFAULT_PROVIDER_ACCOUNT_ID
      ? [{ agentId: agent.id, accountId: agent.providerAccountId }]
      : [],
  );
  return { providers, agents };
}

function accountModels(status: AgentStatus, includeListed: boolean) {
  const providers = (status.providers ?? []).flatMap((row) => {
    const accounts = (row.accounts ?? []).flatMap((account) => {
      const ids = includeListed ? account.listedModelIds : undefined;
      const listed = ids && ids.length <= PROVIDER_ACCOUNT_MODELS_LIMIT ? ids : undefined;
      if (!account.models?.length && !listed) return [];
      const models = (account.models ?? [])
        .slice(0, PROVIDER_ACCOUNT_MODELS_LIMIT)
        .map(({ provider: _provider, listing: _listing, ...model }) => model);
      return [{ accountId: account.id, models, ...(listed ? { listedModelIds: listed } : {}) }];
    });
    return accounts.length ? [{ provider: row.id, accounts }] : [];
  });
  return { providers };
}

function accountPools(status: AgentStatus) {
  const pools = (status.providers ?? []).flatMap((row) =>
    row.accounts && row.accountPool
      ? [{ provider: row.id, leftOut: row.accountPool.leftOut, inUse: row.accountPool.inUse }]
      : [],
  );
  return { pools };
}

function accountPoolStrategies(status: AgentStatus) {
  const strategies = (status.providers ?? []).flatMap((row) =>
    row.accounts && row.accountPool ? [{ provider: row.id, strategy: row.accountPool.strategy ?? "fillFirst" }] : [],
  );
  return { strategies };
}

function endedText(provider: AgentProviderId): string {
  return sourceText("error.provider.hostSignInEnded", { provider: providerLabel(provider) });
}

function resultOf(provider: AgentProviderId, exit: Exit.Exit<void, { cause: unknown }>): { error: string | null } {
  if (Exit.isSuccess(exit)) return { error: null };
  const failure = Cause.findErrorOption(exit.cause);
  const cause = Option.isSome(failure) ? failure.value.cause : undefined;
  return {
    error: (cause instanceof Error ? cause.message : endedText(provider)).slice(0, PROVIDER_ACCOUNTS_MESSAGE_LIMIT),
  };
}

import { spawn } from "node:child_process";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { isDeepStrictEqual } from "node:util";
import {
  type AgentProviderId,
  accountUsageHasReading,
  poolsProviderAccounts,
} from "@openbot/contracts/agent-providers";
import {
  type AccountUsage,
  type AccountUsageLimit,
  type AccountUsageReadFailedReason,
  type AgentModelOption,
  agentProviderDescriptor,
  DEFAULT_PROVIDER_ACCOUNT_ID,
  MAX_PROVIDER_ACCOUNTS,
  type ProviderAccountCodeLoginStart,
  type ProviderAccountCodeLoginStatus,
  type ProviderAccountPoolStrategy,
  type ProviderAccountState,
  type ProviderAccountStatus,
  type ProviderUsageResetOutcome,
  type ProviderUsageResets,
  usageQuotaForModel,
} from "@openbot/contracts/ipc";
import { CLAUDE_API_KEY_ACCOUNT_ID } from "@openbot/contracts/team-protocol/claude-api-key-v1";
import { sourceText } from "@openbot/i18n/source";
import { createOpenBotLogger } from "@openbot/logging";
import { Cause, Deferred, Effect, Exit, Fiber, Schema, type Scope, Semaphore } from "effect";
import { googleSignInByOpenBot, startAcpAuthentication } from "./../acp-sign-in";
import type { AgentClient } from "./../agent-client";
import { type AgentCliInfo, cliPathEnvironment, cliSpawnTarget } from "./../cli";
import type { ProcessLaunch } from "../process-launch";
import { type AccountReadResult, CLAUDE_CLI_API_KEY_ACCOUNT_TYPE } from "./../protocol";
import { ProviderSignInError } from "../provider-client-effects";
import {
  isKeyAccountSupport,
  type ProviderAccountSupport,
  type ProviderHomeAccountSupport,
  requireProviderDriver,
} from "./../provider-drivers";
import type { ProviderTempOptions } from "./../provider-temp";
import { shortenDiagnostic } from "./../stderr-diagnostics";
import { stopProcessTree } from "../windows-process-tree";
import { type ModelAccountUsage, readFailedUsageLimit, UsageReadFailed, usageWindowResetSince } from "./account-usage";
import { captureBrowser, signInPageByOpenBot } from "./browser-capture";
import {
  type CliCodeLogin,
  type CliCodePrompt,
  PROMPT_TIMEOUT_MS,
  pasteCodeLoginSupported,
  startCliCodeLogin,
} from "./cli-code-login";
import { signInCodexAccountWithAppServer } from "./codex-account-login";
import type { ProviderAccountStore, StoredProviderAccount, StoredProviderAccountPool } from "./provider-account-store";
import { ProviderProcessFailed, waitForSignInProcess, waitForSuccessfulProcess } from "./provider-status";
import { providerLabel } from "./thread-items";
import { UsageReadGate } from "./usage-read-gate";

const logger = createOpenBotLogger("provider-accounts");

const ACCOUNT_CHECK_TTL_MS = 5 * 60_000;
const ACCOUNT_CLI_CONCURRENCY = 4;

export class ProviderAccountFailed extends Schema.TaggedError<ProviderAccountFailed>()("ProviderAccountFailed", {
  cause: Schema.Defect(),
}) {}

function accountFailure(text: string): ProviderAccountFailed {
  return new ProviderAccountFailed({ cause: new Error(text) });
}

interface CapturedPage {
  readonly url: string;
  readonly opened: boolean;
}

interface SignInPageWait {
  readonly provider: AgentProviderId;
  readonly page: Deferred.Deferred<CapturedPage>;
  readonly expiresAt: number;
}

function keepCapturedPage(
  openExternal: (url: string) => Promise<void>,
  page: Deferred.Deferred<CapturedPage>,
): (url: string) => Promise<void> {
  return (url) =>
    openExternal(url).then(
      () => void Deferred.doneUnsafe(page, Effect.succeed({ url, opened: true })),
      () => void Deferred.doneUnsafe(page, Effect.succeed({ url, opened: false })),
    );
}

function failWithoutPage(page: Deferred.Deferred<CapturedPage>): Effect.Effect<never, ProviderAccountFailed> {
  return Deferred.await(page).pipe(
    Effect.timeoutOrElse({
      duration: PROMPT_TIMEOUT_MS,
      orElse: () => Effect.fail(accountFailure(sourceText("error.provider.codeLoginNoLink"))),
    }),
    Effect.andThen(Effect.never),
  );
}

export function ownApiKeyNotice(account: AccountReadResult["account"] | undefined): string | null {
  return account?.type === CLAUDE_CLI_API_KEY_ACCOUNT_TYPE ? sourceText("status.provider.claudeOwnApiKey") : null;
}

type ProviderKeyCheck = (
  key: string,
  providerVariables: Readonly<Record<string, string>>,
) => Effect.Effect<boolean, { readonly cause: unknown }>;

interface AccountLogin {
  email: string | null;
  organization: string | null;
}

interface AccountState {
  state: ProviderAccountState;
  email: string | null;
  organization: string | null;
  message: string | null;
  usesApiKey: boolean;
  checkedAt: number;
}

export interface ProviderAccountsHost {
  scope(): Scope.Scope;
  cli(provider: AgentProviderId): AgentCliInfo | undefined;
  defaultLogin(provider: AgentProviderId): AccountLogin | null;
  apiKey(provider: AgentProviderId): string | null;
  accountKey(provider: AgentProviderId, accountId: string): string | null;
  saveAccountKey(
    provider: AgentProviderId,
    accountId: string,
    key: string | null,
  ): Effect.Effect<void, ProviderAccountFailed>;
  defaultUsesApiKey(provider: AgentProviderId): boolean;
  defaultSignedOut(provider: AgentProviderId): boolean;
  signInTemp(provider: AgentProviderId): ProviderTempOptions | undefined;
  signInVariables(provider: AgentProviderId): Readonly<Record<string, string>>;
  providerVariables?(provider: AgentProviderId): Readonly<Record<string, string>>;
  readonly launchProcess?: ProcessLaunch | undefined;
  authenticate(
    provider: AgentProviderId,
    cli: AgentCliInfo,
    accountEnvironment: Readonly<Record<string, string>>,
    longStart?: boolean,
  ): Effect.Effect<{ client: AgentClient; account: NonNullable<AccountReadResult["account"]> }, ProviderAccountFailed>;
  stopClient(client: AgentClient): Effect.Effect<void>;
  loginClient?(
    provider: AgentProviderId,
    cli: AgentCliInfo,
    accountEnvironment: Readonly<Record<string, string>>,
  ): AgentClient;
  agentClient(provider: AgentProviderId, accountId: string): AgentClient | null;
  isAccountBusy(provider: AgentProviderId, accountId: string): boolean;
  stopAgentClients(provider: AgentProviderId, accountId: string): Effect.Effect<void>;
  readUsage(client: AgentClient, model?: string): Effect.Effect<ModelAccountUsage, ProviderAccountFailed>;
  readIdleUsage?(
    provider: AgentProviderId,
    accountEnvironment: Readonly<Record<string, string>>,
    model?: string,
  ): Effect.Effect<AccountUsage, ProviderAccountFailed> | undefined;
  readModels(client: AgentClient): Effect.Effect<AgentModelOption[] | null>;
  resetCredits(client: AgentClient): number | null | undefined;
  consumeUsageReset(client: AgentClient): Effect.Effect<ProviderUsageResetOutcome, ProviderAccountFailed>;
  changed(): void;
  modelsListed?(provider: AgentProviderId, accountId: string): Effect.Effect<void>;
  signedIn?(provider: AgentProviderId, accountId: string): Effect.Effect<void>;
  usageChanged(limit: AccountUsageLimit): void;
  redact(text: string): string;
}

export class ProviderAccounts {
  readonly #store: ProviderAccountStore;
  readonly #host: ProviderAccountsHost;
  readonly #states = new Map<string, AccountState>();
  readonly #removing = new Set<string>();
  readonly #signIns = new Map<string, Fiber.Fiber<string | null>>();
  readonly #added = new Set<string>();
  readonly #codeResults = new Map<string, { error: string | null }>();
  readonly #codeSignIns = new Set<string>();
  readonly #pasteLogins = new Map<string, CliCodeLogin>();
  readonly #signInPages = new Map<string, SignInPageWait>();
  readonly #checks = new Map<string, Fiber.Fiber<void>>();
  readonly #checkPermits = Semaphore.makeUnsafe(ACCOUNT_CLI_CONCURRENCY);
  readonly #usage = new Map<string, { limit: AccountUsageLimit; resetCredits: number | null | undefined }>();
  readonly #usageGates = new Map<string, UsageReadGate>();
  readonly #usageFailures = new Map<string, AccountUsageReadFailedReason | null>();
  readonly #usageForgets = new Map<string, number>();
  readonly #models = new Map<string, AgentModelOption[]>();
  #modelsRevision = 0;

  constructor(store: ProviderAccountStore, host: ProviderAccountsHost) {
    this.#store = store;
    this.#host = host;
  }

  static support(provider: AgentProviderId): ProviderAccountSupport | undefined {
    return provider === "acp" ? undefined : requireProviderDriver(provider).accounts;
  }

  static signOutCommand(provider: AgentProviderId): ProviderHomeAccountSupport["signOut"] {
    return homeSupport(provider)?.signOut ?? requireProviderDriver(provider).signOut;
  }

  account(provider: AgentProviderId, accountId: string | undefined): StoredProviderAccount | null {
    if (!accountId || accountId === DEFAULT_PROVIDER_ACCOUNT_ID || !ProviderAccounts.support(provider)) return null;
    return this.#store.get(provider, accountId);
  }

  environment(account: StoredProviderAccount): Readonly<Record<string, string>> {
    const support = ProviderAccounts.support(account.provider);
    if (!support) throw new Error("Invalid provider account.");
    if (isKeyAccountSupport(support))
      return support.keyEnvironment(this.#host.accountKey(account.provider, account.id) ?? "");
    const key = isKeyAccount(account) ? this.#host.apiKey(account.provider) : null;
    const ownKey = this.#ownKey(account);
    return {
      [support.homeVariable]: this.#store.home(account),
      ...(key ? { ANTHROPIC_API_KEY: key } : {}),
      ...(ownKey && support.keyAccount ? { [support.keyAccount.variable]: ownKey } : {}),
    };
  }

  supported(provider: AgentProviderId): boolean {
    return this.#support(provider) !== undefined;
  }

  #support(provider: AgentProviderId): ProviderAccountSupport | undefined {
    const support = ProviderAccounts.support(provider);
    if (!support?.supports) return support;
    const cli = this.#host.cli(provider);
    return cli && support.supports(cli) ? support : undefined;
  }

  connected(provider: AgentProviderId, accountId: string): boolean | undefined {
    if (!this.#support(provider)) return undefined;
    if (accountId === DEFAULT_PROVIDER_ACCOUNT_ID) return !this.#host.defaultSignedOut(provider);
    const account = this.#store.get(provider, accountId);
    if (!account || (isKeyAccount(account) && this.#host.defaultUsesApiKey(provider))) return false;
    return this.#states.get(account.id)?.state === "connected";
  }

  hasAddedAccounts(provider: AgentProviderId): boolean {
    return ProviderAccounts.support(provider) !== undefined && this.#store.list(provider).length > 0;
  }

  rows(
    provider: AgentProviderId,
    defaultEmail: string | null,
    defaultMessage: string | null,
  ): ProviderAccountStatus[] | undefined {
    if (!this.#support(provider)) return undefined;
    return [
      {
        id: DEFAULT_PROVIDER_ACCOUNT_ID,
        label: this.#store.defaultLabel(provider),
        email: defaultEmail,
        state: this.#host.defaultSignedOut(provider) ? "signed-out" : "connected",
        message: defaultMessage,
        ...(this.#host.defaultUsesApiKey(provider) ? { usesApiKey: true } : {}),
      },
      ...this.#store
        .list(provider)
        .filter((account) => !isKeyAccount(account) || !this.#host.defaultUsesApiKey(provider))
        .map((account) => {
          const state = this.#states.get(account.id);
          const models = this.#models.get(account.id);
          return {
            id: account.id,
            label: account.label,
            email: state?.email ?? null,
            state: state?.state ?? "checking",
            message: this.#removing.has(removalKey(provider, account.id))
              ? sourceText("status.provider.accountRemovesAfterTurn")
              : (state?.message ?? null),
            ...(this.#usesKeyLogin(account) ? { usesApiKey: true } : {}),
            ...(models ? { models: structuredClone(models) } : {}),
          };
        }),
    ];
  }

  models(provider: AgentProviderId, accountId: string | undefined): AgentModelOption[] {
    return this.listedModels(provider, accountId) ?? [];
  }

  modelsRevision(): number {
    return this.#modelsRevision;
  }

  listedModels(provider: AgentProviderId, accountId: string | undefined): AgentModelOption[] | null {
    const account = this.account(provider, accountId);
    if (!account) return [];
    const models = this.#models.get(account.id);
    return models ? structuredClone(models) : null;
  }

  readonly connect = Effect.fn("ProviderAccounts.connect")(function* (
    this: ProviderAccounts,
    provider: AgentProviderId,
    accountId: string | null,
    openExternal: (url: string) => Promise<void>,
    onHost: boolean,
    code?: Deferred.Deferred<CliCodePrompt | null>,
  ) {
    const support = this.#support(provider);
    const name = providerLabel(provider);
    if (!support) return yield* accountFailure(sourceText("error.provider.accountsUnsupported", { provider: name }));
    if (isKeyAccountSupport(support))
      return yield* accountFailure(sourceText("error.provider.accountNeedsKey", { provider: name }));
    const cli = this.#host.cli(provider);
    if (!cli) return yield* accountFailure(sourceText("error.provider.accountNeedsConnection", { provider: name }));
    if (code && !support.codeSignIn)
      return yield* accountFailure(sourceText("error.provider.noCodeSignIn", { provider: name }));
    if (
      code &&
      support.codeSignIn?.flow === "paste" &&
      !support.codeSignIn.command.pipedInput &&
      !pasteCodeLoginSupported()
    )
      return yield* accountFailure(sourceText("error.provider.codeLoginUnsupported"));
    let account: StoredProviderAccount;
    const added = accountId === null;
    if (added) {
      const created = yield* this.#store
        .create(provider)
        .pipe(Effect.mapError((error) => new ProviderAccountFailed({ cause: error.cause })));
      if (!created)
        return yield* accountFailure(
          sourceText("error.provider.accountLimit", { provider: name, limit: MAX_PROVIDER_ACCOUNTS }),
        );
      account = created;
    } else {
      const stored = this.account(provider, accountId);
      if (!stored) return yield* accountFailure(sourceText("error.provider.accountNotFound", { provider: name }));
      if (isKeyAccount(stored) || this.#ownKey(stored))
        return yield* accountFailure(sourceText("error.provider.accountUsesKey", { provider: name }));
      account = stored;
    }
    const command = support.signIn;
    const codeSignIn = code ? support.codeSignIn : undefined;
    const addedFromBrowserAccount = added && !code && "kind" in command && !googleSignInByOpenBot(onHost);
    if (!added && !codeSignIn && "kind" in command) {
      if (this.#host.isAccountBusy(provider, account.id))
        return yield* accountFailure(sourceText("error.provider.cliBusyReconnect", { provider: name }));
      yield* this.#host.stopAgentClients(provider, account.id);
    }
    yield* this.#interrupt(account.id);
    if (added) this.#added.add(account.id);
    else {
      this.#forgetUsage(account.id);
      this.#usageGate(account.id).reset();
    }
    const pageWait: SignInPageWait | undefined =
      !onHost && !code && !("kind" in command) && signInPageByOpenBot(false, command)
        ? { provider, page: Deferred.makeUnsafe<CapturedPage>(), expiresAt: Date.now() + command.timeoutMs }
        : undefined;
    if (code || pageWait) this.#codeResults.delete(account.id);
    if (code) this.#codeSignIns.add(account.id);
    if (pageWait) this.#signInPages.set(account.id, pageWait);
    this.#setState(account.id, { state: "connecting", message: null });
    const signIn = Effect.scoped(
      Effect.gen({ self: this }, function* () {
        if (code && codeSignIn) {
          const { argv, closeInput, pipedInput } = codeSignIn.command;
          const env = {
            ...cliPathEnvironment(cli),
            ...codeSignIn.command.env(cli),
            ...this.environment(account),
            ...this.#host.signInVariables(provider),
          };
          const login = yield* startCliCodeLogin({
            flow: codeSignIn.flow,
            executable: cli.executable,
            argv: typeof argv === "function" ? argv({ ...process.env, ...env }) : argv,
            env,
            timeoutMs: codeSignIn.command.timeoutMs,
            ...(closeInput ? { closeInput: true } : {}),
            ...(pipedInput ? { pipedInput: true } : {}),
          }).pipe(Effect.mapError((error) => new ProviderAccountFailed({ cause: error.cause })));
          const prompt = yield* login.prompt.pipe(
            Effect.mapError((error) => new ProviderAccountFailed({ cause: error.cause })),
          );
          if (prompt?.flow === "paste") {
            this.#pasteLogins.set(account.id, login);
            yield* Effect.addFinalizer(() => Effect.sync(() => this.#pasteLogins.delete(account.id)));
          }
          yield* Deferred.succeed(code, prompt);
          return yield* login.done.pipe(Effect.mapError((error) => new ProviderAccountFailed({ cause: error.cause })));
        }
        if ("kind" in command) {
          const login = yield* startAcpAuthentication({
            executable: cli.executable,
            argv: command.argv,
            env: {
              ...cliPathEnvironment(cli),
              ...command.env,
              ...this.environment(account),
              ...this.#host.signInVariables(provider),
            },
            methodId: command.methodId,
            timeoutMs: command.timeoutMs,
            ...(added ? {} : { logout: true }),
            privateTemp: this.#host.signInTemp(provider),
            launchProcess: this.#host.launchProcess,
            ...(googleSignInByOpenBot(onHost)
              ? {
                  openSignInPage: {
                    site: "google",
                    open: openExternal,
                    ...(onHost
                      ? {
                          otherDevice: sourceText(
                            added
                              ? "error.provider.geminiOtherDeviceAccount"
                              : "error.provider.geminiOtherDeviceUseCode",
                          ),
                        }
                      : {}),
                  },
                }
              : {}),
          });
          return yield* login.done;
        }
        const loginClient = this.#host.loginClient?.bind(this.#host);
        if (loginClient && command.pageFromAppServerOn?.includes(process.platform))
          return yield* signInCodexAccountWithAppServer(
            () => loginClient(provider, cli, this.environment(account)),
            openExternal,
            command.timeoutMs,
          ).pipe(Effect.mapError((error) => signInCause(error) ?? new ProviderAccountFailed({ cause: error.cause })));
        const browser = signInPageByOpenBot(onHost, command)
          ? yield* captureBrowser(pageWait ? keepCapturedPage(openExternal, pageWait.page) : openExternal)
          : {};
        const target = cliSpawnTarget(cli.executable, command.argv);
        const child = yield* Effect.acquireRelease(
          Effect.sync(() =>
            spawn(target.command, target.args, {
              cwd: process.cwd(),
              env: {
                ...process.env,
                ...cliPathEnvironment(cli),
                ...command.env(cli),
                ...this.environment(account),
                ...browser,
              },
              stdio: command.failureText ? ["ignore", "pipe", "pipe"] : "ignore",
              shell: false,
              windowsHide: process.platform === "win32",
              windowsVerbatimArguments: target.windowsVerbatimArguments,
            }),
          ),
          (child) => stopProcessTree(child).pipe(Effect.ignore),
        );
        const finished = waitForSignInProcess(child, command).pipe(
          Effect.mapError((error) => (error.cause instanceof ProviderSignInError ? error.cause : error)),
        );
        yield* pageWait ? Effect.raceFirst(finished, failWithoutPage(pageWait.page)) : finished;
      }),
    ).pipe(
      Effect.andThen(this.#check(account, true, addedFromBrowserAccount)),
      Effect.andThen(this.#host.signedIn?.(provider, account.id) ?? Effect.void),
      Effect.onError((cause) =>
        Cause.hasInterruptsOnly(cause)
          ? Effect.void
          : Effect.gen({ self: this }, function* () {
              const message = this.#message(provider, Cause.squash(cause));
              logger.warn("A provider account did not sign in.", { provider, message });
              if (added) {
                yield* this.#signOut(account).pipe(Effect.ignore);
                yield* this.#store.remove(account).pipe(Effect.ignore);
                this.#forget(account.id);
                this.#host.changed();
                return;
              }
              this.#setState(account.id, { state: "error", message });
            }),
      ),
      Effect.as<string | null>(null),
      Effect.catch((error) => Effect.succeed(this.#message(provider, error))),
      Effect.tap((error) =>
        Effect.sync(() => {
          if (code || pageWait) this.#codeResults.set(account.id, { error });
        }),
      ),
      Effect.map((error) => (pageWait && this.#codeSignIns.has(account.id) ? null : error)),
      Effect.ensuring(
        Effect.sync(() => {
          this.#signIns.delete(account.id);
          this.#added.delete(account.id);
          if (code || pageWait) this.#codeSignIns.delete(account.id);
          if (this.#signInPages.get(account.id) === pageWait) this.#signInPages.delete(account.id);
        }),
      ),
    );
    const fiber = yield* signIn.pipe(Effect.forkIn(this.#host.scope(), { startImmediately: true }));
    if (fiber.pollUnsafe() === undefined) this.#signIns.set(account.id, fiber);
    return { accountId: account.id, signIn: fiber, ended: Fiber.join(fiber) };
  }).bind(this);

  readonly connectWithCode = Effect.fn("ProviderAccounts.connectWithCode")(function* (
    this: ProviderAccounts,
    provider: AgentProviderId,
    accountId: string | null,
  ): Effect.fn.Return<ProviderAccountCodeLoginStart, ProviderAccountFailed> {
    const prompt = Deferred.makeUnsafe<CliCodePrompt | null>();
    const signIn = yield* this.connect(provider, accountId, () => Promise.resolve(), false, prompt);
    const support = this.#support(provider);
    const timeoutMs = support && !isKeyAccountSupport(support) ? (support.codeSignIn?.command.timeoutMs ?? 0) : 0;
    const expiresAt = Date.now() + timeoutMs;
    const first = yield* Effect.raceFirst(
      Deferred.await(prompt).pipe(Effect.map((printed) => ({ printed, error: null }))),
      Fiber.await(signIn.signIn).pipe(
        Effect.map((exit) => ({
          printed: null,
          error: Exit.isSuccess(exit)
            ? exit.value
            : sourceText("error.provider.hostSignInEnded", { provider: providerLabel(provider) }),
        })),
      ),
    );
    if (first.error) return yield* accountFailure(first.error);
    const printed = first.printed;
    if (printed === null) return { accountId: signIn.accountId, start: { kind: "connected" } };
    if (printed.flow !== "device")
      return {
        accountId: signIn.accountId,
        start: { kind: printed.flow, verificationUrl: printed.verificationUrl, expiresAt },
      };
    return {
      accountId: signIn.accountId,
      start: {
        kind: "code",
        userCode: printed.userCode,
        verificationUrl: printed.verificationUrl,
        ...(printed.verificationUrlComplete ? { verificationUrlComplete: printed.verificationUrlComplete } : {}),
        expiresAt,
      },
    };
  }).bind(this);

  readonly signInPage = Effect.fn("ProviderAccounts.signInPage")(function* (
    this: ProviderAccounts,
    provider: AgentProviderId,
    accountId: string | null,
    evenIfOpened: boolean,
  ): Effect.fn.Return<ProviderAccountCodeLoginStart | null, ProviderAccountFailed> {
    const waiting = [...this.#signInPages].findLast(
      ([id, wait]) => wait.provider === provider && (accountId === null ? this.#added.has(id) : id === accountId),
    );
    const signIn = waiting && this.#signIns.get(waiting[0]);
    if (!waiting || !signIn) return null;
    const [id, wait] = waiting;
    const page = yield* Effect.raceFirst(Deferred.await(wait.page), Fiber.await(signIn).pipe(Effect.as(null)));
    if (!page || (page.opened && !evenIfOpened) || !this.#signIns.has(id)) return null;
    this.#codeSignIns.add(id);
    return { accountId: id, start: { kind: "link", verificationUrl: page.url, expiresAt: wait.expiresAt } };
  }).bind(this);

  submitCode(provider: AgentProviderId, accountId: string, code: string): void {
    const login = this.account(provider, accountId) ? this.#pasteLogins.get(accountId) : undefined;
    if (!login) throw new Error(sourceText("error.provider.codeLoginNotWaiting"));
    login.submit(code);
  }

  codeSignInStatus(provider: AgentProviderId, accountId: string): ProviderAccountCodeLoginStatus {
    if (this.#signIns.has(accountId)) {
      if (this.#codeSignIns.has(accountId)) return { result: null };
      return { result: { error: sourceText("error.provider.hostSignInEnded", { provider: providerLabel(provider) }) } };
    }
    const ended = this.#codeResults.get(accountId);
    if (ended && (ended.error !== null || this.account(provider, accountId))) return { result: { error: ended.error } };
    return { result: { error: sourceText("error.provider.hostSignInEnded", { provider: providerLabel(provider) }) } };
  }

  readonly connectKey = Effect.fn("ProviderAccounts.connectKey")(function* (
    this: ProviderAccounts,
    provider: AgentProviderId,
    accountId: string | null,
    key: string,
  ) {
    const name = providerLabel(provider);
    const support = this.#support(provider);
    const keyAccount = isKeyAccountSupport(support) ? undefined : support?.keyAccount;
    const keySignIn = isKeyAccountSupport(support) || keyAccount ? undefined : support?.keySignIn;
    if (!isKeyAccountSupport(support) && !keySignIn && !keyAccount)
      return yield* accountFailure(sourceText("error.provider.accountsUnsupported", { provider: name }));
    if (!this.#host.cli(provider))
      return yield* accountFailure(sourceText("error.provider.accountNeedsConnection", { provider: name }));
    const added = accountId === null;
    const stored = added
      ? yield* this.#store
          .create(provider)
          .pipe(Effect.mapError((error) => new ProviderAccountFailed({ cause: error.cause })))
      : this.account(provider, accountId);
    if (!stored)
      return yield* accountFailure(
        added
          ? sourceText("error.provider.accountLimit", { provider: name, limit: MAX_PROVIDER_ACCOUNTS })
          : sourceText("error.provider.accountNotFound", { provider: name }),
      );
    const account = stored;
    const previous = added || keySignIn ? null : this.#host.accountKey(provider, account.id);
    const previousLogin = keySignIn && !added ? yield* this.#readLogin(account, keySignIn.loginFile) : null;
    const restoreLogin = (file: string) =>
      this.#restoreLogin(account, file, previousLogin).pipe(Effect.andThen(this.#startCheck(account)));
    const discard = Effect.gen({ self: this }, function* () {
      if (!keySignIn) yield* this.#host.saveAccountKey(provider, account.id, null).pipe(Effect.ignore);
      yield* this.#store.remove(account).pipe(Effect.ignore);
      this.#forget(account.id);
      this.#host.changed();
    });
    if (!added) {
      if (this.#host.isAccountBusy(provider, account.id))
        return yield* accountFailure(sourceText("error.provider.cliBusyReconnect", { provider: name }));
      yield* this.#interrupt(account.id);
      yield* this.#host.stopAgentClients(provider, account.id);
    }
    this.#forgetUsage(account.id);
    this.#setState(account.id, { state: "connecting", message: null });
    const saved = keySignIn
      ? this.#runKeySignIn(account, keySignIn.command, key).pipe(
          Effect.mapError((error) => accountFailure(this.#message(provider, error))),
        )
      : this.#host.saveAccountKey(provider, account.id, key);
    yield* saved.pipe(
      Effect.tapError((error) => {
        if (added) return discard;
        if (keySignIn && previousLogin !== null) return restoreLogin(keySignIn.loginFile);
        return Effect.sync(() =>
          this.#setState(account.id, { state: "error", message: this.#message(provider, error) }),
        );
      }),
    );
    yield* this.#check(account, true).pipe(
      Effect.onExit((exit) => {
        if (Exit.isSuccess(exit)) return Effect.void;
        logger.warn("A provider account did not accept its key.", { provider, added });
        if (added) return discard;
        if (keySignIn && previousLogin !== null) return restoreLogin(keySignIn.loginFile);
        if (keySignIn)
          return Effect.sync(() =>
            this.#setState(account.id, { state: "error", message: this.#message(provider, Cause.squash(exit.cause)) }),
          );
        return this.#host
          .saveAccountKey(provider, account.id, previous)
          .pipe(Effect.ignore, Effect.andThen(this.#startCheck(account)));
      }),
      Effect.mapError((error) => accountFailure(this.#message(provider, signInCause(error) ?? error))),
    );
    yield* this.#host.signedIn?.(provider, account.id) ?? Effect.void;
    return account.id;
  }).bind(this);

  readonly cancel = Effect.fn("ProviderAccounts.cancel")(function* (
    this: ProviderAccounts,
    provider: AgentProviderId,
    accountId: string,
    signIn?: Fiber.Fiber<string | null>,
  ) {
    const account = this.account(provider, accountId);
    const running = this.#signIns.get(accountId);
    if (!account || !running || (signIn && running !== signIn)) return;
    const added = this.#added.has(accountId);
    logger.info("A provider account sign-in was canceled.", { provider, accountId, added });
    yield* this.#interrupt(accountId);
    if (!added) {
      this.#setState(accountId, { state: "signed-out", message: null });
      return;
    }
    yield* this.#signOut(account).pipe(Effect.ignore);
    yield* this.#store.remove(account).pipe(Effect.ignore);
    this.#forget(accountId);
    this.#host.changed();
  }).bind(this);

  readonly rename = Effect.fn("ProviderAccounts.rename")(function* (
    this: ProviderAccounts,
    provider: AgentProviderId,
    accountId: string,
    label: string | null,
  ) {
    const name = providerLabel(provider);
    if (!ProviderAccounts.support(provider))
      return yield* accountFailure(sourceText("error.provider.accountsUnsupported", { provider: name }));
    if (accountId !== DEFAULT_PROVIDER_ACCOUNT_ID && !this.account(provider, accountId))
      return yield* accountFailure(sourceText("error.provider.accountNotFound", { provider: name }));
    yield* this.#store
      .rename(provider, accountId, label)
      .pipe(Effect.mapError((error) => new ProviderAccountFailed({ cause: error.cause })));
    this.#host.changed();
  }).bind(this);

  removing(provider: AgentProviderId, accountId: string): boolean {
    return this.#removing.has(removalKey(provider, accountId));
  }

  setRemoving(provider: AgentProviderId, accountId: string, removing: boolean): void {
    const key = removalKey(provider, accountId);
    if (this.#removing.has(key) === removing) return;
    if (removing) this.#removing.add(key);
    else this.#removing.delete(key);
    this.#host.changed();
  }

  pool(provider: AgentProviderId): StoredProviderAccountPool | null {
    return this.#support(provider) && poolsProviderAccounts(provider) ? this.#store.pool(provider) : null;
  }

  readonly setPool = Effect.fn("ProviderAccounts.setPool")(function* (
    this: ProviderAccounts,
    provider: AgentProviderId,
    enabled: boolean,
    leftOut: readonly string[],
    strategy?: ProviderAccountPoolStrategy,
  ) {
    const name = providerLabel(provider);
    if (provider === "acp" || !this.#support(provider))
      return yield* accountFailure(sourceText("error.provider.accountsUnsupported", { provider: name }));
    if (enabled && !poolsProviderAccounts(provider))
      return yield* accountFailure(sourceText("error.provider.accountPoolUnsupported", { provider: name }));
    const known = new Set([DEFAULT_PROVIDER_ACCOUNT_ID, ...this.#store.list(provider).map((account) => account.id)]);
    yield* this.#store
      .setPool(
        provider,
        enabled
          ? { leftOut: leftOut.filter((accountId) => known.has(accountId)), ...(strategy ? { strategy } : {}) }
          : null,
      )
      .pipe(Effect.mapError((error) => new ProviderAccountFailed({ cause: error.cause })));
    this.#host.changed();
  }).bind(this);

  liveVoiceAccount(): string | null {
    if (!this.#support("codex")) return null;
    const accountId = this.#store.liveVoiceAccount();
    if (accountId === DEFAULT_PROVIDER_ACCOUNT_ID) return accountId;
    return accountId && this.#store.get("codex", accountId) ? accountId : null;
  }

  readonly setLiveVoiceAccount = Effect.fn("ProviderAccounts.setLiveVoiceAccount")(function* (
    this: ProviderAccounts,
    accountId: string | null,
  ) {
    const name = providerLabel("codex");
    if (!this.#support("codex"))
      return yield* accountFailure(sourceText("error.provider.accountsUnsupported", { provider: name }));
    const stored =
      accountId === null || accountId === DEFAULT_PROVIDER_ACCOUNT_ID ? null : this.#store.get("codex", accountId);
    if (accountId !== null && accountId !== DEFAULT_PROVIDER_ACCOUNT_ID && !stored)
      return yield* accountFailure(sourceText("error.provider.accountNotFound", { provider: name }));
    if (stored && this.#usesKey(stored))
      return yield* accountFailure(sourceText("error.provider.accountUsesKey", { provider: name }));
    yield* this.#store
      .setLiveVoiceAccount(accountId)
      .pipe(Effect.mapError((error) => new ProviderAccountFailed({ cause: error.cause })));
    this.#host.changed();
  }).bind(this);

  planAccounts(provider: AgentProviderId): string[] {
    if (!this.#support(provider)) return [];
    return this.#store
      .list(provider)
      .filter((account) => !this.#usesKey(account) && this.#states.get(account.id)?.state === "connected")
      .map((account) => account.id);
  }

  recentUsage(accountId: string): AccountUsageLimit | null {
    if (this.#usageFailures.has(accountId) || !this.#usageGate(accountId).hasRecentReading()) return null;
    return this.keptUsage(accountId);
  }

  keptUsage(accountId: string): AccountUsageLimit | null {
    return this.#usage.get(accountId)?.limit ?? null;
  }

  readonly remove = Effect.fn("ProviderAccounts.remove")(function* (
    this: ProviderAccounts,
    provider: AgentProviderId,
    accountId: string,
  ) {
    const name = providerLabel(provider);
    if (accountId === DEFAULT_PROVIDER_ACCOUNT_ID)
      return yield* accountFailure(sourceText("error.provider.accountDefault", { provider: name }));
    const account = this.account(provider, accountId);
    if (!account) return yield* accountFailure(sourceText("error.provider.accountNotFound", { provider: name }));
    yield* this.#interrupt(account.id);
    yield* this.#host.stopAgentClients(provider, account.id);
    yield* this.#signOut(account);
    if (isKeyAccountSupport(ProviderAccounts.support(provider)) || homeSupport(provider)?.keyAccount)
      yield* this.#host.saveAccountKey(provider, account.id, null);
    yield* this.#store
      .remove(account)
      .pipe(Effect.mapError((error) => new ProviderAccountFailed({ cause: error.cause })));
    this.#forget(account.id);
    this.#host.changed();
  }).bind(this);

  checkAll(provider: AgentProviderId): Effect.Effect<void> {
    if (!this.#support(provider)) return Effect.void;
    return Effect.gen({ self: this }, function* () {
      yield* this.#ensureKeyAccount(provider);
      const now = Date.now();
      yield* Effect.forEach(
        this.#store
          .list(provider)
          .filter(
            (account) =>
              !this.#signIns.has(account.id) &&
              !this.#checks.has(account.id) &&
              now - (this.#states.get(account.id)?.checkedAt ?? 0) >= ACCOUNT_CHECK_TTL_MS,
          ),
        (account) => this.#startCheck(account),
        { discard: true },
      );
    });
  }

  keyChanged(provider: AgentProviderId): Effect.Effect<void> {
    if (!this.#support(provider)) return Effect.void;
    return Effect.gen({ self: this }, function* () {
      const account = yield* this.#ensureKeyAccount(provider);
      if (!account) return;
      yield* this.#interrupt(account.id);
      this.#forgetUsage(account.id);
      this.#usageGate(account.id).reset();
      yield* this.#startCheck(account);
    });
  }

  #ensureKeyAccount(provider: AgentProviderId): Effect.Effect<StoredProviderAccount | null> {
    if (provider !== "claude" || !this.#host.apiKey(provider)) return Effect.succeed(null);
    return this.#store.ensure(provider, CLAUDE_API_KEY_ACCOUNT_ID).pipe(
      Effect.tap((account) =>
        Effect.sync(() => {
          if (!account) logger.warn("No room for the account of a saved key.", { provider });
        }),
      ),
      Effect.catch((error) =>
        Effect.sync(() => {
          logger.warn("Could not add the account of a saved key.", {
            provider,
            message: this.#message(provider, error.cause),
          });
          return null;
        }),
      ),
    );
  }

  foundSignedOut(account: StoredProviderAccount): string | null {
    if (this.#signIns.has(account.id)) return null;
    const message = this.#signedOutMessage(account);
    this.#setState(account.id, { state: "signed-out", message });
    return message;
  }

  #startCheck(account: StoredProviderAccount): Effect.Effect<void> {
    const provider = account.provider;
    return Effect.gen({ self: this }, function* () {
      const check = this.#checkPermits.withPermit(this.#check(account)).pipe(
        Effect.catchCause((cause) =>
          Effect.sync(() => {
            const error = Cause.squash(cause);
            const signedOut = error instanceof ProviderSignInError || isSignInError(error);
            this.#setState(account.id, {
              state: signedOut ? "signed-out" : "error",
              message: signedOut ? this.#signedOutMessage(account) : this.#message(provider, error),
            });
          }),
        ),
        Effect.ensuring(Effect.sync(() => this.#checks.delete(account.id))),
      );
      const fiber = yield* check.pipe(Effect.forkIn(this.#host.scope(), { startImmediately: true }));
      if (fiber.pollUnsafe() === undefined) this.#checks.set(account.id, fiber);
    });
  }

  readonly usage = Effect.fn("ProviderAccounts.usage")(function* (
    this: ProviderAccounts,
    provider: AgentProviderId,
    model: string | undefined,
  ) {
    if (!this.#support(provider)) return [];
    const readings = yield* Effect.forEach(
      this.#store.list(provider).filter((account) => !this.#usesKey(account)),
      (account) => this.#accountUsage(account, model),
      { concurrency: ACCOUNT_CLI_CONCURRENCY },
    );
    return readings.filter((limit): limit is AccountUsageLimit => limit !== null);
  }).bind(this);

  #accountUsage(account: StoredProviderAccount, model: string | undefined): Effect.Effect<AccountUsageLimit | null> {
    const reading = () => this.#usage.get(account.id)?.limit ?? null;
    const readingSince = (since: number) => {
      const limit = reading();
      return limit && !usageWindowResetSince(limit, since) ? limit : null;
    };
    const kept = () => readingSince(this.#usageGate(account.id).readAt);
    const state = this.#states.get(account.id)?.state;
    if (state === "checking" || state === "error") return Effect.succeed(readingSince(0));
    if (state !== "connected") return Effect.succeed(null);
    const forgets = this.#usageForgets.get(account.id) ?? 0;
    return this.#usageGate(account.id)
      .run({
        read: this.#readUsage(account, model),
        kept: () => this.#keptOrFailedUsage(account, kept()),
        stale: (readAt) => {
          const limit = reading();
          return limit !== null && usageWindowResetSince(limit, readAt);
        },
      })
      .pipe(
        Effect.catch((error) =>
          Effect.sync(() => {
            logger.warn("Could not read provider account usage.", {
              provider: account.provider,
              message: this.#message(account.provider, error),
            });
            this.#noteUsageFailure(account.id, error, forgets);
            return this.#keptOrFailedUsage(account, kept());
          }),
        ),
        Effect.map((limit) => limit ?? this.#unreadIdleAccountUsage(account)),
      );
  }

  #unreadIdleAccountUsage(account: StoredProviderAccount): AccountUsageLimit | null {
    if (!homeSupport(account.provider)?.usageLeavesSession) return null;
    const reading = this.#usage.get(account.id)?.limit;
    if (reading) return usageWindowResetSince(reading, 0) ? null : reading;
    return { ...readFailedUsageLimit(account.provider, null), accountId: account.id };
  }

  #noteUsageFailure(accountId: string, error: { readonly cause: unknown }, forgets: number): void {
    if ((this.#usageForgets.get(accountId) ?? 0) !== forgets) return;
    if (error.cause instanceof UsageReadFailed) this.#usageFailures.set(accountId, error.cause.reason);
  }

  #keptOrFailedUsage(
    account: StoredProviderAccount,
    reading: AccountUsageLimit | null = this.#usage.get(account.id)?.limit ?? null,
  ): AccountUsageLimit | null {
    const failure = this.#usageFailures.get(account.id);
    if (failure === undefined || (failure === null && reading)) return reading;
    return { ...readFailedUsageLimit(account.provider, failure), accountId: account.id };
  }

  #forgetUsage(accountId: string): void {
    this.#usage.delete(accountId);
    this.#usageFailures.delete(accountId);
    this.#usageForgets.set(accountId, (this.#usageForgets.get(accountId) ?? 0) + 1);
  }

  readonly usageFor = Effect.fn("ProviderAccounts.usageFor")(function* (
    this: ProviderAccounts,
    provider: AgentProviderId,
    accountId: string,
    model: string,
  ) {
    const client = this.#host.agentClient(provider, accountId);
    if (client)
      return yield* this.#usageGate(accountId).unlessWaiting({
        read: this.#host.readUsage(client, model),
        waiting: (): AccountUsage => ({ limits: [] }),
      });
    const kept = this.#usage.get(accountId)?.limit;
    const quota = kept && usageQuotaForModel(kept, model);
    const limits = kept && quota ? [{ ...kept, primary: quota.primary, secondary: quota.secondary }] : [];
    return homeSupport(provider)?.modelHasOwnUsageWindow?.(model)
      ? ({ limits, modelWindowUnknown: true } satisfies ModelAccountUsage)
      : ({ limits } satisfies ModelAccountUsage);
  }).bind(this);

  readonly usageResets = Effect.fn("ProviderAccounts.usageResets")(function* (
    this: ProviderAccounts,
    provider: AgentProviderId,
    model: string | undefined,
  ) {
    yield* this.usage(provider, model);
    return this.#store.list(provider).flatMap((account): ProviderUsageResets[] => {
      if (this.#states.get(account.id)?.state !== "connected") return [];
      const available = this.#usage.get(account.id)?.resetCredits;
      return typeof available === "number" ? [{ provider, accountId: account.id, available }] : [];
    });
  }).bind(this);

  readonly resetUsage = Effect.fn("ProviderAccounts.resetUsage")(function* (
    this: ProviderAccounts,
    provider: AgentProviderId,
    accountId: string,
    model: string | undefined,
  ) {
    const account = this.#store.get(provider, accountId);
    const cli = this.#host.cli(provider);
    if (!account || this.#states.get(accountId)?.state !== "connected" || !cli)
      return yield* accountFailure(
        sourceText("error.provider.usageResetNotConnected", { provider: providerLabel(provider) }),
      );
    const reset = (client: AgentClient) =>
      Effect.gen({ self: this }, function* () {
        const outcome = yield* this.#host.consumeUsageReset(client);
        const limit = yield* this.#host.readUsage(client, model).pipe(
          Effect.flatMap((usage) => this.#storeUsage(account, client, usage)),
          Effect.catch(() => Effect.succeed(null)),
        );
        return { outcome, limit };
      });
    const running = this.#host.agentClient(provider, accountId);
    if (running) return yield* reset(running);
    return yield* Effect.acquireUseRelease(
      this.#host.authenticate(provider, cli, this.environment(account)),
      ({ client }) => reset(client),
      ({ client }) => this.#host.stopClient(client),
    );
  }).bind(this);

  readonly #check = Effect.fn("ProviderAccounts.check")(function* (
    this: ProviderAccounts,
    account: StoredProviderAccount,
    afterSignIn = false,
    addedFromBrowserAccount = false,
  ) {
    const provider = account.provider;
    const cli = this.#host.cli(provider);
    if (!cli)
      return yield* accountFailure(
        sourceText("error.provider.accountNeedsConnection", { provider: providerLabel(provider) }),
      );
    if (this.#states.get(account.id)?.state !== "connecting")
      this.#setState(account.id, { state: "checking", message: null });
    const support = ProviderAccounts.support(provider);
    const ownKey = this.#ownKey(account);
    const checkKey: ProviderKeyCheck | undefined = isKeyAccountSupport(support)
      ? support.checkKey
      : ownKey
        ? support?.keyAccount?.checkKey
        : undefined;
    if (checkKey) {
      const name = providerLabel(provider);
      const key = this.#host.accountKey(provider, account.id);
      const variables = this.#host.providerVariables?.(provider) ?? {};
      const accepted = yield* (key ? checkKey(key, variables) : Effect.succeed(false)).pipe(
        Effect.mapError((error) => {
          logger.warn("A provider did not answer a key check.", {
            provider,
            message: this.#message(provider, error.cause),
          });
          return accountFailure(sourceText("error.provider.accountKeyUnreachable", { provider: name }));
        }),
      );
      if (!accepted)
        return yield* new ProviderAccountFailed({
          cause: new ProviderSignInError({
            message: sourceText("error.provider.accountKeyRefused", { provider: name }),
          }),
        });
    }
    yield* Effect.acquireUseRelease(
      this.#host.authenticate(provider, cli, this.environment(account), true),
      ({ client, account: signedIn }) =>
        Effect.gen({ self: this }, function* () {
          const email = signedIn.email ?? null;
          const organization = signedIn.organization ?? null;
          if (
            afterSignIn &&
            email &&
            this.#loginTaken(provider, account.id, { email, organization }, yield* this.#ownLogin(provider))
          ) {
            this.#forgetUsage(account.id);
            return yield* accountFailure(
              sourceText(
                addedFromBrowserAccount
                  ? "error.provider.accountAlreadyAddedFromBrowser"
                  : "error.provider.accountAlreadyAdded",
                { provider: providerLabel(provider) },
              ),
            );
          }
          const keySignIn = homeSupport(provider)?.keySignIn;
          const usesApiKey = ownKey !== null || signedIn.type === keySignIn?.accountType;
          if (afterSignIn && usesApiKey && keySignIn && !(yield* keySignIn.checkKey(client)))
            return yield* new ProviderAccountFailed({
              cause: new ProviderSignInError({
                message: sourceText("error.provider.accountKeyRefused", { provider: providerLabel(provider) }),
              }),
            });
          const forgets = this.#usageForgets.get(account.id) ?? 0;
          const reading = this.#host
            .readUsage(client, defaultUsageModel(provider))
            .pipe(Effect.flatMap((usage) => this.#storeUsage(account, client, usage)));
          const limit =
            agentProviderDescriptor(provider).reportsUsage && !isKeyAccount(account) && !usesApiKey
              ? yield* reading.pipe(
                  Effect.catchIf(
                    (error) => afterSignIn || !isSignInError(error),
                    (error) =>
                      Effect.sync(() => {
                        logger.warn("A provider account usage reading failed.", {
                          provider,
                          afterSignIn,
                          message: this.#message(provider, error),
                        });
                        this.#noteUsageFailure(account.id, error, forgets);
                        return null;
                      }),
                  ),
                )
              : null;
          if (usesApiKey) this.#forgetUsage(account.id);
          this.#setState(account.id, {
            state: "connected",
            email,
            organization,
            message: ownApiKeyNotice(signedIn),
            usesApiKey,
          });
          if (limit) this.#host.usageChanged(limit);
          const models = yield* this.#host.readModels(client);
          if (models && this.#states.has(account.id)) {
            if (!isDeepStrictEqual(this.#models.get(account.id), models)) this.#modelsRevision += 1;
            this.#models.set(account.id, models);
            this.#host.changed();
            if (this.#host.modelsListed) yield* this.#host.modelsListed(provider, account.id);
          }
        }),
      ({ client }) => this.#host.stopClient(client),
    );
  });

  readonly #readUsage = Effect.fn("ProviderAccounts.readUsage")(function* (
    this: ProviderAccounts,
    account: StoredProviderAccount,
    model: string | undefined,
  ) {
    const running = this.#host.agentClient(account.provider, account.id);
    if (running) return yield* this.#storeUsage(account, running, yield* this.#host.readUsage(running, model));
    if (homeSupport(account.provider)?.usageLeavesSession) {
      if (this.#usageFailures.get(account.id)) return this.#keptOrFailedUsage(account);
      const kept = this.#usage.get(account.id);
      if (!kept || !usageWindowResetSince(kept.limit, 0)) return kept?.limit ?? null;
      const idleRead = this.#host.readIdleUsage?.(account.provider, this.environment(account), model);
      return idleRead ? yield* this.#storeReading(account, yield* idleRead, kept.resetCredits) : null;
    }
    const cli = this.#host.cli(account.provider);
    if (!cli) return null;
    return yield* Effect.acquireUseRelease(
      this.#host.authenticate(account.provider, cli, this.environment(account)),
      ({ client }) =>
        Effect.gen({ self: this }, function* () {
          return yield* this.#storeUsage(account, client, yield* this.#host.readUsage(client, model));
        }),
      ({ client }) => this.#host.stopClient(client),
    );
  });

  #storeUsage(
    account: StoredProviderAccount,
    client: AgentClient,
    usage: AccountUsage,
  ): Effect.Effect<AccountUsageLimit | null> {
    return this.#storeReading(account, usage, this.#host.resetCredits(client));
  }

  #storeReading(
    account: StoredProviderAccount,
    usage: AccountUsage,
    resetCredits: number | null | undefined,
  ): Effect.Effect<AccountUsageLimit | null> {
    return Effect.sync(() => {
      const first = usage.limits[0];
      if (!first || !accountUsageHasReading(first)) return null;
      const limit = { ...first, id: account.provider, accountId: account.id };
      this.#usage.set(account.id, { limit, resetCredits });
      this.#usageFailures.delete(account.id);
      this.#usageGate(account.id).recordReading();
      this.#usageGate(account.id).succeeded();
      return limit;
    });
  }

  readonly signOutDefault = Effect.fn("ProviderAccounts.signOutDefault")(function* (
    this: ProviderAccounts,
    provider: AgentProviderId,
  ) {
    const command = ProviderAccounts.signOutCommand(provider);
    const cli = this.#host.cli(provider);
    if (!command || !cli)
      return yield* accountFailure(
        sourceText("error.provider.signOutUnsupported", { provider: providerLabel(provider) }),
      );
    yield* this.#runSignOut(provider, cli, command, {}).pipe(
      Effect.mapError((error) => accountFailure(this.#message(provider, error))),
    );
  });

  readonly #signOut = Effect.fn("ProviderAccounts.signOut")(function* (
    this: ProviderAccounts,
    account: StoredProviderAccount,
  ) {
    const command = homeSupport(account.provider)?.signOut;
    const cli = this.#host.cli(account.provider);
    if (!command || !cli || isKeyAccount(account) || this.#ownKey(account)) return;
    yield* this.#runSignOut(account.provider, cli, command, this.environment(account)).pipe(
      Effect.catch((error) =>
        Effect.sync(() =>
          logger.warn("A provider account did not sign out.", {
            provider: account.provider,
            message: this.#message(account.provider, error),
          }),
        ),
      ),
    );
  });

  #usesKey(account: StoredProviderAccount): boolean {
    return isKeyAccount(account) || this.#usesKeyLogin(account);
  }

  #signedOutMessage(account: StoredProviderAccount): string {
    return sourceText(
      isKeyAccountSupport(ProviderAccounts.support(account.provider)) || this.#ownKey(account)
        ? "error.provider.accountKeySignedOut"
        : "error.provider.accountSignedOut",
      { provider: providerLabel(account.provider) },
    );
  }

  #ownKey(account: StoredProviderAccount): string | null {
    return homeSupport(account.provider)?.keyAccount ? this.#host.accountKey(account.provider, account.id) : null;
  }

  #usesKeyLogin(account: StoredProviderAccount): boolean {
    if (this.#ownKey(account)) return true;
    const state = this.#states.get(account.id);
    if (state?.usesApiKey) return true;
    if (state?.state === "connected" || state?.state === "connecting") return false;
    const keySignIn = homeSupport(account.provider)?.keySignIn;
    return keySignIn?.homeUsesKey(this.#store.home(account)) ?? false;
  }

  #readLogin(account: StoredProviderAccount, file: string): Effect.Effect<string | null> {
    return Effect.tryPromise({
      try: () => readFile(join(this.#store.home(account), file), "utf8"),
      catch: (cause) => new ProviderAccountFailed({ cause }),
    }).pipe(Effect.orElseSucceed(() => null));
  }

  #restoreLogin(account: StoredProviderAccount, file: string, text: string | null): Effect.Effect<void> {
    if (text === null) return Effect.void;
    return Effect.tryPromise({
      try: () => writeFile(join(this.#store.home(account), file), text, { mode: 0o600 }),
      catch: (cause) => new ProviderAccountFailed({ cause }),
    }).pipe(
      Effect.catch(() =>
        Effect.sync(() =>
          logger.warn("A provider account did not restore its sign-in.", { provider: account.provider }),
        ),
      ),
    );
  }

  #runKeySignIn(
    account: StoredProviderAccount,
    command: NonNullable<ProviderHomeAccountSupport["keySignIn"]>["command"],
    key: string,
  ): Effect.Effect<void, ProviderProcessFailed> {
    const cli = this.#host.cli(account.provider);
    if (!cli)
      return Effect.fail(
        new ProviderProcessFailed({
          cause: new Error(
            sourceText("error.provider.accountNeedsConnection", { provider: providerLabel(account.provider) }),
          ),
        }),
      );
    const env = {
      ...process.env,
      ...cliPathEnvironment(cli),
      ...command.env(cli),
      ...this.environment(account),
      ...this.#host.signInVariables(account.provider),
    };
    return Effect.scoped(
      Effect.gen(function* () {
        const target = cliSpawnTarget(cli.executable, command.argv);
        const child = yield* Effect.acquireRelease(
          Effect.sync(() =>
            spawn(target.command, target.args, {
              cwd: process.cwd(),
              env,
              stdio: ["pipe", "ignore", "ignore"],
              shell: false,
              windowsHide: process.platform === "win32",
              windowsVerbatimArguments: target.windowsVerbatimArguments,
            }),
          ),
          (child) => stopProcessTree(child).pipe(Effect.ignore),
        );
        child.stdin?.on("error", () => undefined);
        child.stdin?.end(`${key}\n`);
        yield* waitForSuccessfulProcess(child, command.timeoutMs, "Provider key sign-in");
      }),
    );
  }

  #runSignOut(
    provider: AgentProviderId,
    cli: AgentCliInfo,
    command: NonNullable<ProviderHomeAccountSupport["signOut"]>,
    environment: Readonly<Record<string, string>>,
  ): Effect.Effect<void, ProviderProcessFailed | ProviderSignInError> {
    const privateTemp = this.#host.signInTemp(provider);
    const variables = this.#host.signInVariables(provider);
    const launchProcess = this.#host.launchProcess;
    return Effect.scoped(
      Effect.gen(function* () {
        const env = { ...cliPathEnvironment(cli), ...command.env(cli), ...environment, ...variables };
        if (command.acpLogout) {
          const logout = yield* startAcpAuthentication({
            executable: cli.executable,
            argv: command.argv,
            env,
            methodId: "",
            timeoutMs: command.timeoutMs,
            logoutOnly: true,
            signOutMethod: command.acpLogout === true ? undefined : command.acpLogout,
            privateTemp,
            launchProcess,
          });
          return yield* logout.done.pipe(
            Effect.mapError((error) => (error.cause instanceof ProviderSignInError ? error.cause : error)),
          );
        }
        const target = cliSpawnTarget(cli.executable, command.argv);
        const child = yield* Effect.acquireRelease(
          Effect.sync(() =>
            spawn(target.command, target.args, {
              cwd: process.cwd(),
              env: { ...process.env, ...env },
              stdio: "ignore",
              shell: false,
              windowsHide: process.platform === "win32",
              windowsVerbatimArguments: target.windowsVerbatimArguments,
            }),
          ),
          (child) => stopProcessTree(child).pipe(Effect.ignore),
        );
        yield* waitForSuccessfulProcess(child, command.timeoutMs, "Provider sign-out");
      }),
    ).pipe(
      Effect.mapError((cause) =>
        cause instanceof ProviderProcessFailed || cause instanceof ProviderSignInError
          ? cause
          : new ProviderProcessFailed({ cause }),
      ),
    );
  }

  #ownLogin(provider: AgentProviderId): Effect.Effect<AccountLogin | null> {
    const login = this.#host.defaultLogin(provider);
    const readOwnEmail = homeSupport(provider)?.readOwnEmail;
    if (login?.email || !readOwnEmail || this.#host.apiKey(provider)) return Effect.succeed(login);
    return readOwnEmail().pipe(Effect.map((email) => (email ? { email, organization: null } : login)));
  }

  #loginTaken(provider: AgentProviderId, accountId: string, login: AccountLogin, own: AccountLogin | null): boolean {
    const same = (other: AccountLogin | null | undefined) =>
      other?.email?.toLowerCase() === login.email?.toLowerCase() && other?.organization === login.organization;
    if (same(own)) return true;
    return this.#store.list(provider).some((other) => other.id !== accountId && same(this.#states.get(other.id)));
  }

  #interrupt(accountId: string): Effect.Effect<void> {
    const fibers = [this.#signIns.get(accountId), this.#checks.get(accountId)].filter((fiber) => fiber !== undefined);
    this.#signIns.delete(accountId);
    this.#checks.delete(accountId);
    return Fiber.interruptAll(fibers);
  }

  #forget(accountId: string): void {
    this.#states.delete(accountId);
    this.#codeResults.delete(accountId);
    this.#forgetUsage(accountId);
    this.#usageGates.delete(accountId);
    if (this.#models.delete(accountId)) this.#modelsRevision += 1;
  }

  #usageGate(accountId: string): UsageReadGate {
    let gate = this.#usageGates.get(accountId);
    if (!gate) {
      gate = new UsageReadGate();
      this.#usageGates.set(accountId, gate);
    }
    return gate;
  }

  #setState(accountId: string, patch: Partial<Omit<AccountState, "checkedAt">>): void {
    const current = this.#states.get(accountId);
    if (patch.state && patch.state !== current?.state)
      logger.info("A provider account changed state.", { accountId, from: current?.state ?? null, to: patch.state });
    this.#states.set(accountId, {
      state: patch.state ?? current?.state ?? "checking",
      email: patch.email !== undefined ? patch.email : (current?.email ?? null),
      organization: patch.organization !== undefined ? patch.organization : (current?.organization ?? null),
      message: patch.message !== undefined ? patch.message : (current?.message ?? null),
      usesApiKey: patch.usesApiKey ?? current?.usesApiKey ?? false,
      checkedAt: patch.state === "connected" || patch.state === "signed-out" ? Date.now() : (current?.checkedAt ?? 0),
    });
    this.#host.changed();
  }

  #message(provider: AgentProviderId, error: unknown): string {
    const cause = signInCause(error) ?? (error instanceof ProviderAccountFailed ? error.cause : error);
    const text = cause instanceof Error ? cause.message : String(cause);
    return shortenDiagnostic(this.#host.redact(text)) || providerLabel(provider);
  }
}

function isKeyAccount(account: StoredProviderAccount): boolean {
  return (
    (account.provider === "claude" && account.id === CLAUDE_API_KEY_ACCOUNT_ID) ||
    isKeyAccountSupport(ProviderAccounts.support(account.provider))
  );
}

function homeSupport(provider: AgentProviderId): ProviderHomeAccountSupport | undefined {
  const support = ProviderAccounts.support(provider);
  return isKeyAccountSupport(support) ? undefined : support;
}

function isSignInError(error: unknown): boolean {
  return signInCause(error) !== null;
}

function signInCause(error: unknown): ProviderSignInError | null {
  if (error instanceof ProviderSignInError) return error;
  return typeof error === "object" && error !== null && "cause" in error ? signInCause(error.cause) : null;
}

export function defaultUsageModel(provider: AgentProviderId): string | undefined {
  return provider === "codex" || provider === "antigravity"
    ? undefined
    : agentProviderDescriptor(provider).defaultModel || undefined;
}

function removalKey(provider: AgentProviderId, accountId: string): string {
  return `${provider}\n${accountId}`;
}

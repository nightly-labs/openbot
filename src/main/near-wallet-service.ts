import { createHash, randomUUID } from "node:crypto";
import {
  type AgentApi,
  AgentApiError,
  type AgentApiOptions,
  AgentApiRequestError,
  AgentApiResponseTooLargeError,
  createAgentApi,
  createGrantCredential,
  type GenerateIntentRequest,
  type GenerateIntentResponse,
  type IntentType,
  type Policy,
  type PolicyView,
  type SignedData,
  type StatusResponse,
  type TokenView,
} from "@near-intents-agent-api/sdk";
import {
  isNearTransactionHash,
  NEAR_WALLET_LIMITS,
  type NearAgentsInput,
  type NearAllowPaymentInput,
  type NearBalance,
  type NearDepositAddress,
  type NearDepositAsset,
  type NearDepositInput,
  type NearPasskeyBackup,
  type NearPendingPayment,
  type NearRuleInput,
  type NearSigning,
  type NearWalletCreateInput,
  type NearWalletState,
  type NearWalletStatus,
} from "@openbot/contracts/ipc";
import type { NearWalletSigningPage, NearWalletSigningReturn } from "@openbot/contracts/team-protocol/near-wallet-v1";
import { sourceText } from "@openbot/i18n/source";
import { createOpenBotLogger, redactText, registerSecretValue, toLogValue } from "@openbot/logging";
import { Context, Duration, Effect, Exit, Fiber, Result, Scope, Semaphore } from "effect";
import {
  type NearPaymentPlan,
  type NearPaymentRequest,
  type NearPaymentResult,
  type NearWallet,
  NearWalletError,
} from "../backend/near-wallet";
import type { NearGatewayOwner, NearIntentsGateway } from "./near-intents-gateway";
import { type NearOperationError, nearCall, nearFailure, nearMessage } from "./near-wallet-effects";
import {
  type NearIntentToSign,
  type NearOwnerSigning,
  type NearSignAction,
  NearSigningCanceled,
  type NearSigningRequest,
  nearBackupState,
} from "./near-wallet-signing";
import type {
  NearOwner,
  NearStoredDeposit,
  NearStoredPayment,
  NearWalletRecord,
  NearWalletStore,
} from "./near-wallet-store";

const logger = createOpenBotLogger("near-wallet");

export interface NearMemberSigning {
  opened: () => void;
}

export const NearMemberSigning = Context.Reference<NearMemberSigning | null>("openbot/NearMemberSigning", {
  defaultValue: () => null,
});

const GRANT_DAYS = 30;
const DAY_MS = 24 * 60 * 60_000;
const GRANT_MARGIN_MS = 5 * 60_000;
const STATUS_WAIT_MS = 25_000;
const INTENT_TIMEOUT_MS = 3 * 60_000;
const PAYMENT_TIMEOUT_MS = 5 * 60_000;
const POLICY_SYNC_TIMEOUT_MS = 3 * 60_000;
const POLICY_POLL_MS = 3_000;
const TOKEN_CACHE_MS = 60_000;
const BALANCE_CACHE_MS = 30_000;
const REPLAY_WINDOW_MS = 60 * 60_000;
const DEPOSIT_OPEN_MS = 3 * DAY_MS;
const DEPOSIT_REUSE_MARGIN_MS = 12 * 60 * 60_000;
const MAX_SAVED_DEPOSITS = 32;
const SEND_ATTEMPTS = 3;
const MAX_PREPARED = 32;
const MAX_ACTIONS_PER_HOUR = 20;
const AGENT_NAME = "OpenBot";
const GATEWAY_API_KEY = "openbot-gateway";

const NEAR_ACCOUNT =
  /^(?=.{2,64}$)(([a-z\d]+[-_])*[a-z\d]+\.)*([a-z\d]+[-_])*[a-z\d]+$|^[0-9a-f]{64}$|^0x[0-9a-f]{40}$/u;
const CHAIN = /^[a-z][a-z0-9-]{1,31}$/u;
const CHAIN_ADDRESS = /^[A-Za-z0-9._-]{2,128}$/u;
const AMOUNT = /^(0|[1-9]\d*)(\.\d+)?$/u;

const TERMINAL_FAILURES = new Set(["FAILED", "REFUNDED"]);
const UNCLEAR = new Set(["UNCERTAIN", "NEEDS_REVIEW"]);

export interface NearWalletServiceOptions {
  store: NearWalletStore;
  signing: NearOwnerSigning;
  gateway: NearIntentsGateway;
  baseUrl?: string | undefined;
  now?: () => number;
}

interface PreparedPayment {
  request: NearPaymentRequest;
  kind: "transfer" | "withdraw";
  chain: string | null;
  address: string;
  assetId: string;
  symbol: string;
  atomicAmount: string;
  amountCents: number | null;
  auto: boolean;
  pending: NearPendingPayment | null;
}

export class NearWalletService implements NearWallet {
  readonly #store: NearWalletStore;
  readonly #signing: NearOwnerSigning;
  readonly #gateway: NearIntentsGateway;
  readonly #baseUrl: string | undefined;
  readonly #now: () => number;
  readonly #scope = Scope.makeUnsafe();
  readonly #listeners = new Set<(status: NearWalletStatus) => void>();
  readonly #ownerQueue = Semaphore.makeUnsafe(1);
  readonly #depositQueue = Semaphore.makeUnsafe(1);
  readonly #prepared = new Map<string, PreparedPayment>();
  readonly #live = new Set<string>();
  #signingState: NearSigning | null = null;
  #error: string | null = null;
  #readFailed = false;
  #reading = false;
  #started = false;
  #balances: { at: number; list: NearBalance[]; raw: BalanceRow[] } | null = null;
  #tokens: { at: number; list: TokenView[] } | null = null;
  #policy: PolicyView | null = null;
  #disposed = false;

  constructor(options: NearWalletServiceOptions) {
    this.#store = options.store;
    this.#signing = options.signing;
    this.#gateway = options.gateway;
    this.#baseUrl = options.baseUrl;
    this.#now = options.now ?? Date.now;
  }

  readonly load = Effect.fn("NearWallet.load")(function* (this: NearWalletService) {
    const error = yield* this.#store.load();
    if (error) {
      logger.warn("The NEAR wallet file could not be read.", { cause: toLogValue(error) });
      this.#error = sourceText("error.connector.nearFileUnreadable");
    }
    if (this.#store.read().wallet) yield* Effect.forkIn(this.#background(this.#startup()), this.#scope);
  }).bind(this);

  status(): NearWalletStatus {
    const record = this.#store.read();
    const wallet = record.wallet;
    const owner = record.owner;
    const today = this.#today();
    const spend = record.spend.day === today ? record.spend.byDomainCents : {};
    return {
      state: this.#state(),
      account:
        wallet?.accountId && owner && wallet.grant?.active
          ? {
              accountId: wallet.accountId,
              ownerApproval: wallet.ownerApproval,
              dailyBudgetUsd: wallet.dailyBudgetUsd,
              spentTodayUsd: this.#policy?.usage.budget.daily.spent_usd ?? null,
              policyChangeAvailableAt: this.#policy?.cooldowns.policy_change_available_at ?? null,
              grantExpiresAt: this.#grantValid(record) ? (wallet.grant?.expiresAt ?? null) : null,
            }
          : null,
      balances: this.#balances?.list ?? [],
      depositAssets: depositAssets(this.#tokens?.list ?? []),
      allAgents: record.allAgents,
      agentIds: record.agentIds,
      rules: record.rules.map((rule) => ({ ...rule, spentTodayUsd: (spend[rule.domain] ?? 0) / 100 })),
      payments: [...this.#prepared.values()].flatMap((payment) => (payment.pending ? [payment.pending] : [])),
      signing: this.#signingState,
      ownerBackup:
        owner && record.ownerBackup
          ? { state: record.ownerBackup.state, checkedAt: new Date(record.ownerBackup.checkedAt).toISOString() }
          : null,
      error: this.#error,
    };
  }

  onChanged(listener: (status: NearWalletStatus) => void): () => void {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  ready(): boolean {
    const record = this.#store.read();
    return this.#state() === "ready" && this.#grantValid(record) && this.#gatewayOwner(record) !== null;
  }

  readonly refresh = Effect.fn("NearWallet.refresh")(function* (this: NearWalletService) {
    if (this.#disposed || this.#reading || !this.#gatewayOwner(this.#store.read())) return this.status();
    if (!this.#readFailed && !this.#started) return this.status();
    this.#reading = true;
    const reads = this.#started ? this.#refresh(this.#readFailed) : this.#startup();
    const fiber = yield* Effect.forkIn(
      this.#background(reads).pipe(
        Effect.ensuring(
          Effect.sync(() => {
            this.#reading = false;
          }),
        ),
      ),
      this.#scope,
    );
    yield* Fiber.await(fiber);
    return this.status();
  }).bind(this);

  readonly create = Effect.fn("NearWallet.create")(function* (this: NearWalletService, input: NearWalletCreateInput) {
    yield* this.#startCreate(input);
    return this.status();
  }).bind(this);

  readonly createAndWait = Effect.fn("NearWallet.createAndWait")(function* (
    this: NearWalletService,
    input: NearWalletCreateInput,
  ) {
    const steps = yield* this.#startCreate(input);
    if (steps) yield* Fiber.await(steps);
    return this.status();
  }).bind(this);

  readonly #startCreate = Effect.fn("NearWallet.startCreate")(function* (
    this: NearWalletService,
    input: NearWalletCreateInput,
  ) {
    if (this.#disposed) return null;
    const record = this.#store.read();
    if (!this.#gatewayOwner(record)) {
      this.#error = sourceText("error.connector.nearSignIn");
      this.#emitStatus();
      return null;
    }
    if (record.wallet?.grant?.active) {
      this.#error = sourceText("error.connector.nearWalletExists");
      this.#emitStatus();
      return null;
    }
    this.#error = null;
    return yield* Effect.forkIn(this.#ownerStep(this.#create(input)), this.#scope);
  });

  readonly setBudget = Effect.fn("NearWallet.setBudget")(function* (this: NearWalletService, dailyBudgetUsd: string) {
    return yield* this.#ownerStep(
      Effect.gen({ self: this }, function* () {
        const wallet = yield* this.#activeWallet();
        yield* this.#updatePolicy(
          "budget",
          (policy) => ({ ...policy, budget: { ...policy.budget, daily_usd: dailyBudgetUsd } }),
          sourceText("status.agent.nearSummaryBudget", { amount: dailyBudgetUsd }),
        );
        yield* this.#store.update((current) =>
          current.wallet?.agentId === wallet.agentId
            ? { ...current, wallet: { ...current.wallet, dailyBudgetUsd } }
            : current,
        );
      }),
    );
  }).bind(this);

  readonly setAgents = Effect.fn("NearWallet.setAgents")(function* (this: NearWalletService, input: NearAgentsInput) {
    return yield* this.#ownerStep(
      this.#store.update((record) => ({ ...record, allAgents: input.allAgents, agentIds: input.agentIds })),
    );
  }).bind(this);

  readonly renewGrant = Effect.fn("NearWallet.renewGrant")(function* (this: NearWalletService) {
    return yield* this.#ownerStep(
      Effect.gen({ self: this }, function* () {
        yield* this.#activeWallet();
        yield* this.#issueGrant(true);
      }),
    );
  }).bind(this);

  readonly freeze = Effect.fn("NearWallet.freeze")(function* (this: NearWalletService) {
    const wallet = this.#store.read().wallet;
    if (!wallet) return this.status();
    const frozen = yield* this.#store
      .update((record) => (record.wallet ? { ...record, wallet: { ...record.wallet, frozen: true } } : record))
      .pipe(Effect.result);
    if (Result.isFailure(frozen)) {
      this.#error = redactText(nearMessage(frozen.failure));
      this.#emitStatus();
      return this.status();
    }
    this.#emitStatus();
    return yield* this.#ownerStep(
      Effect.gen({ self: this }, function* () {
        const intent = yield* this.#generate({ type: "agent_freeze", agent_id: wallet.agentId }).pipe(
          Effect.catchIf(refusedWithCode("wallet_already_frozen"), () => Effect.succeed(null)),
        );
        if (intent) yield* this.#signAndSubmit("freeze", intent, sourceText("status.agent.nearSummaryFreeze"), null);
      }),
    );
  }).bind(this);

  readonly unfreeze = Effect.fn("NearWallet.unfreeze")(function* (this: NearWalletService) {
    return yield* this.#ownerStep(
      Effect.gen({ self: this }, function* () {
        const wallet = this.#store.read().wallet;
        if (!wallet) return yield* nearFailure(sourceText("error.connector.nearNoWallet"));
        const intent = yield* this.#generate({ type: "agent_unfreeze", agent_id: wallet.agentId }).pipe(
          Effect.catchIf(refusedWithCode("wallet_already_unfrozen"), () => Effect.succeed(null)),
        );
        if (intent)
          yield* this.#signAndSubmit("unfreeze", intent, sourceText("status.agent.nearSummaryUnfreeze"), null);
        yield* this.#store.update((record) =>
          record.wallet ? { ...record, wallet: { ...record.wallet, frozen: false } } : record,
        );
      }),
    );
  }).bind(this);

  readonly deposit = Effect.fn("NearWallet.deposit")(
    function* (this: NearWalletService, input: NearDepositInput) {
      const wallet = yield* this.#activeWallet();
      const now = this.#now();
      const saved = this.#store
        .read()
        .deposits.find((deposit) => deposit.agentId === wallet.agentId && deposit.assetId === input.assetId);
      if (
        saved?.address &&
        depositOpenUntil(saved) - DEPOSIT_REUSE_MARGIN_MS > now &&
        (yield* this.#depositWaiting(saved))
      )
        return this.#depositView(saved, saved.address);
      const api = yield* this.#grantClient();
      const pending = saved && !saved.address && saved.createdAt + REPLAY_WINDOW_MS > now ? saved : null;
      const request = pending ?? {
        idempotencyKey: newKey(),
        agentId: wallet.agentId,
        assetId: input.assetId,
        createdAt: now,
        address: null,
        memo: null,
        minAmount: null,
        expiresAt: null,
        correlationId: null,
      };
      if (!pending) yield* this.#saveDeposit(request, now);
      const answer = yield* nearCall((signal) =>
        api.deposit(
          wallet.agentId,
          { origin_asset: input.assetId },
          { idempotencyKey: request.idempotencyKey, signal },
        ),
      ).pipe(
        Effect.tapError((error) =>
          error.cause instanceof AgentApiError && isRefusal(error.cause)
            ? this.#forgetDeposit(request.idempotencyKey)
            : Effect.void,
        ),
      );
      const details = answer.details;
      const address = typeof details.deposit_address === "string" ? details.deposit_address : null;
      if (!address) {
        yield* this.#forgetDeposit(request.idempotencyKey);
        return yield* nearFailure(sourceText("error.connector.nearUnexpected", { detail: "deposit" }));
      }
      const opened: NearStoredDeposit = {
        ...request,
        address,
        memo: details.memo ?? null,
        minAmount: details.min_amount ?? null,
        expiresAt: details.expires_at ?? null,
        correlationId: answer.correlation_id,
      };
      yield* this.#saveDeposit(opened, now);
      return this.#depositView(opened, address);
    },
    (operation) =>
      this.#depositQueue
        .withPermit(operation)
        .pipe(Effect.mapError((error) => nearFailure(redactText(failureText(error.cause))))),
  ).bind(this);

  readonly #depositWaiting = Effect.fn("NearWallet.depositWaiting")(function* (
    this: NearWalletService,
    deposit: NearStoredDeposit,
  ) {
    const correlationId = deposit.correlationId;
    if (!correlationId) return false;
    const api = yield* this.#partnerClient();
    const status = yield* nearCall((signal) => api.getStatus(correlationId, { signal })).pipe(Effect.result);
    return Result.isSuccess(status) && status.success.status === "PENDING_DEPOSIT";
  });

  #depositView(deposit: NearStoredDeposit, address: string): NearDepositAddress {
    return {
      address,
      memo: deposit.memo,
      minAmount: depositMinimum(deposit.minAmount, this.#tokens?.list ?? [], deposit.assetId),
      expiresAt: deposit.expiresAt,
    };
  }

  #saveDeposit(deposit: NearStoredDeposit, now: number) {
    return this.#store.update((record) =>
      record.wallet?.agentId === deposit.agentId
        ? {
            ...record,
            deposits: [
              deposit,
              ...record.deposits.filter(
                (saved) =>
                  saved.agentId === deposit.agentId &&
                  saved.assetId !== deposit.assetId &&
                  depositOpenUntil(saved) > now,
              ),
            ].slice(0, MAX_SAVED_DEPOSITS),
          }
        : record,
    );
  }

  #forgetDeposit(idempotencyKey: string) {
    return this.#store.update((record) => ({
      ...record,
      deposits: record.deposits.filter((deposit) => deposit.idempotencyKey !== idempotencyKey),
    }));
  }

  readonly saveRule = Effect.fn("NearWallet.saveRule")(function* (this: NearWalletService, input: NearRuleInput) {
    return yield* this.#ownerStep(
      Effect.gen({ self: this }, function* () {
        const record = this.#store.read();
        if (
          !record.rules.some((rule) => rule.domain === input.domain) &&
          record.rules.length >= NEAR_WALLET_LIMITS.rules
        )
          return yield* nearFailure(sourceText("error.connector.nearRulesFull", { limit: NEAR_WALLET_LIMITS.rules }));
        yield* this.#activeWallet();
        yield* this.#setOwnerApproval(false);
        yield* this.#store.update((current) => ({
          ...current,
          rules: [...current.rules.filter((rule) => rule.domain !== input.domain), input],
        }));
      }),
    );
  }).bind(this);

  readonly removeRule = Effect.fn("NearWallet.removeRule")(function* (this: NearWalletService, domain: string) {
    return yield* this.#ownerStep(
      Effect.gen({ self: this }, function* () {
        const otherRule = (rule: NearRuleInput) => rule.domain !== domain;
        if (!this.#store.read().rules.some(otherRule)) yield* this.#setOwnerApproval(true);
        yield* this.#store.update((current) => ({ ...current, rules: current.rules.filter(otherRule) }));
      }),
    );
  }).bind(this);

  readonly allowPayment = Effect.fn("NearWallet.allowPayment")(function* (
    this: NearWalletService,
    input: NearAllowPaymentInput,
  ) {
    return yield* this.#ownerStep(
      Effect.gen({ self: this }, function* () {
        const payment = this.#prepared.get(input.requestId);
        if (!payment?.pending) return yield* nearFailure(sourceText("error.connector.nearPaymentUnknown"));
        const { domain } = payment.request;
        const recipient = payment.request.recipient;
        const record = this.#store.read();
        const rule = record.rules.find((candidate) => candidate.domain === domain);
        if (!rule && record.rules.length >= NEAR_WALLET_LIMITS.rules)
          return yield* nearFailure(sourceText("error.connector.nearRulesFull", { limit: NEAR_WALLET_LIMITS.rules }));
        const recipients = rule?.recipients.includes(recipient)
          ? rule.recipients
          : [...(rule?.recipients ?? []), recipient];
        if (recipients.length > NEAR_WALLET_LIMITS.recipientsPerRule)
          return yield* nearFailure(
            sourceText("error.connector.nearRuleFull", { limit: NEAR_WALLET_LIMITS.recipientsPerRule }),
          );
        yield* this.#setOwnerApproval(false);
        yield* this.#store.update((current) => ({
          ...current,
          rules: [
            ...current.rules.filter((candidate) => candidate.domain !== domain),
            { domain, recipients, dailyUsd: input.dailyUsd },
          ],
        }));
      }),
    );
  }).bind(this);

  readonly openSigning = Effect.fn("NearWallet.openSigning")(function* (this: NearWalletService) {
    yield* nearCall(() => this.#signing.reopen()).pipe(
      Effect.catch(({ cause }) =>
        Effect.sync(() => logger.warn("The NEAR signing page could not be opened.", { cause: toLogValue(cause) })),
      ),
    );
  }).bind(this);

  cancelSigning(): NearWalletStatus {
    this.#signing.cancel();
    return this.status();
  }

  readonly checkBackup = Effect.fn("NearWallet.checkBackup")(function* (this: NearWalletService) {
    return yield* this.#ownerStep(
      Effect.gen({ self: this }, function* () {
        const owner = this.#store.read().owner;
        if (!owner) return yield* nearFailure(sourceText("error.connector.nearNoWallet"));
        const result = yield* this.#sign({ kind: "check", action: "check-backup", summary: "" }, owner, null);
        if (result.kind !== "backup") return yield* nearFailure(sourceText("error.connector.nearSigningInvalid"));
        yield* this.#saveBackup(result.backup);
      }),
    );
  }).bind(this);

  receiveSignature(nonce: string, data: string): boolean {
    return this.#signing.receive(nonce, data);
  }

  signingPage(returnTo: NearWalletSigningReturn): NearWalletSigningPage | null {
    return this.#signing.page(returnTo);
  }

  readonly disconnect = Effect.fn("NearWallet.disconnect")(function* (this: NearWalletService) {
    this.#signing.cancel();
    return yield* this.#ownerStep(
      Effect.gen({ self: this }, function* () {
        yield* this.#store.clear();
        this.#prepared.clear();
        this.#balances = null;
        this.#policy = null;
      }),
    );
  }).bind(this);

  readonly dispose = Effect.fn("NearWallet.dispose")(function* (this: NearWalletService) {
    this.#disposed = true;
    this.#listeners.clear();
    yield* Effect.promise(() => this.#signing.dispose());
    yield* Scope.close(this.#scope, Exit.void);
  }).bind(this);

  readonly prepare = Effect.fn("NearWallet.prepare")(
    function* (this: NearWalletService, request: NearPaymentRequest) {
      const record = this.#store.read();
      const wallet = record.wallet;
      if (!wallet?.grant?.active) return yield* nearFailure(sourceText("error.connector.nearNoWallet"));
      if (wallet.frozen) return yield* nearFailure(sourceText("error.connector.nearFrozen"));
      if (!this.#grantValid(record)) return yield* nearFailure(sourceText("error.connector.nearGrantExpired"));
      if (!record.allAgents && !record.agentIds.includes(request.agentId))
        return yield* nearFailure(sourceText("error.connector.nearAgentNotAllowed"));
      if (this.#prepared.has(request.requestId) || this.#prepared.size >= MAX_PREPARED)
        return yield* nearFailure(sourceText("error.connector.nearSigningBusy"));
      const target = parseRecipient(request.recipient);
      if (!target)
        return yield* nearFailure(sourceText("error.connector.nearRecipientInvalid", { recipient: request.recipient }));
      yield* this.#refresh(false);
      const balance = findAsset(this.#balances?.raw ?? [], request.asset, request.amount);
      if (!balance) return yield* nearFailure(sourceText("error.connector.nearUnknownAsset", { asset: request.asset }));
      const token = (this.#tokens?.list ?? []).find((candidate) => candidate.asset_id === balance.asset_id);
      const decimals = balance.decimals ?? token?.decimals ?? null;
      const atomicAmount = decimals === null ? null : toAtomic(request.amount, decimals);
      if (!atomicAmount)
        return yield* nearFailure(
          sourceText("error.connector.nearAmountInvalid", { amount: request.amount, asset: request.asset }),
        );
      const price = token?.price ?? balance.price ?? null;
      const amountCents = price === null ? null : usdCents(request.amount, price);
      const rule = record.rules.find((candidate) => candidate.domain === request.domain);
      const known = rule?.recipients.includes(request.recipient) === true;
      const withinLimit =
        rule !== undefined &&
        amountCents !== null &&
        this.#spentCents(record, rule.domain) + amountCents <= rule.dailyUsd * 100;
      const auto = known && withinLimit && !wallet.ownerApproval;
      const symbol = balance.symbol ?? token?.symbol ?? balance.asset_id;
      const pending: NearPendingPayment | null = auto
        ? null
        : {
            requestId: request.requestId,
            threadId: request.threadId,
            agentId: request.agentId,
            domain: request.domain,
            recipient: request.recipient,
            amount: request.amount,
            symbol,
            amountUsd: amountCents === null ? null : amountCents / 100,
            reason: request.reason,
            overLimit: known && !withinLimit,
          };
      this.#prepared.set(request.requestId, {
        request,
        kind: target.chain ? "withdraw" : "transfer",
        chain: target.chain,
        address: target.address,
        assetId: balance.asset_id,
        symbol,
        atomicAmount,
        amountCents,
        auto,
        pending,
      });
      if (pending) this.#emitStatus();
      const plan: NearPaymentPlan = { kind: auto ? "auto" : "ask", amount: request.amount, symbol };
      return plan;
    },
    (operation) => operation.pipe(Effect.mapError(walletError)),
  ).bind(this);

  drop(requestId: string): void {
    if (this.#prepared.delete(requestId)) this.#emitStatus();
  }

  readonly pay = Effect.fn("NearWallet.pay")(
    function* (this: NearWalletService, requestId: string): Effect.fn.Return<NearPaymentResult, NearOperationError> {
      const payment = this.#prepared.get(requestId);
      if (!payment) return yield* nearFailure(sourceText("error.connector.nearPaymentUnknown"));
      this.#prepared.delete(requestId);
      if (payment.pending) this.#emitStatus();
      const record = this.#store.read();
      const wallet = record.wallet;
      if (!wallet?.grant?.active) return yield* nearFailure(sourceText("error.connector.nearNoWallet"));
      if (wallet.frozen) return yield* nearFailure(sourceText("error.connector.nearFrozen"));
      if (!this.#grantValid(record) || !wallet.grant)
        return yield* nearFailure(sourceText("error.connector.nearGrantExpired"));
      const rule = record.rules.find((candidate) => candidate.domain === payment.request.domain);
      const stored: NearStoredPayment = {
        idempotencyKey: newKey(),
        kind: payment.kind,
        assetId: payment.assetId,
        atomicAmount: payment.atomicAmount,
        recipient: payment.address,
        chain: payment.chain,
        domain: payment.request.domain,
        agentId: payment.request.agentId,
        amountCents: rule ? payment.amountCents : null,
        createdAt: this.#now(),
        correlationId: null,
        grant: grantFingerprint(wallet.grant.token),
      };
      this.#live.add(stored.idempotencyKey);
      return yield* Effect.gen({ self: this }, function* () {
        const sent = yield* this.#dispatch(wallet.agentId, stored, payment.auto);
        if (sent.status !== "sent") return sent.result;
        const summary = sourceText("status.agent.nearSummaryPayment", {
          amount: `${payment.request.amount} ${payment.symbol}`,
          recipient: payment.request.recipient,
        });
        const result = yield* this.#follow(wallet.agentId, stored, sent.correlationId, PAYMENT_TIMEOUT_MS, summary);
        yield* Effect.forkIn(this.#background(this.#refresh(true)), this.#scope);
        return result;
      }).pipe(Effect.ensuring(Effect.sync(() => this.#live.delete(stored.idempotencyKey))));
    },
    (operation) => operation.pipe(Effect.mapError(walletError)),
  ).bind(this);

  readonly #create = Effect.fn("NearWallet.createSteps")(function* (
    this: NearWalletService,
    input: NearWalletCreateInput,
  ) {
    let record = this.#store.read();
    const replace = input.passkey === "replace" && !record.wallet;
    if (!record.owner || replace) {
      const result = yield* this.#sign({ kind: "register", action: "register", summary: "" }, null, null);
      if (result.kind !== "owner") return yield* nearFailure(sourceText("error.connector.nearSigningInvalid"));
      const ownerBackup = { state: result.backup, checkedAt: this.#now() };
      record = yield* this.#store.update((current) => ({
        ...current,
        owner: result.owner,
        ownerBackup,
        allAgents: true,
      }));
    } else {
      record = yield* this.#store.update((current) => ({ ...current, allAgents: true }));
    }
    const owner = record.owner;
    if (!owner) return yield* nearFailure(sourceText("error.connector.nearSigningInvalid"));
    const deviceOnly = record.ownerBackup?.state === "deviceOnly";
    if (deviceOnly && input.passkey !== "keep" && !record.wallet) return;
    yield* this.#createAccount(owner, input.dailyBudgetUsd);
    yield* this.#issueGrant(false);
    yield* this.#refresh(true);
  });

  readonly #createAccount = Effect.fn("NearWallet.createAccount")(function* (
    this: NearWalletService,
    owner: NearOwner,
    dailyBudgetUsd: string,
  ): Effect.fn.Return<void, NearOperationError> {
    const api = yield* this.#partnerClient();
    const stored = this.#store.read().wallet;
    if (stored) {
      const agent = yield* nearCall((signal) => api.getAgent(stored.agentId, { signal }));
      if (agent.status === "ACTIVE" && agent.wallet) {
        const accountId = agent.wallet.near_account_id;
        yield* this.#store.update((record) =>
          record.wallet ? { ...record, wallet: { ...record.wallet, accountId, createCorrelationId: null } } : record,
        );
        return;
      }
      if (agent.status === "PENDING" && stored.createCorrelationId) {
        const status = yield* this.#waitIntent(stored.createCorrelationId);
        if (status === "SUCCESS") return yield* this.#createAccount(owner, dailyBudgetUsd);
      }
      yield* this.#store.update((record) => ({ ...record, wallet: null }));
    }
    const gatewayOwner = this.#gatewayOwner(this.#store.read());
    if (!gatewayOwner) return yield* nearFailure(sourceText("error.connector.nearSignIn"));
    const credential = createGrantCredential();
    registerSecretValue(credential.token);
    const expiresAt = new Date(this.#now() + GRANT_DAYS * DAY_MS).toISOString();
    const intent = yield* this.#generate({
      type: "agent_create",
      name: AGENT_NAME,
      owner,
      policy: createPolicy(dailyBudgetUsd),
      grant: { label: AGENT_NAME, credential: credential.commitment, expires_at: expiresAt },
    });
    yield* this.#store.update((record) => ({
      ...record,
      wallet: {
        agentId: intent.agent_id,
        accountId: null,
        createCorrelationId: intent.correlation_id,
        dailyBudgetUsd,
        ownerApproval: true,
        frozen: false,
        grant: {
          token: credential.token,
          expiresAt,
          grantId: null,
          correlationId: intent.correlation_id,
          active: false,
        },
        gatewayOwner,
      },
    }));
    const signed = yield* this.#signIntent(
      "create",
      intent,
      sourceText("status.agent.nearSummaryCreate", { amount: dailyBudgetUsd }),
      null,
    ).pipe(Effect.result);
    if (Result.isFailure(signed)) {
      yield* this.#store.update((record) => ({ ...record, wallet: null }));
      return yield* signed.failure;
    }
    yield* this.#submit(intent, signed.success);
    yield* this.#activateGrant(intent.correlation_id, credential.token, expiresAt);
    const agent = yield* nearCall((signal) => api.getAgent(intent.agent_id, { signal }));
    const accountId = agent.wallet?.near_account_id ?? null;
    if (!accountId) return yield* nearFailure(sourceText("error.connector.nearPolicyPending"));
    yield* this.#store.update((record) =>
      record.wallet ? { ...record, wallet: { ...record.wallet, accountId, createCorrelationId: null } } : record,
    );
  });

  readonly #issueGrant = Effect.fn("NearWallet.issueGrant")(function* (this: NearWalletService, renew: boolean) {
    const wallet = this.#store.read().wallet;
    if (!wallet) return yield* nearFailure(sourceText("error.connector.nearNoWallet"));
    const current = wallet.grant;
    if (!renew && current?.active) return;
    if (!renew && current && !current.active && current.correlationId) {
      const status = yield* this.#waitIntent(current.correlationId).pipe(Effect.orElseSucceed(() => "FAILED"));
      if (status === "SUCCESS") yield* this.#activateGrant(current.correlationId, current.token);
      if (this.#store.read().wallet?.grant?.active) return;
    }
    const credential = createGrantCredential();
    registerSecretValue(credential.token);
    const expiresAt = new Date(this.#now() + GRANT_DAYS * DAY_MS).toISOString();
    const intent = yield* this.#generate({
      type: "grant_issue",
      agent_id: wallet.agentId,
      label: AGENT_NAME,
      credential: credential.commitment,
      expires_at: expiresAt,
    });
    const grant = {
      token: credential.token,
      expiresAt,
      grantId: null,
      correlationId: intent.correlation_id,
      active: false,
    };
    if (!current?.active)
      yield* this.#store.update((record) =>
        record.wallet ? { ...record, wallet: { ...record.wallet, grant } } : record,
      );
    yield* this.#signAndSubmit(
      "grant",
      intent,
      sourceText("status.agent.nearSummaryGrant", { days: GRANT_DAYS }),
      null,
    );
    yield* this.#activateGrant(intent.correlation_id, credential.token, expiresAt);
  });

  readonly #activateGrant = Effect.fn("NearWallet.activateGrant")(function* (
    this: NearWalletService,
    correlationId: string,
    token: string,
    expiresAt?: string,
  ) {
    const api = yield* this.#partnerClient();
    const status = yield* nearCall((signal) => api.getStatus(correlationId, { signal }));
    const created = status.type === "agent_create" ? status.details : null;
    if (created && created.grant_install !== "installed") {
      yield* this.#store.update((record) =>
        record.wallet ? { ...record, wallet: { ...record.wallet, grant: null } } : record,
      );
      return;
    }
    const issued = status.type === "grant_issue" ? status.details.grant : null;
    yield* this.#store.update((record) =>
      record.wallet
        ? {
            ...record,
            wallet: {
              ...record.wallet,
              grant: {
                token,
                expiresAt:
                  issued?.expires_at ??
                  expiresAt ??
                  record.wallet.grant?.expiresAt ??
                  new Date(this.#now()).toISOString(),
                grantId: issued?.grant_id ?? created?.grant?.grant_id ?? null,
                correlationId: null,
                active: true,
              },
            },
          }
        : record,
    );
  });

  readonly #setOwnerApproval = Effect.fn("NearWallet.setOwnerApproval")(function* (
    this: NearWalletService,
    ownerApproval: boolean,
  ) {
    const wallet = this.#store.read().wallet;
    if (!wallet || wallet.ownerApproval === ownerApproval) return;
    yield* this.#updatePolicy(
      ownerApproval ? "manual-pay" : "auto-pay",
      (policy) => ({ ...policy, owner_approval: ownerApproval }),
      sourceText(ownerApproval ? "status.agent.nearSummaryManualPay" : "status.agent.nearSummaryAutoPay"),
    );
    yield* this.#store.update((record) =>
      record.wallet ? { ...record, wallet: { ...record.wallet, ownerApproval } } : record,
    );
  });

  readonly #updatePolicy = Effect.fn("NearWallet.updatePolicy")(function* (
    this: NearWalletService,
    action: "budget" | "auto-pay" | "manual-pay",
    change: (policy: Policy) => Policy,
    summary: string,
  ) {
    const wallet = yield* this.#activeWallet();
    const api = yield* this.#partnerClient();
    const view = yield* nearCall((signal) => api.getPolicy(wallet.agentId, { signal }));
    this.#policy = view;
    const availableAt = view.cooldowns.policy_change_available_at;
    if (availableAt && Date.parse(availableAt) > this.#now())
      return yield* nearFailure(sourceText("error.connector.nearPolicyCooldown", { time: availableAt }));
    if (!view.policy || view.revision === null || view.status === "SIGNED")
      return yield* nearFailure(sourceText("error.connector.nearPolicyPending"));
    const intent = yield* this.#generate({
      type: "policy_update",
      agent_id: wallet.agentId,
      policy: { ...change(view.policy), confidential: true },
      expected_revision: view.revision,
    });
    yield* this.#signAndSubmit(action, intent, summary, null);
    const deadline = this.#now() + POLICY_SYNC_TIMEOUT_MS;
    while (this.#now() < deadline) {
      const next = yield* nearCall((signal) => api.getPolicy(wallet.agentId, { signal }));
      this.#policy = next;
      if (next.status === "APPLIED" && next.provider_policy_synced && next.revision !== view.revision) return;
      if (next.status === "FAILED")
        return yield* nearFailure(sourceText("error.connector.nearRefused", { detail: "policy" }));
      yield* Effect.sleep(Duration.millis(POLICY_POLL_MS));
    }
    return yield* nearFailure(sourceText("error.connector.nearPolicyPending"));
  });

  #generate<Type extends IntentType>(
    request: Extract<GenerateIntentRequest, { type: Type }>,
  ): Effect.Effect<GenerateIntentResponse, NearOperationError> {
    return Effect.gen({ self: this }, function* () {
      const api = yield* this.#partnerClient();
      return yield* nearCall((signal) => api.generateIntent<Type>(request, { idempotencyKey: newKey(), signal }));
    });
  }

  readonly #signAndSubmit = Effect.fn("NearWallet.signAndSubmit")(function* (
    this: NearWalletService,
    action: NearSignAction,
    intent: GenerateIntentResponse,
    summary: string,
    requestId: string | null,
  ) {
    const signed = yield* this.#signIntent(action, intent, summary, requestId);
    yield* this.#submit(intent, signed);
  });

  readonly #signIntent = Effect.fn("NearWallet.signIntent")(function* (
    this: NearWalletService,
    action: NearSignAction,
    intent: GenerateIntentResponse,
    summary: string,
    requestId: string | null,
  ): Effect.fn.Return<SignedData, NearOperationError> {
    const owner = this.#store.read().owner;
    if (!owner) return yield* nearFailure(sourceText("error.connector.nearNoWallet"));
    const toSign = intentToSign(intent);
    if (!toSign)
      return yield* nearFailure(sourceText("error.connector.nearUnexpected", { detail: intent.intent.standard }));
    const result = yield* this.#sign({ kind: "sign", action, summary, intent: toSign }, owner, requestId);
    if (result.kind === "webauthn" && intent.intent.standard === "webauthn") {
      const backup = nearBackupState(result.credential.response.authenticatorData, owner.rp_id);
      if (backup !== null && backup !== this.#store.read().ownerBackup?.state) yield* this.#saveBackup(backup);
      return { standard: "webauthn", payload: intent.intent.payload, credential: result.credential };
    }
    return yield* nearFailure(sourceText("error.connector.nearSigningInvalid"));
  });

  readonly #saveBackup = Effect.fn("NearWallet.saveBackup")(function* (
    this: NearWalletService,
    state: NearPasskeyBackup | null,
  ) {
    yield* this.#store.update((current) =>
      current.owner ? { ...current, ownerBackup: { state, checkedAt: this.#now() } } : current,
    );
    this.#emitStatus();
  });

  readonly #sign = Effect.fn("NearWallet.sign")(function* (
    this: NearWalletService,
    request: NearSigningRequest,
    owner: NearOwner | null,
    requestId: string | null,
  ) {
    const member = yield* NearMemberSigning;
    this.#signingState = { action: request.action, requestId };
    this.#emitStatus();
    const opened = () => {
      this.#emitStatus();
      member?.opened();
    };
    return yield* nearCall(() => this.#signing.sign(request, owner, member === null, opened)).pipe(
      Effect.ensuring(
        Effect.sync(() => {
          this.#signingState = null;
          this.#emitStatus();
        }),
      ),
    );
  });

  readonly #submit = Effect.fn("NearWallet.submit")(function* (
    this: NearWalletService,
    intent: GenerateIntentResponse,
    signed: SignedData,
  ) {
    const api = yield* this.#partnerClient();
    yield* nearCall((signal) =>
      api.submitIntent({ type: intent.type, correlation_id: intent.correlation_id, signed_data: signed }, { signal }),
    );
    const status = yield* this.#waitIntent(intent.correlation_id);
    if (status !== "SUCCESS") return yield* nearFailure(sourceText("error.connector.nearPolicyPending"));
  });

  readonly #waitIntent = Effect.fn("NearWallet.waitIntent")(function* (this: NearWalletService, correlationId: string) {
    const api = yield* this.#partnerClient();
    const deadline = this.#now() + INTENT_TIMEOUT_MS;
    let status: StatusResponse | null = null;
    while (this.#now() < deadline) {
      status = yield* nearCall((signal) => api.getStatus(correlationId, { waitMs: STATUS_WAIT_MS, signal }));
      if (status.status === "SUCCESS") return status.status;
      if (TERMINAL_FAILURES.has(status.status) || UNCLEAR.has(status.status))
        return yield* nearFailure(
          sourceText("error.connector.nearRefused", { detail: status.failure_code ?? status.status }),
        );
      if (status.status === "PENDING_SIGNATURE" && Date.parse(status.updated_at) + INTENT_TIMEOUT_MS < this.#now())
        return status.status;
    }
    return status?.status ?? "PENDING_SIGNATURE";
  });

  readonly #dispatch = Effect.fn("NearWallet.dispatch")(function* (
    this: NearWalletService,
    agentId: string,
    payment: NearStoredPayment,
    auto: boolean,
  ) {
    const today = this.#today();
    const saved = yield* this.#store.update((record) => {
      const byDomainCents = record.spend.day === today ? record.spend.byDomainCents : {};
      const rule = record.rules.find((candidate) => candidate.domain === payment.domain);
      if (
        record.wallet?.frozen ||
        (auto &&
          (!rule ||
            payment.amountCents === null ||
            (byDomainCents[payment.domain] ?? 0) + payment.amountCents > rule.dailyUsd * 100))
      )
        return record;
      return {
        ...record,
        payments: [...record.payments, payment],
        spend: {
          day: today,
          byDomainCents:
            payment.amountCents === null
              ? byDomainCents
              : { ...byDomainCents, [payment.domain]: (byDomainCents[payment.domain] ?? 0) + payment.amountCents },
        },
      };
    });
    if (!saved.payments.some((candidate) => candidate.idempotencyKey === payment.idempotencyKey))
      return {
        status: "done" as const,
        result: {
          status: "declined",
          correlationId: null,
          transactionHash: null,
          detail: saved.wallet?.frozen
            ? sourceText("error.connector.nearFrozen")
            : sourceText("error.connector.nearDeclined"),
        } satisfies NearPaymentResult,
      };
    let attempt = 0;
    let reached = false;
    while (true) {
      attempt += 1;
      const sent = yield* this.#send(agentId, payment).pipe(Effect.result);
      if (Result.isSuccess(sent)) {
        yield* this.#updatePayment(payment.idempotencyKey, { correlationId: sent.success });
        return { status: "sent" as const, correlationId: sent.success };
      }
      const cause = sent.failure.cause;
      if (cause instanceof AgentApiError && !reached && isRefusal(cause)) {
        yield* this.#removePayment(payment, true);
        return {
          status: "done" as const,
          result: {
            status: "failed",
            correlationId: null,
            transactionHash: null,
            detail: sourceText("error.connector.nearPaymentFailed", { detail: apiDetail(cause) }),
          } satisfies NearPaymentResult,
        };
      }
      if (cause instanceof AgentApiError && mayHaveTakenEffect(cause)) reached = true;
      if (cause instanceof AgentApiError && attempt < SEND_ATTEMPTS) {
        yield* Effect.sleep(Duration.seconds(Math.min(cause.retryAfterSeconds ?? attempt * 2, 10)));
        continue;
      }
      logger.warn("A NEAR payment has no answer; it stays stored.", { cause: toLogValue(cause) });
      return {
        status: "done" as const,
        result: {
          status: "uncertain",
          correlationId: null,
          transactionHash: null,
          detail: sourceText("error.connector.nearUncertain"),
        } satisfies NearPaymentResult,
      };
    }
  }, Effect.uninterruptible);

  #send(agentId: string, payment: NearStoredPayment): Effect.Effect<string, NearOperationError> {
    return Effect.gen({ self: this }, function* () {
      if (!this.#sameGrant(payment)) return yield* nearFailure(sourceText("error.connector.nearGrantExpired"));
      const api = yield* this.#grantClient();
      const options = { idempotencyKey: payment.idempotencyKey };
      const answer =
        payment.kind === "withdraw"
          ? yield* nearCall(() =>
              api.withdraw(
                agentId,
                {
                  asset: payment.assetId,
                  amount: payment.atomicAmount,
                  chain: payment.chain ?? "",
                  recipient: payment.recipient,
                },
                options,
              ),
            )
          : yield* nearCall(() =>
              api.transfer(
                agentId,
                { asset: payment.assetId, amount: payment.atomicAmount, recipient: payment.recipient },
                options,
              ),
            );
      return answer.correlation_id;
    });
  }

  readonly #follow = Effect.fn("NearWallet.follow")(function* (
    this: NearWalletService,
    agentId: string,
    payment: NearStoredPayment,
    correlationId: string,
    timeoutMs: number,
    voteSummary: string | null,
  ): Effect.fn.Return<NearPaymentResult, NearOperationError> {
    const api = yield* this.#partnerClient();
    const deadline = this.#now() + timeoutMs;
    let voted = false;
    while (this.#now() < deadline) {
      const read = yield* nearCall((signal) => api.getStatus(correlationId, { waitMs: STATUS_WAIT_MS, signal })).pipe(
        Effect.result,
      );
      if (Result.isFailure(read)) {
        const cause = read.failure.cause;
        if (cause instanceof AgentApiError && !cause.retryable) break;
        yield* Effect.sleep(Duration.millis(POLICY_POLL_MS));
        continue;
      }
      const status = read.success;
      if (status.status === "SUCCESS") {
        yield* this.#removePayment(payment, false);
        return { status: "paid", correlationId, transactionHash: transactionHashOf(status), detail: null };
      }
      if (TERMINAL_FAILURES.has(status.status)) {
        yield* this.#removePayment(payment, false);
        return {
          status: "failed",
          correlationId,
          transactionHash: null,
          detail: sourceText("error.connector.nearPaymentFailed", { detail: status.failure_code ?? status.status }),
        };
      }
      if (UNCLEAR.has(status.status)) break;
      if (status.status === "PENDING_APPROVAL" && !voted) {
        voted = true;
        const approvalId = approvalIdOf(status);
        if (!approvalId || voteSummary === null) break;
        const summary = voteSummary;
        const vote = yield* this.#ownerQueue
          .withPermit(
            Effect.gen({ self: this }, function* () {
              if (this.#store.read().wallet?.frozen)
                return yield* nearFailure(sourceText("error.connector.nearFrozen"));
              const intent = yield* this.#generate({
                type: "approval_vote",
                agent_id: agentId,
                approval_id: approvalId,
                verdict: "approve",
              });
              yield* this.#signAndSubmit("approve-payment", intent, summary, null);
            }),
          )
          .pipe(Effect.result);
        if (Result.isFailure(vote))
          return {
            status: "declined",
            correlationId,
            transactionHash: null,
            detail: redactText(nearMessage(vote.failure)),
          };
      }
    }
    return {
      status: "uncertain",
      correlationId,
      transactionHash: null,
      detail: sourceText("error.connector.nearUncertain"),
    };
  });

  readonly #resume = Effect.fn("NearWallet.resume")(function* (this: NearWalletService) {
    const record = this.#store.read();
    const wallet = record.wallet;
    if (!wallet?.grant?.active || !this.#grantValid(record)) return;
    for (const payment of record.payments) {
      if (this.#live.has(payment.idempotencyKey)) continue;
      if (payment.correlationId) {
        yield* this.#follow(wallet.agentId, payment, payment.correlationId, STATUS_WAIT_MS, null);
        continue;
      }
      if (payment.createdAt + REPLAY_WINDOW_MS < this.#now() || wallet.frozen || !this.#sameGrant(payment)) {
        logger.warn("A NEAR payment of an earlier run has no answer and is too old to send again.");
        yield* this.#removePayment(payment, false);
        continue;
      }
      const sent = yield* this.#send(wallet.agentId, payment).pipe(Effect.result);
      if (Result.isSuccess(sent)) {
        yield* this.#updatePayment(payment.idempotencyKey, { correlationId: sent.success });
        yield* this.#follow(wallet.agentId, payment, sent.success, STATUS_WAIT_MS, null);
      } else if (sent.failure.cause instanceof AgentApiError && isRefusal(sent.failure.cause)) {
        yield* this.#removePayment(payment, true);
      }
    }
  });

  #updatePayment(idempotencyKey: string, change: Partial<NearStoredPayment>) {
    return this.#store.update((record) => ({
      ...record,
      payments: record.payments.map((payment) =>
        payment.idempotencyKey === idempotencyKey ? { ...payment, ...change } : payment,
      ),
    }));
  }

  #removePayment(payment: NearStoredPayment, refund: boolean) {
    const today = this.#today();
    return this.#store.update((record) => {
      const byDomainCents = { ...record.spend.byDomainCents };
      if (refund && payment.amountCents !== null && record.spend.day === today && byDomainCents[payment.domain]) {
        byDomainCents[payment.domain] = Math.max(0, (byDomainCents[payment.domain] ?? 0) - payment.amountCents);
      }
      return {
        ...record,
        spend: { ...record.spend, byDomainCents },
        payments: record.payments.filter((candidate) => candidate.idempotencyKey !== payment.idempotencyKey),
      };
    });
  }

  readonly #startup = Effect.fn("NearWallet.startup")(function* (this: NearWalletService) {
    yield* this.#refresh(true);
    this.#started = true;
    yield* this.#resume();
  });

  readonly #refresh = Effect.fn("NearWallet.refreshReads")(function* (this: NearWalletService, force: boolean) {
    const wallet = this.#store.read().wallet;
    if (!wallet?.accountId) return;
    const api = yield* this.#partnerClient();
    const now = this.#now();
    const tokensStale = !this.#tokens || this.#tokens.at + TOKEN_CACHE_MS < now;
    const balancesStale = force || !this.#balances || this.#balances.at + BALANCE_CACHE_MS < now;
    const [tokens, balances, policy] = yield* Effect.all(
      [
        tokensStale ? nearCall((signal) => api.getTokens({ signal })) : Effect.succeed(null),
        balancesStale ? nearCall((signal) => api.getBalances(wallet.agentId, {}, { signal })) : Effect.succeed(null),
        force ? nearCall((signal) => api.getPolicy(wallet.agentId, { signal })) : Effect.succeed(null),
      ],
      { concurrency: "unbounded" },
    );
    if (tokens) this.#tokens = { at: now, list: tokens };
    if (balances) {
      const raw = balances.balances.filter((entry) => entry.balance_raw !== "0");
      this.#balances = { at: now, raw, list: raw.map(balanceView) };
    }
    if (policy) this.#policy = policy;
    if (this.#readFailed) {
      this.#readFailed = false;
      this.#error = null;
    }
    this.#emitStatus();
  });

  #ownerStep(operation: Effect.Effect<unknown, NearOperationError>): Effect.Effect<NearWalletStatus> {
    return this.#ownerQueue
      .withPermit(
        Effect.gen({ self: this }, function* () {
          this.#error = null;
          this.#readFailed = false;
          this.#emitStatus();
          const result = yield* operation.pipe(Effect.result);
          if (Result.isFailure(result) && !(result.failure.cause instanceof NearSigningCanceled)) {
            this.#error = redactText(failureText(result.failure.cause));
            if (!isOwnerFailure(result.failure.cause))
              logger.warn("A NEAR wallet action failed.", { cause: toLogValue(result.failure.cause) });
          }
          this.#emitStatus();
          return this.status();
        }),
      )
      .pipe(Effect.catchDefect((defect) => Effect.sync(() => this.#defect(defect))));
  }

  #background(operation: Effect.Effect<unknown, NearOperationError>): Effect.Effect<void> {
    return operation.pipe(
      Effect.catch((failure) =>
        Effect.sync(() => {
          logger.warn("A NEAR wallet read failed.", { cause: toLogValue(failure.cause) });
          this.#error = redactText(failureText(failure.cause));
          this.#readFailed = true;
          this.#emitStatus();
        }),
      ),
      Effect.catchDefect((defect) => Effect.sync(() => void this.#defect(defect))),
      Effect.asVoid,
    );
  }

  #defect(defect: unknown): NearWalletStatus {
    logger.error("The NEAR wallet failed.", { cause: toLogValue(defect) });
    this.#error = sourceText("error.connector.nearUnexpected", { detail: "internal" });
    this.#emitStatus();
    return this.status();
  }

  #activeWallet() {
    const record = this.#store.read();
    const wallet = record.wallet;
    if (!wallet?.accountId || !wallet.grant?.active) return nearFailure(sourceText("error.connector.nearNoWallet"));
    return Effect.succeed(wallet);
  }

  #gatewayOwner(record: NearWalletRecord): NearGatewayOwner | null {
    const available = this.#gateway.owners();
    const wanted = record.wallet?.gatewayOwner;
    if (wanted) return available.includes(wanted) ? wanted : null;
    return available[0] ?? null;
  }

  #client(owner: NearGatewayOwner): AgentApi {
    const options: AgentApiOptions = { apiKey: GATEWAY_API_KEY, fetch: this.#gateway.fetch(owner) };
    if (this.#baseUrl) options.baseUrl = this.#baseUrl;
    return createAgentApi(options);
  }

  #partnerClient(): Effect.Effect<AgentApi, NearOperationError> {
    const owner = this.#gatewayOwner(this.#store.read());
    return owner ? Effect.succeed(this.#client(owner)) : nearFailure(sourceText("error.connector.nearSignIn"));
  }

  #grantClient(): Effect.Effect<AgentApi, NearOperationError> {
    const record = this.#store.read();
    const grant = record.wallet?.grant;
    const owner = this.#gatewayOwner(record);
    if (!owner) return nearFailure(sourceText("error.connector.nearSignIn"));
    if (!grant?.active || !this.#grantValid(record)) return nearFailure(sourceText("error.connector.nearGrantExpired"));
    return Effect.succeed(this.#client(owner).forGrant(grant.token));
  }

  #sameGrant(payment: NearStoredPayment): boolean {
    const token = this.#store.read().wallet?.grant?.token;
    return payment.grant === undefined || (token !== undefined && grantFingerprint(token) === payment.grant);
  }

  #grantValid(record: NearWalletRecord): boolean {
    const grant = record.wallet?.grant;
    return grant?.active === true && Date.parse(grant.expiresAt) - GRANT_MARGIN_MS > this.#now();
  }

  #state(): NearWalletState {
    const record = this.#store.read();
    const wallet = record.wallet;
    if (!wallet && this.#gateway.owners().length === 0) return "signed-out";
    if (!wallet?.accountId || !wallet.grant?.active) return "no-wallet";
    return wallet.frozen ? "frozen" : "ready";
  }

  #spentCents(record: NearWalletRecord, domain: string): number {
    return record.spend.day === this.#today() ? (record.spend.byDomainCents[domain] ?? 0) : 0;
  }

  #today(): string {
    const date = new Date(this.#now());
    const pad = (value: number) => String(value).padStart(2, "0");
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  }

  #emitStatus(): void {
    if (this.#disposed) return;
    const status = this.status();
    for (const listener of this.#listeners) listener(status);
  }
}

type BalanceRow = Awaited<ReturnType<AgentApi["getBalances"]>>["balances"][number];

function createPolicy(dailyUsd: string): Policy {
  return {
    frozen: false,
    actions: ["transfer", "withdraw"],
    confidential: true,
    owner_approval: true,
    assets: "any",
    limits: {},
    max_actions_per_hour: MAX_ACTIONS_PER_HOUR,
    destinations: { mode: "any", list: [] },
    budget: { daily_usd: dailyUsd, weekly_usd: null, monthly_usd: null },
    timelock_ms: 0,
  };
}

function intentToSign(intent: GenerateIntentResponse): NearIntentToSign | null {
  const value = intent.intent;
  return value.standard === "webauthn" ? value : null;
}

function transactionHashOf(status: StatusResponse): string | null {
  if (status.type !== "transfer" && status.type !== "withdraw") return null;
  const hash = status.details.tx_hash ?? null;
  return isNearTransactionHash(hash) ? hash : null;
}

function approvalIdOf(status: StatusResponse): string | null {
  if (status.type !== "transfer" && status.type !== "withdraw") return null;
  return status.details.approval_id ?? null;
}

function parseRecipient(value: string): { chain: string | null; address: string } | null {
  const split = value.indexOf(":");
  if (split < 0) return NEAR_ACCOUNT.test(value) ? { chain: null, address: value } : null;
  const chain = value.slice(0, split);
  const address = value.slice(split + 1);
  if (chain === "near") return NEAR_ACCOUNT.test(address) ? { chain: null, address } : null;
  return CHAIN.test(chain) && CHAIN_ADDRESS.test(address) ? { chain, address } : null;
}

function findAsset(balances: BalanceRow[], asset: string, amount: string): BalanceRow | null {
  const exact = balances.find((entry) => entry.asset_id === asset);
  if (exact) return exact;
  const symbol = asset.toUpperCase();
  const matches = balances.filter((entry) => entry.symbol?.toUpperCase() === symbol);
  return matches.find((entry) => Number(entry.available ?? entry.balance ?? 0) >= Number(amount)) ?? matches[0] ?? null;
}

function toAtomic(amount: string, decimals: number): string | null {
  if (!AMOUNT.test(amount) || !Number.isInteger(decimals) || decimals < 0 || decimals > 36) return null;
  const [whole = "0", fraction = ""] = amount.split(".");
  if (fraction.length > decimals) return null;
  const atomic = BigInt(whole + fraction.padEnd(decimals, "0"));
  return atomic > 0n ? atomic.toString() : null;
}

const ATOMIC = /^\d{1,78}$/;

function fromAtomic(atomic: string, decimals: number): string | null {
  if (!ATOMIC.test(atomic) || !Number.isInteger(decimals) || decimals < 0 || decimals > 36) return null;
  const digits = atomic.replace(/^0+/, "").padStart(decimals + 1, "0");
  const whole = digits.slice(0, digits.length - decimals);
  const fraction = digits.slice(digits.length - decimals).replace(/0+$/, "");
  return fraction ? `${whole}.${fraction}` : whole;
}

function depositOpenUntil(deposit: NearStoredDeposit): number {
  const expires = deposit.expiresAt ? Date.parse(deposit.expiresAt) : Number.NaN;
  return Number.isFinite(expires) ? expires : deposit.createdAt + DEPOSIT_OPEN_MS;
}

function depositMinimum(atomic: string | null | undefined, tokens: TokenView[], assetId: string): string | null {
  const decimals = tokens.find((token) => token.asset_id === assetId)?.decimals;
  if (!atomic || decimals === null || decimals === undefined) return null;
  return fromAtomic(atomic, decimals);
}

function usdCents(amount: string, price: number): number | null {
  if (!Number.isFinite(price) || price <= 0) return null;
  const cents = Math.ceil(Number(amount) * price * 100 - 1e-6);
  return Number.isSafeInteger(cents) && cents >= 0 ? cents : null;
}

function balanceView(entry: BalanceRow): NearBalance {
  const amount = entry.available ?? entry.balance ?? "0";
  const usd = entry.price === null ? null : (Number(amount) * entry.price).toFixed(2);
  return { assetId: entry.asset_id, symbol: entry.symbol ?? entry.asset_id, amount, usd };
}

function depositAssets(tokens: TokenView[]): NearDepositAsset[] {
  return tokens.map((token) => ({ assetId: token.asset_id, symbol: token.symbol, blockchain: token.blockchain }));
}

function grantFingerprint(token: string): string {
  return createHash("sha256").update(token).digest("hex").slice(0, 32);
}

function refusedWithCode(code: string): (error: NearOperationError) => boolean {
  return (error) => error.cause instanceof AgentApiError && error.cause.code === code;
}

function isRefusal(error: AgentApiError): boolean {
  return error.status >= 400 && error.status < 500 && !error.retryable && error.code !== "http_error";
}

function mayHaveTakenEffect(error: AgentApiError): boolean {
  return error.status >= 500 || error.code === "http_error";
}

function newKey(): string {
  return `openbot-${randomUUID()}`;
}

function apiDetail(error: AgentApiError): string {
  return error.detail ? `${error.code}: ${error.detail}` : error.code;
}

function relayFailureText(cause: AgentApiError): string | null {
  if (cause.status === 401 || cause.code === "unauthorized") return sourceText("error.connector.nearSignIn");
  if (cause.code === "wallet_service_unavailable") return sourceText("error.connector.nearServiceUnavailable");
  if (cause.code === "wallet_not_found") return sourceText("error.connector.nearWalletNotFound");
  if (cause.code === "wallet_limit") return sourceText("error.connector.nearWalletLimit");
  if (cause.code === "provider_unavailable" || cause.status >= 500)
    return sourceText("error.connector.nearProviderBusy");
  return null;
}

function failureText(cause: unknown): string {
  if (cause instanceof AgentApiError) {
    const relayText = relayFailureText(cause);
    if (relayText) return relayText;
    return sourceText("error.connector.nearRefused", { detail: apiDetail(cause) });
  }
  if (cause instanceof AgentApiRequestError)
    return sourceText("error.connector.nearUnreachable", { detail: cause.message });
  if (cause instanceof AgentApiResponseTooLargeError)
    return sourceText("error.connector.nearUnexpected", { detail: cause.code });
  if (cause instanceof Error) return cause.message;
  return sourceText("error.connector.nearUnexpected", { detail: String(cause) });
}

function isOwnerFailure(cause: unknown): boolean {
  return cause instanceof AgentApiError ? cause.status < 500 : !(cause instanceof AgentApiRequestError);
}

function walletError(error: NearOperationError): NearWalletError {
  return new NearWalletError({ message: redactText(failureText(error.cause)) });
}

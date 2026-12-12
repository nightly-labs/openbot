import { randomUUID } from "node:crypto";
import {
  decodeGoogleAppsCredits,
  GOOGLE_APPS,
  GOOGLE_APPS_BLOCK_CREDITS,
  GOOGLE_APPS_BULK_CREDITS,
  GOOGLE_APPS_CALLS_PER_CREDIT,
  GOOGLE_APPS_CREDITS_PATH,
  GOOGLE_APPS_DEFAULT_LIMIT,
  GOOGLE_APPS_FREE_CALLS,
  GOOGLE_APPS_PREVIOUS_DEFAULT_LIMIT,
  type GoogleApp,
  type GoogleAppCalls,
  type GoogleAppsCredits,
  type GoogleAppsCreditsRequest,
  type GoogleAppsLimitUpdate,
  type GoogleAppsStop,
  type GoogleAppsUsage,
  googleAppsAllowance,
  googleAppsCallTotal,
  googleAppsMonth,
  googleAppsMonthEnd,
  isGoogleAppsLimit,
  isGoogleAppsMonth,
  isGoogleAppsReceipt,
  NO_GOOGLE_APP_CALLS,
} from "@openbot/contracts/google-apps-usage";
import { isDynamicRecord } from "@openbot/contracts/runtime-values";
import type { GoogleAppsUsageReport } from "@openbot/contracts/signal-protocol/google-oauth";
import { createOpenBotLogger, toLogValue } from "@openbot/logging";
import { Effect, Semaphore } from "effect";
import type { GoogleAppsMeter, GoogleAppsRefusal } from "../backend/google-mcp-usage";
import type { CentralAuthOperationError } from "./central-auth-effects";
import { authApiErrorCode } from "./central-auth-manager";
import { type PreferenceFileFailure, PreferenceStore } from "./preference-file";

const logger = createOpenBotLogger("google-apps-allowance");

const NO_CREDITS_RETRY_MS = 30_000;
const RECEIPT_RETRY_MS = 60_000;
const MAX_BLOCKS_PER_TAKE = 20;
const NOT_ENOUGH_CREDITS = "credits_spend_not_enough";

export interface GoogleAppsState {
  month: string;
  calls: GoogleAppCalls;
  paidCredits: number;
  limitCredits: number | null;
}

interface StoredGoogleAppsState extends GoogleAppsState {
  receipt: string | null;
  receiptPaid: number;
  defaultLimit: number;
}

const DEFAULT_STATE: StoredGoogleAppsState = {
  month: "",
  calls: NO_GOOGLE_APP_CALLS,
  paidCredits: 0,
  limitCredits: GOOGLE_APPS_DEFAULT_LIMIT,
  receipt: null,
  receiptPaid: 0,
  defaultLimit: GOOGLE_APPS_DEFAULT_LIMIT,
};

function isCount(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

function parseState(value: unknown): StoredGoogleAppsState | null {
  if (!isDynamicRecord(value) || value.version !== 1) return null;
  const parsed = parseGoogleAppsState(value);
  if (!parsed) return null;
  const state = { ...parsed, limitCredits: currentDefaultLimit(parsed.limitCredits, value.defaultLimit) };
  const defaultLimit = GOOGLE_APPS_DEFAULT_LIMIT;
  if (!isGoogleAppsReceipt(value.receipt)) return { ...state, receipt: null, receiptPaid: 0, defaultLimit };
  const receiptPaid = isCount(value.receiptPaid) ? value.receiptPaid : 0;
  return { ...state, receipt: value.receipt, receiptPaid, defaultLimit };
}

function currentDefaultLimit(limitCredits: number | null, storedDefault: unknown): number | null {
  return storedDefault === undefined && limitCredits === GOOGLE_APPS_PREVIOUS_DEFAULT_LIMIT
    ? GOOGLE_APPS_DEFAULT_LIMIT
    : limitCredits;
}

function blockCredits(state: GoogleAppsState): number {
  if (state.paidCredits === 0) return GOOGLE_APPS_BLOCK_CREDITS;
  if (state.limitCredits === null) return GOOGLE_APPS_BULK_CREDITS;
  return Math.max(
    GOOGLE_APPS_BLOCK_CREDITS,
    Math.min(GOOGLE_APPS_BULK_CREDITS, state.limitCredits - state.paidCredits),
  );
}

function unpaidCalls(state: GoogleAppsState): GoogleAppCalls {
  const total = googleAppsCallTotal(state.calls);
  const unpaid = Math.max(0, total - state.paidCredits * GOOGLE_APPS_CALLS_PER_CREDIT);
  if (unpaid === total) return state.calls;
  const share = (app: GoogleApp) => Math.floor((state.calls[app] * unpaid) / total);
  return { gmail: share("gmail"), calendar: share("calendar"), drive: share("drive") };
}

export function parseGoogleAppsState(value: unknown): GoogleAppsState | null {
  if (!isDynamicRecord(value)) return null;
  const { month, calls, paidCredits, limitCredits } = value;
  if (!isGoogleAppsMonth(month) || !isCount(paidCredits) || !isDynamicRecord(calls)) return null;
  if (limitCredits !== null && !isGoogleAppsLimit(limitCredits)) return null;
  const { gmail, calendar, drive } = calls;
  if (!isCount(gmail) || !isCount(calendar) || !isCount(drive)) return null;
  return { month, calls: { gmail, calendar, drive }, paidCredits, limitCredits };
}

export interface GoogleAppsCreditsClient {
  hostId: () => string | null;
  read: (hostId: string, month: string) => Effect.Effect<GoogleAppsCredits, CentralAuthOperationError>;
  buy: (
    hostId: string,
    request: GoogleAppsCreditsRequest,
  ) => Effect.Effect<GoogleAppsCredits | null, CentralAuthOperationError>;
}

export interface GoogleAppsAllowanceOptions {
  path: string;
  credits: GoogleAppsCreditsClient;
  now?: () => Date;
}

type BuyOutcome = "bought" | GoogleAppsRefusal;

export interface GoogleAppsUsageControl {
  usage: () => GoogleAppsUsage;
  setLimit: (update: GoogleAppsLimitUpdate) => Effect.Effect<GoogleAppsUsage, PreferenceFileFailure>;
}

export class GoogleAppsAllowance implements GoogleAppsMeter {
  readonly #store: PreferenceStore<StoredGoogleAppsState>;
  readonly #credits: GoogleAppsCreditsClient;
  readonly #now: () => Date;
  readonly #buying = Semaphore.makeUnsafe(1);
  #reconciled = "";
  #stopped: { month: string; stop: GoogleAppsStop } | null = null;
  #retryCreditsAt = 0;
  #retryReceiptAt = 0;

  constructor(options: GoogleAppsAllowanceOptions) {
    this.#store = new PreferenceStore({ path: options.path, defaultValue: DEFAULT_STATE, decode: parseState });
    this.#credits = options.credits;
    this.#now = options.now ?? (() => new Date());
  }

  load() {
    return this.#store.load();
  }

  usage(): GoogleAppsUsage {
    const month = this.#month();
    const state = this.#current(month);
    this.#retryCreditsAt = 0;
    return {
      month,
      resetsAt: googleAppsMonthEnd(month),
      freeCalls: GOOGLE_APPS_FREE_CALLS,
      callsPerCredit: GOOGLE_APPS_CALLS_PER_CREDIT,
      calls: state.calls,
      paidCredits: state.paidCredits,
      limitCredits: state.limitCredits,
      stopped: this.#stopped?.month === month ? this.#stopped.stop : null,
    };
  }

  readonly setLimit = Effect.fn("GoogleAppsAllowance.setLimit")(function* (
    this: GoogleAppsAllowance,
    update: GoogleAppsLimitUpdate,
  ) {
    const month = this.#month();
    yield* this.#store.update((stored) => ({ ...this.#roll(stored, month), limitCredits: update.limitCredits }));
    if (this.#stopped?.stop === "limit") this.#stopped = null;
    return this.usage();
  });

  report(): GoogleAppsUsageReport {
    const month = this.#month();
    const state = this.#current(month);
    const calls = googleAppsCallTotal(state.calls);
    return state.receipt ? { month, calls, receipt: state.receipt } : { month, calls };
  }

  transferState(): GoogleAppsState {
    const { month, calls, paidCredits, limitCredits } = this.#current(this.#month());
    return { month, calls, paidCredits, limitCredits };
  }

  readonly receiveTransfer = Effect.fn("GoogleAppsAllowance.receiveTransfer")(function* (
    this: GoogleAppsAllowance,
    moved: GoogleAppsState,
  ) {
    const month = this.#month();
    yield* this.#store.update((stored) => {
      const state = { ...this.#roll(stored, month), limitCredits: moved.limitCredits };
      if (moved.month !== month) return state;
      const unpaid = unpaidCalls(moved);
      const calls = { ...state.calls };
      for (const app of GOOGLE_APPS) calls[app] = Math.max(state.calls[app], unpaid[app]);
      return { ...state, calls };
    });
    this.#stopped = null;
  });

  readonly take = (app: GoogleApp, calls: number): Effect.Effect<GoogleAppsRefusal | null> =>
    this.#take(app, calls).pipe(
      Effect.catch((error) => {
        logger.warn("OpenBot could not count a Google app call.", toLogValue(error));
        return Effect.succeed<GoogleAppsRefusal>("unavailable");
      }),
    );

  readonly give = (app: GoogleApp, calls: number): Effect.Effect<void> =>
    this.#store
      .update((stored) => {
        const state = this.#roll(stored, this.#month());
        return { ...state, calls: { ...state.calls, [app]: Math.max(0, state.calls[app] - calls) } };
      })
      .pipe(
        Effect.asVoid,
        Effect.catch((error) =>
          Effect.sync(() => logger.warn("OpenBot could not give back a Google app call.", toLogValue(error))),
        ),
      );

  readonly #take = Effect.fn("GoogleAppsAllowance.take")(function* (
    this: GoogleAppsAllowance,
    app: GoogleApp,
    calls: number,
  ): Effect.fn.Return<GoogleAppsRefusal | null, CentralAuthOperationError | PreferenceFileFailure> {
    yield* this.#refreshReceipt(this.#month());
    for (let blocks = 0; blocks <= MAX_BLOCKS_PER_TAKE; blocks += 1) {
      const month = this.#month();
      if (yield* this.#count(app, calls, month)) return null;
      const outcome = yield* this.#buying.withPermit(this.#buy(calls, month));
      if (outcome !== "bought") return outcome;
    }
    return "unavailable";
  });

  readonly #count = Effect.fn("GoogleAppsAllowance.count")(function* (
    this: GoogleAppsAllowance,
    app: GoogleApp,
    calls: number,
    month: string,
  ) {
    let counted = false;
    yield* this.#store.update((stored) => {
      const state = this.#roll(stored, month);
      counted = googleAppsCallTotal(state.calls) + calls <= googleAppsAllowance(this.#paid(state));
      return counted ? { ...state, calls: { ...state.calls, [app]: state.calls[app] + calls } } : state;
    });
    return counted;
  });

  readonly #buy = Effect.fn("GoogleAppsAllowance.buy")(function* (
    this: GoogleAppsAllowance,
    calls: number,
    month: string,
  ): Effect.fn.Return<BuyOutcome, CentralAuthOperationError | PreferenceFileFailure> {
    const hostId = this.#credits.hostId();
    if (!hostId) return "unavailable";
    if (this.#reconciled !== month) {
      yield* this.#savePaid(month, yield* this.#credits.read(hostId, month));
      this.#reconciled = month;
    }
    const state = this.#current(month);
    if (googleAppsCallTotal(state.calls) + calls <= googleAppsAllowance(this.#paid(state))) return "bought";
    if (state.limitCredits !== null && state.paidCredits + GOOGLE_APPS_BLOCK_CREDITS > state.limitCredits)
      return this.#stop(month, "limit");
    if (this.#now().getTime() < this.#retryCreditsAt) return "credits";
    const block = blockCredits(state);
    const bulk = yield* this.#credits.buy(hostId, { month, requestId: randomUUID(), credits: block });
    const bought =
      bulk === null && block > GOOGLE_APPS_BLOCK_CREDITS
        ? yield* this.#credits.buy(hostId, { month, requestId: randomUUID(), credits: GOOGLE_APPS_BLOCK_CREDITS })
        : bulk;
    if (bought === null) {
      this.#retryCreditsAt = this.#now().getTime() + NO_CREDITS_RETRY_MS;
      return this.#stop(month, "credits");
    }
    yield* this.#savePaid(month, bought);
    this.#stopped = null;
    this.#retryCreditsAt = 0;
    return "bought";
  });

  #refreshReceipt(month: string): Effect.Effect<void> {
    const state = this.#current(month);
    const hostId = this.#credits.hostId();
    const now = this.#now().getTime();
    if (!hostId || state.receiptPaid >= state.paidCredits || now < this.#retryReceiptAt) return Effect.void;
    this.#retryReceiptAt = now + RECEIPT_RETRY_MS;
    return this.#credits.read(hostId, month).pipe(
      Effect.flatMap((credits) => this.#savePaid(month, credits)),
      Effect.asVoid,
      Effect.catch((error) =>
        Effect.sync(() => logger.warn("OpenBot could not read the Google apps receipt.", toLogValue(error))),
      ),
    );
  }

  #savePaid(month: string, credits: GoogleAppsCredits) {
    return this.#store.update((stored) => {
      const state = this.#roll(stored, month);
      const paidCredits = Math.max(state.paidCredits, credits.paidCredits);
      if (!credits.receipt || credits.paidCredits < state.receiptPaid) return { ...state, paidCredits };
      return { ...state, paidCredits, receipt: credits.receipt, receiptPaid: credits.paidCredits };
    });
  }

  #stop(month: string, stop: GoogleAppsStop): GoogleAppsRefusal {
    if (this.#stopped?.stop !== stop) logger.info("Google app calls stopped for this month.", { stop });
    this.#stopped = { month, stop };
    return stop;
  }

  #paid(state: GoogleAppsState) {
    return {
      freeCalls: GOOGLE_APPS_FREE_CALLS,
      callsPerCredit: GOOGLE_APPS_CALLS_PER_CREDIT,
      paidCredits: state.paidCredits,
    };
  }

  #month(): string {
    return googleAppsMonth(this.#now());
  }

  #current(month: string): StoredGoogleAppsState {
    return this.#roll(this.#store.get(), month);
  }

  #roll(state: StoredGoogleAppsState, month: string): StoredGoogleAppsState {
    if (state.month === month) return state;
    return {
      month,
      calls: NO_GOOGLE_APP_CALLS,
      paidCredits: 0,
      limitCredits: state.limitCredits,
      receipt: null,
      receiptPaid: 0,
      defaultLimit: state.defaultLimit,
    };
  }
}

export function googleAppsCreditsClient(
  hostId: () => string | null,
  requestAsHost: <T>(
    hostId: string,
    path: string,
    init: RequestInit,
    decoder: (value: unknown) => T,
  ) => Effect.Effect<T, CentralAuthOperationError>,
): GoogleAppsCreditsClient {
  return {
    hostId,
    read: (id, month) =>
      requestAsHost(id, `${GOOGLE_APPS_CREDITS_PATH}?month=${month}`, { method: "GET" }, decodeGoogleAppsCredits),
    buy: (id, request) =>
      requestAsHost(
        id,
        GOOGLE_APPS_CREDITS_PATH,
        { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(request) },
        decodeGoogleAppsCredits,
      ).pipe(
        Effect.catch((error) =>
          authApiErrorCode(error.cause) === NOT_ENOUGH_CREDITS ? Effect.succeed(null) : Effect.fail(error),
        ),
      ),
  };
}

import { CREDIT_MEDIA_HOST_HEADER, CREDIT_MEDIA_HOST_TOKEN_HEADER } from "@openbot/contracts/credit-media";
import { creditsFromTenths } from "@openbot/contracts/credits";
import {
  GOOGLE_APPS_MODEL_ID,
  type GoogleAppsCredits,
  type GoogleAppsCreditsRequest,
  googleAppsJobPrefix,
  googleAppsMonth,
  isGoogleAppsMonth,
  parseGoogleAppsCreditsRequest,
} from "@openbot/contracts/google-apps-usage";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import { BillingError, type BillingOperationError, billingCall } from "./billing-errors";
import { CreditSpending } from "./credit-spending";
import { readJsonObject } from "./json-body";
import type { RemoteFailure } from "./remote-control-plane";

type Failure = BillingError | BillingOperationError;

const HOST_ID_LIMIT = 200;
const HOST_TOKEN_LIMIT = 512;
const REQUEST_BODY_LIMIT = 1024;

export const GOOGLE_APPS_PAID_SQL = `SELECT COALESCE(SUM(charged_tenths), 0) AS tenths FROM credit_holds
  WHERE job_id >= ?1 AND job_id < ?2 AND COALESCE(server_id, via_server_id) = ?3 AND status = 'charged'`;

interface GoogleAppsReceiptInput {
  hostId: string;
  month: string;
  paid: number;
  now: number;
}

export interface GoogleAppsCreditsOptions {
  database: D1Database;
  hosts?: D1Database;
  billing: D1Database;
  now: () => number;
  receipt: (input: GoogleAppsReceiptInput) => Effect.Effect<string, RemoteFailure>;
}

export interface GoogleAppsCreditsRoute {
  authenticateHost: (hostId: string, machineToken: string) => Effect.Effect<unknown, RemoteFailure>;
  credits: GoogleAppsCreditsService;
}

export function googleAppsJobRange(serverId: string, month: string): { from: string; to: string } {
  const from = googleAppsJobPrefix(serverId, month);
  const last = from.charCodeAt(from.length - 1);
  return { from, to: `${from.slice(0, -1)}${String.fromCharCode(last + 1)}` };
}

function googleAppsOpenMonths(now: number): readonly string[] {
  const today = new Date(now);
  const previous = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 0));
  return [googleAppsMonth(today), googleAppsMonth(previous)];
}

function requestInvalid(): BillingError {
  return new BillingError(400, "google_apps_request_invalid", sourceText("error.billing.googleAppsRequestInvalid"));
}

export class GoogleAppsCreditsService {
  readonly #billing: D1Database;
  readonly #spending: CreditSpending;
  readonly #now: () => number;
  readonly #receipt: GoogleAppsCreditsOptions["receipt"];

  constructor(options: GoogleAppsCreditsOptions) {
    this.#billing = options.billing;
    this.#now = options.now;
    this.#receipt = options.receipt;
    this.#spending = new CreditSpending(options);
  }

  #requireOpenMonth(month: string): Effect.Effect<void, BillingError> {
    if (googleAppsOpenMonths(this.#now()).includes(month)) return Effect.void;
    return Effect.fail(
      new BillingError(400, "google_apps_month_invalid", sourceText("error.billing.googleAppsMonthInvalid")),
    );
  }

  #paidCredits(serverId: string, month: string): Effect.Effect<number, Failure> {
    const range = googleAppsJobRange(serverId, month);
    return billingCall(() =>
      this.#billing.prepare(GOOGLE_APPS_PAID_SQL).bind(range.from, range.to, serverId).first<{ tenths: number }>(),
    ).pipe(Effect.map((row) => Math.floor(creditsFromTenths(row?.tenths ?? 0))));
  }

  #credits(serverId: string, month: string): Effect.Effect<GoogleAppsCredits, Failure> {
    return this.#paidCredits(serverId, month).pipe(
      Effect.flatMap((paidCredits) =>
        this.#receipt({ hostId: serverId, month, paid: paidCredits, now: this.#now() }).pipe(
          Effect.orElseSucceed(() => null),
          Effect.map((receipt) => ({ month, paidCredits, receipt })),
        ),
      ),
    );
  }

  readonly paid = Effect.fn("GoogleAppsCredits.paid")(function* (
    this: GoogleAppsCreditsService,
    serverId: string,
    month: string,
  ): Effect.fn.Return<GoogleAppsCredits, Failure> {
    yield* this.#requireOpenMonth(month);
    return yield* this.#credits(serverId, month);
  }).bind(this);

  readonly buy = Effect.fn("GoogleAppsCredits.buy")(function* (
    this: GoogleAppsCreditsService,
    serverId: string,
    request: GoogleAppsCreditsRequest,
  ): Effect.fn.Return<GoogleAppsCredits, Failure> {
    yield* this.#requireOpenMonth(request.month);
    const jobId = `${googleAppsJobPrefix(serverId, request.month)}${request.requestId}`;
    const held = yield* this.#spending.holdForServer(serverId, {
      jobId,
      actorUserId: null,
      modelId: GOOGLE_APPS_MODEL_ID,
      credits: request.credits,
    });
    const settled = held.status === "held" ? yield* this.#spending.settle(jobId, { outcome: "completed" }) : held;
    if (settled?.status !== "charged")
      return yield* new BillingError(
        409,
        "google_apps_block_released",
        sourceText("error.billing.googleAppsBlockReleased"),
      );
    return yield* this.#credits(serverId, request.month);
  }).bind(this);
}

const googleAppsHost = Effect.fn("GoogleAppsCredits.host")(function* (
  request: Request,
  authenticateHost: GoogleAppsCreditsRoute["authenticateHost"],
): Effect.fn.Return<string, BillingError | RemoteFailure> {
  const hostId = request.headers.get(CREDIT_MEDIA_HOST_HEADER);
  const machineToken = request.headers.get(CREDIT_MEDIA_HOST_TOKEN_HEADER);
  if (!hostId || !machineToken || hostId.length > HOST_ID_LIMIT || machineToken.length > HOST_TOKEN_LIMIT)
    return yield* new BillingError(401, "host_unauthorized", sourceText("error.billing.googleAppsHostRequired"));
  yield* authenticateHost(hostId, machineToken);
  return hostId;
});

export const readGoogleAppsCredits = Effect.fn("GoogleAppsCredits.read")(function* (
  request: Request,
  route: GoogleAppsCreditsRoute,
): Effect.fn.Return<GoogleAppsCredits, Failure | RemoteFailure> {
  const serverId = yield* googleAppsHost(request, route.authenticateHost);
  const month = new URL(request.url).searchParams.get("month");
  if (!isGoogleAppsMonth(month)) return yield* requestInvalid();
  return yield* route.credits.paid(serverId, month);
});

export const buyGoogleAppsCredits = Effect.fn("GoogleAppsCredits.buy")(function* (
  request: Request,
  route: GoogleAppsCreditsRoute,
): Effect.fn.Return<GoogleAppsCredits, Failure | RemoteFailure> {
  const serverId = yield* googleAppsHost(request, route.authenticateHost);
  const body = yield* readJsonObject(request, REQUEST_BODY_LIMIT).pipe(Effect.mapError(requestInvalid));
  const parsed = parseGoogleAppsCreditsRequest(body);
  if (!parsed) return yield* requestInvalid();
  return yield* route.credits.buy(serverId, parsed);
});

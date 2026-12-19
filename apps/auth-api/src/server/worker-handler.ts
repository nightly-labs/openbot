import { ACCOUNT_LIVE_BROWSER_PATH, ACCOUNT_LIVE_PATH, hostLiveHostId } from "@openbot/contracts/account-live";
import { Effect, Exit, Result } from "effect";
import { routeRequest as routeHostedSiteRequest } from "../../../site-router/src/index";
import { passkeyWalletHostResponse } from "../lib/near-sign-csp";
import { OPENBOT_SITE_URL } from "../lib/site-metadata";
import { checkAccessToken, isAccessToken } from "./access-tokens";
import { sendAccountActivitySnapshots } from "./account-activity";
import { createAccountAnalytics, createAccountEventDelivery } from "./account-analytics";
import { createAccountDeletion } from "./account-deletion-runtime";
import { withAccountLiveCredits } from "./account-live";
import { applyAppsHostChanges, appsD1, appsD1Main, tickAppsD1 } from "./apps-d1";
import {
  type AuthRetentionResult,
  pruneDeliveredHostAuthEvents,
  pruneExpiredAuthData,
  pruneExpiredRateLimits,
  pruneExpiredRemoteSessions,
} from "./auth-data-retention";
import { flushBillingCopyCounts } from "./billing-copy";
import { billingD1 } from "./billing-d1";
import { tickBillingD1 } from "./billing-d1-copy";
import { BillingSales } from "./billing-sales";
import { BillingService } from "./billing-service";
import { captureBillingSnapshot } from "./billing-snapshots";
import { canonicalHostRedirect, permanentTrailingSlashRedirect } from "./canonical-redirect";
import { syncCommunityMarketplace } from "./community-worker";
import { ContaboClient } from "./contabo-client";
import { refillContaboPool } from "./contabo-pool-refill";
import { CreditAudit } from "./credit-audit";
import { CreditBalanceSnapshots } from "./credit-balance-snapshots";
import { CreditGrants } from "./credit-grants";
import { CreditMediaService } from "./credit-media-service";
import { type CustomServerReadyEmailBindings, deliverCustomServerReadyEmails } from "./custom-server-ready-email";
import { D1AuthRepository } from "./d1-auth-repository";
import { withD1RequestSession } from "./d1-request-session";
import { runApiEffect } from "./effect-runtime";
import {
  HOST_D1_MOVED_TRIES,
  type HostD1ModeBindings,
  hostD1Main,
  hostD1Mode,
  hostD1Rows,
  hostD1WriteTruth,
  tickHostD1,
  withHostD1Truth,
} from "./host-d1";
import { retryPendingHostTruthSyncs, sweepPendingHostTruth } from "./host-truth";
import { createHostedBilling } from "./hosted-billing";
import { createHostedPoolAlert } from "./hosted-pool-alert";
import { readHostedPool } from "./hosted-pool-snapshot";
import type { HostedServerBindings } from "./hosted-server-service";
import { HostedSiteService } from "./hosted-site-service";
import { checkMailReputation } from "./mail-reputation-alert";
import { enforceMarketplaceIngress, MarketplaceRateLimitError } from "./marketplace-request-policy";
import { mediaGatewayFromBinding } from "./media-gateway";
import { flushMembershipTruthCounts } from "./membership-truth";
import { d1OverloadedRecently, observedD1 } from "./observed-d1";
import {
  deliverDueRemoteAuthEvents,
  deliverRolledBackHostEvents,
  notifyAccountProfileChanged,
  type RemoteAuthEventBindings,
  RemoteControlPlane,
  type RemoteFailure,
  remoteSessionEndPush,
  retryPendingHostStateInvalidations,
  withRequestAuthEventLeases,
} from "./remote-control-plane";
import { withRequestContinent } from "./request-continent";
import { SalesAnalyticsDelivery } from "./sales-analytics-delivery";
import {
  sessionTruth,
  sessionTruthPruneUsers,
  syncSessionTruthUsers,
  tickSessionTruthMinute,
  tickSessionTruthSweep,
} from "./session-truth";
import { checkSignalEntry, SIGNAL_ENTRY_CRON, type SignalEntryBindings } from "./signal-entry-failover";
import { flushSigninD1Counts, pruneSigninD1, type SigninD1Settings } from "./signin-d1";
import { flushTicketTruthCounts } from "./ticket-truth";
import { tokenOwnerReadsOn } from "./token-owner-reads";
import { withStrictTransportSecurity } from "./transport-security";
import type { WorkerBindings } from "./types";

type WorkerFetch = (
  request: Request,
  bindings: WorkerFetchBindings,
  context?: WorkerExecutionContext,
) => Response | Promise<Response>;
type AuthDataPruner = typeof pruneExpiredAuthData;
type RetentionLogger = (result: AuthRetentionResult) => void;
type WorkerExecutionContext = Pick<ExecutionContext, "waitUntil">;
type RemoteAuthEventDelivery = typeof deliverDueRemoteAuthEvents;
type WorkerFetchBindings = Pick<WorkerBindings, "MARKETPLACE_INGRESS_RATE_LIMITER"> &
  Partial<
    Pick<
      WorkerBindings,
      | "SITES"
      | "SITE_LOCAL_ORIGIN"
      | "DB"
      | "HOST_DB"
      | "OPENPANEL_CLIENT_ID"
      | "OPENPANEL_CLIENT_SECRET"
      | "SITE_REPORT_HASH_SECRET"
      | "CF_VERSION_METADATA"
      | "ACCOUNT_LIVE"
      | "HOST_STATE"
      | "HOST_LIVE_PUSH"
      | "HOST_DB"
      | "HOST_D1_MODE"
      | "HOST_D1_COMPARE_SAMPLE"
      | "TRUTH_ADD_BACK_CUTS"
    >
  >;

const OVERLOAD_RETRY_AFTER_MIN_SECONDS = 10;
const OVERLOAD_RETRY_AFTER_SPREAD_SECONDS = 20;
const MAX_RETRYABLE_REQUEST_BYTES = 256 * 1024;

function canCloneRequestBody(request: Request): boolean {
  if (request.body === null || request.bodyUsed) return false;
  if (request.headers.get("Upgrade") !== null) return false;
  const length = request.headers.get("Content-Length");
  if (length !== null) {
    const parsed = Number(length);
    return Number.isFinite(parsed) && parsed >= 0 && parsed <= MAX_RETRYABLE_REQUEST_BYTES;
  }
  const contentType = request.headers.get("Content-Type")?.toLowerCase() ?? "";
  return (
    contentType.startsWith("application/json") ||
    contentType.startsWith("application/x-www-form-urlencoded") ||
    contentType.startsWith("text/plain")
  );
}

function parseClonedRequest(value: unknown): Request | null {
  return value instanceof Request ? value : null;
}

function cloneRetryRequest(request: Request): Request | null {
  return parseClonedRequest(request.clone());
}

const expiredAccessTokenResponse = Effect.fn("Worker.expiredAccessTokenResponse")(function* (
  request: Request,
  secret: string | undefined,
) {
  const authorization = request.headers.get("Authorization");
  if (!secret || !authorization?.startsWith("Bearer ")) return null;
  const token = authorization.slice("Bearer ".length);
  if (!isAccessToken(token)) return null;
  const check = yield* checkAccessToken(secret, token, Date.now());
  if (check.status !== "expired") return null;
  return Response.json(
    { error: { code: "access_token_expired", message: "The access token has expired." } },
    { status: 401, headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } },
  );
});

function isAccountLiveRequest(request: Request): boolean {
  const { pathname } = new URL(request.url);
  return pathname === ACCOUNT_LIVE_PATH || pathname === ACCOUNT_LIVE_BROWSER_PATH;
}

function withOverloadRetryAfter(response: Response): Response {
  if (response.status !== 500 || response.headers.has("Retry-After") || !d1OverloadedRecently(Date.now())) {
    return response;
  }
  const delayed = new Response(response.body, response);
  delayed.headers.set(
    "Retry-After",
    String(OVERLOAD_RETRY_AFTER_MIN_SECONDS + Math.floor(Math.random() * (OVERLOAD_RETRY_AFTER_SPREAD_SECONDS + 1))),
  );
  return delayed;
}

export function createWorkerHandler(
  fetchHandler: WorkerFetch,
  prune: AuthDataPruner = pruneExpiredAuthData,
  log: RetentionLogger = logRetentionResult,
  deliverRemoteAuthEvents: RemoteAuthEventDelivery = deliverDueRemoteAuthEvents,
) {
  async function handleFetch(
    request: Request,
    workerBindings: WorkerFetchBindings,
    context: WorkerExecutionContext | undefined,
  ): Promise<Response> {
    const bindings = workerBindings.DB
      ? { ...workerBindings, DB: hostD1Main({ ...workerBindings, DB: observedD1(workerBindings.DB) }) }
      : workerBindings;
    const hostRedirect = canonicalHostRedirect(request) ?? passkeyWalletHostResponse(request, OPENBOT_SITE_URL);
    if (hostRedirect) return hostRedirect;
    if (isAccountLiveRequest(request)) {
      const { accountLiveResponse } = await import("./account-live-route");
      return withOverloadRetryAfter(await accountLiveResponse(request, bindings));
    }
    const liveHostId = hostLiveHostId(new URL(request.url).pathname);
    if (liveHostId !== null) {
      const { hostLiveResponse } = await import("./host-live-route");
      return withOverloadRetryAfter(await hostLiveResponse(request, liveHostId, bindings));
    }
    if (isMissingAssetRequest(request)) return missingAssetResponse();
    if (request.method === "GET" && new URL(request.url).pathname === "/billing/checkout-return") {
      return runApiEffect(checkoutReturnResponse(request, bindings));
    }
    const earlyResponse = await runApiEffect(
      Effect.gen(function* () {
        const localSiteResponse = yield* serveLocalHostedSite(request, bindings);
        if (localSiteResponse) return localSiteResponse;
        const expiredAccessToken = yield* expiredAccessTokenResponse(request, bindings.SITE_REPORT_HASH_SECRET);
        if (expiredAccessToken) return expiredAccessToken;
        yield* enforceMarketplaceIngress(request, bindings);
        return null;
      }).pipe(
        Effect.catchIf(
          (error) => error instanceof MarketplaceRateLimitError,
          (error) =>
            Effect.succeed(
              Response.json(
                { error: { code: error.code, message: error.message } },
                {
                  status: error.status,
                  headers: {
                    "Cache-Control": "no-store",
                    "Retry-After": String(error.retryAfterSeconds),
                    "X-Content-Type-Options": "nosniff",
                  },
                },
              ),
            ),
        ),
      ),
    );
    if (earlyResponse) return earlyResponse;
    const response = Promise.resolve(fetchHandler(request, bindings, context)).then((result) =>
      withOverloadRetryAfter(permanentTrailingSlashRedirect(request, result)),
    );
    if (context && isEmailSignInStart(request)) {
      context.waitUntil(
        response.then(
          () => undefined,
          () => undefined,
        ),
      );
    }
    return response;
  }

  return {
    async fetch(request: Request, workerBindings: WorkerFetchBindings, context?: WorkerExecutionContext) {
      const runAttempt = (attemptRequest: Request) =>
        withRequestContinent(attemptRequest, () =>
          withRequestAuthEventLeases(() =>
            withD1RequestSession(
              attemptRequest,
              workerBindings.DB,
              () => handleFetch(attemptRequest, workerBindings, context),
              workerBindings.HOST_DB,
            ),
          ),
        );
      const mode = hostD1Mode(workerBindings);
      if (
        !workerBindings.HOST_DB ||
        (mode !== "read" && mode !== "write") ||
        new URL(request.url).pathname === "/health/live"
      ) {
        return withStrictTransportSecurity(await runAttempt(request));
      }
      let currentRequest = request;
      let nextClone: Request | null = null;
      return withStrictTransportSecurity(
        await withHostD1Truth(
          workerBindings,
          (attempt) => {
            const hasBody = currentRequest.body !== null;
            nextClone =
              hasBody && attempt < HOST_D1_MOVED_TRIES && canCloneRequestBody(currentRequest)
                ? cloneRetryRequest(currentRequest)
                : null;
            return runAttempt(currentRequest);
          },
          {
            canRetry: () =>
              currentRequest.headers.get("Upgrade")?.toLowerCase() !== "websocket" &&
              (currentRequest.body === null || nextClone !== null),
            onRetry: (response) => {
              void response?.body?.cancel().catch(() => undefined);
              if (nextClone) {
                currentRequest = nextClone;
                nextClone = null;
              }
            },
          },
        ).finally(() => {
          void nextClone?.body?.cancel().catch(() => undefined);
          nextClone = null;
        }),
      );
    },
    async scheduled(
      controller: Pick<ScheduledController, "scheduledTime"> & Partial<Pick<ScheduledController, "cron">>,
      workerBindings: RemoteAuthEventBindings &
        CustomServerReadyEmailBindings &
        Partial<
          Pick<
            WorkerBindings,
            | "SITES"
            | HostedServerTickBindingKey
            | SessionTruthBindingKey
            | "BILLING_DB"
            | "BILLING_D1_MODE"
            | "BILLING_D1_BACKFILL_ROWS"
            | "APPS_DB"
            | "APPS_D1_MODE"
            | "APPS_D1_BACKFILL_ROWS"
            | "SKILLS"
            | "APPS_D1_REPLICA_READS"
            | "CATALOG_CACHE"
            | "GITHUB_APP_CLIENT_ID"
            | "GITHUB_APP_PRIVATE_KEY"
            | "COMMUNITY_MARKETPLACE_ENABLED"
            | "AUTH_EXPOSE_DEVELOPMENT_CODE"
            | "HOST_DB"
            | "HOST_D1_MODE"
            | "HOST_D1_BACKFILL_ROWS"
            | "TRUTH_ADD_BACK_CUTS"
            | "CF_VERSION_METADATA"
            | "AVATARS"
          > &
            SignalEntryBindings
        > &
        SigninD1Settings,
    ) {
      const bindings = { ...workerBindings, DB: observedD1(workerBindings.DB) };
      const runTruthTask = <A, E>(work: () => Effect.Effect<A, E>): Promise<Exit.Exit<A, E>> =>
        withHostD1Truth(bindings, () => runApiEffect(Effect.exit(work()))).catch((error) => Exit.die(error));
      if (controller.cron === SIGNAL_ENTRY_CRON) {
        const runHostCopy = async () => {
          const copy = await runApiEffect(Effect.exit(tickHostD1(bindings, controller.scheduledTime)));
          const host = bindings.HOST_DB;
          if (!host || Exit.isFailure(copy) || !copy.value?.afterRollback) return;
          const result = await runTruthTask(() =>
            deliverRolledBackHostEvents(bindings, host, controller.scheduledTime),
          );
          if (Exit.isFailure(result)) console.warn("Host event delivery after rollback failed.");
        };
        const [, , delivery] = await Promise.all([
          runSignalEntryCheck(bindings),
          runApiEffect(Effect.exit(retryPendingHostStateInvalidations(bindings, controller.scheduledTime))),
          runTruthTask(() =>
            deliverRemoteAuthEvents(bindings, controller.scheduledTime, undefined, hostD1WriteTruth(bindings)),
          ),
          runApiEffect(Effect.exit(tickBillingD1(bindings, controller.scheduledTime))),
          runApiEffect(flushSigninD1Counts(bindings, controller.scheduledTime)),
          runTruthTask(() => applyAppsHostChanges(bindings, hostD1WriteTruth(bindings))).then(() =>
            runApiEffect(Effect.exit(tickAppsD1(bindings, controller.scheduledTime))),
          ),
          runHostCopy(),
          runApiEffect(
            tickSessionTruthMinute(bindings, controller.scheduledTime).pipe(
              Effect.andThen(tickSessionTruthSweep(bindings, controller.scheduledTime)),
            ),
          ),
          runTruthTask(() =>
            retryPendingHostTruthSyncs(bindings, controller.scheduledTime).pipe(
              Effect.andThen(sweepPendingHostTruth(bindings, controller.scheduledTime)),
              Effect.andThen(flushTicketTruthCounts(bindings, controller.scheduledTime)),
              Effect.andThen(flushMembershipTruthCounts(bindings, controller.scheduledTime)),
              Effect.andThen(flushBillingCopyCounts(bindings, controller.scheduledTime)),
            ),
          ),
        ]);
        await Promise.all([
          runApiEffect(delivery),
          runApiEffect(syncCommunityMarketplace(bindings)),
          withHostD1Truth(bindings, () => {
            const { analytics, flush } = tickAnalytics(bindings);
            return runApiEffect(
              deliverCustomServerReadyEmails(bindings, analytics, controller.scheduledTime).pipe(
                Effect.catch(() => Effect.sync(() => console.warn("Custom server email check failed."))),
                Effect.ensuring(flush),
              ),
            );
          }).catch(() => console.warn("Custom server email check failed.")),
        ]);
        return;
      }
      const now = controller.scheduledTime;
      const hostingThenRetention = Effect.gen(function* () {
        const hostingResult = bindings.BOAT_API_KEY ? yield* tickHostedServers(bindings, now) : null;
        if (hostingResult && Object.values(hostingResult).some(Boolean)) {
          console.info("Hosted server check completed.", hostingResult);
        }
        yield* pruneExpiredRateLimits(bindings.DB, now).pipe(
          Effect.catch(() => Effect.sync(() => console.warn("Rate limit retention failed."))),
        );
        yield* pruneSigninD1(bindings, now, pruneExpiredRateLimits).pipe(
          Effect.catch(() => Effect.sync(() => console.warn("Sign-in D1 retention failed."))),
        );
        if (isAuthRetentionRun(now)) {
          const hostTruth = hostD1WriteTruth(bindings);
          const result = yield* prune(
            bindings.DB,
            now,
            sessionTruthPruneUsers(bindings) ? (userIds) => syncSessionTruthUsers(bindings, userIds) : null,
            billingD1(bindings),
            hostD1Rows(bindings),
          );
          if (hostTruth) {
            result.remoteAuthEvents += yield* pruneDeliveredHostAuthEvents(hostTruth, now).pipe(
              Effect.catch(() =>
                Effect.sync(() => {
                  console.warn("Host auth event retention failed.");
                  return 0;
                }),
              ),
            );
          }
          return result;
        }
        yield* pruneExpiredRemoteSessions(hostD1Rows(bindings), now).pipe(
          Effect.catch(() => Effect.sync(() => console.warn("Remote session retention failed."))),
        );
        return null;
      });
      const sitesBucket = bindings.SITES;
      const runPlainTask = <A, E>(effect: Effect.Effect<A, E>) => runApiEffect(Effect.exit(effect));
      const [
        retentionExit,
        sitesExit,
        salesExit,
        poolExit,
        contaboExit,
        referralExit,
        holdsExit,
        grantsExit,
        snapshotsExit,
        activityExit,
        deletionExit,
        mailReputationExit,
      ] = await Promise.all([
        runTruthTask(() => hostingThenRetention),
        sitesBucket
          ? runTruthTask(() =>
              new HostedSiteService(
                appsD1(bindings),
                sitesBucket,
                Date.now,
                undefined,
                undefined,
                false,
                appsD1Main(bindings),
                hostD1Rows(bindings),
              ).cleanup(now),
            )
          : Promise.resolve(Exit.succeed(null)),
        runPlainTask(tickSalesAnalytics(bindings, now)),
        runTruthTask(() => tickHostedPool(bindings, now)),
        runTruthTask(() => tickContaboPool(bindings, now)),
        runPlainTask(tickReferralCredit(bindings)),
        runTruthTask(() => tickCreditHolds(bindings, now)),
        runTruthTask(() => tickCreditGrants(bindings, now)),
        runPlainTask(tickCreditBalanceSnapshots(bindings, now)),
        runPlainTask(tickAccountActivity(bindings, now)),
        runTruthTask(() => tickAccountDeletion(bindings, now)),
        runPlainTask(tickMailReputation(bindings, now)),
      ]);
      const [retention, sites] = await runApiEffect(
        Effect.all([
          retentionExit,
          sitesExit,
          salesExit,
          poolExit,
          contaboExit,
          referralExit,
          holdsExit,
          grantsExit,
          snapshotsExit,
          activityExit,
          deletionExit,
          mailReputationExit,
        ]),
      );
      if (retention) log(retention);
      if (sites) console.info("Hosted site cleanup completed.", sites);
    },
  } satisfies ExportedHandler<WorkerBindings>;
}

type SessionTruthBindingKey =
  | "SESSION_TRUTH_MODE"
  | "SESSION_TRUTH_SOURCE"
  | "SESSION_TRUTH_COMPARE_SAMPLE"
  | "SESSION_TRUTH_SWEEP_USERS"
  | "TRUTH_COUNTERS"
  | "TRUTH_COUNTER_SINK";

async function runSignalEntryCheck(bindings: Partial<SignalEntryBindings>): Promise<void> {
  const result = await Effect.runPromise(
    Effect.result(checkSignalEntry(bindings, { fetch: (input, init) => fetch(input, init) })),
  );
  if (Result.isFailure(result)) {
    console.error("Signal entry check failed.", { operation: result.failure.operation, status: result.failure.status });
    return;
  }
  const check = result.success;
  if (check.status === "moved") console.warn("Signal entry moved.", check);
  else if (check.status === "kept" || check.status === "unknown") console.warn("Signal entry not changed.", check);
}

type SalesBindings = Pick<WorkerBindings, "DB"> &
  Partial<
    Pick<
      WorkerBindings,
      "STRIPE_SECRET_KEY" | "OPENPANEL_CLIENT_ID" | "OPENPANEL_CLIENT_SECRET" | "HOSTED_POOL_ALERT_WEBHOOK_URL"
    >
  >;

const tickSalesAnalytics = Effect.fn("SalesAnalytics.tick")(function* (bindings: SalesBindings, now: number) {
  if (!bindings.OPENPANEL_CLIENT_ID?.trim() || !bindings.OPENPANEL_CLIENT_SECRET?.trim()) return;
  const options = {
    database: bindings.DB,
    clientId: bindings.OPENPANEL_CLIENT_ID,
    clientSecret: bindings.OPENPANEL_CLIENT_SECRET,
    fetch: (input: string, init: RequestInit) => fetch(input, init),
  };
  const saleAlert = createHostedPoolAlert(bindings.HOSTED_POOL_ALERT_WEBHOOK_URL, options.fetch);
  const payments = yield* Effect.exit(new BillingSales({ ...options, saleAlert }).processPending());
  const snapshot = yield* Effect.exit(captureBillingSnapshot(bindings, now));
  const result = yield* new SalesAnalyticsDelivery(options).drain();
  console.info("Sales analytics delivery completed.", result);
  yield* payments;
  yield* snapshot;
});

const tickReferralCredit = Effect.fn("ReferralCredit.tick")(function* (bindings: SalesBindings) {
  const secretKey = bindings.STRIPE_SECRET_KEY?.trim();
  if (!secretKey) return;
  const billing = new BillingService({
    database: bindings.DB,
    billing: billingD1(bindings),
    secretKey,
    webhookSecret: null,
    fetch: (input, init) => fetch(input, init),
  });
  yield* billing.releaseReferralCredit();
});

type AnalyticsBindings = Pick<
  WorkerBindings,
  "DB" | "BILLING_DB" | "OPENPANEL_CLIENT_ID" | "OPENPANEL_CLIENT_SECRET" | "ACCOUNT_LIVE" | "TRUTH_ADD_BACK_CUTS"
>;

function tickAnalytics(bindings: AnalyticsBindings) {
  const sends: Effect.Effect<void>[] = [];
  const schedule = (send: Effect.Effect<void>) => {
    sends.push(send);
  };
  const tracked = createAccountAnalytics({
    clientId: bindings.OPENPANEL_CLIENT_ID,
    clientSecret: bindings.OPENPANEL_CLIENT_SECRET,
    fetch: (input, init) => fetch(input, init),
    schedule,
    database: bindings.DB,
  });
  const analytics = withAccountLiveCredits(tracked, bindings, schedule);
  return { analytics, flush: Effect.suspend(() => Effect.all(sends, { concurrency: "unbounded", discard: true })) };
}

const tickCreditHolds = Effect.fn("CreditHolds.tick")(function* (
  bindings: AnalyticsBindings & HostD1ModeBindings & { MEDIA_GATEWAY?: Fetcher | undefined },
  now: number,
) {
  const { analytics, flush } = tickAnalytics(bindings);
  const result = yield* new CreditMediaService({
    database: bindings.DB,
    hosts: hostD1Rows(bindings),
    billing: billingD1(bindings),
    gateway: mediaGatewayFromBinding(bindings.MEDIA_GATEWAY),
    now: () => now,
    analytics,
  })
    .sweep()
    .pipe(Effect.ensuring(flush));
  const auditPruned = yield* new CreditAudit(bindings.DB, billingD1(bindings), () => now).prune();
  if (Object.values(result).some(Boolean) || auditPruned > 0)
    console.info("Credit hold sweep completed.", { ...result, auditPruned });
});

const tickCreditGrants = Effect.fn("CreditGrants.tick")(function* (
  bindings: AnalyticsBindings & HostD1ModeBindings & Pick<WorkerBindings, "TOKEN_OWNER_READS">,
  now: number,
) {
  const { analytics, flush } = tickAnalytics(bindings);
  const result = yield* new CreditGrants({
    database: bindings.DB,
    hosts: hostD1Rows(bindings),
    billing: billingD1(bindings),
    now: () => now,
    analytics,
    replicaOwnerReads: tokenOwnerReadsOn(bindings),
  })
    .sweep()
    .pipe(Effect.ensuring(flush));
  if (Object.values(result).some(Boolean)) console.info("Credit grant sweep completed.", result);
});

const tickCreditBalanceSnapshots = Effect.fn("CreditBalanceSnapshots.tick")(function* (
  bindings: Pick<WorkerBindings, "DB">,
  now: number,
) {
  const folded = yield* new CreditBalanceSnapshots(billingD1(bindings), () => now).fold();
  if (folded > 0) console.info("Credit balance snapshot completed.", { folded });
});

const tickAccountActivity = Effect.fn("AccountActivity.tick")(function* (bindings: AnalyticsBindings, now: number) {
  const deliver = createAccountEventDelivery({
    clientId: bindings.OPENPANEL_CLIENT_ID,
    clientSecret: bindings.OPENPANEL_CLIENT_SECRET,
    fetch: (input, init) => fetch(input, init),
  });
  yield* sendAccountActivitySnapshots(bindings.DB, deliver, now);
});

const tickHostedPool = Effect.fn("HostedPool.tick")(function* (
  bindings: SalesBindings & HostD1ModeBindings,
  now: number,
) {
  if (!bindings.OPENPANEL_CLIENT_ID?.trim() || !bindings.OPENPANEL_CLIENT_SECRET?.trim()) return;
  const groups = yield* readHostedPool({ database: bindings.DB, hosts: hostD1Rows(bindings) }, now);
  if (groups.length === 0) return;
  const { analytics, flush } = tickAnalytics(bindings);
  for (const group of groups) analytics.track(null, { name: "hosted_pool_snapshot", group });
  yield* flush;
});

type ContaboPoolBindings = Pick<WorkerBindings, "DB"> &
  HostD1ModeBindings &
  Partial<
    Pick<
      WorkerBindings,
      | "CONTABO_CLIENT_ID"
      | "CONTABO_CLIENT_SECRET"
      | "CONTABO_API_USER"
      | "CONTABO_API_PASSWORD"
      | "CONTABO_POOL_AUTH_API_URL"
      | "HOSTED_POOL_ALERT_WEBHOOK_URL"
    >
  >;

const tickContaboPool = Effect.fn("ContaboPool.tick")(function* (bindings: ContaboPoolBindings, now: number) {
  const clientId = bindings.CONTABO_CLIENT_ID?.trim();
  const clientSecret = bindings.CONTABO_CLIENT_SECRET?.trim();
  const user = bindings.CONTABO_API_USER?.trim();
  const password = bindings.CONTABO_API_PASSWORD;
  const authApiUrl = bindings.CONTABO_POOL_AUTH_API_URL?.trim();
  if (!clientId || !clientSecret || !user || !password || !authApiUrl) return;
  const send = (input: string, init: RequestInit) => fetch(input, init);
  const alert = createHostedPoolAlert(bindings.HOSTED_POOL_ALERT_WEBHOOK_URL, send);
  const result = yield* refillContaboPool({
    database: hostD1Rows(bindings),
    contabo: new ContaboClient({ clientId, clientSecret, user, password }, send),
    alert,
    authApiUrl,
    now,
  }).pipe(
    Effect.catch((error) =>
      Effect.gen(function* () {
        console.error("Contabo pool refill failed.", { error: error._tag, message: error.message });
        if (alert && new Date(now).getUTCMinutes() < 5) {
          yield* alert(`🔴 **Pool** Contabo refill failed · ${error._tag} · ${error.message}`);
        }
        return null;
      }),
    ),
  );
  if (result && (result.adopted || result.ordered || result.prepared || result.failed || result.dead.length > 0)) {
    console.info("Contabo pool refill completed.", result);
  }
});

const checkoutReturnResponse = Effect.fn("BillingSales.returnResponse")(function* (
  request: Request,
  bindings: Partial<SalesBindings>,
) {
  const url = new URL(request.url);
  const token = url.searchParams.get("token");
  let destination = "/billing/return?kind=plan";
  if (token && bindings.DB && bindings.OPENPANEL_CLIENT_ID && bindings.OPENPANEL_CLIENT_SECRET) {
    const sales = new BillingSales({
      database: bindings.DB,
      clientId: bindings.OPENPANEL_CLIENT_ID,
      clientSecret: bindings.OPENPANEL_CLIENT_SECRET,
      fetch: (input, init) => fetch(input, init),
    });
    destination =
      (yield* sales.returned(token).pipe(
        Effect.catch(() =>
          Effect.sync(() => {
            console.warn("Checkout return analytics failed.");
            return null;
          }),
        ),
      )) ?? destination;
  }
  const location = new URL(destination, url.origin);
  location.searchParams.set("cancelled", "1");
  return new Response(null, {
    status: 303,
    headers: {
      Location: location.href,
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer",
    },
  });
});

type HostedServerTickBindingKey =
  | Exclude<keyof HostedServerBindings, "DB">
  | "REMOTE_TICKET_PRIVATE_JWK"
  | "REMOTE_TICKET_PUBLIC_JWKS"
  | "REMOTE_TICKET_KEY_ID"
  | "STRIPE_SECRET_KEY"
  | "STRIPE_WEBHOOK_SECRET"
  | "OPENPANEL_CLIENT_ID"
  | "OPENPANEL_CLIENT_SECRET";

function tickHostedServers(
  bindings: RemoteAuthEventBindings & Partial<Pick<WorkerBindings, HostedServerTickBindingKey>>,
  now: number,
) {
  const authEvents: Effect.Effect<void, RemoteFailure>[] = [];
  const remote = new RemoteControlPlane(bindings, {
    schedule: (delivery) => {
      authEvents.push(delivery);
    },
  });
  const sends: Effect.Effect<void>[] = [];
  return Effect.gen(function* () {
    const result = yield* createHostedBilling(bindings, {
      removeHost: (ownerUserId, hostId) => remote.deleteHost(ownerUserId, hostId),
      planChanged: (hostId) => remote.planChanged(hostId),
      licenseChanged: (userId) => remote.licenseChanged(userId),
      schedule: (send) => sends.push(send),
    }).hosting.tick(now);
    return result;
  }).pipe(
    Effect.ensuring(
      Effect.suspend(() =>
        Effect.all(
          [
            ...sends,
            Effect.forEach(
              authEvents,
              (delivery) =>
                delivery.pipe(
                  Effect.catch(() => Effect.sync(() => console.warn("Remote auth event delivery failed."))),
                ),
              { discard: true },
            ),
          ],
          { concurrency: "unbounded", discard: true },
        ),
      ),
    ),
    Effect.catch(() =>
      Effect.sync(() => {
        console.warn("Hosted server check failed.");
        return null;
      }),
    ),
  );
}

function tickAccountDeletion(
  bindings: RemoteAuthEventBindings &
    Partial<Pick<WorkerBindings, HostedServerTickBindingKey | SessionTruthBindingKey | "AVATARS">>,
  now: number,
) {
  const scheduled: Effect.Effect<void, unknown>[] = [];
  const later = (work: Effect.Effect<void, unknown>) => {
    scheduled.push(work);
  };
  let remote: RemoteControlPlane | null = null;
  const deletion = createAccountDeletion({
    database: bindings.DB,
    hosts: hostD1Rows(bindings),
    repository: new D1AuthRepository(bindings.DB, {
      sessionTruth: sessionTruth(bindings, later),
      remoteSessionEnds: remoteSessionEndPush(bindings, later),
      hostTruth: hostD1WriteTruth(bindings),
    }),
    remote: () => {
      remote ??= new RemoteControlPlane(bindings, { schedule: later });
      return remote;
    },
    avatars: bindings.AVATARS ?? null,
    profileChanged: (userId) => notifyAccountProfileChanged(bindings, userId, later),
  });
  return deletion.tick(now).pipe(
    Effect.tap((result) =>
      Effect.sync(() => {
        if (Object.values(result).some(Boolean)) console.info("Account deletion check completed.", result);
      }),
    ),
    Effect.ensuring(
      Effect.suspend(() =>
        Effect.forEach(
          scheduled,
          (work) =>
            work.pipe(Effect.catch(() => Effect.sync(() => console.warn("Account deletion follow-up failed.")))),
          { discard: true },
        ),
      ),
    ),
    Effect.catch(() =>
      Effect.sync(() => {
        console.warn("Account deletion check failed.");
        return null;
      }),
    ),
  );
}

function serveLocalHostedSite(
  request: Request,
  bindings: Partial<Pick<WorkerBindings, "SITES" | "SITE_LOCAL_ORIGIN">>,
) {
  if (!bindings.SITES || !bindings.SITE_LOCAL_ORIGIN) return Effect.succeed(null);
  const requestUrl = new URL(request.url);
  const configuredOrigin = new URL(bindings.SITE_LOCAL_ORIGIN);
  const suffix = `.${configuredOrigin.hostname}`;
  if (
    requestUrl.protocol !== configuredOrigin.protocol ||
    requestUrl.port !== configuredOrigin.port ||
    !requestUrl.hostname.endsWith(suffix)
  ) {
    return Effect.succeed(null);
  }
  const label = requestUrl.hostname.slice(0, -suffix.length);
  if (!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/u.test(label)) return Effect.succeed(null);
  const hostedUrl = new URL(requestUrl);
  hostedUrl.protocol = "https:";
  hostedUrl.hostname = `${label}.openbot.site`;
  hostedUrl.port = "";
  return routeHostedSiteRequest(
    new Request(hostedUrl, request),
    { SITES: bindings.SITES, SITE_SERVE_ENABLED: "true", ACCOUNT_ORIGIN: configuredOrigin.origin },
    Date.now(),
  );
}

function isMissingAssetRequest(request: Request): boolean {
  return (
    (request.method === "GET" || request.method === "HEAD") && new URL(request.url).pathname.startsWith("/assets/")
  );
}

function missingAssetResponse(): Response {
  return new Response(null, {
    status: 404,
    headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" },
  });
}

function isEmailSignInStart(request: Request): boolean {
  return (
    request.method === "POST" &&
    ["/v1/auth/email/start", "/api/browser/email/start"].includes(new URL(request.url).pathname)
  );
}

const AUTH_RETENTION_MINUTE = 35;
const MAIL_REPUTATION_MINUTE = 5;

const tickMailReputation = Effect.fn("MailReputation.tick")(function* (
  bindings: Pick<WorkerBindings, "DB"> & Partial<Pick<WorkerBindings, "HOSTED_POOL_ALERT_WEBHOOK_URL">>,
  now: number,
) {
  if (new Date(now).getUTCMinutes() !== MAIL_REPUTATION_MINUTE) return;
  const alert = createHostedPoolAlert(bindings.HOSTED_POOL_ALERT_WEBHOOK_URL, (input, init) => fetch(input, init));
  yield* checkMailReputation(bindings.DB, alert, now).pipe(
    Effect.catch(() => Effect.sync(() => console.warn("Mail reputation check failed."))),
  );
});

function isAuthRetentionRun(scheduledTime: number): boolean {
  return new Date(scheduledTime).getUTCMinutes() === AUTH_RETENTION_MINUTE;
}

function logRetentionResult(result: AuthRetentionResult): void {
  console.info("Auth data retention completed.", result);
}

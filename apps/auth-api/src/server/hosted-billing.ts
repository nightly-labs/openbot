import { Effect } from "effect";
import { createAccountAnalytics } from "./account-analytics";
import { withAccountLiveCredits } from "./account-live";
import { billingWalletCopy } from "./billing-copy";
import { billingD1, billingD1Reads } from "./billing-d1";
import { BillingOss } from "./billing-oss";
import { creditPurchaseAlertText, purchaseAlertText } from "./billing-purchase";
import { BillingSales } from "./billing-sales";
import { BillingService } from "./billing-service";
import { vatAlertText } from "./billing-tax";
import {
  createLicenseEmailDelivery,
  createWelcomeEmailDelivery,
  type EmailDeliveryBindings,
  type EmailDeliveryError,
} from "./email-delivery";
import type { LicenseEmailInput } from "./email-templates";
import { hostD1Mode, hostD1Rows, hostD1WriteTruth } from "./host-d1";
import { createHostedPoolAlert } from "./hosted-pool-alert";
import {
  type HostedServerBindings,
  HostedServerService,
  type HostedServerServiceOptions,
} from "./hosted-server-service";
import { parseLicenseTrialEnd } from "./license-service";
import type { RemoteFailure } from "./remote-control-plane";
import { serverWalletCache } from "./server-wallet-cache";
import { sessionTruth } from "./session-truth";
import type { SmtpFailure } from "./smtp-email-delivery";
import type { WorkerBindings } from "./types";
import { ViesClient } from "./vies-client";

const CUSTOM_SERVER_OPERATOR_ROLE_ID = "885535120361140275";

export type HostedBillingBindings = HostedServerBindings &
  EmailDeliveryBindings &
  Partial<
    Pick<
      WorkerBindings,
      | "STRIPE_SECRET_KEY"
      | "STRIPE_WEBHOOK_SECRET"
      | "VIES_REQUESTER_VAT_ID"
      | "LICENSE_TRIAL_END"
      | "BILLING_COUNTRY_REQUIRED"
      | "OPENPANEL_CLIENT_ID"
      | "OPENPANEL_CLIENT_SECRET"
      | "ACCOUNT_LIVE"
      | "BILLING_OBJECT_MODE"
      | "BILLING_OBJECT_COMPARE_SAMPLE"
      | "TRUTH_COUNTERS"
      | "TRUTH_COUNTER_SINK"
      | "SESSION_TRUTH_MODE"
      | "SESSION_TRUTH_SOURCE"
      | "SESSION_TRUTH_COMPARE_SAMPLE"
      | "SESSION_TRUTH_SWEEP_USERS"
      | "SERVER_WALLET_CACHE"
      | "HOST_DB"
      | "HOST_D1_MODE"
    >
  >;

export function createHostedBilling(
  bindings: HostedBillingBindings,
  options: Pick<HostedServerServiceOptions, "removeHost" | "developerKey" | "flushSessionRevocations"> & {
    planChanged: (hostId: string) => Effect.Effect<void, RemoteFailure>;
    licenseChanged: (userId: string) => Effect.Effect<void, RemoteFailure>;
    schedule: (work: Effect.Effect<void>) => void;
    fetch?: (input: string, init: RequestInit) => Promise<Response>;
    now?: () => number;
  },
): { billing: BillingService | null; hosting: HostedServerService } {
  const send = options.fetch ?? ((input, init) => fetch(input, init));
  const operatorAlert = createHostedPoolAlert(bindings.HOSTED_POOL_ALERT_WEBHOOK_URL, send);
  const analytics = withAccountLiveCredits(
    createAccountAnalytics({
      clientId: bindings.OPENPANEL_CLIENT_ID,
      clientSecret: bindings.OPENPANEL_CLIENT_SECRET,
      fetch: send,
      schedule: options.schedule,
      database: bindings.DB,
    }),
    bindings,
    options.schedule,
  );
  const hostTruth = hostD1WriteTruth(bindings);
  const hostMode = hostD1Mode(bindings);
  const secretKey = bindings.STRIPE_SECRET_KEY?.trim();
  const sales =
    bindings.OPENPANEL_CLIENT_ID?.trim() && bindings.OPENPANEL_CLIENT_SECRET?.trim()
      ? new BillingSales({
          database: bindings.DB,
          clientId: bindings.OPENPANEL_CLIENT_ID,
          clientSecret: bindings.OPENPANEL_CLIENT_SECRET,
          fetch: send,
        })
      : undefined;
  const billing = secretKey
    ? new BillingService({
        database: bindings.DB,
        hosts: hostD1Rows(bindings),
        hostTruth,
        checkHostFence: hostMode === "read" || hostMode === "write",
        billing: billingD1(bindings),
        billingReads: billingD1Reads(bindings),
        walletCopy: billingWalletCopy(bindings, options.schedule),
        serverWallets: serverWalletCache(bindings),
        secretKey,
        webhookSecret: bindings.STRIPE_WEBHOOK_SECRET?.trim() || null,
        licenseTrialEnd: parseLicenseTrialEnd(bindings.LICENSE_TRIAL_END),
        countryRequired: bindings.BILLING_COUNTRY_REQUIRED?.trim() === "true",
        fetch: send,
        analytics,
        ...(options.now ? { now: options.now } : {}),
        ...(sales ? { sales } : {}),
        onFirstPlanStarted: (start) =>
          options.schedule(
            sendBillingEmail("welcome email", () => createWelcomeEmailDelivery(bindings, analytics), start),
          ),
        onLicenseEmail: (message) =>
          options.schedule(
            sendBillingEmail(
              `license email ${message.kind}`,
              () => createLicenseEmailDelivery(bindings, analytics),
              message,
            ),
          ),
        vies: new ViesClient(send, bindings.VIES_REQUESTER_VAT_ID?.trim() || null),
        oss: new BillingOss({
          database: bindings.DB,
          fetch: send,
          alert: (text) => {
            if (operatorAlert) options.schedule(operatorAlert(vatAlertText(text)));
          },
        }),
        ...(operatorAlert
          ? {
              onPurchase: (purchase) => {
                const needsSetup =
                  purchase.product === "server" && purchase.custom && purchase.event === "started" && !purchase.trial;
                options.schedule(
                  operatorAlert(purchaseAlertText(purchase), needsSetup ? CUSTOM_SERVER_OPERATOR_ROLE_ID : undefined),
                );
              },
              onCreditPurchase: (purchase) => options.schedule(operatorAlert(creditPurchaseAlertText(purchase))),
              onVatMismatch: (text) => options.schedule(operatorAlert(vatAlertText(text))),
            }
          : {}),
        onSubscriptionSynced: (sync) =>
          hosting.onSubscriptionSynced(sync).pipe(Effect.andThen(() => options.planChanged(sync.serverId))),
        onServerRefunded: (refund) => hosting.deleteForRefund(refund),
        onCustomServerChanged: options.planChanged,
        onLicenseChanged: options.licenseChanged,
      })
    : null;
  const hosting = new HostedServerService(bindings, {
    removeHost: options.removeHost,
    developerKey: options.developerKey ?? null,
    hostTruth,
    billing,
    analytics,
    schedule: options.schedule,
    sessionTruth: sessionTruth(bindings, options.schedule),
    ...(options.flushSessionRevocations ? { flushSessionRevocations: options.flushSessionRevocations } : {}),
    ...(options.fetch ? { fetch: options.fetch } : {}),
  });
  return { billing, hosting };
}

function sendBillingEmail<Message>(
  name: "welcome email" | `license email ${LicenseEmailInput["kind"]}`,
  createDelivery: () => { send(message: Message): Effect.Effect<void, EmailDeliveryError | SmtpFailure> } | null,
  message: Message,
): Effect.Effect<void> {
  return Effect.try({
    try: createDelivery,
    catch: () => ({ message: "smtp_config_incomplete" }),
  }).pipe(
    Effect.flatMap((delivery) =>
      delivery
        ? delivery.send(message).pipe(Effect.andThen(Effect.sync(() => console.log(`billing: ${name} sent`))))
        : Effect.sync(() => console.log(`billing: ${name} not sent: SMTP is not set`)),
    ),
    Effect.catch((error) => Effect.sync(() => console.warn(`billing: ${name} failed`, error.message))),
  );
}

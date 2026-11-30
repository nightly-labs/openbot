import type { BillingCurrency, BillingInterval, BillingPlanId } from "@openbot/contracts/billing";
import { isOneOf } from "@openbot/contracts/runtime-values";
import type { BillingProduct, PlanChangeDirection, PlanEndReason } from "./account-analytics";

export const BILLING_HISTORY_EVENT = "billing_history";

export const BILLING_HISTORY_PAYMENT_ACTIONS = [
  "payment_succeeded",
  "payment_failed",
  "payment_refunded",
  "refund_failed",
  "payment_disputed",
  "dispute_lost",
] as const;
export type BillingHistoryPaymentAction = (typeof BILLING_HISTORY_PAYMENT_ACTIONS)[number];

export const BILLING_HISTORY_LIFECYCLE_ACTIONS = [
  "plan_started",
  "plan_changed",
  "cancel_scheduled",
  "cancel_withdrawn",
  "plan_ended",
] as const;
export type BillingHistoryLifecycleAction = (typeof BILLING_HISTORY_LIFECYCLE_ACTIONS)[number];

export const BILLING_HISTORY_ACTIONS = [
  ...BILLING_HISTORY_PAYMENT_ACTIONS,
  ...BILLING_HISTORY_LIFECYCLE_ACTIONS,
  "state",
] as const;
export type BillingHistoryAction = (typeof BILLING_HISTORY_ACTIONS)[number];

export const BILLING_HISTORY_SOURCES = ["live", "backfill"] as const;
export type BillingHistorySource = (typeof BILLING_HISTORY_SOURCES)[number];

export const STRIPE_SUBSCRIPTION_ID_PATTERN = /^sub_[A-Za-z0-9]{1,124}$/u;
export const STRIPE_INVOICE_ID_PATTERN = /^in_[A-Za-z0-9]{1,124}$/u;
export const STRIPE_TRANSACTION_ID_PATTERN = /^(?:in|re|pyr|dp|du)_[A-Za-z0-9]{1,124}$/u;
export const PERIOD_END_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/u;

export interface BillingHistoryUsd {
  amountUsd: number;
  fxRate: number;
  fxDate: string;
}

export interface BillingHistoryEntry {
  eventKey: string;
  action: BillingHistoryAction;
  source: BillingHistorySource;
  product: BillingProduct;
  subscriptionId?: string | null;
  invoiceId?: string | null;
  transactionId?: string | null;
  plan?: BillingPlanId | null;
  users?: number | null;
  interval?: BillingInterval | null;
  currency?: BillingCurrency | null;
  amount?: number | null;
  usd?: BillingHistoryUsd | null;
  status?: string | null;
  periodEnd?: number | null;
  cancelAtPeriodEnd?: boolean | null;
  paymentKind?: "first_purchase" | "renewal" | "adjustment" | null;
  endReason?: PlanEndReason | null;
  direction?: PlanChangeDirection | null;
  reactivated?: boolean | null;
  failureReason?: string | null;
}

export function billingHistorySourceKey(eventKey: string): string {
  return `history:${eventKey}`;
}

export function lifecycleHistoryKey(
  subscriptionId: string,
  action: BillingHistoryLifecycleAction,
  changedAt: number,
): string {
  return `sub:${subscriptionId}:${action}:${changedAt}`;
}

export function stateHistoryKey(subscriptionId: string, runDate: string): string {
  return `state:${subscriptionId}:${runDate}`;
}

export function isBillingHistoryPaymentAction(value: unknown): value is BillingHistoryPaymentAction {
  return isOneOf(BILLING_HISTORY_PAYMENT_ACTIONS, value);
}

export function isBillingHistoryLifecycleAction(value: unknown): value is BillingHistoryLifecycleAction {
  return isOneOf(BILLING_HISTORY_LIFECYCLE_ACTIONS, value);
}

export function paymentTransactionId(
  action: BillingHistoryPaymentAction,
  sourceKey: string,
  invoiceId: string | null,
): string | null {
  if (action === "payment_succeeded" || action === "payment_failed") return stripeInvoiceId(invoiceId);
  const objectId = /^(?:refund|dispute):([^:]+):/u.exec(sourceKey)?.[1] ?? null;
  return objectId && STRIPE_TRANSACTION_ID_PATTERN.test(objectId) ? objectId : null;
}

export function stripeInvoiceId(value: string | null | undefined): string | null {
  return value && STRIPE_INVOICE_ID_PATTERN.test(value) ? value : null;
}

export function stripeSubscriptionId(value: string | null | undefined): string | null {
  return value && STRIPE_SUBSCRIPTION_ID_PATTERN.test(value) ? value : null;
}

export function billingHistoryProperties(entry: BillingHistoryEntry): Record<string, string | number> {
  const subscriptionId = stripeSubscriptionId(entry.subscriptionId);
  const invoiceId = stripeInvoiceId(entry.invoiceId);
  const transactionId =
    entry.transactionId && STRIPE_TRANSACTION_ID_PATTERN.test(entry.transactionId) ? entry.transactionId : null;
  const periodEnd =
    entry.periodEnd !== null && entry.periodEnd !== undefined && Number.isSafeInteger(entry.periodEnd)
      ? new Date(entry.periodEnd).toISOString()
      : null;
  return {
    event_key: entry.eventKey,
    action: entry.action,
    product: entry.product,
    ...(subscriptionId ? { subscription_id: subscriptionId } : {}),
    ...(invoiceId ? { invoice_id: invoiceId } : {}),
    ...(transactionId ? { transaction_id: transactionId } : {}),
    ...(entry.product === "server" && entry.plan ? { plan: entry.plan } : {}),
    ...(entry.product === "license" && entry.users ? { users: entry.users } : {}),
    ...(entry.interval ? { interval: entry.interval } : {}),
    ...(entry.currency ? { currency: entry.currency } : {}),
    ...(entry.amount !== null && entry.amount !== undefined ? { amount: entry.amount } : {}),
    ...(entry.usd && entry.usd.amountUsd > 0
      ? { amount_usd: entry.usd.amountUsd, fx_rate: entry.usd.fxRate, fx_date: entry.usd.fxDate }
      : {}),
    ...(entry.status ? { status: entry.status } : {}),
    ...(periodEnd && PERIOD_END_PATTERN.test(periodEnd) ? { period_end: periodEnd } : {}),
    ...(entry.cancelAtPeriodEnd === true || entry.cancelAtPeriodEnd === false
      ? { cancel_at_period_end: String(entry.cancelAtPeriodEnd) }
      : {}),
    ...(entry.paymentKind ? { payment_kind: entry.paymentKind } : {}),
    ...(entry.endReason ? { end_reason: entry.endReason } : {}),
    ...(entry.direction ? { direction: entry.direction } : {}),
    ...(entry.reactivated === true || entry.reactivated === false ? { reactivated: String(entry.reactivated) } : {}),
    ...(entry.failureReason ? { failure_reason: entry.failureReason } : {}),
    source: entry.source,
  };
}

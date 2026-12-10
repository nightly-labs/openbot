import { spawn } from "node:child_process";
import { appendFile, mkdir, readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { BILLING_CURRENCIES, BILLING_INTERVALS, BILLING_PLAN_IDS } from "@openbot/contracts/billing";
import { LICENSE_TIERS, licensePeriodAmount } from "@openbot/contracts/license";
import { type DynamicRecord, isDynamicRecord, isNumber, isOneOf, isString } from "@openbot/contracts/runtime-values";
import { isAnalyticsLicenseUsers } from "../src/server/account-analytics";
import {
  BILLING_HISTORY_EVENT,
  BILLING_HISTORY_PAYMENT_ACTIONS,
  type BillingHistoryEntry,
  type BillingHistoryUsd,
  billingHistoryProperties,
  isBillingHistoryPaymentAction,
  paymentTransactionId,
  stateHistoryKey,
  stripeSubscriptionId,
} from "../src/server/billing-history";
import { salesAnalyticsTrackPayload, validateEvent } from "../src/server/sales-analytics-delivery";

const AUTH_API_ROOT = resolve(import.meta.dirname, "..");
const REPOSITORY_ROOT = resolve(AUTH_API_ROOT, "..", "..");
const WRANGLER = join(REPOSITORY_ROOT, "node_modules", ".bin", "wrangler");
const STATE_DIRECTORY = join(REPOSITORY_ROOT, ".openbot-build", "billing-history-backfill");
const OPENPANEL_API_URL = process.env.OPENPANEL_API_URL?.trim() || "https://analytics.openbot.run/api";
const PAGE_SIZE = 500;
const MAX_RETRIES = 5;
const INITIAL_RETRY_DELAY_MS = 500;
const REQUEST_TIMEOUT_MS = 10_000;

type Target = "local" | "test" | "production";

interface Options {
  target: Target;
  persistTo: string | null;
  apply: boolean;
}

interface Candidate {
  kind: "payment" | "state";
  profileId: string;
  timestamp: number;
  entry: BillingHistoryEntry;
}

interface Summary {
  target: Target;
  apply: boolean;
  payments: Record<string, number>;
  paymentsWithSubscription: number;
  paymentsWithUsd: number;
  states: Record<string, number>;
  skipped: Record<string, number>;
  alreadySent: number;
  sent: number;
}

function usage(): never {
  process.stdout.write(
    [
      "Usage: bun apps/auth-api/scripts/billing-history-backfill.ts [target] [--apply]",
      "Sends one billing_history event with source=backfill for each payment fact that has no live",
      "billing_history event, and one state event for each server plan and license subscription.",
      "Targets: --local [--persist-to <dir>] (default), --test, --production",
      "Without --apply, the script only reads and prints counts. --apply needs --production,",
      "OPENPANEL_CLIENT_ID and OPENPANEL_CLIENT_SECRET.",
      "",
    ].join("\n"),
  );
  process.exit(1);
}

function readOptions(args: string[]): Options {
  const options: Options = { target: "local", persistTo: null, apply: false };
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index] ?? "";
    if (arg === "--local") options.target = "local";
    else if (arg === "--test") options.target = "test";
    else if (arg === "--production") options.target = "production";
    else if (arg === "--apply") options.apply = true;
    else if (arg === "--persist-to") {
      const next = args[index + 1];
      options.persistTo = next ? resolve(next) : usage();
      index += 1;
    } else usage();
  }
  if (options.persistTo !== null && options.target !== "local") usage();
  if (options.apply && options.target !== "production") usage();
  return options;
}

function wranglerArgs(options: Options): string[] {
  const database = options.target === "test" ? "openbot-auth-test" : "openbot-auth";
  const mode = options.target === "local" ? ["--local"] : ["--remote"];
  const environment = options.target === "test" ? ["--env", "test"] : [];
  const persist = options.persistTo ? ["--persist-to", options.persistTo] : [];
  return ["d1", "execute", database, ...mode, ...environment, ...persist];
}

function runWrangler(args: string[]): Promise<string> {
  return new Promise((resolvePromise, reject) => {
    const child = spawn(WRANGLER, args, { cwd: AUTH_API_ROOT, stdio: ["ignore", "pipe", "inherit"] });
    let output = "";
    child.stdout.on("data", (chunk: Buffer) => {
      output += chunk.toString("utf8");
    });
    child.once("error", reject);
    child.once("exit", (code) =>
      code === 0 ? resolvePromise(output) : reject(new Error(`wrangler failed with exit code ${code ?? "unknown"}.`)),
    );
  });
}

async function query(options: Options, statement: string): Promise<DynamicRecord[]> {
  const output = await runWrangler([...wranglerArgs(options), "--json", "--command", statement]);
  const parsed = JSON.parse(output.slice(output.indexOf("[")));
  const first = Array.isArray(parsed) ? parsed[0] : null;
  if (!isDynamicRecord(first) || !Array.isArray(first.results)) throw new Error("wrangler returned no results.");
  return first.results.filter(isDynamicRecord);
}

function sql(value: string): string {
  return `'${value.replaceAll("'", "''")}'`;
}

async function pages(options: Options, statement: (after: string) => string, key: string): Promise<DynamicRecord[]> {
  const rows: DynamicRecord[] = [];
  let after = "";
  for (;;) {
    const page = await query(options, statement(after));
    rows.push(...page);
    const last = page.at(-1)?.[key];
    if (page.length < PAGE_SIZE || !isString(last)) return rows;
    after = last;
  }
}

const PAYMENT_TYPES_SQL = BILLING_HISTORY_PAYMENT_ACTIONS.map(sql).join(", ");

function paymentStatement(after: string): string {
  return `SELECT f.source_key, f.fact_type, f.invoice_id, f.user_id, f.event_timestamp, f.attributes_json,
      CASE
        WHEN json_extract(f.attributes_json, '$.subscriptionId') IS NOT NULL
          THEN json_extract(f.attributes_json, '$.subscriptionId')
        WHEN COALESCE(json_extract(f.attributes_json, '$.product'), 'server') = 'license'
          THEN (SELECT CASE WHEN COUNT(*) = 1 THEN MIN(l.stripe_subscription_id) END
                  FROM licenses l WHERE l.user_id = f.user_id)
        ELSE (SELECT CASE WHEN COUNT(*) = 1 THEN MIN(s.stripe_subscription_id) END
                FROM billing_subscriptions s
               WHERE s.user_id = f.user_id AND (f.server_id IS NULL OR s.server_id = f.server_id))
      END AS subscription_id,
      (SELECT properties_json FROM billing_analytics_events r WHERE r.source_key = 'revenue:' || f.source_key)
        AS revenue_json,
      (SELECT properties_json FROM billing_analytics_events b WHERE b.source_key = 'billing:' || f.source_key)
        AS action_json,
      EXISTS (SELECT 1 FROM billing_sales_facts c WHERE c.source_key = replace(f.source_key, ':failed', ':succeeded'))
        AS refund_counted
    FROM billing_sales_facts f
   WHERE f.fact_type IN (${PAYMENT_TYPES_SQL})
     AND COALESCE(json_extract(f.attributes_json, '$.product'), 'server') <> 'credits'
     AND f.delivery_enqueued_at IS NOT NULL
     AND f.user_id IS NOT NULL
     AND NOT EXISTS (SELECT 1 FROM billing_analytics_events h WHERE h.source_key = 'history:' || f.source_key)
     AND f.source_key > ${sql(after)}
   ORDER BY f.source_key
   LIMIT ${PAGE_SIZE}`;
}

function serverStatement(after: string): string {
  return `SELECT stripe_subscription_id, user_id, plan, interval, currency, amount, status, current_period_end,
                 cancel_at_period_end, updated_at
            FROM billing_subscriptions
           WHERE stripe_subscription_id > ${sql(after)}
           ORDER BY stripe_subscription_id
           LIMIT ${PAGE_SIZE}`;
}

function licenseStatement(after: string): string {
  return `SELECT stripe_subscription_id, user_id, users, currency, status, current_period_end, cancel_at_period_end,
                 tier, billing_interval, bundle, updated_at
            FROM licenses
           WHERE stripe_subscription_id > ${sql(after)}
           ORDER BY stripe_subscription_id
           LIMIT ${PAGE_SIZE}`;
}

function parseJson(value: unknown): DynamicRecord | null {
  if (!isString(value)) return null;
  try {
    const parsed = JSON.parse(value);
    return isDynamicRecord(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function sentUsd(value: unknown): BillingHistoryUsd | null {
  const properties = parseJson(value);
  if (!properties) return null;
  const { amount_usd: amountUsd, fx_rate: fxRate, fx_date: fxDate } = properties;
  if (!isNumber(amountUsd) || !isNumber(fxRate) || !isString(fxDate) || amountUsd <= 0) return null;
  return { amountUsd, fxRate, fxDate };
}

function count(record: Record<string, number>, key: string): void {
  record[key] = (record[key] ?? 0) + 1;
}

function paymentCandidate(row: DynamicRecord, summary: Summary): Candidate | null {
  const action = row.fact_type;
  const sourceKey = row.source_key;
  const profileId = row.user_id;
  const timestamp = row.event_timestamp;
  if (!isBillingHistoryPaymentAction(action) || !isString(sourceKey) || !isString(profileId) || !isNumber(timestamp)) {
    count(summary.skipped, "invalid_fact");
    return null;
  }
  if (action === "refund_failed" && row.refund_counted !== 1) {
    count(summary.skipped, "refund_failed_not_counted");
    return null;
  }
  const attributes = parseJson(row.attributes_json) ?? {};
  const product = attributes.product === "license" ? "license" : "server";
  const invoiceId = isString(row.invoice_id) ? row.invoice_id : null;
  const subscriptionId = stripeSubscriptionId(isString(row.subscription_id) ? row.subscription_id : null);
  const usd =
    action === "payment_succeeded"
      ? sentUsd(row.revenue_json)
      : action === "payment_failed"
        ? null
        : sentUsd(row.action_json);
  const live = isString(attributes.subscriptionId);
  return {
    kind: "payment",
    profileId,
    timestamp,
    entry: {
      eventKey: sourceKey,
      action,
      source: "backfill",
      product,
      subscriptionId,
      invoiceId,
      transactionId: paymentTransactionId(action, sourceKey, invoiceId),
      plan: isOneOf(BILLING_PLAN_IDS, attributes.plan) ? attributes.plan : null,
      users: isAnalyticsLicenseUsers(attributes.users) ? attributes.users : null,
      interval: isOneOf(BILLING_INTERVALS, attributes.interval) ? attributes.interval : null,
      currency: isOneOf(BILLING_CURRENCIES, attributes.currency) ? attributes.currency : null,
      amount: isNumber(attributes.amount) ? attributes.amount : null,
      usd,
      status: live && isString(attributes.status) ? attributes.status : null,
      periodEnd: live && isNumber(attributes.periodEnd) ? attributes.periodEnd : null,
      cancelAtPeriodEnd:
        live && typeof attributes.cancelAtPeriodEnd === "boolean" ? attributes.cancelAtPeriodEnd : null,
      paymentKind:
        action !== "payment_succeeded"
          ? null
          : attributes.paymentKind === "first_purchase" || attributes.paymentKind === "renewal"
            ? attributes.paymentKind
            : "adjustment",
      failureReason:
        action === "payment_failed" && isString(attributes.failureReason) ? attributes.failureReason : null,
    },
  };
}

function stateCandidate(
  row: DynamicRecord,
  product: "server" | "license",
  runDate: string,
  summary: Summary,
): Candidate | null {
  const subscriptionId = stripeSubscriptionId(isString(row.stripe_subscription_id) ? row.stripe_subscription_id : null);
  const profileId = row.user_id;
  const timestamp = row.updated_at;
  if (!subscriptionId || !isString(profileId) || !isNumber(timestamp)) {
    count(summary.skipped, `invalid_${product}_state`);
    return null;
  }
  const currency = isOneOf(BILLING_CURRENCIES, row.currency) ? row.currency : null;
  const users = isNumber(row.users) ? row.users : null;
  const interval =
    product === "server"
      ? isOneOf(BILLING_INTERVALS, row.interval)
        ? row.interval
        : null
      : isOneOf(BILLING_INTERVALS, row.billing_interval)
        ? row.billing_interval
        : "month";
  const licenseAmount =
    product === "license" && currency && users !== null && Number.isSafeInteger(users) && users > 0
      ? licensePeriodAmount(
          {
            tier: isOneOf(LICENSE_TIERS, row.tier) ? row.tier : "team",
            interval: interval ?? "month",
            bundle: row.bundle === 1,
          },
          users,
          currency,
        )
      : null;
  return {
    kind: "state",
    profileId,
    timestamp,
    entry: {
      eventKey: stateHistoryKey(subscriptionId, runDate),
      action: "state",
      source: "backfill",
      product,
      subscriptionId,
      plan: product === "server" && isOneOf(BILLING_PLAN_IDS, row.plan) ? row.plan : null,
      users: product === "license" && isAnalyticsLicenseUsers(users) ? users : null,
      interval,
      currency,
      amount: product === "server" ? (isNumber(row.amount) ? row.amount : null) : licenseAmount,
      status: isString(row.status) ? row.status : null,
      periodEnd: isNumber(row.current_period_end) ? row.current_period_end : null,
      cancelAtPeriodEnd: row.cancel_at_period_end === 1,
    },
  };
}

async function readSentKeys(file: string): Promise<Set<string>> {
  try {
    return new Set((await readFile(file, "utf8")).split("\n").filter(Boolean));
  } catch {
    return new Set();
  }
}

function sleep(milliseconds: number): Promise<void> {
  return new Promise((resolvePromise) => setTimeout(resolvePromise, milliseconds));
}

async function send(body: string, clientId: string, clientSecret: string): Promise<void> {
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt += 1) {
    let response: Response;
    try {
      response = await fetch(`${OPENPANEL_API_URL}/track`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "openpanel-client-id": clientId,
          "openpanel-client-secret": clientSecret,
          "openpanel-sdk-name": "openbot-backfill",
        },
        body,
        redirect: "error",
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch {
      if (attempt === MAX_RETRIES) throw new Error("OpenPanel request failed after retries.");
      await sleep(INITIAL_RETRY_DELAY_MS * 2 ** attempt);
      continue;
    }
    if (response.ok) return;
    if ((response.status !== 429 && response.status < 500) || attempt === MAX_RETRIES)
      throw new Error(`OpenPanel refused an event with HTTP ${response.status}.`);
    await sleep(INITIAL_RETRY_DELAY_MS * 2 ** attempt);
  }
}

async function main(): Promise<void> {
  const options = readOptions(process.argv.slice(2));
  const clientId = process.env.OPENPANEL_CLIENT_ID?.trim();
  const clientSecret = process.env.OPENPANEL_CLIENT_SECRET?.trim();
  if (options.apply && (!clientId || !clientSecret)) {
    process.stderr.write("OPENPANEL_CLIENT_ID and OPENPANEL_CLIENT_SECRET are required with --apply.\n");
    process.exit(1);
  }
  const runDate = new Date().toISOString().slice(0, 10);
  const summary: Summary = {
    target: options.target,
    apply: options.apply,
    payments: {},
    paymentsWithSubscription: 0,
    paymentsWithUsd: 0,
    states: {},
    skipped: {},
    alreadySent: 0,
    sent: 0,
  };
  const [payments, servers, licenses] = [
    await pages(options, paymentStatement, "source_key"),
    await pages(options, serverStatement, "stripe_subscription_id"),
    await pages(options, licenseStatement, "stripe_subscription_id"),
  ];
  const candidates = [
    ...payments.map((row) => paymentCandidate(row, summary)),
    ...servers.map((row) => stateCandidate(row, "server", runDate, summary)),
    ...licenses.map((row) => stateCandidate(row, "license", runDate, summary)),
  ].filter((candidate): candidate is Candidate => candidate !== null);

  const prepared: { eventKey: string; body: string }[] = [];
  for (const candidate of candidates) {
    const properties = billingHistoryProperties(candidate.entry);
    let validated: ReturnType<typeof validateEvent>;
    try {
      validated = validateEvent(
        `history:${candidate.entry.eventKey}`,
        candidate.profileId,
        BILLING_HISTORY_EVENT,
        properties,
        candidate.timestamp,
      );
    } catch {
      count(summary.skipped, `invalid_${candidate.entry.action}`);
      continue;
    }
    if (candidate.kind === "payment") {
      count(summary.payments, candidate.entry.action);
      if (properties.subscription_id !== undefined) summary.paymentsWithSubscription += 1;
      if (properties.amount_usd !== undefined) summary.paymentsWithUsd += 1;
    } else count(summary.states, candidate.entry.product);
    prepared.push({
      eventKey: candidate.entry.eventKey,
      body: JSON.stringify({
        type: "track",
        payload: salesAnalyticsTrackPayload(
          validated.name,
          candidate.profileId,
          validated.properties,
          candidate.timestamp,
        ),
      }),
    });
  }

  if (options.apply && clientId && clientSecret) {
    await mkdir(STATE_DIRECTORY, { recursive: true });
    const stateFile = join(STATE_DIRECTORY, `${options.target}.sent`);
    const sentKeys = await readSentKeys(stateFile);
    for (const event of prepared) {
      if (sentKeys.has(event.eventKey)) {
        summary.alreadySent += 1;
        continue;
      }
      await send(event.body, clientId, clientSecret);
      await appendFile(stateFile, `${event.eventKey}\n`);
      summary.sent += 1;
    }
  }
  process.stdout.write(`${JSON.stringify(summary, null, 2)}\n`);
  if (!options.apply) process.stdout.write("Dry run only. Run again with --production --apply to send.\n");
}

await main();

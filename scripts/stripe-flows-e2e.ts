import { spawnSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import {
  BILLING_BASE_CURRENCIES,
  BILLING_CURRENCIES,
  BILLING_PLAN_IDS,
  type BillingCurrency,
  type BillingPlanChangeRequest,
  type BillingPlanId,
  type BillingPortalRequest,
  type BillingStorageRequest,
  LEGACY_MEMBER_LIMITS,
  memberLimitForPlan,
  parseBillingLookupKey,
  storageTierGb,
  storageTierOf,
} from "@openbot/contracts/billing";
import { type BillingDetailsRequest, VAT_TAX_RATE } from "@openbot/contracts/billing-details";
import {
  CREDIT_METADATA,
  CREDIT_METADATA_KIND,
  type CreditCheckoutRequest,
  creditLookupKey,
  creditStops,
} from "@openbot/contracts/credits";
import { DEFAULT_TEAM_MEMBER_LIMIT } from "@openbot/contracts/input-limits";
import {
  LICENSE_INCLUDED_USERS,
  LICENSE_LOOKUP_KEYS,
  LICENSE_MAX_USERS,
  LICENSE_METADATA,
  LICENSE_METADATA_KIND,
  LICENSE_PLANS,
  type LicenseCheckoutRequest,
  type LicenseOrder,
  type LicensePlan,
  type LicensePlanRequest,
  type LicenseRenewalRequest,
  type LicenseUsersRequest,
  licenseIncludedUsers,
  licenseLookupKey,
  licenseMonthlyAmount,
  licensePeriodAmount,
  licensePlanPrice,
  ORDER_METADATA,
} from "@openbot/contracts/license";
import { referralShare } from "@openbot/contracts/referral";
import { type Browser, chromium } from "playwright-core";
import { z } from "zod";
import { readLocalRuntimeVars } from "../apps/auth-api/src/server/runtime-env";
import { EARLY_START_METADATA, STRIPE_API_VERSION, VAT_METADATA } from "../apps/auth-api/src/server/stripe-client";
import { developmentChildEnvironment, loadSharedDevelopmentEnvironment } from "./development-environment";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const REPORT = join(ROOT, ".openbot-build", "stripe-flows-e2e.json");
const SCENARIOS = [
  "renewal",
  "failed-renewal",
  "cancel-at-period-end",
  "plan-change",
  "plan-change-self-serve",
  "storage-tier",
  "renew",
  "delete",
  "foreign",
  "customer-deleted",
  "refund",
  "dispute",
  "portal",
  "welcome",
  "boat",
  "license-buy",
  "license-checkout",
  "license-double-checkout",
  "license-users",
  "license-count",
  "license-renewal",
  "license-failed-renewal",
  "license-trial-failed",
  "license-currency",
  "license-isolation",
  "license-limit",
  "license-prices",
  "license-starter",
  "license-bundle-align",
  "order-bundle",
  "license-team-year",
  "license-upgrade",
  "license-legacy-request",
  "license-member-limits",
  "license-self-hosted-limit",
  "license-trial",
  "order-trial",
  "promotion-link",
  "vat",
  "credits",
  "invite",
] as const;
type Scenario = (typeof SCENARIOS)[number];
const DAY = 86_400;
const STARTER_MONTH: LicensePlan = { tier: "starter", interval: "month", bundle: false };
const STARTER_BUNDLE_MONTH: LicensePlan = { tier: "starter", interval: "month", bundle: true };
const TEAM_MONTH: LicensePlan = { tier: "team", interval: "month", bundle: false };
const TEAM_BUNDLE_MONTH: LicensePlan = { tier: "team", interval: "month", bundle: true };
const TEAM_YEAR: LicensePlan = { tier: "team", interval: "year", bundle: false };
const WELCOME_EMAIL_CLAIM_PREFIX = "openbot_welcome_email:";
const LICENSE_EMAIL_CLAIM_PREFIXES = {
  welcome: "openbot_license_email:",
  payment_failed: "openbot_license_payment_failed:",
  ended: "openbot_license_ended:",
} as const;
type LicenseEmailKind = keyof typeof LICENSE_EMAIL_CLAIM_PREFIXES;

const stepSchema = z.object({
  scenario: z.enum(SCENARIOS),
  step: z.string(),
  result: z.enum(["pass", "fail"]),
  evidence: z.unknown(),
});
type Step = z.infer<typeof stepSchema>;
const steps: Step[] = [];

const idSchema = z.object({ id: z.string() });
const clockSchema = z.object({ id: z.string(), status: z.string(), frozen_time: z.number() });
const subscriptionSchema = z.object({
  id: z.string(),
  status: z.string(),
  latest_invoice: z.string().nullable(),
  cancel_at_period_end: z.boolean(),
  cancel_at: z.number().nullable(),
  schedule: z.string().nullable().optional(),
  items: z.object({ data: z.array(z.object({ id: z.string() })) }),
});
const invoiceListSchema = z.object({
  data: z.array(
    z.object({ id: z.string(), billing_reason: z.string().nullable(), status: z.string(), amount_paid: z.number() }),
  ),
});
const checkoutSessionSchema = z.object({ status: z.string().nullable(), customer: z.string().nullable() });
const scheduleSchema = z.object({
  id: z.string(),
  phases: z.array(z.object({ start_date: z.number(), end_date: z.number() })),
});

const rowSchema = z.object({
  server_id: z.string(),
  size: z.string(),
  plan: z.string().nullable(),
  billing_interval: z.string().nullable(),
  currency: z.string().nullable(),
  desired_state: z.string(),
  observed_state: z.string(),
  observed_error: z.string().nullable(),
  provider_sandbox_id: z.string().nullable(),
  checkout_session_id: z.string().nullable(),
  last_active_at: z.number().nullable(),
  deleted_at: z.number().nullable(),
});
type Row = z.infer<typeof rowSchema>;

const createdSchema = z.object({ server: z.object({ serverId: z.string() }), checkoutUrl: z.string().nullable() });
const checkoutSchema = z.object({ checkoutUrl: z.string().nullable() });
const serverListSchema = z.object({
  servers: z.array(z.object({ serverId: z.string(), name: z.string(), state: z.string() })),
});
const sandboxIdSchema = z.object({ provider_sandbox_id: z.string() });
const planSchema = z.object({
  subscriptionId: z.string(),
  plan: z.string(),
  status: z.string(),
  currentPeriodEnd: z.number().nullable(),
  cancelAtPeriodEnd: z.boolean(),
});
type Plan = z.infer<typeof planSchema>;
const billingSchema = z.object({ servers: z.array(planSchema) });
const storagePlanSchema = planSchema.extend({
  amount: z.number().nullable(),
  storageGb: z.number().optional(),
  storageUpgrades: z
    .array(z.object({ tier: z.number(), storageGb: z.number(), amount: z.number().nullable() }))
    .optional(),
});
type StoragePlan = z.infer<typeof storagePlanSchema>;
const storageBillingSchema = z.object({ servers: z.array(storagePlanSchema) });
const storageRowSchema = z.object({ storage_tier: z.number() });
const planChangeBillingSchema = z.object({
  servers: z.array(
    planSchema.extend({
      amount: z.number().nullable(),
      planOptions: z.array(z.object({ plan: z.string(), amount: z.number().nullable() })).optional(),
      scheduledPlan: z.string().optional(),
    }),
  ),
});
const planChangePreviewSchema = z.object({
  kind: z.enum(["upgrade", "downgrade", "keep"]),
  plan: z.string(),
  amountDue: z.number().optional(),
  charge: z.number().optional(),
  credit: z.number().optional(),
  nextAmount: z.number().nullable(),
  periodEnd: z.number().nullable(),
  prorationDate: z.number().optional(),
});
const portalConfigurationSchema = z.object({
  data: z.array(z.object({ features: z.object({ subscription_update: z.object({ enabled: z.boolean() }) }) })),
});
const errorSchema = z.object({ error: z.object({ code: z.string() }) });
const hostSchema = z.object({
  claim_redeemed_at: z.number().nullable(),
  host_name: z.string().nullable(),
  published: z.number(),
});
const commandSchema = z.object({ exitCode: z.number().nullable().optional(), stdout: z.string().optional() });
const sandboxSchema = z.object({ sandbox: z.object({ state: z.string(), type: z.string().optional() }) });
const portalSchema = z.object({ url: z.string() });
const invoicePaymentsSchema = z.object({
  data: z.array(z.object({ payment: z.object({ payment_intent: z.string().nullable().optional() }) })),
});
const refundSchema = z.object({ id: z.string(), status: z.string() });
const disputeListSchema = z.object({ data: z.array(z.object({ id: z.string(), status: z.string() })) });
const eventListSchema = z.object({
  data: z.array(
    z.object({
      id: z.string(),
      data: z.object({ object: z.object({ id: z.string(), status: z.string().optional() }) }),
    }),
  ),
});
const factSchema = z.object({ source_key: z.string(), fact_type: z.string(), attributes_json: z.string() });
const licenseStateSchema = z.object({
  available: z.boolean(),
  currency: z.string().nullable(),
  license: z
    .object({
      subscriptionId: z.string(),
      users: z.number(),
      currency: z.string(),
      amount: z.number(),
      tier: z.string().optional(),
      interval: z.string().optional(),
      bundle: z.boolean().optional(),
      status: z.string(),
      currentPeriodEnd: z.number().nullable(),
      cancelAtPeriodEnd: z.boolean(),
    })
    .nullable(),
  used: z.number(),
  users: z.array(
    z.object({ name: z.string().nullable(), email: z.string(), servers: z.array(z.string()), owner: z.boolean() }),
  ),
  coveredBy: z.array(z.object({ ownerName: z.string().nullable(), ownerEmail: z.string() })),
  bundle: z.boolean().optional(),
  trialEnd: z.number().optional(),
});
type LicenseView = z.infer<typeof licenseStateSchema>;
const licenseCheckoutSchema = z.object({ url: z.string() });
const tierSchema = z.object({
  up_to: z.number().nullable(),
  flat_amount: z.number().nullable(),
  unit_amount: z.number().nullable(),
});
const licensePriceSchema = z.object({
  id: z.string(),
  active: z.boolean(),
  lookup_key: z.string().nullable(),
  currency: z.string(),
  unit_amount: z.number().nullable(),
  tiers_mode: z.string().nullable(),
  tiers: z.array(tierSchema).optional(),
  recurring: z.object({ interval: z.string() }).nullable(),
  metadata: z.record(z.string(), z.string()),
  currency_options: z
    .record(
      z.string(),
      z.object({ unit_amount: z.number().nullable().optional(), tiers: z.array(tierSchema).optional() }),
    )
    .optional(),
});
type LicensePriceView = z.infer<typeof licensePriceSchema>;
const checkoutLinesSchema = z.object({
  status: z.string().nullable(),
  currency: z.string().nullable(),
  amount_total: z.number().nullable(),
  metadata: z.record(z.string(), z.string()).nullable(),
  automatic_tax: z.object({ enabled: z.boolean() }),
  billing_address_collection: z.string().nullable().optional(),
  amount_subtotal: z.number().nullable(),
  total_details: z.object({ amount_tax: z.number() }).nullable(),
  line_items: z.object({
    data: z.array(
      z.object({
        quantity: z.number().nullable(),
        price: z.object({
          id: z.string(),
          lookup_key: z.string().nullable(),
          tax_behavior: z.string().nullable(),
        }),
      }),
    ),
  }),
});
const promotionSessionSchema = z.object({
  allow_promotion_codes: z.boolean().nullable(),
  discounts: z.array(z.object({ promotion_code: z.string().nullable().optional() })).nullable(),
  total_details: z.object({ amount_discount: z.number() }).nullable(),
});
const licenseItemSchema = z.object({
  items: z.object({
    data: z.array(
      z.object({
        id: z.string(),
        quantity: z.number().nullable().optional(),
        price: z.object({ id: z.string(), lookup_key: z.string().nullable() }),
      }),
    ),
  }),
});
const licenseRowSchema = z.object({ tier: z.string().nullable(), billing_interval: z.string().nullable() });
const hostListSchema = z.object({ hosts: z.array(z.object({ hostId: z.string(), memberLimit: z.number() })) });

type BrowserApiBody =
  | { name: string; plan: BillingPlanId; interval: "month"; currency: "eur"; license?: LicenseOrder }
  | { name: string; plan: BillingPlanId; interval: "month"; currency: BillingCurrency; promotionCode: string }
  | (LicenseCheckoutRequest & { promotionCode: string })
  | { promotionCode: string }
  | { confirmName: string }
  | BillingPortalRequest
  | BillingStorageRequest
  | BillingPlanChangeRequest
  | BillingDetailsRequest
  | LicenseCheckoutRequest
  | LicenseUsersRequest
  | LicensePlanRequest
  | LicenseRenewalRequest
  | { role: "member"; reactivate?: true }
  | { token: string }
  | CreditCheckoutRequest
  | Record<string, never>;

function print(line: string) {
  process.stdout.write(`${line}\n`);
}

function userId(scenario: Scenario): string {
  return `stripe-e2e-${scenario}`;
}

async function stripe<T>(
  method: "GET" | "POST" | "DELETE",
  path: string,
  schema: z.ZodType<T>,
  params: Record<string, string> = {},
): Promise<T> {
  const key = process.env.STRIPE_SECRET_KEY ?? "";
  if (!/^(sk|rk)_test_/u.test(key)) throw new Error("STRIPE_SECRET_KEY must be a test-mode key.");
  const body = new URLSearchParams(params).toString();
  const url = `https://api.stripe.com${path}${method === "GET" && body ? `?${body}` : ""}`;
  const response = await fetch(url, {
    method,
    headers: {
      Authorization: `Bearer ${key}`,
      "Stripe-Version": STRIPE_API_VERSION,
      ...(method === "POST" ? { "Content-Type": "application/x-www-form-urlencoded" } : {}),
    },
    ...(method === "POST" ? { body } : {}),
  });
  const value = z.unknown().parse(await response.json());
  if (!response.ok) {
    const error = z.object({ error: z.object({ message: z.string().optional() }) }).safeParse(value);
    throw new Error(`Stripe ${method} ${path} ${response.status}: ${error.data?.error.message ?? "unknown error"}`);
  }
  return schema.parse(value);
}

async function boat(
  method: "GET" | "POST" | "DELETE",
  path: string,
  body?: { command: string; timeoutSeconds: number },
) {
  const key = process.env.BOAT_API_KEY ?? "";
  if (!key.startsWith("boat_")) throw new Error("BOAT_API_KEY must be the development boat key.");
  const response = await fetch(`https://boat.dev/api/v1${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${key}`,
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(method === "DELETE" ? { "X-Ascii-Confirm-Delete": path.split("/").at(-1) ?? "" } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  return { status: response.status, body: z.unknown().parse(await response.json().catch(() => null)) };
}

const d1ResultSchema = z.array(z.object({ results: z.array(z.unknown()) }));

const REMOTE_D1 = process.argv.includes("--remote-d1");
const REAL_CHECKOUT = process.argv.includes("--checkout");

function d1<T>(sql: string, schema: z.ZodType<T>): T[] {
  const target = REMOTE_D1 ? ["openbot-auth-test", "--remote", "--env", "test"] : ["openbot-auth", "--local"];
  const env = developmentChildEnvironment(process.env, "app");
  if (REMOTE_D1) delete env.CLOUDFLARE_API_TOKEN;
  const result = spawnSync(
    join(ROOT, "node_modules/.bin/wrangler"),
    ["d1", "execute", ...target, "--json", "--command", sql],
    { cwd: join(ROOT, "apps/auth-api"), encoding: "utf8", env },
  );
  if (result.status !== 0) {
    const detail = result.stderr?.slice(0, 400) || result.error?.message || `exit ${String(result.status)}`;
    throw new Error(`D1 failed: ${detail}`);
  }
  return d1ResultSchema
    .parse(JSON.parse(result.stdout))
    .flatMap((entry) => entry.results)
    .map((row) => schema.parse(row));
}

const quote = (value: string) => `'${value.replaceAll("'", "''")}'`;

class Account {
  readonly token = randomBytes(24).toString("base64url");
  clock = "";
  customer = "";

  constructor(
    readonly scenario: Scenario,
    readonly api: string,
  ) {}

  get id() {
    return userId(this.scenario);
  }

  async setUp(): Promise<this> {
    const now = Date.now();
    const hash = createHash("sha256").update(this.token).digest("base64url");
    const id = quote(this.id);
    const left = d1(
      `SELECT provider_sandbox_id FROM hosted_servers
       WHERE owner_user_id = ${id} AND provider_sandbox_id IS NOT NULL AND deleted_at IS NULL`,
      sandboxIdSchema,
    );
    for (const row of left) {
      const { status } = await boat("DELETE", `/sandboxes/${row.provider_sandbox_id}`);
      if (status >= 300 && status !== 404) throw new Error(`boat did not delete the VM that a run left: ${status}.`);
    }
    d1(
      [
        `DELETE FROM hosted_servers WHERE owner_user_id = ${id}`,
        `DELETE FROM billing_subscriptions WHERE user_id = ${id}`,
        `DELETE FROM licenses WHERE user_id = ${id}`,
        `DELETE FROM remote_hosts WHERE host_id LIKE ${quote(`e2e-${this.scenario}-%`)}`,
        `DELETE FROM remote_hosts WHERE owner_user_id = ${id}`,
        `DELETE FROM users WHERE id LIKE ${quote(`${this.id}-member-%`)}`,
        `DELETE FROM billing_customers WHERE user_id = ${id}`,
        `DELETE FROM auth_sessions WHERE user_id = ${id}`,
        `DELETE FROM billing_webhook_events WHERE event_id = ${quote(`${WELCOME_EMAIL_CLAIM_PREFIX}${this.id}`)}`,
        `INSERT OR IGNORE INTO users(id, identity_key, email, name, created_at, updated_at)
         VALUES (${id}, ${quote(`e2e:${this.id}`)}, ${quote(`${this.id}@example.com`)}, 'Stripe e2e', ${now}, ${now})`,
        `INSERT INTO auth_sessions(id, user_id, token_hash, expires_at, created_at, last_used_at)
         VALUES (${quote(crypto.randomUUID())}, ${id}, ${quote(hash)}, ${now + DAY * 1_000}, ${now}, ${now})`,
      ].join("; "),
      z.unknown(),
    );
    const clock = await stripe("POST", "/v1/test_helpers/test_clocks", idSchema, {
      frozen_time: String(Math.floor(now / 1_000)),
      name: `openbot ${this.scenario}`,
    });
    this.clock = clock.id;
    const customer = await stripe("POST", "/v1/customers", idSchema, {
      email: `${this.id}@example.com`,
      test_clock: this.clock,
      payment_method: "pm_card_visa",
      "invoice_settings[default_payment_method]": "pm_card_visa",
      "metadata[openbot_user_id]": this.id,
      "address[country]": "PL",
    });
    this.customer = customer.id;
    d1(
      `INSERT INTO billing_customers(user_id, stripe_customer_id, created_at, updated_at)
       VALUES (${id}, ${quote(this.customer)}, ${now}, ${now})`,
      z.unknown(),
    );
    return this;
  }

  async request(
    method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE",
    path: string,
    body?: BrowserApiBody,
    headers: Record<string, string> = {},
    token = this.token,
  ) {
    const response = await fetch(`${this.api}/api/browser/${path}`, {
      method,
      headers: {
        Cookie: `__Host-openbot-web=${token}`,
        ...(method === "GET" ? {} : { Origin: this.api, "X-OpenBot-Browser": "1", "Content-Type": "application/json" }),
        ...headers,
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const value = z.unknown().parse(await response.json().catch(() => null));
    return { status: response.status, body: value, code: errorSchema.safeParse(value).data?.error.code ?? null };
  }

  async createServer(name: string) {
    const response = await this.orderServer(name, "standard");
    if (response.status !== 201) throw new Error(`create ${response.status}: ${response.code}`);
    return createdSchema.parse(response.body);
  }

  orderServer(name: string, plan: BillingPlanId, license?: LicenseOrder, earlyStart?: unknown) {
    return this.request(
      "POST",
      "v2/hosting/servers",
      {
        name,
        plan,
        interval: "month",
        currency: "eur",
        ...(license ? { license } : {}),
        ...(earlyStart === undefined ? {} : { earlyStart }),
      },
      { "Idempotency-Key": `e2e-${this.scenario}-${randomBytes(8).toString("hex")}` },
    );
  }

  async tearDown() {
    const listed = serverListSchema.safeParse((await this.request("GET", "v2/hosting/servers")).body).data;
    for (const server of listed?.servers ?? []) {
      if (server.state === "deleted") continue;
      await this.request("DELETE", `v2/hosting/servers/${server.serverId}`, { confirmName: server.name });
    }
  }

  async checkout(serverId: string) {
    const response = await this.request("POST", `v2/hosting/servers/${serverId}/checkout`, {});
    return { status: response.status, code: response.code, ...checkoutSchema.safeParse(response.body).data };
  }

  async portal(flow: "cancel" | "update", subscriptionId: string) {
    const response = await this.request("POST", "v1/me/billing/portal", { flow, subscriptionId });
    return { status: response.status, url: portalSchema.safeParse(response.body).data?.url ?? null };
  }

  async billing() {
    return billingSchema.parse((await this.request("GET", "v1/me/billing")).body).servers;
  }

  async storagePlan(subscriptionId: string, body?: unknown): Promise<StoragePlan | null> {
    const state = storageBillingSchema.parse(body ?? (await this.request("GET", "v1/me/billing")).body);
    return state.servers.find((entry) => entry.subscriptionId === subscriptionId) ?? null;
  }

  storageTier(serverId: string): number | null {
    return (
      d1(`SELECT storage_tier FROM hosted_servers WHERE server_id = ${quote(serverId)}`, storageRowSchema)[0]
        ?.storage_tier ?? null
    );
  }

  async changePlanState(subscriptionId: string, body?: unknown) {
    const state = planChangeBillingSchema.parse(body ?? (await this.request("GET", "v1/me/billing")).body);
    return state.servers.find((entry) => entry.subscriptionId === subscriptionId) ?? null;
  }

  async previewPlan(subscriptionId: string, plan: BillingPlanId) {
    const response = await this.request("POST", "v1/me/billing/plan/preview", { subscriptionId, plan });
    return {
      status: response.status,
      code: response.code,
      preview: planChangePreviewSchema.safeParse(response.body).data,
    };
  }

  changePlan(subscriptionId: string, plan: BillingPlanId, prorationDate?: number) {
    return this.request("POST", "v1/me/billing/plan", {
      subscriptionId,
      plan,
      ...(prorationDate === undefined ? {} : { prorationDate }),
    });
  }

  buyStorage(subscriptionId: string, tier: BillingStorageRequest["tier"]) {
    return this.request("POST", "v1/me/billing/storage", { subscriptionId, tier });
  }

  async plan(subscriptionId: string): Promise<Plan | null> {
    return (await this.billing()).find((entry) => entry.subscriptionId === subscriptionId) ?? null;
  }

  row(serverId: string): Row | null {
    return (
      d1(
        `SELECT server_id, size, plan, billing_interval, currency, desired_state, observed_state, observed_error,
                provider_sandbox_id, checkout_session_id, last_active_at, deleted_at
         FROM hosted_servers WHERE server_id = ${quote(serverId)}`,
        rowSchema,
      )[0] ?? null
    );
  }

  async pay(serverId: string, startedDaysAgo?: number) {
    const session = this.row(serverId)?.checkout_session_id;
    if (session) await stripe("POST", `/v1/checkout/sessions/${session}/expire`, idSchema).catch(() => null);
    const clock =
      startedDaysAgo === undefined
        ? null
        : await stripe("GET", `/v1/test_helpers/test_clocks/${this.clock}`, clockSchema);
    const subscription = await stripe("POST", "/v1/subscriptions", idSchema, {
      ...(clock ? { backdate_start_date: String(clock.frozen_time - (startedDaysAgo ?? 0) * 86_400) } : {}),
      customer: this.customer,
      "items[0][price]": await priceId("standard", "month"),
      currency: "eur",
      "metadata[openbot_user_id]": this.id,
      "metadata[openbot_server_id]": serverId,
      payment_behavior: "error_if_incomplete",
    });
    return subscription.id;
  }

  async useCard(card: string) {
    const attached = await stripe("POST", `/v1/payment_methods/${card}/attach`, idSchema, { customer: this.customer });
    await stripe("POST", `/v1/customers/${this.customer}`, idSchema, {
      "invoice_settings[default_payment_method]": attached.id,
    });
    return attached.id;
  }

  async license(): Promise<LicenseView> {
    return licenseStateSchema.parse((await this.request("GET", "v1/me/license")).body);
  }

  async buyLicense(
    users: number,
    currency: BillingCurrency = "eur",
    plan: LicensePlan = TEAM_MONTH,
    trialEnd?: number,
  ) {
    const created = await stripe("POST", "/v1/subscriptions", idSchema, {
      ...(trialEnd === undefined ? {} : { trial_end: String(Math.floor(trialEnd / 1_000)) }),
      customer: this.customer,
      "items[0][price]": await licensePriceId(plan),
      "items[0][quantity]": String(users),
      currency,
      "metadata[openbot_user_id]": this.id,
      [`metadata[${LICENSE_METADATA.kind}]`]: LICENSE_METADATA_KIND,
      [`metadata[${LICENSE_METADATA.tier}]`]: plan.tier,
      [`metadata[${LICENSE_METADATA.interval}]`]: plan.interval,
      [`metadata[${LICENSE_METADATA.bundle}]`]: String(plan.bundle),
      payment_behavior: "error_if_incomplete",
    });
    return created.id;
  }

  async payOrder(serverId: string, plan: BillingPlanId, license: LicenseOrder, trialEnd?: number) {
    const session = this.row(serverId)?.checkout_session_id;
    if (session) await stripe("POST", `/v1/checkout/sessions/${session}/expire`, idSchema).catch(() => null);
    const created = await stripe("POST", "/v1/subscriptions", idSchema, {
      customer: this.customer,
      "items[0][price]": await priceId(plan, "month"),
      ...(trialEnd === undefined
        ? {
            "items[1][price]": await licensePriceId({ tier: license.tier, interval: "month", bundle: true }),
            "items[1][quantity]": String(license.users),
          }
        : {
            [`metadata[${ORDER_METADATA.licenseTier}]`]: license.tier,
            [`metadata[${ORDER_METADATA.licenseUsers}]`]: String(license.users),
            [`metadata[${ORDER_METADATA.licenseInterval}]`]: "month",
            [`metadata[${ORDER_METADATA.licenseTrialEnd}]`]: String(Math.floor(trialEnd / 1_000)),
          }),
      currency: "eur",
      "metadata[openbot_user_id]": this.id,
      "metadata[openbot_server_id]": serverId,
      payment_behavior: "error_if_incomplete",
    });
    return created.id;
  }

  hostServer(serverId: string, name: string) {
    const now = Date.now();
    d1(
      `INSERT OR IGNORE INTO remote_hosts(host_id, owner_user_id, name, created_at, updated_at)
       VALUES (${quote(serverId)}, ${quote(this.id)}, ${quote(name)}, ${now}, ${now});
       INSERT INTO remote_memberships(membership_id, host_id, user_id, role, status, created_at, updated_at)
       SELECT ${quote(crypto.randomUUID())}, ${quote(serverId)}, ${quote(this.id)}, 'owner', 'active', ${now}, ${now}
       WHERE NOT EXISTS(SELECT 1 FROM remote_memberships WHERE host_id = ${quote(serverId)} AND user_id = ${quote(this.id)})`,
      z.unknown(),
    );
  }

  addServers(servers: { name: string; members: { key: string; active?: boolean }[] }[]) {
    const now = Date.now();
    const statements: string[] = [];
    const people = new Set<string>();
    servers.forEach((server, index) => {
      const hostId = `e2e-${this.scenario}-${index}`;
      statements.push(
        `INSERT INTO remote_hosts(host_id, owner_user_id, name, created_at, updated_at)
         VALUES (${quote(hostId)}, ${quote(this.id)}, ${quote(server.name)}, ${now}, ${now})`,
        `INSERT INTO remote_memberships(membership_id, host_id, user_id, role, status, created_at, updated_at)
         VALUES (${quote(crypto.randomUUID())}, ${quote(hostId)}, ${quote(this.id)}, 'owner', 'active', ${now}, ${now})`,
      );
      for (const member of server.members) {
        const memberId = this.memberId(member.key);
        if (!people.has(memberId)) {
          people.add(memberId);
          statements.push(
            `INSERT OR IGNORE INTO users(id, identity_key, email, name, created_at, updated_at)
             VALUES (${quote(memberId)}, ${quote(`e2e:${memberId}`)}, ${quote(`${memberId}@example.com`)},
                     ${quote(`Member ${member.key}`)}, ${now}, ${now})`,
          );
        }
        statements.push(
          `INSERT INTO remote_memberships(membership_id, host_id, user_id, role, status, created_at, updated_at)
           VALUES (${quote(crypto.randomUUID())}, ${quote(hostId)}, ${quote(memberId)}, 'member',
                   ${member.active === false ? "'revoked'" : "'active'"}, ${now}, ${now})`,
        );
      }
    });
    d1(statements.join("; "), z.unknown());
  }

  memberId(key: string) {
    return `${this.id}-member-${key}`;
  }

  memberSession(key: string) {
    const token = randomBytes(24).toString("base64url");
    const now = Date.now();
    const memberId = this.memberId(key);
    d1(
      `INSERT OR IGNORE INTO users(id, identity_key, email, name, created_at, updated_at)
       VALUES (${quote(memberId)}, ${quote(`e2e:${memberId}`)}, ${quote(`${memberId}@example.com`)},
               ${quote(`Member ${key}`)}, ${now}, ${now});
       INSERT INTO auth_sessions(id, user_id, token_hash, expires_at, created_at, last_used_at)
       VALUES (${quote(crypto.randomUUID())}, ${quote(memberId)},
               ${quote(createHash("sha256").update(token).digest("base64url"))}, ${now + DAY * 1_000}, ${now}, ${now})`,
      z.unknown(),
    );
    return token;
  }

  async memberLicense(key: string): Promise<LicenseView> {
    return licenseStateSchema.parse(
      (await this.request("GET", "v1/me/license", undefined, {}, this.memberSession(key))).body,
    );
  }

  async memberJoins(key: string, server: number) {
    return this.joinHost(key, `e2e-${this.scenario}-${server}`);
  }

  async joinHost(key: string, hostId: string) {
    const invite = await this.request("POST", `v2/remote/hosts/${hostId}/invites`, { role: "member" });
    const token = z.object({ token: z.string() }).parse(invite.body).token;
    return this.request("POST", "v2/remote/invites/accept", { token }, {}, this.memberSession(key));
  }

  async advance(days: number) {
    const clock = await stripe("GET", `/v1/test_helpers/test_clocks/${this.clock}`, clockSchema);
    return this.advanceTo(clock.frozen_time + days * DAY, `+${days}d`);
  }

  async advanceTo(target: number, label = `to ${target}`) {
    await stripe("POST", `/v1/test_helpers/test_clocks/${this.clock}/advance`, clockSchema, {
      frozen_time: String(target),
    });
    await waitFor(
      `clock ${this.scenario} ${label}`,
      async () => {
        const current = await stripe("GET", `/v1/test_helpers/test_clocks/${this.clock}`, clockSchema);
        return current.status === "ready";
      },
      180_000,
    );
    return target;
  }
}

let chrome: Promise<Browser> | null = null;
const browser = () => {
  chrome ??= chromium.launch({
    channel: "chrome",
    headless: true,
    env: Object.fromEntries(
      Object.entries(developmentChildEnvironment(process.env, "app")).filter(
        (entry): entry is [string, string] => entry[1] !== undefined,
      ),
    ),
  });
  return chrome;
};

const CHECKOUT_ADDRESSES = {
  PL: { line1: "Marszalkowska 1", zip: "00-001", city: "Warszawa" },
  DE: { line1: "Unter den Linden 1", zip: "10117", city: "Berlin" },
} as const;

async function payCheckout(
  url: string,
  returnOrigin: string,
  screenshot: string,
  country: keyof typeof CHECKOUT_ADDRESSES = "PL",
) {
  const address = CHECKOUT_ADDRESSES[country];
  const context = await (await browser()).newContext();
  try {
    const page = await context.newPage();
    await page.goto(url);
    const frame = page.frameLocator('iframe[title="Secure embedded form frame"]');
    const framed = frame.getByTestId("payment-form-submit-button");
    const radio = page.getByRole("radio", { name: "Card", exact: true });
    try {
      await Promise.race([framed.waitFor(), radio.waitFor(), page.locator("#cardNumber").waitFor()]);
    } catch (error) {
      await page.screenshot({ path: join(ROOT, ".openbot-build", `failed-${screenshot}`), fullPage: true });
      throw error;
    }
    const embedded = await framed.isVisible();
    const form = embedded ? frame : page;
    const id = embedded
      ? {
          number: "#payment-numberInput",
          expiry: "#payment-expiryInput",
          cvc: "#payment-cvcInput",
          name: "#billingAddress-nameInput, #payment-nameInput",
          country: "#billingAddress-countryInput, #payment-countryInput",
          line1: "#billingAddress-addressLine1Input",
          zip: "#billingAddress-postalCodeInput",
          city: "#billingAddress-localityInput",
          save: "#payment-linkOptInInput",
          terms: "#paymentForm-termsOfServiceConsentInput",
          submit: "payment-form-submit-button",
        }
      : {
          number: "#cardNumber",
          expiry: "#cardExpiry",
          cvc: "#cardCvc",
          name: "#billingName",
          country: "#billingCountry",
          line1: "#billingAddressLine1",
          zip: "#billingPostalCode",
          city: "#billingLocality",
          save: "#enableStripePass",
          terms: "#termsOfServiceConsentCheckbox",
          submit: "hosted-payment-submit-button",
        };
    if (embedded) {
      if (!(await form.locator(id.number).isVisible())) await form.getByText("Card", { exact: true }).first().click();
    } else if (await radio.isVisible()) await radio.check({ force: true });
    await form.locator(id.number).fill("4242424242424242");
    await form.locator(id.expiry).fill("12 / 34");
    await form.locator(id.cvc).fill("123");
    const countryField = form.locator(id.country).first();
    if (await countryField.count()) await countryField.selectOption(country);
    for (const [field, value] of [
      [id.name, "Stripe E2E"],
      [id.line1, address.line1],
      [id.zip, address.zip],
      [id.city, address.city],
    ] as const) {
      const input = form.locator(field).first();
      if ((await input.count()) && (await input.isVisible())) await input.fill(value);
    }
    const save = form.locator(id.save);
    if ((await save.count()) && (await save.isChecked())) await save.dispatchEvent("click");
    const terms = form.locator(id.terms);
    if ((await terms.count()) && !(await terms.isChecked())) await terms.dispatchEvent("click");
    await page.screenshot({ path: join(ROOT, ".openbot-build", screenshot) });
    await form.getByTestId(id.submit).dispatchEvent("click");
    await page.waitForURL((current) => current.origin === returnOrigin, { timeout: 90_000 });
    return new URL(page.url()).pathname;
  } finally {
    await context.close();
  }
}

const PEER_TRACE = `(() => {
  const Native = window.RTCPeerConnection;
  window.__e2ePeers = [];
  window.RTCPeerConnection = function (...args) {
    const peer = new Native(...args);
    window.__e2ePeers.push(peer);
    return peer;
  };
  window.RTCPeerConnection.prototype = Native.prototype;
})();`;
const PEER_STATS = `(async () => {
  const peers = [];
  for (const peer of window.__e2ePeers ?? []) {
    const stats = await peer.getStats();
    let pair = null;
    stats.forEach((entry) => {
      if (entry.type === "transport" && entry.selectedCandidatePairId) pair = stats.get(entry.selectedCandidatePairId);
    });
    peers.push({
      state: peer.connectionState,
      local: pair ? (stats.get(pair.localCandidateId)?.candidateType ?? null) : null,
      remote: pair ? (stats.get(pair.remoteCandidateId)?.candidateType ?? null) : null,
      iceServers: (peer.getConfiguration().iceServers ?? []).flatMap((server) =>
        [].concat(server.urls).map((url) => url.split("?")[0])),
    });
  }
  return peers;
})()`;
const peersSchema = z.array(
  z.object({
    state: z.string(),
    local: z.string().nullable(),
    remote: z.string().nullable(),
    iceServers: z.array(z.string()),
  }),
);

async function connectWeb(account: Account, serverId: string, name: string, screenshot: string, holdMs = 0) {
  const context = await (await browser()).newContext();
  try {
    await context.addCookies([
      { name: "__Host-openbot-web", value: account.token, url: `${account.api}/`, secure: true, httpOnly: true },
    ]);
    await context.addInitScript(PEER_TRACE);
    const page = await context.newPage();
    const consoleLines: string[] = [];
    page.on("console", (message) => {
      if (message.type() === "error" || message.type() === "warning") consoleLines.push(message.text());
    });
    const start = Date.now();
    await page.goto(`${account.api}/app`);
    const fail = async (error: unknown) => {
      await page.screenshot({ path: join(ROOT, ".openbot-build", `failed-${screenshot}`), fullPage: true });
      const snapshot = await page.locator("body").ariaSnapshot();
      process.stdout.write(`page: ${page.url()}\n${snapshot}\nconsole:\n${consoleLines.join("\n")}\n`);
      throw error;
    };
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
    const label = new RegExp(`^${escaped} server(,|$)`, "u");
    await page.getByRole("button", { name: label }).waitFor({ timeout: 180_000 }).catch(fail);
    const peers = await waitFor(
      "peer connected",
      async () => {
        const list = peersSchema.parse(await page.evaluate(PEER_STATS));
        return list.some((peer) => peer.state === "connected") ? list : null;
      },
      120_000,
    ).catch(fail);
    const connectedAt = Date.now();
    await page.screenshot({ path: join(ROOT, ".openbot-build", screenshot) });
    const reported = await waitFor(
      "activity report",
      async () => {
        const row = account.row(serverId);
        return row?.last_active_at && row.last_active_at >= connectedAt ? row.last_active_at : null;
      },
      180_000,
    ).catch(() => null);
    const held: { atMinute: number; desiredState: string | null; lastActiveAt: number | null; focused: boolean }[] = [];
    if (holdMs > 0) await page.bringToFront();
    while (Date.now() - connectedAt < holdMs) {
      await sleep(60_000);
      const row = account.row(serverId);
      held.push({
        atMinute: Math.round((Date.now() - connectedAt) / 60_000),
        desiredState: row?.desired_state ?? null,
        lastActiveAt: row?.last_active_at ?? null,
        focused: await page.evaluate(() => !document.hidden && document.hasFocus()),
      });
    }
    return {
      connectMs: connectedAt - start,
      peers,
      activityReportedAfterMs: reported ? reported - connectedAt : null,
      held,
    };
  } finally {
    await context.close();
  }
}

const priceIds = new Map<string, string>();
function priceId(plan: string, interval: string): Promise<string> {
  return priceIdByLookupKey(`openbot_${plan}_${interval}`);
}

function licensePriceId(plan: LicensePlan): Promise<string> {
  return priceIdByLookupKey(licenseLookupKey(plan));
}

async function priceIdByLookupKey(key: string): Promise<string> {
  const cached = priceIds.get(key);
  if (cached) return cached;
  const list = await stripe("GET", "/v1/prices", z.object({ data: z.array(idSchema) }), {
    "lookup_keys[]": key,
    active: "true",
  });
  const id = list.data[0]?.id;
  if (!id) throw new Error(`No price ${key}`);
  priceIds.set(key, id);
  return id;
}

const subscription = (id: string) => stripe("GET", `/v1/subscriptions/${id}`, subscriptionSchema);

async function invoices(subscriptionId: string) {
  const list = await stripe("GET", "/v1/invoices", invoiceListSchema, { subscription: subscriptionId, limit: "10" });
  return list.data.map((invoice) => ({
    id: invoice.id,
    reason: invoice.billing_reason,
    status: invoice.status,
    amount: invoice.amount_paid,
  }));
}

async function paymentIntent(subscriptionId: string) {
  const invoice = (await subscription(subscriptionId)).latest_invoice;
  if (!invoice) throw new Error("No invoice");
  const payments = await stripe("GET", "/v1/invoice_payments", invoicePaymentsSchema, { invoice });
  const intent = payments.data[0]?.payment.payment_intent;
  if (!intent) throw new Error("The invoice has no PaymentIntent");
  return { invoice, intent };
}

async function applied(type: string, objectId: string, timeoutMs = 120_000, status?: string) {
  const event = await waitFor(
    `${type} ${objectId}`,
    async () => {
      const list = await stripe("GET", "/v1/events", eventListSchema, { type, limit: "20" });
      return (
        list.data.find(
          (entry) => entry.data.object.id === objectId && (status === undefined || entry.data.object.status === status),
        ) ?? null
      );
    },
    timeoutMs,
  );
  await waitFor(
    `Worker applied ${event.id}`,
    async () =>
      d1(`SELECT 1 AS seen FROM billing_webhook_events WHERE event_id = ${quote(event.id)}`, z.unknown()).length > 0,
    timeoutMs,
  );
  return event.id;
}

function facts(invoiceId: string) {
  return d1(
    `SELECT source_key, fact_type, attributes_json FROM billing_sales_facts
     WHERE invoice_id = ${quote(invoiceId)} ORDER BY event_timestamp, source_key`,
    factSchema,
  );
}

const factAttributesSchema = z.object({ product: z.string().optional(), interval: z.string().optional() });

function factAttributes(json: string) {
  try {
    return factAttributesSchema.safeParse(JSON.parse(json)).data ?? null;
  } catch {
    return null;
  }
}

async function recordsSales(invoiceId: string) {
  return waitFor(
    "payment fact",
    async () => facts(invoiceId).some((fact) => fact.fact_type === "payment_succeeded"),
    20_000,
  ).catch(() => false);
}

async function waitFor<T>(label: string, check: () => Promise<T | null | undefined | false>, timeoutMs = 60_000) {
  const deadline = Date.now() + timeoutMs;
  let last = "";
  while (Date.now() < deadline) {
    try {
      const value = await check();
      if (value) return value;
      last = String(value);
    } catch (error) {
      last = error instanceof Error ? error.message : String(error);
    }
    await sleep(1_500);
  }
  throw new Error(`Timed out: ${label} (last: ${last})`);
}

const INVITE_COUPON = "openbot-invite-10-first";
const inviteSessionSchema = z.object({
  discounts: z.array(z.object({ coupon: z.union([z.string(), z.object({ id: z.string() })]).nullable() })).nullable(),
});
const discountsSchema = z.object({ discounts: z.array(z.unknown()) });
const invoiceDiscountSchema = z.object({
  amount_paid: z.number(),
  subtotal: z.number(),
  discounts: z.array(z.unknown()),
  billing_reason: z.string().nullable(),
});
const balanceSchema = z.object({ balance: z.number() });
const partSchema = z.object({
  invoice_id: z.string(),
  source_amount: z.number(),
  amount: z.number(),
  reversed_amount: z.number(),
  ready_at: z.number().nullable(),
  released_at: z.number().nullable(),
  balance_transaction_id: z.string().nullable(),
});
const partReversalSchema = z.object({
  reversal_id: z.string(),
  invoice_id: z.string(),
  amount: z.number(),
  source_amount: z.number().nullable(),
  balance_transaction_id: z.string().nullable(),
});

function sessionCoupons(session: z.infer<typeof inviteSessionSchema>) {
  return (session.discounts ?? []).map((entry) =>
    typeof entry.coupon === "string" ? entry.coupon : (entry.coupon?.id ?? null),
  );
}

function inviteParts(friend: string) {
  return d1(
    `SELECT invoice_id, source_amount, amount, reversed_amount, ready_at, released_at, balance_transaction_id
     FROM referral_credits WHERE referred_user_id = ${quote(friend)} ORDER BY ready_at, invoice_id`,
    partSchema,
  );
}

function inviteReversals(refundId: string) {
  return d1(
    `SELECT reversal_id, invoice_id, amount, source_amount, balance_transaction_id FROM referral_reversals
     WHERE reversal_id LIKE ${quote(`${refundId}|%`)} ORDER BY reversal_id`,
    partReversalSchema,
  );
}

async function tickCron(api: string) {
  const response = await fetch(`${api}/cdn-cgi/handler/scheduled?cron=*+*+*+*+*`);
  if (!response.ok) throw new Error(`The scheduled handler returned ${response.status}.`);
}

function record(scenario: Scenario, step: string, pass: boolean, evidence: unknown) {
  steps.push({ scenario, step, result: pass ? "pass" : "fail", evidence });
  print(`${pass ? "PASS" : "FAIL"} [${scenario}] ${step}`);
}

function provisioned(account: Account, serverId: string) {
  return waitFor("provisioned", async () => {
    const row = account.row(serverId);
    return row && row.observed_state !== "awaiting_payment" && row.observed_state !== "creating" ? row : null;
  });
}

function rowWhere(account: Account, serverId: string, label: string, test: (row: Row) => boolean, timeoutMs?: number) {
  return waitFor(
    label,
    async () => {
      const row = account.row(serverId);
      return row && test(row) ? row : null;
    },
    timeoutMs,
  );
}

function welcomeClaims(account: Account) {
  return d1(
    `SELECT event_id, type, received_at FROM billing_webhook_events
     WHERE event_id = ${quote(`${WELCOME_EMAIL_CLAIM_PREFIX}${account.id}`)}`,
    welcomeClaimSchema,
  );
}

function licenseCreditGrants(subscriptionId: string) {
  return d1(
    `SELECT grant_id FROM credit_grants WHERE source = ${quote(`license:${subscriptionId}`)}`,
    z.object({ grant_id: z.string() }),
  );
}

function licenseEmailClaims(kind: LicenseEmailKind, id: string) {
  return d1(
    `SELECT event_id, type, received_at FROM billing_webhook_events
     WHERE event_id = ${quote(`${LICENSE_EMAIL_CLAIM_PREFIXES[kind]}${id}`)}`,
    welcomeClaimSchema,
  );
}

const observabilitySchema = z.object({ result: z.object({ rows: z.array(z.tuple([z.string()])) }) });

async function billingEmailSends(
  api: string,
  since: number,
  email: "welcome email" | "license email" | `license email ${LicenseEmailKind}`,
) {
  const response = await fetch(`${api}/cdn-cgi/local/explorer/api/local/observability/query`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      sql: `SELECT message FROM logs WHERE message LIKE '%billing: ${email}%' AND ts_ms >= ${since}`,
    }),
  });
  return observabilitySchema.parse(await response.json()).result.rows.map(([message]) => message);
}

function planWhere(account: Account, subscriptionId: string, label: string, test: (plan: Plan) => boolean) {
  return waitFor(label, async () => {
    const plan = await account.plan(subscriptionId);
    return plan && test(plan) ? plan : null;
  });
}

const welcomeClaimSchema = z.object({ event_id: z.string(), type: z.string(), received_at: z.number() });

function licenseWhere(account: Account, label: string, test: (state: LicenseView) => boolean, timeoutMs?: number) {
  return waitFor(
    label,
    async () => {
      const state = await account.license();
      return test(state) ? state : null;
    },
    timeoutMs,
  );
}

function licenseInPlans(subscriptionId: string) {
  return d1(
    `SELECT stripe_subscription_id FROM billing_subscriptions WHERE stripe_subscription_id = ${quote(subscriptionId)}`,
    z.unknown(),
  ).length;
}

function checkoutSessionId(url: string) {
  const id = /\/(cs_test_[A-Za-z0-9]+)/u.exec(url)?.[1];
  if (!id) throw new Error("No Checkout Session ID in the URL");
  return id;
}

const openSessionsSchema = z.object({
  data: z.array(z.object({ id: z.string(), metadata: z.record(z.string(), z.string()).nullable() })),
});

async function openLicensePages(account: Account) {
  const listed = await stripe("GET", "/v1/checkout/sessions", openSessionsSchema, {
    customer: account.customer,
    status: "open",
    limit: "100",
  });
  return listed.data.filter((session) => session.metadata?.openbot_kind === "license").map((session) => session.id);
}

async function expireCheckout(url: string) {
  await stripe("POST", `/v1/checkout/sessions/${checkoutSessionId(url)}/expire`, idSchema).catch(() => null);
}

async function latestInvoiceAmount(subscriptionId: string) {
  return (await invoices(subscriptionId))[0]?.amount ?? null;
}

async function licensePrice(plan: LicensePlan): Promise<LicensePriceView> {
  const expand: Record<string, string> =
    plan.tier === "team"
      ? { "expand[0]": "tiers", "expand[1]": "currency_options.usd.tiers", "expand[2]": "currency_options.pln.tiers" }
      : { "expand[0]": "currency_options" };
  return stripe("GET", `/v1/prices/${await licensePriceId(plan)}`, licensePriceSchema, expand);
}

function licensePriceMatches(price: LicensePriceView, plan: LicensePlan): boolean {
  if (
    !price.active ||
    price.lookup_key !== licenseLookupKey(plan) ||
    price.currency !== "eur" ||
    price.recurring?.interval !== plan.interval ||
    price.metadata[LICENSE_METADATA.kind] !== LICENSE_METADATA_KIND ||
    price.metadata[LICENSE_METADATA.tier] !== plan.tier ||
    price.metadata[LICENSE_METADATA.interval] !== plan.interval ||
    price.metadata[LICENSE_METADATA.bundle] !== String(plan.bundle)
  )
    return false;
  const has = (currency: BillingCurrency) =>
    currency === "eur" ||
    (plan.tier === "team"
      ? price.currency_options?.[currency]?.tiers !== undefined
      : price.currency_options?.[currency] !== undefined);
  const currencies = BILLING_CURRENCIES.filter(
    (currency) => BILLING_BASE_CURRENCIES.some((base) => base === currency) || has(currency),
  );
  if (plan.tier !== "team")
    return currencies.every(
      (currency) =>
        (currency === "eur" ? price.unit_amount : price.currency_options?.[currency]?.unit_amount) ===
        licensePlanPrice(plan, currency).base,
    );
  return (
    price.tiers_mode === "graduated" &&
    currencies.every((currency) => {
      const [base, extra] = (currency === "eur" ? price.tiers : price.currency_options?.[currency]?.tiers) ?? [];
      const amounts = licensePlanPrice(plan, currency);
      return (
        base?.up_to === licenseIncludedUsers(plan.tier) &&
        base.flat_amount === amounts.base &&
        (base.unit_amount ?? 0) === 0 &&
        extra?.up_to === null &&
        extra.unit_amount === amounts.extraUser
      );
    })
  );
}

async function licenseItem(subscriptionId: string) {
  const { items } = await stripe("GET", `/v1/subscriptions/${subscriptionId}`, licenseItemSchema);
  return items.data.find((item) => LICENSE_LOOKUP_KEYS.includes(item.price.lookup_key ?? "")) ?? null;
}

function licenseRow(subscriptionId: string) {
  return (
    d1(
      `SELECT tier, billing_interval FROM licenses WHERE stripe_subscription_id = ${quote(subscriptionId)}`,
      licenseRowSchema,
    )[0] ?? null
  );
}

async function hostMemberLimit(account: Account, hostId: string) {
  const listed = hostListSchema.safeParse((await account.request("GET", "v2/remote/hosts")).body).data;
  return listed?.hosts.find((host) => host.hostId === hostId)?.memberLimit ?? null;
}

function legacyMemberLimits(serverId: string) {
  return (
    d1(
      `SELECT legacy_member_limits FROM hosted_servers WHERE server_id = ${quote(serverId)}`,
      z.object({ legacy_member_limits: z.number() }),
    )[0]?.legacy_member_limits ?? null
  );
}

type CheckoutView = z.infer<typeof checkoutLinesSchema>;

function vatView(session: CheckoutView | null) {
  return (
    session && {
      country: session.metadata?.openbot_vat_country ?? null,
      treatment: session.metadata?.openbot_vat_treatment ?? null,
      subtotal: session.amount_subtotal,
      tax: session.total_details?.amount_tax ?? null,
    }
  );
}

function addsPolishVat(session: CheckoutView | null) {
  const view = vatView(session);
  return (
    view?.treatment === "standard" &&
    view.subtotal !== null &&
    view.tax === Math.round((view.subtotal * VAT_TAX_RATE.percentage) / 100)
  );
}

function addsNoVat(session: CheckoutView | null, treatment: "reverse" | "none") {
  const view = vatView(session);
  return view?.treatment === treatment && view.tax === 0;
}

const creditSessionSchema = checkoutLinesSchema.extend({
  invoice: z.string().nullable(),
  invoice_creation: z.object({ enabled: z.boolean() }).nullable(),
});
const creditInvoiceSchema = z.object({
  id: z.string(),
  status: z.string().nullable(),
  currency: z.string(),
  total: z.number(),
  total_excluding_tax: z.number().nullable(),
  invoice_pdf: z.string().nullable(),
  metadata: z.record(z.string(), z.string()),
  customer_address: z.object({ country: z.string().nullable() }).nullable(),
});

function creditSession(url: string) {
  return stripe("GET", `/v1/checkout/sessions/${checkoutSessionId(url)}`, creditSessionSchema, {
    "expand[0]": "line_items",
    "expand[1]": "line_items.data.price",
  });
}

function licenseSession(url: string) {
  return stripe("GET", `/v1/checkout/sessions/${checkoutSessionId(url)}`, checkoutLinesSchema, {
    "expand[0]": "line_items",
    "expand[1]": "line_items.data.price",
  });
}

async function promotionView(url: string) {
  if (!url) return null;
  const session = await stripe("GET", `/v1/checkout/sessions/${checkoutSessionId(url)}`, promotionSessionSchema);
  return {
    codeField: session.allow_promotion_codes === true,
    promotionCodes: (session.discounts ?? []).flatMap((discount) =>
      discount.promotion_code ? [discount.promotion_code] : [],
    ),
    amountDiscount: session.total_details?.amount_discount ?? 0,
  };
}

async function brazilPromotionLink(account: Account, suffix: string) {
  const coupon = await stripe("POST", "/v1/coupons", idSchema, {
    percent_off: "20",
    duration: "once",
    name: `E2E Brazil link ${suffix}`,
    ...Object.fromEntries(
      BILLING_PLAN_IDS.flatMap((plan) => [`openbot_${plan}`, `openbot_storage_${plan}`]).map((product, index) => [
        `applies_to[products][${index}]`,
        product,
      ]),
    ),
  });
  const brazil = { id: "", code: `e2ebr${suffix.toLowerCase()}` };
  try {
    brazil.id = (
      await stripe("POST", "/v1/promotion_codes", idSchema, {
        coupon: coupon.id,
        code: brazil.code,
        "restrictions[minimum_amount]": "1",
        "restrictions[minimum_amount_currency]": "brl",
      })
    ).id;
    const order = (currency: BillingCurrency, promotionCode: string) =>
      account.request(
        "POST",
        "v2/hosting/servers",
        { name: "Brazil link", plan: "standard", interval: "month", currency, promotionCode },
        { "Idempotency-Key": `e2e-${account.scenario}-${randomBytes(8).toString("hex")}` },
      );
    const brl = await order("brl", brazil.code);
    const brlOrder = createdSchema.safeParse(brl.body).data;
    const brlPage = await promotionView(brlOrder?.checkoutUrl ?? "");
    record(
      "promotion-link",
      "the Brazil code gives a BRL server page with that promotion code, a discount and no code field",
      brl.status === 201 &&
        brlPage !== null &&
        brlPage.promotionCodes.includes(brazil.id) &&
        brlPage.amountDiscount > 0 &&
        !brlPage.codeField,
      { status: brl.status, code: brl.code, page: brlPage },
    );
    const upper = brlOrder
      ? await account.request("POST", `v2/hosting/servers/${brlOrder.server.serverId}/checkout`, {
          promotionCode: brazil.code.toUpperCase(),
        })
      : null;
    const upperPage = await promotionView(checkoutSchema.safeParse(upper?.body).data?.checkoutUrl ?? "");
    record(
      "promotion-link",
      "the Brazil code in upper case gives the same discount",
      upper?.status === 200 &&
        upperPage !== null &&
        upperPage.promotionCodes.includes(brazil.id) &&
        upperPage.amountDiscount > 0,
      { status: upper?.status ?? null, code: upper?.code ?? null, page: upperPage },
    );
    const eur = await order("eur", brazil.code);
    const eurPage = await promotionView(createdSchema.safeParse(eur.body).data?.checkoutUrl ?? "");
    record(
      "promotion-link",
      "the Brazil code gives a EUR server page with the code field and no discount",
      eur.status === 201 &&
        eurPage !== null &&
        eurPage.codeField &&
        eurPage.promotionCodes.length === 0 &&
        eurPage.amountDiscount === 0,
      { status: eur.status, code: eur.code, page: eurPage },
    );
    const license = await account.request("POST", "v1/me/license/checkout", {
      users: 5,
      currency: "brl",
      tier: "team",
      interval: "month",
      promotionCode: brazil.code,
    });
    const licenseUrl = licenseCheckoutSchema.safeParse(license.body).data?.url ?? "";
    const licensePage = await promotionView(licenseUrl);
    record(
      "promotion-link",
      "the Brazil code gives a BRL license page with the code field and no discount",
      license.status === 200 &&
        licensePage !== null &&
        licensePage.codeField &&
        licensePage.promotionCodes.length === 0 &&
        licensePage.amountDiscount === 0,
      { status: license.status, code: license.code, page: licensePage },
    );
    if (licenseUrl) await expireCheckout(licenseUrl);
  } finally {
    if (brazil.id)
      await stripe("POST", `/v1/promotion_codes/${brazil.id}`, idSchema, { active: "false" }).catch(() => null);
    await stripe("DELETE", `/v1/coupons/${coupon.id}`, idSchema).catch(() => null);
  }
}

const scenarios: Record<Scenario, (account: Account) => Promise<void>> = {
  async renewal(account) {
    const { server } = await account.createServer("Renewal");
    const sub = await account.pay(server.serverId);
    const row = await provisioned(account, server.serverId);
    const before = await planWhere(account, sub, "plan", () => true);
    record("renewal", "payment opens the plan and provisions the server", row.desired_state === "running", {
      row,
      before,
    });
    await account.advance(32);
    const after = await planWhere(
      account,
      sub,
      "renewed period",
      (plan) => (plan.currentPeriodEnd ?? 0) > (before.currentPeriodEnd ?? 0),
    );
    const rowAfter = account.row(server.serverId);
    record(
      "renewal",
      "a paid renewal moves the period end, and the server keeps running",
      after.status === "active" && rowAfter?.desired_state === "running" && rowAfter.observed_error !== "plan_ended",
      { before: before.currentPeriodEnd, after: after.currentPeriodEnd, status: after.status, row: rowAfter },
    );
  },

  async "failed-renewal"(account) {
    const { server } = await account.createServer("Failed renewal");
    const sub = await account.pay(server.serverId);
    await provisioned(account, server.serverId);
    const before = await planWhere(account, sub, "plan", () => true);
    await account.useCard("pm_card_chargeCustomerFail");
    const renewalAt = await account.advance(32);
    const pastDue = await planWhere(account, sub, "past_due", (plan) => plan.status === "past_due");
    const graceRow = account.row(server.serverId);
    record(
      "failed-renewal",
      "a failed renewal makes the plan past_due; the server keeps running while Stripe retries",
      graceRow?.desired_state === "running",
      {
        periodEndBefore: before.currentPeriodEnd,
        periodEndAfterFailure: pastDue.currentPeriodEnd,
        renewalAt: renewalAt * 1_000,
        row: graceRow,
      },
    );
    const renewWhileDue = await account.checkout(server.serverId);
    record(
      "failed-renewal",
      "a past_due server gets no second Checkout",
      renewWhileDue.status === 200 && renewWhileDue.checkoutUrl === null,
      renewWhileDue,
    );
    const good = await account.useCard("pm_card_visa");
    const current = await subscription(sub);
    if (!current.latest_invoice) throw new Error("No open invoice");
    await stripe("POST", `/v1/invoices/${current.latest_invoice}/pay`, idSchema, { payment_method: good });
    const recovered = await planWhere(account, sub, "active again", (plan) => plan.status === "active");
    record("failed-renewal", "paying the open invoice makes the plan active again", true, recovered);
    await account.useCard("pm_card_chargeCustomerFail");
    const statuses: { afterDays: number; stripeStatus: string }[] = [];
    let final: string | null = null;
    for (let days = 32; days <= 92 && !final; days += 15) {
      await account.advance(days === 32 ? 32 : 15);
      await sleep(4_000);
      const stripeStatus = (await subscription(sub)).status;
      statuses.push({ afterDays: days, stripeStatus });
      if (stripeStatus === "canceled" || stripeStatus === "unpaid") final = stripeStatus;
    }
    const ended = final
      ? await rowWhere(account, server.serverId, "plan ended", (row) => row.desired_state === "stopped")
      : null;
    record(
      "failed-renewal",
      "when Stripe stops the retries, the server stops with plan_ended and is kept",
      ended?.observed_error === "plan_ended" && ended.deleted_at === null,
      { statuses, final, row: ended },
    );
    const renew = await account.checkout(server.serverId);
    record(
      "failed-renewal",
      "renew: 409 payment_due while an unpaid plan is open, else a new Checkout",
      renew.status === (final === "unpaid" ? 409 : 200),
      { status: renew.status, code: renew.code, hasUrl: Boolean(renew.checkoutUrl) },
    );
  },

  async "cancel-at-period-end"(account) {
    const { server } = await account.createServer("Cancel later");
    const sub = await account.pay(server.serverId);
    await provisioned(account, server.serverId);
    const portal = await account.portal("cancel", sub);
    record("cancel-at-period-end", "the Worker gives a Portal cancel page", portal.status === 200, {
      host: portal.url ? new URL(portal.url).host : null,
    });
    await stripe("POST", `/v1/subscriptions/${sub}`, idSchema, { cancel_at_period_end: "true" });
    const cancelling = await planWhere(account, sub, "cancelAtPeriodEnd", (plan) => plan.cancelAtPeriodEnd);
    const row = account.row(server.serverId);
    record(
      "cancel-at-period-end",
      "cancel at period end: the plan shows the end date and the server keeps running",
      row?.desired_state === "running",
      { plan: cancelling, row },
    );
    await stripe("POST", `/v1/subscriptions/${sub}`, idSchema, { cancel_at_period_end: "false" });
    const undone = await planWhere(account, sub, "undo", (plan) => !plan.cancelAtPeriodEnd);
    record("cancel-at-period-end", "undo the cancel: the plan continues", undone.status === "active", undone);
    await stripe("POST", `/v1/subscriptions/${sub}`, idSchema, {
      cancel_at: String((undone.currentPeriodEnd ?? 0) / 1_000),
    });
    const scheduled = await planWhere(account, sub, "cancel_at", (plan) => plan.cancelAtPeriodEnd);
    record("cancel-at-period-end", "a cancel with `cancel_at` also shows the end date", true, scheduled);
    await account.advance(32);
    const ended = await rowWhere(account, server.serverId, "stopped", (current) => current.desired_state === "stopped");
    record(
      "cancel-at-period-end",
      "at the period end the server stops with plan_ended; the row and its data stay",
      ended.observed_error === "plan_ended" && ended.deleted_at === null,
      { stripeStatus: (await subscription(sub)).status, row: ended, billingPlans: await account.billing() },
    );
  },

  async "plan-change"(account) {
    const { server } = await account.createServer("Plan change");
    const sub = await account.pay(server.serverId);
    await provisioned(account, server.serverId);
    const item = (await subscription(sub)).items.data[0]?.id;
    if (!item) throw new Error("No subscription item");
    await stripe("POST", `/v1/subscriptions/${sub}`, idSchema, {
      "items[0][id]": item,
      "items[0][price]": await priceId("pro", "month"),
      proration_behavior: "always_invoice",
    });
    const upgraded = await rowWhere(account, server.serverId, "pro", (row) => row.plan === "pro");
    record(
      "plan-change",
      "upgrade to Pro: the server plan follows; the prorated amount is invoiced at once",
      (await account.plan(sub))?.plan === "pro",
      { row: upgraded, invoices: await invoices(sub) },
    );
    await stripe("POST", `/v1/subscriptions/${sub}`, idSchema, {
      "items[0][id]": item,
      "items[0][price]": await priceId("pro", "year"),
      proration_behavior: "always_invoice",
    });
    const yearly = await rowWhere(account, server.serverId, "yearly", (row) => row.billing_interval === "year");
    record("plan-change", "month to year: the server interval follows", yearly.plan === "pro", yearly);
    const schedule = await stripe("POST", "/v1/subscription_schedules", scheduleSchema, { from_subscription: sub });
    const phase = schedule.phases[0];
    if (!phase) throw new Error("No schedule phase");
    await stripe("POST", `/v1/subscription_schedules/${schedule.id}`, idSchema, {
      "phases[0][items][0][price]": await priceId("pro", "year"),
      "phases[0][start_date]": String(phase.start_date),
      "phases[0][end_date]": String(phase.end_date),
      "phases[1][items][0][price]": await priceId("standard", "year"),
      end_behavior: "release",
    });
    await sleep(5_000);
    const beforeEnd = account.row(server.serverId);
    record(
      "plan-change",
      "a downgrade waits for the period end: the server stays Pro",
      beforeEnd?.plan === "pro",
      beforeEnd,
    );
    await account.advance(370);
    const downgraded = await rowWhere(account, server.serverId, "standard", (row) => row.plan === "standard", 120_000);
    record(
      "plan-change",
      "after the period end the server plan is Standard and it keeps running",
      downgraded.desired_state === "running",
      downgraded,
    );
  },

  async "plan-change-self-serve"(account) {
    const { server } = await account.createServer("Self-serve plan change");
    const sub = await account.pay(server.serverId);
    await provisioned(account, server.serverId);
    const listed = await account.changePlanState(sub);
    record(
      "plan-change-self-serve",
      "a paid server lists a price for each of the three plans",
      ["starter", "standard", "pro"].every((plan) =>
        listed?.planOptions?.some((option) => option.plan === plan && option.amount !== null),
      ),
      listed,
    );
    const upgrade = await account.previewPlan(sub, "pro");
    const quote = upgrade.preview;
    const proMonth = listed?.planOptions?.find((option) => option.plan === "pro")?.amount ?? 0;
    record(
      "plan-change-self-serve",
      "the upgrade preview charges only the days left: more than nothing, less than a full month of Pro",
      quote?.kind === "upgrade" && (quote.amountDue ?? 0) > 0 && (quote.amountDue ?? 0) < proMonth,
      upgrade,
    );
    if (quote?.prorationDate === undefined) throw new Error("No proration date");
    const stale = await account.changePlan(sub, "pro", quote.prorationDate - 3_600);
    record(
      "plan-change-self-serve",
      "a price quote that is older than 30 minutes is refused",
      stale.status === 409 && stale.code === "plan_change_quote_expired",
      stale,
    );
    const changed = await account.changePlan(sub, "pro", quote.prorationDate);
    const upgraded = await rowWhere(account, server.serverId, "pro", (row) => row.plan === "pro");
    const charged = (await invoices(sub)).find((invoice) => invoice.reason === "subscription_update");
    record(
      "plan-change-self-serve",
      "the upgrade charges the previewed amount at once, and the server plan follows",
      changed.status === 200 && charged?.amount === quote.amountDue && upgraded.plan === "pro",
      { status: changed.status, charged, quote, row: upgraded },
    );
    const downgrade = await account.changePlan(sub, "standard");
    const scheduled = await account.changePlanState(sub, downgrade.body);
    const scheduledSubscription = await subscription(sub);
    record(
      "plan-change-self-serve",
      "a downgrade waits for the renewal: the plan stays Pro and Standard is scheduled",
      downgrade.status === 200 &&
        scheduled?.plan === "pro" &&
        scheduled.scheduledPlan === "standard" &&
        typeof scheduledSubscription.schedule === "string" &&
        account.row(server.serverId)?.plan === "pro",
      { scheduled, schedule: scheduledSubscription.schedule },
    );
    const kept = await account.changePlan(sub, "pro");
    const keptState = await account.changePlanState(sub, kept.body);
    const released = await subscription(sub);
    record(
      "plan-change-self-serve",
      "keeping Pro cancels the scheduled downgrade",
      kept.status === 200 && keptState?.scheduledPlan === undefined && !released.schedule,
      { keptState, schedule: released.schedule ?? null },
    );
    await account.changePlan(sub, "standard");
    await account.advance(35);
    const downgraded = await rowWhere(account, server.serverId, "standard", (row) => row.plan === "standard", 120_000);
    const after = await account.changePlanState(sub);
    record(
      "plan-change-self-serve",
      "after the renewal the server is on Standard, it keeps running, and nothing is scheduled",
      downgraded.desired_state === "running" && after?.plan === "standard" && after.scheduledPlan === undefined,
      { row: downgraded, after },
    );
  },

  async "storage-tier"(account) {
    const { server } = await account.createServer("Storage");
    const sub = await account.pay(server.serverId);
    await provisioned(account, server.serverId);
    const boat = await account.buyStorage(sub, 1);
    const boatPlan = await account.storagePlan(sub);
    record(
      "storage-tier",
      "a boat server has no storage upgrades, and a purchase is refused",
      boat.status === 409 && boat.code === "storage_unavailable" && !boatPlan?.storageUpgrades?.length,
      { status: boat.status, code: boat.code, plan: boatPlan },
    );
    const id = quote(server.serverId);
    d1(
      `UPDATE hosted_servers SET operator_host = ${quote(`leaseweb:e2e-${server.serverId}`)},
         retired_sandbox_id = provider_sandbox_id, provider_sandbox_id = NULL WHERE server_id = ${id}`,
      z.unknown(),
    );
    try {
      const before = await account.storagePlan(sub);
      const offered = before?.storageUpgrades ?? [];
      record(
        "storage-tier",
        "a VPS server offers tiers 1 and 2, smallest first, each with the plan and the add-on amount",
        before?.storageGb === storageTierGb("standard", 0) &&
          offered.map((upgrade) => upgrade.tier).join() === "1,2" &&
          offered.every(
            (upgrade) =>
              upgrade.storageGb === storageTierGb("standard", storageTierOf(upgrade.tier)) &&
              upgrade.amount !== null &&
              before.amount !== null &&
              upgrade.amount > before.amount,
          ),
        before,
      );

      const first = await account.buyStorage(sub, 1);
      const tier1 = first.status === 200 ? await account.storagePlan(sub, first.body) : null;
      const items = (await subscription(sub)).items.data.length;
      record(
        "storage-tier",
        "tier 1: the answer has the new storage and amount, D1 has the tier, and the add-on is invoiced at once",
        tier1?.storageGb === storageTierGb("standard", 1) &&
          tier1.amount === offered[0]?.amount &&
          tier1.storageUpgrades?.map((upgrade) => upgrade.tier).join() === "2" &&
          account.storageTier(server.serverId) === 1 &&
          items === 2,
        { status: first.status, code: first.code, plan: tier1, items, invoices: await invoices(sub) },
      );

      const again = await account.buyStorage(sub, 1);
      record(
        "storage-tier",
        "tier 1 again is refused: a tier never goes down or repeats",
        again.status === 409 && again.code === "storage_unavailable",
        { status: again.status, code: again.code },
      );

      const failing = await account.useCard("pm_card_chargeCustomerFail");
      await stripe("POST", `/v1/subscriptions/${sub}`, idSchema, { default_payment_method: failing });
      const refused = await account.buyStorage(sub, 2);
      const afterRefused = await account.storagePlan(sub);
      record(
        "storage-tier",
        "a refused payment gives 402, and the server keeps tier 1",
        refused.status === 402 &&
          refused.code === "storage_payment_failed" &&
          afterRefused?.storageGb === storageTierGb("standard", 1) &&
          account.storageTier(server.serverId) === 1,
        { status: refused.status, code: refused.code, plan: afterRefused },
      );

      const working = await account.useCard("pm_card_visa");
      await stripe("POST", `/v1/subscriptions/${sub}`, idSchema, { default_payment_method: working });
      const second = await account.buyStorage(sub, 2);
      const tier2 = second.status === 200 ? await account.storagePlan(sub, second.body) : null;
      const itemsAfter = (await subscription(sub)).items.data.length;
      record(
        "storage-tier",
        "tier 2 after a new card: the storage item changes its Price, and no tier is left to buy",
        tier2?.storageGb === storageTierGb("standard", 2) &&
          tier2.amount === offered[1]?.amount &&
          !tier2.storageUpgrades?.length &&
          account.storageTier(server.serverId) === 2 &&
          itemsAfter === 2,
        { status: second.status, code: second.code, plan: tier2, items: itemsAfter, invoices: await invoices(sub) },
      );

      await account.advance(32);
      const renewal = await waitFor("storage renewal", async () => {
        const list = await invoices(sub);
        return list.find((invoice) => invoice.reason === "subscription_cycle" && invoice.status === "paid") ?? null;
      });
      record(
        "storage-tier",
        "the renewal charges the plan and the tier 2 add-on, and the server keeps tier 2",
        renewal.amount === tier2?.amount && account.storageTier(server.serverId) === 2,
        { renewal, plan: await account.storagePlan(sub) },
      );
    } finally {
      d1(
        `UPDATE hosted_servers SET provider_sandbox_id = retired_sandbox_id, retired_sandbox_id = NULL,
           operator_host = NULL WHERE server_id = ${id}`,
        z.unknown(),
      );
    }
  },

  async renew(account) {
    const { server } = await account.createServer("Renew plan");
    const sub = await account.pay(server.serverId);
    await provisioned(account, server.serverId);
    await stripe("DELETE", `/v1/subscriptions/${sub}`, idSchema);
    const ended = await rowWhere(account, server.serverId, "ended", (row) => row.desired_state === "stopped");
    record("renew", "a cancel now stops the server with plan_ended", ended.observed_error === "plan_ended", ended);
    const woken = await account.request("POST", `v2/hosting/servers/${server.serverId}/wake`, {});
    record("renew", "start of a server whose plan ended: 402 plan_required", woken.status === 402, {
      status: woken.status,
      code: woken.code,
    });
    const renew = await account.checkout(server.serverId);
    record(
      "renew",
      "renew gives a new Checkout page",
      renew.status === 200 && Boolean(renew.checkoutUrl?.startsWith("https://checkout.stripe.com/")),
      { status: renew.status },
    );
    await account.pay(server.serverId);
    const renewed = await rowWhere(
      account,
      server.serverId,
      "running again",
      (row) =>
        row.desired_state === "running" &&
        row.observed_state !== "awaiting_payment" &&
        row.observed_state !== "creating",
    );
    record(
      "renew",
      "a paid renewal of a server with no sandbox sets it up again (no payment for a server that cannot start)",
      renewed.observed_error !== "plan_ended",
      renewed,
    );
  },

  async delete(account) {
    const { server } = await account.createServer("Delete paid");
    const sub = await account.pay(server.serverId);
    await provisioned(account, server.serverId);
    const deleted = await account.request("DELETE", `v2/hosting/servers/${server.serverId}`, {
      confirmName: "Delete paid",
    });
    const stripeSub = await subscription(sub);
    record(
      "delete",
      "delete of a paid server cancels its plan now, with no refund",
      deleted.status === 204 && stripeSub.status === "canceled",
      { status: deleted.status, stripeStatus: stripeSub.status, row: account.row(server.serverId) },
    );
    const unpaid = await account.createServer("Delete unpaid");
    const session = account.row(unpaid.server.serverId)?.checkout_session_id;
    if (!session) throw new Error("No Checkout page");
    const removed = await account.request("DELETE", `v2/hosting/servers/${unpaid.server.serverId}`, {
      confirmName: "Delete unpaid",
    });
    const page = await stripe("GET", `/v1/checkout/sessions/${session}`, checkoutSessionSchema);
    record(
      "delete",
      "delete of an unpaid server closes its Checkout page",
      removed.status === 204 && page.status === "expired",
      { status: removed.status, page: page.status },
    );
    const late = await account.pay(unpaid.server.serverId);
    await waitFor("late cancelled", async () => (await subscription(late)).status === "canceled");
    record("delete", "a payment for a deleted server is cancelled at once", true, {
      row: account.row(unpaid.server.serverId),
    });
  },

  async foreign(account) {
    const victim = await new Account("renewal", account.api).setUp();
    const { server } = await victim.createServer("Victim");
    const sub = await account.pay(server.serverId);
    await sleep(8_000);
    const row = victim.row(server.serverId);
    const stored = d1(
      `SELECT user_id, server_id, status FROM billing_subscriptions WHERE stripe_subscription_id = ${quote(sub)}`,
      z.unknown(),
    );
    record(
      "foreign",
      "a subscription whose metadata names another account's server gives that server nothing",
      row?.observed_state === "awaiting_payment" && (await victim.billing()).length === 0,
      { row, stored },
    );
    await stripe("DELETE", `/v1/subscriptions/${sub}`, idSchema);
    await victim.tearDown();
    await stripe("DELETE", `/v1/test_helpers/test_clocks/${victim.clock}`, idSchema).catch(() => null);
  },

  async portal(account) {
    const { server } = await account.createServer("Portal");
    const sub = await account.pay(server.serverId);
    await provisioned(account, server.serverId);
    print(`PORTAL_CANCEL ${(await account.portal("cancel", sub)).url}`);
    const cancelled = await waitFor(
      "Portal cancel",
      async () => {
        const plan = await account.plan(sub);
        return plan?.cancelAtPeriodEnd ? plan : null;
      },
      600_000,
    );
    const stored = await subscription(sub);
    record(
      "portal",
      "Portal cancel: the plan shows the end date",
      account.row(server.serverId)?.desired_state === "running",
      { plan: cancelled, stripe: { cancel_at_period_end: stored.cancel_at_period_end, cancel_at: stored.cancel_at } },
    );
    await stripe(
      "POST",
      `/v1/subscriptions/${sub}`,
      idSchema,
      stored.cancel_at_period_end ? { cancel_at_period_end: "false" } : { cancel_at: "" },
    );
    await planWhere(account, sub, "undo", (plan) => !plan.cancelAtPeriodEnd);
    const update = await account.portal("update", sub);
    const configuration = await stripe("GET", "/v1/billing_portal/configurations", portalConfigurationSchema, {
      is_default: "true",
      limit: "1",
    });
    const planChange = configuration.data[0]?.features.subscription_update.enabled ?? null;
    print(`PORTAL_MANAGE ${update.url}`);
    record(
      "portal",
      "the plan change flow of an old app opens the Portal home, and the Portal has no plan change",
      update.status === 200 && update.url !== null && planChange === false,
      { status: update.status, url: update.url, subscriptionUpdateEnabled: planChange },
    );
  },

  async "customer-deleted"(account) {
    const old = account.customer;
    await stripe("DELETE", `/v1/customers/${old}`, idSchema);
    const created = await account.createServer("After delete");
    const [stored] = d1(
      `SELECT stripe_customer_id FROM billing_customers WHERE user_id = ${quote(account.id)}`,
      z.object({ stripe_customer_id: z.string() }),
    );
    const session = account.row(created.server.serverId)?.checkout_session_id;
    if (!session) throw new Error("No Checkout page");
    const page = await stripe("GET", `/v1/checkout/sessions/${session}`, checkoutSessionSchema);
    record(
      "customer-deleted",
      "a customer deleted in Stripe: the next Checkout uses a new customer",
      Boolean(created.checkoutUrl) &&
        stored?.stripe_customer_id !== old &&
        page.customer === stored?.stripe_customer_id,
      { oldReplaced: stored?.stripe_customer_id !== old },
    );
  },
  async refund(account) {
    const { server } = await account.createServer("Refund");
    const sub = await account.pay(server.serverId);
    await provisioned(account, server.serverId);
    const paid = await paymentIntent(sub);
    const sales = await recordsSales(paid.invoice);
    const partial = await stripe("POST", "/v1/refunds", refundSchema, { payment_intent: paid.intent, amount: "100" });
    await applied("refund.created", partial.id);
    const plan = await account.plan(sub);
    const row = account.row(server.serverId);
    record(
      "refund",
      "a refund alone keeps the plan and the server",
      plan?.status === "active" && row?.desired_state === "running" && row.observed_error !== "plan_ended",
      { refund: partial.status, plan, row },
    );
    await stripe("DELETE", `/v1/subscriptions/${sub}`, idSchema);
    const removed = await rowWhere(
      account,
      server.serverId,
      "server deleted",
      (row) => row.desired_state === "deleted",
    );
    record(
      "refund",
      "a cancel after a refund of the last invoice deletes the server",
      removed.desired_state === "deleted",
      removed,
    );
    const later = await account.createServer("Refund after cancel");
    const laterSub = await account.pay(later.server.serverId);
    await provisioned(account, later.server.serverId);
    const laterPaid = await paymentIntent(laterSub);
    await stripe("DELETE", `/v1/subscriptions/${laterSub}`, idSchema);
    const stopped = await rowWhere(
      account,
      later.server.serverId,
      "plan ended",
      (row) => row.desired_state === "stopped",
    );
    record(
      "refund",
      "a cancel with no refund stops the server and keeps it",
      stopped.observed_error === "plan_ended",
      stopped,
    );
    const laterRefund = await stripe("POST", "/v1/refunds", refundSchema, {
      payment_intent: laterPaid.intent,
      amount: "100",
    });
    await applied("refund.created", laterRefund.id);
    const laterRemoved = await rowWhere(
      account,
      later.server.serverId,
      "server deleted",
      (row) => row.desired_state === "deleted",
    );
    record(
      "refund",
      "a refund of a cancelled plan deletes the server",
      laterRemoved.desired_state === "deleted",
      laterRemoved,
    );
    if (sales) {
      const recorded = facts(paid.invoice);
      record(
        "refund",
        "a refund is a payment_refunded sales fact",
        recorded.some((fact) => fact.source_key === `refund:${partial.id}:succeeded`),
        recorded,
      );
    } else {
      print("SKIP [refund] sales facts: the Worker has no OpenPanel client");
    }
    const second = await account.createServer("Refund fails");
    await account.useCard("pm_card_refundFail");
    const secondSub = await account.pay(second.server.serverId);
    await provisioned(account, second.server.serverId);
    const secondPaid = await paymentIntent(secondSub);
    const failing = await stripe("POST", "/v1/refunds", refundSchema, {
      payment_intent: secondPaid.intent,
      amount: "100",
    });
    await applied("refund.failed", failing.id, 180_000);
    const failedRow = account.row(second.server.serverId);
    record(
      "refund",
      "a failed refund keeps the plan and the server",
      (await account.plan(secondSub))?.status === "active" && failedRow?.desired_state === "running",
      { row: failedRow },
    );
    if (sales) {
      const recorded = facts(secondPaid.invoice);
      record(
        "refund",
        "a failed refund is a refund_failed fact",
        recorded.some((fact) => fact.source_key === `refund:${failing.id}:failed`),
        recorded,
      );
    }
  },

  async dispute(account) {
    const { server } = await account.createServer("Dispute");
    await account.useCard("pm_card_createDispute");
    const sub = await account.pay(server.serverId);
    const paid = await paymentIntent(sub);
    const sales = await recordsSales(paid.invoice);
    const disputed = await waitFor("dispute", async () => {
      const list = await stripe("GET", "/v1/disputes", disputeListSchema, { payment_intent: paid.intent });
      return list.data[0] ?? null;
    });
    await applied("charge.dispute.created", disputed.id);
    const removed = await rowWhere(
      account,
      server.serverId,
      "server deleted",
      (row) => row.desired_state === "deleted",
    );
    const stripeSub = await subscription(sub);
    record(
      "dispute",
      "a dispute in the first 30 days of the subscription cancels the plan and deletes the server",
      stripeSub.status === "canceled" && removed.desired_state === "deleted",
      { dispute: disputed.status, stripeStatus: stripeSub.status, row: removed },
    );
    const old = await account.createServer("Dispute after 30 days");
    const oldSub = await account.pay(old.server.serverId, 40);
    const oldPaid = await paymentIntent(oldSub);
    const oldDisputed = await waitFor("dispute", async () => {
      const list = await stripe("GET", "/v1/disputes", disputeListSchema, { payment_intent: oldPaid.intent });
      return list.data[0] ?? null;
    });
    await applied("charge.dispute.created", oldDisputed.id);
    const ended = await rowWhere(account, old.server.serverId, "plan ended", (row) => row.desired_state === "stopped");
    const oldStripeSub = await subscription(oldSub);
    record(
      "dispute",
      "a dispute of a subscription older than 30 days cancels the plan; the server stops with plan_ended and is kept",
      oldStripeSub.status === "canceled" && ended.observed_error === "plan_ended" && ended.deleted_at === null,
      { dispute: oldDisputed.status, stripeStatus: oldStripeSub.status, row: ended },
    );
    const inquiry = await account.createServer("Dispute inquiry");
    await account.useCard("pm_card_createDisputeInquiry");
    const inquirySub = await account.pay(inquiry.server.serverId);
    const inquiryPaid = await paymentIntent(inquirySub);
    const inquiryDispute = await waitFor("inquiry", async () => {
      const list = await stripe("GET", "/v1/disputes", disputeListSchema, { payment_intent: inquiryPaid.intent });
      return list.data[0] ?? null;
    });
    await applied("charge.dispute.created", inquiryDispute.id);
    const inquiryEnded = await rowWhere(
      account,
      inquiry.server.serverId,
      "plan ended after an inquiry",
      (row) => row.desired_state === "stopped",
    );
    const inquiryStripeSub = await subscription(inquirySub);
    record(
      "dispute",
      "an inquiry in the first 30 days cancels the plan; the server stops with plan_ended and is kept",
      inquiryDispute.status.startsWith("warning_") &&
        inquiryStripeSub.status === "canceled" &&
        inquiryEnded.observed_error === "plan_ended" &&
        inquiryEnded.deleted_at === null,
      { dispute: inquiryDispute.status, stripeStatus: inquiryStripeSub.status, row: inquiryEnded },
    );
    await stripe("POST", `/v1/disputes/${disputed.id}`, idSchema, {
      "evidence[uncategorized_text]": "losing_evidence",
      submit: "true",
    });
    await applied("charge.dispute.closed", disputed.id, 180_000);
    if (sales) {
      const recorded = facts(paid.invoice);
      record(
        "dispute",
        "the dispute and its loss are payment_disputed and dispute_lost facts",
        recorded.some((fact) => fact.source_key === `dispute:${disputed.id}:created`) &&
          recorded.some((fact) => fact.source_key === `dispute:${disputed.id}:lost`),
        recorded,
      );
    } else {
      print("SKIP [dispute] sales facts: the Worker has no OpenPanel client");
    }
  },

  async welcome(account) {
    const since = Date.now();
    const first = await account.createServer("Welcome");
    record("welcome", "a server that is not paid gets no welcome email", welcomeClaims(account).length === 0, null);
    const sub = await account.pay(first.server.serverId);
    await applied("customer.subscription.created", sub);
    await provisioned(account, first.server.serverId);
    const claimed = await waitFor("welcome claim", async () => welcomeClaims(account)[0]);
    record(
      "welcome",
      "the first plan of the account claims the welcome email",
      claimed.type === "welcome_email",
      claimed,
    );
    const second = await account.createServer("Welcome second");
    const secondSub = await account.pay(second.server.serverId);
    await applied("customer.subscription.created", secondSub);
    await provisioned(account, second.server.serverId);
    await stripe("DELETE", `/v1/subscriptions/${sub}`, idSchema);
    await rowWhere(account, first.server.serverId, "ended", (row) => row.desired_state === "stopped");
    await account.pay(first.server.serverId);
    await rowWhere(account, first.server.serverId, "running again", (row) => row.desired_state === "running");
    if (REMOTE_D1) {
      print("SKIP [welcome] send count: the remote Worker log is not available");
      return;
    }
    const sends = await billingEmailSends(account.api, since, "welcome email");
    record("welcome", "a second server and a renewed plan send no second welcome email", sends.length === 1, sends);
  },
  async boat(account) {
    const name = "Boat e2e";
    const { server, checkoutUrl } = await account.createServer(name);
    const serverId = server.serverId;
    let deleted = false;
    const sandbox = async (id: string) => {
      const response = await boat("GET", `/sandboxes/${id}`);
      return { status: response.status, ...sandboxSchema.safeParse(response.body).data?.sandbox };
    };
    const openPlan = () =>
      waitFor(
        "subscription stored",
        async () => {
          const [value] = d1(
            `SELECT stripe_subscription_id FROM billing_subscriptions
           WHERE server_id = ${quote(serverId)} AND status IN ('active', 'trialing') ORDER BY updated_at DESC LIMIT 1`,
            z.object({ stripe_subscription_id: z.string() }),
          );
          return value?.stripe_subscription_id;
        },
        600_000,
      );
    let pages = 0;
    const pay = async (url: string | null | undefined) => {
      if (!REAL_CHECKOUT) return account.pay(serverId);
      if (!url) throw new Error("No Checkout page");
      pages += 1;
      const returned = await payCheckout(url, new URL(account.api).origin, `boat-e2e-checkout-${pages}.png`);
      print(`Checkout paid; returned to ${returned}`);
      return openPlan();
    };
    const tick = () =>
      REMOTE_D1
        ? Promise.resolve()
        : fetch(`${account.api}/cdn-cgi/handler/scheduled?cron=*+*+*+*+*`).catch(() => null);
    const runningRow = (label: string, test: (row: Row) => boolean = () => true, timeoutMs = 600_000) =>
      waitFor(
        label,
        async () => {
          await tick();
          const row = account.row(serverId);
          return row?.observed_state === "running" && row.desired_state === "running" && test(row) ? row : null;
        },
        timeoutMs,
      );
    const serviceActive = async (sandboxId: string) => {
      const response = await boat("POST", `/sandboxes/${sandboxId}/commands`, {
        command: "systemctl is-active openbot.service; sudo -n journalctl -u openbot.service --no-pager -n 30 -o cat",
        timeoutSeconds: 60,
      });
      return commandSchema.safeParse(response.body).data?.stdout ?? "";
    };
    try {
      await pay(checkoutUrl);
      const created = await rowWhere(
        account,
        serverId,
        "sandbox",
        (row) => row.provider_sandbox_id !== null || row.observed_state === "error",
        120_000,
      );
      const sandboxId = created.provider_sandbox_id;
      record(
        "boat",
        `payment (${REAL_CHECKOUT ? "Checkout page, test card" : "subscription"}) creates one boat VM from the template`,
        sandboxId !== null,
        created,
      );
      if (!sandboxId) return;
      const running = await runningRow("running");
      record("boat", "the VM reaches running", true, running);
      const host = await waitFor(
        "claim redeemed and host published",
        async () => {
          const [value] = d1(
            `SELECT h.claim_redeemed_at, r.name AS host_name, r.device_public_key IS NOT NULL AS published
             FROM hosted_servers h
             LEFT JOIN remote_hosts r ON r.host_id = h.server_id AND r.owner_user_id = h.owner_user_id
             WHERE h.server_id = ${quote(serverId)}`,
            hostSchema,
          );
          return value?.claim_redeemed_at && value.published ? value : null;
        },
        900_000,
      );
      record(
        "boat",
        "OpenBot in the VM redeems its claim and publishes the host with the server name",
        host.host_name === name,
        host,
      );
      const output = await serviceActive(sandboxId);
      record("boat", "openbot.service is active in the VM", output.startsWith("active"), output.split("\n"));
      const restart = await boat("POST", `/sandboxes/${sandboxId}/commands`, {
        command: [
          'test -s "$HOME/.config/OpenBot/openbot-central-auth-v1.bin" || { echo "no stored session"; exit 1; }',
          "sudo -n systemctl restart openbot.service",
          "id=$(systemctl show -p InvocationID --value openbot.service)",
          "for _ in $(seq 1 30); do",
          '  if sudo -n journalctl "_SYSTEMD_INVOCATION_ID=$id" -o cat --no-pager | grep -q "could not sign in"; then',
          '    echo "sign-in failed"; exit 1',
          "  fi",
          "  sleep 2",
          "done",
          "systemctl is-active openbot.service",
        ].join("\n"),
        timeoutSeconds: 120,
      });
      const restarted = commandSchema.safeParse(restart.body).data?.stdout?.trim() ?? "";
      record("boat", "the stored session signs the server in again after a restart", restarted === "active", {
        output: restarted,
      });

      const web = await connectWeb(account, serverId, name, "boat-e2e-web-connected.png", 20 * 60_000);
      record(
        "boat",
        "the web client connects to the server over Signal, and the server reports the use",
        web.peers.some((peer) => peer.state === "connected") && web.activityReportedAfterMs !== null,
        web,
      );
      const reports = new Set(web.held.map((sample) => sample.lastActiveAt).filter((at) => at !== null));
      record(
        "boat",
        "the held web page has focus",
        web.held.length > 0 && web.held.every((sample) => sample.focused),
        web.held,
      );
      record(
        "boat",
        "a focused web client with no input keeps the server running for 20 minutes",
        web.held.length > 0 && web.held.every((sample) => sample.desiredState === "running") && reports.size >= 3,
        { reports: reports.size, held: web.held },
      );

      const idleSince = Date.now();
      const idle = await rowWhere(
        account,
        serverId,
        "idle stop",
        (row) => row.desired_state === "idle" && row.observed_state === "stopped",
        30 * 60_000,
      );
      const idleBoat = await sandbox(sandboxId);
      record(
        "boat",
        "with no use for 15 minutes the server stops and boat keeps the VM",
        idleBoat.status === 200 && idleBoat.state !== "deleted",
        { minutes: Math.round((Date.now() - idleSince) / 6_000) / 10, row: idle, boat: idleBoat },
      );
      await sleep(90_000);
      const stillIdle = account.row(serverId);
      record(
        "boat",
        "the cron and the boat webhook do not start an idle server",
        stillIdle?.desired_state === "idle" && stillIdle.observed_state === "stopped",
        stillIdle,
      );
      const woken = await account.request("POST", `v2/hosting/servers/${serverId}/wake`, {});
      const awake = await runningRow("running after wake");
      const again = await connectWeb(account, serverId, name, "boat-e2e-web-after-wake.png");
      record(
        "boat",
        "Start (wake) resumes the idle server with the same VM, and the web client connects again",
        awake.provider_sandbox_id === sandboxId && again.peers.some((peer) => peer.state === "connected"),
        { status: woken.status, row: awake, web: again },
      );

      const sub = await openPlan();
      const item = (await subscription(sub)).items.data[0]?.id;
      if (!item) throw new Error("No subscription item");
      await stripe("POST", `/v1/subscriptions/${sub}`, idSchema, {
        "items[0][id]": item,
        "items[0][price]": await priceId("pro", "month"),
        proration_behavior: "always_invoice",
      });
      const resized = await runningRow("resized", (row) => row.size === "large");
      const resizedBoat = await sandbox(sandboxId);
      const resizedWeb = await connectWeb(account, serverId, name, "boat-e2e-web-after-resize.png");
      record(
        "boat",
        "Standard to Pro: the server moves to the boat large type, and the web client connects again",
        resized.plan === "pro" &&
          resizedBoat.type === "large" &&
          resized.provider_sandbox_id === sandboxId &&
          resizedWeb.peers.some((peer) => peer.state === "connected"),
        { row: resized, boat: resizedBoat, web: resizedWeb },
      );

      await stripe("DELETE", `/v1/subscriptions/${sub}`, idSchema);
      const ended = await rowWhere(
        account,
        serverId,
        "plan ended",
        (row) => row.desired_state === "stopped" && row.observed_state === "stopped",
        600_000,
      );
      const endedBoat = await sandbox(sandboxId);
      record(
        "boat",
        "cancel: the server stops with plan_ended; the row and the VM stay",
        ended.observed_error === "plan_ended" &&
          ended.deleted_at === null &&
          endedBoat.status === 200 &&
          endedBoat.state !== "deleted",
        { row: ended, boat: endedBoat },
      );
      const refused = await account.request("POST", `v2/hosting/servers/${serverId}/wake`, {});
      record("boat", "a connect to a server whose plan ended: 402 plan_required", refused.status === 402, {
        status: refused.status,
        code: refused.code,
      });

      const renew = await account.checkout(serverId);
      await pay(renew.checkoutUrl);
      const renewed = await runningRow("renewed");
      const renewedWeb = await connectWeb(account, serverId, name, "boat-e2e-web-after-renew.png");
      record(
        "boat",
        "renew: the paid plan starts the same VM again, and the web client connects",
        renewed.provider_sandbox_id === sandboxId &&
          renewed.observed_error === null &&
          renewedWeb.peers.some((peer) => peer.state === "connected"),
        { checkout: renew.status, row: renewed, web: renewedWeb },
      );

      const removed = await account.request("DELETE", `v2/hosting/servers/${serverId}`, { confirmName: name });
      deleted = removed.status === 204;
      const gone = await waitFor(
        "VM deleted",
        async () => {
          const current = await sandbox(sandboxId);
          return current.status === 404 || current.state === "deleted" ? current : null;
        },
        180_000,
      );
      record("boat", "delete removes the VM and cancels the plan", deleted, {
        status: removed.status,
        boat: gone,
        row: account.row(serverId),
        plans: await account.billing(),
      });
    } finally {
      if (!deleted) await account.request("DELETE", `v2/hosting/servers/${serverId}`, { confirmName: name });
    }
  },

  async "license-buy"(account) {
    const price = await licensePrice(TEAM_MONTH);
    record(
      "license-buy",
      "the Team monthly Price is graduated, with the base and extra-user tiers of LICENSE_PLAN_PRICES in EUR, USD and PLN",
      licensePriceMatches(price, TEAM_MONTH),
      {
        lookupKey: price.lookup_key,
        metadata: price.metadata,
        eur: price.tiers,
        usd: price.currency_options?.usd?.tiers,
        pln: price.currency_options?.pln?.tiers,
      },
    );
    const before = await account.license();
    record(
      "license-buy",
      "an account with no license sees an available license and nothing to pay",
      before.available && before.license === null && before.used === 1,
      before,
    );
    const since = Date.now();
    const sub = await account.buyLicense(7);
    const bought = await licenseWhere(account, "license active", (state) => state.license?.status === "active");
    record(
      "license-buy",
      "7 users in EUR: the license shows Team monthly, 7 users and the list price €100",
      bought.license?.users === 7 &&
        bought.license.currency === "eur" &&
        bought.license.amount === licensePeriodAmount(TEAM_MONTH, 7, "eur") &&
        bought.license.tier === "team" &&
        bought.license.interval === "month" &&
        bought.currency === "eur",
      bought,
    );
    record(
      "license-buy",
      "Stripe charged the tiered amount for 7 users",
      (await latestInvoiceAmount(sub)) === licensePeriodAmount(TEAM_MONTH, 7, "eur"),
      await invoices(sub),
    );
    const plans = await account.billing();
    record(
      "license-buy",
      "the server plans do not show the license, and billing_subscriptions has no license row",
      plans.length === 0 && licenseInPlans(sub) === 0,
      { plans },
    );
    record(
      "license-buy",
      "a license is not a first server plan: no welcome email",
      welcomeClaims(account).length === 0,
      {
        claims: welcomeClaims(account),
      },
    );
    const claimed = await waitFor("license email claim", async () => licenseEmailClaims("welcome", sub)[0]);
    record(
      "license-buy",
      "the first payment of the license claims the license welcome email",
      claimed.type === "license_email_welcome",
      claimed,
    );
    if (REMOTE_D1) {
      print("SKIP [license-buy] send count: the remote Worker log is not available");
      return;
    }
    const sends = await waitFor("license email send", async () => {
      const lines = await billingEmailSends(account.api, since, "license email welcome");
      return lines.length > 0 ? lines : null;
    });
    record("license-buy", "the first payment sends one license welcome email", sends.length === 1, sends);
  },

  async "license-checkout"(account) {
    const opened = await account.request("POST", "v1/me/license/checkout", { users: 7, currency: "eur" });
    const url = licenseCheckoutSchema.safeParse(opened.body).data?.url ?? "";
    const session = url
      ? await stripe("GET", `/v1/checkout/sessions/${checkoutSessionId(url)}`, checkoutLinesSchema, {
          "expand[0]": "line_items",
          "expand[1]": "line_items.data.price",
        })
      : null;
    const line = session?.line_items.data[0];
    record(
      "license-checkout",
      "the Worker gives a checkout.stripe.com page for the license Price with quantity 7 in EUR",
      opened.status === 200 &&
        new URL(url).host === "checkout.stripe.com" &&
        line?.quantity === 7 &&
        line.price.lookup_key === licenseLookupKey(TEAM_MONTH) &&
        session?.currency === "eur",
      { status: opened.status, code: opened.code, session: session && { status: session.status, line } },
    );
    record(
      "license-checkout",
      "the license Checkout page adds Polish VAT on top for a buyer in Poland",
      addsPolishVat(session) && line?.price.tax_behavior === "exclusive",
      { vat: vatView(session), taxBehavior: line?.price.tax_behavior },
    );
    if (REAL_CHECKOUT) {
      const returned = await payCheckout(url, account.api, "license-e2e-checkout.png");
      const paid = await licenseWhere(account, "license paid", (state) => state.license?.status === "active", 120_000);
      record(
        "license-checkout",
        "the paid Checkout page makes an active license of 7 users",
        paid.license?.users === 7,
        {
          returned,
          license: paid.license,
        },
      );
    } else {
      await expireCheckout(url);
      await account.buyLicense(7);
      await licenseWhere(account, "license active", (state) => state.license?.status === "active");
    }
    const second = await account.request("POST", "v1/me/license/checkout", { users: 5, currency: "eur" });
    record("license-checkout", "a second license: 409 license_exists", second.status === 409, {
      status: second.status,
      code: second.code,
    });
    const tooMany = await account.request("POST", "v1/me/license/checkout", {
      users: LICENSE_MAX_USERS + 1,
      currency: "eur",
    });
    const tooFew = await account.request("POST", "v1/me/license/checkout", {
      users: LICENSE_INCLUDED_USERS - 1,
      currency: "eur",
    });
    record(
      "license-checkout",
      `${LICENSE_MAX_USERS + 1} or ${LICENSE_INCLUDED_USERS - 1} Team users: 400, because the app sells ${LICENSE_INCLUDED_USERS} to ${LICENSE_MAX_USERS}`,
      tooMany.status === 400 && tooFew.status === 400,
      { tooMany: tooMany.code, tooFew: tooFew.code },
    );
  },

  async "license-double-checkout"(account) {
    const body = { users: 5, currency: "eur" } as const;
    const pair = await Promise.all([
      account.request("POST", "v1/me/license/checkout", body),
      account.request("POST", "v1/me/license/checkout", body),
    ]);
    const third = await account.request("POST", "v1/me/license/checkout", body);
    const urls = [...pair, third].map((response) => licenseCheckoutSchema.safeParse(response.body).data?.url ?? "");
    const open = await openLicensePages(account);
    record(
      "license-double-checkout",
      "two requests at once and a third one leave one open license page, the page of the last response",
      [...pair, third].every((response) => response.status === 200) &&
        open.length === 1 &&
        urls[2] !== "" &&
        open[0] === checkoutSessionId(urls[2] ?? ""),
      {
        statuses: [...pair, third].map((response) => response.status),
        sameConcurrentPage: urls[0] === urls[1],
        returned: urls.map((url) => (url ? checkoutSessionId(url) : null)),
        open,
      },
    );

    const sub = await account.buyLicense(5);
    await licenseWhere(account, "license active", (state) => state.license?.status === "active");
    d1(`DELETE FROM licenses WHERE user_id = ${quote(account.id)}`, z.unknown());
    const before = d1(`SELECT stripe_subscription_id FROM licenses WHERE user_id = ${quote(account.id)}`, z.unknown());
    const refused = await account.request("POST", "v1/me/license/checkout", body);
    const after = await account.license();
    const left = await openLicensePages(account);
    record(
      "license-double-checkout",
      "a license in Stripe but not in D1: 409 license_exists, no open license page, and D1 has the license again",
      before.length === 0 &&
        refused.status === 409 &&
        refused.code === "license_exists" &&
        left.length === 0 &&
        after.license?.subscriptionId === sub,
      { rowsBefore: before.length, status: refused.status, code: refused.code, open: left, license: after.license },
    );
  },

  async "license-users"(account) {
    account.addServers([{ name: "Office", members: ["a", "b", "c"].map((key) => ({ key })) }]);
    const sub = await account.buyLicense(6);
    await licenseWhere(account, "license active", (state) => state.license?.users === 6);
    const invoicesBefore = (await invoices(sub)).length;
    const more = await account.request("POST", "v1/me/license/users", { users: 8 });
    const moreInvoices = await invoices(sub);
    record(
      "license-users",
      "6 → 8 users: the license shows 8, and Stripe invoices and charges the prorated amount at once",
      more.status === 200 &&
        licenseStateSchema.parse(more.body).license?.users === 8 &&
        moreInvoices.length === invoicesBefore + 1 &&
        moreInvoices[0]?.reason === "subscription_update" &&
        moreInvoices[0].status === "paid" &&
        moreInvoices[0].amount > 0,
      { status: more.status, invoices: moreInvoices },
    );
    const fewer = await account.request("POST", "v1/me/license/users", { users: 5 });
    const fewerInvoices = await invoices(sub);
    const item = await stripe(
      "GET",
      `/v1/subscriptions/${sub}`,
      z.object({ items: z.object({ data: z.array(z.object({ quantity: z.number() })) }) }),
    );
    record(
      "license-users",
      "8 → 5 users: no new invoice and no refund; the Stripe quantity is 5 for the next invoice",
      fewer.status === 200 && fewerInvoices.length === moreInvoices.length && item.items.data[0]?.quantity === 5,
      { status: fewer.status, invoices: fewerInvoices, quantity: item.items.data[0]?.quantity },
    );
    const inUse = await account.request("POST", "v1/me/license/users", { users: 3 });
    record("license-users", "3 users while 4 people use it: 409 license_users_in_use", inUse.status === 409, {
      status: inUse.status,
      code: inUse.code,
    });
    const over = await account.request("POST", "v1/me/license/users", { users: LICENSE_MAX_USERS + 1 });
    record("license-users", `${LICENSE_MAX_USERS + 1} users: 400`, over.status === 400, {
      status: over.status,
      code: over.code,
    });
    await account.useCard("pm_card_chargeCustomerFail");
    const declined = await account.request("POST", "v1/me/license/users", { users: 9 });
    const after = await account.license();
    record(
      "license-users",
      "an increase with a failing card: 402 license_payment_failed, and the license keeps 5 users",
      declined.status === 402 && declined.code === "license_payment_failed" && after.license?.users === 5,
      { status: declined.status, code: declined.code, users: after.license?.users },
    );
    await account.useCard("pm_card_visa");
    const paidBack = await account.request("POST", "v1/me/license/users", { users: 7 });
    const paidBackInvoices = await invoices(sub);
    record(
      "license-users",
      "5 → 7 users in the period that paid for 8: no new invoice",
      paidBack.status === 200 && paidBackInvoices.length === moreInvoices.length,
      { status: paidBack.status, invoices: paidBackInvoices },
    );
    const extra = await account.request("POST", "v1/me/license/users", { users: 9 });
    const extraInvoices = await invoices(sub);
    record(
      "license-users",
      "7 → 9 users: one paid invoice for the 9th user only, less than the 6 → 8 invoice",
      extra.status === 200 &&
        licenseStateSchema.parse(extra.body).license?.users === 9 &&
        extraInvoices.length === paidBackInvoices.length + 1 &&
        extraInvoices[0]?.status === "paid" &&
        extraInvoices[0].amount > 0 &&
        extraInvoices[0].amount < (moreInvoices[0]?.amount ?? 0),
      { status: extra.status, invoices: extraInvoices },
    );
    await account.useCard("pm_card_authenticationRequired");
    const oldClient = await account.request("POST", "v1/me/license/users", { users: 10 });
    const afterOldClient = await account.license();
    record(
      "license-users",
      "an increase that the bank must confirm, from a client without the payment page: 402 license_payment_confirmation, and the license keeps 9 users",
      oldClient.status === 402 &&
        oldClient.code === "license_payment_confirmation" &&
        afterOldClient.license?.users === 9,
      { status: oldClient.status, code: oldClient.code, users: afterOldClient.license?.users },
    );
    const confirm = await account.request("POST", "v1/me/license/users", { users: 10, confirmPayment: true });
    const paymentUrl = z.object({ paymentUrl: z.string() }).safeParse(confirm.body).data?.paymentUrl ?? null;
    const confirmInvoices = await invoices(sub);
    record(
      "license-users",
      "an increase that the bank must confirm: 200 with the Stripe invoice page, an open invoice, and the license keeps 9 users until the payment",
      confirm.status === 200 &&
        paymentUrl?.startsWith("https://invoice.stripe.com/") === true &&
        licenseStateSchema.parse(confirm.body).license?.users === 9 &&
        confirmInvoices[0]?.status === "open",
      { status: confirm.status, paymentUrl, invoices: confirmInvoices },
    );
  },

  async "license-limit"(account) {
    account.addServers([
      { name: "Office", members: [{ key: "a" }] },
      { name: "Studio", members: [{ key: "b" }, { key: "gone", active: false }] },
      { name: "Shop", members: [{ key: "c" }] },
      { name: "Lab", members: [{ key: "lab" }] },
    ]);
    await account.buyLicense(5);
    await licenseWhere(account, "license active", (state) => state.license?.users === 5 && state.used === 5);
    const refused = await account.memberJoins("new", 0);
    record(
      "license-limit",
      "5 of 5 users: a new person cannot join, 409 license_users_full",
      refused.status === 409 && refused.code === "license_users_full",
      { status: refused.status, code: refused.code },
    );
    const counted = await account.memberJoins("lab", 0);
    record("license-limit", "5 of 5 users: a member of another server of the owner joins", counted.status === 200, {
      status: counted.status,
      code: counted.code,
    });
    const [gone] = d1(
      `SELECT membership_id FROM remote_memberships
        WHERE host_id = ${quote(`e2e-${account.scenario}-1`)} AND user_id = ${quote(account.memberId("gone"))}`,
      z.object({ membership_id: z.string() }),
    );
    const reactivate = () =>
      account.request("PATCH", `v2/remote/hosts/e2e-${account.scenario}-1/members/${gone?.membership_id}`, {
        role: "member",
        reactivate: true,
      });
    const reactivated = await reactivate();
    record(
      "license-limit",
      "5 of 5 users: the owner cannot reactivate a removed member, 409 license_users_full",
      reactivated.status === 409 && reactivated.code === "license_users_full",
      { status: reactivated.status, code: reactivated.code },
    );
    const more = await account.request("POST", "v1/me/license/users", { users: 6 });
    const joined = await account.memberJoins("new", 2);
    const state = await account.license();
    record(
      "license-limit",
      "after the owner adds a user to the license, the new person joins and uses it",
      more.status === 200 && joined.status === 200 && state.used === 6,
      { users: more.status, join: joined.status, code: joined.code, used: state.used },
    );
    const again = await reactivate();
    record(
      "license-limit",
      "6 of 6 users: the reactivation is refused again",
      again.status === 409 && again.code === "license_users_full",
      { status: again.status, code: again.code },
    );
  },

  async "license-count"(account) {
    account.addServers([
      { name: "Office", members: [{ key: "shared" }, { key: "office" }, { key: "gone", active: false }] },
      { name: "Lab", members: [{ key: "shared" }, { key: "lab" }] },
    ]);
    const state = await account.license();
    const shared = state.users.find((user) => user.email === `${account.memberId("shared")}@example.com`);
    record(
      "license-count",
      "the owner plus 3 distinct active members: used is 4; a revoked member and the owner's memberships do not count",
      state.used === 4 && state.users.filter((user) => user.owner).length === 1,
      { used: state.used, users: state.users },
    );
    record(
      "license-count",
      "a member of two servers is one user with both server names",
      shared?.servers.length === 2 && shared.servers.includes("Office") && shared.servers.includes("Lab"),
      shared,
    );
    const before = await account.memberLicense("office");
    await account.buyLicense(5);
    await licenseWhere(account, "license active", (current) => current.license?.status === "active");
    const covered = await account.memberLicense("office");
    record(
      "license-count",
      "a member sees the owner's license only when it is open, and buys nothing",
      before.coveredBy.length === 0 &&
        covered.coveredBy.some((entry) => entry.ownerEmail === `${account.id}@example.com`) &&
        covered.license === null,
      { before: before.coveredBy, after: covered.coveredBy },
    );
    const revoked = await account.memberLicense("gone");
    record("license-count", "a revoked member is not covered", revoked.coveredBy.length === 0, revoked.coveredBy);
  },

  async "license-renewal"(account) {
    const since = Date.now();
    const sub = await account.buyLicense(5);
    await licenseWhere(account, "license active", (state) => state.license?.status === "active");
    const cancel = await account.request("POST", "v1/me/license/renewal", { cancel: true });
    const cancelled = licenseStateSchema.parse(cancel.body);
    record(
      "license-renewal",
      "cancel: the license ends at the period end, and Stripe has cancel_at_period_end",
      cancel.status === 200 &&
        cancelled.license?.cancelAtPeriodEnd === true &&
        (await subscription(sub)).cancel_at_period_end,
      cancelled.license,
    );
    const renew = await account.request("POST", "v1/me/license/renewal", { cancel: false });
    record(
      "license-renewal",
      "renew: the license continues",
      renew.status === 200 && licenseStateSchema.parse(renew.body).license?.cancelAtPeriodEnd === false,
      { status: renew.status },
    );
    await account.request("POST", "v1/me/license/renewal", { cancel: true });
    await account.advance(32);
    const ended = await licenseWhere(
      account,
      "license ended",
      (state) => state.license?.status === "canceled",
      120_000,
    );
    record(
      "license-renewal",
      "at the period end the license ends and stays in the state as ended",
      true,
      ended.license,
    );
    const endedClaim = await waitFor("license ended claim", async () => licenseEmailClaims("ended", sub)[0]);
    record(
      "license-renewal",
      "the end of a paid license claims the license ended email",
      endedClaim.type === "license_email_ended",
      endedClaim,
    );
    if (REMOTE_D1) {
      print("SKIP [license-renewal] send count: the remote Worker log is not available");
    } else {
      const ends = await waitFor("license ended send", async () => {
        const lines = await billingEmailSends(account.api, since, "license email ended");
        return lines.length > 0 ? lines : null;
      });
      const sends = await billingEmailSends(account.api, since, "license email");
      record(
        "license-renewal",
        "a cancel and a renew send no email; the end sends one ended email; no second welcome email",
        ends.length === 1 && sends.length === 2 && licenseEmailClaims("welcome", sub).length === 1,
        { sends, claims: licenseEmailClaims("welcome", sub) },
      );
    }
    const again = await account.request("POST", "v1/me/license/checkout", { users: 5, currency: "eur" });
    const url = licenseCheckoutSchema.safeParse(again.body).data?.url;
    record("license-renewal", "an ended license: the account can buy a new one", again.status === 200 && Boolean(url), {
      status: again.status,
      code: again.code,
    });
    if (url) await expireCheckout(url);
    const noLicense = await account.request("POST", "v1/me/license/users", { users: 6 });
    record("license-renewal", "change users of an ended license: 404 no_license", noLicense.status === 404, {
      status: noLicense.status,
      code: noLicense.code,
    });
  },

  async "license-failed-renewal"(account) {
    const since = Date.now();
    const sub = await account.buyLicense(5);
    const bought = await licenseWhere(account, "license active", (state) => state.license?.status === "active");
    const firstPeriodEnd = bought.license?.currentPeriodEnd ?? 0;
    await account.advance(32);
    const renewed = await waitFor("paid renewal", async () => {
      const list = await invoices(sub);
      return list.find((invoice) => invoice.reason === "subscription_cycle" && invoice.status === "paid") ?? null;
    });
    if (!REMOTE_D1) {
      await licenseWhere(account, "renewal stored", (state) => (state.license?.currentPeriodEnd ?? 0) > firstPeriodEnd);
      const sends = await billingEmailSends(account.api, since, "license email");
      record(
        "license-failed-renewal",
        "a paid renewal sends no license email",
        sends.length === 1 && sends.every((line) => line.includes("license email welcome")),
        { invoice: renewed, sends },
      );
    }
    await account.useCard("pm_card_chargeCustomerFail");
    await account.advance(32);
    const due = await licenseWhere(account, "past_due", (state) => state.license?.status === "past_due", 120_000);
    record("license-failed-renewal", "a failed renewal shows the license as past_due", true, due.license);
    const unpaid = (await subscription(sub)).latest_invoice ?? "";
    const failedClaim = await waitFor(
      "payment failed claim",
      async () => licenseEmailClaims("payment_failed", unpaid)[0],
    );
    record(
      "license-failed-renewal",
      "the failed renewal invoice claims one payment failed email",
      failedClaim.type === "license_email_payment_failed",
      failedClaim,
    );
    const second = await account.request("POST", "v1/me/license/checkout", { users: 5, currency: "eur" });
    record("license-failed-renewal", "a past_due license is open: no second license", second.status === 409, {
      status: second.status,
      code: second.code,
    });
    const good = await account.useCard("pm_card_visa");
    const current = await subscription(sub);
    if (!current.latest_invoice) throw new Error("No open invoice");
    await stripe("POST", `/v1/invoices/${current.latest_invoice}/pay`, idSchema, { payment_method: good });
    const recovered = await licenseWhere(account, "active again", (state) => state.license?.status === "active");
    record("license-failed-renewal", "paying the open invoice makes the license active again", true, recovered.license);
    if (REMOTE_D1) {
      print("SKIP [license-failed-renewal] send count: the remote Worker log is not available");
      return;
    }
    const failed = await waitFor("license payment failed send", async () => {
      const lines = await billingEmailSends(account.api, since, "license email payment_failed");
      return lines.length > 0 ? lines : null;
    });
    const sends = await billingEmailSends(account.api, since, "license email");
    record(
      "license-failed-renewal",
      "one payment failed email for the invoice; the payment after it sends no welcome or ended email",
      failed.length === 1 && sends.length === 2 && licenseEmailClaims("ended", sub).length === 0,
      { sends },
    );
  },

  async "license-trial-failed"(account) {
    const trialEnd = Math.floor(Date.now() / 1_000) + 3 * DAY;
    const sub = await account.buyLicense(1, "eur", STARTER_MONTH, trialEnd * 1_000);
    await licenseWhere(account, "license trialing", (state) => state.license?.status === "trialing");
    await account.useCard("pm_card_chargeCustomerFail");
    await account.advanceTo(trialEnd + 60, "trial end +1m");
    const activeEvent = await applied("customer.subscription.updated", sub, 120_000, "active");
    const pending = await account.license();
    const pendingInvoices = await invoices(sub);
    const pendingCredits = licenseCreditGrants(sub);
    record(
      "license-trial-failed",
      "before Stripe charges the trial end invoice, the license stays trialing, with no welcome email and no credits",
      pending.license?.status === "trialing" &&
        pendingInvoices.some((invoice) => invoice.reason === "subscription_cycle" && invoice.status === "draft") &&
        licenseEmailClaims("welcome", sub).length === 0 &&
        pendingCredits.length === 0,
      { event: activeEvent, license: pending.license, invoices: pendingInvoices, credits: pendingCredits },
    );
    await account.advance(4);
    const due = await licenseWhere(account, "past_due", (state) => state.license?.status === "past_due", 120_000);
    const unpaid = (await subscription(sub)).latest_invoice ?? "";
    const failedClaim = await waitFor(
      "payment failed claim",
      async () => licenseEmailClaims("payment_failed", unpaid)[0],
    );
    record(
      "license-trial-failed",
      "a failed first payment at the trial end claims one payment failed email and no welcome email",
      failedClaim.type === "license_email_payment_failed" && licenseEmailClaims("welcome", sub).length === 0,
      { license: due.license, claim: failedClaim },
    );
    const good = await account.useCard("pm_card_visa");
    await stripe("POST", `/v1/invoices/${unpaid}/pay`, idSchema, { payment_method: good });
    await licenseWhere(account, "active", (state) => state.license?.status === "active");
    const welcome = await waitFor("license welcome claim", async () => licenseEmailClaims("welcome", sub)[0]);
    record(
      "license-trial-failed",
      "the first payment after a failed trial end claims the welcome email, and no ended email",
      welcome.type === "license_email_welcome" && licenseEmailClaims("ended", sub).length === 0,
      { welcome, ended: licenseEmailClaims("ended", sub) },
    );
  },

  async "license-currency"(account) {
    const { server } = await account.createServer("Currency");
    const planSub = await account.pay(server.serverId);
    await planWhere(account, planSub, "plan", () => true);
    const state = await account.license();
    record(
      "license-currency",
      "an account with an EUR server plan has its license currency locked to EUR",
      state.currency === "eur",
      {
        currency: state.currency,
      },
    );
    const usd = await account.request("POST", "v1/me/license/checkout", { users: 5, currency: "usd" });
    record("license-currency", "a USD license: 409 license_currency", usd.status === 409, {
      status: usd.status,
      code: usd.code,
    });
    const eur = await account.request("POST", "v1/me/license/checkout", { users: 5, currency: "eur" });
    const url = licenseCheckoutSchema.safeParse(eur.body).data?.url;
    record("license-currency", "an EUR license gives a Checkout page", eur.status === 200 && Boolean(url), {
      status: eur.status,
    });
    if (url) await expireCheckout(url);
  },

  async "license-isolation"(account) {
    const { server } = await account.createServer("Isolation");
    const planSub = await account.pay(server.serverId);
    const row = await provisioned(account, server.serverId);
    const planBefore = await planWhere(account, planSub, "plan", () => true);
    const claims = welcomeClaims(account).length;
    const licenseSub = await account.buyLicense(7);
    await licenseWhere(account, "license active", (state) => state.license?.status === "active");
    const plans = await account.billing();
    const rowAfter = account.row(server.serverId);
    record(
      "license-isolation",
      "a license next to a server plan: the plan list, the plan and the server do not change",
      plans.length === 1 &&
        plans[0]?.subscriptionId === planSub &&
        plans[0].plan === planBefore.plan &&
        plans[0].status === planBefore.status &&
        rowAfter?.desired_state === row.desired_state &&
        rowAfter.plan === row.plan &&
        licenseInPlans(licenseSub) === 0,
      { plans, rowBefore: row, rowAfter },
    );
    record("license-isolation", "the license sends no second welcome email", welcomeClaims(account).length === claims, {
      before: claims,
      after: welcomeClaims(account).length,
    });
    await stripe("DELETE", `/v1/subscriptions/${planSub}`, idSchema);
    const ended = await rowWhere(
      account,
      server.serverId,
      "plan ended",
      (current) => current.desired_state === "stopped",
    );
    const license = await account.license();
    record(
      "license-isolation",
      "the server plan ends: the server stops with plan_ended, and the license stays active",
      ended.observed_error === "plan_ended" && license.license?.status === "active",
      { row: ended, license: license.license },
    );
    await stripe("DELETE", `/v1/subscriptions/${licenseSub}`, idSchema);
    const licenseEnded = await licenseWhere(account, "license ended", (state) => state.license?.status === "canceled");
    const stillStopped = account.row(server.serverId);
    record(
      "license-isolation",
      "the license ends: the server row does not change",
      stillStopped?.desired_state === "stopped" && stillStopped.deleted_at === null,
      { license: licenseEnded.license, row: stillStopped },
    );
  },

  async "license-prices"() {
    for (const plan of LICENSE_PLANS) {
      const price = await licensePrice(plan);
      record(
        "license-prices",
        `${licenseLookupKey(plan)}: an active Price of the ${plan.tier} tier, each ${plan.interval}, bundle ${plan.bundle}, with the amounts of LICENSE_PLAN_PRICES in EUR, USD and PLN`,
        licensePriceMatches(price, plan),
        {
          id: price.id,
          active: price.active,
          lookupKey: price.lookup_key,
          interval: price.recurring?.interval ?? null,
          metadata: price.metadata,
          unitAmount: price.unit_amount,
          tiers: price.tiers ?? null,
          currencyOptions: price.currency_options ?? null,
        },
      );
    }
    const keys = LICENSE_PLANS.map(licenseLookupKey);
    const parsed = LICENSE_LOOKUP_KEYS.map((key) => ({ key, parsed: parseBillingLookupKey(key) }));
    record(
      "license-prices",
      "the 8 license keys are the released Team monthly key and 7 new keys, and none is a server plan key",
      keys.join(",") ===
        [
          "openbot_license_starter_month",
          "openbot_license_starter_bundle_month",
          "openbot_license_starter_year",
          "openbot_license_starter_bundle_year",
          "openbot_license_month",
          "openbot_license_bundle_month",
          "openbot_license_year",
          "openbot_license_bundle_year",
        ].join(",") && parsed.every((entry) => entry.parsed === null),
      { keys, parsed },
    );
  },

  async "license-starter"(account) {
    account.addServers([{ name: "Solo", members: [] }]);
    const sub = await account.buyLicense(1, "eur", STARTER_MONTH);
    const bought = await licenseWhere(account, "license active", (state) => state.license?.status === "active");
    const paid = await invoices(sub);
    const amount = licensePeriodAmount(STARTER_MONTH, 1, "eur");
    record(
      "license-starter",
      "Starter in EUR: the license shows the starter tier, monthly, 1 user and €10, and Stripe charged €10",
      bought.license?.tier === "starter" &&
        bought.license.interval === "month" &&
        bought.license.users === 1 &&
        bought.license.amount === amount &&
        bought.used === 1 &&
        bought.bundle === false &&
        bought.license.bundle === false &&
        paid[0]?.amount === amount,
      {
        license: bought.license,
        used: bought.used,
        bundle: bought.bundle,
        invoices: paid,
        row: licenseRow(sub),
      },
    );
    const more = await account.request("POST", "v1/me/license/users", { users: 6 });
    const after = await account.license();
    record(
      "license-starter",
      "a Starter license cannot change its users: 409 license_one_user, and the license keeps 1 user",
      more.status === 409 && more.code === "license_one_user" && after.license?.users === 1,
      { status: more.status, code: more.code, users: after.license?.users },
    );
    const refused = await account.memberJoins("new", 0);
    const memberLimit = await hostMemberLimit(account, `e2e-${account.scenario}-0`);
    record(
      "license-starter",
      "1 of 1 users: the host list shows 1, and a member cannot join the owner's server, 409 license_users_full",
      memberLimit === 1 && refused.status === 409 && refused.code === "license_users_full",
      { memberLimit, status: refused.status, code: refused.code },
    );
  },

  async "license-bundle-align"(account) {
    const before = await account.license();
    const { server } = await account.createServer("Bundle");
    const planSub = await account.pay(server.serverId);
    await planWhere(account, planSub, "plan", () => true);
    const bundled = await licenseWhere(account, "bundle price", (state) => state.bundle === true);
    record(
      "license-bundle-align",
      "an account with no server plan has no bundle price, and a server plan gives it",
      before.bundle === false && bundled.bundle === true,
      { before: before.bundle, after: bundled.bundle },
    );
    const opened = await account.request("POST", "v1/me/license/checkout", {
      users: 1,
      currency: "eur",
      tier: "starter",
    });
    const url = licenseCheckoutSchema.safeParse(opened.body).data?.url ?? "";
    const session = url ? await licenseSession(url) : null;
    const line = session?.line_items.data[0];
    record(
      "license-bundle-align",
      "a Starter checkout gives a page for the Starter bundle Price, 1 user, with the bundle metadata",
      opened.status === 200 &&
        line?.quantity === 1 &&
        line.price.lookup_key === licenseLookupKey(STARTER_BUNDLE_MONTH) &&
        session?.metadata?.[LICENSE_METADATA.tier] === "starter" &&
        session.metadata[LICENSE_METADATA.interval] === "month" &&
        session.metadata[LICENSE_METADATA.bundle] === "true",
      { status: opened.status, code: opened.code, line, metadata: session?.metadata ?? null },
    );
    if (url) await expireCheckout(url);
    const sub = await account.buyLicense(1, "eur", STARTER_BUNDLE_MONTH);
    const bought = await licenseWhere(account, "license active", (state) => state.license?.status === "active");
    const paid = await invoices(sub);
    const bundleAmount = licensePeriodAmount(STARTER_BUNDLE_MONTH, 1, "eur");
    record(
      "license-bundle-align",
      "the license is Starter with the bundle at €8, and Stripe charged €8",
      bought.license?.tier === "starter" &&
        bought.license.bundle === true &&
        bought.license.amount === bundleAmount &&
        paid[0]?.amount === bundleAmount,
      { license: bought.license, invoices: paid },
    );

    await stripe("DELETE", `/v1/subscriptions/${planSub}`, idSchema);
    await rowWhere(account, server.serverId, "plan ended", (row) => row.desired_state === "stopped");
    const moved = await waitFor(
      "license on the Starter Price",
      async () => {
        const item = await licenseItem(sub);
        return item?.price.lookup_key === licenseLookupKey(STARTER_MONTH) ? item : null;
      },
      120_000,
    ).catch(() => null);
    const starter = await licenseWhere(account, "no bundle", (state) => state.license?.bundle === false, 30_000).catch(
      () => null,
    );
    const afterMove = await invoices(sub);
    const starterAmount = licensePeriodAmount(STARTER_MONTH, 1, "eur");
    record(
      "license-bundle-align",
      "the server plan ends: alignBundlePrice moves the subscription item to the Starter Price with no new invoice, and the state shows the Starter tier at €10 and no bundle",
      moved !== null &&
        starter?.license?.tier === "starter" &&
        starter.license.amount === starterAmount &&
        starter.bundle === false &&
        afterMove.length === paid.length,
      { item: moved, license: starter?.license ?? null, bundle: starter?.bundle, invoices: afterMove },
    );
    await account.advance(32);
    const renewed = await waitFor(
      "license renewal invoice",
      async () => {
        const list = await invoices(sub);
        return list.length > afterMove.length && list[0]?.status === "paid" ? list : null;
      },
      120_000,
    );
    record(
      "license-bundle-align",
      "the test clock passes the period end: the renewal invoice is the Starter price, €10",
      renewed[0]?.reason === "subscription_cycle" && renewed[0].amount === starterAmount,
      { invoices: renewed },
    );
  },

  async "order-bundle"(account) {
    if ((await account.license()).trialEnd !== undefined) {
      print("SKIP [order-bundle] the Worker sells the license promotion: start it with LICENSE_TRIAL_END=");
      return;
    }
    const team = (users: number): LicenseOrder => ({ tier: "team", users });
    const standardMembers = memberLimitForPlan("standard");
    const starterPlan = await account.orderServer("Solo server", "starter", team(LICENSE_INCLUDED_USERS));
    const tooMany = await account.orderServer("Big server", "standard", team(standardMembers + 1));
    const licenseRefused = (response: { status: number; body: unknown }) =>
      response.status === 400 &&
      z.object({ error: z.object({ code: z.string(), message: z.string() }) }).safeParse(response.body).data?.error
        .message === "The license is invalid.";
    record(
      "order-bundle",
      `a Team license on a Starter server, and ${standardMembers + 1} Team users on a ${standardMembers}-member Standard server: 400, the license is invalid`,
      licenseRefused(starterPlan) && licenseRefused(tooMany),
      { starter: starterPlan.body, tooMany: tooMany.body },
    );

    const order = team(4);
    const opened = await account.orderServer("Order server", "standard", order);
    const created = createdSchema.safeParse(opened.body).data;
    const session = created?.checkoutUrl ? await licenseSession(created.checkoutUrl) : null;
    const lines = session?.line_items.data ?? [];
    const serverLine = lines.find((line) => line.price.lookup_key === "openbot_standard_month");
    const licenseLine = lines.find((line) => line.price.lookup_key === licenseLookupKey(TEAM_BUNDLE_MONTH));
    record(
      "order-bundle",
      "a Standard server with a Team order of 4 users: 201 and one Checkout page with 2 lines, the server Price and the Team bundle Price for 4 users",
      opened.status === 201 &&
        lines.length === 2 &&
        serverLine?.quantity === 1 &&
        licenseLine?.quantity === order.users,
      { status: opened.status, code: opened.code, lines },
    );
    record(
      "order-bundle",
      "the order Checkout page adds Polish VAT on top of both Prices for a buyer in Poland",
      addsPolishVat(session) && lines.length > 0 && lines.every((line) => line.price.tax_behavior === "exclusive"),
      { vat: vatView(session), taxBehavior: lines.map((line) => line.price.tax_behavior) },
    );
    if (!created) return;

    const serverId = created.server.serverId;
    const planSub = await account.payOrder(serverId, "standard", order);
    const first = await invoices(planSub);
    const serverPrice = await stripe(
      "GET",
      `/v1/prices/${await priceId("standard", "month")}`,
      z.object({ unit_amount: z.number().nullable() }),
    );
    const licenseAmount = licensePeriodAmount(TEAM_BUNDLE_MONTH, order.users, "eur");
    record(
      "order-bundle",
      "one invoice charges the server and the license together",
      first.length === 1 && first[0]?.amount === (serverPrice.unit_amount ?? 0) + licenseAmount,
      { invoices: first, serverAmount: serverPrice.unit_amount, licenseAmount },
    );

    const licensed = await licenseWhere(
      account,
      "split license active",
      (state) => state.license?.status === "active" && state.license.subscriptionId !== planSub,
      120_000,
    );
    const licenseSub = licensed.license?.subscriptionId ?? "";
    const split = await stripe(
      "GET",
      `/v1/subscriptions/${licenseSub}`,
      z.object({ metadata: z.record(z.string(), z.string()) }),
    );
    const left = await waitFor(
      "no license item on the server plan",
      async () => ((await licenseItem(planSub)) === null ? "removed" : null),
      60_000,
    ).catch(() => null);
    const splitInvoices = await invoices(licenseSub);
    record(
      "order-bundle",
      "the license moves to its own subscription: Team, 4 users, the bundle amount, the server subscription named in its metadata, no charge, and no license item on the server plan",
      licensed.license?.tier === "team" &&
        licensed.license.bundle === true &&
        licensed.license.users === order.users &&
        licensed.license.amount === licenseAmount &&
        licensed.bundle === true &&
        split.metadata[LICENSE_METADATA.orderSubscription] === planSub &&
        splitInvoices.every((invoice) => invoice.amount === 0) &&
        left !== null,
      { license: licensed.license, metadata: split.metadata, invoices: splitInvoices, removed: left },
    );
    const plan = await planWhere(account, planSub, "server plan active", (entry) => entry.status === "active");
    record(
      "order-bundle",
      "the server plan stays active and renews on the same day as the license",
      plan.plan === "standard" && plan.currentPeriodEnd === licensed.license?.currentPeriodEnd,
      { plan, license: licensed.license },
    );

    const invoice = (await subscription(planSub)).latest_invoice;
    if (invoice && (await recordsSales(invoice))) {
      const recorded = facts(invoice).map((fact) => ({ ...fact, attributes: factAttributes(fact.attributes_json) }));
      const paidFacts = recorded.filter((fact) => fact.fact_type === "payment_succeeded");
      record(
        "order-bundle",
        "the order payment gives 2 sales facts: the server and the license",
        paidFacts.some((fact) => fact.attributes?.product === "server") &&
          paidFacts.some((fact) => fact.attributes?.product === "license"),
        recorded,
      );
    } else {
      print("SKIP [order-bundle] sales facts: the Worker has no OpenPanel client");
    }

    const again = await account.orderServer("Second server", "standard", order);
    record(
      "order-bundle",
      "a second server order with a license: 409 license_exists",
      again.status === 409 && again.code === "license_exists",
      { status: again.status, code: again.code },
    );

    await account.advance(32);
    const renewed = await waitFor(
      "license renewal invoice",
      async () => {
        const list = await invoices(licenseSub);
        return list.length > splitInvoices.length && list[0]?.status === "paid" ? list : null;
      },
      120_000,
    );
    record(
      "order-bundle",
      "the test clock passes the period end: the license renews at the Team bundle amount for 4 users",
      renewed[0]?.reason === "subscription_cycle" && renewed[0].amount === licenseAmount,
      { invoices: renewed },
    );
  },

  async "license-team-year"(account) {
    const sub = await account.buyLicense(7, "eur", TEAM_YEAR);
    const bought = await licenseWhere(account, "license active", (state) => state.license?.status === "active");
    const periodEnd = bought.license?.currentPeriodEnd ?? 0;
    record(
      "license-team-year",
      "7 users yearly in EUR: the state shows Team, yearly, 7 users, a twelfth of the year as the monthly amount, and a period of about a year",
      bought.license?.tier === "team" &&
        bought.license.interval === "year" &&
        bought.license.users === 7 &&
        bought.license.amount === licenseMonthlyAmount(TEAM_YEAR, 7, "eur") &&
        periodEnd - Date.now() > 300 * DAY * 1_000,
      bought.license,
    );
    const paid = await invoices(sub);
    record(
      "license-team-year",
      "Stripe charged the yearly amount of licensePeriodAmount for 7 users",
      paid[0]?.amount === licensePeriodAmount(TEAM_YEAR, 7, "eur"),
      paid,
    );
    const row = licenseRow(sub);
    record(
      "license-team-year",
      "D1 stores the tier team and the interval year",
      row?.tier === "team" && row.billing_interval === "year",
      row,
    );
    const invoice = (await subscription(sub)).latest_invoice;
    if (invoice && (await recordsSales(invoice))) {
      const recorded = facts(invoice);
      record(
        "license-team-year",
        "the payment sales fact is a license with the interval year",
        recorded.some((fact) => {
          const attributes = factAttributes(fact.attributes_json);
          return (
            fact.fact_type === "payment_succeeded" &&
            attributes?.product === "license" &&
            attributes.interval === "year"
          );
        }),
        recorded,
      );
    } else {
      print("SKIP [license-team-year] sales facts: the Worker has no OpenPanel client");
    }
  },

  async invite(account) {
    const referrers = quote(`${account.id}-referrer%`);
    const referrer = `${account.id}-referrer-${randomBytes(4).toString("hex")}`;
    const friend = quote(account.id);
    const now = Date.now();
    const leftCustomers = d1(
      `SELECT stripe_customer_id FROM billing_customers WHERE user_id LIKE ${referrers}`,
      z.object({ stripe_customer_id: z.string() }),
    );
    for (const row of leftCustomers)
      await stripe("DELETE", `/v1/customers/${row.stripe_customer_id}`, idSchema).catch(() => null);
    d1(
      [
        `DELETE FROM referral_reversals WHERE invoice_id IN (
           SELECT invoice_id FROM referral_credits WHERE referred_user_id = ${friend})`,
        `DELETE FROM referral_credits WHERE referred_user_id = ${friend}`,
        `DELETE FROM referrals WHERE referred_user_id = ${friend}`,
        `DELETE FROM referral_codes WHERE user_id LIKE ${referrers}`,
        `DELETE FROM billing_customers WHERE user_id LIKE ${referrers}`,
        `DELETE FROM users WHERE id LIKE ${referrers}`,
        `INSERT OR IGNORE INTO users(id, identity_key, email, name, created_at, updated_at)
         VALUES (${quote(referrer)}, ${quote(`e2e:${referrer}`)}, ${quote(`${referrer}@example.com`)},
                 'Stripe e2e referrer', ${now}, ${now})`,
        `INSERT INTO referral_codes(user_id, code, created_at)
         VALUES (${quote(referrer)}, ${quote(randomBytes(6).toString("hex").slice(0, 8))}, ${now})`,
        `INSERT INTO referrals(referred_user_id, referrer_user_id, created_at) VALUES (${friend}, ${quote(referrer)}, ${now})`,
      ].join("; "),
      z.unknown(),
    );
    const referrerCustomer = () =>
      d1(
        `SELECT stripe_customer_id FROM billing_customers WHERE user_id = ${quote(referrer)}`,
        z.object({ stripe_customer_id: z.string() }),
      )[0]?.stripe_customer_id ?? null;
    const referrerBalance = async () => {
      const id = referrerCustomer();
      return id ? (await stripe("GET", `/v1/customers/${id}`, balanceSchema)).balance : 0;
    };
    try {
      const opened = await account.request("POST", "v1/me/license/checkout", { users: 7, currency: "eur" });
      const url = licenseCheckoutSchema.safeParse(opened.body).data?.url ?? "";
      const first = url
        ? await stripe("GET", `/v1/checkout/sessions/${checkoutSessionId(url)}`, inviteSessionSchema)
        : null;
      record(
        "invite",
        "the first checkout of an invited friend has the first-payment invite coupon",
        opened.status === 200 && first !== null && sessionCoupons(first).includes(INVITE_COUPON),
        { status: opened.status, code: opened.code, coupons: first && sessionCoupons(first) },
      );
      if (url) await expireCheckout(url);

      const sub = await stripe("POST", "/v1/subscriptions", idSchema, {
        customer: account.customer,
        "items[0][price]": await licensePriceId(TEAM_YEAR),
        "items[0][quantity]": "7",
        currency: "eur",
        "discounts[0][coupon]": INVITE_COUPON,
        "metadata[openbot_user_id]": account.id,
        [`metadata[${LICENSE_METADATA.kind}]`]: LICENSE_METADATA_KIND,
        [`metadata[${LICENSE_METADATA.tier}]`]: TEAM_YEAR.tier,
        [`metadata[${LICENSE_METADATA.interval}]`]: TEAM_YEAR.interval,
        [`metadata[${LICENSE_METADATA.bundle}]`]: String(TEAM_YEAR.bundle),
        payment_behavior: "error_if_incomplete",
      });
      const invoiceId = (await subscription(sub.id)).latest_invoice ?? "";
      await applied("invoice.paid", invoiceId);
      const invoice = await stripe("GET", `/v1/invoices/${invoiceId}`, invoiceDiscountSchema);
      record(
        "invite",
        "the first yearly invoice has 10% off",
        invoice.discounts.length > 0 && invoice.amount_paid === Math.round(invoice.subtotal * 0.9),
        invoice,
      );
      const ended = await waitFor(
        "the subscription has no invite discount",
        async () => {
          const value = await stripe("GET", `/v1/subscriptions/${sub.id}`, discountsSchema);
          return value.discounts.length === 0 ? value : null;
        },
        30_000,
      ).catch(() => null);
      record("invite", "after the first payment the subscription has no invite discount", ended !== null, ended);

      const parts = inviteParts(account.id);
      const share = referralShare(invoice.amount_paid);
      const gaps = parts.slice(1).map((part, index) => (part.ready_at ?? 0) - (parts[index]?.ready_at ?? 0));
      record(
        "invite",
        "the yearly credit is 12 parts, 30 days apart, that add up to 10% of the payment, and none is released",
        parts.length === 12 &&
          parts.reduce((sum, part) => sum + part.source_amount, 0) === share &&
          gaps.every((gap) => gap === 30 * DAY * 1_000) &&
          (parts[0]?.ready_at ?? 0) - now >= 29 * DAY * 1_000 &&
          parts.every((part) => part.released_at === null),
        { share, parts },
      );

      d1(
        `UPDATE referral_credits SET ready_at = ${Date.now() - 1_000} WHERE invoice_id = ${quote(invoiceId)}`,
        z.unknown(),
      );
      await tickCron(account.api);
      const afterFirst = await waitFor("part 1 released", async () => {
        const rows = inviteParts(account.id);
        return rows[0]?.released_at !== null ? rows : null;
      });
      record(
        "invite",
        "the cron releases the due part 1 and keeps part 2; part 1 is under the minimum and stays unsent",
        afterFirst[0]?.released_at !== null &&
          afterFirst.slice(1).every((part) => part.released_at === null) &&
          afterFirst[0]?.balance_transaction_id === null &&
          (await referrerBalance()) === 0,
        afterFirst.slice(0, 2),
      );

      const server = await account.orderServer("Invite second order", "standard");
      const created = createdSchema.safeParse(server.body).data;
      const secondSession = created?.checkoutUrl
        ? await stripe("GET", `/v1/checkout/sessions/${checkoutSessionId(created.checkoutUrl)}`, inviteSessionSchema)
        : null;
      record(
        "invite",
        "a second purchase of the same friend has no invite coupon",
        server.status === 201 && secondSession !== null && sessionCoupons(secondSession).length === 0,
        { status: server.status, code: server.code, coupons: secondSession && sessionCoupons(secondSession) },
      );
      if (created?.checkoutUrl) await expireCheckout(created.checkoutUrl);

      const paid = await paymentIntent(sub.id);
      const firstRefund = await stripe("POST", "/v1/refunds", refundSchema, {
        payment_intent: paid.intent,
        amount: String(Math.floor(invoice.amount_paid / 5)),
      });
      await applied("refund.created", firstRefund.id);
      const unsentReversals = inviteReversals(firstRefund.id);
      const unsentShare = referralShare(Math.floor(invoice.amount_paid / 5));
      const newest = [...parts]
        .reverse()
        .slice(0, unsentReversals.length)
        .map((part) => part.invoice_id);
      record(
        "invite",
        "a refund before the parts are sent takes the newest unsent parts and does not touch the referrer balance",
        unsentReversals.reduce((sum, row) => sum + (row.source_amount ?? 0), 0) === unsentShare &&
          unsentReversals.every((row) => row.balance_transaction_id === "") &&
          unsentReversals
            .map((row) => row.invoice_id)
            .sort()
            .join() === [...newest].sort().join() &&
          (await referrerBalance()) === 0,
        { unsentShare, unsentReversals },
      );

      d1(
        `UPDATE referral_credits SET ready_at = ${Date.now() - 1_000} WHERE source_invoice_id = ${quote(invoiceId)}`,
        z.unknown(),
      );
      await tickCron(account.api);
      const sent = await waitFor("all parts sent", async () => {
        const rows = inviteParts(account.id);
        return rows.every((part) => part.balance_transaction_id !== null) ? rows : null;
      });
      const owed = sent.reduce((sum, part) => sum + part.amount - part.reversed_amount, 0);
      const balanceSent = await referrerBalance();
      record(
        "invite",
        "when all parts are due the cron sends them, and the referrer gets the credit less the refund",
        owed === share - unsentShare && balanceSent === -owed,
        { owed, balance: balanceSent },
      );

      const secondRefund = await stripe("POST", "/v1/refunds", refundSchema, {
        payment_intent: paid.intent,
        amount: String(Math.floor(invoice.amount_paid / 10)),
      });
      await applied("refund.created", secondRefund.id);
      const sentReversals = inviteReversals(secondRefund.id);
      const sentShare = referralShare(Math.floor(invoice.amount_paid / 10));
      const balanceAfter = await referrerBalance();
      record(
        "invite",
        "a refund after the parts are sent takes the credit back from the referrer balance",
        sentReversals.reduce((sum, row) => sum + (row.source_amount ?? 0), 0) === sentShare &&
          sentReversals.every((row) => (row.balance_transaction_id ?? "").startsWith("cbtxn_")) &&
          balanceAfter === balanceSent + sentShare,
        { sentShare, sentReversals, before: balanceSent, after: balanceAfter },
      );

      await account.advance(366);
      const renewal = await waitFor(
        "renewal invoice",
        async () => {
          const list = await invoices(sub.id);
          return list.find((entry) => entry.reason === "subscription_cycle" && entry.status === "paid") ?? null;
        },
        180_000,
      );
      await applied("invoice.paid", renewal.id);
      const renewed = await stripe("GET", `/v1/invoices/${renewal.id}`, invoiceDiscountSchema);
      const renewalParts = d1(
        `SELECT COUNT(*) AS parts FROM referral_credits WHERE source_invoice_id = ${quote(renewal.id)}`,
        z.object({ parts: z.number() }),
      )[0]?.parts;
      record(
        "invite",
        "the second yearly invoice has no discount and gives 12 new credit parts",
        renewed.discounts.length === 0 && renewed.amount_paid === renewed.subtotal && renewalParts === 12,
        { renewed, renewalParts },
      );
    } finally {
      const id = referrerCustomer();
      if (id) await stripe("DELETE", `/v1/customers/${id}`, idSchema).catch(() => null);
    }
  },

  async "license-upgrade"(account) {
    const sub = await account.buyLicense(1, "eur", STARTER_MONTH);
    await licenseWhere(account, "license active", (state) => state.license?.status === "active");
    const start = await invoices(sub);
    const toMonth = await account.request("POST", "v1/me/license/plan", { interval: "month", users: 5 });
    const month = licenseStateSchema.safeParse(toMonth.body).data?.license ?? null;
    const monthItem = await licenseItem(sub);
    const monthInvoices = await invoices(sub);
    record(
      "license-upgrade",
      "Starter → Team monthly with 5 users: 200, Team monthly at €70 in the state, the Team monthly Price in Stripe, and one paid invoice now",
      toMonth.status === 200 &&
        month?.tier === "team" &&
        month.interval === "month" &&
        month.users === 5 &&
        month.amount === licensePeriodAmount(TEAM_MONTH, 5, "eur") &&
        monthItem?.price.lookup_key === licenseLookupKey(TEAM_MONTH) &&
        monthItem.quantity === 5 &&
        monthInvoices.length === start.length + 1 &&
        monthInvoices[0]?.status === "paid" &&
        monthInvoices[0].amount > 0,
      { status: toMonth.status, code: toMonth.code, license: month, item: monthItem, invoices: monthInvoices },
    );
    const toYear = await account.request("POST", "v1/me/license/plan", { interval: "year", users: 5 });
    const year = licenseStateSchema.safeParse(toYear.body).data?.license ?? null;
    const yearItem = await licenseItem(sub);
    const yearInvoices = await invoices(sub);
    const row = licenseRow(sub);
    record(
      "license-upgrade",
      "Team monthly → Team yearly: 200, Team yearly in the state and in D1, the Team yearly Price in Stripe, and one paid invoice now",
      toYear.status === 200 &&
        year?.tier === "team" &&
        year.interval === "year" &&
        year.users === 5 &&
        yearItem?.price.lookup_key === licenseLookupKey(TEAM_YEAR) &&
        yearInvoices.length === monthInvoices.length + 1 &&
        yearInvoices[0]?.status === "paid" &&
        row?.tier === "team" &&
        row.billing_interval === "year",
      { status: toYear.status, code: toYear.code, license: year, item: yearItem, invoices: yearInvoices, row },
    );
    const down = await account.request("POST", "v1/me/license/plan", { interval: "month", users: 5 });
    const after = await account.license();
    const afterItem = await licenseItem(sub);
    record(
      "license-upgrade",
      "Team yearly → Team monthly: 409 license_plan_change, and the license stays yearly",
      down.status === 409 &&
        down.code === "license_plan_change" &&
        after.license?.interval === "year" &&
        afterItem?.price.lookup_key === licenseLookupKey(TEAM_YEAR),
      { status: down.status, code: down.code, license: after.license, item: afterItem },
    );
  },

  async "license-legacy-request"(account) {
    const opened = await account.request("POST", "v1/me/license/checkout", { users: 5, currency: "eur" });
    const url = licenseCheckoutSchema.safeParse(opened.body).data?.url ?? "";
    const session = url ? await licenseSession(url) : null;
    const line = session?.line_items.data[0];
    record(
      "license-legacy-request",
      "a request with only users and currency gives a page for the Team monthly Price, 5 users in EUR, with the team and month metadata",
      opened.status === 200 &&
        line?.quantity === 5 &&
        line.price.id === (await licensePriceId(TEAM_MONTH)) &&
        session?.currency === "eur" &&
        session.metadata?.[LICENSE_METADATA.tier] === "team" &&
        session.metadata[LICENSE_METADATA.interval] === "month",
      { status: opened.status, code: opened.code, line, metadata: session?.metadata ?? null },
    );
    if (REAL_CHECKOUT) {
      await payCheckout(url, account.api, "license-legacy-e2e-checkout.png");
    } else {
      await expireCheckout(url);
      await account.buyLicense(5, "eur", TEAM_MONTH);
    }
    const bought = await licenseWhere(
      account,
      "license active",
      (state) => state.license?.status === "active",
      120_000,
    );
    const sub = bought.license?.subscriptionId ?? null;
    const paid = sub ? await invoices(sub) : [];
    const amount = licensePeriodAmount(TEAM_MONTH, 5, "eur");
    record(
      "license-legacy-request",
      "the license is Team monthly with 5 users at €70, and Stripe charged €70",
      bought.license?.tier === "team" &&
        bought.license.interval === "month" &&
        bought.license.users === 5 &&
        bought.license.amount === amount &&
        paid[0]?.amount === amount,
      { license: bought.license, invoices: paid },
    );
  },

  async "promotion-link"(account) {
    const suffix = randomBytes(4).toString("hex").toUpperCase();
    const coupon = await stripe("POST", "/v1/coupons", idSchema, {
      percent_off: "20",
      duration: "once",
      name: `E2E promotion link ${suffix}`,
    });
    const active = { id: "", code: `E2ELINK${suffix}` };
    const limited = { id: "", code: `E2EMIN${suffix}` };
    try {
      active.id = (await stripe("POST", "/v1/promotion_codes", idSchema, { coupon: coupon.id, code: active.code })).id;
      limited.id = (
        await stripe("POST", "/v1/promotion_codes", idSchema, {
          coupon: coupon.id,
          code: limited.code,
          "restrictions[minimum_amount]": "99999900",
          "restrictions[minimum_amount_currency]": "eur",
        })
      ).id;
      const created = await account.request(
        "POST",
        "v2/hosting/servers",
        { name: "Promotion link", plan: "standard", interval: "month", currency: "eur", promotionCode: active.code },
        { "Idempotency-Key": `e2e-${account.scenario}-${randomBytes(8).toString("hex")}` },
      );
      const order = createdSchema.safeParse(created.body).data;
      const discounted = await promotionView(order?.checkoutUrl ?? "");
      record(
        "promotion-link",
        "a server create with an active code gives a page with that promotion code, a discount and no code field",
        created.status === 201 &&
          discounted !== null &&
          discounted.promotionCodes.includes(active.id) &&
          discounted.amountDiscount > 0 &&
          !discounted.codeField,
        { status: created.status, code: created.code, page: discounted },
      );
      const reopened = order
        ? await account.request("POST", `v2/hosting/servers/${order.server.serverId}/checkout`, {
            promotionCode: limited.code,
          })
        : null;
      const fallback = await promotionView(checkoutSchema.safeParse(reopened?.body).data?.checkoutUrl ?? "");
      record(
        "promotion-link",
        "a code whose minimum amount the order does not meet gives a page with the code field and no discount",
        reopened?.status === 200 &&
          fallback !== null &&
          fallback.codeField &&
          fallback.promotionCodes.length === 0 &&
          fallback.amountDiscount === 0,
        { status: reopened?.status ?? null, code: reopened?.code ?? null, page: fallback },
      );
      const license = await account.request("POST", "v1/me/license/checkout", {
        users: 5,
        currency: "eur",
        tier: "team",
        interval: "month",
        promotionCode: `E2ENONE${suffix}`,
      });
      const licenseUrl = licenseCheckoutSchema.safeParse(license.body).data?.url ?? "";
      const unknown = await promotionView(licenseUrl);
      record(
        "promotion-link",
        "an unknown code gives a license page with the code field and no discount",
        license.status === 200 && unknown !== null && unknown.codeField && unknown.promotionCodes.length === 0,
        { status: license.status, code: license.code, page: unknown },
      );
      if (licenseUrl) await expireCheckout(licenseUrl);
      await brazilPromotionLink(account, suffix);
    } finally {
      for (const id of [active.id, limited.id].filter(Boolean))
        await stripe("POST", `/v1/promotion_codes/${id}`, idSchema, { active: "false" }).catch(() => null);
      await stripe("DELETE", `/v1/coupons/${coupon.id}`, idSchema).catch(() => null);
    }
  },

  async "license-member-limits"(account) {
    const fresh = await account.createServer("Starter now");
    const freshSub = await account.pay(fresh.server.serverId);
    await planWhere(account, freshSub, "plan", () => true);
    const legacy = await account.createServer("Starter before");
    const legacySub = await account.pay(legacy.server.serverId);
    await planWhere(account, legacySub, "plan", () => true);
    const freshId = fresh.server.serverId;
    const legacyId = legacy.server.serverId;
    const written = { fresh: legacyMemberLimits(freshId), legacy: legacyMemberLimits(legacyId) };
    record(
      "license-member-limits",
      "the Worker writes legacy_member_limits = 0 for each new hosted server",
      written.fresh === 0 && written.legacy === 0,
      written,
    );
    d1(`UPDATE hosted_servers SET legacy_member_limits = 1 WHERE server_id = ${quote(legacyId)}`, z.unknown());
    d1(
      `UPDATE billing_subscriptions SET plan = 'starter'
       WHERE stripe_subscription_id IN (${quote(freshSub)}, ${quote(legacySub)})`,
      z.unknown(),
    );
    account.hostServer(freshId, "Starter now");
    account.hostServer(legacyId, "Starter before");

    const refused = await account.joinHost("new", freshId);
    const freshLimit = await hostMemberLimit(account, freshId);
    record(
      "license-member-limits",
      "a new Starter server allows 1 member, the owner: the host list shows 1, and a member join gives 409 member_limit_reached",
      freshLimit === 1 && refused.status === 409 && refused.code === "member_limit_reached",
      { memberLimit: freshLimit, status: refused.status, code: refused.code },
    );
    const joins = [];
    for (const key of ["a", "b", "c"]) joins.push(await account.joinHost(key, legacyId));
    const legacyLimit = await hostMemberLimit(account, legacyId);
    record(
      "license-member-limits",
      "a Starter server with legacy_member_limits = 1 allows 3 members: the host list shows 3, 2 members join next to the owner, and the third gets 409 member_limit_reached",
      legacyLimit === 3 &&
        joins[0]?.status === 200 &&
        joins[1]?.status === 200 &&
        joins[2]?.status === 409 &&
        joins[2].code === "member_limit_reached",
      { memberLimit: legacyLimit, joins: joins.map((join) => ({ status: join.status, code: join.code })) },
    );

    d1(
      `UPDATE billing_subscriptions SET plan = 'standard'
       WHERE stripe_subscription_id IN (${quote(freshSub)}, ${quote(legacySub)})`,
      z.unknown(),
    );
    const fill = async (hostId: string, prefix: string, active: number, limit: number) => {
      const results = [];
      for (let index = active; index <= limit; index += 1)
        results.push(await account.joinHost(`${prefix}${index}`, hostId));
      return results;
    };
    const full = (results: { status: number; code: string | null }[]) =>
      results.slice(0, -1).every((join) => join.status === 200) &&
      results.at(-1)?.status === 409 &&
      results.at(-1)?.code === "member_limit_reached";
    const standard = memberLimitForPlan("standard");
    const freshJoins = await fill(freshId, "fresh-standard-", 1, standard);
    const freshStandardLimit = await hostMemberLimit(account, freshId);
    record(
      "license-member-limits",
      `a new Standard server allows ${standard} members: the host list shows ${standard}, ${standard - 1} members join next to the owner, and the next gets 409 member_limit_reached`,
      freshStandardLimit === standard && full(freshJoins),
      {
        memberLimit: freshStandardLimit,
        joins: freshJoins.map((join) => ({ status: join.status, code: join.code })),
      },
    );
    const legacyStandard = LEGACY_MEMBER_LIMITS.standard;
    const legacyJoins = await fill(legacyId, "legacy-standard-", LEGACY_MEMBER_LIMITS.starter, legacyStandard);
    const legacyStandardLimit = await hostMemberLimit(account, legacyId);
    record(
      "license-member-limits",
      `a Standard server with legacy_member_limits = 1 allows ${legacyStandard} members: the host list shows ${legacyStandard}, ${legacyStandard - LEGACY_MEMBER_LIMITS.starter} more members join, and the next gets 409 member_limit_reached`,
      legacyStandardLimit === legacyStandard && full(legacyJoins),
      {
        memberLimit: legacyStandardLimit,
        joins: legacyJoins.map((join) => ({ status: join.status, code: join.code })),
      },
    );
  },

  async "license-self-hosted-limit"(account) {
    account.addServers([{ name: "VPS", members: [{ key: "gone", active: false }] }]);
    const hostId = `e2e-${account.scenario}-0`;
    const outcome = (join: { status: number; code: string | null }) => ({ status: join.status, code: join.code });
    const free = [];
    for (const key of ["a", "b", "c"]) free.push(await account.memberJoins(key, 0));
    const freeLimit = await hostMemberLimit(account, hostId);
    record(
      "license-self-hosted-limit",
      `no license: the host list shows ${DEFAULT_TEAM_MEMBER_LIMIT}, 2 members join next to the owner, and the third gets 409 member_limit_reached`,
      freeLimit === DEFAULT_TEAM_MEMBER_LIMIT &&
        free[0]?.status === 200 &&
        free[1]?.status === 200 &&
        free[2]?.status === 409 &&
        free[2].code === "member_limit_reached",
      { memberLimit: freeLimit, joins: free.map(outcome) },
    );

    const sub = await account.buyLicense(5);
    await licenseWhere(account, "license active", (state) => state.license?.status === "active");
    const licensedLimit = await waitFor("host list shows the license users", async () => {
      const limit = await hostMemberLimit(account, hostId);
      return limit === 5 ? limit : null;
    });
    const licensed = [];
    for (const key of ["c", "d", "e"]) licensed.push(await account.memberJoins(key, 0));
    record(
      "license-self-hosted-limit",
      "a Team license of 5: the host list shows 5, 2 more members join, and the next gets 409 license_users_full",
      licensedLimit === 5 &&
        licensed[0]?.status === 200 &&
        licensed[1]?.status === 200 &&
        licensed[2]?.status === 409 &&
        licensed[2].code === "license_users_full",
      { memberLimit: licensedLimit, joins: licensed.map(outcome) },
    );

    const more = await account.request("POST", "v1/me/license/users", { users: 6 });
    const sixth = await account.memberJoins("e", 0);
    const sixLimit = await hostMemberLimit(account, hostId);
    record(
      "license-self-hosted-limit",
      "after the owner adds a user to the license, the host list shows 6 and one more member joins",
      more.status === 200 && sixth.status === 200 && sixLimit === 6,
      { users: more.status, join: outcome(sixth), memberLimit: sixLimit },
    );

    const now = Date.now();
    d1(
      `INSERT INTO server_member_limits(server_id, owner_user_id, member_limit, created_at, updated_at)
       VALUES (${quote(hostId)}, ${quote(userId(account.scenario))}, 10, ${now}, ${now})`,
      z.unknown(),
    );
    const customLimit = await hostMemberLimit(account, hostId);
    const overCustom = await account.memberJoins("custom", 0);
    d1(`DELETE FROM server_member_limits WHERE server_id = ${quote(hostId)}`, z.unknown());
    record(
      "license-self-hosted-limit",
      "a custom limit of 10 and a license of 6 users: the host list shows 6, and a join gets 409 license_users_full",
      customLimit === 6 && overCustom.status === 409 && overCustom.code === "license_users_full",
      { memberLimit: customLimit, join: outcome(overCustom) },
    );

    const legacyPlan = `sub_e2e_${account.scenario}_legacy`;
    d1(
      `INSERT INTO billing_subscriptions(stripe_subscription_id, user_id, stripe_customer_id, server_id, plan, interval,
         currency, status, current_period_end, updated_at)
       VALUES (${quote(legacyPlan)}, ${quote(userId(account.scenario))}, 'cus_e2e', ${quote(hostId)}, 'starter',
         'month', 'eur', 'active', ${now + 30 * DAY * 1_000}, ${now})`,
      z.unknown(),
    );
    const planLimit = await hostMemberLimit(account, hostId);
    const overPlan = await account.memberJoins("custom", 0);
    d1(`DELETE FROM billing_subscriptions WHERE stripe_subscription_id = ${quote(legacyPlan)}`, z.unknown());
    record(
      "license-self-hosted-limit",
      "a Starter plan from before the license (3) and a license of 6 users: the host list shows 6, and a join gets 409 license_users_full",
      planLimit === 6 && overPlan.status === 409 && overPlan.code === "license_users_full",
      { memberLimit: planLimit, join: outcome(overPlan) },
    );

    await stripe("DELETE", `/v1/subscriptions/${sub}`, idSchema);
    await licenseWhere(account, "license ended", (state) => state.license?.status === "canceled", 120_000);
    const endedLimit = await hostMemberLimit(account, hostId);
    const [counted] = d1(
      `SELECT COUNT(*) AS active FROM remote_memberships WHERE host_id = ${quote(hostId)} AND status = 'active'`,
      z.object({ active: z.number() }),
    );
    const late = await account.memberJoins("late", 0);
    const [gone] = d1(
      `SELECT membership_id FROM remote_memberships
        WHERE host_id = ${quote(hostId)} AND user_id = ${quote(account.memberId("gone"))}`,
      z.object({ membership_id: z.string() }),
    );
    const reactivated = await account.request("PATCH", `v2/remote/hosts/${hostId}/members/${gone?.membership_id}`, {
      role: "member",
      reactivate: true,
    });
    record(
      "license-self-hosted-limit",
      `the license ends: the host list shows ${DEFAULT_TEAM_MEMBER_LIMIT}, the 6 active members stay, and a join and a reactivation get 409 member_limit_reached`,
      endedLimit === DEFAULT_TEAM_MEMBER_LIMIT &&
        counted?.active === 6 &&
        late.status === 409 &&
        late.code === "member_limit_reached" &&
        reactivated.status === 409 &&
        reactivated.code === "member_limit_reached",
      { memberLimit: endedLimit, active: counted?.active, join: outcome(late), reactivation: outcome(reactivated) },
    );
  },

  async "license-trial"(account) {
    const { trialEnd } = await account.license();
    if (trialEnd === undefined) {
      print("SKIP [license-trial] the Worker sells no license promotion: set LICENSE_TRIAL_END");
      return;
    }
    const opened = await account.request("POST", "v1/me/license/checkout", {
      tier: "starter",
      interval: "month",
      users: 1,
      currency: "eur",
    });
    const url = licenseCheckoutSchema.safeParse(opened.body).data?.url ?? "";
    const session = url ? await licenseSession(url) : null;
    const line = session?.line_items.data[0];
    record(
      "license-trial",
      "the license state gives the trial end, and the Checkout page sells the Starter Price and charges 0 now",
      opened.status === 200 &&
        line?.price.lookup_key === licenseLookupKey(STARTER_MONTH) &&
        session?.amount_total === 0,
      { status: opened.status, code: opened.code, trialEnd, session },
    );
    if (REAL_CHECKOUT) {
      await payCheckout(url, account.api, "license-e2e-trial.png");
    } else {
      await expireCheckout(url);
      await account.buyLicense(1, "eur", STARTER_MONTH, trialEnd);
    }
    const trial = await licenseWhere(
      account,
      "license trialing",
      (state) => state.license?.status === "trialing",
      120_000,
    );
    const subscriptionId = trial.license?.subscriptionId ?? "";
    const charged = subscriptionId ? await invoices(subscriptionId) : [];
    record(
      "license-trial",
      "the paid page makes a trialing Starter license that ends on the trial end, with no charge",
      trial.license?.tier === "starter" &&
        trial.license.currentPeriodEnd === trialEnd &&
        trial.license.amount === licensePeriodAmount(STARTER_MONTH, 1, "eur") &&
        charged.every((invoice) => invoice.amount === 0),
      { license: trial.license, invoices: charged },
    );
    record(
      "license-trial",
      "a trial is not a payment: no license email before the trial ends",
      licenseEmailClaims("welcome", subscriptionId).length === 0,
      { claims: licenseEmailClaims("welcome", subscriptionId) },
    );
  },

  async "order-trial"(account) {
    const { trialEnd } = await account.license();
    if (trialEnd === undefined) {
      print("SKIP [order-trial] the Worker sells no license promotion: set LICENSE_TRIAL_END");
      return;
    }
    const order: LicenseOrder = { tier: "team", users: 4 };
    const opened = await account.orderServer("Trial order", "standard", order);
    const created = createdSchema.safeParse(opened.body).data;
    const session = created?.checkoutUrl ? await licenseSession(created.checkoutUrl) : null;
    const lines = session?.line_items.data ?? [];
    const metadata = session?.metadata ?? {};
    record(
      "order-trial",
      "a Standard server with a Team order of 4 users: one Checkout page with the server Price only, and the order with the trial end in its metadata",
      opened.status === 201 &&
        lines.length === 1 &&
        lines[0]?.price.lookup_key === "openbot_standard_month" &&
        metadata[ORDER_METADATA.licenseTier] === "team" &&
        metadata[ORDER_METADATA.licenseUsers] === String(order.users) &&
        metadata[ORDER_METADATA.licenseInterval] === "month" &&
        metadata[ORDER_METADATA.licenseTrialEnd] === String(Math.floor(trialEnd / 1_000)),
      { status: opened.status, code: opened.code, lines, metadata },
    );
    if (!created) return;

    const planSub = await account.payOrder(created.server.serverId, "standard", order, trialEnd);
    const licensed = await licenseWhere(
      account,
      "trial license from the order",
      (state) => state.license?.status === "trialing" && state.license.subscriptionId !== planSub,
      120_000,
    );
    const licenseSub = licensed.license?.subscriptionId ?? "";
    const split = await stripe(
      "GET",
      `/v1/subscriptions/${licenseSub}`,
      z.object({ metadata: z.record(z.string(), z.string()) }),
    );
    const cleared = await waitFor(
      "no order metadata on the server plan",
      async () => {
        const server = await stripe(
          "GET",
          `/v1/subscriptions/${planSub}`,
          z.object({ metadata: z.record(z.string(), z.string()) }),
        );
        return Object.values(ORDER_METADATA).every((key) => server.metadata[key] === undefined)
          ? server.metadata
          : null;
      },
      60_000,
    ).catch(() => null);
    const charged = await invoices(licenseSub);
    record(
      "order-trial",
      "a trialing Team license of 4 users at the bundle amount starts on its own subscription, ends its trial on the trial end, names the server subscription, charges nothing, and the order metadata leaves the server plan",
      licensed.license?.tier === "team" &&
        licensed.license.bundle === true &&
        licensed.license.users === order.users &&
        licensed.license.amount === licensePeriodAmount(TEAM_BUNDLE_MONTH, order.users, "eur") &&
        licensed.license.currentPeriodEnd === trialEnd &&
        split.metadata[LICENSE_METADATA.orderSubscription] === planSub &&
        charged.every((invoice) => invoice.amount === 0) &&
        cleared !== null,
      { license: licensed.license, metadata: split.metadata, invoices: charged, serverMetadata: cleared },
    );

    const again = await account.orderServer("Second trial order", "standard", order);
    record(
      "order-trial",
      "a second server order with a license: 409 license_exists",
      again.status === 409 && again.code === "license_exists",
      { status: again.status, code: again.code },
    );
  },

  async vat(account) {
    const detailsSchema = z.object({
      country: z.string().nullable(),
      vatId: z.string().nullable(),
      companyName: z.string().nullable().optional(),
      address: z.object({ postalCode: z.string() }).nullable().optional(),
    });
    const details = async () =>
      detailsSchema.safeParse((await account.request("GET", "v1/me/billing/details")).body).data;
    const save = (body: BillingDetailsRequest) => account.request("PUT", "v1/me/billing/details", body);
    const customerVat = () =>
      stripe(
        "GET",
        `/v1/customers/${account.customer}`,
        z.object({ tax_exempt: z.string().nullable(), metadata: z.record(z.string(), z.string()) }),
      );
    const taxExempt = async () => (await customerVat()).tax_exempt;

    const first = await details();
    record(
      "vat",
      "the billing details give the country of the Stripe customer and no VAT ID",
      first?.country === "PL" && first.vatId === null,
      first,
    );

    const created = await account.createServer("VAT server");
    const serverId = created.server.serverId;
    const page = async () => {
      const opened = await account.checkout(serverId);
      return opened.checkoutUrl ? licenseSession(opened.checkoutUrl) : null;
    };
    const domestic = created.checkoutUrl ? await licenseSession(created.checkoutUrl) : null;
    record("vat", "a buyer in Poland pays 23% Polish VAT on top", addsPolishVat(domestic), vatView(domestic));

    const consumer = await save({ country: "DE" });
    const consumerPage = await page();
    record(
      "vat",
      "a buyer in Germany with no VAT ID pays Polish VAT: the seller is not in the One Stop Shop",
      consumer.status === 200 && addsPolishVat(consumerPage) && vatView(consumerPage)?.country === "DE",
      { status: consumer.status, vat: vatView(consumerPage) },
    );

    const asked = createdSchema.safeParse(
      (await account.orderServer("Early start server", "standard", undefined, true)).body,
    ).data;
    const askedPage = asked?.checkoutUrl ? await licenseSession(asked.checkoutUrl) : null;
    const askedAt = askedPage?.metadata?.[EARLY_START_METADATA];
    const reopened = asked ? await account.checkout(asked.server.serverId) : null;
    const reopenedPage = reopened?.checkoutUrl ? await licenseSession(reopened.checkoutUrl) : null;
    const notTrue = createdSchema.safeParse(
      (await account.orderServer("No early start server", "standard", undefined, "yes")).body,
    ).data;
    const notTruePage = notTrue?.checkoutUrl ? await licenseSession(notTrue.checkoutUrl) : null;
    record(
      "vat",
      "an early start request is on the page with its time, a reopened page keeps the same time, and a page with no request or a value other than true has none",
      askedAt !== undefined &&
        Number.isFinite(Date.parse(askedAt)) &&
        reopenedPage?.metadata?.[EARLY_START_METADATA] === askedAt &&
        consumerPage?.metadata?.[EARLY_START_METADATA] === undefined &&
        notTruePage !== null &&
        notTruePage.metadata?.[EARLY_START_METADATA] === undefined,
      {
        asked: askedPage?.metadata,
        reopened: reopenedPage?.metadata,
        none: consumerPage?.metadata,
        notTrue: notTruePage?.metadata,
      },
    );

    const outside = await save({ country: "US" });
    const outsidePage = await page();
    record(
      "vat",
      "a buyer in the United States pays no VAT",
      outside.status === 200 && addsNoVat(outsidePage, "none"),
      { status: outside.status, vat: vatView(outsidePage) },
    );

    const foreignId = await save({ country: "US", vatId: "DE123456789" });
    const otherPrefix = await save({ country: "DE", vatId: "FR40303265045" });
    record(
      "vat",
      "a VAT ID outside the EU, or of another country: 400 invalid_billing_details",
      foreignId.code === "invalid_billing_details" && otherPrefix.code === "invalid_billing_details",
      { foreignId: foreignId.code, otherPrefix: otherPrefix.code },
    );

    const company = await save({ country: "IE", vatId: "IE 6388047V" });
    const companyCustomer = await customerVat();
    if (company.status === 200 && companyCustomer.metadata.openbot_vat_pending) {
      const unansweredPage = await page();
      record(
        "vat",
        "VIES did not answer: the details save with the VAT ID, and the buyer pays no VAT (reverse charge) until VIES answers",
        detailsSchema.safeParse(company.body).data?.vatId === "IE6388047V" &&
          addsNoVat(unansweredPage, "reverse") &&
          companyCustomer.tax_exempt === "reverse",
        { saved: company.body, vat: vatView(unansweredPage) },
      );
      print("SKIP [vat] VIES confirmation and vat_id_invalid: VIES did not answer");
    } else {
      const companyPage = await page();
      const saved = await details();
      record(
        "vat",
        "a company in Ireland with a VAT ID that VIES confirms pays no VAT (reverse charge), and its customer is tax exempt as reverse",
        company.status === 200 &&
          saved?.vatId === "IE6388047V" &&
          addsNoVat(companyPage, "reverse") &&
          (await taxExempt()) === "reverse",
        { status: company.status, code: company.code, saved, vat: vatView(companyPage) },
      );
      const unknown = await save({ country: "DE", vatId: "DE000000000" });
      const kept = await details();
      record(
        "vat",
        "a VAT ID that VIES does not know: 400 vat_id_invalid, and the saved details do not change",
        unknown.status === 400 && unknown.code === "vat_id_invalid" && kept?.vatId === "IE6388047V",
        { status: unknown.status, code: unknown.code, kept },
      );
    }

    const business = {
      companyName: "OpenBot E2E Ltd",
      address: { line1: "1 Grand Canal Square", line2: null, postalCode: "D02 P820", city: "Dublin" },
    };
    const lockedSave = await save({ country: "IE", vatId: "IE6388047V", business });
    const lockedPage = await page();
    const lockedDetails = await details();
    record(
      "vat",
      "a company that saves its name and address with the VAT ID gets a Checkout page that does not ask for the address again; a page with no saved address asks for it",
      lockedSave.status === 200 &&
        lockedDetails?.companyName === business.companyName &&
        lockedDetails.address?.postalCode === business.address.postalCode &&
        lockedPage?.billing_address_collection === "auto" &&
        lockedPage.metadata?.[VAT_METADATA.addressLocked] === "true" &&
        consumerPage?.billing_address_collection === "required" &&
        consumerPage.metadata?.[VAT_METADATA.addressLocked] === undefined,
      {
        status: lockedSave.status,
        code: lockedSave.code,
        details: lockedDetails,
        locked: { collection: lockedPage?.billing_address_collection, metadata: lockedPage?.metadata },
        open: { collection: consumerPage?.billing_address_collection, metadata: consumerPage?.metadata },
      },
    );

    const polishCompany = await save({ country: "PL", vatId: "5260250995" });
    const polishPage = await page();
    record(
      "vat",
      "a company in Poland pays Polish VAT also with a VAT ID, and its customer is not tax exempt",
      polishCompany.status === 200 && addsPolishVat(polishPage) && (await taxExempt()) === "none",
      { status: polishCompany.status, saved: await details(), vat: vatView(polishPage) },
    );

    await stripe("POST", `/v1/customers/${account.customer}`, idSchema, { address: "" });
    const noCountry = await account.checkout(serverId);
    const cleared = await details();
    if (readLocalRuntimeVars(process.env).BILLING_COUNTRY_REQUIRED !== "false") {
      record(
        "vat",
        "with no billing country a Checkout page is refused: 409 billing_country_required",
        noCountry.status === 409 && noCountry.code === "billing_country_required" && cleared?.country === null,
        { status: noCountry.status, code: noCountry.code, details: cleared },
      );
    } else {
      const stripeTax = noCountry.checkoutUrl ? await licenseSession(noCountry.checkoutUrl) : null;
      record(
        "vat",
        "with no billing country, while the country is not required, Checkout uses Stripe Tax as before",
        noCountry.status === 200 &&
          cleared?.country === null &&
          stripeTax?.automatic_tax.enabled === true &&
          stripeTax.metadata?.[VAT_METADATA.treatment] === undefined,
        { status: noCountry.status, code: noCountry.code, details: cleared, vat: vatView(stripeTax) },
      );
    }

    const located = async (country: string) =>
      (await account.request("GET", "v1/me/billing/details", undefined, { "CF-IPCountry": country })).body;
    const [france, unknownPlace, tor] = [await located("FR"), await located("XX"), await located("T1")];
    const desktop = async () => {
      const response = await fetch(`${account.api}/v1/me/billing/details`, {
        headers: { Authorization: `Bearer ${account.token}`, "CF-IPCountry": "FR" },
      });
      return z.unknown().parse(await response.json().catch(() => null));
    };
    const desktopFrance = await desktop();
    const suggestion = (value: unknown) =>
      z.object({ suggestedCountry: z.string().optional() }).safeParse(value).data?.suggestedCountry;
    await save({ country: "DE" });
    const savedFirst = await located("FR");
    const desktopSaved = await desktop();
    record(
      "vat",
      "with no saved country the details suggest the CF-IPCountry country (not XX or T1), in the browser and on the desktop; a saved country gets no suggestion",
      suggestion(france) === "FR" &&
        suggestion(desktopFrance) === "FR" &&
        suggestion(unknownPlace) === undefined &&
        suggestion(tor) === undefined &&
        suggestion(savedFirst) === undefined &&
        suggestion(desktopSaved) === undefined,
      { france, desktopFrance, unknownPlace, tor, savedFirst, desktopSaved },
    );

    const rates = await stripe(
      "GET",
      "/v1/tax_rates",
      z.object({ data: z.array(z.object({ id: z.string(), metadata: z.record(z.string(), z.string()) })) }),
      { active: "true", limit: "100" },
    );
    const vatRate = rates.data.find((rate) => rate.metadata[VAT_TAX_RATE.metadataKey] === VAT_TAX_RATE.metadataValue);
    if (!vatRate) throw new Error("No VAT Tax Rate: run bun run api:stripe:bootstrap.");
    const paid = await stripe("POST", "/v1/subscriptions", z.object({ id: z.string(), latest_invoice: z.string() }), {
      customer: account.customer,
      "items[0][price]": await priceId("standard", "month"),
      currency: "eur",
      "default_tax_rates[0]": vatRate.id,
      [`metadata[${VAT_METADATA.treatment}]`]: "standard",
      payment_behavior: "error_if_incomplete",
    });
    const older = await stripe("POST", "/v1/subscriptions", idSchema, {
      customer: account.customer,
      "items[0][price]": await priceId("standard", "month"),
      currency: "eur",
      trial_period_days: "7",
    });
    const invoice = await stripe(
      "GET",
      `/v1/invoices/${paid.latest_invoice}`,
      z.object({ total: z.number(), total_excluding_tax: z.number().nullable() }),
    );
    const counted = await waitFor("OSS sale", async () => {
      const rows = d1(
        `SELECT country, amount_eur FROM billing_vat_oss_sales WHERE invoice_id = ${quote(paid.latest_invoice)}`,
        z.object({ country: z.string(), amount_eur: z.number() }),
      );
      return rows[0] ?? null;
    });
    const subscriptionTax = async (id: string) => {
      const read = await stripe(
        "GET",
        `/v1/subscriptions/${id}`,
        z.object({
          default_tax_rates: z.array(z.object({ id: z.string() })),
          metadata: z.record(z.string(), z.string()),
        }),
      );
      return { rates: read.default_tax_rates.map((rate) => rate.id), treatment: read.metadata[VAT_METADATA.treatment] };
    };
    const movedOut = await save({ country: "US" });
    const outsideTax = await subscriptionTax(paid.id);
    const movedBack = await save({ country: "DE" });
    const back = await subscriptionTax(paid.id);
    const olderTax = await subscriptionTax(older.id);
    record(
      "vat",
      "a change of the billing details also changes the VAT of a running subscription: no rate in the United States, the Polish rate again in Germany",
      movedOut.status === 200 &&
        outsideTax.rates.length === 0 &&
        outsideTax.treatment === "none" &&
        movedBack.status === 200 &&
        back.rates.length === 1 &&
        back.rates[0] === vatRate.id &&
        back.treatment === "standard",
      { movedOut: movedOut.status, outsideTax, movedBack: movedBack.status, back },
    );
    record(
      "vat",
      "a plan from before VAT keeps no VAT when the billing details change",
      olderTax.rates.length === 0 && olderTax.treatment === undefined,
      olderTax,
    );
    await stripe("DELETE", `/v1/subscriptions/${paid.id}`, idSchema);
    await stripe("DELETE", `/v1/subscriptions/${older.id}`, idSchema);
    record(
      "vat",
      "a paid invoice of a consumer in Germany adds its net amount, not the VAT, to the One Stop Shop count",
      counted.country === "DE" &&
        counted.amount_eur === invoice.total_excluding_tax &&
        invoice.total > counted.amount_eur,
      { counted, invoice },
    );
  },

  async credits(account) {
    const [stop] = creditStops("eur");
    if (!stop) throw new Error("No credit packs");
    const creditStateSchema = z.object({ balance: z.number() });
    const balance = async () =>
      creditStateSchema.safeParse((await account.request("GET", "v1/me/credits")).body).data?.balance ?? null;
    const save = (body: BillingDetailsRequest) => account.request("PUT", "v1/me/billing/details", body);
    const open = async () => {
      const opened = await account.request("POST", "v1/me/credits/checkout", {
        credits: stop.credits,
        currency: "eur",
      });
      const url = licenseCheckoutSchema.safeParse(opened.body).data?.url ?? "";
      return { opened, url, session: url ? await creditSession(url) : null };
    };
    const paidInvoice = async (url: string) => {
      const session = await waitFor("credit invoice", async () => {
        const read = await creditSession(url);
        return read.invoice ? read : null;
      });
      const invoice = await stripe("GET", `/v1/invoices/${session.invoice}`, creditInvoiceSchema);
      return { session, invoice };
    };
    const ossRow = (invoiceId: string) =>
      waitFor("credit OSS sale", async () => {
        const rows = d1(
          `SELECT country, amount_eur FROM billing_vat_oss_sales WHERE invoice_id = ${quote(invoiceId)}`,
          z.object({ country: z.string(), amount_eur: z.number() }),
        );
        return rows[0] ?? null;
      });

    const before = await balance();
    const domestic = await open();
    const line = domestic.session?.line_items.data[0];
    record(
      "credits",
      "the Worker gives a checkout.stripe.com page for the smallest credit pack in EUR, with an invoice and 23% Polish VAT on top for a buyer in Poland",
      domestic.opened.status === 200 &&
        new URL(domestic.url).host === "checkout.stripe.com" &&
        line?.quantity === 1 &&
        line.price.lookup_key === creditLookupKey(stop) &&
        line.price.tax_behavior === "exclusive" &&
        domestic.session?.currency === "eur" &&
        domestic.session.invoice_creation?.enabled === true &&
        domestic.session.metadata?.[CREDIT_METADATA.kind] === CREDIT_METADATA_KIND &&
        domestic.session.metadata?.[CREDIT_METADATA.credits] === String(stop.credits) &&
        addsPolishVat(domestic.session),
      { status: domestic.opened.status, code: domestic.opened.code, line, vat: vatView(domestic.session) },
    );

    if (REAL_CHECKOUT) {
      await payCheckout(domestic.url, account.api, "credits-e2e-checkout.png");
      const { session, invoice } = await paidInvoice(domestic.url);
      const after = await waitFor("credits granted", async () => {
        const value = await balance();
        return value !== null && before !== null && value >= before + stop.credits ? value : null;
      });
      record(
        "credits",
        "the paid credit pack adds its credits, and its invoice is paid, in EUR, with the net price, 23% Polish VAT, the VAT and credit metadata and a PDF",
        before !== null &&
          after === before + stop.credits &&
          invoice.status === "paid" &&
          invoice.currency === "eur" &&
          invoice.total_excluding_tax === session.amount_subtotal &&
          invoice.total - (invoice.total_excluding_tax ?? 0) ===
            Math.round(((invoice.total_excluding_tax ?? 0) * VAT_TAX_RATE.percentage) / 100) &&
          invoice.metadata[VAT_METADATA.treatment] === "standard" &&
          invoice.metadata[VAT_METADATA.country] === "PL" &&
          invoice.metadata[CREDIT_METADATA.kind] === CREDIT_METADATA_KIND &&
          invoice.customer_address?.country === "PL" &&
          typeof invoice.invoice_pdf === "string" &&
          invoice.invoice_pdf.length > 0,
        { before, after, invoice },
      );
    } else {
      await expireCheckout(domestic.url);
    }

    const consumer = await save({ country: "DE" });
    const german = await open();
    record(
      "credits",
      "a consumer in Germany with no VAT ID gets Polish VAT on a credit pack",
      consumer.status === 200 && addsPolishVat(german.session) && vatView(german.session)?.country === "DE",
      { status: consumer.status, vat: vatView(german.session) },
    );
    if (REAL_CHECKOUT) {
      await payCheckout(german.url, account.api, "credits-e2e-checkout-de.png", "DE");
      const { invoice } = await paidInvoice(german.url);
      const counted = await ossRow(invoice.id);
      record(
        "credits",
        "a paid credit invoice of a consumer in Germany adds its net amount, not the VAT, to the One Stop Shop count",
        counted.country === "DE" &&
          counted.amount_eur === invoice.total_excluding_tax &&
          invoice.total > counted.amount_eur,
        { counted, invoice },
      );
    } else {
      await expireCheckout(german.url);
    }

    const outside = await save({ country: "US" });
    const american = await open();
    record(
      "credits",
      "a buyer in the United States pays no VAT on a credit pack",
      outside.status === 200 && addsNoVat(american.session, "none"),
      { status: outside.status, vat: vatView(american.session) },
    );
    await expireCheckout(american.url);
  },
};

function previousSteps(): Step[] {
  try {
    return z.object({ steps: z.array(stepSchema) }).parse(JSON.parse(readFileSync(REPORT, "utf8"))).steps;
  } catch {
    return [];
  }
}

async function main(args: string[]) {
  if (args.includes("--print-user-ids")) {
    print(SCENARIOS.map(userId).join(","));
    return;
  }
  const shared = await loadSharedDevelopmentEnvironment(ROOT);
  for (const [name, value] of Object.entries(shared)) {
    if (process.env[name] === undefined) process.env[name] = value;
  }
  if (!/^(sk|rk)_test_/u.test(process.env.STRIPE_SECRET_KEY ?? ""))
    throw new Error("STRIPE_SECRET_KEY must be a test-mode key.");
  const api = args[args.indexOf("--api") + 1];
  if (!args.includes("--api") || !api) throw new Error("Pass --api <Worker origin>.");
  const chosen = SCENARIOS.filter((scenario) => args.includes(scenario));
  const run = chosen.length > 0 ? chosen : SCENARIOS.filter((scenario) => scenario !== "boat");
  if (run.includes("boat") && !process.env.BOAT_API_KEY?.trim())
    throw new Error("BOAT_API_KEY is required for the boat scenario.");
  const clocks: string[] = [];
  for (const scenario of run) {
    let account: Account | null = null;
    try {
      account = await new Account(scenario, api).setUp();
      clocks.push(account.clock);
      await scenarios[scenario](account);
    } catch (error) {
      record(scenario, "scenario finished", false, error instanceof Error ? error.message : String(error));
    } finally {
      await account?.tearDown().catch((error: unknown) => {
        record(scenario, "servers deleted", false, error instanceof Error ? error.message : String(error));
      });
    }
  }
  if (chrome) await (await chrome).close();
  for (const clock of clocks)
    await stripe("DELETE", `/v1/test_helpers/test_clocks/${clock}`, idSchema).catch(() => null);
  mkdirSync(join(ROOT, ".openbot-build"), { recursive: true });
  const kept = previousSteps().filter((step) => !run.includes(step.scenario));
  writeFileSync(
    REPORT,
    `${JSON.stringify({ run: new Date().toISOString(), api, steps: [...kept, ...steps] }, null, 2)}\n`,
  );
  print(`Report: ${REPORT}`);
  if (steps.some((step) => step.result === "fail")) process.exitCode = 1;
}

await main(process.argv.slice(2));

import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { dirname, resolve } from "node:path";
import type { BillingDetailsRequest } from "@openbot/contracts/billing-details";
import { Effect, Result } from "effect";
import {
  applyStripeVatCheck,
  checkoutCountryMismatch,
  checkoutTax,
  setCustomerBillingDetails,
  stripeVatCheckOf,
} from "../src/server/billing-tax";
import { StripeClient } from "../src/server/stripe-client";
import { ViesClient, type ViesTiming } from "../src/server/vies-client";

const OUT = resolve(import.meta.dirname, "../../../.openbot-build/vies-check-e2e.json");
const TIMING: ViesTiming = { deadlineMs: 1_500, attemptTimeoutMs: 400, minAttemptMs: 100, retryDelayMs: 50 };
const VAT_ID = "DE123456789";
const REQUESTER = "PL1234567890";
const CUSTOMER = "cus_vies_e2e";

type Reply =
  | "valid"
  | "invalidInput"
  | "requesterRefused"
  | "blocked"
  | "busy"
  | "msUnavailable"
  | "serverError"
  | "hang";

interface SeenRequest {
  requester: boolean;
}

interface CaseReport {
  name: string;
  outcome: string;
  requests: SeenRequest[];
  elapsedMs: number;
}

const VALID_BODY = {
  countryCode: "DE",
  vatNumber: "123456789",
  requestDate: "2026-11-26T16:00:00.000Z",
  valid: true,
  requestIdentifier: "WAPI-TEST",
};

function errorBody(error: string) {
  return { actionSucceed: false, errorWrappers: [{ error }] };
}

function send(response: ServerResponse, status: number, body: unknown) {
  response.writeHead(status, { "Content-Type": "application/json" });
  response.end(JSON.stringify(body));
}

function answer(reply: Reply, requester: boolean, response: ServerResponse) {
  if (reply === "hang") return;
  if (reply === "valid") return send(response, 200, requester ? VALID_BODY : { ...VALID_BODY, requestIdentifier: "" });
  if (reply === "invalidInput") return send(response, 200, errorBody("INVALID_INPUT"));
  if (reply === "requesterRefused") return send(response, 200, errorBody("INVALID_REQUESTER_INFO"));
  if (reply === "blocked") return send(response, 200, errorBody("IP_BLOCKED"));
  if (reply === "busy") return send(response, 200, errorBody("MS_MAX_CONCURRENT_REQUESTS"));
  if (reply === "msUnavailable") return send(response, 200, errorBody("MS_UNAVAILABLE"));
  return send(response, 500, { message: "internal" });
}

async function sentRequester(request: IncomingMessage): Promise<boolean> {
  request.setEncoding("utf8");
  let text = "";
  for await (const chunk of request) text += chunk;
  return "requesterNumber" in JSON.parse(text);
}

async function withVies<T>(replies: Reply[], requester: string | null, use: (client: ViesClient) => Promise<T>) {
  const requests: SeenRequest[] = [];
  const open = new Set<ServerResponse>();
  const server = createServer(async (request, response) => {
    const withRequester = await sentRequester(request);
    requests.push({ requester: withRequester });
    open.add(response);
    response.on("close", () => open.delete(response));
    answer(replies[Math.min(requests.length - 1, replies.length - 1)] ?? "serverError", withRequester, response);
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  const address = server.address();
  assert(address && typeof address === "object");
  const client = new ViesClient(
    (input, init) => fetch(input, init),
    requester,
    `http://127.0.0.1:${address.port}/check-vat-number`,
    TIMING,
  );
  try {
    return { value: await use(client), requests };
  } finally {
    for (const response of open) response.destroy();
    await new Promise<void>((done) => server.close(() => done()));
  }
}

async function runCase(name: string, replies: Reply[], requester: string | null, maxDeadlineMs?: number) {
  const started = Date.now();
  const { value: result, requests } = await withVies(replies, requester, (client) =>
    Effect.runPromise(Effect.result(client.check(VAT_ID, maxDeadlineMs))),
  );
  const elapsedMs = Date.now() - started;
  const outcome = Result.isSuccess(result)
    ? `valid=${result.success.valid} id=${result.success.requestIdentifier ?? "none"}`
    : result.failure._tag;
  return { name, outcome, requests, elapsedMs } satisfies CaseReport;
}

interface FakeCustomer {
  country: string | null;
  name?: string;
  lines?: Record<string, string>;
  taxExempt: string;
  metadata: Record<string, string>;
  taxIds: { id: string; type: string; value: string; verification?: { status: string } }[];
  subscriptions?: FakeSubscription[];
}

interface FakeSubscription {
  id: string;
  treatment: string;
  rates: string[];
}

const PL_RATE = "txr_pl_standard";

function subscriptionBody(subscription: FakeSubscription) {
  return {
    id: subscription.id,
    customer: CUSTOMER,
    status: "active",
    currency: "eur",
    cancel_at_period_end: false,
    metadata: { openbot_vat_treatment: subscription.treatment },
    default_tax_rates: subscription.rates.map((id) => ({ id })),
    items: { data: [] },
  };
}

function stripeReply(body: unknown) {
  return new Response(JSON.stringify(body), { status: 200, headers: { "Content-Type": "application/json" } });
}

function fakeStripe(customer: FakeCustomer) {
  const customerBody = () => ({
    id: CUSTOMER,
    name: customer.name ?? null,
    address: { country: customer.country, ...customer.lines },
    tax_exempt: customer.taxExempt,
    metadata: customer.metadata,
    tax_ids: { data: customer.taxIds },
  });
  return new StripeClient("sk_test_vies_e2e", async (input, init) => {
    const url = new URL(input);
    const form = new URLSearchParams(typeof init.body === "string" ? init.body : "");
    if (url.pathname === "/v1/subscriptions")
      return stripeReply({ data: (customer.subscriptions ?? []).map(subscriptionBody) });
    const subscription = customer.subscriptions?.find((item) => url.pathname === `/v1/subscriptions/${item.id}`);
    if (subscription && init.method === "POST") {
      subscription.treatment = form.get("metadata[openbot_vat_treatment]") ?? subscription.treatment;
      subscription.rates = [...form.entries()]
        .filter(([key, value]) => key.startsWith("default_tax_rates[") && value)
        .map(([, value]) => value);
      return stripeReply(subscriptionBody(subscription));
    }
    if (url.pathname === "/v1/tax_rates")
      return stripeReply({ data: [{ id: PL_RATE, metadata: { openbot_vat: "pl_standard" } }] });
    if (url.pathname === `/v1/customers/${CUSTOMER}/tax_ids` && init.method === "POST") {
      const taxId = { id: `txi_${customer.taxIds.length}`, type: "eu_vat", value: form.get("value") ?? "" };
      customer.taxIds.push(taxId);
      return stripeReply(taxId);
    }
    if (url.pathname.startsWith(`/v1/customers/${CUSTOMER}/tax_ids/`) && init.method === "DELETE") {
      const id = url.pathname.split("/").at(-1);
      customer.taxIds = customer.taxIds.filter((taxId) => taxId.id !== id);
      return stripeReply({ id });
    }
    if (url.pathname === `/v1/customers/${CUSTOMER}` && init.method === "POST") {
      customer.taxExempt = form.get("tax_exempt") ?? customer.taxExempt;
      customer.country = form.get("address[country]") ?? customer.country;
      const customerName = form.get("name");
      if (customerName !== null) customer.name = customerName;
      for (const field of ["line1", "line2", "postal_code", "city"]) {
        const value = form.get(`address[${field}]`);
        if (value !== null) customer.lines = { ...customer.lines, [field]: value };
      }
      for (const [key, value] of form) {
        const name = /^metadata\[(.+)\]$/.exec(key)?.[1];
        if (name) customer.metadata[name] = value;
      }
      return stripeReply({ id: CUSTOMER });
    }
    if (url.pathname === `/v1/customers/${CUSTOMER}`) return stripeReply(customerBody());
    return new Response(JSON.stringify({ error: { type: "invalid_request_error" } }), { status: 404 });
  });
}

interface DetailsReport {
  name: string;
  status: string;
  savedVatId: string | null;
  savedCompany?: string | null;
  savedAddress?: unknown;
  customer: FakeCustomer;
  alerts: readonly string[];
}

async function runDetailsCase(
  name: string,
  replies: Reply[],
  customer: FakeCustomer,
  request: BillingDetailsRequest = { country: "DE", vatId: VAT_ID },
): Promise<DetailsReport> {
  const { value: result } = await withVies(replies, null, (client) =>
    Effect.runPromise(
      Effect.result(
        setCustomerBillingDetails(
          fakeStripe(customer),
          client,
          CUSTOMER,
          request,
          Date.parse("2026-11-26T16:00:00.000Z"),
        ),
      ),
    ),
  );
  if (Result.isFailure(result))
    return { name, status: `${result.failure._tag}`, savedVatId: null, customer, alerts: [] };
  return {
    name,
    status: "saved",
    savedVatId: result.success.details.vatId,
    savedCompany: result.success.details.companyName ?? null,
    savedAddress: result.success.details.address ?? null,
    customer,
    alerts: result.success.vatChanges,
  };
}

const newCustomer = (): FakeCustomer => ({ country: null, taxExempt: "none", metadata: {}, taxIds: [] });

const unansweredCustomer = (): FakeCustomer => ({
  country: "DE",
  taxExempt: "none",
  metadata: {},
  taxIds: [{ id: "txi_pending", type: "eu_vat", value: VAT_ID, verification: { status: "pending" } }],
  subscriptions: [{ id: "sub_vat", treatment: "standard", rates: [PL_RATE] }],
});

const pendingCustomer = (): FakeCustomer => ({
  country: "DE",
  taxExempt: "reverse",
  metadata: { openbot_vat_id: VAT_ID, openbot_vat_pending: VAT_ID },
  taxIds: [{ id: "txi_pending", type: "eu_vat", value: VAT_ID, verification: { status: "pending" } }],
  subscriptions: [{ id: "sub_vat", treatment: "reverse", rates: [] }],
});

interface CheckoutReport {
  name: string;
  treatment: string;
  addressLocked?: boolean;
  customer: FakeCustomer;
  alerts: readonly string[];
}

async function runCheckoutCase(name: string, replies: Reply[], customer: FakeCustomer): Promise<CheckoutReport> {
  const { value: result } = await withVies(replies, null, (client) =>
    Effect.runPromise(
      checkoutTax(fakeStripe(customer), client, CUSTOMER, true, Date.parse("2026-11-26T16:05:00.000Z")),
    ),
  );
  return {
    name,
    treatment: result.tax?.treatment ?? "none",
    addressLocked: result.tax?.addressLocked ?? false,
    customer,
    alerts: result.vatChanges,
  };
}

async function runStripeCheckCase(
  name: string,
  status: "verified" | "unverified",
  customer: FakeCustomer,
): Promise<CheckoutReport> {
  const check = stripeVatCheckOf({
    id: "evt_tax_id",
    type: "customer.tax_id.updated",
    created: 1_796_287_000,
    data: { object: { type: "eu_vat", value: VAT_ID, customer: CUSTOMER, verification: { status } } },
  });
  assert.deepEqual(check, { customerId: CUSTOMER, vatId: VAT_ID, status });
  const alerts = await Effect.runPromise(
    applyStripeVatCheck(fakeStripe(customer), CUSTOMER, VAT_ID, status, Date.parse("2026-11-26T16:10:00.000Z")),
  );
  return { name, treatment: customer.taxExempt, customer, alerts };
}

const cases: CaseReport[] = [];
const detailsCases: DetailsReport[] = [];
const checkoutCases: CheckoutReport[] = [];
let failure: string | undefined;
try {
  const answered = await runCase("answers at once", ["valid"], REQUESTER);
  assert.equal(answered.outcome, "valid=true id=WAPI-TEST");
  assert.equal(answered.requests.length, 1);
  cases.push(answered);

  const hung = await runCase("first request hangs, second answers", ["hang", "valid"], REQUESTER);
  assert.equal(hung.outcome, "valid=true id=WAPI-TEST");
  assert.equal(hung.requests.length, 2);
  cases.push(hung);

  const busy = await runCase("member state busy, then answers", ["busy", "msUnavailable", "valid"], REQUESTER);
  assert.equal(busy.outcome, "valid=true id=WAPI-TEST");
  assert.equal(busy.requests.length, 3);
  cases.push(busy);

  const refused = await runCase(
    "requester refused, checks without requester",
    ["requesterRefused", "valid"],
    REQUESTER,
  );
  assert.equal(refused.outcome, "valid=true id=none");
  assert.deepEqual(
    refused.requests.map((request) => request.requester),
    [true, false],
  );
  cases.push(refused);

  const refusedThenBusy = await runCase(
    "requester refusal does not use a plain try",
    ["requesterRefused", "busy", "busy", "valid"],
    REQUESTER,
  );
  assert.equal(refusedThenBusy.outcome, "valid=true id=none");
  assert.equal(refusedThenBusy.requests.length, 4);
  cases.push(refusedThenBusy);

  const blocked = await runCase("blocked caller stops at once", ["blocked", "valid"], null);
  assert.equal(blocked.outcome, "ViesUnavailableError");
  assert.equal(blocked.requests.length, 1);
  cases.push(blocked);

  const invalid = await runCase("unknown VAT ID is invalid at once", ["invalidInput"], REQUESTER);
  assert.equal(invalid.outcome, "valid=false id=none");
  assert.equal(invalid.requests.length, 1);
  cases.push(invalid);

  const down = await runCase("VIES down stays unavailable within the deadline", ["serverError"], null);
  assert.equal(down.outcome, "ViesUnavailableError");
  assert.equal(down.requests.length, 5);
  assert(down.elapsedMs < TIMING.deadlineMs, `took ${down.elapsedMs} ms`);
  cases.push(down);

  const hangs = await runCase("VIES hangs on every request", ["hang"], null);
  assert.equal(hangs.outcome, "ViesUnavailableError");
  assert(hangs.elapsedMs < TIMING.deadlineMs + 200, `took ${hangs.elapsedMs} ms`);
  cases.push(hangs);

  const short = await runCase("a shorter deadline stops sooner", ["hang"], null, 500);
  assert.equal(short.outcome, "ViesUnavailableError");
  assert(short.elapsedMs < 700, `took ${short.elapsedMs} ms`);
  cases.push(short);

  const nearDeadline = await runCase("VIES down near the deadline: no try without a wait", ["serverError"], null, 250);
  assert.equal(nearDeadline.outcome, "ViesUnavailableError");
  assert.equal(nearDeadline.requests.length, 2);
  cases.push(nearDeadline);

  const confirmed = await runDetailsCase("VIES confirms the VAT ID: reverse charge", ["valid"], newCustomer());
  assert.equal(confirmed.status, "saved");
  assert.equal(confirmed.savedVatId, VAT_ID);
  assert.equal(confirmed.customer.taxExempt, "reverse");
  assert.equal(confirmed.customer.metadata.openbot_vat_id, VAT_ID);
  assert.equal(confirmed.customer.metadata.openbot_vat_pending, "");
  assert.deepEqual(confirmed.alerts, []);
  detailsCases.push(confirmed);

  const unanswered = await runDetailsCase(
    "VIES does not answer: reverse charge until VIES answers, and an operator alert",
    ["serverError"],
    newCustomer(),
  );
  assert.equal(unanswered.status, "saved");
  assert.equal(unanswered.savedVatId, VAT_ID);
  assert.equal(unanswered.customer.country, "DE");
  assert.equal(unanswered.customer.taxExempt, "reverse");
  assert.equal(unanswered.customer.metadata.openbot_vat_id, VAT_ID);
  assert.equal(unanswered.customer.metadata.openbot_vat_pending, VAT_ID);
  assert.equal(unanswered.customer.metadata.openbot_vat_checked_at, "");
  assert.deepEqual(
    unanswered.customer.taxIds.map((taxId) => taxId.value),
    [VAT_ID],
  );
  assert.equal(unanswered.customer.metadata.openbot_business_saved, "");
  assert.equal(unanswered.alerts.length, 1);
  assert.match(unanswered.alerts[0] ?? "", /^VAT check: VIES did not answer .*reverse charge until VIES answers/);
  assert(unanswered.alerts[0]?.includes(CUSTOMER) && unanswered.alerts[0].includes(VAT_ID));
  detailsCases.push(unanswered);

  const resaved = await runDetailsCase(
    "VIES does not answer for a saved pending ID: the ID is added again so Stripe checks it again",
    ["serverError"],
    pendingCustomer(),
  );
  assert.equal(resaved.status, "saved");
  assert.equal(resaved.customer.taxExempt, "reverse");
  assert.equal(resaved.customer.metadata.openbot_vat_pending, VAT_ID);
  assert.deepEqual(
    resaved.customer.taxIds.map((taxId) => taxId.value),
    [VAT_ID],
  );
  assert.notEqual(resaved.customer.taxIds[0]?.id, "txi_pending");
  detailsCases.push(resaved);

  const kept = await runDetailsCase(
    "VIES does not answer for an ID that it confirmed before: reverse charge stays",
    ["blocked"],
    {
      country: "DE",
      taxExempt: "reverse",
      metadata: { openbot_vat_id: VAT_ID, openbot_vies_request: "WAPI-OLD", openbot_vat_checked_at: "2026-11-01" },
      taxIds: [{ id: "txi_old", type: "eu_vat", value: VAT_ID }],
    },
  );
  assert.equal(kept.status, "saved");
  assert.equal(kept.savedVatId, VAT_ID);
  assert.equal(kept.customer.taxExempt, "reverse");
  assert.equal(kept.customer.metadata.openbot_vies_request, "WAPI-OLD");
  assert.deepEqual(
    kept.customer.taxIds.map((taxId) => taxId.id),
    ["txi_old"],
  );
  assert.equal(kept.alerts.length, 1);
  assert.match(kept.alerts[0] ?? "", /^VAT check: VIES did not answer .*keeps reverse charge/);
  detailsCases.push(kept);

  const oldCheckoutAddress = await runDetailsCase(
    "a name and address that an old Checkout saved are not shown as company details",
    ["valid"],
    {
      country: "DE",
      name: "Max Muster",
      lines: { line1: "Hauptstraße 1", postal_code: "10115", city: "Berlin" },
      taxExempt: "reverse",
      metadata: { openbot_vat_id: VAT_ID, openbot_vies_request: "WAPI-OLD", openbot_vat_checked_at: "2026-11-01" },
      taxIds: [{ id: "txi_old", type: "eu_vat", value: VAT_ID }],
    },
  );
  assert.equal(oldCheckoutAddress.status, "saved");
  assert.equal(oldCheckoutAddress.savedVatId, VAT_ID);
  assert.equal(oldCheckoutAddress.savedCompany, null);
  assert.equal(oldCheckoutAddress.savedAddress, null);
  detailsCases.push(oldCheckoutAddress);

  const stripeVerified = await runDetailsCase(
    "VIES does not answer for an ID that Stripe verified: reverse charge stays",
    ["serverError"],
    {
      country: "DE",
      taxExempt: "reverse",
      metadata: {},
      taxIds: [{ id: "txi_migrated", type: "eu_vat", value: VAT_ID, verification: { status: "verified" } }],
    },
  );
  assert.equal(stripeVerified.status, "saved");
  assert.equal(stripeVerified.savedVatId, VAT_ID);
  assert.equal(stripeVerified.customer.taxExempt, "reverse");
  assert.match(stripeVerified.alerts[0] ?? "", /keeps reverse charge/);
  detailsCases.push(stripeVerified);

  const unknown = await runDetailsCase("VIES does not know the VAT ID: refused", ["invalidInput"], newCustomer());
  assert.equal(unknown.status, "BillingError");
  assert.deepEqual(unknown.customer.taxIds, []);
  detailsCases.push(unknown);

  const BUSINESS = {
    companyName: "Muster GmbH",
    address: { line1: "Hauptstraße 1", line2: null, postalCode: "10115", city: "Berlin" },
  };
  const business = await runDetailsCase(
    "business details: the company name and address are saved on the customer",
    ["valid"],
    { ...newCustomer(), country: "FR", name: "Old name", lines: { line1: "1 rue Old", city: "Paris" } },
    { country: "DE", vatId: VAT_ID, business: BUSINESS },
  );
  assert.equal(business.status, "saved");
  assert.equal(business.savedCompany, "Muster GmbH");
  assert.deepEqual(business.savedAddress, BUSINESS.address);
  assert.equal(business.customer.country, "DE");
  assert.equal(business.customer.name, "Muster GmbH");
  assert.equal(business.customer.metadata.openbot_business_saved, "true");
  assert.deepEqual(business.customer.lines, {
    line1: "Hauptstraße 1",
    line2: "",
    postal_code: "10115",
    city: "Berlin",
  });
  detailsCases.push(business);

  const locked = await runCheckoutCase(
    "checkout: a confirmed VAT ID with a company name and address locks the address",
    ["serverError"],
    business.customer,
  );
  assert.equal(locked.treatment, "reverse");
  assert.equal(locked.addressLocked, true);
  checkoutCases.push(locked);

  const noBusiness = await runCheckoutCase(
    "checkout: a confirmed VAT ID with no address keeps the address open",
    ["serverError"],
    { ...unansweredCustomer(), taxExempt: "reverse", metadata: { openbot_vat_id: VAT_ID } },
  );
  assert.equal(noBusiness.addressLocked, false);
  checkoutCases.push(noBusiness);

  const checkoutAddress = await runCheckoutCase(
    "checkout: a name and address that an old Checkout saved do not lock the address",
    ["serverError"],
    {
      ...unansweredCustomer(),
      taxExempt: "reverse",
      metadata: { openbot_vat_id: VAT_ID },
      name: "Max Muster",
      lines: { line1: "Hauptstraße 1", postal_code: "10115", city: "Berlin" },
    },
  );
  assert.equal(checkoutAddress.treatment, "reverse");
  assert.equal(checkoutAddress.addressLocked, false);
  checkoutCases.push(checkoutAddress);

  const otherCountry = await runCheckoutCase(
    "checkout: a VAT ID of another country does not lock the address",
    ["serverError"],
    { ...business.customer, country: "FR", metadata: { ...business.customer.metadata } },
  );
  assert.equal(otherCountry.addressLocked, false);
  checkoutCases.push(otherCountry);

  const removedVatId = await runDetailsCase(
    "business details: removing the VAT ID clears the company mark",
    ["valid"],
    structuredClone(business.customer),
    { country: "DE" },
  );
  assert.equal(removedVatId.status, "saved");
  assert.equal(removedVatId.savedVatId, null);
  assert.equal(removedVatId.savedCompany, null);
  assert.equal(removedVatId.savedAddress, null);
  assert.equal(removedVatId.customer.metadata.openbot_business_saved, "");
  assert.deepEqual(removedVatId.customer.taxIds, []);
  detailsCases.push(removedVatId);

  const paidSession = (metadata: Record<string, string>) => ({
    id: "cs_vies_e2e",
    metadata: { openbot_vat_country: "DE", openbot_vat_treatment: "reverse", ...metadata },
    customer_details: { address: { country: "FR" } },
  });
  assert.match(checkoutCountryMismatch(paidSession({})) ?? "", /took the VAT of DE .* is in FR/);
  assert.equal(checkoutCountryMismatch(paidSession({ openbot_address_locked: "true" })), null);

  const busyCheckout = await runCheckoutCase(
    "checkout: VIES answers for an unconfirmed VAT ID: reverse charge on the customer and its subscriptions",
    ["busy", "valid"],
    unansweredCustomer(),
  );
  assert.equal(busyCheckout.treatment, "reverse");
  assert.equal(busyCheckout.customer.taxExempt, "reverse");
  assert.equal(busyCheckout.customer.metadata.openbot_vat_id, VAT_ID);
  assert.equal(busyCheckout.customer.metadata.openbot_vat_checked_at, "2026-11-26T16:05:00.000Z");
  assert.deepEqual(busyCheckout.customer.subscriptions, [{ id: "sub_vat", treatment: "reverse", rates: [] }]);
  assert.match(busyCheckout.alerts[0] ?? "", /^VAT check: VIES confirmed VAT ID .* at checkout/);
  assert.match(busyCheckout.alerts[1] ?? "", /sub_vat .* from standard to reverse/);
  checkoutCases.push(busyCheckout);

  const silentCheckout = await runCheckoutCase(
    "checkout: VIES does not answer for an unconfirmed VAT ID: reverse charge until VIES answers",
    ["serverError"],
    unansweredCustomer(),
  );
  assert.equal(silentCheckout.treatment, "reverse");
  assert.equal(silentCheckout.customer.taxExempt, "reverse");
  assert.equal(silentCheckout.customer.metadata.openbot_vat_pending, VAT_ID);
  assert.deepEqual(silentCheckout.customer.subscriptions, [{ id: "sub_vat", treatment: "reverse", rates: [] }]);
  assert.match(silentCheckout.alerts[0] ?? "", /^VAT check: VIES did not answer .*reverse charge until VIES answers/);
  checkoutCases.push(silentCheckout);

  const pendingSilent = await runCheckoutCase(
    "checkout: VIES still does not answer for a pending VAT ID: reverse charge, no new alert",
    ["serverError"],
    pendingCustomer(),
  );
  assert.equal(pendingSilent.treatment, "reverse");
  assert.equal(pendingSilent.customer.metadata.openbot_vat_pending, VAT_ID);
  assert.deepEqual(pendingSilent.alerts, []);
  checkoutCases.push(pendingSilent);

  const pendingConfirmed = await runCheckoutCase(
    "checkout: VIES confirms a pending VAT ID: the check is recorded",
    ["valid"],
    pendingCustomer(),
  );
  assert.equal(pendingConfirmed.treatment, "reverse");
  assert.equal(pendingConfirmed.customer.metadata.openbot_vat_pending, "");
  assert.equal(pendingConfirmed.customer.metadata.openbot_vat_checked_at, "2026-11-26T16:05:00.000Z");
  assert.equal(pendingConfirmed.alerts.length, 1);
  checkoutCases.push(pendingConfirmed);

  const pendingInvalid = await runCheckoutCase(
    "checkout: VIES says a pending VAT ID is invalid: Polish VAT on the customer and its subscriptions",
    ["invalidInput"],
    { ...pendingCustomer(), metadata: { ...pendingCustomer().metadata, openbot_business_saved: "true" } },
  );
  assert.equal(pendingInvalid.treatment, "standard");
  assert.equal(pendingInvalid.customer.metadata.openbot_business_saved, "");
  assert.equal(pendingInvalid.customer.taxExempt, "none");
  assert.equal(pendingInvalid.customer.metadata.openbot_vat_id, "");
  assert.equal(pendingInvalid.customer.metadata.openbot_vat_pending, "");
  assert.deepEqual(pendingInvalid.customer.subscriptions, [{ id: "sub_vat", treatment: "standard", rates: [PL_RATE] }]);
  assert.deepEqual(pendingInvalid.customer.taxIds, []);
  assert.equal(pendingInvalid.addressLocked, false);
  assert.match(
    pendingInvalid.alerts[0] ?? "",
    /^VAT check: VIES says that VAT ID .* is not valid, so OpenBot removed it/,
  );
  checkoutCases.push(pendingInvalid);

  const invalidThenDown = await runCheckoutCase(
    "checkout: VIES is down after it called the ID invalid: Polish VAT stays, no new alert",
    ["serverError"],
    pendingInvalid.customer,
  );
  assert.equal(invalidThenDown.treatment, "standard");
  assert.equal(invalidThenDown.customer.taxExempt, "none");
  assert.deepEqual(invalidThenDown.alerts, []);
  checkoutCases.push(invalidThenDown);

  const refusedByStripe = await runCheckoutCase(
    "checkout: a VAT ID that Stripe found invalid is not checked again",
    ["serverError"],
    {
      ...unansweredCustomer(),
      taxIds: [{ id: "txi_refused", type: "eu_vat", value: VAT_ID, verification: { status: "unverified" } }],
    },
  );
  assert.equal(refusedByStripe.treatment, "standard");
  assert.equal(refusedByStripe.customer.taxExempt, "none");
  assert.deepEqual(refusedByStripe.alerts, []);
  checkoutCases.push(refusedByStripe);

  const confirmedCheckout = await runCheckoutCase("checkout: a confirmed VAT ID does not call VIES", ["serverError"], {
    ...unansweredCustomer(),
    taxExempt: "reverse",
    metadata: { openbot_vat_id: VAT_ID },
  });
  assert.equal(confirmedCheckout.treatment, "reverse");
  assert.deepEqual(confirmedCheckout.alerts, []);
  checkoutCases.push(confirmedCheckout);

  const stripeLater = await runStripeCheckCase(
    "Stripe verifies an unconfirmed VAT ID: reverse charge on the customer and its subscriptions",
    "verified",
    {
      ...unansweredCustomer(),
      taxIds: [{ id: "txi_pending", type: "eu_vat", value: VAT_ID, verification: { status: "verified" } }],
    },
  );
  assert.equal(stripeLater.customer.taxExempt, "reverse");
  assert.equal(stripeLater.customer.metadata.openbot_vat_id, VAT_ID);
  assert.deepEqual(stripeLater.customer.subscriptions, [{ id: "sub_vat", treatment: "reverse", rates: [] }]);
  assert.match(stripeLater.alerts[0] ?? "", /^VAT check: Stripe confirmed VAT ID/);
  checkoutCases.push(stripeLater);

  const stripePending = await runStripeCheckCase(
    "Stripe verifies a pending VAT ID: the check is recorded",
    "verified",
    {
      ...pendingCustomer(),
    },
  );
  assert.equal(stripePending.customer.taxExempt, "reverse");
  assert.equal(stripePending.customer.metadata.openbot_vat_pending, "");
  assert.equal(stripePending.alerts.length, 1);
  checkoutCases.push(stripePending);

  const stripeInvalid = await runStripeCheckCase(
    "Stripe finds a pending VAT ID invalid: Polish VAT on the customer and its subscriptions",
    "unverified",
    pendingCustomer(),
  );
  assert.equal(stripeInvalid.customer.taxExempt, "none");
  assert.equal(stripeInvalid.customer.metadata.openbot_vat_id, "");
  assert.deepEqual(stripeInvalid.customer.taxIds, []);
  assert.deepEqual(stripeInvalid.customer.subscriptions, [{ id: "sub_vat", treatment: "standard", rates: [PL_RATE] }]);
  assert.match(stripeInvalid.alerts[0] ?? "", /^VAT check: Stripe's VIES check says .* is not valid/);
  checkoutCases.push(stripeInvalid);

  const stripeInvalidConfirmed = await runStripeCheckCase(
    "Stripe finds an ID that VIES confirmed invalid: OpenBot's VIES check stays",
    "unverified",
    { ...pendingCustomer(), metadata: { openbot_vat_id: VAT_ID, openbot_vat_checked_at: "2026-11-01" } },
  );
  assert.equal(stripeInvalidConfirmed.customer.taxExempt, "reverse");
  assert.deepEqual(stripeInvalidConfirmed.alerts, []);
  checkoutCases.push(stripeInvalidConfirmed);

  const sellerCountry = await runStripeCheckCase("Stripe verifies a Polish VAT ID: no reverse charge", "verified", {
    country: "PL",
    taxExempt: "none",
    metadata: {},
    taxIds: [{ id: "txi_pl", type: "eu_vat", value: VAT_ID, verification: { status: "verified" } }],
  });
  assert.equal(sellerCountry.customer.taxExempt, "none");
  assert.deepEqual(sellerCountry.alerts, []);
  checkoutCases.push(sellerCountry);
} catch (error) {
  failure = error instanceof Error ? error.message : String(error);
}

await mkdir(dirname(OUT), { recursive: true });
await writeFile(
  OUT,
  `${JSON.stringify({ passed: failure === undefined, cases, detailsCases, checkoutCases, failure }, null, 2)}\n`,
);
for (const report of cases) console.log(`PASS ${report.name}: ${report.outcome} (${report.requests.length} requests)`);
for (const report of detailsCases) console.log(`PASS ${report.name}: ${report.status}, ${report.alerts.length} alerts`);
for (const report of checkoutCases)
  console.log(`PASS ${report.name}: ${report.treatment}, ${report.alerts.length} alerts`);
if (failure) {
  console.error(`FAIL ${failure}`);
  process.exit(1);
}
console.log(`Report: ${OUT}`);

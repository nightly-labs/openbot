import {
  type BillingAddress,
  type BillingDetails,
  type BillingDetailsRequest,
  isBillingCountry,
  isEuVatCountry,
  VAT_SELLER_COUNTRY,
  VAT_TAX_RATE,
  vatIdPrefix,
} from "@openbot/contracts/billing-details";
import { sourceText } from "@openbot/i18n/source";
import { Effect, Option, Schema } from "effect";
import { BillingError, type BillingOperationError, stripeFailure, stripeRequest } from "./billing-errors";
import { requestCountry } from "./request-country";
import {
  type StripeClient,
  type StripeCustomerTax,
  type StripeEvent,
  type StripeRequestError,
  type StripeTransportError,
  VAT_METADATA,
} from "./stripe-client";
import type { ViesClient, ViesResult } from "./vies-client";

export type VatTreatment = "standard" | "reverse" | "none";

export interface CheckoutTax {
  rateId: string | null;
  country: string;
  treatment: VatTreatment;
  addressLocked: boolean;
}

const CUSTOMER_METADATA = {
  vatId: "openbot_vat_id",
  viesRequest: "openbot_vies_request",
  checkedAt: "openbot_vat_checked_at",
  pending: "openbot_vat_pending",
  businessSaved: "openbot_business_saved",
} as const;

const VIES_CHECKOUT_DEADLINE_MS = 5_000;

export function vatTreatment(country: string, validVatId: boolean): VatTreatment {
  if (!isEuVatCountry(country)) return "none";
  if (country === VAT_SELLER_COUNTRY || !validVatId) return "standard";
  return "reverse";
}

function confirmedVatId(tax: StripeCustomerTax): string | null {
  if (!tax.country || !isEuVatCountry(tax.country)) return null;
  const prefix = vatIdPrefix(tax.country);
  const ids = tax.taxIds.filter((id) => id.type === "eu_vat" && id.value.startsWith(prefix));
  const recorded = tax.metadata[CUSTOMER_METADATA.vatId];
  const checked =
    ids.find((id) => id.value === recorded) ?? ids.find((id) => id.verification?.status === "verified") ?? null;
  if (checked) return checked.value;
  return tax.country === VAT_SELLER_COUNTRY ? (ids[0]?.value ?? null) : null;
}

function businessFields(companyName: string | null, address: BillingAddress | null): Partial<BillingDetails> {
  return { ...(companyName ? { companyName } : {}), ...(address ? { address } : {}) };
}

export function billingDetailsOf(tax: StripeCustomerTax | null): BillingDetails {
  if (!tax || tax.deleted) return { country: null, vatId: null };
  return {
    country: isBillingCountry(tax.country) ? tax.country : null,
    vatId: confirmedVatId(tax),
    ...(tax.metadata[CUSTOMER_METADATA.businessSaved] === "true" ? businessFields(tax.name, tax.address) : {}),
  };
}

export function withSuggestedCountry(details: BillingDetails, request: Request): BillingDetails {
  const located = requestCountry(request);
  return details.country === null && isBillingCountry(located) ? { ...details, suggestedCountry: located } : details;
}

const stripeCall = <A>(call: () => Effect.Effect<A, StripeRequestError | StripeTransportError>) =>
  stripeRequest(call).pipe(Effect.mapError(stripeFailure));

function countryVatIds(tax: StripeCustomerTax): readonly string[] {
  if (!tax.country || !isEuVatCountry(tax.country)) return [];
  const prefix = vatIdPrefix(tax.country);
  return tax.taxIds.filter((id) => id.type === "eu_vat" && id.value.startsWith(prefix)).map((id) => id.value);
}

function reverseChargeVatIds(tax: StripeCustomerTax): readonly string[] {
  return tax.country && vatTreatment(tax.country, true) === "reverse" ? countryVatIds(tax) : [];
}

function businessAddressSaved(tax: StripeCustomerTax): boolean {
  return (
    tax.metadata[CUSTOMER_METADATA.businessSaved] === "true" &&
    countryVatIds(tax).length > 0 &&
    tax.name !== null &&
    tax.address !== null
  );
}

function pendingVatId(tax: StripeCustomerTax): string | null {
  const pending = tax.metadata[CUSTOMER_METADATA.pending];
  return pending && reverseChargeVatIds(tax).includes(pending) ? pending : null;
}

function refusedByStripe(tax: StripeCustomerTax, vatId: string): boolean {
  return tax.taxIds.some((id) => id.value === vatId && id.verification?.status === "unverified");
}

function uncheckedVatId(tax: StripeCustomerTax): string | null {
  if (confirmedVatId(tax) !== null) return pendingVatId(tax);
  return reverseChargeVatIds(tax).find((vatId) => !refusedByStripe(tax, vatId)) ?? null;
}

function confirmedRecord(vatId: string, check: ViesResult | null, now: number): Record<string, string> {
  return {
    [CUSTOMER_METADATA.vatId]: vatId,
    [CUSTOMER_METADATA.viesRequest]: check?.requestIdentifier ?? "",
    [CUSTOMER_METADATA.checkedAt]: new Date(now).toISOString(),
    [CUSTOMER_METADATA.pending]: "",
  };
}

function pendingRecord(vatId: string): Record<string, string> {
  return {
    [CUSTOMER_METADATA.vatId]: vatId,
    [CUSTOMER_METADATA.viesRequest]: "",
    [CUSTOMER_METADATA.checkedAt]: "",
    [CUSTOMER_METADATA.pending]: vatId,
  };
}

const CLEARED_RECORD: Readonly<Record<string, string>> = {
  [CUSTOMER_METADATA.vatId]: "",
  [CUSTOMER_METADATA.viesRequest]: "",
  [CUSTOMER_METADATA.checkedAt]: "",
  [CUSTOMER_METADATA.pending]: "",
  [CUSTOMER_METADATA.businessSaved]: "",
};

function subscriptionChangeText(customerId: string, change: { id: string; from: string }, to: VatTreatment): string {
  return `VAT check: subscription ${change.id} of customer ${customerId} changed from ${change.from} to ${to} VAT from its next invoice.`;
}

function pendingText(customerId: string, vatId: string): string {
  return `VAT check: VIES did not answer for VAT ID ${vatId} of customer ${customerId}. The customer has reverse charge until VIES answers. Each checkout and Stripe's own VIES check try again. Check the ID in VIES.`;
}

function invalidLaterText(customerId: string, vatId: string, source: string): string {
  return `VAT check: ${source} says that VAT ID ${vatId} of customer ${customerId} is not valid, so OpenBot removed it and the customer now pays Polish VAT. Check the invoices that had reverse charge, and ask the customer to save a valid VAT ID.`;
}

const standardRate = Effect.fn("BillingTax.standardRate")(function* (
  stripe: StripeClient,
): Effect.fn.Return<string, BillingError | BillingOperationError> {
  const rateId = yield* stripeCall(() => stripe.findTaxRate(VAT_TAX_RATE.metadataKey, VAT_TAX_RATE.metadataValue));
  if (rateId) return rateId;
  console.error("billing: the standard VAT Tax Rate is missing; run scripts/stripe-bootstrap.ts");
  return yield* new BillingError(503, "vat_unavailable", sourceText("error.billing.vatUnavailable"));
});

const removeVatId = Effect.fn("BillingTax.removeVatId")(function* (
  stripe: StripeClient,
  customerId: string,
  tax: StripeCustomerTax,
  vatId: string,
): Effect.fn.Return<void, BillingError | BillingOperationError> {
  for (const id of tax.taxIds) {
    if (id.type === "eu_vat" && id.value === vatId)
      yield* stripeCall(() => stripe.deleteCustomerTaxId(customerId, id.id));
  }
});

const applyVatRecord = Effect.fn("BillingTax.applyVatRecord")(function* (
  stripe: StripeClient,
  customerId: string,
  treatment: VatTreatment,
  metadata: Readonly<Record<string, string>>,
): Effect.fn.Return<readonly string[], BillingError | BillingOperationError> {
  yield* stripeCall(() =>
    stripe.setCustomerTax(customerId, { taxExempt: treatment === "reverse" ? "reverse" : "none", metadata }),
  );
  const changed = yield* syncSubscriptionTax(stripe, customerId, treatment);
  return changed.map((change) => subscriptionChangeText(customerId, change, treatment));
});

export interface CheckoutTaxResult {
  tax: CheckoutTax | null;
  vatChanges: readonly string[];
}

export const checkoutTax = Effect.fn("BillingTax.checkoutTax")(function* (
  stripe: StripeClient,
  vies: ViesClient,
  customerId: string,
  countryRequired: boolean,
  now: number,
): Effect.fn.Return<CheckoutTaxResult, BillingError | BillingOperationError> {
  const tax = yield* stripeCall(() => stripe.getCustomerTax(customerId));
  if (!tax.country || !isBillingCountry(tax.country)) {
    if (!countryRequired) return { tax: null, vatChanges: [] };
    return yield* new BillingError(409, "billing_country_required", sourceText("error.billing.countryRequired"));
  }
  const country = tax.country;
  const recheckId = uncheckedVatId(tax);
  const answer = recheckId
    ? Option.getOrNull(yield* Effect.option(vies.check(recheckId, VIES_CHECKOUT_DEADLINE_MS)))
    : null;
  const validVatId = answer ? answer.valid : recheckId !== null || confirmedVatId(tax) !== null;
  const treatment = vatTreatment(country, validVatId);
  const rateId = treatment === "standard" ? yield* standardRate(stripe) : null;
  const vatChanges: string[] = [];
  if (recheckId && answer?.valid) {
    vatChanges.push(
      `VAT check: VIES confirmed VAT ID ${recheckId} of customer ${customerId} at checkout, so the customer has reverse charge.`,
      ...(yield* applyVatRecord(stripe, customerId, treatment, confirmedRecord(recheckId, answer, now))),
    );
  } else if (recheckId && answer) {
    yield* removeVatId(stripe, customerId, tax, recheckId);
    vatChanges.push(
      invalidLaterText(customerId, recheckId, "VIES"),
      ...(yield* applyVatRecord(stripe, customerId, treatment, CLEARED_RECORD)),
    );
  } else if (recheckId && pendingVatId(tax) !== recheckId) {
    vatChanges.push(
      pendingText(customerId, recheckId),
      ...(yield* applyVatRecord(stripe, customerId, treatment, pendingRecord(recheckId))),
    );
  } else {
    const taxExempt = treatment === "reverse" ? "reverse" : "none";
    if (tax.taxExempt !== taxExempt)
      yield* stripeCall(() => stripe.setCustomerTax(customerId, { taxExempt, metadata: {} }));
  }
  const addressLocked = answer?.valid !== false && businessAddressSaved(tax);
  return { tax: { rateId, country, treatment, addressLocked }, vatChanges };
});

export type StripeVatStatus = "verified" | "unverified";

export const applyStripeVatCheck = Effect.fn("BillingTax.applyStripeVatCheck")(function* (
  stripe: StripeClient,
  customerId: string,
  vatId: string,
  status: StripeVatStatus,
  now: number,
): Effect.fn.Return<readonly string[], BillingError | BillingOperationError> {
  const tax = yield* stripeCall(() => stripe.getCustomerTax(customerId));
  if (tax.deleted || !reverseChargeVatIds(tax).includes(vatId)) return [];
  const pending = pendingVatId(tax) === vatId;
  const recorded = tax.metadata[CUSTOMER_METADATA.vatId] === vatId;
  if (status === "verified") {
    if (recorded && !pending) return [];
    return [
      `VAT check: Stripe confirmed VAT ID ${vatId} of customer ${customerId} in VIES, so the customer has reverse charge.`,
      ...(yield* applyVatRecord(stripe, customerId, "reverse", confirmedRecord(vatId, null, now))),
    ];
  }
  if (!pending) return [];
  yield* removeVatId(stripe, customerId, tax, vatId);
  return [
    invalidLaterText(customerId, vatId, "Stripe's VIES check"),
    ...(yield* applyVatRecord(stripe, customerId, "standard", CLEARED_RECORD)),
  ];
});

const taxIdEventSchema = Schema.Struct({
  type: Schema.Literal("eu_vat"),
  value: Schema.String,
  customer: Schema.String,
  verification: Schema.Struct({ status: Schema.Literals(["verified", "unverified"]) }),
});

export function stripeVatCheckOf(
  event: StripeEvent,
): { customerId: string; vatId: string; status: StripeVatStatus } | null {
  if (event.type !== "customer.tax_id.updated") return null;
  const taxId = Schema.decodeUnknownOption(taxIdEventSchema)(event.data.object);
  if (Option.isNone(taxId)) return null;
  return { customerId: taxId.value.customer, vatId: taxId.value.value, status: taxId.value.verification.status };
}

export const setCustomerBillingDetails = Effect.fn("BillingTax.setCustomerBillingDetails")(function* (
  stripe: StripeClient,
  vies: ViesClient,
  customerId: string,
  request: BillingDetailsRequest,
  now: number,
): Effect.fn.Return<{ details: BillingDetails; vatChanges: readonly string[] }, BillingError | BillingOperationError> {
  const vatId = request.vatId ?? null;
  const needsCheck = vatId !== null && vatTreatment(request.country, true) === "reverse";
  const answer = needsCheck ? yield* Effect.option(vies.check(vatId)) : Option.none();
  const check = Option.getOrNull(answer);
  if (check && !check.valid)
    return yield* new BillingError(400, "vat_id_invalid", sourceText("error.billing.vatIdInvalid"));
  const tax = yield* stripeCall(() => stripe.getCustomerTax(customerId));
  const unansweredVatId = needsCheck && Option.isNone(answer) ? vatId : null;
  const keptCheck =
    unansweredVatId !== null && confirmedVatId(tax) === unansweredVatId && pendingVatId(tax) !== unansweredVatId;
  const stripeRecheck = unansweredVatId !== null && !keptCheck;
  for (const id of tax.taxIds) {
    if (id.type === "eu_vat" && (id.value !== vatId || stripeRecheck))
      yield* stripeCall(() => stripe.deleteCustomerTaxId(customerId, id.id));
  }
  if (vatId && (stripeRecheck || !tax.taxIds.some((id) => id.type === "eu_vat" && id.value === vatId)))
    yield* stripeCall(() => stripe.addCustomerVatId(customerId, vatId));
  const treatment = vatTreatment(request.country, check?.valid === true || unansweredVatId !== null);
  const metadata = keptCheck
    ? {}
    : unansweredVatId
      ? pendingRecord(unansweredVatId)
      : check && vatId
        ? confirmedRecord(vatId, check, now)
        : CLEARED_RECORD;
  const business = vatId ? (request.business ?? null) : null;
  const sameCountry = tax.country === request.country;
  const businessMark: Readonly<Record<string, string>> =
    business || !sameCountry || !vatId ? { [CUSTOMER_METADATA.businessSaved]: business ? "true" : "" } : {};
  const savedMetadata: Readonly<Record<string, string>> = { ...tax.metadata, ...metadata, ...businessMark };
  yield* stripeCall(() =>
    stripe.setCustomerTax(customerId, {
      ...(sameCountry && !business ? {} : { country: request.country }),
      ...(business ? { business } : {}),
      taxExempt: treatment === "reverse" ? "reverse" : "none",
      metadata: { ...metadata, ...businessMark },
    }),
  );
  const changed = yield* syncSubscriptionTax(stripe, customerId, treatment);
  const vatChanges = [
    ...(unansweredVatId
      ? [
          keptCheck
            ? `VAT check: VIES did not answer for VAT ID ${unansweredVatId} of customer ${customerId}. This ID was confirmed before, so the customer keeps reverse charge.`
            : pendingText(customerId, unansweredVatId),
        ]
      : []),
    ...changed.map(
      (subscription) =>
        `VAT check: customer ${customerId} changed its billing details from ${tax.country ?? "no country"} to ${request.country}, so subscription ${subscription.id} changed from ${subscription.from} to ${treatment} VAT from its next invoice. Check the country.`,
    ),
  ];
  const details: BillingDetails = {
    country: request.country,
    vatId,
    ...(business
      ? businessFields(business.companyName, business.address)
      : savedMetadata[CUSTOMER_METADATA.businessSaved] === "true"
        ? businessFields(tax.name, tax.address)
        : {}),
  };
  return { details, vatChanges };
});

const OPEN_SUBSCRIPTION_STATUSES = new Set(["active", "trialing", "past_due", "unpaid", "incomplete", "paused"]);

const syncSubscriptionTax = Effect.fn("BillingTax.syncSubscriptionTax")(function* (
  stripe: StripeClient,
  customerId: string,
  treatment: VatTreatment,
): Effect.fn.Return<readonly { id: string; from: string }[], BillingError | BillingOperationError> {
  const subscriptions = (yield* stripeCall(() => stripe.listCustomerSubscriptions(customerId))).filter(
    (subscription) =>
      OPEN_SUBSCRIPTION_STATUSES.has(subscription.status) &&
      !subscription.automatic_tax?.enabled &&
      subscription.metadata[VAT_METADATA.treatment] !== undefined,
  );
  if (subscriptions.length === 0) return [];
  const rateIds = treatment === "standard" ? [yield* standardRate(stripe)] : [];
  const changed: { id: string; from: string }[] = [];
  for (const subscription of subscriptions) {
    const current = (subscription.default_tax_rates ?? []).map((rate) => rate.id);
    const sameRates = current.length === rateIds.length && current.every((id, index) => id === rateIds[index]);
    const from = subscription.metadata[VAT_METADATA.treatment] ?? "";
    if (sameRates && from === treatment) continue;
    yield* stripeCall(() => stripe.setSubscriptionTaxRates(subscription.id, rateIds, treatment));
    if (from !== treatment) changed.push({ id: subscription.id, from });
  }
  return changed;
});

const paidCheckoutSchema = Schema.Struct({
  id: Schema.String,
  metadata: Schema.optional(Schema.NullOr(Schema.Record(Schema.String, Schema.String))),
  customer_details: Schema.optional(
    Schema.NullOr(
      Schema.Struct({
        address: Schema.optional(
          Schema.NullOr(Schema.Struct({ country: Schema.optional(Schema.NullOr(Schema.String)) })),
        ),
      }),
    ),
  ),
});

export function vatAlertText(text: string): string {
  return text.replace(/^(VAT check|VAT limit): /, "🧾 **$1** · ");
}

export function checkoutCountryMismatch(object: StripeEvent["data"]["object"]): string | null {
  const session = Schema.decodeUnknownOption(paidCheckoutSchema)(object);
  if (Option.isNone(session)) return null;
  if (session.value.metadata?.[VAT_METADATA.addressLocked] === "true") return null;
  const declared = session.value.metadata?.[VAT_METADATA.country];
  const paid = session.value.customer_details?.address?.country;
  if (!declared || !paid || declared === paid) return null;
  const treatment = session.value.metadata?.[VAT_METADATA.treatment] ?? "unknown";
  return `VAT check: Checkout page ${session.value.id} took the VAT of ${declared} (${treatment}), but its billing address is in ${paid}. Check the VAT of its invoice.`;
}

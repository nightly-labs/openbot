import {
  BILLING_COUNTRIES,
  type BillingAddress,
  type BillingDetails,
  type BillingDetailsRequest,
  isEuVatCountry,
  normalizeVatId,
  parseBillingBusiness,
  vatIdPrefix,
} from "@openbot/contracts/billing-details";
import { Building, Button, ConfirmDialog, Field, Input, Label, Pencil, SearchSelect } from "@openbot/ui";
import { createMemo, createSignal, createUniqueId, Show, untrack } from "solid-js";
import { useText } from "../../text";

export interface BillingDetailsCalls {
  getDetails: () => Promise<BillingDetails>;
  setDetails: (request: BillingDetailsRequest) => Promise<BillingDetails>;
}

export interface BillingAddressDraft {
  line1: string;
  line2: string;
  postalCode: string;
  city: string;
}

export interface BillingDetailsDraft {
  country: string | null;
  vatId: string;
  companyName?: string;
  address?: BillingAddressDraft;
}

const EMPTY_ADDRESS: BillingAddressDraft = { line1: "", line2: "", postalCode: "", city: "" };

function addressDraft(address: BillingAddress | null | undefined): BillingAddressDraft {
  return address ? { ...address, line2: address.line2 ?? "" } : EMPTY_ADDRESS;
}

export function billingDetailsDraft(details: BillingDetails | null): BillingDetailsDraft {
  return {
    country: details?.country ?? details?.suggestedCountry ?? null,
    vatId: details?.vatId ?? "",
    companyName: details?.companyName ?? "",
    address: addressDraft(details?.address),
  };
}

function hasVatId(draft: BillingDetailsDraft): boolean {
  return draft.country !== null && isEuVatCountry(draft.country) && draft.vatId.trim() !== "";
}

function businessComplete(draft: BillingDetailsDraft): boolean {
  return parseBillingBusiness(draft.companyName, draft.address) !== null;
}

export function billingDetailsRequest(draft: BillingDetailsDraft): BillingDetailsRequest | null {
  if (!draft.country) return null;
  if (!hasVatId(draft)) return { country: draft.country };
  const vatId = normalizeVatId(draft.country, draft.vatId);
  const business = parseBillingBusiness(draft.companyName, draft.address);
  return vatId && business ? { country: draft.country, vatId, business } : null;
}

function sameAddress(saved: BillingAddress | null | undefined, requested: BillingAddress): boolean {
  return (
    saved?.line1 === requested.line1 &&
    (saved.line2 ?? null) === requested.line2 &&
    saved.postalCode === requested.postalCode &&
    saved.city === requested.city
  );
}

function sameDetails(saved: BillingDetails, request: BillingDetailsRequest): boolean {
  if (saved.country !== request.country || saved.vatId !== (request.vatId ?? null)) return false;
  if (!request.business) return true;
  return saved.companyName === request.business.companyName && sameAddress(saved.address, request.business.address);
}

export async function saveBillingDetails(
  calls: BillingDetailsCalls,
  saved: BillingDetails | null,
  draft: BillingDetailsDraft,
): Promise<BillingDetails | null> {
  const request = billingDetailsRequest(draft);
  if (!request) return saved;
  if (saved && sameDetails(saved, request)) return saved;
  return calls.setDetails(request);
}

function billingDetailsProblem(
  draft: BillingDetailsDraft,
): "billing.details.countryMissing" | "billing.details.vatIdInvalid" | "billing.details.businessMissing" {
  if (draft.country === null) return "billing.details.countryMissing";
  if (!normalizeVatId(draft.country, draft.vatId)) return "billing.details.vatIdInvalid";
  return "billing.details.businessMissing";
}

export function BillingDetailsFields(props: {
  value: BillingDetailsDraft;
  onChange: (value: BillingDetailsDraft) => void;
  disabled?: boolean | undefined;
}) {
  const { t, locale } = useText();
  const countryLabel = `billing-details-country-${createUniqueId()}`;
  const countryValue = `${countryLabel}-value`;
  let root: HTMLDivElement | undefined;
  const listMount = () => root?.closest("[role=dialog],[role=alertdialog]") ?? undefined;
  const countries = createMemo(() => {
    const regionNames = new Intl.DisplayNames([locale()], { type: "region" });
    const collator = new Intl.Collator(locale());
    return BILLING_COUNTRIES.map((code) => ({ code, name: regionNames.of(code) ?? code })).sort((a, b) =>
      collator.compare(a.name, b.name),
    );
  });
  const selectedCountry = createMemo(() => {
    const code = props.value.country;
    return code === null ? null : (countries().find((country) => country.code === code) ?? { code, name: code });
  });
  const companyLabel = `billing-details-company-${createUniqueId()}`;
  const companyValue = `${companyLabel}-value`;
  const companyErrorId = `${companyLabel}-error`;
  const [companyOpen, setCompanyOpen] = createSignal(false);
  const companyError = () => {
    if (!hasVatId(props.value) || billingDetailsRequest(props.value)) return undefined;
    return t(billingDetailsProblem(props.value));
  };
  const companyDescribedBy = () => (companyError() ? companyErrorId : undefined);
  const euCountry = () => {
    const country = props.value.country;
    return country !== null && isEuVatCountry(country) ? country : null;
  };

  return (
    <div ref={root} class="billing-details-fields">
      <div class="ui-field billing-details-wide">
        <Label id={countryLabel}>{t("billing.details.country")}</Label>
        <SearchSelect
          options={countries()}
          value={selectedCountry()}
          optionValue={(country) => country.code}
          label={(country) => country.name}
          disabled={props.disabled}
          mount={listMount()}
          aria-labelledby={`${countryLabel} ${countryValue}`}
          onChange={(country) => props.onChange({ ...props.value, country: country.code })}
        >
          <span
            id={countryValue}
            class="ui-select-value billing-details-country"
            data-empty={props.value.country === null ? "" : undefined}
          >
            {selectedCountry()?.name ?? t("billing.details.countryPlaceholder")}
          </span>
        </SearchSelect>
      </div>
      <Show when={euCountry()}>
        {(country) => (
          <>
            <div class="ui-field billing-details-wide" data-invalid={companyError() ? "" : undefined}>
              <Label id={companyLabel}>{t("billing.details.vatId")}</Label>
              <Button
                variant="outline"
                fullWidth
                class="billing-company-trigger"
                aria-labelledby={`${companyLabel} ${companyValue}`}
                aria-describedby={companyDescribedBy()}
                disabled={props.disabled}
                onClick={() => setCompanyOpen(true)}
              >
                <CompanySummary id={companyValue} value={props.value} />
                <Pencil aria-hidden="true" />
              </Button>
              <Show when={companyError()}>
                {(message) => (
                  <div id={companyErrorId} class="ui-field-error" role="alert">
                    {message()}
                  </div>
                )}
              </Show>
            </div>
            <Show when={companyOpen()}>
              <CompanyDialog
                country={country()}
                value={props.value}
                onSave={props.onChange}
                onClose={() => setCompanyOpen(false)}
              />
            </Show>
          </>
        )}
      </Show>
    </div>
  );
}

function CompanySummary(props: { id: string; value: BillingDetailsDraft }) {
  const { t } = useText();
  return (
    <span id={props.id} class="billing-company-summary" data-empty={hasVatId(props.value) ? undefined : ""}>
      <Show when={hasVatId(props.value)} fallback={t("billing.details.vatIdAdd")}>
        <span>{props.value.vatId.trim()}</span>
        <Show when={businessComplete(props.value)}>
          <span class="billing-company-name">{props.value.companyName?.trim()}</span>
        </Show>
      </Show>
    </span>
  );
}

type CompanyProblem = "billing.details.vatIdInvalid" | "billing.details.businessMissing";

function CompanyDialog(props: {
  country: string;
  value: BillingDetailsDraft;
  onSave: (value: BillingDetailsDraft) => void;
  onClose: () => void;
}) {
  const { t } = useText();
  const [draft, setDraft] = createSignal<BillingDetailsDraft>(untrack(() => props.value));
  const [problem, setProblem] = createSignal<CompanyProblem | null>(null);
  const edit = (next: BillingDetailsDraft) => {
    setProblem(null);
    setDraft(next);
  };
  const finish = (next: BillingDetailsDraft) => {
    props.onSave(next);
    props.onClose();
  };
  const companyProblem = (current: BillingDetailsDraft): CompanyProblem | null => {
    if (!normalizeVatId(props.country, current.vatId)) return "billing.details.vatIdInvalid";
    return businessComplete(current) ? null : "billing.details.businessMissing";
  };
  const save = () => {
    const current = draft();
    if (current.vatId.trim() === "") {
      finish({ ...props.value, vatId: "" });
      return;
    }
    const found = companyProblem(current);
    if (found) {
      setProblem(found);
      return;
    }
    finish({
      ...props.value,
      vatId: current.vatId,
      companyName: current.companyName ?? "",
      address: current.address ?? EMPTY_ADDRESS,
    });
  };
  const vatIdError = () =>
    problem() === "billing.details.vatIdInvalid" ? t("billing.details.vatIdInvalid") : undefined;
  const businessError = () =>
    problem() === "billing.details.businessMissing" ? t("billing.details.businessMissing") : undefined;
  return (
    <ConfirmDialog
      open
      tone="default"
      icon={<Building />}
      title={t("billing.details.companyTitle")}
      confirmLabel={t("common.save")}
      initialFocus="field"
      error={businessError()}
      onCancel={props.onClose}
      onConfirm={save}
    >
      <div class="billing-details-fields">
        <Field label={t("billing.details.vatId")} error={vatIdError()} class="billing-details-wide">
          <Input
            value={draft().vatId}
            placeholder={vatIdPrefix(props.country)}
            autocomplete="off"
            spellcheck={false}
            onValueChange={(vatId) => edit({ ...draft(), vatId })}
          />
        </Field>
        <BusinessFields value={draft()} onChange={edit} />
      </div>
    </ConfirmDialog>
  );
}

function BusinessField(props: {
  label: string;
  value: string;
  autocomplete: string;
  class?: string | undefined;
  disabled: boolean | undefined;
  onChange: (value: string) => void;
}) {
  return (
    <Field label={props.label} class={props.class}>
      <Input
        value={props.value}
        autocomplete={props.autocomplete}
        disabled={props.disabled}
        onValueChange={props.onChange}
      />
    </Field>
  );
}

function BusinessFields(props: {
  value: BillingDetailsDraft;
  onChange: (value: BillingDetailsDraft) => void;
  disabled?: boolean | undefined;
}) {
  const { t } = useText();
  const address = () => props.value.address ?? EMPTY_ADDRESS;
  const companyName = () => props.value.companyName ?? "";
  const setAddress = (field: keyof BillingAddressDraft, value: string) =>
    props.onChange({ ...props.value, address: { ...address(), [field]: value } });
  return (
    <>
      <BusinessField
        label={t("billing.details.companyName")}
        value={companyName()}
        autocomplete="organization"
        class="billing-details-wide"
        disabled={props.disabled}
        onChange={(name) => props.onChange({ ...props.value, companyName: name })}
      />
      <BusinessField
        label={t("billing.details.addressLine1")}
        value={address().line1}
        autocomplete="address-line1"
        class="billing-details-wide"
        disabled={props.disabled}
        onChange={(value) => setAddress("line1", value)}
      />
      <BusinessField
        label={t("billing.details.addressLine2")}
        value={address().line2}
        autocomplete="address-line2"
        class="billing-details-wide"
        disabled={props.disabled}
        onChange={(value) => setAddress("line2", value)}
      />
      <BusinessField
        label={t("billing.details.postalCode")}
        value={address().postalCode}
        autocomplete="postal-code"
        disabled={props.disabled}
        onChange={(value) => setAddress("postalCode", value)}
      />
      <BusinessField
        label={t("billing.details.city")}
        value={address().city}
        autocomplete="address-level2"
        disabled={props.disabled}
        onChange={(value) => setAddress("city", value)}
      />
    </>
  );
}

export function createBillingDetailsForm(calls: () => BillingDetailsCalls | undefined) {
  const { t, errorMessage } = useText();
  const [saved, setSaved] = createSignal<BillingDetails | null>(null);
  const [draft, setDraft] = createSignal<BillingDetailsDraft>(billingDetailsDraft(null));
  const [edited, setEdited] = createSignal(false);
  const [saving, setSaving] = createSignal(false);
  const [error, setError] = createSignal<string | null>(null);
  const [known, setKnown] = createSignal(false);
  const api = untrack(calls);
  const loaded: Promise<string | null> = api
    ? api.getDetails().then(
        (details) => {
          setSaved(details);
          if (!untrack(edited)) setDraft(billingDetailsDraft(details));
          setKnown(true);
          return details.country;
        },
        () => {
          setKnown(true);
          return null;
        },
      )
    : Promise.resolve(null);
  async function save(): Promise<boolean> {
    const current = calls();
    if (!current) return true;
    if (!billingDetailsRequest(draft())) {
      if (!hasVatId(draft())) setError(t(billingDetailsProblem(draft())));
      return false;
    }
    setSaving(true);
    setError(null);
    try {
      setSaved(await saveBillingDetails(current, saved(), draft()));
      return true;
    } catch (failure) {
      setError(errorMessage(failure, t("billing.details.saveFailed")));
      return false;
    } finally {
      setSaving(false);
    }
  }
  return {
    saved,
    known,
    draft,
    saving,
    error,
    loaded,
    save,
    edit: (next: BillingDetailsDraft) => {
      setEdited(true);
      setError(null);
      setDraft(next);
    },
  };
}

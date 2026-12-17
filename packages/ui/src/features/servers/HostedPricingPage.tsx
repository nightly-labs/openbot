import { BILLING_PLANS, type BillingCurrency, type BillingPlanId } from "@openbot/contracts/billing";
import { isWithdrawalConsumer } from "@openbot/contracts/billing-details";
import type { HostedServerCatalogPlan } from "@openbot/contracts/hosted-servers";
import { LICENSE_MAX_USERS, type LicenseTier, type PricingOrder } from "@openbot/contracts/license";
import {
  Alert,
  AlertActions,
  AlertContent,
  AlertDescription,
  AlertIcon,
  AlertTitle,
  ArrowRight,
  Button,
  Checkbox,
  ErrorReference,
  MessageSquare,
  Monitor,
  OctagonX,
  TriangleAlert,
} from "@openbot/ui";
import type { UserErrorDetails } from "@openbot/user-errors";
import { type Accessor, createEffect, createSignal, createUniqueId, Show, untrack } from "solid-js";
import { useText } from "../../text";
import { type BillingDetailsDraft, BillingDetailsFields, billingDetailsRequest } from "../billing/BillingDetailsFields";
import { OrderForm, type OrderFormOrder, type OrderFormProps } from "../billing/OrderForm";
import { PageHeader, type PageHeaderFrame } from "../window/PageHeader";
import { AddServerOtherOptions } from "./AddServerDialog";

const RARITY = ["154, 163, 184", "56, 168, 255", "56, 71, 255", "164, 108, 245", "236, 72, 153", "255, 106, 43"];

const LICENSE_RARITY_STEPS: Record<LicenseTier | "none", number> = { none: 0, starter: 1, team: 2 };

const FIRST_SERVER: BillingPlanId = "standard";
const FIRST_LICENSE: LicenseTier = "team";

const PRICING_MAX_MEMBERS = Math.max(LICENSE_MAX_USERS, ...BILLING_PLANS.map((plan) => plan.memberLimit));

const CONSENT_POLICY_MARKER = "";
const CONSENT_TERMS_MARKER = "";
const CONSENT_MARKERS = new RegExp(`(${CONSENT_POLICY_MARKER}|${CONSENT_TERMS_MARKER})`);

export interface HostedPricingPageProps {
  plans: readonly HostedServerCatalogPlan[];
  customServer?: OrderFormProps["customServer"];
  currency?: BillingCurrency | undefined;
  currencyLocked?: boolean | undefined;
  used?: number | undefined;
  licenseTrialEnd?: number | undefined;
  offerLicense: boolean;
  thisComputer: boolean;
  localServerMissing?: boolean | undefined;
  serverLimit?: number | null | undefined;
  overlay?: boolean | undefined;
  headerFrame?: PageHeaderFrame | undefined;
  busy: boolean;
  error: UserErrorDetails | null;
  errorTitle?: string | undefined;
  billingDetails?: BillingDetailsDraft | undefined;
  initialOrder?: PricingOrder | undefined;
  onBillingDetailsChange?: ((details: BillingDetailsDraft) => void) | undefined;
  onSubmit: (order: PricingOrder, consent: OrderConsent) => void;
  onClose: () => void;
  onOpenPrivacy: () => void;
  onOpenTerms: () => void;
  onContactUs?: (() => void) | undefined;
  onManageServers?: (() => void) | undefined;
  onCreateLocal?: (() => void) | undefined;
  onInstallServer?: (() => void) | undefined;
  onDownloadApp?: (() => void) | undefined;
  onJoinWithInvite?: (() => void) | undefined;
}

export interface OrderConsent {
  earlyStart: boolean;
}

export function HostedPricingPage(props: HostedPricingPageProps) {
  const { t } = useText();
  const initialOrder = untrack(() => props.initialOrder);
  const initialServer = initialOrder?.configuration ? null : initialOrder ? initialOrder.server : FIRST_SERVER;
  const initialLicense = untrack(() =>
    props.offerLicense ? (initialOrder ? (initialOrder.license?.tier ?? null) : FIRST_LICENSE) : null,
  );
  const [order, setOrder] = createSignal<{ server: BillingPlanId | null; license: LicenseTier | null }>({
    server: initialServer,
    license: initialLicense,
  });
  const [controlsMount, setControlsMount] = createSignal<HTMLElement>();

  const accent = () => {
    const size = props.plans.findIndex((plan) => plan.id === order().server) + 1;
    const step = size + LICENSE_RARITY_STEPS[order().license ?? "none"];
    return RARITY[Math.min(RARITY.length - 1, step)] ?? RARITY[0];
  };
  const otherOptions = () =>
    Boolean(props.onCreateLocal || props.onInstallServer || props.onDownloadApp || props.onJoinWithInvite);
  const action = (current: Accessor<OrderFormOrder>) => (
    <OrderAction
      order={current}
      busy={props.busy}
      serverBlocked={props.serverLimit != null}
      thisComputer={props.thisComputer}
      onCreateLocal={props.thisComputer && props.localServerMissing ? props.onCreateLocal : undefined}
      billingDetails={props.billingDetails}
      onBillingDetailsChange={props.onBillingDetailsChange}
      onSubmit={props.onSubmit}
      onClose={props.onClose}
      onOpenPrivacy={props.onOpenPrivacy}
      onOpenTerms={props.onOpenTerms}
    />
  );
  const contact = () => (
    <Show when={props.onContactUs}>
      {(onContactUs) => (
        <Button class="hosted-pricing-pill" onClick={() => onContactUs()()}>
          <MessageSquare aria-hidden="true" />
          {t("billing.license.contact.action")}
        </Button>
      )}
    </Show>
  );
  const back = () => {
    if (!props.busy) props.onClose();
  };
  const remember = (next: OrderFormOrder) => setOrder({ server: next.server, license: next.license?.tier ?? null });
  const noServerTitle = () => (props.thisComputer ? t("billing.order.server.thisComputer") : undefined);

  return (
    <section
      class="hosted-pricing-page"
      data-overlay={props.overlay ? "" : undefined}
      aria-labelledby="hosted-pricing-title"
      onKeyDown={(event) => {
        if (event.key !== "Escape" || event.defaultPrevented || props.busy) return;
        event.preventDefault();
        props.onClose();
      }}
    >
      <PageHeader
        class="hosted-pricing-header"
        title={t("sitePage.pricing.heading")}
        headingId="hosted-pricing-title"
        onBack={back}
        frame={props.headerFrame}
      >
        <div class="hosted-pricing-header-controls" ref={setControlsMount} />
        <Show when={otherOptions()}>
          <AddServerOtherOptions
            disabled={props.busy}
            onCreateLocal={props.onCreateLocal}
            onInstallServer={props.onInstallServer}
            onDownloadApp={props.onDownloadApp}
            onJoinWithInvite={props.onJoinWithInvite}
          />
        </Show>
      </PageHeader>
      <div class="hosted-pricing-scroll">
        <div class="hosted-pricing-hero" style={{ "--hosted-pricing-accent": accent() }}>
          <Show when={props.serverLimit ?? null}>
            {(limit) => (
              <Alert class="hosted-pricing-alert" tone="warning" role="alert">
                <AlertIcon>
                  <TriangleAlert />
                </AlertIcon>
                <AlertContent>
                  <AlertTitle>{t("server.add.limit.title")}</AlertTitle>
                  <AlertDescription>{t("server.add.limit.description", { count: limit() })}</AlertDescription>
                </AlertContent>
                <Show when={props.onManageServers}>
                  {(onManageServers) => (
                    <AlertActions>
                      <Button size="sm" onClick={() => onManageServers()()}>
                        {t("server.add.limit.manage")}
                      </Button>
                    </AlertActions>
                  )}
                </Show>
              </Alert>
            )}
          </Show>
          <Show when={props.error}>
            {(failure) => (
              <Alert class="hosted-pricing-alert" tone="danger" role="alert">
                <AlertIcon>
                  <OctagonX />
                </AlertIcon>
                <AlertContent>
                  <AlertTitle>{props.errorTitle ?? t("settings.hostedServers.createFailed")}</AlertTitle>
                  <AlertDescription>{failure().message}</AlertDescription>
                  <ErrorReference reference={failure().reference} />
                </AlertContent>
              </Alert>
            )}
          </Show>

          <OrderForm
            plans={props.plans}
            customServer={props.customServer}
            currency={props.currency}
            currencyLocked={props.currencyLocked}
            used={props.used}
            licenseTrialEnd={props.licenseTrialEnd}
            initialServer={initialServer}
            initialLicense={initialLicense}
            initialInterval={initialOrder?.interval}
            initialUsers={initialOrder?.license?.users}
            noServerTitle={noServerTitle()}
            controlsMount={controlsMount()}
            action={action}
            contact={contact}
            onOrderChange={remember}
          />

          <Show when={props.onContactUs}>
            {(onContactUs) => (
              <section class="hosted-pricing-strip" aria-labelledby="hosted-pricing-enterprise">
                <div>
                  <h2 id="hosted-pricing-enterprise">{t("sitePage.pricing.enterprise.title")}</h2>
                  <p>{t("sitePage.pricing.enterprise.body", { count: PRICING_MAX_MEMBERS })}</p>
                </div>
                <Button class="hosted-pricing-pill" onClick={() => onContactUs()()}>
                  <MessageSquare aria-hidden="true" />
                  {t("sitePage.pricing.enterprise.contact")}
                </Button>
              </section>
            )}
          </Show>
        </div>
      </div>
    </section>
  );
}

function OrderAction(props: {
  order: Accessor<OrderFormOrder>;
  busy: boolean;
  serverBlocked: boolean;
  thisComputer: boolean;
  onCreateLocal: (() => void) | undefined;
  billingDetails: BillingDetailsDraft | undefined;
  onBillingDetailsChange: ((details: BillingDetailsDraft) => void) | undefined;
  onSubmit: (order: PricingOrder, consent: OrderConsent) => void;
  onClose: () => void;
  onOpenPrivacy: () => void;
  onOpenTerms: () => void;
}) {
  const { t } = useText();
  const [accepted, setAccepted] = createSignal(false);
  const earlyStartAsked = () =>
    props.order().server !== null && !props.serverBlocked && isWithdrawalConsumer(props.billingDetails);
  const [earlyStart, setEarlyStart] = createSignal(false);
  createEffect(earlyStartAsked, (asked) => {
    if (!asked) setEarlyStart(false);
  });
  const id = `hosted-pricing-consent-${createUniqueId()}`;
  const buying = () => props.order().server !== null || props.order().license !== null;
  const label = () =>
    props.order().configuration
      ? t("billing.custom.checkout")
      : props.order().server === null
        ? t("billing.order.cta.license")
        : t("billing.order.cta.server");
  const detailsMissing = () =>
    props.billingDetails !== undefined && billingDetailsRequest(props.billingDetails) === null;
  const blocked = () =>
    !accepted() ||
    (earlyStartAsked() && !earlyStart()) ||
    props.busy ||
    detailsMissing() ||
    (props.serverBlocked && props.order().server !== null);
  const keepContent = () =>
    props.thisComputer ? (
      <>
        <Monitor aria-hidden="true" />
        {props.onCreateLocal ? t("server.local.createTitle") : t("billing.order.cta.keepComputer")}
      </>
    ) : (
      t("common.close")
    );
  const keep = () => (
    <Button
      variant="outline"
      class="hosted-pricing-pill hosted-pricing-pill-secondary hosted-pricing-cta"
      onClick={() => (props.onCreateLocal ?? props.onClose)()}
    >
      {keepContent()}
    </Button>
  );
  const part = (piece: string) => {
    if (piece === CONSENT_POLICY_MARKER) {
      return (
        <Button variant="link" class="hosted-pricing-link" onClick={() => props.onOpenPrivacy()}>
          {t("sitePage.pricing.consent.policy")}
        </Button>
      );
    }
    if (piece === CONSENT_TERMS_MARKER) {
      return (
        <Button variant="link" class="hosted-pricing-link" onClick={() => props.onOpenTerms()}>
          {t("sitePage.pricing.consent.terms")}
        </Button>
      );
    }
    return piece;
  };
  const pieces = () =>
    t("sitePage.pricing.consent.statement", { policy: CONSENT_POLICY_MARKER, terms: CONSENT_TERMS_MARKER })
      .split(CONSENT_MARKERS)
      .filter((piece) => piece !== "");
  return (
    <Show when={buying()} fallback={keep()}>
      <div class="hosted-pricing-consent-action">
        <Show when={props.billingDetails}>
          {(details) => (
            <BillingDetailsFields
              value={details()}
              disabled={props.busy}
              onChange={(next) => props.onBillingDetailsChange?.(next)}
            />
          )}
        </Show>
        <div class="hosted-pricing-consent">
          <Checkbox
            id={id}
            checked={accepted()}
            disabled={props.busy}
            onChange={(event) => setAccepted(event.currentTarget.checked)}
          />
          <label id={`${id}-label`} for={id}>
            {pieces().map(part)}
          </label>
        </div>
        <Show when={earlyStartAsked()}>
          <div class="hosted-pricing-consent">
            <Checkbox
              id={`${id}-early-start`}
              checked={earlyStart()}
              disabled={props.busy}
              onChange={(event) => setEarlyStart(event.currentTarget.checked)}
            />
            <label for={`${id}-early-start`}>{t("sitePage.pricing.consent.earlyStart")}</label>
          </div>
        </Show>
        <Button
          class="hosted-pricing-pill hosted-pricing-cta"
          disabled={blocked()}
          aria-describedby={`${id}-label`}
          onClick={() => props.onSubmit(props.order(), { earlyStart: earlyStartAsked() && earlyStart() })}
        >
          {label()}
          <ArrowRight aria-hidden="true" />
        </Button>
      </div>
    </Show>
  );
}

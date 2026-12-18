import { isOpenBillingStatus } from "@openbot/contracts/billing";
import type { LicenseDesktopApi, SentMessageStats } from "@openbot/contracts/ipc";
import type { LicenseState } from "@openbot/contracts/license";
import { dialogOpen } from "@openbot/ui";
import type { BillingDetailsCalls } from "@openbot/ui/features/billing/BillingDetailsFields";
import { LicenseReminderDialog } from "@openbot/ui/features/billing/LicenseReminderDialog";
import { BuyLicenseDialog } from "@openbot/ui/features/billing/LicenseSection";
import { createLicenseStore } from "@openbot/ui/features/billing/license-store";
import { createEffect, createSignal, onSettled, Show } from "solid-js";
import { type DesktopAnalyticsProperties, desktopAnalytics } from "../../analytics";
import { trackLicenseEvent } from "./license-analytics";
import { claimLicenseReminder, licenseReminderDue, prepareLicenseReminder } from "./license-reminder";

interface LicenseActions {
  license: LicenseDesktopApi;
  billing: BillingDetailsCalls;
  onContactUs: () => void;
}

const OPEN_DELAY_MS = 4 * 60_000;
const QUIET_MS = 15_000;

interface ReminderProps extends LicenseActions {
  accountId: string;
  email: string;
  serverId: string;
  readHistory: (serverId: string) => Promise<SentMessageStats | null>;
}

export function LicenseReminder(props: ReminderProps) {
  const [offer, setOffer] = createSignal<LicenseState | null>(null);
  createEffect(
    () => props.accountId,
    () => {
      setOffer(null);
    },
  );
  createEffect(
    () => ({
      id: props.accountId,
      email: props.email,
      license: props.license,
      serverId: props.serverId,
      readHistory: props.readHistory,
    }),
    ({ id, email, license, serverId, readHistory }) => {
      if (!id || !serverId) return;
      const controller = new AbortController();
      const { signal } = controller;
      let timer: number | undefined;
      let readyAt = Date.now() + OPEN_DELAY_MS;
      const stop = () => {
        controller.abort();
        window.clearTimeout(timer);
      };
      const activity = () => {
        readyAt = Math.max(readyAt, Date.now() + QUIET_MS);
      };
      function waitForPause(resume: () => void) {
        if (signal.aborted) return true;
        if (!document.hasFocus() || document.hidden || dialogOpen()) activity();
        const delay = readyAt - Date.now();
        if (delay <= 0) return false;
        timer = window.setTimeout(resume, delay);
        return true;
      }
      function check() {
        if (waitForPause(check)) return;
        if (!licenseReminderDue(id, email)) return stop();
        void license
          .getState()
          .then(async (state) => {
            if (waitForPause(check)) return;
            if (
              !state.available ||
              state.coveredBy.length ||
              (state.license && isOpenBillingStatus(state.license.status)) ||
              !licenseReminderDue(id, email)
            )
              return stop();
            if (!(await claimLicenseReminder(id, license))) return stop();
            function show() {
              if (waitForPause(show)) return;
              stop();
              setOffer(state);
            }
            show();
          })
          .catch(stop);
      }
      void prepareLicenseReminder(id, serverId, readHistory, license).then(() => {
        if (signal.aborted || !licenseReminderDue(id, email)) return;
        for (const event of ["keydown", "input", "pointerdown", "wheel", "focus"]) {
          window.addEventListener(event, activity, { signal, capture: true, passive: true });
        }
        check();
      });
      return stop;
    },
  );
  return (
    <Show when={offer()} keyed>
      {(state) => (
        <LicenseReminderFlow
          state={state}
          license={props.license}
          billing={props.billing}
          onContactUs={props.onContactUs}
          onClose={() => setOffer(null)}
        />
      )}
    </Show>
  );
}

export function LicenseReminderFlow(props: LicenseActions & { state: LicenseState; onClose: () => void }) {
  const [buying, setBuying] = createSignal(false);
  const analytics = desktopAnalytics.scope();
  const track = (event: DesktopAnalyticsProperties<"license_action">) =>
    trackLicenseEvent({ ...event, entry_point: "reminder" }, analytics);
  onSettled(() => {
    track({ action: "reminder_shown" });
  });
  const store = createLicenseStore(
    () => props.license,
    () => false,
    track,
  );
  function buy() {
    store.track("buy_opened");
    setBuying(true);
  }
  return (
    <Show
      when={buying()}
      fallback={
        <LicenseReminderDialog
          onDismiss={(method) => {
            track({ action: "reminder_dismissed", dismiss_method: method });
            props.onClose();
          }}
          onBuy={buy}
        />
      }
    >
      <BuyLicenseDialog
        state={props.state}
        store={store}
        billingDetails={props.billing}
        onContactUs={() => {
          analytics.track("sales_contact_clicked", { entry_point: "license_reminder" });
          props.onContactUs();
        }}
        onCheckoutClick={() => track({ action: "checkout_clicked" })}
        onClose={(reason) => {
          if (reason === "dismissed") track({ action: "buy_dismissed" });
          props.onClose();
        }}
      />
    </Show>
  );
}

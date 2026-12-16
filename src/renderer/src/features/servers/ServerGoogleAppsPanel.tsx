import type { ServerCreditBalances } from "@openbot/contracts/credits";
import { GoogleAppsUsageSection } from "@openbot/ui/features/servers/GoogleAppsUsageSection";
import { useText } from "@openbot/ui/text";
import { createEffect, createStore, untrack } from "solid-js";
import {
  googleAppsUsage,
  type HostGoogleAppsUsageCalls,
  loadGoogleAppsUsage,
  saveGoogleAppsLimit,
} from "./google-apps-usage-store";

export type { HostGoogleAppsUsageCalls } from "./google-apps-usage-store";

export interface ServerGoogleAppsOptions {
  calls?: HostGoogleAppsUsageCalls;
  balances?: () => ServerCreditBalances | null;
  onBuy?: (() => void) | undefined;
}

export function ServerGoogleAppsPanel(
  props: ServerGoogleAppsOptions & {
    serverId: string;
    active: boolean;
    disabled: boolean;
    run: (key: string, action: () => Promise<void>) => Promise<boolean>;
  },
) {
  const { t, errorMessage } = useText();
  const calls = (): HostGoogleAppsUsageCalls => props.calls ?? window.openbot.hostAdmin;
  const [state, setState] = createStore<{ loading: boolean; error: string | null }>({ loading: false, error: null });
  let request = 0;

  function load(serverId: string): void {
    const current = ++request;
    setState((draft) => {
      draft.loading = true;
      draft.error = null;
    });
    loadGoogleAppsUsage(serverId, untrack(calls)).then(
      () => {
        if (current !== request) return;
        setState((draft) => {
          draft.loading = false;
        });
      },
      (error: unknown) => {
        if (current !== request) return;
        setState((draft) => {
          draft.loading = false;
          draft.error = errorMessage(error, t("settings.googleApps.loadFailed"));
        });
      },
    );
  }

  createEffect(
    () => ({ serverId: props.serverId, active: props.active }),
    ({ serverId, active }) => {
      if (active) load(serverId);
    },
  );

  function setLimit(limitCredits: number | null): void {
    const serverId = props.serverId;
    void props.run("googleAppsLimit", async () => {
      await saveGoogleAppsLimit(serverId, limitCredits, calls());
    });
  }

  return (
    <GoogleAppsUsageSection
      usage={googleAppsUsage(props.serverId) ?? null}
      balances={props.balances?.() ?? null}
      loading={state.loading}
      error={state.error}
      disabled={props.disabled}
      onRetry={() => load(props.serverId)}
      onBuy={props.onBuy}
      onSetLimit={setLimit}
    />
  );
}

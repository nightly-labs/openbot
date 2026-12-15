import {
  type CreditExpiring,
  type CreditServerWallet,
  type CreditTransferDirection,
  hasSingleCreditBalance,
  personalCreditServer,
  primaryCreditServer,
} from "@openbot/contracts/credits";
import {
  Button,
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
  ServerPlushLogo,
  SettingsSection,
  Text,
} from "@openbot/ui";
import type { JSX } from "@solidjs/web";
import { createSignal, For, Show } from "solid-js";
import { useText } from "../../text";
import { CreditIcon } from "./CreditIcon";
import { CREDIT_ROLE_LABEL } from "./CreditTargetSelect";
import { type CreditsStore, creditMoveDirection } from "./credits-store";
import { MoveCreditsDialog } from "./MoveCreditsDialog";

export interface CreditsSectionProps {
  store: CreditsStore;
  onBuy: (serverId: string | null) => void;
}

interface MoveRequest {
  server: CreditServerWallet;
  direction: CreditTransferDirection;
}

function ExpiringCredits(props: { expiring: CreditExpiring | undefined }) {
  const { t, format } = useText();
  return (
    <Show when={props.expiring}>
      {(expiring) => (
        <ItemDescription>
          {t("billing.credits.expiring", {
            count: expiring().credits,
            amount: format.number(expiring().credits),
            date: format.date(new Date(expiring().expiresAt), { dateStyle: "long" }),
          })}
        </ItemDescription>
      )}
    </Show>
  );
}

function MoveCreditsButton(props: {
  server: CreditServerWallet;
  store: CreditsStore;
  onMove: (request: MoveRequest) => void;
}) {
  const { t } = useText();
  return (
    <Show when={creditMoveDirection(props.store.state.credits, props.server)}>
      {(direction) => (
        <Button
          variant="outline"
          size="sm"
          aria-haspopup="dialog"
          aria-description={props.server.name}
          disabled={props.store.state.pending !== null}
          onClick={() => props.onMove({ server: props.server, direction: direction() })}
        >
          {t("billing.credits.moveTitle")}
        </Button>
      )}
    </Show>
  );
}

function ServerCreditsRow(props: {
  server: CreditServerWallet;
  store: CreditsStore;
  onBuy: (serverId: string) => void;
  onMove: (request: MoveRequest) => void;
}) {
  const { t, format } = useText();
  return (
    <Item class="billing-server credits-section-row" role="listitem">
      <ItemMedia>
        <ServerPlushLogo class="billing-server-logo" seed={props.server.serverId} />
      </ItemMedia>
      <ItemContent>
        <ItemTitle>{props.server.name}</ItemTitle>
        <ItemDescription>
          {t("billing.credits.serverLine", {
            credits: t("billing.credits.amount", {
              count: props.server.balance,
              amount: format.number(props.server.balance),
            }),
            role: t(CREDIT_ROLE_LABEL[props.server.role]),
          })}
        </ItemDescription>
        <ExpiringCredits expiring={props.server.expiring} />
      </ItemContent>
      <ItemActions>
        <Button
          variant="outline"
          size="sm"
          aria-label={t("billing.credits.buyFor", { name: props.server.name })}
          onClick={() => props.onBuy(props.server.serverId)}
        >
          {t("billing.credits.buy")}
        </Button>
        <MoveCreditsButton server={props.server} store={props.store} onMove={props.onMove} />
      </ItemActions>
    </Item>
  );
}

export function CreditsSection(props: CreditsSectionProps): JSX.Element {
  const { t, format } = useText();
  const [moving, setMoving] = createSignal<MoveRequest | null>(null);
  const credits = () => {
    const state = props.store.state.credits;
    return state?.available ? state : null;
  };
  const movingServer = () => {
    const request = moving();
    const state = credits();
    if (!request || !state) return null;
    const server = state.servers.find((item) => item.serverId === request.server.serverId);
    return server?.role === "owner" ? { server, direction: request.direction } : null;
  };

  return (
    <Show when={credits()}>
      {(state) => {
        const single = () => hasSingleCreditBalance(state());
        const primary = () => primaryCreditServer(state()) ?? state();
        return (
          <SettingsSection title={t("billing.credits.title")}>
            <ItemGroup class="settings-modal-card">
              <Item class="credits-section-row">
                <ItemMedia>
                  <CreditIcon class="credits-section-icon" tile />
                </ItemMedia>
                <ItemContent>
                  <ItemTitle class="credits-section-balance">
                    {t("billing.credits.amount", {
                      count: primary().balance,
                      amount: format.number(primary().balance),
                    })}
                  </ItemTitle>
                  <Show when={!single()}>
                    <ItemDescription>{t("billing.credits.yours")}</ItemDescription>
                  </Show>
                  <Show when={state().welcome}>
                    {(welcome) => (
                      <ItemDescription>
                        {t("billing.credits.welcomeIncluded", { amount: format.number(welcome()) })}
                      </ItemDescription>
                    )}
                  </Show>
                  <ExpiringCredits expiring={primary().expiring} />
                </ItemContent>
                <ItemActions>
                  <Show when={single() && personalCreditServer(state())}>
                    {(server) => <MoveCreditsButton server={server()} store={props.store} onMove={setMoving} />}
                  </Show>
                  <Button size="sm" onClick={() => props.onBuy(primaryCreditServer(state())?.serverId ?? null)}>
                    {t("billing.credits.buy")}
                  </Button>
                </ItemActions>
              </Item>
            </ItemGroup>
            <Show when={!single()}>
              <Text variant="caption" tone="muted">
                {t("billing.credits.serversTitle")}
              </Text>
              <ItemGroup class="settings-modal-card" role="list">
                <For each={state().servers} keyed={(server) => server.serverId}>
                  {(server) => (
                    <ServerCreditsRow
                      server={server()}
                      store={props.store}
                      onBuy={(serverId) => props.onBuy(serverId)}
                      onMove={setMoving}
                    />
                  )}
                </For>
              </ItemGroup>
            </Show>
            <Show when={movingServer()}>
              {(request) => (
                <MoveCreditsDialog
                  store={props.store}
                  server={request().server}
                  direction={request().direction}
                  onClose={() => setMoving(null)}
                />
              )}
            </Show>
          </SettingsSection>
        );
      }}
    </Show>
  );
}

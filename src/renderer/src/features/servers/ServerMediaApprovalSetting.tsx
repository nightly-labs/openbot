import { isMediaApprovalCredits, type MediaApprovalCreditsUpdate } from "@openbot/contracts/ipc";
import { Input, Item, ItemActions, ItemContent, ItemDescription, ItemTitle, Switch } from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import { createEffect, createSignal, Show, untrack } from "solid-js";
import {
  forgetMediaApprovalCredits,
  type HostMediaApprovalCreditsCalls,
  loadMediaApprovalCredits,
  mediaApprovalCredits,
  saveMediaApprovalCredits,
} from "./media-approval-credits-store";
import { createSwitchChoice } from "./switch-choice";

export type { HostMediaApprovalCreditsCalls } from "./media-approval-credits-store";

export interface ServerMediaApprovalOptions {
  calls?: HostMediaApprovalCreditsCalls;
}

function creditsOf(text: string): number | null {
  const trimmed = text.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const credits = Number(trimmed);
  return isMediaApprovalCredits(credits) ? credits : null;
}

export function ServerMediaApprovalSetting(
  props: ServerMediaApprovalOptions & {
    serverId: string;
    disabled: boolean;
    run: (key: string, action: () => Promise<void>) => Promise<boolean>;
  },
) {
  const { t, errorMessage } = useText();
  const calls = (): HostMediaApprovalCreditsCalls => props.calls ?? window.openbot.hostAdmin;
  const settings = () => mediaApprovalCredits(props.serverId);
  const [draft, setDraft] = createSignal<string | null>(null);
  const [loadError, setLoadError] = createSignal<string | null>(null);
  const shownCredits = () => draft() ?? String(settings()?.credits ?? "");
  const agentsChoice = createSwitchChoice(() => props.serverId);
  const askChoice = createSwitchChoice(() => props.serverId);

  createEffect(
    () => props.serverId,
    (serverId) => {
      setDraft(null);
      setLoadError(null);
      loadMediaApprovalCredits(serverId, untrack(calls)).catch((error: unknown) => {
        if (untrack(() => props.serverId) !== serverId) return;
        forgetMediaApprovalCredits(serverId);
        setLoadError(errorMessage(error, t("server.settings.mediaApprovalCreditsLoadFailed")));
      });
    },
  );

  function save(update: MediaApprovalCreditsUpdate): Promise<boolean> {
    const serverId = props.serverId;
    return props.run("mediaApproval", async () => {
      await saveMediaApprovalCredits(serverId, update, calls());
    });
  }

  function commit(): void {
    const current = settings();
    const credits = creditsOf(shownCredits());
    setDraft(null);
    if (!current || credits === null || credits === current.credits) return;
    void save({ credits });
  }

  return (
    <>
      <Item>
        <ItemContent>
          <ItemTitle id="server-settings-media-approval-agents-label">
            {t("server.settings.mediaApprovalAgents")}
          </ItemTitle>
          <Show when={loadError()}>{(error) => <ItemDescription>{error()}</ItemDescription>}</Show>
        </ItemContent>
        <Show when={settings()}>
          {(current) => (
            <ItemActions>
              <Switch
                checked={agentsChoice.shown(current().agents)}
                disabled={props.disabled}
                onChange={(agents: boolean) => agentsChoice.choose(agents, () => save({ agents }))}
                aria-labelledby="server-settings-media-approval-agents-label"
              />
            </ItemActions>
          )}
        </Show>
      </Item>
      <Show when={settings()?.agents !== false}>
        <Item>
          <ItemContent>
            <ItemTitle id="server-settings-media-approval-credits-label">
              {t("server.settings.mediaApprovalCredits")}
            </ItemTitle>
          </ItemContent>
          <Show when={settings()}>
            <ItemActions class="server-settings-credits-field">
              <Input
                size="sm"
                type="text"
                inputmode="numeric"
                class="server-settings-credits-input"
                aria-labelledby="server-settings-media-approval-credits-label"
                invalid={creditsOf(shownCredits()) === null}
                disabled={props.disabled}
                value={shownCredits()}
                onValueChange={setDraft}
                onBlur={commit}
                onKeyDown={(event) => {
                  if (event.key === "Enter") event.currentTarget.blur();
                }}
              />
              <span>{t("server.settings.mediaApprovalCreditsUnit")}</span>
            </ItemActions>
          </Show>
        </Item>
      </Show>
      <Item>
        <ItemContent>
          <ItemTitle id="server-settings-media-approval-ask-label">{t("server.settings.mediaApprovalAsk")}</ItemTitle>
        </ItemContent>
        <Show when={settings()}>
          {(current) => (
            <ItemActions>
              <Switch
                checked={askChoice.shown(current().askWhenBlocked)}
                disabled={props.disabled}
                onChange={(askWhenBlocked: boolean) => askChoice.choose(askWhenBlocked, () => save({ askWhenBlocked }))}
                aria-labelledby="server-settings-media-approval-ask-label"
              />
            </ItemActions>
          )}
        </Show>
      </Item>
    </>
  );
}

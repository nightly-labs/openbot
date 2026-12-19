import { usagePaceRemainingPercent } from "@openbot/team-client/plan-limits";
import { Button, Eye, EyeOff } from "@openbot/ui";
import { Portal } from "@solidjs/web";
import { createSignal, For, onCleanup, Show } from "solid-js";
import { useText } from "../../text";
import {
  type AccountUsagePaceChoice,
  type AccountUsageProviderRow,
  type AccountUsageWindowRow,
  accountUsageRowKey,
  formatUsageResetIn,
} from "./account-usage-view";

export function AccountUsagePaceToggle(props: {
  row: AccountUsageProviderRow;
  name: string;
  now: number;
  pace: AccountUsagePaceChoice | undefined;
}) {
  const { t } = useText();
  const key = () => accountUsageRowKey(props.row);
  const toggleShown = () =>
    props.row.windows.some(
      (usageWindow) => usagePaceRemainingPercent(usageWindow.durationMins, usageWindow.resetsAt, props.now) !== null,
    );
  return (
    <Show when={toggleShown() ? props.pace : undefined}>
      {(pace) => (
        <PaceToggle
          label={t("account.usage.paceLines", { name: props.name })}
          shown={pace().shown.includes(key())}
          onChange={(shown) => pace().onChange(key(), shown)}
        />
      )}
    </Show>
  );
}

export function AccountUsageProviderPace(props: {
  row: AccountUsageProviderRow;
  name: string;
  now: number;
  pace: AccountUsagePaceChoice | undefined;
}) {
  return (
    <>
      <span class="account-usage-provider-heading">
        <strong class="account-usage-provider-name">{props.name}</strong>
        <AccountUsagePaceToggle {...props} />
      </span>
      <AccountUsageWindowList
        windows={props.row.windows}
        now={props.now}
        paceShown={props.pace?.shown.includes(accountUsageRowKey(props.row))}
      />
    </>
  );
}

export function AccountUsageWindowList(props: {
  windows: readonly AccountUsageWindowRow[];
  now: number;
  paceShown?: boolean | undefined;
}) {
  const text = useText();
  const { t } = text;
  return (
    <span class="account-usage-windows">
      <For each={props.windows}>
        {(usageWindow, index) => (
          <>
            <Show
              when={
                usageWindow.group && props.windows[index() - 1]?.group?.name !== usageWindow.group.name
                  ? usageWindow.group.name
                  : undefined
              }
            >
              {(groupName) => <span class="account-usage-window-group">{groupName()}</span>}
            </Show>
            <span class="account-usage-window" data-usage-tone={usageWindow.tone}>
              <span class="account-usage-window-label" title={usageWindow.label}>
                {usageWindow.group?.window ?? usageWindow.label}
              </span>
              <AccountUsageBar reading={usageWindow} paceShown={props.paceShown} now={props.now} />
              <strong class="account-usage-window-remaining">
                {t("account.usage.window.remaining", {
                  percent: text.format.percent(usageWindow.remainingPercent / 100),
                })}
              </strong>
              <span
                class="account-usage-window-reset"
                title={
                  usageWindow.resetsAtLabel
                    ? t("account.usage.resetsAt", { time: usageWindow.resetsAtLabel })
                    : undefined
                }
              >
                {formatUsageResetIn(usageWindow.resetsAt, props.now, text)}
              </span>
            </span>
            <Show when={usageWindow.onCredits}>
              <span class="account-usage-window-credits">{t("composer.usageLimit.creditsTitle")}</span>
            </Show>
          </>
        )}
      </For>
    </span>
  );
}

export function AccountUsageBar(props: {
  reading: AccountUsageWindowRow;
  now: number;
  paceShown?: boolean | undefined;
}) {
  return (
    <span class="account-usage-window-bar" aria-hidden="true">
      <span class="account-usage-window-fill" style={{ "inline-size": `${props.reading.remainingPercent}%` }} />
      <Show
        when={
          props.paceShown
            ? usagePaceRemainingPercent(props.reading.durationMins, props.reading.resetsAt, props.now)
            : null
        }
      >
        {(pace) => <span class="account-usage-window-pace" style={{ "inset-inline-start": `${pace()}%` }} />}
      </Show>
    </span>
  );
}

const PACE_TIP_DELAY_MS = 250;

interface PaceTipPlace {
  x: number;
  y: number;
}

function PaceToggle(props: { label: string; shown: boolean; onChange: (shown: boolean) => void }) {
  const { t } = useText();
  const [tip, setTip] = createSignal<PaceTipPlace | null>(null);
  let timer: number | undefined;
  function openTip(button: HTMLElement): void {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      const box = button.getBoundingClientRect();
      setTip({ x: box.left + box.width / 2, y: box.top });
    }, PACE_TIP_DELAY_MS);
  }
  function closeTip(): void {
    window.clearTimeout(timer);
    setTip(null);
  }
  onCleanup(closeTip);
  return (
    <>
      <Button
        variant="ghost"
        type="button"
        size="icon-xs"
        class="account-usage-pace-toggle"
        aria-label={props.label}
        aria-pressed={props.shown ? "true" : "false"}
        onPointerEnter={(event: PointerEvent) => {
          if (event.pointerType !== "touch" && event.currentTarget instanceof HTMLElement) openTip(event.currentTarget);
        }}
        onPointerLeave={closeTip}
        onFocus={(event: FocusEvent) => {
          if (event.currentTarget instanceof HTMLElement && event.currentTarget.matches(":focus-visible")) {
            openTip(event.currentTarget);
          }
        }}
        onBlur={closeTip}
        onPointerDown={(event: PointerEvent) => event.preventDefault()}
        onClick={() => props.onChange(!props.shown)}
      >
        <Show when={props.shown} fallback={<Eye aria-hidden="true" />}>
          <EyeOff aria-hidden="true" />
        </Show>
      </Button>
      <Show when={tip()}>
        {(place) => (
          <Portal>
            <span
              class="ui-tooltip account-usage-pace-tip"
              data-placement="top"
              aria-hidden="true"
              style={{ left: `${place().x}px`, top: `${place().y}px` }}
            >
              {props.shown ? t("account.usage.paceLines.hide") : t("account.usage.paceLines.show")}
            </span>
          </Portal>
        )}
      </Show>
    </>
  );
}

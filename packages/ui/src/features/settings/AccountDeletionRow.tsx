import {
  ACCOUNT_DELETION_DELAY_DAYS,
  type AccountDeletionStatus,
  accountDeletionBlocked,
} from "@openbot/contracts/account-deletion";
import type { AppTextKey } from "@openbot/i18n";
import {
  AlertDialog,
  Badge,
  Button,
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemTitle,
  Text,
  Trash2,
  toast,
} from "@openbot/ui";
import { createEffect, createSignal, For, Show } from "solid-js";
import { useText } from "../../text";
import { UiHoldButton } from "../conversation/ui-blocks/UiHoldButton";

export interface AccountDeletionCalls {
  status(): Promise<AccountDeletionStatus>;
  schedule(): Promise<AccountDeletionStatus>;
  cancel(): Promise<AccountDeletionStatus>;
}

const DAY_MS = 24 * 60 * 60_000;
const HOLD_MS = 2_000;
const DATE_FORMAT: Intl.DateTimeFormatOptions = { year: "numeric", month: "long", day: "numeric" };

const DELETED_LINES = [
  "settings.profile.deletion.dialog.deletedProfile",
  "settings.profile.deletion.dialog.deletedSessions",
  "settings.profile.deletion.dialog.deletedServers",
] as const satisfies readonly AppTextKey[];

const KEPT_LINES = [
  "settings.profile.deletion.dialog.keptLocal",
  "settings.profile.deletion.dialog.keptInvoices",
] as const satisfies readonly AppTextKey[];

export function AccountDeletionRow(props: { calls: AccountDeletionCalls; onOpenBilling?: (() => void) | undefined }) {
  const { t, format, errorMessage } = useText();
  const [status, setStatus] = createSignal<AccountDeletionStatus | null>(null);
  const [loadError, setLoadError] = createSignal<string | null>(null);
  const [actionError, setActionError] = createSignal<string | null>(null);
  const [busy, setBusy] = createSignal(false);
  const [dialogOpen, setDialogOpen] = createSignal(false);
  const [holdHint, setHoldHint] = createSignal(false);
  let revision = 0;

  createEffect(
    () => props.calls,
    (calls) => {
      const current = ++revision;
      setLoadError(null);
      calls
        .status()
        .then((next) => {
          if (current === revision) setStatus(next);
        })
        .catch((cause: unknown) => {
          if (current === revision) setLoadError(errorMessage(cause, t("settings.profile.deletion.loadFailed")));
        });
    },
  );

  const blocked = () => {
    const current = status();
    return current !== null && accountDeletionBlocked(current);
  };
  const date = (timestamp: number) => format.date(timestamp, DATE_FORMAT);
  const daysLeft = (at: number) => Math.max(0, Math.ceil((at - Date.now()) / DAY_MS));
  const blockerLines = () => {
    const current = status();
    if (!current) return [];
    const lines: string[] = [];
    if (current.blockers.paidPlans > 0)
      lines.push(t("settings.profile.deletion.paidPlans", { count: current.blockers.paidPlans }));
    if (current.blockers.sharedServers > 0)
      lines.push(t("settings.profile.deletion.sharedServers", { count: current.blockers.sharedServers }));
    return lines;
  };

  function openDialog(): void {
    setActionError(null);
    setHoldHint(false);
    setDialogOpen(true);
  }

  async function schedule(): Promise<void> {
    if (busy()) return;
    setBusy(true);
    setActionError(null);
    try {
      const next = await props.calls.schedule();
      revision += 1;
      setStatus(next);
      const at = next.scheduledAt;
      if (at === null) {
        setActionError(t("settings.profile.deletion.scheduleBlocked"));
        return;
      }
      setDialogOpen(false);
      toast(t("settings.profile.deletion.scheduledDescription", { date: date(at) }));
    } catch (cause) {
      setActionError(errorMessage(cause, t("settings.profile.deletion.scheduleFailed")));
    } finally {
      setBusy(false);
    }
  }

  async function cancel(): Promise<void> {
    if (busy()) return;
    setBusy(true);
    setActionError(null);
    try {
      const next = await props.calls.cancel();
      revision += 1;
      setStatus(next);
      if (next.scheduledAt !== null) {
        setActionError(t("settings.profile.deletion.cancelFailed"));
        return;
      }
      toast(t("settings.profile.deletion.cancelled"));
    } catch (cause) {
      setActionError(errorMessage(cause, t("settings.profile.deletion.cancelFailed")));
    } finally {
      setBusy(false);
    }
  }

  const deletionDate = () => Date.now() + ACCOUNT_DELETION_DELAY_DAYS * DAY_MS;

  return (
    <>
      <Show when={loadError()}>
        {(message) => (
          <Item data-settings-row="settings.profile.deletion.title">
            <ItemContent>
              <ItemTitle>{t("settings.profile.deletion.title")}</ItemTitle>
              <ItemDescription role="alert">{message()}</ItemDescription>
            </ItemContent>
          </Item>
        )}
      </Show>
      <Show when={status()}>
        {(current) => (
          <Item data-settings-row="settings.profile.deletion.title">
            <Show
              when={current().scheduledAt}
              fallback={
                <>
                  <ItemContent>
                    <ItemTitle>{t("settings.profile.deletion.title")}</ItemTitle>
                    <Show
                      when={blocked()}
                      fallback={
                        <ItemDescription>
                          {t("settings.profile.deletion.description", { days: ACCOUNT_DELETION_DELAY_DAYS })}
                        </ItemDescription>
                      }
                    >
                      <For each={blockerLines()}>{(line) => <ItemDescription>{line}</ItemDescription>}</For>
                    </Show>
                    <Show when={!dialogOpen() && actionError()}>
                      {(message) => <ItemDescription role="alert">{message()}</ItemDescription>}
                    </Show>
                  </ItemContent>
                  <ItemActions>
                    <Show when={current().blockers.paidPlans > 0 && props.onOpenBilling}>
                      {(openBilling) => (
                        <Button variant="outline" size="sm" onClick={() => openBilling()()}>
                          {t("settings.profile.deletion.openBilling")}
                        </Button>
                      )}
                    </Show>
                    <Button
                      class="account-deletion-button"
                      variant="destructive"
                      size="sm"
                      disabled={blocked() || busy()}
                      onClick={openDialog}
                    >
                      {t("settings.profile.deletion.action")}
                    </Button>
                  </ItemActions>
                </>
              }
            >
              {(at) => (
                <>
                  <ItemContent>
                    <ItemTitle>
                      {t("settings.profile.deletion.scheduledTitle")}{" "}
                      <Badge variant="destructive-light">
                        {t("settings.profile.deletion.daysLeft", { count: daysLeft(at()) })}
                      </Badge>
                    </ItemTitle>
                    <ItemDescription>
                      {t("settings.profile.deletion.scheduledDescription", { date: date(at()) })}
                    </ItemDescription>
                    <Show when={blocked()}>
                      <ItemDescription>{t("settings.profile.deletion.scheduledBlocked")}</ItemDescription>
                    </Show>
                    <Show when={actionError()}>
                      {(message) => <ItemDescription role="alert">{message()}</ItemDescription>}
                    </Show>
                  </ItemContent>
                  <ItemActions>
                    <Button variant="outline" size="sm" loading={busy()} onClick={() => void cancel()}>
                      {t("settings.profile.deletion.cancel")}
                    </Button>
                  </ItemActions>
                </>
              )}
            </Show>
          </Item>
        )}
      </Show>
      <AlertDialog.Root
        open={dialogOpen()}
        onOpenChange={(open) => {
          if (!open && !busy()) setDialogOpen(false);
        }}
      >
        <AlertDialog.Portal>
          <AlertDialog.Overlay class="ui-confirm-dialog-overlay">
            <AlertDialog.Content class="ui-confirm-dialog account-deletion-dialog" data-tone="destructive">
              <div class="ui-confirm-dialog-main">
                <span class="ui-confirm-dialog-icon" aria-hidden="true">
                  <Trash2 />
                </span>
                <div class="ui-confirm-dialog-content">
                  <AlertDialog.Title as="h2" class="ui-confirm-dialog-title">
                    {t("settings.profile.deletion.dialog.title")}
                  </AlertDialog.Title>
                  <AlertDialog.Description class="ui-confirm-dialog-description">
                    {t("settings.profile.deletion.dialog.description", { days: ACCOUNT_DELETION_DELAY_DAYS })}
                  </AlertDialog.Description>
                  <div class="ui-confirm-dialog-body account-deletion-summary">
                    <ol class="account-deletion-timeline" aria-label={t("settings.profile.deletion.dialog.timeline")}>
                      <li class="account-deletion-step">
                        <span class="account-deletion-step-dot" aria-hidden="true" />
                        <div>
                          <Text as="p" variant="label">
                            {t("settings.profile.deletion.dialog.today")}
                          </Text>
                          <Text as="p" variant="caption" tone="muted">
                            {t("settings.profile.deletion.dialog.todayDetail")}
                          </Text>
                        </div>
                      </li>
                      <li class="account-deletion-step">
                        <span class="account-deletion-step-dot" data-state="end" aria-hidden="true" />
                        <div>
                          <Text as="p" variant="label">
                            {date(deletionDate())}
                          </Text>
                          <Text as="p" variant="caption" tone="muted">
                            {t("settings.profile.deletion.dialog.endDetail")}
                          </Text>
                        </div>
                      </li>
                    </ol>
                    <div class="account-deletion-lists">
                      <div>
                        <Text as="p" variant="label">
                          {t("settings.profile.deletion.dialog.deleted")}
                        </Text>
                        <ul>
                          <For each={DELETED_LINES}>{(key) => <li>{t(key)}</li>}</For>
                        </ul>
                      </div>
                      <div>
                        <Text as="p" variant="label">
                          {t("settings.profile.deletion.dialog.kept")}
                        </Text>
                        <ul>
                          <For each={KEPT_LINES}>{(key) => <li>{t(key)}</li>}</For>
                        </ul>
                      </div>
                    </div>
                    <Show when={actionError()}>
                      {(message) => (
                        <Text as="p" role="alert" class="settings-modal-error">
                          {message()}
                        </Text>
                      )}
                    </Show>
                  </div>
                </div>
              </div>
              <footer class="ui-confirm-dialog-actions">
                <Button variant="ghost" type="button" disabled={busy()} onClick={() => setDialogOpen(false)}>
                  {t("common.cancel")}
                </Button>
                <div class="account-deletion-hold">
                  <UiHoldButton
                    holdMs={HOLD_MS}
                    variant="destructive"
                    disabled={busy()}
                    onComplete={() => {
                      setHoldHint(false);
                      void schedule();
                    }}
                    onClickWithoutHold={() => setHoldHint(true)}
                  >
                    {t("settings.profile.deletion.dialog.hold")}
                  </UiHoldButton>
                  <Text as="span" variant="caption" tone="muted" class="account-deletion-hold-hint" aria-live="polite">
                    {holdHint() ? t("settings.profile.deletion.dialog.holdHint") : ""}
                  </Text>
                </div>
              </footer>
            </AlertDialog.Content>
          </AlertDialog.Overlay>
        </AlertDialog.Portal>
      </AlertDialog.Root>
    </>
  );
}

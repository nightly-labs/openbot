import { EMAIL_LIMITS } from "@openbot/contracts/ipc";
import { buttonVariants, Check, ChevronUp, Dialog, DropdownMenu, IconButton, Mail, Plus, X } from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import { createSignal, For, Show } from "solid-js";
import { ConnectAccount } from "./EmailConnect";
import { senderName } from "./email-model";
import type { EmailViewState } from "./email-state";

function addressLine(account: { name: string; address: string }): string | null {
  const name = senderName(account).trim().toLowerCase();
  return name === account.address.trim().toLowerCase() ? null : account.address;
}

const ALL_INBOXES = "all";

export function EmailAccountPicker(props: { view: EmailViewState }) {
  const { t } = useText();
  const view = props.view;
  const [adding, setAdding] = createSignal(false);
  const [dialogElement, setDialogElement] = createSignal<HTMLElement | undefined>(undefined);
  const selected = () => view.scopeAccount();
  const value = () => (view.allInboxes() ? ALL_INBOXES : (selected()?.id ?? ""));
  const canAddAccount = () =>
    view.model.canManage && view.model.multiAccount && view.accounts().length < EMAIL_LIMITS.accounts;
  const label = () => {
    if (view.allInboxes()) return t("email.accounts.allInboxes");
    const account = selected();
    return account ? senderName(account) : "";
  };
  const dismiss = () => {
    view.model.keepConnectDraft(null);
    setAdding(false);
  };
  const pick = (next: string) => {
    if (next === ALL_INBOXES) view.showAllInboxes();
    else if (view.account(next)) view.setScope(next);
  };
  return (
    <>
      <div class="email-side-footer">
        <DropdownMenu.Root placement="top-start" gutter={6}>
          <DropdownMenu.Trigger
            class={`${buttonVariants({ variant: "ghost", size: "sm" })} email-account-trigger`}
            aria-label={t("email.accounts.label", { account: label() })}
          >
            <Mail aria-hidden="true" />
            <span class="email-account-text">
              <span class="email-account-name">{label()}</span>
              <Show when={selected()}>
                {(account) => (
                  <Show when={addressLine(account())}>
                    {(address) => <span class="email-account-address">{address()}</span>}
                  </Show>
                )}
              </Show>
            </span>
            <ChevronUp aria-hidden="true" />
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content
              class="email-accounts-menu"
              aria-label={t("email.accounts.label", { account: label() })}
            >
              <DropdownMenu.RadioGroup value={value()} onChange={pick}>
                <Show when={view.accounts().length > 1}>
                  <DropdownMenu.RadioItem value={ALL_INBOXES} closeOnSelect>
                    <span class="email-account-text">
                      <span class="email-account-name">{t("email.accounts.allInboxes")}</span>
                    </span>
                    <Show when={view.allInboxes()}>
                      <Check class="ui-menu-trailing" aria-hidden="true" />
                    </Show>
                  </DropdownMenu.RadioItem>
                  <DropdownMenu.Separator />
                </Show>
                <For each={view.accounts()}>
                  {(account) => (
                    <DropdownMenu.RadioItem value={account.id} closeOnSelect>
                      <span class="email-account-text">
                        <span class="email-account-line">
                          <span class="email-account-name">{senderName(account)}</span>
                          <Show when={account.id === view.data.overview?.defaultAccountId}>
                            <span class="email-account-default">{t("email.accounts.defaultTag")}</span>
                          </Show>
                        </span>
                        <Show when={addressLine(account)}>
                          {(address) => <span class="email-account-address">{address()}</span>}
                        </Show>
                      </span>
                      <Show when={account.id === value()}>
                        <Check class="ui-menu-trailing" aria-hidden="true" />
                      </Show>
                    </DropdownMenu.RadioItem>
                  )}
                </For>
              </DropdownMenu.RadioGroup>
              <Show when={canAddAccount()}>
                <DropdownMenu.Separator />
                <DropdownMenu.Item onSelect={() => setAdding(true)}>
                  <Plus aria-hidden="true" />
                  {t("email.accounts.add")}
                </DropdownMenu.Item>
              </Show>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      </div>
      <Show when={adding() && canAddAccount()}>
        <Dialog.Root
          open
          onOpenChange={(open) => {
            if (!open) dismiss();
          }}
        >
          <Dialog.Portal>
            <Dialog.Overlay class="ui-confirm-dialog-overlay">
              <Dialog.Content
                as="section"
                class="ui-dialog-content ui-confirm-dialog email-account-dialog"
                ref={setDialogElement}
              >
                <header class="email-account-dialog-head">
                  <Dialog.Title as="h2" class="sr-only">
                    {t("email.connect.title")}
                  </Dialog.Title>
                  <IconButton label={t("common.close")} variant="ghost" onClick={dismiss}>
                    <X aria-hidden="true" />
                  </IconButton>
                </header>
                <ConnectAccount
                  model={view.model}
                  title={t("email.connect.title")}
                  onDone={() => setAdding(false)}
                  onCancel={dismiss}
                  menuMount={dialogElement()}
                />
              </Dialog.Content>
            </Dialog.Overlay>
          </Dialog.Portal>
        </Dialog.Root>
      </Show>
    </>
  );
}

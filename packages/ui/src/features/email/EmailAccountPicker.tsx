import type { EmailAccount } from "@openbot/contracts/ipc";
import { buttonVariants, Check, ChevronUp, Dialog, DropdownMenu, IconButton, Mail, Plus, X } from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import { createSignal, For, Show } from "solid-js";
import { ConnectAccount } from "./EmailConnect";
import type { EmailViewState } from "./email-state";

const ALL_ACCOUNTS = "all";

function accountName(account: EmailAccount): string {
  return account.name.trim() === "" ? account.address : account.name.trim();
}

// Footer chip that shows the account scope of the mailbox and switches between the existing accounts.
export function EmailAccountPicker(props: { view: EmailViewState }) {
  const { t } = useText();
  const view = props.view;
  const [adding, setAdding] = createSignal(false);
  const selected = () => view.scopeAccount();
  const value = () => selected()?.id ?? ALL_ACCOUNTS;
  const label = () => {
    const account = selected();
    return account ? accountName(account) : t("email.accounts.all");
  };
  const pick = (next: string) => {
    if (next === ALL_ACCOUNTS) view.setScope(null);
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
                {(account) => <span class="email-account-address">{account().address}</span>}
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
                <DropdownMenu.RadioItem value={ALL_ACCOUNTS}>
                  <span class="email-account-name">{t("email.accounts.all")}</span>
                  <Show when={selected() === undefined}>
                    <Check class="ui-menu-trailing" aria-hidden="true" />
                  </Show>
                </DropdownMenu.RadioItem>
                <For each={view.accounts()}>
                  {(account) => (
                    <DropdownMenu.RadioItem value={account.id}>
                      <span class="email-account-text">
                        <span class="email-account-name">{accountName(account)}</span>
                        <span class="email-account-address">{account.address}</span>
                      </span>
                      <Show when={account.id === value()}>
                        <Check class="ui-menu-trailing" aria-hidden="true" />
                      </Show>
                    </DropdownMenu.RadioItem>
                  )}
                </For>
              </DropdownMenu.RadioGroup>
              <Show when={view.model.canManage}>
                <DropdownMenu.Separator />
                <DropdownMenu.Item onSelect={() => setAdding(true)}>
                  <Plus aria-hidden="true" />
                  {t("provider.account.add")}
                </DropdownMenu.Item>
              </Show>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      </div>
      <Show when={adding() && view.model.canManage}>
        <Dialog.Root
          open
          onOpenChange={(open) => {
            if (!open) setAdding(false);
          }}
        >
          <Dialog.Portal>
            <Dialog.Overlay class="ui-confirm-dialog-overlay">
              <Dialog.Content as="section" class="ui-dialog-content ui-confirm-dialog email-account-dialog">
                <header class="email-account-dialog-head">
                  <Dialog.Title as="h2" class="sr-only">
                    {t("email.connect.title")}
                  </Dialog.Title>
                  <IconButton label={t("common.close")} variant="ghost" onClick={() => setAdding(false)}>
                    <X aria-hidden="true" />
                  </IconButton>
                </header>
                <ConnectAccount
                  model={view.model}
                  title={t("email.connect.title")}
                  onDone={() => setAdding(false)}
                  onCancel={() => setAdding(false)}
                />
              </Dialog.Content>
            </Dialog.Overlay>
          </Dialog.Portal>
        </Dialog.Root>
      </Show>
    </>
  );
}

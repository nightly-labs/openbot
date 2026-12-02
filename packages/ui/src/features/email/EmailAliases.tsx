import type { EmailAccount } from "@openbot/contracts/ipc";
import { EMAIL_LIMITS, emailDomainOf, isEmailAddress } from "@openbot/contracts/ipc";
import { AtSign, Button, ConfirmDialog, IconButton, Input, SwitchField, X } from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import { createSignal, For, Show, untrack } from "solid-js";
import type { EmailModel } from "./email-model";

function sameAddress(left: string, right: string): boolean {
  return left.toLowerCase() === right.toLowerCase();
}

export function AliasDialog(props: { model: EmailModel; account: EmailAccount; onClose: () => void }) {
  const { t } = useText();
  const [aliases, setAliases] = createSignal(untrack(() => [...props.account.aliases]));
  const [catchAll, setCatchAll] = createSignal(untrack(() => props.account.catchAll));
  const [draft, setDraft] = createSignal("");
  const candidate = () => draft().trim();
  const taken = (address: string) => [props.account.address, ...aliases()].some((item) => sameAddress(item, address));
  const valid = () => isEmailAddress(candidate()) && !taken(candidate()) && aliases().length < EMAIL_LIMITS.aliases;
  const add = () => {
    if (!valid()) return;
    setAliases((list) => [...list, candidate()]);
    setDraft("");
  };
  const remove = (alias: string) => setAliases((list) => list.filter((item) => item !== alias));
  const save = async () => {
    add();
    const next = aliases();
    if (next.join("\n") === props.account.aliases.join("\n") && catchAll() === props.account.catchAll) {
      props.onClose();
      return;
    }
    if (await props.model.setAliases(props.account.id, { aliases: next, catchAll: catchAll() })) props.onClose();
  };
  return (
    <ConfirmDialog
      open
      tone="default"
      icon={<AtSign />}
      initialFocus="field"
      class="email-alias-dialog"
      title={t("email.aliases.title", { address: props.account.address })}
      confirmLabel={t("email.aliases.save")}
      onCancel={props.onClose}
      onConfirm={save}
    >
      <Show when={aliases().length > 0}>
        <ul class="email-alias-list">
          <For each={aliases()}>
            {(alias) => (
              <li class="email-alias-row">
                <span class="email-alias-address">{alias}</span>
                <IconButton
                  variant="ghost"
                  label={t("email.aliases.remove", { address: alias })}
                  onClick={() => remove(alias)}
                >
                  <X aria-hidden="true" />
                </IconButton>
              </li>
            )}
          </For>
        </ul>
      </Show>
      <form
        class="email-alias-add"
        onSubmit={(event) => {
          event.preventDefault();
          add();
        }}
      >
        <Input
          aria-label={t("email.aliases.new")}
          value={draft()}
          placeholder={t("email.compose.toPlaceholder")}
          invalid={candidate().length > 0 && !valid()}
          onValueChange={setDraft}
        />
        <Button variant="secondary" size="sm" type="submit" disabled={!valid()}>
          {t("email.aliases.add")}
        </Button>
      </form>
      <SwitchField
        class="email-alias-catch-all"
        label={t("email.aliases.catchAll", { domain: emailDomainOf(props.account.address) })}
        checked={catchAll()}
        onChange={setCatchAll}
      />
    </ConfirmDialog>
  );
}

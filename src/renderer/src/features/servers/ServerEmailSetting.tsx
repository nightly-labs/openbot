import type { EmailAccount } from "@openbot/contracts/ipc";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemTitle,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Switch,
} from "@openbot/ui";
import { EMAIL_ERROR_KEYS } from "@openbot/ui/features/email/email-model";
import { useText } from "@openbot/ui/text";
import { createEffect, createSignal, Show } from "solid-js";
import { createEmailEnabled } from "../email/email-enabled";
import type { EmailHost } from "../email/email-port";

export function ServerEmailSetting(props: {
  host: EmailHost;
  disabled: boolean;
  defaultMailbox: boolean;
  run: (key: string, action: () => Promise<void>) => Promise<boolean>;
}) {
  const { t } = useText();
  const email = createEmailEnabled(() => props.host);
  const [accounts, setAccounts] = createSignal<readonly EmailAccount[]>([]);
  const [defaultAccountId, setDefaultAccountId] = createSignal<string | null>(null);
  createEffect(
    () => (email.enabled() === true && props.defaultMailbox ? props.host : undefined),
    (current) => {
      if (!current) return;
      let active = true;
      const read = () => {
        void current.overview().then(
          (overview) => {
            if (!active) return;
            setAccounts(overview.accounts);
            setDefaultAccountId(overview.defaultAccountId ?? overview.accounts[0]?.id ?? null);
          },
          () => undefined,
        );
      };
      read();
      const stop = current.onChanged(read);
      return () => {
        active = false;
        stop();
      };
    },
  );
  const labelOf = (accountId: string | null) => {
    const account = accounts().find((entry) => entry.id === accountId);
    return account ? account.name.trim() || account.address : (accountId ?? "");
  };
  const chooseDefault = (accountId: string | null) => {
    if (!accountId || accountId === defaultAccountId()) return;
    void props.run("email-default", async () => {
      const result = await props.host.apply({ kind: "default-account", accountId });
      if (!result.ok) throw new Error(t(EMAIL_ERROR_KEYS[result.error]));
    });
  };
  return (
    <>
      <Item>
        <ItemContent>
          <ItemTitle id="server-settings-email-label">{t("server.settings.experimentalEmail")}</ItemTitle>
          <ItemDescription>{t("server.settings.experimentalEmailDescription")}</ItemDescription>
        </ItemContent>
        <Show when={email.enabled() !== undefined}>
          <ItemActions>
            <Switch
              checked={email.enabled() === true}
              disabled={props.disabled}
              onChange={(enabled) => void props.run("email", () => email.set(enabled))}
              aria-labelledby="server-settings-email-label"
            />
          </ItemActions>
        </Show>
      </Item>
      <Show when={email.enabled() === true && props.defaultMailbox}>
        <Item class="server-email-default-item">
          <ItemContent>
            <ItemTitle id="server-settings-email-default-label">
              {t("server.settings.experimentalEmailDefault")}
            </ItemTitle>
            <ItemDescription>
              {accounts().length === 0
                ? t("server.settings.experimentalMailboxEmpty")
                : t("server.settings.experimentalEmailDefaultDescription")}
            </ItemDescription>
          </ItemContent>
          <Show when={accounts().length > 0}>
            <ItemActions>
              <Select<string>
                class="server-email-default-select"
                options={accounts().map((account) => account.id)}
                value={defaultAccountId() ?? ""}
                onChange={chooseDefault}
                disabled={props.disabled}
                itemComponent={(item) => <SelectItem item={item.item}>{labelOf(item.item.rawValue)}</SelectItem>}
              >
                <SelectTrigger aria-label={t("server.settings.experimentalEmailDefault")}>
                  <SelectValue<string>>{(state) => labelOf(state.selectedOption())}</SelectValue>
                </SelectTrigger>
                <SelectContent />
              </Select>
            </ItemActions>
          </Show>
        </Item>
      </Show>
    </>
  );
}

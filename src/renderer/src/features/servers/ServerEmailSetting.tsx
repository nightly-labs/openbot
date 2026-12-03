import { Item, ItemActions, ItemContent, ItemDescription, ItemTitle, Switch } from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import { Show } from "solid-js";
import { createEmailEnabled } from "../email/email-enabled";
import type { EmailHost } from "../email/email-port";

export function ServerEmailSetting(props: {
  host: EmailHost;
  disabled: boolean;
  run: (key: string, action: () => Promise<void>) => Promise<boolean>;
}) {
  const { t } = useText();
  const email = createEmailEnabled(() => props.host);
  return (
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
  );
}

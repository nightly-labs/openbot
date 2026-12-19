import { Item, ItemActions, ItemContent, ItemDescription, ItemTitle, Switch } from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import { Show } from "solid-js";
import { createCrmEnabled } from "../crm/crm-enabled";
import type { CrmHost } from "../crm/crm-port";
import { createSwitchChoice } from "./switch-choice";

export function ServerCrmSetting(props: {
  host: CrmHost;
  disabled: boolean;
  run: (key: string, action: () => Promise<void>) => Promise<boolean>;
}) {
  const { t } = useText();
  const crm = createCrmEnabled(() => props.host);
  const choice = createSwitchChoice(() => props.host);
  return (
    <Item>
      <ItemContent>
        <ItemTitle id="server-settings-crm-label">{t("server.settings.experimentalCrm")}</ItemTitle>
        <ItemDescription>{t("server.settings.experimentalCrmDescription")}</ItemDescription>
      </ItemContent>
      <Show when={crm.enabled() !== undefined}>
        <ItemActions>
          <Switch
            checked={choice.shown(crm.enabled() === true)}
            disabled={props.disabled}
            onChange={(enabled) => choice.choose(enabled, () => props.run("crm", () => crm.set(enabled)))}
            aria-labelledby="server-settings-crm-label"
          />
        </ItemActions>
      </Show>
    </Item>
  );
}

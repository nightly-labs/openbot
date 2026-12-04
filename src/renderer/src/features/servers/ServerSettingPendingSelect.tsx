import { ItemActions, Select, SelectTrigger, SelectValue } from "@openbot/ui";
import { useText } from "@openbot/ui/text";

const NO_OPTIONS: string[] = [];

export function ServerSettingPendingSelect(props: { labelId: string; class?: string }) {
  const { t } = useText();
  return (
    <ItemActions class={props.class}>
      <Select<string>
        class="settings-modal-select"
        options={NO_OPTIONS}
        placeholder={t("common.loading")}
        disabled
        placement="bottom-end"
      >
        <SelectTrigger size="sm" aria-labelledby={props.labelId}>
          <SelectValue<string>>{(state) => state.selectedOption()}</SelectValue>
        </SelectTrigger>
      </Select>
    </ItemActions>
  );
}

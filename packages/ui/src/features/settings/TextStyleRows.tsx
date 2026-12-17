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
} from "@openbot/ui";
import type { JSX } from "@solidjs/web";
import { useText } from "../../text";
import {
  TEXT_STYLE_DESCRIPTION,
  TEXT_STYLE_LABEL,
  TEXT_STYLE_OPTIONS,
  TEXT_STYLE_TITLE,
  type TextStyle,
  type TextStyleOptionKey,
  type TextStyleSetting,
} from "./text-style";

export interface TextStyleRowsProps {
  value: TextStyle;
  onChange: (change: Partial<TextStyle>) => void;
  mount?: HTMLElement | undefined;
}

export function TextStyleRows(props: TextStyleRowsProps): JSX.Element {
  return (
    <>
      <TextStyleRow
        setting="textWeight"
        options={TEXT_STYLE_OPTIONS.textWeight}
        labels={TEXT_STYLE_LABEL.textWeight}
        value={props.value.textWeight}
        onChange={(textWeight) => props.onChange({ textWeight })}
        mount={props.mount}
      />
      <TextStyleRow
        setting="letterSpacing"
        options={TEXT_STYLE_OPTIONS.letterSpacing}
        labels={TEXT_STYLE_LABEL.letterSpacing}
        value={props.value.letterSpacing}
        onChange={(letterSpacing) => props.onChange({ letterSpacing })}
        mount={props.mount}
      />
      <TextStyleRow
        setting="chatTextSize"
        options={TEXT_STYLE_OPTIONS.chatTextSize}
        labels={TEXT_STYLE_LABEL.chatTextSize}
        value={props.value.chatTextSize}
        onChange={(chatTextSize) => props.onChange({ chatTextSize })}
        mount={props.mount}
      />
      <TextStyleRow
        setting="chatLineSpacing"
        options={TEXT_STYLE_OPTIONS.chatLineSpacing}
        labels={TEXT_STYLE_LABEL.chatLineSpacing}
        value={props.value.chatLineSpacing}
        onChange={(chatLineSpacing) => props.onChange({ chatLineSpacing })}
        mount={props.mount}
      />
    </>
  );
}

interface TextStyleRowProps<Option extends string> {
  setting: TextStyleSetting;
  options: readonly Option[];
  labels: Record<Option, TextStyleOptionKey>;
  value: Option;
  onChange: (value: Option) => void;
  mount: HTMLElement | undefined;
}

function TextStyleRow<Option extends string>(props: TextStyleRowProps<Option>): JSX.Element {
  const { t } = useText();
  const optionLabel = (option: Option): string => {
    const key: TextStyleOptionKey = props.labels[option];
    return t(key);
  };
  return (
    <Item data-settings-row={TEXT_STYLE_TITLE[props.setting]} class="settings-modal-row">
      <ItemContent>
        <ItemTitle>{t(TEXT_STYLE_TITLE[props.setting])}</ItemTitle>
        <ItemDescription>{t(TEXT_STYLE_DESCRIPTION[props.setting])}</ItemDescription>
      </ItemContent>
      <ItemActions>
        <Select<Option>
          class="settings-modal-select"
          options={[...props.options]}
          value={props.value}
          onChange={(value) => value && props.onChange(value)}
          placement="bottom-end"
          itemComponent={(itemProps) => (
            <SelectItem item={itemProps.item}>{optionLabel(itemProps.item.rawValue)}</SelectItem>
          )}
        >
          <SelectTrigger size="sm" aria-label={t(TEXT_STYLE_TITLE[props.setting])}>
            <SelectValue<Option>>{(state) => optionLabel(state.selectedOption())}</SelectValue>
          </SelectTrigger>
          <SelectContent mount={props.mount} />
        </Select>
      </ItemActions>
    </Item>
  );
}

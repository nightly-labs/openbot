import { messageTimeOptions } from "@openbot/i18n/format";
import { Tooltip } from "@openbot/ui";
import type { JSX } from "@solidjs/web";
import { createMemo, Show } from "solid-js";
import { useText } from "../../text";

export function MessageTimestamp(props: {
  createdAt: string | undefined;
  timeOnly?: boolean | undefined;
  header?: boolean | undefined;
  repeated?: boolean | undefined;
}): JSX.Element {
  const { format } = useText();
  const timestamp = createMemo(() => {
    if (!props.createdAt) return undefined;
    const date = new Date(props.createdAt);
    if (!Number.isFinite(date.getTime())) return undefined;
    return {
      iso: date.toISOString(),
      short: format.date(date, props.timeOnly ? messageTimeOptions : { dateStyle: "medium", timeStyle: "short" }),
      full: format.date(date, { dateStyle: "full", timeStyle: "medium" }),
    };
  });
  return (
    <Show when={timestamp()}>
      {(time) => (
        <Tooltip.Root openDelay={500} placement="top" gutter={8}>
          <Tooltip.Trigger
            as="time"
            class="message-time"
            datetime={time().iso}
            aria-label={time().full}
            data-time-header={props.header ? "" : undefined}
            data-time-repeat={props.repeated ? "" : undefined}
          >
            {time().short}
          </Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Content class="ui-tooltip">{time().full}</Tooltip.Content>
          </Tooltip.Portal>
        </Tooltip.Root>
      )}
    </Show>
  );
}

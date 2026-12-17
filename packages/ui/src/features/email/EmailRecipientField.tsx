import { isEmailAddress } from "@openbot/contracts/ipc";
import { Button, IconButton, Input, X } from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import { For, flush } from "solid-js";
import { recipientsIn, typedRecipients, withRecipients } from "./email-model";

export interface RecipientValue {
  addresses: string[];
  pending: string;
}

export function recipientValue(addresses: readonly string[] = []): RecipientValue {
  return { addresses: withRecipients([], addresses), pending: "" };
}

export function recipientsOf(value: RecipientValue): string[] {
  return withRecipients(value.addresses, recipientsIn(value.pending));
}

export function recipientsValid(value: RecipientValue): boolean {
  return recipientsOf(value).every((address) => isEmailAddress(address));
}

export function committedRecipients(value: RecipientValue): RecipientValue {
  return { addresses: recipientsOf(value), pending: "" };
}

export function RecipientField(props: {
  label: string;
  value: RecipientValue;
  placeholder?: string;
  invalid?: boolean;
  disabled?: boolean;
  inputRef?: (input: HTMLInputElement) => void;
  onChange: (value: RecipientValue) => void;
}) {
  const { t } = useText();
  let input: HTMLInputElement | undefined;
  const focusInput = () => queueMicrotask(() => input?.focus());
  const change = (addresses: readonly string[], pending: string) => {
    flush(() => props.onChange({ addresses: [...addresses], pending }));
    if (input && input.value !== pending) input.value = pending;
  };
  const typed = (text: string) => {
    const { done, rest } = typedRecipients(text);
    change(withRecipients(props.value.addresses, done), rest);
  };
  const commit = () => {
    if (props.value.pending.trim() === "") {
      if (props.value.pending !== "") change(props.value.addresses, "");
      return false;
    }
    change(withRecipients(props.value.addresses, recipientsIn(props.value.pending)), "");
    return true;
  };
  const remove = (address: string) =>
    change(
      props.value.addresses.filter((item) => item !== address),
      props.value.pending,
    );
  const edit = (address: string) => {
    const rest = props.value.pending.trim();
    change(
      props.value.addresses.filter((item) => item !== address),
      rest === "" ? address : `${rest}, ${address}`,
    );
    focusInput();
  };
  const paste = (event: ClipboardEvent & { currentTarget: HTMLInputElement }) => {
    const text = event.clipboardData?.getData("text/plain") ?? "";
    if (!/[\n\r\t,;]/u.test(text)) return;
    event.preventDefault();
    const field = event.currentTarget;
    const start = field.selectionStart ?? field.value.length;
    const end = field.selectionEnd ?? start;
    const value = `${field.value.slice(0, start)}${text}${field.value.slice(end)}`;
    change(withRecipients(props.value.addresses, recipientsIn(value)), "");
  };
  const keyDown = (event: KeyboardEvent & { currentTarget: HTMLInputElement }) => {
    if (event.isComposing || event.keyCode === 229) return;
    if (event.key === "Enter" && commit()) event.preventDefault();
    else if (event.key === "Tab" && !event.shiftKey && props.value.pending.trim() !== "") commit();
    else if (event.key === "Backspace" && event.currentTarget.value === "" && props.value.addresses.length > 0) {
      event.preventDefault();
      change(props.value.addresses.slice(0, -1), "");
    }
  };
  const chipKeyDown = (event: KeyboardEvent, address: string) => {
    if (event.key !== "Backspace" && event.key !== "Delete") return;
    event.preventDefault();
    remove(address);
    focusInput();
  };

  return (
    <div class="email-composer-field email-recipient-field">
      <span>{props.label}</span>
      <div class="email-recipient-box" data-invalid={props.invalid ? "" : undefined}>
        <For each={props.value.addresses}>
          {(address) => (
            <span class="email-recipient-chip" data-invalid={isEmailAddress(address) ? undefined : ""}>
              <Button
                type="button"
                variant="ghost"
                size="xs"
                class="email-recipient-chip-label"
                title={isEmailAddress(address) ? address : t("email.compose.invalidRecipient", { address })}
                aria-label={t("email.compose.editRecipient", { address })}
                disabled={props.disabled}
                onClick={() => edit(address)}
                onKeyDown={(event) => chipKeyDown(event, address)}
              >
                {address}
              </Button>
              <IconButton
                variant="ghost"
                size="icon-xs"
                class="email-recipient-chip-remove"
                label={t("email.compose.removeRecipient", { address })}
                disabled={props.disabled}
                onClick={() => {
                  remove(address);
                  focusInput();
                }}
              >
                <X />
              </IconButton>
            </span>
          )}
        </For>
        <Input
          ref={(element: HTMLInputElement) => {
            input = element;
            props.inputRef?.(element);
          }}
          class="email-recipient-input"
          type="text"
          autocomplete="off"
          spellcheck={false}
          aria-label={props.label}
          invalid={props.invalid}
          value={props.value.pending}
          placeholder={props.value.addresses.length === 0 ? props.placeholder : undefined}
          disabled={props.disabled}
          onValueChange={typed}
          onPaste={paste}
          onKeyDown={keyDown}
          onBlur={commit}
        />
      </div>
    </div>
  );
}

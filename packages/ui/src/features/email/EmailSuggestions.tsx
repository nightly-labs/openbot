import { EMAIL_LIMITS, type EmailSuggestedReply } from "@openbot/contracts/ipc";
import { Button, IconButton, Input, RefreshCw, Spinner } from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import { createSignal, For, onCleanup, onSettled, Show, untrack } from "solid-js";

export interface EmailSuggestRequest {
  instruction: string;
  draft: string;
}

export type EmailReplySuggester = (
  request: EmailSuggestRequest,
  fresh: boolean,
) => Promise<readonly EmailSuggestedReply[] | null>;

type Pending = "choices" | "custom";

export function SuggestionPanel(props: {
  suggest: EmailReplySuggester;
  draft: () => string;
  onPick: (text: string) => void;
  onClose: () => void;
}) {
  const { t } = useText();
  const [replies, setReplies] = createSignal<readonly EmailSuggestedReply[]>([]);
  const [pending, setPending] = createSignal<Pending | null>(null);
  const [instruction, setInstruction] = createSignal("");
  let request = 0;
  let open = true;
  let field: HTMLInputElement | undefined;
  onCleanup(() => {
    open = false;
  });

  const run = async (custom: string, fresh: boolean) => {
    const current = ++request;
    setPending(custom.length > 0 ? "custom" : "choices");
    const result = await props.suggest({ instruction: custom, draft: untrack(props.draft) }, fresh);
    if (!open || current !== request) return;
    setPending(null);
    if (result === null) return;
    const first = result[0];
    if (custom.length > 0 && first) props.onPick(first.text);
    else setReplies(result);
  };

  const cancel = () => {
    request += 1;
    setPending(null);
    field?.focus();
  };

  onSettled(() => {
    field?.focus();
    void run("", false);
  });

  const statusText = () => (pending() === "custom" ? t("email.suggest.writingOne") : t("email.suggest.writing"));
  const labelOf = (reply: EmailSuggestedReply, index: number) =>
    reply.label.length > 0 ? reply.label : t("email.suggest.option", { number: index + 1 });

  return (
    <fieldset
      class="email-suggest"
      aria-label={t("email.suggest.title")}
      aria-busy={pending() === null ? undefined : "true"}
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        event.preventDefault();
        event.stopPropagation();
        props.onClose();
      }}
    >
      <Show
        when={pending() === null}
        fallback={
          <div class="email-suggest-status" role="status">
            <Spinner size="sm" />
            <span>{statusText()}</span>
            <Button type="button" variant="ghost" size="xs" class="email-suggest-cancel" onClick={cancel}>
              {t("common.cancel")}
            </Button>
          </div>
        }
      >
        <div class="email-suggest-options">
          <For each={replies()}>
            {(reply, index) => (
              <Button
                type="button"
                variant="ghost"
                class="email-suggest-option"
                onClick={() => props.onPick(reply.text)}
              >
                <span class="email-suggest-label">{labelOf(reply, index())}</span>
                <span class="email-suggest-preview">{reply.text}</span>
              </Button>
            )}
          </For>
        </div>
      </Show>
      <div class="email-suggest-custom">
        <Input
          ref={field}
          aria-label={t("email.suggest.custom")}
          placeholder={t("email.suggest.custom")}
          value={instruction()}
          maxlength={EMAIL_LIMITS.instruction}
          onValueChange={setInstruction}
          onKeyDown={(event: KeyboardEvent) => {
            if (event.key !== "Enter" || event.isComposing) return;
            event.preventDefault();
            const custom = instruction().trim();
            if (custom.length > 0) void run(custom, true);
          }}
        />
        <IconButton
          variant="ghost"
          label={t("email.suggest.again")}
          disabled={pending() !== null}
          onClick={() => void run("", true)}
        >
          <RefreshCw aria-hidden="true" />
        </IconButton>
      </div>
    </fieldset>
  );
}

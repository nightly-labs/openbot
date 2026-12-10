import { Button, Field, Input } from "@openbot/ui";
import { createSignal, Show } from "solid-js";
import { useText } from "../../text";

export interface RoutineWebhookDomain {
  value: string | null;
  save: (domain: string | null) => Promise<void>;
}

export function RoutineWebhookDomainField(props: { domain: RoutineWebhookDomain }) {
  const { t, errorMessage } = useText();
  const [open, setOpen] = createSignal(false);
  const [draft, setDraft] = createSignal("");
  const [saving, setSaving] = createSignal(false);
  const [error, setError] = createSignal<string | null>(null);
  const value = () => draft().trim();
  const unchanged = () => (value() === "" ? null : value().toLowerCase()) === props.domain.value;

  function start(): void {
    setDraft(props.domain.value ?? "");
    setError(null);
    setOpen(true);
  }

  async function save(): Promise<void> {
    if (saving()) return;
    setSaving(true);
    setError(null);
    try {
      await props.domain.save(value() === "" ? null : value());
      setOpen(false);
    } catch (cause) {
      setError(errorMessage(cause, t("routine.webhook.domainFailed")));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Show
      when={open()}
      fallback={
        <Button
          type="button"
          size="sm"
          variant="ghost"
          class="routine-webhook-disclosure"
          aria-expanded="false"
          onClick={start}
        >
          {props.domain.value ? t("routine.webhook.domainChange") : t("routine.webhook.domainUse")}
        </Button>
      }
    >
      <form
        class="routine-webhook-domain"
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        <Field
          label={t("routine.webhook.domainLabel")}
          description={t("routine.webhook.domainHint")}
          error={error() ?? undefined}
        >
          <Input
            size="sm"
            spellcheck={false}
            autocomplete="off"
            placeholder={t("routine.webhook.domainPlaceholder")}
            value={draft()}
            onInput={(event) => {
              setDraft(event.currentTarget.value);
              setError(null);
            }}
          />
        </Field>
        <div class="routine-webhook-domain-actions">
          <Button
            type="submit"
            size="sm"
            variant="secondary"
            disabled={unchanged()}
            loading={saving()}
            loadingLabel={t("routine.webhook.domainChecking")}
          >
            {t("common.save")}
          </Button>
          <Button type="button" size="sm" variant="ghost" disabled={saving()} onClick={() => setOpen(false)}>
            {t("common.cancel")}
          </Button>
        </div>
      </form>
    </Show>
  );
}

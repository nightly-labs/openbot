import { PREFERRED_VOICE_LANGUAGES_LIMIT, WHISPER_LANGUAGES, type WhisperLanguage } from "@openbot/contracts/ipc";
import { Button, Checkbox, Dialog, Globe2, Heading, IconButton, Input, Search, Text, X } from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import { createMemo, createSignal, For, Show } from "solid-js";
import { VOICE_LANGUAGE_NAME } from "./voice-model-catalog";

interface VoiceLanguagesDialogProps {
  chosen: readonly WhisperLanguage[];
  onChange: (languages: WhisperLanguage[]) => void;
  onClose: () => void;
}

export function VoiceLanguagesDialog(props: VoiceLanguagesDialogProps) {
  const { t, format } = useText();
  const [search, setSearch] = createSignal("");
  const name = (language: WhisperLanguage) => t(VOICE_LANGUAGE_NAME[language]);
  const sorted = createMemo(() => {
    const collator = new Intl.Collator(format.locale);
    return [...WHISPER_LANGUAGES].sort((left, right) => collator.compare(name(left), name(right)));
  });
  const matching = () => {
    const query = search().trim().toLocaleLowerCase();
    return query ? sorted().filter((language) => name(language).toLocaleLowerCase().includes(query)) : sorted();
  };
  const chosen = () => matching().filter((language) => props.chosen.includes(language));
  const rest = () => matching().filter((language) => !props.chosen.includes(language));
  const full = () => props.chosen.length >= PREFERRED_VOICE_LANGUAGES_LIMIT;
  const toggle = (language: WhisperLanguage, on: boolean) => {
    if (on) {
      if (!props.chosen.includes(language) && !full()) props.onChange([...props.chosen, language]);
      return;
    }
    if (props.chosen.length > 1) props.onChange(props.chosen.filter((entry) => entry !== language));
  };
  const option = (language: WhisperLanguage) => {
    const on = () => props.chosen.includes(language);
    const locked = () => (on() ? props.chosen.length === 1 : full());
    const id = `voice-language-${language}`;
    return (
      <div class={["voice-language-option", { "voice-language-option-locked": locked() }]}>
        <Checkbox
          id={id}
          checked={on()}
          disabled={locked()}
          onChange={(event) => toggle(language, event.currentTarget.checked)}
        />
        <label for={id}>{name(language)}</label>
      </div>
    );
  };

  return (
    <Dialog.Root open onOpenChange={(next) => !next && props.onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay class="custom-provider-backdrop">
          <Dialog.Content
            as="section"
            class="custom-provider-dialog voice-languages-dialog"
            onOpenAutoFocus={(event) => {
              event.preventDefault();
              if (event.currentTarget instanceof HTMLElement)
                event.currentTarget.querySelector<HTMLElement>("input")?.focus({ preventScroll: true });
            }}
          >
            <Dialog.Title class="sr-only">{t("settings.voice.languages.title")}</Dialog.Title>
            <header class="custom-provider-header">
              <span class="custom-provider-mark" aria-hidden="true">
                <Globe2 />
              </span>
              <div class="custom-provider-title">
                <Heading as="h2" size="md">
                  {t("settings.voice.languages.title")}
                </Heading>
                <Text tone="secondary" variant="caption">
                  {t("settings.voice.languages.dialogDescription")}
                </Text>
              </div>
              <IconButton
                class="custom-provider-close"
                label={t("common.close")}
                variant="ghost"
                onClick={props.onClose}
              >
                <X />
              </IconButton>
            </header>
            <div class="custom-provider-form voice-languages-body">
              <span class="voice-model-search">
                <Search aria-hidden="true" />
                <Input
                  type="search"
                  size="sm"
                  value={search()}
                  placeholder={t("settings.voice.languages.search")}
                  aria-label={t("settings.voice.languages.search")}
                  autocomplete="off"
                  spellcheck={false}
                  onValueChange={setSearch}
                />
              </span>
              <Show when={full()}>
                <Text as="p" variant="caption" tone="secondary" aria-live="polite">
                  {t("settings.voice.languages.limit", { limit: format.number(PREFERRED_VOICE_LANGUAGES_LIMIT) })}
                </Text>
              </Show>
              <div class="voice-language-list">
                <Show when={chosen().length > 0}>
                  <Text variant="caption" tone="secondary" class="voice-language-group">
                    {t("settings.voice.languages.chosen")}
                  </Text>
                  <For each={chosen()}>{(language) => option(language)}</For>
                </Show>
                <Show
                  when={rest().length > 0}
                  fallback={
                    <Show when={chosen().length === 0}>
                      <Text as="p" variant="body-sm" tone="secondary" class="voice-model-sheet-empty">
                        {t("settings.voice.languages.noMatches")}
                      </Text>
                    </Show>
                  }
                >
                  <Text variant="caption" tone="secondary" class="voice-language-group">
                    {t("settings.voice.languages.all")}
                  </Text>
                  <For each={rest()}>{(language) => option(language)}</For>
                </Show>
              </div>
            </div>
            <footer class="custom-provider-actions">
              <Button type="button" onClick={props.onClose}>
                {t("common.done")}
              </Button>
            </footer>
          </Dialog.Content>
        </Dialog.Overlay>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

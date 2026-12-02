import { canSendFromEmailAddress, EMAIL_LIMITS, type EmailAccount, emailDomainOf } from "@openbot/contracts/ipc";
import {
  AtSign,
  Button,
  buttonVariants,
  Check,
  ChevronDown,
  ChevronRight,
  DropdownMenu,
  IconButton,
  Input,
  Mic,
  Send,
  Settings,
  Spinner,
  Textarea,
} from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import type { JSX } from "@solidjs/web";
import { createSignal, For, onCleanup, onSettled, Show, untrack } from "solid-js";
import { appendVoiceTranscript } from "../../voice-recording";
import { isSendShortcutKey, type SendShortcut } from "../conversation/send-shortcut";
import { voiceButtonLabel } from "../conversation/VoiceRecordingMorph";
import {
  DictationGlow,
  dictationPhase,
  type EmailCleanupModel,
  type EmailDictationCleanup,
  type EmailVoice,
  type EmailVoiceTarget,
} from "./EmailDictation";
import { MenuMark } from "./EmailParts";
import {
  addressesOf,
  addressList,
  type EmailDraftContent,
  type EmailDraftStatus,
  isAddressList,
  validAddresses,
} from "./email-model";
import type { EmailComposeDraft, EmailViewState } from "./email-state";

export interface EmailDraft {
  to: string[];
  subject: string;
  text: string;
}

export function Composer(props: {
  label: string;
  initial: string;
  initialTo?: readonly string[];
  initialSubject?: string;
  compose?: boolean;
  fromField?: JSX.Element;
  class?: string;
  onSend: (draft: EmailDraft, restore: () => void) => void;
  onDiscard?: () => void;
  onTextChange?: (text: string) => void;
  onDraftChange?: (draft: EmailDraft) => void;
  draftStatus?: EmailDraftStatus | null;
  autofocus?: boolean;
  voice?: EmailVoice | undefined;
  sendShortcut?: SendShortcut | undefined;
}) {
  const { t } = useText();
  const [text, setTextSignal] = createSignal(untrack(() => props.initial));
  const [to, setTo] = createSignal(untrack(() => props.initialTo?.join(", ") ?? ""));
  const [subject, setSubject] = createSignal(untrack(() => props.initialSubject ?? ""));
  let toField: HTMLInputElement | undefined;
  let textField: HTMLTextAreaElement | undefined;
  onSettled(() => {
    if (props.compose && props.autofocus !== false) toField?.focus();
  });
  const current = (): EmailDraft => ({ to: addressList(to()), subject: subject().trim(), text: text() });
  const changed = (fields: Partial<Record<"to" | "subject" | "text", string>>) =>
    props.onDraftChange?.({
      to: addressList(fields.to ?? untrack(to)),
      subject: (fields.subject ?? untrack(subject)).trim(),
      text: fields.text ?? untrack(text),
    });
  const setText = (next: string) => {
    setTextSignal(next);
    props.onTextChange?.(next);
    changed({ text: next });
  };
  const changeTo = (next: string) => {
    setTo(next);
    changed({ to: next });
  };
  const changeSubject = (next: string) => {
    setSubject(next);
    changed({ subject: next });
  };
  const clearText = () => {
    setTextSignal("");
    props.onTextChange?.("");
  };
  const discardable = () => props.compose || text().trim().length > 0;
  const statusLabel = () => {
    const status = props.draftStatus;
    if (status === "saving") return t("email.compose.saving");
    if (status === "saved") return t("email.compose.saved");
    return status === "failed" ? t("email.compose.saveFailed") : "";
  };
  const voiceTarget: EmailVoiceTarget = {
    text: () => untrack(text),
    setText,
    focus: () => textField?.focus(),
  };
  const ownVoice = () => (props.voice?.target === voiceTarget ? props.voice : undefined);
  const voicePhase = () => ownVoice()?.phase ?? "idle";
  const cleaning = () => ownVoice()?.enhancing === true;
  const dictating = () => voicePhase() !== "idle" || cleaning();
  const voicePending = () => dictating() && voicePhase() !== "recording";
  const voiceVariant = () => (voicePhase() === "recording" ? "secondary" : "ghost");
  const voicePressed = () => (voicePhase() === "recording" ? "true" : "false");
  const voiceBusy = () => (voicePending() ? "true" : undefined);
  const voiceLabel = (modelProgress: number | null) => {
    if (cleaning()) return t("email.compose.cleaning");
    const phase = voicePhase();
    return phase === "idle" ? t("email.compose.dictate") : t(voiceButtonLabel(phase, modelProgress));
  };
  const textRows = () => (props.compose ? 8 : 5);
  const shownText = () => {
    const live = ownVoice()?.liveText ?? "";
    return live.length > 0 ? appendVoiceTranscript(text(), live) : text();
  };
  const toggleVoice = () => {
    const voice = props.voice;
    if (!voice) return;
    if (voicePhase() === "recording") voice.finish();
    else if (voicePending()) voice.cancel();
    else if (voice.phase === "idle" && !voice.enhancing) voice.start(voiceTarget);
  };
  onCleanup(() => {
    const voice = props.voice;
    if (voice?.target !== voiceTarget) return;
    if (voice.phase === "recording") voice.finish();
    else if (voice.phase !== "transcribing" || voice.enhancing) voice.cancel();
  });
  const toValid = () => !props.compose || isAddressList(to());
  const ready = () => text().trim().length > 0 && toValid() && !dictating();

  return (
    <form
      class={["email-composer", props.class]}
      aria-label={props.label}
      data-phase={dictationPhase(ownVoice())}
      onSubmit={(event) => {
        event.preventDefault();
        if (!ready()) return;
        const draft = current();
        props.onSend(draft, () => {
          setTo(draft.to.join(", "));
          setSubject(draft.subject);
          setText(draft.text);
        });
        if (!props.compose) clearText();
      }}
    >
      <Show when={props.voice?.cleanup}>{(cleanup) => <ComposerSettings cleanup={cleanup()} />}</Show>
      <Show when={props.compose}>
        <div class="email-composer-fields">
          <div class="email-composer-field">
            <span>{t("email.compose.from")}</span>
            {props.fromField}
          </div>
          <label class="email-composer-field">
            <span>{t("email.compose.to")}</span>
            <Input
              ref={toField}
              aria-label={t("email.compose.to")}
              value={to()}
              placeholder={t("email.compose.toPlaceholder")}
              invalid={to().trim().length > 0 && !toValid()}
              onValueChange={changeTo}
            />
          </label>
          <label class="email-composer-field">
            <span>{t("email.compose.subject")}</span>
            <Input
              aria-label={t("email.compose.subject")}
              value={subject()}
              maxlength={EMAIL_LIMITS.subject}
              placeholder={t("email.compose.subject")}
              onValueChange={changeSubject}
            />
          </label>
        </div>
      </Show>
      <Textarea
        ref={textField}
        class="email-composer-text"
        aria-label={t("email.compose.message")}
        placeholder={t("email.compose.placeholder")}
        value={shownText()}
        rows={textRows()}
        readonly={dictating()}
        onValueChange={setText}
        onKeyDown={(event) => {
          if (!sendsOnKey(event, props.sendShortcut ?? "enter")) return;
          event.preventDefault();
          event.currentTarget.form?.requestSubmit();
        }}
      />
      <div class="email-composer-bar">
        <Show when={props.voice}>
          {(voice) => (
            <IconButton
              variant={voiceVariant()}
              label={voiceLabel(voice().modelProgress)}
              aria-pressed={voicePressed()}
              aria-busy={voiceBusy()}
              disabled={
                voicePhase() === "transcribing" || ((voice().phase !== "idle" || voice().enhancing) && !ownVoice())
              }
              onClick={toggleVoice}
            >
              <Show when={voicePending()} fallback={<Mic aria-hidden="true" />}>
                <Spinner size="sm" />
              </Show>
            </IconButton>
          )}
        </Show>
        <Show when={voicePhase() === "recording"}>
          <span class="email-composer-listening" role="status">
            {t("conversation.voice.phase.listening")}
          </span>
        </Show>
        <Show when={statusLabel()}>
          {(label) => (
            <span class="email-composer-listening" role="status">
              {label()}
            </span>
          )}
        </Show>
        <span class="email-grow" />
        <Show when={!props.compose}>{props.fromField}</Show>
        <Show when={props.onDiscard && discardable()}>
          <Button
            variant="ghost"
            size="sm"
            type="button"
            disabled={dictating()}
            onClick={() => {
              props.onDiscard?.();
              if (!props.compose) clearText();
            }}
          >
            {t("email.compose.discard")}
          </Button>
        </Show>
        <Button size="sm" type="submit" disabled={!ready()}>
          <Send aria-hidden="true" />
          {t("email.compose.send")}
        </Button>
      </div>
    </form>
  );
}

function sendsOnKey(event: KeyboardEvent, shortcut: SendShortcut): boolean {
  if (event.isComposing || event.keyCode === 229) return false;
  return isSendShortcutKey(event, shortcut);
}

const AUTOMATIC_MODEL = "";

function modelValue(model: EmailCleanupModel | null): string {
  return model ? `${model.provider}/${model.id}` : AUTOMATIC_MODEL;
}

function CleanupModelMenu(props: { cleanup: EmailDictationCleanup }) {
  const { t } = useText();
  const chosen = () => props.cleanup.model;
  const pick = (value: string) =>
    props.cleanup.setModel(
      props.cleanup.providers.flatMap((provider) => provider.models).find((model) => modelValue(model) === value) ??
        null,
    );
  return (
    <DropdownMenu.Sub overlap gutter={4}>
      <DropdownMenu.SubTrigger disabled={!props.cleanup.enabled}>
        <span>{t("email.compose.cleanModel")}</span>
        <span class="ui-menu-trailing">{chosen()?.name ?? t("email.compose.cleanModelAuto")}</span>
        <ChevronRight class="ui-menu-trailing" aria-hidden="true" />
      </DropdownMenu.SubTrigger>
      <DropdownMenu.Portal>
        <DropdownMenu.SubContent class="ui-action-menu email-model-menu" aria-label={t("email.compose.cleanModel")}>
          <DropdownMenu.RadioGroup value={modelValue(chosen())} onChange={pick}>
            <DropdownMenu.RadioItem value={AUTOMATIC_MODEL} closeOnSelect>
              <MenuMark on={chosen() === null} />
              <span>{t("email.compose.cleanModelAuto")}</span>
            </DropdownMenu.RadioItem>
            <For each={props.cleanup.providers}>
              {(provider) => (
                <>
                  <DropdownMenu.Separator />
                  <div class="ui-menu-label" aria-hidden="true">
                    {provider.name}
                  </div>
                  <For each={provider.models}>
                    {(model) => (
                      <DropdownMenu.RadioItem value={modelValue(model)} closeOnSelect>
                        <MenuMark on={modelValue(chosen()) === modelValue(model)} />
                        <span>{model.name}</span>
                      </DropdownMenu.RadioItem>
                    )}
                  </For>
                </>
              )}
            </For>
          </DropdownMenu.RadioGroup>
        </DropdownMenu.SubContent>
      </DropdownMenu.Portal>
    </DropdownMenu.Sub>
  );
}

function ComposerSettings(props: { cleanup: EmailDictationCleanup }) {
  const { t } = useText();
  return (
    <DropdownMenu.Root placement="bottom-end" gutter={4}>
      <DropdownMenu.Trigger
        class={[buttonVariants({ variant: "ghost", size: "icon-sm" }), "email-composer-settings"]}
        aria-label={t("email.compose.settings")}
      >
        <Settings aria-hidden="true" />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content aria-label={t("email.compose.settings")}>
          <DropdownMenu.CheckboxItem
            checked={props.cleanup.enabled}
            closeOnSelect={false}
            onChange={(on: boolean) => props.cleanup.setEnabled(on)}
          >
            <MenuMark on={props.cleanup.enabled} />
            <span>{t("email.compose.cleanDictation")}</span>
          </DropdownMenu.CheckboxItem>
          <CleanupModelMenu cleanup={props.cleanup} />
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

function sameAddress(left: string, right: string): boolean {
  return left.toLowerCase() === right.toLowerCase();
}

function OtherAddress(props: { domain: string; onDone: (text: string | null) => void }) {
  const { t } = useText();
  const [text, setText] = createSignal("");
  return (
    <span class="email-composer-other">
      <Input
        size="sm"
        aria-label={t("email.compose.otherAddress")}
        value={text()}
        onValueChange={setText}
        ref={(element) => requestAnimationFrame(() => element.focus())}
        onBlur={() => props.onDone(text())}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            props.onDone(text());
          } else if (event.key === "Escape") {
            event.preventDefault();
            event.stopPropagation();
            props.onDone(null);
          }
        }}
      />
      <span class="email-composer-domain">@{props.domain}</span>
    </span>
  );
}

export function FromMenu(props: { account: EmailAccount; value: string; onChange: (address: string) => void }) {
  const { t } = useText();
  const [typing, setTyping] = createSignal(false);
  const domain = () => emailDomainOf(props.account.address);
  const options = () => {
    const listed = addressesOf(props.account);
    return listed.some((address) => sameAddress(address, props.value)) ? listed : [...listed, props.value];
  };
  const finish = (text: string | null) => {
    if (!typing()) return;
    setTyping(false);
    const trimmed = text?.trim() ?? "";
    if (trimmed === "") return;
    const address = trimmed.includes("@") ? trimmed : `${trimmed}@${domain()}`;
    if (canSendFromEmailAddress(props.account, address)) props.onChange(address);
  };
  return (
    <Show when={!typing()} fallback={<OtherAddress domain={domain()} onDone={finish} />}>
      <DropdownMenu.Root placement="bottom-start" gutter={4}>
        <DropdownMenu.Trigger
          class="email-composer-from"
          aria-label={t("email.compose.fromAddress", { address: props.value })}
        >
          {props.value}
          <ChevronDown aria-hidden="true" />
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content>
            <DropdownMenu.RadioGroup
              value={props.value.toLowerCase()}
              onChange={(next: string) => {
                const address = options().find((option) => option.toLowerCase() === next);
                if (address) props.onChange(address);
              }}
            >
              <For each={options()}>
                {(address) => (
                  <DropdownMenu.RadioItem value={address.toLowerCase()} closeOnSelect>
                    <span class="email-switcher-name">{address}</span>
                    <Check
                      class="email-switcher-check"
                      data-on={sameAddress(address, props.value) ? "" : undefined}
                      aria-hidden="true"
                    />
                  </DropdownMenu.RadioItem>
                )}
              </For>
            </DropdownMenu.RadioGroup>
            <Show when={props.account.catchAll}>
              <DropdownMenu.Separator />
              <DropdownMenu.Item onSelect={() => setTyping(true)}>
                <AtSign aria-hidden="true" />
                {t("email.compose.otherAddress")}
              </DropdownMenu.Item>
            </Show>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
    </Show>
  );
}

let composeSlots = 0;

function composeSlot(): string {
  composeSlots += 1;
  return `compose:${composeSlots}`;
}

export function composeContent(
  base: { accountId: string; from: string; cc: readonly string[] },
  draft: EmailDraft,
): EmailDraftContent | null {
  const to = validAddresses(draft.to);
  if (to.length === 0 && base.cc.length === 0 && draft.subject === "" && draft.text.trim() === "") return null;
  return {
    accountId: base.accountId,
    from: base.from,
    to,
    cc: [...base.cc],
    subject: draft.subject,
    text: draft.text,
    replyTo: null,
  };
}

const BLANK_DRAFT: EmailComposeDraft = { accountId: "", from: "", to: [], subject: "", text: "" };

export function NewEmail(props: { view: EmailViewState }) {
  return (
    <Show when={props.view.state.draft ?? BLANK_DRAFT} keyed>
      {(draft) => <NewEmailForm view={props.view} draft={draft} />}
    </Show>
  );
}

function NewEmailForm(props: { view: EmailViewState; draft: EmailComposeDraft }) {
  const { t } = useText();
  const view = props.view;
  const saved = untrack(() => props.draft);
  const account = () => view.accounts().find((entry) => entry.id === saved.accountId) ?? view.accounts()[0];
  const [from, setFrom] = createSignal(untrack(() => saved.from || (account()?.address ?? "")));
  const slot = saved.draft ?? composeSlot();
  let last: EmailDraft = { to: saved.to, subject: saved.subject, text: saved.text };
  const save = (draft: EmailDraft, sender = untrack(from)) => {
    last = draft;
    const mailbox = untrack(account);
    if (!mailbox) return;
    view.model.saveDraft(slot, composeContent({ accountId: mailbox.id, from: sender, cc: [] }, draft));
  };
  const changeFrom = (address: string) => {
    setFrom(address);
    save(last, address);
  };
  onCleanup(() => view.model.closeDraft(slot));
  return (
    <div class="email-reading">
      <DictationGlow voice={view.voice} hue={account()?.hue ?? 0} />
      <div class="email-reading-scroll">
        <Composer
          compose
          voice={view.voice}
          sendShortcut={view.sendShortcut()}
          class="email-composer-page"
          label={t("email.compose.new")}
          initial={saved.text}
          initialTo={saved.to}
          initialSubject={saved.subject}
          fromField={
            <Show when={account()}>
              {(mailbox) => <FromMenu account={mailbox()} value={from()} onChange={changeFrom} />}
            </Show>
          }
          draftStatus={view.model.draftStatus(slot)}
          onDraftChange={(draft) => save(draft)}
          onSend={(draft) => {
            const accountId = account()?.id ?? "";
            const sender = from();
            view.model.send(
              {
                accountId,
                from: sender,
                to: draft.to,
                cc: [],
                subject: draft.subject,
                text: draft.text,
                replyTo: null,
              },
              () => view.openDraft({ accountId, from: sender, ...draft, draft: slot }),
              slot,
            );
            view.setComposing(false);
          }}
          onDiscard={() => {
            view.model.discardDraft(slot);
            view.setComposing(false);
          }}
        />
      </div>
    </div>
  );
}

import {
  canSendFromEmailAddress,
  EMAIL_LIMITS,
  type EmailAccount,
  type EmailTemplate,
  emailDomainOf,
} from "@openbot/contracts/ipc";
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
import { createEffect, createSignal, For, onCleanup, onSettled, Show, untrack } from "solid-js";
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
import { EmailSignatureDialog } from "./EmailSignature";
import { EmailTemplateDialog } from "./EmailTemplateEditor";
import { EmailTemplateMenu, EmailTemplatePreview } from "./EmailTemplateMenu";
import {
  addressesOf,
  addressList,
  bodyBeforeSignature,
  defaultSignatureId,
  type EmailChosenTemplate,
  type EmailModel,
  isAddressList,
  resignedText,
  signatureText,
  withoutSignature,
  withSignature,
} from "./email-model";
import type { EmailComposeDraft, EmailViewState } from "./email-state";

export interface EmailDraft {
  to: string[];
  subject: string;
  text: string;
  template: EmailChosenTemplate | null;
}

export function Composer(props: {
  label: string;
  initial: string;
  initialTo?: readonly string[];
  initialSubject?: string;
  initialTemplate?: EmailChosenTemplate | null;
  templateModel?: EmailModel | undefined;
  accountId?: string | undefined;
  compose?: boolean;
  fromField?: JSX.Element;
  class?: string;
  onSend: (draft: EmailDraft, restore: () => void) => void;
  onDiscard?: () => void;
  onTextChange?: (text: string) => void;
  voice?: EmailVoice | undefined;
  sendShortcut?: SendShortcut | undefined;
}) {
  const { t } = useText();
  const [pickedSignature, setPickedSignature] = createSignal<string | null | undefined>(undefined);
  const signatureId = () => {
    const model = props.templateModel;
    const accountId = props.accountId;
    if (!model || !accountId) return null;
    const picked = pickedSignature();
    if (picked === undefined) return defaultSignatureId(model.templateLibrary, accountId);
    return model.templateLibrary.signatures.some((entry) => entry.id === picked) ? picked : null;
  };
  const signature = () => {
    const model = props.templateModel;
    return model ? signatureText(model.templateLibrary, signatureId()) : "";
  };
  const signedBlank = () => withSignature("", signature());
  const [text, setTextSignal] = createSignal(untrack(() => (props.initial === "" ? signedBlank() : props.initial)));
  const [to, setTo] = createSignal(untrack(() => props.initialTo?.join(", ") ?? ""));
  const [subject, setSubject] = createSignal(untrack(() => props.initialSubject ?? ""));
  const [template, setTemplate] = createSignal<EmailChosenTemplate | null>(
    untrack(() => props.initialTemplate ?? null),
  );
  const [managing, setManaging] = createSignal(false);
  const [signing, setSigning] = createSignal(false);
  let blankText = untrack(signedBlank);
  let filledText: string | null = null;
  let filledSubject: string | null = null;
  let toField: HTMLInputElement | undefined;
  let textField: HTMLTextAreaElement | undefined;
  onSettled(() => {
    if (props.compose) toField?.focus();
  });
  const setText = (next: string) => {
    setTextSignal(next);
    props.onTextChange?.(next);
  };
  const isBlank = () => {
    const current = untrack(text);
    return current === "" || current === blankText || current === filledText;
  };
  let shownSignature = untrack(signature);
  const applySignature = (next: string, force: boolean) => {
    if (next === shownSignature) return;
    const current = untrack(text);
    const resigned = resignedText(current, shownSignature, next, isBlank());
    const updated = resigned ?? (force ? withSignature(bodyBeforeSignature(current).trimEnd(), next) : null);
    filledText = filledText === null ? null : resignedText(filledText, shownSignature, next, true);
    blankText = withSignature("", next);
    shownSignature = next;
    if (updated !== null) setText(updated);
  };
  createEffect(signature, (next) => {
    applySignature(next, false);
  });
  const pickSignature = (id: string | null) => {
    const model = props.templateModel;
    setPickedSignature(id);
    applySignature(model ? signatureText(model.templateLibrary, id) : "", true);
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
  const pickTemplate = (choice: EmailChosenTemplate | null, source: EmailTemplate | null) => {
    setTemplate(choice);
    if (!source) return;
    if (source.text.trim() !== "" && isBlank()) {
      const filled = withSignature(source.text, signature());
      setText(filled);
      filledText = filled;
    }
    if (props.compose && source.subject.trim() !== "" && (subject().trim() === "" || subject() === filledSubject)) {
      setSubject(source.subject);
      filledSubject = source.subject;
    }
  };
  const sentTemplate = () => (props.templateModel?.templates ? template() : null);
  const toValid = () => !props.compose || isAddressList(to());
  const ready = () => withoutSignature(text(), signature()).trim().length > 0 && toValid() && !dictating();

  return (
    <>
      <form
        class={["email-composer", props.class]}
        aria-label={props.label}
        data-phase={dictationPhase(ownVoice())}
        onSubmit={(event) => {
          event.preventDefault();
          if (!ready()) return;
          const draft = { to: addressList(to()), subject: subject().trim(), text: text(), template: sentTemplate() };
          const restoredBlank = blankText;
          props.onSend(draft, () => {
            setTo(draft.to.join(", "));
            setSubject(draft.subject);
            setText(draft.text);
            setTemplate(draft.template);
          });
          if (props.compose) return;
          setText(restoredBlank);
          setTemplate(null);
          filledText = null;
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
                onValueChange={setTo}
              />
            </label>
            <label class="email-composer-field">
              <span>{t("email.compose.subject")}</span>
              <Input
                aria-label={t("email.compose.subject")}
                value={subject()}
                maxlength={EMAIL_LIMITS.subject}
                placeholder={t("email.compose.subject")}
                onValueChange={setSubject}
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
          <Show when={props.templateModel?.templates ? props.templateModel : undefined}>
            {(model) => (
              <EmailTemplateMenu
                model={model()}
                chosen={template()}
                disabled={dictating()}
                onPick={pickTemplate}
                onManage={() => setManaging(true)}
                signature={
                  props.accountId
                    ? { chosenId: signatureId(), onPick: pickSignature, onManage: () => setSigning(true) }
                    : undefined
                }
              />
            )}
          </Show>
          <span class="email-grow" />
          <Show when={!props.compose}>{props.fromField}</Show>
          <Show when={props.onDiscard}>
            <Button variant="ghost" size="sm" type="button" disabled={dictating()} onClick={() => props.onDiscard?.()}>
              {t("email.compose.discard")}
            </Button>
          </Show>
          <Button size="sm" type="submit" disabled={!ready()}>
            <Send aria-hidden="true" />
            {t("email.compose.send")}
          </Button>
        </div>
      </form>
      <Show when={props.templateModel}>
        {(model) => (
          <>
            <Show when={sentTemplate()}>
              {(chosen) => (
                <EmailTemplatePreview
                  style={chosen().style}
                  subject={subject()}
                  text={text()}
                  pictureUrl={(id) => model().pictureUrl(id)}
                />
              )}
            </Show>
            <Show when={managing()}>
              <EmailTemplateDialog
                model={model()}
                chosen={template()}
                onClose={() => setManaging(false)}
                onUse={(choice, source) => pickTemplate(choice, source)}
              />
            </Show>
            <Show when={signing()}>
              <EmailSignatureDialog
                model={model()}
                chosenId={signatureId()}
                onClose={() => setSigning(false)}
                onUse={pickSignature}
              />
            </Show>
          </>
        )}
      </Show>
    </>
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
        <ChevronRight class="email-sub-chevron size-4" aria-hidden="true" />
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

const BLANK_DRAFT: EmailComposeDraft = { accountId: "", from: "", to: [], subject: "", text: "", template: null };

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
          initialTemplate={saved.template}
          templateModel={view.model}
          accountId={account()?.id}
          fromField={
            <Show when={account()}>
              {(mailbox) => <FromMenu account={mailbox()} value={from()} onChange={setFrom} />}
            </Show>
          }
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
                ...(draft.template ? { template: draft.template.style } : {}),
              },
              () => view.openDraft({ accountId, from: sender, ...draft }),
            );
            view.setComposing(false);
          }}
          onDiscard={() => view.setComposing(false)}
        />
      </div>
    </div>
  );
}

import {
  canSendFromEmailAddress,
  type DraftAttachment,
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
  LabelTooltip,
  LabelTooltipTrigger,
  Mic,
  Paperclip,
  ReplyAll,
  Send,
  Settings,
  Spinner,
  Textarea,
  Trash2,
  WandSparkles,
} from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import type { JSX } from "@solidjs/web";
import { createEffect, createSignal, createStore, For, onCleanup, onSettled, Show, untrack } from "solid-js";
import { appendVoiceTranscript } from "../../voice-recording";
import { ComposerAttachmentRow } from "../conversation/ComposerAttachmentRow";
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
import { type EmailReplySuggester, SuggestionPanel } from "./EmailSuggestions";
import { EmailTemplateDialog } from "./EmailTemplateEditor";
import { EmailCardPreview, EmailTemplateMenu, EmailTemplatePreview } from "./EmailTemplateMenu";
import { createEmailFiles, type EmailFileHost, isFileDrag } from "./email-files";
import {
  addressesOf,
  addressList,
  bodyBeforeSignature,
  defaultSignatureId,
  type EmailChosenTemplate,
  type EmailDraftContent,
  type EmailDraftStatus,
  type EmailModel,
  isAddressList,
  recipientCount,
  resignedText,
  restoredDraftList,
  restoredDraftText,
  signatureText,
  validAddresses,
  withoutSignature,
  withSignature,
} from "./email-model";
import type { EmailComposeDraft, EmailViewState } from "./email-state";

export interface EmailDraft {
  to: string[];
  cc: string[];
  bcc: string[];
  subject: string;
  text: string;
  attachments: DraftAttachment[];
  template: EmailChosenTemplate | null;
}

export interface EmailSentDraft extends EmailDraft {
  signature: string | null;
}

interface SuggestionState {
  open: boolean;
  preview: string | null;
  busy: boolean;
}

export function Composer(props: {
  label: string;
  initial: string;
  initialTo?: readonly string[];
  initialCc?: readonly string[];
  initialBcc?: readonly string[];
  canBcc?: boolean;
  replyAll?: readonly string[];
  initialSubject?: string;
  initialFiles?: readonly DraftAttachment[];
  files?: EmailFileHost | undefined;
  onFilesChange?: ((files: DraftAttachment[]) => void) | undefined;
  initialTemplate?: EmailChosenTemplate | null;
  templateModel?: EmailModel | undefined;
  accountId?: string | undefined;
  compose?: boolean;
  fromField?: JSX.Element;
  class?: string;
  onSend: (draft: EmailSentDraft, restore: () => void) => void;
  onDiscard?: () => void;
  onTextChange?: (text: string) => void;
  onCcChange?: ((cc: string[]) => void) | undefined;
  onBccChange?: ((bcc: string[]) => void) | undefined;
  onDraftChange?: (draft: EmailDraft) => void;
  draftStatus?: EmailDraftStatus | null;
  autofocus?: boolean;
  voice?: EmailVoice | undefined;
  suggest?: EmailReplySuggester | undefined;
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
  const [previewShown, setPreviewShown] = createSignal(true);
  let blankText = untrack(signedBlank);
  let filledText: string | null = null;
  let filledSubject: string | null = null;
  const sentTemplate = () => (props.templateModel?.templates ? template() : null);
  const body = () => withoutSignature(text(), signature());
  const draftText = (value: string) => (value === blankText ? "" : value);
  const ccLatest = {
    text: untrack(() => props.initialCc?.join(", ") ?? ""),
    shown: untrack(() => (props.initialCc?.length ?? 0) > 0),
  };
  const [cc, setCcSignal] = createSignal(ccLatest.text);
  const [ccShown, setCcShownSignal] = createSignal(ccLatest.shown);
  const ccList = () => (ccLatest.shown ? addressList(ccLatest.text) : []);
  const applyCc = (text: string, shown: boolean) => {
    ccLatest.text = text;
    ccLatest.shown = shown;
    setCcSignal(text);
    setCcShownSignal(shown);
    props.onCcChange?.(ccList());
  };
  const bccLatest = {
    text: untrack(() => props.initialBcc?.join(", ") ?? ""),
    shown: untrack(() => (props.initialBcc?.length ?? 0) > 0),
  };
  const [bcc, setBccSignal] = createSignal(bccLatest.text);
  const [bccShown, setBccShownSignal] = createSignal(bccLatest.shown);
  const bccList = () => (bccLatest.shown ? addressList(bccLatest.text) : []);
  const applyBcc = (text: string, shown: boolean) => {
    bccLatest.text = text;
    bccLatest.shown = shown;
    setBccSignal(text);
    setBccShownSignal(shown);
    props.onBccChange?.(bccList());
  };
  let toField: HTMLInputElement | undefined;
  let ccField: HTMLInputElement | undefined;
  let bccField: HTMLInputElement | undefined;
  let textField: HTMLTextAreaElement | undefined;
  let fileField: HTMLInputElement | undefined;
  let bar: HTMLDivElement | undefined;
  const [tight, setTight] = createSignal(false);
  const files = createEmailFiles({
    host: () => props.files,
    initial: untrack(() => props.initialFiles ?? []),
    onChange: untrack(() => props.onFilesChange),
  });
  onSettled(() => {
    if (props.compose && props.autofocus !== false) toField?.focus();
  });
  onSettled(() => {
    const element = bar;
    if (!element) return;
    const observer = new ResizeObserver(() => setTight(compactWhenCrowded(element)));
    observer.observe(element);
    for (const child of element.querySelectorAll(":scope > .email-composer-actions")) observer.observe(child);
    return () => observer.disconnect();
  });
  const current = (): EmailDraft => ({
    to: addressList(untrack(to)),
    cc: ccList(),
    bcc: bccList(),
    subject: untrack(subject).trim(),
    text: untrack(text),
    attachments: untrack(files.attached),
    template: untrack(sentTemplate),
  });
  const changed = (fields: Partial<Record<"to" | "subject" | "text", string>>) =>
    props.onDraftChange?.({
      ...current(),
      ...(fields.to === undefined ? {} : { to: addressList(fields.to) }),
      ...(fields.subject === undefined ? {} : { subject: fields.subject.trim() }),
      text: draftText(fields.text ?? untrack(text)),
    });
  const setCc = (next: string) => {
    applyCc(next, ccLatest.shown);
    changed({});
  };
  const setCcShown = (next: boolean) => {
    applyCc(ccLatest.text, next);
    changed({});
  };
  const clearCc = () => applyCc("", false);
  const setBcc = (next: string) => {
    applyBcc(next, bccLatest.shown);
    changed({});
  };
  const clearBcc = () => applyBcc("", false);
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
    setTextSignal(blankText);
    props.onTextChange?.(blankText);
    setTemplate(null);
    filledText = null;
  };
  const discardable = () => props.compose || body().trim().length > 0 || files.attached().length > 0;
  const clearReply = () => {
    clearText();
    clearCc();
    clearBcc();
    const ids = files.take().map((file) => file.id);
    if (ids.length > 0) props.files?.discardFiles(ids);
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
  const statusLabel = () => (props.draftStatus === "failed" ? t("email.compose.saveFailed") : "");
  const signedTail = () => {
    const tail = withSignature("", signature());
    return tail !== "" && text().endsWith(tail) ? tail : "";
  };
  const unsigned = () => text().slice(0, text().length - signedTail().length);
  const signedCard = () => {
    const model = props.templateModel;
    const id = signatureId();
    if (!model?.canUseSignatureCards || id === null || signedTail() === "") return null;
    return model.signatureCards.find((entry) => entry.signatureId === id)?.card ?? null;
  };
  const signedCardId = () => (signedCard() === null ? null : signatureId());
  const plainCard = () => (sentTemplate() === null ? signedCard() : null);
  const previewChoice = () =>
    sentTemplate() === null && plainCard() === null
      ? undefined
      : { shown: previewShown(), onToggle: () => setPreviewShown(!previewShown()) };
  const cardTail = () => (signedCard() === null ? "" : signedTail());
  const withoutCardTail = (value: string) => {
    const tail = cardTail();
    return tail !== "" && value.endsWith(tail) ? value.slice(0, value.length - tail.length) : value;
  };
  const editText = (next: string) => setText(next + untrack(cardTail));
  const voiceTarget: EmailVoiceTarget = {
    text: () => untrack(unsigned),
    setText: (next) => setText(next + untrack(signedTail)),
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
  const [suggestion, setSuggestion] = createStore<SuggestionState>({ open: false, preview: null, busy: false });
  const held = () => suggestion.preview !== null || suggestion.busy;
  const previewFlag = () => (held() ? "" : undefined);
  const suggestVariant = () => (suggestion.open ? "secondary" : "ghost");
  const suggestExpanded = () => (suggestion.open ? "true" : "false");
  const suggestLabel = () => (body().trim().length > 0 ? t("email.suggest.improve") : t("email.suggest.open"));
  const textRows = () => (props.compose ? 8 : 5);
  const fullText = () => {
    if (suggestion.preview !== null) return suggestion.preview;
    const live = ownVoice()?.liveText ?? "";
    return live.length > 0 ? appendVoiceTranscript(unsigned(), live) + signedTail() : text();
  };
  const shownText = () => withoutCardTail(fullText());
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
  const setSuggestionsOpen = (open: boolean) =>
    setSuggestion((state) => {
      state.open = open;
      state.preview = null;
      state.busy = false;
    });
  const closeSuggestions = () => {
    setSuggestionsOpen(false);
    textField?.focus();
  };
  const pickSuggestion = (next: string) => {
    setText(next);
    closeSuggestions();
  };
  const writeSuggestion = (next: string) => {
    setSuggestion((state) => {
      state.preview = null;
    });
    setText(next);
  };
  const pickTemplate = (choice: EmailChosenTemplate | null, source: EmailTemplate | null) => {
    setTemplate(choice);
    if (!source) return;
    if (source.text.trim() !== "" && isBlank()) {
      const filled = withSignature(source.text, signature());
      setText(filled);
      filledText = filled;
    }
    if (props.compose && source.subject.trim() !== "" && (subject().trim() === "" || subject() === filledSubject)) {
      changeSubject(source.subject);
      filledSubject = source.subject;
    }
  };
  const toValid = () => !props.compose || isAddressList(to());
  const ccValid = () => !ccShown() || cc().trim().length === 0 || isAddressList(cc());
  const bccValid = () => !bccShown() || bcc().trim().length === 0 || isAddressList(bcc());
  const hasContent = () => body().trim().length > 0 || files.attached().length > 0;
  const replyTarget = () => (props.compose ? 0 : 1);
  const recipients = () =>
    recipientCount([
      props.compose ? addressList(to()) : [],
      ccShown() ? addressList(cc()) : [],
      bccShown() ? addressList(bcc()) : [],
    ]) + replyTarget();
  const tooManyRecipients = () => recipients() > EMAIL_LIMITS.sendRecipients;
  const ready = () =>
    hasContent() &&
    toValid() &&
    ccValid() &&
    bccValid() &&
    !tooManyRecipients() &&
    !files.busy() &&
    !dictating() &&
    !held();
  const hasAddress = (list: readonly string[], address: string) => list.some((item) => sameAddress(item, address));
  const replyAllAdded = () => {
    const everyone = props.replyAll ?? [];
    const shownCc = ccShown() ? addressList(cc()) : [];
    return everyone.length > 0 && everyone.every((address) => hasAddress(shownCc, address));
  };
  const replyAllVariant = () => (replyAllAdded() ? "secondary" : "ghost");
  const showCc = () => {
    setCcShown(true);
    queueMicrotask(() => ccField?.focus());
  };
  const showBcc = () => {
    applyBcc(bccLatest.text, true);
    queueMicrotask(() => bccField?.focus());
  };
  const replyingAll = () => (replyAllAdded() ? "true" : "false");
  const toggleReplyAll = () => {
    const everyone = props.replyAll ?? [];
    const typed = ccList();
    if (untrack(replyAllAdded)) {
      const kept = typed.filter((address) => !hasAddress(everyone, address));
      applyCc(kept.join(", "), kept.length > 0);
    } else {
      const added = [...typed, ...everyone.filter((address) => !hasAddress(typed, address))];
      applyCc(added.join(", "), true);
    }
    changed({});
  };
  const ccRow = () => (
    <div class="email-composer-field">
      <label class="email-composer-field-input">
        <span>{t("email.compose.cc")}</span>
        <Input
          ref={ccField}
          aria-label={t("email.compose.cc")}
          value={cc()}
          placeholder={t("email.compose.toPlaceholder")}
          invalid={!ccValid() || tooManyRecipients()}
          onValueChange={setCc}
        />
      </label>
      <Show when={!props.compose && props.canBcc && !bccShown()}>
        <Button type="button" variant="ghost" size="xs" disabled={dictating()} onClick={showBcc}>
          {t("email.compose.addBcc")}
        </Button>
      </Show>
    </div>
  );
  const bccRow = () => (
    <label class="email-composer-field">
      <span>{t("email.compose.bcc")}</span>
      <Input
        ref={bccField}
        aria-label={t("email.compose.bcc")}
        value={bcc()}
        placeholder={t("email.compose.toPlaceholder")}
        invalid={!bccValid() || tooManyRecipients()}
        onValueChange={setBcc}
      />
    </label>
  );
  const replyFieldsShown = () => !props.compose && (ccShown() || bccShown());

  return (
    <>
      <form
        class={["email-composer", props.class]}
        aria-label={props.label}
        data-phase={dictationPhase(ownVoice())}
        data-preview={previewFlag()}
        onDragOver={(event) => {
          if (props.files && isFileDrag(event)) event.preventDefault();
        }}
        onDrop={(event) => {
          if (!props.files || !isFileDrag(event)) return;
          event.preventDefault();
          files.add([...(event.dataTransfer?.files ?? [])]);
        }}
        onSubmit={(event) => {
          event.preventDefault();
          if (!ready()) return;
          const draft = { ...current(), attachments: files.take(), signature: untrack(signedCardId) };
          props.onSend(draft, () => {
            const newer = current();
            const cc = restoredDraftList(draft.cc, newer.cc, (address) => address.toLowerCase());
            const bcc = restoredDraftList(draft.bcc, newer.bcc, (address) => address.toLowerCase());
            if (newer.to.length === 0) setTo(draft.to.join(", "));
            applyBcc(bcc.join(", "), bcc.length > 0);
            setCc(cc.join(", "));
            setCcShown(cc.length > 0);
            if (newer.subject === "") setSubject(draft.subject);
            const blank = isBlank();
            setText(blank ? draft.text : restoredDraftText(draft.text, newer.text));
            if (blank) setTemplate(draft.template);
            files.restore(restoredDraftList(draft.attachments, newer.attachments, (file) => file.id));
          });
          if (!props.compose) {
            clearText();
            clearCc();
            clearBcc();
          }
          setSuggestionsOpen(false);
        }}
      >
        <Show when={props.voice?.cleanup}>{(cleanup) => <ComposerSettings cleanup={cleanup()} />}</Show>
        <Show when={props.compose}>
          <div class="email-composer-fields">
            <div class="email-composer-field">
              <span>{t("email.compose.from")}</span>
              {props.fromField}
            </div>
            <div class="email-composer-field">
              <label class="email-composer-field-input">
                <span>{t("email.compose.to")}</span>
                <Input
                  ref={toField}
                  aria-label={t("email.compose.to")}
                  value={to()}
                  placeholder={t("email.compose.toPlaceholder")}
                  invalid={(to().trim().length > 0 && !toValid()) || tooManyRecipients()}
                  onValueChange={changeTo}
                />
              </label>
              <Show when={!ccShown()}>
                <Button type="button" variant="ghost" size="xs" onClick={showCc}>
                  {t("email.compose.addCc")}
                </Button>
              </Show>
              <Show when={props.canBcc && !bccShown()}>
                <Button type="button" variant="ghost" size="xs" onClick={showBcc}>
                  {t("email.compose.addBcc")}
                </Button>
              </Show>
            </div>
            <Show when={ccShown()}>{ccRow()}</Show>
            <Show when={bccShown()}>{bccRow()}</Show>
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
        <Show when={replyFieldsShown()}>
          <div class="email-composer-fields email-composer-reply-fields">
            <Show when={ccShown()}>{ccRow()}</Show>
            <Show when={bccShown()}>{bccRow()}</Show>
          </div>
        </Show>
        <Show when={tooManyRecipients()}>
          <p class="email-composer-error" role="alert">
            {t("email.compose.tooManyRecipients", { limit: EMAIL_LIMITS.sendRecipients })}
          </p>
        </Show>
        <Textarea
          ref={textField}
          class="email-composer-text"
          aria-label={t("email.compose.message")}
          placeholder={t("email.compose.placeholder")}
          value={shownText()}
          rows={textRows()}
          readonly={dictating() || held()}
          onValueChange={editText}
          onKeyDown={(event) => {
            if (!sendsOnKey(event, props.sendShortcut ?? "enter")) return;
            event.preventDefault();
            event.currentTarget.form?.requestSubmit();
          }}
        />
        <ComposerAttachmentRow
          attachments={files.attached()}
          uploads={files.uploads()}
          removeDisabled={dictating()}
          onRemove={files.remove}
          onRemoveUpload={files.cancelUpload}
        />
        <Show when={suggestion.open && props.suggest}>
          {(suggest) => (
            <SuggestionPanel
              suggest={suggest()}
              text={text}
              onPreview={(preview) =>
                setSuggestion((state) => {
                  state.preview = preview;
                })
              }
              onBusy={(busy) =>
                setSuggestion((state) => {
                  state.busy = busy;
                })
              }
              onWrite={writeSuggestion}
              onPick={pickSuggestion}
              onClose={closeSuggestions}
            />
          )}
        </Show>
        <div
          class="email-composer-bar"
          ref={(element) => {
            bar = element;
          }}
        >
          <Show when={props.voice}>
            {(voice) => (
              <IconButton
                variant={voiceVariant()}
                label={voiceLabel(voice().modelProgress)}
                aria-pressed={voicePressed()}
                aria-busy={voiceBusy()}
                disabled={
                  voicePhase() === "transcribing" ||
                  held() ||
                  ((voice().phase !== "idle" || voice().enhancing) && !ownVoice())
                }
                onClick={toggleVoice}
              >
                <Show when={voicePending()} fallback={<Mic aria-hidden="true" />}>
                  <Spinner size="sm" />
                </Show>
              </IconButton>
            )}
          </Show>
          <Show when={props.files}>
            <IconButton
              variant="ghost"
              label={t("email.compose.attach")}
              disabled={dictating() || held()}
              onClick={() => fileField?.click()}
            >
              <Paperclip aria-hidden="true" />
            </IconButton>
            <Input
              ref={fileField}
              class="sr-only"
              type="file"
              multiple
              tabindex={-1}
              aria-label={t("email.compose.attach")}
              onChange={(event) => {
                const chosen = [...(event.currentTarget.files ?? [])];
                event.currentTarget.value = "";
                files.add(chosen);
              }}
            />
          </Show>
          <Show when={props.suggest}>
            <IconButton
              variant={suggestVariant()}
              label={suggestLabel()}
              aria-expanded={suggestExpanded()}
              disabled={dictating()}
              onClick={() => (untrack(() => suggestion.open) ? closeSuggestions() : setSuggestionsOpen(true))}
            >
              <WandSparkles aria-hidden="true" />
            </IconButton>
          </Show>
          <Show when={!props.compose && (props.replyAll?.length ?? 0) > 0}>
            <IconButton
              variant={replyAllVariant()}
              label={t("email.compose.replyAll")}
              aria-pressed={replyingAll()}
              disabled={dictating()}
              onClick={toggleReplyAll}
            >
              <ReplyAll aria-hidden="true" />
            </IconButton>
          </Show>
          <Show when={!props.compose && !ccShown()}>
            <Button
              type="button"
              variant="ghost"
              size="xs"
              aria-label={t("email.compose.addCc")}
              disabled={dictating()}
              onClick={showCc}
            >
              {t("email.compose.cc")}
            </Button>
          </Show>
          <Show when={props.templateModel?.templates ? props.templateModel : undefined}>
            {(model) => (
              <EmailTemplateMenu
                model={model()}
                chosen={template()}
                disabled={dictating() || held()}
                onPick={pickTemplate}
                onManage={() => setManaging(true)}
                preview={previewChoice()}
                signature={
                  props.accountId
                    ? { chosenId: signatureId(), onPick: pickSignature, onManage: () => setSigning(true) }
                    : undefined
                }
              />
            )}
          </Show>
          <Show when={voicePhase() === "recording"}>
            <span class="email-composer-listening" role="status">
              {t("conversation.voice.phase.listening")}
            </span>
          </Show>
          <Show when={statusLabel()}>
            {(label) => (
              <span class="email-composer-listening email-composer-status" role="status">
                {label()}
              </span>
            )}
          </Show>
          <div class="email-composer-actions">
            <Show when={!props.compose}>{props.fromField}</Show>
            <Show when={props.onDiscard && discardable()}>
              <LabelTooltip content={t("email.compose.discard")} disabled={!tight()}>
                <LabelTooltipTrigger
                  as={Button}
                  class="email-composer-discard"
                  variant="ghost"
                  size="sm"
                  type="button"
                  disabled={dictating()}
                  onClick={() => {
                    props.onDiscard?.();
                    if (!props.compose) clearReply();
                  }}
                >
                  <Trash2 class="email-composer-discard-icon" aria-hidden="true" />
                  <span class="email-composer-discard-label">{t("email.compose.discard")}</span>
                </LabelTooltipTrigger>
              </LabelTooltip>
            </Show>
            <Button size="sm" type="submit" disabled={!ready()}>
              <Send aria-hidden="true" />
              {t("email.compose.send")}
            </Button>
          </div>
        </div>
      </form>
      <Show when={props.templateModel}>
        {(model) => (
          <>
            <Show when={previewShown() && sentTemplate()}>
              {(chosen) => (
                <EmailTemplatePreview
                  style={chosen().style}
                  subject={subject()}
                  text={text()}
                  pictureUrl={(id) => model().pictureUrl(id)}
                  card={signedCard()}
                />
              )}
            </Show>
            <Show when={previewShown() && plainCard()}>
              {(card) => (
                <EmailCardPreview
                  subject={subject()}
                  text={text()}
                  card={card()}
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

const BAR_STEPS = ["email-composer-bar-compact", "email-composer-bar-tight"] as const;

function barItems(bar: HTMLElement): HTMLElement[] {
  return [...bar.children].filter(
    (child): child is HTMLElement => child instanceof HTMLElement && getComputedStyle(child).position !== "absolute",
  );
}

function barCrowded(bar: HTMLElement): boolean {
  const items = barItems(bar);
  const first = items[0];
  if (!first) return false;
  const firstRowEnd = first.offsetTop + first.offsetHeight;
  if (items.some((item) => item.offsetTop >= firstRowEnd)) return true;
  return [...bar.querySelectorAll<HTMLElement>(".email-composer-from-address, .email-composer-status")].some(
    (text) => text.scrollWidth > text.clientWidth,
  );
}

function compactWhenCrowded(bar: HTMLElement): boolean {
  bar.classList.remove(...BAR_STEPS);
  for (const step of BAR_STEPS) {
    if (!barCrowded(bar)) return false;
    bar.classList.add(step);
  }
  return true;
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
    <DropdownMenu.Sub gutter={4}>
      <DropdownMenu.SubTrigger>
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
          <span class="email-composer-from-address">{props.value}</span>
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

export function composeContent(base: { accountId: string; from: string }, draft: EmailDraft): EmailDraftContent | null {
  if (
    draft.to.length === 0 &&
    draft.cc.length === 0 &&
    draft.bcc.length === 0 &&
    draft.subject === "" &&
    draft.text.trim() === ""
  )
    return null;
  const bcc = validAddresses(draft.bcc);
  return {
    accountId: base.accountId,
    from: base.from,
    to: validAddresses(draft.to),
    cc: validAddresses(draft.cc),
    ...(bcc.length > 0 ? { bcc } : {}),
    subject: draft.subject,
    text: draft.text,
    replyTo: null,
  };
}

const BLANK_DRAFT: EmailComposeDraft = {
  accountId: "",
  from: "",
  to: [],
  cc: [],
  bcc: [],
  subject: "",
  text: "",
  attachments: [],
  template: null,
};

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
  const account = () =>
    view.accounts().find((entry) => entry.id === saved.accountId) ?? view.scopeAccount() ?? view.accounts()[0];
  const [from, setFrom] = createSignal(untrack(() => saved.from || (account()?.address ?? "")));
  const fileHost = () => (view.model.canUseFiles ? view.model : undefined);
  const slot = saved.draft ?? composeSlot();
  let last: EmailDraft = {
    to: saved.to,
    cc: saved.cc,
    bcc: saved.bcc,
    subject: saved.subject,
    text: saved.text,
    attachments: saved.attachments,
    template: saved.template,
  };
  const save = (draft: EmailDraft, sender = untrack(from)) => {
    last = draft;
    const mailbox = untrack(account);
    if (!mailbox) return;
    view.model.saveDraft(slot, composeContent({ accountId: mailbox.id, from: sender }, draft));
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
          initialCc={saved.cc}
          initialBcc={saved.bcc}
          canBcc={view.model.canUseBcc}
          initialSubject={saved.subject}
          initialFiles={saved.attachments}
          files={fileHost()}
          initialTemplate={saved.template}
          templateModel={view.model}
          accountId={account()?.id}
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
                cc: draft.cc,
                ...(draft.bcc.length > 0 ? { bcc: draft.bcc } : {}),
                subject: draft.subject,
                text: draft.text,
                replyTo: null,
                attachments: draft.attachments.map((file) => file.id),
                ...(draft.template ? { template: draft.template.style } : {}),
                ...(draft.signature ? { signature: draft.signature } : {}),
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

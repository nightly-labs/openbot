import {
  type AvatarColor,
  EMAIL_LIMITS,
  EMAIL_TEMPLATE_DEFAULT_COLOR,
  EMAIL_TEMPLATE_DESIGNS,
  EMAIL_TEMPLATE_LIMITS,
  type EmailTemplate,
  type EmailTemplateDesign,
  type EmailTemplateInput,
  type EmailTemplatePicture,
  isAvatarColor,
  isEmailTemplateColor,
} from "@openbot/contracts/ipc";
import {
  Button,
  ConfirmDialog,
  Copy,
  Dialog,
  DropdownMenu,
  Field,
  IconButton,
  ImageRemoveButton,
  Input,
  NativeSelect,
  Pencil,
  PencilLine,
  Plus,
  Spinner,
  Textarea,
  Trash2,
  Upload,
  X,
} from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import { createSignal, For, Show, untrack } from "solid-js";
import { ColorPickerTrigger } from "../../color-picker";
import { ChatColorPicker, useChatColorName } from "../settings/ChatColorPicker";
import { ChatColorDot, createChatColorPopup } from "../settings/ChatColorSetting";
import { MoreMenu, SideMenu } from "./EmailParts";
import { designKey, designStyle, EMAIL_DESIGN_NAMES, EmailTemplatePreview, templateStyle } from "./EmailTemplateMenu";
import type { EmailChosenTemplate, EmailModel } from "./email-model";
import { EMAIL_PICTURE_ACCEPT, prepareEmailPicture } from "./email-picture-upload";

type Selection = { kind: "design"; design: EmailTemplateDesign } | { kind: "template"; id: string } | { kind: "new" };

type PictureSlot = "logo" | "picture";

const PICTURE_SIDES: Record<PictureSlot, number> = { logo: 600, picture: 1200 };

function draftOf(template: EmailTemplate): EmailTemplateInput {
  return {
    id: template.id,
    name: template.name,
    subject: template.subject,
    text: template.text,
    ...templateStyle(template),
  };
}

function sameDraft(left: EmailTemplateInput, right: EmailTemplateInput): boolean {
  return JSON.stringify(left) === JSON.stringify(right);
}

function initialSelection(model: EmailModel, chosen: EmailChosenTemplate | null): Selection {
  const templates = model.templateLibrary.templates;
  if (chosen && templates.some((entry) => entry.id === chosen.key)) return { kind: "template", id: chosen.key };
  if (chosen && chosen.key === designKey(chosen.style.design)) return { kind: "design", design: chosen.style.design };
  const first = templates[0];
  return first ? { kind: "template", id: first.id } : { kind: "design", design: "card" };
}

export function EmailTemplateDialog(props: {
  model: EmailModel;
  chosen: EmailChosenTemplate | null;
  onClose: () => void;
  onUse: (choice: EmailChosenTemplate, template: EmailTemplate | null) => void;
}) {
  const { t } = useText();
  const templates = () => props.model.templateLibrary.templates;
  const start = untrack(() => initialSelection(props.model, props.chosen));
  const [selection, setSelection] = createSignal<Selection>(start);
  const startTemplate = start.kind === "template" ? untrack(templates).find((entry) => entry.id === start.id) : null;
  const [draft, setDraft] = createSignal<EmailTemplateInput | null>(startTemplate ? draftOf(startTemplate) : null);
  const [baseline, setBaseline] = createSignal<EmailTemplateInput | null>(untrack(draft));
  const [leaving, setLeaving] = createSignal<(() => void) | null>(null);
  const [saving, setSaving] = createSignal(false);
  const [uploading, setUploading] = createSignal<PictureSlot | null>(null);
  const [removing, setRemoving] = createSignal<EmailTemplate | null>(null);
  let nameField: HTMLInputElement | undefined;

  const savedTemplate = () => {
    const current = selection();
    return current.kind === "template" ? templates().find((entry) => entry.id === current.id) : undefined;
  };
  const dirty = () => {
    const current = draft();
    if (!current) return false;
    const saved = savedTemplate();
    return !saved || !sameDraft(current, draftOf(saved));
  };
  const changed = () => {
    const current = draft();
    const start = baseline();
    return current !== null && start !== null && !sameDraft(current, start);
  };
  const valid = () => {
    const current = draft();
    return current !== null && current.name.trim().length > 0 && isEmailTemplateColor(current.color);
  };
  const shownStyle = () => {
    const current = draft();
    const chosen = selection();
    if (current) return templateStyle(current);
    return designStyle(chosen.kind === "design" ? chosen.design : "card");
  };
  const previewText = () => {
    const text = draft()?.text ?? "";
    return text.trim() === "" ? t("email.template.sample") : text;
  };
  const full = () => templates().length >= EMAIL_TEMPLATE_LIMITS.templates;
  const previewSubject = () => draft()?.subject || draft()?.name || t("email.template.dialogTitle");

  const change = (patch: Partial<EmailTemplateInput>) => setDraft((current) => current && { ...current, ...patch });

  const openDraft = (next: Selection, input: EmailTemplateInput | null) => {
    setSelection(next);
    setDraft(input);
    setBaseline(input);
  };
  const openTemplate = (template: EmailTemplate) => openDraft({ kind: "template", id: template.id }, draftOf(template));
  const openDesign = (design: EmailTemplateDesign) => openDraft({ kind: "design", design }, null);
  const copyName = (name: string) => t("email.template.copyName", { name }).slice(0, EMAIL_TEMPLATE_LIMITS.name);
  const focusName = () =>
    requestAnimationFrame(() => {
      nameField?.focus();
      nameField?.select();
    });
  const customize = (design: EmailTemplateDesign) => {
    openDraft(
      { kind: "new" },
      { ...designStyle(design), id: null, name: copyName(t(EMAIL_DESIGN_NAMES[design])), subject: "", text: "" },
    );
    focusName();
  };

  const leave = (next: () => void) => {
    if (changed()) setLeaving(() => next);
    else next();
  };
  const discardAndLeave = () => {
    const next = leaving();
    setLeaving(null);
    setDraft(baseline());
    next?.();
  };

  const persist = async (input: EmailTemplateInput): Promise<EmailTemplate | null> => {
    if (saving()) return null;
    setSaving(true);
    try {
      const saved = await props.model.saveTemplate(input);
      if (saved) openTemplate(saved);
      return saved;
    } finally {
      setSaving(false);
    }
  };
  const save = async (): Promise<EmailTemplate | null> => {
    const current = draft();
    if (!current || !valid()) return null;
    return persist({ ...current, name: current.name.trim() });
  };
  const duplicate = async (id: string) => {
    const source = templates().find((entry) => entry.id === id);
    if (!source) return;
    await persist({ ...draftOf(source), id: null, name: copyName(source.name) });
  };

  const use = async () => {
    const chosen = selection();
    if (chosen.kind === "design") {
      props.onUse({ key: designKey(chosen.design), style: designStyle(chosen.design) }, null);
      props.onClose();
      return;
    }
    const template = dirty() ? await save() : (savedTemplate() ?? null);
    if (!template) return;
    props.onUse({ key: template.id, style: templateStyle(template) }, template);
    props.onClose();
  };

  const saveAndLeave = async () => {
    const next = leaving();
    const saved = await save();
    setLeaving(null);
    if (saved) next?.();
  };

  const upload = async (slot: PictureSlot, file: File | undefined) => {
    if (!file) return;
    setUploading(slot);
    try {
      const prepared = await prepareEmailPicture(file, PICTURE_SIDES[slot], slot === "logo");
      if (!prepared) return;
      const picture = await props.model.addPicture(prepared.type, prepared.data);
      if (picture) change({ [slot]: picture });
    } finally {
      setUploading(null);
    }
  };

  const remove = () => {
    const target = removing();
    setRemoving(null);
    if (!target) return;
    const shown = isSelected({ kind: "template", id: target.id });
    props.model.removeTemplate(target.id);
    if (shown) openDesign(target.design);
  };

  const isSelected = (candidate: Selection) => {
    const current = selection();
    if (current.kind === "design" && candidate.kind === "design") return current.design === candidate.design;
    if (current.kind === "template" && candidate.kind === "template") return current.id === candidate.id;
    return current.kind === "new" && candidate.kind === "new";
  };

  return (
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (!open) leave(props.onClose);
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay class="ui-confirm-dialog-overlay">
          <Dialog.Content as="section" class="ui-dialog-content ui-confirm-dialog email-template-dialog">
            <header class="email-template-dialog-header">
              <Dialog.Title as="h2" class="ui-confirm-dialog-title">
                {t("email.template.dialogTitle")}
              </Dialog.Title>
              <IconButton label={t("common.close")} variant="ghost" onClick={() => leave(props.onClose)}>
                <X aria-hidden="true" />
              </IconButton>
            </header>
            <div class={["email-template-dialog-body", { "email-template-dialog-body-design": !draft() }]}>
              <nav class="email-template-dialog-list" aria-label={t("email.template.dialogTitle")}>
                <header class="email-side-head">
                  <h3 class="email-side-title">{t("email.template.mine")}</h3>
                  <IconButton
                    label={t("email.template.new")}
                    size="icon-xs"
                    variant="ghost"
                    class="email-side-action"
                    disabled={full()}
                    onClick={() => {
                      const design = shownStyle().design;
                      leave(() => customize(design));
                    }}
                  >
                    <Plus aria-hidden="true" />
                  </IconButton>
                </header>
                <For each={templates()}>
                  {(template) => (
                    <SideMenu
                      label={t("email.side.more", { name: template.name })}
                      menuClass="email-template-row-menu"
                      menu={
                        <TemplateItems
                          full={full()}
                          onDuplicate={() => leave(() => void duplicate(template.id))}
                          onDelete={() => setRemoving(template)}
                        />
                      }
                    >
                      <div class="email-template-dialog-row">
                        <Button
                          variant="ghost"
                          class="email-template-dialog-item"
                          aria-current={isSelected({ kind: "template", id: template.id }) ? "true" : undefined}
                          onClick={() => {
                            if (!isSelected({ kind: "template", id: template.id })) leave(() => openTemplate(template));
                          }}
                        >
                          {template.name}
                        </Button>
                        <span class="email-folder-actions">
                          <MoreMenu
                            label={t("email.side.more", { name: template.name })}
                            menuClass="email-template-row-menu"
                            menu={
                              <TemplateItems
                                full={full()}
                                onDuplicate={() => leave(() => void duplicate(template.id))}
                                onDelete={() => setRemoving(template)}
                              />
                            }
                          />
                        </span>
                      </div>
                    </SideMenu>
                  )}
                </For>
                <Show when={selection().kind === "new"}>
                  <Button variant="ghost" class="email-template-dialog-item" aria-current="true">
                    {draft()?.name || t("email.template.new")}
                  </Button>
                </Show>
                <header class="email-side-head email-template-dialog-designs">
                  <h3 class="email-side-title">{t("email.template.designs")}</h3>
                </header>
                <For each={EMAIL_TEMPLATE_DESIGNS}>
                  {(design) => (
                    <Button
                      variant="ghost"
                      class="email-template-dialog-item"
                      aria-current={isSelected({ kind: "design", design }) ? "true" : undefined}
                      onClick={() => leave(() => openDesign(design))}
                    >
                      {t(EMAIL_DESIGN_NAMES[design])}
                    </Button>
                  )}
                </For>
              </nav>
              <Show when={draft()}>
                {(current) => (
                  <form
                    class="email-template-dialog-form"
                    onSubmit={(event) => {
                      event.preventDefault();
                      void save();
                    }}
                  >
                    <Field label={t("email.template.name")}>
                      <Input
                        ref={(element) => {
                          nameField = element;
                        }}
                        value={current().name}
                        maxlength={EMAIL_TEMPLATE_LIMITS.name}
                        onValueChange={(name) => change({ name })}
                      />
                    </Field>
                    <Field label={t("email.template.design")}>
                      <NativeSelect
                        size="sm"
                        value={current().design}
                        onChange={(event) => {
                          const value = event.currentTarget.value;
                          const design = EMAIL_TEMPLATE_DESIGNS.find((entry) => entry === value);
                          if (design) change({ design });
                        }}
                      >
                        <For each={EMAIL_TEMPLATE_DESIGNS}>
                          {(design) => <option value={design}>{t(EMAIL_DESIGN_NAMES[design])}</option>}
                        </For>
                      </NativeSelect>
                    </Field>
                    <ColorField value={current().color} onChange={(color) => change({ color })} />
                    <div class="email-template-dialog-pictures">
                      <PictureField
                        label={t("email.template.logo")}
                        removeLabel={t("email.template.removeLogo")}
                        picture={current().logo}
                        busy={uploading() === "logo"}
                        pictureUrl={(id) => props.model.pictureUrl(id)}
                        onPick={(file) => void upload("logo", file)}
                        onRemove={() => change({ logo: null })}
                      />
                      <PictureField
                        label={t("email.template.picture")}
                        removeLabel={t("email.template.removePicture")}
                        picture={current().picture}
                        busy={uploading() === "picture"}
                        pictureUrl={(id) => props.model.pictureUrl(id)}
                        onPick={(file) => void upload("picture", file)}
                        onRemove={() => change({ picture: null })}
                      />
                    </div>
                    <Field label={t("email.template.subject")}>
                      <Input
                        value={current().subject}
                        maxlength={EMAIL_LIMITS.subject}
                        onValueChange={(subject) => change({ subject })}
                      />
                    </Field>
                    <Field label={t("email.template.text")}>
                      <Textarea
                        value={current().text}
                        rows={6}
                        maxlength={EMAIL_LIMITS.text}
                        placeholder={t("email.template.sample")}
                        onValueChange={(text) => change({ text })}
                      />
                    </Field>
                  </form>
                )}
              </Show>
              <div class="email-template-dialog-preview">
                <EmailTemplatePreview
                  style={shownStyle()}
                  subject={previewSubject()}
                  text={previewText()}
                  pictureUrl={(id) => props.model.pictureUrl(id)}
                />
              </div>
            </div>
            <footer class="email-template-dialog-footer">
              <span class="email-grow" />
              <Show
                when={draft()}
                fallback={
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={full()}
                    onClick={() => customize(shownStyle().design)}
                  >
                    <Pencil aria-hidden="true" />
                    {t("email.template.customize")}
                  </Button>
                }
              >
                <Button variant="secondary" size="sm" disabled={!dirty() || !valid() || saving()} onClick={save}>
                  {t("email.template.save")}
                </Button>
              </Show>
              <Button size="sm" disabled={(draft() !== null && !valid()) || saving()} onClick={() => void use()}>
                {t("email.template.use")}
              </Button>
            </footer>
            <ConfirmDialog
              open={removing() !== null}
              initialFocus="cancel"
              title={t("email.template.deleteTitle", { name: removing()?.name ?? "" })}
              description={t("email.template.deleteBody")}
              confirmLabel={t("email.template.delete")}
              onCancel={() => setRemoving(null)}
              onConfirm={remove}
            />
            <ConfirmDialog
              open={leaving() !== null}
              tone="default"
              icon={<PencilLine />}
              title={t("email.template.unsavedTitle", { name: draft()?.name.trim() || t("email.template.new") })}
              description={t("email.template.unsavedBody")}
              confirmLabel={t("email.template.save")}
              secondaryLabel={t("email.template.discard")}
              cancelLabel={t("email.template.keepEditing")}
              pending={saving()}
              onSecondary={discardAndLeave}
              onConfirm={saveAndLeave}
              onCancel={() => setLeaving(null)}
            />
          </Dialog.Content>
        </Dialog.Overlay>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function TemplateItems(props: { full: boolean; onDuplicate: () => void; onDelete: () => void }) {
  const { t } = useText();
  return (
    <>
      <DropdownMenu.Item disabled={props.full} onSelectAfterClose={props.onDuplicate}>
        <Copy aria-hidden="true" />
        {t("email.template.duplicate")}
      </DropdownMenu.Item>
      <DropdownMenu.Separator />
      <DropdownMenu.Item class="ui-action-menu-danger" onSelectAfterClose={props.onDelete}>
        <Trash2 aria-hidden="true" />
        {t("email.template.delete")}
      </DropdownMenu.Item>
    </>
  );
}

export function ColorField(props: { value: string; onChange: (color: string) => void }) {
  const { t } = useText();
  const name = useChatColorName();
  const current = (): AvatarColor | null => (isAvatarColor(props.value) ? props.value : null);
  const apply = (value: AvatarColor | null) => props.onChange(value ?? EMAIL_TEMPLATE_DEFAULT_COLOR);
  const popup = createChatColorPopup(current, apply, (picker) =>
    ChatColorPicker({
      get label() {
        return picker.label;
      },
      get value() {
        return picker.value;
      },
      onChange: (value) => {
        picker.onChange(value);
        apply(value);
      },
    }),
  );
  return (
    <Field label={t("email.template.color")}>
      <ColorPickerTrigger label={t("email.template.color")} expanded={popup.open()} onClick={popup.toggle}>
        <ChatColorDot ref={popup.dot} color={popup.shown()} open={popup.open()} />
        <span class="ui-select-value">{name(popup.shown())}</span>
      </ColorPickerTrigger>
      {popup.popup(t("email.template.color"))}
    </Field>
  );
}

export function PictureField(props: {
  label: string;
  removeLabel: string;
  picture: EmailTemplatePicture | null;
  busy: boolean;
  pictureUrl: (id: string) => string | null;
  onPick: (file: File | undefined) => void;
  onRemove: () => void;
}) {
  const { t } = useText();
  let input: HTMLInputElement | undefined;
  const source = () => {
    const picture = props.picture;
    return picture ? props.pictureUrl(picture.id) : null;
  };
  return (
    <div class="email-template-picture-field">
      <span class="ui-label">{props.label}</span>
      <div class="email-template-picture ui-removable-image">
        <Button
          type="button"
          variant="outline"
          class="email-template-picture-trigger"
          aria-label={props.picture ? t("email.template.replacePicture") : t("email.template.addPicture")}
          disabled={props.busy}
          onClick={() => input?.click()}
        >
          <Show
            when={source()}
            fallback={
              <Show when={props.busy} fallback={<Upload aria-hidden="true" />}>
                <Spinner size="sm" />
              </Show>
            }
          >
            {(url) => <img src={url()} alt="" />}
          </Show>
        </Button>
        <Show when={props.picture && !props.busy}>
          <ImageRemoveButton label={props.removeLabel} onClick={props.onRemove} />
        </Show>
      </div>
      <Input
        ref={(element) => {
          input = element;
        }}
        class="sr-only"
        type="file"
        tabindex="-1"
        aria-label={props.label}
        accept={EMAIL_PICTURE_ACCEPT}
        onChange={(event) => {
          props.onPick(event.currentTarget.files?.[0]);
          event.currentTarget.value = "";
        }}
      />
    </div>
  );
}

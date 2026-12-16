import { signatureCardText } from "@openbot/brand/email-designs";
import { EMAIL_TEMPLATE_LIMITS, type EmailSignature, type EmailSignatureCard } from "@openbot/contracts/ipc";
import {
  Button,
  ConfirmDialog,
  Dialog,
  Field,
  IconButton,
  Input,
  PencilLine,
  Plus,
  SlidingTabs,
  SwitchField,
  Textarea,
  X,
} from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import { createSignal, For, Show, untrack } from "solid-js";
import { MoreMenu, SideMenu } from "./EmailParts";
import {
  BLANK_SIGNATURE_CARD,
  cleanSignatureCard,
  SignatureCardFields,
  SignatureCardPreview,
  signatureCardReady,
} from "./EmailSignatureCard";
import { TemplateItems } from "./EmailTemplateEditor";
import { defaultSignatureId, type EmailModel } from "./email-model";

interface SignatureDraft {
  id: string | null;
  name: string;
  text: string;
  card: EmailSignatureCard | null;
  defaultFor: string[];
}

type SignatureKind = "text" | "card";

const BLANK_DRAFT: SignatureDraft = { id: null, name: "", text: "", card: null, defaultFor: [] };

function sameDraft(left: SignatureDraft, right: SignatureDraft): boolean {
  return JSON.stringify(left) === JSON.stringify(right);
}

export function EmailSignatureDialog(props: {
  model: EmailModel;
  chosenId: string | null;
  onClose: () => void;
  onUse: (id: string) => void;
}) {
  const { t } = useText();
  const library = () => props.model.templateLibrary;
  const signatures = () => library().signatures;
  const accounts = () => props.model.data.overview?.accounts ?? [];
  const cardOf = (id: string) => props.model.signatureCards.find((entry) => entry.signatureId === id)?.card ?? null;
  const draftOf = (signature: EmailSignature): SignatureDraft => ({
    id: signature.id,
    name: signature.name,
    text: signature.text,
    card: cardOf(signature.id),
    defaultFor: accounts()
      .filter((account) => defaultSignatureId(library(), account.id) === signature.id)
      .map((account) => account.id),
  });
  const start = untrack(() => {
    const first = signatures().find((entry) => entry.id === props.chosenId) ?? signatures()[0];
    return first ? draftOf(first) : BLANK_DRAFT;
  });
  const [draft, setDraft] = createSignal<SignatureDraft>(start);
  const [baseline, setBaseline] = createSignal<SignatureDraft>(start);
  const [leaving, setLeaving] = createSignal<(() => void) | null>(null);
  const [saving, setSaving] = createSignal(false);
  const [removing, setRemoving] = createSignal<EmailSignature | null>(null);
  let nameField: HTMLInputElement | undefined;

  const changed = () => !sameDraft(draft(), baseline());
  const kind = (): SignatureKind => (draft().card ? "card" : "text");
  const shownCard = () => draft().card ?? BLANK_SIGNATURE_CARD;
  const valid = () => {
    const card = draft().card;
    return draft().name.trim().length > 0 && (card === null || signatureCardReady(card));
  };
  const setKind = (next: string) => {
    const current = draft();
    if (next === "card" && current.card === null) change({ card: structuredClone(BLANK_SIGNATURE_CARD) });
    if (next === "text" && current.card !== null)
      change({
        card: null,
        text: current.text.trim() === "" ? signatureCardText(cleanSignatureCard(current.card)) : current.text,
      });
  };
  const full = () => signatures().length >= EMAIL_TEMPLATE_LIMITS.signatures;
  const change = (patch: Partial<SignatureDraft>) => setDraft((current) => ({ ...current, ...patch }));
  const setDefault = (accountId: string, on: boolean) => {
    const others = draft().defaultFor.filter((id) => id !== accountId);
    const wanted = on ? [...others, accountId] : others;
    change({ defaultFor: accounts().flatMap((account) => (wanted.includes(account.id) ? [account.id] : [])) });
  };
  const open = (next: SignatureDraft) => {
    setDraft(next);
    setBaseline(next);
  };
  const focusName = () =>
    requestAnimationFrame(() => {
      nameField?.focus();
      nameField?.select();
    });
  const startNew = () => {
    open(BLANK_DRAFT);
    focusName();
  };
  const copyName = (name: string) => t("email.template.copyName", { name }).slice(0, EMAIL_TEMPLATE_LIMITS.name);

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

  const applyDefaults = async (id: string, defaultFor: readonly string[]) => {
    for (const account of accounts()) {
      const wanted = defaultFor.includes(account.id);
      if ((defaultSignatureId(library(), account.id) === id) !== wanted)
        await props.model.setDefaultSignature(account.id, wanted ? id : null);
    }
  };
  const persist = async (input: SignatureDraft): Promise<EmailSignature | null> => {
    if (saving()) return null;
    setSaving(true);
    try {
      const card = input.card;
      const saved = card
        ? await props.model.saveSignatureCard({ id: input.id, name: input.name, card })
        : await props.model.saveSignature({ id: input.id, name: input.name, text: input.text });
      if (!saved) return null;
      await applyDefaults(saved.id, input.defaultFor);
      open({ id: saved.id, name: saved.name, text: saved.text, card, defaultFor: [...input.defaultFor] });
      return saved;
    } finally {
      setSaving(false);
    }
  };
  const save = async (): Promise<EmailSignature | null> => {
    const current = draft();
    if (!valid()) return null;
    return persist({
      ...current,
      name: current.name.trim(),
      text: current.text.trim(),
      card: current.card && cleanSignatureCard(current.card),
    });
  };
  const duplicate = (id: string) => {
    const source = signatures().find((entry) => entry.id === id);
    if (source)
      void persist({
        id: null,
        name: copyName(source.name),
        text: source.text,
        card: cardOf(source.id),
        defaultFor: [],
      });
  };
  const use = async () => {
    const current = draft();
    const saved =
      changed() || current.id === null ? await save() : signatures().find((entry) => entry.id === current.id);
    if (!saved) return;
    props.onUse(saved.id);
    props.onClose();
  };
  const saveAndLeave = async () => {
    const next = leaving();
    const saved = await save();
    setLeaving(null);
    if (saved) next?.();
  };
  const remove = () => {
    const target = removing();
    setRemoving(null);
    if (!target) return;
    const shown = draft().id === target.id;
    props.model.removeSignature(target.id);
    if (!shown) return;
    const other = signatures().find((entry) => entry.id !== target.id);
    open(other ? draftOf(other) : BLANK_DRAFT);
  };

  const rowItems = (signature: EmailSignature) => (
    <TemplateItems
      full={full()}
      onDuplicate={() => leave(() => duplicate(signature.id))}
      onDelete={() => setRemoving(signature)}
    />
  );

  return (
    <Dialog.Root
      open
      onOpenChange={(isOpen) => {
        if (!isOpen) leave(props.onClose);
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay class="ui-confirm-dialog-overlay">
          <Dialog.Content
            as="section"
            class={[
              "ui-dialog-content ui-confirm-dialog email-template-dialog email-signature-dialog",
              { "email-signature-dialog-card": kind() === "card" },
            ]}
          >
            <header class="email-template-dialog-header">
              <Dialog.Title as="h2" class="ui-confirm-dialog-title">
                {t("email.signature.dialogTitle")}
              </Dialog.Title>
              <IconButton label={t("common.close")} variant="ghost" onClick={() => leave(props.onClose)}>
                <X aria-hidden="true" />
              </IconButton>
            </header>
            <div class={["email-template-dialog-body", { "email-template-dialog-body-design": kind() === "text" }]}>
              <nav class="email-template-dialog-list" aria-label={t("email.signature.dialogTitle")}>
                <header class="email-side-head">
                  <h3 class="email-side-title">{t("email.signature.mine")}</h3>
                  <IconButton
                    label={t("email.signature.new")}
                    size="icon-xs"
                    variant="ghost"
                    class="email-side-action"
                    disabled={full()}
                    onClick={() => leave(startNew)}
                  >
                    <Plus aria-hidden="true" />
                  </IconButton>
                </header>
                <For each={signatures()}>
                  {(signature) => (
                    <SideMenu
                      label={t("email.side.more", { name: signature.name })}
                      menuClass="email-template-row-menu"
                      menu={rowItems(signature)}
                    >
                      <div class="email-template-dialog-row">
                        <Button
                          variant="ghost"
                          class="email-template-dialog-item"
                          aria-current={draft().id === signature.id ? "true" : undefined}
                          onClick={() => {
                            if (draft().id !== signature.id) leave(() => open(draftOf(signature)));
                          }}
                        >
                          {signature.name}
                        </Button>
                        <span class="email-folder-actions">
                          <MoreMenu
                            label={t("email.side.more", { name: signature.name })}
                            menuClass="email-template-row-menu"
                            menu={rowItems(signature)}
                          />
                        </span>
                      </div>
                    </SideMenu>
                  )}
                </For>
                <Show when={draft().id === null}>
                  <Button variant="ghost" class="email-template-dialog-item" aria-current="true">
                    {draft().name || t("email.signature.new")}
                  </Button>
                </Show>
              </nav>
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
                    value={draft().name}
                    maxlength={EMAIL_TEMPLATE_LIMITS.name}
                    onValueChange={(name) => change({ name })}
                  />
                </Field>
                <Show when={props.model.canUseSignatureCards || kind() === "card"}>
                  <SlidingTabs.Root value={kind()} onChange={setKind}>
                    <SlidingTabs.List aria-label={t("email.signature.kind")}>
                      <SlidingTabs.Trigger value="text">{t("email.signature.kindText")}</SlidingTabs.Trigger>
                      <SlidingTabs.Trigger value="card">{t("email.signature.kindCard")}</SlidingTabs.Trigger>
                    </SlidingTabs.List>
                  </SlidingTabs.Root>
                </Show>
                <Show
                  when={kind() === "card"}
                  fallback={
                    <Field label={t("email.signature.label")}>
                      <Textarea
                        class="email-signature-text"
                        value={draft().text}
                        rows={8}
                        maxlength={EMAIL_TEMPLATE_LIMITS.signature}
                        onValueChange={(text) => change({ text })}
                      />
                    </Field>
                  }
                >
                  <SignatureCardFields model={props.model} card={shownCard()} onChange={(card) => change({ card })} />
                </Show>
                <For each={accounts()}>
                  {(account) => (
                    <SwitchField
                      label={t("email.signature.defaultFor", { address: account.address })}
                      checked={draft().defaultFor.includes(account.id)}
                      onChange={(on: boolean) => setDefault(account.id, on)}
                    />
                  )}
                </For>
              </form>
              <Show when={kind() === "card"}>
                <div class="email-template-dialog-preview">
                  <SignatureCardPreview card={shownCard()} pictureUrl={(id) => props.model.pictureUrl(id)} />
                </div>
              </Show>
            </div>
            <footer class="email-template-dialog-footer">
              <span class="email-grow" />
              <Button variant="secondary" size="sm" disabled={!changed() || !valid() || saving()} onClick={save}>
                {t("email.template.save")}
              </Button>
              <Button size="sm" disabled={!valid() || saving()} onClick={() => void use()}>
                {t("email.template.use")}
              </Button>
            </footer>
            <ConfirmDialog
              open={removing() !== null}
              initialFocus="cancel"
              title={t("email.template.deleteTitle", { name: removing()?.name ?? "" })}
              description={t("email.signature.deleteBody")}
              confirmLabel={t("email.template.delete")}
              onCancel={() => setRemoving(null)}
              onConfirm={remove}
            />
            <ConfirmDialog
              open={leaving() !== null}
              tone="default"
              icon={<PencilLine />}
              title={t("email.template.unsavedTitle", { name: draft().name.trim() || t("email.signature.new") })}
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

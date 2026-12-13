import { type EmailDesignPicture, renderEmailDesign, renderSignatureCardEmail } from "@openbot/brand/email-designs";
import {
  EMAIL_TEMPLATE_DEFAULT_COLOR,
  EMAIL_TEMPLATE_DESIGNS,
  type EmailSignatureCard,
  type EmailTemplate,
  type EmailTemplateDesign,
  type EmailTemplatePicture,
  type EmailTemplateStyle,
} from "@openbot/contracts/ipc";
import {
  buttonVariants,
  ChevronDown,
  ChevronRight,
  DropdownMenu,
  Eye,
  EyeOff,
  FileText,
  PencilLine,
  Settings,
  Signature,
} from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import type { JSX } from "@solidjs/web";
import { createEffect, createSignal, For, Show, untrack } from "solid-js";
import { MenuMark } from "./EmailParts";
import { EMAIL_READER_INPUTS } from "./email-html";
import type { EmailChosenTemplate, EmailModel } from "./email-model";

export const EMAIL_DESIGN_NAMES = {
  banner: "email.template.design.banner",
  card: "email.template.design.card",
  letter: "email.template.design.letter",
  editorial: "email.template.design.editorial",
} as const satisfies Record<EmailTemplateDesign, string>;

const NO_TEMPLATE = "";
const NO_SIGNATURE = "";
const DESIGN_KEY_PREFIX = "design:";

export function designKey(design: EmailTemplateDesign): string {
  return `${DESIGN_KEY_PREFIX}${design}`;
}

export function designStyle(design: EmailTemplateDesign): EmailTemplateStyle {
  return { design, color: EMAIL_TEMPLATE_DEFAULT_COLOR, logo: null, picture: null };
}

export function templateStyle(template: EmailTemplateStyle): EmailTemplateStyle {
  return { design: template.design, color: template.color, logo: template.logo, picture: template.picture };
}

function designOfKey(key: string): EmailTemplateDesign | undefined {
  if (!key.startsWith(DESIGN_KEY_PREFIX)) return undefined;
  const value = key.slice(DESIGN_KEY_PREFIX.length);
  return EMAIL_TEMPLATE_DESIGNS.find((design) => design === value);
}

export interface EmailSignatureChoice {
  chosenId: string | null;
  onPick: (id: string | null) => void;
  onManage: () => void;
}

export interface EmailPreviewChoice {
  shown: boolean;
  onToggle: () => void;
}

export function EmailTemplateMenu(props: {
  model: EmailModel;
  chosen: EmailChosenTemplate | null;
  signature?: EmailSignatureChoice | undefined;
  preview?: EmailPreviewChoice | undefined;
  disabled?: boolean;
  onPick: (choice: EmailChosenTemplate | null, template: EmailTemplate | null) => void;
  onManage: () => void;
}) {
  const { t } = useText();
  const templates = () => props.model.templateLibrary.templates;
  const signatures = () => props.model.templateLibrary.signatures;
  const chosenName = () => {
    const chosen = props.chosen;
    if (!chosen) return null;
    const design = designOfKey(chosen.key);
    if (design) return t(EMAIL_DESIGN_NAMES[design]);
    return templates().find((entry) => entry.id === chosen.key)?.name ?? t(EMAIL_DESIGN_NAMES[chosen.style.design]);
  };
  const signatureName = () => {
    const id = props.signature?.chosenId ?? null;
    return signatures().find((entry) => entry.id === id)?.name ?? null;
  };
  const triggerClass = () =>
    `${buttonVariants({ variant: props.chosen || signatureName() ? "secondary" : "ghost", size: "sm" })} email-choice-trigger`;
  const triggerLabel = () =>
    t("email.template.trigger", {
      template: chosenName() ?? t("email.template.none"),
      signature: signatureName() ?? t("email.signature.none"),
    });
  const previewLabel = (preview: EmailPreviewChoice) =>
    t(preview.shown ? "email.template.hidePreview" : "email.template.showPreview");
  const pick = (value: string) => {
    if (value === NO_TEMPLATE) {
      props.onPick(null, null);
      return;
    }
    const design = designOfKey(value);
    if (design) {
      props.onPick({ key: value, style: designStyle(design) }, null);
      return;
    }
    const template = templates().find((entry) => entry.id === value);
    if (template) props.onPick({ key: template.id, style: templateStyle(template) }, template);
  };
  return (
    <DropdownMenu.Root placement="top-start" gutter={4}>
      <DropdownMenu.Trigger class={triggerClass()} disabled={props.disabled === true} aria-label={triggerLabel()}>
        <FileText aria-hidden="true" />
        <span class="email-choice-name">{chosenName() ?? t("email.template.menu")}</span>
        <Show when={signatureName()}>
          {(name) => (
            <span class="email-choice-signature">
              <Signature aria-hidden="true" />
              <span class="email-choice-name">{name()}</span>
            </span>
          )}
        </Show>
        <ChevronDown aria-hidden="true" />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content class="email-choice-menu" aria-label={t("email.template.menu")}>
          <DropdownMenu.Sub overlap gutter={4}>
            <DropdownMenu.SubTrigger>
              <FileText aria-hidden="true" />
              <span>{t("email.template.menu")}</span>
              <Show when={chosenName()}>
                {(name) => <span class="ui-menu-trailing email-choice-value">{name()}</span>}
              </Show>
              <ChevronRight class="email-sub-chevron size-4" aria-hidden="true" />
            </DropdownMenu.SubTrigger>
            <DropdownMenu.Portal>
              <DropdownMenu.SubContent class="ui-action-menu email-choice-list" aria-label={t("email.template.menu")}>
                <DropdownMenu.RadioGroup value={props.chosen?.key ?? NO_TEMPLATE} onChange={pick}>
                  <DropdownMenu.RadioItem value={NO_TEMPLATE} closeOnSelect>
                    <MenuMark on={props.chosen === null} />
                    <span>{t("email.template.none")}</span>
                  </DropdownMenu.RadioItem>
                  <Show when={templates().length > 0}>
                    <DropdownMenu.Separator />
                    <div class="ui-menu-label" aria-hidden="true">
                      {t("email.template.mine")}
                    </div>
                    <For each={templates()}>
                      {(template) => (
                        <DropdownMenu.RadioItem value={template.id} textValue={template.name} closeOnSelect>
                          <MenuMark on={props.chosen?.key === template.id} />
                          <span title={template.name}>{template.name}</span>
                        </DropdownMenu.RadioItem>
                      )}
                    </For>
                  </Show>
                  <DropdownMenu.Separator />
                  <div class="ui-menu-label" aria-hidden="true">
                    {t("email.template.designs")}
                  </div>
                  <For each={EMAIL_TEMPLATE_DESIGNS}>
                    {(design) => (
                      <DropdownMenu.RadioItem value={designKey(design)} closeOnSelect>
                        <MenuMark on={props.chosen?.key === designKey(design)} />
                        <span>{t(EMAIL_DESIGN_NAMES[design])}</span>
                      </DropdownMenu.RadioItem>
                    )}
                  </For>
                </DropdownMenu.RadioGroup>
              </DropdownMenu.SubContent>
            </DropdownMenu.Portal>
          </DropdownMenu.Sub>
          <Show when={props.signature}>
            {(choice) => (
              <DropdownMenu.Sub overlap gutter={4}>
                <DropdownMenu.SubTrigger>
                  <Signature aria-hidden="true" />
                  <span>{t("email.signature.menu")}</span>
                  <Show when={signatureName()}>
                    {(name) => <span class="ui-menu-trailing email-choice-value">{name()}</span>}
                  </Show>
                  <ChevronRight class="email-sub-chevron size-4" aria-hidden="true" />
                </DropdownMenu.SubTrigger>
                <DropdownMenu.Portal>
                  <DropdownMenu.SubContent
                    class="ui-action-menu email-choice-list"
                    aria-label={t("email.signature.menu")}
                  >
                    <DropdownMenu.RadioGroup
                      value={signatureName() === null ? NO_SIGNATURE : (choice().chosenId ?? NO_SIGNATURE)}
                      onChange={(value: string) => choice().onPick(value === NO_SIGNATURE ? null : value)}
                    >
                      <DropdownMenu.RadioItem value={NO_SIGNATURE} closeOnSelect>
                        <MenuMark on={signatureName() === null} />
                        <span>{t("email.signature.none")}</span>
                      </DropdownMenu.RadioItem>
                      <Show when={signatures().length > 0}>
                        <DropdownMenu.Separator />
                        <div class="ui-menu-label" aria-hidden="true">
                          {t("email.signature.mine")}
                        </div>
                        <For each={signatures()}>
                          {(signature) => (
                            <DropdownMenu.RadioItem value={signature.id} textValue={signature.name} closeOnSelect>
                              <MenuMark on={choice().chosenId === signature.id} />
                              <span title={signature.name}>{signature.name}</span>
                            </DropdownMenu.RadioItem>
                          )}
                        </For>
                      </Show>
                    </DropdownMenu.RadioGroup>
                  </DropdownMenu.SubContent>
                </DropdownMenu.Portal>
              </DropdownMenu.Sub>
            )}
          </Show>
          <Show when={props.preview}>
            {(preview) => (
              <DropdownMenu.Item onSelect={() => preview().onToggle()}>
                <Show when={preview().shown} fallback={<Eye aria-hidden="true" />}>
                  <EyeOff aria-hidden="true" />
                </Show>
                <span>{previewLabel(preview())}</span>
              </DropdownMenu.Item>
            )}
          </Show>
          <DropdownMenu.Separator />
          <DropdownMenu.Item onSelect={props.onManage}>
            <Settings aria-hidden="true" />
            <span>{t("email.template.manage")}</span>
          </DropdownMenu.Item>
          <Show when={props.signature}>
            {(choice) => (
              <DropdownMenu.Item onSelect={() => choice().onManage()}>
                <PencilLine aria-hidden="true" />
                <span>{t("email.signature.manage")}</span>
              </DropdownMenu.Item>
            )}
          </Show>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

function contentHeight(document: Document | null): number | null {
  if (!document) return null;
  return Math.ceil(document.documentElement.getBoundingClientRect().height);
}

export function designPicture(
  picture: EmailTemplatePicture | null,
  pictureUrl: (id: string) => string | null,
): EmailDesignPicture | null {
  if (!picture) return null;
  const src = pictureUrl(picture.id);
  return src === null ? null : { src, width: picture.width, height: picture.height };
}

export function EmailTemplatePreview(props: {
  style: EmailTemplateStyle;
  subject: string;
  text: string;
  pictureUrl: (id: string) => string | null;
  card?: EmailSignatureCard | null;
  class?: string;
  onReaderInput?: (() => void) | undefined;
}): JSX.Element {
  const card = () => {
    const chosen = props.card;
    return chosen ? { ...chosen, logo: designPicture(chosen.logo, props.pictureUrl) } : null;
  };
  const html = () =>
    renderEmailDesign({
      design: props.style.design,
      color: props.style.color,
      subject: props.subject,
      text: props.text,
      logo: designPicture(props.style.logo, props.pictureUrl),
      picture: designPicture(props.style.picture, props.pictureUrl),
      card: card(),
    }).html;
  return <EmailHtmlPreview html={html()} class={props.class} onReaderInput={props.onReaderInput} />;
}

export function EmailCardPreview(props: {
  subject: string;
  text: string;
  card: EmailSignatureCard;
  pictureUrl: (id: string) => string | null;
}): JSX.Element {
  const html = () =>
    renderSignatureCardEmail({
      subject: props.subject,
      text: props.text,
      card: { ...props.card, logo: designPicture(props.card.logo, props.pictureUrl) },
    });
  return <EmailHtmlPreview html={html()} />;
}

export function EmailHtmlPreview(props: {
  html: string;
  class?: string | undefined;
  onReaderInput?: (() => void) | undefined;
}): JSX.Element {
  const { t } = useText();
  const [height, setHeight] = createSignal<number | null>(null);
  let frame: HTMLIFrameElement | undefined;
  let loaded = false;
  const show = (html: string) => {
    const document = frame?.contentDocument;
    if (!loaded || !document) return;
    replaceDocument(document, html);
    setHeight(contentHeight(document));
  };
  createEffect(
    () => props.html,
    (next) => {
      const pending = requestAnimationFrame(() => show(next));
      return () => cancelAnimationFrame(pending);
    },
  );
  const frameStyle = () => {
    const measured = height();
    return measured === null ? undefined : `--email-template-preview-height: ${measured}px`;
  };
  return (
    <iframe
      ref={(element) => {
        frame = element;
      }}
      class={["email-template-preview", props.class]}
      title={t("email.template.preview")}
      sandbox="allow-same-origin"
      referrerpolicy="no-referrer"
      tabindex="-1"
      scrolling="no"
      srcdoc={untrack(() => props.html)}
      style={frameStyle()}
      onLoad={(event) => {
        const document = event.currentTarget.contentDocument;
        loaded = true;
        document?.addEventListener("load", () => setHeight(contentHeight(document)), true);
        for (const type of EMAIL_READER_INPUTS) {
          document?.addEventListener(type, () => props.onReaderInput?.(), { passive: true });
        }
        show(props.html);
      }}
    />
  );
}

function isElement(node: Node): node is Element {
  return node.nodeType === Node.ELEMENT_NODE;
}

function syncAttributes(current: Element, next: Element): void {
  for (const name of current.getAttributeNames()) {
    if (!next.hasAttribute(name)) current.removeAttribute(name);
  }
  for (const name of next.getAttributeNames()) {
    const value = next.getAttribute(name) ?? "";
    if (current.getAttribute(name) !== value) current.setAttribute(name, value);
  }
}

function syncChildren(document: Document, current: Node, next: Node): void {
  const have = [...current.childNodes];
  const want = [...next.childNodes];
  want.forEach((node, index) => {
    const old = have[index];
    if (!old) {
      current.appendChild(document.importNode(node, true));
      return;
    }
    if (old.isEqualNode(node)) return;
    if (old.nodeType === Node.TEXT_NODE && node.nodeType === Node.TEXT_NODE) {
      old.nodeValue = node.nodeValue;
      return;
    }
    if (isElement(old) && isElement(node) && old.tagName === node.tagName) {
      syncAttributes(old, node);
      syncChildren(document, old, node);
      return;
    }
    old.replaceWith(document.importNode(node, true));
  });
  for (const extra of have.slice(want.length)) extra.remove();
}

function replaceDocument(document: Document, html: string): void {
  const next = new DOMParser().parseFromString(html, "text/html");
  syncAttributes(document.documentElement, next.documentElement);
  syncChildren(document, document.documentElement, next.documentElement);
}

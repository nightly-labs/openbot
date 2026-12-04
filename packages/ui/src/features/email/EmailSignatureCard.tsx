import { renderSignatureCardEmail, signatureCardText } from "@openbot/brand/email-designs";
import {
  EMAIL_SIGNATURE_CARD_LIMITS,
  EMAIL_TEMPLATE_DEFAULT_COLOR,
  EMAIL_TEMPLATE_LIMITS,
  type EmailSignatureCard,
  type EmailSignatureLink,
  isEmailSignatureLinkUrl,
} from "@openbot/contracts/ipc";
import { Button, Field, IconButton, Input, Plus, Textarea, X } from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import { createSignal, For } from "solid-js";
import { ColorField, PictureField } from "./EmailTemplateEditor";
import { designPicture, EmailHtmlPreview } from "./EmailTemplateMenu";
import type { EmailModel } from "./email-model";
import { prepareEmailPicture } from "./email-picture-upload";

const LOGO_SIDE = 600;
const URL_SCHEME = /^(?:(?:mailto|tel):|[a-z][a-z0-9+.-]*:\/\/)/iu;
const EMAIL_ADDRESS = /^[^\s@]+@[^\s@]+$/u;
const PHONE_NUMBER = /^\+?\(?[0-9][0-9 ().-]*$/u;

export const BLANK_SIGNATURE_CARD: EmailSignatureCard = {
  color: EMAIL_TEMPLATE_DEFAULT_COLOR,
  logo: null,
  fullName: "",
  jobTitle: "",
  lines: [],
  links: [],
};

export function signatureLinkUrl(raw: string): string {
  const value = raw.trim();
  if (value === "" || URL_SCHEME.test(value)) return value;
  if (EMAIL_ADDRESS.test(value)) return `mailto:${value}`;
  if (PHONE_NUMBER.test(value)) return `tel:${value}`;
  return `https://${value}`;
}

function blankLink(link: EmailSignatureLink): boolean {
  return link.label.trim() === "" && link.url.trim() === "";
}

function linkUrlRefused(link: EmailSignatureLink): boolean {
  return !blankLink(link) && !isEmailSignatureLinkUrl(signatureLinkUrl(link.url));
}

function linkLabelMissing(link: EmailSignatureLink): boolean {
  return link.label.trim() === "" && link.url.trim() !== "";
}

export function cleanSignatureCard(card: EmailSignatureCard): EmailSignatureCard {
  return {
    color: card.color,
    logo: card.logo,
    fullName: card.fullName.trim(),
    jobTitle: card.jobTitle.trim(),
    lines: card.lines.map((line) => line.trim()).filter((line) => line !== ""),
    links: card.links
      .filter((link) => !blankLink(link))
      .map((link) => ({ label: link.label.trim(), url: signatureLinkUrl(link.url) })),
  };
}

export function signatureCardReady(card: EmailSignatureCard): boolean {
  return (
    card.fullName.trim() !== "" &&
    card.links.every((link) => !linkUrlRefused(link) && !linkLabelMissing(link)) &&
    signatureCardText(cleanSignatureCard(card)).length <= EMAIL_TEMPLATE_LIMITS.signature
  );
}

export function SignatureCardFields(props: {
  model: EmailModel;
  card: EmailSignatureCard;
  onChange: (card: EmailSignatureCard) => void;
}) {
  const { t } = useText();
  const [uploading, setUploading] = createSignal(false);
  const change = (patch: Partial<EmailSignatureCard>) => props.onChange({ ...props.card, ...patch });
  const changeLink = (index: number, patch: Partial<EmailSignatureLink>) =>
    change({ links: props.card.links.map((link, at) => (at === index ? { ...link, ...patch } : link)) });
  const upload = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    try {
      const prepared = await prepareEmailPicture(file, LOGO_SIDE, true);
      if (!prepared) return;
      const logo = await props.model.addPicture(prepared.type, prepared.data);
      if (logo) change({ logo });
    } finally {
      setUploading(false);
    }
  };
  const field = EMAIL_SIGNATURE_CARD_LIMITS.field;
  return (
    <>
      <div class="email-template-dialog-pictures">
        <PictureField
          label={t("email.template.logo")}
          removeLabel={t("email.template.removeLogo")}
          picture={props.card.logo}
          busy={uploading()}
          pictureUrl={(id) => props.model.pictureUrl(id)}
          onPick={(file) => void upload(file)}
          onRemove={() => change({ logo: null })}
        />
      </div>
      <Field label={t("email.signature.fullName")}>
        <Input value={props.card.fullName} maxlength={field} onValueChange={(fullName) => change({ fullName })} />
      </Field>
      <Field label={t("email.signature.jobTitle")}>
        <Input value={props.card.jobTitle} maxlength={field} onValueChange={(jobTitle) => change({ jobTitle })} />
      </Field>
      <Field label={t("email.signature.details")}>
        <Textarea
          class="email-signature-text"
          value={props.card.lines.join("\n")}
          rows={3}
          onValueChange={(text) =>
            change({
              lines: text
                .split("\n")
                .slice(0, EMAIL_SIGNATURE_CARD_LIMITS.lines)
                .map((line) => line.slice(0, field)),
            })
          }
        />
      </Field>
      <fieldset class="email-signature-links">
        <legend class="ui-label">{t("email.signature.links")}</legend>
        <For each={props.card.links} keyed={false}>
          {(link, index) => {
            const labelError = () => (linkLabelMissing(link()) ? t("email.signature.linkLabelMissing") : undefined);
            const urlError = () => (linkUrlRefused(link()) ? t("email.signature.linkUrlRefused") : undefined);
            return (
              <div class="email-signature-link">
                <div class="email-signature-link-fields">
                  <Field label={t("email.signature.linkLabel")} error={labelError()}>
                    <Input
                      value={link().label}
                      maxlength={field}
                      onValueChange={(label) => changeLink(index, { label })}
                    />
                  </Field>
                  <Field label={t("email.signature.linkUrl")} error={urlError()}>
                    <Input
                      value={link().url}
                      maxlength={EMAIL_SIGNATURE_CARD_LIMITS.url}
                      onValueChange={(url) => changeLink(index, { url })}
                    />
                  </Field>
                </div>
                <IconButton
                  label={t("email.signature.removeLink")}
                  size="icon-xs"
                  variant="ghost"
                  onClick={() => change({ links: props.card.links.filter((_, at) => at !== index) })}
                >
                  <X aria-hidden="true" />
                </IconButton>
              </div>
            );
          }}
        </For>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          class="email-signature-add-link"
          disabled={props.card.links.length >= EMAIL_SIGNATURE_CARD_LIMITS.links}
          onClick={() => change({ links: [...props.card.links, { label: "", url: "" }] })}
        >
          <Plus aria-hidden="true" />
          {t("email.signature.addLink")}
        </Button>
      </fieldset>
      <ColorField value={props.card.color} onChange={(color) => change({ color })} />
    </>
  );
}

export function SignatureCardPreview(props: {
  card: EmailSignatureCard;
  pictureUrl: (id: string) => string | null;
  class?: string;
}) {
  const html = () => {
    const card = cleanSignatureCard(props.card);
    return renderSignatureCardEmail({
      subject: "",
      text: "",
      card: {
        ...card,
        links: card.links.filter((link) => isEmailSignatureLinkUrl(link.url)),
        logo: designPicture(card.logo, props.pictureUrl),
      },
    });
  };
  return <EmailHtmlPreview html={html()} class={props.class} />;
}

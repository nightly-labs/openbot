import type { EmailMessage, EmailMessageRef } from "@openbot/contracts/ipc";
import { Button, Image } from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import { createEffect, createMemo, createSignal, onCleanup, Show } from "solid-js";
import {
  cleanEmailHtml,
  EMAIL_CID_ATTRIBUTE,
  EMAIL_READER_INPUTS,
  type EmailMailtoLink,
  emailContentIdKey,
  emailHtmlDocument,
  emailMailtoLink,
} from "./email-html";

export interface EmailHtmlHost {
  pictureUrl(ref: EmailMessageRef, part: string): string | null;
  openUrl(url: string): void;
  writeTo(link: EmailMailtoLink): void;
}

const WEB_LINK = /^https?:/iu;

export function EmailHtmlBody(props: {
  message: EmailMessage;
  html: string;
  host: EmailHtmlHost;
  onReaderInput: () => void;
}) {
  const { t } = useText();
  const [showRemote, setShowRemote] = createSignal(false);
  const [frameDocument, setFrameDocument] = createSignal<Document | null>(null);
  const [height, setHeight] = createSignal<number | null>(null);
  const content = createMemo(() => cleanEmailHtml(props.html, showRemote()));
  const inlineParts = createMemo(
    () => new Map((props.message.inline ?? []).map((part) => [emailContentIdKey(part.contentId), part.part])),
  );
  let frame: HTMLIFrameElement | undefined;
  const measure = () => {
    const root = frame?.contentDocument?.documentElement;
    if (root) setHeight(Math.ceil(root.getBoundingClientRect().height));
  };
  const observer = new ResizeObserver(measure);
  onCleanup(() => observer.disconnect());

  createEffect(
    () => {
      const page = frameDocument();
      if (!page) return [];
      const parts = inlineParts();
      return [...page.querySelectorAll(`img[${EMAIL_CID_ATTRIBUTE}]`)].map((image) => {
        const part = parts.get(image.getAttribute(EMAIL_CID_ATTRIBUTE) ?? "");
        return { image, url: part ? props.host.pictureUrl(props.message.ref, part) : null };
      });
    },
    (pictures) => {
      for (const { image, url } of pictures)
        if (url && image.getAttribute("src") !== url) image.setAttribute("src", url);
    },
  );

  const follow = (view: Window & typeof globalThis) => (event: MouseEvent) => {
    if (!(event.target instanceof view.Element)) return;
    const link = event.target.closest("a[href], area[href]");
    if (!link) return;
    event.preventDefault();
    if (event.type === "auxclick" && event.button !== 1) return;
    const href = link.getAttribute("href") ?? "";
    const mail = emailMailtoLink(href);
    if (mail) props.host.writeTo(mail);
    else if (WEB_LINK.test(href.trim())) props.host.openUrl(href.trim());
  };

  const loaded = (target: HTMLIFrameElement) => {
    const page = target.contentDocument;
    const view = page?.defaultView;
    if (!page || !view) return;
    const open = follow(view);
    page.addEventListener("click", open);
    page.addEventListener("auxclick", open);
    for (const type of EMAIL_READER_INPUTS) page.addEventListener(type, () => props.onReaderInput(), { passive: true });
    page.addEventListener("load", measure, true);
    page.addEventListener("error", measure, true);
    setFrameDocument(page);
    measure();
  };

  const frameStyle = () => {
    const measured = height();
    return measured === null ? undefined : `--email-html-height: ${measured}px`;
  };

  return (
    <div class="email-html">
      <Show when={content().remote && !showRemote()}>
        <Button type="button" variant="ghost" size="sm" class="email-html-pictures" onClick={() => setShowRemote(true)}>
          <Image aria-hidden="true" />
          {t("email.thread.showPictures")}
        </Button>
      </Show>
      <iframe
        ref={(element) => {
          frame = element;
          observer.observe(element);
        }}
        class="email-html-frame"
        title={t("email.thread.content")}
        sandbox="allow-same-origin"
        referrerpolicy="no-referrer"
        srcdoc={emailHtmlDocument(content(), showRemote())}
        style={frameStyle()}
        onLoad={(event) => loaded(event.currentTarget)}
      />
    </div>
  );
}

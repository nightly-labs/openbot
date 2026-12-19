import { chatChartFenceType, chatChartHeading, parseChatChart } from "@openbot/contracts/chat-chart";
import { chatHtmlPreviewDocument, mermaidMayLoadRemoteContent } from "@openbot/contracts/chat-preview";
import { Button, Dialog, Maximize2, SlidingTabs } from "@openbot/ui";
import { prefersReducedMotion } from "@openbot/ui/utils";
import { Dynamic, type JSX } from "@solidjs/web";
import { createEffect, createMemo, createSignal, Errored, Match, onSettled, Show, Switch } from "solid-js";
import { ScrollEdges } from "../../components/ScrollEdges";
import { documentColorScheme } from "../../document-color-scheme";
import { useText } from "../../text";
import { CodeBlock, type MessageCodeBlock } from "./CodeBlock";
import { CloseIcon } from "./ConversationIcons";
import { type CodePreviewKind, useChatChartView } from "./chat-chart-view";
import { createSmoothHeightResize } from "./createSmoothHeightResize";
import { DiagramCanvas } from "./DiagramCanvas";
import { BACKDROP_IN, BACKDROP_OUT, IMAGE_FADE_IN, ZOOM_IN, ZOOM_OUT, ZOOM_OUT_DURATION } from "./lightbox-motion";
import { type MermaidDiagram, mermaidDiagram } from "./mermaid-diagram";
import { safeBrowserUrl } from "./RichMessageText";

type DiagramState = { status: "drawing" } | MermaidDiagram;
type PreviewView = "preview" | "code";

export function CodePreview(props: {
  block: MessageCodeBlock;
  document?: boolean | undefined;
  kind: CodePreviewKind;
  streaming?: boolean;
  onOpenLink: (url: string) => void;
  remoteContent?: boolean | undefined;
}) {
  const { t } = useText();
  const chartView = useChatChartView();
  const chart = createMemo(() =>
    props.kind === "chart" && !props.streaming ? parseChatChart(props.block.code, props.block.language) : null,
  );
  const chartUndrawn = () => props.kind === "chart" && !props.streaming && chart() === null;
  const chartFailed = () => chartUndrawn() && chatChartFenceType(props.block.language) === undefined;
  const [remoteAllowed, setRemoteAllowed] = createSignal(false);
  const remoteBlocked = () =>
    props.kind === "mermaid" &&
    props.remoteContent !== true &&
    !remoteAllowed() &&
    mermaidMayLoadRemoteContent(props.block.code);
  const [view, setView] = createSignal<PreviewView>("preview");
  const [expanded, setExpanded] = createSignal(false);
  const [diagram, setDiagram] = createSignal<DiagramState>({ status: "drawing" });
  const [diagramAttempt, setDiagramAttempt] = createSignal(0);
  let diagramRun = 0;
  let card: HTMLElement | undefined;
  let expandButton: HTMLButtonElement | undefined;
  let resize: HTMLDivElement | undefined;
  let views: HTMLDivElement | undefined;

  createEffect(
    () => {
      diagramAttempt();
      return props.kind === "mermaid" && !props.streaming && !remoteBlocked()
        ? { source: props.block.code, scheme: documentColorScheme() }
        : null;
    },
    (drawn) => {
      const run = ++diagramRun;
      if (drawn === null) return;
      setDiagram({ status: "drawing" });
      void mermaidDiagram(drawn.source, drawn.scheme).then((result) => {
        if (run === diagramRun) setDiagram(result);
      });
    },
  );
  onSettled(() => () => {
    diagramRun += 1;
  });
  createSmoothHeightResize({ container: () => resize, content: () => views });

  const diagramFailure = () => {
    const state = diagram();
    return props.kind === "mermaid" &&
      !props.streaming &&
      (state.status === "invalid" || state.status === "unavailable")
      ? state
      : undefined;
  };
  const invalidDiagramMessage = () => {
    const failure = diagramFailure();
    return failure?.status === "invalid" ? failure.message : "";
  };
  const previewable = () => !props.streaming && !diagramFailure() && !chartUndrawn();
  const chartHeading = createMemo(() => {
    const spec = chart();
    return spec ? chatChartHeading(spec, t("chat.preview.chartTitle")) : "";
  });
  const title = () => {
    if (props.kind === "html") return t("chat.preview.htmlTitle");
    if (props.kind === "chart") return chartHeading() || t("chat.preview.chartTitle");
    return t("chat.preview.mermaidTitle");
  };
  const content = (fill: boolean) => (
    <Switch>
      <Match when={props.kind === "chart" && chartView}>
        {(view) => (
          <Show when={chart()}>
            {(spec) => (
              <Errored
                fallback={
                  <p class="message-preview-status" role="status">
                    {t("chat.preview.chartInvalid")}
                  </p>
                }
              >
                <Dynamic component={view()} spec={spec()} title={title()} />
              </Errored>
            )}
          </Show>
        )}
      </Match>
      <Match when={props.kind === "html"}>
        <HtmlPreviewFrame html={props.block.code} title={title()} fill={fill} onOpenLink={props.onOpenLink} />
      </Match>
      <Match when={remoteBlocked()}>
        <div class="message-preview-remote">
          <p class="message-preview-status">{t("chat.remoteContent.diagramNotDrawn")}</p>
          <Button variant="outline" size="sm" type="button" onClick={() => setRemoteAllowed(true)}>
            {t("chat.remoteContent.loadDiagram")}
          </Button>
        </div>
      </Match>
      <Match when={diagram().status === "drawing"}>
        <p class="message-preview-status" role="status">
          {t("chat.preview.drawing")}
        </p>
      </Match>
      <Match when={diagramUrl(diagram())}>
        {(url) =>
          fill ? (
            <DiagramCanvas url={url()} title={title()} />
          ) : (
            <img class="message-preview-diagram" src={url()} alt={title()} />
          )
        }
      </Match>
    </Switch>
  );
  const previewViews = (code: JSX.Element) => (
    <div class="message-preview-resize" ref={(element) => (resize = element)}>
      <SlidingTabs.ContentSlot class="message-preview-views" ref={(element) => (views = element)}>
        <SlidingTabs.Panel value="preview" class="ui-sliding-tabs-content message-preview-view">
          <Show
            when={props.kind === "mermaid"}
            fallback={
              <div class="message-preview-body" data-preview-kind={props.kind}>
                {content(false)}
              </div>
            }
          >
            <ScrollEdges
              axis="y"
              label={title()}
              class="message-preview-diagram-scroll"
              viewClass="message-preview-body message-preview-diagram-view"
            >
              {content(false)}
            </ScrollEdges>
          </Show>
        </SlidingTabs.Panel>
        <SlidingTabs.Panel value="code" class="ui-sliding-tabs-content message-preview-view">
          {code}
        </SlidingTabs.Panel>
      </SlidingTabs.ContentSlot>
    </div>
  );

  const failedDiagram = (code: JSX.Element) => (
    <>
      <div class="message-preview-failure" role="status">
        <Show
          when={diagramFailure()?.status === "unavailable"}
          fallback={
            <>
              <span>{props.kind === "chart" ? t("chat.preview.chartInvalid") : t("chat.preview.diagramInvalid")}</span>
              <Show when={invalidDiagramMessage()}>
                {(message) => (
                  <pre class="message-preview-failure-detail" dir="ltr">
                    {message()}
                  </pre>
                )}
              </Show>
            </>
          }
        >
          <span>{t("chat.preview.diagramUnavailable")}</span>
          <Button type="button" variant="ghost" size="xs" onClick={() => setDiagramAttempt((attempt) => attempt + 1)}>
            {t("common.retry")}
          </Button>
        </Show>
      </div>
      {code}
    </>
  );

  return (
    <SlidingTabs.Root
      ref={card}
      class="message-preview"
      data-preview-kind={props.kind}
      value={view()}
      onChange={(value: string) => setView(value === "code" ? "code" : "preview")}
    >
      <CodeBlock
        block={props.block}
        document={props.document}
        streaming={props.streaming}
        canWrap={!previewable() || view() === "code"}
        previewTitle={view() === "preview" ? chartHeading() : undefined}
        actions={
          <Show when={previewable()}>
            <SlidingTabs.List class="message-preview-switch" aria-label={t("chat.preview.switchLabel")}>
              <SlidingTabs.Trigger value="preview">{t("chat.preview.preview")}</SlidingTabs.Trigger>
              <SlidingTabs.Trigger value="code">{t("chat.preview.code")}</SlidingTabs.Trigger>
            </SlidingTabs.List>
          </Show>
        }
        trailingActions={
          <Show when={previewable()}>
            <Button
              ref={expandButton}
              type="button"
              variant="ghost"
              size="xs"
              class="message-code-copy message-preview-expand"
              data-cuelume-open=""
              onClick={() => setExpanded(true)}
            >
              <Maximize2 aria-hidden="true" />
              <span>{t("chat.preview.expandLabel")}</span>
            </Button>
          </Show>
        }
        body={previewable() ? previewViews : diagramFailure() || chartFailed() ? failedDiagram : undefined}
      />
      <Show when={expanded() && previewable()}>
        <PreviewDialog
          title={title()}
          kind={props.kind}
          origin={() => card}
          onClosed={() => {
            setExpanded(false);
            if (expandButton?.isConnected) expandButton.focus({ preventScroll: true });
          }}
        >
          {content(true)}
        </PreviewDialog>
      </Show>
    </SlidingTabs.Root>
  );
}

function diagramUrl(state: DiagramState): string | undefined {
  return state.status === "ready" ? state.url : undefined;
}

const CONTENT_FADE_IN: KeyframeAnimationOptions = { ...IMAGE_FADE_IN, delay: 90, fill: "backwards" };
const CONTENT_FADE_OUT: KeyframeAnimationOptions = { duration: 120, easing: "linear", fill: "forwards" };

function PreviewDialog(props: {
  title: string;
  kind: CodePreviewKind;
  origin: () => HTMLElement | undefined;
  onClosed: () => void;
  children: JSX.Element;
}) {
  const { t } = useText();
  let backdrop: HTMLElement | undefined;
  let surface: HTMLElement | undefined;
  let body: HTMLDivElement | undefined;
  let frame: number | undefined;
  let closing = false;
  const animations: Animation[] = [];

  const cancelAnimations = () => {
    for (const animation of animations) animation.cancel();
    animations.length = 0;
  };

  const originTransform = (): string | undefined => {
    const origin = props.origin();
    if (!surface || !origin?.isConnected || prefersReducedMotion()) return undefined;
    const from = origin.getBoundingClientRect();
    const to = surface.getBoundingClientRect();
    if (!from.width || !from.height || !to.width || !to.height) return undefined;
    const x = from.left - to.left;
    const y = from.top - to.top;
    return `translate(${x}px, ${y}px) scale(${from.width / to.width}, ${from.height / to.height})`;
  };

  const open = () => {
    frame = undefined;
    if (closing) return;
    if (!surface?.isConnected || !backdrop) {
      frame = requestAnimationFrame(open);
      return;
    }
    const from = originTransform();
    surface.dataset.shown = "";
    animations.push(backdrop.animate([{ opacity: 0 }, { opacity: 1 }], BACKDROP_IN));
    if (from) {
      animations.push(surface.animate([{ transform: from }, { transform: "none" }], ZOOM_IN));
      if (body) animations.push(body.animate([{ opacity: 0 }, { opacity: 1 }], CONTENT_FADE_IN));
    } else {
      animations.push(surface.animate([{ opacity: 0 }, { opacity: 1 }], IMAGE_FADE_IN));
    }
  };

  const close = () => {
    if (closing) return;
    closing = true;
    if (!surface?.isConnected || !backdrop || animations.length === 0) {
      props.onClosed();
      return;
    }
    const { transform, opacity } = getComputedStyle(surface);
    const backdropOpacity = getComputedStyle(backdrop).opacity;
    const bodyOpacity = body && getComputedStyle(body).opacity;
    cancelAnimations();
    const to = originTransform();
    animations.push(backdrop.animate([{ opacity: backdropOpacity }, { opacity: 0 }], BACKDROP_OUT));
    if (to) {
      animations.push(
        surface.animate([{ transform }, { transform: to }], ZOOM_OUT),
        surface.animate([{ opacity }, { opacity, offset: 0.6 }, { opacity: 0 }], {
          duration: ZOOM_OUT_DURATION,
          fill: "forwards",
        }),
      );
    } else {
      animations.push(
        surface.animate(
          [
            { transform, opacity },
            { transform, opacity: 0 },
          ],
          CONTENT_FADE_OUT,
        ),
      );
    }
    if (body && bodyOpacity)
      animations.push(body.animate([{ opacity: bodyOpacity }, { opacity: 0 }], CONTENT_FADE_OUT));
    void Promise.allSettled(animations.map((animation) => animation.finished)).then(() => {
      if (surface?.isConnected) props.onClosed();
    });
  };

  onSettled(() => {
    open();
    return () => {
      if (frame !== undefined) cancelAnimationFrame(frame);
      cancelAnimations();
    };
  });

  return (
    <Dialog.Root open onOpenChange={(isOpen) => !isOpen && close()}>
      <Dialog.Portal>
        <Dialog.Overlay ref={backdrop} class="message-preview-backdrop">
          <Dialog.Content ref={surface} class="message-preview-dialog" as="section">
            <header class="message-preview-dialog-header">
              <Dialog.Title class="message-preview-dialog-title">{props.title}</Dialog.Title>
              <Button
                variant="ghost"
                size="icon-sm"
                type="button"
                aria-label={t("common.close")}
                title={t("common.close")}
                data-cuelume-tap="close"
                onClick={close}
              >
                <CloseIcon />
              </Button>
            </header>
            <div ref={(element) => (body = element)} class="message-preview-dialog-body" data-preview-kind={props.kind}>
              {props.children}
            </div>
          </Dialog.Content>
        </Dialog.Overlay>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function HtmlPreviewFrame(props: { html: string; title: string; fill: boolean; onOpenLink: (url: string) => void }) {
  const [height, setHeight] = createSignal<number>();
  let frame: HTMLIFrameElement | undefined;
  const measure = () => {
    const root = frame?.contentDocument?.documentElement;
    if (root) setHeight(Math.ceil(root.getBoundingClientRect().height));
  };
  const openLink = (event: MouseEvent) => {
    const page = frame?.contentDocument;
    if (!page) return;
    const path = event.composedPath();
    const link = [...page.querySelectorAll("a, area")].find((anchor) => path.includes(anchor));
    if (!link) return;
    event.preventDefault();
    const href = link.getAttribute("href") ?? "";
    if (href.startsWith("#")) {
      page.getElementById(decodeURIComponent(href.slice(1)))?.scrollIntoView();
      return;
    }
    const url = safeBrowserUrl(href);
    if (url) props.onOpenLink(url);
  };
  onSettled(() => {
    const observer = new ResizeObserver(measure);
    if (frame) observer.observe(frame);
    return () => observer.disconnect();
  });
  return (
    <iframe
      ref={(element) => (frame = element)}
      class="message-preview-frame"
      title={props.title}
      sandbox="allow-same-origin"
      referrerpolicy="no-referrer"
      srcdoc={chatHtmlPreviewDocument(props.html)}
      style={props.fill || height() === undefined ? undefined : `--message-preview-height: ${height()}px`}
      onLoad={() => {
        measure();
        frame?.contentDocument?.addEventListener("click", openLink);
      }}
    />
  );
}

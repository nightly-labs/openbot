import type { BrowserControlSession, BrowserPreview, BrowserTab } from "@openbot/contracts/ipc";
import { Button, Globe2, LoaderCircle, Maximize2, Monitor, Skeleton } from "@openbot/ui";
import { createEffect, createMemo, createSignal, createStore, onSettled, Show, untrack } from "solid-js";
import { useText } from "../../text";
import { useBrowserTabTitle } from "../browser/BrowserTabIcon";
import { browserActionLabel } from "../browser/browser-action-labels";
import { browserDisplayUrl } from "../browser/browser-suggestions";

const ACTING_PREVIEW_INTERVAL_MS = 1_500;
const REVIEWING_PREVIEW_INTERVAL_MS = 4_000;

function browserTabHost(url: string | undefined): string {
  if (!url) return "";
  try {
    const parsed = new URL(url);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.hostname.replace(/^www\./iu, "");
    }
  } catch {
    // Fall back to display URL formatting for non-standard URLs.
  }
  return browserDisplayUrl(url);
}

export interface ComposerBrowserActivityProps {
  session: BrowserControlSession;
  tab?: BrowserTab | undefined;
  agentName?: string | undefined;
  showAgentName?: boolean | undefined;
  reviewing?: boolean | undefined;
  capturePreview?: ((tabId: string) => Promise<BrowserPreview>) | undefined;
  onOpenTab?: ((tab: BrowserTab) => void) | undefined;
}

export function ComposerBrowserActivity(props: ComposerBrowserActivityProps) {
  const { t } = useText();
  const tabTitle = useBrowserTabTitle();
  const acting = () => props.session.phase === "acting" || props.tab?.loading === true;
  const title = () => (props.tab ? tabTitle(props.tab) : t("browser.panel.label"));
  const host = () => {
    const value = browserTabHost(props.tab?.url);
    return value && value !== title() ? value : "";
  };
  const actionText = () => {
    const action = props.reviewing ? t("status.agent.browserReviewing") : t(browserActionLabel(props.session));
    return props.showAgentName && props.agentName
      ? t("browser.tab.controlStatus", { name: props.agentName, action })
      : action;
  };
  const openableTab = () => (props.onOpenTab && props.tab ? props.tab : undefined);

  const [previewState, setPreviewState] = createStore<{
    tabId: string | null;
    preview: BrowserPreview | null;
    failed: boolean;
  }>({
    tabId: null,
    preview: null,
    failed: false,
  });
  const [documentVisible, setDocumentVisible] = createSignal(typeof document === "undefined" ? true : !document.hidden);
  onSettled(() => {
    const onVisibility = () => setDocumentVisible(!document.hidden);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
    };
  });

  const activeTabId = () => props.tab?.id ?? null;
  const refreshTrigger = createMemo(() =>
    JSON.stringify([
      activeTabId(),
      props.tab?.url ?? "",
      props.tab?.title ?? "",
      props.tab?.loading === true,
      props.session.callId,
      props.session.phase,
    ]),
  );

  createEffect(activeTabId, (tabId) => {
    if (untrack(() => previewState.tabId) !== tabId) {
      setPreviewState(() => ({ tabId, preview: null, failed: false }));
    }
  });

  let wakePreview: (() => void) | undefined;
  createEffect(
    () => ({
      tabId: activeTabId(),
      capturePreview: props.capturePreview,
      visible: documentVisible(),
    }),
    ({ tabId, capturePreview, visible }) => {
      if (!tabId || !capturePreview || !visible) return;
      let disposed = false;
      let pending = false;
      let again = false;
      let timer: ReturnType<typeof setTimeout> | undefined;
      const interval = () => untrack(() => (acting() ? ACTING_PREVIEW_INTERVAL_MS : REVIEWING_PREVIEW_INTERVAL_MS));
      const schedule = () => {
        if (disposed) return;
        if (timer) clearTimeout(timer);
        timer = setTimeout(refresh, interval());
      };
      const refresh = () => {
        if (disposed) return;
        if (pending) {
          again = true;
          return;
        }
        pending = true;
        again = false;
        void Promise.resolve()
          .then(() => capturePreview(tabId))
          .then(
            (preview) => {
              if (!disposed) setPreviewState(() => ({ tabId, preview, failed: false }));
            },
            () => {
              if (!disposed && !untrack(() => previewState.preview)) {
                setPreviewState((current) => ({ ...current, failed: true }));
              }
            },
          )
          .finally(() => {
            pending = false;
            if (disposed) return;
            if (again) refresh();
            else schedule();
          });
      };
      refresh();
      wakePreview = () => {
        if (disposed) return;
        if (timer) {
          clearTimeout(timer);
          timer = undefined;
        }
        refresh();
      };
      return () => {
        disposed = true;
        wakePreview = undefined;
        if (timer) clearTimeout(timer);
      };
    },
  );

  createEffect(refreshTrigger, () => {
    wakePreview?.();
  });

  const shownPreview = () => (previewState.tabId === activeTabId() ? previewState.preview : null);
  const interactive = () => Boolean(openableTab());
  const previewSurface = () => (
    <span class="composer-browser-activity-frame">
      <Show
        when={shownPreview()}
        fallback={
          previewState.failed ? (
            <span class="composer-browser-activity-fallback">
              <Monitor aria-hidden="true" />
              <strong>{title()}</strong>
              <Show when={host()}>{(value) => <span>{value()}</span>}</Show>
            </span>
          ) : (
            <Skeleton class="composer-browser-activity-skeleton" />
          )
        }
      >
        {(preview) => (
          <img
            src={preview().dataUrl}
            width={preview().width}
            height={preview().height}
            alt={t("browser.preview.image", { title: title() })}
          />
        )}
      </Show>
      <Show when={interactive()}>
        <span class="composer-browser-activity-open-label" aria-hidden="true">
          <Maximize2 />
          {t("browser.preview.openLabel")}
        </span>
      </Show>
    </span>
  );

  return (
    <section
      class="composer-browser-activity"
      data-phase={props.session.phase}
      data-acting={acting() ? "true" : "false"}
      data-interactive={interactive() ? "true" : "false"}
      data-has-preview={props.tab ? "true" : "false"}
      aria-label={t("browser.panel.label")}
    >
      <div class="composer-browser-activity-bar">
        <Show when={acting()} fallback={<Globe2 class="composer-browser-activity-icon" aria-hidden="true" />}>
          <LoaderCircle class="composer-browser-activity-icon composer-spinner" aria-hidden="true" />
        </Show>
        <div class="composer-browser-activity-identity">
          <strong class="composer-browser-activity-title" title={title()}>
            {title()}
          </strong>
          <Show when={host()}>
            {(value) => (
              <span class="composer-browser-activity-host" title={props.tab?.url}>
                {value()}
              </span>
            )}
          </Show>
        </div>
        <span class="composer-browser-activity-action" role="status">
          {actionText()}
        </span>
        <Show when={openableTab()}>
          {(tab) => (
            <Button
              variant="ghost"
              size="icon-xs"
              type="button"
              class="composer-browser-activity-open"
              aria-label={t("composer.browserTab.open")}
              title={t("composer.browserTab.open")}
              onClick={() => props.onOpenTab?.(tab())}
            >
              <Maximize2 aria-hidden="true" />
            </Button>
          )}
        </Show>
        <Show when={acting()}>
          <span class="composer-browser-activity-progress" aria-hidden="true" />
        </Show>
      </div>
      <Show when={props.tab}>
        {(tab) => (
          <Show
            when={interactive()}
            fallback={<div class="composer-browser-activity-viewport">{previewSurface()}</div>}
          >
            <Button
              variant="ghost"
              type="button"
              class="composer-browser-activity-viewport composer-browser-activity-viewport-button"
              aria-label={t("browser.preview.open", { title: title() })}
              onClick={() => props.onOpenTab?.(tab())}
            >
              {previewSurface()}
            </Button>
          </Show>
        )}
      </Show>
    </section>
  );
}

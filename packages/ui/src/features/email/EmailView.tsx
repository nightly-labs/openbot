import { AppWindow, CircleAlert, IconButton, Mail, Search, Spinner } from "@openbot/ui";
import { PanelResizer } from "@openbot/ui/components/PanelResizer";
import { useText } from "@openbot/ui/text";
import { createSignal, onSettled, Show } from "solid-js";
import type { SendShortcut } from "../conversation/send-shortcut";
import { NewEmail } from "./EmailCompose";
import { ConnectAccount } from "./EmailConnect";
import type { EmailVoice } from "./EmailDictation";
import { ListFilterMenu, ScopeMenu, SearchField, SenderStrip, ThreadList } from "./EmailList";
import {
  focusIn,
  openReply,
  revealSelectedRow,
  type SenderPictureSource,
  type SenderPictures,
  SenderPicturesContext,
} from "./EmailParts";
import { ReadingPane, ThreadTools } from "./EmailReading";
import { EmailSide } from "./EmailSide";
import { EMAIL_KEYS, type EmailModel } from "./email-model";
import { createEmailView, type EmailViewState } from "./email-state";

const SIDE_WIDTH = { start: 204, min: 168, max: 320 };
const LIST_WIDTH = { start: 380, min: 280, max: 640 };
const READING_MIN_WIDTH = 400;

type OpenWindow = (() => void) | undefined;

function OpenWindowButton(props: { onOpen: OpenWindow }) {
  const { t } = useText();
  return (
    <Show when={props.onOpen}>
      {(open) => (
        <IconButton
          class="email-open-window"
          variant="ghost"
          label={t("email.page.openWindow")}
          tooltip={t("email.page.openWindow")}
          onClick={() => open()()}
        >
          <AppWindow aria-hidden="true" />
        </IconButton>
      )}
    </Show>
  );
}

function PageHead(props: { title: string; onOpenWindow: OpenWindow }) {
  return (
    <div class="email-head">
      <h2 class="email-title">{props.title}</h2>
      <OpenWindowButton onOpen={props.onOpenWindow} />
    </div>
  );
}

function MailHeader(props: { view: EmailViewState; onOpenWindow: OpenWindow }) {
  const { t } = useText();
  const view = props.view;
  return (
    <div class="email-head">
      <div class="email-head-list">
        <Show
          when={view.state.searching}
          fallback={
            <>
              <ScopeMenu view={view} />
              <span class="email-grow" />
              <IconButton
                variant="ghost"
                label={t("email.search.label")}
                tooltip={`${t("email.search.label")}  ${EMAIL_KEYS.search}`}
                onClick={() => view.setSearching(true)}
              >
                <Search aria-hidden="true" />
              </IconButton>
            </>
          }
        >
          <SearchField view={view} />
        </Show>
        <ListFilterMenu view={view} />
      </div>
      <Show when={view.selected()}>{(item) => <ThreadTools view={view} item={item()} />}</Show>
      <OpenWindowButton onOpen={props.onOpenWindow} />
    </div>
  );
}

function isTyping(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || target.closest("input, textarea, select, [role='textbox']") !== null;
}

function useMailKeys(view: EmailViewState) {
  const stepAndReveal = (offset: number) => {
    if (view.step(offset) !== null) revealSelectedRow();
  };
  const onKey = (event: KeyboardEvent) => {
    if (view.accounts().length === 0) return;
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
    if (document.querySelector("[role=menu], [role=dialog]")) return;
    if (isTyping(event.target)) return;
    if (event.key === "Escape" && view.state.composing) {
      view.setComposing(false);
      event.preventDefault();
      return;
    }
    const item = view.selected();
    const actions: Record<string, () => void> = {
      j: () => stepAndReveal(1),
      ArrowDown: () => stepAndReveal(1),
      k: () => stepAndReveal(-1),
      ArrowUp: () => stepAndReveal(-1),
      c: () => view.setComposing(true),
      "/": () => {
        if (view.state.searching) focusIn(".email-search input");
        else view.setSearching(true);
      },
    };
    if (item) {
      actions.e = () => view.archive(item.key);
      actions.s = () => view.toggleStar(item);
      actions.u = () => view.toggleUnread(item);
      actions.r = openReply;
    }
    const action = actions[event.key];
    if (!action) return;
    event.preventDefault();
    action();
  };
  onSettled(() => {
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  });
}

function MailColumns(props: {
  view: EmailViewState;
  listWidth: number;
  listMax: () => number;
  onListResize: (width: number) => void;
}) {
  const { t } = useText();
  const view = props.view;
  return (
    <div class="email-main" data-split="">
      <PanelResizer
        class="email-resizer email-list-resizer"
        label={t("email.list.resize")}
        controls="email-list"
        direction="left"
        value={props.listWidth}
        defaultValue={LIST_WIDTH.start}
        min={LIST_WIDTH.min}
        max={props.listMax}
        onResize={props.onListResize}
        onResizeEnd={props.onListResize}
      />
      <div id="email-list" class="email-list">
        <SenderStrip view={view} />
        <ThreadList view={view} />
      </div>
      <Show when={!view.state.composing} fallback={<NewEmail view={view} />}>
        <Show
          when={view.selected()}
          fallback={
            <div class="email-nothing">
              <Mail aria-hidden="true" />
            </div>
          }
        >
          {(item) => <ReadingPane view={view} item={item()} />}
        </Show>
      </Show>
    </div>
  );
}

function NoAccount(props: { view: EmailViewState }) {
  const { t } = useText();
  return (
    <div class="email-full">
      <Show
        when={props.view.model.canManage}
        fallback={
          <div class="email-connect">
            <span class="email-connect-icon" aria-hidden="true">
              <Mail />
            </span>
            <p>{t("email.connect.ask")}</p>
          </div>
        }
      >
        <ConnectAccount model={props.view.model} title={t("email.connect.title")} />
      </Show>
    </div>
  );
}

function LoadState(props: { failed: boolean }) {
  const { t } = useText();
  return (
    <div class="email-full">
      <Show
        when={props.failed}
        fallback={
          <div class="email-list-status">
            <Spinner size="sm" label={t("email.list.loading")} />
          </div>
        }
      >
        <div class="email-empty-list">
          <CircleAlert aria-hidden="true" />
          <p>{t("email.page.loadFailed")}</p>
        </div>
      </Show>
    </div>
  );
}

export function EmailView(props: {
  model: EmailModel;
  voice?: EmailVoice | undefined;
  sendShortcut?: SendShortcut | undefined;
  senderPictures?: SenderPictures | undefined;
  onOpenWindow?: OpenWindow;
}) {
  const { t } = useText();
  const view = createEmailView(props.model, props.voice, () => props.sendShortcut ?? "enter");
  const [sideWidth, setSideWidth] = createSignal(SIDE_WIDTH.start);
  const [listWidth, setListWidth] = createSignal(LIST_WIDTH.start);
  const [pageWidth, setPageWidth] = createSignal(0);
  const pageObserver = new ResizeObserver(([entry]) => setPageWidth(entry?.contentRect.width ?? 0));
  onSettled(() => () => pageObserver.disconnect());
  const listMax = () => Math.min(LIST_WIDTH.max, Math.floor(pageWidth()) - sideWidth() - READING_MIN_WIDTH);
  const [failedPictures, setFailedPictures] = createSignal<ReadonlySet<string>>(new Set());
  const pictureSource: SenderPictureSource = {
    list: (address) => (props.senderPictures?.(address) ?? []).filter((url) => !failedPictures().has(url)),
    fail: (url) => setFailedPictures((current) => new Set(current).add(url)),
  };
  const loaded = () => view.data.overview !== null;
  const connected = () => view.accounts().length > 0;
  useMailKeys(view);

  return (
    <SenderPicturesContext value={pictureSource}>
      <div
        ref={(element) => pageObserver.observe(element)}
        class="email-page"
        style={{ "--email-side": `${sideWidth()}px`, "--email-list": `${listWidth()}px` }}
      >
        <Show
          when={loaded()}
          fallback={
            <>
              <PageHead title={t("email.page.title")} onOpenWindow={props.onOpenWindow} />
              <LoadState failed={view.data.failed} />
            </>
          }
        >
          <Show
            when={connected()}
            fallback={
              <>
                <PageHead title={t("email.page.title")} onOpenWindow={props.onOpenWindow} />
                <NoAccount view={view} />
              </>
            }
          >
            <MailHeader view={view} onOpenWindow={props.onOpenWindow} />
            <EmailSide
              view={view}
              width={sideWidth()}
              defaultWidth={SIDE_WIDTH.start}
              min={SIDE_WIDTH.min}
              max={SIDE_WIDTH.max}
              onResize={setSideWidth}
            />
            <MailColumns view={view} listWidth={listWidth()} listMax={listMax} onListResize={setListWidth} />
          </Show>
        </Show>
      </div>
    </SenderPicturesContext>
  );
}

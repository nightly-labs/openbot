import type { BrowserElementPickerLabels } from "@openbot/contracts/ipc";
import BrowserFullView from "@openbot/ui/features/browser/BrowserFullView";
import BrowserLocalSignInDialog from "@openbot/ui/features/browser/BrowserLocalSignInDialog";
import type { BrowserPageMenu } from "@openbot/ui/features/browser/browser-page-cover";
import { useText } from "@openbot/ui/text";
import { createEffect, createMemo, onCleanup, Show } from "solid-js";
import { browserSessionHistory, canReopenBrowserTab } from "../browser/browser-tab-session";
import { serverSupportsCapability } from "../servers/server-capabilities";
import { BrowserDockAdapter } from "./BrowserDockAdapter";
import { createBrowserFullViewControls } from "./browser-full-view-controls";
import { browserTeachFile, browserTeachSteps } from "./browser-teach-message";
import { conversationPort } from "./conversation-port";
import { useConversationViewScope } from "./conversation-scope";

export interface BrowserPaneMode {
  open: boolean;
  coveringMenus: readonly (BrowserPageMenu | undefined)[];
}

export default function BrowserFullViewAdapter(adapter: { pane?: BrowserPaneMode | undefined }) {
  const {
    props,
    activeBrowserTab,
    activateBrowserTab,
    yieldedBrowserTab,
    browserControlForTab,
    browserControllerForTab,
    browserExpandedOpen,
    browserTabOwner,
    navigateBrowserTab,
    openBrowserAddress,
    browserCanDetach,
    openBrowserWindow,
    reloadBrowserTab,
    stopBrowserTab,
    answerBrowserHttpSignIn,
    setActiveRightPanel,
    setBrowserSurfaceElement,
    setBrowserPaneSurfaceElement,
    releaseBrowserPaneSurface,
    showBrowserPip,
    localSignIn,
    browserTeach,
    closeBrowserTeach,
    startBrowserTeach,
    stopBrowserTeach,
    sendCardFile,
    addPageText,
    addThreadPageText,
    threadComposer,
    browserTabs,
    changeBrowserElementNotes,
    startedBrowserElementPickers,
  } = useConversationViewScope();
  const { t } = useText();
  const controls = createBrowserFullViewControls();
  const windowOpener = () => (browserCanDetach() ? openBrowserWindow : undefined);
  const pageShownHere = {
    capturePreview: (tabId: string) => conversationPort().browser.capturePreview(tabId),
    onShowHere: activateBrowserTab,
  };
  const nativePageShownElsewhere = createMemo(() => {
    const tab = activeBrowserTab();
    return (
      !props.runtime &&
      props.server?.kind === "local" &&
      tab !== undefined &&
      tab.id !== props.activeBrowserTabId &&
      yieldedBrowserTab() === (props.activeBrowserTabId ?? "")
    );
  });

  async function saveTeach() {
    const recording = await stopBrowserTeach(true);
    if (!recording) return;
    const { steps, threadId } = recording;
    const message = t("browser.teach.message");
    const file = browserTeachFile(t, steps);
    const text = `${message}\n\n${browserTeachSteps(t, steps)}`;
    if (threadId === undefined) {
      if (!(await sendCardFile(message, file))) addPageText(text);
      return;
    }
    if (!(await threadComposer.sendCardFile(threadId, message, file))) addThreadPageText(threadId, text);
  }
  const teach = createMemo(() => {
    const current = browserTeach();
    const name = props.agent?.name;
    if (!current || name === undefined) return undefined;
    return {
      agentName: name,
      pending: current.pending,
      startedAt: current.phase === "recording" ? current.startedAt : null,
      onStart: () => void startBrowserTeach(),
      onSave: () => void saveTeach(),
      onClose: () => (current.phase === "recording" ? void stopBrowserTeach(false) : closeBrowserTeach()),
    };
  });

  let paneSurface: HTMLDivElement | undefined;
  const setPaneSurface = (element: HTMLDivElement | undefined) => {
    paneSurface = element;
    setBrowserPaneSurfaceElement(element);
  };
  if (adapter.pane) onCleanup(() => releaseBrowserPaneSurface(paneSurface));
  else onCleanup(localSignIn.cancel);
  const full = () => adapter.pane === undefined;

  const pickerLabels = (): BrowserElementPickerLabels => ({
    placeholder: t("browser.elementNotes.placeholder"),
    add: t("browser.elementNotes.add"),
    save: t("browser.elementNotes.save"),
    remove: t("browser.elementNotes.removeTitle"),
    close: t("browser.elementNotes.close"),
    parent: t("browser.elementNotes.parent"),
    openNote: t("browser.elementNotes.openNote"),
  });
  const startedPicking = startedBrowserElementPickers;
  const stopPicking = (tabId: string) => {
    startedPicking.delete(tabId);
    void changeBrowserElementNotes({ tabId, kind: "stop" });
  };
  const pickElements = (tabId: string, picking: boolean) => {
    if (!picking) return stopPicking(tabId);
    void changeBrowserElementNotes({ tabId, kind: "start", labels: pickerLabels() });
  };
  const elementPicker = () =>
    full() && props.agent && !teach() && serverSupportsCapability(props.server, "browser-element-notes")
      ? pickElements
      : undefined;
  if (full()) {
    createEffect(
      () => ({
        open: browserExpandedOpen(),
        activeId: activeBrowserTab()?.id,
        picking: new Set(browserTabs().flatMap((tab) => (tab.elementNotes?.picking ? [tab.id] : []))),
      }),
      ({ open, activeId, picking }) => {
        for (const [tabId, seen] of [...startedPicking]) {
          if (!picking.has(tabId)) {
            if (seen) startedPicking.delete(tabId);
          } else if (!open || tabId !== activeId) stopPicking(tabId);
          else startedPicking.set(tabId, true);
        }
      },
    );
    onCleanup(() => {
      for (const tabId of [...startedPicking.keys()]) stopPicking(tabId);
    });
  }

  return (
    <BrowserFullView
      open={adapter.pane ? adapter.pane.open : browserExpandedOpen()}
      pane={adapter.pane !== undefined}
      coveringMenus={adapter.pane?.coveringMenus}
      macWindowControls={props.platform === "darwin"}
      shortcuts={props.runtime || !full() ? undefined : props.platform === "darwin" ? "mac" : "pc"}
      tabs={controls.tabs()}
      activeTab={activeBrowserTab()}
      history={browserSessionHistory(controls.serverId())}
      canReopen={canReopenBrowserTab(controls.serverId())}
      controlForTab={browserControlForTab}
      controllerForTab={browserControllerForTab}
      ownerForTab={browserTabOwner}
      profileForTab={controls.profileForTab}
      onActivateTab={controls.activateTab}
      onCloseTabs={controls.closeTabs}
      onNewTab={controls.newTab}
      onDuplicateTab={controls.duplicateTab}
      onMoveTab={controls.moveTab}
      onReopenTab={controls.reopenTab}
      onReload={(tabId) => void reloadBrowserTab(tabId)}
      onStop={(tabId) => void stopBrowserTab(tabId)}
      onNavigate={(tabId, direction) => void navigateBrowserTab(tabId, direction)}
      onOpenAddress={(url, tabId) => void openBrowserAddress(url, tabId === undefined)}
      canEnterPip={browserCanDetach()}
      canOpenWindow={browserCanDetach()}
      onSurface={full() ? setBrowserSurfaceElement : setPaneSurface}
      liveViewTabId={
        props.server?.kind === "remote" && serverSupportsCapability(props.server, "browser-view")
          ? (activeBrowserTab()?.id ?? null)
          : null
      }
      liveViewRuntime={props.browserRuntime ?? conversationPort().browser}
      liveViewClipboard={serverSupportsCapability(props.server, "browser-view-clipboard")}
      pageShownElsewhere={nativePageShownElsewhere() ? pageShownHere : undefined}
      onBack={() => setActiveRightPanel("browser")}
      onOpenFullView={full() ? undefined : () => setActiveRightPanel("browser-expanded")}
      onEnterPip={props.runtime ? () => undefined : showBrowserPip}
      onOpenWindow={windowOpener()}
      onSignInLocally={full() && localSignIn.canStart(activeBrowserTab()) ? localSignIn.start : undefined}
      onHttpSignIn={
        props.server?.kind !== "remote" || serverSupportsCapability(props.server, "browser-http-sign-in")
          ? answerBrowserHttpSignIn
          : undefined
      }
      onAnswerDialog={
        props.runtime || props.server?.kind === "remote"
          ? undefined
          : (tabId, dialogId, accept) => conversationPort().browser.answerDialog({ tabId, dialogId, accept })
      }
      teach={full() ? teach() : undefined}
      onPickElements={elementPicker()}
      dock={
        <Show when={full()}>
          <BrowserDockAdapter tab={activeBrowserTab()} overlay={!props.runtime && props.server?.kind === "local"} />
        </Show>
      }
      dialogs={
        <Show when={full() && localSignIn.state()}>
          {(current) => (
            <BrowserLocalSignInDialog
              open
              site={current().site}
              server={props.server?.name ?? ""}
              windowOpen={current().windowOpen}
              pending={current().pending}
              error={current().error}
              onReopen={() => localSignIn.reopen(current().tabId, current().url)}
              onCancel={localSignIn.cancel}
              onDone={localSignIn.finish}
            />
          )}
        </Show>
      }
    />
  );
}

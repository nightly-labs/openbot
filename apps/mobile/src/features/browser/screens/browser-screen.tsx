import type { BrowserViewContextMenu, BrowserViewInput } from "@openbot/contracts/team-protocol/browser-view-v1";
import * as Clipboard from "expo-clipboard";
import { GlassView } from "expo-glass-effect";
import { router, Stack, useIsFocused, useLocalSearchParams } from "expo-router";
import { Button, Typography } from "heroui-native";
import { useThemeColor } from "heroui-native/hooks";
import { type ComponentProps, type ReactNode, useEffect, useRef, useState } from "react";
import {
  ActionSheetIOS,
  Keyboard as NativeKeyboard,
  Pressable,
  ScrollView,
  TextInput,
  type TextInputInstance,
  type TextInputKeyPressEvent,
  View,
  type ViewStyle,
} from "react-native";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import Animated, { type CSSTransitionProperties, cubicBezier, FadeIn, FadeOut } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useUniwind } from "uniwind";
import { BloubAvatar } from "@/features/agents/components/bloub-avatar";
import { showFailureAlert } from "@/features/analytics/failure-reports";
import { ChatGlassButton, ChatGlassIconButton } from "@/features/chat/components/chat-glass-icon-button";
import {
  useAgentBrowserTab,
  useAgentBrowserTabs,
  useBrowserHttpSignIn,
  useBrowserRequests,
  useBrowserTabsLoaded,
} from "@/features/workspace/components/use-live-workspace";
import {
  useMobileWorkspaceActions,
  useMobileWorkspaceSelector,
} from "@/features/workspace/context/mobile-workspace-context";
import type { MobileAgent, MobileBrowserViewSupport } from "@/features/workspace/model/workspace-types";
import { type MenuAction, type MenuComponentRef, MenuView } from "@/shared/components/menu-view";
import { toolbarMenuItems } from "@/shared/components/toolbar-menu-items";
import { haptics } from "@/shared/lib/haptics";
import { useReducedMotion } from "@/shared/lib/motion";
import { NATIVE_BAR_HEIGHT } from "@/shared/lib/native-bar";
import { isIOS } from "@/shared/lib/platform";
import { useText } from "@/shared/lib/text";
import { MIRROR_IN_RTL } from "@/shared/lib/text-direction";
import { useAppForeground } from "@/shared/lib/use-app-foreground";
import { useCloseScreen } from "@/shared/lib/use-close-screen";
import { useLiquidGlass } from "@/shared/lib/use-liquid-glass";
import {
  ArrowLeft,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsUpDown,
  ChevronUp,
  CircleQuestionMark,
  ClipboardList,
  Ellipsis,
  Keyboard,
  Plus,
} from "@/shared/ui/icons";
import { BrowserHttpSignInCard } from "../components/browser-http-sign-in-card";
import { BrowserKeyTarget, type BrowserKeyTargetHandle } from "../components/browser-key-target";
import { BrowserLiveStage, type BrowserLiveStageHandle } from "../components/browser-live-stage";
import { useBrowserFeature } from "../components/use-browser-feature";
import { useBrowserLandscape } from "../components/use-browser-landscape";
import { useBrowserLiveView } from "../components/use-browser-live-view";
import { useBrowserLocationRequest } from "../components/use-browser-location-request";
import { useBrowserPopupFailure } from "../components/use-browser-popup-failure";
import { useUnseenBrowserTabs } from "../components/use-unseen-browser-tabs";
import {
  type HardwareKey,
  hardwareClipboardAction,
  hardwareKeyInputs,
  namedKeyInputs,
  pasteInput,
  selectAllInputs,
  textChangeInputs,
  typedTextInputs,
} from "../model/browser-keys";
import { useProvideBrowserSheetControls } from "../model/browser-sheet-bridge";
import { urlHost } from "../model/browser-tabs";
import type { LiveViewMode } from "../model/live-view-gestures";

const CONTROL_SIZE = 48;
const TITLE_HEIGHT = isIOS ? NATIVE_BAR_HEIGHT : CONTROL_SIZE;
const TITLE_MAX_WIDTH = 220;
const CONTROL_OFFSET = 8;
const TYPED_PASTE_MAX_LENGTH = 2_000;
const KEYBOARD_FIELD_MAX_LENGTH = 256;
const NOTICE_MS = 2_200;
const NEW_TAB_URL = "https://www.google.com";
const FADE: CSSTransitionProperties = {
  transitionProperty: "opacity",
  transitionDuration: 200,
  transitionTimingFunction: cubicBezier(0.23, 1, 0.32, 1),
};

const BROWSER_SUPPORT_FIELDS: { [Field in keyof MobileBrowserViewSupport]: Field } = {
  view: "view",
  clipboard: "clipboard",
  contextMenu: "contextMenu",
  viewport: "viewport",
  navigation: "navigation",
  permissions: "permissions",
  httpSignIn: "httpSignIn",
};

function sameBrowserSupport(previous: MobileBrowserViewSupport, next: MobileBrowserViewSupport): boolean {
  return Object.values(BROWSER_SUPPORT_FIELDS).every((field) => previous[field] === next[field]);
}

const NO_SUPPORT: MobileBrowserViewSupport = {
  view: false,
  clipboard: false,
  contextMenu: false,
  viewport: false,
  navigation: false,
  permissions: false,
  httpSignIn: false,
};

let rememberedMode: LiveViewMode = "trackpad";

export function BrowserScreen() {
  const { agentId, serverId, tabId, agentIds } = useLocalSearchParams<{
    agentId: string;
    serverId?: string;
    tabId?: string;
    agentIds?: string;
  }>();
  const agents = useMobileWorkspaceSelector((workspace) => workspace.agents);
  const [selectedId, setSelectedId] = useState(agentId);
  const onServer = (id: string) =>
    agents.find((candidate) => candidate.id === id && (!serverId || candidate.serverId === serverId));
  const agent = onServer(selectedId) ?? null;
  const choices = (agentIds?.split(",") ?? []).flatMap((id) => onServer(id) ?? []);
  const [attempt, setAttempt] = useState(0);
  const [chosenTabId, setChosenTabId] = useState(tabId);
  return (
    <>
      {agent ? (
        <BrowserView
          key={`${agent.id}:${attempt}`}
          agent={agent}
          choices={choices.length > 1 ? choices : []}
          onChooseAgent={(id) => {
            setSelectedId(id);
            setChosenTabId(undefined);
          }}
          preferredTabId={chosenTabId}
          onChooseTab={setChosenTabId}
          onReconnect={() => setAttempt((value) => value + 1)}
        />
      ) : (
        <View className="flex-1 bg-background" />
      )}
    </>
  );
}

function BrowserView({
  agent,
  choices,
  onChooseAgent,
  preferredTabId,
  onChooseTab,
  onReconnect,
}: {
  agent: MobileAgent;
  choices: readonly MobileAgent[];
  onChooseAgent: (agentId: string) => void;
  preferredTabId?: string;
  onChooseTab: (tabId: string | undefined) => void;
  onReconnect: () => void;
}) {
  const { t, sourceText, format, errorMessage } = useText();
  const closeBrowser = useCloseScreen(leaveFirstBrowser);
  const insets = useSafeAreaInsets();
  const liquidGlass = useLiquidGlass();
  const reducedMotion = useReducedMotion();
  const [foreground, fieldBackground, keyboardIcon] = useThemeColor(["foreground", "default", "accent-foreground"]);
  const { theme } = useUniwind();
  const appearance = theme === "dark" ? "dark" : "light";
  const iconColor = String(foreground);
  const { respondToBrowserTakeover, controlBrowserTab, answerBrowserHttpSignIn } = useMobileWorkspaceActions();
  const online = useMobileWorkspaceSelector(
    (workspace) => workspace.servers.find((candidate) => candidate.id === agent.serverId)?.state === "online",
  );
  const support = useMobileWorkspaceSelector(
    (workspace) => (online ? workspace.browserViewSupport(agent.serverId) : NO_SUPPORT),
    sameBrowserSupport,
  );
  const allowed = useBrowserFeature();
  const threadId = useMobileWorkspaceSelector(
    (workspace) => workspace.conversationStore.get(agent.id)?.threadId ?? null,
  );
  const tabs = useAgentBrowserTabs(agent.serverId, agent.id, threadId);
  const tab = useAgentBrowserTab(agent.serverId, agent.id, preferredTabId, threadId);
  const livePrompt = useBrowserHttpSignIn(agent.serverId, tab?.id ?? null);
  const [answering, setAnswering] = useState<{ tabId: string; origin: string } | null>(null);
  const [signInUsername, setSignInUsername] = useState({ key: "", value: "" });
  const httpSignIn =
    livePrompt ?? (tab && answering?.tabId === tab.id ? { origin: answering.origin, refused: false } : undefined);
  const appForeground = useAppForeground();
  const contextMenu = useRef<(menu: BrowserViewContextMenu) => void>(() => undefined);
  const live = useBrowserLiveView(
    agent.serverId,
    tab?.id ?? null,
    allowed && online && support.view && appForeground,
    (menu) => contextMenu.current(menu),
    (text) => void copyText(text),
  );
  const [mode, setMode] = useState<LiveViewMode>(rememberedMode);
  const stage = useRef<BrowserLiveStageHandle>(null);
  const keyboardField = useRef<TextInputInstance>(null);
  const keyTarget = useRef<BrowserKeyTargetHandle>(null);
  const screenFocused = useIsFocused();
  const landscape = useBrowserLandscape();
  const [expanded, setExpanded] = useState(false);
  const [shortStage, setShortStage] = useState(false);
  const typed = useRef("");
  const [keyboardShown, setKeyboardShown] = useState(false);
  const typing = landscape && keyboardShown;
  useEffect(() => {
    if (!landscape || keyboardShown || !tab) setExpanded(false);
  }, [landscape, keyboardShown, tab]);
  useEffect(() => {
    if (isIOS || !keyboardShown) return;
    const subscription = NativeKeyboard.addListener("keyboardDidHide", () => keyboardField.current?.blur());
    return () => subscription.remove();
  }, [keyboardShown]);
  const [notice, setNotice] = useState<string | null>(null);
  const [openingTab, setOpeningTab] = useState(false);
  const tabsLoaded = useBrowserTabsLoaded(agent.serverId);
  const unseenTabs = useUnseenBrowserTabs(tabs, tab?.id ?? null, tabsLoaded, openingTab);
  const [pageMenu, setPageMenu] = useState<{
    actions: MenuAction[];
    run: Map<string, () => void>;
    at: { x: number; y: number };
  } | null>(null);
  const pageMenuView = useRef<MenuComponentRef>(null);
  useBrowserLocationRequest({
    serverId: agent.serverId,
    tabId: tab?.id ?? null,
    enabled: allowed && online && support.permissions,
    notify: setNotice,
  });
  const takeover = useBrowserRequests(agent.serverId).find(
    (request) => request.agentId === agent.id && (!request.secret || request.secret.requiresReload),
  );

  const wasOnline = useRef(online);
  useEffect(() => {
    const reconnected = online && !wasOnline.current;
    wasOnline.current = online;
    if (reconnected && (live.status.kind === "ended" || live.status.kind === "offline")) onReconnect();
  }, [online, live.status.kind, onReconnect]);

  const ready = allowed && online && support.view && live.status.kind === "live";
  useEffect(() => {
    if (!tab || !ready) keyboardField.current?.blur();
  }, [tab, ready]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), NOTICE_MS);
    return () => clearTimeout(timer);
  }, [notice]);

  const sendKeys = (inputs: readonly BrowserViewInput[]) => {
    for (const input of inputs) live.send(input);
  };

  const captureHardwareKeys = () => {
    void keyTarget.current?.capture().catch(() => undefined);
  };

  const sendFromPage = (input: BrowserViewInput) => {
    if (input.type === "pointer" && input.action === "down" && !keyboardShown) captureHardwareKeys();
    live.send(input);
  };

  const paste = async () => {
    let text = "";
    try {
      text = await Clipboard.getStringAsync();
    } catch (error) {
      showFailureAlert(error, "browser", t("mobile.browser.notice.pasteFailed"));
      return;
    }
    if (!text) {
      setNotice(t("mobile.browser.notice.clipboardEmpty"));
      return;
    }
    sendKeys(support.clipboard ? [pasteInput(text)] : typedTextInputs(text.slice(0, TYPED_PASTE_MAX_LENGTH)));
    void haptics.notification("success");
  };

  const fail = (text: string) => {
    void haptics.notification("error");
    setNotice(text);
  };
  useBrowserPopupFailure(tab, fail);

  const copyText = async (text: string) => {
    try {
      await Clipboard.setStringAsync(text);
      void haptics.notification("success");
      setNotice(t("mobile.browser.notice.copied"));
    } catch (error) {
      showFailureAlert(error, "browser", t("mobile.browser.notice.copyFailed"));
    }
  };

  const copy = async () => {
    try {
      const text = await live.requestSelection();
      if (text === null) {
        fail(t("mobile.browser.notice.copyTooLarge"));
        return null;
      }
      if (!text) {
        setNotice(t("mobile.browser.notice.nothingSelected"));
        return null;
      }
      await Clipboard.setStringAsync(text);
      void haptics.notification("success");
      setNotice(t("mobile.browser.notice.copied"));
      return text;
    } catch (error) {
      showFailureAlert(error, "browser", t("mobile.browser.notice.copyFailed"));
      return null;
    }
  };

  const navigate = (direction: "back" | "forward") => {
    if (!tab) return;
    void haptics.impact("soft");
    void controlBrowserTab(agent.serverId, { type: "navigate", tabId: tab.id, direction }).catch((error: unknown) =>
      showFailureAlert(error, "browser", t("mobile.browser.notice.navigateFailed")),
    );
  };

  const reload = () => {
    if (!tab) return;
    void haptics.impact("soft");
    void controlBrowserTab(agent.serverId, { type: "reload", tabId: tab.id }).catch((error: unknown) =>
      showFailureAlert(error, "browser", t("mobile.browser.notice.navigateFailed")),
    );
  };

  const loadUrl = (url: string) => {
    if (!tab || !support.navigation) {
      void openTab(url);
      return;
    }
    void haptics.impact("soft");
    void controlBrowserTab(agent.serverId, { type: "load", tabId: tab.id, url }).catch((error: unknown) =>
      showFailureAlert(error, "browser", t("mobile.browser.notice.navigateFailed")),
    );
  };

  const openTab = async (url: string) => {
    const ownerThreadId = threadId ?? tabs.find((candidate) => candidate.ownerThreadId)?.ownerThreadId;
    setOpeningTab(true);
    try {
      const opened = await controlBrowserTab(agent.serverId, {
        type: "open",
        url,
        ownerAgentId: agent.id,
        ownerThreadId: ownerThreadId ?? null,
      });
      if (opened) onChooseTab(opened.id);
    } catch (error) {
      const title = t("mobile.browser.notice.openTabFailed");
      const reason = errorMessage(error, title);
      showFailureAlert(error, "browser", title, reason === title ? undefined : reason);
    } finally {
      setOpeningTab(false);
    }
  };

  const closeTab = async (closedId: string) => {
    const index = tabs.findIndex((candidate) => candidate.id === closedId);
    const next = tabs[index + 1] ?? tabs[index - 1];
    try {
      await controlBrowserTab(agent.serverId, { type: "close", tabId: closedId });
      if (closedId === tab?.id) onChooseTab(next?.id);
    } catch (error) {
      showFailureAlert(error, "browser", t("mobile.browser.notice.closeTabFailed"));
    }
  };

  contextMenu.current = (menu) => {
    const choices: { title: string; run: () => void }[] = [];
    const { link, image } = menu;
    if (link) choices.push({ title: t("mobile.browser.menu.openLink"), run: () => void openTab(link) });
    for (const item of menu.items) {
      if (item === "copy-link" && link)
        choices.push({ title: t("mobile.browser.menu.copyLink"), run: () => void copyText(link) });
      else if (item === "copy-image-address" && image)
        choices.push({ title: t("mobile.browser.menu.copyImageAddress"), run: () => void copyText(image) });
      else if (item === "cut")
        choices.push({
          title: t("mobile.browser.menu.cut"),
          run: () => void copy().then((text) => text && live.send({ type: "cut", text })),
        });
      else if (item === "copy") choices.push({ title: t("mobile.browser.menu.copy"), run: () => void copy() });
      else if (item === "paste") choices.push({ title: t("mobile.browser.menu.paste"), run: () => void paste() });
      else if (item === "select-all")
        choices.push({ title: t("mobile.browser.menu.selectAll"), run: () => sendKeys(selectAllInputs()) });
    }
    if (choices.length === 0) {
      choices.push(
        { title: t("mobile.browser.previousPage"), run: () => navigate("back") },
        { title: t("mobile.browser.nextPage"), run: () => navigate("forward") },
        { title: t("mobile.browser.reload"), run: reload },
      );
    }
    if (isIOS) {
      ActionSheetIOS.showActionSheetWithOptions(
        {
          options: [...choices.map((choice) => choice.title), t("common.cancel")],
          cancelButtonIndex: choices.length,
          userInterfaceStyle: appearance,
        },
        (index) => choices[index]?.run(),
      );
      return;
    }
    const actions: MenuAction[] = [];
    const run = new Map<string, () => void>();
    for (const [index, choice] of choices.entries()) {
      const id = `page-menu-${index}`;
      actions.push({ id, title: choice.title });
      run.set(id, choice.run);
    }
    setPageMenu({ actions, run, at: stage.current?.pointerPosition() ?? { x: 0, y: 0 } });
  };

  useEffect(() => {
    if (pageMenu) pageMenuView.current?.show();
  }, [pageMenu]);

  const handBack = async () => {
    if (!takeover) return;
    try {
      await respondToBrowserTakeover(agent.serverId, { requestId: takeover.requestId, decision: "complete" });
      void haptics.notification("success");
      closeBrowser();
    } catch (error) {
      showFailureAlert(error, "browser", t("mobile.browser.notice.handBackFailed"));
    }
  };

  const toggleKeyboard = () => {
    void haptics.impact("soft");
    if (keyboardShown) {
      keyboardField.current?.blur();
      captureHardwareKeys();
    } else keyboardField.current?.focus();
  };

  const typeHardwareKey = (key: HardwareKey) => {
    if (!ready) return;
    const clipboard = hardwareClipboardAction(key);
    if (clipboard === "paste") void paste();
    else if (clipboard === "copy" && support.clipboard) void copy();
    else sendKeys(hardwareKeyInputs(key));
  };

  const options: MenuAction[] = [
    {
      id: "trackpad",
      title: t("mobile.browser.trackpadMode"),
      image: "cursorarrow.motionlines",
      state: mode === "trackpad" ? "on" : "off",
    },
    { id: "recenter", title: t("mobile.browser.recenterPointer"), image: "scope" },
    ...(tab
      ? [{ id: "reload", title: t("mobile.browser.reload"), image: "arrow.clockwise" } satisfies MenuAction]
      : []),
    ...(takeover && takeover.reason !== "sign-in-blocked"
      ? [
          {
            id: "hand-back",
            title: t("mobile.chat.browserSecret.done"),
            image: "checkmark.circle",
          } satisfies MenuAction,
        ]
      : []),
  ];
  const clipboardActions: MenuAction[] = [
    { id: "paste", title: t("mobile.browser.pasteFromPhone"), image: "doc.on.clipboard" },
    ...(support.clipboard
      ? [{ id: "copy", title: t("mobile.browser.copyToPhone"), image: "doc.on.doc" } satisfies MenuAction]
      : []),
  ];

  const status = (() => {
    if (!allowed) return { text: t("mobile.browser.status.off"), action: null };
    if (!online) return { text: t("mobile.browser.status.offline"), action: null };
    if (!support.view) return { text: t("mobile.browser.status.unsupported"), action: null };
    if (!tab) return { text: t("mobile.browser.status.noTab", { name: agent.name }), action: null };
    if (live.status.kind === "connecting") return { text: t("mobile.browser.status.connecting"), action: null };
    if (live.status.kind === "offline")
      return { text: t("mobile.browser.status.offline"), action: "reconnect" as const };
    if (live.status.kind === "ended")
      return {
        text: live.status.reason ? sourceText(live.status.reason) : t("mobile.browser.status.ended"),
        action: "reconnect" as const,
      };
    return null;
  })();
  const canUseTab = ready && tab !== null;
  const showControls = allowed && support.view && tab !== null;
  const showNewTab = allowed && support.view && tab === null;
  const controlBottom = keyboardShown ? CONTROL_OFFSET : insets.bottom + CONTROL_OFFSET;

  useProvideBrowserSheetControls(agent.serverId, agent.id, {
    tabId: tab?.id ?? null,
    unseenTabIds: unseenTabs,
    canUseTab,
    openingTab,
    navigate,
    reload,
    loadUrl,
    openTab: () => void openTab(NEW_TAB_URL),
    closeTab: (closedId) => void closeTab(closedId),
    chooseTab: onChooseTab,
  });

  const runOption = (id: string) => {
    if (id === "trackpad") {
      void haptics.selection();
      const next = mode === "trackpad" ? "direct" : "trackpad";
      rememberedMode = next;
      setMode(next);
    } else if (id === "recenter") {
      void haptics.impact("soft");
      stage.current?.recenterPointer();
    } else if (id === "reload") {
      reload();
    } else if (id === "hand-back") {
      void handBack();
    }
  };
  const goBack = () => {
    void haptics.impact("soft");
    router.back();
  };
  const openHelp = () => {
    void haptics.impact("soft");
    NativeKeyboard.dismiss();
    router.push("/browser-help");
  };
  const titleView =
    choices.length > 0 ? (
      <MenuView
        actions={choices.map((choice) => ({
          id: choice.id,
          title: choice.name,
          state: choice.id === agent.id ? "on" : "off",
        }))}
        onPressAction={({ nativeEvent }) => {
          if (nativeEvent.event === agent.id || !choices.some((choice) => choice.id === nativeEvent.event)) return;
          void haptics.selection();
          onChooseAgent(nativeEvent.event);
        }}
        style={{ minWidth: 0, flexShrink: 1 }}
      >
        <GlassCapsule liquidGlass={liquidGlass} fallbackBackground={fieldBackground} height={TITLE_HEIGHT}>
          <View
            accessible
            accessibilityRole="button"
            accessibilityLabel={t("mobile.browser.switchAgent", { name: agent.name })}
            className="min-w-0 shrink flex-row items-center gap-2 pr-3.5 pl-2.5"
            style={{ height: TITLE_HEIGHT }}
          >
            <BloubAvatar
              agentId={agent.id}
              serverId={agent.serverId}
              hue={agent.avatarHue}
              color={agent.avatarColor}
              seed={agent.avatarSeed}
              size={28}
            />
            <Typography.Paragraph className="min-w-0 shrink" weight="semibold" numberOfLines={1}>
              {agent.name}
            </Typography.Paragraph>
            <ChevronsUpDown color={iconColor} size={16} />
          </View>
        </GlassCapsule>
      </MenuView>
    ) : (
      <View className="min-w-0 shrink flex-row items-center gap-2" accessibilityRole="header">
        <BloubAvatar
          agentId={agent.id}
          serverId={agent.serverId}
          hue={agent.avatarHue}
          color={agent.avatarColor}
          seed={agent.avatarSeed}
          size={28}
        />
        <Typography.Paragraph className="min-w-0 shrink" weight="semibold" numberOfLines={1}>
          {agent.name}
        </Typography.Paragraph>
      </View>
    );

  const openSheet = () => {
    void haptics.impact("soft");
    keyboardField.current?.blur();
    setExpanded(false);
    router.push({ pathname: "/browser-tabs/[agentId]", params: { agentId: agent.id, serverId: agent.serverId } });
  };

  const navigationButtons = (
    <>
      <BrowserControl
        grouped={landscape}
        accessibilityLabel={t("mobile.browser.previousPage")}
        fallbackBackground={fieldBackground}
        liquidGlassAvailable={liquidGlass}
        disabled={!canUseTab}
        hidden={!showControls}
        onPress={() => navigate("back")}
      >
        <ChevronLeft color={iconColor} size={24} style={MIRROR_IN_RTL} />
      </BrowserControl>
      <BrowserControl
        grouped={landscape}
        accessibilityLabel={t("mobile.browser.nextPage")}
        fallbackBackground={fieldBackground}
        liquidGlassAvailable={liquidGlass}
        disabled={!canUseTab}
        hidden={!showControls}
        onPress={() => navigate("forward")}
      >
        <ChevronRight color={iconColor} size={24} style={MIRROR_IN_RTL} />
      </BrowserControl>
    </>
  );
  const clipboardButton = (
    <HideableMenu hidden={!showControls}>
      <MenuView
        actions={clipboardActions}
        onPressAction={({ nativeEvent }) => {
          if (!ready) return;
          if (nativeEvent.event === "paste") void paste();
          else if (nativeEvent.event === "copy") void copy();
        }}
        style={{ height: CONTROL_SIZE, width: CONTROL_SIZE }}
      >
        <GlassCircle
          grouped={landscape}
          liquidGlass={liquidGlass}
          fallbackBackground={fieldBackground}
          hidden={!showControls}
        >
          <View
            accessible
            accessibilityRole="button"
            accessibilityLabel={t("mobile.browser.clipboard")}
            className="flex-1 items-center justify-center"
          >
            <ClipboardList color={iconColor} size={22} />
          </View>
        </GlassCircle>
      </MenuView>
    </HideableMenu>
  );
  const keyboardButton = (
    <BrowserControl
      grouped={landscape}
      selected={typing}
      accessibilityLabel={keyboardShown ? t("mobile.browser.keyboard.hide") : t("mobile.browser.keyboard.show")}
      fallbackBackground={fieldBackground}
      liquidGlassAvailable={liquidGlass}
      disabled={!ready}
      hidden={!showControls}
      onPress={toggleKeyboard}
    >
      <Keyboard color={typing ? String(keyboardIcon) : iconColor} size={22} />
    </BrowserControl>
  );
  const tabsButton = (
    <View>
      <BrowserControl
        grouped={landscape}
        accessibilityLabel={t("mobile.browser.tabs.button", { count: tabs.length })}
        fallbackBackground={fieldBackground}
        liquidGlassAvailable={liquidGlass}
        hidden={!showControls}
        accessibilityValue={unseenTabs.size > 0 ? { text: t("mobile.browser.tabs.openedInBackground") } : undefined}
        onPress={openSheet}
      >
        <View
          className="items-center justify-center"
          style={{ width: 22, height: 22, borderRadius: 6, borderWidth: 2, borderColor: iconColor }}
        >
          <Typography.Paragraph type="body-xs" weight="semibold">
            {format.number(tabs.length)}
          </Typography.Paragraph>
        </View>
      </BrowserControl>
      {showControls && unseenTabs.size > 0 ? (
        <View
          pointerEvents="none"
          className="absolute top-0 right-0 size-3 rounded-full border-2 border-background bg-accent"
        />
      ) : null}
    </View>
  );
  const toolbarRight = insets.right + 16 + (typing && shortStage ? 124 : 0);
  const typingInsets = typing
    ? {
        left: insets.left + 12,
        right: toolbarRight + 3 * CONTROL_SIZE + 16,
      }
    : null;

  return (
    <View className="flex-1 bg-background">
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <View
          style={{ flex: 1 }}
          onLayout={({ nativeEvent }) => setShortStage(nativeEvent.layout.height < insets.top + 132)}
        >
          <BrowserLiveStage
            typingInsets={typingInsets}
            ref={stage}
            image={live.image}
            frame={live.frame}
            cursor={live.cursor}
            mode={mode}
            drawnSequence={live.drawnSequence}
            send={ready ? sendFromPage : ignoreInput}
            accessibilityLabel={t("mobile.browser.liveView", { title: tab?.title || agent.name })}
          />
          {pageMenu ? (
            <MenuView
              ref={pageMenuView}
              actions={pageMenu.actions}
              onPressAction={({ nativeEvent }) => pageMenu.run.get(nativeEvent.event)?.()}
              onCloseMenu={() => setPageMenu(null)}
              style={{ position: "absolute", left: pageMenu.at.x, top: pageMenu.at.y, width: 1, height: 1 }}
            >
              <View style={{ width: 1, height: 1 }} />
            </MenuView>
          ) : null}
          {status ? (
            <View
              pointerEvents="box-none"
              className={`absolute inset-0 items-center justify-center gap-4 ${live.frame ? "bg-background/60" : ""}`}
              style={{ paddingLeft: insets.left + 32, paddingRight: insets.right + 32 }}
            >
              <Typography.Paragraph align="center" className="text-muted">
                {status.text}
              </Typography.Paragraph>
              {status.action === "reconnect" && online ? (
                <Button
                  variant="secondary"
                  onPress={() => {
                    void haptics.impact("soft");
                    onReconnect();
                  }}
                >
                  <Button.Label>{t("mobile.browser.reconnect")}</Button.Label>
                </Button>
              ) : null}
            </View>
          ) : null}
          {notice ? (
            <Animated.View
              key={notice}
              entering={reducedMotion ? undefined : FadeIn.duration(160)}
              exiting={reducedMotion ? undefined : FadeOut.duration(160)}
              pointerEvents="none"
              accessibilityLiveRegion="polite"
              className="absolute self-center rounded-full bg-control px-4 py-2"
              style={{ bottom: controlBottom + CONTROL_SIZE + 12 }}
            >
              <Typography.Paragraph type="body-sm">{notice}</Typography.Paragraph>
            </Animated.View>
          ) : null}
          {allowed && support.httpSignIn && tab && httpSignIn ? (
            <ScrollView
              keyboardShouldPersistTaps="handled"
              className="absolute inset-x-0"
              style={{ maxHeight: "100%", bottom: landscape ? 0 : controlBottom + CONTROL_SIZE + 12 }}
              contentContainerStyle={{
                paddingTop: landscape ? insets.top + 64 : 0,
                paddingBottom: landscape ? controlBottom + CONTROL_SIZE + 16 : 0,
                paddingLeft: insets.left + 16,
                paddingRight: insets.right + 16,
              }}
            >
              <BrowserHttpSignInCard
                key={`${tab.id}\n${httpSignIn.origin}`}
                site={urlHost(httpSignIn.origin) || httpSignIn.origin}
                refused={httpSignIn.refused}
                initialUsername={signInUsername.key === `${tab.id}\n${httpSignIn.origin}` ? signInUsername.value : ""}
                onUsernameChange={(value) => setSignInUsername({ key: `${tab.id}\n${httpSignIn.origin}`, value })}
                answer={async (value) => {
                  const prompt = { tabId: tab.id, origin: httpSignIn.origin };
                  if (value) setAnswering(prompt);
                  try {
                    await answerBrowserHttpSignIn(
                      agent.serverId,
                      value ? { tabId: tab.id, ...value } : { tabId: tab.id, cancel: true },
                    );
                  } finally {
                    if (value) setAnswering((current) => (current === prompt ? null : current));
                  }
                }}
              />
            </ScrollView>
          ) : null}
          <View
            pointerEvents="box-none"
            className="absolute inset-x-0"
            style={{ bottom: controlBottom, height: landscape ? CONTROL_SIZE + 8 : CONTROL_SIZE }}
          >
            {!landscape || showControls ? (
              <View
                pointerEvents="box-none"
                className={
                  landscape
                    ? "absolute inset-y-0 flex-row items-center"
                    : "absolute inset-0 flex-row items-center justify-between"
                }
                style={
                  landscape ? { right: toolbarRight } : { paddingLeft: insets.left + 16, paddingRight: toolbarRight }
                }
              >
                {landscape ? (
                  <GlassCapsule
                    liquidGlass={liquidGlass}
                    fallbackBackground={fieldBackground}
                    height={CONTROL_SIZE + 8}
                  >
                    <View className="flex-row items-center p-1">
                      {expanded && !keyboardShown ? (
                        <>
                          {navigationButtons}
                          {clipboardButton}
                          <View className="mx-1 h-6 w-px bg-grouped-border" />
                        </>
                      ) : null}
                      {tabsButton}
                      {keyboardShown ? clipboardButton : null}
                      {keyboardButton}
                      {!keyboardShown ? (
                        <BrowserControl
                          grouped
                          accessibilityLabel={
                            expanded ? t("mobile.browser.controls.hide") : t("mobile.browser.controls.show")
                          }
                          fallbackBackground={fieldBackground}
                          liquidGlassAvailable={liquidGlass}
                          onPress={() => {
                            void haptics.selection();
                            setExpanded((value) => !value);
                          }}
                        >
                          {expanded ? (
                            <ChevronDown size={22} color={iconColor} />
                          ) : (
                            <ChevronUp size={22} color={iconColor} />
                          )}
                        </BrowserControl>
                      ) : null}
                    </View>
                  </GlassCapsule>
                ) : (
                  <>
                    {navigationButtons}
                    {clipboardButton}
                    {keyboardButton}
                    {tabsButton}
                  </>
                )}
              </View>
            ) : null}
            <View pointerEvents="box-none" className="absolute inset-0 items-center justify-center">
              <ChatGlassButton
                accessibilityLabel={t("mobile.browser.tabs.new")}
                className="h-12 items-center justify-center px-5"
                fallbackBackground={fieldBackground}
                liquidGlassAvailable={liquidGlass}
                disabled={openingTab}
                hidden={!showNewTab}
                onPress={() => {
                  void haptics.impact("soft");
                  void openTab(NEW_TAB_URL);
                }}
              >
                <View className="flex-row items-center gap-2">
                  <Plus color={iconColor} size={20} />
                  <Typography.Paragraph weight="semibold">{t("mobile.browser.tabs.new")}</Typography.Paragraph>
                </View>
              </ChatGlassButton>
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>

      {isIOS ? (
        <>
          {typing ? null : (
            <Stack.Toolbar placement="left">
              <Stack.Toolbar.Button icon="chevron.backward" accessibilityLabel={t("common.back")} onPress={goBack} />
              <Stack.Toolbar.View hidesSharedBackground>
                <View
                  className="flex-row items-center"
                  style={{ height: NATIVE_BAR_HEIGHT, maxWidth: TITLE_MAX_WIDTH }}
                >
                  {titleView}
                </View>
              </Stack.Toolbar.View>
            </Stack.Toolbar>
          )}
          <Stack.Toolbar placement="right">
            <Stack.Toolbar.Button
              icon="questionmark.circle"
              accessibilityLabel={t("mobile.browser.help")}
              onPress={openHelp}
            />
            <Stack.Toolbar.Menu icon="ellipsis" accessibilityLabel={t("mobile.browser.options")}>
              {toolbarMenuItems(options, runOption)}
            </Stack.Toolbar.Menu>
          </Stack.Toolbar>
        </>
      ) : (
        <View
          className="absolute inset-x-0 z-20 flex-row items-center gap-3"
          pointerEvents="box-none"
          style={{ top: insets.top + CONTROL_OFFSET, paddingLeft: insets.left + 16, paddingRight: insets.right + 16 }}
        >
          {typing ? null : (
            <>
              <ChatGlassIconButton
                accessibilityLabel={t("common.back")}
                fallbackBackground={fieldBackground}
                liquidGlassAvailable={liquidGlass}
                onPress={goBack}
              >
                <ArrowLeft color={iconColor} size={24} style={MIRROR_IN_RTL} />
              </ChatGlassIconButton>
              {titleView}
            </>
          )}
          <View className="flex-1" />
          <ChatGlassIconButton
            accessibilityLabel={t("mobile.browser.help")}
            fallbackBackground={fieldBackground}
            liquidGlassAvailable={liquidGlass}
            onPress={openHelp}
          >
            <CircleQuestionMark color={iconColor} size={24} />
          </ChatGlassIconButton>
          <MenuView
            actions={options}
            onPressAction={({ nativeEvent }) => runOption(nativeEvent.event)}
            style={{ height: CONTROL_SIZE, width: CONTROL_SIZE }}
          >
            <GlassCircle liquidGlass={liquidGlass} fallbackBackground={fieldBackground}>
              <View
                accessible
                accessibilityRole="button"
                accessibilityLabel={t("mobile.browser.options")}
                className="flex-1 items-center justify-center"
              >
                <Ellipsis color={iconColor} size={24} />
              </View>
            </GlassCircle>
          </MenuView>
        </View>
      )}

      <BrowserKeyTarget ref={keyTarget} enabled={canUseTab && screenFocused} onKey={typeHardwareKey} />
      <TextInput
        ref={keyboardField}
        accessibilityLabel={t("mobile.browser.keyboard.field")}
        autoCapitalize="none"
        autoComplete="off"
        autoCorrect={false}
        disableFullscreenUI
        caretHidden
        contextMenuHidden
        importantForAutofill="no"
        keyboardAppearance={appearance}
        multiline
        smartInsertDelete={false}
        spellCheck={false}
        textContentType="none"
        style={{ position: "absolute", left: -100, top: 0, width: 1, height: 1, opacity: 0 }}
        onFocus={() => setKeyboardShown(true)}
        onBlur={() => setKeyboardShown(false)}
        onChangeText={(text) => {
          sendKeys(textChangeInputs(typed.current, text));
          typed.current = text;
          if (text.length > KEYBOARD_FIELD_MAX_LENGTH) {
            keyboardField.current?.clear();
            typed.current = "";
          }
        }}
        onKeyPress={(event: TextInputKeyPressEvent) => {
          if (event.nativeEvent.key === "Backspace" && typed.current === "") sendKeys(namedKeyInputs("Backspace"));
        }}
      />
    </View>
  );
}

function ignoreInput() {}

function leaveFirstBrowser() {
  if (router.canGoBack()) router.back();
}

function BrowserControl({
  grouped,
  selected,
  children,
  ...props
}: ComponentProps<typeof ChatGlassIconButton> & { grouped: boolean; selected?: boolean }) {
  if (!grouped) return <ChatGlassIconButton {...props}>{children}</ChatGlassIconButton>;
  return (
    <Pressable
      accessibilityLabel={props.accessibilityLabel}
      accessibilityValue={props.accessibilityValue}
      accessibilityRole="button"
      accessibilityState={{ disabled: props.disabled, selected }}
      disabled={props.disabled}
      className={
        selected ? "size-12 items-center justify-center rounded-full bg-accent" : "size-12 items-center justify-center"
      }
      style={({ pressed }) => ({ opacity: props.disabled ? 0.45 : pressed ? 0.55 : 1 })}
      onPress={props.onPress}
    >
      {children}
    </Pressable>
  );
}

function GlassCircle({
  grouped,
  liquidGlass,
  fallbackBackground,
  hidden = false,
  children,
}: {
  liquidGlass: boolean;
  fallbackBackground: ViewStyle["backgroundColor"];
  hidden?: boolean;
  grouped?: boolean;
  children: ReactNode;
}) {
  if (grouped) return <View style={{ width: CONTROL_SIZE, height: CONTROL_SIZE }}>{children}</View>;
  return (
    <GlassView
      glassEffectStyle={{ style: liquidGlass && !hidden ? "regular" : "none", animate: true, animationDuration: 0.2 }}
      style={{
        width: CONTROL_SIZE,
        height: CONTROL_SIZE,
        borderRadius: CONTROL_SIZE / 2,
        borderCurve: "continuous",
        overflow: "hidden",
        backgroundColor: "transparent",
      }}
    >
      {liquidGlass ? null : (
        <Animated.View
          pointerEvents="none"
          style={{
            position: "absolute",
            inset: 0,
            backgroundColor: fallbackBackground,
            opacity: hidden ? 0 : 1,
            ...FADE,
          }}
        />
      )}
      <Animated.View style={{ flex: 1, opacity: hidden ? 0 : 1, ...FADE }}>{children}</Animated.View>
    </GlassView>
  );
}

function GlassCapsule({
  liquidGlass,
  fallbackBackground,
  height,
  children,
}: {
  liquidGlass: boolean;
  fallbackBackground: ViewStyle["backgroundColor"];
  height: number;
  children: ReactNode;
}) {
  return (
    <GlassView
      glassEffectStyle={liquidGlass ? "regular" : "none"}
      style={{
        height,
        borderRadius: height / 2,
        borderCurve: "continuous",
        overflow: "hidden",
        flexShrink: 1,
        backgroundColor: liquidGlass ? "transparent" : fallbackBackground,
      }}
    >
      {children}
    </GlassView>
  );
}

function HideableMenu({ hidden, children }: { hidden: boolean; children: ReactNode }) {
  return (
    <View
      pointerEvents={hidden ? "none" : "auto"}
      accessibilityElementsHidden={hidden}
      importantForAccessibility={hidden ? "no-hide-descendants" : "auto"}
    >
      {children}
    </View>
  );
}

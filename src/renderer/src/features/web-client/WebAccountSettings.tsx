import { type AppAppearance, type AppThemePalette, isAppAppearance } from "@openbot/contracts/app-appearance";
import type { AppLanguage } from "@openbot/contracts/app-language";
import type { AvatarColor, CentralAuthUser, ServerSummary } from "@openbot/contracts/ipc";
import type { AppTextKey } from "@openbot/i18n";
import {
  Button,
  CreditCard,
  Gift,
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
  Keyboard,
  SettingsSection,
  SlidersHorizontal,
  Sparkles,
  SwitchField,
  Tabs,
  toast,
  UserRound,
} from "@openbot/ui";
import { documentColorScheme } from "@openbot/ui/document-color-scheme";
import { type FollowUpSettingsAction, FollowUpSettingsPanel } from "@openbot/ui/features/follow-ups/FollowUpsPanel";
import { ReferralPanel } from "@openbot/ui/features/referral/ReferralPanel";
import { createReferralStore, type ReferralCalls } from "@openbot/ui/features/referral/referral-store";
import { AppearanceSelect, appearanceSelectValue } from "@openbot/ui/features/settings/AppearanceSelect";
import { ACTION_SOUND_CHOICES, TASK_SOUND_CHOICES } from "@openbot/ui/features/settings/app-settings";
import { ChatBackgroundSetting } from "@openbot/ui/features/settings/ChatBackgroundSetting";
import { ChatBubbleStyleSelect } from "@openbot/ui/features/settings/ChatBubbleStyleSelect";
import { OwnChatColorTrigger } from "@openbot/ui/features/settings/ChatColorSetting";
import { LanguageSelect } from "@openbot/ui/features/settings/LanguageSelect";
import { NotificationMatrix, NotificationScopeTitle } from "@openbot/ui/features/settings/NotificationMatrix";
import { NotificationRules } from "@openbot/ui/features/settings/NotificationRules";
import { SendShortcutSelect } from "@openbot/ui/features/settings/SendShortcutSelect";
import { SettingsDialogShell, type SettingsPagePlacement } from "@openbot/ui/features/settings/SettingsDialogShell";
import { SettingsProfileTab } from "@openbot/ui/features/settings/SettingsProfileTab";
import { SidebarChatOrderSelect } from "@openbot/ui/features/settings/SidebarChatOrderSelect";
import { SoundChoiceSelect } from "@openbot/ui/features/settings/SoundChoiceSelect";
import { createSettingsProfileStore } from "@openbot/ui/features/settings/stores/profile-store";
import { TalkKeyRecorder } from "@openbot/ui/features/settings/TalkKeyRecorder";
import { TextStyleRows } from "@openbot/ui/features/settings/TextStyleRows";
import { useText } from "@openbot/ui/text";
import { createEffect, createSignal, onCleanup, Show } from "solid-js";
import { setShowAcpNotes, useShowAcpNotes } from "../../acp-notes-preference";
import { readActionSoundChoice, setActionSoundChoice } from "../../action-sounds";
import { setShowAgentSteps, useShowAgentSteps } from "../../agent-steps-preference";
import { setChatBubbleStyle, useChatBubbleStyle } from "../../chat-bubble-style-preference";
import { setCompactMessageActions, useCompactMessageActions } from "../../compact-message-actions-preference";
import { playSoundChoice, readTaskSound, setTaskSound } from "../../completion-sound";
import { webReportsEnabled } from "../../error-reports";
import { useLayout } from "../../layout";
import { currentDevicePlatform, setSendShortcutMode, useSendShortcutMode } from "../../send-shortcut-preference";
import { setTextStyle, useTextStyle } from "../../text-style-preference";
import { setVoiceTalkKey, useVoiceTalkKey } from "../conversation/voice-talk-key";
import { ChatBackdropSetting } from "../settings/ChatBackdropSetting";
import { type LiveVoiceAccountChoice, LiveVoiceAccountRow } from "../settings/LiveVoiceAccountRow";
import { MotionSwitches } from "../settings/MotionSwitches";
import { createProfileActivityStore } from "../settings/profile-activity-store";
import { renderProfileShareImage } from "../settings/profile-share-image";
import { SettingsKeyboardTab } from "../settings/SettingsKeyboardTab";
import type { UsagePort } from "../usage/usage-port";
import type { WebAccountCalls } from "./web-account";
import { sendWebAnalyticsChoice, setWebAnalyticsEnabled } from "./web-analytics";
import { setWebChatBackground, useWebChatBackground } from "./web-chat-background";
import { setWebGeminiLive, setWebLiveVoice, useWebGeminiLive, useWebLiveVoice } from "./web-live-voice";
import type { WebNotificationSettings } from "./web-notification-settings";

const TABS = ["profile", "preferences", "proactivity", "keyboard", "referral"] as const;
type WebAccountSettingsTab = (typeof TABS)[number];

const TAB_ITEMS = {
  profile: {
    titleKey: "settings.tab.profile.title",
    descriptionKey: "settings.tab.profile.description",
    icon: UserRound,
  },
  preferences: {
    titleKey: "webClient.settings.preferences.title",
    descriptionKey: "webClient.settings.preferences.description",
    icon: SlidersHorizontal,
  },
  proactivity: {
    titleKey: "followUps.title",
    descriptionKey: "followUps.intro",
    icon: Sparkles,
  },
  keyboard: {
    titleKey: "settings.tab.keyboard.title",
    descriptionKey: "settings.tab.keyboard.description",
    icon: Keyboard,
  },
  referral: {
    titleKey: "settings.tab.referral.title",
    descriptionKey: "settings.tab.referral.description",
    icon: Gift,
  },
} as const satisfies Record<
  WebAccountSettingsTab,
  { titleKey: AppTextKey; descriptionKey: AppTextKey; icon: typeof UserRound }
>;

export interface WebAccountSettingsProps {
  followUpSettings?: FollowUpSettingsAction | undefined;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  page: SettingsPagePlacement | undefined;
  account: CentralAuthUser;
  calls: WebAccountCalls;
  liveVoiceAccount?: LiveVoiceAccountChoice | undefined;
  language: AppLanguage;
  onChangeLanguage: (language: AppLanguage) => void;
  appearance: AppAppearance;
  palette: AppThemePalette | null;
  onChangeAppearance: (appearance: AppAppearance) => void;
  onOpenBilling: () => void;
  referral: ReferralCalls;
  onSignOut: () => Promise<void>;
  notifications: WebNotificationSettings;
  notificationFocusRequest?: { serverId: string; nonce: number } | null | undefined;
  keyboardFocusRequest?: number | null | undefined;
  followUpsFocusRequest?: number | null | undefined;
  extensionSignInReloadKey?: unknown;
  server: ServerSummary | undefined;
  usage: UsagePort;
}

export default function WebAccountSettings(props: WebAccountSettingsProps) {
  const [reportsEnabled, setReportsEnabled] = createSignal(webReportsEnabled());
  const { t, errorMessage } = useText();
  const saveChatColor = (color: AvatarColor | null) =>
    void props.calls
      .setChatColor(color)
      .catch((error: unknown) => toast.error(errorMessage(error, t("settings.preferences.saveFailed")), { error }));
  const [activeTab, setActiveTab] = createSignal<WebAccountSettingsTab>("profile");
  const profileActivity = createProfileActivityStore(
    () => props.open && props.server !== undefined && activeTab() === "profile",
    () => props.server,
    (stats) => renderProfileShareImage(props.account, stats),
    () => props.usage,
  );
  const [taskSound, setTaskSoundChoice] = createSignal(readTaskSound());
  const sendShortcutMode = useSendShortcutMode();
  const layout = useLayout();
  const showAgentSteps = useShowAgentSteps();
  const showAcpNotes = useShowAcpNotes();
  const compactMessageActions = useCompactMessageActions();
  const bubbleStyle = useChatBubbleStyle();
  const chatBackground = useWebChatBackground();
  const textStyle = useTextStyle();
  const webLiveVoice = useWebLiveVoice();
  const webGeminiLive = useWebGeminiLive();
  const talkKey = useVoiceTalkKey();
  const [soundChoice, setSoundChoice] = createSignal(readActionSoundChoice());
  const readSoundSettings = () => {
    setTaskSoundChoice(readTaskSound());
    setSoundChoice(readActionSoundChoice());
  };
  window.addEventListener("storage", readSoundSettings);
  onCleanup(() => window.removeEventListener("storage", readSoundSettings));
  let modalElement: HTMLElement | undefined;

  const profile = createSettingsProfileStore(
    {
      get open() {
        return props.open;
      },
      get account() {
        return props.account;
      },
      onUpdateAccountName: (name) => props.calls.updateName(name),
      onUpdateAccountAvatar: (image) => props.calls.updateAvatar(image),
      onListAccountSessions: () => props.calls.listSessions(),
      onRevokeAccountSession: (sessionId) => props.calls.revokeSession(sessionId),
    },
    () => activeTab() === "profile",
  );
  const extensionSignIn = {
    snoozedUntil: () => props.calls.listExtensionSignIns().then((listed) => listed.snoozedUntil),
    unsnooze: () => props.calls.unsnoozeExtensionSignIn(),
  };
  const referral = createReferralStore(
    () => props.referral,
    () => props.open && activeTab() === "referral",
  );
  const navItem = () => TAB_ITEMS[activeTab()];
  const visibleTabs = () => TABS.filter((tab) => tab !== "proactivity" || props.followUpSettings !== undefined);
  const openFocusRequest = () => (props.open ? (props.notificationFocusRequest ?? null) : null);
  const focusOnRules = (serverId: string) =>
    props.notifications.rules.servers().some((server) => server.id === serverId);
  const rulesFocus = () => {
    const request = openFocusRequest();
    return request && focusOnRules(request.serverId) ? request : null;
  };
  const matrixFocus = () => {
    const request = openFocusRequest();
    return request && !focusOnRules(request.serverId) ? request : null;
  };
  createEffect(
    () => (props.open ? props.notificationFocusRequest : null),
    (request) => {
      if (request) setActiveTab("preferences");
    },
  );
  createEffect(
    () => (props.open ? props.keyboardFocusRequest : null),
    (request) => {
      if (request) setActiveTab("keyboard");
    },
  );
  createEffect(
    () => (props.open ? props.followUpsFocusRequest : null),
    (request) => {
      if (request) setActiveTab("proactivity");
    },
  );
  createEffect(
    () => activeTab() === "proactivity" && !props.followUpSettings,
    (unavailable) => {
      if (unavailable) setActiveTab("preferences");
    },
  );

  return (
    <Tabs.Root
      value={activeTab()}
      onChange={(value: string) => {
        const tab = visibleTabs().find((candidate) => candidate === value);
        if (tab) setActiveTab(tab);
      }}
      orientation="vertical"
      activationMode="automatic"
      class="settings-modal-tabs-root"
    >
      <SettingsDialogShell
        class="app-settings-modal-shell"
        open={props.open}
        page={props.page}
        title={t(navItem().titleKey)}
        description={t(navItem().descriptionKey)}
        contentKey={activeTab()}
        onContentElement={(element) => (modalElement = element)}
        sidebar={
          <>
            <Tabs.List class="settings-modal-nav" aria-label={t("settings.sections.label")}>
              {visibleTabs().map((tab) => {
                const item = TAB_ITEMS[tab];
                const NavIcon = item.icon;
                return (
                  <Tabs.Trigger
                    class="settings-modal-nav-item"
                    value={tab}
                    aria-current={activeTab() === tab ? "page" : undefined}
                  >
                    <NavIcon aria-hidden="true" />
                    <span>{t(item.titleKey)}</span>
                  </Tabs.Trigger>
                );
              })}
            </Tabs.List>
            <div class="settings-modal-nav">
              <Button
                variant="ghost"
                type="button"
                class="settings-modal-nav-item"
                onClick={() => {
                  props.onOpenChange(false);
                  props.onOpenBilling();
                }}
              >
                <CreditCard aria-hidden="true" />
                <span>{t("account.menu.billing")}</span>
              </Button>
            </div>
          </>
        }
      >
        <Tabs.Content value="profile" class="settings-modal-tab-panel profile-panel" data-tab="profile">
          <SettingsProfileTab
            store={profile}
            account={props.account}
            activity={props.server ? profileActivity : undefined}
            canListSessions
            canRevokeSession
            onSignOut={props.onSignOut}
            accountDeletion={props.calls.accountDeletion}
            extensionSignIn={extensionSignIn}
            extensionSignInReloadKey={props.extensionSignInReloadKey}
          />
        </Tabs.Content>

        <Show when={props.followUpSettings}>
          {(settings) => (
            <Tabs.Content value="proactivity" class="settings-modal-tab-panel" data-tab="proactivity">
              <FollowUpSettingsPanel settings={settings()} selectMount={modalElement} />
            </Tabs.Content>
          )}
        </Show>

        <Tabs.Content value="keyboard" class="settings-modal-tab-panel" data-tab="keyboard">
          <SettingsKeyboardTab />
        </Tabs.Content>

        <Tabs.Content value="referral" class="settings-modal-tab-panel" data-tab="referral">
          <ReferralPanel store={referral} available />
        </Tabs.Content>

        <Tabs.Content value="preferences" class="settings-modal-tab-panel" data-tab="preferences">
          <SettingsSection title={t("settings.appBehavior.title")}>
            <ItemGroup class="settings-modal-card">
              <Item class="settings-modal-row">
                <ItemContent>
                  <ItemTitle>{t("settings.sendShortcut.title")}</ItemTitle>
                  <ItemDescription>{t("settings.sendShortcut.description")}</ItemDescription>
                </ItemContent>
                <ItemActions>
                  <SendShortcutSelect
                    value={sendShortcutMode()}
                    onChange={(mode) => setSendShortcutMode(mode)}
                    devicePlatform={currentDevicePlatform()}
                    {...(modalElement ? { mount: modalElement } : {})}
                  />
                </ItemActions>
              </Item>
              <Item class="settings-modal-row">
                <ItemContent>
                  <ItemTitle>{t("sidebar.order.title")}</ItemTitle>
                  <ItemDescription>{t("settings.chatOrder.description")}</ItemDescription>
                </ItemContent>
                <ItemActions>
                  <SidebarChatOrderSelect
                    value={layout.sidebarChatOrder()}
                    onChange={layout.setSidebarChatOrder}
                    {...(modalElement ? { mount: modalElement } : {})}
                  />
                </ItemActions>
              </Item>
              <SwitchField
                checked={showAgentSteps()}
                onChange={(checked) => setShowAgentSteps(checked)}
                label={t("settings.showAgentSteps.title")}
                description={t("settings.showAgentSteps.description")}
              />
              <SwitchField
                checked={showAcpNotes()}
                onChange={setShowAcpNotes}
                label={t("settings.showAcpNotes.title")}
                description={t("settings.showAcpNotes.description")}
              />
              <SwitchField
                checked={compactMessageActions()}
                onChange={(checked) => setCompactMessageActions(checked)}
                label={t("settings.compactMessageActions.title")}
                description={t("settings.compactMessageActions.description")}
              />
              <Item class="settings-modal-row">
                <ItemContent>
                  <ItemTitle>{t("settings.language.title")}</ItemTitle>
                  <ItemDescription>{t("settings.language.description")}</ItemDescription>
                </ItemContent>
                <ItemActions>
                  <LanguageSelect
                    value={props.language}
                    onChange={props.onChangeLanguage}
                    {...(modalElement ? { mount: modalElement } : {})}
                  />
                </ItemActions>
              </Item>
              <Item class="settings-modal-row">
                <ItemContent>
                  <ItemTitle>{t("settings.appearance.theme.title")}</ItemTitle>
                  <ItemDescription>{t("settings.appearance.theme.description")}</ItemDescription>
                </ItemContent>
                <ItemActions>
                  <AppearanceSelect
                    value={appearanceSelectValue({ appearance: props.appearance, palette: props.palette?.id ?? null })}
                    palettes={props.palette ? [props.palette] : []}
                    onChange={(value) => {
                      if (isAppAppearance(value)) props.onChangeAppearance(value);
                    }}
                    {...(modalElement ? { mount: modalElement } : {})}
                  />
                </ItemActions>
              </Item>
              <Item class="settings-modal-row">
                <ItemContent>
                  <ItemTitle>{t("settings.chatColor.title")}</ItemTitle>
                  <ItemDescription>{t("settings.chatColor.description")}</ItemDescription>
                </ItemContent>
                <ItemActions>
                  <OwnChatColorTrigger value={props.account.chatColor ?? null} onChange={saveChatColor} />
                </ItemActions>
              </Item>
              <Item class="settings-modal-row">
                <ItemContent>
                  <ItemTitle>{t("settings.bubbleStyle.title")}</ItemTitle>
                  <ItemDescription>{t("settings.bubbleStyle.description")}</ItemDescription>
                </ItemContent>
                <ItemActions>
                  <ChatBubbleStyleSelect
                    value={bubbleStyle()}
                    onChange={setChatBubbleStyle}
                    {...(modalElement ? { mount: modalElement } : {})}
                  />
                </ItemActions>
              </Item>
              <Item class="settings-modal-row">
                <ItemContent>
                  <ItemTitle>{t("settings.chatBackground.title")}</ItemTitle>
                  <ItemDescription>{t("settings.chatBackground.description")}</ItemDescription>
                </ItemContent>
                <ItemActions>
                  <ChatBackgroundSetting
                    scheme={documentColorScheme()}
                    light={chatBackground().chatBackgroundLight}
                    dark={chatBackground().chatBackgroundDark}
                    onChange={setWebChatBackground}
                  />
                </ItemActions>
              </Item>
              <TextStyleRows
                value={textStyle()}
                onChange={setTextStyle}
                {...(modalElement ? { mount: modalElement } : {})}
              />
              <Item class="settings-modal-row">
                <ItemContent>
                  <ItemTitle>{t("settings.chatBackdrop.title")}</ItemTitle>
                  <ItemDescription>{t("settings.chatBackdrop.description")}</ItemDescription>
                </ItemContent>
                <ItemActions>
                  <ChatBackdropSetting {...(modalElement ? { mount: modalElement } : {})} />
                </ItemActions>
              </Item>
              <MotionSwitches />
            </ItemGroup>
          </SettingsSection>
          <SettingsSection title={t("settings.voice.talk.section")}>
            <ItemGroup class="settings-modal-card">
              <Item class="settings-modal-row">
                <ItemContent>
                  <ItemTitle>{t("settings.voice.talkKey.title")}</ItemTitle>
                  <ItemDescription>{t("settings.voice.talkKey.description")}</ItemDescription>
                </ItemContent>
                <ItemActions>
                  <TalkKeyRecorder binding={talkKey()} onChange={(key) => setVoiceTalkKey(key, talkKey().platform)} />
                </ItemActions>
              </Item>
            </ItemGroup>
          </SettingsSection>
          <SettingsSection title={t("settings.voice.live.section")}>
            <ItemGroup class="settings-modal-card">
              <SwitchField
                checked={webLiveVoice()}
                onChange={(checked) => setWebLiveVoice(checked)}
                label={t("settings.voice.speech.codexLive.title")}
                description={t("settings.voice.speech.codexLive.serverDescription")}
              />
              <Show when={props.liveVoiceAccount}>
                {(choice) => (
                  <LiveVoiceAccountRow choice={choice()} disabled={!webLiveVoice()} selectMount={modalElement} />
                )}
              </Show>
              <SwitchField
                checked={webGeminiLive()}
                onChange={(checked) => setWebGeminiLive(checked)}
                label={t("settings.voice.geminiLive.title")}
                description={t("settings.voice.geminiLive.serverDescription")}
              />
            </ItemGroup>
          </SettingsSection>
          <SettingsSection title={t("settings.analytics.title")}>
            <ItemGroup class="settings-modal-card">
              <SwitchField
                checked={reportsEnabled()}
                onChange={(value) => {
                  setReportsEnabled(setWebAnalyticsEnabled(value));
                  sendWebAnalyticsChoice(props.calls)
                    .then(() => setReportsEnabled(webReportsEnabled()))
                    .catch(() => undefined);
                }}
                label={t("settings.analytics.title")}
                description={t("settings.analytics.webDescription")}
              />
            </ItemGroup>
          </SettingsSection>
          <Show when={props.notifications.rules.servers().length > 0}>
            <NotificationRules
              servers={props.notifications.rules.servers()}
              defaults={props.notifications.rules.defaults()}
              onlyMyAgentsAvailable={props.notifications.rules.onlyMyAgentsAvailable()}
              onSetDefaults={props.notifications.rules.setDefaults}
              onSetException={props.notifications.rules.setException}
              onRemoveException={props.notifications.rules.removeException}
              onRetry={props.notifications.rules.retry}
              focusRequest={rulesFocus()}
              menuMount={modalElement}
            />
          </Show>
          <Show when={props.notifications.matrixServers().length > 0}>
            <SettingsSection
              title={
                <NotificationScopeTitle
                  title={t("settings.notifications.whatYouHear")}
                  scope="settings.notifications.allDevices"
                />
              }
              description={
                props.notifications.rules.servers().length > 0
                  ? t("settings.notificationRules.olderServers")
                  : undefined
              }
            >
              <NotificationMatrix
                servers={props.notifications.matrixServers()}
                device="browser"
                onSetServerLevel={props.notifications.setServerLevel}
                onSetAgentLevel={props.notifications.setAgentLevel}
                onMute={props.notifications.mute}
                onUnmute={props.notifications.unmute}
                onRetry={props.notifications.retry}
                focusRequest={matrixFocus()}
                menuMount={modalElement}
              />
            </SettingsSection>
          </Show>
          <SettingsSection title={t("settings.notifications.thisBrowser")}>
            <ItemGroup class="settings-modal-card">
              <Item class="settings-modal-row">
                <ItemContent>
                  <ItemTitle>{t("settings.taskSound.title")}</ItemTitle>
                  <ItemDescription>{t("settings.taskSound.description")}</ItemDescription>
                </ItemContent>
                <ItemActions>
                  <SoundChoiceSelect
                    label={t("settings.taskSound.title")}
                    choices={TASK_SOUND_CHOICES}
                    value={taskSound()}
                    onChange={(value) => {
                      setTaskSoundChoice(value);
                      setTaskSound(value);
                      playSoundChoice(value);
                    }}
                    onPreview={playSoundChoice}
                    mount={modalElement}
                  />
                </ItemActions>
              </Item>
              <Item class="settings-modal-row">
                <ItemContent>
                  <ItemTitle>{t("settings.soundFeedback.title")}</ItemTitle>
                  <ItemDescription>{t("settings.soundFeedback.description")}</ItemDescription>
                </ItemContent>
                <ItemActions>
                  <SoundChoiceSelect
                    label={t("settings.soundFeedback.title")}
                    choices={ACTION_SOUND_CHOICES}
                    value={soundChoice()}
                    onChange={(value) => {
                      setSoundChoice(value);
                      setActionSoundChoice(value);
                    }}
                    onPreview={playSoundChoice}
                    mount={modalElement}
                  />
                </ItemActions>
              </Item>
            </ItemGroup>
          </SettingsSection>
        </Tabs.Content>
      </SettingsDialogShell>
    </Tabs.Root>
  );
}

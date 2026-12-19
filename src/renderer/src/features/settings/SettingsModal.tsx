import type { CreditsState } from "@openbot/contracts/credits";
import type {
  AccountSession,
  AppInfo,
  AvatarColor,
  AvatarImageInput,
  BillingDesktopApi,
  CentralAuthUser,
  CreditsDesktopApi,
  DynamicIslandGeometry,
  HostedServersDesktopApi,
  LicenseDesktopApi,
  MobileConnectedDevice,
  MobileConnectLink,
  MobileConnectTicket,
  ReferralDesktopApi,
  RemoteNetworkRoute,
  RemoteNetworkRouteState,
  ServerNotificationLevel,
  ServerSummary,
  UpdateStatus,
} from "@openbot/contracts/ipc";
import {
  Alert,
  AlertActions,
  AlertContent,
  AlertDescription,
  AlertIcon,
  Button,
  Tabs,
  TriangleAlert,
} from "@openbot/ui";
import { BillingPanel } from "@openbot/ui/features/billing/BillingPanel";
import { createBillingStore } from "@openbot/ui/features/billing/billing-store";
import { LicenseSection } from "@openbot/ui/features/billing/LicenseSection";
import { createLicenseStore } from "@openbot/ui/features/billing/license-store";
import { CreditActivitySection } from "@openbot/ui/features/credits/CreditActivitySection";
import { CreditsSection } from "@openbot/ui/features/credits/CreditsSection";
import { createCreditsStore } from "@openbot/ui/features/credits/credits-store";
import { type FollowUpSettingsAction, FollowUpSettingsPanel } from "@openbot/ui/features/follow-ups/FollowUpsPanel";
import { ReferralPanel } from "@openbot/ui/features/referral/ReferralPanel";
import { createReferralStore } from "@openbot/ui/features/referral/referral-store";
import type { AccountDeletionCalls } from "@openbot/ui/features/settings/AccountDeletionRow";
import type { GeneralSettingsValue } from "@openbot/ui/features/settings/app-settings";
import type { ExtensionSignInSnoozeCalls } from "@openbot/ui/features/settings/ExtensionSignInSnoozeRow";
import {
  SettingsDialogShell,
  SettingsNavGroupLabel,
  type SettingsPagePlacement,
} from "@openbot/ui/features/settings/SettingsDialogShell";
import type { MobileInstallRequest } from "@openbot/ui/features/settings/SettingsMobileConnectTab";
import { SettingsMobileConnectTab } from "@openbot/ui/features/settings/SettingsMobileConnectTab";
import { SettingsProfileTab } from "@openbot/ui/features/settings/SettingsProfileTab";
import { SettingsUpdatesTab } from "@openbot/ui/features/settings/SettingsUpdatesTab";
import { createSettingsHostedServersStore } from "@openbot/ui/features/settings/stores/hosted-servers-store";
import { createSettingsMobileConnectStore } from "@openbot/ui/features/settings/stores/mobile-connect-store";
import { createSettingsProfileStore } from "@openbot/ui/features/settings/stores/profile-store";
import { createSettingsUpdatesStore } from "@openbot/ui/features/settings/stores/updates-store";
import { createEffect, createSignal, Show, untrack } from "solid-js";
import { useI18n } from "../../i18n-context";
import { ComputerUseSetup } from "../computer-use/ComputerUseSetup";
import { DefaultServerRecovery } from "../servers/DefaultServerRecovery";
import type { CodexLiveAccess } from "../speech/codex-live-access";
import type { LiveVoiceAccountChoice } from "./LiveVoiceAccountRow";
import { licenseContactUs, trackLicenseEvent } from "./license-analytics";
import { createNotificationLevelsStore } from "./notification-levels-store";
import { createNotificationRulesStore, serverKeepsNotificationRules } from "./notification-rules-store";
import { createProfileActivityStore } from "./profile-activity-store";
import { renderProfileShareImage } from "./profile-share-image";
import { type AgentDockSettingsModel, SettingsAgentDockTab } from "./SettingsAgentDockTab";
import { SettingsDynamicIslandTab } from "./SettingsDynamicIslandTab";
import { SettingsGeneralTab, type TelemetrySwitchValue } from "./SettingsGeneralTab";
import { SettingsKeyboardTab } from "./SettingsKeyboardTab";
import { SettingsNotificationsTab } from "./SettingsNotificationsTab";
import { SettingsVoiceTab } from "./SettingsVoiceTab";
import { dynamicIslandSettingsShown, navItem, navItems, type SettingsTab, settingsTabShown } from "./settings-tabs";
import { createSettingsVoiceStore } from "./settings-voice-store";

export interface SettingsModalProps {
  followUpSettings?: FollowUpSettingsAction | undefined;
  open: boolean;
  value: GeneralSettingsValue;
  onValueChange: (value: GeneralSettingsValue) => void;
  preferencesLoadFailed?: boolean;
  onRetryPreferencesLoad?: () => void;
  telemetry?: TelemetrySwitchValue | undefined;
  appInfo: AppInfo | null;
  chatWindow?: boolean;
  builtInDisplayGeometry?: DynamicIslandGeometry | undefined;
  agentDock?: AgentDockSettingsModel | undefined;
  servers?: readonly ServerSummary[];
  activeServer?: ServerSummary | undefined;
  onSetServerNotificationLevel?: ((serverId: string, level: ServerNotificationLevel) => Promise<void>) | undefined;
  onSetServerMuted?: ((serverId: string, muted: boolean, durationMs?: number) => Promise<void>) | undefined;
  notificationFocusRequest?: { serverId: string; nonce: number } | null | undefined;
  updateStatus: UpdateStatus;
  onUpdateAction: () => Promise<void>;
  onOpenWhatsNew?: (() => void) | undefined;
  onCancelScheduledRestart?: () => Promise<void>;
  onRestartWhenIdle?: () => Promise<void>;
  onCancelIdleRestart?: () => Promise<void>;
  onRestartNow?: () => Promise<void>;
  account: CentralAuthUser;
  onUpdateAccountName: (name: string) => Promise<void>;
  onUpdateAccountAvatar: (image: AvatarImageInput | null) => Promise<void>;
  onSetChatColor: (color: AvatarColor | null) => Promise<void>;
  onCreateMobileConnect?: () => Promise<MobileConnectTicket>;
  onCancelMobileConnect?: () => Promise<void>;
  onGetMobileConnectLink?: () => Promise<MobileConnectLink | null>;
  onCreateMobileConnectLink?: () => Promise<MobileConnectLink>;
  onRevokeMobileConnectLink?: () => Promise<void>;
  onListMobileConnectedDevices?: () => Promise<MobileConnectedDevice[]>;
  onRevokeMobileConnectedDevice?: (sessionId: string) => Promise<void>;
  onGetRemoteNetworkRoute?: () => Promise<RemoteNetworkRouteState>;
  onSetRemoteNetworkRoute?: (route: RemoteNetworkRoute) => Promise<RemoteNetworkRouteState>;
  onListAccountSessions?: () => Promise<AccountSession[]>;
  onRevokeAccountSession?: (sessionId: string) => Promise<void>;
  accountDeletion?: AccountDeletionCalls | undefined;
  onSignOut?: (() => Promise<void>) | undefined;
  extensionSignIn?: ExtensionSignInSnoozeCalls | undefined;
  extensionSignInReloadKey?: unknown;
  processAvatarFile?: (file: File) => Promise<AvatarImageInput>;
  billingApi?: BillingDesktopApi;
  referralApi?: ReferralDesktopApi | undefined;
  licenseApi?: LicenseDesktopApi | undefined;
  creditsApi?: CreditsDesktopApi | undefined;
  creditsChanges?: number | undefined;
  onCreditsChange?: ((credits: CreditsState) => void) | undefined;
  onBuyCredits?: ((serverId: string | null) => void) | undefined;
  onContactUs?: (() => void) | undefined;
  hostedServersApi?: HostedServersDesktopApi | undefined;
  onAddHostedServer?: (() => void) | undefined;
  codexLiveAccess?: CodexLiveAccess | undefined;
  liveVoiceAccount?: LiveVoiceAccountChoice | undefined;
  onConnectCodex?: (() => void) | undefined;
  hostedServerDeleteRequest?: { serverId: string; nonce: number } | null;
  mobileInstallRequest?: MobileInstallRequest | null;
  onMobileInstallRequestHandled?: (() => void) | undefined;
  onTestNotification?: () => void | Promise<void>;
  onOpenNotificationSettings?: () => void | Promise<void>;
  restoreFocusTarget?: HTMLElement | null;
  initialTab?: SettingsTab | undefined;
  openTab?: SettingsTab | undefined;
  openRequest?: number;
  page: SettingsPagePlacement | undefined;
}

export function SettingsModal(props: SettingsModalProps) {
  const i18n = useI18n();
  const [activeTab, setActiveTab] = createSignal<SettingsTab>(
    untrack(() => (props.initialTab === "hosted-servers" ? "billing" : props.initialTab)) ?? "general",
  );
  let modalElement: HTMLElement | undefined;
  const profile = createSettingsProfileStore(props, () => activeTab() === "profile");
  const profileActivity = createProfileActivityStore(
    () => props.open && activeTab() === "profile",
    () => props.activeServer,
    (stats) => renderProfileShareImage(props.account, stats),
  );
  const pairingServer = () =>
    props.servers?.find((server) => server.mobileConnectAvailable) ??
    props.servers?.find((server) => server.kind === "local");
  const canPairPhone = () => !props.servers || !!pairingServer();
  const pairingKey = () => JSON.stringify([props.account.id, props.activeServer?.id, pairingServer()?.id]);
  const pairingDescription = () => {
    const server = pairingServer();
    if (server) return i18n.t("server.local.pairingHost", { name: server.name });
    return props.servers ? i18n.t("server.local.pairingUnavailable") : undefined;
  };
  const updates = createSettingsUpdatesStore(props);
  const billing = createBillingStore(
    () => props.billingApi,
    () => props.open && activeTab() === "billing",
  );
  const referral = createReferralStore(
    () => props.referralApi,
    () => props.open && activeTab() === "referral",
  );
  const license = createLicenseStore(
    () => props.licenseApi,
    () => props.open && activeTab() === "billing",
    trackLicenseEvent,
  );
  const credits = createCreditsStore(
    () => props.creditsApi,
    () => props.open && activeTab() === "billing",
    (state) => props.onCreditsChange?.(state),
    { activity: true },
  );
  createEffect(
    () => props.creditsChanges ?? 0,
    (changes) => {
      if (changes > 0 && untrack(() => props.open && activeTab() === "billing")) void credits.load();
    },
  );
  const hostedServers = createSettingsHostedServersStore(props, () => activeTab() === "billing");
  const voice = createSettingsVoiceStore(() => props.open && activeTab() === "voice");
  const notificationLevels = createNotificationLevelsStore({
    visible: () => props.open && activeTab() === "notifications",
    servers: () => (props.servers ?? []).filter((server) => !serverKeepsNotificationRules(server)),
  });
  const notificationRules = createNotificationRulesStore({
    visible: () => props.open && activeTab() === "notifications",
    servers: () => props.servers ?? [],
  });
  let handledHostedServerDeleteNonce = 0;
  createEffect(
    () => (props.open ? props.hostedServerDeleteRequest : null),
    (request) => {
      if (!request || request.nonce === handledHostedServerDeleteNonce) return;
      handledHostedServerDeleteNonce = request.nonce;
      hostedServers.requestDeleteById(request.serverId);
    },
  );

  const dynamicIslandShown = () => dynamicIslandSettingsShown(props.appInfo?.platform, props.chatWindow === true);
  createEffect(
    () => (props.open && props.openTab ? { tab: props.openTab, request: props.openRequest } : undefined),
    (target) => {
      if (target) setActiveTab(target.tab === "hosted-servers" ? "billing" : target.tab);
    },
  );
  const agentDockShown = () =>
    settingsTabShown("agent-dock", { platform: props.appInfo?.platform, chatWindow: props.chatWindow === true }) &&
    props.agentDock !== undefined;
  createEffect(
    () => activeTab() === "proactivity" && !props.followUpSettings,
    (unavailable) => {
      if (unavailable) setActiveTab("general");
    },
  );
  const visibleNavItems = () =>
    navItems.filter(
      (item) =>
        settingsTabShown(item.value, {
          platform: props.appInfo?.platform,
          chatWindow: props.chatWindow === true,
          proactivity: props.followUpSettings !== undefined,
        }) &&
        (item.value !== "agent-dock" || props.agentDock !== undefined),
    );

  const title = () => i18n.t(navItem(activeTab()).titleKey);
  const description = () => i18n.t(navItem(activeTab()).descriptionKey);

  const tabsProps = {
    get value() {
      return activeTab();
    },
    onChange(value: string) {
      const item = visibleNavItems().find((candidate) => candidate.value === value);
      if (item) setActiveTab(item.value);
    },
    orientation: "vertical" as const,
    activationMode: "automatic" as const,
  };

  const preferencesLoadError = () => (
    <Show when={props.preferencesLoadFailed}>
      <Alert tone="danger" role="alert" report={{ operation: "settings", source: "system", cause_code: "unknown" }}>
        <AlertIcon>
          <TriangleAlert aria-hidden="true" />
        </AlertIcon>
        <AlertContent>
          <AlertDescription>{i18n.t("settings.preferences.loadFailed")}</AlertDescription>
        </AlertContent>
        <Show when={props.onRetryPreferencesLoad}>
          {(retry) => (
            <AlertActions>
              <Button type="button" variant="outline" size="sm" onClick={() => retry()()}>
                {i18n.t("common.retry")}
              </Button>
            </AlertActions>
          )}
        </Show>
      </Alert>
    </Show>
  );

  function updateSetting<Key extends keyof GeneralSettingsValue>(key: Key, value: GeneralSettingsValue[Key]): void {
    props.onValueChange({ ...props.value, [key]: value });
  }

  function updateSettings(patch: Partial<GeneralSettingsValue>): void {
    props.onValueChange({ ...props.value, ...patch });
  }

  return (
    <Tabs.Root {...tabsProps} class="settings-modal-tabs-root">
      <SettingsDialogShell
        class="app-settings-modal-shell"
        page={props.page}
        open={props.open}
        title={title()}
        description={description()}
        contentKey={activeTab()}
        restoreFocusTarget={props.restoreFocusTarget}
        onContentElement={(element) => (modalElement = element)}
        sidebar={
          <Tabs.List class="settings-modal-nav" aria-label={i18n.t("settings.sections.label")}>
            {visibleNavItems().map((item, index, items) => {
              const NavIcon = item.icon;
              const group = item.group !== items[index - 1]?.group ? item.group : undefined;
              return (
                <>
                  {group ? <SettingsNavGroupLabel label={i18n.t(group)} /> : null}
                  <Tabs.Trigger
                    class="settings-modal-nav-item"
                    value={item.value}
                    aria-current={activeTab() === item.value ? "page" : undefined}
                  >
                    <NavIcon aria-hidden="true" />
                    <span>{i18n.t(item.titleKey)}</span>
                  </Tabs.Trigger>
                </>
              );
            })}
          </Tabs.List>
        }
      >
        <Tabs.Content value="general" class="settings-modal-tab-panel" data-tab="general">
          {preferencesLoadError()}
          <Show when={props.servers && !props.servers.some((server) => server.kind === "local")}>
            <DefaultServerRecovery />
          </Show>
          <SettingsGeneralTab
            part="general"
            telemetry={props.telemetry}
            value={props.value}
            variant={props.appInfo?.variant ?? "production"}
            platform={props.appInfo?.platform}
            onUpdateSetting={updateSetting}
            onUpdateSettings={updateSettings}
            selectMount={modalElement}
            chatColor={props.account.chatColor ?? null}
            onSetChatColor={props.onSetChatColor}
          />
        </Tabs.Content>

        <Tabs.Content value="appearance" class="settings-modal-tab-panel" data-tab="appearance">
          {preferencesLoadError()}
          <SettingsGeneralTab
            part="appearance"
            value={props.value}
            variant={props.appInfo?.variant ?? "production"}
            platform={props.appInfo?.platform}
            onUpdateSetting={updateSetting}
            onUpdateSettings={updateSettings}
            selectMount={modalElement}
            chatColor={props.account.chatColor ?? null}
            onSetChatColor={props.onSetChatColor}
          />
        </Tabs.Content>

        <Tabs.Content value="app-behavior" class="settings-modal-tab-panel" data-tab="app-behavior">
          {preferencesLoadError()}
          <SettingsGeneralTab
            part="app-behavior"
            value={props.value}
            variant={props.appInfo?.variant ?? "production"}
            platform={props.appInfo?.platform}
            onUpdateSetting={updateSetting}
            onUpdateSettings={updateSettings}
            selectMount={modalElement}
            chatColor={props.account.chatColor ?? null}
            onSetChatColor={props.onSetChatColor}
          />
        </Tabs.Content>

        <Show when={props.followUpSettings}>
          {(settings) => (
            <Tabs.Content value="proactivity" class="settings-modal-tab-panel" data-tab="proactivity">
              <FollowUpSettingsPanel settings={settings()} selectMount={modalElement} />
            </Tabs.Content>
          )}
        </Show>

        <Tabs.Content value="notifications" class="settings-modal-tab-panel" data-tab="notifications">
          {preferencesLoadError()}
          <SettingsNotificationsTab
            value={props.value}
            onUpdateSetting={updateSetting}
            onUpdateSettings={updateSettings}
            onTestNotification={props.onTestNotification}
            onOpenNotificationSettings={
              props.appInfo?.platform === "darwin" || props.appInfo?.platform === "win32"
                ? props.onOpenNotificationSettings
                : undefined
            }
            levels={notificationLevels}
            rules={notificationRules}
            onSetServerLevel={(serverId, level) =>
              props.onSetServerNotificationLevel?.(serverId, level) ?? Promise.resolve()
            }
            onSetServerMuted={(serverId, muted, durationMs) =>
              props.onSetServerMuted?.(serverId, muted, durationMs) ?? Promise.resolve()
            }
            focusRequest={props.notificationFocusRequest}
            menuMount={modalElement}
          />
        </Tabs.Content>

        <Tabs.Content value="voice" class="settings-modal-tab-panel" data-tab="voice">
          <SettingsVoiceTab
            meetEnabled={props.appInfo?.meetEnabled}
            store={voice}
            selectMount={modalElement}
            codexLiveAccess={props.codexLiveAccess}
            onConnectCodex={props.onConnectCodex}
            liveVoiceAccount={props.liveVoiceAccount}
            platform={props.appInfo?.platform}
          />
        </Tabs.Content>

        <Tabs.Content value="keyboard" class="settings-modal-tab-panel" data-tab="keyboard">
          <SettingsKeyboardTab selectMount={modalElement} />
        </Tabs.Content>

        <Show when={dynamicIslandShown()}>
          <Tabs.Content value="dynamic-island" class="settings-modal-tab-panel" data-tab="dynamic-island">
            {preferencesLoadError()}
            <SettingsDynamicIslandTab
              value={props.value}
              variant={props.appInfo?.variant ?? "production"}
              platform={props.appInfo?.platform}
              builtInDisplayGeometry={props.builtInDisplayGeometry}
              servers={props.servers ?? []}
              onUpdateSetting={updateSetting}
              onUpdateSettings={updateSettings}
            />
          </Tabs.Content>
        </Show>

        <Show when={agentDockShown() && props.agentDock}>
          {(model) => (
            <Tabs.Content value="agent-dock" class="settings-modal-tab-panel" data-tab="agent-dock">
              <SettingsAgentDockTab model={model()} selectMount={modalElement} />
            </Tabs.Content>
          )}
        </Show>

        <Tabs.Content value="computer-use" class="settings-modal-tab-panel" data-tab="computer-use">
          <ComputerUseSetup variant="settings" canChangeBrowserProfileAccess={!props.chatWindow} />
        </Tabs.Content>

        <Tabs.Content value="profile" class="settings-modal-tab-panel profile-panel" data-tab="profile">
          <SettingsProfileTab
            store={profile}
            account={props.account}
            activity={profileActivity}
            canListSessions={Boolean(props.onListAccountSessions)}
            canRevokeSession={Boolean(props.onRevokeAccountSession)}
            onSignOut={props.onSignOut}
            extensionSignIn={props.extensionSignIn}
            extensionSignInReloadKey={props.extensionSignInReloadKey}
            accountDeletion={props.accountDeletion}
            onOpenBilling={() => setActiveTab("billing")}
          />
        </Tabs.Content>

        <Tabs.Content value="billing" class="settings-modal-tab-panel" data-tab="billing">
          <BillingPanel
            store={billing}
            available={Boolean(props.billingApi)}
            hostedServers={hostedServers}
            onAddServer={hostedServers.state.available ? props.onAddHostedServer : undefined}
            license={
              <LicenseSection
                store={license}
                onManagePayment={() => void billing.openPortal({ flow: "manage" })}
                onContactUs={licenseContactUs(props.onContactUs)}
                billingDetails={props.billingApi}
              />
            }
            credits={
              <Show when={props.onBuyCredits}>
                {(onBuy) => (
                  <>
                    <CreditsSection store={credits} onBuy={(serverId) => onBuy()(serverId)} />
                    <CreditActivitySection store={credits} />
                  </>
                )}
              </Show>
            }
          />
        </Tabs.Content>

        <Tabs.Content value="referral" class="settings-modal-tab-panel" data-tab="referral">
          <ReferralPanel store={referral} available={props.referralApi !== undefined} />
        </Tabs.Content>

        <Tabs.Content value="mobile-connect" class="settings-modal-tab-panel" data-tab="mobile-connect">
          <Show when={pairingKey()} keyed>
            {(_key) => {
              const mobileConnect = createSettingsMobileConnectStore(props, () => activeTab() === "mobile-connect");
              return (
                <SettingsMobileConnectTab
                  store={mobileConnect}
                  pairingDescription={pairingDescription()}
                  canCreateTicket={canPairPhone() && Boolean(props.onCreateMobileConnect)}
                  canCancelTicket={Boolean(props.onCancelMobileConnect)}
                  canManageLink={
                    canPairPhone() && Boolean(props.onCreateMobileConnectLink && props.onRevokeMobileConnectLink)
                  }
                  canRevokeDevice={Boolean(props.onRevokeMobileConnectedDevice)}
                  canSetRoute={Boolean(props.onSetRemoteNetworkRoute)}
                  installRequest={props.open ? props.mobileInstallRequest : null}
                  onInstallRequestHandled={props.onMobileInstallRequestHandled}
                />
              );
            }}
          </Show>
        </Tabs.Content>

        <Tabs.Content value="updates" class="settings-modal-tab-panel" data-tab="updates">
          {preferencesLoadError()}
          <SettingsUpdatesTab
            store={updates}
            onOpenWhatsNew={props.onOpenWhatsNew}
            value={props.value}
            onUpdateSetting={updateSetting}
          />
        </Tabs.Content>
      </SettingsDialogShell>
    </Tabs.Root>
  );
}

import {
  APP_INTERFACE_SIZES,
  type AppInterfaceSize,
  type AppVariant,
  type AvatarColor,
  QUIT_GUARDS,
  type QuitGuard,
  type WorkspaceRootPreference,
} from "@openbot/contracts/ipc";
import type { AppTextKey } from "@openbot/i18n";
import {
  Button,
  ConfirmDialog,
  EyeOff,
  FolderOpen,
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
  RotateCcw,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  SettingsSection,
  SwitchField,
  toast,
} from "@openbot/ui";
import { documentColorScheme } from "@openbot/ui/document-color-scheme";
import { AppearanceSelect } from "@openbot/ui/features/settings/AppearanceSelect";
import type { GeneralSettingsValue } from "@openbot/ui/features/settings/app-settings";
import { ChatBackgroundSetting } from "@openbot/ui/features/settings/ChatBackgroundSetting";
import { ChatBubbleStyleSelect } from "@openbot/ui/features/settings/ChatBubbleStyleSelect";
import { OwnChatColorTrigger } from "@openbot/ui/features/settings/ChatColorSetting";
import { FontSelect } from "@openbot/ui/features/settings/FontSelect";
import { LanguageSelect } from "@openbot/ui/features/settings/LanguageSelect";
import { LogoColorPicker } from "@openbot/ui/features/settings/LogoColorPicker";
import { SendShortcutSelect } from "@openbot/ui/features/settings/SendShortcutSelect";
import { SidebarChatOrderSelect } from "@openbot/ui/features/settings/SidebarChatOrderSelect";
import { TextStyleRows } from "@openbot/ui/features/settings/TextStyleRows";
import { useText } from "@openbot/ui/text";
import { createSignal, createUniqueId, Show } from "solid-js";
import { setShowAcpNotes, useShowAcpNotes } from "../../acp-notes-preference";
import { useInstalledFonts } from "../../app-fonts";
import { useAppearanceChoice } from "../../appearance-choice";
import { setChatBubbleStyle, useChatBubbleStyle } from "../../chat-bubble-style-preference";
import { useI18n } from "../../i18n-context";
import { useInterfaceSizeChoice } from "../../interface-size";
import { useLayout } from "../../layout";
import { useLogoColorChoice } from "../../logo-color";
import { setTextStyle, useTextStyle } from "../../text-style-preference";
import { idleRestartTarget, updatesPort } from "../updates/updates-port";
import { ChatBackdropSetting } from "./ChatBackdropSetting";
import { ExternalLinkSelect } from "./ExternalLinkSelect";
import { MotionSwitches } from "./MotionSwitches";
import { settingsPort } from "./settings-port";

const interfaceSizeOptions = [...APP_INTERFACE_SIZES];
const quitGuardOptions = [...QUIT_GUARDS];
const QUIT_GUARD_LABEL = {
  working: "settings.quitGuard.working",
  always: "settings.quitGuard.always",
  never: "settings.quitGuard.never",
} as const satisfies Record<QuitGuard, AppTextKey>;

export interface TelemetrySwitchValue {
  off: boolean;
  setOff: (off: boolean) => Promise<void>;
}

interface SettingsGeneralTabProps {
  telemetry?: TelemetrySwitchValue | undefined;
  part: "general" | "appearance" | "app-behavior";
  value: GeneralSettingsValue;
  platform?: "darwin" | "win32" | "linux" | undefined;
  variant: AppVariant;
  selectMount: HTMLElement | undefined;
  onUpdateSetting: <Key extends keyof GeneralSettingsValue>(key: Key, value: GeneralSettingsValue[Key]) => void;
  onUpdateSettings: (patch: Partial<GeneralSettingsValue>) => void;
  chatColor: AvatarColor | null;
  onSetChatColor: (color: AvatarColor | null) => Promise<void>;
}

export function SettingsGeneralTab(props: SettingsGeneralTabProps) {
  const i18n = useI18n();
  const layout = useLayout();
  const showAcpNotes = useShowAcpNotes();
  const backgroundRow = () =>
    props.platform === "darwin"
      ? ({ title: "settings.menuBar.title", description: "settings.menuBar.description" } as const)
      : ({ title: "settings.keepRunning.title", description: "settings.keepRunning.description" } as const);
  return (
    <>
      <Show when={props.part === "appearance"}>
        <AppearanceRows {...props} />
      </Show>

      <Show when={props.part === "general"}>
        <SettingsSection title={i18n.t("settings.conversations.title")}>
          <ItemGroup class="settings-modal-card">
            <Item data-settings-row="settings.sendShortcut.title" class="settings-modal-row">
              <ItemContent>
                <ItemTitle>{i18n.t("settings.sendShortcut.title")}</ItemTitle>
                <ItemDescription>{i18n.t("settings.sendShortcut.description")}</ItemDescription>
              </ItemContent>
              <ItemActions>
                <SendShortcutSelect
                  value={props.value.sendShortcut}
                  onChange={(mode) => props.onUpdateSetting("sendShortcut", mode)}
                  devicePlatform={props.platform ?? "darwin"}
                  mount={props.selectMount}
                />
              </ItemActions>
            </Item>
            <Item data-settings-row="sidebar.order.title" class="settings-modal-row">
              <ItemContent>
                <ItemTitle>{i18n.t("sidebar.order.title")}</ItemTitle>
                <ItemDescription>{i18n.t("settings.chatOrder.description")}</ItemDescription>
              </ItemContent>
              <ItemActions>
                <SidebarChatOrderSelect
                  value={layout.sidebarChatOrder()}
                  onChange={layout.setSidebarChatOrder}
                  mount={props.selectMount}
                />
              </ItemActions>
            </Item>
            <SwitchField
              data-settings-row="settings.showAgentSteps.title"
              checked={props.value.showAgentSteps}
              onChange={(checked) => props.onUpdateSetting("showAgentSteps", checked)}
              label={i18n.t("settings.showAgentSteps.title")}
              description={i18n.t("settings.showAgentSteps.description")}
            />
            <SwitchField
              data-settings-row="settings.showAcpNotes.title"
              checked={showAcpNotes()}
              onChange={setShowAcpNotes}
              label={i18n.t("settings.showAcpNotes.title")}
              description={i18n.t("settings.showAcpNotes.description")}
            />
            <SwitchField
              data-settings-row="settings.compactMessageActions.title"
              checked={props.value.compactMessageActions}
              onChange={(checked) => props.onUpdateSetting("compactMessageActions", checked)}
              label={i18n.t("settings.compactMessageActions.title")}
              description={i18n.t("settings.compactMessageActions.description")}
            />
            <Item data-settings-row="settings.externalLinks.title" class="settings-modal-row">
              <ItemContent>
                <ItemTitle>{i18n.t("settings.externalLinks.title")}</ItemTitle>
                <ItemDescription>{i18n.t("settings.externalLinks.description")}</ItemDescription>
              </ItemContent>
              <ItemActions>
                <ExternalLinkSelect
                  target={props.value.externalLinkTarget}
                  platform={props.platform}
                  mount={props.selectMount}
                  onChange={(target) => props.onUpdateSetting("externalLinkTarget", target)}
                />
              </ItemActions>
            </Item>
          </ItemGroup>
        </SettingsSection>

        <SettingsSection title={i18n.t("settings.permissions.title")}>
          <PermissionRows {...props} />
        </SettingsSection>
      </Show>

      <Show when={props.part === "app-behavior"}>
        <SettingsSection title={i18n.t("settings.appBehavior.startTitle")}>
          <ItemGroup class="settings-modal-card">
            <Show when={props.value.launchAtLogin !== null}>
              <SwitchField
                data-settings-row="settings.launchAtLogin.title"
                checked={props.value.launchAtLogin === true}
                onChange={(checked) => props.onUpdateSetting("launchAtLogin", checked)}
                label={i18n.t("settings.launchAtLogin.title")}
                description={i18n.t("settings.launchAtLogin.description")}
              />
            </Show>
            <SwitchField
              data-settings-row="settings.restoreWorkspace.title"
              checked={props.value.restoreLastWorkspace}
              onChange={(checked) => props.onUpdateSetting("restoreLastWorkspace", checked)}
              label={i18n.t("settings.restoreWorkspace.title")}
              description={i18n.t("settings.restoreWorkspace.description")}
            />
            <SwitchField
              data-settings-row="settings.keepRemoteSessions.title"
              checked={props.value.keepRemoteSessions}
              onChange={(checked) => props.onUpdateSetting("keepRemoteSessions", checked)}
              label={i18n.t("settings.keepRemoteSessions.title")}
              description={i18n.t("settings.keepRemoteSessions.description")}
            />
            <Show when={props.value.quitGuard}>
              {(quitGuard) => (
                <Item data-settings-row="settings.quitGuard.title" class="settings-modal-row">
                  <ItemContent>
                    <ItemTitle>{i18n.t("settings.quitGuard.title")}</ItemTitle>
                    <ItemDescription>{i18n.t("settings.quitGuard.description")}</ItemDescription>
                  </ItemContent>
                  <ItemActions>
                    <Select<QuitGuard>
                      class="settings-modal-select"
                      options={quitGuardOptions}
                      value={quitGuard()}
                      onChange={(value) => value && value !== quitGuard() && props.onUpdateSetting("quitGuard", value)}
                      placement="bottom-end"
                      itemComponent={(selectProps) => (
                        <SelectItem item={selectProps.item}>
                          {i18n.t(QUIT_GUARD_LABEL[selectProps.item.rawValue])}
                        </SelectItem>
                      )}
                    >
                      <SelectTrigger size="sm" aria-label={i18n.t("settings.quitGuard.title")}>
                        <SelectValue<QuitGuard>>
                          {(state) => i18n.t(QUIT_GUARD_LABEL[state.selectedOption()])}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent mount={props.selectMount} />
                    </Select>
                  </ItemActions>
                </Item>
              )}
            </Show>
            <Show when={props.value.useGpu !== null}>
              <SwitchField
                data-settings-row="settings.useGpu.title"
                checked={props.value.useGpu === true}
                onChange={(checked) => props.onUpdateSetting("useGpu", checked)}
                label={i18n.t("settings.useGpu.title")}
                description={i18n.t("settings.useGpu.description")}
              />
              <Show when={props.value.useGpuAtStart !== null && props.value.useGpu !== props.value.useGpuAtStart}>
                <GpuRestartRow />
              </Show>
            </Show>
          </ItemGroup>
        </SettingsSection>
        <Show when={props.value.workspaceRoot}>
          {(preference) => (
            <Show when={preference().available}>
              <WorkspaceRootSetting
                preference={preference()}
                onChange={(updated) => props.onUpdateSetting("workspaceRoot", updated)}
              />
            </Show>
          )}
        </Show>
        <Show when={props.value.keepRunningInBackground !== null || props.value.keepAwake !== null}>
          <SettingsSection title={i18n.t("settings.appBehavior.backgroundTitle")}>
            <ItemGroup class="settings-modal-card">
              <Show when={props.value.keepRunningInBackground !== null}>
                <SwitchField
                  data-settings-row={backgroundRow().title}
                  checked={props.value.keepRunningInBackground === true}
                  onChange={(checked) => props.onUpdateSetting("keepRunningInBackground", checked)}
                  label={i18n.t(backgroundRow().title)}
                  description={i18n.t(backgroundRow().description)}
                />
              </Show>
              <Show when={props.value.showInDock !== null}>
                <SwitchField
                  data-settings-row="settings.showInDock.title"
                  checked={props.value.showInDock === true}
                  disabled={props.value.keepRunningInBackground !== true}
                  onChange={(checked) => props.onUpdateSetting("showInDock", checked)}
                  label={i18n.t("settings.showInDock.title")}
                  description={i18n.t("settings.showInDock.description")}
                />
              </Show>
              <Show when={props.value.keepAwake !== null}>
                <SwitchField
                  data-settings-row="settings.keepAwake.title"
                  checked={props.value.keepAwake === true}
                  onChange={(checked) => props.onUpdateSetting("keepAwake", checked)}
                  label={i18n.t("settings.keepAwake.title")}
                  description={i18n.t("settings.keepAwake.description")}
                />
                <SwitchField
                  data-settings-row="settings.keepAwakeOnBattery.title"
                  checked={props.value.keepAwakeOnBattery === true}
                  disabled={props.value.keepAwake !== true}
                  onChange={(checked) => props.onUpdateSetting("keepAwakeOnBattery", checked)}
                  label={i18n.t("settings.keepAwakeOnBattery.title")}
                  description={i18n.t("settings.keepAwakeOnBattery.description")}
                />
              </Show>
            </ItemGroup>
          </SettingsSection>
        </Show>
      </Show>
    </>
  );
}

function GpuRestartRow() {
  const i18n = useI18n();
  const { errorMessage } = useText();
  const [restarting, setRestarting] = createSignal(false);
  async function restart(): Promise<void> {
    setRestarting(true);
    try {
      const update = updatesPort().update;
      await update.restartWhenIdle(idleRestartTarget(await update.getStatus()));
    } catch (error) {
      toast.error(errorMessage(error, i18n.t("update.idleRestart.requestFailed")), { error });
    } finally {
      setRestarting(false);
    }
  }
  return (
    <Item class="settings-modal-row">
      <ItemContent>
        <ItemTitle>{i18n.t("settings.useGpu.restartTitle")}</ItemTitle>
        <ItemDescription>{i18n.t("settings.useGpu.restartDescription")}</ItemDescription>
      </ItemContent>
      <ItemActions>
        <Button type="button" size="sm" variant="outline" disabled={restarting()} onClick={() => void restart()}>
          {i18n.t("settings.useGpu.restart")}
        </Button>
      </ItemActions>
    </Item>
  );
}

function WorkspaceRootSetting(props: {
  preference: WorkspaceRootPreference;
  onChange: (preference: WorkspaceRootPreference) => void;
}) {
  const i18n = useI18n();
  const { errorMessage } = useText();
  const [choosing, setChoosing] = createSignal(false);
  async function choose(): Promise<void> {
    setChoosing(true);
    try {
      const root = await settingsPort().chooseWorkspaceRoot();
      if (root !== null) props.onChange({ ...props.preference, root });
    } catch (error) {
      toast.error(errorMessage(error, i18n.t("settings.preferences.saveFailed")), { error });
    } finally {
      setChoosing(false);
    }
  }
  return (
    <SettingsSection title={i18n.t("settings.workspaceRoot.title")}>
      <ItemGroup class="settings-modal-card">
        <Item data-settings-row="settings.workspaceRoot.title" class="settings-modal-row">
          <ItemContent>
            <ItemTitle>{i18n.t("settings.workspaceRoot.title")}</ItemTitle>
            <ItemDescription>{i18n.t("settings.workspaceRoot.description")}</ItemDescription>
            <ItemDescription>
              <code class="settings-workspace-root-value">{props.preference.root}</code>
            </ItemDescription>
            <Show when={props.preference.root !== props.preference.activeRoot}>
              <ItemDescription>
                {i18n.t("settings.workspaceRoot.inUse", { path: props.preference.activeRoot })}
              </ItemDescription>
            </Show>
          </ItemContent>
          <ItemActions>
            <Button type="button" size="sm" variant="outline" disabled={choosing()} onClick={() => void choose()}>
              <FolderOpen />
              {i18n.t("settings.workspaceRoot.change")}
            </Button>
            <Show when={props.preference.root !== props.preference.defaultRoot}>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                aria-label={i18n.t("settings.workspaceRoot.reset")}
                onClick={() => props.onChange({ ...props.preference, root: props.preference.defaultRoot })}
              >
                <RotateCcw />
              </Button>
            </Show>
          </ItemActions>
        </Item>
      </ItemGroup>
      <Show when={props.preference.root !== props.preference.activeRoot}>
        <GpuRestartRow />
      </Show>
    </SettingsSection>
  );
}

function PermissionRows(props: SettingsGeneralTabProps) {
  const i18n = useI18n();
  const { errorMessage } = useText();
  const [telemetryRowShown, setTelemetryRowShown] = createSignal(false);
  const [confirmOpen, setConfirmOpen] = createSignal(false);
  const [saving, setSaving] = createSignal(false);
  const telemetryOff = () => props.telemetry?.off === true;

  function revealOnAltClick(card: HTMLDivElement): void {
    card.addEventListener(
      "click",
      (event) => {
        if (!event.altKey || !props.telemetry || !(event.target instanceof Node)) return;
        const analyticsRow = card
          .querySelector('[data-settings-row="settings.analytics.title"]')
          ?.closest(".ui-switch-field");
        if (!analyticsRow?.contains(event.target)) return;
        event.preventDefault();
        event.stopPropagation();
        setTelemetryRowShown(true);
      },
      { capture: true },
    );
  }

  async function saveTelemetryOff(off: boolean): Promise<void> {
    const telemetry = props.telemetry;
    if (!telemetry || saving()) return;
    setTelemetryRowShown(true);
    setSaving(true);
    try {
      await telemetry.setOff(off);
    } catch (error) {
      toast.error(errorMessage(error, i18n.t("settings.preferences.saveFailed")), { error });
    } finally {
      setSaving(false);
    }
  }

  return (
    <ItemGroup ref={revealOnAltClick} class="settings-modal-card">
      <SwitchField
        data-settings-row="settings.analytics.title"
        checked={props.value.productAnalytics && !telemetryOff()}
        disabled={telemetryOff()}
        onChange={(checked) => props.onUpdateSetting("productAnalytics", checked)}
        label={i18n.t("settings.analytics.title")}
        description={i18n.t("settings.analytics.description")}
      />
      <Show when={props.telemetry && (telemetryRowShown() || telemetryOff())}>
        <SwitchField
          checked={telemetryOff()}
          disabled={saving()}
          onChange={(checked) => (checked ? setConfirmOpen(true) : void saveTelemetryOff(false))}
          label={i18n.t("settings.telemetryOff.title")}
          description={i18n.t("settings.telemetryOff.description")}
        />
      </Show>
      <ConfirmDialog
        open={confirmOpen()}
        tone="destructive"
        icon={<EyeOff />}
        confirmIcon={<EyeOff aria-hidden="true" />}
        initialFocus="cancel"
        title={i18n.t("settings.telemetryOff.confirmTitle")}
        description={i18n.t("settings.telemetryOff.confirmDescription")}
        confirmLabel={i18n.t("settings.telemetryOff.confirm")}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => {
          setConfirmOpen(false);
          void saveTelemetryOff(true);
        }}
      />
    </ItemGroup>
  );
}

function AppearanceRows(props: SettingsGeneralTabProps) {
  const i18n = useI18n();
  const appearance = useAppearanceChoice();
  const logoColor = useLogoColorChoice();
  const bubbleStyle = useChatBubbleStyle();
  const interfaceSize = useInterfaceSizeChoice();
  const installedFonts = useInstalledFonts();
  const textStyle = useTextStyle();
  const interfaceFontTitleId = `settings-interface-font-${createUniqueId()}`;
  const codeFontTitleId = `settings-code-font-${createUniqueId()}`;
  const { format, errorMessage } = useText();
  const saveChatColor = (color: AvatarColor | null) =>
    void props
      .onSetChatColor(color)
      .catch((error: unknown) =>
        toast.error(errorMessage(error, i18n.t("settings.preferences.saveFailed")), { error }),
      );
  const interfaceSizeLabel = (value: AppInterfaceSize | undefined) =>
    value === undefined ? "" : format.percent(value / 100);
  return (
    <>
      <SettingsSection title={i18n.t("settings.appearance.colorsTitle")}>
        <ItemGroup class="settings-modal-card">
          <Item data-settings-row="settings.appearance.theme.title" class="settings-modal-row">
            <ItemContent>
              <ItemTitle>{i18n.t("settings.appearance.theme.title")}</ItemTitle>
              <ItemDescription>{i18n.t("settings.appearance.theme.description")}</ItemDescription>
            </ItemContent>
            <ItemActions>
              <AppearanceSelect
                value={appearance.theme()}
                onChange={appearance.changeTheme}
                palettes={appearance.palettes()}
                mount={props.selectMount}
              />
            </ItemActions>
          </Item>
          <Show when={props.platform === "darwin"}>
            <SwitchField
              data-settings-row="settings.appearance.transparentWindow.title"
              checked={appearance.transparentWindow()}
              onChange={appearance.changeTransparentWindow}
              label={i18n.t("settings.appearance.transparentWindow.title")}
              description={i18n.t("settings.appearance.transparentWindow.description")}
            />
          </Show>
          <Item data-settings-row="settings.logoColor.title" class="settings-modal-row settings-logo-color-row">
            <ItemContent>
              <ItemTitle>{i18n.t("settings.logoColor.title")}</ItemTitle>
              <ItemDescription>{i18n.t("settings.logoColor.description")}</ItemDescription>
              <Show when={props.variant !== "production"}>
                <ItemDescription>{i18n.t("settings.logoColor.buildNote")}</ItemDescription>
              </Show>
            </ItemContent>
            <LogoColorPicker value={logoColor.color()} onChange={logoColor.changeColor} />
          </Item>
          <Item data-settings-row="settings.chatColor.title" class="settings-modal-row">
            <ItemContent>
              <ItemTitle>{i18n.t("settings.chatColor.title")}</ItemTitle>
              <ItemDescription>{i18n.t("settings.chatColor.description")}</ItemDescription>
            </ItemContent>
            <ItemActions>
              <OwnChatColorTrigger value={props.chatColor} onChange={saveChatColor} />
            </ItemActions>
          </Item>
          <Item data-settings-row="settings.bubbleStyle.title" class="settings-modal-row">
            <ItemContent>
              <ItemTitle>{i18n.t("settings.bubbleStyle.title")}</ItemTitle>
              <ItemDescription>{i18n.t("settings.bubbleStyle.description")}</ItemDescription>
            </ItemContent>
            <ItemActions>
              <ChatBubbleStyleSelect value={bubbleStyle()} onChange={setChatBubbleStyle} mount={props.selectMount} />
            </ItemActions>
          </Item>
          <Item data-settings-row="settings.chatBackground.title" class="settings-modal-row">
            <ItemContent>
              <ItemTitle>{i18n.t("settings.chatBackground.title")}</ItemTitle>
              <ItemDescription>{i18n.t("settings.chatBackground.description")}</ItemDescription>
            </ItemContent>
            <ItemActions>
              <ChatBackgroundSetting
                scheme={documentColorScheme()}
                light={appearance.chatBackgroundLight()}
                dark={appearance.chatBackgroundDark()}
                onChange={(scheme, value) =>
                  scheme === "light"
                    ? appearance.changeChatBackgroundLight(value)
                    : appearance.changeChatBackgroundDark(value)
                }
              />
            </ItemActions>
          </Item>
          <Item data-settings-row="settings.chatBackdrop.title" class="settings-modal-row">
            <ItemContent>
              <ItemTitle>{i18n.t("settings.chatBackdrop.title")}</ItemTitle>
              <ItemDescription>{i18n.t("settings.chatBackdrop.description")}</ItemDescription>
            </ItemContent>
            <ItemActions>
              <ChatBackdropSetting mount={props.selectMount} />
            </ItemActions>
          </Item>
        </ItemGroup>
      </SettingsSection>
      <SettingsSection title={i18n.t("settings.appearance.textTitle")}>
        <ItemGroup class="settings-modal-card">
          <Item data-settings-row="settings.language.title" class="settings-modal-row">
            <ItemContent>
              <ItemTitle>{i18n.t("settings.language.title")}</ItemTitle>
              <ItemDescription>{i18n.t("settings.language.description")}</ItemDescription>
            </ItemContent>
            <ItemActions>
              <LanguageSelect value={i18n.language()} onChange={i18n.changeLanguage} mount={props.selectMount} />
            </ItemActions>
          </Item>
          <Item data-settings-row="settings.interfaceSize.title" class="settings-modal-row">
            <ItemContent>
              <ItemTitle>{i18n.t("settings.interfaceSize.title")}</ItemTitle>
              <ItemDescription>{i18n.t("settings.interfaceSize.description")}</ItemDescription>
            </ItemContent>
            <ItemActions>
              <Select<AppInterfaceSize>
                class="settings-modal-select"
                options={interfaceSizeOptions}
                value={interfaceSize.percent()}
                onChange={(value) => value && interfaceSize.changePercent(value)}
                placement="bottom-end"
                itemComponent={(selectProps) => (
                  <SelectItem item={selectProps.item}>{interfaceSizeLabel(selectProps.item.rawValue)}</SelectItem>
                )}
              >
                <SelectTrigger size="sm" aria-label={i18n.t("settings.interfaceSize.title")}>
                  <SelectValue<AppInterfaceSize>>{(state) => interfaceSizeLabel(state.selectedOption())}</SelectValue>
                </SelectTrigger>
                <SelectContent mount={props.selectMount} />
              </Select>
            </ItemActions>
          </Item>
          <Item data-settings-row="settings.interfaceFont.title" class="settings-modal-row">
            <ItemContent>
              <ItemTitle id={interfaceFontTitleId}>{i18n.t("settings.interfaceFont.title")}</ItemTitle>
              <ItemDescription>{i18n.t("settings.interfaceFont.description")}</ItemDescription>
            </ItemContent>
            <ItemActions>
              <FontSelect
                kind="interface"
                systemFontDefault={props.platform === "darwin"}
                value={appearance.interfaceFont()}
                onChange={appearance.changeInterfaceFont}
                fonts={installedFonts()}
                aria-labelledby={interfaceFontTitleId}
                mount={props.selectMount}
              />
            </ItemActions>
          </Item>
          <Item data-settings-row="settings.codeFont.title" class="settings-modal-row">
            <ItemContent>
              <ItemTitle id={codeFontTitleId}>{i18n.t("settings.codeFont.title")}</ItemTitle>
              <ItemDescription>{i18n.t("settings.codeFont.description")}</ItemDescription>
            </ItemContent>
            <ItemActions>
              <FontSelect
                kind="code"
                value={appearance.codeFont()}
                onChange={appearance.changeCodeFont}
                fonts={installedFonts()}
                aria-labelledby={codeFontTitleId}
                mount={props.selectMount}
              />
            </ItemActions>
          </Item>
          <TextStyleRows value={textStyle()} onChange={setTextStyle} mount={props.selectMount} />
        </ItemGroup>
      </SettingsSection>
      <SettingsSection title={i18n.t("settings.motion.title")}>
        <ItemGroup class="settings-modal-card">
          <MotionSwitches />
        </ItemGroup>
      </SettingsSection>
    </>
  );
}

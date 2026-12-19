import { AppLoadingScreen } from "@openbot/ui/features/account/AppLoadingScreen";
import { UpdateRequiredScreen } from "@openbot/ui/features/updates/UpdateRequiredScreen";
import { useText } from "@openbot/ui/text";
import { createEffect, createMemo, createSignal, Loading, Show } from "solid-js";
import { appPort } from "./app-port";
import { useAuth } from "./features/account/account-context";
import { useProviderDetection } from "./features/custom-providers/provider-detection-context";
import { createLanguageStep } from "./features/onboarding/language-step";
import { useSetup } from "./features/onboarding/onboarding-context";
import { SetupReadError } from "./features/onboarding/SetupReadError";
import { useSetupProviderProps } from "./features/onboarding/setup-provider-props";
import { useServerScope } from "./features/servers/server-scope";
import { useServerSelection } from "./features/servers/server-selection";
import { useServers } from "./features/servers/servers-context";
import { LicenseReminder } from "./features/settings/LicenseReminder";
import { useSettings } from "./features/settings/settings-context";
import { useUpdates } from "./features/updates/updates-context";
import { WhatsNewOverlay } from "./features/updates/WhatsNewOverlay";
import { QuitShortcutHint } from "./features/window/QuitShortcutHint";
import { startsAfterRestart } from "./features/window/restarted-start";
import { useI18n } from "./i18n-context";
import { AccountLogin, FirstRunFlow, InitialSetup, LanguageStep } from "./lazy-views";
import { usePlatform } from "./platform";
import { reportWorkspaceReady } from "./renderer-timing";
import { startupLoadingScene } from "./startup-animation-preference";
import { WorkspaceShell } from "./WorkspaceShell";

let startupSplashPlayed = false;

export function skipStartupSplash(): void {
  startupSplashPlayed = true;
}

function LoadingScreen() {
  const { t } = useText();
  return <div class="initial-setup-screen" role="status" aria-label={t("app.loading")} />;
}

export function AppAccessGate() {
  const { t } = useText();
  const platform = usePlatform();
  const i18n = useI18n();
  const auth = useAuth();
  const setup = useSetup();
  const scope = useServerScope();
  const setupProviders = useSetupProviderProps();
  const detection = useProviderDetection();
  const settings = useSettings();
  const { joinRemoteDuringSetup, openServerDuringSetup } = useServerSelection();
  const { servers, activeServerId } = useServers();
  const accountServers = createMemo(() =>
    servers().filter((server) => server.kind === "remote" && server.thisComputer !== true),
  );
  const updates = useUpdates();
  const [requiredUpdateDismissed, setRequiredUpdateDismissed] = createSignal(false);
  const [joinChosen, setJoinChosen] = createSignal(false);
  const backToFirstRun = () => (setup.pendingInviteUrl().trim() ? undefined : () => setJoinChosen(false));
  const signOutFromSetup = () => {
    setJoinChosen(false);
    return auth.logoutCentralAccount();
  };
  const updateRequired = () => updates.status().requiredVersion !== undefined && !requiredUpdateDismissed();
  const languageLoaded = createMemo<boolean>((was) => was === true || i18n.ready());
  const started = () => setup.setupLoaded() && platform.appInfo() !== null && languageLoaded();
  const splashShownAtMount = !platform.landingPreview && !startsAfterRestart();
  if (!splashShownAtMount) startupSplashPlayed = true;
  const [splashShown, setSplashShown] = createSignal(splashShownAtMount);
  const splashExit = () => {
    if (platform.secondaryWindow) return undefined;
    if (startupSplashPlayed) return "fade";
    return setup.setupState()?.completed === true ? "holdThenFade" : "playToEnd";
  };
  const [splashOpen, setSplashOpen] = createSignal(false);
  const splashMoving = () => splashShown() && !splashOpen();
  const [workspaceReady, setWorkspaceReady] = createSignal(false);
  const workspaceShown = () =>
    !!auth.visibleSignedInAccount() && (setup.setupState()?.completed === true || !scope.connection.hasContent);
  const splashReady = () =>
    started() && auth.centralAuth().status !== "loading" && (!workspaceShown() || workspaceReady() || updateRequired());
  const languageStep = createLanguageStep();
  const languageStepShown = () =>
    !languageStep.done() && (languageStep.reopened() || auth.centralAuth().status === "signed_out");
  createEffect(
    () => auth.centralAuth().status === "signed_in" && !languageStep.done(),
    (complete) => {
      if (complete) languageStep.complete();
    },
  );
  createEffect(started, (ready) => {
    if (ready) performance.mark("openbot:app-started");
  });
  const [askedBeforeWorkspace, setAskedBeforeWorkspace] = createSignal(false);
  createEffect(
    () =>
      !workspaceReady() &&
      started() &&
      auth.centralAuth().status !== "loading" &&
      (updateRequired() || !workspaceShown()),
    (asked) => {
      if (asked) setAskedBeforeWorkspace(true);
    },
  );
  createEffect(workspaceReady, (ready) => {
    if (ready && !platform.secondaryWindow && !askedBeforeWorkspace()) reportWorkspaceReady();
  });

  return (
    <>
      <Show when={started() && updateRequired()}>
        <UpdateRequiredScreen
          status={updates.status()}
          logoVariant={platform.appInfo()?.variant ?? "production"}
          onUpdate={updates.runAction}
          onOpenDownloadPage={() => void appPort().openExternal("download")}
          onDismiss={() => setRequiredUpdateDismissed(true)}
        />
      </Show>
      <Show when={started() && !updateRequired()}>
        <Show
          when={auth.visibleSignedInAccount()}
          fallback={
            <Loading fallback={<LoadingScreen />}>
              <Show
                when={languageStepShown()}
                fallback={
                  <AccountLogin
                    variant={platform.appInfo()?.variant ?? "production"}
                    state={auth.centralAuth()}
                    onRetry={auth.retryCentralAccount}
                    onRequestEmailCode={auth.requestEmailCode}
                    onVerifyEmailCode={auth.verifyEmailCode}
                    inviteField
                    onReset={auth.logoutCentralAccount}
                    onOpenCompanySignIn={auth.openCompanySignIn}
                    onOpenHumanCheck={() => auth.openHumanCheck()}
                    language={i18n.locale()}
                    onChangeLanguage={languageStep.reopen}
                  />
                }
              >
                <LanguageStep
                  variant={platform.appInfo()?.variant ?? "production"}
                  reopened={languageStep.reopened()}
                  onDone={languageStep.complete}
                />
              </Show>
            </Loading>
          }
        >
          {(account) => (
            <Show
              when={setup.setupState()?.completed}
              fallback={
                <Show
                  when={scope.connection.hasContent}
                  fallback={
                    <WorkspaceShell
                      account={account}
                      behindSplash={splashMoving}
                      onStartupReady={() => setWorkspaceReady(true)}
                    />
                  }
                >
                  <Show when={!setup.setupReadFailed()} fallback={<SetupReadError />}>
                    <Show
                      when={setup.pendingInviteUrl().trim() || joinChosen()}
                      fallback={
                        <Loading fallback={<LoadingScreen />}>
                          <FirstRunFlow
                            {...setupProviders}
                            state={
                              setup.setupState() ?? { completed: false, preferredProvider: null, preferredModel: null }
                            }
                            platform={platform.appInfo()?.platform ?? "darwin"}
                            onSave={setup.saveSetup}
                            onAnalyticsChoice={(enabled, chosen) =>
                              settings.updateGeneralSettings(
                                { ...settings.generalSettings(), productAnalytics: enabled },
                                { analyticsChosen: chosen },
                              )
                            }
                            onProviderStepShown={detection.scanOnce}
                            logoVariant={platform.appInfo()?.variant ?? "production"}
                            existingServers={accountServers()}
                            onOpenServer={openServerDuringSetup}
                            onJoinServer={() => setJoinChosen(true)}
                          />
                        </Loading>
                      }
                    >
                      <Loading fallback={<LoadingScreen />}>
                        <InitialSetup
                          {...setupProviders}
                          state={
                            setup.setupState() ?? { completed: false, preferredProvider: null, preferredModel: null }
                          }
                          platform={platform.appInfo()?.platform ?? "darwin"}
                          accountEmail={account().email}
                          inviteUrl={setup.pendingInviteUrl()}
                          onSave={setup.saveSetup}
                          onPreviewInvite={setup.previewInvite}
                          onJoinRemote={joinRemoteDuringSetup}
                          onLogout={signOutFromSetup}
                          onBack={backToFirstRun()}
                        />
                      </Loading>
                    </Show>
                  </Show>
                </Show>
              }
            >
              <WorkspaceShell
                account={account}
                behindSplash={splashMoving}
                onStartupReady={() => setWorkspaceReady(true)}
              />
            </Show>
          )}
        </Show>
      </Show>
      <WhatsNewOverlay
        ready={
          !platform.secondaryWindow &&
          !updateRequired() &&
          !splashShown() &&
          !!auth.visibleSignedInAccount() &&
          (setup.setupState()?.completed === true || !scope.connection.hasContent)
        }
      />
      <Show
        when={
          !platform.secondaryWindow &&
          !platform.landingPreview &&
          !updateRequired() &&
          !splashShown() &&
          workspaceReady() &&
          setup.setupState()?.completed &&
          auth.visibleSignedInAccount()
        }
      >
        {(account) => (
          <LicenseReminder
            accountId={account().id}
            email={account().email}
            serverId={scope.loaded() ? activeServerId() : ""}
            readHistory={(serverId) => appPort().agent.getMemberMessageStats(serverId)}
            license={appPort().license}
            billing={appPort().billing}
            onContactUs={() => void appPort().openExternal("hosted-server-contact")}
          />
        )}
      </Show>
      <QuitShortcutHint />
      <Show when={splashShown()}>
        <AppLoadingScreen
          label={t("app.loading")}
          title={t("app.loading")}
          scene={startupLoadingScene()}
          ready={splashReady()}
          exit={splashExit()}
          onMountViews={() => setSplashOpen(true)}
          onExited={() => {
            startupSplashPlayed = true;
            setSplashShown(false);
          }}
        />
      </Show>
    </>
  );
}

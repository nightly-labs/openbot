import type { CentralAuthState } from "@openbot/contracts/ipc";
import {
  CLIENT_BROWSER_CAPABILITY,
  type ClientBrowserPresence,
} from "@openbot/contracts/team-protocol/client-browser-v1";
import type { SyncServerMessage } from "@openbot/contracts/team-protocol/sync-v1";
import { sourceText } from "@openbot/i18n";
import type { RemoteTeamHost } from "@openbot/team-client/remote-directory";
import type { RemoteTeamConnectionUpdate, RemoteTeamEvent } from "@openbot/team-client/remote-peer";
import { useText } from "@openbot/ui/text";
import { createEffect, createSignal, createStore, Match, onSettled, Show, Switch } from "solid-js";
import { AgentSettingsScreen } from "./AgentSettingsScreen";
import {
  accountApiHost,
  type ConnectionBlock,
  endSession,
  readAccount,
  SignInIssue,
  saveAnalyticsAnswer,
  signInOutcome,
  startEmailSignIn,
  verifyEmailCode,
} from "./account";
import { identify, type SignInMethod, track } from "./analytics";
import { BrowserAsks } from "./BrowserSharing";
import { ChannelScreen } from "./ChannelScreen";
import { ChatScreen } from "./ChatScreen";
import { ConnectingScreen } from "./ConnectingScreen";
import { type ClientBrowserLink, createClientBrowserLink } from "./client-browser-link";
import { verifyDirectSession } from "./direct-server";
import {
  clearDirectSession,
  clearSession,
  type DirectServerSession,
  type ExtensionSession,
  forgetHostList,
  readDirectSession,
  readServerAddress,
  readServerId,
  readSession,
  saveServerId,
  saveSession,
  takeChatToOpen,
} from "./extension-storage";
import { HomeScreen } from "./HomeScreen";
import {
  canRetryConnection,
  createDirectHostConnection,
  createHostConnection,
  type HostConnection,
  isServerOff,
} from "./host-connection";
import { NewAgentScreen } from "./NewAgentScreen";
import { NewChannelScreen, NewFolderScreen } from "./NewChatItemScreens";
import { NoServersScreen } from "./NoServersScreen";
import { createReconnectLoop } from "./reconnect-loop";
import { ServerConnectionForm } from "./ServerConnectionForm";
import { SettingsScreen } from "./SettingsScreen";
import { SignInScreen } from "./SignInScreen";
import { createWorkspace, type Workspace } from "./workspace";
import { type XTarget, xSend, xStatus } from "./x-agent";
import {
  decodeXRequest,
  OPEN_X_CHAT_MESSAGE,
  OUTBOX_FLUSH_MESSAGE,
  PANEL_PORT,
  PANEL_WINDOW_MESSAGE,
  X_PANEL_MESSAGE,
  type XSendResult,
  type XStatusAnswer,
} from "./x-messages";

const EMAIL_START_KEY_LIFE_MS = 10 * 60_000;
const SLOW_STEP_MS = 400;

function createSlowStep() {
  const [slow, setSlow] = createSignal(false);
  let timer: number | undefined;
  return {
    slow,
    start() {
      if (slow() || timer !== undefined) return;
      timer = window.setTimeout(() => setSlow(true), SLOW_STEP_MS);
    },
  };
}

export function App() {
  const [session, setSession] = createSignal<ExtensionSession | null>(null);
  const [login, setLogin] = createSignal<CentralAuthState>({ status: "loading" });
  const [serverAddress, setServerAddress] = createSignal<string | null>(null);
  const [directSession, setDirectSession] = createSignal<DirectServerSession | null>(null);
  const [connectionBlock, setConnectionBlock] = createSignal<ConnectionBlock | null>(null);
  let emailStart: { email: string; key: string; at: number } | null = null;
  let openTracked = false;
  const sessionCheck = createSlowStep();

  function trackOpened(signedIn: boolean) {
    if (openTracked) return;
    openTracked = true;
    void track("extension_opened", { signed_in: signedIn });
  }

  async function signedIn(next: ExtensionSession, method: SignInMethod) {
    await forgetHostList();
    await saveSession(next);
    setSession(next);
    void track("account_sign_in_completed", { method, result: "succeeded" });
    void identify(next);
  }

  async function checkSession() {
    setLogin({ status: "loading" });
    setConnectionBlock(null);
    sessionCheck.start();
    const [saved, address, direct] = await Promise.all([readSession(), readServerAddress(), readDirectSession()]);
    setServerAddress(address);
    setDirectSession(direct && address && direct.address === address ? direct : null);
    if (!saved) {
      setLogin({ status: "signed_out" });
      trackOpened(false);
      return;
    }
    try {
      const user = await readAccount(saved.token);
      if (!user) {
        await clearSession();
        setLogin({ status: "signed_out" });
        trackOpened(false);
        return;
      }
      const current = { token: saved.token, user };
      await saveSession(current);
      setSession(current);
      trackOpened(true);
      void identify(current);
    } catch (error) {
      setConnectionBlock(error instanceof SignInIssue ? error.block : null);
      setLogin({
        status: "error",
        issue:
          error instanceof SignInIssue
            ? error.issue
            : { code: "auth_api_unavailable", message: sourceText("error.auth.serviceUnreachable") },
      });
    }
  }
  onSettled(() => {
    void checkSession();
  });

  function showIssue(error: unknown): void {
    if (!(error instanceof SignInIssue)) throw error;
    const issue = error.issue;
    const current = login();
    setLogin(current.status === "code_sent" ? { ...current, issue } : { status: "error", issue });
  }

  async function requestCode(email: string) {
    const attempt =
      emailStart?.email === email && Date.now() - emailStart.at < EMAIL_START_KEY_LIFE_MS
        ? emailStart
        : { email, key: crypto.randomUUID(), at: Date.now() };
    emailStart = attempt;
    try {
      const challenge = await startEmailSignIn(email, attempt.key);
      emailStart = null;
      setLogin({
        status: "code_sent",
        challengeId: challenge.challengeId,
        email,
        expiresAt: challenge.expiresAt,
        resendAvailableAt: challenge.resendAt,
        ...(challenge.developmentCode ? { developmentCode: challenge.developmentCode } : {}),
      });
    } catch (error) {
      showIssue(error);
    }
  }

  async function verify(challengeId: string, code: string, referralCode?: string) {
    try {
      await signedIn(await verifyEmailCode(challengeId, code, referralCode), "email");
    } catch (error) {
      void track("account_sign_in_completed", { method: "email", ...signInOutcome(error) });
      showIssue(error);
    }
  }

  async function signOut(reason: "user" | "session_ended") {
    const current = session();
    await track("account_sign_out", { reason });
    setSession(null);
    setLogin({ status: "signed_out" });
    await clearSession();
    if (current) await endSession(current.token);
  }

  async function leaveDirectServer() {
    setDirectSession(null);
    await clearDirectSession();
  }

  return (
    <main class="ext-app">
      <Show
        when={session()}
        keyed
        fallback={
          <Show
            when={serverAddress()}
            fallback={
              <Show when={login().status !== "loading" || sessionCheck.slow()}>
                <SignInScreen
                  login={login()}
                  onRetry={checkSession}
                  onRequestEmailCode={requestCode}
                  onVerifyEmailCode={verify}
                  onReset={async () => {
                    emailStart = null;
                    setLogin({ status: "signed_out" });
                  }}
                  onSignedIn={signedIn}
                  serverEntry={
                    <ServerConnectionForm
                      address={serverAddress()}
                      session={directSession()}
                      onAddress={setServerAddress}
                      onSession={setDirectSession}
                    />
                  }
                />
              </Show>
            }
          >
            {(address) => (
              <ServerView
                session={null}
                serverAddress={address()}
                directSession={directSession()}
                onDirectSession={setDirectSession}
                onServerAddress={setServerAddress}
                onSignOut={() => void leaveDirectServer()}
                onSessionEnded={() => void leaveDirectServer()}
              />
            )}
          </Show>
        }
      >
        {(current) => (
          <ServerView
            session={current}
            serverAddress={null}
            directSession={null}
            onDirectSession={setDirectSession}
            onServerAddress={setServerAddress}
            onSignOut={() => void signOut("user")}
            onSessionEnded={() => void signOut("session_ended")}
          />
        )}
      </Show>
    </main>
  );
}

type PushedScreen =
  | { kind: "chat" | "channel" | "new-agent" | "new-channel" | "new-folder" | "settings" }
  | { kind: "agent-settings"; agentId: string };

interface ServerState {
  hosts: RemoteTeamHost[];
  hostId: string | null;
  status: "listing" | "connecting" | "ready" | "failed" | "empty";
  message: string | null;
  offline: boolean;
}

async function reportPanelWindow(port: chrome.runtime.Port): Promise<void> {
  if (await chrome.tabs.getCurrent()) return;
  const { id } = await chrome.windows.getCurrent();
  if (id !== undefined) port.postMessage(`${PANEL_WINDOW_MESSAGE}${id}`);
}

function ServerView(props: {
  session: ExtensionSession | null;
  serverAddress: string | null;
  directSession: DirectServerSession | null;
  onDirectSession: (session: DirectServerSession | null) => void;
  onServerAddress: (address: string | null) => void;
  onSignOut: () => void;
  onSessionEnded: () => void;
}) {
  const { t } = useText();
  const [view, setView] = createStore<ServerState>({
    hosts: [],
    hostId: null,
    status: "listing",
    message: null,
    offline: false,
  });
  const [workspace, setWorkspace] = createSignal<Workspace | null>(null);
  const [pushed, setPushed] = createSignal(false);
  const [screen, setScreen] = createSignal<PushedScreen>({ kind: "chat" });
  let connection: HostConnection | null = null;
  let capabilities: readonly string[] = [];
  let attempt = 0;
  let startAttempt = 0;
  let openedAs: "chosen" | "fallback" = "chosen";
  let browserLink: ClientBrowserLink | null = null;
  const [presence, setPresence] = createSignal<ClientBrowserPresence>({ sharing: false, tabs: [] });
  const [canShare, setCanShare] = createSignal(false);
  const connectStep = createSlowStep();

  const direct = () => props.serverAddress !== null;
  const user = () => props.session?.user ?? directUser();
  function directUser() {
    const address = props.serverAddress ?? "";
    const saved = props.directSession;
    return {
      id: saved?.memberId ?? address,
      email: saved?.username ?? address,
      name: saved?.serverName ?? null,
      avatarUrl: null,
      analyticsEnabled: false,
      chatColor: null,
    };
  }

  const host = () => view.hosts.find((entry) => entry.hostId === view.hostId) ?? null;

  async function open(
    hostId: string,
    choice: "chosen" | "fallback" = "chosen",
  ): Promise<"open" | "off" | "failed" | "stale"> {
    const current = ++attempt;
    openedAs = choice;
    reconnects.stop();
    const target = view.hosts.find((entry) => entry.hostId === hostId);
    if (!target || !connection) return "failed";
    workspace()?.dispose();
    setWorkspace(null);
    browserLink?.dispose();
    browserLink = null;
    setPushed(false);
    setView((draft) => {
      draft.hostId = hostId;
      draft.status = "connecting";
      draft.message = null;
      draft.offline = false;
    });
    if (choice === "chosen" && !direct()) void saveServerId(hostId);
    connectStep.start();
    try {
      const granted = await connection.connect(target);
      if (current !== attempt) return "stale";
      return await showWorkspace(connection, target, granted, current);
    } catch (error) {
      if (current !== attempt) return "stale";
      setView((draft) => {
        draft.status = "failed";
        draft.message =
          error instanceof Error ? error.message : t("extension.connection.offline", { server: target.name });
      });
      const off = isServerOff(error);
      if (off && choice === "chosen") reconnects.retryLater(hostId);
      return off ? "off" : "failed";
    }
  }

  async function showWorkspace(
    current: HostConnection,
    target: RemoteTeamHost,
    granted: readonly string[],
    started: number,
  ): Promise<"open" | "stale"> {
    capabilities = granted;
    setCanShare(granted.includes(CLIENT_BROWSER_CAPABILITY));
    browserLink = createClientBrowserLink({
      request: current.request,
      capabilities: granted,
      onPresence: setPresence,
    });
    const next = createWorkspace(
      current.request,
      granted,
      current.download,
      current.transcribe,
      current.syncAvailable ? { role: target.role, send: current.sendSync } : undefined,
    );
    setWorkspace(() => next);
    setView((draft) => {
      draft.status = "ready";
      draft.message = null;
    });
    await next.load();
    if (started !== attempt) return "stale";
    void chrome.runtime.sendMessage({ kind: OUTBOX_FLUSH_MESSAGE }).catch(() => undefined);
    await openChatFromX();
    return "open";
  }

  const reconnects = createReconnectLoop({
    async connectAgain(hostId, connected) {
      const target = view.hosts.find((entry) => entry.hostId === hostId);
      if (!target || !connection) return;
      const current = attempt;
      const granted = await connection.connect(target);
      if (current !== attempt) return;
      connected();
      const opened = workspace();
      if (!opened) {
        await showWorkspace(connection, target, granted, current);
        return;
      }
      if (granted.length !== capabilities.length || granted.some((entry) => !capabilities.includes(entry))) {
        await open(hostId, openedAs);
        return;
      }
      if (opened.syncAvailable()) return;
      await opened.load();
      await opened.reloadChannel();
    },
    retryable: (error) => canRetryConnection(error) && (!direct() || props.directSession !== null),
    fail(hostId, error) {
      const target = view.hosts.find((entry) => entry.hostId === hostId);
      setView((draft) => {
        draft.status = "failed";
        draft.message =
          error instanceof Error ? error.message : t("extension.connection.offline", { server: target?.name ?? "" });
      });
    },
  });

  async function stopConnection() {
    const previous = connection;
    connection = null;
    browserLink?.dispose();
    browserLink = null;
    workspace()?.dispose();
    setWorkspace(null);
    reconnects.stop();
    await previous?.dispose();
  }

  createEffect(
    () => (direct() && !props.directSession ? props.serverAddress : null),
    (address) => {
      if (address === null) return;
      startAttempt += 1;
      void stopConnection();
    },
  );

  async function start() {
    const current = ++startAttempt;
    try {
      await stopConnection();
      const events = {
        event: (event: RemoteTeamEvent) => {
          browserLink?.handleEvent(event);
          workspace()?.handleEvent(event);
        },
        sync: (message: SyncServerMessage) => workspace()?.receiveSync(message),
        state: (update: RemoteTeamConnectionUpdate) => {
          if (update.hostId !== view.hostId) return;
          workspace()?.connection(update);
          setView((draft) => {
            draft.offline = update.state === "offline";
          });
          if (update.state === "offline" && !update.code && view.status === "ready")
            void reconnects.reconnect(update.hostId);
          if (update.state !== "online") return;
          reconnects.reset();
          void workspace()?.reloadChat();
          browserLink?.refresh();
        },
        sessionEnded: props.onSessionEnded,
      };
      let next: HostConnection;
      if (direct()) {
        const saved = props.directSession;
        const address = props.serverAddress;
        if (!saved || !address) return;
        if (!(await verifyDirectSession(address, saved.token))) {
          props.onDirectSession(null);
          return;
        }
        next = await createDirectHostConnection({ address, session: saved, events });
      } else {
        if (!props.session) return;
        next = await createHostConnection(props.session, events);
      }
      if (current !== startAttempt) {
        await next.dispose();
        return;
      }
      connection = next;
      await listServers(next);
    } catch (error) {
      if (current !== startAttempt) return;
      setView((draft) => {
        draft.status = "failed";
        draft.message = error instanceof Error ? error.message : t("extension.connection.requestFailed");
      });
    }
  }

  async function listServers(current: HostConnection) {
    if (!direct()) await forgetHostList();
    const hosts = await current.listHosts();
    setView((draft) => {
      draft.hosts = hosts;
      draft.status = hosts.length ? "connecting" : "empty";
    });
    if (!hosts.length) return;
    if (direct()) {
      const initial = hosts[0];
      if (initial) await open(initial.hostId);
      return;
    }
    const saved = await readServerId();
    const shown = hosts.filter((entry) => entry.hidden !== true);
    const initial = shown.find((entry) => entry.hostId === saved) ?? shown[0] ?? hosts[0];
    if (initial) await openFirstServerOn(initial, shown);
  }

  async function openFirstServerOn(initial: RemoteTeamHost, shown: RemoteTeamHost[]) {
    if ((await open(initial.hostId)) !== "off") return;
    const others = shown.filter((entry) => entry.hostId !== initial.hostId);
    for (const entry of others) {
      const result = await open(entry.hostId, "fallback");
      if (result === "open" || result === "stale") return;
    }
    if (others.length) await open(initial.hostId);
  }

  function listServersAgain() {
    return connection ? listServers(connection) : start();
  }

  async function openChatFromX() {
    const chat = await takeChatToOpen();
    if (!chat) return;
    if (chat.hostId === view.hostId && workspace()) openAgent(chat.agentId, chat.taskId);
  }

  function xTarget(): XTarget | null {
    if (view.status !== "ready" || !connection || !view.hostId) return null;
    return {
      hostId: view.hostId,
      request: workspace()?.request ?? connection.request,
      capabilities,
      syncedAgents: () => workspace()?.syncedAgents() ?? null,
    };
  }

  onSettled(() => {
    void start();
    let closed = false;
    let port: chrome.runtime.Port | null = null;
    const holdPort = () => {
      if (closed) return;
      port = chrome.runtime.connect({ name: PANEL_PORT });
      void reportPanelWindow(port).catch(() => undefined);
      port.onMessage.addListener((message: unknown) => {
        if (message === OPEN_X_CHAT_MESSAGE && view.status === "ready") void openChatFromX();
      });
      port.onDisconnect.addListener(() => window.setTimeout(holdPort, 1_000));
    };
    holdPort();
    const fromX = (
      message: unknown,
      sender: chrome.runtime.MessageSender,
      sendResponse: (response: XStatusAnswer | XSendResult) => void,
    ) => {
      const request = decodeXRequest(message, X_PANEL_MESSAGE);
      if (!request || sender.tab || request.action === "rules") return undefined;
      const target = xTarget();
      const work: Promise<XStatusAnswer | XSendResult> =
        request.action === "status"
          ? target
            ? xStatus(target)
            : Promise.resolve({ ready: false, reason: "panel-connecting" })
          : target
            ? xSend(target, request.payload, request.clientMessageId ?? crypto.randomUUID())
            : Promise.resolve({
                ok: false,
                error: t("extension.connection.connecting", { server: host()?.name ?? "" }),
                reached: false,
              });
      void work.then(sendResponse, () =>
        sendResponse({ ok: false, error: t("extension.chat.sendFailed"), reached: true }),
      );
      return true;
    };
    chrome.runtime.onMessage.addListener(fromX);
    const leave = () => void connection?.abandon();
    const networkBack = () => reconnects.networkRestored(view.hostId);
    window.addEventListener("pagehide", leave);
    window.addEventListener("online", networkBack);
    return () => {
      startAttempt += 1;
      chrome.runtime.onMessage.removeListener(fromX);
      closed = true;
      port?.disconnect();
      window.removeEventListener("pagehide", leave);
      window.removeEventListener("online", networkBack);
      void stopConnection();
    };
  });

  function push(kind: Exclude<PushedScreen["kind"], "agent-settings">) {
    setScreen({ kind });
    setPushed(true);
  }
  function openAgent(agentId: string, taskId: string | null = null) {
    workspace()?.openChat(agentId, taskId);
    if (screen().kind !== "chat" || !pushed()) push("chat");
  }
  function openChannel(channelId: string) {
    workspace()?.openChannel(channelId);
    push("channel");
  }
  function startThread(agentId: string, text: string) {
    const current = workspace();
    if (!current) return;
    if (current.threadsAvailable()) current.newThread(agentId);
    else current.openChat(agentId, null);
    push("chat");
    void current.send(text).catch(() => undefined);
  }
  function back() {
    setPushed(false);
  }

  return (
    <>
      <Switch>
        <Match when={direct() && !props.directSession}>
          <div class="ext-connect">
            <header class="ext-connect-head">
              <h1 class="ext-connect-title">{t("extension.connection.servers")}</h1>
            </header>
            <ServerConnectionForm
              address={props.serverAddress}
              session={props.directSession}
              onAddress={(address) => props.onServerAddress(address)}
              onSession={(session) => {
                props.onDirectSession(session);
                if (session) void start();
              }}
            />
          </div>
        </Match>
        <Match when={view.status === "empty"}>
          <NoServersScreen
            user={props.session?.user ?? null}
            serverAddress={props.serverAddress}
            directSession={props.directSession}
            onAddress={(address) => props.onServerAddress(address)}
            onSession={(session) => {
              props.onDirectSession(session);
              if (session) void start();
            }}
            onRetry={listServersAgain}
            onSignOut={() => props.onSignOut()}
          />
        </Match>
        <Match when={(view.status === "failed" || (view.status !== "ready" && connectStep.slow())) && host()}>
          {(target) => (
            <ConnectingScreen
              hosts={view.hosts}
              host={target()}
              user={user()}
              failure={view.status === "failed" ? view.message : null}
              onSelectHost={(hostId) => void open(hostId)}
              onRetry={() => void open(target().hostId)}
              onSignOut={() => props.onSignOut()}
            />
          )}
        </Match>
        <Match when={view.status === "failed"}>
          <div class="ext-state">
            <p>{view.message}</p>
            <button type="button" class="ext-text-button" onClick={() => (view.hostId ? open(view.hostId) : start())}>
              {t("common.retry")}
            </button>
            <button type="button" class="ext-text-button" onClick={() => props.onSignOut()}>
              {t("extension.home.signOut")}
            </button>
          </div>
        </Match>
        <Match when={workspace()}>
          {(current) => (
            <div class="ext-stack" data-pushed={pushed() ? "" : undefined}>
              <section class="ext-layer ext-home" inert={pushed()}>
                <HomeScreen
                  workspace={current()}
                  serverName={host()?.name ?? ""}
                  hosts={view.hosts}
                  hostId={view.hostId}
                  offline={view.offline}
                  onOpenAgent={(agentId) => openAgent(agentId)}
                  onOpenChannel={openChannel}
                  onCreate={(kind) =>
                    push(kind === "agent" ? "new-agent" : kind === "channel" ? "new-channel" : "new-folder")
                  }
                  onStartThread={startThread}
                  onSelectHost={(hostId) => void open(hostId)}
                  onSignOut={() => props.onSignOut()}
                  onOpenSettings={() => push("settings")}
                  sharing={presence().sharing}
                  canShare={canShare()}
                />
              </section>
              <section class="ext-layer ext-chat-layer" inert={!pushed()}>
                <Show when={screen()} keyed>
                  {(shown) => (
                    <Switch>
                      <Match when={shown.kind === "new-agent"}>
                        <NewAgentScreen
                          workspace={current()}
                          onClose={back}
                          onCreated={(agentId) => openAgent(agentId)}
                        />
                      </Match>
                      <Match when={shown.kind === "new-channel"}>
                        <NewChannelScreen workspace={current()} onClose={back} onCreated={openChannel} />
                      </Match>
                      <Match when={shown.kind === "settings"}>
                        <SettingsScreen
                          canShare={canShare()}
                          onBack={back}
                          onAnalyticsChanged={(enabled) => {
                            const session = props.session;
                            if (session) void saveAnalyticsAnswer(session.token, enabled);
                          }}
                        />
                      </Match>
                      <Match when={shown.kind === "new-folder"}>
                        <NewFolderScreen workspace={current()} onClose={back} onCreated={back} />
                      </Match>
                      <Match when={shown.kind === "agent-settings" ? shown.agentId : undefined}>
                        {(agentId) => (
                          <AgentSettingsScreen
                            workspace={current()}
                            settings={current().settings}
                            agentId={agentId()}
                            onClose={() => push("chat")}
                          />
                        )}
                      </Match>
                      <Match when={shown.kind === "channel"}>
                        <ChannelScreen
                          workspace={current()}
                          onBack={back}
                          onOpenAgent={(agentId) => openAgent(agentId)}
                        />
                      </Match>
                      <Match when={current().state.chat}>
                        <ChatScreen
                          workspace={current()}
                          onBack={back}
                          onOpenSettings={(agentId) => setScreen({ kind: "agent-settings", agentId })}
                          onOpen={(agentId, taskId) => openAgent(agentId, taskId)}
                        />
                      </Match>
                    </Switch>
                  )}
                </Show>
              </section>
            </div>
          )}
        </Match>
      </Switch>
      <BrowserAsks />
    </>
  );
}

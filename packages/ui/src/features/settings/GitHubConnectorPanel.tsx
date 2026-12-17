import {
  type GitHubConnectorAccount,
  type GitHubConnectorRepositories,
  type GitHubConnectorStatus,
  githubConnectorAccountsState,
  MAX_GITHUB_CONNECTOR_ACCOUNTS,
} from "@openbot/contracts/ipc";
import type { AppTextKey } from "@openbot/i18n";
import {
  Alert,
  AlertActions,
  AlertContent,
  AlertDescription,
  AlertIcon,
  AlertTitle,
  Badge,
  Button,
  Check,
  CopyButton,
  ExternalLink,
  Input,
  Item,
  ItemActions,
  ItemContent,
  ItemGroup,
  ItemMedia,
  ItemTitle,
  Link2Off,
  Lock,
  Plus,
  PlushLoader,
  Search,
  SettingsSection,
  Text,
  TriangleAlert,
  UserAvatar,
} from "@openbot/ui";
import { createEffect, createMemo, createSignal, For, Match, Show, Switch } from "solid-js";
import { useText } from "../../text";
import { GitHubTile } from "./brand-marks";
import {
  DangerZone,
  IntegrationPage,
  type IntegrationPageSlots,
  type IntegrationStatus,
  Stepper,
  WizardDialog,
  type WizardLink,
} from "./IntegrationLayout";

export interface GitHubConnectorPanelProps extends IntegrationPageSlots {
  hostName?: string | undefined;
  status: GitHubConnectorStatus;
  busy: boolean;
  repositories: GitHubConnectorRepositories | null;
  repositoriesError: string | null;
  onConnect: () => void;
  onCancel: () => void;
  onDisconnect: () => void;
  onDisconnectAccount: (login: string) => void;
  onOpenVerification: () => void;
  onOpenInstall: () => void;
}

export type GitHubConnection = Pick<
  GitHubConnectorPanelProps,
  | "hostName"
  | "status"
  | "busy"
  | "repositories"
  | "repositoriesError"
  | "onConnect"
  | "onCancel"
  | "onOpenVerification"
  | "onOpenInstall"
>;

type ConnectStep = "waiting" | "code" | "failed" | "connected";

function connectStep(status: GitHubConnectorStatus, busy: boolean): ConnectStep {
  if (status.state === "pending") return status.userCode ? "code" : "waiting";
  if (status.state === "connected") return "connected";
  return busy ? "waiting" : "failed";
}

function addAccountStep(status: GitHubConnectorStatus, busy: boolean, signInStarted: boolean): ConnectStep {
  if (status.state === "pending") return status.userCode ? "code" : "waiting";
  if (busy) return "waiting";
  if (status.error) return "failed";
  if (!signInStarted) return "waiting";
  return status.state === "connected" ? "connected" : "failed";
}

function addedAccount(
  status: GitHubConnectorStatus,
  knownAccounts: readonly GitHubConnectorAccount[],
): GitHubConnectorAccount | null {
  const before = new Map(knownAccounts.map((account) => [account.login.toLowerCase(), account.state]));
  return (
    (status.accounts ?? []).find((account) => {
      const state = before.get(account.login.toLowerCase());
      return state === undefined || (state === "expired" && account.state === "connected");
    }) ?? null
  );
}

export const GITHUB_STATUS = {
  disconnected: { status: "idle", label: "marketplace.app.notConnected" },
  pending: { status: "connecting", label: "connector.github.statusConnecting" },
  connected: { status: "connected", label: "connector.github.statusConnected" },
  expired: { status: "attention", label: "connector.github.statusExpired" },
} as const satisfies Record<GitHubConnectorStatus["state"], { status: IntegrationStatus; label: AppTextKey }>;

export function GitHubConnectorPanel(props: GitHubConnectorPanelProps) {
  const { t } = useText();
  const [connectOpen, setConnectOpen] = createSignal(false);
  const [confirmOpen, setConfirmOpen] = createSignal(false);
  const [removing, setRemoving] = createSignal<string | null>(null);
  const [knownAccounts, setKnownAccounts] = createSignal<readonly GitHubConnectorAccount[]>([]);
  createEffect(
    () => props.status.state,
    (state) => {
      if (state === "pending") setConnectOpen(true);
    },
  );
  const header = () => GITHUB_STATUS[props.status.state];
  const login = () => props.status.login ?? "";
  const failure = () => {
    const message = props.status.error;
    if (connectOpen() || props.status.state === "expired" || !message) return null;
    return { title: t("connector.github.actionFailed"), message };
  };

  const accounts = () => props.status.accounts ?? [];
  const multiAccount = () => props.status.accounts !== null;
  const accountsState = () => githubConnectorAccountsState(props.status);
  const hasAccount = () => accountsState() === "connected" || accountsState() === "expired";
  const canAddAccount = () =>
    multiAccount() && accounts().length > 0 && accounts().length < MAX_GITHUB_CONNECTOR_ACCOUNTS && hasAccount();
  const connect = () => {
    setKnownAccounts(accounts());
    setConnectOpen(true);
    props.onConnect();
  };
  const closeConnect = () => {
    if (props.status.state === "pending") props.onCancel();
    else cancelRunning(props);
    setConnectOpen(false);
  };
  const confirmDisconnect = () => {
    setConfirmOpen(false);
    props.onDisconnect();
  };
  const confirmRemove = () => {
    const login = removing();
    setRemoving(null);
    if (login) props.onDisconnectAccount(login);
  };

  return (
    <IntegrationPage
      class="github-connector"
      logo={<GitHubTile />}
      name={t("connector.github.title")}
      status={header().status}
      statusLabel={t(header().label)}
      subtitle={
        props.hostName
          ? t("connector.github.descriptionHost", { host: props.hostName })
          : t("connector.github.description")
      }
      actions={
        <Show when={props.status.state === "disconnected"}>
          <Button type="button" size="sm" loading={props.busy} onClick={connect}>
            {t("connector.github.connect")}
          </Button>
        </Show>
      }
      failure={failure()}
      alert={
        <Show when={props.status.state === "expired"}>
          <Alert tone="warning" role="alert">
            <AlertIcon>
              <TriangleAlert />
            </AlertIcon>
            <AlertContent>
              <AlertTitle>{t("connector.github.expiredTitle")}</AlertTitle>
              <AlertDescription>{t("connector.github.expiredDescription", { login: login() })}</AlertDescription>
            </AlertContent>
            <AlertActions>
              <Button type="button" size="sm" loading={props.busy} onClick={connect}>
                {t("connector.github.reconnect")}
              </Button>
            </AlertActions>
          </Alert>
        </Show>
      }
      tagline={props.tagline}
      intro={props.intro}
      details={props.details}
      danger={
        <Show when={hasAccount()}>
          <DangerZone
            title={t("connector.github.disconnectTitle")}
            description={t("connector.github.disconnectSummary")}
            action={t("connector.github.disconnect")}
            busy={props.busy}
            onAction={() => setConfirmOpen(true)}
          />
        </Show>
      }
    >
      <Show when={hasAccount()}>
        <Show
          when={multiAccount() && accounts().length > 0}
          fallback={
            <SettingsSection title={t("connector.github.accountTitle")}>
              <ItemGroup class="settings-modal-card">
                <Item class="settings-modal-row">
                  <ItemMedia>
                    <GitHubAvatar login={login()} avatarUrl={props.status.avatarUrl} />
                  </ItemMedia>
                  <ItemContent>
                    <ItemTitle>@{login()}</ItemTitle>
                  </ItemContent>
                </Item>
              </ItemGroup>
            </SettingsSection>
          }
        >
          <AccountsSection
            accounts={accounts()}
            busy={props.busy}
            canAdd={canAddAccount()}
            onAdd={connect}
            onReconnect={connect}
            onRemove={setRemoving}
          />
        </Show>
      </Show>

      <Show when={accountsState() === "connected"}>
        <RepositoriesSection
          busy={props.busy}
          repositories={props.repositories}
          repositoriesError={props.repositoriesError}
          onOpenInstall={props.onOpenInstall}
        />
      </Show>

      <ConnectDialog {...props} open={connectOpen()} knownAccounts={knownAccounts()} onClose={closeConnect} />
      <DisconnectDialog
        open={confirmOpen()}
        login={login()}
        hostName={props.hostName}
        onConfirm={confirmDisconnect}
        allAccounts={accounts().length > 1}
        onClose={() => setConfirmOpen(false)}
      />
      <RemoveAccountDialog login={removing()} onConfirm={confirmRemove} onClose={() => setRemoving(null)} />
    </IntegrationPage>
  );
}

function GitHubAvatar(props: { login: string; avatarUrl: string | null }) {
  return (
    <UserAvatar
      user={{ name: props.login, email: `${props.login}@users.noreply.github.com`, avatarUrl: props.avatarUrl }}
      class="github-connector-avatar"
      decorative
    />
  );
}

function AccountsSection(props: {
  accounts: readonly GitHubConnectorAccount[];
  busy: boolean;
  canAdd: boolean;
  onAdd: () => void;
  onReconnect: () => void;
  onRemove: (login: string) => void;
}) {
  const { t } = useText();
  return (
    <SettingsSection
      title={t("connector.github.accountsTitle")}
      description={props.accounts.length > 1 ? t("connector.github.accountsDescription") : undefined}
      actions={
        <Show when={props.canAdd}>
          <Button type="button" size="sm" variant="outline" disabled={props.busy} onClick={props.onAdd}>
            <Plus size={14} aria-hidden="true" />
            {t("connector.github.addAccount")}
          </Button>
        </Show>
      }
    >
      <ItemGroup class="settings-modal-card">
        <For each={props.accounts} keyed={(account) => account.login}>
          {(account) => (
            <Item class="settings-modal-row">
              <ItemMedia>
                <GitHubAvatar login={account().login} avatarUrl={account().avatarUrl} />
              </ItemMedia>
              <ItemContent>
                <ItemTitle>@{account().login}</ItemTitle>
              </ItemContent>
              <ItemActions>
                <Show when={account().state === "expired"}>
                  <Badge variant="secondary">{t("connector.github.statusExpired")}</Badge>
                  <Button type="button" size="sm" variant="outline" disabled={props.busy} onClick={props.onReconnect}>
                    {t("connector.github.reconnect")}
                  </Button>
                </Show>
                <Show when={props.accounts.length > 1}>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    disabled={props.busy}
                    aria-label={t("connector.github.removeAccountLabel", { login: account().login })}
                    onClick={() => props.onRemove(account().login)}
                  >
                    {t("connector.github.removeAccount")}
                  </Button>
                </Show>
              </ItemActions>
            </Item>
          )}
        </For>
      </ItemGroup>
    </SettingsSection>
  );
}

function RemoveAccountDialog(props: { login: string | null; onConfirm: () => void; onClose: () => void }) {
  const { t } = useText();
  return (
    <WizardDialog
      open={props.login !== null}
      closeLabel={t("connector.github.close")}
      onClose={props.onClose}
      logo={<GitHubTile />}
      link="broken"
      title={t("connector.github.removeAccountConfirmTitle", { login: props.login ?? "" })}
      description={t("connector.github.removeAccountConfirmDescription", { login: props.login ?? "" })}
      footer={
        <>
          <Button type="button" variant="ghost" onClick={props.onClose}>
            {t("connector.github.keepConnected")}
          </Button>
          <Button
            type="button"
            variant="destructive"
            class="integration-confirm"
            data-cuelume-tap="close"
            data-cuelume-emphasis="strong"
            onClick={props.onConfirm}
          >
            <Link2Off aria-hidden="true" />
            {t("connector.github.removeAccount")}
          </Button>
        </>
      }
    />
  );
}

function RepositoriesSection(props: {
  busy: boolean;
  repositories: GitHubConnectorRepositories | null;
  repositoriesError: string | null;
  onOpenInstall: () => void;
}) {
  const { t } = useText();
  const [query, setQuery] = createSignal("");
  const matches = createMemo(() => {
    const needle = query().trim().toLowerCase();
    const all = props.repositories?.repositories ?? [];
    return needle ? all.filter((repository) => repository.fullName.toLowerCase().includes(needle)) : all;
  });
  const listed = () => props.repositories?.repositories.length ?? 0;
  return (
    <SettingsSection
      title={t("connector.github.repositoriesTitle")}
      description={t("connector.github.repositoriesDescription")}
      actions={
        <Button type="button" size="sm" variant="outline" disabled={props.busy} onClick={props.onOpenInstall}>
          <ExternalLink size={14} aria-hidden="true" />
          {t("connector.github.chooseRepositories")}
        </Button>
      }
    >
      <Show when={!props.repositoriesError || listed() > 0}>
        <ItemGroup class="settings-modal-card">
          <Show
            when={props.repositories}
            fallback={
              <Text class="integration-card-note" tone="muted" variant="caption">
                {t("connector.github.repositoriesLoading")}
              </Text>
            }
          >
            {(list) => (
              <Show
                when={list().repositories.length > 0}
                fallback={
                  <Text class="integration-card-note" tone="muted" variant="caption">
                    {t("connector.github.noRepositories")}
                  </Text>
                }
              >
                <div class="integration-card-body">
                  <div class="github-connector-search">
                    <Search aria-hidden="true" />
                    <Input
                      type="search"
                      size="sm"
                      placeholder={t("connector.github.filterPlaceholder", { count: list().repositories.length })}
                      aria-label={t("connector.github.filterLabel")}
                      value={query()}
                      onInput={(event) => setQuery(event.currentTarget.value)}
                    />
                  </div>
                  <Show
                    when={matches().length > 0}
                    fallback={
                      <Text variant="caption" tone="muted">
                        {t("connector.github.noMatch", { query: query().trim() })}
                      </Text>
                    }
                  >
                    <ul class="github-connector-repository-list" aria-label={t("connector.github.repositoriesTitle")}>
                      <For each={matches()} keyed={(repository) => repository.fullName}>
                        {(repository) => {
                          const slash = () => repository().fullName.indexOf("/");
                          return (
                            <li class="github-connector-repository">
                              <Text as="span" class="github-connector-repository-name" variant="body-sm" truncate>
                                <span class="github-connector-repository-owner">
                                  {repository().fullName.slice(0, slash() + 1)}
                                </span>
                                {repository().fullName.slice(slash() + 1)}
                              </Text>
                              <Show when={repository().private}>
                                <Badge variant="secondary" class="github-connector-private">
                                  <Lock size={12} aria-hidden="true" />
                                  {t("connector.github.private")}
                                </Badge>
                              </Show>
                            </li>
                          );
                        }}
                      </For>
                    </ul>
                  </Show>
                </div>
                <Show when={list().total > list().repositories.length}>
                  <Text class="integration-card-note" tone="muted" variant="caption">
                    {t("connector.github.moreRepositories", { count: list().total - list().repositories.length })}
                  </Text>
                </Show>
              </Show>
            )}
          </Show>
        </ItemGroup>
      </Show>
    </SettingsSection>
  );
}

function cancelRunning(connection: GitHubConnection) {
  const step = connectStep(connection.status, connection.busy);
  if (step === "waiting" || step === "code") connection.onCancel();
}

export function GitHubConnectDialog(props: GitHubConnection & { open: boolean; onClose: () => void }) {
  const close = () => {
    cancelRunning(props);
    props.onClose();
  };
  return <ConnectDialog {...props} onClose={close} />;
}

function ConnectDialog(
  props: GitHubConnection & {
    open: boolean;
    knownAccounts?: readonly GitHubConnectorAccount[];
    onClose: () => void;
  },
) {
  const { t, sourceText } = useText();
  const [signInStarted, setSignInStarted] = createSignal(false);
  createEffect(
    () => props.open,
    (open) => {
      if (!open) setSignInStarted(false);
    },
  );
  createEffect(
    () => props.status.state,
    (state) => {
      if (state === "pending") setSignInStarted(true);
    },
  );
  const adding = () => (props.knownAccounts?.length ?? 0) > 0;
  const step = () =>
    adding() ? addAccountStep(props.status, props.busy, signInStarted()) : connectStep(props.status, props.busy);
  const connectedAccount = () =>
    addedAccount(props.status, props.knownAccounts ?? []) ?? {
      login: props.status.login ?? "",
      avatarUrl: props.status.avatarUrl,
    };
  const link = (): WizardLink => (step() === "connected" ? "connected" : step() === "failed" ? "broken" : "connecting");
  const noRepositories = () => props.repositories?.total === 0;
  const running = () => step() === "waiting" || step() === "code";
  const title = () => {
    switch (step()) {
      case "waiting":
        return t("connector.github.waiting");
      case "code":
        return t("connector.github.pendingTitle");
      case "failed":
        return t("connector.github.failedTitle");
      case "connected":
        return t("connector.github.connectedAs", { login: connectedAccount().login });
    }
  };
  const description = () => {
    switch (step()) {
      case "waiting":
        return t("connector.github.requestingCode");
      case "code":
        return adding() ? t("connector.github.addAccountHint") : t("connector.github.pendingDescription");
      case "failed":
        return props.status.error ? sourceText(props.status.error) : t("connector.github.actionFailed");
      case "connected":
        return noRepositories() ? t("connector.github.noRepositories") : t("connector.github.repositoriesDescription");
    }
  };
  const steps = () => [t("connector.github.stepSignIn"), t("connector.github.stepConnected")];
  return (
    <WizardDialog
      open={props.open}
      closeLabel={running() ? t("connector.github.cancelConnecting") : t("connector.github.close")}
      dismissible={!running()}
      onClose={props.onClose}
      logo={<GitHubTile />}
      link={link()}
      title={title()}
      description={description()}
      stepper={
        <Stepper
          steps={steps()}
          current={step() === "connected" ? steps().length : 0}
          label={t("connector.github.connect")}
        />
      }
      footer={
        <Switch>
          <Match when={step() === "waiting"}>
            <Button type="button" size="sm" variant="ghost" onClick={props.onClose}>
              {t("connector.github.cancel")}
            </Button>
          </Match>
          <Match when={step() === "code" && props.status.userCode}>
            {(code) => (
              <>
                <CopyButton
                  value={code()}
                  size="sm"
                  variant="outline"
                  label={t("connector.github.copyCode")}
                  copiedLabel={t("connector.github.codeCopied")}
                />
                <Button
                  type="button"
                  size="sm"
                  disabled={!props.status.verificationUri}
                  onClick={props.onOpenVerification}
                >
                  <ExternalLink size={14} aria-hidden="true" />
                  {t("connector.github.openGitHub")}
                </Button>
              </>
            )}
          </Match>
          <Match when={step() === "failed"}>
            <Button type="button" size="sm" variant="ghost" onClick={props.onClose}>
              {t("connector.github.cancel")}
            </Button>
            <Button type="button" size="sm" onClick={props.onConnect}>
              {t("connector.github.connect")}
            </Button>
          </Match>
          <Match when={step() === "connected" && noRepositories()}>
            <Button type="button" size="sm" variant="ghost" onClick={props.onClose}>
              {t("connector.github.later")}
            </Button>
            <Button type="button" size="sm" disabled={props.busy} onClick={props.onOpenInstall}>
              <ExternalLink size={14} aria-hidden="true" />
              {t("connector.github.chooseRepositories")}
            </Button>
          </Match>
          <Match when={step() === "connected"}>
            <Button type="button" size="sm" variant="outline" disabled={props.busy} onClick={props.onOpenInstall}>
              <ExternalLink size={14} aria-hidden="true" />
              {t("connector.github.chooseRepositories")}
            </Button>
            <Button type="button" size="sm" onClick={props.onClose}>
              {t("connector.github.done")}
            </Button>
          </Match>
        </Switch>
      }
    >
      <Switch>
        <Match when={step() === "waiting"}>
          <div class="github-connector-center">
            <PlushLoader size={48} label={t("connector.github.waiting")} />
          </div>
        </Match>
        <Match when={step() === "code" && props.status.userCode}>
          {(code) => (
            <>
              <DeviceCode code={code()} />
              <div class="github-connector-waiting" aria-live="polite">
                <PlushLoader size={32} />
                <Text variant="caption" tone="muted">
                  {t("connector.github.waiting")}
                </Text>
              </div>
            </>
          )}
        </Match>
        <Match when={step() === "connected"}>
          <div class="github-connector-done">
            <GitHubAvatar login={connectedAccount().login} avatarUrl={connectedAccount().avatarUrl} />
            <div>
              <Text variant="label">@{connectedAccount().login}</Text>
              <Show
                when={props.repositories}
                fallback={
                  <Show
                    when={props.repositoriesError}
                    fallback={
                      <Text variant="caption" tone="muted">
                        {t("connector.github.repositoriesLoading")}
                      </Text>
                    }
                  >
                    {(message) => (
                      <Text variant="caption" tone="danger" role="alert">
                        {message()}
                      </Text>
                    )}
                  </Show>
                }
              >
                {(list) => (
                  <Text variant="caption" tone="muted">
                    {props.hostName
                      ? t("connector.github.connectedSummaryHost", { count: list().total, host: props.hostName })
                      : t("connector.github.connectedSummary", { count: list().total })}
                  </Text>
                )}
              </Show>
            </div>
          </div>
        </Match>
      </Switch>
    </WizardDialog>
  );
}

function DeviceCode(props: { code: string }) {
  const { t } = useText();
  return (
    <div class="github-connector-code">
      <span class="sr-only">{t("connector.github.codeLabel", { code: props.code })}</span>
      <For each={props.code.split("")}>
        {(char) => (
          <span
            class="github-connector-code-char"
            data-separator={char === "-" ? "true" : undefined}
            aria-hidden="true"
          >
            {char}
          </span>
        )}
      </For>
    </div>
  );
}

function DisconnectDialog(props: {
  open: boolean;
  login: string;
  hostName: string | undefined;
  allAccounts: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const { t } = useText();
  return (
    <WizardDialog
      open={props.open}
      closeLabel={t("connector.github.close")}
      onClose={props.onClose}
      logo={<GitHubTile />}
      link="broken"
      title={t("connector.github.disconnectConfirmTitle")}
      description={disconnectDescription(props, t)}
      footer={
        <>
          <Button type="button" variant="ghost" onClick={props.onClose}>
            {t("connector.github.keepConnected")}
          </Button>
          <Button
            type="button"
            variant="destructive"
            class="integration-confirm"
            data-cuelume-tap="close"
            data-cuelume-emphasis="strong"
            onClick={props.onConfirm}
          >
            <Link2Off aria-hidden="true" />
            {t("connector.github.disconnect")}
          </Button>
        </>
      }
    >
      <ul class="integration-effects">
        <li data-tone="danger">
          <span class="integration-effect-icon" aria-hidden="true">
            <Link2Off />
          </span>
          {t("connector.github.disconnectEffectTools")}
        </li>
        <li>
          <span class="integration-effect-icon" aria-hidden="true">
            <ExternalLink />
          </span>
          {t("connector.github.disconnectEffectRevoke")}
        </li>
        <li data-tone="success">
          <span class="integration-effect-icon" aria-hidden="true">
            <Check />
          </span>
          {props.hostName
            ? t("connector.github.disconnectEffectKeptHost", { host: props.hostName })
            : t("connector.github.disconnectEffectKept")}
        </li>
      </ul>
    </WizardDialog>
  );
}

function disconnectDescription(
  props: { login: string; hostName: string | undefined; allAccounts: boolean },
  t: ReturnType<typeof useText>["t"],
) {
  if (props.allAccounts) {
    return props.hostName
      ? t("connector.github.disconnectAllDescriptionHost", { host: props.hostName })
      : t("connector.github.disconnectAllDescription");
  }
  return props.hostName
    ? t("connector.github.disconnectConfirmDescriptionHost", { login: props.login, host: props.hostName })
    : t("connector.github.disconnectConfirmDescription", { login: props.login });
}

import { type AgentProviderId, type AgentStatus, isAgentProvider, relayCallbackQuery } from "@openbot/contracts/ipc";
import { sourceText as englishSourceText } from "@openbot/i18n/mobile";
import * as Clipboard from "expo-clipboard";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { Spinner, Typography } from "heroui-native";
import { useCallback, useEffect, useRef, useState } from "react";
import { Linking } from "react-native";
import { useCSSVariable } from "uniwind";
import { PasteButton } from "@/features/servers/components/paste-button";
import { ServerLoadFailedView } from "@/features/servers/components/server-load-failed-view";
import { ServerUnavailablePage } from "@/features/servers/components/server-unavailable-page";
import { SignInSteps } from "@/features/servers/components/sign-in-steps";
import { type ProviderAdmin, relayPage } from "@/features/servers/model/provider-admin";
import { useRelayStatusRetry } from "@/features/servers/model/use-relay-status-retry";
import { useRefreshProviderAccounts, useServerProviders } from "@/features/servers/model/use-server-providers";
import {
  SettingsContent,
  SettingsNote,
  SettingsRow,
  SettingsSection,
} from "@/features/settings/components/settings-content";
import { RowIcon } from "@/features/settings/components/settings-row-icon";
import { SaveError } from "@/shared/components/save-error";
import { SheetFormField } from "@/shared/components/sheet-form-field";
import { SheetSaveAction } from "@/shared/components/sheet-save-action";
import { haptics } from "@/shared/lib/haptics";
import { currentText, useText } from "@/shared/lib/text";
import { ExternalLink, RotateCcw, X } from "@/shared/ui/icons";

const RELAY_POLL_MS = 1000;

type SignIn =
  | { kind: "starting"; accountId?: string }
  | { kind: "code"; userCode: string; url: string; accountId?: string }
  | { kind: "paste"; url: string; accountId?: string }
  | { kind: "link"; url: string; accountId?: string }
  | { kind: "relay"; flowId: string; page: { url: string; state: string | null; paste: boolean } | null };

type CodeSignInAttempt = { key: string; number: number };

const latestCodeSignInAttempts = new Map<string, number>();

function startCodeSignInAttempt(serverId: string, provider: AgentProviderId): CodeSignInAttempt {
  const key = `${serverId}\n${provider}`;
  const number = (latestCodeSignInAttempts.get(key) ?? 0) + 1;
  latestCodeSignInAttempts.set(key, number);
  return { key, number };
}

function isLatestCodeSignInAttempt(attempt: CodeSignInAttempt | null): boolean {
  return attempt !== null && latestCodeSignInAttempts.get(attempt.key) === attempt.number;
}

function providerSignInWaits(status: AgentStatus, provider: AgentProviderId): boolean {
  const row = status.providers?.find((candidate) => candidate.id === provider);
  return row?.connectionState === "connecting" || row?.signInPending === true;
}

function showsProviderCode(signIn: SignIn | null): boolean {
  if (signIn === null || signIn.kind === "relay" || signIn.kind === "starting") return false;
  return signIn.accountId === undefined;
}

export function ServerProviderSignInScreen() {
  const { t, sourceText, errorMessage } = useText();
  const params = useLocalSearchParams<{
    serverId: string;
    provider: string;
    method: string;
    account?: string;
    add?: string;
  }>();
  const serverId = params.serverId;
  const provider = isAgentProvider(params.provider) ? params.provider : null;
  const method =
    params.method === "code" || params.method === "relay" || params.method === "account-code" ? params.method : null;
  const account = params.account ? params.account : params.add === "1" ? null : undefined;
  const [signIn, setSignIn] = useState<SignIn | null>(null);
  const providers = useServerProviders(serverId, {
    watchStatus: signIn !== null && signIn.kind !== "relay" && method !== "account-code",
  });
  const { available, admin, status, rows, applyStatus, refreshStatus } = providers;
  const refreshAccounts = useRefreshProviderAccounts(serverId);
  const retry = useRelayStatusRetry();
  const row = rows.find((candidate) => candidate.id === provider);
  const off = row?.status?.off === true;
  const locked = useRef(false);
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<{ text: string; cause?: unknown } | null>(null);
  const [code, setCode] = useState("");
  const [address, setAddress] = useState("");

  async function run(key: string, operation: () => Promise<void>) {
    if (locked.current) return;
    locked.current = true;
    setPending(key);
    setError(null);
    try {
      await operation();
    } catch (cause) {
      setError({ text: errorMessage(cause, t("mobile.server.providers.actionFailed")), cause });
      void haptics.notification("error");
    } finally {
      locked.current = false;
      setPending(null);
    }
  }

  const close = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace({ pathname: "/server-settings/provider", params: { serverId, provider: params.provider } });
  }, [serverId, params.provider]);

  const active = useRef<{ admin: ProviderAdmin; signIn: SignIn; provider: AgentProviderId } | null>(null);
  const finished = useRef(false);
  const finish = useCallback(() => {
    if (finished.current) return;
    finished.current = true;
    active.current = null;
    void haptics.notification("success");
    void refreshStatus();
    void refreshAccounts();
    close();
  }, [refreshStatus, refreshAccounts, close]);

  const state = row?.status?.state;
  const connecting = row?.status?.connectionState === "connecting";
  const [reconnecting, setReconnecting] = useState(false);
  const [sawConnecting, setSawConnecting] = useState(false);
  useEffect(() => {
    if (signIn !== null && connecting) setSawConnecting(true);
  }, [signIn, connecting]);
  useEffect(() => {
    if (state !== "available" || signIn === null || signIn.kind === "relay" || signIn.kind === "starting") return;
    if (method === "account-code") return;
    if (reconnecting && (connecting || !sawConnecting)) return;
    finish();
  }, [state, connecting, signIn, reconnecting, sawConnecting, finish, method]);

  const codeShown = method === "code" && showsProviderCode(signIn);
  const codeWaits = connecting || row?.status?.signInPending === true;
  const statusMessage = row?.status?.message ?? null;
  const [sawCodeWait, setSawCodeWait] = useState(false);
  useEffect(() => {
    if (codeShown && codeWaits) setSawCodeWait(true);
  }, [codeShown, codeWaits]);
  useEffect(() => {
    if (!codeShown || !sawCodeWait || codeWaits || state === "available") return;
    active.current = null;
    setSawCodeWait(false);
    setSignIn(null);
    setCode("");
    setError({ text: sourceText(statusMessage ?? englishSourceText("error.provider.codeLoginNotWaiting")) });
    void haptics.notification("error");
  }, [codeShown, sawCodeWait, codeWaits, state, statusMessage, sourceText]);

  const codeAttempt = useRef<CodeSignInAttempt | null>(null);
  useEffect(() => {
    if (finished.current) return;
    active.current =
      admin && provider && signIn && (signIn.kind !== "starting" || signIn.accountId !== undefined || method === "code")
        ? { admin, signIn, provider }
        : null;
  }, [admin, provider, signIn, method]);
  const afterCancel = useRef({ applyStatus, refreshAccounts });
  afterCancel.current = { applyStatus, refreshAccounts };
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      const current = active.current;
      if (!current) return;
      const providerWide = current.signIn.kind !== "relay" && current.signIn.accountId === undefined;
      if (providerWide && !isLatestCodeSignInAttempt(codeAttempt.current)) return;
      const after = afterCancel.current;
      void cancelSignIn(current.admin, current.provider, current.signIn)
        .then(after.applyStatus, () => undefined)
        .finally(() => void after.refreshAccounts());
    };
  }, []);

  const relayFlow = signIn?.kind === "relay" ? signIn.flowId : null;
  const relayReady = signIn?.kind === "relay" && signIn.page !== null;
  useEffect(() => {
    if (!admin || !relayFlow) return;
    let current = true;
    retry.reset();
    const timer = setInterval(() => {
      admin.relayStatus(relayFlow).then(
        (relay) => {
          if (!current) return;
          retry.reset();
          if (relay.result) {
            if (!relay.result.error) {
              finish();
              return;
            }
            setSignIn(null);
            setAddress("");
            setError({ text: sourceText(relay.result.error) });
            void haptics.notification("error");
            void refreshStatus();
            void refreshAccounts();
            return;
          }
          if (!relay.authorizeUrl || relayReady) return;
          const page = relayPage(relay.authorizeUrl);
          if ("error" in page) {
            setSignIn(null);
            setError({ text: currentText().t(page.error) });
            void admin.cancelRelay(relayFlow).then(applyStatus, () => undefined);
            return;
          }
          setSignIn({ kind: "relay", flowId: relayFlow, page });
          if (!page.paste)
            void Linking.openURL(page.url).catch((cause: unknown) =>
              setError({ text: currentText().t("mobile.server.providers.openFailed"), cause }),
            );
        },
        (cause: unknown) => {
          if (!current) return;
          if (!retry.failedTooLong()) return;
          setSignIn(null);
          setAddress("");
          setError({
            text: currentText().errorMessage(cause, currentText().t("mobile.server.providers.actionFailed")),
            cause,
          });
          void haptics.notification("error");
        },
      );
    }, RELAY_POLL_MS);
    return () => {
      current = false;
      clearInterval(timer);
    };
  }, [admin, relayFlow, relayReady, sourceText, applyStatus, refreshStatus, refreshAccounts, finish, retry]);

  const accountCode = admin?.accounts?.code ?? null;
  const accountCodeId = signIn && signIn.kind !== "relay" ? (signIn.accountId ?? null) : null;
  useEffect(() => {
    if (!accountCode || !provider || !accountCodeId) return;
    let current = true;
    const timer = setInterval(() => {
      accountCode.status(provider, accountCodeId).then(
        (status) => {
          if (!current || !status.result) return;
          if (!status.result.error) {
            finish();
            return;
          }
          setSignIn(null);
          setCode("");
          setError({ text: sourceText(status.result.error) });
          void haptics.notification("error");
          void refreshAccounts();
        },
        (cause: unknown) => {
          if (!current) return;
          void accountCode
            .cancel(provider, accountCodeId)
            .catch(() => undefined)
            .finally(() => void refreshAccounts());
          setSignIn(null);
          setCode("");
          setError({
            text: currentText().errorMessage(cause, currentText().t("mobile.server.providers.actionFailed")),
            cause,
          });
          void haptics.notification("error");
        },
      );
    }, RELAY_POLL_MS);
    return () => {
      current = false;
      clearInterval(timer);
    };
  }, [accountCode, provider, accountCodeId, sourceText, refreshAccounts, finish]);

  function startSignIn() {
    if (!admin || !provider || !method || off || locked.current) return;
    setReconnecting(state === "available");
    setSawConnecting(false);
    setSawCodeWait(false);
    setSignIn({ kind: "starting" });
    void run("sign-in", async () => {
      try {
        if (method === "relay") {
          const flowId =
            account !== undefined && admin.accounts
              ? await admin.accounts.startRelay(provider, account)
              : await admin.startRelay(provider);
          if (!mounted.current) {
            void admin.cancelRelay(flowId).catch(() => undefined);
            return;
          }
          setSignIn({ kind: "relay", flowId, page: null });
          return;
        }
        if (method === "account-code") {
          const accountSignIn = admin.accounts?.code;
          if (!accountSignIn || account === undefined)
            throw new Error(currentText().t("mobile.server.providers.signInUnsupported"));
          const { accountId, start } = await accountSignIn.start(provider, account);
          if (!mounted.current) {
            void accountSignIn
              .cancel(provider, accountId)
              .catch(() => undefined)
              .finally(() => void refreshAccounts());
            return;
          }
          void refreshAccounts();
          if (start.kind === "connected") setSignIn({ kind: "starting", accountId });
          else if (start.kind === "code")
            setSignIn({
              kind: "code",
              userCode: start.userCode,
              url: start.verificationUrlComplete ?? start.verificationUrl,
              accountId,
            });
          else setSignIn({ kind: start.kind, url: start.verificationUrl, accountId });
          return;
        }
        const attempt = startCodeSignInAttempt(serverId, provider);
        codeAttempt.current = attempt;
        const started = await admin.startCodeSignIn(provider);
        if (!mounted.current) {
          if (started.kind !== "connected" && isLatestCodeSignInAttempt(attempt))
            void admin.cancelCodeSignIn(provider).catch(() => undefined);
          return;
        }
        if (started.kind === "connected") {
          await applyStatus(await admin.readStatus());
          finish();
          return;
        }
        if (started.kind === "code") {
          setSignIn({
            kind: "code",
            userCode: started.userCode,
            url: started.verificationUrlComplete ?? started.verificationUrl,
          });
          return;
        }
        setSignIn({ kind: started.kind, url: started.verificationUrl });
      } catch (cause) {
        setSignIn(null);
        throw cause;
      }
    });
  }

  const started = useRef(false);
  const ready = Boolean(admin && row && status.data);
  useEffect(() => {
    if (!ready || started.current) return;
    started.current = true;
    startSignIn();
  });

  if (!available)
    return <ServerUnavailablePage serverId={serverId} permits={(checks) => checks.canManageProviders(serverId)} />;
  if (!admin || !provider || !method || !row || !status.data)
    return (
      <SettingsContent>
        {provider && method && status.isError ? (
          <ServerLoadFailedView
            title={t("mobile.server.providers.loadFailed")}
            error={status.error}
            retrying={status.isFetching}
            onRetry={() => void status.refetch()}
          />
        ) : (
          <SettingsNote>
            {t(provider && method ? "mobile.server.providers.loading" : "mobile.server.providers.unavailable")}
          </SettingsNote>
        )}
      </SettingsContent>
    );

  const busy = pending !== null;
  const title =
    account === null
      ? t("mobile.server.providers.addAccount")
      : t("mobile.server.providers.signInTo", { name: row.name });

  return (
    <SettingsContent>
      <Stack.Screen options={{ title }} />
      <SaveError error={error?.text ?? null} cause={error?.cause} className="px-4" />
      {signIn ? (
        <SignInSection
          signIn={signIn}
          chatgpt={provider === "codex"}
          busy={busy}
          code={code}
          address={address}
          onCode={setCode}
          onAddress={setAddress}
          onOpen={(url) =>
            void Linking.openURL(url).catch((cause: unknown) =>
              setError({ text: t("mobile.server.providers.openFailed"), cause }),
            )
          }
          onCopy={(value) =>
            void Clipboard.setStringAsync(value).then(
              () => haptics.notification("success"),
              (cause: unknown) => setError({ text: t("mobile.server.providers.copyFailed"), cause }),
            )
          }
          onSubmitCode={() =>
            void run("submit", async () => {
              if (signIn.kind === "paste" && signIn.accountId !== undefined) {
                if (!admin.accounts?.code) return;
                await admin.accounts.code.submit(provider, signIn.accountId, code.trim());
              } else {
                try {
                  await applyStatus(await admin.submitCode(provider, code.trim()));
                } catch (cause) {
                  const next = await admin.readStatus().catch(() => null);
                  if (!next) throw cause;
                  const ended = !providerSignInWaits(next, provider);
                  const connected =
                    next.providers?.find((candidate) => candidate.id === provider)?.state === "available";
                  if (ended && connected && !reconnecting) {
                    await applyStatus(next);
                    return;
                  }
                  if (ended && mounted.current) {
                    active.current = null;
                    setSawCodeWait(false);
                    setSignIn(null);
                    setCode("");
                  }
                  await applyStatus(next);
                  throw cause;
                }
              }
              setCode("");
            })
          }
          onSubmitAddress={() =>
            void run("submit", async () => {
              if (signIn.kind !== "relay" || !signIn.page) return;
              const query = relayCallbackQuery(address, signIn.page.state);
              if (query === null) throw new Error(currentText().t("mobile.server.providers.relayAddressInvalid"));
              const relay = await admin.completeRelay(signIn.flowId, query);
              if (relay.result?.error) throw new Error(sourceText(relay.result.error));
              if (relay.result) finish();
            })
          }
          onCancel={close}
        />
      ) : off ? (
        <SettingsNote>
          {admin.providerUse
            ? t("mobile.server.providers.turnOnToUse", { name: row.name })
            : t("mobile.server.providers.turnOnOnComputer")}
        </SettingsNote>
      ) : (
        <SettingsSection>
          <SettingsRow
            disclosure={false}
            disabled={busy}
            leading={<RowIcon icon={RotateCcw} tone="accent" />}
            onPress={startSignIn}
          >
            <Typography.Paragraph className="text-accent">{t("mobile.server.providers.retry")}</Typography.Paragraph>
          </SettingsRow>
        </SettingsSection>
      )}
    </SettingsContent>
  );
}

function cancelSignIn(admin: ProviderAdmin, provider: AgentProviderId, signIn: SignIn) {
  if (signIn.kind === "relay") return admin.cancelRelay(signIn.flowId);
  const accountId = signIn.accountId;
  if (accountId !== undefined) {
    const accountSignIn = admin.accounts?.code;
    if (!accountSignIn) return admin.readStatus();
    return accountSignIn.cancel(provider, accountId).then(() => admin.readStatus());
  }
  return admin.cancelCodeSignIn(provider);
}

function SignInSection({
  signIn,
  chatgpt,
  busy,
  code,
  address,
  onCode,
  onAddress,
  onOpen,
  onCopy,
  onSubmitCode,
  onSubmitAddress,
  onCancel,
}: {
  signIn: SignIn;
  chatgpt: boolean;
  busy: boolean;
  code: string;
  address: string;
  onCode: (value: string) => void;
  onAddress: (value: string) => void;
  onOpen: (url: string) => void;
  onCopy: (value: string) => void;
  onSubmitCode: () => void;
  onSubmitAddress: () => void;
  onCancel: () => void;
}) {
  const { t } = useText();
  const accent = String(useCSSVariable("--openbot-accent"));
  const waiting =
    signIn.kind === "starting"
      ? t("mobile.server.providers.starting")
      : signIn.kind === "relay" && !signIn.page
        ? t("mobile.server.providers.relayWaiting")
        : null;
  const url = signIn.kind === "starting" ? null : signIn.kind === "relay" ? (signIn.page?.url ?? null) : signIn.url;
  const steps =
    signIn.kind === "code"
      ? [
          ...(chatgpt ? [t("mobile.server.providers.codeStepChatgpt")] : []),
          t("mobile.server.providers.codeStepCopy"),
          t("mobile.server.providers.codeStepEnter"),
          t("mobile.server.providers.codeStepReturn"),
        ]
      : signIn.kind === "paste"
        ? [
            t("mobile.server.providers.pasteStepSignIn"),
            t("mobile.server.providers.pasteStepCopy"),
            t("mobile.server.providers.pasteStepReturn"),
          ]
        : signIn.kind === "relay" && signIn.page?.paste
          ? [
              t("mobile.server.providers.relayStepSignIn"),
              t("mobile.server.providers.relayStepBlank"),
              t("mobile.server.providers.relayStepCopy"),
              t("mobile.server.providers.relayStepReturn"),
            ]
          : null;
  const footer =
    signIn.kind === "link" || (signIn.kind === "relay" && signIn.page && !signIn.page.paste)
      ? t("mobile.server.providers.linkHint")
      : undefined;
  return (
    <>
      {steps ? (
        <SettingsSection>
          <SignInSteps steps={steps} />
        </SettingsSection>
      ) : null}
      <SettingsSection footer={footer}>
        {waiting ? (
          <SettingsRow disclosure={false} trailing={<Spinner size="sm" color={accent} />}>
            <Typography.Paragraph className="text-grouped-secondary">{waiting}</Typography.Paragraph>
          </SettingsRow>
        ) : null}
        {signIn.kind === "code" ? (
          <SettingsRow
            disclosure={false}
            accessibilityLabel={t("mobile.server.providers.copyCode")}
            trailing={
              <Typography.Paragraph className="text-accent">{t("mobile.server.providers.copy")}</Typography.Paragraph>
            }
            onPress={() => onCopy(signIn.userCode)}
          >
            <Typography.Heading type="h4" selectable>
              {signIn.userCode}
            </Typography.Heading>
          </SettingsRow>
        ) : null}
        {url ? (
          <SettingsRow
            disclosure={false}
            leading={<RowIcon icon={ExternalLink} tone="accent" />}
            onPress={() => onOpen(url)}
          >
            <Typography.Paragraph className="text-accent">{t("mobile.server.providers.openPage")}</Typography.Paragraph>
          </SettingsRow>
        ) : null}
      </SettingsSection>
      {signIn.kind === "paste" ? (
        <PastedValue
          label={t("mobile.server.providers.code")}
          placeholder={t("mobile.server.providers.codePlaceholder")}
          value={code}
          busy={busy}
          onChange={onCode}
          onSubmit={onSubmitCode}
        />
      ) : null}
      {signIn.kind === "relay" && signIn.page?.paste ? (
        <PastedValue
          label={t("mobile.server.providers.address")}
          placeholder={t("mobile.server.providers.addressPlaceholder")}
          value={address}
          busy={busy}
          onChange={onAddress}
          onSubmit={onSubmitAddress}
        />
      ) : null}
      {signIn.kind === "starting" ? null : (
        <SettingsSection>
          <SettingsRow
            disclosure={false}
            disabled={busy}
            leading={<RowIcon icon={X} tone="danger" />}
            onPress={onCancel}
          >
            <Typography.Paragraph className="text-danger-text">{t("common.cancel")}</Typography.Paragraph>
          </SettingsRow>
        </SettingsSection>
      )}
    </>
  );
}

function PastedValue({
  label,
  placeholder,
  value,
  busy,
  onChange,
  onSubmit,
}: {
  label: string;
  placeholder: string;
  value: string;
  busy: boolean;
  onChange: (value: string) => void;
  onSubmit: () => void;
}) {
  const { t } = useText();
  return (
    <>
      <SheetFormField
        label={label}
        placeholder={placeholder}
        trailing={<PasteButton disabled={busy} onPaste={onChange} />}
        autoCapitalize="none"
        autoCorrect={false}
        editable={!busy}
        value={value}
        returnKeyType="done"
        onChangeText={onChange}
        onSubmitEditing={() => {
          if (value.trim()) onSubmit();
        }}
      />
      <SheetSaveAction
        dirty={value.trim().length > 0}
        canSave
        pending={busy}
        label={t("mobile.server.providers.finish")}
        pendingLabel={t("mobile.server.providers.finishing")}
        onSave={onSubmit}
      />
    </>
  );
}

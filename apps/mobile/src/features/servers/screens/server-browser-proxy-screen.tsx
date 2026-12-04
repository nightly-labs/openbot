import {
  BROWSER_PROXY_ADDRESS_MAX,
  BROWSER_PROXY_LIMIT,
  browserProxyAddressText,
  browserProxyName,
  browserProxySaveAddress,
  editableBrowserProxyAddress,
  parseBrowserProxyAddress,
  type SaveBrowserProxyInput,
} from "@openbot/contracts/ipc";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { Typography } from "heroui-native";
import Check from "lucide-react-native/icons/check";
import Monitor from "lucide-react-native/icons/monitor";
import Plus from "lucide-react-native/icons/plus";
import Waypoints from "lucide-react-native/icons/waypoints";
import { useRef, useState } from "react";
import { View } from "react-native";
import { useCSSVariable } from "uniwind";
import { ServerLoadFailedView } from "@/features/servers/components/server-load-failed-view";
import { ServerUnavailablePage } from "@/features/servers/components/server-unavailable-page";
import { type BrowserProfileStack, openBrowserProxyPage } from "@/features/servers/model/browser-profile-pages";
import { useServerBrowserProfiles } from "@/features/servers/model/use-server-browser-profiles";
import {
  type BrowserProxyChoice,
  useBrowserProxyChoices,
  useBrowserProxyState,
  useServerBrowserProxies,
} from "@/features/servers/model/use-server-browser-proxies";
import {
  SettingsContent,
  SettingsNote,
  SettingsRow,
  SettingsSection,
} from "@/features/settings/components/settings-content";
import { SaveError } from "@/shared/components/save-error";
import { SheetFormField } from "@/shared/components/sheet-form-field";
import { SheetSaveAction } from "@/shared/components/sheet-save-action";
import { RetryLine } from "@/shared/components/states/state-views";
import { haptics } from "@/shared/lib/haptics";
import { showConfirmSheet } from "@/shared/lib/state-feedback";
import { useText } from "@/shared/lib/text";
import { useDiscardGuard } from "@/shared/lib/use-discard-guard";

function stackOf(agentId: string | undefined): BrowserProfileStack {
  return agentId ? { kind: "agent", agentId } : { kind: "server" };
}

function ProxyIcon({ kind }: { kind: BrowserProxyChoice["kind"] }) {
  const muted = String(useCSSVariable("--openbot-text-grouped-secondary"));
  const Icon = kind === "computer" ? Monitor : Waypoints;
  return (
    <View className="size-8 items-center justify-center">
      <Icon size={18} color={muted} />
    </View>
  );
}

export function BrowserProxiesSection({ serverId, stack }: { serverId: string; stack: BrowserProfileStack }) {
  const { t, errorMessage } = useText();
  const accent = String(useCSSVariable("--openbot-accent"));
  const proxies = useServerBrowserProxies(serverId);
  const choices = useBrowserProxyChoices(proxies.list);
  const state = useBrowserProxyState();
  if (!proxies.available) return null;
  const list = proxies.list;
  if (!list)
    return (
      <SettingsSection title={t("mobile.server.browserProxies.title")}>
        <SettingsRow disclosure={false}>
          {proxies.query.isError ? (
            <RetryLine
              message={errorMessage(proxies.query.error, t("mobile.server.browserProxies.loadFailed"))}
              retrying={proxies.query.isFetching}
              onRetry={() => void proxies.query.refetch()}
            />
          ) : (
            <Typography.Paragraph className="text-grouped-secondary">
              {t("mobile.server.browserProxies.loading")}
            </Typography.Paragraph>
          )}
        </SettingsRow>
      </SettingsSection>
    );
  const full = list.proxies.length >= BROWSER_PROXY_LIMIT;
  return (
    <SettingsSection
      title={t("mobile.server.browserProxies.title")}
      footer={
        full
          ? t("mobile.server.browserProxies.limit", { limit: BROWSER_PROXY_LIMIT })
          : t("mobile.server.browserProxies.sectionHint")
      }
    >
      {choices.map((choice) => {
        const problem = choice.offline || choice.failure !== null;
        return (
          <SettingsRow
            key={choice.id}
            leading={<ProxyIcon kind={choice.kind} />}
            onPress={() => openBrowserProxyPage(stack, serverId, { proxyId: choice.id })}
          >
            <Typography.Paragraph numberOfLines={1}>{choice.name}</Typography.Paragraph>
            <Typography.Paragraph type="body-xs" className={problem ? "text-danger-text" : "text-grouped-secondary"}>
              {state(
                choice,
                list.proxies.find((proxy) => proxy.id === choice.id),
              )}
            </Typography.Paragraph>
          </SettingsRow>
        );
      })}
      {full ? null : (
        <SettingsRow
          disclosure={false}
          leading={
            <View className="size-8 items-center justify-center">
              <Plus size={18} color={accent} />
            </View>
          }
          onPress={() => openBrowserProxyPage(stack, serverId)}
        >
          <Typography.Paragraph className="text-accent">{t("mobile.server.browserProxies.add")}</Typography.Paragraph>
        </SettingsRow>
      )}
    </SettingsSection>
  );
}

export function ServerBrowserProxyScreen() {
  const { t, errorMessage } = useText();
  const { serverId, proxyId, assignTo } = useLocalSearchParams<{
    serverId: string;
    proxyId?: string;
    assignTo?: string;
  }>();
  const proxies = useServerBrowserProxies(serverId);
  const { profiles } = useServerBrowserProfiles(serverId);
  const choices = useBrowserProxyChoices(proxies.list);
  const state = useBrowserProxyState();
  const list = proxies.list;
  const proxy = proxyId ? list?.proxies.find((candidate) => candidate.id === proxyId) : undefined;
  const choice = proxyId ? choices.find((candidate) => candidate.id === proxyId) : undefined;
  const opened = useRef<{ address: string; previousAddress: string } | null>(null);
  if (proxy && opened.current === null)
    opened.current = { address: editableBrowserProxyAddress(proxy), previousAddress: browserProxyAddressText(proxy) };
  const initial = opened.current?.address ?? "";
  const [draft, setDraft] = useState<string | undefined>();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveCause, setSaveCause] = useState<unknown>();
  const locked = useRef(false);
  const leaving = useRef(false);
  const address = draft ?? initial;
  const trimmed = address.trim();
  const dirty = draft !== undefined && trimmed !== initial;

  useDiscardGuard(dirty, { leaving: () => leaving.current, warn: true });

  async function perform(operation: () => Promise<void>): Promise<void> {
    if (locked.current) return;
    locked.current = true;
    leaving.current = true;
    setPending(true);
    setError(null);
    setSaveError(null);
    try {
      await operation();
      void haptics.notification("success");
      router.back();
    } catch (cause) {
      leaving.current = false;
      void haptics.notification("error");
      setSaveCause(cause);
      setSaveError(errorMessage(cause, t("mobile.server.browserProxies.saveFailed")));
    } finally {
      locked.current = false;
      setPending(false);
    }
  }

  if (proxyId && !choice && leaving.current) return <SettingsContent />;
  if (!proxies.available)
    return (
      <ServerUnavailablePage
        serverId={serverId}
        cause={proxies.unavailable}
        message={proxies.unavailable === "permission" ? t("mobile.server.browserProfiles.unavailable") : undefined}
      />
    );
  if (!list || (proxyId && !choice))
    return (
      <SettingsContent>
        {!list && proxies.query.isError ? (
          <ServerLoadFailedView
            title={t("mobile.server.browserProxies.loadFailed")}
            error={proxies.query.error}
            retrying={proxies.query.isFetching}
            onRetry={() => void proxies.query.refetch()}
          />
        ) : (
          <SettingsNote>
            {!list ? t("mobile.server.browserProxies.loading") : t("mobile.server.browserProxies.gone")}
          </SettingsNote>
        )}
      </SettingsContent>
    );

  const openTabs = (profileIds: readonly string[]) =>
    (profiles ?? []).reduce(
      (count, profile) => (profileIds.includes(profile.id) ? count + profile.tabCount : count),
      0,
    );
  const editedProfiles = proxy ? proxy.profileIds : assignTo ? [assignTo] : [];

  function save(): void {
    if (!trimmed) return;
    const parsed = parseBrowserProxyAddress(trimmed);
    if (parsed === null) {
      void haptics.notification("error");
      setError(t("mobile.server.browserProxies.addressInvalid"));
      return;
    }
    const next = browserProxySaveAddress(proxy, parsed, trimmed);
    const input: SaveBrowserProxyInput = { address: next.address };
    if (proxy && opened.current) {
      input.proxyId = proxy.id;
      input.previousAddress = opened.current.previousAddress;
    }
    if (next.keepPassword) input.keepPassword = true;
    const run = () =>
      void perform(async () => {
        const saved = await proxies.save(input);
        if (proxy || !assignTo) return;
        setDraft(undefined);
        router.setParams({ proxyId: saved.id, assignTo: undefined });
        await proxies.setProfileProxy(assignTo, saved.id);
      });
    const closes = openTabs(editedProfiles);
    if (closes === 0) {
      run();
      return;
    }
    showConfirmSheet(
      proxy
        ? t("mobile.server.browserProxies.editTitle", { name: browserProxyName(proxy, list?.proxies ?? []) })
        : t("mobile.server.browserProxies.add"),
      t("mobile.server.browserProxies.closesTabs", { count: closes }),
      [
        { text: t("common.cancel"), style: "cancel" },
        { text: t("common.save"), onPress: run },
      ],
    );
  }

  function remove(current: BrowserProxyChoice): void {
    const profileIds = [...current.profileIds];
    const used = profileIds.length
      ? t("mobile.server.browserProxies.deleteUsed", { count: profileIds.length })
      : t("mobile.server.browserProxies.deleteUnused");
    const closes = openTabs(profileIds);
    showConfirmSheet(
      t("mobile.server.browserProfiles.deleteTitle", { name: current.name }),
      closes ? `${used}\n\n${t("mobile.server.browserProxies.closesTabs", { count: closes })}` : used,
      [
        { text: t("common.cancel"), style: "cancel" },
        {
          text: t("mobile.server.browserProxies.delete"),
          style: "destructive",
          onPress: () => void perform(() => proxies.remove(current.id, profileIds)),
        },
      ],
    );
  }

  const usedBy = (profiles ?? []).filter((profile) => choice?.profileIds.includes(profile.id));
  const problem = choice && (choice.offline || choice.failure !== null);
  return (
    <SettingsContent>
      <Stack.Screen options={{ title: choice?.name ?? t("mobile.server.browserProxies.add") }} />
      {choice?.kind === "computer" ? (
        <SettingsNote>{t("mobile.server.browserProxies.computerHint")}</SettingsNote>
      ) : (
        <>
          <SettingsNote>{t("mobile.server.browserProxies.addressHint")}</SettingsNote>
          <SheetFormField
            label={t("mobile.server.browserProxies.address")}
            placeholder={t("mobile.server.browserProxies.addressPlaceholder")}
            autoCapitalize="none"
            autoCorrect={false}
            inputMode="url"
            autoFocus={!proxy}
            maxLength={BROWSER_PROXY_ADDRESS_MAX}
            error={error ?? undefined}
            value={address}
            editable={!pending}
            returnKeyType="done"
            onSubmitEditing={() => {
              if (dirty && trimmed) save();
            }}
            onChangeText={(value) => {
              setDraft(value);
              setError(null);
              setSaveError(null);
            }}
          />
          <SheetSaveAction
            dirty={dirty}
            canSave={trimmed.length > 0}
            pending={pending}
            label={proxy ? undefined : t("mobile.server.browserProfiles.addConfirm")}
            onSave={save}
          />
        </>
      )}
      <SaveError error={saveError} cause={saveCause} className="px-4" />
      {choice ? (
        <>
          <SettingsSection title={t("mobile.server.browserProxies.profilesTitle")}>
            <SettingsRow disclosure={false}>
              <Typography.Paragraph className={problem ? "text-danger-text" : undefined}>
                {state(choice, proxy)}
              </Typography.Paragraph>
            </SettingsRow>
            {usedBy.map((profile) => (
              <SettingsRow key={profile.id} disclosure={false}>
                <Typography.Paragraph numberOfLines={1}>{profile.name}</Typography.Paragraph>
              </SettingsRow>
            ))}
          </SettingsSection>
          <SettingsSection footer={t("mobile.server.browserProxies.deleteHint")}>
            <SettingsRow disclosure={false} disabled={pending} onPress={() => remove(choice)}>
              <Typography.Paragraph className="text-danger-text">
                {t("mobile.server.browserProxies.delete")}
              </Typography.Paragraph>
            </SettingsRow>
          </SettingsSection>
        </>
      ) : null}
    </SettingsContent>
  );
}

export function BrowserProfileProxyScreen() {
  const { t, errorMessage } = useText();
  const accent = String(useCSSVariable("--openbot-accent"));
  const { serverId, profileId, agentId } = useLocalSearchParams<{
    serverId: string;
    profileId: string;
    agentId?: string;
  }>();
  const stack = stackOf(agentId);
  const proxies = useServerBrowserProxies(serverId);
  const { profiles, query: profilesQuery } = useServerBrowserProfiles(serverId);
  const choices = useBrowserProxyChoices(proxies.list);
  const state = useBrowserProxyState();
  const [pending, setPending] = useState<string | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [errorCause, setErrorCause] = useState<unknown>();
  const profile = profiles?.find((candidate) => candidate.id === profileId);
  const list = proxies.list;
  if (!proxies.available)
    return (
      <ServerUnavailablePage
        serverId={serverId}
        cause={proxies.unavailable}
        message={proxies.unavailable === "permission" ? t("mobile.server.browserProfiles.unavailable") : undefined}
      />
    );
  if (!list || !profile) {
    const failed = proxies.query.isError ? proxies.query : profilesQuery.isError ? profilesQuery : null;
    return (
      <SettingsContent>
        {failed && (!list || !profiles) ? (
          <ServerLoadFailedView
            title={t("mobile.server.browserProxies.loadFailed")}
            error={failed.error}
            retrying={failed.isFetching}
            onRetry={() => void failed.refetch()}
          />
        ) : (
          <SettingsNote>
            {!list || !profiles ? t("mobile.server.browserProxies.loading") : t("mobile.server.browserProfiles.gone")}
          </SettingsNote>
        )}
      </SettingsContent>
    );
  }
  const current = choices.find((choice) => choice.profileIds.includes(profile.id))?.id ?? null;

  function apply(proxyId: string | null): void {
    void haptics.selection();
    setPending(proxyId);
    setError(null);
    proxies
      .setProfileProxy(profileId, proxyId)
      .then(() => {
        void haptics.notification("success");
      })
      .catch((cause: unknown) => {
        void haptics.notification("error");
        setErrorCause(cause);
        setError(errorMessage(cause, t("mobile.server.browserProxies.saveFailed")));
      })
      .finally(() => setPending(undefined));
  }

  function choose(proxyId: string | null): void {
    if (pending !== undefined || !profile || proxyId === current) return;
    if (profile.tabCount === 0) {
      apply(proxyId);
      return;
    }
    showConfirmSheet(
      t("mobile.server.browserProxies.changeTitle", { name: profile.name }),
      t("mobile.server.browserProxies.closesTabs", { count: profile.tabCount }),
      [
        { text: t("common.cancel"), style: "cancel" },
        { text: t("mobile.server.browserProxies.change"), onPress: () => apply(proxyId) },
      ],
    );
  }

  const options: { id: string | null; name: string; choice?: BrowserProxyChoice }[] = [
    { id: null, name: t("mobile.server.browserProxies.automatic") },
    ...choices.map((choice) => ({ id: choice.id, name: choice.name, choice })),
  ];
  const full = list.proxies.length >= BROWSER_PROXY_LIMIT;
  const hasOwnComputer = list.computers.some((computer) => computer.mine);
  return (
    <SettingsContent>
      <Stack.Screen options={{ title: t("mobile.server.browserProxies.menu") }} />
      <SaveError error={error} cause={errorCause} className="px-4" />
      <SettingsSection
        footer={
          hasOwnComputer
            ? t("mobile.server.browserProxies.choiceHint")
            : `${t("mobile.server.browserProxies.choiceHint")} ${t("mobile.server.browserProxies.shareHint")}`
        }
      >
        {options.map((option) => {
          const selected = option.id === current;
          const problem = option.choice && (option.choice.offline || option.choice.failure !== null);
          return (
            <SettingsRow
              key={option.id ?? "automatic"}
              checked={selected}
              disabled={pending !== undefined}
              disclosure={false}
              leading={option.choice ? <ProxyIcon kind={option.choice.kind} /> : undefined}
              trailing={selected ? <Check size={18} color={accent} /> : null}
              onPress={() => choose(option.id)}
            >
              <Typography.Paragraph numberOfLines={1}>{option.name}</Typography.Paragraph>
              {problem && option.choice ? (
                <Typography.Paragraph type="body-xs" className="text-danger-text">
                  {state(option.choice)}
                </Typography.Paragraph>
              ) : null}
            </SettingsRow>
          );
        })}
        {full ? null : (
          <SettingsRow
            disclosure={false}
            disabled={pending !== undefined}
            leading={
              <View className="size-8 items-center justify-center">
                <Plus size={18} color={accent} />
              </View>
            }
            onPress={() => openBrowserProxyPage(stack, serverId, { assignTo: profile.id })}
          >
            <Typography.Paragraph className="text-accent">{t("mobile.server.browserProxies.new")}</Typography.Paragraph>
          </SettingsRow>
        )}
      </SettingsSection>
    </SettingsContent>
  );
}

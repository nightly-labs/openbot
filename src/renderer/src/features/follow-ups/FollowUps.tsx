import { defaultFollowUpPreferences, type FollowUpPreferences } from "@openbot/contracts/follow-up-preferences";
import type { ServerSummary } from "@openbot/contracts/ipc";
import type {
  FollowUpChange,
  FollowUpInclusion,
  FollowUpServerStatus,
  FollowUpSnapshot,
  FollowUpsEvent,
} from "@openbot/contracts/team-protocol/follow-ups-v1";
import type { AssistanceChange, AssistanceSnapshot } from "@openbot/contracts/team-protocol/proactive-assistance-v1";
import type { AppTextKey } from "@openbot/i18n";
import type { FollowUpGroup, FollowUpServer } from "@openbot/team-client/follow-ups";
import { toast } from "@openbot/ui";
import type { FollowUpSettingsAction } from "@openbot/ui/features/follow-ups/FollowUpsPanel";
import { useText } from "@openbot/ui/text";
import { createEffect, createMemo, createSignal, onCleanup, onSettled, untrack } from "solid-js";

interface FollowUpsSource {
  servers: () => readonly ServerSummary[];
  canCheckUpdates: (server: ServerSummary) => boolean;
  supported: (server: ServerSummary) => boolean;
  hasAssistance: (server: ServerSummary) => boolean;
  assistance: (serverId: string, change?: AssistanceChange) => Promise<AssistanceSnapshot>;
  account: () => { id: string; followUpPreferences?: FollowUpPreferences | null | undefined } | null;
  save: (preferences: FollowUpPreferences) => Promise<FollowUpPreferences>;
  syncPreferences: (serverId: string, preferences: FollowUpPreferences) => Promise<void>;
  server: (serverId: string, change: FollowUpInclusion | null) => Promise<FollowUpServerStatus>;
  request: (serverId: string, change?: FollowUpChange) => Promise<FollowUpSnapshot>;
  subscribe: (listener: (serverId: string, event?: FollowUpsEvent | "agents-changed") => void) => () => void;
  openMessage: (serverId: string, agentId: string, messageId: string) => Promise<void>;
  openSettings: () => void;
}

interface Entry {
  group: FollowUpGroup;
  loading: boolean;
  refresh: boolean;
  version: number;
  notice: number;
  attempted: number;
  applied: number;
}

export interface FollowUpSearch {
  open: (anchor?: AppTextKey) => void;
  hasAssistance: boolean;
}

export function createFollowUps(source: FollowUpsSource) {
  const { t, errorMessage } = useText();
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const [groups, setGroups] = createSignal<FollowUpGroup[]>([]);
  const [focus, setFocus] = createSignal<FollowUpSettingsAction["target"]>({ serverId: "" });
  let panels = 0;
  let viewers = 0;
  let openLists = 0;
  const [pending, setPending] = createSignal(false);
  const [problem, setProblem] = createSignal<string | null>(null);
  const [preferences, setPreferences] = createSignal(defaultFollowUpPreferences(zone));
  const entries = new Map<string, Entry>();
  let account: string | null = null;
  let policy: FollowUpPreferences | null = null;
  let writing = false;
  let generation = 0;

  const notices = new Set<string>();
  function dismissNotices() {
    for (const id of notices) toast.dismiss(id);
    notices.clear();
  }
  function notice(serverId: string) {
    const entry = entries.get(serverId);
    if (!entry?.group.online || openLists || !preferences().enabled || !preferences().alerts) return;
    const id = `follow-up-${serverId}`;
    notices.add(id);
    toast(t("followUps.title"), {
      id,
      description: t("followUps.alert"),
      duration: 10000,
      action: {
        label: t("common.open"),
        onClick: () => {
          if (entries.get(serverId) === entry) openAlert(serverId);
        },
      },
    });
  }
  function publish() {
    setGroups(Array.from(entries.values(), (entry) => entry.group));
  }
  function attach() {
    panels++;
    if (panels === 1) for (const entry of entries.values()) void load(entry);
    return () => {
      panels--;
      setFocus({ serverId: "" });
      if (!panels) setProblem(null);
    };
  }
  function viewDetails(view: "settings" | "list") {
    if (view === "list") {
      openLists++;
      dismissNotices();
    }
    viewers++;
    if (viewers === 1) for (const entry of entries.values()) void load(entry);
    return () => {
      if (view === "list") openLists--;
      viewers--;
      if (viewers) return;
      for (const entry of entries.values()) entry.group = { ...entry.group, snapshot: null, assistance: null };
      publish();
    };
  }
  async function load(entry: Entry, change?: FollowUpChange | FollowUpInclusion): Promise<boolean> {
    const { id, online } = entry.group;
    if (!online || entries.get(id) !== entry) return false;
    if (entry.loading && !change) {
      entry.refresh = true;
      return false;
    }
    const turn = ++entry.version;
    const notice = entry.notice;
    const valid = () => entries.get(id) === entry && turn === entry.version;
    entry.loading = true;
    try {
      const current = policy;
      entry.attempted = current?.revision ?? 0;
      if (entry.applied !== entry.attempted) {
        await source.syncPreferences(id, account && current ? current : defaultFollowUpPreferences(zone));
        if (!valid()) return false;
        entry.applied = entry.attempted;
      }
      if (panels || viewers || change) {
        let details: FollowUpSnapshot | null = null;
        let result: FollowUpServerStatus;
        if (change && "included" in change) {
          result = await source.server(id, change);
        } else if (viewers || change) {
          details = await source.request(id, change);
          result = details;
        } else result = await source.server(id, null);
        if (!valid()) return false;
        let assistance = entry.group.assistance ?? null;
        if (viewers && details && entry.group.hasAssistance) {
          assistance = await source.assistance(id).catch(() => null);
          if (!valid()) return false;
        }
        if (entry.notice === notice || change) {
          const { included, revision, preferences } = result;
          const status = { included, revision, preferences: account ? null : preferences };
          const snapshot = viewers ? (details ?? entry.group.snapshot) : null;
          entry.group = { ...entry.group, status, snapshot, assistance: viewers ? assistance : null, failed: false };
          if (viewers && !details) entry.refresh = true;
          if (!account && preferences && preferences.revision > (policy?.revision ?? 0)) {
            policy = preferences;
            entry.applied = policy.revision;
            setPreferences(policy);
          }
        }
      } else entry.group = { ...entry.group, failed: false };
      return true;
    } catch (error) {
      if (valid()) {
        if (change) {
          setProblem(errorMessage(error, t("error.agent.followUpsChange")));
          entry.refresh = true;
        } else entry.group = { ...entry.group, status: null, snapshot: null, assistance: null, failed: true };
      }
      return false;
    } finally {
      if (valid()) {
        entry.loading = false;
        publish();
        if (entry.refresh) {
          entry.refresh = false;
          void load(entry);
        }
      }
    }
  }
  function refresh(id: string, event?: FollowUpsEvent | "agents-changed") {
    const entry = entries.get(id);
    if (!entry?.group.online) return;
    if (event === "agents-changed") {
      if (viewers) void load(entry);
      return;
    }
    if (event) {
      entry.notice++;
      if (!viewers && !panels) return;
    } else {
      entry.loading = false;
      entry.refresh = false;
      entry.applied = -1;
      entry.group = { ...entry.group, status: null, snapshot: null, assistance: null };
      publish();
    }
    void load(entry);
  }
  function reconcile(
    id: string | null,
    latest: FollowUpPreferences | null,
    servers: readonly (FollowUpServer & { supported: boolean; hasAssistance: boolean })[],
  ) {
    if (account !== id) {
      dismissNotices();
      generation++;
      account = id;
      policy = null;
      writing = false;
      setPending(false);
      entries.clear();
      setFocus({ serverId: "" });
      setProblem(null);
      setPreferences(defaultFollowUpPreferences(zone));
    }
    if (latest && latest.revision > (policy?.revision ?? 0)) {
      policy = latest;
      setPreferences(latest);
    }
    const ids = new Set(servers.map((server) => server.id));
    for (const key of entries.keys()) if (!ids.has(key)) entries.delete(key);
    for (const { supported, ...server } of servers) {
      let entry = entries.get(server.id);
      if (!supported && (!entry || server.online)) {
        entries.delete(server.id);
        continue;
      }
      if (!entry || server.online !== entry.group.online || server.hasAssistance !== entry.group.hasAssistance) {
        entry = {
          group: { ...server, snapshot: null, assistance: null, failed: false },
          loading: false,
          refresh: false,
          version: 0,
          notice: 0,
          attempted: -1,
          applied: -1,
        };
        entries.set(server.id, entry);
      } else entry.group = { ...entry.group, ...server };
      const revision = policy?.revision ?? 0;
      if (server.online && entry.applied !== revision && entry.attempted !== revision) void load(entry);
    }
    publish();
  }
  createEffect(
    () => ({
      identity: source.account(),
      servers: source
        .servers()
        .filter((server) => server.state !== "incompatible")
        .map((server) => ({
          id: server.id,
          name: server.name,
          logoUrl: server.logoUrl,
          appearance: server.appearance,
          supported: source.supported(server),
          hasAssistance: source.hasAssistance(server),
          online: server.kind === "local" || server.state === "online",
        })),
    }),
    ({ identity, servers }) =>
      untrack(() => reconcile(identity?.id ?? null, identity?.followUpPreferences ?? null, servers)),
  );
  onSettled(() => source.subscribe(refresh));
  onCleanup(() => {
    dismissNotices();
    generation++;
    entries.clear();
  });
  async function write(run: () => Promise<boolean>) {
    if (writing || !panels) return false;
    const turn = generation;
    writing = true;
    setPending(true);
    setProblem(null);
    try {
      return (await run()) && generation === turn;
    } catch (error) {
      if (generation === turn) setProblem(errorMessage(error, t("error.agent.followUpsChange")));
      return false;
    } finally {
      if (generation === turn) {
        writing = false;
        setPending(false);
      }
    }
  }
  function save(value: FollowUpPreferences) {
    return write(async () => {
      if (value.revision !== (policy?.revision ?? 0)) throw new Error(t("error.agent.followUpsStale"));
      const turn = generation;
      const saved = account ? await source.save(value) : { ...value, revision: value.revision + 1 };
      if (turn !== generation) return false;
      if (!account) {
        const entry = [...entries.values()].find((current) => current.group.online);
        if (!entry) return false;
        await source.syncPreferences(entry.group.id, saved);
        if (turn !== generation || entries.get(entry.group.id) !== entry) return false;
        entry.applied = saved.revision;
      }
      if (saved.revision >= (policy?.revision ?? 0)) {
        policy = saved;
        setPreferences(saved);
      }
      for (const entry of entries.values())
        if (entry.group.online && (!account || entry.applied !== policy?.revision)) void load(entry);
      publish();
      return true;
    });
  }
  const available = () => groups().length > 0;
  function unavailableReason(server: ServerSummary): AppTextKey {
    if (server.issue?.code === "authentication_required") return "error.remote.signInToHostAgain";
    if (server.issue?.code === "client_update_required") return "error.team.clientUpdateRequired";
    if (server.issue?.code === "host_update_required") return "error.team.hostUpdateRequired";
    if (server.state === "incompatible") return "server.settings.unavailable";
    if (server.state === "connecting") return "common.connecting";
    if (server.state !== "online") return "settings.notificationMatrix.offline";
    if (server.capabilitiesPending || server.compatibility?.negotiatedProtocol == null) return "common.loading";
    return source.canCheckUpdates(server) ? "followUps.updateServer" : "followUps.unsupportedServer";
  }
  const unavailableServers = createMemo(() => {
    const listed = new Set(groups().map((group) => group.id));
    return source
      .servers()
      .filter((server) => !listed.has(server.id))
      .map((server) => ({
        id: server.id,
        name: server.name,
        logoUrl: server.logoUrl,
        appearance: server.appearance,
        reason: unavailableReason(server),
      }));
  });
  function open(anchor?: AppTextKey) {
    setFocus({ serverId: "", anchor });
    source.openSettings();
  }
  function openAlert(serverId: string) {
    if (!entries.has(serverId)) return;
    setFocus({ serverId });
    source.openSettings();
  }
  function openMessage(serverId: string, agentId: string, messageId: string) {
    void write(async () => {
      await source.openMessage(serverId, agentId, messageId);
      return true;
    });
  }
  function retry() {
    setProblem(null);
    for (const entry of entries.values()) refresh(entry.group.id);
  }
  function retryServer(id: string) {
    setProblem(null);
    refresh(id);
  }
  function change(id: string, command: FollowUpChange | FollowUpInclusion) {
    return write(async () => {
      const entry = entries.get(id);
      return entry ? load(entry, command) : false;
    });
  }
  const controls: FollowUpSettingsAction = {
    get unavailableServers() {
      return unavailableServers();
    },
    get groups() {
      return groups();
    },
    get preferences() {
      return preferences();
    },
    get pending() {
      return pending();
    },
    get error() {
      return problem();
    },
    get target() {
      return focus();
    },
    assistance: (id, command) =>
      write(async () => {
        const entry = entries.get(id);
        if (!entry?.group.hasAssistance || !entry.group.online || !viewers) return false;
        try {
          const saved = await source.assistance(id, command);
          if (entries.get(id) !== entry || !viewers) return false;
          entry.group = { ...entry.group, assistance: saved };
          publish();
          return true;
        } finally {
          if (entries.get(id) === entry) void load(entry);
        }
      }),
    save,
    change,
    include: change,
    retryServer,
    retry,
    attach,
    viewDetails,
    openMessage,
  };
  const settings = createMemo(() => (available() || unavailableServers().length ? controls : undefined));
  const search = createMemo<FollowUpSearch | undefined>(() =>
    available() ? { open, hasAssistance: groups().some((group) => group.hasAssistance) } : undefined,
  );
  return { settings, openAlert, notice, search };
}

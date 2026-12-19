import { X_AGENT_LISTING_ID, X_EXTENSION_URL } from "@openbot/contracts/browser-extension-x";
import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import type {
  AddedAgent,
  ClientAgentSummary,
  GithubSkillSource,
  InstalledSkill,
  LibrarySkill,
  MacAutomationResult,
  MacAutomationTarget,
  MarketplaceAgentDetail,
  MarketplaceAgentQuery,
  MarketplaceAgentSkill,
  MarketplaceAgentSummary,
  MarketplaceSkillDetail,
  MarketplaceSkillQuery,
  MarketplaceSkillSummary,
  McpServerAccess,
  McpServerConfig,
  McpSignInAppState,
  McpSignInRelayPage,
  McpSignInState,
  SaveMcpSignInAppInput,
} from "@openbot/contracts/ipc";
import {
  assignedSkillCount,
  DEFAULT_MCP_SERVER_ACCESS,
  githubSkillDetail,
  isGithubSkillId,
  isLocalLibrarySkill,
  isOtherGithubCommit,
  isRemovableSkill,
  isSkillEnabled,
  LIBRARY_SKILL_DELETE_LIMIT,
  mcpConfigErrors,
} from "@openbot/contracts/ipc";
import { createMarketplaceShareUrl, type MarketplaceListingLink } from "@openbot/contracts/marketplace-links";
import {
  mcpAccountFragment,
  mcpAccountUrl,
  sameSignInAddress,
  withOwnMcpAccount,
} from "@openbot/contracts/mcp-accounts";
import { type McpConnectFlow, mcpFlowFields, savedKeyFlow } from "@openbot/contracts/mcp-connect-flows";
import { createPluginShareUrl } from "@openbot/contracts/plugin-links";
import { TOAST_DURATION, toast } from "@openbot/ui";
import type { BrowserViewRuntime } from "@openbot/ui/features/browser/BrowserLiveView";
import { connectorSummary } from "@openbot/ui/features/connectors/ConnectorDetailPanel";
import { CONNECTOR_LISTINGS } from "@openbot/ui/features/connectors/connector-catalog";
import { isConnectorId } from "@openbot/ui/features/connectors/connectors";
import { safeBrowserUrl } from "@openbot/ui/features/conversation/RichMessageText";
import type {
  AgentListingState,
  GithubSkillRead,
  MarketplaceAgent,
  MarketplaceApp,
  MarketplaceAppConnection,
  MarketplaceAppStatus,
  MarketplaceAppsBlock,
  MarketplaceMacAutomation,
  MarketplaceMcpAccess,
  MarketplaceModel,
  MarketplaceServerSlots,
  MarketplaceSkillChange,
  MarketplaceSkillRef,
  SkillRead,
} from "@openbot/ui/features/marketplace/marketplace-model";
import { pluginNeedsMac, X_APP_ID } from "@openbot/ui/features/marketplace/marketplace-model";
import { serverAddress } from "@openbot/ui/features/marketplace/marketplace-view";
import type { T3CodeFound } from "@openbot/ui/features/marketplace/T3CodeConnect";
import type { McpConnectSubject } from "@openbot/ui/features/settings/McpConnectShell";
import {
  currentPluginAppConfig,
  isPluginAppConfig,
  type MarketplacePluginApp,
  type MarketplacePluginDetail,
  type MarketplacePluginPrompt,
} from "@openbot/ui/features/settings/marketplace-plugins";
import type { PluginUninstallPlan } from "@openbot/ui/features/settings/PluginUninstallDialog";
import { currentText, useText } from "@openbot/ui/text";
import { createEffect, createMemo, createSignal, createStore, onCleanup, untrack } from "solid-js";
import { desktopAnalytics } from "../../analytics";
import { writeClipboardText } from "../../clipboard";
import type { AgentSkillCalls } from "../../skills-port";
import type { ConnectorRegistry } from "../connectors/connector-registry";
import type { McpServerSignIn, McpServerTools } from "../servers/mcp-server-tools";
import { mcpSignInRecord } from "../servers/mcp-servers";
import { desktopMarketplaceCalls, type MarketplaceCalls, type MarketplaceSignInRelay } from "./marketplace-calls";
import { createMarketplaceCommunity } from "./marketplace-community";
import { createPluginAppConfig } from "./marketplace-plugin-catalog";
import { localizedPlugin } from "./marketplace-plugin-text";
import { agentHomeCache, marketplaceErrorMessage, skillHomeCache } from "./marketplace-shared";
import {
  cancelRemoval,
  type HeldRemoval,
  heldChangeSettled,
  holdRemoval,
  onHeldChangeSettled,
  releaseRemoval,
  removalHeld,
  removalWaits,
} from "./marketplace-skill-removals";
import { marketplaceToast } from "./marketplace-toast";
import { isT3CodeRow, T3_CODE_SLUG, t3CodePlugin } from "./t3-code-app";

export type MarketplaceAgentRow = Pick<
  ClientAgentSummary,
  "id" | "name" | "title" | "avatarSeed" | "avatarHue" | "avatarUrl"
> & {
  marketplaceSource?: ClientAgentSummary["marketplaceSource"];
};

export type LinkedListing =
  | { kind: "agent"; detail: MarketplaceAgentDetail }
  | { kind: "skill"; skill: MarketplaceSkillSummary };

export interface MarketplaceControllerProps {
  dashboardServerId?: string | undefined;
  onOpenDashboardPage?: ((serverId: string, pageId: string) => void) | undefined;
  open: boolean;
  agents: readonly MarketplaceAgentRow[];
  activeAgentId: string;
  onOpenChange: (open: boolean) => void;
  onTrySkill?: ((agentId: string, skill: MarketplaceSkillDetail) => void) | undefined;
  onCreateSkill?: ((agentId: string) => void) | undefined;
  onAgentInstalled?: ((agent: AddedAgent, serverId?: string) => void | Promise<void>) | undefined;
  plugins?: readonly MarketplacePluginDetail[] | undefined;
  pluginServerId?: string | undefined;
  pluginsBlocked?: MarketplaceAppsBlock | undefined;
  pluginHostName?: string | undefined;
  pluginSignInRelay?: boolean | undefined;
  pluginHostView?: { runtime: BrowserViewRuntime; clipboard: boolean } | undefined;
  pluginAccounts?: boolean | undefined;
  pluginAccess?: boolean | undefined;
  t3CodeFind?: boolean | undefined;
  hostServerId: string | undefined;
  agentServerId: string | undefined;
  agentUpdateServerId: string | undefined;
  installPin: boolean;
  xApp?: boolean | undefined;
  githubSkills?: boolean | undefined;
  skillLibrary?: boolean | undefined;
  onRunPluginPrompt?: ((agentId: string, prompt: MarketplacePluginPrompt) => void) | undefined;
  connectors?: ConnectorRegistry | undefined;
  calls?: MarketplaceCalls | undefined;
  macOS?: boolean | undefined;
  macAppsUnavailable?: boolean | undefined;
  pluginSignInApp?: boolean | undefined;
  mcpToolRuntimeNote?: string | null | undefined;
  mcpSignInRequest?: string | null | undefined;
  onMcpSignInRequestHandled?: (() => void) | undefined;
  onMcpSignIns?: ((serverId: string, states: Readonly<Record<string, McpSignInState>>) => void) | undefined;
}

export interface PendingConnect {
  subject: McpConnectSubject;
  flows: readonly [McpConnectFlow, ...McpConnectFlow[]];
  steps?: readonly string[] | undefined;
  settle: (config: McpServerConfig | null) => void;
}

export interface T3CodeConnectState {
  step: "where" | "agents" | null;
  found: T3CodeFound | null;
  finding: boolean;
  steps: readonly string[];
  agentsBusy: boolean;
}

export interface PendingSkillConfirm {
  kind: "replace" | "remove";
  agents: string;
  settle: (confirmed: boolean) => void;
}

export interface PendingServerReplace {
  server: string;
  app: string;
  settle: (confirmed: boolean) => void;
}

export interface PendingAgentUpdate {
  agentName: string;
  changed: readonly { skillId: string; name: string }[];
  othersCount: number;
  settle: (replaceSkillIds: string[] | null) => void;
}

interface ChangeRemoval {
  agentId: string;
  modified: boolean;
  removal: HeldRemoval;
}

function takesUpdate(skill: InstalledSkill): boolean {
  return (
    skill.state === "update-available" ||
    skill.state === "installed" ||
    (skill.state === "modified" && skill.availableVersion > skill.installedVersion)
  );
}

function agentQuery({
  query,
  category,
  featured,
  verified,
  sort,
  cursor,
  limit,
}: MarketplaceSkillQuery): MarketplaceAgentQuery {
  return {
    query,
    cursor,
    ...(category ? { category } : {}),
    ...(featured === undefined ? {} : { featured }),
    ...(verified === undefined ? {} : { verified }),
    ...(sort === "installs" ? { sort } : {}),
    ...(limit === undefined ? {} : { limit }),
  };
}

const MAC_AUTOMATION_APP_NAME = {
  calendar: "marketplace.app.automation.app.calendar",
  contacts: "marketplace.app.automation.app.contacts",
  mail: "marketplace.app.automation.app.mail",
  notes: "marketplace.app.automation.app.notes",
  reminders: "marketplace.app.automation.app.reminders",
  messages: "marketplace.app.automation.app.messages",
  safari: "marketplace.app.automation.app.safari",
} as const satisfies Record<MacAutomationTarget, string>;

const SIGN_IN_RELAY_POLL_MS = 1_000;
const GITHUB_READ_KEPT_MS = 5 * 60_000;

export interface MarketplaceSignInRelayState {
  url: string;
  page: McpSignInRelayPage;
}

const skillSlug = (id: string) => (isGithubSkillId(id) ? "github" : id);

export function createMarketplaceController(
  props: MarketplaceControllerProps,
  openCommunityApp: (id: string) => void,
  serverSlots?: (tools: McpServerTools) => MarketplaceServerSlots,
) {
  const { t, format, sourceText } = useText();
  const calls = () => props.calls ?? desktopMarketplaceCalls();
  const skillCalls = () => (props.hostServerId ? calls().agentSkills(props.hostServerId) : undefined);
  const agents = createMemo(() => props.agents);
  const activeAgentId = createMemo(() => props.activeAgentId);
  const hostServerId = createMemo(() => props.hostServerId);
  const libraryAllowed = createMemo(() => props.skillLibrary === true);
  const mcpSignInRequest = createMemo(() => props.mcpSignInRequest ?? null);

  const [busy, setBusy] = createStore<Record<string, true>>({});
  const mark = (key: string, on: boolean) =>
    setBusy((draft) => {
      if (on) draft[key] = true;
      else delete draft[key];
    });
  async function run<T>(work: () => Promise<T>): Promise<T | undefined> {
    try {
      return await work();
    } catch (cause) {
      marketplaceToast.error(marketplaceErrorMessage(cause), cause);
      return undefined;
    }
  }

  const [added, setAdded] = createStore<Record<string, AddedAgent & { version: number }>>({});
  const agentKey = (listingId: string) => `agent:${props.agentServerId}:${listingId}`;
  createEffect(
    () =>
      agents().flatMap((agent) => {
        const source = agent.marketplaceSource;
        if (!source) return [];
        const key = agentKey(source.listingId);
        const pending = added[key];
        return pending?.id === agent.id && source.version >= pending.version ? [key] : [];
      }),
    (seen) => {
      if (seen.length)
        setAdded((draft) => {
          for (const key of seen) delete draft[key];
        });
    },
  );
  function installation(listing: MarketplaceAgentSummary) {
    const copies = agents().filter((agent) => agent.marketplaceSource?.listingId === listing.id);
    return copies.find((agent) => (agent.marketplaceSource?.version ?? 0) < listing.version) ?? copies[0];
  }
  function agentState(listing: MarketplaceAgentSummary): AgentListingState | null {
    const pending = added[agentKey(listing.id)];
    if (pending && pending.version >= listing.version) return "added";
    const copy = installation(listing);
    if (!copy) return props.agentServerId ? "add" : null;
    return props.agentUpdateServerId && (copy.marketplaceSource?.version ?? 0) < listing.version ? "update" : "added";
  }

  const [agentUpdate, setAgentUpdate] = createSignal<PendingAgentUpdate | null>(null);
  async function askChangedSkills(
    detail: MarketplaceAgentDetail,
    copy: MarketplaceAgentRow,
    hostCalls: AgentSkillCalls,
  ): Promise<MarketplaceAgentSkill[] | null> {
    const installed = new Map((await hostCalls.listInstalled(copy.id)).map((skill) => [skill.skillId, skill]));
    const updates = detail.skills.filter((skill) => installed.get(skill.skillId)?.installedVersion !== skill.version);
    const changed = updates.filter((skill) => installed.get(skill.skillId)?.state === "modified");
    if (changed.length === 0) return [];
    untrack(agentUpdate)?.settle(null);
    const replaceIds = await new Promise<string[] | null>((resolve) =>
      setAgentUpdate({
        agentName: copy.name,
        changed: changed.map(({ skillId, name }) => ({ skillId, name })),
        othersCount: updates.length - changed.length,
        settle: (ids) => {
          setAgentUpdate(null);
          resolve(ids);
        },
      }),
    );
    return replaceIds && changed.filter((skill) => replaceIds.includes(skill.skillId));
  }

  async function addAgent(listing: MarketplaceAgentDetail | MarketplaceAgentSummary, update = false) {
    const destination = () => (update ? props.agentUpdateServerId : props.agentServerId);
    const serverId = destination();
    if (!serverId || !props.installPin || !props.open) return false;
    const copy = update ? installation(listing) : undefined;
    if (update && !copy) return false;
    if (copy && "versionId" in listing && copy.marketplaceSource?.versionId === listing.versionId) return true;
    const key = agentKey(listing.id);
    if (busy[key]) return false;
    const api = calls();
    const hostCalls = api.agentSkills(serverId);
    const current = () => alive && props.open && destination() === serverId && props.installPin;
    const analytics = desktopAnalytics.scope();
    mark(key, true);
    const detail = "versionId" in listing ? listing : await run(() => api.agents.getListing(listing.id));
    if (!detail || !current()) {
      mark(key, false);
      return false;
    }
    if (
      detail.id !== listing.id ||
      detail.version !== listing.version ||
      (detail.verified === true) !== (listing.verified === true)
    ) {
      mark(key, false);
      marketplaceToast.warning(t("error.marketplace.changedSinceOpened"));
      return false;
    }
    const replace = copy ? await run(() => askChangedSkills(detail, copy, hostCalls)) : [];
    if (!replace || !current()) {
      mark(key, false);
      return false;
    }
    const agent = await run(() =>
      api.addAgent(
        {
          listingId: listing.id,
          expectedVersionId: detail.versionId,
          expectedVerified: detail.verified === true,
          ...(copy ? { agentId: copy.id } : {}),
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
          receiptId: crypto.randomUUID(),
        },
        serverId,
      ),
    );
    analytics.track("marketplace_action", {
      entity: "agent",
      action: copy ? "update" : "install",
      listing_slug: listing.id,
      result: agent ? "succeeded" : "failed",
      ...(agent ? {} : { failure_code: copy ? "update_failed" : "install_failed" }),
    });
    if (agent && copy && replace.length && current()) {
      await run(async () => {
        for (const skill of replace)
          await hostCalls.install({
            agentId: copy.id,
            skillId: skill.skillId,
            versionId: skill.versionId,
            replaceModified: true,
          });
      });
      if (current()) await readInstalled(copy.id);
    }
    mark(key, false);
    if (!agent || !current()) return false;
    setAdded((draft) => {
      draft[key] = { ...agent, version: detail.version };
    });
    marketplaceToast.success(
      t(copy ? "marketplace.notice.agentUpdated" : "marketplace.notice.agentAdded", { name: agent.name }),
    );
    return true;
  }

  function openChat(listingId: string) {
    const record = added[agentKey(listingId)];
    const copy = agents().find((agent) => agent.marketplaceSource?.listingId === listingId);
    const target = record ?? copy;
    const serverId = record ? props.agentServerId : props.hostServerId;
    if (!target || !serverId) return;
    props.onOpenChange(false);
    void props.onAgentInstalled?.({ id: target.id, name: target.name }, serverId);
  }

  async function loadAgent(id: string) {
    const analytics = desktopAnalytics.scope();
    const value = await run(() => calls().agents.get(id));
    analytics.track("marketplace_action", {
      entity: "agent",
      action: "view",
      listing_slug: id,
      result: value ? "succeeded" : "failed",
      ...(value ? {} : { failure_code: "load_failed" }),
    });
    return value;
  }

  const [skills, setSkills] = createStore<{
    read: Record<string, SkillRead>;
    installed: Record<string, InstalledSkill[]>;
  }>({ read: {}, installed: {} });
  const skillReads = new Map<string, number>();
  const storedSkill = (agentId: string, skillId: string) =>
    skills.installed[agentId]?.find((skill) => skill.skillId === skillId);
  const installedSkill = (agentId: string, skillId: string) =>
    removalHeld(hostServerId(), agentId, skillId) ? undefined : storedSkill(agentId, skillId);
  const installedSkills = (agentId: string): readonly InstalledSkill[] =>
    (skills.installed[agentId] ?? []).filter((skill) => !removalHeld(hostServerId(), agentId, skill.skillId));
  const agentName = (agentId: string) =>
    agents().find((agent) => agent.id === agentId)?.name ?? t("marketplace.thisAgent");

  async function readInstalled(agentId: string) {
    const hostCalls = untrack(skillCalls);
    if (!hostCalls || !untrack(() => agents().some((agent) => agent.id === agentId))) return;
    const request = (skillReads.get(agentId) ?? 0) + 1;
    skillReads.set(agentId, request);
    setSkills((draft) => {
      draft.read[agentId] = "loading";
    });
    try {
      const list = await hostCalls.listInstalled(agentId);
      if (skillReads.get(agentId) !== request) return;
      setSkills((draft) => {
        draft.installed[agentId] = list;
        draft.read[agentId] = "loaded";
      });
    } catch (cause) {
      if (skillReads.get(agentId) !== request) return;
      setSkills((draft) => {
        draft.read[agentId] = "failed";
      });
      marketplaceToast.error(marketplaceErrorMessage(cause), cause);
    }
  }

  const [library, setLibrary] = createSignal<readonly LibrarySkill[] | undefined>(undefined);
  let libraryReads = 0;
  const libraryCalls = () => {
    const current = skillCalls();
    return libraryAllowed() && current?.listLibrary && current.deleteLibrary
      ? { list: current.listLibrary, remove: current.deleteLibrary }
      : undefined;
  };

  let libraryRead: Promise<void> | undefined;
  let libraryReadAgain = false;
  let libraryDeletes = 0;

  function readLibrary(): Promise<void> {
    if (libraryRead) {
      libraryReadAgain = true;
      return libraryRead;
    }
    libraryRead = readLibraryOnce().finally(() => {
      libraryRead = undefined;
      if (!libraryReadAgain) return;
      libraryReadAgain = false;
      void readLibrary();
    });
    return libraryRead;
  }

  async function readLibraryOnce() {
    const read = untrack(libraryCalls);
    if (!read) return;
    const request = ++libraryReads;
    try {
      const list = await read.list();
      if (libraryReads === request) setLibrary(list);
    } catch (cause) {
      if (libraryReads === request) marketplaceToast.error(marketplaceErrorMessage(cause), cause);
    }
  }

  async function deleteLibrarySkills(skillIds: readonly string[]): Promise<boolean> {
    const remove = untrack(libraryCalls)?.remove;
    if (!remove) return false;
    const holders = new Set(
      (untrack(library) ?? []).filter((skill) => skillIds.includes(skill.id)).flatMap((skill) => skill.agentIds),
    );
    libraryDeletes += 1;
    try {
      for (let start = 0; start < skillIds.length; start += LIBRARY_SKILL_DELETE_LIMIT)
        await remove(skillIds.slice(start, start + LIBRARY_SKILL_DELETE_LIMIT));
      return true;
    } catch (cause) {
      marketplaceToast.error(marketplaceErrorMessage(cause), cause);
      return false;
    } finally {
      libraryDeletes -= 1;
      for (const agentId of holders) void readInstalled(agentId);
      void readLibrary();
    }
  }

  function readSkills() {
    untrack(() => {
      for (const agent of agents()) {
        const state = skills.read[agent.id] ?? "idle";
        if (state === "idle" || state === "failed") void readInstalled(agent.id);
      }
    });
    void readLibrary();
  }

  let skillHost = untrack(() => props.hostServerId);
  createEffect(
    () => [props.open, props.hostServerId, skillCalls()] as const,
    ([open, host, current]) => {
      if (host !== skillHost) {
        skillHost = host;
        for (const agentId of skillReads.keys()) skillReads.set(agentId, (skillReads.get(agentId) ?? 0) + 1);
        setSkills((draft) => {
          draft.read = {};
          draft.installed = {};
        });
        libraryReads += 1;
        setLibrary(undefined);
      }
      if (!open || !current?.onChanged) return;
      return current.onChanged((agentId) => {
        if ((skills.read[agentId] ?? "idle") !== "idle") void readInstalled(agentId);
        if (libraryDeletes === 0 && untrack(library)) void readLibrary();
      });
    },
  );

  let alive = true;
  onCleanup(() => {
    alive = false;
  });
  onCleanup(
    onHeldChangeSettled((settled) => {
      if (settled.host !== skillHost) return;
      if (settled.removed)
        setSkills((draft) => {
          const list = draft.installed[settled.agentId];
          if (list) draft.installed[settled.agentId] = list.filter((item) => item.skillId !== settled.skillId);
        });
      if ((skills.read[settled.agentId] ?? "idle") !== "idle") void readInstalled(settled.agentId);
    }),
  );

  const [settling, setSettling] = createStore<Record<string, number>>({});
  const countSettling = (skillId: string, step: 1 | -1) =>
    setSettling((draft) => {
      const count = (draft[skillId] ?? 0) + step;
      if (count > 0) draft[skillId] = count;
      else delete draft[skillId];
    });
  const skillBusy = (skillId: string) => Boolean(busy[`skill:${skillId}`]) || (settling[skillId] ?? 0) > 0;

  const [skillConfirm, setSkillConfirm] = createSignal<PendingSkillConfirm | null>(null);
  function confirmSkill(kind: PendingSkillConfirm["kind"], agentNames: readonly string[]): Promise<boolean> {
    untrack(skillConfirm)?.settle(false);
    return new Promise((resolve) => {
      setSkillConfirm({
        kind,
        agents: format.list(agentNames),
        settle: (confirmed) => {
          setSkillConfirm(null);
          resolve(confirmed);
        },
      });
    });
  }

  const [serverReplace, setServerReplace] = createSignal<PendingServerReplace | null>(null);
  function confirmServerReplace(server: string, app: string): Promise<boolean> {
    untrack(serverReplace)?.settle(false);
    return new Promise((resolve) => {
      setServerReplace({
        server,
        app,
        settle: (confirmed) => {
          setServerReplace(null);
          resolve(confirmed);
        },
      });
    });
  }

  function skillFailure(name: string, failed: readonly string[], reasons: ReadonlySet<string>, asked: number) {
    const reason = [...reasons].join(" ");
    const text = currentText();
    return failed.length === 1 && asked === 1
      ? reason
      : text.t("marketplace.error.skillPartial", { name, agents: text.format.list(failed), reason });
  }
  function reportSkillFailure(message: string, cause: unknown) {
    marketplaceToast.error(message, cause);
  }

  function changeText(name: string, added: number, removed: number): string {
    const { t: text } = currentText();
    if (removed === 0) return text("marketplace.notice.skillInstalled", { name, count: added });
    if (added === 0) return text("marketplace.notice.skillRemoved", { name, count: removed });
    return text("skill.marketplace.changed", { name, count: added + removed });
  }

  async function skillPin(skill: MarketplaceSkillRef) {
    if (isGithubSkillId(skill.id) || isLocalLibrarySkill(skill.id)) return {};
    const detail = skill.versionId ? skill : await calls().skills.get(skill.id);
    if (
      !detail.versionId ||
      detail.id !== skill.id ||
      (skill.version !== undefined &&
        (detail.version !== skill.version || (detail.verified === true) !== (skill.verified === true)))
    )
      throw new Error(t("error.skill.metadataMismatch"));
    return { versionId: detail.versionId, ...(props.installPin ? { expectedVerified: detail.verified === true } : {}) };
  }

  async function changeSkill(skill: MarketplaceSkillRef, change: MarketplaceSkillChange) {
    const key = `skill:${skill.id}`;
    if (skillBusy(skill.id)) return;
    const host = props.hostServerId;
    if (!host || !props.open) return;
    const hostCalls = calls().agentSkills(host);
    const names = new Map(agents().map((agent) => [agent.id, agent.name]));
    const nameOf = (agentId: string) => names.get(agentId) ?? t("marketplace.thisAgent");
    const removeIds = [...new Set(change.remove)].filter((agentId) => names.has(agentId));
    const addIds = [...new Set(change.add)].filter((agentId) => names.has(agentId) && !removeIds.includes(agentId));
    const failed: string[] = [];
    const reasons = new Set<string>();
    let lastCause: unknown;
    const restores = addIds.filter((agentId) => removalHeld(host, agentId, skill.id));
    const installs: string[] = [];
    for (const agentId of addIds) {
      if (restores.includes(agentId) || storedSkill(agentId, skill.id)) continue;
      const list = skills.installed[agentId] ?? [];
      const replaces = list.some((item) => isOtherGithubCommit(skill.id, item.skillId));
      if (!replaces && skills.read[agentId] === "loaded" && assignedSkillCount(list) >= INPUT_LIMITS.agentSkills) {
        failed.push(nameOf(agentId));
        reasons.add(t("skill.marketplace.limitReason", { limit: INPUT_LIMITS.agentSkills }));
      } else installs.push(agentId);
    }
    const removes: Omit<ChangeRemoval, "removal">[] = [];
    for (const agentId of removeIds) {
      const copy = installedSkill(agentId, skill.id);
      if (!copy) continue;
      if (isRemovableSkill(copy)) removes.push({ agentId, modified: copy.state === "modified" });
      else {
        failed.push(nameOf(agentId));
        reasons.add(t("skill.marketplace.cannotRemove"));
      }
    }
    const asked = restores.length + installs.length + removes.length + failed.length;
    if (asked === 0) return;
    mark(key, true);
    const modified = removes.filter((entry) => entry.modified).map((entry) => nameOf(entry.agentId));
    if (modified.length > 0 && !(await confirmSkill("remove", modified))) {
      mark(key, false);
      return;
    }
    const pin = installs.length ? await run(() => skillPin(skill)) : {};
    if (!pin || !alive || props.hostServerId !== host) {
      mark(key, false);
      return;
    }
    for (const agentId of restores) cancelRemoval(host, agentId, skill.id);
    const held: ChangeRemoval[] = removes.map((entry) => ({
      ...entry,
      removal: holdRemoval(host, entry.agentId, skill.id),
    }));
    const added: string[] = [];
    for (const agentId of installs) {
      const analytics = desktopAnalytics.scope();
      try {
        await hostCalls.install({ agentId, skillId: skill.id, replaceModified: false, ...pin });
        added.push(agentId);
        analytics.track("marketplace_action", {
          entity: "skill",
          action: "install",
          listing_slug: skillSlug(skill.id),
          result: "succeeded",
        });
      } catch (cause) {
        failed.push(nameOf(agentId));
        reasons.add(marketplaceErrorMessage(cause));
        lastCause = cause;
        analytics.track("marketplace_action", {
          entity: "skill",
          action: "install",
          listing_slug: skillSlug(skill.id),
          result: "failed",
          failure_code: "install_failed",
        });
      }
    }
    if (alive && host === skillHost) {
      for (const agentId of added) await readInstalled(agentId);
    }
    mark(key, false);
    const changed = restores.length + added.length + held.length;
    if (failed.length > 0) marketplaceToast.error(skillFailure(skill.name, failed, reasons, asked), lastCause);
    if (added.length + held.length > 0) holdChange(skill, host, hostCalls, added, held, nameOf);
    else if (changed > 0) marketplaceToast.success(changeText(skill.name, restores.length, 0));
  }

  function holdChange(
    skill: MarketplaceSkillRef,
    host: string | undefined,
    hostCalls: AgentSkillCalls,
    added: readonly string[],
    held: readonly ChangeRemoval[],
    nameOf: (agentId: string) => string,
  ) {
    const toastId = `marketplace-skill-change-${crypto.randomUUID()}`;
    let settled = false;
    const end = () => {
      if (settled) return false;
      settled = true;
      queueMicrotask(() => toast.dismiss(toastId));
      return true;
    };
    async function removeFrom(
      entries: readonly { agentId: string; modified: boolean }[],
      afterEach: (agentId: string, removed: boolean) => void,
    ) {
      const failed: string[] = [];
      const reasons = new Set<string>();
      let lastCause: unknown;
      const counted = alive;
      if (counted) countSettling(skill.id, 1);
      for (const entry of entries) {
        const analytics = desktopAnalytics.scope();
        let removed = false;
        try {
          await hostCalls.uninstall({
            agentId: entry.agentId,
            skillId: skill.id,
            ...(entry.modified ? { removeModified: true } : {}),
          });
          removed = true;
          analytics.track("marketplace_action", {
            entity: "skill",
            action: "uninstall",
            listing_slug: skillSlug(skill.id),
            result: "succeeded",
          });
        } catch (cause) {
          failed.push(nameOf(entry.agentId));
          reasons.add(marketplaceErrorMessage(cause));
          lastCause = cause;
          analytics.track("marketplace_action", {
            entity: "skill",
            action: "uninstall",
            listing_slug: skillSlug(skill.id),
            result: "failed",
            failure_code: "uninstall_failed",
          });
        }
        heldChangeSettled({ host, agentId: entry.agentId, skillId: skill.id, removed });
        afterEach(entry.agentId, removed);
      }
      if (counted) countSettling(skill.id, -1);
      if (failed.length > 0) reportSkillFailure(skillFailure(skill.name, failed, reasons, entries.length), lastCause);
      return failed.length === 0;
    }
    async function commit() {
      if (!end()) return;
      const waiting = held.filter((entry) => removalWaits(entry.removal));
      await removeFrom(waiting, (agentId) => {
        const entry = waiting.find((item) => item.agentId === agentId);
        if (entry) releaseRemoval(entry.removal);
      });
    }
    async function undo() {
      if (!end()) return;
      for (const entry of held) releaseRemoval(entry.removal);
      const done = await removeFrom(
        added.map((agentId) => ({ agentId, modified: false })),
        () => undefined,
      );
      if (done) marketplaceToast.success(currentText().t("skill.marketplace.undone", { name: skill.name }));
    }
    const text = currentText();
    marketplaceToast.success(changeText(skill.name, added.length, held.length), {
      id: toastId,
      duration: TOAST_DURATION,
      action: { label: text.t("conversation.threads.deleteUndo.action"), onClick: () => void undo() },
      onAutoClose: () => void commit(),
      onDismiss: () => void commit(),
    });
  }

  async function updateSkill(skill: MarketplaceSkillRef, agentIds: readonly string[]) {
    const host = props.hostServerId;
    if (!host || !props.open) return;
    const hostCalls = calls().agentSkills(host);
    const key = `skill:${skill.id}`;
    if (skillBusy(skill.id)) return;
    const targets = [...new Set(agentIds)].flatMap((agentId) => {
      if (!agents().some((agent) => agent.id === agentId)) return [];
      const copy = installedSkill(agentId, skill.id);
      return copy && takesUpdate(copy) ? [{ agentId, modified: copy.state === "modified" }] : [];
    });
    if (targets.length === 0) return;
    mark(key, true);
    const modified = targets.filter((entry) => entry.modified).map((entry) => agentName(entry.agentId));
    if (modified.length > 0 && !(await confirmSkill("replace", modified))) {
      mark(key, false);
      return;
    }
    const pin = await run(() => skillPin(skill));
    if (!pin || !alive || props.hostServerId !== host) {
      mark(key, false);
      return;
    }
    const failed: string[] = [];
    const reasons = new Set<string>();
    let lastCause: unknown;
    for (const { agentId, modified: replaceModified } of targets) {
      const analytics = desktopAnalytics.scope();
      try {
        await hostCalls.install({ agentId, skillId: skill.id, replaceModified, ...pin });
        analytics.track("marketplace_action", {
          entity: "skill",
          action: "update",
          listing_slug: skillSlug(skill.id),
          result: "succeeded",
        });
      } catch (cause) {
        failed.push(agentName(agentId));
        reasons.add(marketplaceErrorMessage(cause));
        lastCause = cause;
        analytics.track("marketplace_action", {
          entity: "skill",
          action: "update",
          listing_slug: skillSlug(skill.id),
          result: "failed",
          failure_code: "update_failed",
        });
      }
      if (alive && props.hostServerId === host) await readInstalled(agentId);
    }
    mark(key, false);
    const changed = targets.length - failed.length;
    if (changed > 0) marketplaceToast.success(t("skill.marketplace.updated", { name: skill.name, count: changed }));
    if (failed.length > 0) marketplaceToast.error(skillFailure(skill.name, failed, reasons, targets.length), lastCause);
  }

  async function setSkillEnabled(agentId: string, skillId: string, on: boolean) {
    const host = props.hostServerId;
    if (!host || !props.open || !agents().some((agent) => agent.id === agentId)) return;
    const key = `skill:${skillId}`;
    const copy = installedSkill(agentId, skillId);
    if (!copy || isSkillEnabled(copy) === on || skillBusy(skillId)) return;
    const action = on ? "enable" : "disable";
    const analytics = desktopAnalytics.scope();
    mark(key, true);
    try {
      const next = await calls().agentSkills(host).setEnabled({ agentId, skillId, enabled: on });
      setSkills((draft) => {
        if (props.hostServerId !== host) return;
        const list = draft.installed[agentId];
        if (list) draft.installed[agentId] = list.map((item) => (item.skillId === skillId ? next : item));
      });
      analytics.track("marketplace_action", {
        entity: "skill",
        action,
        listing_slug: skillSlug(skillId),
        result: "succeeded",
      });
    } catch (cause) {
      marketplaceToast.error(marketplaceErrorMessage(cause), cause);
      analytics.track("marketplace_action", {
        entity: "skill",
        action,
        listing_slug: skillSlug(skillId),
        result: "failed",
        failure_code: `${action}_failed`,
      });
    }
    mark(key, false);
  }

  const githubDetails = new Map<string, MarketplaceSkillDetail>();
  const githubReads = new Map<string, { at: number; source: GithubSkillSource }>();

  async function readGithubSkills(link: string): Promise<GithubSkillRead> {
    const read = props.githubSkills && skillCalls()?.readGithub;
    if (!read) {
      const message = t("error.skill.githubHostTooOld");
      marketplaceToast.warning(message);
      return { status: "failed", message };
    }
    const key = `${untrack(() => props.hostServerId) ?? ""}\n${link}`;
    const kept = githubReads.get(key);
    if (kept && Date.now() - kept.at < GITHUB_READ_KEPT_MS) return { status: "found", source: kept.source };
    try {
      const source: GithubSkillSource = await read(link);
      for (const skill of source.skills) githubDetails.set(skill.id, githubSkillDetail(source, skill));
      githubReads.set(key, { at: Date.now(), source });
      return { status: "found", source };
    } catch (cause) {
      const message = marketplaceErrorMessage(cause);
      marketplaceToast.error(message, cause);
      return { status: "failed", message };
    }
  }

  async function loadSkill(id: string) {
    const analytics = desktopAnalytics.scope();
    const value = githubDetails.get(id) ?? (await run(() => calls().skills.get(id)));
    analytics.track("marketplace_action", {
      entity: "skill",
      action: "view",
      listing_slug: skillSlug(id),
      result: value ? "succeeded" : "failed",
      ...(value ? {} : { failure_code: "load_failed" }),
    });
    return value;
  }

  const [servers, setServers] = createSignal<readonly McpServerConfig[]>([]);
  const heldApps = (app: MarketplacePluginApp) => {
    const rows = servers().filter((held) => isPluginAppConfig(held, app));
    return [
      ...rows.filter((row) => mcpAccountFragment(row.url) === null),
      ...rows.filter((row) => mcpAccountFragment(row.url) !== null),
    ];
  };
  const heldApp = (app: MarketplacePluginApp): McpServerConfig | undefined => heldApps(app)[0];
  const otherRowNamed = (app: MarketplacePluginApp): McpServerConfig | undefined =>
    heldApp(app) ? undefined : servers().find((row) => row.name === app.server.name);
  const [signIns, setSignIns] = createSignal<Readonly<Record<string, McpSignInState>>>({});
  const accountsOffered = (app: MarketplacePluginApp) => {
    const flow = app.server.auth?.[0];
    return (
      props.pluginAccounts === true &&
      app.server.transport === "http" &&
      flow?.kind === "link" &&
      !mcpFlowFields(flow).some((field) => field.url)
    );
  };
  const accountName = (app: MarketplacePluginApp, row: McpServerConfig) =>
    row.name === app.server.name ? app.name : row.name;
  function appConnection(app: MarketplacePluginApp): MarketplaceAppConnection {
    const rows = heldApps(app);
    const accounts = rows.map((row) => ({
      id: row.id,
      name: accountName(app, row),
      signInNeeded: signIns()[row.id]?.needsSignIn === true,
      signedIn: signIns()[row.id]?.signedIn ?? true,
      renamable: mcpAccountFragment(row.url) !== null,
    }));
    return {
      held: accounts.length > 0,
      signInNeeded: accounts.some((account) => account.signInNeeded),
      accounts,
      multipleAccounts: accounts.length > 0 && accountsOffered(app),
      keySaved: rows[0] !== undefined && savedKeyFlow(app.server.auth, rows[0]) !== null,
      paused: rows.length > 0 && rows.every((row) => !row.enabled),
    };
  }
  const pluginAgentId = () => activeAgentId() || agents()[0]?.id || "";
  const pluginSkillHeld = (skillId: string) => Boolean(installedSkill(pluginAgentId(), skillId));
  function pluginStatus(plugin: MarketplacePluginDetail): MarketplaceAppStatus {
    if (plugin.apps.some((app) => appConnection(app).signInNeeded || appConnection(app).paused)) return "attention";
    const parts = [
      ...plugin.apps.map((app) => Boolean(heldApp(app))),
      ...plugin.skills.map((skill) => pluginSkillHeld(skill.id)),
    ];
    if (parts.length > 0 && parts.every(Boolean)) return "connected";
    return parts.some(Boolean) ? "attention" : "idle";
  }

  const t3CodeUrl = () => servers().find(isT3CodeRow)?.url;
  const localPlugins = createMemo(() =>
    [...(props.plugins ?? []), t3CodePlugin(t3CodeUrl())].map((plugin) => localizedPlugin(plugin, t)),
  );

  const connector = (id: string) => {
    if (!isConnectorId(id)) return undefined;
    const entry = props.connectors?.get(id);
    return entry?.access === "available" ? entry.controller : undefined;
  };

  const xAgent = createMemo((): MarketplaceAgent | null => {
    const copy = agents().find((agent) => agent.marketplaceSource?.listingId === X_AGENT_LISTING_ID);
    return copy
      ? {
          id: copy.id,
          name: copy.name,
          title: copy.title,
          avatarSeed: copy.avatarSeed,
          avatarHue: copy.avatarHue,
          avatarUrl: copy.avatarUrl,
        }
      : null;
  });

  const apps = createMemo((): MarketplaceApp[] => {
    const plugins = localPlugins();
    return [
      ...(props.connectors?.available() ?? []).map((controller): MarketplaceApp => {
        const listing = CONNECTOR_LISTINGS[controller.id];
        const { status } = connectorSummary(controller.detail, t);
        return {
          kind: "connector",
          id: controller.id,
          connector: controller.id,
          name: t(listing.title),
          tagline: t(listing.tagline),
          category: listing.category,
          status: status === "unavailable" ? "idle" : status,
        };
      }),
      ...(props.xApp || xAgent()
        ? [
            {
              kind: "x",
              id: X_APP_ID,
              name: t("marketplace.xApp.title"),
              tagline: t("marketplace.xApp.tagline"),
              category: "productivity",
              status: xAgent() ? "connected" : "idle",
              agent: xAgent(),
              extensionUrl: X_EXTENSION_URL,
            } satisfies MarketplaceApp,
          ]
        : []),
      ...plugins.map(
        (plugin): MarketplaceApp => ({
          kind: "plugin",
          id: plugin.slug,
          name: plugin.name,
          tagline: plugin.tagline,
          category: plugin.category,
          status: pluginStatus(plugin),
          plugin,
          connections: Object.fromEntries(plugin.apps.map((app) => [app.id, appConnection(app)])),
        }),
      ),
      ...servers()
        .filter((server) => !plugins.some((plugin) => plugin.apps.some((app) => isPluginAppConfig(server, app))))
        .map(
          (server): MarketplaceApp => ({
            kind: "custom",
            id: `custom:${server.id}`,
            name: server.name,
            tagline: serverAddress(server),
            status: "connected",
            server,
          }),
        ),
    ];
  });

  let serversRead = 0;
  let signInsRead = 0;
  const [serversReadFor, setServersReadFor] = createSignal<string | null>(null);
  async function readServers(serverId: string) {
    const request = ++serversRead;
    const signInRequest = ++signInsRead;
    setServersReadFor(null);
    const [configs, states] = await Promise.all([
      run(() => calls().mcp.listMcpServers(serverId)),
      listSignIns(serverId),
    ]);
    if (!configs || request !== serversRead) return;
    setServers(configs);
    if (signInRequest === signInsRead) setSignIns(states);
    setServersReadFor(serverId);
  }
  function listSignIns(serverId: string): Promise<Record<string, McpSignInState>> {
    return calls()
      .mcp.listMcpSignIns(serverId)
      .then(mcpSignInRecord, () => ({}));
  }
  async function readSignIns(serverId: string) {
    const request = ++signInsRead;
    const states = await listSignIns(serverId);
    if (request === signInsRead && props.pluginServerId === serverId) setSignIns(states);
  }
  const appStatesRead = () => {
    if (props.pluginServerId && serversReadFor() !== props.pluginServerId) return false;
    const agentId = pluginAgentId();
    if (!agentId || !props.plugins?.some((plugin) => plugin.skills.length > 0)) return true;
    return skills.read[agentId] === "loaded";
  };
  createEffect(
    () => (props.open ? props.pluginServerId : undefined),
    (serverId) => {
      if (serverId) void readServers(serverId);
    },
  );
  createEffect(
    () => (props.open && props.plugins?.some((plugin) => plugin.skills.length > 0) ? pluginAgentId() : ""),
    (agentId) => {
      if (agentId && !untrack(() => skills.read[agentId])) void readInstalled(agentId);
    },
  );

  const [accessServers, setAccessServers] = createSignal<Record<string, McpServerAccess> | null>(null);
  const [accessRoles, setAccessRoles] = createSignal<readonly { id: string; name: string }[]>([]);
  const [accessBusy, setAccessBusy] = createSignal(false);
  let accessRead = 0;
  let accessRevision = 0;
  async function readAccess(serverId: string, keep = false) {
    const access = calls().mcpAccess;
    const request = ++accessRead;
    if (!keep) setAccessServers(null);
    if (!access) return;
    const roles = access.roles(serverId).catch(() => []);
    const answer = await Promise.all([access.get(serverId), roles]).catch(() => undefined);
    if (request !== accessRead) return;
    if (!answer) {
      setAccessServers(null);
      return;
    }
    accessRevision = answer[0].revision;
    setAccessRoles(answer[1]);
    setAccessServers(answer[0].servers ?? null);
  }
  createEffect(
    () => (props.open && props.pluginAccess ? props.pluginServerId : undefined),
    (serverId) => {
      if (serverId) void readAccess(serverId);
      else {
        accessRead += 1;
        setAccessServers(null);
      }
    },
  );
  const mcpAccess: MarketplaceMcpAccess = {
    entry: (mcpServerId) => accessServers()?.[mcpServerId] ?? DEFAULT_MCP_SERVER_ACCESS,
    roles: accessRoles,
    busy: accessBusy,
    set: async (changes) => {
      const serverId = props.pluginServerId;
      const access = calls().mcpAccess;
      if (!serverId || !access) return false;
      setAccessBusy(true);
      let saved = true;
      const read = accessRead;
      let revision = accessRevision;
      for (const change of changes) {
        const answer = await run(() => access.set({ ...change, revision }, serverId));
        if (!answer) {
          saved = false;
          break;
        }
        revision = answer.revision;
        if (read !== accessRead) continue;
        accessRevision = revision;
        setAccessServers(answer.servers ?? null);
      }
      if (!saved && read === accessRead && props.pluginServerId === serverId) await readAccess(serverId, true);
      setAccessBusy(false);
      return saved;
    },
  };

  const [connecting, setConnecting] = createSignal<PendingConnect | null>(null);
  const [uninstalling, setUninstalling] = createSignal<MarketplacePluginDetail | null>(null);

  function connectStep(
    app: MarketplacePluginApp,
    config: McpServerConfig,
    row: McpServerConfig = config,
    steps?: readonly string[],
  ): Promise<McpServerConfig | null> {
    const here = flowsHere(app);
    const saved = savedKeyFlow(here, row);
    const [first, ...rest] = saved ? [saved, ...here.filter((flow) => flow !== saved)] : here;
    if (!first) return startedApp(app, config);
    return new Promise((resolve) => {
      setConnecting({
        subject: { name: app.name, iconUrl: app.iconUrl, config },
        flows: [first, ...rest],
        steps,
        settle: (answer) => {
          if (answer === null) cancelSignIn();
          setConnecting(null);
          resolve(answer);
        },
      });
    });
  }

  async function testPluginApp(config: McpServerConfig) {
    const serverId = props.pluginServerId;
    if (!serverId) throw new Error(t("marketplace.error.connectNoServer"));
    return calls().mcp.testMcpServer({ config }, serverId);
  }

  async function startedApp(app: MarketplacePluginApp, config: McpServerConfig): Promise<McpServerConfig | null> {
    const result = await testPluginApp(config);
    if (!result.error) return config;
    marketplaceToast.error(
      t("marketplace.error.appNotConnected", { name: app.name, reason: sourceText(result.error) }),
    );
    return null;
  }

  const signInRelay = () => (props.pluginSignInRelay ? calls().signInRelay : undefined);
  const [relayed, setRelayed] = createSignal<MarketplaceSignInRelayState | null>(null);
  const [hostTabbed, setHostTabbed] = createSignal<{ url: string; tabId: string } | null>(null);
  let stopSignIn: (() => void) | undefined;
  let copySignIn: (() => Promise<void>) | undefined;
  let pasteSignIn: ((address: string) => Promise<void>) | undefined;

  async function signInPluginApp(config: McpServerConfig) {
    const serverId = props.pluginServerId;
    if (!serverId) throw new Error(t("marketplace.error.connectNoServer"));
    const relay = signInRelay();
    let waiting = true;
    const { mcp } = calls();
    const signIn = mcp.signInMcpServer({ config }, serverId);
    const stop = () => void mcp.cancelMcpSignIn({ url: config.url }, serverId).catch(() => undefined);
    const copyLink = calls().copySignInLink;
    const copy = copyLink ? () => copyLink(config.url, serverId) : undefined;
    const pasteAddress = calls().signInRelay?.paste;
    const paste = pasteAddress ? (address: string) => pasteAddress(config.url, address, serverId) : undefined;
    stopSignIn = stop;
    copySignIn = copy;
    pasteSignIn = paste;
    if (relay) void followSignInRelay(relay, config.url, serverId, () => waiting);
    if (relay?.hostTab && props.pluginHostView)
      void followSignInHostTab(relay.hostTab, config.url, serverId, () => waiting);
    return signIn.finally(() => {
      waiting = false;
      if (stopSignIn === stop) stopSignIn = undefined;
      if (copy && copySignIn === copy) copySignIn = undefined;
      if (paste && pasteSignIn === paste) pasteSignIn = undefined;
    });
  }

  async function followSignInRelay(
    relay: MarketplaceSignInRelay,
    url: string,
    serverId: string,
    waiting: () => boolean,
  ): Promise<void> {
    try {
      while (waiting()) {
        const page = await relay.page(url, serverId).catch(() => null);
        if (!waiting()) return;
        const current = relayed();
        if (
          current?.page.authorizeHost !== page?.authorizeHost ||
          current?.page.url !== page?.url ||
          current?.page.listening !== page?.listening
        )
          setRelayed(page ? { url, page } : null);
        await new Promise((resolve) => setTimeout(resolve, SIGN_IN_RELAY_POLL_MS));
      }
    } finally {
      setRelayed(null);
    }
  }

  async function followSignInHostTab(
    hostTab: NonNullable<MarketplaceSignInRelay["hostTab"]>,
    url: string,
    serverId: string,
    waiting: () => boolean,
  ): Promise<void> {
    try {
      while (waiting()) {
        const tabId = await hostTab(url, serverId).catch(() => null);
        if (!waiting()) return;
        const current = hostTabbed();
        if (current?.url !== url || current.tabId !== tabId) setHostTabbed(tabId ? { url, tabId } : null);
        await new Promise((resolve) => setTimeout(resolve, SIGN_IN_RELAY_POLL_MS));
      }
    } finally {
      setHostTabbed(null);
    }
  }

  async function openSignInRelay(): Promise<void> {
    const relay = signInRelay();
    const current = relayed();
    const serverId = props.pluginServerId;
    if (!relay || !current || !serverId) throw new Error(t("error.mcp.relayEnded"));
    await relay.open(current.url, serverId);
  }

  async function pasteSignInRelay(address: string): Promise<void> {
    const relay = signInRelay();
    const current = relayed();
    const serverId = props.pluginServerId;
    if (!relay || !current || !serverId) throw new Error(t("error.mcp.relayEnded"));
    await relay.paste(current.url, address, serverId);
  }

  async function copySignInLink(): Promise<void> {
    if (!copySignIn) throw new Error(t("error.mcp.relayEnded"));
    await copySignIn();
  }

  async function pasteSignInAddress(address: string): Promise<void> {
    if (!pasteSignIn) throw new Error(t("error.mcp.relayEnded"));
    await pasteSignIn(address);
  }

  function cancelSignIn(): void {
    const stop = stopSignIn;
    stopSignIn = undefined;
    stop?.();
  }

  function mcpServerId(): string {
    const serverId = props.pluginServerId;
    if (!serverId) throw new Error(t("marketplace.error.connectNoServer"));
    return serverId;
  }
  const mcpServerKind = () => (props.pluginHostName ? "remote" : "local");

  async function changeMcpServers(
    action: "mcp_server_saved" | "mcp_server_removed" | "mcp_server_toggled",
    failureCode: string,
    change: (serverId: string) => Promise<McpServerConfig[]>,
  ): Promise<McpServerConfig[]> {
    const serverId = mcpServerId();
    const analytics = desktopAnalytics.scope();
    let next: McpServerConfig[];
    try {
      next = await change(serverId);
    } catch (cause) {
      analytics.track("team_action", {
        action,
        result: "failed",
        server_kind: mcpServerKind(),
        failure_code: failureCode,
      });
      throw cause;
    }
    analytics.track("team_action", { action, result: "succeeded", server_kind: mcpServerKind() });
    if (props.pluginServerId !== serverId) return next;
    serversRead += 1;
    setServers(next);
    setServersReadFor(serverId);
    void readSignIns(serverId);
    return next;
  }

  async function changeSignInApp(change: (serverId: string) => Promise<McpSignInAppState>) {
    const serverId = mcpServerId();
    const state = await change(serverId);
    await readSignIns(serverId);
    return state;
  }

  const mcpTools: McpServerTools = {
    onError: marketplaceToast.error,
    servers,
    signIns,
    save: async (config) => {
      const next = await changeMcpServers("mcp_server_saved", "mcp_server_save_failed", (serverId) =>
        calls().mcp.saveMcpServer({ config }, serverId),
      );
      const saved = next.find((row) => (config.id ? row.id === config.id : row.name === config.name));
      if (!saved) throw new Error(t("mcp.panel.saveFailed"));
      return saved;
    },
    test: async (config) => {
      const serverId = mcpServerId();
      const analytics = desktopAnalytics.scope();
      const result = await calls().mcp.testMcpServer({ config }, serverId);
      analytics.track("team_action", {
        action: "mcp_server_tested",
        result: result.error ? "failed" : "succeeded",
        server_kind: mcpServerKind(),
        ...(result.error ? { failure_code: "mcp_server_test_failed" } : {}),
      });
      return result;
    },
    setEnabled: async (id, enabled) => {
      await changeMcpServers("mcp_server_toggled", "mcp_server_toggle_failed", (serverId) =>
        calls().mcp.setMcpServerEnabled({ mcpServerId: id, enabled }, serverId),
      );
    },
    toolRuntimeNote: () => props.mcpToolRuntimeNote ?? null,
    signIn: () => {
      if (!props.pluginServerId || (props.pluginHostName && !signInRelay())) return undefined;
      return mcpSignIn;
    },
    signInRequest: mcpSignInRequest,
    endSignInRequest: () => props.onMcpSignInRequestHandled?.(),
  };

  const mcpSignIn: McpServerSignIn = {
    start: async (config) => {
      const serverId = mcpServerId();
      const result = await signInPluginApp(config);
      await readSignIns(serverId);
      return result;
    },
    cancel: (url) => calls().mcp.cancelMcpSignIn({ url }, mcpServerId()),
    signOut: async (id) => {
      const serverId = mcpServerId();
      const states = await calls().mcp.signOutMcpServer({ mcpServerId: id }, serverId);
      if (props.pluginServerId === serverId) {
        signInsRead += 1;
        setSignIns(mcpSignInRecord(states));
      }
    },
    get copyLink() {
      return props.pluginHostName || !calls().copySignInLink ? undefined : copySignInLink;
    },
    get pasteAddress() {
      return props.pluginHostName || !calls().signInRelay ? undefined : pasteSignInAddress;
    },
    get relay() {
      const relay = signInRelay();
      if (!relay) return undefined;
      return {
        hostName: props.pluginHostName ?? "",
        page: (url: string) => {
          const current = relayed();
          return current?.url === url ? current.page : undefined;
        },
        open: (url: string) => relay.open(url, mcpServerId()),
        paste: (url: string, address: string) => relay.paste(url, address, mcpServerId()),
      };
    },
    get hostTab() {
      const view = props.pluginHostView;
      if (!signInRelay()?.hostTab || !view) return undefined;
      return {
        hostName: props.pluginHostName ?? "",
        page: (url: string) => {
          const current = hostTabbed();
          return current?.url === url
            ? { runtime: view.runtime, tabId: current.tabId, clipboard: view.clipboard }
            : undefined;
        },
      };
    },
    get app() {
      const serverId = props.pluginServerId;
      if (!props.pluginSignInApp || !serverId) return undefined;
      const { mcp } = calls();
      return {
        load: (id: string) => mcp.mcpSignInApp({ mcpServerId: id }, serverId),
        save: (input: SaveMcpSignInAppInput) =>
          changeSignInApp((serverId) => calls().mcp.saveMcpSignInApp(input, serverId)),
        remove: (id: string) =>
          changeSignInApp((serverId) => calls().mcp.removeMcpSignInApp({ mcpServerId: id }, serverId)),
      };
    },
  };
  const serverSlotsBuilt = serverSlots?.(mcpTools);

  function mcpServerApp(id: string): string | null | undefined {
    if (!props.pluginServerId || serversReadFor() !== props.pluginServerId) return undefined;
    const holds = (app: MarketplaceApp) =>
      app.kind === "custom"
        ? app.server.id === id
        : app.kind === "plugin" && app.plugin.apps.some((entry) => heldApps(entry).some((row) => row.id === id));
    return apps().find(holds)?.id ?? null;
  }

  function signInPluginServer(id: string): void {
    for (const app of apps()) {
      if (app.kind !== "plugin") continue;
      const entry = app.plugin.apps.find((candidate) => heldApps(candidate).some((row) => row.id === id));
      if (entry) {
        void reconnectPluginApp(app.plugin, entry.id, id);
        return;
      }
    }
  }

  createEffect(
    () => {
      const serverId = serversReadFor();
      const report = props.onMcpSignIns;
      return serverId && report ? { serverId, states: signIns(), report } : null;
    },
    (read) => {
      read?.report(read.serverId, read.states);
    },
  );

  function flowsHere(app: MarketplacePluginApp): McpConnectFlow[] {
    const flows = app.server.auth ?? [];
    if (!props.pluginHostName) return flows;
    return flows.filter((flow) => flow.kind === "key" || (flow.kind === "link" && Boolean(signInRelay())));
  }

  function canConnectHere(plugin: MarketplacePluginDetail, apps: readonly MarketplacePluginApp[]): boolean {
    if (pluginNeedsMac(props, { apps })) {
      marketplaceToast.warning(t("marketplace.app.blocked.mac", { name: plugin.name }));
      return false;
    }
    const hostOnly = apps.find((app) => (app.server.auth ?? []).length > 0 && flowsHere(app).length === 0);
    if (!hostOnly) return true;
    const key =
      hostOnly.server.auth?.[0]?.kind === "local"
        ? "marketplace.error.installLocalOnHost"
        : "marketplace.error.installOnHost";
    marketplaceToast.warning(t(key, { name: plugin.name }));
    return false;
  }

  function newAccountName(app: MarketplacePluginApp): string {
    const taken = new Set(servers().map((server) => server.name.toLocaleLowerCase()));
    let count = 2;
    while (taken.has(`${app.name} ${count}`.toLocaleLowerCase())) count += 1;
    return `${app.name} ${count}`;
  }

  async function undoSkills(hostCalls: AgentSkillCalls, agentId: string, skillIds: readonly string[]) {
    for (const skillId of skillIds) await hostCalls.uninstall({ agentId, skillId }).catch(() => undefined);
  }

  async function installPlugin(plugin: MarketplacePluginDetail, steps?: readonly string[]): Promise<boolean> {
    const serverId = props.pluginServerId;
    if (!serverId) {
      marketplaceToast.warning(t("marketplace.error.installNoServer"));
      return false;
    }
    const agentId = pluginAgentId();
    if (plugin.skills.length > 0 && (!agentId || props.hostServerId !== serverId)) {
      marketplaceToast.warning(t("marketplace.error.installNoAgent"));
      return false;
    }
    if (!canConnectHere(plugin, plugin.apps)) return false;
    const hostCalls = calls().agentSkills(serverId);
    const key = `app:${plugin.slug}`;
    if (busy[key]) return false;
    mark(key, true);
    const analytics = desktopAnalytics.scope();
    const installed = await run(async () => {
      const replacing = new Map<string, McpServerConfig>();
      for (const app of plugin.apps) {
        const other = otherRowNamed(app);
        if (!other) continue;
        if (!(await confirmServerReplace(other.name, app.name))) return false;
        replacing.set(app.id, other);
      }
      const addedSkills: string[] = [];
      if (props.pluginServerId !== serverId || (plugin.skills.length && props.hostServerId !== serverId)) return false;
      try {
        for (const skill of plugin.skills) {
          const held = installedSkill(agentId, skill.id);
          await hostCalls.install({ agentId, skillId: skill.id, versionId: skill.versionId });
          if (!held) addedSkills.push(skill.id);
        }
        for (const app of plugin.apps) {
          const connection = appConnection(app);
          if (connection.paused && !connection.signInNeeded) {
            for (const row of heldApps(app))
              setServers(await calls().mcp.setMcpServerEnabled({ mcpServerId: row.id, enabled: true }, serverId));
            continue;
          }
          const replaced = replacing.get(app.id);
          const others = servers().filter((row) => row.id !== replaced?.id);
          const config = heldApp(app) ?? withOwnMcpAccount(createPluginAppConfig(app), others, crypto.randomUUID());
          const invalid = Object.values(mcpConfigErrors(config))[0];
          if (invalid) throw new Error(t("marketplace.error.appInvalid", { name: app.name, reason: invalid }));
          const connected = await connectStep(app, config, config, steps);
          if (!connected) {
            await undoSkills(hostCalls, agentId, addedSkills);
            return false;
          }
          const sharesSignIn = replaced !== undefined && sameSignInAddress(replaced.url, connected.url);
          if (replaced && !sharesSignIn)
            setServers(await calls().mcp.removeMcpServer({ mcpServerId: replaced.id }, serverId));
          const saved = { ...connected, enabled: true, ...(replaced && sharesSignIn ? { id: replaced.id } : {}) };
          setServers(await calls().mcp.saveMcpServer({ config: saved }, serverId));
        }
      } catch (cause) {
        await undoSkills(hostCalls, agentId, addedSkills);
        throw cause;
      }
      return true;
    });
    if (installed !== false) {
      analytics.track("marketplace_action", {
        entity: "plugin",
        action: "install",
        result: installed ? "succeeded" : "failed",
        listing_slug: plugin.slug,
        ...(installed ? {} : { failure_code: "install_failed" }),
      });
    }
    if (installed && plugin.skills.length > 0) await readInstalled(agentId);
    if (installed) await readSignIns(serverId);
    mark(key, false);
    if (installed) marketplaceToast.success(t("marketplace.notice.appConnected", { name: plugin.name }));
    if (installed && askAccessOnInstall()) await requestPluginAccess(plugin);
    return installed === true;
  }

  const [t3Connect, setT3Connect] = createStore<T3CodeConnectState>({
    step: null,
    found: null,
    finding: false,
    steps: [],
    agentsBusy: false,
  });
  let t3Read = 0;
  let t3Settle: ((connected: boolean) => void) | null = null;

  function endT3Connect(connected: boolean) {
    t3Read += 1;
    setT3Connect((draft) => {
      draft.step = null;
      draft.finding = false;
      draft.agentsBusy = false;
    });
    const settle = t3Settle;
    t3Settle = null;
    settle?.(connected);
  }

  function connectT3Code(): Promise<boolean> {
    const serverId = props.pluginServerId;
    if (!serverId) {
      marketplaceToast.warning(t("marketplace.error.installNoServer"));
      return Promise.resolve(false);
    }
    t3Settle?.(false);
    const find = props.t3CodeFind ? calls().t3Code?.find : undefined;
    const read = ++t3Read;
    const steps = [
      t("marketplace.t3Code.step.where"),
      t("marketplace.t3Code.step.signIn"),
      ...(props.pluginAccess && accessServers() !== null ? [t("marketplace.t3Code.step.agents")] : []),
    ];
    setT3Connect((draft) => {
      draft.step = "where";
      draft.found = null;
      draft.finding = Boolean(find);
      draft.steps = steps;
    });
    if (find)
      void find(serverId)
        .catch(() => null)
        .then((found) => {
          if (read !== t3Read) return;
          setT3Connect((draft) => {
            draft.found = found;
            draft.finding = false;
          });
        });
    return new Promise((resolve) => {
      t3Settle = resolve;
    });
  }

  async function continueT3Code(url: string) {
    const read = ++t3Read;
    setT3Connect((draft) => {
      draft.step = null;
      draft.finding = false;
    });
    const installed = await installPlugin(localizedPlugin(t3CodePlugin(url), t), t3Connect.steps);
    if (read !== t3Read) return;
    const serverId = props.pluginServerId;
    if (!installed || !serverId || t3Connect.steps.length < 3 || agents().length === 0) return endT3Connect(installed);
    await readAccess(serverId, true);
    if (read !== t3Read) return;
    setT3Connect((draft) => {
      draft.step = "agents";
    });
  }

  async function finishT3CodeAgents(agentIds: readonly string[] | null) {
    const row = servers().find(isT3CodeRow);
    if (row) {
      setT3Connect((draft) => {
        draft.agentsBusy = true;
      });
      const agents = agentIds === null ? null : [...agentIds];
      const saved = await mcpAccess.set([{ mcpServerId: row.id, access: { ...mcpAccess.entry(row.id), agents } }]);
      if (!saved) {
        setT3Connect((draft) => {
          draft.agentsBusy = false;
        });
        return;
      }
    }
    endT3Connect(true);
  }

  const [askAccessOnInstall, setAskAccessOnInstall] = createSignal(true);
  const requestMacAutomation = () => (props.macOS && !props.pluginHostName ? calls().macAutomation : undefined);

  async function requestPluginAccess(plugin: MarketplacePluginDetail) {
    const request = requestMacAutomation();
    const targets = plugin.apps.flatMap((app) => app.macAutomation ?? []);
    const key = `app:${plugin.slug}`;
    if (!request || targets.length === 0) return;
    mark(key, true);
    const results = await run(() => request(targets));
    mark(key, false);
    if (!results) return;
    const named = (status: MacAutomationResult["status"]) =>
      format.list(
        results.filter((result) => result.status === status).map((result) => t(MAC_AUTOMATION_APP_NAME[result.target])),
      );
    const denied = named("denied");
    const failed = named("failed");
    if (!denied && !failed) {
      marketplaceToast.success(t("marketplace.app.automation.allowed"));
      return;
    }
    const sentences = [
      denied ? t("marketplace.app.automation.refused", { apps: denied }) : "",
      failed ? t("marketplace.app.automation.failed", { apps: failed }) : "",
    ];
    const message = sentences.filter(Boolean).join(" ");
    if (failed) marketplaceToast.error(message);
    else marketplaceToast.warning(message);
  }

  const macAutomation: MarketplaceMacAutomation = {
    askOnInstall: askAccessOnInstall,
    setAskOnInstall: setAskAccessOnInstall,
    request: async (app) => {
      if (!busy[`app:${app.plugin.slug}`]) await requestPluginAccess(app.plugin);
    },
  };

  async function reconnectPluginApp(
    plugin: MarketplacePluginDetail,
    appId: string,
    accountId?: string | undefined,
  ): Promise<boolean> {
    const serverId = props.pluginServerId;
    if (!serverId) {
      marketplaceToast.warning(t("marketplace.error.connectNoServer"));
      return false;
    }
    const app = plugin.apps.find((candidate) => candidate.id === appId);
    const rows = app ? heldApps(app) : [];
    const refused = rows.find((candidate) => signIns()[candidate.id]?.needsSignIn) ?? rows[0];
    const row = accountId === undefined ? refused : rows.find((candidate) => candidate.id === accountId);
    if (!app || !row || !canConnectHere(plugin, [app])) return false;
    const key = `app:${plugin.slug}`;
    if (busy[key]) return false;
    mark(key, true);
    const analytics = desktopAnalytics.scope();
    const saved = await run(async () => {
      const connected = await connectStep(app, currentPluginAppConfig(row, app), row);
      if (!connected) return false;
      setServers(await calls().mcp.saveMcpServer({ config: { ...connected, enabled: true } }, serverId));
      return true;
    });
    if (saved !== false) {
      analytics.track("marketplace_action", {
        entity: "plugin",
        action: "update",
        result: saved ? "succeeded" : "failed",
        listing_slug: plugin.slug,
        ...(saved ? {} : { failure_code: "update_failed" }),
      });
    }
    if (saved) await readSignIns(serverId);
    mark(key, false);
    if (saved) marketplaceToast.success(t("marketplace.notice.appConnected", { name: app.name }));
    return saved === true;
  }

  async function addPluginAccount(plugin: MarketplacePluginDetail, app: MarketplacePluginApp): Promise<boolean> {
    const serverId = props.pluginServerId;
    if (!serverId) {
      marketplaceToast.warning(t("marketplace.error.connectNoServer"));
      return false;
    }
    if (!heldApp(app) || !accountsOffered(app) || !canConnectHere(plugin, [app])) return false;
    const key = `app:${plugin.slug}`;
    if (busy[key]) return false;
    mark(key, true);
    const base = createPluginAppConfig(app);
    const config = { ...base, name: newAccountName(app), url: mcpAccountUrl(base.url, crypto.randomUUID()) };
    const saved = await run(async () => {
      const connected = await connectStep(app, config);
      if (!connected) return false;
      setServers(await calls().mcp.saveMcpServer({ config: connected }, serverId));
      return true;
    });
    if (saved) await readSignIns(serverId);
    mark(key, false);
    if (saved) marketplaceToast.success(t("marketplace.notice.appConnected", { name: config.name }));
    return saved === true;
  }

  async function renamePluginAccount(
    plugin: MarketplacePluginDetail,
    app: MarketplacePluginApp,
    accountId: string,
    name: string,
  ): Promise<boolean> {
    const serverId = props.pluginServerId;
    const row = heldApps(app).find((candidate) => candidate.id === accountId);
    const next = name.trim();
    if (!serverId || !row || mcpAccountFragment(row.url) === null) return false;
    if (next === row.name) return true;
    const key = `app:${plugin.slug}`;
    if (busy[key]) return false;
    mark(key, true);
    const saved = await run(() => calls().mcp.saveMcpServer({ config: { ...row, name: next } }, serverId));
    if (saved) setServers(saved);
    mark(key, false);
    return Boolean(saved);
  }

  async function removePluginAccount(
    plugin: MarketplacePluginDetail,
    app: MarketplacePluginApp,
    accountId: string,
  ): Promise<boolean> {
    const serverId = props.pluginServerId;
    const rows = heldApps(app);
    if (!serverId || rows.length < 2 || !rows.some((row) => row.id === accountId)) return false;
    const key = `app:${plugin.slug}`;
    if (busy[key]) return false;
    mark(key, true);
    const removed = await removeServer(accountId);
    if (removed) await readSignIns(serverId);
    mark(key, false);
    return removed;
  }

  function uninstallPlan(plugin: MarketplacePluginDetail): PluginUninstallPlan {
    return {
      pluginName: plugin.name,
      appNames: plugin.apps.flatMap((app) => heldApps(app).map((row) => row.name)),
      skillSlugs: plugin.skills.filter((skill) => pluginSkillHeld(skill.id)).map((skill) => skill.slug),
      agentName: agentName(pluginAgentId()),
    };
  }

  async function uninstallPlugin(plugin: MarketplacePluginDetail) {
    const serverId = props.pluginServerId;
    if (!serverId) {
      marketplaceToast.warning(t("marketplace.error.uninstallNoServer"));
      setUninstalling(null);
      return;
    }
    const agentId = pluginAgentId();
    const hostCalls = skillCalls();
    const key = `app:${plugin.slug}`;
    mark(key, true);
    const analytics = desktopAnalytics.scope();
    const failures: string[] = [];
    let lastCause: unknown;
    for (const [app, config] of plugin.apps.flatMap((app) => heldApps(app).map((row) => [app, row] as const))) {
      try {
        setServers(await calls().mcp.removeMcpServer({ mcpServerId: config.id }, serverId));
      } catch (cause) {
        failures.push(`${accountName(app, config)}: ${marketplaceErrorMessage(cause)}`);
        lastCause = cause;
      }
    }
    if (agentId && hostCalls && props.hostServerId === serverId) {
      for (const skill of plugin.skills) {
        if (!installedSkill(agentId, skill.id)) continue;
        try {
          await hostCalls.uninstall({ agentId, skillId: skill.id });
        } catch (cause) {
          failures.push(`${skill.slug}: ${marketplaceErrorMessage(cause)}`);
          lastCause = cause;
        }
      }
    }
    setUninstalling(null);
    analytics.track("marketplace_action", {
      entity: "plugin",
      action: "uninstall",
      result: failures.length > 0 ? "failed" : "succeeded",
      listing_slug: plugin.slug,
      ...(failures.length > 0 ? { failure_code: "uninstall_failed" } : {}),
    });
    await readServers(serverId);
    if (agentId && plugin.skills.length > 0) await readInstalled(agentId);
    mark(key, false);
    if (failures.length > 0)
      marketplaceToast.error(
        t("marketplace.error.uninstallPartial", { name: plugin.name, failures: failures.join(" ") }),
        lastCause,
      );
    else marketplaceToast.success(t("marketplace.notice.appDisconnected", { name: plugin.name }));
  }

  async function removeServer(id: string) {
    const serverId = props.pluginServerId;
    if (!serverId) {
      marketplaceToast.warning(t("marketplace.error.uninstallNoServer"));
      return false;
    }
    const name = servers().find((server) => server.id === id)?.name ?? "";
    const next = await run(() =>
      changeMcpServers("mcp_server_removed", "mcp_server_remove_failed", (target) =>
        calls().mcp.removeMcpServer({ mcpServerId: id }, target),
      ),
    );
    if (!next) return false;
    marketplaceToast.success(t("marketplace.notice.serverRemoved", { name }));
    return true;
  }

  function openPluginUrl(url: string) {
    const safe = safeBrowserUrl(url);
    if (!safe) return;
    void calls()
      .openUrl(safe)
      .catch((cause) => marketplaceToast.error(t("marketplace.error.openLink"), cause));
  }

  function copyLink(slug: string) {
    void Promise.resolve()
      .then(() => writeClipboardText(createPluginShareUrl(slug)))
      .catch((cause) => marketplaceToast.error(t("marketplace.error.copyLink"), cause));
  }

  function copyListingLink(link: MarketplaceListingLink) {
    void Promise.resolve()
      .then(() => writeClipboardText(createMarketplaceShareUrl(link, calls().shareOrigin)))
      .catch((cause) => marketplaceToast.error(t("marketplace.error.copyLink"), cause));
  }

  async function readListing(link: MarketplaceListingLink): Promise<LinkedListing | undefined> {
    const analytics = desktopAnalytics.scope();
    const listing: LinkedListing | undefined = await (link.kind === "agent"
      ? calls()
          .agents.getListing(link.id)
          .then((detail) => ({ kind: "agent" as const, detail }))
      : calls()
          .skills.getBySlug(link.id)
          .then((skill) => ({ kind: "skill" as const, skill }))
    ).catch(() => undefined);
    analytics.track("marketplace_action", {
      entity: link.kind,
      action: "view",
      result: listing ? "succeeded" : "failed",
      ...(listing ? {} : { failure_code: "load_failed" }),
    });
    return listing;
  }

  const stopDialogs = () => {
    untrack(connecting)?.settle(null);
    untrack(skillConfirm)?.settle(false);
    untrack(serverReplace)?.settle(false);
    untrack(agentUpdate)?.settle(null);
    setUninstalling(null);
  };
  createEffect(
    () => props.open,
    (open) => {
      if (!open) stopDialogs();
    },
  );
  onCleanup(() => {
    untrack(connecting)?.settle(null);
    untrack(skillConfirm)?.settle(false);
    untrack(serverReplace)?.settle(false);
    untrack(agentUpdate)?.settle(null);
  });

  function catalogFailure(cause: unknown): never {
    marketplaceToast.error(t("marketplace.loadFailed"), cause);
    throw cause;
  }

  const model: MarketplaceModel = {
    community: createMarketplaceCommunity(
      props,
      calls,
      mcpTools,
      () => serversReadFor() === props.pluginServerId,
      openCommunityApp,
    ),
    listAgents: async (query) => {
      const page = await calls().agents.list(agentQuery(query)).catch(catalogFailure);
      return { items: page.agents.filter((agent) => agent.id !== X_AGENT_LISTING_ID), nextCursor: page.nextCursor };
    },
    get agentHomeCache() {
      return agentHomeCache(calls());
    },
    loadAgent,
    agentState,
    agentBusy: (listingId) => Boolean(busy[agentKey(listingId)]),
    addAgent,
    openChat,

    listSkills: async (query) => {
      const page = await calls().skills.list(query).catch(catalogFailure);
      return { items: page.skills, nextCursor: page.nextCursor };
    },
    get skillHomeCache() {
      return skillHomeCache(calls());
    },
    loadSkill,
    skillListing: (id) => {
      const github = githubDetails.get(id);
      if (github) return Promise.resolve(github);
      if (isGithubSkillId(id)) return Promise.resolve(undefined);
      return calls()
        .skills.get(id)
        .catch(() => undefined);
    },
    agents,
    activeAgentId,
    readSkills,
    skillRead: (agentId) => skills.read[agentId] ?? "idle",
    installedSkill,
    installedSkills,
    skillBusy,
    changeSkill,
    setSkillEnabled,
    updateSkill,
    get readGithubSkills() {
      return props.githubSkills && skillCalls()?.readGithub ? readGithubSkills : undefined;
    },
    get librarySkills() {
      return libraryCalls() ? library : undefined;
    },
    get deleteLibrarySkills() {
      return libraryCalls() ? deleteLibrarySkills : undefined;
    },
    get createSkill() {
      return props.onCreateSkill;
    },
    get trySkill() {
      return props.onTrySkill;
    },

    apps,
    canConnectApps: () => Boolean(props.pluginServerId),
    appsBlocked: () => props.pluginsBlocked,
    appBusy: (id) => Boolean(busy[`app:${id}`]) || connector(id)?.busy() === true,
    connectApp: (app) => (app.id === T3_CODE_SLUG ? connectT3Code() : installPlugin(app.plugin)),
    reconnectApp: (app, appId, accountId) => reconnectPluginApp(app.plugin, appId, accountId),
    addAccount: (app, appId) => {
      const entry = app.plugin.apps.find((candidate) => candidate.id === appId);
      return entry ? addPluginAccount(app.plugin, entry) : Promise.resolve(false);
    },
    renameAccount: (app, accountId, name) => {
      const entry = app.plugin.apps.find((candidate) => heldApps(candidate).some((row) => row.id === accountId));
      return entry ? renamePluginAccount(app.plugin, entry, accountId, name) : Promise.resolve(false);
    },
    removeAccount: (app, accountId) => {
      const entry = app.plugin.apps.find((candidate) => heldApps(candidate).some((row) => row.id === accountId));
      return entry ? removePluginAccount(app.plugin, entry, accountId) : Promise.resolve(false);
    },
    get appHostName() {
      return props.pluginHostName;
    },
    get macAutomation() {
      return requestMacAutomation() ? macAutomation : undefined;
    },
    get macAppsUnavailable() {
      return props.macAppsUnavailable;
    },
    disconnectApp: (app) => setUninstalling(app.plugin),
    removeServer,
    get mcpAccess() {
      return accessServers() ? mcpAccess : undefined;
    },
    get servers() {
      return props.pluginServerId ? serverSlotsBuilt : undefined;
    },
    get runPrompt() {
      const run = props.onRunPluginPrompt;
      const agentId = pluginAgentId();
      return run && agentId ? (prompt: MarketplacePluginPrompt) => run(agentId, prompt) : undefined;
    },
    copyLink,
    copyListingLink,
    openUrl: openPluginUrl,
    connector,
  };

  return {
    model,
    readListing,
    appStatesRead,
    connecting,
    uninstalling,
    skillConfirm,
    serverReplace,
    agentUpdate,
    uninstallPlan,
    uninstallPlugin,
    uninstallBusy: (plugin: MarketplacePluginDetail) => Boolean(busy[`app:${plugin.slug}`]),
    cancelUninstall: () => setUninstalling(null),
    testPluginApp,
    signInPluginApp,
    signInRelayed: relayed,
    signInHostPage: () => {
      const current = hostTabbed();
      const view = props.pluginHostView;
      return current && view ? { runtime: view.runtime, tabId: current.tabId, clipboard: view.clipboard } : null;
    },
    openSignInRelay,
    pasteSignInRelay,
    cancelSignIn,
    copySignInLink: () => (calls().copySignInLink ? copySignInLink : undefined),
    pasteSignInAddress: () => (calls().signInRelay ? pasteSignInAddress : undefined),
    openPluginUrl,
    mcpServerApp,
    signInPluginServer,
    t3Connect,
    continueT3Code,
    finishT3CodeAgents,
    cancelT3Code: () => endT3Connect(false),
    closeT3CodeAgents: () => endT3Connect(true),
  };
}

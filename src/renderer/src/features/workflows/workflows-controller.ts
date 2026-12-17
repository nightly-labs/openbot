import {
  type AgentAccessLevels,
  applyWorkflowFolderAction,
  graphAgentIds,
  isWorkflowBuilderAgentId,
  type StoredFileRow,
  WORKFLOW_AUTO_VERSION_INTERVAL_MS,
  type WorkflowConcurrency,
  type WorkflowDetail,
  type WorkflowFolderAction,
  type WorkflowFoldersSnapshot,
  type WorkflowGitHubCatalog,
  type WorkflowGitHubRepositoryOptions,
  type WorkflowGraph,
  type WorkflowNodeKind,
  type WorkflowQueuedEvent,
  type WorkflowRunDetail,
  type WorkflowRunPage,
  type WorkflowSaveResult,
  type WorkflowStep,
  type WorkflowSummary,
} from "@openbot/contracts/ipc";
import {
  WORKFLOW_PRESENCE_LIMITS,
  type WorkflowSpot,
  type WorkflowSpotEvent,
  type WorkflowSpotInput,
} from "@openbot/contracts/team-protocol/workflow-presence-v1";
import type { AppTextKey } from "@openbot/i18n";
import { toast } from "@openbot/ui";
import type { WorkflowCanvasProps } from "@openbot/ui/features/workflows/WorkflowCanvas";
import { showWorkflowDeleteToast } from "@openbot/ui/features/workflows/WorkflowDeleteUndoToast";
import type { WorkflowCanvasTabs } from "@openbot/ui/features/workflows/WorkflowTabs";
import type { WorkflowBuild } from "@openbot/ui/features/workflows/workflow-build";
import {
  EMPTY_GITHUB_HISTORY,
  githubItemUrl,
  type WorkflowGitHubCanvas,
} from "@openbot/ui/features/workflows/workflow-github";
import { stableJson } from "@openbot/ui/features/workflows/workflow-history";
import { mergeWorkflowGraphs } from "@openbot/ui/features/workflows/workflow-merge";
import type {
  WorkflowChannel,
  WorkflowDiscordServer,
  WorkflowEmailMailbox,
  WorkflowPlace,
  WorkflowSlackWorkspace,
  WorkflowTelegramChat,
} from "@openbot/ui/features/workflows/workflow-model";
import type { WorkflowOwnSpot } from "@openbot/ui/features/workflows/workflow-presence";
import {
  EMPTY_WORKFLOW_RUN_VIEW,
  WORKFLOW_RUN_PAGE as RUN_PAGE,
  sameWorkflowStep,
} from "@openbot/ui/features/workflows/workflow-run-view";
import { useText } from "@openbot/ui/text";
import { createEffect, createMemo, createSignal, onSettled, untrack } from "solid-js";
import { agentAskedHere } from "../../agent-requests";
import type { DesktopAnalyticsScope, WorkflowAnalyticsAction } from "../../analytics";
import { webhookFailureCode } from "../../webhook-failure-code";
import { createGitHubConnector } from "../connectors/github-connector";
import { unavailableGitHubConnectorPort } from "../connectors/github-connector-port";
import { workflowCache as cache, type StoredWorkflow } from "./workflow-cache";
import type { WorkflowHost } from "./workflows-port";

const CACHED_WORKFLOWS = 20;
const SAVE_DELAY_MS = 400;
const REFRESH_DELAY_MS = 50;
const UPDATING_DELAY_MS = 400;
const SAVE_RETRY_DELAYS_MS = [1_000, 4_000] as const;
const VERSION_CLOCK_MARGIN_MS = 60_000;
const NOT_STEP_KINDS: readonly WorkflowNodeKind[] = ["text", "note", "shape"];

const stepCount = (graph: WorkflowGraph) => graph.nodes.filter((node) => !NOT_STEP_KINDS.includes(node.kind)).length;

const triggerJson = (graph: WorkflowGraph) =>
  stableJson(
    graph.nodes
      .filter((node) => node.kind === "trigger" || node.schedule !== undefined)
      .map((node) => ({ id: node.id, kind: node.kind, fields: node.fields, schedule: node.schedule ?? null })),
  );

const autoVersionDue = (versions: readonly { at: string }[]) => {
  const latest = Math.max(...versions.map((version) => Date.parse(version.at)).filter(Number.isFinite));
  return !Number.isFinite(latest) || Date.now() - latest >= WORKFLOW_AUTO_VERSION_INTERVAL_MS - VERSION_CLOCK_MARGIN_MS;
};

const NO_OPTIONS: WorkflowGitHubRepositoryOptions = { labels: [], people: [] };

const FAILURE_CODES = {
  create: "create_failed",
  rename: "update_failed",
  delete: "delete_failed",
  run: "request_failed",
  run_step: "request_failed",
  stop_step: "cancel_failed",
  stop_run: "cancel_failed",
  retry_step: "request_failed",
  approve: "response_failed",
  reject: "response_failed",
  restore_version: "update_failed",
  rotate_webhook_secret: "update_failed",
} as const satisfies Record<WorkflowAnalyticsAction, string>;

export interface WorkflowRequest {
  workflowId: () => string | undefined;
  taken: () => void;
}

type WorkflowBase = { revision: number; graph: WorkflowGraph; readOnly?: true };

export type OwnSaveListener = (workflowId: string, from: WorkflowGraph, to: WorkflowGraph) => void;

type WorkflowsControllerProps = Omit<WorkflowCanvasProps, "workflow" | "features" | "frame" | "readOnly" | "catalogs">;

const sameRun = (left: WorkflowRunDetail, right: WorkflowRunDetail): boolean => {
  const one = left.run;
  const other = right.run;
  if (
    one.id !== other.id ||
    one.workflowId !== other.workflowId ||
    one.number !== other.number ||
    one.triggerNodeId !== other.triggerNodeId ||
    one.source !== other.source ||
    one.status !== other.status ||
    one.error !== other.error ||
    one.startedAt !== other.startedAt ||
    one.endedAt !== other.endedAt ||
    one.item !== other.item ||
    left.steps.length !== right.steps.length
  )
    return false;
  return left.steps.every((step, index) => {
    const otherStep = right.steps[index];
    return otherStep !== undefined && sameWorkflowStep(step, otherStep);
  });
};

type RunPageLike = Pick<WorkflowRunPage, "nextBefore" | "queuedTotal"> & {
  readonly runs: readonly WorkflowRunDetail[];
  readonly soloSteps: readonly WorkflowStep[];
  readonly queued?: readonly WorkflowQueuedEvent[];
};

const sameQueued = (left: WorkflowQueuedEvent, right: WorkflowQueuedEvent | undefined): boolean =>
  right !== undefined &&
  left.id === right.id &&
  left.nodeId === right.nodeId &&
  left.source === right.source &&
  left.item === right.item &&
  left.receivedAt === right.receivedAt;

const sameRunPage = (left: RunPageLike, right: RunPageLike): boolean =>
  left.nextBefore === right.nextBefore &&
  left.queuedTotal === right.queuedTotal &&
  (left.queued?.length ?? 0) === (right.queued?.length ?? 0) &&
  (left.queued ?? []).every((entry, index) => sameQueued(entry, right.queued?.[index])) &&
  left.soloSteps.length === right.soloSteps.length &&
  left.runs.length === right.runs.length &&
  left.runs.every((run, index) => {
    const other = right.runs[index];
    return other !== undefined && sameRun(run, other);
  }) &&
  left.soloSteps.every((step, index) => {
    const other = right.soloSteps[index];
    return other !== undefined && sameWorkflowStep(step, other);
  });

const lastWorkflowKey = (hostKey: string) => `openbot:last-workflow:${hostKey}`;
function readLastWorkflow(hostKey: string): string | undefined {
  try {
    return window.localStorage.getItem(lastWorkflowKey(hostKey)) ?? undefined;
  } catch {
    return undefined;
  }
}
function rememberLastWorkflow(hostKey: string, workflowId: string): void {
  try {
    if (window.localStorage.getItem(lastWorkflowKey(hostKey)) !== workflowId) {
      window.localStorage.setItem(lastWorkflowKey(hostKey), workflowId);
    }
  } catch {}
}

const tabsKey = (hostKey: string) => `openbot:workflow-tabs:${hostKey}`;
function readTabs(hostKey: string | undefined): readonly string[] {
  if (hostKey === undefined) return [];
  try {
    return (window.localStorage.getItem(tabsKey(hostKey)) ?? "").split("\n").filter((id) => id !== "");
  } catch {
    return [];
  }
}
function rememberTabs(hostKey: string | undefined, ids: readonly string[]): void {
  if (hostKey === undefined) return;
  try {
    window.localStorage.setItem(tabsKey(hostKey), ids.join("\n"));
  } catch {}
}

export function createWorkflowsController(
  host: WorkflowHost,
  analytics?: () => DesktopAnalyticsScope,
  requested?: WorkflowRequest,
  hostKey?: string,
) {
  const { t, errorMessage } = useText();
  const tracked = async <T>(
    action: WorkflowAnalyticsAction,
    call: () => Promise<T>,
    nodeKind?: WorkflowNodeKind,
  ): Promise<T> => {
    const scope = analytics?.();
    const startedAt = performance.now();
    const send = (result: "succeeded" | "failed", error?: unknown) =>
      scope?.track("workflow_action", {
        action,
        ...(nodeKind ? { node_kind: nodeKind } : {}),
        duration_ms: Math.max(0, Math.round(performance.now() - startedAt)),
        result,
        ...(result === "failed" ? { failure_code: webhookFailureCode(error, FAILURE_CODES[action]) } : {}),
      });
    try {
      const value = await call();
      send("succeeded");
      return value;
    } catch (error) {
      send("failed", error);
      throw error;
    }
  };
  const report = (error: unknown) => {
    toast.error(errorMessage(error, t("workflow.page.failed")));
  };
  const reported = <T>(call: Promise<T>) =>
    call.catch((error: unknown) => {
      report(error);
      throw error;
    });

  const hostCache = hostKey === undefined ? undefined : cache.get(hostKey);
  const firstId = untrack(() => requested?.workflowId()) ?? hostCache?.last;
  const visited = firstId === undefined ? undefined : hostCache?.workflows.get(firstId);
  const [stored, setStored] = createSignal<StoredWorkflow | undefined>(visited);
  const [summaries, setSummaries] = createSignal<readonly WorkflowSummary[]>(hostCache?.library ?? []);
  const [places, setPlaces] = createSignal<readonly WorkflowPlace[]>([]);
  const [channels, setChannels] = createSignal<readonly WorkflowChannel[]>([]);
  const [discord, setDiscord] = createSignal<readonly WorkflowDiscordServer[]>([]);
  const [telegram, setTelegram] = createSignal<readonly WorkflowTelegramChat[]>([]);
  const [slack, setSlack] = createSignal<readonly WorkflowSlackWorkspace[]>([]);
  const [email, setEmail] = createSignal<readonly WorkflowEmailMailbox[]>([]);
  const [libraryPictures, setPictures] = createSignal<readonly StoredFileRow[]>([]);
  let picturesWanted = false;
  const [levels, setLevels] = createSignal<AgentAccessLevels | null>(hostCache?.levels ?? null);
  const [preview, setPreview] = createSignal<{ versionId: string; graph: WorkflowGraph }>();
  const [resetKey, setResetKey] = createSignal(0);
  const [tabIds, setTabIds] = createSignal<readonly string[]>(readTabs(hostKey));
  const [folders, setFolders] = createSignal<WorkflowFoldersSnapshot>();
  const [build, setBuild] = createSignal<WorkflowBuild>();
  const [opening, setOpening] = createSignal<string>();
  const [updating, setUpdating] = createSignal(false);
  const [failed, setFailed] = createSignal(false);
  const [deleting, setDeleting] = createSignal<ReadonlySet<string>>(new Set());
  const [none, setNone] = createSignal(false);
  const shownSummaries = createMemo(() => {
    const hidden = deleting();
    return hidden.size === 0 ? summaries() : summaries().filter((summary) => !hidden.has(summary.id));
  });
  const playBuild = (workflowId: string, agentId: string, before: WorkflowGraph | null) =>
    setBuild((last) => ({ key: (last?.key ?? 0) + 1, workflowId, agentId, before }));

  let current = visited?.detail.summary.id ?? "";
  const bases = new Map<string, WorkflowBase>();
  const setBase = (detail: WorkflowDetail) =>
    bases.set(detail.summary.id, {
      revision: detail.revision,
      graph: detail.graph,
      ...(detail.needsNewerApp ? { readOnly: true } : {}),
    });
  if (visited) setBase(visited.detail);
  let limit = RUN_PAGE;
  let disposed = false;
  let pending: { workflowId: string; graph: WorkflowGraph } | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let refreshTimer: ReturnType<typeof setTimeout> | undefined;
  const refreshPending = new Map<string, { workflowId: string | null; agentId: string | undefined }>();
  let edits = 0;
  let writing = 0;
  let previewRequest = 0;
  let opens = 0;

  let writes: Promise<void> = Promise.resolve();
  const queued = <T>(task: () => Promise<T>): Promise<T> => {
    writing += 1;
    const done = writes.then(task);
    writes = done
      .then(() => undefined, report)
      .finally(() => {
        writing -= 1;
        edits += 1;
      });
    return done;
  };
  const write = (task: () => Promise<unknown>) => {
    void queued(task);
  };

  const closePreview = () => {
    previewRequest += 1;
    setPreview(undefined);
  };

  const remember = (value: StoredWorkflow) => {
    if (hostKey === undefined) return;
    let entry = cache.get(hostKey);
    if (!entry) {
      entry = { library: [], workflows: new Map() };
      cache.set(hostKey, entry);
    }
    const workflowId = value.detail.summary.id;
    entry.workflows.delete(workflowId);
    entry.workflows.set(workflowId, value);
    for (const old of entry.workflows.keys()) {
      if (entry.workflows.size <= CACHED_WORKFLOWS) break;
      entry.workflows.delete(old);
    }
  };
  const cached = (workflowId: string) =>
    hostKey === undefined ? undefined : cache.get(hostKey)?.workflows.get(workflowId);
  const putStored = (workflowId: string, change: (value: StoredWorkflow) => StoredWorkflow) => {
    const open = stored();
    const value = open?.detail.summary.id === workflowId ? open : cached(workflowId);
    if (!value) return;
    const next = change(value);
    if (value === open) setStored(next);
    remember(next);
  };
  const putDetail = (workflowId: string, change: (detail: WorkflowDetail) => WorkflowDetail) =>
    putStored(workflowId, (value) => ({ ...value, detail: change(value.detail) }));
  const show = (value: StoredWorkflow) => {
    if (stored()?.detail.summary.id !== value.detail.summary.id) setBase(value.detail);
    setStored(value);
    remember(value);
  };
  const dropPending = (workflowId: string) => {
    if (pending?.workflowId !== workflowId) return;
    pending = undefined;
    clearTimeout(timer);
    timer = undefined;
  };
  const foreign = new Map<string, number>();
  const foreignCount = (workflowId: string) => foreign.get(workflowId) ?? 0;
  const takeForeign = (next: WorkflowDetail) => {
    setBase(next);
    foreign.set(next.summary.id, foreignCount(next.summary.id) + 1);
    dropPending(next.summary.id);
  };
  let saving: { workflowId: string; json: string } | undefined;
  let failedSaves = 0;
  const ownEvents = new Map<string, number>();
  const ownSaveListeners = new Set<OwnSaveListener>();
  const onOwnSave = (listener: OwnSaveListener) => {
    ownSaveListeners.add(listener);
    return () => ownSaveListeners.delete(listener);
  };
  const heldEvents = new Map<string, number>();
  const countOf = (counts: Map<string, number>, workflowId: string) => counts.get(workflowId) ?? 0;
  const addCount = (counts: Map<string, number>, workflowId: string, by: number) => {
    const next = countOf(counts, workflowId) + by;
    if (next > 0) counts.set(workflowId, next);
    else counts.delete(workflowId);
  };
  const canvasShows = (workflowId: string) => !disposed && stored()?.detail.summary.id === workflowId;

  const reset = (next: WorkflowDetail) => {
    if (disposed) return;
    takeForeign(next);
    putDetail(next.summary.id, () => next);
    closePreview();
    setResetKey((key) => key + 1);
  };

  const readGitHubHistory = (workflowId: string) =>
    host.githubSupported()
      ? host.workflows.githubHistory(workflowId).catch(() => EMPTY_GITHUB_HISTORY)
      : Promise.resolve(EMPTY_GITHUB_HISTORY);

  const unavailableGitHub = unavailableGitHubConnectorPort();
  const connector = createGitHubConnector(
    () => (host.githubManageSupported() ? host.githubConnector : unavailableGitHub),
    () => host.hostName(),
  );
  const [githubCatalog, setGitHubCatalog] = createSignal<WorkflowGitHubCatalog>();
  const [githubOptions, setGitHubOptions] = createSignal<ReadonlyMap<string, WorkflowGitHubRepositoryOptions>>(
    new Map(),
  );
  const askedOptions = new Set<string>();
  let catalogRead = 0;
  const readGitHubCatalog = () => {
    if (!host.githubManageSupported()) return;
    const request = ++catalogRead;
    host.workflows.githubCatalog().then(
      (next) => {
        if (!disposed && request === catalogRead) setGitHubCatalog(next);
      },
      () => undefined,
    );
  };
  const refreshGitHub = () => {
    askedOptions.clear();
    setGitHubOptions(new Map());
    readGitHubCatalog();
  };
  let connectionState: string | undefined;
  createEffect(
    () => connector.detail.props.status.state,
    (state) => {
      const before = connectionState;
      connectionState = state;
      if (before !== undefined && state !== before) refreshGitHub();
    },
  );
  let awaitingInstall = false;
  const onFocus = () => {
    if (!awaitingInstall) return;
    awaitingInstall = false;
    refreshGitHub();
  };

  let library: readonly WorkflowSummary[] | undefined;
  const read = async (workflowId: string, agentId?: string, listed?: readonly WorkflowSummary[], ticket?: number) => {
    const superseded = () => workflowId !== current || (ticket !== undefined && ticket !== opens);
    const seen = edits;
    const details = workflowId !== "" && workflowId === current ? readDetail(workflowId) : undefined;
    details?.catch(() => undefined);
    const list = listed ?? (await host.workflows.list());
    if (disposed) return;
    library = list;
    setSummaries(list);
    pruneTabs(list);
    if (hostKey !== undefined) {
      const entry = cache.get(hostKey);
      if (entry) entry.library = list;
      else cache.set(hostKey, { library: list, workflows: new Map() });
    }
    if (current === "" && untrack(none)) {
      const hidden = untrack(deleting);
      const first = list.find((summary) => !hidden.has(summary.id));
      if (first) loadAfterWrites(() => load(first.id));
      return;
    }
    if (superseded() || !list.some((summary) => summary.id === workflowId)) return;
    const [next, page, versions, github] = await (details ?? readDetail(workflowId));
    if (disposed || superseded()) return;
    const open = stored();
    const shown = open?.detail.summary.id === workflowId ? open.detail : undefined;
    const known = shown && bases.get(workflowId);
    const detail = shown && known && next.revision < known.revision ? shown : next;
    const newer = known !== undefined && next.revision > known.revision;
    const idle = seen === edits && writing === 0 && pending === undefined;
    if (hostKey !== undefined) {
      rememberLastWorkflow(hostKey, workflowId);
      const entry = cache.get(hostKey);
      if (entry) entry.last = workflowId;
    }
    const value = {
      detail,
      runs: open && shown ? (sameRunPage(open.runs, page) ? open.runs : page) : page,
      versions,
      github,
    };
    if (newer && idle && agentId !== undefined && shown) {
      if (!isWorkflowBuilderAgentId(agentId)) playBuild(workflowId, agentId, shown.graph);
      show(value);
      reset(next);
      return next;
    }
    if (newer) {
      if (saving?.workflowId === workflowId && saving.json === stableJson(next.graph)) setBase(next);
      else takeForeign(next);
    }
    show(value);
    return next;
  };

  const readDetail = (workflowId: string) =>
    Promise.all([
      host.workflows.get(workflowId),
      host.workflows.runs({ workflowId, limit }),
      host.workflows.versions(workflowId),
      readGitHubHistory(workflowId),
    ]);

  const readOpening = async (workflowId: string, ticket: number, listed?: readonly WorkflowSummary[]) => {
    const shownId = stored()?.detail.summary.id;
    const savedCopyShown = shownId === workflowId;
    setOpening(shownId !== undefined && !savedCopyShown ? workflowId : undefined);
    setUpdating(false);
    const slow = savedCopyShown
      ? setTimeout(() => {
          if (ticket === opens && !disposed) setUpdating(true);
        }, UPDATING_DELAY_MS)
      : undefined;
    try {
      return await read(workflowId, undefined, listed, ticket);
    } finally {
      clearTimeout(slow);
      if (ticket === opens) {
        setOpening(undefined);
        setUpdating(false);
      }
    }
  };

  const load = async (workflowId: string, listed?: readonly WorkflowSummary[]) => {
    if (disposed) return;
    const ticket = ++opens;
    current = workflowId;
    limit = RUN_PAGE;
    setNone(false);
    const known = cached(workflowId);
    if (known) show(known);
    await readOpening(workflowId, ticket, listed);
  };

  const loadAfterWrites = (task: () => Promise<unknown>) => {
    writes.then(task).catch(report);
  };

  const readVersions = (workflowId: string) => {
    host.workflows.versions(workflowId).then(
      (versions) => {
        if (!disposed) putStored(workflowId, (value) => ({ ...value, versions }));
      },
      () => undefined,
    );
  };

  const touchLibrary = (workflowId: string, steps: number) => {
    const updatedAt = new Date().toISOString();
    const touch = (summary: WorkflowSummary): WorkflowSummary =>
      summary.id === workflowId ? { ...summary, updatedAt, steps: Math.max(0, summary.steps + steps) } : summary;
    if (!summaries().some((summary) => summary.id === workflowId)) return touch;
    const list = summaries().map(touch);
    library = list;
    setSummaries(list);
    const entry = hostKey === undefined ? undefined : cache.get(hostKey);
    if (entry) entry.library = list;
    return touch;
  };

  const settleOwnEvent = (workflowId: string, claim: boolean) => {
    if (claim) {
      if (countOf(heldEvents, workflowId) > 0) addCount(heldEvents, workflowId, -1);
      else addCount(ownEvents, workflowId, 1);
    }
    if (countOf(heldEvents, workflowId) === 0) return;
    heldEvents.delete(workflowId);
    refresh(workflowId);
  };

  const saved = (edit: { workflowId: string; graph: WorkflowGraph }, from: WorkflowBase, revision: number) => {
    const { workflowId } = edit;
    const known = bases.get(workflowId) ?? from;
    if (revision <= known.revision) {
      settleOwnEvent(workflowId, true);
      return;
    }
    bases.set(workflowId, { revision, graph: edit.graph });
    for (const listener of ownSaveListeners) listener(workflowId, from.graph, edit.graph);
    const sameTriggers = triggerJson(from.graph) === triggerJson(edit.graph);
    const touch = sameTriggers ? touchLibrary(workflowId, stepCount(edit.graph) - stepCount(from.graph)) : undefined;
    putDetail(workflowId, (detail) => ({
      ...detail,
      revision,
      graph: edit.graph,
      summary: touch ? touch(detail.summary) : detail.summary,
    }));
    settleOwnEvent(workflowId, sameTriggers);
    if (!sameTriggers) return;
    const versions = (stored()?.detail.summary.id === workflowId ? stored() : cached(workflowId))?.versions;
    if (versions && autoVersionDue(versions)) readVersions(workflowId);
  };

  const saveFailed = (edit: { workflowId: string; graph: WorkflowGraph }, error: unknown) => {
    pending ??= edit;
    failedSaves += 1;
    const delay = SAVE_RETRY_DELAYS_MS[failedSaves - 1];
    if (!disposed && delay !== undefined && timer === undefined) timer = setTimeout(flush, delay);
    if (failedSaves === 1) throw error;
  };

  const save = async (
    edit: { workflowId: string; graph: WorkflowGraph },
    queuedOn: { from: WorkflowBase | undefined; seen: number },
  ): Promise<void> => {
    const { workflowId } = edit;
    if (foreignCount(workflowId) !== queuedOn.seen) {
      if (canvasShows(workflowId)) return;
      const now = bases.get(workflowId);
      if (!now || now.readOnly || !queuedOn.from) return;
      const merged = mergeWorkflowGraphs(queuedOn.from.graph, edit.graph, now.graph);
      if (stableJson(merged) === stableJson(now.graph)) return;
      return save({ workflowId, graph: merged }, { from: now, seen: foreignCount(workflowId) });
    }
    const from = bases.get(workflowId);
    if (!from || from.readOnly) return;
    saving = { workflowId, json: stableJson(edit.graph) };
    let result: WorkflowSaveResult;
    try {
      result = await host.workflows.saveGraph({ workflowId, baseRevision: from.revision, graph: edit.graph });
    } catch (error) {
      saving = undefined;
      settleOwnEvent(workflowId, false);
      return saveFailed(edit, error);
    }
    saving = undefined;
    failedSaves = 0;
    if (result.ok) {
      saved(edit, from, result.revision);
      return;
    }
    settleOwnEvent(workflowId, false);
    const known = bases.get(workflowId) ?? from;
    const newer = result.conflict;
    if (newer.revision <= known.revision) return;
    takeForeign(newer);
    putDetail(workflowId, () => newer);
    if (canvasShows(workflowId) || newer.needsNewerApp) return;
    const merged = mergeWorkflowGraphs(from.graph, edit.graph, newer.graph);
    if (stableJson(merged) !== stableJson(newer.graph)) {
      await save({ workflowId, graph: merged }, { from: bases.get(workflowId), seen: foreignCount(workflowId) });
    }
  };

  const flush = () => {
    clearTimeout(timer);
    timer = undefined;
    const edit = pending;
    pending = undefined;
    if (!edit) return;
    const queuedOn = { from: bases.get(edit.workflowId), seen: foreignCount(edit.workflowId) };
    write(() => save(edit, queuedOn));
  };

  const open = (workflowId: string) => {
    flush();
    closePreview();
    loadAfterWrites(() => load(workflowId));
  };

  const keepTabs = (next: readonly string[]) => {
    setTabIds(next);
    rememberTabs(hostKey, next);
  };
  const pruneTabs = (list: readonly WorkflowSummary[]) => {
    const known = new Set(list.map((summary) => summary.id));
    const kept = untrack(tabIds).filter((id) => id === current || known.has(id));
    if (kept.length !== untrack(tabIds).length) keepTabs(kept);
  };
  createEffect(
    () => stored()?.detail.summary.id,
    (workflowId) => {
      if (workflowId === undefined) return;
      const ids = untrack(tabIds);
      if (!ids.includes(workflowId)) keepTabs([...ids, workflowId]);
    },
  );
  const shownTabs = () => {
    const open = stored()?.detail.summary.id;
    const hidden = deleting();
    const known = new Set(summaries().map((summary) => summary.id));
    return tabIds().filter((id) => !hidden.has(id) && (id === open || known.has(id)));
  };
  const closeTabs = (keep: (id: string, index: number) => boolean, fallback: string) => {
    const ids = shownTabs();
    const kept = ids.filter(keep);
    if (kept.length === 0) return;
    keepTabs(kept);
    if (kept.includes(current)) return;
    const index = ids.indexOf(current);
    const next =
      ids.slice(index + 1).find((id) => kept.includes(id)) ?? (kept.includes(fallback) ? fallback : kept.at(-1));
    if (next !== undefined) open(next);
  };
  const tabs: WorkflowCanvasTabs = {
    get ids() {
      return shownTabs();
    },
    onClose: (workflowId) => closeTabs((id) => id !== workflowId, workflowId),
    onCloseOthers: (workflowId) => closeTabs((id) => id === workflowId, workflowId),
    onCloseLeft: (workflowId) => {
      const index = shownTabs().indexOf(workflowId);
      closeTabs((_, at) => at >= index, workflowId);
    },
    onCloseRight: (workflowId) => {
      const index = shownTabs().indexOf(workflowId);
      closeTabs((_, at) => at <= index, workflowId);
    },
    onMove: (workflowId, index) => {
      const ids = shownTabs().filter((id) => id !== workflowId);
      ids.splice(Math.max(0, Math.min(index, ids.length)), 0, workflowId);
      keepTabs(ids);
    },
  };

  let folderRead = 0;
  const readFolders = () => {
    const request = ++folderRead;
    if (!host.foldersSupported()) {
      setFolders(undefined);
      return;
    }
    host.folders().then((next) => {
      if (!disposed && request === folderRead) setFolders(next);
    }, report);
  };
  const folderFailed = (error: unknown) => {
    toast.error(errorMessage(error, t("workflow.canvas.folder.failed")));
    readFolders();
  };
  const folderAction = (action: WorkflowFolderAction) => {
    const before = folders();
    if (!before) return;
    try {
      const workflowIds = new Set(summaries().map((summary) => summary.id));
      setFolders(applyWorkflowFolderAction(before, action, { workflowIds }));
    } catch (error) {
      folderFailed(error);
      return;
    }
    const request = ++folderRead;
    host.folderAction(action).then((next) => {
      if (!disposed && request === folderRead) setFolders(next);
    }, folderFailed);
  };

  const readLevels = () => {
    host.agentLevels().then((next) => {
      if (hostKey !== undefined) {
        const entry = cache.get(hostKey);
        if (entry) entry.levels = next;
        else cache.set(hostKey, { library: [], workflows: new Map(), levels: next });
      }
      if (!disposed) setLevels(next);
    }, report);
  };
  const readPlaces = () => {
    host.places().then((next) => {
      if (!disposed) setPlaces(next);
    }, report);
    host.channels().then((next) => {
      if (!disposed) setChannels(next);
    }, report);
    host.discordServers().then((next) => {
      if (!disposed) setDiscord(next);
    }, report);
    host.telegramChats().then((next) => {
      if (!disposed) setTelegram(next);
    }, report);
    host.slackWorkspaces().then((next) => {
      if (!disposed) setSlack(next);
    }, report);
    host.emailMailboxes().then((next) => {
      if (!disposed) setEmail(next);
    }, report);
    if (picturesWanted) readPictures();
  };
  const readPictures = () => {
    host.pictures().then((next) => {
      if (!disposed) setPictures(next);
    }, report);
  };
  const pictures = () => {
    if (!picturesWanted) {
      picturesWanted = true;
      readPictures();
    }
    return libraryPictures();
  };

  const refreshNow = (workflowId: string | null, agentId?: string) => {
    if (
      workflowId !== null &&
      agentId !== undefined &&
      hostKey !== undefined &&
      workflowId !== current &&
      writing === 0 &&
      pending === undefined &&
      !summaries().some((summary) => summary.id === workflowId) &&
      agentAskedHere(hostKey, agentId)
    ) {
      playBuild(workflowId, agentId, null);
      open(workflowId);
      return;
    }
    read(workflowId ?? current, agentId).catch(report);
    if (workflowId !== null) return;
    readPlaces();
    readLevels();
    readGitHubCatalog();
    readFolders();
  };

  const flushRefresh = () => {
    refreshTimer = undefined;
    if (disposed) return;
    const requests = [...refreshPending.values()];
    refreshPending.clear();
    for (const request of requests) {
      try {
        refreshNow(request.workflowId, request.agentId);
      } catch (error) {
        report(error);
      }
    }
  };

  const refresh = (workflowId: string | null, agentId?: string) => {
    if (workflowId !== null && agentId === undefined) {
      if (countOf(ownEvents, workflowId) > 0) {
        addCount(ownEvents, workflowId, -1);
        return;
      }
      if (saving?.workflowId === workflowId) {
        addCount(heldEvents, workflowId, 1);
        return;
      }
    }
    if (workflowId === null) {
      ownEvents.clear();
      if (pending !== undefined && failedSaves > 0) {
        failedSaves = 0;
        flush();
      }
    }
    refreshPending.set(`${workflowId ?? ""}\u0000${agentId ?? ""}`, { workflowId, agentId });
    refreshTimer ??= setTimeout(flushRefresh, REFRESH_DELAY_MS);
  };

  const [spots, setSpots] = createSignal<Readonly<Record<string, WorkflowSpot>>>({});
  const openWorkflowId = createMemo(() => stored()?.detail.summary.id);
  const spotSeenAt = new Map<string, number>();
  let spotSweep: ReturnType<typeof setInterval> | undefined;
  const sweepSpots = () => {
    const oldest = Date.now() - WORKFLOW_PRESENCE_LIMITS.staleMs;
    const stale = [...spotSeenAt].filter(([, seenAt]) => seenAt < oldest).map(([memberId]) => memberId);
    if (stale.length === 0) return;
    for (const memberId of stale) spotSeenAt.delete(memberId);
    setSpots((current) => Object.fromEntries(Object.entries(current).filter(([memberId]) => spotSeenAt.has(memberId))));
    if (spotSeenAt.size === 0) stopSpotSweep();
  };
  const stopSpotSweep = () => {
    if (spotSweep !== undefined) clearInterval(spotSweep);
    spotSweep = undefined;
  };
  const clearSpots = () => {
    spotSeenAt.clear();
    stopSpotSweep();
    setSpots({});
  };
  let ownSpot: WorkflowSpotInput | null = null;
  let spotSentAt = 0;
  let spotTimer: ReturnType<typeof setTimeout> | undefined;
  let keepAliveTimer: ReturnType<typeof setTimeout> | undefined;
  let spotEntered = false;
  const sendSpot = () => {
    spotTimer = undefined;
    if (!ownSpot || disposed) return;
    spotSentAt = Date.now();
    spotEntered = true;
    host.setSpot(ownSpot);
    if (keepAliveTimer !== undefined) clearTimeout(keepAliveTimer);
    keepAliveTimer = setTimeout(keepSpotAlive, WORKFLOW_PRESENCE_LIMITS.keepAliveMs);
  };
  const keepSpotAlive = () => {
    keepAliveTimer = undefined;
    if (ownSpot) queueSpot(ownSpot);
  };
  const queueSpot = (input: WorkflowSpotInput) => {
    ownSpot = input;
    if (spotTimer !== undefined) return;
    const wait = spotSentAt + WORKFLOW_PRESENCE_LIMITS.sendIntervalMs - Date.now();
    if (wait <= 0) sendSpot();
    else spotTimer = setTimeout(sendSpot, wait);
  };
  const leaveSpot = () => {
    if (spotTimer !== undefined) clearTimeout(spotTimer);
    if (keepAliveTimer !== undefined) clearTimeout(keepAliveTimer);
    spotTimer = undefined;
    keepAliveTimer = undefined;
    ownSpot = null;
    if (!spotEntered) return;
    spotEntered = false;
    host.setSpot({ workflowId: null, at: null, selected: null });
  };
  const reportSpot = (spot: WorkflowOwnSpot) => {
    const workflowId = untrack(openWorkflowId);
    if (!workflowId || !host.presenceSupported() || !untrack(pageVisible)) return;
    queueSpot({ workflowId, at: spot.at, selected: spot.selected });
  };
  const resendSpot = () => {
    if (!ownSpot || !host.presenceSupported()) return;
    spotSentAt = 0;
    queueSpot(ownSpot);
  };
  const receiveSpot = (event: WorkflowSpotEvent) => {
    if (event.workflowId !== untrack(openWorkflowId)) return;
    const spot = event.spot;
    if (spot) {
      spotSeenAt.set(event.memberId, Date.now());
      spotSweep ??= setInterval(sweepSpots, WORKFLOW_PRESENCE_LIMITS.keepAliveMs);
    } else spotSeenAt.delete(event.memberId);
    setSpots((current) => {
      const { [event.memberId]: _left, ...others } = current;
      return spot ? { ...others, [event.memberId]: spot } : others;
    });
  };
  const [pageVisible, setPageVisible] = createSignal(document.visibilityState !== "hidden");
  const onVisibilityChange = () => setPageVisible(document.visibilityState !== "hidden");
  createEffect(
    () => (pageVisible() && host.presenceSupported() ? openWorkflowId() : undefined),
    (workflowId) => {
      clearSpots();
      if (!workflowId) {
        leaveSpot();
        return;
      }
      if (ownSpot?.workflowId !== workflowId) queueSpot({ workflowId, at: null, selected: null });
    },
  );

  onSettled(() => {
    const stop = host.onChanged((workflowId, agentId) => {
      refresh(workflowId, agentId);
      if (workflowId === null) resendSpot();
    });
    const stopFolders = host.onFoldersChanged(readFolders);
    const stopSpots = host.onSpot(receiveSpot);
    window.addEventListener("focus", onFocus);
    window.addEventListener("pagehide", leaveSpot);
    window.addEventListener("pagehide", keepPendingDeletes);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      stop();
      stopFolders();
      stopSpots();
      leaveSpot();
      stopSpotSweep();
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("pagehide", leaveSpot);
      window.removeEventListener("pagehide", keepPendingDeletes);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      if (refreshTimer !== undefined) clearTimeout(refreshTimer);
      flush();
      keepPendingDeletes();
      disposed = true;
    };
  });

  untrack(() => {
    readPlaces();
    readLevels();
    readGitHubCatalog();
    readFolders();
  });
  const openFirst = async () => {
    const ticket = ++opens;
    const asked = untrack(() => requested?.workflowId());
    const remembered = hostKey === undefined ? undefined : readLastWorkflow(hostKey);
    const known = asked ?? (current === "" ? remembered : current);
    if (known !== undefined) {
      if (asked !== undefined) requested?.taken();
      current = known;
      limit = RUN_PAGE;
      const shown = cached(known);
      if (shown && stored()?.detail.summary.id !== known) show(shown);
      if (await readOpening(known, ticket)) return;
    }
    if (disposed || ticket !== opens) return;
    const list = library ?? (await host.workflows.list());
    if (disposed || ticket !== opens) return;
    const wanted = untrack(() => requested?.workflowId());
    if (wanted !== undefined) requested?.taken();
    const found = list.find((summary) => summary.id === wanted) ?? list[0];
    if (found) {
      await load(found.id, list);
      return;
    }
    showNone();
  };
  void Promise.resolve()
    .then(openFirst)
    .catch((error: unknown) => {
      report(error);
      setFailed(true);
    });
  createEffect(
    () => requested?.workflowId(),
    (workflowId) => {
      if (workflowId === undefined || (current === "" && !untrack(none))) return;
      requested?.taken();
      if (workflowId === current) return;
      flush();
      closePreview();
      loadAfterWrites(async () => {
        const before = opens;
        const list = await host.workflows.list();
        if (opens === before && list.some((summary) => summary.id === workflowId)) await load(workflowId, list);
      });
    },
  );

  const lock = createMemo((): AppTextKey | undefined => {
    const detail = stored()?.detail;
    if (!detail) return undefined;
    if (detail.needsNewerApp) return "workflow.page.needsNewerApp";
    const known = levels();
    return known && graphAgentIds(detail.graph).some((agentId) => known[agentId] !== "manage")
      ? "workflow.page.manageOnly"
      : undefined;
  });
  const lockToken = createMemo(() => {
    const reason = lock();
    return reason && `${current}\u0000${reason}`;
  });
  createEffect(lockToken, (token) => {
    const reason = untrack(lock);
    if (token && reason) toast.info(t(reason));
  });

  const start = (
    action: WorkflowAnalyticsAction,
    call: (workflowId: string) => Promise<unknown>,
    nodeKind?: WorkflowNodeKind,
  ) => {
    flush();
    const workflowId = current;
    write(() => tracked(action, () => call(workflowId), nodeKind));
  };

  const github: WorkflowGitHubCanvas = {
    catalog: githubCatalog,
    history: () => stored()?.github ?? EMPTY_GITHUB_HISTORY,
    run: (runId) => {
      const entry = stored()?.runs.runs.find((candidate) => candidate.run.id === runId);
      return entry && { number: entry.run.number, status: entry.run.status };
    },
    options: (repository) => {
      const key = repository.toLowerCase();
      const known = githubOptions().get(key);
      if (known || askedOptions.has(key) || !host.githubManageSupported()) return known;
      askedOptions.add(key);
      host.workflows.githubOptions({ repository }).then(
        (next) => {
          if (!disposed && askedOptions.has(key)) setGitHubOptions((map) => new Map(map).set(key, next));
        },
        (error: unknown) => {
          if (!disposed && askedOptions.has(key)) setGitHubOptions((map) => new Map(map).set(key, NO_OPTIONS));
          report(error);
        },
      );
      return undefined;
    },
    connection: () => connector.detail.props,
    openGitHub: () => {
      awaitingInstall = true;
      connector.detail.props.onOpenInstall();
    },
    opening: connector.busy,
    openItem: (item) => {
      host.openUrl(githubItemUrl(item)).catch(report);
    },
    runLastEvent: (nodeId) => {
      start("run", (workflowId) =>
        host.workflows.githubRunLastEvent({ workflowId, nodeId, requestId: crypto.randomUUID() }),
      );
    },
  };

  const showDeleting = (workflowId: string, hidden: boolean) =>
    setDeleting((ids) => {
      const next = new Set(ids);
      if (hidden) next.add(workflowId);
      else next.delete(workflowId);
      return next;
    });
  const dropSummary = (workflowId: string) => {
    const list = summaries().filter((summary) => summary.id !== workflowId);
    library = list;
    setSummaries(list);
    pruneTabs(list);
    const entry = hostKey === undefined ? undefined : cache.get(hostKey);
    if (!entry) return;
    entry.library = list;
    entry.workflows.delete(workflowId);
  };
  const leaveShown = (workflowId: string) => {
    opens += 1;
    current = workflowId;
    closePreview();
    setStored(undefined);
  };
  const showNone = () => {
    leaveShown("");
    setNone(true);
  };
  const workflowAfter = (workflowId: string) => {
    const listed = untrack(shownSummaries);
    const rest = listed.filter((summary) => summary.id !== workflowId);
    const ids = untrack(shownTabs);
    const at = ids.indexOf(workflowId);
    const neighbor = [...ids.slice(at + 1), ...ids.slice(0, Math.max(at, 0)).reverse()].find((id) =>
      rest.some((summary) => summary.id === id),
    );
    const index = listed.findIndex((summary) => summary.id === workflowId);
    return neighbor ?? rest[Math.min(Math.max(index, 0), rest.length - 1)]?.id;
  };
  const commitDelete = (workflowId: string) => {
    queued(() => tracked("delete", () => host.workflows.delete(workflowId))).then(
      () => {
        dropSummary(workflowId);
        showDeleting(workflowId, false);
      },
      () => {
        showDeleting(workflowId, false);
        if (!disposed && untrack(none)) open(workflowId);
      },
    );
  };
  let keepDeletes: (() => void)[] = [];
  const keepPendingDeletes = () => {
    const keeps = keepDeletes;
    keepDeletes = [];
    for (const keep of keeps) keep();
  };
  const removeWorkflow = (workflowId: string) => {
    if (untrack(deleting).has(workflowId)) return;
    flush();
    keepPendingDeletes();
    const shown = stored()?.detail.summary;
    const title =
      (shown?.id === workflowId ? shown.title : undefined) ??
      untrack(summaries).find((summary) => summary.id === workflowId)?.title ??
      "";
    const next = workflowAfter(workflowId);
    const wasOpen = workflowId === current;
    showDeleting(workflowId, true);
    if (wasOpen) {
      if (next === undefined) showNone();
      else {
        if (!cached(next)) leaveShown(next);
        open(next);
      }
    }
    const keep = showWorkflowDeleteToast(title, {
      onUndo: () => {
        keepDeletes = keepDeletes.filter((entry) => entry !== keep);
        showDeleting(workflowId, false);
        if (disposed) return;
        if (current === "" || (wasOpen && current === next)) open(workflowId);
        else if (!untrack(tabIds).includes(workflowId)) keepTabs([...untrack(tabIds), workflowId]);
      },
      onKeep: () => {
        keepDeletes = keepDeletes.filter((entry) => entry !== keep);
        commitDelete(workflowId);
      },
    });
    keepDeletes.push(keep);
  };

  const props: WorkflowsControllerProps = {
    get resetKey() {
      return resetKey();
    },
    get build() {
      return build();
    },
    get runs() {
      return stored()?.runs ?? EMPTY_WORKFLOW_RUN_VIEW;
    },
    get versions() {
      return stored()?.versions ?? [];
    },
    get versionPreview() {
      return preview();
    },
    get library() {
      return shownSummaries();
    },
    tabs,
    onSpot: reportSpot,
    get folders() {
      return folders();
    },
    onFolderAction: folderAction,
    get opening() {
      return opening() !== undefined;
    },
    get updating() {
      return updating();
    },
    onGraphChange: (graph) => {
      edits += 1;
      if (pending !== undefined && pending.workflowId !== current) flush();
      failedSaves = 0;
      pending = { workflowId: current, graph };
      clearTimeout(timer);
      timer = setTimeout(flush, SAVE_DELAY_MS);
    },
    onRun: (input) => {
      start("run", (workflowId) =>
        host.workflows.startRun({
          workflowId,
          requestId: crypto.randomUUID(),
          ...(input.fromNodeId === undefined ? {} : { fromNodeId: input.fromNodeId }),
        }),
      );
    },
    onRunStep: (nodeId, takes = 1) => {
      const kind = stored()?.detail.graph.nodes.find((node) => node.id === nodeId)?.kind;
      start(
        "run_step",
        async (workflowId) => {
          for (let take = 0; take < takes; take += 1)
            await host.workflows.runStep({ workflowId, nodeId, requestId: crypto.randomUUID() });
        },
        kind,
      );
    },
    onStopStep: (stepId) => {
      tracked("stop_step", () => host.workflows.stopStep(stepId)).catch(report);
    },
    onStopRun: (runId) => {
      tracked("stop_run", () => host.workflows.stopRun(runId)).catch(report);
    },
    onRetry: (stepId) => {
      start("retry_step", () => host.workflows.retryStep({ stepId, requestId: crypto.randomUUID() }));
    },
    onDecide: (stepId, approved) =>
      reported(tracked(approved ? "approve" : "reject", () => host.workflows.decide({ stepId, approved }))),
    onRotateWebhookSecret: (nodeId) => {
      flush();
      const workflowId = current;
      return queued(() =>
        tracked("rotate_webhook_secret", () => host.workflows.rotateWebhookSecret({ workflowId, nodeId })),
      );
    },
    onLoadOlderRuns: () => {
      limit += RUN_PAGE;
      read(current).catch(report);
    },
    onRestoreVersion: (versionId) => {
      flush();
      const workflowId = current;
      write(async () => {
        reset(await tracked("restore_version", () => host.workflows.restoreVersion({ workflowId, versionId })));
      });
    },
    onPreviewVersion: (versionId) => {
      closePreview();
      if (versionId === null) return;
      const request = previewRequest;
      const workflowId = current;
      host.workflows.versionGraph({ workflowId, versionId }).then((graph) => {
        if (!disposed && request === previewRequest && workflowId === current) setPreview({ versionId, graph });
      }, report);
    },
    onSelect: (workflowId) => {
      open(workflowId);
    },
    onCreate: (input) => {
      flush();
      return queued(() => tracked("create", () => host.workflows.create(input))).then(
        async (created) => {
          await load(created.summary.id).catch(report);
          return true;
        },
        () => false,
      );
    },
    onRename: (workflowId, title) => {
      tracked("rename", () => host.workflows.rename({ workflowId, title })).catch(report);
    },
    get onSetPaused() {
      if (!host.pauseSupported()) return undefined;
      return (workflowId: string, paused: boolean) =>
        host.workflows.setPaused({ workflowId, paused }).then(
          () => true,
          (error: unknown) => {
            report(error);
            return false;
          },
        );
    },
    get onSetConcurrency() {
      if (!host.concurrencySupported()) return undefined;
      return (workflowId: string, concurrency: WorkflowConcurrency) =>
        host.workflows
          .setConcurrency({
            workflowId,
            mode: concurrency.mode,
            ...(concurrency.limit === undefined ? {} : { limit: concurrency.limit }),
          })
          .then(
            (summary) => {
              putDetail(workflowId, (detail) => ({ ...detail, summary }));
              return true;
            },
            (error: unknown) => {
              report(error);
              return false;
            },
          );
    },
    get onStopAllRuns() {
      if (!host.concurrencySupported()) return undefined;
      return (workflowId: string) =>
        host.workflows.stopAllRuns(workflowId).catch((error: unknown) => {
          report(error);
          return undefined;
        });
    },
    get onRunQueued() {
      if (!host.concurrencySupported()) return undefined;
      return (workflowId: string, queueId: string) =>
        host.workflows.runQueued({ workflowId, queueId }).catch((error: unknown) => {
          report(error);
          return undefined;
        });
    },
    get onRemoveQueued() {
      if (!host.concurrencySupported()) return undefined;
      return (workflowId: string, queueId: string) =>
        host.workflows.removeQueued({ workflowId, queueId }).catch((error: unknown) => {
          report(error);
          return undefined;
        });
    },
    get onClearQueue() {
      if (!host.concurrencySupported()) return undefined;
      return (workflowId: string) =>
        host.workflows.clearQueue(workflowId).catch((error: unknown) => {
          report(error);
          return undefined;
        });
    },
    get onQueryQueue() {
      if (!host.concurrencySupported()) return undefined;
      return (input: { workflowId: string; limit: number; offset?: number; query?: string }) =>
        host.workflows.queue(input);
    },
    get onExport() {
      if (!host.portableSupported()) return undefined;
      return (workflowId: string) => {
        flush();
        return queued(() => host.workflows.exportFile(workflowId));
      };
    },
    onDelete: removeWorkflow,
  };

  const uploadPicture = (file: File) =>
    reported(host.uploadPicture(file)).then((row) => {
      setPictures((list) => [row, ...list.filter((candidate) => candidate.id !== row.id)]);
      return row;
    });

  const hostDownload = host.downloadMedia;
  const downloadMedia = hostDownload ? (attachmentId: string) => reported(hostDownload(attachmentId)) : undefined;

  return {
    detail: () => stored()?.detail,
    none,
    failed,
    places,
    channels,
    discord,
    telegram,
    slack,
    email,
    pictures,
    uploadPicture,
    downloadMedia,
    readOnly: () => lock() !== undefined,
    onOwnSave,
    spots,
    github,
    props,
  };
}

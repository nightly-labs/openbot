import {
  decodeWorkflowSummary,
  isOpenBotCreditBalance,
  isWorkflowBuilderSession,
  isWorkflowDetail,
  isWorkflowFields,
  isWorkflowFileHostExport,
  isWorkflowGitHubCatalog,
  isWorkflowGitHubHistory,
  isWorkflowGitHubRepositoryOptions,
  isWorkflowGraph,
  isWorkflowMediaAccountCredits,
  isWorkflowMediaCatalogModel,
  isWorkflowMediaCreditBalance,
  isWorkflowMediaPrice,
  isWorkflowMediaServiceAccount,
  isWorkflowMediaUnavailableModel,
  isWorkflowQueueClearResult,
  isWorkflowQueuePage,
  isWorkflowRunDetail,
  isWorkflowRunPage,
  isWorkflowSaveResult,
  isWorkflowStep,
  isWorkflowStepSource,
  isWorkflowStopAllRunsResult,
  isWorkflowSummary,
  isWorkflowVersion,
  isWorkflowWebhookSecret,
  WORKFLOW_GITHUB_DELIVERY_OUTCOMES,
  WORKFLOW_GITHUB_EVENTS,
  WORKFLOW_GITHUB_SKIP_REASONS,
  WORKFLOW_MEDIA_CATALOG_MAX,
  WORKFLOW_MEDIA_SERVICE_ACCOUNT_MAX,
  WORKFLOW_RUN_SOURCES,
  WORKFLOW_RUN_STATUSES,
  WORKFLOW_STEP_STATUSES,
  WORKFLOW_TRIGGER_TYPES,
  WORKFLOW_VERSION_KINDS,
  type WorkflowCatalogProvider,
  type WorkflowMediaAccountCredits,
  type WorkflowMediaCatalog,
  type WorkflowMediaCreditBalance,
  type WorkflowMediaCredits,
  type WorkflowMediaPrice,
  type WorkflowMediaProviders,
  type WorkflowMediaServiceAccount,
  type WorkflowMediaUnavailableModel,
  type WorkflowStepSettings,
  workflowFormatIsNewer,
  workflowGraphPlaceholders,
} from "@openbot/contracts/ipc";
import { guardedDecoder, guardedListDecoder } from "@openbot/contracts/ipc-decoding";
import { type DynamicRecord, isDynamicRecord, isOneOf, isString } from "@openbot/contracts/runtime-values";

type Json = DynamicRecord;

function withKnown(record: Json, key: string, choices: readonly string[], fallback: string): Json {
  return isUnknownName(choices, record[key]) ? { ...record, [key]: fallback } : record;
}

function isUnknownName(choices: readonly string[], value: unknown): boolean {
  return isString(value) && !isOneOf(choices, value);
}

const onRecord =
  (map: (record: Json) => Json) =>
  (value: unknown): unknown =>
    isDynamicRecord(value) ? map(value) : value;

function mapList(record: Json, key: string, map: (item: unknown) => unknown): Json {
  const items = record[key];
  return Array.isArray(items) ? { ...record, [key]: items.map(map) } : record;
}

const runStatus = (record: Json) => withKnown(record, "status", WORKFLOW_RUN_STATUSES, "stopped");

const summary = onRecord((record) =>
  isDynamicRecord(record.lastRun) ? { ...record, lastRun: runStatus(record.lastRun) } : record,
);

const run = onRecord((record) => runStatus(withKnown(record, "source", WORKFLOW_RUN_SOURCES, "manual")));

const step = onRecord((record) => withKnown(record, "status", WORKFLOW_STEP_STATUSES, "stopped"));

const runDetail = onRecord((record) => mapList({ ...record, run: run(record.run) }, "steps", step));

const version = onRecord((record) => withKnown(record, "kind", WORKFLOW_VERSION_KINDS, "auto"));

const trigger = onRecord((record) => withKnown(record, "type", WORKFLOW_TRIGGER_TYPES, "manual"));

const detail = onRecord((record) => {
  const base = mapList({ ...record, summary: summary(record.summary) }, "triggers", trigger);
  const graph = base.graph;
  if (!isDynamicRecord(graph) || !Array.isArray(graph.nodes) || !Array.isArray(graph.edges)) return base;
  const { nodes, edges, placeholders, newerSettings } = workflowGraphPlaceholders({
    ...graph,
    nodes: graph.nodes,
    edges: graph.edges,
  });
  const newer = workflowFormatIsNewer(record.format) || newerSettings || placeholders > 0;
  return { ...base, graph: { ...graph, nodes, edges }, ...(newer ? { needsNewerApp: true } : {}) };
});

const saveResult = onRecord((record) =>
  record.ok === false ? { ...record, conflict: detail(record.conflict) } : record,
);

const queuedEvent = onRecord((record) => withKnown(record, "source", WORKFLOW_RUN_SOURCES, "manual"));

const runPage = onRecord((record) =>
  mapList(mapList(mapList(record, "runs", runDetail), "soloSteps", step), "queued", queuedEvent),
);

const queuePage = onRecord((record) => mapList(record, "items", queuedEvent));

function mapped<T>(map: (value: unknown) => unknown, decode: (value: unknown) => T) {
  return (value: unknown): T => decode(map(value));
}

export const decodeRemoteWorkflowSummary = decodeWorkflowSummary;
export const decodeRemoteWorkflowBuilderSession = guardedDecoder(
  isWorkflowBuilderSession,
  "remote workflow builder session",
);
export const decodeRemoteWorkflowDetail = mapped(detail, guardedDecoder(isWorkflowDetail, "remote workflow"));
export const decodeRemoteWorkflowFileExport = guardedDecoder(isWorkflowFileHostExport, "remote workflow file");
export function decodeRemoteWorkflowVersionGraph(value: unknown) {
  if (!isDynamicRecord(value)) throw new Error("Invalid remote workflow version.");
  const mappedDetail = detail({ graph: value.graph });
  if (!isDynamicRecord(mappedDetail)) throw new Error("Invalid remote workflow version.");
  return decodeVersionGraph(mappedDetail.graph);
}
export const decodeRemoteWorkflowSaveResult = mapped(
  saveResult,
  guardedDecoder(isWorkflowSaveResult, "remote workflow save result"),
);
export const decodeRemoteWorkflowRunDetail = mapped(
  runDetail,
  guardedDecoder(isWorkflowRunDetail, "remote workflow run"),
);
export const decodeRemoteWorkflowRunPage = mapped(runPage, guardedDecoder(isWorkflowRunPage, "remote workflow runs"));
export const decodeRemoteWorkflowQueuePage = mapped(
  queuePage,
  guardedDecoder(isWorkflowQueuePage, "remote workflow queue"),
);
export function decodeRemoteWorkflowQueueRemoved(value: unknown): boolean {
  if (!isDynamicRecord(value) || typeof value.removed !== "boolean")
    throw new Error("Invalid remote workflow queue removal.");
  return value.removed;
}
export const decodeRemoteWorkflowQueueCleared = guardedDecoder(
  isWorkflowQueueClearResult,
  "remote workflow queue clear",
);
export const decodeRemoteWorkflowStoppedAll = guardedDecoder(
  isWorkflowStopAllRunsResult,
  "remote workflow stop all runs",
);
export const decodeRemoteWorkflowStep = mapped(step, guardedDecoder(isWorkflowStep, "remote workflow step"));
export function decodeRemoteWorkflowStepSettings(value: unknown): WorkflowStepSettings {
  if (
    !isDynamicRecord(value) ||
    !(value.settings === null || isWorkflowFields(value.settings)) ||
    !(value.sources === null || Array.isArray(value.sources))
  )
    throw new Error("Invalid remote workflow step settings.");
  return {
    settings: value.settings,
    sources:
      value.sources === null
        ? null
        : value.sources
            .filter(isWorkflowStepSource)
            .map(({ from, type, stepId, attachmentId }) => ({ from, type, stepId, attachmentId })),
  };
}
export const decodeRemoteWorkflowSecret = guardedDecoder(isWorkflowWebhookSecret, "remote workflow webhook secret");
const decodeVersionGraph = guardedDecoder(isWorkflowGraph, "remote workflow version");
const decodeWorkflowSummaries = guardedListDecoder(isWorkflowSummary, "remote workflow list");
const decodeWorkflowVersions = guardedListDecoder(isWorkflowVersion, "remote workflow versions");

export function decodeRemoteWorkflowPicture(value: unknown): string {
  if (!isDynamicRecord(value) || typeof value.fileId !== "string" || !value.fileId)
    throw new Error("Invalid remote workflow picture.");
  return value.fileId;
}

export function decodeRemoteWorkflowMediaProviders(value: unknown): { sunra: boolean } {
  if (!isDynamicRecord(value) || typeof value.sunra !== "boolean")
    throw new Error("Invalid remote workflow providers.");
  return { sunra: value.sunra };
}

export function decodeRemoteHiggsfieldProviders(value: unknown): { higgsfield: boolean } {
  if (!isDynamicRecord(value) || typeof value.higgsfield !== "boolean")
    throw new Error("Invalid remote workflow providers.");
  return { higgsfield: value.higgsfield };
}

function remoteCreditBalance(
  value: unknown,
  isBalance: (entry: unknown) => entry is WorkflowMediaCreditBalance = isWorkflowMediaCreditBalance,
): WorkflowMediaCreditBalance | null {
  if (value === null) return null;
  if (!isBalance(value)) throw new Error("Invalid remote workflow credits.");
  return { available: value.available, quota: value.quota };
}

export function decodeRemoteWorkflowMediaCredits(value: unknown): { sunra: WorkflowMediaCreditBalance | null } {
  if (!isDynamicRecord(value)) throw new Error("Invalid remote workflow credits.");
  return { sunra: remoteCreditBalance(value.sunra) };
}

export function decodeRemoteHiggsfieldCredits(value: unknown): { higgsfield: WorkflowMediaCreditBalance | null } {
  if (!isDynamicRecord(value)) throw new Error("Invalid remote workflow credits.");
  return { higgsfield: remoteCreditBalance(value.higgsfield) };
}

export function decodeRemoteCreditMediaCredits(value: unknown): { openbot: WorkflowMediaCreditBalance | null } {
  if (!isDynamicRecord(value)) throw new Error("Invalid remote workflow credits.");
  return { openbot: remoteCreditBalance(value.openbot, isOpenBotCreditBalance) };
}

function remoteAccountList<T>(value: unknown, item: (entry: unknown) => entry is T): T[] {
  if (
    !isDynamicRecord(value) ||
    !Array.isArray(value.accounts) ||
    value.accounts.length > WORKFLOW_MEDIA_SERVICE_ACCOUNT_MAX
  )
    throw new Error("Invalid remote workflow accounts.");
  return value.accounts.filter(item);
}

export function decodeRemoteMediaServiceAccounts(value: unknown): WorkflowMediaServiceAccount[] {
  return remoteAccountList(value, isWorkflowMediaServiceAccount).map(({ provider, id, name }) => ({
    provider,
    id,
    name,
  }));
}

export function decodeRemoteMediaServiceCredits(value: unknown): WorkflowMediaAccountCredits[] {
  return remoteAccountList(value, isWorkflowMediaAccountCredits).map(({ provider, id, name, credits }) => ({
    provider,
    id,
    name,
    credits: credits && { available: credits.available, quota: credits.quota },
  }));
}

export function workflowMediaProvidersOf(accounts: readonly WorkflowMediaServiceAccount[]): WorkflowMediaProviders {
  return {
    sunra: accounts.some((account) => account.provider === "sunra"),
    higgsfield: accounts.some((account) => account.provider === "higgsfield"),
    accounts,
  };
}

export function workflowMediaCreditsOf(accounts: readonly WorkflowMediaAccountCredits[]): WorkflowMediaCredits {
  const first = (provider: WorkflowCatalogProvider) =>
    accounts.find((account) => account.provider === provider)?.credits ?? null;
  return { sunra: first("sunra"), higgsfield: first("higgsfield"), accounts };
}

export function decodeRemoteWorkflowMediaCatalog(value: unknown): WorkflowMediaCatalog {
  if (!isDynamicRecord(value) || !Array.isArray(value.models) || value.models.length > WORKFLOW_MEDIA_CATALOG_MAX)
    throw new Error("Invalid remote workflow catalog.");
  return {
    models: value.models.filter(isWorkflowMediaCatalogModel).map((model) => ({
      id: model.id,
      provider: model.provider,
      providerModel: model.providerModel,
      name: model.name,
      maker: model.maker,
      kinds: [...model.kinds],
      aspects: [...model.aspects],
      durations: [...model.durations],
      resolutions: [...model.resolutions],
      transparent: model.transparent,
      ...(model.options?.length
        ? {
            options: model.options.map((option) => ({
              name: option.name,
              kind: option.kind,
              values: [...option.values],
              default: option.default,
            })),
          }
        : {}),
      ...(model.inputs ? { inputs: [...model.inputs] } : {}),
      ...(model.modes?.length
        ? { modes: model.modes.map((mode) => ({ value: mode.value, inputs: [...mode.inputs] })) }
        : {}),
    })),
  };
}

export function decodeRemoteWorkflowMediaUnavailable(value: unknown): WorkflowMediaUnavailableModel[] {
  if (!isDynamicRecord(value) || !Array.isArray(value.models) || value.models.length > WORKFLOW_MEDIA_CATALOG_MAX)
    throw new Error("Invalid remote workflow catalog.");
  return value.models
    .filter(isWorkflowMediaUnavailableModel)
    .map((model) => ({ id: model.id, name: model.name, kinds: [...model.kinds] }));
}

export function decodeRemoteWorkflowMediaPrice(value: unknown): WorkflowMediaPrice {
  if (!isWorkflowMediaPrice(value)) throw new Error("Invalid remote workflow price.");
  return { credits: value.credits };
}

export function decodeRemoteWorkflowList(value: unknown) {
  if (!isDynamicRecord(value) || !Array.isArray(value.workflows)) throw new Error("Invalid remote workflow list.");
  return decodeWorkflowSummaries(value.workflows.map(summary));
}

export function decodeRemoteWorkflowVersions(value: unknown) {
  if (!isDynamicRecord(value) || !Array.isArray(value.versions)) throw new Error("Invalid remote workflow versions.");
  return decodeWorkflowVersions(value.versions.map(version));
}

const githubDelivery = (value: unknown): unknown[] => {
  if (!isDynamicRecord(value)) return [value];
  if (isUnknownName(WORKFLOW_GITHUB_EVENTS, value.event)) return [];
  const outcome = withKnown(value, "outcome", WORKFLOW_GITHUB_DELIVERY_OUTCOMES, "skipped");
  return [isUnknownName(WORKFLOW_GITHUB_SKIP_REASONS, outcome.reason) ? { ...outcome, reason: null } : outcome];
};

const githubHistory = onRecord((record) =>
  Array.isArray(record.deliveries) ? { ...record, deliveries: record.deliveries.flatMap(githubDelivery) } : record,
);

export const decodeRemoteWorkflowGitHubHistory = mapped(
  githubHistory,
  guardedDecoder(isWorkflowGitHubHistory, "remote workflow GitHub history"),
);
export const decodeRemoteWorkflowGitHubCatalog = guardedDecoder(
  isWorkflowGitHubCatalog,
  "remote workflow GitHub catalog",
);
export const decodeRemoteWorkflowGitHubOptions = guardedDecoder(
  isWorkflowGitHubRepositoryOptions,
  "remote workflow GitHub options",
);

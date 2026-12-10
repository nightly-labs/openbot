import type {
  AgentBackupModelChoice,
  AgentBackupModels,
  AgentModelChoice,
  AgentModelOption,
  AgentProviderState,
  AgentProviderStatus,
  AgentReasoningEffort,
  AgentSummary,
  CustomProviderHarness,
  ProviderAccountStatus,
  UpdateAgentInput,
} from "@openbot/contracts/ipc";
import {
  AGENT_PROVIDERS,
  composedCustomModelId,
  DEFAULT_PROVIDER_ACCOUNT_ID,
  defaultProviderModel,
  sameAgentModelChoice,
} from "@openbot/contracts/ipc";
import { CLAUDE_API_KEY_ACCOUNT_ID } from "@openbot/contracts/team-protocol/claude-api-key-v1";
import { matchingSourceKeys, sourceText } from "@openbot/i18n/source";
import type { AgentProvider } from "../agent-client";
import { isEncodedModelOf } from "../encoded-model-id";
import { shortenDiagnostic } from "../stderr-diagnostics";
import { AgentSettingsRefused } from "./agent-settings-refused";
import { providerLabel } from "./thread-items";

export interface ModelRequest {
  provider?: AgentProvider | undefined;
  model?: string | undefined;
  reasoningEffort?: AgentReasoningEffort | undefined;
}

function providerDefault(provider: AgentProvider, models: AgentModelOption[]): AgentModelOption | null {
  return (
    models.find((model) => model.provider === provider && model.id === defaultProviderModel(provider)) ??
    models.find((model) => model.provider === provider) ??
    null
  );
}

export type ProviderAccountRows = (provider: AgentProvider) => ProviderAccountStatus[] | undefined;

interface ProviderModels {
  provider: AgentProvider;
  defaultModel: string;
  models: ToolModel[];
  omittedModels?: number;
  turnedOffModels?: TurnedOffModels;
  accounts?: (Pick<ProviderAccountStatus, "id" | "label" | "state"> & { models?: ToolModel[] })[];
  noMatchReason?: string;
}

type ToolModel = Pick<AgentModelOption, "id" | "name"> &
  Partial<Pick<AgentModelOption, "defaultReasoningEffort" | "supportedReasoningEfforts">>;

function toolModel(model: AgentModelOption): ToolModel {
  return {
    id: model.id,
    name: model.name,
    ...(model.reasoningEffortConfigurable === false
      ? {}
      : {
          defaultReasoningEffort: model.defaultReasoningEffort,
          supportedReasoningEfforts: model.supportedReasoningEfforts,
        }),
  };
}

export type ProviderStatusRow = Pick<AgentProviderStatus, "id" | "off" | "state" | "message" | "lastError">;

export function providerCanRun(provider: AgentProvider, statuses: readonly ProviderStatusRow[]): boolean {
  const row = statuses.find((candidate) => candidate.id === provider);
  if (!row || provider === "acp") return true;
  return !row.off && (row.state === "available" || row.state === "checking" || row.state === "not-started");
}

export function requireRunnableProvider(
  model: Pick<AgentModelOption, "provider" | "id">,
  statuses: readonly ProviderStatusRow[],
): void {
  if (providerCanRun(model.provider, statuses)) return;
  throw new AgentSettingsRefused(
    providerNotReadyText(
      model.id,
      providerLabel(model.provider),
      statuses.find((row) => row.id === model.provider),
    ),
  );
}

export function providerNotReadyText(model: string, provider: string, row: ProviderStatusRow | undefined): string {
  if (row?.off) return sourceText("error.agent.modelProviderNotConnected", { model, provider });
  if (row?.state === "error" && row.message) return providerFailedText(model, provider, row.message);
  switch (row?.state) {
    case "sign-in-required":
      return sourceText("error.agent.modelProviderSignInRequired", { model, provider });
    case "not-installed":
      return sourceText("error.agent.modelProviderNotInstalled", { model, provider });
    case "outdated":
      return sourceText("error.agent.modelProviderOutdated", { model, provider });
    default:
      return sourceText("error.agent.modelProviderNotConnected", { model, provider });
  }
}

function providerFailedText(model: string, provider: string, message: string): string {
  const detail = shortenDiagnostic(message);
  return matchingSourceKeys(message).length > 0
    ? sourceText("error.agent.modelProviderFailed", { model, provider, detail })
    : sourceText("error.agent.modelProviderFailedCheck", { model, provider, detail });
}

function providerWithoutModelsText(provider: AgentProvider, statuses: readonly ProviderStatusRow[]): string {
  const name = providerLabel(provider);
  const row = statuses.find((candidate) => candidate.id === provider);
  if (row && !providerCanRun(provider, statuses)) {
    if (row.off) return sourceText("error.agent.providerOff", { provider: name, settings: FIX_IN });
    const message = row.message?.trim();
    if (message)
      return sourceText("error.agent.providerNotReady", {
        provider: name,
        reason: asSentence(shortenDiagnostic(message)),
        settings: FIX_IN,
      });
  }
  return sourceText("error.agent.providerNotListed", { provider: name });
}

function asSentence(text: string): string {
  return /[.!?]$/u.test(text) ? text : `${text}.`;
}

export function requireRunnableChange(
  target: Pick<AgentSummary, "provider" | "model">,
  runtime: Pick<UpdateAgentInput, "provider" | "model">,
  statuses: readonly ProviderStatusRow[],
): void {
  const { provider, model } = runtime;
  if (provider === undefined || model === undefined) return;
  if (provider === target.provider && model === target.model) return;
  requireRunnableProvider({ provider, id: model }, statuses);
}

const NEEDS_USER_STATES: ReadonlySet<AgentProviderState> = new Set(["sign-in-required", "outdated", "error"]);
const FIX_IN = "Server settings > Providers";

function emptyCatalogMessage(provider: AgentProvider): string {
  if (provider === "muse")
    return "Muse is signed in, but Muse sent no models for this account. Muse may not be available in the country where this agent runs, or this account may have no access to Muse models. The provider settings cannot fix this. Choose a model from another provider.";
  return `${providerLabel(provider)} is ready, but it lists no models now. Choose a model from another provider.`;
}

const SHORT_LIST_LENGTH = 8;
const QUERY_RESULT_LIMIT = 20;
const OPENROUTER_NO_MATCH_REASON =
  "OpenRouter lists only the models that the privacy, provider and guardrail settings of the key's account on openrouter.ai allow. The user changes them on openrouter.ai.";

export interface ListModelsRequest {
  provider?: AgentProvider | undefined;
  query?: string | undefined;
  inUse?: readonly Pick<AgentModelChoice, "provider" | "model">[];
  customEndpoints?: readonly ListedCustomEndpoint[];
  hiddenModels?: (provider: AgentProvider) => ReadonlySet<string> | undefined;
}

interface TurnedOffModels {
  models: string[];
  omittedModels?: number;
  reason: string;
}

function turnedOffModels(provider: AgentProvider, off: readonly AgentModelOption[]): TurnedOffModels {
  const listed = off.slice(0, SHORT_LIST_LENGTH).map((model) => model.id);
  return {
    models: listed,
    ...(off.length > listed.length ? { omittedModels: off.length - listed.length } : {}),
    reason: `These models are turned off, so the model picker does not show them. An admin turns them on in ${FIX_IN} > ${providerLabel(provider)} > Models.`,
  };
}

export interface ListedCustomEndpoint {
  id: string;
  name: string;
  provider: CustomProviderHarness;
  loading: boolean;
  waitsForAgents?: readonly string[];
  modelIds: readonly string[];
}

export type ListedCustomEndpoints = () => readonly ListedCustomEndpoint[];

const NO_ENDPOINTS: ListedCustomEndpoints = () => [];

const CUSTOM_PROVIDER_SETTINGS = `${FIX_IN} > Custom provider`;

interface CustomEndpointModels {
  id: string;
  name: string;
  provider: CustomProviderHarness;
  models: string[];
  omittedModels?: number;
  turnedOffModels?: TurnedOffModels;
  message?: string;
}

function endpointWaitText(endpoint: ListedCustomEndpoint): string {
  const runner = providerLabel(endpoint.provider);
  if (!endpoint.waitsForAgents) return sourceText("error.agent.endpointLoading", { runner });
  if (endpoint.waitsForAgents.length === 0)
    return sourceText("error.agent.endpointWaitsForWork", { runner, settings: FIX_IN });
  return sourceText("error.agent.endpointWaitsForAgents", {
    runner,
    agents: endpoint.waitsForAgents.join(", "),
    settings: FIX_IN,
  });
}

function escapedCustomModelId(model: string): string {
  const separator = model.indexOf("/");
  return separator > 0 ? composedCustomModelId(model.slice(0, separator), model.slice(separator + 1)) : model;
}

function waitingEndpoint(
  model: string,
  provider: AgentProvider | undefined,
  endpoints: ListedCustomEndpoints,
  statuses: readonly ProviderStatusRow[],
): ListedCustomEndpoint | undefined {
  const escaped = escapedCustomModelId(model);
  return endpoints().find(
    (endpoint) =>
      endpoint.loading &&
      (provider === undefined || endpoint.provider === provider) &&
      providerCanRun(endpoint.provider, statuses) &&
      endpoint.modelIds.some((id) => id === model || id === escaped || isEncodedModelOf(id, model)),
  );
}

export function unlistedModelText(
  model: string,
  provider: AgentProvider | undefined,
  models: AgentModelOption[],
  statuses: readonly ProviderStatusRow[],
  endpoints: ListedCustomEndpoints,
): string {
  const waiting = waitingEndpoint(model, provider, endpoints, statuses);
  return waiting
    ? sourceText("error.agent.modelEndpointLoading", { model, reason: endpointWaitText(waiting) })
    : sourceText("error.agent.modelNotListed", { model, models: modelList(models, provider) });
}

function customEndpointModels(
  endpoints: readonly ListedCustomEndpoint[],
  models: readonly AgentModelOption[],
  statuses: readonly ProviderStatusRow[],
  words: readonly string[],
  turnedOff: (model: AgentModelOption) => boolean,
): CustomEndpointModels[] {
  return endpoints.flatMap((endpoint) => {
    const runner = providerLabel(endpoint.provider);
    const canRun = providerCanRun(endpoint.provider, statuses);
    const all = canRun
      ? models.filter((model) => model.provider === endpoint.provider && model.id.startsWith(`${endpoint.id}/`))
      : [];
    const own = all.filter((model) => !turnedOff(model));
    const off = all.filter((model) => turnedOff(model) && (words.length === 0 || matchesQuery(model, words)));
    const matching = words.length > 0 ? own.filter((model) => matchesQuery(model, words)) : own;
    const listed = matching.slice(0, SHORT_LIST_LENGTH).map((model) => model.id);
    let message: string | undefined;
    if (!canRun) message = `${runner} runs this endpoint and cannot run now. The user fixes it in ${FIX_IN}.`;
    else if (endpoint.loading) message = endpointWaitText(endpoint);
    else if (all.length === 0)
      message = `${runner} lists no model of this endpoint. The user checks it in ${CUSTOM_PROVIDER_SETTINGS}.`;
    if (listed.length === 0 && message === undefined && off.length === 0) return [];
    return {
      id: endpoint.id,
      name: endpoint.name,
      provider: endpoint.provider,
      models: listed,
      ...(matching.length > listed.length ? { omittedModels: matching.length - listed.length } : {}),
      ...(off.length > 0 ? { turnedOffModels: turnedOffModels(endpoint.provider, off) } : {}),
      ...(message === undefined ? {} : { message }),
    };
  });
}

function shortList(own: AgentModelOption[], pinned: ReadonlySet<string>): AgentModelOption[] {
  let room = SHORT_LIST_LENGTH - own.filter((model) => pinned.has(model.id)).length;
  return own.filter((model) => {
    if (pinned.has(model.id)) return true;
    room -= 1;
    return room >= 0;
  });
}

function matchesQuery(model: AgentModelOption, words: readonly string[]): boolean {
  const text = `${model.id} ${model.name}`.toLowerCase();
  return words.every((word) => text.includes(word));
}

export function listModelsPayload(
  models: AgentModelOption[],
  preferredProvider: AgentProvider,
  accounts: ProviderAccountRows,
  statuses: readonly ProviderStatusRow[],
  request: ListModelsRequest = {},
): {
  preferredProvider: AgentProvider;
  providers: ProviderModels[];
  unavailableProviders?: {
    provider: AgentProvider;
    state: AgentProviderState;
    off?: true;
    message?: string;
    fixIn?: string;
  }[];
  customProviders?: { settings: string; endpoints: CustomEndpointModels[] };
} {
  const words = request.query?.toLowerCase().split(/\s+/).filter(Boolean) ?? [];
  let resultRoom = QUERY_RESULT_LIMIT;
  const inUseKeys = new Set((request.inUse ?? []).map((choice) => `${choice.provider}\u0000${choice.model}`));
  const turnedOff = (model: AgentModelOption) =>
    request.hiddenModels?.(model.provider)?.has(model.id) === true &&
    !inUseKeys.has(`${model.provider}\u0000${model.id}`);
  const providers = AGENT_PROVIDERS.filter((id) => request.provider === undefined || id === request.provider).flatMap(
    (id) => {
      const fallback = providerDefault(id, models);
      if (!fallback || !providerCanRun(id, statuses)) return [];
      const inUse = (request.inUse ?? []).filter((choice) => choice.provider === id).map((choice) => choice.model);
      const own = models.filter((model) => model.provider === id && !turnedOff(model));
      const candidates = words.length > 0 ? own.filter((model) => matchesQuery(model, words)) : own;
      let listed: AgentModelOption[];
      if (words.length > 0) {
        listed = candidates.slice(0, resultRoom);
        resultRoom -= listed.length;
      } else {
        listed = shortList(own, new Set([fallback.id, ...inUse]));
      }
      const omitted = candidates.length - listed.length;
      const rows = accounts(id);
      const off = models.filter(
        (model) => model.provider === id && turnedOff(model) && (words.length === 0 || matchesQuery(model, words)),
      );
      return [
        {
          provider: id,
          defaultModel: fallback.id,
          models: listed.map(toolModel),
          ...(omitted > 0 ? { omittedModels: omitted } : {}),
          ...(off.length > 0 ? { turnedOffModels: turnedOffModels(id, off) } : {}),
          ...(id === "openrouter" && words.length > 0 && candidates.length === 0
            ? { noMatchReason: OPENROUTER_NO_MATCH_REASON }
            : {}),
          ...(rows
            ? {
                accounts: rows.map((account) => {
                  const extra = (account.models ?? []).filter(
                    (model) => words.length === 0 || matchesQuery(model, words),
                  );
                  return {
                    id: account.id,
                    label: account.label,
                    state: account.state,
                    ...(account.usesApiKey ? { usesApiKey: true } : {}),
                    ...(extra.length > 0 ? { models: extra.map(toolModel) } : {}),
                  };
                }),
              }
            : {}),
        },
      ];
    },
  );
  const unavailableProviders = statuses.flatMap((row) => {
    if (
      !(request.provider === undefined ? !row.off && NEEDS_USER_STATES.has(row.state) : row.id === request.provider) ||
      providers.some((listed) => listed.provider === row.id)
    )
      return [];
    const available = !row.off && row.state === "available";
    const ready = available && !row.message && !row.lastError;
    const message = ready ? emptyCatalogMessage(row.id) : row.message || (available ? row.lastError : null);
    return [
      {
        provider: row.id,
        state: row.state,
        ...(row.off ? { off: true as const } : {}),
        ...(message ? { message } : {}),
        ...(ready && row.id === "muse" ? {} : { fixIn: FIX_IN }),
      },
    ];
  });
  const endpoints = customEndpointModels(
    (request.customEndpoints ?? []).filter(
      (endpoint) => request.provider === undefined || endpoint.provider === request.provider,
    ),
    models,
    statuses,
    words,
    turnedOff,
  );
  return {
    preferredProvider,
    providers,
    ...(unavailableProviders.length > 0 ? { unavailableProviders } : {}),
    ...(endpoints.length > 0
      ? {
          customProviders: { settings: CUSTOM_PROVIDER_SETTINGS, endpoints },
        }
      : {}),
  };
}

export function agentAccountSetup(agent: AgentSummary) {
  const choice = (model: AgentModelChoice) => ({
    provider: model.provider,
    model: model.model,
    providerAccountId: model.providerAccountId ?? DEFAULT_PROVIDER_ACCOUNT_ID,
  });
  const backup = (model: AgentBackupModelChoice) => ({
    ...choice(model),
    ...(model.reasoningEffort === undefined ? {} : { reasoningEffort: model.reasoningEffort }),
  });
  return {
    providerAccountId: agent.providerAccountId ?? DEFAULT_PROVIDER_ACCOUNT_ID,
    backupModels: agent.backupModels
      ? { automatic: agent.backupModels.automatic, order: agent.backupModels.order.map(backup) }
      : null,
    usageLimitReturn: agent.usageLimitReturn
      ? {
          ...choice(agent.usageLimitReturn),
          reasoningEffort: agent.usageLimitReturn.reasoningEffort,
          ...(agent.usageLimitReturn.cause === "provider-error" ? { cause: "provider-error" } : {}),
        }
      : null,
  };
}

function listedAccountId(
  provider: AgentProvider,
  accountId: string,
  rows: readonly ProviderAccountStatus[] | undefined,
): string {
  if (provider !== "claude" || accountId !== CLAUDE_API_KEY_ACCOUNT_ID || !rows) return accountId;
  if (rows.some((account) => account.id === accountId)) return accountId;
  return rows.find((account) => account.id === DEFAULT_PROVIDER_ACCOUNT_ID && account.usesApiKey)?.id ?? accountId;
}

export function requestedBackupModels(
  request: AgentBackupModels | null,
  modelsOf: (choice: Pick<AgentModelChoice, "provider" | "providerAccountId">) => AgentModelOption[],
  accounts: ProviderAccountRows,
  own: AgentModelChoice,
  statuses: readonly ProviderStatusRow[],
  saved: AgentBackupModels | null | undefined,
  endpoints: ListedCustomEndpoints = NO_ENDPOINTS,
): AgentBackupModels | null {
  if (request === null) return null;
  const order: AgentBackupModelChoice[] = [];
  const add = (choice: AgentBackupModelChoice) => {
    if (![own, ...order].some((other) => sameAgentModelChoice(other, choice))) order.push(choice);
  };
  for (const { provider, model, providerAccountId, reasoningEffort } of request.order) {
    const rows = accounts(provider);
    const accountId = listedAccountId(provider, providerAccountId ?? DEFAULT_PROVIDER_ACCOUNT_ID, rows);
    if (rows ? !rows.some((account) => account.id === accountId) : accountId !== DEFAULT_PROVIDER_ACCOUNT_ID) {
      const kept = saved?.order.find((choice) =>
        sameAgentModelChoice(choice, { provider, model, ...(providerAccountId ? { providerAccountId } : {}) }),
      );
      if (kept) {
        add(kept);
        continue;
      }
      throw new AgentSettingsRefused(
        sourceText("error.provider.accountNotFound", { provider: providerLabel(provider) }),
      );
    }
    const account = accountId === DEFAULT_PROVIDER_ACCOUNT_ID ? {} : { providerAccountId: accountId };
    const unchanged = saved?.order.find(
      (choice) =>
        sameAgentModelChoice(choice, { provider, model, ...account }) && choice.reasoningEffort === reasoningEffort,
    );
    let listed: AgentModelOption | null;
    try {
      listed = requestedToolModel(
        { provider, model, reasoningEffort },
        modelsOf({ provider, ...account }),
        statuses,
        endpoints,
      );
    } catch (error) {
      if (!unchanged || !(error instanceof AgentSettingsRefused)) throw error;
      add(unchanged);
      continue;
    }
    const choice: AgentBackupModelChoice = {
      provider,
      model: listed?.id ?? model,
      ...account,
      ...(reasoningEffort === undefined ? {} : { reasoningEffort }),
    };
    add(choice);
  }
  return request.automatic || order.length > 0 ? { automatic: request.automatic, order } : null;
}

export function modelList(models: AgentModelOption[], provider?: AgentProvider): string {
  const ids = (id: AgentProvider) => {
    const own = models.filter((model) => model.provider === id);
    const fallback = providerDefault(id, models);
    const listed = shortList(own, new Set(fallback ? [fallback.id] : [])).map((model) => model.id);
    return [...listed, ...(listed.length < own.length ? ["…"] : [])].join(", ");
  };
  if (provider !== undefined) return ids(provider);
  return AGENT_PROVIDERS.flatMap((id) =>
    models.some((model) => model.provider === id) ? [`${id}: ${ids(id)}`] : [],
  ).join("; ");
}

export function requestedToolModel(
  request: ModelRequest,
  models: AgentModelOption[],
  statuses: readonly ProviderStatusRow[],
  endpoints: ListedCustomEndpoints = NO_ENDPOINTS,
): AgentModelOption | null {
  const { provider, model } = request;
  if (provider !== undefined && !models.some((candidate) => candidate.provider === provider)) {
    throw new AgentSettingsRefused(providerWithoutModelsText(provider, statuses));
  }
  let chosen: AgentModelOption | null = null;
  if (model !== undefined) {
    const own = (candidate: AgentModelOption) => provider === undefined || candidate.provider === provider;
    const escaped = escapedCustomModelId(model);
    chosen =
      models.find((candidate) => candidate.id === model && own(candidate)) ??
      models.find((candidate) => isEncodedModelOf(candidate.id, model) && own(candidate)) ??
      models.find((candidate) => candidate.id === escaped && own(candidate)) ??
      null;
    if (!chosen && models.length === 0) throw new AgentSettingsRefused(sourceText("error.agent.modelUnavailable"));
    if (!chosen) {
      const base = `${model.includes("[") ? model.slice(0, model.indexOf("[")) : model}[`;
      const first = models.find(
        (candidate) => candidate.id.startsWith(base) && (provider === undefined || candidate.provider === provider),
      );
      const variants = first
        ? models.filter((candidate) => candidate.provider === first.provider && candidate.id.startsWith(base))
        : [];
      throw new AgentSettingsRefused(
        first
          ? sourceText("error.agent.modelVariantNotListed", {
              model,
              provider: providerLabel(first.provider),
              models: variants.map((candidate) => candidate.id).join(", "),
            })
          : unlistedModelText(model, provider, models, statuses, endpoints),
      );
    }
  } else if (provider !== undefined) {
    chosen = providerDefault(provider, models);
  }
  if (chosen && request.reasoningEffort !== undefined) requireReasoningEffort(chosen, request.reasoningEffort);
  return chosen;
}

export function requireReasoningEffort(model: AgentModelOption, effort: AgentReasoningEffort): void {
  if (model.supportedReasoningEfforts.includes(effort)) return;
  throw new AgentSettingsRefused(
    model.reasoningEffortConfigurable === false
      ? sourceText("error.agent.reasoningEffortNotConfigurable", { model: model.id })
      : sourceText("error.agent.reasoningEffortUnsupported", {
          model: model.id,
          effort,
          efforts: model.supportedReasoningEfforts.join(", "),
        }),
  );
}

export function agentReasoningEffort(
  agent: Pick<AgentSummary, "provider" | "model" | "reasoningEffort">,
  models: AgentModelOption[],
): { reasoningEffort?: AgentReasoningEffort } {
  const model = models.find((candidate) => candidate.provider === agent.provider && candidate.id === agent.model);
  return model?.reasoningEffortConfigurable === false ? {} : { reasoningEffort: agent.reasoningEffort };
}

function ownProviderFirst(models: AgentModelOption[], provider: AgentProvider): AgentModelOption[] {
  return [
    ...models.filter((model) => model.provider === provider),
    ...models.filter((model) => model.provider !== provider),
  ];
}

export interface AccountModelLists {
  agentModels(choice: Pick<AgentModelChoice, "provider" | "providerAccountId">): AgentModelOption[];
  poolModel?(provider: AgentProvider, model: string): AgentModelOption | undefined;
}

export function requestedAccount(
  target: Pick<AgentSummary, "provider" | "providerAccountId">,
  provider: AgentProvider,
  providerAccountId: string | null | undefined,
): string | undefined {
  if (providerAccountId !== undefined) return providerAccountId ?? undefined;
  return provider === target.provider ? target.providerAccountId : undefined;
}

export function requestModels(
  target: Pick<AgentSummary, "provider" | "providerAccountId">,
  request: Pick<ModelRequest, "provider" | "model"> & { providerAccountId?: string | null | undefined },
  lists: AccountModelLists,
): AgentModelOption[] {
  const provider = request.provider ?? target.provider;
  const models = lists.agentModels({
    provider,
    providerAccountId: requestedAccount(target, provider, request.providerAccountId),
  });
  const pooled =
    !request.providerAccountId && request.model !== undefined ? lists.poolModel?.(provider, request.model) : undefined;
  return pooled ? [...models, pooled] : models;
}

export function requestedRuntime(
  target: Pick<AgentSummary, "provider" | "model" | "reasoningEffort" | "pendingRuntime">,
  request: ModelRequest,
  models: AgentModelOption[],
  statuses: readonly ProviderStatusRow[],
  endpoints: ListedCustomEndpoints = NO_ENDPOINTS,
): Pick<UpdateAgentInput, "provider" | "model" | "reasoningEffort"> {
  if (request.provider === undefined && request.model === undefined && request.reasoningEffort === undefined) {
    return {};
  }
  const requested = requestedToolModel(
    request,
    request.provider === undefined ? ownProviderFirst(models, target.provider) : models,
    statuses,
    endpoints,
  );
  if (requested) {
    const nextEffort =
      target.pendingRuntime?.provider === requested.provider
        ? target.pendingRuntime.reasoningEffort
        : target.reasoningEffort;
    const keptEffort = requested.supportedReasoningEfforts.includes(nextEffort)
      ? nextEffort
      : requested.defaultReasoningEffort;
    return {
      provider: requested.provider,
      model: requested.id,
      reasoningEffort: request.reasoningEffort ?? keptEffort,
    };
  }
  if (request.reasoningEffort === undefined) return {};
  const current = models.find((model) => model.provider === target.provider && model.id === target.model);
  if (!current) {
    throw new AgentSettingsRefused(unlistedModelText(target.model, target.provider, models, statuses, endpoints));
  }
  requireReasoningEffort(current, request.reasoningEffort);
  return { reasoningEffort: request.reasoningEffort };
}

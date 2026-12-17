import {
  CUSTOM_PROVIDER_INPUT_KINDS,
  CUSTOM_PROVIDER_REASONING_EFFORTS,
  type CustomProviderInputKind,
  type CustomProviderModel,
  type CustomProviderReasoningEffort,
  type CustomProviderResult,
  type CustomProviderSummary,
  isCustomProviderContextWindow,
  isCustomProviderMaxOutput,
} from "../ipc-custom-providers";
import { decodeCustomProviderResult, decodeCustomProviderSummaries } from "../ipc-provider-admin";
import { type DynamicRecord, isDynamicRecord } from "../runtime-values";
import {
  adminRoute,
  boolean,
  count,
  empty,
  fields,
  identifier,
  list,
  nullable,
  type OptionalRouteCodec,
  oneOf,
  string,
} from "./admin-wire";

export const CUSTOM_PROVIDER_MODEL_SETTINGS_CAPABILITY = "custom-provider-model-settings-v1";

export const CUSTOM_PROVIDER_MODEL_SETTINGS_ROUTES = {
  customList: "/v1/admin/providers/custom-model-settings/list",
  customSave: "/v1/admin/providers/custom-model-settings/save",
  customDelete: "/v1/admin/providers/custom-model-settings/delete",
  customUpdate: "/v1/admin/providers/custom-model-settings/update",
} as const;

export const CUSTOM_PROVIDER_MODEL_SETTING_KEYS = ["contextWindow", "maxOutput", "reasoningEfforts", "inputs"] as const;
export type CustomProviderModelSettingKey = (typeof CUSTOM_PROVIDER_MODEL_SETTING_KEYS)[number];

const harness = oneOf("opencode", "pi");
const model = fields(
  { id: identifier, name: string(160) },
  {
    contextWindow: nullable(count),
    maxOutput: nullable(count),
    reasoningEfforts: nullable(list(string(32), 16)),
    inputs: nullable(list(string(32), 16)),
  },
);
const customSummary = fields({
  id: identifier,
  name: string(80),
  baseUrl: string(2048),
  hasApiKey: boolean,
  models: list(model, 64),
  harness,
  headerNames: list(string(128), 32),
});
const customResult = fields({
  providers: list(customSummary, 256),
  restart: oneOf("restarted", "skipped-busy", "not-running"),
});

export const CUSTOM_PROVIDER_MODEL_SETTINGS_CODECS: ReadonlyMap<string, OptionalRouteCodec> = new Map([
  [CUSTOM_PROVIDER_MODEL_SETTINGS_ROUTES.customList, adminRoute(empty, list(customSummary, 256))],
  [
    CUSTOM_PROVIDER_MODEL_SETTINGS_ROUTES.customSave,
    adminRoute(
      fields({
        id: identifier,
        name: string(80),
        baseUrl: string(2048),
        apiKey: nullable(string(4096)),
        models: list(model, 64),
        headers: list(fields({ name: string(128), value: string(4096) }), 32),
        harness,
      }),
      customResult,
    ),
  ],
  [
    CUSTOM_PROVIDER_MODEL_SETTINGS_ROUTES.customUpdate,
    adminRoute(
      fields(
        { id: identifier, name: string(80), baseUrl: string(2048), models: list(model, 64) },
        {
          apiKey: string(4096),
          headers: list(fields({ name: string(128), value: nullable(string(4096)) }), 32),
          harness,
        },
      ),
      customResult,
    ),
  ],
  [CUSTOM_PROVIDER_MODEL_SETTINGS_ROUTES.customDelete, adminRoute(fields({ id: identifier }), customResult)],
]);

export type CustomProviderModelSettingsBody = {
  id: string;
  name: string;
  contextWindow: number | null;
  maxOutput: number | null;
  reasoningEfforts: CustomProviderReasoningEffort[] | null;
  inputs: CustomProviderInputKind[] | null;
};

export function customProviderModelSettingsBody(model: CustomProviderModel): CustomProviderModelSettingsBody {
  return {
    id: model.id,
    name: model.name,
    contextWindow: model.contextWindow ?? null,
    maxOutput: model.maxOutput ?? null,
    reasoningEfforts: model.reasoningEfforts ? [...model.reasoningEfforts] : null,
    inputs: model.inputs ? [...model.inputs] : null,
  };
}

function knownChoices(known: readonly string[], value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  if (value.length === 0) return [];
  const kept = known.filter((choice) => value.includes(choice));
  return kept.length ? kept : undefined;
}

function knownModelSettings({
  contextWindow,
  maxOutput,
  reasoningEfforts,
  inputs,
  ...model
}: DynamicRecord): DynamicRecord {
  const efforts = knownChoices(CUSTOM_PROVIDER_REASONING_EFFORTS, reasoningEfforts);
  const kinds = knownChoices(CUSTOM_PROVIDER_INPUT_KINDS, inputs);
  return {
    ...model,
    ...(isCustomProviderContextWindow(contextWindow) ? { contextWindow } : {}),
    ...(isCustomProviderMaxOutput(maxOutput) ? { maxOutput } : {}),
    ...(efforts ? { reasoningEfforts: efforts } : {}),
    ...(kinds ? { inputs: kinds } : {}),
  };
}

function knownProviderSettings(provider: DynamicRecord): DynamicRecord {
  if (!Array.isArray(provider.models)) return provider;
  return {
    ...provider,
    models: provider.models.map((model) => (isDynamicRecord(model) ? knownModelSettings(model) : model)),
  };
}

function knownProviders(providers: readonly unknown[]): unknown[] {
  return providers.map((provider) => (isDynamicRecord(provider) ? knownProviderSettings(provider) : provider));
}

export function decodeCustomProviderModelSettingsSummaries(value: unknown): CustomProviderSummary[] {
  return decodeCustomProviderSummaries(Array.isArray(value) ? knownProviders(value) : value);
}

export function decodeCustomProviderModelSettingsResult(value: unknown): CustomProviderResult {
  if (!isDynamicRecord(value) || !Array.isArray(value.providers)) return decodeCustomProviderResult(value);
  return decodeCustomProviderResult({ ...value, providers: knownProviders(value.providers) });
}

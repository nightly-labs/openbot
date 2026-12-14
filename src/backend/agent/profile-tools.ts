import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import {
  AGENT_ACCESS_MODES,
  AGENT_BACKUP_MODEL_LIMIT,
  AGENT_PROVIDERS,
  AGENT_REASONING_EFFORTS,
  type AgentAccess,
  type AgentSummary,
  AVATAR_HUES,
  AVATAR_SEED_PATTERN,
  type AvatarHue,
  agentComputerUseEnabled,
  isAvatarHue,
  isProviderAccountId,
  type UpdateAgentInput,
  workspaceAccessEnforced,
} from "@openbot/contracts/ipc";
import { redactSecrets } from "@openbot/logging";
import { z } from "zod";
import { agentFoldersArgument } from "./agent-folders-tool";

const AVATAR_HUE_NAMES = {
  0: "red",
  30: "orange",
  55: "yellow",
  100: "lime",
  150: "green",
  185: "cyan",
  215: "blue",
  245: "indigo",
  280: "violet",
  320: "magenta",
} as const satisfies Record<AvatarHue, string>;

const profileFields = {
  name: z.string().trim().min(1).max(INPUT_LIMITS.agentName),
  title: z.string().max(INPUT_LIMITS.agentTitle),
  description: z
    .string()
    .max(INPUT_LIMITS.agentDescription)
    .describe(`A short summary of the agent's work, at most ${INPUT_LIMITS.agentDescription} characters.`),
  avatarSeed: z.string().regex(AVATAR_SEED_PATTERN, "Invalid avatar seed."),
  avatarHue: z
    .number()
    .int()
    .refine(isAvatarHue, "Invalid avatar hue.")
    .nullable()
    .describe(
      `Color, only ${AVATAR_HUES.map((hue) => `${hue} ${AVATAR_HUE_NAMES[hue]}`).join(", ")}, or null for automatic. Else use the nearest.`,
    ),
};

export const createAgentToolSchema = z
  .object({
    ...profileFields,
    title: profileFields.title.optional(),
    avatarSeed: profileFields.avatarSeed.optional(),
    avatarHue: profileFields.avatarHue.optional(),
    initialMessage: z.string().trim().min(1).max(INPUT_LIMITS.messageText),
    provider: z
      .enum(AGENT_PROVIDERS)
      .describe(
        "Provider for the new agent. Omit provider and model for your provider, model and account. See list_models.",
      )
      .optional(),
    model: z
      .string()
      .trim()
      .min(1)
      .max(INPUT_LIMITS.modelName)
      .describe("Model id from list_models. Omit it with a provider to use that provider's default model.")
      .optional(),
    reasoningEffort: z
      .enum(AGENT_REASONING_EFFORTS)
      .describe(
        "Effort from list_models. Omit for your effort if the new agent gets your model, else the model default.",
      )
      .optional(),
    folders: agentFoldersArgument
      .describe(
        "Absolute paths of folders on the computer that runs OpenBot that the new agent can change. The owner approves them on a card.",
      )
      .optional(),
  })
  .strict();

export const listModelsToolSchema = z
  .object({
    provider: z.enum(AGENT_PROVIDERS).describe("Show only the models of this provider.").optional(),
    query: z
      .string()
      .trim()
      .min(1)
      .max(200)
      .describe("Words that a model id or name contains. Searches all models.")
      .optional(),
  })
  .strict();

const providerAccountId = z.string().refine(isProviderAccountId, "Use an account id from list_models.");

const backupModelToolSchema = z
  .object({
    provider: z.enum(AGENT_PROVIDERS),
    model: z.string().trim().min(1).max(INPUT_LIMITS.modelName).describe("Model id from list_models."),
    providerAccountId: providerAccountId
      .describe("Account id from list_models. Omit it for the provider's own sign-in.")
      .optional(),
    reasoningEffort: z.enum(AGENT_REASONING_EFFORTS).describe("Omit for the agent's effort.").optional(),
  })
  .strict();

const backupModelsToolSchema = z
  .object({
    automatic: z
      .boolean()
      .describe(
        "true: on a usage limit or an early provider error, move at once to the first ready model. false: ask in the chat first.",
      ),
    order: z
      .array(backupModelToolSchema)
      .max(AGENT_BACKUP_MODEL_LIMIT)
      .describe("The backup models to try, first to last."),
  })
  .strict();

export const updateProfileToolSchema = z
  .object({
    agentId: z.string().trim().min(1).max(INPUT_LIMITS.identifier),
    name: profileFields.name.optional(),
    title: profileFields.title.optional(),
    description: profileFields.description.optional(),
    avatarSeed: profileFields.avatarSeed.optional(),
    avatarHue: profileFields.avatarHue.optional(),
    avatarPath: z
      .string()
      .trim()
      .min(1)
      .max(INPUT_LIMITS.path)
      .describe(
        "Local PNG, JPEG, or WebP image up to 512 KB, absolute or relative to your workspace. It replaces the generated face; never use it for a color. Not with avatarSeed.",
      )
      .optional(),
    provider: z
      .enum(AGENT_PROVIDERS)
      .describe("New provider for the agent. Pass a model with it, or omit the model to use the provider's default.")
      .optional(),
    model: z.string().trim().min(1).max(INPUT_LIMITS.modelName).describe("New model id from list_models.").optional(),
    reasoningEffort: z
      .enum(AGENT_REASONING_EFFORTS)
      .describe("New effort from list_models. Omit to keep it if the model supports it, else the model default.")
      .optional(),
    providerAccountId: providerAccountId
      .nullable()
      .describe(
        "Account id from list_models ('default' is the provider's own sign-in), or null for it (also after a provider change). A runtime change during work waits as pendingRuntime for the next turn. With pooled accounts, a named account stays until a limit; null gives it to the pool.",
      )
      .optional(),
    backupModels: backupModelsToolSchema
      .nullable()
      .describe("Replaces the backup models. null removes them: the agent asks in the chat.")
      .optional(),
    access: z
      .enum(AGENT_ACCESS_MODES)
      .describe("workspace limits the agent to writing in its workspace. Only the user can set full.")
      .optional(),
    computerUse: z
      .boolean()
      .describe("false turns Computer Use off for the agent. Only the user can turn it on.")
      .optional(),
    notifications: z.boolean().describe("Whether the user gets notifications for the agent.").optional(),
  })
  .strict();

const UPDATE_AGENTS_LIMIT = 100;

const updateProfileFields = updateProfileToolSchema.shape;

export const updateAgentsToolSchema = z
  .object({
    agentIds: z
      .array(updateProfileFields.agentId)
      .min(1)
      .max(UPDATE_AGENTS_LIMIT)
      .refine((ids) => new Set(ids).size === ids.length, "Pass each agent id once.")
      .describe("Stable ids from list_agents of the agents to change."),
    provider: updateProfileFields.provider,
    model: updateProfileFields.model,
    reasoningEffort: updateProfileFields.reasoningEffort,
    access: updateProfileFields.access,
    computerUse: updateProfileFields.computerUse,
    notifications: updateProfileFields.notifications,
  })
  .strict();

export const readAgentToolSchema = z
  .object({
    agentId: z
      .string()
      .trim()
      .min(1)
      .max(INPUT_LIMITS.identifier)
      .describe("Stable id from list_agents. Omit it to read your own agent.")
      .optional(),
  })
  .strict();

export const PROFILE_TOOL_NAMES: ReadonlySet<string> = new Set([
  "list_models",
  "read_agent",
  "create_agent",
  "update_profile",
  "update_agents",
  "set_browser_profile",
  "add_agent_folders",
  "set_commit_co_author",
  "delete_agent",
]);

export function widensAgentSettings(
  target: AgentSummary,
  access: AgentAccess | undefined,
  computerUse: boolean | undefined,
): boolean {
  return (
    (access === "full" && workspaceAccessEnforced(target)) || (computerUse === true && !agentComputerUseEnabled(target))
  );
}

export function restrictionInput(
  access: AgentAccess | undefined,
  computerUse: boolean | undefined,
): Pick<UpdateAgentInput, "access" | "computerUse"> {
  return { ...(access === "workspace" ? { access } : {}), ...(computerUse === false ? { computerUse } : {}) };
}

const UNSUPPORTED_PROFILE_FIELDS = "Remove unsupported profile fields.";
const NAMED_REFUSED_FIELDS = 5;
const NAMEABLE_FIELD = /^[A-Za-z_][A-Za-z0-9_]{0,63}$/;

function refusedFieldsText(keys: readonly string[]): string {
  const named = keys
    .filter((key) => NAMEABLE_FIELD.test(key) && redactSecrets(key) === key)
    .slice(0, NAMED_REFUSED_FIELDS);
  const others = keys.length - named.length;
  if (named.length === 0) return `Refused fields: ${others} (names hidden).`;
  return `Refused fields: ${named.join(", ")}${others > 0 ? ` and ${others} more` : ""}.`;
}

export function profileToolErrorMessage(
  error: unknown,
  unsupportedFields: (path: readonly PropertyKey[]) => string = () => UNSUPPORTED_PROFILE_FIELDS,
): string {
  if (!(error instanceof z.ZodError)) return error instanceof Error ? error.message : String(error);
  const details = error.issues.map((issue) => {
    if (issue.code === "unrecognized_keys") return `${unsupportedFields(issue.path)} ${refusedFieldsText(issue.keys)}`;
    const field = issue.path.join(".") || "arguments";
    if (issue.code === "too_big" && issue.origin === "string" && typeof issue.input === "string") {
      return `${field} must have at most ${issue.maximum} characters; received ${issue.input.length}. Shorten it and retry.`;
    }
    return `${field}: ${issue.message}`;
  });
  return `${details.join(" ")} Correct the arguments and retry.`;
}

const PROFILE_TOOL_FIELDS: ReadonlyMap<string, readonly string[]> = new Map([
  ["create_agent", Object.keys(createAgentToolSchema.shape)],
  ["update_profile", Object.keys(updateProfileToolSchema.shape)],
  ["update_agents", Object.keys(updateAgentsToolSchema.shape)],
]);
const BACKUP_MODELS_FIELDS = Object.keys(backupModelsToolSchema.shape).join(", ");
const BACKUP_MODEL_FIELDS = Object.keys(backupModelToolSchema.shape).join(", ");

export function profileAgentToolErrorMessage(tool: string, error: unknown): string {
  return profileToolErrorMessage(error, (path) => {
    const toolFields = path.length === 0 ? PROFILE_TOOL_FIELDS.get(tool) : undefined;
    if (toolFields) return `${UNSUPPORTED_PROFILE_FIELDS} ${tool} takes only: ${toolFields.join(", ")}.`;
    if (tool !== "update_profile" || path[0] !== "backupModels") return UNSUPPORTED_PROFILE_FIELDS;
    const entryFields = `Each backupModels.order entry takes only: ${BACKUP_MODEL_FIELDS}.`;
    if (path.length === 1)
      return `${UNSUPPORTED_PROFILE_FIELDS} backupModels takes only: ${BACKUP_MODELS_FIELDS}. ${entryFields}`;
    if (path.length === 3 && path[1] === "order" && typeof path[2] === "number")
      return `${UNSUPPORTED_PROFILE_FIELDS} ${entryFields}`;
    return UNSUPPORTED_PROFILE_FIELDS;
  });
}

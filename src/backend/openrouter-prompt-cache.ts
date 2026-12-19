export const OPENROUTER_ANTHROPIC_MODEL = /^~?anthropic\//u;
export const OPENROUTER_OPENAI_MODEL = /^~?openai\//u;
export const OPENROUTER_GOOGLE_MODEL = /^~?google\//u;

const OPENROUTER_HOST = "openrouter.ai";
const OPENROUTER_HOST_SUFFIX = ".openrouter.ai";

export function isOpenRouterHost(baseUrl: string): boolean {
  const host = URL.parse(baseUrl)?.hostname ?? "";
  return host === OPENROUTER_HOST || host.endsWith(OPENROUTER_HOST_SUFFIX);
}

export function openRouterBaseModel(modelId: string): string {
  if (modelId.endsWith(":batch")) return "";
  const colon = modelId.indexOf(":");
  return colon === -1 ? modelId : modelId.slice(0, colon);
}

export const OPENROUTER_PROMPT_CACHE_EXTENSION_HELPERS = `
const OPENROUTER_ANTHROPIC_MODEL = /^~?anthropic\\//u;
const OPENROUTER_OPENAI_MODEL = /^~?openai\\//u;
const OPENROUTER_GOOGLE_MODEL = /^~?google\\//u;
const OPENAI_PROMPT_CACHE_KEY_MAX_LENGTH = 64;

function openRouterBaseModel(model) {
  if (typeof model !== "string" || model.endsWith(":batch")) return "";
  const colon = model.indexOf(":");
  return colon === -1 ? model : model.slice(0, colon);
}

function readOpenRouterSessionId(ctx) {
  try {
    return ctx?.sessionManager?.getSessionId?.();
  } catch {
    return undefined;
  }
}

function clampPromptCacheKey(sessionId) {
  if (typeof sessionId !== "string" || sessionId.length === 0) return undefined;
  const chars = Array.from(sessionId);
  return chars.length <= OPENAI_PROMPT_CACHE_KEY_MAX_LENGTH
    ? sessionId
    : chars.slice(0, OPENAI_PROMPT_CACHE_KEY_MAX_LENGTH).join("");
}

function hasExplicitCacheWriteCost(model, payloadBaseModel) {
  if (!model || typeof model !== "object" || typeof model.id !== "string") return false;
  if (openRouterBaseModel(model.id) !== payloadBaseModel) return false;
  const cost = model.cost;
  if (!cost || typeof cost !== "object") return false;
  if (typeof cost.cacheWrite === "number" && Number.isFinite(cost.cacheWrite) && cost.cacheWrite > 0) return true;
  return (
    Array.isArray(cost.tiers) &&
    cost.tiers.some((tier) => typeof tier?.cacheWrite === "number" && Number.isFinite(tier.cacheWrite) && tier.cacheWrite > 0)
  );
}

function hasCacheControlInParts(content) {
  return Array.isArray(content) && content.some((part) => Boolean(part && typeof part === "object" && part.cache_control));
}

function hasCacheControl(payload) {
  if (payload.cache_control) return true;
  if (hasCacheControlInParts(payload.system)) return true;
  if (Array.isArray(payload.tools) && payload.tools.some((tool) => Boolean(tool && typeof tool === "object" && tool.cache_control))) return true;
  if (!Array.isArray(payload.messages)) return false;
  return payload.messages.some(
    (message) => Boolean(message && typeof message === "object" && (message.cache_control || hasCacheControlInParts(message.content))),
  );
}

function withBlockCacheControl(message, cacheControl) {
  if (!message || typeof message !== "object") return undefined;
  const content = message.content;
  if (typeof content === "string") {
    if (content.length === 0) return undefined;
    return { ...message, content: [{ type: "text", text: content, cache_control: cacheControl }] };
  }
  if (!Array.isArray(content)) return undefined;
  for (let index = content.length - 1; index >= 0; index -= 1) {
    const part = content[index];
    if (part && typeof part === "object" && part.type === "text" && typeof part.text === "string" && part.text.length > 0) {
      const nextContent = content.slice();
      nextContent[index] = { ...part, cache_control: cacheControl };
      return { ...message, content: nextContent };
    }
  }
  return undefined;
}

function applyMessageCacheControl(messages, cacheControl) {
  if (!Array.isArray(messages) || messages.length === 0) return undefined;
  let instructionIndex = -1;
  let markedInstruction;
  for (let index = 0; index < messages.length; index += 1) {
    const role = messages[index]?.role;
    if (role !== "system" && role !== "developer") continue;
    const candidate = withBlockCacheControl(messages[index], cacheControl);
    if (candidate) {
      instructionIndex = index;
      markedInstruction = candidate;
      break;
    }
  }
  let userIndex = -1;
  let markedUser;
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    if (index === instructionIndex || messages[index]?.role !== "user") continue;
    const candidate = withBlockCacheControl(messages[index], cacheControl);
    if (candidate) {
      userIndex = index;
      markedUser = candidate;
      break;
    }
  }
  if (!markedInstruction && !markedUser) return undefined;
  const next = messages.slice();
  if (markedInstruction) next[instructionIndex] = markedInstruction;
  if (markedUser) next[userIndex] = markedUser;
  return next;
}

function openRouterPromptCachePatch(payload, ctx) {
  if (process.env.PI_CACHE_RETENTION === "none") return undefined;
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return undefined;
  if (!Array.isArray(payload.messages) && !Array.isArray(payload.input)) return undefined;
  const baseModel = openRouterBaseModel(payload.model);
  if (!baseModel) return undefined;
  const patch = {};
  let changed = false;
  if (OPENROUTER_OPENAI_MODEL.test(baseModel) && payload.prompt_cache_key === undefined) {
    const key = clampPromptCacheKey(readOpenRouterSessionId(ctx));
    if (key) {
      patch.prompt_cache_key = key;
      changed = true;
    }
  }
  if (hasCacheControl(payload)) return changed ? patch : undefined;
  if (OPENROUTER_ANTHROPIC_MODEL.test(baseModel)) {
    patch.cache_control = process.env.PI_CACHE_RETENTION === "long" ? { type: "ephemeral", ttl: "1h" } : { type: "ephemeral" };
    changed = true;
    return patch;
  }
  if (
    !OPENROUTER_OPENAI_MODEL.test(baseModel) &&
    !OPENROUTER_GOOGLE_MODEL.test(baseModel) &&
    hasExplicitCacheWriteCost(ctx?.model, baseModel)
  ) {
    const messages = applyMessageCacheControl(payload.messages, { type: "ephemeral" });
    if (messages) {
      patch.messages = messages;
      changed = true;
    }
  }
  return changed ? patch : undefined;
}
`;

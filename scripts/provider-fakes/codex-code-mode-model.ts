export const CODE_MODE_MODEL = {
  slug: "code-mode-model",
  display_name: "Code mode model",
  description: "Local E2E model",
  default_reasoning_level: "low",
  supported_reasoning_levels: [{ effort: "low", description: "Local E2E model" }],
  shell_type: "unified_exec",
  visibility: "list",
  supported_in_api: true,
  priority: 0,
  support_verbosity: false,
  truncation_policy: { mode: "tokens", limit: 10000 },
  context_window: 272000,
  experimental_supported_tools: [],
  input_modalities: ["text", "image"],
  supports_search_tool: true,
  use_responses_lite: true,
  tool_mode: "code_mode_only",
  model_messages: { instructions_template: "Use the available tools." },
};

export const SEARCH_MODEL = "tool-search-model";
const { tool_mode: _toolMode, use_responses_lite: _lite, ...searchModel } = CODE_MODE_MODEL;
export const MODEL_CATALOG = {
  models: [CODE_MODE_MODEL, { ...searchModel, slug: SEARCH_MODEL, display_name: "Tool search model" }],
};

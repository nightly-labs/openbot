import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { createOpenBotLogger, toLogValue } from "@openbot/logging";
import { Option, Schema } from "effect";
import { openCodeDatabasePath, readOpenCodeDatabase } from "./opencode-usage";

const logger = createOpenBotLogger("opencode-agent-defaults");

type OpenCodeAction = "allow" | "ask" | "deny";

const OPENCODE_AGENT_DEFAULTS = {
  question: "deny",
  opencode_list_mcp_resources: "deny",
  opencode_read_mcp_resource: "deny",
} as const satisfies Readonly<Record<string, OpenCodeAction>>;

const OPENCODE_APPROVAL_TOOLS = [
  { tool: "bash", names: ["bash", "shell"] },
  { tool: "edit", names: ["edit", "write", "patch"] },
] as const;

type ApprovalDefaults = Partial<Record<(typeof OPENCODE_APPROVAL_TOOLS)[number]["tool"], "ask">>;

const OPENCODE_SKILL_DEFAULTS = { report: "deny", opencode: "deny" } as const satisfies Readonly<
  Record<string, OpenCodeAction>
>;

const OPENCODE_WEB_SEARCH_DEFAULT = { provider: "random" } as const;

const WEB_SEARCH_ANSWER_KEY = "websearch:provider";

const GLOBAL_CONFIG_FILES = ["config.json", "opencode.json", "opencode.jsonc"] as const;

const DEFAULTS_FILE = "openbot-agent-defaults.json";

const APPROVAL_DEFAULTS_FILE = "openbot-agent-approval-defaults.json";

interface UserRules {
  readonly tools: string[];
  readonly skills: string[];
  readonly webSearch: boolean;
  readonly allTools: boolean;
}

function matches(pattern: string, name: string): boolean {
  const source = pattern
    .replace(/[.+^${}()|[\]\\]/g, "\\$&")
    .replaceAll("*", ".*")
    .replaceAll("?", ".");
  return new RegExp(`^${source}$`, "u").test(name);
}

function mapOutsideStrings(text: string, outside: (part: string) => string): string {
  let out = "";
  let start = 0;
  let index = 0;
  while (index < text.length) {
    if (text[index] !== '"') {
      index += 1;
      continue;
    }
    let end = index + 1;
    while (end < text.length && text[end] !== '"') end += text[end] === "\\" ? 2 : 1;
    out += outside(text.slice(start, index)) + text.slice(index, end + 1);
    start = index = end + 1;
  }
  return out + outside(text.slice(start));
}

function stripJsonc(text: string): string {
  let out = "";
  let index = 0;
  while (index < text.length) {
    const char = text[index];
    if (char === '"') {
      let end = index + 1;
      while (end < text.length && text[end] !== '"') end += text[end] === "\\" ? 2 : 1;
      out += text.slice(index, end + 1);
      index = end + 1;
    } else if (char === "/" && text[index + 1] === "/") {
      while (index < text.length && text[index] !== "\n") index += 1;
    } else if (char === "/" && text[index + 1] === "*") {
      const end = text.indexOf("*/", index + 2);
      index = end === -1 ? text.length : end + 2;
    } else {
      out += char;
      index += 1;
    }
  }
  return mapOutsideStrings(out, (part) => part.replace(/,(\s*[}\]])/g, "$1"));
}

const PermissionRules = Schema.Struct({
  permission: Schema.optional(
    Schema.Union([
      Schema.String,
      Schema.Record(Schema.String, Schema.Union([Schema.String, Schema.Record(Schema.String, Schema.String)])),
    ]),
  ),
  permissions: Schema.optional(
    Schema.Array(Schema.Struct({ action: Schema.String, resource: Schema.optional(Schema.String) })),
  ),
  tools: Schema.optional(Schema.Record(Schema.String, Schema.Boolean)),
});
type PermissionRules = typeof PermissionRules.Type;

const UserConfig = Schema.Struct({
  ...PermissionRules.fields,
  websearch: Schema.optional(Schema.Unknown),
  agent: Schema.optional(Schema.Record(Schema.String, PermissionRules)),
  agents: Schema.optional(Schema.Record(Schema.String, PermissionRules)),
});

const decodeUserConfig = Schema.decodeUnknownOption(Schema.fromJsonString(UserConfig));

function collectRules(config: PermissionRules, rules: { tools: string[]; skills: string[]; allTools: boolean }): void {
  const addTool = (pattern: string) => {
    if (pattern !== "*") rules.tools.push(pattern);
    else rules.allTools = true;
  };
  const { permission } = config;
  if (typeof permission === "string") rules.allTools = true;
  else if (permission) {
    for (const [tool, rule] of Object.entries(permission)) {
      if (tool !== "skill") addTool(tool);
      else if (typeof rule === "string") rules.skills.push("*");
      else rules.skills.push(...Object.keys(rule));
    }
  }
  for (const rule of config.permissions ?? []) {
    if (rule.action !== "skill") addTool(rule.action);
    else rules.skills.push(rule.resource ?? "*");
  }
  for (const tool of Object.keys(config.tools ?? {})) addTool(tool);
}

const warnedFiles = new Set<string>();

function globalConfigFolders(env: NodeJS.ProcessEnv, home: string): string[] {
  const folders = [join(env.XDG_CONFIG_HOME?.trim() || join(home, ".config"), "opencode")];
  const configDirectory = env.OPENCODE_CONFIG_DIR?.trim();
  if (configDirectory && !folders.includes(configDirectory)) folders.push(configDirectory);
  return folders;
}

function readUserRules(env: NodeJS.ProcessEnv, home: string): UserRules | null {
  const rules: { tools: string[]; skills: string[]; webSearch: boolean; allTools: boolean } = {
    tools: [],
    skills: [],
    webSearch: false,
    allTools: false,
  };
  for (const folder of globalConfigFolders(env, home)) {
    for (const name of GLOBAL_CONFIG_FILES) {
      const file = join(folder, name);
      let text: string;
      try {
        text = readFileSync(file, "utf8");
      } catch {
        continue;
      }
      const config = decodeUserConfig(stripJsonc(text));
      if (Option.isNone(config)) {
        if (!warnedFiles.has(file))
          logger.warn("OpenBot could not read an OpenCode config file, so it adds no prompt rules.", { file: name });
        warnedFiles.add(file);
        return null;
      }
      collectRules(config.value, rules);
      if (config.value.websearch !== undefined) rules.webSearch = true;
      for (const agent of [...Object.values(config.value.agent ?? {}), ...Object.values(config.value.agents ?? {})])
        collectRules(agent, rules);
    }
  }
  return rules;
}

const UserMediaSetup = Schema.Struct({
  provider: Schema.optional(
    Schema.Record(
      Schema.String,
      Schema.Struct({ options: Schema.optional(Schema.Struct({ apiKey: Schema.optional(Schema.String) })) }),
    ),
  ),
  experimental: Schema.optional(
    Schema.Struct({ image_generate: Schema.optional(Schema.Unknown), video_generate: Schema.optional(Schema.Unknown) }),
  ),
});

const decodeUserMediaSetup = Schema.decodeUnknownOption(Schema.fromJsonString(UserMediaSetup));

function configHasMediaSetup(text: string, paysForMedia: (provider: string) => boolean): boolean {
  const config = decodeUserMediaSetup(stripJsonc(text));
  if (Option.isNone(config)) return true;
  const { provider, experimental } = config.value;
  return (
    experimental?.image_generate !== undefined ||
    experimental?.video_generate !== undefined ||
    Object.entries(provider ?? {}).some(([id, entry]) => paysForMedia(id) && Boolean(entry.options?.apiKey?.trim()))
  );
}

export function openCodeUserConfigHasMediaSetup(
  env: NodeJS.ProcessEnv,
  paysForMedia: (provider: string) => boolean,
  home = homedir(),
): boolean {
  const userFile = env.OPENCODE_CONFIG?.trim();
  const files = [
    ...globalConfigFolders(env, home).flatMap((folder) => GLOBAL_CONFIG_FILES.map((name) => join(folder, name))),
    ...(userFile ? [userFile] : []),
  ];
  return files.some((file) => {
    const text = readTextOrNull(file);
    return text !== null && configHasMediaSetup(text, paysForMedia);
  });
}

const ProviderKeyFields = Schema.Struct({
  apiKey: Schema.optional(Schema.Unknown),
  authToken: Schema.optional(Schema.Unknown),
  accessToken: Schema.optional(Schema.Unknown),
  gatewayApiKey: Schema.optional(Schema.Unknown),
});

const UserProviderKeys = Schema.Struct({
  provider: Schema.optional(Schema.Record(Schema.String, Schema.Struct({ options: Schema.optional(Schema.Unknown) }))),
  providers: Schema.optional(
    Schema.Record(Schema.String, Schema.Struct({ settings: Schema.optional(Schema.Unknown) })),
  ),
});

const decodeUserProviderKeys = Schema.decodeUnknownOption(Schema.fromJsonString(UserProviderKeys));

const decodeProviderKeyFields = Schema.decodeUnknownOption(ProviderKeyFields);

function providerKeyValues(fields: unknown): string[] {
  const decoded = decodeProviderKeyFields(fields);
  if (Option.isNone(decoded)) return [];
  return Object.values(decoded.value).flatMap((value) =>
    typeof value === "string" && value.trim() ? [value.trim()] : [],
  );
}

function configProviderKeys(text: string, keys: Map<string, string[]>): void {
  const config = decodeUserProviderKeys(stripJsonc(text));
  if (Option.isNone(config)) return;
  const entries = [
    ...Object.entries(config.value.provider ?? {}).map(([id, entry]) => [id, entry.options] as const),
    ...Object.entries(config.value.providers ?? {}).map(([id, entry]) => [id, entry.settings] as const),
  ];
  for (const [id, fields] of entries) {
    const values = providerKeyValues(fields);
    if (values.length > 0) keys.set(id, [...(keys.get(id) ?? []), ...values]);
  }
}

const PROJECT_CONFIG_FILES = [
  "opencode.json",
  "opencode.jsonc",
  join(".opencode", "opencode.json"),
  join(".opencode", "opencode.jsonc"),
] as const;

function projectConfigFiles(cwd: string): string[] {
  const files: string[] = [];
  let folder = resolve(cwd);
  for (;;) {
    files.push(...PROJECT_CONFIG_FILES.map((name) => join(folder, name)));
    const parent = dirname(folder);
    if (parent === folder || existsSync(join(folder, ".git"))) return files;
    folder = parent;
  }
}

export function openCodeUserConfigProviderKeys(
  env: NodeJS.ProcessEnv,
  cwd: string | null,
  home = homedir(),
): ReadonlyMap<string, readonly string[]> {
  const userFile = env.OPENCODE_CONFIG?.trim();
  const files = [
    ...globalConfigFolders(env, home).flatMap((folder) => GLOBAL_CONFIG_FILES.map((name) => join(folder, name))),
    ...(userFile ? [userFile] : []),
    ...(cwd ? projectConfigFiles(cwd) : []),
  ];
  const keys = new Map<string, string[]>();
  for (const file of files) {
    const text = readTextOrNull(file);
    if (text !== null) configProviderKeys(text, keys);
  }
  return keys;
}

const ENV_REFERENCE = /^\{env:([^}]+)\}$/u;

const SHORTEST_MASKED_KEY = 4;

export function withoutOpenCodeConfigKeys(text: string, env: NodeJS.ProcessEnv, cwd: string | null): string {
  const keys = [...openCodeUserConfigProviderKeys(env, cwd).values()].flat();
  const values = keys.flatMap((key) => {
    const variable = ENV_REFERENCE.exec(key)?.[1]?.trim();
    const value = variable ? env[variable]?.trim() : undefined;
    return value ? [key, value] : [key];
  });
  return values
    .filter((value) => value.length >= SHORTEST_MASKED_KEY)
    .sort((left, right) => right.length - left.length)
    .reduce((masked, value) => masked.split(value).join("[redacted]"), text);
}

const OPENCODE_SECOND_MAJOR_CONFIG_FILES = ["opencode.json", "opencode.jsonc"] as const;

const UserExperimental = Schema.Struct({ experimental: Schema.optional(Schema.JsonObject) });

const decodeUserExperimental = Schema.decodeUnknownOption(Schema.fromJsonString(UserExperimental));

function latestExperimental(files: readonly string[]): Schema.JsonObject {
  return files.reduce<Schema.JsonObject>((latest, file) => {
    const text = readTextOrNull(file);
    const config = text === null ? Option.none() : decodeUserExperimental(stripJsonc(text));
    return Option.isSome(config) && config.value.experimental ? config.value.experimental : latest;
  }, {});
}

function globalExperimentalFiles(env: NodeJS.ProcessEnv, home: string): string[] {
  const folder =
    env.OPENCODE_CONFIG_DIR?.trim() || join(env.XDG_CONFIG_HOME?.trim() || join(home, ".config"), "opencode");
  return OPENCODE_SECOND_MAJOR_CONFIG_FILES.map((name) => join(folder, name));
}

export function openCodeUserExperimental(env: NodeJS.ProcessEnv, home = homedir()): Schema.JsonObject {
  const userFile = env.OPENCODE_CONFIG?.trim();
  return latestExperimental([...globalExperimentalFiles(env, home), ...(userFile ? [userFile] : [])]);
}

function readTextOrNull(file: string): string | null {
  try {
    return readFileSync(file, "utf8");
  } catch {
    return null;
  }
}

function hasWebSearchAnswer(env: NodeJS.ProcessEnv, home: string): boolean | null {
  const path = openCodeDatabasePath(env, home);
  if (!path || !existsSync(path)) return false;
  try {
    return readOpenCodeDatabase(path, (database) => {
      if (!database.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'kv'").get()) return false;
      return database.prepare("SELECT 1 FROM kv WHERE key = ?").get(WEB_SEARCH_ANSWER_KEY) !== undefined;
    });
  } catch (cause) {
    logger.warn("OpenBot could not read OpenCode's web search answer.", toLogValue(cause));
    return null;
  }
}

type ToolDefaults = Partial<typeof OPENCODE_AGENT_DEFAULTS> & ApprovalDefaults;

interface DefaultsLayer {
  readonly permission?: ToolDefaults & {
    readonly skill?: Partial<typeof OPENCODE_SKILL_DEFAULTS>;
  };
  readonly websearch?: typeof OPENCODE_WEB_SEARCH_DEFAULT;
}

function approvalDefaults(
  rules: UserRules,
  named: (patterns: readonly string[], name: string) => boolean,
): ApprovalDefaults {
  if (rules.allTools) return {};
  return Object.fromEntries(
    OPENCODE_APPROVAL_TOOLS.filter(({ names }) => !names.some((name) => named(rules.tools, name))).map(({ tool }) => [
      tool,
      "ask",
    ]),
  );
}

function defaultsLayer(rules: UserRules, webSearch: boolean, asksBeforeChanges: boolean): DefaultsLayer | null {
  const named = (patterns: readonly string[], name: string) => patterns.some((pattern) => matches(pattern, name));
  const tools: ToolDefaults = {
    ...Object.fromEntries(Object.entries(OPENCODE_AGENT_DEFAULTS).filter(([tool]) => !named(rules.tools, tool))),
    ...(asksBeforeChanges ? approvalDefaults(rules, named) : {}),
  };
  const skill: Partial<typeof OPENCODE_SKILL_DEFAULTS> = Object.fromEntries(
    Object.entries(OPENCODE_SKILL_DEFAULTS).filter(([id]) => !named(rules.skills, id)),
  );
  const hasRules = Object.keys(tools).length > 0 || Object.keys(skill).length > 0;
  if (!hasRules && !webSearch) return null;
  return {
    ...(hasRules ? { permission: { ...tools, ...(Object.keys(skill).length > 0 ? { skill } : {}) } } : {}),
    ...(webSearch ? { websearch: OPENCODE_WEB_SEARCH_DEFAULT } : {}),
  };
}

export function openCodeAgentDefaultsEnv(
  stateDirectory: string | undefined,
  env: NodeJS.ProcessEnv,
  cliVersion: string,
  approvals: "provider-asks" | "confined",
  home = homedir(),
): Record<string, string> {
  if (!stateDirectory || env.OPENCODE_CONFIG?.trim()) return {};
  const rules = readUserRules(env, home);
  const secondMajor = Number.parseInt(cliVersion, 10) >= 2;
  const webSearch = secondMajor && rules?.webSearch === false && hasWebSearchAnswer(env, home) === false;
  const asksBeforeChanges = secondMajor && approvals === "provider-asks";
  const ruleLayer = rules && defaultsLayer(rules, webSearch, asksBeforeChanges);
  const layer =
    rules && secondMajor
      ? { ...ruleLayer, experimental: { todo: true, ...latestExperimental(globalExperimentalFiles(env, home)) } }
      : ruleLayer;
  if (!layer) return {};
  const folder = join(stateDirectory, "opencode");
  const file = join(folder, asksBeforeChanges ? APPROVAL_DEFAULTS_FILE : DEFAULTS_FILE);
  const content = `${JSON.stringify(layer, null, 2)}\n`;
  try {
    if (readTextOrNull(file) !== content) {
      mkdirSync(folder, { recursive: true });
      const temporary = `${file}.${process.pid}.tmp`;
      writeFileSync(temporary, content);
      renameSync(temporary, file);
    }
  } catch (cause) {
    logger.warn("OpenBot could not write its OpenCode prompt rules.", toLogValue(cause));
    return {};
  }
  return { OPENCODE_CONFIG: file };
}

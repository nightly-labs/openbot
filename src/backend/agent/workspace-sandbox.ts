import { access, constants, lstat, readlink, realpath, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, isAbsolute, join, parse, resolve } from "node:path";
import { type AgentProviderId, type AgentSummary, workspaceAccessEnforced } from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { Effect, Schema } from "effect";
import { isMissingFileError } from "../file-errors";
import { isPathInside } from "../path-containment";

type SandboxedAgent = Pick<AgentSummary, "id" | "access" | "additionalFolders" | "provider" | "workspacePath">;

export function codexSandboxMode(agent: SandboxedAgent): "workspace-write" | "danger-full-access" {
  return workspaceAccessEnforced(agent) ? "workspace-write" : "danger-full-access";
}

export type CodexApprovalPolicy = "untrusted" | "on-request";

export function codexApprovalPolicy(agent: Pick<AgentSummary, "access">, asksFirst: boolean): CodexApprovalPolicy {
  return asksFirst && !workspaceAccessEnforced(agent) ? "untrusted" : "on-request";
}

const foundFolders = new Map<string, boolean>();
const unwritableFolders = new Set<string>();

type FolderAgent = Pick<AgentSummary, "id" | "additionalFolders">;

let channelFoldersOf: (agentId: string) => readonly string[] = () => [];

export function setChannelFolderSource(source: (agentId: string) => readonly string[]): void {
  channelFoldersOf = source;
}

export function effectiveAgentFolders(agent: FolderAgent): string[] {
  const own = agent.additionalFolders ?? [];
  return [...own, ...channelFoldersOf(agent.id).filter((folder) => !own.includes(folder))];
}

export const checkAgentFolders = Effect.fn("checkAgentFolders")(function* (agent: FolderAgent) {
  const folders = effectiveAgentFolders(agent);
  const found = yield* Effect.promise(() =>
    Promise.all(
      folders.map((folder) =>
        stat(folder).then(
          (stats) => stats.isDirectory(),
          () => false,
        ),
      ),
    ),
  );
  for (const [index, folder] of folders.entries()) foundFolders.set(folder, found[index] === true);
  if (process.platform !== "linux") return;
  const writable = yield* Effect.promise(() => Promise.all(folders.map(isWritableFolder)));
  for (const [index, folder] of folders.entries()) {
    if (writable[index]) unwritableFolders.delete(folder);
    else unwritableFolders.add(folder);
  }
});

const isWritableFolder = (folder: string) =>
  access(folder, constants.W_OK).then(
    () => true,
    () => false,
  );

export function unwritableAgentFolders(agent: FolderAgent): string[] {
  return existingAgentFolders(agent).filter((folder) => unwritableFolders.has(folder));
}

export function existingAgentFolders(agent: FolderAgent): string[] {
  return effectiveAgentFolders(agent).filter((folder) => foundFolders.get(folder) === true);
}

export function workspaceWritableRoots(
  agent: Pick<AgentSummary, "id" | "additionalFolders" | "workspacePath">,
  sharedRoot: string,
) {
  return [agent.workspacePath, sharedRoot, ...existingAgentFolders(agent)];
}

export function workspaceExcludedFolders(agent: Pick<AgentSummary, "access" | "excludedFolders">): string[] {
  return workspaceAccessEnforced(agent) ? (agent.excludedFolders ?? []) : [];
}

export function confinedWritesAllowed(
  agent: Pick<AgentSummary, "id" | "access" | "additionalFolders" | "excludedFolders" | "workspacePath">,
  sharedRoot: string,
  paths: readonly string[],
): boolean {
  if (!workspaceAccessEnforced(agent) || paths.length === 0) return false;
  const roots = workspaceWritableRoots(agent, sharedRoot);
  const excluded = workspaceExcludedFolders(agent);
  return paths.every(
    (path) =>
      isAbsolute(path) &&
      roots.some((root) => isPathInside(root, path)) &&
      !excluded.some((folder) => isPathInside(folder, path)),
  );
}

export type CodexSandboxPolicy =
  | { type: "dangerFullAccess" }
  | {
      type: "workspaceWrite";
      writableRoots: string[];
      networkAccess: boolean;
      excludeTmpdirEnvVar: boolean;
      excludeSlashTmp: boolean;
    };

export function workspaceTemporaryPaths(platform: NodeJS.Platform = process.platform): string[] {
  return [...new Set(platform === "win32" ? [tmpdir()] : ["/tmp", tmpdir()])];
}

export function agentWriteAreas(
  agents: readonly Pick<AgentSummary, "id" | "access" | "additionalFolders" | "workspacePath">[],
  sharedRoot: string,
): string[] {
  return [
    ...new Set([
      sharedRoot,
      ...workspaceTemporaryPaths(),
      ...agents
        .filter(workspaceAccessEnforced)
        .flatMap((agent) => [agent.workspacePath, ...effectiveAgentFolders(agent)]),
    ]),
  ];
}

const fixedRealPaths = Effect.fn("fixedRealPaths")(function* (paths: readonly string[], writeAreas: readonly string[]) {
  const areas = yield* realWriteAreas(paths, writeAreas);
  return yield* Effect.forEach(paths, (path) => fixedRealPath(path, areas), { concurrency: "unbounded" });
});

export const sandboxWritePaths = Effect.fn("sandboxWritePaths")(function* (
  paths: readonly string[],
  writeAreas: readonly string[],
) {
  const resolved = yield* fixedRealPaths(paths, writeAreas);
  return [
    ...new Set(
      paths.flatMap((path, index) => {
        const real = resolved[index];
        return real ? [path, real] : [path];
      }),
    ),
  ];
});

export const linkSafeRealPaths = Effect.fn("linkSafeRealPaths")(function* (
  paths: readonly string[],
  writeAreas: readonly string[],
) {
  return (yield* fixedRealPaths(paths, writeAreas)).filter((path) => path !== null);
});

const realWriteAreas = (paths: readonly string[], writeAreas: readonly string[]) =>
  Effect.forEach([...new Set([...writeAreas, ...paths])], realOrResolved, { concurrency: "unbounded" });

export class WorkspaceLinkRefused extends Schema.TaggedError<WorkspaceLinkRefused>()("WorkspaceLinkRefused", {
  cause: Schema.Defect(),
}) {}

const linkFreePaths = Effect.fn("linkFreePaths")(function* (paths: readonly string[], writeAreas: readonly string[]) {
  const areas = yield* realWriteAreas(paths, writeAreas);
  return yield* Effect.forEach(paths, (path) => linkFreePath(path, areas), { concurrency: "unbounded" });
});

const linkFreePath = Effect.fn("linkFreePath")(function* (path: string, areas: readonly string[]) {
  const real = yield* fixedRealPath(path, areas);
  if (real !== null) return real;
  if ((yield* realOrResolved(path)) === resolve(path)) return path;
  return yield* Effect.fail(
    new WorkspaceLinkRefused({ cause: new Error(sourceText("error.agent.codexSandboxLinkRefused")) }),
  );
});

type WorkspaceAgent = Pick<AgentSummary, "id" | "access" | "additionalFolders" | "workspacePath">;

const codexNeedsLinkFreeRoots = (agent: Pick<AgentSummary, "access">, provider: AgentProviderId) =>
  provider === "codex" && process.platform === "darwin" && workspaceAccessEnforced(agent);

export const providerWorkspace = Effect.fn("providerWorkspace")(function* (
  agent: WorkspaceAgent,
  provider: AgentProviderId,
  sharedRoot: string,
  writeAreas: readonly string[],
) {
  const given =
    provider === "codex" ? codexWritableRoots(agent, sharedRoot) : workspaceWritableRoots(agent, sharedRoot);
  const roots = codexNeedsLinkFreeRoots(agent, provider) ? yield* linkFreePaths(given, writeAreas) : given;
  return { cwd: roots[0] ?? agent.workspacePath, sharedRoot: roots[1] ?? sharedRoot, runtimeWorkspaceRoots: roots };
});

const MAX_LINKS = 40;

const fixedRealPath = Effect.fn("fixedRealPath")(function* (path: string, areas: readonly string[]) {
  if (!isAbsolute(path)) return null;
  let real = parse(path).root;
  const pending = pathNames(path.slice(real.length));
  let links = 0;
  for (let name = pending.shift(); name !== undefined; name = pending.shift()) {
    if (name === ".") continue;
    if (name === "..") {
      real = dirname(real);
      continue;
    }
    const next = join(real, name);
    const entry = yield* pathEntry(next);
    if (entry.kind === "missing") return resolve(next, ...pending);
    if (entry.kind === "unknown") return null;
    if (entry.kind === "entry") {
      real = next;
      continue;
    }
    links += 1;
    if (links > MAX_LINKS || (yield* insideWriteArea(real, areas))) return null;
    const targetRoot = isAbsolute(entry.target) ? parse(entry.target).root : "";
    if (targetRoot) real = targetRoot;
    pending.unshift(...pathNames(entry.target.slice(targetRoot.length)));
  }
  return real;
});

type PathEntry = { kind: "missing" | "unknown" | "entry" } | { kind: "link"; target: string };

const pathEntry = Effect.fn("pathEntry")(function* (path: string) {
  const info = yield* Effect.tryPromise(() => lstat(path)).pipe(
    Effect.catch((error) => Effect.succeed(isMissingFileError(error.cause) ? ("missing" as const) : null)),
  );
  if (info === "missing") return { kind: "missing" } satisfies PathEntry;
  if (info === null) return { kind: "unknown" } satisfies PathEntry;
  if (!info.isSymbolicLink()) return { kind: "entry" } satisfies PathEntry;
  const target = yield* Effect.tryPromise(() => readlink(path)).pipe(Effect.catch(() => Effect.succeed(null)));
  return target === null ? ({ kind: "unknown" } satisfies PathEntry) : ({ kind: "link", target } satisfies PathEntry);
});

const insideWriteArea = Effect.fn("insideWriteArea")(function* (path: string, areas: readonly string[]) {
  const real = yield* realOrResolved(path);
  return areas.some((area) => isPathInside(area, path) || isPathInside(area, real));
});

const realOrResolved = (path: string) =>
  Effect.tryPromise(() => realpath(path)).pipe(Effect.catch(() => Effect.succeed(resolve(path))));

function pathNames(path: string): string[] {
  return path.split(process.platform === "win32" ? /[\\/]/ : "/").filter((name) => name !== "");
}

const sandboxWritableRoots = (
  agent: SandboxedAgent,
  provider: AgentProviderId,
  sharedRoot: string,
  writeAreas: readonly string[],
  workspaceRoots: readonly string[] | undefined,
) =>
  codexNeedsLinkFreeRoots(agent, provider)
    ? (workspaceRoots
        ? Effect.succeed([...workspaceRoots])
        : providerWorkspace(agent, provider, sharedRoot, writeAreas).pipe(
            Effect.map(({ runtimeWorkspaceRoots }) => runtimeWorkspaceRoots),
          )
      ).pipe(Effect.map((roots) => [...new Set(roots)]))
    : sandboxWritePaths(
        provider === "codex" ? codexWritableRoots(agent, sharedRoot) : workspaceWritableRoots(agent, sharedRoot),
        writeAreas,
      );

function codexWritableRoots(agent: WorkspaceAgent, sharedRoot: string): string[] {
  return [
    agent.workspacePath,
    sharedRoot,
    ...existingAgentFolders(agent).filter((folder) => !unwritableFolders.has(folder)),
  ];
}

export const codexSandboxPolicy = Effect.fn("codexSandboxPolicy")(function* (
  agent: SandboxedAgent,
  provider: AgentProviderId,
  sharedRoot: string,
  writeAreas: readonly string[],
  workspaceRoots?: readonly string[],
  networkAccess = true,
): Effect.fn.Return<CodexSandboxPolicy, WorkspaceLinkRefused> {
  if (!workspaceAccessEnforced(agent)) return { type: "dangerFullAccess" };
  return {
    type: "workspaceWrite",
    writableRoots: yield* sandboxWritableRoots(agent, provider, sharedRoot, writeAreas, workspaceRoots),
    networkAccess,
    excludeTmpdirEnvVar: false,
    excludeSlashTmp: false,
  };
});

export type CodexSandboxConfig = { sandbox_workspace_write?: { writable_roots: string[]; network_access: boolean } };

export const codexSandboxConfig = Effect.fn("codexSandboxConfig")(function* (
  agent: SandboxedAgent,
  sharedRoot: string,
  writeAreas: readonly string[],
  workspaceRoots?: readonly string[],
  networkAccess = true,
): Effect.fn.Return<CodexSandboxConfig, WorkspaceLinkRefused> {
  if (!workspaceAccessEnforced(agent)) return {};
  return {
    sandbox_workspace_write: {
      writable_roots: yield* sandboxWritableRoots(agent, "codex", sharedRoot, writeAreas, workspaceRoots),
      network_access: networkAccess,
    },
  };
});

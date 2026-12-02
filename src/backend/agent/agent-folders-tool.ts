import { isAbsolute } from "node:path";
import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import {
  AGENT_FOLDER_LIMIT,
  type AgentFolderChange,
  type AgentFolderCoverage,
  type AgentFolderRefusal,
  type AgentSummary,
} from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import { z } from "zod";
import type { DynamicToolCallParams } from "../protocol";
import type { ToolApprovalDecision } from "./attention-registry";
import { type OpenBotToolResponse, openBotToolFailure, openBotToolResult } from "./routine-tools";
import { ToolOperationFailed } from "./tool-operation";

export type AgentFolderCheck =
  | { outcome: "ready"; path: string }
  | { outcome: "covered"; path: string; coverage: AgentFolderCoverage }
  | { outcome: "refused"; path: string; refusal: AgentFolderRefusal };

export interface AgentFolderGrants {
  check(agentId: string | null, paths: readonly string[]): Promise<AgentFolderCheck[]>;
  add(agentId: string, path: string): Promise<AgentFolderChange>;
}

const FOLDER_PATH_MAX = 4_096;

export const agentFoldersArgument = z
  .array(
    z
      .string()
      .trim()
      .min(1)
      .max(FOLDER_PATH_MAX)
      .refine(isAbsolute, "Use the absolute path of the folder on the computer that runs OpenBot."),
  )
  .min(1)
  .max(AGENT_FOLDER_LIMIT)
  .refine((paths) => new Set(paths).size === paths.length, "Pass each folder once.");

export const addAgentFoldersToolSchema = z.strictObject({
  agentId: z
    .string()
    .trim()
    .min(1)
    .max(INPUT_LIMITS.identifier)
    .describe("Id from list_agents. Omit it to add the folders to yourself.")
    .optional(),
  folders: agentFoldersArgument.describe("Absolute paths of folders on the computer that runs OpenBot."),
});

export interface AgentFolderToolRequest {
  folders: AgentFolderGrants | null;
  requestedByPerson: boolean;
  requestersCanAdminister: boolean;
  approve(reason: string): Effect.Effect<ToolApprovalDecision, ToolOperationFailed>;
}

export interface AgentFolderNote {
  path: string;
  outcome: "covered" | "refused";
  reason: string;
}

function coverageReason(coverage: AgentFolderCoverage): string {
  switch (coverage.reason) {
    case "already-added":
      return "The agent already has this folder.";
    case "in-workspace":
      return "It is in the agent's workspace, which the agent can already change.";
    case "in-shared":
      return "It is in the shared folder, which all agents can already change.";
    case "in-folder":
      return `It is in ${coverage.folder}, which the agent already has.`;
  }
}

function refusalReason(refusal: AgentFolderRefusal): string {
  switch (refusal) {
    case "missing":
      return "No folder is at this path on the computer that runs OpenBot.";
    case "protected":
      return "It holds OpenBot data or the files of other agents.";
    case "limit":
      return `An agent can have at most ${AGENT_FOLDER_LIMIT} folders.`;
  }
}

export function agentFolderNote(result: AgentFolderCheck | AgentFolderChange): AgentFolderNote | null {
  if (result.outcome === "covered")
    return { path: result.path, outcome: "covered", reason: coverageReason(result.coverage) };
  if (result.outcome === "refused")
    return { path: result.path, outcome: "refused", reason: refusalReason(result.refusal) };
  return null;
}

export type FolderGrantPlan =
  | { kind: "answer"; response: OpenBotToolResponse }
  | { kind: "granted"; folders: AgentFolderGrants; paths: string[]; notes: AgentFolderNote[] };

function requestRefusal(request: AgentFolderToolRequest): string | null {
  if (request.requestedByPerson) return null;
  return request.requestersCanAdminister
    ? "Only a person's message, in your OpenBot chat or a thread they opened, can give an agent folders. Tell the user that they can add them in the agent's settings, Folders."
    : "A server member who is not an owner or admin sent this request. Only an owner or admin can give an agent folders. Tell the user to ask an owner or admin of the server.";
}

export const planAgentFolderGrant = Effect.fn("AgentFoldersTool.plan")(function* (
  agentId: string | null,
  paths: readonly string[],
  card: (folders: string) => string,
  request: AgentFolderToolRequest,
): Effect.fn.Return<FolderGrantPlan, ToolOperationFailed> {
  const folders = request.folders;
  if (!folders)
    return { kind: "answer", response: openBotToolFailure("This OpenBot cannot give agents folders.") } as const;
  const refusal = requestRefusal(request);
  if (refusal) return { kind: "answer", response: openBotToolFailure(refusal) } as const;
  const checks = yield* Effect.tryPromise({
    try: () => folders.check(agentId, paths),
    catch: (cause) => new ToolOperationFailed({ cause }),
  });
  const notes = checks.flatMap((check) => agentFolderNote(check) ?? []);
  const refused = notes.filter((note) => note.outcome === "refused");
  if (refused.length > 0)
    return {
      kind: "answer",
      response: openBotToolFailure(
        `Nothing changed. ${refused.map((note) => `${note.path}: ${note.reason}`).join(" ")} Remove these folders and retry.`,
      ),
    } as const;
  const ready = checks.flatMap((check) => (check.outcome === "ready" ? [check.path] : []));
  if (ready.length === 0) return { kind: "granted", folders, paths: [], notes } as const;
  const decision = yield* request.approve(card(ready.join(", ")));
  if (decision === "cancel")
    return {
      kind: "answer",
      response: openBotToolResult({ status: "cancelled", next: "Nobody answered the card, so nothing changed." }),
    } as const;
  if (decision !== "accept")
    return {
      kind: "answer",
      response: openBotToolResult({
        status: "declined",
        next: "The user selected Deny, so nothing changed. Do not add these folders another way, and do not ask again for this request.",
      }),
    } as const;
  return { kind: "granted", folders, paths: ready, notes } as const;
});

export const grantAgentFolders = Effect.fn("AgentFoldersTool.grant")(function* (
  folders: AgentFolderGrants,
  agentId: string,
  paths: readonly string[],
): Effect.fn.Return<{ added: string[]; replaced: string[]; notes: AgentFolderNote[] }, ToolOperationFailed> {
  const added: string[] = [];
  const replaced: string[] = [];
  const notes: AgentFolderNote[] = [];
  for (const path of paths) {
    const change = yield* Effect.tryPromise({
      try: () => folders.add(agentId, path),
      catch: (cause) => new ToolOperationFailed({ cause }),
    });
    const note = agentFolderNote(change);
    if (note) notes.push(note);
    else if (change.outcome === "added") {
      added.push(change.path);
      replaced.push(...change.replaced);
    }
  }
  return {
    added: added.filter((path) => !replaced.includes(path)),
    replaced: replaced.filter((path) => !added.includes(path)),
    notes,
  };
});

export interface AddAgentFoldersToolOptions extends AgentFolderToolRequest {
  listAgents(): AgentSummary[];
}

export const handleAddAgentFoldersTool = Effect.fn("AgentFoldersTool.add")(
  function* (
    params: DynamicToolCallParams,
    senderAgentId: string,
    options: AddAgentFoldersToolOptions,
  ): Effect.fn.Return<OpenBotToolResponse, ToolOperationFailed> {
    const args = addAgentFoldersToolSchema.parse(params.arguments, { reportInput: true });
    const agentId = args.agentId ?? senderAgentId;
    const agent = options.listAgents().find((candidate) => candidate.id === agentId);
    if (!agent) return openBotToolFailure(sourceText("error.agent.unknown", { id: agentId }));
    const plan = yield* planAgentFolderGrant(
      agent.id,
      args.folders,
      (folders) => sourceText("status.agent.addFolders", { agent: agent.name, folders }),
      options,
    );
    if (plan.kind === "answer") return plan.response;
    const { added, replaced, notes } = yield* grantAgentFolders(plan.folders, agent.id, plan.paths);
    return openBotToolResult({
      status: added.length > 0 ? "changed" : "unchanged",
      added,
      ...(replaced.length > 0 ? { replacedByParentFolder: replaced } : {}),
      ...(plan.notes.length + notes.length > 0 ? { notAdded: [...plan.notes, ...notes] } : {}),
      ...(added.length > 0 ? { next: "The agent can change files in the added folders from its next turn." } : {}),
    });
  },
  Effect.catchDefect((cause) => Effect.fail(new ToolOperationFailed({ cause }))),
);

import { createHash } from "node:crypto";
import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import {
  type AgentSummary,
  AVATAR_HUES,
  CHANNEL_ICON_NAMES,
  type Channel,
  type ChannelDraft,
  isAvatarHue,
} from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import { z } from "zod";
import type { ChannelService } from "../channel-service";
import type { DynamicToolCallParams } from "../protocol";
import { type AvatarImageDecoder, loadAvatarFile } from "./avatar-file";
import { profileToolErrorMessage } from "./profile-tools";
import { openBotToolResult } from "./routine-tools";
import { toolCallIdempotencyKey } from "./tool-call-idempotency";
import { ToolOperationFailed, toToolOperationFailed } from "./tool-operation";
import { unknownAgentMessage } from "./unknown-agent";

export const CHANNEL_AGENT_TOOL_NAMES: ReadonlySet<string> = new Set([
  "create_channel",
  "update_channel",
  "delete_channel",
]);

const agentId = z.string().trim().min(1).max(INPUT_LIMITS.identifier);
const agentIds = z
  .array(agentId)
  .max(INPUT_LIMITS.hostAgents)
  .refine((ids) => new Set(ids).size === ids.length, "Pass each agent id once.");

const channelFields = {
  name: z.string().trim().min(1).max(INPUT_LIMITS.agentName).describe("The channel name the sidebar shows."),
  title: z.string().trim().max(INPUT_LIMITS.agentTitle).describe("A short line under the name."),
  instructions: z
    .string()
    .trim()
    .max(INPUT_LIMITS.agentDescription)
    .describe("What the channel is for and how its members work. Every member reads it."),
  isolated: z.boolean().describe("true: memories made in the channel stay in the channel."),
  icon: z.strictObject({
    name: z.enum(CHANNEL_ICON_NAMES),
    hue: z
      .number()
      .int()
      .refine(isAvatarHue, "Invalid hue.")
      .describe(`One of ${AVATAR_HUES.join(", ")}.`),
  }),
  imagePath: z.string().trim().min(1).max(INPUT_LIMITS.path),
};

const ICON_TEXT = "The channel picture: an icon on a colour. It replaces an image.";
const IMAGE_TEXT =
  "The channel picture: a PNG, JPEG, or WebP file up to 512 KB, absolute or relative to your workspace.";

export const listChannelsToolSchema = z.object({
  archived: z.boolean().describe("true lists the archived channels instead of the open ones.").optional(),
});

export const createChannelToolSchema = z
  .strictObject({
    name: channelFields.name,
    title: channelFields.title.optional(),
    instructions: channelFields.instructions.optional(),
    memberAgentIds: agentIds.min(1).describe("Ids from openbot.list_agents of the agents in the channel."),
    leadAgentId: agentId
      .describe("The member that routes requests that name no member. Omit it for the first member.")
      .optional(),
    isolated: channelFields.isolated.optional(),
    icon: channelFields.icon.describe(ICON_TEXT).optional(),
    imagePath: channelFields.imagePath.describe(IMAGE_TEXT).optional(),
  })
  .refine((args) => args.icon === undefined || args.imagePath === undefined, "Use icon or imagePath, not both.");

export const updateChannelToolSchema = z
  .strictObject({
    channelId: z.string().trim().min(1).max(INPUT_LIMITS.identifier).describe("Id from openbot.list_channels."),
    name: channelFields.name.optional(),
    title: channelFields.title.optional(),
    instructions: channelFields.instructions.optional(),
    addMemberAgentIds: agentIds.describe("Ids from openbot.list_agents of the agents to add.").optional(),
    removeMemberAgentIds: agentIds
      .describe("Ids of the members to remove. Their open tasks in the channel stop.")
      .optional(),
    leadAgentId: agentId.nullable().describe("A member to make the lead, or null for no lead.").optional(),
    isolated: channelFields.isolated.optional(),
    icon: channelFields.icon.nullable().describe(`${ICON_TEXT} null removes it.`).optional(),
    imagePath: channelFields.imagePath.nullable().describe(`${IMAGE_TEXT} null removes it.`).optional(),
    archived: z
      .boolean()
      .describe("true archives the channel; it fails while a task runs there. false brings it back.")
      .optional(),
  })
  .refine(
    (args) => args.icon === undefined || args.icon === null || args.imagePath === undefined,
    "Use icon or imagePath, not both.",
  )
  .refine(
    ({ channelId: _channelId, ...change }) => Object.values(change).some((value) => value !== undefined),
    "At least one channel change is required.",
  );

export const deleteChannelToolSchema = z.strictObject({
  channelId: z.string().trim().min(1).max(INPUT_LIMITS.identifier).describe("Id from openbot.list_channels."),
});

const CREATE_CHANNEL_FIELDS = Object.keys(createChannelToolSchema.shape);
const UPDATE_CHANNEL_FIELDS = Object.keys(updateChannelToolSchema.shape);
const DELETE_CHANNEL_FIELDS = Object.keys(deleteChannelToolSchema.shape);
const ICON_FIELDS = Object.keys(channelFields.icon.shape);

export function channelAgentToolErrorMessage(tool: string, error: unknown): string {
  return profileToolErrorMessage(error, (path) => {
    if (path.length === 0) {
      const fields =
        tool === "create_channel"
          ? CREATE_CHANNEL_FIELDS
          : tool === "delete_channel"
            ? DELETE_CHANNEL_FIELDS
            : UPDATE_CHANNEL_FIELDS;
      return `Remove the fields that ${tool} does not take. It takes: ${fields.join(", ")}.`;
    }
    if (path.length === 1 && path[0] === "icon")
      return `Remove the fields that icon does not take. It takes: ${ICON_FIELDS.join(", ")}.`;
    return `Remove the fields that ${path.map(String).join(".")} does not take.`;
  });
}

type CreateChannelArgs = z.infer<typeof createChannelToolSchema>;
type UpdateChannelArgs = z.infer<typeof updateChannelToolSchema>;

const UNKNOWN_CHANNEL = "No channel has that channelId. Call openbot.list_channels.";
const OWN_CHANNEL_IN_TASK =
  "update_channel does not change the channel of your current task. For this channel, use channel_add_member, channel_remove_member and channel_set_instructions.";
const OWN_CHANNEL_DELETE =
  "delete_channel does not delete the channel of your current task. Let its work finish; the channel can be deleted from your own chat afterwards.";
const CHANNEL_HAS_UNFINISHED_WORK =
  "The channel has unfinished tasks. Wait until they finish or cancel them, then delete it.";
const CHANNEL_TASK_DONE_STATES: ReadonlySet<string> = new Set(["completed", "cancelled"]);

function requireAvailable(agents: readonly AgentSummary[], id: string): AgentSummary {
  const agent = agents.find((candidate) => candidate.id === id);
  if (!agent) throw new Error(unknownAgentMessage(id, agents));
  return agent;
}

function requireMemberCount(count: number): void {
  if (count > INPUT_LIMITS.hostAgents) throw new Error(`A channel has at most ${INPUT_LIMITS.hostAgents} members.`);
}

function channelIcon(icon: ChannelDraft["icon"]): Pick<ChannelDraft, "icon"> {
  return icon === undefined ? {} : { icon };
}

function createdChannelDraft(args: CreateChannelArgs, agents: readonly AgentSummary[]): ChannelDraft {
  for (const id of args.memberAgentIds) requireAvailable(agents, id);
  const leadAgentId = args.leadAgentId ?? args.memberAgentIds[0] ?? null;
  if (leadAgentId !== null && !args.memberAgentIds.includes(leadAgentId))
    throw new Error("leadAgentId must be one of memberAgentIds.");
  return {
    name: args.name,
    title: args.title ?? "",
    instructions: args.instructions ?? "",
    members: args.memberAgentIds.map((id) => ({ agentId: id })),
    leadAgentId,
    ...(args.isolated === undefined ? {} : { isolated: args.isolated }),
    ...channelIcon(args.icon),
  };
}

function updatedChannelDraft(
  stored: Channel | null,
  args: UpdateChannelArgs,
  agents: readonly AgentSummary[],
): ChannelDraft {
  if (!stored) throw new Error(UNKNOWN_CHANNEL);
  const removed = new Set(args.removeMemberAgentIds ?? []);
  const kept = stored.members.filter((member) => !removed.has(member.agentId));
  const added = (args.addMemberAgentIds ?? [])
    .filter((id) => !removed.has(id) && !kept.some((member) => member.agentId === id))
    .map((id) => ({ agentId: requireAvailable(agents, id).id }));
  const members = [...kept, ...added];
  requireMemberCount(members.length);
  const leadAgentId =
    args.leadAgentId !== undefined
      ? args.leadAgentId
      : stored.leadAgentId !== null && removed.has(stored.leadAgentId)
        ? null
        : stored.leadAgentId;
  if (leadAgentId !== null && !members.some((member) => member.agentId === leadAgentId))
    throw new Error("leadAgentId must be a member of the channel after this change.");
  return {
    name: args.name ?? stored.name,
    title: args.title ?? stored.title,
    instructions: args.instructions ?? stored.instructions,
    members,
    leadAgentId,
    ...(args.isolated === undefined ? {} : { isolated: args.isolated }),
    ...channelIcon(args.icon),
  };
}

function createdChannelId(params: { threadId: string; turnId: string; callId: string }): string {
  const hex = createHash("sha256")
    .update(`create_channel:${toolCallIdempotencyKey(params)}`)
    .digest("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-8${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

function channelResult(channel: Channel, agents: readonly AgentSummary[]) {
  const name = (id: string) => agents.find((agent) => agent.id === id)?.name ?? id;
  return {
    id: channel.id,
    name: channel.name,
    title: channel.title,
    instructions: channel.instructions,
    members: channel.members.map((member) => ({ agentId: member.agentId, name: name(member.agentId) })),
    leadAgentId: channel.leadAgentId,
    isolated: channel.isolated === true,
    icon: channel.icon ?? null,
    hasImage: Boolean(channel.imageUrl),
    archived: channel.archived,
  };
}

export interface ChannelAgentToolDependencies {
  channels: ChannelService;
  listAgents(): AgentSummary[];
  decodeAvatar: AvatarImageDecoder | null;
  taskChannelId?: string | null;
}

export const handleChannelAgentTool = Effect.fn("ChannelAgentTool.handle")(function* (
  params: DynamicToolCallParams,
  senderAgentId: string,
  dependencies: ChannelAgentToolDependencies,
) {
  const { channels, listAgents, decodeAvatar, taskChannelId } = dependencies;
  const agents = listAgents();
  const sender = agents.find((agent) => agent.id === senderAgentId);
  if (!sender) throw new Error("The calling agent no longer exists.");
  const operationId = toolCallIdempotencyKey(params);
  const picture = (path: string | null | undefined) =>
    path === undefined || path === null
      ? Effect.succeed(path)
      : loadAvatarFile(path, sender.workspacePath, decodeAvatar).pipe(toToolOperationFailed);
  const removeImage = (channel: Channel) =>
    channel.imageUrl ? channels.setImage(channel.id, null) : Effect.succeed(channel);

  if (params.tool === "create_channel") {
    const args = createChannelToolSchema.parse(params.arguments, { reportInput: true });
    const image = yield* picture(args.imagePath);
    const channelId = createdChannelId(params);
    let channel = yield* channels.agentSave({ channelId, operationId, agentId: senderAgentId, create: true }, () =>
      createdChannelDraft(args, listAgents()),
    );
    if (image)
      channel = yield* channels.setImage(channelId, image).pipe(
        Effect.mapError(
          () =>
            new ToolOperationFailed({
              cause: new Error(
                `Channel ${channelId} was created, but its picture was not saved. To try again, call openbot.update_channel with that channelId and imagePath.`,
              ),
            }),
        ),
      );
    return openBotToolResult({ status: "created", channel: channelResult(channel, agents) });
  }

  if (params.tool === "delete_channel") {
    const args = deleteChannelToolSchema.parse(params.arguments, { reportInput: true });
    if (args.channelId === taskChannelId) throw new Error(OWN_CHANNEL_DELETE);
    if (!channels.store.exists(args.channelId)) throw new Error(UNKNOWN_CHANNEL);
    if (channels.store.tasks(args.channelId).some((task) => !CHANNEL_TASK_DONE_STATES.has(task.state)))
      throw new Error(CHANNEL_HAS_UNFINISHED_WORK);
    yield* channels.deleteChannel(args.channelId);
    return openBotToolResult({ status: "deleted", channelId: args.channelId });
  }

  const args = updateChannelToolSchema.parse(params.arguments, { reportInput: true });
  const { channelId, archived, imagePath, ...draftChange } = args;
  if (channelId === taskChannelId) throw new Error(OWN_CHANNEL_IN_TASK);
  const image = yield* picture(imagePath);
  if (!channels.store.exists(channelId)) throw new Error(UNKNOWN_CHANNEL);
  const actor = channels.agentActor(senderAgentId);
  const changesDraft = Object.values(draftChange).some((value) => value !== undefined);
  const stored = channels.store.get(channelId);
  if (archived === true && !stored.archived && channels.store.tasks(channelId).some((task) => task.state === "running"))
    throw new Error(sourceText("error.backend.channelArchiveRunning"));
  if (archived === false && stored.archived) {
    if (changesDraft) updatedChannelDraft(stored, args, agents);
    yield* channels.command({ type: "restore", operationId: `${operationId}:restore`, channelId }, actor);
  }
  let channel = changesDraft
    ? yield* channels.agentSave({ channelId, operationId, agentId: senderAgentId, create: false }, (stored) =>
        updatedChannelDraft(stored, args, listAgents()),
      )
    : channels.store.get(channelId);
  if (image) channel = yield* channels.setImage(channelId, image);
  else if (image === null || (args.icon !== undefined && args.icon !== null)) channel = yield* removeImage(channel);
  if (archived === true && !channel.archived)
    channel = yield* channels.command({ type: "archive", operationId: `${operationId}:archive`, channelId }, actor);
  return openBotToolResult({ status: "updated", channel: channelResult(channel, agents) });
});

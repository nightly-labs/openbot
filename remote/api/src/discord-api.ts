import {
  DISCORD_CUSTOM_ID_PREFIX,
  DISCORD_EMBED_LIMITS,
  DISCORD_EMBED_TEXT_LIMIT,
  DISCORD_EMBEDS_LIMIT,
  DISCORD_FORUM_TAGS_LIMIT,
  DISCORD_LIST_CHANNELS_LIMIT,
  DISCORD_LIST_MESSAGES_LIMIT,
  DISCORD_MESSAGE_TEXT_LIMIT,
  DISCORD_POST_TAGS_LIMIT,
  DISCORD_ROLES_LIMIT,
  DISCORD_THREAD_NAME_LIMIT,
  type DiscordApiErrorCode,
  type DiscordApiRequest,
  type DiscordButton,
  type DiscordChannelList,
  type DiscordChannelSummary,
  type DiscordForumTags,
  type DiscordHistoryMessage,
  type DiscordRoleSummary,
  discordEmbedTextLength,
} from "@openbot/contracts/signal-protocol/discord-api";
import { Effect, Schema } from "effect";
import { z } from "zod";
import { type DiscordState, discordAuthorName, mentionsOpenBot, messageBody } from "./discord-events";

const snowflakeSchema = z.string().regex(/^[0-9]{1,20}$/u);
const contentSchema = z.string().min(1).max(DISCORD_MESSAGE_TEXT_LIMIT);
const buttonSchema = z.strictObject({
  customId: z.string().max(100).startsWith(DISCORD_CUSTOM_ID_PREFIX),
  label: z.string().min(1).max(80),
  style: z.enum(["primary", "secondary", "success", "danger"]),
});
const buttonsSchema = z.array(buttonSchema).max(5);
const embedUrlSchema = z.url({ protocol: /^https?$/u }).max(DISCORD_EMBED_LIMITS.url);
const embedTextSchema = (max: number) => z.string().trim().min(1).max(max);
const embedSchema = z
  .strictObject({
    title: embedTextSchema(DISCORD_EMBED_LIMITS.title).optional(),
    description: embedTextSchema(DISCORD_EMBED_LIMITS.description).optional(),
    url: embedUrlSchema.optional(),
    color: z.int().min(0).max(0xffffff).optional(),
    timestamp: z.iso.datetime({ offset: true }).optional(),
    author: z
      .strictObject({
        name: embedTextSchema(DISCORD_EMBED_LIMITS.authorName),
        url: embedUrlSchema.optional(),
        icon_url: embedUrlSchema.optional(),
      })
      .optional(),
    footer: z
      .strictObject({ text: embedTextSchema(DISCORD_EMBED_LIMITS.footerText), icon_url: embedUrlSchema.optional() })
      .optional(),
    thumbnail: z.strictObject({ url: embedUrlSchema }).optional(),
    image: z.strictObject({ url: embedUrlSchema }).optional(),
    fields: z
      .array(
        z.strictObject({
          name: embedTextSchema(DISCORD_EMBED_LIMITS.fieldName),
          value: embedTextSchema(DISCORD_EMBED_LIMITS.fieldValue),
          inline: z.boolean().optional(),
        }),
      )
      .max(DISCORD_EMBED_LIMITS.fields)
      .optional(),
  })
  .refine((embed) =>
    Boolean(
      embed.title ||
        embed.description ||
        embed.author ||
        embed.footer ||
        embed.image ||
        embed.thumbnail ||
        embed.fields?.length,
    ),
  );
const embedsSchema = z
  .array(embedSchema)
  .min(1)
  .max(DISCORD_EMBEDS_LIMIT)
  .refine((embeds) => discordEmbedTextLength(embeds) <= DISCORD_EMBED_TEXT_LIMIT);

const discordApiRequestSchema = z.discriminatedUnion("op", [
  z
    .strictObject({
      op: z.literal("createMessage"),
      guildId: snowflakeSchema,
      channelId: snowflakeSchema,
      content: z.string().max(DISCORD_MESSAGE_TEXT_LIMIT),
      replyTo: snowflakeSchema.nullable(),
      buttons: buttonsSchema,
      embeds: embedsSchema.optional(),
    })
    .refine((request) => request.content.length > 0 || request.embeds !== undefined),
  z.strictObject({
    op: z.literal("editMessage"),
    guildId: snowflakeSchema,
    channelId: snowflakeSchema,
    messageId: snowflakeSchema,
    content: contentSchema,
    buttons: buttonsSchema,
  }),
  z.strictObject({
    op: z.literal("deleteMessage"),
    guildId: snowflakeSchema,
    channelId: snowflakeSchema,
    messageId: snowflakeSchema,
  }),
  z.strictObject({
    op: z.literal("react"),
    guildId: snowflakeSchema,
    channelId: snowflakeSchema,
    messageId: snowflakeSchema,
    emoji: z.string().min(1).max(64),
    on: z.boolean(),
  }),
  z.strictObject({
    op: z.literal("listMessages"),
    guildId: snowflakeSchema,
    channelId: snowflakeSchema,
    after: snowflakeSchema,
    limit: z.number().int().min(1).max(DISCORD_LIST_MESSAGES_LIMIT),
  }),
  z.strictObject({ op: z.literal("member"), guildId: snowflakeSchema, userId: snowflakeSchema }),
  z.strictObject({ op: z.literal("channel"), guildId: snowflakeSchema, channelId: snowflakeSchema }),
  z.strictObject({ op: z.literal("listChannels"), guildId: snowflakeSchema }),
  z.strictObject({ op: z.literal("listRoles"), guildId: snowflakeSchema }),
  z.strictObject({
    op: z.literal("interactionReply"),
    guildId: snowflakeSchema,
    interactionId: snowflakeSchema,
    content: contentSchema,
  }),
  z
    .strictObject({
      op: z.literal("updateThread"),
      guildId: snowflakeSchema,
      channelId: snowflakeSchema,
      name: z.string().trim().min(1).max(DISCORD_THREAD_NAME_LIMIT).optional(),
      locked: z.boolean().optional(),
      archived: z.boolean().optional(),
      pinned: z.boolean().optional(),
      appliedTags: z
        .array(snowflakeSchema)
        .max(DISCORD_POST_TAGS_LIMIT)
        .refine((tags) => new Set(tags).size === tags.length)
        .optional(),
    })
    .refine((request) => Object.keys(threadChanges(request)).length > 0),
  z.strictObject({ op: z.literal("deleteThread"), guildId: snowflakeSchema, channelId: snowflakeSchema }),
  z.strictObject({ op: z.literal("forumTags"), guildId: snowflakeSchema, channelId: snowflakeSchema }),
  z.strictObject({
    op: z.literal("memberPermissions"),
    guildId: snowflakeSchema,
    channelId: snowflakeSchema,
    userId: snowflakeSchema,
  }),
  z.strictObject({
    op: z.literal("upload"),
    guildId: snowflakeSchema,
    channelId: snowflakeSchema,
    replyTo: snowflakeSchema.nullable(),
    filename: z.string().regex(/^[^/\\\p{Cc}]{1,200}$/u),
    content: contentSchema.optional(),
  }),
]) satisfies z.ZodType<DiscordApiRequest>;

export function decodeDiscordApiRequest(value: unknown): DiscordApiRequest | null {
  const parsed = discordApiRequestSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

export interface DiscordUpload {
  name: string;
  data: Uint8Array;
  contentType: string | null;
}

export interface DiscordRestRequest {
  method: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  route: `/${string}`;
  query?: URLSearchParams;
  body?: unknown;
  files?: DiscordUpload[];
  auth?: boolean;
}

export class DiscordTransportError extends Schema.TaggedError<DiscordTransportError>()("DiscordTransportError", {
  status: Schema.Number,
  retryAfterMs: Schema.optional(Schema.Number),
}) {}

export interface DiscordTransport {
  request(input: DiscordRestRequest): Effect.Effect<unknown, DiscordTransportError>;
}

class DiscordApiFailure extends Schema.TaggedError<DiscordApiFailure>()("DiscordApiFailure", {
  status: Schema.Number,
  code: Schema.Literals([
    "unauthorized",
    "invalid_request",
    "unknown_guild",
    "forbidden",
    "not_found",
    "rate_limited",
    "discord_failed",
    "unavailable",
  ]),
  retryAfterMs: Schema.optional(Schema.Number),
}) {}

type DiscordApiResult =
  | { messageId: string }
  | { name: string }
  | { messages: DiscordHistoryMessage[] }
  | DiscordChannelList
  | { roles: DiscordRoleSummary[] }
  | { permissions: string }
  | DiscordForumTags
  | Record<string, never>;

export interface DiscordApi {
  call(request: DiscordApiRequest, file: DiscordUpload | null): Effect.Effect<DiscordApiResult, DiscordApiFailure>;
}

const createdMessageSchema = z.object({ id: snowflakeSchema });
const channelSchema = z.object({
  id: snowflakeSchema,
  guild_id: snowflakeSchema.optional(),
  name: z.string().nullish(),
});
const permissionsSchema = z.string().regex(/^[0-9]{1,30}$/u);
const overwriteSchema = z.object({
  id: snowflakeSchema,
  type: z.number().int(),
  allow: permissionsSchema,
  deny: permissionsSchema,
});
const guildChannelsSchema = z.array(
  z.object({
    id: snowflakeSchema,
    type: z.number().int(),
    name: z.string().nullish(),
    permission_overwrites: z.array(overwriteSchema).optional(),
  }),
);
const activeThreadsSchema = z.object({
  threads: z.array(
    z.object({
      id: snowflakeSchema,
      type: z.number().int(),
      parent_id: snowflakeSchema.nullish(),
      name: z.string().nullish(),
    }),
  ),
  members: z.array(z.object({ id: snowflakeSchema.optional() })).optional(),
});
const rolesSchema = z.array(z.object({ id: snowflakeSchema, permissions: permissionsSchema }));
const threadSchema = z.object({
  id: snowflakeSchema,
  guild_id: snowflakeSchema.optional(),
  type: z.number().int(),
  parent_id: snowflakeSchema.nullish(),
  flags: z.number().int().nonnegative().optional(),
  thread_metadata: z.object({ archived: z.boolean() }).optional(),
});
const placeSchema = z.object({
  id: snowflakeSchema,
  guild_id: snowflakeSchema.optional(),
  type: z.number().int(),
  parent_id: snowflakeSchema.nullish(),
  permission_overwrites: z.array(overwriteSchema).optional(),
  flags: z.number().int().nonnegative().optional(),
  available_tags: z.array(z.object({ id: snowflakeSchema, name: z.string() })).optional(),
});
const guildSchema = z.object({ owner_id: snowflakeSchema, roles: rolesSchema });
const namedRolesSchema = z.array(
  z.object({
    id: snowflakeSchema,
    name: z.string(),
    position: z.number().int(),
    managed: z.boolean().optional(),
  }),
);
const botMemberSchema = z.object({ roles: z.array(snowflakeSchema) });
const memberRolesSchema = botMemberSchema.extend({ communication_disabled_until: z.string().nullish() });
const POSTABLE_CHANNEL_TYPES = new Set([0, 5]);
const PRIVATE_THREAD_TYPE = 12;
const THREAD_TYPES = new Set([10, 11, PRIVATE_THREAD_TYPE]);
const FORUM_TYPES = new Set([15, 16]);
const REQUIRE_TAG_FLAG = 1 << 4;
const PINNED_THREAD_FLAG = 1 << 1;
const ALL_PERMISSIONS = (1n << 64n) - 1n;
const ADMINISTRATOR = 1n << 3n;
const VIEW_CHANNEL = 1n << 10n;
const SEND_MESSAGES = 1n << 11n;
const READ_MESSAGE_HISTORY = 1n << 16n;
const SEND_MESSAGES_IN_THREADS = 1n << 38n;
const userSchema = z.object({
  id: snowflakeSchema,
  username: z.string(),
  global_name: z.string().nullish(),
  bot: z.boolean().optional(),
});
const memberSchema = z.object({ nick: z.string().nullish(), user: userSchema });
const historyAttachmentsSchema = z
  .array(
    z.object({
      id: snowflakeSchema,
      filename: z.string(),
      content_type: z.string().optional(),
      size: z.number().int().nonnegative(),
      url: z.string(),
    }),
  )
  .optional();
const historyEmbedsSchema = z
  .array(
    z.object({
      title: z.string().optional(),
      description: z.string().optional(),
      url: z.string().optional(),
      author: z.object({ name: z.string().optional(), url: z.string().optional() }).optional(),
      fields: z.array(z.object({ name: z.string(), value: z.string() })).optional(),
      footer: z.object({ text: z.string().optional() }).optional(),
      image: z.object({ url: z.string().optional() }).optional(),
      thumbnail: z.object({ url: z.string().optional() }).optional(),
      video: z.object({ url: z.string().optional() }).optional(),
    }),
  )
  .optional()
  .catch(undefined);
const historySchema = z
  .array(
    z.object({
      id: snowflakeSchema,
      content: z.string(),
      timestamp: z.string(),
      author: userSchema,
      member: z.object({ nick: z.string().nullish() }).optional(),
      mentions: z
        .array(z.object({ id: z.string() }))
        .optional()
        .catch(undefined),
      mention_roles: z.array(z.string()).optional().catch(undefined),
      message_reference: z
        .object({ type: z.number().int().optional(), message_id: snowflakeSchema.optional() })
        .optional(),
      attachments: historyAttachmentsSchema,
      embeds: historyEmbedsSchema,
      message_snapshots: z
        .array(
          z.object({
            message: z.object({
              content: z.string().optional(),
              attachments: historyAttachmentsSchema,
              embeds: historyEmbedsSchema,
            }),
          }),
        )
        .optional(),
    }),
  )
  .max(DISCORD_LIST_MESSAGES_LIMIT);

const BUTTON_STYLES = { primary: 1, secondary: 2, success: 3, danger: 4 } as const;
const USER_MENTIONS = { parse: ["users"], replied_user: false };
const NO_MENTIONS = { parse: [], replied_user: false };

function failure(status: number, code: DiscordApiErrorCode, retryAfterMs?: number): DiscordApiFailure {
  return new DiscordApiFailure(retryAfterMs === undefined ? { status, code } : { status, code, retryAfterMs });
}

function fromTransport(error: DiscordTransportError): DiscordApiFailure {
  if (error.status === 429) return failure(429, "rate_limited", Math.max(0, Math.ceil(error.retryAfterMs ?? 1_000)));
  if (error.status === 400) return failure(400, "invalid_request");
  if (error.status === 403) return failure(403, "forbidden");
  if (error.status === 404) return failure(404, "not_found");
  return failure(502, "discord_failed");
}

function threadChanges(request: {
  name?: string | undefined;
  locked?: boolean | undefined;
  archived?: boolean | undefined;
  pinned?: boolean | undefined;
  appliedTags?: string[] | undefined;
}) {
  return {
    ...(request.name !== undefined ? { name: request.name } : {}),
    ...(request.locked !== undefined ? { locked: request.locked } : {}),
    ...(request.archived !== undefined ? { archived: request.archived } : {}),
    ...(request.pinned !== undefined ? { pinned: request.pinned } : {}),
    ...(request.appliedTags !== undefined ? { appliedTags: request.appliedTags } : {}),
  };
}

function components(buttons: DiscordButton[]) {
  return buttons.length === 0
    ? []
    : [
        {
          type: 1,
          components: buttons.map((button) => ({
            type: 2,
            custom_id: button.customId,
            label: button.label,
            style: BUTTON_STYLES[button.style],
          })),
        },
      ];
}

function messageReference(replyTo: string | null) {
  return replyTo ? { message_reference: { message_id: replyTo, fail_if_not_exists: false } } : {};
}

function decode<A>(schema: z.ZodType<A>, value: unknown): Effect.Effect<A, DiscordApiFailure> {
  const parsed = schema.safeParse(value);
  return parsed.success ? Effect.succeed(parsed.data) : Effect.fail(failure(502, "discord_failed"));
}

export function makeDiscordApi(transport: DiscordTransport, state: DiscordState): DiscordApi {
  const send = (input: DiscordRestRequest) => transport.request(input).pipe(Effect.mapError(fromTransport));

  const guildChannel = Effect.fn("DiscordApi.guildChannel")(function* (guildId: string, channelId: string) {
    const known = state.channel(channelId);
    if (known) {
      if (known.guildId !== guildId) return yield* failure(403, "forbidden");
      return known;
    }
    const fetched = yield* transport.request({ method: "GET", route: `/channels/${channelId}` }).pipe(
      Effect.mapError((error) =>
        error.status === 403 || error.status === 404 ? failure(403, "forbidden") : fromTransport(error),
      ),
      Effect.flatMap((value) => decode(channelSchema, value)),
    );
    if (fetched.guild_id !== guildId) return yield* failure(403, "forbidden");
    const channel = { guildId, name: fetched.name ?? "" };
    state.rememberChannel(channelId, guildId, channel.name);
    return channel;
  });

  const guildPlace = <A extends { guild_id?: string | undefined }>(
    guildId: string,
    channelId: string,
    schema: z.ZodType<A>,
  ) =>
    send({ method: "GET", route: `/channels/${channelId}` }).pipe(
      Effect.flatMap((value) => decode(schema, value)),
      Effect.filterOrFail(
        (place) => place.guild_id === guildId,
        () => failure(403, "forbidden"),
      ),
    );

  const guildThread = Effect.fn("DiscordApi.guildThread")(function* (guildId: string, channelId: string) {
    const thread = yield* guildPlace(guildId, channelId, threadSchema);
    if (!THREAD_TYPES.has(thread.type)) return yield* failure(400, "invalid_request");
    return thread;
  });

  const parentForum = Effect.fn("DiscordApi.parentForum")(function* (
    guildId: string,
    thread: { parent_id?: string | null | undefined },
  ) {
    const parent = thread.parent_id ? yield* guildPlace(guildId, thread.parent_id, placeSchema) : null;
    if (!parent || !FORUM_TYPES.has(parent.type)) return yield* failure(400, "invalid_request");
    return parent;
  });

  const forumTags = Effect.fn("DiscordApi.forumTags")(function* (
    request: Extract<DiscordApiRequest, { op: "forumTags" }>,
  ) {
    const forum = yield* parentForum(request.guildId, yield* guildThread(request.guildId, request.channelId));
    return {
      tags: (forum.available_tags ?? [])
        .slice(0, DISCORD_FORUM_TAGS_LIMIT)
        .map((tag) => ({ id: tag.id, name: tag.name })),
      required: ((forum.flags ?? 0) & REQUIRE_TAG_FLAG) !== 0,
    };
  });

  const updateThread = Effect.fn("DiscordApi.updateThread")(function* (
    request: Extract<DiscordApiRequest, { op: "updateThread" }>,
  ) {
    const thread = yield* guildThread(request.guildId, request.channelId);
    const { pinned, archived, appliedTags, ...changes } = threadChanges(request);
    const forum =
      pinned !== undefined || appliedTags !== undefined ? yield* parentForum(request.guildId, thread) : null;
    let flags: number | undefined;
    if (pinned !== undefined) {
      const current = thread.flags ?? 0;
      flags = pinned ? current | PINNED_THREAD_FLAG : current & ~PINNED_THREAD_FLAG;
    }
    if (appliedTags !== undefined && forum) {
      const known = new Set((forum.available_tags ?? []).map((tag) => tag.id));
      if (appliedTags.some((tag) => !known.has(tag))) return yield* failure(400, "invalid_request");
      if (appliedTags.length === 0 && ((forum.flags ?? 0) & REQUIRE_TAG_FLAG) !== 0)
        return yield* failure(400, "invalid_request");
    }
    const edits = {
      ...changes,
      ...(flags !== undefined ? { flags } : {}),
      ...(appliedTags !== undefined ? { applied_tags: appliedTags } : {}),
    };
    const route = `/channels/${request.channelId}` as const;
    const wasArchived = thread.thread_metadata?.archived === true;
    if (Object.keys(edits).length === 0) {
      yield* send({ method: "PATCH", route, body: { archived } });
      return {};
    }
    const staysArchived = archived ?? wasArchived;
    yield* send({ method: "PATCH", route, body: { ...edits, ...(wasArchived ? { archived: false } : {}) } });
    if (changes.name !== undefined) state.rememberChannel(request.channelId, request.guildId, changes.name);
    if (staysArchived)
      yield* send({ method: "PATCH", route, body: { archived: true } }).pipe(
        Effect.mapError(() => failure(502, "discord_failed")),
      );
    return {};
  });

  const memberPermissions = Effect.fn("DiscordApi.memberPermissions")(function* (
    request: Extract<DiscordApiRequest, { op: "memberPermissions" }>,
  ) {
    const place = yield* guildPlace(request.guildId, request.channelId, placeSchema);
    const source =
      THREAD_TYPES.has(place.type) && place.parent_id
        ? yield* guildPlace(request.guildId, place.parent_id, placeSchema)
        : place;
    const guild = yield* send({ method: "GET", route: `/guilds/${request.guildId}` }).pipe(
      Effect.flatMap((value) => decode(guildSchema, value)),
    );
    if (guild.owner_id === request.userId) return { permissions: ALL_PERMISSIONS.toString() };
    const member = yield* send({ method: "GET", route: `/guilds/${request.guildId}/members/${request.userId}` }).pipe(
      Effect.flatMap((value) => decode(memberRolesSchema, value)),
      Effect.catchIf(
        (error) => error.code === "not_found",
        () => Effect.succeed(null),
      ),
    );
    if (!member) return { permissions: "0" };
    const memberRoles = new Set(member.roles);
    let base = 0n;
    for (const role of guild.roles)
      if (role.id === request.guildId || memberRoles.has(role.id)) base |= BigInt(role.permissions);
    if ((base & ADMINISTRATOR) === ADMINISTRATOR) return { permissions: ALL_PERMISSIONS.toString() };
    const permissions = overwritten(
      base,
      source.permission_overwrites ?? [],
      request.guildId,
      memberRoles,
      request.userId,
    );
    if ((permissions & VIEW_CHANNEL) !== VIEW_CHANNEL) return { permissions: "0" };
    const timedOut = Date.parse(member.communication_disabled_until ?? "") > Date.now();
    return { permissions: (timedOut ? permissions & (VIEW_CHANNEL | READ_MESSAGE_HISTORY) : permissions).toString() };
  });

  const call = Effect.fn("DiscordApi.call")(function* (
    request: DiscordApiRequest,
    file: DiscordUpload | null,
  ): Effect.fn.Return<DiscordApiResult, DiscordApiFailure> {
    switch (request.op) {
      case "createMessage": {
        yield* guildChannel(request.guildId, request.channelId);
        const created = yield* send({
          method: "POST",
          route: `/channels/${request.channelId}/messages`,
          body: {
            ...(request.content ? { content: request.content } : {}),
            allowed_mentions: USER_MENTIONS,
            ...messageReference(request.replyTo),
            components: components(request.buttons),
            ...(request.embeds ? { embeds: request.embeds } : {}),
          },
        }).pipe(Effect.flatMap((value) => decode(createdMessageSchema, value)));
        return { messageId: created.id };
      }
      case "editMessage":
        yield* guildChannel(request.guildId, request.channelId);
        yield* send({
          method: "PATCH",
          route: `/channels/${request.channelId}/messages/${request.messageId}`,
          body: { content: request.content, allowed_mentions: NO_MENTIONS, components: components(request.buttons) },
        });
        return {};
      case "deleteMessage":
        yield* guildChannel(request.guildId, request.channelId);
        yield* send({ method: "DELETE", route: `/channels/${request.channelId}/messages/${request.messageId}` });
        return {};
      case "react":
        yield* guildChannel(request.guildId, request.channelId);
        yield* send({
          method: request.on ? "PUT" : "DELETE",
          route: `/channels/${request.channelId}/messages/${request.messageId}/reactions/${encodeURIComponent(request.emoji)}/@me`,
        });
        return {};
      case "listMessages": {
        yield* guildChannel(request.guildId, request.channelId);
        const messages = yield* send({
          method: "GET",
          route: `/channels/${request.channelId}/messages`,
          query: new URLSearchParams({ after: request.after, limit: String(request.limit) }),
        }).pipe(Effect.flatMap((value) => decode(historySchema, value)));
        const botUserId = state.botUserId;
        const botRoleId = state.botRoleId(request.guildId);
        return {
          messages: messages
            .map((message) => {
              const body = messageBody(message, botUserId, botRoleId);
              return {
                id: message.id,
                authorId: message.author.id,
                authorName: discordAuthorName(message),
                authorIsBot: message.author.bot === true,
                mentionsOpenBot:
                  message.author.bot !== true && mentionsOpenBot(message, botUserId ?? state.applicationId, botRoleId),
                replyToId: body.forwarded ? null : (message.message_reference?.message_id ?? null),
                sentAt: message.timestamp,
                ...body,
              };
            })
            .sort((left, right) => compareSnowflakes(left.id, right.id)),
        };
      }
      case "member": {
        const member = yield* send({
          method: "GET",
          route: `/guilds/${request.guildId}/members/${request.userId}`,
        }).pipe(Effect.flatMap((value) => decode(memberSchema, value)));
        return { name: member.nick ?? member.user.global_name ?? member.user.username };
      }
      case "channel": {
        const channel = yield* guildChannel(request.guildId, request.channelId);
        return { name: channel.name };
      }
      case "listChannels": {
        const guild = `/guilds/${request.guildId}` as const;
        const botId = state.botUserId ?? state.applicationId;
        const roles = yield* send({ method: "GET", route: `${guild}/roles` }).pipe(
          Effect.flatMap((value) => decode(rolesSchema, value)),
        );
        const bot = yield* send({ method: "GET", route: `${guild}/members/${botId}` }).pipe(
          Effect.flatMap((value) => decode(botMemberSchema, value)),
        );
        const guildChannels = yield* send({ method: "GET", route: `${guild}/channels` }).pipe(
          Effect.flatMap((value) => decode(guildChannelsSchema, value)),
        );
        const active = yield* send({ method: "GET", route: `${guild}/threads/active` }).pipe(
          Effect.flatMap((value) => decode(activeThreadsSchema, value)),
        );
        const memberRoles = new Set(bot.roles);
        const rolePermissions = new Map(roles.map((role) => [role.id, BigInt(role.permissions)]));
        let base = rolePermissions.get(request.guildId) ?? 0n;
        for (const role of memberRoles) base |= rolePermissions.get(role) ?? 0n;
        const permissions = new Map(
          guildChannels.map((channel) => [
            channel.id,
            channelPermissions(base, channel.permission_overwrites ?? [], request.guildId, memberRoles, botId),
          ]),
        );
        const can = (channelId: string | null | undefined, needed: bigint) =>
          channelId != null && ((permissions.get(channelId) ?? 0n) & needed) === needed;
        const joined = new Set((active.members ?? []).flatMap((member) => (member.id ? [member.id] : [])));
        const places: DiscordChannelSummary[] = [
          ...guildChannels
            .filter(
              (channel) => POSTABLE_CHANNEL_TYPES.has(channel.type) && can(channel.id, VIEW_CHANNEL | SEND_MESSAGES),
            )
            .map((channel) => ({ id: channel.id, name: channel.name ?? "", kind: "channel" as const })),
          ...active.threads
            .filter(
              (thread) =>
                can(thread.parent_id, VIEW_CHANNEL | SEND_MESSAGES_IN_THREADS) &&
                (thread.type !== PRIVATE_THREAD_TYPE || joined.has(thread.id)),
            )
            .sort((left, right) => (BigInt(right.id) > BigInt(left.id) ? 1 : -1))
            .map((thread) => ({ id: thread.id, name: thread.name ?? "", kind: "thread" as const })),
        ];
        const channels = places.slice(0, DISCORD_LIST_CHANNELS_LIMIT);
        for (const channel of channels) state.rememberChannel(channel.id, request.guildId, channel.name);
        return { channels, omitted: places.length - channels.length };
      }
      case "listRoles": {
        const roles = yield* send({ method: "GET", route: `/guilds/${request.guildId}/roles` }).pipe(
          Effect.flatMap((value) => decode(namedRolesSchema, value)),
        );
        return {
          roles: roles
            .filter((role) => role.id !== request.guildId && role.managed !== true)
            .sort((left, right) => right.position - left.position)
            .slice(0, DISCORD_ROLES_LIMIT)
            .map((role) => ({ id: role.id, name: role.name })),
        };
      }
      case "interactionReply": {
        const token = state.interactionToken(request.interactionId, request.guildId);
        if (!token) return yield* failure(404, "not_found");
        yield* send({
          method: "POST",
          route: `/webhooks/${state.applicationId}/${token}`,
          auth: false,
          body: { content: request.content, flags: 64, allowed_mentions: { parse: [] } },
        });
        return {};
      }
      case "updateThread":
        return yield* updateThread(request);
      case "forumTags":
        return yield* forumTags(request);
      case "deleteThread":
        yield* guildThread(request.guildId, request.channelId);
        yield* send({ method: "DELETE", route: `/channels/${request.channelId}` });
        return {};
      case "memberPermissions":
        return yield* memberPermissions(request);
      case "upload": {
        if (!file) return yield* failure(400, "invalid_request");
        yield* guildChannel(request.guildId, request.channelId);
        const created = yield* send({
          method: "POST",
          route: `/channels/${request.channelId}/messages`,
          body: {
            ...(request.content ? { content: request.content } : {}),
            allowed_mentions: request.content ? USER_MENTIONS : NO_MENTIONS,
            ...messageReference(request.replyTo),
          },
          files: [{ ...file, name: request.filename }],
        }).pipe(Effect.flatMap((value) => decode(createdMessageSchema, value)));
        return { messageId: created.id };
      }
    }
  });

  return { call };
}

function channelPermissions(
  base: bigint,
  overwrites: readonly z.infer<typeof overwriteSchema>[],
  guildId: string,
  memberRoles: ReadonlySet<string>,
  botId: string,
): bigint {
  if ((base & ADMINISTRATOR) === ADMINISTRATOR) return VIEW_CHANNEL | SEND_MESSAGES | SEND_MESSAGES_IN_THREADS;
  return overwritten(base, overwrites, guildId, memberRoles, botId);
}

function overwritten(
  base: bigint,
  overwrites: readonly z.infer<typeof overwriteSchema>[],
  guildId: string,
  memberRoles: ReadonlySet<string>,
  memberId: string,
): bigint {
  let permissions = base;
  const everyone = overwrites.find((overwrite) => overwrite.id === guildId);
  if (everyone) permissions = (permissions & ~BigInt(everyone.deny)) | BigInt(everyone.allow);
  let allow = 0n;
  let deny = 0n;
  for (const overwrite of overwrites)
    if (overwrite.type === 0 && overwrite.id !== guildId && memberRoles.has(overwrite.id)) {
      allow |= BigInt(overwrite.allow);
      deny |= BigInt(overwrite.deny);
    }
  permissions = (permissions & ~deny) | allow;
  const own = overwrites.find((overwrite) => overwrite.type === 1 && overwrite.id === memberId);
  if (own) permissions = (permissions & ~BigInt(own.deny)) | BigInt(own.allow);
  return permissions;
}

function compareSnowflakes(left: string, right: string): number {
  const difference = BigInt(left) - BigInt(right);
  return difference < 0n ? -1 : difference > 0n ? 1 : 0;
}

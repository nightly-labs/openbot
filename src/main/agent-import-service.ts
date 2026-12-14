import { createHash, randomUUID } from "node:crypto";
import { mkdir, open, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { AVATAR_IMAGE_LIMITS } from "@openbot/contracts/input-limits";
import {
  AGENT_IMPORT_LIMITS,
  type AgentImportChannel,
  type AgentImportPreview,
  type AgentImportResult,
  type AgentImportSkipped,
  type AgentSummary,
  type ApplyAgentImportInput,
  type AvatarImageInput,
  type ChannelCommand,
  type ChannelDraft,
  type CreateChannelMemoryInput,
  type CreateChannelRoutineInput,
  type CreateRoutineInput,
  isChannelDraft,
  withoutWorkflowBuilder,
} from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { Deferred, Effect, Exit, Result } from "effect";
import { zipSync } from "fflate";
import { parseDocument } from "yaml";
import type { AgentService } from "../backend/agent-service";
import type { ChannelService } from "../backend/channel-service";
import { runCauseEffect } from "../backend/effect-boundary";
import { diskSpace } from "../backend/storage-usage";
import {
  type ArchiveEntry,
  type ArchiveFile,
  type ArchiveLimits,
  avatarImage,
  MANIFEST_MAX_BYTES,
  readArchiveEffect,
  readEntriesEffect,
  readSkillEffect,
  writeImportedFilesEffect,
  writeTreeEffect,
} from "./agent-archive";
import {
  AGENT_IMPORT_MANIFEST,
  decodeImportManifest,
  type ImportAgent,
  type ImportChannel,
} from "./agent-import-manifest";
import { validTimezone } from "./agent-marketplace-service";
import { type ArchiveOperationError, archiveCall, archiveFailure, archiveSync } from "./archive-effects";
import type { LocalSkillLibrary } from "./local-skill-library";
import type { SkillMarketplaceFailure } from "./skill-marketplace-service";
import { inspectArchive, SKILL_FRONTMATTER } from "./skill-package";

const SKILL_STAGING = ".openbot/import-skills";
const IMPORTED_FILES = "imported";
const IMPORT_ARCHIVE: ArchiveLimits = {
  files: AGENT_IMPORT_LIMITS.files,
  expandedTooLarge: sourceText("error.import.tooManyFiles", { limit: AGENT_IMPORT_LIMITS.files }),
  invalid: sourceText("error.import.zipInvalid"),
};
const REMOTE_IMPORT_FILES = 5_000;
const REMOTE_IMPORT_ARCHIVE: ArchiveLimits = {
  files: REMOTE_IMPORT_FILES,
  bytes: { limit: 500 * 1024 * 1024, tooLarge: sourceText("error.import.remoteZipTooLarge") },
  expandedTooLarge: sourceText("error.import.remoteExpandedTooLarge", { limit: REMOTE_IMPORT_FILES }),
  invalid: sourceText("error.import.zipInvalid"),
};

export interface AgentImportAgents {
  listAgents(): AgentSummary[];
  agentLimit(): number;
  createAgentProfile(input: {
    name: string;
    title?: string;
    description: string;
    avatarSeed: string;
    avatarHue: null;
  }): ReturnType<AgentService["createAgentProfile"]>;
  createRoutine(input: CreateRoutineInput, options?: { recordConversationEvent?: boolean }): unknown;
  createMemory(input: { agentId: string; text: string }): unknown;
  memoryLimit(): number;
  initializeMemorySelection(agentId: string): void;
  setAvatar(agentId: string, image: AvatarImageInput | null): ReturnType<AgentService["setAvatar"]>;
  deleteAgent(agentId: string): ReturnType<AgentService["deleteAgent"]>;
  channels: { command(command: ChannelCommand, actor: ChannelActor): ReturnType<ChannelService["command"]> };
  createChannelMemory(input: CreateChannelMemoryInput): unknown;
  createChannelRoutine(input: CreateChannelRoutineInput): unknown;
  deleteChannel(channelId: string): ReturnType<AgentService["deleteChannel"]>;
}

export interface ChannelActor {
  id: string;
  name: string;
}

export interface AgentImportSkills {
  library(): Pick<LocalSkillLibrary, "list" | "create" | "revise" | "withdraw">;
  installLocal(input: {
    agentId: string;
    skillId: string;
    revision: number;
  }): Effect.Effect<unknown, SkillMarketplaceFailure>;
}

interface StagedImport {
  path: string;
  fingerprint: string;
  limits: ArchiveLimits;
  sourceApp: string;
  agents: ImportAgent[];
  channels: ImportChannel[];
  wrapper: string;
  avatars: Map<string, AvatarImageInput>;
}

interface StagedSlot {
  owner: string;
  value: StagedImport;
  temporary: boolean;
  expiry: ReturnType<typeof setTimeout> | null;
}

export interface AgentImportCaller {
  owner: string;
  actor: ChannelActor;
  timezone?: string;
  reviseSkills: boolean;
}

interface ImportContext {
  actor: ChannelActor;
  timezone: string;
  reviseSkills: boolean;
  skills: Map<string, string>;
  renamed: Map<string, ImportSkill>;
}

interface ImportSkill {
  files: Array<readonly [string, Uint8Array]>;
  slug: string;
}

const LOCAL_IMPORT_OWNER = "local";
const UPLOAD_SLOTS = 4;
const UPLOAD_TTL_MS = 30 * 60_000;
const PART_UPLOAD_IDLE_MS = 10 * 60_000;

interface PartUpload {
  owner: string;
  path: string;
  size: number;
  received: number;
  writing: boolean;
  expiry: ReturnType<typeof setTimeout> | null;
}

export class AgentImportService {
  readonly #staged = new Map<string, StagedSlot>();
  readonly #uploads = new Map<string, PartUpload>();
  #busyUploads = 0;
  #uploadDirectoryReady: Deferred.Deferred<void, ArchiveOperationError> | null = null;

  constructor(
    private readonly agents: AgentImportAgents,
    private readonly skills: AgentImportSkills,
    private readonly channelActor: () => ChannelActor,
    private readonly timezone: () => string = () => Intl.DateTimeFormat().resolvedOptions().timeZone,
    private readonly uploadDirectory: string | null = null,
    private readonly freeDiskBytes: (path: string) => Effect.Effect<number | null> = (path) =>
      diskSpace(path).pipe(Effect.map((disk) => disk.freeBytes)),
  ) {}

  readonly stage = Effect.fn("AgentImportService.stage")(function* (
    this: AgentImportService,
    path: string,
    owner = LOCAL_IMPORT_OWNER,
  ) {
    yield* this.#release(owner);
    return yield* this.#stageFile(path, owner, false, IMPORT_ARCHIVE);
  }).bind(this);

  readonly stageUpload = Effect.fn("AgentImportService.stageUpload")(function* (
    this: AgentImportService,
    read: () => Promise<Uint8Array>,
    owner: string,
  ): Effect.fn.Return<AgentImportPreview, ArchiveOperationError> {
    const directory = this.uploadDirectory;
    if (!directory) return yield* archiveFailure(new Error("Agent import uploads are not available."));
    yield* this.#release(owner);
    if (this.#heldUploads() >= UPLOAD_SLOTS)
      return yield* archiveFailure(new Error(sourceText("error.import.hostBusy")));
    this.#busyUploads += 1;
    return yield* Effect.gen({ self: this }, function* () {
      const bytes = yield* archiveCall(() => read());
      yield* this.#prepareUploadDirectory(directory);
      const path = join(directory, `${randomUUID()}.zip`);
      yield* archiveCall(() => writeFile(path, bytes, { flag: "wx", mode: 0o600 })).pipe(
        Effect.uninterruptible,
        Effect.tapError(() => archiveCall(() => rm(path, { force: true })).pipe(Effect.ignore)),
      );
      return yield* this.#stageUploadedFile(path, owner, REMOTE_IMPORT_ARCHIVE);
    }).pipe(
      Effect.ensuring(
        Effect.sync(() => {
          this.#busyUploads -= 1;
        }),
      ),
    );
  }).bind(this);

  readonly openUpload = Effect.fn("AgentImportService.openUpload")(function* (
    this: AgentImportService,
    size: number,
    owner: string,
  ): Effect.fn.Return<string, ArchiveOperationError> {
    const directory = this.uploadDirectory;
    if (!directory) return yield* archiveFailure(new Error("Agent import uploads are not available."));
    if (size === 0) return yield* archiveFailure(new Error(sourceText("error.import.chooseZip")));
    yield* this.#release(owner);
    if (this.#heldUploads() >= UPLOAD_SLOTS)
      return yield* archiveFailure(new Error(sourceText("error.import.hostBusy")));
    this.#busyUploads += 1;
    return yield* Effect.gen({ self: this }, function* () {
      yield* this.#prepareUploadDirectory(directory);
      const disk = yield* this.freeDiskBytes(directory);
      const earlier = [...this.#uploads].filter(([, other]) => other.owner === owner);
      const reserved = [...this.#uploads.values()]
        .filter((other) => other.owner !== owner)
        .reduce((total, other) => total + other.size - other.received, 0);
      const free = disk === null ? null : Math.max(0, disk - reserved);
      if (free !== null && size > free)
        return yield* archiveFailure(
          new Error(
            sourceText("error.import.uploadDiskSpace", {
              size: gigabytes(size, Math.ceil),
              free: gigabytes(free, Math.floor),
            }),
          ),
        );
      const uploadId = randomUUID();
      const upload: PartUpload = {
        owner,
        path: join(directory, `${randomUUID()}.zip`),
        size,
        received: 0,
        writing: false,
        expiry: null,
      };
      this.#uploads.set(uploadId, upload);
      yield* Effect.forEach(earlier, ([id, other]) => this.#dropUpload(id, other), { discard: true });
      yield* archiveCall(() => writeFile(upload.path, new Uint8Array(), { flag: "wx", mode: 0o600 })).pipe(
        Effect.tapError(() => this.#dropUpload(uploadId, upload)),
      );
      this.#keepUpload(uploadId, upload);
      return uploadId;
    }).pipe(
      Effect.ensuring(
        Effect.sync(() => {
          this.#busyUploads -= 1;
        }),
      ),
    );
  }).bind(this);

  readonly writeUpload = Effect.fn("AgentImportService.writeUpload")(function* (
    this: AgentImportService,
    uploadId: string,
    offset: number,
    read: () => Promise<Uint8Array>,
    owner: string,
  ): Effect.fn.Return<number, ArchiveOperationError> {
    const upload = this.#uploads.get(uploadId);
    if (!upload || upload.owner !== owner)
      return yield* archiveFailure(new Error(sourceText("error.import.exportClosed")));
    if (upload.writing || offset !== upload.received)
      return yield* archiveFailure(new Error("The part does not start where the upload ends."));
    upload.writing = true;
    return yield* Effect.gen({ self: this }, function* () {
      this.#keepUpload(uploadId, upload);
      const bytes = yield* archiveCall(() => read());
      if (bytes.length === 0 || upload.received + bytes.length > upload.size)
        return yield* archiveFailure(new Error("The part does not fit the size of the upload."));
      const closed = () => this.#uploads.get(uploadId) !== upload;
      yield* archiveCall(async () => {
        const handle = await open(upload.path, "r+");
        try {
          let written = 0;
          while (written < bytes.length) {
            const { bytesWritten } = await handle.write(bytes, written, bytes.length - written, offset + written);
            if (bytesWritten === 0) throw Object.assign(new Error("The part was not written."), { code: "EIO" });
            written += bytesWritten;
          }
        } finally {
          await handle.close();
        }
      }).pipe(
        Effect.uninterruptible,
        Effect.catch((error) => (closed() ? Effect.void : Effect.fail(error))),
      );
      if (closed()) {
        yield* archiveCall(() => rm(upload.path, { force: true })).pipe(Effect.ignore);
        return yield* archiveFailure(new Error(sourceText("error.import.exportClosed")));
      }
      upload.received += bytes.length;
      this.#keepUpload(uploadId, upload);
      return upload.received;
    }).pipe(
      Effect.ensuring(
        Effect.sync(() => {
          upload.writing = false;
        }),
      ),
    );
  }).bind(this);

  readonly stageParts = Effect.fn("AgentImportService.stageParts")(function* (
    this: AgentImportService,
    uploadId: string,
    owner: string,
  ): Effect.fn.Return<AgentImportPreview, ArchiveOperationError> {
    const upload = this.#uploads.get(uploadId);
    if (!upload || upload.owner !== owner)
      return yield* archiveFailure(new Error(sourceText("error.import.exportClosed")));
    if (upload.writing || upload.received !== upload.size)
      return yield* archiveFailure(new Error("The upload is not complete."));
    this.#uploads.delete(uploadId);
    if (upload.expiry) clearTimeout(upload.expiry);
    this.#busyUploads += 1;
    return yield* this.#stageUploadedFile(upload.path, owner, IMPORT_ARCHIVE).pipe(
      Effect.ensuring(
        Effect.sync(() => {
          this.#busyUploads -= 1;
        }),
      ),
    );
  }).bind(this);

  #heldUploads(): number {
    const staged = [...this.#staged.values()].filter((slot) => slot.temporary).length;
    return staged + this.#busyUploads + this.#uploads.size;
  }

  #keepUpload(uploadId: string, upload: PartUpload) {
    if (upload.expiry) clearTimeout(upload.expiry);
    upload.expiry = setTimeout(() => {
      void runCauseEffect(this.#dropUpload(uploadId, upload));
    }, PART_UPLOAD_IDLE_MS);
    upload.expiry.unref();
  }

  readonly #dropUpload = Effect.fn("AgentImportService.dropUpload")(function* (
    this: AgentImportService,
    uploadId: string,
    upload: PartUpload,
  ) {
    if (this.#uploads.get(uploadId) !== upload) return;
    this.#uploads.delete(uploadId);
    if (upload.expiry) clearTimeout(upload.expiry);
    yield* archiveCall(() => rm(upload.path, { force: true })).pipe(Effect.ignore);
  });

  readonly #stageUploadedFile = Effect.fn("AgentImportService.stageUploadedFile")(function* (
    this: AgentImportService,
    path: string,
    owner: string,
    limits: ArchiveLimits,
  ): Effect.fn.Return<AgentImportPreview, ArchiveOperationError> {
    let retained = false;
    return yield* Effect.acquireUseRelease(
      Effect.succeed(path),
      () =>
        Effect.gen({ self: this }, function* () {
          const preview = yield* this.#stageFile(path, owner, true, limits);
          retained = true;
          return preview;
        }),
      () => (retained ? Effect.void : archiveCall(() => rm(path, { force: true })).pipe(Effect.ignore)),
    );
  });

  readonly #prepareUploadDirectory = Effect.fn("AgentImportService.prepareUploadDirectory")(function* (
    this: AgentImportService,
    directory: string,
  ) {
    if (this.#uploadDirectoryReady) return yield* Deferred.await(this.#uploadDirectoryReady);
    const ready = Deferred.makeUnsafe<void, ArchiveOperationError>();
    this.#uploadDirectoryReady = ready;
    const exit = yield* Effect.exit(
      Effect.gen(function* () {
        yield* archiveCall(() => rm(directory, { recursive: true, force: true }));
        yield* archiveCall(() => mkdir(directory, { recursive: true, mode: 0o700 }));
      }),
    );
    yield* Deferred.done(ready, exit);
    if (Exit.isFailure(exit)) this.#uploadDirectoryReady = null;
    return yield* exit;
  }, Effect.uninterruptible);

  readonly #stageFile = Effect.fn("AgentImportService.stageFile")(function* (
    this: AgentImportService,
    path: string,
    owner: string,
    temporary: boolean,
    limits: ArchiveLimits,
  ): Effect.fn.Return<AgentImportPreview, ArchiveOperationError> {
    const archive = yield* readArchiveEffect(path, limits);
    const entries = archive.entries;
    const wrapper = wrapperFolder([...entries.keys()]);
    const inner = new Map([...entries].map(([name, entry]) => [name.slice(wrapper.length), entry]));
    const manifestName = `${wrapper}${AGENT_IMPORT_MANIFEST}`;
    if (!entries.has(manifestName))
      return yield* archiveFailure(
        new Error(sourceText("error.import.manifestMissing", { manifest: AGENT_IMPORT_MANIFEST })),
      );
    const manifestBytes =
      (yield* readEntriesEffect(archive, [manifestName], MANIFEST_MAX_BYTES))[manifestName] ?? new Uint8Array();
    const { manifest, warnings } = yield* archiveSync(() =>
      decodeImportManifest(manifestBytes, this.agents.memoryLimit()),
    );
    if (archive.skipped) warnings.push(sourceText("error.import.foldersSkipped", { number: archive.skipped }));

    const avatarPaths = new Set(manifest.agents.flatMap((agent) => (agent.avatar ? [wrapper + agent.avatar] : [])));
    const avatarBytes = yield* readEntriesEffect(archive, avatarPaths, AVATAR_IMAGE_LIMITS.sourceBytes);
    const avatars = new Map<string, AvatarImageInput>();
    const existing = new Set(this.agents.listAgents().map((agent) => agent.name.toLowerCase()));
    for (const agent of manifest.agents) {
      for (const skill of agent.skills)
        if (!inner.has(`${skill}/SKILL.md`))
          return yield* archiveFailure(
            new Error(sourceText("error.import.skillFolderMissing", { name: agent.name, skill })),
          );
      if (agent.avatar) {
        const image = avatarImage(avatarBytes[wrapper + agent.avatar]);
        if (image) avatars.set(agent.key, image);
        else warnings.push(sourceText("error.import.avatarSkipped", { name: agent.name }));
      }
    }

    const token = randomUUID();
    yield* this.#release(owner);
    const slot: StagedSlot = {
      owner,
      value: {
        path,
        fingerprint: archive.fingerprint,
        limits,
        sourceApp: manifest.sourceApp,
        agents: manifest.agents,
        channels: manifest.channels,
        wrapper,
        avatars,
      },
      temporary,
      expiry: null,
    };
    if (temporary) {
      slot.expiry = setTimeout(() => {
        void runCauseEffect(this.#drop(token, slot));
      }, UPLOAD_TTL_MS);
      slot.expiry.unref();
    }
    this.#staged.set(token, slot);
    return {
      token,
      sourceApp: manifest.sourceApp,
      exportedAt: manifest.exportedAt,
      agents: manifest.agents.map((agent) => {
        const files = agent.files ? filesUnder(inner, agent.files) : [];
        const avatar = avatars.get(agent.key);
        return {
          key: agent.key,
          name: agent.name,
          title: agent.title,
          description: agent.description,
          avatarUrl: avatar ? `data:${avatar.mimeType};base64,${Buffer.from(avatar.bytes).toString("base64")}` : null,
          skillCount: agent.skills.length,
          routineCount: agent.routines.length,
          memoryCount: agent.memories.length,
          fileCount: files.length,
          fileBytes: files.reduce((total, [, entry]) => total + entry.size, 0),
          nameExists: existing.has(agent.name.toLowerCase()),
        };
      }),
      channels: manifest.channels.map((channel) => ({
        key: channel.key,
        name: channel.name,
        title: channel.title,
        memberKeys: channel.members,
        leadKey: channel.lead,
        memoryCount: channel.memories.length,
        routineCount: channel.routines.length,
      })),
      warnings: bounded(warnings),
    };
  });

  readonly discard = Effect.fn("AgentImportService.discard")(function* (
    this: AgentImportService,
    token: string,
    owner = LOCAL_IMPORT_OWNER,
  ) {
    const slot = this.#staged.get(token);
    if (slot && slot.owner === owner) yield* this.#drop(token, slot);
  }).bind(this);

  /**
   * Names the agents the user chose for a staged export, for an approval card before `apply`.
   * The token must still be staged and every key must be in that export.
   */
  readonly stagedSummary = Effect.fn("AgentImportService.stagedSummary")(function* (
    this: AgentImportService,
    token: string,
    keys: readonly string[],
    channelKeys: readonly string[],
    owner = LOCAL_IMPORT_OWNER,
  ) {
    const slot = this.#staged.get(token);
    if (!slot || slot.owner !== owner) return yield* archiveFailure(new Error(sourceText("error.import.exportClosed")));
    const wanted = new Set(keys);
    const agents = slot.value.agents
      .filter((agent) => wanted.has(agent.key))
      .map((agent) => ({ key: agent.key, name: agent.name }));
    if (agents.length !== keys.length) return yield* archiveFailure(new Error(sourceText("error.import.exportClosed")));
    const channelsWanted = new Set(channelKeys);
    const channels = slot.value.channels
      .filter((channel) => channelsWanted.has(channel.key))
      .map((channel) => ({ key: channel.key, name: channel.name }));
    if (channels.length !== channelKeys.length)
      return yield* archiveFailure(new Error(sourceText("error.import.exportClosed")));
    return { sourceApp: slot.value.sourceApp, agents, channels };
  }).bind(this);

  readonly apply = Effect.fn("AgentImportService.apply")(function* (
    this: AgentImportService,
    input: ApplyAgentImportInput,
    caller?: AgentImportCaller,
  ): Effect.fn.Return<AgentImportResult, ArchiveOperationError> {
    const slot = this.#staged.get(input.token);
    if (!slot || slot.owner !== (caller?.owner ?? LOCAL_IMPORT_OWNER))
      return yield* archiveFailure(new Error(sourceText("error.import.exportClosed")));
    this.#staged.delete(input.token);
    if (slot.expiry) clearTimeout(slot.expiry);
    if (slot.temporary) this.#busyUploads += 1;
    return yield* Effect.gen({ self: this }, function* () {
      return yield* this.#importSelected(slot.value, input, {
        actor: caller?.actor ?? this.channelActor(),
        timezone: caller?.timezone && validTimezone(caller.timezone) ? caller.timezone : this.timezone(),
        reviseSkills: caller?.reviseSkills ?? true,
        skills: new Map(),
        renamed: new Map(),
      });
    }).pipe(
      Effect.ensuring(
        Effect.gen({ self: this }, function* () {
          if (slot.temporary) {
            yield* archiveCall(() => rm(slot.value.path, { force: true }).catch(() => undefined));
            this.#busyUploads -= 1;
          }
        }).pipe(Effect.orDie),
      ),
    );
  }).bind(this);

  readonly #release = Effect.fn("AgentImportService.release")(function* (this: AgentImportService, owner: string) {
    for (const [token, slot] of this.#staged) if (slot.owner === owner) yield* this.#drop(token, slot);
    for (const [uploadId, upload] of this.#uploads)
      if (upload.owner === owner) yield* this.#dropUpload(uploadId, upload);
  });

  readonly #drop = Effect.fn("AgentImportService.drop")(function* (
    this: AgentImportService,
    token: string,
    slot: StagedSlot,
  ) {
    if (this.#staged.get(token) !== slot) return;
    this.#staged.delete(token);
    if (slot.expiry) clearTimeout(slot.expiry);
    if (slot.temporary) yield* archiveCall(() => rm(slot.value.path, { force: true })).pipe(Effect.ignore);
  });

  readonly #importSelected = Effect.fn("AgentImportService.importSelected")(function* (
    this: AgentImportService,
    staged: StagedImport,
    input: ApplyAgentImportInput,
    context: ImportContext,
  ): Effect.fn.Return<AgentImportResult, ArchiveOperationError> {
    const selected = staged.agents.filter((agent) => input.keys.includes(agent.key));
    if (selected.length !== input.keys.length)
      return yield* archiveFailure(new Error(sourceText("error.import.agentNotInExport")));
    const selectedChannels = staged.channels.filter((channel) => input.channelKeys.includes(channel.key));
    if (selectedChannels.length !== input.channelKeys.length)
      return yield* archiveFailure(new Error(sourceText("error.import.channelNotInExport")));
    const agentLimit = this.agents.agentLimit();
    if (withoutWorkflowBuilder(this.agents.listAgents()).length + selected.length > agentLimit)
      return yield* archiveFailure(new Error(sourceText("error.import.serverAgentLimit", { limit: agentLimit })));

    const archive = yield* readArchiveEffect(staged.path, staged.limits);
    if (archive.fingerprint !== staged.fingerprint)
      return yield* archiveFailure(new Error(sourceText("error.import.exportChanged")));
    const imported: AgentSummary[] = [];
    const skipped: AgentImportSkipped[] = [];
    const warnings: string[] = [];
    const agentIds = new Map<string, string>();
    for (const agent of selected) {
      const importedAgent = yield* Effect.result(this.#importAgent(archive, staged, agent, context, warnings));
      if (Result.isFailure(importedAgent)) {
        skipped.push({ key: agent.key, name: agent.name, reason: message(importedAgent.failure.cause) });
      } else {
        imported.push(importedAgent.success);
        agentIds.set(agent.key, importedAgent.success.id);
      }
    }
    const channels: AgentImportChannel[] = [];
    const skippedChannels: AgentImportSkipped[] = [];
    for (const channel of selectedChannels) {
      const importedChannel = yield* Effect.result(this.#importChannel(channel, agentIds, context, warnings));
      if (Result.isFailure(importedChannel)) {
        skippedChannels.push({ key: channel.key, name: channel.name, reason: message(importedChannel.failure.cause) });
      } else channels.push(importedChannel.success);
    }
    return { agents: imported, skipped, channels, skippedChannels, warnings: bounded(warnings) };
  });

  readonly #importChannel = Effect.fn("AgentImportService.importChannel")(function* (
    this: AgentImportService,
    source: ImportChannel,
    agentIds: ReadonlyMap<string, string>,
    context: ImportContext,
    warnings: string[],
  ): Effect.fn.Return<AgentImportChannel, ArchiveOperationError> {
    const members = source.members.flatMap((key) => {
      const agentId = agentIds.get(key);
      return agentId ? [{ agentId }] : [];
    });
    if (members.length === 0) return yield* archiveFailure(new Error(sourceText("error.import.noMembersImported")));
    const leadAgentId = source.lead ? (agentIds.get(source.lead) ?? null) : null;
    if (source.lead && !leadAgentId) warnings.push(sourceText("error.import.leadNotImported", { name: source.name }));
    const draft: ChannelDraft = {
      name: source.name,
      title: source.title,
      instructions: source.instructions,
      members,
      leadAgentId,
    };
    if (!isChannelDraft(draft)) return yield* archiveFailure(new Error("The channel is invalid."));

    let completed = false;
    return yield* Effect.acquireUseRelease(
      this.agents.channels
        .command({ type: "save", operationId: randomUUID(), channelId: randomUUID(), draft }, context.actor)
        .pipe(Effect.mapError((error) => archiveFailure(error.cause))),
      (created) =>
        Effect.gen({ self: this }, function* () {
          const channel = created;
          try {
            for (const text of source.memories) this.agents.createChannelMemory({ channelId: channel.id, text });
            for (const routine of source.routines) {
              try {
                this.agents.createChannelRoutine({
                  channelId: channel.id,
                  name: routine.name,
                  instruction: routine.instruction,
                  active: routine.active,
                  timezone: routine.timezone && validTimezone(routine.timezone) ? routine.timezone : context.timezone,
                  schedule: routine.schedule,
                });
              } catch (error) {
                warnings.push(
                  sourceText("error.import.routineSkipped", {
                    name: source.name,
                    routine: routine.name,
                    reason: message(error),
                  }),
                );
              }
            }
            completed = true;
            return { id: channel.id, name: channel.name };
          } catch (error) {
            return yield* archiveFailure(error);
          }
        }),
      (channel) =>
        completed
          ? Effect.void
          : Effect.gen({ self: this }, function* () {
              yield* this.agents.deleteChannel(channel.id).pipe(Effect.ignore);
            }).pipe(Effect.orDie),
    );
  });

  readonly #importAgent = Effect.fn("AgentImportService.importAgent")(function* (
    this: AgentImportService,
    archive: ArchiveFile,
    staged: StagedImport,
    source: ImportAgent,
    context: ImportContext,
    warnings: string[],
  ): Effect.fn.Return<AgentSummary, ArchiveOperationError> {
    const prefix = `${staged.wrapper}agents/${source.key}/`;
    const agentEntries = [...archive.entries.values()].filter((entry) => entry.name.startsWith(prefix));
    const under = (path: string) => {
      const folder = `${staged.wrapper}${path}/`;
      return agentEntries
        .filter((entry) => entry.name.startsWith(folder))
        .map((entry) => [entry.name.slice(folder.length), entry] as const);
    };
    const skills: ImportSkill[] = [];
    const planned = new Map(context.skills);
    const renames = new Map(context.renamed);
    for (const path of source.skills) {
      const skill = yield* readSkillEffect(archive, under(path));
      const digest = skillDigest(skill.files);
      const key = `${skill.slug}\0${digest}`;
      const renamedBefore = renames.get(key);
      if (renamedBefore) {
        skills.push(renamedBefore);
        continue;
      }
      const earlier = planned.get(skill.slug);
      if (earlier === undefined || earlier === digest) {
        planned.set(skill.slug, digest);
        skills.push(skill);
        continue;
      }
      const library = yield* this.skills
        .library()
        .list()
        .pipe(Effect.mapError((error) => archiveFailure(error.cause)));
      const names = new Map(library.map((candidate) => [candidate.slug, candidate.name]));
      const renamed = yield* archiveSync(() => renameSkill(skill.files, planned, names));
      warnings.push(
        sourceText("error.import.skillRenamed", { name: source.name, skill: renamed.from, renamed: renamed.name }),
      );
      planned.set(renamed.slug, digest);
      renames.set(key, renamed);
      skills.push(renamed);
    }
    const files = source.files ? under(source.files) : [];

    const published: Array<{ id: string; revision: number }> = [];
    let completed = false;
    return yield* Effect.acquireUseRelease(
      this.agents
        .createAgentProfile({
          name: source.name,
          ...(source.title ? { title: source.title } : {}),
          description: source.description,
          avatarSeed: `${source.key}-${randomUUID()}`,
          avatarHue: null,
        })
        .pipe(Effect.mapError((error) => archiveFailure(error.cause))),
      (created) =>
        Effect.gen({ self: this }, function* () {
          let agent = created;
          try {
            if (files.length) {
              const needed = files.reduce((total, [, entry]) => total + Math.ceil(entry.size / 4096) * 4096, 0);
              const free = yield* this.freeDiskBytes(agent.workspacePath);
              if (free !== null && needed > free)
                return yield* archiveFailure(
                  new Error(
                    sourceText("error.import.diskSpace", {
                      name: source.name,
                      size: gigabytes(needed, Math.ceil),
                      free: gigabytes(free, Math.floor),
                    }),
                  ),
                );
              yield* writeImportedFilesEffect(
                join(agent.workspacePath, IMPORTED_FILES),
                archive,
                files,
                source.name,
                warnings,
              );
            }
            for (const skill of skills) {
              const library = this.skills.library();
              const current = (yield* library
                .list()
                .pipe(Effect.mapError((error) => archiveFailure(error.cause)))).find(
                (candidate) => candidate.slug === skill.slug,
              );
              if (current && !context.reviseSkills) {
                warnings.push(sourceText("error.import.skillKept", { name: source.name, skill: skill.slug }));
                yield* this.skills
                  .installLocal({ agentId: agent.id, skillId: current.id, revision: current.version })
                  .pipe(Effect.mapError((error) => archiveFailure(error.cause)))
                  .pipe(Effect.uninterruptible);
                continue;
              }
              const folder = `${SKILL_STAGING}/${skill.slug}`;
              const target = join(agent.workspacePath, ...folder.split("/"));
              yield* Effect.acquireUseRelease(
                Effect.succeed(target),
                () =>
                  Effect.gen({ self: this }, function* () {
                    yield* writeTreeEffect(target, skill.files);
                    const revision = yield* Effect.gen(function* () {
                      const revision = yield* (
                        current
                          ? library.revise(agent.id, current.id, current.version, folder)
                          : library.create(agent.id, folder)
                      ).pipe(Effect.mapError((error) => archiveFailure(error.cause)));
                      published.push({ id: revision.id, revision: revision.version });
                      return revision;
                    }).pipe(Effect.uninterruptible);
                    yield* this.skills
                      .installLocal({
                        agentId: agent.id,
                        skillId: revision.id,
                        revision: revision.version,
                      })
                      .pipe(Effect.mapError((error) => archiveFailure(error.cause)))
                      .pipe(Effect.uninterruptible);
                  }),
                () => archiveCall(() => rm(target, { recursive: true, force: true })),
              );
            }

            for (const routine of source.routines) {
              try {
                this.agents.createRoutine(
                  {
                    agentId: agent.id,
                    name: routine.name,
                    instruction: routine.instruction,
                    active: routine.active,
                    timezone: routine.timezone && validTimezone(routine.timezone) ? routine.timezone : context.timezone,
                    schedule: routine.schedule,
                  },
                  { recordConversationEvent: false },
                );
              } catch (error) {
                warnings.push(
                  sourceText("error.import.routineSkipped", {
                    name: source.name,
                    routine: routine.name,
                    reason: message(error),
                  }),
                );
              }
            }
            const memoryLimit = this.agents.memoryLimit();
            if (source.memories.length > memoryLimit)
              warnings.push(sourceText("error.import.memoryLimit", { name: source.name, limit: memoryLimit }));
            for (const text of source.memories.slice(0, memoryLimit))
              this.agents.createMemory({ agentId: agent.id, text });
            this.agents.initializeMemorySelection(agent.id);
            const avatar = staged.avatars.get(source.key);
            if (avatar)
              agent = yield* this.agents
                .setAvatar(agent.id, avatar)
                .pipe(Effect.mapError((error) => archiveFailure(error.cause)))
                .pipe(Effect.uninterruptible);
            for (const [slug, digest] of planned) context.skills.set(slug, digest);
            for (const [key, skill] of renames) context.renamed.set(key, skill);
            completed = true;
            return agent;
          } catch (error) {
            return yield* archiveFailure(error);
          }
        }),
      (agent) =>
        completed
          ? Effect.void
          : Effect.gen({ self: this }, function* () {
              yield* this.agents.deleteAgent(agent.id).pipe(Effect.ignore);
              for (const skill of published.reverse())
                yield* this.skills.library().withdraw(skill.id, skill.revision).pipe(Effect.ignore);
            }).pipe(Effect.orDie),
    );
  });
}

function skillDigest(files: ReadonlyArray<readonly [string, Uint8Array]>): string {
  const hash = createHash("sha256");
  for (const [name, data] of [...files].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
    hash.update(`${name}\0${data.byteLength}\0`).update(data);
  return hash.digest("hex");
}

function renameSkill(
  files: ReadonlyArray<readonly [string, Uint8Array]>,
  planned: ReadonlyMap<string, string>,
  library: ReadonlyMap<string, string>,
) {
  const index = files.findIndex(([name]) => name === "SKILL.md");
  const text = new TextDecoder("utf-8", { fatal: true }).decode(files[index]?.[1]);
  const match = text.match(SKILL_FRONTMATTER);
  const frontmatter = parseDocument(match?.[1] ?? "");
  const from = String(frontmatter.get("name")).trim();
  const base = from.slice(0, 56).trimEnd();
  for (let number = 2; number <= planned.size + library.size + 2; number++) {
    const name = `${base} ${number}`;
    frontmatter.set("name", name);
    const head = `---\n${frontmatter.toString({ lineWidth: 0 })}---\n`;
    const skillFile = new TextEncoder().encode(head + text.slice(match?.[0].length ?? 0));
    const { slug } = inspectArchive(zipSync({ "SKILL.md": skillFile }));
    if (!planned.has(slug) && (library.get(slug) ?? name) === name)
      return {
        files: files.map((file, at) => (at === index ? (["SKILL.md", skillFile] as const) : file)),
        slug,
        from,
        name,
      };
  }
  throw new Error(sourceText("error.skill.localNameTaken"));
}

function wrapperFolder(names: string[]): string {
  if (names.includes(AGENT_IMPORT_MANIFEST)) return "";
  const roots = new Set(names.map((name) => name.split("/")[0]));
  const [root] = roots;
  return roots.size === 1 && root && names.every((name) => name.includes("/")) ? `${root}/` : "";
}

function filesUnder(entries: Map<string, ArchiveEntry>, folder: string): Array<[string, ArchiveEntry]> {
  return [...entries].filter(([name]) => name.startsWith(`${folder}/`));
}

function gigabytes(bytes: number, round: (value: number) => number): string {
  return (round((bytes / 1024 ** 3) * 10) / 10).toFixed(1);
}

function bounded(warnings: string[]): string[] {
  return warnings.slice(0, AGENT_IMPORT_LIMITS.warnings).map((text) => text.slice(0, AGENT_IMPORT_LIMITS.message));
}

function message(error: unknown): string {
  const text = error instanceof Error ? error.message : "The import failed.";
  return text.slice(0, AGENT_IMPORT_LIMITS.message);
}

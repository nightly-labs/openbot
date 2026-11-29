import { randomUUID } from "node:crypto";
import { createReadStream } from "node:fs";
import { copyFile, mkdir, mkdtemp, open, readdir, rename, rm, stat, writeFile } from "node:fs/promises";
import { arch, release as osRelease, tmpdir } from "node:os";
import { dirname, join, relative } from "node:path";
import type { AgentSummary, ExportResult } from "@openbot/contracts/ipc";
import type { AppTranslate } from "@openbot/i18n";
import { Effect } from "effect";
import { app, type BrowserWindow, dialog } from "electron";
import { Zip, ZipDeflate } from "fflate";
import type { AgentService } from "../backend/agent-service";
import type { BrowserHost } from "../backend/browser-host";
import type { MailboxStore } from "../backend/mailbox-store";
import { type ArchiveOperationError, archiveCall, archiveFailure, archiveSync } from "./archive-effects";
import type { ResourceMonitor } from "./resource-monitor";
import type { StartAttemptsSummary } from "./start-attempts";
import { TraceFile } from "./trace-file";
import type { UpdateService } from "./update-service";

interface MaintenanceContext {
  service: AgentService;
  browser: BrowserHost;
  mailbox: MailboxStore;
  updater: UpdateService;
  trace: TraceFile;
  resources: ResourceMonitor;
  parentWindow: BrowserWindow | null;
  translate: AppTranslate;
}
interface ExportDataContext {
  service: Pick<AgentService, "listAgents" | "readConversation" | "listQueue" | "listMemories">;
  mailbox: Pick<MailboxStore, "listExportAttachments">;
  parentWindow: BrowserWindow | null;
  translate: AppTranslate;
}

export const exportOpenBotData = Effect.fn("Archive.exportOpenBotData")(function* (
  context: ExportDataContext,
): Effect.fn.Return<ExportResult, ArchiveOperationError> {
  const destination = yield* chooseExportDestinationEffect(
    context.parentWindow,
    `OpenBot-backup-${new Date().toISOString().slice(0, 10)}.zip`,
    [{ name: context.translate("dialog.filter.zipArchive"), extensions: ["zip"] }],
  );
  if (!destination) return { saved: false };

  const archiveCandidate = `${destination}.${randomUUID()}.tmp.zip`;
  return yield* Effect.acquireUseRelease(
    archiveCall(() => mkdtemp(join(tmpdir(), "openbot-export-"))),
    (temporaryRoot) =>
      Effect.gen(function* () {
        const exportRoot = join(temporaryRoot, "OpenBot Backup");
        yield* archiveCall(() => mkdir(exportRoot, { recursive: true, mode: 0o700 })).pipe(Effect.uninterruptible);
        const agents = context.service.listAgents();
        const [conversations, queues, attachments] = yield* Effect.all(
          [
            Effect.forEach(
              agents,
              (agent) =>
                context.service
                  .readConversation(agent.id)
                  .pipe(Effect.mapError((error) => archiveFailure(error.cause))),
              {
                concurrency: "unbounded",
              },
            ),
            archiveSync(() => agents.map((agent) => context.service.listQueue(agent.id))),
            context.mailbox.listExportAttachments().pipe(Effect.mapError((error) => archiveFailure(error.cause))),
          ],
          { concurrency: "unbounded" },
        );
        const manifest = {
          schemaVersion: 4,
          exportedAt: new Date().toISOString(),
          application: { name: "OpenBot", version: app.getVersion() },
          scope: {
            includes: ["agent profiles", "agent memories", "conversation snapshots", "queues", "attachments"],
            excludes: [
              "Codex credentials",
              "OpenCode Go key",
              "custom provider API keys",
              "custom agent environment values",
              "browser cookies",
              "agent workspace files",
            ],
          },
          agents: agents.map(toBackupAgent),
          memories: agents.flatMap((agent) => context.service.listMemories(agent.id)),
          conversations,
          queues,
        };
        yield* archiveCall(() =>
          writeFile(join(exportRoot, "openbot-data.json"), `${JSON.stringify(manifest, null, 2)}\n`, {
            encoding: "utf8",
            mode: 0o600,
          }),
        ).pipe(Effect.uninterruptible);
        for (const attachment of attachments) {
          const target = join(exportRoot, attachment.relativePath);
          yield* archiveCall(() => mkdir(dirname(target), { recursive: true, mode: 0o700 })).pipe(
            Effect.uninterruptible,
          );
          yield* archiveCall(() => copyFile(attachment.sourcePath, target)).pipe(Effect.uninterruptible);
        }
        yield* archiveCall(() => writeDirectoryZip(exportRoot, archiveCandidate, "OpenBot Backup")).pipe(
          Effect.uninterruptible,
        );
        yield* archiveCall(() => rename(archiveCandidate, destination)).pipe(Effect.uninterruptible);
        return { saved: true };
      }),
    (temporaryRoot) =>
      Effect.gen(function* () {
        yield* archiveCall(() =>
          Promise.all([rm(temporaryRoot, { recursive: true, force: true }), rm(archiveCandidate, { force: true })]),
        );
      }),
  );
});

const ZIP32_MAX_ENTRIES = 0xffff;
const ZIP32_MAX_BYTES = 0xffff_ffff;

interface DirectoryZipLimits {
  maxEntries?: number;
  maxBytes?: number;
}

export async function writeDirectoryZip(
  sourceRoot: string,
  destinationPath: string,
  parentFolderName: string,
  limits?: DirectoryZipLimits,
): Promise<void> {
  const maxEntries = limits?.maxEntries ?? ZIP32_MAX_ENTRIES;
  const maxBytes = limits?.maxBytes ?? ZIP32_MAX_BYTES;
  const files = await collectDirectoryFiles(sourceRoot);
  if (files.length > maxEntries) {
    throw new Error(`Backup exceeds the ZIP32 entry limit of ${maxEntries} files.`);
  }
  const handle = await open(destinationPath, "w", 0o600);
  let pending = Promise.resolve();
  let writtenBytes = 0;
  let failed = false;
  try {
    let zipError: unknown = null;
    const zip = new Zip((failure, chunk) => {
      if (failure) {
        zipError ??= failure;
        return;
      }
      writtenBytes += chunk.byteLength;
      if (writtenBytes > maxBytes) {
        zipError ??= new Error(`Backup archive exceeds the ZIP32 size limit of ${maxBytes} bytes.`);
        return;
      }
      pending = pending.then(() => writeAll(handle, chunk));
    });
    for (const filePath of files) {
      const info = await stat(filePath);
      if (info.size > maxBytes) {
        throw new Error(`Backup file exceeds the ZIP32 size limit of ${maxBytes} bytes.`);
      }
      const rel = relative(sourceRoot, filePath).split("\\").join("/");
      const entryName = parentFolderName ? `${parentFolderName}/${rel}` : rel;
      const entry = new ZipDeflate(entryName, { level: 6 });
      zip.add(entry);
      let fileBytes = 0;
      for await (const chunk of createReadStream(filePath)) {
        const bytes = typeof chunk === "string" ? Buffer.from(chunk) : chunk;
        fileBytes += bytes.byteLength;
        if (fileBytes > maxBytes) {
          throw new Error(`Backup file exceeds the ZIP32 size limit of ${maxBytes} bytes.`);
        }
        entry.push(bytes, false);
        await pending;
        if (zipError) throw zipError;
      }
      entry.push(new Uint8Array(0), true);
      await pending;
      if (zipError) throw zipError;
    }
    zip.end();
    await pending;
    if (zipError) throw zipError;
  } catch (error) {
    failed = true;
    throw error;
  } finally {
    await pending.catch(() => undefined);
    await handle.close();
    if (failed) await rm(destinationPath, { force: true }).catch(() => undefined);
  }
}

async function writeAll(handle: Awaited<ReturnType<typeof open>>, bytes: Uint8Array): Promise<void> {
  let offset = 0;
  while (offset < bytes.length) {
    const { bytesWritten } = await handle.write(bytes, offset, bytes.length - offset);
    if (bytesWritten <= 0) throw new Error("Failed to write zip chunk.");
    offset += bytesWritten;
  }
}

async function collectDirectoryFiles(root: string): Promise<string[]> {
  const entries = await readdir(root, { withFileTypes: true });
  entries.sort((left, right) => left.name.localeCompare(right.name));
  const files: string[] = [];
  for (const entry of entries) {
    const fullPath = join(root, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await collectDirectoryFiles(fullPath)));
    } else if (entry.isFile()) {
      files.push(fullPath);
    }
  }
  return files;
}
export const exportDiagnostics = Effect.fn("Archive.exportDiagnostics")(function* (
  context: Pick<
    MaintenanceContext,
    "service" | "browser" | "updater" | "trace" | "resources" | "parentWindow" | "translate"
  >,
): Effect.fn.Return<ExportResult, ArchiveOperationError> {
  const destination = yield* chooseExportDestinationEffect(
    context.parentWindow,
    `OpenBot-diagnostics-${new Date().toISOString().slice(0, 10)}.json`,
    [{ name: context.translate("dialog.filter.jsonDocument"), extensions: ["json"] }],
  );
  if (!destination) return { saved: false };

  const status = context.service.getStatus();
  const agents = context.service.listAgents();
  const queueCounts = agents.map((agent) => {
    const queue = context.service.listQueue(agent.id);
    return {
      agentId: agent.id,
      deliveries: Object.fromEntries(
        ["queued", "starting", "running", "completed", "failed", "interrupted", "cancelled"].map((deliveryStatus) => [
          deliveryStatus,
          queue.deliveries.filter((delivery) => delivery.status === deliveryStatus).length,
        ]),
      ),
    };
  });
  const mcpServers = context.service.listMcpServers();
  const update = context.updater.getStatus();
  const diagnostics = {
    schemaVersion: 4,
    generatedAt: new Date().toISOString(),
    application: applicationDiagnostics(),
    agent: {
      phase: status.phase,
      cliVersion: status.cliVersion,
      authentication: status.auth.kind,
      capabilities: status.capabilities,
      fullAccess: status.fullAccess,
      agentCount: agents.length,
      queues: queueCounts,
    },
    mcpServers: {
      count: mcpServers.length,
      enabledCount: mcpServers.filter((config) => config.enabled).length,
      servers: mcpServers.map((config) => ({
        mcpServerId: config.id,
        transport: config.transport,
        enabled: config.enabled,
      })),
    },
    browser: {
      tabCount: context.browser.listTabs().length,
      activeControlCount: context.browser.getControlState().sessions.length,
    },
    resources: context.resources.diagnostics(),
    update: {
      phase: update.phase,
      currentVersion: update.currentVersion,
      availableVersion: update.availableVersion,
      progress: update.progress,
      checkedAt: update.checkedAt,
      errorCode: update.errorCode,
      history: context.updater.getDiagnostics(),
    },
    trace: yield* context.trace.summarize(),
    privacy:
      "Contains no conversations, URLs, email addresses, tokens, file contents, file paths, or raw error messages.",
  };
  yield* archiveCall(() =>
    writeFile(destination, `${JSON.stringify(diagnostics, null, 2)}\n`, {
      encoding: "utf8",
      mode: 0o600,
    }),
  ).pipe(Effect.uninterruptible);
  return { saved: true };
});

export const exportStartDiagnostics = Effect.fn("Archive.exportStartDiagnostics")(function* (
  context: Pick<MaintenanceContext, "parentWindow" | "translate"> & { startAttempts: StartAttemptsSummary },
): Effect.fn.Return<ExportResult, ArchiveOperationError> {
  const destination = yield* chooseExportDestinationEffect(
    context.parentWindow,
    `OpenBot-start-diagnostics-${new Date().toISOString().slice(0, 10)}.json`,
    [{ name: context.translate("dialog.filter.jsonDocument"), extensions: ["json"] }],
  );
  if (!destination) return { saved: false };
  const trace = new TraceFile({ directory: join(app.getPath("userData"), "logs") });
  const diagnostics = {
    schemaVersion: 1,
    kind: "start-recovery",
    generatedAt: new Date().toISOString(),
    application: applicationDiagnostics(),
    startAttempts: context.startAttempts,
    trace: yield* trace.summarize(),
    privacy:
      "Contains no conversations, URLs, email addresses, tokens, file contents, file paths, or raw error messages.",
  };
  yield* archiveCall(() =>
    writeFile(destination, `${JSON.stringify(diagnostics, null, 2)}\n`, {
      encoding: "utf8",
      mode: 0o600,
    }),
  ).pipe(Effect.uninterruptible);
  return { saved: true };
});

function applicationDiagnostics() {
  return {
    version: app.getVersion(),
    packaged: app.isPackaged,
    platform: process.platform,
    architecture: arch(),
    osRelease: osRelease(),
    electron: process.versions.electron,
    chromium: process.versions.chrome,
    node: process.versions.node,
  };
}

const chooseExportDestinationEffect = Effect.fn("Archive.chooseExportDestination")(function* (
  parentWindow: BrowserWindow | null,
  defaultName: string,
  filters: Electron.FileFilter[],
): Effect.fn.Return<string | null, ArchiveOperationError> {
  const options: Electron.SaveDialogOptions = {
    defaultPath: join(app.getPath("documents"), defaultName),
    filters,
    showsTagField: false,
  };
  const result = parentWindow
    ? yield* archiveCall(() => dialog.showSaveDialog(parentWindow, options))
    : yield* archiveCall(() => dialog.showSaveDialog(options));
  return result.canceled || !result.filePath ? null : result.filePath;
});

function toBackupAgent(agent: AgentSummary): Omit<AgentSummary, "workspacePath"> {
  return {
    id: agent.id,
    provider: agent.provider,
    name: agent.name,
    title: agent.title,
    description: agent.description,
    notifications: agent.notifications,
    model: agent.model,
    reasoningEffort: agent.reasoningEffort,
    threadId: agent.threadId,
    preview: agent.preview,
    updatedAt: agent.updatedAt,
    avatarSeed: agent.avatarSeed,
    avatarHue: agent.avatarHue,
    avatarUrl: agent.avatarUrl,
  };
}

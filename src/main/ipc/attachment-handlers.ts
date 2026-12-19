import { createHash, randomUUID } from "node:crypto";
import { constants } from "node:fs";
import { chmod, copyFile, mkdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import { basename, extname, join } from "node:path";
import {
  ARCHIVE_ATTACHMENT_EXTENSIONS,
  assertSupportedAttachmentName,
  attachmentFileExtension,
  IMAGE_ATTACHMENT_EXTENSIONS,
  isOpenableAttachmentName,
  MEDIA_ATTACHMENT_EXTENSIONS,
  MP4_ATTACHMENT_EXTENSIONS,
  SVG_ATTACHMENT_EXTENSIONS,
  supportedAttachmentExtensions,
} from "@openbot/contracts/attachment-files";
import { ATTACHMENT_LIMITS, INPUT_LIMITS } from "@openbot/contracts/input-limits";
import {
  type DownloadAttachmentsInput,
  decodeSpreadsheetCellValue,
  decodeWorkspaceDirectory,
  type FileAction,
  type FilePreview,
  type ImportAttachmentsInput,
  LOCAL_SERVER_ID,
  type OpenAttachmentInput,
  type OpenStoredFileInput,
  type SpreadsheetFileTarget,
} from "@openbot/contracts/ipc";
import { TEAM_API_ROUTES } from "@openbot/contracts/team-api-routes";
import {
  TEAM_ANY_FILE_ATTACHMENTS_CAPABILITY,
  TEAM_EML_ATTACHMENTS_CAPABILITY,
  TEAM_MEDIA_ATTACHMENTS_CAPABILITY,
  TEAM_MP4_ATTACHMENTS_CAPABILITY,
  TEAM_SVG_ATTACHMENTS_CAPABILITY,
  TEAM_ZIP_ATTACHMENTS_CAPABILITY,
} from "@openbot/contracts/team-protocol/current";
import {
  SPREADSHEET_CELLS_CAPABILITY,
  SPREADSHEET_CELLS_ROUTES,
} from "@openbot/contracts/team-protocol/spreadsheet-cells-v1";
import {
  WORKSPACE_DIRECTORY_CAPABILITY,
  WORKSPACE_DIRECTORY_ROUTES,
} from "@openbot/contracts/team-protocol/workspace-directory-v1";
import type { AppTranslate } from "@openbot/i18n";
import { sourceText } from "@openbot/i18n/source";
import { createOpenBotLogger, toLogValue } from "@openbot/logging";
import { Effect, Schema } from "effect";
import { app, type BrowserWindow, dialog, type OpenDialogOptions, shell } from "electron";
import { type Zippable, zip } from "fflate";
import type { AgentService } from "../../backend/agent-service";
import { causeHelpers, runCauseEffect } from "../../backend/effect-boundary";
import type { MailboxStore } from "../../backend/mailbox-store";
import { openWithXdg } from "../external-link-opener";
import { filePreviewFromBytes, localFilePreview, mimeTypeForName } from "../file-preview";
import { filePreviewPages } from "../file-preview-pages";
import { AttachmentDownloadStopped } from "../remote-attachment-cache";
import { decodeVoid } from "../remote-host-decoding";
import type { RemoteServerManager } from "../remote-server-manager";
import { remoteCall, remoteDecode } from "../remote-service-effects";
import {
  closeSpreadsheetPreview,
  editSpreadsheetCell,
  openSpreadsheetPreview,
  readSpreadsheetCell,
  readSpreadsheetMedia,
  readSpreadsheetPreviewCell,
  renderSpreadsheetViewport,
} from "../spreadsheet-cell-editor";
import {
  agentRequest,
  parseAttachmentData,
  parseAttachmentId,
  parseChooseAttachments,
  parseDownloadAttachments,
  parseEditSpreadsheetCell,
  parseFilePreviewPageUrl,
  parseImportAttachments,
  parseOpenAttachment,
  parseOpenSharedFile,
  parseOpenWorkspaceFile,
  parsePreviewPageHtml,
  parsePreviewSharedFile,
  parsePreviewWorkspaceFile,
  parseSpreadsheetCell,
  parseSpreadsheetMediaInput,
  parseSpreadsheetPreviewBytes,
  parseSpreadsheetPreviewCellInput,
  parseSpreadsheetPreviewHandle,
  parseSpreadsheetViewportInput,
} from "./agent-inputs";
import { type IpcGroupHandlers, payloadHandler } from "./define-ipc-group";
import { routeToServer } from "./route-to-server";
import { scopedHandler } from "./scoped-handler";

const logger = createOpenBotLogger("attachments");

export interface AttachmentIpcDependencies {
  service: Pick<
    AgentService,
    | "prepareAttachments"
    | "prepareImportedAttachments"
    | "discardDraftAttachment"
    | "resolveSharedFile"
    | "resolveLocalWorkspaceFile"
    | "listLocalWorkspaceDirectory"
  >;
  mailbox: Pick<MailboxStore, "resolveAttachment">;
  remoteServers: Pick<
    RemoteServerManager,
    | "supportsCapability"
    | "request"
    | "downloadAttachment"
    | "stopAttachmentDownload"
    | "downloadSharedFile"
    | "downloadWorkspaceFile"
    | "uploadAttachment"
    | "finishAttachmentDraft"
  >;
  getMainWindow: () => BrowserWindow | null;
  translate: AppTranslate;
}

export function attachmentIpcHandlers({
  service,
  mailbox,
  remoteServers,
  getMainWindow,
  translate,
}: AttachmentIpcDependencies): Pick<IpcGroupHandlers, "agentAttachments" | "attachmentImports"> {
  async function spreadsheetFilePath(file: SpreadsheetFileTarget): Promise<string> {
    const resolved =
      file.kind === "shared"
        ? await runCauseEffect(service.resolveSharedFile(file.path))
        : await runCauseEffect(
            service
              .resolveLocalWorkspaceFile(file.agentId, file.path)
              .pipe(
                Effect.flatMap((shown) =>
                  service.resolveLocalWorkspaceFile(file.agentId, shown.path, { exactPath: true }),
                ),
              ),
          );
    return resolved.path;
  }

  function requireSpreadsheetCells(serverId: string): void {
    if (!remoteServers.supportsCapability(serverId, SPREADSHEET_CELLS_CAPABILITY))
      throw new Error(sourceText("error.team.spreadsheetCellsUnsupported"));
  }

  async function deliverLocalFile(
    path: string,
    name: string,
    action: FileAction | undefined,
    open: () => Promise<void>,
  ) {
    if (action === "reveal") {
      shell.showItemInFolder(path);
      return;
    }
    if (action === "download") {
      const filePath = await chooseSavePath(getMainWindow(), translate, basename(name) || basename(path));
      if (filePath) await copyFile(path, filePath);
      return;
    }
    await open();
  }

  async function deliverRemoteFile(
    directory: string,
    cacheKey: string,
    downloaded: { name: string; bytes: Uint8Array },
    action: FileAction | undefined,
  ) {
    if (action === "download") {
      const filePath = await chooseSavePath(getMainWindow(), translate, basename(downloaded.name) || "file");
      if (filePath) await writeFile(filePath, downloaded.bytes, { mode: 0o600 });
      return;
    }
    const cached = await cacheRemoteFile(directory, cacheKey, downloaded);
    if (action === "reveal") shell.showItemInFolder(cached);
    else await openOrRevealPath(cached);
  }

  return {
    attachmentImports: {
      importAttachments: scopedHandler(parseImportAttachments, {
        local: (parsed) => runCauseEffect(service.prepareImportedAttachments(parsed.paths, parsed.data)),
        remote: (parsed, serverId) => runCauseEffect(uploadRemoteImports(remoteServers, serverId, parsed)),
      }),
    },
    agentAttachments: {
      importAttachmentData: scopedHandler(parseAttachmentData, {
        local: (data) => runCauseEffect(service.prepareImportedAttachments([], data)),
        remote: (data, serverId) => runCauseEffect(uploadRemoteImports(remoteServers, serverId, { paths: [], data })),
      }),
      releaseFilePreview: payloadHandler(parseFilePreviewPageUrl, (pageUrl) => filePreviewPages.release(pageUrl)),
      addPreviewPage: payloadHandler(
        parsePreviewPageHtml,
        (html) =>
          filePreviewPages.add("text/html", new TextEncoder().encode(html), filePreviewPages.generation) ?? null,
      ),
      chooseAttachments: payloadHandler(agentRequest(parseChooseAttachments), async (parsed) => {
        const mainWindow = getMainWindow();
        const {
          serverId,
          payload: { filter },
        } = parsed;
        const supportsEml =
          serverId === LOCAL_SERVER_ID || remoteServers.supportsCapability(serverId, TEAM_EML_ATTACHMENTS_CAPABILITY);
        const supportsMedia =
          serverId === LOCAL_SERVER_ID || remoteServers.supportsCapability(serverId, TEAM_MEDIA_ATTACHMENTS_CAPABILITY);
        const supportsZip =
          serverId === LOCAL_SERVER_ID || remoteServers.supportsCapability(serverId, TEAM_ZIP_ATTACHMENTS_CAPABILITY);
        const supportsMp4 =
          serverId === LOCAL_SERVER_ID || remoteServers.supportsCapability(serverId, TEAM_MP4_ATTACHMENTS_CAPABILITY);
        const supportsSvg =
          serverId === LOCAL_SERVER_ID || remoteServers.supportsCapability(serverId, TEAM_SVG_ATTACHMENTS_CAPABILITY);
        const supportsAnyFile =
          serverId === LOCAL_SERVER_ID ||
          remoteServers.supportsCapability(serverId, TEAM_ANY_FILE_ATTACHMENTS_CAPABILITY);
        const options: OpenDialogOptions = { properties: ["openFile", "multiSelections"] };
        if (filter === "images") {
          options.filters = [{ name: translate("dialog.filter.images"), extensions: [...IMAGE_ATTACHMENT_EXTENSIONS] }];
        } else if (!supportsAnyFile) {
          options.filters = [
            {
              name: translate("dialog.filter.supportedFiles"),
              extensions: supportedAttachmentExtensions({
                eml: supportsEml,
                media: supportsMedia,
                zip: supportsZip,
                mp4: supportsMp4,
                svg: supportsSvg,
              }),
            },
          ];
        }
        const result = mainWindow
          ? await dialog.showOpenDialog(mainWindow, options)
          : await dialog.showOpenDialog(options);
        if (result.canceled) return [];
        return routeToServer(serverId, {
          local: () => runCauseEffect(service.prepareAttachments(result.filePaths)),
          remote: (target) => runCauseEffect(uploadRemotePaths(remoteServers, target, result.filePaths)),
        });
      }),
      discardDraftAttachment: scopedHandler(parseAttachmentId, {
        local: (attachmentId) => runCauseEffect(service.discardDraftAttachment(attachmentId)),
        remote: async (attachmentId, serverId) => {
          await runCauseEffect(
            remoteServers.request(serverId, TEAM_API_ROUTES.attachment(attachmentId), decodeVoid, { method: "DELETE" }),
          );
          remoteServers.finishAttachmentDraft(serverId, attachmentId);
        },
      }),
      downloadAttachments: payloadHandler(agentRequest(parseDownloadAttachments), async (scoped) => {
        const parsed = scoped.payload;
        await runCauseEffect(
          saveAttachmentArchive(
            parsed,
            () => archiveIO(() => chooseSavePath(getMainWindow(), translate, "attachments.zip")),
            (item) =>
              scoped.serverId === LOCAL_SERVER_ID
                ? Effect.gen(function* () {
                    const attachment = yield* mailbox
                      .resolveAttachment(item.id)
                      .pipe(Effect.mapError(({ cause }) => new AttachmentArchiveFailed({ cause })));
                    if (!attachment) return yield* archiveFailure(sourceText("error.attachment.notFound"));
                    if ((yield* archiveIO(() => stat(attachment.path))).size > ATTACHMENT_LIMITS.fileBytes)
                      return yield* archiveFailure(sourceText("error.attachment.fileTooLarge"));
                    return yield* archiveIO(() => readFile(attachment.path));
                  })
                : remoteServers.downloadAttachment(item.id, scoped.serverId).pipe(
                    Effect.map((downloaded) => downloaded.bytes),
                    Effect.mapError(({ cause }) => new AttachmentArchiveFailed({ cause })),
                  ),
          ),
        );
      }),
      openAttachment: payloadHandler(agentRequest(parseOpenAttachment), (scoped) =>
        openAttachmentForServer({ mailbox, remoteServers, getMainWindow, translate }, scoped.serverId, scoped.payload),
      ),
      stopAttachmentDownload: scopedHandler(parseAttachmentId, {
        local: async () => undefined,
        remote: async (attachmentId, serverId) => remoteServers.stopAttachmentDownload(attachmentId, serverId),
      }),
      openSharedFile: scopedHandler(parseOpenSharedFile, {
        local: async (parsed) => {
          const sharedFile = await runCauseEffect(
            service.resolveSharedFile(parsed.path, { allowDirectory: parsed.action === "reveal", followLinks: true }),
          );
          await deliverLocalFile(sharedFile.path, sharedFile.name, parsed.action, () =>
            openOrRevealPath(sharedFile.path),
          );
        },
        remote: async (parsed, serverId) => {
          const downloaded = await runCauseEffect(remoteServers.downloadSharedFile(parsed.path, serverId));
          await deliverRemoteFile("remote-shared-files", `${serverId}:${parsed.path}`, downloaded, parsed.action);
        },
      }),
      openWorkspaceFile: scopedHandler(parseOpenWorkspaceFile, {
        local: async (parsed) => {
          const workspaceFile = await runCauseEffect(service.resolveLocalWorkspaceFile(parsed.agentId, parsed.path));
          await deliverLocalFile(workspaceFile.path, workspaceFile.name, parsed.action, async () => {
            if (workspaceFile.insideWorkspace) await openPath(workspaceFile.path);
            else shell.showItemInFolder(workspaceFile.path);
          });
        },
        remote: async (parsed, serverId) => {
          const downloaded = await runCauseEffect(
            remoteServers.downloadWorkspaceFile(parsed.agentId, parsed.path, serverId),
          );
          const key = `${serverId}:${parsed.agentId}:${parsed.path}`;
          await deliverRemoteFile("remote-workspace-files", key, downloaded, parsed.action);
        },
      }),
      listWorkspaceDirectory: scopedHandler(parseOpenWorkspaceFile, {
        local: (parsed) => runCauseEffect(service.listLocalWorkspaceDirectory(parsed.agentId, parsed.path)),
        remote: (parsed, serverId) => {
          if (!remoteServers.supportsCapability(serverId, WORKSPACE_DIRECTORY_CAPABILITY))
            throw new Error(sourceText("error.team.workspaceDirectoryUnsupported"));
          return runCauseEffect(
            remoteServers.request(serverId, WORKSPACE_DIRECTORY_ROUTES.list, decodeWorkspaceDirectory, {
              method: "POST",
              body: { agentId: parsed.agentId, path: parsed.path },
            }),
          );
        },
      }),
      previewSharedFile: scopedHandler(parsePreviewSharedFile, {
        local: async (parsed) => {
          const generation = filePreviewPages.generation;
          const sharedFile = await runCauseEffect(service.resolveSharedFile(parsed.path, { followLinks: true }));
          const preview = await runCauseEffect(
            localFilePreview(sharedFile.path, sharedFile.name, sharedFile.size, generation, parsed.maxBytes),
          );
          return withRevealOnly(preview, !isOpenableAttachmentName(sharedFile.path));
        },
        remote: async (parsed, serverId) => {
          const generation = filePreviewPages.generation;
          const downloaded = await runCauseEffect(
            remoteServers.downloadSharedFile(parsed.path, serverId, parsed.maxBytes),
          );
          return remoteFilePreview(downloaded, generation);
        },
      }),
      previewWorkspaceFile: scopedHandler(parsePreviewWorkspaceFile, {
        local: async (parsed) => {
          const generation = filePreviewPages.generation;
          const workspaceFile = await runCauseEffect(
            service.resolveLocalWorkspaceFile(parsed.agentId, parsed.path, { exactPath: parsed.exactPath === true }),
          );
          const preview = await runCauseEffect(
            localFilePreview(workspaceFile.path, workspaceFile.name, workspaceFile.size, generation, parsed.maxBytes),
          );
          return withRevealOnly(preview, !workspaceFile.insideWorkspace);
        },
        remote: async (parsed, serverId) => {
          const generation = filePreviewPages.generation;
          const downloaded = await runCauseEffect(
            remoteServers.downloadWorkspaceFile(
              parsed.agentId,
              parsed.path,
              serverId,
              parsed.maxBytes,
              parsed.exactPath === true,
            ),
          );
          return remoteFilePreview(downloaded, generation);
        },
      }),
      readSpreadsheetCell: scopedHandler(parseSpreadsheetCell, {
        local: async (parsed) =>
          readSpreadsheetCell(await spreadsheetFilePath(parsed.file), parsed.sheet, parsed.row, parsed.column),
        remote: (parsed, serverId) => {
          requireSpreadsheetCells(serverId);
          return runCauseEffect(
            remoteServers.request(serverId, SPREADSHEET_CELLS_ROUTES.read, decodeSpreadsheetCellValue, {
              method: "POST",
              body: parsed,
            }),
          );
        },
      }),
      editSpreadsheetCell: scopedHandler(parseEditSpreadsheetCell, {
        local: async (parsed) =>
          editSpreadsheetCell(
            await spreadsheetFilePath(parsed.file),
            parsed.sheet,
            parsed.row,
            parsed.column,
            parsed.input,
          ),
        remote: (parsed, serverId) => {
          requireSpreadsheetCells(serverId);
          return runCauseEffect(
            remoteServers.request(serverId, SPREADSHEET_CELLS_ROUTES.edit, decodeVoid, {
              method: "POST",
              body: parsed,
            }),
          );
        },
      }),
      openSpreadsheetPreview: payloadHandler(parseSpreadsheetPreviewBytes, (bytes) => openSpreadsheetPreview(bytes)),
      renderSpreadsheetViewport: payloadHandler(parseSpreadsheetViewportInput, (input) =>
        renderSpreadsheetViewport(input),
      ),
      readSpreadsheetMedia: payloadHandler(parseSpreadsheetMediaInput, (input) =>
        readSpreadsheetMedia(input.handleId, input.assetId),
      ),
      readSpreadsheetPreviewCell: payloadHandler(parseSpreadsheetPreviewCellInput, (input) =>
        readSpreadsheetPreviewCell(input),
      ),
      closeSpreadsheetPreview: payloadHandler(parseSpreadsheetPreviewHandle, (handleId) =>
        closeSpreadsheetPreview(handleId),
      ),
    },
  };
}

export type OpenAttachmentDependencies = Pick<AttachmentIpcDependencies, "getMainWindow" | "translate"> & {
  mailbox: Pick<MailboxStore, "resolveAttachment">;
  remoteServers: Pick<RemoteServerManager, "downloadAttachment">;
};

export function openAttachmentForServer(
  { mailbox, remoteServers, getMainWindow, translate }: OpenAttachmentDependencies,
  serverId: string,
  input: Omit<OpenAttachmentInput, "action"> & { action: OpenStoredFileInput["action"] },
): Promise<void> {
  return routeToServer<void>(serverId, {
    local: async () => {
      const attachment = await runCauseEffect(mailbox.resolveAttachment(input.attachmentId));
      if (!attachment) throw new Error(sourceText("error.attachment.unavailable"));
      if (input.action === "save") {
        await saveInDownloads(attachment.name, (path) => copyFile(attachment.path, path, constants.COPYFILE_EXCL));
        return;
      }
      if (input.action === "download") {
        const safeId = basename(input.attachmentId).replace(/[^a-z0-9_-]/gi, "-") || "attachment";
        const suggestedName = basename(attachment.name) || `attachment-${safeId}`;
        const filePath = await chooseSavePath(getMainWindow(), translate, suggestedName);
        if (!filePath) return;
        await copyFile(attachment.path, filePath);
        return;
      }
      if (input.action === "reveal") {
        shell.showItemInFolder(attachment.path);
        return;
      }
      await openOrRevealPath(attachment.path);
    },
    remote: async (target) => {
      const downloaded = await runCauseEffect(
        remoteServers.downloadAttachment(input.attachmentId, target, false, input.size),
      ).catch((error: unknown) => {
        if (error instanceof AttachmentDownloadStopped && input.action !== "save") return null;
        throw error;
      });
      if (!downloaded) return;
      const suggestedName = basename(downloaded.name) || `attachment-${input.attachmentId}`;
      if (input.action === "save") {
        await saveInDownloads(suggestedName, (path) => writeFile(path, downloaded.bytes, { mode: 0o600, flag: "wx" }));
        return;
      }
      if (input.action === "download") {
        const filePath = await chooseSavePath(getMainWindow(), translate, suggestedName);
        if (!filePath) return;
        await writeFile(filePath, downloaded.bytes, { mode: 0o600 });
        return;
      }
      const cached = await cacheRemoteFile("remote-attachments", `${target}:${input.attachmentId}`, {
        name: suggestedName,
        bytes: downloaded.bytes,
      });
      if (input.action === "reveal") shell.showItemInFolder(cached);
      else await openOrRevealPath(cached);
    },
  });
}

async function cacheRemoteFile(
  directory: string,
  cacheKeyInput: string,
  downloaded: { name: string; bytes: Uint8Array },
): Promise<string> {
  const cacheKey = createHash("sha256").update(cacheKeyInput).digest("hex");
  const cacheFolder = join(app.getPath("userData"), directory, cacheKey);
  await mkdir(cacheFolder, { recursive: true, mode: 0o700 });
  const target = join(cacheFolder, safeFileName(downloaded.name) || "file");
  await writeFile(target, downloaded.bytes, { mode: 0o600 });
  await chmod(target, 0o600);
  return target;
}

async function openPath(path: string): Promise<void> {
  if (process.platform === "linux") {
    await openWithXdg(path).catch((cause: unknown) => {
      logger.warn("No app on this computer opened the file.", toLogValue(cause));
      throw new Error(sourceText("error.attachment.noApp"));
    });
    return;
  }
  const error = await shell.openPath(path);
  if (error) throw new Error(error);
}

function withRevealOnly(preview: FilePreview, revealOnly: boolean): FilePreview {
  return revealOnly ? { ...preview, revealOnly: true } : preview;
}

function remoteFilePreview(downloaded: { name: string; bytes: Uint8Array }, generation: number): FilePreview {
  const preview = filePreviewFromBytes(downloaded.name, downloaded.bytes, generation);
  return withRevealOnly(preview, !isOpenableAttachmentName(downloaded.name));
}

async function openOrRevealPath(path: string): Promise<void> {
  if (isOpenableAttachmentName(path)) await openPath(path);
  else shell.showItemInFolder(path);
}

function safeFileName(name: string): string {
  return (
    name
      .replaceAll("\\", "/")
      .split("/")
      .at(-1)
      ?.replace(/[<>:"|?*\p{Cc}]/gu, "-")
      .replace(/[. ]+$/g, "") ?? ""
  );
}

const SAVE_NAME_ATTEMPTS = 1000;

async function saveInDownloads(name: string, write: (path: string) => Promise<void>): Promise<void> {
  const safeName = safeFileName(name) || "attachment";
  const extension = extname(safeName);
  const stem = safeName.slice(0, safeName.length - extension.length);
  const folder = app.getPath("downloads");
  for (let attempt = 1; ; attempt++) {
    const path = join(folder, attempt === 1 ? safeName : `${stem} (${attempt})${extension}`);
    try {
      await write(path);
      return;
    } catch (error) {
      const exists = error instanceof Error && "code" in error && error.code === "EEXIST";
      if (!exists || attempt >= SAVE_NAME_ATTEMPTS) throw error;
    }
  }
}

export async function chooseSavePath(
  mainWindow: BrowserWindow | null,
  translate: AppTranslate,
  suggestedName: string,
): Promise<string | undefined> {
  const extension = extname(suggestedName).slice(1).toLowerCase();
  const options: Electron.SaveDialogOptions = {
    defaultPath: join(app.getPath("downloads"), suggestedName),
    filters: [{ name: translate("dialog.filter.attachment"), extensions: extension ? [extension] : ["*"] }],
    showsTagField: false,
  };
  const result =
    mainWindow && !mainWindow.isDestroyed()
      ? await dialog.showSaveDialog(mainWindow, options)
      : await dialog.showSaveDialog(options);
  return result.canceled ? undefined : result.filePath || undefined;
}

const uploadRemotePaths = Effect.fn("AttachmentIpc.uploadRemotePaths")(function* (
  remoteServers: AttachmentIpcDependencies["remoteServers"],
  serverId: string,
  paths: string[],
) {
  yield* remoteDecode(() => {
    if (paths.length > INPUT_LIMITS.attachments) {
      throw new Error(sourceText("error.attachment.tooMany", { limit: INPUT_LIMITS.attachments }));
    }
    assertRemoteAttachmentSupport(
      remoteServers,
      serverId,
      paths.map((path) => basename(path)),
    );
  });
  const files = yield* Effect.forEach(
    paths,
    (path) =>
      remoteCall(() => readFile(path)).pipe(
        Effect.map((bytes) => ({
          name: basename(path),
          mimeType: mimeTypeForName(path),
          bytes,
        })),
      ),
    { concurrency: "unbounded" },
  );
  return yield* uploadRemoteFiles(remoteServers, serverId, files);
});

const uploadRemoteImports = Effect.fn("AttachmentIpc.uploadRemoteImports")(function* (
  remoteServers: AttachmentIpcDependencies["remoteServers"],
  serverId: string,
  input: ImportAttachmentsInput,
) {
  yield* remoteDecode(() => {
    if (input.paths.length + input.data.length > INPUT_LIMITS.attachments) {
      throw new Error(sourceText("error.attachment.tooMany", { limit: INPUT_LIMITS.attachments }));
    }
    assertRemoteAttachmentSupport(remoteServers, serverId, [
      ...input.paths.map((path) => basename(path)),
      ...input.data.map((item) => basename(item.name)),
    ]);
  });
  const pathFiles = yield* Effect.forEach(
    input.paths,
    (path) =>
      remoteCall(() => readFile(path)).pipe(
        Effect.map((bytes) => ({
          name: basename(path),
          mimeType: mimeTypeForName(path),
          bytes,
        })),
      ),
    { concurrency: "unbounded" },
  );
  const files = [
    ...pathFiles,
    ...input.data.map((item) => ({
      name: basename(item.name),
      mimeType: item.mimeType,
      bytes: item.bytes,
    })),
  ];
  return yield* uploadRemoteFiles(remoteServers, serverId, files, input.requestId);
});

function uploadRemoteFiles(
  remoteServers: AttachmentIpcDependencies["remoteServers"],
  serverId: string,
  files: { name: string; mimeType: string; bytes: Uint8Array }[],
  requestId?: string,
) {
  const progressId = files.length === 1 ? requestId : undefined;
  return remoteDecode(() => {
    if (files.some((file) => file.bytes.byteLength > ATTACHMENT_LIMITS.fileBytes)) {
      throw new Error(sourceText("error.attachment.fileTooLarge"));
    }
    if (files.reduce((sum, file) => sum + file.bytes.byteLength, 0) > ATTACHMENT_LIMITS.totalBytes) {
      throw new Error(sourceText("error.attachment.totalTooLarge"));
    }
  }).pipe(
    Effect.andThen(
      Effect.forEach(
        files,
        (file) => remoteServers.uploadAttachment(file.name, file.mimeType, file.bytes, serverId, progressId),
        { concurrency: "unbounded" },
      ),
    ),
  );
}

function assertRemoteAttachmentNames(
  remoteServers: AttachmentIpcDependencies["remoteServers"],
  serverId: string,
  names: readonly string[],
): void {
  if (remoteServers.supportsCapability(serverId, TEAM_ANY_FILE_ATTACHMENTS_CAPABILITY)) return;
  for (const name of names) assertSupportedAttachmentName(name);
}

function assertRemoteAttachmentSupport(
  remoteServers: AttachmentIpcDependencies["remoteServers"],
  serverId: string,
  names: readonly string[],
): void {
  assertRemoteAttachmentNames(remoteServers, serverId, names);
  if (
    names.some((name) =>
      MEDIA_ATTACHMENT_EXTENSIONS.some((extension) => extension === attachmentFileExtension(name)),
    ) &&
    !remoteServers.supportsCapability(serverId, TEAM_MEDIA_ATTACHMENTS_CAPABILITY)
  ) {
    throw new Error(sourceText("error.attachment.mediaUnsupported"));
  }
  if (
    names.some((name) =>
      ARCHIVE_ATTACHMENT_EXTENSIONS.some((extension) => extension === attachmentFileExtension(name)),
    ) &&
    !remoteServers.supportsCapability(serverId, TEAM_ZIP_ATTACHMENTS_CAPABILITY)
  ) {
    throw new Error(sourceText("error.attachment.zipUnsupported"));
  }
  if (
    names.some((name) => MP4_ATTACHMENT_EXTENSIONS.some((extension) => extension === attachmentFileExtension(name))) &&
    !remoteServers.supportsCapability(serverId, TEAM_MP4_ATTACHMENTS_CAPABILITY)
  ) {
    throw new Error(sourceText("error.attachment.mp4Unsupported"));
  }
  if (
    names.some((name) => SVG_ATTACHMENT_EXTENSIONS.some((extension) => extension === attachmentFileExtension(name))) &&
    !remoteServers.supportsCapability(serverId, TEAM_SVG_ATTACHMENTS_CAPABILITY)
  ) {
    throw new Error(sourceText("error.attachment.svgUnsupported"));
  }
  if (!names.some((name) => attachmentFileExtension(name) === "eml")) return;
  if (remoteServers.supportsCapability(serverId, TEAM_EML_ATTACHMENTS_CAPABILITY)) return;
  throw new Error(sourceText("error.attachment.emlUnsupported"));
}

class AttachmentArchiveFailed extends Schema.TaggedError<AttachmentArchiveFailed>()("AttachmentArchiveFailed", {
  cause: Schema.Defect(),
}) {}

const { io: archiveIO } = causeHelpers(AttachmentArchiveFailed);

function archiveFailure(message: string): Effect.Effect<never, AttachmentArchiveFailed> {
  return Effect.fail(new AttachmentArchiveFailed({ cause: new Error(message) }));
}

const saveAttachmentArchive = Effect.fn("Attachments.saveArchive")(function* (
  input: DownloadAttachmentsInput,
  chooseDestination: () => Effect.Effect<string | undefined, AttachmentArchiveFailed>,
  readAttachment: (
    item: DownloadAttachmentsInput["attachments"][number],
  ) => Effect.Effect<Uint8Array, AttachmentArchiveFailed>,
) {
  const destination = yield* chooseDestination();
  if (!destination) return;
  const files: Zippable = {};
  const usedNames = new Set<string>();
  let totalBytes = 0;
  for (const item of input.attachments) {
    const bytes = yield* readAttachment(item);
    totalBytes += bytes.byteLength;
    if (bytes.byteLength > ATTACHMENT_LIMITS.fileBytes)
      return yield* archiveFailure(sourceText("error.attachment.fileTooLarge"));
    if (totalBytes > ATTACHMENT_LIMITS.totalBytes)
      return yield* archiveFailure(sourceText("error.attachment.totalTooLarge"));
    const safeName = safeFileName(item.name) || "attachment";
    const extension = extname(safeName);
    const stem = safeName.slice(0, safeName.length - extension.length);
    let name = safeName;
    let suffix = 2;
    while (usedNames.has(name.toLowerCase()) || name === "__proto__") {
      name = `${stem} (${suffix++})${extension}`;
    }
    usedNames.add(name.toLowerCase());
    files[`./${name}`] = bytes;
  }
  const archive = yield* Effect.callback<Uint8Array, AttachmentArchiveFailed>((resume) => {
    zip(files, { level: 6 }, (error, data) =>
      resume(error ? Effect.fail(new AttachmentArchiveFailed({ cause: error })) : Effect.succeed(data)),
    );
  });
  const temporary = `${destination}.${randomUUID()}.tmp`;
  yield* archiveIO(() => writeFile(temporary, archive, { mode: 0o600, flag: "wx" })).pipe(
    Effect.andThen(archiveIO(() => rename(temporary, destination))),
    Effect.ensuring(Effect.promise(() => rm(temporary, { force: true }))),
  );
});

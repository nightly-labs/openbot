import { readFile, stat } from "node:fs/promises";
import { isAbsolute, relative, resolve } from "node:path";
import { playableMediaKind } from "@openbot/contracts/attachment-files";
import { CHAT_VISUAL_PAGE_LIMIT, isChatVisualMimeType } from "@openbot/contracts/chat-visual";
import { LOCAL_SERVER_ID } from "@openbot/contracts/ipc";
import type { AppTranslate } from "@openbot/i18n";
import { createOpenBotLogger, toLogValue } from "@openbot/logging";
import { app, session } from "electron";
import type { AgentService } from "../backend/agent-service";
import { runCauseEffect } from "../backend/effect-boundary";
import { isMissingFileError } from "../backend/file-errors";
import type { MailboxStore } from "../backend/mailbox-store";
import { applicationContentType } from "./application-content-type";
import type { AttachmentPreviews } from "./attachment-previews";
import {
  attachmentCorsHeaders,
  attachmentDocumentHeaders,
  type ChatVisualUnavailableText,
  chatVisualResponse,
  chatVisualUnavailableResponse,
  staticChatVisualOptions,
} from "./chat-visual-protocol";
import { inlineContentDisposition } from "./content-disposition";
import { buildContentSecurityPolicy, readSelfHostedSignalOrigin } from "./content-security-policy";
import { filePreviewPages } from "./file-preview-pages";
import { byteRange, bytesResponse, fileResponse, pieceResponse } from "./file-response";
import { canAnswerRemoteRanges, type RemoteAttachment } from "./remote-attachment-cache";
import { REMOTE_ATTACHMENT_BUFFER_PIECES, REMOTE_ATTACHMENT_PIECE_BYTES } from "./remote-attachment-pieces";
import { RemoteRequestError } from "./remote-server-errors";
import type { RemoteServerManager } from "./remote-server-manager";
import { parseRemoteAvatarUrl, remoteAttachmentPreviewSize } from "./remote-server-urls";
import { canCheckRendererPermission, canRequestRendererPermission } from "./renderer-permissions";
import type { TeamStore } from "./team-store";
import { isTrustedRendererUrl } from "./trusted-renderer";

export function configureContentSecurityPolicy(): void {
  const policy = buildContentSecurityPolicy(
    app.isPackaged,
    process.env.REMOTE_SIGNAL_URL,
    readSelfHostedSignalOrigin(process.env.OPENBOT_AUTH_API_URL, process.env.OPENBOT_REMOTE_SIGNAL_URL),
  );

  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    if (details.resourceType !== "mainFrame" || !isTrustedRendererUrl(details.url)) {
      callback(details.responseHeaders === undefined ? {} : { responseHeaders: details.responseHeaders });
      return;
    }
    callback({
      responseHeaders: {
        ...details.responseHeaders,
        "Content-Security-Policy": [policy],
      },
    });
  });
}

export function configureRendererPermissions(): void {
  session.defaultSession.setPermissionCheckHandler((_webContents, permission, requestingOrigin, details) =>
    canCheckRendererPermission(permission, requestingOrigin, details),
  );
  session.defaultSession.setPermissionRequestHandler((_webContents, permission, callback, details) => {
    const mediaTypes = ("mediaTypes" in details ? details.mediaTypes : undefined) ?? [];
    callback(
      canRequestRendererPermission(permission, {
        requestingUrl: details.requestingUrl,
        isMainFrame: details.isMainFrame,
        mediaTypes,
      }),
    );
  });
}

export interface AttachmentProtocolDependencies {
  mailbox: MailboxStore;
  agents: AgentService;
  remoteServers: RemoteServerManager;
  attachmentPreviews: AttachmentPreviews;
  translate: AppTranslate;
}

type UnavailablePageReason = "missing" | "tooLarge" | "server" | "unreadable";

function unavailablePageText(translate: AppTranslate, reason: UnavailablePageReason): ChatVisualUnavailableText {
  const title = translate("chat.visual.pageUnavailable");
  switch (reason) {
    case "missing":
      return { title, reason: translate("chat.visual.pageMissing"), step: translate("chat.visual.pageMakeAgain") };
    case "tooLarge":
      return {
        title,
        reason: translate("chat.visual.pageTooLarge", { megabytes: CHAT_VISUAL_PAGE_LIMIT / (1_024 * 1_024) }),
        step: translate("chat.visual.pageMakeSmaller"),
      };
    case "server":
      return {
        title,
        reason: translate("chat.visual.pageServerFailed"),
        step: translate("chat.visual.pageCheckServer"),
      };
    case "unreadable":
      return { title, reason: translate("chat.visual.pageUnreadable"), step: translate("chat.visual.pageMakeAgain") };
  }
}

function asksForPreview(url: URL): boolean {
  return url.searchParams.get("preview") === "1";
}

function asksToOpen(url: URL): boolean {
  return url.searchParams.get("open") === "1";
}

function hostRequestStatus(error: unknown): number | null {
  let current = error;
  for (let depth = 0; depth < 4 && current instanceof Error; depth += 1) {
    if (current instanceof RemoteRequestError) return current.status;
    current = current.cause;
  }
  return null;
}

export function configureAttachmentProtocol({
  mailbox,
  agents,
  remoteServers,
  attachmentPreviews,
  translate,
}: AttachmentProtocolDependencies): void {
  const logger = createOpenBotLogger("attachment-protocol");
  const unavailableVisual = (url: URL, reason: UnavailablePageReason) =>
    chatVisualUnavailableResponse(url, unavailablePageText(translate, reason));
  session.defaultSession.protocol.handle("openbot-attachment", async (request) => {
    try {
      const url = new URL(request.url);
      const id = url.pathname.split("/").filter(Boolean).at(-1);
      const attachment = id ? await runCauseEffect(mailbox.resolveAttachment(id)) : null;
      if (!id || !attachment) return new Response("Not found", { status: 404 });
      const copy =
        asksForPreview(url) && attachment.mimeType.startsWith("image/")
          ? await runCauseEffect(attachmentPreviews.file(id, { path: attachment.path, mimeType: attachment.mimeType }))
          : null;
      const shown = copy ?? attachment;
      return await runCauseEffect(
        fileResponse(
          shown.path,
          {
            "Content-Type": shown.mimeType,
            "Cache-Control": "no-store",
            ...attachmentCorsHeaders(request.headers.get("Origin")),
            ...attachmentDocumentHeaders(shown.mimeType),
            "X-Content-Type-Options": "nosniff",
            "Content-Disposition": inlineContentDisposition(attachment.name),
          },
          request.headers.get("Range"),
        ),
      );
    } catch {
      return new Response("Not found", { status: 404 });
    }
  });
  session.defaultSession.protocol.handle("openbot-remote-attachment", async (request) => {
    try {
      const url = new URL(request.url);
      const serverId = decodeURIComponent(url.hostname);
      const attachmentId = decodeURIComponent(url.pathname.split("/").filter(Boolean)[0] ?? "");
      if (!serverId || !attachmentId) return new Response("Not found", { status: 404 });
      const shownHeaders = (attachment: RemoteAttachment) => ({
        "Content-Type": attachment.mimeType,
        "Cache-Control": "no-store",
        ...attachmentCorsHeaders(request.headers.get("Origin")),
        ...attachmentDocumentHeaders(attachment.mimeType),
        "X-Content-Type-Options": "nosniff",
        "Content-Disposition": inlineContentDisposition(attachment.name),
      });
      const size = remoteAttachmentPreviewSize(url);
      const range =
        size &&
        !asksForPreview(url) &&
        remoteServers.supportsAttachmentRanges(serverId) &&
        !remoteServers.hasCachedAttachment(serverId, attachmentId)
          ? byteRange(request.headers.get("Range"), size)
          : null;
      if (range === "unsatisfiable")
        return new Response(null, {
          status: 416,
          headers: { ...attachmentCorsHeaders(request.headers.get("Origin")), "Content-Range": `bytes */${size}` },
        });
      if (size && range) {
        const piece = (index: number) =>
          runCauseEffect(remoteServers.downloadAttachmentPiece(attachmentId, serverId, size, index));
        const first = await piece(Math.floor(range.start / REMOTE_ATTACHMENT_PIECE_BYTES));
        if (playableMediaKind(first.mimeType) !== null) {
          await runCauseEffect(remoteServers.prepareAttachmentPlayback(attachmentId, serverId, size));
          return pieceResponse(
            {
              size,
              pieceBytes: REMOTE_ATTACHMENT_PIECE_BYTES,
              bufferPieces: REMOTE_ATTACHMENT_BUFFER_PIECES,
              readAhead: () => remoteServers.attachmentPieceReadAhead(serverId),
              safeBufferBytes: (remainingBytes) =>
                remoteServers.attachmentSafeBufferBytes(serverId, attachmentId, size, remainingBytes),
              piece: (index) => piece(index).then((loaded) => loaded.bytes),
            },
            shownHeaders(first),
            range,
          );
        }
      }
      const attachment = await runCauseEffect(
        asksForPreview(url)
          ? remoteServers.downloadAttachmentPreview(attachmentId, serverId)
          : remoteServers.downloadAttachment(
              attachmentId,
              serverId,
              true,
              remoteAttachmentPreviewSize(url),
              !asksToOpen(url),
            ),
      );
      return bytesResponse(
        attachment.bytes,
        shownHeaders(attachment),
        canAnswerRemoteRanges(attachment) ? request.headers.get("Range") : undefined,
      );
    } catch (error) {
      logger.warn("A remote attachment could not be shown.", { cause: toLogValue(error) });
      const hostSaysMissing = hostRequestStatus(error) === 404;
      return new Response(hostSaysMissing ? "Not found" : "Download failed", {
        status: hostSaysMissing ? 404 : 502,
        headers: attachmentCorsHeaders(request.headers.get("Origin")),
      });
    }
  });
  session.defaultSession.protocol.handle("openbot-visual", async (request) => {
    const url = URL.parse(request.url);
    if (!url) return new Response("Not found", { status: 404 });
    if (url.hostname === "preview") {
      try {
        return await filePreviewPages.response(request);
      } catch {
        return new Response("Not found", { status: 404 });
      }
    }
    try {
      const id = url.hostname === "file" ? url.pathname.split("/").filter(Boolean).at(-1) : undefined;
      const attachment = id ? await runCauseEffect(mailbox.resolveAttachment(id)) : null;
      if (!attachment) return unavailableVisual(url, "missing");
      if (!isChatVisualMimeType(attachment.mimeType)) return unavailableVisual(url, "unreadable");
      if ((await stat(attachment.path)).size > CHAT_VISUAL_PAGE_LIMIT) return unavailableVisual(url, "tooLarge");
      return chatVisualResponse(await readFile(attachment.path), {}, staticChatVisualOptions(url));
    } catch (error) {
      return unavailableVisual(url, isMissingFileError(error) ? "missing" : "unreadable");
    }
  });
  session.defaultSession.protocol.handle("openbot-remote-visual", async (request) => {
    const url = URL.parse(request.url);
    if (!url) return new Response("Not found", { status: 404 });
    try {
      const serverId = decodeURIComponent(url.hostname);
      const attachmentId = decodeURIComponent(url.pathname.split("/").filter(Boolean)[0] ?? "");
      if (!serverId || !attachmentId) return unavailableVisual(url, "unreadable");
      const attachment = await runCauseEffect(remoteServers.downloadAttachment(attachmentId, serverId));
      if (!isChatVisualMimeType(attachment.mimeType)) return unavailableVisual(url, "unreadable");
      if (attachment.bytes.byteLength > CHAT_VISUAL_PAGE_LIMIT) return unavailableVisual(url, "tooLarge");
      return chatVisualResponse(attachment.bytes, {}, staticChatVisualOptions(url));
    } catch (error) {
      logger.warn("A remote visual reply could not be shown.", { cause: toLogValue(error) });
      return unavailableVisual(url, error instanceof RemoteRequestError && error.status === 404 ? "missing" : "server");
    }
  });
  session.defaultSession.protocol.handle("openbot-avatar", async (request) => {
    try {
      const url = new URL(request.url);
      if (url.hostname !== "agent" && url.hostname !== "channel") return new Response("Not found", { status: 404 });
      const id = decodeURIComponent(url.pathname.split("/").filter(Boolean)[0] ?? "");
      const avatar = !id ? null : url.hostname === "agent" ? agents.resolveAvatar(id) : agents.resolveChannelImage(id);
      if (!avatar || avatar.version !== url.searchParams.get("v")) {
        return new Response("Not found", { status: 404 });
      }
      return await runCauseEffect(
        fileResponse(avatar.path, {
          "Content-Type": avatar.mimeType,
          "Cache-Control": "private, max-age=31536000, immutable",
          "X-Content-Type-Options": "nosniff",
        }),
      );
    } catch {
      return new Response("Not found", { status: 404 });
    }
  });
  session.defaultSession.protocol.handle("openbot-remote-avatar", async (request) => {
    try {
      const target = parseRemoteAvatarUrl(request.url);
      if (!target) return new Response("Not found", { status: 404 });
      const avatar = await runCauseEffect(
        target.kind === "agent"
          ? remoteServers.downloadAgentAvatar(target.id, target.serverId, target.version)
          : remoteServers.downloadChannelImage(target.id, target.serverId, target.version),
      );
      return new Response(Buffer.from(avatar.bytes), {
        headers: {
          "Content-Type": avatar.mimeType,
          "Cache-Control": "private, max-age=31536000, immutable",
          "X-Content-Type-Options": "nosniff",
        },
      });
    } catch {
      return new Response("Not found", { status: 404 });
    }
  });
}

export interface ServerLogoProtocolDependencies {
  teamStore: TeamStore;
  remoteServers: RemoteServerManager;
}

export function configureServerLogoProtocols({ teamStore, remoteServers }: ServerLogoProtocolDependencies): void {
  session.defaultSession.protocol.handle("openbot-server-logo", async (request) => {
    try {
      const url = new URL(request.url);
      const logo = teamStore.resolveLogo();
      if (url.hostname !== LOCAL_SERVER_ID || !logo || logo.version !== url.searchParams.get("v")) {
        return new Response("Not found", { status: 404 });
      }
      return await runCauseEffect(
        fileResponse(logo.path, {
          "Content-Type": logo.mimeType,
          "Cache-Control": "private, max-age=31536000, immutable",
          "X-Content-Type-Options": "nosniff",
        }),
      );
    } catch {
      return new Response("Not found", { status: 404 });
    }
  });
  session.defaultSession.protocol.handle("openbot-remote-server-logo", async (request) => {
    try {
      const url = new URL(request.url);
      const serverId = decodeURIComponent(url.hostname);
      const version = url.searchParams.get("v");
      if (!serverId || !version) return new Response("Not found", { status: 404 });
      const logo = await runCauseEffect(remoteServers.downloadServerLogo(serverId, version));
      return new Response(Buffer.from(logo.bytes), {
        headers: {
          "Content-Type": logo.mimeType,
          "Cache-Control": "private, max-age=31536000, immutable",
          "X-Content-Type-Options": "nosniff",
        },
      });
    } catch {
      return new Response("Not found", { status: 404 });
    }
  });
}

export function configureApplicationProtocol(): void {
  const rendererRoot = resolve(__dirname, "../renderer");
  session.defaultSession.protocol.handle("openbot-app", async (request) => {
    try {
      const url = new URL(request.url);
      if (url.host !== "app") return new Response("Not found", { status: 404 });
      const pathname = decodeURIComponent(url.pathname === "/" ? "/index.html" : url.pathname);
      const filePath = resolve(rendererRoot, `.${pathname}`);
      const candidate = relative(rendererRoot, filePath);
      if (candidate.startsWith("..") || isAbsolute(candidate)) {
        return new Response("Not found", { status: 404 });
      }
      return new Response(await readFile(filePath), {
        headers: {
          "Content-Type": applicationContentType(filePath),
          "Cache-Control": "no-store",
          "X-Content-Type-Options": "nosniff",
        },
      });
    } catch {
      return new Response("Not found", { status: 404 });
    }
  });
}

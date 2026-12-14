import { parseExportInstanceInput } from "@openbot/contracts/ipc";
import {
  INSTANCE_TRANSFER_CHUNKS_CAPABILITY,
  INSTANCE_TRANSFER_CHUNKS_ROUTES,
} from "@openbot/contracts/team-protocol/instance-transfer-chunks-v1";
import {
  INSTANCE_TRANSFER_FULL_COPY_CAPABILITY,
  INSTANCE_TRANSFER_FULL_COPY_ROUTES,
} from "@openbot/contracts/team-protocol/instance-transfer-full-copy-v1";
import {
  INSTANCE_TRANSFER_LARGE_CAPABILITY,
  INSTANCE_TRANSFER_LARGE_ROUTES,
} from "@openbot/contracts/team-protocol/instance-transfer-large-v1";
import { sourceText } from "@openbot/i18n/source";
import { runCauseEffect } from "../../backend/effect-boundary";
import type { TeamApiInstanceTransfer } from "./dependencies";
import { HttpError } from "./http-error";
import type { RouteOutcome, TeamApiRequestContext } from "./request-context";
import { readBinary, readJson, requireAdmin, stringField } from "./request-helpers";
import { answer, previewForClient } from "./route-agent-import";
import { sendFile } from "./route-files";

const ROUTES: ReadonlySet<string> = new Set([
  ...Object.values(INSTANCE_TRANSFER_CHUNKS_ROUTES),
  ...Object.values(INSTANCE_TRANSFER_FULL_COPY_ROUTES),
  ...Object.values(INSTANCE_TRANSFER_LARGE_ROUTES),
]);
const LARGE_ROUTES: ReadonlySet<string> = new Set(Object.values(INSTANCE_TRANSFER_LARGE_ROUTES));

function queryIndex(value: string | null): number {
  if (value === null || !/^\d{1,4}$/u.test(value)) throw new HttpError(400, "index is required.");
  return Number(value);
}

function querySha256(value: string | null): string {
  if (value === null || !/^[0-9a-f]{64}$/u.test(value)) throw new HttpError(400, "sha256 is required.");
  return value;
}

export async function routeInstanceTransferChunks(
  context: TeamApiRequestContext,
  instanceTransfer: TeamApiInstanceTransfer | undefined,
): Promise<RouteOutcome> {
  const { method, url, capabilities, member, request, response, json } = context;
  if (method !== "POST" || !ROUTES.has(url.pathname)) return "unmatched";
  if (!instanceTransfer || !capabilities.has(INSTANCE_TRANSFER_CHUNKS_CAPABILITY))
    throw new HttpError(400, sourceText("error.team.instanceTransferUnsupported"));
  if (
    url.pathname === INSTANCE_TRANSFER_FULL_COPY_ROUTES.exportBegin &&
    !capabilities.has(INSTANCE_TRANSFER_FULL_COPY_CAPABILITY)
  )
    throw new HttpError(400, sourceText("error.team.instanceTransferUnsupported"));
  const large = LARGE_ROUTES.has(url.pathname);
  if (large && !capabilities.has(INSTANCE_TRANSFER_LARGE_CAPABILITY))
    throw new HttpError(400, sourceText("error.team.instanceTransferUnsupported"));
  requireAdmin(member);
  const { chunks } = instanceTransfer;
  const size = large ? "large" : "v1";

  switch (url.pathname) {
    case INSTANCE_TRANSFER_LARGE_ROUTES.uploadBegin:
    case INSTANCE_TRANSFER_CHUNKS_ROUTES.uploadBegin: {
      const body = await readJson(request);
      const bytes = typeof body.size === "number" ? body.size : 0;
      const sha256 = stringField(body, "sha256", false, 64);
      return json(
        200,
        await answer(() => runCauseEffect(chunks.beginUpload({ size: bytes, sha256 }, member.id, size)), 400),
      );
    }
    case INSTANCE_TRANSFER_CHUNKS_ROUTES.uploadChunk: {
      const uploadId = url.searchParams.get("uploadId");
      if (!uploadId || uploadId.length > 128) throw new HttpError(400, "uploadId is required.");
      const input = {
        uploadId,
        index: queryIndex(url.searchParams.get("index")),
        sha256: querySha256(url.searchParams.get("sha256")),
      };
      const read = (limit: number) =>
        readBinary(request, limit).catch((error: unknown) => {
          if (error instanceof HttpError && error.status === 413)
            throw new HttpError(413, sourceText("error.import.transferPartInvalid"));
          throw error;
        });
      return json(200, await answer(() => runCauseEffect(chunks.writePart(input, read, member.id)), 400));
    }
    case INSTANCE_TRANSFER_CHUNKS_ROUTES.uploadFinish: {
      const uploadId = stringField(await readJson(request), "uploadId");
      const preview = await answer(() => runCauseEffect(chunks.finishUpload(uploadId, member.id)), 400);
      return json(
        200,
        await previewForClient(preview, capabilities, (token) => instanceTransfer.discard(token, member.id)),
      );
    }
    case INSTANCE_TRANSFER_CHUNKS_ROUTES.uploadAbort:
      await runCauseEffect(chunks.abortUpload(stringField(await readJson(request), "uploadId"), member.id));
      return json(200, {});
    case INSTANCE_TRANSFER_LARGE_ROUTES.exportBegin:
    case INSTANCE_TRANSFER_FULL_COPY_ROUTES.exportBegin:
    case INSTANCE_TRANSFER_CHUNKS_ROUTES.exportBegin: {
      let input: ReturnType<typeof parseExportInstanceInput>;
      try {
        input = parseExportInstanceInput(await readJson(request));
      } catch (error) {
        throw new HttpError(400, error instanceof Error ? error.message : "Invalid export.");
      }
      return json(200, await answer(() => runCauseEffect(chunks.beginExport(input, member.id, size)), 400));
    }
    case INSTANCE_TRANSFER_CHUNKS_ROUTES.exportChunk: {
      const body = await readJson(request);
      const exportId = stringField(body, "exportId");
      const index = typeof body.index === "number" ? body.index : -1;
      const part = await answer(() => runCauseEffect(chunks.exportPart(exportId, index, member.id)), 400);
      return sendFile(
        response,
        part.path,
        null,
        (size) => ({
          "Content-Type": "application/octet-stream",
          "Content-Length": String(size),
          "Content-Disposition": `attachment; filename*=UTF-8''openbot-transfer-${index}.part`,
          "X-Content-Type-Options": "nosniff",
        }),
        { start: part.start, length: part.length },
      );
    }
    case INSTANCE_TRANSFER_CHUNKS_ROUTES.exportDone:
      await runCauseEffect(chunks.finishExport(stringField(await readJson(request), "exportId"), member.id));
      return json(200, {});
  }
  return "unmatched";
}

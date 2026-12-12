import { stat } from "node:fs/promises";
import { dirname } from "node:path";
import type { ApplyInstanceTransferInput } from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import { diskSpace } from "../backend/storage-usage";
import type { ArchiveFile } from "./agent-archive";
import { type ArchiveOperationError, archiveCall, archiveFailure } from "./archive-effects";
import { FREE_SPACE_MARGIN_BYTES } from "./instance-transfer-chunks";
import { LIBRARY_FOLDER, SERVER_FOLDER, SHARED_FOLDER, type TransferManifest } from "./instance-transfer-manifest";

function importSizes(archive: ArchiveFile, manifest: TransferManifest, input: ApplyInstanceTransferInput) {
  const agents = new Set(input.keys);
  const channels = new Set(
    manifest.channels.filter((channel) => channel.members.some((key) => agents.has(key))).map((channel) => channel.key),
  );
  const attachments = new Map<string, number>();
  let destination = 0;
  let temporary = 0;
  for (const { name, size } of archive.entries.values()) {
    const [folder, key, section, part] = name.split("/", 4);
    if (folder === "agents" && key && agents.has(key)) {
      destination += size;
      if (section !== "history" || part !== "files") continue;
    } else if (folder === "channels" && key && channels.has(key)) {
      destination += size;
      if (section !== "files") continue;
    } else {
      if (
        (folder === SHARED_FOLDER && manifest.shared) ||
        (folder === LIBRARY_FOLDER && input.includeSettings) ||
        (folder === SERVER_FOLDER && input.includeServerPreferences)
      )
        destination += size;
      continue;
    }
    const group = `${folder}/${key}`;
    const bytes = (attachments.get(group) ?? 0) + size;
    attachments.set(group, bytes);
    temporary = Math.max(temporary, bytes);
  }
  return { destination, temporary };
}

export const checkImportSpace = Effect.fn("InstanceTransfer.checkImportSpace")(function* (
  archive: ArchiveFile,
  manifest: TransferManifest,
  input: ApplyInstanceTransferInput,
  sharedRoot: string,
  scratch: string,
  space: typeof diskSpace = diskSpace,
): Effect.fn.Return<void, ArchiveOperationError> {
  const { destination, temporary } = importSizes(archive, manifest, input);
  if (!destination) return;
  const root = dirname(sharedRoot);
  const separate =
    temporary > 0 &&
    (yield* archiveCall(async () => (await stat(root)).dev !== (await stat(scratch)).dev).pipe(
      Effect.orElseSucceed(() => false),
    ));
  const { freeBytes } = yield* space(root);
  if (freeBytes !== null && freeBytes < destination + (separate ? 0 : temporary) + FREE_SPACE_MARGIN_BYTES)
    return yield* archiveFailure(new Error(sourceText("error.import.transferNoSpace")));
  if (separate) {
    const disk = yield* space(scratch);
    if (disk.freeBytes !== null && disk.freeBytes < temporary + FREE_SPACE_MARGIN_BYTES)
      return yield* archiveFailure(new Error(sourceText("error.import.transferNoSpace")));
  }
});

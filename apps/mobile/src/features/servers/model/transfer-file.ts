import { sourceText } from "@openbot/i18n/source";
import type { RemoteFileUpload } from "@openbot/team-client/remote-peer";
import * as DocumentPicker from "expo-document-picker";
import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import type { AgentExportFile } from "@/features/workspace/model/workspace-types";
import { readFileBase64, readFileBase64Part, readFileBytes } from "@/shared/lib/read-file-base64";
import { inShareSheetTurn } from "@/shared/lib/share-sheet-turn";
import { currentText } from "@/shared/lib/text";

const ZIP_TYPES = ["application/zip", "application/x-zip-compressed", "application/octet-stream"];

export interface PickedZip extends AgentExportFile {
  readBytes: (offset: number, length: number) => Promise<Uint8Array>;
  release: () => void;
}

export async function pickZipFile(): Promise<PickedZip | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: ZIP_TYPES,
    multiple: false,
    copyToCacheDirectory: true,
  });
  const asset = result.canceled ? undefined : result.assets[0];
  if (!asset) return null;
  const file = new File(asset.uri);
  const release = () => {
    if (file.exists) file.delete();
  };
  if (!asset.name.toLowerCase().endsWith(".zip") || file.size === 0) {
    release();
    throw new Error(sourceText("error.import.chooseZip"));
  }
  return {
    name: asset.name,
    size: file.size,
    readAll: () => readFileBase64(file),
    readPart: (offset, length) => readFileBase64Part(file, offset, length),
    readBytes: (offset, length) => readFileBytes(file, offset, length),
    release,
  };
}

export function keepTransferFile(download: RemoteFileUpload): { uri: string; release: () => void } {
  const file = new File(Paths.cache, `${Date.now()}-openbot-transfer.zip`);
  file.writeSync(download.base64, { encoding: "base64" });
  return {
    uri: file.uri,
    release: () => {
      if (file.exists) file.delete();
    },
  };
}

export async function shareTransferFile(uri: string): Promise<void> {
  const { t } = currentText();
  if (!(await Sharing.isAvailableAsync())) throw new Error(t("mobile.server.transfer.sharingUnavailable"));
  await inShareSheetTurn(() =>
    Sharing.shareAsync(uri, {
      mimeType: "application/zip",
      UTI: "public.zip-archive",
      dialogTitle: t("mobile.server.transfer.export"),
    }),
  );
}

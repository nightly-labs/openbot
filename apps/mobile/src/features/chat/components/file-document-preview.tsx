import { SPREADSHEET_MAX_COLUMNS, SPREADSHEET_MAX_ROWS } from "@openbot/contracts/spreadsheet-workbook";
import { bytesToBase64 } from "@openbot/team-client/base64";
import { File, FileMode } from "expo-file-system";
import { Typography } from "heroui-native";
import { useThemeColor } from "heroui-native/hooks";
import { useCallback, useEffect, useState } from "react";
import { View } from "react-native";
import { expoGoDomOptions } from "@/shared/lib/expo-go-dom";
import { useText } from "@/shared/lib/text";
import { FILE_CHUNK_BYTES } from "../model/chunked-file";
import SpreadsheetPreview from "./spreadsheet-preview.dom";

export interface DocumentPreviewProps {
  uri: string;
  title: string;
  insets: { top: number; bottom: number };
}

export const DOM_OPTIONS = {
  ...expoGoDomOptions,
  style: { flex: 1 },
  containerStyle: { flex: 1 },
  scrollEnabled: false,
};

export function SpreadsheetFilePreview({ uri, title, insets }: DocumentPreviewProps) {
  const { t, format } = useText();
  const [background, foreground, muted, border, field] = useThemeColor([
    "background",
    "foreground",
    "muted",
    "border",
    "default",
  ]);
  const file = useFileSize(uri);
  const readChunk = useFileChunkReader(uri);
  if (file.error) return <PreviewMessage text={t("mobile.chat.preview.spreadsheetFailed")} />;
  if (file.size === null) return <PreviewMessage text={t("common.loading")} />;
  return (
    <SpreadsheetPreview
      source={uri}
      size={file.size}
      readChunk={readChunk}
      title={title}
      locale={format.locale}
      insets={insets}
      colors={{
        background: String(background),
        foreground: String(foreground),
        muted: String(muted),
        border: String(border),
        field: String(field),
      }}
      loadingText={t("common.loading")}
      failedText={t("mobile.chat.preview.spreadsheetFailed")}
      tooLargeText={t("mobile.chat.preview.spreadsheetTooLarge")}
      truncatedText={t("mobile.chat.preview.spreadsheetTruncated", {
        rows: format.number(SPREADSHEET_MAX_ROWS),
        columns: format.number(SPREADSHEET_MAX_COLUMNS),
      })}
      dom={DOM_OPTIONS}
    />
  );
}

export function PreviewMessage({ text }: { text: string }) {
  return (
    <View className="flex-1 items-center justify-center px-6">
      <Typography.Paragraph className="text-center text-muted">{text}</Typography.Paragraph>
    </View>
  );
}

const LOADING_FILE = { size: null, error: false };

function fileSize(uri: string): { uri: string; size: number | null; error: boolean } {
  try {
    const file = new File(uri);
    return file.exists && file.size > 0 ? { uri, size: file.size, error: false } : { uri, size: null, error: true };
  } catch {
    return { uri, size: null, error: true };
  }
}

export function useFileSize(uri: string): { size: number | null; error: boolean } {
  const [state, setState] = useState<{ uri: string; size: number | null; error: boolean } | null>(null);
  useEffect(() => setState(fileSize(uri)), [uri]);
  return state?.uri === uri ? state : LOADING_FILE;
}

export function useFileChunkReader(uri: string) {
  return useCallback(
    async (offset: number) => {
      const handle = new File(uri).open(FileMode.ReadOnly);
      try {
        handle.offset = offset;
        return bytesToBase64(await handle.readBytes(FILE_CHUNK_BYTES));
      } finally {
        handle.close();
      }
    },
    [uri],
  );
}

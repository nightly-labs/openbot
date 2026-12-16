import { useThemeColor } from "heroui-native/hooks";
import { useText } from "@/shared/lib/text";
import {
  DOM_OPTIONS,
  type DocumentPreviewProps,
  PreviewMessage,
  useFileChunkReader,
  useFileSize,
} from "./file-document-preview";
import PdfPages from "./pdf-pages.dom";

export function PdfPreview({ uri, title, insets }: DocumentPreviewProps) {
  const { t } = useText();
  const [background, muted] = useThemeColor(["background", "muted"]);
  const file = useFileSize(uri);
  const readChunk = useFileChunkReader(uri);
  if (file.error) return <PreviewMessage text={t("mobile.chat.preview.pdfFailed")} />;
  if (file.size === null) return <PreviewMessage text={t("common.loading")} />;
  return (
    <PdfPages
      source={uri}
      size={file.size}
      readChunk={readChunk}
      title={title}
      insets={insets}
      background={String(background)}
      muted={String(muted)}
      loadingText={t("common.loading")}
      failedText={t("mobile.chat.preview.pdfFailed")}
      dom={DOM_OPTIONS}
    />
  );
}

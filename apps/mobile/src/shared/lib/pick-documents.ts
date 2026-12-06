import * as DocumentPicker from "expo-document-picker";
import { currentText } from "@/shared/lib/text";

const PICKING_IN_PROGRESS_CODE = "ERR_PICKING_IN_PROGRESS";
const PICKING_IN_PROGRESS_TEXT = "Different document picking in progress";

export class FilePickerBusyError extends Error {}

function isPickingInProgress(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  if ("code" in error && error.code === PICKING_IN_PROGRESS_CODE) return true;
  return error.message.includes(PICKING_IN_PROGRESS_TEXT);
}

export async function pickDocuments(
  options: DocumentPicker.DocumentPickerOptions,
): Promise<DocumentPicker.DocumentPickerResult> {
  try {
    return await DocumentPicker.getDocumentAsync(options);
  } catch (error) {
    if (isPickingInProgress(error)) throw new FilePickerBusyError(currentText().t("mobile.shared.filePicker.busy"));
    throw error;
  }
}

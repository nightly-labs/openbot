import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/uiBlock";

export const messages = {
  "uiBlock.status.answered": "Dijawab",
  "uiBlock.status.waiting": "Menunggu anda",
  "uiBlock.outcome.expired": "Tiada jawapan diberikan tepat pada masanya",
  "uiBlock.outcome.closed": "Ditutup tanpa jawapan",
  "uiBlock.outcome.autoAnswered": "{outcome} (tiada sesiapa menjawab tepat pada masanya)",
  "uiBlock.confirm.holdHint": "Tahan butang untuk mengesahkan, atau tekan untuk mengesahkan dalam langkah kedua",
  "uiBlock.confirm.prompt": "Sahkan: {action}?",
  "uiBlock.confirm.accept": "Sahkan",
  "uiBlock.confirm.autoActionLabel": "{action} · {seconds} s",
  "uiBlock.confirm.autoActionClock": "{action} · {time}",
  "uiBlock.confirm.previewLabel": "Pratonton",
  "uiBlock.confirm.showFullPreview": "Tunjuk semua",
  "uiBlock.confirm.hideFullPreview": "Tunjuk kurang",
  "uiBlock.choice.submit": "Hantar",
  "uiBlock.choice.shortcutHint": "Tekan {first} hingga {last} untuk memilih",
  "uiBlock.quick.label": "Balasan pantas",
  "uiBlock.form.submit": "Serah",
  "uiBlock.form.required": "Medan ini diperlukan",
  "uiBlock.form.choose": "Pilih satu pilihan",
  "uiBlock.form.notSet": "Tidak ditetapkan",
  "uiBlock.form.invalid": "Sesetengah jawapan tidak betul. Semak dan cuba lagi.",
  "uiBlock.form.hiddenValue": "Tersembunyi",
  "uiBlock.skip": "Langkau",
  "uiBlock.error.answerFailed": "Tidak dapat menghantar jawapan anda. Cuba lagi.",
} as const satisfies PartialTranslation<typeof source>;

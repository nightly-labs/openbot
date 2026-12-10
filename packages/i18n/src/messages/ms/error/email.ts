import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/email";

export const messages = {
  "error.email.serverTooOld": "Pelayan ini tidak menyokong E-mel. Kemas kini OpenBot pada komputer yang menjalankannya.",
  "error.email.tooLargeToSend": "E-mel ini terlalu besar untuk dihantar ke klien ini.",
  "error.email.auth": "Pelayan mel tidak menerima nama pengguna dan kata laluan ini.",
  "error.email.appPassword":
    "Penyedia ini memerlukan kata laluan aplikasi, bukan kata laluan biasa anda. Buat kata laluan aplikasi dalam tetapan akaun anda dan gunakannya di sini.",
  "error.email.oauthOnly":
    "Penyedia ini hanya menerima log masuknya sendiri, bukan kata laluan. OpenBot belum dapat menyambung kepadanya lagi.",
  "error.email.network":
    "OpenBot tidak dapat menyambung ke pelayan mel. Semak nama pelayan, port dan sambungan internet.",
  "error.email.tls":
    "Pelayan mel tidak memberikan sambungan selamat yang sah. Semak nama pelayan dan tetapan keselamatan.",
  "error.email.timeout": "Pelayan mel tidak menjawab dalam masa yang ditetapkan. Cuba lagi.",
  "error.email.server": "Pelayan mel menolak permintaan itu. Cuba lagi nanti.",
  "error.email.keywords": "Pelayan mel ini tidak dapat menyimpan tag pada mesej.",
  "error.email.duplicate": "Ini sudah wujud.",
  "error.email.missing": "Ini tidak lagi wujud. Muatkan mel semula.",
  "error.email.tooLarge": "Fail-fail ini terlalu besar. Hantar fail yang lebih sedikit atau lebih kecil.",
  "error.email.filesGone": "Fail yang dilampirkan tidak lagi berada di pelayan. Buang dan lampirkannya semula.",
  "error.email.secretStorage": "OpenBot tidak dapat menyimpan kata laluan mel pada komputer ini.",
  "error.email.saveFailed": "OpenBot tidak dapat menyimpan tetapan e-mel pada komputer ini.",
  "error.email.noReply": "Model tidak menulis balasan. Cuba lagi.",
} as const satisfies PartialTranslation<typeof source>;

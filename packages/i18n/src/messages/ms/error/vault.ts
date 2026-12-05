import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/vault";

export const messages = {
  "error.vault.unavailable": "Komputer ini tiada storan rahsia, jadi Bilik Kebal tidak dapat menyimpan item.",
  "error.vault.unreadable": "Fail Bilik Kebal tidak dapat dibaca. Tetapkan semula Bilik Kebal untuk menggunakannya semula.",
  "error.vault.tooLarge": "Bilik Kebal penuh. Padam beberapa item, kemudian cuba lagi.",
  "error.vault.itemMissing": "Item ini tidak lagi berada dalam Bilik Kebal.",
  "error.vault.valueTooLong": "Satu nilai terlalu panjang.",
  "error.vault.websiteInvalid": "Masukkan alamat laman web HTTP atau HTTPS.",
  "error.vault.passwordRequired": "Masukkan kata laluan.",
  "error.vault.twoStepKeyInvalid":
    "Ini bukan kunci dua langkah. Masukkan kunci persediaan atau pautan otpauth:// bagi tapak tersebut.",
  "error.vault.cardNumberInvalid": "Masukkan nombor kad yang sah.",
  "error.vault.securityCodeInvalid": "Masukkan kod keselamatan 3 atau 4 digit.",
  "error.vault.expiryInvalid": "Masukkan bulan dan tahun luput yang sah.",
  "error.vault.contactEmpty": "Masukkan nama, alamat, nombor telefon atau alamat e-mel.",
  "error.vault.contactMissing": "Kenalan pengebilan tidak lagi berada dalam Bilik Kebal.",
  "error.vault.apiKeyRequired": "Masukkan kunci API.",
  "error.vault.apiKeyNameInvalid":
    "Masukkan nama pemboleh ubah dengan huruf besar A–Z, digit dan _, yang bermula dengan huruf, seperti OPENAI_API_KEY.",
  "error.vault.apiKeyNameTaken": "Bilik Kebal sudah mempunyai kunci API dengan nama pemboleh ubah ini.",
  "error.vault.apiKeyAgentTaken": "Ejen yang anda pilih sudah mempunyai kunci API dengan nama pemboleh ubah ini.",
  "error.vault.agentsRequired": "Pilih sekurang-kurangnya satu ejen.",
  "error.vault.csvInvalid": "Fail ini bukan eksport kata laluan dalam format CSV.",
  "error.vault.csvTooLarge": "Fail CSV terlalu besar.",
} as const satisfies PartialTranslation<typeof source>;

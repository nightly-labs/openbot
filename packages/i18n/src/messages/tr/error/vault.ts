import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/vault";

export const messages = {
  "error.vault.unavailable": "Bu bilgisayarda gizli veri deposu yok, bu nedenle Kasa öğeleri kaydedemiyor.",
  "error.vault.unreadable": "Kasa dosyası okunamıyor. Yeniden kullanmak için Kasayı sıfırlayın.",
  "error.vault.tooLarge": "Kasa dolu. Bazı öğeleri silip tekrar deneyin.",
  "error.vault.itemMissing": "Bu öğe artık Kasada değil.",
  "error.vault.valueTooLong": "Bir değer çok uzun.",
  "error.vault.websiteInvalid": "HTTP veya HTTPS içeren bir web sitesi adresi girin.",
  "error.vault.passwordRequired": "Bir şifre girin.",
  "error.vault.twoStepKeyInvalid":
    "Bu bir iki adımlı doğrulama anahtarı değil. Sitenin kurulum anahtarını veya otpauth:// bağlantısını girin.",
  "error.vault.cardNumberInvalid": "Geçerli bir kart numarası girin.",
  "error.vault.securityCodeInvalid": "3 veya 4 haneli bir güvenlik kodu girin.",
  "error.vault.expiryInvalid": "Geçerli bir son kullanma ayı ve yılı girin.",
  "error.vault.contactEmpty": "Bir ad, adres, telefon numarası veya e-posta adresi girin.",
  "error.vault.contactMissing": "Fatura iletişim bilgisi artık Kasada değil.",
  "error.vault.apiKeyRequired": "Bir API anahtarı girin.",
  "error.vault.apiKeyNameInvalid":
    "A–Z büyük harfleri, rakamlar ve _ içeren ve harfle başlayan bir değişken adı girin (örneğin OPENAI_API_KEY).",
  "error.vault.apiKeyNameTaken": "Kasada bu değişken adına sahip bir API anahtarı zaten var.",
  "error.vault.apiKeyAgentTaken": "Seçtiğiniz ajanlardan birinde bu değişken adına sahip bir API anahtarı zaten var.",
  "error.vault.agentsRequired": "En az bir ajan seçin.",
  "error.vault.csvInvalid": "Bu dosya CSV biçiminde bir şifre dışa aktarımı değil.",
  "error.vault.csvTooLarge": "CSV dosyası çok büyük.",
} as const satisfies PartialTranslation<typeof source>;

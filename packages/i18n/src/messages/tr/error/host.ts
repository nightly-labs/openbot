import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/host";

export const messages = {
  "error.host.iceServersMissing": "Remote Signal ICE sunucularını sağlamadı.",
  "error.host.keyRotationUnavailable": "Bu sunucu, hesap hizmeti olmadan anahtarını değiştiremez.",
  "error.host.keyRotationRefused":
    "Hesap hizmeti yeni sunucu anahtarını kabul etmedi. Mevcut anahtar kullanılmaya devam ediyor.",
  "error.host.webRtcNotConfigured": "WebRTC ana makine hizmetinin yapılandırması yapılmamış.",
  "error.host.runtimeNotInstalled": "Uzak masaüstü çalışma zamanı yüklü değil.",
  "error.host.setupUnavailable": "İzin kurulumu mevcut değil.",
  "error.host.accountChangedDuringUpdate": "Bu sunucu güncellenirken oturum açılan hesap değişti.",
  "error.host.nameBeforePublish": "Yayımlamadan önce bu OpenBot'a bir ad verin.",
  "error.host.memberNotFound": "Uzak üye yok.",
  "error.host.publishBeforeInvite": "Davet oluşturmadan önce bu OpenBot'u herkese açık yapın.",
  "error.host.teamAccessUnavailable": "Ekip erişiminiz mevcut değil.",
  "error.host.ownerIdentityUnavailable": "Ana makine sahibinin kimliği kullanılamıyor.",
  "error.host.reserveAddressFailed": "Herkese açık adres ayrılamadı.",
  "error.host.publishFailed": "Bu OpenBot yayımlanamadı.",
  "error.host.mobileConnectPublishFailed": "Bu OpenBot Mobile Connect için yayımlanamadı.",
  "error.host.mobileConnectHostChanged": "Mobile Connect ana makinesi değiştirildi. Yeniden deneyin.",
  "error.host.mobileConnectHostMismatch": "Hesabınızda bu sunucu için farklı bir anahtar var. Tekrar deneyin.",
  "error.host.noServer": "Bu bilgisayarda değiştirilebilecek sunucu bulunmuyor.",
  "error.host.identityLocalOnly": "Sunucu adı ve logosu yalnızca sunucuyu çalıştıran bilgisayarda değiştirilebilir.",
  "error.host.timezoneInvalid": "Bu saat dilimi bilinmiyor.",
  "error.host.signalHomeUnknown": "Bu Signal sunucusu kullanılamıyor.",
  "error.host.turnLimitInvalid": "Bu iş parçacığı sınırı geçerli değil.",
  "error.host.agentLimitInvalid": "Bu ajan sınırı geçerli değil.",
  "error.host.maintenanceInterrupted":
    "Ana makine bakımı kesintiye uğradı. Yeniden denemeden önce uygulamayı doğrulayın ve ana makine durumunu sıfırlayın.",
  "error.host.updateFailed":
    "Ana makine güncellemesi {phase} aşamasında başarısız oldu. Durumu sıfırlamadan önce paket sahipliğini, imzalamayı, kiracı durumunu ve boş disk alanını doğrulayın.",
  "error.host.tenantsNotIdle": "Kiracılar iki saat içinde beş dakika boyunca boşta kalmadı.",
  "error.host.tenantShutdownTimeout": "Kiracı kapatma işlemi zaman aşımına uğradı. Uygulama değiştirme başlatılmadı.",
  "error.host.tenantHealthMissing":
    "Yeniden başlatmanın ardından kiracı sağlık raporları yok ya da sağlıksız. Başka bir güncellemeden önce kiracı oturumlarını inceleyin.",
  "error.host.sharedInstructionsInvalid": "Bu metin geçersiz veya çok uzun.",
  "error.host.personalityInvalid": "Bu yanıt stili bilinmiyor.",
} as const satisfies PartialTranslation<typeof source>;

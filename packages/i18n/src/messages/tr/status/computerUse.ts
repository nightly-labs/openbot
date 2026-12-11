import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/status/computerUse";

export const messages = {
  "status.computerUse.driverNotStarted": "Bilgisayar Kullanımı sürücüsü çalışmaya başlamadı. {reason}",
  "status.computerUse.driverStoppedBeforeAnswer": "Bilgisayar Kullanımı sürücüsü cevap vermeden kapandı.",
  "status.computerUse.driverNoAnswer": "Bilgisayar Kullanımı sürücüsünden cevap gelmedi. {reason}",
  "status.computerUse.driverStopped": "Bilgisayar Kullanımı sürücüsü kapandı.",
  "status.computerUse.unsupported": "Bilgisayar Kullanımı macOS, Windows ve Linux'ta kullanılabilir.",
  "status.computerUse.driverMissing": "Bu OpenBot derlemesinde Bilgisayar Kullanımı sürücüsü yok.",
  "status.computerUse.inputRefused":
    "Bu masaüstünde OpenBot diğer uygulamalarda yazamaz veya tıklayamaz. Web sitelerindeki görevler için ajandan OpenBot tarayıcısını kullanmasını isteyin.",
  "status.computerUse.progressActing": "Bu bilgisayarda bir uygulama kullanılıyor…",
  "status.computerUse.progressDeciding": "Uygulamadaki sonraki adım belirleniyor…",
} as const satisfies PartialTranslation<typeof source>;

import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/status/computerUse";

export const messages = {
  "status.computerUse.driverNotStarted": "Драйвер управления компьютером не стартовал. {reason}",
  "status.computerUse.driverStoppedBeforeAnswer":
    "Драйвер управления компьютером завершил работу раньше, чем смог ответить.",
  "status.computerUse.driverNoAnswer": "Драйвер управления компьютером не дал ответа. {reason}",
  "status.computerUse.driverStopped": "Драйвер управления компьютером остановился.",
  "status.computerUse.unsupported": "Управление компьютером работает в macOS, Windows и Linux.",
  "status.computerUse.driverMissing": "Драйвера управления компьютером в этой сборке OpenBot нет.",
  "status.computerUse.inputRefused":
    "На этом рабочем столе OpenBot не может печатать и нажимать в других приложениях. Для задач на сайтах попросите агента использовать браузер OpenBot.",
  "status.computerUse.progressActing": "Работаю в приложении на этом компьютере…",
  "status.computerUse.progressDeciding": "Решаю, что делать дальше в приложении…",
} as const satisfies PartialTranslation<typeof source>;

import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/status/computerUse";

export const messages = {
  "status.computerUse.driverNotStarted": "Computer Use 驱动程序未能启动。{reason}",
  "status.computerUse.driverStoppedBeforeAnswer": "Computer Use 驱动程序在回复之前就停止了。",
  "status.computerUse.driverNoAnswer": "Computer Use 驱动程序没有响应。{reason}",
  "status.computerUse.driverStopped": "Computer Use 驱动程序已停止。",
  "status.computerUse.unsupported": "Computer Use 适用于 macOS、Windows 和 Linux。",
  "status.computerUse.driverMissing": "此 OpenBot 构建不含 Computer Use 驱动程序。",
  "status.computerUse.inputRefused":
    "在此桌面上，OpenBot 无法在其他应用中输入或点击。对于网站上的任务，请让智能体使用 OpenBot 浏览器。",
  "status.computerUse.progressActing": "正在这台电脑上使用应用…",
  "status.computerUse.progressDeciding": "正在决定在应用中的下一步…",
} as const satisfies PartialTranslation<typeof source>;

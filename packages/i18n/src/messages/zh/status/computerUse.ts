import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/status/computerUse";

export const messages = {
  "status.computerUse.driverNotStarted": "Computer Use 驱动未能启动。{reason}",
  "status.computerUse.driverStoppedBeforeAnswer": "Computer Use 驱动在响应之前就停止了。",
  "status.computerUse.driverNoAnswer": "Computer Use 驱动没有响应。{reason}",
  "status.computerUse.driverStopped": "Computer Use 驱动已停止。",
  "status.computerUse.unsupported": "Computer Use 可在 macOS、Windows 和 Linux 上使用。",
  "status.computerUse.driverMissing": "该版本的 OpenBot 不包含 Computer Use 驱动。",
  "status.computerUse.inputRefused":
    "在此桌面上，OpenBot 无法在其他应用中输入或点击。对于网站上的任务，请让智能体使用 OpenBot 浏览器。",
  "status.computerUse.progressActing": "正在操作这台电脑上的应用…",
  "status.computerUse.progressDeciding": "正在决定应用中的下一步…",
  "status.computerUse.restartedSendMessage": "Computer Use 已重新启动。要继续，请在智能体停止后发送一条消息。",
} as const satisfies PartialTranslation<typeof source>;

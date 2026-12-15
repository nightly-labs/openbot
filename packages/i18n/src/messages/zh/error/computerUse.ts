import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/computerUse";

export const messages = {
  "error.computerUse.noAppToDrag": "此版本的 OpenBot 没有可拖动的应用。",
  "error.computerUse.helpWindowChanged": "在开始拖动之前，权限帮助窗口已发生变化。",
  "error.computerUse.noAppToShow": "此版本的 OpenBot 没有可显示的应用。",
  "error.computerUse.noDriver": "这台电脑没有 Computer Use 驱动程序。",
  "error.computerUse.socketPathTooLong": "Computer Use 套接字路径有 {length} 个字符，而该系统最多允许 {limit} 个。",
  "error.computerUse.socketDirectoryNotDirectory": "Computer Use 套接字路径 {path} 不是一个目录。",
  "error.computerUse.socketDirectoryOtherOwner": "Computer Use 套接字目录 {path} 归其他用户所有。",
  "error.computerUse.socketDirectoryShared": "Computer Use 套接字目录 {path} 向其他用户开放了访问权限。",
  "error.computerUse.socketNotReady": "{seconds} 秒内未接受连接。{reason}",
  "error.computerUse.stoppedByUser": "用户已停止此助手的 Computer Use。本轮中不要再使用 Computer Use。",
  "error.computerUse.pressUnconfirmed":
    "{detail}。应用没有确认这次按下，所以它可能已经生效。再次按下前，先读取窗口并检查结果，例如打印队列。",
} as const satisfies PartialTranslation<typeof source>;

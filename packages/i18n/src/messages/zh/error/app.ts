import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/app";

export const messages = {
  "error.app.externalLinkProtocol": "只有 HTTP(S) 链接才能在外部浏览器中打开。",
  "error.app.notificationsUnsupported": "此系统不支持桌面通知。",
  "error.app.notificationSettingsMissing": "此系统没有通知设置页面。",
  "error.app.notReady": "OpenBot 还没有准备好。",
  "error.app.macSecureStorageUnavailable": "无法使用 macOS 安全存储。",
  "error.app.secretStorageUnavailable": "无法使用系统的密钥存储。",
  "error.app.remoteIdentityUnavailable": "远程主机的身份不可用。",
  "error.app.iceServersMissing": "远程 Signal 尚未提供 ICE 服务器。",
  "error.app.workspaceRootInvalid": "请选择绝对文件夹路径，不能选择文件系统根目录。",
  "error.app.workspaceRootUnavailable": "无法在此处更改此服务器的工作区文件夹。",
  "error.app.finishLocalTest": "请先完成本地测试，再切换显示器。",
  "error.app.windowBlockedBySecuritySoftware":
    "这台电脑上的安全软件可能停止了 OpenBot 窗口。请在安全软件（例如 Kaspersky）中将 OpenBot.exe 添加为受信任的应用程序，然后重新启动 OpenBot。",
} as const satisfies PartialTranslation<typeof source>;

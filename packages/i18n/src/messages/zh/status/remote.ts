import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/status/remote";

export const messages = {
  "status.remote.setupMacOnly": "权限设置仅适用于 macOS。",
  "status.remote.setupInstallHost": "请安装远程桌面主机组件，然后再次检查。",
  "status.remote.setupUpdateRuntime": "请更新远程桌面运行时，以检查 macOS 权限。",
  "status.remote.setupCheckFailed": "Sunshine 无法完成权限检查。请检查主机会话，然后重试。",
  "status.remote.setupServiceFailed": "远程桌面服务无法启动。请确认此 macOS 用户有活动的图形界面会话。",
  "status.remote.connectingSunshine": "通过 Sunshine 连接中…",
  "status.remote.switchingMonitor": "正在切换共享的显示器…",
  "status.remote.controlConnected": "远程控制已建立。",
  "status.remote.controlFailed": "远程控制出错。",
  "status.remote.stagePreferences": "正在加载本地聊天偏好设置：{reason}",
  "status.remote.stageConnection": "连接桌面中：{reason}",
  "status.remote.stageCompatibility": "检查桌面兼容性中：{reason}",
  "status.remote.stageAgents": "正在加载智能体：{reason}",
  "status.remote.stageReads": "读取已读状态中：{reason}",
  "status.remote.suspendedDetail": "连接前，请更新 OpenBot 手机版或桌面应用。\n{detail}",
  "status.remote.cooldownDetail": "尝试 {limit} 次后连接失败。{minutes}:{seconds} 后重试。\n{detail}",
  "status.remote.cooldown": "尝试 {limit} 次后连接失败。{minutes}:{seconds} 后重试。",
  "status.remote.connectionLostDetail": {
    other: "连接已断开。{count} 秒后重试。\n{detail}",
  },
  "status.remote.connectionLost": {
    other: "连接已断开。{count} 秒后重试。",
  },
  "status.remote.attemptFailedDetail": {
    other: "连接尝试失败。{count} 秒后重试。\n{detail}",
  },
  "status.remote.attemptFailed": {
    other: "连接尝试失败。{count} 秒后重试。",
  },
  "status.remote.reconnectingDetail": {
    other: "正在重新连接 {attempt}/{count}\n{detail}",
  },
  "status.remote.reconnecting": {
    other: "正在重新连接 {attempt}/{count}",
  },
  "status.remote.messageCut": "[此消息有 {size} MB 未在此设备上显示。请在运行服务器的电脑上打开以阅读全文。]",
} as const satisfies PartialTranslation<typeof source>;

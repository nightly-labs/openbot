import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/status/host";

export const messages = {
  "status.host.registered": "已为此 OpenBot 注册 WebRTC 访问。",
  "status.host.keyRotated": "服务器密钥已更换。已配对的设备仍保持配对。",
  "status.host.identityUpdated": "服务器标识已更新。",
  "status.host.starting": "WebRTC 主机启动中…",
  "status.host.ready": "此 OpenBot 已可接受 WebRTC 连接。",
  "status.host.signalLost": "其他设备目前无法连接到本 OpenBot。正在重新连接。",
  "status.host.stopping": "正在把此 OpenBot 设为私有…",
  "status.host.private": "此 OpenBot 是私有的。",
  "status.host.removed": "本 OpenBot 已从你的账户中移除。如需共享，请重新发布。",
} as const satisfies PartialTranslation<typeof source>;

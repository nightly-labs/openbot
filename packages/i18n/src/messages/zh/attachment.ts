import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/attachment";

export const messages = {
  "attachment.openFile": "打开该文件",
  "attachment.preview": "预览“{name}”",
  "attachment.notFound": "找不到该文件",
  "attachment.download": "下载“{name}”",
  "attachment.downloadProgress": "{received} / {total}",
  "attachment.stopDownload": "停止下载 {name}，{percent}%",
  "attachment.downloadFailed": "下载失败",
  "attachment.retryDownload": "重试下载 {name}",
  "attachment.open": "打开“{name}”",
  "attachment.loadMedia": "播放“{name}”",
  "attachment.showPicture": "显示“{name}”",
  "attachment.previewUnavailable": "无法预览。",
  "attachment.error.preview": "无法预览 {name}。请重试。",
  "attachment.error.download": "无法下载附件。请重试。",
  "attachment.error.open": "无法打开或保存此附件。请重试。",
  "attachment.error.openFile": "无法打开该文件。请重试。",
  "attachment.error.fileFallback": "文件",
  "attachment.error.fileNotFound": "在此路径未找到“{name}”。它可能已被移动或删除。",
  "attachment.error.linkBesideOriginal":
    "此链接是相对于原始文件的路径，而附件不会保留原始文件所在的文件夹。请让智能体一并发送链接的文件，或从智能体的文件夹中打开原始文件。",
  "attachment.error.previewFile": "无法预览“{name}”。请重试。",
} as const satisfies PartialTranslation<typeof source>;

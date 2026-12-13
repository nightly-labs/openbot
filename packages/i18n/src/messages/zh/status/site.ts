import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/status/site";

export const messages = {
  "status.site.protectedTitle": "受保护的页面",
  "status.site.passwordPrompt": "此页面需要密码。",
  "status.site.passwordLabel": "页面密码",
  "status.site.open": "打开",
  "status.site.wrongPassword": "密码不正确。",
  "status.site.unsupported": "此浏览器无法打开此页面。",
  "status.site.showPassword": "显示密码",
  "status.site.hidePassword": "隐藏密码",
  "status.site.encryptedNote": "此页面已加密。只有密码才能打开它。",
  "status.site.publishDashboard": "向所有拥有链接的人发布“{title}”的最新版本吗？",
  "status.site.publishLockedDashboard": "使用密码发布“{title}”的最新版本吗？",
  "status.site.stopDashboard": "停止发布“{title}”吗？",
  "status.site.deleteDashboard": "为所有成员删除“{title}”吗？此操作无法撤销。",
} as const satisfies PartialTranslation<typeof source>;

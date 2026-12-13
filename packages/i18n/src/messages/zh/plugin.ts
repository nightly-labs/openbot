import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/plugin";

export const messages = {
  "plugin.link.website": "网站",
  "plugin.link.privacyPolicy": "隐私政策",
  "plugin.link.terms": "使用条款",
  "plugin.copyLink": "拷贝链接",
  "plugin.askPrompt": "询问 {name}：{prompt}",
  "plugin.section.skills": "技能",
  "plugin.section.information": "详细信息",
  "plugin.info.developer": "开发方",
  "plugin.info.category": "类别",
  "plugin.info.version": "版本",
  "plugin.uninstallDialog.title": "要断开 {name} 吗？",
  "plugin.uninstallDialog.description":
    "这会移除 {name} 在这台电脑上安装的内容。此主机和此助手上的其他内容都不会改变。",
  "plugin.uninstallDialog.confirm": "确认断开",
  "plugin.uninstallDialog.appsLabel": "要移除的应用：{number}",
  "plugin.uninstallDialog.appsTitle": "已从这台主机移除的应用",
  "plugin.uninstallDialog.appsNote": "它们的工具将不再可用，OpenBot 为它们保存的任何登录信息也会被清除。",
  "plugin.uninstallDialog.skillsLabel": "要移除的技能：{number}",
  "plugin.uninstallDialog.skillsTitle": "已从 {agentName} 移除的技能",
} as const satisfies PartialTranslation<typeof source>;

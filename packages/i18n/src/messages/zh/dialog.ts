import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/dialog";

export const messages = {
  "dialog.chooseSiteDirectory": "选择静态网站目录",
  "dialog.chooseAgentFolder": "为 {agent} 选择文件夹",
  "dialog.chooseChannelFolder": "为 {channel} 选择文件夹",
  "dialog.chooseAgentExclusion": "选择 {agent} 不得更改的文件夹",
  "dialog.chooseSkill": "请选择技能文件夹或 ZIP 文件",
  "dialog.filter.skillPackages": "技能安装包",
  "dialog.filter.images": "图像",
  "dialog.filter.supportedFiles": "受支持的文件",
  "dialog.filter.attachment": "附件文件",
  "dialog.filter.zipArchive": "ZIP 归档",
  "dialog.filter.jsonDocument": "JSON 文件",
  "dialog.chooseAgentExport": "选择智能体导出文件",
  "dialog.chooseHermesFolder": "请选择 Hermes 所在的文件夹",
  "dialog.filter.agentExports": "智能体导出文件",
  "dialog.chooseVaultCsv": "请选择导出的密码文件",
  "dialog.filter.csv": "CSV 表格文件",
  "dialog.saveExportSkill": "保存导出技能",
  "dialog.saveTransfer": "存储迁移文件",
  "dialog.chooseTransfer": "请选择迁移文件",
  "dialog.filter.transfer": "OpenBot 迁移文件",
  "dialog.saveWorkflow": "保存工作流文件",
  "dialog.filter.workflow": "OpenBot 工作流文件",
  "dialog.chooseExternalLinkApp": "选择浏览器",
  "dialog.filter.applications": "应用程序",
} as const satisfies PartialTranslation<typeof source>;

import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/sharedTable";

export const messages = {
  "sharedTable.title": "表格",
  "sharedTable.description": "助手在任务之间保存的数据，并标明创建每组记录的助手",
  "sharedTable.close": "关闭表格",
  "sharedTable.loading": "正在加载表格…",
  "sharedTable.empty": "还没有数据表。当任务需要在不同回合之间保存记录时，助手会自己创建，所有助手都可以使用。",
  "sharedTable.loadFailed": "无法加载表格。",
  "sharedTable.deleteFailed": "无法删除。",
  "sharedTable.madeOutside": "在 OpenBot 之外创建 · 任何智能体都可以删除",
  "sharedTable.keptBy": "由 {name} 保管",
  "sharedTable.keptByDeleted": "由一个已不存在的助手保管",
  "sharedTable.deleteName": "删掉 {name}",
  "sharedTable.confirmDelete": "为所有助手删除它吗？记录无法恢复。",
  "sharedTable.notCounted": "未计数",
  "sharedTable.records": {
    other: "共 {count} 条记录",
  },
} as const satisfies PartialTranslation<typeof source>;

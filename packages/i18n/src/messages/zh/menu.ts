import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/menu";

export const messages = {
  "menu.stopAllAgents": "停止所有助手",
  "menu.checkForUpdates": "检查更新…",
  "menu.preferences": "设置…",
  "menu.actualSize": "实际大小",
  "menu.zoomIn": "放大",
  "menu.zoomOut": "缩小",
  "menu.closeDeveloperTools": "关闭开发者工具",
  "menu.copyLink": "复制链接",
  "menu.copyImage": "复制图片",
  "menu.quit": "退出 OpenBot",
  "menu.quitConfirmTitle": "退出 OpenBot？",
  "menu.quitConfirmBody": "在你再次打开 OpenBot 之前，助手和自动化任务会停止。",
  "menu.quitConfirm": "退出",
  "menu.quitHint": "按住 ⌘Q 或按两次以退出",
  "menu.closeWorkingTitle": { other: "{count} 个智能体仍在工作" },
  "menu.closeWorkingBody":
    "退出 OpenBot 后，智能体会停止。请让它继续运行，以便它们完成工作。要再次显示窗口，请打开 OpenBot。",
  "menu.closeKeepRunning": "继续运行",
  "menu.closeChoiceTitle": "关闭窗口后让 OpenBot 继续运行吗？",
  "menu.closeChoiceBody":
    "这样智能体、自动化任务和远程访问会继续运行，系统托盘中的 OpenBot 图标可以再次打开窗口。如果退出，它们会停止，直到你再次打开 OpenBot。之后可以在 设置 > 应用行为 中更改。",
  "menu.trayOpen": "打开 OpenBot",
  "menu.trayQuit": "退出 OpenBot",
  "menu.trayTooltip": "OpenBot",
  "menu.hideDynamicIsland": "隐藏灵动岛",
  "menu.undo": "撤销",
  "menu.redo": "重做",
  "menu.cut": "剪切",
  "menu.copy": "复制",
  "menu.paste": "粘贴",
  "menu.pasteAndMatchStyle": "粘贴并匹配样式",
  "menu.delete": "删除",
  "menu.selectAll": "全选",
} as const satisfies PartialTranslation<typeof source>;

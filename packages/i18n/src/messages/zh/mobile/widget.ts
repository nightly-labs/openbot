import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/mobile/widget";

export const messages = {
  "mobile.widget.needsYou.title": "等你处理",
  "mobile.widget.needsYou.inline": "等你处理：{number}",
  "mobile.widget.needsYou.clear": "全部处理完毕",
  "mobile.widget.needsYou.clearDetail": "目前没有智能体在等你。",
  "mobile.widget.state.approval": "批准",
  "mobile.widget.state.question": "问题",
  "mobile.widget.state.takeover": "浏览器",
  "mobile.widget.state.working": "工作中",
  "mobile.widget.state.idle": "空闲",
  "mobile.widget.updated": "更新于 {time}",
  "mobile.widget.agents.title": "智能体",
  "mobile.widget.agents.empty": "还没有智能体。请在 OpenBot 中添加智能体。",
  "mobile.widget.agents.first": "第一个置顶的智能体",
  "mobile.widget.agents.waiting": "等你处理：{names}",
  "mobile.widget.chats.title": "最近聊天",
  "mobile.widget.chats.noReply": "还没有回复。",
  "mobile.widget.routines.title": "例行任务",
  "mobile.widget.routines.next": "下一个例行任务",
  "mobile.widget.routines.empty": "没有已安排的例行任务。",
  "mobile.widget.routines.failed": "上次运行失败：{name}",
  "mobile.widget.locked.title": "OpenBot 已锁定",
  "mobile.widget.locked.detail": "打开 OpenBot 并解锁即可查看你的智能体。",
  "mobile.widget.signedOut.title": "登录 OpenBot",
  "mobile.widget.signedOut.detail": "登录后即可在此查看你的智能体。",
} as const satisfies PartialTranslation<typeof source>;

import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/marketplace";

export const messages = {
  "error.marketplace.timezoneInvalid": "本机时区不正确。",
  "error.marketplace.installedAgentMissing": "已安装的智能体已不存在。",
  "error.marketplace.differentListing": "这个本地助手是从另一个市场助手安装的。",
  "error.marketplace.marketplaceAvatarInvalid": "该市场助手的头像无效。",
  "error.marketplace.shareCardInvalid": "分享卡片不正确。",
  "error.marketplace.cannotPublish": "此智能体无法发布。",
  "error.marketplace.templateName": {
    other: "请为该助手起一个 1 到 {count} 个字符的名称。",
  },
  "error.marketplace.templateRole": {
    other: "角色超过了 {count} 个字符。请缩短它。",
  },
  "error.marketplace.templateNoInstructions": "发布之前，请先为该助手添加指令。",
  "error.marketplace.templateInstructions": {
    other: "指令超过了 {count} 个字符。请缩短它们。",
  },
  "error.marketplace.templateAvatar": "该助手的头像无效。请在助手设置中重新选择。",
  "error.marketplace.templateSkills": {
    other: "一个助手最多可以发布 {count} 项技能。请移除一些。",
  },
  "error.marketplace.templateLocalSkills": {
    other: "一个助手最多可以发布 {count} 项本地技能。请移除一些。",
  },
  "error.marketplace.templateSkill": "无法发布技能“{name}”。请检查它的名称和 SKILL.md。",
  "error.marketplace.templateRoutines": {
    other: "一个助手最多可以发布 {count} 个自动化任务。请移除一些。",
  },
  "error.marketplace.templateRoutine": {
    other: "自动化任务“{name}”需要一个不超过 {count} 个字符的名称和一条指令。",
  },
  "error.marketplace.templateRoutineNoName": "无名称",
  "error.marketplace.templateTooLarge": "该助手太大，无法发布。请缩短它的指令、技能或自动化任务。",
  "error.marketplace.linkInvalid": "该助手链接无效。",
  "error.marketplace.changedSinceOpened": "你打开该助手后，它发生了变化。请重新打开链接以查看新版本。",
  "error.marketplace.avatarInvalid": "该助手的头像无效。",
  "error.marketplace.secretInName": "发布之前，请从名称中移除密钥或电子邮件地址。",
  "error.marketplace.secretInTitle": "发布之前，请从标题中移除密钥或电子邮件地址。",
  "error.marketplace.secretInInstructions": "发布之前，请从指令中移除密钥或电子邮件地址。",
  "error.marketplace.secretInRoutine": "发布之前，请从自动化任务“{name}”中移除密钥或电子邮件地址。",
  "error.marketplace.secretInSkill": "发布之前，请从技能“{name}”中移除密钥或电子邮件地址。",
  "error.marketplace.savedSecretInName":
    "名称中的某个词是 OpenBot 保存的密码或其他密钥，或包含它。请修改该词或该密钥，然后重新发布。",
  "error.marketplace.savedSecretInTitle":
    "称号中的某个词是 OpenBot 保存的密码或其他密钥，或包含它。请修改该词或该密钥，然后重新发布。",
  "error.marketplace.savedSecretInInstructions":
    "指令中的某个词是 OpenBot 保存的密码或其他密钥，或包含它。请修改该词或该密钥，然后重新发布。",
  "error.marketplace.savedSecretInRoutine":
    "自动化任务“{name}”中的某个词是 OpenBot 保存的密码或其他密钥，或包含它。请修改该词或该密钥，然后重新发布。",
  "error.marketplace.savedSecretInSkill":
    "技能“{name}”中的某个词是 OpenBot 保存的密码或其他密钥，或包含它。请修改该词或该密钥，然后重新发布。",
  "error.marketplace.submissionInvalid": "请检查提交内容并重试。",
  "error.marketplace.submissionPrivate": "提交前请移除机密信息和电子邮件地址。",
  "error.marketplace.submissionConflict": "再次更改前请刷新你的提交记录。",
  "error.marketplace.submissionVersion": "请输入比已发布版本更高的版本号。",
  "error.marketplace.listingLimit": "每种类型最多可提交 5 项。如需提交新版本，请打开已有的提交记录。",
  "error.marketplace.submissionLimit": "已达到提交次数上限，请稍后重试。",
  "error.marketplace.submissionUnavailable": "审核服务暂时不可用，请稍后重试。",
  "error.marketplace.catalogLoadFailed": "无法加载市场。请重试。",
  "error.marketplace.templateUnreadable": "无法读取这个共享的助手。它的所有者可能已将其移除。",
} as const satisfies PartialTranslation<typeof source>;

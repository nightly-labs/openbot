import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/import";

export const messages = {
  "error.import.manifestNotJson": "{manifest} 不是合法的 JSON。",
  "error.import.notAgentExport": "{manifest} 不是 OpenBot 智能体导出文件。",
  "error.import.newerExportSkill": "该导出文件由更新版本的导出技能生成。请更新 OpenBot 后重试。",
  "error.import.noAgents": "该导出文件不包含任何助手。",
  "error.import.tooManyAgents": "该导出文件包含的助手超过 {limit} 个。",
  "error.import.tooManyChannels": "该导出文件包含的频道超过 {limit} 个。",
  "error.import.channelSkipped": "{name}：已跳过该频道，因为它的助手都不在导出文件中。",
  "error.import.membersLeftOut": "{name}：不属于该导出文件中助手的成员已被略去。",
  "error.import.leadNotMember": "{name}：负责人不在成员之列，所以这个频道没有负责人。",
  "error.import.routineLimit": "{name}：仅导入前 {limit} 个自动化任务。",
  "error.import.routineInvalid": "{name}：已跳过自动化任务“{routine}”，因为它的名称、文本或计划无效。",
  "error.import.memoriesSkipped": "{name}：已跳过 {skipped} 条记忆，因为它们为空或超过 {limit} 个字符。",
  "error.import.memoryLimit": "{name}：仅导入前 {limit} 条记忆。",
  "error.import.manifestMissing": "导出内容中必须有 {manifest}。",
  "error.import.skillFolderMissing": "{name}：技能文件夹 {skill} 里缺少 SKILL.md。",
  "error.import.avatarSkipped": "{name}：已跳过头像，因为它不是 512 KB 以内的 PNG、JPEG 或 WebP。",
  "error.import.exportClosed": "该导出文件已不再打开。请重新选择它。",
  "error.import.agentNotInExport": "所选内容包含不在导出文件中的助手。",
  "error.import.channelNotInExport": "所选内容包含不在导出文件中的频道。",
  "error.import.serverAgentLimit": "一台服务器最多可以有 {limit} 个助手。",
  "error.import.exportChanged": "该导出文件在检查之后发生了变化。请重新选择它。",
  "error.import.noMembersImported": "它的助手都没有被导入。",
  "error.import.leadNotImported": "{name}：它的负责人没有被导入，因此它没有负责人。",
  "error.import.routineSkipped": "{name}：已跳过自动化任务“{routine}”。{reason}",
  "error.import.fileRenamed": "{name}：{file} 已存在，因此此副本保存为 {saved}。",
  "error.import.fileSkipped": "{name}：已跳过文件 {file}。{reason}",
  "error.import.chooseZip": "选择一个 .zip 文件。",
  "error.import.unsafeFile": "该导出文件包含不安全的文件：{name}",
  "error.import.tooManyFiles": "导出最多只能包含 {limit} 个文件。",
  "error.import.diskSpace":
    "{name}：其文件需要 {size} GB 可用磁盘空间，当前可用 {free} GB。请释放空间，然后重新导入该助手。",
  "error.import.remoteExpandedTooLarge": "解压后必须小于 500 MB 且文件数不超过 {limit}。",
  "error.import.zipInvalid": "所选文件不是有效的 .zip。如果 Grok Bot 仍在保存它，请稍候后重新选择。",
  "error.import.entryDamaged": "导出中的该文件已损坏。",
  "error.import.foldersSkipped": ".git 和 node_modules 文件夹中的 {number} 个文件不会导入，工具可以重新生成它们。",
  "error.import.empty": "该导出文件是空的。",
  "error.import.remoteZipTooLarge": "要导入到已加入的服务器，导出文件必须是 100 MB 以内的 .zip。",
  "error.import.hostBusy": "该服务器正在读取其他导出文件。请几分钟后再试。",
  "error.import.uploadDiskSpace":
    "该导出需要服务器上有 {size} GB 可用磁盘空间，目前只有 {free} GB 可用。请先释放服务器空间，然后重新选择导出文件。",
  "error.import.remoteZipTooLargeOldHost":
    "此服务器只接受不超过 100 MB 的导出文件。请更新服务器上的 OpenBot，以导入更大的导出文件。",
  "error.import.skillKept": "{name}：服务器上已有技能“{skill}”，因此该助手使用那个技能。请让管理员更新它。",
  "error.import.skillRenamed": "{name}：技能“{skill}”的名称与另一个技能的名称过于相似，因此保存为“{renamed}”。",
  "error.import.hermesNoProfiles":
    "该文件夹中没有 Hermes 配置文件。请选择包含 config.yaml 或 SOUL.md 的 Hermes 文件夹。",
  "error.import.hermesClosed": "这些 Hermes 配置文件已不再打开。请重新读取。",
  "error.import.hermesProfileMissing": "所选内容包含未被读取的 Hermes 配置文件。",
  "error.import.hermesSoulLong":
    "{name}：SOUL.md 超过 {limit} 个字符，因此指令只保留它的开头部分。完整文件在 imported/hermes/SOUL.md。",
  "error.import.hermesSkillSkipped": "{name}：技能“{skill}”被跳过了。{reason}",
  "error.import.hermesSkillCodeAdded": "它包含读取配置文件时没有的代码。请重新读取以允许它。",
  "error.import.hermesLinkNotSaved": "{name}：OpenBot 无法保存哪个助手来自该配置文件，因此下次导入会把它添加为新助手。",
  "error.import.transferRemoteTooLarge":
    "用于已加入服务器的传输文件必须小于 100 MB。请关闭工作区文件，或导出更少的助手。",
  "error.import.transferNotFile": "该文件不是 OpenBot 传输文件。",
  "error.import.transferNewer": "该文件由更新版本的 OpenBot 生成。请更新 OpenBot 后重试。",
  "error.import.transferEmpty": "该文件不包含任何助手和设置。",
  "error.import.transferTooLarge":
    "传输文件必须小于 2 GB，且不超过 50,000 个文件。请关闭工作区文件，或导出更少的助手。",
  "error.import.transferOverLimit":
    "传输文件必须小于 64 GB，且不超过 500,000 个文件。请关闭工作区文件，或导出更少的助手。",
  "error.import.transferHostUpdate":
    "此服务器只接受小于 2 GB 且不超过 50,000 个文件的传输文件。请更新服务器以发送更大的文件。",
  "error.import.transferAgentInvalid": "文件中的助手 {number} 无效，因此已跳过。",
  "error.import.transferSettingsInvalid": "文件中的应用设置无效，因此没有导入。",
  "error.import.transferModelMissing":
    "{name}：模型“{model}”在这里暂不可用，因此该助手使用默认模型。待其服务商就绪后，请重新选择该模型。",
  "error.import.transferAgentSettingSkipped": "{name}：该助手的一项设置未应用。{reason}",
  "error.import.transferChannelInstructionsCut":
    "{name}：文件中只包含频道指令的前 {limit} 个字符，因为新频道最多可有 {limit} 个字符。",
  "error.import.transferSettingSkipped": "{name} 没有导入。{reason}",
  "error.import.transferRunsSkipped": "{name}：自动化任务“{routine}”的运行历史未导入。",
  "error.import.transferSharedSkillsSkipped": "无法读取共享技能，因此文件中不包含它们。",
  "error.import.transferSharedSkillsNotAdded": "无法将文件中的共享技能添加到此服务器。",
  "error.import.transferMemberPreferencesSkipped": {
    one: "无法保存 {count} 位成员的选择。",
    other: "无法保存 {count} 位成员的选择。",
  },
  "error.import.transferSharedSkillExists": "该服务器上已有同名但文件不同的共享技能。",
  "error.import.transferServerPreferencesSkipped": {
    one: "文件中有 {count} 项服务器偏好在此处无效，因此不会导入。",
    other: "文件中有 {count} 项服务器偏好在此处无效，因此不会导入。",
  },
  "error.import.transferRoutineFlowSkipped": "导入时略去了一个自动化任务流程。{reason}",
  "error.import.transferCustomAgentCommand":
    "{name}：不会导入自定义助手，因为它们会运行命令。请检查命令“{command}”，然后在“设置”中重新添加该助手。",
  "error.import.transferSkillLimit":
    "{name}：文件中只包含它 {total} 项技能中的前 {limit} 项，因为一个助手最多可以有 {limit} 项技能。",
  "error.import.transferFilesGone": "导出期间有 {number} 个文件被删除，因此它们不在文件中。",
  "error.import.transferProviderKey": "{name}：请在“设置”中重新输入它的 API 密钥。",
  "error.import.transferAgentEnv": "{name}：请在“设置”中重新输入 {names} 的值。",
  "error.import.transferMcpValues":
    "{name}：该 MCP 服务器已添加，但处于关闭状态。请检查它的命令，重新输入它的值和完整地址，并在“市场 > 应用”中开启它。",
  "error.import.transferMcpSignIn": "{name}：应用以关闭状态添加。请重新连接，然后在 市场、应用 中开启。",
  "error.import.transferValuesCleared": "{name}：它的参数或地址中可能含有机密的值已被移除。请在“设置”中重新输入。",
  "error.import.transferSharedKept": "共享文件夹中有 {number} 个文件在这里已经存在，因此保持原样。",
  "error.import.transferPartSkipped": "文件的部分内容无法导入。其他部分已在此服务器上，请不要再次导入该文件。",
  "error.import.transferChannelInvalid": "文件中的第 {number} 个频道无效，已跳过。",
  "error.import.transferChannelLimit": "文件中只包含前 {limit} 个频道。",
  "error.import.transferWorkflowInvalid": "文件中的一个工作流无效，已跳过。",
  "error.import.transferRoutineWebhook":
    "{name}：自动化任务“{routine}”有了新的 Webhook 地址。请打开它，生成新的密钥，并把两者都发给发送方。",
  "error.import.transferWorkflowWebhook":
    "{name}：该工作流需要新的 Webhook 地址。请打开它，重新生成地址，并发给发送方。",
  "error.import.transferWorkflowConnection":
    "{name}：在这里连接后，请重新选择该工作流的 Slack、Discord 或 Telegram 连接。",
  "error.import.transferWorkflowNewer": "{name}：部分步骤需要更新版本的 OpenBot。它们会保留为锁定的便签。",
  "error.import.transferWorkflowNewerSettings": "{name}：部分设置需要更新版本的 OpenBot。请打开该工作流并检查其步骤。",
  "error.import.transferWorkflowPaused": "导入的工作流已暂停。请检查每个工作流，然后恢复它。",
  "error.import.transferHistorySkipped": "{name}：文件中的对话记录无效，未导入。",
  "error.import.transferChatsSkipped": { other: "{name}：有 {count} 个对话未导入。" },
  "error.import.transferLocalScripts":
    "{name}：该助手的“本地脚本”原本是开启的。如果你信任该文件，请在其设置中重新开启。",
  "error.import.transferAgentNewChats":
    "{name}：该助手的“助手自行开启新对话”原本是开启的。如果你信任该文件，请在其设置中重新开启。",
  "error.import.transferAlwaysAllow": "{name}：你曾在另一台电脑上始终允许该助手。在这里，它会先询问，直到你再次允许。",
  "error.import.transferFolders": "{name}：它曾使用其工作区之外的 {number} 个文件夹。请在其设置的“文件夹”中重新添加。",
  "error.import.transferPartsClosed": "与服务器的迁移已中断。请重试。",
  "error.import.transferPartInvalid": "迁移文件的一部分没有正确送达。请重试。",
  "error.import.transferStepFailed": "该服务器没有保存它。",
  "error.import.transferNoSpace": "服务器的可用磁盘空间不足，无法保存该迁移文件。",
} as const satisfies PartialTranslation<typeof source>;

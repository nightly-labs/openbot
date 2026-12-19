import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/agent";

export const messages = {
  "error.agent.followUpsChange": "无法更改主动性设置。请检查访问权限后重试。",
  "error.agent.followUpsStale": "另一台设备上的主动性数据已更改。请重新加载。",
  "error.agent.followUpsRead": "无法加载主动性数据。",
  "error.agent.historyUnavailable":
    "此请求无法使用历史记录。请重新读取最近的历史记录，频道工作请使用 channel_history。",
  "error.agent.historyArgumentsInvalid":
    "历史记录参数不正确：{detail} 请更正参数后重试。openbot.tool_describe 可提供架构。",
  "error.agent.browserArgumentsInvalid":
    "浏览器参数不正确（{tool}）：{detail} {hint}请更正参数后重试。openbot.tool_describe 可提供架构。",
  "error.agent.browserArgumentsInvalidUser": "智能体使用了无效的浏览器参数。它将更正调用并继续。",
  "error.agent.browserArgumentsHintUrlWithoutTab":
    "要打开新页面，请仅用 url 调用 open。要在现有标签页中加载 URL，请先调用 list_tabs，再用 tabId 和 url 调用 navigate。 ",
  "error.agent.toolRequestInvalid": "工具发现的参数无效。请使用声明的结构和原始的限定工具名称。",
  "error.agent.toolCallArgumentsNotObject":
    "工具未运行。在 tool_call 中，arguments 必须是 JSON 对象，而不是文本。请将 arguments 作为对象，再次发送调用。",
  "error.agent.toolCallDiscoveryTool":
    "工具未运行。tool_call 无法运行 openbot.tool_search 或 openbot.tool_describe。请使用相同的参数直接调用它们。",
  "error.agent.toolCallEnvelopeKeys":
    "工具未运行。tool_call 只接受 name 和 arguments。请将工具的参数作为对象放入 arguments，再次发送调用。",
  "error.agent.toolCallMissingName":
    "工具未运行。tool_call 没有 name。请在 name 中填写 tool_search 给出的完整名称，例如 openbot.history_read，然后再次发送调用。",
  "error.agent.toolCallUnknownTool":
    "工具未运行。tool_call 找不到此名称的工具。请使用 tool_search 给出的准确完整名称，例如 openbot_browser.snapshot。",
  "error.agent.toolCallUnknownToolSuggest":
    "工具未运行。tool_call 找不到此名称的工具。完整名称可能是 {name}。如果是，请使用该名称再次发送调用。",
  "error.agent.toolCallNullValue":
    "工具未运行。{name} 在 {paths} 需要对象或列表，但这些列表项都以 null 到达。请再次发送调用，并将每一项作为包含其 JSON 的字符串传入。",
  "error.agent.toolDescribeUnknownNames":
    "tool_describe 未找到名为 {names} 的 OpenBot 工具。它只描述 openbot.tool_search 列出的 OpenBot 和浏览器工具，不描述 MCP 工具。",
  "error.agent.toolDescribeDiscoveryNames": "请直接调用 {names}。tool_describe 不描述发现工具。",
  "error.agent.routineScheduleArgumentsInvalid":
    "自动化任务的时间表无效：{detail} 请更正时间表后重试。openbot.tool_describe 可提供架构。",
  "error.agent.approvalWhileDeleting": "助手正在删除时，无法授予批准。",
  "error.agent.accessLocalOnly": "助手的访问权限只能在运行该助手的电脑上更改。",
  "error.agent.duplicateCleanupFailed": "复制助手失败，且无法移除不完整的副本。",
  "error.agent.commitEffectsFailed": "事务已提交，但其已保存的后续操作失败。",
  "error.agent.settingsLocalOnly": "智能体设置只能在运行该智能体的电脑上更改。",
  "error.agent.skillsLocalOnly": "技能只能在运行该智能体的电脑上更改。",
  "error.agent.addLocalOnly": "助手只能添加在运行它们的电脑上。",
  "error.agent.joinedServerUpdate": "无法在这里更新已加入服务器上的助手。",
  "error.agent.searchQueryRequired": "需要搜索关键词。",
  "error.agent.searchTimedOut": "搜索用时过长。请使用更具体的词语后重试。",
  "error.agent.searchBusy": "当前运行的搜索过多。请稍后重试。",
  "error.agent.messageTooLong": "消息太长。",
  "error.agent.messageOrAttachmentRequired": "需要消息或附件。",
  "error.agent.promptAnswersTooLong": "提示的回答太长。",
  "error.agent.gone": "该智能体已不存在。",
  "error.agent.instructionsTooLarge": "指令文件太大，无法在这里打开。请在文本编辑器中缩短它。",
  "error.agent.instructionsOutside": "指令文件指向助手工作区之外的位置，因此 OpenBot 不会打开它。",
  "error.agent.instructionsReadFailed": "无法读取指令文件。",
  "error.agent.instructionsSaveFailed": "无法保存指令文件。",
  "error.agent.profileGenerationBusy": "资料生成正忙，请稍后再试。",
  "error.agent.instructionsChanged": "智能体已更改指令文件。你的最后一次更改未保存。请重新更改。",
  "error.agent.initialMessageRequired": "需要初始消息。",
  "error.agent.initialMessageTooLong": "初始消息太长。",
  "error.agent.setupCleanupFailed": "助手设置失败，且无法移除不完整的助手。",
  "error.agent.modelUnavailable": "所选的智能体模型不可用。",
  "error.agent.modelProviderNotConnected": "所选的智能体模型“{model}”不可用：{provider} 未连接。",
  "error.agent.modelProviderFailed": "所选的助手模型“{model}”不可用。{provider} 出现错误：{detail}",
  "error.agent.modelProviderFailedCheck":
    "所选的助手模型“{model}”不可用。请在“服务器设置 > 服务商”中检查 {provider}，然后重试。上次错误：{detail}",
  "error.agent.modelProviderSignInRequired":
    "所选的助手模型“{model}”不可用：{provider} 需要登录。请登录 {provider} 后重试。",
  "error.agent.modelProviderNotInstalled": "所选的助手模型“{model}”不可用：{provider} 未安装。",
  "error.agent.modelProviderOutdated": "所选的助手模型“{model}”不可用：{provider} 需要更新。",
  "error.agent.modelListEmpty": "所选的助手模型“{model}”不可用：{provider} 没有列出任何模型。最近的错误：{detail}",
  "error.agent.modelListEmptyNoError": "所选的智能体模型“{model}”不可用：{provider} 没有列出任何模型。",
  "error.agent.modelNotInProviderList": "所选的助手模型“{model}”不可用：{provider} 没有列出该模型。",
  "error.agent.modelVariantNotListed":
    "所选的助手模型“{model}”不可用：{provider} 未列出该模型。请使用 {provider} 为该模型列出的以下值之一：{models}。",
  "error.agent.modelProviderMismatch": "所选模型不属于该提供商。",
  "error.agent.modelNotListed": "模型“{model}”不可用。可用的模型：{models}。",
  "error.agent.providerNotListed": "目前没有可用的 {provider} 模型。调用 list_models 查看可用的模型。",
  "error.agent.providerNotReady": "{provider} 现在无法运行：{reason} 用户可在 {settings} 中解决。",
  "error.agent.providerOff": "{provider} 已关闭。用户可在 {settings} 中开启。",
  "error.agent.creatorModelNotListed":
    "你的模型“{model}”当前不在模型列表中，因此新智能体无法使用它启动。请几秒后重试，或将 provider 和 model 设为 list_models 显示的模型。",
  "error.agent.reasoningEffortUnsupported": "模型“{model}”不支持“{effort}”推理强度。可用的强度有：{efforts}。",
  "error.agent.reasoningEffortNotConfigurable": "模型“{model}”没有推理强度设置，因此无法更改其推理强度。",
  "error.agent.noStartingModelInSettings":
    "{provider} 没有可用的模型，其他已登录的服务商也没有。请登录一个服务商，或在“服务器设置 > 服务商”中更改默认服务商。",
  "error.agent.noStartingModel":
    "{provider} 没有可用的模型，其他已登录的服务商也没有。请登录一个服务商，或在“服务商与权限”中更改默认服务商。",
  "error.agent.waitBeforeProviderChange": "请等当前轮次和队列完成后，再更改服务商。",
  "error.agent.waitForTasksBeforeProviderChange": "该助手的任务正在运行。请等它们完成或停止它们，再更改服务商。",
  "error.agent.waitBeforeClearContext": "请等当前轮次和队列完成后，再开始新对话。",
  "error.agent.waitBeforeCompactContext": "请等当前轮次和队列完成后，再压缩上下文。",
  "error.agent.waitBeforeDeleteHistory": "请等当前轮次和队列结束后再删除历史记录。",
  "error.agent.compactContextUnavailable": "该助手目前无法压缩上下文。",
  "error.agent.unknown": "未知智能体：{id}",
  "error.agent.onlyUserWidensSettings":
    "只有用户可以给助手“完全访问”权限或开启 Computer Use。请让用户在助手设置中更改。",
  "error.agent.queuedMessageCreateFailed": "排队消息创建失败。",
  "error.agent.messageUnavailable": "这条消息已经无法使用。",
  "error.agent.hostLimit": "一台主机最多可以有 {limit} 个助手。",
  "error.agent.changedWhileDuplicating": "复制助手时该助手发生了变化。请重试。",
  "error.agent.duplicatedAgentGone": "复制出的智能体已不存在。",
  "error.agent.stateCorrupt": "助手状态已损坏，或来自更新版本的 OpenBot；拒绝覆盖它。",
  "error.agent.oldRoleField": "已存储的助手资料使用旧的 role 字段；请先更新数据，再启动 OpenBot。",
  "error.agent.duplicateIds": "助手状态包含重复的助手 ID；拒绝覆盖它。",
  "error.agent.copyNameFailed": "OpenBot 无法为助手副本创建唯一的名称。",
  "error.agent.endpointRemoved": "该助手使用的端点已被移除。请为它选择其他模型。",
  "error.agent.turnStalled": "{provider} 停止了响应，因此 OpenBot 结束了这一轮。请重新发送消息，或选择其他模型。",
  "error.agent.stepStalled": "步骤“{detail}”长时间没有进展，因此 OpenBot 结束了该轮次。请重新发送消息。",
  "error.agent.promptCancelled": "{provider} 在开始处理前取消了这条消息。请重新发送消息。",
  "error.agent.toolLoopStopped":
    "{provider} 多次重复了一个失败的步骤，因此 OpenBot 停止了该轮次。请重新发送消息，或选择其他模型。",
  "error.agent.repeatedStepStopped":
    "{provider} 多次重复了同一个步骤，因此 OpenBot 停止了该轮次。请重新发送消息，或选择其他模型。",
  "error.agent.answerCutOff": "智能体在完成回答之前停止了，因此回答不完整。请重新发送消息。",
  "error.agent.compactionConnectionLost":
    "助手压缩上下文时连接中断，因此任务已停止。请检查网络连接，然后发送消息以继续。",
  "error.agent.compactionConnectionLostAddress":
    "助手压缩上下文时连接中断，因此任务已停止。请检查网络连接，并确认 {provider} 设置中“变量”下的 {variable} 是模型服务的 API 地址（通常以 /v1 结尾）。然后发送一条消息。",
  "error.agent.compactionLoopStopped":
    "{provider} 反复压缩上下文，但每次压缩后仍然太满，无法继续，因此 OpenBot 停止了这一轮。请选择上下文窗口更大的模型。如果你或智能体更改过 {provider} 的压缩时机，请撤销该更改。",
  "error.agent.compactionLoopFreshSession":
    "{provider} 反复压缩上下文，但每次压缩后仍然太满，无法继续，因此 OpenBot 停止了这一轮。你的下一条消息会在此对话中开启新的 {provider} 会话。智能体可能会忘记之前工作的部分细节，请重复重要的内容。",
  "error.agent.compactionRepeatStopped":
    "由于某个文件或工具结果放不进模型的上下文窗口，{provider} 在一个回合中不得不反复缩短此聊天。OpenBot 已停止此回合。请让智能体读取文件中较小的一部分，或选择上下文窗口更大的模型。",
  "error.agent.selectedGone": "所选智能体已不存在。",
  "error.agent.profileEndpointsChanged": "生成期间自定义端点发生了变化。请重试。",
  "error.agent.profileInvalid": "服务商返回了无效的资料。请尝试修改你的提示。",
  "error.agent.profileSectionUnavailable": "生成的分区不可用。请重试，或手动选择一个分区。",
  "error.agent.profileTimedOut": "资料生成超时。请重试。",
  "error.agent.profileDisconnected": "生成资料时，服务商断开了连接。",
  "error.agent.profileToolUse": "服务商尝试使用工具。请尝试修改你的提示。",
  "error.agent.profileFailed": "服务商无法生成资料。请重试。",
  "error.agent.profileTooLarge": "生成的资料太大。请尝试更短的提示。",
  "error.agent.profileNotStarted": "提供商未能开始生成资料。",
  "error.agent.deletionBusy": "智能体正在删除中。",
  "error.agent.stopBeforeDelete": "请先停止该助手并取消其排队消息，再删除它。",
  "error.agent.deleteIncomplete": "无法完全移除该助手的数据。请重试删除该助手。",
  "error.agent.deleteFolderInUse":
    "另一个助手的工作仍在使用此助手的文件夹。请在该工作结束后，或重启 OpenBot 后，再次删除此助手。",
  "error.agent.deleteFolderLocked":
    "另一个程序（例如助手启动的程序）仍在使用此助手的文件夹。请关闭该程序或重启运行此助手的电脑，然后再次删除此助手。",
  "error.agent.deleteFolderNoPermission":
    "OpenBot 没有权限删除此助手文件夹中的部分文件。请让运行此助手的电脑的管理员删除这些文件，然后再次删除此助手。",
  "error.agent.deleteWhenFolderFree": "另一个助手的工作仍在使用此助手的文件夹。该工作结束后，OpenBot 会删除此助手。",
  "error.agent.duplicationBusy": "该智能体正在复制中。",
  "error.agent.waitBeforeDuplicate": "请等助手完成并清空其队列后，再复制它。",
  "error.agent.saveOtherAgent": "此次保存属于另一个助手。",
  "error.agent.savedGone": "保存的智能体已不存在。",
  "error.agent.storedProfileUnreadable": "已存储的助手资料中“{field}”的值无法读取；请先更新数据，再启动 OpenBot。",
  "error.agent.storedProfileUnreadableId":
    "已存储的助手资料 {id} 中“{field}”的值无法读取；请先更新数据，再启动 OpenBot。",
  "error.agent.queueEditRejected": "队列修改未被接受：{reason}",
  "error.agent.computerUseLocalOnly": "Computer Use只能在运行该智能体的电脑上更改。",
  "error.agent.automationLocalOnly": "只有运行该智能体的电脑才能允许本地脚本。",
  "error.agent.newChatLocalOnly": "只有运行该智能体的电脑才能让它开始新聊天。",
  "error.agent.quickAcknowledgementLocalOnly": "只有运行该助手的电脑才能更改此设置。",
  "error.agent.sideQuestionBusy": "正在运行的顺带提问太多。请稍后再试。",
  "error.agent.sideQuestionFailed": "该助手无法回答顺带提问。请重试。",
  "error.agent.webSearchSignIn": "网页搜索需要使用 ChatGPT 账号登录 Codex。",
  "error.agent.webSearchBusy": "正在运行的搜索和旁支问题过多。请稍后重试。",
  "error.agent.webSearchFailed": "网页搜索未完成。请重试。",
  "error.agent.busyMessageModeLocalOnly": "助手工作期间消息的处理方式只能在运行该助手的电脑上设置。",
  "error.agent.backupModelsLocalOnly": "备用模型只能在运行该智能体的电脑上设置。",
  "error.agent.backupModelsAtLimit":
    "现在没有备用模型可以接手：每个备用模型都已达到使用上限，或刚刚失败。同一账号的模型可能共用一个上限。要现在继续，请添加来自其他服务商或其他账号的备用模型，或等待上限重置。",
  "error.agent.backupModelsWorkspaceOnly":
    "现在没有备用模型可以接手：在 Windows 和 Linux 上，此智能体的备用模型不支持“仅工作区”。要现在继续，请在智能体设置中将权限改为“完全访问”，添加来自 Claude 或 ChatGPT 的备用模型，或等待上限重置。",
  "error.agent.taskLimitLocalOnly": "任务上限只能在运行该助手的电脑上设置。",
  "error.agent.localScriptsOff": "该助手不允许本地脚本。",
  "error.agent.localScriptsRateLimited":
    "过去一小时内，本地脚本已向该助手发送 {limit} 条消息或自动化任务请求。请稍后再试。",
  "error.agent.automationOff": "该智能体不允许本地脚本运行它的自动化任务。",
  "error.agent.automationPayloadTooLong": "载荷超过了 {limit} 个字符。",
  "error.agent.automationRateLimited": "过去一小时内，本地脚本已运行该助手的自动化任务 {limit} 次。请稍后再试。",
  "error.agent.workspaceOnlyMacOnly": "此服务商的“仅工作区”只在 macOS 上可用。请在助手设置中选择“完全访问”。",
  "error.agent.lowMemory": "该服务器内存不足。你的消息会在队列中等待，内存空闲后开始。更大的套餐会给服务器更多内存。",
  "error.agent.lowMemoryServer": "该服务器内存不足。你的消息会在队列中等待，内存空闲后开始。",
  "error.agent.workspaceOnlyToolMissing":
    "“仅工作区”需要 {tool}，但 OpenBot 没有找到它。请安装它，或在助手设置中选择“完全访问”。",
  "error.agent.codexSandboxUnavailable":
    "“仅工作区”需要 Codex 沙盒，但 Codex 无法在这台电脑上启动它，所以助手的命令会失败。请在助手设置中选择先询问或完全访问。",
  "error.agent.codexSandboxLinkRefused":
    "此助手的一个文件夹路径经过一个“仅工作区”助手可以更改的链接，因此“仅工作区”无法使用它。请删除该链接，或在助手设置中选择“先询问”或“完全访问”。",
  "error.agent.claudeSandboxUnavailable":
    "“仅工作区”需要 Claude 沙盒，但 Claude 无法在这台电脑上启动它：{reason}。请在助手设置中选择完全访问或其他服务商。",
  "error.agent.claudeNoSandbox":
    "Claude 无法在这台电脑上使用沙盒，因此“仅工作区”对它不可用。请在助手设置中选择完全访问或其他服务商。",
  "error.agent.claudeSandboxBlocked":
    "“仅工作区”需要 Claude 沙盒，但 Claude 无法在这台电脑上启动它，所以助手的命令会失败。请在助手设置中选择完全访问或其他服务商。",
  "error.agent.screenCaptureOff": "该助手的屏幕截取已关闭。用户可以在助手设置中开启 Computer Use。",
  "error.agent.screenCaptureUnavailable": "这台电脑无法使用屏幕截取。",
  "error.agent.screenCaptureShared": "在 Slack、Discord 或 Telegram 对话中无法使用屏幕截取，因为其他人会拿到它的文件。",
  "error.agent.screenCaptureDeclined": "用户没有允许此次屏幕截取。未截取任何内容。",
  "error.agent.creditMediaDeclined": "用户未允许此次生成。未花费任何积分。",
  "error.agent.creditMediaNotSaved": "文件已生成，但 OpenBot 无法将其保存到聊天中。",
  "error.agent.mcpServerDeclined": "用户没有允许此次 MCP 服务器更改。未做任何更改。",
  "error.agent.mcpToolDeclined": "用户未允许这次 MCP 工具调用，工具没有运行。",
  "error.agent.mcpServerNotSaved": "MCP 服务器没有响应，因此未保存。{error}",
  "error.agent.mcpServerKeysMove":
    "MCP 服务器 {name} 保存着其当前服务器的密钥。请让用户在“市场 > 应用 > {name}”中更改它的地址、命令、参数或传输方式。",
  "error.agent.mcpServerHeadersNeedHttp":
    "MCP 服务器 {name} 运行本地命令，因此不接受标头。请让用户在“市场 → 应用 → {name}”中输入它的密钥。",
  "error.agent.mcpServerHeadersNeedPerson":
    "只有此 OpenBot 的用户可以在与你的聊天中提供 MCP 服务器 {name} 的密钥。请让用户在“市场 → 应用 → {name}”中输入密钥。",
  "error.agent.mcpServerBuiltIn":
    "{name} 是 OpenBot 的一部分，MCP 工具无法测试、开启、关闭或移除它。用户在运行 OpenBot 的电脑上管理它：GitHub 连接在 市场、应用、GitHub，Computer Use 在 设置、Computer Use。",
  "error.agent.mcpServerUnknown": "没有名为 {name} 的 MCP 服务器。调用 list_mcp_servers 查看名称。",
  "error.agent.screenCaptureWindowMissing": "该窗口目前未打开。调用 list_capture_sources 获取当前的窗口 ID。",
  "error.agent.screenCaptureDisplayMissing": "该显示器目前未连接。调用 list_capture_sources 获取当前的显示器 ID。",
  "error.agent.screenCaptureRegionOutside":
    "该区域不在同一块显示器内。请使用 list_capture_sources 返回的某一块显示器范围内的桌面坐标点。",
  "error.agent.screenCapturePermissionMissing":
    "OpenBot 没有“屏幕录制”权限。请让用户打开“系统设置 > 隐私与安全性 > 屏幕与系统音频录制”，开启 OpenBot，然后退出并重新打开 OpenBot。",
  "error.agent.screenCaptureListPermission":
    "OpenBot 还没有屏幕录制权限，因此无法列出窗口。要截取显示器，请以 target screen 调用 capture_screen。用户先批准截取，然后 macOS 可能会向用户请求该权限。",
  "error.agent.screenCaptureEmptyWindows":
    "Windows 返回了空图像。请让用户解锁电脑并关闭受保护的内容。组织的策略也可能阻止屏幕截取。",
  "error.agent.screenCaptureFailed": "屏幕截取失败。请重试。",
  "error.agent.screenCaptureDenied": "桌面没有允许 OpenBot 截图。在桌面的隐私设置中允许 OpenBot 截图，然后重试。",
  "error.agent.terminalNoAgent": "此助手的文件夹不在这台电脑上。",
  "error.agent.terminalFailed": "无法启动终端。",
  "error.agent.retryUnavailable": "现在无法重试此轮。",
  "error.agent.retryModelUnavailable": "此代理现在无法使用该模型。",
  "error.agent.memorySourceAccount": "请先为此助手登录记忆应用。",
} as const satisfies PartialTranslation<typeof source>;

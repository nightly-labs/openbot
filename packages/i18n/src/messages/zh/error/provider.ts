import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/provider";

export const messages = {
  "error.provider.mcpConfig":
    "OpenBot 无法在 Codex 配置中注册 MCP 服务器。请检查你的 Codex config.toml 是否有效且可写，然后重启 OpenBot。",
  "error.provider.computerUseConfig":
    "OpenBot 无法在 Codex 配置中注册 Computer Use。请检查你的 Codex config.toml 是否有效且可写，然后重启 OpenBot。你也可以在助手设置中关闭 Computer Use，不使用它而继续。",
  "error.provider.codexUnresponsive": "Codex 停止响应，OpenBot 已结束其进程。",
  "error.provider.acpUnresponsive": "{provider} 未及时响应，OpenBot 已结束其进程。",
  "error.provider.acpSignInLost": "{provider} 的登录已失效，OpenBot 已结束其进程。请重新发送消息。",
  "error.provider.acpRefusedUntilRestart": "{provider} 拒绝了一条消息，OpenBot 已结束其进程。请重新发送消息。",
  "error.provider.acpServerLost": "{provider} 的连接已断开。请重新发送消息。",
  "error.provider.acpServerLostEnded": "{provider} 的连接已断开，OpenBot 已结束其进程。",
  "error.provider.acpSettingsTimedOut": "{provider} 未及时响应。请稍后重试。",
  "error.provider.acpPlanUsedUp": "{provider} 提示你的套餐额度已用完。请选择其他模型，或升级你的 {provider} 套餐。",
  "error.provider.acpMcpNotLoaded":
    "{provider} 没有加载 OpenBot 的工具，因此此智能体无法使用这些工具，也无法联系队友。{provider} 的团队策略可能会阻止本地 MCP 服务器。请让团队管理员允许它们，然后重试。",
  "error.provider.acpToolsNotLoaded":
    "{provider} 在没有 OpenBot 工具的情况下处理了这条消息，因此智能体无法联系队友、使用浏览器或附加文件。请重试。",
  "error.provider.acpOwnMcpServerFailed":
    "{provider} 无法启动 MCP 服务器 {name}，因此回复已停止。此服务器位于你自己的 {provider} 设置中，而不在 OpenBot 中。请在那里移除或修复该服务器，然后开始新的聊天。",
  "error.provider.endpointsReadOnly":
    "已保存的端点由更新版本的 OpenBot 写入，或者文件无法读取。请更新 OpenBot 以更改它们。",
  "error.provider.endpointNoSecureStorage":
    "这台电脑没有安全存储，因此无法保存 API 密钥或请求头。请移除它们，或使用不需要凭据的端点。",
  "error.provider.endpointDuplicate": "已保存具有此服务商 ID 的端点。请先移除它，或使用其他 ID。",
  "error.provider.endpointNotSaved": "该端点尚未保存。请刷新列表后重试。",
  "error.provider.endpointKeyForNewAddress":
    "该地址的主机或端口是新的。请重新输入 API 密钥和请求头，以免已保存的内容被发送过去。",
  "error.provider.endpointSecretUnreadable":
    "这台电脑无法读取已保存的 API 密钥和请求头。请重新输入 API 密钥和请求头，以免全部丢失。",
  "error.provider.discoveryTimeout": "{host} 未能及时响应。",
  "error.provider.discoveryUnreachable": "OpenBot 连接不上 {host}。",
  "error.provider.discoveryRedirect": "{host} 发送了重定向。请输入该服务器的最终地址。",
  "error.provider.discoveryRefused": "{host} 拒绝了该请求。请检查 API 密钥和请求头。",
  "error.provider.discoveryHttp": "{host} 的响应为 HTTP {status}。",
  "error.provider.discoveryTooLarge": "{host} 返回的模型列表太大。",
  "error.provider.discoveryInvalid": "{host} 没有返回兼容 OpenAI 的模型列表。",
  "error.provider.detectionSettingsReadOnly":
    "检测设置由更新版本的 OpenBot 写入，或者文件无法读取。请更新 OpenBot 以更改它们。",
  "error.provider.detectionEntryInvalid": "地址必须是不含密码的 http:// 或 https:// URL，文件夹必须是绝对路径。",
  "error.provider.detectionEntriesTooMany": "地址或文件夹太多。",
  "error.provider.credentialFileUnreadable": "无法读取服务商凭据文件。",
  "error.provider.credentialFileTooLarge": "服务商凭据文件太大。",
  "error.provider.environmentNameInvalid": "{name} 不是有效的变量名。请使用字母、数字和 _，且不要以数字开头。",
  "error.provider.environmentNameReserved": "OpenBot 会为此提供方设置 {name}。请移除此变量。",
  "error.provider.environmentNameDuplicate": "{name} 在列表中出现了多次。",
  "error.provider.environmentValueTooLong": "{name} 的值太长。",
  "error.provider.environmentTooMany": "一个提供方最多可以有 {limit} 个变量。",
  "error.provider.environmentSecretsTooLarge": "敏感值加起来太长。请保存更短或更少的值。",
  "error.provider.archiveSpecialFile": "运行环境压缩包包含链接或特殊文件。",
  "error.provider.archiveUnsafePath": "运行环境压缩包包含不安全的路径。",
  "error.provider.runtimeSpecialFile": "运行环境包含链接或特殊文件。",
  "error.provider.codexArchivePath": "Codex 压缩包的路径不符合预期。",
  "error.provider.codexVersionUnexpected": "Codex 运行环境的版本不符合预期。",
  "error.provider.claudeArchivePath": "Claude 压缩包的路径不符合预期。",
  "error.provider.claudePackageMismatch": "Claude 软件包与运行环境目录不匹配。",
  "error.provider.claudeChecksum": "Claude 运行环境的校验和不匹配。",
  "error.provider.claudeLicenseChecksum": "Claude 许可证的校验和不匹配。",
  "error.provider.opencodeArchivePath": "OpenCode 压缩包的路径不符合预期。",
  "error.provider.opencodePackageMismatch": "OpenCode 软件包与运行环境目录不匹配。",
  "error.provider.opencodeChecksum": "OpenCode 运行环境的校验和不匹配。",
  "error.provider.opencodeLicenseChecksum": "OpenCode 许可证的校验和不匹配。",
  "error.provider.grokChecksum": "Grok 运行环境的校验和不匹配。",
  "error.provider.grokLicenseChecksum": "Grok 许可证的校验和不匹配。",
  "error.provider.grokNoticesChecksum": "Grok 声明文件的校验和不匹配。",
  "error.provider.bunArchivePath": "Bun 压缩包的路径不符合预期。",
  "error.provider.bunPackageMismatch": "Bun 软件包与运行环境目录不匹配。",
  "error.provider.bunChecksum": "Bun 运行环境的校验和不匹配。",
  "error.provider.bunLicenseChecksum": "Bun 许可证的校验和不匹配。",
  "error.provider.bunxDamaged": "Bun 包管理器运行程序缺失或已损坏。",
  "error.provider.releaseSourcesUnreachable": "OpenBot 无法连接服务商的发布来源。请检查网络连接后重试。",
  "error.provider.runtimesUnsupported": "此平台不支持服务商运行环境。",
  "error.provider.closing": "OpenBot 即将关闭。",
  "error.provider.removeWhileOn": "请先关闭服务商，再移除其下载。",
  "error.provider.removeWhileDownloading": "请等待下载完成，然后再移除。",
  "error.provider.removeIncomplete": "有程序正在使用此 CLI 的文件。请关闭该程序，然后重试。",
  "error.provider.removeDownloadsFailed": "无法移除 {providers} 的 CLI 下载。",
  "error.provider.cliOverride": "请先移除显式指定的 CLI 路径，再在 OpenBot 中更新。",
  "error.provider.runtimeUpdateIncomplete": "运行环境更新没有完成。",
  "error.provider.downloadHttp": "运行环境下载失败，HTTP {status}。",
  "error.provider.downloadNoData": "运行环境下载没有返回数据。",
  "error.provider.downloadStalled": "由于一分钟内没有收到数据，下载已停止。请检查网络连接，然后重试。",
  "error.provider.downloadUnreachable": "OpenBot 无法下载运行时文件。请检查网络连接，然后重试。",
  "error.provider.downloadSize": "运行环境下载的大小不符合预期。",
  "error.provider.downloadIntegrity": "运行环境下载未通过完整性检查。",
  "error.provider.runtimeReplacing": "无法安装运行环境，因为另一个实例正在替换它。",
  "error.provider.runtimeFilesInUse": "无法安装运行环境，因为另一个程序正打开着它的文件。请关闭该程序后重试。",
  "error.provider.runtimeInstallFailed":
    "下载已完成，但 OpenBot 无法安装这些文件。杀毒软件或其他程序可能阻止了它们。请重试。",
  "error.provider.runtimeSetupFailed": "OpenBot 无法完成设置。请重试。",
  "error.provider.metadataHttp": "运行环境元数据下载失败，HTTP {status}。",
  "error.provider.metadataIntegrity": "运行环境元数据未通过完整性检查。",
  "error.provider.diskSpace": "磁盘可用空间不足，无法安装此服务商。",
  "error.provider.unexpectedVersion": "服务商运行环境返回了意外的版本。",
  "error.provider.metadataNoData": "运行环境元数据下载没有返回数据。",
  "error.provider.metadataTooLarge": "运行环境元数据太大。",
  "error.provider.requestFailed": "OpenBot 下载 {url} 失败。{reason}",
  "error.provider.installRecordMismatch": "运行环境的安装记录不匹配。",
  "error.provider.runtimeChecksum": "服务商运行环境的校验和不匹配。",
  "error.provider.codexReleaseShape": "Codex 发布版本的结构不符合预期。",
  "error.provider.codexReleaseNoDownload": "Codex 发布版本中没有适用于这台电脑的可验证下载。",
  "error.provider.claudeReleaseShape": "Claude 发布版本的结构不符合预期。",
  "error.provider.grokReleaseVersion": "Grok 发布版本的版本号不符合预期。",
  "error.provider.blockedListShape": "被屏蔽版本列表的结构不符合预期。",
  "error.provider.releaseNoDownload": "{name} 发布版本中没有可验证的下载。",
  "error.provider.releaseSizeUnknown": "该发布版本的下载大小未知。",
  "error.provider.releaseMetadataNotObject": "发布元数据不是 JSON 对象。",
  "error.provider.releaseCheckHttp": "发布版本检查失败，HTTP {status}。",
  "error.provider.releaseMetadataTooLarge": "发布元数据太大。",
  "error.provider.idInvalid": "服务商 ID 必须由小写字母、数字、`-` 或 `_` 组成。",
  "error.provider.baseUrlInvalid": "基础 URL 的格式不对。",
  "error.provider.baseUrlProtocol": "基础 URL 需以 http:// 或 https:// 开头。",
  "error.provider.baseUrlCredentials": "基础 URL 不能包含用户名或密码。请把凭据放在请求头中。",
  "error.provider.modelsRequired": "请至少提供一个模型。",
  "error.provider.modelsTooMany": "模型太多。",
  "error.provider.modelIdCharacter": "模型 ID 含有无法使用的字符。",
  "error.provider.modelIdDuplicate": "有两个模型使用了相同的 ID。",
  "error.provider.contextWindowInvalid": "模型的上下文窗口必须是 {min} 到 {max} 之间的整数个 token。",
  "error.provider.maxOutputInvalid": "模型的最大输出必须是 {min} 到 {max} 之间的整数个 token。",
  "error.provider.maxOutputAboveWindow": "模型的最大输出必须小于其上下文窗口。",
  "error.provider.reasoningEffortsInvalid": "模型的推理强度无效。",
  "error.provider.inputsInvalid": "模型的输入类型无效。",
  "error.provider.headersTooMany": "请求头太多。",
  "error.provider.headerNameCharacter": "请求头名称含有 HTTP 不允许的字符。",
  "error.provider.headerNameTooLong": "请求头名称太长。",
  "error.provider.headerNameDuplicate": "有两个请求头使用了相同的名称。",
  "error.provider.headerValueInvalid": "请求头的值缺失或太长。",
  "error.provider.headerValueMissing": "请填写请求头 {name} 的值。",
  "error.provider.apiKeyTooLong": "API 密钥太长。",
  "error.provider.localOnly": "服务商只能在运行这些助手的电脑上更改。",
  "error.provider.keyRequired": "需要服务商标识。",
  "error.provider.keyTooLong": "服务商标识太长。",
  "error.provider.keyInvalidCharacters": "服务商标识包含空格或标识中不能出现的字符。",
  "error.provider.noModel": "所选服务商没有可用的模型。",
  "error.provider.noModelNamed": "{provider} 没有可用的模型。",
  "error.provider.acpModelsNotLoaded": "{provider} 无法加载其模型。请重新发送消息。",
  "error.provider.acpNoModels": "ACP CLI 没有声明任何 ACP 模型。OpenBot 不会猜测备用模型。",
  "error.provider.endpointRemoveBusy": "请等当前轮次和队列完成后，再移除此端点。",
  "error.provider.codexOutdated": "Codex CLI {version} 太旧。OpenBot 需要 0.156.0 或更新的版本。",
  "error.provider.codexNotStarted": "已找到 Codex CLI，但无法启动。",
  "error.provider.codexNotStartedHint": "找到了 Codex CLI，但无法启动。请在新的终端中运行 `codex --version`。",
  "error.provider.codexManagedNotStarted": "ChatGPT 下载好了，但启动不了。请在 OpenBot 里重新下载。",
  "error.provider.codexMissing": "尚未下载 ChatGPT。请在 OpenBot 中下载后继续。",
  "error.provider.claudeOutdated": "Claude Code {version} 太旧。OpenBot 需要 2.1.232 或更新的版本。",
  "error.provider.claudeNotStarted": "已找到 Claude CLI，但无法启动。",
  "error.provider.claudeNotStartedHint": "找到了 Claude CLI，但无法启动。请在新的终端中运行 `claude --version`。",
  "error.provider.claudeManagedNotStarted": "Claude 下载好了，但启动不了。请在 OpenBot 里重新下载。",
  "error.provider.claudeMissing": "尚未下载 Claude。请在 OpenBot 中下载后继续。",
  "error.provider.grokOutdated": "Grok CLI {version} 太旧。OpenBot 需要 1.0.5 或更新的版本。",
  "error.provider.grokNotStarted": "已找到 Grok CLI，但无法启动。",
  "error.provider.grokNotStartedHint": "找到了 Grok CLI，但无法启动。请在新的终端中运行 `grok --version`。",
  "error.provider.grokMissing": "尚未下载 Grok。请在 OpenBot 中下载后继续。",
  "error.provider.opencodeNotStarted": "OpenCode 启动失败。请在终端里运行 `opencode --version` 查看原因。",
  "error.provider.opencodeMissing": "尚未下载 OpenCode。请在 OpenBot 中下载后继续。",
  "error.provider.codexVersionUnreadable": "无法读取 Codex CLI 的版本。",
  "error.provider.claudeVersionUnreadable": "无法读取 Claude CLI 的版本。",
  "error.provider.grokVersionUnreadable": "无法读取 Grok CLI 的版本。",
  "error.provider.opencodeVersionUnreadable": "无法读取 OpenCode CLI 的版本。",
  "error.provider.bunVersionUnreadable": "无法读取 Bun 运行环境的版本。",
  "error.provider.connectBeforeProfile": "生成资料之前，请先连接所选的服务商。",
  "error.provider.cliNotReady": "{provider} CLI 尚未就绪或尚未登录。",
  "error.provider.cliTimedOut": "{provider} 未能及时响应。电脑可能正忙。OpenBot 会再试一次。",
  "error.provider.cliTimedOutRefresh": "{provider} 未能及时响应。电脑可能正忙。请刷新服务商后重试。",
  "error.provider.stoppedBeforeStart": "{provider} 在此消息开始前停止了。请重新发送此消息。",
  "error.provider.sessionStartTimedOut":
    "{provider} 未能及时打开新对话，因此此消息没有开始。请在运行 OpenBot 的电脑上打开服务商，选择 {provider}，点击重启，然后重试。",
  "error.provider.sessionResumeTimedOut":
    "{provider} 未能及时打开此对话，因此此消息没有开始。请在运行 OpenBot 的电脑上打开服务商，选择 {provider}，点击重启，然后重试。",
  "error.provider.acpSessionOpenTimedOut": "{provider} 未能及时打开此对话，因此此消息没有开始。请重新发送此消息。",
  "error.provider.serviceUnreachable": "{provider} 无法连接到其服务。请检查网络连接。OpenBot 将重试。",
  "error.provider.serviceUnreachableRefresh": "{provider} 无法连接到其服务。请检查网络连接，然后刷新服务商。",
  "error.provider.serviceUnreachableTryAgain": "{provider} 无法连接到其服务。请检查网络连接，然后重试。",
  "error.provider.acpStartTimedOut": "{provider} 未能在 {seconds} 秒内完成启动。电脑可能正忙。",
  "error.provider.acpModelsTimedOut": "{provider} 未能在 {seconds} 秒内列出它的模型。电脑可能正忙。",
  "error.provider.startStopped": "{provider} 连续多次没有启动，因此 OpenBot 不再尝试。请刷新服务商后重试。",
  "error.provider.startPaused":
    "{provider} 连续多次启动失败。OpenBot 会在下一条消息或自动化任务时再试。要立即重试，请刷新服务商。",
  "error.provider.tempDiskSpace": "{provider} 需要至少 1 GB 的可用磁盘空间才能启动。请释放空间，然后刷新服务商。",
  "error.provider.noCodeSignIn": "{provider} 无法通过验证码登录。",
  "error.provider.codeLoginNoLink": "该服务商没有显示登录链接。请重试。",
  "error.provider.hostSignInEnded": "{provider} 没有完成登录。请重试。",
  "error.provider.codeLoginNotWaiting": "没有正在等待验证码的登录。请重新开始登录。",
  "error.provider.codeLoginBadCode": "请粘贴登录页面显示的验证码。",
  "error.provider.codeLoginRefused": "该服务商不接受此验证码。请重新开始登录。",
  "error.provider.codeLoginUnsupported": "该服务器无法通过粘贴的验证码登录。请在服务器电脑上用它的浏览器登录。",
  "error.provider.claudeLoginNotSaved":
    "Claude 无法在 Mac 上保存登录信息。请重启运行 OpenBot 的 Mac，然后重新连接 Claude。",
  "error.provider.cliBusyRetry": "{provider} CLI 正在处理一轮。请等它完成，然后重试。",
  "error.provider.cliSigningIn": "{provider} CLI 正在登录。请完成或取消登录，然后更新。",
  "error.provider.cliBusyUpdate": "{provider} CLI 正在处理一轮。请等它完成，然后更新。",
  "error.provider.cliSelectFailed": "OpenBot 无法选用已安装的托管 CLI。",
  "error.provider.noAuthenticatedAccount": "{provider} 没有返回已认证的账户。",
  "error.provider.codexModelProvider":
    "此电脑上的 Codex 使用其他模型提供方，该提供方不使用 ChatGPT 登录或 OpenAI API 密钥。ChatGPT 智能体现在可以使用该提供方。要使用你的 ChatGPT 账号，请将 Codex 的模型提供方改回 OpenAI。",
  "error.provider.signInExpired": "你的 {provider} 登录已过期。请重新登录后继续。",
  "error.provider.cliActivateFailed": "OpenBot 无法启用托管 CLI。",
  "error.provider.noMainlandChinaSignIn": "{provider} 没有中国大陆的登录方式。",
  "error.provider.cliNewVersionNotStarted": "新版本未能启动。",
  "error.provider.cliBusyReconnect": "{provider} CLI 正在处理一轮。请等它完成，然后重新连接。",
  "error.provider.cliBusySignOut": "{provider} CLI 正在处理一轮对话。请等待其完成，然后断开连接。",
  "error.provider.opencodeCredentialsRejected":
    "模型服务商拒绝了该 API 密钥。请在“设置”中修正 OpenCode 的密钥，或用 `opencode auth login` 修正该服务商的密钥。然后重试，或选择其他模型。\n{detail}",
  "error.provider.opencodeAuthRequired":
    "OpenCode 尚未登录模型提供商“{provider}”。请选择带有 Free 标签的模型，或连接该提供商：在 OpenCode 设置中粘贴 OpenCode Go 密钥，或在终端中运行 `opencode auth login`。然后重试。",
  "error.provider.opencodeAuthRequiredUnknown":
    "OpenCode 尚未登录此模型的服务商。请选择带“免费”标签的模型，或连接该服务商：在 OpenCode 设置中粘贴 OpenCode Go 密钥，或在终端中运行 `opencode auth login`。然后重试。",
  "error.provider.opencodeProviderRefused":
    "模型服务商“{provider}”拒绝了请求。OpenCode 已有该服务商的密钥，因此原因可能是你的网络：部分服务商会屏蔽 VPN、代理或部分国家和地区。请关闭 VPN 或换用其他网络，然后重试。如果错误仍然出现，密钥可能不正确：在终端中运行 `opencode auth login` 并重新输入密钥。",
  "error.provider.opencodeProviderKeyRefused":
    "模型服务商“{provider}”拒绝了 OpenCode 为其保存的 API 密钥。请在终端中运行 `opencode auth login`，并输入该服务商的正确密钥。然后重试。",
  "error.provider.opencodeFreeModelRefused":
    "OpenCode 拒绝了这个免费模型。部分免费模型并非在所有国家/地区都可用。请选择其他带“免费”标签的模型，或在 OpenCode 设置中粘贴 OpenCode Go 密钥并选择 OpenCode Go 模型。",
  "error.provider.customEndpointKeyRefused":
    "端点“{provider}”拒绝了它的 API 密钥或请求头。请在“服务器设置 → 服务商”中重新输入，然后重试。",
  "error.provider.customEndpointAccessRefused":
    "端点“{provider}”拒绝了请求。它的 API 密钥或请求头可能有误，或者它的账户无法使用此模型。请在“服务器设置 → 服务商”中检查，或选择其他模型，然后重试。",
  "error.provider.customEndpointKeyMissing":
    "端点“{provider}”需要 API 密钥。请在“服务器设置 → 服务商”中添加密钥，然后重试。",
  "error.provider.customEndpointEffortRefused":
    "端点“{provider}”拒绝了此模型的推理强度。请在“服务器设置 → 服务商”中编辑“{provider}”。在“推理强度”中只保留此模型接受的强度，或选择“不推理”。然后重试。",
  "error.provider.customEndpointNotFound":
    "OpenBot 找不到端点“{provider}”的地址 {host}。请在“服务器设置 → 服务商”中检查它的基础 URL。如果地址正确，请检查运行 OpenBot 的电脑的网络连接。然后重试。\n{detail}",
  "error.provider.customEndpointRefused":
    "{host} 上的端点“{provider}”没有接受连接，或关闭了连接。请确认它的服务器正在运行，且没有防火墙或代理阻止它。然后重试。\n{detail}",
  "error.provider.customEndpointCertificate":
    "运行 OpenBot 的电脑不信任 {host} 上的端点“{provider}”的安全证书。请在“服务器设置 → 服务商”中使用带有受信任证书的地址，或将该证书添加到这台电脑。然后重试。\n{detail}",
  "error.provider.customEndpointUnreachable":
    "OpenBot 无法连接到 {host} 上的端点“{provider}”。请在“服务器设置 → 服务商”中检查它的基础 URL，并检查运行 OpenBot 的电脑的网络连接。然后重试。\n{detail}",
  "error.provider.opencodeKeyExpired":
    "你的 OpenCode API 密钥过期了。请到 OpenCode Console 新建一个密钥，粘贴到 OpenCode 设置里，再试一次。",
  "error.provider.opencodeKeyRefused":
    "OpenCode Go 拒绝了你保存的 API 密钥。密钥可能已过期。请在 OpenCode Console 中创建新密钥，粘贴到 OpenCode 设置中，然后重试。",
  "error.provider.opencodeOwnGoKeyRefused":
    "OpenCode 没有使用你在 OpenBot 中保存的密钥，而是使用了 OpenCode 自己保存的另一个 OpenCode Go 密钥，OpenCode Go 拒绝了该密钥。要删除该密钥，请在运行该代理的电脑上的终端中运行 `opencode auth logout opencode-go`，然后选择该密钥。之后再试一次。",
  "error.provider.opencodeGoRequestRefused":
    "OpenCode Go 拒绝了该请求。新的 API 密钥无法解决此问题。你的 OpenCode Go 套餐可能未激活，或者 OpenCode Go 可能屏蔽了你的网络：某些服务会屏蔽 VPN、代理或某些国家/地区。请在 OpenCode Console 中确认套餐已激活，或关闭 VPN，然后重试。你也可以选择其他模型。",
  "error.provider.opencodeServiceFailure":
    "OpenCode 无法完成这一轮，因为它的本地服务失败了。请重试。如果错误仍然出现，请在“设置”中重新连接 OpenCode。",
  "error.provider.opencodeStorageFailure":
    "OpenCode 无法将本轮对话保存到自己的存储中，因此本轮已停止。请重新发送消息。如果经常发生，请减少同时工作的 OpenCode 智能体数量，并确认磁盘有可用空间。",
  "error.provider.opencodeEventTooLarge":
    "由于某个智能体打开了对 OpenCode 来说过大的文件，OpenCode 已停止。这使所有 OpenCode 智能体的工作同时停止。请重新发送消息，并告诉智能体不要打开大于约 7 MB 的文件。",
  "error.provider.opencodeStillStarting": "OpenCode 未能及时完成加载。OpenBot 会再试一次。",
  "error.provider.opencodeRateLimited":
    "模型服务商因速率限制拒绝了该请求。请等几分钟或选择其他模型，然后重试。\n{detail}",
  "error.provider.opencodeBilling":
    "模型服务商因账户的账单问题拒绝了该请求。等待无法解决此问题。请在服务商账户中添加付款方式或充值，或选择其他模型。\n{detail}",
  "error.provider.opencodeInvalidUpload":
    "OpenCode 的模型服务商报告了无效的上传请求。请选择其他模型后继续。再次创建之前，请先检查已保存的自动化任务。\n{detail}",
  "error.provider.opencodeUnreadableContent":
    "此模型无法读取该对话中的文件或图片。OpenBot 已带着对话历史开启了新的 OpenCode 会话。请不带文件重新发送消息，或选择能读取文件的模型。如果你把此模型添加到了自定义服务商，请在其设置的“接受”中取消勾选“图片”。",
  "error.provider.opencodeOutOfMemory":
    "模型服务器的内存不足以处理此聊天。请开始新的聊天，或以更小的上下文长度加载模型，并在 OpenBot 中该模型提供方的设置里填写相同的窗口。",
  "error.provider.opencodeContextTooSmall":
    "此聊天超出了模型的上下文窗口。请在 Ollama 或 LM Studio 中以更大的上下文长度加载模型，并在 OpenBot 中该模型提供方的设置里填写相同的窗口。或者选择更大的模型。",
  "error.provider.opencodeTokensPerMinuteTooSmall":
    "模型服务商的套餐每分钟只接受 {limit} 个 token。此消息需要 {requested} 个 token，因为它还包含智能体的指令和工具。等待或缩短消息都无法解决。请改用其他模型，或在服务商账号中选择更大的套餐。",
  "error.provider.opencodeFreeLimit":
    "OpenCode 免费模型已达到使用上限。所有免费模型共用这一上限。要继续，请在 OpenCode 设置中粘贴 OpenCode Go 密钥，或选择其他提供商的模型。",
  "error.provider.opencodeFreeLimitResetMinutes": {
    one: "OpenCode 免费模型已达到使用上限。所有免费模型共用这一上限，且该上限不与任何账户绑定。约 {count} 分钟后重置。要立即继续，请在 OpenCode 设置中粘贴 OpenCode Go 密钥，或选择其他提供商的模型。",
    other:
      "OpenCode 免费模型已达到使用上限。所有免费模型共用这一上限，且该上限不与任何账户绑定。约 {count} 分钟后重置。要立即继续，请在 OpenCode 设置中粘贴 OpenCode Go 密钥，或选择其他提供商的模型。",
  },
  "error.provider.opencodeFreeLimitResetHours": {
    one: "OpenCode 免费模型已达到使用上限。所有免费模型共用这一上限，且该上限不与任何账户绑定。约 {count} 小时后重置。要立即继续，请在 OpenCode 设置中粘贴 OpenCode Go 密钥，或选择其他提供商的模型。",
    other:
      "OpenCode 免费模型已达到使用上限。所有免费模型共用这一上限，且该上限不与任何账户绑定。约 {count} 小时后重置。要立即继续，请在 OpenCode 设置中粘贴 OpenCode Go 密钥，或选择其他提供商的模型。",
  },
  "error.provider.opencodeProviderFailed":
    "模型服务商自身出现故障，与你的连接无关。请稍后重试或选择其他模型。\n{detail}",
  "error.provider.opencodeModelUnavailable": "你无法使用此模型。请为该助手改用其他模型。\n{detail}",
  "error.provider.opencodeIncompleteReply": "模型的回复中断了或无效。请重新发送消息，或改用其他模型。\n{detail}",
  "error.provider.opencodeOutputLimit":
    "模型的回复三次超出了输出上限，因此本轮已停止。请选择更低的强度或其他模型，然后重新发送消息。",
  "error.provider.opencodeOutputLimitEndpoint":
    "模型的回复三次超出了输出上限，因此本轮已停止。请在设置中打开自定义服务商，点击此端点的编辑，为该模型设置更大的最大输出。也可以选择更低的强度或其他模型。",
  "error.provider.opencodeReasoningOverlap":
    "OpenCode 无法在此推理强度下读取该模型的推理内容。请选择更低的推理强度或其他模型，然后重新发送消息。",
  "error.provider.opencodeModelNotServed": "模型服务商目前不向你的账号提供此模型。请选择其他模型，然后重新发送消息。",
  "error.provider.opencodeSafetyBlocked":
    "模型服务商因其安全规则拦截了此消息。请换一种说法重新发送你的请求。如果后续消息也被拦截，请开始新的聊天或选择其他模型。",
  "error.provider.opencodeNetwork":
    "OpenCode 无法连接模型服务商。请检查运行 OpenBot 的电脑的网络连接，然后重试。\n{detail}",
  "error.provider.codexStateBusy": "ChatGPT 仍在为上一次启动准备本地历史记录。请等几分钟，然后重试。",
  "error.provider.codexWorkspaceMissing":
    "{provider} 不接受你选择的工作区。请重新登录，并选择你的个人账户或其他工作区。",
  "error.provider.codexThreadInUse":
    "另一个 Codex 应用（例如 Codex 桌面应用、Codex CLI 或 IDE 扩展）打开了此聊天。同一时间只有一个应用可以写入 Codex 聊天。请在该应用中关闭此聊天，然后重新发送消息。",
  "error.provider.realtimeLimitZero":
    "由于 OpenBot 的实时 CPU 限制为 0，Linux 停止了该提供方。此限制来自你的系统。请安装并启动 rtkit（`rtkit-daemon`），运行 `systemctl --user restart xdg-desktop-portal`，然后重新启动 OpenBot。缺少 rtkit 时，仅重启 xdg-desktop-portal 没有作用。",
  "error.provider.cpuUnsupported": "这台电脑的处理器无法运行此服务商。请使用其他服务商。",
  "error.provider.largeMemoryPages":
    "此服务商无法在这个 Linux 内核上运行，因为该内核使用大于 4 KiB 的内存页（例如 Raspberry Pi 5 或 Asahi Linux）。请使用 4 KiB 页的内核，或使用其他服务商。",
  "error.provider.ipv6Missing":
    "此服务商需要 IPv6，但这台电脑上的 IPv6 已关闭。请开启 IPv6 后重试。在 WSL 中，请从 .wslconfig 中删除 ipv6.disable=1，然后运行 wsl --shutdown。",
  "error.provider.windowsBlocked": "Windows 安全设置（例如智能应用控制）阻止了此服务商启动。请使用其他服务商。",
  "error.provider.opencodeDatabaseNewer":
    "OpenCode 无法打开它的数据库，因为更新版本的 OpenCode 已更改了它。请将 OpenCode 更新到 2 或更高版本，然后重试。",
  "error.provider.grokDefaultModelNotAllowed":
    "Grok 未能启动，因为其配置中的 allowed_models 设置不包含它的默认模型。请将默认模型添加到 allowed_models，或删除 allowed_models，然后重试。",
  "error.provider.opencodeNoAnswer": "OpenCode 模型结束了这一轮，但没有给出回答。请重试，或选择其他模型。",
  "error.provider.opencodeReasoningWithoutAnswer":
    "OpenCode 模型在推理之后就结束了这一轮，没有给出回答。请重试，或选择其他模型。",
  "error.provider.opencodeToolCallsAsText": "OpenCode 模型把操作写成了文字，没有实际执行。请重试或改用其他模型。",
  "error.provider.acpNoAnswer": "{provider} 结束本轮对话时没有给出回答。请重新发送消息，或开始新对话。",
  "error.provider.teammateResultsNoAnswer":
    "{provider} 收到了团队成员的结果，然后结束本轮对话时没有给出回答。请让助手继续。",
  "error.provider.noAnswerAfterSteps":
    "{provider} 执行了一些步骤后结束了本轮对话，但没有给出回答。再次发送相同请求之前，请先问问助手做了什么。",
  "error.provider.stepsWithoutAnswer": "{provider} 执行了一些步骤，但没有给出回答。重试之前，请先问问助手做了什么。",
  "error.provider.acpRefusedNoReason": "{provider} 已停止，没有给出回答。请重新发送消息。",
  "error.provider.channelNoAnswer":
    "{provider} 结束本轮对话时没有给出回答。请在频道中点击“继续”再次运行任务，或点击“重新分配”将它交给其他成员。",
  "error.provider.acpProcessStopped": "{provider} 在回答前停止了。请重新发送消息。",
  "error.provider.acpProcessStoppedWithOutput": "{provider} 在回答前停止了。请重新发送消息。它输出了：{detail}",
  "error.provider.lowMemoryStopped":
    "{provider} 在该服务器内存不足时停止了。请减少同时工作的智能体数量，然后重新发送消息。",
  "error.provider.lowMemoryStoppedHosted":
    "{provider} 在该服务器内存不足时停止了。请减少同时工作的智能体数量，然后重新发送消息。更大的套餐可为服务器提供更多内存。",
  "error.provider.chatgptPageFailed": "OpenBot 没能打开 ChatGPT 的连接页面。",
  "error.provider.noneReady": "没有就绪的助手服务商。",
  "error.provider.claudeTurnActive": "请等当前的 Claude 轮次结束后，再刷新它的上下文。",
  "error.provider.codexLoginRequired": "Codex 需要使用 ChatGPT 订阅登录。请运行 `codex login`。",
  "error.provider.cliUpdateFailed": "OpenBot 没能更新 {provider} CLI。{reason}",
  "error.provider.tryAgain": "再试一次。",
  "error.provider.noAgentProcess": "{provider} 没有为该助手运行的进程。",
  "error.provider.stoppedBeforeAgentProcess": "{provider} 在该助手的进程启动之前就停止了。",
  "error.provider.archiveUnreadable": "无法读取运行环境压缩包，或其格式不受支持。",
  "error.provider.antigravityMissing": "尚未下载 Gemini。请在 OpenBot 中下载后继续。",
  "error.provider.antigravityNotStarted": "找到了 Gemini 服务器，但无法读取它的版本。",
  "error.provider.antigravityOverrideInvalid":
    "OPENBOT_ANTIGRAVITY_PATH 中的 Gemini 服务器不存在或不可执行。请更正路径或删除该变量，然后重启 OpenBot。",
  "error.provider.antigravityVersionUnreadable": "无法读取 Gemini 服务器的版本。",
  "error.provider.antigravitySignIn": "请用 Google 登录以使用 Gemini。",
  "error.provider.antigravityModelAtCapacity":
    "Google 目前没有此 Gemini 模型的空闲容量。原因不是你的套餐配额。请几分钟后重试，或改用其他模型。\n{detail}",
  "error.provider.antigravityRateLimited":
    "Gemini 因达到速率限制或套餐配额而拒绝了该请求。请等几分钟或选择其他模型，然后重试。\n{detail}",
  "error.provider.antigravityQuotaReached":
    "Google 表示已达到 Gemini 的使用上限。该上限可能只针对某一个模型，因此你的套餐用量页面可能显示还有剩余。请选择其他 Gemini 模型，或等待重置。\n{detail}",
  "error.provider.antigravityQuotaLocked":
    "Google 已暂停你套餐中的一组模型，直到上限重置。其他 Gemini 模型可能共用同一上限。请等待重置，或选择其他提供商的模型。\n{detail}",
  "error.provider.antigravityModelUnavailable": "Gemini 目前无法使用此模型。请选择其他模型，然后重试。\n{detail}",
  "error.provider.antigravityServiceFailure": "Google 的 Gemini 服务没有完成该请求。请几分钟后重试。\n{detail}",
  "error.provider.antigravitySignInRefused":
    "Google 未接受此请求的 Gemini 登录。请重新发送你的消息；若错误持续，请在设置中重新连接 Gemini。\n{detail}",
  "error.provider.antigravityToolFormatRefused":
    "Gemini 无法读取你某个应用中一个工具的输入格式，因此此智能体没有回答。请在“市场”的“应用”中一次关闭一个应用并重新发送消息，或选择其他提供商的模型。",
  "error.provider.antigravityRequestRejected":
    "Gemini 拒绝了此请求。请改用其他模型，然后重新发送消息。如果仍然失败，请开始新对话。\n{detail}",
  "error.provider.antigravityNetwork": "Gemini 与 Google 的连接已断开。请重新发送消息。({cause})",
  "error.provider.antigravitySessionRejected":
    "Gemini 拒绝了此请求，但没有给出原因。聊天记录中的某一项可能导致这种情况，例如智能体打开的图片。OpenBot 已带着聊天记录开启新的 Gemini 会话，请重试。如果仍然报错，请换一个模型。",
  "error.provider.antigravityHistoryUnreadable":
    "Gemini 无法读取此聊天的已保存记录。OpenBot 已带着聊天记录开启新的 Gemini 会话。请重新发送你的消息。",
  "error.provider.acpTurnStuck":
    "{provider} 没有结束上一轮，因此没有接受这条消息。OpenBot 已带着聊天记录开启新的 {provider} 会话。请重新发送你的消息。",
  "error.provider.antigravityLicenseRefused":
    "Google 表示你的账户没有使用该模型的许可。请改用其他模型，然后重新发送消息。\n{detail}",
  "error.provider.antigravityLocationUnsupported":
    "Google 不允许在运行此助手的电脑所在的网络位置使用 Gemini。请在其他电脑上使用 Gemini，或为此助手选择其他服务商。\n{detail}",
  "error.provider.antigravityTurnStopped":
    "Gemini 因出错而停止。请重新发送你的消息。如果再次停止，请选择其他模型或提供商。",
  "error.provider.antigravityConnectionLost": "Gemini 与其代理的连接已断开，已停止。请发送一条消息以继续。",
  "error.provider.grokServiceFailure": "Grok 服务繁忙或出错。请过几分钟再试，或选择其他模型。",
  "error.provider.grokConnectionFailed": "Grok 无法连接到其服务。请检查网络连接，然后重新发送消息。",
  "error.provider.grokRefused": "Grok 模型拒绝了此请求。请修改请求，或为此智能体选择其他模型，然后重试。\n{detail}",
  "error.provider.antigravityRemoteWindowsSignIn":
    "在 Windows 主机上，Gemini 会在主机本身打开 Google 页面。请在主机电脑上连接 Gemini。",
  "error.provider.cursorArchivePath": "Cursor 压缩包中有意外的文件。",
  "error.provider.cursorChecksum": "Cursor 运行环境的校验和不匹配。",
  "error.provider.cursorReleaseShape": "Cursor 发布版本的结构不符合预期。",
  "error.provider.cursorMissing": "尚未下载 Cursor。请在 OpenBot 中下载后继续。",
  "error.provider.cursorNotStarted": "找到了 Cursor 助手，但无法读取它的版本。",
  "error.provider.cursorVersionUnreadable": "无法读取 Cursor 助手的版本。",
  "error.provider.cursorSignIn": "请登录 Cursor，或设置 CURSOR_API_KEY 以使用 Cursor。",
  "error.provider.cursorSignInUnusable":
    "Cursor 无法使用你的登录信息连接到其服务器。请检查网络连接，然后重新登录 Cursor。",
  "error.provider.copilotAccountRefused":
    "GitHub 不允许此帐户使用 Copilot CLI。重新登录无法解决。请让你的 GitHub 组织管理员开启 Copilot CLI 策略，或检查你的 Copilot 方案。",
  "error.provider.cursorNoModels":
    "Cursor 没有发送模型列表。请选择“连接”，重新登录 Cursor。如果此消息仍然存在，请确认你的 Cursor 套餐包含模型。",
  "error.provider.geminiNoModels":
    "Gemini 没有发送模型列表。请选择“连接”，重新使用 Google 登录。如果此消息仍然存在，请确认你的 Google 账号可以使用 Gemini。",
  "error.provider.clineArchivePath": "Cline 压缩包的路径不符合预期。",
  "error.provider.clinePackageMismatch": "Cline 软件包与运行环境目录不匹配。",
  "error.provider.clineChecksum": "Cline 运行环境的校验和不匹配。",
  "error.provider.clineLicenseChecksum": "Cline 许可证的校验和不匹配。",
  "error.provider.clineMissing": "尚未下载 Cline。请在 OpenBot 中下载后继续。",
  "error.provider.clineOutdated": "Cline CLI {version} 太旧。OpenBot 需要 3.0.68 或更新的版本。",
  "error.provider.clineNotStarted": "Cline 启动失败。请在终端里运行 `cline --version` 查看原因。",
  "error.provider.clineVersionUnreadable": "无法读取 Cline CLI 的版本。",
  "error.provider.clineSignIn": "请登录 Cline，或设置 CLINE_API_KEY 以使用 Cline。",
  "error.provider.kimiArchivePath": "Kimi 压缩包中包含异常的路径。",
  "error.provider.kimiChecksum": "Kimi 运行时校验和不匹配。",
  "error.provider.kimiLicenseChecksum": "Kimi 许可证校验和不匹配。",
  "error.provider.kimiMissing": "Kimi 尚未下载。请在 OpenBot 中下载后继续。",
  "error.provider.kimiOutdated": "Kimi CLI {version} 版本过低。OpenBot 需要 1.52.0 或更高版本。",
  "error.provider.kimiNotStarted": "Kimi 无法启动。请在终端中运行 `kimi --version`。",
  "error.provider.kimiVersionUnreadable": "无法读取 Kimi CLI 版本。",
  "error.provider.kimiSignIn": "请使用 Kimi Code 登录以使用 Kimi。",
  "error.provider.devinSignIn": "请使用 Devin 登录以使用 Devin。",
  "error.provider.copilotSignIn": "请使用 GitHub 登录，或设置 COPILOT_GITHUB_TOKEN 以使用 GitHub Copilot。",
  "error.provider.mistralSignIn": "请使用 Mistral 登录，或设置 MISTRAL_API_KEY 以使用 Mistral。",
  "error.provider.hermesMissing": "未安装 Hermes Agent。请安装后重试。",
  "error.provider.hermesNotStarted": "无法启动 Hermes Agent。请在终端中运行 `hermes --version`。",
  "error.provider.hermesVersionUnreadable": "无法读取 Hermes Agent 的版本。",
  "error.provider.hermesSignIn": "要使用 Hermes，请使用 Nous Portal 登录，或在终端中运行 `hermes setup`。",
  "error.provider.hermesTurnFailed":
    "Hermes 未能完成本轮。如果它的回复说明了原因，请按回复操作。如果没有，此智能体的某个 MCP 服务器可能不可用：请在 市场、应用 中检查，然后重新发送消息。",
  "error.provider.hermesProviderFailed":
    "模型服务商返回了错误，因此 Hermes 未能完成本轮。请按下方服务商的消息操作，或为此智能体改用其他模型，然后重新发送消息。\n{detail}",
  "error.provider.hermesRefused":
    "Hermes 在开始前拒绝了这条消息。请重新发送。如果 Hermes 拒绝每条消息，请在运行此智能体的计算机上重新启动 OpenBot。",
  "error.provider.hermesConnectionLost":
    "Hermes 在处理这条消息时连接断开，因此不知道工作是否已完成。重新发送消息前，请先检查智能体做了什么。",
  "error.provider.hermesModelSwitchFailed":
    "Hermes 无法切换到该模型。请检查消息中的模型名称和提供商名称，或在模型选择器中为此智能体选择一个模型。",
  "error.provider.copilotThinkingRejected":
    "GitHub Copilot 无法使用此模型：模型不接受其思考设置。请为此 Agent 选择其他模型，然后重新发送消息。",
  "error.provider.copilotAnswerIncomplete": "模型在完成回答前停止了。请重新发送消息，或为此 Agent 选择其他模型。",
  "error.provider.usageLimitReached": "该账户已达到使用上限。",
  "error.provider.claudeContextFull":
    "此聊天对 Claude 来说已经太长。OpenBot 已带着聊天记录开启新的 Claude Code 会话，请重试。",
  "error.provider.codexContextFull":
    "此聊天对 {provider} 来说已经太长。OpenBot 已使用最近的聊天记录启动新的 {provider} 会话。请重新发送你的消息。如果此提示再次出现，请打开智能体设置并开始新聊天。",
  "error.provider.codexContextRestarted":
    "此聊天对 {provider} 来说已经太长。OpenBot 已使用最近的聊天记录启动新的 {provider} 会话，并重新发送了你的消息。",
  "error.provider.claudeApiKeyNoCredit":
    "该 Anthropic API 密钥没有 API 额度。Claude 套餐不支付使用 API 密钥的请求。请在 Anthropic Console 中充值，或在设置中登录 Claude，并在智能体的模型菜单中选择 Claude 账号。",
  "error.provider.claudeAccountNoCredit":
    "你的 Claude 账户额度余额不足。部分请求（例如快速模式）即使在 Claude 套餐仍有用量时也会使用用量额度。请在你的 Claude 账户中添加用量额度，或在智能体的模型菜单中选择其他模型。",
  "error.provider.claudeExternalApiKeyRefused":
    "Claude Code 正在使用一个无效的 Anthropic API 密钥，而不是你的 Claude 套餐。请从 Claude Code 设置或环境变量中移除该密钥，然后重启 OpenBot。",
  "error.provider.claudeCustomEndpointBilling":
    "Claude Code 将请求发送到 {host}，而不是 Anthropic：Claude Code 设置或环境变量中指定了这个 API 地址。{host} 因账户余额拒绝了请求，不是你的 Claude 套餐的问题。请为你的 {host} 账户充值，或在智能体的模型菜单中选择其他模型。\n{detail}",
  "error.provider.claudeServiceBlocked":
    "Claude 服务拦截了这个请求。这通常是 Claude 方面的短暂问题，不是你的账号问题。请过几分钟再发送一次消息。",
  "error.provider.foreignReasoning":
    "{provider} 不接受该对话中之前的推理内容，因为它是由另一个账户或 API 密钥收到的。OpenBot 已带着对话历史开启了新的 {provider} 会话。请重试。",
  "error.provider.blankHistoryText":
    "已保存的历史记录中有一条空消息，因此模型未接受此聊天。OpenBot 已带着聊天记录开启新的 {provider} 会话，请重试。",
  "error.provider.codexHistoryItemMissing":
    "Codex 保存的历史记录中缺少一项内容，因此无法继续此聊天。OpenBot 已带着聊天记录开启新的 Codex 会话，请重试。",
  "error.provider.codexRequestRefused":
    "{provider} 拒绝了此聊天的请求，但没有给出原因。在包含大量图片的长聊天中可能出现这种情况。OpenBot 已使用聊天记录开始新的 {provider} 会话。请重试。",
  "error.provider.codexSafetyBlocked":
    "{provider} 因其安全规则拦截了此消息：{reason} 智能体现在看不到此消息，因此它不会阻止你后续的消息。请换一种说法重新发送你的请求。",
  "error.provider.codexSafetyBlockedKept":
    "{provider} 因其安全规则拦截了此消息：{reason} 如果 {provider} 也拦截你后续的消息，请开始新对话。",
  "error.provider.claudeSafetyBlocked":
    "{provider} 因其安全规则拦截了此消息。智能体现在看不到此消息，因此它不会阻止你后续的消息。请换一种说法重新发送你的请求。",
  "error.provider.claudeSafetyBlockedKept":
    "{provider} 因其安全规则拦截了此消息。如果 {provider} 也拦截你后续的消息，请开始新对话。",
  "error.provider.codexAudioRefused":
    "此模型无法收听音频，因此未接受此聊天中的声音。OpenBot 已使用聊天记录开始新的 Codex 会话。要继续，请重新发送你的请求，并让智能体在不使用声音的情况下工作。要检查声音，请在智能体的模型菜单中选择一个可以收听音频的模型。",
  "error.provider.codexAudioUnreadable":
    "模型无法读取此聊天中的声音。OpenBot 已使用聊天记录开始新的 Codex 会话。请重试。如果你发送了音频文件，请换一个文件。",
  "error.provider.codexAccountSettingsUnreadable":
    "Codex 无法加载你的 ChatGPT 账户设置，因此助手已停止。请重试。如果它再次停止，请在“服务器设置 → 服务商”中为 ChatGPT 选择“重新连接”。",
  "error.provider.imageTooSmall":
    "图片太小，模型未接受此聊天中的一张图片。OpenBot 已使用聊天记录开始新的 {provider} 会话。请重试。",
  "error.provider.imageTooLarge":
    "图片太大，模型未接受此聊天中的一张图片。OpenBot 已使用聊天记录开始新的 {provider} 会话。请重试。",
  "error.provider.imageCountLimit":
    "此聊天中的图片太多，模型未接受此聊天。OpenBot 已使用聊天记录开始新的 {provider} 会话。请重试。",
  "error.provider.imageCountLimitRepeated":
    "此聊天中的图片太多，模型再次未接受此聊天。一个任务打开的图片超过此模型接受的数量，因此新会话也无法解决。请选择“新对话”，并让智能体在每一步打开更少的图片，或者选择一个可以接受更多图片的模型。",
  "error.provider.imageUnreadable":
    "模型无法读取此聊天中的一张图片。OpenBot 已使用聊天记录开始新的 {provider} 会话。请重试。如果你发送了图片，请换一张图片。",
  "error.provider.requestTooLarge":
    "此聊天太大，无法发送给模型。这通常是聊天中的图片导致的。OpenBot 已使用聊天记录开始新的 {provider} 会话。请重试。",
  "error.provider.opencodeSessionRejected":
    "OpenCode 拒绝了该请求，但没有说明原因。长对话中或更换模型后可能出现这种情况。OpenBot 已带着对话历史开启了新的 OpenCode 会话。请重试。如果错误仍然出现，请选择其他模型或降低强度。",
  "error.provider.opencodeInputRefused":
    "模型拒绝了这个聊天的内容，但没有给出原因。聊天中的文件（例如 PDF 或图片）可能导致这种情况。OpenBot 已带着聊天记录开启新的 OpenCode 会话。请去掉该文件后重新发送消息，或换一个模型。",
  "error.provider.opencodeCompactionFailed":
    "模型无法总结这段长对话，因此无法在上下文窗口中腾出空间。OpenBot 已带着聊天记录开启新的 OpenCode 会话，请重试。如果仍然报错，请选择更强的模型。",
  "error.provider.museMcpStartupFault":
    "Muse 无法启动某个 MCP 服务器，并在此会话中屏蔽了 MCP。OpenBot 已带着对话历史开启了新的 Muse 会话。请重试。如果错误仍然出现，请为该助手关闭 Computer Use 或出错的 MCP 服务器。",
  "error.provider.claudeSessionMissing":
    "Claude Code 找不到此聊天已保存的会话。OpenBot 已带着聊天记录开启新的 Claude Code 会话，请重试。",
  "error.provider.claudeMcpHistoryRefused":
    "模型无法读取此聊天中较早的一次工具调用。OpenBot 已带着聊天记录开启新的 Claude Code 会话，请重试。如果错误仍然出现，请选择其他模型。",
  "error.provider.opencodeSessionMissing":
    "OpenCode 找不到此聊天已保存的会话。OpenBot 已带着聊天记录开启新的 OpenCode 会话，请重试。",
  "error.provider.sessionTurnLimit":
    "模型服务在一个会话中只允许固定的轮数，此聊天已达到上限。OpenBot 已带着聊天记录开启新的 {provider} 会话，请重试。",
  "error.provider.grokSignIn": "请运行 `grok login` 或设置 XAI_API_KEY 以使用 Grok。",
  "error.provider.acpSignInNoStart": "服务商没有启动，所以无法开始登录。请重试，或重新启动 OpenBot。",
  "error.provider.acpSignInTimedOut": "登录等待超时。",
  "error.provider.acpSignInStopped": "登录在完成前已中止。",
  "error.provider.geminiNoBrowserUseCode":
    "这台电脑没有可用于 Google 登录的浏览器。请选择“用验证码登录”，在任意设备上打开链接，然后粘贴验证码。",
  "error.provider.geminiOtherDeviceUseCode":
    "Gemini 只能在运行它的电脑上显示登录页面。请选择“用验证码登录”，在任意设备上打开链接，然后粘贴验证码。",
  "error.provider.geminiOtherDeviceAccount":
    "Gemini 只能在运行它的电脑上显示登录页面。请选择“用验证码添加账号”，在任意设备上打开链接，然后粘贴验证码。",
  "error.provider.geminiBrowserUnavailable":
    "Gemini 无法打开登录页面。请安装浏览器和 xdg-utils，然后在这台主机的桌面会话中连接。没有桌面的服务器无法完成此登录。",
  "error.provider.geminiBrowserOpenFailed": "Gemini 无法在浏览器中打开登录页面。请检查默认浏览器，然后重新连接。",
  "error.provider.acpSignInFailed": "登录没有完成。",
  "error.provider.acpSignInFailedReason": "登录没有完成：{reason}",
  "error.provider.acpSignInNetwork":
    "登录时无法连接到提供方的服务器。请检查运行 OpenBot 的电脑的网络连接和 DNS 设置，然后重试。",
  "error.provider.acpSignOutFailed": "退出登录未完成。",
  "error.provider.acpSignOutFailedReason": "退出登录未完成：{reason}",
  "error.provider.acpSignInMethodMissing": "该服务商在这台电脑上不提供此登录方式。请更新服务商，然后重试。",
  "error.provider.httpsSignInLinkOnly": "浏览器中只能打开 HTTPS 登录链接。",
  "error.provider.geminiKeyRefused": "Gemini 拒绝了已保存的 API 密钥。请在“设置”中替换或移除该密钥，然后重新连接。",
  "error.provider.geminiKeyRateLimited":
    "由于已保存的 Gemini API 密钥触发速率限制或用尽配额，Gemini 拒绝了该请求。该密钥正在代替你的 Google 套餐使用。请等待几分钟或改用其他模型后重试。如需使用 Google 套餐，请在设置中移除该密钥。\n{detail}",
  "error.provider.geminiKeyQuotaZero":
    "已保存的 Gemini API 密钥没有此模型的配额。该密钥正在代替你的 Google 套餐使用。请改用其他模型，或在设置中移除该密钥以使用 Google 套餐。\n{detail}",
  "error.provider.geminiAccountSettingsUnreadable":
    "Gemini 无法打开此账号的设置文件，因此无法登录。请移除此账号，然后重新添加。",
  "error.provider.geminiSettingsUnreadable":
    "Gemini 无法打开此电脑上的设置文件，因此无法登录。请退出其他使用 Gemini 的应用，然后退出并重新打开 OpenBot。",
  "error.provider.geminiVerificationRequired":
    "Gemini 回答前，Google 需要验证你的账号。在浏览器中验证你的 Google 账号，然后重新发送消息。",
  "error.provider.keyProviderRefused": "{provider} 拒绝了已保存的 API 密钥。请在设置中更换或移除该密钥，然后重试。",
  "error.provider.keyProviderNoBalance": "已保存 API 密钥的 {provider} 账户没有余额。请为账户充值，然后重试。",
  "error.provider.keyProviderLowCredit":
    "已保存 API 密钥的 {provider} 账户余额不足以支付该模型的回复。请为账户充值，或选择其他模型，然后重试。",
  "error.provider.modelServiceRefused": "模型服务拒绝了该请求。请选择其他模型，或在该服务中检查你对此模型的访问权限。",
  "error.provider.modelServiceRefusedReason":
    "模型服务拒绝了该请求：{reason}。请选择其他模型，或在该服务中检查你对此模型的访问权限。",
  "error.provider.messageTooLarge": "OpenBot 停止了 {provider}，因为它发送了超过 {limit} MB 的消息。",
  "error.provider.customAgentIdInvalid": "助手 ID 必须由小写字母、数字或 `-` 组成，且不能是内置服务商的 ID。",
  "error.provider.customAgentEnvInvalid":
    "变量名必须由字母、数字或 `_` 组成，且不能以数字开头。每个名称只能使用一次，最多 16 个名称。",
  "error.provider.customAgentUsagePromptInvalid": "用量命令必须是单行，最多 256 个字符。",
  "error.provider.customAgentCommandInvalid": "命令必须是完整路径、以 ~/ 开头的路径，或不含空格的命令名称。",
  "error.provider.customAgentArgsInvalid": "参数不能包含换行。最多使用 32 个参数。",
  "error.provider.customAgentWindowsScript": ".cmd 或 .bat 命令的参数只能包含字母、数字和 - _ . , : = @ + / \\。",
  "error.provider.customAgentNotFound": "OpenBot 找不到 {command}。请输入该命令的完整路径。",
  "error.provider.customAgentCheckTimedOut": "该助手在 20 秒内没有响应。",
  "error.provider.customAgentCheckStopped": "该助手在响应之前就停止了。",
  "error.provider.customAgentProtocolVersion": "该助手使用 ACP 版本 {version}。OpenBot 使用版本 1。",
  "error.provider.customAgentCheckFailed": "该助手没有以 ACP 助手的方式响应。",
  "error.provider.customAgentRemoveBusy": "请等当前轮次和队列完成后，再移除此自定义助手。",
  "error.provider.customAgentNone": "没有已保存的自定义助手。",
  "error.provider.customAgentMissing": "该自定义助手目前未保存。请选择其他模型。",
  "error.provider.customAgentSignIn": "请使用该助手自己的命令登录，然后重试。",
  "error.provider.customAgentsReadOnly":
    "已保存的自定义助手由更新版本的 OpenBot 写入，或者文件无法读取。请更新 OpenBot 以更改它们。",
  "error.provider.customAgentNoSecureStorage": "这台电脑没有安全存储，因此无法保存环境变量的值。请移除它们后重试。",
  "error.provider.customAgentNotSaved": "该自定义助手尚未保存。请刷新列表后重试。",
  "error.provider.customAgentWorkspaceOnly": "{reason}。“仅工作区”阻止了此操作。请尝试“完全访问”。",
  "error.provider.customAgentModelsNotListed": "{agent} 未列出其模型。{reason}",
  "error.provider.customAgentTooMany": "最多可以保存 {count} 个自定义助手。",
  "error.provider.customAgentEnvValueMissing": "输入 {name} 的值。",
  "error.provider.off": "OpenBot 中已关闭 {provider}。请先在提供商设置中开启。",
  "error.provider.inUse": "有助手正在使用 {provider}。请先更改它的模型，再关闭此服务商。",
  "error.provider.useBusy": "请等服务商检查或登录完成后重试。",
  "error.provider.useSettingsReadOnly": "无法读取已保存的服务商设置。请先更新 OpenBot，再更改它们。",
  "error.provider.useChangeFailed": "OpenBot 无法更改提供商设置。",
  "error.provider.accountsUnsupported": "{provider} 只能保存一个账户。",
  "error.provider.accountPoolUnsupported": "{provider} 不能在多个账号之间分配智能体。请为每个智能体选择账号。",
  "error.provider.accountNeedsConnection": "添加其他账户之前，请先连接 {provider}。",
  "error.provider.usageResetUnsupported": "{provider} 无法重置使用上限。",
  "error.provider.signOutUnsupported": "OpenBot 无法断开 {provider} 的登录。",
  "error.provider.usageResetNotConnected": "重置用量之前，请先重新登录此 {provider} 账户。",
  "error.provider.accountLimit": "{provider} 最多可以保存 {limit} 个账户。",
  "error.provider.accountNotFound": "这台电脑上没有此 {provider} 账户。请刷新后重试。",
  "error.provider.accountAlreadyAdded": "此 {provider} 账户已连接。",
  "error.provider.accountAlreadyAddedFromBrowser":
    "Google 使用了已连接的 {provider} 账户登录。Google 会使用你在网页浏览器中登录的账户。要添加其他账户，请选择“用验证码添加账号”，然后在 Google 页面上选择账户。",
  "error.provider.accountDefault": "无法移除第一个 {provider} 账户。",
  "error.provider.accountUsesKey":
    "此 {provider} 账号使用已保存的 API 密钥，没有登录。请在服务器设置 → 服务商中更改密钥。",
  "error.provider.accountNeedsKey":
    "新的 {provider} 账号需要 API 密钥。请更新这台设备上的 OpenBot，然后重新添加该账号。",
  "error.provider.accountKeyRefused": "{provider} 未接受该 API 密钥。请检查密钥后重试。",
  "error.provider.accountKeyUnreachable": "OpenBot 无法连接 {provider} 来检查 API 密钥。请检查网络连接后重试。",
  "error.provider.accountKeySignedOut": "{provider} 不再接受该账号的 API 密钥。请为该账号提供新密钥。",
  "error.provider.accountInUse": "使用此账户的助手正在工作。请在该助手停止后重试。",
  "error.provider.accountsReadOnly": "无法读取已保存的服务商账户。请先更新 OpenBot，再更改它们。",
  "error.provider.accountSignedOut": "此 {provider} 账户已登出。请重新登录。",
  "error.provider.sessionSettingUnavailable": "当前服务商会话中无法使用此设置。",
  "error.provider.sessionSettingInvalid": "此设置不能使用这个值。",
  "error.provider.sessionSettingsBusy": "请等当前轮次结束后，再更改会话设置。",
  "error.provider.sessionSettingsTimedOut": "助手会话未及时响应。请重试。",
  "error.provider.piOutdated": "Pi {version} 太旧。请安装 Pi 1.1.0 或更新的版本，以支持原生 RPC 和 MCP。",
  "error.provider.nativeMissing": "尚未安装 {provider} CLI。请在“设置”中下载。",
  "error.provider.nativeNotStarted":
    "OpenBot 找到了你安装的 {provider}，但它没有启动。请更新或重新安装 {provider}，然后重试。",
  "error.provider.nativeManagedNotStarted":
    "{provider} 未能在运行该服务器的那台电脑上启动。请在那台电脑上重新启动 OpenBot。如果仍然无法启动，请选择 帮助 > 反馈问题。",
  "error.provider.nativeVersionUnreadable": "无法读取 {provider} CLI 的版本。",
  "error.provider.piSessionBusy": "请等当前的 Pi 轮次结束。",
  "error.provider.acpSessionBusy": "{provider} 仍在结束已停止的对话。请稍后再试。",
  "error.provider.acpSettingsConflict": "OpenBot 应用设置时，{provider} 更改了此对话。请重试。",
  "error.provider.acpSessionStale": "{provider} 无法加载此对话的最新版本。请重新发送你的消息。",
  "error.provider.acpModelNotOffered": "{provider} 目前不提供 {model}。请为此智能体选择其他模型，然后重试。",
  "error.provider.piStopped": "Pi 没有运行。请连接 Pi 后重试。",
  "error.provider.piStartTimeout": "{provider} 启动时间过长。请重新启动 {provider} 后重试。",
  "error.provider.piSessionMissing": "这台电脑上没有 Pi 会话文件。",
  "error.provider.piResumeCancelled": "Pi 取消了会话恢复。请重试。",
  "error.provider.piSessionIdentity": "Pi 返回了另一个会话。已保存的会话没有被替换。",
  "error.provider.piExtensionFailed": "Pi 无法加载某个扩展，因此已停止。请移除或更新该扩展，然后重试。{detail}",
  "error.provider.piThreadStopped": "Pi 在完成本轮之前意外停止。发送一条消息以继续。",
  "error.provider.piModelInvalid": "请选择包含提供商信息的 Pi 模型。",
  "error.provider.piToolInvalid": "该工具返回了无效的结果。",
  "error.provider.piSignIn": "请在主机电脑上的 Pi 中使用 /login。登录完成后关闭 Pi。",
  "error.provider.museBusy": "Muse 会话正忙，请稍候。",
  "error.provider.museStopped": "Muse 客户端没有运行。",
  "error.provider.museUnexpectedProvider": "Muse 返回了意外的模型服务商。",
  "error.provider.museNoActiveTurn": "Muse 没有可引导的当前轮次。",
  "error.provider.museInvalidProtocol": "Muse 的协议响应无效。",
  "error.provider.museNotStarted": "Muse 没有启动。",
  "error.provider.museNativeWindows": "Muse 在 Windows 上需要原生可执行文件。",
  "error.provider.museStartTimeout": "Muse 初始化等待超时。",
  "error.provider.museStartStopped": "Muse 在初始化期间停止了。",
  "error.provider.museProtocolVersion": "Muse 协议版本不受支持。",
  "error.provider.museHistoryRequired": "Muse 需要保留会话历史。",
  "error.provider.museRequestUnsupported": "Muse 服务器请求不受支持。",
  "error.provider.museConnectionFailed": "Muse 连接失败。请恢复该对话，以找回它已保存的历史。",
  "error.provider.museChatStopped": "Muse 在这次回复中停止了。请重新发送你的消息。",
  "error.provider.museUnknownSession": "找不到这个 Muse 会话。",
  "error.provider.museInvalidToolResult": "OpenBot 工具结果无效。",
  "error.provider.museMcpRequired": "Muse 需要支持会话级别的 MCP 服务器。",
  "error.provider.museSessionMismatch": "Muse 返回的会话与请求不一致。",
  "error.provider.museCompactRejected": "Muse 不接受压缩。",
  "error.provider.museTurnMismatch": "Muse 返回了另一轮。",
  "error.provider.museHistoryMismatch": "Muse 历史跨越了不同的会话。",
  "error.provider.museRecoveryFailed": "Muse 没能找回缺失的事件。",
  "error.provider.museHistoryStalled": "Muse 历史游标没有前进。",
  "error.provider.museApprovalUnavailable": "Muse 没有提供这个批准响应。",
  "error.provider.museHistoryOwner": "该 Muse 历史属于另一个会话。",
  "error.provider.museHistoryMissing": "Muse 没有返回会话历史。",
  "error.provider.museEmptyInput": "Muse 需要文字或图片。",
  "error.provider.museMethodUnsupported": "Muse 不支持 {method} 方法。",
  "error.provider.museTurnFailed": "Muse 这一轮失败了。",
  "error.provider.museModelUnavailable":
    "Muse 无法使用此模型。Muse 可能在此智能体运行的国家或地区不可用，或者此账号无权访问该模型。请选择其他模型，然后重试。\n{detail}",
  "error.provider.museSavedKeyFailed":
    "Muse 无法完成此请求。Muse 使用已保存的 Meta API 密钥，而不是你的登录。请更换该密钥，或在设置中移除它以使用你的登录。\n{detail}",
  "error.provider.museProfileUnsupported":
    "Muse 无法在没有外部工具访问权限的情况下生成资料。请用其他服务商生成资料，然后为该助手选择 Muse。",
  "error.provider.museAuthUnverified": "Muse 的认证未通过验证。请在主机电脑上连接，或设置 Meta API 密钥。",
  "error.provider.museSignIn": "请在主机电脑上登录 Muse 后继续。",
  "error.provider.inceptionSignIn": "请添加 Inception API 密钥后继续。",
  "error.provider.deepseekSignIn": "请添加 DeepSeek API 密钥以继续。",
  "error.provider.openrouterKeyLimit":
    "此请求超出了已保存的 OpenRouter API 密钥的消费限额。请在 OpenRouter 的 Keys 页面查看限额。",
  "error.provider.openrouterInFlightBudget": "正在处理的请求已达到 OpenRouter 的临时消费限额。请稍后重试。",
  "error.provider.openrouterCreditLimit":
    "OpenRouter 拒绝了此请求。请在 OpenRouter 的 Keys 页面查看 API 密钥限额，在 Credits 页面查看余额。你也可以尝试费用更低的模型。",
  "error.provider.openrouterSignIn": "请添加 OpenRouter API 密钥以继续。",
  "error.provider.terminalLoginFailed": "无法打开登录终端。请在此主机上打开提供商的 CLI 并在那里登录，然后刷新提供商。",
  "error.provider.nativeArchiveInvalid": "该服务商的下载内容不包含有效的安装包。",
  "error.provider.nativeChecksum": "该服务商的安装未通过完整性检查。",
  "error.provider.registryUnavailable": "ACP 注册表不可用。请重试。",
  "error.provider.registryInvalid": "ACP 注册表返回了无效的数据。",
  "error.provider.registryMissing": "ACP 注册表中没有这个助手。",
  "error.provider.registryBusy": "此智能体正在安装中。",
  "error.provider.registryCancelled": "智能体安装已取消。",
  "error.provider.registryPrerequisite": "安装此助手之前，请先在主机上安装 {tool}。",
  "error.provider.registryBindingChanged": "安装期间该自定义助手发生了变化。请重试。",
  "error.provider.registryInstallFailed": "助手安装失败。之前的安装没有变化。",
  "error.provider.hermesInstallFailed": "Hermes Agent 未能安装。请重试，或使用安装指南。",
  "error.provider.hermesNeedsGitCurl": "Hermes Agent 需要 git 和 curl。请先安装它们，然后重试。",
  "error.provider.registryRemoveBusy": "请等助手安装和正在进行的 ACP 工作完成后，再移除它。",
} as const satisfies PartialTranslation<typeof source>;

import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/provider";

export const messages = {
  "error.provider.mcpConfig":
    "OpenBot 无法在 Codex 配置中注册 MCP 服务器。请确认 Codex 的 config.toml 有效且可写，然后重启 OpenBot。",
  "error.provider.computerUseConfig":
    "OpenBot 无法在 Codex 配置中注册 Computer Use。请确认 Codex 的 config.toml 有效且可写，然后重启 OpenBot。你可以在助手设置中关闭 Computer Use 以便继续。",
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
    "已保存的端点由更新版本的 OpenBot 写入，或文件无法读取。请更新 OpenBot 后再修改。",
  "error.provider.endpointNoSecureStorage":
    "该电脑没有安全存储，无法保存 API 密钥或请求头。请移除它们，或改用无需凭据的端点。",
  "error.provider.endpointDuplicate": "已存在使用该服务商 ID 的端点。请先移除它，或改用其他 ID。",
  "error.provider.endpointNotSaved": "该端点未保存，请刷新列表后重试。",
  "error.provider.endpointKeyForNewAddress":
    "地址的主机或端口已变更。请重新填写 API 密钥与请求头，以免把已保存的凭据发送到新地址。",
  "error.provider.endpointSecretUnreadable": "该电脑无法读取已保存的 API 密钥与请求头。请重新填写，以免丢失。",
  "error.provider.discoveryTimeout": "{host} 未及时响应。",
  "error.provider.discoveryUnreachable": "OpenBot 无法连接 {host}。",
  "error.provider.discoveryRedirect": "{host} 返回了重定向。请填写服务器的最终地址。",
  "error.provider.discoveryRefused": "{host} 拒绝了该请求。请检查 API 密钥与请求头。",
  "error.provider.discoveryHttp": "{host} 返回了 HTTP {status}。",
  "error.provider.discoveryTooLarge": "{host} 的模型列表过大。",
  "error.provider.discoveryInvalid": "{host} 未返回兼容 OpenAI 的模型列表。",
  "error.provider.detectionSettingsReadOnly":
    "检测设置由更新版本的 OpenBot 写入，或文件无法读取。请更新 OpenBot 后再修改。",
  "error.provider.detectionEntryInvalid": "地址必须是 http:// 或 https:// 开头且不含密码的 URL，文件夹必须是绝对路径。",
  "error.provider.detectionEntriesTooMany": "地址或文件夹数量过多。",
  "error.provider.credentialFileUnreadable": "服务商凭据文件无法读取。",
  "error.provider.credentialFileTooLarge": "服务商凭据文件过大。",
  "error.provider.environmentNameInvalid": "{name} 不是有效的变量名。请使用字母、数字和 _，且不要以数字开头。",
  "error.provider.environmentNameReserved": "OpenBot 会为此提供方设置 {name}。请移除此变量。",
  "error.provider.environmentNameDuplicate": "{name} 在列表中出现了多次。",
  "error.provider.environmentValueTooLong": "{name} 的值太长。",
  "error.provider.environmentTooMany": "一个提供方最多可以有 {limit} 个变量。",
  "error.provider.environmentSecretsTooLarge": "敏感值加起来太长。请保存更短或更少的值。",
  "error.provider.archiveSpecialFile": "运行时压缩包中包含链接或特殊文件。",
  "error.provider.archiveUnsafePath": "运行时压缩包中包含不安全的路径。",
  "error.provider.runtimeSpecialFile": "运行时中包含链接或特殊文件。",
  "error.provider.codexArchivePath": "Codex 压缩包中包含异常的路径。",
  "error.provider.codexVersionUnexpected": "Codex 运行时版本异常。",
  "error.provider.claudeArchivePath": "Claude 压缩包中包含异常的路径。",
  "error.provider.claudePackageMismatch": "Claude 包与运行时目录不匹配。",
  "error.provider.claudeChecksum": "Claude 运行时校验和不匹配。",
  "error.provider.claudeLicenseChecksum": "Claude 许可证校验和不匹配。",
  "error.provider.opencodeArchivePath": "OpenCode 压缩包中包含异常的路径。",
  "error.provider.opencodePackageMismatch": "OpenCode 包与运行时目录不匹配。",
  "error.provider.opencodeChecksum": "OpenCode 运行时校验和不匹配。",
  "error.provider.opencodeLicenseChecksum": "OpenCode 许可证校验和不匹配。",
  "error.provider.grokChecksum": "Grok 运行时校验和不匹配。",
  "error.provider.grokLicenseChecksum": "Grok 许可证校验和不匹配。",
  "error.provider.grokNoticesChecksum": "Grok 声明文件校验和不匹配。",
  "error.provider.bunArchivePath": "Bun 压缩包中包含异常的路径。",
  "error.provider.bunPackageMismatch": "Bun 包与运行时目录不匹配。",
  "error.provider.bunChecksum": "Bun 运行时校验和不匹配。",
  "error.provider.bunLicenseChecksum": "Bun 许可证校验和不匹配。",
  "error.provider.bunxDamaged": "Bun 包管理器启动器缺失或已损坏。",
  "error.provider.releaseSourcesUnreachable": "OpenBot 无法连接服务商的发布源。请检查网络连接后重试。",
  "error.provider.runtimesUnsupported": "该平台不支持服务商运行时。",
  "error.provider.closing": "OpenBot 正在关闭。",
  "error.provider.removeWhileOn": "请先关闭服务商，再移除其下载。",
  "error.provider.removeWhileDownloading": "请等待下载完成，然后再移除。",
  "error.provider.removeIncomplete": "有程序正在使用此 CLI 的文件。请关闭该程序，然后重试。",
  "error.provider.removeDownloadsFailed": "无法移除 {providers} 的 CLI 下载。",
  "error.provider.cliOverride": "请在 OpenBot 中更新之前，先移除显式指定的 CLI 路径。",
  "error.provider.runtimeUpdateIncomplete": "运行时更新未完成。",
  "error.provider.downloadHttp": "运行时下载失败，HTTP {status}。",
  "error.provider.downloadNoData": "运行时下载未返回任何数据。",
  "error.provider.downloadStalled": "由于一分钟内没有收到数据，下载已停止。请检查网络连接，然后重试。",
  "error.provider.downloadUnreachable": "OpenBot 无法下载运行时文件。请检查网络连接，然后重试。",
  "error.provider.downloadSize": "运行时下载的大小异常。",
  "error.provider.downloadIntegrity": "运行时下载未通过完整性校验。",
  "error.provider.runtimeReplacing": "另一个实例正在替换该运行时，无法安装。",
  "error.provider.runtimeFilesInUse": "有其他程序正在占用该运行时的文件，无法安装。请关闭它后重试。",
  "error.provider.runtimeInstallFailed":
    "下载已完成，但 OpenBot 无法安装这些文件。杀毒软件或其他程序可能阻止了它们。请重试。",
  "error.provider.runtimeSetupFailed": "OpenBot 无法完成设置。请重试。",
  "error.provider.metadataHttp": "运行时元数据下载失败，HTTP {status}。",
  "error.provider.metadataIntegrity": "运行时元数据未通过完整性校验。",
  "error.provider.diskSpace": "磁盘可用空间不足，无法安装该服务商。",
  "error.provider.unexpectedVersion": "服务商运行时返回了异常的版本。",
  "error.provider.metadataNoData": "运行时元数据下载未返回任何数据。",
  "error.provider.metadataTooLarge": "运行时元数据过大。",
  "error.provider.requestFailed": "OpenBot 无法下载 {url}。{reason}",
  "error.provider.installRecordMismatch": "运行时安装记录不匹配。",
  "error.provider.runtimeChecksum": "服务商运行时校验和不匹配。",
  "error.provider.codexReleaseShape": "Codex 发布包的结构异常。",
  "error.provider.codexReleaseNoDownload": "Codex 发布包中没有适用于该电脑的可验证下载。",
  "error.provider.claudeReleaseShape": "Claude 发布包的结构异常。",
  "error.provider.grokReleaseVersion": "Grok 发布包的版本异常。",
  "error.provider.blockedListShape": "被屏蔽版本列表的结构异常。",
  "error.provider.releaseNoDownload": "{name} 发布包中没有可验证的下载。",
  "error.provider.releaseSizeUnknown": "发布包下载的大小未知。",
  "error.provider.releaseMetadataNotObject": "发布包元数据不是 JSON 对象。",
  "error.provider.releaseCheckHttp": "发布包检查失败，HTTP {status}。",
  "error.provider.releaseMetadataTooLarge": "发布包元数据过大。",
  "error.provider.idInvalid": "服务商 ID 只能包含小写字母、数字、`-` 或 `_`。",
  "error.provider.baseUrlInvalid": "基础 URL 不是有效的 URL。",
  "error.provider.baseUrlProtocol": "基础 URL 必须以 http:// 或 https:// 开头。",
  "error.provider.baseUrlCredentials": "基础 URL 中不能包含用户名或密码。请把凭据放在请求头里。",
  "error.provider.modelsRequired": "至少需要一个模型。",
  "error.provider.modelsTooMany": "模型数量过多。",
  "error.provider.modelIdCharacter": "某个模型 ID 含有不可用的字符。",
  "error.provider.modelIdDuplicate": "有两个模型的 ID 相同。",
  "error.provider.contextWindowInvalid": "模型的上下文窗口必须是 {min} 到 {max} 之间的整数个 token。",
  "error.provider.maxOutputInvalid": "模型的最大输出必须是 {min} 到 {max} 之间的整数个 token。",
  "error.provider.reasoningEffortsInvalid": "模型的推理强度无效。",
  "error.provider.inputsInvalid": "模型的输入类型无效。",
  "error.provider.headersTooMany": "请求头数量过多。",
  "error.provider.headerNameCharacter": "某个请求头名称含有 HTTP 不允许的字符。",
  "error.provider.headerNameTooLong": "某个请求头名称过长。",
  "error.provider.headerNameDuplicate": "有两个请求头的名称相同。",
  "error.provider.headerValueInvalid": "某个请求头的值为空或过长。",
  "error.provider.headerValueMissing": "请填写请求头 {name} 的值。",
  "error.provider.apiKeyTooLong": "API 密钥过长。",
  "error.provider.localOnly": "只能在运行助手的电脑上更改服务商。",
  "error.provider.keyRequired": "需要服务商密钥。",
  "error.provider.keyTooLong": "服务商密钥过长。",
  "error.provider.keyInvalidCharacters": "服务商密钥中包含空格或密钥不允许的字符。",
  "error.provider.noModel": "所选服务商没有可用模型。",
  "error.provider.noModelNamed": "{provider} 没有可用模型。",
  "error.provider.acpModelsNotLoaded": "{provider} 无法加载其模型。请重新发送消息。",
  "error.provider.acpNoModels": "ACP CLI 未公布任何 ACP 模型。OpenBot 不会猜测备用模型。",
  "error.provider.endpointRemoveBusy": "请等待当前对话与队列结束，再移除该端点。",
  "error.provider.codexOutdated": "Codex CLI {version} 版本过低。OpenBot 需要 0.156.0 或更高版本。",
  "error.provider.codexNotStarted": "找到了 Codex CLI，但无法启动。",
  "error.provider.codexNotStartedHint": "找到了 Codex CLI，但无法启动。请在新终端中运行 `codex --version`。",
  "error.provider.codexManagedNotStarted": "ChatGPT 已下载，但无法启动。请在 OpenBot 中重新下载。",
  "error.provider.codexMissing": "ChatGPT 尚未下载。请在 OpenBot 中下载后继续。",
  "error.provider.claudeOutdated": "Claude Code {version} 版本过低。OpenBot 需要 2.1.232 或更高版本。",
  "error.provider.claudeNotStarted": "找到了 Claude CLI，但无法启动。",
  "error.provider.claudeNotStartedHint": "找到了 Claude CLI，但无法启动。请在新终端中运行 `claude --version`。",
  "error.provider.claudeManagedNotStarted": "Claude 已下载，但无法启动。请在 OpenBot 中重新下载。",
  "error.provider.claudeMissing": "Claude 尚未下载。请在 OpenBot 中下载后继续。",
  "error.provider.grokOutdated": "Grok CLI {version} 版本过低。OpenBot 需要 1.0.5 或更高版本。",
  "error.provider.grokNotStarted": "找到了 Grok CLI，但无法启动。",
  "error.provider.grokNotStartedHint": "找到了 Grok CLI，但无法启动。请在新终端中运行 `grok --version`。",
  "error.provider.grokMissing": "Grok 尚未下载。请在 OpenBot 中下载后继续。",
  "error.provider.opencodeNotStarted": "OpenCode 无法启动。请在终端中运行 `opencode --version`。",
  "error.provider.opencodeMissing": "OpenCode 尚未下载。请在 OpenBot 中下载后继续。",
  "error.provider.codexVersionUnreadable": "无法读取 Codex CLI 版本。",
  "error.provider.claudeVersionUnreadable": "无法读取 Claude CLI 版本。",
  "error.provider.grokVersionUnreadable": "无法读取 Grok CLI 版本。",
  "error.provider.opencodeVersionUnreadable": "无法读取 OpenCode CLI 版本。",
  "error.provider.bunVersionUnreadable": "无法读取 Bun 运行时版本。",
  "error.provider.connectBeforeProfile": "生成资料前请先连接所选服务商。",
  "error.provider.cliNotReady": "{provider} CLI 尚未就绪或未登录。",
  "error.provider.cliTimedOut": "{provider} 未及时响应，电脑可能正忙。OpenBot 将重试。",
  "error.provider.cliTimedOutRefresh": "{provider} 未及时响应，电脑可能正忙。请刷新服务商以重试。",
  "error.provider.stoppedBeforeStart": "{provider} 在此消息开始前停止了。请重新发送此消息。",
  "error.provider.sessionStartTimedOut":
    "{provider} 未能及时打开新对话，因此此消息没有开始。请在运行 OpenBot 的电脑上打开服务商，选择 {provider}，点击重启，然后重试。",
  "error.provider.sessionResumeTimedOut":
    "{provider} 未能及时打开此对话，因此此消息没有开始。请在运行 OpenBot 的电脑上打开服务商，选择 {provider}，点击重启，然后重试。",
  "error.provider.acpSessionOpenTimedOut": "{provider} 未能及时打开此对话，因此此消息没有开始。请重新发送此消息。",
  "error.provider.serviceUnreachable": "{provider} 无法连接到其服务。请检查网络连接。OpenBot 将重试。",
  "error.provider.serviceUnreachableRefresh": "{provider} 无法连接到其服务。请检查网络连接，然后刷新服务商。",
  "error.provider.serviceUnreachableTryAgain": "{provider} 无法连接到其服务。请检查网络连接，然后重试。",
  "error.provider.acpStartTimedOut": "{provider} 未在 {seconds} 秒内完成启动，电脑可能正忙。",
  "error.provider.acpModelsTimedOut": "{provider} 未在 {seconds} 秒内列出模型，电脑可能正忙。",
  "error.provider.startStopped": "{provider} 连续多次启动失败，OpenBot 已停止尝试。请刷新服务商以重试。",
  "error.provider.startPaused":
    "{provider} 连续多次启动失败。OpenBot 会在下一条消息或自动化任务时再试。要立即重试，请刷新服务商。",
  "error.provider.tempDiskSpace": "{provider} 启动至少需要 1 GB 可用磁盘空间。请清理空间后刷新服务商。",
  "error.provider.noCodeSignIn": "{provider} 不支持用验证码登录。",
  "error.provider.codeLoginNoLink": "服务商没有显示登录链接，请重试。",
  "error.provider.hostSignInEnded": "{provider} 未完成登录，请重试。",
  "error.provider.codeLoginNotWaiting": "当前没有等待输入验证码的登录，请重新开始登录。",
  "error.provider.codeLoginBadCode": "请粘贴登录页显示的验证码。",
  "error.provider.codeLoginRefused": "服务商未接受该验证码，请重新开始登录。",
  "error.provider.codeLoginUnsupported": "该服务器不支持用粘贴验证码的方式登录。请在服务器电脑的浏览器中登录。",
  "error.provider.claudeLoginNotSaved":
    "Claude 无法在 Mac 上保存登录信息。请重启运行 OpenBot 的 Mac，然后重新连接 Claude。",
  "error.provider.cliBusyRetry": "{provider} CLI 正在处理对话，请等它结束后重试。",
  "error.provider.cliSigningIn": "{provider} CLI 正在登录，请完成或取消登录后再更新。",
  "error.provider.cliBusyUpdate": "{provider} CLI 正在处理对话，请等它结束后再更新。",
  "error.provider.cliSelectFailed": "OpenBot 无法选择已安装的托管 CLI。",
  "error.provider.noAuthenticatedAccount": "{provider} 未返回已验证的账号。",
  "error.provider.codexModelProvider":
    "此电脑上的 Codex 使用其他模型提供方，该提供方不使用 ChatGPT 登录或 OpenAI API 密钥。ChatGPT 智能体现在可以使用该提供方。要使用你的 ChatGPT 账号，请将 Codex 的模型提供方改回 OpenAI。",
  "error.provider.signInExpired": "你的 {provider} 登录已过期，请重新登录以继续。",
  "error.provider.cliActivateFailed": "OpenBot 无法激活托管的 CLI。",
  "error.provider.noMainlandChinaSignIn": "{provider} 没有中国大陆的登录方式。",
  "error.provider.cliNewVersionNotStarted": "新版本未能启动。",
  "error.provider.cliBusyReconnect": "{provider} CLI 正在处理对话，请等它结束后再重新连接。",
  "error.provider.cliBusySignOut": "{provider} CLI 正在处理一轮对话。请等待其完成，然后断开连接。",
  "error.provider.opencodeCredentialsRejected":
    "模型服务商拒绝了该 API 密钥。请在设置中修正 OpenCode 密钥，或用 `opencode auth login` 修正服务商密钥，然后重试或改用其他模型。\n{detail}",
  "error.provider.opencodeAuthRequired":
    "OpenCode 尚未登录模型服务商“{provider}”。请选择带“免费”标签的模型，或连接该服务商：在 OpenCode 设置中粘贴 OpenCode Go 密钥，或在终端中运行 `opencode auth login`。然后重试。",
  "error.provider.opencodeAuthRequiredUnknown":
    "OpenCode 尚未登录该模型的服务商。请选择带“免费”标签的模型，或连接该服务商：在 OpenCode 设置中粘贴 OpenCode Go 密钥，或在终端中运行 `opencode auth login`。然后重试。",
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
    "你的 OpenCode API 密钥已过期。请在 OpenCode Console 中创建新密钥，粘贴到 OpenCode 设置中，然后重试。",
  "error.provider.opencodeKeyRefused":
    "OpenCode Go 拒绝了你保存的 API 密钥。密钥可能已过期。请在 OpenCode Console 中创建新密钥，粘贴到 OpenCode 设置中，然后重试。",
  "error.provider.opencodeOwnGoKeyRefused":
    "OpenCode 没有使用你在 OpenBot 中保存的密钥，而是使用了 OpenCode 自己保存的另一个 OpenCode Go 密钥，OpenCode Go 拒绝了该密钥。要删除该密钥，请在运行该代理的电脑上的终端中运行 `opencode auth logout opencode-go`，然后选择该密钥。之后再试一次。",
  "error.provider.opencodeGoRequestRefused":
    "OpenCode Go 拒绝了该请求。新的 API 密钥无法解决此问题。你的 OpenCode Go 套餐可能未激活，或者 OpenCode Go 可能屏蔽了你的网络：某些服务会屏蔽 VPN、代理或某些国家/地区。请在 OpenCode Console 中确认套餐已激活，或关闭 VPN，然后重试。你也可以选择其他模型。",
  "error.provider.opencodeServiceFailure":
    "由于本地服务故障，OpenCode 无法完成本轮对话。请重试；若错误持续，请在设置中重新连接 OpenCode。",
  "error.provider.opencodeStorageFailure":
    "OpenCode 无法将本轮对话保存到自己的存储中，因此本轮已停止。请重新发送消息。如果经常发生，请减少同时工作的 OpenCode 智能体数量，并确认磁盘有可用空间。",
  "error.provider.opencodeEventTooLarge":
    "由于某个智能体打开了对 OpenCode 来说过大的文件，OpenCode 已停止。这使所有 OpenCode 智能体的工作同时停止。请重新发送消息，并告诉智能体不要打开大于约 7 MB 的文件。",
  "error.provider.opencodeStillStarting": "OpenCode 未能及时完成加载。OpenBot 会再试一次。",
  "error.provider.opencodeRateLimited":
    "由于触发速率限制，模型服务商拒绝了该请求。请等待几分钟或改用其他模型后重试。\n{detail}",
  "error.provider.opencodeBilling":
    "由于账号的账单问题，模型服务商拒绝了该请求。等待并不能解决。请为服务商账号添加支付方式或充值，或改用其他模型。\n{detail}",
  "error.provider.opencodeInvalidUpload":
    "OpenCode 的模型服务商报告上传请求无效。请改用其他模型继续；重新创建自动化任务前请先检查已保存的自动化任务。\n{detail}",
  "error.provider.opencodeUnreadableContent":
    "该模型无法读取该对话中的文件或图片。OpenBot 已使用聊天记录开始新的 OpenCode 会话。请去掉文件后重新发送消息，或选择能读取文件的模型。如果你将此模型添加到了自定义服务商，请在其设置的“接受”中取消勾选“图片”。",
  "error.provider.opencodeOutOfMemory":
    "模型服务器的内存不足以处理此聊天。请开始新的聊天，或以更小的上下文长度加载模型，并在 OpenBot 中该模型提供方的设置里填写相同的窗口。",
  "error.provider.opencodeContextTooSmall":
    "此聊天超出了模型的上下文窗口。请在 Ollama 或 LM Studio 中以更大的上下文长度加载模型，并在 OpenBot 中该模型提供方的设置里填写相同的窗口。或者选择更大的模型。",
  "error.provider.opencodeTokensPerMinuteTooSmall":
    "模型服务商的套餐每分钟只接受 {limit} 个 token。此消息需要 {requested} 个 token，因为它还包含智能体的指令和工具。等待或缩短消息都无法解决。请改用其他模型，或在服务商账号中选择更大的套餐。",
  "error.provider.opencodeFreeLimit":
    "OpenCode 免费模型已达到使用上限。所有免费模型共用这一上限。要继续，请在 OpenCode 设置中粘贴 OpenCode Go 密钥，或选择其他提供商的模型。",
  "error.provider.opencodeProviderFailed":
    "模型服务商一侧发生故障，不是你的网络问题。请稍后重试或改用其他模型。\n{detail}",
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
    "OpenCode 无法连接模型服务商。请检查运行 OpenBot 的电脑的网络连接后重试。\n{detail}",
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
    "OpenCode 无法打开它的数据库，因为较新的 OpenCode 版本已更改了数据库。请把 OpenCode 更新到版本 2 或更高，然后重试。",
  "error.provider.grokDefaultModelNotAllowed":
    "Grok 未能启动，因为其配置中的 allowed_models 设置不包含它的默认模型。请将默认模型添加到 allowed_models，或删除 allowed_models，然后重试。",
  "error.provider.opencodeNoAnswer": "OpenCode 模型结束本轮对话时没有给出回答。请重试或改用其他模型。",
  "error.provider.opencodeReasoningWithoutAnswer":
    "OpenCode 模型给出推理过程后结束本轮对话，但没有回答。请重试或改用其他模型。",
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
  "error.provider.lowMemoryStopped":
    "{provider} 在该服务器内存不足时停止了。请减少同时工作的智能体数量，然后重新发送消息。",
  "error.provider.lowMemoryStoppedHosted":
    "{provider} 在该服务器内存不足时停止了。请减少同时工作的智能体数量，然后重新发送消息。更大的套餐可为服务器提供更多内存。",
  "error.provider.chatgptPageFailed": "OpenBot 无法打开 ChatGPT 连接页面。",
  "error.provider.noneReady": "没有可用的助手服务商。",
  "error.provider.claudeTurnActive": "请等待当前 Claude 对话结束，再刷新其上下文。",
  "error.provider.codexLoginRequired": "Codex 需要 ChatGPT 订阅登录。请运行 `codex login`。",
  "error.provider.cliUpdateFailed": "OpenBot 无法更新 {provider} CLI。{reason}",
  "error.provider.tryAgain": "请重试。",
  "error.provider.noAgentProcess": "{provider} 没有为该助手运行进程。",
  "error.provider.stoppedBeforeAgentProcess": "{provider} 在助手进程启动前就已停止。",
  "error.provider.archiveUnreadable": "运行时压缩包无法读取，或使用了不支持的格式。",
  "error.provider.antigravityMissing": "Gemini 尚未下载。请在 OpenBot 中下载后继续。",
  "error.provider.antigravityNotStarted": "找到了 Gemini 服务器，但无法读取其版本。",
  "error.provider.antigravityOverrideInvalid":
    "OPENBOT_ANTIGRAVITY_PATH 中的 Gemini 服务器不存在或不可执行。请更正路径或删除该变量，然后重启 OpenBot。",
  "error.provider.antigravityVersionUnreadable": "无法读取 Gemini 服务器版本。",
  "error.provider.antigravitySignIn": "请使用 Google 账号登录以使用 Gemini。",
  "error.provider.antigravityModelAtCapacity":
    "Google 目前没有此 Gemini 模型的空闲容量。原因不是你的套餐配额。请几分钟后重试，或改用其他模型。\n{detail}",
  "error.provider.antigravityRateLimited":
    "由于触发速率限制或套餐配额用尽，Gemini 拒绝了该请求。请等待几分钟或改用其他模型后重试。\n{detail}",
  "error.provider.antigravityQuotaReached":
    "Google 提示已达到 Gemini 用量上限。上限可能只针对某一个模型，因此你的套餐用量页面可能显示还有剩余。请选择其他 Gemini 模型，或等待重置。\n{detail}",
  "error.provider.antigravityQuotaLocked":
    "Google 已暂停你套餐中的一组模型，直到上限重置。其他 Gemini 模型可能共用同一上限。请等待重置，或选择其他提供商的模型。\n{detail}",
  "error.provider.antigravityModelUnavailable": "Gemini 目前无法使用该模型。请改用其他模型后重试。\n{detail}",
  "error.provider.antigravityServiceFailure": "Google 的 Gemini 服务未能完成该请求。请过几分钟再试。\n{detail}",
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
  "error.provider.cursorArchivePath": "Cursor 压缩包中包含异常文件。",
  "error.provider.cursorChecksum": "Cursor 运行时校验和不匹配。",
  "error.provider.cursorReleaseShape": "Cursor 发布包的结构异常。",
  "error.provider.cursorMissing": "Cursor 尚未下载。请在 OpenBot 中下载后继续。",
  "error.provider.cursorNotStarted": "找到了 Cursor 助手，但无法读取其版本。",
  "error.provider.cursorVersionUnreadable": "无法读取 Cursor 助手版本。",
  "error.provider.cursorSignIn": "请使用 Cursor 登录，或设置 CURSOR_API_KEY 以使用 Cursor。",
  "error.provider.cursorSignInUnusable":
    "Cursor 无法使用你的登录信息连接到其服务器。请检查网络连接，然后重新登录 Cursor。",
  "error.provider.copilotAccountRefused":
    "GitHub 不允许此帐户使用 Copilot CLI。重新登录无法解决。请让你的 GitHub 组织管理员开启 Copilot CLI 策略，或检查你的 Copilot 方案。",
  "error.provider.cursorNoModels":
    "Cursor 没有发送模型列表。请选择“连接”，重新登录 Cursor。如果此消息仍然存在，请确认你的 Cursor 套餐包含模型。",
  "error.provider.geminiNoModels":
    "Gemini 没有发送模型列表。请选择“连接”，重新使用 Google 登录。如果此消息仍然存在，请确认你的 Google 账号可以使用 Gemini。",
  "error.provider.clineArchivePath": "Cline 压缩包中包含异常的路径。",
  "error.provider.clinePackageMismatch": "Cline 包与运行时目录不匹配。",
  "error.provider.clineChecksum": "Cline 运行时校验和不匹配。",
  "error.provider.clineLicenseChecksum": "Cline 许可证校验和不匹配。",
  "error.provider.clineMissing": "Cline 尚未下载。请在 OpenBot 中下载后继续。",
  "error.provider.clineOutdated": "Cline CLI {version} 版本过低。OpenBot 需要 3.0.68 或更高版本。",
  "error.provider.clineNotStarted": "Cline 无法启动。请在终端中运行 `cline --version`。",
  "error.provider.clineVersionUnreadable": "无法读取 Cline CLI 版本。",
  "error.provider.clineSignIn": "请使用 Cline 登录，或设置 CLINE_API_KEY 以使用 Cline。",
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
  "error.provider.usageLimitReached": "该账号已达到用量上限。",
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
    "此前的推理内容由另一个账号或 API 密钥接收，因此 {provider} 未接受它。OpenBot 已带着聊天记录开启新的 {provider} 会话，请重试。",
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
    "OpenCode 拒绝了这次请求，但没有给出原因。长对话或更换模型之后可能出现这种情况。OpenBot 已带着聊天记录开启新的 OpenCode 会话，请重试。如果仍然报错，请换一个模型或调低推理强度。",
  "error.provider.opencodeInputRefused":
    "模型拒绝了这个聊天的内容，但没有给出原因。聊天中的文件（例如 PDF 或图片）可能导致这种情况。OpenBot 已带着聊天记录开启新的 OpenCode 会话。请去掉该文件后重新发送消息，或换一个模型。",
  "error.provider.opencodeCompactionFailed":
    "模型无法总结这段长对话，因此无法在上下文窗口中腾出空间。OpenBot 已带着聊天记录开启新的 OpenCode 会话，请重试。如果仍然报错，请选择更强的模型。",
  "error.provider.museMcpStartupFault":
    "Muse 无法启动某个 MCP 服务器，并在本次会话中停用了 MCP。OpenBot 已带着聊天记录开启新的 Muse 会话，请重试。如果仍然报错，请关闭 Computer Use，或对该助手关闭启动失败的 MCP 服务器。",
  "error.provider.claudeSessionMissing":
    "Claude Code 找不到此聊天已保存的会话。OpenBot 已带着聊天记录开启新的 Claude Code 会话，请重试。",
  "error.provider.claudeMcpHistoryRefused":
    "模型无法读取此聊天中较早的一次工具调用。OpenBot 已带着聊天记录开启新的 Claude Code 会话，请重试。如果错误仍然出现，请选择其他模型。",
  "error.provider.opencodeSessionMissing":
    "OpenCode 找不到此聊天已保存的会话。OpenBot 已带着聊天记录开启新的 OpenCode 会话，请重试。",
  "error.provider.sessionTurnLimit":
    "模型服务在一个会话中只允许固定的轮数，此聊天已达到上限。OpenBot 已带着聊天记录开启新的 {provider} 会话，请重试。",
  "error.provider.grokSignIn": "请运行 `grok login`，或设置 XAI_API_KEY 以使用 Grok。",
  "error.provider.acpSignInNoStart": "服务商没有启动，所以无法开始登录。请重试，或重新启动 OpenBot。",
  "error.provider.acpSignInTimedOut": "登录超时。",
  "error.provider.acpSignInStopped": "登录在完成之前就停止了。",
  "error.provider.geminiNoBrowserUseCode":
    "这台电脑没有可用于 Google 登录的浏览器。请选择“用验证码登录”，在任意设备上打开链接，然后粘贴验证码。",
  "error.provider.geminiBrowserUnavailable":
    "Gemini 无法打开登录页面。请安装浏览器与 xdg-utils，然后在该主机的桌面会话中连接。没有桌面的服务器无法完成该登录。",
  "error.provider.geminiBrowserOpenFailed": "Gemini 无法在浏览器中打开登录页面。请检查默认浏览器，然后重新连接。",
  "error.provider.acpSignInFailed": "登录未完成。",
  "error.provider.acpSignInFailedReason": "登录未完成：{reason}",
  "error.provider.acpSignInNetwork":
    "登录时无法连接到提供方的服务器。请检查运行 OpenBot 的电脑的网络连接和 DNS 设置，然后重试。",
  "error.provider.acpSignOutFailed": "退出登录未完成。",
  "error.provider.acpSignOutFailedReason": "退出登录未完成：{reason}",
  "error.provider.acpSignInMethodMissing": "该服务商在这台电脑上不提供该登录方式。请更新服务商后重试。",
  "error.provider.httpsSignInLinkOnly": "只有 HTTPS 登录链接才能在浏览器中打开。",
  "error.provider.geminiKeyRefused": "Gemini 拒绝了已保存的 API 密钥。请在设置中更换或移除该密钥，然后重新连接。",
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
  "error.provider.openrouterGuardrailBlocked":
    "OpenRouter 的提示注入防护拦截了此请求。你的密钥可以使用。在 openrouter.ai 上，把 Prompt injection detection 设为 Flag 或 Off。此对话保留了被拦截的文本，所以请在助手设置中开始新对话。",
  "error.provider.openrouterGuardrailBlockedPatterns":
    "OpenRouter 的提示注入防护拦截了此请求。你的密钥可以使用。在 openrouter.ai 上，把 Prompt injection detection 设为 Flag 或 Off。此对话保留了被拦截的文本，所以请在助手设置中开始新对话。\n模式：{patterns}",
  "error.provider.messageTooLarge": "由于 {provider} 发送了大于 {limit} MB 的消息，OpenBot 已将其停止。",
  "error.provider.customAgentIdInvalid": "助手 ID 只能包含小写字母、数字或 `-`，且不能与内置服务商的 ID 相同。",
  "error.provider.customAgentEnvInvalid":
    "变量名只能包含字母、数字或 `_`，且不能以数字开头。每个名称只用一次，最多 16 个。",
  "error.provider.customAgentUsagePromptInvalid": "用量命令必须是一行，最多 256 个字符。",
  "error.provider.customAgentCommandInvalid": "命令必须是完整路径、以 ~/ 开头的路径，或不含空格的命令名。",
  "error.provider.customAgentArgsInvalid": "参数中不能包含换行。最多使用 32 个参数。",
  "error.provider.customAgentWindowsScript": ".cmd 或 .bat 命令的参数只能包含字母、数字以及 - _ . , : = @ + / \\。",
  "error.provider.customAgentNotFound": "OpenBot 找不到 {command}。请填写命令的完整路径。",
  "error.provider.customAgentCheckTimedOut": "助手在 20 秒内没有响应。",
  "error.provider.customAgentCheckStopped": "助手在响应之前就停止了。",
  "error.provider.customAgentProtocolVersion": "该助手使用 ACP 版本 {version}，而 OpenBot 使用版本 1。",
  "error.provider.customAgentCheckFailed": "该助手未以 ACP 助手的方式响应。",
  "error.provider.customAgentRemoveBusy": "请等待当前对话与队列结束，再移除该自定义助手。",
  "error.provider.customAgentNone": "尚未保存任何自定义助手。",
  "error.provider.customAgentMissing": "该自定义助手当前未保存。请改用其他模型。",
  "error.provider.customAgentSignIn": "请用该助手自带的命令登录后重试。",
  "error.provider.customAgentsReadOnly":
    "已保存的自定义助手由更新版本的 OpenBot 写入，或文件无法读取。请更新 OpenBot 后再修改。",
  "error.provider.customAgentNoSecureStorage": "该电脑没有安全存储，无法保存环境变量值。请移除它们后重试。",
  "error.provider.customAgentNotSaved": "该自定义助手未保存，请刷新列表后重试。",
  "error.provider.customAgentWorkspaceOnly": "{reason}。“仅工作区”阻止了此操作。请尝试“完全访问”。",
  "error.provider.customAgentModelsNotListed": "{agent} 未列出其模型。{reason}",
  "error.provider.customAgentTooMany": "最多只能保存 {count} 个自定义助手。",
  "error.provider.customAgentEnvValueMissing": "请填写 {name} 的值。",
  "error.provider.off": "{provider} 在 OpenBot 中已关闭。请先在服务商设置中开启它。",
  "error.provider.inUse": "有助手正在使用 {provider}。请先更改其模型，再关闭该服务商。",
  "error.provider.useBusy": "请等待服务商检查或登录结束后重试。",
  "error.provider.useSettingsReadOnly": "无法读取已保存的服务商设置。请先更新 OpenBot 再修改。",
  "error.provider.useChangeFailed": "OpenBot 无法更改服务商设置。",
  "error.provider.accountsUnsupported": "{provider} 只能保存一个账号。",
  "error.provider.accountPoolUnsupported": "{provider} 不能在多个账号之间分配智能体。请为每个智能体选择账号。",
  "error.provider.accountNeedsConnection": "请先连接 {provider}，再添加其他账号。",
  "error.provider.usageResetUnsupported": "{provider} 无法重置用量上限。",
  "error.provider.signOutUnsupported": "OpenBot 无法断开 {provider} 的登录。",
  "error.provider.usageResetNotConnected": "重置用量前，请先重新登录该 {provider} 账号。",
  "error.provider.accountLimit": "{provider} 最多只能保存 {limit} 个账号。",
  "error.provider.accountNotFound": "该 {provider} 账号不在本电脑上。请刷新后重试。",
  "error.provider.accountAlreadyAdded": "该 {provider} 账号已连接。",
  "error.provider.accountDefault": "第一个 {provider} 账号无法移除。",
  "error.provider.accountUsesKey":
    "此 {provider} 账号使用已保存的 API 密钥，没有登录。请在服务器设置 → 服务商中更改密钥。",
  "error.provider.accountNeedsKey":
    "新的 {provider} 账号需要 API 密钥。请更新这台设备上的 OpenBot，然后重新添加该账号。",
  "error.provider.accountKeyRefused": "{provider} 未接受该 API 密钥。请检查密钥后重试。",
  "error.provider.accountKeyUnreachable": "OpenBot 无法连接 {provider} 来检查 API 密钥。请检查网络连接后重试。",
  "error.provider.accountKeySignedOut": "{provider} 不再接受该账号的 API 密钥。请为该账号提供新密钥。",
  "error.provider.accountInUse": "该账号上仍有助手在工作。请等该助手停止后重试。",
  "error.provider.accountsReadOnly": "无法读取已保存的服务商账号。请先更新 OpenBot 再修改。",
  "error.provider.accountSignedOut": "该 {provider} 账号已退出登录，请重新登录。",
  "error.provider.sessionSettingUnavailable": "当前服务商会话不支持该设置。",
  "error.provider.sessionSettingInvalid": "该值不适用于该设置。",
  "error.provider.sessionSettingsBusy": "请等待当前对话结束后再更改会话设置。",
  "error.provider.sessionSettingsTimedOut": "助手会话未及时响应。请重试。",
  "error.provider.piOutdated": "Pi {version} 版本过低。请安装 Pi 1.1.0 或更高版本以支持原生 RPC 与 MCP。",
  "error.provider.nativeMissing": "未安装 {provider} CLI。请在设置中下载。",
  "error.provider.nativeNotStarted":
    "OpenBot 找到了你安装的 {provider}，但它没有启动。请更新或重新安装 {provider}，然后重试。",
  "error.provider.nativeManagedNotStarted":
    "{provider} 未能在运行该服务器的那台电脑上启动。请在那台电脑上重新启动 OpenBot。如果仍然无法启动，请选择 帮助 > 反馈问题。",
  "error.provider.nativeVersionUnreadable": "无法读取 {provider} CLI 版本。",
  "error.provider.piSessionBusy": "请等待当前 Pi 对话结束。",
  "error.provider.acpSessionBusy": "{provider} 仍在结束已停止的对话。请稍后再试。",
  "error.provider.acpSettingsConflict": "OpenBot 应用设置时，{provider} 更改了此对话。请重试。",
  "error.provider.acpSessionStale": "{provider} 无法加载此对话的最新版本。请重新发送你的消息。",
  "error.provider.acpModelNotOffered": "{provider} 目前不提供 {model}。请为此智能体选择其他模型，然后重试。",
  "error.provider.piStopped": "Pi 未运行。请连接 Pi 后重试。",
  "error.provider.piStartTimeout": "{provider} 启动时间过长。请重新启动 {provider} 后重试。",
  "error.provider.piSessionMissing": "该电脑上没有可用的 Pi 会话文件。",
  "error.provider.piResumeCancelled": "Pi 取消了会话恢复，请重试。",
  "error.provider.piSessionIdentity": "Pi 返回了另一个会话，已保存的会话未被替换。",
  "error.provider.piExtensionFailed": "Pi 无法加载某个扩展，因此已停止。请移除或更新该扩展，然后重试。{detail}",
  "error.provider.piThreadStopped": "Pi 在完成本轮之前意外停止。发送一条消息以继续。",
  "error.provider.piModelInvalid": "请选择包含其服务商的 Pi 模型。",
  "error.provider.piToolInvalid": "工具返回了无效结果。",
  "error.provider.piSignIn": "请在主机电脑的 Pi 中使用 /login。登录完成后关闭 Pi。",
  "error.provider.museBusy": "Muse 会话正忙。",
  "error.provider.museStopped": "Muse 客户端未运行。",
  "error.provider.museUnexpectedProvider": "Muse 返回了异常的模型服务商。",
  "error.provider.museNoActiveTurn": "Muse 没有可引导的进行中对话。",
  "error.provider.museInvalidProtocol": "Muse 返回了无效的协议响应。",
  "error.provider.museNotStarted": "Muse 未启动。",
  "error.provider.museNativeWindows": "在 Windows 上 Muse 需要原生可执行文件。",
  "error.provider.museStartTimeout": "Muse 初始化超时。",
  "error.provider.museStartStopped": "Muse 在初始化过程中停止。",
  "error.provider.museProtocolVersion": "不支持的 Muse 协议版本。",
  "error.provider.museHistoryRequired": "Muse 必须保留会话历史。",
  "error.provider.museRequestUnsupported": "不支持的 Muse 服务器请求。",
  "error.provider.museConnectionFailed": "Muse 连接失败。请恢复该对话以找回已保存的历史。",
  "error.provider.museUnknownSession": "未知的 Muse 会话。",
  "error.provider.museInvalidToolResult": "OpenBot 工具返回的结果无效。",
  "error.provider.museMcpRequired": "Muse 必须支持会话级 MCP 服务器。",
  "error.provider.museSessionMismatch": "Muse 返回了另一个会话。",
  "error.provider.museCompactRejected": "Muse 未接受压缩。",
  "error.provider.museTurnMismatch": "Muse 返回了另一轮对话。",
  "error.provider.museHistoryMismatch": "Muse 历史跨越了不同会话。",
  "error.provider.museRecoveryFailed": "Muse 无法恢复缺失的事件。",
  "error.provider.museHistoryStalled": "Muse 历史游标没有推进。",
  "error.provider.museApprovalUnavailable": "Muse 未提供该审批响应。",
  "error.provider.museHistoryOwner": "Muse 历史属于另一个会话。",
  "error.provider.museHistoryMissing": "Muse 未返回会话历史。",
  "error.provider.museEmptyInput": "Muse 需要文本或图片。",
  "error.provider.museMethodUnsupported": "Muse 不支持 {method}。",
  "error.provider.museTurnFailed": "Muse 本轮对话失败。",
  "error.provider.museModelUnavailable":
    "Muse 无法使用此模型。Muse 可能在此智能体运行的国家或地区不可用，或者此账号无权访问该模型。请选择其他模型，然后重试。\n{detail}",
  "error.provider.museSavedKeyFailed":
    "Muse 无法完成此请求。Muse 使用已保存的 Meta API 密钥，而不是你的登录。请更换该密钥，或在设置中移除它以使用你的登录。\n{detail}",
  "error.provider.museProfileUnsupported":
    "Muse 在无法使用外部工具时无法生成资料。请改用其他服务商生成资料，然后为该助手选择 Muse。",
  "error.provider.museAuthUnverified": "Muse 身份验证尚未确认。请在主机电脑上连接，或设置 Meta API 密钥。",
  "error.provider.museSignIn": "请在主机电脑上登录 Muse 以继续。",
  "error.provider.inceptionSignIn": "请添加 Inception API 密钥以继续。",
  "error.provider.deepseekSignIn": "请添加 DeepSeek API 密钥以继续。",
  "error.provider.openrouterSignIn": "请添加 OpenRouter API 密钥以继续。",
  "error.provider.terminalLoginFailed": "无法打开登录终端。请在这台主机上打开服务商 CLI 并在那里登录，然后刷新服务商。",
  "error.provider.nativeArchiveInvalid": "服务商下载内容中不包含有效的安装。",
  "error.provider.nativeChecksum": "服务商安装未通过完整性校验。",
  "error.provider.registryUnavailable": "ACP 注册表不可用，请重试。",
  "error.provider.registryInvalid": "ACP 注册表返回了无效数据。",
  "error.provider.registryMissing": "该助手不在 ACP 注册表中。",
  "error.provider.registryBusy": "该助手已有安装正在进行。",
  "error.provider.registryCancelled": "助手安装已取消。",
  "error.provider.registryPrerequisite": "请先在主机上安装 {tool}，再安装该助手。",
  "error.provider.registryBindingChanged": "安装期间自定义助手发生了变更，请重试。",
  "error.provider.registryInstallFailed": "助手安装失败，之前的安装保持不变。",
  "error.provider.hermesInstallFailed": "Hermes Agent 未能安装。请重试，或使用安装指南。",
  "error.provider.hermesNeedsGitCurl": "Hermes Agent 需要 git 和 curl。请先安装它们，然后重试。",
  "error.provider.registryRemoveBusy": "请等待助手安装与正在进行的 ACP 工作结束，再移除它。",
} as const satisfies PartialTranslation<typeof source>;

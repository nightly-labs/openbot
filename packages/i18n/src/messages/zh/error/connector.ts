import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/connector";

export const messages = {
  "error.connector.githubUnavailable": "该版本的 OpenBot 不包含 GitHub App。",
  "error.connector.githubDenied": "GitHub 登录被拒绝。",
  "error.connector.githubCodeExpired": "GitHub 验证码已过期，请重新连接 GitHub。",
  "error.connector.githubDeviceFlowDisabled": "该 GitHub App 不允许使用设备码登录。",
  "error.connector.githubClientUnknown": "GitHub 不认识该 GitHub App 的客户端 ID。",
  "error.connector.githubUnexpected": "GitHub 返回了意外的响应：{detail}",
  "error.connector.githubUnreachable": "OpenBot 无法连接 GitHub：{detail}",
  "error.connector.githubOffline":
    "OpenBot 无法连接 GitHub。请检查运行 OpenBot 的电脑或服务器的网络连接和 DNS 设置，然后重试。",
  "error.connector.githubExpired": "GitHub 连接已过期，请重新连接 GitHub。",
  "error.connector.githubFileUnreadable": "GitHub 连接文件无法读取。",
  "error.connector.githubFileTooLarge": "GitHub 连接文件过大。",
  "error.connector.nearSignIn": "请登录 OpenBot 以使用加密钱包。",
  "error.connector.nearServiceUnavailable": "加密钱包服务不可用。请稍后重试。",
  "error.connector.nearWalletNotFound": "该钱包不属于此 OpenBot 账户或服务器。",
  "error.connector.nearWalletLimit": "今天创建的新钱包过多。请明天再试。",
  "error.connector.nearProviderBusy": "NEAR Intents 暂时没有响应。请几分钟后重试。",
  "error.connector.nearNoWallet": "尚未设置加密钱包。请在“服务器设置 > 保险库 > 加密货币”中设置。",
  "error.connector.nearWalletExists": "已经设置了加密钱包。",
  "error.connector.nearFrozen": "加密钱包的付款已暂停。请在“服务器设置 > 保险库 > 加密货币”中恢复。",
  "error.connector.nearAgentNotAllowed": "此助手不能从加密钱包付款。请在“服务器设置 > 保险库 > 加密货币”中开启。",
  "error.connector.nearGrantExpired": "OpenBot 没有加密钱包的付款授权。请在“服务器设置 > 保险库 > 加密货币”中续期。",
  "error.connector.nearUnknownAsset": "加密钱包中没有资产 {asset}。",
  "error.connector.nearAmountInvalid": "{amount} 不是有效的 {asset} 金额。",
  "error.connector.nearRecipientInvalid": "{recipient} 既不是 NEAR 账户，也不是 chain:address。",
  "error.connector.nearRefused": "NEAR Intents Agent API 拒绝了请求：{detail}",
  "error.connector.nearUnexpected": "NEAR Intents Agent API 返回了意外的响应：{detail}",
  "error.connector.nearUnreachable": "OpenBot 无法连接 NEAR Intents Agent API：{detail}",
  "error.connector.nearFileUnreadable": "加密钱包文件无法读取。",
  "error.connector.nearFileTooLarge": "加密钱包文件过大。",
  "error.connector.nearSigningCanceled": "签名已取消。",
  "error.connector.nearSigningExpired": "签名未能及时送达。请重试。",
  "error.connector.nearSigningInvalid": "来自浏览器的签名无效。",
  "error.connector.nearSigningBusy": "浏览器中有另一个签名正在等待。请先完成或取消它。",
  "error.connector.nearPolicyCooldown": "你可以在 {time} 再次更改钱包规则。",
  "error.connector.nearPolicyPending": "策略更改未完成。请几分钟后重试。",
  "error.connector.nearDeclined": "所有者拒绝了这笔付款。",
  "error.connector.nearUncertain": "OpenBot 无法确定付款是否已发出。请勿再次付款。所有者可以查看钱包历史记录。",
  "error.connector.nearPaymentFailed": "付款失败：{detail}",
  "error.connector.nearPaymentUnknown": "这笔付款已不再等待回复。",
  "error.connector.nearRuleFull": "一条付款规则最多可以有 {limit} 个收款方。",
  "error.connector.nearRulesFull": "钱包最多可以有 {limit} 条付款规则。",
  "error.connector.onePasswordCliMissing":
    "OpenBot 找不到 1Password CLI。请安装它并在 1Password 应用中开启集成，或改用服务账号令牌。",
  "error.connector.onePasswordCliInstallFailed": "OpenBot 无法安装 1Password CLI，请检查网络连接后重试。",
  "error.connector.onePasswordCliSignedOut": "1Password CLI 未登录。请在 1Password 应用中开启集成后重新连接。",
  "error.connector.onePasswordAppUnreachable":
    "OpenBot 无法连接到 1Password 应用。请打开 1Password 并解锁。在“设置 > 开发者”中确认已开启“与 1Password CLI 集成”，然后重试。",
  "error.connector.onePasswordCliFailed": "1Password CLI 执行失败：{detail}",
  "error.connector.onePasswordCliForbidden":
    "你的 1Password 账户不允许你创建共享保险库或服务账号。请向账户的所有者或管理员申请此权限，或向他们索取服务账号令牌，然后点击“使用令牌”。",
  "error.connector.onePasswordUnexpected": "1Password 返回了意外的响应：{detail}",
  "error.connector.onePasswordTokenRejected": "1Password 未接受该服务账号令牌。",
  "error.connector.onePasswordUnreachable": "OpenBot 无法连接到 1Password，请检查网络连接后重试。",
  "error.connector.onePasswordRateLimited": "1Password 收到的请求过多，请等待几分钟后重试。",
  "error.connector.onePasswordRequestLimit":
    "1Password 收到的服务账号请求过多。请在 1 小时后重试。如果仍然失败，说明你的 1Password 账号已达到每日上限：请在 24 小时后重试。你账号中的所有服务账号都计入此上限。",
  "error.connector.onePasswordNoVault": "该服务账号无法读取任何保险库。请授予其保险库访问权限后重试。",
  "error.connector.onePasswordReadFailed":
    "OpenBot 无法读取你在 1Password 中的登录信息。请断开 1Password，然后重新连接。",
  "error.connector.onePasswordFileUnreadable": "1Password 连接文件无法读取。",
  "error.connector.onePasswordFileTooLarge": "1Password 连接文件过大。",
  "error.connector.bitwardenFailed":
    "无法读取 Bitwarden。请安装 bw CLI、登录并解锁，然后创建一个名为 Shared with OpenBot 的文件夹，用新的会话密钥连接。",
  "error.connector.bitwardenCertificateUntrusted":
    "OpenBot 不信任你的 Bitwarden 服务器的安全证书。请确保这台电脑信任它的根证书。如果你为 OpenBot 设置了 NODE_EXTRA_CA_CERTS，请把证书添加到该文件中。如果你是在 OpenBot 启动后才信任它的，请退出 OpenBot 并重新打开。然后重新连接。",
  "error.connector.bitwardenCertificateExpired":
    "你的 Bitwarden 服务器的安全证书已过期。请让该服务器的所有者续订证书，然后重新连接。",
  "error.connector.bitwardenCliMissing":
    "OpenBot 找不到 Bitwarden CLI。请安装 bw，确认它在新终端中可以运行，然后重新连接。",
  "error.connector.bitwardenFolderMissing":
    "Bitwarden 必须只有一个名为 Shared with OpenBot 的文件夹。请创建它或删除多余的文件夹，然后重新连接。",
  "error.connector.bitwardenHostInput": "请填写 HTTPS 服务器地址、API 密钥的 client_id 和 client_secret，以及主密码。",
  "error.connector.bitwardenHostFailed":
    "无法在该服务器上打开 Bitwarden。请检查服务器地址、API 密钥和主密码，并确认有一个文件夹名为 Shared with OpenBot，然后重新连接。",
  "error.connector.bitwardenHostCertificateUntrusted":
    "此服务器上的 OpenBot 不信任你的 Bitwarden 服务器的安全证书。请确保此服务器信任它的根证书。如果此服务器上的 OpenBot 设置了 NODE_EXTRA_CA_CERTS，请把证书添加到该文件中。如果你是在 OpenBot 启动后才信任它的，请在此服务器上重启 OpenBot。然后重新连接。",
  "error.connector.bitwardenHostSignInFailed":
    "无法在该服务器上登录 Bitwarden。请检查服务器地址和 API 密钥，然后重新连接。",
  "error.connector.bitwardenHostUnlockFailed": "无法在该服务器上解锁 Bitwarden。请检查主密码，然后重新连接。",
  "error.connector.bitwardenCliInstallFailed": "无法在该服务器上安装 Bitwarden CLI。请检查它的网络连接，然后重新连接。",
  "error.connector.bitwardenCliCannotStart":
    "Bitwarden CLI 未能在该服务器上启动。请重新连接。如果仍然无法启动，请选择 帮助 > 反馈问题。",
  "error.connector.bitwardenFileUnreadable": "Bitwarden 连接文件无法读取。",
  "error.connector.passwordManagerUnknown": "OpenBot 不支持此密码管理器。",
  "error.connector.passwordManagerMethod": "此密码管理器不能以这种方式连接。",
  "error.connector.passwordManagerNoSignIn": "没有打开的登录页面。请重新连接。",
  "error.connector.protonPassFailed": "无法连接 Proton Pass。请重新连接。",
  "error.connector.protonPassCliInstallFailed": "无法安装 Proton Pass CLI。请检查网络连接，然后重新连接。",
  "error.connector.protonPassPlan": "你的 Proton 套餐不允许使用 Proton Pass CLI。请更改套餐，然后重新连接。",
  "error.connector.protonPassPlanMissing":
    "你的 Proton 套餐不包含 Proton Pass CLI。需要包含 Pass Plus 的 Proton 套餐。请更改套餐，然后重新连接。",
  "error.connector.protonPassExpired": "Proton Pass 访问已结束。请重新连接。",
  "error.connector.protonPassKeyInvalid": "请输入以 pst_ 开头的 Proton Pass 访问密钥。",
  "error.connector.protonPassExtraPassword": "额外密码不正确。请重新输入。",
  "error.connector.protonPassExtraPasswordNotAsked": "Proton Pass 没有要求额外密码。",
  "error.connector.protonPassFileUnreadable": "无法读取 Proton Pass 连接文件。",
  "error.connector.protonPassSignInTimeout": "Proton 登录用时过长。请重新连接。",
  "error.connector.protonPassSetupFailed":
    "无法在 Proton Pass 中创建保管库 Shared with OpenBot 或其访问密钥。请重新连接。",
} as const satisfies PartialTranslation<typeof source>;

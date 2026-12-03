import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/mcp";

export const messages = {
  "error.mcp.redirectByName": "无法通过名称访问该地址。",
  "error.mcp.redirectNotSignIn": "该地址不属于任何登录流程。",
  "error.mcp.redirectRefused": "登录被拒绝，请返回 OpenBot 重试。",
  "error.mcp.redirectNoSignIn": "此登录已失效。请返回 OpenBot，重新开始登录。",
  "error.mcp.redirectNotWaiting":
    "这台电脑上的 OpenBot 没有在等待此登录。如果你是在 OpenBot 网页版、手机应用或另一台电脑上开始的，请从地址栏复制此页面的完整地址，并粘贴到那里的登录窗口中。如果你是在这台电脑上开始的，请返回 OpenBot，重新开始登录。",
  "error.mcp.redirectSignedIn": "OpenBot 已登录，你可以关闭该窗口。",
  "error.mcp.redirectNotSaved": "登录未完成。请返回 OpenBot 查看原因。",
  "error.mcp.signInFileUnreadable": "MCP 登录文件无法读取。",
  "error.mcp.signInFileTooLarge": "MCP 登录文件过大。",
  "error.mcp.unsupported": "该服务器不支持 MCP 服务器。",
  "error.mcp.signInOnHost": "MCP 服务器登录只能在主机电脑上的 OpenBot 中完成。",
  "error.mcp.signInPageOnServer": "此登录页面只在服务器上打开。请让服务器的所有者或管理员登录。",
  "error.mcp.signInPageOnServerSwitch": "此登录页面只在服务器上打开。请切换到该服务器，然后再次选择“登录”。",
  "error.mcp.signInAppUnsupported": "该服务器不支持登录应用，请更新主机上的 OpenBot。",
  "error.mcp.redirectRelayed": "OpenBot 已将登录结果发送到服务器，你可以关闭该窗口。",
  "error.mcp.relayEnded": "本次登录已结束，请重新开始。",
  "error.mcp.signInLinkNotReady": "登录页面尚未打开。请稍后再试。",
  "error.mcp.relayNoState": "该服务器的登录页面未保护其返回地址，因此 OpenBot 不会在这台电脑上打开它。",
  "error.mcp.relayAddressInvalid": "这不是本次登录流程末尾的地址，请从浏览器复制完整地址。",
} as const satisfies PartialTranslation<typeof source>;

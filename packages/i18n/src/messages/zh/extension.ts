import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/extension";

export const messages = {
  "extension.signIn.unreachable":
    "OpenBot 无法从此浏览器连接到 {host}。请确认扩展程序的网站访问权限设置允许访问 {host}，并且没有防火墙、VPN 或公司策略阻止它。然后重试。",
  "extension.signIn.accessOff": "Chrome 阻止了 OpenBot",
  "extension.signIn.accessOffDetail": "对 {host} 的访问已关闭。",
  "extension.signIn.allow": "允许",
  "extension.signIn.cannotReach": "无法连接 OpenBot",
  "extension.signIn.tipVpn": "请关闭 VPN 或代理。",
  "extension.signIn.tipIt": "请让 IT 部门允许 {host}。",
  "extension.signIn.tipFirewall": "请在防火墙中允许 Chrome。",
  "extension.signIn.connected": "已连接到 OpenBot",
  "extension.home.settings": "设置",
  "extension.browser.shareTabs": "共享浏览器标签页",
  "extension.browser.shareTabsDescription":
    "允许助手查看已打开标签页的标题及不含查询参数的页面地址，并在使用标签页前先征得同意。",
  "extension.signIn.withApp": "发送到我的 OpenBot 应用",
  "extension.signIn.appDescription": "我们会向你电脑和手机上的 OpenBot 发送登录请求。",
  "extension.signIn.email": "邮箱",
  "extension.signIn.approveTitle": "在你的设备上批准",
  "extension.signIn.approveBody": "在你的任一设备上打开 OpenBot，然后选择此数字。",
  "extension.signIn.number": "数字 {value}",
  "extension.signIn.deniedTitle": "请求已拒绝",
  "extension.signIn.deniedBody": "有人在 OpenBot 应用中拒绝了请求。没有人登录。",
  "extension.signIn.blockedTitle": "数字错误",
  "extension.signIn.blockedBody": "有人在 OpenBot 应用中选择了其他数字。没有人登录。",
  "extension.signIn.expiredTitle": "请求已过期",
  "extension.signIn.expiredBody": "5 分钟内无人回应。没有人登录。",
  "extension.signIn.rateLimited": "登录请求过多。请在 {minutes} 分钟后重试。",
  "extension.signIn.appHint":
    "只有使用你输入的邮箱的 OpenBot 应用会收到请求。请在 OpenBot 的“设置 → 个人资料”中检查邮箱。如果那里的登录请求已暂停，请点击“重新开启”。",
} as const satisfies PartialTranslation<typeof source>;

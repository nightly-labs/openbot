import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/kind";

export const messages = {
  "error.kind.network": "无法连接。请检查你的网络连接，然后重试。",
  "error.kind.timeout": "请求耗时太久。请先确认操作是否已完成，再重试。",
  "error.kind.storage": "存储空间不足。请在运行 OpenBot 的电脑上释放一些空间，然后重试。",
  "error.kind.filePermission": "OpenBot 没有权限完成此操作。请检查文件或文件夹的权限，然后重试。",
  "error.kind.notFound": "找不到所需的文件或文件夹。请将其恢复或选择其他项目，然后重试。",
  "error.kind.readOnly": "该文件夹是只读的。请选择可以写入的文件夹，然后重试。",
  "error.kind.conflict": "已存在同名项目。请换一个名称，然后重试。",
  "error.kind.auth": "认证失败。请检查你的账户或服务器连接，然后重试。",
  "error.kind.permission": "你没有权限完成此操作。请向所有者申请访问权限。",
  "error.kind.rateLimit": "请求过多。请稍等片刻，然后重试。",
  "error.kind.service": "服务不可用。请稍等片刻，然后重试。",
  "error.kind.clock": "运行 OpenBot 的电脑的日期或时间可能不正确，因此无法建立安全连接。请更正日期和时间，然后重试。",
  "error.kind.interrupted": "回答结束前连接已断开。请重新发送消息。",
} as const satisfies PartialTranslation<typeof source>;

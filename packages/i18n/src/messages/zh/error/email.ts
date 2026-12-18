import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/email";

export const messages = {
  "error.email.serverTooOld": "该服务器不支持邮件，请更新运行它的电脑上的 OpenBot。",
  "error.email.tooLargeToSend": "此邮件太大，无法发送到此客户端。",
  "error.email.auth": "邮件服务器不接受此用户名和密码。",
  "error.email.appPassword":
    "此服务商需要应用专用密码，而不是你的普通密码。请在账户设置中创建应用专用密码，并在这里使用。",
  "error.email.oauthOnly": "此服务商只接受自己的登录方式，不接受密码。OpenBot 暂时无法连接它。",
  "error.email.network": "OpenBot 无法连接到邮件服务器。请检查服务器名称、端口和网络连接。",
  "error.email.tls": "邮件服务器没有提供有效的安全连接。请检查服务器名称和安全设置。",
  "error.email.timeout": "邮件服务器没有及时响应。请重试。",
  "error.email.server": "邮件服务器拒绝了请求。请稍后重试。",
  "error.email.senderRefused": "邮件服务器不允许此邮箱从这个地址发送。请选择其他发件人地址。",
  "error.email.recipientRefused": "邮件服务器拒绝了一个收件人。请检查收件人、抄送和密送地址。",
  "error.email.messageRefused": "邮件服务器拒绝了这封邮件，没有发送。请修改邮件，或询问你的邮件服务商原因。",
  "error.email.busy": "邮件服务器现在无法接收这封邮件，因此没有发送。请稍后重试。",
  "error.email.maybeSent": "邮件服务器没有确认这封邮件，因此它可能已经发送。再次发送前，请先询问收件人。",
  "error.email.keywords": "此邮件服务器无法在邮件上保存标签。",
  "error.email.duplicate": "此项已存在。",
  "error.email.limit": "此服务器已达到邮箱数量上限。请先移除一个邮箱，再添加另一个。",
  "error.email.missing": "此项已不存在。请重新加载邮件。",
  "error.email.tooLarge": "文件太大。请发送更少或更小的文件。",
  "error.email.filesGone": "附加的文件已不在服务器上。请移除后重新附加。",
  "error.email.secretStorage": "OpenBot 无法在此电脑上保存邮件密码。",
  "error.email.saveFailed": "OpenBot 无法在此电脑上保存邮件设置。",
  "error.email.noReply": "模型没有写出回复。请重试。",
} as const satisfies PartialTranslation<typeof source>;

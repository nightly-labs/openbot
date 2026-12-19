import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/vault";

export const messages = {
  "error.vault.unavailable": "这台电脑没有密钥存储，因此保险库无法保存条目。",
  "error.vault.unreadable": "无法读取保险库文件。请重置保险库后再使用。",
  "error.vault.tooLarge": "保险库已满。请删除一些条目后重试。",
  "error.vault.itemMissing": "此条目已不在保险库中。",
  "error.vault.valueTooLong": "有值太长。",
  "error.vault.websiteInvalid": "请填写 HTTP/HTTPS 网站地址。",
  "error.vault.passwordRequired": "输入密码。",
  "error.vault.twoStepKeyInvalid": "这不是两步验证密钥。请填写该网站的设置密钥或 otpauth:// 链接。",
  "error.vault.cardNumberInvalid": "输入有效的银行卡号。",
  "error.vault.securityCodeInvalid": "输入 3 位或 4 位的安全码。",
  "error.vault.expiryInvalid": "输入有效的到期月份和年份。",
  "error.vault.contactEmpty": "输入姓名、地址、电话号码或电子邮件地址。",
  "error.vault.contactMissing": "账单联系人已不在保险库中。",
  "error.vault.csvInvalid": "此文件不是 CSV 格式的密码导出文件。",
  "error.vault.csvTooLarge": "该 CSV 文件太大。",
  "error.vault.csvRowTooLarge":
    "CSV 文件中有一个条目大于 {size} KB。请删除其备注，或从文件中删除该条目，然后重新导入该文件。",
  "error.vault.csvPartlyImported": {
    one: "{reason} 出现此错误前，保险库已导入 {count} 项登录凭据。请重新导入该文件以添加其余登录凭据。保险库会跳过已有的登录凭据。",
    other:
      "{reason} 出现此错误前，保险库已导入 {count} 项登录凭据。请重新导入该文件以添加其余登录凭据。保险库会跳过已有的登录凭据。",
  },
} as const satisfies PartialTranslation<typeof source>;

import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/status/site";

export const messages = {
  "status.site.protectedTitle": "保護されたページ",
  "status.site.passwordPrompt": "このページにはパスワードが必要です。",
  "status.site.passwordLabel": "ページのパスワード",
  "status.site.open": "開く",
  "status.site.wrongPassword": "パスワードが正しくありません。",
  "status.site.unsupported": "このブラウザではこのページを開けません。",
  "status.site.showPassword": "パスワードを表示",
  "status.site.hidePassword": "パスワードを隠す",
  "status.site.encryptedNote": "このページは暗号化されています。パスワードでのみ開けます。",
  "status.site.publishDashboard": "「{title}」の最新版をリンクを知っている全員に公開しますか？",
  "status.site.publishLockedDashboard": "「{title}」の最新版にパスワードを設定して公開しますか？",
  "status.site.stopDashboard": "「{title}」の公開を停止しますか？",
  "status.site.deleteDashboard": "すべてのメンバーの「{title}」を削除しますか？この操作は取り消せません。",
} as const satisfies PartialTranslation<typeof source>;

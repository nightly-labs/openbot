import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/extension";

export const messages = {
  "extension.signIn.title": "OpenBot にサインイン",
  "extension.signIn.withWeb": "openbot.run でサインイン",
  "extension.signIn.waiting": "openbot.run のウィンドウで完了してください…",
  "extension.signIn.withCode": "代わりにメールのコードを使う",
  "extension.signIn.cancelled": "サインインはキャンセルされました。",
  "extension.signIn.failed": "サインインに失敗しました。",
  "extension.signIn.sessionFailed": "このセッションを確認できませんでした。",
  "extension.signIn.unreachable":
    "このブラウザから OpenBot が {host} に接続できません。拡張機能の「サイトへのアクセス」設定で {host} へのアクセスが許可されていること、ファイアウォール、VPN、会社のポリシーでブロックされていないことを確認してから、もう一度お試しください。",
  "extension.signIn.accessOff": "Chrome が OpenBot をブロックしています",
  "extension.signIn.accessOffDetail": "{host} へのアクセスがオフです。",
  "extension.signIn.allow": "許可",
  "extension.signIn.cannotReach": "OpenBot に接続できません",
  "extension.signIn.tipVpn": "VPN またはプロキシをオフにしてください。",
  "extension.signIn.tipIt": "IT 部門に {host} の許可を依頼してください。",
  "extension.signIn.tipFirewall": "ファイアウォールで Chrome を許可してください。",
  "extension.signIn.connected": "OpenBot に接続しました",
  "extension.signIn.companyUnsupported":
    "このメールアドレスは会社経由でサインインします。戻って「openbot.run でサインイン」を使ってください。",
  "extension.home.settings": "設定",
  "extension.browser.shareTabs": "ブラウザのタブを共有",
  "extension.browser.shareTabsDescription":
    "開いているタブのタイトルとクエリパラメーターを除いたアドレスをエージェントに表示し、タブを使う前に確認します。",
  "extension.signIn.withApp": "OpenBot アプリに送信",
  "extension.signIn.appDescription": "コンピューターとスマートフォンの OpenBot にサインインリクエストを送信します。",
  "extension.signIn.email": "メールアドレス",
  "extension.signIn.approveTitle": "デバイスで承認",
  "extension.signIn.approveBody": "いずれかのデバイスで OpenBot を開き、この番号を選んでください。",
  "extension.signIn.number": "番号 {value}",
  "extension.signIn.deniedTitle": "リクエストが拒否されました",
  "extension.signIn.deniedBody": "OpenBot アプリで拒否されました。サインインは行われませんでした。",
  "extension.signIn.blockedTitle": "番号が違います",
  "extension.signIn.blockedBody": "OpenBot アプリで別の番号が選ばれました。サインインは行われませんでした。",
  "extension.signIn.expiredTitle": "リクエストの期限が切れました",
  "extension.signIn.expiredBody": "5 分以内に応答がありませんでした。サインインは行われませんでした。",
  "extension.signIn.rateLimited": "サインインリクエストが多すぎます。{minutes} 分後にもう一度お試しください。",
} as const satisfies PartialTranslation<typeof source>;

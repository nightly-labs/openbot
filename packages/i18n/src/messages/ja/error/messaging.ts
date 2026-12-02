import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/messaging";

export const messages = {
  "error.messaging.notConnected": "この Slack ワークスペースは接続されていません。",
  "error.messaging.unsupported": "このコンピューターは Slack に接続できません。",
  "error.messaging.relayUnavailable":
    "OpenBot はこのコンピューターで Slack のイベントを受信できません。サインインし、このコンピューターに名前を付けてから、もう一度お試しください。",
  "error.messaging.discordNotConnected": "この Discord サーバーは接続されていません。",
  "error.messaging.discordUnsupported": "このコンピューターは Discord に接続できません。",
  "error.messaging.discordRelayUnavailable":
    "OpenBot はこのコンピューターで Discord のイベントを受信できません。サインインし、このコンピューターに名前を付けてから、もう一度お試しください。",
  "error.messaging.discordRolesUnsupported":
    "OpenBot はまだ Discord のロールを一覧にできません。後でもう一度お試しください。",
  "error.messaging.telegramNotConnected": "この Telegram チャットは接続されていません。",
  "error.messaging.telegramUnsupported": "このコンピューターは Telegram に接続できません。",
  "error.messaging.telegramRelayUnavailable":
    "OpenBot はこのコンピューターから Telegram に接続できません。サインインし、このコンピューターに名前を付けてから、もう一度お試しください。",
  "error.messaging.telegramRelayUnreachable":
    "OpenBot はこのコンピューターからサービスに接続できません。インターネット接続、VPN、プロキシ、またはファイアウォールを確認してから、もう一度お試しください。",
  "error.messaging.telegramRelayCertificate":
    "このコンピューターから OpenBot のサービスに安全に接続できません。HTTPS 通信を検査するセキュリティソフト、またはこのコンピューターの日付と時刻の誤りが原因の可能性があります。確認してから、もう一度お試しください。",
  "error.messaging.telegramServiceUnavailable":
    "OpenBot は現在 Telegram に接続できません。しばらくしてからもう一度お試しください。",
  "error.messaging.whatsappNotConnected": "この WhatsApp 番号は接続されていません。",
  "error.messaging.wechatNotConnected": "この WeChat ボットは接続されていません。",
  "error.messaging.whatsappUnsupported": "このコンピューターは WhatsApp に接続できません。",
  "error.messaging.whatsappTooManySenders": "1 つの WhatsApp 番号で許可できる連絡先とグループは最大 200 件です。",
  "error.messaging.whatsappNumberNotFound":
    "この番号には WhatsApp アカウントがありません。+44 7700 900123 のように国番号を付けて入力してください。",
  "error.messaging.whatsappSenderNotFound": "この連絡先またはグループはリストにありません。",
  "error.messaging.whatsappRequestEnded":
    "このリクエストは終了しました。新しいコードを受け取るには、相手にもう一度書き込むよう依頼してください。",
  "error.messaging.memoryLimit":
    "接続したワークスペースに置けるメモリーは {limit} 個までです。先に 1 つ削除してください。",
} as const satisfies PartialTranslation<typeof source>;

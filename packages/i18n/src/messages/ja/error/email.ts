import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/email";

export const messages = {
  "error.email.serverTooOld":
    "このサーバーはメールに対応していません。サーバーを実行しているコンピューターの OpenBot を更新してください。",
  "error.email.tooLargeToSend": "このメールは大きすぎるため、このクライアントに送れません。",
  "error.email.auth": "メールサーバーがこのユーザー名とパスワードを受け付けません。",
  "error.email.appPassword":
    "このプロバイダーでは、通常のパスワードではなくアプリパスワードが必要です。アカウント設定でアプリパスワードを作成し、ここで使ってください。",
  "error.email.oauthOnly":
    "このプロバイダーはパスワードではなく、独自のサインインのみを受け付けます。OpenBot はまだ接続できません。",
  "error.email.network":
    "OpenBot がメールサーバーに接続できません。サーバー名、ポート、インターネット接続を確認してください。",
  "error.email.tls":
    "メールサーバーから有効な安全な接続が得られませんでした。サーバー名とセキュリティ設定を確認してください。",
  "error.email.timeout": "メールサーバーが時間内に応答しませんでした。もう一度お試しください。",
  "error.email.server": "メールサーバーがリクエストを拒否しました。後でもう一度お試しください。",
  "error.email.senderRefused":
    "メールサーバーは、このメールボックスがこのアドレスから送信することを許可していません。別の差出人アドレスを選んでください。",
  "error.email.recipientRefused":
    "メールサーバーが宛先の 1 つを拒否しました。宛先、CC、BCC のアドレスを確認してください。",
  "error.email.messageRefused":
    "メールサーバーがこのメールを拒否したため、送信されませんでした。メールを変更するか、メールプロバイダーに理由を確認してください。",
  "error.email.busy":
    "メールサーバーが今はこのメールを受け付けられないため、送信されませんでした。後でもう一度お試しください。",
  "error.email.maybeSent":
    "メールサーバーがこのメールを確認しなかったため、すでに送信されている可能性があります。もう一度送る前に、受信者に確認してください。",
  "error.email.keywords": "このメールサーバーはメッセージにタグを保持できません。",
  "error.email.duplicate": "これはすでに存在します。",
  "error.email.limit": "このサーバーはメールボックスの上限に達しています。追加する前に1つ削除してください。",
  "error.email.missing": "これはもう存在しません。メールを再読み込みしてください。",
  "error.email.tooLarge": "ファイルが大きすぎます。ファイルの数を減らすか、小さいファイルを送信してください。",
  "error.email.filesGone": "添付したファイルはサーバーにもうありません。削除してから、もう一度添付してください。",
  "error.email.secretStorage": "OpenBot はこのコンピューターにメールのパスワードを保存できません。",
  "error.email.saveFailed": "OpenBot はこのコンピューターにメールの設定を保存できません。",
  "error.email.noReply": "モデルが返信を作成しませんでした。もう一度お試しください。",
} as const satisfies PartialTranslation<typeof source>;

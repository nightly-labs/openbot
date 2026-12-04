import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/mobile/shared";

export const messages = {
  "mobile.shared.crop.choose": "選択",
  "mobile.shared.crop.label": "写真の切り抜き",
  "mobile.shared.crop.hint": "ドラッグして写真を移動し、ピンチして拡大・縮小します。",
  "mobile.shared.splash.loading": "アカウントを読み込んでいます",
  "mobile.shared.photo.openFailed": "この写真を開けませんでした。もう一度お試しください。",
  "mobile.shared.photo.tooLarge":
    "OpenBot はこの写真を十分に小さくできませんでした。よりシンプルな写真を選んでください。",
  "mobile.shared.save.changes": "変更を保存",
  "mobile.shared.permission.openSettings": "設定を開く",
  "mobile.shared.permission.notNow": "今はしない",
  "mobile.shared.permission.camera.title": "カメラへのアクセスがオフです",
  "mobile.shared.permission.camera.body":
    "コードの読み取りや写真の撮影には、設定で OpenBot のカメラをオンにしてください。",
  "mobile.shared.permission.microphone.title": "マイクがオフです",
  "mobile.shared.permission.microphone.body": "音声入力や会話には、設定で OpenBot のマイクをオンにしてください。",
  "mobile.shared.permission.photos.title": "写真へのアクセスがオフです",
  "mobile.shared.permission.photos.body":
    "写真の保存や添付には、設定で OpenBot の写真へのアクセスをオンにしてください。",
  "mobile.shared.permission.notifications.title": "通知がオフです",
  "mobile.shared.permission.notifications.body":
    "返信やリクエストを受け取るには、設定で OpenBot の通知をオンにしてください。",
  "mobile.shared.permission.location.title": "位置情報へのアクセスがオフです",
  "mobile.shared.permission.location.body":
    "位置情報を共有するには、設定で OpenBot の位置情報へのアクセスをオンにしてください。",
  "mobile.shared.unavailable.permissionTitle": "あなたのロールでは使えません",
  "mobile.shared.unavailable.permissionBody": "このサーバーのオーナーまたは管理者に依頼してください。",
  "mobile.shared.unavailable.updateTitle": "このサーバーはアップデートが必要です",
  "mobile.shared.unavailable.updateBody":
    "スマートフォンで使うには、このサーバーの OpenBot をアップデートしてください。",
  "mobile.shared.unavailable.offlineTitle": "このサーバーはオフラインです",
  "mobile.shared.unavailable.offlineBody": "サーバーが接続すると表示されます。",
} as const satisfies PartialTranslation<typeof source>;

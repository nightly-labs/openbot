import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/computerUse";

export const messages = {
  "computerUse.permission.screenRecording.title": "画面収録",
  "computerUse.permission.screenRecording.description": "OpenBot がアプリのウィンドウを見られるようにします。",
  "computerUse.permission.screenRecording.stillMissing":
    "スイッチがすでにオンの場合は、「画面収録とシステムオーディオ録音」から − で OpenBot を削除して、もう一度追加してください。その後、OpenBot を再起動してください。",
  "computerUse.permission.screenRecording.pane": "画面収録とシステムオーディオ録音",
  "computerUse.permission.accessibility.title": "アクセシビリティ",
  "computerUse.permission.accessibility.description": "OpenBot がクリックや入力をできるようにします。",
  "computerUse.permission.accessibility.stillMissing":
    "スイッチがすでにオンの場合は、「アクセシビリティ」から − で OpenBot を削除して、もう一度追加してください。",
  "computerUse.permission.accessibility.pane": "アクセシビリティ",
  "computerUse.error.check": "OpenBot は Computer Use を確認できませんでした。",
  "computerUse.error.openSettings": "OpenBot はシステム設定を開けませんでした。",
  "computerUse.error.startDriver": "OpenBot は Computer Use ドライバーを起動できませんでした。",
  "computerUse.checkAgain": "もう一度確認",
  "computerUse.checking": "Computer Use を確認しています",
  "computerUse.unavailable.title": "Computer Use はまだ利用できません",
  "computerUse.permissions.title": "システムの権限",
  "computerUse.permissions.description": "権限は macOS が管理します。",
  "computerUse.browserProfileAccess.title": "ログイン済みのブラウザプロファイルを使用",
  "computerUse.browserProfileAccess.description":
    "このコンピュータの操作を許可されたすべてのエージェントが、リモートデバッグで Chrome などの対応ブラウザのアカウントにアクセスできます。設定を変更するとコンピュータ操作が再起動します。",
  "computerUse.ready.title": "Computer Use の準備ができました",
  "computerUse.ready.description":
    "OpenBot はこのコンピューターのアプリを見て操作できます。このシステムでは追加の権限は必要ありません。",
  "computerUse.limited.title": "このデスクトップでは Computer Use が制限されています",
  "computerUse.openSettingsFailed.title": "システム設定を開けませんでした",
  "computerUse.restartRequired.title": "再起動が必要です",
  "computerUse.restartRequired.description":
    "macOS がクリックと入力をまだブロックしています。再起動後も続く場合は、「アクセシビリティ」から OpenBot を削除して、もう一度追加してください。",
  "computerUse.restartRequired.action": "OpenBot を再起動",
  "computerUse.compact.title": "Computer Use を有効にする",
  "computerUse.compact.description": "OpenBot がこのコンピューターのアプリを見て操作できるようにします。",
  "computerUse.granted": "許可済み",
  "computerUse.opening": "開いています…",
  "computerUse.manage": "管理",
  "computerUse.grant": "許可",
  "computerUse.manageLabel": "{permission}を管理",
  "computerUse.grantLabel": "{permission}を許可",
  "computerUse.help.title": "{permission}をオンにする",
  "computerUse.help.enabled": "{permission}がオンになりました",
  "computerUse.help.enableApp": "{name} の横にあるスイッチをオンにします。",
  "computerUse.help.ifMissing": "アプリがない場合は、リストにドラッグします。",
  "computerUse.help.select": "{shortcut} を押して範囲を選択します。",
  "computerUse.help.reopen": "macOS から求められた場合は、{name} を終了して再度開きます。",
  "computerUse.help.dragLabel": "{name} をシステム設定にドラッグするか、押して Finder に表示します",
  "computerUse.help.showInFinder": "Finder に表示",
  "computerUse.help.revealFailed": "アプリケーションを Finder に表示できませんでした。",
  "computerUse.help.dragFailed": "アプリケーションをドラッグできませんでした。",
  "computerUse.highlight.working": "OpenBot が {title} で作業しています",
} as const satisfies PartialTranslation<typeof source>;

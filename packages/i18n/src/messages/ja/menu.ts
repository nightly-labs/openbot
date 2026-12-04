import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/menu";

export const messages = {
  "menu.stopAllAgents": "すべてのエージェントを停止",
  "menu.checkForUpdates": "アップデートを確認…",
  "menu.preferences": "設定…",
  "menu.actualSize": "実際のサイズ",
  "menu.zoomIn": "拡大",
  "menu.zoomOut": "縮小",
  "menu.closeDeveloperTools": "デベロッパー ツールを閉じる",
  "menu.copyLink": "リンクをコピー",
  "menu.copyImage": "画像をコピー",
  "menu.quit": "OpenBot を終了",
  "menu.quitConfirmTitle": "OpenBot を終了しますか？",
  "menu.quitConfirmBody": "OpenBot を再び開くまで、エージェントとルーティンは停止します。",
  "menu.quitConfirm": "終了",
  "menu.quitHint": "終了するには ⌘Q を長押しするか、2 回押します",
  "menu.closeWorkingTitle": { other: "{count} 個のエージェントがまだ作業中です" },
  "menu.closeWorkingBody":
    "OpenBot を終了すると、エージェントは止まります。終わるまで OpenBot を実行したままにしてください。ウィンドウをもう一度表示するには、OpenBot を開きます。",
  "menu.closeKeepRunning": "実行を続ける",
  "menu.closeChoiceTitle": "ウィンドウを閉じた後も OpenBot を実行しますか？",
  "menu.closeChoiceBody":
    "エージェント、ルーティン、リモートアクセスはそのまま続き、システムトレイの OpenBot アイコンからウィンドウをもう一度開けます。終了すると、OpenBot をもう一度開くまで止まります。この設定は後で 設定 > アプリの動作 で変更できます。",
  "menu.trayOpen": "OpenBot を開く",
  "menu.trayQuit": "OpenBot を終了",
  "menu.trayTooltip": "OpenBot",
  "menu.hideDynamicIsland": "Dynamic Island を隠す",
  "menu.undo": "取り消す",
  "menu.redo": "やり直す",
  "menu.cut": "カット",
  "menu.copy": "コピー",
  "menu.paste": "ペースト",
  "menu.pasteAndMatchStyle": "ペーストしてスタイルを合わせる",
  "menu.delete": "削除",
  "menu.selectAll": "すべてを選択",
} as const satisfies PartialTranslation<typeof source>;

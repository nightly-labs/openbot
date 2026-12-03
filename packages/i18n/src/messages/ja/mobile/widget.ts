import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/mobile/widget";

export const messages = {
  "mobile.widget.needsYou.title": "あなたの対応待ち",
  "mobile.widget.needsYou.inline": "対応待ち: {number}",
  "mobile.widget.needsYou.clear": "対応待ちなし",
  "mobile.widget.needsYou.clearDetail": "対応待ちのエージェントはいません。",
  "mobile.widget.state.approval": "承認",
  "mobile.widget.state.question": "質問",
  "mobile.widget.state.takeover": "ブラウザー",
  "mobile.widget.state.working": "作業中",
  "mobile.widget.state.idle": "待機中",
  "mobile.widget.updated": "{time} に更新",
  "mobile.widget.agents.title": "エージェント",
  "mobile.widget.agents.empty": "エージェントはまだいません。OpenBot でエージェントを追加してください。",
  "mobile.widget.agents.first": "最初に固定したエージェント",
  "mobile.widget.agents.waiting": "対応待ち: {names}",
  "mobile.widget.chats.title": "最近のチャット",
  "mobile.widget.chats.noReply": "まだ返信はありません。",
  "mobile.widget.routines.title": "ルーティン",
  "mobile.widget.routines.next": "次のルーティン",
  "mobile.widget.routines.empty": "予定されたルーティンはありません。",
  "mobile.widget.routines.failed": "前回の実行に失敗: {name}",
  "mobile.widget.locked.title": "OpenBot はロックされています",
  "mobile.widget.locked.detail": "エージェントを表示するには OpenBot を開いてロックを解除してください。",
  "mobile.widget.signedOut.title": "OpenBot にサインイン",
  "mobile.widget.signedOut.detail": "サインインするとここにエージェントが表示されます。",
} as const satisfies PartialTranslation<typeof source>;

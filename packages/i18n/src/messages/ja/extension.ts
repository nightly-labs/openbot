import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/extension";

export const messages = {
  "extension.home.settings": "設定",
  "extension.browser.shareTabs": "ブラウザのタブを共有",
  "extension.browser.shareTabsDescription":
    "開いているタブのタイトルとクエリパラメーターを除いたアドレスをエージェントに表示し、タブを使う前に確認します。",
} as const satisfies PartialTranslation<typeof source>;

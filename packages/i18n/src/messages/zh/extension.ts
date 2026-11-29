import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/extension";

export const messages = {
  "extension.home.settings": "设置",
  "extension.browser.shareTabs": "共享浏览器标签页",
  "extension.browser.shareTabsDescription":
    "允许助手查看已打开标签页的标题及不含查询参数的页面地址，并在使用标签页前先征得同意。",
} as const satisfies PartialTranslation<typeof source>;

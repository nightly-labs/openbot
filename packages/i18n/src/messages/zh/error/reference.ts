import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/reference";

export const messages = {
  "error.reference.label": "代码：{code}",
  "error.reference.copy": "复制错误代码",
  "error.reference.copied": "错误代码已复制",
} as const satisfies PartialTranslation<typeof source>;

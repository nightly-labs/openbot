import { createTranslate } from "./message";
import { messages as billing } from "./messages/en/error/billing";
import { messages as remote } from "./messages/en/error/remote";

export const sourceText = createTranslate({
  source: { ...billing, ...remote },
  locale: "en",
  sourceLocale: "en",
});

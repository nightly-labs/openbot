import {
  type ConversationMessage,
  type ConversationSearchPage,
  isPlanContinuationMarker,
} from "@openbot/contracts/ipc";
import { sourceTextValues } from "@openbot/i18n/source";

export function isNextStepContinuationNotice(message: ConversationMessage): boolean {
  return isPlanContinuationMarker(message) && sourceTextValues(message.text, "status.agent.nextStepContinues") !== null;
}

export function createVisibleMessageSearch() {
  let hidden = 0;
  let latest = 0;
  return async (
    readPage: (cursor: string | undefined) => Promise<ConversationSearchPage>,
    cursor?: string,
  ): Promise<ConversationSearchPage> => {
    const request = ++latest;
    let skipped = cursor ? hidden : 0;
    for (;;) {
      const page = await readPage(cursor);
      const results = page.results.filter(({ message }) => !isNextStepContinuationNotice(message));
      skipped += page.results.length - results.length;
      const total = Math.max(results.length, page.total - skipped);
      const nextCursor = page.nextCursor === cursor || !total ? null : page.nextCursor;
      if (results.length || !nextCursor || !page.results.length || request !== latest) {
        if (request === latest) hidden = skipped;
        return { results, total, nextCursor };
      }
      cursor = nextCursor;
    }
  };
}

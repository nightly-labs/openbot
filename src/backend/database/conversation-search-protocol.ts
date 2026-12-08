import type { ConversationSearchPage } from "@openbot/contracts/ipc";
import type { MessageSearchPlan } from "./conversation-message-search";

export const SEARCH_CANCELLED_MESSAGE = "The conversation search was cancelled.";

export interface SearchWorkerData {
  readonly databasePath: string;
  readonly cancelFlag: SharedArrayBuffer;
}

export type SearchWorkerRequest =
  | { readonly kind: "search"; readonly id: number; readonly plan: MessageSearchPlan }
  | { readonly kind: "close" };

export type SearchWorkerReply =
  | { readonly kind: "ready" }
  | { readonly kind: "page"; readonly id: number; readonly page: ConversationSearchPage }
  | { readonly kind: "failed"; readonly id: number; readonly message: string };

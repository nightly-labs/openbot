import { type ChatDraftTarget, useComposerDraftText } from "../model/composer-drafts";
import { ChatComposer, type ChatComposerProps } from "./chat-composer";

export function DraftedChatComposer({
  draftChat,
  editDraft,
  ...props
}: Omit<ChatComposerProps, "draft"> & { draftChat: ChatDraftTarget; editDraft: string | null }) {
  const sharedDraft = useComposerDraftText(draftChat);
  return <ChatComposer {...props} draft={editDraft ?? sharedDraft} />;
}

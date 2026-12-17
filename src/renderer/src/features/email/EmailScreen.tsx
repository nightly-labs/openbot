import type { ClientAgentModelOption, TeamMemberSummary } from "@openbot/contracts/ipc";
import type { SendShortcut } from "@openbot/ui/features/conversation/send-shortcut";
import { EmailView } from "@openbot/ui/features/email/EmailView";
import { createEffect, untrack } from "solid-js";
import type { ConversationRuntime } from "../conversation/conversation-runtime";
import { useRemoteChatContent } from "../servers/remote-chat-content";
import { createEmailController } from "./email-controller";
import { emailThreadRequest, takeEmailThreadRequest } from "./email-link-requests";
import type { EmailFeatures, EmailHost, EmailLinkTarget } from "./email-port";
import { createEmailVoice } from "./email-voice";
import { senderPictures } from "./sender-pictures";

export function EmailScreen(props: {
  host: EmailHost;
  canManage: () => boolean;
  multiAccount: () => boolean;
  canReorder: () => boolean;
  features: () => EmailFeatures;
  drafts: () => boolean;
  templates: () => boolean;
  serverId: string;
  dictation: { runtime?: ConversationRuntime | undefined } | null;
  models: () => readonly ClientAgentModelOption[];
  sendShortcut: SendShortcut;
  people: () => readonly TeamMemberSummary[];
  onOpenWindow?: (() => void) | undefined;
  linkTarget: () => EmailLinkTarget | null;
}) {
  const remoteContent = useRemoteChatContent();
  const pictures = senderPictures({
    people: () => props.people(),
    remoteContent: () => remoteContent.enabled(props.serverId),
  });
  const { model, voice } = untrack(() => {
    const dictation = props.dictation;
    const host = props.host;
    return {
      model: createEmailController(
        host,
        {
          canManage: props.canManage,
          multiAccount: props.multiAccount,
          canReorder: props.canReorder,
          drafts: props.drafts,
          templates: props.templates,
        },
        props.features,
        props.serverId,
        props.linkTarget,
      ),
      voice: dictation
        ? createEmailVoice(() => props.serverId, dictation.runtime, {
            enhance: (input) => host.enhance(input),
            models: props.models,
          })
        : undefined,
    };
  });
  createEffect(
    () => (model.data.overview === null ? null : emailThreadRequest(props.serverId)),
    (request) => {
      if (!request) return;
      void model.openLink(request.accountId, request.messageId).then((done) => {
        if (done) takeEmailThreadRequest(request);
      });
    },
  );
  return (
    <div class="email-window-page">
      <EmailView
        model={model}
        voice={voice}
        sendShortcut={props.sendShortcut}
        senderPictures={pictures}
        onOpenWindow={props.onOpenWindow}
      />
    </div>
  );
}

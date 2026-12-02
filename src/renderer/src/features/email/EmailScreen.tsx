import type { ClientAgentModelOption } from "@openbot/contracts/ipc";
import type { SendShortcut } from "@openbot/ui/features/conversation/send-shortcut";
import { EmailView } from "@openbot/ui/features/email/EmailView";
import { untrack } from "solid-js";
import type { ConversationRuntime } from "../conversation/conversation-runtime";
import { createEmailController } from "./email-controller";
import type { EmailFeatures, EmailHost } from "./email-port";
import { createEmailVoice } from "./email-voice";

export function EmailScreen(props: {
  host: EmailHost;
  canManage: () => boolean;
  features: () => EmailFeatures;
  serverId: string;
  dictation: { runtime?: ConversationRuntime | undefined } | null;
  models: () => readonly ClientAgentModelOption[];
  sendShortcut: SendShortcut;
}) {
  const { model, voice } = untrack(() => {
    const dictation = props.dictation;
    const host = props.host;
    return {
      model: createEmailController(host, props.canManage, props.features, props.serverId),
      voice: dictation
        ? createEmailVoice(() => props.serverId, dictation.runtime, {
            enhance: (input) => host.enhance(input),
            models: props.models,
          })
        : undefined,
    };
  });
  return (
    <div class="email-window-page">
      <EmailView model={model} voice={voice} sendShortcut={props.sendShortcut} />
    </div>
  );
}

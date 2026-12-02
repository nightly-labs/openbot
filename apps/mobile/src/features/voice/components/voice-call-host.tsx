import { useEffect } from "react";
import { closeVoiceCall, useVoiceCall } from "../model/voice-call";
import { VoiceCallActivitySync } from "./voice-call-activity-sync";
import { VoiceCallEdgeTab } from "./voice-call-edge-tab";
import { VoiceCallSession } from "./voice-call-session";

export function VoiceCallHost() {
  const request = useVoiceCall((state) => state.request);
  useEffect(() => () => closeVoiceCall(), []);
  return (
    <>
      {request ? <VoiceCallSession key={request.id} request={request} /> : null}
      <VoiceCallActivitySync />
      <VoiceCallEdgeTab />
    </>
  );
}

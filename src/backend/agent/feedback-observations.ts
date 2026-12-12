import type { BugReportArea } from "@openbot/contracts/feedback";
import type { ConversationMessage } from "@openbot/contracts/ipc";

export function deliveryObservations(messages: readonly ConversationMessage[], now: number, area?: BugReportArea) {
  const counts = new Map<string, number>();
  const record = (category: BugReportArea, symptom: string) => {
    if (!area || area === category) counts.set(symptom, (counts.get(symptom) ?? 0) + 1);
  };
  for (const message of messages.slice(-100)) {
    const age = now - Date.parse(message.createdAt);
    if (!(age >= 0 && age <= 3600000)) continue;
    const delivery = message.delivery?.status;
    if (delivery === "failed") {
      if (message.routine) record("Routines and schedules", "Routine delivery failed");
      else if (message.voiceRecording) record("Voice", "Recorded message delivery failed");
      else if (message.author === "user") record("Conversations and messages", "Message delivery failed");
    }
    if (age >= 600000 && (delivery === "starting" || delivery === "queued")) {
      if (message.routine) record("Routines and schedules", "Routine waiting at least 10 minutes");
      else if (message.author === "user") record("Conversations and messages", "Message waiting at least 10 minutes");
    }
    if (message.author === "assistant" && message.status === "failed") record("Agents and providers", "Failed reply");
  }
  return [...counts].flatMap(([symptom, count]) =>
    symptom === "Failed reply" && count < 2 ? [] : [`${symptom} (${count})`],
  );
}

import { useEffect, useState } from "react";
import type { ChatMessage } from "../model/chat-messages";

const PROVIDER_SILENT_AFTER_MS = 60_000;
const SILENCE_CHECK_MS = 1_000;

function rowProgress(message: ChatMessage): string {
  switch (message.kind) {
    case "message":
      return `${message.body.length}:${message.status ?? ""}`;
    case "thinking":
      return `${message.steps.at(-1)?.id ?? ""}:${message.steps.at(-1)?.text.length ?? 0}`;
    case "plan":
      return message.steps.map((step) => step.state).join(",");
    case "subagents":
      return message.subagents
        .map(
          (subagent) =>
            `${subagent.status}:${subagent.steps.at(-1)?.id ?? ""}:${subagent.steps.at(-1)?.text.length ?? 0}`,
        )
        .join(",");
    case "compaction":
      return message.status;
    default:
      return "";
  }
}

function rowTurnId(message: ChatMessage): string | undefined {
  return "turnId" in message && typeof message.turnId === "string" ? message.turnId : undefined;
}

export function turnUpdateKey(messages: readonly ChatMessage[], turnId: string, parts: readonly unknown[]): string {
  const keys = [turnId, ...parts];
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index];
    if (!message) continue;
    if (message.kind === "message" && message.author === "user") break;
    const messageTurnId = rowTurnId(message);
    if (messageTurnId !== undefined && messageTurnId !== turnId) break;
    keys.push(message.id, rowProgress(message));
  }
  return keys.join("\u0000");
}

export function useProviderSilentMinutes(updateKey: string | null): number | null {
  const [silence, setSilence] = useState<{ key: string; minutes: number } | null>(null);
  useEffect(() => {
    if (updateKey === null) return;
    const since = Date.now();
    const timer = setInterval(() => {
      const minutes = Math.floor((Date.now() - since) / PROVIDER_SILENT_AFTER_MS);
      if (minutes < 1) return;
      setSilence((current) =>
        current?.key === updateKey && current.minutes === minutes ? current : { key: updateKey, minutes },
      );
    }, SILENCE_CHECK_MS);
    return () => {
      clearInterval(timer);
      setSilence(null);
    };
  }, [updateKey]);
  return silence !== null && silence.key === updateKey ? silence.minutes : null;
}

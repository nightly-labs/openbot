import { isAvatarColor } from "@openbot/contracts/ipc";
import { avatarHeadColor } from "@openbot/ui/bloub-avatar";
import type { AgentProfile } from "@openbot/ui/data";
import { createEffect } from "solid-js";
import arrow from "./assets/cursors/arrow.svg?raw";

export function agentPointerImage(color: string) {
  const tint = color.toLowerCase();
  if (!isAvatarColor(tint)) return;
  const image = encodeURIComponent(arrow.replaceAll("currentColor", tint));
  return `url("data:image/svg+xml,${image}")`;
}

export function useAgentPointer(activeAgent: () => AgentProfile | undefined): void {
  createEffect(
    () => {
      const agent = activeAgent();
      if (!agent) return;
      return avatarHeadColor(agent.avatarSeed, agent.avatarHue, agent.avatarColor ?? null);
    },
    (color) => {
      const image = color && agentPointerImage(color);
      if (!image) return;
      const style = document.documentElement.style;
      style.setProperty("--openbot-agent-pointer", image);
      return () => {
        style.removeProperty("--openbot-agent-pointer");
      };
    },
  );
}

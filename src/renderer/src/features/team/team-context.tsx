import type { TeamPresenceSnapshot } from "@openbot/contracts/ipc";
import { createMemo, createSignal, flush, onSettled } from "solid-js";
import { EMPTY_TEAM_PRESENCE } from "../../app-defaults";
import { createSimpleContext } from "../../simple-context";
import { useAuth } from "../account/account-context";
import { useServers } from "../servers/servers-context";
import { teamPort } from "./team-port";

const Presence = createSimpleContext({
  name: "Presence",
  init: () => {
    const { centralAuth } = useAuth();
    const [teamPresence, setTeamPresence] = createSignal<TeamPresenceSnapshot>(EMPTY_TEAM_PRESENCE);

    const { activeServer } = useServers();
    const sessionUsername = createMemo(() => {
      const server = activeServer();
      return server?.kind === "remote" ? server.username?.trim().toLowerCase() || undefined : undefined;
    });

    const currentTeamMember = createMemo(() => {
      const members = teamPresence().members;
      const username = sessionUsername();
      const sessionMember = username
        ? members.find((member) => member.username.trim().toLowerCase() === username)
        : undefined;
      if (sessionMember) return sessionMember;
      const state = centralAuth();
      if (state.status !== "signed_in") return undefined;
      const email = state.user.email.trim().toLowerCase();
      return members.find(
        (member) => member.email?.trim().toLowerCase() === email || member.username.trim().toLowerCase() === email,
      );
    });

    const directPeople = createMemo(() => {
      const currentMemberId = currentTeamMember()?.id;
      if (!currentMemberId) return [];
      return teamPresence().members.filter((member) => member.id !== currentMemberId && !member.disabled);
    });

    const readerMemberId = createMemo((): string | null => {
      const server = activeServer();
      if (server?.memberId) return server.memberId;
      const matched = currentTeamMember()?.id;
      if (matched) return matched;
      const owner = teamPresence().members.find((member) => member.role === "owner");
      if (server?.thisComputer) return owner?.id ?? null;
      return server?.role === "owner" && owner && !owner.email ? owner.id : null;
    });

    onSettled(() => teamPort().servers.onPresence((snapshot) => flush(() => setTeamPresence(snapshot))));

    return { teamPresence, setTeamPresence, currentTeamMember, readerMemberId, directPeople };
  },
});

export const PresenceProvider = Presence.provider;
export const usePresence = Presence.use;

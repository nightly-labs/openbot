import type { SidebarLayoutSnapshot, SidebarPinKind } from "@openbot/contracts/ipc";
import {
  useMobileWorkspaceReader,
  useMobileWorkspaceSelector,
} from "@/features/workspace/context/mobile-workspace-context";
import { chatIsFolderPinned } from "@/features/workspace/model/agent-pins";
import { haptics } from "@/shared/lib/haptics";

function chatInCustomFolder(layout: SidebarLayoutSnapshot | null | undefined, chatId: string): boolean {
  const sectionId = layout?.agentAssignments[chatId];
  return sectionId !== undefined && Boolean(layout?.sections.some((section) => section.id === sectionId));
}

export function useChatFolderPin(serverId: string, kind: SidebarPinKind, chatId: string, globallyPinned: boolean) {
  const workspace = useMobileWorkspaceReader();
  const supported = useMobileWorkspaceSelector(({ canPinChatsInFolders }) => canPinChatsInFolders(serverId));
  const inFolder = useMobileWorkspaceSelector(({ sidebarByServer }) =>
    chatInCustomFolder(sidebarByServer[serverId]?.layout, chatId),
  );
  const folderPinned = useMobileWorkspaceSelector(({ folderPinsByServer }) =>
    chatIsFolderPinned(folderPinsByServer[serverId], { kind, id: chatId }),
  );
  const toggleFolderPin = () => {
    if (workspace().toggleChatFolderPin(serverId, { kind, id: chatId }) !== "error") void haptics.selection();
  };
  return { folderPinShown: supported && inFolder && !globallyPinned, folderPinned, toggleFolderPin };
}

export function useChatFolderPinMark(serverId: string, kind: SidebarPinKind, chatId: string): boolean {
  return useMobileWorkspaceSelector(
    ({ canPinChatsInFolders, sidebarByServer, folderPinsByServer }) =>
      canPinChatsInFolders(serverId) &&
      chatIsFolderPinned(folderPinsByServer[serverId], { kind, id: chatId }) &&
      chatInCustomFolder(sidebarByServer[serverId]?.layout, chatId),
  );
}

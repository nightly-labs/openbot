import {
  EMPTY_HOST_SHARED_INSTRUCTIONS,
  type HostAdminDesktopApi,
  type HostSharedInstructions,
} from "@openbot/contracts/ipc";

export function createMockHostSharedInstructions(): Pick<
  HostAdminDesktopApi,
  "getSharedInstructions" | "setSharedInstructions"
> {
  let instructions: HostSharedInstructions = { ...EMPTY_HOST_SHARED_INSTRUCTIONS };
  return {
    getSharedInstructions: async () => ({ ...instructions }),
    setSharedInstructions: async (change) => {
      instructions = { enabled: change.enabled, aboutUser: change.aboutUser, rules: change.rules };
      return { ...instructions };
    },
  };
}

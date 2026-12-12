import { EMPTY_HOST_SYSTEM_PROMPTS, type HostAdminDesktopApi, type HostSystemPrompts } from "@openbot/contracts/ipc";

export function createMockHostSystemPrompts(): Pick<HostAdminDesktopApi, "getSystemPrompts" | "setSystemPrompts"> {
  let prompts: HostSystemPrompts = { ...EMPTY_HOST_SYSTEM_PROMPTS, providers: {} };
  return {
    getSystemPrompts: async () => ({ ...prompts, providers: { ...prompts.providers } }),
    setSystemPrompts: async (change) => {
      prompts = { version: 1, enabled: change.enabled, providers: { ...change.providers } };
      return { ...prompts, providers: { ...prompts.providers } };
    },
  };
}

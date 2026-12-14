import { handler, type IpcGroupHandlers } from "./define-ipc-group";

interface WebPageLinkIpcDependencies {
  takePending: () => string | null;
}

export function webPageLinkIpcHandlers({
  takePending,
}: WebPageLinkIpcDependencies): Pick<IpcGroupHandlers, "webPages"> {
  return {
    webPages: {
      takePending: handler(takePending),
    },
  };
}

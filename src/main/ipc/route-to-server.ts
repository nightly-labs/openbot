import { LOCAL_SERVER_ID } from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";

let localAvailable = () => true;

export function setLocalServerAvailable(available: () => boolean): void {
  localAvailable = available;
}

export function routeToServer<T>(
  serverId: string,
  branches: { local: () => T | Promise<T>; remote: (serverId: string) => T | Promise<T> },
): Promise<T> {
  if (serverId !== LOCAL_SERVER_ID) return Promise.resolve(branches.remote(serverId));
  if (!localAvailable()) return Promise.reject(new Error(sourceText("error.remote.localServerNotFound")));
  return Promise.resolve(branches.local());
}

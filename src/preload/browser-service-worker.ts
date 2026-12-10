import { contextBridge } from "electron";

function silenceWorkerAppBadge(): void {
  const prototype = Reflect.getPrototypeOf(navigator);
  if (prototype === null) return;
  for (const name of ["setAppBadge", "clearAppBadge"]) {
    const descriptor = Object.getOwnPropertyDescriptor(prototype, name);
    if (!descriptor || typeof descriptor.value !== "function") continue;
    const silenced = new Proxy(descriptor.value, { apply: () => Promise.resolve() });
    Object.defineProperty(prototype, name, { ...descriptor, value: silenced });
  }
}

contextBridge.executeInMainWorld({ func: silenceWorkerAppBadge });

import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { runInNewContext } from "node:vm";
import {
  BROWSER_PASSKEY_ARGUMENT,
  BROWSER_PASSKEY_CHANNEL,
  type BrowserPasskeyRequest,
} from "@openbot/contracts/browser-passkey";
import {
  groupApiMethodName,
  IPC_ENDPOINTS,
  IPC_GROUP_PATHS,
  type IpcEndpoint,
  type IpcGroupName,
} from "@openbot/contracts/ipc";
import { createOpenBotLogger } from "@openbot/logging";

const HAND_WRITTEN_METHODS: ReadonlyMap<string, IpcEndpoint | null> = new Map<string, IpcEndpoint | null>([
  ["agent.onAttachmentImport", null],
  ["agent.retryAttachmentImport", null],
  ["agent.discardAttachmentImport", null],
  ["agent.addDroppedAgentFolder", null],
  ["agent.onEvent", IPC_ENDPOINTS.agent.scopedEvent],
  ["servers.onPresence", IPC_ENDPOINTS.servers.scopedPresence],
  ["servers.onDirectMessage", IPC_ENDPOINTS.servers.scopedDirectMessage],
  ["servers.onDirectTyping", IPC_ENDPOINTS.servers.scopedDirectTyping],
]);

const SANDBOX_MODULES = new Set(["electron", "events", "timers", "url"]);
const nodeRequire = createRequire(import.meta.url);

const PRELOAD_DIRECTORY = resolve(import.meta.dirname, "../out/preload");

type BridgeMethod = (payloadOrListener: unknown) => unknown;

interface IpcCall {
  readonly method: "invoke" | "on" | "once";
  readonly channel: string;
}

interface ExpectedMethod {
  readonly channel: string;
  readonly kind: IpcEndpoint["kind"];
}

type PageRelay =
  | { readonly kind: "none" }
  | { readonly kind: "invalid" }
  | { readonly kind: "relay"; readonly send: (request: BrowserPasskeyRequest) => void };

interface PreloadRun {
  readonly worlds: ReadonlyMap<string, unknown>;
  readonly calls: IpcCall[];
  readonly mainWorldScripts: unknown[];
}

const logger = createOpenBotLogger("verify-preload-bundle");
const failures: string[] = [];

const main = runPreload("index.cjs");
const expected = expectedMethods();
for (const [path, endpoint] of HAND_WRITTEN_METHODS) {
  if (endpoint !== null) expected.set(path, { channel: endpoint.channel, kind: endpoint.kind });
}
const exposed = new Map<string, BridgeMethod>();
for (const world of main.worlds.keys()) {
  if (world !== "openbot") failures.push(`index.cjs exposes window.${world}; only window.openbot is allowed.`);
}
if (main.worlds.has("openbot")) collectMethods(main.worlds.get("openbot"), "", exposed);
else failures.push("index.cjs does not expose window.openbot.");
for (const path of exposed.keys()) {
  if (!expected.has(path) && !HAND_WRITTEN_METHODS.has(path)) {
    failures.push(`window.openbot.${path} is exposed, but no endpoint names it.`);
  }
}
for (const path of [...expected.keys(), ...HAND_WRITTEN_METHODS.keys()]) {
  if (!exposed.has(path)) failures.push(`window.openbot.${path} is not exposed.`);
}
for (const [path, endpoint] of expected) {
  const method = exposed.get(path);
  if (method !== undefined) checkCall(main, path, method, endpoint);
}

const teamWebrtc = runPreload("teamWebrtc.cjs");
if (teamWebrtc.worlds.size > 0) {
  failures.push(`teamWebrtc.cjs must expose no world; it exposes: ${[...teamWebrtc.worlds.keys()].join(", ")}.`);
}

for (const fileName of ["browserPage.cjs", "browserServiceWorker.cjs"]) {
  const pagePreload = runPreload(fileName);
  if (pagePreload.worlds.size > 0) {
    failures.push(`${fileName} must expose no world; it exposes: ${[...pagePreload.worlds.keys()].join(", ")}.`);
  }
  if (pagePreload.calls.length > 0) {
    const used = pagePreload.calls.map((c) => `${c.method} ${c.channel}`).join(", ");
    failures.push(`${fileName} must use no IPC; it used: ${used}.`);
  }
  const [pageScript, ...otherPageScripts] = pagePreload.mainWorldScripts;
  if (
    otherPageScripts.length > 0 ||
    !isPlainObject(pageScript) ||
    !("func" in pageScript) ||
    typeof pageScript.func !== "function"
  ) {
    failures.push(`${fileName} must run exactly one function in the page world.`);
  }
  if (pageRelay(pageScript).kind !== "none") {
    failures.push(`${fileName} must not give the page a passkey relay without ${BROWSER_PASSKEY_ARGUMENT}.`);
  }
}

const passkeyPage = runPreload("browserPage.cjs", [BROWSER_PASSKEY_ARGUMENT]);
const passkeyRelay = pageRelay(passkeyPage.mainWorldScripts[0]);
if (passkeyPage.worlds.size > 0 || passkeyPage.calls.length > 0 || passkeyRelay.kind !== "relay") {
  failures.push(`browserPage.cjs with ${BROWSER_PASSKEY_ARGUMENT} must give the page only a passkey relay.`);
} else {
  passkeyRelay.send({ kind: "get", publicKey: { challenge: "AA" } });
  const used = passkeyPage.calls.map((c) => `${c.method} ${c.channel}`);
  if (used.length !== 1 || used[0] !== `invoke ${BROWSER_PASSKEY_CHANNEL}`) {
    failures.push(`The passkey relay must invoke only ${BROWSER_PASSKEY_CHANNEL}; it used: ${used.join(", ")}.`);
  }
}

if (failures.length > 0) {
  logger.error(["The built preload does not match the IPC contract:", ...failures.map((f) => `  ${f}`)].join("\n"));
  process.exit(1);
}
logger.info(`The built preload exposes ${exposed.size} methods, and each one matches its endpoint.`);

function pageRelay(script: unknown): PageRelay {
  if (!isPlainObject(script)) return { kind: "invalid" };
  if (!("args" in script) || script.args === undefined) return { kind: "none" };
  if (!Array.isArray(script.args)) return { kind: "invalid" };
  const relay = script.args[1];
  if (relay === undefined || relay === null) return { kind: "none" };
  if (typeof relay !== "function") return { kind: "invalid" };
  return {
    kind: "relay",
    send: (request) => {
      relay(request);
    },
  };
}

function runPreload(fileName: string, argv: readonly string[] = []): PreloadRun {
  const source = readFileSync(resolve(PRELOAD_DIRECTORY, fileName), "utf8");
  if (/\bimport\s*\(/.test(source)) failures.push(`${fileName} calls import().`);
  for (const [, specifier] of source.matchAll(/\brequire\(([^)]*)\)/g)) {
    const name = /^["']([^"']+)["']$/.exec(specifier ?? "")?.[1];
    if (name === undefined || !SANDBOX_MODULES.has(name)) {
      failures.push(`${fileName} calls require(${specifier}), which a sandboxed preload cannot load.`);
    }
  }

  const worlds = new Map<string, unknown>();
  const calls: IpcCall[] = [];
  const mainWorldScripts: unknown[] = [];
  const pending = () => new Promise<never>(() => undefined);
  const electron = {
    contextBridge: {
      exposeInMainWorld: (name: string, api: unknown) => worlds.set(name, api),
      executeInMainWorld: (script: unknown) => mainWorldScripts.push(script),
    },
    ipcRenderer: {
      invoke: (channel: string) => {
        calls.push({ method: "invoke", channel });
        return pending();
      },
      on: (channel: string) => calls.push({ method: "on", channel }),
      once: (channel: string) => calls.push({ method: "once", channel }),
      removeListener: () => undefined,
    },
    webUtils: { getPathForFile: () => "" },
  };
  const window = { addEventListener: () => undefined, postMessage: () => undefined, location: { search: "" } };
  const module = { exports: {} };
  const context = {
    require: (name: string) => {
      if (name === "electron") return electron;
      if (SANDBOX_MODULES.has(name)) return nodeRequire(`node:${name}`);
      throw new Error(`The verifier has no fake for ${name}.`);
    },
    module,
    exports: module.exports,
    window,
    process: { arch: process.arch, argv: [...argv] },
    console,
    URL,
    URLSearchParams,
    crypto,
    structuredClone,
  };
  try {
    runInNewContext(source, context, { filename: fileName });
  } catch (error) {
    failures.push(`${fileName} failed to load: ${error instanceof Error ? error.message : String(error)}`);
  }
  return { worlds, calls, mainWorldScripts };
}

function expectedMethods(): Map<string, ExpectedMethod> {
  const methods = new Map<string, ExpectedMethod>();
  for (const [group, endpoints] of Object.entries(IPC_ENDPOINTS)) {
    const parent = isGroupName(group) ? IPC_GROUP_PATHS[group] : null;
    if (parent === null) continue;
    for (const [key, endpoint] of Object.entries(endpoints)) {
      const name = groupApiMethodName(key, endpoint);
      methods.set(parent === "" ? name : `${parent}.${name}`, { channel: endpoint.channel, kind: endpoint.kind });
    }
  }
  return methods;
}

function collectMethods(value: unknown, path: string, into: Map<string, BridgeMethod>): void {
  if (isBridgeMethod(value)) {
    into.set(path, value);
    return;
  }
  if (!isPlainObject(value)) {
    failures.push(`window.openbot${path ? `.${path}` : ""} is not a function or a method group.`);
    return;
  }
  for (const [key, child] of Object.entries(value)) collectMethods(child, path ? `${path}.${key}` : key, into);
}

function checkCall(run: PreloadRun, path: string, method: BridgeMethod, expected: ExpectedMethod) {
  const start = run.calls.length;
  try {
    const result = method(() => undefined);
    if (expected.kind === "event") {
      if (typeof result === "function") result();
      else failures.push(`window.openbot.${path} did not return an unsubscribe function.`);
    }
  } catch (error) {
    failures.push(`window.openbot.${path} threw: ${error instanceof Error ? error.message : String(error)}.`);
    return;
  }
  const sent = run.calls.slice(start);
  const operation = expected.kind === "request" ? "ipcRenderer.invoke" : "ipcRenderer.on or ipcRenderer.once";
  const call = sent.length === 1 ? sent[0] : undefined;
  const operationMatches = expected.kind === "request" ? call?.method === "invoke" : call?.method !== "invoke";
  if (call?.channel !== expected.channel || !operationMatches) {
    const used = sent.map((c) => `${c.method} ${c.channel}`).join(", ") || "no channel";
    failures.push(`window.openbot.${path} must call ${operation} on ${expected.channel}; it used: ${used}.`);
  }
}

function isPlainObject(value: unknown): value is object {
  if (typeof value !== "object" || value === null) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype !== null && Object.getPrototypeOf(prototype) === null;
}

function isGroupName(name: string): name is IpcGroupName {
  return Object.hasOwn(IPC_ENDPOINTS, name);
}

function isBridgeMethod(value: unknown): value is BridgeMethod {
  return typeof value === "function";
}

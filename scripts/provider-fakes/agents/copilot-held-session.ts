import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { type AcpPeer, type AcpRequest, logEntry, serveFakeAcpAgent } from "../acp-agent";

const MODELS = [{ modelId: "fake-alpha", name: "Fake Alpha" }];
const state = process.env.FAKE_STATE ?? "";
const closeMode = process.env.FAKE_CLOSE_MODE ?? "release";
const loaded = new Set<string>();
const open = new Map<string, { request: AcpRequest; peer: AcpPeer }>();
let count = 0;

function setup(sessionId: string) {
  return {
    sessionId,
    configOptions: [
      {
        id: "model",
        name: "Model",
        category: "model",
        type: "select",
        currentValue: "fake-alpha",
        options: MODELS.map((model) => ({ value: model.modelId, name: model.name })),
      },
    ],
    models: { availableModels: MODELS, currentModelId: "fake-alpha" },
  };
}

function lockPath(sessionId: string): string {
  return join(state, `${sessionId}.lock`);
}

function alive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

function heldElsewhere(sessionId: string): boolean {
  const path = lockPath(sessionId);
  if (!existsSync(path)) return false;
  const owner = Number(readFileSync(path, "utf8"));
  return owner !== process.pid && alive(owner);
}

function hold(sessionId: string): void {
  loaded.add(sessionId);
  writeFileSync(lockPath(sessionId), String(process.pid));
}

function log(event: string, sessionId: string, text?: string): void {
  logEntry({ event, sessionId, pid: process.pid, ...(text ? { text } : {}) });
}

serveFakeAcpAgent(
  {
    initialize: (request, peer) =>
      peer.reply(request, {
        protocolVersion: 1,
        agentInfo: { name: "copilot-held-session", version: "1.0.127" },
        agentCapabilities: { loadSession: true, sessionCapabilities: { close: {}, list: {} } },
        authMethods: [],
      }),
    "session/new": (request, peer) => {
      count += 1;
      const sessionId = `copilot-${process.pid}-${count}`;
      writeFileSync(join(state, `${sessionId}.session`), "");
      hold(sessionId);
      log("session/new", sessionId);
      peer.reply(request, setup(sessionId));
    },
    "session/load": (request, peer) => {
      const sessionId = request.params.sessionId ?? "";
      if (!existsSync(join(state, `${sessionId}.session`))) {
        log("session/load", sessionId, "missing");
        peer.fail(request, { code: -32002, message: `Resource not found: Session ${sessionId} not found` });
        return;
      }
      if (loaded.has(sessionId) || heldElsewhere(sessionId)) {
        log("session/load", sessionId, "refused");
        peer.fail(request, { code: -32603, message: `Session ${sessionId} is already loaded` });
        return;
      }
      hold(sessionId);
      log("session/load", sessionId, "opened");
      peer.reply(request, setup(sessionId));
    },
    "session/list": (request, peer) => peer.reply(request, { sessions: [] }),
    "session/close": (request, peer) => {
      const sessionId = request.params.sessionId ?? "";
      const keeps = closeMode === "keep-while-prompt" && open.has(sessionId);
      log("session/close", sessionId, closeMode === "fail" ? "failed" : keeps ? "kept" : "closed");
      if (closeMode === "fail") {
        peer.fail(request, { code: -32603, message: "Internal error" });
        return;
      }
      if (keeps) {
        peer.reply(request, {});
        return;
      }
      const prompt = open.get(sessionId);
      open.delete(sessionId);
      prompt?.peer.reply(prompt.request, { stopReason: "cancelled" });
      loaded.delete(sessionId);
      rmSync(lockPath(sessionId), { force: true });
      peer.reply(request, {});
    },
    "session/set_config_option": (request, peer) =>
      peer.reply(request, { configOptions: setup(request.params.sessionId ?? "").configOptions }),
    "session/prompt": (request, peer) => {
      const sessionId = request.params.sessionId ?? "";
      const text = (request.params.prompt ?? []).map((block) => block.text ?? "").join("");
      const hang = /\bhang\b/u.test(text);
      log("prompt", sessionId, hang ? "hang" : "hello");
      if (hang) {
        open.set(sessionId, { request, peer });
        return;
      }
      peer.say(sessionId, "ok");
      peer.reply(request, { stopReason: "end_turn" });
    },
  },
  {
    onNotification: (method, params) => {
      if (method === "session/cancel") log("cancel", params.sessionId ?? "");
    },
  },
);

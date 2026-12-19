import { liveRetryAfterMs } from "@openbot/team-client/account-live";
import { HttpsProxyAgent } from "https-proxy-agent";
import WebSocket from "ws";

export function liveMessageText(data: WebSocket.RawData, isBinary: boolean): string | null {
  if (isBinary) return null;
  if (Buffer.isBuffer(data)) return data.toString("utf8");
  if (Array.isArray(data)) return Buffer.concat(data).toString("utf8");
  return Buffer.from(data).toString("utf8");
}

export function openLiveWebSocket(
  url: string,
  bearer: string,
  proxyUrl: string | null,
  handshakeTimeout: number,
  failed: (originStatus: number | undefined, retryAfterMs: number) => void,
) {
  const controller = new AbortController();
  const agent = proxyUrl ? new HttpsProxyAgent(proxyUrl, { signal: controller.signal }) : undefined;
  let pendingProxy = Boolean(agent);
  let proxyRefused = false;
  agent?.once("proxyConnect", ({ statusCode }: { statusCode: number }) => {
    pendingProxy = false;
    proxyRefused = statusCode !== 200;
  });
  const socket = new WebSocket(url, {
    headers: { Authorization: `Bearer ${bearer}` },
    handshakeTimeout,
    ...(agent ? { agent } : {}),
  });
  const timer = setTimeout(() => failed(undefined, 0), handshakeTimeout);
  socket.once("open", () => clearTimeout(timer));
  socket.on("unexpected-response", (_request, response) => {
    response.resume();
    const status = response.statusCode;
    failed(proxyRefused ? undefined : status, liveRetryAfterMs(status, response.headers["retry-after"]));
  });
  return {
    socket,
    get proxyUnavailable() {
      return pendingProxy || proxyRefused;
    },
    release(graceful: boolean) {
      clearTimeout(timer);
      socket.removeAllListeners();
      socket.on("error", () => undefined);
      if (graceful && socket.readyState === WebSocket.OPEN) socket.close(1000);
      else socket.terminate();
      if (pendingProxy) controller.abort();
    },
  };
}

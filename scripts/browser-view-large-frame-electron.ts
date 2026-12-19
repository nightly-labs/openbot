import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { join } from "node:path";
import { setTimeout as pause } from "node:timers/promises";
import {
  type BrowserViewFrame,
  type BrowserViewInput,
  browserViewFrameBytes,
} from "@openbot/contracts/team-protocol/browser-view-v1";
import {
  decodeRemoteDesktopSignalControl,
  encodeRemoteDesktopSignalBinary,
  encodeRemoteDesktopSignalControl,
  REMOTE_DESKTOP_MAX_SIGNAL_BYTES,
} from "@openbot/contracts/team-protocol/remote-stream-v1";
import { redactText } from "@openbot/logging";
import { createRemoteBrowserView } from "@openbot/team-client/browser-view";
import { Effect } from "effect";
import { app, BrowserWindow, nativeImage, webContents } from "electron";
import { BrowserHost } from "../src/backend/browser-host";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { BrowserViewClient } from "../src/main/browser-view-client";
import { BrowserViewGateway } from "../src/main/browser-view-gateway";

const [profile, report] = process.argv.slice(-2);
assert(profile && report);
app.setPath("userData", profile);
const size = { width: 1920, height: 1080 };
const stops = [0, 1380, 1680, 1980, 2280, 2580, 4320];
const page = `<!doctype html><style>body{margin:0}canvas{display:block;margin:1080px 0}div{position:absolute;left:20px;width:100px;height:80px}</style>
<canvas width="1920" height="3240"></canvas>
${stops.map((y, index) => `<div style="top:${y + 20}px;background:rgb(${20 + index * 35},0,0)"></div>`).join("")}
<script>
const context=document.querySelector("canvas").getContext("2d");
const pixels=context.createImageData(1920,3240);
let seed=1;
for(let i=0;i<pixels.data.length;i++) {
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  pixels.data[i]=i%4===3?255:seed>>>24;
}
context.putImageData(pixels,0,0);
document.addEventListener("mousedown",e=>document.title=e.clientX+","+e.clientY);
</script>`;

async function waitFor(check: () => boolean | Promise<boolean>, label: string) {
  const end = Date.now() + 10000;
  while (!(await check())) {
    if (Date.now() > end) throw new Error(`Timed out waiting for ${label}`);
    await pause(20);
  }
}

async function main(root: string, path: string) {
  await app.whenReady();
  const window = new BrowserWindow({
    show: false,
    ...size,
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false },
  });
  const host = new BrowserHost(window, join(root, "downloads"), join(root, "tabs.json"));
  const captured = new Map<number, BrowserViewFrame>();
  const gateway = new BrowserViewGateway({
    authenticate: (token) => (token === "fixture" ? { id: "member" } : null),
    browser: {
      startView: (id, emit, ...args) =>
        host.startView(
          id,
          (frame) => {
            captured.set(frame.sequence, frame);
            emit(frame);
          },
          ...args,
        ),
      dispatchViewInput: host.dispatchViewInput,
      copyViewSelection: host.copyViewSelection,
      answerViewDialog: host.answerViewDialog,
    },
  });
  const server = createServer((_request, response) => {
    response.setHeader("Content-Type", "text/html");
    response.end(page);
  });
  server.on("upgrade", (request, socket, head) =>
    gateway.handleUpgrade(request, socket, head, new URL(request.url ?? "/", "http://127.0.0.1")),
  );
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  assert(address && typeof address === "object");
  const base = `127.0.0.1:${address.port}`;
  const rows: object[] = [];
  try {
    for (const client of ["desktop", "web-mobile"]) {
      captured.clear();
      const tab = await runCauseEffect(host.open(`http://${base}/${client}`, "fixture-thread", "fixture-agent"));
      const contents = webContents.getAllWebContents().find((item) => item.getURL() === tab.url);
      assert(contents);
      await runCauseEffect(host.takeUserControl(tab.id, { kind: "member", memberId: "member", sessionId: "session" }));
      assert(host.listTabs().find((item) => item.id === tab.id)?.userControl);
      const session = gateway.createSession({ memberId: "member", teamSessionId: "session", tabId: tab.id });
      const protocols = ["openbot-token.fixture"];
      const closeSession = () => gateway.closeMemberSession(session.id, "member").pipe(Effect.asVoid);
      const frames: BrowserViewFrame[] = [];
      let send: (input: BrowserViewInput) => Promise<void>;
      let close: () => Promise<void>;
      if (client === "desktop") {
        const desktop = new BrowserViewClient({
          servers: {
            activeServerId: "fixture",
            supportsCapability: () => true,
            openBrowserViewStream: () =>
              Effect.succeed({
                sessionId: session.id,
                url: `ws://${base}${session.streamPath}?viewport=1920x1080`,
                protocols,
              }),
            closeBrowserViewSession: closeSession,
          },
          onEvent: (event) => {
            if (event.type === "frame") frames.push(event);
          },
          writeClipboard: () => {},
          frameSize: () => size,
        });
        await Effect.runPromise(desktop.start(tab.id, 1));
        send = async (input) => desktop.sendInput(input);
        close = () => Effect.runPromise(desktop.stop());
      } else {
        let socket: WebSocket;
        const remote = createRemoteBrowserView(
          async (data) => {
            const message = decodeRemoteDesktopSignalControl(data);
            const { streamId } = message;
            if (message.type === "open") {
              socket = new WebSocket(`ws://${base}${message.path}`, protocols);
              socket.binaryType = "arraybuffer";
              socket.onopen = () => remote.receive(encodeRemoteDesktopSignalControl({ type: "opened", streamId }));
              socket.onmessage = ({ data }) =>
                remote.receive(
                  typeof data === "string"
                    ? encodeRemoteDesktopSignalControl({ type: "text", streamId, data })
                    : encodeRemoteDesktopSignalBinary(streamId, data),
                );
            } else if (message.type === "text") socket.send(message.data);
            else if (message.type === "close") socket.close();
          },
          async (method) => (method === "POST" ? session : Effect.runPromise(closeSession())),
          () => true,
          () => false,
          () => ({ cursor: false, contextMenu: false, viewport: size, frameSize: size }),
        );
        const view = await Effect.runPromise(
          remote.open(
            tab.id,
            (frame) => frames.push(frame),
            () => {},
            () => {},
          ),
        );
        send = (input) => Effect.runPromise(view.input(input));
        close = () => Effect.runPromise(view.close());
      }
      let sequence = 0;
      let previous = 0;
      const pointer = (action: "wheel" | "down" | "up", deltaY = 0) =>
        send({
          type: "pointer",
          action,
          x: 0.5,
          y: 0.5,
          sequence,
          deltaX: 0,
          deltaY,
          modifiers: 0,
          button: "left",
          clickCount: 1,
        });
      for (const index of [0, 1, 2, 3, 4, 5, 6, 2, 0]) {
        const y = stops[index];
        assert(y !== undefined);
        if (sequence) await pointer("wheel", y - previous);
        await waitFor(async () => (await contents.executeJavaScript("scrollY")) === y, `${client} host scroll to ${y}`);
        await waitFor(() => {
          while (frames.length) {
            const frame = frames.shift();
            assert(frame && frame.sequence > sequence);
            sequence = frame.sequence;
            const source = captured.get(sequence);
            assert(source);
            const before = browserViewFrameBytes(source);
            const after = browserViewFrameBytes(frame);
            assert(after <= REMOTE_DESKTOP_MAX_SIGNAL_BYTES);
            if (before <= REMOTE_DESKTOP_MAX_SIGNAL_BYTES) assert.equal(Buffer.compare(frame.image, source.image), 0);
            const image = nativeImage.createFromBuffer(Buffer.from(frame.image));
            assert(!image.isEmpty());
            const { width, height } = image.getSize();
            const red = image
              .crop({ x: Math.floor(width / 32), y: Math.floor(height / 18), width: 1, height: 1 })
              .toBitmap()[2];
            if (red === undefined || Math.abs(red - (20 + index * 35)) > 8) continue;
            assert.equal(frame.width, size.width);
            assert.equal(frame.height, size.height);
            const detailed = index > 0 && index < 6;
            if (detailed !== before > REMOTE_DESKTOP_MAX_SIGNAL_BYTES) continue;
            rows.push({ client, y, sequence, before, after, red, width, height });
            return true;
          }
          return false;
        }, `${client} image at ${y}`);
        if (index === 1) {
          await pointer("down");
          await pointer("up");
          await waitFor(() => contents.getTitle() === "960,540", "click at the center");
        }
        if (index === 0 || index >= 5) await send({ type: "ack", sequence });
        previous = y;
      }
      host.releaseUserControl(tab.id);
      assert(!host.listTabs().find((item) => item.id === tab.id)?.userControl);
      await close();
      await waitFor(() => gateway.activeViewCount() === 0, "view closure");
    }
    await writeFile(
      path,
      `${JSON.stringify({ status: "passed", run: root, electron: process.versions.electron, rows }, null, 2)}\n`,
    );
  } finally {
    await runCauseEffect(gateway.stop());
    await runCauseEffect(host.destroy());
    window.destroy();
    server.closeAllConnections();
    server.close();
  }
}

void main(profile, report).then(
  () => app.exit(0),
  (error) => {
    process.stderr.write(`${redactText(String(error))}\n`);
    app.exit(1);
  },
);

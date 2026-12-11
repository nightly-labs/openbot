import { createServer, Socket } from "node:net";
import { WebSocket, WebSocketServer } from "ws";

function listen(server) {
  return new Promise((resolvePort, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => resolvePort(server.address().port));
  });
}

async function measure({ compression, maxPayload, messages }) {
  const sockets = new WebSocketServer({ port: 0, host: "127.0.0.1", maxPayload, perMessageDeflate: compression });
  await new Promise((ready) => sockets.once("listening", ready));
  const target = sockets.address().port;
  let toClient = 0;
  const open = new Set();
  const proxy = createServer((downstream) => {
    const upstream = new Socket();
    open.add(downstream);
    open.add(upstream);
    upstream.connect(target, "127.0.0.1");
    upstream.on("data", (chunk) => {
      toClient += chunk.byteLength;
      downstream.write(chunk);
    });
    downstream.on("data", (chunk) => upstream.write(chunk));
    upstream.on("close", () => downstream.destroy());
    downstream.on("close", () => upstream.destroy());
  });
  const port = await listen(proxy);
  sockets.on("connection", (client) => {
    for (const message of messages) client.send(message);
    client.send("done");
  });
  const client = new WebSocket(`ws://127.0.0.1:${port}/v1/events`);
  let received = 0;
  let matching = 0;
  await new Promise((done, reject) => {
    client.on("message", (data) => {
      const text = data.toString();
      if (text === "done") {
        done();
        return;
      }
      if (text === messages[received]) matching += 1;
      received += 1;
    });
    client.once("error", reject);
  });
  const extension = client.extensions;
  const wireBytes = toClient;
  client.close();
  await new Promise((done) => client.once("close", done));
  for (const socket of open) socket.destroy();
  await new Promise((done) => proxy.close(done));
  await new Promise((done) => sockets.close(done));
  return { received, matching, wireBytes, extension };
}

const chunks = [];
for await (const chunk of process.stdin) chunks.push(chunk);
const input = JSON.parse(Buffer.concat(chunks).toString("utf8"));
process.stdout.write(JSON.stringify(await measure(input)));

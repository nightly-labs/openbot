import { createHash, createHmac, randomBytes } from "node:crypto";
import { createSocket } from "node:dgram";
import { connect, type TLSSocket } from "node:tls";

const MAGIC_COOKIE = 0x2112a442;
const ALLOCATE = 0x0003;
const REFRESH = 0x0004;
const CREATE_PERMISSION = 0x0008;
const SEND_INDICATION = 0x0016;
const DATA_INDICATION = 0x0017;
const ALLOCATE_SUCCESS = 0x0103;
const REFRESH_SUCCESS = 0x0104;
const CREATE_PERMISSION_SUCCESS = 0x0108;
const USERNAME = 0x0006;
const MESSAGE_INTEGRITY = 0x0008;
const ERROR_CODE = 0x0009;
const LIFETIME = 0x000d;
const XOR_PEER_ADDRESS = 0x0012;
const DATA = 0x0013;
const REALM = 0x0014;
const NONCE = 0x0015;
const XOR_RELAYED_ADDRESS = 0x0016;
const REQUESTED_TRANSPORT = 0x0019;
const UDP_PROTOCOL = 17;

const args = process.argv.slice(process.argv[1]?.endsWith("turn-tls-probe.ts") ? 2 : 1);
const relay = args[0];
const port = Number(args[1] ?? 443);
const address = args[2] ?? relay;
const secret = process.env.TURN_SHARED_SECRET;
if (!relay || !address || !Number.isInteger(port) || !secret) {
  console.error("Usage: turn-tls-probe.ts <relay> [port] [address], with TURN_SHARED_SECRET set.");
  process.exit(2);
}

const username = `${Math.floor(Date.now() / 1_000) + 60}:openbot-tls-probe`;
const password = createHmac("sha1", secret).update(username).digest("base64");
const toPeer = randomBytes(16);
const fromPeer = randomBytes(16);

function attribute(type: number, value: Buffer): Buffer {
  const header = Buffer.alloc(4);
  header.writeUInt16BE(type, 0);
  header.writeUInt16BE(value.length, 2);
  return Buffer.concat([header, value, Buffer.alloc((4 - (value.length % 4)) % 4)]);
}

function message(type: number, attributes: Buffer[], key?: Buffer): Buffer {
  let body = Buffer.concat(attributes);
  const header = Buffer.alloc(20);
  header.writeUInt16BE(type, 0);
  header.writeUInt32BE(MAGIC_COOKIE, 4);
  randomBytes(12).copy(header, 8);
  if (key) {
    header.writeUInt16BE(body.length + 24, 2);
    const mac = createHmac("sha1", key)
      .update(Buffer.concat([header, body]))
      .digest();
    body = Buffer.concat([body, attribute(MESSAGE_INTEGRITY, mac)]);
  }
  header.writeUInt16BE(body.length, 2);
  return Buffer.concat([header, body]);
}

function parse(data: Buffer): { type: number; attributes: Map<number, Buffer> } {
  const attributes = new Map<number, Buffer>();
  const end = 20 + data.readUInt16BE(2);
  for (let offset = 20; offset + 4 <= end; ) {
    const type = data.readUInt16BE(offset);
    const length = data.readUInt16BE(offset + 2);
    attributes.set(type, data.subarray(offset + 4, offset + 4 + length));
    offset += 4 + length + ((4 - (length % 4)) % 4);
  }
  return { type: data.readUInt16BE(0), attributes };
}

function errorCode(response: { attributes: Map<number, Buffer> }): string {
  const value = response.attributes.get(ERROR_CODE);
  return value && value.length >= 4 ? String((value[2] ?? 0) * 100 + (value[3] ?? 0)) : "none";
}

function readXorAddress(value: Buffer | undefined): { ip: string; port: number } | undefined {
  if (!value || value.length < 8 || value[1] !== 0x01) return undefined;
  const ip = (value.readUInt32BE(4) ^ MAGIC_COOKIE) >>> 0;
  return {
    ip: [ip >>> 24, (ip >>> 16) & 0xff, (ip >>> 8) & 0xff, ip & 0xff].join("."),
    port: value.readUInt16BE(2) ^ (MAGIC_COOKIE >>> 16),
  };
}

function xorAddress(ip: string, peerPort: number): Buffer {
  const value = Buffer.alloc(8);
  value[1] = 0x01;
  value.writeUInt16BE(peerPort ^ (MAGIC_COOKIE >>> 16), 2);
  const octets = ip.split(".").map(Number);
  const raw = (((octets[0] ?? 0) << 24) | ((octets[1] ?? 0) << 16) | ((octets[2] ?? 0) << 8) | (octets[3] ?? 0)) >>> 0;
  value.writeUInt32BE((raw ^ MAGIC_COOKIE) >>> 0, 4);
  return value;
}

const transport = attribute(REQUESTED_TRANSPORT, Buffer.from([UDP_PROTOCOL, 0, 0, 0]));
let step: "challenge" | "allocate" | "permission" | "relay" | "refresh" = "challenge";
let auth: Buffer[] = [];
let key = Buffer.alloc(0);
let relayed: { ip: string; port: number } | undefined;
let peerReceived = false;
let relayReceived = false;
let pending = Buffer.alloc(0);

const peer = createSocket("udp4");
peer.on("error", (error) => fail(`peer socket: ${error.message}`));
peer.on("message", (data, from) => {
  if (step !== "relay" || !relayed) return;
  if (from.address !== relayed.ip || from.port !== relayed.port) {
    fail("the peer got data from an address that is not the relayed address");
  }
  if (!data.equals(toPeer)) fail("the peer got data that the probe did not send");
  peerReceived = true;
  peer.send(fromPeer, relayed.port, relayed.ip);
  finishRelay();
});
peer.bind(0, "0.0.0.0");

const socket: TLSSocket = connect({ host: address, port, servername: relay }, () => {
  socket.write(message(ALLOCATE, [transport]));
});
socket.setTimeout(10_000, () => fail(`no answer at step ${step}`));
socket.on("error", (error) => fail(error.message));
socket.on("data", (data: Buffer) => {
  pending = Buffer.concat([pending, data]);
  while (pending.length >= 20) {
    if (pending.readUInt32BE(4) !== MAGIC_COOKIE) {
      fail(`the answer is not STUN, so ${relay}:${port} does not reach coturn`);
    }
    const size = 20 + pending.readUInt16BE(2);
    if (pending.length < size) return;
    const frame = pending.subarray(0, size);
    pending = pending.subarray(size);
    handle(parse(frame));
  }
});

function handle(response: { type: number; attributes: Map<number, Buffer> }): void {
  if (step === "challenge") {
    const realm = response.attributes.get(REALM);
    const nonce = response.attributes.get(NONCE);
    if (!realm || !nonce) fail(`no realm or nonce, error ${errorCode(response)}`);
    key = createHash("md5").update(`${username}:${realm}:${password}`).digest();
    auth = [attribute(USERNAME, Buffer.from(username)), attribute(REALM, realm), attribute(NONCE, nonce)];
    step = "allocate";
    socket.write(message(ALLOCATE, [transport, ...auth], key));
  } else if (step === "allocate") {
    if (response.type !== ALLOCATE_SUCCESS) fail(`Allocate refused, error ${errorCode(response)}`);
    relayed = readXorAddress(response.attributes.get(XOR_RELAYED_ADDRESS));
    if (!relayed) fail("the Allocate answer has no IPv4 relayed address");
    console.log(`Allocate over TLS on ${relay}:${port}: success`);
    step = "permission";
    socket.write(
      message(
        CREATE_PERMISSION,
        [attribute(XOR_PEER_ADDRESS, xorAddress(relayed.ip, peer.address().port)), ...auth],
        key,
      ),
    );
  } else if (step === "permission") {
    if (response.type !== CREATE_PERMISSION_SUCCESS) fail(`CreatePermission refused, error ${errorCode(response)}`);
    if (!relayed) fail("no relayed address");
    step = "relay";
    socket.write(
      message(SEND_INDICATION, [
        attribute(XOR_PEER_ADDRESS, xorAddress(relayed.ip, peer.address().port)),
        attribute(DATA, toPeer),
      ]),
    );
  } else if (step === "relay") {
    if (response.type !== DATA_INDICATION) return;
    if (!response.attributes.get(DATA)?.equals(fromPeer)) fail("the client got data that the peer did not send");
    relayReceived = true;
    finishRelay();
  } else {
    console.log(response.type === REFRESH_SUCCESS ? "Allocation freed." : `Free refused, error ${errorCode(response)}`);
    socket.destroy();
    peer.close();
  }
}

function finishRelay(): void {
  if (!peerReceived || !relayReceived) return;
  console.log("Relayed data in both directions: success");
  step = "refresh";
  socket.write(message(REFRESH, [attribute(LIFETIME, Buffer.alloc(4)), ...auth], key));
}

function fail(reason: string): never {
  console.error(`TURN TLS probe failed: ${reason}.`);
  socket.destroy();
  peer.close();
  process.exit(1);
}

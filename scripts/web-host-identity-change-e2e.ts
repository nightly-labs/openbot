import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { type HostKeyHandover, hostKeyHandoverStatement } from "@openbot/contracts/host-key-handover";
import { verifyEd25519Base64Url, verifyEd25519Pem } from "@openbot/team-client/ed25519";
import { RemoteTeamDirectoryClient, type RemoteTeamHost } from "@openbot/team-client/remote-directory";
import { Effect } from "effect";

const OUT = resolve(import.meta.dirname, "../.openbot-build/web-host-identity-change");
const HOST_ID = "host-identity-change-e2e";

interface Pair {
  publicKey: string;
  privateKey: string;
}

function keyPair(): Pair {
  return generateKeyPairSync("ed25519", {
    publicKeyEncoding: { type: "spki", format: "pem" },
    privateKeyEncoding: { type: "pkcs8", format: "pem" },
  });
}

function signedHandover(previous: Pair, next: Pair): HostKeyHandover {
  const statement = {
    hostId: HOST_ID,
    issuedAt: Date.now(),
    previousPublicKey: previous.publicKey,
    publicKey: next.publicKey,
  };
  const message = Buffer.from(hostKeyHandoverStatement(statement));
  return {
    ...statement,
    previousSignature: sign(null, message, previous.privateKey).toString("base64url"),
    signature: sign(null, message, next.privateKey).toString("base64url"),
  };
}

async function listedHost(saved: string | null, listed: Pair, handovers: HostKeyHandover[] = []) {
  const keys = new Map<string, string>();
  if (saved) keys.set(HOST_ID, saved);
  const body = {
    hosts: [
      {
        hostId: HOST_ID,
        name: "Mac mini",
        logoKey: null,
        devicePublicKey: listed.publicKey,
        membershipId: "membership-e2e",
        role: "member",
        keyHandovers: handovers,
      },
    ],
  };
  const directory = new RemoteTeamDirectoryClient({
    apiUrl: "https://openbot.example",
    authentication: { kind: "browser" },
    fetch: Object.assign(async () => new Response(JSON.stringify(body), { status: 200 }), {
      preconnect: fetch.preconnect,
    }),
    verifyHostKeySignature: verifyEd25519Base64Url,
    hostKeys: {
      get: async (id) => keys.get(id) ?? null,
      set: async (id, key) => {
        keys.set(id, key);
      },
    },
  });
  const [host] = await Effect.runPromise(directory.listHosts());
  assert.ok(host, "The directory lists the host.");
  return { host, saved: keys.get(HOST_ID) ?? null };
}

async function hostSignatureAccepted(host: RemoteTeamHost, signer: Pair): Promise<boolean> {
  const transcript = new TextEncoder().encode(`auth-ready:${HOST_ID}`);
  const signature = new Uint8Array(sign(null, Buffer.from(transcript), signer.privateKey));
  return Effect.runPromise(verifyEd25519Pem(signature, transcript, host.devicePublicKey));
}

const previous = keyPair();
const current = keyPair();
const report: Record<string, Record<string, boolean>> = {};

const firstUse = await listedHost(null, current);
assert.equal(firstUse.host.devicePublicKey, current.publicKey);
assert.equal(firstUse.host.unverifiedPublicKey, undefined);
assert.equal(await hostSignatureAccepted(firstUse.host, current), true);
report.firstUse = { usesListedKey: true, unverified: false, signatureAccepted: true };

const unsigned = await listedHost(previous.publicKey, current);
assert.equal(unsigned.host.devicePublicKey, previous.publicKey, "The saved key stays the trusted key.");
assert.equal(unsigned.host.unverifiedPublicKey, current.publicKey, "The listed key is reported for review.");
assert.equal(unsigned.saved, previous.publicKey, "The directory does not replace the saved key by itself.");
assert.equal(await hostSignatureAccepted(unsigned.host, current), false);
report.unsignedChange = { keepsSavedKey: true, reportsListedKey: true, savedKeyUnchanged: true };

const reformatted = await listedHost(current.publicKey.replaceAll("\n", "\r\n"), current);
assert.equal(reformatted.host.unverifiedPublicKey, undefined, "The same key in other line breaks is no change.");
assert.equal(await hostSignatureAccepted(reformatted.host, current), true);
report.sameKeyOtherLineBreaks = { unverified: false, signatureAccepted: true };

const approved = await listedHost(current.publicKey, current);
assert.equal(approved.host.devicePublicKey, current.publicKey);
assert.equal(approved.host.unverifiedPublicKey, undefined);
assert.equal(await hostSignatureAccepted(approved.host, current), true);
report.afterTrust = { usesListedKey: true, unverified: false, signatureAccepted: true };

const handedOver = await listedHost(previous.publicKey, current, [signedHandover(previous, current)]);
assert.equal(handedOver.host.devicePublicKey, current.publicKey);
assert.equal(handedOver.host.unverifiedPublicKey, undefined, "A signed handover needs no review.");
assert.equal(handedOver.saved, current.publicKey);
assert.equal(await hostSignatureAccepted(handedOver.host, current), true);
report.signedHandover = { followsAutomatically: true, unverified: false, signatureAccepted: true };

mkdirSync(OUT, { recursive: true });
writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
process.stdout.write(`web-host-identity-change-e2e: passed, report in ${join(OUT, "report.json")}\n`);

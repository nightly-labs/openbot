import { randomBytes, randomUUID } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdir, mkdtemp, open, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { TEAM_API_ROUTES } from "@openbot/contracts/team-api-routes";
import { plugin } from "bun";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import type { TeamApiBrowser } from "../src/main/team-api/dependencies";

const label = process.argv.find((argument) => argument.startsWith("--label="))?.slice("--label=".length) ?? "run";
const OUT = resolve(import.meta.dirname, "../.openbot-build/attachment-load-bench");
const APP_VERSION = "0.0.0-bench";
const OWNER = { username: "owner-user", password: "owner-password-123" };
const ROUND_TRIP_MS = Number(process.env.BENCH_ROUND_TRIP_MS ?? 100);
const MEGABITS_PER_SECOND = Number(process.env.BENCH_MEGABITS ?? 20);
const ONE_WAY_MS = ROUND_TRIP_MS / 2;
const LINK_BYTES_PER_MS = (MEGABITS_PER_SECOND * 1024 * 1024) / 8 / 1000;
const PIECE_BYTES = 512 * 1024;
const SETTLED_MS = 2_100;
const PHOTOS = [
  { name: "aerial", originalBytes: 8_355_508, previewBytes: 58_101 },
  { name: "background", originalBytes: 4_744_778, previewBytes: 79_247 },
];
const HOST_FINGERPRINTS = { localFingerprint: "host-fingerprint", remoteFingerprint: "client-fingerprint" };
const CLIENT_FINGERPRINTS = { localFingerprint: "client-fingerprint", remoteFingerprint: "host-fingerprint" };

delete process.env.ELECTRON_RENDERER_URL;

plugin({
  name: "attachment-load-bench-electron-boundary",
  setup(build) {
    class Inert {}
    build.module("electron", () => ({
      loader: "object",
      exports: {
        app: { getPath: () => tmpdir(), getVersion: () => APP_VERSION, isPackaged: false, on: () => undefined },
        BrowserWindow: class extends Inert {
          static getAllWindows() {
            return [];
          }
        },
        MessageChannelMain: class extends Inert {},
        Notification: class extends Inert {
          static isSupported() {
            return false;
          }
        },
        clipboard: {},
        desktopCapturer: {},
        dialog: {},
        ipcMain: { handle: () => undefined, removeHandler: () => undefined, on: () => undefined },
        nativeImage: {},
        net: {},
        powerMonitor: { on: () => undefined },
        safeStorage: { isEncryptionAvailable: () => false },
        screen: { getAllDisplays: () => [] },
        session: {},
        shell: { openExternal: async () => undefined },
        systemPreferences: {},
        webContents: { getAllWebContents: () => [] },
      },
    }));
  },
});

const { AttachmentFiles } = await import("../src/backend/attachment-files");
const { AgentService } = await import("../src/backend/agent-service");
const { AgentStore } = await import("../src/backend/agent-store");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { MailboxStore } = await import("../src/backend/mailbox-store");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");
const { SidebarLayoutStore } = await import("../src/backend/sidebar-layout-store");
const { TeamApiServer } = await import("../src/main/team-api-server");
const { TeamStore } = await import("../src/main/team-store");
const { TeamWebRtcBridge } = await import("../src/main/team-webrtc-bridge");
const { TeamWebRtcClientTransport } = await import("../src/main/team-webrtc-client-transport");
const { TeamWebRtcHostPeer } = await import("../src/main/team-webrtc-host-peer");
const WEB_MEDIA_MODULE = "../src/renderer/src/features/web-client/web-attachment-media";

interface WebSummary {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  previewUrl: string;
}
interface WebMedia {
  load(attachment: WebSummary): Promise<boolean>;
  withCopies: { load(attachment: WebSummary): Promise<boolean> };
  dispose(): void;
}
interface WebMediaModule {
  createWebAttachmentMedia(
    remote: {
      download(id: string): Promise<{ name: string; mimeType: string; base64: string }>;
      downloadPreview(id: string): Promise<{ name: string; mimeType: string; base64: string }>;
    },
    hostId: () => string,
    urls: { create(blob: Blob): string; revoke(url: string): void },
    copies: () => boolean,
  ): WebMedia;
}
const webMedia: WebMediaModule = await import(WEB_MEDIA_MODULE);

type Channel = "rpc" | "events" | "files" | "desktop";
type HostPeer = InstanceType<typeof TeamWebRtcHostPeer>;

function median(values: number[]): number {
  const sorted = [...values].sort((left, right) => left - right);
  return sorted[Math.floor(sorted.length / 2)] ?? 0;
}

async function timed(work: () => Promise<unknown>): Promise<number> {
  const started = performance.now();
  await work();
  return Math.round(performance.now() - started);
}

async function pool<T>(items: T[], width: number, work: (item: T) => Promise<unknown>): Promise<void> {
  let next = 0;
  await Promise.all(
    Array.from({ length: width }, async () => {
      for (let item = items[next]; item !== undefined; item = items[next]) {
        next += 1;
        await work(item);
      }
    }),
  );
}

async function untilSettled(path: string): Promise<void> {
  for (;;) {
    const metadata = await stat(path, { bigint: true });
    const changed = Number((metadata.mtimeNs > metadata.ctimeNs ? metadata.mtimeNs : metadata.ctimeNs) / 1_000_000n);
    const remaining = changed + SETTLED_MS - Date.now();
    if (remaining <= 0) return;
    await new Promise((done) => setTimeout(done, remaining));
  }
}

async function localReads() {
  const root = await mkdtemp(join(tmpdir(), "openbot-attachment-bench-local-"));
  try {
    const files = new AttachmentFiles({ userDataPath: join(root, "user-data"), sharedRoot: join(root, "shared") });
    await Effect.runPromise(files.initialize());
    const sources = join(root, "sources");
    await mkdir(sources, { recursive: true });
    const paths: string[] = [];
    for (let index = 0; index < 20; index += 1) {
      const path = join(sources, `photo-${index}.jpg`);
      await writeFile(path, randomBytes(5 * 1024 * 1024));
      paths.push(path);
    }
    const videoPath = join(sources, "clip.mp4");
    await writeFile(videoPath, randomBytes(100 * 1024 * 1024));
    const drafts = await Effect.runPromise(files.prepareDrafts([...paths, videoPath], []));
    const committed = await Effect.runPromise(
      files.commitMessageTransfer(
        "bench-transfer",
        { kind: "user" },
        ["recipient"],
        "bench-message",
        new Date().toISOString(),
        drafts.map((draft) => draft.path),
      ),
    );
    const photos = committed.slice(0, 20);
    const video = committed[20];
    if (!video) throw new Error("The video was not stored.");
    for (const attachment of committed) await untilSettled(attachment.path);
    const passes: number[] = [];
    for (let pass = 0; pass < 3; pass += 1)
      passes.push(
        await timed(() =>
          Promise.all(
            photos.map(async (photo) => {
              const resolved = await Effect.runPromise(files.resolveTransfer(photo));
              if (!resolved) throw new Error("A photo did not resolve.");
              await readFile(resolved.path);
            }),
          ),
        ),
      );
    const videoMs = await timed(async () => {
      for (let piece = 0; piece < 200; piece += 1) {
        const resolved = await Effect.runPromise(files.resolveTransfer(video));
        if (!resolved) throw new Error("The video did not resolve.");
        const handle = await open(resolved.path, "r");
        try {
          await handle.read(Buffer.alloc(PIECE_BYTES), 0, PIECE_BYTES, piece * PIECE_BYTES);
        } finally {
          await handle.close();
        }
      }
    });
    return {
      chat20Photos5MbFirstOpenMs: passes[0] ?? 0,
      chat20Photos5MbReopenMs: median(passes.slice(1)),
      video100MbPlay200PartsMs: videoMs,
    };
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}

class DirectionalLink {
  #free = 0;
  send(bytes: number, deliver: () => void): void {
    const now = performance.now();
    const sent = Math.max(now, this.#free) + bytes / LINK_BYTES_PER_MS;
    this.#free = sent;
    setTimeout(deliver, sent - now + ONE_WAY_MS);
  }
}

function frameBytes(data: string | ArrayBuffer): number {
  return typeof data === "string" ? Buffer.byteLength(data) : data.byteLength;
}

const unused = () => Effect.die(new Error("Not used by this bench."));
const agentBrowser: AgentBrowserHost = {
  listTabs: () => [],
  toolCanUseTab: () => false,
  beginTakeover: unused,
  endTakeover: () => {},
  userControlTabFor: () => null,
  awaitUserControlRelease: unused,
  resolveUploadTarget: unused,
  handleDynamicTool: unused,
  onChanged: () => () => {},
  onControlChanged: () => () => {},
  onDocumentChanged: () => () => {},
  clearControls: () => {},
  endControl: () => {},
  close: () => Effect.void,
  clearAgentSession: () => Effect.void,
  shareTab: () => undefined,
  unshareThread: () => undefined,
  agentTab: () => null,
};
const teamBrowser: TeamApiBrowser = {
  listTabs: () => [],
  getControlState: () => ({ sessions: [] }),
  open: unused,
  activate: unused,
  navigate: unused,
  reload: unused,
  stop: unused,
  clearSiteData: unused,
  answerPermission: unused,
  takeUserControl: unused,
  startTeach: unused,
  stopTeach: () => [],
  releaseUserControl: () => {},
  releaseUserControlHeldBy: () => {},
  releaseUserControlRefused: () => {},
  close: unused,
  capturePreview: unused,
  setVisible: unused,
  getDisplayState: () => ({ tabs: [], activeTabId: null }),
  loadUrl: unused,
  isPrivate: () => false,
  startView: unused,
  dispatchViewInput: unused,
  copyViewSelection: unused,
  answerViewDialog: unused,
  importSignIn: unused,
  answerHttpSignIn: unused,
  changeElementNotes: unused,
  takeElementNotes: unused,
};

async function joinedServer() {
  const root = await mkdtemp(join(tmpdir(), "openbot-attachment-bench-webrtc-"));
  const userData = join(root, "user-data");
  const database = new OpenBotDatabase(userData);
  const agentStore = new AgentStore(userData, join(root, "home"), database);
  const mailbox = new MailboxStore(userData, agentStore.sharedRoot, agentStore.database);
  const sidebar = new SidebarLayoutStore(join(userData, "sidebar-layout.json"));
  const team = new TeamStore(join(userData, "openbot-team-server-v2.json"));
  await runCauseEffect(sidebar.initialize());
  await runCauseEffect(agentStore.initialize());
  await runCauseEffect(mailbox.initialize());
  await runCauseEffect(team.initialize());
  const agents = new AgentService({
    store: agentStore,
    mailbox,
    browser: agentBrowser,
    sidebarLayout: sidebar,
  });
  await runCauseEffect(team.configure("Bench Host", OWNER.username, OWNER.password));
  const ownerId = team.getOwnerMemberId();
  const identity = team.getIdentity();
  if (!ownerId || !identity) throw new Error("The host has no owner.");
  const server = new TeamApiServer({
    store: team,
    agents,
    mailbox,
    browser: teamBrowser,
    sidebarLayout: sidebar,
    appVersion: APP_VERSION,
  });
  const hostPort = await Effect.runPromise(server.start());
  const serverId = identity.serverId;
  const tickets = new Map<string, { sessionId: string; userId: string; clientPublicKey: string }>();
  const toClient = new DirectionalLink();
  const toHost = new DirectionalLink();
  let peerId: string | null = null;
  const peers: HostPeer[] = [];

  class HostBridge extends TeamWebRtcBridge {
    override readonly send = (target: string, channel: Channel, data: string | ArrayBuffer) =>
      Effect.sync(() => {
        if (target === peerId)
          toClient.send(frameBytes(data), () => clientBridge.emit("data", serverId, channel, data));
      });
    override readonly disconnectPeer = () => Effect.void;
  }
  class ClientBridge extends TeamWebRtcBridge {
    override readonly start = () => Effect.void;
    override readonly prepareSignal = () => Effect.void;
    override readonly connect = (input: { peerId: string; token: string }) =>
      Effect.sync(() => queueMicrotask(() => void dial(input.token)));
    override readonly disconnect = () => Effect.void;
    override readonly send = (_hostId: string, channel: Channel, data: string | ArrayBuffer) =>
      Effect.sync(() => {
        const target = peerId;
        if (target) toHost.send(frameBytes(data), () => hostBridge.emit("data", target, channel, data));
      });
  }
  const hostBridge = new HostBridge();
  const clientBridge = new ClientBridge();
  const sessionExpiresAt = Math.floor(Date.now() / 1_000) + 3_600;
  const dial = async (token: string) => {
    const claims = tickets.get(token);
    if (!claims) return;
    peerId = `client-peer-${randomUUID()}`;
    const peer = new TeamWebRtcHostPeer(
      {
        bridge: hostBridge,
        store: team,
        appVersion: APP_VERSION,
        transferDirectory: join(root, "host-transfers"),
        verifyClientTicket: () =>
          Effect.succeed({
            sessionId: claims.sessionId,
            hostId: serverId,
            userId: claims.userId,
            membershipId: ownerId,
            authEpoch: 1,
            sessionExpiresAt,
            role: "owner" as const,
            clientPublicKey: claims.clientPublicKey,
          }),
      },
      { peerId, hostId: serverId, localApiPort: hostPort },
    );
    peers.push(peer);
    await Effect.runPromise(
      peer.incoming({
        hostId: serverId,
        connectionId: randomUUID(),
        sessionId: claims.sessionId,
        userId: claims.userId,
        membershipId: ownerId,
        role: "owner",
        sessionExpiresAt,
      }),
    );
    hostBridge.emit("connected", peerId, HOST_FINGERPRINTS);
    clientBridge.emit("connected", serverId, CLIENT_FINGERPRINTS);
  };
  const accountUserId = `account-${ownerId}`;
  const transport = new TeamWebRtcClientTransport({
    bridge: clientBridge,
    listHosts: () =>
      Effect.succeed([
        {
          hostId: serverId,
          name: identity.serverName,
          logoKey: null,
          devicePublicKey: identity.publicKey,
          keyHandovers: [],
          authEpoch: 1,
          membershipId: ownerId,
          role: "owner" as const,
        },
      ]),
    startSession: (hostId) => Effect.succeed({ sessionId: randomUUID(), hostId, expiresAt: Date.now() + 3_600_000 }),
    issueTicket: (sessionId, clientPublicKey) =>
      Effect.sync(() => {
        const ticket = `ticket-${randomUUID()}`;
        tickets.set(ticket, { sessionId, userId: accountUserId, clientPublicKey });
        return { ticket, expiresAt: Date.now() + 60_000, signalUrl: "wss://signal.invalid/v1/connect" };
      }),
    endSession: () => Effect.void,
    createInvite: unused,
    listInvites: unused,
    previewInvite: unused,
    acceptInvite: unused,
    revokeInvite: unused,
    listMembers: unused,
    updateMember: unused,
    removeMember: unused,
    removeOwnedHost: unused,
    setHostHidden: unused,
    getPrincipalId: () => accountUserId,
    controlPlaneUrl: "https://account.invalid/",
    downloadHostLogo: unused,
    transferDirectory: join(root, "client-transfers"),
  });
  transport.pinHostKey(serverId, identity.publicKey);
  try {
    await runCauseEffect(transport.requestResponse(serverId, TEAM_API_ROUTES.compatibility));
    const store = async (items: { name: string; bytes: Uint8Array }[]) => {
      const stored = [];
      for (let index = 0; index < items.length; index += 10)
        stored.push(
          ...(await runCauseEffect(
            agents.prepareImportedAttachments(
              [],
              items
                .slice(index, index + 10)
                .map((item) => ({ name: item.name, mimeType: "image/jpeg", bytes: item.bytes })),
              { preserveOnRestart: true },
            ),
          )),
        );
      return stored;
    };
    const get = async (path: string) => {
      const answer = await runCauseEffect(transport.requestResponse(serverId, path));
      if (!answer.file) throw new Error(`No file came back for ${path}.`);
      return answer.file.bytes.byteLength;
    };
    const [single] = await store([{ name: "preview.jpg", bytes: randomBytes(100 * 1024) }]);
    if (!single) throw new Error("The preview was not stored.");
    const singleRuns: number[] = [];
    for (let run = 0; run < 5; run += 1) singleRuns.push(await timed(() => get(TEAM_API_ROUTES.attachment(single.id))));
    const chat = await store(
      Array.from({ length: 30 }, (_, index) => ({ name: `p${index}.jpg`, bytes: randomBytes(100 * 1024) })),
    );
    const chatMs = await timed(() => pool(chat, 6, (draft) => get(TEAM_API_ROUTES.attachment(draft.id))));
    const retina = [];
    for (const photo of PHOTOS) {
      const [original, preview] = await store([
        { name: `${photo.name}.jpg`, bytes: randomBytes(photo.originalBytes) },
        { name: `${photo.name}-preview.jpg`, bytes: randomBytes(photo.previewBytes) },
      ]);
      if (!original || !preview) throw new Error("The photo was not stored.");
      retina.push({
        photo: photo.name,
        originalMs: await timed(() => get(TEAM_API_ROUTES.attachment(original.id))),
        previewMs: await timed(() => get(TEAM_API_ROUTES.attachment(preview.id))),
      });
    }
    const [video] = await store([{ name: "clip.mp4", bytes: randomBytes(100 * 1024 * 1024) }]);
    if (!video) throw new Error("The video was not stored.");
    const piecePath = (index: number) =>
      `${TEAM_API_ROUTES.attachment(video.id)}?offset=${index * PIECE_BYTES}&length=${PIECE_BYTES}`;
    const videoFirstPartMs = await timed(() => get(piecePath(0)));
    const video20PartsMs = await timed(() =>
      pool(
        Array.from({ length: 20 }, (_, index) => index + 1),
        2,
        (index) => get(piecePath(index)),
      ),
    );
    return {
      link: { roundTripMs: ROUND_TRIP_MS, megabitsPerSecond: MEGABITS_PER_SECOND },
      onePreview100KbMs: median(singleRuns),
      chat30Previews100KbMs: chatMs,
      retinaSinglePicture: retina,
      videoFirstPartMs,
      video20PartsMs,
    };
  } finally {
    await runCauseEffect(transport.stop()).catch(() => undefined);
    for (const peer of peers) await Effect.runPromise(peer.dispose()).catch(() => undefined);
    await Effect.runPromise(server.stop()).catch(() => undefined);
    await runCauseEffect(agents.stop()).catch(() => undefined);
    database.close();
    await rm(root, { recursive: true, force: true });
  }
}

async function webQueue() {
  const delay = (ms: number) => new Promise((done) => setTimeout(done, ms));
  const file = { name: "file", mimeType: "image/jpeg", base64: Buffer.alloc(1024).toString("base64") };
  const summary = (id: string, mimeType: string): WebSummary => ({
    id,
    name: `${id}.bin`,
    mimeType,
    size: 3 * 1024 * 1024,
    previewUrl: "",
  });
  const media = () =>
    webMedia.createWebAttachmentMedia(
      {
        download: async (id: string) => {
          await delay(id.startsWith("video") ? 3000 : 150);
          return { ...file, mimeType: id.startsWith("video") ? "video/mp4" : "image/jpeg" };
        },
        downloadPreview: async () => {
          await delay(150);
          return file;
        },
      },
      () => "host",
      { create: () => `blob:${randomUUID()}`, revoke: () => undefined },
      () => true,
    );
  const behindVideos = media();
  const videos = [1, 2].map((index) => behindVideos.load(summary(`video-${index}`, "video/mp4")));
  const twelvePreviewsWhileTwoVideosLoadMs = await timed(() =>
    Promise.all(
      Array.from({ length: 12 }, (_, index) => behindVideos.withCopies.load(summary(`photo-${index}`, "image/jpeg"))),
    ),
  );
  await Promise.all(videos);
  behindVideos.dispose();
  const scrolled = media();
  const passed = Array.from({ length: 30 }, (_, index) =>
    scrolled.withCopies.load(summary(`old-${index}`, "image/jpeg")),
  );
  const sixOnScreenPreviewsAfterScrollPast30Ms = await timed(() =>
    Promise.all(
      Array.from({ length: 6 }, (_, index) => scrolled.withCopies.load(summary(`new-${index}`, "image/jpeg"))),
    ),
  );
  await Promise.all(passed);
  scrolled.dispose();
  return { twelvePreviewsWhileTwoVideosLoadMs, sixOnScreenPreviewsAfterScrollPast30Ms };
}

const report = { label, local: await localReads(), joinedServer: await joinedServer(), webQueue: await webQueue() };
mkdirSync(OUT, { recursive: true });
writeFileSync(join(OUT, `${label}.json`), `${JSON.stringify(report, null, 2)}\n`);
process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
process.exit(0);

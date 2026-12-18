import type { AvatarSignal, createAvatarStream, MeetAvatar } from "./meet-avatar-stream";

export function installMeetListener(
  origin: string,
  path: string,
  avatar: MeetAvatar | null,
  createStream: typeof createAvatarStream,
) {
  if (location.origin !== origin || location.pathname !== path || window !== window.top) return;
  const audio = new AudioContext({ sampleRate: 48000 });
  const camera = { deviceId: "openbot-avatar", groupId: "openbot-call", kind: "videoinput", label: "OpenBot" };
  if (avatar) {
    const query = navigator.permissions.query.bind(navigator.permissions);
    const virtualCamera = Object.assign(new EventTarget(), { name: "camera", state: "granted", onchange: null });
    Object.defineProperty(navigator.permissions, "query", {
      value: async (request: PermissionDescriptor) => (request.name === "camera" ? virtualCamera : query(request)),
    });
  }
  const signal: AvatarSignal = { level: 0, thinking: false };
  const cameraTracks = new Set<string>();
  let stream: Promise<MediaStream> | undefined;
  const video = async (face: MeetAvatar) => {
    const avatarStream = await createStream(face, signal);
    window.addEventListener("pagehide", avatarStream.stop, { once: true });
    return avatarStream.stream;
  };
  const hiddenDevice = (kind: MediaDeviceKind) => ({ deviceId: "", groupId: "", kind, label: "" });
  Object.defineProperties(navigator.mediaDevices, {
    enumerateDevices: {
      value: async () => [
        hiddenDevice("audioinput"),
        avatar ? { ...camera, toJSON: () => camera } : hiddenDevice("videoinput"),
        { deviceId: "default", groupId: "openbot-call", kind: "audiooutput", label: "OpenBot" },
      ],
    },
    getUserMedia: {
      value: async (constraints: MediaStreamConstraints) => {
        if (!avatar || !constraints?.video) throw new DOMException("Device unavailable", "NotAllowedError");
        stream ??= video(avatar);
        const copy = (await stream).clone();
        for (const track of copy.getVideoTracks()) cameraTracks.add(track.id);
        return copy;
      },
    },
  });
  const block = 1024;
  const segments: { chunks: Float32Array[]; speaker: string | null; gap?: boolean }[] = [];
  function sampleSpeakers(speakers: Map<string, { name: string; samples: number }>) {
    const tiles = document.querySelectorAll<HTMLElement>("[data-participant-id][data-tile-media-id]");
    for (const tile of tiles) {
      const meter = tile.querySelector('[jsname="QgSmzd"]:is(.HX2H7,.OgVli,.Oaajhc,.wEsLMd)');
      if (!meter) continue;
      const id = tile.dataset.participantId;
      if (!id) continue;
      const name = tile.querySelector("span.notranslate")?.textContent?.trim() ?? "";
      const previous = speakers.get(id);
      speakers.set(id, { name, samples: (previous?.samples ?? 0) + 1 });
    }
  }
  let recording = false;
  let processing: string | null | undefined;
  const tracks = new Map<MediaStreamTrack, { flush: () => void; speaking: (name: string) => boolean }>();
  const sameSpeaker = (speaker: string | null, name: string) =>
    !speaker || speaker.toLowerCase() === name.toLowerCase();
  const pendingSpeech = (name: string) =>
    (processing !== undefined && sameSpeaker(processing, name)) ||
    segments.some(({ speaker }) => sameSpeaker(speaker, name)) ||
    [...tracks.values()].some((track) => track.speaking(name));
  const players = new Set<HTMLAudioElement>();
  function listen(track: MediaStreamTrack) {
    if (track.kind !== "audio" || tracks.has(track)) return;
    const speakers = new Map<string, { name: string; samples: number }>();
    let chunks: Float32Array[] = [];
    let voiced = 0;
    let quiet = 0;
    function flush() {
      if (voiced >= 5) {
        const last = segments.at(-1);
        if (segments.length >= 8 && last) last.gap = true;
        else {
          const [only] = speakers.values();
          const speaker = speakers.size === 1 && only && only.samples >= 2 ? only.name : null;
          segments.push({ chunks, speaker });
        }
      }
      speakers.clear();
      chunks = [];
      voiced = 0;
      quiet = 0;
    }
    tracks.set(track, {
      flush,
      speaking: (name) =>
        voiced >= 3 && (!speakers.size || [...speakers.values()].some((speaker) => sameSpeaker(speaker.name, name))),
    });
    const playout = new Audio();
    playout.srcObject = new MediaStream([track]);
    players.add(playout);
    void playout.play().catch(() => undefined);
    const input = audio.createMediaStreamSource(new MediaStream([track]));
    const meter = audio.createScriptProcessor(block, 1, 1);
    meter.onaudioprocess = (event) => {
      if (!recording) return;
      const data = event.inputBuffer.getChannelData(0);
      let power = 0;
      for (const sample of data) power += sample * sample;
      chunks.push(data.slice());
      const loudness = Math.sqrt(power / data.length);
      signal.level = Math.max(signal.level, Math.min(1, loudness * 10));
      if (loudness > 0.01) {
        voiced++;
        quiet = 0;
      } else if (voiced === 0) {
        if (chunks.length > 10) chunks.shift();
      } else quiet++;
      if (meet && voiced > 0 && quiet < 12 && (voiced + quiet) % 4 === 0) sampleSpeakers(speakers);
      if (quiet >= 40 || chunks.length >= 450) flush();
    };
    input.connect(meter).connect(audio.destination);
    track.addEventListener(
      "ended",
      () => {
        flush();
        input.disconnect();
        players.delete(playout);
        playout.srcObject = null;
        meter.disconnect();
        tracks.delete(track);
      },
      { once: true },
    );
  }
  const meet = origin === "https://meet.google.com";
  const seenMessages = new Set<string>();
  const chatButton = 'button[aria-label="Chat with everyone"],button[aria-label="In-call messages"]';
  function openChat() {
    const button = document.querySelector<HTMLButtonElement>(chatButton);
    if (button && !button.disabled && button.getAttribute("aria-expanded") !== "true") button.click();
  }
  let selfId = "";
  let guestName = "";
  let sawOthers = false;
  const ambiguousNames = new Set<string>();
  function tileCount() {
    const tiles = document.querySelectorAll<HTMLElement>("[data-participant-id][data-tile-media-id]");
    const ids = new Set<string>();
    const named = new Set<string>();
    const labels = new Map<string, string>();
    ambiguousNames.clear();
    for (const tile of tiles) {
      const id = tile.dataset.participantId;
      if (!id) continue;
      ids.add(id);
      const label = tile.querySelector("span.notranslate")?.textContent?.trim() ?? "";
      if (guestName && label === guestName) named.add(id);
      if (label && label.length <= 100) {
        const name = label.toLowerCase();
        if (labels.has(name) && labels.get(name) !== id) ambiguousNames.add(name);
        labels.set(name, id);
      }
      const localCamera = [...tile.querySelectorAll("video")].some(
        ({ srcObject }) =>
          srcObject instanceof MediaStream && srcObject.getVideoTracks().some((track) => cameraTracks.has(track.id)),
      );
      if (
        localCamera ||
        tile.dataset.isSelf === "true" ||
        /^(?:You|.+ \(You\))$/iu.test(label) ||
        tile.querySelector('[aria-label="More options for your tile"]')
      )
        selfId = id;
    }
    if (ids.size > 1) {
      sawOthers = true;
      if (!selfId && named.size === 1) selfId = [...named][0] ?? "";
    }
    if (ids.size === 1 && sawOthers && ids.has(selfId)) return 1;
    return ids.size > 1 ? ids.size : null;
  }
  function participantCount() {
    const fallback = tileCount();
    for (const button of document.querySelectorAll<HTMLElement>('[role="button"][aria-expanded],button[aria-label]')) {
      const count =
        /^People\s*(\d+)$/iu.exec(button.textContent.trim())?.[1] ??
        /^(?:People|Show everyone)\s*\(?(\d+)\)?$/iu.exec(button.ariaLabel ?? "")?.[1];
      if (count && button.clientHeight) {
        const people = Number(count);
        if (people > 1) sawOthers = true;
        return people;
      }
    }
    return fallback;
  }
  function* unreadMessages() {
    for (const row of document.querySelectorAll<HTMLElement>("div[data-message-id]")) {
      const id = row.dataset.messageId;
      if (!id || seenMessages.has(id)) continue;
      const header = row.parentElement?.previousElementSibling;
      const name = header?.querySelector('[jsname="biJjHb"]')?.previousElementSibling?.textContent?.trim();
      const text = row.querySelector<HTMLElement>('[jsname="dTKtvb"]')?.innerText.trim();
      if (!text || !name || id.length > 512) continue;
      yield { id, name: name.slice(0, 100), text: text.slice(0, 8000) };
    }
  }
  const dispatching = new Set<string>();
  function pendingChat(name: string) {
    if (dispatching.has(name.toLowerCase())) return true;
    for (const message of unreadMessages()) {
      if (message.name.toLowerCase() === name.toLowerCase()) return true;
    }
    return false;
  }
  function room() {
    dispatching.clear();
    const messages = [];
    for (const message of unreadMessages()) {
      dispatching.add(message.name.toLowerCase());
      seenMessages.add(message.id);
      messages.push(message);
      if (messages.length === 50) break;
    }
    return {
      present: !!document.querySelector('[aria-label="Leave call"]'),
      people: participantCount(),
      ambiguousNames: [...ambiguousNames],
      messages,
    };
  }
  if (meet) {
    const outputs = new Map<BaseAudioContext, MediaStreamAudioDestinationNode>();
    const connect = AudioNode.prototype.connect;
    Object.defineProperty(AudioNode.prototype, "connect", {
      value: function (this: AudioNode, dest: AudioNode | AudioParam, outputIndex = 0, inputIndex = 0) {
        const send = connect.bind(this);
        if (dest instanceof AudioParam) return send(dest, outputIndex);
        const result = send(dest, outputIndex, inputIndex);
        if (dest instanceof AudioDestinationNode && this.context !== audio && this.context instanceof AudioContext) {
          let out = outputs.get(this.context);
          if (!out) {
            out = this.context.createMediaStreamDestination();
            outputs.set(this.context, out);
            for (const track of out.stream.getAudioTracks()) listen(track);
          }
          send(out, outputIndex);
        }
        return result;
      },
    });
  }
  const peers = new Set<RTCPeerConnection>();
  const NativePeer = window.RTCPeerConnection;
  window.RTCPeerConnection = class extends NativePeer {
    constructor(configuration?: RTCConfiguration) {
      super(configuration);
      peers.add(this);
      if (!meet) this.addEventListener("track", (event) => listen(event.track));
      this.addEventListener("connectionstatechange", () => {
        if (this.connectionState === "closed") peers.delete(this);
      });
    }
  };

  async function next() {
    const segment = segments.shift();
    processing = segment?.speaker;
    if (!segment) return null;
    const { chunks, speaker } = segment;
    const samples = chunks.length * block;
    const render = new OfflineAudioContext(1, Math.ceil(samples / 3), 16000);
    const input = render.createBuffer(1, samples, 48000);
    for (const [i, chunk] of chunks.entries()) input.getChannelData(0).set(chunk, i * block);
    const source = render.createBufferSource();
    source.buffer = input;
    source.connect(render.destination);
    source.start();
    const data = (await render.startRendering()).getChannelData(0);
    const pcm = Int16Array.from(data, (n) => Math.max(-32768, Math.min(32767, n * 32768))).buffer;
    return { pcm, speaker, gap: segment.gap === true };
  }

  Object.defineProperty(window, "openbotListener", {
    value: {
      resume: async () => {
        await audio.resume();
        for (const player of players) void player.play().catch(() => undefined);
      },
      start: (name = "") => {
        guestName = name;
        recording = true;
        if (meet) openChat();
      },
      room,
      openChat,
      participantCount,
      thinking: (active: boolean) => {
        signal.thinking = active;
      },
      next,
      switchModel: () => {
        if (!recording) return null;
        for (const track of tracks.values()) track.flush();
        return segments.length;
      },
      pendingSpeech,
      pendingChat,
      stop: () => {
        recording = false;
        for (const track of tracks.values()) track.flush();
      },
      avatarVisible: async () => {
        for (const peer of peers) {
          const stats = await peer.getStats();
          for (const row of stats.values()) {
            if (row.type === "outbound-rtp" && row.kind === "video" && row.framesEncoded > 0 && row.bytesSent > 0)
              return true;
          }
        }
        return false;
      },
      silent: async () => {
        for (const peer of peers) {
          if (peer.getSenders().some(({ track }) => track?.kind === "audio" && track.enabled)) return false;
          const stats = await peer.getStats();
          for (const stat of stats.values()) {
            if (stat.type === "outbound-rtp" && stat.kind === "audio" && stat.bytesSent > 0) return false;
          }
        }
        return true;
      },
      connected: () =>
        audio.state === "running" &&
        [...peers].some(
          (peer) =>
            peer.connectionState === "connected" &&
            peer
              .getReceivers()
              .some(({ track }) => track?.kind === "audio" && track.enabled && track.readyState === "live"),
        ),
    },
  });
}

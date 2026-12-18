export function installOrganizer(origin: string, play: typeof playRoomAudio) {
  if (location.origin !== origin || window !== window.top) return;
  const audio = new AudioContext({ sampleRate: 48000 });
  const microphone = audio.createMediaStreamDestination();
  microphone.channelCount = 1;
  const descriptor = {
    deviceId: "default",
    groupId: "openbot-call",
    kind: "audioinput",
    label: "OpenBot test microphone",
  } as const;
  const output = { ...descriptor, kind: "audiooutput", label: "OpenBot test speaker" };
  const query = navigator.permissions.query.bind(navigator.permissions);
  const microphonePermission = Object.assign(new EventTarget(), {
    name: "microphone",
    state: "granted",
    onchange: null,
  });
  Object.defineProperty(navigator.permissions, "query", {
    value: async (request: PermissionDescriptor) =>
      request.name === "microphone" ? microphonePermission : query(request),
  });
  Object.defineProperties(navigator.mediaDevices, {
    enumerateDevices: {
      value: async () => [
        { ...descriptor, toJSON: () => descriptor },
        { ...output, toJSON: () => output },
      ],
    },
    getUserMedia: {
      value: async (constraints: MediaStreamConstraints) => {
        if (!constraints?.audio) throw new DOMException("Device unavailable", "NotAllowedError");
        return microphone.stream.clone();
      },
    },
  });

  const peers = new Set<RTCPeerConnection>();
  const NativePeer = window.RTCPeerConnection;
  window.RTCPeerConnection = class extends NativePeer {
    constructor(configuration?: RTCConfiguration) {
      super(configuration);
      peers.add(this);
    }
  };
  Object.assign(window, {
    openbotCallTest: {
      resume: () => audio.resume(),
      receivedVideo: async () => {
        for (const peer of peers) {
          const stats = await peer.getStats();
          for (const row of stats.values()) {
            if (row.type === "inbound-rtp" && row.kind === "video" && row.framesDecoded > 0)
              return { fps: row.framesPerSecond ?? null, decoded: row.framesDecoded };
          }
        }
        return null;
      },
      receivedFrame: async () => {
        for (const peer of peers) {
          for (const { track } of peer.getReceivers()) {
            if (track.kind !== "video" || track.readyState !== "live" || track.muted) continue;
            const video = document.createElement("video");
            video.muted = true;
            video.srcObject = new MediaStream([track]);
            const loaded = new Promise((resolve) => video.addEventListener("loadeddata", resolve, { once: true }));
            void video.play().catch(() => undefined);
            const ready = await Promise.race([
              loaded.then(() => true),
              new Promise<false>((resolve) => setTimeout(resolve, 2000, false)),
            ]);
            if (!ready) {
              video.srcObject = null;
              continue;
            }
            const canvas = document.createElement("canvas");
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
            canvas.getContext("2d")?.drawImage(video, 0, 0);
            video.srcObject = null;
            if (canvas.width && canvas.height) return canvas.toDataURL("image/png");
          }
        }
        return null;
      },
      connected: () =>
        [...peers].some(
          (peer) =>
            peer.connectionState === "connected" &&
            peer.getSenders().some(({ track }) => track?.kind === "audio" && track.enabled),
        ),
      playFixture: (wav: string) => play(wav, audio, microphone),
    },
  });
}

export async function connectLocalPeer(offer?: RTCSessionDescriptionInit) {
  const peer = new RTCPeerConnection();
  if (offer) {
    await peer.setRemoteDescription(offer);
    const video = await navigator.mediaDevices.getUserMedia({ video: true });
    for (const track of video.getVideoTracks()) peer.addTrack(track, video);
  } else {
    peer.addTransceiver("video", { direction: "recvonly" });
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    for (const track of stream.getTracks()) peer.addTrack(track, stream);
    Object.assign(window, { answerCallTest: (answer: RTCSessionDescriptionInit) => peer.setRemoteDescription(answer) });
  }
  const gathering = new Promise<void>((resolve) => {
    peer.onicecandidate = ({ candidate }) => {
      if (!candidate) resolve();
    };
  });
  await peer.setLocalDescription();
  await gathering;
  return peer.localDescription?.toJSON();
}

export async function playRoomAudio(wav: string, audio: AudioContext, target: AudioNode) {
  await audio.resume();
  const bytes = Uint8Array.from(atob(wav), (byte) => byte.charCodeAt(0));
  const source = audio.createBufferSource();
  source.buffer = await audio.decodeAudioData(bytes.buffer);
  source.connect(target);
  await new Promise<void>((resolve) => {
    source.onended = () => resolve();
    source.start();
  });
  source.disconnect();
}

export function localMeetingPage(play: typeof playRoomAudio) {
  const room = new AudioContext({ sampleRate: 48000 });
  Object.assign(window, { openbotCallTest: { playFixture: (wav: string) => play(wav, room, room.destination) } });
  const field = document.querySelector("textarea");
  const send = document.querySelector<HTMLButtonElement>("#send");
  if (field && send) {
    const posted: string[] = [];
    send.addEventListener("click", () => {
      posted.push(field.value);
      field.value = "";
    });
    const addChat = (name: string, text: string) => {
      const row = document.createElement("section");
      row.innerHTML =
        '<header><span></span><i jsname="biJjHb"></i></header><aside><div data-message-id><p jsname="dTKtvb"></p></div></aside>';
      const label = row.querySelector("span");
      const message = row.querySelector("div");
      const body = row.querySelector("p");
      if (!label || !message || !body) return;
      label.textContent = name;
      message.dataset.messageId = crypto.randomUUID();
      body.textContent = text;
      document.body.append(row);
    };
    Object.assign(window, { posted, addChat });
  }
  const button = document.querySelector("button");
  const people = document.querySelector("#people");
  if (!button || !people) return;
  button.addEventListener("click", () => {
    if (button.ariaLabel === "Leave call") {
      document.body.textContent = "You left the meeting";
      return;
    }
    button.ariaLabel = "Leave call";
    button.textContent = "Leave call";
    people.ariaLabel = "People 2";
    people.textContent = "People 2";
  });
}

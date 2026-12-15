import { describe, expect, it } from "vitest";
import {
  encodeTeamWebRtcPayload,
  nextFileFramePacing,
  TEAM_WEBRTC_FILE_FRAME_BYTES,
  TEAM_WEBRTC_FILE_LOW_BYTES,
  TEAM_WEBRTC_FILE_QUEUE_BYTES,
  TeamWebRtcPayloadDecoder,
} from "./team-webrtc-framing";

// The file transfer sends each attachment as 60 KiB chunks (src/main/team-webrtc-file-transfer.ts).
const FILE_CHUNK_BYTES = 60 * 1024;
const ATTACHMENT_BYTES = 2_639_199;

function payload(byteLength: number): ArrayBuffer {
  const bytes = new Uint8Array(byteLength);
  for (let index = 0; index < byteLength; index += 1) bytes[index] = (index * 31 + 7) & 0xff;
  return bytes.buffer;
}

function binaryFrame(frame: string | ArrayBuffer): ArrayBuffer {
  if (typeof frame === "string") throw new Error("Expected a binary frame.");
  return frame;
}

describe("WebRTC file frame pacing", () => {
  it("sends the first frame at once and spaces the next ones at about 3 MiB/s", () => {
    const first = nextFileFramePacing(0, 1_000, TEAM_WEBRTC_FILE_FRAME_BYTES);
    expect(first.delayMs).toBe(0);
    const second = nextFileFramePacing(first.nextSendAt, 1_000, TEAM_WEBRTC_FILE_FRAME_BYTES);
    expect(second.delayMs).toBeCloseTo(first.nextSendAt - 1_000, 6);
    expect(second.delayMs).toBeGreaterThan(5);
    expect(second.delayMs).toBeLessThan(6);
  });

  it("gives no burst credit after a stall", () => {
    const afterStall = nextFileFramePacing(10, 5_000, TEAM_WEBRTC_FILE_FRAME_BYTES);
    expect(afterStall.delayMs).toBe(0);
    const next = nextFileFramePacing(afterStall.nextSendAt, 5_000, TEAM_WEBRTC_FILE_FRAME_BYTES);
    expect(next.delayMs).toBeGreaterThan(5);
  });

  it("paces a 2.6 MB attachment, sent as 60 KiB chunks, to well under a second", () => {
    let nextSendAt = 0;
    let clock = 0;
    let frameCount = 0;
    for (let offset = 0; offset < ATTACHMENT_BYTES; offset += FILE_CHUNK_BYTES) {
      const chunk = payload(Math.min(FILE_CHUNK_BYTES, ATTACHMENT_BYTES - offset));
      for (const frame of encodeTeamWebRtcPayload(chunk, TEAM_WEBRTC_FILE_FRAME_BYTES)) {
        const pacing = nextFileFramePacing(nextSendAt, clock, binaryFrame(frame).byteLength);
        clock += pacing.delayMs;
        nextSendAt = pacing.nextSendAt;
        frameCount += 1;
      }
    }
    expect(frameCount).toBeGreaterThan(160);
    expect(clock).toBeGreaterThan(700);
    expect(clock).toBeLessThan(1_000);
  });

  it("keeps the files channel queue above its low-water mark", () => {
    expect(TEAM_WEBRTC_FILE_LOW_BYTES).toBeLessThan(TEAM_WEBRTC_FILE_QUEUE_BYTES);
    expect(TEAM_WEBRTC_FILE_FRAME_BYTES).toBeLessThanOrEqual(TEAM_WEBRTC_FILE_LOW_BYTES);
  });
});

describe("WebRTC file framing at 16 KiB", () => {
  it("splits a 60 KiB file chunk into frames of at most 16 KiB that decode to the same bytes", () => {
    const source = payload(FILE_CHUNK_BYTES);
    const frames = encodeTeamWebRtcPayload(source, TEAM_WEBRTC_FILE_FRAME_BYTES);
    expect(frames.length).toBe(4);
    for (const frame of frames) {
      expect(frame).toBeInstanceOf(ArrayBuffer);
      expect(binaryFrame(frame).byteLength).toBeLessThanOrEqual(TEAM_WEBRTC_FILE_FRAME_BYTES);
    }
    const decoder = new TeamWebRtcPayloadDecoder();
    let result: string | ArrayBuffer | undefined;
    for (const [index, frame] of frames.entries()) {
      result = decoder.push(frame, 0);
      if (index < frames.length - 1) expect(result).toBeUndefined();
    }
    expect(result).toBeInstanceOf(ArrayBuffer);
    if (result === undefined) throw new Error("Expected a decoded payload.");
    expect(new Uint8Array(binaryFrame(result))).toEqual(new Uint8Array(source));
  });

  it("leaves short control messages as one unframed string", () => {
    const control = JSON.stringify({ type: "file-ack", id: "a", offset: 16_384 });
    expect(encodeTeamWebRtcPayload(control, TEAM_WEBRTC_FILE_FRAME_BYTES)).toEqual([control]);
  });
});

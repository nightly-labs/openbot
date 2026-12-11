import { deflateSync, Inflate } from "fflate";
import { TEAM_PROTOCOL_V2_MAX_JSON_FRAME_BYTES } from "./webrtc-framing";

export const FRAME_DEFLATE_CAPABILITY = "frame-deflate-v1";

export const FRAME_DEFLATE_MIN_BYTES = 1024;

export const FRAME_DEFLATE_MAX_INFLATED_BYTES = TEAM_PROTOCOL_V2_MAX_JSON_FRAME_BYTES;

const INFLATE_INPUT_SLICE_BYTES = 1024;

export function deflateTeamFrame(bytes: Uint8Array): Uint8Array<ArrayBuffer> {
  return deflateSync(bytes, { level: 6 });
}

export function inflateTeamFrame(
  compressed: Uint8Array,
  maximumBytes = FRAME_DEFLATE_MAX_INFLATED_BYTES,
): Uint8Array<ArrayBuffer> {
  const parts: Uint8Array[] = [];
  let total = 0;
  let finished = false;
  const stream = new Inflate((data, final) => {
    total += data.byteLength;
    if (total > maximumBytes) throw new Error("The compressed WebRTC payload is larger than the protocol limit.");
    if (data.byteLength > 0) parts.push(data);
    if (final) finished = true;
  });
  try {
    for (let offset = 0; offset < compressed.byteLength; offset += INFLATE_INPUT_SLICE_BYTES) {
      const end = Math.min(compressed.byteLength, offset + INFLATE_INPUT_SLICE_BYTES);
      stream.push(compressed.subarray(offset, end), end === compressed.byteLength);
    }
  } catch (error) {
    if (total > maximumBytes) throw error;
    throw new Error("The compressed WebRTC payload is invalid.");
  }
  if (!finished) throw new Error("The compressed WebRTC payload is invalid.");
  const result = new Uint8Array(total);
  let position = 0;
  for (const part of parts) {
    result.set(part, position);
    position += part.byteLength;
  }
  return result;
}

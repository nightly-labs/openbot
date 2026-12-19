import { createRequire } from "node:module";
import { parentPort } from "node:worker_threads";

interface ImageInfo {
  width: number;
  height: number;
  componentCount: number;
}

interface Codec {
  JPEGDecoder: new () => {
    getEncodedBuffer(length: number): Uint8Array;
    decode(): void;
    getFrameInfo(): ImageInfo;
    getDecodedBuffer(): Uint8Array;
    delete(): void;
  };
  JPEGEncoder: new () => {
    setProgressive(value: number): void;
    setSubSampling(value: number): void;
    setQuality(value: number): void;
    getDecodedBuffer(info: ImageInfo): Uint8Array;
    encode(): void;
    getEncodedBuffer(): Uint8Array;
    delete(): void;
  };
}

const require = createRequire(import.meta.url);
const loadCodec: () => Promise<Codec> = require("@cornerstonejs/codec-libjpeg-turbo-8bit/wasmjs");

function halve(source: Uint8Array, target: Uint8Array, info: ImageInfo): void {
  const data = new DataView(source.buffer, source.byteOffset, source.byteLength);
  const channels = info.componentCount;
  const stride = info.width * channels;
  let index = 0;
  for (let y = 0; y + 1 < info.height; y += 2) {
    for (let x = 0; x + 1 < info.width; x += 2) {
      for (let c = 0; c < channels; c++) {
        const i = y * stride + x * channels + c;
        target[index++] =
          (data.getUint8(i) +
            data.getUint8(i + channels) +
            data.getUint8(i + stride) +
            data.getUint8(i + stride + channels)) >>
          2;
      }
    }
  }
}

function fitBrowserFrame(codec: Codec, image: Uint8Array, limit: number): Uint8Array<ArrayBuffer> | null {
  const decoder = new codec.JPEGDecoder();
  try {
    decoder.getEncodedBuffer(image.byteLength).set(image);
    decoder.decode();
    const info = decoder.getFrameInfo();
    for (const [quality, scale] of [
      [60, 1],
      [40, 1],
      [40, 2],
    ] as const) {
      const encoder = new codec.JPEGEncoder();
      try {
        encoder.setProgressive(0);
        encoder.setSubSampling(2);
        encoder.setQuality(quality);
        const pixels = encoder.getDecodedBuffer({
          ...info,
          width: Math.floor(info.width / scale),
          height: Math.floor(info.height / scale),
        });
        if (scale === 1) pixels.set(decoder.getDecodedBuffer());
        else halve(decoder.getDecodedBuffer(), pixels, info);
        encoder.encode();
        const result = encoder.getEncodedBuffer();
        if (result.byteLength > 0 && result.byteLength <= limit) return new Uint8Array(result);
      } finally {
        encoder.delete();
      }
    }
    return null;
  } finally {
    decoder.delete();
  }
}

void loadCodec().then((codec) => {
  parentPort?.on("message", ({ image, limit }: { image: Uint8Array; limit: number }) => {
    const bytes = fitBrowserFrame(codec, image, limit);
    parentPort?.postMessage(bytes, bytes ? [bytes.buffer] : []);
  });
});

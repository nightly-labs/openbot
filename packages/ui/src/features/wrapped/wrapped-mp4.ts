export interface Mp4Sample {
  data: Uint8Array<ArrayBuffer>;
  key: boolean;
}

export interface Mp4Track {
  width: number;
  height: number;
  framesPerSecond: number;
  decoderConfig: Uint8Array<ArrayBuffer>;
  samples: readonly Mp4Sample[];
}

type Part = Uint8Array | number[];

const MOVIE_TIMESCALE = 1_000;
const MEDIA_TIMESCALE = 30_000;
const IDENTITY_MATRIX = [0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000];

function u8(value: number): number[] {
  return [value & 0xff];
}

function u16(value: number): number[] {
  return [(value >>> 8) & 0xff, value & 0xff];
}

function u32(value: number): number[] {
  return [(value >>> 24) & 0xff, (value >>> 16) & 0xff, (value >>> 8) & 0xff, value & 0xff];
}

function ascii(text: string): number[] {
  return Array.from(text, (character) => character.charCodeAt(0));
}

function zeros(count: number): number[] {
  return new Array<number>(count).fill(0);
}

function join(parts: readonly Part[]): Uint8Array<ArrayBuffer> {
  const size = parts.reduce((total, part) => total + part.length, 0);
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const part of parts) {
    bytes.set(part, offset);
    offset += part.length;
  }
  return bytes;
}

function box(type: string, ...parts: Part[]): Uint8Array<ArrayBuffer> {
  const body = join(parts);
  return join([u32(body.length + 8), ascii(type), body]);
}

function fullBox(type: string, version: number, flags: number, ...parts: Part[]): Uint8Array<ArrayBuffer> {
  return box(type, u8(version), u32(flags).slice(1), ...parts);
}

function matrix(): number[] {
  return IDENTITY_MATRIX.flatMap(u32);
}

function sampleTable(track: Mp4Track, chunkOffset: number, frameDuration: number): Uint8Array {
  const keys = track.samples.flatMap((sample, index) => (sample.key ? [index + 1] : []));
  const avc1 = box(
    "avc1",
    zeros(6),
    u16(1),
    zeros(16),
    u16(track.width),
    u16(track.height),
    u32(0x480000),
    u32(0x480000),
    zeros(4),
    u16(1),
    zeros(32),
    u16(0x18),
    u16(0xffff),
    box("avcC", track.decoderConfig),
  );
  return box(
    "stbl",
    fullBox("stsd", 0, 0, u32(1), avc1),
    fullBox("stts", 0, 0, u32(1), u32(track.samples.length), u32(frameDuration)),
    fullBox("stss", 0, 0, u32(keys.length), keys.flatMap(u32)),
    fullBox("stsc", 0, 0, u32(1), u32(1), u32(track.samples.length), u32(1)),
    fullBox(
      "stsz",
      0,
      0,
      u32(0),
      u32(track.samples.length),
      track.samples.flatMap((sample) => u32(sample.data.length)),
    ),
    fullBox("stco", 0, 0, u32(1), u32(chunkOffset)),
  );
}

function movie(track: Mp4Track, chunkOffset: number): Uint8Array {
  const frameDuration = MEDIA_TIMESCALE / track.framesPerSecond;
  const mediaDuration = track.samples.length * frameDuration;
  const movieDuration = Math.round((mediaDuration * MOVIE_TIMESCALE) / MEDIA_TIMESCALE);
  return box(
    "moov",
    fullBox(
      "mvhd",
      0,
      0,
      zeros(8),
      u32(MOVIE_TIMESCALE),
      u32(movieDuration),
      u32(0x10000),
      u16(0x100),
      zeros(10),
      matrix(),
      zeros(24),
      u32(2),
    ),
    box(
      "trak",
      fullBox(
        "tkhd",
        0,
        3,
        zeros(8),
        u32(1),
        zeros(4),
        u32(movieDuration),
        zeros(16),
        matrix(),
        u32(track.width * 0x10000),
        u32(track.height * 0x10000),
      ),
      box(
        "mdia",
        fullBox("mdhd", 0, 0, zeros(8), u32(MEDIA_TIMESCALE), u32(mediaDuration), u16(0x55c4), zeros(2)),
        fullBox("hdlr", 0, 0, zeros(4), ascii("vide"), zeros(12), ascii("VideoHandler"), zeros(1)),
        box(
          "minf",
          fullBox("vmhd", 0, 1, zeros(8)),
          box("dinf", fullBox("dref", 0, 0, u32(1), fullBox("url ", 0, 1))),
          sampleTable(track, chunkOffset, frameDuration),
        ),
      ),
    ),
  );
}

export function writeMp4(track: Mp4Track): Blob {
  const fileType = box("ftyp", ascii("isom"), u32(0x200), ascii("isomiso2avc1mp41"));
  const mediaSize = track.samples.reduce((total, sample) => total + sample.data.length, 0);
  const placeholder = movie(track, 0);
  const chunkOffset = fileType.length + placeholder.length + 8;
  const header = join([fileType, movie(track, chunkOffset), u32(mediaSize + 8), ascii("mdat")]);
  return new Blob([header, ...track.samples.map((sample) => sample.data)], { type: "video/mp4" });
}

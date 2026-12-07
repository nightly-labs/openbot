import { type ImageSize, knownImageSize } from "../image-size";
import { type DynamicRecord, isDynamicRecord, isNumber, isString } from "../runtime-values";
import { type AttachmentThumbhashLookup, isAttachmentThumbhash } from "./attachment-thumbhash-v1";
import { decodeTeamProtocolV2Json } from "./webrtc-framing";

export const TEAM_ATTACHMENT_DIMENSIONS_CAPABILITY = "attachment-dimensions-v1";

export type AttachmentSizeLookup = (attachmentIds: ReadonlySet<string>) => ReadonlyMap<string, ImageSize>;

const MAXIMUM_DEPTH = 12;

interface AttachmentFacts {
  sizes: Map<string, ImageSize>;
  thumbhashes: Map<string, string>;
}

interface MissingFacts {
  sizes: Set<string>;
  thumbhashes: Set<string>;
}

function imageAttachmentId(value: DynamicRecord): string | null {
  return isString(value.id) &&
    value.kind === "image" &&
    isString(value.mimeType) &&
    isString(value.previewKind) &&
    isNumber(value.size)
    ? value.id
    : null;
}

function collect(value: unknown, into: AttachmentFacts, missing: MissingFacts, depth: number): void {
  if (depth > MAXIMUM_DEPTH) return;
  if (Array.isArray(value)) {
    for (const item of value) collect(item, into, missing, depth + 1);
    return;
  }
  if (!isDynamicRecord(value)) return;
  const id = imageAttachmentId(value);
  if (id !== null && !into.sizes.has(id)) {
    const size = knownImageSize(value);
    if (size) {
      into.sizes.set(id, size);
      missing.sizes.delete(id);
    } else missing.sizes.add(id);
  }
  if (id !== null && !into.thumbhashes.has(id)) {
    if (isAttachmentThumbhash(value.thumbhash)) {
      into.thumbhashes.set(id, value.thumbhash);
      missing.thumbhashes.delete(id);
    } else missing.thumbhashes.add(id);
  }
  for (const child of Object.values(value)) collect(child, into, missing, depth + 1);
}

function factsIn(
  source: unknown,
  sizeOf: AttachmentSizeLookup | undefined,
  thumbhashOf: AttachmentThumbhashLookup | undefined,
): AttachmentFacts {
  const facts: AttachmentFacts = { sizes: new Map(), thumbhashes: new Map() };
  const missing: MissingFacts = { sizes: new Set(), thumbhashes: new Set() };
  collect(source, facts, missing, 0);
  if (sizeOf && missing.sizes.size > 0) for (const [id, size] of sizeOf(missing.sizes)) facts.sizes.set(id, size);
  if (thumbhashOf && missing.thumbhashes.size > 0)
    for (const [id, thumbhash] of thumbhashOf(missing.thumbhashes))
      if (isAttachmentThumbhash(thumbhash)) facts.thumbhashes.set(id, thumbhash);
  return facts;
}

function apply(value: unknown, facts: AttachmentFacts, depth: number): void {
  if (depth > MAXIMUM_DEPTH) return;
  if (Array.isArray(value)) {
    for (const item of value) apply(item, facts, depth + 1);
    return;
  }
  if (!isDynamicRecord(value)) return;
  const id = imageAttachmentId(value);
  if (id !== null) {
    const size = facts.sizes.get(id);
    if (size) Object.assign(value, { width: size.width, height: size.height });
    const thumbhash = facts.thumbhashes.get(id);
    if (thumbhash) Object.assign(value, { thumbhash });
  }
  for (const child of Object.values(value)) apply(child, facts, depth + 1);
}

const hasFacts = (facts: AttachmentFacts) => facts.sizes.size > 0 || facts.thumbhashes.size > 0;

export function addAttachmentDimensions(
  target: unknown,
  source: unknown,
  sizeOf?: AttachmentSizeLookup,
  thumbhashOf?: AttachmentThumbhashLookup,
): void {
  const facts = factsIn(source, sizeOf, thumbhashOf);
  if (hasFacts(facts)) apply(target, facts, 0);
}

export function withAttachmentDimensions(
  encoded: string,
  source: unknown,
  sizeOf?: AttachmentSizeLookup,
  thumbhashOf?: AttachmentThumbhashLookup,
): string {
  const facts = factsIn(source, sizeOf, thumbhashOf);
  if (!hasFacts(facts)) return encoded;
  const value = decodeTeamProtocolV2Json(JSON.parse(encoded));
  apply(value, facts, 0);
  return JSON.stringify(value);
}

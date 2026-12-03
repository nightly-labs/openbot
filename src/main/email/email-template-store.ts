import { randomBytes, randomUUID } from "node:crypto";
import { readdir, readFile, rm, stat } from "node:fs/promises";
import { join } from "node:path";
import {
  EMAIL_LIMITS,
  EMAIL_PICTURE_TYPES,
  EMAIL_TEMPLATE_LIMITS,
  type EmailPictureType,
  type EmailPictureUpload,
  type EmailSignature,
  type EmailSignatureDefault,
  type EmailSignatureInput,
  type EmailTemplate,
  type EmailTemplateInput,
  type EmailTemplateLibrary,
  type EmailTemplatePicture,
  isEmailPictureId,
  isEmailSignature,
  isEmailSignatureDefault,
  isEmailTemplate,
} from "@openbot/contracts/ipc";
import { isDynamicRecord } from "@openbot/contracts/runtime-values";
import { Effect } from "effect";
import { writeFileAtomically } from "../../backend/atomic-json-file";
import { isMissingFileError } from "../../backend/file-errors";
import { PreferenceStore } from "../preference-file";
import { saveFailedError } from "./email-errors";
import type { EmailError } from "./email-operations";

const PICTURE_EXTENSIONS: Record<EmailPictureType, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/gif": "gif",
};

const UNUSED_PICTURE_AGE_MS = 24 * 60 * 60 * 1000;

interface PictureSize {
  width: number;
  height: number;
}

export interface StoredPicture {
  type: EmailPictureType;
  bytes: Buffer;
}

function decodeLibrary(parsed: unknown): EmailTemplateLibrary | null {
  if (!isDynamicRecord(parsed) || parsed.version !== 1) return null;
  const templates = Array.isArray(parsed.templates)
    ? parsed.templates.filter(isEmailTemplate).slice(0, EMAIL_TEMPLATE_LIMITS.templates)
    : [];
  const signatures = Array.isArray(parsed.signatures)
    ? parsed.signatures.filter(isEmailSignature).slice(0, EMAIL_TEMPLATE_LIMITS.signatures)
    : [];
  const known = new Set(signatures.map((signature) => signature.id));
  const defaults = Array.isArray(parsed.defaults)
    ? parsed.defaults
        .filter(isEmailSignatureDefault)
        .filter((entry) => entry.signatureId !== null && known.has(entry.signatureId))
        .slice(0, EMAIL_LIMITS.accounts)
    : [];
  return { templates, signatures, defaults };
}

function pngSize(bytes: Buffer): PictureSize | null {
  const signature = "89504e470d0a1a0a";
  if (bytes.length < 24 || bytes.subarray(0, 8).toString("hex") !== signature) return null;
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

function gifSize(bytes: Buffer): PictureSize | null {
  const header = bytes.subarray(0, 6).toString("latin1");
  if (bytes.length < 10 || (header !== "GIF87a" && header !== "GIF89a")) return null;
  return { width: bytes.readUInt16LE(6), height: bytes.readUInt16LE(8) };
}

function isFrameMarker(marker: number): boolean {
  return marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
}

function jpegSize(bytes: Buffer): PictureSize | null {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  let offset = 2;
  while (offset + 9 < bytes.length) {
    if (bytes[offset] !== 0xff) return null;
    const marker = bytes[offset + 1] ?? 0;
    if (marker === 0xff) {
      offset += 1;
      continue;
    }
    if (isFrameMarker(marker)) return { height: bytes.readUInt16BE(offset + 5), width: bytes.readUInt16BE(offset + 7) };
    offset += 2 + bytes.readUInt16BE(offset + 2);
  }
  return null;
}

const PICTURE_SIZE: Record<EmailPictureType, (bytes: Buffer) => PictureSize | null> = {
  "image/png": pngSize,
  "image/jpeg": jpegSize,
  "image/gif": gifSize,
};

function pictureSize(type: EmailPictureType, bytes: Buffer): PictureSize | null {
  const size = PICTURE_SIZE[type](bytes);
  if (!size) return null;
  const fits = (side: number) => side >= 1 && side <= EMAIL_TEMPLATE_LIMITS.pictureSide;
  return fits(size.width) && fits(size.height) ? size : null;
}

function usedPictureIds(templates: readonly EmailTemplate[]): Set<string> {
  return new Set(
    templates.flatMap((template) => [template.logo?.id, template.picture?.id].filter((id) => id !== undefined)),
  );
}

export class EmailTemplateStore {
  readonly #store: PreferenceStore<EmailTemplateLibrary>;
  readonly #pictures: string;

  constructor(options: { directory: string }) {
    this.#store = new PreferenceStore({
      path: join(options.directory, "email-templates.json"),
      defaultValue: { templates: [], signatures: [], defaults: [] },
      decode: decodeLibrary,
    });
    this.#pictures = join(options.directory, "email-template-pictures");
  }

  load(): Effect.Effect<void, EmailError> {
    return this.#store.load().pipe(Effect.mapError(() => saveFailedError()));
  }

  library(): EmailTemplateLibrary {
    const { templates, signatures, defaults } = this.#store.get();
    return { templates: [...templates], signatures: [...signatures], defaults: [...defaults] };
  }

  save(input: EmailTemplateInput, now: number): Effect.Effect<EmailTemplate | null, EmailError> {
    return Effect.gen({ self: this }, function* () {
      const { id, ...fields } = input;
      const current = this.#store.get().templates;
      if (id !== null && !current.some((template) => template.id === id)) return null;
      if (id === null && current.length >= EMAIL_TEMPLATE_LIMITS.templates) return yield* saveFailedError();
      for (const picture of [fields.logo, fields.picture]) {
        if (picture && !(yield* this.readPicture(picture.id))) return null;
      }
      const saved: EmailTemplate = { ...fields, id: id ?? randomUUID(), updatedAt: now };
      yield* this.#update((library) => ({
        ...library,
        templates:
          id === null
            ? [...library.templates, saved]
            : library.templates.map((template) => (template.id === id ? saved : template)),
      }));
      yield* this.#dropUnusedPictures(now);
      return saved;
    });
  }

  remove(id: string, now: number): Effect.Effect<boolean, EmailError> {
    return Effect.gen({ self: this }, function* () {
      if (!this.#store.get().templates.some((template) => template.id === id)) return false;
      yield* this.#update((library) => ({
        ...library,
        templates: library.templates.filter((template) => template.id !== id),
      }));
      yield* this.#dropUnusedPictures(now);
      return true;
    });
  }

  saveSignature(input: EmailSignatureInput, now: number): Effect.Effect<EmailSignature | null, EmailError> {
    return Effect.gen({ self: this }, function* () {
      const { id, ...fields } = input;
      const current = this.#store.get().signatures;
      if (id !== null && !current.some((signature) => signature.id === id)) return null;
      if (id === null && current.length >= EMAIL_TEMPLATE_LIMITS.signatures) return yield* saveFailedError();
      const saved: EmailSignature = { ...fields, id: id ?? randomUUID(), updatedAt: now };
      yield* this.#update((library) => ({
        ...library,
        signatures:
          id === null
            ? [...library.signatures, saved]
            : library.signatures.map((signature) => (signature.id === id ? saved : signature)),
      }));
      return saved;
    });
  }

  removeSignature(id: string): Effect.Effect<boolean, EmailError> {
    if (!this.#store.get().signatures.some((signature) => signature.id === id)) return Effect.succeed(false);
    return this.#update((library) => ({
      ...library,
      signatures: library.signatures.filter((signature) => signature.id !== id),
      defaults: library.defaults.filter((entry) => entry.signatureId !== id),
    })).pipe(Effect.as(true));
  }

  setDefaultSignature(input: EmailSignatureDefault): Effect.Effect<boolean, EmailError> {
    const { signatureId } = input;
    if (signatureId !== null && !this.#store.get().signatures.some((signature) => signature.id === signatureId))
      return Effect.succeed(false);
    return this.#update((library) => {
      const others = library.defaults.filter((entry) => entry.accountId !== input.accountId);
      return { ...library, defaults: signatureId === null ? others : [...others, { ...input }] };
    }).pipe(Effect.as(true));
  }

  forgetAccount(accountId: string): Effect.Effect<void, EmailError> {
    if (!this.#store.get().defaults.some((entry) => entry.accountId === accountId)) return Effect.void;
    return this.#update((library) => ({
      ...library,
      defaults: library.defaults.filter((entry) => entry.accountId !== accountId),
    }));
  }

  addPicture(upload: EmailPictureUpload): Effect.Effect<EmailTemplatePicture | null, EmailError> {
    return Effect.gen({ self: this }, function* () {
      const bytes = Buffer.from(upload.data, "base64");
      if (bytes.length > EMAIL_TEMPLATE_LIMITS.pictureBytes) return null;
      const size = pictureSize(upload.type, bytes);
      if (!size) return null;
      const id = randomBytes(16).toString("hex");
      const path = join(this.#pictures, `${id}.${PICTURE_EXTENSIONS[upload.type]}`);
      yield* writeFileAtomically(path, bytes, { createDirectory: true }).pipe(Effect.mapError(() => saveFailedError()));
      return { id, ...size };
    });
  }

  readPicture(id: string): Effect.Effect<StoredPicture | null, EmailError> {
    return Effect.gen({ self: this }, function* () {
      if (!isEmailPictureId(id)) return null;
      for (const type of EMAIL_PICTURE_TYPES) {
        const extension = PICTURE_EXTENSIONS[type];
        const bytes = yield* Effect.tryPromise({
          try: () => readFile(join(this.#pictures, `${id}.${extension}`)),
          catch: (cause) => cause,
        }).pipe(
          Effect.catch((cause) => (isMissingFileError(cause) ? Effect.succeed(null) : Effect.fail(saveFailedError()))),
        );
        if (bytes) return { type, bytes };
      }
      return null;
    });
  }

  #update(change: (library: EmailTemplateLibrary) => EmailTemplateLibrary): Effect.Effect<void, EmailError> {
    return this.#store.update(change).pipe(
      Effect.asVoid,
      Effect.mapError(() => saveFailedError()),
    );
  }

  #dropUnusedPictures(now: number): Effect.Effect<void> {
    const used = usedPictureIds(this.#store.get().templates);
    const directory = this.#pictures;
    return Effect.tryPromise(async () => {
      const files = await readdir(directory).catch(() => []);
      for (const file of files) {
        const id = file.split(".", 1)[0] ?? "";
        if (used.has(id)) continue;
        const path = join(directory, file);
        const { mtimeMs } = await stat(path);
        if (now - mtimeMs > UNUSED_PICTURE_AGE_MS) await rm(path, { force: true });
      }
    }).pipe(Effect.ignore);
  }
}

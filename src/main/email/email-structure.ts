import type { EmailAttachment, EmailInlinePart } from "@openbot/contracts/ipc";
import { EMAIL_INLINE_PICTURE_TYPES, EMAIL_LIMITS } from "@openbot/contracts/ipc";
import type { FetchMessageObject, MessageStructureObject } from "imapflow";
import { decodePart, htmlToText } from "./email-text";

export interface TextPart {
  key: string;
  html: boolean;
  encoding: string | undefined;
  charset: string | undefined;
  size: number;
}

function partKey(node: MessageStructureObject): string {
  return node.part ?? "1";
}

function fileName(node: MessageStructureObject): string {
  return node.dispositionParameters?.filename ?? node.parameters?.name ?? "";
}

function isAttachmentNode(node: MessageStructureObject): boolean {
  const disposition = node.disposition?.toLowerCase();
  if (disposition === "attachment") return true;
  const type = node.type.toLowerCase();
  return Boolean(fileName(node)) && disposition !== "inline" && !type.startsWith("multipart/");
}

const BASE64_LINE_BYTES = 57;
const BASE64_LINE_LENGTH = 78;

function decodedSize(node: MessageStructureObject): number {
  const size = Math.max(0, Math.floor(node.size ?? 0));
  if (node.encoding?.toLowerCase() !== "base64") return size;
  return Math.floor((size * BASE64_LINE_BYTES) / BASE64_LINE_LENGTH);
}

function walk(node: MessageStructureObject, visit: (node: MessageStructureObject) => void): void {
  visit(node);
  if (node.type.toLowerCase() === "message/rfc822") return;
  for (const child of node.childNodes ?? []) walk(child, visit);
}

function bodyNodes(structure: MessageStructureObject): MessageStructureObject[] {
  const bodies: MessageStructureObject[] = [];
  walk(structure, (node) => {
    if (!isAttachmentNode(node)) bodies.push(node);
  });
  return bodies;
}

function asTextPart(node: MessageStructureObject): TextPart {
  return {
    key: partKey(node),
    html: node.type.toLowerCase() === "text/html",
    encoding: node.encoding,
    charset: node.parameters?.charset,
    size: Math.max(0, Math.floor(node.size ?? 0)),
  };
}

export function textPart(structure: MessageStructureObject | undefined): TextPart | null {
  if (!structure) return null;
  const bodies = bodyNodes(structure);
  const node =
    bodies.find((candidate) => candidate.type.toLowerCase() === "text/plain") ??
    bodies.find((candidate) => candidate.type.toLowerCase() === "text/html");
  return node ? asTextPart(node) : null;
}

export function htmlPart(structure: MessageStructureObject | undefined): TextPart | null {
  if (!structure) return null;
  const node = bodyNodes(structure).find((candidate) => candidate.type.toLowerCase() === "text/html");
  return node ? asTextPart(node) : null;
}

export function contentIdOf(value: string | undefined): string {
  return (value ?? "").trim().replace(/^<|>$/gu, "").trim();
}

const SHOWN_PICTURE_TYPES = new Set<string>([...EMAIL_INLINE_PICTURE_TYPES, "image/jpg", "image/pjpeg"]);

function isShownPictureType(type: string): boolean {
  return SHOWN_PICTURE_TYPES.has(type.toLowerCase());
}

export function inlinePartsOf(
  structure: MessageStructureObject | undefined,
  used: ReadonlySet<string>,
): EmailInlinePart[] {
  if (!structure) return [];
  const found: EmailInlinePart[] = [];
  walk(structure, (node) => {
    if (found.length >= EMAIL_LIMITS.inlinePictures || !isShownPictureType(node.type)) return;
    if (decodedSize(node) > EMAIL_LIMITS.inlinePictureBytes) return;
    const contentId = contentIdOf(node.id);
    if (!contentId || contentId.length > EMAIL_LIMITS.contentId || /[\s<>]/u.test(contentId)) return;
    if (!used.has(contentId.toLowerCase())) return;
    found.push({ contentId, part: partKey(node), size: decodedSize(node) });
  });
  return found;
}

export function attachmentsOf(structure: MessageStructureObject | undefined): EmailAttachment[] {
  if (!structure) return [];
  const found: EmailAttachment[] = [];
  walk(structure, (node) => {
    if (found.length >= EMAIL_LIMITS.attachments || !isAttachmentNode(node)) return;
    found.push({
      name: fileName(node).slice(0, EMAIL_LIMITS.fileName),
      size: decodedSize(node),
      type: node.type.toLowerCase().slice(0, EMAIL_LIMITS.mimeType),
      part: partKey(node),
    });
  });
  return found;
}

export function hasAttachments(structure: MessageStructureObject | undefined): boolean {
  return attachmentsOf(structure).length > 0;
}

export function partSource(message: FetchMessageObject, part: TextPart): string | null {
  const content = message.bodyParts ? [...message.bodyParts.values()][0] : undefined;
  if (!content) return null;
  const decoded = (message.binaryParts?.size ?? 0) > 0;
  return decodePart(content, { encoding: part.encoding, charset: part.charset, decoded });
}

export function partText(message: FetchMessageObject, part: TextPart): string | null {
  const text = partSource(message, part);
  if (text === null) return null;
  return part.html ? htmlToText(text) : text;
}

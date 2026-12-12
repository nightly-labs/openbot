import { randomUUID } from "node:crypto";
import type { Client } from "@modelcontextprotocol/sdk/client/index.js";
import type { CallToolResult, ContentBlock, Tool } from "@modelcontextprotocol/sdk/types.js";
import { isDynamicRecord, isString } from "@openbot/contracts/runtime-values";
import { redactSecrets, toSecretSafeValue } from "@openbot/logging";

export const GITHUB_PAGE_TOOL = {
  name: "openbot_read_result_page",
  description: "Read the next part of a large GitHub reply with its cursor. This never repeats the GitHub operation.",
  inputSchema: {
    type: "object",
    properties: { cursor: { type: "string" } },
    required: ["cursor"],
    additionalProperties: false,
  },
  annotations: { readOnlyHint: true, openWorldHint: false },
} satisfies Tool;

export const GITHUB_RESULT_BYTES = 40_000;
const PAGE_CONTENT_BYTES = GITHUB_RESULT_BYTES - 512;
const BLOCK_BYTES = PAGE_CONTENT_BYTES - 256;
const MAX_PENDING_BYTES = 8 * 1024 * 1024;
const PAGE_LIFETIME_MS = 5 * 60_000;

export interface GitHubResultAccess {
  user: Client;
  source: Client;
  owner: string | null;
  name: string | null;
}

type Matches = (access: GitHubResultAccess) => boolean;

interface PendingResult {
  pages: ContentBlock[][];
  bytes: number;
  access: GitHubResultAccess;
  expiresAt: number;
  timer: NodeJS.Timeout;
}

function size(value: unknown): number {
  return Buffer.byteLength(JSON.stringify(value));
}

function failed(text: string): CallToolResult {
  return { isError: true, content: [{ type: "text", text }] };
}

function outcome(result: CallToolResult) {
  return result.isError ? "GitHub reported an error." : "GitHub completed the operation. Do not repeat a write.";
}

function tooLarge(result: CallToolResult): CallToolResult {
  return failed(
    `${outcome(result)} The reply is too large to send. For reads, use smaller pages, select fewer fields or filter the data. Read large files in a local checkout.`,
  );
}

function maskMetadata<T extends Pick<ContentBlock, "_meta">>(item: T) {
  if (!item._meta) return item;
  const metadata = toSecretSafeValue(item._meta);
  return { ...item, _meta: isDynamicRecord(metadata) ? metadata : undefined };
}

function safeBlock(input: ContentBlock): ContentBlock {
  const block = maskMetadata(input);
  if (block.type === "text") return { ...block, text: redactSecrets(block.text) };
  if (block.type === "resource") {
    const resource = maskMetadata(block.resource);
    const uri = redactSecrets(resource.uri);
    return {
      ...block,
      resource: "text" in resource ? { ...resource, uri, text: redactSecrets(resource.text) } : { ...resource, uri },
    };
  }
  if (block.type === "resource_link")
    return {
      ...block,
      uri: redactSecrets(block.uri),
      name: redactSecrets(block.name),
      ...(block.description && { description: redactSecrets(block.description) }),
      ...(block.title && { title: redactSecrets(block.title) }),
    };
  return block;
}

export function safeGitHubResult(result: CallToolResult): CallToolResult {
  const { content, ...details } = result;
  const masked = toSecretSafeValue(details);
  if (!isDynamicRecord(masked) || (result.structuredContent && !isDynamicRecord(masked.structuredContent)))
    return failed(`${outcome(result)} OpenBot could not mask the reply.`);
  return { ...masked, content: content.map(safeBlock) };
}

function* blocks(content: ContentBlock[]) {
  for (const item of content) {
    if (item.type !== "text" || size(item) <= BLOCK_BYTES) {
      yield item;
      continue;
    }
    const room = BLOCK_BYTES - size({ ...item, text: "" });
    if (room < 6) {
      yield item;
      continue;
    }
    let start = 0;
    while (start < item.text.length) {
      let end = start;
      let high = Math.min(start + room, item.text.length);
      while (end < high) {
        const mid = Math.ceil((end + high) / 2);
        if (size(item.text.slice(start, mid)) - 2 <= room) end = mid;
        else high = mid - 1;
      }
      const last = item.text.charCodeAt(end - 1);
      const next = item.text.charCodeAt(end);
      if (last >= 0xd800 && last <= 0xdbff && next >= 0xdc00 && next <= 0xdfff) end -= 1;
      yield { ...item, text: item.text.slice(start, end) };
      start = end;
    }
  }
}

export class GitHubMcpResults {
  readonly #pending = new Map<string, PendingResult>();
  #bytes = 0;

  first(input: CallToolResult, format: "text" | "optional" | "structured", access: GitHubResultAccess): CallToolResult {
    if (size(input) > MAX_PENDING_BYTES) return tooLarge(input);
    const result = safeGitHubResult(input);
    const total = size(result);
    if (total <= GITHUB_RESULT_BYTES) return result;
    if (total > MAX_PENDING_BYTES) return tooLarge(result);

    const { content, structuredContent, ...metadata } = result;
    let first: CallToolResult = { ...metadata, structuredContent, content: [] };
    let items = content;
    if ((format === "text" && structuredContent) || size(first) > PAGE_CONTENT_BYTES) {
      if (!structuredContent) return tooLarge(result);
      const json = JSON.stringify(structuredContent);
      const parts = [...blocks([{ type: "text", text: json }])];
      const text = `${outcome(result)} Join the next ${parts.length} text blocks as JSON, excluding cursor notices. Other content follows.`;
      first = { ...metadata, ...(format === "structured" ? { isError: true } : {}), content: [{ type: "text", text }] };
      if (size(first) > PAGE_CONTENT_BYTES) return tooLarge(result);
      items = [...parts, ...content.filter((block) => block.type !== "text" || block.text !== json)];
    }
    const pages: ContentBlock[][] = [];
    let current = first.content;
    let bytes = 0;
    let room = PAGE_CONTENT_BYTES - size(first);
    for (const item of blocks(items)) {
      const used = size(item) + 1;
      if (used > PAGE_CONTENT_BYTES) return tooLarge(result);
      if (used > room) {
        current = [];
        pages.push(current);
        room = PAGE_CONTENT_BYTES;
      }
      if (current !== first.content) bytes += used;
      if (bytes > MAX_PENDING_BYTES) return tooLarge(result);
      current.push(item);
      room -= used;
    }
    if (pages.length === 0) return first;

    bytes = Math.max(total, bytes);
    while (this.#bytes + bytes > MAX_PENDING_BYTES) {
      const oldest = this.#pending.keys().next().value;
      if (!oldest) break;
      this.#drop(oldest);
    }
    const id = randomUUID();
    const timer = setTimeout(() => this.#drop(id), PAGE_LIFETIME_MS);
    timer.unref();
    this.#pending.set(id, { pages, bytes, access, expiresAt: Date.now() + PAGE_LIFETIME_MS, timer });
    this.#bytes += bytes;
    return withCursor(first, id, 1);
  }

  read(cursor: unknown, allowed: Matches): CallToolResult {
    const match = isString(cursor) ? /^([a-f0-9-]{36})\.([1-9]\d{0,6})$/u.exec(cursor) : null;
    const id = match?.[1];
    const index = Number(match?.[2]);
    const entry = id ? this.#pending.get(id) : undefined;
    const content = entry?.pages[index - 1];
    if (!id || !entry || !content || Date.now() >= entry.expiresAt || !allowed(entry.access)) {
      return failed("This GitHub result page is unavailable. Use a smaller read. Do not repeat a write.");
    }
    const page = { content };
    return index < entry.pages.length ? withCursor(page, id, index + 1) : page;
  }

  clear(matches: Matches): void {
    for (const [id, entry] of this.#pending) if (matches(entry.access)) this.#drop(id);
  }

  #drop(id: string): void {
    const entry = this.#pending.get(id);
    if (!entry) return;
    clearTimeout(entry.timer);
    this.#pending.delete(id);
    this.#bytes -= entry.bytes;
  }
}

function withCursor(page: CallToolResult, id: string, next: number): CallToolResult {
  const text = `[OpenBot split this result. Join text fragments in order. Call ${GITHUB_PAGE_TOOL.name} with cursor "${id}.${next}" within 5 minutes. Do not repeat the original call.]`;
  return { ...page, content: [...page.content, { type: "text", text }] };
}

const COMPLETE_INTERNAL_CITATION = /\u{e200}cite(?:\u{e202}[^\u{e201}]*)?\u{e201}/gu;
const STREAMING_INTERNAL_CITATION = /\u{e200}(?:c(?:i(?:t(?:e(?:\u{e202}[^\u{e201}]*)?)?)?)?)?$/u;

const FILE_CITATION_OR_CODE =
  /(```[\s\S]*?(?:```|$)|`[^`\r\n]*`)|:codex-file-citation\{(?:(\s*(?:[A-Za-z_][\w-]*=(?:"[^"<>\r\n]*"|[^\s"<>{}]+)(?:\s+[A-Za-z_][\w-]*=(?:"[^"<>\r\n]*"|[^\s"<>{}]+))*\s*)?)\}|[^}\r\n]{0,4096}$)/gu;
const FILE_CITATION_ATTRIBUTE = /([A-Za-z_][\w-]*)=(?:"([^"]*)"|(\S+))/gu;
const LABEL_MARKDOWN = /[\\`*_[\]<>~$&|]/gu;
const MEMORY_CITATION_OR_CODE =
  /(```[\s\S]*?(?:```|$)|`[^`\r\n]*`)|(\s*)<oai-mem-(?:citation\s*>((?:(?!<oai-mem-citation)[\s\S])*?)(<\/oai-mem-citation\s*>|$)|(?:c(?:i(?:t(?:a(?:t(?:i(?:o(?:n\s*)?)?)?)?)?)?)?)?$)|\s+/gu;
const CITATION_ENTRIES_TAG = "<citation_entries>";

export function cleanAgentMessageText(message: string): string {
  const text = withoutMemoryCitations(message);
  if (!text.includes("\u{e200}") && !text.includes(":codex-file-citation{")) return text;
  const cleaned = text.replace(COMPLETE_INTERNAL_CITATION, "").replace(STREAMING_INTERNAL_CITATION, "");
  if (!cleaned.includes(":codex-file-citation{")) return cleaned;
  return cleaned.replace(
    FILE_CITATION_OR_CODE,
    (match, code: string | undefined, attributes: string | undefined, offset: number) => {
      if (code !== undefined || cleaned[offset - 1] === ":" || cleaned[offset - 1] === "\\") return match;
      return attributes === undefined ? "" : (fileCitationLink(attributes) ?? match);
    },
  );
}

function withoutMemoryCitations(text: string): string {
  if (!text.includes("<oai-mem-")) return text;
  return text.replace(
    MEMORY_CITATION_OR_CODE,
    (
      match,
      code: string | undefined,
      leading: string | undefined,
      body: string | undefined,
      close: string | undefined,
      offset: number,
    ) => {
      if (code !== undefined || leading === undefined) return match;
      if (body !== undefined && close === "" && !startsLikeCitationEntries(body)) return match;
      const next = text[offset + match.length];
      return next === undefined || /\s/u.test(next) ? "" : leading;
    },
  );
}

function startsLikeCitationEntries(body: string): boolean {
  const start = body.trimStart();
  return start.startsWith(CITATION_ENTRIES_TAG) || CITATION_ENTRIES_TAG.startsWith(start);
}

function fileCitationLink(attributes: string): string | null {
  const values = new Map<string, string>();
  for (const [, name = "", quoted, bare] of attributes.matchAll(FILE_CITATION_ATTRIBUTE)) {
    values.set(name, quoted ?? bare ?? "");
  }
  const path = values.get("path")?.trim();
  if (!path) return null;
  const label = values.get("label")?.trim();
  if (/^https?:\/\/\S+$/iu.test(path)) {
    return label ? `[${label.replace(LABEL_MARKDOWN, "\\$&")}](<${path}>)` : `<${path}>`;
  }
  const name =
    path
      .replace(/[\\/]+$/u, "")
      .split(/[\\/]/u)
      .pop() || path;
  const target = /(?:^|\/)OpenBot\/Shared\//u.test(path.replaceAll("\\", "/")) ? path : path.replaceAll("%", "%25");
  return `[${(label || name).replace(LABEL_MARKDOWN, "\\$&")}](<${target.replaceAll("\\", "\\\\")}>)`;
}

import { randomUUID } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createOpenBotLogger, toLogValue } from "@openbot/logging";

const logger = createOpenBotLogger("mcp-inline-file");

// An MCP tool result can carry a document (a base64 PDF, for example) that no
// provider tolerates inline — it gets truncated into something unreadable
// (#33713). Staging the bytes into the agent's workspace keeps the data whole:
// the model reads the file from disk or passes the path to
// openbot.attach_files_to_response. Synchronous on purpose: the caller maps a
// tool result in place and falls back to the inline value when this returns
// null.
export function stageMcpInlineFile(
  workspacePath: () => string,
  inline: { data: string; mimeType: string },
): string | null {
  try {
    const folder = join(workspacePath(), "mcp-tool-files");
    const path = join(
      folder,
      `tool-${new Date().toISOString().replace(/[:.]/g, "-")}-${randomUUID().slice(0, 8)}${extensionFor(inline.mimeType)}`,
    );
    mkdirSync(folder, { recursive: true, mode: 0o700 });
    writeFileSync(path, Buffer.from(inline.data, "base64"), { flag: "wx", mode: 0o600 });
    return path;
  } catch (error) {
    logger.warn("Could not stage an oversized MCP tool result in the workspace.", { error: toLogValue(error) });
    return null;
  }
}

function extensionFor(mimeType: string): string {
  const table: Record<string, string> = {
    "application/pdf": ".pdf",
    "application/json": ".json",
    "application/zip": ".zip",
    "image/gif": ".gif",
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
    "text/html": ".html",
    "text/plain": ".txt",
  };
  const base = mimeType.split(";")[0]?.trim().toLowerCase() ?? "";
  if (table[base]) return table[base];
  const subtype = base.split("/")[1] ?? "";
  return /^[\w.-]+$/u.test(subtype) ? `.${subtype}` : ".bin";
}

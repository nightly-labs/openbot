import { chmod, mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { resolvePiCli } from "../src/backend/cli";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { completeLines } from "./complete-lines";

const MEASURE_EXTENSION = `import { appendFileSync } from "node:fs";
export default function (pi) {
  const file = process.env.OPENBOT_SMOKE_MEASURE_FILE;
  if (!file) return;
  const write = (record) => appendFileSync(file, JSON.stringify(record) + "\\n");
  pi.on("before_provider_request", (event) => {
    const payload = event.payload ?? {};
    const messages = Array.isArray(payload.messages) ? payload.messages : [];
    const text = (content) => typeof content === "string" ? content : Array.isArray(content) ? content.map((part) => part?.text ?? "").join("") : "";
    const system = messages.filter((message) => message.role === "system" || message.role === "developer").map((message) => text(message.content)).join("\\n");
    const tools = (Array.isArray(payload.tools) ? payload.tools : []).map((tool) => tool.function?.name ?? tool.name);
    write({ kind: "request", systemChars: system.length, docs: system.includes("<docs>"), servers: /<mcp_servers>[\\s\\S]*\\(tool_search\\): smoke-files[\\s\\S]*<\\/mcp_servers>/.test(system), tools });
  });
  pi.on("message_end", (event) => {
    if (event.message?.role === "assistant") write({ kind: "usage", usage: event.message.usage ?? null });
  });
}
`;

export interface MeasureRecord {
  kind: "request" | "usage";
  systemChars?: number;
  docs?: boolean;
  servers?: boolean;
  tools?: string[];
  usage?: { input?: number; output?: number; cacheRead?: number; cacheWrite?: number } | null;
}

const quote = (value: string) => `'${value.replaceAll("'", `'\\''`)}'`;

export function takeInceptionKey(): string {
  const key = process.env.INCEPTION_API_KEY?.trim();
  if (!key) throw new Error("Set INCEPTION_API_KEY to an Inception key.");
  delete process.env.INCEPTION_API_KEY;
  return key;
}

export async function measuredPiCli(root: string) {
  const agentDirectory = join(root, "agent");
  await mkdir(agentDirectory, { recursive: true });
  await writeFile(join(agentDirectory, "settings.json"), "{}");
  await writeFile(join(agentDirectory, "auth.json"), "{}");
  const measure = join(root, "measure.mjs");
  await writeFile(measure, MEASURE_EXTENSION);
  const cli = await runCauseEffect(resolvePiCli({ bundledExecutable: process.env.PI_CLI }));
  const wrapper = join(root, "pi");
  await writeFile(
    wrapper,
    `#!/bin/sh\ncase "$1" in --mode) exec ${quote(cli.executable)} "$@" --extension ${quote(measure)} ;; *) exec ${quote(cli.executable)} "$@" ;; esac\n`,
  );
  await chmod(wrapper, 0o755);
  process.env.PI_CODING_AGENT_DIR = agentDirectory;
  const measureFile = join(root, "measure.jsonl");
  process.env.OPENBOT_SMOKE_MEASURE_FILE = measureFile;
  let measuredLines = 0;
  const readNewRecords = async (): Promise<MeasureRecord[]> => {
    const lines = completeLines(await readFile(measureFile, "utf8").catch(() => "")).filter(Boolean);
    const records: MeasureRecord[] = lines.slice(measuredLines).map((line) => JSON.parse(line));
    measuredLines = lines.length;
    return records;
  };
  return { piCli: cli, cli: await runCauseEffect(resolvePiCli({ bundledExecutable: wrapper })), readNewRecords };
}

export function usageTokens(usage: MeasureRecord["usage"]) {
  const used = usage ?? {};
  const prompt = (used.input ?? 0) + (used.cacheRead ?? 0) + (used.cacheWrite ?? 0);
  return { prompt, output: used.output ?? 0 };
}

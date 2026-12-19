import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { Effect } from "effect";
import { describe, expect, it } from "vitest";
import type { LocalMcpSession, LocalMcpTrace } from "./local-mcp-bridge";
import { createPiMcpExtension } from "./pi-mcp";

interface PlanStep {
  step: string;
  status: string;
}

interface PiToolResult {
  content: Array<{ type: string; text: string }>;
  details: { plan: PlanStep[] };
}

interface RegisteredTool {
  name: string;
  label?: string;
  description?: string;
  parameters?: unknown;
  execute: (
    callId: string,
    args: unknown,
    signal?: unknown,
    onUpdate?: unknown,
    ctx?: unknown,
  ) => Promise<PiToolResult>;
}

interface GeneratedExtension {
  path: string;
  source: string;
  registered: RegisteredTool[];
  entries: Array<{ type: string; data: { plan: PlanStep[] } }>;
}

function emptyLocal(): LocalMcpSession {
  const trace: LocalMcpTrace = {
    port: null,
    connections: 0,
    connectionsWithoutRequest: 0,
    closedWithoutRequest: 0,
    refusedWithoutHeader: 0,
    refusedNotBearer: 0,
    refusedWrongToken: 0,
    servers: [],
  };
  return {
    servers: [],
    setThreadId: () => {},
    reached: () => false,
    dropped: () => false,
    listedWithin: () => false,
    calledSince: () => false,
    renew: () => [],
    trace: () => trace,
    close: () => {},
  };
}

async function loadGeneratedExtension(directory: string): Promise<GeneratedExtension> {
  const extension = await Effect.runPromise(createPiMcpExtension({}, emptyLocal(), directory));
  const source = await readFile(extension.path, "utf8");
  const module: { default: (pi: unknown) => void } = await import(pathToFileURL(extension.path).href);
  const registered: RegisteredTool[] = [];
  const entries: GeneratedExtension["entries"] = [];
  const pi = {
    registerTool: (tool: RegisteredTool) => {
      registered.push(tool);
    },
    appendEntry: (type: string, data: { plan: PlanStep[] }) => {
      entries.push({ type, data });
    },
    on: () => {},
    registerCommand: () => {},
    registerMcpServer: () => {},
  };
  module.default(pi);
  return { path: extension.path, source, registered, entries };
}

function planTool(registered: RegisteredTool[]): RegisteredTool {
  const tool = registered.find((candidate) => candidate.name === "update_plan");
  if (!tool) throw new Error("the generated Pi extension must register update_plan");
  return tool;
}

const PLAN: PlanStep[] = [
  { step: "Draft the outline", status: "in_progress" },
  { step: "Send the summary", status: "pending" },
];

const CLOSED: PlanStep[] = [
  { step: "Draft the outline", status: "completed" },
  { step: "Send the summary", status: "completed" },
];

describe("Pi route native planning tool", () => {
  it("registers update_plan directly on the Pi route", async () => {
    const directory = await mkdtemp(join(tmpdir(), "openbot-pi-plan-test-"));
    try {
      const { registered } = await loadGeneratedExtension(directory);
      const tool = planTool(registered);
      expect(tool.label).toBe("Update plan");
      expect(tool.description).toContain("directly");
      expect(tool.description).toContain("catalog");
      expect(JSON.stringify(tool.parameters)).toContain("pending");
      expect(JSON.stringify(tool.parameters)).toContain("in_progress");
      expect(JSON.stringify(tool.parameters)).toContain("completed");
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  });

  it("saves the checklist as a session entry and returns it as the tool result", async () => {
    const directory = await mkdtemp(join(tmpdir(), "openbot-pi-plan-test-"));
    try {
      const generated = await loadGeneratedExtension(directory);
      const tool = planTool(generated.registered);
      const result = await tool.execute("call-1", { plan: PLAN }, undefined, undefined, {});
      expect(generated.entries).toHaveLength(1);
      expect(generated.entries[0]?.type).toBe("openbot-plan-v1");
      expect(generated.entries[0]?.data).toEqual({
        plan: PLAN.map((row) => ({ ...row })),
      });
      expect(result.content[0]?.text).toContain("[in_progress] Draft the outline");
      expect(result.content[0]?.text).toContain("[pending] Send the summary");
      expect(result.details.plan).toEqual(PLAN.map((row) => ({ ...row })));
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  });

  it("moves a saved checklist from open to complete across two calls", async () => {
    const directory = await mkdtemp(join(tmpdir(), "openbot-pi-plan-test-"));
    try {
      const generated = await loadGeneratedExtension(directory);
      const tool = planTool(generated.registered);
      await tool.execute("call-1", { plan: PLAN }, undefined, undefined, {});
      await tool.execute("call-2", { plan: CLOSED }, undefined, undefined, {});
      expect(generated.entries.map((entry) => entry.data.plan)).toEqual([
        PLAN.map((row) => ({ ...row })),
        CLOSED.map((row) => ({ ...row })),
      ]);
      const last = generated.entries[1]?.data.plan ?? [];
      expect(last.length).toBeGreaterThan(0);
      expect(last.every((row) => row.status === "completed")).toBe(true);
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  });

  it("rejects invalid plans without saving anything", async () => {
    const directory = await mkdtemp(join(tmpdir(), "openbot-pi-plan-test-"));
    try {
      const generated = await loadGeneratedExtension(directory);
      const tool = planTool(generated.registered);
      const invalid: unknown[] = [
        { plan: [] },
        { plan: [{ step: "", status: "pending" }] },
        { plan: [{ step: "Only step", status: "done" }] },
        {
          plan: [
            { step: "First", status: "in_progress" },
            { step: "Second", status: "in_progress" },
          ],
        },
        {
          plan: [
            { step: "Same", status: "pending" },
            { step: "Same", status: "completed" },
          ],
        },
        {
          plan: Array.from({ length: 21 }, (_unused, index) => ({
            step: `Step ${index + 1}`,
            status: "pending",
          })),
        },
        {},
      ];
      for (const args of invalid) {
        await expect(tool.execute("bad", args, undefined, undefined, {})).rejects.toThrow(Error);
      }
      expect(generated.entries).toHaveLength(0);
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  });

  it("is the native route tool, not the local Qwen hotfix", async () => {
    const directory = await mkdtemp(join(tmpdir(), "openbot-pi-plan-test-"));
    try {
      const { source } = await loadGeneratedExtension(directory);
      expect(source).not.toContain("openbot-qwen-plan");
      expect(source).not.toContain("qwen4-35b-a3b");
      expect(source).not.toContain("strata-local");
      expect(source).toContain("update_plan");
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  });
});

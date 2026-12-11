import { CONVERSATION_FILE_CHANGE_PATCH_LIMIT, isConversationTurnTrace } from "@openbot/contracts/ipc";
import type { DynamicRecord } from "@openbot/contracts/runtime-values";
import { describe, expect, it } from "vitest";
import type { ThreadItem } from "../protocol";
import { buildFileChange, fileChangeFromArguments, fileChangeFromToolItem } from "./tool-file-change";

describe("buildFileChange", () => {
  it("renders a compact diff for one edited line", () => {
    const change = buildFileChange("/repo/src/app.ts", "a\nb\nc", "a\nB\nc");
    expect(change).toMatchObject({ path: "/repo/src/app.ts", added: 1, removed: 1 });
    expect(change?.patch).toContain("-b");
    expect(change?.patch).toContain("+B");
    expect(change?.patch).toContain("--- a/repo/src/app.ts");
    expect(change?.patch).toContain("+++ b/repo/src/app.ts");
  });

  it("marks a written file as new", () => {
    const change = buildFileChange("notes/todo.md", null, "one\ntwo");
    expect(change).toMatchObject({ added: 2, removed: 0 });
    expect(change?.patch).toContain("--- /dev/null");
    expect(change?.patch).toContain("+one");
  });

  it("returns nothing for an unchanged fragment", () => {
    expect(buildFileChange("a.ts", "same", "same")).toBeNull();
  });
});

describe("fileChangeFromArguments", () => {
  it("reads a Claude-style Edit input", () => {
    const change = fileChangeFromArguments("Edit", "", {
      file_path: "/repo/a.ts",
      old_string: "const a = 1;",
      new_string: "const a = 2;",
    });
    expect(change).toMatchObject({ path: "/repo/a.ts", added: 1, removed: 1 });
  });

  it("reads a Write input as all additions", () => {
    const change = fileChangeFromArguments("Write", "", { file_path: "/repo/new.ts", content: "export {};\n" });
    expect(change).toMatchObject({ path: "/repo/new.ts", added: 1, removed: 0 });
  });

  it("combines every MultiEdit entry", () => {
    const change = fileChangeFromArguments("MultiEdit", "", {
      file_path: "/repo/a.ts",
      edits: [
        { old_string: "one", new_string: "two" },
        { old_string: "three", new_string: "four" },
      ],
    });
    expect(change).toMatchObject({ added: 2, removed: 2 });
    expect(change?.patch).toContain("+two");
    expect(change?.patch).toContain("+four");
  });

  it("caps an oversized patch", () => {
    const content = Array.from({ length: 1000 }, (_, index) => `line ${index} ${"x".repeat(30)}`).join("\n");
    const change = buildFileChange("big.txt", null, content);
    expect(change?.patch.length).toBeLessThanOrEqual(CONVERSATION_FILE_CHANGE_PATCH_LIMIT);
  });
});

describe("fileChangeFromToolItem", () => {
  const item = (fields: DynamicRecord): ThreadItem => ({
    id: "item-1",
    status: "completed",
    type: "toolCall",
    ...fields,
  });

  it("keeps a file change in a stored turn trace", () => {
    const change = buildFileChange("a.ts", "old", "new");
    const trace = {
      startedAt: "2026-01-01T00:00:00.000Z",
      endedAt: "2026-01-01T00:00:01.000Z",
      steps: [
        {
          id: "step-1",
          kind: "tool",
          text: "Changes are ready",
          startedAt: "2026-01-01T00:00:00.000Z",
          endedAt: "2026-01-01T00:00:01.000Z",
          fileChange: change,
        },
      ],
    };
    expect(isConversationTurnTrace(trace)).toBe(true);
    expect(
      isConversationTurnTrace({
        ...trace,
        steps: [
          { ...trace.steps[0], fileChange: { ...change, patch: "x".repeat(CONVERSATION_FILE_CHANGE_PATCH_LIMIT + 1) } },
        ],
      }),
    ).toBe(false);
  });

  it("reads the raw input of an ACP edit", () => {
    const change = fileChangeFromToolItem(
      item({
        type: "toolCall",
        name: "edit",
        toolKind: "edit",
        arguments: { filePath: "/repo/a.ts", oldString: "old", newString: "new" },
      }),
    );
    expect(change).toMatchObject({ path: "/repo/a.ts", added: 1, removed: 1 });
  });

  it("uses a change attached by the provider", () => {
    const attached = { path: "/repo/a.ts", patch: "@@\n-old\n+new", added: 1, removed: 1 };
    expect(fileChangeFromToolItem(item({ type: "toolCall", name: "Edit", fileChange: attached }))).toBe(attached);
  });

  it("ignores a tool that exposes no edit content", () => {
    expect(fileChangeFromToolItem(item({ type: "toolCall", name: "Bash", arguments: { command: "ls" } }))).toBeNull();
  });
});

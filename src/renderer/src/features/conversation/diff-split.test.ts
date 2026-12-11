import { type DiffSplitRow, splitCellKind, splitDiffRows } from "@openbot/ui/features/conversation/diff-split";
import { describe, expect, it } from "vitest";

const PATCH = [
  "--- a/src/app.ts",
  "+++ b/src/app.ts",
  "@@ -1,4 +1,4 @@",
  " same",
  "-old line",
  "+new line",
  " tail",
].join("\n");

function rowAt(rows: readonly DiffSplitRow[], index: number): DiffSplitRow {
  const row = rows[index];
  if (row == null) throw new Error(`missing row ${index}`);
  return row;
}

describe("splitDiffRows", () => {
  it("pairs removed and added lines side by side with line numbers", () => {
    const rows = splitDiffRows(PATCH);

    expect(rows[0]).toEqual({ kind: "meta", text: "@@ -1,4 +1,4 @@" });
    expect(rows[1]).toEqual({ kind: "row", oldNo: 1, oldText: "same", newNo: 1, newText: "same" });
    expect(rows[2]).toEqual({ kind: "row", oldNo: 2, oldText: "old line", newNo: 2, newText: "new line" });
    expect(rows[3]).toEqual({ kind: "row", oldNo: 3, oldText: "tail", newNo: 3, newText: "tail" });
    expect(splitCellKind(rowAt(rows, 2), "old")).toBe("del");
    expect(splitCellKind(rowAt(rows, 2), "new")).toBe("ins");
    expect(splitCellKind(rowAt(rows, 1), "old")).toBe("context");
  });

  it("leaves the missing side empty for one-sided changes", () => {
    const rows = splitDiffRows("@@ -1,2 +1,1 @@\n keep\n-gone");

    expect(rows[1]).toEqual({ kind: "row", oldNo: 1, oldText: "keep", newNo: 1, newText: "keep" });
    expect(rows[2]).toEqual({ kind: "row", oldNo: 2, oldText: "gone", newNo: null, newText: null });
    expect(splitCellKind(rowAt(rows, 2), "new")).toBe("empty");
  });

  it("skips file headers and marks a new file as added-only", () => {
    const rows = splitDiffRows("--- /dev/null\n+++ b/new.ts\n@@ -0,0 +1,2 @@\n+one\n+two");

    expect(rows.some((row) => row.kind === "meta" && row.text.startsWith("@@"))).toBe(true);
    expect(rows[1]).toEqual({ kind: "row", oldNo: null, oldText: null, newNo: 1, newText: "one" });
    expect(splitCellKind(rowAt(rows, 1), "old")).toBe("empty");
  });

  it("treats unnumbered hunk markers as metadata without numbers", () => {
    const rows = splitDiffRows("@@\n-old\n+new");

    expect(rows[0]).toEqual({ kind: "meta", text: "@@" });
    expect(rows[1]).toEqual({ kind: "row", oldNo: null, oldText: "old", newNo: null, newText: "new" });
  });

  it("keeps the truncation marker as a metadata row", () => {
    const rows = splitDiffRows("@@ -1,1 +1,1 @@\n keep\n…");

    expect(rows.at(-1)).toEqual({ kind: "meta", text: "…" });
  });
});

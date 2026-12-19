import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import { describe, expect, it } from "vitest";
import { type McpInlineStager, mcpToolCallResponse } from "./mcp-tools";

const smallPdf = "cG9seWZ1cmdvdCB0ZXN0"; // tiny base64 payload
// One base64 character past the inline budget; length stays a multiple of 4 so
// the payload itself keeps parsing.
const oversized = "Q".repeat(INPUT_LIMITS.mcpInlineResultBytes + 4);
const exactLimit = "Q".repeat(INPUT_LIMITS.mcpInlineResultBytes);

const trackStager = (path: string): { stager: McpInlineStager; staged: { data: string; mimeType: string }[] } => {
  const staged: { data: string; mimeType: string }[] = [];
  return {
    staged,
    stager: (inline) => {
      staged.push(inline);
      return path;
    },
  };
};

describe("mcpToolCallResponse", () => {
  it("keeps a small inline image as a data URL", () => {
    const result = mcpToolCallResponse({ content: [{ type: "image", mimeType: "image/png", data: smallPdf }] });
    expect(result).toEqual({
      success: true,
      contentItems: [{ type: "inputImage", imageUrl: `data:image/png;base64,${smallPdf}` }],
    });
  });

  it("stages an oversized image to a file instead of inlining it", () => {
    const { stager, staged } = trackStager("/agents/a/mcp-tool-files/tool.png");
    const result = mcpToolCallResponse(
      { content: [{ type: "image", mimeType: "image/png", data: oversized }] },
      stager,
    );
    expect(staged).toEqual([{ data: oversized, mimeType: "image/png" }]);
    expect(result.success).toBe(true);
    expect(result.contentItems).toHaveLength(1);
    expect(result.contentItems[0]).toEqual({
      type: "inputText",
      text: expect.stringContaining("/agents/a/mcp-tool-files/tool.png"),
    });
    expect(JSON.stringify(result)).not.toContain(oversized);
  });

  it("keeps the inline image when no stager is available", () => {
    const result = mcpToolCallResponse({ content: [{ type: "image", mimeType: "image/png", data: oversized }] });
    expect(result.contentItems).toEqual([{ type: "inputImage", imageUrl: `data:image/png;base64,${oversized}` }]);
  });

  it("keeps the inline image when staging fails", () => {
    const result = mcpToolCallResponse(
      { content: [{ type: "image", mimeType: "image/png", data: oversized }] },
      () => null,
    );
    expect(result.contentItems).toEqual([{ type: "inputImage", imageUrl: `data:image/png;base64,${oversized}` }]);
  });

  it("stages an oversized embedded resource blob instead of stringifying it", () => {
    const { stager, staged } = trackStager("/agents/a/mcp-tool-files/tool-1.pdf");
    const item = {
      type: "resource",
      resource: { uri: "file:///msg/1.pdf", mimeType: "application/pdf", blob: oversized },
    };
    const result = mcpToolCallResponse({ content: [item] }, stager);
    expect(staged).toEqual([{ data: oversized, mimeType: "application/pdf" }]);
    expect(result.success).toBe(true);
    expect(result.contentItems).toHaveLength(1);
    expect(result.contentItems[0]).toEqual({
      type: "inputText",
      text: expect.stringContaining("/agents/a/mcp-tool-files/tool-1.pdf"),
    });
    expect(JSON.stringify(result)).not.toContain(oversized);
  });

  it("keeps a small embedded resource as structured text", () => {
    const item = {
      type: "resource",
      resource: { uri: "file:///msg/1.pdf", mimeType: "application/pdf", blob: smallPdf },
    };
    const result = mcpToolCallResponse({ content: [item] }, () => "/agents/a/mcp-tool-files/tool.pdf");
    expect(result.contentItems).toEqual([{ type: "inputText", text: JSON.stringify(item) }]);
  });

  it("keeps an image at the size limit inline and stages one just over it", () => {
    const atLimit = mcpToolCallResponse(
      { content: [{ type: "image", mimeType: "image/png", data: exactLimit }] },
      () => "/agents/a/file.png",
    );
    expect(atLimit.contentItems).toEqual([{ type: "inputImage", imageUrl: `data:image/png;base64,${exactLimit}` }]);
    const overLimit = mcpToolCallResponse(
      { content: [{ type: "image", mimeType: "image/png", data: oversized }] },
      () => "/agents/a/file.png",
    );
    expect(overLimit.contentItems[0]?.type).toBe("inputText");
  });
});

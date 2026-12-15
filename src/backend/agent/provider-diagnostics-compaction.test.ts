import { describe, expect, it } from "vitest";
import { isContextTooSmallFailure, isPiCompactionNoOp } from "./provider-diagnostics";

describe("isPiCompactionNoOp", () => {
  it("recognises the bare no-op messages pi emits", () => {
    expect(isPiCompactionNoOp("Nothing to compact (session too small)")).toBe(true);
    expect(isPiCompactionNoOp("Already compacted")).toBe(true);
  });

  it("is case-insensitive", () => {
    expect(isPiCompactionNoOp("nothing to compact (session too small)")).toBe(true);
    expect(isPiCompactionNoOp("ALREADY COMPACTED")).toBe(true);
  });

  it("still matches when the message is wrapped or prefixed", () => {
    expect(isPiCompactionNoOp("Error: Nothing to compact (session too small)")).toBe(true);
    expect(isPiCompactionNoOp("compact failed: Already compacted")).toBe(true);
    expect(isPiCompactionNoOp("  Already compacted  ")).toBe(true);
  });

  it("does not match unrelated failures", () => {
    expect(isPiCompactionNoOp("Request timed out")).toBe(false);
    expect(isPiCompactionNoOp("Pi is not running.")).toBe(false);
    expect(isPiCompactionNoOp("context_length_exceeded")).toBe(false);
    expect(isPiCompactionNoOp("Cannot reduce further without losing the latest exchange")).toBe(false);
  });
});

describe("isContextTooSmallFailure", () => {
  it("recognises the context-too-small family", () => {
    expect(isContextTooSmallFailure("Cannot be reduced further without losing the latest exchange")).toBe(true);
    expect(isContextTooSmallFailure("context_length_exceeded")).toBe(true);
    expect(isContextTooSmallFailure("The prompt is greater than the context length")).toBe(true);
    expect(isContextTooSmallFailure("exceed_context_size_error")).toBe(true);
    expect(isContextTooSmallFailure("leaves no room for generation")).toBe(true);
  });

  it("does not match an ordinary failure", () => {
    expect(isContextTooSmallFailure("Request timed out")).toBe(false);
    expect(isContextTooSmallFailure("Pi is not running.")).toBe(false);
  });
});

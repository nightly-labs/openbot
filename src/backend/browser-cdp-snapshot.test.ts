// @vitest-environment node

import { describe, expect, it } from "vitest";
import { controlIdentity } from "./browser-cdp-snapshot";

describe("browser snapshot file input identity", () => {
  const file = { localName: "input", attributes: ["type", "file", "aria-label", "Upload resume"] };

  it("maps a file input with a non-actionable accessibility role to a button", () => {
    expect(controlIdentity(file, { role: { value: "FileUpload" }, name: { value: "Upload resume" } }, "")).toEqual({
      role: "button",
      name: "Upload resume",
    });
  });

  it("uses the button fallback when a file input has no accessibility node", () => {
    expect(controlIdentity(file, undefined, "")).toEqual({ role: "button", name: "Upload resume" });
  });

  it("preserves an actionable accessibility role", () => {
    expect(controlIdentity(file, { role: { value: "button" }, name: { value: "Choose file" } }, "")).toEqual({
      role: "button",
      name: "Choose file",
    });
  });

  it("does not map other non-actionable accessibility roles to buttons", () => {
    expect(controlIdentity({ localName: "div" }, { role: { value: "generic" } }, "")).toEqual({
      role: "generic",
      name: "",
    });
  });
});

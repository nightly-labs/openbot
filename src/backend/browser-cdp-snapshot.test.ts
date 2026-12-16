// @vitest-environment node

import { describe, expect, it } from "vitest";
import { controlFingerprintIdentity, controlIdentity } from "./browser-cdp-snapshot";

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

  it("resolves strict snapshot refs with the same file input role and name", () => {
    const ax = { role: { value: "FileUpload" }, name: { value: "Upload resume" } };
    expect(controlFingerprintIdentity(file, ax, "", false)).toEqual(controlIdentity(file, ax, ""));
  });

  it("preserves the strict fingerprint for a non-file node without AX data", () => {
    const button = { localName: "button", attributes: ["aria-label", "Action"] };
    expect(controlFingerprintIdentity(button, undefined, "Action", false)).toEqual({
      role: "button",
      name: "",
    });
    expect(controlFingerprintIdentity(button, undefined, "Action", true)).toEqual({
      role: "button",
      name: "Action",
    });
  });

  it("does not map other non-actionable accessibility roles to buttons", () => {
    expect(controlIdentity({ localName: "div" }, { role: { value: "generic" } }, "")).toEqual({
      role: "generic",
      name: "",
    });
  });
});

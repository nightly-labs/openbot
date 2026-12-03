import { randomBytes } from "node:crypto";
import { registerSecretValue, teeLogLines } from "@openbot/logging";
import { afterEach, describe, expect, it } from "vitest";
import { imapReplyLogger, mailFailure } from "./email-errors";

let stopTee: (() => void) | undefined;

afterEach(() => {
  stopTee?.();
  stopTee = undefined;
});

function emailLogLines(): string[] {
  const lines: string[] = [];
  stopTee = teeLogLines(["email"], (line) => lines.push(line));
  return lines;
}

function refusedCommand(responseText: string): Error {
  return Object.assign(new Error("Command failed"), {
    responseStatus: "NO",
    serverResponseCode: "OVERQUOTA",
    responseText,
    executedCommand: 'A7 UID MOVE 1:4 "Archive"',
  });
}

describe("email server reply log", () => {
  it("removes a saved password and the mail address from a refused IMAP command", () => {
    const password = `pw-${randomBytes(8).toString("hex")}`;
    registerSecretValue(password, { allowShort: true });
    const lines = emailLogLines();

    imapReplyLogger({ auth: "password", microsoft: false }).warn({
      err: refusedCommand(`Quota exceeded for person@example.com ${password}`),
    });

    expect(lines).toHaveLength(1);
    expect(lines[0]).toContain("UID MOVE");
    expect(lines[0]).toContain("OVERQUOTA");
    expect(lines[0]).not.toContain(password);
    expect(lines[0]).not.toContain("person@example.com");
  });

  it("removes a saved password from an SMTP reply", () => {
    const password = `pw-${randomBytes(8).toString("hex")}`;
    registerSecretValue(password, { allowShort: true });
    const lines = emailLogLines();
    const error = Object.assign(new Error(`Message rejected ${password}`), {
      responseCode: 554,
      response: `554 5.7.1 rejected for person@example.com ${password}`,
      command: "DATA",
    });

    mailFailure(error, { auth: "password", microsoft: false });

    expect(lines).toHaveLength(1);
    expect(lines[0]).toContain("554");
    expect(lines[0]).not.toContain(password);
    expect(lines[0]).not.toContain("person@example.com");
  });

  it("removes a saved password from the logged command and code", () => {
    const password = `pw-${randomBytes(8).toString("hex")}`;
    registerSecretValue(password, { allowShort: true });
    const lines = emailLogLines();
    const error = Object.assign(new Error("Unexpected reply"), {
      code: `E_${password}`,
      command: `LOGIN person@example.com ${password}`,
    });

    mailFailure(error, { auth: "password", microsoft: false });

    expect(lines).toHaveLength(1);
    expect(lines[0]).toContain("LOGIN");
    expect(lines[0]).not.toContain(password);
    expect(lines[0]).not.toContain("person@example.com");
  });
});

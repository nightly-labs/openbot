import { describe, expect, it } from "vitest";
import { authorizationLink, plainTerminalText, watchAuthorizationLink } from "./provider-pty-browser-link";

const DOMAINS = ["commandcode.ai"];

/** A pseudo-terminal stand-in: the test pushes chunks and reads what the watcher asked to open. */
function fakePty() {
  let listener: ((data: string) => void) | null = null;
  return {
    onData: (next: (data: string) => void) => {
      listener = next;
      return { dispose: () => (listener = null) };
    },
    emit(data: string) {
      listener?.(data);
    },
    get subscribed() {
      return listener !== null;
    },
  };
}

describe("terminal authorization link", () => {
  it("keeps the words of an Ink repaint and drops the control codes", () => {
    // Ink clears the screen, moves the cursor and colours the text; only the words matter here.
    const painted = "\u001b[?25l\u001b[2J\u001b[mCould not open browser.\u001b[0m\r\n\u001b]0;cmdc\u0007";
    expect(plainTerminalText(painted)).toBe("Could not open browser.\n");
  });

  it("accepts an https page on the provider's own domain", () => {
    expect(authorizationLink("See https://commandcode.ai/studio/auth/cli?state=abc.", DOMAINS)).toBe(
      "https://commandcode.ai/studio/auth/cli?state=abc",
    );
    expect(authorizationLink("https://staging.commandcode.ai/studio/auth/cli", DOMAINS)).toBe(
      "https://staging.commandcode.ai/studio/auth/cli",
    );
  });

  it("rejects another site, another scheme, and a lookalike domain", () => {
    expect(authorizationLink("https://example.com/studio/auth/cli", DOMAINS)).toBeNull();
    expect(authorizationLink("https://commandcode.ai.example.com/x", DOMAINS)).toBeNull();
    expect(authorizationLink("http://commandcode.ai/studio/auth/cli", DOMAINS)).toBeNull();
    expect(authorizationLink("no link at all", DOMAINS)).toBeNull();
  });

  it("opens the last link of the fallback message, and only once", async () => {
    const pty = fakePty();
    const opened: string[] = [];
    const watcher = watchAuthorizationLink(pty, DOMAINS, (url) => {
      opened.push(url);
      return Promise.resolve();
    });
    // The CLI prints the message first and the page after it, in a later chunk.
    pty.emit("\u001b[32mCould not open browser. Paste your API key below.\u001b[0m\r\n");
    expect(opened).toEqual([]);
    pty.emit("If your browser doesn't open, go to this link:\r\nhttps://commandcode.ai/studio/auth/cli?state=abc\r\n");
    expect(opened).toEqual(["https://commandcode.ai/studio/auth/cli?state=abc"]);
    pty.emit("https://commandcode.ai/studio/auth/cli?state=second\r\n");
    expect(opened).toHaveLength(1);
    watcher.dispose();
    expect(pty.subscribed).toBe(false);
  });

  it("keeps reading the output so the CLI never blocks on a full buffer", () => {
    const pty = fakePty();
    // No opener: the login still needs a reader, otherwise a chatty `cmd login` stops on a full
    // pseudo-terminal buffer and never finishes.
    const watcher = watchAuthorizationLink(pty, DOMAINS, () => Promise.resolve());
    expect(pty.subscribed).toBe(true);
    for (let index = 0; index < 100; index += 1) pty.emit("x".repeat(1_000));
    expect(pty.subscribed).toBe(true);
    watcher.dispose();
  });
});

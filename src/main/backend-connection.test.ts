import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, test } from "vitest";
import {
  BackendConnectionService,
  inferSignalUrl,
  normalizeBackendUrl,
  readBackendProfile,
  resolveBackendAtStartup,
} from "./backend-connection";

describe("backend-connection", () => {
  const tempDirs: string[] = [];
  const originalFetch = globalThis.fetch;
  const originalAuthUrl = process.env.OPENBOT_AUTH_API_URL;
  const originalSignalUrl = process.env.REMOTE_SIGNAL_URL;

  function makeTempDir(): string {
    const dir = mkdtempSync(join(tmpdir(), "openbot-backend-conn-"));
    tempDirs.push(dir);
    return dir;
  }

  afterEach(() => {
    globalThis.fetch = originalFetch;
    if (originalAuthUrl === undefined) delete process.env.OPENBOT_AUTH_API_URL;
    else process.env.OPENBOT_AUTH_API_URL = originalAuthUrl;
    if (originalSignalUrl === undefined) delete process.env.REMOTE_SIGNAL_URL;
    else process.env.REMOTE_SIGNAL_URL = originalSignalUrl;
    for (const dir of tempDirs.splice(0)) {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test("normalizes LAN IP and loopback origins and infers signal URL", () => {
    expect(normalizeBackendUrl("http://192.168.88.173:5643/")).toBe("http://192.168.88.173:5643");
    expect(normalizeBackendUrl("https://bot.example.com")).toBe("https://bot.example.com");
    expect(inferSignalUrl("http://192.168.88.173:5643")).toBe("ws://192.168.88.173:5643/v1/signal");
    expect(inferSignalUrl("https://bot.example.com")).toBe("wss://bot.example.com/v1/signal");
    expect(() => normalizeBackendUrl("http://example.com:5643")).toThrow();
  });

  test("manual backend selection persists and overrides env on startup", async () => {
    const dir = makeTempDir();
    let relaunched = false;
    const service = new BackendConnectionService(dir, () => {
      relaunched = true;
    });
    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ service: "openbot-auth-api", status: "ready" }), { status: 200 })) as unknown as typeof fetch;

    await service.update({
      mode: "manual",
      selectedUrl: "http://192.168.88.173:5643",
      addCustomUrl: "http://192.168.88.173:5643",
      relaunch: false,
    });
    expect(relaunched).toBe(false);

    const profile = await readBackendProfile(dir);
    expect(profile.mode).toBe("manual");
    expect(profile.selectedUrl).toBe("http://192.168.88.173:5643");
    expect(profile.customUrls).toContain("http://192.168.88.173:5643");

    process.env.OPENBOT_AUTH_API_URL = "http://localhost:4533";
    await resolveBackendAtStartup(dir, false);
    expect(process.env.OPENBOT_AUTH_API_URL).toBe("http://192.168.88.173:5643");
    expect(process.env.REMOTE_SIGNAL_URL).toBe("ws://192.168.88.173:5643/v1/signal");
  });
});

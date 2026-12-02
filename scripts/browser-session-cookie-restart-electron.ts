import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { dirname, join } from "node:path";
import type { AgentBrowserProfile } from "@openbot/contracts/ipc";
import { redactText } from "@openbot/logging";
import { app, BrowserWindow, type Cookie, session, type WebContents, webContents } from "electron";
import { z } from "zod";
import { BrowserHost } from "../src/backend/browser-host";
import { SESSION_COOKIE_LIFETIME_SECONDS } from "../src/backend/browser-session-cookies";
import { agentBrowserSessionKey } from "../src/backend/browser-state";
import { runCauseEffect } from "../src/backend/effect-boundary";

const argument = (name: string) => {
  const value = process.argv.find((item) => item.startsWith(`--${name}=`))?.slice(name.length + 3);
  if (!value) throw new Error(`Missing ${name}.`);
  return value;
};
const fixtureRoot = argument("fixture-root");
const reportPath = argument("report-path");
const runId = argument("run-id");
const stage = z.enum(["sign-in", "after-restart"]).parse(argument("stage"));

const statePath = join(fixtureRoot, "tabs.json");
const SHARED_PARTITION = "persist:openbot-browser";
const AGENT_PARTITION = `persist:openbot-browser-agent-${agentBrowserSessionKey("agent-a")}`;
const hostOptions = {
  browserProfile: (agentId: string): AgentBrowserProfile =>
    agentId === "agent-a" ? { kind: "agent" } : { kind: "shared" },
  profileExists: () => false,
};
const SIGN_IN_COOKIES = ["sid=signed-in; Path=/; HttpOnly", "note=max-age; Path=/", "short=1; Path=/; Max-Age=600"];

const receivedCookies = new Map<string, string>();
const server = createServer((request, response) => {
  const path = new URL(request.url ?? "/", "http://fixture").pathname;
  receivedCookies.set(path, request.headers.cookie ?? "");
  if (path.endsWith("sign-in")) response.setHeader("Set-Cookie", [...SIGN_IN_COOKIES, "gone=1; Path=/"]);
  if (path === "/sign-out") response.setHeader("Set-Cookie", "gone=; Path=/; Max-Age=0");
  if (path === "/mixed-case") {
    response.writeHead(200, [
      ["Set-Cookie", "upper=1; Path=/"],
      ["set-cookie", "lower=1; Path=/"],
      ["set-cookie", "cleared=; Path=/"],
      ["Content-Type", "text/html; charset=utf-8"],
    ]);
    response.end('<!doctype html><meta charset="utf-8"><title>Fixture</title><p>Fixture</p>');
    return;
  }
  response.setHeader("Content-Type", "text/html; charset=utf-8");
  response.end('<!doctype html><meta charset="utf-8"><title>Fixture</title><p>Fixture</p>');
});

const reportSchema = z.object({ runId: z.literal(runId), status: z.string(), cases: z.array(z.string()) });
type ReportDetails =
  | { stage: string; reason: string }
  | { sourceSha: string; electron: string; scope: string }
  | Record<never, never>;
const cases: string[] = [];
let browser: BrowserHost | undefined;

void main().catch((error) => {
  process.stderr.write(`${redactText(String(error))}\n`);
  app.exit(1);
});

async function main(): Promise<void> {
  app.setPath("userData", join(fixtureRoot, "profile"));
  app.setPath("sessionData", join(fixtureRoot, "session"));
  if (process.platform === "darwin") app.setActivationPolicy("accessory");
  try {
    if (stage === "after-restart")
      cases.push(...reportSchema.parse(JSON.parse(await readFile(reportPath, "utf8"))).cases);
    await new Promise<void>((resolve, reject) => {
      server.once("error", reject);
      server.listen(0, "127.0.0.1", resolve);
    });
    const address = server.address();
    assert(address && typeof address === "object", "Fixture server address missing.");
    const page = (name: string) => `http://127.0.0.1:${address.port}/${name}`;
    await app.whenReady();
    browser = new BrowserHost(newWindow(), join(fixtureRoot, "downloads"), statePath, hostOptions);
    const host = browser;
    const openLoaded = async (url: string, open: () => Promise<{ id: string }>) => {
      const loaded = loadedContents(host, url);
      const tab = await open();
      return { tab, contents: await loaded };
    };

    if (stage === "sign-in") {
      const now = Date.now() / 1000;
      const shared = await openLoaded(page("sign-in"), () => runCauseEffect(host.open(page("sign-in"))));
      const sharedCookie = (name: string) => cookieNamed(SHARED_PARTITION, name);
      const sid = await sharedCookie("sid");
      assert.equal(sid.session, false);
      assert(
        Math.abs((sid.expirationDate ?? 0) - (now + SESSION_COOKIE_LIFETIME_SECONDS)) < 120,
        "The session cookie did not get the kept lifetime.",
      );
      recordCase("server-session-cookie-gets-kept-lifetime");
      const note = await sharedCookie("note");
      assert.equal(note.value, "max-age");
      assert.equal(note.session, false);
      recordCase("cookie-value-is-not-read-as-an-attribute");
      const short = await sharedCookie("short");
      assert((short.expirationDate ?? Number.POSITIVE_INFINITY) < now + 3600, "A cookie with Max-Age was changed.");
      recordCase("cookie-with-expiry-keeps-site-lifetime");
      assert.equal((await sharedCookie("gone")).session, false);
      const signedOut = loadedContents(host, page("sign-out"));
      await runCauseEffect(host.loadUrl(shared.tab.id, page("sign-out")));
      await signedOut;
      assert.equal(
        (await cookies(SHARED_PARTITION)).some((cookie) => cookie.name === "gone"),
        false,
      );
      recordCase("site-deletion-still-deletes");

      await openLoaded(page("agent-sign-in"), () =>
        runCauseEffect(host.open(page("agent-sign-in"), "thread-a", "agent-a")),
      );
      assert.equal((await cookieNamed(AGENT_PARTITION, "sid")).session, false);
      recordCase("agent-own-session-gets-kept-lifetime");

      const privateTab = await openLoaded(page("private-sign-in"), () =>
        runCauseEffect(host.openPrivate(page("private-sign-in"))),
      );
      const privateSid = (await privateTab.contents.session.cookies.get({ name: "sid" }))[0];
      assert(privateSid, "The private tab did not get the sign-in cookie.");
      assert.equal(privateSid.session, true);
      recordCase("private-tab-keeps-session-cookie");
      const privateImport = await runCauseEffect(host.importSignIn(privateTab.tab.id, [importedCookie()]));
      assert.equal(privateImport.cookies, 1);
      assert.equal((await privateTab.contents.session.cookies.get({ name: "imported" }))[0]?.session, true);
      recordCase("private-tab-import-stays-session-only");

      const imported = await runCauseEffect(host.importSignIn(shared.tab.id, [importedCookie()]));
      assert.equal(imported.cookies, 1);
      assert.equal((await sharedCookie("imported")).session, false);
      recordCase("imported-session-cookie-gets-kept-lifetime");

      const mixedCase = loadedContents(host, page("mixed-case"));
      await runCauseEffect(host.loadUrl(shared.tab.id, page("mixed-case")));
      await mixedCase;
      assert.equal((await sharedCookie("upper")).session, false);
      assert.equal((await sharedCookie("lower")).session, false);
      recordCase("every-set-cookie-header-case-gets-kept-lifetime");
      assert.equal((await sharedCookie("cleared")).session, true);
      recordCase("empty-value-clear-stays-session-only");
      await writeReport("signed-in");
    } else {
      const names = (await cookies(SHARED_PARTITION)).map((cookie) => cookie.name).sort();
      assert.deepEqual(names, ["imported", "lower", "note", "short", "sid", "upper"]);
      recordCase("shared-session-cookies-survive-restart");
      assert.equal((await cookieNamed(AGENT_PARTITION, "sid")).value, "signed-in");
      recordCase("agent-session-cookie-survives-restart");
      await openLoaded(page("account"), () => runCauseEffect(host.open(page("account"))));
      const sent = new Set((receivedCookies.get("/account") ?? "").split("; "));
      assert(sent.has("sid=signed-in") && sent.has("imported=1"), "The restarted browser did not send the sign-in.");
      recordCase("restarted-browser-sends-sign-in");
      await writeReport("passed", {
        sourceSha: argument("source-sha"),
        electron: process.versions.electron,
        scope:
          "Two owned hidden native processes on one temporary profile and a loopback site. BrowserHost signs in through Set-Cookie and a sign-in import in the shared session, an agent session and a private tab, then a new process reads the stored cookies and loads a page. No provider calls, no agent service, no Team API transport.",
      });
    }
  } catch (error) {
    await writeReport("failed", { stage, reason: redactText(String(error)) });
    process.exitCode = 1;
  } finally {
    if (browser) await runCauseEffect(browser.destroy());
    for (const window of BrowserWindow.getAllWindows()) window.destroy();
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    app.exit(Number(process.exitCode ?? 0));
  }
}

function importedCookie() {
  return {
    name: "imported",
    value: "1",
    domain: "127.0.0.1",
    path: "/",
    secure: false,
    httpOnly: true,
    sameSite: "lax" as const,
    expirationDate: null,
  };
}

function cookies(partition: string): Promise<Cookie[]> {
  return session.fromPartition(partition).cookies.get({});
}

async function cookieNamed(partition: string, name: string): Promise<Cookie> {
  const cookie = (await cookies(partition)).find((candidate) => candidate.name === name);
  assert(cookie, `Missing cookie ${name} in ${partition}.`);
  return cookie;
}

function newWindow(): BrowserWindow {
  return new BrowserWindow({
    show: false,
    width: 1024,
    height: 768,
    focusable: false,
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false },
  });
}

function loadedContents(host: BrowserHost, url: string): Promise<WebContents> {
  return new Promise((resolve) => {
    const check = () => {
      const contents = webContents.getAllWebContents().find((item) => item.getURL() === url && !item.isLoading());
      if (!contents) return false;
      unsubscribe();
      resolve(contents);
      return true;
    };
    const unsubscribe = host.onChanged(() => void check());
    check();
  });
}

async function writeReport(status: string, extra: ReportDetails = {}): Promise<void> {
  await mkdir(dirname(reportPath), { recursive: true });
  await writeFile(reportPath, `${JSON.stringify({ status, runId, cases, ...extra }, null, 2)}\n`);
}

function recordCase(name: string): void {
  cases.push(name);
  process.stdout.write(`${JSON.stringify({ runId, stage, case: name, status: "passed" })}\n`);
}

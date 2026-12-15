import assert from "node:assert/strict";
import { constants } from "node:fs";
import { mkdir, mkdtemp, open, readFile, rm, utimes, writeFile } from "node:fs/promises";
import { createServer, type ServerResponse } from "node:http";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import type { BrowserBounds } from "@openbot/contracts/ipc";
import { type DynamicRecord, isDynamicRecord, isNumber, isString } from "@openbot/contracts/runtime-values";
import { Effect } from "effect";
import {
  app,
  BrowserWindow,
  clipboard,
  type DownloadItem,
  type Event as ElectronEvent,
  type WebContents,
  type WebContentsConsoleMessageEventParams,
  webContents,
} from "electron";
import { BrowserUploads } from "../src/backend/agent/browser-uploads";
import { attachmentCall } from "../src/backend/attachment-effects";
import { CONSENT_WORLD } from "../src/backend/browser-consent";
import { BrowserHost } from "../src/backend/browser-host";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { type DynamicToolResult, getString } from "../src/backend/protocol";
import { runSecretHandoffScenario } from "./browser-secret-smoke";
import { waitForPresentedFrame } from "./browser-smoke-frames";
import { parseBrowserToolText } from "./browser-snapshot-text";

let cachedPageVersion = 1;
let slowDocumentVersion = 0;
let actionNavigationRequests = 0;
let releaseActionNavigation = (): void => {};
const actionNavigationReleased = new Promise<void>((resolve) => {
  releaseActionNavigation = resolve;
});
let browserToolCall = 0;
let stuckTakeoverLoads = 0;
let slowScriptDelayMs = 0;
let slowScriptsSent = 0;
let onSlowScriptSent = (): void => {};
const recordedIdentityAgents: Record<string, string> = {};

interface PersistenceSnapshot {
  ready: true;
  cookie: string;
  localStorage: string | null;
  indexedDb: string | null;
}

const stalledResponses: ServerResponse[] = [];

const server = createServer((request, response) => {
  const url = new URL(request.url ?? "/", "http://127.0.0.1");
  if (url.pathname === "/slow-script-page") {
    response.setHeader("content-type", "text/html; charset=utf-8");
    response.end(`<main></main><script src="/slow-script.js${url.search}"></script>`);
    return;
  }
  if (url.pathname === "/slow-script.js") {
    response.setHeader("content-type", "text/javascript; charset=utf-8");
    setTimeout(() => {
      response.end("document.querySelector('main').textContent = 'Account name';");
      slowScriptsSent += 1;
      onSlowScriptSent();
    }, slowScriptDelayMs);
    return;
  }
  if (url.pathname === "/takeover-stuck") {
    stuckTakeoverLoads += 1;
    response.setHeader("content-type", "text/html; charset=utf-8");
    response.end(
      `<input aria-label="Code" id="code"><script>window.loadNumber = ${stuckTakeoverLoads};${
        stuckTakeoverLoads === 1 ? "setTimeout(() => { for (;;) {} }, 300);" : ""
      }</script>`,
    );
    return;
  }
  if (url.pathname === "/takeover-healthy") {
    response.setHeader("content-type", "text/html; charset=utf-8");
    response.end(`<input aria-label="Code" id="code">`);
    return;
  }
  if (url.pathname === "/focus-navigation") {
    response.setHeader("content-type", "text/html; charset=utf-8");
    response.end(`<input aria-label="Search" autofocus><a href="/focus-navigation?next">Next page</a>`);
    return;
  }
  if (url.pathname === "/popup-parent") {
    response.setHeader("content-type", "text/html; charset=utf-8");
    response.end(`<style>
      html { overflow-y: scroll; }
      body { min-height: 120vh; }
      ::-webkit-scrollbar { width: 16px; }
      </style><h1>Sign in</h1>
      <button onclick="window.auth = window.open('/popup-login', 'auth')"><span style="display:block">Sign in with account</span></button>
      <button onclick="window.auth = window.open('', 'auth'); auth.location.href='/popup-login'">Blank popup</button>
      <button onclick="window.open('http://localhost:' + location.port + '/popup-login', 'cross-auth')">Cross-origin sign-in</button>
      <iframe title="Embedded sign-in" src="http://localhost:${request.headers.host?.split(":").at(-1)}/popup-launcher"></iframe>
      <a href="/popup-login" target="_blank">Independent tab</a>
      <form action="/popup-post" method="POST" target="_blank"><input name="state" value="local-state"><button>Post sign-in</button></form>
      <p id="result">Signed out</p><script>
      document.cookie='popup_session=shared; Path=/';
      addEventListener('resize', () => {
        const expected = window.callbackViewport;
        if (expected) {
          window.callbackExpired = true;
        }
      });
      addEventListener('message', event => {
        if (event.origin === location.origin && event.data === 'signed-in') document.querySelector('#result').textContent = window.callbackExpired ? 'Sign-in expired after resize' : 'Signed in';
      });
      </script>`);
    return;
  }
  if (url.pathname === "/popup-launcher") {
    response.setHeader("content-type", "text/html; charset=utf-8");
    response.end(`<button onclick="window.open('/popup-login', 'frame-auth')"><span style="display:block">Iframe sign-in</span></button>
      <div style="position:relative;width:max-content">
        <button onclick="window.open('/popup-login', 'blocked-auth')"><span>Blocked frame sign-in</span></button>
        <div style="position:absolute;inset:0">Covering layer</div>
      </div>`);
    return;
  }
  if (url.pathname === "/popup-login") {
    response.setHeader("content-type", "text/html; charset=utf-8");
    response.end(
      `<h1>Choose account</h1><button onclick="location.href='http://127.0.0.1:' + location.port + '/popup-callback'"><span style="display:block">Use test account</span></button>`,
    );
    return;
  }
  if (url.pathname === "/popup-callback") {
    response.setHeader("content-type", "text/html; charset=utf-8");
    response.end(`<script>opener.parent.postMessage('signed-in', location.origin); window.close();</script>`);
    return;
  }
  if (url.pathname === "/popup-post") {
    let body = "";
    request.on("data", (chunk) => {
      body += chunk;
    });
    request.on("end", () => {
      response.setHeader("content-type", "text/html; charset=utf-8");
      response.end(
        `<h1>${request.method === "POST" && body === "state=local-state" ? "Post received" : "Post lost"}</h1>`,
      );
    });
    return;
  }
  if (url.pathname === "/cached") {
    response.writeHead(200, {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "public, max-age=3600",
    });
    response.end(`<main>version:${cachedPageVersion}</main>`);
    return;
  }
  if (url.pathname === "/download") {
    response.writeHead(200, {
      "content-type": "text/plain",
      "content-disposition": 'attachment; filename="openbot-smoke.txt"',
    });
    response.end("local download");
    return;
  }
  if (url.pathname === "/stalled-download") {
    response.writeHead(200, {
      "content-type": "application/octet-stream",
      "content-length": "1048576",
      "content-disposition": 'attachment; filename="openbot-stalled.bin"',
    });
    response.write("stalled download");
    setTimeout(() => response.destroy(), 30_000).unref();
    return;
  }
  if (url.pathname === "/settle") {
    response.setHeader("content-type", "text/plain; charset=utf-8");
    setTimeout(() => response.end("settled"), 100);
    return;
  }
  if (url.pathname === "/cookie") {
    if (url.searchParams.has("set")) response.setHeader("set-cookie", "openbot=shared; Path=/");
    response.setHeader("content-type", "text/html; charset=utf-8");
    response.end(`<main>cookie:${request.headers.cookie ?? "none"}</main><span data-load-environment></span><script>
      document.querySelector('[data-load-environment]').textContent = 'load-environment:' + innerWidth + ':' + (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') + ':' + (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'reduce' : 'motion');
    </script>`);
    return;
  }
  if (url.pathname === "/headers") {
    response.setHeader("content-type", "text/html; charset=utf-8");
    recordedIdentityAgents[url.searchParams.get("source") ?? "document"] = String(request.headers["user-agent"] ?? "");
    const requestHeaders = JSON.stringify(request.headers).replaceAll("<", "\\u003c");
    response.end(`<main></main><script>
      document.querySelector("main").textContent = JSON.stringify({
        requestHeaders: ${requestHeaders},
        navigatorUserAgent: navigator.userAgent,
        navigatorBrands: navigator.userAgentData?.brands ?? [],
        navigatorPlatform: navigator.userAgentData?.platform,
        navigatorMobile: navigator.userAgentData?.mobile,
        navigatorWebdriver: navigator.webdriver,
      });
    </script>`);
    return;
  }
  if (url.pathname === "/hints-away") {
    const host = request.headers.host ?? "127.0.0.1";
    response.writeHead(302, { location: `http://${host.replace("127.0.0.1", "localhost")}/hints` });
    response.end();
    return;
  }
  if (url.pathname === "/hints") {
    response.setHeader("content-type", "text/html; charset=utf-8");
    response.setHeader("accept-ch", REQUESTED_HINTS.map(([header]) => header).join(", "));
    const requestHeaders = JSON.stringify(request.headers).replaceAll("<", "\\u003c");
    response.end(`<main></main><script>
      navigator.userAgentData.getHighEntropyValues(${JSON.stringify(REQUESTED_HINTS.map(([, key]) => key))}).then((values) => {
        document.querySelector("main").textContent = JSON.stringify({ requestHeaders: ${requestHeaders}, values });
      });
    </script>`);
    return;
  }
  if (url.pathname === "/abort") {
    response.destroy();
    return;
  }
  if (url.pathname === "/identity-frame") {
    const host = request.headers.host ?? "127.0.0.1";
    const sibling = host.startsWith("127.0.0.1")
      ? host.replace("127.0.0.1", "localhost")
      : host.replace("localhost", "127.0.0.1");
    response.setHeader("content-type", "text/html; charset=utf-8");
    response.end(
      `<main>identity frame host</main><iframe title="Identity frame" src="http://${sibling}/headers?source=iframe"></iframe>
<script>navigator.serviceWorker?.register("/sw-identity.js").catch(() => undefined);</script>`,
    );
    return;
  }
  if (url.pathname === "/sw-identity.js") {
    response.setHeader("content-type", "application/javascript; charset=utf-8");
    response.end(`self.addEventListener("install", (event) => {
  event.waitUntil(fetch("/headers?source=worker").then(() => self.skipWaiting()).catch(() => undefined));
});`);
    return;
  }
  if (url.pathname === "/headers-report") {
    response.setHeader("content-type", "application/json; charset=utf-8");
    response.end(JSON.stringify(recordedIdentityAgents));
    return;
  }
  if (url.pathname === "/clipboard-frame") {
    response.setHeader("content-type", "text/html; charset=utf-8");
    response.end(`<textarea style="position:fixed;inset:0;width:100%;height:100%"></textarea>
      <script>document.querySelector('textarea').addEventListener('paste', event => {
        window.__pasteEvent = event.clipboardData.getData('text/plain');
      });</script>`);
    return;
  }
  if (url.pathname === "/cookie-banner") {
    const acceptOnly = url.searchParams.has("accept-only");
    const manual = url.searchParams.has("manual");
    const shadow = url.searchParams.has("shadow");
    const banner = shadow
      ? `<div id="notice" style="position:fixed;bottom:0;left:0;right:0;padding:16px;background:#eee">
        <banner-text></banner-text><banner-actions></banner-actions>
      </div>`
      : `<div id="notice" style="position:fixed;bottom:0;left:0;right:0;padding:16px;background:#eee">
        <p>We use cookies to improve this site. Read more about how we use cookies.</p>
        <button onclick="decide('accepted')">Accept all</button>
        ${acceptOnly ? "" : `<button onclick="decide('rejected')">Reject all</button>`}
      </div>`;
    const components = `
        customElements.define("banner-text", class extends HTMLElement {
          connectedCallback() { this.attachShadow({ mode: "open" }).innerHTML = "<p>We use cookies to improve this site.</p>"; }
        });
        customElements.define("banner-actions", class extends HTMLElement {
          connectedCallback() {
            this.attachShadow({ mode: "open" }).innerHTML =
              "<button onclick=\\"decide('accepted')\\">Accept all</button><button onclick=\\"decide('rejected')\\">Reject all</button>";
          }
        });`;
    response.setHeader("content-type", "text/html; charset=utf-8");
    response.end(`<!doctype html>
      <title>Cookie banner</title>
      <main><output>banner</output></main>
      ${acceptOnly ? banner : ""}
      <script>
        function decide(value) {
          document.querySelector("output").textContent = value;
          document.getElementById("notice").remove();
        }
        ${shadow ? components : ""}
        ${acceptOnly || manual ? "" : `setTimeout(() => document.body.insertAdjacentHTML("beforeend", ${JSON.stringify(banner)}), 300);`}
      </script>`);
    return;
  }
  if (url.pathname === "/frame") {
    const frameActionLabel = url.searchParams.get("action_label") ?? "Frame action";
    const frameFileLabel = url.searchParams.get("file_label") ?? "Frame files";
    response.setHeader("content-type", "text/html; charset=utf-8");
    response.end(
      `<button aria-label="${frameActionLabel}" onclick="const trusted=event.isTrusted;fetch('/settle').then(()=>{this.textContent='Frame settled:5:'+trusted})">${frameActionLabel}</button>
       <button aria-label="Schedule frame navigation" onclick="setTimeout(() => location.href='/frame-next', 1000)">Schedule frame navigation</button>
       <input aria-label="Frame field" oninput="document.querySelector('output').textContent='Frame input:' + this.value + ':' + event.isTrusted" onkeydown="if (event.key === 'Enter') document.querySelector('output').textContent += '|Frame key:' + event.isTrusted" />
       <input type="file" aria-label="${frameFileLabel}" />
       <output>Frame ready</output>`,
    );
    return;
  }
  if (url.pathname === "/frame-next") {
    response.setHeader("content-type", "text/html; charset=utf-8");
    response.end(
      `<button aria-label="Replacement frame action">Replacement frame action</button><input type="file" aria-label="Frame files" />`,
    );
    return;
  }
  if (url.pathname === "/same-frame") {
    response.setHeader("content-type", "text/html; charset=utf-8");
    response.end(
      `<button aria-label="Same-origin action" onclick="document.querySelector('output').textContent='Same-origin:' + event.isTrusted">Same-origin action</button>
       <label>Mode <select aria-label="Same-origin mode" oninput="this.dataset.inputTrusted=String(event.isTrusted)" onchange="this.dataset.changeTrusted=String(event.isTrusted)"><option value="a">Alpha</option><option value="b">Beta</option></select></label>
       <label>Collision <select aria-label="Same-origin collision"><option value="first">target</option><option value="target">Second</option><option value="third">Second</option></select></label>
       <label>Tags <select multiple size="3" aria-label="Same-origin tags" oninput="this.dataset.inputTrusted=String(event.isTrusted)" onchange="this.dataset.changeTrusted=String(event.isTrusted)"><option value="a">Alpha</option><option value="b">Beta</option><option value="c">Gamma</option></select></label>
       <label><input type="radio" name="same-choice" aria-label="Same-origin primary choice" checked />Primary</label>
       <input aria-label="Same-origin field" value="a" />
       <output>Same-origin ready</output>`,
    );
    return;
  }
  if (url.pathname === "/frame-files") {
    const label = url.searchParams.get("file_label") ?? "Nested files";
    response.setHeader("content-type", "text/html; charset=utf-8");
    response.end(`<input type="file" aria-label="${label}" /><output>${label} ready</output>`);
    return;
  }
  if (url.pathname === "/grid") {
    response.setHeader("content-type", "text/html; charset=utf-8");
    response.end(`<!doctype html><body style="margin:0">
      <canvas id="grid" width="400" height="200"></canvas>
      <input aria-label="Grid filter" />
      <output id="grid-state">{}</output>
      <script>
        const cells = {};
        const canvas = document.getElementById('grid');
        const state = document.getElementById('grid-state');
        let row = 0;
        let column = 0;
        let pending = '';
        const commit = () => {
          if (pending) cells[String.fromCharCode(65 + column) + (row + 1)] = pending;
          pending = '';
          state.textContent = JSON.stringify(cells);
        };
        canvas.addEventListener('mousedown', (event) => {
          const bounds = canvas.getBoundingClientRect();
          commit();
          column = Math.floor((event.clientX - bounds.left) / 100);
          row = Math.floor((event.clientY - bounds.top) / 40);
        });
        window.addEventListener('keydown', (event) => {
          if (event.key !== 'Tab' && event.key !== 'Enter') return;
          event.preventDefault();
          commit();
          if (event.key === 'Tab') column += 1;
          else {
            row += 1;
            column = 0;
          }
        });
        window.addEventListener('keypress', (event) => {
          if (event.key.length === 1) pending += event.key;
        });
      </script>`);
    return;
  }
  if (url.pathname === "/keys") {
    response.setHeader("content-type", "text/html; charset=utf-8");
    response.end(`<!doctype html>
      <form onsubmit="event.preventDefault();document.querySelector('output').textContent='form-submit:' + event.isTrusted"><input aria-label="Query" /><button type="submit" aria-label="Search">Search</button></form>
      <textarea aria-label="Body" onkeypress="document.querySelector('#keypress-log').textContent='keypress:' + event.key + ':' + event.shiftKey"></textarea>
      <output id="keypress-log">no keypress</output>
      <div id="shadow-host"></div>
      <iframe title="Trigger frame" src="/frame-files?file_label=Trigger+files"></iframe>
      <output>ready</output>
      <script>
        document.querySelector('#shadow-host').attachShadow({ mode: 'open' }).innerHTML =
          '<iframe title="Shadow frame" src="/frame-files?file_label=Shadow+frame+files"></iframe>';
      </script>`);
    return;
  }
  if (url.pathname === "/spinning-frame") {
    response.setHeader("content-type", "text/html; charset=utf-8");
    response.end(`<!doctype html><body>
      <button type="button">Blocked frame button</button>
      <script>
        addEventListener('message', (event) => {
          if (event.data !== 'spin') return;
          parent.postMessage('spinning', '*');
          setTimeout(() => { while (true) {} }, 0);
        });
        parent.postMessage('frame-ready', '*');
      </script>`);
    return;
  }
  if (url.pathname === "/blocking-frame") {
    response.setHeader("content-type", "text/html; charset=utf-8");
    response.end(`<!doctype html>
      <output>blocking frame ready</output>
      <script>
        addEventListener('message', (event) => {
          if (event.data === 'frame-ready') document.querySelector('output').textContent = 'frame ready';
          if (event.data === 'spinning') document.querySelector('output').textContent = 'frame spinning';
        });
      </script>`);
    return;
  }
  if (url.pathname === "/diagnostic-error") {
    response.writeHead(503, { "content-type": "text/plain" });
    response.end("expected diagnostic failure");
    return;
  }
  if (url.pathname === "/console-script") {
    response.setHeader("content-type", "text/javascript; charset=utf-8");
    response.end("console.error('external diagnostic marker');");
    return;
  }
  if (url.pathname === "/stalled-document") {
    response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    response.write("<!doctype html>");
    return;
  }
  if (url.pathname === "/slow-document") {
    slowDocumentVersion += 1;
    const version = slowDocumentVersion;
    response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    response.write("<!doctype html><main>loading</main>");
    const finish = () => response.end(`<script>document.querySelector('main').textContent='ready:${version}'</script>`);
    if (url.search === "?action") {
      actionNavigationRequests += 1;
      void actionNavigationReleased.then(finish);
    } else setTimeout(finish, 250);
    return;
  }
  if (url.pathname === "/redirect-start") {
    response.setHeader("content-type", "text/html; charset=utf-8");
    response.end(
      `<!doctype html><script>setTimeout(() => location.replace('/redirect-end${url.search}'), 0)</script><img src="/redirect-image">`,
    );
    return;
  }
  if (url.pathname === "/stalled-load") {
    response.setHeader("content-type", "text/html; charset=utf-8");
    response.end(`<!doctype html><main>Stalled page</main><img src="/stalled-image">`);
    return;
  }
  if (url.pathname === "/stalled-image") {
    stalledResponses.push(response);
    return;
  }
  if (url.pathname === "/redirect-image") {
    setTimeout(() => response.end(), 300);
    return;
  }
  if (url.pathname === "/redirect-end") {
    response.setHeader("content-type", "text/html; charset=utf-8");
    if (url.search === "?slow") {
      response.write("<!doctype html><main>loading</main>");
      setTimeout(() => response.end("<script>document.querySelector('main').textContent='redirected'</script>"), 200);
    } else response.end("<!doctype html><main>redirected</main>");
    return;
  }
  if (url.pathname === "/v2") {
    const port = request.socket.localPort;
    response.setHeader("content-type", "text/html; charset=utf-8");
    response.end(`<!doctype html>
      <label>Mode <select aria-label="Mode" oninput="this.dataset.inputTrusted=String(event.isTrusted)" onchange="this.dataset.changeTrusted=String(event.isTrusted)"><option value="a">Alpha</option><option value="b">Beta</option><option value="">Any mode</option></select></label>
      <span id="sort-host"></span>
      <label><input type="checkbox" aria-label="Agree" />Agree</label>
      <label><input type="radio" name="choice" aria-label="Primary choice" checked />Primary</label>
      <label><input type="radio" name="choice" aria-label="Secondary choice" />Secondary</label>
      <div contenteditable="true" role="textbox" aria-label="Notes" onkeydown="if (event.key === 'Enter') document.querySelector('output').textContent='notes-submit:' + event.isTrusted"></div>
      <input type="number" aria-label="Quantity" value="12" />
      <button aria-label="Duplicate">One</button><button aria-label="Duplicate">Two</button>
      <button aria-label="Accessible override" onclick="document.querySelector('output').textContent='visible-text:' + event.isTrusted">Unique action text</button>
      <span style="position:relative;display:inline-block"><button aria-label="Covered">Covered</button><span style="position:absolute;inset:0;z-index:2" aria-hidden="true"></span></span>
      <span style="position:relative;display:inline-block"><button style="width:200px" aria-label="Partially covered" onclick="document.querySelector('output').textContent='partial:' + event.isTrusted">Partially covered</button><span style="position:absolute;left:70px;right:70px;top:0;bottom:0;z-index:2" aria-hidden="true"></span></span>
      <style>.pseudo-option{position:relative;display:inline-block;width:160px;height:28px}.pseudo-option input{position:absolute;left:8px;top:6px;margin:0}.pseudo-option::after{content:'';position:absolute;inset:0}</style>
      <label class="pseudo-option"><input type="radio" name="pay" aria-label="Pay by card" />Card</label>
      <span class="pseudo-option"><input type="radio" name="pay" aria-label="Pay by transfer" /></span>
      <span hidden data-hidden-wait>hidden wait sentinel</span>
      <button aria-label="SPA" onclick="setTimeout(() => { history.pushState({}, '', '/v2#done'); document.querySelector('output').textContent='SPA done'; }, 20)">SPA</button>
      <button draggable="true" aria-label="Drag source">Drag source</button><button aria-label="Drop target" ondragover="event.preventDefault();requestAnimationFrame(() => { this.dataset.dropFrame = 'yes'; })" ondrop="event.preventDefault();document.querySelector('output').textContent=this.dataset.dropFrame === 'yes' ? 'drag:' + event.isTrusted : 'drag:no-frame';delete this.dataset.dropFrame">Drop target</button>
      <input type="file" aria-label="Files" onchange="document.querySelector('output').textContent=this.files[0]?.name || ''" />
      <button aria-label="Attach files" onclick="const input = document.createElement('input'); input.type = 'file'; input.onchange = () => { document.querySelector('output').textContent = 'chooser:' + (input.files[0]?.name || ''); }; input.click()">Attach files</button>
      <button aria-label="No chooser">No chooser</button>
      <canvas width="40" height="20" style="display:block;width:80px;height:40px" onclick="document.querySelector('output').textContent='canvas:' + event.isTrusted"></canvas>
      <iframe title="Same origin frame" src="/same-frame"></iframe>
      <iframe title="Cross origin frame" src="http://localhost:${port}/frame?frame_token=frame-secret"></iframe>
      <div id="shadow"></div><output>ready</output>
      <script src="/console-script?console_token=console-secret"></script>
      <script>
        const root = document.querySelector('#shadow').attachShadow({ mode: 'open' });
        root.innerHTML = '<button aria-label="Shadow action">Shadow action</button>';
        root.querySelector('button').onclick = event => { const trusted = event.isTrusted; fetch('/settle').then(() => { root.querySelector('button').textContent = 'Shadow settled:5:' + trusted; }); };
        document.addEventListener('keydown', event => { if (event.ctrlKey && event.key.toLowerCase() === 'k') document.querySelector('output').textContent = 'shortcut:' + event.isTrusted; });
        const renderSort = index => {
          const select = document.createElement('select');
          select.setAttribute('aria-label', 'Sort');
          for (const label of ['Name (A to Z)', 'Name (Z to A)', 'Price (low to high)', 'Price (high to low)']) select.add(new Option(label, label));
          select.selectedIndex = index;
          select.onchange = event => { window.sortChanges = [...(window.sortChanges ?? []), select.selectedIndex + ':' + event.isTrusted]; renderSort(select.selectedIndex); };
          document.querySelector('#sort-host').replaceChildren(select);
        };
        renderSort(0);
        console.error('v2 diagnostic marker'); fetch('/diagnostic-error?access_token=diagnostic-secret').catch(() => {});
      </script>`);
    return;
  }

  response.setHeader("content-type", "text/html; charset=utf-8");
  response.end(`<!doctype html>
    <input aria-label="Task" onkeydown="window.smokeKeys = (window.smokeKeys ?? '') + event.key" oninput="this.dataset.trusted = String(event.isTrusted); document.querySelector('output').textContent = 'typed:' + this.value + '|input:' + event.isTrusted" />
    <button aria-label="Save" onclick="document.querySelector('output').textContent = document.querySelector('input').value + '|input:' + document.querySelector('input').dataset.trusted + '|click:' + event.isTrusted">Save</button>
    <a href="/child" target="_blank">Child</a>
    <a href="/download" download>Download</a>
    <output>empty</output>
    <script>
      window.smokePointerEvents = [];
      for (const type of ['pointerdown', 'pointerup', 'click']) {
        document.addEventListener(type, event => {
          window.smokePointerEvents.push({ type, target: event.target.tagName, x: event.clientX, y: event.clientY, trusted: event.isTrusted });
        }, true);
      }
    </script>`);
});

const HANG_LIMIT_MS = 10 * 60_000;
const pendingSteps = new Set<string>();
const STALLED_DOWNLOAD_MS = 5_000;
const SLOW_SCRIPT_MS = 40_000;

const SCENARIOS = [
  "identity",
  "background",
  "focus",
  "controls",
  "typing-focus",
  "rich-text-replace",
  "tool-boundary",
  "evaluation",
  "wait-deadlines",
  "live-view",
  "secret-handoff",
  "popups",
  "agent-tab-background",
  "redirect-navigation",
  "stalled-open",
  "cookie-banner",
  "takeover-stuck-page",
  "slow-script-page",
];

void main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? error.stack : String(error)}\n`);
  app.exit(1);
});

async function main(): Promise<void> {
  const scenario = process.argv.find((argument) => argument.startsWith("--scenario="))?.slice("--scenario=".length);
  if (scenario !== undefined && !SCENARIOS.includes(scenario)) {
    throw new Error(`Unknown browser smoke scenario: ${scenario}. Use ${SCENARIOS.join(", ")}.`);
  }
  const googleLive = process.argv.includes("--google-live");
  const xLive = process.argv.includes("--x-live");
  const whatsappLive = process.argv.includes("--whatsapp-live");
  const canvaLive = process.argv.includes("--canva-live");
  const framerLive = process.argv.includes("--framer-live");
  const amazonLive = process.argv.includes("--amazon-live");
  const configuredRoot = argumentValue("--smoke-root=");
  const persistencePhase = argumentValue("--persistence-phase=");
  const persistenceOrigin = argumentValue("--persistence-origin=");
  const temporaryRoot = configuredRoot ?? (await mkdtemp(join(tmpdir(), "openbot-browser-smoke-")));
  const userDataPath = join(temporaryRoot, "user-data");
  await mkdir(userDataPath, { recursive: true });
  app.setName("OpenBot");
  app.setPath("userData", userDataPath);
  app.setPath("sessionData", userDataPath);
  const hardTimeout = setTimeout(() => {
    process.stderr.write("BrowserHost smoke test timed out.\n");
    process.stderr.write(`Pending steps: ${JSON.stringify([...pendingSteps])}\n`);
    for (const contents of webContents.getAllWebContents()) {
      process.stderr.write(
        `Contents ${contents.id}: ${JSON.stringify({ url: contents.isDestroyed() ? null : contents.getURL(), loading: !contents.isDestroyed() && contents.isLoading(), crashed: !contents.isDestroyed() && contents.isCrashed() })}\n`,
      );
    }
    app.exit(1);
  }, HANG_LIMIT_MS);

  try {
    if (persistencePhase) {
      if (!persistenceOrigin) throw new Error("A persistence origin is required.");
      await runPersistencePhase(temporaryRoot, persistenceOrigin, persistencePhase);
      return;
    }
    await new Promise<void>((resolve, reject) => {
      server.once("error", reject);
      server.listen(0, "127.0.0.1", resolve);
    });
    const address = server.address();
    if (!address || isString(address)) throw new Error("Local server did not start.");
    const origin = `http://127.0.0.1:${address.port}`;

    await app.whenReady();
    process.stdout.write("BrowserHost: Electron ready.\n");
    const window = new BrowserWindow({ show: false, opacity: 0 });
    window.show();
    app.focus({ steal: true });
    window.focus();
    await new Promise((resolve) => setTimeout(resolve, 100));
    const downloadsRoot = join(temporaryRoot, "downloads");
    const statePath = join(temporaryRoot, "browser-tabs.json");
    const browser = new BrowserHost(window, downloadsRoot, statePath, {
      recordingDurationMs: 500,
      recordingMaxConcurrent: 1,
      recordingMaxAggregateBytes: 100 * 1024 * 1024,
      downloadStallMs: STALLED_DOWNLOAD_MS,
    });
    if (!scenario || scenario === "background") await runBackgroundScenario(browser, origin);
    await runCauseEffect(browser.setVisible({ visible: true, bounds: { x: 0, y: 0, width: 800, height: 600 } }));
    if (scenario) {
      try {
        if (scenario === "background") {
        } else if (scenario === "focus") {
          await runFocusScenario(browser, origin, window);
        } else if (scenario === "identity") {
          await runIdentityScenario(browser, origin);
          if (googleLive) await runGoogleLiveProbe(browser);
          if (xLive) await runXLiveProbe(browser);
          if (whatsappLive) await runWhatsAppLiveProbe(browser);
          if (canvaLive) await runCanvaLiveProbe(browser);
          if (framerLive) await runFramerLiveProbe(browser, { x: 0, y: 0, width: 800, height: 600 });
          if (amazonLive) await runAmazonLiveProbe(browser);
        } else if (scenario === "popups") {
          await runPopupScenario(browser, origin);
        } else if (scenario === "agent-tab-background") {
          await runAgentTabBackgroundScenario(browser, origin);
        } else if (scenario === "secret-handoff") {
          await runSecretHandoffScenario(browser, origin);
        } else if (scenario === "tool-boundary") {
          await runToolBoundaryScenario(browser, origin);
        } else if (scenario === "redirect-navigation") {
          await runRedirectNavigationScenario(browser, origin);
        } else if (scenario === "stalled-open") {
          await runStalledOpenScenario(browser, origin);
        } else if (scenario === "typing-focus") {
          await runTypingFocusScenario(browser, origin);
        } else if (scenario === "rich-text-replace") {
          await runRichTextReplaceScenario(browser, origin);
        } else if (scenario === "takeover-stuck-page") {
          await runStuckPageTakeoverScenario(browser, origin);
        } else if (scenario === "slow-script-page") {
          await runSlowScriptPageScenario(origin, temporaryRoot);
        } else if (scenario === "cookie-banner") {
          await runCookieBannerScenario(browser, origin);
        } else {
          const { tab, contents } = await openTabWithContents(browser, `${origin}/v2`, "smoke-thread", "smoke-bot");
          try {
            if (scenario === "controls") {
              await runControlActions(browser, tab.id, contents);
              await runDragAction(browser, tab.id, contents);
              await runDoubleClickScenario(browser, origin);
              await runKeyboardScenario(browser, origin, temporaryRoot);
              await runCanvasGridScenario(browser, origin);
            } else if (scenario === "wait-deadlines") {
              await runWaitDeadlines(browser, tab.id, contents);
            } else if (scenario === "live-view") {
              await runLiveViewScenario(browser, tab.id, contents);
            } else {
              await runEvaluationScenario(browser, tab.id, contents);
            }
          } finally {
            await runCauseEffect(browser.close(tab.id));
          }
        }
        process.stdout.write(`BrowserHost: ${scenario} scenario passed.\n`);
      } finally {
        await runCauseEffect(browser.destroy());
        window.destroy();
      }
      return;
    }
    await runTypingFocusScenario(browser, origin);
    await runRichTextReplaceScenario(browser, origin);
    await runStuckPageTakeoverScenario(browser, origin);
    const documentChangedTabs: string[] = [];
    const retainedDocumentChanges: Array<{ tabId: string; documentIds: ReadonlySet<string> }> = [];
    browser.onDocumentChanged((tabId, documentIds) => {
      documentChangedTabs.push(tabId);
      retainedDocumentChanges.push({ tabId, documentIds });
    });
    let changedEventCount = 0;
    browser.onChanged(() => {
      changedEventCount += 1;
    });

    const controlPhases: string[] = [];
    const controlledTabIds: Array<string | null> = [];
    const observedControlActions: string[] = [];
    browser.onControlChanged((state) => {
      observedControlActions.push(...state.sessions.map((session) => session.action));
      const session = state.sessions.find((item) => item.turnId === "browser-smoke-turn");
      if (session) {
        controlPhases.push(`${session.action}:${session.phase}`);
        controlledTabIds.push(session.tabId);
      } else if (controlPhases.length > 0) controlPhases.push("ended");
    });

    const openingTab = runCauseEffect(browser.open(origin, "smoke-thread", "smoke-bot", true));
    window.webContents.focus();
    const tab = await openingTab;
    await waitFor(
      async () => webContents.getFocusedWebContents()?.getURL() === `${origin}/`,
      "the focused local tab to open",
    );
    await runCauseEffect(browser.setVisible({ visible: true, bounds: { x: 0, y: 0, width: 760, height: 560 } }));
    const resizedFillViewport = browser.listTabs().find((candidate) => candidate.id === tab.id)?.environment?.viewport;
    if (resizedFillViewport?.width !== 760 || resizedFillViewport?.height !== 560) {
      throw new Error("Browser fill-mode status did not use the current panel bounds.");
    }
    await runCauseEffect(browser.setVisible({ visible: true, bounds: { x: 0, y: 0, width: 800, height: 600 } }));
    const localContents = webContents.getFocusedWebContents();
    if (!localContents) throw new Error("The local tab lost focus.");
    await waitForPresentedFrame(localContents);
    process.stdout.write("BrowserHost: local tab opened.\n");
    const first = await runCauseEffect(browser.snapshot(tab.id));
    const input = first.elements.find((element) => element.name === "Task");
    const save = first.elements.find((element) => element.name === "Save");
    if (!input || !save) throw new Error(`Snapshot did not expose local controls: ${JSON.stringify(first)}`);

    const typed = await runCauseEffect(
      browser.act(tab.id, first.revision, {
        type: "type",
        ref: input.ref,
        text: "runs locally",
      }),
    );
    if (!typed.text.includes("runs locally|input:true")) {
      throw new Error(`Browser input was not native: ${typed.text}`);
    }
    const pageContents = webContents.getAllWebContents().find((contents) => contents.getURL() === `${origin}/`);
    if (!pageContents) throw new Error("The local tab's web contents were not available.");
    await waitForMouseInput(browser, tab.id, pageContents);
    process.stdout.write("BrowserHost: snapshot and actions passed.\n");

    await runDoubleClickScenario(browser, origin);
    await runRedirectNavigationScenario(browser, origin);
    await runStalledOpenScenario(browser, origin);
    const v2Tab = await runCauseEffect(browser.open(`${origin}/v2`, "smoke-thread", "smoke-bot"));
    const v2Contents = webContents
      .getAllWebContents()
      .find((contents) => !contents.isDestroyed() && contents.getURL().startsWith(`${origin}/v2`));
    if (!v2Contents) throw new Error("V2 web contents were not available.");
    const unmutedTabs: string[] = [];
    if (!v2Contents.isAudioMuted()) unmutedTabs.push("new tab");
    const v2SnapshotResult = await callBrowserTool(browser, "snapshot", { tabId: v2Tab.id, image: "auto" });
    const v2Snapshot = toolTextPayload(v2SnapshotResult);
    if (!v2SnapshotResult.success || !isDynamicRecord(v2Snapshot) || !Array.isArray(v2Snapshot.elements)) {
      throw new Error("V2 snapshot failed.");
    }
    if (String(v2Snapshot.text).includes("hidden wait sentinel")) {
      throw new Error("V2 snapshot included hidden DOM text.");
    }
    const hiddenTextWait = await callBrowserTool(browser, "wait_for", {
      tabId: v2Tab.id,
      text: "hidden wait sentinel",
      timeoutMs: 200,
    });
    if (hiddenTextWait.success || !toolError(hiddenTextWait).includes("timed out")) {
      throw new Error("V2 text wait matched hidden DOM text.");
    }
    if (!v2SnapshotResult.contentItems.some((item) => item.type === "inputImage")) {
      throw new Error("Adaptive snapshot did not include an image for canvas/iframe content.");
    }
    if (!(await callBrowserTool(browser, "screenshot", { tabId: v2Tab.id })).success) {
      throw new Error("V2 screenshot failed.");
    }
    for (const attempt of ["after a screenshot", "after a snapshot that sent no image"]) {
      const repeated = await callBrowserTool(browser, "snapshot", { tabId: v2Tab.id, image: "auto" });
      const repeatedImage = toolTextPayload(repeated)?.image;
      if (
        repeated.contentItems.some((item) => item.type === "inputImage") ||
        !isDynamicRecord(repeatedImage) ||
        repeatedImage.included !== false
      ) {
        throw new Error(`Adaptive snapshot ${attempt} sent the same image again.`);
      }
    }
    const requestedImage = await callBrowserTool(browser, "snapshot", { tabId: v2Tab.id, image: "always" });
    if (!requestedImage.contentItems.some((item) => item.type === "inputImage")) {
      throw new Error("A requested snapshot image was skipped.");
    }
    const v2Elements = v2Snapshot.elements.filter(isDynamicRecord);
    if (!v2Elements.some((element) => element.name === "Shadow action")) {
      throw new Error("V2 snapshot did not pierce shadow DOM.");
    }
    if (!v2Elements.some((element) => element.name === "Frame action")) {
      throw new Error("V2 snapshot did not include a cross-origin iframe control.");
    }
    if (!v2Elements.some((element) => element.name === "Same-origin action")) {
      throw new Error("V2 snapshot did not include a same-origin iframe control.");
    }
    const sameOriginClick = await callBrowserTool(browser, "click", {
      tabId: v2Tab.id,
      snapshot: true,
      target: { kind: "role", role: "button", name: "Same-origin action", exact: true },
    });
    if (!sameOriginClick.success || !String(toolTextPayload(sameOriginClick)?.text).includes("Same-origin:true")) {
      throw new Error(`V2 same-origin iframe click failed: ${toolError(sameOriginClick)}`);
    }
    const sameOriginSelect = await callBrowserTool(browser, "select_option", {
      tabId: v2Tab.id,
      target: { kind: "role", role: "combobox", name: "Same-origin mode", exact: true },
      values: ["b"],
    });
    const sameOriginSelection = await v2Contents.executeJavaScript(
      `(() => { const select = document.querySelector('iframe[title="Same origin frame"]').contentDocument.querySelector('[aria-label="Same-origin mode"]'); return { value: select.value, inputTrusted: select.dataset.inputTrusted, changeTrusted: select.dataset.changeTrusted }; })()`,
      true,
    );
    if (
      !sameOriginSelect.success ||
      !isDynamicRecord(sameOriginSelection) ||
      sameOriginSelection.value !== "b" ||
      sameOriginSelection.inputTrusted !== "true" ||
      sameOriginSelection.changeTrusted !== "true"
    ) {
      throw new Error(`V2 same-origin iframe select failed: ${toolError(sameOriginSelect)}`);
    }
    const sameOriginCollisionSelect = await callBrowserTool(browser, "select_option", {
      tabId: v2Tab.id,
      target: { kind: "role", role: "combobox", name: "Same-origin collision", exact: true },
      values: ["target"],
    });
    const sameOriginCollisionSelection = await v2Contents.executeJavaScript(
      `document.querySelector('iframe[title="Same origin frame"]').contentDocument.querySelector('[aria-label="Same-origin collision"]').value`,
      true,
    );
    if (!sameOriginCollisionSelect.success || sameOriginCollisionSelection !== "target") {
      throw new Error(`V2 select did not prefer an exact value match: ${toolError(sameOriginCollisionSelect)}`);
    }
    const ambiguousOption = await callBrowserTool(browser, "select_option", {
      tabId: v2Tab.id,
      target: { kind: "role", role: "combobox", name: "Same-origin collision", exact: true },
      values: ["Second"],
    });
    if (ambiguousOption.success || !toolError(ambiguousOption).includes("ambiguous")) {
      throw new Error("V2 select accepted an ambiguous option label.");
    }
    const laterDuplicateLabel = await callBrowserTool(browser, "select_option", {
      tabId: v2Tab.id,
      target: { kind: "role", role: "combobox", name: "Same-origin collision", exact: true },
      values: ["third"],
    });
    const laterDuplicateSelection = await v2Contents.executeJavaScript(
      `(() => { const select = document.querySelector('iframe[title="Same origin frame"]').contentDocument.querySelector('[aria-label="Same-origin collision"]'); return { value: select.value, labels: Array.from(select.options, option => option.label), text: Array.from(select.options, option => option.text) }; })()`,
      true,
    );
    if (
      !laterDuplicateLabel.success ||
      !isDynamicRecord(laterDuplicateSelection) ||
      laterDuplicateSelection.value !== "third" ||
      !Array.isArray(laterDuplicateSelection.labels) ||
      laterDuplicateSelection.labels.join(",") !== "target,Second,Second" ||
      !Array.isArray(laterDuplicateSelection.text) ||
      laterDuplicateSelection.text.join(",") !== "target,Second,Second"
    ) {
      throw new Error(`V2 select could not choose a later duplicate label: ${toolError(laterDuplicateLabel)}`);
    }
    const sameOriginMultiSelect = await callBrowserTool(browser, "select_option", {
      tabId: v2Tab.id,
      target: { kind: "role", role: "listbox", name: "Same-origin tags", exact: true },
      values: ["b", "c"],
    });
    const sameOriginMultiSelection = await v2Contents.executeJavaScript(
      `(() => { const select = document.querySelector('iframe[title="Same origin frame"]').contentDocument.querySelector('[aria-label="Same-origin tags"]'); return { values: Array.from(select.selectedOptions, option => option.value), inputTrusted: select.dataset.inputTrusted, changeTrusted: select.dataset.changeTrusted }; })()`,
      true,
    );
    if (
      !sameOriginMultiSelect.success ||
      !isDynamicRecord(sameOriginMultiSelection) ||
      !Array.isArray(sameOriginMultiSelection.values) ||
      sameOriginMultiSelection.values.join(",") !== "b,c" ||
      sameOriginMultiSelection.inputTrusted !== "true" ||
      sameOriginMultiSelection.changeTrusted !== "true"
    ) {
      throw new Error(`V2 same-origin iframe multi-select failed: ${toolError(sameOriginMultiSelect)}`);
    }
    const outOfOrderMultiSelect = await callBrowserTool(browser, "select_option", {
      tabId: v2Tab.id,
      target: { kind: "role", role: "listbox", name: "Same-origin tags", exact: true },
      values: ["c", "a"],
    });
    const outOfOrderMultiSelection = await v2Contents.executeJavaScript(
      `Array.from(document.querySelector('iframe[title="Same origin frame"]').contentDocument.querySelector('[aria-label="Same-origin tags"]').selectedOptions, option => option.value)`,
      true,
    );
    if (
      !outOfOrderMultiSelect.success ||
      !Array.isArray(outOfOrderMultiSelection) ||
      outOfOrderMultiSelection.join(",") !== "a,c"
    ) {
      throw new Error(`V2 multi-select depended on request order: ${toolError(outOfOrderMultiSelect)}`);
    }
    const sameOriginRadio = await callBrowserTool(browser, "set_checked", {
      tabId: v2Tab.id,
      target: { kind: "role", role: "radio", name: "Same-origin primary choice", exact: true },
      checked: false,
    });
    if (sameOriginRadio.success || !toolError(sameOriginRadio).includes("cannot be cleared directly")) {
      throw new Error("V2 same-origin iframe radio used the wrong DOM realm.");
    }
    const sameOriginTyped = await callBrowserTool(browser, "type", {
      tabId: v2Tab.id,
      target: { kind: "role", role: "textbox", name: "Same-origin field", exact: true },
      text: "b",
      mode: "append",
    });
    const sameOriginValue = await v2Contents.executeJavaScript(
      `document.querySelector('iframe[title="Same origin frame"]').contentDocument.querySelector('input[aria-label="Same-origin field"]').value`,
      true,
    );
    if (!sameOriginTyped.success || sameOriginValue !== "ab") {
      throw new Error(`V2 same-origin iframe typing failed: ${toolError(sameOriginTyped)}`);
    }
    await v2Contents.executeJavaScript(`document.querySelector('iframe[title="Same origin frame"]').remove()`, true);
    await v2Contents.executeJavaScript(
      `(() => {
        const container = document.createElement('div');
        container.dataset.rejectedCandidateNoise = '';
        container.innerHTML = Array.from({ length: 250 }, () => '<input type="color" aria-label="Unsupported color input" />').join('') +
          '<button aria-label="Action after rejected candidates">Action after rejected candidates</button>';
        document.body.appendChild(container);
      })()`,
      true,
    );
    const rejectedCandidateSnapshot = await runCauseEffect(browser.snapshot(v2Tab.id));
    if (!rejectedCandidateSnapshot.elements.some((element) => element.name === "Action after rejected candidates")) {
      throw new Error("V2 rejected candidates consumed the actionable-element limit.");
    }
    await v2Contents.executeJavaScript(`document.querySelector('[data-rejected-candidate-noise]').remove()`, true);
    const shadowClick = await callBrowserTool(browser, "click", {
      tabId: v2Tab.id,
      snapshot: true,
      target: { kind: "role", role: "button", name: "Shadow action", exact: true },
      timeoutMs: 30_000,
    });
    if (!shadowClick.success || !String(toolTextPayload(shadowClick)?.text).includes("Shadow settled:5:true")) {
      throw new Error(`V2 shadow DOM settling failed: ${toolError(shadowClick)}`);
    }
    const frameClick = await callBrowserTool(browser, "click", {
      tabId: v2Tab.id,
      snapshot: true,
      target: { kind: "role", role: "button", name: "Frame action", exact: true },
      timeoutMs: 30_000,
    });
    const frameClickSnapshot = toolTextPayload(frameClick);
    if (!frameClick.success || !String(frameClickSnapshot?.text).includes("Frame settled:5:true")) {
      throw new Error(`V2 cross-origin iframe click failed: ${toolError(frameClick)}`);
    }
    await v2Contents.executeJavaScript(
      `(async () => {
        const container = document.createElement('div');
        container.dataset.manyOopifs = '';
        document.body.append(container);
        for (let index = 0; index < 12; index++) {
          const frame = document.createElement('iframe');
          const label = index === 11 ? 'Frame action' : 'OOPIF noise ' + index;
          const fileLabel = index === 11 ? 'Late OOPIF files' : 'OOPIF files ' + index;
          frame.src = 'http://localhost:${address.port}/frame?action_label=' + encodeURIComponent(label) + '&file_label=' + encodeURIComponent(fileLabel);
          container.append(frame);
          await new Promise(loaded => { frame.onload = loaded; });
        }
        return true;
      })()`,
      true,
    );
    const manyFrameAmbiguity = await callBrowserTool(browser, "click", {
      tabId: v2Tab.id,
      target: { kind: "role", role: "button", name: "Frame action", exact: true },
      timeoutMs: 30_000,
    });
    if (manyFrameAmbiguity.success || !toolError(manyFrameAmbiguity).includes("Candidates:")) {
      throw new Error("V2 semantic locator inferred uniqueness after truncating attached OOPIF targets.");
    }
    const manyFrameCssAmbiguity = await callBrowserTool(browser, "click", {
      tabId: v2Tab.id,
      target: { kind: "css", selector: '[aria-label="Frame action"]' },
      timeoutMs: 30_000,
    });
    if (manyFrameCssAmbiguity.success || !toolError(manyFrameCssAmbiguity).includes("CSS selector is ambiguous")) {
      throw new Error("V2 CSS locator inferred uniqueness after truncating attached OOPIF targets.");
    }
    const lateFrameUploadPath = join(temporaryRoot, "late-oopif-upload.txt");
    await writeFile(lateFrameUploadPath, "late OOPIF upload fixture");
    let lateFrameDocumentId = "";
    const lateFrameUpload = await callBrowserTool(
      browser,
      "upload_files",
      {
        tabId: v2Tab.id,
        target: { kind: "role", role: "button", name: "Late OOPIF files", exact: true },
        paths: [lateFrameUploadPath],
      },
      { onUploadAssigned: (_inputId, documentId) => (lateFrameDocumentId = documentId) },
    );
    if (!lateFrameUpload.success || !lateFrameDocumentId) {
      throw new Error(`V2 late OOPIF upload failed: ${toolError(lateFrameUpload)}`);
    }
    const retainedChangesBeforeNavigation = retainedDocumentChanges.length;
    await v2Contents.executeJavaScript(
      `(() => {
        const frame = document.querySelector('[data-many-oopifs] iframe');
        frame.src = 'http://localhost:${address.port}/frame?action_label=Navigated+OOPIF';
        return true;
      })()`,
      true,
    );
    await waitFor(
      async () =>
        retainedDocumentChanges
          .slice(retainedChangesBeforeNavigation)
          .some((change) => change.tabId === v2Tab.id && change.documentIds.has(lateFrameDocumentId)),
      "the late frame document change",
    );
    await v2Contents.executeJavaScript("document.querySelector('[data-many-oopifs]').remove(); true", true);
    await new Promise((resolve) => setTimeout(resolve, 100));
    const frameTextWait = await callBrowserTool(browser, "wait_for", {
      tabId: v2Tab.id,
      text: "Frame settled:5:true",
      timeoutMs: 2_000,
    });
    if (!frameTextWait.success) throw new Error(`V2 iframe text wait failed: ${toolError(frameTextWait)}`);
    const legacyFrameSnapshot = await runCauseEffect(browser.snapshot(v2Tab.id));
    const legacyFrameField = legacyFrameSnapshot.elements.find((element) => element.name === "Frame field");
    if (!legacyFrameField) throw new Error("V2 legacy iframe submit target was not available.");
    const legacyFrameSubmitted = await runCauseEffect(
      browser.act(v2Tab.id, legacyFrameSnapshot.revision, {
        type: "type",
        ref: legacyFrameField.ref,
        text: "legacy iframe input",
        submit: true,
      }),
    );
    if (!legacyFrameSubmitted.text.includes("Frame key:true")) {
      throw new Error("V2 legacy iframe submit used the wrong CDP session.");
    }
    const frameTyped = await callBrowserTool(browser, "type", {
      tabId: v2Tab.id,
      snapshot: true,
      target: { kind: "role", role: "textbox", name: "Frame field", exact: true },
      text: "iframe input",
      submit: true,
    });
    if (
      !frameTyped.success ||
      !String(toolTextPayload(frameTyped)?.text).includes("Frame input:iframe input:true|Frame key:true")
    ) {
      throw new Error(`V2 iframe text input used the wrong CDP session: ${toolError(frameTyped)}`);
    }
    const frameTypedActions = toolTextPayload(frameTyped)?.actions;
    if (
      !Array.isArray(frameTypedActions) ||
      frameTypedActions.some(
        (entry) => isDynamicRecord(entry) && entry.action === "type" && entry.outcome === "success" && !entry.detail,
      )
    ) {
      throw new Error(`V2 action snapshot repeated a plain success: ${JSON.stringify(frameTypedActions)}`);
    }
    const framePressed = await callBrowserTool(browser, "press", {
      tabId: v2Tab.id,
      snapshot: true,
      target: { kind: "css", selector: 'input[aria-label="Frame field"]' },
      key: "Enter",
    });
    if (!framePressed.success || !String(toolTextPayload(framePressed)?.text).includes("Frame key:true")) {
      throw new Error(`V2 iframe key input used the wrong CDP session: ${toolError(framePressed)}`);
    }
    const documentChangesBeforeFrameNavigation = documentChangedTabs.length;
    const scheduledFrameNavigation = await callBrowserTool(browser, "click", {
      tabId: v2Tab.id,
      snapshot: true,
      target: { kind: "role", role: "button", name: "Schedule frame navigation", exact: true },
    });
    const scheduledFrameSnapshot = toolTextPayload(scheduledFrameNavigation);
    const scheduledFrameElements = Array.isArray(scheduledFrameSnapshot?.elements)
      ? scheduledFrameSnapshot.elements.filter(isDynamicRecord)
      : [];
    const staleFrameTarget = scheduledFrameElements.find((element) => element.name === "Frame action");
    const staleFrameRevision = scheduledFrameSnapshot?.revision;
    if (!scheduledFrameNavigation.success || !staleFrameTarget || !isNumber(staleFrameRevision)) {
      throw new Error(`V2 iframe navigation setup failed: ${toolError(scheduledFrameNavigation)}`);
    }
    await waitFor(
      async () => documentChangedTabs.slice(documentChangesBeforeFrameNavigation).includes(v2Tab.id),
      "the frame navigation document change",
    );
    const staleFrameClick = await callBrowserTool(browser, "click", {
      tabId: v2Tab.id,
      target: { kind: "ref", ref: String(staleFrameTarget.ref), revision: staleFrameRevision },
    });
    if (staleFrameClick.success || !toolError(staleFrameClick).includes("Element reference is no longer available")) {
      throw new Error("V2 iframe navigation did not invalidate the references of that frame.");
    }
    const semanticChangeSnapshot = await runCauseEffect(browser.snapshot(v2Tab.id));
    const semanticChangeTarget = semanticChangeSnapshot.elements.find((element) => element.name === "SPA");
    if (!semanticChangeTarget) throw new Error("V2 semantic-change stale-reference fixture was not available.");
    await v2Contents.executeJavaScript(
      `document.querySelector('[aria-label="SPA"]').setAttribute('aria-label', 'Delete'); true`,
      true,
    );
    const semanticChangeClick = await callBrowserTool(browser, "click", {
      tabId: v2Tab.id,
      target: { kind: "ref", ref: semanticChangeTarget.ref, revision: semanticChangeSnapshot.revision },
    });
    if (semanticChangeClick.success || !toolError(semanticChangeClick).includes("target changed")) {
      throw new Error("V2 revision-bound ref accepted a target whose semantics changed after the snapshot.");
    }
    let legacySemanticChangeRejected = false;
    try {
      await runCauseEffect(
        browser.act(v2Tab.id, semanticChangeSnapshot.revision, {
          type: "click",
          ref: semanticChangeTarget.ref,
        }),
      );
    } catch (error) {
      legacySemanticChangeRejected = String(error).includes("target changed");
    }
    if (!legacySemanticChangeRejected) {
      throw new Error("V2 legacy act accepted a target whose semantics changed after the snapshot.");
    }
    await v2Contents.executeJavaScript(
      `document.querySelector('[aria-label="Delete"]').setAttribute('aria-label', 'SPA'); true`,
      true,
    );
    await runCauseEffect(browser.snapshot(v2Tab.id));
    const noDomRefs = await v2Contents.executeJavaScript("document.querySelector('[data-openbot-ref]') === null", true);
    if (noDomRefs !== true) throw new Error("V2 snapshot mutated the page DOM.");
    await runControlActions(browser, v2Tab.id, v2Contents);
    await runKeyboardScenario(browser, origin, temporaryRoot);
    await runCanvasGridScenario(browser, origin);
    const blockedTab = await runCauseEffect(browser.open(`${origin}/blocking-frame`, "smoke-thread", "smoke-bot"));
    const blockedContents = webContents
      .getAllWebContents()
      .find((contents) => !contents.isDestroyed() && contents.getURL().startsWith(`${origin}/blocking-frame`));
    if (!blockedContents) throw new Error("Blocking frame fixture web contents were not available.");
    await blockedContents.executeJavaScript(
      `(() => {
        const frame = document.createElement('iframe');
        frame.title = 'Blocked frame';
        frame.src = 'http://spin.localhost:${address.port}/spinning-frame';
        document.body.appendChild(frame);
        return true;
      })()`,
      true,
    );
    await waitFor(
      async () =>
        (await blockedContents.executeJavaScript("document.querySelector('output').textContent", true)) ===
        "frame ready",
      "the blocking frame to report ready",
    );
    await blockedContents.executeJavaScript(
      `(() => {
        document.querySelector('iframe').contentWindow.postMessage('spin', '*');
        return true;
      })()`,
      true,
    );
    await waitFor(
      async () =>
        (await blockedContents.executeJavaScript("document.querySelector('output').textContent", true)) ===
        "frame spinning",
      "the blocking frame to start spinning",
    );
    const blockedSnapshotWait = await callBrowserTool(browser, "wait_for", {
      tabId: blockedTab.id,
      url: "/blocking-frame",
      timeoutMs: 700,
    });
    if (blockedSnapshotWait.success || !toolError(blockedSnapshotWait).includes("timed out")) {
      throw new Error(`V2 snapshot did not bound a frame that never answers: ${toolError(blockedSnapshotWait)}`);
    }
    const blockedTabClosed = await Promise.race([
      runCauseEffect(browser.close(blockedTab.id)).then(() => "closed"),
      new Promise((resolve) => setTimeout(() => resolve("blocked"), 5_000)),
    ]);
    if (blockedTabClosed !== "closed") {
      throw new Error("V2 snapshot timeout left the tab queue waiting on a CDP command it never cancelled.");
    }
    const frozenOrigin = `http://environment.localhost:${address.port}`;
    const frozenTab = await runCauseEffect(browser.open(`${frozenOrigin}/spinning-frame`, "smoke-thread", "smoke-bot"));
    const frozenContents = webContents
      .getAllWebContents()
      .find((contents) => !contents.isDestroyed() && contents.getURL().startsWith(frozenOrigin));
    if (!frozenContents) throw new Error("Environment timeout fixture web contents were not available.");
    const rendererStopped = new Promise<void>((resolve) => {
      const onConsoleMessage = (details: ElectronEvent<WebContentsConsoleMessageEventParams>): void => {
        if (details.message !== "environment renderer stopped") return;
        frozenContents.off("console-message", onConsoleMessage);
        resolve();
      };
      frozenContents.on("console-message", onConsoleMessage);
    });
    void frozenContents
      .executeJavaScript("console.info('environment renderer stopped'); while (true) {}", true)
      .catch(() => undefined);
    await rendererStopped;
    const frozenEnvironment = await Promise.race([
      callBrowserTool(browser, "set_environment", { tabId: frozenTab.id, colorScheme: "dark" }),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 20_000)),
    ]);
    if (
      !frozenEnvironment ||
      frozenEnvironment.success ||
      !toolError(frozenEnvironment).includes("Browser environment change timed out.")
    ) {
      throw new Error(
        `V2 environment change did not bound an unresponsive renderer: ${JSON.stringify(frozenEnvironment)}`,
      );
    }
    const frozenClosed = await Promise.race([
      runCauseEffect(browser.close(frozenTab.id)).then(() => true),
      new Promise<boolean>((resolve) => setTimeout(() => resolve(false), 5_000)),
    ]);
    if (!frozenClosed) throw new Error("V2 environment timeout left the tab queue blocked.");
    const notesSnapshot = await runCauseEffect(browser.snapshot(v2Tab.id));
    const notesRef = notesSnapshot.elements.find((element) => element.name === "Notes")?.ref;
    if (!notesRef) throw new Error("V2 snapshot did not expose the contenteditable notes field.");
    const submittedContentEditable = await callBrowserTool(browser, "type", {
      tabId: v2Tab.id,
      target: { kind: "ref", ref: notesRef, revision: notesSnapshot.revision },
      text: "submitted text",
      mode: "replace",
      submit: true,
    });
    const submittedValue = await v2Contents.executeJavaScript("document.querySelector('output').textContent", true);
    if (!submittedContentEditable.success || submittedValue !== "notes-submit:true") {
      throw new Error(
        `V2 type did not submit through the node it typed into: ${toolError(submittedContentEditable)} (${submittedValue})`,
      );
    }
    const appendedNumber = await callBrowserTool(browser, "type", {
      tabId: v2Tab.id,
      target: { kind: "role", role: "spinbutton", name: "Quantity", exact: true },
      text: "3",
      mode: "append",
    });
    const numberValue = await v2Contents.executeJavaScript(
      "document.querySelector('[aria-label=\"Quantity\"]').value",
      true,
    );
    if (!appendedNumber.success || numberValue !== "123") {
      throw new Error(`V2 number append did not use a trusted end-key fallback: ${toolError(appendedNumber)}`);
    }
    const shortcut = await callBrowserTool(browser, "press", { tabId: v2Tab.id, key: "Control+k" });
    if (!shortcut.success) throw new Error(`V2 keyboard shortcut failed: ${toolError(shortcut)}`);
    const shortcutValue = await v2Contents.executeJavaScript("document.querySelector('output').textContent", true);
    if (shortcutValue !== "shortcut:true") {
      throw new Error("V2 keyboard shortcut was not a trusted page event.");
    }
    const pointPress = await callBrowserTool(browser, "press", {
      tabId: v2Tab.id,
      target: { kind: "point", x: 1, y: 1 },
      key: "Enter",
    });
    if (pointPress.success || !toolError(pointPress).includes("element target")) {
      throw new Error("V2 press silently accepted a point target.");
    }
    await v2Contents.executeJavaScript("document.querySelector('output').textContent = ''", true);
    const invalidShortcut = await callBrowserTool(browser, "press", { tabId: v2Tab.id, key: "Control+💥" });
    if (invalidShortcut.success || !toolError(invalidShortcut).includes("Unsupported browser key")) {
      throw new Error("V2 invalid shortcut did not return a validation error.");
    }
    const plainKey = await callBrowserTool(browser, "press", { tabId: v2Tab.id, key: "k" });
    if (!plainKey.success) throw new Error(`V2 plain key failed after an invalid shortcut: ${toolError(plainKey)}`);
    const outputAfterInvalidShortcut = await v2Contents.executeJavaScript(
      "document.querySelector('output').textContent",
      true,
    );
    if (outputAfterInvalidShortcut === "shortcut:true") {
      throw new Error("V2 invalid shortcut left Control pressed.");
    }
    await v2Contents.executeJavaScript(
      "document.body.appendChild(Object.assign(document.createElement('button'), { ariaLabel: 'Expired click', onclick: () => { document.querySelector('output').textContent = 'expired-click-ran'; } })); document.querySelector('output').textContent = 'expired-click-idle'; true",
      true,
    );
    const expiredClick = await callBrowserTool(browser, "click", {
      tabId: v2Tab.id,
      target: { kind: "role", role: "button", name: "Expired click", exact: true },
      timeoutMs: 0,
    });
    await new Promise((resolve) => setTimeout(resolve, 50));
    const expiredClickOutput = await v2Contents.executeJavaScript("document.querySelector('output').textContent", true);
    if (
      expiredClick.success ||
      !toolError(expiredClick).includes("timed out") ||
      expiredClickOutput !== "expired-click-idle"
    ) {
      throw new Error("V2 timed-out click continued and dispatched input after reporting failure.");
    }
    const ambiguous = await callBrowserTool(browser, "click", {
      tabId: v2Tab.id,
      target: { kind: "role", role: "button", name: "Duplicate", exact: true },
    });
    if (ambiguous.success || !toolError(ambiguous).includes("Candidates:")) {
      throw new Error("V2 semantic locator did not reject an ambiguous target.");
    }
    await v2Contents.executeJavaScript(
      `(() => {
        const container = document.createElement('div');
        container.dataset.semanticScanLimit = '';
        const first = document.createElement('button');
        first.setAttribute('aria-label', 'Bounded semantic duplicate');
        container.append(first);
        container.append(...Array.from({ length: 450 }, (_, index) => {
          const button = document.createElement('button');
          button.setAttribute('aria-label', 'Unrelated semantic control ' + index);
          return button;
        }));
        const second = document.createElement('button');
        second.setAttribute('aria-label', 'Bounded semantic duplicate');
        container.append(second);
        document.body.append(container);
      })()`,
      true,
    );
    const boundedSemantic = await callBrowserTool(browser, "click", {
      tabId: v2Tab.id,
      target: { kind: "role", role: "button", name: "Bounded semantic duplicate", exact: true },
    });
    if (boundedSemantic.success || !toolError(boundedSemantic).includes("Candidates:")) {
      throw new Error("V2 semantic locator inferred uniqueness from a truncated snapshot candidate set.");
    }
    await v2Contents.executeJavaScript("document.querySelector('[data-semantic-scan-limit]').remove(); true", true);
    const visibleTextTarget = await callBrowserTool(browser, "click", {
      tabId: v2Tab.id,
      snapshot: true,
      target: { kind: "text", text: "Unique action text", exact: true },
    });
    if (!visibleTextTarget.success || !String(toolTextPayload(visibleTextTarget)?.text).includes("visible-text:true")) {
      throw new Error(
        `V2 visible-text locator ignored text overridden by an accessible name: ${toolError(visibleTextTarget)}`,
      );
    }
    const ambiguousCss = await callBrowserTool(browser, "click", {
      tabId: v2Tab.id,
      target: { kind: "css", selector: 'button[aria-label="Duplicate"]' },
    });
    if (ambiguousCss.success || !toolError(ambiguousCss).includes("CSS selector is ambiguous")) {
      throw new Error("V2 CSS locator did not reject an ambiguous target.");
    }
    const covered = await callBrowserTool(browser, "click", {
      tabId: v2Tab.id,
      target: { kind: "role", role: "button", name: "Covered", exact: true },
    });
    if (covered.success || !toolError(covered).includes("covered by")) {
      throw new Error("V2 hit testing did not identify a covering page layer.");
    }
    const coveredHover = await callBrowserTool(browser, "hover", {
      tabId: v2Tab.id,
      target: { kind: "role", role: "button", name: "Covered", exact: true },
    });
    if (coveredHover.success || !toolError(coveredHover).includes("covered by")) {
      throw new Error("V2 hover reported success for a covered target.");
    }
    const coveredDrag = await callBrowserTool(browser, "drag", {
      tabId: v2Tab.id,
      source: { kind: "role", role: "button", name: "Drag source", exact: true },
      target: { kind: "role", role: "button", name: "Covered", exact: true },
    });
    if (coveredDrag.success || !toolError(coveredDrag).includes("covered by")) {
      throw new Error("V2 drag reported success for a covered destination.");
    }
    const partiallyCovered = await callBrowserTool(browser, "click", {
      tabId: v2Tab.id,
      snapshot: true,
      target: { kind: "role", role: "button", name: "Partially covered", exact: true },
    });
    if (!partiallyCovered.success || !String(toolTextPayload(partiallyCovered)?.text).includes("partial:true")) {
      throw new Error(`V2 hit testing did not use a visible target point: ${toolError(partiallyCovered)}`);
    }
    await v2Contents.executeJavaScript(
      "document.body.appendChild(Object.assign(document.createElement('button'), { ariaLabel: 'Fresh target', textContent: 'Fresh target', onclick: event => { document.querySelector('output').textContent = 'fresh:' + event.isTrusted; } })); true",
      true,
    );
    const freshTarget = await callBrowserTool(browser, "click", {
      tabId: v2Tab.id,
      snapshot: true,
      target: { kind: "role", role: "button", name: "Fresh target", exact: true },
    });
    if (!freshTarget.success || !String(toolTextPayload(freshTarget)?.text).includes("fresh:true")) {
      throw new Error(`V2 semantic target did not refresh before the action: ${toolError(freshTarget)}`);
    }
    const point = await v2Contents.executeJavaScript(
      "(() => { const r = document.querySelector('canvas').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()",
      true,
    );
    if (!isDynamicRecord(point)) throw new Error("V2 canvas coordinates were not serializable.");
    const beforeStatusAction = await runCauseEffect(browser.snapshot(v2Tab.id));
    const canvasClick = await callBrowserTool(browser, "click", {
      tabId: v2Tab.id,
      target: { kind: "point", x: point.x, y: point.y },
    });
    if (!canvasClick.success) throw new Error(`V2 coordinate click failed: ${toolError(canvasClick)}`);
    const canvasValue = await v2Contents.executeJavaScript("document.querySelector('output').textContent", true);
    if (canvasValue !== "canvas:true") {
      throw new Error("V2 canvas coordinate click was not trusted.");
    }
    const canvasStatus = toolTextPayload(canvasClick);
    if (
      !canvasStatus ||
      "elements" in canvasStatus ||
      "text" in canvasStatus ||
      canvasStatus.revision !== beforeStatusAction.revision ||
      canvasStatus.url !== v2Contents.getURL()
    ) {
      throw new Error(`V2 input action did not return a status: ${JSON.stringify(canvasStatus)}`);
    }
    const statusTarget = beforeStatusAction.elements.find((element) => element.name === "Fresh target");
    if (!statusTarget) throw new Error("V2 action status fixture was not available.");
    const reusedRefClick = await callBrowserTool(browser, "click", {
      tabId: v2Tab.id,
      target: { kind: "ref", ref: statusTarget.ref, revision: beforeStatusAction.revision },
    });
    const reusedRefValue = await v2Contents.executeJavaScript("document.querySelector('output').textContent", true);
    if (!reusedRefClick.success || reusedRefValue !== "fresh:true") {
      throw new Error(`V2 ref from before a status action did not work: ${toolError(reusedRefClick)}`);
    }
    const offViewportClick = await callBrowserTool(browser, "click", {
      tabId: v2Tab.id,
      target: { kind: "point", x: 10_000, y: 10_000 },
    });
    if (offViewportClick.success || !toolError(offViewportClick).includes("outside the current viewport")) {
      throw new Error("V2 click accepted an off-viewport point target.");
    }
    await runDragAction(browser, v2Tab.id, v2Contents);
    const spaClick = await callBrowserTool(browser, "click", {
      tabId: v2Tab.id,
      target: { kind: "role", role: "button", name: "SPA", exact: true },
    });
    if (!spaClick.success) throw new Error(`V2 SPA click failed: ${toolError(spaClick)}`);
    const spaWait = await callBrowserTool(browser, "wait_for", { tabId: v2Tab.id, text: "SPA done", timeoutMs: 2_000 });
    if (!spaWait.success) throw new Error(`V2 event wait failed: ${toolError(spaWait)}`);
    await v2Contents.executeJavaScript(
      "setTimeout(() => { const button = document.createElement('button'); button.setAttribute('aria-label', 'Late action'); document.body.append(button); }, 100); true",
      true,
    );
    const semanticWait = await callBrowserTool(browser, "wait_for", {
      tabId: v2Tab.id,
      target: { kind: "role", role: "button", name: "Late action", exact: true },
      timeoutMs: 2_000,
    });
    if (!semanticWait.success) throw new Error(`V2 semantic wait failed: ${toolError(semanticWait)}`);
    await v2Contents.executeJavaScript(
      "document.body.appendChild(Object.assign(document.createElement('h2'), { ariaLabel: 'Ready heading' })); true",
      true,
    );
    const nonActionableRoleWait = await callBrowserTool(browser, "wait_for", {
      tabId: v2Tab.id,
      target: { kind: "role", role: "heading", name: "Ready heading", exact: true },
      timeoutMs: 2_000,
    });
    if (!nonActionableRoleWait.success) {
      throw new Error(`V2 non-actionable ARIA role wait failed: ${toolError(nonActionableRoleWait)}`);
    }
    const nonActionableRoleClick = await callBrowserTool(browser, "click", {
      tabId: v2Tab.id,
      target: { kind: "role", role: "heading", name: "Ready heading", exact: true },
    });
    if (nonActionableRoleClick.success || !toolError(nonActionableRoleClick).includes("No element matches")) {
      throw new Error("V2 action targeting accepted a non-actionable ARIA role.");
    }
    const refWaitSnapshot = await runCauseEffect(browser.snapshot(v2Tab.id));
    const removedRefTarget = refWaitSnapshot.elements.find((element) => element.name === "Late action");
    if (!removedRefTarget) throw new Error("V2 removed-ref wait fixture was not available.");
    await v2Contents.executeJavaScript(`document.querySelector('[aria-label="Late action"]').remove()`, true);
    const removedRefWait = await callBrowserTool(browser, "wait_for", {
      tabId: v2Tab.id,
      target: { kind: "ref", ref: removedRefTarget.ref, revision: refWaitSnapshot.revision },
      timeoutMs: 100,
    });
    if (removedRefWait.success || !toolError(removedRefWait).includes("timed out")) {
      throw new Error("V2 ref wait matched an element after it was removed.");
    }
    await v2Contents.executeJavaScript(
      "globalThis.__openbotSlowNoise = setInterval(() => document.body.toggleAttribute('data-slow-noise'), 10); setTimeout(() => { clearInterval(globalThis.__openbotSlowNoise); delete globalThis.__openbotSlowNoise; }, 1200); true",
      true,
    );
    const patientQuietWait = await callBrowserTool(browser, "wait_for", {
      tabId: v2Tab.id,
      state: "dom-quiet",
      timeoutMs: 2_500,
    });
    if (!patientQuietWait.success) {
      throw new Error(`V2 DOM-quiet wait ignored the requested timeout: ${toolError(patientQuietWait)}`);
    }
    await v2Contents.executeJavaScript(
      "globalThis.__openbotTransient = document.body.appendChild(Object.assign(document.createElement('span'), { textContent: 'transient quiet condition' })); setTimeout(() => { globalThis.__openbotTransient.remove(); delete globalThis.__openbotTransient; }, 100); true",
      true,
    );
    const invalidatedQuietWait = await callBrowserTool(browser, "wait_for", {
      tabId: v2Tab.id,
      text: "transient quiet condition",
      state: "dom-quiet",
      timeoutMs: 800,
    });
    if (invalidatedQuietWait.success || !toolError(invalidatedQuietWait).includes("timed out")) {
      throw new Error(
        `V2 DOM-quiet wait did not recheck its matched text condition: ${toolError(invalidatedQuietWait)}`,
      );
    }
    await runEvaluationScenario(browser, v2Tab.id, v2Contents);
    await runLiveViewScenario(browser, v2Tab.id, v2Contents);
    const timedOut = await callBrowserTool(browser, "wait_for", {
      tabId: v2Tab.id,
      text: "never appears",
      timeoutMs: 10,
    });
    if (timedOut.success || !toolError(timedOut).includes("timed out")) {
      throw new Error("V2 wait_for did not return a bounded timeout error.");
    }
    const uploadPath = join(temporaryRoot, "v2-upload.txt");
    await writeFile(uploadPath, "upload fixture");
    const uploaded = await callBrowserTool(browser, "upload_files", {
      tabId: v2Tab.id,
      target: { kind: "role", role: "button", name: "Files", exact: true },
      paths: [uploadPath],
    });
    if (!uploaded.success) throw new Error(`V2 upload failed: ${toolError(uploaded)}`);
    const chooserUpload = await callBrowserTool(browser, "upload_files", {
      tabId: v2Tab.id,
      target: { kind: "role", role: "button", name: "Attach files", exact: true },
      paths: [uploadPath],
    });
    if (!chooserUpload.success) throw new Error(`V2 file chooser upload failed: ${toolError(chooserUpload)}`);
    const chooserOutput = await v2Contents.executeJavaScript("document.querySelector('output').textContent", true);
    if (chooserOutput !== "chooser:v2-upload.txt") {
      throw new Error(`V2 file chooser upload did not reach the page: ${String(chooserOutput)}`);
    }
    const noChooser = await callBrowserTool(browser, "upload_files", {
      tabId: v2Tab.id,
      target: { kind: "role", role: "button", name: "No chooser", exact: true },
      paths: [uploadPath],
      timeoutMs: 1_000,
    });
    if (noChooser.success || !toolError(noChooser).includes("did not open a file chooser")) {
      throw new Error(`V2 upload to a target without a file chooser did not fail: ${toolError(noChooser)}`);
    }
    const frameUploadInputIds: string[] = [];
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const frameUpload = await callBrowserTool(
        browser,
        "upload_files",
        {
          tabId: v2Tab.id,
          target: { kind: "css", selector: 'input[aria-label="Frame files"]' },
          paths: [uploadPath],
        },
        { onUploadAssigned: (inputId) => frameUploadInputIds.push(inputId) },
      );
      if (!frameUpload.success) throw new Error(`V2 frame upload failed: ${toolError(frameUpload)}`);
    }
    if (frameUploadInputIds.length !== 2 || frameUploadInputIds[0] !== frameUploadInputIds[1]) {
      throw new Error("V2 frame upload input identity changed between CDP sessions.");
    }
    await runStagedUploadScenario(browser, v2Tab.id, v2Contents, uploadPath, join(temporaryRoot, "missing-upload.txt"));
    await runCauseEffect(browser.setVisible({ visible: true, bounds: { x: 0, y: 0, width: 220, height: 560 } }));
    const narrowFillEnvironment = await callBrowserTool(browser, "set_environment", {
      tabId: v2Tab.id,
      preset: "fill",
    });
    const narrowFillSnapshot = toolTextPayload(narrowFillEnvironment);
    const narrowFillViewport = await v2Contents.executeJavaScript(
      "({ width: innerWidth, height: innerHeight, contentWidth: document.documentElement.getBoundingClientRect().width, contentHeight: document.documentElement.clientHeight })",
      true,
    );
    if (
      !narrowFillEnvironment.success ||
      !isDynamicRecord(narrowFillViewport) ||
      narrowFillViewport.width !== 220 ||
      narrowFillViewport.height !== 560 ||
      !isDynamicRecord(narrowFillSnapshot?.viewport) ||
      narrowFillSnapshot.viewport.mode !== "fill" ||
      narrowFillSnapshot.viewport.width !== narrowFillViewport.contentWidth ||
      narrowFillSnapshot.viewport.height !== narrowFillViewport.contentHeight
    ) {
      throw new Error(
        `V2 fill environment rejected a supported narrow panel: ${JSON.stringify({ reported: narrowFillSnapshot?.viewport, measured: narrowFillViewport })}`,
      );
    }
    await runCauseEffect(browser.setVisible({ visible: true, bounds: { x: 0, y: 0, width: 800, height: 600 } }));
    const errorsBeforeEnvironment =
      browser.listTabs().find((candidate) => candidate.id === v2Tab.id)?.diagnosticErrorCount ?? 0;
    await v2Contents.executeJavaScript("fetch('/diagnostic-error?access_token=diagnostic-secret'); true", true);
    await waitFor(
      async () =>
        (browser.listTabs().find((candidate) => candidate.id === v2Tab.id)?.diagnosticErrorCount ?? 0) >
        errorsBeforeEnvironment,
      "the environment diagnostic error",
    );
    const environment = await callBrowserTool(browser, "set_environment", {
      tabId: v2Tab.id,
      preset: "mobile",
      colorScheme: "dark",
      reducedMotion: true,
    });
    const environmentSnapshot = toolTextPayload(environment);
    const persistentEnvironment = await v2Contents.executeJavaScript(
      "({ width: innerWidth, contentWidth: document.documentElement.getBoundingClientRect().width, dark: matchMedia('(prefers-color-scheme: dark)').matches, reduced: matchMedia('(prefers-reduced-motion: reduce)').matches })",
      true,
    );
    if (
      !environment.success ||
      !isDynamicRecord(persistentEnvironment) ||
      !isDynamicRecord(environmentSnapshot?.viewport) ||
      environmentSnapshot.viewport.width !== persistentEnvironment.contentWidth
    ) {
      throw new Error(`V2 environment emulation failed: ${toolError(environment)}`);
    }
    if (
      persistentEnvironment.width !== 390 ||
      persistentEnvironment.dark !== true ||
      persistentEnvironment.reduced !== true
    ) {
      throw new Error("V2 environment emulation did not persist between CDP operations.");
    }
    if (!Array.isArray(environmentSnapshot.diagnostics) || environmentSnapshot.diagnostics.length === 0) {
      throw new Error("V2 snapshot omitted diagnostics.");
    }
    const serializedEnvironmentSnapshot = JSON.stringify(environmentSnapshot);
    if (
      serializedEnvironmentSnapshot.includes("diagnostic-secret") ||
      serializedEnvironmentSnapshot.includes("console-secret") ||
      serializedEnvironmentSnapshot.includes("frame-secret")
    ) {
      throw new Error("V2 snapshot metadata exposed URL credentials.");
    }
    const repeatedSnapshot = toolTextPayload(await callBrowserTool(browser, "snapshot", { tabId: v2Tab.id }));
    const delivered = new Set(
      [
        ...environmentSnapshot.diagnostics,
        ...(Array.isArray(environmentSnapshot.actions) ? environmentSnapshot.actions : []),
      ].map((entry) => JSON.stringify(entry)),
    );
    const repeated = [
      ...(Array.isArray(repeatedSnapshot?.diagnostics) ? repeatedSnapshot.diagnostics : []),
      ...(Array.isArray(repeatedSnapshot?.actions) ? repeatedSnapshot.actions : []),
    ].filter((entry) => delivered.has(JSON.stringify(entry)));
    if (repeated.length > 0) {
      throw new Error(`V2 snapshot repeated delivered history: ${JSON.stringify(repeated)}`);
    }
    const changesBeforeDiagnosticError = changedEventCount;
    const errorsBeforeDiagnosticError =
      browser.listTabs().find((candidate) => candidate.id === v2Tab.id)?.diagnosticErrorCount ?? 0;
    await v2Contents.executeJavaScript("fetch('/diagnostic-error?ui_token=ui-secret'); true", true);
    await waitFor(async () => {
      const currentErrors =
        browser.listTabs().find((candidate) => candidate.id === v2Tab.id)?.diagnosticErrorCount ?? 0;
      return changedEventCount > changesBeforeDiagnosticError && currentErrors > errorsBeforeDiagnosticError;
    }, "the diagnostic error count to change");
    const changesBeforeErrorBurst = changedEventCount;
    let lastBurstErrorCount = -1;
    const stopBurstWatch = browser.onChanged((tabs) => {
      lastBurstErrorCount = tabs.find((candidate) => candidate.id === v2Tab.id)?.diagnosticErrorCount ?? 0;
    });
    await v2Contents.executeJavaScript(
      "for (let index = 0; index < 2000; index += 1) console.error('smoke burst ' + index); true",
      true,
    );
    const listedBurstErrorCount = () =>
      browser.listTabs().find((candidate) => candidate.id === v2Tab.id)?.diagnosticErrorCount ?? 0;
    await waitFor(
      async () =>
        changedEventCount > changesBeforeErrorBurst &&
        listedBurstErrorCount() > errorsBeforeDiagnosticError &&
        lastBurstErrorCount === listedBurstErrorCount(),
      "the last tab update to carry the full error count",
    );
    await new Promise((resolve) => setTimeout(resolve, 600));
    stopBurstWatch();
    if (lastBurstErrorCount !== listedBurstErrorCount()) {
      throw new Error(
        `The last tab update had ${lastBurstErrorCount} errors, but the tab has ${listedBurstErrorCount()}.`,
      );
    }
    const burstChanges = changedEventCount - changesBeforeErrorBurst;
    if (burstChanges > 20) throw new Error(`A burst of 2000 console errors sent ${burstChanges} tab updates.`);
    const urlBeforeBurst = v2Contents.getURL();
    const changesBeforeUrlBurst = changedEventCount;
    let lastBurstUrl = "";
    const stopUrlBurstWatch = browser.onChanged((tabs) => {
      lastBurstUrl = tabs.find((candidate) => candidate.id === v2Tab.id)?.url ?? "";
    });
    await v2Contents.executeJavaScript(
      "const startUrl = location.href; const startTitle = document.title; for (let index = 0; index < 100; index += 1) { history.replaceState(history.state, '', '?burst=' + index); document.title = 'smoke burst ' + index; } history.replaceState(history.state, '', startUrl); document.title = startTitle; true",
      true,
    );
    await waitFor(async () => lastBurstUrl === urlBeforeBurst, "the last tab update to carry the URL after the burst");
    await new Promise((resolve) => setTimeout(resolve, 600));
    stopUrlBurstWatch();
    const urlBurstChanges = changedEventCount - changesBeforeUrlBurst;
    if (urlBurstChanges > 20)
      throw new Error(`A burst of 100 URL and title changes sent ${urlBurstChanges} tab updates.`);
    const oversizedEnvironment = await callBrowserTool(browser, "set_environment", {
      tabId: v2Tab.id,
      preset: "custom",
      width: 16_384,
      height: 16_384,
      deviceScaleFactor: 4,
    });
    if (oversizedEnvironment.success || !toolError(oversizedEnvironment).includes("physical viewport")) {
      throw new Error("V2 environment accepted an unsafe physical pixel area.");
    }
    const panelBounds = { x: 0, y: 0, width: 1200, height: 800 };
    await runCauseEffect(browser.setVisible({ visible: true, bounds: panelBounds }));
    const restoredFill = await callBrowserTool(browser, "set_environment", { tabId: v2Tab.id, preset: "fill" });
    const restoredFillSnapshot = toolTextPayload(restoredFill);
    if (
      !restoredFill.success ||
      !isDynamicRecord(restoredFillSnapshot?.viewport) ||
      restoredFillSnapshot.viewport.mode !== "fill" ||
      restoredFillSnapshot.viewport.deviceScaleFactor !== 1
    ) {
      throw new Error(`V2 mobile-to-fill reset retained the custom scale: ${JSON.stringify(restoredFill)}`);
    }
    const preTakeoverSnapshot = await runCauseEffect(browser.snapshot(v2Tab.id));
    const preTakeoverTarget = preTakeoverSnapshot.elements.find((element) => element.name === "SPA");
    if (!preTakeoverTarget) throw new Error("V2 takeover stale-reference fixture was not available.");
    await runCauseEffect(browser.beginTakeover(v2Tab.id));
    await v2Contents.executeJavaScript("console.error('takeover-console-secret'); true", true);
    await new Promise((resolve) => setTimeout(resolve, 50));
    browser.endTakeover(v2Tab.id);
    const postTakeoverOldRef = await callBrowserTool(browser, "click", {
      tabId: v2Tab.id,
      target: { kind: "ref", ref: preTakeoverTarget.ref, revision: preTakeoverSnapshot.revision },
    });
    if (postTakeoverOldRef.success || !toolError(postTakeoverOldRef).includes("Stale browser reference")) {
      throw new Error("V2 takeover left a pre-takeover browser reference valid.");
    }
    const postTakeoverSnapshot = await runCauseEffect(browser.snapshot(v2Tab.id));
    if (JSON.stringify(postTakeoverSnapshot.diagnostics).includes("takeover-console-secret")) {
      throw new Error("V2 takeover exposed console messages captured while the user had control.");
    }
    const racingRecordingStart = callBrowserTool(browser, "recording_start", { tabId: v2Tab.id });
    const racingRecordingStop = callBrowserTool(browser, "recording_stop", { tabId: v2Tab.id });
    const [racingStarted, racingStopped] = await Promise.all([racingRecordingStart, racingRecordingStop]);
    if (
      !racingStarted.success ||
      toolError(racingStopped).includes("not being recorded") ||
      browser.listTabs().find((candidate) => candidate.id === v2Tab.id)?.recording !== false
    ) {
      throw new Error(
        `V2 parallel recording stop did not wait for recording start: start=${toolError(racingStarted)} stop=${toolError(racingStopped)} recording=${browser.listTabs().find((candidate) => candidate.id === v2Tab.id)?.recording}`,
      );
    }
    const recordingStarted = await callBrowserTool(browser, "recording_start", { tabId: v2Tab.id });
    if (
      !recordingStarted.success ||
      browser.listTabs().find((candidate) => candidate.id === v2Tab.id)?.recording !== true
    ) {
      throw new Error(`V2 recording did not start: ${toolError(recordingStarted)}`);
    }
    const concurrentRecording = await callBrowserTool(browser, "recording_start", { tabId: tab.id });
    if (concurrentRecording.success || !toolError(concurrentRecording).includes("At most 1")) {
      throw new Error("V2 recorder did not enforce its concurrent recording limit.");
    }
    await waitFor(
      async () => browser.listTabs().find((candidate) => candidate.id === v2Tab.id)?.recording === false,
      "the recording duration limit to stop the recording",
    );
    const prematureRecordingRestart = await callBrowserTool(browser, "recording_start", { tabId: v2Tab.id });
    if (prematureRecordingRestart.success || !toolError(prematureRecordingRestart).includes("recording_stop")) {
      throw new Error("V2 recording restart replaced an unclaimed completed artifact.");
    }
    const aggregateRecording = await callBrowserTool(browser, "recording_start", { tabId: tab.id });
    if (aggregateRecording.success || !toolError(aggregateRecording).includes("in total")) {
      throw new Error("V2 recorder did not reserve its aggregate byte budget.");
    }
    const recordingStopped = await callBrowserTool(browser, "recording_stop", { tabId: v2Tab.id });
    const recordingPayload = toolTextPayload(recordingStopped);
    const artifact = isDynamicRecord(recordingPayload?.artifact) ? recordingPayload.artifact : undefined;
    const recordingPath = artifact ? getString(artifact, "path") : undefined;
    if (!recordingStopped.success || !recordingPath) {
      throw new Error(`V2 recording did not stop: ${toolError(recordingStopped)}`);
    }
    const recordingBytes = await readFile(recordingPath);
    if (recordingBytes.length === 0 || recordingBytes.subarray(0, 4).toString("hex") !== "1a45dfa3") {
      throw new Error("V2 recorder did not produce a valid WebM EBML header.");
    }
    if (browser.listTabs().find((candidate) => candidate.id === v2Tab.id)?.recording !== false) {
      throw new Error("V2 recording state was not cleaned up.");
    }
    const { tab: actionNavigationTab, contents: actionNavigationContents } = await openTabWithContents(
      browser,
      origin,
      "smoke-thread",
      "smoke-bot",
    );
    await actionNavigationContents.executeJavaScript(
      `(() => { const button = document.createElement('button'); button.setAttribute('aria-label', 'Slow action navigation'); button.onclick = () => { location.href = ${JSON.stringify(`${origin}/slow-document?action`)}; }; document.body.append(button); return true; })()`,
      true,
    );
    await waitForPresentedFrame(actionNavigationContents);
    try {
      const timedActionNavigation = await callBrowserTool(browser, "click", {
        tabId: actionNavigationTab.id,
        snapshot: true,
        target: { kind: "role", role: "button", name: "Slow action navigation", exact: true },
        timeoutMs: 5_000,
      });
      const timedActionPayload = toolTextPayload(timedActionNavigation);
      if (
        !timedActionNavigation.success ||
        !Array.isArray(timedActionPayload?.actions) ||
        !timedActionPayload.actions.some(
          (entry) => isDynamicRecord(entry) && String(entry.detail).includes("Action completed"),
        )
      ) {
        throw new Error(
          `V2 action-triggered navigation did not accurately report a dispatched timed action: ${timedActionNavigation.success ? JSON.stringify(timedActionPayload?.actions) : toolError(timedActionNavigation)}`,
        );
      }
      if (actionNavigationRequests === 0) {
        throw new Error("V2 timed action reported a dispatch, but the server received no navigation request.");
      }
      const snapshotAfterTimedAction = await callBrowserTool(browser, "snapshot", { tabId: actionNavigationTab.id });
      if (
        !snapshotAfterTimedAction.success ||
        browser.listTabs().find((candidate) => candidate.id === actionNavigationTab.id)?.loading === true
      ) {
        throw new Error("V2 action-triggered navigation escaped tab serialization.");
      }
    } finally {
      releaseActionNavigation();
    }
    await runCauseEffect(browser.close(actionNavigationTab.id));
    const { tab: stalledTab } = await openTabWithContents(browser, origin, "smoke-thread", "smoke-bot");
    const stalledNavigation = await callBrowserTool(browser, "navigate", {
      tabId: stalledTab.id,
      url: `${origin}/stalled-document`,
      timeoutMs: 500,
    });
    if (!stalledNavigation.success || toolTextPayload(stalledNavigation)?.loading !== true)
      throw new Error(
        `V2 navigation to a committed document that still loads did not return it as loading: ${toolError(stalledNavigation)}`,
      );
    const stalledSnapshotStartedAt = Date.now();
    const stalledSnapshot = await callBrowserTool(browser, "snapshot", { tabId: stalledTab.id });
    const stalledSnapshotMs = Date.now() - stalledSnapshotStartedAt;
    if (!stalledSnapshot.success || stalledSnapshotMs > 2_000) {
      throw new Error(
        `V2 snapshot of a document with no root element waited for an image: ${stalledSnapshotMs} ms, ${stalledSnapshot.success ? "success" : toolError(stalledSnapshot)}.`,
      );
    }
    await runCauseEffect(browser.close(stalledTab.id));
    const { tab: waitTab, contents: waitContents } = await openTabWithContents(
      browser,
      origin,
      "smoke-thread",
      "smoke-bot",
    );
    const beforeNavigation = await runCauseEffect(browser.snapshot(waitTab.id));
    const staleNavigationTarget = beforeNavigation.elements.find((element) => element.name === "Save");
    if (!staleNavigationTarget) throw new Error("V2 stale-reference test did not find its source target.");
    await waitContents.executeJavaScript(
      `location.href = ${JSON.stringify(`${origin}/slow-document?domcontentloaded`)}; true`,
      true,
    );
    const readinessStartedAt = Date.now();
    const domContentLoaded = await callBrowserTool(browser, "wait_for", {
      tabId: waitTab.id,
      state: "domcontentloaded",
      timeoutMs: 2_000,
    });
    if (!domContentLoaded.success || Date.now() - readinessStartedAt < 150) {
      throw new Error(
        `V2 DOMContentLoaded wait returned before the document was ready: ${toolError(domContentLoaded)}`,
      );
    }
    const readyState = await waitContents.executeJavaScript("document.readyState", true);
    if (!["interactive", "complete"].includes(String(readyState))) {
      throw new Error("V2 page did not reach a ready state after navigation.");
    }
    const staleNavigationClick = await callBrowserTool(browser, "click", {
      tabId: waitTab.id,
      target: { kind: "ref", ref: staleNavigationTarget.ref, revision: beforeNavigation.revision },
    });
    if (staleNavigationClick.success || !toolError(staleNavigationClick).includes("Stale browser reference")) {
      throw new Error("V2 navigation did not invalidate revision-bound references.");
    }
    const timedNavigation = await callBrowserTool(browser, "navigate", {
      tabId: waitTab.id,
      url: `${origin}/stalled-image?uncommitted-navigation`,
      timeoutMs: 10,
    });
    if (timedNavigation.success || !toolError(timedNavigation).includes("timed out")) {
      throw new Error("V2 slow navigation did not return its bounded timeout error.");
    }
    const queuedSnapshotStartedAt = Date.now();
    const queuedSnapshot = await callBrowserTool(browser, "snapshot", { tabId: waitTab.id });
    const queuedSnapshotMs = Date.now() - queuedSnapshotStartedAt;
    const queuedTabLoading = browser.listTabs().find((candidate) => candidate.id === waitTab.id)?.loading === true;
    if (!queuedSnapshot.success || queuedSnapshotMs > 1_000 || queuedTabLoading) {
      throw new Error(
        `V2 timed-out navigation did not stop before the tab queue resumed: ${queuedSnapshotMs} ms, loading ${queuedTabLoading}, ${queuedSnapshot.success ? "success" : toolError(queuedSnapshot)}.`,
      );
    }
    const beforeReloadText = String(toolTextPayload(queuedSnapshot)?.text);
    const reloadStartedAt = Date.now();
    const reloaded = await callBrowserTool(browser, "navigate", {
      tabId: waitTab.id,
      direction: "reload",
      timeoutMs: 2_000,
    });
    const reloadedText = String(toolTextPayload(reloaded)?.text);
    if (!reloaded.success || reloadedText === beforeReloadText || Date.now() - reloadStartedAt < 150) {
      throw new Error(`V2 reload snapshot did not wait for the new document: ${toolError(reloaded)}`);
    }
    if (!waitContents.isAudioMuted()) unmutedTabs.push("tab after navigation and reload");
    await waitContents.executeJavaScript(
      `document.body.append(Object.assign(document.createElement('a'), { href: ${JSON.stringify(`${origin}/?status-navigation`)}, textContent: 'Status navigation' })); true`,
      true,
    );
    const beforeStatusNavigation = await runCauseEffect(browser.snapshot(waitTab.id));
    const statusNavigationLink = beforeStatusNavigation.elements.find(
      (element) => element.name === "Status navigation",
    );
    if (!statusNavigationLink) throw new Error("V2 status navigation fixture was not available.");
    const statusNavigationTarget = {
      kind: "ref",
      ref: statusNavigationLink.ref,
      revision: beforeStatusNavigation.revision,
    } as const;
    const statusNavigation = await callBrowserTool(browser, "click", {
      tabId: waitTab.id,
      target: statusNavigationTarget,
    });
    if (!statusNavigation.success) throw new Error(`V2 status navigation click failed: ${toolError(statusNavigation)}`);
    await waitFor(async () => waitContents.getURL().includes("status-navigation"), "the status navigation");
    const staleStatusRef = await callBrowserTool(browser, "click", {
      tabId: waitTab.id,
      target: statusNavigationTarget,
    });
    if (staleStatusRef.success || !toolError(staleStatusRef).includes("Stale browser reference")) {
      throw new Error("V2 navigation after a status action left an old reference valid.");
    }
    const { tab: boundedTab, contents: boundedContents } = await openTabWithContents(
      browser,
      origin,
      "smoke-thread",
      "smoke-bot",
    );
    await boundedContents.executeJavaScript(
      "document.body.replaceChildren(Object.assign(document.createElement('textarea'), { ariaLabel: 'Large value', value: 'x'.repeat(5_000) }), ...Array.from({ length: 200 }, (_, index) => Object.assign(document.createElement('div'), { role: 'presentation', tabIndex: 0, textContent: 'Decoration ' + index })), ...Array.from({ length: 200 }, (_, index) => Object.assign(document.createElement('button'), { hidden: true, textContent: 'Hidden ' + index })), Object.assign(document.createElement('div'), { role: 'switch', ariaLabel: 'Bounded switch', textContent: 'Switch' }), ...Array.from({ length: 250 }, (_, index) => Object.assign(document.createElement('button'), { textContent: 'Bounded ' + index }))); true",
      true,
    );
    const boundedSnapshot = await runCauseEffect(browser.snapshot(boundedTab.id));
    if (boundedSnapshot.elements.length !== 200) {
      throw new Error(`V2 snapshot did not enforce its global element cap: ${boundedSnapshot.elements.length}`);
    }
    if (!boundedSnapshot.elements.some((element) => element.role === "switch" && element.name === "Bounded switch")) {
      throw new Error("V2 snapshot candidate cap hid an actionable ARIA role.");
    }
    const largeValue = boundedSnapshot.elements.find((element) => element.name === "Large value")?.value;
    if (!largeValue || largeValue.length > 2_000 || Buffer.byteLength(JSON.stringify(boundedSnapshot)) > 128 * 1024) {
      throw new Error("V2 snapshot did not enforce its value and aggregate serialization limits.");
    }
    if (!boundedSnapshot.truncated) throw new Error("V2 snapshot did not report its element cap.");
    await boundedContents.executeJavaScript(
      "document.body.replaceChildren(...Array.from({ length: 400 }, (_, index) => Object.assign(document.createElement('p'), { textContent: 'Background ' + index + ' ' + 'filler '.repeat(20) })), Object.assign(document.createElement('div'), { role: 'dialog', textContent: 'Dialog sentinel', style: 'position:fixed;top:0;left:0' })); true",
      true,
    );
    const longTextSnapshot = await runCauseEffect(browser.snapshot(boundedTab.id));
    if (
      !longTextSnapshot.truncated ||
      longTextSnapshot.text.length > 20_000 ||
      !longTextSnapshot.text.includes("Dialog sentinel")
    ) {
      throw new Error("V2 snapshot did not bound its text or put viewport text first.");
    }
    const firstPreview = await runCauseEffect(browser.capturePreview(boundedTab.id));
    let heldEvaluationSettled = false;
    const heldEvaluation = callBrowserTool(browser, "evaluate", {
      tabId: boundedTab.id,
      expression:
        "new Promise(resolve => { window.releaseHeldEvaluation = resolve; document.body.dataset.held = 'true'; })",
    }).finally(() => {
      heldEvaluationSettled = true;
    });
    await waitFor(
      async () => (await boundedContents.executeJavaScript("document.body.dataset.held === 'true'")) === true,
      "the held evaluation to start",
    );
    const busyPreview = await runCauseEffect(browser.capturePreview(boundedTab.id));
    if (heldEvaluationSettled || busyPreview.dataUrl !== firstPreview.dataUrl) {
      throw new Error("A preview waited behind an agent operation instead of returning the last frame.");
    }
    await boundedContents.executeJavaScript("window.releaseHeldEvaluation(true); true");
    if (!(await heldEvaluation).success) throw new Error("The held evaluation failed.");
    await runCauseEffect(browser.close(boundedTab.id));
    await runFocusScenario(browser, origin, window);
    process.stdout.write("BrowserHost: V2 semantics, adaptive image, iframe, upload, waits, and emulation passed.\n");

    await runIdentityScenario(browser, origin);
    if (googleLive) await runGoogleLiveProbe(browser);
    if (xLive) await runXLiveProbe(browser);
    if (whatsappLive) await runWhatsAppLiveProbe(browser);
    if (canvaLive) await runCanvaLiveProbe(browser);
    if (framerLive) await runFramerLiveProbe(browser, panelBounds);
    await expectFailure(() => runCauseEffect(browser.act(tab.id, first.revision, { type: "click", ref: save.ref })));

    const current = await runCauseEffect(browser.snapshot(tab.id));
    const child = current.elements.find((element) => element.name === "Child");
    if (!child) throw new Error("Child-tab control is missing.");
    await runCauseEffect(browser.act(tab.id, current.revision, { type: "click", ref: child.ref }));
    await waitForValue(() =>
      browser.listTabs().find((candidate) => candidate.id !== tab.id && candidate.url.includes("/child")),
    );
    const childTab = browser
      .listTabs()
      .find((candidate) => candidate.id !== tab.id && candidate.url.includes("/child"));
    if (childTab?.ownerThreadId !== "smoke-thread" || childTab.ownerAgentId !== "smoke-bot") {
      throw new Error("A target=_blank tab did not preserve agent ownership.");
    }
    process.stdout.write("BrowserHost: child-tab ownership passed.\n");
    const childContents = await waitForValue(() =>
      webContents.getAllWebContents().find((contents) => !contents.isDestroyed() && contents.getURL() === childTab.url),
    );
    if (!childContents.isAudioMuted()) unmutedTabs.push("child tab");

    const screenshot = await runCauseEffect(browser.screenshot(tab.id));
    if (!screenshot.startsWith("data:image/png;base64,")) throw new Error("Screenshot failed.");
    process.stdout.write("BrowserHost: screenshot passed.\n");

    await runCauseEffect(browser.open(`${origin}/cookie?set=1`, "smoke-thread"));
    const cookieTab = await runCauseEffect(browser.open(`${origin}/cookie`, "other-thread"));
    const cookieSnapshot = await runCauseEffect(browser.snapshot(cookieTab.id));
    if (!cookieSnapshot.text.includes("openbot=shared")) throw new Error("Cookies were not shared.");
    process.stdout.write("BrowserHost: shared cookies passed.\n");

    const firstCachedTab = await runCauseEffect(browser.open(`${origin}/cached`, "smoke-thread"));
    const firstCachedSnapshot = await runCauseEffect(browser.snapshot(firstCachedTab.id));
    if (!firstCachedSnapshot.text.includes("version:1")) {
      throw new Error("Initial cached page did not load.");
    }
    cachedPageVersion = 2;
    const revalidatedTab = await runCauseEffect(browser.open(`${origin}/cached`, "smoke-thread"));
    const revalidatedSnapshot = await runCauseEffect(browser.snapshot(revalidatedTab.id));
    if (!revalidatedSnapshot.text.includes("version:2")) {
      throw new Error("A new top-level navigation reused stale cached content.");
    }
    process.stdout.write("BrowserHost: top-level cache revalidation passed.\n");

    await expectFailure(() => runCauseEffect(browser.open("file:///etc/passwd")));
    const tabIdsBeforeAbort = new Set(browser.listTabs().map((tab) => tab.id));
    const agentAbort = await callBrowserTool(browser, "open", { url: `${origin}/abort` });
    if (agentAbort.success || browser.listTabs().length !== tabIdsBeforeAbort.size) {
      throw new Error("A failed navigation leaked a browser tab.");
    }
    await expectFailure(() => runCauseEffect(browser.open(`${origin}/abort`)));
    const keptTabs = browser.listTabs().filter((tab) => !tabIdsBeforeAbort.has(tab.id));
    if (keptTabs.length !== 1 || keptTabs[0]?.url !== `${origin}/abort`) {
      throw new Error("A person's failed navigation did not keep its tab.");
    }
    await runCauseEffect(browser.close(keptTabs[0].id));

    const { tab: downloadPage, contents: downloadContents } = await openTabWithContents(
      browser,
      origin,
      "smoke-thread",
    );
    await waitForPresentedFrame(downloadContents);
    const downloadSnapshot = await runCauseEffect(browser.snapshot(downloadPage.id));
    const download = downloadSnapshot.elements.find((element) => element.name === "Download");
    if (!download) throw new Error("Download link is missing.");
    const firstDownload = nextDownloadDone(downloadContents, "the first browser download");
    await runCauseEffect(
      browser.act(downloadPage.id, downloadSnapshot.revision, {
        type: "click",
        ref: download.ref,
      }),
    );
    await expectDownloadedFile(await firstDownload, join(downloadsRoot, "openbot-smoke.txt"), "first");
    const nextDownloadSnapshot = await runCauseEffect(browser.snapshot(downloadPage.id));
    const nextDownload = nextDownloadSnapshot.elements.find((element) => element.name === "Download");
    if (!nextDownload) throw new Error("Download link disappeared.");
    const secondDownload = nextDownloadDone(downloadContents, "the second browser download");
    await runCauseEffect(
      browser.act(downloadPage.id, nextDownloadSnapshot.revision, {
        type: "click",
        ref: nextDownload.ref,
      }),
    );
    await expectDownloadedFile(await secondDownload, join(downloadsRoot, "openbot-smoke (2).txt"), "second");
    process.stdout.write("BrowserHost: download passed.\n");

    const stalledDownloads = trackDownloads(downloadContents, 4, "the stalled browser downloads");
    for (let index = 0; index < 4; index += 1) downloadContents.downloadURL(`${origin}/stalled-download?n=${index}`);
    await stalledDownloads.started;
    downloadContents.downloadURL(`${origin}/download?refused=1`);
    const stalledStates = (await stalledDownloads.done).map((finished) => finished.state);
    if (stalledStates.some((state) => state !== "cancelled")) {
      throw new Error(`Stalled browser downloads did not stop: ${stalledStates.join(", ")}.`);
    }
    const freedDownloadSnapshot = await runCauseEffect(browser.snapshot(downloadPage.id));
    const freedDownload = freedDownloadSnapshot.elements.find((element) => element.name === "Download");
    if (!freedDownload) throw new Error("Download link disappeared after the stalled downloads.");
    const thirdDownload = nextDownloadDone(downloadContents, "the browser download after the stalled downloads");
    await runCauseEffect(
      browser.act(downloadPage.id, freedDownloadSnapshot.revision, {
        type: "click",
        ref: freedDownload.ref,
      }),
    );
    await expectDownloadedFile(await thirdDownload, join(downloadsRoot, "openbot-smoke (3).txt"), "third");

    const toolResult = await runCauseEffect(
      browser.handleDynamicTool({
        threadId: "smoke-thread",
        turnId: "browser-smoke-turn",
        callId: "browser-smoke-call",
        ownerAgentId: "smoke-bot",
        namespace: "openbot_browser",
        tool: "open",
        arguments: { url: `${origin}/cookie` },
      }),
    );
    if (!toolResult.success) throw new Error("Dynamic browser tool failed.");
    const downloadNotes = JSON.stringify(toolResult.contentItems);
    if (!downloadNotes.includes("Download refused: 4 downloads are already in progress")) {
      throw new Error("A fifth download was not refused while 4 downloads stalled.");
    }
    if (!downloadNotes.includes("the site sent no data")) {
      throw new Error("The agent did not get a note that the stalled downloads stopped.");
    }
    process.stdout.write("BrowserHost: stalled download release passed.\n");
    await runToolBoundaryScenario(browser, origin);
    await runPopupScenario(browser, origin);
    await runAgentTabBackgroundScenario(browser, origin);
    await runSecretHandoffScenario(browser, origin);
    await trackStep("the cookie banner scenario", () => runCookieBannerScenario(browser, origin));
    if (!controlPhases.includes("open:acting") || !controlPhases.includes("open:waiting")) {
      throw new Error(`Browser control lifecycle was not reported: ${controlPhases.join(", ")}`);
    }
    if (!observedControlActions.includes("reload")) {
      throw new Error("Browser control reported reload navigation as the wrong legacy action.");
    }
    if (!controlledTabIds.some(Boolean)) {
      throw new Error("Opening a page did not bind browser control to the new tab.");
    }
    await new Promise((resolve) => setTimeout(resolve, BrowserHost.CONTROL_IDLE_GRACE_MS + 100));
    if (browser.getControlState().sessions.length !== 0 || !controlPhases.includes("ended")) {
      throw new Error("Browser control indicator did not clear after the idle grace period.");
    }
    process.stdout.write("BrowserHost: agent control lifecycle passed.\n");

    const persistedTab = await runCauseEffect(browser.open(`${origin}/cookie`, "smoke-thread", "smoke-bot"));
    const persistedEnvironment = await callBrowserTool(browser, "set_environment", {
      tabId: persistedTab.id,
      preset: "mobile",
      colorScheme: "dark",
      reducedMotion: true,
    });
    if (!persistedEnvironment.success) {
      throw new Error(`Persisted environment setup failed: ${toolError(persistedEnvironment)}`);
    }
    await runCauseEffect(browser.activate(persistedTab.id));
    const browserDestruction = runCauseEffect(browser.destroy());
    if (browser.listTabs().length !== 0) {
      throw new Error("BrowserHost kept views active while shutdown persistence was pending.");
    }
    await browserDestruction;
    await runCauseEffect(browser.open(`${origin}/cookie`, "late-thread"))
      .then(() => {
        throw new Error("BrowserHost accepted a new tab after shutdown started.");
      })
      .catch((error) => {
        if (!String(error).includes("shutting down")) throw error;
      });
    const restoredWindow = new BrowserWindow({ show: false });
    window.destroy();
    const restoredBrowser = new BrowserHost(restoredWindow, downloadsRoot, statePath);
    const existingContentsIds = new Set(webContents.getAllWebContents().map((contents) => contents.id));
    await runCauseEffect(restoredBrowser.restore());
    const restoredContents = webContents
      .getAllWebContents()
      .filter((contents) => !existingContentsIds.has(contents.id));
    for (const contents of restoredContents) {
      if (!contents.isAudioMuted()) unmutedTabs.push(`restored tab ${contents.id}`);
    }
    const restoredTabs = restoredBrowser.listTabs();
    const restoredTab = restoredTabs.find((candidate) => candidate.id === persistedTab.id);
    if (
      restoredTab?.ownerThreadId !== "smoke-thread" ||
      restoredTab?.ownerAgentId !== "smoke-bot" ||
      restoredBrowser.activeTabId !== persistedTab.id
    ) {
      throw new Error("Browser tabs did not survive a BrowserHost restart.");
    }
    const restoredEnvironmentSnapshot = await runCauseEffect(restoredBrowser.snapshot(persistedTab.id));
    if (!restoredEnvironmentSnapshot.text.includes("load-environment:390:dark:reduce")) {
      throw new Error("Restored browser environment was not applied before navigation.");
    }
    process.stdout.write("BrowserHost: persisted tabs passed.\n");
    if (unmutedTabs.length > 0) {
      throw new Error(`Browser tabs were not muted: ${unmutedTabs.join(", ")}`);
    }
    process.stdout.write("BrowserHost: new, navigated, child, and restored tabs stayed muted.\n");
    await runCauseEffect(restoredBrowser.destroy());
    const persistedState = JSON.parse(await readFile(statePath, "utf8"));
    if (!isDynamicRecord(persistedState)) throw new Error("Persisted browser state is invalid.");
    if (persistedState.version !== 2) throw new Error("Browser state was not persisted as version 2.");
    const persistedTabs = Array.isArray(persistedState.tabs) ? persistedState.tabs.filter(isDynamicRecord) : [];
    if (
      getString(
        persistedTabs.find((candidate) => getString(candidate, "id") === persistedTab.id),
        "url",
      ) !== `${origin}/cookie`
    ) {
      throw new Error("An immediate shutdown lost a restored tab URL.");
    }
    const legacyTabId = "legacy-v1-tab";
    await writeFile(
      statePath,
      `${JSON.stringify({
        version: 1,
        activeTabId: legacyTabId,
        tabs: [
          {
            id: legacyTabId,
            url: `${origin}/cookie`,
            ownerThreadId: "legacy-thread",
            ownerBotId: "legacy-bot",
          },
        ],
      })}\n`,
    );
    const legacyWindow = new BrowserWindow({ show: false });
    const legacyBrowser = new BrowserHost(legacyWindow, downloadsRoot, statePath);
    await runCauseEffect(legacyBrowser.restore());
    const legacyTab = legacyBrowser.listTabs().find((candidate) => candidate.id === legacyTabId);
    if (legacyTab?.environment?.viewport.mode !== "fill" || legacyTab.environment.colorScheme !== "system") {
      throw new Error("Browser state v1 did not migrate to the default V2 environment.");
    }
    await runCauseEffect(legacyBrowser.destroy());
    legacyWindow.destroy();
    restoredWindow.destroy();
    process.stdout.write("BrowserHost smoke test passed.\n");
  } finally {
    clearTimeout(hardTimeout);
    if (server.listening) server.close();
    if (!configuredRoot) await rm(temporaryRoot, { recursive: true, force: true });
    app.quit();
  }
}

async function runStuckPageTakeoverScenario(browser: BrowserHost, origin: string): Promise<void> {
  const typeIntoTakeover = async (contents: WebContents): Promise<string> => {
    contents.focus();
    await contents.executeJavaScript("document.querySelector('#code').focus()", true);
    for (const keyCode of ["4", "2"]) contents.sendInputEvent({ type: "char", keyCode });
    const readCode = async (): Promise<string> =>
      await contents.executeJavaScript("document.querySelector('#code').value", true);
    await waitFor(async () => (await readCode()) === "42", "typed takeover code").catch(() => undefined);
    return await readCode();
  };
  const stuck = await openTabWithContents(browser, `${origin}/takeover-stuck`, "smoke-thread", "smoke-bot");
  const healthy = await openTabWithContents(browser, `${origin}/takeover-healthy`, "smoke-thread", "smoke-bot");
  try {
    await waitFor(async () => stuckTakeoverLoads === 1 && !stuck.contents.isLoading(), "stuck page load");
    await new Promise((resolve) => setTimeout(resolve, 500));
    await runCauseEffect(browser.activate(stuck.tab.id));
    const stuckReloaded = await runCauseEffect(browser.beginTakeover(stuck.tab.id));
    const stuckLoad = await stuck.contents.executeJavaScript("window.loadNumber", true);
    const stuckTyped = await typeIntoTakeover(stuck.contents);
    browser.endTakeover(stuck.tab.id);
    await healthy.contents.executeJavaScript("window.keptState = 'kept'", true);
    await runCauseEffect(browser.activate(healthy.tab.id));
    const healthyReloaded = await runCauseEffect(browser.beginTakeover(healthy.tab.id));
    const healthyState = await healthy.contents.executeJavaScript("window.keptState", true);
    const healthyTyped = await typeIntoTakeover(healthy.contents);
    browser.endTakeover(healthy.tab.id);
    const report = { stuckReloaded, stuckLoad, stuckTyped, healthyReloaded, healthyState, healthyTyped };
    await mkdir(join(process.cwd(), ".openbot-build"), { recursive: true });
    await writeFile(
      join(process.cwd(), ".openbot-build", "browser-takeover-stuck-page.json"),
      `${JSON.stringify(report, null, 2)}\n`,
    );
    assert.deepEqual(report, {
      stuckReloaded: true,
      stuckLoad: 2,
      stuckTyped: "42",
      healthyReloaded: false,
      healthyState: "kept",
      healthyTyped: "42",
    });
    process.stdout.write("BrowserHost: takeover of a stuck page reloads it before the user gets control.\n");
  } finally {
    await runCauseEffect(browser.close(stuck.tab.id));
    await runCauseEffect(browser.close(healthy.tab.id));
  }
}

async function runSlowScriptPageScenario(origin: string, root: string): Promise<void> {
  const restoredUrl = `${origin}/slow-script-page?restored`;
  const openedUrl = `${origin}/slow-script-page?opened`;
  const statePath = join(root, "slow-script-tabs.json");
  slowScriptDelayMs = 0;
  const savingWindow = new BrowserWindow({ show: false });
  const saving = new BrowserHost(savingWindow, join(root, "downloads"), statePath);
  const saved = await runCauseEffect(saving.open(restoredUrl, "smoke-thread", "smoke-bot")).finally(async () => {
    await runCauseEffect(saving.destroy());
    savingWindow.destroy();
  });
  slowScriptDelayMs = SLOW_SCRIPT_MS;
  const sentBefore = slowScriptsSent;
  const bothScriptsSent = new Promise<void>((resolve) => {
    onSlowScriptSent = () => {
      if (slowScriptsSent >= sentBefore + 2) resolve();
    };
  });
  const window = new BrowserWindow({ show: false });
  const browser = new BrowserHost(window, join(root, "downloads"), statePath);
  try {
    await runCauseEffect(browser.restore());
    const [restoredTakeover, opened] = await Promise.all([
      runCauseEffect(browser.beginTakeover(saved.id)),
      callBrowserTool(browser, "open", { url: openedUrl }),
    ]);
    await bothScriptsSent;
    const contentsOf = (url: string) =>
      webContents.getAllWebContents().find((contents) => !contents.isDestroyed() && contents.getURL() === url);
    const pageText = async (url: string): Promise<string> =>
      (await contentsOf(url)?.executeJavaScript("document.querySelector('main')?.textContent ?? ''", true)) ?? "";
    await waitFor(
      async () => (await pageText(restoredUrl)) === "Account name" && (await pageText(openedUrl)) === "Account name",
      "slow script pages to draw after the load deadlines",
    ).catch(() => undefined);
    const report = {
      restoredTakeoverReloaded: restoredTakeover,
      openSucceeded: opened.success,
      restoredText: await pageText(restoredUrl),
      openedText: await pageText(openedUrl),
    };
    browser.endTakeover(saved.id);
    await mkdir(join(process.cwd(), ".openbot-build"), { recursive: true });
    await writeFile(
      join(process.cwd(), ".openbot-build", "browser-slow-script-page.json"),
      `${JSON.stringify(report, null, 2)}\n`,
    );
    assert.deepEqual(report, {
      restoredTakeoverReloaded: false,
      openSucceeded: true,
      restoredText: "Account name",
      openedText: "Account name",
    });
    process.stdout.write("BrowserHost: a slow script page keeps loading after a restart and after an agent open.\n");
  } finally {
    onSlowScriptSent = () => {};
    slowScriptDelayMs = 0;
    await runCauseEffect(browser.destroy());
    window.destroy();
  }
}

async function runTypingFocusScenario(browser: BrowserHost, origin: string): Promise<void> {
  const { tab, contents } = await openTabWithContents(
    browser,
    `${origin}/blocking-frame?typing-focus`,
    "smoke-thread",
    "smoke-bot",
  );
  const cases: Array<{ name: string; safe: boolean; toolSuccess: boolean; state: string; error: string }> = [];
  try {
    await waitForKeyInput(browser, tab.id, contents);
    for (const surface of [
      "ordinary",
      "shadow",
      "closed shadow",
      "same-origin frame",
      "cross-origin frame",
      "closed-shadow cross-origin frame",
      "contenteditable",
    ]) {
      const inFrame = surface.endsWith("frame");
      const frameUrl = `${surface.includes("cross-origin frame") ? origin.replace("127.0.0.1", "localhost") : origin}/frame?typing-focus`;
      if (inFrame) {
        await contents.executeJavaScript(
          `new Promise(resolve => {
            document.body.innerHTML = '';
            const frame = document.createElement('iframe');
            frame.src = ${JSON.stringify(frameUrl)};
            frame.onload = resolve;
            ${
              surface === "closed-shadow cross-origin frame"
                ? `const host = document.createElement('div');
                   document.body.append(host);
                   host.attachShadow({mode:'closed'}).append(frame);`
                : "document.body.append(frame);"
            }
          }).then(() => true)`,
          true,
        );
      } else {
        await contents.executeJavaScript("document.body.innerHTML = ''; true", true);
      }
      const frame = inFrame
        ? contents.mainFrame.framesInSubtree.find((candidate) => candidate.url === frameUrl)
        : contents.mainFrame;
      assert(frame, `Typing focus frame is missing: ${surface}`);
      const names = [
        "normal append",
        "normal replace submit",
        "redirected focus append",
        "redirected focus replace",
        "redirected input",
        "replaced target",
      ];
      if (surface === "same-origin frame") names.push("frame focus transfer", "sibling frame focus transfer");
      if (surface === "cross-origin frame") names.push("frame focus transfer");
      if (surface === "ordinary")
        names.push(
          "readonly",
          "empty replacement",
          "empty submit redirected focus",
          "formatted input",
          "End redirected focus",
          "replaced focus target",
          "redirected input append",
          "redirected input mid-text",
        );
      for (const name of names) {
        const frameTransfer = name.endsWith("frame focus transfer");
        const siblingTransfer = name === "sibling frame focus transfer";
        const redirectFocus = name.includes("redirected focus") && name !== "End redirected focus";
        const redirectInput = name.startsWith("redirected input") || name === "replaced target" || frameTransfer;
        const replace = [
          "normal replace submit",
          "redirected focus replace",
          "empty replacement",
          "readonly",
          "formatted input",
        ].includes(name);
        const empty = name.startsWith("empty");
        const submit = ![
          "normal append",
          "empty replacement",
          "readonly",
          "redirected input append",
          "redirected input mid-text",
        ].includes(name);
        const movedAfterText = name === "redirected input append";
        const midText = name === "redirected input mid-text";
        const changedBeforeInput = redirectFocus || name === "End redirected focus" || name === "replaced focus target";
        const expectedSuccess = !changedBeforeInput && (!redirectInput || movedAfterText);
        await frame.executeJavaScript(
          `(() => {
            document.body.innerHTML = '<div id="typing-root"></div>';
            const host = document.querySelector('#typing-root');
            const root = ${!inFrame && surface.includes("shadow") ? `host.attachShadow({mode:'${surface === "closed shadow" ? "closed" : "open"}'})` : "host"};
            root.innerHTML = ${JSON.stringify(
              surface === "contenteditable"
                ? '<div id="intended" contenteditable="true" role="textbox" aria-label="Intended field">alpha</div><input id="other" aria-label="Other field" value="beta">'
                : '<input id="intended" aria-label="Intended field" value="alpha"><input id="other" aria-label="Other field" value="beta">',
            )};
            globalThis.typingRoot = root;
            globalThis.inputEvents = [];
            globalThis.keyEvents = [];
            const intended = root.querySelector('#intended');
            const other = root.querySelector('#other');
            for (const field of [intended, other]) field.oninput = event => {
              globalThis.inputEvents.push({field: field.id, trusted: event.isTrusted});
            };
            root.addEventListener('keydown', event => {
              globalThis.keyEvents.push({field: event.composedPath()[0].id, key: event.key, trusted: event.isTrusted});
              if (event.key === 'Enter') event.preventDefault();
            });
            ${redirectFocus ? "intended.onfocus = () => other.focus();" : ""}
            ${name.startsWith("redirected input") ? "intended.addEventListener('input', () => other.focus());" : ""}
            ${name === "replaced target" ? "intended.addEventListener('input', () => { const replacement = intended.cloneNode(true); intended.replaceWith(replacement); replacement.focus(); });" : ""}
            ${name === "replaced focus target" ? "intended.onfocus = () => { const replacement = intended.cloneNode(true); intended.replaceWith(replacement); replacement.focus(); };" : ""}
            ${
              frameTransfer
                ? surface === "cross-origin frame"
                  ? // The page in the other process takes focus while this handler still runs.
                    `intended.addEventListener('input', () => {
                      parent.postMessage('move-typing-focus', '*');
                      for (const end = Date.now() + 500; Date.now() < end;);
                    });`
                  : `intended.addEventListener('input', () => parent.moveTypingFocus());`
                : ""
            }
            ${name === "readonly" ? "intended.readOnly = true;" : ""}
            ${name === "formatted input" ? "intended.addEventListener('input', () => { intended.value = intended.value.toLowerCase(); });" : ""}
            ${name === "End redirected focus" ? "intended.type = 'email'; intended.onkeydown = event => { if (event.key === 'End') other.focus(); };" : ""}
            return true;
          })()`,
          true,
        );
        if (frameTransfer) {
          await contents.executeJavaScript(
            `(() => {
              document.querySelector('#outside')?.remove();
              document.querySelector('#typing-sibling')?.remove();
              let doc = document;
              ${
                siblingTransfer
                  ? `const sibling = document.createElement('iframe');
                     sibling.id = 'typing-sibling'; document.body.append(sibling);
                     doc = sibling.contentDocument;`
                  : ""
              }
              const outside = doc.createElement('input');
              outside.id = 'outside'; outside.value = 'gamma';
              globalThis.outsideEvents = []; globalThis.outsideKeys = [];
              outside.oninput = event => globalThis.outsideEvents.push(event.isTrusted);
              outside.onkeydown = event => { globalThis.outsideKeys.push(event.key); event.preventDefault(); };
              doc.body.prepend(outside);
              globalThis.moveTypingFocus = () => outside.focus();
              globalThis.onmessage = event => { if (event.data === 'move-typing-focus') outside.focus(); };
              return true;
            })()`,
            true,
          );
        }
        const snapshot = await runCauseEffect(browser.snapshot(tab.id));
        const target = snapshot.elements.find((element) => element.name === "Intended field");
        assert(target || surface === "closed shadow", `Typing focus target is missing: ${surface}: ${name}`);
        if (surface === "closed-shadow cross-origin frame")
          assert(
            target?.frame && new URL(target.frame.url).hostname === "localhost",
            "Closed-root owner lost its cross-process frame ref.",
          );
        const result = await callBrowserTool(browser, "type", {
          tabId: tab.id,
          target: target
            ? { kind: "ref", ref: target.ref, revision: snapshot.revision }
            : { kind: "role", role: "textbox", name: "Intended field", exact: true },
          text: empty ? "" : midText ? "XY" : "X",
          mode: replace ? "replace" : "append",
          submit,
        });
        const state = await frame.executeJavaScript(
          `JSON.stringify({
            intended: globalThis.typingRoot.querySelector('#intended').value ?? globalThis.typingRoot.querySelector('#intended').textContent,
            other: globalThis.typingRoot.querySelector('#other').value,
            events: globalThis.inputEvents,
            keys: globalThis.keyEvents,
            locallyFocused: document.activeElement === globalThis.typingRoot.querySelector('#intended'),
          })`,
        );
        assert(isString(state));
        const observed = JSON.parse(state);
        const outside = frameTransfer
          ? await contents.executeJavaScript(`(() => {
              const doc = ${siblingTransfer ? "document.querySelector('#typing-sibling').contentDocument" : "document"};
              return {
                value: doc.querySelector('#outside').value,
                focused: doc.activeElement === doc.querySelector('#outside'),
                events: globalThis.outsideEvents,
                keys: globalThis.outsideKeys,
              };
            })()`)
          : null;
        const expectedValue =
          changedBeforeInput || name === "readonly"
            ? "alpha"
            : empty
              ? ""
              : name === "formatted input"
                ? "x"
                : replace
                  ? "X"
                  : "alphaX";
        const selectAllKeys =
          surface === "contenteditable" && replace && !changedBeforeInput ? [SELECT_ALL_MODIFIER, "a"] : [];
        const expectedKeys =
          name === "End redirected focus"
            ? ["End"]
            : [
                ...selectAllKeys,
                ...(changedBeforeInput || empty ? [] : ["X"]),
                ...(expectedSuccess && submit ? ["Enter"] : []),
              ];
        const expectedInputs = changedBeforeInput || name === "readonly" ? 0 : 1;
        const expectedError = expectedSuccess
          ? ""
          : changedBeforeInput
            ? "Nothing was typed"
            : submit
              ? "Enter was not sent"
              : "Only the first part of the text is in the field";
        const safe =
          result.success === expectedSuccess &&
          (result.success || toolError(result).includes(expectedError)) &&
          observed.other === "beta" &&
          observed.intended === expectedValue &&
          observed.events.length === expectedInputs &&
          observed.events.every((event: DynamicRecord) => event.field === "intended" && event.trusted === true) &&
          JSON.stringify(observed.keys.map((event: DynamicRecord) => event.key)) === JSON.stringify(expectedKeys) &&
          observed.keys.every((event: DynamicRecord) => event.field === "intended" && event.trusted === true) &&
          (!frameTransfer ||
            (outside.focused === true &&
              outside.value === "gamma" &&
              outside.events.length === 0 &&
              outside.keys.length === 0));
        cases.push({
          name: `${surface}: ${name}`,
          safe,
          toolSuccess: result.success,
          state: frameTransfer ? JSON.stringify({ frame: observed, outside }) : state,
          error: result.success ? "" : toolError(result),
        });
      }
    }
    await mkdir(".openbot-build", { recursive: true });
    await writeFile(
      ".openbot-build/browser-typing-focus.json",
      JSON.stringify(
        { status: cases.every((item) => item.safe) ? "passed" : "issues_found", versions: process.versions, cases },
        null,
        2,
      ),
    );
    assert(
      cases.every((item) => item.safe),
      JSON.stringify(cases.filter((item) => !item.safe)),
    );
  } finally {
    await runCauseEffect(browser.close(tab.id));
  }
}

const SELECT_ALL_MODIFIER = process.platform === "darwin" ? "Meta" : "Control";

const MODEL_EDITOR_SCRIPT = `(() => {
  const params = new URL(location.href).searchParams;
  const select = params.get('select');
  const outer = document.createElement('div');
  outer.innerHTML = '<p>Page text outside the editor</p><div id="model" contenteditable="true" role="textbox" aria-label="Model editor"></div><div contenteditable="true"><div id="inner" role="textbox" aria-label="Inner part" tabindex="0">inner old</div></div>';
  document.body.append(outer);
  const host = document.querySelector('#model');
  let text = 'old item';
  let caret = [text.length, text.length];
  globalThis.pageKeys = [];
  document.addEventListener('keydown', (event) => globalThis.pageKeys.push(event.key), true);
  globalThis.modelSubmitted = false;
  globalThis.modelText = () => text;
  const render = () => {
    host.innerHTML = '<ol><li></li></ol>';
    host.querySelector('li').textContent = text;
  };
  const insert = (value) => {
    text = text.slice(0, caret[0]) + value + text.slice(caret[1]);
    caret = [caret[0] + value.length, caret[0] + value.length];
    render();
  };
  render();
  host.addEventListener('keydown', (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'a') {
      event.preventDefault();
      if (select === 'model') caret = [0, text.length];
      if (select === 'page') {
        const range = document.createRange();
        range.selectNodeContents(document.body);
        getSelection().removeAllRanges();
        getSelection().addRange(range);
        caret = [0, text.length];
      }
      return;
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      globalThis.modelSubmitted = true;
      return;
    }
    if (event.key.length === 1 && !event.ctrlKey && !event.metaKey) {
      event.preventDefault();
      insert(event.key);
    }
  });
  host.addEventListener('beforeinput', (event) => {
    event.preventDefault();
    insert(event.data ?? event.dataTransfer?.getData('text/plain') ?? '');
  });
  return true;
})()`;

async function runRichTextReplaceScenario(browser: BrowserHost, origin: string): Promise<void> {
  const cases: Array<{ name: string; passed: boolean; detail: unknown }> = [];
  for (const { name, select, target, submit, expectSuccess, expectError, expectText } of [
    {
      name: "editor that takes its own select-all replaces the list item and submits",
      select: "model",
      target: "Model editor",
      submit: true,
      expectSuccess: true,
      expectError: "",
      expectText: "new item",
    },
    {
      name: "editor that ignores select-all keeps old text: error, no Enter",
      select: "none",
      target: "Model editor",
      submit: true,
      expectSuccess: false,
      expectError: "kept its old text",
      expectText: "old itemnew item",
    },
    {
      name: "select-all that leaves the editor: nothing typed",
      select: "page",
      target: "Model editor",
      submit: true,
      expectSuccess: false,
      expectError: "Nothing was typed",
      expectText: "old item",
    },
    {
      name: "nested target sends no select-all and keeps the earlier steps",
      select: "model",
      target: "Inner part",
      submit: false,
      expectSuccess: false,
      expectError: "Nothing was typed",
      expectText: "inner old",
    },
  ]) {
    const { tab, contents } = await openTabWithContents(
      browser,
      `${origin}/blocking-frame?typing-focus&select=${select}`,
      "smoke-thread",
      "smoke-bot",
    );
    try {
      await waitForKeyInput(browser, tab.id, contents);
      await contents.executeJavaScript(MODEL_EDITOR_SCRIPT, true);
      const result = await callBrowserTool(browser, "type", {
        tabId: tab.id,
        target: { kind: "role", role: "textbox", name: target, exact: true },
        text: "new item",
        mode: "replace",
        submit,
      });
      const observed = await contents.executeJavaScript(
        `({
          text: ${target === "Inner part" ? "document.querySelector('#inner').textContent" : "globalThis.modelText()"},
          keys: globalThis.pageKeys,
          submitted: globalThis.modelSubmitted,
          page: document.querySelector('p').textContent,
        })`,
        true,
      );
      const error = result.success ? "" : toolError(result);
      const passed =
        result.success === expectSuccess &&
        error.includes(expectError) &&
        observed.text === expectText &&
        observed.submitted === (expectSuccess && submit) &&
        observed.page === "Page text outside the editor" &&
        observed.keys.includes(SELECT_ALL_MODIFIER) === (target === "Model editor");
      cases.push({ name, passed, detail: { success: result.success, error, observed } });
    } finally {
      await runCauseEffect(browser.close(tab.id));
    }
  }
  await mkdir(".openbot-build", { recursive: true });
  await writeFile(
    ".openbot-build/browser-rich-text-replace.json",
    JSON.stringify({ status: cases.every((item) => item.passed) ? "passed" : "issues_found", cases }, null, 2),
  );
  assert(
    cases.every((item) => item.passed),
    JSON.stringify(cases.filter((item) => !item.passed)),
  );
}

async function runFocusScenario(browser: BrowserHost, origin: string, window: BrowserWindow): Promise<void> {
  if (!window.webContents.getURL()) await window.webContents.loadURL("about:blank");
  window.focus();
  window.webContents.focus();
  await waitFor(async () => webContents.getFocusedWebContents() === window.webContents, "app window focus");
  const { tab: sameWindowTab, contents: sameWindowContents } = await openTabWithContents(
    browser,
    origin,
    "smoke-thread",
    "smoke-bot",
  );
  const sameWindowSteps = {
    navigate: { tool: "navigate", args: { tabId: sameWindowTab.id, url: `${origin}/focus-navigation` } },
    reload: { tool: "navigate", args: { tabId: sameWindowTab.id, direction: "reload" } },
    linkClick: {
      tool: "click",
      args: { tabId: sameWindowTab.id, target: { kind: "role", role: "link", name: "Next page", exact: true } },
    },
    back: { tool: "navigate", args: { tabId: sameWindowTab.id, direction: "back" } },
    errorPage: { tool: "navigate", args: { tabId: sameWindowTab.id, url: "http://127.0.0.1:1/" } },
  };
  const sameWindowFocus: Record<string, boolean> = {};
  let appWindowBlurs = 0;
  const countAppWindowBlur = () => {
    appWindowBlurs += 1;
  };
  window.webContents.on("blur", countAppWindowBlur);
  for (const [name, step] of Object.entries(sameWindowSteps)) {
    const result = await callBrowserTool(browser, step.tool, step.args);
    if (!result.success && name !== "errorPage")
      throw new Error(`The same-window focus ${name} failed: ${toolError(result)}`);
    sameWindowFocus[name] = webContents.getFocusedWebContents() === window.webContents;
  }
  window.webContents.focus();
  await waitFor(async () => webContents.getFocusedWebContents() === window.webContents, "app window focus again");
  await runCauseEffect(browser.setVisible({ visible: false, bounds: { x: 0, y: 0, width: 800, height: 600 } }));
  const hiddenNavigation = await callBrowserTool(browser, "navigate", {
    tabId: sameWindowTab.id,
    url: `${origin}/focus-navigation?hidden`,
  });
  if (!hiddenNavigation.success) throw new Error(`The hidden tab navigation failed: ${toolError(hiddenNavigation)}`);
  window.webContents.off("blur", countAppWindowBlur);
  let hiddenAddressKeptAppFocus = false;
  sameWindowContents.once("did-navigate", () => {
    hiddenAddressKeptAppFocus = webContents.getFocusedWebContents() === window.webContents;
  });
  await runCauseEffect(browser.loadUrl(sameWindowTab.id, `${origin}/`));
  await runCauseEffect(browser.setVisible({ visible: true, bounds: { x: 0, y: 0, width: 800, height: 600 } }));
  const addressFocusedTab = webContents.getFocusedWebContents() === sameWindowContents;
  await runCauseEffect(browser.loadUrl(sameWindowTab.id, `${origin}/#fragment`));
  window.webContents.focus();
  await waitFor(
    async () => webContents.getFocusedWebContents() === window.webContents,
    "app window focus after fragment",
  );
  const afterFragment = await callBrowserTool(browser, "navigate", {
    tabId: sameWindowTab.id,
    url: `${origin}/focus-navigation`,
  });
  if (!afterFragment.success) throw new Error(`The navigation after a fragment failed: ${toolError(afterFragment)}`);
  sameWindowFocus.afterFragment = webContents.getFocusedWebContents() === window.webContents;
  await runCauseEffect(browser.close(sameWindowTab.id));
  window.webContents.focus();
  await waitFor(async () => webContents.getFocusedWebContents() === window.webContents, "app window focus for open");
  let openedFocusedTab = false;
  const createdContents = new Promise<WebContents>((resolve) =>
    app.once("web-contents-created", (_event, created) => resolve(created)),
  );
  const focusedOpen = runCauseEffect(browser.open(`${origin}/focus-navigation`, "smoke-thread", "smoke-bot", true));
  const openedContents = await createdContents;
  openedContents.once("did-navigate", () => {
    openedFocusedTab = webContents.getFocusedWebContents() === openedContents;
  });
  await runCauseEffect(browser.close((await focusedOpen).id));
  await mkdir(".openbot-build", { recursive: true });
  await writeFile(
    ".openbot-build/browser-focus-same-window.json",
    JSON.stringify(
      { sameWindowFocus, appWindowBlurs, hiddenAddressKeptAppFocus, addressFocusedTab, openedFocusedTab },
      null,
      2,
    ),
  );
  const lost = Object.entries(sameWindowFocus).filter(([, kept]) => !kept);
  if (lost.length > 0)
    throw new Error(`Agent navigation took focus from the app window: ${lost.map(([name]) => name).join(", ")}.`);
  if (appWindowBlurs > 0)
    throw new Error(`Agent navigation took focus from the app window ${appWindowBlurs} times before it came back.`);
  if (!hiddenAddressKeptAppFocus)
    throw new Error("A page that loaded in a hidden view took focus from the app window.");
  if (!addressFocusedTab)
    throw new Error("An address that the person entered did not focus the page when it was shown.");
  if (!openedFocusedTab) throw new Error("A tab that the person opened did not have focus when its page committed.");

  const focusSentinel = new BrowserWindow({
    show: false,
    opacity: 0,
    width: 64,
    height: 64,
  });
  await focusSentinel.loadURL("data:text/html,<input autofocus>");
  focusSentinel.show();
  focusSentinel.focus();
  focusSentinel.webContents.focus();
  await waitFor(async () => webContents.getFocusedWebContents() === focusSentinel.webContents, "focus sentinel focus");
  let focusLosses = 0;
  focusSentinel.webContents.on("blur", () => {
    focusLosses += 1;
  });
  const backgroundTab = await runCauseEffect(browser.open(origin, "smoke-thread", "smoke-bot"));
  if (webContents.getFocusedWebContents() !== focusSentinel.webContents) {
    throw new Error("A background browser open stole focus from an unrelated application renderer.");
  }
  const backgroundSnapshot = await runCauseEffect(browser.snapshot(backgroundTab.id));
  if (webContents.getFocusedWebContents() !== focusSentinel.webContents) {
    throw new Error("A background CDP operation stole focus from an unrelated application renderer.");
  }
  const backgroundSave = backgroundSnapshot.elements.find((element) => element.name === "Save");
  if (!backgroundSave) throw new Error("The background focus fixture did not expose its action.");
  const backgroundAction = await callBrowserTool(browser, "click", {
    tabId: backgroundTab.id,
    target: {
      kind: "ref",
      ref: backgroundSave.ref,
      revision: backgroundSnapshot.revision,
    },
  });
  if (!backgroundAction.success || webContents.getFocusedWebContents() !== focusSentinel.webContents) {
    throw new Error("A background browser action did not restore focus to the unrelated application renderer.");
  }
  const opener = await runCauseEffect(browser.open(`${origin}/popup-parent`, "smoke-thread", "smoke-bot"));
  const popupClick = await callBrowserTool(browser, "click", {
    tabId: opener.id,
    target: { kind: "role", role: "button", name: "Blank popup", exact: true },
  });
  if (!popupClick.success) throw new Error(`The focus popup click failed: ${toolError(popupClick)}`);
  const popup = await waitForValue(() => browser.listTabs().find((tab) => tab.openerTabId === opener.id));
  await waitFor(async () => browser.activeTabId === popup.id, "focus popup activation");
  const popupKeptFocus = webContents.getFocusedWebContents() === focusSentinel.webContents;
  await waitFor(
    async () =>
      webContents.getAllWebContents().some((item) => item.getURL().endsWith("/popup-login") && !item.isLoading()),
    "focus popup load",
  );
  await callBrowserTool(browser, "click", {
    tabId: popup.id,
    target: { kind: "role", role: "button", name: "Use test account", exact: true },
  });
  await waitFor(
    async () => !browser.listTabs().some((tab) => tab.id === popup.id) && browser.activeTabId === opener.id,
    "focus popup return to opener",
  );
  const closeKeptFocus = webContents.getFocusedWebContents() === focusSentinel.webContents;
  await runCauseEffect(browser.close(opener.id));
  await mkdir(".openbot-build", { recursive: true });
  await writeFile(
    ".openbot-build/browser-focus-report.json",
    JSON.stringify({ focusLosses, success: backgroundAction.success, popupKeptFocus, closeKeptFocus }, null, 2),
  );
  if (!popupKeptFocus)
    throw new Error("A popup from an agent click stole focus from an unrelated application renderer.");
  if (!closeKeptFocus)
    throw new Error("A popup that closed itself stole focus from an unrelated application renderer.");
  if (focusLosses !== 0) throw new Error(`Background browser actions interrupted typing ${focusLosses} times.`);
  await runCauseEffect(browser.close(backgroundTab.id));
  focusSentinel.destroy();
}

async function runRedirectNavigationScenario(browser: BrowserHost, origin: string): Promise<void> {
  const tab = await runCauseEffect(browser.open(origin, "smoke-thread", "smoke-bot"));
  const outcomes: { via: string; url: string; success: boolean; finalUrl?: string; error?: string }[] = [];
  try {
    for (let attempt = 0; attempt < 10; attempt += 1) {
      for (const url of [`${origin}/redirect-start`, `${origin}/redirect-start?slow`]) {
        const result = await callBrowserTool(browser, "navigate", { tabId: tab.id, url, timeoutMs: 5_000 });
        outcomes.push({
          via: "tool",
          url,
          success: result.success,
          ...(result.success ? {} : { error: toolError(result) }),
        });
        const exit = await Effect.runPromiseExit(browser.loadUrl(tab.id, url));
        outcomes.push({
          via: "loadUrl",
          url,
          success: exit._tag === "Success",
          ...(exit._tag === "Success" ? {} : { error: String(exit.cause) }),
        });
        const opened = await Effect.runPromiseExit(browser.open(url, "smoke-thread", "smoke-bot"));
        outcomes.push({
          via: "open",
          url,
          success: opened._tag === "Success" && opened.value.url.includes("/redirect-end"),
          ...(opened._tag === "Success" ? { finalUrl: opened.value.url } : { error: String(opened.cause) }),
        });
        if (opened._tag === "Success") await runCauseEffect(browser.close(opened.value.id));
      }
    }
    await waitFor(
      async () =>
        browser
          .listTabs()
          .find((candidate) => candidate.id === tab.id)
          ?.url.includes("/redirect-end") === true,
      "redirected tab URL",
    );
  } finally {
    await runCauseEffect(browser.close(tab.id));
  }
  await mkdir(".openbot-build", { recursive: true });
  await writeFile(
    ".openbot-build/browser-redirect-navigation-report.json",
    JSON.stringify({ processAlive: true, attempts: outcomes.length, outcomes }, null, 2),
  );
  const failed = outcomes.filter((outcome) => !outcome.success);
  if (failed.length > 0) throw new Error(`${failed.length} redirecting navigations failed: ${failed[0]?.error}`);
  process.stdout.write(`BrowserHost: ${outcomes.length} redirecting navigations kept the process alive.\n`);
}

const STALLED_OPEN_LIMIT_SECONDS = 45;

async function runStalledOpenScenario(browser: BrowserHost, origin: string): Promise<void> {
  const url = `${origin}/stalled-load`;
  const started = Date.now();
  const result = await callBrowserTool(browser, "open", { url });
  const seconds = Math.round((Date.now() - started) / 1000);
  const tabs = browser.listTabs().filter((tab) => tab.url.startsWith(url));
  for (const tab of tabs) await runCauseEffect(browser.close(tab.id));
  for (const response of stalledResponses) response.destroy();
  const outcome = {
    url,
    success: result.success,
    seconds,
    tabsAfter: tabs.length,
    text: toolError(result).slice(0, 300),
  };
  await mkdir(".openbot-build", { recursive: true });
  await writeFile(".openbot-build/browser-stalled-open-report.json", JSON.stringify(outcome, null, 2));
  if (!outcome.success || !outcome.text.includes("Stalled page") || outcome.tabsAfter !== 1)
    throw new Error(`A page with a stalled image did not open with its snapshot: ${JSON.stringify(outcome)}`);
  if (seconds > STALLED_OPEN_LIMIT_SECONDS)
    throw new Error(`An open of a stalled page did not end in time: ${JSON.stringify(outcome)}`);
  process.stdout.write(`BrowserHost: open of a page that never finishes loading ended after ${seconds} s.\n`);
}

async function runBackgroundScenario(browser: BrowserHost, origin: string): Promise<void> {
  const tab = await runCauseEffect(browser.open(origin, "smoke-thread", "smoke-bot"));
  const other = await runCauseEffect(browser.open(`${origin}/child`, "other-thread", "other-agent"));
  const failures: string[] = [];
  try {
    try {
      const first = await runCauseEffect(browser.snapshot(tab.id));
      const input = first.elements.find((element) => element.name === "Task");
      if (!input) throw new Error("Background page did not expose Task.");
      const typed = await runCauseEffect(
        browser.act(tab.id, first.revision, { type: "type", ref: input.ref, text: "background" }),
      );
      if (!typed.text.includes("typed:background|input:true")) {
        const pages = await Promise.all(
          webContents
            .getAllWebContents()
            .filter((contents) => !contents.isDestroyed() && contents.getURL() === `${origin}/`)
            .map((contents) =>
              contents.executeJavaScript(
                "JSON.stringify({ keys: window.smokeKeys ?? '', value: document.querySelector('input')?.value, active: document.activeElement?.ariaLabel ?? document.activeElement?.localName, focus: document.hasFocus(), visibility: document.visibilityState, size: [innerWidth, innerHeight] })",
                true,
              ),
            ),
        );
        throw new Error(`Background input was not native: ${typed.text} ${pages.join(" ")}`);
      }
    } catch (error) {
      failures.push(`input: ${String(error)}`);
    }
    if (failures.length) throw new Error(`Background browser failed: ${failures.join("; ")}`);
  } finally {
    await runCauseEffect(browser.close(tab.id));
    await runCauseEffect(browser.close(other.id));
  }
}

async function runWaitDeadlines(browser: BrowserHost, tabId: string, v2Contents: WebContents): Promise<void> {
  await runCauseEffect(browser.snapshot(tabId));
  await v2Contents.executeJavaScript(
    "(() => { const container = Object.assign(document.createElement('div'), { innerHTML: Array.from({ length: 200 }, (_, index) => '<button aria-label=\"Bulk ' + index + '\">Bulk ' + index + '</button>').join('') }); container.dataset.bulkTargets = ''; document.body.appendChild(container); return true; })()",
    true,
  );
  const semanticWaitStarted = Date.now();
  const boundedSemanticWait = await callBrowserTool(browser, "wait_for", {
    tabId: tabId,
    target: { kind: "role", role: "button", name: "Missing bulk target", exact: true },
    timeoutMs: 5,
  });
  if (
    boundedSemanticWait.success ||
    !toolError(boundedSemanticWait).includes("timed out") ||
    Date.now() - semanticWaitStarted > 1_000
  ) {
    throw new Error("V2 semantic wait did not enforce its collection deadline.");
  }
  const boundedWaitSnapshot = await callBrowserTool(browser, "wait_for", {
    tabId: tabId,
    url: "/v2",
    timeoutMs: 5,
  });
  if (boundedWaitSnapshot.success || !toolError(boundedWaitSnapshot).includes("timed out")) {
    throw new Error("V2 wait snapshot did not share the condition deadline.");
  }
  await v2Contents.executeJavaScript("document.querySelector('[data-bulk-targets]').remove(); true", true);
  await runCauseEffect(browser.snapshot(tabId));
  const boundedActionPoint = await v2Contents.executeJavaScript(
    `(() => {
      const bounds = document.querySelector('[aria-label="SPA"]').getBoundingClientRect();
      return { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 };
    })()`,
    true,
  );
  if (!isDynamicRecord(boundedActionPoint) || !isNumber(boundedActionPoint.x) || !isNumber(boundedActionPoint.y)) {
    throw new Error("V2 bounded action point fixture was not available.");
  }
  await v2Contents.executeJavaScript(
    "globalThis.__openbotNoise = setInterval(() => document.querySelector('output').toggleAttribute('data-noise'), 10); true",
    true,
  );
  const actionTimeoutStarted = Date.now();
  const boundedAction = await callBrowserTool(browser, "click", {
    tabId: tabId,
    snapshot: true,
    target: { kind: "point", x: boundedActionPoint.x, y: boundedActionPoint.y },
    timeoutMs: 250,
  });
  const boundedActionPayload = toolTextPayload(boundedAction);
  if (
    !boundedAction.success ||
    !Array.isArray(boundedActionPayload?.actions) ||
    !boundedActionPayload.actions.some(
      (entry) => isDynamicRecord(entry) && String(entry.detail).includes("Action completed"),
    ) ||
    Date.now() - actionTimeoutStarted > 1_000
  ) {
    throw new Error("V2 dispatched action did not report success when settling exceeded its deadline.");
  }
  const quietWait = await callBrowserTool(browser, "wait_for", {
    tabId: tabId,
    state: "dom-quiet",
    timeoutMs: 200,
  });
  if (quietWait.success || !toolError(quietWait).includes("timed out")) {
    throw new Error("V2 DOM-quiet wait suppressed its timeout.");
  }
  await v2Contents.executeJavaScript(
    "clearInterval(globalThis.__openbotNoise); delete globalThis.__openbotNoise; true",
    true,
  );
  const address = server.address();
  if (!address || isString(address)) throw new Error("Local server address was not available.");
  const frozenClickOrigin = `http://frozen-click.localhost:${address.port}`;
  const frozenClickTab = await runCauseEffect(
    browser.open(`${frozenClickOrigin}/spinning-frame`, "smoke-thread", "smoke-bot"),
  );
  const frozenClickContents = webContents
    .getAllWebContents()
    .find((contents) => !contents.isDestroyed() && contents.getURL().startsWith(frozenClickOrigin));
  if (!frozenClickContents) throw new Error("Frozen click fixture web contents were not available.");
  let frozenClicks = 0;
  frozenClickContents.on("console-message", (details: ElectronEvent<WebContentsConsoleMessageEventParams>) => {
    if (details.message === "frozen click ran") frozenClicks += 1;
  });
  await frozenClickContents.executeJavaScript(
    "document.querySelector('button').onclick = () => { console.info('frozen click ran'); while (true) {} }; true",
    true,
  );
  const frozenClick = await callBrowserTool(browser, "click", {
    tabId: frozenClickTab.id,
    target: { kind: "role", role: "button", name: "Blocked frame button", exact: true },
    timeoutMs: 1_000,
  });
  await waitFor(async () => frozenClicks > 0, "the frozen click to reach the page");
  if (
    frozenClick.success ||
    !toolError(frozenClick).includes("timed out after its input reached the page") ||
    frozenClicks !== 1
  ) {
    throw new Error(`V2 click timeout did not report input that reached the page: ${JSON.stringify(frozenClick)}`);
  }
  const frozenClickClosed = await Promise.race([
    runCauseEffect(browser.close(frozenClickTab.id)).then(() => true),
    new Promise<boolean>((resolve) => setTimeout(() => resolve(false), 5_000)),
  ]);
  if (!frozenClickClosed) throw new Error("V2 frozen click timeout left the tab queue blocked.");
}

async function runLiveViewScenario(browser: BrowserHost, tabId: string, contents: WebContents): Promise<void> {
  await contents.executeJavaScript(
    `(() => {
    document.getElementById('live-view-probe')?.remove();
    const probe = document.createElement('div');
    probe.id = 'live-view-probe';
    probe.style.cssText = 'position:fixed;left:10px;top:10px;width:120px;height:120px;background:#c33;z-index:2147483647';
    const button = document.createElement('button');
    button.id = 'live-view-button';
    button.textContent = 'Live view target';
    button.style.cssText = 'position:fixed;left:10px;top:150px;width:200px;height:60px;z-index:2147483647';
    button.addEventListener('click', event => { if (event.isTrusted) button.dataset.pressed = 'true'; });
    document.body.append(probe, button);
    const paint = () => {
      probe.style.opacity = String(0.4 + (Date.now() % 1000) / 2000);
      window.__liveViewProbe = requestAnimationFrame(paint);
    };
    paint();
  })()`,
    true,
  );
  const frames: Array<{ sequence: number; at: number }> = [];
  let frameWaiter: { count: number; resolve: () => void } | null = null;
  let captured = 0;
  const countFrame = (_event: unknown, method: string) => {
    if (method === "Page.screencastFrame") captured += 1;
  };
  contents.debugger.on("message", countFrame);
  const stopView = await runCauseEffect(
    browser.startView(tabId, (frame) => {
      if (frame.image[0] !== 0xff || frame.image[1] !== 0xd8) throw new Error("A live view frame has no JPEG header.");
      frames.push({ sequence: frame.sequence, at: Date.now() });
      if (frameWaiter && frames.length >= frameWaiter.count) frameWaiter.resolve();
    }),
  );
  try {
    const enough = 15;
    const deadline = Date.now() + 20_000;
    while (frames.length < enough && Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    if (frames.length < enough) {
      throw new Error(`The live view stopped after ${frames.length} frames instead of continuing past ${enough}.`);
    }
    const first = frames[0];
    const last = frames.at(-1);
    if (!first || !last) throw new Error("The live view sent no frames.");
    const elapsedSeconds = (last.at - first.at) / 1000;
    const rate = elapsedSeconds > 0 ? (frames.length - 1) / elapsedSeconds : Number.POSITIVE_INFINITY;
    if (rate > 45) throw new Error(`The live view sent ${rate.toFixed(1)} frames a second, above the paced rate.`);
    const sequences = frames.map((frame) => frame.sequence);
    if (sequences.some((value, index) => index > 0 && value <= (sequences[index - 1] ?? Number.NEGATIVE_INFINITY))) {
      throw new Error("Live view frames did not arrive in order.");
    }

    const centre = "document.getElementById('live-view-button').getBoundingClientRect()";
    const x = await contents.executeJavaScript(`(r => r.left + r.width / 2)(${centre})`, true);
    const y = await contents.executeJavaScript(`(r => r.top + r.height / 2)(${centre})`, true);
    if (!isNumber(x) || !isNumber(y)) throw new Error("The live view target did not report a position.");
    for (const action of ["move", "down", "up"] as const) {
      await runCauseEffect(
        browser.dispatchViewInput(tabId, {
          type: "pointer",
          action,
          x,
          y,
          button: "left",
          clickCount: action === "move" ? 0 : 1,
          deltaX: 0,
          deltaY: 0,
          modifiers: 0,
        }),
      );
    }
    const pressedDeadline = Date.now() + 5_000;
    let pressed = false;
    while (!pressed && Date.now() < pressedDeadline) {
      pressed = await contents.executeJavaScript(
        "document.getElementById('live-view-button').dataset.pressed === 'true'",
        true,
      );
      if (!pressed) await new Promise((resolve) => setTimeout(resolve, 100));
    }
    if (!pressed) throw new Error("A live view click did not reach the page.");
    await runLiveViewClipboard(browser, tabId, contents);
    await runLiveViewDigitTyping(browser, tabId, contents);

    await contents.executeJavaScript(
      `(() => {
      const button = document.createElement('button');
      button.textContent = 'Live view attach';
      button.style.cssText = 'position:fixed;left:250px;top:150px;width:200px;height:60px;z-index:2147483647';
      button.addEventListener('click', () => {
        const input = document.createElement('input');
        input.type = 'file';
        input.click();
      });
      document.body.append(button);
    })()`,
      true,
    );
    const uploadRoot = await mkdtemp(join(tmpdir(), "openbot-live-view-upload-"));
    try {
      const uploadPath = join(uploadRoot, "live-view-upload.txt");
      await writeFile(uploadPath, "live view upload");
      const uploaded = await callBrowserTool(browser, "upload_files", {
        tabId,
        target: { kind: "role", role: "button", name: "Live view attach", exact: true },
        paths: [uploadPath],
      });
      if (!uploaded.success) throw new Error(`A file chooser upload failed in live view: ${toolError(uploaded)}`);
    } finally {
      await rm(uploadRoot, { recursive: true, force: true });
    }
    const moreFrames = new Promise<void>((resolve) => {
      frameWaiter = { count: frames.length + 5, resolve };
    });
    let stalled: ReturnType<typeof setTimeout> | undefined;
    try {
      await Promise.race([
        moreFrames,
        new Promise<never>((_resolve, reject) => {
          stalled = setTimeout(() => reject(new Error("The live view stopped after a file chooser upload.")), 5_000);
        }),
      ]);
    } finally {
      clearTimeout(stalled);
      frameWaiter = null;
    }
  } finally {
    contents.debugger.off("message", countFrame);
    await Effect.runPromise(stopView());
  }
  const afterStop = frames.length;
  await new Promise((resolve) => setTimeout(resolve, 500));
  if (frames.length !== afterStop) {
    throw new Error(`The live view sent ${frames.length - afterStop} frames after it was stopped.`);
  }
  await contents.executeJavaScript(
    `(() => {
    cancelAnimationFrame(window.__liveViewProbe);
    document.getElementById('live-view-probe')?.remove();
    document.getElementById('live-view-button')?.remove();
  })()`,
    true,
  );
  await mkdir(".openbot-build", { recursive: true });
  await writeFile(
    ".openbot-build/browser-live-view-frames.json",
    `${JSON.stringify({ captured, delivered: afterStop }, null, 2)}\n`,
  );
  await runLiveViewPageCopy(browser, tabId, contents);
}

async function runLiveViewPageCopy(browser: BrowserHost, tabId: string, contents: WebContents): Promise<void> {
  const copies: string[] = [];
  const stopView = await runCauseEffect(
    browser.startView(tabId, () => {}, undefined, { onPageCopy: (text) => copies.push(text) }),
  );
  try {
    const loaded = new Promise<void>((resolve) => contents.once("did-finish-load", () => resolve()));
    contents.reload();
    await loaded;
    const armedDeadline = Date.now() + 5_000;
    let armed = false;
    while (!armed && Date.now() < armedDeadline) {
      armed = await contents.executeJavaScript("window[Symbol.for('openbot.pageCopy')]?.waits?.length > 0", false);
      if (!armed) await new Promise((resolve) => setTimeout(resolve, 50));
    }
    const idleDeadline = Date.now() + 12_000;
    let idle = false;
    while (!idle && Date.now() < idleDeadline) {
      idle = !(await contents.executeJavaScript("navigator.userActivation.isActive", false));
      if (!idle) await new Promise((resolve) => setTimeout(resolve, 200));
    }
    if (!idle) throw new Error("The page kept a user action, so a write with none cannot be checked.");
    await contents
      .executeJavaScript("navigator.clipboard.writeText('written without a click').catch(() => {})", false)
      .catch(() => undefined);
    await contents.executeJavaScript(
      `(() => {
      const make = (id, left, copy, top = 150) => {
        const button = document.createElement('button');
        button.id = id;
        button.textContent = id;
        button.style.cssText = 'position:fixed;width:200px;height:60px;z-index:2147483647;left:' + left + 'px;top:' + top + 'px';
        button.addEventListener('click', copy);
        document.body.append(button);
      };
      make('page-copy-api', 10, () => navigator.clipboard.writeText('copied by the page button'));
      make('page-copy-command', 250, () => {
        const once = (event) => { event.clipboardData.setData('text/plain', 'copied by the page command'); event.preventDefault(); };
        document.addEventListener('copy', once, { once: true });
        document.execCommand('copy');
      });
      const library = (text, setData) => () => {
        const mark = document.createElement('span');
        mark.textContent = text;
        document.body.append(mark);
        const range = document.createRange();
        range.selectNodeContents(mark);
        getSelection().removeAllRanges();
        getSelection().addRange(range);
        mark.addEventListener('copy', (event) => {
          event.stopPropagation();
          if (setData) { event.preventDefault(); event.clipboardData.clearData(); event.clipboardData.setData('text/plain', text); }
        });
        document.execCommand('copy');
        getSelection().removeAllRanges();
        mark.remove();
      };
      make('page-copy-library', 10, library('copied by a library selection', false), 230);
      make('page-copy-library-data', 250, library('copied by a library format', true), 230);
    })()`,
      true,
    );
    const click = async (id: string, expected: string) => {
      const box = `document.getElementById('${id}').getBoundingClientRect()`;
      const x = await contents.executeJavaScript(`(r => r.left + r.width / 2)(${box})`, true);
      const y = await contents.executeJavaScript(`(r => r.top + r.height / 2)(${box})`, true);
      if (!isNumber(x) || !isNumber(y)) throw new Error("A page copy button did not report a position.");
      for (const action of ["move", "down", "up"] as const) {
        await runCauseEffect(
          browser.dispatchViewInput(tabId, {
            type: "pointer",
            action,
            x,
            y,
            button: "left",
            clickCount: action === "move" ? 0 : 1,
            deltaX: 0,
            deltaY: 0,
            modifiers: 0,
          }),
        );
      }
      const deadline = Date.now() + 5_000;
      while (!copies.includes(expected) && Date.now() < deadline)
        await new Promise((resolve) => setTimeout(resolve, 50));
    };
    await click("page-copy-api", "copied by the page button");
    await click("page-copy-command", "copied by the page command");
    await click("page-copy-library", "copied by a library selection");
    await click("page-copy-library-data", "copied by a library format");
    const report = { armed, copies };
    const reportDirectory = join(process.cwd(), ".openbot-build");
    await mkdir(reportDirectory, { recursive: true });
    await writeFile(join(reportDirectory, "browser-live-view-page-copy.json"), `${JSON.stringify(report, null, 2)}\n`);
    if (!armed) throw new Error("The live view did not arm the page that loaded for page copies.");
    if (copies.includes("written without a click"))
      throw new Error("A page copy with no user action reached the member.");
    for (const expected of [
      "copied by the page button",
      "copied by the page command",
      "copied by a library selection",
      "copied by a library format",
    ]) {
      if (!copies.includes(expected))
        throw new Error(`A page copy did not reach the member: ${JSON.stringify(copies)}`);
    }
  } finally {
    await Effect.runPromise(stopView());
  }
}

async function runLiveViewDigitTyping(browser: BrowserHost, tabId: string, contents: WebContents): Promise<void> {
  const code = "482913";
  for (const filter of ["keydown-keycode", "keypress-key"]) {
    await contents.executeJavaScript(
      `(() => {
      document.getElementById('live-view-digits')?.remove();
      const field = document.createElement('input');
      field.id = 'live-view-digits';
      field.inputMode = 'numeric';
      field.style.cssText = 'position:fixed;left:10px;top:230px;width:300px;height:60px;z-index:2147483647';
      if ('${filter}' === 'keydown-keycode') {
        field.addEventListener('keydown', event => { if (event.keyCode < 48 || event.keyCode > 57) event.preventDefault(); });
      } else {
        field.addEventListener('keypress', event => { if (!/^[0-9]$/.test(event.key)) event.preventDefault(); });
      }
      document.body.append(field);
      field.focus();
    })()`,
      true,
    );
    for (const digit of code) {
      for (const action of ["down", "char", "up"] as const) {
        await runCauseEffect(
          browser.dispatchViewInput(tabId, {
            type: "key",
            action,
            key: digit,
            code: `Digit${digit}`,
            text: action === "char" ? digit : "",
            modifiers: 0,
          }),
        );
      }
    }
    const typed = await contents.executeJavaScript("document.getElementById('live-view-digits').value", true);
    if (typed !== code) {
      throw new Error(`Live view digits in a field with a ${filter} digit filter left ${JSON.stringify(typed)}.`);
    }
  }
  await contents.executeJavaScript("document.getElementById('live-view-digits').remove()", true);
}

async function runLiveViewClipboard(browser: BrowserHost, tabId: string, contents: WebContents): Promise<void> {
  const pasted = "pasted by the member\nsecond line";
  const field = (id: string, type: string) =>
    contents.executeJavaScript(
      `(() => {
      document.getElementById('${id}')?.remove();
      const field = document.createElement('${type === "textarea" ? "textarea" : "input"}');
      field.id = '${id}';
      ${type === "password" ? "field.type = 'password'; field.value = 'host secret';" : ""}
      field.style.cssText = 'position:fixed;left:10px;top:230px;width:300px;height:60px;z-index:2147483647';
      document.body.append(field);
      field.focus();
      field.select();
    })()`,
      true,
    );
  const value = (id: string) => contents.executeJavaScript(`document.getElementById('${id}').value`, true);

  await field("live-view-text", "textarea");
  for (const modifiers of [2, 4]) {
    for (const action of ["down", "up"] as const) {
      await runCauseEffect(
        browser.dispatchViewInput(tabId, { type: "key", action, key: "v", code: "KeyV", text: "", modifiers }),
      );
    }
  }
  const afterPasteKeys = await value("live-view-text");
  if (afterPasteKeys !== "") throw new Error("A live view Ctrl+V or Cmd+V pasted the host clipboard.");
  await contents.executeJavaScript(
    `document.getElementById('live-view-text').addEventListener('paste', event => {
      window.__liveViewPasteEvent = event.clipboardData.getData('text/plain');
    }, { once: true })`,
    true,
  );
  await runCauseEffect(browser.dispatchViewInput(tabId, { type: "paste", text: pasted }));
  const pasteEvent = await contents.executeJavaScript("window.__liveViewPasteEvent", true);
  if (pasteEvent !== pasted) throw new Error("A live view paste fired no paste event with the text.");
  const afterPaste = await value("live-view-text");
  if (afterPaste !== pasted) throw new Error(`A live view paste left ${JSON.stringify(afterPaste)} in the field.`);
  await contents.executeJavaScript(
    "(field => field.setSelectionRange(field.value.length, field.value.length))(document.getElementById('live-view-text'))",
    true,
  );
  for (const action of ["down", "up"] as const) {
    await runCauseEffect(
      browser.dispatchViewInput(tabId, { type: "key", action, key: "a", code: "KeyA", text: "", modifiers: 4 }),
    );
  }
  const copied = await runCauseEffect(browser.copyViewSelection(tabId, 100_000));
  if (copied !== pasted) throw new Error(`A live view copy after select-all returned ${JSON.stringify(copied)}.`);
  const tooLarge = await runCauseEffect(browser.copyViewSelection(tabId, pasted.length - 1));
  if (tooLarge !== null) throw new Error("A live view copy sent a selection longer than its limit.");
  await runCauseEffect(browser.dispatchViewInput(tabId, { type: "cut", text: "other text" }));
  const afterStaleCut = await value("live-view-text");
  if (afterStaleCut !== pasted) throw new Error("A live view cut deleted a selection that had changed.");
  await runCauseEffect(browser.dispatchViewInput(tabId, { type: "cut", text: pasted }));
  const afterCut = await value("live-view-text");
  if (afterCut !== "") throw new Error("A live view cut did not delete the selected text.");

  await contents.executeJavaScript(
    `new Promise(resolve => {
      document.getElementById('live-view-frame')?.remove();
      const frame = document.createElement('iframe');
      frame.id = 'live-view-frame';
      frame.style.cssText = 'position:fixed;left:10px;top:300px;width:300px;height:80px;z-index:2147483647';
      frame.srcdoc = '<textarea></textarea>';
      frame.onload = () => {
        const inner = frame.contentDocument.querySelector('textarea');
        inner.addEventListener('paste', event => { window.__liveViewFramePaste = event.clipboardData.getData('text/plain'); });
        inner.focus();
        resolve();
      };
      document.body.append(frame);
    })`,
    true,
  );
  await runCauseEffect(browser.dispatchViewInput(tabId, { type: "paste", text: "in a frame" }));
  const framePasteEvent = await contents.executeJavaScript("window.__liveViewFramePaste", true);
  await contents.executeJavaScript(
    "document.getElementById('live-view-frame').contentDocument.querySelector('textarea').select()",
    true,
  );
  const fromFrame = await runCauseEffect(browser.copyViewSelection(tabId, 100_000));
  if (framePasteEvent !== "in a frame" || fromFrame !== "in a frame") {
    throw new Error("A live view paste or copy missed a field in a frame of the same origin.");
  }

  await contents.executeJavaScript(
    `new Promise(resolve => {
      document.getElementById('live-view-frame')?.remove();
      const frame = document.createElement('iframe');
      frame.id = 'live-view-frame';
      frame.style.cssText = 'position:fixed;left:10px;top:300px;width:300px;height:80px;border:0;z-index:2147483647';
      frame.src = 'http://localhost:' + location.port + '/clipboard-frame';
      frame.onload = () => resolve();
      document.body.append(frame);
    })`,
    true,
  );
  const crossOriginFrame = contents.mainFrame.framesInSubtree.find((frame) => frame.url.endsWith("/clipboard-frame"));
  if (!crossOriginFrame) throw new Error("The cross-origin clipboard frame did not load.");
  const focusDeadline = Date.now() + 10_000;
  while (!(await crossOriginFrame.executeJavaScript("document.activeElement?.tagName === 'TEXTAREA'"))) {
    if (Date.now() > focusDeadline) {
      throw new Error("A live view click did not focus the field in a cross-origin frame.");
    }
    for (const action of ["move", "down", "up"] as const) {
      await runCauseEffect(
        browser.dispatchViewInput(tabId, {
          type: "pointer",
          action,
          x: 160,
          y: 340,
          button: "left",
          clickCount: action === "move" ? 0 : 1,
          deltaX: 0,
          deltaY: 0,
          modifiers: 0,
        }),
      );
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  await runCauseEffect(browser.dispatchViewInput(tabId, { type: "paste", text: "across origins" }));
  const crossOriginPasteEvent = await crossOriginFrame.executeJavaScript("window.__pasteEvent");
  const crossOriginValue = await crossOriginFrame.executeJavaScript("document.querySelector('textarea').value");
  await crossOriginFrame.executeJavaScript("document.querySelector('textarea').select()");
  const fromCrossOriginFrame = await runCauseEffect(browser.copyViewSelection(tabId, 100_000));
  await runCauseEffect(browser.dispatchViewInput(tabId, { type: "cut", text: "across origins" }));
  const afterCrossOriginCut = await crossOriginFrame.executeJavaScript("document.querySelector('textarea').value");
  if (
    crossOriginPasteEvent !== "across origins" ||
    crossOriginValue !== "across origins" ||
    fromCrossOriginFrame !== "across origins" ||
    afterCrossOriginCut !== ""
  ) {
    throw new Error(
      `A live view paste, copy or cut missed a field in a cross-origin frame: ${JSON.stringify({ crossOriginPasteEvent, crossOriginValue, fromCrossOriginFrame, afterCrossOriginCut })}`,
    );
  }

  await field("live-view-password", "password");
  const fromPassword = await runCauseEffect(browser.copyViewSelection(tabId, 100_000));
  if (fromPassword !== "") throw new Error("A live view copy read a password field.");
  const hostClipboardHasMemberText = (await clipboard.readText()).includes(pasted);
  if (hostClipboardHasMemberText) throw new Error("A live view copy or paste wrote the host clipboard.");

  const reportDirectory = join(process.cwd(), ".openbot-build");
  await mkdir(reportDirectory, { recursive: true });
  await writeFile(
    join(reportDirectory, "browser-live-view-clipboard.json"),
    `${JSON.stringify(
      {
        afterPasteKeys,
        pasteEvent,
        afterPaste,
        copied,
        tooLarge,
        afterStaleCut,
        afterCut,
        framePasteEvent,
        fromFrame,
        crossOriginPasteEvent,
        crossOriginValue,
        fromCrossOriginFrame,
        afterCrossOriginCut,
        fromPassword,
        hostClipboardHasMemberText,
      },
      null,
      2,
    )}\n`,
  );
  await contents.executeJavaScript(
    `for (const id of ['live-view-text', 'live-view-password', 'live-view-frame']) document.getElementById(id)?.remove();`,
    true,
  );
}

async function waitForMouseInput(browser: BrowserHost, tabId: string, contents: WebContents): Promise<void> {
  await contents.executeJavaScript(
    `(() => {
    const probe = document.createElement('button');
    probe.id = 'smoke-input-probe';
    probe.textContent = 'Input probe';
    probe.style.cssText = 'position:fixed;left:8px;top:8px;z-index:2147483647';
    probe.addEventListener('click', event => {
      if (event.isTrusted) probe.dataset.clicked = 'true';
    });
    document.body.prepend(probe);
  })()`,
    true,
  );
  const deadline = Date.now() + 60_000;
  let landed = false;
  while (!landed && Date.now() < deadline) {
    await callBrowserTool(browser, "click", {
      tabId,
      target: { kind: "role", role: "button", name: "Input probe", exact: true },
    });
    landed =
      (await contents.executeJavaScript(
        "document.getElementById('smoke-input-probe').dataset.clicked === 'true'",
        true,
      )) === true;
  }
  await contents.executeJavaScript("document.getElementById('smoke-input-probe').remove()", true);
  if (!landed) throw new Error("The view never delivered a native mouse event to the page.");
}

async function waitForKeyInput(browser: BrowserHost, tabId: string, contents: WebContents): Promise<void> {
  await contents.executeJavaScript(
    `(() => {
    const probe = document.createElement('input');
    probe.id = 'smoke-key-probe';
    probe.setAttribute('aria-label', 'Key probe');
    probe.addEventListener('keydown', event => {
      if (event.key === 'Enter' && event.isTrusted) probe.dataset.entered = 'true';
      event.preventDefault();
    });
    document.body.prepend(probe);
  })()`,
    true,
  );
  const deadline = Date.now() + 60_000;
  let landed = false;
  while (!landed && Date.now() < deadline) {
    await callBrowserTool(browser, "type", {
      tabId,
      target: { kind: "role", role: "textbox", name: "Key probe", exact: true },
      text: "x",
      mode: "replace",
      submit: true,
    });
    landed =
      (await contents.executeJavaScript(
        "document.getElementById('smoke-key-probe').dataset.entered === 'true'",
        true,
      )) === true;
  }
  await contents.executeJavaScript("document.getElementById('smoke-key-probe').remove()", true);
  if (!landed) throw new Error("The view never delivered a native key event to the page.");
}

async function runDoubleClickScenario(browser: BrowserHost, origin: string): Promise<void> {
  const doubleUrl = `${origin}/blocking-frame?double-click`;
  const doubleTab = await runCauseEffect(browser.open(doubleUrl, "smoke-thread", "smoke-bot"));
  try {
    const doubleContents = webContents
      .getAllWebContents()
      .find((contents) => !contents.isDestroyed() && contents.getURL() === doubleUrl);
    if (!doubleContents) throw new Error("Double-click fixture web contents were not available.");
    await doubleContents.executeJavaScript(
      `(() => {
    const button = document.createElement('button');
    button.textContent = 'Double-click item';
    button.addEventListener('click', event => {
      if (event.detail === 1 && event.isTrusted) button.dataset.selected = 'true';
    });
    button.addEventListener('dblclick', event => {
      if (button.dataset.selected === 'true' && event.isTrusted) button.dataset.activated = 'true';
    });
    button.id = 'double-click-item';
    document.body.prepend(button);
  })()`,
      true,
    );
    await waitForPresentedFrame(doubleContents);
    const doubleClicked = await callBrowserTool(browser, "click", {
      tabId: doubleTab.id,
      target: { kind: "role", role: "button", name: "Double-click item", exact: true },
      clickCount: 2,
    });
    const activated = await doubleContents.executeJavaScript(
      "document.getElementById('double-click-item').dataset.activated === 'true'",
      true,
    );
    if (!doubleClicked.success || !activated) throw new Error("V2 double-click did not select before activation.");
    await doubleContents.executeJavaScript("document.getElementById('double-click-item').remove()", true);
  } finally {
    await runCauseEffect(browser.close(doubleTab.id));
  }
}

async function runDragAction(browser: BrowserHost, tabId: string, v2Contents: WebContents): Promise<void> {
  const dragged = await callBrowserTool(browser, "drag", {
    tabId: tabId,
    source: { kind: "role", role: "button", name: "Drag source", exact: true },
    target: { kind: "role", role: "button", name: "Drop target", exact: true },
    timeoutMs: 30_000,
  });
  if (!dragged.success) throw new Error(`V2 drag failed: ${toolError(dragged)}`);
  const dragValue = await v2Contents.executeJavaScript("document.querySelector('output').textContent", true);
  if (dragValue !== "drag:true") {
    const dragDiagnostics = await v2Contents.executeJavaScript(
      `(() => ({
        output: document.querySelector('output').textContent,
        source: document.querySelector('[aria-label="Drag source"]').getBoundingClientRect().toJSON(),
        target: document.querySelector('[aria-label="Drop target"]').getBoundingClientRect().toJSON(),
        scrollY,
        viewport: { width: innerWidth, height: innerHeight },
      }))()`,
      true,
    );
    throw new Error(`V2 drag did not produce a trusted drop event: ${JSON.stringify(dragDiagnostics)}`);
  }
}

function imageSize(result: DynamicToolResult): { width: number; height: number } | null {
  const image = result.contentItems.find((item) => item.type === "inputImage");
  if (!result.success || !image || image.type !== "inputImage") return null;
  const png = Buffer.from(image.imageUrl.replace(/^data:image\/png;base64,/u, ""), "base64");
  return { width: png.readUInt32BE(16), height: png.readUInt32BE(20) };
}

async function runControlActions(browser: BrowserHost, tabId: string, v2Contents: WebContents): Promise<void> {
  const selected = await callBrowserTool(browser, "select_option", {
    tabId: tabId,
    target: { kind: "role", role: "combobox", name: "Mode", exact: true },
    values: ["b"],
  });
  if (!selected.success) throw new Error(`V2 select failed: ${toolError(selected)}`);
  const selectionValue = await v2Contents.executeJavaScript(
    `(() => { const select = document.querySelector('[aria-label="Mode"]'); return { value: select.value, inputTrusted: select.dataset.inputTrusted, changeTrusted: select.dataset.changeTrusted }; })()`,
    true,
  );
  if (
    !isDynamicRecord(selectionValue) ||
    selectionValue.value !== "b" ||
    selectionValue.inputTrusted !== "true" ||
    selectionValue.changeTrusted !== "true"
  ) {
    throw new Error("V2 select did not use trusted native input.");
  }
  const sorted = await callBrowserTool(browser, "select_option", {
    tabId: tabId,
    target: { kind: "role", role: "combobox", name: "Sort", exact: true },
    values: ["Price (high to low)"],
  });
  const sortValue = await v2Contents.executeJavaScript(
    `({ value: document.querySelector('[aria-label="Sort"]').value, changes: window.sortChanges })`,
    true,
  );
  if (
    !sorted.success ||
    !isDynamicRecord(sortValue) ||
    sortValue.value !== "Price (high to low)" ||
    JSON.stringify(sortValue.changes) !== JSON.stringify(["2:true", "3:true"])
  ) {
    throw new Error(
      `V2 select did not follow a select that the page replaced: ${toolError(sorted)} ${JSON.stringify(sortValue)}`,
    );
  }
  const sortRef = (await runCauseEffect(browser.snapshot(tabId))).elements.find(
    (element) => element.name === "Sort",
  )?.ref;
  if (!sortRef) throw new Error("V2 snapshot did not expose the Sort select.");
  const pageShot = await callBrowserTool(browser, "screenshot", { tabId });
  const elementShot = await callBrowserTool(browser, "screenshot", { tabId, ref: sortRef });
  const pageSize = imageSize(pageShot);
  const elementSize = imageSize(elementShot);
  if (
    !pageSize ||
    !elementSize ||
    elementSize.width >= pageSize.width / 2 ||
    elementSize.height >= pageSize.height / 2
  ) {
    throw new Error(
      `V2 element screenshot was not clipped: ${toolError(elementShot)} ${JSON.stringify({ pageSize, elementSize })}`,
    );
  }
  const clearedSelection = await callBrowserTool(browser, "select_option", {
    tabId: tabId,
    target: { kind: "role", role: "combobox", name: "Mode", exact: true },
    values: [""],
  });
  const clearedValue = await v2Contents.executeJavaScript(`document.querySelector('[aria-label="Mode"]').value`, true);
  if (!clearedSelection.success || clearedValue !== "") {
    throw new Error(`V2 select could not clear through an empty option: ${toolError(clearedSelection)}`);
  }
  const reselected = await callBrowserTool(browser, "select_option", {
    tabId: tabId,
    target: { kind: "role", role: "combobox", name: "Mode", exact: true },
    values: ["b"],
  });
  if (!reselected.success) throw new Error(`V2 select could not restore a value: ${toolError(reselected)}`);
  const partialSelection = await callBrowserTool(browser, "select_option", {
    tabId: tabId,
    target: { kind: "role", role: "combobox", name: "Mode", exact: true },
    values: ["b", "missing"],
  });
  if (partialSelection.success || !toolError(partialSelection).includes("single-select")) {
    throw new Error("V2 single-select accepted multiple requested values.");
  }
  const missingSelection = await callBrowserTool(browser, "select_option", {
    tabId: tabId,
    target: { kind: "role", role: "combobox", name: "Mode", exact: true },
    values: ["missing"],
  });
  if (missingSelection.success || !toolError(missingSelection).includes("do not exist")) {
    throw new Error("V2 select silently accepted a missing requested value.");
  }
  const checked = await callBrowserTool(browser, "set_checked", {
    tabId: tabId,
    target: { kind: "role", role: "checkbox", name: "Agree", exact: true },
    checked: true,
  });
  if (!checked.success) throw new Error(`V2 checkbox failed: ${toolError(checked)}`);
  const clearedRadio = await callBrowserTool(browser, "set_checked", {
    tabId: tabId,
    target: { kind: "role", role: "radio", name: "Primary choice", exact: true },
    checked: false,
  });
  if (clearedRadio.success || !toolError(clearedRadio).includes("cannot be cleared directly")) {
    throw new Error("V2 selected radio clearing did not return a truthful error.");
  }
  const nonCheckable = await callBrowserTool(browser, "set_checked", {
    tabId: tabId,
    target: { kind: "role", role: "spinbutton", name: "Quantity", exact: true },
    checked: false,
  });
  if (nonCheckable.success || !toolError(nonCheckable).includes("not checkable")) {
    throw new Error("V2 set_checked accepted a non-checkable input.");
  }
  const contentEditable = await callBrowserTool(browser, "type", {
    tabId: tabId,
    target: { kind: "role", role: "textbox", name: "Notes", exact: true },
    text: "editable text",
    mode: "replace",
  });
  if (!contentEditable.success) throw new Error(`V2 contenteditable typing failed: ${toolError(contentEditable)}`);
  const appendedContentEditable = await callBrowserTool(browser, "type", {
    tabId: tabId,
    target: { kind: "role", role: "textbox", name: "Notes", exact: true },
    text: " appended",
    mode: "append",
  });
  if (!appendedContentEditable.success) {
    throw new Error(`V2 contenteditable append failed: ${toolError(appendedContentEditable)}`);
  }
  const editableValue = await v2Contents.executeJavaScript(
    "document.querySelector('[contenteditable]').textContent",
    true,
  );
  if (editableValue !== "editable text appended") {
    throw new Error("V2 contenteditable target did not receive text.");
  }
  const pseudoLabel = await callBrowserTool(browser, "click", {
    tabId: tabId,
    target: { kind: "role", role: "radio", name: "Pay by card", exact: true },
  });
  if (!pseudoLabel.success) throw new Error(`V2 click through a label ::after failed: ${toolError(pseudoLabel)}`);
  const pseudoChecked = await v2Contents.executeJavaScript(
    `document.querySelector('[aria-label="Pay by card"]').checked`,
    true,
  );
  if (pseudoChecked !== true) throw new Error("V2 click through a label ::after did not select the radio.");
  const pseudoBlocked = await callBrowserTool(browser, "click", {
    tabId: tabId,
    target: { kind: "role", role: "radio", name: "Pay by transfer", exact: true },
  });
  if (pseudoBlocked.success || !toolError(pseudoBlocked).includes("covered by")) {
    throw new Error("V2 hit testing ignored a ::after layer that is not a label.");
  }
}

async function runKeyboardScenario(browser: BrowserHost, origin: string, temporaryRoot: string): Promise<void> {
  const { tab: keysTab, contents: keysContents } = await openTabWithContents(
    browser,
    `${origin}/keys`,
    "smoke-thread",
    "smoke-bot",
  );
  const retainedDocumentChanges: Array<{ tabId: string; documentIds: ReadonlySet<string> }> = [];
  const unsubscribe = browser.onDocumentChanged((tabId, documentIds) => {
    retainedDocumentChanges.push({ tabId, documentIds });
  });
  try {
    const typedIntoForm = await callBrowserTool(browser, "type", {
      tabId: keysTab.id,
      target: { kind: "css", selector: 'input[aria-label="Query"]' },
      text: "open",
      mode: "replace",
    });
    if (!typedIntoForm.success) throw new Error(`V2 form field typing failed: ${toolError(typedIntoForm)}`);
    const spacePressed = await callBrowserTool(browser, "press", {
      tabId: keysTab.id,
      target: { kind: "css", selector: 'input[aria-label="Query"]' },
      key: "Space",
    });
    const queryAfterSpace = await keysContents.executeJavaScript(
      `document.querySelector('input[aria-label="Query"]').value`,
      true,
    );
    if (!spacePressed.success || queryAfterSpace !== "open ") {
      throw new Error(`V2 press did not insert a space: ${toolError(spacePressed)} (${queryAfterSpace})`);
    }
    const nativeSubmit = await callBrowserTool(browser, "type", {
      tabId: keysTab.id,
      target: { kind: "css", selector: 'input[aria-label="Query"]' },
      text: "sesame",
      mode: "append",
      submit: true,
    });
    const nativeSubmitOutput = await keysContents.executeJavaScript(
      "document.querySelector('output').textContent",
      true,
    );
    if (!nativeSubmit.success || nativeSubmitOutput !== "form-submit:true") {
      throw new Error(
        `V2 submit did not reach native form submission: ${toolError(nativeSubmit)} (${nativeSubmitOutput})`,
      );
    }
    const typedIntoBody = await callBrowserTool(browser, "type", {
      tabId: keysTab.id,
      target: { kind: "css", selector: 'textarea[aria-label="Body"]' },
      text: "line",
      mode: "replace",
    });
    if (!typedIntoBody.success) throw new Error(`V2 textarea typing failed: ${toolError(typedIntoBody)}`);
    const shiftEnterPressed = await callBrowserTool(browser, "press", {
      tabId: keysTab.id,
      target: { kind: "css", selector: 'textarea[aria-label="Body"]' },
      key: "Shift+Enter",
    });
    const bodyAfterShiftEnter = await keysContents.executeJavaScript(
      `document.querySelector('textarea[aria-label="Body"]').value`,
      true,
    );
    if (!shiftEnterPressed.success || bodyAfterShiftEnter !== "line\n") {
      throw new Error(
        `V2 Shift+Enter inserted no newline: ${toolError(shiftEnterPressed)} (${JSON.stringify(bodyAfterShiftEnter)})`,
      );
    }
    const shiftEnterKeypress = await keysContents.executeJavaScript(
      "document.querySelector('#keypress-log').textContent",
      true,
    );
    if (shiftEnterKeypress !== "keypress:Enter:true") {
      throw new Error(`V2 Shift+Enter reached the page unshifted: ${shiftEnterKeypress}`);
    }
    const nestedUploadPath = join(temporaryRoot, "nested-frame-upload.txt");
    await writeFile(nestedUploadPath, "nested frame upload fixture");
    let shadowFrameDocumentId = "";
    const shadowFrameUpload = await callBrowserTool(
      browser,
      "upload_files",
      {
        tabId: keysTab.id,
        target: { kind: "role", role: "button", name: "Shadow frame files", exact: true },
        paths: [nestedUploadPath],
      },
      { onUploadAssigned: (_inputId, documentId) => (shadowFrameDocumentId = documentId) },
    );
    if (!shadowFrameUpload.success || !shadowFrameDocumentId) {
      throw new Error(`V2 shadow-root iframe upload failed: ${toolError(shadowFrameUpload)}`);
    }
    const changesBeforeTriggerNavigation = retainedDocumentChanges.length;
    await keysContents.executeJavaScript(
      `(() => {
      document.querySelector('iframe[title="Trigger frame"]').src = '/frame-files?file_label=Reloaded+files';
      return true;
    })()`,
      true,
    );
    await waitFor(
      async () =>
        retainedDocumentChanges.slice(changesBeforeTriggerNavigation).some((change) => change.tabId === keysTab.id),
      "the trigger navigation document change",
    );
    const retainedShadowFrame = retainedDocumentChanges
      .slice(changesBeforeTriggerNavigation)
      .some((change) => change.tabId === keysTab.id && change.documentIds.has(shadowFrameDocumentId));
    if (!retainedShadowFrame) {
      throw new Error("V2 document enumeration lost an upload document inside a shadow-root iframe.");
    }
  } finally {
    unsubscribe();
    await runCauseEffect(browser.close(keysTab.id));
  }
}

async function expectSnapshot(browser: BrowserHost, tabId: string): Promise<DynamicRecord> {
  const result = await callBrowserTool(browser, "snapshot", { tabId });
  const payload = toolTextPayload(result);
  if (!result.success || !payload) throw new Error(`Snapshot failed: ${toolError(result)}`);
  return payload;
}

function snapshotFocus(snapshot: DynamicRecord): { tag: string; name: string; editable: boolean } | null {
  const focus = snapshot.focus;
  if (!isDynamicRecord(focus)) return null;
  return {
    tag: isString(focus.tag) ? focus.tag : "",
    name: isString(focus.name) ? focus.name : "",
    editable: focus.editable === true,
  };
}

async function runCanvasGridScenario(browser: BrowserHost, origin: string): Promise<void> {
  const { tab: gridTab, contents: gridContents } = await openTabWithContents(
    browser,
    `${origin}/grid`,
    "smoke-thread",
    "smoke-bot",
  );
  const cellState = () => gridContents.executeJavaScript("document.querySelector('#grid-state').textContent", true);
  try {
    const selected = await callBrowserTool(browser, "click", {
      tabId: gridTab.id,
      target: { kind: "point", x: 50, y: 20 },
    });
    if (!selected.success) throw new Error(`Canvas cell selection failed: ${toolError(selected)}`);
    const filledRow = await callBrowserTool(browser, "type", {
      tabId: gridTab.id,
      text: "12\tDone\n",
    });
    if (!filledRow.success) throw new Error(`Canvas grid typing failed: ${toolError(filledRow)}`);
    const afterRow = await cellState();
    if (afterRow !== '{"A1":"12","B1":"Done"}') {
      throw new Error(`Canvas grid did not take the row: ${afterRow}`);
    }
    const committed = await callBrowserTool(browser, "type", {
      tabId: gridTab.id,
      text: "next",
      submit: true,
    });
    if (!committed.success) throw new Error(`Canvas grid submit failed: ${toolError(committed)}`);
    const afterSubmit = await cellState();
    if (afterSubmit !== '{"A1":"12","B1":"Done","A2":"next"}') {
      throw new Error(`Canvas grid did not commit the submitted cell: ${afterSubmit}`);
    }
    const canvasFocus = snapshotFocus(await expectSnapshot(browser, gridTab.id));
    if (canvasFocus?.tag !== "body" || canvasFocus.editable !== false) {
      throw new Error(`Canvas grid snapshot misreported the focus: ${JSON.stringify(canvasFocus)}`);
    }
    const focusedField = await callBrowserTool(browser, "type", {
      tabId: gridTab.id,
      target: { kind: "role", role: "textbox", name: "Grid filter", exact: true },
      text: "filter",
    });
    if (!focusedField.success) throw new Error(`Grid field typing failed: ${toolError(focusedField)}`);
    const fieldFocus = snapshotFocus(await expectSnapshot(browser, gridTab.id));
    if (fieldFocus?.tag !== "input" || fieldFocus.name !== "Grid filter" || fieldFocus.editable !== true) {
      throw new Error(`Grid field snapshot misreported the focus: ${JSON.stringify(fieldFocus)}`);
    }

    const modeWithoutTarget = await callBrowserTool(browser, "type", {
      tabId: gridTab.id,
      text: "ignored",
      mode: "replace",
    });
    if (modeWithoutTarget.success || !toolError(modeWithoutTarget).includes("type mode requires a target")) {
      throw new Error(`Canvas grid accepted a mode without a target: ${toolError(modeWithoutTarget)}`);
    }
  } finally {
    await runCauseEffect(browser.close(gridTab.id));
  }
}

async function runStagedUploadScenario(
  browser: BrowserHost,
  tabId: string,
  contents: WebContents,
  uploadPath: string,
  missingPath: string,
): Promise<void> {
  const uploads = new BrowserUploads({
    browser,
    attachments: {
      openSources: (_agentId, paths) =>
        attachmentCall(() =>
          Promise.all(paths.map(async (path) => ({ path, handle: await open(path, constants.O_RDONLY) }))),
        ),
    },
    isStopping: () => false,
    hasTakeover: () => false,
  });
  const upload = (target: unknown, paths: string[]) => {
    browserToolCall += 1;
    return runCauseEffect(
      uploads.uploadFiles("smoke-bot", {
        threadId: "smoke-thread",
        turnId: `browser-v2-${browserToolCall}`,
        callId: `browser-v2-call-${browserToolCall}`,
        ownerAgentId: "smoke-bot",
        namespace: "openbot_browser",
        tool: "upload_files",
        arguments: { tabId, target, paths },
      }),
    );
  };
  try {
    const ambiguous = await upload({ kind: "css", selector: "input[type='file']" }, [uploadPath]);
    if (ambiguous.success || !toolError(ambiguous).includes("CSS selector is ambiguous")) {
      throw new Error(`V2 staged upload did not return the ambiguous selector: ${toolError(ambiguous)}`);
    }
    const missing = await upload({ kind: "css", selector: 'input[aria-label="Files"]' }, [missingPath]);
    if (missing.success) throw new Error("V2 staged upload reported success for a missing file.");
    const staged = await upload({ kind: "css", selector: 'input[aria-label="Files"]' }, [uploadPath]);
    if (!staged.success) throw new Error(`V2 staged upload failed: ${toolError(staged)}`);
    const settled = new Date(Date.now() - 60_000);
    await utimes(uploadPath, settled, settled);
    for (const attempt of ["first", "retry"]) {
      await contents.executeJavaScript("document.querySelector('output').textContent = 'retry pending'", true);
      const repeated = await upload({ kind: "css", selector: 'input[aria-label="Files"]' }, [uploadPath]);
      if (!repeated.success) throw new Error(`V2 repeated staged upload failed: ${toolError(repeated)}`);
      const repeatedOutput = await contents.executeJavaScript("document.querySelector('output').textContent", true);
      if (repeatedOutput !== basename(uploadPath)) {
        throw new Error(`V2 ${attempt} upload of an unchanged file did not reach the page: ${String(repeatedOutput)}`);
      }
    }
    await contents.executeJavaScript("document.querySelector('output').textContent = 'staged chooser pending'", true);
    const stagedChooser = await upload({ kind: "role", role: "button", name: "Attach files", exact: true }, [
      uploadPath,
    ]);
    if (!stagedChooser.success) throw new Error(`V2 staged file chooser upload failed: ${toolError(stagedChooser)}`);
    const stagedOutput = await contents.executeJavaScript("document.querySelector('output').textContent", true);
    if (stagedOutput !== `chooser:${basename(uploadPath)}`) {
      throw new Error(`V2 staged file chooser upload did not reach the page: ${String(stagedOutput)}`);
    }
  } finally {
    await runCauseEffect(uploads.dispose());
  }
}

async function runEvaluationScenario(browser: BrowserHost, tabId: string, v2Contents: WebContents): Promise<void> {
  const evaluated = await callBrowserTool(browser, "evaluate", {
    tabId: tabId,
    expression:
      "new Promise(resolve => setTimeout(() => { document.body.dataset.evaluated = 'true'; resolve({ title: document.title, async: true, sandboxed: typeof process === 'undefined' && typeof require === 'undefined' }); }, 25))",
  });
  const evaluatedValue = toolTextPayload(evaluated);
  if (!evaluated.success || evaluatedValue?.async !== true || evaluatedValue.sandboxed !== true) {
    throw new Error(`V2 page evaluation did not return its sandboxed async value: ${toolError(evaluated)}`);
  }
  const evaluatedMutation = await v2Contents.executeJavaScript("document.body.dataset.evaluated", true);
  if (evaluatedMutation !== "true") throw new Error("V2 page evaluation did not run in the main-frame page context.");
  const thrownEvaluation = await callBrowserTool(browser, "evaluate", {
    tabId: tabId,
    expression: "(() => { throw new Error('evaluation-smoke-error'); })()",
  });
  if (thrownEvaluation.success || !toolError(thrownEvaluation).includes("evaluation-smoke-error")) {
    throw new Error("V2 page evaluation did not return a page exception.");
  }
  const evaluationSnapshot = await runCauseEffect(browser.snapshot(tabId));
  if (!evaluationSnapshot.actions.some((action) => action.action === "evaluate" && action.outcome === "error")) {
    throw new Error("V2 page evaluation was not recorded in browser action history.");
  }
  const leakyEvaluation = await callBrowserTool(browser, "evaluate", {
    tabId: tabId,
    expression: "(() => { throw new Error('page said password=hunter2'); })()",
  });
  if (leakyEvaluation.success || toolError(leakyEvaluation).includes("hunter2")) {
    throw new Error(`V2 page exception carried a page secret to the provider: ${toolError(leakyEvaluation)}`);
  }
  if (!toolError(leakyEvaluation).includes("[redacted]")) {
    throw new Error(`V2 page exception was not redacted: ${toolError(leakyEvaluation)}`);
  }
  const unserializableEvaluation = await callBrowserTool(browser, "evaluate", {
    tabId: tabId,
    expression: "undefined",
  });
  if (unserializableEvaluation.success || !toolError(unserializableEvaluation).includes("not JSON-serializable")) {
    throw new Error("V2 page evaluation accepted an unserializable result.");
  }
  const oversizedEvaluation = await callBrowserTool(browser, "evaluate", {
    tabId: tabId,
    expression: "'x'.repeat(70_000)",
  });
  if (oversizedEvaluation.success || !toolError(oversizedEvaluation).includes("exceeds 64 KB")) {
    throw new Error("V2 page evaluation accepted an oversized result.");
  }
  const neverSettlingEvaluation = await callBrowserTool(browser, "evaluate", {
    tabId: tabId,
    expression: "new Promise(() => {})",
    timeoutMs: 300,
  });
  if (neverSettlingEvaluation.success || !toolError(neverSettlingEvaluation).includes("timed out")) {
    throw new Error("V2 page evaluation did not bound a promise the page never settles.");
  }
  const evaluationAfterFailure = await callBrowserTool(browser, "evaluate", {
    tabId: tabId,
    expression: "({ queueRecovered: true })",
  });
  if (!evaluationAfterFailure.success || toolTextPayload(evaluationAfterFailure)?.queueRecovered !== true) {
    throw new Error(`V2 page evaluation left the action queue unusable: ${toolError(evaluationAfterFailure)}`);
  }
  await runWedgedFrameEvaluation(browser, new URL(v2Contents.getURL()).origin);
}

async function runWedgedFrameEvaluation(browser: BrowserHost, origin: string): Promise<void> {
  const { port } = new URL(origin);
  const { tab, contents } = await openTabWithContents(browser, `${origin}/blocking-frame`, "smoke-thread", "smoke-bot");
  try {
    const frameStatus = async (status: string) =>
      (await contents.executeJavaScript("document.querySelector('output').textContent", true)) === status;
    await contents.executeJavaScript(
      `(() => {
        const frame = document.createElement('iframe');
        frame.src = 'http://evaluate-spin.localhost:${port}/spinning-frame';
        document.body.appendChild(frame);
        return true;
      })()`,
      true,
    );
    await waitFor(() => frameStatus("frame ready"), "the evaluation frame to report ready");
    await contents.executeJavaScript(
      "document.querySelector('iframe').contentWindow.postMessage('spin', '*'); true",
      true,
    );
    await waitFor(() => frameStatus("frame spinning"), "the evaluation frame to start spinning");
    const evaluated = await callBrowserTool(browser, "evaluate", {
      tabId: tab.id,
      expression: "1 + 1",
      timeoutMs: 5_000,
    });
    if (!evaluated.success || toolError(evaluated) !== "2") {
      throw new Error(`V2 page evaluation waited on a frame that does not answer: ${toolError(evaluated)}`);
    }
  } finally {
    await runCauseEffect(browser.close(tab.id));
  }
}

async function runToolBoundaryScenario(browser: BrowserHost, origin: string): Promise<void> {
  const tab = await runCauseEffect(browser.open(`${origin}/cookie`, "smoke-thread", "smoke-bot"));
  const otherAgentTab = await runCauseEffect(browser.open(`${origin}/cookie`, "smoke-thread", "other-bot"));
  try {
    const invalidToolArguments = [
      ["click", { tabId: tab.id, target: { kind: "point", x: 10, y: 10 }, clickCount: 1.5 }],
      ["click", { tabId: tab.id, target: { kind: "point", x: 10, y: 10 }, modifiers: ["Bogus"] }],
      ["scroll", { tabId: tab.id, deltaY: 100_001 }],
      ["evaluate", { tabId: tab.id, expression: "1", returnByValue: false }],
      ["set_environment", { tabId: tab.id, width: 390.5 }],
    ] as const;
    for (const [tool, argumentsValue] of invalidToolArguments) {
      const invalidResult = await callBrowserTool(browser, tool, argumentsValue);
      if (invalidResult.success || !toolError(invalidResult).includes("Invalid browser tool arguments")) {
        throw new Error(`Dynamic browser tool accepted invalid ${tool} arguments: ${toolError(invalidResult)}`);
      }
    }
    process.stdout.write("BrowserHost: runtime tool argument schemas passed.\n");
    const scopedTabsResult = await runCauseEffect(
      browser.handleDynamicTool({
        threadId: "smoke-thread",
        turnId: "browser-smoke-scope-turn",
        callId: "browser-smoke-scope-call",
        ownerAgentId: "smoke-bot",
        namespace: "openbot_browser",
        tool: "list_tabs",
        arguments: {},
      }),
    );
    const scopedTabsContent = scopedTabsResult.contentItems[0];
    const scopedTabsPayload = scopedTabsContent?.type === "inputText" ? JSON.parse(scopedTabsContent.text) : undefined;
    if (
      !scopedTabsResult.success ||
      !isDynamicRecord(scopedTabsPayload) ||
      !Array.isArray(scopedTabsPayload.tabs) ||
      scopedTabsPayload.tabs.some((candidate) => isDynamicRecord(candidate) && candidate.id === otherAgentTab.id)
    ) {
      throw new Error("Dynamic browser tools exposed another agent's tab.");
    }
    const crossAgentSnapshot = await runCauseEffect(
      browser.handleDynamicTool({
        threadId: "smoke-thread",
        turnId: "browser-smoke-scope-turn",
        callId: "browser-smoke-cross-agent-call",
        ownerAgentId: "smoke-bot",
        namespace: "openbot_browser",
        tool: "snapshot",
        arguments: { tabId: otherAgentTab.id },
      }),
    );
    if (crossAgentSnapshot.success) throw new Error("Dynamic browser tools accessed another agent's tab.");
    const crossAgentClose = await runCauseEffect(
      browser.handleDynamicTool({
        threadId: "smoke-thread",
        turnId: "browser-smoke-cross-agent-close-turn",
        callId: "browser-smoke-cross-agent-close-call",
        ownerAgentId: "smoke-bot",
        namespace: "openbot_browser",
        tool: "close_tab",
        arguments: { tabId: otherAgentTab.id },
      }),
    );
    if (crossAgentClose.success || !browser.listTabs().some((candidate) => candidate.id === otherAgentTab.id)) {
      throw new Error("Dynamic browser tools closed another agent's tab.");
    }
    const closableToolTab = await runCauseEffect(browser.open(`${origin}/cookie`, "smoke-thread", "smoke-bot"));
    const firstClose = runCauseEffect(
      browser.handleDynamicTool({
        threadId: "smoke-thread",
        turnId: "browser-smoke-close-turn-1",
        callId: "browser-smoke-close-call-1",
        ownerAgentId: "smoke-bot",
        namespace: "openbot_browser",
        tool: "close_tab",
        arguments: { tabId: closableToolTab.id },
      }),
    );
    const repeatedClose = runCauseEffect(
      browser.handleDynamicTool({
        threadId: "smoke-thread",
        turnId: "browser-smoke-close-turn-2",
        callId: "browser-smoke-close-call-2",
        ownerAgentId: "smoke-bot",
        namespace: "openbot_browser",
        tool: "close_tab",
        arguments: { tabId: closableToolTab.id },
      }),
    );
    const closeResults = await Promise.all([firstClose, repeatedClose]);
    if (closeResults.some((result) => !result.success)) {
      throw new Error("Repeated agent tab close was not idempotent.");
    }
    process.stdout.write("BrowserHost: agent tab isolation passed.\n");
  } finally {
    await runCauseEffect(browser.close(tab.id));
    await runCauseEffect(browser.close(otherAgentTab.id));
  }
}

async function runPersistencePhase(root: string, origin: string, phase: string): Promise<void> {
  if (!new Set(["write", "read", "clear", "verify-cleared", "read-clear"]).has(phase)) {
    throw new Error(`Unknown persistence phase: ${phase}`);
  }
  await app.whenReady();
  const window = new BrowserWindow({ show: false });
  const browser = new BrowserHost(window, join(root, "downloads"), join(root, "browser-tabs.json"));
  await runCauseEffect(browser.setVisible({ visible: true, bounds: { x: 0, y: 0, width: 800, height: 600 } }));
  try {
    if (phase === "read-clear") {
      await checkOnePersistencePage(browser, origin, "read", true);
      await checkOnePersistencePage(browser, origin, "clear", false);
      await runCauseEffect(browser.flushPersistentStorage());
    } else {
      await checkOnePersistencePage(browser, origin, phase, phase === "write" || phase === "read");
      await runCauseEffect(browser.flushPersistentStorage());
    }
  } finally {
    try {
      await runCauseEffect(browser.destroy());
    } finally {
      window.destroy();
    }
  }
  process.stdout.write(`BrowserHost: persistence ${phase} phase passed.\n`);
}

async function checkOnePersistencePage(
  browser: BrowserHost,
  origin: string,
  phase: string,
  expectedStored: boolean,
): Promise<void> {
  const tab = await runCauseEffect(
    browser.open(`${origin}/persistence?phase=${encodeURIComponent(phase)}`, "persistence-thread"),
  );
  try {
    const snapshot = await waitForPersistenceSnapshot(browser, tab.id);
    const cookie = getString(snapshot, "cookie") ?? "";
    const localStorageValue = getString(snapshot, "localStorage");
    const indexedDbValue = getString(snapshot, "indexedDb");
    const requireCrossProcessCookie = phase !== "read" || process.platform !== "darwin";
    if (
      (expectedStored &&
        (localStorageValue !== "kept" ||
          indexedDbValue !== "kept" ||
          (requireCrossProcessCookie && !cookie.includes("openbot_persistence=kept")))) ||
      (!expectedStored &&
        (cookie.includes("openbot_persistence=kept") || localStorageValue !== null || indexedDbValue !== null))
    ) {
      throw new Error(`Browser persistence phase ${phase} returned invalid state: ${JSON.stringify(snapshot)}`);
    }
    if (expectedStored && !requireCrossProcessCookie && !cookie.includes("openbot_persistence=kept")) {
      process.stdout.write("BrowserHost: signed macOS app must verify encrypted cookie persistence.\n");
    }
  } finally {
    await runCauseEffect(browser.close(tab.id));
  }
}

async function waitForPersistenceSnapshot(browser: BrowserHost, tabId: string): Promise<PersistenceSnapshot> {
  let latest = "";
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const snapshot = await runCauseEffect(browser.snapshot(tabId));
    latest = snapshot.text;
    try {
      const parsed = JSON.parse(snapshot.text);
      if (isDynamicRecord(parsed) && parsed.ready === true) {
        return {
          ready: true,
          cookie: getString(parsed, "cookie") ?? "",
          localStorage: getString(parsed, "localStorage"),
          indexedDb: getString(parsed, "indexedDb"),
        };
      }
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error(`Persistence page did not become ready: ${latest}`);
}

function argumentValue(prefix: string): string | null {
  return process.argv.find((argument) => argument.startsWith(prefix))?.slice(prefix.length) || null;
}

async function runAgentTabBackgroundScenario(browser: BrowserHost, origin: string): Promise<void> {
  const shownBounds = { x: 0, y: 0, width: 800, height: 600 };
  const existing = new Set(browser.listTabs().map((tab) => tab.id));
  const newTab = async (open: () => Promise<unknown>) => {
    const before = new Set(browser.listTabs().map((tab) => tab.id));
    await open();
    return waitForValue(() => browser.listTabs().find((tab) => !before.has(tab.id)));
  };
  const agentOpen = (path: string) =>
    newTab(async () => {
      const result = await callBrowserTool(browser, "open", { url: `${origin}${path}` });
      if (!result.success) throw new Error(`The agent could not open ${path}: ${toolError(result)}`);
    });
  const click = async (tabId: string, name: string) => {
    const result = await callBrowserTool(browser, "click", {
      tabId,
      target: { kind: "role", role: "button", name, exact: true },
    });
    if (!result.success) throw new Error(`The click on ${name} failed: ${toolError(result)}`);
  };
  const cases: string[] = [];
  try {
    await runCauseEffect(browser.setVisible({ visible: true, bounds: shownBounds }));
    const watched = await runCauseEffect(browser.open(`${origin}/popup-parent`, "smoke-thread", "smoke-bot"));
    if (browser.activeTabId !== watched.id) throw new Error("A tab that a person opened was not shown.");
    cases.push("person-open-shows-tab");

    const agentTab = await agentOpen("/v2?agent-background");
    if (browser.activeTabId !== watched.id) throw new Error("A new agent tab took the page that a person watches.");
    const snapshot = await callBrowserTool(browser, "snapshot", { tabId: agentTab.id, image: "never" });
    if (!snapshot.success) throw new Error(`The agent could not read its background tab: ${toolError(snapshot)}`);
    cases.push("agent-open-stays-in-background-while-watched");

    const agentParent = await agentOpen("/popup-parent?agent-background");
    await click(agentParent.id, "Sign in with account");
    await waitForValue(() => browser.listTabs().find((tab) => tab.openerTabId === agentParent.id));
    if (browser.activeTabId !== watched.id)
      throw new Error("A pop-up from a background agent tab took the page that a person watches.");
    cases.push("background-popup-stays-in-background-while-watched");

    await click(watched.id, "Sign in with account");
    const shownPopup = await waitForValue(() => browser.listTabs().find((tab) => tab.openerTabId === watched.id));
    await waitFor(async () => browser.activeTabId === shownPopup.id, "a pop-up from the watched tab to show");
    cases.push("popup-from-watched-tab-shows");

    await runCauseEffect(browser.setVisible({ visible: false }));
    const unwatchedTab = await agentOpen("/v2?agent-unwatched");
    if (browser.activeTabId !== unwatchedTab.id)
      throw new Error("A new agent tab was not selected while no person watched a page.");
    cases.push("agent-open-selects-tab-while-unwatched");

    const stopView = await runCauseEffect(browser.startView(unwatchedTab.id, () => undefined));
    try {
      await agentOpen("/v2?agent-live-view");
      if (browser.activeTabId !== unwatchedTab.id)
        throw new Error("A new agent tab took the page of a running live view.");
      cases.push("agent-open-stays-in-background-during-live-view");
    } finally {
      await runCauseEffect(stopView());
    }
  } finally {
    for (const tab of browser.listTabs()) {
      if (!existing.has(tab.id)) await runCauseEffect(browser.close(tab.id)).catch(() => undefined);
    }
    await runCauseEffect(browser.setVisible({ visible: true, bounds: shownBounds }));
    await mkdir(".openbot-build", { recursive: true });
    await writeFile(".openbot-build/browser-agent-tab-background-report.json", JSON.stringify({ cases }, null, 2));
  }
  process.stdout.write(`BrowserHost: ${cases.length} agent tab background cases passed.\n`);
}

async function runPopupScenario(browser: BrowserHost, origin: string): Promise<void> {
  const { tab: parent, contents } = await openTabWithContents(
    browser,
    `${origin}/popup-parent`,
    "smoke-thread",
    "smoke-bot",
  );
  const click = async (tabId: string, role: string, name: string) => {
    const result = await callBrowserTool(browser, "click", {
      tabId,
      target: { kind: "role", role, name, exact: true },
    });
    if (!result.success) throw new Error(`Popup click failed: ${toolError(result)}`);
  };
  try {
    for (const button of ["Sign in with account", "Blank popup", "Cross-origin sign-in", "Iframe sign-in"]) {
      await click(parent.id, "button", button);
      const popup = await waitForValue(() => browser.listTabs().find((tab) => tab.openerTabId === parent.id));
      const listed = await callBrowserTool(browser, "list_tabs", {});
      if (!JSON.stringify(toolTextPayload(listed)).includes(popup.id)) throw new Error("Agent cannot discover popup.");
      const snapshot = await callBrowserTool(browser, "snapshot", { tabId: popup.id, image: "never" });
      if (!snapshot.success || !JSON.stringify(toolTextPayload(snapshot)).includes("Use test account"))
        throw new Error("Agent cannot read popup.");
      const popupContents = webContents
        .getAllWebContents()
        .find((item) => item.getURL().endsWith("/popup-login") && !item.isLoading());
      if (!popupContents) throw new Error("Popup contents missing.");
      const shared = await popupContents.executeJavaScript(
        "(location.hostname === 'localhost' || document.cookie.includes('popup_session=shared')) && !!opener && typeof window.openbot === 'undefined' && typeof require === 'undefined'",
      );
      if (!shared) throw new Error("Popup lost session, opener, or isolation.");
      if (button !== "Cross-origin sign-in" && button !== "Iframe sign-in")
        await contents.executeJavaScript("window.open('/popup-login', 'auth'); void 0", true);
      if (popupContents.session !== contents.session) throw new Error("Popup session changed.");
      if (BrowserWindow.fromWebContents(popupContents) !== BrowserWindow.fromWebContents(contents))
        throw new Error("Unmanaged popup window.");
      await runCauseEffect(browser.setVisible({ visible: false }));
      await runCauseEffect(browser.setVisible({ visible: true, bounds: { x: 0, y: 0, width: 800, height: 600 } }));
      if (browser.listTabs().filter((tab) => tab.openerTabId === parent.id).length !== 1)
        throw new Error("Duplicate named popup.");
      if (button !== "Iframe sign-in") await runCauseEffect(browser.reload(parent.id));
      if (!browser.listTabs().some((tab) => tab.id === popup.id)) throw new Error("Parent reload closed popup.");
      await contents.executeJavaScript(
        "window.callbackExpired = false; window.callbackViewport = { width: innerWidth, height: innerHeight, scale: devicePixelRatio }; void 0",
      );
      await runCauseEffect(browser.capturePreview(parent.id));
      await click(popup.id, "button", "Use test account");
      await waitFor(
        async () => !browser.listTabs().some((tab) => tab.id === popup.id),
        `${button}: OAuth popup closure`,
      );
      await waitFor(
        async () => (await contents.executeJavaScript("document.querySelector('#result').textContent")) === "Signed in",
        "OAuth callback",
      );
      await waitFor(async () => browser.activeTabId === parent.id, `${button}: popup return to opener`);
    }
    const blocked = await callBrowserTool(browser, "click", {
      tabId: parent.id,
      target: { kind: "role", role: "button", name: "Blocked frame sign-in", exact: true },
    });
    if (blocked.success || !toolError(blocked).includes("covered"))
      throw new Error("A real covering layer did not block the iframe click.");
    await click(parent.id, "link", "Independent tab");
    const independent = await waitForValue(() =>
      browser.listTabs().find((tab) => tab.id !== parent.id && tab.url === `${origin}/popup-login`),
    );
    await waitFor(
      async () => browser.listTabs().some((tab) => tab.id === independent.id && !tab.loading),
      "independent popup navigation",
    );
    if (independent.openerTabId) throw new Error("noopener link gained an opener.");
    await runCauseEffect(browser.activate(parent.id));
    await click(parent.id, "button", "Post sign-in");
    const post = await waitForValue(() => browser.listTabs().find((tab) => tab.url === `${origin}/popup-post`));
    const result = await callBrowserTool(browser, "snapshot", { tabId: post.id, image: "never" });
    if (!JSON.stringify(toolTextPayload(result)).includes("Post received"))
      throw new Error("Popup form POST was lost.");
    await runCauseEffect(browser.close(parent.id));
    if (!browser.listTabs().some((tab) => tab.id === independent.id))
      throw new Error("Closing opener closed independent tab.");
    await runCauseEffect(browser.close(independent.id));
    await runCauseEffect(browser.close(post.id));
  } finally {
    await runCauseEffect(browser.close(parent.id));
  }
}

async function runCookieBannerScenario(browser: BrowserHost, origin: string): Promise<void> {
  const agent = await openTabWithContents(browser, `${origin}/cookie-banner`, "smoke-thread", "smoke-bot");
  const shadow = await openTabWithContents(browser, `${origin}/cookie-banner?shadow`, "smoke-thread", "smoke-bot");
  const acceptOnly = await openTabWithContents(
    browser,
    `${origin}/cookie-banner?accept-only`,
    "smoke-thread",
    "smoke-bot",
  );
  const takeover = await openTabWithContents(browser, `${origin}/cookie-banner?manual`, "smoke-thread", "smoke-bot");
  const existingIds = new Set(webContents.getAllWebContents().map((contents) => contents.id));
  const personTab = await trackStep("open the person's cookie banner tab", () =>
    runCauseEffect(browser.open(`${origin}/cookie-banner`)),
  );
  const person = webContents
    .getAllWebContents()
    .find((candidate) => !existingIds.has(candidate.id) && !candidate.isDestroyed());
  if (!person) throw new Error("Browser contents were not created for the person's tab.");
  try {
    const output = (contents: WebContents) =>
      contents.executeJavaScript("document.querySelector('output')?.textContent ?? ''", true);
    const consentScript = (contents: WebContents) =>
      contents.executeJavaScriptInIsolatedWorld(CONSENT_WORLD, [{ code: "globalThis.__openbotConsent ?? null" }]);
    await waitFor(async () => (await output(agent.contents)) === "rejected", "the agent tab to refuse cookies");
    await waitFor(async () => (await output(shadow.contents)) === "rejected", "the shadow banner to be refused");
    await waitFor(async () => (await consentScript(acceptOnly.contents)) !== null, "the script in the accept-only tab");
    const acceptOnlyOutput = await trackStep("read the accept-only output", () => output(acceptOnly.contents));
    await waitFor(async () => (await consentScript(takeover.contents)) === true, "the script in the takeover tab");
    await trackStep("begin the takeover", () => runCauseEffect(browser.beginTakeover(takeover.tab.id)));
    await waitFor(
      async () => (await consentScript(takeover.contents)) === "stopped",
      "the takeover to stop the script",
    );
    browser.endTakeover(takeover.tab.id);
    await waitFor(async () => !person.isLoading() && person.getURL().endsWith("/cookie-banner"), "the person's tab");
    const personScript = await trackStep("read the person's consent script", () => consentScript(person));
    const personOutput = await trackStep("read the person's output", () => output(person));
    const report = {
      status:
        acceptOnlyOutput === "banner" && personScript === null && personOutput === "banner" ? "passed" : "issues_found",
      agentTab: "rejected",
      shadowTab: "rejected",
      acceptOnlyTab: acceptOnlyOutput,
      takeoverTab: "stopped",
      personTab: { output: personOutput, consentScript: personScript },
    };
    await mkdir(".openbot-build", { recursive: true });
    await writeFile(".openbot-build/browser-cookie-banner.json", JSON.stringify(report, null, 2));
    if (report.status !== "passed") throw new Error(`A cookie banner was changed: ${JSON.stringify(report)}`);
  } finally {
    await trackStep("close the agent cookie banner tab", () => runCauseEffect(browser.close(agent.tab.id)));
    await trackStep("close the shadow cookie banner tab", () => runCauseEffect(browser.close(shadow.tab.id)));
    await trackStep("close the accept-only cookie banner tab", () => runCauseEffect(browser.close(acceptOnly.tab.id)));
    await trackStep("close the takeover cookie banner tab", () => runCauseEffect(browser.close(takeover.tab.id)));
    await trackStep("close the person's cookie banner tab", () => runCauseEffect(browser.close(personTab.id)));
  }
}

async function openTabWithContents(
  browser: BrowserHost,
  url: string,
  ownerThreadId: string,
  ownerAgentId?: string,
): Promise<{ tab: Effect.Success<ReturnType<BrowserHost["open"]>>; contents: WebContents }> {
  const existingIds = new Set(webContents.getAllWebContents().map((contents) => contents.id));
  const tab = await trackStep(`open ${url}`, () => runCauseEffect(browser.open(url, ownerThreadId, ownerAgentId)));
  const contents = webContents
    .getAllWebContents()
    .find((candidate) => !existingIds.has(candidate.id) && !candidate.isDestroyed());
  if (!contents) throw new Error(`Browser contents were not created for ${url}.`);
  return { tab, contents };
}

function callBrowserTool(
  browser: BrowserHost,
  tool: string,
  argumentsValue: unknown,
  hooks?: Parameters<BrowserHost["handleDynamicTool"]>[1],
): Promise<DynamicToolResult> {
  browserToolCall += 1;
  return runCauseEffect(
    browser.handleDynamicTool(
      {
        threadId: "smoke-thread",
        turnId: `browser-v2-${browserToolCall}`,
        callId: `browser-v2-call-${browserToolCall}`,
        ownerAgentId: "smoke-bot",
        namespace: "openbot_browser",
        tool,
        arguments: argumentsValue,
      },
      hooks,
    ),
  );
}

function toolTextPayload(result: DynamicToolResult): DynamicRecord | undefined {
  const item = result.contentItems.find((candidate) => candidate.type === "inputText");
  if (item?.type !== "inputText") return undefined;
  let value: unknown;
  try {
    value = parseBrowserToolText(item.text);
  } catch {
    return undefined;
  }
  return isDynamicRecord(value) ? value : undefined;
}

function toolError(result: DynamicToolResult): string {
  const item = result.contentItems.find((candidate) => candidate.type === "inputText");
  return item?.type === "inputText" ? item.text : "unknown browser tool error";
}

async function runIdentityScenario(browser: BrowserHost, origin: string): Promise<void> {
  const headerTab = await runCauseEffect(browser.open(`${origin}/headers`, "smoke-thread"));
  const initial = await checkBrowserIdentity(browser, headerTab.id);
  await runCauseEffect(browser.reload(headerTab.id));
  const reloaded = await checkBrowserIdentity(browser, headerTab.id);
  await runCauseEffect(browser.loadUrl(headerTab.id, `${origin}/headers?source=navigation`));
  const navigated = await checkBrowserIdentity(browser, headerTab.id);
  const secondTab = await runCauseEffect(browser.open(`${origin}/headers?source=second-tab`, "smoke-thread"));
  const second = await checkBrowserIdentity(browser, secondTab.id);
  await runIdentityFrameProbe(browser, origin);
  const requestedHints = await runRequestedHintsProbe(browser, origin);
  await mkdir(".openbot-build", { recursive: true });
  await writeFile(
    ".openbot-build/browser-identity.json",
    JSON.stringify({ initial, reloaded, navigated, second, requestedHints, requests: recordedIdentityAgents }, null, 2),
  );
  process.stdout.write("BrowserHost: matching page, reload, navigation, and second-tab identity passed.\n");
}

const REQUESTED_HINTS = [
  ["sec-ch-ua-full-version-list", "fullVersionList"],
  ["sec-ch-ua-full-version", "uaFullVersion"],
  ["sec-ch-ua-platform-version", "platformVersion"],
  ["sec-ch-ua-arch", "architecture"],
  ["sec-ch-ua-bitness", "bitness"],
  ["sec-ch-ua-model", "model"],
  ["sec-ch-ua-wow64", "wow64"],
  ["sec-ch-ua-form-factors", "formFactors"],
] as const;

function hintHeaderValue(value: unknown): string {
  if (typeof value === "boolean") return value ? "?1" : "?0";
  if (Array.isArray(value))
    return value
      .map((item) =>
        isDynamicRecord(item) ? `"${getString(item, "brand")}";v="${getString(item, "version")}"` : `"${String(item)}"`,
      )
      .join(", ");
  return `"${String(value)}"`;
}

async function runRequestedHintsProbe(browser: BrowserHost, origin: string) {
  const tab = await runCauseEffect(browser.open(`${origin}/hints`, "smoke-thread"));
  const read = async () => {
    const deadline = Date.now() + 10_000;
    while (Date.now() < deadline) {
      const text = (await runCauseEffect(browser.snapshot(tab.id))).text;
      if (text.trim()) {
        const payload = JSON.parse(text);
        if (isDynamicRecord(payload) && isDynamicRecord(payload.requestHeaders) && isDynamicRecord(payload.values))
          return { requestHeaders: payload.requestHeaders, values: payload.values };
      }
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    throw new Error("The requested-hints page did not report.");
  };
  const first = await read();
  const early = REQUESTED_HINTS.filter(([header]) => first.requestHeaders[header] !== undefined);
  if (early.length > 0) throw new Error(`Hints were sent before the site asked: ${JSON.stringify(early)}`);
  await runCauseEffect(browser.reload(tab.id));
  const second = await read();
  const hints = REQUESTED_HINTS.filter(
    ([header]) => process.platform !== "win32" || header !== "sec-ch-ua-platform-version",
  );
  const expected = Object.fromEntries(hints.map(([header, key]) => [header, hintHeaderValue(second.values[key])]));
  const sent = Object.fromEntries(hints.map(([header]) => [header, second.requestHeaders[header]]));
  if (JSON.stringify(sent) !== JSON.stringify(expected))
    throw new Error(
      `Requested hints differ from the page: sent ${JSON.stringify(sent)}, page ${JSON.stringify(expected)}`,
    );
  await runCauseEffect(browser.loadUrl(tab.id, `${origin}/hints-away`));
  const away = await read();
  const carried = REQUESTED_HINTS.filter(([header]) => away.requestHeaders[header] !== undefined);
  if (!String(away.requestHeaders.host).startsWith("localhost") || carried.length > 0)
    throw new Error(`A redirect carried hints to a different origin: ${JSON.stringify(carried)}`);
  await runCauseEffect(browser.close(tab.id));
  process.stdout.write("BrowserHost: requested client hints match the page.\n");
  return sent;
}

async function checkBrowserIdentity(browser: BrowserHost, tabId: string): Promise<DynamicRecord> {
  const headerSnapshot = await runCauseEffect(browser.snapshot(tabId));
  const identity = JSON.parse(headerSnapshot.text);
  if (!isDynamicRecord(identity) || !isDynamicRecord(identity.requestHeaders)) {
    throw new Error("Browser identity payload is invalid.");
  }
  const navigatorUserAgent = getString(identity, "navigatorUserAgent");
  const navigatorBrands = Array.isArray(identity.navigatorBrands)
    ? identity.navigatorBrands.filter(isDynamicRecord)
    : [];
  const clientHintBrands = getString(identity.requestHeaders, "sec-ch-ua") ?? "";
  const chromiumMajorVersion = process.versions.chrome.split(".")[0];
  if (
    !navigatorUserAgent?.includes(`Chrome/${chromiumMajorVersion}`) ||
    navigatorUserAgent.includes("Electron/") ||
    navigatorUserAgent.includes("OpenBot/") ||
    getString(identity.requestHeaders, "user-agent") !== navigatorUserAgent ||
    identity.navigatorWebdriver !== false ||
    getString(identity.requestHeaders, "sec-ch-ua-platform") !== `"${getString(identity, "navigatorPlatform")}"` ||
    getString(identity.requestHeaders, "sec-ch-ua-mobile") !== (identity.navigatorMobile ? "?1" : "?0") ||
    !navigatorBrands.some(
      (brand) => getString(brand, "brand") === "Chromium" && getString(brand, "version") === chromiumMajorVersion,
    ) ||
    /Electron|OpenBot/u.test(clientHintBrands) ||
    clientHintBrands !==
      navigatorBrands.map((brand) => `"${getString(brand, "brand")}";v="${getString(brand, "version")}"`).join(", ")
  ) {
    throw new Error(`Browser identity headers are invalid: ${headerSnapshot.text}`);
  }
  return identity;
}

async function runIdentityFrameProbe(browser: BrowserHost, origin: string): Promise<void> {
  const frameTab = await runCauseEffect(browser.open(`${origin}/identity-frame`, "smoke-thread"));
  try {
    const deadline = Date.now() + 15_000;
    let report: Record<string, string> = {};
    while (Date.now() < deadline) {
      try {
        const parsed = await (await fetch(`${origin}/headers-report`)).json();
        if (isDynamicRecord(parsed)) {
          report = Object.fromEntries(
            Object.entries(parsed).map(([source, agent]) => [source, isString(agent) ? agent : ""]),
          );
        }
      } catch {}
      if (report.document && report.iframe && report.worker) break;
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    if (!report.document || !report.iframe || !report.worker) {
      throw new Error(`Browser identity probe missed a source: ${JSON.stringify(report)}`);
    }
    for (const [source, agent] of Object.entries(report)) {
      if (agent !== report.document) {
        throw new Error(`Browser identity differs by source (${source}): ${agent} vs ${report.document}`);
      }
    }
    process.stdout.write("BrowserHost: matching frame and worker identity passed.\n");
  } finally {
    await runCauseEffect(browser.close(frameTab.id));
  }
}

async function runAmazonLiveProbe(browser: BrowserHost): Promise<void> {
  const { tab, contents } = await openTabWithContents(
    browser,
    "https://www.amazon.com.br/s?k=disco+de+vinil",
    "smoke-thread",
    "smoke-bot",
  );
  try {
    const product = "a[href*=\\'/dp/\\']";
    await waitForLive(
      async () => (await contents.executeJavaScript(`!!document.querySelector('${product}')`, true)) === true,
      "an Amazon product link",
    );
    const productUrl = await contents.executeJavaScript(`document.querySelector('${product}').href`, true);
    if (!isString(productUrl)) throw new Error("Amazon did not list a product.");
    await runCauseEffect(browser.loadUrl(tab.id, productUrl));
    await waitForLive(
      async () => contents.mainFrame.framesInSubtree.some((frame) => frame.url.includes("amazon-adsystem.com")),
      "the Amazon ad frame",
    );
    const evaluated = await callBrowserTool(browser, "evaluate", {
      tabId: tab.id,
      expression: "1 + 1",
      timeoutMs: 5_000,
    });
    if (!evaluated.success || toolError(evaluated) !== "2") {
      throw new Error(`Amazon product evaluation did not return its value: ${toolError(evaluated)}`);
    }
    process.stdout.write("BrowserHost: Amazon product evaluation passed.\n");
  } finally {
    await runCauseEffect(browser.close(tab.id));
  }
}

async function waitForLive(check: () => Promise<boolean>, waitedFor: string): Promise<void> {
  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    if (await check().catch(() => false)) return;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`Timed out waiting for ${waitedFor}.`);
}

async function runGoogleLiveProbe(browser: BrowserHost): Promise<void> {
  const googleTab = await runCauseEffect(
    browser.open(
      "https://accounts.google.com/ServiceLogin?continue=https%3A%2F%2Fwww.google.com%2F&hl=en",
      "google-live-smoke",
      "google-live-smoke",
      true,
    ),
  );
  const identifierPage = await waitForGoogleSnapshot(browser, googleTab.id, (snapshot) =>
    snapshot.elements.some((element) => element.tag === "input" && !element.disabled),
  );
  const identifier = identifierPage.elements.find((element) => element.tag === "input" && !element.disabled);
  if (!identifier) throw new Error("Google did not show an account identifier field.");
  if (/[?&]flowName=\w*Lite/u.test(identifierPage.url)) {
    throw new Error(`Google sent its sign-in for an old browser: ${identifierPage.url}`);
  }
  await runCauseEffect(
    browser.act(googleTab.id, identifierPage.revision, {
      type: "type",
      ref: identifier.ref,
      text: "openbot-google-probe@example.com",
      submit: true,
    }),
  );
  const outcome = await waitForGoogleSnapshot(browser, googleTab.id, (snapshot) => {
    const normalized = snapshot.text.toLowerCase();
    return (
      snapshot.url.includes("/signin/rejected") ||
      normalized.includes("browser or app may not be secure") ||
      normalized.includes("couldn’t find your google account") ||
      normalized.includes("couldn't find your google account") ||
      normalized.includes("couldn’t find this account") ||
      normalized.includes("couldn't find this account")
    );
  });
  const normalized = outcome.text.toLowerCase();
  if (outcome.url.includes("/signin/rejected") || normalized.includes("browser or app may not be secure")) {
    throw new Error("Google rejected the embedded browser at the account identifier step.");
  }
  if (
    !normalized.includes("couldn’t find your google account") &&
    !normalized.includes("couldn't find your google account") &&
    !normalized.includes("couldn’t find this account") &&
    !normalized.includes("couldn't find this account")
  ) {
    throw new Error(`Google returned an unexpected identifier result: ${outcome.text.slice(0, 500)}`);
  }
  process.stdout.write("BrowserHost: Google identifier step passed without signin/rejected.\n");
}

async function runXLiveProbe(browser: BrowserHost): Promise<void> {
  const xTab = await runCauseEffect(browser.open("https://x.com/", "x-live-smoke", "x-live-smoke", true));
  let loginPage = await waitForXSnapshot(browser, xTab.id, (snapshot) => {
    const normalized = snapshot.text.toLowerCase();
    return (
      normalized.includes("refuse non-essential cookies") ||
      snapshot.elements.some((element) => element.name.toLowerCase() === "sign in") ||
      normalized.includes("something went wrong") ||
      normalized.includes("this browser is no longer supported")
    );
  });
  let normalized = loginPage.text.toLowerCase();
  if (normalized.includes("something went wrong") || normalized.includes("this browser is no longer supported")) {
    throw new Error(`X rejected the embedded browser: ${loginPage.url} ${loginPage.text.slice(0, 500)}`);
  }
  let refuseCookies = loginPage.elements.find((element) =>
    element.name.toLowerCase().includes("refuse non-essential cookies"),
  );
  if (!refuseCookies && normalized.includes("refuse non-essential cookies")) {
    loginPage = await waitForXSnapshot(browser, xTab.id, (snapshot) =>
      snapshot.elements.some((element) => element.name.toLowerCase().includes("refuse non-essential cookies")),
    );
    refuseCookies = loginPage.elements.find((element) =>
      element.name.toLowerCase().includes("refuse non-essential cookies"),
    );
  }
  if (refuseCookies) {
    process.stdout.write(`BrowserHost: X cookie control ${JSON.stringify(refuseCookies)}.\n`);
    loginPage = await runCauseEffect(
      browser.act(xTab.id, loginPage.revision, { type: "click", ref: refuseCookies.ref }),
    );
    loginPage = await waitForXSnapshot(
      browser,
      xTab.id,
      (snapshot) =>
        !snapshot.text.toLowerCase().includes("refuse non-essential cookies") &&
        snapshot.elements.some(
          (element) => element.name.toLowerCase() === "sign in" || (element.tag === "input" && !element.disabled),
        ),
    );
    normalized = loginPage.text.toLowerCase();
  }
  if (normalized.includes("something went wrong") || normalized.includes("this browser is no longer supported")) {
    throw new Error(
      `X rejected the embedded browser after cookie consent: ${loginPage.url} ${loginPage.text.slice(0, 500)}`,
    );
  }
  if (!loginPage.elements.some((element) => element.tag === "input" && !element.disabled)) {
    const signIn = loginPage.elements.find((element) => element.name.toLowerCase() === "sign in");
    if (!signIn) throw new Error(`X did not show a sign-in control: ${loginPage.text.slice(0, 500)}`);
    loginPage = await runCauseEffect(browser.act(xTab.id, loginPage.revision, { type: "click", ref: signIn.ref }));
    loginPage = await waitForXSnapshot(browser, xTab.id, (snapshot) =>
      snapshot.elements.some((element) => element.tag === "input" && !element.disabled),
    );
  }
  const identifier = loginPage.elements.find((element) => element.tag === "input" && !element.disabled);
  if (!identifier) throw new Error("X did not show an account identifier field.");
  process.stdout.write("BrowserHost: X login identifier step loaded.\n");
}

async function runWhatsAppLiveProbe(browser: BrowserHost): Promise<void> {
  const whatsappTab = await runCauseEffect(
    browser.open("https://web.whatsapp.com/", "whatsapp-live-smoke", "whatsapp-live-smoke", true),
  );
  const deadline = Date.now() + 30_000;
  let page = await runCauseEffect(browser.snapshot(whatsappTab.id));
  while (Date.now() < deadline) {
    const normalized = page.text.toLowerCase();
    if (
      normalized.includes("works with google chrome") ||
      normalized.includes("update google chrome") ||
      normalized.includes("phone number") ||
      normalized.includes("scan")
    ) {
      break;
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
    page = await runCauseEffect(browser.snapshot(whatsappTab.id));
  }
  const normalized = page.text.toLowerCase();
  if (normalized.includes("works with google chrome") || normalized.includes("update google chrome")) {
    throw new Error(`WhatsApp rejected the embedded browser: ${page.url} ${page.text.slice(0, 500)}`);
  }
  if (!normalized.includes("phone number") && !normalized.includes("scan")) {
    throw new Error(`WhatsApp returned an unexpected page: ${page.url} ${page.text.slice(0, 500)}`);
  }
  process.stdout.write("BrowserHost: WhatsApp login page loaded without a browser block.\n");
}

async function runCanvaLiveProbe(browser: BrowserHost): Promise<void> {
  const canvaTab = await runCauseEffect(
    browser.open("https://www.canva.com/presentations/", "canva-live-smoke", "canva-live-smoke", true),
  );
  const deadline = Date.now() + 30_000;
  let page = await runCauseEffect(browser.snapshot(canvaTab.id));
  while (Date.now() < deadline) {
    const normalized = page.text.toLowerCase();
    if (normalized.includes("update your browser") || normalized.includes("presentation")) break;
    await new Promise((resolve) => setTimeout(resolve, 500));
    page = await runCauseEffect(browser.snapshot(canvaTab.id));
  }
  const normalized = page.text.toLowerCase();
  if (normalized.includes("update your browser")) {
    throw new Error(`Canva rejected the embedded browser: ${page.url} ${page.text.slice(0, 500)}`);
  }
  if (!normalized.includes("presentation")) {
    throw new Error(`Canva returned an unexpected page: ${page.url} ${page.text.slice(0, 500)}`);
  }
  process.stdout.write("BrowserHost: Canva presentations page loaded without a browser block.\n");
}

async function runFramerLiveProbe(browser: BrowserHost, panelBounds: BrowserBounds): Promise<void> {
  await runCauseEffect(browser.setVisible({ visible: true, bounds: { x: 0, y: 0, width: 760, height: 560 } }));
  const framerTab = await runCauseEffect(
    browser.open("https://framer.com/login/", "framer-live-smoke", "framer-live-smoke", true),
  );
  try {
    const deadline = Date.now() + 30_000;
    let page = await runCauseEffect(browser.snapshot(framerTab.id));
    let email = page.elements.find((element) => element.tag === "input" && !element.disabled);
    while (!email && Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 500));
      page = await runCauseEffect(browser.snapshot(framerTab.id));
      email = page.elements.find((element) => element.tag === "input" && !element.disabled);
    }
    if (!email) throw new Error(`Framer did not show the email field: ${page.url} ${page.text.slice(0, 500)}`);
    await runCauseEffect(
      browser.act(framerTab.id, page.revision, {
        type: "type",
        ref: email.ref,
        text: "openbot-framer-probe@example.com",
        submit: true,
      }),
    );
    let normalized = "";
    while (Date.now() < deadline) {
      page = await runCauseEffect(browser.snapshot(framerTab.id));
      normalized = page.text.toLowerCase();
      if (
        normalized.includes("verification failed") ||
        normalized.includes("cannot log you in") ||
        normalized.includes("verification link sent")
      ) {
        break;
      }
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
    if (normalized.includes("verification failed") || normalized.includes("cannot log you in")) {
      throw new Error(`Framer refused the embedded browser: ${page.url} ${page.text.slice(0, 500)}`);
    }
    if (!normalized.includes("verification link sent")) {
      throw new Error(`Framer returned an unexpected page: ${page.url} ${page.text.slice(0, 500)}`);
    }
    process.stdout.write("BrowserHost: Framer accepted the sign-in request.\n");
  } finally {
    await runCauseEffect(browser.close(framerTab.id));
    await runCauseEffect(browser.setVisible({ visible: true, bounds: panelBounds }));
  }
}

async function waitForXSnapshot(
  browser: BrowserHost,
  tabId: string,
  predicate: (snapshot: Effect.Success<ReturnType<BrowserHost["snapshot"]>>) => boolean,
): Promise<Effect.Success<ReturnType<BrowserHost["snapshot"]>>> {
  const deadline = Date.now() + 20_000;
  let snapshot = await runCauseEffect(browser.snapshot(tabId));
  while (Date.now() < deadline) {
    if (predicate(snapshot)) return snapshot;
    await new Promise((resolve) => setTimeout(resolve, 250));
    snapshot = await runCauseEffect(browser.snapshot(tabId));
  }
  throw new Error(`Timed out waiting for X: ${snapshot.url} ${snapshot.text.slice(0, 500)}`);
}

async function waitForGoogleSnapshot(
  browser: BrowserHost,
  tabId: string,
  predicate: (snapshot: Effect.Success<ReturnType<BrowserHost["snapshot"]>>) => boolean,
): Promise<Effect.Success<ReturnType<BrowserHost["snapshot"]>>> {
  const deadline = Date.now() + 20_000;
  let snapshot = await runCauseEffect(browser.snapshot(tabId));
  while (Date.now() < deadline) {
    if (snapshot.text.toLowerCase().includes("type the text you hear or see")) {
      throw new Error("Google requested a CAPTCHA. Complete the sign-in check manually.");
    }
    if (predicate(snapshot)) return snapshot;
    await new Promise((resolve) => setTimeout(resolve, 250));
    snapshot = await runCauseEffect(browser.snapshot(tabId));
  }
  throw new Error("Timed out waiting for the Google sign-in step.");
}

async function expectFailure(operation: () => Promise<unknown>): Promise<void> {
  try {
    await operation();
  } catch {
    return;
  }
  throw new Error("Expected operation to fail.");
}

interface FinishedDownload {
  state: "completed" | "cancelled" | "interrupted";
  path: string;
}

function nextDownloadDone(contents: WebContents, step: string): Promise<FinishedDownload> {
  const { session } = contents;
  return new Promise((resolve, reject) => {
    const started = (_event: ElectronEvent, item: DownloadItem, source: WebContents) => {
      if (source !== contents) return;
      session.off("will-download", started);
      item.once("done", (_doneEvent, state) => {
        clearTimeout(timer);
        resolve({ state, path: item.getSavePath() });
      });
    };
    const timer = setTimeout(() => {
      session.off("will-download", started);
      reject(new Error(`Timed out waiting for ${step}.`));
    }, 30_000);
    session.on("will-download", started);
  });
}

function trackDownloads(
  contents: WebContents,
  count: number,
  step: string,
): { started: Promise<void>; done: Promise<FinishedDownload[]> } {
  const { session } = contents;
  let allStarted = () => {};
  const started = new Promise<void>((resolve) => {
    allStarted = resolve;
  });
  const done = new Promise<FinishedDownload[]>((resolve, reject) => {
    const finished: FinishedDownload[] = [];
    let startedCount = 0;
    const onStarted = (_event: ElectronEvent, item: DownloadItem, source: WebContents) => {
      if (source !== contents) return;
      startedCount += 1;
      if (startedCount === count) {
        session.off("will-download", onStarted);
        allStarted();
      }
      item.once("done", (_doneEvent, state) => {
        finished.push({ state, path: item.getSavePath() });
        if (finished.length < count) return;
        clearTimeout(timer);
        resolve(finished);
      });
    };
    const timer = setTimeout(() => {
      session.off("will-download", onStarted);
      reject(new Error(`Timed out waiting for ${step}.`));
    }, 30_000);
    session.on("will-download", onStarted);
  });
  return { started, done };
}

async function expectDownloadedFile(download: FinishedDownload, expectedPath: string, step: string): Promise<void> {
  if (download.state !== "completed" || download.path !== expectedPath) {
    throw new Error(
      `The ${step} browser download ended ${download.state} at ${download.path}, not at ${expectedPath}.`,
    );
  }
  if ((await readFile(expectedPath, "utf8")) !== "local download") {
    throw new Error(`The ${step} browser download saved the wrong content.`);
  }
}

async function trackStep<T>(step: string, run: () => Promise<T>): Promise<T> {
  pendingSteps.add(step);
  try {
    return await run();
  } finally {
    pendingSteps.delete(step);
  }
}

async function waitFor(check: () => Promise<boolean>, waitedFor: string): Promise<void> {
  await trackStep(`wait for ${waitedFor}`, async () => {
    const deadline = Date.now() + 5_000;
    while (Date.now() < deadline) {
      try {
        if (await check()) return;
      } catch {}
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    throw new Error(`Timed out waiting for ${waitedFor}.`);
  });
}

async function waitForValue<T>(check: () => T | undefined): Promise<T> {
  const deadline = Date.now() + 5_000;
  while (Date.now() < deadline) {
    const value = check();
    if (value !== undefined) return value;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error("Timed out waiting for a browser state change.");
}

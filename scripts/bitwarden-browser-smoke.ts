import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { parseTwoStepKey, twoStepCode } from "@openbot/contracts/two-step-code";
import { Effect, Result } from "effect";
import { webContents } from "electron";
import type { BrowserHost } from "../src/backend/browser-host";
import { runCauseEffect } from "../src/backend/effect-boundary";
import type { VaultLogin } from "../src/backend/password-vault";
import { passwordVaultRouter } from "../src/backend/password-vault-router";
import { BitwardenConnectorService } from "../src/main/bitwarden-connector-service";
import { waitForPresentedFrame } from "./browser-smoke-frames";

const ORIGIN = "https://authentication.openbot.test";
const ID = "12345678-1234-1234-1234-123456789abc";
const PASSWORD = "fixture-bitwarden-password";
const SEED = "JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP";
const STEAM_KEY = "steam://FIXTURESTEAMKEY";
const STEAM_CODE = "K7Q2M";
const PREMIUM_REFUSAL = "Premium status is required to use this feature.";
const SITE_URIS = [{ uri: "accounts.openbot.test", match: null }];
const HTTP_PAGE = "http://intranet.openbot.test:8080/login";

export function bitwardenLoginFixture(kind: "password" | "authenticator"): Response {
  const refused =
    kind === "password"
      ? `document.querySelector('input').value!==${JSON.stringify(PASSWORD).replaceAll('"', "&quot;")}`
      : "!/^[0-9]{6}$/.test(document.querySelector('input').value)";
  return new Response(
    `<!doctype html><form method="post" action="/complete" onsubmit="if(${refused}){event.preventDefault()}">
    <label>Secret<input id="vault-secret" type="${kind === "password" ? "password" : "text"}" autocomplete="${kind === "password" ? "current-password" : "one-time-code"}"></label>
    <button id="vault-submit">Sign in</button></form>`,
    { headers: { "Content-Type": "text/html" } },
  );
}

export async function runBitwardenBrowserSmoke(browser: BrowserHost): Promise<void> {
  let cliFails = false;
  let premium = false;
  let savedKey = SEED;
  let codeReads = 0;
  let vaultLogins: VaultLogin[] = [];
  let savedUris: { uri: string; match: number | null }[] = SITE_URIS;
  const connector = new BitwardenConnectorService({
    findCli: () => Effect.succeed({ executable: "/fixture/bw" }),
    runCli: async (_executable, args) => {
      if (cliFails) throw new Error("Fixture bw failure.");
      if (args[0] === "sync") return "Sync complete.";
      if (args[1] === "folders")
        return JSON.stringify([
          { id: null, name: "No Folder" },
          { id: "shared", name: "Shared with OpenBot" },
        ]);
      if (args[1] === "totp") {
        codeReads++;
        if (!premium) throw new Error(PREMIUM_REFUSAL);
        return STEAM_CODE;
      }
      const item = {
        id: ID,
        name: "Fixture",
        type: 1,
        folderId: "shared",
        reprompt: 0,
        login: {
          username: "fixture@example.test",
          password: PASSWORD,
          totp: savedKey,
          uris: savedUris,
        },
      };
      return JSON.stringify(args[1] === "items" ? [item] : item);
    },
  });
  const vault = passwordVaultRouter([
    {
      prefix: "",
      name: "1Password",
      vault: { connected: () => false, loginsFor: () => Effect.succeed(null), secretFor: () => Effect.succeed(null) },
    },
    { prefix: "bitwarden:", name: "Bitwarden", vault: connector },
    {
      prefix: "openbot:",
      name: "the OpenBot Vault",
      vault: {
        connected: () => true,
        loginsFor: () => Effect.succeed(vaultLogins),
        secretFor: () => Effect.succeed(null),
      },
    },
  ]);
  const checks: string[] = [];
  try {
    await runCauseEffect(connector.connect("fixture-session-key"));
    const logins = await runCauseEffect(vault.loginsFor(ORIGIN));
    const login = logins?.[0];
    if (!login || JSON.stringify(logins).includes(PASSWORD) || JSON.stringify(logins).includes(SEED))
      throw new Error("Invalid vault metadata.");
    checks.push("metadata contains no credential values");
    for (const method of ["password", "authenticator"] as const) {
      const tab = await runCauseEffect(browser.open(`${ORIGIN}/bitwarden-${method}`, "secret-thread", "secret-agent"));
      try {
        const contents = webContents.getAllWebContents().find((entry) => entry.getURL() === tab.url);
        if (!contents) throw new Error("Missing Bitwarden fixture page.");
        await waitForPresentedFrame(contents);
        const prepared = await runCauseEffect(
          browser.prepareSecret({
            namespace: "openbot_browser",
            tool: "submit_secret",
            threadId: "secret-thread",
            ownerAgentId: "secret-agent",
            turnId: "secret-turn",
            callId: `bitwarden-${method}`,
            arguments: {
              tabId: tab.id,
              method,
              targets: [{ kind: "css", selector: "#vault-secret" }],
              submission: "click",
              submitTarget: { kind: "css", selector: "#vault-submit" },
            },
          }),
        );
        if (!prepared.vaultFillable || prepared.agentScriptedOrigin)
          throw new Error("Vault fixture is not safe to fill.");
        const before = Date.now();
        const value = await runCauseEffect(
          vault.secretFor(login.id, prepared.request.origin, method === "password" ? "password" : "totp"),
        );
        if (method === "authenticator") {
          const key = parseTwoStepKey(SEED);
          const expected = key ? [await twoStepCode(key, before), await twoStepCode(key, Date.now())] : [];
          if (!value || !expected.includes(value) || codeReads !== 0)
            throw new Error("Bitwarden did not make the code from the saved key without the Premium CLI command.");
          checks.push("a free Bitwarden account fills the code made from its saved key, with no Premium CLI command");
        }
        if (!value || (await runCauseEffect(prepared.submit(value, true))) !== "submitted")
          throw new Error("Bitwarden fixture did not submit.");
        const snapshot = await runCauseEffect(browser.snapshot(tab.id));
        if (!snapshot.url.endsWith("/complete") || JSON.stringify(snapshot).includes(value))
          throw new Error("Bitwarden sign-in failed or exposed its value.");
        checks.push(`${method} signs in without digits and without exposing the value in the snapshot`);
      } finally {
        await runCauseEffect(browser.close(tab.id));
      }
    }
    savedKey = STEAM_KEY;
    premium = true;
    if ((await runCauseEffect(vault.secretFor(login.id, ORIGIN, "totp"))) !== STEAM_CODE || codeReads !== 1)
      throw new Error("A key that OpenBot cannot read did not use the Bitwarden CLI code.");
    checks.push("a key that OpenBot cannot read uses the Bitwarden CLI code");
    premium = false;
    const refusedCode = await runCauseEffect(vault.secretFor(login.id, ORIGIN, "totp"));
    const refusedStatus = connector.status();
    if (refusedCode !== null || !refusedStatus.connected || refusedStatus.error !== null)
      throw new Error("A refused Bitwarden code changed the connection or its status.");
    checks.push("a refused Bitwarden code gives no code and keeps the connection and its status");
    savedKey = SEED;
    cliFails = true;
    vaultLogins = [
      { id: "vault-login", title: "Vault fixture", username: "vault@example.test", hasOneTimePassword: false },
    ];
    const failed = await Effect.runPromise(Effect.result(vault.loginsFor(ORIGIN)));
    const failedStatus = connector.status();
    if (!Result.isFailure(failed) || failed.failure.sources?.join() !== "Bitwarden")
      throw new Error("The failed login list did not name Bitwarden.");
    if (failed.failure.logins?.map(({ id }) => id).join() !== "openbot:vault-login")
      throw new Error("A Bitwarden failure hid the OpenBot Vault login.");
    if (!failedStatus.connected || !failedStatus.error)
      throw new Error("The Bitwarden status did not show the failed read.");
    checks.push("a Bitwarden read failure names Bitwarden, keeps the other logins, and shows the error in its status");
    vaultLogins = [];
    cliFails = false;
    if ((await runCauseEffect(vault.loginsFor(ORIGIN)))?.[0]?.id !== login.id || connector.status().error !== null)
      throw new Error("A working Bitwarden read did not clear the error.");
    checks.push("the next working read lists the Bitwarden login and clears the error");
    savedUris = [{ uri: "http://intranet.openbot.test:8080/", match: null }];
    const httpLogins = await runCauseEffect(vault.loginsFor(HTTP_PAGE));
    if (
      httpLogins?.[0]?.id !== login.id ||
      (await runCauseEffect(vault.secretFor(login.id, HTTP_PAGE, "password"))) !== PASSWORD
    )
      throw new Error("An http:// Bitwarden login was not listed and filled on its http:// page.");
    if ((await runCauseEffect(vault.loginsFor("https://intranet.openbot.test/login")))?.[0]?.id !== login.id)
      throw new Error("An http:// Bitwarden login was not listed on an HTTPS page of its hostname.");
    for (const page of ["http://intranet.openbot.test:8081/login", "http://other.openbot.test:8080/login"])
      if ((await runCauseEffect(vault.loginsFor(page)))?.length)
        throw new Error("An http:// Bitwarden login was listed on another host or port.");
    checks.push(
      "an http:// Bitwarden login fills on its http:// page and on HTTPS pages of its hostname, not on another host or port",
    );
    for (const uri of ["https://intranet.openbot.test:8080/", "intranet.openbot.test:8080"]) {
      savedUris = [{ uri, match: null }];
      if (
        (await runCauseEffect(vault.loginsFor(HTTP_PAGE)))?.length ||
        (await runCauseEffect(vault.secretFor(login.id, HTTP_PAGE, "password")))
      )
        throw new Error("An HTTPS Bitwarden login was offered on an http:// page.");
    }
    checks.push("an HTTPS Bitwarden login, also one saved with no scheme, is not offered or filled on an http:// page");
    savedUris = SITE_URIS;
    await runCauseEffect(connector.disconnect());
    if (await runCauseEffect(vault.secretFor(login.id, ORIGIN, "password")))
      throw new Error("Disconnected vault returned a password.");
    checks.push("disconnect blocks further reads");
    const directory = join(process.cwd(), ".openbot-build", "bitwarden");
    await mkdir(directory, { recursive: true });
    await writeFile(
      join(directory, "browser-smoke.json"),
      JSON.stringify({ passed: true, source: "synthetic CLI", checks }, null, 2),
    );
  } finally {
    await runCauseEffect(connector.disconnect());
  }
}

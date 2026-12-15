#!/usr/bin/env node
import { createHash, randomBytes } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { Readable } from "node:stream";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

function profile() {
  if (process.platform === "darwin") return join(homedir(), "Library", "Application Support", "OpenBot");
  if (process.platform === "win32")
    return join(process.env.APPDATA ?? join(homedir(), "AppData", "Roaming"), "OpenBot");
  return join(process.env.XDG_CONFIG_HOME ?? join(homedir(), ".config"), "OpenBot");
}

const root = process.env.OPENBOT_MCP_DIR || join(profile(), "mcp");
const portFile = join(root, "port");
const privateFile = { mode: 0o600, flag: "wx" };

function grantFile(token) {
  const digest = createHash("sha256").update(token).digest("hex");
  return join(root, "grants", `${digest}.json`);
}

async function grant(clientFile, name, agentIds, budgetUsd, maxConcurrent) {
  const port = Number(process.env.OPENBOT_MCP_PORT || 28418);
  if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error("Invalid port");
  for (const dir of ["clients", "grants"]) await mkdir(join(root, dir), { recursive: true, mode: 0o700 });
  try {
    await writeFile(portFile, String(port), privateFile);
  } catch (error) {
    if (error.code !== "EEXIST") throw error;
  }
  const token = randomBytes(32).toString("base64url");
  await writeFile(clientFile, token, privateFile);
  try {
    await writeFile(
      grantFile(token),
      JSON.stringify({ name, agentIds, expiresAt: null, budgetUsd, maxConcurrent }),
      privateFile,
    );
  } catch (error) {
    await unlink(clientFile);
    throw error;
  }
  const client = {
    command: process.execPath,
    args: [fileURLToPath(import.meta.url), "serve", name],
    ...(process.env.OPENBOT_MCP_DIR ? { env: { OPENBOT_MCP_DIR: root } } : {}),
  };
  process.stdout.write(`Grant for ${name} stays active until revoked. Keep the token file private (${clientFile}).\n`);
  process.stdout.write("Restart OpenBot after the first grant. Use this stdio configuration on this computer.\n");
  process.stdout.write(`${JSON.stringify({ mcpServers: { [`openbot-${name}`]: client } }, null, 2)}\n`);
}

async function forward(url, init, message) {
  const retry = message.method === "tools/call" && typeof message.params?.arguments?.requestId === "string";
  const until = Date.now() + 20000;
  for (let attempt = 0; ; attempt++) {
    try {
      return await fetch(url, init);
    } catch (error) {
      if (
        !retry ||
        Date.now() >= until ||
        !["ECONNREFUSED", "ECONNRESET", "UND_ERR_SOCKET"].includes(error.cause?.code)
      )
        throw error;
      await delay(Math.min(200 * 2 ** attempt, 2000));
    }
  }
}

async function serve(token) {
  const port = Number(await readFile(portFile, "utf8"));
  const lines = createInterface({ input: process.stdin, crlfDelay: Infinity });
  for await (const line of lines) {
    const message = JSON.parse(line);
    const response = await forward(
      `http://127.0.0.1:${port}/mcp`,
      {
        method: "POST",
        redirect: "error",
        headers: {
          authorization: `Bearer ${token}`,
          "content-type": "application/json",
          accept: "application/json, text/event-stream",
        },
        body: line,
      },
      message,
    );
    if (message.id === undefined) {
      await response.body?.cancel();
      continue;
    }
    if (response.ok && response.headers.get("content-type")?.startsWith("text/event-stream")) {
      const events = createInterface({ input: Readable.fromWeb(response.body), crlfDelay: Infinity });
      for await (const entry of events) {
        if (!entry.startsWith("data:")) continue;
        const data = entry.slice(5).trim();
        if (data) process.stdout.write(`${JSON.stringify(JSON.parse(data))}\n`);
      }
      continue;
    }
    const result = response.ok
      ? await response.json()
      : {
          jsonrpc: "2.0",
          id: message.id,
          error: { code: -32000, message: `OpenBot HTTP ${response.status}` },
        };
    process.stdout.write(`${JSON.stringify(result)}\n`);
  }
}

async function main() {
  const [action, name, ...args] = process.argv.slice(2);
  const { positionals: agentIds, values } = parseArgs({
    args,
    options: { "budget-usd": { type: "string" }, "max-concurrent": { type: "string" } },
    allowPositionals: true,
  });
  const budgetUsd = values["budget-usd"] === undefined ? undefined : Number(values["budget-usd"]);
  const maxConcurrent = values["max-concurrent"] === undefined ? undefined : Number(values["max-concurrent"]);
  if (
    (budgetUsd !== undefined && (!Number.isFinite(budgetUsd) || budgetUsd <= 0)) ||
    (maxConcurrent !== undefined && (!Number.isInteger(maxConcurrent) || maxConcurrent < 1 || maxConcurrent > 1000)) ||
    (action !== "grant" && (budgetUsd !== undefined || maxConcurrent !== undefined)) ||
    !/^[a-zA-Z0-9-]{1,48}$/.test(name ?? "") ||
    !["grant", "revoke", "serve"].includes(action) ||
    (action === "grant"
      ? !agentIds.length || agentIds.length > 100 || agentIds.some((id) => !id || id.length > 128)
      : agentIds.length)
  ) {
    process.stderr.write(
      "Usage: openbot-mcp grant <name> <agent-id>... [--budget-usd N] [--max-concurrent N] | revoke <name> | serve <name>\n",
    );
    process.exitCode = 2;
    return;
  }
  const clientFile = join(root, "clients", name);
  if (action === "grant") return grant(clientFile, name, agentIds, budgetUsd, maxConcurrent);
  const token = (await readFile(clientFile, "utf8")).trim();
  if (action === "serve") return serve(token);
  await unlink(grantFile(token));
  await unlink(clientFile);
}

main().catch((error) => {
  process.stderr.write(
    `OpenBot MCP failed (${error.code ?? "connection or configuration error"}). Check the grant and restart OpenBot after initial setup.\n`,
  );
  process.exitCode = 1;
});

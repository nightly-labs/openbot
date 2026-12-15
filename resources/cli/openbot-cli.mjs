#!/usr/bin/env node
// @ts-check
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";

const USAGE = `Usage:
  openbot-cli list [--json]
  openbot-cli run <agent> <task|-> [--wait] [--timeout 30m] [--id <key>] [--json]
  openbot-cli status <agent> <deliveryId> [--json]
  openbot-cli agent set-account <agent> <accountId|default> [--json]
  openbot-cli agent set-model <agent> <model> [--effort <effort>] [--provider <provider>] [--json]
  openbot-cli agent new-chat <agent> [--json]
  openbot-cli agent create <agent> <name> --description <text> --task <text|-> [--title <text>]
                           [--model <model>] [--provider <provider>] [--effort <effort>] [--id <key>] [--json]
  openbot-cli agent profile <agent> [--name <name>] [--title <text>] [--description <text>] [--json]
  openbot-cli agent instructions <agent> [--set <file|->] [--json]
  openbot-cli routine list <agent> [--json]
  openbot-cli routine create <agent> <name> --instruction <text|-> --schedule <json> [--timezone <zone>] [--paused] [--json]
  openbot-cli routine update <agent> <routineId> [--name <name>] [--instruction <text|->] [--schedule <json>]
                             [--pause | --resume] [--json]
  openbot-cli routine delete <agent> <routineId> [--json]

<agent> is an agent ID or an agent name. Only agents with Local scripts on are found.
A task or an instruction of "-" is read from standard input.
"agent create" makes a teammate of <agent>: it gets the agent's model, account and access limits.
A schedule is JSON, for example '{"kind":"daily","time":"09:00"}' or '{"kind":"custom","expression":"0 9 * * 1-5"}'.

Exit codes: 0 done, 1 the turn failed or OpenBot refused, 2 wrong command line,
3 the agent waits for a person, 4 timed out (the work continues), 5 OpenBot cannot be reached
or the agent was not found.

When OpenBot restarts during a wait, the CLI reads the new URL and token and continues.`;

const EXIT = { done: 0, failed: 1, usage: 2, needsPerson: 3, timedOut: 4, unreachable: 5 };
const POLL_MS = 2000;
const CREATE_TIMEOUT_MS = 120_000;
const ENDED = new Set(["completed", "failed", "interrupted", "cancelled"]);

class CliError extends Error {
  /** @param {string} message @param {number} exitCode @param {boolean} [stale] */
  constructor(message, exitCode, stale = false) {
    super(message);
    this.exitCode = exitCode;
    this.stale = stale;
  }
}

function automationDir() {
  const override = process.env.OPENBOT_AUTOMATION_DIR;
  if (override) return override;
  if (process.platform === "darwin") return join(homedir(), "Library", "Application Support", "OpenBot", "automation");
  if (process.platform === "win32")
    return join(process.env.APPDATA ?? join(homedir(), "AppData", "Roaming"), "OpenBot", "automation");
  return join(process.env.XDG_CONFIG_HOME ?? join(homedir(), ".config"), "OpenBot", "automation");
}

/** @returns {Promise<{ url: string, token: string }>} */
async function connection() {
  const dir = automationDir();
  try {
    const [url, token] = await Promise.all([readFile(join(dir, "url"), "utf8"), readFile(join(dir, "token"), "utf8")]);
    return { url: url.trim(), token: token.trim() };
  } catch {
    throw new CliError(
      `OpenBot is not running, or no agent has Local scripts on (no files in ${dir}).`,
      EXIT.unreachable,
    );
  }
}

/**
 * One request. When the URL or the token is old, it reads the automation folder again and tries one
 * more time. Each POST that the CLI sends can be repeated: a message has its retry key.
 * @param {{ url: string, token: string }} target
 * @param {"GET" | "POST"} method
 * @param {string} path
 * @param {unknown} [body]
 * @param {number} [timeoutMs]
 * @returns {Promise<any>}
 */
async function request(target, method, path, body, timeoutMs = 30_000) {
  try {
    return await requestOnce(target, method, path, body, timeoutMs);
  } catch (error) {
    if (!(error instanceof CliError) || !error.stale) throw error;
    const fresh = await connection().catch(() => null);
    if (!fresh || (fresh.url === target.url && fresh.token === target.token)) throw error;
    Object.assign(target, fresh);
    return requestOnce(target, method, path, body, timeoutMs);
  }
}

/**
 * @param {{ url: string, token: string }} target
 * @param {"GET" | "POST"} method
 * @param {string} path
 * @param {unknown} [body]
 * @param {number} [timeoutMs]
 * @returns {Promise<any>}
 */
async function requestOnce(target, method, path, body, timeoutMs = 30_000) {
  /** @type {Response} */
  let response;
  try {
    response = await fetch(target.url + path, {
      method,
      headers: {
        authorization: `Bearer ${target.token}`,
        ...(body === undefined ? {} : { "content-type": "application/json" }),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch {
    throw new CliError(`OpenBot does not answer at ${target.url}.`, EXIT.unreachable, true);
  }
  const text = await response.text();
  let value = null;
  try {
    value = text ? JSON.parse(text) : null;
  } catch {}
  if (response.ok) return value;
  const reason = value && typeof value.error === "string" ? value.error : `HTTP ${response.status}`;
  if (response.status === 401) throw new CliError(reason, EXIT.unreachable, true);
  throw new CliError(reason, response.status === 403 ? EXIT.unreachable : EXIT.failed);
}

/**
 * The agent with this ID, or the one agent with this name (case is ignored).
 * @param {{ url: string, token: string }} target
 * @param {string} reference
 * @returns {Promise<{ id: string, name: string }>}
 */
async function findAgent(target, reference) {
  /** @type {Array<{ id: string, name: string }>} */
  const agents = await request(target, "GET", "/v1/agents");
  const byId = agents.find((agent) => agent.id === reference);
  if (byId) return byId;
  const wanted = reference.trim().toLocaleLowerCase();
  const named = agents.filter((agent) => agent.name.trim().toLocaleLowerCase() === wanted);
  if (named.length === 1 && named[0]) return named[0];
  if (named.length > 1)
    throw new CliError(`${named.length} agents are named "${reference}". Use the agent ID.`, EXIT.usage);
  throw new CliError(`No agent "${reference}" with Local scripts on. Run "openbot-cli list".`, EXIT.unreachable);
}

/** "90", "90s", "5m" or "2h" in milliseconds. @param {string} value */
function duration(value) {
  const match = /^(\d+)(s|m|h)?$/u.exec(value.trim());
  if (!match) throw new CliError(`"${value}" is not a duration such as 90s, 5m or 2h.`, EXIT.usage);
  const unit = match[2] === "h" ? 3_600_000 : match[2] === "m" ? 60_000 : 1000;
  return Number(match[1]) * unit;
}

/**
 * @param {string[]} argv
 * @returns {{ positional: string[], flags: Map<string, string | true> }}
 */
function parse(argv) {
  const valued = new Set([
    "--timeout",
    "--id",
    "--effort",
    "--provider",
    "--model",
    "--name",
    "--title",
    "--description",
    "--task",
    "--set",
    "--instruction",
    "--schedule",
    "--timezone",
  ]);
  const known = new Set([...valued, "--json", "--wait", "--help", "--paused", "--pause", "--resume"]);
  /** @type {string[]} */
  const positional = [];
  /** @type {Map<string, string | true>} */
  const flags = new Map();
  for (let index = 0; index < argv.length; index++) {
    const arg = argv[index] ?? "";
    if (arg === "--") {
      positional.push(...argv.slice(index + 1));
      break;
    }
    if (!arg.startsWith("--") || arg === "-") {
      positional.push(arg);
      continue;
    }
    if (!known.has(arg)) throw new CliError(`Unknown option ${arg}.`, EXIT.usage);
    if (!valued.has(arg)) {
      flags.set(arg, true);
      continue;
    }
    const value = argv[++index];
    if (value === undefined) throw new CliError(`${arg} needs a value.`, EXIT.usage);
    flags.set(arg, value);
  }
  return { positional, flags };
}

async function readStdin() {
  /** @type {Buffer[]} */
  const chunks = [];
  for await (const chunk of process.stdin) chunks.push(Buffer.from(chunk));
  return Buffer.concat(chunks).toString("utf8");
}

/** @param {number} ms */
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Polls the delivery until it ends, a person must answer, or the time is up.
 * @param {{ url: string, token: string }} target
 * @param {{ id: string, name: string }} agent
 * @param {string} deliveryId
 * @param {number} timeoutMs
 */
async function waitForDelivery(target, agent, deliveryId, timeoutMs) {
  const base = `/v1/agents/${encodeURIComponent(agent.id)}`;
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    let delivery;
    try {
      delivery = await request(target, "GET", `${base}/deliveries/${encodeURIComponent(deliveryId)}`);
      if (ENDED.has(delivery.status)) {
        return { result: delivery, exitCode: delivery.status === "completed" ? EXIT.done : EXIT.failed };
      }
      if (delivery.status === "running" || delivery.status === "queued") {
        const pending = await request(target, "GET", `${base}/pending`);
        const waiting = pending.prompts.length + pending.approvals.length + pending.browserTakeovers.length;
        if (waiting > 0) return { result: { ...delivery, state: "needs-person", pending }, exitCode: EXIT.needsPerson };
      }
    } catch (error) {
      if (!(error instanceof CliError) || !error.stale || Date.now() >= deadline) throw error;
    }
    if (Date.now() >= deadline) return { result: { ...delivery, state: "timed-out" }, exitCode: EXIT.timedOut };
    await sleep(Math.min(POLL_MS, Math.max(0, deadline - Date.now())));
  }
}

/**
 * @param {string[]} positional
 * @param {Map<string, string | true>} flags
 * @returns {Promise<{ result: any, exitCode: number, text: string }>}
 */
async function main(positional, flags) {
  const [command, ...rest] = positional;
  if (!command || flags.has("--help")) throw new CliError(USAGE, command ? EXIT.done : EXIT.usage);
  const timeout = flags.get("--timeout");
  const timeoutMs = duration(typeof timeout === "string" ? timeout : "30m");
  if (command === "list") {
    if (rest.length > 0) throw new CliError(USAGE, EXIT.usage);
    const target = await connection();
    const agents = await request(target, "GET", "/v1/agents");
    return {
      result: { agents },
      exitCode: EXIT.done,
      text: agents.map((/** @type {{ id: string, name: string }} */ agent) => `${agent.id}\t${agent.name}`).join("\n"),
    };
  }
  if (command === "run") {
    const [reference, task] = rest;
    if (!reference || task === undefined || rest.length > 2) throw new CliError(USAGE, EXIT.usage);
    const text = task === "-" ? await readStdin() : task;
    if (!text.trim()) throw new CliError("The task is empty.", EXIT.usage);
    const target = await connection();
    const agent = await findAgent(target, reference);
    const id = flags.get("--id");
    const receipt = await request(target, "POST", `/v1/agents/${encodeURIComponent(agent.id)}/messages`, {
      text,
      clientMessageId: typeof id === "string" ? id : `cli-${randomUUID()}`,
    });
    const delivery = receipt.deliveries.find((/** @type {{ recipientAgentId: string }} */ item) => {
      return item.recipientAgentId === agent.id;
    });
    if (!delivery) throw new CliError("OpenBot did not queue the message.", EXIT.failed);
    if (!flags.has("--wait")) {
      return {
        result: { agent, messageId: receipt.messageId, deliveryId: delivery.id, status: delivery.status },
        exitCode: EXIT.done,
        text: `Queued for ${agent.name}: delivery ${delivery.id} (${delivery.status}).`,
      };
    }
    const waited = await waitForDelivery(target, agent, delivery.id, timeoutMs);
    return {
      result: { agent, messageId: receipt.messageId, deliveryId: delivery.id, ...waited.result },
      exitCode: waited.exitCode,
      text: describeDelivery(agent, waited.result),
    };
  }
  if (command === "status") {
    const [reference, deliveryId] = rest;
    if (!reference || !deliveryId || rest.length > 2) throw new CliError(USAGE, EXIT.usage);
    const target = await connection();
    const agent = await findAgent(target, reference);
    const path = `/v1/agents/${encodeURIComponent(agent.id)}/deliveries/${encodeURIComponent(deliveryId)}`;
    const delivery = await request(target, "GET", path);
    const exitCode = !ENDED.has(delivery.status) || delivery.status === "completed" ? EXIT.done : EXIT.failed;
    return { result: { agent, ...delivery }, exitCode, text: describeDelivery(agent, delivery) };
  }
  if (command === "routine") return routineCommand(rest, flags);
  if (command === "agent") {
    const [action, reference, value] = rest;
    if (action === "create" || action === "profile" || action === "instructions") return agentSetupCommand(rest, flags);
    if (action === "new-chat") {
      if (!reference || rest.length > 2) throw new CliError(USAGE, EXIT.usage);
      const target = await connection();
      const agent = await findAgent(target, reference);
      await request(target, "POST", `/v1/agents/${encodeURIComponent(agent.id)}/context/clear`);
      return {
        result: { agent, cleared: true },
        exitCode: EXIT.done,
        text: `${agent.name}: new chat started. The agent forgets the chat above; its setup stays.`,
      };
    }
    if (!reference || !value || rest.length > 3) throw new CliError(USAGE, EXIT.usage);
    /** @type {Record<string, string>} */
    let body;
    if (action === "set-account") body = { providerAccountId: value };
    else if (action === "set-model") {
      const effort = flags.get("--effort");
      const provider = flags.get("--provider");
      body = {
        model: value,
        ...(typeof effort === "string" ? { reasoningEffort: effort } : {}),
        ...(typeof provider === "string" ? { provider } : {}),
      };
    } else throw new CliError(USAGE, EXIT.usage);
    const target = await connection();
    const agent = await findAgent(target, reference);
    const updated = await request(target, "POST", `/v1/agents/${encodeURIComponent(agent.id)}/settings`, body);
    return {
      result: { agent: updated },
      exitCode: EXIT.done,
      text: `${updated.name}: ${updated.provider} ${updated.model} (${updated.reasoningEffort}), account ${updated.providerAccountId ?? "default"}.`,
    };
  }
  throw new CliError(USAGE, EXIT.usage);
}

/**
 * @param {Map<string, string | true>} flags
 * @param {string} name
 * @returns {string | undefined}
 */
function flagText(flags, name) {
  const value = flags.get(name);
  return typeof value === "string" ? value : undefined;
}

/** @param {string} value */
async function textOrStdin(value) {
  return value === "-" ? readStdin() : value;
}

/** @param {string} value */
function schedule(value) {
  try {
    const parsed = JSON.parse(value);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) return parsed;
  } catch {}
  throw new CliError(`--schedule must be a JSON object such as '{"kind":"daily","time":"09:00"}'.`, EXIT.usage);
}

/** @param {{ id: string, name: string }} agent */
const agentPath = (agent) => `/v1/agents/${encodeURIComponent(agent.id)}`;

/**
 * @param {string[]} rest
 * @param {Map<string, string | true>} flags
 * @returns {Promise<{ result: any, exitCode: number, text: string }>}
 */
async function agentSetupCommand(rest, flags) {
  const [action, reference, name] = rest;
  if (!reference) throw new CliError(USAGE, EXIT.usage);
  if (action === "create") {
    const description = flagText(flags, "--description");
    const task = flagText(flags, "--task");
    if (!name || rest.length > 3 || !description || task === undefined) throw new CliError(USAGE, EXIT.usage);
    const initialMessage = await textOrStdin(task);
    if (!initialMessage.trim()) throw new CliError("The task is empty.", EXIT.usage);
    const title = flagText(flags, "--title");
    const model = flagText(flags, "--model");
    const provider = flagText(flags, "--provider");
    const effort = flagText(flags, "--effort");
    const target = await connection();
    const parent = await findAgent(target, reference);
    const operationId = flagText(flags, "--id") ?? `cli-${randomUUID()}`;
    const body = {
      name,
      description,
      initialMessage,
      operationId,
      ...(title === undefined ? {} : { title }),
      ...(model === undefined ? {} : { model }),
      ...(provider === undefined ? {} : { provider }),
      ...(effort === undefined ? {} : { reasoningEffort: effort }),
    };
    const created = await request(target, "POST", `${agentPath(parent)}/agents`, body, CREATE_TIMEOUT_MS).catch(
      (error) => {
        if (!(error instanceof CliError) || !error.stale) throw error;
        throw new CliError(
          `${error.message} To try again without a second agent, add --id ${operationId}.`,
          error.exitCode,
        );
      },
    );
    const access = created.localScripts
      ? "Local scripts are on."
      : "Local scripts are off: turn them on in its settings to use it here.";
    return {
      result: { agent: created },
      exitCode: EXIT.done,
      text: `Created ${created.name} (${created.id}): ${created.provider} ${created.model}. ${access}`,
    };
  }
  if (rest.length > 2) throw new CliError(USAGE, EXIT.usage);
  const target = await connection();
  const agent = await findAgent(target, reference);
  if (action === "profile") {
    const body = Object.fromEntries(
      ["name", "title", "description"].flatMap((key) => {
        const value = flagText(flags, `--${key}`);
        return value === undefined ? [] : [[key, value]];
      }),
    );
    if (Object.keys(body).length === 0) throw new CliError(USAGE, EXIT.usage);
    const updated = await request(target, "POST", `${agentPath(agent)}/profile`, body);
    return {
      result: { agent: updated },
      exitCode: EXIT.done,
      text: `${updated.name}: ${updated.title || "no title"}. ${updated.description}`,
    };
  }
  const source = flagText(flags, "--set");
  if (source === undefined) {
    const file = await request(target, "GET", `${agentPath(agent)}/instructions`);
    return { result: { agent, instructions: file }, exitCode: EXIT.done, text: file.text };
  }
  const text = source === "-" ? await readStdin() : await readFile(source, "utf8").catch(() => null);
  if (text === null) throw new CliError(`Cannot read ${source}.`, EXIT.usage);
  const file = await request(target, "POST", `${agentPath(agent)}/instructions`, { text });
  return {
    result: { agent, instructions: file },
    exitCode: EXIT.done,
    text: `${agent.name}: ${file.fileName} saved (${file.text.length} characters).`,
  };
}

/**
 * @param {string[]} rest
 * @param {Map<string, string | true>} flags
 * @returns {Promise<{ result: any, exitCode: number, text: string }>}
 */
async function routineCommand(rest, flags) {
  const [action, reference, second] = rest;
  if (!reference) throw new CliError(USAGE, EXIT.usage);
  if (action === "list") {
    if (rest.length > 2) throw new CliError(USAGE, EXIT.usage);
    const target = await connection();
    const agent = await findAgent(target, reference);
    /** @type {Array<{ id: string, name: string, active: boolean }>} */
    const routines = await request(target, "GET", `${agentPath(agent)}/routines`);
    return {
      result: { agent, routines },
      exitCode: EXIT.done,
      text: routines.map((routine) => `${routine.id}\t${routine.active ? "on" : "paused"}\t${routine.name}`).join("\n"),
    };
  }
  if (!second || rest.length > 3) throw new CliError(USAGE, EXIT.usage);
  if (action === "delete") {
    const target = await connection();
    const agent = await findAgent(target, reference);
    await request(target, "POST", `${agentPath(agent)}/routines/${encodeURIComponent(second)}/delete`);
    return {
      result: { agent, deleted: second },
      exitCode: EXIT.done,
      text: `${agent.name}: routine ${second} deleted.`,
    };
  }
  const instruction = flagText(flags, "--instruction");
  const scheduleText = flagText(flags, "--schedule");
  if (action !== "create" && action !== "update") throw new CliError(USAGE, EXIT.usage);
  if (action === "create" && (instruction === undefined || scheduleText === undefined))
    throw new CliError(USAGE, EXIT.usage);
  if (flags.has("--pause") && flags.has("--resume")) throw new CliError(USAGE, EXIT.usage);
  /** @type {Record<string, unknown>} */
  const body = {
    ...(instruction === undefined ? {} : { instruction: await textOrStdin(instruction) }),
    ...(scheduleText === undefined ? {} : { schedule: schedule(scheduleText) }),
  };
  let path;
  if (action === "create") {
    const timezone = flagText(flags, "--timezone");
    Object.assign(body, {
      name: second,
      active: !flags.has("--paused"),
      ...(timezone === undefined ? {} : { timezone }),
    });
    path = "routines";
  } else {
    const name = flagText(flags, "--name");
    Object.assign(body, {
      ...(name === undefined ? {} : { name }),
      ...(flags.has("--pause") ? { active: false } : flags.has("--resume") ? { active: true } : {}),
    });
    if (Object.keys(body).length === 0) throw new CliError(USAGE, EXIT.usage);
    path = `routines/${encodeURIComponent(second)}`;
  }
  const target = await connection();
  const agent = await findAgent(target, reference);
  const routine = await request(target, "POST", `${agentPath(agent)}/${path}`, body);
  return {
    result: { agent, routine },
    exitCode: EXIT.done,
    text: `${agent.name}: routine ${routine.name} (${routine.id}) ${routine.active ? "on" : "paused"}.`,
  };
}

/**
 * @param {{ id: string, name: string }} agent
 * @param {{ id: string, status: string, state?: string, error?: string | null, answer?: string | null }} delivery
 */
function describeDelivery(agent, delivery) {
  if (delivery.state === "needs-person")
    return `${agent.name} waits for a person: answer in OpenBot, then run "openbot-cli status ${agent.id} ${delivery.id}".`;
  if (delivery.state === "timed-out")
    return `Timed out while ${agent.name} works (${delivery.status}). Delivery ${delivery.id} continues.`;
  if (delivery.status === "completed") return delivery.answer ?? `${agent.name} finished with no answer.`;
  if (ENDED.has(delivery.status))
    return `${agent.name}: ${delivery.status}${delivery.error ? `: ${delivery.error}` : ""}${delivery.answer ? `\n${delivery.answer}` : ""}`;
  return `${agent.name}: ${delivery.status}.`;
}

let json = false;
try {
  const { positional, flags } = parse(process.argv.slice(2));
  json = flags.has("--json");
  const { result, exitCode, text } = await main(positional, flags);
  process.stdout.write(json ? `${JSON.stringify({ ok: exitCode === EXIT.done, exitCode, ...result })}\n` : `${text}\n`);
  process.exitCode = exitCode;
} catch (error) {
  const exitCode = error instanceof CliError ? error.exitCode : EXIT.failed;
  const message = error instanceof Error ? error.message : String(error);
  if (json) process.stdout.write(`${JSON.stringify({ ok: exitCode === EXIT.done, exitCode, error: message })}\n`);
  else (exitCode === EXIT.done ? process.stdout : process.stderr).write(`${message}\n`);
  process.exitCode = exitCode;
}

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";
import { TypeSafeClient } from "@typesafe-ai/sdk";
import { detectOverride } from "./jev-router/policy.mjs";

const PORT = Number(process.env.JEVONIAN_PORT || 8787);
const HOST = process.env.JEVONIAN_HOST || "0.0.0.0";
const CONFIG_DIR = process.env.XDG_CONFIG_HOME
  ? join(process.env.XDG_CONFIG_HOME, "jevonian")
  : "/data/config/jevonian";
const CONFIG_PATH = join(CONFIG_DIR, "config.json");
const CREDS_PATH = join(CONFIG_DIR, "credentials.json");
const PUBLIC_DIR = join(import.meta.dirname, "public");
const SEEDED_JEV_KEY = process.env.JEV_API_KEY || process.env.TYPESAFE_API_KEY || "";

mkdirSync(CONFIG_DIR, { recursive: true });

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".json": "application/json; charset=utf-8",
  ".woff2": "font/woff2",
};

const logs = [];
function pushLog(entry) {
  logs.unshift({ id: crypto.randomUUID(), ts: new Date().toISOString(), ...entry });
  if (logs.length > 500) logs.length = 500;
}

function readJson(path, fallback) {
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch {
    return fallback;
  }
}

function writeJson(path, value) {
  mkdirSync(CONFIG_DIR, { recursive: true });
  writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

function readCredKey(channel) {
  const creds = readJson(CREDS_PATH, {});
  const entry = creds[`brain:${channel}`];
  return entry?.apiKey || SEEDED_JEV_KEY;
}

async function readBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  if (!chunks.length) return {};
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    return {};
  }
}

function sendJson(res, status, data) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(data));
}

function activeWindowForConfig(config) {
  const windows = config?.routing?.schedule?.windows || [];
  const tz = config?.routing?.schedule?.timezone || "Asia/Bangkok";
  const now = new Date();
  let minutes;
  try {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: tz,
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).formatToParts(now);
    const h = Number(parts.find((p) => p.type === "hour")?.value ?? now.getHours()) % 24;
    const m = Number(parts.find((p) => p.type === "minute")?.value ?? now.getMinutes());
    minutes = h * 60 + m;
  } catch {
    minutes = now.getHours() * 60 + now.getMinutes();
  }
  for (const w of windows) {
    const [sh, sm] = String(w.start || "00:00").split(":").map(Number);
    const [eh, em] = String(w.end || "00:00").split(":").map(Number);
    const s = sh * 60 + sm;
    const e = eh * 60 + em;
    if (s < e ? minutes >= s && minutes < e : minutes >= s || minutes < e) return w;
  }
  return null;
}

function classifyPromptLocally(prompt = "") {
  const override = detectOverride(prompt);
  const text = String(prompt || "").toLowerCase();
  const isHeavy =
    override === "opus" ||
    override === "fable" ||
    text.length > 280 ||
    /\b(architect|refactor|debug|race condition|migration|typescript|docker|benchmark|analyze|multi-step|implement|build)\b/.test(
      text,
    );
  let task = "chat";
  if (/\b(plan|design|architecture|spec|roadmap|strategy)\b/.test(text)) task = "plan";
  else if (/\b(fix|implement|write|edit|code|run|build|deploy|test|debug|refactor|create)\b/.test(text))
    task = "execute";
  else if (/\b(summarize|title|classify|translate|format|extract|json|short)\b/.test(text)) task = "utility";

  return {
    task,
    workload: isHeavy ? "heavy" : "lightweight",
    confidence: 0.86,
    override,
    source: "jev-router-policy",
  };
}

async function evaluateDecision(input) {
  const prompt = String(input.prompt || "");
  const channel = input.channel || "typesafe";
  const model = input.model || "jev-latest";
  const baseUrl = input.baseUrl || "https://api.typesafe.ai/v1/systemone";
  const protocol = input.protocol || "systemone";
  const apiKey = input.apiKey || readCredKey(channel);
  const started = Date.now();

  if (channel === "typesafe" && protocol === "systemone" && apiKey && baseUrl.includes("typesafe.ai")) {
    try {
      const client = new TypeSafeClient({
        apiKey,
        timeout: Number(input.timeoutMs || 2500),
        retry: { maxRetries: 1, backoffInitialMs: 100, backoffMaxMs: 250 },
        logLevel: "warn",
      });
      const reqPayload = {
        state: { request: prompt },
        questions: {
          route: {
            type: "choice",
            instructions: "Classify the user's request category.",
            criteria: {
              chat: "Casual conversation or short direct Q&A",
              utility: "Summarization, formatting, translation, or utility transform",
              plan: "Architecture, design, planning, or deep review",
              execute: "Code implementation, debugging, or multi-step execution",
            },
          },
          workload: {
            type: "choice",
            instructions: "Classify required compute and reasoning weight.",
            criteria: {
              lightweight: "Fast, simple, low-complexity request",
              heavy: "Complex, multi-file, architectural, or deep analysis request",
            },
          },
        },
      };
      const result = await client.systemOne(reqPayload);
      const ans = result?.answers?.route;
      const wl = result?.answers?.workload;
      const decision = {
        choice: ans?.choice || classifyPromptLocally(prompt).task,
        workload: wl?.choice || classifyPromptLocally(prompt).workload,
        confidence: typeof ans?.confidence === "number" ? ans.confidence : 0.88,
        source: "typesafe-systemone",
        ms: Date.now() - started,
      };
      pushLog({ channel, model, prompt: prompt.slice(0, 140), decision });
      return decision;
    } catch (err) {
      const fallback = classifyPromptLocally(prompt);
      pushLog({ channel, model, prompt: prompt.slice(0, 140), error: err.message, fallback });
      return {
        choice: fallback.task,
        workload: fallback.workload,
        confidence: fallback.confidence,
        source: "jev-router-fallback",
        detail: err.message,
        ms: Date.now() - started,
      };
    }
  }

  const local = classifyPromptLocally(prompt);
  pushLog({ channel, model, prompt: prompt.slice(0, 140), decision: local });
  return {
    choice: local.task,
    workload: local.workload,
    confidence: local.confidence,
    source: `${channel}-router`,
    ms: Date.now() - started,
  };
}

function serveStatic(res, pathname) {
  const cleanPath = pathname === "/" ? "/index.html" : pathname;
  const full = normalize(join(PUBLIC_DIR, cleanPath));
  if (!full.startsWith(PUBLIC_DIR) || !existsSync(full)) {
    const index = join(PUBLIC_DIR, "index.html");
    if (existsSync(index)) {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(readFileSync(index));
      return;
    }
    res.writeHead(404);
    res.end("Not found");
    return;
  }
  const ext = extname(full);
  res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
  res.end(readFileSync(full));
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
  const path = url.pathname;

  if (path === "/health" || path === "/health/ready") {
    const cfg = readJson(CONFIG_PATH, {});
    return sendJson(res, 200, {
      ok: true,
      service: "jevonian-router",
      jevApiKeyConfigured: Boolean(SEEDED_JEV_KEY),
      activeWindow: activeWindowForConfig(cfg),
    });
  }

  if (path === "/api/state" || path === "/api/tiers") {
    const cfg = readJson(CONFIG_PATH, {});
    return sendJson(res, 200, {
      config: cfg,
      schedule: { activeWindow: activeWindowForConfig(cfg) },
      brains: cfg?.routing?.brains || [],
      routings: cfg?.routing?.routings || [],
      logsCount: logs.length,
    });
  }

  if (path === "/api/routing" && (req.method === "PUT" || req.method === "POST")) {
    const body = await readBody(req);
    const cfg = readJson(CONFIG_PATH, {});
    const updated = { ...cfg, routing: { ...(cfg.routing || {}), ...body } };
    writeJson(CONFIG_PATH, updated);
    return sendJson(res, 200, { ok: true, config: updated });
  }

  if (path === "/api/brains") {
    const cfg = readJson(CONFIG_PATH, {});
    if (req.method === "GET") return sendJson(res, 200, { brains: cfg?.routing?.brains || [] });
    const body = await readBody(req);
    const brains = [...(cfg?.routing?.brains || []), body];
    const updated = { ...cfg, routing: { ...(cfg.routing || {}), brains } };
    writeJson(CONFIG_PATH, updated);
    return sendJson(res, 200, { brains });
  }

  if (path === "/api/brain/test" && req.method === "POST") {
    const body = await readBody(req);
    const result = await evaluateDecision({ ...body, prompt: body.prompt || "Test health classification request" });
    return sendJson(res, 200, { ok: true, ...result });
  }

  if (path === "/api/v1/decide" && req.method === "POST") {
    const body = await readBody(req);
    const result = await evaluateDecision(body);
    return sendJson(res, 200, result);
  }

  if (path === "/api/logs") {
    return sendJson(res, 200, { logs, total: logs.length });
  }

  if (path === "/api/stats") {
    return sendJson(res, 200, { requests: logs.length, errors: logs.filter((l) => l.error).length });
  }

  serveStatic(res, path);
});

server.listen(PORT, HOST, () => {
  console.log(`[jevonian-router] listening on http://${HOST}:${PORT} (JEV key=${SEEDED_JEV_KEY.slice(0, 12)}...)`);
});

import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import type { Server } from "node:http";
import { createServer } from "node:http";
import { resolve } from "node:path";
import { createOpenBotLogger } from "@openbot/logging";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { checkMiniMaxApiKey, readMiniMaxUsage } from "../src/backend/minimax-usage";
import { decodeAccountRateLimitsReadResult } from "../src/backend/protocol";

const OUT = resolve(import.meta.dirname, "../.openbot-build/minimax-usage-e2e");

const logger = createOpenBotLogger("minimax-usage-e2e");

const envWith = (overrides: Record<string, string>): NodeJS.ProcessEnv => ({ ...process.env, ...overrides });

const FIXTURE = {
  model_remains: [
    {
      model_name: "general",
      current_interval_used_percent: "8%",
      current_interval_total_percent: "100%",
      current_interval_status: 1,
      end_time: 1796731215319,
      remains_time: 1553506,
      current_weekly_used_percent: "19%",
      current_weekly_total_percent: "100%",
      current_weekly_status: 1,
      weekly_end_time: 1797274352477,
      weekly_remains_time: 544690664,
    },
  ],
  base_resp: { status_code: 0, status_msg: "success" },
};

const NO_LIMIT = {
  model_remains: [
    {
      model_name: "general",
      current_interval_used_percent: "0%",
      current_interval_status: 3,
      end_time: 1796731215319,
      current_weekly_used_percent: "0%",
      current_weekly_status: 3,
      weekly_end_time: 1797274352477,
    },
  ],
  base_resp: { status_code: 0, status_msg: "success" },
};

let served: "fixture" | "no-limit" | "unauthorized" = "fixture";

interface TestServer {
  server: Server;
  url: string;
}

function startServer(): Promise<TestServer> {
  return new Promise((resolvePromise) => {
    const server = createServer((request, response) => {
      const auth = request.headers.authorization;
      response.setHeader("content-type", "application/json");
      if (auth !== "Bearer sk-test") {
        response.statusCode = 401;
        response.end(JSON.stringify({ base_resp: { status_code: 1016 } }));
        return;
      }
      response.statusCode = 200;
      response.end(JSON.stringify(served === "fixture" ? FIXTURE : NO_LIMIT));
    });
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      assert.ok(address && typeof address === "object");
      resolvePromise({ server, url: `http://127.0.0.1:${address.port}` });
    });
  });
}

const results: { reading?: string; noLimit?: string; missingKey?: string; checkKey?: string } = {};

const { server, url } = await startServer();
try {
  const reading = await runCauseEffect(
    readMiniMaxUsage(envWith({ MCODE_PROVIDER_API_KEY: "sk-test", MINIMAX_API_BASE_URL: url })),
  );
  const decoded = decodeAccountRateLimitsReadResult(reading);
  assert.equal(decoded.rateLimits?.limitId, "minimax");
  assert.equal(decoded.rateLimits?.primary?.usedPercent, 8);
  assert.equal(decoded.rateLimits?.primary?.windowDurationMins, 300);
  assert.equal(decoded.rateLimits?.primary?.resetsAt, 1796731215319 / 1000);
  assert.equal(decoded.rateLimits?.secondary?.usedPercent, 19);
  assert.equal(decoded.rateLimits?.secondary?.windowDurationMins, 10_080);
  results.reading = "ok";

  served = "no-limit";
  const unlimited = decodeAccountRateLimitsReadResult(
    await runCauseEffect(readMiniMaxUsage(envWith({ MCODE_PROVIDER_API_KEY: "sk-test", MINIMAX_API_BASE_URL: url }))),
  );
  assert.equal(unlimited.rateLimits, null);
  results.noLimit = "ok";

  served = "fixture";
  const withoutKey = decodeAccountRateLimitsReadResult(
    await runCauseEffect(readMiniMaxUsage(envWith({ MINIMAX_API_BASE_URL: url }))),
  );
  assert.equal(withoutKey.rateLimits, null);
  results.missingKey = "ok";

  served = "fixture";
  process.env.MINIMAX_API_BASE_URL = url;
  try {
    const valid = await runCauseEffect(checkMiniMaxApiKey("sk-test"));
    assert.equal(valid, true);
    const invalid = await runCauseEffect(checkMiniMaxApiKey("sk-wrong"));
    assert.equal(invalid, false);
  } finally {
    delete process.env.MINIMAX_API_BASE_URL;
  }
  results.checkKey = "ok";
} finally {
  server.close();
}

await mkdir(OUT, { recursive: true });
await writeFile(resolve(OUT, "report.json"), `${JSON.stringify(results, null, 2)}\n`);
logger.info("minimax-usage-e2e: ok");

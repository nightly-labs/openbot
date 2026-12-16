import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { AgentSummary, VoiceLiveEvent } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import { LiveVoice } from "../src/backend/agent/live-voice";
import { CodexAppServerClient } from "../src/backend/app-server-client";
import { resolveCodexCli } from "../src/backend/cli";
import { runCauseEffect } from "../src/backend/effect-boundary";

const OUT = resolve(import.meta.dirname, "../.openbot-build/live-voice-model-provider-e2e");
const OPENAI_KEY = "sk-openbot-live-voice-e2e";
const PROVIDER_KEY = "provider-openbot-live-voice-e2e";
const ANSWER_SDP = "v=0\r\no=- 0 0 IN IP4 127.0.0.1\r\ns=-\r\nt=0 0\r\n";
const OFFER_SDP = "v=0\r\no=- 1 1 IN IP4 127.0.0.1\r\ns=-\r\nt=0 0\r\n";
const OUTCOME_TIMEOUT_MS = 45_000;

const agent = {
  id: "live-voice-provider-agent",
  name: "Voice provider",
  title: "",
  description: "",
  notifications: false,
  provider: "claude",
  model: "claude-opus-5-5",
  reasoningEffort: "low",
  threadId: "live-voice-provider-chat",
  workspacePath: "",
  preview: "",
  updatedAt: null,
  avatarSeed: "live-voice-provider",
  avatarHue: null,
  avatarUrl: null,
} satisfies AgentSummary;

interface RealtimeServer {
  readonly url: string;
  readonly calls: string[];
  readonly joins: { readonly callId: string; readonly accepted: boolean }[];
  readonly joined: Promise<void>;
  stop(): void;
}

function realtimeServer(name: string, key: string): RealtimeServer {
  const calls: string[] = [];
  const joins: { callId: string; accepted: boolean }[] = [];
  const issued = new Set<string>();
  const { promise: joined, resolve: markJoined } = Promise.withResolvers<void>();
  const server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch(request, bun) {
      const url = new URL(request.url);
      const callId = url.searchParams.get("call_id") ?? url.pathname.split("/").at(-1) ?? "";
      if (request.headers.get("upgrade")?.toLowerCase() === "websocket") {
        const accepted = issued.has(callId) && request.headers.get("authorization") === `Bearer ${key}`;
        joins.push({ callId, accepted });
        if (accepted && bun.upgrade(request, { data: undefined })) return undefined;
        return new Response("Unauthorized", { status: 401 });
      }
      if (request.method === "POST" && /\/(?:realtime\/calls|live)$/.test(url.pathname)) {
        const id = `rtc_${name}${calls.length + 1}`;
        calls.push(id);
        issued.add(id);
        return new Response(ANSWER_SDP, {
          status: 201,
          headers: { "content-type": "application/sdp", location: `/v1/realtime/calls/${id}` },
        });
      }
      return new Response("Not found", { status: 404 });
    },
    websocket: {
      open: () => markJoined(),
      message: () => undefined,
    },
  });
  return { url: `http://127.0.0.1:${server.port}/v1`, calls, joins, joined, stop: () => server.stop(true) };
}

type Realtime = "openai" | "provider";

async function runScenario(executable: string, name: string, realtime: Realtime) {
  const openai = realtimeServer("openai", OPENAI_KEY);
  const provider = realtimeServer("provider", PROVIDER_KEY);
  const expected = realtime === "openai" ? openai : provider;
  const other = realtime === "openai" ? provider : openai;
  const home = await mkdtemp(join(tmpdir(), "openbot-live-voice-provider-e2e-"));
  await writeFile(
    join(home, "config.toml"),
    [
      'model = "provider-model"',
      'model_provider = "custom"',
      'cli_auth_credentials_store = "file"',
      `openai_base_url = "${openai.url}"`,
      `experimental_realtime_ws_base_url = "${expected.url}"`,
      "[model_providers.custom]",
      'name = "OpenAI-compatible provider"',
      `base_url = "${provider.url}"`,
      'env_key = "PROVIDER_KEY"',
      'wire_api = "responses"',
      "",
    ].join("\n"),
  );
  await writeFile(join(home, "auth.json"), `${JSON.stringify({ OPENAI_API_KEY: OPENAI_KEY })}\n`);

  const client = new CodexAppServerClient(executable, 30_000, { CODEX_HOME: home, PROVIDER_KEY });
  const events: VoiceLiveEvent[] = [];
  const { promise: ended, resolve: markEnded } = Promise.withResolvers<VoiceLiveEvent>();
  const voice = new LiveVoice({
    agent: () => agent,
    relay: () => Effect.succeed({ client, model: "provider-model", effort: "low" }),
    prepare: () => Effect.void,
    send: () => Effect.fail({ cause: new Error("This test sends no requests to the agent.") }),
    reply: () => null,
    turn: () => null,
    busy: () => false,
    answer: () => null,
    summarize: () => Effect.fail({ cause: new Error("This test makes no summaries.") }),
    emit: (event) => {
      events.push(event);
      if (event.type === "ended") markEnded(event);
    },
    redact: (text) => text,
    redactForAgent: (text) => text,
    otherAccounts: () => false,
  });

  let outcome: "joined" | "ended" | "timeout" = "timeout";
  try {
    const session = await Effect.runPromise(voice.start({ agentId: agent.id, sdp: OFFER_SDP }, null));
    assert.equal(session.sdp, ANSWER_SDP);
    outcome = await Promise.race([
      expected.joined.then(() => "joined" as const),
      ended.then(() => "ended" as const),
      new Promise<"timeout">((done) => setTimeout(() => done("timeout"), OUTCOME_TIMEOUT_MS).unref()),
    ]);
    const early = events.find((event) => event.type === "ended");
    assert.equal(outcome, "joined", `${name}: live voice ended before it joined the call: ${JSON.stringify(early)}`);
    assert.deepEqual(other.calls, [], `${name}: the call went to the wrong server`);
    assert.deepEqual(other.joins, [], `${name}: the sideband went to the wrong server`);
    assert.equal(expected.calls.length, 1);
    assert.deepEqual(expected.joins, [{ callId: expected.calls[0], accepted: true }]);
    await Effect.runPromise(voice.stop(session.sessionId));
    assert.deepEqual(await ended, { type: "ended", sessionId: session.sessionId, error: null });
  } finally {
    await Effect.runPromise(voice.dispose());
    openai.stop();
    provider.stop();
    await rm(home, { recursive: true, force: true });
    report.push({
      name,
      realtime,
      outcome,
      callsToOpenAI: openai.calls.length,
      callsToProvider: provider.calls.length,
      sidebandJoins: { openai: openai.joins, provider: provider.joins },
      events,
    });
  }
}

await rm(OUT, { recursive: true, force: true });
await mkdir(OUT, { recursive: true });
const cli = await runCauseEffect(resolveCodexCli());
const report: unknown[] = [];
try {
  await runScenario(cli.executable, "custom model provider, OpenAI realtime", "openai");
  await runScenario(cli.executable, "custom realtime gateway", "provider");
} finally {
  await writeFile(
    join(OUT, "report.json"),
    `${JSON.stringify({ codexVersion: cli.version, scenarios: report }, null, 2)}\n`,
  );
}

process.stdout.write(`Live voice model provider e2e passed: ${join(OUT, "report.json")}\n`);

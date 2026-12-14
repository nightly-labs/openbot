import assert from "node:assert/strict";
import { mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { isAgentProvider, isKnownAgentProvider } from "@openbot/contracts/agent-providers";
import type { ConversationMessage, OpenBotDesktopApi } from "@openbot/contracts/ipc";
import { createOpenBotLogger } from "@openbot/logging";
import type { Page } from "playwright-core";
import { assertMutationAllowed, connectToDevApp } from "./dev-automation/cdp-client";
import { type DevInstanceRecord, readDevInstanceRecords } from "./dev-automation/instance-registry";

declare global {
  interface Window {
    openbot: OpenBotDesktopApi;
    voiceMessageAudioE2E?: { arm: () => void };
    voiceMessageFirstText?: Record<string, string>;
    voiceMessageFirstTextStop?: () => void;
  }
}

const OUT = resolve(import.meta.dirname, "../.openbot-build/voice-message-audio");
const AGENT = "Research";
const AGENT_ID = "research";
const runtimeArgument = process.argv.find((argument) => argument.startsWith("--runtime="))?.slice("--runtime=".length);
const [runtimeProvider = "antigravity", runtimeModel = "gemini-4-carbon"] = runtimeArgument?.split(":") ?? [];
assert.ok(isAgentProvider(runtimeProvider), `${runtimeProvider} is not a known provider.`);
const HEARING_RUNTIME = { provider: runtimeProvider, model: runtimeModel, reasoningEffort: "low" } as const;
const QUESTION = "What is the capital of France? Answer with one word.";
const ANSWER = /paris/iu;
const TRANSCRIPT = /france/iu;
const TURN_TIMEOUT_MS = 180_000;
const POLL_MS = 50;
const benchArgument = process.argv.find((argument) => argument.startsWith("--bench="));
const BENCH_TRIALS = benchArgument ? Number(benchArgument.slice("--bench=".length)) : 0;
const OLD_PATH_ONLY = process.argv.includes("--old-path-only");

interface Check {
  name: string;
  passed: boolean;
  detail: unknown;
}

interface AudioTurn {
  phases: string[];
  spoke: boolean;
  error: string | null;
  userSeenMs: number | null;
  firstReplyMs: number | null;
  transcriptMs: number | null;
  userTextAtFirstReply: string | null;
  userTextWhenSent: string | null;
  userText: string | null;
  reply: string | null;
  recording: { name: string; mimeType: string; size: number } | null;
  recordingUrl: string | null;
  hasPlayer: boolean;
}

const records = readDevInstanceRecords().filter((record) => resolve(record.projectRoot) === resolve(process.cwd()));
const hostRecord = records.find((record) => record.service === "app");
const clientRecord = records.find((record) => record.service === "test-client");
assert.ok(hostRecord && clientRecord, "Start `bun run dev:test-client` for this worktree first.");
for (const record of [hostRecord, clientRecord])
  assertMutationAllowed({
    command: "voice-message-audio-e2e",
    allowMutations: process.argv.includes("--allow-mutations"),
    instanceNamed: true,
    target: record.instanceId,
  });

const logger = createOpenBotLogger("voice-message-audio-e2e");
const connect = (record: DevInstanceRecord) =>
  connectToDevApp(record.remoteDebuggingPort, logger, {
    expectedRendererPort: record.rendererPort,
    ownerPid: record.pid,
  });
const hostSession = await connect(hostRecord);
const clientSession = await connect(clientRecord);
const host = hostSession.page;
const client = clientSession.page;
for (const page of [host, client]) page.setDefaultTimeout(30_000);

mkdirSync(OUT, { recursive: true });
const checks: Check[] = [];
const report: {
  checks: Check[];
  local?: AudioTurn;
  remote?: AudioTurn;
  bench?: unknown;
  oldPath?: AudioTurn;
} = { checks };
const check = (name: string, passed: boolean, detail: unknown = null) => {
  checks.push({ name, passed, detail });
  logger.info(`${passed ? "Passed" : "Failed"}: ${name}.`);
};

async function useOpenMicrophone(page: Page): Promise<void> {
  const changed = await page.evaluate(() => {
    if (window.localStorage.getItem("openbot:voice-talk-mode") === "open") return false;
    window.localStorage.setItem("openbot:voice-talk-mode", "open");
    return true;
  });
  if (!changed) return;
  await page.reload();
  await page.waitForFunction(() => typeof window.openbot?.agent?.listAgents === "function");
}

async function installMicrophone(page: Page): Promise<void> {
  await page.evaluate(async (text) => {
    const speech = await window.openbot.voice.speak({ text, language: "en" });
    const context = new AudioContext();
    const samples = new Int16Array(speech.pcm.buffer, speech.pcm.byteOffset, speech.pcm.byteLength / 2);
    const buffer = context.createBuffer(1, samples.length, speech.sampleRate);
    const channel = buffer.getChannelData(0);
    for (let index = 0; index < samples.length; index += 1) channel[index] = (samples[index] ?? 0) / 32_768;
    let armed = false;
    navigator.mediaDevices.getUserMedia = async () => {
      await context.resume();
      const destination = context.createMediaStreamDestination();
      if (armed) {
        armed = false;
        const source = context.createBufferSource();
        source.buffer = buffer;
        source.connect(destination);
        source.start(context.currentTime + 0.8);
      }
      return destination.stream;
    };
    window.voiceMessageAudioE2E = {
      arm: () => {
        armed = true;
      },
    };
  }, QUESTION);
}

async function openAgent(page: Page): Promise<void> {
  await page.getByRole("button", { name: new RegExp(`^${AGENT},`) }).click();
  await page.getByRole("heading", { name: AGENT, level: 1 }).waitFor();
}

async function dismissNotifications(page: Page): Promise<void> {
  const notNow = page.getByRole("region", { name: /^Notifications/ }).getByRole("button", { name: "Not now" });
  if (!(await notNow.count())) return;
  await notNow.first().click();
  await notNow.first().waitFor({ state: "detached" });
}

async function closeVoicePill(page: Page): Promise<void> {
  await dismissNotifications(page);
  const pill = page.locator(".voice-pill-dock");
  if (!(await pill.count())) return;
  await pill.getByRole("button", { name: "End voice conversation", exact: true }).click();
  await pill.waitFor({ state: "detached" });
}

async function openVoicePill(page: Page): Promise<void> {
  await closeVoicePill(page);
  await page.evaluate(() => window.voiceMessageAudioE2E?.arm());
  await page.getByRole("button", { name: "Add to prompt", exact: true }).click();
  await page.getByRole("menuitem", { name: "Voice", exact: true }).click();
  await page.locator(".voice-pill-dock").waitFor();
}

const pillState = (page: Page) =>
  page.evaluate(() => {
    const pill = document.querySelector(".voice-pill-dock");
    return {
      phase: pill?.querySelector(".voice-pill-phase")?.textContent?.trim() ?? null,
      error: pill?.querySelector(".voice-pill-error")?.textContent?.trim() ?? null,
    };
  });

const latestMessages = (page: Page, scope: string): Promise<ConversationMessage[]> =>
  page.evaluate(
    async ({ agentId, scope }) =>
      (await window.openbot.agent.readConversationPage({ agentId, anchor: { type: "latest" }, limit: 20 }, scope))
        .messages,
    { agentId: AGENT_ID, scope },
  );

const isReply = (message: ConversationMessage) =>
  (message.author === "assistant" || message.author === "agent") && message.text.trim().length > 0;

const watchFirstUserText = (page: Page, scope: string) =>
  page.evaluate(
    ({ agentId, scope }) => {
      window.voiceMessageFirstTextStop?.();
      const seen: Record<string, string> = {};
      window.voiceMessageFirstText = seen;
      const record = (messages: readonly ConversationMessage[]) => {
        for (const message of messages) {
          if (message.author === "user" && !(message.id in seen)) seen[message.id] = message.text;
        }
      };
      window.voiceMessageFirstTextStop = window.openbot.agent.onEvent((event) => {
        if (event.type === "conversation-page" && event.page.agentId === agentId) record(event.page.messages);
        if (event.type === "conversation-invalidated" && event.agentId === agentId) {
          void window.openbot.agent
            .readConversationPage({ agentId, anchor: { type: "latest" }, limit: 5 }, scope)
            .then((page) => record(page.messages));
        }
      });
    },
    { agentId: AGENT_ID, scope },
  );

const firstUserText = (page: Page, messageId: string) =>
  page.evaluate((id) => window.voiceMessageFirstText?.[id] ?? null, messageId);

async function audioTurn(page: Page, scope: string): Promise<AudioTurn> {
  await watchFirstUserText(page, scope);
  const before = new Set((await latestMessages(page, scope)).map((message) => message.id));
  await openVoicePill(page);
  const phases: string[] = [];
  let spoke = false;
  let listeningAgain = false;
  let error: string | null = null;
  let endedAt: number | null = null;
  let userSeenMs: number | null = null;
  let firstReplyMs: number | null = null;
  let transcriptMs: number | null = null;
  let userTextAtFirstReply: string | null = null;
  let user: ConversationMessage | undefined;
  let reply: ConversationMessage | undefined;
  const started = Date.now();
  while (Date.now() - started < TURN_TIMEOUT_MS) {
    const state = listeningAgain ? { phase: "Listening", error: null } : await pillState(page);
    const now = Date.now();
    const label = `${state.phase}${state.error ? ` | ${state.error}` : ""}`;
    if (phases.at(-1)?.endsWith(label) !== true) phases.push(`${now - started}ms ${label}`);
    if (endedAt === null && state.phase !== null && state.phase !== "Listening") endedAt = now;
    if (state.phase === "Speaking") spoke = true;
    if (spoke && state.phase === "Listening") listeningAgain = true;
    if (state.error) {
      error = state.error;
      break;
    }
    const fresh = (await latestMessages(page, scope)).filter((message) => !before.has(message.id));
    const userNow = fresh.find((message) => message.author === "user") ?? user;
    user = userNow;
    const since = endedAt ?? now;
    if (userNow && userSeenMs === null) userSeenMs = now - since;
    const replyNow = userNow
      ? fresh.find((message) => isReply(message) && message.createdAt >= userNow.createdAt)
      : undefined;
    if (replyNow) reply = replyNow;
    if (replyNow && firstReplyMs === null) {
      firstReplyMs = now - since;
      userTextAtFirstReply = user?.text ?? null;
    }
    if (user && transcriptMs === null && TRANSCRIPT.test(user.text)) transcriptMs = now - since;
    if (listeningAgain && transcriptMs !== null && reply?.status === "completed") break;
    await page.waitForTimeout(POLL_MS);
  }
  await closeVoicePill(page);
  const mine = page.getByRole("article", { name: new RegExp(`^Message from (?!${AGENT}$)`) }).last();
  const hasPlayer = (await mine.getByRole("button", { name: "Play voice message", exact: true }).count()) > 0;
  const finalMessages = await latestMessages(page, scope);
  const userId = user?.id;
  const replyId = reply?.id;
  const finalUser = finalMessages.find((message) => message.id === userId);
  const finalReply = finalMessages.find((message) => message.id === replyId);
  const recording = finalUser?.voiceRecording ?? null;
  return {
    phases,
    spoke,
    error,
    userSeenMs,
    firstReplyMs,
    transcriptMs,
    userTextAtFirstReply,
    userTextWhenSent: userId ? await firstUserText(page, userId) : null,
    userText: finalUser?.text ?? null,
    reply: finalReply?.text ?? null,
    recording: recording && { name: recording.name, mimeType: recording.mimeType, size: recording.size },
    recordingUrl: recording?.previewUrl ?? null,
    hasPlayer,
  };
}

function checkAudioTurn(label: string, turn: AudioTurn): void {
  check(`${label}: the reply is read aloud`, turn.spoke && turn.error === null, turn.phases);
  check(
    `${label}: the recording is sent as voice.wav`,
    turn.recording?.name === "voice.wav" && turn.recording.mimeType === "audio/wav",
    turn.recording,
  );
  check(`${label}: the spoken message shows a player`, turn.hasPlayer);
  check(
    `${label}: the message is sent with the transcript and the recording together`,
    turn.userTextWhenSent !== null && TRANSCRIPT.test(turn.userTextWhenSent) && turn.recording !== null,
    { userTextWhenSent: turn.userTextWhenSent, firstReplyMs: turn.firstReplyMs },
  );
  check(`${label}: the agent answers the question`, turn.reply !== null && ANSWER.test(turn.reply), turn.reply);
}

function draftEntries(record: DevInstanceRecord): string[] {
  const directory = join(homedir(), "Library", "Application Support", record.profile, "attachment-drafts");
  try {
    return readdirSync(directory);
  } catch {
    return [];
  }
}

async function textTurnMs(page: Page): Promise<{ firstReplyMs: number | null; reply: string | null }> {
  const before = new Set((await latestMessages(page, "local")).map((message) => message.id));
  const started = Date.now();
  await page.evaluate(({ agentId, text }) => window.openbot.agent.sendMessage({ agentId, text }, "local"), {
    agentId: AGENT_ID,
    text: QUESTION,
  });
  let firstReplyMs: number | null = null;
  let replyId: string | null = null;
  while (Date.now() - started < TURN_TIMEOUT_MS) {
    const fresh = (await latestMessages(page, "local")).filter((message) => !before.has(message.id));
    const reply = fresh.find(isReply);
    if (reply && firstReplyMs === null) {
      firstReplyMs = Date.now() - started;
      replyId = reply.id;
    }
    if (reply?.status === "completed") return { firstReplyMs, reply: reply.text };
    await page.waitForTimeout(POLL_MS);
  }
  const last = (await latestMessages(page, "local")).find((message) => message.id === replyId);
  return { firstReplyMs, reply: last?.text ?? null };
}

async function transcribeMs(page: Page, url: string): Promise<{ ms: number; text: string }> {
  return page.evaluate(async (target) => {
    const audio = new Uint8Array(await (await fetch(target)).arrayBuffer());
    const started = performance.now();
    const { text } = await window.openbot.voice.transcribe({ audio });
    return { ms: Math.round(performance.now() - started), text };
  }, url);
}

const median = (values: number[]) => {
  const sorted = [...values].sort((left, right) => left - right);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length === 0
    ? null
    : sorted.length % 2
      ? (sorted[middle] ?? null)
      : ((sorted[middle - 1] ?? 0) + (sorted[middle] ?? 0)) / 2;
};

const original = (await host.evaluate(() => window.openbot.agent.listAgents("local"))).find(
  (agent) => agent.id === AGENT_ID,
);
assert.ok(original, `The host has no agent ${AGENT_ID}.`);
const originalProvider = original.provider;
assert.ok(isKnownAgentProvider(originalProvider), `The agent ${AGENT_ID} has no known provider.`);
await host.waitForFunction(
  async (runtime) =>
    (await window.openbot.agent.listModels("local")).some(
      (model) => model.provider === runtime.provider && model.id === runtime.model,
    ),
  HEARING_RUNTIME,
  { timeout: 60_000, polling: 1_000 },
);
const restoreAgent = () =>
  host.evaluate(
    ({ agentId, provider, model, reasoningEffort }) =>
      window.openbot.agent.updateAgent({ agentId, provider, model, reasoningEffort }, "local"),
    {
      agentId: AGENT_ID,
      provider: originalProvider,
      model: original.model,
      reasoningEffort: original.reasoningEffort,
    },
  );

const originalVoiceAudio = await host.evaluate(() => window.openbot.hostAdmin.getVoiceAudio("local"));
const setVoiceAudio = (enabled: boolean) =>
  host.evaluate((change) => window.openbot.hostAdmin.setVoiceAudio(change, "local"), {
    provider: HEARING_RUNTIME.provider,
    enabled,
  });
const hostHears = async () =>
  (await host.evaluate(() => window.openbot.agent.listModels("local"))).some(
    (model) => model.provider === HEARING_RUNTIME.provider && model.id === HEARING_RUNTIME.model && model.hearsAudio,
  );
const useHearingRuntime = () =>
  host.evaluate(({ agentId, runtime }) => window.openbot.agent.updateAgent({ agentId, ...runtime }, "local"), {
    agentId: AGENT_ID,
    runtime: HEARING_RUNTIME,
  });

async function checkOldPath(): Promise<void> {
  await useHearingRuntime();
  const off = await setVoiceAudio(false);
  const hears = await hostHears();
  check(
    "old path: with the switch off, the provider is not enabled and the model does not hear audio",
    off.available.includes(HEARING_RUNTIME.provider) && !off.enabled.includes(HEARING_RUNTIME.provider) && !hears,
    { off, hears },
  );
  await openAgent(host);
  const turn = await audioTurn(host, "local");
  report.oldPath = turn;
  check(
    "old path: the message is sent with the transcript",
    turn.userTextWhenSent !== null && TRANSCRIPT.test(turn.userTextWhenSent),
    { userTextWhenSent: turn.userTextWhenSent, recording: turn.recording },
  );
  check("old path: the agent answers", turn.reply !== null && ANSWER.test(turn.reply), turn.reply);
}

try {
  await useOpenMicrophone(host);
  await useOpenMicrophone(client);
  await installMicrophone(host);
  await installMicrophone(client);
  if (OLD_PATH_ONLY) await checkOldPath();
  else await checkHearingPath(clientRecord);
} finally {
  await setVoiceAudio(originalVoiceAudio.enabled.includes(HEARING_RUNTIME.provider)).catch((error: unknown) =>
    logger.error("Could not restore the voice audio setting.", { error: String(error) }),
  );
  await restoreAgent().catch((error: unknown) =>
    logger.error("Could not restore the agent runtime.", { error: String(error) }),
  );
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await hostSession.close();
  await clientSession.close();
}

async function checkHearingPath(clientInstance: DevInstanceRecord): Promise<void> {
  await useHearingRuntime();
  const off = await setVoiceAudio(false);
  const hearsWhenOff = await hostHears();
  const on = await setVoiceAudio(true);
  check(
    "switch: the provider can hear audio, the model hears it only with the switch on",
    off.available.includes(HEARING_RUNTIME.provider) &&
      !hearsWhenOff &&
      on.enabled.includes(HEARING_RUNTIME.provider) &&
      (await hostHears()),
    { off, on, hearsWhenOff },
  );

  const hostModels = await host.evaluate(() => window.openbot.agent.listModels("local"));
  const hearing = hostModels.filter((model) => model.hearsAudio).map((model) => `${model.provider}:${model.id}`);
  check(
    "models: the host marks only models that hear audio",
    hearing.includes(`${HEARING_RUNTIME.provider}:${HEARING_RUNTIME.model}`) &&
      hearing.every((id) => !/claude/iu.test(id)),
    hearing,
  );

  await openAgent(host);
  const local = await audioTurn(host, "local");
  report.local = local;
  checkAudioTurn("local", local);

  const remote = (await client.evaluate(() => window.openbot.servers.list())).find(
    (server) => server.kind === "remote" && server.state === "online",
  );
  assert.ok(remote, "The test client has no online remote server.");
  await client.evaluate((id) => window.openbot.servers.select(id), remote.id);
  const memberRead = await client
    .evaluate((scope) => window.openbot.hostAdmin.getVoiceAudio(scope), remote.id)
    .then(
      () => "read",
      (error: unknown) => String(error),
    );
  check("remote: a member cannot read the switch of the server", /Administrator access/u.test(memberRead), memberRead);
  const clientModels = await client.evaluate((scope) => window.openbot.agent.listModels(scope), remote.id);
  check(
    "remote: the client sees which models hear audio",
    clientModels.some(
      (model) => model.provider === HEARING_RUNTIME.provider && model.id === HEARING_RUNTIME.model && model.hearsAudio,
    ),
    clientModels.filter((model) => model.hearsAudio).map((model) => model.id),
  );
  await openAgent(client);
  const draftsBefore = draftEntries(clientInstance);
  const remoteTurn = await audioTurn(client, remote.id);
  report.remote = remoteTurn;
  checkAudioTurn("remote", remoteTurn);
  const draftsAfter = draftEntries(clientInstance);
  check(
    "remote: no recording draft stays on the client",
    draftsAfter.filter((entry) => !draftsBefore.includes(entry)).length === 0,
    { draftsBefore, draftsAfter },
  );

  if (BENCH_TRIALS > 0) {
    const audio: AudioTurn[] = [];
    const text: { firstReplyMs: number | null; reply: string | null }[] = [];
    const transcriptions: { ms: number; text: string }[] = [];
    for (let trial = 0; trial < BENCH_TRIALS; trial += 1) {
      audio.push(await audioTurn(host, "local"));
      text.push(await textTurnMs(host));
      const url = audio.at(-1)?.recordingUrl;
      if (url) transcriptions.push(await transcribeMs(host, url));
    }
    const audioFirst = audio.flatMap((turn) => (turn.firstReplyMs === null ? [] : [turn.firstReplyMs]));
    const textFirst = text.flatMap((turn) => (turn.firstReplyMs === null ? [] : [turn.firstReplyMs]));
    const transcribe = transcriptions.map((entry) => entry.ms);
    const transcribeMedian = median(transcribe);
    const textMedian = median(textFirst);
    report.bench = {
      runtime: HEARING_RUNTIME,
      trials: BENCH_TRIALS,
      audio: {
        medianFirstReplyMs: median(audioFirst),
        firstReplyMs: audioFirst,
        correct: audio.filter((turn) => turn.reply !== null && ANSWER.test(turn.reply)).length,
      },
      text: {
        medianFirstReplyMs: textMedian,
        firstReplyMs: textFirst,
        correct: text.filter((turn) => turn.reply !== null && ANSWER.test(turn.reply)).length,
      },
      transcription: { medianMs: transcribeMedian, ms: transcribe },
      oldPathEstimateMs: transcribeMedian !== null && textMedian !== null ? transcribeMedian + textMedian : null,
    };
    logger.info("Bench.", { bench: report.bench });
  }
  await checkOldPath();
}
const failed = checks.filter((item) => !item.passed);
for (const item of failed) logger.error(`Failed: ${item.name}.`, { detail: item.detail });
assert.equal(failed.length, 0, `${failed.length} of ${checks.length} voice message audio checks failed.`);
logger.info(`Passed ${checks.length} voice message audio checks. Wrote ${join(OUT, "report.json")}.`);

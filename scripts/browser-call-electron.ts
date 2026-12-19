import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { readFile, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { sourceText, sourceTextValues } from "@openbot/i18n/source";
import { redactText } from "@openbot/logging";
import { Deferred, Effect } from "effect";
import { app, BaseWindow, BrowserWindow, type Session, utilityProcess, type WebContents, webContents } from "electron";
import { projectChatMessages } from "../apps/mobile/src/features/chat/model/chat-messages";
import { installListener } from "../src/backend/agent/meet";
import { MeetChatReplies, MeetDiscussion } from "../src/backend/agent/meet-chat";
import { BrowserHost } from "../src/backend/browser-host";
import { runCauseEffect } from "../src/backend/effect-boundary";
import type { VoiceTranscriptionRequest, VoiceTranscriptionResponse } from "../src/main/voice-transcription-protocol";
import {
  checkInterruptedCall,
  checkMeetDelivery,
  checkMeetingWorkbook,
  type TestChat,
  testTranscript,
} from "./browser-call-agent";
import { checkDesktopMeeting } from "./browser-call-desktop";
import { connectLocalPeer, installOrganizer, localMeetingPage, playRoomAudio } from "./browser-call-page";
import { checkMeetSpeech } from "./browser-call-voice";

const root = dirname(fileURLToPath(import.meta.url));
const live = process.argv.includes("--live");
const meet = "https://meet.google.com";
const meetChat = process.argv.includes("--meet-chat");
const corrections = process.argv.includes("--corrections");
const speech = process.argv.includes("--models");
let speechChecks: Awaited<ReturnType<typeof checkMeetSpeech>> | undefined;
const checks: { delayMs: number; wordsVerified: boolean; fixtureTranscript?: string }[] = [];
const video: { fps: number | null; decoded: number } = { fps: null, decoded: 0 };
const report = {
  mode: live ? "meet" : "local",
  status: "failed",
  stage: "startup",
  checks,
  silentGuest: false,
  chatReplyVerified: false,
  progressVerified: false,
  historyVerified: false,
  workThreadVerified: false,
  publicSearchVerified: false,
  spreadsheetVerified: false,
  workbookVerified: false,
  transcriptionDuringSearchVerified: false,
  documentVerified: false,
  privateDocumentVerified: false,
  stopTaskVerified: false,
  queuedRepliesVerified: false,
  plainDeliveryVerified: false,
  correctionVerified: false,
  duplicateNamesVerified: false,
  requestCancelVerified: false,
  draftCancelVerified: false,
  rapidCorrectionVerified: false,
  dateCorrectionVerified: false,
  attachmentCancelVerified: false,
  fileChangeVerified: false,
  supersededSourcesVerified: false,
  consecutiveCancelVerified: false,
  speechDraftVerified: false,
  queueRecoveryVerified: false,
  busyAutoLeaveVerified: false,
  sameSegmentVerified: false,
  correctionReconnectVerified: false,
  meetModelVerified: false,
  liveServerModelVerified: false,
  queuedModelBoundaryVerified: false,
  meetFallbackVerified: false,
  missingProviderVerified: false,
  privateNotesVerified: false,
  archivedNotesAtCapacity: false,
  liveThreadProtected: false,
  savedContextVerified: false,
  desktopThreadVerified: false,
  typedRepliesVerified: false,
  workRecoveryVerified: false,
  fallbackCountVerified: false,
  rejoinVerified: false,
  autoLeaveVerified: false,
  controlsVerified: false,
  cancelVerified: false,
  reconnectVerified: false,
  remoteControlsVerified: false,
  restartVerified: false,
  archivedWorkVerified: false,
  deferredArchiveVerified: false,
  archivedFileVerified: false,
  remoteArchiveVerified: false,
  avatarVerified: false,
  avatarAnimated: false,
  video,
  guestNameVerified: false,
  guestSessionVerified: false,
  joinRequested: false,
  retryVerified: false,
  waitingForHost: false,
  speakerVerified: false,
  timestamp: new Date().toISOString(),
  closed: false,
};
function phase(stage: string) {
  report.stage = stage;
  process.stdout.write(`${stage}\n`);
}
async function waitFor<T>(check: () => Promise<T>, limit = 15000) {
  const deadline = Date.now() + limit;
  while (Date.now() < deadline) {
    const value = await check();
    if (value) return value;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error("Condition not reached.");
}
async function open(host: BrowserHost, origin: string, listener?: TestChat) {
  const before = new Set(webContents.getAllWebContents());
  const tab = await runCauseEffect(host.openPrivate(origin));
  const page = webContents.getAllWebContents().find((c) => !before.has(c) && c.getURL() === tab.url);
  assert(page);
  await runCauseEffect(host.takeUserControl(tab.id, { kind: "local" }));
  if (listener) {
    phase("prepare local guest");
    await runCauseEffect(installListener(page, new URL("/call", origin), await listener.avatar(page)));
    return { page, id: tab.id };
  }
  if (!page.debugger.isAttached()) page.debugger.attach("1.3");
  await page.debugger.sendCommand("Page.enable");
  await page.debugger.sendCommand("Page.addScriptToEvaluateOnNewDocument", {
    source: `(${installOrganizer})(${JSON.stringify(origin)},${playRoomAudio})`,
  });
  return { page, id: tab.id };
}
let speechHost: Electron.UtilityProcess | undefined;
async function transcribe(raw: unknown) {
  assert(raw instanceof ArrayBuffer && raw.byteLength > 0 && raw.byteLength < 400000);
  const runtime = "/Applications/OpenBot.app/Contents/Resources/voice/runtime";
  const request: VoiceTranscriptionRequest = {
    id: 1,
    engine: "nemo-transducer",
    modelDirectory: join(homedir(), "Library/Application Support/OpenBot/runtimes/parakeet-tdt-0.6b-v3-int8"),
    addonPath: join(runtime, "sherpa-onnx.node"),
    speechDetector: join(runtime, "silero_vad_v5.onnx"),
    sessionConfig: "no-arena.cfg",
    leadingSilenceSamples: 0,
    language: "",
    numThreads: 2,
    pcm: new Uint8Array(raw),
  };
  speechHost ??= utilityProcess.fork(join(root, "transcribe.cjs"), [], { stdio: "ignore" });
  const child = speechHost;
  const reply = await new Promise<VoiceTranscriptionResponse>((resolve, reject) => {
    const onExit = () => reject(new Error("Speech process exited."));
    child.once("exit", onExit);
    child.once("message", (response: VoiceTranscriptionResponse) => {
      child.off("exit", onExit);
      resolve(response);
    });
    child.postMessage(request);
  });
  assert("text" in reply);
  return reply.text;
}
async function playFixture(organizer: WebContents, text: string) {
  const path = join(root, "organizer.wav");
  await promisify(execFile)("say", ["-v", "Samantha", "-o", path, "--data-format=LEI16@48000", "--channels=1", text], {
    timeout: 10000,
  });
  const data = await readFile(path, "base64");
  await Effect.runPromise(
    Effect.promise(() => organizer.executeJavaScript(`openbotCallTest.playFixture("${data}")`, true)).pipe(
      Effect.timeout(12000),
    ),
  );
}

async function checkQueuedRequests(organizer: WebContents, guest: WebContents, chat: TestChat) {
  phase("ask another question during the first reply");
  const heard = async (phrase: string) => {
    await playFixture(organizer, phrase);
    const audio = await waitFor(() => guest.executeJavaScript("openbotListener.next()"));
    const text = await transcribe(audio.pcm);
    await chat.append(text);
    return text;
  };
  const prompts: string[] = [];
  const sent: string[] = [];
  const firstAnswer = Deferred.makeUnsafe<void>();
  const finished = Deferred.makeUnsafe<void>();
  const replies: MeetChatReplies = new MeetChatReplies({
    name: chat.name,
    clean: redactText,
    generate: (prompt) =>
      Effect.gen(function* () {
        prompts.push(prompt);
        if (prompts.length === 1) {
          yield* Deferred.await(firstAnswer);
          return { reply: "The launch is on Friday." };
        }
        return { reply: "The retreat is in Lisbon." };
      }),
    post: (text) =>
      Effect.sync(() => {
        sent.push(text);
      }),
    status: () => {},
    thinking: (active) =>
      Effect.gen(function* () {
        yield* Effect.promise(() => guest.executeJavaScript(`openbotListener.thinking(${active})`));
        if (!active) yield* Deferred.succeed(finished, undefined);
      }),
  });
  await guest.executeJavaScript("openbotListener.start()");
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        for (const line of chat.messages) yield* replies.hear(line, "Alex");
        for (let index = 0; index < 850; index++)
          yield* replies.chat("Sam", `Agenda item ${index}. We checked the equipment and discussed travel plans.`);
        yield* replies.hear(
          (yield* Effect.promise(() => heard("Hey Open Bot, what day did we agree to launch the project?"))).replace(
            /open ?(?:bot|pot)/iu,
            "OpenPot",
          ),
          "Alex",
        );
        yield* replies.chat("Sam", "We chose Lisbon for the retreat.");
        yield* replies.hear(yield* Effect.promise(() => heard("Hello Chief, where is the retreat?")), "Alex");
        assert.equal(prompts.length, 1);
        assert(!prompts[0]?.toLowerCase().includes("openpot"));
        assert.deepEqual(sent, [sourceText("status.agent.meetThinking")]);
        yield* Deferred.succeed(firstAnswer, undefined);
        yield* Deferred.await(finished);
      }),
    ).pipe(Effect.timeout(30000)),
  );
  await guest.executeJavaScript("openbotListener.stop()");
  assert.equal(prompts.length, 2);
  for (const prompt of prompts) {
    const context = JSON.parse(prompt.split("\n").at(-1) ?? "{}");
    assert.equal(context.partial, true);
    assert(Array.isArray(context.history) && JSON.stringify(context.history).length <= 64000);
  }
  assert(prompts[0]?.includes("launch the project on Friday"));
  assert(prompts[1]?.includes("launch the project on Friday"));
  assert(prompts[1]?.includes("We chose Lisbon for the retreat."));
  assert.equal(prompts[1]?.split("The launch is on Friday.").length, 2);
  assert(!prompts[1]?.includes(sourceText("status.agent.meetThinking")));
  assert.deepEqual(sent.slice(1), ["The launch is on Friday.", "The retreat is in Lisbon."]);
  report.queuedRepliesVerified = true;
  phase("recover queued and interrupted requests on a second connection");
  const discussion = new MeetDiscussion();
  const statuses: string[] = [];
  const completed: string[] = [];
  const started = Deferred.makeUnsafe<void>();
  const port = {
    name: chat.name,
    clean: redactText,
    post: (text: string) =>
      Effect.sync(() => {
        completed.push(text);
      }),
    status: (text: string) => {
      statuses.push(text);
    },
    thinking: () => Effect.void,
  };
  const initial = new MeetChatReplies(
    {
      ...port,
      reconnecting: () => true,
      generate: () => Deferred.succeed(started, undefined).pipe(Effect.andThen(Effect.never)),
    },
    discussion,
  );
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        yield* initial.chat("You", "@Chief skip this", "self");
        yield* initial.chat("Sam", "That was for @Chief", "ordinary");
        yield* initial.chat("Sam", "@Chiefly skip this", "other");
        yield* initial.chat("Sam", "@Chief tell us about the launch", "first");
        yield* Deferred.await(started);
        yield* initial.chat("Sam", "@OpenBot where is the retreat?", "second");
        assert.equal(discussion.pending.length, 1);
      }),
    ).pipe(Effect.timeout(3000)),
  );
  initial.queueSpeech("Chief, what is the budget?", "Sam");
  assert.equal(discussion.pending.length, 2);
  const [id] = discussion.interrupted.keys();
  assert(id);
  const resumed = Deferred.makeUnsafe<void>();
  const retried = Deferred.makeUnsafe<void>();
  const restored = new MeetChatReplies(
    {
      ...port,
      thinking: (active) =>
        active
          ? Effect.void
          : Deferred.succeed(completed.length === 2 ? resumed : retried, undefined).pipe(Effect.asVoid),
      generate: (_prompt, request) =>
        Effect.sync(() => ({
          reply: request.question.text.includes("retreat")
            ? "Lisbon"
            : request.question.text.includes("budget")
              ? "Ten"
              : "Friday",
        })),
    },
    discussion,
  );
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        yield* restored.resume();
        yield* Deferred.await(resumed);
        assert.deepEqual(completed, ["Lisbon", "Ten"]);
        yield* restored.chat("Sam", "@OpenBot where is the retreat?", "second");
        yield* restored.retry(id);
        yield* Deferred.await(retried);
        assert(yield* Effect.isFailure(restored.retry(id)));
        assert.deepEqual(completed, ["Lisbon", "Ten", "Friday"]);
        assert.equal(discussion.interrupted.size, 0);
        assert(statuses.some((status) => sourceTextValues(status, "status.agent.meetWorkInterrupted")?.id === id));
        assert(statuses.some((status) => sourceTextValues(status, "status.agent.meetWorkRetried")?.id === id));
      }),
    ).pipe(Effect.timeout(5000)),
  );
  report.typedRepliesVerified = true;
  report.workRecoveryVerified = true;
}

async function checkSpokenRequest(chat: TestChat, organizer: WebContents, phrase: string, expected: RegExp) {
  const count = chat.messages.length;
  const before = chat.statuses.length;
  phase("ask the agent aloud");
  await playFixture(organizer, phrase);
  await waitFor(async () => chat.messages[count]);
  phase("wait for a model reply");
  if (phrase.includes("Python")) {
    await waitFor(async () => chat.statuses.slice(before).includes(sourceText("status.agent.meetResearching")), 35000);
    const taskId = chat.calls().at(-1)?.taskId;
    assert(taskId);
    assert.deepEqual(chat.taskStatus(taskId), {
      state: "running",
      progress: sourceText("status.agent.meetResearching"),
    });
    phase("transcribe new speech during web research");
    await playFixture(organizer, "We chose the word orchid for the invitation.");
    await waitFor(async () => chat.messages.slice(count + 1).some((line) => /orchid/iu.test(line)));
    report.transcriptionDuringSearchVerified = true;
  }
  const status = await waitFor(async () => {
    const updates = chat.statuses.slice(before);
    if (updates.includes(sourceText("status.agent.meetReplyFailed"))) throw new Error("Meet reply failed.");
    if (updates.includes(sourceText("status.agent.meetListening"))) throw new Error("Meet reply skipped.");
    return updates.find((line) => sourceTextValues(line, "status.agent.meetPosted"));
  }, 130000);
  const updates = chat.statuses.slice(before);
  assert.equal(updates[0], sourceText("status.agent.meetReviewing"));
  assert.equal(updates.at(-2), sourceText("status.agent.meetSending"));
  if (updates.includes(sourceText("status.agent.meetThinking")) && /\?|please/iu.test(phrase)) {
    const note = sourceText("status.agent.meetThinking");
    await waitFor(() => organizer.executeJavaScript(`document.body.innerText.includes(${JSON.stringify(note)})`));
    report.progressVerified = true;
  }
  assert(expected.test(status));
  for (const note of [
    sourceText("status.agent.meetResearching"),
    sourceText("status.agent.meetReadingSources"),
    sourceText("status.agent.meetMakingSheet"),
    sourceText("status.agent.meetWritingDocument"),
  ]) {
    if (updates.includes(note))
      await waitFor(() => organizer.executeJavaScript(`document.body.innerText.includes(${JSON.stringify(note)})`));
  }
  phase("verify the organizer received the reply");
  const answer = sourceTextValues(status, "status.agent.meetPosted")?.text;
  assert(answer);
  await waitFor(() => organizer.executeJavaScript(`document.body.innerText.includes(${JSON.stringify(answer)})`));
  return answer;
}

async function postFixture(organizer: WebContents, guest: WebContents, message = "We chose Lisbon for the retreat.") {
  await waitFor(() =>
    organizer.executeJavaScript(`!!document.querySelector('textarea[aria-label="Send a message"]')?.clientHeight`),
  );
  await organizer.executeJavaScript(
    `(() => {
    const field = document.querySelector('textarea[aria-label="Send a message"]');
    field.focus();
    return document.execCommand("insertText",false,${JSON.stringify(message)});
  })()`,
    true,
  );
  await waitFor(() => clickButton(organizer, ["Send a message", "Send message", "Send"]));
  await waitFor(() => guest.executeJavaScript(`document.body.innerText.includes(${JSON.stringify(message)})`));
}

function words(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z]+/gu, " ")
    .trim();
}

async function checkCall(chat: TestChat, organizer: WebContents, guest: WebContents) {
  for (const page of [organizer, guest]) assert(page.isAudioMuted() && !page.getBackgroundThrottling());
  const { messages } = chat;
  if (!live) await guest.executeJavaScript("openbotListener.start()", true);
  for (const [phrase, expected] of [
    ["Hello Alex. Are you taking notes for this meeting?", /taking notes for this meeting/iu],
    ["We agreed to launch the project on Friday.", /launch the project on friday/iu],
    ["Maria will send the final report tomorrow morning.", /send the final report tomorrow/iu],
  ] as const) {
    const before = messages.length;
    phase(`play organizer phrase ${checks.length + 1}`);
    await playFixture(organizer, phrase);
    const ended = Date.now();
    phase("wait for live chat update");
    const name = live
      ? await guest.executeJavaScript(
          `[...document.querySelectorAll("[data-tile-media-id]")].map(tile=>tile.querySelector("span.notranslate")?.textContent?.trim()).find(name=>name&&name!==${JSON.stringify(chat.name)})`,
        )
      : null;
    if (live) assert(name);
    const line = await waitFor(async () => {
      if (!live) {
        const audio = await guest.executeJavaScript("openbotListener.next()");
        if (audio) {
          assert.equal(audio.speaker, null);
          await chat.append(await transcribe(audio.pcm));
        }
      }
      const lines = messages.slice(before);
      const content = lines
        .map((text) => {
          if (!live) return text;
          assert(text.startsWith(`${name}\n`));
          return text.slice(name.length + 1);
        })
        .join(" ");
      return expected.test(words(content)) ? content : undefined;
    });
    const delayMs = Date.now() - ended;
    const normalized = words(line);
    phase("verify silent guest during call");
    assert(await guest.executeJavaScript("openbotListener.connected() && openbotListener.silent()"));
    const matchesFixture = /^[a-zA-Z ,.?!]+$/u.test(line) && words(phrase).endsWith(normalized);
    if (matchesFixture) process.stdout.write(`Test transcript  ${line}\n`);
    checks.push({ delayMs, wordsVerified: true, ...(matchesFixture ? { fixtureTranscript: line } : {}) });
  }
  if (!live) await guest.executeJavaScript("openbotListener.stop()");
  assert(messages.length >= checks.length);
  if (live) report.speakerVerified = true;
  phase("verify agent avatar video");
  await waitFor(() => guest.executeJavaScript("openbotListener.avatarVisible()"));
  report.video = await waitFor(() => organizer.executeJavaScript("openbotCallTest.receivedVideo()"));
  report.avatarVerified = true;
  phase("verify moving agent avatar");
  const receivedFrame = async () => {
    const frame = await organizer.executeJavaScript("openbotCallTest.receivedFrame()");
    return typeof frame === "string" ? frame : null;
  };
  const first = await waitFor(receivedFrame);
  const later = await waitFor(async () => {
    const frame = await receivedFrame();
    return frame && frame !== first ? frame : null;
  });
  for (const [name, frame] of [
    ["first", first],
    ["later", later],
  ] as const)
    await writeFile(join(root, "..", `agent-video-${name}.png`), Buffer.from(frame.split(",")[1] ?? "", "base64"));
  report.avatarAnimated = true;
  if (meetChat) {
    assert(!chat.statuses.some((status) => status.includes("Sent in Google Meet chat")));
    phase("open organizer chat");
    await waitFor(() => clickButton(organizer, ["Chat with everyone", "In-call messages"]));
    await postFixture(organizer, guest);
    phase("continue the conversation past the old history limit");
    for (const phrase of [
      "We also need to plan the team dinner.",
      "The report is almost ready.",
      "Everyone should bring a notebook.",
      "The meeting room has a projector.",
      "The design is ready for review.",
      "Our next topic is the travel budget.",
      "We can take a train to the airport.",
      "Lunch will be at noon.",
    ]) {
      const count = messages.length;
      phase(`play additional speech after ${count} lines`);
      await playFixture(organizer, phrase);
      await waitFor(async () => messages[count]);
    }
    assert(!chat.statuses.includes(sourceText("status.agent.meetReviewing")));
    await checkSpokenRequest(chat, organizer, "Hey Open Bot, what day did we agree to launch the project?", /friday/iu);
    phase("verify a typed mention and a reply about earlier shared chat");
    const start = chat.statuses.length;
    await postFixture(organizer, guest, "@OpenBot which city did we choose for the retreat in the chat?");
    const reply = await waitFor(
      async () =>
        chat.statuses
          .slice(start)
          .map((text) => sourceTextValues(text, "status.agent.meetPosted")?.text)
          .find(Boolean),
      45000,
    );
    assert.match(reply, /lisbon/iu);
    await waitFor(() => organizer.executeJavaScript(`document.body.innerText.includes(${JSON.stringify(reply)})`));
    report.typedRepliesVerified = true;
    report.historyVerified = true;
    const taskId = chat.calls().at(-1)?.taskId;
    assert(taskId);
    phase("search public sources in the work thread");
    await checkSpokenRequest(
      chat,
      organizer,
      "Chief, please search the web for the Python programming language and tell us who created it.",
      /Guido|Rossum/iu,
    );
    assert(chat.statuses.includes(sourceText("status.agent.meetResearching")));
    assert(chat.statuses.includes(sourceText("status.agent.meetReadingSources")));
    report.publicSearchVerified = true;
    phase("make a private spreadsheet with earlier meeting decisions");
    await checkSpokenRequest(
      chat,
      organizer,
      "Chief, please make a spreadsheet with the launch day and the retreat city from this meeting.",
      /\.xlsx/iu,
    );
    assert(chat.statuses.includes(sourceText("status.agent.meetMakingSheet")));
    await chat.verifyWork(taskId);
    report.spreadsheetVerified = true;
    assert(await guest.executeJavaScript("openbotListener.silent()"));
    report.chatReplyVerified = true;
  }
  report.silentGuest = true;
}
function clickButton(page: WebContents, labels: string[]) {
  return page.executeJavaScript(
    `(()=>{
    const labels=${JSON.stringify(labels)};
    const target=[...document.querySelectorAll('button,[role="button"]')].find(e=>e.clientHeight&&!e.disabled&&labels.includes(e.ariaLabel||e.innerText.split("\\n")[0]));
    if(target)target.click();
    return !!target;
  })()`,
    true,
  );
}

async function retryInvite(chat: TestChat, link: string, setLimit: (limit: number) => void) {
  phase("retry a failed invitation in the same chat");
  setLimit(1);
  try {
    await chat.checkBrowserRetry();
    await chat.expectRegularMessage(`${link} Can you check this link?`);
    await chat.expectRegularMessage(`${link} ${link}`);
    await chat.expectRegularMessage(`Nie dołączaj do rozmowy ${link}`);
    await chat.expectRegularMessage(`Please do not join the call ${link}`);
    await chat.expectRegularMessage(`Dołącz do rozmowy ${link} po 15:00`);
    for (const command of [`join here ${link}`, "try again"]) {
      const before = chat.statuses.length;
      const key = `attempt-${before}`;
      const id = await chat.command(command, key);
      assert.equal(await chat.command(command, key), id);
      await waitFor(
        async () => chat.statuses.length > before && chat.statuses.at(-1) === sourceText("status.agent.meetFailed"),
      );
      assert.equal(
        chat.statuses.slice(before).filter((text) => sourceTextValues(text, "status.agent.meetJoining")).length,
        1,
      );
      await chat.expectRegularMessage("try again", "other-member");
      await chat.expectRegularMessage("try again with the report");
    }
    phase("reconnect to a selected transcript and reject invalid controls");
    const calls = chat.calls();
    const id = calls[0]?.id;
    assert(id && calls.length === 2);
    const result = await chat.control("reconnect", id, "saved");
    assert.equal(await chat.control("reconnect", id, "saved"), result);
    assert(result !== id);
    await waitFor(async () => chat.calls().at(-1)?.phase === "failed");
    assert.equal(chat.calls().at(-1)?.id, result);
    assert.equal(chat.calls().length, 3);
    await assert.rejects(chat.control("leave", id));
    await assert.rejects(chat.control("reconnect", "missing"));
    assert.equal(chat.calls().length, 3);
    if (!live) {
      phase("control a call through the Team API");
      await chat.verifyRemote(id);
      await waitFor(async () => chat.calls().at(-1)?.phase === "failed");
      report.remoteControlsVerified = true;
      await chat.command("/meet reconnect");
      await waitFor(async () => chat.calls().at(-1)?.phase === "failed");
      assert.equal(chat.calls().length, 6);
      report.controlsVerified = true;
    }
  } finally {
    setLimit(2);
  }
}

async function joinOrganizer(host: BrowserHost, first: Awaited<ReturnType<typeof open>>, path: string) {
  await runCauseEffect(host.loadUrl(first.id, `${meet + path}?hl=en`, "ready"));
  await first.page.executeJavaScript("openbotCallTest.resume()", true);
  await runCauseEffect(host.activate(first.id));
  await waitFor(
    async () =>
      (await first.page.executeJavaScript(`!!document.querySelector('[aria-label="Leave call"]')`)) ||
      (await clickButton(first.page, ["Join now without camera", "Join now"])),
    30000,
  );
  await waitFor(() => first.page.executeJavaScript(`!!document.querySelector('[aria-label="Leave call"]')`));
}

async function privateMeet(host: BrowserHost, first: Awaited<ReturnType<typeof open>>) {
  phase("test account");
  const state = JSON.parse(await readFile(join(homedir(), ".config/openbot/test-google-account.storage.json"), "utf8"));
  const cookies = state.cookies
    .filter((c: { domain: string }) => c.domain === "google.com" || c.domain.endsWith(".google.com"))
    .map(({ expires, ...c }: { expires: number }) => (expires > 0 ? { ...c, expires } : c));
  await first.page.debugger.sendCommand("Network.setCookies", { cookies });
  await runCauseEffect(host.activate(first.id));
  await runCauseEffect(host.setVisible({ visible: true, bounds: { x: 0, y: 0, width: 1200, height: 750 } }));
  phase("create private test meeting");
  await runCauseEffect(host.loadUrl(first.id, `${meet}/new?hl=en`));
  phase("wait for meeting code");
  const url = await waitFor(async () => {
    const current = new URL(first.page.getURL());
    if (current.origin !== meet) throw new Error("Sign-in required.");
    return /^\/[a-z]{3}-[a-z]{4}-[a-z]{3}$/.test(current.pathname) ? current : undefined;
  }, 40000);
  phase("join private meeting");
  await joinOrganizer(host, first, url.pathname);
  return url;
}

async function startMeet(
  host: BrowserHost,
  first: Awaited<ReturnType<typeof open>>,
  chat: TestChat,
  setLimit: (limit: number) => void,
) {
  const url = await privateMeet(host, first);
  phase("invite through agent chat");
  await runCauseEffect(host.setVisible({ visible: false }));
  const before = new Set(webContents.getAllWebContents());
  const link = `${meet}${url.pathname}?authuser=0`;
  if (!meetChat) await retryInvite(chat, link, setLimit);
  const command = meetChat ? `${link}\nDołącz do rozmowy` : "try again now";
  const start = chat.statuses.length;
  const messageId = await chat.command(command, "invite-test");
  assert.equal(await chat.command(command, "invite-test"), messageId);
  const guest = chat.statuses
    .slice(start)
    .map((status) => sourceTextValues(status, "status.agent.meetJoining")?.guest)
    .find((name) => name !== undefined);
  assert.equal(guest, chat.name);
  const issued = chat.statuses.length;
  await chat.command(`/meet ${meet}${url.pathname}`);
  assert(chat.statuses.slice(issued).some((status) => status.includes("already has an active call")));
  report.retryVerified = !meetChat;
  return admitGuest(host, first, chat, start, before, url.pathname, guest);
}

async function admitGuest(
  host: BrowserHost,
  first: Awaited<ReturnType<typeof open>>,
  chat: TestChat,
  start: number,
  before: Set<WebContents>,
  path: string,
  guest: string,
) {
  phase("admit test guest");
  const guestPage = () =>
    webContents.getAllWebContents().find((c) => !before.has(c) && c.getURL().startsWith(meet + path));
  const namedTile = () =>
    first.page.executeJavaScript(
      `[...document.querySelectorAll("[data-tile-media-id] span.notranslate")].some(el => el.textContent.trim() === ${JSON.stringify(guest)})`,
    );
  let opened = false;
  await waitFor(async () => {
    if (chat.calls().at(-1)?.phase === "failed") throw new Error("Meeting stopped.");
    report.joinRequested = chat.statuses
      .slice(start)
      .some((status) => sourceTextValues(status, "status.agent.meetStepRequest")?.guest === guest);
    report.waitingForHost = chat.statuses
      .slice(start)
      .some((status) => sourceTextValues(status, "status.agent.meetStepAdmit")?.guest === guest);
    if (chat.statuses.slice(start).some((status) => status.includes("Connected to Google Meet"))) return namedTile();
    if (!report.waitingForHost) return false;
    if (await clickButton(first.page, [`Admit ${guest}`])) return true;
    if (!opened) opened = await clickButton(first.page, ["1 guest waiting"]);
    return false;
  }, 55000);
  assert(report.joinRequested);
  phase("wait for agent transcript status");
  await waitFor(async () => chat.calls().at(-1)?.phase === "live", 25000);
  phase("verify the organizer sees the guest tile");
  await waitFor(namedTile);
  report.guestNameVerified = true;
  const page = guestPage();
  assert(page);
  assert.notEqual(page.session, first.page.session);
  assert.equal(page.session.isPersistent(), false);
  assert.equal(await first.page.executeJavaScript(`!!document.querySelector('[aria-label="Leave call"]')`), true);
  report.guestSessionVerified = true;
  await runCauseEffect(host.setVisible({ visible: false }));
  return page;
}

async function reconnectGuest(
  host: BrowserHost,
  first: Awaited<ReturnType<typeof open>>,
  chat: TestChat,
  previous: WebContents,
) {
  const prior = chat.calls().at(-1);
  assert(prior?.id && prior.phase === "live");
  const originalId = prior.id;
  const path = new URL(previous.getURL()).pathname;
  if (meetChat) {
    assert(prior.taskId);
    await chat.verifyProtected(prior.taskId);
    report.liveThreadProtected = true;
    phase("start work from a name mention before reconnect");
    const since = chat.statuses.length;
    await postFixture(first.page, previous, "@Chief who will send the final report tomorrow?");
    await waitFor(async () => chat.statuses.slice(since).includes(sourceText("status.agent.meetReviewing")));
    assert.equal(chat.taskStatus(prior.taskId).state, "running");
  }
  const saved = prior.lines.map((line) => line.id);
  if (!meetChat) {
    phase("leave through the transcript panel command");
    await chat.control("leave", originalId);
    await waitFor(async () => previous.isDestroyed() && chat.calls().at(-1)?.phase === "ended");
  }
  phase(meetChat ? "reconnect a live guest" : "reconnect from saved history");
  const before = new Set(webContents.getAllWebContents());
  const start = chat.statuses.length;
  const request = await chat.control("reconnect", originalId, "rejoin");
  assert.notEqual(request, originalId);
  assert.equal(await chat.control("reconnect", originalId, "rejoin"), request);
  assert.equal(chat.calls().at(-1)?.id, request);
  assert.equal(chat.calls().at(-2)?.phase, "ended");
  assert.deepEqual(
    chat
      .calls()
      .at(-2)
      ?.lines.map((line) => line.id),
    saved,
  );
  await assert.rejects(chat.control("leave", originalId));
  await assert.rejects(chat.control("reconnect", originalId));
  assert.equal(chat.calls().at(-1)?.id, request);
  await waitFor(async () => previous.isDestroyed());
  const current = await admitGuest(host, first, chat, start, before, path, chat.name);
  phase("check that the new connection is silent and has two participants");
  assert(await current.executeJavaScript("openbotListener.connected() && openbotListener.silent()"));
  await waitFor(() => current.executeJavaScript("openbotListener.participantCount() === 2"));
  phase("check new speech after reconnect");
  await playFixture(first.page, "This is the next part of our meeting.");
  await waitFor(async () =>
    chat
      .calls()
      .at(-1)
      ?.lines.some((line) => /next part of our meeting/iu.test(line.text)),
  );
  assert.equal(chat.calls().at(-1)?.lines.length, 1);
  if (meetChat) {
    phase("verify that the live reconnect kept the discussion");
    assert.equal(chat.calls().at(-1)?.taskId, prior.taskId);
    assert(prior.taskId);
    if (
      !(await first.page.executeJavaScript(
        `!!document.querySelector('textarea[aria-label="Send a message"]')?.clientHeight`,
      ))
    )
      await waitFor(() => clickButton(first.page, ["Chat with everyone", "In-call messages"]));
    phase("retry interrupted work once and check that the organizer gets the answer");
    const interrupted = chat.calls().at(-1)?.interrupted;
    assert.equal(interrupted?.length, 1);
    const item = interrupted?.[0];
    assert(item && /report/u.test(item.text));
    const retryStart = chat.statuses.length;
    const action = `retry ${item.id}` as const;
    await assert.rejects(chat.control(action, originalId));
    await chat.control(action, request, "retry-work");
    await chat.control(action, request, "retry-work");
    await assert.rejects(chat.control(action, request));
    const reply = await waitFor(
      async () =>
        chat.statuses
          .slice(retryStart)
          .map((text) => sourceTextValues(text, "status.agent.meetPosted")?.text)
          .find(Boolean),
      45000,
    );
    assert.match(reply, /maria/iu);
    await waitFor(() => first.page.executeJavaScript(`document.body.innerText.includes(${JSON.stringify(reply)})`));
    assert.equal(chat.calls().at(-1)?.interrupted?.length, 0);
    report.workRecoveryVerified = true;
    await checkSpokenRequest(
      chat,
      first.page,
      "Hey Chief, can you repeat the launch day we agreed on earlier?",
      /friday/iu,
    );
    await chat.verifyWork(prior.taskId);
    report.workThreadVerified = true;
    phase("prepare a text document from the speech heard during research");
    const confirmation = await checkSpokenRequest(
      chat,
      first.page,
      "Chief, please save a text document with the words blue garden and the word we chose for the invitation. Use one short sentence.",
      /\.txt/iu,
    );
    const { id: documentId, text } = await chat.verifyDocument(prior.taskId);
    report.documentVerified = true;
    phase("verify the private document has not appeared in the meeting chat");
    assert.match(text, /blue garden/iu);
    const checkPrivacy = async () => {
      const shown: string = await first.page.executeJavaScript("document.body.innerText");
      assert(shown.includes(confirmation));
      assert(!shown.includes(text.trim()) && !/blue garden/iu.test(shown));
    };
    await checkPrivacy();
    phase("verify that the previous file commands cannot send the document");
    await chat.verifyRemote(request, documentId);
    await checkPrivacy();
    report.privateDocumentVerified = true;
    phase("stop a task and keep the transcript live");
    const before = chat.statuses.length;
    await playFixture(
      first.page,
      "Chief, please make a spreadsheet with a list of the decisions and action items from the meeting.",
    );
    await waitFor(async () => chat.statuses.slice(before).includes(sourceText("status.agent.meetReviewing")));
    await chat.stopTask(prior.taskId);
    assert.equal(chat.taskStatus(prior.taskId).state, "idle");
    assert.equal(chat.calls().at(-1)?.phase, "live");
    await playFixture(first.page, "This is our last agenda item.");
    await waitFor(async () => chat.messages.at(-1)?.includes("last agenda item"));
    assert(!chat.statuses.slice(before).some((line) => sourceTextValues(line, "status.agent.meetPosted")));
    report.stopTaskVerified = true;
  }
  assert.deepEqual(
    chat
      .calls()
      .at(-2)
      ?.lines.map((line) => line.id),
    saved,
  );
  report.reconnectVerified = true;
  return current;
}

async function connectLocalGuest(organizer: WebContents, guest: WebContents) {
  const offer = await organizer.executeJavaScript(`(${connectLocalPeer})()`, true);
  const answer = await guest.executeJavaScript(`(${connectLocalPeer})(${JSON.stringify(offer)})`, true);
  await organizer.executeJavaScript(`answerCallTest(${JSON.stringify(answer)})`, true);
  for (const [page, api] of [
    [organizer, "openbotCallTest"],
    [guest, "openbotListener"],
  ] as const) {
    await page.executeJavaScript(`${api}.resume()`, true);
    await waitFor(() => page.executeJavaScript(`${api}.connected()`));
  }
}

async function checkCorrections(chat: TestChat, first: WebContents, connect: () => Promise<WebContents>) {
  phase("use the current speaker and real transcription to change a search");
  const queries = async () =>
    (await readFile(join(root, "codex.queries"), "utf8").catch(() => "")).trim().split("\n").filter(Boolean);
  const posted = async (): Promise<string[]> => first.executeJavaScript("posted");
  const addChat = (name: string, text: string) =>
    first.executeJavaScript(`addChat(${JSON.stringify(name)},${JSON.stringify(text)})`);
  const speak = async (text: string) => {
    const before = chat.messages.length;
    await playFixture(first, text);
    await waitFor(async () => chat.messages.length > before);
  };
  const answered = async (text: string) => waitFor(async () => (await posted()).includes(text));
  const call = () => chat.calls().at(-1);
  const callId = call()?.id;
  assert(callId);
  await chat.verifyRemote(callId, undefined, true);
  report.liveServerModelVerified = true;
  await chat.verifyModels(callId);
  await speak("Hey Chief, can you check the weather in Paris?");
  assert.equal(chat.transcribedBy.at(-1), "groq-whisper-large-v3-turbo");
  await waitFor(async () => (await queries()).includes("paris"));
  const taskId = call()?.taskId;
  assert(taskId);
  assert.equal(chat.taskStatus(taskId).state, "running");
  await addChat("Alex", "Actually, let’s discuss budgeting.");
  await addChat("Alex", "No problem.");
  await addChat("Alex", "Actually, that's fine.");
  await addChat("Sam", "Actually, London instead.");
  await addChat("Sam", "@Chief never mind.");
  await first.executeJavaScript(`(() => {
    for(const id of ["one","two"]) {
      const tile = document.createElement("div");
      Object.assign(tile.dataset, {participantId: id, tileMediaId: id});
      tile.innerHTML = '<span class="notranslate">Taylor</span>';
      document.body.append(tile);
    }
    addChat("Taylor","@Chief when is the launch?");
    addChat("Taylor","Never mind.");
  })()`);
  await speak("Actually, Berlin instead.");
  const newCity = sourceText("status.agent.meetSwitching", { target: "Berlin" });
  await answered("The launch is on Friday.");
  await waitFor(async () => chat.taskStatus(taskId).state === "idle");
  const initial = await posted();
  assert(initial.includes(newCity));
  assert.equal(initial[initial.indexOf(newCity) + 1], "Test forecast for berlin.");
  assert(!initial.includes(sourceText("status.agent.meetCancelled")));
  assert(initial.indexOf("Test forecast for berlin.") < initial.indexOf("The launch is on Friday."));
  assert.deepEqual(await queries(), ["paris", "stopped paris", "berlin"]);
  assert(!initial.some((message) => /paris|london/iu.test(message)));
  assert(chat.statuses.includes(newCity));
  assert.equal(call()?.progress, undefined);
  assert.equal(call()?.taskId, taskId);
  assert.equal(call()?.phase, "live");
  assert(call()?.lines.some((line) => /Alex\n.*Berlin/iu.test(line.text)));
  const thread = chat.threadMessages(taskId);
  assert(thread.some((line) => /Alex.+Berlin/iu.test(line.text)));
  const mobile = projectChatMessages(thread);
  assert(mobile.some((row) => row.kind === "notice" && row.notice === "meet-work" && /Alex.+Berlin/iu.test(row.text)));
  assert(
    mobile.some((row) => row.kind === "notice" && row.notice === "meet-work" && /Taylor.+launch/iu.test(row.text)),
  );
  assert(
    mobile.some((row) => row.kind === "notice" && row.notice === "meet-work" && /weather berlin/iu.test(row.text)),
  );
  assert(thread.some((line) => /weather berlin/iu.test(line.text)));
  assert(!thread.some((line) => /Public research for .weather paris/iu.test(line.text)));
  report.correctionVerified = true;
  report.duplicateNamesVerified = true;
  phase("cancel one search and revise a waiting request from a different participant");
  await addChat("Alex", "@Chief check the weather in Rome.");
  await waitFor(async () => (await queries()).includes("rome"));
  await addChat("Sam", "@Chief check the weather in Warsaw.");
  await addChat("Sam", "Switch from Warsaw to Lisbon.");
  await addChat("Sam", "Also check London.");
  await speak("Never mind.");
  await answered("Test forecast for london.");
  await waitFor(async () => chat.taskStatus(taskId).state === "idle");
  const all = await posted();
  const cancelled = sourceText("status.agent.meetCancelled");
  assert.equal(all.filter((text) => text === cancelled).length, 1);
  assert(all.includes("Test forecast for lisbon."));
  assert(all.indexOf(cancelled) < all.indexOf("Test forecast for lisbon."));
  assert(!all.some((message) => /rome|warsaw/iu.test(message)));
  assert.deepEqual(await queries(), ["paris", "stopped paris", "berlin", "rome", "stopped rome", "lisbon", "london"]);
  assert(!chat.statuses.includes(sourceText("status.agent.meetReplyFailed")));
  assert.equal(call()?.taskId, taskId);
  assert.equal(call()?.progress, undefined);
  report.requestCancelVerified = true;
  phase("interrupt an unsent Meet draft and confirm that the next message can be sent");
  await first.executeJavaScript('document.querySelector("#send").disabled=true');
  await addChat("Alex", "@Chief when is the launch?");
  await waitFor(() => first.executeJavaScript('document.querySelector("textarea").value==="The launch is on Friday."'));
  await first.executeJavaScript(`addChat("Alex","@Chief never mind");document.querySelector("#send").disabled=false`);
  await waitFor(async () => (await posted()).filter((text) => text === cancelled).length === 2);
  assert.equal((await posted()).filter((text) => text === "The launch is on Friday.").length, 1);
  assert.equal(call()?.phase, "live");
  report.draftCancelVerified = true;
  phase("cancel a document while its spoken correction is still being transcribed");
  const files = () => chat.threadMessages(taskId).flatMap((line) => line.attachments ?? []);
  await first.executeJavaScript('document.querySelector("#send").disabled=true');
  await addChat("Alex", "@Chief write a document.");
  const writing = sourceText("status.agent.meetWritingDocument");
  await waitFor(() => first.executeJavaScript(`document.querySelector("textarea").value===${JSON.stringify(writing)}`));
  const speech = playFixture(first, "Never mind.");
  await waitFor(() => first.executeJavaScript('openbotListener.pendingSpeech("Alex")'));
  await first.executeJavaScript('document.querySelector("#send").disabled=false');
  await speech;
  await waitFor(async () => (await posted()).filter((text) => text === cancelled).length === 3);
  assert.equal(files().length, 0);
  await addChat("Alex", "@Chief write a document.");
  await answered(sourceText("status.agent.meetFileSaved", { name: "Notes.txt" }));
  assert.deepEqual(
    files().map((file) => file.name),
    ["Notes.txt"],
  );
  report.attachmentCancelVerified = true;
  phase("change the file type while the provider prepares a document");
  await addChat("Alex", "@Chief write a document about the launch.");
  await waitFor(async () => (await queries()).includes("document"));
  await addChat("Alex", "Actually, make that a spreadsheet instead.");
  await answered(sourceText("status.agent.meetFileSaved", { name: "Launch.xlsx" }));
  assert((await queries()).includes("stopped document"));
  assert.deepEqual(
    files().map((file) => file.name),
    ["Notes.txt", "Launch.xlsx"],
  );
  assert((await posted()).includes(sourceText("status.agent.meetSwitching", { target: "a spreadsheet" })));
  report.fileChangeVerified = true;
  phase("apply a correction in a single request before searching");
  const previousQueries = (await queries()).length;
  await addChat("Alex", "@Chief check the weather in Paris tomorrow, actually Rome. No, Warsaw instead.");
  await answered("Test forecast for warsaw tomorrow.");
  assert.deepEqual((await queries()).slice(previousQueries), ["warsaw tomorrow"]);
  report.sameSegmentVerified = true;
  phase("use the last correction when several messages arrive together");
  const before = (await posted()).length;
  const searches = (await queries()).length;
  await first.executeJavaScript(`
    addChat("Alex", "@Chief check the weather in Paris tomorrow.");
    addChat("Alex", "Switch from Paris to Rome.");
    addChat("Alex", "Make that London instead.");
    addChat("Alex", "Actually, Berlin on Friday.");
  `);
  await answered("Test forecast for berlin on friday.");
  await waitFor(async () => chat.taskStatus(taskId).state === "idle");
  assert.deepEqual((await posted()).slice(before), [newCity, "Test forecast for berlin on friday."]);
  assert.deepEqual((await queries()).slice(searches), ["berlin on friday"]);
  report.rapidCorrectionVerified = true;
  phase("keep the city when only the date changes");
  const dateMessages = (await posted()).length;
  const dateQueries = (await queries()).length;
  await first.executeJavaScript(`
    addChat("Alex", "@Chief check the weather in London today.");
    addChat("Alex", "Actually, tomorrow instead.");
  `);
  await answered("Test forecast for london tomorrow.");
  await waitFor(async () => chat.taskStatus(taskId).state === "idle");
  assert.deepEqual((await posted()).slice(dateMessages), [
    sourceText("status.agent.meetSwitching", { target: "tomorrow" }),
    "Test forecast for london tomorrow.",
  ]);
  assert.deepEqual((await queries()).slice(dateQueries), ["london tomorrow"]);
  report.dateCorrectionVerified = true;
  phase("replace a request after the first search returns");
  const count = (await posted()).length;
  await addChat("Alex", "@Chief check the weather in Madrid.");
  await waitFor(async () => (await queries()).includes("reading madrid"));
  await addChat("Alex", "Sorry, I meant to say Lisbon.");
  await waitFor(async () => (await posted()).slice(count).includes("Test forecast for lisbon."));
  await waitFor(async () => chat.taskStatus(taskId).state === "idle");
  assert((await queries()).includes("stopped reading madrid"));
  assert(!(await posted()).some((line) => /madrid/iu.test(line)));
  assert(!chat.threadMessages(taskId).some((line) => /forecast for madrid/iu.test(line.text)));
  assert(chat.threadMessages(taskId).some((line) => /weather lisbon/iu.test(line.text)));
  report.supersededSourcesVerified = true;
  phase("cancel a queued request and the active search while speech processing is busy");
  const pendingSearches = (await queries()).length;
  const cancelCount = async () => (await posted()).filter((text) => text === cancelled).length;
  const previousCancels = await cancelCount();
  await addChat("Alex", "@Chief check the weather in Paris.");
  await waitFor(async () => (await queries()).slice(pendingSearches).includes("paris"));
  const finishSpeech = chat.holdTranscription();
  try {
    const seen = chat.transcribedBy.length;
    await playFixture(first, "The budget is approved.");
    await waitFor(async () => chat.transcribedBy.length > seen);
    await first.executeJavaScript(`
      addChat("Alex", "@Chief check the weather in Warsaw.");
      addChat("Alex", "@Chief never mind.");
      addChat("Alex", "@Chief never mind.");
    `);
    await waitFor(async () => (await queries()).slice(pendingSearches).includes("stopped paris"));
  } finally {
    finishSpeech();
  }
  await waitFor(async () => (await cancelCount()) === previousCancels + 2);
  assert.deepEqual((await queries()).slice(pendingSearches), ["paris", "stopped paris"]);
  report.consecutiveCancelVerified = true;
  phase("stop an unsent reply when the speaker cancels the request");
  await first.executeJavaScript('document.querySelector("#send").disabled=true');
  await addChat("Alex", "@Chief when is the launch?");
  await waitFor(() => first.executeJavaScript('document.querySelector("textarea").value==="The launch is on Friday."'));
  const cancelDraft = playFixture(first, "Never mind.");
  await waitFor(() => first.executeJavaScript('openbotListener.pendingSpeech("Alex")'));
  await first.executeJavaScript('document.querySelector("#send").disabled=false');
  await cancelDraft;
  await waitFor(async () => (await cancelCount()) === previousCancels + 3);
  assert.equal((await posted()).filter((text) => text === "The launch is on Friday.").length, 1);
  report.speechDraftVerified = true;
  phase("reconnect during a spoken correction and complete the new search only");
  await addChat("Alex", "@Chief check the weather in Rome.");
  await waitFor(async () => (await queries()).filter((query) => query === "rome").length === 2);
  const id = call()?.id;
  assert(id);
  const finishCorrection = chat.holdTranscription();
  const heard = chat.transcribedBy.length;
  await playFixture(first, "Actually, Berlin instead.");
  await waitFor(async () => chat.transcribedBy.length > heard);
  const reconnect = chat.control("reconnect", id);
  try {
    await waitFor(async () => call()?.phase === "leaving");
  } finally {
    finishCorrection();
  }
  const next = await reconnect;
  assert.equal(chat.transcribedBy.length, heard + 1);
  assert(next && first.isDestroyed());
  const second = await connect();
  await waitFor(() => second.executeJavaScript('posted.includes("Test forecast for berlin.")'));
  await waitFor(async () => chat.taskStatus(taskId).state === "idle");
  assert.equal(call()?.taskId, taskId);
  assert.equal(call()?.id, next);
  assert.equal(call()?.interrupted?.length ?? 0, 0);
  assert.deepEqual((await queries()).slice(-3), ["rome", "stopped rome", "berlin"]);
  assert(!chat.statuses.includes(sourceText("status.agent.meetReplyFailed")));
  report.correctionReconnectVerified = true;
  assert.equal((await chat.models({ callId: next })).modelId, "groq-whisper-large-v3-turbo");
  await assert.rejects(chat.models({ callId, modelId: "whisper-turbo" }));
  await chat.models({ callId: next, modelId: "elevenlabs-scribe-v2-realtime" });
  const beforeFallback = chat.messages.length;
  await playFixture(second, "The build is ready for review.");
  await waitFor(async () => chat.messages.length > beforeFallback);
  assert.deepEqual(chat.transcribedBy.slice(-2), ["elevenlabs-scribe-v2-realtime", "parakeet-tdt-0.6b-v3"]);
  assert(call()?.modelFallback);
  assert.equal((await chat.models({ callId: next })).modelId, "parakeet-tdt-0.6b-v3");
  report.meetFallbackVerified = true;
  phase("archive the corrected work thread after leaving the call");
  await chat.control("leave", next);
  assert.equal(call()?.phase, "ended");
  assert.equal(chat.taskStatus(taskId).state, "closed");
  await assert.rejects(chat.models({ callId: next, modelId: "whisper-turbo" }));
  await chat.command(`${meet}/abc-defg-hij`);
  const third = await connect();
  const fresh = call()?.id;
  assert(fresh && fresh !== next);
  assert.equal((await chat.models({ callId: fresh })).modelId, "whisper-turbo");
  phase("change the speech model while the previous speech is still in the queue");
  const priorRequests = chat.transcribedBy.length;
  const priorLines = call()?.lines.length ?? 0;
  const release = chat.holdTranscription();
  try {
    await playFixture(third, "The budget is approved.");
    await waitFor(async () => chat.transcribedBy.length > priorRequests);
    await playFixture(third, "The project update is ready for review.");
    assert.equal(await third.executeJavaScript('openbotListener.pendingSpeech("Alex")'), true);
    await chat.models({ callId: fresh, modelId: "groq-whisper-large-v3-turbo" });
  } finally {
    release();
  }
  await playFixture(third, "The next item is the release date.");
  await waitFor(async () => (call()?.lines.length ?? 0) >= priorLines + 3);
  assert.deepEqual(chat.transcribedBy.slice(priorRequests), [
    "whisper-turbo",
    "whisper-turbo",
    "groq-whisper-large-v3-turbo",
  ]);
  report.queuedModelBoundaryVerified = true;
  phase("keep the queued speech and resume after the queue fills");
  const queued = chat.transcribedBy.length;
  const resume = chat.holdTranscription();
  try {
    await playFixture(third, "The budget is approved.");
    await waitFor(async () => chat.transcribedBy.length > queued);
    for (let index = 1; index <= 9; index++) {
      await playFixture(third, "Hello.");
      assert.equal(await third.executeJavaScript("openbotListener.switchModel()"), Math.min(index, 8));
    }
  } finally {
    resume();
  }
  await waitFor(async () => chat.statuses.includes(sourceText("status.agent.meetGap")));
  assert.equal(chat.transcribedBy.length, queued + 9);
  const afterGap = chat.messages.length;
  await playFixture(third, "The next item is the release date.");
  await waitFor(async () => chat.messages.slice(afterGap).some((text) => /release date/iu.test(text)));
  assert.equal(call()?.phase, "live");
  assert(call()?.lines.some((line) => line.text === sourceText("status.agent.meetGap")));
  report.queueRecoveryVerified = true;
  await chat.control("leave", fresh);
  report.meetModelVerified = true;
  phase("use local speech when the saved provider is no longer configured");
  const provider = "groq-whisper-large-v3-turbo";
  await chat.models({ callId: null, modelId: provider });
  chat.unavailableModels.add(provider);
  await chat.command(`${meet}/abc-defg-hij`);
  const last = await connect();
  const live = call()?.id;
  assert(live && live !== fresh);
  await waitFor(async () => call()?.modelFallback === true);
  const choice = await chat.models({ callId: live });
  assert.equal(choice.defaultModelId, provider);
  assert(!choice.available.includes(provider));
  assert.equal(choice.modelId, "parakeet-tdt-0.6b-v3");
  const start = chat.transcribedBy.length;
  await playFixture(last, "This is the last item.");
  await waitFor(async () => (call()?.lines.length ?? 0) > 0);
  assert.deepEqual(chat.transcribedBy.slice(start), ["parakeet-tdt-0.6b-v3"]);
  await chat.models({ callId: live, modelId: "whisper-turbo" });
  assert.equal(call()?.modelFallback, false);
  report.missingProviderVerified = true;
  phase("leave an empty call even if the speech model stops responding");
  const releaseLast = chat.holdTranscription();
  try {
    const attempts = chat.transcribedBy.length;
    const gaps = chat.statuses.filter((text) => text === sourceText("status.agent.meetGap")).length;
    await playFixture(last, "This will not finish.");
    await waitFor(async () => chat.transcribedBy.length > attempts);
    await last.executeJavaScript('document.querySelector("#people").textContent="People 1"');
    await waitFor(async () => call()?.phase === "ended", 25000);
    assert(last.isDestroyed());
    assert.equal(chat.statuses.filter((text) => text === sourceText("status.agent.meetGap")).length, gaps + 1);
    report.busyAutoLeaveVerified = true;
  } finally {
    releaseLast();
  }
}

async function checkLocalWorkThread(chat: TestChat, organizer: WebContents) {
  const link = `${meet}/abc-defg-hij`;
  const fixture = (session: Session) => {
    session.protocol.handle("https", (request) => {
      const url = new URL(request.url);
      if (url.origin !== meet) return new Response(null, { status: 404 });
      const chatControls = corrections
        ? `
        <div data-participant-id="alex" data-tile-media-id="one"><span class="notranslate">Alex</span><i jsname="QgSmzd" class="HX2H7"></i></div>
        <textarea aria-label="Send a message"></textarea><button id="send" aria-label="Send">Send</button>`
        : "";
      const html = `<!doctype html><title>Call test</title><input placeholder="Enter your name">
        <button>Join now</button><button id="people"></button>${chatControls}<script>(${localMeetingPage})(${playRoomAudio})</script>`;
      return new Response(html, { headers: { "Content-Type": "text/html" } });
    });
  };
  const connect = async () => {
    const guest = await waitFor(async () =>
      webContents.getAllWebContents().find((page) => page.getURL() === `${link}?hl=en`),
    );
    assert.notEqual(guest.session, organizer.session);
    assert.equal(guest.session.isPersistent(), false);
    assert.equal((await guest.session.cookies.get({ url: meet, name: "test-account" })).length, 0);
    assert.equal((await organizer.session.cookies.get({ url: meet, name: "test-account" })).length, 1);
    phase("admit the local guest");
    await waitFor(() => guest.executeJavaScript(`!!document.querySelector('[aria-label="Leave call"]')`));
    phase("connect local meeting audio");
    await connectLocalGuest(organizer, guest);
    phase("check the local call state");
    await waitFor(async () => chat.calls().at(-1)?.phase === "live");
    return guest;
  };
  app.on("session-created", fixture);
  try {
    phase("open a work thread in a local meeting");
    await organizer.session.cookies.set({ url: meet, name: "test-account", value: "organizer" });
    await chat.command(`Dołącz do rozmowy: ${link}?authuser=0`);
    const first = await connect();
    if (corrections) {
      await checkCorrections(chat, first, connect);
      return;
    }
    phase("ask the agent to start work in the local call");
    const count = chat.messages.length;
    await playFixture(first, "Hello Chief, where is the retreat?");
    await waitFor(async () => chat.messages.length > count);
    phase("check the local meeting work thread");
    const taskId = await waitFor(async () => chat.calls().at(-1)?.taskId);
    phase("check completion of the local request");
    await waitFor(async () => chat.taskStatus(taskId).state === "idle");
    const id = chat.calls().at(-1)?.id;
    assert(id);
    await chat.verifyProtected(taskId);
    report.liveThreadProtected = true;
    phase("keep the same work thread on a live reconnect");
    const next = await chat.control("reconnect", id);
    assert(first.isDestroyed());
    assert.equal(chat.calls().at(-1)?.taskId, taskId);
    assert.equal(chat.taskStatus(taskId).state, "idle");
    const second = await connect();
    assert.equal(chat.calls().at(-1)?.id, next);
    assert.equal(chat.calls().at(-1)?.taskId, taskId);
    assert.equal(chat.taskStatus(taskId).state, "idle");
    report.reconnectVerified = true;
    phase("archive the work thread when the agent is alone");
    const counts = await second.executeJavaScript(`(() => {
      document.querySelector("#people").remove();
      const add = (id, self) => {
        const item = document.createElement("div");
        Object.assign(item.dataset, {participantId: id, tileMediaId: id, isSelf: String(self)});
        document.body.append(item);
        return item;
      };
      const peer = add("organizer", false);
      const both = add("local", true);
      const first = openbotListener.participantCount();
      both.remove();
      const onlyPeer = openbotListener.participantCount();
      document.body.append(both);
      peer.remove();
      return [first,onlyPeer,openbotListener.participantCount()];
    })()`);
    assert.deepEqual(counts, [2, null, 1]);
    report.fallbackCountVerified = true;
    await waitFor(async () => chat.calls().at(-1)?.phase === "ended", 20000);
    assert(second.isDestroyed());
    assert.equal(chat.taskStatus(taskId).state, "closed");
    const notes = await waitFor(async () => chat.notes(taskId));
    assert(notes.includes(sourceText("status.agent.meetNoSummary")) && /retreat/iu.test(notes));
    assert.equal(chat.taskStatus(taskId).state, "closed");
    report.privateNotesVerified = true;
    assert.deepEqual(
      chat
        .calls()
        .slice(-2)
        .map((call) => call.taskId),
      [taskId, taskId],
    );
    report.autoLeaveVerified = true;
    report.archivedWorkVerified = true;
    phase("save notes without a direct request when all open thread slots are in use");
    const verifySlots = chat.fillOpenThreads();
    await chat.command(`${link}\nPlease join the call and take notes.`);
    const passive = await connect();
    const passiveId = chat.calls().at(-1)?.id;
    assert(passiveId);
    const before = chat.messages.length;
    await playFixture(passive, "We agreed to launch the project on Friday.");
    await waitFor(async () => chat.messages.length > before);
    assert.equal(chat.calls().at(-1)?.taskId, undefined);
    await chat.control("leave", passiveId);
    assert(passive.isDestroyed());
    const summaryId = chat.calls().at(-1)?.taskId;
    assert(summaryId && summaryId !== taskId);
    const summary = await waitFor(async () => chat.notes(summaryId));
    assert(summary.includes(sourceText("status.agent.meetNoSummary")) && /Friday/iu.test(summary));
    verifySlots(summaryId);
    report.archivedNotesAtCapacity = true;
    phase("start separate work after a saved call");
    const resumedId = await chat.control("reconnect", next);
    const third = await connect();
    assert.equal(chat.calls().at(-1)?.id, resumedId);
    assert.equal(chat.calls().at(-1)?.taskId, undefined);
    await playFixture(third, "Hello Chief, where is the retreat?");
    const secondTask = await waitFor(async () => chat.calls().at(-1)?.taskId);
    assert.notEqual(secondTask, taskId);
    await waitFor(async () => chat.taskStatus(secondTask).state === "idle");
    phase("leave the call with a pending user request");
    await chat.queueFollowUp(secondTask);
    assert.equal(chat.taskStatus(secondTask).state, "queued");
    await chat.control("leave", resumedId);
    assert(third.isDestroyed());
    assert.equal(chat.calls().at(-1)?.phase, "ended");
    assert.equal(chat.taskStatus(secondTask).state, "queued");
    assert.equal(chat.taskStatus(taskId).state, "closed");
    phase("restart with pending work, clear the queue, restore the archive and restart again");
  } finally {
    app.off("session-created", fixture);
  }
}

async function main() {
  app.setPath("userData", join(root, "profile"));
  app.setPath("sessionData", join(root, "session"));
  app.setActivationPolicy("accessory");
  await app.whenReady();
  app.on("window-all-closed", () => {});
  if (speech) {
    assert(!live);
    phase("check Meet speech with a local model and simulated cloud services");
    speechChecks = await checkMeetSpeech(root);
    return;
  }
  const server = createServer((_req, res) => {
    res.setHeader("Content-Type", "text/html");
    res.end("<!doctype html><title>Call test</title>");
  });
  let origin = meet;
  if (!live) {
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const address = server.address();
    assert(address && typeof address === "object");
    origin = `http://127.0.0.1:${address.port}`;
  }
  const window = new BrowserWindow({
    show: false,
    width: 1280,
    height: 800,
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false },
  });
  let tabLimit = 2;
  const host = new BrowserHost(window, join(root, "downloads"), join(root, "tabs.json"), {
    tabLimit: () => tabLimit,
    pagePreload: join(root, "browser.cjs"),
  });
  try {
    phase("open the OpenBot organizer tab");
    const a = await open(host, origin);
    const instance = process.argv
      .find((arg) => arg.startsWith("--desktop-instance="))
      ?.slice("--desktop-instance=".length);
    const bun = process.argv.find((arg) => arg.startsWith("--bun="))?.slice("--bun=".length);
    if (live && instance && bun) {
      window.show();
      const url = await privateMeet(host, a);
      await checkDesktopMeeting({
        bun,
        instance,
        url: meet + url.pathname,
        organizer: a.page,
        play: (text) => playFixture(a.page, text),
        click: (labels) => clickButton(a.page, labels),
        waitFor,
        phase,
      });
      report.desktopThreadVerified = true;
      return;
    }
    if (corrections) {
      assert(!live && process.env.OPENBOT_CODEX_PATH === join(root, "codex"));
      phase("send regular messages with Meet off and check transcript access after restart");
      await checkMeetDelivery(root, host, waitFor);
      report.plainDeliveryVerified = true;
      await runCauseEffect(host.loadUrl(a.id, `${origin}/work`));
      await testTranscript(root, host, transcribe, (chat) => checkLocalWorkThread(chat, a.page));
      return;
    }
    if (!live) {
      phase("check the meeting workbook before attachment");
      checkMeetingWorkbook();
      report.workbookVerified = true;
      phase("recover an interrupted call after 287 lines");
      await checkInterruptedCall(root, host);
      report.restartVerified = true;
      report.archivedFileVerified = true;
      report.remoteArchiveVerified = true;
      report.savedContextVerified = true;
    }
    await testTranscript(root, host, transcribe, async (chat) => {
      phase("reject non-Meet link");
      await chat.command("/meet https://meet.google.com.example.org/abc-defg-hij");
      assert(chat.statuses.at(-1)?.includes("Google Meet link"));
      if (live) {
        window.show();
        const windows = new Set(BaseWindow.getAllWindows());
        const initial = await startMeet(host, a, chat, (limit) => {
          tabLimit = limit;
        });
        window.hide();
        await runCauseEffect(host.releaseIdleTabs(new Set()));
        await checkCall(chat, a.page, initial);
        window.show();
        await runCauseEffect(host.activate(a.id));
        await runCauseEffect(host.setVisible({ visible: true, bounds: { x: 0, y: 0, width: 1200, height: 750 } }));
        const guest = await reconnectGuest(host, a, chat, initial);
        window.hide();
        const callWindow = BaseWindow.getAllWindows().find(
          (item) =>
            !windows.has(item) &&
            item.contentView.children.some((view) => "webContents" in view && view.webContents === guest),
        );
        assert(callWindow);
        report.controlsVerified = true;
        if (meetChat) {
          phase("leave through agent chat");
          await chat.command("/meet leave");
        } else {
          phase("keep the call open when the organizer returns");
          assert.equal(await guest.executeJavaScript("openbotListener.participantCount()"), 2);
          window.show();
          await runCauseEffect(host.activate(a.id));
          await runCauseEffect(host.setVisible({ visible: true, bounds: { x: 0, y: 0, width: 1200, height: 750 } }));
          await waitFor(() => clickButton(a.page, ["Leave call"]));
          await waitFor(() => guest.executeJavaScript("openbotListener.participantCount() === 1"));
          phase("return to the private meeting");
          await waitFor(() =>
            a.page.executeJavaScript(
              `(() => {
            const button = [...document.querySelectorAll('button,[role="button"],a')].find(e =>
              e.clientHeight && !e.disabled && [e.ariaLabel, e.innerText].some(text => /^(?:rejoin|join again)\\b/i.test(text?.trim())));
            button?.click();
            return !!button;
          })()`,
              true,
            ),
          );
          phase("join again with the test microphone");
          await waitFor(
            async () =>
              (await a.page.executeJavaScript(`!!document.querySelector('[aria-label="Leave call"]')`)) ||
              (await clickButton(a.page, ["Join now without camera", "Join now", "Rejoin now"])),
          );
          await a.page.executeJavaScript("openbotCallTest.resume()", true);
          phase("confirm the agent sees two participants");
          await waitFor(() => guest.executeJavaScript("openbotListener.participantCount() === 2"));
          phase("check speech after the organizer returns");
          await waitFor(() => a.page.executeJavaScript("openbotCallTest.connected()"));
          const before = chat.messages.length;
          await playFixture(a.page, "Everyone is back in the meeting.");
          await waitFor(async () => chat.messages.slice(before).some((line) => /back in the meeting/iu.test(line)));
          report.rejoinVerified = true;
          phase("leave when the organizer goes");
          await waitFor(() => clickButton(a.page, ["Leave call"]));
          await waitFor(() => guest.executeJavaScript("openbotListener.participantCount() === 1"));
          phase("confirm the remaining tile belongs to the guest with the participant count hidden");
          await waitFor(
            () =>
              guest.executeJavaScript(`(() => {
            const style = document.createElement("style");
            style.textContent = 'button[aria-label], [role="button"][aria-expanded] {display: none !important;}';
            document.head.append(style);
            try { return openbotListener.participantCount() === 1; } finally { style.remove(); }
          })()`),
            6500,
          );
          report.fallbackCountVerified = true;
        }
        await waitFor(
          async () => guest.isDestroyed() && callWindow.isDestroyed() && chat.statuses.at(-1)?.includes("has ended"),
          25000,
        );
        if (meetChat) {
          const saved = chat.calls().at(-1);
          assert(saved?.taskId);
          assert.equal(chat.taskStatus(saved.taskId).state, "closed");
          await chat.verifyDocument(saved.taskId);
          assert.equal(chat.taskStatus(saved.taskId).state, "closed");
          report.archivedWorkVerified = true;
          report.archivedFileVerified = true;
          await waitFor(() => clickButton(a.page, ["Leave call"]));
          phase("read the private meeting summary after the call ends");
          const taskId = saved.taskId;
          const notes = await waitFor(async () => chat.notes(taskId), 75000);
          assert(notes.includes(sourceText("status.agent.meetSummary")));
          assert.match(notes, /friday/iu);
          assert.match(notes, /maria/iu);
          assert.match(notes, /tomorrow/iu);
          assert(notes.includes(sourceText("status.agent.meetActions")));
          assert.equal(chat.taskStatus(taskId).state, "closed");
          report.privateNotesVerified = true;
          phase("restore the meeting thread and ask a private question about the earlier transcript");
          const count = chat.statuses.length;
          const followUp = await chat.askAfterCall(taskId);
          const answer = await waitFor(async () => followUp(), 80000);
          assert.match(answer, /projector/iu);
          assert.equal(chat.statuses.length, count);
          await chat.finishFollowUp(taskId);
          assert.equal(chat.taskStatus(taskId).state, "closed");
          report.savedContextVerified = true;
        } else {
          report.autoLeaveVerified = true;
          await chat.expectRegularMessage("try again");
        }
        return;
      }
      await retryInvite(chat, `${meet}/abc-defg-hij`, (limit) => {
        tabLimit = limit;
      });
      report.retryVerified = true;
      phase("cancel a pending join before admission");
      await chat.command("/meet reconnect");
      const joining = chat.calls().at(-1);
      assert(joining?.id && joining.phase === "joining");
      await chat.control("leave", joining.id);
      await waitFor(async () => chat.calls().at(-1)?.phase === "ended");
      assert(!chat.calls().at(-1)?.lines.length);
      await chat.command("/meet reconnect");
      assert.equal(chat.calls().at(-1)?.phase, "joining");
      await chat.command("/meet quit");
      assert.equal(chat.calls().at(-1)?.phase, "ended");
      report.cancelVerified = true;
      phase("open local guest");
      const b = await open(host, origin, chat);
      phase("WebRTC offer");
      for (const tab of [a, b]) await runCauseEffect(host.loadUrl(tab.id, `${origin}/call`));
      await connectLocalGuest(a.page, b.page);
      await runCauseEffect(host.releaseIdleTabs(new Set()));
      await checkCall(chat, a.page, b.page);
      await checkQueuedRequests(a.page, b.page, chat);
      await runCauseEffect(host.close(b.id));
      await runCauseEffect(host.loadUrl(a.id, `${origin}/work`));
      await checkLocalWorkThread(chat, a.page);
    });
    if (!live) report.deferredArchiveVerified = true;
  } finally {
    speechHost?.kill();
    await runCauseEffect(host.destroy());
    window.destroy();
    if (server.listening) server.close();
    report.closed = true;
  }
}

async function finish() {
  try {
    await main();
    report.status = "passed";
  } catch (error) {
    if (live && error instanceof Error && error.stack) {
      const location = error.stack.match(/at ([a-zA-Z0-9._]+) [^\n]*call\.mjs:(\d+):\d+/u);
      if (location) process.stdout.write(`Check failed in ${location[1]} at ${location[2]}\n`);
    }
    if (live && error instanceof Error)
      process.stdout.write(
        "Test failure: " +
          (error.message === "Sign-in required."
            ? "sign-in"
            : error.message === "Condition not reached."
              ? "timeout"
              : error.name) +
          "\n",
      );
    if (!live && error instanceof Error) process.stderr.write(`${redactText(error.message).slice(0, 200)}\n`);
  }
  const result = speech
    ? { mode: "local-models", status: report.status, ...speechChecks }
    : corrections
      ? {
          mode: "local-corrections",
          status: report.status,
          stage: report.stage,
          duplicateNamesVerified: report.duplicateNamesVerified,
          plainDeliveryVerified: report.plainDeliveryVerified,
          correctionVerified: report.correctionVerified,
          requestCancelVerified: report.requestCancelVerified,
          draftCancelVerified: report.draftCancelVerified,
          rapidCorrectionVerified: report.rapidCorrectionVerified,
          dateCorrectionVerified: report.dateCorrectionVerified,
          attachmentCancelVerified: report.attachmentCancelVerified,
          fileChangeVerified: report.fileChangeVerified,
          supersededSourcesVerified: report.supersededSourcesVerified,
          consecutiveCancelVerified: report.consecutiveCancelVerified,
          speechDraftVerified: report.speechDraftVerified,
          queueRecoveryVerified: report.queueRecoveryVerified,
          busyAutoLeaveVerified: report.busyAutoLeaveVerified,
          sameSegmentVerified: report.sameSegmentVerified,
          correctionReconnectVerified: report.correctionReconnectVerified,
          meetModelVerified: report.meetModelVerified,
          liveServerModelVerified: report.liveServerModelVerified,
          queuedModelBoundaryVerified: report.queuedModelBoundaryVerified,
          meetFallbackVerified: report.meetFallbackVerified,
          missingProviderVerified: report.missingProviderVerified,
        }
      : report;
  const summary = `${JSON.stringify(result, null, 2)}\n`;
  await writeFile(join(root, "..", "report.json"), summary);
  process.stdout.write(summary);
  app.exit(report.status === "passed" ? 0 : 1);
}
void finish();

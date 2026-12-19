/**
 * Read-aloud for a dictated message: the turn that answers a dictation must be spoken, from the
 * thread that owns the turn, with a short cue at each end.
 *
 * The bug (OpenBot 0.89.0, reported 2026-12-15): a message dictated with the in-app microphone
 * got no spoken reply, while pressing "preview" in Voice settings spoke fine. The evidence came
 * from the app's own trace (logs/trace.ndjson): a dictation at 14:49:23Z, a send at 14:49:26Z,
 * the reply at ~14:49:46Z, and no `voice:speak` anywhere after the send. A
 * `voice:get-speech-settings` read did follow the send, which is the fingerprint of
 * `noteDictatedMessage()` having run (it arms the dictation speech path, which always reads the
 * setting), so the note was taken and the break was downstream of it.
 *
 * Downstream is `readDictatedReplies`.
 *
 * 1. On `turn-started` it returned early for origin "routine", "agent" AND "unknown", and the link
 *    from the dictated message to the turn (`message.turnId`) sits *after* that return. A turn
 *    started by a message this app sent through the queue can arrive with `origin: "unknown"`
 *    (origin is the sender kind of the starting delivery, and falls back to "unknown" when there
 *    is none), so the link was never written, `turn-completed` never matched, and `readReply` was
 *    never called.
 * 2. A dictation sent into a conversation thread is answered on that thread's turn. Its turn is
 *    owned by the task runtime, which consumes the agent's `turn-started`/`turn-completed` events
 *    and re-emits `thread-turn-completed` instead, so `readDictatedReplies` never saw the turn.
 *    The thread cases below drive that re-emitted event.
 * 3. With the link fixed, the read still fetched the agent's MAIN conversation page, which cannot
 *    contain a side thread's turn, so the answer was not found and nothing was spoken. The thread
 *    cases now read the thread by its task id and prove the main page is not used for a thread.
 *
 * The same path must acknowledge itself aloud, Alexa-style: a cue when the command is received and
 * a cue when the reply ends, including an empty or failed read. Both cues sit behind the same
 * Read replies aloud gate as the reply itself (review 209): a cue with reading off announces a
 * reply the app will never speak.
 *
 * These tests drive the real module through the real event sequence. Only the leaf ports are
 * faked (the IPC port, the audio playback and the cue), so the branching under test is the shipped
 * code.
 */

import { beforeEach, describe, expect, it, vi } from "vitest";

const getSpeechSettings = vi.fn(async () => ({ readReplies: true }));
const warmSpeech = vi.fn(async () => undefined);
const speak = vi.fn(async () => undefined);
const readAloud = vi.fn(async () => ({ completed: true, firstAudioMs: 25, seconds: 1 }));
const playSpeechCue = vi.fn();

const mainAnswer = {
  id: "m1",
  turnId: "t1",
  author: "assistant",
  itemType: "final_answer",
  status: "completed",
  text: "This is the answer that should be read aloud.",
  sequence: 2,
};
const threadAnswer = { ...mainAnswer, id: "m2", text: "This is the thread answer that should be read aloud." };

const readConversationPage = vi.fn(async () => ({ messages: [mainAnswer] }));
const readTask = vi.fn(async () => ({ messages: [] as unknown[] }));

// A null sentinel, not `undefined`: a default parameter fires on an explicit `undefined`, which
// would make `mainPage(undefined)` mean "the answer is there" and quietly pass a hollow test.
function mainPage(answer: unknown | null = mainAnswer) {
  readConversationPage.mockResolvedValue({ messages: answer ? [answer] : [] } as never);
}

function threadTask(answer: unknown | null = threadAnswer) {
  readTask.mockResolvedValue({ messages: answer ? [answer] : [] } as never);
}

vi.mock("./speech-port", () => ({
  speechPort: () => ({
    voice: {
      getSpeechSettings,
      warmSpeech,
      speak,
      getGeminiLiveStatus: async () => null,
      setSpeechSettings: async () => undefined,
      getSpeechModelStatus: async () => null,
      getModelStatuses: async () => ({}),
      downloadSpeechModel: async () => undefined,
      onSpeechModelStatus: () => () => undefined,
      prepareAgent: async () => undefined,
      keepRecording: async () => undefined,
      getServer: async () => null,
      onServerSettings: () => () => undefined,
    },
    agent: { readConversationPage, readTask, discardDraftAttachment: vi.fn() },
  }),
}));

vi.mock("./speech-cues", () => ({ playSpeechCue }));

vi.mock("./speech-playback", () => ({
  readAloud,
  setUpcomingReading: vi.fn(),
  prepareFirstPart: vi.fn(),
  speechReading: () => null,
  stopSpeech: vi.fn(),
  releaseSpeech: vi.fn(),
  playRecording: vi.fn(async () => undefined),
  loadRecording: vi.fn(async () => undefined),
  pauseSpeech: vi.fn(),
  resumeSpeech: vi.fn(),
  seekSpeech: vi.fn(),
  playSpokenReply: vi.fn(() => false),
  recordingSummary: () => undefined,
}));

vi.mock("./speech-model", () => ({
  followSpeechModel: () => undefined,
  localSpeechReady: () => true,
  speechModelFindsLanguage: () => true,
}));

vi.mock("./voice-server", () => ({
  voiceServer: () => ({ routes: { speech: true } }),
  voiceServerLoaded: async () => undefined,
}));

vi.mock("./speech-speed", () => ({ loadSpeechSpeed: async () => undefined }));

vi.mock("../../analytics", () => ({
  desktopAnalytics: { scope: () => ({ track: () => undefined }), track: () => undefined },
}));

vi.mock("@openbot/ui", () => ({
  toast: { error: () => undefined, info: () => undefined, warning: () => undefined },
}));

vi.mock("@openbot/ui/text", () => ({
  currentText: () => ({ t: (key: string) => key, errorMessage: (_e: unknown, d: string) => d }),
}));

const AGENT = { serverId: "local", agentId: "penelope" } as const;
const isMainThread = () => true;

/** One dictated send, then the turn events the host emits for it. */
async function dictateAndComplete(origin: "user" | "unknown" | "routine" | "agent") {
  const mod = await import("./speech-replies");
  mod.noteDictatedMessage(AGENT as never, "dictated words");
  const claim = mod.claimDictatedSend(AGENT as never);
  claim?.("message-1");
  mod.readDictatedReplies(
    { type: "turn-started", agentId: AGENT.agentId, threadId: "main", turnId: "t1", origin } as never,
    AGENT.serverId,
    isMainThread,
  );
  mod.readDictatedReplies(
    {
      type: "turn-completed",
      agentId: AGENT.agentId,
      threadId: "main",
      turnId: "t1",
      status: "completed",
    } as never,
    AGENT.serverId,
    isMainThread,
  );
  // readReply is async: the page read and the playback both resolve before readAloud is called.
  await new Promise((resolve) => setTimeout(resolve, 50));
}

describe("a dictated message gets its reply read aloud", () => {
  beforeEach(() => {
    readAloud.mockClear();
    getSpeechSettings.mockClear();
    readConversationPage.mockClear();
    readTask.mockClear();
    playSpeechCue.mockClear();
    getSpeechSettings.mockResolvedValue({ readReplies: true } as never);
    mainPage();
    threadTask();
  });

  it("speaks the reply when the turn arrives with origin unknown", async () => {
    // The failing case. The origin is "unknown" whenever the host cannot name the starting
    // delivery's sender, which is how a queue-sent message can arrive.
    await dictateAndComplete("unknown");
    expect(readConversationPage).toHaveBeenCalled();
    expect(readAloud).toHaveBeenCalled();
  });

  it("still speaks the reply when the turn arrives with origin user", async () => {
    // The case that already worked; it must not regress.
    await dictateAndComplete("user");
    expect(readAloud).toHaveBeenCalled();
  });

  it("does not speak a routine or agent turn", async () => {
    // Someone else's turn is not this dictation's answer. Reading it would speak a reply to a
    // routine the user never asked aloud.
    for (const origin of ["routine", "agent"] as const) {
      readAloud.mockClear();
      await dictateAndComplete(origin);
      expect(readAloud).not.toHaveBeenCalled();
    }
  });

  it("leaves the readReplies setting as the gate on whether it speaks", async () => {
    // The arming path must not read as "always speak": readReply re-checks the setting, and this
    // proves the check is still in the path rather than bypassed by the fix.
    //
    // mockResolvedValue, not ...Once: noteDictatedMessage's arm path also reads the setting,
    // so a one-shot answer is consumed before the check under test runs. That mistake looked
    // exactly like a code bug the first time this ran.
    getSpeechSettings.mockResolvedValue({ readReplies: false } as never);
    await dictateAndComplete("unknown");
    expect(readAloud).not.toHaveBeenCalled();
  });
});

/**
 * A dictation sent into a conversation thread is answered on that thread's turn. The task runtime
 * that owns thread turns consumes the agent's own turn-started/turn-completed events and re-emits
 * them as `thread-turn-completed`. This helper drives that re-emitted event with a task id, so the
 * read must load the thread by its task rather than the agent's main page.
 */
async function dictateThreadAndComplete(
  origin: "user" | "unknown" | "routine" | "agent",
  turn: { status?: "completed" | "failed"; quiet?: boolean; continues?: boolean } = {},
) {
  const mod = await import("./speech-replies");
  mod.noteDictatedMessage(AGENT as never, "dictated in a thread");
  mod.readDictatedReplies(
    {
      type: "thread-turn-completed",
      taskId: "task-1",
      routine: false,
      turn: {
        type: "turn-completed",
        agentId: AGENT.agentId,
        threadId: "openbot-thread-branch-1",
        turnId: "t1",
        status: turn.status ?? "completed",
        origin,
        ...(turn.quiet ? { quiet: true } : {}),
        ...(turn.continues ? { continues: true } : {}),
      },
    } as never,
    AGENT.serverId,
    isMainThread,
  );
  await new Promise((resolve) => setTimeout(resolve, 50));
}

describe("a dictation into a conversation thread gets its reply read aloud", () => {
  beforeEach(() => {
    readAloud.mockClear();
    getSpeechSettings.mockClear();
    readConversationPage.mockClear();
    readTask.mockClear();
    playSpeechCue.mockClear();
    getSpeechSettings.mockResolvedValue({ readReplies: true } as never);
    // The thread answer is NOT on the agent's main page. A read that quietly used the main page
    // would find nothing, so these cases fail unless the read goes to the thread by its task id.
    mainPage(null);
    threadTask();
  });

  it("speaks when the thread turn arrives with origin user, reading the thread not the main page", async () => {
    await dictateThreadAndComplete("user");
    expect(readTask).toHaveBeenCalledWith({ agentId: AGENT.agentId, taskId: "task-1" }, AGENT.serverId);
    expect(readConversationPage).not.toHaveBeenCalled();
    expect(readAloud).toHaveBeenCalled();
  });

  it("speaks when the thread turn arrives with origin unknown, reading the thread", async () => {
    await dictateThreadAndComplete("unknown");
    expect(readTask).toHaveBeenCalled();
    expect(readAloud).toHaveBeenCalled();
  });

  it("does not speak when the thread holds no answer for the turn", async () => {
    // The hollow-test guard: if the thread read returns no answer, the reply must NOT be read.
    // A test that passes on a mocked answer while the real read finds nothing is the defect that
    // hid the live bug, so this case must stay red when the read is wrong.
    threadTask(null);
    await dictateThreadAndComplete("user");
    expect(readTask).toHaveBeenCalled();
    expect(readAloud).not.toHaveBeenCalled();
  });

  it("does not speak a thread turn started by a routine or another agent", async () => {
    for (const origin of ["routine", "agent"] as const) {
      readAloud.mockClear();
      await dictateThreadAndComplete(origin);
      expect(readAloud).not.toHaveBeenCalled();
    }
  });

  it("does not speak a quiet or continuing thread turn", async () => {
    readAloud.mockClear();
    await dictateThreadAndComplete("user", { quiet: true });
    expect(readAloud).not.toHaveBeenCalled();
    readAloud.mockClear();
    await dictateThreadAndComplete("user", { continues: true });
    expect(readAloud).not.toHaveBeenCalled();
  });

  it("still leaves the readReplies setting as the gate", async () => {
    getSpeechSettings.mockResolvedValue({ readReplies: false } as never);
    await dictateThreadAndComplete("user");
    expect(readAloud).not.toHaveBeenCalled();
  });
});

/**
 * The Alexa-style cues: one when the dictated command is received and its turn is about to run,
 * and one when the spoken reply ends. The end cue is a courtesy that must survive an empty or a
 * failed read, so the user is never left waiting in silence.
 */
describe("Alexa-style cues on the dictation path", () => {
  beforeEach(() => {
    readAloud.mockClear();
    getSpeechSettings.mockClear();
    warmSpeech.mockClear();
    readConversationPage.mockClear();
    readTask.mockClear();
    playSpeechCue.mockClear();
    getSpeechSettings.mockResolvedValue({ readReplies: true } as never);
    mainPage();
    threadTask();
  });

  it("cues the command as received once Read replies aloud says to speak", async () => {
    const mod = await import("./speech-replies");
    mod.noteDictatedMessage(AGENT as never, "dictated words");
    // The cue fires from the gated arm path, one settings read after the note is taken, before
    // any send or turn.
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(playSpeechCue).toHaveBeenCalledWith("received");
  });

  it("does not cue the command as received when Read replies aloud is off", async () => {
    // Review 209 blocker: the received cue was unconditional, so the app dinged "command heard"
    // and then stayed silent about the reply. Removing the gate fails this test.
    getSpeechSettings.mockResolvedValue({ readReplies: false } as never);
    const mod = await import("./speech-replies");
    mod.noteDictatedMessage(AGENT as never, "dictated words");
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(playSpeechCue).not.toHaveBeenCalledWith("received");
    expect(warmSpeech).not.toHaveBeenCalled();
  });

  it("cues the command for an always-speak dictation even with Read replies aloud off", async () => {
    // A live voice conversation (or a channel) always speaks, so it gets the cue too, by the
    // same rule the reply itself follows.
    getSpeechSettings.mockResolvedValue({ readReplies: false } as never);
    const mod = await import("./speech-replies");
    mod.noteDictatedMessage(AGENT as never, "dictated words", { always: true });
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(playSpeechCue).toHaveBeenCalledWith("received");
    expect(warmSpeech).toHaveBeenCalled();
  });

  it("cues the reply as finished after it is read", async () => {
    await dictateAndComplete("user");
    expect(readAloud).toHaveBeenCalled();
    expect(playSpeechCue).toHaveBeenCalledWith("finished");
  });

  it("cues the end even when the reply is empty", async () => {
    mainPage(null);
    await dictateAndComplete("user");
    expect(readAloud).not.toHaveBeenCalled();
    expect(playSpeechCue).toHaveBeenCalledWith("finished");
  });

  it("cues the end when the reply read fails", async () => {
    readConversationPage.mockRejectedValue(new Error("page read failed"));
    await dictateAndComplete("user");
    expect(playSpeechCue).toHaveBeenCalledWith("finished");
  });

  it("does not cue the end when readReplies is off", async () => {
    getSpeechSettings.mockResolvedValue({ readReplies: false } as never);
    await dictateAndComplete("user");
    expect(playSpeechCue).not.toHaveBeenCalledWith("finished");
  });
});

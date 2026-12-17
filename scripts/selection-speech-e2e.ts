import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { resolve } from "node:path";
import { createInterface } from "node:readline";
import { SELECTION_SPEECH_LIMIT } from "@openbot/contracts/ipc";
import { createFormat, resolveLocale, translateFor } from "@openbot/i18n";
import { parseShortcutOverrides } from "@openbot/ui/features/settings/keyboard-shortcuts";
import { argument, connectChannelE2e, waitFor, writeReport } from "./channel-e2e-support";

const service = argument("service") ?? "app";
assert.ok(service === "app" || service === "test-client");
const name = service === "app" ? "selection-speech" : "selection-speech-joined";
const native = process.argv.includes("--mac-selection");
const cloudReplies = process.argv.includes("--cloud-replies");
const swapShortcuts = process.argv.includes("--swap-shortcuts");
assert.ok(!cloudReplies || native, "--cloud-replies requires --mac-selection.");
assert.ok(!native || process.platform === "darwin", "--mac-selection requires macOS.");
const client = await connectChannelE2e(name, service);
const { page } = client;
page.setDefaultTimeout(10_000);
const report = {
  passed: false,
  service,
  recorded: false,
  conflictRejected: false,
  exchangedShortcutsReset: swapShortcuts ? false : null,
  restoredAfterReload: false,
  exactSelection: native ? false : null,
  replyModel: "",
  sampleRate: 0,
  noAudioAfterStop: native ? false : null,
  localVoiceStarted: native ? false : null,
  stoppedByShortcut: native ? false : null,
  completedAfterSourceClosed: native ? false : null,
  stoppedLongPassageFromOpenBot: native ? false : null,
  longestSelection: 0,
  overLimitRejected: native ? false : null,
  stoppedBeforePlayback: native ? false : null,
  shortLinesPlayed: 0,
  audioPartsCompleted: 0,
  audioReleased: native ? false : null,
  silentUntilClick: native ? false : null,
  hidesOnDeselection: native ? false : null,
  readFromPopup: native ? false : null,
  waveFollowsAudio: native ? false : null,
  keptPlayingAfterDeselection: native ? false : null,
  keptPlayingWhileWorking: native ? false : null,
  keptPlayingWhileEditingShortcut: native ? false : null,
  settingsOpenedFromPopup: native ? false : null,
  meterStoppedAfterClose: native ? false : null,
  stoppedFromPopup: native ? false : null,
  dismissedWithoutReading: native ? false : null,
  focusAndClipboardUnchanged: native ? false : null,
  choseVoiceBeforeReading: native ? false : null,
  speedChangedDuringPlayback: native ? false : null,
  voiceChangedInSecondSentence: native ? false : null,
  ignoredHiddenPopup: native ? false : null,
  readerChoicesRestored: native ? false : null,
  chatSettingsUnchanged: native ? false : null,
  disabled: false,
  preferencesRestored: false,
};
const enabledKey = "openbot:read-selection-shortcut";
const shortcutsKey = "openbot:keyboard-shortcuts";
const controlsKey = "openbot:selection-speech-controls";
const preferences = (keys = [enabledKey, shortcutsKey, controlsKey, "openbot:screen-ask-shortcut"]) =>
  page.evaluate((names) => names.map((key) => ({ key, value: localStorage.getItem(key) })), keys);
const saved = await preferences();
const notices = await preferences(["openbot:screen-ask-taken-shown", "openbot:read-selection-taken-shown"]);

function restore(items: typeof saved) {
  return page.evaluate((items) => {
    for (const { key, value } of items) {
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
    }
  }, items);
}
const locale = resolveLocale("system", await page.evaluate(() => document.documentElement.lang));
const t = translateFor(locale);
const speedLabel = (speed: number) => t("chat.voice.speedValue", { speed: createFormat(locale).number(speed) });
const title = t("settings.shortcuts.command.readSelection");
const toggle = page.getByRole("switch", { name: title, exact: true });
const tab = page.getByRole("tab", { name: t("settings.tab.keyboard.title"), exact: true });
const change = (command: string) =>
  page.getByRole("button", { name: t("settings.shortcuts.change", { command }), exact: true });
const binding = { code: "KeyJ", ctrl: true, alt: true, shift: true, meta: false };

async function openSettings() {
  if (!(await tab.isVisible())) await page.getByRole("button", { name: t("app.rail.settings"), exact: true }).click();
  await tab.click();
  await toggle.waitFor();
}

async function savedBinding() {
  const values = await preferences();
  return { enabled: values[0]?.value === "on", key: parseShortcutOverrides(values[1]?.value ?? null).readSelection };
}

async function checkExchangedShortcuts() {
  const screenTitle = t("agent.screenAsk.title");
  const screenToggle = page.getByRole("switch", { name: screenTitle, exact: true });
  if (await toggle.isChecked()) await toggle.press("Space");
  if (!(await screenToggle.isChecked())) await screenToggle.press("Space");
  await change(screenTitle).click();
  await page.keyboard.press("Alt+Shift+r");
  const overrides = async () =>
    parseShortcutOverrides(await page.evaluate((key) => localStorage.getItem(key), shortcutsKey));
  await waitFor(page, "exchange screen shortcut", overrides, (value) => value.askScreen?.code === "KeyR", 5000);
  const screenKey = process.platform === "darwin" ? "Space" : "KeyQ";
  await change(title).click();
  await page.keyboard.press(screenKey === "Space" ? "Alt+Shift+Space" : "Alt+Shift+q");
  await waitFor(page, "exchange reader shortcut", overrides, (value) => value.readSelection?.code === screenKey, 5000);
  await toggle.press("Space");
  await waitFor(page, "enable reader", savedBinding, (value) => value.enabled, 5000);
  await page.getByRole("button", { name: t("settings.shortcuts.resetAll"), exact: true }).click();
  await waitFor(page, "reset both shortcuts", overrides, (value) => !value.askScreen && !value.readSelection, 5000);
  assert.ok(await screenToggle.isChecked());
  assert.ok(await toggle.isChecked());
  report.exchangedShortcutsReset = true;
}

async function installShortcut() {
  await change(title).click();
  await change(title).getByText(t("settings.shortcuts.recording")).waitFor();
  await page.keyboard.press("Control+Alt+Shift+j");
  await waitFor(page, "save shortcut", savedBinding, (value) => value.key?.code === binding.code, 5_000);
  if (!(await toggle.isChecked())) await toggle.press("Space");
  await waitFor(page, "enable shortcut", savedBinding, (value) => value.enabled, 5_000);
  assert.deepEqual(await savedBinding(), { enabled: true, key: binding });
  report.recorded = true;
  await change(t("settings.shortcuts.command.globalSearch")).click();
  await page.keyboard.press("Control+Alt+Shift+j");
  const conflict = page.getByText(t("settings.shortcuts.refused.taken", { command: title }), { exact: true });
  await conflict.waitFor();
  await page.keyboard.press("Escape");
  await conflict.waitFor({ state: "hidden" });
  report.conflictRejected = true;
  await page.reload();
  await openSettings();
  assert.ok(await toggle.isChecked());
  assert.deepEqual(await savedBinding(), { enabled: true, key: binding });
  report.restoredAfterReload = true;
}

const popupPage = () =>
  page
    .context()
    .pages()
    .find((item) => item.url().includes("surface=selection-speech"));

async function withMacSelection(
  text: string,
  run: (
    send: (
      command: "press" | "check" | "clear" | "select" | "scroll" | "scroll-back" | "move" | "other",
    ) => Promise<void>,
    waitForPopup: (visible: boolean) => Promise<void>,
  ) => Promise<void>,
) {
  const source = spawn(
    "/usr/bin/swift",
    [resolve(import.meta.dirname, "selection-speech-source.swift"), String(client.instance.pid)],
    {
      stdio: ["pipe", "pipe", "inherit"],
    },
  );
  source.stdin.write(`${Buffer.from(text).toString("base64")}\n`);
  const lines = createInterface({ input: source.stdout })[Symbol.asyncIterator]();
  async function send(command: string) {
    source.stdin.write(`${command}\n`);
    assert.equal((await lines.next()).value, "ok", `The selection test app could not complete ${command}.`);
  }
  async function waitForPopup(visible: boolean) {
    await waitFor(
      page,
      visible ? "show pop-up" : "hide pop-up",
      async () => {
        const popup = popupPage();
        if (!popup) return false;
        const point = await popup.evaluate(() => [window.screenX, window.screenY].join(" "));
        source.stdin.write(`visible ${point}\n`);
        const result = (await lines.next()).value;
        assert.ok(result === "visible" || result === "hidden", result);
        return result === "visible";
      },
      (value) => value === visible,
      8000,
    );
  }
  try {
    assert.equal((await lines.next()).value, "ready", "The test app needs focus and permission to send its shortcut.");
    await run(send, waitForPopup);
  } finally {
    source.stdin.end();
    await lines.next();
  }
}

async function testMacSelection() {
  const access = await page.evaluate(async () => (await window.openbot.computerUse.getState()).permissions);
  assert.ok(
    access.some((entry) => entry.id === "accessibility" && entry.granted),
    "The dev app needs Accessibility access.",
  );
  const voice = page.getByRole("button", { name: t("settings.voice.speech.voice.title") });
  const chooseVoice = async (label: string) => {
    await voice.click();
    await page.getByRole("option", { name: label, exact: true }).click();
    await page.getByRole("listbox").waitFor({ state: "hidden" });
    await voice.getByText(label, { exact: true }).waitFor();
  };
  const speeds = page.getByRole("radiogroup", { name: t("settings.voice.speech.speed.title"), exact: true });
  const female = t("settings.voice.speech.voice.female", { number: "4" });
  const male = t("settings.voice.speech.voice.male", { number: "2" });
  const text = "Read only this text, including the word café.";
  const phrase = "We followed the path across the field and stopped near the river ";
  const passage = `${phrase.repeat(Math.ceil(SELECTION_SPEECH_LIMIT / phrase.length)).slice(0, SELECTION_SPEECH_LIMIT - 1)}.`;
  const stop = page.getByRole("button", { name: t("chat.actions.stopReading"), exact: true });
  assert.equal(
    await page.evaluate((key) => window.openbot.selectionSpeech.configure({ shortcut: key, controls: null }), binding),
    "on",
  );
  const events = await page.evaluateHandle(
    ({ expected, longText }) => {
      const audio: { current?: HTMLAudioElement; durations: number[] } = { durations: [] };
      const state = {
        requests: 0,
        selections: 0,
        id: 0,
        started: 0,
        sampleRate: 0,
        stopped: false,
        cancelled: 0,
        ended: 0,
        urls: new Set<string>(),
        peakUrls: 0,
        audio,
        voice: "",
        changedVoice: "",
        speed: 0,
      };
      window.openbot.selectionSpeech.onControls(({ id, voice }) => {
        if (id !== state.id) state.changedVoice = voice;
      });
      window.openbot.selectionSpeech.onReading((event) => {
        if (event === null) {
          state.stopped = true;
          return;
        }
        state.requests++;
        state.id = event.id;
        state.stopped = false;
        state.voice = event.voice;
        state.speed = event.speed;
        if (event.text === (state.selections === 2 ? longText : expected) && event.language === "en")
          state.selections++;
      });
      const ended = () => {
        state.ended++;
      };
      const createUrl = URL.createObjectURL;
      URL.createObjectURL = (data) => {
        const url = createUrl(data);
        if (data instanceof Blob && data.type === "audio/wav") {
          state.urls.add(url);
          state.peakUrls = Math.max(state.peakUrls, state.urls.size);
          void data
            .slice(24, 28)
            .arrayBuffer()
            .then((bytes) => {
              state.sampleRate = new DataView(bytes).getUint32(0, true);
            });
        }
        return url;
      };
      const revokeUrl = URL.revokeObjectURL;
      URL.revokeObjectURL = (url) => {
        state.urls.delete(url);
        revokeUrl(url);
      };
      const createAnalyser = AudioContext.prototype.createAnalyser;
      let outputMuted = false;
      AudioContext.prototype.createAnalyser = function () {
        const analyser = createAnalyser.call(this);
        const mute = this.createGain();
        mute.gain.value = 0;
        mute.connect(this.destination);
        const connect = analyser.connect.bind(analyser);
        Object.defineProperty(analyser, "connect", {
          value: () => {
            outputMuted = true;
            return connect(mute);
          },
        });
        return analyser;
      };
      const play = HTMLMediaElement.prototype.play;
      const pause = HTMLMediaElement.prototype.pause;
      HTMLMediaElement.prototype.play = function () {
        if (this instanceof HTMLAudioElement && this.src.startsWith("blob:")) {
          if (!outputMuted) this.volume = 0;
          this.addEventListener(
            "playing",
            () => {
              state.started++;
              state.audio.current = this;
              state.audio.durations.push(this.duration);
            },
            { once: true },
          );
          this.addEventListener("ended", ended);
        }
        return play.call(this);
      };
      HTMLMediaElement.prototype.pause = function () {
        if (this instanceof HTMLAudioElement && this.src.startsWith("blob:") && !this.paused && !this.ended)
          state.cancelled++;
        pause.call(this);
      };
      return state;
    },
    { expected: text, longText: passage },
  );
  const checkStopped = async () => {
    const audio = await events.evaluate((state) =>
      window.openbot.selectionSpeech.speak({ id: state.id, text: "Stopped" }),
    );
    assert.equal(audio, null);
    assert.equal(
      await events.evaluate((state) => window.openbot.selectionSpeech.publishLevel({ id: state.id, level: 0.1 })),
      false,
    );
  };
  try {
    await withMacSelection(text, async (send) => {
      await send("press");
      await page.waitForFunction((state) => state.selections === 1, events, { timeout: 180_000 });
      report.exactSelection = true;
      await page.waitForFunction((state) => state.started === 1 && state.sampleRate > 0, events);
      report.sampleRate = await events.evaluate((state) => state.sampleRate);
      assert.equal(report.sampleRate, 44_100);
      await stop.waitFor();
      report.localVoiceStarted = true;
      await send("press");
      await page.waitForFunction((state) => state.stopped && state.cancelled === 1, events);
      await stop.waitFor({ state: "hidden" });
      report.stoppedByShortcut = true;
      await checkStopped();
      report.noAudioAfterStop = true;
      await send("check");
      report.focusAndClipboardUnchanged = true;
      await send("press");
      await page.waitForFunction((state) => state.selections === 2, events);
    });
    await page.waitForFunction((state) => state.ended === 1, events, { timeout: 20_000 });
    await stop.waitFor({ state: "hidden" });
    report.completedAfterSourceClosed = true;
    await withMacSelection(passage, async (send) => {
      await send("press");
      await page.waitForFunction((state) => state.selections === 3, events);
      report.longestSelection = passage.length;
    });
    await page.waitForFunction((state) => state.started === 3, events);
    await stop.click();
    await page.waitForFunction((state) => state.cancelled === 2, events);
    await stop.waitFor({ state: "hidden" });
    await checkStopped();
    report.stoppedLongPassageFromOpenBot = true;
    await withMacSelection(text, async (send, waitForPopup) => {
      await waitForPopup(true);
      const popup = popupPage();
      assert.ok(popup);
      const read = popup.getByRole("button", { name: t("chat.actions.readAloud"), exact: true });
      await read.waitFor();
      await send("clear");
      await waitForPopup(false);
      report.hidesOnDeselection = true;
      await send("select");
      await waitForPopup(true);
      await send("check");
      assert.deepEqual(await events.evaluate((state) => [state.requests, state.started]), [3, 3]);
      report.silentUntilClick = true;
      const meter = await popup.evaluateHandle(() => {
        const values = new Set<number>();
        const off = window.openbot.selectionSpeech.onPopup((state) => {
          if (state.reading && state.level !== undefined && state.level > 0) values.add(state.level);
        });
        return { values, off };
      });
      await read.click();
      const panelStop = popup.getByRole("button", { name: t("chat.actions.stopReading"), exact: true });
      await panelStop.waitFor();
      await page.waitForFunction((state) => state.selections === 4 && state.started === 4, events);
      await popup.waitForFunction((meter) => meter.values.size >= 2, meter, { timeout: 5000 });
      report.waveFollowsAudio = true;
      await send("check");
      report.readFromPopup = true;
      await send("clear");
      await meter.evaluate((meter) => meter.values.clear());
      await popup.waitForFunction((meter) => meter.values.size >= 4, meter, { timeout: 5000 });
      await waitForPopup(true);
      report.keptPlayingAfterDeselection = true;
      await meter.evaluate((meter) => meter.off());
      await meter.dispose();
      await panelStop.click();
      await page.waitForFunction((state) => state.cancelled === 3, events);
      await waitForPopup(false);
      await send("check");
      await checkStopped();
      report.stoppedFromPopup = true;
    });
    await withMacSelection(text, async (send, waitForPopup) => {
      await waitForPopup(true);
      const popup = popupPage();
      assert.ok(popup);
      await popup.getByRole("button", { name: t("common.close"), exact: true }).click();
      await waitForPopup(false);
      await send("check");
      assert.deepEqual(await events.evaluate((state) => [state.requests, state.started]), [4, 4]);
      report.dismissedWithoutReading = true;
    });
    await page.getByRole("tab", { name: t("settings.tab.general.title"), exact: true }).click();
    await toggle.waitFor({ state: "hidden" });
    await withMacSelection(text, async (_send, waitForPopup) => {
      await waitForPopup(true);
      const popup = popupPage();
      assert.ok(popup);
      await popup.getByRole("button", { name: t("chat.actions.readAloud"), exact: true }).click();
      await page.waitForFunction((state) => state.selections === 5 && state.started === 5, events);
      await popup.getByRole("button", { name: t("app.rail.settings"), exact: true }).click();
      await toggle.waitFor();
      const setting = page.locator('[data-settings-row="settings.shortcuts.command.readSelection"]');
      await waitFor(
        page,
        "focus the Read selected text aloud setting",
        () => setting.evaluate((row) => row.contains(document.activeElement)),
        Boolean,
        5000,
      );
      await waitForPopup(false);
      assert.ok(await toggle.isChecked());
      report.settingsOpenedFromPopup = true;
      assert.equal(
        await events.evaluate((state) => window.openbot.selectionSpeech.publishLevel({ id: state.id, level: 0.2 })),
        false,
      );
      report.meterStoppedAfterClose = true;
      await stop.click();
      await page.waitForFunction((state) => state.cancelled === 4, events);
    });
    await stop.waitFor({ state: "hidden" });
    await page.getByRole("tab", { name: t("settings.tab.general.title"), exact: true }).click();
    await toggle.waitFor({ state: "hidden" });
    await withMacSelection(text, async (send, waitForPopup) => {
      await waitForPopup(true);
      const popup = popupPage();
      assert.ok(popup);
      await send("check");
      await popup.getByRole("button", { name: t("app.rail.settings"), exact: true }).click();
      await waitForPopup(false);
      await toggle.waitFor();
      assert.equal(await events.evaluate((state) => state.requests), 5);
    });
    await chooseVoice(male);
    await speeds.getByText(speedLabel(1.25), { exact: true }).click();
    await page.waitForFunction((key) => {
      const saved = JSON.parse(localStorage.getItem(key) ?? "null");
      return saved?.voice === "M2" && saved?.speed === 1.25;
    }, controlsKey);
    const sample = "We are ready. The train across the mountains takes most of the afternoon to reach the coast.";
    await withMacSelection(sample, async (send, waitForPopup) => {
      await waitForPopup(true);
      const popup = popupPage();
      assert.ok(popup);
      const panel = await popup.evaluateHandle(() => {
        const state = { id: 0 };
        const off = window.openbot.selectionSpeech.onPopup(({ id }) => {
          state.id = id;
        });
        return { state, off };
      });
      await popup.getByRole("button", { name: t("chat.actions.readAloud"), exact: true }).click();
      await page.waitForFunction((state) => state.started === 6, events);
      assert.deepEqual(
        await events.evaluate((state) => [state.voice, state.speed, state.audio.current?.playbackRate]),
        ["M2", 1.25, 1.25],
      );
      report.choseVoiceBeforeReading = true;
      await send("check");
      await popup.getByRole("button", { name: t("app.rail.settings"), exact: true }).click();
      await waitForPopup(false);
      await panel.evaluate(({ state, off }) => {
        off();
        return window.openbot.selectionSpeech.popupAction({ id: state.id, action: "stop" });
      });
      await panel.dispose();
      await page.waitForFunction((state) => state.started === 7, events);
      report.ignoredHiddenPopup = true;
      await speeds.getByText(speedLabel(0.75), { exact: true }).click();
      await page.waitForFunction((state) => state.audio.current?.playbackRate === 0.75, events);
      assert.deepEqual(await events.evaluate((state) => [state.started, state.cancelled]), [7, 4]);
      report.speedChangedDuringPlayback = true;
      const recorder = change(title);
      await recorder.click();
      const prompt = recorder.getByText(t("settings.shortcuts.recording"));
      await prompt.waitFor();
      await page.keyboard.press("Escape");
      await prompt.waitFor({ state: "hidden" });
      assert.deepEqual(
        await events.evaluate((state) => [state.stopped, state.audio.current?.paused, state.cancelled]),
        [false, false, 4],
      );
      report.keptPlayingWhileEditingShortcut = true;
      await chooseVoice(female);
      await page.waitForFunction((state) => state.started === 8 && state.cancelled === 5, events);
      await checkStopped();
      const [intro, second, changed] = await events.evaluate((state) => state.audio.durations.slice(-3));
      assert.ok(intro && second && changed && second > intro && changed > intro);
      assert.deepEqual(
        await events.evaluate((state) => [state.requests, state.changedVoice, state.audio.current?.playbackRate]),
        [6, "F4", 0.75],
      );
      report.voiceChangedInSecondSentence = true;
      await stop.click();
      await page.waitForFunction((state) => state.cancelled === 6, events);
    });
    await stop.waitFor({ state: "hidden" });
    const counts = () => events.evaluate((state) => ({ requests: state.requests, started: state.started }));
    await withMacSelection(phrase.repeat(24), async (send, waitForPopup) => {
      await waitForPopup(true);
      const popup = popupPage();
      assert.ok(popup);
      await send("check");
      const before = await counts();
      await popup.getByRole("button", { name: t("chat.actions.readAloud"), exact: true }).click();
      await stop.waitFor();
      await page.waitForFunction(({ state, before }) => state.started > before.started, { state: events, before });
      const reading = await events.evaluate(({ id, cancelled, started }) => ({ id, cancelled, started }));
      await send("scroll");
      await send("move");
      await send("scroll-back");
      await send("other");
      await page.waitForFunction(
        ({ state, reading }) => state.started > reading.started,
        { state: events, reading },
        {
          timeout: 30_000,
        },
      );
      await send("check");
      await waitForPopup(true);
      assert.deepEqual(await events.evaluate(({ id, cancelled, requests }) => ({ id, cancelled, requests })), {
        id: reading.id,
        cancelled: reading.cancelled,
        requests: before.requests + 1,
      });
      await popup.getByRole("button", { name: t("chat.actions.stopReading"), exact: true }).click();
      await page.waitForFunction((state) => state.stopped && !state.urls.size, events);
      await waitForPopup(false);
      await checkStopped();
      report.keptPlayingWhileWorking = true;
    });
    const previous = await counts();
    await withMacSelection(`${passage}a`, async (send, waitForPopup) => {
      await waitForPopup(true);
      const popup = popupPage();
      assert.ok(popup);
      await popup.getByRole("button", { name: t("chat.actions.readAloud"), exact: true }).click();
      await waitForPopup(false);
      await send("check");
      assert.deepEqual(await counts(), previous);
      report.overLimitRejected = true;
    });
    await withMacSelection(passage, async (send) => {
      await send("press");
      await page.waitForFunction(({ state, count }) => state.requests > count, {
        state: events,
        count: previous.requests,
      });
      await send("press");
      await page.waitForFunction((state) => state.stopped, events);
      await checkStopped();
      assert.equal((await counts()).started, previous.started);
      report.stoppedBeforePlayback = true;
    });
    await speeds.getByText(speedLabel(2), { exact: true }).click();
    const lines = [
      "We set out.",
      "It was cold.",
      "We walked.",
      "We ran.",
      "It got dark.",
      "We went home.",
      "We ate.",
      "We slept.",
    ];
    const before = await events.evaluate((state) => ({
      requests: state.requests,
      started: state.started,
      ended: state.ended,
    }));
    await withMacSelection(lines.join("\n"), async (send) => {
      await send("press");
      await page.waitForFunction(({ state, count }) => state.requests > count, {
        state: events,
        count: before.requests,
      });
      await stop.waitFor();
    });
    await stop.waitFor({ state: "hidden", timeout: 60_000 });
    const after = await events.evaluate((state) => ({
      started: state.started,
      ended: state.ended,
      urls: state.urls.size,
      peak: state.peakUrls,
    }));
    const played = after.started - before.started;
    assert.ok(played > 1 && played < lines.length);
    assert.equal(after.ended - before.ended, played);
    assert.equal(after.peak, 1);
    assert.equal(after.urls, 0);
    await checkStopped();
    report.shortLinesPlayed = lines.length;
    report.audioPartsCompleted = played;
    report.audioReleased = true;
    await speeds.getByText(speedLabel(0.75), { exact: true }).click();
  } finally {
    await events.dispose();
  }
  await page.reload();
  await openSettings();
  await voice.getByText(female, { exact: true }).waitFor();
  await speeds
    .getByRole("radio", { name: speedLabel(0.75), exact: true, checked: true })
    .waitFor({ state: "attached" });
  report.readerChoicesRestored = true;
}

try {
  if (service === "test-client")
    await waitFor(
      page,
      "joined server",
      () =>
        page.evaluate(async () =>
          (await window.openbot.servers.list()).some(
            (server) => server.active && server.kind === "remote" && server.state === "online",
          ),
        ),
      Boolean,
      30_000,
    );
  await openSettings();
  if (swapShortcuts) await checkExchangedShortcuts();
  await installShortcut();
  if (native) {
    const savedVoice = await page.evaluate(() => window.openbot.voice.getSpeechSettings());
    try {
      if (cloudReplies) {
        await page.evaluate(
          (settings) =>
            window.openbot.voice.setSpeechSettings({
              ...settings,
              readReplies: false,
              modelId: "elevenlabs-flash-v2.5",
            }),
          savedVoice,
        );
        const status = await page.evaluate(() => window.openbot.voice.getSpeechModelStatus());
        assert.equal(status.phase, "missing", "Use a development profile without an ElevenLabs API key.");
      }
      const before = await page.evaluate(() => window.openbot.voice.getSpeechSettings());
      report.replyModel = before.modelId;
      if (cloudReplies) assert.equal(before.modelId, "elevenlabs-flash-v2.5");
      await testMacSelection();
      assert.deepEqual(await page.evaluate(() => window.openbot.voice.getSpeechSettings()), before);
      report.chatSettingsUnchanged = true;
    } finally {
      if (cloudReplies) {
        const restored = await page.evaluate(
          (settings) => window.openbot.voice.setSpeechSettings(settings),
          savedVoice,
        );
        assert.deepEqual(restored, savedVoice);
      }
    }
  }
  await toggle.press("Space");
  await waitFor(page, "disable shortcut", savedBinding, (value) => !value.enabled, 5_000);
  assert.deepEqual(await savedBinding(), { enabled: false, key: binding });
  if (native) await waitFor(page, "destroy pop-up", async () => !popupPage(), Boolean, 5000);
  report.disabled = true;
} finally {
  try {
    await restore(saved);
    await page.reload();
    await page.getByRole("button", { name: t("app.rail.settings"), exact: true }).waitFor();
    await restore(notices);
    assert.deepEqual(await preferences(), saved);
    report.preferencesRestored = true;
  } finally {
    report.passed = report.disabled && report.preferencesRestored;
    process.stdout.write(`${writeReport(name, report)}\n`);
    await client.close();
  }
}

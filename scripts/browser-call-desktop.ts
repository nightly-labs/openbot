import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { Schema } from "effect";
import type { WebContents } from "electron";

const decodeSnapshot = Schema.decodeUnknownSync(Schema.fromJsonString(Schema.Struct({ accessibility: Schema.String })));

interface DesktopMeeting {
  bun: string;
  instance: string;
  url: string;
  organizer: WebContents;
  play: (text: string) => Promise<void>;
  click: (labels: string[]) => Promise<boolean>;
  waitFor: <T>(check: () => Promise<T>, limit?: number) => Promise<NonNullable<T>>;
  phase: (stage: string) => void;
}

export async function checkDesktopMeeting(options: DesktopMeeting) {
  const { bun, instance, organizer, url, play, waitFor, click, phase } = options;
  async function app(command = "snapshot", ...args: string[]) {
    const { stdout } = await promisify(execFile)(
      bun,
      [
        "run",
        "dev:automation",
        command,
        `--instance=${instance}`,
        "--timeout=6000",
        ...(command === "snapshot" ? [] : ["--allow-mutations", "--exact"]),
        ...args,
      ],
      { maxBuffer: 4000000, timeout: 14000 },
    );
    return decodeSnapshot(stdout).accessibility;
  }
  const button = (name: string) => app("click", "--role=button", `--name=${name}`);
  const seen = (predicate: (snapshot: string) => boolean, limit = 30000) =>
    waitFor(async () => {
      const snapshot = await app();
      return predicate(snapshot) ? snapshot : null;
    }, limit);
  const cards = (snapshot: string) =>
    [...snapshot.matchAll(/button "(Google Meet transcript [^"\n]+)"/gu)].map((match) => match[1]);
  const guest = async () =>
    (await organizer.executeJavaScript(
      '[...document.querySelectorAll("[data-tile-media-id] span.notranslate")].some(el=>el.textContent.trim()==="Chief")',
    )) === true;
  async function admit() {
    let opened = false;
    await waitFor(async () => {
      if (await guest()) return true;
      if (await click(["Admit Chief"])) return true;
      if (!opened) opened = await click(["1 guest waiting"]);
      return false;
    }, 65000);
    await waitFor(guest, 25000);
    await waitFor(() => organizer.executeJavaScript("openbotCallTest.connected()"));
  }
  phase("check the local dev profile and idle Chief chat");
  const initial = await app();
  assert(initial.includes('button "Open server menu for OpenBot Local Dev Host"'));
  assert(initial.split("\n").some((line) => line.trim() === '- textbox "Message Chief"'));
  assert(!cards(initial).some((name) => name && / (?:Live|Joining|Leaving)$/u.test(name)));
  const currentCard = (snapshot: string) => (snapshot.includes(url) ? cards(snapshot).at(-1) : undefined);
  phase("invite Chief from the desktop composer to the private test Meet");
  assert(!initial.includes('region "Like OpenBot so far?"'));
  await app("type", "--role=textbox", "--name=Message Chief", `--text=${url}`, "--submit");
  try {
    phase("admit the desktop guest");
    await admit();
    const connected = await seen((snapshot) => currentCard(snapshot)?.endsWith(" Live") === true);
    const card = currentCard(connected);
    assert(card && !connected.includes("Chief opened Meet in the browser."));
    phase("open the live transcript in the desktop app");
    await button(card);
    await seen((snapshot) => snapshot.includes('button "Leave"') && snapshot.includes('button "Reconnect"'));
    await play("We agreed to launch the project on Friday.");
    await seen((snapshot) => /launch the project on Friday/iu.test(snapshot));
    await play("Maria will send the final report tomorrow morning.");
    await seen((snapshot) => /send the final report tomorrow/iu.test(snapshot));
    phase("reconnect from the live panel during a direct spoken request");
    await play("Chief, please search the web for the Python programming language and tell us who created it.");
    await seen((snapshot) =>
      /Reading the meeting notes|working on your question|searching public sources/iu.test(snapshot),
    );
    phase("select Reconnect during work");
    await button("Reconnect");
    phase("confirm Chief left the first connection");
    await waitFor(async () => !(await guest()));
    phase("admit Chief again and retry from the live transcript");
    await admit();
    await seen((snapshot) => snapshot.includes('button "Retry"') && snapshot.includes("Interrupted request"));
    const input = () =>
      organizer.executeJavaScript("!!document.querySelector('textarea[aria-label=\"Send a message\"]')?.clientHeight");
    if (!(await input())) await waitFor(() => click(["Chat with everyone", "In-call messages"]));
    await waitFor(input);
    phase("select Retry for the interrupted request");
    await button("Retry");
    await waitFor(
      () =>
        organizer.executeJavaScript(
          'document.body.innerText.includes("Guido") || document.body.innerText.includes("Rossum")',
        ),
      115000,
    );
    const replied = await seen(
      (snapshot) => /Guido|Rossum/u.test(snapshot) && snapshot.includes('button "Meeting thread"'),
    );
    assert(!replied.includes("Interrupted request"));
    phase("open the full working thread from the live transcript");
    await button("Meeting thread");
    await seen(
      (snapshot) => snapshot.includes('textbox "Message Chief in this thread"') && /Guido|Rossum/u.test(snapshot),
    );
    phase("return to the live transcript through the main chat");
    await button("Open main chat");
    const liveChat = await seen((snapshot) => currentCard(snapshot)?.endsWith(" Live") === true);
    const latest = currentCard(liveChat);
    assert(latest);
    await button(latest);
    await seen((snapshot) => snapshot.includes('button "Leave"'));
    phase("end the meeting and check for the automatic archive");
    await waitFor(() => click(["Leave call"]));
    const archived = await seen(
      (snapshot) => snapshot.includes('textbox "Message Chief"') && currentCard(snapshot)?.endsWith(" Saved") === true,
      40000,
    );
    phase("open the private summary in the archived desktop thread");
    if (!archived.includes('button "Meeting thread"')) {
      const last = currentCard(archived);
      assert(last);
      await button(last);
    }
    await seen((snapshot) => snapshot.includes('button "Meeting thread"'));
    await button("Meeting thread");
    await seen(
      (snapshot) =>
        snapshot.includes("Send a message to restore this thread") &&
        snapshot.includes("Meeting summary") &&
        /Maria/iu.test(snapshot) &&
        /Friday/iu.test(snapshot),
      75000,
    );
    await button("Open main chat");
  } finally {
    if (
      !organizer.isDestroyed() &&
      (await organizer.executeJavaScript("!!document.querySelector('[aria-label=\"Leave call\"]')"))
    )
      await click(["Leave call"]);
  }
}

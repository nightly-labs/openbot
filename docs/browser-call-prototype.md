# Test a live Google Meet transcript

## Invite an agent from OpenBot

Use the installed app or an updated OpenBot host. No development flag is necessary.
To test from a macOS worktree, run these commands from the worktree root.
Skip the first command if the local speech runtime and model are already in `.openbot-build/voice`.

```sh
bun run voice:prepare
bun run dev
```

1. Open the main chat of an agent. Send `/meet` to check that the app shows the instructions.
2. Tell participants that OpenBot transcribes speech, reads Meet chat and sends meeting context to the model for replies and a private summary. If you use a cloud speech model, tell participants which provider receives the audio. Use a meeting that permits guests.
3. Send the Google Meet link by itself or put `/meet` before it. You can also put a short request such as `join here`, `please join the call`, or `Dołącz do rozmowy` before or after the link in the same message.
4. The meeting card shows the agent’s name and each step of the join. Wait for Meet to show a request. Check the guest name before you admit the agent. Other guests can use the same name. Allow up to 3 minutes for admission.
5. When the card shows “Live”, speak and pause. Select the card to open the transcript in the right panel. You can resize or maximize the panel and copy the transcript. Scroll up to read older lines. Select “Scroll to latest message” to follow the call again.
6. Ask a question aloud. For example, say “OpenBot, what date did we agree on?” or “Chief, what is the next step?” Use your agent’s actual name. Or start a Meet chat message with `@Chief` or `@OpenBot`. Any participant can do this. The answer appears in Meet chat and in the transcript panel.
7. Open the card. Select **Cancel** while the agent waits for admission. Select **Leave** during a call. Closing the panel keeps the agent in the meeting. When the call ends, the card shows “Saved” if the transcript has lines.
8. To join the same meeting again, open its card and select **Reconnect**. The host may need to admit the agent again. Each connection has its own transcript. The refresh button on a live call disconnects the guest and keeps the discussion in memory for the new connection. Reconnecting to an ended or interrupted call starts a new reply history.
9. You can also send `/meet leave` or `/meet quit` to leave the current call. Send `/meet reconnect` to use the last invitation in this agent chat.

The agent uses a private tab in the OpenBot browser. You can keep the browser panel closed.
It joins as a guest. The guest name and avatar come from the agent profile at the start of the call.
OpenBot shortens names that exceed the 60-character limit in Meet. A profile change applies to the next call.
The avatar stays in place while the eyes move and blink. The ring brightens gradually with speech.
The thinking dots and turning arc show while the agent prepares a reply. An uploaded picture shows the arc.
OpenBot uses no physical camera or microphone.

During a call, the agent answers direct spoken requests and messages that start with an @ mention. If you say just the name, start the question within six seconds.
The agent continues to listen while it answers. It handles new questions in order.
The transcript card and panel show progress. These updates do not add transcript lines.
For a slower question, the agent can post short progress messages in Meet chat before the answer.

The agent keeps the current call’s speech, speaker names, visible Meet chat and its own replies in order.
It sends the question and up to 64,000 characters of meeting context to the model provider.
For longer calls it selects recent lines, relevant earlier exchanges and samples from across the meeting.
The first direct request starts a separate provider session and an OpenBot work thread. Each chat reply is at most 300 characters.
A live reconnect keeps this thread open. OpenBot resumes queued questions after admission.
For an interrupted request, select **Retry** in the new transcript to continue. Only the local user and server administrators can do this.
Close the tab at any time. You cannot archive or delete the thread during a call.
Files stay in the same meeting thread across live reconnects.
The retry control needs `agent-meet-recovery-v1`. When you leave or the call ends, OpenBot stops the meeting work and archives the thread.
If you also sent a message in that thread, OpenBot waits for your request to finish or for you to cancel it.
OpenBot remembers this pending archive action across restarts.
If OpenBot stops during a call, it archives the thread on the next start with Meet enabled.
OpenBot keeps shared Meet chat in memory for this call. It saves direct requests to the agent in the thread.
The transcript keeps spoken lines and the agent’s answers. The saved thread can use those lines when you ask follow-up questions.
Clear the main chat context to exclude older lines from this lookup. The transcript and the meeting thread remain on the host.
After a call with speech or chat, OpenBot asks the selected model for a private summary.
If nobody made a request, OpenBot saves the summary directly in an archived thread. This also works when all open thread slots are in use.
Open the thread to read decisions, tasks, owners, deadlines and open questions. OpenBot does not send the summary to Meet.
If the model is unavailable, the thread shows labeled excerpts from the transcript when available.
If Meet shows only the agent for 10 seconds, OpenBot leaves and saves the transcript.
If the participant count is missing, OpenBot checks for the agent’s own tile after it saw other participants.
A return to the call cancels the countdown. Silence alone does not start it.

The link command starts no model turn. The chat keeps the sent link, and the call card shows after it. When the host lets anyone join, the guest uses "Join now" and does not wait to be admitted.
The host accepts one meeting at a time.
The local user, server owner and administrators can control the call.
For a joined server, update the host and use a client that supports the controls.
The desktop app and web client show the controls in the transcript panel. The phone shows them on the call in the chat.
They stay hidden if the host does not advertise `agent-meet-v1`. Only the host opens the Meet tab.
Older hosts without Meet support can send the link to the model as a normal chat message.
An updated host rejects commands from clients without the capability.
If there is no call card, check the host version. Send `/meet` followed by the link in a new message without attachments.
Do not transfer your call to the signed-in browser. The guest uses a separate session.
OpenBot does not process calendar invitations.

## Choose the speech-to-text model

Open **Settings > Voice > Google Meet** on the host.
On a joined server, open **Server settings > Agent defaults > Google Meet** in the desktop or web app.
On mobile, open **Server Settings > Agents > Google Meet**.
The host user, server owner and administrators can change the model. Joined clients need `agent-meet-model-v1` on the host.
The initial choice is **Parakeet TDT 0.6B v3**. It runs on the host. The choice applies to new calls for all agents on that host.
It does not change dictation, the agent’s reply model or how the agent answers. Replies stay in Meet chat.

- Select an installed local model. On the host, use **Download a local model** for other models. Select the model after the download.
- To use Groq or ElevenLabs, first configure the provider in Voice settings on the host.
  A configured voice server also appears if it has a transcription model and dictation is enabled.
  Selecting a cloud model sends meeting audio to that provider.
- To change the model for one live call, open the transcript and select the speech model control.
  Audio captured before the change stays with the previous model. Later speech uses the new model.
  A live reconnect keeps this choice. After you leave, the next call uses the host default.
- If the selected model is unavailable or fails, OpenBot tries local Parakeet for this call and shows a notice.
  The saved choice stays the same. If you change the voice server address or model, select it again for Meet.

### If the agent cannot join

Open the meeting card to read the last status. OpenBot allows 45 seconds for the guest form and the request.
If Meet does not show the form or confirm the request, check the link and the guest access settings.
The host can admit the agent only after Meet shows the request. A timeout does not tell you why Meet stopped.
If Meet refuses guest access, ask the host to check the meeting settings before you try again.
After a failed request, send `try again`, `try again now`, or `Spróbuj ponownie` in the same agent chat.
OpenBot uses the last link you sent if it is less than 30 minutes old and you have not changed the subject.
After you leave a call, use **Reconnect** on its transcript. If the original invitation is unavailable, send the link again.

## Check the meeting thread

Run `bun run storybook --no-open` and use the local URL that it reports.
Run `bun scripts/meet-thread-e2e.ts --storybook=<url>` in a second terminal.
The test uses sample meetings in the desktop renderer. It does not join a call or share files.
It checks live thread protection, Retry, the archive, file previews, search and replies. It checks that the transcript has no file controls.
The result is in `.openbot-build/meet-thread-e2e/report.json`.

## Check speech models without a Google account

Run `bun scripts/browser-call-e2e.ts --models` on macOS with the local Parakeet model.
The test uses real local speech recognition and simulated provider connections. It sends no speech to a cloud provider.
It checks the audio format, removal of keys, changes to the voice server, stream cancellation and simultaneous dictation.
Read `.openbot-build/browser-call/local/models/report.json` for the result.
Run `bun scripts/browser-call-e2e.ts --corrections` to check the host default and a model change during a local call.
The test also checks remote access, speech in the queue, local recovery and reconnects.

## Run the automated test

The automated test uses two private tabs in the OpenBot browser and a temporary agent and database.
It does not change your agents.

Install the dependencies with `bun install --frozen-lockfile`.
Install OpenBot in `/Applications` and install the local Parakeet TDT 0.6B v3 model in OpenBot.
The organizer uses the macOS Samantha voice for test speech.
The live test needs the Google test session in `~/.config/openbot/test-google-account.storage.json`.

```sh
bun scripts/browser-call-e2e.ts --live
```

Omit `--live` for a local WebRTC call. The local test does not need a Google account.
It checks that a live reconnect keeps the work thread open and that OpenBot archives it when the last person leaves.
It also checks an interrupted meeting, a saved file, and access through the Team API after 51 newer threads.
The test fills all 50 open thread slots and checks that a meeting without a direct request still gets a private summary.
It also checks older file messages after a reconnect, a final spoken question during the reconnect and access to transcript lines after a context reset.
The test leaves another call with a request in the queue. It restarts OpenBot, clears the request, and checks that the thread is archived.
It restores the thread and checks that the thread stays open after another restart.

The organizer creates a private Google Meet. Only the organizer tab gets the Google cookies.
The organizer admits the test agent named Chief. The test does not accept a meeting link or invite other people.
Google receives the test agent’s name, avatar video, and synthetic speech. The test saves two frames of the avatar video that the organizer received, `agent-video-first.png` and `agent-video-later.png`, and checks that they are different. The browser blocks access to the physical microphone and camera.

## How the transcript works

The guest reads the incoming audio while the call is active. During each speech segment, OpenBot checks the audio indicators on the participant tiles.
When one tile shows speech at least twice and no other tile shows speech, OpenBot saves its display name with the line.
The panel and copied text show that name. They show “Unknown speaker” for earlier lines, missing names and conflicting indicators.
This is an estimate. A hidden tile, a shared microphone or a delay in Meet can give the wrong name. The panel and copied text use the agent’s guest name for its replies.
The local test uses the WebRTC audio track.
For Meet, the guest reads the Web Audio output before playback.
A pause of about 0.85 seconds ends a segment. Continuous speech is split after about 9.6 seconds.
The guest keeps up to eight segments while the model works. It still reads chat and checks who is present.
If the queue fills, the transcript shows a gap after the last segment in the queue. Speech capture continues.
When capture stops, OpenBot allows up to five seconds to finish the last segments. If it cannot finish, it marks a gap.
A segment that the model cannot understand also leaves a gap.

A search result can show only part of a call. If the end of the call is outside the result, the card shows **Partial**.
On a computer, select **Load full transcript** to load the chat through the end of the call. You can then copy the transcript.

OpenBot adds each segment to the agent chat as a system message. Ordinary speech does not start a model request.
The test checks the chat update before the organizer speaks again. It then reads the conversation to check the order and contents.
The default automated test disables all model providers. The test checks that the guest sent no audio and that the agent has no active or queued turn.
It limits the test browser to one tab to make the first requests fail before they reach Google.
It restores the tab limit and sends `try again now` to join the private meeting.
On join and reconnect, it checks that the organizer stays in the call and the guest uses a separate temporary session.
The test also checks an earlier browser failure, a different sender, an expired link, a change of subject and a call that ended.

The local test checks requests in English and Polish. It checks that the guest cannot read the test account cookie on join or reconnect.
The local test checks a workbook and rejects the previous Meet file commands.
The local test checks the Team API on a temporary host. It checks the capability, administrator access, refused requests and the selected transcript. It queues a second spoken request while the first answer is pending and checks the history after 850 more messages.
The Meet test checks the name on the organizer’s tile. It reconnects the guest, checks for new speech, lets the organizer leave and return, then checks that the agent leaves the empty call.
The test closes the tabs and removes the temporary profile, audio files, and chat.
The test does not cover simultaneous speakers or a physical phone.
The test uses English Meet controls, which Google can change.

## Work during a meeting

Say “Chief, search the web for the Python programming language and tell us who created it.”
For a file, say “Chief, make a spreadsheet with the launch date and the retreat city from this meeting.”
You can also ask for a text document. The agent reports its progress in Meet chat and on the transcript card.
Speech and new questions continue to arrive during the work. The agent answers queued questions in order.
Stop the work thread to cancel the task and its queued questions. The agent keeps listening.

On a computer, open the transcript and select **Meeting thread**. A thread tab opens next to the main chat.
You can search the requests and replies, check sources, and open files. The name above each spoken request identifies the speaker.
To return to the transcript, select the agent’s main chat tab and open the call card.
When the call ends, the thread tab closes. You can open it again from the saved transcript.
Reading messages and opening files keep the thread archived. Send a message or select **Restore** in the tab menu to continue the thread.
Sending a message in OpenBot does not reconnect to Meet or post the message in Meet chat.
On a phone, select **Open work thread** in the transcript to read the messages and open files.
A reconnect from a saved transcript starts a new call. The first request in that call starts a new work thread.
The meeting session cannot read your other chats, work folders or accounts. It cannot run commands.
The agent uses its selected model. Public searches use Codex and require a connected Codex provider.
Say the public topic words in the request. The search tool accepts only words from that request.
Each request can run two searches and make one file. The limit is 12 files per call.
A workbook can have up to 150 rows and 20 columns. A document can have up to 24,000 characters.

Any participant can request work by voice or direct mention.
The agent saves documents and spreadsheets as attachments in the meeting thread.
It can announce the file name in Meet chat. It does not publish a link or send the file contents to Meet.

## Change an unfinished request

Ask “Chief, what is the weather in Paris tomorrow?” While Chief works, you can speak or type a change in Meet.

| What you say | What Chief does |
| --- | --- |
| “Actually, Berlin instead.” | Stops the Paris search and checks Berlin for tomorrow. |
| “Actually, today instead.” | Keeps Paris and changes the forecast date to today. |
| “Also check London.” | Keeps the first search and adds London to the queue. |
| “Never mind.” | Stops your most recent unfinished request. Other requests stay in the queue. |
| “Make that a spreadsheet instead.” | Changes a document request to a spreadsheet and keeps its topic. |

These phrases work in English. Use them within 30 seconds of your request or last change.
After that, say “Chief” first or type `@Chief` while the request is still open.
OpenBot checks the speaker or chat name against the requester. It cannot verify a participant’s identity.
If the name is missing or two visible participants have the same name, ask a new question with the agent’s name.

For a change, Chief posts one update in Meet chat. The transcript card shows the next steps.
A change also works while a request waits in the queue. The original request keeps its place.
The thread keeps the original words and the change. OpenBot cannot recall a sent message, a saved file or a search already sent to a provider.

### Test changes in a local call

Run `bun scripts/browser-call-e2e.ts --corrections` on macOS with the local speech model.
The test uses the OpenBot browser, a local meeting page, real audio transcription and a scripted provider.
It does not sign in to Google or send a search to the web.
With Meet off, it checks that local messages, queued messages and Team API requests reach the model as normal chat.
After a restart, it checks that only the linked thread reads the saved transcript, even if you rename that thread.
It checks changes during research, file creation and reconnect. It also checks rapid corrections, duplicate names and cancellation before send.

## Test replies to speech and Meet chat

Sign in to the Codex CLI. This test uses the model for several replies, a public search and a workbook. It uses a temporary copy of the Codex login.

```sh
bun scripts/browser-call-e2e.ts --live --meet-chat
```

The organizer invites the guest with the link followed by `Dołącz do rozmowy`.
The organizer states a launch date, posts the retreat city in Meet chat and continues the discussion. After eight more lines, the organizer asks for the date aloud and for the city with a typed mention.
The test checks both answers in the organizer’s Meet chat. It checks a public search, progress updates and the saved spreadsheet.
It reconnects while Chief works on a typed request. It checks the **Retry** action and verifies that the same thread still contains the spreadsheet.
The organizer speaks during the web search. The agent uses that fact in a document. The test reads the document from the archive after the agent leaves.
The test checks that Meet chat does not receive the document text. It checks that the server refuses old file commands from administrators and members.
It then stops a task and checks that transcription continues. It also checks that the organizer receives video and the guest sends no audio. After the call, it checks the private summary and asks the restored thread about a fact from the first connection.

## Check the running desktop app in a private Meet

Use the local development host for this worktree. Open the empty **Message Chief** composer.
The test uses the Google test account and synthetic speech. It adds a test invitation and transcripts to Chief’s development chat.
It does not delete test messages, change accounts or use the physical microphone. It needs a working agent model and public search.

```sh
bun run dev:automation instances
bun scripts/browser-call-e2e.ts --live --desktop-instance=<id> --allow-mutations
```

Use the app instance ID for this worktree. The organizer creates a new private meeting.
The test uses the desktop composer, reconnects during work and selects **Retry** in the transcript.
It opens the meeting thread, returns to the transcript through the main chat and checks the archived summary when the organizer leaves.

## Check the result

The terminal shows each test line as it arrives. The report includes a line only if its words match the test phrase or its ending.
The report excludes the meeting link, account details, and audio.

| Test | Report |
| --- | --- |
| Local WebRTC | `.openbot-build/browser-call/local/transcript/report.json` |
| Speech models | `.openbot-build/browser-call/local/models/report.json` |
| Changes during a local call | `.openbot-build/browser-call/local/corrections/report.json` |
| Google Meet | `.openbot-build/browser-call/meet/transcript/report.json` |
| Google Meet with the running desktop app | `.openbot-build/browser-call/meet/desktop-thread/report.json` |
| Google Meet with a text reply | `.openbot-build/browser-call/meet/transcript-chat/report.json` |

Each successful report has `status: "passed"`.
The speech model test reports `localSpeech` and `providerTransports`.
The local correction test reports `plainDeliveryVerified`, `dateCorrectionVerified`, `consecutiveCancelVerified`, `speechDraftVerified`, `queueRecoveryVerified`, `busyAutoLeaveVerified`, `queuedModelBoundaryVerified`, `liveServerModelVerified`, `meetFallbackVerified` and `missingProviderVerified`.
The desktop test sets `desktopThreadVerified` after it opens the archived summary in the running app.
The WebRTC and Meet service tests check `closed`, `silentGuest` and three spoken lines. Each `delayMs` measures the time from the end of a phrase to the chat update.
The two Meet service tests also check the guest name and speaker. The report shows `waitingForHost: true` if Meet showed a waiting room before admission.
The default Meet test checks `autoLeaveVerified` and `fallbackCountVerified`.
The text reply test uses manual leave. It checks `chatReplyVerified`, `workRecoveryVerified`, `privateNotesVerified` and `savedContextVerified`.

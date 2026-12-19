import { Button, Text, TOAST_DURATION, toast } from "@openbot/ui";
import { createSignal, For, onCleanup, Show } from "solid-js";
import { marketplaceToast } from "../src/features/settings/marketplace-toast";
import { MarketplaceStory } from "./marketplace-story-support";
import "./marketplace-community-feedback.css";

type Tone = "success" | "undo" | "warning" | "error";

interface Step {
  title: string;
  tone: Tone;
  text: string;
  description?: string;
}

interface StepGroup {
  title: string;
  steps: readonly Step[];
}

const TONE_LABEL: Record<Tone, string> = {
  success: "Success",
  undo: "Success + Undo",
  warning: "Warning",
  error: "Error",
};

const REVIEW_NOTE = "Check Your submissions for review progress.";

const GROUPS: readonly StepGroup[] = [
  {
    title: "Agents",
    steps: [
      { title: "Add an agent", tone: "success", text: "Research Assistant added." },
      { title: "Update an agent", tone: "success", text: "Research Assistant updated." },
      { title: "Agent fails to load", tone: "error", text: "Could not complete the marketplace action. Try again." },
    ],
  },
  {
    title: "Skills",
    steps: [
      { title: "Install a skill on 2 agents", tone: "undo", text: "Web research installed on 2 agents." },
      { title: "Remove a skill from 1 agent", tone: "undo", text: "Web research removed from 1 agent." },
      { title: "Update a skill", tone: "success", text: "Web research updated on 2 agents." },
      {
        title: "Skill fails on some agents",
        tone: "error",
        text: "Web research did not change on these agents: Scout. The agent is offline.",
      },
    ],
  },
  {
    title: "Apps",
    steps: [
      { title: "Connect an app", tone: "success", text: "Linear connected." },
      {
        title: "App cannot connect here",
        tone: "warning",
        text: "Install Linear on the computer that runs these agents: its app needs a browser sign-in.",
      },
      { title: "No server selected", tone: "warning", text: "Select a local server to connect this app." },
      { title: "Connect fails", tone: "error", text: "Could not connect Linear: The server did not answer." },
      { title: "Disconnect an app", tone: "success", text: "Linear disconnected." },
      {
        title: "Disconnect fails in part",
        tone: "error",
        text: "Some of Linear could not be removed. The sign-in was not deleted.",
      },
      { title: "Copy link fails", tone: "error", text: "Could not copy the link." },
    ],
  },
  {
    title: "Community",
    steps: [
      { title: "Add a dashboard", tone: "success", text: "Release Radar added." },
      { title: "Use a theme", tone: "success", text: "Nord Frost is in use." },
      { title: "Submit", tone: "success", text: "Garden Watch submitted for review", description: REVIEW_NOTE },
      { title: "Submission fails", tone: "error", text: "Could not submit Garden Watch. Try again." },
      {
        title: "Submit a new version",
        tone: "success",
        text: "Desk Researcher version submitted",
        description: REVIEW_NOTE,
      },
      { title: "Edit a listing", tone: "success", text: "Crypto Desk changes submitted", description: REVIEW_NOTE },
      { title: "OpenBot lists a submission", tone: "success", text: "Morning Brief is listed in the Marketplace." },
      { title: "OpenBot verifies a submission", tone: "success", text: "Desk Researcher is verified." },
      {
        title: "OpenBot asks for changes",
        tone: "warning",
        text: "Midnight Ink needs changes. Open it to see what OpenBot asked for.",
      },
    ],
  },
];

interface LogEntry {
  id: number;
  time: string;
  text: string;
}

function clock(): string {
  return new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

function createFeedback() {
  const [log, setLog] = createSignal<readonly LogEntry[]>([]);
  let next = 0;
  const write = (text: string) => setLog((entries) => [{ id: next++, time: clock(), text }, ...entries].slice(0, 30));
  const undo = (step: Step) => {
    let settled = false;
    const end = (text: string) => {
      if (settled) return;
      settled = true;
      write(text);
    };
    marketplaceToast.success(step.text, {
      duration: TOAST_DURATION,
      action: {
        label: "Undo",
        onClick: () => {
          end("Undo clicked.");
          marketplaceToast.success("The change to Web research is undone.");
        },
      },
      onAutoClose: () => end("Toast closed by itself. The change is kept."),
      onDismiss: () => end("Toast closed. The change is kept."),
    });
  };
  const play = (step: Step) => {
    write(`${TONE_LABEL[step.tone]} toast: "${step.text}"`);
    switch (step.tone) {
      case "undo":
        undo(step);
        return;
      case "success":
        marketplaceToast.success(step.text, step.description ? { description: step.description } : undefined);
        return;
      case "warning":
        marketplaceToast.warning(step.text);
        return;
      case "error":
        marketplaceToast.error(step.text);
        return;
    }
  };
  return { log, play, clearLog: () => setLog([]) };
}

function StepRow(props: { step: Step; onPlay: (step: Step) => void }) {
  return (
    <li class="mc-feedback-step">
      <div class="mc-feedback-step-text">
        <span class="mc-feedback-step-title">{props.step.title}</span>
        <span class="mc-feedback-channel" data-channel={props.step.tone}>
          {TONE_LABEL[props.step.tone]}
        </span>
        <Text as="p" variant="caption" tone="muted">
          “{props.step.text}”
        </Text>
      </div>
      <Button type="button" size="sm" variant="outline" onClick={() => props.onPlay(props.step)}>
        Play
      </Button>
    </li>
  );
}

export function FeedbackMap() {
  const feedback = createFeedback();
  onCleanup(() => toast.dismiss());
  return (
    <div class="mc-feedback">
      <aside class="mc-feedback-panel" aria-label="Marketplace feedback steps">
        <header class="mc-feedback-head">
          <h2>Marketplace feedback</h2>
          <Text as="p" variant="caption" tone="muted">
            Each step shows a toast in the top right corner. Repeated warnings and errors use one toast. Error toasts
            show the error reference.
          </Text>
        </header>
        <For each={GROUPS}>
          {(group) => (
            <section class="mc-feedback-group">
              <h3>{group.title}</h3>
              <ul>
                <For each={group.steps}>{(step) => <StepRow step={step} onPlay={feedback.play} />}</For>
              </ul>
            </section>
          )}
        </For>
        <section class="mc-feedback-group mc-feedback-log" aria-live="off">
          <div class="mc-feedback-log-head">
            <h3>What happened</h3>
            <Button type="button" size="sm" variant="ghost" onClick={feedback.clearLog}>
              Clear
            </Button>
          </div>
          <Show
            when={feedback.log().length > 0}
            fallback={
              <Text as="p" variant="caption" tone="muted">
                Nothing yet.
              </Text>
            }
          >
            <ol>
              <For each={feedback.log()}>
                {(entry) => (
                  <li>
                    <time>{entry.time}</time> {entry.text}
                  </li>
                )}
              </For>
            </ol>
          </Show>
        </section>
      </aside>
      <div class="mc-feedback-market">
        <MarketplaceStory />
      </div>
    </div>
  );
}

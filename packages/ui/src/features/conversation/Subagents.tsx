import type { ConversationSubagent, ConversationSubagentStatus } from "@openbot/contracts/ipc";
import type { AppTextKey, AppTranslate } from "@openbot/i18n";
import { Button, TriangleAlert, X } from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import type { JSX } from "@solidjs/web";
import { createMemo, For, Show } from "solid-js";
import { ActivityShine } from "./ActivityShine";
import {
  createClock,
  elapsedMs,
  RunGroup,
  type RunGroupModel,
  RunStatusIcon,
  StepGlyph,
  useDuration,
} from "./RunGroup";

const STATE_LABEL = {
  running: "chat.subagents.state.running",
  completed: "chat.subagents.state.completed",
  failed: "chat.subagents.state.failed",
  stopped: "chat.subagents.state.stopped",
} as const satisfies Record<ConversationSubagentStatus, AppTextKey>;

const GENERAL_AGENT_TYPE = "general-purpose";

export interface SubagentGroupProps {
  subagents: readonly ConversationSubagent[];
  selectedId?: string | null | undefined;
  onOpen: (subagentId: string) => void;
}

export function subagentGroupModel(
  subagents: readonly ConversationSubagent[],
  t: AppTranslate,
  onOpen?: (id: string) => void,
): RunGroupModel {
  return {
    kind: "subagents",
    rows: subagents.map((subagent) => {
      const { id, status, title, startedAt, endedAt } = subagent;
      const last = subagent.steps.at(-1);
      const step = status === "running" || (status !== "failed" && last?.kind === "text") ? last : undefined;
      const stateLabel = t(STATE_LABEL[status]);
      return {
        id,
        status,
        title,
        startedAt,
        endedAt,
        stateLabel,
        glyph: step?.kind,
        text: status === "failed" ? (subagent.error ?? stateLabel) : (step?.text ?? stateLabel),
        description: t("chat.subagents.open", { title, state: stateLabel.toLocaleLowerCase() }),
        onOpen: onOpen ? () => onOpen(id) : undefined,
      };
    }),
  };
}

export function SubagentGroup(props: SubagentGroupProps) {
  const { t } = useText();
  const group = createMemo(() => subagentGroupModel(props.subagents, t, props.onOpen));
  return <RunGroup group={group()} selectedId={props.selectedId} />;
}

export interface SubagentPanelProps {
  subagent: ConversationSubagent | undefined;
  agentName: string;
  onClosePanel: () => void;
  resizer?: JSX.Element;
}

export function SubagentPanel(props: SubagentPanelProps) {
  const { t } = useText();
  const duration = useDuration();
  const now = createClock(() => props.subagent?.status === "running");
  return (
    <aside
      id="subagent-panel"
      class="browser-panel subagents-panel"
      aria-label={t("conversation.sidePanel.pane.subagent")}
    >
      {props.resizer}
      <header class="file-preview-header side-panel-pane-header">
        <h2 class="side-panel-pane-title">{t("conversation.sidePanel.pane.subagent")}</h2>
        <Button
          type="button"
          variant="ghost"
          class="browser-toolbar-button side-panel-pane-close"
          aria-label={t("conversation.sidePanel.closePanel")}
          onClick={() => props.onClosePanel()}
        >
          <X class="browser-toolbar-icon" />
        </Button>
      </header>
      <Show when={props.subagent}>
        {(subagent) => (
          <section class="subagents-panel-detail" aria-label={subagent().title}>
            <div class="subagents-panel-head">
              <RunStatusIcon status={subagent().status} label={t(STATE_LABEL[subagent().status])} />
              <h3 dir="auto">{subagent().title}</h3>
            </div>
            <p class="subagents-panel-meta">
              {[
                subagent().agentType === GENERAL_AGENT_TYPE ? null : subagent().agentType,
                t(STATE_LABEL[subagent().status]),
                duration(elapsedMs(subagent(), now())),
                t("chat.subagents.stepCount", { count: subagent().steps.length }),
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
            <div class="subagents-steps">
              <Show when={subagent().prompt}>
                {(prompt) => (
                  <p class="subagents-prompt">
                    <span class="subagents-prompt-label">
                      {t("chat.subagents.taskFrom", { name: props.agentName })}
                    </span>
                    <span dir="auto">{prompt()}</span>
                  </p>
                )}
              </Show>
              <ol class="subagents-step-list" aria-label={t("chat.subagents.steps", { title: subagent().title })}>
                <For each={subagent().steps} keyed={(step) => step.id}>
                  {(step, index) => {
                    const live = () => subagent().status === "running" && index() === subagent().steps.length - 1;
                    return (
                      <li class="subagents-step" data-kind={step().kind}>
                        <StepGlyph kind={step().kind} class="subagents-step-glyph" />
                        <span
                          class={["subagents-step-text", { "agent-activity-label": live() }]}
                          dir={step().kind === "command" ? "ltr" : "auto"}
                        >
                          {step().text}
                          <Show when={live()}>
                            <ActivityShine text={step().text} />
                          </Show>
                        </span>
                      </li>
                    );
                  }}
                </For>
              </ol>
              <Show when={subagent().error}>
                {(error) => (
                  <p class="subagents-error">
                    <TriangleAlert class="subagents-error-icon" aria-hidden="true" />
                    {error()}
                  </p>
                )}
              </Show>
            </div>
          </section>
        )}
      </Show>
    </aside>
  );
}
